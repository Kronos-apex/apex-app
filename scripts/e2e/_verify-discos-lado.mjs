// _verify-discos-lado.mjs — «EN CADA LADO: 20 + 1,25» (v783) EN LA PANTALLA DONDE SE ENTRENA.
//
// La suite vigila la cuenta (`discosPorLado`, `discosPorLadoTexto`) y el cableado. Esto prueba lo que la suite no puede:
// que la tarjeta se PINTE bajo la barra elegida y SOLO ahí, que diga los discos del número gris y luego los del número
// que la persona escribe (sin repintar el guiado), que se esconda cuando no hay discos que poner, que pase a la serie
// siguiente al marcar, que se LEA en los dos temas y que quepa a 360 px, también con letra grande.
//
// Sin login ni red: monta la app local (la nube está sellada en localhost, v298) con una asesorada INVENTADA que ya
// entrenó hip thrust con barra de 15 (el caso del harness de la barra).
//   node scripts/e2e/_verify-discos-lado.mjs      · exit 1 si algo falla · cero jsErrors
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8899, DBG = 9459;
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-discos-lado';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/discoslado-' + Date.now(), '--no-first-run',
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
for (let i = 0; i < 90; i++) { if (await ev(`typeof renderClientToday==='function' && typeof gmLadoCard==='function' && !!window._aviUpdateBusy`)) break; await sleep(500); }
await sleep(1500);

const results = [];
const check = (n, c, x = '') => { results.push((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
const CID = 'qa-discos';

// Rutina: hip thrust (barra elegida 15 en su historial), sentadilla (sin barra elegida: se le pregunta) y curl en
// polea (no lleva barra). Los dos últimos son los CONTROLES de «solo ahí».
const MONTAR = (tema) => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  document.body.classList.toggle('dark', ${tema === 'oscuro'});
  document.documentElement.setAttribute('data-theme','${tema === 'oscuro' ? 'dark' : 'light'}');
  document.documentElement.removeAttribute('data-fs');
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const cat=(id,sets,reps)=>Object.assign({},DB.exercises.find(e=>e.id===id),{sets,reps:String(reps)});
  const exs=[cat('e42',3,10),cat('e13',3,8),cat('e256',3,12)];
  const client={id:'${CID}',name:'Prueba Discos',sex:'F',level:'Intermedio',goal:'Recomposición',days:3,weight:70,height:162,age:30,
    createdAt:'2026-06-01T10:00:00.000Z',startDate:'2026-06-01',
    routines:[{id:'rd1',name:'Pierna',day:days[new Date().getDay()],restSec:90,reviewed:true,note:'',exercises:exs}],habits:{water:{},steps:{}}};
  const d=n=>new Date(Date.now()-n*86400000).toISOString();
  const hist=[
    {id:'hd1',sessionId:'sd1',routineId:'rd1',routineName:'Pierna',date:d(3),finishedAt:d(3),doneSets:3,totalSets:3,totalVol:2550,
     exercises:[{id:'e42',name:'Hip Thrust con Barra',bar:15,sets:Array.from({length:3},()=>({kg:'85',reps:'10',done:true}))}]},
  ];
  DB.clients=[client]; DB.history={'${CID}':hist};
  DB.prs={'${CID}':{e42:{kg:85,reps:10,date:d(3),name:'Hip Thrust con Barra',muscle:'gluteo'}}};
  DB.bodyweight={}; DB.nutrition={}; DB.medidas={}; DB.photos={};
  CUR.clientId='${CID}'; CUR.loggedAs='client'; CUR.trainAgain=false; CUR.todayOverride=null; CUR.todayExpanded=null; CUR.todayWorking=null;
  Object.keys(localStorage).filter(k=>/^done_|^log_|^session_|^mood_|^wshow_|^wuopen_|^barra_|^lastre_|^ax_news_seen|^coachmute_/.test(k)).forEach(k=>localStorage.removeItem(k));
  if(typeof AVI_NEWS!=='undefined')localStorage.setItem('ax_news_seen',String(AVI_NEWS.reduce((m,x)=>Math.max(m,x.v),0)));
  try{Object.defineProperty(window,'Notification',{configurable:true,value:{permission:'granted',requestPermission:async()=>'granted'}});}catch(e){}
  if(typeof GM==='object'&&GM) GM.barOpen=null;
  showScreen('s-client'); cnTab('cn-today',document.querySelector('.cntab'),true);
  renderClientToday(client);
  if(typeof ntClose==='function')ntClose(false);
  if(typeof expandTodayWorkout==='function')expandTodayWorkout();
  return {ok:true};
}catch(e){return {ok:false,err:e.message+' | '+((e.stack||'').split('\\n')[1]||'')};}})()`;

// 🔴 Contraste compuesto capa por capa, con la transparencia del texto y la opacidad de los ancestros (v682).
const CONTRASTE = `const col=s=>{const m=(s.match(/[\\d.]+/g)||[]).map(Number);return {r:m[0],g:m[1],b:m[2],a:m.length>3?m[3]:1};};
  const efectivo=el=>{ const capas=[]; for(let n=el;n;n=n.parentElement){ const c=col(getComputedStyle(n).backgroundColor); if(c.a>0){capas.push(c); if(c.a>=1) break;} }
    let f={r:255,g:255,b:255}; for(let i=capas.length-1;i>=0;i--){ const c=capas[i]; f={r:c.r*c.a+f.r*(1-c.a),g:c.g*c.a+f.g*(1-c.a),b:c.b*c.a+f.b*(1-c.a)}; } return [f.r,f.g,f.b]; };
  const lum=c=>{const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2];};
  const opac=el=>{ let o=1; for(let n=el;n;n=n.parentElement){ const v=parseFloat(getComputedStyle(n).opacity); if(!isNaN(v)) o*=v; } return o; };
  const ratio=el=>{const t=col(getComputedStyle(el).color);const f=efectivo(el);
    const ta=t.a*opac(el);
    const tc=[t.r*ta+f[0]*(1-ta),t.g*ta+f[1]*(1-ta),t.b*ta+f[2]*(1-ta)];
    const x=lum(tc),y=lum(f);return +((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2);};`;

// La tarjeta de UN ejercicio, como la ve la persona.
const LADO = ei => `(()=>{ ${CONTRASTE}
  const c=document.getElementById('gm-lado-${ei}');
  if(!c) return {existe:false};
  const r=c.getBoundingClientRect(), t=c.querySelector('.gm-lado-t'), s=c.querySelector('.gm-lado-s'), svg=c.querySelector('svg');
  const visible=!c.hidden&&c.offsetHeight>0;
  // ¿se sale algo de la tarjeta? (texto largo, letra grande)
  const fuera=[...c.querySelectorAll('*')].some(n=>{ const b=n.getBoundingClientRect(); return b.width>0&&(b.right>r.right+1||b.left<r.left-1); });
  return {existe:true, visible, si:c.dataset.si, titulo:t?t.textContent:'', sub:s?s.textContent:'',
    rT:t&&visible?ratio(t):0, rS:s&&visible?ratio(s):0, der:Math.round(r.right), izq:Math.round(r.left), ancho:innerWidth, fuera,
    svgOculto:!!svg&&svg.getAttribute('aria-hidden')==='true', discos:svg?svg.querySelectorAll('.lp').length:0,
    debajoDeLaBarra:!!(c.previousElementSibling&&c.previousElementSibling.classList.contains('gm-bar')) };
})()`;
// Lo que la app calcula para un número y una barra (la tarjeta tiene que decir ESO, no otra cosa).
const ESPERADO = (kg, bar) => ev(`(()=>{ const t=discosPorLadoTexto(${JSON.stringify(kg)},${JSON.stringify(bar)}); return t?{titulo:t.titulo,sub:t.sub}:null; })()`);
const TECLEAR = (ei, si, v) => ev(`(()=>{ const k=document.querySelector('#gm-set-${ei}-${si} [data-field="kg"]'); if(!k) return 'sin casilla';
  k.focus(); k.value=${JSON.stringify(v)}; k.dispatchEvent(new Event('input',{bubbles:true}));
  return {foco:document.activeElement===k, sug:k.dataset.sug||null}; })()`);

for (const tema of ['claro', 'oscuro']) {
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema === 'oscuro' ? 'dark' : 'light' }] });
  const m = await ev(MONTAR(tema));
  check(`${tema}: CONTROL · se montó la asesorada`, m && m.ok, JSON.stringify(m));
  if (!m || !m.ok) break;
  await sleep(1400);
  await ev(`(()=>{ const b=[...document.querySelectorAll('.mood-btn')][0]; if(b)b.click(); return 1; })()`); await sleep(1400);
  const hay = await ev(`[0,1,2].map(i=>!!document.getElementById('gm-ex-'+i))`);
  check(`${tema}: CONTROL · el guiado pinta los 3 ejercicios`, Array.isArray(hay) && hay.every(Boolean), JSON.stringify(hay));
  if (!Array.isArray(hay) || !hay[0]) break;
  await ev(`document.getElementById('gm-ex-0').scrollIntoView({block:'start'}); 1`); await sleep(300);

  // 1) Con el número gris: la tarjeta dice los discos de ESE número, con la barra de 15 que eligió.
  const sug = await ev(`(()=>{ const k=document.querySelector('#gm-set-0-0 [data-field="kg"]'); return k&&k.dataset.sug||null; })()`);
  let L = await ev(LADO(0));
  let E = await ESPERADO(sug, 15);
  check(`${tema}: CONTROL · el hip thrust trae número gris`, !!sug, String(sug));
  check(`${tema}: la tarjeta sale bajo la línea de la barra, en la primera serie`, L.existe && L.visible && L.debajoDeLaBarra && L.si === '0', JSON.stringify(L));
  check(`${tema}: dice los discos del número gris (${sug} con barra de 15)`, E && L.titulo === E.titulo && L.sub === E.sub, `${L.titulo} | ${L.sub}`);
  check(`${tema}: el título se lee (≥4,5:1) y la línea de abajo también`, L.rT >= 4.5 && L.rS >= 4.5, `${L.rT} / ${L.rS}`);
  check(`${tema}: cabe a 360 px y nada se sale de la tarjeta`, L.der <= L.ancho && L.izq >= 0 && !L.fuera, JSON.stringify({ der: L.der, ancho: L.ancho, fuera: L.fuera }));
  check(`${tema}: el dibujo va oculto al lector de pantalla y lleva un disco por cada disco`, L.svgOculto && L.discos === (await ev(`discosPorLado(${JSON.stringify(sug)}).lado.length`)), JSON.stringify({ oculto: L.svgOculto, discos: L.discos }));
  await sleep(250);
  await send('Page.captureScreenshot', { format: 'png' }).then(s => writeFileSync(`${OUT}/lado-gris-${tema}.png`, Buffer.from(s.data, 'base64')));

  // 2) Escribe 42,5 → «20 + 1,25» y 62,5 con la barra de 15… sin repintar (la casilla conserva el foco).
  let k = await TECLEAR(0, 0, '42.5'); L = await ev(LADO(0));
  check(`${tema}: al escribir 42,5 → «En cada lado: 20 + 1,25», «42,5 kg de discos · 57,5 kg con la barra»`,
    L.titulo === 'En cada lado: 20 + 1,25' && L.sub === '42,5 kg de discos · 57,5 kg con la barra', `${L.titulo} | ${L.sub}`);
  check(`${tema}: escribir no repinta el guiado (la casilla sigue con el foco)`, k && k.foco === true, JSON.stringify(k));
  // 3) Un número que no cuadra lo dice; uno que no alcanza ni para un disco por lado esconde la tarjeta.
  await TECLEAR(0, 0, '43'); L = await ev(LADO(0));
  check(`${tema}: 43 → «Lo más cerca de 43 kg: 42,5 kg de discos…»`, /^Lo más cerca de 43 kg: 42,5 kg de discos/.test(L.sub) && L.visible, L.sub);
  await TECLEAR(0, 0, '1'); L = await ev(LADO(0));
  check(`${tema}: «1» (no alcanza para un disco por lado) → la tarjeta se esconde`, L.existe && !L.visible, JSON.stringify({ v: L.visible, t: L.titulo }));
  // 4) Borra → vuelve al número gris.
  await TECLEAR(0, 0, ''); L = await ev(LADO(0)); E = await ESPERADO(sug, 15);
  check(`${tema}: al borrar vuelve a los discos del número gris`, L.visible && E && L.titulo === E.titulo && L.sub === E.sub, `${L.titulo} | ${L.sub}`);
  // 5) CONTROL: escribir en OTRA serie no mueve la tarjeta (es de la próxima serie, no de la última que se tocó).
  await TECLEAR(0, 1, '100'); L = await ev(LADO(0));
  check(`${tema}: CONTROL · escribir en la serie 2 no cambia la tarjeta de la serie 1`, L.si === '0' && L.titulo === E.titulo, `${L.si} · ${L.titulo}`);
  // 6) Marca la serie 1 → la tarjeta pasa a la serie 2 y dice SUS 100 kg.
  await TECLEAR(0, 0, '60');
  await ev(`(()=>{ document.getElementById('gm-chk-0-0').click(); return 1; })()`); await sleep(600);
  await ev(`(()=>{ if(typeof gmSkipRest==='function') try{ gmSkipRest(); }catch(e){} return 1; })()`); await sleep(500);
  L = await ev(LADO(0));
  check(`${tema}: al marcar la serie 1, la tarjeta pasa a la 2 y dice sus 100 kg («20 + 20 + 10»)`,
    L.si === '1' && L.titulo === 'En cada lado: 20 + 20 + 10' && L.sub === '100 kg de discos · 115 kg con la barra', `${L.si} · ${L.titulo} | ${L.sub}`);

  // 7) CONTROLES de «solo ahí»: sentadilla sin barra elegida (se le pregunta) y curl en polea (no lleva barra).
  L = await ev(LADO(1));
  const preg = await ev(`!!document.querySelector('#gm-ex-1 .gm-bar-q')`);
  check(`${tema}: CONTROL · la sentadilla, con la barra sin elegir, pregunta y NO trae tarjeta`, preg === true && !L.existe, JSON.stringify({ preg, existe: L.existe }));
  L = await ev(LADO(2));
  check(`${tema}: CONTROL · el curl en polea (sin barra) no trae tarjeta`, !L.existe, JSON.stringify(L));
  // 8) Elige la barra de 20 en la sentadilla → aparece, con la barra que eligió.
  await ev(`gmPickBar(1,20); 1`); await sleep(500);
  const sug1 = await ev(`(()=>{ const k=document.querySelector('#gm-set-1-0 [data-field="kg"]'); return k&&k.dataset.sug||null; })()`);
  L = await ev(LADO(1));
  if (sug1) {
    E = await ESPERADO(sug1, 20);
    check(`${tema}: al elegir la barra de 20, la sentadilla trae su tarjeta con esa barra`, L.existe && L.visible && E && L.sub === E.sub, `${L.titulo} | ${L.sub}`);
  } else {
    // sin historial puede no haber número gris: la tarjeta existe escondida y sale al escribir
    check(`${tema}: al elegir la barra de 20 la sentadilla trae su tarjeta (escondida sin número)`, L.existe && !L.visible, JSON.stringify(L));
    await TECLEAR(1, 0, '40'); L = await ev(LADO(1));
    check(`${tema}: y al escribir 40 dice «20» por lado y 60 con la barra`, L.visible && L.titulo === 'En cada lado: 20' && L.sub === '40 kg de discos · 60 kg con la barra', `${L.titulo} | ${L.sub}`);
  }
  // 9) Letra grande: sigue cabiendo.
  await ev(`document.documentElement.setAttribute('data-fs','xl'); 1`); await sleep(400);
  await ev(`document.getElementById('gm-lado-0').scrollIntoView({block:'center'}); 1`); await sleep(250);
  L = await ev(LADO(0));
  check(`${tema}: con letra grande cabe y nada se sale`, L.visible && L.der <= L.ancho && !L.fuera, JSON.stringify({ der: L.der, fuera: L.fuera }));
  await send('Page.captureScreenshot', { format: 'png' }).then(s => writeFileSync(`${OUT}/lado-xl-${tema}.png`, Buffer.from(s.data, 'base64')));
  await ev(`document.documentElement.removeAttribute('data-fs'); 1`);
}
check('cero errores de JS', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));

console.log(results.join('\n'));
console.log('capturas en ' + OUT);
const malos = results.filter(x => x.startsWith('❌')).length;
console.log(`\n${malos ? '🔴' : '✅'} discos por lado: ${results.length - malos}/${results.length}`);
try { ws.close(); } catch {} chrome.kill(); srv.kill();
process.exit(malos ? 1 : 0);
