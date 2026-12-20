// _verify-reveal-foto.mjs — «VER MI PLAN» CON LA FOTO QUE LE CORRESPONDE (v830).
//
// La primera pantalla de quien se registra (`showPlanReveal`) mostraba a un hombre también a las mujeres. El PO eligió la
// mujer de pie con camiseta AVI (la misma del cierre de su primer entreno). Aquí se pinta la pantalla REAL y se mira:
//   R1 una mujer ve ath-woman-1 (y la imagen carga de verdad) · R2 un hombre, la de siempre (reveal.jpg)
//   R3 sin sexo, la de mujer · R4 CONTROL: `window.AVI_REVEAL_PHOTO` sigue mandando sobre la regla
//   R5 la foto queda visible (no un fondo vacío) · Z cero errores de JavaScript
// Sin login ni red: monta la app local con asesoradas INVENTADAS.
//   node scripts/e2e/_verify-reveal-foto.mjs [--fotos]   · exit 1 si algo falla
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const PORT = 8894, DBG = 9448;
const FOTOS = process.argv.includes('--fotos');
const OUT = (process.env.TEMP || '.').replace(/\\/g, '/') + '/avi-reveal-foto';
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = spawn('python', ['-m', 'http.server', String(PORT)], { cwd: 'C:/Users/KRONOS/Desktop/AVI/apex-app' });
await sleep(1200);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/reveal-foto-' + Date.now(), '--no-first-run',
  '--window-size=390,844', `http://localhost:${PORT}/`]);
async function fp() { for (let i = 0; i < 120; i++) { try { const t = await (await fetch(`http://localhost:${DBG}/json/list`)).json(); const p = t.find(x => x.type === 'page' && x.url.includes('localhost')); if (p?.webSocketDebuggerUrl) return p; } catch {} await sleep(500); } throw new Error('sin página'); }
const page = await fp(); const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map(); const jsErrors = [];
const send = (m, p = {}) => new Promise(res => { const i = id++; pend.set(i, res); ws.send(JSON.stringify({ id: i, method: m, params: p })); });
ws.on('message', d => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') jsErrors.push((m.params?.exceptionDetails?.exception?.description || 'exception').split('\n')[0]); });
const ev = async e => { const r = await send('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); return r.result?.value; };
await new Promise(r => ws.on('open', r)); await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
for (let i = 0; i < 90; i++) { if (await ev(`typeof showPlanReveal==='function' && !!window._aviUpdateBusy`)) break; await sleep(500); }
await sleep(1500);

const results = [];
const check = (n, c, x = '') => { results.push((c ? '✅' : '❌') + ' ' + n + (x ? ' — ' + x : '')); };
// Pinta «Ver mi plan» para una persona y devuelve qué foto quedó de fondo, si carga y si se ve.
const PINTAR = (sexo, override) => `(async()=>{try{
  ['avi-loading','apex-loading'].forEach(x=>{const l=document.getElementById(x);if(l)l.style.display='none';});
  const ov=document.getElementById('plan-reveal'); ov.classList.remove('on');
  const ph=document.getElementById('rv-photo'); ph.classList.remove('on'); ph.style.backgroundImage='';
  ${override ? `window.AVI_REVEAL_PHOTO=${JSON.stringify(override)};` : 'delete window.AVI_REVEAL_PHOTO;'}
  const ex=(n,m)=>({id:'x'+n,name:n,muscle:m,sets:3,reps:'10'});
  const c={id:'qa-reveal',name:'Prueba',${sexo == null ? '' : `sex:${JSON.stringify(sexo)},`}selfReg:true,place:'gym',goal:'Perder grasa',days:3,
    routines:[{id:'a',name:'Glúteo y pierna',day:'Lunes',exercises:[ex('Hip thrust','Glúteo')]},
              {id:'b',name:'Tren superior',day:'Miércoles',exercises:[ex('Jalón','Espalda')]}]};
  showPlanReveal(c);
  const bg=ph.style.backgroundImage||''; const url=(bg.match(/url\\(["']?([^"')]+)/)||[])[1]||'';
  const carga=url?await new Promise(r=>{const im=new Image();im.onload=()=>r(im.naturalWidth);im.onerror=()=>r(0);im.src=url;}):0;
  await new Promise(r=>setTimeout(r,900));
  return {url, carga, on:ph.classList.contains('on'), opacidad:+getComputedStyle(ph).opacity, pantalla:ov.classList.contains('on')};
}catch(e){return {err:e.message};}})()`;
const foto = async n => { if (!FOTOS) return; await sleep(1800); const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(`${OUT}/${n}.png`, Buffer.from(r.data, 'base64')); };

try {
  let r = await ev(PINTAR('F'));
  check('R1 una mujer ve a la mujer de pie con camiseta AVI, y la imagen carga', /media\/brand\/ath-woman-1\.jpg$/.test(r.url) && r.carga > 0 && r.pantalla, JSON.stringify(r));
  check('R5 la foto queda visible, no un fondo vacío', r.on && r.opacidad > 0.9, JSON.stringify({ on: r.on, op: r.opacidad }));
  await foto('r1-mujer');
  r = await ev(PINTAR('M'));
  check('R2 un hombre ve la de siempre', /media\/brand\/reveal\.jpg$/.test(r.url) && r.carga > 0, JSON.stringify(r));
  await foto('r2-hombre');
  r = await ev(PINTAR(null));
  check('R3 sin sexo, la de mujer (igual que el cierre)', /media\/brand\/ath-woman-1\.jpg$/.test(r.url), JSON.stringify(r));
  r = await ev(PINTAR('F', 'media/brand/ob-1.jpg'));
  check('R4 CONTROL: AVI_REVEAL_PHOTO sigue mandando sobre la regla', /media\/brand\/ob-1\.jpg$/.test(r.url) && r.carga > 0, JSON.stringify(r));
  check('Z cero errores de JavaScript', jsErrors.length === 0, jsErrors.slice(0, 3).join(' | '));
} catch (err) {
  check('el harness no se cayó', false, err.stack);
}
console.log(results.join('\n'));
const malos = results.filter(x => x.startsWith('❌')).length;
console.log(malos ? `\n🔴 ${malos} de ${results.length} fallaron` : `\nTODO OK — ${results.length}/${results.length}`);
if (FOTOS) console.log('fotos en', OUT);
try { ws.close(); } catch {}
chrome.kill(); srv.kill();
setTimeout(() => process.exit(malos ? 1 : 0), 300);
