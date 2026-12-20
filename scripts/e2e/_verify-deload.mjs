// Verificación E2E de la SEMANA DE DESCARGA (v434). Patrón _verify-shock: NO login real, se
// inyectan clientes fake y se fuerza la pantalla; el sello v298 protege la nube.
// Cubre lo que el motor puro NO puede ver: que la tarjeta de la asesorada se PINTE (y arriba del
// entreno), que el aviso de descarga vencida salga en el Inicio del coach, y que el peso sugerido
// que se le muestra baje el 10%. Capturas en claro y oscuro para mirarlas.
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const PORT = 8786;
const APP = `http://localhost:${PORT}/`;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PROFILE = process.env.TEMP + '/cdp-deload-' + Date.now();
const OUT = process.env.DELOAD_OUT || (process.env.TEMP + '/avi-deload');
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app', detached: false });
await sleep(1200);
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9286', '--user-data-dir=' + PROFILE, '--no-first-run', '--no-default-browser-check', '--window-size=390,844', APP], { detached: false });
async function findPage() { for (let i = 0; i < 120; i++) { try { const r = await fetch('http://localhost:9286/json/list'); const t = await r.json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('no page'); }
const page = await findPage();
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 200 * 1024 * 1024 });
let msgId = 1; const pending = new Map(); const jsErrors = [];
ws.on('message', d => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); } else if (m.method === 'Runtime.exceptionThrown') jsErrors.push((m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || '?').split('\n')[0]); });
const send = (method, params = {}) => new Promise((res, rej) => { const id = msgId++; pending.set(id, { resolve: res, reject: rej }); ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => { try { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result?.value; } catch (e) { return '<<err:' + e.message + '>>'; } };
const evj = async expr => JSON.parse(await ev(`JSON.stringify(${expr})`));
const waitFor = async (expr, ms = 45000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await ev(expr)) return true; } catch {} await sleep(300); } return false; };
await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
await send('Runtime.enable'); await send('Page.enable');

let fails = 0;
const check = (name, ok, detail) => { log(`  ${ok ? 'OK' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); if (!ok) fails++; };
// R2.6: la captura tiene que traer el elemento EN VISTA, no la parte de la pantalla que tocó.
const shot = async (name, sel) => {
  if (sel) { await ev(`(()=>{const e=document.querySelector('${sel}');if(e)e.scrollIntoView({block:'center'});})()`); await sleep(300); }
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(r.data, 'base64'));
};
// El tema real vive en `data-theme` del <html> (app-1-infra), no en una clase del body.
const setTheme = async t => { await ev(`(()=>{document.documentElement.setAttribute('data-theme','${t}');})()`); await sleep(300); };

// Cliente con plan y descarga activa. `DL_OFF` = días desde que empezó (para probar «vencida»).
const fixture = (offDays) => `(()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  const c={id:'a1',name:'Karen Prueba',level:'Intermedio',days:4,tier:'premium',goal:'Ganar músculo',notes:'',
    weight:62,height:165,age:29,sex:'F',activityFactor:1.55,
    payments:[{date:'2026-06-15',dueDate:new Date(Date.now()+30*864e5).toISOString().slice(0,10),amount:120000}], /* al día SIEMPRE: con '2026-12-01' fijo la prueba quedó vencida el 1-dic y la app le apagaba lo premium */
    routines:[{id:'r1',name:'Glúteo A',day:['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'][(new Date().getDay()+6)%7],restSec:90,exercises:[
      {id:'e1',name:'Hip Thrust en Máquina',muscle:'gluteo',type:'Compuesto',sets:4,reps:15},
      {id:'e2',name:'Peso Muerto Rumano',muscle:'piernas',type:'Compuesto',sets:3,reps:12}]}]};
  const r=startDeload(c,Date.now()-${offDays}*86400000);
  c.routines=r.routines; c.deload=r.deload;
  // Con historial vacío la app entra en modo «día 1» y apaga TODAS las tarjetas secundarias
  // (incluida esta), así que el fixture trae sesiones: quien está en descarga ya venía entrenando.
  const _ses=Array.from({length:12},(_,i)=>({date:new Date(Date.now()-(i+1)*3*86400000).toISOString(),
    finishedAt:new Date(Date.now()-(i+1)*3*86400000).toISOString(),doneSets:6,totalSets:6,
    exercises:[{name:'Hip Thrust en Máquina',muscle:'gluteo',track:'peso_reps',sets:[{done:true,kg:'60',reps:'15'}]}]}));
  DB.clients=[c]; DB.history={a1:_ses}; DB.prs={a1:{e1:{val:60,unit:'kg',reps:15,name:'Hip Thrust en Máquina',date:new Date(Date.now()-5*86400000).toISOString()}}}; DB.msgs={};
  window.CUR=window.CUR||{}; CUR.loggedAs='client'; CUR.clientId='a1';
  // El tour de novedades se monta encima de «Hoy» y tapa las capturas: se marca como visto.
  if(typeof ntClose==='function')ntClose(false);
  try{localStorage.setItem(_NEWS_SEEN_KEY,'9999');}catch(e){}
  return true;
}catch(e){return 'err:'+e.message+' | '+e.stack;}})()`;

try {
  await waitFor(`!!document.getElementById('s-login') && typeof showScreen==='function' && typeof startDeload==='function'`);
  await sleep(1500);

  // ── D1: la tarjeta de la asesorada se PINTA y va ARRIBA del entreno ──
  if (await ev(fixture(0)) !== true) throw new Error('fixture');
  const d1 = await evj(`(()=>{try{
    showScreen('s-client');
    if(typeof cnTab==='function'){const t=document.getElementById('tab-today'); cnTab('cn-today',t);}
    renderClientToday(DB.clients[0]);
    const el=document.getElementById('cn-deload');
    const panel=document.getElementById('cn-today');
    const ids=[...panel.children].map(x=>x.id);
    return {txt:(el&&el.innerText)||'', vis:!!(el&&el.offsetHeight>0),
      iDeload:ids.indexOf('cn-deload'), iBody:ids.indexOf('cn-today-body'), ids};
  }catch(e){return {err:e.message+' | '+e.stack};}})()`);
  if(d1.err) throw new Error('D1: '+d1.err);
  await setTheme('light'); await shot('D1-asesorada-claro','#cn-deload');
  check('D1 la asesorada VE por qué tiene menos series', d1.vis && /revoluciones|suave/i.test(d1.txt), d1.txt.replace(/\n/g, ' ').slice(0, 90));
  check('D1b va ARRIBA del entreno (explica el plan que está a punto de hacer)', d1.iDeload >= 0 && d1.iDeload < d1.iBody, `deload=${d1.iDeload} body=${d1.iBody}`);
  check('D1c sin jerga: ni «deload» ni «estancado»', !/deload|estanc/i.test(d1.txt), d1.txt.slice(0, 60));
  await setTheme('dark'); await shot('D1-asesorada-oscuro','#cn-deload'); await setTheme('light');

  // ── D2: el peso sugerido que VE la asesorada baja DE VERDAD ──
  // 🔴 ESTE CHECK ESTUVO MAL DESDE v434 Y PINTÓ VERDE SOBRE EL DEFECTO 48 VERSIONES.
  // Comparaba la sugerencia de descarga contra la sugerencia NORMAL, que ya venía SUBIDA un
  // escalón por la doble progresión: con este mismo fixture (récord 60 kg) daba 65 → 58,5, o sea
  // «bajó un 10%» ✅ mientras la persona recibía solo un 2,5% menos de lo que ya levantaba.
  // El oráculo correcto no es la otra sugerencia de la app: es EL RÉCORD, que es el peso que la
  // persona movió de verdad. Misma clase que el sabotaje verde de F7 (v477): el test le preguntaba
  // a la app por un número que la app ya tenía mal.
  const d2 = await evj(`(()=>{
    const c=DB.clients[0], ex=c.routines[0].exercises[0];
    const record=DB.prs.a1.e1.val;
    const normal=suggestFromPR(DB.prs.a1.e1,parseInt(ex.reps)||10);
    const con=_suggestKg(ex);
    return {record, normal, con, vsRecord:(con/record-1)*100};})()`);
  check('🔒 D2 el peso sugerido en descarga queda POR DEBAJO del récord (no de la sugerencia normal)',
    d2.con < d2.record && d2.vsRecord <= -10 && d2.vsRecord >= -30, JSON.stringify(d2));
  // CONTROL: sin él, D2 podría estar pasando por casualidad. Se reconstruye la cadena vieja
  // (sugerencia normal × 0,9) y se afirma que NO habría pasado la barra de D2 — con este fixture
  // daba 58,5 kg sobre un récord de 60, o sea un −2,5% que el check viejo leía como «bajó un 10%».
  const viejoKg = Math.round(d2.normal * 0.9 * 2) / 2;
  const viejoPct = (viejoKg / d2.record - 1) * 100;
  check('🔒 D2b CONTROL — la cadena vieja NO pasaría la barra de D2', viejoPct > -10,
    `vieja: ${viejoKg} kg sobre un récord de ${d2.record} = ${viejoPct.toFixed(1)}% · nueva: ${d2.con} kg = ${d2.vsRecord.toFixed(1)}%`);

  // ── D2c: a quien NO tiene récord se le dice en palabras (9 de 21 personas reales) ──
  const d2c = await evj(`(()=>{
    const c=DB.clients[0], ex=c.routines[0].exercises[0];
    const guardado=DB.prs.a1.e1; delete DB.prs.a1.e1;   // misma persona, sin récord
    let sug=null,hint=null,html='';
    try{
      sug=_suggestKg(ex);
      hint=(typeof deloadLoadHint==='function')?deloadLoadHint(c,DB.history,ex,Date.now()):null;
    }finally{ DB.prs.a1.e1=guardado; }
    return {sug, hint};})()`);
  check('🔒 D2c sin récord la app NO se queda muda: dice qué hacer con el peso',
    d2c.sug == null && !!d2c.hint && !/RIR|RPE|%/i.test(d2c.hint), JSON.stringify(d2c).slice(0, 160));

  // ── D2d: las dos líneas se PINTAN de verdad en el entreno (no basta con la función pura) ──
  // El fixture tiene los dos casos a propósito: `e1` con récord (peso bajado) y `e2` SIN récord
  // (la frase). Sin esto, lo único probado sería que el motor devuelve el texto correcto — y el
  // 66% de los ejercicios de la gente real cae justo en la rama que no tiene número.
  const d2d = await evj(`(()=>{try{
    // v789: «Empezar» abre primero «¿Cómo te sientes hoy?» (#m-animo). Se salta como lo haría ella («Saltar y empezar»);
    // sin esto el guiado no monta y D2d-control queda en rojo (pasó del 11-dic al 20-dic).
    localStorage.setItem(moodSkipKey(DB.clients[0].id),'1');
    if(typeof expandTodayWorkout==='function')expandTodayWorkout();
    const g=document.getElementById('guided-mode');
    const montado=!!g&&!g.classList.contains('hidden');
    const t=(g&&g.innerText)||'';
    return {montado, conNumero:/Peso sugerido:\\s*51\\s*kg/.test(t), bajado:/bajado a prop/i.test(t),
      frase:/mancuerna que sigue por debajo/i.test(t), viejo:/seg[úu]n tu r[ée]cord/i.test(t)};
  }catch(e){return {err:e.message};}})()`);
  if (d2d.err) throw new Error('D2d: ' + d2d.err);
  check('🔒 D2d-control el guiado MONTÓ (si no, lo de abajo no prueba nada)', d2d.montado, JSON.stringify(d2d));
  check('🔒 D2d el peso bajado se PINTA y dice que es a propósito', d2d.conNumero && d2d.bajado && !d2d.viejo, JSON.stringify(d2d));
  // v786: el guiado deja abierto SOLO el ejercicio en el que va; `e2` (sin récord) llega plegado y su frase no está en
  // pantalla hasta que lo abre. Se abre como ella (un toque en la fila plegada → `gmAbrirEj`) y se lee ESA tarjeta.
  const d2e = await evj(`(()=>{try{ gmAbrirEj(1); const card=document.getElementById('gm-ex-1');
    const t=(card&&card.innerText)||''; return {abierta:!!card&&t.length>40, frase:/mancuerna que sigue por debajo/i.test(t)};
  }catch(e){return {err:e.message};}})()`);
  check('🔒 D2e el ejercicio SIN récord, ya abierto, muestra la frase en pantalla', d2e.abierta && d2e.frase, JSON.stringify(d2e));
  // Las capturas van al SEGUNDO ejercicio: es el que no tiene récord, o sea el de la frase — que
  // es la parte nueva y la que más puede romperse al envolver en dos líneas.
  await setTheme('light'); await shot('D2-entreno-claro', '#gm-set-1-0');
  await setTheme('dark'); await shot('D2-entreno-oscuro', '#gm-set-1-0'); await setTheme('light');

  // ── D8: el récord se guarda SIN cerrar el entreno (v483) ──
  // 🔴 Hasta v483 el récord solo se escribía al llegar al 100% o al tocar «Finalizar». Medido en
  // producción el 14-ago: **62% de las sesiones con peso NO se cierran nunca** → Nayla hizo
  // Prensa de Pierna 100 kg ×15 en cinco sesiones y no tenía récord. Y la cadena sigue: sin
  // récord no hay peso sugerido, y sin peso sugerido la semana de descarga no tiene qué bajar.
  // Aquí se marca UNA sola serie de un ejercicio sin récord previo y se exige que quede guardado.
  const d8 = await evj(`(()=>{try{
    const c=DB.clients[0], rid=c.routines[0].id;
    const ex=c.routines[0].exercises[1];            // Peso Muerto Rumano: sin récord en el fixture
    const clave=ex.id||ex.name;
    const antes=!!(DB.prs.a1||{})[clave];
    setLog(rid,1,0,'kg','42.5'); setLog(rid,1,0,'reps','12');
    setDone(rid,1,0,true);                          // UNA serie, y el entreno queda a medias
    if(typeof updateClientProgress==='function')updateClientProgress(c.routines[0]);
    const pr=(DB.prs.a1||{})[clave];
    const ses=(DB.history.a1||[]).find(h=>h.routineId===rid);
    return {antes, despues:!!pr, val:pr&&pr.val, unit:pr&&pr.unit, reps:pr&&pr.reps,
      cerrada:!!(ses&&ses.finishedAt), guardada:!!ses};
  }catch(e){return {err:e.message+' | '+e.stack};}})()`);
  if (d8.err) throw new Error('D8: ' + d8.err);
  check('🔒 D8-control el ejercicio NO tenía récord antes (si no, no prueba nada)', d8.antes === false, JSON.stringify(d8));
  check('🔒 D8-control el entreno quedó SIN cerrar', d8.guardada === true && d8.cerrada === false, JSON.stringify(d8));
  check('🔒 D8 con UNA serie marcada y sin terminar, el récord YA está guardado',
    d8.despues === true && d8.val === 42.5 && d8.unit === 'kg' && d8.reps === 12, JSON.stringify(d8));

  // ── D9: y el peso sugerido de la descarga aparece gracias a ese récord ──
  // Es la cadena entera de una punta a la otra: marcar una serie → récord → sugerencia → descarga.
  const d9 = await evj(`(()=>{
    const c=DB.clients[0], ex=c.routines[0].exercises[1];
    const kg=_suggestKg(ex);
    return {kg, tope:42.5*0.85};})()`);
  check('🔒 D9 ese récord ya alimenta el peso sugerido, y viene bajado por la descarga',
    d9.kg > 0 && d9.kg < 42.5 && d9.kg <= d9.tope + 0.5, JSON.stringify(d9));

  // ── D10: la celebración «¡Nuevo récord!» sigue anunciando lo logrado a MITAD del entreno ──
  // 🔴 Es lo único que el arreglo de v483 podía romper en silencio: si el récord se escribe al
  // marcar la 3ª serie, al llegar al 100% `isBetterPR` ya no ve nada nuevo y la pantalla de fin se
  // queda MUDA — una feature que desaparece sin dar error, como el tour de novedades de v478.
  // Por eso lo logrado en el parcial se APARTA por sesión y se recupera al cerrar.
  // Ningún harness tocaba esta ruta: `_shot-finish` inyecta el HTML a mano para la captura.
  const d10 = await evj(`(()=>{try{
    const c=DB.clients[0], rt=c.routines[0], rid=rt.id;
    DB.prs.a1={};                                   // sin récords previos
    for(let ei=0;ei<rt.exercises.length;ei++){ const n=parseInt(rt.exercises[ei].sets)||3;
      for(let si=0;si<n;si++) setDone(rid,ei,si,false); }
    startNewSession(rid);
    // 1) UNA serie de un ejercicio → auto-guardado PARCIAL: aquí es donde se escribe el récord
    setLog(rid,1,0,'kg','55'); setLog(rid,1,0,'reps','12'); setDone(rid,1,0,true);
    updateClientProgress(rt);
    const trasParcial=(DB.prs.a1||{})[rt.exercises[1].id||rt.exercises[1].name];
    // 2) el resto hasta el 100% → celebración. Se espía lo que recibe la pantalla de fin.
    let capturado=null; const orig=window.showWorkoutFinish;
    window.showWorkoutFinish=function(r,info){ capturado=(info&&info.newPRs)||[]; };
    for(let ei=0;ei<rt.exercises.length;ei++){ const n=parseInt(rt.exercises[ei].sets)||3;
      for(let si=0;si<n;si++){ if(ei===1&&si===0) continue;
        setLog(rid,ei,si,'kg','20'); setLog(rid,ei,si,'reps','10'); setDone(rid,ei,si,true); } }
    updateClientProgress(rt);
    window.showWorkoutFinish=orig;
    return {trasParcial:!!trasParcial, kgParcial:trasParcial&&trasParcial.val,
      anunciados:(capturado||[]).map(p=>p.name+' '+p.val)};
  }catch(e){return {err:e.message+' | '+e.stack};}})()`);
  if (d10.err) throw new Error('D10: ' + d10.err);
  check('🔒 D10-control el récord se escribió en el guardado PARCIAL', d10.trasParcial && d10.kgParcial === 55, JSON.stringify(d10));
  check('🔒 D10 la celebración del final SÍ anuncia el récord logrado a mitad del entreno',
    (d10.anunciados || []).some(x => /Peso Muerto Rumano 55/.test(x)), JSON.stringify(d10));

  // ── D3: la tarjeta NO miente cuando la semana ya pasó ──
  if (await ev(fixture(10)) !== true) throw new Error('fixture 10');
  const d3 = await ev(`(()=>{renderClientToday(DB.clients[0]);return (document.getElementById('cn-deload')||{}).innerText||'';})()`);
  await shot('D3-vencida-asesorada','#cn-deload');
  check('D3 con la semana ya terminada el texto NO promete días que no quedan', /termin/i.test(d3) && !/quedan/i.test(d3), d3.replace(/\n/g, ' ').slice(0, 90));

  // ── D4: el coach ve el aviso de descarga VENCIDA en su Inicio ──
  // v756: la tarjeta propia (`#h-deload`, `renderDeloadAlerts`) se fue; el aviso es una fila de «Pendientes» (`#h-pend`,
  // `coachPendientesLista` → cat 'descarga'). Este paso se caía desde entonces con un JSON vacío.
  const d4 = await evj(`(()=>{
    CUR.loggedAs='coach'; showScreen('s-coach'); gp('p-home',null,'Inicio',true);
    renderPendientes();
    const el=document.getElementById('h-pend');
    return {vis:!!el&&el.style.display!=='none', txt:(el&&el.innerText)||''};})()`);
  await setTheme('light'); await shot('D4-coach-aviso-claro','#h-pend');
  check('🔒 D4 el coach ve en sus Pendientes a quién se le pasó la descarga', d4.vis && /Karen/.test(d4.txt) && /termin[óo] su descarga/i.test(d4.txt), d4.txt.replace(/\n/g, ' ').slice(0, 90));
  await setTheme('dark'); await shot('D4-coach-aviso-oscuro','#h-pend'); await setTheme('light');

  // ── D5: dentro de los 7 días el aviso NO molesta ──
  if (await ev(fixture(2)) !== true) throw new Error('fixture 2');
  const d5 = await ev(`(()=>{renderPendientes();const it=(typeof _pendItems!=='undefined'?_pendItems:[]);const d=it.filter(x=>x.cat==='descarga');return d.length?'con aviso: '+d.map(x=>x.texto).join(' | '):'sin aviso ('+it.map(x=>x.cat).join(',')+')';})()`);
  check('D5 dentro de la semana los Pendientes del coach NO avisan de la descarga (CONTROL de D4)', /^sin aviso/.test(d5), d5);

  // ── D7 (v435): las DOS pantallas de nutrición dicen lo mismo ──
  // El PO reportó «hay dos planes y son diferentes»: «Perfil» pintaba el titular escrito y «Hoy»
  // el objetivo DEL DÍA. Ahora las dos leen del mismo motor y «Hoy» explica la diferencia del día.
  if (await ev(fixture(0)) !== true) throw new Error('fixture D7');
  await ev(`(()=>{const c=DB.clients[0];
    DB.nutrition={a1:{kcal:2400,prot:150,carbs:270,fat:75,water:9,meals:3,plan:'Plan de prueba',avoid:'Fritos'}};
    delete c.deload; CUR.loggedAs='client'; CUR.clientId='a1'; showScreen('s-client');})()`);
  // ALCANCE DECLARADO: afirma lo que cada función PINTA (innerHTML), no que la pestaña esté
  // visible — eso lo cubre `_shot-profile`. Todo en UNA llamada y devolviendo las cadenas
  // directamente: repartirlo en varias evaluaciones daba cero sin decir por qué.
  const d7 = await evj(`(()=>{try{
    const txt=el=>String((document.getElementById(el)||{}).innerHTML||'').replace(/<[^>]*>/g,' ');
    renderClientToday(DB.clients[0]);
    const hoy=txt('cn-meals');
    renderNutritionClient('a1');
    const perf=txt('cn-nut-body');
    const c=DB.clients[0];
    const base=nutBaseFor(c,DB.nutrition.a1,c.weight);
    const w=nutWeekTargets(base,c.routines);
    const desvio=Math.abs(w.semanaKcal-7*base.kcalObj)/(7*base.kcalObj);
    // Se devuelven CONCLUSIONES, no las cadenas: el innerHTML del perfil pasa de 7 KB y al
    // serializarlo entero la evaluación devolvía undefined sin decir por qué.
    return {lenHoy:hoy.length, lenPerf:perf.length,
      perfTieneSemana:/semana de comida/i.test(perf)&&perf.indexOf(fmtMiles(w.promedioKcal))>=0,
      // El titular y las tarjetas de macros que van debajo tienen que decir lo MISMO.
      titularCuadra:perf.indexOf(fmtMiles(base.kcalObj))>=0&&base.kcalObj===nutMacroKcal(base.macros),
      perfSinTitularFalso:perf.indexOf(fmtMiles(base.kcalEscrito)+' ')<0||base.desfase===0,
      hoyExplica:/en la semana comes lo mismo/i.test(hoy),
      real:base.kcalObj, escrito:base.kcalEscrito, promedio:w.promedioKcal,
      desvio:Math.round(desvio*10000)/100, muestra:hoy.replace(/\s+/g,' ').slice(0,110)};
  }catch(e){return {err:e.message+' | '+(e.stack||'').split(String.fromCharCode(10))[1]};}})()`);
  if (d7.err) throw new Error('D7: ' + d7.err);
  // Para MIRAR la tarjeta nueva hay que forzar la pestaña: el poll del cliente devuelve la vista
  // a «Hoy» a los segundos y la captura salía del entreno.
  await ev(`(()=>{document.querySelectorAll('.cnp').forEach(p=>{p.classList.remove('on');p.style.display='none';});
    const p=document.getElementById('cn-profile'); p.classList.add('on'); p.style.display='block';})()`);
  await sleep(300);
  await setTheme('light'); await shot('D7-perfil-semana', '#cn-nut-body');
  await setTheme('dark'); await shot('D7-perfil-semana-oscuro', '#cn-nut-body'); await setTheme('light');
  await ev(`(()=>{document.querySelectorAll('.cnp').forEach(p=>{p.style.display='';});})()`);
  check('🔒 D7-control las dos pantallas PINTARON algo (si no, lo demás no prueba nada)',
    d7.lenHoy > 50 && d7.lenPerf > 50, 'hoy=' + d7.lenHoy + ' perfil=' + d7.lenPerf);
  check('🔒 D7 el PERFIL muestra la semana con el número que de verdad se sirve',
    d7.perfTieneSemana, 'promedio=' + d7.promedio + ' escrito=' + d7.escrito);
  check('🔒 D7b el titular escrito ya no manda, y el que se muestra CUADRA con sus macros',
    d7.escrito === 2400 && d7.real === 2355 && d7.perfSinTitularFalso && d7.titularCuadra, 'real=' + d7.real + ' escrito=' + d7.escrito + ' cuadra=' + d7.titularCuadra);
  check('🔒 D7c «Hoy» EXPLICA por qué su número no es el de la semana', d7.hoyExplica, d7.muestra);
  check('D7d la semana no se desvía de lo que promete (≤1%)', d7.desvio <= 1, 'desvío=' + d7.desvio + '%');

  // D7 dejó al cliente FUERA de descarga: se re-monta el fixture antes de probar la vuelta.
  if (await ev(fixture(2)) !== true) throw new Error('fixture D6');
  await ev(`(()=>{CUR.loggedAs='coach';showScreen('s-coach');})()`);

  // ── D6: el panel de la ficha y la vuelta al plan normal ──
  const d6 = await evj(`(()=>{
    gp('p-detail',null,'Detalle',true); CUR.clientId='a1';
    renderDeloadPanel(DB.clients[0]);
    const antes=(document.getElementById('d-deload')||{}).innerText||'';
    const series=DB.clients[0].routines[0].exercises.map(e=>e.sets);
    window.confirm=()=>true; endDeloadFor('a1');
    const despues=(document.getElementById('d-deload')||{}).innerText||'';
    return {antes, despues, series, restauradas:DB.clients[0].routines[0].exercises.map(e=>e.sets),
      sinDeload:!DB.clients[0].deload};})()`);
  await shot('D6-ficha-plan-normal','#d-deload');
  check('D6 la ficha ofrece «Volver al plan normal» y al tocarlo restaura', /Volver al plan normal/.test(d6.antes) && d6.sinDeload &&
    JSON.stringify(d6.restauradas) === JSON.stringify([4, 3]), JSON.stringify({ series: d6.series, restauradas: d6.restauradas }));
  check('D6b tras volver, la ficha ofrece activarla de nuevo', /Semana de descarga/.test(d6.despues), d6.despues.slice(0, 50));

  // ── D11 · DESCARGA PROGRAMADA (v532) ────────────────────────────────────────────────────
  // Pedido del PO: elegir cuándo empieza, cuánto dura y hacerlo a VARIOS de una pasada.
  // El motor ya lo cubre la suite; aquí se prueba lo que la suite no ve: que el modal exista, que
  // programe de verdad, que la ficha lo MUESTRE (si no, el coach programa algo que desaparece de
  // su vista hasta que se aplica solo) y que se pueda cancelar.
  const d11 = await evj(`(()=>{
    const f=(n)=>{const d=new Date(); d.setDate(d.getDate()+n);
      return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
    // 🔒 Candidato explícito para «a varios de una pasada». Hace falta porque el otro cliente del
    // fixture tiene una descarga VENCIDA (lo usa D4) y la lista lo excluye CON RAZÓN: programarle
    // otra encima es justo lo que \`applyDueDeload\` prohíbe. Sin este, el control salía en 0 y el
    // caso «a varios» no se probaba — que es como se aprueba una feature que no existe.
    if(!DB.clients.find(x=>x.id==='a3')){
      DB.clients.push({id:'a3',name:'Peer QA',sex:'F',
        routines:[{id:'r3',day:'Lunes',exercises:[{id:'e1',name:'A',sets:4}]}]});
    }
    CUR.clientId='a1';
    startDeloadFor('a1');
    const modalAbierto=!!document.getElementById('m-deload').classList.contains('on');
    const otros=[...document.querySelectorAll('.dlm-otro')].length;
    document.getElementById('dlm-desde').value=f(4);
    document.getElementById('dlm-dias').value='10';
    // y de paso se lo programa TAMBIÉN al segundo asesorado, que es la parte de «a varios»
    const otro=document.querySelector('.dlm-otro'); const otroId=otro?otro.value:null; if(otro)otro.checked=true;
    deloadModalApply();
    const c1=DB.clients.find(x=>x.id==='a1');
    const c2=otroId?DB.clients.find(x=>x.id===otroId):null;
    renderDeloadPanel(c1);
    const ficha=(document.getElementById('d-deload')||{}).innerText||'';
    return { modalAbierto, otros,
      plan1:!!c1.deloadPlan, dias1:c1.deloadPlan&&c1.deloadPlan.days,
      seriesIntactas:JSON.stringify(c1.routines[0].exercises.map(e=>e.sets)),
      plan2:!!(c2&&c2.deloadPlan), otroId,
      ficha: ficha.replace(/\\s+/g,' ').trim() };})()`);
  await shot('D11-programada', '#d-deload');
  check('🔒 D11-control el modal ABRE y lista a los demás asesorados', d11.modalAbierto && d11.otros >= 1,
    JSON.stringify({ abierto: d11.modalAbierto, otros: d11.otros }));
  check('🍃 D11 programar a futuro NO toca el plan todavía', d11.plan1 && d11.seriesIntactas === '[4,3]',
    JSON.stringify({ plan: d11.plan1, series: d11.seriesIntactas }));
  check('🍃 D11b respeta la duración elegida (10 días, no los 7 de siempre)', d11.dias1 === 10, 'días=' + d11.dias1);
  check('🍃 D11c «a varios de una pasada»: el otro asesorado también queda programado', d11.plan2 === true,
    JSON.stringify({ otro: d11.otroId, plan: d11.plan2 }));
  check('🍃 D11d la ficha DICE que está programada y cuándo', /programada/i.test(d11.ficha) && /empieza/i.test(d11.ficha),
    d11.ficha.slice(0, 110));

  const d12 = await evj(`(()=>{
    cancelDeloadPlanFor('a1');
    const c=DB.clients.find(x=>x.id==='a1');
    return { sinPlan:!c.deloadPlan, ficha:((document.getElementById('d-deload')||{}).innerText||'').replace(/\\s+/g,' ').trim() };})()`);
  check('🍃 D12 se puede CANCELAR la programación', d12.sinPlan && /Semana de descarga/.test(d12.ficha),
    JSON.stringify(d12).slice(0, 120));

  log('\njsErrors:', jsErrors);
  if (jsErrors.length) { fails++; log('  FAIL hubo errores JS'); }
  log('shots en:', OUT);
  log(fails ? `\n${fails} FALLA(S)` : '\nTODO OK');
} catch (e) {
  log('ERROR:', e.message); fails++;
} finally {
  try { chrome.kill(); } catch {}
  try { srv.kill(); } catch {}
  process.exit(fails ? 1 : 0);
}
