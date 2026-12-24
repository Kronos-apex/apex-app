// ══════════ coach-create-client ══════════
// El COACH crea la cuenta de acceso de un asesorado desde la app. El login es solo-Auth,
// así que un cliente necesita una fila en auth.users para poder entrar — y la anon key del
// cliente no existe aún. Esta función usa el SERVICE ROLE para:
//   1) crear la cuenta auth YA CONFIRMADA (email_confirm:true → entra sin link de correo,
//      por eso sirven correos ficticios como oculto@avi.com),
//   2) sembrar su fila user_data (coach_id = el coach, role = client, profile + routines
//      tal cual los manda el coach — NO regenera nada).
//
// Candado de acceso: solo el COACH (su access token resuelve a COACH_UID) puede invocarla.
// Idempotente: si el correo ya existe, actualiza la clave y re-siembra perfil/rutinas
// (no duplica ni rompe). NO toca columnas pesadas (history/prs/...) → no borra progreso.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://kronos-apex.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// v657 · DOS orígenes durante la mudanza a app.avientrena.com: el navegador solo acepta UN origen
// por respuesta, así que se contesta con el del que pregunta si es uno de los nuestros. Por
// PETICIÓN (envolviendo el handler), nunca mutando `cors`: dos peticiones simultáneas se pisarían.
const ORIGENES = ["https://app.avientrena.com", "https://kronos-apex.github.io"];
const conCors = (h: (req: Request) => Promise<Response>) => async (req: Request): Promise<Response> => {
  const res = await h(req);
  const o = req.headers.get("origin") || "";
  if (ORIGENES.includes(o)) {
    try { res.headers.set("Access-Control-Allow-Origin", o); res.headers.append("Vary", "Origin"); } catch (_e) { /* cabeceras inmutables */ }
  }
  return res;
};

const COACH_UID = "0a6484ed-42af-449d-9903-e440ac683ecf";

// v692 · ¿La contraseña lleva el nombre o el correo? ESPEJO EXACTO de avi-core `passwordMentionsPerson`
// (la suite compara las dos con los mismos casos): cambiar una sin la otra = dos reglas de «clave válida».
const PW_PARTICULAS = ["del", "las", "los", "san", "van", "von"];
const PW_LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", "$": "s" };
const pwFold = (s: string) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function mentionsPerson(pass: string, name: string, mail: string): boolean {
  if (!pass) return false;
  const piezas: string[] = [];
  for (const src of [name, String(mail || "").split("@")[0]]) {
    for (const t of pwFold(src).match(/[a-z]+/g) || []) {
      if (t.length >= 3 && !PW_PARTICULAS.includes(t) && !piezas.includes(t)) piezas.push(t);
    }
  }
  if (!piezas.length) return false;
  const base = pwFold(pass);
  const tramos = (base.match(/[a-z]+/g) || []).concat(base.replace(/[0134578@$]/g, (c) => PW_LEET[c]).match(/[a-z]+/g) || []);
  return tramos.some((r) => piezas.some((t) =>
    (t.length >= 4 ? r.includes(t) : r.startsWith(t)) || (r.length >= 4 && t.startsWith(r))));
}

function json(obj: unknown, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

Deno.serve(conCors(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Solo el COACH puede crear cuentas de asesorados (su token resuelve a COACH_UID).
  const { data: caller, error: callerErr } = await admin.auth.getUser(token);
  if (callerErr || !caller?.user) return json({ error: "Unauthorized" }, 401);
  if (caller.user.id !== COACH_UID) return json({ error: "forbidden_not_coach" }, 403);

  let body: { user_id?: string; email?: string; password?: string; profile?: Record<string, unknown>; routines?: unknown[] };
  try { body = await req.json(); } catch { return json({ error: "bad_json" }, 400); }

  const email = (body.email || "").trim().toLowerCase();
  const password = (body.password || "").trim();
  const profile = body.profile && typeof body.profile === "object" ? body.profile : {};
  const routines = Array.isArray(body.routines) ? body.routines : [];
  const updateId = (body.user_id || "").trim();
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  // admin.createUser/updateUserById NO aplican la política de contraseñas del proyecto
  // (es un bypass de admin), así que ESTA es la única puerta server-side de las cuentas
  // que crea el coach. Se replica la regla de avi-core passwordProblem para que las claves
  // de asesorados tengan la misma fuerza que las de auto-registro (Camilo 2026-07-07).
  const weakPass = (p: string) => p.length < 8 || !/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/[0-9]/.test(p);
  // v692 · y sin el nombre ni el correo de la persona (espejo de avi-core `passwordMentionsPerson`):
  // 6 de 16 cuentas tenían «Nombre2026/1234» el 30-sep. Responde 200 + ok:false, como `email_taken`,
  // para que la app lea el motivo y no lo encole a reintentar para siempre.
  const nameInPass = (p: string, name: unknown, mail: unknown) => mentionsPerson(p, String(name || ""), String(mail || ""));

  // ── Modo UPDATE: edición de un asesorado YA provisionado (cambio de clave y/o correo de
  // acceso). Se enruta por user_id (no por correo) para que cambiar el email actualice la
  // cuenta existente en vez de crear una nueva. Antes era un no-op silencioso (bug #3
  // auditoría 2026-06-30). Solo toca auth.users; perfil/rutinas van por el guardado normal.
  if (updateId) {
    if (!password && !email) return json({ error: "nothing_to_update" }, 400);
    // v836 · solo un asesorado SUYO: el dueño de la ficha lo dice la base, no quien llama.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(updateId)) return json({ error: "bad_target" }, 400);
    const { data: suya, error: eSuya } = await admin.from("user_data").select("coach_id,role").eq("user_id", updateId).maybeSingle();
    if (eSuya) { console.error("coach-create-client ficha:", eSuya.message); return json({ error: "internal" }, 500); }
    if (!suya || suya.role === "coach" || suya.coach_id !== COACH_UID) return json({ ok: false, error: "not_your_client" }, 403);
    if (password && weakPass(password)) return json({ error: "weak_password" }, 400);
    if (password) {
      const { data: cur } = await admin.auth.admin.getUserById(updateId);
      const { data: row } = await admin.from("user_data").select("profile").eq("user_id", updateId).maybeSingle();
      const nombre = [(row?.profile as any)?.name, (cur?.user?.user_metadata as any)?.name].filter(Boolean).join(" ");
      if (nameInPass(password, nombre, email || cur?.user?.email)) return json({ ok: false, error: "password_has_name" }, 200);
    }
    if (email && !emailRe.test(email)) return json({ error: "invalid_email" }, 400);
    const patch: Record<string, unknown> = { email_confirm: true };
    if (password) patch.password = password;
    if (email) patch.email = email;
    const { data: upd, error: uErr } = await admin.auth.admin.updateUserById(updateId, patch);
    if (uErr || !upd?.user) return json({ error: "update_failed", detail: uErr?.message || "" }, 500);
    return json({ ok: true, user_id: upd.user.id, updated: true });
  }

  if (!email || !emailRe.test(email)) return json({ error: "invalid_email" }, 400);
  if (!password || weakPass(password)) return json({ error: "weak_password" }, 400);
  if (nameInPass(password, (profile as any)?.name, email)) return json({ ok: false, error: "password_has_name" }, 200);

  try {
    // 1) Crear la cuenta auth pre-confirmada. Si el correo ya existe, recuperarla.
    let userId: string;
    const { data: created, error: cErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: (profile as any)?.name || "" },
    });
    if (cErr || !created?.user) {
      // ¿ya existe? buscar por correo (perPage alto para no fallar con muchas cuentas).
      const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const ex = list?.users?.find((u) => (u.email || "").toLowerCase() === email);
      if (!ex) return json({ error: "create_failed", detail: cErr?.message || "" }, 500);
      userId = ex.id;
      // GUARD (#D3 auditoría 2026-06-30): ese correo YA pertenece a una cuenta. Solo es seguro
      // reescribir clave+perfil si es un asesorado de ESTE coach (re-provisión de acceso). Si es
      // de otro coach, un coach, o una cuenta independiente, reescribirla pisaría a un usuario
      // ajeno (le cambia la clave y le borra sus rutinas) → rechazar.
      const { data: exRow } = await admin.from("user_data").select("coach_id,role").eq("user_id", userId).maybeSingle();
      if (exRow && (exRow.role === "coach" || exRow.coach_id !== COACH_UID)) {
        // 200 con ok:false a propósito: así supabase-js expone el cuerpo y el cliente puede
        // leer 'email_taken' para NO encolar el alta a reintento infinito (es permanente).
        return json({ ok: false, error: "email_taken", detail: "Ese correo ya pertenece a otra cuenta" }, 200);
      }
      await admin.auth.admin.updateUserById(userId, { password, email_confirm: true });
    } else {
      userId = created.user.id;
    }

    // 2) Sembrar/actualizar la fila user_data (service role salta el RLS de INSERT).
    //    Solo escribe estas columnas → history/prs/medidas/etc. quedan intactos.
    const { error: rErr } = await admin.from("user_data").upsert({
      user_id: userId,
      coach_id: COACH_UID,
      role: "client",
      profile,
      routines,
      updated_at: new Date().toISOString(),
    });
    if (rErr) return json({ error: "row_failed", detail: rErr.message }, 500);

    return json({ ok: true, user_id: userId });
  } catch (err) {
    console.error("coach-create-client:", String(err));
    return json({ ok: false, error: "internal" }, 500);
  }
}));
