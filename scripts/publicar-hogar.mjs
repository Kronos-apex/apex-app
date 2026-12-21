// ─────────────────────────────────────────────────────────────────────────────
// publicar-hogar.mjs — publica la app en el HOGAR NUEVO (app.avientrena.com).
//
// Por qué existe: la mudanza de v658 necesita que las DOS direcciones estén vivas a la vez.
// GitHub Pages con dominio propio OBLIGA a redirigir github.io, y un teléfono que no haya
// actualizado vería una PANTALLA DE ERROR (medido en `_verify-mudanza-instalada`). Así que el
// hogar nuevo se sirve aparte (Vercel, proyecto `avi-app`) y el viejo se queda intacto.
//
// Qué se sube: la app (5 MB) Y `media/` (118 MB de fotos y videos de ejercicio). Hasta el 5-oct-2026 media NO
// viajaba: `hogar-vercel.json` la reenviaba a github.io. El PO decidió dejar SOLO app.avientrena.com, así que
// la .com ya no puede depender de la dirección vieja para nada (medido: Vercel acepta los 118 MB).
//
// Corre: node scripts/publicar-hogar.mjs          (con la señal de mudanza, que desde el 23-sep va siempre)
//       node scripts/publicar-hogar.mjs --sin-mudanza   (solo para APAGARLA a propósito)
// ─────────────────────────────────────────────────────────────────────────────
import { cpSync, mkdirSync, rmSync, copyFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { revisarCarpeta } from './hogar-candado.mjs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { createRequire } from 'node:module';
const { publicarSinNotas } = createRequire(import.meta.url)('./sin-comentarios.cjs');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// 🔴 15-nov-2026: la copia vivía en %TEMP% y otro proceso la limpió en pleno despliegue: Vercel subió una
//    carpeta VACÍA y app.avientrena.com dio 404 varios minutos. Ahora vive en una carpeta propia y estable
//    (nadie la limpia). `AVI_HOGAR_DIR` solo existe para que la prueba no toque la carpeta real.
const BASE = process.env.AVI_HOGAR_DIR || join(homedir(), '.avi', 'publicar-hogar');
const DEST = join(BASE, 'avi-home');
const ARCHIVOS = ['index.html', 'sw.js', 'manifest.json', 'styles.css', 'foods.json', 'avi-core.js', 'muscle-map.js',
  'exercise-muscles.js', 'app-1-infra.js', 'app-2-login.js', 'app-3-coach.js', 'app-4-entreno.js', 'app-5-salud.js',
  'app-6-extra.js', 'app-7-community.js'];
// `vendor` = la librería del login (v677). Sin ella, el hogar nuevo se queda sin poder iniciar sesión.
const CARPETAS = ['icons', 'splash', 'screenshots', 'legal', 'vendor', 'media'];

// 🔴 El enlace con el proyecto de Vercel vive en `DEST/.vercel`: si se borra con el resto, el
//    deploy se va a un proyecto NUEVO (o a ninguno) y app.avientrena.com se queda en la versión
//    anterior — pasó al publicar v659 y solo lo delató el prodcheck contra el hogar nuevo.
const LINK = join(DEST, '.vercel');
const linkTmp = join(BASE, 'avi-home-vercel-link');
const LINK_VIEJO = join(process.env.TEMP || '/tmp', 'avi-home', '.vercel'); // la carpeta de antes, solo para heredar el enlace
mkdirSync(BASE, { recursive: true });
rmSync(linkTmp, { recursive: true, force: true });
if (existsSync(LINK)) cpSync(LINK, linkTmp, { recursive: true });
else if (existsSync(join(LINK_VIEJO, 'project.json'))) cpSync(LINK_VIEJO, linkTmp, { recursive: true });
rmSync(DEST, { recursive: true, force: true });
mkdirSync(DEST, { recursive: true });
if (existsSync(linkTmp)) cpSync(linkTmp, LINK, { recursive: true });
else console.log('⚠️  Sin enlace previo: `npx vercel link --yes --project avi-app` en ' + DEST);
for (const f of ARCHIVOS) copyFileSync(join(ROOT, f), join(DEST, f));
for (const d of CARPETAS) cpSync(join(ROOT, d), join(DEST, d), { recursive: true });
// v831 · SIN NOTAS: el JavaScript que llega al celular va sin comentarios (en la COPIA; el repo no se toca). Medido el
//    20-dic: la primera apertura en un Android sencillo con 4G lenta tardaba ~12,5 s; las notas eran ~47 % de lo que
//    bajaba el JS. Cada archivo se verifica pieza por pieza (misma línea y columna); si uno no cuadra, NO se publica.
//    `sw.js` va tal cual: lleva la versión que leen el candado, CI y los teléfonos.
// v832 · También styles.css e index.html (59 → 32 KB y 43 → 31 KB comprimidos; los dos frenan lo primero que se
//    pinta). Sin agregar ni quitar un espacio que importe; la prueba de fuera es `scripts/e2e/_verify-sin-notas.mjs`.
const SIN_NOTAS = ARCHIVOS.filter((f) => (f.endsWith('.js') && f !== 'sw.js') || f.endsWith('.css') || f.endsWith('.html'));
const notas = publicarSinNotas(DEST, SIN_NOTAS);
if (!notas.ok) {
  console.error('🔴 NO SE PUBLICA: al quitar las notas, un archivo dejó de ser el mismo programa.');
  for (const x of notas.problemas) console.error('   - ' + x);
  process.exit(1);
}
console.log(`Sin notas: ${notas.archivos} archivos, ${Math.round(notas.antes / 1024)} KB → ${Math.round(notas.despues / 1024)} KB (verificados pieza por pieza).`);
copyFileSync(join(ROOT, 'scripts', 'hogar-vercel.json'), join(DEST, 'vercel.json'));
// La señal de la mudanza va APARTE (`mudanza.json`): sin ella, ningún teléfono salta.
// 🔴 Desde el 23-sep-2026 la mudanza está ENCENDIDA, así que la señal va SIEMPRE: con el valor por
//    defecto al revés (como estaba), el siguiente despliegue normal la habría APAGADO en silencio y
//    los teléfonos habrían dejado de mudarse sin que nadie lo notara. Apagarla exige decirlo.
if (process.argv.includes('--sin-mudanza')) {
  console.log('⚠️  SIN señal de mudanza: nadie salta al hogar nuevo (se apagó a propósito).');
} else {
  copyFileSync(join(ROOT, 'scripts', 'hogar-mudanza.json'), join(DEST, 'mudanza.json'));
  console.log('Con señal de mudanza: los teléfonos en v662+ (salvo iPhone instalado) saltan al hogar nuevo.');
}
// 🔴 27-sep-2026: Windows LIMPIÓ la carpeta temporal entre dos publicaciones, el enlace se perdió y
//    `vercel deploy --yes` creó un proyecto NUEVO con el nombre de la carpeta («avi-home») y
//    publicó AHÍ: app.avientrena.com se quedó en la versión anterior y solo lo delató el prodcheck.
//    El aviso de arriba no bastaba (sale entre el ruido y el deploy sigue). Ahora el proyecto se
//    COMPRUEBA antes de publicar: si no es `avi-app` se enlaza, y si aun así no lo es, se detiene.
const PROYECTO = 'avi-app';
const proyectoEnlazado = () => {
  try { return JSON.parse(readFileSync(join(LINK, 'project.json'), 'utf8')).projectName || null; } catch { return null; }
};
if (proyectoEnlazado() !== PROYECTO) {
  console.log(`Enlazando con el proyecto ${PROYECTO} (estaba: ${proyectoEnlazado() || 'sin enlace'})…`);
  execSync(`npx -y vercel link --yes --project ${PROYECTO}`, { cwd: DEST, stdio: 'inherit' });
}
if (proyectoEnlazado() !== PROYECTO) {
  console.error(`🔴 No se publica: la carpeta quedó enlazada a «${proyectoEnlazado()}», no a ${PROYECTO}.`);
  process.exit(1);
}
// Solo para la prueba del candado: simula que otro proceso vació la carpeta justo antes de publicar.
if (process.env.AVI_HOGAR_PRUEBA_VACIAR === '1') {
  for (const e of readdirSync(DEST)) if (e !== '.vercel') rmSync(join(DEST, e), { recursive: true, force: true });
}
// 🔴 CANDADO: con la carpeta incompleta NO se llama a Vercel (acepta una carpeta vacía y la pone en producción).
const problemas = revisarCarpeta(DEST, ROOT, ARCHIVOS);
if (problemas.length) {
  console.error('🔴 NO SE PUBLICA: la carpeta ' + DEST + ' está incompleta.');
  for (const x of problemas) console.error('   - ' + x);
  console.error('   Vuelve a correr el comando; si se repite, revisa quién toca esa carpeta.');
  process.exit(1);
}
const v = (readFileSync(join(ROOT, 'sw.js'), 'utf8').match(/avi-v(\d+)/) || [])[1];
console.log(`Publicando v${v} en app.avientrena.com (proyecto ${PROYECTO})…`);
execSync('npx -y vercel deploy --prod --yes', { cwd: DEST, stdio: 'inherit' });
// 🔴 Comprobación DESPUÉS: producción tiene que responder 200 con ESTA versión (index.html y sw.js).
const ORIGEN = 'https://app.avientrena.com';
const verProd = async (ruta, re) => {
  for (let i = 0; i < 6; i++) { // la propagación puede tardar unos segundos
    let motivo = '';
    try {
      const r = await fetch(`${ORIGEN}${ruta}?nocache=${Date.now()}`, { cache: 'no-store' });
      const t = r.ok ? await r.text() : '';
      const ver = (t.match(re) || [])[1];
      if (r.ok && ver === v) return { ok: true };
      motivo = `${ruta}: HTTP ${r.status}, versión ${ver || 'ninguna'}`;
    } catch (e) { motivo = `${ruta}: ${e.message}`; }
    if (i === 5) return { ok: false, motivo };
    await new Promise((res) => setTimeout(res, 5000));
  }
};
const malos = [];
for (const [ruta, re] of [['/', /\?v=(\d+)/], ['/sw.js', /avi-v(\d+)/]]) {
  const r = await verProd(ruta, re);
  if (!r.ok) malos.push(r.motivo);
}
if (malos.length) {
  console.error('\n##########################################################');
  console.error('#  PRODUCCIÓN NO RESPONDE BIEN');
  console.error('##########################################################');
  for (const m of malos) console.error(`   - ${m} (se esperaba v${v})`);
  console.error('\nReversión a la versión anterior (NO se hizo sola; córrela tú):');
  console.error(`   cd "${DEST}" && npx -y vercel rollback`);
  process.exit(2);
}
console.log(`✅ Producción responde 200 con v${v} (index.html y sw.js).`);
console.log('\nVerifica: node scripts/e2e/_prodcheck.mjs v' + v + ' https://app.avientrena.com/');
