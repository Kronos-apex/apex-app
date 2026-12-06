// logo-gen.mjs — dibuja TODAS las piezas del logo «Subida» (v776) a partir de los dos maestros:
//   media/brand/logo-subida.svg          → íconos de la app, maskable y pantallas de arranque de iPhone
//   media/brand/logo-subida-pequeno.svg  → favicon de 32 px y el badge de las notificaciones (más aire
//                                          entre letras: a 16-24 px el corte grande se empasta)
//
// El PO eligió el logo el 6-dic-2026 («me gusta el diseño que propusiste para el logo») y los colores
// el mismo día («menta y oro»): A y V en el menta de la app, la I —el escalón más alto, la meta— en
// el dorado. Reemplaza al ala verde y dorada. El resto de la app NO cambia de color (su decisión:
// «ese color solo sería para el logo, deja el resto de la app como está por ahora»).
//
// Se dibuja en un <canvas> de Chrome headless con Path2D sobre los MISMOS trazos del SVG: así el PNG
// sale idéntico al vector, sin redibujar nada a mano. Se regenera con:  node scripts/logo-gen.mjs
// 🔒 Los PNG se versionan en el repo (como og-gen): una imagen que solo existe en la máquina de
//    alguien desaparece con la máquina.
import WebSocket from 'ws';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const RAIZ = 'C:/Users/KRONOS/Desktop/AVI/apex-app';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const DBG = 9307;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const trazos = f => [...readFileSync(`${RAIZ}/media/brand/${f}`, 'utf8').matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
const GRANDE = { d: trazos('logo-subida.svg'), caja: [5.76, 31, 250.24, 225] };
const CHICO = { d: trazos('logo-subida-pequeno.svg'), caja: [1.97, 32, 254.03, 224] };
if (GRANDE.d.length !== 3 || CHICO.d.length !== 3) throw new Error('cada maestro tiene que traer 3 trazos (A, V, I)');

const FONDO = '#06090A', MENTA = '#10E0A0', ORO = '#F2C94C';
// Pantallas de arranque de iPhone: los mismos nombres y medidas que piden los <link> de index.html.
const SPLASH = { 'iphone-x': [1125, 2436], 'iphone-xsmax': [1242, 2688], 'iphone-xr': [828, 1792],
  'iphone-12': [1170, 2532], 'iphone-12max': [1284, 2778], 'iphone-14pro': [1179, 2556],
  'iphone-14max': [1290, 2796], 'iphone-se': [750, 1334], 'iphone-mini': [1080, 2340] };
// [archivo, ancho, alto, receta]. `ancho` de la marca en proporción del lienzo.
const PIEZAS = [
  ['icons/icon-512.png', 512, 512, { fondo: FONDO, marca: 'GRANDE', ancho: 0.64 }],
  ['icons/icon-192.png', 192, 192, { fondo: FONDO, marca: 'GRANDE', ancho: 0.64 }],
  // maskable: Android recorta hasta un círculo del 80 %; con 0,54 la diagonal de la marca (1,28 × su
  // ancho) mide 0,69 del lienzo y queda dentro con margen.
  ['icons/maskable-512.png', 512, 512, { fondo: FONDO, marca: 'GRANDE', ancho: 0.54 }],
  ['icons/maskable-192.png', 192, 192, { fondo: FONDO, marca: 'GRANDE', ancho: 0.54 }],
  // badge: Android pinta SOLO el canal alfa (ver el test v596) → silueta blanca sobre transparente.
  ['icons/badge-96.png', 96, 96, { fondo: null, marca: 'CHICO', ancho: 0.86, una: '#FFFFFF' }],
  ['icons/favicon-32.png', 32, 32, { fondo: FONDO, radio: 7, marca: 'CHICO', ancho: 0.84 }],
  ...Object.entries(SPLASH).map(([n, [w, h]]) => [`splash/${n}.png`, w, h, { fondo: FONDO, marca: 'GRANDE', ancho: 0.44, splash: true }]),
];

const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${DBG}`,
  '--user-data-dir=' + process.env.TEMP + '/cdp-logo-' + Date.now(), '--no-first-run', 'about:blank']);
try {
  let page;
  for (let i = 0; i < 120 && !page; i++) {
    try { page = (await (await fetch(`http://localhost:${DBG}/json/list`)).json()).find(x => x.type === 'page'); } catch {}
    if (!page) await sleep(500);
  }
  if (!page) throw new Error('Chrome no abrió');
  const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 300 * 1024 * 1024 });
  let id = 1; const pend = new Map();
  ws.on('message', d => { const m = JSON.parse(d); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
  await new Promise((res, rej) => { ws.on('open', res); ws.on('error', rej); });
  const ev = expr => new Promise(res => { const i = id++; pend.set(i, m => res(m.result?.result?.value ?? ('ERR: ' + JSON.stringify(m.result?.exceptionDetails || m.error)))); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } })); });

  const marcas = JSON.stringify({ GRANDE, CHICO });
  for (const [archivo, W, H, r] of PIEZAS) {
    const url = await ev(`(()=>{try{
      const M=${marcas}, r=${JSON.stringify(r)}, W=${W}, H=${H};
      const cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
      if(r.fondo){ x.fillStyle=r.fondo;
        if(r.radio){x.beginPath();x.roundRect(0,0,W,H,r.radio);x.fill();} else x.fillRect(0,0,W,H); }
      const m=M[r.marca], [x1,y1,x2,y2]=m.caja, vmin=Math.min(W,H);
      const s=(r.ancho*vmin)/(x2-x1);
      const cx=W/2, cy=r.splash?H*0.47:H/2;
      // Sin halo detrás de la marca: el degradado (con el tramado de Chrome) llevaba cada arranque de
      // ~160 KB a ~800 KB, y iOS lo descarga al abrir la app instalada. Fondo liso y la marca sola.
      x.save();x.translate(cx-(x1+x2)/2*s, cy-(y1+y2)/2*s);x.scale(s,s);
      const cols=r.una?[r.una,r.una,r.una]:['${MENTA}','${MENTA}','${ORO}'];
      m.d.forEach((d,i)=>{x.fillStyle=cols[i];x.fill(new Path2D(d),'evenodd');});
      x.restore();
      if(r.splash){
        const base=cy+(y2-y1)/2*s+0.075*vmin;
        x.fillStyle='rgba(255,255,255,.55)';x.font='600 '+Math.round(0.026*vmin)+'px Arial, sans-serif';
        x.textAlign='center';x.textBaseline='top';x.letterSpacing=Math.round(0.026*vmin*0.18)+'px';
        x.fillText('ENTRENAMIENTO CON NOMBRE PROPIO',cx,base); }
      return cv.toDataURL('image/png');
    }catch(e){return 'ERR: '+(e&&e.message||e);}})()`);
    if (typeof url !== 'string' || !url.startsWith('data:image/png')) throw new Error(`${archivo}: ${url}`);
    const bytes = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(`${RAIZ}/${archivo}`, bytes);
    console.log(`  ${archivo.padEnd(26)} ${W}×${H}  ${(bytes.length / 1024).toFixed(1)} KB`);
  }
  ws.close();
} finally {
  chrome.kill();
}
