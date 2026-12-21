// sin-comentarios.cjs — quita las NOTAS (comentarios) del JavaScript QUE SE PUBLICA. El código del repo no se toca.
//
// v831 · Por qué: la mitad de cada archivo son notas para quien mantiene la app; el celular las baja y nunca las usa.
// Medido el 20-dic-2026: la primera vez que se abre la app en un Android sencillo con 4G lenta tardaba ~12,5 s en
// quedar lista y bajaba 1.546 KB; sin notas, el JavaScript comprimido baja de ~875 KB a ~480 KB. Decisión del PO.
//
// Reglas (cada una tiene su prueba en avi.test.js, «v831»):
//  1. Las notas las encuentra acorn (scripts/vendor, el lector de JavaScript que usan webpack y ESLint), nunca una
//     expresión regular: un «//» dentro de un texto ('https://…'), de una expresión regular o de una plantilla NO es
//     una nota, y solo un lector de verdad lo sabe.
//  2. Cada pieza de código queda en su MISMA línea y columna: los errores que anota la app (archivo:línea:columna)
//     siguen apuntando al lugar correcto del repo. Por eso los saltos de línea de una nota se conservan, y si después
//     de la nota hay código en la misma línea, la nota se cambia por espacios.
//  3. Una nota con saltos de línea cuenta como salto para el «;» automático: como sus saltos se conservan,
//     `return /*⏎*/ x` sigue siendo `return; x`.
//  4. Cada archivo se VERIFICA: compila, y sus piezas antes y después son idénticas en tipo, texto, línea y columna.
//     Si algo no cuadra, el publicador NO publica.
'use strict';
const acorn = require('./vendor/acorn-8.19.2.js');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const OPCIONES = { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true, locations: true };
const SALTOS = /[\n\r\u2028\u2029]/;
const esSalto = (c) => SALTOS.test(c);
const esEspacio = (c) => c === ' ' || c === '\t' || c === '\v' || c === '\f' || c === '\u00a0' || c === '\ufeff';
// Borra los espacios del final de lo ya escrito, sin pasar de un salto de línea (nunca hay código en ellos:
// justo antes de una nota no puede terminar ninguna pieza con un espacio).
const recortarFinal = (s) => { let i = s.length; while (i > 0 && esEspacio(s[i - 1])) i--; return s.slice(0, i); };

function notasDe(src) {
  const notas = [];
  acorn.parse(src, Object.assign({}, OPCIONES, { onComment: (bloque, texto, start, end) => notas.push({ start, end }) }));
  return notas;
}

function quitarNotasJs(src) {
  const notas = notasDe(src);
  let out = '';
  let pos = 0;
  for (const n of notas) {
    out += src.slice(pos, n.start);
    const tramo = src.slice(n.start, n.end);
    const saltos = tramo.replace(/[^\n\r\u2028\u2029]/g, '');
    let k = n.end;
    while (k < src.length && esEspacio(src[k])) k++;
    const codigoDespues = k < src.length && !esSalto(src[k]);
    if (!codigoDespues) {
      // Nada más en la línea: se va la nota con los espacios de antes y de después; quedan solo sus saltos.
      out = recortarFinal(out) + saltos;
      pos = k;
    } else if (!saltos) {
      // `a /* x */ b`: la nota se vuelve espacios del mismo largo (b no se mueve de columna).
      out += ' '.repeat(tramo.length);
      pos = n.end;
    } else {
      // Nota de varias líneas con código después: sus saltos, y su última línea en espacios.
      let u = tramo.length;
      while (u > 0 && !esSalto(tramo[u - 1])) u--;
      out = recortarFinal(out) + saltos + ' '.repeat(tramo.length - u);
      pos = n.end;
    }
  }
  out += src.slice(pos);
  return { codigo: out, notas: notas.length };
}

function piezasDe(src) {
  const piezas = [];
  acorn.parse(src, Object.assign({}, OPCIONES, { onToken: (t) => piezas.push(t) }));
  return piezas;
}
const lineas = (s) => s.split(/\r\n|[\n\r\u2028\u2029]/).length;

// Devuelve la lista de problemas (vacía = el archivo sin notas es el MISMO programa, pieza por pieza).
function verificarJs(orig, nuevo, nombre) {
  const p = [];
  try { new vm.Script(nuevo, { filename: nombre }); } catch (e) { return [`${nombre}: no compila (${e.message})`]; }
  let a, b;
  try { a = piezasDe(orig); b = piezasDe(nuevo); } catch (e) { return [`${nombre}: acorn no lo pudo leer (${e.message})`]; }
  if (a.length !== b.length) p.push(`${nombre}: ${a.length} piezas antes y ${b.length} después`);
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    const tx = orig.slice(x.start, x.end), ty = nuevo.slice(y.start, y.end);
    if (x.type.label !== y.type.label || tx !== ty || x.loc.start.line !== y.loc.start.line || x.loc.start.column !== y.loc.start.column) {
      p.push(`${nombre}: cambió la pieza ${i}, en ${x.loc.start.line}:${x.loc.start.column} («${tx.slice(0, 40)}» → «${ty.slice(0, 40)}» en ${y.loc.start.line}:${y.loc.start.column})`);
      break;
    }
  }
  if (lineas(orig) !== lineas(nuevo)) p.push(`${nombre}: tenía ${lineas(orig)} líneas y quedó con ${lineas(nuevo)}`);
  if (notasDe(nuevo).length) p.push(`${nombre}: le quedaron notas`);
  return p;
}

// ══ v832 · El CSS (styles.css) y el HTML (index.html) también salen sin notas ══
// Medido el 21-dic-2026: comprimidos, styles.css baja de 59 a 32 KB e index.html de 43 a 31 KB, y los dos frenan lo
// primero que se pinta. Aquí no hay columnas que cuidar (la app no anota errores de estos archivos), pero un ESPACIO sí
// cambia lo que significan: `.a .b` (uno dentro del otro) no es `.a.b` (los dos en el mismo elemento), y `a<!--x-->b`
// se ve «ab», no «a b». Regla única para los dos:
//  · una nota pegada a código por LOS DOS lados se queda vacía (`/**/`, `<!---->`, con sus saltos adentro): no se
//    agrega un espacio donde no lo había;
//  · cualquier otra se va y deja solo sus saltos de línea, que caen donde ya había un espacio.
// Las líneas siguen siendo las del repo. El texto entre comillas, un url(...) sin comillas, y lo que va dentro de
// <script>, <style>, <textarea> y <title> NUNCA se lee como nota.
const espacioCss = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f';

// Lector mínimo de CSS: textos entre comillas, url(...) sin comillas, notas, espacios y el resto.
function trozosCss(src) {
  const t = [], n = src.length;
  let i = 0;
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') {
      const f = src.indexOf('*/', i + 2), fin = f < 0 ? n : f + 2;
      t.push({ k: 'nota', a: i, b: fin }); i = fin; continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
      if (j < n && src[j] === c) j++;
      t.push({ k: 'texto', a: i, b: Math.min(j, n) }); i = Math.min(j, n); continue;
    }
    if (espacioCss(c)) { let j = i; while (j < n && espacioCss(src[j])) j++; t.push({ k: 'esp', a: i, b: j }); i = j; continue; }
    if ((c === 'u' || c === 'U') && /^url\($/i.test(src.slice(i, i + 4)) && !(i > 0 && /[\w-]/.test(src[i - 1]))) {
      let j = i + 4;
      while (j < n && espacioCss(src[j])) j++;
      if (src[j] !== '"' && src[j] !== "'") { // sin comillas: hasta el «)», y un «/*» de adentro es parte de la dirección
        while (j < n && src[j] !== ')') { if (src[j] === '\\') j++; j++; }
        j = Math.min(n, j + 1);
        t.push({ k: 'otro', a: i, b: j }); i = j; continue;
      }
    }
    if (c === '\\') { const j = Math.min(n, i + 2); t.push({ k: 'otro', a: i, b: j }); i = j; continue; }
    let j = i + 1;
    while (j < n && !espacioCss(src[j]) && src[j] !== '"' && src[j] !== "'" && src[j] !== '\\' && src[j] !== 'u' && src[j] !== 'U' && !(src[j] === '/' && src[j + 1] === '*')) j++;
    t.push({ k: 'otro', a: i, b: j }); i = j;
  }
  return t;
}

// Lector mínimo de HTML: notas, etiquetas (hasta el «>» que no esté entre comillas), el contenido crudo de
// script/style/textarea/title y el texto.
const CRUDOS = ['script', 'style', 'textarea', 'title'];
function trozosHtml(src) {
  const t = [], n = src.length, bajo = src.toLowerCase();
  let i = 0;
  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt < 0) { t.push({ k: 'texto', a: i, b: n }); break; }
    if (lt > i) t.push({ k: 'texto', a: i, b: lt });
    if (src.startsWith('<!--', lt)) {
      const f = src.indexOf('-->', lt + 4), fin = f < 0 ? n : f + 3;
      t.push({ k: 'nota', a: lt, b: fin }); i = fin; continue;
    }
    const m = /^<(\/?)([a-zA-Z][\w:-]*)/.exec(src.slice(lt, lt + 64));
    if (m || src[lt + 1] === '!' || src[lt + 1] === '?') {
      let j = lt + 1, q = '';
      while (j < n) { const c = src[j]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '>') break; j++; }
      j = Math.min(n, j + 1);
      t.push({ k: 'etiqueta', a: lt, b: j });
      const nombre = m && !m[1] ? m[2].toLowerCase() : '';
      if (CRUDOS.includes(nombre)) {
        const cierre = bajo.indexOf('</' + nombre, j), fin = cierre < 0 ? n : cierre;
        if (fin > j) t.push({ k: 'crudo', a: j, b: fin });
        i = fin; continue;
      }
      i = j; continue;
    }
    t.push({ k: 'texto', a: lt, b: lt + 1 }); i = lt + 1;
  }
  return t;
}

// Notas seguidas (sin nada entre ellas) cuentan como una sola.
function juntarNotas(trozos) {
  const r = [];
  for (const x of trozos) {
    if (x.k !== 'nota') continue;
    if (r.length && r[r.length - 1].b === x.a) r[r.length - 1].b = x.b; else r.push({ a: x.a, b: x.b });
  }
  return r;
}
function quitarNotasCon(src, notas, abre, cierra) {
  let out = '', pos = 0;
  for (const nt of notas) {
    out += src.slice(pos, nt.a);
    const saltos = src.slice(nt.a, nt.b).replace(/[^\n\r]/g, '');
    const antes = out.length ? out[out.length - 1] : '', despues = nt.b < src.length ? src[nt.b] : '';
    let k = nt.b;
    while (k < src.length && esEspacio(src[k])) k++;
    if (antes && !/\s/.test(antes) && despues && !/\s/.test(despues)) { out += abre + saltos + cierra; pos = nt.b; } // pegada por los dos lados
    else if (k >= src.length || esSalto(src[k])) { out = recortarFinal(out) + saltos; pos = k; }                // nada más en la línea
    else { out += saltos; pos = nt.b; }                                                                              // ya había un espacio
  }
  return { codigo: out + src.slice(pos), notas: notas.length };
}
const quitarNotasCss = (src) => quitarNotasCon(src, juntarNotas(trozosCss(src)), '/*', '*/');
const quitarNotasHtml = (src) => quitarNotasCon(src, juntarNotas(trozosHtml(src)), '<!--', '-->');

// Lo que SIGNIFICA el archivo, para comparar antes y después: cada pieza con su texto exacto y, entre dos piezas,
// « » si había algún espacio, «\u0001» si solo había notas, nada si se tocaban. Las notas en sí no cuentan.
function forma(trozos, src, partirTexto) {
  let out = '', sep = '';
  const pieza = (s) => { if (out) out += sep; out += s; sep = ''; };
  for (const x of trozos) {
    if (x.k === 'nota') { if (sep !== ' ') sep = '\u0001'; continue; }
    if (x.k === 'esp') { sep = ' '; continue; }
    const s = src.slice(x.a, x.b);
    if (partirTexto && x.k === 'texto') { for (const m of s.match(/\s+|\S+/g) || []) { if (/^\s/.test(m)) sep = ' '; else pieza(m); } }
    else pieza(s);
  }
  return out;
}
const notasConTexto = (trozos, src, abre, cierra) =>
  trozos.filter((x) => x.k === 'nota' && src.slice(x.a + abre.length, x.b - cierra.length).trim() !== '').length;
function verificarForma(orig, nuevo, nombre, lector, partirTexto, abre, cierra) {
  const p = [];
  const ta = lector(orig), tb = lector(nuevo);
  const fa = forma(ta, orig, partirTexto), fb = forma(tb, nuevo, partirTexto);
  if (fa !== fb) {
    let i = 0; while (i < fa.length && fa[i] === fb[i]) i++;
    p.push(`${nombre}: cambió lo que significa cerca de «${fa.slice(Math.max(0, i - 30), i + 30).replace(/\u0001/g, '·')}» → «${fb.slice(Math.max(0, i - 30), i + 30).replace(/\u0001/g, '·')}»`);
  }
  if (lineas(orig) !== lineas(nuevo)) p.push(`${nombre}: tenía ${lineas(orig)} líneas y quedó con ${lineas(nuevo)}`);
  if (notasConTexto(tb, nuevo, abre, cierra)) p.push(`${nombre}: le quedaron notas`);
  return p;
}
const verificarCss = (orig, nuevo, nombre) => verificarForma(orig, nuevo, nombre, trozosCss, false, '/*', '*/');
const verificarHtml = (orig, nuevo, nombre) => verificarForma(orig, nuevo, nombre, trozosHtml, true, '<!--', '-->');

// Cada tipo de archivo con su quitanotas y su verificador. Un tipo que no está aquí NO se toca.
const TIPOS = {
  '.js': { quitar: (s) => quitarNotasJs(s).codigo, verificar: verificarJs },
  '.css': { quitar: (s) => quitarNotasCss(s).codigo, verificar: verificarCss },
  '.html': { quitar: (s) => quitarNotasHtml(s).codigo, verificar: verificarHtml },
};

// Quita las notas de `archivos` DENTRO de `dir` (la copia que se va a publicar). Escribe solo si el archivo pasa la
// verificación, y de forma atómica (.tmp + rename). `ok:false` = el publicador no debe publicar.
function publicarSinNotas(dir, archivos) {
  const r = { ok: true, problemas: [], archivos: 0, antes: 0, despues: 0 };
  for (const f of archivos) {
    const ruta = path.join(dir, f);
    const tipo = TIPOS[path.extname(f).toLowerCase()];
    if (!tipo) { r.problemas.push(`${f}: no sé quitarle las notas a este tipo de archivo`); continue; }
    const orig = fs.readFileSync(ruta, 'utf8');
    let nuevo;
    try { nuevo = tipo.quitar(orig); } catch (e) { r.problemas.push(`${f}: no se pudo leer (${e.message})`); continue; }
    const p = tipo.verificar(orig, nuevo, f);
    if (p.length) { r.problemas.push(...p); continue; }
    fs.writeFileSync(ruta + '.tmp', nuevo, 'utf8');
    fs.renameSync(ruta + '.tmp', ruta);
    r.archivos++; r.antes += Buffer.byteLength(orig); r.despues += Buffer.byteLength(nuevo);
  }
  r.ok = r.problemas.length === 0;
  return r;
}

module.exports = { quitarNotasJs, verificarJs, publicarSinNotas, notasDe, quitarNotasCss, verificarCss, quitarNotasHtml, verificarHtml };
