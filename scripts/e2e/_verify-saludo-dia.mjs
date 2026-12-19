// _verify-saludo-dia.mjs — EL SALUDO DE BIENVENIDA: 1.ª APERTURA DEL DÍA, 3 s, NUNCA CON UN ENTRENO EMPEZADO (v820).
//
// Antes el saludo («¡Buenas tardes, X! Hoy te toca…») salía en CADA apertura y tapaba la pantalla 5,2 s, también
// al volver a la app a mitad del entreno (el celular la cierra entre series). Esto abre la app como la abre una
// persona (`showClientWelcome`, el mismo camino del arranque) y mide:
//   S1 la primera apertura del día SÍ saluda (CONTROL: si no saluda nunca, lo demás aprobaría por casualidad)
//   S2 dura 3 s: sigue a los 2,5 s y ya no está a los 3,4 s
//   S3 la segunda apertura del mismo día NO saluda
//   S4 un día nuevo vuelve a saludar
//   S5 con una serie marcada hoy NO saluda, aunque sea la primera apertura del día
//   S6 una serie marcada OTRO día (sesión vieja sin repintar) no cuenta como entreno empezado
// Contra v819 tiene que salir en rojo (S2, S3 y S5).
//
// Sin login ni red: la app local con una asesorada INVENTADA.
//   node scripts/e2e/_verify-saludo-dia.mjs   · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
const PORT = 8885, DBG = 9443;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/saludo-' + Date.now(), '--no-first-run',
  '--window-size=390,844', `http://localhost:${PORT}/`]);
async function fp() { for (let i = 0; i < 120; i++) { try { const t = await (await fetch(`http://localhost:${DBG}/json/list`)).json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('no page'); }
const page = await fp(); const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map(); const jsErrors = [];
ws.on('message', d => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') jsErrors.push((m.params?.exceptionDetails?.exception?.description || 'exception').split('\n')[0]); });
const send = (m, p = {}) => new Promise(res => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.value; };
await new Promise(r => ws.on('open', r)); await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
for (let i = 0; i < 90; i++) { if (await ev(`typeof renderClientToday==='function' && typeof showClientWelcome==='function' && !!window._aviUpdateBusy`)) break; await sleep(500); }
await sleep(1500);

const results = [];
const check = (n, c, x = '') => { results.push((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
const CID = 'qa-saludo';
const MONTAR = `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'${CID}',name:'Prueba Saludo',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:65,height:160,age:30,
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rs1',name:'Pierna',day:days[new Date().getDay()],restSec:90,reviewed:true,note:'',exercises:[cat('e42',3,12),cat('e15',3,15)]},
              {id:'rs2',name:'Espalda',day:days[(new Date().getDay()+3)%7],restSec:90,reviewed:true,note:'',exercises:[cat('e15',3,12)]}],habits:{water:{},steps:{}}};
  DB.clients=[client]; DB.history={'${CID}':[]}; DB.prs={}; DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayWorking=null;
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^ax_cw_dia_|^work_/.test(k)).forEach(k=>localStorage.removeItem(k));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client); if(typeof ntClose==='function')ntClose(false);
  hideClientWelcome();
  return {ok:true};
}catch(e){return {ok:false,err:e.message};}})()`;
const ABRIR = `(()=>{hideClientWelcome();showClientWelcome(DB.clients[0]);return document.getElementById('cwelcome').classList.contains('on');})()`;
const VISIBLE = `document.getElementById('cwelcome').classList.contains('on')`;
const AYER = `(()=>{const d=new Date(Date.now()-86400000);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})()`;

try {
  const m = await ev(MONTAR);
  check('S0 montaje', m?.ok, JSON.stringify(m));
  check('S1 CONTROL: la primera apertura del día SÍ saluda', (await ev(ABRIR)) === true);
  await sleep(2500);
  check('S2a a los 2,5 s el saludo sigue', (await ev(VISIBLE)) === true);
  await sleep(900);
  check('S2b a los 3,4 s ya se fue (antes duraba 5,2 s)', (await ev(VISIBLE)) === false);
  check('S3 la segunda apertura del mismo día NO saluda', (await ev(ABRIR)) === false);
  await ev(`localStorage.setItem('ax_cw_dia_${CID}', ${AYER})`);
  check('S4 un día nuevo vuelve a saludar', (await ev(ABRIR)) === true);
  // Una serie marcada HOY en la rutina de hoy: la persona volvió a la app a mitad del entreno.
  await ev(`(()=>{hideClientWelcome();localStorage.setItem('ax_cw_dia_${CID}', ${AYER});localStorage.setItem('session_date_rs1',new Date().toDateString());setDone('rs1',0,0,true);})()`);
  check('S5 con una serie marcada hoy NO saluda (aunque sea la primera apertura del día)', (await ev(ABRIR)) === false);
  // Una serie marcada OTRO día en otra rutina (sus `done_` siguen ahí hasta que se repinta): no es un entreno de hoy.
  await ev(`(()=>{setDone('rs1',0,0,false);localStorage.removeItem('done_rs1_0_0');localStorage.setItem('ax_cw_dia_${CID}', ${AYER});localStorage.setItem('session_date_rs2',new Date(Date.now()-86400000).toDateString());localStorage.setItem('done_rs2_0_0','1');})()`);
  check('S6 una serie de OTRO día no cuenta como entreno empezado', (await ev(ABRIR)) === true);
} catch (e) { results.push('❌ FATAL ' + e.message); }

check('cero jsErrors', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));
console.log(results.join('\n'));
const malas = results.filter(r => r.startsWith('❌')).length;
console.log(`\n${results.length - malas}/${results.length} ${malas ? '🔴' : 'TODO OK'}`);
try { ws.close(); } catch {} chrome.kill(); srv.kill();
process.exit(malas ? 1 : 0);
