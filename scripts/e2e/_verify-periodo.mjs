// _verify-periodo.mjs — «EN MI PERIODO» AJUSTA EL ENTRENO POR SÍNTOMAS (v823).
//
// Decisión del dueño (19-dic, con el dibujo aprobado ese mismo día). Hasta v822 marcar el periodo no cambiaba nada. Ahora la hoja
// pregunta «¿Cómo lo llevas hoy?» y ajusta por síntomas. Recorre, con una asesorada INVENTADA y sin red:
//   P1 «En mi periodo» abre el paso de síntomas en la MISMA hoja: 4 casillas ≥ 58 px, «Saltar» escondido, la línea de
//      privacidad, y nada se sale por la derecha (claro, oscuro y «Muy grande»)
//   P2 «Me siento bien» es excluyente con los síntomas
//   P3 cólicos + sin energía + flujo: la línea dice lo que cambió y los consejos; la sentadilla con salto pasa a la de
//      peso corporal («Sin salto hoy»), el abdomen queda «Opcional hoy», una serie menos; el calentamiento suma la
//      movilidad «Para los cólicos» sin meterla en la lista que ella edita
//   P4 terminar con lo opcional sin hacer NO pregunta «¿Terminas por hoy?»; el historial guarda «dificil» y en ningún
//      lado «periodo»; los síntomas quedan solo en el teléfono
//   P5 «Me siento bien» sola: la rutina queda igual al plan y el historial dice «bien»
//   P6 «‹» vuelve al selector y «Saltar» reaparece
// Con v822 P1 no puede pasar: ahí «En mi periodo» cerraba la hoja sin preguntar nada.
//
//   node scripts/e2e/_verify-periodo.mjs [--fotos]   · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8893, DBG = 9452;
const FOTOS = process.argv.includes('--fotos');
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-periodo';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/periodo-' + Date.now(), '--no-first-run',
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
const CID = 'qa-p823';   // 🔴 sin «periodo» en el id: la sonda de P4 lo buscaría en el historial y daría un falso rojo
// Glúteo de 5: hip thrust, SENTADILLA CON SALTO (e184), DEAD BUG (abdomen), curl femoral y abducción.
const MONTAR = (tema, fs) => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'));
  const wf=document.getElementById('workout-finish'); if(wf) wf.classList.remove('on'); document.body.style.overflow='';
  document.documentElement.setAttribute('data-theme','${tema === 'oscuro' ? 'dark' : 'light'}');
  ${fs ? `document.documentElement.setAttribute('data-fs','${fs}');` : `document.documentElement.removeAttribute('data-fs');`}
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'${CID}',name:'Prueba Periodo',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:60,height:160,age:28,
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rt1',name:'Glúteo',day:days[new Date().getDay()],restSec:90,reviewed:true,note:'',exercises:[cat('e42',3,12),cat('e184',3,15),cat('e72',3,10),cat('e15',3,12),cat('e45',3,15)]}],habits:{water:{},steps:{}}};
  DB.clients=[client]; DB.history={'${CID}':[{id:'h0',date:'2026-12-01T15:00:00.000Z',routineId:'rt1',routineName:'Glúteo',mood:'',exercises:[],doneSets:1,totalSets:1,finishedAt:'2026-12-01T16:00:00.000Z'}]};
  DB.prs={}; DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null;
  CUR.todayWorking=null; CUR.todayDirty=false;
  try{ _wfShownFor=null; _pendingLevelUp=null; }catch(e){}
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood|^wshow_|^work_|^barra_|^lastre_|^wu_|^wuopen_/.test(k)).forEach(k=>localStorage.removeItem(k));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  if(typeof hideClientWelcome==='function')hideClientWelcome();
  if(typeof expandTodayWorkout==='function')expandTodayWorkout();
  return {ok:true,hoja:document.getElementById('m-animo').classList.contains('on')};
}catch(e){return {ok:false,err:e.message};}})()`;
const foto = async nombre => { if (!FOTOS) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.data, 'base64')); };
const TOCA = (sel, txt) => ev(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.replace(/\\s+/g,' ').includes(${JSON.stringify(txt)}));if(!b)return false;b.click();return true;})()`);
const PASO = `JSON.stringify((()=>{const m=document.querySelector('#m-animo .md'), s=document.getElementById('an-saltar');const ch=[...document.querySelectorAll('#an-body .per-chip')];
  const mr=m.getBoundingClientRect();
  return {q:(document.querySelector('#an-body .per-q')||{}).textContent||'',n:ch.length,minH:Math.round(Math.min(...ch.map(c=>c.getBoundingClientRect().height))),
    on:ch.filter(c=>c.getAttribute('aria-pressed')==='true').map(c=>c.dataset.sint).join(','),
    saltar:!!(s.offsetParent),priv:/Esto solo lo ve la app\. Tu coach no\./.test(document.getElementById('an-body').textContent),
    sale:[...m.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>mr.right+1).length,
    boton:(document.querySelector('#an-body .per-go')||{}).textContent||''};})())`;

try {
  // ── P1: la hoja, en claro, oscuro y «Muy grande» ──
  for (const [tema, fs] of [['claro', ''], ['oscuro', ''], ['claro', 'xl']]) {
    const m = await ev(MONTAR(tema, fs)); await sleep(900);
    if (tema === 'claro' && !fs) check('P0 «Empezar» abre «¿Cómo te sientes hoy?»', m && m.ok && m.hoja, JSON.stringify(m));
    await TOCA('#m-animo .mood-btn', 'En mi periodo'); await sleep(500);
    const p = JSON.parse(await ev(PASO));
    const et = tema + (fs ? '+' + fs : '');
    check(`P1 (${et}) «En mi periodo» pregunta «¿Cómo lo llevas hoy?» en la misma hoja`, p.q === '¿Cómo lo llevas hoy?' && p.n === 4, JSON.stringify(p));
    check(`P1 (${et}) casillas ≥ 58 px, «Saltar» escondido, privacidad a la vista`, p.minH >= 58 && !p.saltar && p.priv, `${p.minH} px · saltar ${p.saltar}`);
    check(`P1 (${et}) nada se sale por la derecha`, p.sale === 0, p.sale + ' elementos');
    check(`P1 (${et}) desde «Empezar» el botón dice «Empezar mi entreno»`, p.boton.trim() === 'Empezar mi entreno', p.boton);
    await sleep(300); await foto('p1-' + et);
  }
  await ev(MONTAR('claro', '')); await sleep(900);
  await TOCA('#m-animo .mood-btn', 'En mi periodo'); await sleep(400);
  // ── P2: «Me siento bien» es excluyente ──
  for (const t of ['Cólicos', 'Sin energía']) await TOCA('#an-body .per-chip', t);
  await TOCA('#an-body .per-chip', 'Me siento bien');
  const p2a = JSON.parse(await ev(PASO)).on;
  await TOCA('#an-body .per-chip', 'Flujo abundante');
  const p2b = JSON.parse(await ev(PASO)).on;
  check('P2 «Me siento bien» apaga los síntomas y un síntoma apaga «Me siento bien»', p2a === 'bien' && p2b === 'flujo', p2a + ' → ' + p2b);
  // ── P3: cólicos + sin energía + flujo ──
  for (const t of ['Cólicos', 'Sin energía']) await TOCA('#an-body .per-chip', t);
  await sleep(300); await foto('p3-hoja');
  await TOCA('#an-body .per-go', 'Empezar mi entreno'); await sleep(1500);
  const p3 = JSON.parse(await ev(`JSON.stringify({linea:(document.querySelector('.gm-animo-wrap')||{}).innerText||'',
    ej:GM.routine.exercises.map(e=>e.id+':'+e.sets+(e.hoyTag?':'+e.hoyTag:'')),
    tags:[...document.querySelectorAll('#gm-body .gm-hoy-tag')].map(t=>t.textContent),
    wuCtx:WU_CTX&&WU_CTX.ids, wuMas:[...document.querySelectorAll('#wu-body .wu-ex-row')].filter(r=>/Para los cólicos/.test(r.textContent)).map(r=>r.dataset.wurow),
    cambiarEnMas:[...document.querySelectorAll('#wu-body .wu-ex-row')].filter(r=>/Para los cólicos/.test(r.textContent)&&r.querySelector('.wu-cambiar')).length,
    hoja:document.getElementById('m-animo').classList.contains('on')})`));
  check('P3 la hoja se cierra y el entreno arranca', !p3.hoja);
  check('P3 la línea nombra los síntomas y lo que cambió', /^En mi periodo · cólicos, sin energía y flujo abundante: movilidad en el calentamiento, abdominales opcionales, una serie menos y más descanso, hoy sin Abducción de Cadera en Máquina y la versión sin salto de Sentadilla con Salto\./.test(p3.linea), p3.linea.split('\n')[0]);
  check('P3 a la vista: «Este día no cuenta como estancamiento»', /Este día no cuenta como estancamiento\./.test(p3.linea));
  check('P3 el salto pasa a Sentadilla de Peso Corporal, el abdomen opcional, una serie menos', p3.ej.join(' ') === 'e42:2 e80:2:Sin salto hoy e72:2:Opcional hoy e15:2', p3.ej.join(' '));
  check('P3 las etiquetas del día se ven en el guiado', p3.tags.includes('Sin salto hoy') && p3.tags.includes('Opcional hoy'), p3.tags.join(', '));
  check('P3 el calentamiento suma la movilidad «Para los cólicos», sin «Cambiar» y fuera de su lista editable',
    p3.wuMas.length >= 1 && p3.cambiarEnMas === 0 && p3.wuMas.every(id => !(p3.wuCtx || []).includes(id)), JSON.stringify({ mas: p3.wuMas, ctx: p3.wuCtx }));
  await ev(`gmScrollTop&&gmScrollTop()`); await sleep(300); await foto('p3-linea');
  // ── P4: terminar con lo opcional sin hacer ──
  const p4 = JSON.parse(await ev(`JSON.stringify((()=>{const r=CUR.activeRoutine; r.exercises.forEach((e,ei)=>{ if(e.opcionalHoy) return; for(let si=0;si<(parseInt(e.sets)||3);si++){ localStorage.setItem('done_'+r.id+'_'+ei+'_'+si,'1'); localStorage.setItem('log_'+r.id+'_'+ei+'_'+si+'_reps','10'); localStorage.setItem('log_'+r.id+'_'+ei+'_'+si+'_kg','20'); } });
    gmFinishEarly(); const t=document.getElementById('m-terminar');
    const h=(DB.history['${CID}']||[])[0]||{};
    return {hoja:!!(t&&t.classList.contains('on')),mood:h.mood,ids:(h.exercises||[]).map(e=>e.id).join(','),periodo:(JSON.stringify(DB.history).match(/periodo|c[oó]licos|flujo|moodsint/gi)||[]).join(','),
      sint:localStorage.getItem(Object.keys(localStorage).find(k=>/^moodsint_${CID}_/.test(k))||'')};})())`));
  check('P4 con solo el abdomen opcional sin hacer, NO pregunta «¿Terminas por hoy?»', !p4.hoja);
  check('P4 el historial guarda «dificil» y lo que de verdad hizo (e80, no e184)', p4.mood === 'dificil' && /e80/.test(p4.ids) && !/e184/.test(p4.ids), JSON.stringify(p4));
  check('P4 ni «periodo» ni un síntoma aparecen en el historial (lo lee el coach)', !p4.periodo, p4.periodo);
  check('P4 los síntomas quedan solo en el teléfono', p4.sint === 'colicos,energia,flujo', p4.sint);
  // ── P5: «Me siento bien» sola ──
  await ev(MONTAR('claro', '')); await sleep(900);
  await TOCA('#m-animo .mood-btn', 'En mi periodo'); await sleep(300);
  await TOCA('#an-body .per-chip', 'Me siento bien'); await TOCA('#an-body .per-go', 'Empezar mi entreno'); await sleep(1200);
  const p5 = JSON.parse(await ev(`JSON.stringify({linea:((document.querySelector('.gm-animo-wrap')||{}).innerText||'').split('\\n')[0],
    ej:GM.routine.exercises.map(e=>e.id+':'+e.sets).join(' '),hist:moodDeHoyParaHistorial('${CID}')})`));
  check('P5 «Me siento bien»: rutina completa, igual al plan', p5.ej === 'e42:3 e184:3 e72:3 e15:3 e45:3' && /^En mi periodo: rutina completa\./.test(p5.linea), JSON.stringify(p5));
  check('P5 el historial diría «bien»', p5.hist === 'bien', p5.hist);
  // ── P6: «‹» vuelve al selector ──
  await ev(`(animoAbrir(true),animoElegir('periodo'),1)`); await sleep(400);
  const p6a = JSON.parse(await ev(PASO));
  await ev(`(document.querySelector('#an-body .per-back').click(),1)`); await sleep(300);
  const p6 = await ev(`!!document.querySelector('#an-body .mood-grid')&&!!document.getElementById('an-saltar').offsetParent&&document.getElementById('an-saltar').textContent==='Ahora no'`);
  check('P6 ya entrenando el botón dice «Ajustar mi entreno» y trae lo marcado hoy', p6a.boton.trim() === 'Ajustar mi entreno' && p6a.on === 'bien', JSON.stringify(p6a));
  check('P6 «‹» vuelve a «¿Cómo te sientes hoy?» y «Ahora no» reaparece', p6 === true);
} catch (e) { results.push('❌ FATAL ' + e.message); }

check('cero ventanas del navegador', dialogos.length === 0, dialogos.join(' | '));
check('cero jsErrors', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));
console.log(results.join('\n'));
const malas = results.filter(r => r.startsWith('❌')).length;
console.log(`\n${results.length - malas}/${results.length} ${malas ? '🔴' : 'TODO OK'}`);
if (FOTOS) console.log('fotos en', OUT);
try { ws.close(); } catch {} chrome.kill(); srv.kill();
process.exit(malas ? 1 : 0);
