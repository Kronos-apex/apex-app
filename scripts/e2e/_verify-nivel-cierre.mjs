// _verify-nivel-cierre.mjs — LA SUBIDA DE NIVEL ES UNA LÍNEA DEL CIERRE (v824).
//
// Auditoría de experiencia, tanda 3 (dibujo aprobado por el dueño el 19-dic). Hasta v823, al tocar «Continuar» en el
// cierre salía OTRA pantalla con el nivel y la foto de un hombre, también para las mujeres. Recorre, con una asesorada
// INVENTADA y sin red:
//   N1 con 9 entrenos, terminar el 10.º: el cierre dice «Subiste a nivel Constante · 10 entrenos», entre «Lo mejor de
//      hoy» y «¿Cómo te sentiste hoy?», sin salirse (normal y «Muy grande»)
//   N2 «Continuar» no abre otra pantalla
//   N3 el entreno 11 ya no lo dice; y si este teléfono ya lo celebró, tampoco
// Con v823 N1 no puede pasar: ahí el nivel no estaba en el cierre.
//
//   node scripts/e2e/_verify-nivel-cierre.mjs [--fotos]   · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8894, DBG = 9453;
const FOTOS = process.argv.includes('--fotos');
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-nivel-cierre';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/nivel-' + Date.now(), '--no-first-run',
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
const CID = 'qa-n824';
// `previos` entrenos ya hechos; hoy, una rutina corta de 2 ejercicios × 2 series.
const MONTAR = (previos, visto, fs) => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'));
  const wf=document.getElementById('workout-finish'); if(wf) wf.classList.remove('on'); document.body.style.overflow='';
  ${fs ? `document.documentElement.setAttribute('data-fs','${fs}');` : `document.documentElement.removeAttribute('data-fs');`}
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'${CID}',name:'Prueba Nivel',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:60,height:160,age:28,
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rt1',name:'Glúteo',day:days[new Date().getDay()],restSec:60,reviewed:true,note:'',exercises:[cat('e42',2,12),cat('e15',2,12)]}],habits:{water:{},steps:{}}};
  const hist=[]; for(let i=0;i<${previos};i++){ const d=new Date(Date.now()-(i+2)*86400000); hist.push({id:'h'+i,sessionId:'s'+i,date:d.toISOString(),routineId:'rt0',routineName:'Pierna',mood:'',exercises:[],doneSets:6,totalSets:6,finishedAt:d.toISOString()}); }
  DB.clients=[client]; DB.history={'${CID}':hist};
  DB.prs={}; DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null;
  CUR.todayWorking=null; CUR.todayDirty=false;
  try{ _wfShownFor=null; }catch(e){}
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood|^wshow_|^work_|^barra_|^lastre_|^gx_lvlup_|^ax_gx/.test(k)).forEach(k=>localStorage.removeItem(k));
  ${visto ? `localStorage.setItem('gx_lvlup_${CID}','${visto}');` : ''}
  localStorage.setItem('ax_gxseen_${CID}',JSON.stringify([]));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  if(typeof hideClientWelcome==='function')hideClientWelcome();
  if(typeof expandTodayWorkout==='function')expandTodayWorkout();
  // Con entrenos previos «Empezar» abre «¿Cómo te sientes hoy?»: se responde «Ahora no», como una persona.
  const an=document.getElementById('m-animo'); if(an&&an.classList.contains('on')) document.getElementById('an-saltar').click();
  return {ok:true,gm:!!document.getElementById('gm-chk-0-0')};
}catch(e){return {ok:false,err:e.message};}})()`;
const MARCA = (ei, si) => ev(`(()=>{const i=document.querySelector('#gm-set-${ei}-${si} .gm-sinput[data-field="reps"]');
  if(i&&!i.readOnly&&!i.value){i.value='10';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));}
  const k=document.querySelector('#gm-set-${ei}-${si} .gm-sinput[data-field="kg"]');
  if(k&&!k.readOnly&&!k.value){k.value='20';k.dispatchEvent(new Event('input',{bubbles:true}));k.dispatchEvent(new Event('change',{bubbles:true}));}
  const b=document.getElementById('gm-chk-${ei}-${si}');if(b)b.click();if(GM.restTimer)gmSkipRest();return !!b;})()`);
const TERMINAR = async () => { for (const [ei, n] of [[0, 2], [1, 2]]) for (let si = 0; si < n; si++) { await MARCA(ei, si); await sleep(300); } await sleep(1500); };
const CIERRE = `JSON.stringify((()=>{const wf=document.getElementById('workout-finish'), n=document.getElementById('wf-nivel');
  const vis=e=>!!(e&&(e.offsetParent||e.getClientRects().length));
  const r=n&&n.getBoundingClientRect(), p=document.getElementById('wf-prs').getBoundingClientRect(), f=document.getElementById('wf-feeling').getBoundingClientRect();
  const inner=wf.querySelector('.wf-inner').getBoundingClientRect();
  return {on:wf.classList.contains('on'),tx:n?n.textContent.replace(/\u00a0/g,' ').trim():'',vis:vis(n&&n.firstElementChild),
    orden:!!(r&&r.top>=p.bottom-1&&r.bottom<=f.top+1),dentro:!!(r&&r.left>=inner.left-1&&r.right<=inner.right+1),
    sale:n?[...n.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+1).length:0,
    visto:localStorage.getItem('gx_lvlup_${CID}')};})())`;
const foto = async nombre => { if (!FOTOS) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.data, 'base64')); };
const VER_NIVEL = `(()=>{const n=document.getElementById('wf-nivel');if(n&&n.firstElementChild)n.scrollIntoView({block:'center'});return 1;})()`;

try {
  // ── N1: el entreno 10 ──
  for (const fs of ['', 'xl']) {
    const m = await ev(MONTAR(9, 0, fs)); await sleep(900);
    if (!fs) check('N0 la rutina de hoy arranca', m && m.ok && m.gm, JSON.stringify(m));
    await TERMINAR();
    const c = JSON.parse(await ev(CIERRE));
    const et = fs || 'normal';
    check(`N1 (${et}) al terminar el 10.º sale el cierre con «Subiste a nivel Constante · 10 entrenos»`, c.on && c.vis && c.tx === 'Subiste a nivel Constante · 10 entrenos', JSON.stringify(c));
    // 🔴 la posición se mide solo si la línea está a la vista: sin ella, «orden» y «dentro» darían verde de gratis.
    check(`N1 (${et}) entre «Lo mejor de hoy» y «¿Cómo te sentiste hoy?», sin salirse`, c.vis && c.orden && c.dentro && c.sale === 0, JSON.stringify({ orden: c.orden, dentro: c.dentro, sale: c.sale }));
    check(`N1 (${et}) queda anotado como celebrado en este teléfono`, c.visto === '2', c.visto);
    await ev(VER_NIVEL); await sleep(300); await foto('n1-cierre-' + et);
    if (!fs) {
      // ── N2: «Continuar» no abre otra pantalla ──
      await ev(`document.querySelector('#workout-finish [onclick="closeWorkoutFinish()"]').click()`); await sleep(1200);
      const n2 = await ev(`JSON.stringify({wf:document.getElementById('workout-finish').classList.contains('on'),lu:!!document.getElementById('level-up'),
        capas:[...document.querySelectorAll('.mdbg.on')].map(m=>m.id),fijo:[...document.querySelectorAll('body > div')].filter(d=>d.id&&getComputedStyle(d).position==='fixed'&&d.classList.contains('on')).map(d=>d.id)})`);
      const o = JSON.parse(n2);
      check('N2 «Continuar» cierra y no abre otra pantalla', !o.wf && !o.lu && !o.capas.length && !o.fijo.length, n2);
    }
  }
  // ── N3: el 11.º no lo dice; ni el 10.º si este teléfono ya lo celebró ──
  await ev(MONTAR(10, 2, '')); await sleep(900); await TERMINAR();
  let c = JSON.parse(await ev(CIERRE));
  check('N3a el entreno 11 no repite el nivel', c.on && !c.vis && c.tx === '', JSON.stringify(c));
  await ev(MONTAR(9, 2, '')); await sleep(900); await TERMINAR();
  c = JSON.parse(await ev(CIERRE));
  check('N3b si este teléfono ya celebró Constante, no sale otra vez', c.on && !c.vis && c.tx === '', JSON.stringify(c));
} catch (e) { results.push('❌ FATAL ' + e.message); }

check('cero ventanas del navegador', dialogos.length === 0, dialogos.join(' | '));
check('cero jsErrors', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));
console.log(results.join('\n'));
const malas = results.filter(r => r.startsWith('❌')).length;
console.log(`\n${results.length - malas}/${results.length} ${malas ? '🔴' : 'TODO OK'}`);
if (FOTOS) console.log('fotos en', OUT);
try { ws.close(); } catch {} chrome.kill(); srv.kill();
process.exit(malas ? 1 : 0);
