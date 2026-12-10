// _verify-reps-lado.mjs — «REPS POR PIERNA» Y ESCALADORES EN SEGUNDOS (v784) EN LA PANTALLA DONDE SE ENTRENA.
//
// La suite vigila la regla (`repsLadoOf`, `repsRotulo`, `EX_SEGUNDOS`) y el cableado. Esto prueba lo que la suite no
// puede: que el rótulo bajo la casilla se PINTE, que quepa a 360 px sin empujar la casilla de al lado (también con
// letra grande), que la copia VIEJA de escaladores (sin modalidad, «20» reps) salga en segundos con el cronómetro, y
// que el héroe de Hoy diga «por pierna».
//
// Sin login ni red: monta la app local (la nube está sellada en localhost, v298) con una asesorada INVENTADA.
//   node scripts/e2e/_verify-reps-lado.mjs      · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8898, DBG = 9458;
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-reps-lado';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/repslado-' + Date.now(), '--no-first-run',
  '--window-size=360,800', `http://localhost:${PORT}/`]);
async function fp() { for (let i = 0; i < 120; i++) { try { const t = await (await fetch(`http://localhost:${DBG}/json/list`)).json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('no page'); }
const page = await fp(); const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map(); const jsErrors = [];
ws.on('message', d => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') jsErrors.push((m.params?.exceptionDetails?.exception?.description || 'exception').split('\n')[0]); });
const send = (m, p = {}) => new Promise(res => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.value; };
await new Promise(r => ws.on('open', r)); await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 800, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setScrollbarsHidden', { hidden: true });
for (let i = 0; i < 90; i++) { if (await ev(`typeof renderClientToday==='function' && typeof repsRotulo==='function' && !!window._aviUpdateBusy`)) break; await sleep(500); }
await sleep(1500);

const results = [];
const check = (n, c, x = '') => { results.push((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
const CID = 'qa-reps';

// Rutina: zancada búlgara (por pierna, con kilos), russian twist (conteo total), la copia VIEJA de escaladores (sin
// modalidad, «20» reps, como la tienen 19 personas) y press de banca (CONTROL: «REPS» a secas).
const MONTAR = (tema, abrir = true) => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.body.classList.toggle('dark', ${tema === 'oscuro'});
  document.documentElement.setAttribute('data-theme','${tema === 'oscuro' ? 'dark' : 'light'}');
  document.documentElement.removeAttribute('data-fs');
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const escViejo=cat('e81',3,20); delete escViejo.track; escViejo.type='Bodyweight';
  const exs=[cat('e40',3,10),cat('e62',3,20),escViejo,cat('e1',3,10)];
  const client={id:'${CID}',name:'Prueba Reps',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:65,height:160,age:29,
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rr1',name:'Pierna y core',day:days[new Date().getDay()],restSec:90,reviewed:true,note:'',exercises:exs}],habits:{water:{},steps:{}}};
  // Con historial: sin ninguna sesión la app pinta la portada del día 1 y el héroe no sale (firstSessionMode).
  const hist=[]; for(let i=1;i<=4;i++){ const d=new Date(Date.now()-i*86400000*2).toISOString();
    hist.push({id:'h'+i,sessionId:'s'+i,routineId:'rr1',routineName:'Pierna y core',date:d,finishedAt:d,doneSets:12,totalSets:12,exercises:[]}); }
  DB.clients=[client]; DB.history={'${CID}':hist}; DB.prs={'${CID}':{}};
  DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null; CUR.todayWorking=null;
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood_|^wshow_|^wuopen_|^barra_|^lastre_|^ax_news_seen|^coachmute_/.test(k)).forEach(k=>localStorage.removeItem(k));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  const dosis=[...document.querySelectorAll('.thl-d')].map(n=>n.textContent.trim());
  ${abrir ? "if(typeof expandTodayWorkout==='function')expandTodayWorkout();" : ''}
  return {ok:true,dosis};
}catch(e){return {ok:false,err:e.message+' | '+((e.stack||'').split('\\n')[1]||'')};}})()`;

// La primera serie de un ejercicio: rótulos, si caben y si las dos casillas quedan a la misma altura.
const SERIE = ei => `(()=>{
  const row=document.getElementById('gm-set-${ei}-0'); if(!row) return {existe:false};
  const rr=row.getBoundingClientRect();
  const celdas=[...row.querySelectorAll('.gm-sinput')].map(inp=>{ const cel=inp.parentElement, lb=cel.querySelector('.gm-sinput-label');
    const cb=cel.getBoundingClientRect(), lbb=lb?lb.getBoundingClientRect():null, lh=lb?parseFloat(getComputedStyle(lb).lineHeight)||11:11;
    return {campo:inp.dataset.field, valor:inp.value, ph:inp.placeholder, top:Math.round(inp.getBoundingClientRect().top),
      rotulo:lb?lb.textContent:'', lineas:lbb?Math.round(lbb.height/lh):0,
      cabe:!!lbb&&lbb.left>=cb.left-1&&lbb.right<=cb.right+1&&lb.scrollWidth<=lb.clientWidth+1}; });
  const crono=!!row.querySelector('.gm-timer-go');
  return {existe:true, celdas, crono, der:Math.round(rr.right), ancho:innerWidth};
})()`;

for (const tema of ['claro', 'oscuro']) {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema === 'oscuro' ? 'dark' : 'light' }] });
  // Primero el héroe de Hoy, cerrado, para la captura; después se monta otra vez y se abre el guiado.
  await ev(MONTAR(tema, false)); await sleep(900);
  await ev(`(()=>{ const h=document.getElementById('cn-today-head'); if(h) h.scrollIntoView({block:'start'}); return 1; })()`); await sleep(300);
  await send('Page.captureScreenshot', { format: 'png' }).then(s => writeFileSync(`${OUT}/heroe-${tema}.png`, Buffer.from(s.data, 'base64')));
  const m = await ev(MONTAR(tema));
  check(`${tema}: CONTROL · se montó la asesorada`, m && m.ok, JSON.stringify(m && (m.err || '')));
  if (!m || !m.ok) break;
  // El héroe de Hoy: «3 × 10 por pierna» en la búlgara y «3 × 30s» en los escaladores viejos.
  check(`${tema}: CONTROL · el héroe pinta las dosis`, Array.isArray(m.dosis) && m.dosis.length >= 4, JSON.stringify(m.dosis));
  check(`${tema}: el héroe dice «3 × 10 por pierna» en la zancada búlgara`, (m.dosis || []).includes('3 × 10 por pierna'), JSON.stringify(m.dosis));
  check(`${tema}: el héroe dice «3 × 30s» en los escaladores de la rutina vieja`, (m.dosis || []).includes('3 × 30s'), JSON.stringify(m.dosis));
  await sleep(1400);
  await ev(`(()=>{ const b=[...document.querySelectorAll('.mood-btn')][0]; if(b)b.click(); return 1; })()`); await sleep(1400);
  const hay = await ev(`[0,1,2,3].map(i=>!!document.getElementById('gm-ex-'+i))`);
  check(`${tema}: CONTROL · el guiado pinta los 4 ejercicios`, Array.isArray(hay) && hay.every(Boolean), JSON.stringify(hay));
  if (!Array.isArray(hay) || !hay[0]) break;

  for (const fs of ['normal', 'xl']) {
    if (fs === 'xl') { await ev(`document.documentElement.setAttribute('data-fs','xl'); 1`); await sleep(400); }
    const S = [];
    for (const ei of [0, 1, 2, 3]) S.push(await ev(SERIE(ei)));
    const reps = s => (s.celdas || []).find(c => c.campo === 'reps') || {};
    const kg = s => (s.celdas || []).find(c => c.campo === 'kg') || {};
    // 1) Zancada búlgara: KG + «REPS POR PIERNA», que cabe en su celda sin bajar la casilla de reps
    check(`${tema}/${fs}: la búlgara dice «REPS POR PIERNA» bajo la casilla`, reps(S[0]).rotulo === 'REPS POR PIERNA', JSON.stringify(reps(S[0])));
    // Con letra normal se parte en dos («REPS POR / PIERNA», medido 10-dic); lo que importa es que quepa y que las dos
    // casillas sigan a la misma altura (el check de abajo), no el número de líneas.
    check(`${tema}/${fs}: el rótulo cabe en su celda${fs === 'normal' ? ' (máximo 2 líneas)' : ''}`, reps(S[0]).cabe && (fs === 'xl' || reps(S[0]).lineas <= 2), JSON.stringify(reps(S[0])));
    check(`${tema}/${fs}: las casillas de kilos y reps quedan a la misma altura`, Math.abs((kg(S[0]).top || 0) - (reps(S[0]).top || 99)) <= 2, `kg ${kg(S[0]).top} · reps ${reps(S[0]).top}`);
    check(`${tema}/${fs}: la fila cabe a 360 px`, S[0].der <= S[0].ancho, `${S[0].der} / ${S[0].ancho}`);
    // 2) Russian twist: el número es el total
    check(`${tema}/${fs}: el russian twist dice «REPS EN TOTAL»`, reps(S[1]).rotulo === 'REPS EN TOTAL' && reps(S[1]).cabe, JSON.stringify(reps(S[1])));
    // 3) Escaladores de la rutina vieja: segundos con cronómetro, 30 y no 20
    const sec = (S[2].celdas || []).find(c => c.campo === 'secs') || {};
    check(`${tema}/${fs}: los escaladores viejos piden SEGUNDOS (30, no sus «20» reps) y traen el cronómetro`,
      sec.rotulo === 'SEG' && sec.valor === '30' && S[2].crono && !reps(S[2]).campo, JSON.stringify({ sec, crono: S[2].crono }));
    // 4) CONTROL: el press de banca sigue con «REPS» a secas
    check(`${tema}/${fs}: CONTROL · el press de banca dice «REPS»`, reps(S[3]).rotulo === 'REPS', JSON.stringify(reps(S[3])));
    await ev(`document.getElementById('gm-ex-0').scrollIntoView({block:'start'}); 1`); await sleep(300);
    await send('Page.captureScreenshot', { format: 'png' }).then(s => writeFileSync(`${OUT}/reps-${fs}-${tema}.png`, Buffer.from(s.data, 'base64')));
    await ev(`document.getElementById('gm-ex-2').scrollIntoView({block:'start'}); 1`); await sleep(300);
    await send('Page.captureScreenshot', { format: 'png' }).then(s => writeFileSync(`${OUT}/escaladores-${fs}-${tema}.png`, Buffer.from(s.data, 'base64')));
  }
  await ev(`document.documentElement.removeAttribute('data-fs'); 1`);
}
check('cero errores de JS', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));

console.log(results.join('\n'));
console.log('capturas en ' + OUT);
const malos = results.filter(x => x.startsWith('❌')).length;
console.log(`\n${malos ? '🔴' : '✅'} reps por lado: ${results.length - malos}/${results.length}`);
try { ws.close(); } catch {} chrome.kill(); srv.kill();
process.exit(malos ? 1 : 0);
