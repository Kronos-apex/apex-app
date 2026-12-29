// ══════════════════════ LOGIN ══════════════════════
// ══════════ EXERCISE MIGRATION ══════════
// (1) Agrega ejercicios nuevos sin perder datos del usuario.
// (2) Refresca los campos de catálogo de los existentes (antes solo agregaba, por eso las
//     bibliotecas viejas mostraban fichas sin descSimple/muscleLabel)…
// (3) …PERO respeta lo que el coach editó a mano (marcado en `_ed`): hasta v607 esta función
//     revertía en cada login el nombre/descripción que él acabara de cambiar, sin avisar.
// La regla, la lista de campos y el porqué viven en `refreshCatalogFields` (avi-core).
function migrateExercises(){
  const r=refreshCatalogFields(DB.exercises,defaultExercises,CATALOG_FIELDS);
  DB.exercises=r.list;
  if(r.changed){sv('ax_e',DB.exercises);log(`AVI: catálogo refrescado OK (${r.added} nuevos, ${r.refreshed} campos; ${r.kept} respetados del coach)`);}
}

// Autolimpia la biblioteca local (ax_e) aunque la nube no sincronice. Quita:
// (1) ids RETIRADOS a propósito (REMOVED_EXERCISES, ej. e38 = duplicado de e15);
// (2) FANTASMAS: ejercicios con id NO-catálogo cuyo nombre DUPLICA a uno del catálogo
//     (ej. una "Prensa de Pierna" custom que reaparece). Remapea las rutinas al id bueno.
// Los customs legítimos (nombre único, ej. "Remo Australiano") se conservan.
// 2026-07-28: los dos repoblados del catálogo metieron el MISMO ejercicio con otro nombre.
// Se retira el duplicado y se remapea al original (que conserva nivel, foto y mapa muscular);
// al original se le añadió el nombre alterno para que siga saliendo al buscarlo.
//   e181 «Escaladores» = e81 (ahora «Escaladores (Mountain Climbers)»)
//   e208 «Caminata del Granjero» = e136 «Caminata del Granjero (Farmers Walk)»
//   e221 «Pullover con Mancuerna» = e137 «Pullover con Mancuerna en Banco»
//   e224 «Press Francés con Barra Z» = e12 (ahora «Press Francés con Barra Z (Skull Crushers)»)
//   e227 «Curl de Bíceps en Banco Inclinado» = e121 (ahora «Curl en Banco Inclinado con Mancuernas»)
// REMOVED_EXERCISES vive en avi-core.js desde v484 — lo necesitan el arranque del coach Y el del
// asesorado, y dos copias del mapa serían dos verdades sobre el mismo hecho.
// Fantasmas por PATRÓN de nombre: el match exacto no caza variantes ("Prensa" a secas
// vs "Prensa de Pierna" del catálogo — por eso sobrevivió la prensa fantasma). Cualquier
// ejercicio NO-catálogo cuyo nombre matchee se elimina y sus rutinas van al id bueno.
const REMOVED_NAME_PATTERNS=[[/prensa|leg ?press/,'e36']];
function dedupeExercises(){
  const nf=s=>(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
  const catIds=new Set(defaultExercises.map(e=>e.id));
  const catName={}; defaultExercises.forEach(e=>{catName[nf(e.name)]=e.id;});
  const remap=Object.assign({},REMOVED_EXERCISES);
  (DB.exercises||[]).forEach(e=>{
    if(!e||!e.id||catIds.has(e.id))return;
    const n=nf(e.name);
    let t=catName[n];
    if(!t){ const hit=REMOVED_NAME_PATTERNS.find(([rx])=>rx.test(n)); if(hit)t=hit[1]; }
    if(t&&t!==e.id)remap[e.id]=t;
  });
  const drop=new Set(Object.keys(remap));
  // Además: entradas sin id y entradas con el MISMO id repetido (se queda la primera).
  const seen=new Set(); let extra=0;
  const clean=(DB.exercises||[]).filter(e=>{
    if(!e||!e.id){extra++;return false;}
    if(drop.has(e.id))return false;
    if(seen.has(e.id)){extra++;return false;}
    seen.add(e.id); return true;
  });
  if(!drop.size&&!extra) return;
  DB.exercises=clean;
  (DB.clients||[]).forEach(c=>(c.routines||[]).forEach(r=>(r.exercises||[]).forEach(ex=>{
    if(ex&&remap[ex.id]){
      ex.id=remap[ex.id];
      // Refresca también nombre/ícono/músculo del id bueno: dejar el nombre viejo
      // ("Fondos Gironda...") seguiría confundiendo aunque el id ya esté remapeado.
      const cat=defaultExercises.find(d=>d.id===ex.id);
      if(cat){ex.name=cat.name;ex.icon=cat.icon;ex.muscle=cat.muscle;}
    }
  })));
  // 🔴 v484 — LOS RÉCORDS TAMBIÉN SE REMAPEAN. Hasta aquí se movían el catálogo y las RUTINAS, y
  // el récord se quedaba en el id muerto: la rutina pasaba a `e15` y su marca seguía en `e38`, así
  // que la app dejaba de encontrarla. Medido el 14-ago: 3 récords varados y Mario sin peso
  // sugerido en un ejercicio donde tiene 30 kg. Puerta cerrada, ventana abierta (clase de v424).
  let _prMoved=0;
  if(typeof prsRemapRetired==='function'){
    Object.keys(DB.prs||{}).forEach(cid=>{
      const res=prsRemapRetired(DB.prs[cid],remap);
      if(res.moved){ DB.prs[cid]=res.prs; _prMoved+=res.moved; }
    });
  }
  try{ sv('ax_e',DB.exercises); sv('ax_c',DB.clients); if(_prMoved)sv('ax_pr',DB.prs); }catch(e){}
  log('AVI: dedupe — '+(drop.size+extra)+' ejercicio(s) fantasma/duplicado(s) eliminados'
    +(_prMoved?' · '+_prMoved+' récord(s) reasignados al ejercicio bueno':''));
}

// ══════════════════════════════════════════
// SECURITY UTILS — v2.0
// ══════════════════════════════════════════

// ── XSS: sanitize before any innerHTML insertion ──
function esc(s){
  if(s==null)return '';
  return String(s)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#x27;');
}
// v835 · Para un texto que va DENTRO de un botón: onclick="f('${escJs(x)}')". Ahí `esc()` no protege: el navegador
// deshace `&#x27;` antes de leer el código, y una comilla en el dato se sale del texto. Un id normal queda idéntico.
function escJs(s){
  if(s==null)return '';
  return String(s).replace(/[^\w .:,;@#%+*/()\[\]{}|~!?=$\u00a1-\u2027\u202f-\ud7ff\ue000-\uffff\ud800-\udfff-]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
}

// ── Password hashing (SHA-256 via Web Crypto API) ──
// Format stored: "sha256:<hex>" — distinguishable from legacy base64
async function hashPass(plain, salt){
  try{
    const enc=new TextEncoder().encode(plain+(salt||''));
    const buf=await crypto.subtle.digest('SHA-256',enc);
    const hex=Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,'0')).join('');
    return 'sha256:'+hex;
  }catch(e){
    warn('hashPass: crypto.subtle unavailable, using fallback',e);
    return 'sha256:'+_b64enc(plain+(salt||'')); // safe fallback
  }
}
function isHashed(s){return typeof s==='string'&&s.startsWith('sha256:');}

// ── Legacy base64 helpers — kept ONLY for migration reads ──
function _b64enc(s){try{return btoa(unescape(encodeURIComponent(s)));}catch(e){return btoa(s);}}
function _b64dec(s){try{return decodeURIComponent(escape(atob(s)));}catch(e){try{return atob(s);}catch(e2){return s;}}}

// ── Verify a password against stored hash (supports legacy migration) ──
async function verifyPass(stored, plain, salt){
  if(!stored)return false;
  if(isHashed(stored)){
    const h=await hashPass(plain,salt||'');
    return h===stored;
  }
  // Legacy base64 (cuentas viejas pre-SHA-256): se acepta SOLO para migrar al hashear en el
  // próximo guardado. Se ELIMINÓ el "last resort" de texto plano (auditoría 2026-06-21): la
  // verificación nunca debe validar comparando contra una contraseña almacenada en claro.
  try{if(_b64dec(stored)===plain)return true;}catch(e){}
  return false;
}

// ── Coach credential accessors ──
// Coach pass is stored as SHA-256 hash; email/name remain base64 (not secret)
function getCoachEmail(){return _b64dec(ld('ax_ce',_b64enc('coach@apex.com')));}
function getCoachPassHash(){return ld('ax_cph',null);} // new SHA-256 field
function getCoachPassLegacy(){return _b64dec(ld('ax_cp',_b64enc('1234')));} // migration only
function getCoachName(){return _b64dec(ld('ax_cn',_b64enc('Mi Coach')));}
// v640 · El nombre del coach para lo que ve el ASESORADO (imágenes que comparte, portada del día
// 1). En su teléfono `ax_cn` es el «Mi Coach» de fábrica —la fila del coach no se le puede leer—,
// así que manda el que el coach estampó en su ficha. Sin nombre real, '' (quien llama pone su
// respaldo): nunca «Entreno con Mi Coach».
function coachNameForClient(){
  const c=(DB.clients||[]).find(x=>x&&x.id===CUR.clientId);
  if(c&&c.coachName)return String(c.coachName);
  const n=getCoachName();
  return (n&&n!=='Mi Coach')?n:'';
}
// Escribe el nombre del coach en la ficha de cada asesorado que no lo tenga al día. Solo en la
// app del COACH. `sv('ax_c')` sube únicamente las fichas que cambiaron (y fusiona, v623).
function coachStampName(){
  try{
    if(CUR.loggedAs!=='coach'||typeof coachNameStamp!=='function')return;
    if(coachNameStamp(DB.clients,getCoachName()).length)sv('ax_c',DB.clients);
  }catch(e){ warn('AVI: estampar el nombre del coach falló (no bloquea):',e&&e.message); }
}
function getCoachSite(){return ld('ax_site','');}

// ── Verify coach password (SHA-256 preferred, base64 fallback) ──
async function verifyCoachPass(plain){
  const hash=getCoachPassHash();
  if(hash){return await verifyPass(hash,plain,'_coach_'+getCoachEmail());}
  // Legacy: base64
  return getCoachPassLegacy()===plain;
}

// ── Save new coach password as SHA-256 ──
async function saveCoachPass(plain){
  // En AUTH_MODE la contraseña REAL es la de Supabase Auth (con la que el coach inicia sesión):
  // sin esto el cambio era un no-op silencioso (bug #2 auditoría 2026-06-30). Lanza si la nube
  // falla → saveSettings lo reporta en vez de mostrar un "✅" falso. El hash local (ax_cph) se
  // mantiene para el camino legacy/local.
  if(AUTH_MODE){
    const {error}=await AUTH.updatePassword(plain);
    if(error)throw new Error(error.message||'No se pudo actualizar la contraseña en la nube');
  }
  const salt='_coach_'+getCoachEmail();
  const hash=await hashPass(plain,salt);
  sv('ax_cph',hash);
  localStorage.removeItem('ax_cp'); // remove legacy base64 key
}

// ── Client password verify with migration ──
// Salt = clientId (unique per user)
async function verifyClientPass(client, plain){
  return await verifyPass(client.password, plain, client.id);
}

// ── Save client password as SHA-256 ──
async function hashClientPass(plain, clientId){
  return await hashPass(plain, clientId);
}

// Mostrar/ocultar contraseña. Cambia el type del input y el ícono.
// 🔴 17-sep: el botón era un emoji (👁 ↔ 🙈) y por eso esto escribía `textContent`. Ahora lleva el
//    SVG del sprite, así que se intercambia el SÍMBOLO — escribir texto aquí BORRARÍA el icono.
//    La rama de texto se conserva para cualquier botón que no tenga el svg dentro.
function togglePass(btn,id){
  const el=document.getElementById(id); if(!el)return;
  const show=el.type==='password';
  el.type=show?'text':'password';
  const uso=btn.querySelector('use');
  if(uso) uso.setAttribute('href',show?'#i-eye-off':'#i-eye');
  else btn.textContent=show?'🙈':'👁';
  btn.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');
}

// Entrar/registrarse con Google (OAuth). signInWithOAuth redirige a Google y vuelve
// a la app; detectSessionInUrl (config del cliente) procesa la sesión al volver y el
// boot/_enterAuthSession entra solo. Cuentas nuevas → se provisiona su fila (modo libre).
async function loginWithGoogle(){
  const err=document.getElementById('lerr');
  if(!AUTH.ready()){ if(err){err.textContent='Sin conexión para entrar con Google. Revisa tu internet.';err.classList.add('on');} return; }
  try{
    const r=await AUTH.signInGoogle();
    if(r&&r.error){ if(err){err.textContent='No se pudo abrir Google: '+r.error.message;err.classList.add('on');} }
    // Sin error: el navegador ya está redirigiendo a Google.
  }catch(e){ if(err){err.textContent='No se pudo entrar con Google. Intenta de nuevo.';err.classList.add('on');} }
}

// Vincular Google a la cuenta YA logueada (linkIdentity) → luego puede entrar con Google
// sin la clave temporal. Requiere "Manual linking" habilitado en Supabase Auth.
// Traduce los errores de linkIdentity a mensajes accionables en español. El caso real
// (Carla/Luisa/Nayla, auditoría 2026-07-01): la asesorada tocó antes "Continuar con
// Google" en el login → Supabase auto-creó una cuenta vacía con su Gmail → al vincular
// aquí, GoTrue responde identity_already_exists y el toast crudo en inglés (2,5s) no
// dejaba diagnosticar nada.
function _linkGoogleErrMsg(error){
  const code=(error&&error.code)||'';
  const msg=String((error&&error.message)||'').toLowerCase();
  if(code==='identity_already_exists'||msg.indexOf('already linked')>=0)
    return 'Ese Google ya está usado por otra cuenta. Cierra sesión, toca "Continuar con Google" UNA vez (si era una cuenta vacía se limpia sola), vuelve a entrar con tu correo e intenta de nuevo. Si sigue fallando, avísale a tu coach. 🙏';
  if(code==='manual_linking_disabled'||msg.indexOf('manual linking')>=0)
    return 'Conectar Google está desactivado por ahora. Avísale a tu coach.';
  if(code==='access_denied'||msg.indexOf('denied')>=0)
    return 'Cancelaste la conexión con Google. Puedes intentarlo cuando quieras.';
  return 'No se pudo conectar Google. Revisa tu internet e intenta de nuevo.';
}
async function linkGoogle(){
  const c=AUTH.client(); if(!c){toast('Inicia sesión primero');return;}
  try{
    // Marca "vínculo en curso" ANTES de redirigir: al volver de Google el resultado
    // (éxito o #error= en el hash) llega por URL y detectSessionInUrl consume el hash,
    // así que _handleGoogleLinkReturn necesita esta miga para saber que veníamos de aquí.
    try{ localStorage.setItem('ax_glink_pending',String(Date.now())); }catch(_e){}
    const {error}=await c.auth.linkIdentity({provider:'google',options:{redirectTo:location.origin+location.pathname}});
    if(error){ try{ localStorage.removeItem('ax_glink_pending'); }catch(_e){} warn('AVI: linkIdentity falló:',error.code||'',error.message||''); toast(_linkGoogleErrMsg(error),6000); }
    // Sin error: el navegador redirige a Google para autorizar el vínculo.
  }catch(e){ try{ localStorage.removeItem('ax_glink_pending'); }catch(_e){} warn('AVI: linkGoogle lanzó:',e&&e.message); toast(_linkGoogleErrMsg(e),6000); }
}

// Al VOLVER de Google tras linkIdentity: GoTrue devuelve el resultado en la URL
// (#error=... si falló; tokens si funcionó) y supabase-js consume el hash al crear el
// cliente (detectSessionInUrl) → sin esto el error se PERDÍA en silencio (caso Luisa
// 2026-07-02: el vínculo sí quedó pero nadie se lo dijo). _OAUTH_RET (app-1-infra) captura
// el hash/search en parse-time, antes de que el cliente lo consuma.
async function _handleGoogleLinkReturn(){
  // El flag lleva timestamp: si el usuario abandonó en la pantalla de Google y abre la
  // app días después, un flag viejo (>10 min) se descarta EN SILENCIO (sin toast espurio).
  let pending=false;
  try{
    const ts=parseInt(localStorage.getItem('ax_glink_pending'),10);
    localStorage.removeItem('ax_glink_pending');
    pending=!isNaN(ts)&&(Date.now()-ts)<10*60*1000;
  }catch(_e){}
  if(!pending)return;
  // Limpia el hash de la URL (tokens/error) para que un reload no lo re-procese.
  try{ if(location.hash) history.replaceState(history.state,'',location.pathname+location.search); }catch(_e){}
  if(_OAUTH_RET&&_OAUTH_RET.error){
    warn('AVI: retorno de linkIdentity con error:',_OAUTH_RET.code,_OAUTH_RET.desc||_OAUTH_RET.error);
    toast(_linkGoogleErrMsg({code:_OAUTH_RET.code,message:_OAUTH_RET.desc||_OAUTH_RET.error}),8000);
    return;
  }
  // Sin error en la URL: confirma contra el usuario real si el vínculo quedó.
  let linked=false;
  try{ const u=await AUTH.getUser(); if(u)linked=(u.identities||[]).some(i=>i.provider==='google'); }catch(_e){}
  if(linked){
    toast('✅ ¡Google conectado! Ya puedes entrar con un toque.',6000);
    // Si el retorno de Google cayó en el navegador (no en la app instalada), oriéntala.
    try{ if(!matchMedia('(display-mode: standalone)').matches) setTimeout(()=>toast('📱 Puedes volver a la app AVI desde su ícono.',6000),6500); }catch(_e){}
    try{ renderGoogleLink(); }catch(_e){}
  }else{
    toast('No se pudo confirmar la conexión con Google. Revisa en Perfil › Ajustes › Cuenta y acceso e intenta de nuevo.',6000);
  }
}

// Pinta la tarjeta de "Conectar Google" en el perfil (solo en modo auth). Muestra estado.
async function renderGoogleLink(){
  const el=document.getElementById('cn-account-card'); if(!el)return;
  if(!AUTH_MODE||!AUTH.ready()){ el.innerHTML=''; return; }
  let linked=false;
  try{ const u=await AUTH.getUser(); if(u)linked=(u.identities||[]).some(i=>i.provider==='google'); }catch(e){}
  const gsvg='<svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.5 29.3 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12.5 24 12.5c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.5 29.3 4.5 24 4.5 16.3 4.5 9.7 8.9 6.3 14.7z"/><path fill="#4CAF50" d="M24 43.5c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.6 39 16.2 43.5 24 43.5z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2c3.9-3.6 6.1-8.9 6.1-15.1 0-1.2-.1-2.3-.4-3.5z"/></svg>';
  el.innerHTML = linked
    ? `<div class="card" style="margin-bottom:12px"><div class="cb" style="display:flex;align-items:center;gap:10px;font-size:13px;color:var(--t2)"><span style="font-size:18px">✅</span> Tu cuenta está conectada con Google.</div></div>`
    : `<div class="card" style="margin-bottom:12px"><div class="cb"><div style="font-size:13px;color:var(--t2);margin-bottom:10px">Conecta tu Google para entrar con un toque, sin recordar la contraseña.</div><button class="btn bg bsm" onclick="linkGoogle()" style="display:inline-flex;align-items:center;gap:8px">${gsvg} Conectar mi Google</button></div></div>`;
}

async function doLogin(){
  const u=document.getElementById('lu').value.trim().toLowerCase();
  const p=document.getElementById('lp').value;
  const err=document.getElementById('lerr');
  const btn=document.querySelector('.lbtn');

  // ── Rate limiting ──
  if(isLoginBlocked()){
    err.textContent=`Demasiados intentos. Espera ${getLoginBlockRemaining()} segundos.`;
    err.classList.add('on');
    return;
  }

  // Remember me
  const remCk=document.getElementById('l-rem');
  if(remCk&&remCk.checked){localStorage.setItem('ax_rem',u);}
  else{localStorage.removeItem('ax_rem');}
  // Disable button while verifying (prevents double-click timing attacks)
  if(btn){btn.disabled=true;btn.textContent='Verificando...';}
  try{
    // ── Auth real (Supabase) — ÚNICO camino de login (Fase 4) ──
    // Todas las cuentas viven en auth.users; entra por aquí (modo user_data + RLS).
    // ¿Fallo por RED o por credenciales? Son cosas distintas y hasta v563 se trataban igual:
    // sin señal la app decia «Email o contraseña incorrectos» y gastaba un intento (reporte
    // de Carla, 31-ago). Un THROW aqui es que la peticion no llego; un error DEVUELTO con
    // status 4xx es que el servidor juzgo las credenciales. Ver `loginFailIsNetwork`.
    let _falloDeRed=false, _sinConfirmar=false;
    if(AUTH.ready()){
      try{
        const r=await AUTH.signInEmail(u,p);
        if(r&&!r.error&&r.data&&r.data.session){
          err.classList.remove('on');
          resetLoginAttempts();
          await _enterAuthSession(r.data.user);
          return;
        }
        _falloDeRed=(typeof loginFailIsNetwork==='function')
          ? loginFailIsNetwork(r&&r.error, navigator.onLine) : false;
        // v679 · La clave era BUENA: lo que falta es confirmar el correo (ver `loginNeedsConfirm`).
        _sinConfirmar=!_falloDeRed&&(typeof loginNeedsConfirm==='function')&&loginNeedsConfirm(r&&r.error);
      }catch(e){
        warn('AVI auth login (la peticion no llego):',e&&e.message);
        _falloDeRed=true;   // si lanza, no hubo respuesta que juzgara nada
      }
    }
    // ── Fase 4 (v2.0): login SOLO por Supabase Auth — respaldo legacy ELIMINADO ──
    // apex_data quedó cerrado por RLS; el login client-side viejo (coach@apex.com +
    // ax_c con SHA-256) ya no aplica. Todas las cuentas reales viven en auth.users.
    // Si supabase-js no cargó (archivo que no llegó / sin red), avisar de conexión en vez de
    // marcar "contraseña incorrecta" (sería confuso y gastaría intentos).
    // Sin conexion NO se le echa la culpa a su clave NI se le gasta un intento de los 5 que
    // la bloquean 30 segundos: eso seria castigarla por no tener señal.
    if(!AUTH.ready()||_falloDeRed){
      err.textContent=(navigator.onLine===false)
        ? 'No hay internet, así que no pudimos verificar tu cuenta. Si ya habías entrado en este teléfono, ábrela de nuevo y entra sin conexión.'
        : 'No se pudo conectar para entrar. Revisa tu internet e intenta de nuevo.';
      err.classList.add('on');
      return;
    }
    // 🔒 v679 · Sin confirmar NO gasta intento ni dice «contraseña incorrecta»: dice qué falta y deja
    //    pedir el correo otra vez. Marcado estático (sin datos de la persona), por eso va en innerHTML.
    if(_sinConfirmar){
      err.innerHTML='Ya casi: te falta confirmar tu correo. Busca el correo que te mandamos al registrarte (mira también en spam) y toca el enlace.'
        +'<button type="button" class="lerr-btn" onclick="reenviarConfirmacion()">Reenviar correo</button>';
      err.classList.add('on');
      return;
    }
    // Llegar aquí = credenciales inválidas en Supabase Auth → cae a registro de intento.
    // Failed login — record attempt
    const blocked = recordLoginFail();
    if(blocked){
      err.textContent=`Demasiados intentos fallidos. Espera 30 segundos.`;
    } else {
      const rem = MAX_ATTEMPTS - parseInt(sessionStorage.getItem(LOGIN_ATTEMPTS_KEY)||'0');
      err.textContent = rem <= 2
        ? `Email o contraseña incorrectos. ${rem} intento${rem!==1?'s':''} restante${rem!==1?'s':''}.`
        : 'Email o contraseña incorrectos';
    }
    err.classList.add('on');
    document.getElementById('lp').value='';
    document.getElementById('lp').focus();
  }finally{
    if(btn){btn.disabled=false;btn.textContent='Entrar →';}
  }
}

// ══════════════ «OLVIDÉ MI CONTRASEÑA» (v582) ══════════════
// 🔴 EL DEFECTO: `AUTH.resetPassword` y `AUTH.sendMagicLink` están escritas en app-1-infra.js
//    desde el cutover de auth y **no las llamaba nadie**. Quien perdía su contraseña no tenía
//    NINGUNA salida dentro de la app: dependía de escribirle al coach, y el coach no puede
//    cambiársela (la contraseña real vive en Supabase Auth, no en su ficha).
// 🔒 ANTI-ENUMERACIÓN: la respuesta es la MISMA exista o no la cuenta. Decir «ese correo no está
//    registrado» convierte el formulario en un detector de quién es cliente de AVI, y el registro
//    es abierto (cualquiera puede probar correos). Supabase también responde 200 siempre.
let _resetEnviadoAt=0;
const RESET_COOLDOWN_MS=60000;   // el servidor tiene su propio límite; esto evita gastarlo a toques
function _forgotMsg(txt,esError){
  const el=document.getElementById('l-forgot-msg'); if(!el)return;
  el.textContent=txt; el.classList.toggle('err',!!esError); el.style.display=txt?'block':'none';
}
async function pedirResetPass(){
  const inp=document.getElementById('lu');
  const correo=(inp&&inp.value||'').trim().toLowerCase();
  // Sin correo no hay a dónde mandar nada, y eso SÍ se puede decir sin filtrar quién existe.
  if(!correo||correo.indexOf('@')<0){
    _forgotMsg('Escribe primero tu correo aquí arriba y vuelve a tocar.',true);
    if(inp)inp.focus();
    return;
  }
  // 🔒 v679 · Una cuenta con correo de un dominio AJENO (ver `resetPassWouldLeak`): el enlace le llegaría
  //    a un desconocido. No se manda; se le dice la salida que sí existe (su coach).
  if(typeof resetPassWouldLeak==='function'&&resetPassWouldLeak(correo)){
    _forgotMsg('Esa dirección la creó tu coach solo para entrar a AVI, y no te llega a ti. Escríbele: él te pone una contraseña nueva en un momento.');
    return;
  }
  if(!AUTH.ready()){
    _forgotMsg('Para esto necesitas internet: el enlace te lo mandamos por correo.',true);
    return;
  }
  const falta=RESET_COOLDOWN_MS-(Date.now()-_resetEnviadoAt);
  if(_resetEnviadoAt&&falta>0){
    _forgotMsg(`Ya te lo mandamos. Revisa tu correo (y la carpeta de spam); si no llega, vuelve a intentar en ${Math.ceil(falta/1000)} segundos.`);
    return;
  }
  const btn=document.getElementById('l-forgot');
  if(btn){btn.disabled=true;btn.textContent='Enviando…';}
  try{
    const r=await AUTH.resetPassword(correo);
    // 🔒 Un error DEVUELTO por el servidor no se le enseña: puede delatar si la cuenta existe o
    //    si ya se pidió hace poco. Solo se distingue lo que la persona puede arreglar: la red.
    if(r&&r.error) warn('AVI resetPassword:',r.error.message);
    _resetEnviadoAt=Date.now();
    _forgotMsg('Listo: si esa cuenta existe, te llega un correo con un enlace para crear una contraseña nueva. Míralo también en spam. Si tu coach te creó la cuenta, él también te puede poner una contraseña nueva.');
  }catch(e){
    // Un THROW es que la petición no llegó — igual que en doLogin (v563).
    warn('AVI resetPassword (la peticion no llego):',e&&e.message);
    _forgotMsg('No pudimos conectarnos para mandarte el correo. Revisa tu internet e intenta de nuevo.',true);
  }finally{
    if(btn){btn.disabled=false;btn.textContent='¿Olvidaste tu contraseña?';}
  }
}

// ── v679 · Reenviar el correo de confirmación (R14) ──────────────────────────────────────
// Sale solo después de que el servidor dijo `email_not_confirmed`, o sea con la clave CORRECTA:
// no delata si una cuenta existe. Mismo compás de 60 s que «olvidé mi contraseña».
let _confirmEnviadoAt=0;
async function reenviarConfirmacion(){
  const err=document.getElementById('lerr'); if(err)err.classList.remove('on');
  const correo=((document.getElementById('lu')||{}).value||'').trim().toLowerCase();
  if(!correo||correo.indexOf('@')<0){ _forgotMsg('Escribe tu correo aquí arriba y vuelve a tocar «Entrar».',true); return; }
  const falta=RESET_COOLDOWN_MS-(Date.now()-_confirmEnviadoAt);
  if(_confirmEnviadoAt&&falta>0){ _forgotMsg(`Ya te lo mandamos. Míralo también en spam; si no llega, vuelve a intentar en ${Math.ceil(falta/1000)} segundos.`); return; }
  if(!AUTH.ready()){ _forgotMsg('Para esto necesitas internet: te lo mandamos por correo.',true); return; }
  try{
    const r=await AUTH.resendSignup(correo);
    if(r&&r.error) warn('AVI resendSignup:',r.error.message);
    _confirmEnviadoAt=Date.now();
    _forgotMsg('Listo, te lo volvimos a mandar. Míralo también en spam y toca el enlace para entrar.');
  }catch(e){
    warn('AVI resendSignup (la peticion no llego):',e&&e.message);
    _forgotMsg('No pudimos conectarnos para mandarte el correo. Revisa tu internet e intenta de nuevo.',true);
  }
}

// ── La vuelta del correo: crear la contraseña nueva ──────────────────────────────────
// El enlace de recuperación deja la sesión ABIERTA, así que la persona ya entró. Lo que le falta
// es poder entrar MAÑANA: sin esta pantalla, «olvidé mi contraseña» sería media feature.
function openNewPassModal(){
  const err=document.getElementById('np-err'); if(err)err.classList.remove('on');
  const a=document.getElementById('np-new'), b=document.getElementById('np-rep');
  if(a)a.value=''; if(b)b.value='';
  om('m-newpass');
  if(a)setTimeout(()=>a.focus(),120);
}
// v692 · Quién soy, para que mi contraseña no lleve mi nombre ni mi correo. El coach, de sus ajustes;
// el asesorado, de su ficha. Si no se sabe todavía (recuperación antes de hidratar), la regla de siempre.
function _pwWhoMe(){
  if(AUTH_ROLE==='coach') return {name:getCoachName(),email:getCoachEmail(),self:true};
  const c=(typeof DB!=='undefined'&&DB.clients||[]).find(x=>x&&x.id===CUR.clientId);
  return c?{name:c.name,email:c.email,self:true}:null;
}
async function saveNewPass(){
  const err=document.getElementById('np-err');
  const nueva=(document.getElementById('np-new')||{}).value||'';
  const rep=(document.getElementById('np-rep')||{}).value||'';
  const falla=t=>{ if(err){err.textContent=t;err.classList.add('on');} };
  // La regla de contraseña es UNA (`passwordProblem`, avi-core) y es el ESPEJO de la que aplica
  // el servidor: escribir aquí otra distinta sería prometer algo que Supabase rechaza después.
  // v692 · con el nombre y el correo de quien la crea: «Nombre2026» es lo primero que alguien probaría.
  const problema=(typeof passwordProblem==='function')?passwordProblem(nueva,_pwWhoMe()):(nueva.length<8?'Mínimo 8 caracteres':null);
  if(problema){ falla(problema); return; }
  if(nueva!==rep){ falla('Las dos contraseñas no son iguales.'); return; }
  const btn=document.getElementById('np-save');
  if(btn){btn.disabled=true;btn.textContent='Guardando…';}
  try{
    // El COACH lleva además un hash local (`ax_cph`) que `saveSettings` usa para pedirle su
    // contraseña actual: si se le cambia solo en la nube, su propio «cambiar contraseña» dejaría
    // de reconocerle la nueva. `saveCoachPass` escribe las dos.
    if(AUTH_ROLE==='coach'&&typeof saveCoachPass==='function'){ await saveCoachPass(nueva); }
    else{
      const {error}=await AUTH.updatePassword(nueva);
      if(error)throw new Error(error.message||'No se pudo guardar');
    }
    cm('m-newpass');
    try{ window._aviRecovery=false; }catch(_e){}
    toast('✅ Tu contraseña quedó lista');
  }catch(e){
    falla('No se pudo guardar: '+((e&&e.message)||'intenta de nuevo'));
  }finally{
    if(btn){btn.disabled=false;btn.textContent='Guardar mi contraseña';}
  }
}

function logout(){
  CUR.progTab=undefined; CUR.detailTab=undefined; CUR.detailTabFor=undefined; // v709 · la siguiente cuenta no hereda las pestañas
  // F5b: parar los timers del GUIADO al salir (el rest-banner clásico ya no existe).
  try{
    if(typeof GM!=='undefined'){
      if(GM.restTimer){clearInterval(GM.restTimer);GM.restTimer=null;}
      if(GM.hiit){clearInterval(GM.hiit);GM.hiit=null;}
      if(GM.holding&&typeof _gmEndHoldUI==='function')_gmEndHoldUI();
    }
    if(typeof _gmRemoveRestMini==='function')_gmRemoveRestMini();
    if(typeof relWake==='function')relWake();
  }catch(_e){}
  // v704 · Las habitaciones (.sroom) son capas fijas POR ENCIMA de todo: salir con una abierta —desde
  // Ajustes, o porque el servidor cerró la sesión (`_sesionCerrada`)— la dejaba tapando el login y el
  // aviso de sesión cerrada, con su capa de historial colgada (QA Julián). Se cierran todas aquí, con
  // las ventanas que tuvieran encima; la entrada de historial que queda la absorbe el atrás como las
  // huérfanas de una sesión anterior (v572).
  try{
    const abiertas=[...document.querySelectorAll('.sroom.on')];
    abiertas.forEach(r=>r.classList.remove('on'));
    if(typeof AVINAV!=='undefined') AVINAV.layers=Math.max(0,(AVINAV.layers||0)-abiertas.length);
    document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'));
    if(typeof _syncRoomBodyClass==='function') _syncRoomBodyClass();
  }catch(_e){}
  // Limpiar el contexto de push al salir (aviso Julián v320): sin esto, en la MISMA pestaña el
  // 2º asesorado hereda _pushCtx/flags del 1º → se salta su self-heal o reintenta con id ajeno
  // (RLS lo rechaza, pero desperdicia). Mata la clase de bug de contexto stale entre cuentas.
  try{ _pushCtx=null; _clientPushHealed=false; _clientPushPending=false; _coachPushHealed=false; }catch(_e){}
  // P0 (bug reportado por el PO, 2026-07-25): MISMA clase, un módulo más. El objeto CMTY guarda
  // el perfil, el código, los amigos y la BANDEJA DE MENSAJES de quien acaba de salir, y como
  // `renderCommunity()` corta con `if(!CMTY.loaded) cmtyLoad()`, la siguiente cuenta de esta
  // pestaña NO recargaba: veía la identidad de la anterior («en el perfil de Andrea aparecía el
  // mío»). Aquí no se recarga la página, así que el estado hay que devolverlo a cero a mano.
  try{ if(typeof cmtyResetIdentity==='function') cmtyResetIdentity(); }catch(_e){}
  // v756 · MISMA clase (verificador): la tienda guarda catálogo, «Mis pedidos» y caché de la persona que salió; la
  // siguiente cuenta de esta pestaña no puede heredarlos (un menor veía el catálogo, con «No para menores», de una adulta).
  try{ if(typeof tiendaReset==='function') tiendaReset(); }catch(_e){}
  // El uid de la sesión también es identidad: si sobrevive, las claves namespacadas de la
  // siguiente cuenta podrían escribirse con el uid del anterior antes de que entre.
  try{ _authUid=null; }catch(_e){}
  stopMsgPolling();
  // Si estábamos en modo auth: cerrar la sesión Supabase y restaurar el estado legacy
  // en memoria (la próxima cuenta legacy necesita el DB global, no el del usuario auth).
  if(AUTH_MODE){
    try{ AUTH.signOut(); }catch(e){}
    AUTH_MODE=false; AUTH_ROLE='client';
    DB.clients=ld('ax_c',[]);DB.msgs=ld('ax_m',{});DB.history=ld('ax_hist',{});DB.prs=ld('ax_pr',{});
    DB.bodyweight=ld('ax_bw',{});DB.medidas=ld('ax_med',{});DB.nutrition=ld('ax_nut',{});DB.photos=ld('ax_photos',{});
  }
  // Borrar sesión guardada — próxima vez pedirá login
  localStorage.removeItem('ax_session');
  showScreen('s-login');
  // Volver a la pantalla de bienvenida (no al formulario abierto)
  const _cta=document.getElementById('cin-cta'),_card=document.getElementById('cin-card');
  if(_cta)_cta.style.display='flex'; if(_card)_card.style.display='none';
  cinFormMode(false);   // v571 · sin esto, salir con el formulario abierto las escondia PARA SIEMPRE
  const _err=document.getElementById('lerr'); if(_err)_err.classList.remove('on');
  const _cerr=document.getElementById('lclosed'); if(_cerr)_cerr.style.display='none';
  hideClientWelcome(); // cerrar el overlay de bienvenida si seguía visible
  CUR.loggedAs=null;CUR.clientId=null;
  // Pre-fill remembered email
  const rem=localStorage.getItem('ax_rem');
  const uEl=document.getElementById('lu');
  const remCk=document.getElementById('l-rem');
  if(rem&&uEl){uEl.value=rem;if(remCk)remCk.checked=true;}
  else{if(uEl)uEl.value='';if(remCk)remCk.checked=false;}
  document.getElementById('lp').value='';
}

// ── v693 · CUANDO EL SERVIDOR CIERRA LA SESIÓN (R17 A1) ─────────────────────────────────────
// Cambiar la contraseña de alguien, borrar su cuenta o «cerrar sesión en todos» revoca sus sesiones. La
// librería lo nota (al renovar o al pedir el usuario), borra la sesión guardada y avisa `SIGNED_OUT` —
// y NADIE escuchaba: la persona seguía adentro «como sin red», lo que anotaba no subía (el coach no lo
// veía) y al final veía el login sin saber por qué. Ahora sale al login con una frase que lo explica.
// 🔒 Lo que anotó NO se borra: `logout()` deja la copia (`ax_udcache_<uid>`) y la marca de pendiente
//    (`ax_udirty_<uid>`), y al volver a entrar con la misma cuenta `_enterAuthSession` la fusiona y la sube.
const SESION_CERRADA_TXT='Tu sesión se cerró, por ejemplo porque cambiaron tu contraseña. Vuelve a entrar: lo que anotaste en este teléfono está guardado y se sube cuando entres.';
function _avisoSesionCerrada(){
  const cta=document.getElementById('cin-cta'),card=document.getElementById('cin-card'),el=document.getElementById('lclosed');
  if(cta)cta.style.display='none';
  if(typeof cinFormMode==='function')cinFormMode(true);
  if(card)card.style.display='block';
  if(el){ el.textContent=SESION_CERRADA_TXT; el.style.display='block'; }
}
function _sesionCerrada(){
  if(window._aviSesionCerrada)return;
  window._aviSesionCerrada=true;
  try{ logout(); }catch(e){ warn('AVI: salir tras la sesión cerrada falló:',e&&e.message); }
  _avisoSesionCerrada();
}
// Se engancha UNA vez, al entrar. Los cierres nuestros (salir, borrar la cuenta, «acceso pausado») pasan
// por `AUTH.signOut`, que marca `_aviSaliendo`: esos no son «el servidor te sacó».
function _aviVigilarSesion(){
  if(window._aviVigila||!AUTH.ready())return;
  window._aviVigila=true;
  AUTH.onChange((session,evento)=>{
    if(evento==='SIGNED_IN'){ window._aviSaliendo=false; window._aviSesionCerrada=false; return; }
    if(evento!=='SIGNED_OUT'||window._aviSaliendo||!AUTH_MODE)return;
    _sesionCerrada();
  });
}

// v704 · La ventana «Configuración del coach» se volvió la pantalla Ajustes (la misma del asesorado):
// sus campos viven en Ajustes › Tu cuenta de coach. El menú sigue llamando a esta función.
function openSettings(){ openAjustes(); }

async function saveSettings(){
  const name=document.getElementById('st-name').value.trim();
  const email=document.getElementById('st-email').value.trim().toLowerCase();
  const site=document.getElementById('st-site')?document.getElementById('st-site').value.trim():'';
  const cur=document.getElementById('st-cur').value;
  const nw=document.getElementById('st-new').value;
  const rep=document.getElementById('st-rep').value;
  const perr=document.getElementById('st-perr');
  if(perr)perr.style.display='none';   // un error viejo no se queda pegado si este falla por otra razón
  if(!name||!email){toast('⚠️ Nombre y email son obligatorios');return;}
  // Password change requested
  if(cur||nw||rep){
    const curOk=await verifyCoachPass(cur);
    if(!curOk){perr.textContent='La contraseña actual no es correcta';perr.style.display='block';return;}
    // v692 · era «mínimo 6» y el servidor exige 8 con mayúscula, minúscula y número: la misma regla
    // que todas (`passwordProblem`), con su propio nombre y correo.
    const _pp=passwordProblem(nw,{name,email,self:true});
    if(_pp){perr.textContent=_pp;perr.style.display='block';return;}
    if(nw!==rep){perr.textContent='Las contraseñas nuevas no coinciden';perr.style.display='block';return;}
    try{ await saveCoachPass(nw); }
    catch(e){ perr.textContent='No se pudo cambiar la contraseña: '+((e&&e.message)||'error de red')+'. Intenta de nuevo.'; perr.style.display='block'; return; }
    perr.style.display='none';
  }
  sv('ax_cn',_b64enc(name));
  coachStampName();   // v640: que el nombre nuevo les llegue a sus asesorados
  sv('ax_ce',_b64enc(email));
  if(site!==undefined)sv('ax_site',site);
  const nequi=document.getElementById('st-nequi')?document.getElementById('st-nequi').value.trim().replace(/\s/g,''):'';
  DB.nequi=nequi;sv('ax_nequi',nequi);
  document.getElementById('sb-nm').textContent=name;
  // La contraseña ya se guardó: no se deja escrita en los campos.
  ['st-cur','st-new','st-rep'].forEach(i=>{ const el=document.getElementById(i); if(el) el.value=''; });
  // v704: se guarda desde Ajustes › Tu cuenta de coach — se vuelve a la lista consumiendo su capa.
  const _ajSub=document.getElementById('ajustes-sub-room');
  if(_ajSub&&_ajSub.classList.contains('on')){ if(typeof navCloseLayer==='function') navCloseLayer(closeAjustesSub); else closeAjustesSub(); }
  toast('✅ Ajustes guardados');
}
// ── AJUSTES (v704, 10-oct-2026) ──────────────────────────────────────────────────────────────────
// Pedido del PO: *«todo lo que tiene que ver con ajustes, en Ajustes… como una app de verdad»*.
// Referencias (Apple, Android, Hevy, Strava, Fitia, MyFitnessPal, TrainHeroic, Fitsly, WhatsApp):
// el Perfil es quién eres y cómo vas; Ajustes es una LISTA CORTA Y AGRUPADA donde cada fila muestra
// su valor actual y abre su pantalla. Lo que se usa en el momento se queda donde se usa («Silenciar»
// en el descanso). El coach entra por el menú («Ajustes»); el asesorado, arriba a la derecha del
// Perfil. Las dos pantallas son habitaciones (.sroom): capa de historial, letra grande y la franja del
// reloj del iPhone vienen del molde.
function _ajEsCoach(){
  // 🔒 En «Mi entrenamiento» el coach es un asesorado para la pantalla (v700): se pregunta COACH_SELF
  // y AUTH_ROLE, no `loggedAs`, o el coach vería la fila «Mi plan» de alguien que no paga.
  return (typeof COACH_SELF!=='undefined'&&COACH_SELF)||(typeof AUTH_ROLE!=='undefined'&&AUTH_ROLE==='coach')||(typeof CUR!=='undefined'&&CUR.loggedAs==='coach');
}
const _AJ_TITULOS={sonido:'Sonido del entreno',tema:'Tema',letra:'Tamaño de texto',cuenta:'Cuenta y acceso',coach:'Tu cuenta de coach'};
function renderAjustes(){
  const box=document.getElementById('ajroom-list'); if(!box) return;
  const I=typeof aviIcon==='function';
  const fila=o=>{
    const val=o.val?`<span class="aj-val">${esc(o.val)}</span>`:'';
    const cab=`<span class="aj-ic">${o.ic}</span><span class="aj-lbl">${esc(o.lbl)}</span>${val}`;
    if(!o.on) return `<div class="aj-row aj-info" data-aj-row="${o.id}">${cab}</div>`;
    // Una ACCIÓN (cerrar sesión) no lleva flecha: no abre otra pantalla.
    if(o.accion) return `<button type="button" class="aj-row aj-accion" data-aj-row="${o.id}" onclick="${o.on}">${cab}</button>`;
    return `<button type="button" class="aj-row" data-aj-row="${o.id}" onclick="${o.on}">${cab}<span class="aj-chev" aria-hidden="true">›</span></button>`;
  };
  const grupo=(t,filas)=>filas.length?`<div class="aj-grp">${esc(t)}</div><div class="aj-list">${filas.map(fila).join('')}</div>`:'';
  const tema=(typeof THEME_LABEL!=='undefined'&&THEME_LABEL[ld('ax_theme','dark')])||'';
  const letra=(typeof FS_LABEL!=='undefined'&&FS_LABEL[ld('ax_textsize','normal')])||'';
  const sonido=(typeof soundSummary==='function'&&typeof soundPref==='function')?soundSummary(soundPref()):'';
  const coach=_ajEsCoach();
  let html='';
  if(coach) html+=grupo('Tu cuenta',[{id:'coach',ic:I?aviIcon('user',16):'👤',lbl:'Tu cuenta de coach',val:(typeof getCoachName==='function'?getCoachName():''),on:"ajustesAbrir('coach')"}]);
  html+=grupo('Entreno',[{id:'sonido',ic:I?aviIcon('bell',16):'🔔',lbl:'Sonido del entreno',val:sonido,on:"ajustesAbrir('sonido')"}]);
  html+=grupo('Pantalla',[
    {id:'tema',ic:I?aviIcon('contrast',16):'🎨',lbl:'Tema',val:tema,on:"ajustesAbrir('tema')"},
    {id:'letra',ic:I?aviIcon('sliders',16):'🔠',lbl:'Tamaño de texto',val:letra,on:"ajustesAbrir('letra')"}]);
  // v781: la píldora flotante se fue; aquí instala quien dijo «Ahora no» en el cierre (o nunca lo vio). Solo si no
  // está instalada y no es el navegador de una red social. Abre el instalador o, en iPhone, la guía de pasos.
  if(typeof window._aviCanInstall==='function'&&window._aviCanInstall(false))
    html+=grupo('Tu teléfono',[{id:'instalar',ic:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><use href="#i-install"/></svg>',lbl:'Instalar AVI en tu celular',on:'window._aviInstall()'}]);
  if(!coach){
    const c=(DB.clients||[]).find(x=>x.id===CUR.clientId);
    const plan=(c&&typeof settingsPlanSummary==='function')?settingsPlanSummary(c,Date.now()):null;
    const filas=[];
    if(plan) filas.push({id:'plan',ic:I?aviIcon('card',16):'💳',lbl:'Mi plan',val:plan.nombre+(plan.detalle?' · '+plan.detalle:'')});
    if(typeof AUTH_MODE!=='undefined'&&AUTH_MODE) filas.push({id:'cuenta',ic:I?aviIcon('lock',16):'🔒',lbl:'Cuenta y acceso',on:"ajustesAbrir('cuenta')"});
    html+=grupo('Tu cuenta',filas);
  }
  // «Cerrar sesión», como en el menú del coach (en «Mi entrenamiento» también cierra la del coach).
  html+=grupo('Sesión',[{id:'salir',ic:I?aviIcon('logout',16):'↩️',lbl:'Cerrar sesión',on:'ajustesSalir(this)',accion:true}]);
  box.innerHTML=html;
}
function openAjustes(){
  if(typeof closeDrawer==='function') closeDrawer();
  renderAjustes();
  const room=document.getElementById('ajustes-room'); if(!room) return;
  const b=document.getElementById('ajroom-body'); if(b) b.scrollTop=0;
  if(typeof _roomFront==='function') _roomFront(room); else room.classList.add('on');
  if(typeof _syncRoomBodyClass==='function') _syncRoomBodyClass();
}
function closeAjustes(){
  const r=document.getElementById('ajustes-room'); if(r) r.classList.remove('on');
  if(typeof _syncRoomBodyClass==='function') _syncRoomBodyClass();
}
// Lo que antes hacía openSettings al abrir la ventana del coach: cargar sus datos en los campos.
function _ajFillCoach(){
  const set=(id,v)=>{ const el=document.getElementById(id); if(el) el.value=v; };
  set('st-name',getCoachName()); set('st-email',getCoachEmail());
  set('st-site',getCoachSite()); set('st-nequi',DB.nequi||'');
  set('st-cur',''); set('st-new',''); set('st-rep','');
  const pe=document.getElementById('st-perr'); if(pe) pe.style.display='none';
}
function ajustesAbrir(sec){
  const room=document.getElementById('ajustes-sub-room'); if(!room||!_AJ_TITULOS[sec]) return;
  document.querySelectorAll('#ajsub-body .aj-sec').forEach(s=>{ s.hidden=(s.dataset.aj!==sec); });
  const t=document.getElementById('ajsub-t'); if(t) t.textContent=_AJ_TITULOS[sec];
  if(sec==='sonido'&&typeof renderSoundSettings==='function') renderSoundSettings();
  if(sec==='tema'&&typeof setTheme==='function') setTheme(ld('ax_theme','dark'));   // pinta el botón elegido
  if(sec==='letra'&&typeof _syncFsBtns==='function') _syncFsBtns(ld('ax_textsize','normal'));
  if(sec==='coach') _ajFillCoach();
  if(sec==='cuenta'){
    const c=(DB.clients||[]).find(x=>x.id===CUR.clientId);
    if(typeof renderGoogleLink==='function') renderGoogleLink();
    if(c&&typeof renderAccountActions==='function') renderAccountActions(c);
  }
  const b=document.getElementById('ajsub-body'); if(b) b.scrollTop=0;
  if(typeof _roomFront==='function') _roomFront(room); else room.classList.add('on');
  if(typeof _syncRoomBodyClass==='function') _syncRoomBodyClass();
}
// Al volver a la lista, cada fila dice lo que se acaba de elegir.
function closeAjustesSub(){
  const r=document.getElementById('ajustes-sub-room'); if(r) r.classList.remove('on');
  if(typeof _syncRoomBodyClass==='function') _syncRoomBodyClass();
  renderAjustes();
}
// «Cerrar sesión» desde Ajustes (y desde el menú ☰ del coach). Las habitaciones abiertas las cierra
// `logout()` (v704): así vale también cuando la sesión la cierra el servidor con Ajustes abierto.
// v765 · El PO: «sin querer la gente o hasta yo cada rato toco ese botón y me cierro sesión», y volver a
// entrar exige internet y acordarse del correo y la contraseña. El «Salir» de las barras de arriba se fue
// (estaba pegado a «Ayuda» y a la campana) y salir pide DOS toques sobre el propio botón, que se desarma
// solo a los 6 s (regla v568: sin `confirm()`). El primer toque dice qué cuesta volver, y sin red lo avisa.
// El aviso va DENTRO del botón, no en un toast: en el menú ☰ el botón queda abajo y el toast lo tapaba.
function _salirDesarmar(btn){
  if(!btn||btn.dataset.armed!=='1')return;
  btn.dataset.armed=''; btn.classList.remove('armed');
  const l=btn.querySelector('.aj-lbl,.salir-lbl'); if(l) l.textContent='Cerrar sesión';
}
function ajustesSalir(btn){
  if(btn&&btn.dataset.armed!=='1'){
    btn.dataset.armed='1'; btn.classList.add('armed');
    const l=btn.querySelector('.aj-lbl,.salir-lbl');
    if(l){
      l.textContent='¿Seguro? Toca otra vez para salir';
      const n=document.createElement('small'); n.className='salir-nota';
      n.textContent=navigator.onLine===false
        ?'Estás sin internet: si sales ahora, no podrás volver a entrar hasta tener señal'
        :'Para volver a entrar vas a necesitar internet y tus datos de acceso';
      l.appendChild(n);
    }
    setTimeout(()=>_salirDesarmar(btn),6000);
    return;
  }
  logout();
}

// ══════════ v846 · «YA ESTÁS EN LA APP NUEVA» ══════════
// Lo que ve en esta app quien ya pasó a AVI 2 (`enAppNueva`, avi-core), en vez de su rutina: aquí ya no se puede anotar.
// La seña se guarda también en el celular para que sin señal salga lo mismo. Si la persona vuelve a esta app, la pantalla se
// da cuenta sola y la deja entrar.
let _app2Reloj=null;
function _app2Clave(uid){ return 'ax_app2_'+uid; }
function app2Guardada(uid){ try{ return localStorage.getItem(_app2Clave(uid))||''; }catch(e){ return ''; } }
function app2Anotar(uid,sena){ try{ if(sena)localStorage.setItem(_app2Clave(uid),String(sena)); else localStorage.removeItem(_app2Clave(uid)); }catch(e){} }
// ¿Está a mitad de un entreno? Entre serie y serie no hay reloj: lo dicen las series marcadas de hoy. No se usa `_aviUpdateBusy`:
// esa espera también por cualquier ventana abierta, y aquí lo que se escriba en ella ya no se puede guardar.
function _app2Entrenando(){
  const cierre=document.getElementById('workout-finish');
  if((typeof _gmLiveTimer==='function'&&_gmLiveTimer())||(cierre&&cierre.classList.contains('on')))return true;
  const yo=(DB.clients||[]).find(c=>c.id===CUR.clientId), hoy=new Date().toDateString();
  if(!yo||typeof _entrenoDeHoyEmpezado!=='function'||!_entrenoDeHoyEmpezado(yo))return false;
  return !((DB.history&&DB.history[yo.id])||[]).some(s=>s&&s.finishedAt&&new Date(s.date).toDateString()===hoy);
}
// La pasaron con esta app abierta: lo dice el refresco de 15 s, o la base al no recibirle algo. A mitad de un entreno se
// espera a que termine (el refresco vuelve a preguntar): lo que haga queda en el celular y la pantalla se lo dice.
function app2Llego(sena){
  sena=sena||new Date().toISOString();
  if(AUTH_ROLE==='coach'){
    if(COACH_OWN_ROW)COACH_OWN_ROW.profile=Object.assign({},COACH_OWN_ROW.profile,{enAvi2:sena});
    const yo=(DB.clients||[]).find(c=>isSelfClient(c)); if(yo)yo.enAvi2=sena;
    if(COACH_SELF)app2Mostrar({coach:true,row:COACH_OWN_ROW});
    return;
  }
  if(!_authUid)return;
  app2Anotar(_authUid,sena);
  if(_app2Entrenando())return;
  if(typeof _refreshAuthCache==='function')_refreshAuthCache();
  location.reload();
}
// o = {coach:true} cuando es el coach entrando a «Mi entrenamiento» · row = su ficha en la nube (sin ella no hay cifras).
function app2Mostrar(o){
  o=o||{};
  const $=id=>document.getElementById(id), row=o.row||null, sena=(row&&row.profile&&row.profile.enAvi2)||o.sena||'';
  const desde=enAppNuevaDesde({enAvi2:sena}), paso=row?app2Paso(row):[];
  $('a2-t').textContent=o.coach?'Tu entreno ya está en la app nueva':'Ya estás en la app nueva';
  $('a2-p').textContent=(desde?'Desde el '+desde+' entrenas en ':'Ahora entrenas en ')+APP2_NOMBRE+(paso.length?'. Esto ya está allá:':'. Todo lo tuyo ya está allá.');
  $('a2-paso').innerHTML=paso.map(t=>'<li>'+aviIcon('check',20)+'<span>'+esc(t)+'</span></li>').join('');
  $('a2-paso').hidden=!paso.length;
  const conCoach=!!(row&&typeof clientHasCoach==='function'&&clientHasCoach(rowToClient(row)));
  const falta=(!o.coach&&row&&_readAuthDirty(_authUid))?quedoSinPasarTexto(quedoSinPasar(_readAuthRow(_authUid),row)):'';
  $('a2-falta').hidden=!falta;
  if(falta)$('a2-falta').textContent=falta+' No se ha borrado: '+(conCoach?'díselo a tu coach':'escríbenos')+' antes de quitar esta app.';
  // Abrirla de un toque solo se puede en Android. Si no está instalada, Android vuelve aquí con `?app2=falta`.
  const android=/Android/i.test(navigator.userAgent||''), volver=location.origin+location.pathname+'?app2=falta';
  const abrir=$('a2-abrir'); abrir.hidden=!android; abrir.textContent='Abrir '+APP2_NOMBRE;
  if(android)abrir.href='intent://#Intent;scheme=avi2;S.browser_fallback_url='+encodeURIComponent(volver)+';end';
  const noEsta=/[?&]app2=falta\b/.test(location.search);
  if(noEsta){ try{ history.replaceState(history.state,'',location.pathname); }catch(e){} }
  $('a2-busca').textContent=noEsta?'No la encontramos en este celular. '+(o.coach?'Instálala y vuelve a tocar el botón.':'Escribe y te ayudamos a instalarla.')
    :(android?'En tu celular tiene':'Búscala en tu celular: tiene')+' este mismo ícono y debajo dice «'+APP2_NOMBRE+'».';
  $('a2-busca').classList.toggle('a2-ojo',noEsta); $('a2-busca').classList.toggle('a2-solo',!android);
  $('a2-ayuda').hidden=!!o.coach; $('a2-ayuda').textContent=(conCoach||!row)?'Escribirle a tu coach':'Pedir ayuda por Instagram';
  $('a2-ayuda').onclick=()=>{ window.open((conCoach||!row)?'https://wa.me/?text='+encodeURIComponent('Hola, AVI me dice que ya estoy en la app nueva y necesito ayuda.'):'https://www.instagram.com/avientrena/','_blank','noopener'); };
  $('a2-salir').textContent=o.coach?'Volver al panel':'Cerrar sesión';
  $('a2-salir').onclick=o.coach?app2VolverAlPanel:logout;
  showScreen('s-app2');
  const w=$('s-app2').querySelector('.a2-wrap'); if(w)w.scrollTop=0;
  try{ $('a2-t').focus({preventScroll:true}); }catch(e){}
  if(!o.coach)_app2Vigilar();
}
function app2VolverAlPanel(){ COACH_SELF=false; CUR.loggedAs='coach'; CUR.clientId=null; showScreen('s-coach'); }
// ¿Volvió a esta app? Se pregunta al regresar a la pantalla, al volver la señal y cada minuto, mientras esta pantalla esté puesta.
function _app2Vigilar(){
  if(_app2Reloj)return;
  const uid=_authUid, sigue=()=>_authUid===uid&&document.getElementById('s-app2').classList.contains('on');
  let preguntando=false;
  const mira=async()=>{
    if(!sigue()){ clearInterval(_app2Reloj); _app2Reloj=null; document.removeEventListener('visibilitychange',alVolver); window.removeEventListener('online',mira); return; }
    if(preguntando||document.visibilityState==='hidden')return;
    preguntando=true;
    try{ const r=await UD.loadOwn('user_id,role,profile->enAvi2'); if(r&&!r.enAvi2&&sigue()){ app2Anotar(uid,''); location.reload(); } }
    finally{ preguntando=false; }
  };
  const alVolver=()=>{ if(document.visibilityState==='visible')mira(); };
  document.addEventListener('visibilitychange',alVolver); window.addEventListener('online',mira);
  _app2Reloj=setInterval(mira,60000);
}

function showScreen(id){document.querySelectorAll('.screen').forEach(s=>s.classList.remove('on'));document.getElementById(id).classList.add('on');}
// v722 · Aquí vivía `aviLoginVideo()`: cargaba el montaje de 1,4 MB del fondo del login. El PO pidió
// quitar esa foto y ese video (el mismo hombre generado en las dos), así que la función se fue con ellos.

// ══════════ TEMPLATES + EXERCISE PROGRESS ══════════
function renderTemplates(){
  const con=document.getElementById('tpl-list');if(!con)return;
  const tpls=DB.templates||[];
  document.getElementById('tpl-lbl').textContent=tpls.length?`${tpls.length} plantilla${tpls.length!==1?'s':''} guardada${tpls.length!==1?'s':''}` :'Rutinas reutilizables para tus asesorados';
  if(!tpls.length){
    con.innerHTML=`<div class="empty" style="padding:50px">
      <div class="eico" style="color:var(--g2)">${typeof aviIcon==='function'?aviIcon('folder',34):'📂'}</div>
      <div class="etxt">Sin plantillas todavía</div>
      <div class="esub" style="margin-bottom:13px">Crea una rutina base y aplícala a cualquier asesorado en segundos</div>
      <button class="btn bp" onclick="openNewTemplate()">+ Nueva plantilla</button>
    </div>`;
    return;
  }
  con.innerHTML='';
  tpls.forEach(tpl=>{
    const exN=(tpl.exercises||[]).length;
    const totS=(tpl.exercises||[]).reduce((s,e)=>s+(parseInt(e.sets)||0),0);
    const div=document.createElement('div');div.className='rc';
    // La etiqueta la TECLEA el coach (input libre "Ej: Fuerza, Volumen, Cardio..."), asi que
    // va escapada como todo lo demas. El delator de que esta era la anomala: el MISMO campo ya
    // salia con esc() en el selector de plantillas de mas abajo — un campo escapado en un sitio
    // y crudo en el de al lado es como se ve un descuido, no una decision.
    const tagHtml=tpl.tag?`<span class="tag tb" style="font-size:10px">${esc(tpl.tag)}</span>`:'';
    // v590 · el aviso va DONDE SE DECIDE aplicarla, no solo al guardar: así el hueco se ve antes
    // de que llegue al plan de una persona, que es como Karen se quedó sin hombros.
    const _gapTpl=(typeof routinePromiseGap==='function')?routinePromiseGap(tpl.name,tpl.exercises):[];
    div.innerHTML=`
      <div class="rch" onclick="this.closest('.rc').classList.toggle('open')">
        <div class="rcnum" style="background:var(--bll);color:var(--blt)">${typeof aviIcon==='function'?aviIcon('folder',16):'📂'}</div>
        <div class="rci">
          <div class="rcname">${esc(tpl.name)} ${tagHtml}</div>
          <div class="rcmeta">${exN} ejercicio${exN!==1?'s':''} · ${totS} series · ${typeof aviIcon==='function'?aviIcon('timer',11):'⏱'}${tpl.restSec||60}s</div>
          ${_gapTpl.length?`<div class="tpl-gap">⚠️ ${esc(routinePromiseText(_gapTpl))}</div>`:''}
        </div>
        <div class="tplacts" style="display:flex;gap:4px;margin-right:4px">
          <button class="btn bp bsm" style="padding:0 12px;min-height:36px;font-size:11px" onclick="event.stopPropagation();applyTemplateToClient('${tpl.id}')">Aplicar →</button>
          <button class="btn bg bsm" style="padding:0 9px;min-height:36px" title="Editar plantilla" aria-label="Editar plantilla" onclick="event.stopPropagation();openEditTemplate('${tpl.id}')">${typeof aviIcon==='function'?aviIcon('pencil',14):'✏️'}</button>
          <button class="btn bd bsm" style="padding:0 9px;min-height:36px" title="Eliminar plantilla" aria-label="Eliminar plantilla" onclick="event.stopPropagation();delTemplate('${tpl.id}')">${typeof aviIcon==='function'?aviIcon('trash',14):'🗑️'}</button>
        </div>
        <div class="rcchev">▼</div>
      </div>
      <div class="rcbody">
        ${tpl.note?`<div style="background:var(--yll);border-radius:var(--rsm);padding:8px 12px;font-size:12px;color:var(--ylt);margin-bottom:9px">💡 ${esc(tpl.note)}</div>`:''}
        ${!(tpl.exercises||[]).length?'<div style="color:var(--t3);font-size:13px">Sin ejercicios</div>':
          (tpl.exercises||[]).map(e=>`
            <div class="exrow">
              <div class="exicon" style="background:${MC[e.muscle]||'#ccc'}18;border:1px solid ${MC[e.muscle]||'#ccc'}30">${exIcon(e)}</div>
              <div><div class="exname">${esc(e.name)}</div><div class="exmet">${esc(typeof exMuscleText==='function'?exMuscleText(e):e.muscle)} · ${esc(typeof exTipoTexto==='function'?exTipoTexto(e.type):e.type)}</div></div>
              <div class="exsets">${exSetsCellHTML(e)}</div>
            </div>`).join('')}
        <div style="padding-top:10px;border-top:1px solid var(--br);margin-top:4px">
          <button class="btn bp bsm bfull" onclick="applyTemplateToClient('${tpl.id}')">${typeof aviIcon==='function'?aviIcon('clipboard',13):'📋'} Aplicar a un asesorado →</button>
        </div>
      </div>`;
    con.appendChild(div);
  });
}

function openNewTemplate(){
  editTplId=null;tplExs=[];tplRestSec=60;pickerTarget='template';
  document.getElementById('mt-title').textContent='Nueva plantilla';
  document.getElementById('save-tpl-btn').textContent='Guardar plantilla';
  ['tf-name','tf-tag','tf-note'].forEach(id=>document.getElementById(id).value='');
  document.querySelectorAll('#tf-rp .rp').forEach(b=>b.classList.remove('on'));
  document.querySelectorAll('#tf-rp .rp')[1].classList.add('on');
  renderTfExList();om('m-template');
}

function openEditTemplate(id){
  const tpl=DB.templates.find(t=>t.id===id);if(!tpl)return;
  editTplId=id;tplExs=(tpl.exercises||[]).map(e=>({...e}));tplRestSec=tpl.restSec||60;pickerTarget='template';
  document.getElementById('mt-title').textContent='Editar plantilla';
  document.getElementById('save-tpl-btn').textContent='Guardar cambios';
  document.getElementById('tf-name').value=tpl.name;
  document.getElementById('tf-tag').value=tpl.tag||'';
  document.getElementById('tf-note').value=tpl.note||'';
  const restMap={45:0,60:1,90:2,120:3,180:4};
  document.querySelectorAll('#tf-rp .rp').forEach(b=>b.classList.remove('on'));
  const idx=restMap[tplRestSec];
  if(idx!==undefined)document.querySelectorAll('#tf-rp .rp')[idx].classList.add('on');
  renderTfExList();om('m-template');
}

function selTR(sec,el){tplRestSec=sec;document.querySelectorAll('#tf-rp .rp').forEach(b=>b.classList.remove('on'));el.classList.add('on')}

function renderTfExList(){
  const con=document.getElementById('tf-exlist');
  if(!tplExs.length){
    con.innerHTML='<div style="color:var(--t3);font-size:13px;padding:14px 0;text-align:center;border:1.5px dashed var(--br2);border-radius:var(--rsm)">Toca "+ Añadir ejercicios" para comenzar</div>';
    return;
  }
  let html=`<div style="display:flex;align-items:center;padding:0 11px 4px;gap:9px">
    <div style="flex:1;font-size:10px;font-weight:700;color:var(--t3);letter-spacing:.5px">EJERCICIO</div>
    <div style="display:flex;gap:5px;align-items:center">
      <div style="width:52px;text-align:center;font-size:10px;font-weight:700;color:var(--blt);letter-spacing:.4px">SERIES</div>
      <div style="width:8px"></div>
      <div style="width:52px;text-align:center;font-size:10px;font-weight:700;color:var(--blt);letter-spacing:.4px">REPS</div>
      <div style="width:28px"></div>
    </div>
  </div>`;
  const inpSt=`width:52px;padding:6px 4px;border:1.5px solid var(--bl);border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:700;text-align:center;background:white;outline:none;color:var(--blt)`;
  tplExs.forEach((e,i)=>{
    html+=`<div style="display:flex;align-items:center;gap:9px;padding:9px 11px;background:var(--w);border:1px solid var(--br);border-left:3px solid ${MC[e.muscle]||'var(--bl)'};border-radius:var(--rsm);margin-bottom:6px">
      ${muscleIcon(e.muscle,20)}
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3;overflow-wrap:break-word">${esc(e.name)}</div>
        <div style="font-size:11px;color:var(--t2)">${esc([typeof muscleHuman==='function'?muscleHuman(e.muscle):e.muscle,e.type].filter(Boolean).join(' · '))}</div>
      </div>
      <div style="display:flex;align-items:center;gap:5px;flex-shrink:0">
        <input type="number" inputmode="numeric" style="${inpSt}" value="${e.sets}" min="1" max="20"
          onchange="tplExs[${i}].sets=Math.max(1,parseInt(this.value)||1);this.value=tplExs[${i}].sets" onfocus="this.select()">
        <span style="color:var(--t3);font-size:14px;font-weight:700">×</span>
        <input type="number" inputmode="numeric" style="${inpSt}" value="${e.reps}" min="1" max="999"
          onchange="tplExs[${i}].reps=Math.max(1,parseInt(this.value)||1);this.value=tplExs[${i}].reps" onfocus="this.select()">
        <button onclick="tplExs.splice(${i},1);renderTfExList()"
          style="width:26px;height:26px;border-radius:50%;border:none;background:var(--rdl);color:var(--rdt);cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0">✕</button>
      </div>
    </div>`;
  });
  con.innerHTML=html;
}

function openPickerForTemplate(){pickerTarget='template';CUR.pkFilter='all';CUR.pkEnv='all';const es=document.getElementById('pk-env');if(es)es.value='all';_pkResetQ();buildFilterBtns('pk-f',pkFilter);renderPickerForTarget();om('m-picker')}
// ── v705 · BUSCAR EN EL SELECTOR DE EJERCICIOS (pedido del PO, 10-oct-2026) ──
// Cada vez que se abre, la búsqueda arranca vacía: la de la vez anterior escondería ejercicios sin
// que nadie supiera por qué. Se busca dentro del músculo y el entorno elegidos; si el nombre existe
// fuera de ellos, el vacío lo dice y ofrece buscar en todos.
function _pkResetQ(){ CUR.pkQ=''; const q=document.getElementById('pk-q'); if(q) q.value=''; }
function pkSearch(v){ CUR.pkQ=String(v||''); renderPickerForTarget(); }
function pkClearQ(){ _pkResetQ(); renderPickerForTarget(); }
function pkSearchAll(){
  CUR.pkFilter='all'; CUR.pkEnv='all';
  const es=document.getElementById('pk-env'); if(es) es.value='all';
  buildFilterBtns('pk-f',pkFilter); renderPickerForTarget();
}

function renderPickerForTarget(){
  const list=document.getElementById('pk-list');
  const _pkModo=document.getElementById('pk-modo'); if(_pkModo) _pkModo.hidden=(pickerTarget!=='substitute'||!!CUR.subSoloHoy);   // v822 · v836: sin «Siempre» si el de hoy no es el del plan
  const env=CUR.pkEnv||'all';
  // 🔴 EN UNA SUSTITUCIÓN SE FILTRA POR LA ZONA QUE DUELE, NO SOLO POR MÚSCULO.
  // Este selector se abre solo tras un reporte de dolor de nivel 🔴 (`painSubmit` → `todaySubstitute`)
  // y filtraba únicamente por `muscle`: a quien decía «me duele la rodilla con esta sentadilla» le
  // ofrecía sentadilla en Smith y sentadilla hack. Hallazgo P0 de Laura.
  // Solo en `substitute`: en el constructor manual del coach NO se filtra — ahí decide una persona
  // y hacerle desaparecer opciones en silencio sería peor (se le MARCA, que es distinto).
  let _pkLim=null;
  if(pickerTarget==='substitute'&&typeof limitationsFor==='function'){
    const _c=DB.clients.find(x=>x.id===CUR.clientId);
    if(_c) _pkLim=limitationsFor(_c,Date.now()).keys;
  }
  // 🔒 El filtro de la zona que duele se aplica SIEMPRE, también a lo que se busca por nombre.
  const _pkOk=e=>!(_pkLim&&typeof exerciseContraindicated==='function'&&exerciseContraindicated(e,_pkLim,DB.exercises));
  const _pkQ=String(CUR.pkQ||'').trim();
  const _pkBase=(typeof searchExercises==='function')?searchExercises(DB.exercises,_pkQ,CUR.pkFilter)
    :DB.exercises.filter(e=>CUR.pkFilter==='all'||e.muscle===CUR.pkFilter);
  const filtered=_pkBase.filter(e=>(env==='all'||(e.env||['gym']).includes(env))&&_pkOk(e));
  // Sin resultados, se dice POR QUÉ (v599). null = no queda NADA que no cargue la zona que duele:
  // eso lo dice el mensaje de esa zona (candado de Laura), no este.
  const _pkVacio=defecto=>{
    if(!_pkQ) return defecto;
    const todos=(typeof searchExercises==='function')?searchExercises(DB.exercises,_pkQ,'all'):[];
    const filtrando=(CUR.pkFilter&&CUR.pkFilter!=='all')||env!=='all';
    if(filtrando&&todos.some(_pkOk)) return '<div class="pk-vacio">Aquí no hay ninguno que se llame así, pero sí en otros músculos o entornos.<br><button type="button" class="btn bg bsm" onclick="pkSearchAll()">Buscar en todos</button></div>';
    // 🔴 Lo buscado carga la zona que duele, pero SIN la búsqueda sí hay con qué cambiarlo: el
    // «Sáltatelo» del candado empujaba a saltarse un ejercicio que tenía 51 reemplazos (Lucas y
    // Julián, QA de v705). Se dice qué pasó y se ofrece volver a la lista.
    if(todos.length&&!todos.some(_pkOk)){
      const sinQ=DB.exercises.some(e=>(CUR.pkFilter==='all'||e.muscle===CUR.pkFilter)&&(env==='all'||(e.env||['gym']).includes(env))&&_pkOk(e));
      return sinQ?'<div class="pk-vacio">Lo que buscaste carga la zona que te duele.<br><button type="button" class="btn bg bsm" onclick="pkClearQ()">Ver los que sí puedes hacer</button></div>':null;
    }
    return '<div class="pk-vacio">Ningún ejercicio se llama así. Revisa cómo lo escribiste.</div>';
  };
  const titleEl=document.getElementById('pk-title');
  // Fase C: modos "excluir 🚫" / "priorizar ⭐" → togglean la lista en c.genPrefs.
  if(pickerTarget==='exclude'||pickerTarget==='prefer'){
    const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c){list.innerHTML='';return;}
    const p=genPrefs(c); const arr=p[pickerTarget];
    if(titleEl)titleEl.textContent=pickerTarget==='exclude'?'🚫 Excluir del generador':'⭐ Priorizar al generar';
    list.innerHTML='';
    filtered.forEach(ex=>{
      const on=arr.includes(ex.id);
      const col=pickerTarget==='exclude'?'var(--rd)':'var(--g)';
      const div=document.createElement('div');
      div.style.cssText=`display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--rsm);cursor:pointer;border:1.5px solid ${on?col:'var(--br)'};background:${on?col+'14':'var(--w)'};margin-bottom:3px;transition:background var(--dur-fast) var(--ease-out),border-color var(--dur-fast) var(--ease-out)`;
      div.innerHTML=`${muscleIcon(ex.muscle,20)}<div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(ex.name)} ${envChips(ex.env)}</div><div style="font-size:11px;color:var(--t2)">${esc([typeof muscleHuman==='function'?muscleHuman(ex.muscle):ex.muscle,ex.type].filter(Boolean).join(' · '))}</div></div><span style="font-size:17px;color:${on?col:'var(--t3)'}">${on?(pickerTarget==='exclude'?'🚫':'⭐'):'+'}</span>`;
      div.onclick=()=>{
        const i=arr.indexOf(ex.id);
        if(i>=0)arr.splice(i,1); else arr.push(ex.id);
        sv('ax_c',DB.clients);
        renderPickerForTarget(); _updateGenPrefBtns(c);
        if(CUR.genStyleId)genWithStyle(CUR.genStyleId); // refresca el borrador detrás
      };
      list.appendChild(div);
    });
    if(!filtered.length)list.innerHTML=_pkVacio('<div style="text-align:center;padding:18px;color:var(--t3);font-size:13px">Sin ejercicios en esta categoría</div>')||'';
    return;
  }
  // Sustituir (usuario en "Hoy"): elegir el reemplazo → _applySubstitute.
  if(pickerTarget==='substitute'){
    // v822 · el título nombra el ejercicio que se cambia (debajo va «Solo hoy | Siempre»).
    if(titleEl)titleEl.textContent=(CUR.subFrom&&CUR.subFrom.name)?'Cambiar '+CUR.subFrom.name:'Cambiar ejercicio';
    list.innerHTML='';
    // v808 · el ejercicio que se cambia NO se ofrece como reemplazo de sí mismo; y, sin búsqueda, la alternativa
    // que escogió el coach va PRIMERO (si pasa el filtro de entorno y la zona que duele). Con búsqueda, la lista de siempre.
    const _from=CUR.subFrom||null;
    let _lista=_from?filtered.filter(e=>e.id!==_from.id):filtered;
    let _alt=null;
    if(!_pkQ&&_from&&typeof alternativaCoach==='function'){
      const a=alternativaCoach(_from.id,DB.exercises,_pkLim);
      if(a&&a.id!==_from.id&&(env==='all'||(a.env||['gym']).includes(env))&&_pkOk(a)) _alt=a;
    }
    const _fila=(ex,extra)=>{
      const div=document.createElement('div');
      div.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:'+(extra?'var(--r)':'var(--rsm)')+';cursor:pointer;border:1.5px solid '+(extra?'var(--g2)':'var(--br)')+';background:'+(extra?'var(--gl)':'var(--w)')+';margin-bottom:3px;min-height:44px;transition:background var(--dur-fast) var(--ease-out),border-color var(--dur-fast) var(--ease-out)';
      div.innerHTML=`${muscleIcon(ex.muscle,20)}<div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(ex.name)} ${envChips(ex.env)}</div><div style="font-size:11px;color:var(--t2)">${extra?esc(extra):esc([typeof muscleHuman==='function'?muscleHuman(ex.muscle):ex.muscle,ex.type].filter(Boolean).join(' · '))}</div></div><span style="font-size:17px;color:var(--gt)">→</span>`;
      div.onclick=()=>_applySubstitute(ex);
      return div;
    };
    const _rotulo=t=>{ const r=document.createElement('div'); r.style.cssText='font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--gt);margin:6px 2px 6px'; r.textContent=t; return r; };
    if(_alt){
      list.appendChild(_rotulo('La que escogió '+(coachNameForClient()||'tu coach')));
      list.appendChild(_fila(_alt,'Cuando no puedas hacer '+(_from.name||'este ejercicio')));
      _lista=_lista.filter(e=>e.id!==_alt.id);
      if(_lista.length) list.appendChild(_rotulo(CUR.pkFilter&&CUR.pkFilter!=='all'?'Otros de '+(typeof muscleHuman==='function'?muscleHuman(CUR.pkFilter):CUR.pkFilter):'Otros ejercicios'));
    }
    _lista.forEach(ex=>list.appendChild(_fila(ex,'')));
    // 🔒 CANDADO DE LAURA (27-ago §4): el selector filtrado NO puede quedarse vacío en silencio.
    // «Sin ejercicios en esta categoría» se lee como un error de la app cuando en realidad la app
    // está haciendo lo correcto — y le deja a la persona la duda de si tiene que hacerlo igual.
    // Con el catálogo de hoy esto le pasa de verdad a un tríceps en gimnasio con codo declarado.
    // Y la última frase es obligatoria: si saltárselo pareciera costarle algo, nadie se lo salta.
    if(!_lista.length&&!_alt){
      const _porQ=_pkVacio(null);
      if(_porQ){ list.innerHTML=_porQ; return; }
      const _porZona=_pkLim&&_pkLim.length&&DB.exercises.some(e=>(CUR.pkFilter==='all'||e.muscle===CUR.pkFilter));
      list.innerHTML=_porZona
        ? '<div style="text-align:center;padding:18px;color:var(--t2);font-size:13px;line-height:1.6">Hoy no tenemos con qué reemplazarlo sin meterte en esa zona.<br><b>Sáltatelo</b> — no cuenta como sesión incompleta.</div>'
        : '<div style="text-align:center;padding:18px;color:var(--t3);font-size:13px">Sin ejercicios en esta categoría</div>';
    }
    return;
  }
  if(titleEl)titleEl.textContent='Seleccionar ejercicio';
  const currentExs=pickerTarget==='template'?tplExs:CUR.routineExs;
  list.innerHTML='';
  filtered.forEach(ex=>{
    const already=currentExs.some(e=>e.id===ex.id);
    const div=document.createElement('div');
    div.style.cssText=`display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--rsm);cursor:pointer;border:1.5px solid ${already?'var(--g2)':'var(--br)'};background:${already?'var(--gl)':'var(--w)'};margin-bottom:3px;transition:background var(--dur-fast) var(--ease-out),border-color var(--dur-fast) var(--ease-out)`;
    div.innerHTML=`${muscleIcon(ex.muscle,20)}<div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(ex.name)} ${envChips(ex.env)}</div><div style="font-size:11px;color:var(--t2)">${esc([typeof muscleHuman==='function'?muscleHuman(ex.muscle):ex.muscle,ex.type].filter(Boolean).join(' · '))} · ${ex.sets}×${ex.reps}</div></div><span style="font-size:17px;color:${already?'var(--g)':'var(--t3)'}">${already?'✓':'+'}</span>`;
    div.onclick=()=>{
      if(already){toast('Ya está en la lista');return}
      if(pickerTarget==='template'){tplExs.push({...ex});renderTfExList();}
      else{CUR.routineExs.push({...ex});renderRfExList();}
      renderPickerForTarget();toast(`+ ${ex.name}`);
    };
    list.appendChild(div);
  });
  if(!filtered.length)list.innerHTML=_pkVacio('<div style="text-align:center;padding:18px;color:var(--t3);font-size:13px">Sin ejercicios en esta categoría</div>')||'';
}

function saveTemplate(){
  const name=document.getElementById('tf-name').value.trim();
  if(!name){toast('⚠️ Escribe un nombre para la plantilla');return}
  if(!tplExs.length){toast('⚠️ Añade al menos un ejercicio');return}
  const data={name,tag:document.getElementById('tf-tag').value.trim(),note:document.getElementById('tf-note').value.trim(),restSec:tplRestSec,exercises:tplExs.map(e=>({...e}))};
  if(editTplId){
    const i=DB.templates.findIndex(t=>t.id===editTplId);
    if(i!==-1)DB.templates[i]={...DB.templates[i],...data};
    toast(`✅ Plantilla "${name}" actualizada`);
  } else {
    DB.templates.push({id:uid(),...data,createdAt:new Date().toISOString()});
    toast(`✅ Plantilla "${name}" guardada`);
  }
  sv('ax_tpl',DB.templates);cm('m-template');renderTemplates();
}

function delTemplate(id){
  const tpl=DB.templates.find(t=>t.id===id);if(!tpl||!confirm(`¿Eliminar la plantilla "${tpl.name}"?`))return;
  DB.templates=DB.templates.filter(t=>t.id!==id);
  sv('ax_tpl',DB.templates);renderTemplates();toast('🗑️ Plantilla eliminada');
}

// Save existing routine as template from client detail
function saveRoutineAsTemplate(cid,ri){
  const c=DB.clients.find(x=>x.id===cid);if(!c)return;
  const r=c.routines[ri];if(!r)return;
  const name=r.name+' (plantilla)';
  DB.templates.push({id:uid(),name,tag:'',note:r.note||'',restSec:r.restSec||60,exercises:(r.exercises||[]).map((e,_ei,_arr)=>({...e})),createdAt:new Date().toISOString()});
  sv('ax_tpl',DB.templates);
  toast(`📂 "${r.name}" guardada como plantilla`);
}

// Apply template: opens client selector if needed
function applyTemplateToClient(tplId){
  const tpl=DB.templates.find(t=>t.id===tplId);if(!tpl)return;
  if(!DB.clients.length){toast('⚠️ Primero añade un asesorado');return}
  // If already in client detail, apply directly
  if(CUR.clientId){
    const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
    openNewRoutineFromTemplate(tpl);
    cm('m-tpl-picker');
  } else {
    // Show client selector
    openTemplateClientSelector(tplId);
  }
}

function openTemplateClientSelector(tplId){
  const tpl=DB.templates.find(t=>t.id===tplId);if(!tpl)return;
  const list=document.getElementById('tpl-picker-list');
  list.innerHTML=`<div style="font-size:13px;color:var(--t2);margin-bottom:10px">¿A qué asesorado quieres aplicar <strong>"${esc(tpl.name)}"</strong>?</div>`;
  enEstaApp(DB.clients).forEach(c=>{
    const div=document.createElement('div');
    div.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--rsm);cursor:pointer;border:1.5px solid var(--br);background:var(--w);transition:background var(--dur-fast) var(--ease-out),border-color var(--dur-fast) var(--ease-out)';
    div.innerHTML=`<div class="cav" style="width:36px;height:36px;font-size:13px;${avcStyle(c.name)}">${esc(ini(c.name))}</div><div style="flex:1"><div style="font-size:13px;font-weight:600">${esc(c.name)}</div><div style="font-size:11px;color:var(--t2)">${(c.routines||[]).length} rutina${(c.routines||[]).length!==1?'s':''}</div></div><span style="color:var(--gt);font-size:13px;font-weight:700">Aplicar →</span>`;
    div.onmouseover=()=>{div.style.borderColor='var(--g2)';div.style.background='var(--gl)'};
    div.onmouseout=()=>{div.style.borderColor='var(--br)';div.style.background='var(--w)'};
    div.onclick=()=>{
      CUR.clientId=c.id;
      cm('m-tpl-picker');
      openNewRoutineFromTemplate(tpl);
    };
    list.appendChild(div);
  });
  om('m-tpl-picker');
}

function openNewRoutineFromTemplate(tpl){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  // v590 · PRIMERO se vacía (hallazgo D2-4): sin esto, el calentamiento y el «por qué» de la
  // rutina que el coach abrió antes —normalmente de OTRO asesorado— se quedaban puestos.
  if(typeof rfBlank==='function')rfBlank();
  document.getElementById('mr-title').innerHTML=`Nueva rutina — <span style="color:var(--gt)">${esc(c.name)}</span>`;
  document.getElementById('save-rut-btn').textContent='Guardar rutina';
  document.getElementById('rf-name').value=tpl.name.replace(' (plantilla)','');
  document.getElementById('rf-note').value=tpl.note||'';
  CUR.routineExs=(tpl.exercises||[]).map(e=>({...e}));
  CUR.restSec=tpl.restSec||60;
  const restMap={45:0,60:1,90:2,120:3,180:4};
  document.querySelectorAll('#rf-rp .rp').forEach(b=>b.classList.remove('on'));
  const idx=restMap[CUR.restSec];
  if(idx!==undefined)document.querySelectorAll('#rf-rp .rp')[idx].classList.add('on');
  renderRfExList();
  // Go to client detail first
  openDetail(CUR.clientId);
  if(typeof detailTab==='function')detailTab('entreno',{quieto:true}); // v707 · detrás del editor, sus rutinas
  setTimeout(()=>om('m-routine'),50);
  toast(`📂 Plantilla "${tpl.name}" cargada`);
}

function openTemplatePicker(){
  if(!DB.templates.length){toast('⚠️ No tienes plantillas guardadas aún');return}
  const list=document.getElementById('tpl-picker-list');
  list.innerHTML='<div style="font-size:13px;color:var(--t2);margin-bottom:10px">Elige una plantilla para cargar:</div>';
  DB.templates.forEach(tpl=>{
    const exN=(tpl.exercises||[]).length;
    const div=document.createElement('div');
    div.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:var(--rsm);cursor:pointer;border:1.5px solid var(--br);background:var(--w);transition:background var(--dur-fast) var(--ease-out),border-color var(--dur-fast) var(--ease-out);margin-bottom:4px';
    div.innerHTML=`<span style="color:var(--g2);display:flex;flex-shrink:0">${typeof aviIcon==='function'?aviIcon('folder',22):'📂'}</span><div style="flex:1"><div style="font-size:13px;font-weight:700">${esc(tpl.name)}</div><div style="font-size:11px;color:var(--t2)">${exN} ejercicio${exN!==1?'s':''} · ⏱${tpl.restSec||60}s${tpl.tag?` · <span style="color:var(--blt)">${esc(tpl.tag)}</span>`:''}</div></div><span style="color:var(--gt);font-size:13px;font-weight:700">Usar →</span>`;
    div.onmouseover=()=>{div.style.borderColor='var(--g2)';div.style.background='var(--gl)'};
    div.onmouseout=()=>{div.style.borderColor='var(--br)';div.style.background='var(--w)'};
    div.onclick=()=>{
      cm('m-tpl-picker');
      // v590 · misma puerta, mismo vaciado previo (hallazgo D2-4).
      if(typeof rfBlank==='function')rfBlank();
      document.getElementById('rf-name').value=tpl.name.replace(' (plantilla)','');
      document.getElementById('rf-note').value=tpl.note||'';
      CUR.routineExs=(tpl.exercises||[]).map(e=>({...e}));
      CUR.restSec=tpl.restSec||60;
      const restMap={45:0,60:1,90:2,120:3,180:4};
      document.querySelectorAll('#rf-rp .rp').forEach(b=>b.classList.remove('on'));
      const idx=restMap[CUR.restSec];
      if(idx!==undefined)document.querySelectorAll('#rf-rp .rp')[idx].classList.add('on');
      renderRfExList();
      toast(`📂 "${tpl.name}" cargada`);
    };
    list.appendChild(div);
  });
  om('m-tpl-picker');
}

// ══════════════════════ EXERCISE PROGRESS ══════════════════════

// Build a map: { exName → [{date, maxKg, totalVol, sessions}] } from history
function buildExerciseProgress(clientId){
  if(!DB.history)DB.history=ld('ax_hist',{});
  // Agregación pura → avi-core.js (computeExerciseProgress); aquí solo el acceso a DB.
  return computeExerciseProgress(DB.history[clientId]||[]);
}

// Draw inline SVG line chart for kg progression
// v668 · `fmt` (opcional) escribe las etiquetas de valor. Sin él, `fmtMetric`, que no separa miles:
// la habitación de la rutina pinta VOLUMEN (6.825-9.890 kg) y salía «9082.5 kg» encima de unas
// casillas que decían «9,9 t». Ahora le pasa su propio formateador y la pantalla habla una sola vez.
function drawExProgChart(container, points, color, unit, fmt){
  if(!points.length)return;
  unit=unit||'kg';
  const _val=(typeof fmt==='function')?fmt:(v=>fmtMetric(v,unit));
  const W=Math.max(container.offsetWidth||window.innerWidth-80||260,200);
  // v629: franja propia arriba (etiqueta de un pico) y abajo (etiqueta de un valle + fechas).
  const H=96;const pad=8;const TOP=16;const chartW=W-pad*2;const chartH=H-TOP-28;
  const vals=points.map(p=>p.maxKg);
  const maxV=Math.max(...vals)||1;const minV=Math.min(...vals);
  const span=maxV-minV||1;
  const pts=points.map((p,i)=>({
    x:pad+i*(chartW/Math.max(points.length-1,1)),
    y:TOP+chartH-((p.maxKg-minV)/span)*chartH,
    p
  }));
  const pathD=pts.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaD=`${pathD} L${pts[pts.length-1].x.toFixed(1)},${H} L${pts[0].x.toFixed(1)},${H} Z`;
  const trend=points[points.length-1].maxKg-points[0].maxKg;
  // Tokens de gráfica (C6): claro = verde/coral de siempre, oscuro = menta/coral del tema.
  // var() NO vale en atributos SVG → todos los colores van en style= (gotcha en styles.css).
  const lineColor=color||(trend>=0?'var(--chart-g)':'var(--chart-or)');
  // CUÁLES etiquetas se pintan lo decide el ancho, no un tope a ojo: el `length<=8` de antes
  // escondía TODAS las fechas en cuanto había 9 puntos, y los VALORES no preguntaban nada y
  // se encaballaban («7 series» encima de «4 series»). Sans 8.5px ≈ 4.7px/carácter; mono 8px ≈ 4.8.
  const epFechas=pts.map(p=>p.p.dateStr||'');
  const epVals=pts.map(p=>_val(p.p.maxKg));
  const epHay=typeof chartLabelIndices==='function';
  const epConFecha=new Set(epHay?chartLabelIndices(epFechas,chartW,4.7):[]);
  const epConValor=new Set(epHay?chartLabelIndices(epVals,chartW,4.8):epVals.map((_,i)=>i));
  container.innerHTML=`<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="display:block">
    <defs><linearGradient id="epg${Math.random().toString(36).slice(2)}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" style="stop-color:${lineColor}" stop-opacity="0.15"/>
      <stop offset="100%" style="stop-color:${lineColor}" stop-opacity="0"/>
    </linearGradient></defs>
    <path d="${areaD}" style="fill:${lineColor}" fill-opacity="0.12"/>
    <path d="${pathD}" fill="none" style="stroke:${lineColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    ${pts.map((p,i)=>{
      // extremos anclados start/end para que la etiqueta no se salga del borde (patrón v336)
      const anc=i===0?'start':i===pts.length-1?'end':'middle';
      const lx=i===0?pad:i===pts.length-1?(W-pad):p.x;
      return `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${points.length>12?2:3}" style="fill:${lineColor}"/>
      ${epConFecha.has(i)?`<text x="${lx.toFixed(1)}" y="${H-2}" text-anchor="${anc}" font-family="Plus Jakarta Sans,sans-serif" font-size="8.5" style="fill:var(--t3)">${p.p.dateStr}</text>`:''}`;
    }).join('')}
    ${pts.map((p,i)=>{
      const anc=i===0?'start':i===pts.length-1?'end':'middle';
      const lx=i===0?pad:i===pts.length-1?(W-pad):p.x;
      if(!epConValor.has(i))return '';
      // v629: del lado donde NO pasa la línea — debajo en un valle, encima en lo demás.
      const abajo=typeof chartLabelBelow==='function'&&chartLabelBelow(vals,i);
      const ly=abajo?(p.y+13):(p.y-6);
      return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anc}" font-family="JetBrains Mono,monospace" font-size="8" style="fill:${lineColor}" font-weight="600">${epVals[i]}</text>`;
    }).join('')}
  </svg>`;
}

// Render exercise progress list into a container element
let _exProgOpen={}; // clientId -> mostrar TODOS los ejercicios (colapsado por defecto)
function renderExerciseProgressInto(con, clientId){
  if(!con)return;
  const exList=buildExerciseProgress(clientId);
  if(!exList.length){
    con.innerHTML='<div style="color:var(--t3);font-size:13px;text-align:center;padding:12px 0">Completa sesiones para ver tu progreso 💪</div>';
    return;
  }
  con.innerHTML='';
  const _open=_exProgOpen[clientId];
  const _shown=(exList.length>3 && !_open)?exList.slice(0,3):exList;
  _shown.forEach((ex,idx)=>{
    const pts=ex.points;
    const unit=ex.unit||'kg';
    const pr=Math.max(...pts.map(p=>p.maxKg));
    const first=pts[0].maxKg;const last=pts[pts.length-1].maxKg;
    const trend=last-first;
    const trendColor=trend>0?'var(--gt)':trend<0?'var(--ort)':'var(--t3)';
    const trendStr=trend===0?'estable':(trend>0?'+':'')+fmtMetric(trend,unit);
    const color=MC[ex.muscle]||'#0A7C5B';
    const cardId=`epc_${clientId}_${idx}`;

    const card=document.createElement('div');
    card.className='exprog-card';
    card.id=cardId;
    card.innerHTML=`
      <div class="exprog-header" role="button" tabindex="0">
        <div class="exprog-icon" style="background:${color}18;border:1px solid ${color}30">${muscleIcon(ex.muscle,20)}</div>
        <div style="flex:1;min-width:0">
          <div class="exprog-name">${esc(ex.name)}</div>
          <div style="font-size:11px;color:var(--t2);margin-top:1px">${pts.length} ${pts.length===1?'sesión':'sesiones'} · <span style="color:${trendColor};font-weight:600">${trendStr}</span></div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div class="exprog-pr">${fmtMetric(pr,unit)}</div>
          <div style="font-size:10px;color:var(--t3)">récord</div>
        </div>
        <div class="exprog-chev">▼</div>
      </div>
      <div class="exprog-body">
        <div class="exprog-sessions">${pts[0].dateStr} → ${pts[pts.length-1].dateStr}</div>
        <div id="${cardId}_chart" style="width:100%;min-height:72px"></div>
        <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:11px;color:var(--t2)">
          <span>Inicio: <strong>${fmtMetric(first,unit)}</strong></span>
          <span>Actual: <strong style="color:${color}">${fmtMetric(last,unit)}</strong></span>
          <span>Récord: <strong style="color:var(--gt)">${fmtMetric(pr,unit)}</strong></span>
        </div>
      </div>`;
    con.appendChild(card);
    // v709 · el manejador va por JS (QA Julián y Lucas): antes el JSON de los puntos iba dentro de un atributo
    // entre comillas dobles y lo cortaba — ninguna tarjeta se abría, en Progreso, el Perfil ni la ficha del coach.
    const _hdr=card.querySelector('.exprog-header');
    const _abrir=()=>{ card.classList.toggle('open'); if(card.classList.contains('open')){ const wrap=document.getElementById(cardId+'_chart'); if(wrap&&!wrap.dataset.drawn){ wrap.dataset.drawn='1'; drawExProgChart(wrap,pts,color,unit); } } };
    if(_hdr){ _hdr.onclick=_abrir; _hdr.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); _abrir(); } }; }
  });
  if(exList.length>3){
    const mb=document.createElement('button');
    mb.className='collapse-more';
    mb.textContent=_open?'Ver menos ▴':`Ver los ${exList.length} ejercicios ▾`;
    mb.onclick=()=>{_exProgOpen[clientId]=!_open;renderExerciseProgressInto(con,clientId);};
    con.appendChild(mb);
  }
}

// Client-side: render into profile tab
function renderClientExProgress(clientId){
  const con=document.getElementById('cn-exprog-list');
  if(con&&premiumLocked(DB.clients.find(x=>x.id===clientId))){con.innerHTML=premiumLockHTML('Progreso por ejercicio','Mira con gráficas cómo evoluciona cada ejercicio.');return;}
  renderExerciseProgressInto(con,clientId);
}

// Coach-side: render into detail panel
function renderCoachExProgress(clientId){
  const wrap=document.getElementById('d-exprog-wrap');
  const con=document.getElementById('d-exprog');
  if(!wrap||!con)return;
  const exList=buildExerciseProgress(clientId);
  wrap.style.display=exList.length?'block':'none';
  renderExerciseProgressInto(con,clientId);
}

// ── PANEL CARGAS ────────────────────────────────────────────
let _progFilter='all';
const _progMatches={};
// v685 · los puntos de cada gráfica, en memoria (antes viajaban como texto JSON en un atributo de cada fila).
const _progPts={};

function setProgFilter(f,el){
  _progFilter=f;
  document.querySelectorAll('#prog-filters .btn').forEach(b=>b.className='btn bg bsm');
  if(el)el.className='btn bp bsm';
  renderProgressPanel();
}

// v685 · «CARGAS» YA NO DEJA EL TELÉFONO PEGADO (R16 #3). Medido con los 26 asesorados reales y CPU ×4:
// 780-820 ms en UNA sola tarea, de los que ~500 eran armar las 431 filas de 17 tarjetas CERRADAS y ~280
// el cálculo. Ahora: el cálculo va por asesorado en tandas de ≤12 ms (el teléfono responde entre una y otra)
// y cada tarjeta arma sus filas la PRIMERA vez que se abre. Devuelve una promesa que se cumple al terminar;
// una pintada nueva (cambiar el filtro) cancela la anterior.
const PROG_SLICE_MS=12;
let _progSeq=0;
function renderProgressPanel(){
  const con=document.getElementById('prog-list');
  if(!con)return Promise.resolve(false);
  if(!DB.history)DB.history=ld('ax_hist',{});
  const clients=(DB.clients||[]).slice();
  if(!clients.length){
    con.innerHTML='<div class="empty" style="padding:36px"><div class="eico" style="color:var(--t3)">'+(typeof aviIcon==='function'?aviIcon('users',34):'👥')+'</div><div class="etxt">Sin asesorados todavía</div></div>';
    return Promise.resolve(true);
  }
  con.innerHTML='<div class="prog-cargando" style="color:var(--t3);font-size:13px;text-align:center;padding:24px 0">Revisando a tus asesorados…</div>';
  const seq=++_progSeq; let i=0, anyShown=false;
  return new Promise(resolve=>{
    const paso=()=>{
      if(seq!==_progSeq){ resolve(false); return; }
      const t0=performance.now();
      while(i<clients.length&&performance.now()-t0<PROG_SLICE_MS){
        let card=null; try{ card=_progCardFor(clients[i]); }catch(e){ warn('AVI: una tarjeta de Cargas falló (se salta):',e&&e.message); }
        i++;
        if(card){ if(!anyShown){ con.innerHTML=''; anyShown=true; } con.appendChild(card); }
      }
      if(i<clients.length){ setTimeout(paso,0); return; }
      if(!anyShown) con.innerHTML='<div style="color:var(--t3);font-size:13px;text-align:center;padding:24px 0">Sin datos de progreso todavía. Los asesorados deben completar sesiones registradas.</div>';
      resolve(true);
    };
    paso();
  });
}
// La tarjeta de UN asesorado (solo su cabecera). `null` si no tiene nada que mostrar con el filtro actual.
function _progCardFor(c){
  const exList=buildExerciseProgress(c.id);
  if(!exList.length)return null;
  // El veredicto de estancamiento lo da el detector YA calibrado (v433), no un umbral
  // nuevo de este panel; se casa por IDENTIDAD (v585), que es lo que evita perder marcas
  // cuando el coach renombró el ejercicio en la rutina.
  const stalledKeys=new Set();
  if(typeof stalledExercises==='function'){
    try{stalledExercises(c,(DB.history[c.id]||[]),Date.now()).forEach(s=>{if(s&&s.key)stalledKeys.add(s.key);});}catch(e){}
  }
  const models=exList.map(e=>progressRowModel(e,stalledKeys)).filter(Boolean);
  const filtered=models.filter(m=>progressRowMatches(m,_progFilter));
  if(!filtered.length)return null;
  const upCount=filtered.filter(m=>m.state==='up').length;
  const stCount=filtered.filter(m=>m.state==='stalled').length;
  const card=document.createElement('div');
  card.className='pload-card';
  const bodyId=`plb_${c.id}`;
  card.innerHTML=`<div class="pload-hd" onclick="openProgCard(this.closest('.pload-card'))">
    <div class="cav" style="width:36px;height:36px;font-size:13px;flex-shrink:0;${avcStyle(c.name)}">${esc(ini(c.name))}</div>
    <div style="flex:1;min-width:0">
      <div style="font-size:14px;font-weight:700">${esc(c.name)}</div>
      <div style="font-size:11px;color:var(--t2);margin-top:1px">${filtered.length} ejercicio${filtered.length!==1?'s':''} con historial</div>
    </div>
    <div style="display:flex;gap:4px;margin-right:6px">
      ${upCount?`<span class="tag tg" style="font-size:10px">↑ ${upCount}</span>`:''}
      ${stCount?`<span class="tag to" style="font-size:10px">⏸ ${stCount}</span>`:''}
    </div>
    <div class="pload-chev">▼</div>
  </div>
  <div class="pload-body" id="${bodyId}"></div>`;
  card._prog={c,exList,filtered};
  return card;
}
// Las filas de una tarjeta: se arman la primera vez que se abre (antes se armaban TODAS, cerradas).
function _progBuildBody(card){
  const {c,exList,filtered}=card._prog;
  const bodyId=`plb_${c.id}`;
  const body=card.querySelector(`#${bodyId}`);
  // v685 · todas las filas en UNA pasada de HTML (medido: abrir la
  // tarjeta de 42 ejercicios costaba 350 ms con CPU ×4 armando fila por fila).
  const html=[];
  filtered.forEach((m,idx)=>{
    const ex=exList.find(e=>e.key===m.key)||{};
    const pts=ex.points||[];
    const unit=m.unit;
    // El titular es el RÉCORD y va rotulado; la última sesión se muestra al lado SOLO
    // cuando difiere (26% de los casos), porque es la que explica por qué la gráfica baja.
    const trendColor=m.state==='stalled'?'var(--ort)':m.state==='up'?'var(--gt)':'var(--t3)';
    const trendStr=m.state==='stalled'
      ?(m.sinceRecord?`⏸ ${m.sinceRecord} ${m.sinceRecord===1?'sesión':'sesiones'} sin mejorarlo`:'⏸ se plantó en ese peso')
      :m.state==='up'?`↑ +${fmtMetric(m.gain,unit)} desde que empezó`:'↔ sigue en su peso inicial';
    const color=MC[ex.muscle]||'#0A7C5B';
    const chartId=`plch_${c.id}_${idx}`;
    const adjId=`plad_${c.id}_${idx}`;
    const matches=[];
    (c.routines||[]).forEach((r,ri)=>{
      (r.exercises||[]).forEach((e,ei)=>{
        if(e.name===ex.name)matches.push({ri,ei,rName:r.name,eSets:e.sets,eReps:e.reps});
      });
    });
    _progMatches[adjId]=matches;
    // v752 · AVISO SOLO PARA EL COACH: si con el salto de peso más chico del equipo la persona quedaría bajo el
    // mínimo de su rango, la app NO le sube la carga y sigue pidiéndole repeticiones (`progressionPlan`). Eso
    // lo lee el coach aquí; la asesorada nunca ve esta frase. Se lee del primer ejercicio de rutina que case.
    let avisoCoach='';
    try{
      const _m0=matches[0], _rex=_m0?c.routines[_m0.ri].exercises[_m0.ei]:null;
      if(_rex&&exTrack(_rex)==='peso_reps'&&typeof progressionPlan==='function'){
        const _pp=progressionPlan(DB.history[c.id]||[],_rex,{pr:(DB.prs[c.id]||{})[_rex.id||_rex.name],piso:(typeof repsFloorOf==='function'?repsFloorOf(c,Date.now()):0)});
        if(_pp&&_pp.avisoCoach)avisoCoach=_pp.avisoCoach;
      }
    }catch(e){}
    html.push(`<div class="pex-item"><div class="pex-row" onclick="togglePexRow('${chartId}')">
      <div style="width:28px;height:28px;border-radius:6px;background:${color}18;border:1px solid ${color}30;display:flex;align-items:center;justify-content:center;flex-shrink:0">${muscleIcon(ex.muscle,16,true)}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:12px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3;overflow-wrap:break-word">${esc(ex.name)}</div>
        <div style="font-size:10px;color:var(--t2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${m.sessions} ${m.sessions===1?'sesión':'sesiones'} · <span style="font-weight:600;color:${trendColor}">${trendStr}</span></div>
        ${avisoCoach?`<div class="pex-aviso-coach" style="font-size:10px;color:var(--ort);line-height:1.35;margin-top:2px">⚠️ ${esc(avisoCoach)}</div>`:''}
      </div>
      <div style="text-align:right;flex-shrink:0;margin-right:8px">
        <div style="font-family:'JetBrains Mono',monospace;font-size:13px;font-weight:700">${fmtMetric(m.record,unit)}</div>
        <div style="font-size:10px;color:var(--t3);line-height:1.3">récord</div>
        ${m.atRecord?'':`<div style="font-size:10px;color:var(--t3);line-height:1.3;white-space:nowrap">última ${fmtMetric(m.last,unit)}</div>`}
      </div>
      ${matches.length?`<button class="btn bg bsm" style="padding:4px 8px;font-size:11px;flex-shrink:0" onclick="event.stopPropagation();toggleAdjForm('${adjId}','${c.id}')">✏️ Ajustar</button>`:''}
      <span style="font-size:10px;color:var(--t3);flex-shrink:0;margin-left:2px">▾</span>
    </div>
    <div class="pex-chart-wrap" id="${chartId}" data-color="${color}" data-unit="${unit}"></div>
    <div class="pex-adj-form" id="${adjId}"></div></div>`);
    _progPts[chartId]=pts;
  });
  body.innerHTML=html.join('');
  card._progBuilt=true;
}
function openProgCard(card){
  if(!card)return;
  if(!card._progBuilt&&card._prog)_progBuildBody(card);
  card.classList.toggle('open');
}

function togglePexRow(chartId){
  const chart=document.getElementById(chartId);if(!chart)return;
  chart.classList.toggle('show');
  if(chart.classList.contains('show')&&!chart.dataset.drawn){
    chart.dataset.drawn='1';
    drawExProgChart(chart,_progPts[chartId]||JSON.parse(chart.dataset.pts||'[]'),chart.dataset.color,chart.dataset.unit);
  }
}

function toggleAdjForm(adjId,cid){
  const form=document.getElementById(adjId);if(!form)return;
  if(form.classList.contains('show')){form.classList.remove('show');return;}
  const matches=_progMatches[adjId]||[];
  if(!matches.length){toast('Este ejercicio no está en ninguna rutina activa');return;}
  let html='';
  matches.forEach((m,mi)=>{
    html+=`<div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
      <span style="font-size:11px;font-weight:600;color:var(--gt);min-width:80px;max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(m.rName)}">${esc(m.rName)}</span>
      <span style="font-size:11px;color:var(--t3)">Series</span>
      <input type="number" inputmode="numeric" id="ads_${adjId}_${mi}" value="${esc(m.eSets)}" min="1" max="20"
        style="width:46px;padding:5px 3px;border:1.5px solid var(--g);border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:13px;font-weight:700;text-align:center;background:white;outline:none;color:var(--gt)">
      <span style="font-size:11px;color:var(--t3)">× Reps</span>
      <input type="number" inputmode="numeric" id="adr_${adjId}_${mi}" value="${esc(m.eReps)}" min="1" max="999"
        style="width:46px;padding:5px 3px;border:1.5px solid var(--g);border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:13px;font-weight:700;text-align:center;background:white;outline:none;color:var(--gt)">
      <button class="btn bp bsm" style="padding:5px 10px;font-size:11px" onclick="saveAdjLoad('${adjId}','${cid}',${m.ri},${m.ei},${mi})">Guardar</button>
    </div>`;
  });
  form.innerHTML=html;
  form.classList.add('show');
}

function saveAdjLoad(adjId,cid,ri,ei,mi){
  const c=DB.clients.find(x=>x.id===cid);if(!c)return;
  const ex=(c.routines[ri]||{}).exercises?.[ei];if(!ex)return;
  const newSets=parseInt(document.getElementById(`ads_${adjId}_${mi}`)?.value)||ex.sets;
  const newReps=parseInt(document.getElementById(`adr_${adjId}_${mi}`)?.value)||ex.reps;
  ex.sets=Math.max(1,newSets);
  ex.reps=Math.max(1,newReps);
  sv('ax_c',DB.clients);
  document.getElementById(adjId)?.classList.remove('show');
  toast(`✅ ${esc(ex.name)} — ${ex.sets}×${ex.reps} guardado`);
  const matches=_progMatches[adjId]||[];
  if(matches[mi]){matches[mi].eSets=ex.sets;matches[mi].eReps=ex.reps;}
}

// ══════════ APP INIT ══════════
function initRememberMe(){
  const rem=localStorage.getItem('ax_rem');
  const uEl=document.getElementById('lu');
  const remCk=document.getElementById('l-rem');
  if(rem&&uEl){uEl.value=rem;if(remCk)remCk.checked=true;}
}

// ── Botón ATRÁS (Android/TWA): guard + handler. Registrados ANTES de la entrada de sesión
// (bug Camilo 2026-06-28: el `await _enterAuthSession` puede NO resolver; si este setup iba
// después, quedaba sin ejecutar y el atrás se salía a la primera). Función con guarda de una
// sola ejecución porque se llama TAMBIÉN en la rama catch del boot (latente auditoría
// 2026-06-30: si syncFromCloud lanzaba, la app mostraba el login pero el atrás salía en seco).
let _aviBackInstalled=false;
// 🔒 Las dos funciones de historial viven en app-1-infra.js. Regla del repo (GOTCHAS, reventó 3
// veces en Android real, v375/v393/v403): TODO llamado a otro `app-*.js` va con guarda, y aquí
// pesa el doble — el manejador del atrás es global y un `ReferenceError` dentro dejaría el botón
// físico muerto. El respaldo hace lo mínimo con la API del navegador, que siempre está.
function _navPush(kind){ if(typeof navPush==='function') return navPush(kind); try{ history.pushState({aviGuard:1},''); }catch(e){} return 0; }
function _navRepush(){ if(typeof navRepushGuard==='function') return navRepushGuard(); try{ history.pushState({aviGuard:1},''); }catch(e){} }
function _aviInstallBack(){
  if(_aviBackInstalled)return; _aviBackInstalled=true;
  _navPush('aviGuard'); // entrada RAÍZ de la app: por debajo de ella está la carga de la página
  window.addEventListener('popstate',_aviHandleBack);
}

// v683 · 🔴 EL ARRANQUE ESPERA A QUE ESTÉN TODOS LOS MÓDULOS. Este archivo se ejecuta ANTES de que el
// navegador cargue app-3…app-7 (van después en index.html) y la librería del login va con `defer`.
// La cadena de abajo corría en un microtask apenas terminaba este archivo: sin la espera fija de
// 2,8 s que había en syncFromCloud, NINGÚN módulo posterior existía todavía y las guardas `typeof`
// (v537) se saltaban EN SILENCIO restaurar la sesión, initPWA, el tema y el botón atrás — medido con
// `_verify-splash-v683`: quien ya había entrado se quedaba en el login. Y es la causa del H3 de R16:
// con red lenta en la primera visita, los módulos tardan MÁS que la espera fija y el arranque quedaba
// «a medio hacer». `DOMContentLoaded` llega cuando ya se ejecutaron TODOS los scripts, los `defer`
// incluidos (y llega igual si uno falla: las guardas siguen cubriendo ese caso).
function _aviModulesReady(){
  return new Promise(r=>{
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',()=>r(),{once:true});
    else r();
  });
}
// Boot: sync from cloud then show login
syncFromCloud().then(_aviModulesReady).then(async ()=>{
  // v683 · el tope de la marca se arma aquí, con los módulos ya cargados: antes de esto, quitarla
  // dejaría a la vista un login que todavía no tiene detrás lo que necesita.
  if(typeof _aviArmSplashCap==='function')_aviArmSplashCap();
  // 🔴 GUARDAS DE MÓDULO (v537). Regla del repo desde v375/v393/v403: **todo llamado a una función
  // que vive en OTRO `app-*.js` va con `typeof f==='function'`** — reventó tres veces en Android
  // real. Estas cuatro líneas la incumplían y la auditoría de v417 ya las había marcado; siguen
  // igual **120 versiones después**, así que se cierran aquí.
  // Lo que costaba: `initPWA` vive en `app-6-extra.js`. Si ese módulo no carga, la llamada lanza y
  // **se lleva por delante todo lo que viene DESPUÉS en esta cadena** — incluida la restauración de
  // la sesión de Supabase Auth, que está 6 líneas más abajo. O sea que un fallo de red al cargar
  // un módulo secundario **echaba de la app a todo el que tuviera sesión guardada**, en vez de
  // costarle solo las funciones de la PWA. El `.catch` de abajo lo dejaba en el login, y por eso
  // el gate lo veía «arrancando bien».
  if(typeof initTheme==='function')initTheme();
  if(typeof initTextSize==='function')initTextSize();
  if(typeof initSoundSettings==='function')initSoundSettings();
  if(typeof initRememberMe==='function')initRememberMe();
  if(typeof initPWA==='function')initPWA();
  if(typeof _aviInstallBack==='function')_aviInstallBack();
  // ── ¿Viene a MIRAR su página, no a entrar? (v542) ──────────────────────────────────────
  // El coach publica tarjetas en la página que abre su link desde v523, pero no tenía forma de
  // VERLA: con la sesión guardada, el arranque lo mete derecho a su panel, así que para mirar su
  // propia vitrina tendría que cerrar sesión. Con `?ver=pagina` el arranque **no entra a la
  // cuenta en esta pestaña** — no cierra sesión, no borra nada, no toca lo guardado: solo se
  // queda en la página, que es la de verdad y no una maqueta.
  const _verPagina=(typeof isLandingPreview==='function')&&isLandingPreview(location.search);
  // ── Sesión Supabase Auth (cuentas nuevas): si existe, entrar en modo auth ──
  let authEntered=false;
  let _teniaSesion=false;
  let _cerradaPorServidor=false;
  try{
    if(AUTH.ready()){
      // 🔴 v688 · Sin red y con el token vencido (una hora sin usar la app), `getSession()` responde «no hay
      //    sesión» y esta cadena mandaba al LOGIN a quien tenía la sesión guardada; con la WiFi colgada,
      //    esperaba sin límite. Con copia local de sus datos, la nube tiene BOOT_NET_MS para contestar y, si
      //    no lo hace, se entra con lo guardado (bootAuthDecision, en avi-core). Sin copia local, se espera
      //    como siempre: un primer ingreso en un teléfono nuevo necesita la nube.
      const _antes=(typeof AUTH.storedUser==='function')?AUTH.storedUser():null;
      const _respaldo=!!(_antes&&typeof _readAuthRow==='function'&&_readAuthRow(_antes.id));
      const _pedido=AUTH.getSession().catch(()=>null);
      const _resp=(_respaldo&&typeof conTope==='function')?await conTope(_pedido,(typeof bootNetWait==='function')?bootNetWait(navigator.onLine):BOOT_NET_MS,undefined):await _pedido;
      const _dec=(typeof bootAuthDecision==='function')
        ?bootAuthDecision({session:_resp,antes:_antes,despues:_respaldo?AUTH.storedUser():null,respaldo:_respaldo})
        :((_resp&&_resp.user)?{user:_resp.user,sinRed:false}:null);
      const session=_dec?((_resp&&_resp.user)?_resp:{user:_dec.user}):null;
      const _sinRed=!!(_dec&&_dec.sinRed);
      // v693 · Sin sesión porque el SERVIDOR la cerró (la nube contestó y la librería la borró): el login
      //    lo dice, en vez de aparecer sin explicación. `_resp===undefined` = se venció el tope (sin respuesta).
      if(!session&&typeof authClosedByServer==='function'&&authClosedByServer({antes:_antes,contesto:_resp!==undefined,despues:AUTH.storedUser()}))
        _cerradaPorServidor=true;
      // Guard anti doble-entrada (regresión cazada 2026-07-06 con _test-coach-back):
      // si el usuario alcanzó a hacer login MIENTRAS esta cadena async del boot seguía
      // pendiente (red lenta + autofill; el harness E2E lo dispara siempre), getSession
      // devuelve la sesión recién creada por doLogin y el boot RE-ENTRABA completo:
      // segunda carga + segundo initClientView cuyo navReset tardío arrasaba el stack
      // del botón atrás (2 entradas → 0). Si ya estamos en modo auth, no re-entrar.
      _teniaSesion=!!(session&&session.user);
      if(session&&session.user&&_verPagina){
        // La marca gana sobre la sesión: se queda en la página. `authEntered` se deja en true
        // para que tampoco corra el auto-login legacy de abajo — si no, entraría por la otra
        // puerta y el modo no serviría para nada (puerta cerrada, ventana abierta).
        authEntered=true;
      } else if(session&&session.user&&!AUTH_MODE){
        // Retorno de "Conectar mi Google": programado ANTES del await (que puede quedar
        // pendiente, gotcha v216) y con settle para que el splash no tape el toast.
        setTimeout(()=>{ try{ _handleGoogleLinkReturn().catch(()=>{}); }catch(_e){} },1500);
        // 🔴 Guarda de módulo (v537): `_enterAuthSession` vive en `app-3-coach.js`. Sin el
        // `typeof`, un fallo de red cargando ese módulo lanzaba aquí y la cadena entera caía al
        // `.catch` — así que un ASESORADO con sesión guardada acababa en el login por culpa de un
        // módulo que él no usa. Lo encontró el check ESTÁTICO de la cadena de arranque, no el gate
        // dinámico: ése corre sin sesión guardada y por eso no puede ver este camino.
        if(typeof _enterAuthSession==='function'){ await _enterAuthSession(session.user,{sinRed:_sinRed}); authEntered=true; }
        else warn('AVI: app-3 no cargó — la sesión guardada no se pudo restaurar');
      } else if(session&&session.user&&AUTH_MODE){
        authEntered=true; // el login manual ya entró — no pisar su sesión ni su navegación
      }
    }
  }catch(e){ warn('AVI boot auth (cae a legacy):',e&&e.message); }
  // ── ¿Volvió del enlace de «olvidé mi contraseña»? (v582) ─────────────────────────────
  // El enlace de recuperación deja la sesión abierta, así que a estas alturas ya está DENTRO.
  // Lo que le falta es poder entrar mañana: se le pide la contraseña nueva. Con `settle` para
  // que el modal no salga debajo del splash (mismo motivo que el retorno de Google).
  // 🔴 Y si el enlace ya no sirve (vencido o usado), NO se calla: quedarse en el login sin
  //    explicación después de haber tocado un correo se lee como que la app está rota.
  if(window._aviRecovery&&!_verPagina){
    if(authEntered){ setTimeout(()=>{ try{ openNewPassModal(); }catch(_e){} },1600); }
    else{ setTimeout(()=>{ try{ _forgotMsg('Ese enlace ya venció o se usó. Toca «¿Olvidaste tu contraseña?» para pedir uno nuevo.',true);
                                const c=document.getElementById('cin-card'),k=document.getElementById('cin-cta');
                                if(c&&k){k.style.display='none';cinFormMode(true);c.style.display='block';} }catch(_e){} },1600); }
  }
  // ── Auto-login legacy: restaurar sesión guardada (solo si no entró por auth) ──
  if(!authEntered&&!_verPagina) tryAutoLogin();
  if(!authEntered&&!_verPagina&&_cerradaPorServidor&&!window._aviRecovery) _avisoSesionCerrada();
  // v835 · El enlace traía la sesión de otra cuenta y no se usó (app-1): se dice, para que quien sí quería cambiar sepa cómo.
  if(window._aviEnlaceAjeno){ window._aviEnlaceAjeno=false; if(typeof toast==='function')toast('Ese enlace es de otra cuenta y no se abrió. Si es tuya, primero cierra sesión aquí.',8000); }
  // La banda de «estás mirando tu página» va SOLO si de verdad se saltó una sesión: a un visitante
  // de verdad —que llega sin cuenta— un botón «Volver a mi panel» no le dice nada.
  if(_verPagina&&_teniaSesion&&typeof renderPreviewBar==='function')renderPreviewBar();
  // v683 · AHORA sí se sabe qué pantalla va (su plan, su panel o el login): se quita la marca. Antes
  // se quitaba ANTES de restaurar la sesión y quien ya había entrado veía un instante el login.
  if(typeof aviHideSplash==='function')aviHideSplash();
}).catch(e=>{
  // Red de seguridad del arranque: si algo en el boot lanza (migración, auth, DOM), NUNCA
  // dejar la app colgada en el splash ni en blanco — quitar el overlay y mostrar el login.
  // Auditoría 2026-06-21.
  warn('AVI: el arranque falló, cayendo al login:', e&&e.message);
  const ov=document.getElementById('avi-loading');
  if(ov){ ov.classList.add('fade'); setTimeout(()=>ov.remove(),300); }
  try{ _aviInstallBack(); }catch(_e){}
  try{ showScreen('s-login'); }catch(_e){}
});

async function tryAutoLogin(){
  try{
    const session = ld('ax_session', null);
    if(!session || (session.expiresAt && Date.now() > session.expiresAt)){
      localStorage.removeItem('ax_session');
      document.getElementById('lu')&&document.getElementById('lu').focus();
      return;
    }
    // (El aviso del celular `?avi-chat=` / `?avi-pedidos=1` ya NO se lee aquí: este camino solo corre sin sesión de Auth y lee
    //  `ax_session`, que nadie escribe desde el «login solo por Auth». Lo lee `abrirDeAviso`, en la entrada REAL.)
    if(session.role === 'coach'){
      showScreen('s-coach');
      CUR.loggedAs = 'coach';
      initCoach();
      startMsgPolling();
      resetLoginAttempts();
      if(Notification.permission==='granted') setTimeout(()=>{subscribePush('_coach');restoreNotifications();},3000);
    } else if(session.role === 'client'){
      const client = DB.clients.find(c => c.id === session.clientId);
      if(client){
        // Bloquear auto-login si el coach lo pausó a mano. Desde v564 el plan VENCIDO ya no
        // rebota aquí: entra y cae en AVI FREE (ver `premiumLocked` en avi-core). El único
        // estado que queda fuera es `inactive`, que sí es una decisión deliberada de acceso.
        if(!MS.canLogin(client)){
          localStorage.removeItem('ax_session');
          const errEl=document.getElementById('lerr');
          // Revelar el formulario (la bienvenida lo oculta) para que se vea el mensaje
          const cta=document.getElementById('cin-cta'),card=document.getElementById('cin-card');
          if(cta)cta.style.display='none'; cinFormMode(true); if(card)card.style.display='block';
          if(errEl){errEl.textContent='Tu acceso está pausado. Escríbele a tu coach para reactivarlo 🟡';errEl.classList.add('on');}
          const uEl=document.getElementById('lu');if(uEl)uEl.focus();
          return;
        }
        showScreen('s-client');
        CUR.loggedAs = 'client';
        CUR.clientId = client.id;
        initClientView(client);
        startMsgPolling();
        resetLoginAttempts();
        if(Notification.permission==='granted') setTimeout(()=>{
          const _plan=pushPlanFromRoutines(client.routines);
          subscribePush(client.id,_plan.days,Object.keys(_plan.shift).length?_plan.shift:null);
        },4000);
      } else {
        localStorage.removeItem('ax_session');
        document.getElementById('lu')&&document.getElementById('lu').focus();
      }
    }
  }catch(e){
    warn('tryAutoLogin error:',e);
    localStorage.removeItem('ax_session');
    document.getElementById('lu')&&document.getElementById('lu').focus();
  }
}

// ══════════════════════ COACH INIT ══════════════════════
function initCoach(){migrateExercises();dedupeExercises();
  navReset(null); // botón atrás: limpia el stack del cliente al entrar como coach
  // curTab = el panel que queda visible (Inicio en login fresco, o el último al volver de
  // "Mi entrenamiento") → desde ahí el atrás recorre los paneles del coach paso a paso.
  const _onP=document.querySelector('#s-coach .panel.on'); AVINAV.curTab=(_onP&&_onP.id)||'p-home';
  const h=new Date().getHours();
  document.getElementById('greeting').textContent=(h<13?'Buenos días':h<20?'Buenas tardes':'Buenas noches');
  document.getElementById('sb-nm').textContent=getCoachName();
  document.getElementById('sb-av').textContent='C';
  renderAll();
  // Push del coach: self-heal + tarjeta AQUÍ (no solo dentro de renderHome, que hace
  // early-return con 0 asesorados y se saltaría el fix crítico; aviso Lucas v318).
  if(typeof ensureCoachPush==='function')ensureCoachPush();
}
// v835 · Cada pantalla del panel por su lado: antes, si una fallaba, las siguientes no se pintaban.
function renderAll(){
  [renderHome,renderClients,renderExercises,renderMsgs,renderTemplates].forEach(f=>{ try{ f(); }catch(e){ warn('AVI: una pantalla del panel no se pudo pintar:',e&&e.message); if(typeof _logAppError==='function')_logAppError('error',(e&&e.message)||'pantalla del panel',f.name); } });
  document.getElementById('bdg').textContent=DB.clients.length;
}

// ── NAVIGATION ──
// Manejador del botón ATRÁS. Orden: 1) overlay/habitación de arriba → cerrar; 2) un paso del
// stack de pestañas → deshacer; 3) coach en detalle → lista; 3b) cliente fuera de Inicio con
// stack vacío → ir a Inicio; 4) en Inicio → doble-atrás.
// 🔒 v572: los pasos 0 y 2 NO empujan nada — su entrada de historial ya se puso AL NAVEGAR
// (navOpenLayer / navRecord), y el atrás físico acaba de consumirla. Solo re-empujan los casos
// que se comen la última entrada sin tener una propia, y lo hacen por `navRepushGuard`, que
// verifica fuera del despacho. Ver la nota larga en app-1-infra.js.
function _aviHandleBack(){
  // 0) Overlay con su propia capa de historial (navOpenLayer): habitaciones .sroom Y TAMBIÉN
  // la ficha de ejercicio (#exdetail-bg) y el lightbox (#ex-lightbox) desde v243 — se abren
  // sobre las salas y sin capa propia le "robaban" el descuento a la sala de abajo (#7
  // auditoría 2026-06-30). El atrás físico YA consumió su entrada al disparar este popstate:
  // cerrar lo de más arriba y DESCONTAR la capa, SIN re-empujar — eso arregla el bug del TWA
  // (ver nota en app-1-infra.js).
  if(AVINAV.layers>0){ _aviCloseTopOverlay(); AVINAV.layers--; return; }
  // 1) Overlays/modales legacy (no empujan capa propia) → cerrar y reponer la entrada consumida.
  if(_aviCloseTopOverlay()){ _navRepush(); return; }
  // 1b) v846 · El coach mirando «Tu entreno ya está en la app nueva» → a su panel.
  if(AUTH_ROLE==='coach'&&document.getElementById('s-app2').classList.contains('on')){ app2VolverAlPanel(); _navRepush(); return; }
  // 2) Stack de navegación (pestañas del cliente) → retroceder un paso. Su entrada se empujó al
  // navegar hacia adelante y el atrás acaba de consumirla: aquí NO se empuja nada.
  if(AVINAV.stack.length){ const s=AVINAV.stack.pop(); try{ s.undo&&s.undo(); }catch(e){} return; }
  // 3) Coach en detalle de un asesorado → volver a la lista.
  const detail=document.getElementById('p-detail');
  if(detail&&detail.classList.contains('on')){
    gp('p-clients',document.getElementById('sbi-clients'),'Asesorados',true);
    const navItems=document.querySelectorAll('.cbnav-item'); if(navItems[1])setBottomNav(navItems[1]);
    _navRepush(); return;
  }
  // 3b) Cliente fuera de Inicio con el stack ya vacío → ir a Inicio (último colchón).
  const sc=document.getElementById('s-client');
  if(sc&&getComputedStyle(sc).display!=='none'){
    const cur=document.querySelector('#s-client .cnp.on');
    if(cur&&cur.id!=='cn-today'){ cnTab('cn-today',_cnTabEl('cn-today'),true); AVINAV.stack.length=0; _navRepush(); return; }
  }
  // 4) En el INICIO → doble atrás para salir.
  // 🔒 MIENTRAS EL AVISO ESTÁ VIVO NO SE REPONE LA ENTRADA. Android cierra la app cuando al
  // WebView no le queda historial: reponer aquí era garantizar que «atrás otra vez» encontrara
  // una entrada NUESTRA, la consumiera y volviera a avisar — la app no se cerraría nunca. (En la
  // versión vieja se cerraba SOLO porque el WebView perdía ese empuje; con la reposición
  // verificada de v572 esa suerte se acaba, así que el camino de salida tiene que ser explícito.)
  // Si por debajo quedan entradas nuestras —huérfanas de una sesión anterior, o pasos que soltó
  // el tope— se van consumiendo en cada atrás, con el aviso puesto, hasta llegar al fondo.
  if(AVINAV.exitArmed){ history.back(); return; }
  AVINAV.exitArmed=true; if(typeof toast==='function')toast('Presiona atrás otra vez para salir 👋');
  // Si NO sale, al vencer el aviso se repone el colchón: la app no puede quedarse a un toque de
  // cerrarse en silencio, sin el segundo aviso.
  setTimeout(function(){ if(AVINAV.exitArmed){ AVINAV.exitArmed=false; _navRepush(); } }, 2000);
}
// La ventana (.mdbg) abierta que está POR ENCIMA de todas las habitaciones abiertas, o null.
function _aviModalSobreSalas(){
  const salas=[...document.querySelectorAll('.sroom.on')].map(e=>parseInt(getComputedStyle(e).zIndex)||0);
  if(!salas.length) return null;
  const tope=Math.max(...salas);
  return [...document.querySelectorAll('.mdbg.on')].find(m=>(parseInt(getComputedStyle(m).zIndex)||0)>tope)||null;
}
// Cierra el overlay/habitación/modal de más arriba si hay uno abierto. true si cerró algo.
function _aviCloseTopOverlay(){
  // Chat de pantalla completa del coach (v321): overlay de tope del lado coach → se cierra primero.
  const cch=document.getElementById('coach-chat');
  if(cch&&cch.classList.contains('on')){ if(typeof _closeCoachChat==='function')_closeCoachChat(); else cch.classList.remove('on'); return true; }
  // Chat en vivo de comunidad (① DMs, lado asesorado) — overlay de tope, se cierra primero.
  const cmc=document.getElementById('cmty-chat');
  if(cmc&&cmc.classList.contains('on')){ if(typeof _cmtyChatClose==='function')_cmtyChatClose(); else cmc.classList.remove('on'); return true; }
  // El lightbox (foto/video ampliado) se abre ENCIMA de la ficha de ejercicio → se cierra
  // PRIMERO. Regresión cazada en la auditoría 2026-07-01: al mover la ficha al tope
  // (caso ficha-sobre-habitación) el atrás cerraba la ficha POR DEBAJO del lightbox y
  // dejaba la imagen ampliada huérfana (el fix original era de apex-v105).
  const lb=document.getElementById('ex-lightbox');
  if(lb&&lb.classList.contains('on')){closeExImg();return true;}
  // v708 · el visor de una foto de progreso va ENCIMA de todo (z 9999): se cierra antes que su pantalla.
  const pv=document.getElementById('ph-visor');
  if(pv){pv.remove();return true;}
  // La ficha de ejercicio (técnica/video) puede abrirse ENCIMA de una habitación (su z se
  // sube por encima de la habitación al abrirla), así que se cierra ANTES que las habitaciones.
  const exdTop=document.getElementById('exdetail-bg');
  if(exdTop&&exdTop.classList.contains('on')){_closeExDetail();return true;}
  // Una ventana abierta ENCIMA de una habitación (om() la sube sobre ella, v704) se cierra ANTES que
  // la habitación: si no, el atrás cerraba Ajustes y dejaba «Eliminar mi cuenta» huérfana encima.
  // El mini-modal de config HIIT (v301) se abre sobre la biblioteca de rápidos y conserva su cierre
  // propio (suelta la configuración pendiente) — misma clase que el lightbox sobre la ficha (2026-07-01).
  const qwc=document.getElementById('m-qwcfg');
  if(qwc&&qwc.classList.contains('on')){_qwCfgSpec=null;qwc.classList.remove('on');return true;}
  const mdSobre=_aviModalSobreSalas();
  if(mdSobre){ mdSobre.classList.remove('on'); return true; }
  // Orden = de la más "encima" a la más "abajo" en la pila de habitaciones:
  // ejercicio (puede ir sobre sesión o mes) → sesión (puede ir sobre rutina) →
  // récord/mes (hojas) → rutina (base).
  // Ajustes (v704): el detalle de un ajuste va encima de la lista.
  const ajs=document.getElementById('ajustes-sub-room');
  if(ajs&&ajs.classList.contains('on')){closeAjustesSub();return true;}
  const ajr=document.getElementById('ajustes-room');
  if(ajr&&ajr.classList.contains('on')){closeAjustes();return true;}
  const exr=document.getElementById('exercise-room');
  if(exr&&exr.classList.contains('on')){closeExerciseRoom();return true;}
  const sr=document.getElementById('session-room');
  if(sr&&sr.classList.contains('on')){closeSessionRoom();return true;}
  const rr=document.getElementById('record-room');
  if(rr&&rr.classList.contains('on')){closeRecordRoom();return true;}
  const mr=document.getElementById('month-room');
  if(mr&&mr.classList.contains('on')){closeMonthRoom();return true;}
  const rtr=document.getElementById('routine-room');
  if(rtr&&rtr.classList.contains('on')){closeRoutineRoom();return true;}
  const mscr=document.getElementById('muscle-room');
  if(mscr&&mscr.classList.contains('on')){closeMuscleRoom();return true;}
  // El registro de comida se abre DESDE «Hoy», nunca sobre la habitación de nutrición, así que
  // va al mismo nivel que ella en la pila.
  const flr=document.getElementById('foodlog-room');
  if(flr&&flr.classList.contains('on')){closeFoodLogRoom();return true;}
  const nutr=document.getElementById('nutrition-room');
  if(nutr&&nutr.classList.contains('on')){closeNutritionRoom();return true;}
  const csr=document.getElementById('coach-stat-room');
  if(csr&&csr.classList.contains('on')){closeCoachStat();return true;}
  const qwr=document.getElementById('quickwo-room');
  if(qwr&&qwr.classList.contains('on')){closeQuickRoom();return true;}
  const pu=document.getElementById('premium-upsell');
  if(pu&&pu.classList.contains('on')){closePremiumUpsell();return true;}
  // v708 · la pantalla de una fila del Perfil: debajo de lo que se abre desde ella (un récord, el plan en
  // grande, el candado de un plan).
  // v756 · la tienda del asesorado se abre desde el Perfil: el atrás la cierra primero.
  const tnr=document.getElementById('p-tienda');
  if(tnr&&tnr.classList.contains('on')){closeTiendaRoom();return true;}
  const pfr=document.getElementById('perfil-room');
  if(pfr&&pfr.classList.contains('on')){if(typeof closePerfilRoom==='function')closePerfilRoom();else pfr.classList.remove('on');return true;}
  // v827 · El peso y la foto abiertos desde el cierre («Guarda cómo empiezas») van ENCIMA del cierre: el atrás los
  // cierra y deja el cierre, no al revés.
  if(typeof dobCerrarConAtras==='function'&&dobCerrarConAtras()) return true;
  const wfo=document.getElementById('workout-finish');
  if(wfo&&wfo.classList.contains('on')){closeWorkoutFinish();return true;}
  // Tour de novedades (v304): el atrás lo cierra y marca visto (como "Saltar").
  const ntw=document.getElementById('news-tour');
  if(ntw&&!ntw.classList.contains('hidden')){if(typeof ntClose==='function')ntClose(false);else ntw.classList.add('hidden');return true;}
  // (el chequeo duplicado de #exdetail-bg que vivía aquí era código muerto — la ficha
  // ya se atiende arriba, tras el lightbox)
  // Descanso del guiado (overlay a pantalla completa, sin capa propia): el atrás lo
  // MINIMIZA a banner (pedido Camilo 2026-07-06 — el conteo sigue y el usuario puede ver
  // el siguiente ejercicio). En isométrico (GM.holding) el atrás sí CANCELA el crono
  // (acción explícita, v245). Antes el atrás saltaba el descanso completo.
  const gmRestOv=document.getElementById('gm-rest-overlay');
  if(gmRestOv&&!gmRestOv.classList.contains('hidden')){
    // Plancha (hold sin cardio): el atrás CANCELA el crono (v245). Descanso y CARDIO
    // (largo, ej. 20 min): el atrás MINIMIZA al banner — el conteo sigue.
    if(typeof GM!=='undefined'&&GM.holding&&!GM.holding.cardio){ if(typeof gmSkipRest==='function')gmSkipRest(); }
    else if(typeof gmMinimizeRest==='function'){ gmMinimizeRest(); }
    return true;
  }
  // (El guiado EMBEBIDO (F2, clase gm-embedded) es un TAB, no un overlay → el atrás sigue el
  // flujo de pestañas, no se cierra aquí. El viejo guiado como OVERLAY, que sí se cerraba aquí,
  // murió con la clásica (avi-v291) y su rama se borró en la auditoría 2026-07-13 — era
  // inalcanzable: nada más produce #guided-mode visible-sin-gm-embedded tras borrar openGuidedMode.)
  const modal=document.querySelector('.mdbg.on');
  if(modal){modal.classList.remove('on');return true;}
  return false;
}

// Botón atrás (coach): metadata de cada panel para reconstruir la navegación al retroceder.
// nav = índice en la barra inferior móvil (.cbnav-item); -1 = sin entrada en esa barra.
const _COACH_PANELS={
  'p-home':{sbi:'sbi-home',title:'Inicio',nav:0},
  'p-clients':{sbi:'sbi-clients',title:'Asesorados',nav:1},
  'p-progress':{sbi:'sbi-progress',title:'Cargas',nav:2},
  'p-exercises':{sbi:'sbi-exercises',title:'Ejercicios',nav:3},
  'p-templates':{sbi:'sbi-templates',title:'Plantillas',nav:-1},
  'p-msgs':{sbi:'sbi-msgs',title:'Mensajes',nav:4},
  'p-detail':{sbi:'sbi-clients',title:'Detalle',nav:1},
  'p-mipagina':{sbi:'sbi-mipagina',title:'Mi página',nav:-1},   // v756 (b): «Tus dos direcciones» salió del Inicio
  'p-tiendac':{sbi:'sbi-tienda',title:'Tienda',nav:-1},   // v756 (b): Pedidos · Productos · Ventas · Quién la ve
};
// Restaura un panel previo del coach SIN registrar (lo usa el "undo" del stack del botón atrás).
// p-detail recrea el detalle del asesorado que estaba abierto; si ya no existe (borrado) cae a la lista.
function _coachRestore(snap){
  if(snap.id==='p-detail'){
    const exists=snap.cid&&(DB.clients||[]).some(x=>x.id===snap.cid);
    if(exists&&typeof openDetail==='function'){ openDetail(snap.cid,true); if(snap.dtab&&typeof detailTab==='function')detailTab(snap.dtab,{quieto:true}); return; }
    gp('p-clients',document.getElementById('sbi-clients'),'Asesorados',true);
    const it=document.querySelectorAll('.cbnav-item'); if(it[1])setBottomNav(it[1]);
    return;
  }
  const m=_COACH_PANELS[snap.id]; if(!m)return;
  gp(snap.id,document.getElementById(m.sbi),m.title,true);
  const items=document.querySelectorAll('.cbnav-item'); if(m.nav>=0&&items[m.nav])setBottomNav(items[m.nav]);
  if(snap.id==='p-progress'&&typeof renderProgressPanel==='function')renderProgressPanel();
}
function gp(id,sidebarEl,pageTitle,_silent){
  // Botón atrás (coach): registrar el salto de panel SOLO en navegación REAL hacia adelante.
  // _silent (undo del stack + navegaciones "hacia atrás") solo sincroniza la pestaña sin registrar.
  if(_silent){ AVINAV.curTab=id; }
  else if(id!==AVINAV.curTab){
    const prev=AVINAV.curTab;
    // v707 · la ficha recuerda en qué pestaña estaba, para que el atrás la devuelva igual.
    if(prev&&_COACH_PANELS[prev]){ const snap={id:prev,cid:CUR.clientId,dtab:CUR.detailTab}; navRecord(function(){ _coachRestore(snap); }); }
    AVINAV.curTab=id;
  }
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('on'));
  document.querySelectorAll('.sbi').forEach(s=>s.classList.remove('on'));
  document.getElementById(id).classList.add('on');
  if(sidebarEl) sidebarEl.classList.add('on');
  // v635: la barra inferior la marcaba SOLO el toque sobre ella (setBottomNav). Llegar a un panel
  // por otra puerta —una tarjeta del Inicio, el menú lateral, el botón atrás— dejaba resaltada la
  // pestaña ANTERIOR. Ahora la decide el panel en el que se está. La ficha cuelga de Asesorados.
  const _navId=id==='p-detail'?'p-clients':id;
  document.querySelectorAll('.cbnav-item').forEach(b=>b.classList.toggle('on',(b.getAttribute('onclick')||'').indexOf("gp('"+_navId+"'")===0));
  // Update topbar title
  const tp=document.getElementById('topbar-page');
  if(tp&&pageTitle) tp.textContent=pageTitle;
  // Show/hide topbar action button
  const ab=document.getElementById('topbar-action-btn');
  if(ab) ab.style.display=(id==='p-clients'||id==='p-home')?'flex':'none';
  // Navegar a Asesorados = lista fresca: limpiar el buscador y mostrar a todos (C2 auditoría
  // 2026-07-13). El poll de 15s conserva el filtro (renderClients lo re-aplica); SÓLO navegar
  // lo resetea. filterClients('') quita el display:none heredado de un filtro anterior en el DOM.
  if(id==='p-clients'){ const _s=document.getElementById('cli-search'); if(_s&&_s.value){ _s.value=''; if(typeof filterClients==='function')filterClients(''); } }
  closeDrawer();
}

function openDrawer(){
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('drawer-overlay').classList.add('on');
}
function closeDrawer(){
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('drawer-overlay').classList.remove('on');
}
function setBottomNav(el){
  document.querySelectorAll('.cbnav-item').forEach(b=>b.classList.remove('on'));
  el.classList.add('on');
}

// ══════════════════════ MEMBRESÍA ══════════════════════
// MS (membresía: getStatus/canLogin/badge) → avi-core.js (fuente única, testeada)

function renderPaymentCard(client){
  const con=document.getElementById('cn-payment-card');
  if(!con)return;
  const nequi=DB.nequi||ld('ax_nequi','');
  const st=MS.getStatus(client);
  if(!nequi||!clientIsChargeable(client)||st!=='expiring'){con.innerHTML='';return;}
  const pays=(client.payments||[]).slice().sort((a,b)=>new Date(b.dueDate)-new Date(a.dueDate));
  const last=pays[0];
  const dueStr=last?new Date(last.dueDate).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'}):'';
  const amount=last&&last.amount?'$'+Number(last.amount).toLocaleString('es-CO')+' COP':'';
  con.innerHTML=`<div style="background:var(--yll);border:1.5px solid var(--yl);border-radius:var(--r);padding:14px 16px">
    <div style="font-size:13px;font-weight:800;color:var(--t1);margin-bottom:4px">💳 Tu plan vence pronto</div>
    ${dueStr?`<div style="font-size:12px;color:var(--t2);opacity:.85;margin-bottom:10px">Vence: ${dueStr}${amount?' · '+amount:''}</div>`:''}
    <div style="font-size:12px;color:var(--t2);margin-bottom:6px">Paga por <strong>Nequi</strong> al número de tu coach:</div>
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
      <div style="font-size:20px;font-weight:800;letter-spacing:1px;color:var(--t1);font-family:'JetBrains Mono',monospace">${esc(nequi)}</div>
      <button onclick="copyNequi('${escJs(nequi)}')" style="font-size:11px;padding:5px 12px;border-radius:20px;border:1px solid var(--br2);background:var(--bg);color:var(--t2);cursor:pointer;font-family:inherit;font-weight:600">Copiar</button>
    </div>
    <button onclick="notifyPaid()" style="width:100%;padding:11px;background:var(--g);color:white;border:none;border-radius:var(--rsm);font-family:inherit;font-size:13px;font-weight:700;cursor:pointer">✅ Ya pagué — Notificar al coach</button>
  </div>`;
}

function copyNequi(num){
  navigator.clipboard.writeText(num).then(()=>toast('📋 Número copiado')).catch(()=>toast('Número: '+num));
}

async function notifyPaid(){
  const clientId=CUR.clientId;
  const client=DB.clients.find(c=>c.id===clientId);
  if(!client)return;
  const text='✅ Ya realicé mi pago — por favor confírmame cuando lo veas 🙏';
  if(!DB.msgs[clientId])DB.msgs[clientId]=[];
  DB.msgs[clientId].push({from:'client',text,date:new Date().toISOString()});
  svNow('ax_m',DB.msgs);
  renderClientMsgs(clientId);
  pushToClient('_coach','💳 '+client.name+' notificó su pago','Revisa y confirma el pago en AVI',{type:'payment',tag:'avi-payment-'+clientId});
  toast('✅ Notificación enviada a tu coach');
}


// ══════════════════════ HOME ══════════════════════
// ¿Puedo escribirle YO a esta persona? UNA sola definición para las dos superficies que lo
// preguntan (el banner de adherencia del Inicio y el reporte «Sin entrenar»): dos copias de
// «número válido» es exactamente cómo volvió el bug del peso en v448 y otra vez en v511.
// Delega en `coachCanReach` (avi-core, v520), que a su vez delega en `waPhone` — un fijo NO es
// una vía de WhatsApp. El fallback existe porque la app tiene que arrancar aunque avi-core no
// haya cargado; mira solo el teléfono, igual que la función real.
function _coachPuedeEscribir(c){
  return (typeof coachCanReach==='function')?coachCanReach(c):!!(c&&c.phone);
}
function renderHome(){
  const now=new Date();
  const y=now.getFullYear(), mo=now.getMonth();

  // ── Ingresos del mes ──
  // El coach entrena en su propio panel (`_self`) pero NO se cobra a sí mismo: las cifras
  // de PLATA lo excluyen siempre. Las de ENTRENAMIENTO (sesiones, entrenaron hoy,
  // retención, dormidos) sí lo cuentan — es lo que pidió el PO.
  let ingr=0;
  DB.clients.filter(clientIsBillable).forEach(c=>{
    (c.payments||[]).forEach(p=>{
      const d=new Date(p.date);
      if(d.getFullYear()===y&&d.getMonth()===mo) ingr+=(parseFloat(p.amount)||0);
    });
  });
  const elIngr=document.getElementById('h-ingr');if(elIngr)elIngr.textContent='$'+ingr.toLocaleString('es-CO');

  // ── Activos ── (métrica de NEGOCIO: asesorados con membresía al día → sin el coach)
  const activos=DB.clients.filter(c=>{ if(!clientIsChargeable(c))return false; const s=MS.getStatus(c); return s==='active'||s==='expiring'; }).length;
  const elActv=document.getElementById('h-actv');if(elActv)elActv.textContent=activos;

  // ── v583 · LA NOTA QUE LES FALTABA A ESTAS DOS CIFRAS ─────────────────────────────────
  // 🔴 NO cambia ninguna definición (decisión del PO, 6-sep): la caja del mes sigue siendo la
  //    plata que ENTRÓ y «Activos» sigue siendo quien está al día — meter la gracia ahí sería
  //    inflar la métrica, que es justo lo que v528 dejó dicho. Lo que se arregla es la LECTURA:
  //    casi todos renuevan en los primeros días del mes, así que **el día 6 el tablero muestra
  //    la caja casi en cero y «Activos» en mínimos por diseño**, con media lista en gracia.
  //    Medido el 6-sep sobre sus datos reales: 3 al día, **7 en gracia ≈$715.000 pendientes**.
  // 🔒 El monto va con «≈» porque es una ESTIMACIÓN declarada (lo que cada quien pagó la última
  //    vez): no hay forma de saber cuánto pagará, y jamás se suma a la caja real.
  const _pend=(typeof coachPendingRenewals==='function')?coachPendingRenewals(enEstaApp(DB.clients),now.getTime()):{count:0,amount:0};
  const _nIngr=document.getElementById('h-ingr-nota');
  if(_nIngr){
    const hay=_pend.count>0;
    _nIngr.style.display=hay?'block':'none';
    _nIngr.textContent=hay
      ? `+ ${_pend.count} por renovar${_pend.amount>0?` · ≈$${Math.round(_pend.amount).toLocaleString('es-CO')}`:''}`
      : '';
  }
  const _nActv=document.getElementById('h-actv-nota');
  if(_nActv){
    const hay=_pend.count>0;
    _nActv.style.display=hay?'block':'none';
    _nActv.textContent=hay?`+ ${_pend.count} en gracia`:'';
  }

  // ── Sesiones esta semana ──
  // v759 · de LA semana (`semanaEntreno`): la suma de las sesiones de las 7 barras, de las personas que existen; ya no recorre todo DB.history.
  const elSess=document.getElementById('h-sess');if(elSess)elSess.textContent=_semanaCoach(now).total;

  // ── Entrenaron HOY ── v756 (b): ya no es un banner del Inicio; es la nota «N hoy» de la cifra Sesiones, y al tocarla el reporte
  // dice QUIÉN entrenó hoy (tocable, a su ficha) y trae la retención semanal.
  const _nHoy=clientsTrainedToday(enEstaApp(DB.clients),DB.history,now).length;
  const _nSess=document.getElementById('h-sess-nota');
  if(_nSess){ _nSess.style.display=_nHoy?'block':'none'; _nSess.textContent=_nHoy?_nHoy+' hoy':''; }

  // ── Sin entrenar 4+ días (con membresía activa) ──
  const inactivos=enEstaApp(DB.clients).filter(c=>{
    const st=MS.getStatus(c);
    if(st==='inactive'||st==='overdue'||st==='suspended')return false;
    return daysSinceLastSession(DB.history[c.id]||[],now)>=4;
  }).length;
  const vencEl=document.getElementById('h-venc');
  if(vencEl){
    vencEl.textContent=inactivos;
    vencEl.style.color=inactivos>0?'var(--rdt)':'var(--gt)';
  }
  // v759 · la cifra dice lo que mide («4+ días» sin entrenar, con la membresía al día): es la lista para empujar, NO el complemento del %
  // de «entrenaron esta semana» (alguien que entrenó el lunes cuenta en el % y a los 4 días sale aquí). La nota va fija en index.html.

  // ── Retención semanal ── v757: vuelve al Inicio (bajo las 4 cifras) y SIGUE en el reporte «Sesiones semana»; las dos usan _retencionBarras.
  // Sin asesorados la tarjeta se oculta, como antes de v756. Los vencimientos próximos siguen en Pendientes.
  const retCard=document.getElementById('h-retention-card');
  if(retCard){
    const _ret=_retencionBarras(now);
    const retBars=document.getElementById('h-ret-bars'), retLbl=document.getElementById('h-ret-label');
    if(_ret){
      if(retLbl)retLbl.textContent=_ret.pct+'% entrenaron esta semana';
      if(retBars)retBars.innerHTML=_ret.html;
    }else{
      if(retLbl)retLbl.textContent='';
      if(retBars)retBars.innerHTML='';
    }
    retCard.style.display=_ret?'':'none';
  }

  // ⛔ v592 · EL BANNER DE ADHERENCIA SALIÓ DEL INICIO, por reporte del PO (8-sep): *«quita esa
  //    tarjeta… y la de empujar asesorados, eso me contamina la pantalla y me oculta a los que SÍ
  //    utilizan la aplicación»*. Medido ese día: le listaba **16 dormidos** y, con el tope de dos
  //    avisos de v581, dejaba fuera a las **7 personas que habían entrenado ese mismo día**.
  // 🔒 NO se perdió nada: la lista completa —con sus dos secciones de v520 y el botón de empujar—
  //    vive en el reporte «Sin entrenar», que se abre desde la cifra que sigue en esta pantalla.
  //    Lo que se retiró es que ocupara el Inicio todos los días, no la capacidad.

  // ── Prioritarios: vencidos y por vencer primero ──
  const list=document.getElementById('h-list');
  // v756 (c) · El coach («Yo») no es un asesorado a cobrar ni a perseguir: no sale en Prioritarios (decía «Sin sesiones · Sin pago»).
  const _hClientes=enEstaApp(DB.clients).filter(c=>!(typeof isSelfClient==='function'&&isSelfClient(c)));
  if(!_hClientes.length){
    list.innerHTML='<div class="empty"><div class="eico" style="color:var(--t3)">'+(typeof aviIcon==='function'?aviIcon('users',34):'👥')+'</div><div class="etxt">Sin asesorados todavía</div><div class="esub">Añade el primero con el botón de arriba</div></div>';
  }else{
  // v733 · Un Libre no tiene membresía que cobrar: con pagos viejos daba «Vencido» y se subía al tope de
  //    esta lista para siempre (reporte del PO, 8-nov). Se pinta su nivel y va al fondo.
  const _hStatus=c=>(clientPlan(c)==='libre')?'free':MS.getStatus(c);
  const sorted=[..._hClientes].sort((a,b)=>{
    // `grace` (v528) va pegado a `overdue`: es el que todavía se alcanza a renovar. Sin su
    // entrada caía al `??9` y se iba al fondo, detrás de los suspendidos.
    const order={'overdue':0,'grace':1,'expiring':2,'pending':3,'active':4,'inactive':5,'suspended':6,'free':8};
    return (order[_hStatus(a)]??9)-(order[_hStatus(b)]??9);
  });
  list.innerHTML='';
  sorted.slice(0,5).forEach(c=>{
    const st=_hStatus(c);
    const badge=MS.badge(st);
    const sessions=(DB.history&&DB.history[c.id])||[];
    const lastS=sessions[0];
    let trainStr='';
    if(lastS){
      const dd=Math.floor((Date.now()-new Date(lastS.date))/(86400000));
      const col=dd<=0?'var(--gt)':dd<=2?'var(--blt)':dd<=5?'var(--ort)':'var(--rdt)';
      trainStr=`<span style="color:${col};font-size:11px">${typeof aviIcon==='function'?aviIcon('dumbbell',12):'🏋️'} ${dd<=0?'Hoy':dd===1?'Ayer':'Hace '+dd+'d'}</span>`;
    }
    const d=document.createElement('div');d.className='cli';
    d.innerHTML=`<div class="cav" style="width:38px;height:38px;font-size:14px;${avcStyle(c.name)}">${esc(ini(c.name))}</div>
      <div style="flex:1;min-width:0">
        <div class="cn">${esc(c.name)}</div>
        <div class="cm">${esc(c.goal||'')} · ${trainStr||'<span style="color:var(--t3);font-size:11px">Sin sesiones</span>'}</div>
      </div>
      <span style="background:${badge.bg};color:${badge.color};font-size:10px;font-weight:700;padding:3px 8px;border-radius:20px;white-space:nowrap">${badge.label}</span>`;
    d.onclick=()=>openDetail(c.id);
    list.appendChild(d);
  });
  }
  // v756 (b) · UNA lista de Pendientes y la tarjeta de la Tienda (todo lo que eran avisos sueltos, tope de dos y tarjetas fijas).
  // v825 · «Responder entrenos» va antes de Pendientes (el récord que ya se felicita ahí sale de Pendientes).
  if(typeof renderResponder==='function')renderResponder();
  if(typeof renderPendientes==='function')renderPendientes();
  if(typeof tiendaRenderHome==='function')tiendaRenderHome();
  // Notificaciones del coach (2026-07-11): self-heal 1×/sesión + tarjeta si falta permiso.
  if(typeof ensureCoachPush==='function')ensureCoachPush();
  // 🛡️ Reportes de comunidad (lote v3-a #1): async, se pinta sola solo si hay reportes abiertos.
  if(typeof renderReportsCard==='function')renderReportsCard();
  // 📷 Cola de productos escaneados (F6): igual — un no-moderador recibe 0 filas y no ve nada.
  if(typeof renderFbQueueCard==='function')renderFbQueueCard();
}

// ══════════ PENDIENTES DEL INICIO (v756 b) ══════════
// La lógica (qué es un pendiente, el orden de urgencia, las 3 de arriba) vive en avi-core (`coachPendientesLista/Plan`, probada);
// aquí solo se juntan los datos y se pinta. Sustituye al tope de dos avisos (v581) y a las cinco tarjetas sueltas.
let _pendAbierto=false, _pendItems=[];
// El dolor que el propio coach reportó entrenando (antes salía en la tarjeta «Mi entrenamiento» del Inicio, que se quitó).
function _pendDolorPropio(){
  try{
    const row=(typeof COACH_OWN_ROW!=='undefined'&&COACH_OWN_ROW)||(typeof _readAuthRow==='function'&&typeof _authUid!=='undefined'&&_authUid?_readAuthRow(_authUid):null);
    const act=(typeof painCareActive==='function')?painCareActive((row&&row.profile&&row.profile.painCare)||[]):[];
    if(!act.length)return [];
    const lv={1:'leve',2:'molesto',3:'no pudiste hacerlo'}, p=act[act.length-1];
    return [{texto:'Reportaste dolor: '+p.area+(p.side?' ('+p.side+')':'')+' · '+(lv[p.level]||p.level)+(act.length>1?' · +'+(act.length-1)+' más':'')}];
  }catch(_e){ return []; }
}
function _pendDatos(){
  const now=new Date(), aqui=enEstaApp(DB.clients);   // v846 · a quien ya está en la app nueva se le atiende allá
  const muted={};
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);
    if(k&&k.indexOf('coachpulse_')===0){const v=parseInt(localStorage.getItem(k));if(v)muted[k.slice(11)]=v;}}
  const vistos=(typeof _newSeen==='function')?_newSeen():{};
  return {
    now:now.getTime(),
    await:(typeof chatAwaiting==='function'&&typeof _coachClears==='function')?chatAwaiting(aqui,DB.msgs,_coachClears(),now):[],
    dolor:_pendDolorPropio(),
    vence:(typeof coachVencimientos==='function')?coachVencimientos(aqui,now):[],
    prueba:(typeof proTrialCoachList==='function'&&typeof _trialSeen==='function')?proTrialCoachList(aqui,DB.history,_trialSeen(),now):[],
    nuevas:(typeof newAccountsList==='function')?newAccountsList(aqui,DB.history,vistos,now).map(x=>({id:x.id,name:x.name,when:(typeof newAccountWhen==='function')?newAccountWhen(x.at,now):''})):[],
    descarga:(typeof deloadOverdue==='function')?deloadOverdue(aqui,now.getTime()):[],
    pulso:((typeof coachPulse==='function')?coachPulse(aqui,DB.history,DB.prs,now.getTime(),{muted}):[]).filter(x=>!(x&&x.type==='record'&&typeof _respConRecord==='function'&&_respConRecord(x.id))),
  };
}
function renderPendientes(){
  const el=document.getElementById('h-pend'); if(!el)return;
  if(typeof coachPendientesLista!=='function'){ el.style.display='none'; el.innerHTML=''; return; }
  const items=coachPendientesLista(_pendDatos());
  if(!items.length){ el.style.display='none'; el.innerHTML=''; _pendItems=[]; return; }   // sin nada pendiente, la tarjeta no aparece
  const plan=coachPendientesPlan(items);
  const orden=plan.visibles.concat(plan.ocultos);
  _pendItems=orden;
  const ver=_pendAbierto?orden:plan.visibles;
  const fila=it=>`<div class="pend-row"><button type="button" class="pend-main" onclick="pendIr('${escJs(it.id)}')"><span class="pend-dot ${it.nivel}" aria-hidden="true"></span><span class="pend-tx">${esc(it.texto)}</span><span class="pend-go" aria-hidden="true">›</span></button>${it.wa?`<button type="button" class="btn bo bsm pend-act" onclick="whatsappReminder('${escJs(it.wa)}')">WhatsApp</button>`:''}${it.waPrueba?`<button type="button" class="btn bo bsm pend-act" onclick="whatsappTrialEnd('${escJs(it.waPrueba)}')">WhatsApp</button>`:''}${it.descartable?`<button type="button" class="btn bg bsm pend-act" aria-label="Descartar aviso" onclick="pendDescartar('${escJs(it.id)}')">✕</button>`:''}</div>`;
  const hayNuevas=items.some(x=>x.cat==='nuevas');
  el.style.display='block';
  el.innerHTML=`<div class="card"><div class="ch"><div class="ctitle">Pendientes</div></div><div class="cb" style="padding:2px 14px 8px">${ver.map(fila).join('')}${plan.ocultos.length?`<button type="button" class="pend-more" onclick="pendMasToggle()" aria-expanded="${_pendAbierto?'true':'false'}">${_pendAbierto?'Ver menos':'Ver '+plan.ocultos.length+' más'} ›</button>`:''}${hayNuevas?`<button type="button" class="pend-more" onclick="openCoachNote(null,'nuevos')">Escribirles a las cuentas nuevas en su app ›</button>`:''}</div></div>`;
}
function pendMasToggle(){ _pendAbierto=!_pendAbierto; renderPendientes(); }
function pendIr(id){
  const it=_pendItems.find(x=>x.id===id); if(!it)return;
  const a=it.accion||{};
  if(a.t==='chat'&&typeof openCoachChat==='function')openCoachChat(a.id);
  else if(a.t==='mensajes')gp('p-msgs',document.getElementById('sbi-msgs'),'Mensajes');
  else if(a.t==='detalle')openDetail(a.id);
  else if(a.t==='nueva'&&typeof newAccountOpen==='function')newAccountOpen(a.id);
  else if(a.t==='prueba'&&typeof trialEndOpen==='function')trialEndOpen(a.id);
  else if(a.t==='entreno')openMyTraining();
  else if(a.t==='pulso')_pulseGo(a.id,a.type);
}
function pendDescartar(id){
  const it=_pendItems.find(x=>x.id===id); if(!it||!it.accion)return;
  dismissPulse(it.accion.id,it.accion.type);
}

// ── El pulso del coach (v353): tarjeta en Inicio con los motivos positivos/técnicos para
// escribirle a cada asesorado (récord/estancamiento/deload/racha). La lógica vive en
// avi-core.coachPulse (pura, determinista); aquí solo UI + estado. El ✕ silencia esa fila
// por 3 días (localStorage coachpulse_<cid>_<type>, LOCAL — preferencia de UI del coach).
// ── TU PÁGINA PÚBLICA, CON SU PUERTA (v542) ─────────────────────────────────────────────────
// Reporte del PO: *«aparece un botón de compartir datos de asesorados en la página, pero no
// aparece un link para visitar esa página»*. Publicaba a ciegas desde v523. Esta tarjeta es la
// puerta que faltaba: verla, compartirla y copiar el enlace.
// 🔴 Es PERMANENTE, a diferencia de la de versiones (v541), y es a propósito: no avisa de un
// problema, es el acceso a una superficie que él usa para vender. Un acceso que solo aparece
// «cuando pasa algo» no es un acceso.
function _aviUrl(){ return (typeof AVI_SHARE_URL!=='undefined')?AVI_SHARE_URL:'https://app.avientrena.com/'; }
function _aviWebUrl(){ return (typeof AVI_WEB_URL!=='undefined')?AVI_WEB_URL:'https://avientrena.com/'; }
function renderPageCard(){
  const el=document.getElementById('h-page'); if(!el)return;
  const url=_aviUrl();
  // El conteo llega después (es una consulta); la tarjeta se pinta YA, porque su valor es la
  // puerta, no el número. Si la nube no responde, sigue sirviendo igual.
  el.innerHTML=`<div class="card" style="padding:11px 14px">
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
      <span style="color:var(--g2);display:flex">${typeof aviIcon==='function'?aviIcon('users',15):'🌐'}</span>
      <div style="font-size:13px;font-weight:800;color:var(--t1)">Tus dos direcciones</div>
      <span id="h-page-n" style="font-size:11px;color:var(--t2);margin-left:auto"></span>
    </div>
    <div style="font-size:11.5px;color:var(--t2);line-height:1.5;margin-bottom:4px"><b style="color:var(--t1)">La app</b> — la que compartes en tus historias. Ahí se crea la cuenta, y la bienvenida enlaza tu web.</div>
    <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:11px">
      <button class="btn bg bsm" style="flex:1;min-width:120px" onclick="verMiPagina()">Ver mi página</button>
      <button class="btn bp bsm" style="flex:1;min-width:120px" onclick="compartirMiPagina()">Compartir link</button>
      <button class="btn bg bsm" onclick="copiarMiPagina()" aria-label="Copiar el enlace de mi página">Copiar</button>
    </div>
    <div style="font-size:11.5px;color:var(--t2);line-height:1.5;margin-bottom:4px;padding-top:9px;border-top:1px solid var(--br)"><b style="color:var(--t1)">Tu web</b> — la que explica AVI, los planes y los precios, con tu WhatsApp. Ahí salen las tarjetas de resultados que publiques.</div>
    <div style="display:flex;gap:7px;flex-wrap:wrap">
      <button class="btn bg bsm" style="flex:1;min-width:120px" onclick="verMiWeb()">Abrir mi web</button>
      <button class="btn bg bsm" onclick="copiarMiWeb()" aria-label="Copiar el enlace de mi web">Copiar</button>
    </div>
    <div id="h-page-rev"></div>
  </div>`;
  // Cuántas tarjetas tiene publicadas: usa la MISMA lectura que la ficha (`_loadShowcase`), para
  // que las dos superficies no puedan decir números distintos.
  try{
    if(typeof _loadShowcase==='function'){
      _loadShowcase().then(filas=>{
        const n=document.getElementById('h-page-n');
        const max=(typeof SHOWCASE_MAX==='number')?SHOWCASE_MAX:6;
        if(n)n.textContent=(filas&&filas.length)?`${filas.length} de ${max} tarjetas`:'sin tarjetas todavía';
        _renderPagePendientes(filas);
      }).catch(()=>{});
    }
  }catch(e){}
}
// 🔴 v570 · LA ÚNICA PUERTA PARA QUITAR UNA TARJETA VIVÍA DENTRO DE LA FICHA de su dueño. Si esa
// persona ya no está en la lista, la tarjeta se queda pública SIN PUERTA NINGUNA. Y si la ficha
// existe pero hoy no calificaría (un menor, por ejemplo), el botón tampoco se dibujaba. Aquí está
// la puerta que no depende de nadie: se pinta solo cuando hay algo que revisar, para que el
// Inicio no cargue con un aviso permanente.
function _renderPagePendientes(filas){
  const el=document.getElementById('h-page-rev'); if(!el)return;
  el.innerHTML='';
  if(typeof showcasePendientes!=='function')return;
  let pend=[];
  try{ pend=showcasePendientes(filas||[],(DB&&DB.clients)||[],(DB&&DB.history)||{},new Date()); }
  catch(e){ return; }
  if(!pend.length)return;
  const motivo=(p)=>p.estado==='huerfana'
      ? `<b>${esc(p.nombre)}</b> — ya no está en tu lista de asesorados, y su tarjeta sigue publicada.`
    : p.estado==='ambigua'
      ? `<b>${esc(p.nombre)}</b> — tienes ${p.cuantos} asesorados con ese nombre, así que la app no sabe de cuál es esta tarjeta.`
    : p.razon==='menor'
      ? `<b>${esc(p.nombre)}</b> — es menor de edad: publicar su nombre necesita permiso de su acudiente.`
      : `<b>${esc(p.nombre)}</b> — hoy ya no cumple las condiciones para estar publicada.`;
  el.innerHTML=`<div style="margin-top:11px;padding-top:9px;border-top:1px solid var(--br)">
    <div style="font-size:11.5px;color:var(--ort);font-weight:800;margin-bottom:6px">
      ${typeof aviIcon==='function'?aviIcon('alert',13):'⚠️'} Revisa ${pend.length===1?'esta tarjeta':`estas ${pend.length} tarjetas`} de tu página</div>
    ${pend.map(p=>`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px;color:var(--t2);line-height:1.5;padding:5px 0">
      <span style="flex:1;min-width:160px">${motivo(p)}</span>
      <button class="btn bd bsm" onclick="unpublishProgress('${escJs(p.id)}')">Quitar</button></div>`).join('')}
  </div>`;
}
// Abre la página REAL en otra pestaña, con la marca que le dice al arranque que no entre a la
// cuenta. Nunca una maqueta: una copia dibujada dentro de la app se desincroniza y acaba
// mintiendo sobre lo que la gente ve de verdad.
function verMiPagina(){
  const q=(typeof LANDING_PREVIEW_Q!=='undefined')?LANDING_PREVIEW_Q:'ver=pagina';
  window.open(_aviUrl()+'?'+q,'_blank');
}
function compartirMiPagina(){
  const msg=((typeof LANDING_SHARE_MSG!=='undefined')?LANDING_SHARE_MSG:'Mira mi página en AVI:')+' '+_aviUrl();
  if(navigator.share){
    navigator.share({title:'AVI',text:msg}).catch(()=>{});
    return;
  }
  window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank');
}
function copiarMiPagina(){ _copiar(_aviUrl()); }
// La WEB (v543). No lleva marca de vista previa: la web no tiene sesión que saltar — es una
// página normal y se abre tal cual, igual para él que para cualquiera.
function verMiWeb(){ window.open(_aviWebUrl(),'_blank'); }
function copiarMiWeb(){ _copiar(_aviWebUrl()); }
// Un solo copiador para los dos: dos implementaciones acabarían con dos comportamientos
// distintos cuando el portapapeles falle (que en un navegador sin permiso es lo normal).
function _copiar(url){
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(url).then(()=>toast('📋 Link copiado')).catch(()=>toast(url));
  } else toast(url);
}

// ── LA BANDA DE «ESTÁS MIRANDO TU PÁGINA» (v542) ────────────────────────────────────────────
// Sin ella, el coach abre el enlace, ve el login en vez de su panel y lo lee como «me sacó la
// app» — que es exactamente la clase de susto que produjo el reporte del perfil de coach.
// Va ABAJO y respetando el área segura del iPhone (lección v525: lo pegado a un borde se mete
// debajo del reloj o de la barra del sistema).
function renderPreviewBar(){
  if(document.getElementById('avi-prevbar'))return;
  const d=document.createElement('div');
  d.id='avi-prevbar'; d.className='prevbar';
  d.innerHTML='<span>Así ve tu página quien entra por tu link</span>'
    +'<button class="btn bp bsm" onclick="salirVistaPagina()">Volver a mi panel</button>';
  document.body.appendChild(d);
}
// Volver = la MISMA dirección sin la marca. La sesión sigue guardada, así que el arranque entra
// solo; no hay que volver a escribir la contraseña.
function salirVistaPagina(){ location.href=location.pathname; }

// ── QUÉ VERSIÓN TRAE CADA TELÉFONO (v541) ───────────────────────────────────────────────────
// Decisión del PO: instrumentarlo. La pregunta que responde es «¿el arreglo que desplegué le
// llegó a la gente?», y hasta hoy no se podía contestar: la app solo registraba su versión
// cuando había un ERROR, así que un teléfono sano era invisible.
// 🔴 Solo se pinta si hay alguien ATRASADO. Una tarjeta permanente que casi siempre dice «todo
// bien» es ruido, y el ruido es cómo se aprende a ignorar un aviso — la muerte que este repo ya
// pagó con los gates en rojo. Cuando todos están al día, aquí no hay nada.
// «Sin datos» NO es lo mismo que atrasado y por eso no dispara la tarjeta: es quien no ha abierto
// la app desde que existe el latido (y de esos ya avisa el reporte de «Sin entrenar»).
// ⛔ v592 · LA TARJETA «QUÉ VERSIÓN TRAE CADA TELÉFONO» (v541) SALIÓ DEL INICIO. El PO: *«es
// gigante y no sé cuál es su función real»*, y tiene razón — se construyó para responder una
// pregunta MÍA («¿le llegó el arreglo a su teléfono?»), no una suya, y le ocupaba la pantalla
// todos los días para eso.
// 🔒 No se pierde la capacidad, que era el punto de v541: el sello sigue escribiéndose
// (`deviceStamp`), la ficha de cada asesorado sigue diciendo su versión (`deviceInfo(c.dev…)`,
// app-3) —que es donde importa cuando alguien reporta algo— y para la vista de conjunto está
// `scripts/versiones-telefonos.mjs`, que lee la nube sin ocupar su Inicio.
// `coachBuildReport` (avi-core) se queda: la usa el script y sigue con sus tests.

// Tap en una fila del pulso → la ficha. Si la fila es un estancamiento, el coach viene a HACER
// algo: lo aterrizamos en el plan de choque (#d-shock), no en el tope de la ficha (v354).
function _pulseGo(id,type){
  if(typeof openDetail!=='function')return;
  openDetail(id);
  if(type!=='estancado')return;
  if(typeof detailTab==='function')detailTab('entreno',{quieto:true}); // v707 · el plan de choque vive en «Entreno»
  setTimeout(()=>{
    const el=document.getElementById('d-shock');
    if(el&&el.style.display!=='none')el.scrollIntoView({behavior:'smooth',block:'center'});
  },120);
}
function dismissPulse(id,type){
  if(!id||!type)return;
  localStorage.setItem('coachpulse_'+id+'_'+type,String(Date.now()+3*86400000));
  renderPendientes();
}

// ── v825 · «RESPONDER ENTRENOS» en el Inicio del coach (auditoría de experiencia, tanda 3; dibujo aprobado el 19-dic) ──
// Qué sale y qué dice cada respuesta lo decide `entrenosPorResponder` (avi-core, PURA); aquí solo se pinta y se guarda.
// Tocar una respuesta la ENVÍA (así lo aprobó: «toca una y se envía»): va a su hilo como nota del coach atada a ese
// entreno (`coachRespuestaMsg`) y ella la ve arriba de «Hoy». El aviso al teléfono es el mismo de una nota.
// 🔒 El poll vuelve a pintar el Inicio: si él está escribiendo «la mía», la tarjeta no se repinta (perdería el texto y
// el teclado), y el borrador vive en `_respBorr` por si algo la repinta igual.
let _respLista=[], _respTodos=false, _respAbiertos=new Set(), _respEsc=null, _respBorr={}, _respEnviando=new Set();
const RESP_VISIBLES=3, RESP_ABIERTOS=2;
function _respCalcular(){
  if(typeof entrenosPorResponder!=='function')return [];
  try{
    return entrenosPorResponder(enEstaApp(DB.clients),DB.history,DB.msgs,{now:new Date(),lib:DB.exercises,prs:DB.prs,
      piso:c=>(typeof repsFloorOf==='function'?repsFloorOf(c,Date.now()):0)});
  }catch(e){ warn('AVI: responder entrenos falló (no bloquea):',e&&e.message); return []; }
}
function renderResponder(){
  const el=document.getElementById('h-resp'); if(!el)return;
  const a=document.activeElement;
  if(a&&a.tagName==='TEXTAREA'&&el.contains(a))return;
  _respLista=_respCalcular();
  if(!_respLista.length){ el.style.display='none'; el.innerHTML=''; return; }
  const ver=_respTodos?_respLista:_respLista.slice(0,RESP_VISIBLES);
  const ico=(n,s)=>typeof aviIcon==='function'?aviIcon(n,s):'';
  const fila=(it,i)=>{
    const k=escJs(it.key);
    if(it.tipo==='urgente'){
      const tel=String(it.tel||'').replace(/[^\d+]/g,'');
      return `<div class="resp-urg" data-resp="${k}">
        <div class="resp-urg-t">${ico('alert',16)}<b>${esc(it.nombre)} · urgente</b></div>
        <div class="resp-urg-tx">${esc(it.aviso)}</div>
        <div class="resp-urg-bt"><button type="button" class="btn bp bsm" onclick="respChat('${escJs(it.cid)}')">Escribirle</button>${tel?`<a class="btn bg bsm" href="tel:${esc(tel)}">Llamar</a>`:''}</div>
      </div>`;
    }
    const abierto=i<RESP_ABIERTOS||_respAbiertos.has(it.key)||_respEsc===it.key||it.tipo==='escribe';
    const chip=it.chip?`<span class="resp-chip ${esc(it.chip.k||'')}">${esc(it.chip.t)}</span>`:'';
    const meta=[it.series,it.cuando,it.tipo==='escribe'?'la escribes tú':(!it.felicita?'sin felicitar':'')].filter(Boolean).map(esc).join(' · ');
    let cuerpo='';
    if(!abierto) cuerpo=`<button type="button" class="resp-ver" onclick="respAbrir('${k}')">Ver respuestas ›</button>`;
    else if(_respEsc===it.key||it.tipo==='escribe'){
      const v=_respBorr[it.key]!=null?_respBorr[it.key]:(it.borrador||'');
      cuerpo=`<textarea class="inp resp-ta" id="resp-ta-${k}" maxlength="600" rows="4" placeholder="Escribe tu respuesta a ${esc(it.nombre)}" oninput="respBorr('${k}',this.value)">${esc(v)}</textarea>
        <div class="resp-ta-bt"><button type="button" class="btn bp bsm" onclick="respEnviarMia('${k}')">Enviar</button>${it.tipo==='escribe'?`<button type="button" class="btn bg bsm" onclick="respChat('${escJs(it.cid)}')">Abrir el chat</button>`:`<button type="button" class="btn bg bsm" onclick="respEscribir(null)">Cancelar</button>`}</div>`;
    } else {
      cuerpo=(it.respuestas||[]).map((r,j)=>`<button type="button" class="resp-op" onclick="respEnviar('${k}',${j})">${esc(r)}</button>`).join('')
        +`<button type="button" class="resp-mia" onclick="respEscribir('${k}')">${ico('pencil',16)}Escribir la mía</button>`;
    }
    return `<div class="resp-it" data-resp="${k}">
      <div class="cav resp-av" style="${avcStyle(it.nombre)}" aria-hidden="true">${esc(ini(it.nombre))}</div>
      <div class="resp-b">
        <div class="resp-who"><b>${esc(it.nombre)}</b>${it.rutina?` · ${esc(it.rutina)}`:''}</div>
        ${chip}<div class="resp-meta">${meta}</div>
        ${cuerpo}
      </div>
    </div>`;
  };
  const mas=_respLista.length-ver.length;
  el.style.display='block';
  el.innerHTML=`<div class="card resp-card"><div class="resp-hd"><div class="ctitle">Responder entrenos</div><div class="resp-sub">${esc(typeof respSubtitulo==='function'?respSubtitulo(_respLista,new Date()):'')}</div></div>
    <div class="resp-list">${ver.map(fila).join('')}</div>
    ${mas>0?`<button type="button" class="resp-mas" onclick="respTodos()">Ver ${mas} más</button>`:''}</div>`;
}
function respTodos(){ _respTodos=true; renderResponder(); }
function respAbrir(key){ _respAbiertos.add(key); renderResponder(); }
function respBorr(key,v){ _respBorr[key]=v; }
function respEscribir(key){
  _respEsc=key||null; renderResponder();
  if(key){ const ta=document.getElementById('resp-ta-'+key); if(ta){ ta.focus(); try{ ta.setSelectionRange(ta.value.length,ta.value.length); }catch(e){} } }
}
function respChat(cid){ if(typeof openCoachChat==='function')openCoachChat(cid); }
function respEnviar(key,j){
  const it=_respLista.find(x=>x.key===key); if(!it||!it.sid)return;
  const txt=(it.respuestas||[])[j]; if(!txt)return;
  _respGuardar(it,txt);
}
function respEnviarMia(key){
  const it=_respLista.find(x=>x.key===key); if(!it||!it.sid)return;
  const ta=document.getElementById('resp-ta-'+key);
  const txt=String((ta&&ta.value)||'').trim();
  if(!txt){ toast('✏️ Escribe la respuesta'); return; }
  if(ta)ta.blur();
  _respGuardar(it,txt);
}
async function _respGuardar(it,txt){
  // v838 · El candado es de ESTA respuesta. Era uno para todas: con mala señal, tocar la siguiente no hacía nada ni avisaba.
  if(_respEnviando.has(it.key))return;
  _respEnviando.add(it.key);
  try{
    if(!DB.msgs[it.cid])DB.msgs[it.cid]=[];
    const m=coachRespuestaMsg(txt,it.sid,new Date());
    DB.msgs[it.cid].push(m);
    delete _respBorr[it.key]; if(_respEsc===it.key)_respEsc=null;
    renderResponder();
    if(typeof renderPendientes==='function')renderPendientes();
    try{ await svNow('ax_m',DB.msgs); }catch(e){ warn('AVI: la respuesta no se guardó en la nube (queda en la cola):',e&&e.message); }
    const cn=getCoachName(), tit=(cn&&cn!=='Mi Coach')?(cn+' te respondió'):'Tu coach te respondió';
    try{ pushToClient(it.cid,'💬 '+tit,m.text.length>80?m.text.slice(0,77)+'…':m.text,{type:'note',tag:'avi-note-'+it.cid}); }catch(e){}
    toast('✉️ Enviado a '+it.nombre);
  }finally{ _respEnviando.delete(it.key); }
}
// v825 · ¿Su récord ya sale en «Responder entrenos», o él ya se lo felicitó ahí en la última semana? Entonces Pendientes
// no pide felicitarlo otra vez (sin lo segundo, el aviso volvía justo después de responder).
function _respConRecord(cid){
  if((_respLista||[]).some(it=>it&&it.cid===cid&&(it.respuestas||[]).some(r=>/Récord en /.test(r))))return true;
  const desde=Date.now()-7*864e5;
  return ((DB.msgs||{})[cid]||[]).some(m=>m&&m.from==='coach'&&m.note&&m.note.ses&&/Récord en /.test(m.text||'')&&Date.parse(m.date)>=desde);
}

// ══════════════════════ HABITACIONES-REPORTE DEL PANEL ══════════════════════
// Cada tarjeta de stat del panel (ingresos/activos/sesiones/sin entrenar) abre una
// habitación .sroom con su desglose: de dónde sale el número y de qué asesorados.
// Toda fila es tocable → salta a la ficha del asesorado (openDetail).
function _crepAv(name){ return `<div class="crep-av" style="${avcStyle(name)}">${esc(ini(name))}</div>`; }
// La habitación es un overlay .sroom; abrir la ficha directamente la dejaría DEBAJO.
// history.back() dispara el manejador que cierra la sala y descuenta su capa; abrimos
// la ficha en el siguiente tick, ya sin el overlay encima.
function _crepGoDetail(id){
  const room=document.getElementById('coach-stat-room');
  if(room&&room.classList.contains('on')){ history.back(); setTimeout(()=>openDetail(id),60); }
  else openDetail(id);
}
function _crepRow(cid,name,meta,rightHTML){
  return `<div class="crep-row" onclick="_crepGoDetail('${escJs(String(cid))}')">
    ${_crepAv(name)}
    <div class="crep-mid"><div class="crep-nm">${esc(name)}</div><div class="crep-meta">${meta}</div></div>
    <div class="crep-right">${rightHTML}</div>
  </div>`;
}
function _crepHero(ic,hex,val,label){
  return `<div class="sroom-hero exroom-hero">
    <div class="exroom-hero-ic" style="background:${hex}22;border:1px solid ${hex}55">${ic}</div>
    <div class="sroom-hero-txt"><div class="sroom-title" style="margin-top:0">${esc(val)}</div>
      <div class="exroom-tags"><span>${esc(label)}</span></div></div>
  </div>`;
}
// dueDate del pago más reciente (ms) o Infinity si no hay pagos.
function _dueMs(c){ const p=(c.payments||[]); if(!p.length)return Infinity; const last=p.reduce((a,b)=>new Date(a.dueDate)>new Date(b.dueDate)?a:b); return new Date(last.dueDate).getTime(); }
// v756 (b) · lo que eran dos tarjetas del Inicio ahora vive en el reporte «Sesiones semana»:
// QUIÉN entrenó hoy (con su rutina y la hora, tocable → ficha) y la RETENCIÓN semanal (barras por día).
function _entrenaronHoyHTML(now){
  const hoy=clientsTrainedToday(DB.clients,DB.history,now);
  if(!hoy.length)return '';
  return `<div class="sroom-sec">Entrenaron hoy · ${hoy.length}</div>`+hoy.map(({client:c,sessions:sess})=>{
    const rutinas=[...new Set(sess.map(s=>s.routineName).filter(Boolean))].join(', ')||'Entrenó';
    const hora=new Date(sess[0].date).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit'});
    return _crepRow(c.id,c.name,`${esc(rutinas)}${sess.length>1?' · '+sess.length+' sesiones':''}`,`<span style="font-size:11px;color:var(--t3)">${esc(hora)}</span>`);
  }).join('');
}
// v757 · UNA sola función arma las barras de la retención: el Inicio (tarjeta bajo las 4 cifras) y el reporte «Sesiones semana»
// la usan las dos. Cuenta a TODOS los de DB.clients, el coach (`_self`) incluido: es la regla de siempre (lo pidió el PO).
// Sin asesorados devuelve null (no hay a quién medir) y cada sitio decide: el Inicio oculta la tarjeta, el reporte no pinta nada.
// v758 · Cada barra es un botón: al tocarla se marca y DEBAJO sale quién entrenó ese día (una fila por PERSONA, con su rutina y un ›
// que abre su ficha por `_crepGoDetail`: con el reporte de Sesiones abierto lo cierra primero (si no, la ficha se abría DEBAJO del reporte y
// el primer atrás la mostraba y el segundo volvía al Inicio); en el Inicio no hay reporte abierto y es `openDetail`, como Prioritarios). Barra y lista salen de UNA fuente (`retentionByDay`): la fila cuenta
// lo que dice el número. El día marcado vive aquí (`_retDia`), no en los datos: al cargar no hay ninguno.
let _retDia=null;   // v759: la FECHA (medianoche local, en ms) del día marcado, no su posición: la posición cambia al cruzar la medianoche
let _retPintado=null;   // v759: el día de calendario (medianoche local, ms) de la semana que está PINTADA; si el día cambia, la pantalla habla de otra semana
let _statKind=null;   // el reporte abierto (para repintarlo si el día cambia con él abierto)
const _RET_DIAS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
function _retEtq(o){
  return _RET_DIAS[o.dow]+' '+o.dia;
}
function _retTexto(o){
  return o.count===0?'nadie entrenó':o.count+(o.count===1?' entrenó':' entrenaron');
}
// v759 · La ÚNICA llamada a la fuente de la semana (`semanaEntreno`, que se construye sobre `retentionByDay`): el %, las barras, la lista de
// cada día, «Sesiones semana» del Inicio y todo el reporte de Sesiones salen de aquí. Mismos 7 días de calendario y misma gente (DB.clients).
function _semanaCoach(now){
  return semanaEntreno(DB.history,now,enEstaApp(DB.clients).map(c=>c.id));
}
// La ventana dicha como es («del mié 18 a hoy»): corta para que quepa a 360 px con letra grande.
function _semanaDesde(sem){
  return 'del '+sem.desde.label.toLowerCase()+' '+sem.desde.dia+' a hoy';
}
function _retencionBarras(now){
  const _aqui=enEstaApp(DB.clients).length;
  if(!_aqui)return null;
  const sem=_semanaCoach(now), ordered=sem.dias;
  const maxC=Math.max(...ordered.map(o=>o.count),1);
  const pct=Math.round(sem.personas.length/_aqui*100);
  _retPintado=localDayStart(now);
  const marcada=_retDia===null?-1:ordered.findIndex(o=>o.ms===_retDia);
  if(marcada<0)_retDia=null;   // el día marcado ya salió de la ventana: no se marca ninguno (ni el que ahora ocupa su lugar)
  // v758 · La caja NO lleva alto fijo: antes eran 60 px para una columna de ~82 (número + barra de hasta 52 + etiqueta + sus
  // separaciones), así que el número de la barra más alta se salía por arriba y se montaba sobre el encabezado de la tarjeta
  // (más aún con letra grande). Ahora cada columna es número + SU barra (hasta 52 px) + etiqueta, pegada al fondo, y la caja crece con la
  // columna más alta (la barra máxima MÁS su número): el número va siempre a 3 px de su barra, no flotando sobre un hueco fijo; las
  // columnas se estiran a la misma altura para que el área táctil de cada barra sea la misma (36 px o más).
  const barras=`<div style="display:flex;align-items:stretch">${
    ordered.map((o,i)=>{
      const h=Math.max(4,Math.round(o.count/maxC*52));
      const col=o.count===0?'var(--br2)':o.count<2?'var(--bll)':o.count<4?'var(--bl)':'var(--g)';
      const sel=i===marcada;
      return `<button type="button" class="ret-dia" data-ret="${i}" aria-pressed="${sel}" aria-label="${esc(_retEtq(o)+': '+_retTexto(o))}" onclick="retencionDia(${o.ms})" style="flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:3px;padding:3px;border:0;border-radius:8px;font:inherit;cursor:pointer;color:inherit;background:${sel?'var(--gl)':'transparent'}"><span style="font-size:9px;color:var(--t2)">${o.count||''}</span><span style="height:${h}px;width:100%;background:${col};border-radius:4px 4px 0 0"></span><span style="font-size:9px;color:${sel?'var(--gt)':'var(--t3)'};font-weight:${sel?700:400}">${o.label}</span></button>`;
    }).join('')
  }</div>`;
  let lista='';
  if(marcada<0){
    lista=`<div style="font-size:11px;color:var(--t3);text-align:center;margin-top:6px">Toca un día para ver quién entrenó</div>`;
  }else{
    const o=ordered[marcada];
    const filas=o.people.map(p=>{
      const c=DB.clients.find(x=>x.id===p.id)||{};
      const nombre=(typeof isSelfClient==='function'&&isSelfClient(c))?'Yo (tu entreno)':(c.name||'Sin nombre');
      const rut=p.routines.length?p.routines.join(' · '):'Entrenó';
      return `<button type="button" class="ret-fila" onclick="_crepGoDetail('${escJs(String(p.id))}')" style="display:flex;align-items:center;gap:8px;width:100%;min-height:44px;padding:8px 4px;border:0;border-top:1px solid var(--br);background:transparent;font:inherit;color:inherit;text-align:left;cursor:pointer"><span style="flex:1;min-width:0"><span style="display:block;font-size:13px;font-weight:600;color:var(--t1)">${esc(nombre)}</span><span style="display:block;font-size:12px;color:var(--t2)">${esc(rut)}</span></span><span aria-hidden="true" style="color:var(--t3);font-size:18px">›</span></button>`;
    }).join('');
    lista=`<div aria-live="polite" style="margin-top:8px"><div style="font-size:12px;font-weight:700;color:var(--t1);margin-bottom:2px">${o.count===0?'Nadie entrenó este día':esc(_retEtq(o))+' · '+o.count+(o.count===1?' entrenó':' entrenaron')}</div>${filas}</div>`;
  }
  return {pct,html:barras+lista,dias:ordered};
}
// Tocar una barra: marca ese día; tocar el mismo día otra vez, lo desmarca. Repinta las dos pantallas que usan la tarjeta.
// v759 · El día tocado se identifica por su FECHA (`ms`, la medianoche local que pintó la barra), no por su posición: si el día de calendario
// cambió desde que se pintó la pantalla (el Inicio quedó abierto al pasar la medianoche), la posición 0 ya es OTRO día y el toque marcaba
// el equivocado mientras las cifras de arriba seguían con la semana vieja. Una pantalla habla de UNA sola semana: si el día cambió, se repintan
// TODAS las cifras (Inicio y reporte abierto) con la fecha nueva y el día tocado solo se marca si todavía está dentro de la ventana.
function retencionDia(ms){
  const now=new Date();
  _retDia=(_retDia===ms)?null:ms;
  if(_retPintado!==null&&localDayStart(now)!==_retPintado){ _semanaRepintar(); return; }
  const r=_retencionBarras(now); if(!r)return;
  const b=document.getElementById('h-ret-bars'), rep=document.getElementById('ret-rep');
  if(b)b.innerHTML=r.html;
  if(rep)rep.innerHTML=r.html;
  // el foco vuelve a la barra tocada (el repintado la reemplazó): quien navega con teclado no se pierde
  const i=r.dias.findIndex(o=>o.ms===ms);
  const donde=(rep&&rep.querySelector&&rep.contains&&rep.contains(document.activeElement))?rep:b;
  const f=i>=0&&donde&&donde.querySelector&&donde.querySelector('[data-ret="'+i+'"]'); if(f&&f.focus)f.focus();
}
// v759 · Repinta TODAS las cifras de la semana (Inicio y, si está abierto, el reporte de Sesiones) con la fecha de ahora, sin perder el scroll del reporte.
function _semanaRepintar(){
  renderHome();
  const room=document.getElementById('coach-stat-room'), body=document.getElementById('coach-stat-body');
  if(_statKind==='sesiones'&&room&&room.classList.contains('on')&&body){ const y=body.scrollTop; openCoachStat('sesiones'); body.scrollTop=y; }
}
// v759 · Quien deja el Inicio abierto toda la noche y vuelve a la app en la mañana: «hoy», las barras y las cifras estaban pintadas con el día de ayer.
// Al volver a primer plano, si el día de calendario cambió desde el último pintado, se repinta (solo el coach, solo si ya había pintado la semana).
function _semanaAlVolver(){
  if(document.visibilityState!=='visible'||_retPintado===null)return;
  if(typeof CUR==='undefined'||CUR.loggedAs!=='coach')return;
  if(localDayStart(new Date())!==_retPintado)_semanaRepintar();
}
document.addEventListener('visibilitychange',_semanaAlVolver);
function _retencionHTML(now){
  const r=_retencionBarras(now);
  if(!r)return '';
  return `<div class="sroom-sec" style="margin-top:14px">Retención semanal · ${r.pct}% entrenaron esta semana</div><div id="ret-rep" style="padding:4px 2px 12px">${r.html}</div>`;
}
function closeCoachStat(){ _statKind=null; const r=document.getElementById('coach-stat-room'); if(r)r.classList.remove('on'); _syncRoomBodyClass(); }
function openCoachStat(kind){
  const room=document.getElementById('coach-stat-room'), body=document.getElementById('coach-stat-body'), titleEl=document.getElementById('coach-stat-title');
  if(!room||!body)return;
  _statKind=kind;
  const now=new Date(), y=now.getFullYear(), mo=now.getMonth();
  const stat=(ic,l,v,c)=>`<div class="sroom-stat" style="--sc:${c}"><div class="sroom-stat-ic">${ic}</div><div class="sroom-stat-v">${esc(String(v))}</div><div class="sroom-stat-l">${esc(l)}</div></div>`;
  const empty=(ic,txt)=>`<div class="crep-empty"><div class="crep-empty-ic">${ic}</div>${txt}</div>`;
  let title='Reporte', html='';

  if(kind==='ingresos'){
    const mesName=now.toLocaleDateString('es-ES',{month:'long',year:'numeric'});
    const cap=mesName.charAt(0).toUpperCase()+mesName.slice(1);
    title='Mensualidades de '+cap;   // v756 (c): solo planes; los suplementos están en Tienda → Ventas
    const rows=[]; let total=0, nPagos=0;
    DB.clients.filter(clientIsBillable).forEach(c=>{
      const pm=(c.payments||[]).filter(p=>{const d=new Date(p.date);return d.getFullYear()===y&&d.getMonth()===mo;});
      if(!pm.length)return;
      const sub=pm.reduce((t,p)=>t+(parseFloat(p.amount)||0),0);
      total+=sub; nPagos+=pm.length; rows.push({c,sub,pm});
    });
    rows.sort((a,b)=>b.sub-a.sub);
    html=_crepHero('💰','#10b981','$'+total.toLocaleString('es-CO'),`Mensualidades · ${nPagos} ${nPagos===1?'pago':'pagos'} · ${rows.length} ${rows.length===1?'asesorado':'asesorados'}`);
    if(rows.length){
      const prom=Math.round(total/rows.length);
      html+=`<div class="sroom-stats">${stat('💵','Total','$'+total.toLocaleString('es-CO'),'#10b981')}${stat('👥','Pagaron',rows.length,'#3a86c8')}${stat('📊','Promedio','$'+prom.toLocaleString('es-CO'),'#9b6dd6')}</div>`;
      html+=`<div class="sroom-sec" style="margin-top:14px">Mensualidades · de dónde salen</div>`;
      html+=rows.map(({c,sub,pm})=>{
        const fechas=pm.map(p=>new Date(p.date).toLocaleDateString('es-CO',{day:'numeric',month:'long'})).join(', ');
        const nota=pm.map(p=>p.note).filter(Boolean)[0]||'';
        const meta=`${pm.length>1?pm.length+' pagos: ':''}${fechas}${nota?' · '+esc(nota):''}`;
        return _crepRow(c.id,c.name,meta,`<span class="crep-amt" style="color:var(--gt)">$${sub.toLocaleString('es-CO')}</span>`);
      }).join('');
    } else html+=empty('🧾',`Aún no hay pagos registrados en ${esc(cap)}.<br>Regístralos desde la ficha de cada asesorado.`);
    // v756 (c) · La nota del dibujo aprobado: de los suplementos no se habla aquí, se ven en la Tienda.
    html+=`<div class="sroom-cmp flat" style="margin:12px 0"><span>Aquí ya no aparecen los suplementos. Esos se ven en Tienda → Ventas.</span></div>`;
  }

  else if(kind==='activos'){
    title='Asesorados activos';
    const act=DB.clients.filter(clientIsChargeable).map(c=>({c,st:MS.getStatus(c)})).filter(x=>x.st==='active'||x.st==='expiring');
    act.sort((a,b)=>{ if(a.st!==b.st)return a.st==='expiring'?-1:1; return _dueMs(a.c)-_dueMs(b.c); });
    const nAl=act.filter(x=>x.st==='active').length, nPv=act.filter(x=>x.st==='expiring').length;
    html=_crepHero('🟢','#3a86c8',String(act.length),`${act.length===1?'asesorado':'asesorados'} al día o por vencer`);
    if(act.length){
      html+=`<div class="sroom-stats">${stat('✅','Al día',nAl,'#10b981')}${stat('⏳','Por vencer',nPv,'#e0a72e')}</div>`;
      html+=`<div class="sroom-sec">Tus asesorados vigentes</div>`;
      html+=act.map(({c,st})=>{
        const b=MS.badge(st), d=_dueMs(c);
        const dueStr=isFinite(d)?new Date(d).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'}):'—';
        return _crepRow(c.id,c.name,`Vence: ${dueStr} · ${esc(c.level||'—')}`,`<span class="crep-badge" style="background:${b.bg};color:${b.color}">${esc(b.label)}</span>`);
      }).join('');
    } else html+=empty('🟢','No hay asesorados activos ahora mismo.');
  }

  else if(kind==='sesiones'){
    title='Sesiones de la semana';
    // v759 · todo sale de LA semana (`_semanaCoach`): los mismos 7 días de calendario y la misma gente que el % y las barras del Inicio.
    const sem=_semanaCoach(now), totalSess=sem.total, nEnt=sem.personas.length;
    html=_crepHero('🏋️','#e0772e',String(totalSess),`${_semanaDesde(sem)} · ${nEnt} ${nEnt===1?'asesorado':'asesorados'}`);
    if(nEnt){
      const prom=(totalSess/nEnt).toFixed(1).replace('.0','');
      html+=`<div class="sroom-stats">${stat('🔥','Sesiones',totalSess,'#e0772e')}${stat('👥','Entrenaron',nEnt,'#3a86c8')}${stat('📊','Promedio',prom,'#9b6dd6')}</div>`;
      html+=_entrenaronHoyHTML(now);
      html+=`<div class="sroom-sec">Quién entrenó</div>`;
      html+=sem.personas.map(p=>{
        const c=DB.clients.find(x=>x.id===p.id)||{};
        const rutinas=p.routines.join(', ')||'Entrenó';
        const lastStr=new Date(p.ultima).toLocaleDateString('es-CO',{weekday:'short',day:'numeric',month:'long'});
        return _crepRow(c.id,c.name,`${esc(rutinas)} · última: ${lastStr}`,`<span class="crep-amt" style="color:var(--ort)">${p.sesiones}</span><span style="font-size:10px;color:var(--t3)">ses.</span>`);
      }).join('');
    } else html+=empty('🏋️','Nadie ha entrenado esta semana todavía.');
    html+=_retencionHTML(now);
  }

  else if(kind==='sinentrenar'){
    title='Sin entrenar (4+ días)';
    const dorm=enEstaApp(DB.clients).filter(c=>{const st=MS.getStatus(c);if(st==='inactive'||st==='overdue'||st==='suspended')return false;return daysSinceLastSession((DB.history&&DB.history[c.id])||[],now)>=4;})
      .map(c=>({c,dd:daysSinceLastSession((DB.history&&DB.history[c.id])||[],now)}))
      .sort((a,b)=>b.dd-a.dd);
    // 🔴 v520 · SE SEPARA A QUIEN PUEDES ESCRIBIRLE DE QUIEN NO. La lista decía quién está frío
    // ⚖️ DECISIÓN DEL PO (22-ago), y por eso la nota NO empuja a recuperarlos: *«esos usuarios que
    // no continuaron está bien dejarlos así… AVI está por encima de estar rogando a gente para que
    // la utilice, prefiero venderla a nuevos usuarios que sí la aprecien»*. Medido y le da la razón:
    // **11 de los 12 inalcanzables NUNCA pagaron** (los tres que pagaron suman $130.000 y solo uno
    // conserva membresía vigente), contra $2.176.000 de los 9 que entrenan esta semana. Esta sección
    // existe para que SEPA A QUIÉN NO DEDICARLE TIEMPO, no para mandarlo a perseguir.
    // pero no si hay CÓMO avisarle, y son dos tareas distintas: a unos les escribes hoy, a los
    // otros primero hay que conseguirles el número. Medido el 22-ago sobre las 22 fichas reales:
    // 12 sin ninguna vía, y los 12 llevaban de 15 a 59 días sin entrenar o no habían empezado.
    // v580: la definición vive UNA sola vez (`_coachPuedeEscribir`), compartida con el banner
    // de adherencia del Inicio, que desde v580 hace la misma separación.
    const conVia=dorm.filter(({c})=>_coachPuedeEscribir(c)), sinVia=dorm.filter(({c})=>!_coachPuedeEscribir(c));
    // v592 · el botón de empujar se MUDÓ aquí desde el Inicio (que era donde estorbaba). Solo en
    // la sección de los alcanzables: el candado de v580 es que no se ofrece «Empujar» a quien no
    // se puede escribir, y ese candado viaja con el botón, no con la pantalla.
    const _fila=({c,dd},conBoton)=>{
      const estado=!isFinite(dd)?'Sin registro de entrenos':dd===1?'última vez: ayer':`última vez: hace ${dd} días`;
      const col=(!isFinite(dd)||dd>=7)?'var(--rd)':'var(--or)';
      const btn=conBoton?`<button class="btn bo bsm" style="font-size:11px;padding:3px 8px;flex-shrink:0" onclick="event.stopPropagation();whatsappNudge('${escJs(c.id)}')">Empujar 💪</button>`:'';
      const right=`${btn}<span class="crep-amt" style="color:${col}">${isFinite(dd)?dd:'∞'}</span><span style="font-size:10px;color:var(--t3)">días</span>`;
      return _crepRow(c.id,c.name,`${esc(String(c.days||3))}x/sem · ${estado}`,right);
    };
    const _sub=sinVia.length?`${dorm.length===1?'asesorado':'asesorados'} con membresía activa · ${sinVia.length} sin forma de avisar`
                            :`${dorm.length===1?'asesorado':'asesorados'} con membresía activa`;
    html=_crepHero('😴','#e5484d',String(dorm.length),_sub);
    if(dorm.length){
      if(conVia.length){
        html+=`<div class="sroom-sec">Necesitan un empujón 💪</div>`;
        html+=conVia.map(x=>_fila(x,true)).join('');
      }
      if(sinVia.length){
        html+=`<div class="sroom-sec">No tienes cómo avisarles 🔕</div>`;
        html+=`<div class="crep-note">Sin su celular guardado no hay WhatsApp, y las notificaciones solo llegan si ellos las activaron. Aquí la app no puede hacer nada — no gastes tu tiempo en esta lista. Si alguno te interesa, agrégale el número desde su ficha.</div>`;
        html+=sinVia.map(x=>_fila(x,false)).join('');
      }
    } else html+=empty('💪','¡Todos tus asesorados activos entrenaron hace poco!');
  }

  titleEl.textContent=title;
  body.innerHTML=html+'<div style="height:30px"></div>';
  body.scrollTop=0; _roomFront(room); _syncRoomBodyClass();
}

// ── LA BIENVENIDA SE APARTA MIENTRAS ALGUIEN LLENA UN FORMULARIO (v571) ─────────────
// 🔴 EL DEFECTO: al tocar «Crear cuenta» o «Iniciar sesión» solo se escondía `#cin-cta`. El bloque
//    «Instala la app» vive ENTRE los botones y las dos tarjetas de formulario, así que seguía
//    puesto DURANTE TODO EL REGISTRO. Lo reportó el PO registrando a dos asesorados en persona
//    — *«super incómodo y tedioso»*.
// ⏮️ v578 · la tira de tarjetas de resultados (v523) que compartía este apartado YA NO EXISTE
//    aquí: el PO la mandó a la web (ver el comentario del `#cin-showcase` retirado en index.html).
//    Queda `install-hint`, que es lo que sigue estorbando al formulario si nadie lo aparta.
// 🔒 Con CLASE propia y no con `style.display`: `#install-hint` ya lo apaga el flujo de
//    instalación (app-6), y dos mecanismos peleando la misma propiedad se tapan (v505). Quitar la
//    clase devuelve el mando a app-6 en vez de encender algo que él había apagado.
const CIN_WELCOME_EXTRAS = ['install-hint','inapp-hint'];
function cinFormMode(on){
  CIN_WELCOME_EXTRAS.forEach(id=>{
    const el=document.getElementById(id);
    if(el)el.classList.toggle('cin-hide-onform', !!on);
  });
  // v743 · con un formulario abierto la marca se va (PO, 10-nov: «la sola marca ocupa casi la mitad de la pantalla»,
  // «no veo la necesidad de mostrar la marca en esa pantalla»). La portada sin formulario no cambia.
  const w=document.querySelector('.cin-wrap'); if(w)w.classList.toggle('cin-form-on', !!on);
}
