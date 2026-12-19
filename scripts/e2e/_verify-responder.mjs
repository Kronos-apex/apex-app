// _verify-responder.mjs — «RESPONDER ENTRENOS» (v825).
//
// Auditoría de experiencia, tanda 3 (reglas y dibujo aprobados por el dueño el 19-dic). El coach responde cada entreno de
// quien paga el coaching con un toque desde su Inicio, y ella lo lee arriba de «Hoy». Recorre, con personas INVENTADAS y
// sin red:
//   R1 cierre: a quien paga el coaching, «Andrés va a ver tu entreno y te responde en «Hoy».»; a un plan app, nada
//   R2 «Hoy»: la respuesta sale como «Andrés te respondió · sobre tu entreno de ayer»; «Responderle» abre Mensajes
//   R3 panel: lo urgente arriba (rojo, sin respuestas armadas) · el plan app no sale · con dolor, sin felicitar · el
//      récord con sus kilos · tocar una respuesta la guarda atada a ESE entreno y la fila se va · «Escribir la mía»
//      sobrevive a que el Inicio se repinte · nada se sale a 360 px ni con letra «Muy grande»
// Con v824 R1-R3 no pueden pasar: no existían.
//
//   node scripts/e2e/_verify-responder.mjs [--fotos]   · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8897, DBG = 9457;
const FOTOS = process.argv.includes('--fotos');
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-responder';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/responder-' + Date.now(), '--no-first-run',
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
const foto = async nombre => { if (!FOTOS) return; const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.data, 'base64')); };
const CID = 'qa-r825';
const LIMPIAR = `['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'));
  const wf=document.getElementById('workout-finish'); if(wf) wf.classList.remove('on'); document.body.style.overflow='';
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));`;
const FUT = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10);
// ── La asesorada: `tier` decide si paga el coaching; `msgs` = su hilo.
const MONTAR_ELLA = (tier, msgs) => `(()=>{try{
  ${LIMPIAR}
  document.documentElement.removeAttribute('data-fs');
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'${CID}',name:'Prueba Respuesta',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:60,height:160,age:28,
    tier:'${tier}',coachName:'Andrés',payments:[{date:'2026-12-01',dueDate:'${FUT}',amount:200000}],
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rt1',name:'Glúteo',day:days[new Date().getDay()],restSec:60,reviewed:true,note:'',exercises:[cat('e42',2,12),cat('e15',2,12)]}],habits:{water:{},steps:{}}};
  const ay=new Date(Date.now()-864e5); ay.setHours(18,0,0,0);
  const hist=[{id:'hY',sessionId:'sY',date:ay.toISOString(),finishedAt:ay.toISOString(),routineId:'rt0',routineName:'Pierna',mood:'',exercises:[],doneSets:6,totalSets:6,totalVol:900}];
  for(let i=0;i<3;i++){ const d=new Date(Date.now()-(i+3)*86400000); hist.push({id:'h'+i,sessionId:'s'+i,date:d.toISOString(),routineId:'rt0',routineName:'Pierna',mood:'',exercises:[],doneSets:6,totalSets:6,totalVol:900}); }
  DB.clients=[client]; DB.history={'${CID}':hist};
  DB.msgs={'${CID}':${msgs}};
  DB.prs={}; DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null;
  CUR.todayWorking=null; CUR.todayDirty=false;
  try{ _wfShownFor=null; }catch(e){}
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood|^wshow_|^work_|^barra_|^lastre_|^gx_lvlup_|^ax_gx|^ax_cnote_seen_/.test(k)).forEach(k=>localStorage.removeItem(k));
  localStorage.setItem('gx_lvlup_${CID}','9'); localStorage.setItem('ax_gxseen_${CID}',JSON.stringify([]));
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  if(typeof hideClientWelcome==='function')hideClientWelcome();
  return {ok:true};
}catch(e){return {ok:false,err:e.message};}})()`;
const EMPEZAR = `(()=>{ if(typeof expandTodayWorkout==='function')expandTodayWorkout();
  const an=document.getElementById('m-animo'); if(an&&an.classList.contains('on')) document.getElementById('an-saltar').click();
  return !!document.getElementById('gm-chk-0-0'); })()`;
const MARCA = (ei, si) => ev(`(()=>{const i=document.querySelector('#gm-set-${ei}-${si} .gm-sinput[data-field="reps"]');
  if(i&&!i.readOnly&&!i.value){i.value='10';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));}
  const k=document.querySelector('#gm-set-${ei}-${si} .gm-sinput[data-field="kg"]');
  if(k&&!k.readOnly&&!k.value){k.value='20';k.dispatchEvent(new Event('input',{bubbles:true}));k.dispatchEvent(new Event('change',{bubbles:true}));}
  const b=document.getElementById('gm-chk-${ei}-${si}');if(b)b.click();if(GM.restTimer)gmSkipRest();return !!b;})()`);
const TERMINAR = async () => { for (const [ei, n] of [[0, 2], [1, 2]]) for (let si = 0; si < n; si++) { await MARCA(ei, si); await sleep(300); } await sleep(1500); };
const CIERRE = `JSON.stringify((()=>{const wf=document.getElementById('workout-finish'), n=document.getElementById('wf-coach');
  const vis=e=>!!(e&&(e.offsetParent||e.getClientRects().length));
  const r=n&&n.getBoundingClientRect(), p=document.getElementById('wf-prs').getBoundingClientRect(), f=document.getElementById('wf-feeling').getBoundingClientRect();
  const inner=wf.querySelector('.wf-inner').getBoundingClientRect();
  return {on:wf.classList.contains('on'),tx:n?n.textContent.replace(/\u00a0/g,' ').trim():'',vis:vis(n&&n.firstElementChild),
    orden:!!(r&&r.top>=p.bottom-1&&r.bottom<=f.top+1),dentro:!!(r&&r.left>=inner.left-1&&r.right<=inner.right+1)};})())`;

// ── El coach: 7 personas inventadas. Mariana con dolor urgente hoy, Juliana con dolor que limita, Valentina con récord,
//    Sara con día difícil, 2 normales y una de plan app (no debe salir).
const MONTAR_COACH = (fs, ancho) => `(()=>{try{
  ${LIMPIAR}
  ${fs ? `document.documentElement.setAttribute('data-fs','${fs}');` : `document.documentElement.removeAttribute('data-fs');`}
  const iso=(dAgo,h)=>{const d=new Date(); d.setDate(d.getDate()-dAgo); d.setHours(h,0,0,0); return d.toISOString();};
  const pay=[{date:iso(10,9).slice(0,10),dueDate:'${FUT}',amount:200000}];
  const ex=(id,n)=>({id,name:n,track:'peso_reps',sets:[{kg:'45',reps:'12',done:true},{kg:'45',reps:'12',done:true}]});
  const ses=(id,dAgo,h,x)=>Object.assign({id,sessionId:id,routineId:'r1',routineName:'Glúteo',date:iso(dAgo,h),finishedAt:iso(dAgo,h),doneSets:24,totalSets:24,mood:'',exercises:[ex('e42','Hip Thrust con Barra')]},x||{});
  const cl=(id,name,x)=>Object.assign({id,name,tier:'premium',payments:pay,createdAt:'2026-06-01T10:00:00.000Z',routines:[{id:'r1',name:'Glúteo',exercises:[{id:'e42',name:'Hip Thrust con Barra',sets:3,reps:'8-12'}]}]},x||{});
  DB.clients=[
    cl('qa-v','Valentina Ruiz'),
    cl('qa-j','Juliana Gómez',{painCare:[{id:'pj',area:'hombro',side:'derecha',level:2,exId:'e53',exName:'Elevaciones Laterales',at:iso(1,7),triaje:2,motivo:'limita',flags:[],limita:'algo',inicio:'entrenando'}]}),
    cl('qa-m','Mariana López',{phone:'300 123 4567',painCare:[{id:'pm',area:'rodilla',side:'izquierda',level:3,at:iso(0,8),triaje:4,motivo:'bandera_urgente',flags:['U3'],limita:'no_puedo',inicio:'traumatismo'}]}),
    cl('qa-s','Sara Pérez'), cl('qa-k','Karen Díaz'), cl('qa-l','Laura Mora'),
    cl('qa-a','Plan App',{tier:'app'}),
  ];
  DB.history={
    'qa-v':[ses('v2',1,18,{prs:[{name:'Hip Thrust con Barra',val:45,unit:'kg',reps:12,isNew:false}]}),ses('v1',3,18),ses('v0',4,18)],
    'qa-j':[ses('j1',1,7,{routineName:'Brazo y abdomen',doneSets:33,totalSets:33})],
    'qa-s':[ses('s1',1,17,{mood:'dificil',doneSets:21,totalSets:21,routineName:'Pierna'}),ses('s0',3,17)],
    'qa-k':[ses('k1',1,9),ses('k0',8,9)], 'qa-l':[ses('l1',1,10,{doneSets:20})], 'qa-a':[ses('a1',1,9)],
  };
  // Récords de ayer de Valentina (coaching) y de Plan App (sin coaching): el pulso de Pendientes los ve a los dos.
  const rec={e42:{val:45,unit:'kg',reps:12,kg:45,date:iso(1,18),name:'Hip Thrust con Barra'}};
  DB.msgs={}; DB.prs={'qa-v':JSON.parse(JSON.stringify(rec)),'qa-a':JSON.parse(JSON.stringify(rec))};
  CUR.loggedAs='coach'; CUR.clientId=null;
  showScreen('s-coach'); gp('p-home',document.getElementById('sbi-home'),'Inicio'); renderHome();
  return {ok:true,n:(_respLista||[]).length};
}catch(e){return {ok:false,err:e.message};}})()`;
const PANEL = `JSON.stringify((()=>{const el=document.getElementById('h-resp'); const vis=e=>!!(e&&(e.offsetParent||e.getClientRects().length));
  const filas=[...el.querySelectorAll('[data-resp]')].map(f=>({key:f.dataset.resp,urg:f.classList.contains('resp-urg'),
    tx:f.textContent.replace(/\\s+/g,' ').trim(),ops:[...f.querySelectorAll('.resp-op')].map(b=>b.textContent.trim()),
    chip:(f.querySelector('.resp-chip')||{}).textContent||'',meta:(f.querySelector('.resp-meta')||{}).textContent||'',
    tel:(f.querySelector('a[href^="tel:"]')||{}).getAttribute?f.querySelector('a[href^="tel:"]').getAttribute('href'):''}));
  const sale=[...el.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX!=='auto').map(e=>e.className).slice(0,4);
  const chicos=[...el.querySelectorAll('.resp-op,.resp-mia,.resp-mas,.resp-urg .btn')].filter(b=>b.getBoundingClientRect().height<43.5).map(b=>b.textContent.trim().slice(0,20));
  const card=el.getBoundingClientRect();
  return {vis:vis(el),titulo:(el.querySelector('.ctitle')||{}).textContent||'',sub:(el.querySelector('.resp-sub')||{}).textContent||'',
    filas,mas:(el.querySelector('.resp-mas')||{}).textContent||'',sale,chicos,ancho:Math.round(card.width),vw:innerWidth,
    antesDePend:!!(document.getElementById('h-pend')&&el.compareDocumentPosition(document.getElementById('h-pend'))&Node.DOCUMENT_POSITION_FOLLOWING)};})())`;

try {
  // ── R1: la línea del coach en el cierre ──
  for (const [tier, debe] of [['premium', true], ['app', false]]) {
    const m = await ev(MONTAR_ELLA(tier, '[]')); await sleep(900);
    const g = await ev(EMPEZAR); await sleep(500);
    if (tier === 'premium') check('R0 la rutina de hoy arranca', m && m.ok && g, JSON.stringify(m));
    await TERMINAR();
    const c = JSON.parse(await ev(CIERRE));
    if (debe) {
      check('R1a con coaching: «Andrés va a ver tu entreno y te responde en «Hoy».»', c.on && c.vis && c.tx === 'Andrés va a ver tu entreno y te responde en «Hoy».', JSON.stringify(c));
      check('R1b entre «Lo mejor de hoy» y «¿Cómo te sentiste hoy?», sin salirse', c.vis && c.orden && c.dentro, JSON.stringify(c));
      await ev(`(()=>{const n=document.getElementById('wf-coach');if(n&&n.firstElementChild)n.scrollIntoView({block:'center'});return 1;})()`); await sleep(300); await foto('r1-cierre');
    } else check('R1c plan app (sin coaching): no se le promete respuesta', c.on && !c.vis && c.tx === '', JSON.stringify(c));
  }
  // ── R2: la respuesta en «Hoy» ──
  const msg = `[coachRespuestaMsg('¡Bien hecho, Prueba! Pierna completo: 6 de 6 series 👏','sY',new Date())]`;
  await ev(MONTAR_ELLA('premium', msg)); await sleep(900);
  const h = JSON.parse(await ev(`JSON.stringify((()=>{const c=document.querySelector('#cn-coach-note [data-cnote-ses]');
    return {hay:!!c,tit:c?c.firstElementChild.textContent.replace(/\\s+/g,' ').trim():'',txt:c?c.children[1].textContent:'',bt:c?[...c.querySelectorAll('button')].map(b=>b.textContent.trim()):[]};})())`));
  check('R2a «Andrés te respondió · sobre tu entreno de ayer» arriba de «Hoy»', h.hay && /Andrés te respondió · sobre tu entreno de ayer$/.test(h.tit) && /Pierna completo/.test(h.txt), JSON.stringify(h));
  check('R2b botones «Responderle» y «Entendido»', JSON.stringify(h.bt) === '["Responderle","Entendido"]', JSON.stringify(h.bt));
  await ev(`(()=>{const c=document.querySelector('#cn-coach-note [data-cnote-ses]');if(c)c.scrollIntoView({block:'start'});return 1;})()`); await sleep(300);
  await foto('r2-hoy');
  await ev(`document.querySelector('#cn-coach-note [data-cnote-ses] .btn.bp').click()`); await sleep(700);
  const r2 = JSON.parse(await ev(`JSON.stringify({tab:(document.querySelector('#s-client .cnp.on')||{}).id,nota:document.getElementById('cn-coach-note').innerHTML.trim().length,visto:+localStorage.getItem('ax_cnote_seen_${CID}')>0})`));
  check('R2c «Responderle» abre Mensajes y la aparta de «Hoy»', r2.tab === 'cn-messages' && r2.nota === 0 && r2.visto, JSON.stringify(r2));

  // ── R3: el panel del coach ──
  for (const [fs, ancho] of [['', 390], ['', 360], ['xl', 360]]) {
    await send('Emulation.setDeviceMetricsOverride', { width: ancho, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(300);
    const m = await ev(MONTAR_COACH(fs, ancho)); await sleep(900);
    const et = (fs || 'normal') + '-' + ancho;
    let p = JSON.parse(await ev(PANEL));
    check(`R3 (${et}) sin desbordes y todo lo que se toca de 44 px o más`, p.vis && !p.sale.length && !p.chicos.length && p.ancho <= p.vw, JSON.stringify({ sale: p.sale, chicos: p.chicos, ancho: p.ancho }));
    if (fs || ancho !== 390) { await ev(`document.getElementById('h-resp').scrollIntoView({block:'start'})`); await sleep(200); await foto('r3-panel-' + et); continue; }
    const pend0 = await ev(`(document.getElementById('h-pend')||{}).textContent||''`);
    // CONTROL: el récord de Plan App (sin coaching) SÍ sale en Pendientes; el de Valentina no, porque ya va en su respuesta.
    check('R3k Pendientes: el récord de quien no tiene coaching sigue; el de Valentina no se repite', /Plan App/.test(pend0) && /récord/i.test(pend0) && !/Valentina/.test(pend0), pend0.slice(0, 200));
    check('R3a «Responder entrenos» va antes de Pendientes, con su línea de cuántos y cuánto tiempo', m.ok && p.vis && p.titulo === 'Responder entrenos' && p.antesDePend && /^De (ayer|hoy y ayer|hoy) · 6 sin responder · unos 5 minutos$/.test(p.sub), JSON.stringify({ m, sub: p.sub, antes: p.antesDePend }));
    const f0 = p.filas[0];
    check('R3b lo urgente arriba, en rojo, sin respuestas armadas, con «Llamar»', f0 && f0.urg && /Mariana · urgente/.test(f0.tx) && /urgencias hoy/.test(f0.tx) && !f0.ops.length && f0.tel === 'tel:3001234567', JSON.stringify(f0));
    check('R3c el plan app no sale y quedan 3 a la vista con «Ver 3 más»', !p.filas.some(f => /Plan/.test(f.tx)) && p.filas.length === 3 && p.mas === 'Ver 3 más', JSON.stringify(p.filas.map(f => f.key)) + ' ' + p.mas);
    await ev(`document.querySelector('#h-resp .resp-mas').click()`); await sleep(300);
    p = JSON.parse(await ev(PANEL));
    const J = p.filas.find(f => /Juliana/.test(f.tx)), V = p.filas.find(f => /Valentina/.test(f.tx)), S = p.filas.find(f => /Sara/.test(f.tx));
    check('R3d con dolor que limita: «Le dolió el hombro», «sin felicitar» y ninguna «¡Bien hecho!»', J && J.chip === 'Le dolió el hombro' && /sin felicitar/.test(J.meta) && J.ops.length >= 2 && J.ops.every(o => !/Bien hecho/.test(o)), JSON.stringify(J));
    // Las filas de abajo salen plegadas: «Ver respuestas» las abre.
    await ev(`[...document.querySelectorAll('#h-resp [data-resp]')].filter(f=>/Valentina|Sara/.test(f.textContent)).forEach(f=>{const b=f.querySelector('.resp-ver');if(b)b.click();})`); await sleep(300);
    p = JSON.parse(await ev(PANEL));
    const V2 = p.filas.find(f => /Valentina/.test(f.tx)), S2 = p.filas.find(f => /Sara/.test(f.tx));
    check('R3e el récord con sus kilos: «Récord en Hip Thrust: 45 kg × 12»', V2 && V2.ops.some(o => o === '¡Bien hecho, Valentina! Récord en Hip Thrust: 45 kg × 12 👏'), JSON.stringify(V2 && V2.ops));
    check('R3f día difícil: chip «Día difícil» y la respuesta lo nombra', S2 && S2.chip === 'Día difícil' && S2.ops.some(o => /el día estaba pesado/.test(o)), JSON.stringify(S2));
    await ev(`document.getElementById('h-resp').scrollIntoView({block:'start'})`); await sleep(200); await foto('r3-panel-abierto');
    // Tocar una respuesta la envía, atada a ESE entreno, y la fila se va.
    const env = JSON.parse(await ev(`(async()=>{const f=[...document.querySelectorAll('#h-resp [data-resp]')].find(x=>/Valentina/.test(x.textContent));
      const b=[...f.querySelectorAll('.resp-op')].find(x=>/Récord en Hip Thrust/.test(x.textContent)); const t=b.textContent.trim(); b.click();
      await new Promise(r=>setTimeout(r,800)); const L=(DB.msgs['qa-v']||[]); const u=L[L.length-1]||{};
      return JSON.stringify({t,txt:u.text,ses:u.note&&u.note.ses,from:u.from,sigue:[...document.querySelectorAll('#h-resp [data-resp]')].some(x=>/Valentina/.test(x.textContent)),
        toast:(document.getElementById('toast')||{}).textContent,pend:(document.getElementById('h-pend')||{}).textContent||''});})()`));
    check('R3g tocar la respuesta la guarda en su hilo atada a ese entreno y la fila se va', env.txt === env.t && env.ses === 'v2' && env.from === 'coach' && !env.sigue && /Enviado a Valentina/.test(env.toast), JSON.stringify(env));
    check('R3h ya respondido, Pendientes no vuelve a pedir felicitar ese récord (y el de Plan App sigue)', !/Valentina/.test(env.pend) && /Plan App/.test(env.pend), env.pend.slice(0, 200));
    // «Escribir la mía»: el Inicio se repinta (el poll) mientras escribe, y el texto sigue ahí.
    const mia = JSON.parse(await ev(`(async()=>{const f=[...document.querySelectorAll('#h-resp [data-resp]')].find(x=>/Karen/.test(x.textContent));
      const ver=f.querySelector('.resp-ver'); if(ver){ver.click(); await new Promise(r=>setTimeout(r,200));}
      const g=[...document.querySelectorAll('#h-resp [data-resp]')].find(x=>/Karen/.test(x.textContent)); g.querySelector('.resp-mia').click();
      await new Promise(r=>setTimeout(r,200)); const ta=document.querySelector('#h-resp textarea.resp-ta'); const foco=document.activeElement===ta;
      ta.value='Karen, buen regreso, prueba de la mía'; ta.dispatchEvent(new Event('input',{bubbles:true}));
      renderHome(); await new Promise(r=>setTimeout(r,300));
      const ta2=document.querySelector('#h-resp textarea.resp-ta'); const sigue=!!ta2&&ta2.value==='Karen, buen regreso, prueba de la mía'; const foco2=document.activeElement===ta2;
      ta2.closest('[data-resp]').querySelector('.resp-ta-bt .btn.bp').click(); await new Promise(r=>setTimeout(r,800));
      const L=DB.msgs['qa-k']||[]; const u=L[L.length-1]||{};
      return JSON.stringify({foco,sigue,foco2,txt:u.text,ses:u.note&&u.note.ses});})()`));
    check('R3i «Escribir la mía» abre la caja con el teclado y sobrevive a que el Inicio se repinte (texto y teclado)', mia.foco && mia.sigue && mia.foco2, JSON.stringify(mia));
    check('R3j «Enviar» guarda la suya atada a ese entreno', mia.txt === 'Karen, buen regreso, prueba de la mía' && mia.ses === 'k1', JSON.stringify(mia));
  }
} catch (e) { results.push('❌ FATAL ' + e.message); }

check('cero ventanas del navegador', dialogos.length === 0, dialogos.join(' | '));
check('cero jsErrors', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));
console.log(results.join('\n'));
const malas = results.filter(r => r.startsWith('❌')).length;
console.log(`\n${results.length - malas}/${results.length} ${malas ? '🔴' : 'TODO OK'}`);
if (FOTOS) console.log('fotos en', OUT);
try { ws.close(); } catch {} chrome.kill(); srv.kill();
process.exit(malas ? 1 : 0);
