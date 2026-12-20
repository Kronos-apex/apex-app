// _verify-hoy-limpio.mjs — «HOY» MÁS LIMPIO (v828, tanda 4 de la auditoría de experiencia, dibujo aprobado el 20-dic).
//
// Antes de entrenar, «Hoy» apilaba bajo el entreno la tarjeta de racha (repetía el «🔥 N sem.» del saludo), agua, pasos,
// el detalle de hábitos, la comida y «¿Hoy quieres algo distinto?» (repetía el «¿Otra cosa hoy?» del entreno). Ahora:
//   H1 antes de entrenar: UNA fila «Agua, pasos y comida» con lo de hoy; agua, pasos y comida plegados; sin «¿Hoy quieres
//      algo distinto?»; sin tarjeta de racha (y el chip del saludo sigue)
//   H2 tocar la fila la abre en el sitio y queda abierta en este teléfono · H3 un vaso anotado se ve en el resumen
//   H4 repintar «Hoy» la deja abierta · H5 tocarla otra vez la cierra · H6 cuánto baja la pantalla
//   D1 ya entrenó: «¿Le sumas cardio?» va justo bajo el saludo, antes de las tarjetas y de «¡Ya entrenaste hoy!»
//   CONTROLES: R1 día de descanso → «¿Hoy quieres algo distinto?» como siempre y en su sitio · F1 el día 1 no pinta la
//   fila · C1 con un récord de hoy la tarjeta del coach SÍ sale (la caja sigue viva) · L1 sin plan de comida (libre):
//   «Agua y pasos», sin kcal
// y cuenta las ventanas nativas del navegador: tienen que ser 0.
//
// Sin login ni red: monta la app local (la nube está sellada en localhost, v298) con una asesorada INVENTADA.
//   node scripts/e2e/_verify-hoy-limpio.mjs [--fotos]   · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8888, DBG = 9444;
const FOTOS = process.argv.includes('--fotos');
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-hoy-limpio';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/hoylimpio-' + Date.now(), '--no-first-run',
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
for (let i = 0; i < 90; i++) { if (await ev(`typeof renderClientToday==='function' && typeof renderHabitsCard==='function' && !!window._aviUpdateBusy`)) break; await sleep(500); }
await sleep(1500);

const results = [];
const check = (n, c, x = '') => { results.push((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
const CID = 'qa-hoylimpio';

// o.historia: 'semanas' (3 semanas con un entreno, el último hace 2 días) · 'hoy' (lo mismo + uno TERMINADO hoy) · 'nada'
// (día 1) · o.descanso: la rutina es de otro día · o.libre: sin plan de comida (tier libre sin prueba) · o.record: récord de hoy
const MONTAR = o => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'));
  const wf=document.getElementById('workout-finish'); if(wf) wf.classList.remove('on'); document.body.style.overflow='';
  if(typeof hideClientWelcome==='function')hideClientWelcome();
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const hoyDia=days[new Date().getDay()], otroDia=days[(new Date().getDay()+3)%7];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'${CID}',name:'Prueba Hoy',sex:'F',level:'Intermedio',goal:'Ganar músculo',days:1,weight:62,height:160,age:30,activityFactor:1.55,
    createdAt:'2026-05-01T10:00:00.000Z',startDate:'2026-05-01',${o.libre ? "selfReg:true,tier:'libre'," : ''}
    routines:[{id:'rt1',name:'Glúteo',day:${o.descanso ? 'otroDia' : 'hoyDia'},restSec:90,reviewed:true,note:'',exercises:[cat('e42',3,12),cat('e15',3,15)]}],habits:{water:{},steps:{}}};
  DB.clients=[client];
  const ses=(dias,fin)=>{const t=new Date(Date.now()-dias*864e5).toISOString();return {id:'s'+dias,sessionId:'s'+dias,routineId:'rt1',routineName:'Glúteo',date:t,startedAt:t,totalVol:400,doneSets:6,totalSets:6,
    exercises:[{id:'e42',name:'Hip Thrust con Barra',sets:[{kg:20,reps:10,done:true}]}],...(fin===false?{}:{finishedAt:t})};};
  const h=${o.historia === 'nada' ? '[]' : '[ses(2),ses(9),ses(16)]'};
  ${o.historia === 'hoy' ? 'h.unshift(ses(0));' : ''}
  DB.history={'${CID}':h};
  DB.prs=${o.record ? `{'${CID}':{e42:{name:'Hip Thrust con Barra',val:25,kg:25,unit:'kg',reps:10,date:new Date().toISOString()}}}` : '{}'};
  DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null;
  CUR.todayWorking=null; CUR.todayDirty=false;
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood_|^wshow_|^work_|^ax_hoyfila_|^ax_hbopen_|^ax_cmute|^ax_coach_mute|^ax_todaypick/.test(k)).forEach(k=>localStorage.removeItem(k));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  return {ok:true};
}catch(e){return {ok:false,err:e.message+' | '+((e.stack||'').split('\\n')[1]||'')};}})()`;
// Qué se VE en «Hoy», en orden, y lo de cada pieza.
const VISTA = `JSON.stringify((()=>{const vis=e=>!!(e&&e.offsetHeight>0&&getComputedStyle(e).display!=='none');const g=id=>document.getElementById(id);
  const panel=g('cn-today');const orden=[...panel.children].filter(vis).map(e=>e.id||e.className);
  const f=g('cn-habfila')&&g('cn-habfila').querySelector('.hoy-fila');const q=g('qw-entry');const cc=g('cn-coach-card');
  const body=document.querySelector('#s-client .cnbody')||document.scrollingElement;
  return {orden,fila:!!(f&&vis(f)),abierta:f?f.getAttribute('aria-expanded'):null,titulo:f?(f.querySelector('b')||{}).textContent:null,resumen:f?(f.querySelector('small')||{}).textContent:null,
    filaAlto:f?Math.round(f.getBoundingClientRect().height):0,
    habitos:vis(g('cn-habits')),comida:vis(g('cn-meals')),comidaTx:(g('cn-meals').innerText||'').replace(/\\s+/g,' ').slice(0,80),
    qw:vis(q),qwTx:q?(q.querySelector('.qw-entry-tx')||{}).innerText:'',
    coach:cc?(cc.innerText||'').replace(/\\s+/g,' ').trim().slice(0,90):'',chip:(document.querySelector('#cn-today-head .streak-chip')||{}).innerText||'',
    otraCosa:/Otra cosa hoy/.test((g('cn-today-head')||{}).innerText||''),ya:/Ya entrenaste hoy/.test((g('cn-today-body')||{}).innerText||''),
    llave:localStorage.getItem('ax_hoyfila_${CID}'),alto:Math.round(body.scrollHeight)};})())`;
const foto = async nombre => { if (!FOTOS) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.data, 'base64')); };
const fotoLarga = async nombre => {
  if (!FOTOS) return;
  const alto = await ev(`(()=>{const b=document.querySelector('#s-client .cnbody'); if(!b) return 844; b.scrollTop=0; return Math.min(4400, Math.max(844, Math.ceil(b.scrollHeight + (innerHeight - b.clientHeight))))})()`);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: alto, deviceScaleFactor: 2, mobile: true }); await sleep(700);
  await foto(nombre);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(400);
};

try {
  // ── H: antes de entrenar ──
  let m = await ev(MONTAR({ historia: 'semanas' }));
  check('H0 montaje', m?.ok, JSON.stringify(m));
  await sleep(700);
  const racha = JSON.parse(await ev(`JSON.stringify((()=>{const c=DB.clients[0];const h=DB.history['${CID}'];return {semanas:weekStreak(h,planDays(c),Date.now()).weeks};})())`));
  let v = JSON.parse(await ev(VISTA));
  const meta = await ev(`_waterGoalFor(DB.clients[0])`);
  check('H1a antes de entrenar: UNA fila «Agua, pasos y comida» con lo de hoy', v.fila && v.titulo === 'Agua, pasos y comida' && new RegExp('^0 de ' + meta + ' vasos · 0 pasos · [\\d.]+ kcal$').test(v.resumen || ''), JSON.stringify({ t: v.titulo, r: v.resumen }));
  check('H1b agua, pasos y comida plegados', !v.habitos && !v.comida && v.abierta === 'false', JSON.stringify({ h: v.habitos, c: v.comida }));
  check('H1c sin «¿Hoy quieres algo distinto?» (el entreno ya trae «¿Otra cosa hoy?»)', !v.qw && v.otraCosa, JSON.stringify({ qw: v.qw, otra: v.otraCosa }));
  check('H1d sin tarjeta de racha aunque la racha da (' + racha.semanas + ' semanas), y el chip del saludo sigue', racha.semanas >= 2 && !/semanas cumpliendo/.test(v.coach) && /sem/.test(v.chip), JSON.stringify({ racha, coach: v.coach, chip: v.chip }));
  await fotoLarga('h1-antes-plegada');
  const altoPlegado = v.alto;
  // ── H2-H5: abrir, anotar, repintar, cerrar ──
  await ev(`document.querySelector('#cn-habfila .hoy-fila').click();1`); await sleep(400);
  v = JSON.parse(await ev(VISTA));
  check('H2 tocar la fila la abre en el sitio y queda abierta en este teléfono', v.abierta === 'true' && v.habitos && v.comida && v.llave === '1', JSON.stringify({ a: v.abierta, h: v.habitos, c: v.comida, k: v.llave }));
  const iF = v.orden.indexOf('cn-habfila'), iH = v.orden.indexOf('cn-habits');
  check('H2b lo abierto sale JUSTO debajo de la fila', iF >= 0 && iH === iF + 1, v.orden.join(' > '));
  await fotoLarga('h2-antes-abierta');
  const altoAbierto = v.alto;
  await ev(`waterTap(1);1`); await sleep(400);
  v = JSON.parse(await ev(VISTA));
  check('H3 un vaso anotado se ve en el resumen de la fila', /^1 de /.test(v.resumen || '') && v.habitos, v.resumen);
  await ev(`renderClientToday(DB.clients[0]);1`); await sleep(400);
  v = JSON.parse(await ev(VISTA));
  check('H4 repintar «Hoy» la deja abierta', v.abierta === 'true' && v.habitos, JSON.stringify({ a: v.abierta, h: v.habitos }));
  await ev(`document.querySelector('#cn-habfila .hoy-fila').click();1`); await sleep(400);
  v = JSON.parse(await ev(VISTA));
  check('H5 tocarla otra vez la cierra', v.abierta === 'false' && !v.habitos && !v.comida && v.llave === '0', JSON.stringify({ a: v.abierta, k: v.llave }));
  const baja = Math.round((1 - altoPlegado / altoAbierto) * 100);
  check('H6 plegada, «Hoy» es más corta (' + altoPlegado + ' vs ' + altoAbierto + ' px abierta: −' + baja + ' %)', altoPlegado < altoAbierto, '');
  // oscuro y letra muy grande, para mirar
  await ev(`(()=>{document.documentElement.setAttribute('data-theme','dark');document.body.classList.add('dark');return 1;})()`); await sleep(400);
  await foto('h7-oscuro');
  await ev(`(()=>{document.documentElement.setAttribute('data-theme','light');document.body.classList.remove('dark');document.documentElement.setAttribute('data-fs','xl');return 1;})()`); await sleep(500);
  await ev(`document.querySelector('#cn-habfila .hoy-fila').scrollIntoView({block:'center'});1`); await sleep(300);
  const xl = await ev(`(()=>{const f=document.querySelector('#cn-habfila .hoy-fila');const r=f.getBoundingClientRect();return {w:Math.round(r.width),h:Math.round(r.height),sale:f.scrollWidth>f.clientWidth+1};})()`);
  check('H8 con letra muy grande la fila cabe (sin desbordarse)', xl && !xl.sale && xl.w <= 390, JSON.stringify(xl));
  await foto('h8-letra-xl');
  await ev(`document.documentElement.removeAttribute('data-fs');1`); await sleep(300);

  // ── H9 · «Empezar mi entreno» con aire a 360 px y letra muy grande (radar del 20-dic: el texto tocaba el borde) ──
  await ev(MONTAR({ historia: 'semanas' })); await sleep(500);
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 2, mobile: true });
  await ev(`(()=>{document.documentElement.setAttribute('data-fs','xl');renderClientToday(DB.clients[0]);return 1;})()`); await sleep(700);
  const cta = await ev(`(()=>{const b=document.querySelector('#cn-today-head .tod-hero-cta'); if(!b) return null;
    const r=b.getBoundingClientRect(); const rg=document.createRange(); rg.selectNodeContents(b); const t=rg.getBoundingClientRect();
    const z=r.width/b.offsetWidth||1;
    return {ancho:Math.round(b.offsetWidth), izq:Math.round((t.left-r.left)/z), der:Math.round((r.right-t.right)/z), sale:b.scrollWidth>b.clientWidth+1};})()`);
  check('H9 a 360 px y letra muy grande, «Empezar mi entreno» tiene aire a los lados (≥12 px) y no se sale', !!cta && cta.izq >= 12 && cta.der >= 12 && !cta.sale, JSON.stringify(cta));
  await ev(`document.querySelector('#cn-today-head .tod-hero-cta').scrollIntoView({block:'center'});1`); await sleep(300);
  await foto('h9-cta-360-xl');
  // H9b · el del primer día es más largo: «Empezar mi primer entreno →» (`.fr-cta`, portada del día 1)
  await ev(MONTAR({ historia: 'nada' })); await sleep(500);
  await ev(`(()=>{document.documentElement.setAttribute('data-fs','xl');renderClientToday(DB.clients[0]);return 1;})()`); await sleep(700);
  const fr = await ev(`(()=>{const b=document.querySelector('#cn-firstrun .fr-cta'); if(!b) return null;
    const r=b.getBoundingClientRect(); const rg=document.createRange(); rg.selectNodeContents(b); const t=rg.getBoundingClientRect();
    const z=r.width/b.offsetWidth||1;
    return {ancho:Math.round(b.offsetWidth), izq:Math.round((t.left-r.left)/z), der:Math.round((r.right-t.right)/z), sale:b.scrollWidth>b.clientWidth+1, alto:Math.round(b.offsetHeight)};})()`);
  check('H9b a 360 px y letra muy grande, «Empezar mi primer entreno» tiene aire a los lados (≥12 px) y no se sale', !!fr && fr.izq >= 12 && fr.der >= 12 && !fr.sale, JSON.stringify(fr));
  await ev(`document.querySelector('#cn-firstrun .fr-cta').scrollIntoView({block:'center'});1`); await sleep(300);
  await foto('h9b-primer-360-xl');
  await ev(`document.documentElement.removeAttribute('data-fs');1`);
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(300);

  // ── D: ya entrenó ──
  await ev(MONTAR({ historia: 'hoy', record: true })); await sleep(700);
  v = JSON.parse(await ev(VISTA));
  const iHead = v.orden.indexOf('cn-today-head'), iQw = v.orden.indexOf('qw-entry'), iBody = v.orden.indexOf('cn-today-body'), iFila = v.orden.indexOf('cn-habfila'), iCoach = v.orden.indexOf('cn-coach-card');
  check('D1a ya entrenó: «¿Le sumas cardio?» con lo que se hace', v.ya && v.qw && /¿Le sumas cardio\?/.test(v.qwTx) && /Cardio, HIIT, abdomen o movilidad/.test(v.qwTx), JSON.stringify({ ya: v.ya, qw: v.qw, tx: v.qwTx }));
  check('D1b va justo bajo el saludo, antes del récord, de la fila y de «¡Ya entrenaste hoy!»', iHead >= 0 && iQw === iHead + 1 && iCoach === iQw + 1 && iCoach < iFila && iFila < iBody, v.orden.join(' > '));
  check('D1c el botón sigue abriendo los entrenamientos rápidos', await ev(`document.getElementById('qw-entry').getAttribute('onclick')==='openQuickWorkouts()'`), '');
  await fotoLarga('d1-ya-entreno');

  // ── CONTROLES ──
  await ev(MONTAR({ historia: 'semanas', descanso: true, record: true })); await sleep(700);
  v = JSON.parse(await ev(VISTA));
  const iCoachR = v.orden.indexOf('cn-coach-card'), iQwR = v.orden.indexOf('qw-entry'), iHeadR = v.orden.indexOf('cn-today-head');
  check('R1 CONTROL día de descanso: «¿Hoy quieres algo distinto?» como siempre, DESPUÉS de la tarjeta del coach', v.qw && /¿Hoy quieres algo distinto\?/.test(v.qwTx) && iCoachR > iHeadR && iQwR > iCoachR, JSON.stringify({ tx: v.qwTx, orden: v.orden.join(' > ') }));
  await ev(MONTAR({ historia: 'nada' })); await sleep(700);
  v = JSON.parse(await ev(VISTA));
  check('F1 CONTROL el día 1 no pinta la fila (la portada apaga lo demás)', !v.fila && !v.habitos, JSON.stringify({ fila: v.fila, h: v.habitos }));
  await ev(MONTAR({ historia: 'semanas', record: true })); await sleep(700);
  v = JSON.parse(await ev(VISTA));
  check('C1 CONTROL con un récord de hoy la tarjeta del coach SÍ sale', /Récord en Hip Thrust/.test(v.coach), v.coach);
  await ev(MONTAR({ historia: 'semanas', libre: true })); await sleep(700);
  v = JSON.parse(await ev(VISTA));
  check('L1 CONTROL sin plan de comida (libre): «Agua y pasos», sin kcal', v.fila && v.titulo === 'Agua y pasos' && !/kcal/.test(v.resumen || ''), JSON.stringify({ t: v.titulo, r: v.resumen, comida: v.comidaTx }));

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
