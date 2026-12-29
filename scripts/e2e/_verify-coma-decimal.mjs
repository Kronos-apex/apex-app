// _verify-coma-decimal.mjs — «12,5» EN LA CASILLA DEL PESO (v847), TECLA POR TECLA.
//
// La suite vigila la regla (`decTeclea`, `decCierra`) y el cableado. Esto prueba lo que la suite no puede: que al teclear
// una coma de verdad la casilla muestre el punto, que se GUARDE 12.5, que el total con la barra la cuente, que corregir en
// la mitad no mande el cursor al final, y que las otras casillas con decimales (peso corporal, medidas) hagan lo mismo.
// ⚠️ Es Chrome, no un iPhone: el teclado del iPhone no se puede simular aquí.
//
// Sin login ni red: app local con una asesorada INVENTADA (el molde de `_verify-discos-lado`).
//   node scripts/e2e/_verify-coma-decimal.mjs      · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8897, DBG = 9457;
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-coma-decimal';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/comadecimal-' + Date.now(), '--no-first-run',
  '--window-size=360,800', `http://localhost:${PORT}/`]);
async function fp() { for (let i = 0; i < 120; i++) { try { const t = await (await fetch(`http://localhost:${DBG}/json/list`)).json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p) return p; } catch { /* todavía no */ } await sleep(250); } throw new Error('Chrome no abrió'); }
const page = await fp(); const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map(); const jsErrors = [];
ws.on('message', d => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') jsErrors.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text); });
const send = (m, p = {}) => new Promise(res => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) return { error: r.exceptionDetails.exception?.description }; return r.result?.value; };
await new Promise(r => ws.on('open', r)); await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setScrollbarsHidden', { hidden: true });
for (let i = 0; i < 90; i++) { if (await ev(`typeof renderClientToday==='function' && typeof gmLadoCard==='function' && !!window._aviUpdateBusy`)) break; await sleep(500); }
await sleep(1500);

let mal = 0;
const check = (n, c, x = '') => { if (!c) mal++; console.log((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
// Una tecla, como la manda un teclado: el navegador decide si la casilla la acepta.
const teclea = async s => { for (const t of s) await send('Input.dispatchKeyEvent', { type: 'char', text: t }); };
const enfoca = sel => ev(`(()=>{ const k=document.querySelector(${JSON.stringify(sel)}); if(!k) return false; k.scrollIntoView({block:'center'}); k.focus(); k.select&&k.select(); return document.activeElement===k; })()`);

const MONTAR = `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const client={id:'qa-coma',name:'Prueba Coma',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:70,height:162,age:30,
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rd1',name:'Pierna',day:days[new Date().getDay()],restSec:90,reviewed:true,note:'',exercises:[cat('e42',3,10),cat('e256',3,12)]}],habits:{water:{},steps:{}}};
  const d=new Date(Date.now()-3*86400000).toISOString();
  DB.clients=[client]; DB.history={'qa-coma':[{id:'hd1',sessionId:'sd1',routineId:'rd1',routineName:'Pierna',date:d,finishedAt:d,doneSets:3,totalSets:3,totalVol:300,
    exercises:[{id:'e42',name:'Hip Thrust con Barra',bar:15,sets:Array.from({length:3},()=>({kg:'10',reps:'10',done:true}))}]}]};
  DB.prs={}; DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='qa-coma'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null; CUR.todayWorking=null;
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood_|^wshow_|^wuopen_|^barra_|^lastre_|^ax_news_seen|^coachmute_/.test(k)).forEach(k=>localStorage.removeItem(k));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  if(typeof GM==='object'&&GM) GM.barOpen=null;
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  if(typeof expandTodayWorkout==='function')expandTodayWorkout();
  return {ok:true};
}catch(e){return {ok:false,err:e.message};}})()`;
const m = await ev(MONTAR); check('CONTROL · se montó la asesorada', m && m.ok, JSON.stringify(m));
await sleep(1400);
await ev(`(()=>{ const b=document.querySelector('.mood-btn'); if(b)b.click(); return 1; })()`); await sleep(1400);

const KG = '#gm-set-0-0 [data-field="kg"]';
const lee = () => ev(`(()=>{ const k=document.querySelector(${JSON.stringify(KG)}), f=k&&k.closest('.gm-set-row'), b=f&&f.querySelector('.gm-bar-total'); return k?{v:k.value,tipo:k.type,teclado:k.inputMode,cursor:k.selectionStart,guardado:getLog('rd1',0,0,'kg'),barra:b?b.textContent:null}:null; })()`);
check('la casilla del peso recibe el foco', await enfoca(KG));
await teclea('12,5'); let L = await lee();
check('teclear 1 2 , 5 deja «12.5» en la casilla', L && L.v === '12.5', JSON.stringify(L));
check('y eso mismo es lo que se guarda de la serie', L && Number(L.guardado) === 12.5, L && L.guardado);
check('el teclado que pide es el de números con decimal', L && L.teclado === 'decimal');
check('el total con la barra de 15 la cuenta', L && /27,5 kg con barra/.test(L.barra || ''), L && L.barra);
await enfoca(KG); await teclea('7.5'); L = await lee();
check('con punto sigue funcionando igual', L && L.v === '7.5' && Number(L.guardado) === 7.5, JSON.stringify(L));
await enfoca(KG); await teclea('125'); await ev(`document.querySelector(${JSON.stringify(KG)}).setSelectionRange(2,2)`); await teclea(','); L = await lee();
check('meter la coma en la mitad de 125 da 12.5 y el cursor queda ahí', L && L.v === '12.5' && L.cursor === 3, JSON.stringify(L));
await enfoca(KG); await teclea('12,'); L = await lee();
check('a medias («12,») ya guarda 12', L && L.v === '12.' && L.guardado === '12', JSON.stringify(L));
await ev(`document.activeElement.blur()`); L = await lee();
check('al salir de la casilla el punto suelto se quita', L && L.v === '12', JSON.stringify(L));
await enfoca(KG); await teclea('12,5'); await sleep(200);
await send('Page.captureScreenshot', { format: 'png' }).then(s => writeFileSync(`${OUT}/peso.png`, Buffer.from(s.data, 'base64')));
await enfoca('#gm-set-0-0 [data-field="reps"]'); await teclea('10');
await ev(`document.querySelector('#gm-set-0-0 .gm-check').click()`); await sleep(700); L = await lee();
check('marcada la serie, queda en 12.5 y no en el número gris', L && L.v === '12.5' && Number(L.guardado) === 12.5, JSON.stringify(L));

// Las demás: todas las de la página, recorridas una por una.
const otras = await ev(`(()=>{ const r=[]; document.querySelectorAll('input[inputmode="decimal"]').forEach(k=>{ if(k.readOnly) return; const de=k.value; k.value='61,5'; k.dispatchEvent(new Event('input',{bubbles:true})); r.push([k.id||k.dataset.field,k.type,k.value]); k.value=de; }); return r; })()`);
check('las otras casillas con decimales también (' + (otras || []).length + ')', Array.isArray(otras) && otras.length >= 17 && otras.every(o => o[1] === 'text' && o[2] === '61.5'), JSON.stringify((otras || []).filter(o => o[2] !== '61.5')));
check('cero errores de JavaScript', jsErrors.length === 0, jsErrors.join(' | ').slice(0, 300));

console.log(mal ? `\n❌ ${mal} por corregir` : '\n✅ Todo bien');
ws.close(); chrome.kill(); srv.kill();
process.exit(mal ? 1 : 0);
