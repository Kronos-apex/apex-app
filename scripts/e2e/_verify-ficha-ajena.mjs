// ──────────────────────────────────────────────────────────────────────────────────────────────
// _verify-ficha-ajena.mjs — UNA FICHA DAÑADA O CON CÓDIGO NO MANDA EN EL PANEL DEL COACH (v835)
//
// Abre la app de verdad en Chrome, le entrega al panel filas como las daría la nube (las sirve un cliente
// falso: no toca la base ni a nadie real) y afirma la CONSECUENCIA:
//   · ninguna etiqueta del dato llega viva a la página y nada corre, ni al pintar ni al tocar los botones;
//   · una ficha rota no se lleva a las demás: las sanas salen con su nombre;
//   · CONTROL: la misma ficha SIN pasar por la entrada sí corre — si no, la prueba no estaría midiendo nada.
//
//   node scripts/e2e/_verify-ficha-ajena.mjs
// ──────────────────────────────────────────────────────────────────────────────────────────────
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { afirmador, salir } from './_afirma.mjs';
const A = afirmador('ficha ajena en el panel');
const PORT = 8823, DP = 9323, APP = `http://localhost:${PORT}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', `--remote-debugging-port=${DP}`, '--user-data-dir=' + process.env.TEMP + '/ficha-' + Date.now(), '--no-first-run', '--window-size=390,1400', APP]);
async function fp() { for (let i = 0; i < 60; i++) { try { const t = await (await fetch(`http://localhost:${DP}/json/list`)).json(); const p = t.find(x => x.type === 'page' && x.url.includes(String(PORT))); if (p) return p; } catch (e) {} await sleep(300); } throw new Error('Chrome no abrió'); }
const ws = new WebSocket((await fp()).webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map();
ws.on('message', d => { const m = JSON.parse(d); A.verError(m); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } });
const send = (m, p = {}) => new Promise(res => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.exceptionDetails ? 'ERR ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300) : r.result?.value; };
const waitFor = async (e, ms = 25000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await ev(e) === true) return true; await sleep(300); } return false; };
await new Promise(r => ws.on('open', r));
await send('Page.enable'); await send('Runtime.enable');
A.ok(await waitFor(`typeof renderClients==='function'&&typeof _hydrateCoachFromRows==='function'&&typeof viewPhoto==='function'&&typeof gp==='function'`), 'los módulos del coach cargaron');

const montaje = await ev(`(async()=>{
  window.__n=0; window.marca=()=>{window.__n++;};
  const X='<img src=x class=vivo onerror=marca()>', Q="a');marca();//";
  const hoy=new Date().toISOString();
  const sana=(i,name)=>({user_id:'00000000-0000-4000-8000-00000000000'+i,coach_id:'coach',role:'client',profile:{name,level:'Principiante',goal:'Recomposición',tier:'pro',days:4},routines:[{id:'r'+i,name:'Pierna',day:'Lunes',exercises:[{id:'e1',name:'Sentadilla',muscle:'Cuádriceps',sets:3,reps:10}]}],history:[],msgs:[],bodyweight:[]});
  const mala=sana(3,'Mala');
  Object.assign(mala.profile,{level:X,goal:X,days:X,phone:Q,painCare:[{id:Q,area:X,level:X,triaje:X,status:'open',ts:Date.now(),date:hoy}]});
  mala.routines=[{id:Q,name:X,day:'Lunes',restSec:X,muscles:[X],exercises:[{id:Q,name:X,muscle:X,sets:X,reps:X,restSec:X}]}];
  mala.history=[{id:Q,date:hoy,name:X,rn:X,mood:X,exercises:[{id:Q,name:X,muscle:X,sets:[{kg:X,r:X}]}]}];
  mala.msgs=[{id:Q,from:'client',text:X,date:hoy,img:Q}];
  window.__filas=[sana(1,'Ana Prueba'),{user_id:'00000000-0000-4000-8000-000000000008',profile:null,routines:'x',history:{},msgs:3},{user_id:'00000000-0000-4000-8000-000000000009',profile:{name:7,level:{a:1},goal:[1]},routines:[null],history:[null,{date:{a:1}}],msgs:[null]},mala,sana(2,'Beto Prueba')];
  window.__pesada={prs:{[Q]:{val:X,unit:X,reps:X,name:X,date:hoy}},medidas:[{date:hoy,cintura:X,brazo_d:X}],nutrition:{plan:X,kcal:X,log:[{n:X,g:X,kcal:X}]},photos:[{id:Q,date:hoy,src:'data:image/png;base64,AA" onerror="marca()',note:X}]};
  const copia=o=>JSON.parse(JSON.stringify(o));
  const falso=datos=>{ const p=new Proxy(function(){}, {get:(t,k)=>k==='then'?(ok=>ok({data:copia(datos()),error:null})):(()=>p)}); return p; };
  AUTH.client=()=>({from:()=>({select:c=>falso(()=>/prs/.test(c)?window.__pesada:window.__filas)}),auth:{getUser:async()=>({data:{user:{id:'coach'}}})},storage:{from:()=>falso(()=>null)}});
  AUTH.getUser=async()=>({id:'coach'});
  CUR.loggedAs='coach'; showScreen('s-coach');
  return 'ok';
})()`);
A.ok(montaje === 'ok', 'el montaje quedó listo', montaje);

// Toca todo lo que tenga la comilla del dato: el botón se ejecuta como lo haría un dedo.
const tocar = `(()=>{let n=0;document.querySelectorAll('#s-coach [onclick],.sroom [onclick],.mo [onclick],#m-photo [onclick]').forEach(b=>{const t=b.getAttribute('onclick')||'';if(!/marca/.test(t))return;n++;try{new Function('event',t).call(b,{stopPropagation(){},preventDefault(){},target:b});}catch(e){}});return n;})()`;
const estado = `({corrio:window.__n,vivas:document.querySelectorAll('img.vivo').length})`;

const limpio = await ev(`(async()=>{const r=await UD.loadCoachClients(); _hydrateCoachFromRows(r); renderAll(); gp('p-clients'); return r.length;})()`);
A.ok(limpio === 5, 'las cinco filas entran', limpio); await sleep(500);
const lista = await ev(`document.getElementById('p-clients').innerText`);
A.ok(/Ana Prueba/.test(lista) && /Beto Prueba/.test(lista) && /Sin nombre/.test(lista), 'las sanas y las dañadas salen en la lista', String(lista).slice(0, 200));
let e = await ev(estado); A.ok(e.corrio === 0 && e.vivas === 0, 'la lista no corre nada', e);
for (const pid of ['00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000001']) {
  const r = await ev(`(async()=>{openDetail('${pid}'); await new Promise(r=>setTimeout(r,900)); return document.getElementById('p-detail').classList.contains('on')&&document.getElementById('p-detail').innerText.length>200;})()`);
  await ev(tocar); await sleep(250); e = await ev(estado);
  A.ok(r === true, 'la ficha …' + pid.slice(-1) + ' abre', r); A.ok(e.corrio === 0 && e.vivas === 0, 'y no corre nada, ni al tocar', e);
}
for (const p of ['p-msgs', 'p-home']) { await ev(`gp('${p}')`); await sleep(400); await ev(tocar); }
e = await ev(estado); A.ok(e.corrio === 0 && e.vivas === 0, 'mensajes e inicio tampoco', e);

// El enlace con la sesión de otra cuenta, en el arranque de verdad
const tk = s => 'x.' + Buffer.from(JSON.stringify({ sub: s })).toString('base64url') + '.y';
await ev(`localStorage.setItem('avi_auth',JSON.stringify({user:{id:'yo'},access_token:'${tk('yo')}',refresh_token:'z',expires_at:9999999999}))`);
await send('Page.navigate', { url: APP + '?x=1#access_token=' + tk('otra') + '&refresh_token=r&type=recovery&expires_in=3600&token_type=bearer' });
await waitFor(`typeof AUTH!=='undefined'&&typeof renderClients==='function'`); await sleep(700);
const enl = await ev(`({hash:location.hash,buscar:location.search,rec:window._aviRecovery,mio:(JSON.parse(localStorage.getItem('avi_auth')||'{}').user||{}).id||null})`);
A.ok(enl.hash === '' && enl.buscar === '' && enl.rec === false && enl.mio !== 'otra', 'el enlace de otra cuenta se descarta', enl);

// CONTROL: sin la limpieza de la entrada, la misma ficha SÍ corre (con la app anterior)
await ev(`localStorage.clear()`); await send('Page.navigate', { url: APP + '?control=1' });
await waitFor(`typeof renderClients==='function'&&typeof gp==='function'`);
await ev(`(()=>{window.__n=0;window.marca=()=>{window.__n++;};const d=document.createElement('div');d.innerHTML='<b onclick="f(\\''+esc("a');marca();//")+'\\')">x</b><img src=x class=vivo onerror=marca()>';document.body.append(d);window.f=()=>{};d.querySelector('b').click();return 1})()`);
await sleep(400); e = await ev(estado); A.ok(e.corrio === 2 && e.vivas === 1, 'CONTROL: la sonda sí ve lo que corre (al tocar y al pintar)', e);
ws.close(); salir(A, { chrome, srv });
