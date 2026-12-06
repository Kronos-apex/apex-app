// ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// _verify-calentamiento-v771.mjs — LA MANIJA ≡ SOLO ARRASTRA CON PRESIÓN LARGA (v771), CON EL DEDO DE VERDAD
//
// El hallazgo de la auditoría del 6-dic (E2 #1): la manija ≡ tenía `touch-action:none` y arrancaba el arrastre al primer
// contacto. Un dedo que entraba por ahí a hacer scroll no desplazaba la pantalla y, al recorrer media fila, reordenaba y
// GUARDABA `warmupOwn` sin que nadie lo decidiera (12 personas). `_verify-calentamiento-v761` solo probó con ratón.
//
// Este harness usa eventos TÁCTILES REALES (`Input.dispatchTouchEvent`, con la emulación táctil encendida) sobre la misma
// maqueta de v761 (avi-core + el tramo de app-6-extra + styles.css, 390×844):
//   (a) un dedo que entra por la manija y desliza 150 px DESPLAZA la pantalla y no guarda nada;
//   (b) mantener 400 ms y luego arrastrar reordena y guarda (y la pantalla no se mueve);
//   (c) con el ratón, el arrastre sigue inmediato, como siempre;
//   (d) un toque simple y un dedo que se mueve a los 150 ms (antes de los 300) tampoco guardan.
//
//   node scripts/e2e/_verify-calentamiento-v771.mjs
// ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { afirmador, salir, matarArbol } from './_afirma.mjs';

const A = afirmador('calentamiento v771 (dedo)');
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CSS = readFileSync(join(RAIZ, 'styles.css'), 'utf8');
const CORE = readFileSync(join(RAIZ, 'avi-core.js'), 'utf8');
const APP6 = readFileSync(join(RAIZ, 'app-6-extra.js'), 'utf8');
const HTML = readFileSync(join(RAIZ, 'index.html'), 'utf8');
const INFRA = readFileSync(join(RAIZ, 'app-1-infra.js'), 'utf8');
const ICONOS = INFRA.slice(INFRA.indexOf('const AVI_ICONS={'), INFRA.indexOf('function aviIconizeStatic('));
const OUT = process.env.AVI_OUT || 'C:/Users/KRONOS/avi-logs/v771';
mkdirSync(OUT, { recursive: true });

const ini = APP6.indexOf('const WARMUP_LIBRARY');
const fin = APP6.indexOf('function openWarmupDetail(');
const TRAMO = APP6.slice(ini, fin);
A.ok(ini > 0 && fin > ini && ['renderWarmup', 'wuDragIniciar', 'wuGuardarPropia'].every(f => TRAMO.includes('function ' + f + '(')),
  'CONTROL DE COBERTURA · el tramo trae la tarjeta y el arrastre', { ini, fin });
const hi = HTML.indexOf('<div class="mdbg" id="m-wusheet">');
const hf = HTML.indexOf('<!-- Aviso único de accesibilidad', hi);
const HOJA = HTML.slice(hi, hf);
if (!(ini > 0 && fin > ini && hi > 0)) salir(A, {});

const EJERCICIOS = [
  { id: 'e2', name: 'Prensa de Pierna', muscle: 'piernas', type: 'Compuesto', track: 'peso_reps', sets: 4, reps: 12 },
  { id: 'e3', name: 'Sentadilla con Barra', muscle: 'piernas', type: 'Compuesto', track: 'peso_reps', sets: 4, reps: 10 }];

const PORT = 9437;
const dormir = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`,
   '--user-data-dir=' + process.env.TEMP + '/wu771-' + Date.now(), '--no-first-run', 'about:blank']);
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

async function montar() {
  await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  await cmd('Page.navigate', { url: 'data:text/html,<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' });
  for (let k = 0; k < 40; k++) { await dormir(150); if (await ev('!!document.head&&!!document.body&&document.readyState==="complete"')) break; }
  return ev(`(()=>{try{
    Object.defineProperty(window,'localStorage',{configurable:true,value:(()=>{const m=new Map();return {
      getItem:k=>m.has(String(k))?m.get(String(k)):null, setItem:(k,v)=>m.set(String(k),String(v)),
      removeItem:k=>m.delete(String(k)), clear:()=>m.clear(), key:i=>[...m.keys()][i]||null, get length(){return m.size} };})()});
    const s=document.createElement('style'); s.textContent=${JSON.stringify(CSS)}; document.head.appendChild(s);
    document.documentElement.setAttribute('data-theme','light');
    document.body.style.cssText='margin:0;padding:12px;background:var(--bg)';
    document.body.innerHTML='<div id="sc" style="position:absolute;inset:0;overflow-y:auto;padding:12px;box-sizing:border-box"><div class="cnp on" style="display:block"><div id="wu-wrap"></div></div><div style="height:1800px"></div></div>'+${JSON.stringify(HOJA)};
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
    return { render: typeof renderWarmup, drag: typeof wuDragIniciar };
  }catch(e){ return { err:String(e&&e.stack||e) }; }})()`);
}
// Pinta la tarjeta de la rutina de pierna desde cero (sin lista propia) y deja la manija de la 1.ª pieza de la colchoneta a la vista.
async function pintar() {
  return ev(`(()=>{ try{
    const rut={ id:'r_pierna', name:'Día de prueba', warmup:null, exercises:${JSON.stringify(EJERCICIOS)} };
    CUR={ clientId:'c1', loggedAs:'client', activeRoutine:rut };
    DB={ clients:[Object.assign({ id:'c1', name:'Prueba', notes:'', routines:[rut] }, { sex:'F', place:'gym' })] };
    localStorage.clear(); localStorage.setItem('wuopen_r_pierna','1'); window.__sv.length=0;
    document.getElementById('sc').scrollTop=0;
    renderWarmup(rut.exercises);
    return { ok:true };
  }catch(e){ return { ok:false, err:String(e&&e.stack||e) }; } })()`);
}
const ESTADO = `(()=>{ const c=DB.clients[0]; const wrap=document.getElementById('wu-wrap');
  const piso=[...wrap.querySelectorAll('[data-wugrp="piso"] [data-wurow]')].map(r=>r.getAttribute('data-wurow'));
  return { piso, propia:(c.warmupOwn&&c.warmupOwn.r_pierna)||null, guardados:window.__sv.length, scrollY:Math.round(document.getElementById('sc').scrollTop),
    levantada:!!wrap.querySelector('.wu-lift') }; })()`;
const estado = () => ev(ESTADO);
// La manija de la PRIMERA pieza de la colchoneta, centrada en pantalla, con su centro y el alto de la fila.
const manija = () => ev(`(()=>{ const f=document.querySelector('[data-wugrp="piso"] [data-wurow]'); const h=f.querySelector('.wu-handle');
  const sc=document.getElementById('sc'); sc.scrollTop=Math.max(0, h.getBoundingClientRect().top + sc.scrollTop - 300);
  const b=h.getBoundingClientRect(), r=f.getBoundingClientRect(); return { x:b.left+b.width/2, y:b.top+b.height/2, alto:r.height, id:f.getAttribute('data-wurow'),
    touchAction:getComputedStyle(h).touchAction }; })()`);

const toque = (tipo, x, y) => cmd('Input.dispatchTouchEvent', { type: tipo, touchPoints: tipo === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
// Un dedo: baja en (x,y), espera `mantener` ms, se mueve `dy` px en `pasos` pasos de ~16 ms y se levanta.
async function dedo(p, { mantener = 0, dy = 0, pasos = 10 }) {
  await toque('touchStart', p.x, p.y);
  if (mantener) await dormir(mantener);
  for (let k = 1; k <= pasos; k++) { await toque('touchMove', p.x, p.y + dy * k / pasos); await dormir(16); }
  await toque('touchEnd', p.x, p.y + dy);
  await dormir(150);
}

const montado = await montar();
A.ok(montado && montado.render === 'function' && montado.drag === 'function', 'CONTROL · se montaron avi-core y la tarjeta', montado);
if (!montado || montado.render !== 'function') { matarArbol(chrome); salir(A, {}); }
const p0 = await pintar();
A.ok(p0 && p0.ok, 'se pinta la tarjeta sin lanzar', p0 && p0.err);
const e0 = await estado();
A.ok(e0.piso.length >= 2 && !e0.propia, 'CONTROL · la colchoneta trae 2 o más piezas (hay con quién acomodarse) y no hay lista propia', e0);

// CONTROL DE DISCRIMINACIÓN: el mismo dedo, desde el NOMBRE de la fila (no la manija), sí desplaza la pantalla. Si esto no se
// mueve, el harness no sabe desplazar y «a)» aprobaría o fallaría por la razón equivocada.
{
  const pt = await ev(`(()=>{ const f=document.querySelector('[data-wugrp="piso"] [data-wurow]'); const n=f.querySelector('.wu-nm,.wu-name,[class*="wu-"]');
    const t=f.querySelector('.wu-ex-nm')||f.firstElementChild; document.getElementById('sc').scrollTop=0; const b=t.getBoundingClientRect(); return { x:b.left+20, y:b.top+b.height/2 }; })()`);
  await dedo(pt, { dy: -150, pasos: 10 });
  const c = await estado();
  A.ok(c.scrollY > 40, 'CONTROL · un dedo que desliza 150 px desde el nombre de la fila SÍ desplaza la pantalla', c.scrollY);
  await ev("document.getElementById('sc').scrollTop=0");
}

// ── (a) EL SCROLL: un dedo que entra por la manija y desliza 150 px desplaza la pantalla y no guarda ─────────────────
let m = await manija();
A.ok(m.touchAction === 'pan-y', 'la manija deja pasar el scroll vertical (touch-action: pan-y)', m.touchAction);
const antes = await estado();
await dedo(m, { dy: -150, pasos: 10 });                       // hacia arriba: la página baja
let r = await estado();
A.ok(r.scrollY > antes.scrollY + 40, 'a) el dedo que entra por la manija y desliza 150 px DESPLAZA la pantalla', { antes: antes.scrollY, despues: r.scrollY });
A.ok(r.guardados === 0 && !r.propia && r.piso.join() === e0.piso.join(), 'a) y no reordena ni guarda nada', r);
m = await manija();
const antes2 = await estado();
await dedo(m, { dy: 150, pasos: 10 });                        // hacia abajo
r = await estado();
A.ok(r.scrollY < antes2.scrollY - 40 && r.guardados === 0 && !r.propia, 'a) lo mismo hacia abajo: la pantalla sube y no se guarda', { antes: antes2.scrollY, despues: r.scrollY, g: r.guardados });

// ── (d) toque simple y un dedo que se mueve a los 150 ms (antes de que venza la presión) ────────────────────────────
m = await manija();
await dedo(m, { dy: 0, pasos: 1 });
r = await estado();
A.ok(r.guardados === 0 && !r.propia, 'd) un toque simple no guarda', r);
m = await manija();
await dedo(m, { mantener: 150, dy: 150, pasos: 10 });
r = await estado();
A.ok(r.guardados === 0 && !r.propia, 'd) mantener solo 150 ms y arrastrar NO reordena (la presión larga pide 300)', r);

// ── (b) PRESIÓN LARGA: 400 ms y luego arrastrar reordena y guarda ────────────────────────────────────────────────────
m = await manija();
const y0 = (await estado()).scrollY;
await toque('touchStart', m.x, m.y);
await dormir(400);
const lev = await estado();
A.ok(lev.levantada, 'b) a los 400 ms la fila se levanta (wu-lift)', lev);
for (let k = 1; k <= 10; k++) { await toque('touchMove', m.x, m.y + m.alto * 1.6 * k / 10); await dormir(16); }
const durante = await estado();
await toque('touchEnd', m.x, m.y + m.alto * 1.6);
await dormir(200);
r = await estado();
A.ok(Math.abs(durante.scrollY - y0) <= 2, 'b) mientras arrastra, la pantalla NO se desplaza', { y0, durante: durante.scrollY });
A.ok(r.piso[0] === e0.piso[1] && r.piso[1] === e0.piso[0], 'b) mantener 400 ms y arrastrar baja la primera pieza un puesto', { antes: e0.piso, despues: r.piso });
A.ok(r.propia && r.propia.length > 0 && r.guardados >= 1, 'b) y SÍ guarda la lista propia', { propia: r.propia, sv: r.guardados });

// ── (c) EL RATÓN sigue igual: inmediato ─────────────────────────────────────────────────────────────────────────────
await pintar();
m = await manija();
const piso1 = (await estado()).piso;
await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: m.x, y: m.y });
await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: m.x, y: m.y, button: 'left', buttons: 1, clickCount: 1 });
for (let k = 1; k <= 8; k++) await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: m.x, y: m.y + m.alto * 1.6 * k / 8, button: 'left', buttons: 1 });
await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: m.x, y: m.y + m.alto * 1.6, button: 'left', buttons: 0, clickCount: 1 });
await dormir(150);
r = await estado();
A.ok(r.piso[0] === piso1[1] && r.piso[1] === piso1[0] && r.propia && r.guardados >= 1, 'c) con el ratón el arrastre es inmediato, como antes, y guarda', { antes: piso1, despues: r.piso });

const rf = await cmd('Page.captureScreenshot', { format: 'png' });
if (rf.result && rf.result.data) (await import('node:fs')).writeFileSync(`${OUT}/v771-final.png`, Buffer.from(rf.result.data, 'base64'));
matarArbol(chrome);
salir(A, { out: OUT });
