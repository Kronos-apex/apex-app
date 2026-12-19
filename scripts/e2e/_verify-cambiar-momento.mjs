// _verify-cambiar-momento.mjs — «CAMBIAR» A LA VISTA Y «¿SOLO HOY O SIEMPRE?» EN EL MOMENTO DEL CAMBIO (v822).
//
// Auditoría de experiencia, tanda 2 (opción A). Cambiar un ejercicio (14 de 19 personas, 83 veces al mes) vivía
// dentro de «Más» (3 toques) y si era solo por hoy o para siempre se preguntaba al TERMINAR. Ahora: «Técnica ·
// Cambiar · Me duele · Más» y el selector trae «Solo hoy | Siempre» arriba, con «Solo hoy» marcado. Recorre:
//   C1 las cuatro acciones en orden, ≥ 44 px, sin texto que se salga; 2×2 con «Grande» y «Muy grande»; «Más» sin «Cambiar»
//   C2 un toque en «Cambiar» abre el selector con el nombre del ejercicio y «Solo hoy» marcado
//   C3 «Solo hoy»: el plan no cambia, la respuesta sobrevive a una recarga y el cierre NO vuelve a preguntar
//   C4 «Siempre»: el plan cambia en el momento (solo ese ejercicio) y el siguiente cambio vuelve a «Solo hoy»
//   C5 «Solo hoy» + un reorden: al terminar pregunta SOLO por el orden, y «Siempre» guarda el orden con el
//      ejercicio DEL PLAN (nunca el cambio que fue solo de hoy)
//   C6 el selector del coach no muestra la caja
// y cuenta las ventanas nativas del navegador (tienen que ser 0). Contra v821 sale en rojo (C1, C2, C3f…).
//
// Sin login ni red: la app local con una asesorada INVENTADA.
//   node scripts/e2e/_verify-cambiar-momento.mjs [--fotos]   · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8887, DBG = 9444;
const FOTOS = process.argv.includes('--fotos');
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-cambiar-momento';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/cambiar-' + Date.now(), '--no-first-run',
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
const CID = 'qa-cambiar';
const VIEJO = 'Curl Femoral Tumbado en Máquina';

// Pierna de 3 ejercicios: hip thrust 3 × 12, curl femoral 3 × 15 y abducción 2 × 15 = 8 series.
const MONTAR = tema => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'));
  const wf=document.getElementById('workout-finish'); if(wf) wf.classList.remove('on'); document.body.style.overflow='';
  document.body.classList.toggle('dark', ${tema === 'oscuro'});
  document.documentElement.setAttribute('data-theme','${tema === 'oscuro' ? 'dark' : 'light'}');
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'${CID}',name:'Prueba Cambiar',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:65,height:160,age:30,
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rt1',name:'Pierna',day:days[new Date().getDay()],restSec:90,reviewed:true,note:'',exercises:[cat('e42',3,12),cat('e15',3,15),cat('e45',2,15)]}],habits:{water:{},steps:{}}};
  DB.clients=[client]; DB.history={'${CID}':[]};
  DB.prs={}; DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null;
  CUR.todayWorking=null; CUR.todayDirty=false;
  try{ _wfShownFor=null; _pendingLevelUp=null; }catch(e){}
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
const foto = async nombre => { if (!FOTOS) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.data, 'base64')); };
const FINALIZAR = `(()=>{const b=document.querySelector('#gm-session-actions button[onclick="gmFinishEarly()"]');if(!b)return false;b.click();return true;})()`;
const HOJA = `JSON.stringify((()=>{const m=document.getElementById('m-terminar');const v=id=>{const e=document.getElementById(id);return e?{tx:e.textContent.trim(),vis:!!(e.offsetParent||e.getClientRects().length)}:null;};
  return {on:!!(m&&m.classList.contains('on')),t:v('te-t'),caja:v('te-cambio'),cambio:v('te-cambio-tx')};})())`;
const ESTADO = `JSON.stringify((()=>{const c=DB.clients.find(x=>x.id==='${CID}');let w=null;try{w=JSON.parse(localStorage.getItem('work_rt1')||'null');}catch(e){}
  return {plan:c.routines[0].exercises.map(e=>e.id).join(','),hoy:((CUR.todayWorking||{}).exercises||[]).map(e=>e.id).join(','),
    dc:w&&w.dc||null,toast:(document.getElementById('toast')||{}).textContent||'',picker:document.getElementById('m-picker').classList.contains('on')};})())`;
// Las acciones de un ejercicio: etiquetas en orden, tamaño, si algo se sale del botón y en cuántas filas van.
const ACC = ei => `JSON.stringify((()=>{const b=[...document.querySelectorAll('#gm-ex-${ei} .gm-ex-acc .gm-acc-btn')];
  const r=b.map(x=>x.getBoundingClientRect());
  return {tx:b.map(x=>x.textContent.trim()),minH:Math.round(Math.min(...r.map(x=>x.height))),minW:Math.round(Math.min(...r.map(x=>x.width))),
    sale:b.filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.textContent.trim()),filas:new Set(r.map(x=>Math.round(x.top))).size};})())`;
// Toca «Cambiar» del ejercicio ei, como una persona.
const TOCA_CAMBIAR = ei => ev(`(()=>{const b=[...document.querySelectorAll('#gm-ex-${ei} .gm-acc-btn')].find(x=>x.textContent.trim()==='Cambiar');if(!b)return false;b.click();return true;})()`);
const PICKER = `JSON.stringify((()=>{const m=document.getElementById('pk-modo');const vis=e=>!!(e&&!e.hidden&&(e.offsetParent||e.getClientRects().length));
  return {on:document.getElementById('m-picker').classList.contains('on'),titulo:document.getElementById('pk-title').textContent.trim(),modo:vis(m),
    solo:document.getElementById('pk-solo').getAttribute('aria-checked'),siempre:document.getElementById('pk-siempre').getAttribute('aria-checked')};})())`;
// Elige en el selector la primera opción (la alternativa del coach si la hay) y devuelve su id.
const ELEGIR = `(()=>{const f=[...document.querySelectorAll('#pk-list > div')].find(d=>typeof d.onclick==='function');if(!f)return null;
  const n=(f.querySelector('div[style*="font-weight"]')||f).textContent;const e=DB.exercises.filter(x=>n.includes(x.name)).sort((a,b)=>b.name.length-a.name.length)[0];f.click();return e?e.id:'?';})()`;
const PLAN0 = 'e42,e15,e45';

try {
  // ── C1: «Cambiar» a la vista ──
  let m = await ev(MONTAR('claro'));
  check('C0 montaje: el guiado se pintó con la persona inventada', m?.ok && m?.gm, JSON.stringify(m));
  await ev(`gmAbrirEj(1)`); await sleep(500);
  let a = JSON.parse(await ev(ACC(1)));
  check('C1a las acciones son «Técnica · Cambiar · Me duele · Más», en ese orden', a.tx.join('·') === 'Técnica·Cambiar·Me duele·Más', a.tx.join(' · '));
  check('C1b cada botón mide ≥ 44 px y nada se sale (390 px)', a.minH >= 44 && a.minW >= 44 && !a.sale.length && a.filas === 1, JSON.stringify(a));
  for (const fs of ['lg', 'xl']) {
    await ev(`document.documentElement.setAttribute('data-fs','${fs}')`); await sleep(400);
    a = JSON.parse(await ev(ACC(1)));
    check(`C1c con letra ${fs === 'lg' ? '«Grande»' : '«Muy grande»'}: 2×2 y nada se sale`, a.filas === 2 && !a.sale.length && a.minH >= 44, JSON.stringify(a));
    if (FOTOS) { await ev(`document.querySelector('#gm-ex-1 .gm-ex-acc').scrollIntoView({block:'center'})`); await sleep(300); await foto('acciones-' + fs); }
  }
  await ev(`document.documentElement.removeAttribute('data-fs')`); await sleep(300);
  if (FOTOS) { await ev(`document.querySelector('#gm-ex-1 .gm-ex-acc').scrollIntoView({block:'center'})`); await sleep(300); await foto('acciones-claro'); }
  const mas = await ev(`(()=>{gmEjMas(1);const t=[...document.querySelectorAll('#em-list .oc-op')].map(x=>x.textContent.trim());cm('m-ejmas');return t.join(' | ');})()`);
  check('C1d «Más» ya no trae «Cambiar»: queda el orden', !/Cambiar/.test(mas) && /Hacerlo antes/.test(mas) && /Hacerlo después/.test(mas), mas);
  await sleep(300);

  // ── C2: «Cambiar» abre el selector con «Solo hoy» marcado ──
  check('C2a UN toque en «Cambiar» abre el selector', await TOCA_CAMBIAR(1)); await sleep(700);
  let p = JSON.parse(await ev(PICKER));
  check('C2b el selector nombra el ejercicio que se cambia', p.on && p.titulo === 'Cambiar ' + VIEJO, p.titulo);
  check('C2c «Solo hoy | Siempre» arriba, con «Solo hoy» marcado', p.modo && p.solo === 'true' && p.siempre === 'false', JSON.stringify(p));
  if (FOTOS) await foto('selector-claro');

  // ── C3: «Solo hoy» → el plan no cambia y el cierre no vuelve a preguntar ──
  const nuevo1 = await ev(ELEGIR); await sleep(900);
  let s = JSON.parse(await ev(ESTADO));
  check('C3a elegir aplica el cambio de hoy', !!nuevo1 && s.hoy === `e42,${nuevo1},e45` && !s.picker, JSON.stringify({ nuevo1, hoy: s.hoy, picker: s.picker }));
  check('C3b «Solo hoy»: el plan NO cambió', s.plan === PLAN0, s.plan);
  check('C3c el aviso dice que fue solo por hoy', /Cambiado solo por hoy/.test(s.toast), s.toast);
  check('C3d la respuesta queda en la copia de trabajo (sobrevive a una recarga)', Array.isArray(s.dc) && s.dc.length === 1 && s.dc[0].v === 'e15' && s.dc[0].n === nuevo1, JSON.stringify(s.dc));
  const tras = await ev(`(()=>{CUR.todayWorking=null;const w=_todayWork();return {hoy:w.exercises.map(e=>e.id).join(','),dc:(w.decididos||[]).length};})()`);
  check('C3e al recargar la copia de trabajo vuelve con el cambio y con lo respondido', tras.hoy === `e42,${nuevo1},e45` && tras.dc === 1, JSON.stringify(tras));
  await ev(`renderClientToday(DB.clients[0])`); await sleep(500);
  await MARCA(0, 0); await sleep(400);
  const d3 = dialogos.length;
  await ev(FINALIZAR); await sleep(700);
  let h = JSON.parse(await ev(HOJA));
  check('C3f al terminar sale «¿Terminas por hoy?» SIN volver a preguntar por el cambio', h.on && h.t?.tx === '¿Terminas por hoy?' && !h.caja?.vis, JSON.stringify(h));
  await ev(`document.getElementById('te-ok').click()`); await sleep(1300);
  s = JSON.parse(await ev(ESTADO));
  check('C3g terminado: el plan sigue igual y ninguna ventana del navegador', s.plan === PLAN0 && dialogos.length === d3, JSON.stringify({ plan: s.plan, dialogos: dialogos.slice(d3) }));
  await ev(`closeWorkoutFinish()`); await sleep(600);
  h = JSON.parse(await ev(HOJA));
  check('C3h «Continuar» tampoco pregunta', !h.on, String(h.on));

  // ── C4: «Siempre» → el plan cambia en el momento, solo ese ejercicio ──
  m = await ev(MONTAR('claro'));
  await ev(`gmAbrirEj(1)`); await sleep(400);
  await TOCA_CAMBIAR(1); await sleep(700);
  await ev(`document.getElementById('pk-siempre').click()`); await sleep(200);
  p = JSON.parse(await ev(PICKER));
  check('C4a tocar «Siempre» lo marca', p.siempre === 'true' && p.solo === 'false', JSON.stringify(p));
  if (FOTOS) await foto('selector-siempre-claro');
  const nuevo2 = await ev(ELEGIR); await sleep(900);
  s = JSON.parse(await ev(ESTADO));
  check('C4b «Siempre»: el plan cambió YA, antes de terminar', s.plan === `e42,${nuevo2},e45` && s.hoy === s.plan, JSON.stringify({ plan: s.plan, hoy: s.hoy }));
  check('C4c el aviso dice que quedó para la próxima', /también para la próxima/.test(s.toast), s.toast);
  check('C4d no queda nada anotado como «Solo hoy»', Array.isArray(s.dc) && s.dc.length === 0, JSON.stringify(s.dc));
  // El siguiente cambio vuelve a empezar en «Solo hoy».
  await ev(`gmAbrirEj(2)`); await sleep(400);
  await TOCA_CAMBIAR(2); await sleep(700);
  p = JSON.parse(await ev(PICKER));
  check('C4e el siguiente cambio vuelve a «Solo hoy» («Siempre» no se queda pegado)', p.solo === 'true' && p.siempre === 'false', JSON.stringify(p));
  await ev(`cm('m-picker')`); await sleep(300);
  await MARCA(0, 0); await sleep(400);
  await ev(FINALIZAR); await sleep(700);
  h = JSON.parse(await ev(HOJA));
  check('C4f al terminar no pregunta por el cambio', h.on && !h.caja?.vis, JSON.stringify(h));
  await ev(`document.getElementById('te-no').click()`); await sleep(400);

  // ── C5: «Solo hoy» + un reorden: al terminar pregunta SOLO por el orden, y «Siempre» guarda el orden con el ejercicio del plan ──
  m = await ev(MONTAR('claro'));
  await ev(`gmAbrirEj(1)`); await sleep(400);
  await TOCA_CAMBIAR(1); await sleep(700);
  const nuevo3 = await ev(ELEGIR); await sleep(900);
  await ev(`gmMoveEx(0,1)`); await sleep(700);
  s = JSON.parse(await ev(ESTADO));
  check('C5a hoy: el cambio y el reorden aplicados', s.hoy === `${nuevo3},e42,e45`, s.hoy);
  await MARCA(0, 0); await sleep(400);
  await ev(FINALIZAR); await sleep(700);
  h = JSON.parse(await ev(HOJA));
  check('C5b pregunta SOLO por el orden', h.caja?.vis && h.cambio?.tx === 'Hoy cambiaste el orden de los ejercicios. ¿Y la próxima vez?', h.cambio?.tx);
  await ev(`document.getElementById('te-siempre').click()`); await sleep(200);
  await ev(`document.getElementById('te-ok').click()`); await sleep(1300);
  s = JSON.parse(await ev(ESTADO));
  check('C5c «Siempre» guardó el orden nuevo con el ejercicio DEL PLAN (el cambio era solo de hoy)', s.plan === 'e15,e42,e45', s.plan);
  await ev(`closeWorkoutFinish()`); await sleep(500);

  // ── C6: el selector del coach no muestra «Solo hoy | Siempre» ──
  const coach = await ev(`(()=>{pickerTarget='exclude';try{renderPickerForTarget();}catch(e){}const m=document.getElementById('pk-modo');return m.hidden;})()`);
  check('C6 fuera de un cambio de Hoy, la caja «Solo hoy | Siempre» no sale', coach === true, String(coach));
} catch (e) { results.push('❌ FATAL ' + e.message); }

check('cero ventanas del navegador', dialogos.length === 0, dialogos.join(' | '));
check('cero jsErrors', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));
console.log(results.join('\n'));
const malas = results.filter(r => r.startsWith('❌')).length;
console.log(`\n${results.length - malas}/${results.length} ${malas ? '🔴' : 'TODO OK'}`);
if (FOTOS) console.log('fotos en', OUT);
try { ws.close(); } catch {} chrome.kill(); srv.kill();
process.exit(malas ? 1 : 0);
