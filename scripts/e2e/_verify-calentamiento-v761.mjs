// ─────────────────────────────────────────────────────────────────────────────
// _verify-calentamiento-v761.mjs — EL CALENTAMIENTO NUEVO, EN PANTALLA (v761)
//
// La suite prueba lo puro (grupos, retiradas, recetas, precedencia, `wuCambiar`/`wuReordenar`…). Lo que un test de texto
// NO prueba es la tarjeta y la hoja que ve la persona: los tres grupos en orden en pantalla, que «Cambiar» abra la hoja con
// las del mismo grupo primero, que elegir, «Quitar», «＋ Agregar» y ARRASTRAR la manija con el puntero (eventos reales de
// Chrome, no una llamada a la función) cambien la lista y la guarden en `warmupOwn` de la persona, y que «Volver al
// calentamiento de la app» la deje como venía. Todo a 390×844, el tamaño de la maqueta aprobada.
//
// MÉTODO (el de `_verify-calentamiento-receta`, v721): se extrae de `app-6-extra.js` el tramo de `WARMUP_LIBRARY` a
// `openWarmupDetail` y se ejecuta en un Chrome real con `avi-core.js` y `styles.css` tal cual, más la hoja `m-wusheet` de
// `index.html`. Sin sesión ni nube. Capturas en C:/Users/KRONOS/avi-logs/v761.
//
//   node scripts/e2e/_verify-calentamiento-v761.mjs
// ─────────────────────────────────────────────────────────────────────────────
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { afirmador, salir, matarArbol } from './_afirma.mjs';

const A = afirmador('calentamiento v761');
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CSS = readFileSync(join(RAIZ, 'styles.css'), 'utf8');
const CORE = readFileSync(join(RAIZ, 'avi-core.js'), 'utf8');
const APP6 = readFileSync(join(RAIZ, 'app-6-extra.js'), 'utf8');
const HTML = readFileSync(join(RAIZ, 'index.html'), 'utf8');
// Los íconos REALES de la marca (no un relleno): la captura tiene que verse como la app.
const INFRA = readFileSync(join(RAIZ, 'app-1-infra.js'), 'utf8');
const ICONOS = INFRA.slice(INFRA.indexOf('const AVI_ICONS={'), INFRA.indexOf('function aviIconizeStatic('));
const OUT = process.env.AVI_OUT || 'C:/Users/KRONOS/avi-logs/v761';
mkdirSync(OUT, { recursive: true });

const ini = APP6.indexOf('const WARMUP_LIBRARY');
const fin = APP6.indexOf('function openWarmupDetail(');
const TRAMO = APP6.slice(ini, fin);
A.ok(ini > 0 && fin > ini && ['renderWarmup', 'wuAbrirCambiar', 'wuQuitarEj', 'wuAbrirAgregar', 'wuDragIniciar', 'wuVolverApp', 'wuGuardarPropia']
  .every(f => TRAMO.includes('function ' + f + '(')), 'CONTROL DE COBERTURA · el tramo trae la tarjeta y TODA la edición', { ini, fin });
const hi = HTML.indexOf('<div class="mdbg" id="m-wusheet">');
const hf = HTML.indexOf('<!-- Aviso único de accesibilidad', hi);
const HOJA = HTML.slice(hi, hf);
A.ok(hi > 0 && hf > hi && HOJA.includes('id="wus-body"'), 'CONTROL · se extrajo la hoja «Cambiar / Agregar» de index.html', HOJA.length);
if (!(ini > 0 && fin > ini && hi > 0)) salir(A, {});

const CASOS = {
  pierna: { cliente: { sex: 'F', place: 'gym' }, exercises: [
    { id: 'e2', name: 'Prensa de Pierna', muscle: 'piernas', type: 'Compuesto', track: 'peso_reps', sets: 4, reps: 12 },
    { id: 'e3', name: 'Sentadilla con Barra', muscle: 'piernas', type: 'Compuesto', track: 'peso_reps', sets: 4, reps: 10 }] },
  empuje: { cliente: { sex: 'M', place: 'gym' }, exercises: [
    { id: 'e1', name: 'Press de Banca', muscle: 'pecho', type: 'Compuesto', track: 'peso_reps', sets: 4, reps: 10 },
    { id: 'e7', name: 'Press Militar', muscle: 'hombros', type: 'Compuesto', track: 'peso_reps', sets: 3, reps: 10 }] },
  lumbar: { cliente: { sex: 'M', place: 'gym', notes: 'Hernia lumbar L5' }, exercises: [
    { id: 'e2', name: 'Prensa de Pierna', muscle: 'piernas', type: 'Compuesto', track: 'peso_reps', sets: 4, reps: 12 }] },
};

const PORT = 9431;
const dormir = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`,
   '--user-data-dir=' + process.env.TEMP + '/wu761-' + Date.now(), '--no-first-run', 'about:blank']);
let t0 = null;
for (let i = 0; i < 40 && !t0; i++) {
  await dormir(500);
  try { t0 = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(x => x.type === 'page'); } catch {}
}
A.ok(!!t0, 'CONTROL · Chrome arrancó', PORT);
if (!t0) { matarArbol(chrome); salir(A, {}); }
const ws = new WebSocket(t0.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 256 * 1024 * 1024 });
await new Promise(r => ws.on('open', r));
let id = 0; const pend = new Map();
ws.on('message', m => { const o = JSON.parse(m); A.verError(o); if (o.id && pend.has(o.id)) { pend.get(o.id)(o); pend.delete(o.id); } });
const cmd = (m, p = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
await cmd('Page.enable'); await cmd('Runtime.enable');
const ev = async e => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
  return r.result && r.result.result ? r.result.result.value : { err: JSON.stringify(r.result && r.result.exceptionDetails || r) }; };

// Lo VISIBLE: grupos en el orden en que están en el DOM, filas de cada uno, botones, la hoja y el desborde.
const MEDIR = `(()=>{
  const wrap=document.getElementById('wu-wrap');
  const grupos=[...wrap.querySelectorAll('[data-wugrp]')].map(g=>({ k:g.getAttribute('data-wugrp'),
    titulo:(g.querySelector('.wu-grp-title')||{}).textContent.replace('Ya vengo caliente','').trim(),
    ids:[...g.querySelectorAll('[data-wurow]')].map(r=>r.getAttribute('data-wurow')),
    manijas:g.querySelectorAll('.wu-handle').length, cambiar:g.querySelectorAll('.wu-cambiar').length }));
  const hoja=document.getElementById('m-wusheet');
  const abierta=hoja.classList.contains('on');
  const filasHoja=abierta?[...hoja.querySelectorAll('.wus-row')].map(r=>({ nombre:r.querySelector('.wus-name').textContent,
    otroGrupo:!!r.querySelector('.wus-reps b'), usado:r.classList.contains('wus-usado'), id:r.getAttribute('data-wp')||'' })):[];
  let peor=0; wrap.querySelectorAll('*').forEach(el=>{ const x=Math.round(el.getBoundingClientRect().right-window.innerWidth); if(x>peor)peor=x; });
  const c=DB.clients[0];
  return { grupos, titulo:(wrap.querySelector('.wu-title')||{}).textContent||'', resumen:(wrap.querySelector('.wu-sum')||{}).textContent||'',
    agregar:!!wrap.querySelector('.wu-add'), volver:(wrap.querySelector('.wu-back')||{}).textContent||'',
    hoja:{ abierta, titulo:abierta?document.getElementById('wus-title').textContent:'', filas:filasHoja,
      grupos:abierta?[...hoja.querySelectorAll('.wus-grp')].map(g=>g.textContent):[], quitar:!!hoja.querySelector('.wus-quitar') },
    propia:(c.warmupOwn&&c.warmupOwn[CUR.activeRoutine.id])||null, guardados:window.__sv.length, excesoPx:peor };
})()`;

const plano = m => m.grupos.flatMap(g => g.ids);
const enOrden = m => { const orden = ['cardio', 'piso', 'pie']; const ks = m.grupos.map(g => g.k);
  return ks.every((k, i) => i === 0 || orden.indexOf(k) > orden.indexOf(ks[i - 1])) && (ks.indexOf('cardio') <= 0); };

async function montar() {
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await cmd('Page.navigate', { url: 'data:text/html,<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' });
  await dormir(500);
  return ev(`(()=>{try{
    Object.defineProperty(window,'localStorage',{configurable:true,value:(()=>{const m=new Map();return {
      getItem:k=>m.has(String(k))?m.get(String(k)):null, setItem:(k,v)=>m.set(String(k),String(v)),
      removeItem:k=>m.delete(String(k)), clear:()=>m.clear(), key:i=>[...m.keys()][i]||null, get length(){return m.size} };})()});
    const s=document.createElement('style'); s.textContent=${JSON.stringify(CSS)}; document.head.appendChild(s);
    document.documentElement.setAttribute('data-theme','light');
    document.body.style.cssText='margin:0;padding:12px;background:var(--bg)';
    document.body.innerHTML='<div class="cnp on" style="display:block"><div id="wu-wrap"></div></div>'+${JSON.stringify(HOJA)};
    window.module={exports:{}};
    window.esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    window._gmIco=(n,sz,fb)=>aviIcon(n,sz);
    window.om=id=>document.getElementById(id).classList.add('on');
    window.cm=id=>document.getElementById(id).classList.remove('on');
    window.__sv=[]; window.sv=(k,v)=>window.__sv.push([k,JSON.parse(JSON.stringify(v))]);
    window.__toast=[]; window.toast=t=>window.__toast.push(t);
    const meter=txt=>{const e=document.createElement('script'); e.textContent=txt; document.head.appendChild(e);};
    meter(${JSON.stringify(ICONOS)});
    meter(${JSON.stringify(CORE)});
    meter(${JSON.stringify(TRAMO)});
    return { render: typeof renderWarmup, cambiar: typeof wuAbrirCambiar };
  }catch(e){ return { err:String(e&&e.stack||e) }; }})()`);
}
async function pintar(nombre) {
  const c = CASOS[nombre];
  return ev(`(()=>{ try{
    const rut={ id:'r_${nombre}', name:'Día de prueba', warmup:null, exercises:${JSON.stringify(c.exercises)} };
    CUR={ clientId:'c1', loggedAs:'client', activeRoutine:rut };
    DB={ clients:[Object.assign({ id:'c1', name:'Prueba', notes:'', routines:[rut] }, ${JSON.stringify(c.cliente)})] };
    localStorage.clear(); localStorage.setItem('wuopen_r_${nombre}','1'); window.__sv.length=0;
    renderWarmup(rut.exercises);
    return Object.assign({ ok:true }, ${MEDIR});
  }catch(e){ return { ok:false, err:String(e&&e.stack||e) }; } })()`);
}
async function foto(nombre, completa = true) {
  await dormir(150);
  const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: completa });
  if (r.result && r.result.data) writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.result.data, 'base64'));
}
const clic = sel => ev(`(()=>{ const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return false; e.click(); return true; })()`);
const medir = () => ev(MEDIR);

const montado = await montar();
A.ok(montado && montado.render === 'function' && montado.cambiar === 'function', 'CONTROL · se montaron avi-core, la tarjeta y la hoja', montado);
if (!montado || montado.render !== 'function') { matarArbol(chrome); salir(A, {}); }

// ── 1 · PIERNA: la tarjeta tal cual llega ────────────────────────────────────────────────────────────────────
const p0 = await pintar('pierna');
A.ok(p0 && p0.ok, 'pierna: se pinta sin lanzar', p0 && p0.err);
if (!p0 || !p0.ok) { matarArbol(chrome); salir(A, {}); }
const original = plano(p0);
A.ok(enOrden(p0) && p0.grupos[0].k === 'cardio' && p0.grupos[0].ids.length === 1, 'pierna: tres grupos en orden fijo, con el cardio solo y de primero', p0.grupos.map(g => g.k + ':' + g.ids.join(',')));
A.ok(p0.grupos.some(g => g.k === 'piso') && p0.grupos.some(g => g.k === 'pie'), 'pierna: hay colchoneta y de pie', p0.grupos.map(g => g.k));
A.ok(/1 · CARDIO SUAVE/i.test(p0.grupos[0].titulo) && /COLCHONETA/i.test((p0.grupos.find(g => g.k === 'piso') || {}).titulo || '') && /DE PIE/i.test((p0.grupos.find(g => g.k === 'pie') || {}).titulo || ''),
  'pierna: los rótulos de la maqueta («1 · CARDIO SUAVE», «… COLCHONETA», «… DE PIE»)', p0.grupos.map(g => g.titulo));
A.ok(/ejercicios · unos \d+ min · hazlos en este orden/.test(p0.resumen), 'pierna: arriba dice cuántos, cuántos minutos y «hazlos en este orden»', p0.resumen);
A.ok(p0.grupos.every(g => g.cambiar === g.ids.length), 'pierna: cada fila trae «Cambiar»', p0.grupos.map(g => g.cambiar + '/' + g.ids.length));
A.ok(p0.grupos.every(g => g.manijas === (g.ids.length > 1 ? g.ids.length : 0)), 'pierna: manija ≡ solo donde hay con quién acomodarse (el cardio no lleva)', p0.grupos.map(g => g.k + ':' + g.manijas));
A.ok(p0.agregar && !p0.volver && !p0.propia, 'pierna: hay «＋ Agregar ejercicio» y todavía no hay «Volver» ni lista propia', { agregar: p0.agregar, volver: p0.volver });
A.ok(p0.excesoPx <= 1, `pierna: nada se sale a 390 px (exceso ${p0.excesoPx}px)`, p0.excesoPx);
await foto('1-pierna-como-llega');

// ── 2 · CAMBIAR una de la colchoneta ─────────────────────────────────────────────────────────────────────────
const piso0 = p0.grupos.find(g => g.k === 'piso').ids[0];
await clic(`#wu-row-${piso0} .wu-cambiar`);
const c1 = await medir();
A.ok(c1.hoja.abierta && /^Cambiar «/.test(c1.hoja.titulo) && c1.hoja.quitar, 'cambiar: abre la hoja «Cambiar "X"» con «Quitar este ejercicio» abajo', c1.hoja.titulo);
const primeraOtro = c1.hoja.filas.findIndex(f => f.otroGrupo);
A.ok(c1.hoja.filas.length > 0 && !c1.hoja.filas[0].otroGrupo && (primeraOtro < 0 || c1.hoja.filas.slice(primeraOtro).every(f => f.otroGrupo)),
  'cambiar: primero las de la MISMA colchoneta y después, marcadas, las de otro grupo', c1.hoja.filas.map(f => (f.otroGrupo ? '*' : '') + f.nombre));
A.ok(!c1.hoja.filas.some(f => original.includes(f.id)), 'cambiar: no ofrece lo que ya está en la lista', '');
await foto('2-pierna-hoja-cambiar', false);
await clic('#wus-body .wus-row');
const c2 = await medir();
const pisoNuevo = c2.grupos.find(g => g.k === 'piso');
A.ok(!c2.hoja.abierta && !plano(c2).includes(piso0) && pisoNuevo && pisoNuevo.ids.length === p0.grupos.find(g => g.k === 'piso').ids.length,
  'cambiar: la hoja se cierra y la pieza nueva queda en el puesto de la vieja, en la colchoneta', c2.grupos.map(g => g.k + ':' + g.ids.join(',')));
A.ok(Array.isArray(c2.propia) && c2.propia.join() === plano(c2).join() && c2.guardados >= 1, 'cambiar: se guardó en warmupOwn[rutina] de SU perfil y se sincronizó (sv ax_c)', { propia: c2.propia, sv: c2.guardados });
A.ok(/el tuyo/.test(c2.titulo) && /Volver al calentamiento de la app/.test(c2.volver), 'cambiar: la tarjeta dice «el tuyo» y aparece «Volver al calentamiento de la app»', { t: c2.titulo, v: c2.volver });
await foto('3-pierna-tras-cambiar');

// ── 3 · QUITAR una de pie ────────────────────────────────────────────────────────────────────────────────────
const pieAntes = c2.grupos.find(g => g.k === 'pie').ids;
const quitada = pieAntes[pieAntes.length - 1];
await clic(`#wu-row-${quitada} .wu-cambiar`);
await clic('#wus-foot .wus-quitar');
const q1 = await medir();
A.ok(!q1.hoja.abierta && !plano(q1).includes(quitada) && plano(q1).length === plano(c2).length - 1 && q1.propia && !q1.propia.includes(quitada),
  'quitar: la pieza sale de la tarjeta y de lo guardado', { antes: plano(c2), despues: plano(q1) });

// ── 4 · AGREGAR una de la colchoneta ─────────────────────────────────────────────────────────────────────────
await clic('#wu-wrap .wu-add');
const a1 = await medir();
A.ok(a1.hoja.abierta && a1.hoja.titulo === 'Agregar ejercicio' && a1.hoja.grupos.join('|') === 'Cardio|En la colchoneta|De pie',
  'agregar: la hoja trae el catálogo en Cardio / En la colchoneta / De pie', a1.hoja.grupos);
A.ok(a1.hoja.filas.filter(f => f.usado).map(f => f.id).sort().join() === plano(q1).slice().sort().join(),
  'agregar: lo que ya está en la lista sale marcado ✓ y no se puede tocar', a1.hoja.filas.filter(f => f.usado).map(f => f.id));
await foto('4-pierna-hoja-agregar', false);
const pisoLibre = await ev(`(()=>{ const r=[...document.querySelectorAll('#wus-body .wus-row:not(.wus-usado)')].find(x=>wuPosDe(findWarmupEx(x.getAttribute('data-wp')))==='piso'); if(!r) return ''; r.click(); return r.getAttribute('data-wp'); })()`);
const a2 = await medir();
const pisoA2 = (a2.grupos.find(g => g.k === 'piso') || { ids: [] }).ids;
A.ok(!!pisoLibre && pisoA2[pisoA2.length - 1] === pisoLibre && enOrden(a2), 'agregar: lo agregado cae al FINAL de su grupo (la colchoneta), no al final de la lista', { pisoLibre, piso: pisoA2 });
A.ok(a2.propia && a2.propia.join() === plano(a2).join(), 'agregar: queda guardado', a2.propia);

// ── 5 · ARRASTRAR con la manija (eventos de puntero reales) ──────────────────────────────────────────────────
const pisoIds = pisoA2.slice();
const xy = await ev(`(()=>{ const h=document.querySelector('#wu-row-${pisoIds[0]} .wu-handle'); h.scrollIntoView({block:'center'});
  const b=h.getBoundingClientRect(); const fila=h.closest('[data-wurow]').getBoundingClientRect(); return { x:b.left+b.width/2, y:b.top+b.height/2, alto:fila.height }; })()`);
await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: xy.x, y: xy.y });
await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: xy.x, y: xy.y, button: 'left', buttons: 1, clickCount: 1 });
for (let k = 1; k <= 8; k++) await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: xy.x, y: xy.y + xy.alto * 1.6 * k / 8, button: 'left', buttons: 1 });
await foto('5-pierna-arrastrando', false);
await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: xy.x, y: xy.y + xy.alto * 1.6, button: 'left', buttons: 0, clickCount: 1 });
await dormir(100);
const d1 = await medir();
const pisoD1 = (d1.grupos.find(g => g.k === 'piso') || { ids: [] }).ids;
A.ok(pisoD1[0] === pisoIds[1] && pisoD1[1] === pisoIds[0], 'arrastrar: la primera de la colchoneta bajó un puesto con el dedo', { antes: pisoIds, despues: pisoD1 });
A.ok(pisoD1.slice().sort().join() === pisoIds.slice().sort().join() && enOrden(d1), 'arrastrar: nadie salió de su grupo y el orden de grupos sigue fijo', d1.grupos.map(g => g.k + ':' + g.ids.join(',')));
A.ok(d1.propia && d1.propia.join() === plano(d1).join(), 'arrastrar: el orden nuevo quedó guardado', d1.propia);
await ev(`window.scrollTo(0,0)`);
await foto('6-pierna-el-tuyo');

// ── 6 · VOLVER al calentamiento de la app ────────────────────────────────────────────────────────────────────
await clic('#wu-wrap .wu-back');
const v1 = await medir();
A.ok(plano(v1).join() === original.join() && !v1.propia && !v1.volver && !/el tuyo/.test(v1.titulo),
  '«Volver al calentamiento de la app» la deja exactamente como llegó y borra lo guardado', { original, ahora: plano(v1), propia: v1.propia });

// ── 7 · EMPUJE: llega en orden y «Cambiar» a otro grupo lo pasa a ese grupo ──────────────────────────────────
const e0 = await pintar('empuje');
A.ok(e0 && e0.ok && enOrden(e0) && e0.grupos[0].k === 'cardio', 'empuje: tres grupos en orden fijo', e0 && (e0.err || e0.grupos.map(g => g.k + ':' + g.ids.join(','))));
A.ok(e0.excesoPx <= 1, `empuje: nada se sale a 390 px (exceso ${e0.excesoPx}px)`, e0.excesoPx);
await foto('7-empuje-como-llega');
const pieE = e0.grupos.find(g => g.k === 'pie').ids[0];
await clic(`#wu-row-${pieE} .wu-cambiar`);
const destino = await ev(`(()=>{ const r=[...document.querySelectorAll('#wus-body .wus-row')].find(x=>x.querySelector('.wus-reps b')); if(!r) return null;
  const nom=r.querySelector('.wus-name').textContent; const p=Object.values(WARMUP_LIBRARY).flat().find(x=>x.name===nom); r.click(); return p?{ id:p.id, pos:wuPosDe(p) }:null; })()`);
const e1 = await medir();
A.ok(!!destino && destino.pos !== 'pie' && ((e1.grupos.find(g => g.k === destino.pos) || { ids: [] }).ids.includes(destino.id)) && enOrden(e1),
  'empuje: elegir una de otro grupo la pasa sola a SU grupo', { destino, grupos: e1.grupos.map(g => g.k + ':' + g.ids.join(',')) });
await foto('8-empuje-cambio-a-otro-grupo');

// ── 8 · LUMBAR: ni «Cambiar» ni «Agregar» ofrecen lo que choca con su zona ───────────────────────────────────
const l0 = await pintar('lumbar');
A.ok(l0 && l0.ok, 'lumbar: se pinta', l0 && l0.err);
await clic('#wu-wrap .wu-add');
const malosAgregar = await ev(`(()=>{ const lim=limitationsFor(DB.clients[0],Date.now()).keys;
  return [...document.querySelectorAll('#wus-body .wus-row:not(.wus-usado)')].map(r=>r.getAttribute('data-wp')).filter(i=>warmupContraindicated(findWarmupEx(i),lim)); })()`);
const ofrecidosAgregar = await ev(`document.querySelectorAll('#wus-body .wus-row:not(.wus-usado)').length`);
A.ok(ofrecidosAgregar > 0 && malosAgregar.length === 0, `lumbar: «Agregar» ofrece ${ofrecidosAgregar} y ninguna contraindicada`, malosAgregar);
await clic('#m-wusheet .mdfooter .btn');
const primeraL = plano(l0)[1];
await clic(`#wu-row-${primeraL} .wu-cambiar`);
const malosCambiar = await ev(`(()=>{ const lim=limitationsFor(DB.clients[0],Date.now()).keys;
  return [...document.querySelectorAll('#wus-body .wus-row')].map(r=>Object.values(WARMUP_LIBRARY).flat().find(x=>x.name===r.querySelector('.wus-name').textContent)).filter(p=>!p||warmupContraindicated(p,lim)).map(p=>p&&p.id); })()`);
A.ok(malosCambiar.length === 0, 'lumbar: «Cambiar» no ofrece ninguna contraindicada', malosCambiar);
const retiradas = await ev(`(()=>{ const ret=Object.values(WARMUP_LIBRARY).flat().filter(p=>p.retirada).map(p=>p.name);
  return [...document.querySelectorAll('#wus-body .wus-name')].map(n=>n.textContent).filter(n=>ret.includes(n)); })()`);
A.ok(retiradas.length === 0, 'ninguna pieza retirada aparece en la hoja', retiradas);

matarArbol(chrome);
salir(A, { out: OUT });
