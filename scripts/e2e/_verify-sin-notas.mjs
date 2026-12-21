// _verify-sin-notas.mjs — v832 · ¿styles.css e index.html SIN NOTAS son, para Chrome, lo MISMO que con notas?
//
// El publicador (scripts/publicar-hogar.mjs) les quita las notas con `scripts/sin-comentarios.cjs` y lo verifica con
// su propio lector. Esta es la prueba de fuera: el que decide es Chrome.
//   C1 · styles.css: las reglas que Chrome arma (CSSOM, `cssText` de cada regla) son idénticas.
//   C2 · index.html: el documento que Chrome arma (DOMParser) es idéntico sin contar las notas: mismas etiquetas,
//        mismos atributos y el mismo texto (los espacios seguidos cuentan como uno, igual que al pintar).
//   C3 · index.html: el contenido de <script>, <style>, <textarea>, <title> y <pre> es idéntico letra por letra.
//   C4 · CONTROL: Chrome sí ve la diferencia cuando un espacio cambia de lugar (`.a .b` → `.a.b`) y cuando la página
//        pierde un texto. Si el control no cae, las comparaciones de arriba no prueban nada.
// Uso: node scripts/e2e/_verify-sin-notas.mjs   (no necesita servidor ni sesión)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(ROOT, '..', 'package.json'));
const WebSocket = require('ws');
const { quitarNotasCss, quitarNotasHtml } = require(join(ROOT, 'scripts', 'sin-comentarios.cjs'));
const DBG = 9471;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu',
  '--remote-debugging-port=' + DBG, '--user-data-dir=' + process.env.TEMP + '/sin-notas-' + Date.now(), '--no-first-run', 'about:blank']);
async function pagina() {
  for (let i = 0; i < 60; i++) {
    try { const t = await (await fetch(`http://localhost:${DBG}/json/list`)).json(); const p = t.find((x) => x.type === 'page'); if (p?.webSocketDebuggerUrl) return p; } catch {}
    await sleep(300);
  }
  throw new Error('Chrome no abrió');
}
const ws = new WebSocket((await pagina()).webSocketDebuggerUrl, { maxPayload: 2e8 });
let id = 1; const pend = new Map();
ws.on('message', (d) => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
await new Promise((r) => ws.on('open', r));
const ev = (expr) => new Promise((res) => { const i = id++; pend.set(i, (m) => res(m.result?.result?.value)); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } })); });

const reglas = (css) => ev(`(()=>{const s=new CSSStyleSheet();s.replaceSync(${JSON.stringify(css)});return [...s.cssRules].map(r=>r.cssText).join('\\n')})()`);
const documento = (html) => ev(`(()=>{const d=new DOMParser().parseFromString(${JSON.stringify(html)},'text/html');
  const w=d.createTreeWalker(d,NodeFilter.SHOW_COMMENT);const ns=[];while(w.nextNode())ns.push(w.currentNode);ns.forEach(n=>n.remove());
  d.documentElement.normalize();
  const crudos=[...d.querySelectorAll('script,style,textarea,title,pre')].map(e=>e.tagName+':'+e.textContent);
  return {arbol:d.documentElement.outerHTML.replace(/\\s+/g,' '), crudos:JSON.stringify(crudos), notas:ns.length}})()`);

const css = readFileSync(join(ROOT, 'styles.css'), 'utf8');
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const cssSin = quitarNotasCss(css).codigo, htmlSin = quitarNotasHtml(html).codigo;
const res = [];
const ok = (n, cond, det) => { res.push([n, cond]); console.log(`${cond ? '✅' : '🔴'} ${n}${det ? ' — ' + det : ''}`); };

const ra = await reglas(css), rb = await reglas(cssSin);
ok('C1 styles.css: mismas reglas para Chrome', ra && ra === rb, `${ra ? ra.split('\n').length : 0} reglas; ${Math.round(css.length / 1024)} → ${Math.round(cssSin.length / 1024)} KB`);
const da = await documento(html), db = await documento(htmlSin);
ok('C2 index.html: el mismo documento sin contar las notas', da && db && da.arbol === db.arbol, `${da?.notas} notas antes, ${db?.notas} después; ${Math.round(html.length / 1024)} → ${Math.round(htmlSin.length / 1024)} KB`);
ok('C3 index.html: script/style/textarea/title/pre letra por letra', da && db && da.crudos === db.crudos);
const rc = await reglas(cssSin.replace('.cwelcome.on .cw-mark', '.cwelcome.on.cw-mark'));
const dc = await documento(htmlSin.replace('Entrenamiento con nombre propio', 'Entrenamiento'));
ok('C4 CONTROL: Chrome ve un espacio movido y un texto perdido', rc !== ra && dc.arbol !== da.arbol);

try { ws.close(); } catch {}
chrome.kill();
const malos = res.filter(([, c]) => !c).length;
console.log(malos ? `\n🔴 ${malos} de ${res.length} fallaron` : `\nTODO OK (${res.length}/${res.length})`);
setTimeout(() => process.exit(malos ? 1 : 0), 300);
