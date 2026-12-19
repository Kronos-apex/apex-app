// Repro reporte Camilo 2026-07-07: a Carla NO le apareció la pantalla de fin
// (#workout-finish) al completar su entreno (19/19 guardado OK en la nube). A Camilo sí.
// Barrido de caminos de finalización en el guiado embebido post-F5:
//   W1 en orden (última serie con el check normal)   W2 fuera de orden (se devuelve a una saltada)
//   W3 última = plancha (crono isométrico)           W4 última = HIIT
//   W5 última = cardio (cuenta regresiva v289)       W6 re-marcar tras des-marcar (guard _wfShownFor)
//   W7 con ánimo elegido (rutina adaptada)
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
const PORT = 8768;
const APP = `http://localhost:${PORT}/`;
// v814 · la serie ya no se marca sin el número de reps (`_gmPideReps`): esta prueba tocaba el chulo con la casilla
// vacía y desde entonces nada se marcaba (W1-W11 en rojo, 19-dic). Como una persona: escribe las reps si faltan y marca.
const MARCA = `((ei,si)=>{const i=document.querySelector('#gm-set-'+ei+'-'+si+' .gm-sinput[data-field="reps"]');if(i&&!i.readOnly&&!i.value){i.value='10';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));}const b=document.getElementById('gm-chk-'+ei+'-'+si);if(b)b.click();})`;
import { EMAIL, PASS } from './_creds.mjs';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PROFILE = process.env.TEMP + '/cdp-wf-' + Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app', detached: false });
await sleep(1200);
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9268', '--user-data-dir=' + PROFILE, '--no-first-run', '--no-default-browser-check', '--window-size=390,844', APP], { detached: false });
async function findPage() { for (let i = 0; i < 120; i++) { try { const r = await fetch('http://localhost:9268/json/list'); const t = await r.json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('no page'); }
const page = await findPage();
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 200 * 1024 * 1024 });
let msgId = 1; const pending = new Map(); const jsErrors = [];
ws.on('message', d => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); } else if (m.method === 'Runtime.exceptionThrown') jsErrors.push((m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || '?').split('\n')[0]); });
const send = (method, params = {}) => new Promise((res, rej) => { const id = msgId++; pending.set(id, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => { try { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result?.value; } catch (e) { return '<<err:' + e.message + '>>'; } };
const waitFor = async (expr, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(expr)) return true; } catch {} await sleep(300); } return false; };
await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });

const results = [];
const check = (n, c, x='') => { const line = (c?'OK ':'FAIL ') + n + (x?' — '+x:''); results.push(line); log('  ' + line); };

async function freshLogin() {
  await waitFor(`(()=>{const sc=document.getElementById('s-client');if(sc&&getComputedStyle(sc).display!=='none')return true;const sl=document.getElementById('s-login');return !!(sl&&getComputedStyle(sl).display!=='none'&&typeof doLogin==='function'&&!document.getElementById('avi-loading'))})()`, 60000);
  let inApp = await ev(`(()=>{const sc=document.getElementById('s-client');return !!(sc&&getComputedStyle(sc).display!=='none')})()`);
  if (!inApp) {
    await ev(`(()=>{document.getElementById('lu').value=${JSON.stringify(EMAIL)};document.getElementById('lp').value=${JSON.stringify(PASS)};})()`);
    await ev(`doLogin()`);
    await waitFor(`(()=>{const e=document.getElementById('s-client');return e&&getComputedStyle(e).display!=='none'})()`, 60000);
  }
  await sleep(2500);
  for (let k = 0; k < 6; k++) { await ev(`(()=>{try{if(typeof hideClientWelcome==='function')hideClientWelcome();}catch(e){}['data-ob','cwelcome','fsintro','m-fsintro','m-textsize'].forEach(id=>{const e=document.getElementById(id);if(e){e.classList.remove('on');e.style.display='none';}});const ob=document.getElementById('onboarding');if(ob)ob.style.display='none';})()`); await sleep(150); }
  await ev(`(()=>{try{UD.loadOwn=async()=>null;}catch(e){}})()`);
}

// estado del finish + guard
const wf = () => ev(`JSON.stringify({on:document.getElementById('workout-finish').classList.contains('on'),guard:typeof _wfShownFor!=='undefined'?_wfShownFor:'<no-var>'})`).then(JSON.parse);
const resetWf = () => ev(`(()=>{document.getElementById('workout-finish').classList.remove('on');document.body.style.overflow='';_wfShownFor=null;if(DB.history&&DB.history[CUR.clientId])DB.history[CUR.clientId]=DB.history[CUR.clientId].filter(h=>h.routineId!=='rTest');})()`);
async function setR(name, mkExs){
  const r = await _setR(name, mkExs);
  // 🔒 El montaje AFIRMA que ocurrió: si la rutina no se plantó, lo que venga después mide otra
  //    cosa (o nada) y el rojo apunta al sitio equivocado.
  if (r !== 'ok') throw new Error('MONTAJE setR(' + name + ') falló → ' + r);
  // 🔴 v503 — EL ENTRENO LLEGA COLAPSADO. El héroe de «Hoy» pinta un solo CTA
  //    («▶ Empezar mi entreno» → `expandTodayWorkout()`) y `#cn-today-body` queda VACÍO hasta
  //    que se toca. Este harness es del 7-jul-2026, o sea ANTERIOR, así que desde v503 clicaba
  //    `gm-chk-0-0` sobre un guiado que no existía: sus 9 aserciones llevaban en ROJO desde
  //    entonces sin que nadie lo mirara — la misma clase que los 18 gates muertos de v506.
  //    Se pulsa el CTA REAL, no `openGuidedEmbedded`, para recorrer la puerta de la persona.
  await ev(`(()=>{const b=document.querySelector('#cn-today .tod-hero-cta');if(b){b.click();return 'cta';}
                  if(typeof expandTodayWorkout==='function'){expandTodayWorkout();return 'fn';}return 'no';})()`);
  await sleep(500);
  // Control de cobertura: si el guiado no quedó pintado, se aborta con el diagnóstico. Sin esto
  // el harness volvería a medir una pantalla vacía y a echarle la culpa a la app.
  const pintado = await ev(`!!document.getElementById('gm-chk-0-0')`);
  if (!pintado) throw new Error('MONTAJE: el guiado de «' + name + '» no se pintó tras el CTA');
  return r;
}
async function _setR(name, mkExs){
  return await ev(`(()=>{try{
    const c=DB.clients.find(x=>x.id===CUR.clientId);
    const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
    const lib=id=>JSON.parse(JSON.stringify(DB.exercises.find(e=>e.id===id)));
    const byTrack=t=>JSON.parse(JSON.stringify(DB.exercises.find(e=>exTrack(e)===t)));
    Object.keys(localStorage).filter(k=>k.includes('rTest')).forEach(k=>localStorage.removeItem(k));
    try{clearTodayMood(CUR.clientId);}catch(e){}
    const exs=(${mkExs})({lib,byTrack});
    c.routines=[{id:'rTest', day:days[new Date().getDay()], name:${JSON.stringify(name)}, exercises:exs}];
    CUR.todayWorking=null; CUR.todayOverride=null; CUR.todayRenderedDay=null;
    navReset('cn-today'); cnTab('cn-today',_cnTabEl('cn-today'),true);
    renderClientToday(c);
    return 'ok';
  }catch(e){return String(e&&e.stack||e);}})()`);
}

try {
  await freshLogin();
  // 🔒 CONTROL DE MONTAJE (v579). Sin esto, un login que no entra o un `setR` que lanza dejan
  //    el guiado sin pintar y las 16 aserciones salen en ROJO sin decir por qué — que es tan
  //    inútil como el verde por vacío. Se aborta con el diagnóstico en la mano.
  const _montaje = JSON.parse(await ev(`JSON.stringify({
    enApp:(()=>{const e=document.getElementById('s-client');return !!(e&&getComputedStyle(e).display!=='none')})(),
    cid:(typeof CUR!=='undefined'&&CUR.clientId)||'',
    exs:(typeof DB!=='undefined'&&DB.exercises&&DB.exercises.length)||0
  })`));
  log('montaje -> ' + JSON.stringify(_montaje));
  if (!_montaje.enApp || !_montaje.cid || !_montaje.exs) {
    throw new Error('MONTAJE: no se entró a la app o no llegó el catálogo → ' + JSON.stringify(_montaje));
  }

  // ── W1: en orden, última serie con el check ──
  log('\n=== W1: completar EN ORDEN (2 series reps) ===');
  await setR('WF Orden', `({byTrack})=>{const r=byTrack('reps');r.sets=2;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,0)`);
  await sleep(400);
  await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  await ev(`${MARCA}(0,1)`);
  await sleep(900);
  let s = await wf();
  check('W1 la celebración aparece al completar en orden', s.on, JSON.stringify(s));
  await resetWf();

  // ── W2: FUERA de orden — salta la serie 1, hace la 2, vuelve por la 1 ──
  log('\n=== W2: completar FUERA de orden ===');
  await setR('WF Desorden', `({byTrack})=>{const r=byTrack('reps');r.sets=2;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,1)`); // segunda primero (no es el paso activo)
  await sleep(300);
  await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  await ev(`${MARCA}(0,0)`); // la saltada, de última
  await sleep(900);
  s = await wf();
  check('W2 la celebración aparece al completar fuera de orden', s.on, JSON.stringify(s));
  await resetWf();

  // ── W3: última = PLANCHA (crono isométrico) ──
  log('\n=== W3: última serie = plancha (crono 2s) ===');
  await setR('WF Plancha', `({lib,byTrack})=>{const r=byTrack('reps');r.sets=1;const p=lib('e17');p.sets=1;return [r,p];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,0)`);
  await sleep(300);
  await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  await ev(`(()=>{const row=document.getElementById('gm-set-1-0');row.querySelector('.gm-sinput[data-field="secs"]').value='2';row.querySelector('.gm-timer-go').click();})()`);
  await sleep(3600);
  s = await wf();
  check('W3 la celebración aparece cuando la última es plancha', s.on, JSON.stringify(s));
  await resetWf();

  // ── W4: última = HIIT ──
  log('\n=== W4: última serie = HIIT (2s/1s × 2) ===');
  await setR('WF Hiit', `({lib,byTrack})=>{const r=byTrack('reps');r.sets=1;const h=lib('e189');h.sets=2;h.hiit={work:2,rest:1};return [r,h];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,0)`);
  await sleep(300);
  await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  await ev(`document.getElementById('gm-hiit-btn-1').click()`);
  await sleep(8500);
  s = await wf();
  check('W4 la celebración aparece cuando la última es HIIT', s.on, JSON.stringify(s));
  await resetWf();

  // ── W5: última = CARDIO (cuenta regresiva; fast-forward) ──
  log('\n=== W5: última serie = cardio (v289) ===');
  await setR('WF Cardio', `({byTrack})=>{const r=byTrack('reps');r.sets=1;const c=byTrack('cardio');c.sets=1;return [r,c];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,0)`);
  await sleep(300);
  await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  await ev(`(()=>{const inp=document.getElementById('gm-cardio-min-1');if(inp){inp.value='1';setLog('rTest',1,0,'min','1');}document.getElementById('gm-cardio-btn-1').click();})()`);
  await sleep(1500);
  await ev(`GM.restEndAt=Date.now()+1200`); // fast-forward del cardio
  await sleep(3500);
  s = await wf();
  check('W5 la celebración aparece cuando la última es cardio', s.on, JSON.stringify(s));
  await resetWf();

  // ── W6: guard — re-marcar tras des-marcar NO re-celebra (comportamiento esperado) ──
  log('\n=== W6: des-marcar y re-marcar (guard anti re-pop) ===');
  await setR('WF Guard', `({byTrack})=>{const r=byTrack('reps');r.sets=1;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,0)`);
  await sleep(900);
  s = await wf();
  const first = s.on;
  await ev(`(()=>{document.getElementById('workout-finish').classList.remove('on');document.body.style.overflow='';})()`);
  await ev(`(()=>{const chk=document.getElementById('gm-chk-0-0');if(chk)chk.click();})()`); // des-marca
  await sleep(300);
  await ev(`(()=>{const chk=document.getElementById('gm-chk-0-0');if(chk)chk.click();})()`); // re-marca
  await sleep(900);
  s = await wf();
  check('W6 primera vez celebra; re-marcar NO re-celebra (guard)', first === true && s.on === false, JSON.stringify({first, again:s.on, guard:s.guard}));
  await resetWf();

  // ── W7: con ÁNIMO elegido (rutina adaptada por pickMood) ──
  log('\n=== W7: completar con ánimo elegido (rutina adaptada) ===');
  await setR('WF Animo', `({byTrack})=>{const r=byTrack('reps');r.sets=2;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`(()=>{animoAbrir(true);const b=document.querySelector('#m-animo .mood-btn');if(b)b.click();})()`); // v789 · el ánimo se elige en la hoja
  await sleep(900);
  const plan = JSON.parse(await ev(`JSON.stringify({steps:GM.steps.length,exs:GM.exercises.length})`));
  log('    plan adaptado -> ' + JSON.stringify(plan));
  for (let i = 0; i < plan.steps; i++) {
    await ev(`(()=>{const st=GM.steps[GM.currentStep];if(!st)return;if(GM.restTimer)gmSkipRest();${MARCA}(st.ei,st.si);})()`);
    await sleep(350);
    await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  }
  await sleep(900);
  s = await wf();
  check('W7 la celebración aparece con rutina adaptada por ánimo', s.on, JSON.stringify({...s, steps:plan.steps}));
  await resetWf();
  await ev(`(()=>{try{clearTodayMood(CUR.clientId);}catch(e){}Object.keys(localStorage).filter(k=>k.includes('rTest')).forEach(k=>localStorage.removeItem(k));})()`);

  // ── W8: BLINDAJE — si checkAndUpdatePRs LANZA, la celebración sale igual (fix v293) ──
  // Es el modo de falla que calza con el caso Carla: historial guardado, pantalla muerta.
  log('\n=== W8: throw en checkAndUpdatePRs → la celebración sobrevive ===');
  await setR('WF Blindaje', `({byTrack})=>{const r=byTrack('reps');r.sets=1;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`(()=>{window._realPRs=checkAndUpdatePRs;checkAndUpdatePRs=()=>{throw new Error('repro-carla');};window._logCount=0;window._realLog=_logAppError;_logAppError=(k,m,s)=>{window._logCount++;window._lastLog=m;};})()`);
  await ev(`${MARCA}(0,0)`);
  await sleep(900);
  s = await wf();
  const logged = JSON.parse(await ev(`JSON.stringify({n:window._logCount,msg:window._lastLog||''})`));
  check('W8 con throw en PRs la celebración APARECE igual y el error se reporta', s.on === true && logged.n >= 1 && /wf-prs/.test(logged.msg), JSON.stringify({on:s.on, ...logged}));
  await ev(`(()=>{checkAndUpdatePRs=window._realPRs;_logAppError=window._realLog;})()`);
  await resetWf();

  // ── W9: BLINDAJE — throw a MITAD de showWorkoutFinish no quema el guard del día ──
  log('\n=== W9: throw dentro de showWorkoutFinish → el re-marque REINTENTA ===');
  await setR('WF Guard2', `({byTrack})=>{const r=byTrack('reps');r.sets=1;return [r];}`);
  await sleep(500); await resetWf();
  // rompe wfConfetti... no: rompe algo ANTES del classList.add — renderPRsInProfile no está
  // dentro de showWorkoutFinish. Usamos fmtDuration (línea de chips, antes del add).
  await ev(`(()=>{window._realFmt=fmtDuration;fmtDuration=()=>{throw new Error('repro-mitad');};})()`);
  await ev(`${MARCA}(0,0)`);
  await sleep(900);
  s = await wf();
  const blocked = !s.on; // con el throw, la pantalla no salió esta vez…
  await ev(`(()=>{fmtDuration=window._realFmt;})()`);
  await ev(`(()=>{const chk=document.getElementById('gm-chk-0-0');if(chk){chk.click();}})()`); // des-marca
  await sleep(300);
  await ev(`(()=>{const chk=document.getElementById('gm-chk-0-0');if(chk){chk.click();}})()`); // re-marca
  await sleep(900);
  s = await wf();
  check('W9 guard no quemado: tras el throw, re-marcar SÍ celebra', blocked === true && s.on === true, JSON.stringify({blocked, retry:s.on}));
  await resetWf();

  // ══════════════════════════════════════════════════════════════════════════════
  // v579 — TERMINAR TEMPRANO TAMBIÉN PREMIA
  // ══════════════════════════════════════════════════════════════════════════════
  // Hasta v578 `showWorkoutFinish` tenía DOS puntos de entrada y los dos eran el camino del
  // 100% (W1-W7 de arriba los recorren). Quien tocaba «✓ Finalizar entrenamiento» guardaba
  // bien y recibía un `toast`: sin duración, sin calorías, sin récords, sin subida de nivel y
  // sin el pedido de avisos. Medido el 6-sep-2026: 4 de 213 cierres usaron ese botón.
  // 🔒 Se pulsa EL BOTÓN REAL del guiado, no la función: el defecto era un cableado que faltaba,
  //    y llamar a la función por dentro lo daría por bueno sin probar que alguien la llame.
  const _btnFin = `document.querySelector('#gm-session-actions button[onclick="gmFinishEarly()"]')`;
  const wfTexto = () => ev(`JSON.stringify({title:(document.getElementById('wf-title')||{}).textContent||'',stats:(document.getElementById('wf-stats')||{}).textContent||'',series:(document.querySelector('#wf-stats .wf-cifra-series b')||{}).textContent||''})`).then(JSON.parse);
  // v819 · Con series pendientes «Finalizar» abre la hoja de AVI «¿Terminas por hoy?» (antes un `confirm()`
  // que aquí se estubaba). Se prueban los DOS lados tocando sus botones: «Guardar y terminar» y «Seguir entrenando».
  const hojaOn = () => ev(`(()=>{const m=document.getElementById('m-terminar');return !!(m&&m.classList.contains('on'));})()`);

  log('\n=== W10: TERMINAR TEMPRANO (1 de 3 series) abre la celebración ===');
  await setR('WF Temprano', `({byTrack})=>{const r=byTrack('reps');r.sets=3;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,0)`);
  await sleep(400);
  await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  const hayBoton = await ev(`!!${_btnFin}`);
  check('W10a el botón «Finalizar entrenamiento» existe en el guiado', hayBoton === true, String(hayBoton));
  await ev(`(()=>{const b=${_btnFin};if(b)b.click();})()`);
  await sleep(600);
  const hoja10 = await hojaOn();
  check('W10a2 con series pendientes sale la hoja «¿Terminas por hoy?»', hoja10 === true, String(hoja10));
  await ev(`document.getElementById('te-ok').click()`);
  await sleep(1400);
  s = await wf();
  const t10 = await wfTexto();
  check('W10b terminar temprano ABRE la pantalla de cierre (antes: solo un toast)', s.on === true, JSON.stringify(s));
  // Lo que el PO pidió que reciba: las mismas cifras que quien llega al 100%.
  check('W10c trae TIEMPO y KCAL, no solo el conteo (cifras de v779/v785)', /Tiempo/.test(t10.stats) && /Kcal/.test(t10.stats), t10.stats.slice(0, 90));
  check('W10d las series dicen la verdad («1 de 3»), no un 3 inventado', t10.series === '1 de 3', t10.series);
  // El titular tiene que cuadrar con esas cifras: «¡Lo lograste!» sobre 1 de 3 es la mentira
  // de v437 con otra cara (el número cambia y el rótulo se queda).
  check('W10e el titular NO felicita por lo que no se hizo', /Bien hecho/.test(t10.title) && !/Lo lograste/.test(t10.title), t10.title);
  // La sesión queda CERRADA (finishedAt), no parcial — es lo que la distingue de un abandono.
  const cerrada = await ev(`(()=>{const h=(DB.history[CUR.clientId]||[]).find(x=>x.routineId==='rTest');return !!(h&&h.finishedAt);})()`);
  check('W10f la sesión queda cerrada de verdad (finishedAt)', cerrada === true, String(cerrada));
  await resetWf();

  log('\n=== W11: CONTROL · el 100% conserva su «¡Lo lograste!» de siempre ===');
  // Sin este control, «arreglar» el titular pasando TODO a «¡Bien hecho!» saldría verde y
  // habríamos degradado la celebración de quien sí llegó al final.
  await setR('WF Completo', `({byTrack})=>{const r=byTrack('reps');r.sets=2;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,0)`);
  await sleep(400);
  await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  await ev(`${MARCA}(0,1)`);
  await sleep(1200);
  s = await wf();
  const t11 = await wfTexto();
  check('W11 al 100% sigue diciendo «¡Lo lograste!» y las 2 series', s.on === true && /Lo lograste/.test(t11.title) && t11.series === '2', JSON.stringify({ on: s.on, title: t11.title, series: t11.series }));
  await resetWf();

  log('\n=== W12: CANCELAR el aviso NO celebra ni guarda nada ===');
  await setR('WF Cancela', `({byTrack})=>{const r=byTrack('reps');r.sets=3;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`${MARCA}(0,0)`);
  await sleep(400);
  await ev(`(()=>{if(GM.restTimer)gmSkipRest();})()`);
  await ev(`(()=>{const b=${_btnFin};if(b)b.click();})()`);
  await sleep(600);
  await ev(`document.getElementById('te-no').click()`);
  await sleep(800);
  s = await wf();
  const noCerrada = await ev(`(()=>{const h=(DB.history[CUR.clientId]||[]).find(x=>x.routineId==='rTest');return !!(h&&h.finishedAt);})()`);
  check('W12 cancelar no abre la celebración ni cierra la sesión', s.on === false && noCerrada === false, JSON.stringify({ on: s.on, finishedAt: noCerrada }));
  await resetWf();

  log('\n=== W13: sin NINGUNA serie marcada no hay nada que celebrar ===');
  await setR('WF Vacio', `({byTrack})=>{const r=byTrack('reps');r.sets=3;return [r];}`);
  await sleep(500); await resetWf();
  await ev(`(()=>{const b=${_btnFin};if(b)b.click();})()`);
  await sleep(1000);
  s = await wf();
  check('W13 con 0 series no se abre la celebración', s.on === false, JSON.stringify(s));
  await resetWf();

} catch (e) { results.push('FATAL ' + e.message); }
finally {
  const errs = [...new Set(jsErrors)].slice(0, 8);
  log('\n===RESUMEN===');
  results.forEach(r => log(r));
  log('jsErrors: ' + JSON.stringify(errs));
  const bad = results.filter(r => !r.startsWith('OK'));
  log(bad.length ? `\n${bad.length} FALLA(S)` : '\nTODO OK');
  ws.close(); try { chrome.kill(); } catch {} try { srv.kill(); } catch {}
  await sleep(300); process.exit(bad.length ? 1 : 0);
}
