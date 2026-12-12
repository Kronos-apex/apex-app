// ─────────────────────────────────────────────────────────────────────────────
// _repro-rutina-elegida-recarga.mjs — LA RUTINA ELEGIDA SE PIERDE CUANDO EL CELULAR CIERRA LA APP
//
// EL REPORTE DEL PO (12-dic): *«cuando cambio una rutina, cada que se cierra la app la rutina vuelve a la
// predeterminada. Para las personas con celulares de media o baja gama, al abrir otra aplicación se les cierra
// AVI y toca volver a elegir la rutina que ya estaba haciendo. Hoy a Paula le tocaba full body pero le dije que
// hiciéramos glúteo, y se le ha cerrado la app por lo menos 3 veces.»*
//
// LA CAUSA: la rutina elegida vivía solo en MEMORIA (`CUR.todayOverride`). Cuando el sistema mata la pestaña,
// el arranque pinta «Hoy» sin ella y manda el plan del día. Las series ya marcadas sí estaban en disco (van por
// el id de la rutina), así que no se perdían: se escondían detrás de la rutina equivocada.
//
// QUÉ AFIRMA (la recarga es lo mismo que el sistema cerrando la app y la persona volviendo a abrirla):
//   0. CONTROL — antes de recargar, «Hoy» está en la rutina elegida y no en la del día.
//   1. Tras recargar, «Hoy» sigue en la rutina elegida, abierta, con la serie que ya marcó.
//   2. Lo mismo con un entreno rápido (no vive en el plan).
//   3. Volver a elegir la rutina del día deja de recordar la otra (hay forma de volver al plan).
//
//   node scripts/e2e/_repro-rutina-elegida-recarga.mjs
// ─────────────────────────────────────────────────────────────────────────────
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { EMAIL, PASS } from './_creds.mjs';
import { afirmador, salir } from './_afirma.mjs';

const PORT = 8847, DP = 9367, APP = `http://localhost:${PORT}/`;
const RAIZ = 'C:/Users/KRONOS/Desktop/AVI/apex-app';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PROFILE = process.env.TEMP + '/cdp-rutina-elegida-' + Date.now();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const A = afirmador('la rutina elegida sobrevive al cierre de la app');

const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: RAIZ });
await sleep(1200);
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${DP}`,
  '--user-data-dir=' + PROFILE, '--no-first-run', '--window-size=393,852', APP]);
async function findPage() { for (let i = 0; i < 60; i++) { try { const t = await (await fetch(`http://localhost:${DP}/json/list`)).json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('no page'); }
const page = await findPage();
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map();
ws.on('message', d => { const m = JSON.parse(d); A.verError(m); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } });
const send = (method, params = {}) => new Promise((res, rej) => { const i = id++; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { try { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.value; } catch (x) { return 'ERR:' + x.message; } };
const waitFor = async (e, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(e)) return true; } catch {} await sleep(300); } return false; };
await new Promise(r => ws.on('open', r));
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 393, height: 852, deviceScaleFactor: 3, mobile: true });
await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await ev(`(async()=>{try{const rs=await navigator.serviceWorker.getRegistrations();for(const r of rs)await r.unregister();}catch(e){}try{const ks=await caches.keys();for(const k of ks)await caches.delete(k);}catch(e){}})()`);

const limpiar = async () => { for (let k = 0; k < 5; k++) { await ev(`(()=>{try{if(typeof hideClientWelcome==='function')hideClientWelcome();}catch(e){}['data-ob','cwelcome','fsintro','m-fsintro','m-textsize','m-animo'].forEach(id=>{const e=document.getElementById(id);if(e){e.classList.remove('on');e.style.display='none';}});})()`); await sleep(110); } };
const entrar = async () => {
  await send('Page.navigate', { url: APP });
  await sleep(900);
  await waitFor(`!!document.getElementById('lu') && typeof doLogin==='function'`);
  await ev(`(()=>{document.getElementById('lu').value=${JSON.stringify(EMAIL)};document.getElementById('lp').value=${JSON.stringify(PASS)};})()`);
  await ev(`doLogin()`);
  const ok = await waitFor(`(()=>{const e=document.getElementById('s-client');return e&&getComputedStyle(e).display!=='none'&&!!CUR.clientId})()`, 30000);
  await limpiar();
  return ok;
};
// Lo que hace el sistema al cerrar la app + la persona al volver a abrirla. NO se repinta «Hoy» a mano después:
// eso borraría justo lo que se está midiendo (la primera versión de la sonda del reorden lo hacía).
const cerrarYAbrir = async () => {
  await ev(`location.reload()`);
  await sleep(1500);
  await waitFor(`!!document.getElementById('lu') || (typeof CUR!=='undefined' && !!CUR.clientId)`, 30000);
  const yaDentro = await ev(`(()=>{const e=document.getElementById('s-client');return !!(e&&getComputedStyle(e).display!=='none'&&CUR.clientId);})()`);
  if (!yaDentro && !await entrar()) { A.ok(false, 'volvió a entrar tras cerrar y abrir'); salir(A, { chrome, srv }); }
  await limpiar();
  await sleep(1200);
};
const estado = () => ev(`(()=>{
  const body=document.getElementById('cn-today-body');
  let pick=null; try{ pick=JSON.parse(localStorage.getItem('ax_todaypick')||'null'); }catch(e){}
  return { override: CUR.todayOverride?CUR.todayOverride.id:null, activa: CUR.activeRoutine?CUR.activeRoutine.id:null,
           texto: body?body.innerText.slice(0,4000):'', guiado: !!document.querySelector('#cn-today-body [id^="gm-ex-"]'), pick };
})()`);

if (!await entrar()) { A.ok(false, 'el login entró'); salir(A, { chrome, srv }); }
await sleep(500);

// ── Montaje: la rutina del día y OTRA rutina real del plan ─────────────────────────────────────────────
const setup = await ev(`(()=>{
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c) return {err:'sin cliente'};
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const hoy=days[new Date().getDay()];
  const auto=(c.routines||[]).find(x=>x.day===hoy)||(c.routines||[]).find(x=>x.day==='Libre')||null;
  const otra=(c.routines||[]).find(x=>x&&(!auto||x.id!==auto.id)&&(x.exercises||[]).filter(Boolean).length>=2);
  if(!otra) return {err:'el plan no tiene otra rutina con 2 ejercicios'};
  Object.keys(localStorage).forEach(k=>{ if(k.indexOf('_'+otra.id+'_')>0||k==='session_date_'+otra.id||k==='session_id_'+otra.id) localStorage.removeItem(k); });
  localStorage.removeItem('ax_todaypick');
  return {auto:auto?auto.id:null, autoNombre:auto?auto.name:null, rid:otra.id, nombre:otra.name};
})()`);
A.ok(setup && !setup.err && setup.rid, 'CONTROL DE MONTAJE: el plan tiene otra rutina real que elegir', setup);
if (!setup || setup.err) salir(A, { chrome, srv });
const RID = setup.rid;
console.log(`  rutina del día: ${setup.autoNombre || '(ninguna)'} · la que elige: ${setup.nombre}`);

// ── 0 · Elige la otra («Hacer esta rutina ahora») y marca la primera serie ──────────────────────────────
await ev(`startRoutineNow(${JSON.stringify(RID)})`);
await sleep(800);
await ev(`(()=>{ setLog(${JSON.stringify(RID)},0,0,'kg',40); setLog(${JSON.stringify(RID)},0,0,'reps',12); localStorage.setItem(getDoneKey(${JSON.stringify(RID)},0,0),'1'); })()`);
const antes = await estado();
A.ok(antes.override === RID && antes.activa === RID, 'CONTROL: antes de cerrar, «Hoy» está en la rutina que eligió', { override: antes.override, activa: antes.activa });
A.ok(antes.pick && antes.pick.rid === RID, 'la elección quedó guardada en el teléfono', antes.pick);

// ── 1 · El celular cierra la app y la persona la vuelve a abrir ─────────────────────────────────────────
await cerrarYAbrir();
const despues = await estado();
const serie = await ev(`localStorage.getItem(getDoneKey(${JSON.stringify(RID)},0,0))`);
console.log(`  tras abrir: override=${despues.override} activa=${despues.activa} guiado=${despues.guiado}`);
A.ok(despues.override === RID && despues.activa === RID, '🔴 al volver a abrir, «Hoy» sigue en la rutina que eligió (antes volvía a la del día)', { override: despues.override, activa: despues.activa, delDia: setup.auto });
A.ok(despues.texto.includes(setup.nombre), '🔴 en la pantalla se ve el nombre de la rutina que eligió', despues.texto.slice(0, 300));
A.ok(despues.guiado, 'el entreno aparece abierto, sin tener que darle «Empezar» otra vez');
A.ok(serie === '1', 'la serie que ya había marcado sigue marcada', serie);

// ── 2 · Un entreno rápido (no vive en el plan) ──────────────────────────────────────────────────────────
const qw = await ev(`(()=>{ const o=QUICK_CARDIO_OPTIONS[0]; const r=quickCardioRoutine(o.id,(DB.exercises||[]).concat(typeof defaultExercises!=='undefined'?defaultExercises:[])); _qwRun(r,r.name); return r.id; })()`);
await sleep(800);
const qAntes = await estado();
A.ok(qAntes.override === qw, 'CONTROL: el entreno rápido quedó en «Hoy»', { override: qAntes.override, qw });
await cerrarYAbrir();
const qDespues = await estado();
A.ok(qDespues.override === qw && qDespues.activa === qw, '🔴 el entreno rápido también vuelve al abrir', { override: qDespues.override, qw });

// ── 3 · Volver a la rutina del día deja de recordar la otra ─────────────────────────────────────────────
if (setup.auto) {
  await ev(`startRoutineNow(${JSON.stringify(setup.auto)})`);
  await sleep(800);
  const v = await estado();
  A.ok(!v.pick, 'elegir la rutina del día borra la elección guardada', v.pick);
  await cerrarYAbrir();
  const v2 = await estado();
  A.ok(v2.override === null, 'al abrir de nuevo manda el plan del día', { override: v2.override });
} else {
  console.log('  (hoy el plan no tiene rutina del día: el punto 3 no se prueba en esta corrida)');
}
await ev(`localStorage.removeItem('ax_todaypick')`);
salir(A, { chrome, srv });
