const CACHE_NAME = 'avi-v840';
// La página pide JS/CSS con ?v=NNN (cache-bust del WebView Huawei, v230) — el precache
// debe usar LA MISMA URL o nunca matchea (instalación fresca + offline quedaba sin JS).
// El check 10 del pre-commit garantiza que ?v= y CACHE_NAME van siempre juntos.
const V = CACHE_NAME.replace('avi-v', '');

// Shell mínimo precacheado al instalar → la app abre offline desde el primer momento
// (antes solo se cacheaba on-demand). El .catch evita que un 404 puntual rompa el install.
// v657 · la BASE sale del alcance del registro: '/apex-app/' en github.io, '/' en app.avientrena.com.
const BASE = new URL(self.registration.scope).pathname;
// 🔒 v677 · La librería del login va AQUÍ, en el shell: antes venía de un CDN y se guardaba al
//    primer uso; ahora es un archivo de la app con la versión en el NOMBRE (no cambia nunca), así
//    que se precachea sin `?v=` y el login sin red funciona desde la primera instalación.
const SUPABASE_JS = 'vendor/supabase-js-2.117.2.js';
const SHELL = [BASE, BASE + 'index.html', BASE + 'manifest.json', BASE + 'icons/icon-192.png', BASE + 'icons/icon-512.png', BASE + 'icons/badge-96.png', BASE + SUPABASE_JS]
  // `foods.json` = catálogo de búsqueda del registro de alimentos (E8). Va precacheado con
  // ?v= como los módulos: sin él, la primera visita sin red se quedaría sin buscador. Si aun
  // así falta, `foodCatalog(null)` cae a los 50 que viajan dentro de avi-core (E9).
  // v687 · app-7-community.js faltaba desde que nació (v373): tras cada actualización quedaba sin
  //    copia hasta volver a pedirlo con red, y sin red no cargaba. La suite exige que TODO
  //    `<script src>` y `<link rel=stylesheet>` propio de index.html esté aquí.
  .concat(['styles.css', 'app-1-infra.js', 'app-2-login.js', 'app-3-coach.js', 'app-4-entreno.js', 'app-5-salud.js', 'app-6-extra.js', 'app-7-community.js', 'avi-core.js', 'muscle-map.js', 'exercise-muscles.js', 'foods.json']
    .map(f => BASE + f + '?v=' + V));
self.addEventListener('install', e => {
  // SIN skipWaiting automático (v325): el SW nuevo ESPERA en 'waiting' hasta que la página
  // pida activarlo en un momento SEGURO — nunca encima de un timer de entreno corriendo. La
  // página manda {type:'SKIP_WAITING'} vía postMessage (app-6, auto-actualización segura). En
  // la PRIMERA instalación no hay worker activo → se activa igual sin esperar a nadie.
  // (Antes, v324 hacía skipWaiting + navigate() a la fuerza de TODAS las pestañas al activar →
  // podía RECARGAR y cortar un entrenamiento en curso. Ahora la recarga la decide la página.)
  e.waitUntil(Promise.all(SHELL.map(_alShell)).then(_instalacionEntera));
});
// v833 · Cada archivo del shell por su lado. Antes era `addAll`, que es todo o nada: si UNO fallaba (un corte a la
// mitad), no se guardaba NINGUNO y la versión nueva quedaba sin copia para abrir sin red. Lo versionado que ya está
// guardado con ESA versión (lo bajó la página en esta misma visita) se copia sin pedir nada; lo demás versionado pasa
// por `_traerVersion` (no se baja si no cambió); lo que no lleva `?v=` se pide como antes. Se guarda por `_guardar`,
// como todo (v576), y la instalación espera a que quede guardado.
function _alShell(u){
  const traer = u.indexOf('?v=') > 0 ? caches.match(u).then(x => x || _traerVersion(u)) : fetch(u);
  return traer.then(r => _guardar(u, r)).catch(() => {});
}
// v836 · UNA VERSIÓN A MEDIAS NO REEMPLAZA A LA QUE ESTÁ COMPLETA. Si la señal se cortaba mientras se instalaba, la
// instalación «terminaba bien» con archivos faltantes, la página la activaba y se borraba la copia anterior entera:
// sin red, la app ya no abría. Ahora, si hay una versión funcionando y a la nueva le falta algo sin lo que no abre, la
// instalación falla a propósito: el navegador se queda con la de antes y reintenta en la próxima revisión (al volver a
// la app o a los 20 min), bajando solo lo que faltó, porque lo demás ya quedó guardado.
// 🔒 En la PRIMERA instalación no se exige nada: no hay copia que perder, y lo que se alcanzó a guardar ya ayuda. Los
//    íconos, el manifest y el catálogo de alimentos no cuentan: la app abre sin ellos.
const ESENCIAL = SHELL.filter(u => !/\/icons\/|manifest\.json|foods\.json/.test(u));
function _instalacionEntera(){
  if(!self.registration.active) return;
  return caches.open(CACHE_NAME).then(ca => Promise.all(ESENCIAL.map(u => ca.match(u)))).then(r => {
    if(r.some(x => !x)) throw new Error('versión incompleta: se reintenta en la próxima revisión');
  });
}

// La página pide activar el SW nuevo cuando es seguro (no hay timer vivo) → skipWaiting →
// dispara controllerchange en la página → la página recarga UNA vez. Ver app-6-extra.js.
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
    // La RECARGA la coordina la PÁGINA (controllerchange en app-6) cuando NO hay timer vivo,
    // en vez del navigate() a la fuerza de v324 que podía cortar un entrenamiento en curso.
  );
});

// ══════ v576 · NO SE GUARDA EN EL TELÉFONO LO QUE NO SE COMPROBÓ ══════
// Hallazgo de la auditoría «app instalada» (5-sep). Había TRES sitios que hacían `cache.put`
// con lo que llegara de la red —navegación, JS/CSS y el CDN— sin mirar si la respuesta estaba
// bien. Un 404 o un 500 de GitHub Pages se guardaba y se servía después, **incluso sin red**,
// que es cuando más se necesita que lo guardado sea bueno. Encaja con los 3
// `Uncaught SyntaxError: Unexpected end of input` registrados en producción (v470, v479, v507):
// la firma de un archivo que llegó cortado.
// 💎 El patrón correcto YA ESTABA en este archivo, en la rama de iconos/manifest (`r.ok`).
// Los otros tres no lo usaban. Aquí se unifica en un solo sitio para que no vuelva a haber
// una rama que se olvida.
function _guardable(res){
  if(!res) return false;
  // 🔒 OPACA se acepta a propósito: la hoja de las fuentes de Google llega en modo no-cors
  //    (status 0, `ok` falso) y NO se puede inspeccionar; exigirle `ok` dejaría la app sin su
  //    tipografía offline. (Hasta v676 también el supabase-js del CDN llegaba así — ya vive en la app.)
  if(res.type === 'opaque') return true;
  if(!res.ok) return false;              // 404, 500 y todo lo que no sea 2xx
  // 🔴 206 = respuesta PARCIAL. `Response.ok` es true para 200-299, o sea que un trozo de
  //    archivo pasa el filtro obvio. Guardarlo sirve un archivo CORTADO en la siguiente carga.
  if(res.status === 206) return false;
  return true;
}
function _guardar(req, res){
  if(!_guardable(res)) return;
  const cl = res.clone();
  // El `.catch` no estaba: un `put` rechazado (respuesta no cacheable) quedaba como promesa sin
  // atender, o sea ruido en el registro de errores por algo que no es un fallo de la app.
  // v833 · devuelve la promesa: la instalación (`_alShell`) espera a que quede guardado; las demás ramas no esperan.
  return caches.open(CACHE_NAME).then(ca => ca.put(req, cl)).catch(() => {});
}

// v687 · JS de la app y styles.css: la copia guardada de ESA MISMA versión, sin esperar a la red.
// 🔴 Medido el 29-sep (`_verify-red-colgada`): con una WiFi «conectada pero sin internet» los pedidos
//    salen y nadie contesta. La navegación tiene su tope de 3 s y servía el index.html guardado…
//    y después cada .js/.css se quedaba esperando a la red SIN LÍMITE. styles.css bloquea el
//    pintado, así que la app NO ABRÍA NUNCA: pantalla en blanco, sin cuadro que pintar y sin el
//    aviso de «No pudimos cargar AVI» (ese script va después de la hoja y tampoco corría). Sin red
//    de verdad abría en 0,3 s; con la red colgada, jamás. Un tope por archivo tampoco servía: los
//    once se piden de a uno, y 1,5 s × 11 son 19 s de pantalla en blanco (medido).
// Por qué ya no hace falta preguntarle a la red: estos archivos van VERSIONADOS (`?v=` en
//    index.html, y el hook no deja desplegar sin subir la versión), así que la copia de ESA versión
//    ES lo que traería la red. La razón vieja del network-first (v230, «agrandé el texto y sigue
//    igual») era de cuando se pedían SIN versión y la copia vieja se quedaba pegada: eso ya no
//    puede pasar, porque una versión nueva es una dirección nueva que no está guardada.
// Si no está la exacta (versión nueva), se pide a la red. Solo si la red FALLA de verdad se acepta
//    cualquier copia del archivo antes que una pantalla rota, como hasta ahora.
// cache:'no-cache' → sin él, el pedido a la red podía devolver la copia del caché HTTP
//    (max-age=600 de Pages) hasta 10 min tras un deploy. Con ETag el 304 es barato.
// ══════ v833 · ACTUALIZACIONES LIVIANAS: un archivo que no cambió no se vuelve a bajar ══════
// Cada versión nueva cambia la dirección de TODOS los archivos (`?v=NNN`) aunque haya cambiado uno o dos, y la primera
// vez que el teléfono abría tras cada versión los bajaba todos otra vez (~470 KB comprimidos en 4G).
// Medido el 21-dic contra app.avientrena.com: el servidor marca cada archivo con su huella (ETag = md5 del contenido),
// la MISMA para cualquier `?v=`, y si se la mandamos (If-None-Match) contesta «304, no cambió» con 0 bytes; con otro
// archivo contesta 200. Así que antes de bajar la versión nueva se busca la copia guardada de una versión ANTERIOR del
// mismo archivo y se pregunta con su huella:
//   · 304 → esa copia ES byte a byte el archivo nuevo: se usa (con la dirección nueva);
//   · cualquier otra respuesta → es la del servidor, como siempre;
//   · sin copia anterior, o copia sin huella → se pide entero, como antes.
// 🔒 Una copia de OTRA versión jamás se sirve con la red funcionando si el servidor no dijo 304: mezclar versiones con
//    el index.html de otra rompe la app (el CONTROL de v687 sigue en pie, ahora con el servidor como juez).
// Sin `async/await` a propósito: la suite prueba estas funciones con promesas que se cumplen al instante.
function _traerVersion(req){
  const url = typeof req === 'string' ? req : req.url;
  const entero = () => fetch(req, {cache:'no-cache'});
  return caches.match(url, {ignoreSearch:true}).then(vieja => {
    const huella = vieja && vieja.headers && vieja.headers.get('etag');
    if(!huella) return entero();
    // no-store: con una huella puesta a mano el navegador devuelve el 304 tal cual (no lo «arregla» con su caché HTTP).
    return fetch(url, {cache:'no-store', headers:{'If-None-Match': huella}}).then(r => {
      if(r.status !== 304) return r;
      return vieja.blob().then(b => new Response(b, {status:200, statusText:'OK', headers:vieja.headers}));
    }, entero);
  }, entero);
}
function _versionExacta(req){
  return caches.match(req).then(c => c || _traerVersion(req)
    .then(r => { _guardar(req, r); return r; })
    .catch(() => caches.match(req, {ignoreSearch:true})));
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if(url.hostname.includes('supabase.co')){
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request))); return;
  }
  // Las fuentes de Google: cache-first. (v677: supabase-js ya no viene de un CDN — vive en la
  // app y lo cubre la rama de assets del mismo origen, cache-first, precacheado en SHELL.)
  if(url.hostname.includes('googleapis.com') || url.hostname.includes('gstatic.com')){
    e.respondWith(caches.match(e.request).then(c => {
      if(c) return c;
      return fetch(e.request).then(r => { _guardar(e.request, r); return r; });
    })); return;
  }
  if(e.request.mode === 'navigate'){
    // Network-first con timeout de 3s: en red lenta (gym) sirve la versión cacheada en vez
    // de dejar pantalla en blanco esperando. Respaldo final al index.html del shell.
    e.respondWith((async () => {
      try {
        // cache:'no-cache' → revalida contra el servidor (ETag/304) en vez de aceptar la
        // copia del caché HTTP (GitHub Pages manda max-age=600 → hasta 10 min de desfase
        // tras cada deploy, Camilo 2026-07-05). Se usa la URL porque construir un fetch
        // con init sobre un request en modo 'navigate' lanza error en Chrome.
        const net = await Promise.race([
          fetch(e.request.url, {cache:'no-cache'}),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000))
        ]);
        // v658 · Si el servidor MUDÓ la app a otro origen (la mudanza a app.avientrena.com: Pages
        // redirige el origen viejo), se REDIRIGE la navegación. Devolver la respuesta ya seguida
        // es inválido para una navegación: medido, el teléfono mostraba una PANTALLA DE ERROR
        // (`_verify-mudanza-instalada`). Tampoco se guarda en caché: es de otro origen.
        if (net.redirected && new URL(net.url).origin !== self.location.origin) return Response.redirect(net.url, 302);
        _guardar(e.request, net);
        return net;
      } catch (_e) {
        return (await caches.match(e.request)) || (await caches.match(BASE + 'index.html')) || fetch(e.request);
      }
    })()); return;
  }
  // JS de la app + styles.css: network-first (con respaldo en caché para offline). Es lógica/
  // estilo crítico que DEBE ir sincronizado con index.html; cache-first los dejaba DESFASADOS
  // tras un update (styles.css se quedaba pegado en la versión vieja → "agrandé el texto y
  // sigue igual" de Camilo 2026-06-29). Network-first evita ese desfase y refresca al recargar.
  if(url.origin === self.location.origin && (/\/(app-\d-[\w-]+|avi-core|muscle-map|exercise-muscles)\.js$/.test(url.pathname) || /\/styles\.css$/.test(url.pathname))){
    // Solo lo que trae versión: un pedido SIN `?v=` sigue yendo primero a la red, porque ahí la
    // copia guardada SÍ puede ser vieja (es exactamente el caso de v230).
    if(url.searchParams.has('v')){ e.respondWith(_versionExacta(e.request)); return; }
    e.respondWith(fetch(e.request, {cache:'no-cache'}).then(r => { _guardar(e.request, r); return r; })
      .catch(() => caches.match(e.request)));
    return;
  }
  // Videos de ejercicio (.mp4): network primero para que las peticiones por rango
  // (range requests, necesarias en iOS Safari) funcionen; respaldo en caché si no hay red.
  if(url.origin === self.location.origin && url.pathname.endsWith('.mp4')){
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
    return;
  }
  // Assets del mismo origen (icons, manifest): cache-first y se
  // guardan tras el primer fetch para que funcionen offline.
  e.respondWith(caches.match(e.request).then(c => c || fetch(e.request).then(r => {
    if(url.origin === self.location.origin) _guardar(e.request, r);
    return r;
  })));
});

self.addEventListener('push', e => {
  if(!e.data) return;
  let d = {}; try { d = e.data.json(); } catch { d = {title: 'AVI', body: e.data.text()}; }
  const isMsg = d.type === 'message' || d.type === 'pedido';   // v756 · un pedido de la tienda suena y vibra como un mensaje
  e.waitUntil(self.registration.showNotification(d.title || 'AVI', {
    body: d.body || '',
    icon: BASE + 'icons/icon-192.png',
    // 🔴 El BADGE es el iconito de la barra de estado, y Android lo dibuja recortando el
    // CANAL ALFA: pinta la silueta, no la imagen. Aqui iba `icon-192.png`, que es un cuadrado
    // 100% OPACO (medido: 0 pixeles transparentes de 36.864), asi que la silueta era el cuadrado
    // entero — una mancha solida, la marca mas generica posible. `badge-96.png` lleva la marca
    // de AVI con fondo TRANSPARENTE de verdad (7.749 pixeles transparentes de 9.216).
    badge: BASE + 'icons/badge-96.png',
    vibrate: isMsg ? [200,100,200,100,200] : [200,100,200],
    tag: d.tag || (isMsg ? 'avi-chat-' + (d.chatId || 'x') : 'avi-notif'),
    renotify: true,
    requireInteraction: isMsg,
    data: {type: d.type, chatId: d.chatId}
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const data = e.notification.data || {};
  e.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(cls => {
    if(cls.length){
      cls[0].postMessage({type: 'notif-click', chatId: data.chatId, notifType: data.type});
      return cls[0].focus();
    }
    const base = self.registration.scope;
    const url = data.chatId ? base + '?avi-chat=' + data.chatId : (data.type === 'pedido' ? base + '?avi-pedidos=1' : base);
    if(clients.openWindow) return clients.openWindow(url);
  }));
});
