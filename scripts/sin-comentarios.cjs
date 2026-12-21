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

// Quita las notas de `archivos` DENTRO de `dir` (la copia que se va a publicar). Escribe solo si el archivo pasa la
// verificación, y de forma atómica (.tmp + rename). `ok:false` = el publicador no debe publicar.
function publicarSinNotas(dir, archivos) {
  const r = { ok: true, problemas: [], archivos: 0, antes: 0, despues: 0 };
  for (const f of archivos) {
    const ruta = path.join(dir, f);
    const orig = fs.readFileSync(ruta, 'utf8');
    let nuevo;
    try { nuevo = quitarNotasJs(orig).codigo; } catch (e) { r.problemas.push(`${f}: acorn no lo pudo leer (${e.message})`); continue; }
    const p = verificarJs(orig, nuevo, f);
    if (p.length) { r.problemas.push(...p); continue; }
    fs.writeFileSync(ruta + '.tmp', nuevo, 'utf8');
    fs.renameSync(ruta + '.tmp', ruta);
    r.archivos++; r.antes += Buffer.byteLength(orig); r.despues += Buffer.byteLength(nuevo);
  }
  r.ok = r.problemas.length === 0;
  return r;
}

module.exports = { quitarNotasJs, verificarJs, publicarSinNotas, notasDe };
