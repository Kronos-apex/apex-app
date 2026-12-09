// _verify-cmtynudge.mjs — ADOPCIÓN A2: la PUERTA a Comunidad desde «Hoy» (2026-07-25).
// Dato que lo motiva: 23 personas en el directorio del gym, 6 con perfil → 17 nunca pasaron del
// opt-in. La prueba social de A1 solo la ve quien YA abrió la pestaña; esta tarjeta invita desde
// «Hoy», que sí visitan a diario. Verifica los candados del motor puro `communityNudgeEligible`
// (nunca a quien ya tiene perfil · nunca a un cuarto vacío · solo tras entreno real · silencio
// que se respeta), que la tarjeta NO empuja el entreno bajo el pliegue, que cede el turno al
// banner «Comparte AVI» y que un apodo hostil se escapa. Sin login ni red: la SONDA se inyecta
// en localStorage y `cmtyAdoptionProbe` se espía. Aserciones duras (exit 1) + shots claro/oscuro.
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const PORT = 8811, OUT = 'C:/Users/KRONOS/AppData/Local/Temp/avi-design';
try { mkdirSync(OUT, { recursive: true }); } catch {}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--remote-debugging-port=9329', '--user-data-dir=' + process.env.TEMP + '/cmtynudge-' + Date.now(), '--no-first-run', '--window-size=390,844', `http://localhost:${PORT}/`]);
async function fp() { for (let i = 0; i < 120; i++) { try { const t = await (await fetch('http://localhost:9329/json/list')).json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('no page'); }
const page = await fp(); const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map(); const jsErrors = [];
ws.on('message', d => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) { const { resolve } = pend.get(m.id); pend.delete(m.id); resolve(m.result); } if (m.method === 'Runtime.exceptionThrown') jsErrors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text || 'exception'); });
const send = (m, p = {}) => new Promise(res => { const i = id++; pend.set(i, { resolve: res }); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.value; };
const waitFor = async (e, ms = 45000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(e)) return true; await sleep(400); } return false; };
await new Promise(r => ws.on('open', r)); await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await waitFor(`!!document.getElementById('s-login') && typeof renderCommunityNudge==='function' && typeof communityNudgeEligible==='function' && typeof communityProbeStale==='function' && !document.getElementById('avi-loading')`);
await sleep(2000);

// La sonda REAL pega a Supabase; aquí se espía para no tocar la red y para poder afirmar CUÁNDO
// se dispara (stale sí, fresca no). Se sustituye la global (script clásico → propiedad de window).
await ev(`(()=>{window.__probes=0;window.cmtyAdoptionProbe=async()=>{window.__probes++;};return typeof cmtyAdoptionProbe;})()`);

// Base: asesorado con historial en días PASADOS (para que «Hoy» no colapse en «ya entrenaste»).
// n = sesiones FINALIZADAS. probe = la sonda cacheada tal cual la escribiría la capa de red.
// P0 (2026-07-26): la sonda y el silencio son de UNA PERSONA, no del aparato — sus claves llevan
// el uid del dueño (`cmtyLocalKey`). El uid de sesión lo fija `_enterAuthSession` en el login real;
// aquí se fija igual, porque «Hoy» lo lee de forma SÍNCRONA para saber qué sonda le corresponde.
// Los nombres van literales a propósito: si el esquema de claves cambia, este harness debe ponerse
// ROJO y obligar a pensarlo, no seguirle la corriente al código.
const QAUID = 'u-qa-nudge';
const K_PROBE = 'ax_cmty_probe_' + QAUID;
const K_SNOOZE = 'ax_cmtynudge_' + QAUID;

const RESET = (n, probe) => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  if(typeof setTheme==='function')setTheme('light');
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  _authUid='${QAUID}'; if(typeof CMTY!=='undefined')CMTY.uid=null;
  try{ localStorage.removeItem('${K_SNOOZE}'); localStorage.removeItem('ax_sharesnooze'); }catch(e){}
  localStorage.setItem('${K_PROBE}', ${JSON.stringify(JSON.stringify(probe))});
  window.__probes=0;
  showScreen('s-client');
  document.querySelectorAll('#s-client .cnp').forEach(p=>p.classList.remove('on'));
  const tod=document.getElementById('cn-today'); if(tod)tod.classList.add('on');
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const client={id:'ct1',name:'Camilo',sex:'M',level:'Intermedio',goal:'Ganar músculo',days:3,
    routines:[{id:'r1',day:days[new Date().getDay()],name:'Empuje',restSec:90,exercises:[{id:'e1',name:'Sentadilla',muscle:'Pierna',type:'Compuesto',sets:4,reps:'10'}]}],
    habits:{water:{},steps:{}}};
  DB.clients=[client];
  const mk=(daysAgo)=>{const d=new Date();d.setDate(d.getDate()-daysAgo);d.setHours(18,0,0,0);const iso=d.toISOString();
    return {id:'h'+daysAgo,sessionId:'s'+daysAgo,routineId:'rX',routineName:'Empuje',date:iso,startedAt:iso,finishedAt:iso,totalVol:4000,doneSets:12,totalSets:12,exercises:[]};};
  const N=${n}; const hist=[]; for(let i=0;i<N;i++)hist.push(mk(2+i*2));
  DB.history={ct1:hist};
  CUR.clientId='ct1'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayWorking=null;
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  return 'ok';
}catch(e){return 'err:'+e.message+' | '+((e.stack||'').split('\\n')[1]||'');}})()`;

// F3: la pertenencia la marca el SERVIDOR (`gym`), ya no se deduce de `is_private`.
const gym = (h) => ({ handle: h, avatar_url: null, is_private: true, gym: true });
const AV = 'https://eoebhrxbokyllqalyecj.supabase.co/storage/v1/object/public/avatars/x/a.jpg';
const gymConFoto = (h) => ({ handle: h, avatar_url: AV, is_private: true, gym: true });
const gymPublico = (h) => ({ handle: h, avatar_url: null, is_private: false, gym: true });
const extranoPublico = (h) => ({ handle: h, avatar_url: null, is_private: false });
const FRESH = list => ({ hasProfile: false, peers: list.length, list, at: Date.now() });
const PEERS3 = FRESH([gym('Salomón'), gym('Andrea'), gym('Nadia')]);

const results = [];
const check = (n, c, x = '') => { results.push((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
const cardState = `(()=>{const el=document.getElementById('cn-cmty-nudge');const sh=document.getElementById('cn-share');
  const t=el?el.innerText.replace(/\\s+/g,' ').trim():'';const btns=el?[...el.querySelectorAll('button')].map(b=>b.textContent.trim()):[];
  return {disp:el?el.style.display:'?',len:el?el.innerHTML.trim().length:-1,txt:t,btns:btns,
          share:sh?sh.style.display:'?',nudgeOn:(typeof CMTY!=='undefined')?!!CMTY.nudgeOn:null};})()`;

// N1: engagement insuficiente (2 finalizadas) → la puerta NO se abre todavía.
console.log('  setup(2, 3 peers):', await ev(RESET(2, PEERS3))); await sleep(400);
const n1 = await ev(cardState);
check('N1 con 2 sesiones finalizadas la tarjeta NO sale', n1.disp === 'none' && n1.len === 0 && n1.nudgeOn === false, JSON.stringify(n1));

// N2: 3 finalizadas + 3 personas visibles → tarjeta con nombres reales y 2 acciones.
console.log('  setup(3, 3 peers):', await ev(RESET(3, PEERS3))); await sleep(400);
const n2 = await ev(cardState);
check('N2 con 3 sesiones y 3 personas → tarjeta con nombres del gym + «Ver a mi gente» + «Ahora no»',
  n2.disp === 'block' && /Andrea/.test(n2.txt) && /de tu gym ya están aquí/.test(n2.txt) &&
  n2.btns.some(b => /Ver a mi gente/.test(b)) && n2.btns.some(b => /Ahora no/.test(b)) && n2.nudgeOn === true, JSON.stringify(n2));

// N2-bis: con la puerta abierta, el banner «Comparte AVI» CEDE el turno (no se apilan 2 pedidos).
check('N2-bis el banner «Comparte AVI» cede el turno mientras la puerta está abierta', n2.share === 'none', JSON.stringify({ share: n2.share }));

// N3: la tarjeta va al FINAL de «Hoy» — jamás por encima del entreno (R1.6).
const n3 = await ev(`(()=>{const p=document.getElementById('cn-today');const ids=[...p.children].map(c=>c.id);
  return {ids:ids,nudge:ids.indexOf('cn-cmty-nudge'),body:ids.indexOf('cn-today-body'),share:ids.indexOf('cn-share'),head:ids.indexOf('cn-today-head')};})()`);
check('N3 la tarjeta va DESPUÉS del entreno y antes de «Comparte AVI» (no empuja el entreno)',
  n3.nudge > n3.body && n3.nudge > n3.head && n3.share > n3.nudge, JSON.stringify(n3));

// Shots con la tarjeta a la vista (vive al final de «Hoy», dentro de un scroller interno).
const shotIV = async n => {
  await ev(`(()=>{const c=document.getElementById('cn-cmty-nudge');if(c)c.scrollIntoView({block:'center'});})()`);
  await sleep(350);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}/${n}.png`, Buffer.from(r.data, 'base64')); console.log('  shot', n);
};
await ev(`typeof setTheme==='function' && setTheme('light')`); await sleep(300); await shotIV('cmty-nudge-claro');
await ev(`typeof setTheme==='function' && setTheme('dark')`); await sleep(300); await shotIV('cmty-nudge-oscuro');
await ev(`typeof setTheme==='function' && setTheme('light')`); await sleep(300);

// N4: quien YA tiene perfil no vuelve a ver la invitación — y el banner de compartir recupera su
// turno (la cesión es condicional, no una muerte silenciosa del otro banner).
console.log('  setup(9, ya tiene perfil):', await ev(RESET(9, { hasProfile: true, peers: 0, list: [], at: Date.now() }))); await sleep(400);
const n4 = await ev(cardState);
check('N4 a quien YA tiene perfil no se le invita (y «Comparte AVI» recupera su turno)',
  n4.disp === 'none' && n4.len === 0 && n4.share === 'block', JSON.stringify(n4));

// N5: cero personas visibles → no se manda a nadie a un cuarto vacío.
console.log('  setup(9, 0 peers):', await ev(RESET(9, FRESH([])))); await sleep(400);
const n5 = await ev(cardState);
check('N5 sin nadie a quien ver, la tarjeta NO sale (cuarto vacío)', n5.disp === 'none' && n5.len === 0, JSON.stringify(n5));

// N6: «Ahora no» oculta, pospone ~30 días y devuelve el turno al banner de compartir.
console.log('  setup(9, 3 peers):', await ev(RESET(9, PEERS3))); await sleep(400);
// §P3: antes esta línea llamaba TAMBIÉN a `renderShareBanner`, o sea ejecutaba el paso que le
// faltaba a la app — el check habría pasado con el bug vivo. Ahora solo se toca «Ahora no».
await ev(`dismissCmtyNudge();`); await sleep(250);
const n6 = await ev(`(()=>{const el=document.getElementById('cn-cmty-nudge');const sh=document.getElementById('cn-share');
  const s=parseInt(localStorage.getItem('${K_SNOOZE}'))||0;return {disp:el?el.style.display:'?',len:el?el.innerHTML.trim().length:-1,
  days:Math.round((s-Date.now())/86400000),share:sh?sh.style.display:'?'};})()`);
check('N6 «Ahora no» oculta, pospone ~30 días y devuelve el turno a «Comparte AVI»',
  n6.disp === 'none' && n6.len === 0 && n6.days >= 29 && n6.days <= 31 && n6.share === 'block', JSON.stringify(n6));

// N6-bis: el silencio se respeta en el siguiente render, y se vence solo.
await ev(`renderClientToday(DB.clients[0]);`); await sleep(300);
const n6b = await ev(cardState);
await ev(`(()=>{localStorage.setItem('${K_SNOOZE}',String(Date.now()-86400000));renderClientToday(DB.clients[0]);})()`); await sleep(300);
const n6c = await ev(cardState);
check('N6-bis el silencio persiste al repintar y vence solo al expirar', n6b.disp === 'none' && n6c.disp === 'block', JSON.stringify({ silencio: n6b.disp, vencido: n6c.disp }));

// N7: apodo hostil → texto ESCAPADO, sin ejecutar nada (mismo candado que A1).
const XSS = FRESH([gym('<img src=x onerror=window.__xss=1>'), gym('Salomón')]);
console.log('  setup(9, xss):', await ev(RESET(9, XSS))); await sleep(400);
const n7 = await ev(`(()=>{const el=document.getElementById('cn-cmty-nudge');return {html:el?el.innerHTML:'',xss:!!window.__xss,imgs:el?el.querySelectorAll('img[onerror]').length:-1};})()`);
check('N7 un apodo hostil se escapa (sin <img onerror> inyectado ni ejecución)',
  !n7.xss && n7.imgs === 0 && /&lt;img/.test(n7.html), JSON.stringify({ xss: n7.xss, imgs: n7.imgs }));

// N8: «Ver a mi gente» lleva de verdad a la pestaña Comunidad (con su pestaña marcada).
console.log('  setup(9, 3 peers) nav:', await ev(RESET(9, PEERS3))); await sleep(400);
await ev(`(()=>{window.__rc=0;window.renderCommunity=()=>{window.__rc++;};})()`);
await ev(`cmtyNudgeGo()`); await sleep(400);
// v710: Comunidad salió de la barra y vive dentro de Progreso, así que la pestaña marcada es «Progreso».
const n8 = await ev(`(()=>{const p=document.getElementById('cn-community');const tab=document.querySelector('.cntab[data-cn="cn-history"]');
  return {panel:!!(p&&p.classList.contains('on')),tab:!!(tab&&tab.classList.contains('on')),rc:window.__rc};})()`);
check('N8 «Ver a mi gente» abre Comunidad (panel + «Progreso» marcada + render)',
  n8.panel && n8.tab && n8.rc >= 1, JSON.stringify(n8));

// N9: la sonda pega a la red 1×/día — fresca no dispara, vieja sí.
console.log('  setup(9, sonda fresca):', await ev(RESET(9, PEERS3))); await sleep(400);
const p1 = await ev(`window.__probes`);
await ev(`(()=>{const p=JSON.parse(localStorage.getItem('${K_PROBE}'));p.at=Date.now()-30*3600000;localStorage.setItem('${K_PROBE}',JSON.stringify(p));renderClientToday(DB.clients[0]);})()`); await sleep(400);
const p2 = await ev(`window.__probes`);
check('N9 la sonda no pega a la red con caché fresca y sí cuando caduca (24h)', p1 === 0 && p2 >= 1, JSON.stringify({ fresca: p1, caducada: p2 }));

// N10: sin sonda (primer arranque) → nada se pinta y se pide la sonda; nunca se invita a ciegas.
await ev(`(()=>{localStorage.removeItem('${K_PROBE}');window.__probes=0;renderClientToday(DB.clients[0]);})()`); await sleep(400);
const n10 = await ev(`(()=>{const el=document.getElementById('cn-cmty-nudge');return {disp:el?el.style.display:'?',probes:window.__probes};})()`);
check('N10 sin sonda no se invita a ciegas, pero se va a buscar el dato', n10.disp === 'none' && n10.probes >= 1, JSON.stringify(n10));

// N11: la píldora flotante «Instalar app» NO puede tapar el CTA. Se mide con hit-testing REAL en
// el viewport de 390×844 (`elementFromPoint`), no con una captura full-page: `position:fixed`
// miente con `captureBeyondViewport` y ya generó una falsa alarma en A1.
console.log('  setup(9, 3 peers) hit-test:', await ev(RESET(9, PEERS3))); await sleep(400);
const n11 = await ev(`(()=>{
  // §P3: si el banner estuviera oculto, este check pasaría EN VACÍO (nada que pudiera tapar).
  // Se fuerza visible y se afirma que existe, para que la prueba sea de verdad.
  const bn0=document.getElementById('install-banner');
  if(bn0){ bn0.classList.remove('hide'); bn0.style.display='flex'; }
  const c=document.getElementById('cn-cmty-nudge'); if(c)c.scrollIntoView({block:'center'});
  const btn=[...document.querySelectorAll('#cn-cmty-nudge button')].find(b=>/Ver a mi gente/.test(b.textContent));
  if(!btn) return {err:'sin boton'};
  const r=btn.getBoundingClientRect();
  const hit=document.elementFromPoint(Math.round(r.left+r.width/2), Math.round(r.top+r.height/2));
  const bn=document.getElementById('install-banner');
  const br=(bn&&getComputedStyle(bn).display!=='none')?bn.getBoundingClientRect():null;
  return {hayBanner:!!bn, bannerVisible:!!br, btn:[Math.round(r.top),Math.round(r.bottom)],
          banner:br?[Math.round(br.top),Math.round(br.bottom)]:null,
          hitEsBoton:!!(hit&&(hit===btn||btn.contains(hit))), solapa:!!(br&&br.top<r.bottom&&br.bottom>r.top)};})()`);
// v781: la píldora «Instalar app» se fue; queda el hit-test de que NADA tapa el botón
check('N11 nada tapa «Ver a mi gente» (hit-test real; la píldora flotante se fue en v781)',
  n11.hayBanner === false && n11.hitEsBoton === true, JSON.stringify(n11));

// N12 (F3): un compañero de gym que se hizo PÚBLICO cuenta como del gym. En prod ese es el CASO
// REAL: el único perfil público del gimnasio es el coach, y la línea lo escondía. Y un público que
// NO es del gym sigue sin colarse.
console.log('  setup(9, publico del gym + privado + extraño):',
  await ev(RESET(9, FRESH([gymPublico('Andres'), gym('Salomón'), extranoPublico('Desconocido')])))); await sleep(400);
const n12 = await ev(cardState);
check('N12 el compañero PÚBLICO del gym cuenta, y el desconocido público no se cuela',
  n12.disp === 'block' && /Andres/.test(n12.txt) && /Salomón/.test(n12.txt) &&
  !/Desconocido/.test(n12.txt) && /de tu gym ya están aquí/.test(n12.txt), JSON.stringify(n12));

// ── N13 (F7): la puerta se CIERRA al cruzarla. Antes, tras crear el perfil la tarjeta seguía en
// pantalla invitando a algo ya hecho: nada repinta «Hoy» (cnTodayGuard solo deja una vez al día).
console.log('  setup(9, 3 peers) para F7:', await ev(RESET(9, PEERS3))); await sleep(400);
const n13a = await ev(cardState);
// Se ejecuta el opt-in REAL (`cmtyCreateProfile`), no un atajo: se inyecta el formulario que la
// función lee y un cliente falso que acepta el insert y luego devuelve el perfil. Si alguien
// quita el repintado de esa función, este check DEBE ponerse rojo (§P3: probar el código, no el harness).
await ev(`(()=>{
  const mk=(id,tag)=>{let e=document.getElementById(id); if(!e){e=document.createElement(tag||'input');e.id=id;document.body.appendChild(e);} return e;};
  const h=mk('cmty-handle'); h.value='YoMismo';
  mk('cmty-ck-consent').type='checkbox'; document.getElementById('cmty-ck-consent').checked=true;
  mk('cmty-ck-age').type='checkbox'; document.getElementById('cmty-ck-age').checked=true;
  mk('cmty-optin-err','div');
  window.AVI_ALLOW_CLOUD_WRITE=true;   // el sello bloquea escrituras en localhost; aquí se prueba el flujo
  window.__perfil=null;
  const b={select(){return b;},insert(){window.__perfil={user_id:'${QAUID}',handle:'YoMismo',show_milestones:false};return b;},
    update(){return b;},delete(){return b;},eq(){return b;},neq(){return b;},or(){return b;},in(){return b;},limit(){return b;},
    maybeSingle(){return Promise.resolve({data:window.__perfil,error:null});},
    then(r){ r({data:window.__perfil?[]:[],error:null}); }};
  AUTH.client=()=>({from:()=>b,rpc:()=>Promise.resolve({data:[],error:null}),
    functions:{invoke:async()=>({data:{},error:null})},
    channel:()=>({on(){return this;},subscribe(){return this;}}),removeChannel(){}});
  AUTH.getUser=async()=>({id:'${QAUID}'});
  CMTY.busy=false; CMTY.loaded=false; CMTY.uid=null; CMTY.profile=null;
})()`);
await ev(`cmtyCreateProfile()`); await sleep(900);
const n13b = await ev(cardState);
check('N13 (F7) tras crear el perfil la tarjeta desaparece sola y «Comparte AVI» recupera su turno',
  n13a.disp === 'block' && n13b.disp === 'none' && n13b.len === 0 && n13b.share === 'block',
  JSON.stringify({ antes: n13a.disp, despues: n13b.disp, share: n13b.share }));

// ── N14 (F8): si la consulta de compañeros FALLA, no se escribe una sonda que diga «no hay nadie».
// Antes, un fallo parcial dejaba `peers:0` con fecha fresca → la puerta muerta 24h sin señal.
await ev(`(()=>{CMTY.profile=null;})()`);
const n14 = await ev(`(async()=>{
  localStorage.removeItem('${K_PROBE}');
  const antes = localStorage.getItem('${K_PROBE}');
  AUTH.getUser=async()=>({id:'${QAUID}'});
  AUTH.client=()=>({from:()=>{const b={select(){return b;},eq(){return b;},neq(){return b;},or(){return b;},in(){return b;},limit(){return b;},
      maybeSingle(){return Promise.resolve({data:null,error:null});},
      then(r){ r({data:null,error:{message:'red caida'}}); }};return b;},
    rpc:()=>Promise.resolve({data:[],error:null}),
    functions:{invoke:async()=>({data:{},error:null})},
    channel:()=>({on(){return this;},subscribe(){return this;}}),removeChannel(){}});
  CMTY.busy=false; CMTY.loaded=false; CMTY.uid=null;
  await cmtyLoad();
  return {antes:antes, despues:localStorage.getItem('${K_PROBE}')};
})()`); await sleep(300);
check('N14 (F8) si falla la consulta, NO se escribe una sonda mentirosa («no sé» ≠ «no hay nadie»)',
  n14.antes === null && n14.despues === null, JSON.stringify(n14));

// ── N15 (F9): una sonda con forma corrupta no puede dejar «Hoy» sin entreno.
console.log('  setup(9) sonda corrupta:', await ev(RESET(9, PEERS3))); await sleep(300);
await ev(`(()=>{localStorage.setItem('${K_PROBE}',JSON.stringify({hasProfile:false,peers:3,list:'esto-no-es-una-lista',at:Date.now()}));
  renderClientToday(DB.clients[0]);})()`); await sleep(500);
const n15 = await ev(`(()=>{const body=document.getElementById('cn-today-body');const el=document.getElementById('cn-cmty-nudge');
  return {entreno:!!(body&&body.innerHTML.trim().length>200),tarjeta:el?el.style.display:'?'};})()`);
check('N15 (F9) con la sonda corrupta el ENTRENO se pinta igual y la tarjeta simplemente no sale',
  n15.entreno === true && n15.tarjeta === 'none', JSON.stringify(n15));

// N16 (decisión del PO 2026-07-26): la tarjeta de «Hoy» la ve alguien que todavía NO creó su
// perfil → apodos sí, CARAS no (6 de los 7 perfiles reales se tratan como menores). Los datos
// TRAEN foto a propósito: si alguien quita el candado, este check lo canta.
console.log('  setup(9, con foto):', await ev(RESET(9, FRESH([gymConFoto('Salomón'), gymConFoto('Andrea')])))); await sleep(400);
const n16 = await ev(`(()=>{const el=document.getElementById('cn-cmty-nudge');
  const fotos=[...el.querySelectorAll('img')].filter(i=>(i.getAttribute('src')||'').indexOf('/object/public/avatars')>=0).length;
  return {disp:el.style.display,nombra:/Andrea/.test(el.innerText),fotos:fotos,iniciales:/AS|SA/.test(el.innerText)};})()`);
check('N16 (PO) la tarjeta de «Hoy» nombra sin pintar caras (aunque las tengan)',
  n16.disp === 'block' && n16.nombra === true && n16.fotos === 0 && n16.iniciales === true, JSON.stringify(n16));

check('Sin errores JS', jsErrors.length === 0, jsErrors.join(' | '));

console.log('\n──── RESULTADOS «PUERTA A COMUNIDAD» (A2, adopción) ────');
results.forEach(r => console.log('  ' + r));
const failed = results.filter(r => r.startsWith('❌'));
console.log('\njsErrors: ' + JSON.stringify(jsErrors));
console.log(failed.length ? `\n❌ ${failed.length} FALLARON` : '\n✅ TODO OK');
console.log('shots en:', OUT);
try { ws.close(); } catch {}
try { chrome.kill(); } catch {}
try { srv.kill(); } catch {}
process.exit(failed.length ? 1 : 0);
