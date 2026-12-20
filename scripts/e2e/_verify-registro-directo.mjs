// _verify-registro-directo.mjs — REGISTRO DIRECTO AL PRIMER ENTRENO (v827, tanda 4 de la auditoría de experiencia).
//
// Quien se registraba sola veía, entre «Ver mi plan» y «Hoy», el asistente de peso, medidas y foto y las 3 láminas de
// «Cómo funciona». Ahora va directo a «Hoy»; lo de las láminas lo dice la pista del primer ejercicio y el peso y la foto
// se piden al cerrar su primer entreno, con la fila «Guarda cómo empiezas». Esto recorre, en la app real:
//   E1 se registró sola, primera vez en este teléfono → NADA encima de «Hoy» (ni asistente, ni láminas, ni letra, ni
//      saludo) y la intro queda como vista
//   E2 la misma persona abre otra vez → vuelve el saludo (lo de la primera vez no se repite para siempre)
//   E3 CONTROL: a quien crea el coach le sale el asistente, y al saltarlo, las láminas (como siempre)
//   P1 la pista del primer ejercicio: «Son 3 series de …» con el MISMO texto de la tarjeta, antes de la tarjeta
//   C1 cierre del primer entreno → la fila «Guarda cómo empiezas»
//   C2 tocarla abre el peso ENCIMA del cierre («Paso 1 de 2»)
//   C3 guardar el peso → la foto («Paso 2 de 2») → saltarla → vuelve al cierre y la fila dice «Ya guardaste…»; no
//      salen las láminas
//   C4 saltar todo → la fila sigue pidiendo (no guardó nada)
//   C5 el atrás del teléfono cierra el asistente y deja el cierre
//   C6 CONTROL: el segundo entreno no trae la fila · C7 CONTROL: con un peso ya guardado tampoco
//   C8 lo que ya guardó se cuenta de DB aunque el teléfono no tenga `ax_bw` (con cuenta, `sv` no lo escribe)
// y cuenta las ventanas nativas del navegador: tienen que ser 0.
//
// Sin login ni red: monta la app local (la nube está sellada en localhost, v298) con personas INVENTADAS.
//   node scripts/e2e/_verify-registro-directo.mjs [--fotos]   · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8887, DBG = 9443;
const FOTOS = process.argv.includes('--fotos');
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-registro-directo';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/regdir-' + Date.now(), '--no-first-run',
  '--window-size=390,844', `http://localhost:${PORT}/`]);
async function fp() { for (let i = 0; i < 120; i++) { try { const t = await (await fetch(`http://localhost:${DBG}/json/list`)).json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('sin página'); }
const page = await fp(); const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map(); const jsErrors = []; const dialogos = [];
const send = (m, p = {}) => new Promise(res => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.on('message', d => {
  const m = JSON.parse(d);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') jsErrors.push((m.params?.exceptionDetails?.exception?.description || 'exception').split('\n')[0]);
  if (m.method === 'Page.javascriptDialogOpening') { dialogos.push(m.params.type + ': ' + String(m.params.message).slice(0, 70)); send('Page.handleJavaScriptDialog', { accept: true }); }
});
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.value; };
await new Promise(r => ws.on('open', r)); await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setScrollbarsHidden', { hidden: true });
for (let i = 0; i < 90; i++) { if (await ev(`typeof initClientView==='function' && typeof gmRender==='function' && !!window._aviUpdateBusy`)) break; await sleep(500); }
await sleep(1500);

const results = [];
const check = (n, c, x = '') => { results.push((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
const CID = 'qa-registro';

// o.libre: se registró sola · o.previa: ya tiene un entreno de antes · o.peso: ya guardó un peso · o.entrar: abre la app
// con initClientView (la puerta real, con su decisión de qué sale encima de «Hoy») en vez de solo pintar «Hoy».
const MONTAR = o => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'));
  const wf=document.getElementById('workout-finish'); if(wf) wf.classList.remove('on'); document.body.style.overflow='';
  const dob=document.getElementById('data-ob'); if(dob) dob.classList.remove('on','sobre-cierre');
  const ob=document.getElementById('onboarding'); if(ob) ob.style.display='none';
  if(typeof hideClientWelcome==='function')hideClientWelcome();
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'${CID}',name:'Prueba Registro',sex:'F',level:'Principiante',goal:'Ganar músculo',days:3,weight:null,height:160,age:29,
    createdAt:new Date().toISOString(),${o.libre ? "selfReg:true,tier:'libre'," : ''}
    routines:[{id:'rt1',name:'Pierna',day:days[new Date().getDay()],restSec:90,reviewed:true,note:'',exercises:[cat('e42',3,12),cat('e15',3,15)]}],habits:{water:{},steps:{}}};
  DB.clients=[client];
  const ayer=new Date(Date.now()-2*864e5).toISOString();
  DB.history={'${CID}':${o.previa ? "[{id:'s0',sessionId:'s0',routineId:'rt1',routineName:'Pierna',date:ayer,startedAt:ayer,finishedAt:ayer,totalVol:400,doneSets:2,totalSets:6,exercises:[{id:'e42',name:'Hip Thrust',sets:[{kg:20,reps:10,done:true},{kg:20,reps:10,done:true}]}]}]" : '[]'}};
  DB.prs={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  DB.bodyweight=${o.peso ? `{'${CID}':[{date:ayer.slice(0,10),kg:61,mAt:ayer}]}` : '{}'};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null;
  CUR.todayWorking=null; CUR.todayDirty=false;
  try{ _wfShownFor=null; }catch(e){}
  try{ _wfHoyRepintar=false; _wfPartida=null; }catch(e){}
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood_|^wshow_|^work_|^barra_|^lastre_|^apex_ob_|^apex_tip_done_|^ax_cw_dia_|^ax_bw$|^ax_med$|^ax_photos$|^gx_lvlup_/.test(k)).forEach(k=>localStorage.removeItem(k));
  localStorage.setItem('ax_fsPrompted', JSON.stringify(${o.letra ? 'false' : 'true'}));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  ${o.entrar ? 'initClientView(client);' : 'renderClientToday(client);'}
  if(typeof ntClose==='function')ntClose(false);
  return {ok:true};
}catch(e){return {ok:false,err:e.message+' | '+((e.stack||'').split('\\n')[1]||'')};}})()`;
const ENCIMA = `JSON.stringify((()=>{const on=id=>{const e=document.getElementById(id);return !!(e&&e.classList.contains('on'));};
  const ob=document.getElementById('onboarding');
  return {datos:on('data-ob'),laminas:!!(ob&&getComputedStyle(ob).display!=='none'),letra:on('m-fsintro'),saludo:on('cwelcome'),
    intro:localStorage.getItem('apex_ob_done_${CID}'),datosVisto:localStorage.getItem('apex_ob_data_done_${CID}')};})())`;
const EMPEZAR = `(()=>{ if(typeof hideClientWelcome==='function')hideClientWelcome(); if(typeof expandTodayWorkout==='function')expandTodayWorkout(); return !!document.getElementById('gm-chk-0-0'); })()`;
const MARCA = (ei, si) => ev(`(()=>{const i=document.querySelector('#gm-set-${ei}-${si} .gm-sinput[data-field="reps"]');
  if(i&&!i.readOnly&&!i.value){i.value='10';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));}
  const k=document.querySelector('#gm-set-${ei}-${si} .gm-sinput[data-field="kg"]');
  if(k&&!k.readOnly&&!k.value){k.value='20';k.dispatchEvent(new Event('input',{bubbles:true}));k.dispatchEvent(new Event('change',{bubbles:true}));}
  const b=document.getElementById('gm-chk-${ei}-${si}');if(b)b.click();if(GM.restTimer)gmSkipRest();return !!b;})()`);
// Termina temprano por el camino real: «Finalizar» → «Guardar y terminar» en la hoja.
async function terminar() {
  await ev(`(()=>{const b=document.querySelector('#gm-session-actions button[onclick="gmFinishEarly()"]');if(b)b.click();return !!b;})()`); await sleep(700);
  await ev(`(()=>{const b=document.getElementById('te-ok');if(b&&document.getElementById('m-terminar').classList.contains('on'))b.click();return 1;})()`); await sleep(1500);
}
const FILA = `JSON.stringify((()=>{const w=document.getElementById('wf-partida');const b=w&&w.querySelector('.wf-partida');
  return {wf:document.getElementById('workout-finish').classList.contains('on'),boton:!!b,vis:!!(b&&b.getClientRects().length&&b.offsetHeight>=44),
    alto:b?Math.round(b.getBoundingClientRect().height):0,tx:w?w.innerText.replace(/\\s+/g,' ').trim():null};})())`;
const ASIST = `JSON.stringify((()=>{const el=document.getElementById('data-ob');const t=s=>{const e=el&&el.querySelector(s);return e?e.textContent.trim():null;};
  const wf=document.getElementById('workout-finish');const hit=document.elementFromPoint(195,420);
  return {on:!!(el&&el.classList.contains('on')),sobre:!!(el&&el.classList.contains('sobre-cierre')),z:el?parseInt(getComputedStyle(el).zIndex):0,zwf:parseInt(getComputedStyle(wf).zIndex),
    arriba:!!(hit&&el&&el.contains(hit)),paso:t('.dob-eyebrow'),titulo:t('.dob-title'),
    puntos:[0,1,2,3].map(i=>{const d=document.getElementById('dob-d'+i);return d&&d.style.display!=='none'?1:0;}).join('')};})())`;
const foto = async nombre => { if (!FOTOS) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.data, 'base64')); };

try {
  // ── E1: se registró sola, primera vez en este teléfono ──
  let m = await ev(MONTAR({ libre: true, entrar: true, letra: true }));
  check('E0 montaje', m?.ok, JSON.stringify(m));
  await sleep(1600);
  let e = JSON.parse(await ev(ENCIMA));
  check('E1a se registró sola: NADA encima de «Hoy» (ni asistente, ni láminas, ni letra, ni saludo)', !e.datos && !e.laminas && !e.letra && !e.saludo, JSON.stringify(e));
  check('E1b la intro queda vista en este teléfono; el asistente de datos no se marca', e.intro === '1' && e.datosVisto === null, JSON.stringify(e));
  await foto('e1-hoy-primera-vez');
  // ── E2: la misma persona vuelve a abrir (sin pedir la letra) → vuelve el saludo ──
  await ev(`(()=>{localStorage.setItem('ax_fsPrompted','true');localStorage.removeItem('ax_cw_dia_${CID}');initClientView(DB.clients[0]);return 1;})()`);
  await sleep(900);
  e = JSON.parse(await ev(ENCIMA));
  check('E2 al volver a abrir, sale el saludo (lo de la primera vez no se repite)', e.saludo && !e.datos && !e.laminas, JSON.stringify(e));
  await ev(`hideClientWelcome();1`);
  // ── E3: CONTROL — a quien crea el coach le sale el asistente y después las láminas ──
  await ev(MONTAR({ libre: false, entrar: true })); await sleep(900);
  e = JSON.parse(await ev(ENCIMA));
  check('E3a CONTROL creado por el coach: sale el asistente «¿Cómo estás hoy?»', e.datos && !e.laminas, JSON.stringify(e));
  const t0 = await ev(`(document.querySelector('#data-ob .dob-title')||{}).textContent||''`);
  const p0 = await ev(`(document.querySelector('#data-ob .dob-eyebrow')||{}).textContent||''`);
  check('E3b CONTROL el asistente arranca en su paso 0, sin cambios', t0 === '¿Cómo estás hoy?' && p0 === 'Tu punto de partida', t0 + ' / ' + p0);
  await ev(`_dobRenderStep(1);1`);
  const p1 = await ev(`(document.querySelector('#data-ob .dob-eyebrow')||{}).textContent||''`);
  check('E3c CONTROL al entrar sigue siendo «Paso 1 de 3»', p1 === 'Paso 1 de 3', p1);
  await ev(`_dobFinish();1`); await sleep(900);
  e = JSON.parse(await ev(ENCIMA));
  check('E3d CONTROL al saltarlo salen las láminas', !e.datos && e.laminas, JSON.stringify(e));
  await ev(`obSkip();1`); await sleep(500);

  // ── P1: la pista del primer ejercicio ──
  await ev(MONTAR({ libre: true, entrar: true })); await sleep(700);
  const g = await ev(EMPEZAR); await sleep(1200);
  check('P0 el guiado se pintó', g, String(g));
  const p = JSON.parse(await ev(`JSON.stringify((()=>{const t=document.getElementById('ex-first-tip');const c=DB.clients[0];
    const meta=metaRepsTexto(GM.exercises[0],repsFloorOf(c,Date.now()));const card=document.getElementById('gm-ex-0');
    return {hay:!!t,tx:t?t.innerText.replace(/\\s+/g,' ').trim():'',meta,enTarjeta:!!(card&&meta&&card.innerText.includes(meta)),
      antes:!!(t&&t.nextElementSibling&&t.nextElementSibling.id==='gm-ex-0'),series:GM.steps.filter(s=>s.ei===0).length};})())`));
  const esperado = 'Son ' + p.series + ' series ' + String(p.meta || '').replace(/^Haz /, '') + '. En cada una: escribe el peso y cuántas hiciste, y toca ✓. Descansas y sigues con la próxima. ¿No conoces el ejercicio? Toca Técnica.';
  check('P1a la pista sale antes de la tarjeta del primer ejercicio', p.hay && p.antes, JSON.stringify({ hay: p.hay, antes: p.antes }));
  check('P1b dice «Son 3 series de …» con el MISMO texto de la tarjeta', p.series === 3 && p.enTarjeta && p.tx.includes(esperado), p.tx + ' | meta: ' + p.meta);
  await ev(`(()=>{const t=document.getElementById('ex-first-tip');if(t)t.scrollIntoView({block:'start'});return 1;})()`); await sleep(300);
  await foto('p1-pista');

  // ── C1-C3: el cierre del primer entreno ──
  await MARCA(0, 0); await sleep(400);
  await terminar();
  let f = JSON.parse(await ev(FILA));
  check('C1 cierre del primer entreno: la fila «Guarda cómo empiezas»', f.wf && f.boton && f.vis && f.tx === 'Guarda cómo empiezas Tu peso y una foto de hoy, para comparar después. ›', JSON.stringify(f));
  await ev(`document.querySelector('#wf-partida .wf-partida').scrollIntoView({block:'center'});1`); await sleep(300);
  await foto('c1-cierre-fila');
  await ev(`document.querySelector('#wf-partida .wf-partida').click();1`); await sleep(500);
  let a = JSON.parse(await ev(ASIST));
  check('C2a tocarla abre el asistente ENCIMA del cierre', a.on && a.sobre && a.z > a.zwf && a.arriba, JSON.stringify(a));
  check('C2b empieza en el peso: «Paso 1 de 2 · ¿Cuánto pesas hoy?», con 2 puntos', a.paso === 'Paso 1 de 2' && a.titulo === '¿Cuánto pesas hoy?' && a.puntos === '0101', JSON.stringify(a));
  await foto('c2-peso-encima');
  await ev(`(()=>{document.getElementById('dob-bw').value='62';_dobSaveBW();return 1;})()`); await sleep(500);
  a = JSON.parse(await ev(ASIST));
  check('C3a después del peso va la foto: «Paso 2 de 2» (sin medidas)', a.on && a.paso === 'Paso 2 de 2' && a.titulo === 'Tu foto de inicio', JSON.stringify(a));
  await ev(`[...document.querySelectorAll('#data-ob .dob-skip')].find(b=>/Saltar/.test(b.textContent)).click();1`); await sleep(1300);
  a = JSON.parse(await ev(ASIST)); f = JSON.parse(await ev(FILA)); e = JSON.parse(await ev(ENCIMA));
  const pesos = await ev(`dobVivas('${CID}').pesos`);
  check('C3b saltar la foto vuelve al cierre (sigue abierto) y la fila dice «Ya guardaste cómo empiezas.»', !a.on && f.wf && !f.boton && f.tx === 'Ya guardaste cómo empiezas.', JSON.stringify({ a: a.on, f }));
  check('C3c el peso quedó guardado (1 toma viva)', pesos === 1, String(pesos));
  check('C3d al volver NO salen las láminas', !e.laminas, JSON.stringify(e));
  await foto('c3-ya-guardaste');
  await ev(`closeWorkoutFinish();1`); await sleep(800);

  // ── C4-C5: saltar todo, y el atrás ──
  await ev(MONTAR({ libre: true })); await ev(EMPEZAR); await sleep(900);
  await MARCA(0, 0); await sleep(400); await terminar();
  await ev(`document.querySelector('#wf-partida .wf-partida').click();1`); await sleep(400);
  await ev(`[...document.querySelectorAll('#data-ob .dob-skip')].find(b=>/Saltar/.test(b.textContent)).click();1`); await sleep(400);
  await ev(`[...document.querySelectorAll('#data-ob .dob-skip')].find(b=>/Saltar/.test(b.textContent)).click();1`); await sleep(900);
  f = JSON.parse(await ev(FILA)); a = JSON.parse(await ev(ASIST));
  check('C4 saltar todo: vuelve al cierre y la fila sigue pidiendo', !a.on && f.wf && f.boton, JSON.stringify({ a: a.on, f }));
  await ev(`document.querySelector('#wf-partida .wf-partida').click();1`); await sleep(400);
  await ev(`_aviCloseTopOverlay();1`); await sleep(500);
  f = JSON.parse(await ev(FILA)); a = JSON.parse(await ev(ASIST));
  check('C5 el atrás cierra el asistente y deja el cierre abierto', !a.on && f.wf, JSON.stringify({ a: a.on, wf: f.wf }));
  await ev(`closeWorkoutFinish();1`); await sleep(800);

  // ── C6-C7: CONTROLES ──
  await ev(MONTAR({ libre: true, previa: true })); await ev(EMPEZAR); await sleep(900);
  await MARCA(0, 0); await sleep(400); await terminar();
  f = JSON.parse(await ev(FILA));
  check('C6 CONTROL el segundo entreno no trae la fila', f.wf && !f.boton && f.tx === '', JSON.stringify(f));
  await ev(`closeWorkoutFinish();1`); await sleep(800);
  await ev(MONTAR({ libre: true, peso: true })); await ev(EMPEZAR); await sleep(900);
  await MARCA(0, 0); await sleep(400); await terminar();
  f = JSON.parse(await ev(FILA));
  check('C7 CONTROL primer entreno con un peso ya guardado: no trae la fila', f.wf && !f.boton && f.tx === '', JSON.stringify(f));
  await ev(`closeWorkoutFinish();1`); await sleep(800);

  // ── C8: lo guardado se cuenta de DB aunque el teléfono no tenga `ax_bw` (con cuenta, `sv` no lo escribe) ──
  const c8 = JSON.parse(await ev(`JSON.stringify((()=>{localStorage.removeItem('ax_bw');localStorage.removeItem('apex_ob_data_done_${CID}');
    DB.bodyweight={'${CID}':[{date:'2026-12-01',kg:60,mAt:'2026-12-01T10:00:00.000Z'}]};
    return {pesos:dobVivas('${CID}').pesos,asistente:shouldShowDataOnboarding('${CID}'),local:localStorage.getItem('ax_bw')};})())`));
  check('C8 con el peso solo en DB, cuenta 1 y el asistente no vuelve a ofrecerse', c8.pesos === 1 && c8.asistente === false && c8.local === null, JSON.stringify(c8));

  check('Z1 ninguna ventana del navegador', dialogos.length === 0, dialogos.join(' | '));
  check('Z2 cero errores de JavaScript', jsErrors.length === 0, jsErrors.slice(0, 4).join(' | '));
} catch (err) {
  check('el harness no se cayó', false, err.stack);
}
console.log(results.join('\n'));
const malos = results.filter(r => r.startsWith('❌')).length;
console.log(malos ? `\n🔴 ${malos} de ${results.length} fallaron` : `\nTODO OK — ${results.length}/${results.length}`);
if (FOTOS) console.log('fotos en', OUT);
try { ws.close(); } catch {}
chrome.kill(); srv.kill();
setTimeout(() => process.exit(malos ? 1 : 0), 300);
