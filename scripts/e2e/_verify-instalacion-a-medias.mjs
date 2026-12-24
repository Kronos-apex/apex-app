// _verify-instalacion-a-medias.mjs — v836 · la señal se corta mientras se instala una versión nueva. ¿La app sigue abriendo sin red?
//
// El teléfono tiene la versión A completa y la app abierta. Sale la B, la app la detecta y, a mitad de la instalación, la red
// se corta (sw.js y tres archivos llegan; los demás no). Después no hay red y la persona vuelve a abrir AVI.
//   M1 · sin red, la app abre (en A, que estaba completa).
//   M2 · la copia de A sigue entera.
//   M3 · vuelve la red: la B se instala completa sin que nadie haga nada raro, y sin red abre en B.
// CONTROL: con el sw.js anterior a v836 (`--sw=<ruta>`) M1 tiene que FALLAR.
// Uso: node scripts/e2e/_verify-instalacion-a-medias.mjs [--sw=<ruta de un sw.js>]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import http from 'node:http';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.AVI_APP || join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(ROOT, '..', 'package.json'));
const WebSocket = require('ws');
const { publicarSinNotas } = require(join(ROOT, 'scripts', 'sin-comentarios.cjs'));
const SW_ARG = (process.argv.find((a) => a.startsWith('--sw=')) || '').slice(5);
const PORT = 8979, DBG = 9635;
const TMP = join(process.env.TEMP, 'a-medias-' + Date.now());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Los dos despliegues ──
const ARCHIVOS = ['index.html', 'sw.js', 'manifest.json', 'styles.css', 'foods.json', 'avi-core.js', 'muscle-map.js', 'exercise-muscles.js',
  'app-1-infra.js', 'app-2-login.js', 'app-3-coach.js', 'app-4-entreno.js', 'app-5-salud.js', 'app-6-extra.js', 'app-7-community.js'];
const CARPETAS = ['icons', 'vendor', 'splash'];
const vRepo = +(readFileSync(join(ROOT, 'sw.js'), 'utf8').match(/avi-v(\d+)/) || [])[1];
function armar(dir, version, cambios) {
  mkdirSync(join(dir, 'media', 'brand'), { recursive: true });
  for (const f of ARCHIVOS) cpSync(join(ROOT, f), join(dir, f));
  if (SW_ARG) cpSync(SW_ARG, join(dir, 'sw.js'));
  for (const d of CARPETAS) if (existsSync(join(ROOT, d))) cpSync(join(ROOT, d), join(dir, d), { recursive: true });
  for (const f of ['media/loading-bg.jpg', 'media/brand/coach-camilo.jpg', 'media/brand/logo-subida.svg', 'media/brand/logo-subida-pequeno.svg']) if (existsSync(join(ROOT, f))) cpSync(join(ROOT, f), join(dir, f));
  const r = publicarSinNotas(dir, ARCHIVOS.filter((f) => (f.endsWith('.js') && f !== 'sw.js') || f.endsWith('.css') || f.endsWith('.html')));
  if (!r.ok) throw new Error('no se pudo armar sin notas: ' + r.problemas.join(' | '));
  const html = join(dir, 'index.html'), sw = join(dir, 'sw.js');
  writeFileSync(html, readFileSync(html, 'utf8').replaceAll('?v=' + vRepo, '?v=' + version));
  writeFileSync(sw, readFileSync(sw, 'utf8').replace(/'avi-v\d+'/, `'avi-v${version}'`)); // con --sw puede venir de otra versión
  for (const [f, linea] of cambios) writeFileSync(join(dir, f), readFileSync(join(dir, f), 'utf8') + '\n' + linea + '\n');
}
const A = join(TMP, 'A'), B = join(TMP, 'B');
const vA = vRepo + 500, vB = vRepo + 501;
armar(A, vA, []);
armar(B, vB, [['avi-core.js', 'window.__desp="B";'], ['app-3-coach.js', 'window.__desp3="B";']]);

// ── Servidor «como Vercel», con la red de una 4G lenta compartida ──
let raiz = A, corte = null;
const contador = { bytes: 0, enteros: [], no_cambio: [] };
const RATE = 20e6 / 8, LAT = 20; // bytes/s, ms
let libre = 0;
const turno = (n) => { const ahora = Date.now(); const ini = Math.max(ahora, libre); libre = ini + (n / RATE) * 1000; return libre - ahora; };
const TIPO = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const memo = new Map();
const srv = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  let ruta = decodeURIComponent(u.pathname); if (ruta.endsWith('/')) ruta += 'index.html';
  const f = join(raiz, ruta);
  await sleep(LAT);
  if (corte && !corte.test(ruta)) { req.socket.destroy(); return; }   // la señal se cortó: el pedido muere sin respuesta
  if (!existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
  const cuerpo = readFileSync(f);
  const etag = 'W/"' + crypto.createHash('md5').update(cuerpo).digest('hex') + '"';
  const base = { 'Content-Type': TIPO[extname(f)] || 'application/octet-stream', 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: etag };
  const inm = req.headers['if-none-match'];
  const nombre = ruta.slice(1) + (u.search || '');
  if (inm && inm.split(',').map((s) => s.trim()).includes(etag)) { res.writeHead(304, base); res.end(); contador.no_cambio.push(nombre); return; }
  let enviar = cuerpo;
  if (/\bbr\b/.test(req.headers['accept-encoding'] || '') && /\.(html|js|css|json|svg)$/.test(f)) {
    const k = f + etag; if (!memo.has(k)) memo.set(k, zlib.brotliCompressSync(cuerpo)); enviar = memo.get(k); base['Content-Encoding'] = 'br';
  }
  await sleep(turno(enviar.length));
  contador.bytes += enviar.length; contador.enteros.push(nombre);
  res.writeHead(200, base); res.end(enviar);
});
await new Promise((r) => srv.listen(PORT, r));
const URLAPP = `http://localhost:${PORT}/`;

// ── Chrome ──
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--remote-debugging-port=' + DBG,
  '--user-data-dir=' + join(TMP, 'perfil'), '--no-first-run', 'about:blank']);
async function pagina() { for (let i = 0; i < 60; i++) { try { const t = await (await fetch(`http://localhost:${DBG}/json/list`)).json(); const p = t.find((x) => x.type === 'page'); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(300); } throw new Error('Chrome no abrió'); }
const ws = new WebSocket((await pagina()).webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map(); const errores = [];
ws.on('message', (d) => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] || m.params.exceptionDetails?.text); });
await new Promise((r) => ws.on('open', r));
const send = (m, p = {}) => new Promise((res) => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }))?.result?.value;
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setCPUThrottlingRate', { rate: 4 });

async function abrir() {
  const t0 = Date.now();
  await send('Page.navigate', { url: URLAPP });
  for (let i = 0; i < 900; i++) {
    const s = await ev(`(()=>{const l=document.getElementById('s-login');return !!(l&&l.offsetParent!==null&&getComputedStyle(l).display!=='none')&&!!window._aviUpdateBusy})()`).catch(() => false);
    if (s) return Date.now() - t0;
    await sleep(100);
  }
  return null;
}
const guardados = (v) => ev(`caches.open('avi-v${v}').then(c=>c.keys()).then(k=>k.map(r=>r.url.replace(location.origin+'/','')).sort())`);
const swListo = async (v) => { for (let i = 0; i < 300; i++) { const k = await guardados(v); if (k && k.length >= 19) return k; await sleep(200); } const k = await guardados(v); console.log('   ⚠️ guardados de v' + v + ':', k && k.length, JSON.stringify(k)); return k; };

const res = [];
const ok = (n, cond, det) => { res.push([n, cond]); console.log(`${cond ? '✅' : '🔴'} ${n}${det ? ' — ' + det : ''}`); };
console.log(`sw.js ${SW_ARG ? SW_ARG : 'del repo'} · A=v${vA} · B=v${vB}`);
const estado = () => ev(`(()=>{const l=document.getElementById('s-login');return {vis:!!(l&&l.offsetParent!==null), v:((document.querySelector('script[src*="avi-core.js"]')||{getAttribute:()=>''}).getAttribute('src')||'').split('?v=')[1]||'', b:window.__desp||'', lista:!!window._aviUpdateBusy}})()`).catch(() => null);
async function abrirSinRed() { corte = /^nada$/; await send('Page.navigate', { url: URLAPP }); let s = null; for (let i = 0; i < 150; i++) { s = await estado(); if (s?.vis && s.lista) return s; await sleep(100); } return s; }

// 1) A instalada y completa, con la app abierta.
await abrir(); const kA = await swListo(vA); await abrir();
ok('M0 la versión A queda completa', kA && kA.length === 19, String(kA && kA.length));
// 2) Sale B y la red se corta a mitad de la instalación.
raiz = B; corte = /(sw|muscle-map|app-1-infra)\.js$|styles\.css$/;
await ev(`window._swReg.update().then(()=>1,()=>0)`);
await sleep(6000);
const s1 = await abrirSinRed();
ok('M1 sin red, la app abre en la versión que estaba completa', s1?.vis && s1.lista && s1.v === String(vA), JSON.stringify(s1));
const k1 = await guardados(vA);
ok('M2 la copia de A sigue entera', k1 && k1.length >= 19, String(k1 && k1.length));
// 3) Vuelve la red.
corte = null; contador.enteros = [];
await abrir(); const kB = await swListo(vB);
await sleep(1500); await abrir();
ok('M3a con red, la B queda completa', kB && kB.length >= 19 && kB.filter((x) => x.includes('?v=' + vB)).length === 12, String(kB && kB.length));
const s2 = await abrirSinRed();
ok('M3b y sin red abre en B', s2?.vis && s2.v === String(vB) && s2.b === 'B', JSON.stringify(s2));
srv.close(); srv.closeAllConnections?.();

try { ws.close(); } catch {}
chrome.kill();
await sleep(500);
try { rmSync(TMP, { recursive: true, force: true }); } catch {}
const malos = res.filter(([, c]) => !c).length;
console.log(malos ? `\n🔴 ${malos} de ${res.length} fallaron` : `\nTODO OK (${res.length}/${res.length})`);
setTimeout(() => process.exit(malos ? 1 : 0), 300);
