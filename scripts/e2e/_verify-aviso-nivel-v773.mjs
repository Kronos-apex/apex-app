// ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// _verify-aviso-nivel-v773.mjs — LA ETIQUETA «AVANZADO» EN LA FILA DEL EDITOR, A 360 px, EN LOS DOS TEMAS Y CON LETRA GRANDE (v773)
//
// El aviso al coach (ejercicio avanzado para un menor o un Principiante) vive en la fila del ejercicio del editor de rutina.
// Este harness monta la FILA con el mismo marcado de `rfExRow` (nombre, músculo, etiqueta y los tres botones de mover/unir) con
// `styles.css` y `avi-core.js` reales, y la etiqueta que pinta `exAvisoNivel`. Exige, en claro y oscuro, con letra normal y con
// «Muy grande» (zoom 1,40): que nada se salga a la derecha de la tarjeta, que la etiqueta no sea un bloque rojo (su fondo no es
// el de error) y que su texto contraste ≥ 4,5:1 con su fondo. Capturas en C:/Users/KRONOS/avi-logs/v773.
//
//   node scripts/e2e/_verify-aviso-nivel-v773.mjs
// ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { afirmador, salir, matarArbol } from './_afirma.mjs';

const A = afirmador('aviso de nivel v773');
const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CSS = readFileSync(join(RAIZ, 'styles.css'), 'utf8');
const CORE = readFileSync(join(RAIZ, 'avi-core.js'), 'utf8');
const OUT = process.env.AVI_OUT || 'C:/Users/KRONOS/avi-logs/v773';
mkdirSync(OUT, { recursive: true });

const PORT = 9441;
const dormir = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--disable-gpu', `--remote-debugging-port=${PORT}`,
   '--user-data-dir=' + process.env.TEMP + '/niv773-' + Date.now(), '--no-first-run', 'about:blank']);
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

await cmd('Emulation.setDeviceMetricsOverride', { width: 360, height: 700, deviceScaleFactor: 2, mobile: true });
await cmd('Page.navigate', { url: 'data:text/html,<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' });
for (let k = 0; k < 40; k++) { await dormir(150); if (await ev('!!document.head&&!!document.body&&document.readyState==="complete"')) break; }
const montado = await ev(`(()=>{try{
  const s=document.createElement('style'); s.textContent=${JSON.stringify(CSS)}; document.head.appendChild(s);
  window.module={exports:{}};
  window.esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const e=document.createElement('script'); e.textContent=${JSON.stringify(CORE)}; document.head.appendChild(e);
  return { ok: typeof exAvisoNivel };
}catch(e){ return { err:String(e&&e.stack||e) }; }})()`);
A.ok(montado && montado.ok === 'function', 'CONTROL · avi-core montado (exAvisoNivel)', montado);
if (!montado || montado.ok !== 'function') { matarArbol(chrome); salir(A, {}); }

// Tres filas: menor de 12, Principiante adulto y un caso sin aviso (CONTROL). El marcado es el de `rfExRow`.
const pinta = (tema, zoom) => ev(`(()=>{
  document.documentElement.setAttribute('data-theme',${JSON.stringify(tema)});
  document.body.className=${JSON.stringify(tema === 'dark' ? 'dark' : '')};
  document.body.style.cssText='margin:0;padding:12px;background:var(--bg);color:var(--t1);font-family:inherit';
  const ex={ id:'e999', name:'Clean & Press con barra olímpica', muscle:'hombros', type:'Compuesto', level:'A' };
  const personas=[{ age:12, level:'Principiante' }, { age:30, level:'Principiante' }, { age:30, level:'Avanzado' }];
  const fila=p=>{ const t=exAvisoNivel(ex,p); return '<div class="fila" style="border:1px solid var(--br);border-left:3px solid var(--g);border-radius:var(--rsm);margin-bottom:6px;background:var(--w)">'
    +'<div style="display:flex;align-items:center;gap:8px;padding:9px 10px"><div style="flex:1;min-width:0">'
    +'<div style="font-size:13px;font-weight:600;line-height:1.3">'+esc(ex.name)+'</div>'
    +'<div style="font-size:11px;color:var(--t2);margin-top:1px">Hombros · Compuesto</div>'
    +(t?'<div class="ex-nivel">'+esc(t)+'</div>':'')+'</div>'
    +'<div style="display:flex;gap:4px;flex-shrink:0">'+['↑','↓','🔗'].map(x=>'<button style="width:30px;height:30px;border-radius:6px;border:1.5px solid var(--br2);background:var(--bg);color:var(--t1)">'+x+'</button>').join('')+'</div></div></div>'; };
  document.body.innerHTML='<div id="caja" style="zoom:${zoom}">'+personas.map(fila).join('')+'</div>';
  const px=h=>{ const m=String(h).match(/\\d+(\\.\\d+)?/g)||[]; return m.slice(0,3).map(Number); };
  const lum=c=>{ const a=px(c).map(v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*a[0]+0.7152*a[1]+0.0722*a[2]; };
  const cont=(a,b)=>{ const x=lum(a),y=lum(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  const caja=document.getElementById('caja').getBoundingClientRect();
  const chips=[...document.querySelectorAll('.ex-nivel')];
  const out=chips.map(c=>{ const cs=getComputedStyle(c), r=c.getBoundingClientRect(); const f=c.closest('.fila').getBoundingClientRect();
    return { texto:c.textContent, fondo:cs.backgroundColor, tinta:cs.color, contraste:Math.round(cont(cs.color,cs.backgroundColor)*100)/100, derecha:Math.round(r.right-f.right), alto:Math.round(r.height) }; });
  const rojo=getComputedStyle(document.documentElement).getPropertyValue('--rdl').trim();
  let peor=0; document.querySelectorAll('#caja *').forEach(el=>{ const x=Math.round(el.getBoundingClientRect().right-window.innerWidth); if(x>peor)peor=x; });
  return { n:document.querySelectorAll('.fila').length, chips:out, excesoPx:peor, tema:${JSON.stringify(tema)}, rojoRdl:rojo };
})()`);
async function foto(nombre) {
  await dormir(150);
  const r = await cmd('Page.captureScreenshot', { format: 'png' });
  if (r.result && r.result.data) writeFileSync(`${OUT}/${nombre}.png`, Buffer.from(r.result.data, 'base64'));
}

for (const tema of ['light', 'dark']) for (const [nom, zoom] of [['normal', 1], ['muy-grande', 1.4]]) {
  const m = await pinta(tema, zoom);
  const etq = `${tema} · ${nom}`;
  A.ok(m && m.n === 3 && m.chips && m.chips.length === 2, `${etq}: salen 2 etiquetas (menor y Principiante) y la tercera fila, sin aviso`, m && (m.err || m.chips));
  if (!m || !m.chips) continue;
  A.ok(m.chips[0].texto === 'Avanzado · tiene 12 años' && m.chips[1].texto === 'Avanzado para alguien Principiante', `${etq}: los dos textos`, m.chips.map(c => c.texto));
  A.ok(m.chips.every(c => c.contraste >= 4.5), `${etq}: el texto contrasta ≥ 4,5:1 con su fondo`, m.chips.map(c => c.contraste));
  A.ok(m.chips.every(c => c.derecha <= 0), `${etq}: la etiqueta no se sale de la fila`, m.chips.map(c => c.derecha));
  A.ok(m.excesoPx <= 1, `${etq}: nada se sale de la pantalla a 360 px (exceso ${m.excesoPx}px)`, m.excesoPx);
  A.ok(m.chips.every(c => c.fondo !== 'rgb(230, 57, 70)' && !/^rgb\(252, 228, 230\)$/.test(c.fondo) && !/^rgb\(51, 22, 26\)$/.test(c.fondo)), `${etq}: no es un bloque rojo`, m.chips.map(c => c.fondo));
  await foto(`${tema}-${nom}`);
}
matarArbol(chrome);
salir(A, { out: OUT });
