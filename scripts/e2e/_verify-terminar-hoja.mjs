// _verify-terminar-hoja.mjs — LA HOJA «¿TERMINAS POR HOY?» REEMPLAZA LAS DOS VENTANAS DEL NAVEGADOR (v819).
//
// Antes, «Finalizar entrenamiento» con series pendientes abría un `confirm()` del navegador («Llevas 19 de 23
// series…») y, si la persona había cambiado un ejercicio, OTRO («Cambiaste tu rutina hoy…»). Al 100% el segundo
// salía al tocar «Continuar». Ahora es una hoja de AVI: la parte de terminar solo si faltan series, y la del
// cambio («Solo hoy» marcado / «Siempre») solo si hubo cambio. Esto recorre, en el guiado real:
//   T1 faltan series + cambio + «Siempre» + «Guardar y terminar» → se guarda, se celebra y el plan cambia
//   T2 faltan series, sin cambio, «Seguir entrenando» → no se guarda nada y la serie sigue marcada
//   T3 faltan series + tocar fuera / botón atrás → igual que «Seguir entrenando»
//   T4 al 100% con cambio, «Continuar» → hoja del cambio; cerrarla sin elegir = «Solo hoy» y la subida de nivel
//      sale DESPUÉS de la respuesta, no encima de la hoja
//   T5 al 100% con cambio + «Siempre» + «Listo» → el plan cambia
//   T6 sin ninguna serie → aviso, sin hoja
//   T7 (v826) terminar temprano y salir del cierre → «Hoy» dice «¡Ya entrenaste hoy!», no el entreno a medias;
//      también cuando la celebración no sale (ya se celebró hoy) y solo queda el aviso «Entrenamiento guardado».
//      CONTROLES: «Seguir entrenando» (T2d) y el 100 % (T4i) NO repintan: la marca es solo de terminar temprano.
// y en TODOS cuenta las ventanas nativas del navegador (`Page.javascriptDialogOpening`): tienen que ser 0.
// CONTROL: el T1 exige que la hoja SÍ se abra y que el plan SÍ cambie; correr esto contra v818 (con los
// `confirm()`) tiene que salir en rojo (se hizo al programarlo: ver la bitácora de v819).
//
// Sin login ni red: monta la app local (la nube está sellada en localhost, v298) con una asesorada INVENTADA.
//   node scripts/e2e/_verify-terminar-hoja.mjs [--fotos]   · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8886, DBG = 9442;
const FOTOS = process.argv.includes('--fotos');
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-terminar-hoja';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/terminar-' + Date.now(), '--no-first-run',
  '--window-size=390,844', `http://localhost:${PORT}/`]);
async function fp() { for (let i = 0; i < 120; i++) { try { const t = await (await fetch(`http://localhost:${DBG}/json/list`)).json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('no page'); }
const page = await fp(); const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map(); const jsErrors = []; const dialogos = [];
const send = (m, p = {}) => new Promise(res => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.on('message', d => {
  const m = JSON.parse(d);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') jsErrors.push((m.params?.exceptionDetails?.exception?.description || 'exception').split('\n')[0]);
  // Una ventana nativa congela la página: se anota y se acepta para que la prueba siga y pueda contarla.
  if (m.method === 'Page.javascriptDialogOpening') { dialogos.push(m.params.type + ': ' + String(m.params.message).slice(0, 70)); send('Page.handleJavaScriptDialog', { accept: true }); }
});
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.value; };
await new Promise(r => ws.on('open', r)); await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setScrollbarsHidden', { hidden: true });
for (let i = 0; i < 90; i++) { if (await ev(`typeof renderClientToday==='function' && typeof gmRender==='function' && !!window._aviUpdateBusy`)) break; await sleep(500); }
await sleep(1500);

const results = [];
const check = (n, c, x = '') => { results.push((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
const CID = 'qa-terminar';
const VIEJO = 'Curl Femoral Tumbado en Máquina', NUEVO = 'Aducción de Cadera en Máquina';

// Pierna de 3 ejercicios: hip thrust 3 × 12, curl femoral 3 × 15 y abducción 2 × 15 = 8 series.
const MONTAR = tema => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'));
  const wf=document.getElementById('workout-finish'); if(wf) wf.classList.remove('on'); document.body.style.overflow='';
  document.body.classList.toggle('dark', ${tema === 'oscuro'});
  document.documentElement.setAttribute('data-theme','${tema === 'oscuro' ? 'dark' : 'light'}');
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'${CID}',name:'Prueba Terminar',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:65,height:160,age:30,
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rt1',name:'Pierna',day:days[new Date().getDay()],restSec:90,reviewed:true,note:'',exercises:[cat('e42',3,12),cat('e15',3,15),cat('e45',2,15)]}],habits:{water:{},steps:{}}};
  DB.clients=[client]; DB.history={'${CID}':[]};
  DB.prs={}; DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null;
  CUR.todayWorking=null; CUR.todayDirty=false;
  try{ _wfShownFor=null; }catch(e){}
  try{ _wfHoyRepintar=false; }catch(e){}
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood_|^wshow_|^work_|^barra_|^lastre_/.test(k)).forEach(k=>localStorage.removeItem(k));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  if(typeof hideClientWelcome==='function')hideClientWelcome();
  if(typeof expandTodayWorkout==='function')expandTodayWorkout();
  return {ok:true,gm:!!document.getElementById('gm-chk-0-0')};
}catch(e){return {ok:false,err:e.message};}})()`;

// Como una persona: escribe las reps si faltan (v814) y toca el chulo de esa serie.
const MARCA = (ei, si) => ev(`(()=>{const i=document.querySelector('#gm-set-${ei}-${si} .gm-sinput[data-field="reps"]');
  if(i&&!i.readOnly&&!i.value){i.value='10';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));}
  const k=document.querySelector('#gm-set-${ei}-${si} .gm-sinput[data-field="kg"]');
  if(k&&!k.readOnly&&!k.value){k.value='20';k.dispatchEvent(new Event('input',{bubbles:true}));k.dispatchEvent(new Event('change',{bubbles:true}));}
  const b=document.getElementById('gm-chk-${ei}-${si}');if(b)b.click();if(GM.restTimer)gmSkipRest();return !!b;})()`);
// v822 · un cambio de EJERCICIO ya se responde en el momento («Solo hoy | Siempre» en el selector; lo prueba
// _verify-cambiar-momento). Lo que sigue preguntándose al terminar es el ORDEN: el curl femoral pasa al final.
const CAMBIAR = `(()=>{gmMoveEx(1,1);return (_todayWork()||{exercises:[]}).exercises.map(e=>e.id).join(',');})()`;
const FINALIZAR = `(()=>{const b=document.querySelector('#gm-session-actions button[onclick="gmFinishEarly()"]');if(!b)return false;b.click();return true;})()`;
const HOJA = `JSON.stringify((()=>{const m=document.getElementById('m-terminar');const v=id=>{const e=document.getElementById(id);return e?{tx:e.textContent.trim(),vis:!!(e.offsetParent||e.getClientRects().length)}:null;};
  return {existe:!!m,on:!!(m&&m.classList.contains('on')),t:v('te-t'),s:v('te-s'),caja:v('te-cambio'),cambio:v('te-cambio-tx'),ok:v('te-ok'),no:v('te-no'),
    solo:(document.getElementById('te-solo')||{}).getAttribute?.('aria-checked'),siempre:(document.getElementById('te-siempre')||{}).getAttribute?.('aria-checked')};})())`;
// v826 · qué muestra «Hoy»: la tarjeta de «ya entrenaste» o el guiado embebido con sus series.
const HOY = `JSON.stringify((()=>{const b=document.getElementById('cn-today-body');const t=(b&&b.innerText||'');
  return {ya:/Ya entrenaste hoy/.test(t),guiado:!!(b&&b.querySelector('#gm-body')),completar:/Completar serie/.test((document.getElementById('cn-today')||{}).innerText||'')};})())`;
const ESTADO = `JSON.stringify((()=>{const c=DB.clients.find(x=>x.id==='${CID}');const h=(DB.history['${CID}']||[]).filter(x=>x.routineId==='rt1');
  return {wf:document.getElementById('workout-finish').classList.contains('on'),cerradas:h.filter(x=>x.finishedAt).length,plan:c.routines[0].exercises.map(e=>e.id).join(','),
    work:localStorage.getItem('work_rt1')!==null,dirty:!!CUR.todayDirty,d00:isDone('rt1',0,0)};})())`;
const fondo = () => ev(`(()=>{const m=document.getElementById('m-terminar');if(!m||!m.classList.contains('on'))return false;m.click();return !m.classList.contains('on');})()`);
const foto = async nombre => { if (!FOTOS) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.data, 'base64')); };

try {
  // ── T1: faltan series + cambio + «Siempre» ──
  let m = await ev(MONTAR('claro'));
  check('T0 montaje: el guiado se pintó con la persona inventada', m?.ok && m?.gm, JSON.stringify(m));
  const cambio = await ev(CAMBIAR); await sleep(500);
  check('T1a el cambio de hoy quedó (el curl femoral pasó al final)', cambio === 'e42,e45,e15', cambio);
  await MARCA(0, 0); await sleep(400);
  const d0 = dialogos.length;
  await ev(FINALIZAR); await sleep(700);
  let h = JSON.parse(await ev(HOJA));
  check('T1b «Finalizar» con series pendientes ABRE la hoja de AVI', h.existe && h.on, JSON.stringify({ existe: h.existe, on: h.on }));
  check('T1c ninguna ventana del navegador', dialogos.length === d0, dialogos.slice(d0).join(' | '));
  check('T1d título «¿Terminas por hoy?»', h.t?.tx === '¿Terminas por hoy?', h.t?.tx);
  check('T1e dice cuántas lleva: «Llevas 1 de 8 series. Lo que hiciste queda guardado.»', h.s?.tx === 'Llevas 1 de 8 series. Lo que hiciste queda guardado.', h.s?.tx);
  check('T1f nombra el cambio', h.caja?.vis && h.cambio?.tx === 'Hoy cambiaste el orden de los ejercicios. ¿Y la próxima vez?', h.cambio?.tx);
  check('T1g «Solo hoy» viene marcado', h.solo === 'true' && h.siempre === 'false', h.solo + '/' + h.siempre);
  check('T1h botones «Guardar y terminar» y «Seguir entrenando»', h.ok?.tx === 'Guardar y terminar' && h.no?.tx === 'Seguir entrenando' && h.no?.vis, h.ok?.tx + ' / ' + h.no?.tx);
  await foto('t1-hoja-claro');
  await ev(`document.getElementById('te-siempre').click()`); await sleep(200);
  h = JSON.parse(await ev(HOJA));
  check('T1i tocar «Siempre» lo marca y desmarca «Solo hoy»', h.siempre === 'true' && h.solo === 'false', h.solo + '/' + h.siempre);
  await ev(`document.getElementById('te-ok').click()`); await sleep(1400);
  let s = JSON.parse(await ev(ESTADO)); h = JSON.parse(await ev(HOJA));
  check('T1j «Guardar y terminar» cierra la hoja y abre la celebración', !h.on && s.wf, JSON.stringify({ hoja: h.on, wf: s.wf }));
  check('T1k la sesión queda cerrada (finishedAt)', s.cerradas === 1, String(s.cerradas));
  check('T1l «Siempre» cambió el plan guardado', s.plan === 'e42,e45,e15', s.plan);
  check('T1m el cambio de hoy se limpió (no se hereda mañana)', !s.work && !s.dirty, JSON.stringify({ work: s.work, dirty: s.dirty }));
  await ev(`closeWorkoutFinish()`); await sleep(600);
  h = JSON.parse(await ev(HOJA));
  check('T1n «Continuar» ya no vuelve a preguntar por el cambio', !h.on, String(h.on));
  let hoy = JSON.parse(await ev(HOY));
  check('T7a (v826) tras terminar temprano y «Continuar», «Hoy» dice «¡Ya entrenaste hoy!» y no el entreno a medias', hoy.ya && !hoy.guiado && !hoy.completar, JSON.stringify(hoy));

  // ── T2: faltan series, sin cambio, «Seguir entrenando» ──
  m = await ev(MONTAR('claro'));
  await MARCA(0, 0); await sleep(400);
  await ev(FINALIZAR); await sleep(700);
  h = JSON.parse(await ev(HOJA));
  check('T2a sin cambio la hoja no muestra la parte del cambio', h.on && !h.caja?.vis, JSON.stringify({ on: h.on, caja: h.caja?.vis }));
  await ev(`document.getElementById('te-no').click()`); await sleep(900);
  s = JSON.parse(await ev(ESTADO)); h = JSON.parse(await ev(HOJA));
  check('T2b «Seguir entrenando» cierra la hoja sin guardar ni celebrar', !h.on && !s.wf && s.cerradas === 0, JSON.stringify({ hoja: h.on, wf: s.wf, cerradas: s.cerradas }));
  check('T2c la serie marcada sigue marcada', s.d00 === true, String(s.d00));
  hoy = JSON.parse(await ev(HOY));
  check('T2d CONTROL «Seguir entrenando» deja el entreno en «Hoy» (no se repinta)', !hoy.ya && hoy.guiado, JSON.stringify(hoy));

  // ── T3: tocar fuera y el botón atrás = seguir entrenando ──
  await ev(FINALIZAR); await sleep(700);
  const cerroFuera = await fondo(); await sleep(600);
  s = JSON.parse(await ev(ESTADO));
  check('T3a tocar fuera cierra la hoja y no guarda nada', cerroFuera && !s.wf && s.cerradas === 0, JSON.stringify({ cerro: cerroFuera, wf: s.wf, cerradas: s.cerradas }));
  await ev(FINALIZAR); await sleep(700);
  await ev(`_aviHandleBack()`); await sleep(600);
  s = JSON.parse(await ev(ESTADO)); h = JSON.parse(await ev(HOJA));
  check('T3b el botón atrás cierra la hoja y no guarda nada', !h.on && !s.wf && s.cerradas === 0, JSON.stringify({ hoja: h.on, wf: s.wf, cerradas: s.cerradas }));

  // ── T4: al 100% con cambio; cerrar la hoja sin elegir = «Solo hoy» (v824: el nivel ya no es otra pantalla detrás) ──
  m = await ev(MONTAR('claro'));
  await ev(CAMBIAR); await sleep(500);
  for (const [ei, n] of [[0, 3], [1, 2], [2, 3]]) for (let si = 0; si < n; si++) { await MARCA(ei, si); await sleep(300); }
  await sleep(1200);
  s = JSON.parse(await ev(ESTADO));
  check('T4a al 100% sale la celebración sola', s.wf, JSON.stringify({ wf: s.wf }));
  const d4 = dialogos.length;
  await ev(`document.querySelector('#workout-finish [onclick="closeWorkoutFinish()"]').click()`); await sleep(700);
  h = JSON.parse(await ev(HOJA));
  check('T4b «Continuar» abre la hoja del cambio (no una ventana del navegador)', h.on && dialogos.length === d4, JSON.stringify({ on: h.on, dialogos: dialogos.slice(d4) }));
  check('T4c es SOLO la parte del cambio: «¿Y la próxima vez?» + «Listo», sin «Seguir entrenando»', h.t?.tx === '¿Y la próxima vez?' && h.ok?.tx === 'Listo' && !h.no?.vis && !h.s?.vis, JSON.stringify({ t: h.t?.tx, ok: h.ok?.tx, no: h.no?.vis, s: h.s?.vis }));
  check('T4d el texto nombra el cambio sin repetir la pregunta', h.cambio?.tx === 'Hoy cambiaste el orden de los ejercicios.', h.cambio?.tx);
  await foto('t4-cambio-claro');
  await fondo(); await sleep(700);
  s = JSON.parse(await ev(ESTADO));
  check('T4f cerrar sin elegir = «Solo hoy»: el plan NO cambia', s.plan === 'e42,e15,e45', s.plan);
  check('T4g y el cambio de hoy se limpia igual', !s.work && !s.dirty, JSON.stringify({ work: s.work, dirty: s.dirty }));
  check('T4h después de responder no sale otra pantalla (el nivel es una línea del cierre desde v824)', (await ev(`!document.getElementById('level-up')&&!document.querySelector('.mdbg.on')`)) === true);
  hoy = JSON.parse(await ev(HOY));
  check('T4i CONTROL al 100 % «Hoy» no se repinta (la marca es solo de terminar temprano)', !hoy.ya && hoy.guiado, JSON.stringify(hoy));

  // ── T5: al 100% con cambio + «Siempre» + «Listo» ──
  m = await ev(MONTAR('claro'));
  await ev(CAMBIAR); await sleep(500);
  for (const [ei, n] of [[0, 3], [1, 2], [2, 3]]) for (let si = 0; si < n; si++) { await MARCA(ei, si); await sleep(300); }
  await sleep(1200);
  await ev(`closeWorkoutFinish()`); await sleep(700);
  await ev(`document.getElementById('te-siempre').click()`); await sleep(200);
  await ev(`document.getElementById('te-ok').click()`); await sleep(700);
  s = JSON.parse(await ev(ESTADO)); h = JSON.parse(await ev(HOJA));
  check('T5 «Siempre» + «Listo» cambia el plan y cierra la hoja', !h.on && s.plan === 'e42,e45,e15' && !s.work, JSON.stringify({ hoja: h.on, plan: s.plan, work: s.work }));

  // ── T6: sin ninguna serie no hay hoja ──
  m = await ev(MONTAR('claro'));
  await ev(FINALIZAR); await sleep(700);
  s = JSON.parse(await ev(ESTADO)); h = JSON.parse(await ev(HOJA));
  check('T6 sin ninguna serie: ni hoja ni celebración ni sesión guardada', !h.on && !s.wf && s.cerradas === 0, JSON.stringify({ hoja: h.on, wf: s.wf, cerradas: s.cerradas }));

  // ── T7b: terminar temprano cuando hoy YA se celebró esta rutina: sin celebración, solo el aviso ──
  m = await ev(MONTAR('claro'));
  await ev(`_wfShownFor='rt1|'+new Date().toDateString()`);
  await MARCA(0, 0); await sleep(400);
  await ev(FINALIZAR); await sleep(700);
  await ev(`document.getElementById('te-ok').click()`); await sleep(1400);
  s = JSON.parse(await ev(ESTADO)); hoy = JSON.parse(await ev(HOY));
  check('T7b sin celebración (ya salió hoy): se guarda y «Hoy» igual dice «¡Ya entrenaste hoy!»', !s.wf && s.cerradas === 1 && hoy.ya && !hoy.guiado, JSON.stringify({ wf: s.wf, cerradas: s.cerradas, hoy }));

  // ── Fotos en oscuro (solo con --fotos) ──
  if (FOTOS) {
    await ev(MONTAR('oscuro')); await ev(CAMBIAR); await sleep(500); await MARCA(0, 0); await sleep(400);
    await ev(FINALIZAR); await sleep(800); await foto('t1-hoja-oscuro');
    await ev(`document.getElementById('te-no').click()`); await sleep(400);
    await ev(`document.documentElement.setAttribute('data-fs','xl')`); await ev(FINALIZAR); await sleep(800); await foto('t1-hoja-oscuro-xl');
    await ev(`document.getElementById('te-no').click()`); await ev(`document.documentElement.removeAttribute('data-fs')`);
  }

  check('TODAS: cero ventanas del navegador en todo el recorrido', dialogos.length === 0, dialogos.join(' | '));
} catch (e) { results.push('❌ FATAL ' + e.message); }

check('cero jsErrors', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));
console.log(results.join('\n'));
const malas = results.filter(r => r.startsWith('❌')).length;
console.log(`\n${results.length - malas}/${results.length} ${malas ? '🔴' : 'TODO OK'}` + (FOTOS ? `  · fotos en ${OUT}` : ''));
try { ws.close(); } catch {} chrome.kill(); srv.kill();
process.exit(malas ? 1 : 0);
