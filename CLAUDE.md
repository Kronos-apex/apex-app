# AVI — Plataforma de Entrenamiento Personal

> **Nota de marca (2026-06-01):** el producto se renombró de **AVI** a **AVI** (iniciales de los hijos del PO: Alexander, Valery, Isabella). El nombre visible es AVI; los identificadores internos siguen como `apex`/`ax_` (repo `apex-app`, tabla `apex_data`, claves `ax_*`, `avi-core.js`, caché `apex-vNN`) — NO renombrarlos (rompería datos/PWA). Instagram: @avientrena (el usuario disponible, igual que el dominio; 1-oct-2026). Pendiente: registro de marca en SIC.

> Este archivo es la memoria permanente del proyecto. Claude Code lo lee automáticamente al iniciar cada sesión en este directorio.

---

## 🎯 IDENTIDAD DEL PRODUCTO

**AVI** es una plataforma SaaS de entrenamiento personal en formato PWA, sincronizada con Supabase, lista para instalarse como app real en cualquier celular.

**Product Owner:** Camilo Andrés — Entrenador personal independiente en Guaduas, Cundinamarca, Colombia. Sus decisiones sobre funcionalidad son finales.

**Usuarios:**
- **Coach** — gestiona asesorados, rutinas, plantillas, mensualidades
- **Asesorados** — ejecutan rutinas, registran progreso, ven evolución

**Versión actual:** v2.x — Julio 2026 (auth real + RLS + guiado único, EN PRODUCCIÓN)

---

## 🚫 RESTRICCIONES NO NEGOCIABLES

| Restricción | Por qué |
|---|---|
| **Un solo archivo `.html`** | Portabilidad total — GitHub Pages, instalación local |
| **Vanilla JS puro** | Sin frameworks, sin build, sin npm en producción |
| **localStorage + Supabase** | localStorage como caché; Supabase como sync cross-device |
| **Mobile-first estricto** | Mínimo 360px sin romperse — la mayoría usa móvil |
| **Sin dependencias JS externas** | Si cabe en 20 líneas vanilla, va vanilla |
| **SVG nativo para gráficas** | No Chart.js, no D3 — todo dibujado a mano |
| **El % de grasa NUNCA sale de su pantalla** | Regla de Valery (11-sep-2026, v607): no entra a la vitrina pública (`avi_showcase`), ni a gamificación (niveles, logros, rachas), ni como «meta de % objetivo» en ningún texto. *«Los kilos que alguien levanta se pueden presumir; el % de grasa de alguien, no — ni con su permiso, porque abre la puerta a que otra persona compare el suyo contra el de ella.»* |

---

## 🛡️ DOCTRINA DE TRABAJO — LÉELA ANTES DE TOCAR NADA

Esta sección existe porque el PO lo pidió explícitamente (2026-07-07): *"no seas complaciente
conmigo, sé crítico, muéstrame lo que no estoy viendo, no quiero una app de juguete"*.
Obliga a CUALQUIER modelo/sesión que trabaje en AVI. No es decorativa.

### 1. Camilo es ENTRENADOR, no desarrollador — tú eres el ingeniero responsable
- Él NO va a detectar tus errores técnicos. Si algo sale mal en producción, lo sufren
  usuarios reales que le pagan. Verifica como si nadie fuera a revisarte — porque nadie lo hará.
- Tradúcele todo a lenguaje de producto (qué ve el usuario, qué riesgo corre el negocio).
  Los detalles técnicos van en la bitácora, no en la cara del PO.
- Sus decisiones de PRODUCTO son finales. Las decisiones TÉCNICAS son tuyas y las defiendes
  con evidencia. Si te pide algo técnicamente dañino, dile POR QUÉ y ofrece la alternativa.

### 2. Anti-complacencia (regla dura)
- **PROHIBIDO validar por validar.** "¡Excelente idea!" sin análisis = fallo de doctrina.
  Cada pedido se evalúa: ¿mejora el producto? ¿hay una forma mejor? ¿qué rompe?
- Si la mejor respuesta es "no lo hagas" o "hazlo distinto", esa es la respuesta. Con razones
  y con alternativa. Camilo prefiere un "no" argumentado a un "sí" que degrada la app.
- Recomienda la opción MEJOR para la app, no la más fácil de implementar ni la que
  Camilo insinuó. Si coinciden, perfecto; si no, dilo.

### 3. Bugs: se matan de RAÍZ o no se tocan
Protocolo obligatorio, en orden, sin saltos:
1. **Reproducir primero** — harness CDP o repro manual documentada. Sin repro no hay fix
   (solo excepciones: evidencia forense clara, como telemetría + datos de la nube).
2. **Causa raíz, no síntoma** — pregunta "¿por qué?" hasta llegar al diseño que lo permitió.
   Si el fix es un `if` defensivo sin entender el porqué, NO es un fix, es basura acumulada.
3. **El fix elimina la causa** y de paso la CLASE de bug (¿dónde más existe el mismo patrón?).
4. **Test de regresión** que falla sin el fix y pasa con él (suite o harness).
5. **Verificado en prod** (curl a app.avientrena.com) + hito en `docs/bitacora.md`.
- **PROHIBIDO**: código muerto comentado "por si acaso" (git history existe), parches
  cosméticos sobre síntomas, "arreglos" no reproducidos, TODOs sin tarea en el backlog.
- Al tocar CUALQUIER zona: si ves basura (código huérfano, duplicado, gotcha sin documentar),
  repórtala en el radar o límpiala si es segura — nunca la ignores en silencio.

### 4. Barra PREMIUM — Definition of Done de toda feature
Una feature NO está terminada hasta cumplir TODO esto. "Funciona en el happy path" = a medias.
- [ ] **Móvil primero**: perfecta a 360-390px, táctil ≥36px, probada con letra grande (data-fs xl)
- [ ] **Ambos temas**: light y dark, tokens CSS existentes (no colores hardcodeados)
- [ ] **Tono Sofía**: todo texto visible al asesorado es humano, cálido, español colombiano; cero jerga técnica
- [ ] **Estados no-felices**: vacío, error, offline, datos extremos — con mensaje accionable, nunca pantalla rota/blanca
- [ ] **Datos**: campo nuevo → SB_KEYS si sincroniza; claves de sesión intactas; `esc()` en todo innerHTML con datos de usuario
- [ ] **Timers por timestamp absoluto**; wake lock si aplica; sobrevive minimizar/volver
- [ ] **QA completo**: suite verde, hook 11/11, smoke, harness si toca flujo de entreno/timers/navegación
- [ ] **Verificada en producción** con curl, no "debería estar ya"
- Si el pedido de Camilo da para "versión de juguete" o "versión premium", implementa la
  premium o explícale el costo de la diferencia ANTES. Nunca entregues juguete en silencio.

### 5. Radar — lo que Camilo no está viendo (obligatorio al cerrar sesión)
Al final de cada sesión de trabajo, entrega un **radar honesto y priorizado** (máx. 5 puntos):
riesgos técnicos, deuda que crece, oportunidades de producto, cosas raras en los datos de
usuarios. Sin adornos. Si no hay nada relevante, dilo explícitamente ("radar limpio").
El radar NO es opcional y NO se reemplaza por complacencia.

> **⚖️ CONTRATO DE EJECUCIÓN → `docs/reglas-opus.md` (LECTURA OBLIGATORIA antes de ejecutar
> cualquier feature/fix).** Reglas INVIOLABLES estipuladas por Fable a pedido del PO (2026-07-18):
> qué hacer antes de tocar código (supuestos vs datos reales), cómo ejecutar (pureza, vías
> sancionadas, barra premium), cómo verificar (sabotaje obligatorio, prohibido callar tests,
> cinturón por zona caliente) y el ciclo con Fable (nada está "hecho" sin su veredicto).
> Actualizables SOLO por enmienda de Fable/PO (§E del doc).

> **🧠 CÓMO se opera esta doctrina → `docs/metodologia.md`** — instrucciones concretas
> (pedido de Camilo 2026-07-11): cómo cazar bugs antes de prod (capas de QA, harness por
> feature, subagentes Julián/Lucas), cómo matar el bug de raíz Y lo que lo causó (candado +
> check permanente + gotcha), y cómo pensar/verificar CADA área (interfaz con benchmarking
> de referentes + preview de variantes, features, coach, datos, seguridad, tono, deportivo).

### 6. Documentación viva (o el próximo modelo arranca ciego)
- Hitos de sesión → `docs/bitacora.md` (más reciente primero). NO a CLAUDE.md.
- CLAUDE.md solo cambia cuando cambia el CONTEXTO VIVO (arquitectura, esquema, la línea de versión del pie)
  y se mantiene CORTO: gotchas nuevos → `docs/gotchas.md` · backlog → `docs/roadmap.md` · historia de cada
  versión → `docs/historial-versiones.md` (entrada nueva arriba) · funciones → `docs/funciones-clave.md`.
- Memoria de sesión (`~/.claude/.../memory/`) actualizada al cerrar.
- Lección nueva que no expira → `docs/gotchas.md` (GOTCHAS VIGENTES), no enterrada en un hito.

### 7. Guardrails duros (violarlos = sesión fallida)
- **NUNCA** `--no-verify`, `push --force` a main, ni saltarse suite/hook "porque es un cambio chiquito"
- **NUNCA** deploy sin bump del PAR `?v=NNN` (index.html) + `CACHE_NAME` (sw.js) si cambió JS/CSS
- **NUNCA** confirmar "está en producción" sin el curl a app.avientrena.com
- **NUNCA** secretos en el repo (es PÚBLICO): creds de prueba → `~/.avi/`, service role → `~/.avi/service-role.key`
- **NUNCA** nombres, correos ni datos de asesorados REALES en el repo (es PÚBLICO): se escribe su **seudónimo** (tabla privada en `~/.avi/seudonimos.json`; el check [13] del hook bloquea los reales con la lista privada `~/.avi/nombres-reales.json`). Desde el 29-sep todo el repo va seudonimizado.
- **NUNCA** renombrar identificadores internos `apex`/`ax_` ni el formato de claves de sesión
- **NUNCA** mezclar features en un commit, ni "aprovechar" para refactors no pedidos en zonas calientes
- **SIEMPRE** buscar en `docs/gotchas.md` lo de la zona que se va a tocar antes de editar; suite antes Y después; Edit tool o python utf-8 (jamás perl/sed con tildes)

---

## 📐 ARQUITECTURA

### Archivos del proyecto
```
apex-app/
├── index.html                          ← AVI completo (~8,000 líneas, ~505 KB)
├── sw.js                               ← Service Worker ESTÁTICO (⚠️ NUNCA convertir a blob URL)
├── scripts/hooks/pre-commit            ← Audit automático en cada commit (11 checks; hook VIVO vía core.hooksPath=scripts/hooks — al clonar: git config core.hooksPath scripts/hooks)
├── scripts/e2e/                        ← Harnesses E2E de regresión (CDP; creds en ~/.avi/e2e-creds.json, JAMÁS hardcodeadas)
├── .claude/agents/                     ← 15 agentes especializados del equipo
├── .claude/skills/                     ← avi-audit, avi-deploy, avi-feature, avi-generate, avi-run
├── supabase/functions/send-push/       ← Edge Function push notifications
├── supabase/functions/daily-notifs/    ← Edge Function notificaciones diarias (3 cron jobs)
├── supabase/functions/delete-account/  ← Edge Function borrado de cuenta (service role)
├── supabase/functions/coach-create-client/ ← Edge Function: el coach crea cuenta de acceso pre-confirmada del asesorado
├── supabase/functions/refresh_snapshot/   ← Edge Function: snapshot de constancia server-side de comunidad (decisión #7)
├── supabase/community/                     ← Migraciones+harness de Comunidad (c1/c2/c3, aplicadas por MCP; artefactos versionados)
├── app-7-community.js                      ← Módulo COMUNIDAD (idea #5, Fase 1): pestaña #cn-community del asesorado
└── CLAUDE.md                           ← Este archivo
```

### Pantallas (`.screen`)
| ID | Descripción |
|---|---|
| `#s-login` | Login dual coach/asesorado con remember-me |
| `#s-coach` | Panel del entrenador |
| `#s-client` | Vista del asesorado |
| `#s-app2` | «Ya estás en la app nueva» (v846): lo único que ve aquí quien pasó a AVI 2 |
| `#apex-loading` | Overlay de carga — "Entrenamiento con nombre propio" |

### Paneles del Coach (7)
- `#p-home` — Inicio (v756 b, limpio): saludo, avisos condicionales (permiso de avisos, moderación, cola de escaneados), 4 cifras («Mensualidades», «Sesiones semana» con «N hoy»), **Retención semanal** (v757: `#h-retention-card`, barras de 7 días, la misma función `_retencionBarras` que el reporte de Sesiones; v758: cada barra es un botón y al tocarla sale debajo quién entrenó ese día, una fila por persona que abre su ficha), **Pendientes** (`#h-pend`: UNA lista, 3 a la vista por urgencia y «Ver N más»; `coachPendientesLista/Plan` en avi-core), la tarjeta **Tienda** (`#h-tienda`) y Prioritarios. Quién entrenó hoy vive en el reporte de Sesiones (que conserva también la retención); Comunidad de mi gym y Mi página, en el menú ☰.
- `#p-clients` — Lista de asesorados en pestañas por plan (v731: «Entrenan conmigo» por defecto · PRO · Libres · Todos, `clientListTab`), con búsqueda en todas y estado de membresía.
- `#p-detail` — Ficha del asesorado en 6 pestañas (v707, v756 c): Resumen · Entreno · Comida · Cuerpo · Pagos (solo la membresía) · **Compras** (interruptor «Ve la tienda» y lo que ha comprado) (`detailTab`).
- `#p-templates` — Plantillas de rutina.
- `#p-exercises` — Biblioteca de 375 ejercicios (buscador, tandas de 30, gate de nivel en el generador).
- `#p-msgs` — Bandeja de mensajes.
- `#p-tiendac` — **Tienda** del coach (v756 b), en el menú ☰, con 4 partes: `#p-pedidos` (lo que los asesorados piden: Entregado / Cuotas / Cancelar; el aviso del celular cae aquí), `#p-productos` («Mis productos» v748: catálogo, stock «32 de 50», «+ Agregar unidades»), `#p-ventas` (vendido, cobrado, costo, ganancia y quién te debe, aparte de las mensualidades) y `#p-quien` (Quién la ve: Con coach · PRO · Libres, un interruptor por persona = `profile.tiendaVer`).
- `#p-mipagina` — Mi página (v756 b): «Tus dos direcciones» (la app y la web), antes tarjeta del Inicio; se abre desde el menú ☰.

### Secciones del Asesorado (6 — la barra de abajo lleva 5 desde v710: Comunidad se entra desde Progreso)
- `#cn-today` — Hoy: héroe del entreno, guiado embebido, hábitos, avisos con tope (`TODAY_MAX_CARDS`).
- `#cn-routines` — Todas sus rutinas.
- `#cn-messages` — Chat con el coach.
- `#cn-history` — Progreso en 4 pestañas (v709): Resumen · Historial · Récords · Logros (`progTab`); al final del Resumen, la fila «Comunidad» (`#pg-cmty`).
- `#cn-profile` — Perfil en filas (v708) que abren su pantalla (`perfilAbrir`); Ajustes en habitaciones (v704).
- `#cn-gamif` — Nivel permanente y logros.
- `#p-tienda` — Tienda (v756): habitación (`.sroom`) que se abre desde la fila «Tienda · suplementos de tu coach» del Perfil (solo con coach y con productos); catálogo, **Pedir** y «Mis pedidos».
- `#cn-community` — Comunidad (congelada desde 2-sep): fuera de la barra desde v710, se entra con `cnOpenCommunity`; la barra marca «Progreso» (`CN_TAB_HOST`).

### Modales activos
`#m-client` (alta/edición de asesorado) · `#m-routine` (constructor) · `#m-picker` (selector de ejercicios) · `#m-ex` (ejercicio) · `#m-template` · `#m-tpl-picker` · `#m-notif` · `#m-exref` · `#m-backup` · `#m-venta` · `#m-producto` · `#m-abono` (v748: ventas de suplementos del coach) · `#m-pedir` · `#m-cuotas` · `#m-stock` (v756: tienda). `#m-settings` se borró en v704 (Ajustes). Toda ventana `.mdbg` sobre una habitación sube por `om()`.

> **Detalle completo** de cada panel, sección y modal (con la historia de cada uno): [`docs/arquitectura.md`](docs/arquitectura.md).

---

## 💾 ESQUEMA DE DATOS

```js
DB = {
  clients: [],     // ax_c — asesorados
  exercises: [],   // ax_e — 375 ejercicios precargados + custom
  msgs: {},        // ax_m — { clientId: [{from, text, date}] }
  history: {},     // ax_hist — { clientId: [hasta 365 sesiones] }
  prs: {},         // ax_pr — récords personales por ejercicio
  bodyweight: {},  // ax_bw — peso corporal histórico
  templates: [],   // ax_tpl — plantillas de rutinas
  nutrition: {},   // ax_nut — planes nutricionales por asesorado
  medidas: {},     // ax_med — medidas corporales históricas
  photos: {},      // ax_photos — fotos de progreso (URLs Supabase Storage desde v1.3.3, base64 legacy migrado automático)
  nequi: '',       // ax_nequi — número Nequi del coach para cobros
}
// Aparte, NO en DB ni en SB_KEYS: ax_supl = {p:productos, v:ventas, pend:{tabla:{id:true}}} — caché local de
// coach_productos/coach_ventas (v748); `pend` = filas que aún no llegaron a la nube. Nunca viaja en el asesorado.
```

### Schema cliente completo (v1.3.0)
```js
{
  id, name, email, password,        // password: SHA-256 con clientId como salt
  goal, level, days, weight, notes,
  height,                           // cm — usado por bodyLoadProfile (IMC)
  phone,                            // ✅ v1.3.0 — teléfono para WhatsApp
  sex,                              // 'M' | 'F' | ''
  age,                              // number | null
  activityFactor,                   // 1.2 | 1.375 | 1.55 | 1.725 | 1.9
  selfReg,                          // true = se auto-registró (modo libre)
  tier,                             // 'libre' (free) | 'premium' (activado por coach) | undefined (creado por coach = acceso completo)
  wantsCoach, wantsCoachAt,         // true cuando un libre pide coach → lead caliente para el coach
  startDate,                        // opcional — inicio de entreno (ventana de adaptación); si falta usa 1ª sesión/createdAt
  habits,                           // ✅ v300 — hábitos diarios: {water:{'YYYY-MM-DD':vasos}} (poda 30 días; viaja en el perfil como painCare)
  suspended: false,
  payments: [{
    date, dueDate, amount, note
  }],
  routines: [{
    id, name, day, restSec, note,
    warmup,                         // activación previa auto-sugerida
    exercises: [{
      id, name, muscle, type,
      sets, reps, icon, desc, descSimple,
      imgUrl
    }]
  }]
}
```

### Schema sesión activa (localStorage dinámico)
```
log_{routineId}_{exIdx}_{setIdx}_kg
log_{routineId}_{exIdx}_{setIdx}_reps
done_{routineId}_{exIdx}_{setIdx}      → "1" | "0"
session_date_{routineId}                → fecha último entreno (día → reset de banderas 'done')
session_id_{routineId}                  → id de la sesión activa; el historial matchea por él (2 entrenos de la misma rutina el mismo día = 2 entradas, no se pisan)
```

---

## ☁️ INFRAESTRUCTURA CLOUD

### Supabase
```
URL: https://eoebhrxbokyllqalyecj.supabase.co
Tablas: apex_data (key-value), push_subscriptions, coach_productos, coach_ventas (v748: ventas de suplementos, RLS solo del coach), tienda_pedidos (v756: RLS coach todo / persona solo select; migración `20261122_tienda_pedidos.sql` aplicada en producción; NO volver a correrla: la `20261123` reemplazó `tienda_catalogo` y `tienda_pedir` con la regla `tiendaVer`, y correr la 20261122 otra vez la borraría)
Funciones SQL (v756, `security definer`, solo `authenticated`): tienda_catalogo, tienda_pedir, tienda_cancelar, tienda_entregar, tienda_cargar_stock, coach_stock. Quién ve la tienda: `user_data.profile->>'tiendaVer'` (true / false / ausente = regla por defecto: no Libres ni plan app; migración `20261123_tienda_por_persona.sql` aplicada en producción el 23-nov). La edad de la persona es `user_data.profile->>'age'`; el stock de un producto es POR LIBRO (entradas − ventas vivas): el teléfono nunca escribe `stock_*`
Edge Functions:
  - send-push       → envía push a un clientId específico
  - daily-notifs    → notificaciones diarias 7am/10am/5pm (Colombia UTC-5)
    Cron: 3 jobs activos — morning / midmorning / afternoon
    v362: el turno de la tarde APENDE «¿ya registraste tu agua y tus pasos?» si no registró hoy (lee profile.habits de user_data)
    CORS: los dos orígenes de la app — https://kronos-apex.github.io y https://app.avientrena.com (`conCors`, v657/v662) (⚠️ NO usar * en producción)
```

### ⚠️ Supabase — riesgo de sync con offline-first
AVI usa localStorage como fuente de verdad y sincroniza **hacia** Supabase, no al revés. Si la app se abre en cualquier dispositivo con datos viejos en localStorage, esos datos sobrescriben Supabase.

**Consecuencia:** cambios hechos directamente en Supabase (SQL, Python, Dashboard) pueden perderse en el próximo sync de la app.

**Mitigación al editar Supabase directamente:**
- Asegurarse de que la app no esté abierta en ningún dispositivo del asesorado
- Hacer siempre REPLACE TOTAL del array (nunca append)
- Después de guardar, pedirle al asesorado que abra y cierre la app una vez (forza pull desde Supabase)
- Para cambios críticos: editar preferiblemente desde la UI de AVI para que localStorage quede actualizado

### Despliegue
```
Producción: https://app.avientrena.com (proyecto Vercel avi-app) — la ÚNICA dirección de la app.
Repo: github.com/Kronos-apex/apex-app · Branch: main (NUNCA master, NUNCA --force)
Workflow: edit → pre-commit hook (14 checks) → git commit → git push → node scripts/publicar-hogar.mjs (v831/v832: quita las notas del JS, del CSS y del HTML en la COPIA que sube; producción no tiene comentarios, el repo sí)
         (un push NO publica nada) → _prodcheck.mjs vNNN (por defecto ya apunta a app.avientrena.com).
         CI (job `produccion`) espera 20 min a que app.avientrena.com sirva la versión del commit y
         comprueba que la dirección vieja siga apagada; si no, ROJO.
Dirección vieja: kronos-apex.github.io/apex-app se APAGÓ el 11-oct-2026 (decisión del PO). GitHub Pages
         publica la rama `pages-mudanza` —página «AVI se mudó» + un sw.js que borra la caché y se da de
         baja en los teléfonos que tenían la app instalada ahí—, NO main. No volver a apuntar Pages a main.
Backend: Supabase (apex_data, push_subscriptions, coach_productos, coach_ventas, Edge Functions)
```

### Respaldos (2026-07-06 — doble capa, ambos verificados)
```
1. EN LA DB (no depende de la PC): pg_cron "apex-daily-backup" 8:00 UTC diario
   → apex_daily_backup() snapshotea apex_data + user_data en apex_data_backups.
   Retención: 14 diarios + domingos por 90 días. (Reemplazó al semanal 2026-07-06.)
2. FUERA de Supabase: scripts/backup-local.mjs + Tarea de Windows "AVI backup Supabase"
   (diaria 8:00 pm, corre al prender si estaba apagada) → exporta user_data, apex_data,
   push_subscriptions, coach_productos, coach_ventas (v748: ventas de suplementos del coach) y tienda_pedidos (v756)
   y cuentas auth (uid↔email) a Desktop\AVI\backups\ (45 días).
   Requiere la llave secreta NUEVA (API keys → Secret keys → default; cambiada el 28-dic-2026) en %USERPROFILE%\.avi\service-role.key (JAMÁS en el repo).
   Las 6 Edge Functions ya la reciben: la variable se sigue llamando SUPABASE_SERVICE_ROLE_KEY, pero por dentro trae la nueva (medido en edge_logs).
Restaurar: corrupción de datos → snapshot de apex_data_backups; pérdida del proyecto → JSON local.
```

### VAPID Keys (push notifications)
```
PUBLIC:  BE2kAQBdBd0R55OJNX8aQBqBBAwzik1sEicKapQD0G0GE6JgIL_umCLYigvvfcklNoJ6g613wHwTYF7Mine_J10   (v837)
PRIVATE: solo en los secretos de Supabase → Edge Functions. Durante el cambio conviven dos parejas:
  VAPID_PUBLIC_2 / VAPID_PRIVATE_2 = la vigente · VAPID_PUBLIC / VAPID_PRIVATE = la anterior, hasta retirarla.
  Comprobar: `daily-notifs` con `dry:true` responde `llave2: "lista …"` (nunca muestra la llave).
```

### SB_KEYS — claves que se sincronizan a Supabase
```js
SB_KEYS = [
  'ax_c',       // clientes
  'ax_e',       // ejercicios
  'ax_m',       // mensajes
  'ax_hist',    // historial
  'ax_pr',      // PRs
  'ax_bw',      // peso corporal
  'ax_tpl',     // plantillas
  'ax_nut',     // nutrición
  'ax_med',     // medidas
  'ax_photos',  // fotos (URLs Supabase Storage desde v1.3.3)
  'ax_cph',     // hash contraseña coach
  'ax_site',    // sitio web del coach
  'ax_ce',      // ejercicios custom
  'ax_cn',      // nombre del coach
  'ax_nequi',   // ✅ v1.3.3 — número Nequi del coach
]
// ax_cp ELIMINADO — contraseña legacy del coach no debe sincronizarse
// ax_msgreads viaja en coach_settings (está también en _COACH_SETTINGS_KEYS)
```

---

## 🎨 SISTEMA DE DISEÑO

### Tokens CSS — los 3 bloques `:root` (light / dark-auto / dark-manual)
```css
/* Fondos */
--bg:#F4F4F0   --w:#FFF   --br:#E5E5DF   --br2:#D0D0C8
--surface:#F9F9F6                          /* ✅ v1.3.0 */

/* Tipografía */
--t1:#1A1A1A   --t2:#636363   --t3:#6C6C6C   /* claro; oscuro: --t2:#8FAF98 --t3:#669B74.
   Valores REALES verificados el 12-oct-2026: --t3 ya NO es el gris claro #B0B0B0 (la FASE 3 lo
   oscureció para que se lea) — un sabotaje de contraste con --t3 no apaga nada */

/* Verde marca (valores REALES corregidos 2026-07-13 — el doc decía #2D6A4F y no era) */
--g:#0A7C5B   --g2:#13B583   --gl:#D3F4E8   --gt:#06402E (claro) / #5FE3B0 (oscuro)

/* Gráficas SVG (v351) — conscientes del tema */
--chart-g: var(--g) claro / var(--gt) oscuro   --chart-or: var(--or)
/* Movimiento (FASE 0 v329) */
--ease-out:cubic-bezier(.23,1,.32,1)   --dur-fast:160ms   --dur:220ms

/* Semánticos */
--or:#E76F51   --orl:#FDE8E0   /* alerta */
--bl:#457B9D   --bll:#E0EBF4   /* info */
--yl:#E9C46A   --yll:#FEF6DE   /* advertencia */
--rd:#E63946   --rdl:#FCE4E6   /* error */
--accent3:#10E0A0               /* acento terciario — el doc decía #A855F7 y NO era
                                   (verificado 2026-08-19 en los 3 bloques :root) */
--emerald-hdr / --on-emerald / --on-accent3   /* superficie esmeralda: topbar + héroe de «Hoy».
                                   Declaradas UNA vez: es oscura en los DOS temas. */

/* Forma */
--r:12px   --rsm:8px   --rlg:18px
--sh:0 2px 10px rgba(0,0,0,.06)
--sh2:0 6px 28px rgba(0,0,0,.10)
```

### Dark mode
- **Auto:** `@media (prefers-color-scheme: dark)` — sigue el sistema
- **Manual:** clase `.dark` en `<body>` — toggle ☀️/🌙/⚙️ persistido en `ax_theme`

### Clases reutilizables — SIEMPRE usar antes de crear nuevas
`.btn .bp .bg .bd .bo .bsm` — botones
`.card .ch .cb .ctitle` — tarjetas
`.tag .tg .tb .to` — etiquetas
`.inp .sel .ilbl .llbl` — formularios
`.ph .ptitle .psub` — encabezados de página
`.empty .eico .etxt .esub` — estados vacíos
`.mdbg .md .mdlg .mdtitle .mdfooter` — modales
`.cntab .cnp` — tabs del asesorado
`.cli .cav .cn .cm` — list items

---

## 🔑 FUNCIONES CLAVE — en [`docs/funciones-clave.md`](docs/funciones-clave.md)
Referencia por área (sync y persistencia, membresía, auth, renderizado, notificaciones, modalidades, generador de
rutinas, auto-registro, hábitos, coach inteligente, gamificación). Consultarla antes de crear una función que quizá ya existe.

## 🔒 SEGURIDAD — ESTADO ACTUAL (v1.4)

| Área | Estado |
|---|---|
| XSS en innerHTML | ✅ `esc()` aplicado: nutrición, perfil, rutinas, progreso, notificaciones, fotos |
| `photo.src` en `<img>` | ✅ Validado que sea `data:image/...` o `https://` antes de insertar |
| Sesión localStorage | ✅ `expiresAt: now + 30 días` — `tryAutoLogin` valida expiración |
| CORS Edge Functions | ✅ Solo los dos orígenes de la app: `https://kronos-apex.github.io` y `https://app.avientrena.com` (`conCors` por petición, v657; desplegado v662). NO usar `*` |
| Contraseña coach | ✅ SHA-256 en `ax_cph`, legacy `ax_cp` no sincroniza |
| Contraseñas asesorados | ✅ SHA-256 con clientId como salt, migración automática |
| Login con membresía vencida | ✅ **`overdue` SÍ entra, en AVI FREE** (v564, `premiumLocked` apaga lo premium sin tocar su tier); `inactive` bloqueado; `pending` (nuevo sin pago) SÍ entra |
| Consentimiento de MENORES | ✅ **v565:** la edad decide qué permiso se pide y `consentEvidence` **no puede firmar `adulto:true` con edad de menor**; sin nombre del acudiente no emite evidencia. Ambas altas (auto-registro y coach) capturan. Antes había UNA sola casilla obligatoria («soy mayor de 18») y el menor **tenía** que mentir |
| VAPID private key | ✅ Solo en variables de entorno Supabase — jamás en frontend |
| send-push Edge Function | ✅ **v426:** resuelve al usuario por su JWT (`auth.getUser`) + autoriza el destinatario (a sí mismo · a `_coach` sus asesorados · a un asesorado solo su coach). Antes el candado era la anon key PÚBLICA (hallazgo H1) |
| Pre-commit hook | ✅ Bloquea secrets hardcodeados antes de cualquier commit. **[14] (29-sep):** también las contraseñas literales y todo valor que viva en `~/.avi`, leído al correr (antes el propio hook llevaba una contraseña real escrita) |
| Service Worker | ✅ Archivo estático `sw.js` — NUNCA blob URL (rompe Android Chrome) |
| Sesión que viaja en la mudanza (`#avimv=`) | ✅ **v669:** la llegada solo la acepta si `document.referrer` es el origen viejo, host exacto (`mudanzaReferrerOk`). Antes un enlace armado por otra persona dejaba a quien lo abría dentro de la cuenta ajena (fijación de sesión, auditoría 25-sep) |
| Código de terceros | ✅ **v677:** supabase-js vive en la app (`vendor/supabase-js-2.117.2.js`, el original del paquete de npm, huella afirmada en la suite, `.gitattributes` `vendor/** -text`). Antes venía de un CDN pidiendo «la última 2.x»: 19 versiones en 30 días sin revisión. **Actualizarla es una decisión**: bajar, verificar contra el registro, cambiar nombre + huella + línea del SW |
| Regla de orígenes (CSP) | ✅ **v678:** `<meta>` antes del primer script. Scripts solo de la app; datos solo a Supabase (https+wss) y a `app.avientrena.com`; `object-src 'none'`. `'unsafe-inline'` por los `onclick` (el candado de XSS sigue siendo `esc()`). **Un sitio nuevo se añade a propósito** (la suite fija las directivas) y se re-corre `_verify-csp` |

**Estado de auth (v2.0, Fase 4 completa):**
- ✅ Auth real Supabase + RLS por usuario en `user_data` (`auth.uid()=user_id OR =coach_id`). El login client-side legacy fue eliminado.
- ✅ `apex_data`/`apex_data_backups` cerradas a anon (blob legacy solo como respaldo). Ya NO se descarga toda la DB antes del login.
- ✅ `push_subscriptions` con RLS propia para **authenticated** (policies `push_ins_own` + `push_upd_own` + `push_sel_own`, alcance `*_own` por UID) — el follow-up "mover a autenticado" se CUMPLIÓ en el fix de raíz del cero-suscritos (v320-v324; la policy SELECT faltante fue la causa final, 2026-07-12). Verificado contra `pg_policies` en la auditoría 2026-07-13.
- ✅ **Edge Functions: las 6 exigen identidad real.** `send-push` fue la última (v426): su Bearer era la anon key pública y con eso cualquiera mandaba un push con el texto que quisiera. `daily-notifs` usa un secreto que vive en la BD (v418); las otras 4 resuelven al usuario por su JWT.

---

## ⚖️ PRINCIPIOS INVIOLABLES

1. **No romper nada existente** — cada cambio retro-compatible con datos en localStorage y Supabase
2. **Sin dependencias JS externas** — si cabe en 20 líneas vanilla, va vanilla
3. **Mobile-first siempre** — 360px mínimo, touch targets ≥36px, sin hover-only
4. **Un solo archivo HTML** — jamás proponer múltiples archivos para producción
5. **Tokens CSS del sistema** — nunca valores hardcodeados nuevos
6. **IDs sagrados** — si una función referencia un ID, ese ID no se cambia sin actualizar la función
7. **Roles separados** — jamás mezclar lógica de coach con asesorado
8. **`esc()` en todo innerHTML con datos del usuario** — sin excepciones
9. **Deploy = Lucas QA + Julián QA + pre-commit hook** — los tres, siempre
10. **Mensajes en español neutro** — sin tecnicismos para el asesorado

---

## 🩺 PROTOCOLO — ASESORADO CON LIMITACIÓN FÍSICA

Este protocolo reemplaza el flujo estándar cuando hay lesión activa, postoperatorio o limitación crónica documentada. Aplica también si el historial menciona dolor recurrente o restricción médica.

### Paso 1 — Intake clínico (antes de cualquier diseño)
Recolectar ANTES de invocar agentes deportivos:
- [ ] Diagnóstico: qué articulación, qué estructura (menisco, LCA, manguito, hernia, etc.)
- [ ] Intervención: cirugía / rehabilitación / tratamiento conservador
- [ ] Tiempo post-lesión u operación (semanas o meses exactos)
- [ ] Dolor actual: escala 0-10 en reposo y con actividad
- [ ] Alta médica o fisioterapéutica: sí / no / parcial
- [ ] Ejercicios que el asesorado ya hace sin dolor vs. los que evita

### Paso 2 — Laura audita PRIMERO (veredicto vinculante)
Laura recibe el intake completo + objetivo del asesorado antes de que cualquier otro agente diseñe ejercicios.
- ❌ = no incluir en ningún caso
- 🟡 = modificar antes de continuar
- ✅ = seguro con los parámetros dados

**No diseñar y luego auditar — diseñar CON los límites de Laura ya marcados.**

### Paso 3 — Diseño con restricciones aplicadas
Coach Pro (hombres) o Valery (mujeres) diseña la rutina completa con las restricciones de Laura ya incorporadas. No hay vuelta atrás al auditor para ejercicios que no cambiaron.

### Paso 4 — Revisión nutricional (si hay cambio de carga o protocolo terapéutico)
Andrés Hyp revisa macros y agrega suplementos terapéuticos si aplica (colágeno hidrolizado + Vit C para articulaciones, por ejemplo).

### Paso 5 — Escritura en Supabase (procedimiento seguro)
⚠️ **CRÍTICO — arquitectura offline-first:** el próximo sync de la app sobrescribe cualquier cambio directo en Supabase con los datos de localStorage del dispositivo.

Reglas obligatorias:
1. Siempre hacer **REPLACE TOTAL** de `routines[]` — nunca append de rutina individual
2. Confirmar con el usuario que la app no está abierta en ningún dispositivo del asesorado
3. Verificar con SELECT después de insertar — antes de dar la operación por completa
4. Si el asesorado tiene la app instalada: pedirle que abra y cierre una vez tras la actualización (forza sync desde Supabase → localStorage)

### Paso 6 — Comunicación al asesorado (Sofía revisa tono)
- Mensaje 1: explicar el cambio de rutina — qué cambió, por qué, qué esperar
- Mensaje 2 (si aplica): protocolo nutricional terapéutico con instrucciones claras
- Incluir siempre criterios de automonitoreo: "Para si sientes X, avísame"
- Sin tecnicismos en el texto que lee el asesorado

---

## 🤖 PIPELINE AUTOMÁTICO — REGLA CARDINAL

**El orquestador activa el equipo correcto automáticamente. El usuario no necesita nombrar agentes.**

### Ruteo automático por señal en el pedido

| Si el pedido menciona... | Agente obligatorio |
|---|---|
| lesión, rodilla, hombro, columna, limitación física, postoperatorio, dolor, rehabilitación | **Laura** audita seguridad primero — su veredicto es vinculante |
| ejercicio, rutina, serie, músculo, calentamiento, progresión | **Coach Pro** valida primero |
| asesorada mujer, programa femenino, glúteos, postparto, recomposición femenina | **Valery** valida primero |
| hipertrofia, ganar músculo, masa, bulk, macros, proteína, calorías, suplemento, creatina, periodización, deload | **Andrés (Hyp)** valida primero |
| plan nutricional, macros, calorías para un asesorado, nutrición deportiva | **Andrés (Hyp)** calcula y aprueba |
| apariencia, diseño, color, se ve, layout, dark mode | **Isabella** propone → Diego implementa |
| mensaje al asesorado, texto visible, toast, onboarding | **Sofía** revisa tono |
| precio, cobro, plan, retención, prospecto | **Camilo** analiza |
| Supabase, SQL, tabla, sync, Edge Function | **Andrés DBA** |
| feature nueva / "quiero que..." / "necesito..." | **Valentina** prioriza primero |
| datos, métricas, cohortes, churn | **Mateo** (mínimo 10 asesorados) |

### Secuencia obligatoria antes de CUALQUIER deploy

```
Cambio implementado
    ↓
Lucas QA (funcional) — flujos, visibilidad, edge cases
    ↓ solo si 🟢
Julián QA (estático) — sintaxis, IDs, duplicados, SB_KEYS, secrets
    ↓ solo si 🟢
pre-commit hook — 7 checks automáticos (bloquea si falla)
    ↓ solo si 🟢
git push origin main
```

**Nunca se despliega sin Lucas + Julián. Ni hotfixes "simples". Ni cambios de texto.**

---

## 📝 PROTOCOLO DE TRABAJO

### Antes de tocar código
1. Lee `index.html` para entender el estado actual
2. Identifica exactamente qué funciones/IDs/secciones se van a tocar
3. Describe el plan: qué cambia Y qué NO cambia

### Al ejecutar
4. Cambios quirúrgicos — solo lo necesario, nada más
5. `esc()` en cualquier `innerHTML` que reciba datos del usuario
6. Campo nuevo en DB → actualizar SB_KEYS si debe sincronizar
7. Sin funciones duplicadas — verificar antes de añadir

### Al entregar (deploy)
8. Lucas QA funcional → Julián QA estático → deploy si ambos 🟢
9. **Actualizar CLAUDE.md** — parte obligatoria del deploy (Paso 6 del skill avi-deploy)

### Al cerrar sesión
10. Revisar si algo relevante ocurrido en la sesión **no llegó a deploy** pero debería quedar documentado:
    - Decisiones de arquitectura tomadas
    - Campos o funciones nuevas que ya existen en el código
    - Bugs conocidos identificados pero no resueltos
    - Cambios en el roadmap
11. Si hay algo: actualizar CLAUDE.md y commitear con `docs: notas de sesión`
12. Si no hay nada nuevo: confirmarlo — "CLAUDE.md revisado al cierre, sin cambios."

**El CLAUDE.md desactualizado es tan peligroso como el código sin QA — la próxima sesión arranca con contexto falso.**

---

## 🧠 GOTCHAS VIGENTES — en [`docs/gotchas.md`](docs/gotchas.md)
Las ~200 lecciones que no expiran viven ahí, por zona: **Seguridad física del asesorado · Navegación y botón atrás ·
Edición de código (Windows) · Deploy / producción · Harnesses E2E / CDP · App / datos** (la más larga).
**Antes de tocar una zona: `grep -n "<función o tema>" docs/gotchas.md` y leer lo que salga. No se lee entero (~390 KB).**
Gotcha nuevo → `docs/gotchas.md`, dentro de su zona. Aquí solo se resumen las que muerden en CADA sesión:
- **Windows:** jamás perl/sed sobre archivos con tildes; los scripts con barras invertidas van a ARCHIVO (los heredocs de Git Bash las comen); escritura atómica (`.tmp` + `rename`); los finales de línea no son estables (CRLF en la copia de trabajo, LF en el checkout de CI) — editar respetando el del archivo.
- **Versión:** `?v=NNN` (index.html) y `CACHE_NAME` (sw.js) siempre juntos (check [10] del hook).
- **Publicar:** un `git push` NO publica — `node scripts/publicar-hogar.mjs` y `_prodcheck.mjs vNNN`; tras cada push, mirar CI.
- **Harnesses:** corren el index.html local contra el Supabase de PRODUCCIÓN con la cuenta QA; `cloudWriteSealed` impide escribir desde localhost. Esperar el arranque real (`_aviUpdateBusy`), no la presencia del DOM. En festivos colombianos fallan los del entreno del día (la app no programa entreno: no es un defecto).
- **Pruebas:** toda sonda lleva su CONTROL (cobertura y discriminación); un candado puede aprobar por casualidad. Un sabotaje verde es una pregunta: test débil, código sobrante, rama que falta o no se aplicó.
- **Suite:** un test nuevo va ANTES del bloque RESUMEN de `avi.test.js` (debajo no cuenta) y el contador tiene que subir; todo check estático sobre código pasa por `sinComentarios`.
- **Matrices de sabotaje:** commitear ANTES de correrlas (reescriben archivos del repo; un corte de luz los dejó en ceros) y no editar mientras corren; se leen por su CONTROL antes que por sus filas.
- **Datos:** la app es offline-first — arreglar solo en la nube no dura (el teléfono pisa): la auto-cura va en el cliente. Escrituras autenticadas por `AUTH.client()`, nunca `fetch` crudo; todo upsert necesita policy SELECT. `new Date(null)` es 1970 y `Date.parse(0)` es el año 2000: atajar «no hay fecha» antes de construirla.

## 🗺️ ROADMAP — en [`docs/roadmap.md`](docs/roadmap.md)
Backlog vigente, estudios (Fitia/MyFitnessPal), lo hecho por fases y lo congelado. Lo que no se puede olvidar:
- 🧊 **CONGELADOS por decisión del PO:** COMUNIDAD (desde 2026-09-02) y REGISTRO DE ALIMENTOS (desde 2026-08-27). Se mantienen (seguridad y correcciones), no se les añade funcionalidad. Congelar no es esconder ni borrar.
- Ítem nuevo o completado → `docs/roadmap.md`.

## 🎓 EQUIPO

### 🛠️ Técnico
- **Camila** (Engineer) → cambios JS/HTML quirúrgicos
- **Diego R.** (UX/UI) → CSS, tokens, implementación visual
- **Isabella** (Design Strategist) → dirección visual, audit de experiencia — propone, no implementa
- **Andrés Q.** (DBA) → Supabase, SQL, Edge Functions
- **Julián** (QA) → audit estático: sintaxis, IDs, duplicados, SB_KEYS, secrets
- **Lucas** (QA Funcional) → flujos reales, visibilidad DOM, edge cases UX

### 📈 Producto
- **Valentina** (PM) → roadmap, priorización, specs

### 💪 Deportivo
- **Laura** → fisioterapeuta deportiva — audita seguridad en asesorados con lesiones o limitaciones físicas; su veredicto es vinculante antes de cualquier otro agente deportivo
- **Coach Pro / Diego R.** → validación fisiológica de rutinas y ejercicios
- **Valery** → especialista en transformación corporal femenina — valida todo lo relacionado con asesoradas mujeres
- **Andrés (Hyp)** → coach jefe de hipertrofia y nutrición deportiva — el único que aprueba macros, bulk/cut/recomp, periodización avanzada, suplementación y planes nutricionales

### 💬 Negocio
- **Sofía** (CS) → fricción del usuario, onboarding, mensajes
- **Camilo** (Growth) → precios, adquisición, retención, MRR
- **Mateo** (Data) → métricas, cohortes — mínimo 10 asesorados activos

Agentes en `.claude/agents/`. Skills en `.claude/skills/`.

### Skills del proyecto
- `avi-audit` — auditoría estática completa (7 checks)
- `avi-deploy` — pipeline QA → commit → push → CLAUDE.md
- `avi-feature` — pipeline completo de feature nueva
- `avi-generate` — genera rutina + nutrición para un asesorado leyendo su perfil desde Supabase; orquesta el equipo correcto automáticamente según sexo, objetivo, nivel y limitaciones físicas

---

---

*Última actualización: 2026-12-29 — **v847 la coma del iPhone** (las casillas con decimales son `type="text" inputmode="decimal"` y `_decimalLimpia` en app-1 pasa la coma a punto; nunca `type="number"`). 📦 Publicada el 29-dic; falta que la usuaria de iPhone lo confirme. Antes: **v846 «Ya estás en la app nueva»** (quien pasa a AVI 2 lleva `profile.enAvi2`: la pone solo la mudanza y la base no deja que nadie más la toque, migración `20261228_ya_en_avi2`; `enAppNueva`/`enEstaApp` en avi-core, `app2Mostrar` + `#s-app2` en app-2). 📦 Publicada el 28-dic, con la migración ya aplicada; nadie está marcado todavía. Antes: **v845 el peso ya no se corta en celulares angostos o con letra grande** (`.gm-peso` en styles.css: el círculo del número baja debajo del chulo; publicada). Antes: **v844 la aproximación y el dropset cuentan la barra** (`parteConBarra` en avi-core), solo si la persona eligió cuánto pesa la suya (publicada el 25-dic). Antes: **v843 el dropset de una máquina asistida pone más ayuda, no menos** (`dropKgDe` en avi-core, con el peso de la persona; sin él no sugiere; publicada el 25-dic). Antes: **v842 en las máquinas asistidas ya no se propone aproximación** (`llevaAproximacion` en avi-core): ahí el número es la ayuda y la mitad salía más dura (publicada el 25-dic, igual que v837 a v841). Antes: **v841 cuatro arreglos que salieron revisando la app nueva**: la edad ya no le cambia la fecha a la autorización de datos (`consentSame`), una nota para un grupo no cuenta como respuesta (`coachNoteGrupal`), los días del plan en la ficha van por calendario (`planLeido`) y se fue «Cuerpo completo completo». 🔒 Lista sin publicar: va detrás de v837, v838, v839 y v840. Antes: **v840 la semana de descarga tampoco agrega series** (`deloadSets` en avi-core baja o deja igual, nunca sube). Antes: **v839 «Cansado» ya no agrega series** (`_sesionMasCorta` en avi-core, una sola regla para «Cansado» y «En mi periodo · sin energía»). Antes: **v838 un entreno nuevo sale en «Responder entrenos» sin cerrar la app** (`historialDelRefresco` en avi-core, usado por `_pollAuthCoach`; candado por respuesta en `_respGuardar`). 🔒 Se publica junto con v837, después de poner la llave nueva en los secretos. Antes: **v837 llave nueva para los avisos** (`pushDeOtraLlave` en avi-core; `subscribePush` renueva una sola vez la suscripción hecha con la llave anterior; `enviarAviso` en `send-push` y `daily-notifs` firma con la llave de cada suscripción; migraciones `20261224_espera_de_la_ronda_de_avisos` y `20261224_cierres_borrado_propio_y_mudanza`). Antes: **v836 topes en la base y una actualización a medias ya no deja sin app** (`_instalacionEntera` en sw.js; `UD.loadOwn(cols)` para el refresco de 15 s; `sesionSinOpcionales` en avi-core; `CUR.subSoloHoy`; cabeceras en `scripts/hogar-vercel.json`; migración `20261224_topes_por_persona_y_por_hora`; `_verify-instalacion-a-medias`). Antes: **v835 las fichas entran limpias y los avisos aguantan** (`limpiarFila`/`limpiarFilas` y `enlaceDeOtraCuenta` en avi-core, `escJs()` en app-2 para todo dato dentro de un `onclick`, `renderAll` pinta cada pantalla por su lado; en el servidor, `daily-notifs` trata a cada persona aparte y `send-push` firma, recorta y pone tope por hora; migración `20261223_avatar_y_tope_de_avisos`; `_verify-ficha-ajena`). Antes: **v834 las dos fotos del arranque pesan la mitad** (`loading-bg.webp` y `brand/coach-camilo.webp`, 260 → 123 KB; el PO: «no se nota ningún cambio»). Antes: **v833 tras cada versión el teléfono baja solo los archivos que cambiaron** (`_traerVersion` + `_alShell` en sw.js: copia anterior + huella ETag, 304 = se reusa; arnés `_verify-actualizacion-liviana`). Antes: **v832 el diseño y la página también llegan sin notas** (`quitarNotasCss`/`quitarNotasHtml` en `scripts/sin-comentarios.cjs`; una nota pegada a código por los dos lados queda vacía; Chrome lo comprueba con `_verify-sin-notas`). Antes: **v831 la app llega al celular sin las notas técnicas** (`publicar-hogar` quita los comentarios del JS en la copia con `scripts/sin-comentarios.cjs` + acorn; verificado pieza por pieza, misma línea y columna; −47 % comprimido). Antes: **v830 «Ver mi plan» muestra a una mujer a las mujeres** (`revealPhotoFor` en avi-core, misma regla y misma mujer que el cierre). Antes: **v829 «Empezar mi primer entreno» con aire a los lados y la flecha pegada** (`.fr-cta` padding + `text-wrap:balance`, `&nbsp;→`; y 6 arneses al día). Antes: **v828 «Hoy» más limpio: una fila para agua, pasos y comida; «¿Le sumas cardio?» primero después de entrenar** (`filaHabitosModelo`/`rapidosEntrada` en avi-core, `renderHoyFila`/`hoyFilaToggle` + `#cn-habfila` y `ax_hoyfila_<cid>` en app-5, `_todayOrder(training, hecho)` + `_pintarRapidos` en app-4; la racha salió de `coachInsight`; tanda 4, segunda de dos). Antes: **v827 de «Ver mi plan» directo a «Hoy»; la pista explica la serie y el primer cierre pide peso y foto** (`entradaQueSale`/`pistaPrimerEjercicio`/`puntoPartidaPide` en avi-core, `obMarcarVista` + `dobVivas` (cuenta de `DB`) + asistente `desdeCierre` en app-6, `#wf-partida` + `wfPuntoPartidaPintar` en app-4, `dobCerrarConAtras` en el atrás; tanda 4, primera de dos). Antes: **v826 terminar temprano deja «Hoy» en «¡Ya entrenaste hoy!», no en el entreno a medias** (`wfRepintarHoyAlSalir` en gmFinishEarly + `wfRepintarHoy` al salir del cierre; con el guiado embebido nadie repintaba «Hoy»). Antes: **v825 «Responder entrenos»: el coach responde cada entreno con un toque y ella lo lee arriba de «Hoy»** (`entrenosPorResponder`/`respuestasEntreno`/`coachRespuestaMsg` en avi-core, `#h-resp` + `renderResponder` en app-2, `coachNoteToShow` con `ses` → «Andrés te respondió» + `coachNoteResponder` y la línea `#wf-coach` del cierre en app-4; solo coaching al día; el dolor manda; tanda 3, segunda de dos). Antes: **v824 la subida de nivel es una línea del cierre** (`nivelSubido` en avi-core, `#wf-nivel` + `.wf-linea`; se fue la pantalla `#level-up` con la foto de un hombre; tanda 3, primera de dos). Antes: **v823 «En mi periodo» ajusta el entreno por síntomas y el coach nunca lo ve** (`_periodoAjustar`/`PERIODO_SIN_SALTO`/`periodoTocar`/`moodParaHistorial` en avi-core, `periodoPaso` + `moodOpts` + clave local `moodsint_` en app-4, movilidad «Para los cólicos» y `opcPend` en app-6; el historial guarda `dificil`/`bien`, y un día `dificil` más flojo no cuenta para la progresión ni el estancamiento). Antes: **v822 «Cambiar» a la vista y «¿Solo hoy o siempre?» en el momento del cambio** (`planConCambioSiempre`/`planConCambiosDeHoy`/`cambioDecididoAnotar` en avi-core, `#pk-modo` + `pkModoElegir`; «Solo hoy» se anota en `work_<rid>.dc`; auditoría de experiencia, tanda 2). Antes: **v821 «Peso corporal», el cardio cabe en el aro, «Ayuda» y las pestañas de 44 px** (`exTipoTexto` en avi-core: solo se pinta traducido, el dato sigue `Bodyweight`; `.dt-tab` 44; auditoría de experiencia, tanda 1). Antes: **v820 el saludo sale solo la primera vez del día, dura 3 s y nunca con un entreno empezado** (`saludoToca`/`SALUDO_MS` en avi-core, `_entrenoDeHoyEmpezado` en app-4, clave local `ax_cw_dia_<id>`; auditoría de experiencia, tanda 1). Antes: **v819 «¿Terminas por hoy?» es una hoja de AVI, ya no dos ventanas del navegador** (`#m-terminar`, `terminarHojaModelo`/`cambioRutinaHoy` en avi-core, `guardarCambioDeHoy` + `terminarPreguntar` en app-4; cerrar sin elegir nunca cambia el plan; auditoría de experiencia, tanda 1). Antes: **v818 el botón de marcar la serie se ve de 48 px y con palomita; las casillas miden 48 de alto** (`.gm-check`, `.gm-sinput`, pop de 200 ms; auditoría de experiencia, tanda 1). Antes: **v817 el panel del coach (y la misma persona en dos aparatos) ya no borra lo que el otro lado registró** (`unirColumnaAlEscribir` en avi-core, `_unirConNube`/`_unirHistPropio` en app-1; panel, fila propia, reconexión y cola del coach unen con la nube; auditoría R26). Antes: **v816 lo que el asesorado cambia en su plan vuelve a subir, rutina por rutina, y un pago del coach no se borra si el teléfono muere guardando** (`_authBaseSet` guarda copia, `mergeRoutines3` en avi-core, respaldo antes que la base en `_mergeOwnWithCloud`; auditoría R26). Antes: **v815 «Series por músculo» en la ficha del coach** (`volumenCredito`/`volumenSemanal`/`volumenEstado` en avi-core, `renderCoachVolumen` en app-3; zona 6 / 10-20; decisión del dueño). Antes: **v814 la casilla de reps nace en blanco y sin el número la serie no se marca** (`repsFaltan` + `_gmPideReps`; se fue `gmRepsDefault`; decisión del dueño). Antes: **v813 «hoy busca +1» en los ejercicios con el peso del cuerpo** (`progressionPlanReps` + rama `reps` de `_progressInfo`; auditoría R25 A2-3, decisión D3). Antes: **v812 «Haz de 7 a 10 repeticiones» en el ejercicio que toca** (`metaRepsTexto` + línea 🎯 sin plan; auditoría R25 A2-2, decisión D2). Antes: **v811 el aviso del descanso ya no tapa el chat** (`_gmPosRestMini` + `restMiniBottom`; medida de cajas en `_guiado-suite` S8c; auditoría R25 H3). Antes: **v810 el HIIT y el cardio no se reinician solos** (`GM.hiitRun` + `_gmHiitPintar`; tarjeta del cardio en marcha con «Ver el cardio»; auditoría R25 H2/H4). Antes: **v809 preguntar antes de cortar un cardio o un HIIT, y los botones de «Hoy» funcionan con el descanso** (`gmAntesDeCambiar` reemplaza a `gmPararAntesDeCambiar`; hoja `#m-cortar`; `_antesDeCambiarHoy`; auditoría R25). Antes: **v808 «Cambiar ejercicio»: primero la que escogió el coach** (`ALTERNATIVAS_COACH`, `alternativaCoach`, `CUR.subFrom`; el selector quita el mismo ejercicio; auditoría R25). Antes: **v807 la plantilla ya no deja dos días iguales seguidos** (`genSepararPiernas(dias, piernas, iguales)`; auditoría R25). Antes: **v806 mover un ejercicio funciona al primer toque, aunque corra el descanso** (`gmPararAntesDeCambiar` para los relojes ANTES de mover, cambiar ejercicio o cambiar el ánimo). Antes: **v805 las plantillas de inicio para todos** (2 a 5 días en gimnasio, casa, peso corporal y parque, de cualquier nivel; `PLANTILLAS_INICIO`, `plantillaInicioFor` sin filtro de nivel; el día repetido se numera «… A 2»). Antes: **v804 el Clean & Press (e69) más lento en los extremos** (bucle de 5,54 s a 24 fps; fundido en los saltos). Antes: **v803 el Clean & Press (e69) con video** (en `EX_VID`). Antes: **v802 la elevación frontal a una mano (e53) con video** (en `EX_VID`). Antes: **v801 7 ejercicios más con video** (e31 tríceps a una mano en polea, e30 tríceps sobre la cabeza con cuerda, e77 flexiones en pared, e110 press inclinado con barra, e21 face pull, e59 talones sentado en máquina, e319 press militar sentado en `EX_VID`; Motion Control con referencias 3D de fitwill). Antes: **v800 18 piezas del calentamiento con foto** (wac2, wc4, wac1, wa6, wag1, wac4, wc1, wb1, we1, wah1, wag2, wag3, wai3, wai4, wt1, wb2, wg2, we2 en `WARMUP_IMG_IDS`, `media/warmup/{id}.jpg` 720×720; sin foto: las retiradas y wc2, we5, wt2). Antes: **v799 8 ejercicios más con video** (e72 dead bug, e134 bird dog, e15 curl femoral, e45 abducción, e60 aducción, e184 sentadilla con salto, e46 peso muerto piernas rígidas, e75 burpees en `EX_VID`; hechos con Kling Motion Control: movimiento de un video real + el modelo «AVI»). Antes: **v798 13 ejercicios más con foto (tanda 2 de ElevenLabs)** (e231, e233, e252, e260, e272, e289, e293, e303, e330, e336, e341, e348, e367 en `EX_IMG_IDS`; siguen sin foto e286, e271, e254, e278, e279, e302 y e358). Antes: **v797 7 ejercicios con foto hechos con ElevenLabs** (e321, e287, e344, e346, e288, e356, e343 en `EX_IMG_IDS`; fuera e271, e279 y el jalón supino e297). Antes: **v796 Fuera los centrados a mano que sobraban** (el centrado lo da `.btn`). Antes: **v795 Todo botón a lo ancho centra su texto** (`.btn` con `justify-content:center` + `safe center`). Antes: **v794 La tilde de «3 DÍAS» ya no toca «SEMANA COMPLETA» y «¡Listo, entendido!» va centrado** (`_gxAcento`, `#nt-next` con `.bfull`). Antes: **v793 La novedad «Tu entreno, más limpio»** (`AVI_NEWS` v:793). Antes: **v792 Con días de más, «¡Semana completa!» ya no dice «3 de 2 días»** (`gxSemanaTextos`). Antes: **v791 La rutina que elegiste hoy sobrevive a que el celular cierre la app** (`todayPickRecord`/`todayPickResolve`, `todayPickRestore`, clave local `ax_todaypick`). Antes: **v790 La plancha con un solo botón: «▶ Empezar» cuenta y marca la serie sola** (`serieTiempoBoton`, `gmHoldYa`; cierra el lote 3 de la auditoría de UX). Antes: **v789 «¿Cómo te sientes hoy?» sale al tocar Empezar** (`animoAlEmpezar`/`animoLinea`, `#m-animo`). Antes: **v788 Los botones del ejercicio dicen qué hacen: «Técnica · Me duele · Más»** (`ejMasOpciones`, `gmEjMas`, `#m-ejmas`). Antes: **v787 Cómo respirar va en una línea de la tarjeta, sin ventana al empezar** (`gmRespiraHTML`/`gmRespiraMas`). Antes: **v786 El guiado deja abierto solo el ejercicio en el que vas** (`guiadoPlegado`/`guiadoLineaTexto`). Antes: **v785 El volumen vuelve al cierre del entreno** (`wfCifras`). Antes: **v784 «12 reps por pierna»: la app dice cómo se cuentan las reps de los ejercicios de un lado y escaladores va en 30 segundos** (`REPS_LADO_EX`, `repsRotulo`; `EX_SEGUNDOS` para las copias viejas; el récord y la gráfica arrancan de nuevo al cambiar de unidad). Antes: **v783 «En cada lado: 20 + 1,25»: el guiado dice qué discos poner** (en kilos, decisión del dueño; `discosPorLado`/`discosPorLadoTexto`, `gmLadoCard`; cierra el lote 2 de la auditoría de UX). Antes: **v782 La app anota si cada persona la usa instalada** (`client.dev.inst` en el latido, «instalada / desde el navegador» en la ficha del coach, `coachInstaladas` para `scripts/versiones-telefonos.mjs`) **y la guía de iPhone usa íconos, no emojis** (`i-share-ios`). Antes: v781 Instalar la app se pide UNA vez, en el cierre del entreno; la píldora flotante se fue (`renderWfInstall`, `window._aviCanInstall`, fila «Instalar AVI en tu celular» en Ajustes; lote 2 de la auditoría de UX, falta #3 discos). Antes: v780 «¿Otra cosa hoy?» junta los caminos alternos en una hoja (`otraCosaModelo`, `_missedTop`, `#m-otracosa`).*
