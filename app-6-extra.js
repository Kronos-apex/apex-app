// ══════════════════════ PWA BOOTSTRAP ══════════════════════

// El ícono de la PWA viene de archivos PNG de marca (icons/icon-192.png y icon-512.png,
// el ala esmeralda de AVI): el manifest los usa en Android y el apple-touch-icon en iOS.
// (Se eliminó pwaGenIcon, que dibujaba en canvas el logo viejo AVI — la "A" con barra.)

// Pinta la versión REAL que está corriendo este dispositivo, en las dos superficies donde
// alguien la va a buscar: la barra del coach y el final del perfil del asesorado. El número
// sale del `?v=` con el que el navegador pidió los scripts (`appBuildLabel`, avi-core), así que
// no hay nada que acordarse de actualizar en un deploy — que es justo cómo el rótulo anterior
// se quedó dos meses diciendo «v2.0 · Jun 2026».
function renderBuildLabel(){
  const urls=[].slice.call(document.querySelectorAll('script[src],link[href]'))
    .map(function(n){return n.getAttribute('src')||n.getAttribute('href');});
  const txt=(typeof appBuildLabel==='function')?appBuildLabel(urls):'AVI';
  ['sb-build','cn-build'].forEach(function(id){
    const el=document.getElementById(id);
    if(el)el.textContent=txt;
  });
}

function initPWA(){
  renderBuildLabel();
  // Ícono para Apple Touch Icon (iOS "Añadir a inicio") = MISMO logo AVI que usa
  // el manifest en Android. Antes se generaba en canvas con el logo viejo AVI (la
  // "A" con barra) → en iPhone salía el ícono antiguo. Ahora apunta al PNG de marca.
  const appleLink=document.getElementById('pwa-icon-apple');
  if(appleLink)appleLink.href='icons/icon-192.png?v=avi3';   // v776 · avi3 = logo «Subida» (el ?v obliga a iOS a pedir el nuevo)

  // Manifest: ya apunta a manifest.json (relativo, v657) estático (no se sobreescribe)

  // ¿Es un momento SEGURO para recargar y aplicar una versión nueva? Diferir si recargar
  // perdería trabajo o borraría un momento importante: timer de entreno vivo, modal/overlay
  // abierto (coach editando rutina), el usuario escribiendo, la PANTALLA DE CIERRE del entreno
  // (recargar ahí mata los logros + confeti + el propio nudge de activar push → auto-sabotaje;
  // cazado por Julián/Lucas 2026-07-12) o el TOUR de novedades abierto. Las series marcadas
  // viven en localStorage y sobreviven; un modal a medio llenar o una celebración, no. Helper
  // PURO (no depende del SW) → siempre definido y testeable (v325, ampliado v327).
  window._aviUpdateBusy=()=>{
    const ae=document.activeElement;
    const wf=document.getElementById('workout-finish');
    const tour=document.getElementById('news-tour');
    return !!((typeof _gmLiveTimer==='function' && _gmLiveTimer())
      // 🔴 v538: un REORDEN sin confirmar también es «estar ocupado». Antes no se miraba, así que
      // entre serie y serie —sin timer y sin foco en un campo— la actualización recargaba encima
      // del entreno. Con la persistencia del reorden ya no CORROMPE nada, pero sacar a alguien de
      // su sesión a mitad sigue siendo sacarlo. Es la misma noción de «ocupado» que ya usa el poll
      // del plan del coach (`app-1-infra.js`), que sí la miraba desde siempre.
      || (typeof CUR!=='undefined' && (CUR.todayWorking || CUR.todayDirty || CUR.todayOverride))
      || (ae && (ae.tagName==='INPUT' || ae.tagName==='TEXTAREA'))
      || document.querySelector('.mdbg.on')
      || (typeof AVINAV!=='undefined' && AVINAV.layers>0)
      || (wf && wf.classList.contains('on'))
      || (tour && !tour.classList.contains('hidden')));
  };

  const isSecure=location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1';
  if('serviceWorker' in navigator && isSecure){
    navigator.serviceWorker.register('sw.js',{scope:'./'})   // v657 · relativo: vale en /apex-app/ y en la raíz del dominio propio
      .then(reg=>{
        log('AVI SW ✅');
        window._swReg=reg;
        // v658 · Llegó por la mudanza (app-1 `_aviLlegada`): se le dice por qué cambió la dirección
        // y qué hacer. La sesión ya viajó, así que no se le pide la contraseña.
        if(window._aviLlegoMudanza&&typeof toast==='function')
          setTimeout(()=>toast('🏠 AVI estrenó dirección: app.avientrena.com. Instálala de nuevo para tenerla en tu pantalla.',8000),2500);
        // ── AUTO-ACTUALIZACIÓN SEGURA (v325) ─────────────────────────────────
        // La PÁGINA decide CUÁNDO aplicar una versión nueva, nunca el SW a la fuerza
        // (v324 recargaba TODAS las pestañas al activar → podía cortar un entreno). Reglas:
        // (1) nunca aplicar con un timer de entreno vivo (_gmLiveTimer) ni mientras el usuario
        //     escribe en un campo (las series marcadas YA viven en localStorage → un reload en
        //     reposo no pierde nada; un timer corriendo, sí);
        // (2) detección RÁPIDA: reg.update() al volver a la app y cada 20 min (no esperar 24h);
        // (3) recargar UNA sola vez, y SOLO cuando nosotros pedimos el update (no en la 1ª visita).
        const _applyUpdate=()=>{ if(reg.waiting){ window._aviWantReload=true; reg.waiting.postMessage({type:'SKIP_WAITING'}); } };
        const _tryApplyUpdate=()=>{
          if(!reg.waiting) return;                                   // no hay versión esperando
          if(window._aviUpdateBusy()){ window._aviUpdatePending=true; return; }
          window._aviUpdatePending=false; _applyUpdate();
        };
        window._aviTryApplyUpdate=_tryApplyUpdate;
        if(reg.waiting) _tryApplyUpdate();                           // update ya esperando al cargar
        reg.addEventListener('updatefound',()=>{
          const nw=reg.installing; if(!nw)return;
          nw.addEventListener('statechange',()=>{
            if(nw.state==='installed' && navigator.serviceWorker.controller) _tryApplyUpdate();
          });
        });
        // Recargar cuando el SW nuevo toma control — SOLO si el update lo pedimos nosotros
        // (evita el reload espurio de la 1ª visita, cuando clients.claim dispara controllerchange).
        navigator.serviceWorker.addEventListener('controllerchange',()=>{
          if(!window._aviWantReload || window._aviReloading) return;
          window._aviReloading=true; location.reload();
        });
        // v694 · `update()` es una PROMESA: el try no atrapa su rechazo, y con mala señal cada vuelta a la app
        // dejaba un «Failed to update a ServiceWorker» en app_errors (11 de 41 filas del mes, R17 A1). Se reintenta
        // solo a los 20 min o al volver: el fallo de red no es un error de la app.
        const _checkUpdate=()=>{ try{ const p=reg.update(); if(p&&typeof p.catch==='function')p.catch(()=>{}); }catch(_e){} };
        document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ _checkUpdate(); _tryApplyUpdate(); } });
        window.addEventListener('focus',_tryApplyUpdate);
        setInterval(_checkUpdate, 20*60*1000);                      // buscar versión nueva cada 20 min
        setInterval(()=>{ if(window._aviUpdatePending) _tryApplyUpdate(); }, 20*1000); // aplicar el diferido al terminar el timer
        // Limpiar registraciones viejas (blob URL SWs con scope /)
        navigator.serviceWorker.getRegistrations().then(regs=>{
          regs.forEach(r=>{if(r.scope!==reg.scope)r.unregister();});
        });
      })
      .catch(e=>warn('AVI SW error:',e));
  }

  // Banner e instrucciones de instalación PWA.
  // El evento beforeinstallprompt lo captura un script en el <head> ANTES de que
  // cargue este JS (que espera a la nube), y lo deja en window.__aviBIP. Aquí lo
  // recogemos para que el botón pueda instalar de un toque sin perder el evento.
  let deferredPrompt=window.__aviBIP||null;
  const isStandalone=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
  const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)&&!window.MSStream;
  // v781 · instalarla desde el navegador NO convierte esa pestaña en «instalada» (isStandalone sigue en false): sin
  // recordarlo, la fila de Ajustes seguía ofreciendo instalar y al tocarla mandaba a buscar el menú. Se guarda en ESTE
  // teléfono al instalarse y se olvida si el navegador vuelve a ofrecer instalar (solo pasa si la desinstalaron).
  let instalada=false; try{ instalada=localStorage.getItem('ax_pwa_installed')==='1'; }catch(e){}
  const _olvidarInstalada=()=>{ instalada=false; try{ localStorage.removeItem('ax_pwa_installed'); }catch(e){} };
  if(deferredPrompt) _olvidarInstalada();

  // v781 · LA PÍLDORA FLOTANTE «INSTALAR APP» SE FUE (auditoría UX 6-dic, hallazgo 13; el dueño lo aprobó dibujado el
  // 9-dic). Tapaba textos y botones en Perfil, el Inicio del coach y la ficha, y llevaba un guardián que la apartaba
  // de los controles (pillStealsTap). Ahora se pide UNA vez, en el cierre de un entreno (renderWfInstall, app-4), y
  // queda la fila «Instalar AVI en tu celular» en Ajustes para quien dijo «Ahora no». La entrada conserva su recuadro.
  // Cuando el navegador ya permite instalar de un toque: la pista de la entrada pasa a la directa
  const reflectInstallable=()=>{
    if(isStandalone) return;
    const generic=document.getElementById('install-hint-generic');
    const android=document.getElementById('install-hint-android');
    if(generic)generic.style.display='none';
    if(android)android.style.display='block';
  };

  // Si ya está instalada (standalone) ocultar todo; si no, instrucciones de la entrada
  if(isStandalone){
    ['install-hint','ios-install-banner'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none';});
  } else {
    // Instrucciones en login adaptadas al dispositivo
    const hint=document.getElementById('install-hint');
    if(hint){
      hint.style.display='block';
      if(isIOS){
        document.getElementById('install-hint-ios').style.display='block';
        document.getElementById('install-hint-generic').style.display='none';
      } else {
        document.getElementById('install-hint-generic').style.display='block';
      }
    }
    // Si el evento ya se capturó en el <head>, reflejar "instalable" de una vez
    if(deferredPrompt) reflectInstallable();
  }

  // v781 · ¿Se puede ofrecer instalar? Nunca instalada ya ni dentro del navegador de una red social (ahí no existe
  // «Instalar», v738). `estricto` (el cierre del entreno, que se pide UNA vez): además, que el navegador lo permita
  // de un toque o que sea iPhone (guía de pasos); si no, el único intento se gastaría en un aviso de «busca el menú».
  // Sin `estricto` (la fila de Ajustes, que la persona busca a propósito) basta con no estar instalada.
  window._aviCanInstall=(estricto)=>{
    if(isStandalone||instalada) return false;
    if(typeof aviNavegadorInterno==='function'&&aviNavegadorInterno(navigator.userAgent)) return false;
    return estricto?(!!deferredPrompt||isIOS):true;
  };

  // Hook llamado por el script del <head> si el evento llega DESPUÉS de este init
  window._aviOnBIP=e=>{
    if(isStandalone) return;
    deferredPrompt=e;
    _olvidarInstalada();
    reflectInstallable();
  };

  window._aviOnInstalled=()=>{
    deferredPrompt=null;
    instalada=true; try{ localStorage.setItem('ax_pwa_installed','1'); }catch(e){}
    ['install-hint','ios-install-banner'].forEach(id=>{const el=document.getElementById(id);if(el)el.style.display='none';});
    // v781: el ofrecimiento del cierre y la fila de Ajustes desaparecen con la instalación
    const w=document.getElementById('wf-install'); if(w) w.innerHTML='';
    const aj=document.getElementById('ajustes-room'); if(aj&&aj.classList.contains('on')&&typeof renderAjustes==='function') renderAjustes();
    if(typeof toast==='function') toast('✅ ¡App instalada! Ábrela desde tu pantalla de inicio.');
  };

  window._aviInstall=async()=>{
    // iPhone/Safari: Apple no permite instalar por botón → abrir la guía visual de pasos
    if(isIOS){
      const b=document.getElementById('ios-install-banner');
      if(b) b.style.display='block';
      else toast('Toca Compartir ↑ → "Añadir a pantalla de inicio"');
      return;
    }
    // Android/Chrome: si el navegador ya dio el permiso, instalación nativa de un toque
    if(!deferredPrompt){
      toast('Abre el menú del navegador (⋮) y toca "Instalar aplicación"');
      return;
    }
    deferredPrompt.prompt();
    const{outcome}=await deferredPrompt.userChoice;
    if(outcome==='accepted') toast('🚀 Instalando...');
    deferredPrompt=null;
  };

  window.dismissIOSBanner=function dismissIOSBanner(){
    const b=document.getElementById('ios-install-banner');
    if(b)b.style.display='none';
  };
}

// ══════════════════════════════════════════
// MODO GUIADO — ejercicio a ejercicio
// ══════════════════════════════════════════
const GM = {
  routine: null,
  exercises: [],
  steps: [],
  currentStep: 0,
  restTimer: null,
  restTotal: 60,
  hiit: null,
  abiertos: [],     // v786 · los ejercicios que la persona abrió tocando su línea
  abiertosDe: null, // v786 · el bloque en curso cuando se abrieron (al cambiar, se cierran)
};

// ══════════ GUIADO EMBEBIDO como pantalla de "Hoy" (unificación F2 sub-2) ══════════
// "Hoy" ES el guiado embebido en #cn-today-body (única vista desde F5a 2026-07-06).
// Reubica el MISMO #guided-mode (reusa topbar/body/footer/rest-overlay ya probados) dentro del
// tab y le quita position:fixed vía la clase gm-embedded. No hay ✕, no bloquea el scroll del
// body, no muestra tarjeta de inicio. (El viejo camino del OVERLAY — `openGuidedMode` — murió
// con la clásica en avi-v291 y se borró en la auditoría 2026-07-13: era código muerto, sin
// callers, junto con su rama de cierre en _aviCloseTopOverlay.)
let _gmHomeParent=null, _gmHomeNext=null;
function _gmCaptureHome(){
  const g=document.getElementById('guided-mode'); if(!g||_gmHomeParent!==null) return;
  _gmHomeParent=g.parentNode; _gmHomeNext=g.nextSibling;
}
// Devuelve #guided-mode a su sitio original (overlay) y oculto. Debe correr ANTES de que
// renderClientToday haga con.innerHTML='' (si no, borraría el nodo compartido del DOM).
// SOLO actúa si está EMBEBIDO: si es un overlay abierto (flag OFF, guiado clásico encima de
// "Hoy") NO se toca — hacerlo lo ocultaría a media sesión (bug S6/S7/S8: pickMood/todayMoveEx
// disparan renderClientToday con el overlay abierto).
function gmRestoreOverlayHome(){
  const g=document.getElementById('guided-mode'); if(!g) return;
  if(!g.classList.contains('gm-embedded')) return;
  g.classList.remove('gm-embedded');
  g.classList.add('hidden');
  if(_gmHomeParent && g.parentNode!==_gmHomeParent){ _gmHomeParent.insertBefore(g,_gmHomeNext); }
}
function openGuidedEmbedded(routine){
  if(!routine || !(routine.exercises||[]).length) return false;
  const g=document.getElementById('guided-mode');
  const con=document.getElementById('cn-today-body');
  if(!g||!con) return false;
  _gmCaptureHome();
  if(typeof prepareTodaySession==='function') prepareTodaySession(routine);
  // Sin timers heredados de una sesión previa
  if(GM.restTimer){ clearInterval(GM.restTimer); GM.restTimer=null; }
  if(GM.holding) _gmEndHoldUI();
  if(GM.hiit){ clearInterval(GM.hiit); GM.hiit=null; }
  relWake();   // fuera del `if`: el candado también lo piden el descanso, el hold y el cardio
  const ov=document.getElementById('gm-rest-overlay'); if(ov) ov.classList.add('hidden');
  g.classList.add('gm-embedded');
  g.classList.remove('hidden');
  if(g.parentNode!==con) con.appendChild(g); // mueve el nodo (con su rest-overlay hijo) al tab
  document.body.style.overflow=''; // embebido NO bloquea el scroll de la app
  gmRebuild();
  _gmDeferScrollToCurrent(120);
  return true;
}
function _gmIsEmbedded(){ const g=document.getElementById('guided-mode'); return !!(g&&g.classList.contains('gm-embedded')); }
// ¿Hay un timer del guiado corriendo (descanso, HIIT o isométrico)? Lo usa renderClientToday
// para que el poll en vivo NO corte una serie en curso (F2 sub-3).
function _gmLiveTimer(){ return !!(GM.restTimer||GM.hiit||GM.holding); }

// Reconstruye el estado del guiado desde CUR.activeRoutine (tras ánimo, reorden o
// sustitución). Las claves de sesión ya viajaron con el ejercicio
// (_swapSessionKeys/_clearSessionKeys de la clásica), así que el paso actual se recalcula
// solo con el bucle de series hechas. Cancela cualquier timer vivo ANTES de repintar: al
// reordenar/sustituir, GM.steps cambia de índices y un descanso/hold/HIIT en curso quedaría
// apuntando a un paso movido (el HIIT es el caso real: corre dentro de la tarjeta, con los
// botones ↑↓ a la vista; los overlays de descanso/hold tapan la pantalla y no dejan reordenar
// debajo). En la apertura embebida (openGuidedEmbedded) no hay timers vivos → no-op segura.
// Para los relojes del guiado (descanso, isométrico, HIIT) sin repintar nada.
function _gmStopTimers(){
  if(GM.restTimer){ clearInterval(GM.restTimer); GM.restTimer = null; }
  if(GM.holding) _gmEndHoldUI();
  if(GM.hiit){ clearInterval(GM.hiit); GM.hiit = null; }
  relWake();
  const _ov = document.getElementById('gm-rest-overlay'); if(_ov) _ov.classList.add('hidden');
  _gmRemoveRestMini();
}
// 🔴 v806/v809 · UN CAMBIO AL PLAN DE HOY CON UN RELOJ VIVO: PRIMERO SE RESUELVE EL RELOJ, DESPUÉS SE REPINTA.
// `renderClientToday` se abstiene con un timer vivo (F2 sub-3) y es el ÚNICO que re-deriva la rutina
// activa desde la copia de trabajo y le aplica el ánimo. Hasta v805 mover, cambiar un ejercicio o cambiar
// el ánimo durante el descanso hacía al revés: cambiaba el dato, `renderClientToday` no repintaba y
// `gmRebuild` pintaba `CUR.activeRoutine` VIEJA. Reporte del PO (17-dic): «al subir o bajar un ejercicio
// el primer intento nunca funciona». Medido: el 1.er toque guardaba el cambio sin mostrarlo, cortaba el
// descanso y la serie hecha aparecía en el otro ejercicio; el 2.º lo deshacía; el 3.º se veía.
// v806 paraba los relojes en silencio, y eso mataba un cardio de 20 min o un HIIT sin avisar (auditoría R25, H5).
// v809 (decisión del dueño, D1): el DESCANSO se para sin preguntar; un CARDIO o un HIIT corriendo PREGUNTAN antes
// de cortarse (hoja `#m-cortar`). `accion` es lo que cambia el plan; solo corre cuando ya no hay reloj vivo.
function gmAntesDeCambiar(accion){
  if(typeof accion!=='function') return;
  if(!(_gmIsEmbedded()&&_gmLiveTimer())){ accion(); return; }
  const cardio=!!(GM.holding&&GM.holding.cardio), hiit=!!GM.hiit;
  const m=document.getElementById('m-cortar');
  if((!cardio&&!hiit)||!m){ _gmStopTimers(); accion(); return; }   // descanso (o plancha): se para sin preguntar
  GM.cortarAccion=accion;
  const set=(id,t)=>{ const e=document.getElementById(id); if(e) e.textContent=t; };
  set('co-t',cardio?'Tu cardio sigue corriendo':'Tu HIIT sigue corriendo');
  if(cardio){
    const left=GM.restPaused?(GM.restFrozen||0):Math.max(0,Math.round(((GM.restEndAt||Date.now())-Date.now())/1000));
    set('co-s','Quedan '+(left>=60?_gmFmtSec(left):left+' s')+'. Si cambias ahora, se detiene y esa serie no queda marcada.');
  } else {
    const r=GM.hiitRun;
    set('co-s',(r?'Vas en la ronda '+Math.min(r.round+1,r.rounds)+' de '+r.rounds+'. ':'')+'Si cambias ahora, se detiene y las rondas que faltan no quedan marcadas.');
  }
  set('co-seguir',cardio?'Seguir con el cardio':'Seguir con el HIIT');
  om('m-cortar');
}
function gmCortarSeguir(){ GM.cortarAccion=null; cm('m-cortar'); }
function gmCortarIgual(){
  const a=GM.cortarAccion; GM.cortarAccion=null; cm('m-cortar');
  _gmStopTimers();
  if(typeof a==='function') a();
}
function gmRebuild(){
  const routine = CUR.activeRoutine; if(!routine) return;
  _gmStopTimers();
  GM.routine = routine;
  GM.exercises = routine.exercises;
  // Orden de pasos respetando biseries (intercala A1,B1,A2,B2…). Sin biseries
  // queda idéntico al orden serie-por-serie de siempre.
  GM.steps = guidedStepOrder(GM.exercises).map(({ei, si}) => {
    const ex = GM.exercises[ei];
    return { ei, si, ex, sets: parseInt(ex.sets)||3 };
  });
  GM.currentStep = 0;
  for(let i = 0; i < GM.steps.length; i++){
    if(!isDone(routine.id, GM.steps[i].ei, GM.steps[i].si)){ GM.currentStep = i; break; }
    if(i === GM.steps.length - 1) GM.currentStep = GM.steps.length;
  }
  gmRender();
}

// ── Reordenar / sustituir desde el guiado (plan unificación P3) ──
// Reusa todayMoveEx/todaySubstitute de la clásica (copia de trabajo del día + claves de
// sesión que siguen al ejercicio + re-render clásico debajo) y reconstruye el guiado encima.
// La sustitución abre #m-picker (z-index 1000 > 700 del guiado); al elegir, _applySubstitute
// detecta el guiado abierto y llama gmRebuild.
// 🔴 v572 — UN toque, UN repintado, y la lista NO se mueve. Antes cada ↑/↓ costaba DOS
// repintados completos (`todayMoveEx` → `renderClientToday` ya re-embebe el guiado y eso ya
// llama a `gmRebuild`; el `gmRebuild` de aquí lo pintaba TODO otra vez) y, lo peor, el
// re-embebido programa un `gmScrollToCurrent` diferido a 120 ms con scroll SUAVE: la pantalla
// se iba sola al ejercicio activo un rato DESPUÉS del toque — medido en
// `_repro-saltos-entreno.mjs`: **1.062 px de salto tardío** («dan saltos raros o se demora en
// ejecutar la acción», reporte del PO 4-sep-2026).
// Ahora: un solo repintado, el scroll diferido cancelado, y el par que se intercambia queda
// anclado en el mismo punto de la pantalla.
function gmMoveEx(ei,dir){
  // 🔒 v806/v809 · Con un reloj VIVO (descanso/HIIT/cardio, `_gmLiveTimer()`) `renderClientToday` se abstiene a
  // propósito (F2 sub-3). La compuerta resuelve el reloj ANTES de mover (los índices cambian): el descanso se para,
  // un cardio o un HIIT preguntan. Así el render de «Hoy» re-deriva la rutina desde la copia de trabajo y re-embebe
  // el guiado: UN solo repintado, con el orden nuevo. Repintar con `gmRebuild` mostraba la rutina VIEJA (ver arriba).
  gmAntesDeCambiar(function(){
    GM.abiertos=[]; // v786 · los índices cambian: lo abierto a mano ya no apunta al mismo ejercicio
    _gmKeepAnchor('gm-ex-'+Math.min(ei,ei+dir),function(){
      if(typeof todayMoveEx==='function') todayMoveEx(ei,dir); // vive en app-4 (regla de módulos)
    });
  });
}

// ══════════ REPORTE DE DOLOR (pedido Camilo 2026-07-07) ══════════
// v314 (estudio, mejora 5): micro-celebración al marcar — pop corto en el check (v818: 200 ms; antes 450).
// Solo presentación; respeta prefers-reduced-motion vía CSS. El inline 'none' al terminar impide que
// otra animación de .gm-check.checked arranque fresca al quitar la clase; se limpia al inicio del próximo pop.
function _gmPop(el){ if(!el)return; clearTimeout(el._popT); el.style.animation=''; el.classList.remove('gm-pop'); void el.offsetWidth; el.classList.add('gm-pop'); el._popT=setTimeout(()=>{try{el.style.animation='none';el.classList.remove('gm-pop');}catch(e){}},260); }
// F4 (v308): íconos de marca en el guiado — SOLO presentación (innerHTML). Los tokens de
// estado ✓/○/▶/⏸ que la lógica y el harness leen por textContent NO se tocan.
const _gmIco=(n,sz,fb)=>typeof aviIcon==='function'?aviIcon(n,sz):fb;
// El asesorado toca ⚠️ en la tarjeta del ejercicio: elige DÓNDE y QUÉ TANTO le duele.
// El reporte va a client.painCare (perfil → sync → el coach lo ve en su panel) y se
// le avisa al coach por el chat (que ya dispara push). Nivel 🔴 ("no puedo hacerlo")
// abre de una el selector de sustitución. La lógica pura (normalización, expiración
// 14 días, tips por zona) vive en avi-core (painCareAdd/painCareActive/painTipFor).
// 🔴 SIN SEMÁFORO (🟢🟡🟠🔴). Lo quitó Sofía y tiene razón: el color enseña cuál es «la respuesta
// mala» ANTES de leerla. Quien quiere entrenar hoy ve el rojo, entiende que ahí se le acaba la
// sesión, y marca amarillo. Eso no es un problema de tono — es el triaje clasificando mal por
// diseño nuestro. El color le sirve al COACH en su ficha, no a quien responde. Por lo mismo,
// jamás poner al lado de una opción lo que va a pasar si la marca.
// 🔴 «Lo siento, pero me muevo normal» → «Me molesta»: «lo siento» se lee como disculpa, y es la
// PRIMERA opción, la que decide entre N0/N1 y todo lo demás.
const PAIN_LIMITA_LBL=[
  ['normal','Me molesta, pero me muevo normal'],
  ['cambia','Me hace moverme distinto, o dejo de hacer cosas por ese dolor'],
  ['no_puedo','No puedo cargar peso, apoyarme o mover bien esa parte'],
  ['reposo','Me duele incluso quieto, sin moverme'],
];
// 🔴 La 1ª opción tenía TRES condiciones (cuándo + después de entrenar + simetría) y es la puerta
// del único nivel donde la app NO hace nada. A quien entrenó ayer y le duele UNA sola pierna no le
// quedaba dónde caer y marcaba esa igual. Partida en dos, que cuesta cero toques.
const PAIN_INICIO_LBL=[
  ['agujetas','Hoy o ayer, después de entrenar — y lo siento parejo en los dos lados'],
  ['unilateral','Hoy o ayer, después de entrenar — pero solo en un lado'],
  ['golpe_seco','De golpe, durante un ejercicio: un tirón, un pinchazo, sentí que algo sonó'],
  ['progresivo','De a poquitos, entrenando — no sabría decir qué día'],
  ['traumatismo','Después de un golpe, una caída o un accidente'],
  ['cronico','Llevo más de dos semanas así'],
];
let PAIN={ei:null,exId:null,exName:'',area:null,side:null,level:null,limita:null,inicio:null,flags:[],sinFlags:false};
function gmReportPain(ei){
  const ex=GM.exercises&&GM.exercises[ei]; if(!ex)return;
  PAIN={ei,exId:ex.id||null,exName:ex.name||'',area:null,side:null,level:null,limita:null,inicio:null,flags:[],sinFlags:false};
  const exEl=document.getElementById('pain-ex');
  if(exEl)exEl.innerHTML=`Con: <b>${esc(ex.name||'este ejercicio')}</b>. Cuéntanos y le avisamos a tu coach — sin pena, esto nos ayuda a cuidarte.`;
  const note=document.getElementById('pain-note'); if(note)note.value='';
  _painRenderChips();
  om('m-pain');
}
function _painRenderChips(){
  const ar=document.getElementById('pain-areas');
  if(ar)ar.innerHTML=PAIN_AREAS.map(a=>`<button type="button" class="pain-chip${PAIN.area===a?' on':''}" onclick="painPick('area','${escJs(a)}')">${esc(a)}</button>`).join('');
  // Los lados que APLICAN a la zona marcada: «centro» no significa nada en un hombro y «ambos» no
  // significa nada en la lumbar (Laura). Mientras no haya zona se muestran los cuatro.
  const sd=document.getElementById('pain-sides');
  const _lados=PAIN.area?painSidesFor(PAIN.area):PAIN_SIDES;
  if(sd)sd.innerHTML=_lados.map(s=>`<button type="button" class="pain-chip${PAIN.side===s?' on':''}" onclick="painPick('side','${escJs(s)}')">${esc(s.charAt(0).toUpperCase()+s.slice(1))}</button>`).join('');
  // P2 sustituye a la escala vieja: conducta observable, no «qué tanto duele».
  const lv=document.getElementById('pain-levels');
  if(lv)lv.innerHTML=PAIN_LIMITA_LBL.map(([v,t])=>`<button type="button" class="pain-chip${PAIN.limita===v?' on':''}" style="text-align:left" onclick="painPick('limita','${v}')">${esc(t)}</button>`).join('');
  const ini=document.getElementById('pain-inicio');
  if(ini)ini.innerHTML=PAIN_INICIO_LBL.map(([v,t])=>`<button type="button" class="pain-chip${PAIN.inicio===v?' on':''}" style="text-align:left" onclick="painPick('inicio','${v}')">${esc(t)}</button>`).join('');
  const fl=document.getElementById('pain-flags');
  if(fl)fl.innerHTML=PAIN_FLAGS.map(f=>`<button type="button" class="pain-chip${PAIN.flags.indexOf(f.id)>=0?' on':''}" style="text-align:left" onclick="painFlag('${f.id}')">${esc(f.txt)}</button>`).join('')+
    // «Nada de esto» es un acto POSITIVO, no un valor por defecto: si se pudiera dejar en blanco,
    // el silencio y el «no me pasa nada» serían indistinguibles.
    `<button type="button" class="pain-chip${PAIN.sinFlags?' on':''}" style="text-align:left;font-weight:800" onclick="painFlag('_none')">Nada de esto ✓</button>`;
}
// Reabre el cuestionario con lo que ya marcó, para que corrija en vez de re-teclear todo.
// 🔴 ANTES SOLO SE PODÍA LLAMAR SIN ARGUMENTO, Y ENTONCES DEPENDÍA DE `_painLastId`, QUE
// VIVE EN MEMORIA: al cerrar la app el id se perdía y la corrección quedaba inalcanzable para
// siempre — aunque `painCanCorrect` siguiera diciendo que sí (ese derecho no caduca). El PO se
// equivocó de chip el 14-sep y no tuvo dónde arreglarlo. Ahora el id VIAJA: la pantalla de
// resultado sigue llamando sin argumento (es el reporte que acaba de enviar) y el banner de
// cuidado — que sale en cada entreno mientras el dolor esté vigente — lo pasa explícito.
function painFixAnswers(entryId){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const id=entryId||_painLastId; if(!id)return;
  const p=(c.painCare||[]).find(x=>x&&x.id===id);
  if(!p||!painCanCorrect(c.painCare,id))return;
  cm('m-painres');
  PAIN={ei:PAIN.ei,exId:p.exId||null,exName:p.exName||'',area:p.area||null,side:p.side||null,
    level:null,limita:p.limita||null,inicio:p.inicio||null,
    flags:(p.flags||[]).slice(),sinFlags:!(p.flags||[]).length,fixId:id};
  const exEl=document.getElementById('pain-ex');
  if(exEl)exEl.innerHTML='Corrige lo que marcaste mal. <b>Esto se puede hacer una sola vez</b>, y tu coach va a ver las dos respuestas.';
  const nt=document.getElementById('pain-note'); if(nt)nt.value=p.note||'';
  _painRenderChips();
  om('m-pain');
}
// 🔒 Al cambiar de ZONA se cae el lado si ya no aplica. Sin esto, quien marca «hombro → ambos» y
// luego se corrige a «cuello» arrastra un «ambos» que la pantalla ya no muestra: `painSubmit` lo da
// por respondido (es truthy), deja pasar el reporte, y `painCareAdd` lo guarda como `side:null`.
// El lado se perdería EN SILENCIO — y es el dato con el que se prescribe lo unilateral (§5.4).
function painPick(field,val){
  PAIN[field]=val;
  if(field==='area'&&PAIN.side&&painSidesFor(val).indexOf(PAIN.side)<0)PAIN.side=null;
  _painRenderChips();
}
// Marcar una bandera y «Nada de esto» son excluyentes: no se puede decir las dos cosas.
function painFlag(id){
  if(id==='_none'){ PAIN.sinFlags=!PAIN.sinFlags; if(PAIN.sinFlags)PAIN.flags=[]; }
  else { const i=PAIN.flags.indexOf(id); if(i>=0)PAIN.flags.splice(i,1); else { PAIN.flags.push(id); PAIN.sinFlags=false; } }
  _painRenderChips();
}
function painSubmit(){
  // El LADO es obligatorio como el resto: «ninguna pregunta opcional» (§1.1 del dictamen). Un dato
  // opcional en esta app no existe — `feeling` se registra en el 12% de las sesiones.
  // 🔒 LAS CUATRO PREGUNTAS SON OBLIGATORIAS, ninguna con «saltar» (§1.1 del dictamen). Un dato
  // opcional en esta app no existe: `feeling` se registra en el 12% de las sesiones.
  // «Nada de esto» cuenta como respondida — marcarlo es un acto positivo, no un silencio.
  if(!PAIN.area||!PAIN.side||!PAIN.limita||!PAIN.inicio||!(PAIN.flags.length||PAIN.sinFlags)){
    toast('Respóndenos las cuatro: dónde, de qué lado, cuánto te limita y cuándo empezó 🙏'); return;
  }
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const note=(document.getElementById('pain-note')||{value:''}).value.trim();
  // El TRIAJE lo decide la función pura de avi-core, no esta pantalla.
  const tri=painTriage({area:PAIN.area,side:PAIN.side,limita:PAIN.limita,inicio:PAIN.inicio,flags:PAIN.flags,note});
  // Se conserva `level` 1-3 para todo lo que ya lo lee (banner, ficha del coach, correctivo):
  // N0/N1→1, N2→2, N3/N4→3. El nivel FINO va aparte, sin romper nada de lo anterior.
  const lvlCompat=tri.nivel<=1?1:tri.nivel===2?2:3;
  const datos={area:PAIN.area,side:PAIN.side,level:lvlCompat,exId:PAIN.exId,exName:PAIN.exName,note,
    triaje:tri.nivel,motivo:tri.motivo,flags:tri.flags,limita:PAIN.limita,inicio:PAIN.inicio};
  if(PAIN.fixId){
    // Corrección de un reporte ya enviado: NO crea uno nuevo (sería contar dos veces el mismo
    // dolor) y guarda lo que dijo la primera vez para que el coach compare.
    c.painCare=painCareCorrect(c.painCare,PAIN.fixId,datos);
    _painLastId=PAIN.fixId;
  }else{
    c.painCare=painCareAdd(c.painCare,datos);
    const _ult=(c.painCare||[])[c.painCare.length-1];
    _painLastId=_ult&&_ult.id;
  }
  svNow('ax_c',DB.clients);
  // Aviso al coach. Ahora lleva el NIVEL de triaje y las banderas TEXTUALES: es lo que decide si
  // él ajusta la rutina o levanta el teléfono (§6.2 del dictamen).
  const _lado=PAIN.side?` (${PAIN.side})`:'';
  const _fl=tri.flags.map(id=>(PAIN_FLAGS.find(f=>f.id===id)||{}).txt).filter(Boolean);
  const txt=`⚠️ Reporte de dolor (N${tri.nivel}${tri.urgente?' · URGENCIAS':''}): ${PAIN.area}${_lado} con ${PAIN.exName||'un ejercicio'}.`+
    `${_fl.length?' 🚩 '+_fl.join(' · '):''}${note?' Nota: '+note:''}`;
  // 🔴 SI EL QUE ENTRENA ES EL COACH, NO HAY A QUIÉN AVISAR: es él mismo. El mensaje se guardaba
  // en SU PROPIA fila y el panel del coach solo lee los hilos de las filas de CLIENTE, así que
  // desaparecía — es el bug que reportó el PO. Su reporte sale ahora en la tarjeta «Mi
  // entrenamiento» de su Inicio, que es donde él mira. El `painCare` se guarda igual arriba, que
  // es lo que de verdad filtra su plan.
  const _propio=(typeof COACH_SELF!=='undefined'&&COACH_SELF);
  try{
    if(!_propio){
      if(!DB.msgs[c.id])DB.msgs[c.id]=[];
      DB.msgs[c.id].push({from:'client',text:txt,date:new Date().toISOString()});
      svNow('ax_m',DB.msgs);
      pushToClient('_coach','⚠️ '+(c.name||'Asesorado').split(' ')[0]+' reportó dolor',txt.length>80?txt.slice(0,77)+'…':txt,{type:'message',chatId:c.id,tag:'avi-chat-coach'});
    }
  }catch(_e){}
  cm('m-pain');
  const ei=PAIN.ei;
  gmRender(); // repinta: banner de cuidado + chip en la tarjeta
  gmScrollTop();
  // 🔒 EL RESULTADO SE MUESTRA EN PANTALLA, no en un toast que se va. Con una bandera roja no se
  // puede confiar en que alcance a leer un aviso de 3 segundos.
  // `hasExclusions` se calcula DESPUÉS de guardar el reporte, porque es lo que decide si la app
  // de verdad tiene algo que quitarle por esta zona. Se le pregunta al motor, no a una lista aparte.
  let _hasExcl=true;
  try{ _hasExcl=(typeof limitationsFor==='function')?!!limitationsFor(c,Date.now()).hasExclusions:true; }catch(_e){}
  painShowResult(tri, _propio, {hasExclusions:_hasExcl, area:PAIN.area});
  // 🔒 LA APP NO ABRE UN SELECTOR DE ALTERNATIVAS EN NINGÚN NIVEL. Antes, con dolor 🔴 lo abría
  // sola — y encima filtraba por MÚSCULO, así que a quien decía «no puedo con esta sentadilla» le
  // ofrecía otras sentadillas. Proponer una alternativa automática es afirmar que esa alternativa
  // es segura para esa persona, y eso está prohibido (§7.6 del dictamen).
  // Quien quiera cambiar el ejercicio tiene su botón 🔄 en la tarjeta, y ese sí filtra la zona
  // desde v455. La diferencia es quién decide.
}
// Textos EXACTOS del §2.4 del dictamen de Laura. 🔒 No los reescribe nadie sin ella: los de
// urgencia y derivación pueden ganar calidez pero NO pueden perder la palabra «urgencias» ni el
// «para» — eso no es tono, es la instrucción clínica.
// Redacción final: Laura pone la instrucción clínica, Sofía el idioma. Sus cambios de fondo:
//  · 🔴 «Hoy no entrenamos ESA ZONA» contradecía lo que la app hace: N3 para la sesión ENTERA.
//    El título prometía tren superior y no lo hay.
//  · 🔴 «perder dos semanas» FUERA: es un plazo de recuperación, y los plazos están prohibidos.
//  · 🔴 «es la cuenta que hemos visto mil veces» FUERA: invoca una experiencia clínica que nadie
//    tuvo mirando ESE caso. Es lo que ya nos costó el texto viejo del filtro de lesiones en v424.
//  · 🔴 FALTABA decir que parar no cuesta la racha. Si el texto calla, la persona asume que pierde
//    — y si parar cuesta algo, nadie para. Decirlo DESPUÉS de parar no es empujar a seguir: es
//    justo lo contrario.
//  · «agujetas» FUERA: es de España; acá no se dice. Igual «articulación» → «coyuntura» + ejemplos.
//  · «Ya le avisamos a tu coach» SOLO donde de verdad le suena el teléfono (N3/N4). En N1/N2 el
//    coach lo ve en la ficha, y prometer un aviso que no llega hace que no vuelva a reportar.
const PAIN_RESULT_TXT={
  U:{t:'Para ahora mismo y busca atención médica hoy.',
     c:'Lo que marcaste no es para esperar en casa: es de ir a <b>urgencias</b> hoy, no de pedir cita para la otra semana.<br><br>Si estás solo, llama a alguien para que te acompañe.',
     coach:'aviso'},
  // 🔒 «PIDE ESA CITA ESTA SEMANA», con esas palabras (Laura, 2026-08-09). No contradice la
  // prohibición de plazos: los plazos prohibidos son los de RECUPERACIÓN («en dos semanas estás
  // bien»), que la app no puede saber. Este es un plazo de CONSULTA — algo que la persona SÍ
  // controla— y ella lo distingue explícitamente. Sin él, «que alguien te revise» no tiene cuándo,
  // y una derivación sin cuándo se aplaza hasta que duela más.
  A:{t:'Hoy paramos aquí. No es un castigo, es cuidarte.',
     c:'Lo que nos contaste necesita que alguien te revise en persona — un médico o un fisioterapeuta — antes de que vuelvas a cargar peso. Desde la app no podemos revisarte, y no vamos a adivinar contigo.<br><br><b>Pide esa cita esta semana.</b> No es que en una semana se arregle: es que esto no se puede quedar sin mirar.<br><br><b>Tu racha no se rompe y el día te cuenta igual.</b><br><br>Cuando te valoren, cuéntanos qué te dijeron y armamos tu regreso con eso en la mano.',
     coach:'aviso'},
  C:{t:'Hoy no entrenamos. Paramos aquí.',
     c:'Con un dolor así no podemos saber qué está pasando desde la app, y seguir es lo que más caro sale.<br><br>Si te provoca, camina suave y respira. Nada más por hoy.<br><br><b>Tu racha no se rompe y el día te cuenta igual.</b><br><br>Si en 3 días sigue igual o va peor, que te valore un médico o un fisioterapeuta.',
     coach:'aviso'},
  N2:{t:'Esa zona la dejamos quieta por ahora.',
      c:'Sacamos de tu sesión lo que carga esa zona, hoy y en los próximos entrenos. El resto de la sesión sigue igual. No es todo o nada.<br><br>Te vamos a preguntar cómo va antes de cada entreno. Si en 5 días no mejora, te vamos a pedir que te valore un médico o un fisioterapeuta.',
      coach:'ficha'},
  N1:{t:'Listo, anotado. Seguimos, pero cuidando eso.',
      c:'Sacamos lo que más suele molestar ahí —hoy y en los próximos entrenos— y bajamos un poco la carga en el resto.<br><br>Quédate en el rango que <b>no</b> duele: si duele, ese no es tu rango hoy.<br><br>Te vamos a preguntar cómo va antes de cada entreno.',
      coach:'ficha'},
  N0:{t:'Eso es el dolor normal de después de entrenar, y es buena señal.',
      c:'Es el músculo respondiendo a lo que hiciste. Calienta un poquito más hoy y baja algo el peso: moverse lo quita más rápido que quedarse quieto.<br><br>Si en vez de aflojar va empeorando, o se concentra en una sola coyuntura (la rodilla, el hombro, el codo), vuelve y cuéntanos.',
      coach:null},
};
// Id del reporte que se acaba de crear: es al que apunta «Me equivoqué».
let _painLastId=null;
// 🔴 EL TEXTO SE RAMIFICA CON `hasExclusions`, Y ANTES NO (dictamen de Laura del 27-ago §3).
// N1 y N2 afirmaban «sacamos de tu sesión lo que carga esa zona» de forma INCONDICIONAL, mirando
// solo el nivel de triaje. El campo que dice si de verdad hay algo que sacar existía desde
// siempre (`limitationsFor().hasExclusions`) y no lo consultaba nadie. Medido: el PO reportó codo
// el 17-ago, leyó esa frase, y diez días después seguía con los tres ejercicios de tríceps en su
// plan — porque `codo` no tenía lista. Ahora la tiene, pero `otra zona` no la tendrá nunca (no se
// filtra sobre lo desconocido), así que la rama sigue haciendo falta.
// 🔒 La línea extra de codo/muñeca NO es adorno: es la mitad del problema que el filtro no puede
// tocar. La palabra «codo» sale en más de 60 descripciones del catálogo — lo que decide si duele
// el jalón no es que sea jalón, es cuánto peso y con qué agarre, y eso no está en el nombre y no
// va a estarlo. Si el texto calla, la app finge un control que no tiene.
const PAIN_SIN_LISTA_C='No te vamos a cambiar los ejercicios: con lo que nos contaste no sabemos cuáles quitarte, y quitarte los que no son sería peor. Lo que sí funciona hoy: <b>bájale peso y sáltate lo que te la despierte.</b><br><br>Si un ejercicio te duele, párate ahí mismo. No hay ninguno que valga la pena terminar con dolor.<br><br><b>Parar no te cuesta la racha y el día te cuenta igual.</b><br><br>Te vamos a preguntar cómo va antes de cada entreno. Si en 5 días no mejora, te vamos a pedir que te valore un médico o un fisioterapeuta.';
const PAIN_CARGA_AGARRE='<br><br>En el codo y en la muñeca manda tanto <b>cuánto peso le pones y cómo agarras</b> como qué ejercicio haces. Baja la carga en lo que quede y prueba con el agarre que menos te moleste: si con las palmas mirándose se siente mejor, ese es tu agarre hoy.';
const PAIN_AREAS_CARGA=['codo','muñeca o mano'];
function painShowResult(tri,propio,opts){
  opts=opts||{};
  let d=PAIN_RESULT_TXT[tri.texto]||PAIN_RESULT_TXT.N2;
  if((tri.texto==='N1'||tri.texto==='N2')&&opts.hasExclusions===false) d={...d,c:PAIN_SIN_LISTA_C};
  else if((tri.texto==='N1'||tri.texto==='N2')&&PAIN_AREAS_CARGA.indexOf(opts.area)>=0) d={...d,c:d.c+PAIN_CARGA_AGARRE};
  const el=document.getElementById('painres-body');
  // El botón solo sale si a ESE reporte le queda su única corrección.
  try{
    const c=DB.clients.find(x=>x.id===CUR.clientId);
    const fix=document.getElementById('painres-fix');
    if(fix)fix.style.display=(c&&_painLastId&&painCanCorrect(c.painCare,_painLastId))?'':'none';
  }catch(_e){}
  // El aviso dice lo que DE VERDAD pasa: «le avisamos» solo cuando le suena el teléfono.
  const avisado=!d.coach?''
    :propio?'Queda anotado en tu Inicio.'
    :d.coach==='aviso'?'Ya le avisamos a tu coach.'
    :'Tu coach ya lo tiene en tu ficha.';
  if(el)el.innerHTML=`<div style="font-size:15px;font-weight:800;color:var(--t1);line-height:1.4;margin-bottom:10px">${d.t}</div>`+
    `<div style="font-size:13.5px;color:var(--t1);line-height:1.65">${d.c}</div>`+
    (avisado?`<div style="font-size:13px;color:var(--t2);line-height:1.6;margin-top:12px">${avisado}</div>`:'');
  om('m-painres');
  a11ySay(d.t);
}
// "Ya estoy bien ✓" del banner: descarta los reportes vigentes (quedan en el historial
// del perfil para el coach, pero dejan de pintar banner/chips).
function painCareClear(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  (c.painCare||[]).forEach(p=>{ p.cleared=true; });
  svNow('ax_c',DB.clients);
  toast('💚 ¡Qué bueno que ya estás bien!');
  gmRender();
}
// Banner de cuidado para la cabecera del guiado (y chip por tarjeta vía _painForEx).
function gmPainBannerHTML(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return '';
  const act=painCareActive(c.painCare); if(!act.length)return '';
  const areas=[...new Set(act.map(p=>p.area))];
  // La corrección vive AQUÍ, no solo en los segundos posteriores a enviar el reporte: este banner
  // sale en cada entreno mientras el dolor esté vigente, que es justo cuando la persona ve la zona
  // escrita y puede notar que se equivocó de chip. Sigue siendo UNA sola vez por reporte.
  const _fixId=(typeof painLastCorrectable==='function')?painLastCorrectable(c.painCare):null;
  const _fixBtn=_fixId?`<button type="button" class="btn bd bsm" style="flex-shrink:0" onclick="painFixAnswers('${escJs(_fixId)}')">Me equivoqué</button>`:'';
  const tips=areas.slice(0,2).map(a=>`<div style="margin-top:6px;font-size:12px;line-height:1.55;color:var(--t1)"><b>${esc(a)}:</b> ${esc(painTipFor(a))}</div>`).join('');
  return `<div class="pain-banner">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <div style="font-size:13px;font-weight:800;color:var(--t1)">🩹 Cuidando tu ${esc(areas.join(' y '))}</div>
      <div style="display:flex;gap:6px;flex-shrink:0">${_fixBtn}<button type="button" class="btn bg bsm" onclick="painCareClear()">Ya estoy bien ✓</button></div>
    </div>
    ${tips}
    <div style="margin-top:7px;font-size:11px;color:var(--t3);line-height:1.5">⚠️ Si el dolor es agudo o lleva varios días, consúltalo con un profesional de la salud.</div>
  </div>`;
}
// ¿Este ejercicio toca una zona que la persona declaró que le duele? Devuelve el reporte y POR QUÉ.
// 🔴 Antes solo comparaba `p.exId === exId`, o sea el ejercicio EXACTO con el que reportó — y el
// texto del reporte le promete «sacamos de tu sesión lo que carga esa zona». Medido el 27-ago: el
// PO reportó codo con `e11` y su plan del martes seguía con `e30` (trasnuca) y `e31` (a una mano)
// diez días después, sin una sola marca. Ahora se marca TODO lo que carga la zona.
// 🔒 SE MARCA, NO SE QUITA — y esto no es una comodidad, es la regla de la casa: lo que arma el
// ALGORITMO se filtra, lo que arma una PERSONA se marca. Esa rutina la escribió el coach. Laura
// (27-ago §4) autorizó quitar solo donde elige la app —generador, calentamiento, opciones del
// 🔄— y NO autorizó que la app reescriba el plan sola: proponer una alternativa es afirmar que es
// segura, y quitarle a alguien un ejercicio de su plan sin avisar es esa misma afirmación al revés.
function _painForEx(exId, ex){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return null;
  const act=(typeof painCareActive==='function'?painCareActive(c.painCare):null)||[];
  if(!act.length)return null;
  const exacto=exId?act.find(p=>p.exId===exId):null;
  if(exacto)return {rep:exacto,motivo:'mismo'};
  // Mismo criterio clínico que usa el generador: una sola fuente, jamás una segunda lista.
  if(!ex||typeof painZoneKeys!=='function'||typeof exerciseContraindicated!=='function')return null;
  const keys=painZoneKeys(c,Date.now())||[];
  if(!keys.length)return null;
  // `DB.exercises` va SIEMPRE: el plan guarda una copia y su nombre puede no ser el del catálogo.
  const zona=keys.find(k=>exerciseContraindicated(ex,[k],DB.exercises));
  if(!zona)return null;
  return {rep:act.find(p=>(_PAIN_ZONE_KEYS_OF(p)||[]).indexOf(zona)>=0)||act[0],motivo:'zona'};
}
// Las claves de exclusión de UN reporte (una zona puede mapear a dos, como «cadera o ingle»).
function _PAIN_ZONE_KEYS_OF(p){
  return (typeof painZoneKeys==='function')?painZoneKeys({painCare:[p]},Date.now()):[];
}

function closeGuidedMode(){
  if(GM.restTimer){ clearInterval(GM.restTimer); GM.restTimer = null; }
  if(GM.holding) _gmEndHoldUI();
  if(GM.hiit){ clearInterval(GM.hiit); GM.hiit = null; }
  // 🔴 FUERA del `if(GM.hiit)`: aquí vivía un candado COLGADO. Cerrar el guiado durante un
  //    isométrico o un cardio no soltaba nada y la pantalla se quedaba encendida indefinidamente.
  //    Es la misma clase que la cámara de v473: quien enciende algo enumera TODAS sus salidas.
  relWake();
  document.getElementById('gm-rest-overlay').classList.add('hidden');
  // Embebido (F2): "Hoy" ES el guiado → NO se oculta ni se relocaliza. Solo se limpian timers;
  // la celebración de fin la muestra checkAndShowCongrats (quien llama). El body no se bloquea.
  if(_gmIsEmbedded()){ if(GM.routine) updateClientProgress(GM.routine); return; }
  document.getElementById('guided-mode').classList.add('hidden');
  document.body.style.overflow = '';
  if(GM.routine) updateClientProgress(GM.routine);
}

// Cabecera de rutina del guiado (P12): nombre + pills (nº ejercicios/series/descanso) +
// nota del coach + "por qué esta rutina" + banner si el usuario eligió una rutina distinta
// a la de hoy. Estilos sobre tokens neutros (el guiado va sobre var(--bg), no el gradiente
// verde del hero). Todo pasa por esc(). Devuelve '' si no hay rutina.
function gmRoutineHeaderHTML(){
  const r=GM.routine; if(!r) return '';
  const nEx=(r.exercises||[]).length;
  const nSets=(r.exercises||[]).reduce((s,e)=>s+(parseInt(e.sets)||0),0);
  const _today=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][new Date().getDay()];
  const dayLabel=CUR.todayOverride?'Rutina seleccionada':'Entrenamiento de hoy · '+_today;
  // v789 · cabecera compacta: sin la foto grande (medía 395 px y empujaba el primer ejercicio fuera de la pantalla).
  const meta=[nEx+' ejercicio'+(nEx!==1?'s':''),nSets+' serie'+(nSets!==1?'s':'')].concat(r.restSec?[r.restSec+' s de descanso']:[]).join(' · ');
  const override=CUR.todayOverride?`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--bll);border:1px solid var(--bl);border-radius:var(--rsm);padding:8px 12px;margin-bottom:8px;font-size:12px;color:var(--blt)"><span>📋 Elegiste esta rutina manualmente</span></div>`:'';
  const note=r.note?`<div style="background:rgba(242,201,76,.10);border:1px solid rgba(242,201,76,.35);border-radius:var(--rsm);padding:9px 12px;font-size:12.5px;color:var(--t1);margin-bottom:8px;line-height:1.5">💡 <strong style="color:#E9C46A">Nota:</strong> ${esc(r.note)}</div>`:'';
  const why=r.why?`<div style="background:var(--gl);border-left:3px solid var(--g2);border-radius:var(--rsm);padding:9px 12px;margin-bottom:8px;font-size:12.5px;color:var(--gt);line-height:1.55"><div style="font-size:10px;font-weight:700;letter-spacing:.5px;margin-bottom:3px;opacity:.7">POR QUÉ ESTA RUTINA</div>${esc(r.why)}</div>`:'';
  return `<div class="gm-routine-head" style="margin:0 0 10px">
    ${override}
    <div class="gm-rh"><div class="gm-rh-k">${esc(dayLabel)}</div><div class="gm-rh-t">${esc(r.name||'Tu entrenamiento')}</div><div class="gm-rh-m">${esc(meta)}</div></div>
    ${gmPainBannerHTML()}
    ${note}${why}
  </div>`;
}

// ── v786 · abierto solo el ejercicio en el que vas ──
// El bloque es el ejercicio en curso, o el primero de su biserie (A y B se hacen intercalados: el paso salta
// de uno a otro y los dos quedan abiertos). Lo que la persona abrió a mano se cierra solo al cambiar de
// bloque: si no, la lista volvería a crecer ejercicio tras ejercicio.
function _gmBloque(ei){
  if(ei==null||ei<0) return -1;
  const bi=bisetInfo(GM.exercises,ei);
  return (bi&&bi.biset)?Math.min(ei,bi.partner):ei;
}
function _gmVista(exGroups){
  const rid=GM.routine.id, cur=GM.steps[GM.currentStep];
  const a=cur?cur.ei:-1, bi=a>=0?bisetInfo(GM.exercises,a):null, p=(bi&&bi.biset)?bi.partner:-1;
  const bloque=_gmBloque(a);
  if(GM.abiertosDe!==bloque){ GM.abiertos=[]; GM.abiertosDe=bloque; }
  const series=GM.exercises.map((_,ei)=>{ const st=exGroups[ei]||[]; return {total:st.length,hechas:st.filter(s=>isDone(rid,ei,s.si)).length}; });
  return guiadoPlegado(series,a,p,GM.abiertos);
}
// La línea de un ejercicio plegado: ✓ (hecho) o su número, el nombre, cómo le fue o qué le toca, y ›.
// Conserva el id `gm-ex-N`: el ancla, el scroll al ejercicio y las marcas lo siguen encontrando.
function _gmFilaPlegada(ei,ex,steps,modo){
  const rid=GM.routine.id;
  const hechas=steps.filter(s=>isDone(rid,ei,s.si)).map(s=>({kg:getLog(rid,ei,s.si,'kg'),reps:getLog(rid,ei,s.si,'reps'),secs:getLog(rid,ei,s.si,'secs'),min:getLog(rid,ei,s.si,'min')}));
  const b=document.createElement('button');
  b.type='button'; b.id=`gm-ex-${ei}`; b.className=`gm-ex-fila${modo==='hecho'?' done':''}`;
  b.onclick=()=>gmAbrirEj(ei);
  b.innerHTML=`<span class="gmf-n">${modo==='hecho'?_gmIco('check',16,'✓'):String(ei+1).padStart(2,'0')}</span>`
    +`<span class="gmf-tx"><span class="gmf-nm">${esc(ex.name)}${ex.hoyTag?` <span class="gm-hoy-tag">${esc(ex.hoyTag)}</span>`:''}</span><span class="gmf-meta">${esc(guiadoLineaTexto(ex,modo,hechas,steps.length))}</span></span>`
    +`<span class="gmf-chev" aria-hidden="true">›</span>`;
  return b;
}
// v788 · lo que se puede hacer con el ejercicio, con PALABRAS: «Técnica» (guía y video), «Me duele» (el reporte
// de dolor) y «Más» (la hoja: hacerlo antes o después; `ejMasOpciones`, avi-core).
// v822 · «Cambiar» a la vista (tanda 2): era lo más usado y vivía dentro de «Más» (3 toques → 2). Cuatro botones
// iguales; con un solo ejercicio no hay a dónde moverlo y «Más» no sale (`--n` = cuántos hay).
function gmAccionesHTML(ei,ex){
  const _mas=ejMasOpciones(ei,GM.exercises.length).length>0;
  return `<div class="gm-ex-acc" style="--n:${_mas?4:3}">`
    +`<button type="button" class="gm-acc-btn" onclick="openExDetail('${ex.id}')">${_gmIco('help',18,'❓')}<span>Técnica</span></button>`
    +`<button type="button" class="gm-acc-btn" aria-haspopup="dialog" onclick="todaySubstitute(${ei})">${_gmIco('repeat',18,'🔄')}<span>Cambiar</span></button>`
    +`<button type="button" class="gm-acc-btn" onclick="gmReportPain(${ei})">${_gmIco('alert',18,'⚠️')}<span>Me duele</span></button>`
    +(_mas?`<button type="button" class="gm-acc-btn" aria-haspopup="dialog" onclick="gmEjMas(${ei})">${_gmIco('more',18,'⋯')}<span>Más</span></button>`:'')
    +`</div>`;
}
function gmEjMas(ei){
  const ex=GM.exercises[ei], m=document.getElementById('m-ejmas'); if(!ex||!m) return;
  document.getElementById('em-t').textContent=ex.name;
  document.getElementById('em-list').innerHTML=ejMasOpciones(ei,GM.exercises.length).map(o=>
    `<button type="button" class="oc-op" onclick="gmEjMasElegir(${ei},'${o.accion}')"><span class="oc-ic" aria-hidden="true">${_gmIco(o.ico,20,'')}</span>`
    +`<span class="oc-tx"><span class="oc-tt">${esc(o.tt)}</span>${o.ts?`<span class="oc-ts">${esc(o.ts)}</span>`:''}</span></button>`).join('');
  om('m-ejmas');
}
function gmEjMasElegir(ei,accion){
  cm('m-ejmas');
  if(accion==='antes') return gmMoveEx(ei,-1);
  if(accion==='despues') return gmMoveEx(ei,1);
}
function gmAbrirEj(ei){ if(!GM.abiertos.includes(ei)) GM.abiertos.push(ei); _gmKeepAnchor('gm-ex-'+ei,gmRender); }
function gmPlegarEj(ei){ GM.abiertos=GM.abiertos.filter(x=>x!==ei); _gmKeepAnchor('gm-ex-'+ei,gmRender); }
// El paso siguiente. Si cae en OTRO bloque, el ejercicio que se terminó se pliega y el que sigue se abre: se
// repinta. Dentro del mismo bloque basta mover las marcas, como siempre.
function _gmPasoSiguiente(st){
  const nr=document.getElementById(`gm-set-${st.ei}-${st.si}`);
  if(!nr||_gmBloque(st.ei)!==GM.abiertosDe) gmRender();
  else { nr.classList.add('active-set'); const nc=document.getElementById(`gm-ex-${st.ei}`); if(nc) nc.classList.add('active'); }
  gmScrollToCurrent(); gmUpdateActionBtn();
}

function gmRender(){
  const body = document.getElementById('gm-body');
  body.innerHTML = '';
  gmUpdateProgress();
  // Ánimo del día. v789: en UNA línea arriba del guiado — elegido → «Cansado: −1 serie… · Cambiar»; sin elegir →
  // «¿Cómo te sientes hoy? · Elegir». Las dos abren la hoja de «Empezar» (#m-animo), que es donde se pregunta.
  // Antes iba el selector entero aquí arriba y se pasaba de largo: la app baja directo al ejercicio.
  // GM.routine.adapt lo trae applyMood (la rutina activa ya viene adaptada desde renderClientToday).
  const _cli = DB.clients.find(x=>x.id===CUR.clientId);
  if(_cli && typeof applyMood==='function' && typeof MOOD_STATES!=='undefined'){
    const _mood = getTodayMood(_cli.id);
    const _h = !_mood ? gmAnimoPreguntaHTML() : ((GM.routine && GM.routine.adapt) ? gmAnimoLineaHTML(GM.routine.adapt,_mood) : '');
    if(_h) body.insertAdjacentHTML('beforeend', _h);
  }
  // Cabecera de rutina (plan unificación P12): nombre + pills + nota + por-qué + banner de
  // override. Hoy es contexto dentro del overlay; en F2 (guiado embebido como pantalla
  // principal) reemplaza al hero de la clásica. insertAdjacentHTML para no perder listeners.
  const _hdrHTML=gmRoutineHeaderHTML();
  if(_hdrHTML) body.insertAdjacentHTML('beforeend', _hdrHTML);
  // Calentamiento / movilidad-estiramiento de la sesión (paridad con la clásica): la tarjeta
  // colapsable con sus ejercicios, reps y el toggle "mostrar/ocultar" (▼) va tras la cabecera y
  // ANTES de los ejercicios. renderWarmup la pinta dentro de #wu-wrap — aquí el ÚNICO del DOM (la
  // clásica no está montada con el guiado ON). Faltaba en el guiado embebido (reporte Camilo).
  body.insertAdjacentHTML('beforeend', '<div id="wu-wrap" style="margin:2px 0 12px"></div>');
  if(typeof renderWarmup==='function') renderWarmup(GM.exercises);
  const exGroups = {};
  GM.steps.forEach((step, idx) => {
    if(!exGroups[step.ei]) exGroups[step.ei] = [];
    exGroups[step.ei].push({...step, stepIdx: idx});
  });
  const _vista=_gmVista(exGroups);
  Object.entries(exGroups).forEach(([eiStr, steps]) => {
    const ei = parseInt(eiStr);
    const ex = GM.exercises[ei];
    const color = MC[ex.muscle]||'#888';
    const exAllDone = steps.every(({si}) => isDone(GM.routine.id, ei, si));
    const isActiveEx = steps.some(s => s.stepIdx === GM.currentStep);
    const _v = _vista[ei] || {modo:'abierto'};
    if(_v.rotulo) body.insertAdjacentHTML('beforeend','<div class="gm-sigue-h">Lo que sigue</div>');
    if(_v.modo!=='abierto'){ body.appendChild(_gmFilaPlegada(ei,ex,steps,_v.modo)); return; }
    const card = document.createElement('div');
    card.className = `gm-ex-card${exAllDone?' done':''}${isActiveEx?' active':''}`;
    card.id = `gm-ex-${ei}`;
    const hdr = document.createElement('div');
    hdr.className = 'gm-ex-header';
    // Tools (❓ + reorder) van en un grupo propio que ENVUELVE a una 2ª línea cuando la letra
    // está grande (zoom), en vez de irse fuera de pantalla — reporte Camilo 2026-07-03 (el ↑↓🔄
    // quedaba casi invisible al agrandar el texto). El nombre conserva un ancho mínimo legible.
    hdr.innerHTML = `
      <div class="gm-ex-icon" style="background:${color}18;border:1.5px solid ${color}30;overflow:hidden">${exIcon(ex)}</div>
      <div class="gm-ex-nm">
        <div class="gm-ex-name">${esc(ex.name)}${ex.hoyTag?` <span class="gm-hoy-tag">${esc(ex.hoyTag)}</span>`:''}</div>
        <div class="gm-ex-meta">${esc(typeof exMuscleText==='function'?exMuscleText(ex):(ex.muscleLabel||ex.muscle))}</div>
      </div>
      <div class="gm-ex-tools">
        ${exAllDone?'<span style="color:var(--gt)">'+_gmIco('check',20,'✅')+'</span>':''}
        ${_v.manual?`<button type="button" class="gm-ex-plegar" onclick="gmPlegarEj(${ei})">Cerrar</button>`:''}
      </div>`;
    card.appendChild(hdr);
    card.insertAdjacentHTML('beforeend', gmAccionesHTML(ei,ex)); // v788
    card.insertAdjacentHTML('beforeend', gmRespiraHTML(ei,ex)); // v787
    // Chip de cuidado: este ejercicio tiene un reporte de dolor VIGENTE (14 días)
    const _pw=_painForEx(ex.id,ex);
    if(_pw){
      const w=document.createElement('div');
      w.className='pain-exchip';
      const _cambia=`<button type="button" onclick="todaySubstitute(${ei})" style="background:none;border:none;padding:0;color:var(--gt);font-weight:800;cursor:pointer;font-family:inherit;font-size:inherit;text-decoration:underline">cámbialo ${_gmIco('repeat',12,'🔄')}</button>`;
      // Dos textos, porque son dos cosas distintas y confundirlas se nota: «con este ejercicio»
      // a quien nunca lo reportó se lee como que la app se equivocó de dato.
      w.innerHTML=_pw.motivo==='mismo'
        ? `🩹 Reportaste dolor de <b>${esc(_pw.rep.area)}</b> con este ejercicio — baja la carga o ${_cambia}`
        : `🩹 Este carga tu <b>${esc(_pw.rep.area)}</b> — baja la carga o ${_cambia}`;
      card.appendChild(w);
    }
    const setsEl = document.createElement('div');
    setsEl.className = 'gm-sets';
    // v595: se pide UNA vez todo lo de la progresión (peso + rango + frase). v752: doble progresión por rango.
    const gmInfo=(typeof _progressInfo==='function')?_progressInfo(ex):null;
    const gmSug=gmInfo?gmInfo.sug:((typeof _suggestKg==='function')?_suggestKg(ex):null);
    // Semana de descarga (v482): el peso sugerido ya viene bajado, así que NO puede seguir diciendo
    // lo de la progresión — está por debajo del récord a propósito, y sin decirlo se lee como un error.
    // Y donde NO hay récord la app se quedaba muda: para 9 de 21 personas la bajada de carga no
    // existía en ningún ejercicio. Ahí va la frase (`deloadLoadHint`, que se calla en adaptación).
    const gmDeload=(typeof deloadState==='function')&&!!deloadState(_curClient(),Date.now());
    // v813 · el peso del cuerpo no trae kilos pero sí línea de plan en repeticiones («🎯 rango 7-10 · hoy busca 8 reps»).
    if(gmSug||(gmInfo&&gmInfo.soloReps&&gmInfo.plan&&!gmDeload)){
      const sh=document.createElement('div');
      sh.style.cssText='font-size:11.5px;font-weight:700;color:var(--gt);margin:2px 0 4px';
      // 🔴 v595: el número se dice como INSTRUCCIÓN, y el día que toca subir se ve. v752: la frase sale
      //    de `progressionPlan` (peso, rango y qué buscar hoy); el aviso de «salto grande» es del COACH y
      //    NO viaja aquí.
      const _pl=(!gmDeload&&gmInfo)?gmInfo.plan:null;
      if(_pl&&_pl.estado==='sube'){
        // Sube de tamaño y gana fondo SOLO en el día del escalón: si se destacara siempre,
        // dejaría de significar nada (es el gate que se aprende a ignorar).
        sh.style.cssText='font-size:13px;font-weight:800;color:var(--gt);background:var(--gl);'
          +'border-radius:8px;padding:5px 8px;margin:2px 0 6px';
      }
      sh.textContent=_pl
        ? (_pl.estado==='sube'?'⬆️ ':(_pl.estado==='baja'?'⬇️ ':'🎯 '))+_pl.texto
        : `🎯 Peso sugerido: ${fmtMiles(gmSug)} kg · ${gmDeload?'bajado a propósito esta semana':'según tu récord'}`;
      setsEl.appendChild(sh);
    }else if(gmDeload&&typeof deloadLoadHint==='function'){
      const hint=deloadLoadHint(_curClient(),DB.history,ex,Date.now());
      if(hint){
        const sh=document.createElement('div');
        sh.style.cssText='font-size:11.5px;font-weight:700;color:var(--gt);margin:2px 0 4px;line-height:1.45';
        sh.textContent=`🍃 ${hint}`;
        setsEl.appendChild(sh);
      }
    }
    // 🔴 v812 · sin línea de plan (primer entreno, primera vez con el ejercicio, adaptación) la tarjeta dice la META en ese mismo
    // lugar: «Haz de 7 a 10 repeticiones». Antes callaba y las casillas venían en el mínimo del rango sin que nadie supiera el tope.
    if(!setsEl.firstChild&&typeof metaRepsTexto==='function'){
      const _c=(typeof _curClient==='function')?_curClient():null;
      const _meta=metaRepsTexto(ex,(_c&&typeof repsFloorOf==='function')?repsFloorOf(_c,Date.now()):0);
      if(_meta){
        const sh=document.createElement('div');
        sh.id='gm-meta-'+ei;
        sh.style.cssText='font-size:11.5px;font-weight:700;color:var(--gt);margin:2px 0 4px';
        sh.textContent='🎯 '+_meta;
        setsEl.appendChild(sh);
      }
    }
    const gmTrack = exTrack(ex);
    // Lastre (peso añadido) para peso corporal — paridad con la clásica (plan unificación P4).
    // Estado por ejercicio en lastre_<rid>_<ei> (compartido con la clásica: reusa lastreOn/
    // toggleLastre y las claves ya viajan en reorden vía _SK_EX).
    // v719 · `lastreApplies`: la llanta cuenta en `reps` (volteos) pero no es peso corporal → sin lastre.
    const gmLastre = lastreApplies(ex) && lastreOn(GM.routine,ei);
    if(gmTrack==='hiit'){
      gmRenderHiit(setsEl, ei, ex, steps.length);
    } else if(gmTrack==='cardio'){
      gmRenderCardio(setsEl, ei, ex, steps.length);
    } else {
    // Toggle "+ Lastre (peso añadido)" para peso corporal — una vez por ejercicio, antes de las series
    if(lastreApplies(ex)){
      const tg=document.createElement('div');
      tg.className='gm-lastre-toggle';
      tg.style.cssText='text-align:right;margin:0 0 6px';
      tg.innerHTML=`<button type="button" style="font-size:11px;font-weight:600;padding:3px 9px;border-radius:99px;border:1.5px solid var(--br2);background:${gmLastre?'var(--gl)':'transparent'};color:${gmLastre?'var(--gt)':'var(--t3)'};cursor:pointer">${gmLastre?'✓ ':'+ '}Lastre (peso añadido)</button>`;
      tg.querySelector('button').onclick=()=>{toggleLastre(GM.routine,ei);_gmKeepAnchor('gm-ex-'+ei,gmRender);};
      setsEl.appendChild(tg);
    }
    // v681 · LA BARRA. Se anotan los discos y la app suma la barra (docs/plan-barra-rir.md). Una
    // línea que dice cuál asume, y «Cambiar» abre las opciones de ESE ejercicio (la hexagonal pesa 25).
    // v714 · la barra y si la ELIGIÓ se calculan una vez: las usan la línea y el total de cada serie.
    const gmBar=(gmTrack==='peso_reps'&&typeof sessionBarKg==='function'&&barDefaultKg(ex)!=null)?sessionBarKg(GM.routine,ei,ex):null;
    const gmBarOk=gmBar!=null&&((typeof sessionBarConfirmed==='function')?sessionBarConfirmed(GM.routine,ei,ex,gmBar):true);
    if(gmBar!=null){
      setsEl.appendChild(gmBarLine(ei,ex,gmBar,gmBarOk));
      // v783 · qué discos van en cada lado, para la PRÓXIMA serie sin marcar: lo escrito en su casilla o, si no
      // escribió, el número gris (el mismo que se guarda si no teclea, v772). Solo con la barra ya elegida: si no,
      // la línea de arriba se la está preguntando y la cuenta saldría con una barra que no es.
      const _lado=gmBarOk?steps.find(s=>!isDone(GM.routine.id,ei,s.si)):null;
      if(_lado) setsEl.appendChild(gmLadoCard(ei,_lado.si,getLog(GM.routine.id,ei,_lado.si,'kg')||kgSugeridoGris(ex.defaultKg,gmSug),gmBar));
    }
    // 🔥 Sets de calentamiento (aproximación) — solo peso: ENCABEZADO con Mostrar/Ocultar
    // (paridad con la clásica buildWarmupSection) + la fila cuando está visible. Antes el guiado
    // solo pintaba la fila si YA estaba activada, sin el botón para activarla → el usuario no
    // encontraba las series de aproximación ni el botón "mostrar" (reporte Camilo 2026-07-04).
    // v842 · en las máquinas asistidas no se ofrece (`llevaAproximacion`).
    if(llevaAproximacion(ex)){
      const _wShown=exWarmShown(GM.routine,ei);
      const wh=document.createElement('div');
      wh.className='gm-warm-toggle';
      wh.style.cssText='display:flex;align-items:center;justify-content:space-between;margin:2px 0 6px';
      wh.innerHTML=`<span style="font-size:11.5px;font-weight:700;color:var(--t2)">${_gmIco('flame',12,'🔥')} Sets de calentamiento</span>`
        +`<button type="button" style="font-size:11px;font-weight:600;padding:3px 11px;border-radius:99px;border:1.5px solid var(--br2);background:${_wShown?'var(--gl)':'transparent'};color:${_wShown?'var(--gt)':'var(--t3)'};cursor:pointer">${_wShown?'Ocultar':'Mostrar'}</button>`;
      wh.querySelector('button').onclick=()=>gmToggleExWarm(ei);
      setsEl.appendChild(wh);
      if(_wShown){
        setsEl.insertAdjacentHTML('beforeend', gmAuxRowHTML(ei,ex,WARM_SI,'warm',_gmIco('flame',13,'🔥'), _warmupKg(ex,gmBarOk?gmBar:null), '12', gmBarOk?gmBar:null));
      }
    }
    steps.forEach(({si, stepIdx}) => {
      const done = isDone(GM.routine.id, ei, si);
      const isActive = stepIdx === GM.currentStep;
      const row = document.createElement('div');
      row.className = `gm-set-row${gmTrack==='tiempo'?' gm-set-tiempo':''}${isActive?' active-set':''}${done?' set-done':''}`;
      row.id = `gm-set-${ei}-${si}`;
      row.innerHTML = `
        <div class="gm-set-num" id="gm-snum-${ei}-${si}">${done?'✓':si+1}</div>
        ${gmSetCellsHTML(gmTrack, ex, ei, si, done, gmSug, gmLastre, gmBarOk?gmBar:null)}
        ${gmTrack==='tiempo'?'':`<button class="gm-check${done?' checked':''}" id="gm-chk-${ei}-${si}" aria-label="Marcar serie ${si+1} como hecha"
          onclick="gmToggleSet(${ei},${si},${stepIdx})">${done?'✓':'○'}</button>`}`;
      if(row.querySelector('[data-field="kg"]')) row.classList.add('gm-peso'); // v845 · en pantallas angostas esta fila le da más ancho al peso
      if(gmTrack==='tiempo'){
        const go=row.querySelector('.gm-timer-go');
        // v790 · hecha, el mismo botón la desmarca; si no, cuenta y la marca sola al llegar a 0.
        if(go) go.onclick=(e)=>{e.stopPropagation();if(isDone(GM.routine.id,ei,si)){gmToggleSet(ei,si,stepIdx);return;}const inp=row.querySelector('.gm-sinput[data-field="secs"]');gmHoldTimer(ei,si,parseInt(inp&&inp.value)||0);};
      }
      // Solo peso: envolver la serie para poder DESLIZARLA → dropset (igual que la tarjeta
      // clásica). El re-render del guiado es gmRender, no renderClientExList.
      if(gmTrack==='peso_reps'){
        const w=document.createElement('div');
        w.className='setrow-wrap';
        const rv=document.createElement('div');
        rv.className='drop-reveal';
        rv.textContent=dropSetOn(GM.routine,ei,si)?'🔻 Quitar dropset':'🔻 Dropset';
        w.appendChild(rv);
        w.appendChild(row);
        attachDropSwipe(row,GM.routine,ei,si,gmRender);
        setsEl.appendChild(w);
      } else {
        setsEl.appendChild(row);
      }
      // 🔻 Dropset de ESTA serie (si se activó deslizando) — bajo su serie
      if(gmTrack==='peso_reps' && dropSetOn(GM.routine,ei,si)){
        setsEl.insertAdjacentHTML('beforeend', gmAuxRowHTML(ei,ex,dropTok(si),'drop',_gmIco('tridown',12,'🔻'), _dropKg(GM.routine,ex,ei,si,gmBarOk?gmBar:null), 'fallo', gmBarOk?gmBar:null));
      }
      // v689 · el aviso de salto, bajo la serie donde se anotó (sin responder: si lo ignora, no pasa nada)
      if(gmTrack==='peso_reps' && typeof sessionJump==='function'){ const _sj=sessionJump(GM.routine,ei,ex);
        if(_sj&&_sj.estado==='pregunta'&&_sj.si===si) setsEl.insertAdjacentHTML('beforeend', gmSaltoNoteHTML(ei,ex,'gm-salto')); }
    });
    if(gmTrack==='tiempo') setsEl.insertAdjacentHTML('beforeend','<div class="gm-tiempo-nota">Un solo botón: cuenta y marca la serie sola al llegar a 0.</div>');
    // v682 · las reps en reserva de la ÚLTIMA serie, una vez hecho el ejercicio: para verlas o
    // cambiarlas (el momento de preguntar es el descanso; aquí queda a la mano).
    if(gmTrack==='peso_reps' && exAllDone && typeof sessionRir==='function'){
      setsEl.insertAdjacentHTML('beforeend', gmRirRowHTML(ei, ex));
    }
    }
    card.appendChild(setsEl);
    body.appendChild(card);
  });
  // Acciones de sesión al final de la lista (paridad con la clásica, plan unificación P2):
  // finalizar con lo que lleve + reiniciar el día. Van en el cuerpo (no en el footer fijo)
  // para no crecer el footer ni tapar contenido.
  const acts=document.createElement('div');
  acts.id='gm-session-actions';
  acts.style.cssText='display:flex;gap:8px;margin:14px 2px 4px';
  acts.innerHTML=`
    <button onclick="gmResetSession()" style="flex:1;padding:11px;background:var(--bg);color:var(--t2);border:1px solid var(--br2);border-radius:12px;font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer">↺ Reiniciar</button>
    <button onclick="gmFinishEarly()" style="flex:2;padding:11px;background:var(--gl);color:var(--gt);border:1.5px solid var(--g2);border-radius:12px;font-family:inherit;font-size:12.5px;font-weight:800;cursor:pointer">✓ Finalizar entrenamiento</button>`;
  body.appendChild(acts);
  gmUpdateActionBtn();
  gmShowExTip(); // tooltip educativo (❓ video + 💨 respiración) mientras no lo haya cerrado
}

// ── Check-in de ánimo desde el guiado (plan unificación P1) ──
// Reusa pickMood (guarda el ánimo, adapta con applyMood, avisa al coach si aplica y
// re-renderiza la clásica → CUR.activeRoutine queda ADAPTADA) y reconstruye el guiado
// encima: gmRebuild regenera GM.steps sobre la rutina adaptada (prepareTodaySession ya
// corrió dropsets huérfanos si applyMood recortó series) y recalcula GM.currentStep con
// su bucle de series hechas.
function gmPickMood(mood){
  // v806/v809: con un reloj vivo, `pickMood` no repintaba y quedaba el ánimo viejo; la compuerta lo resuelve antes.
  gmAntesDeCambiar(function(){
    pickMood(mood);
    gmRebuild(); // sin re-lanzar la tarjeta de inicio (anotación de Lucas QA en v247)
    gmScrollTop(); // el ánimo va ARRIBA del guiado → subir al banner, NO saltar al ejercicio actual
  });
}
// v789 · la línea del ánimo arriba del guiado. Sin elegir: la pregunta y «Elegir». Elegido: su ícono, el ánimo y lo
// que cambió en la rutina (`animoLinea`, avi-core) y «Cambiar»; con dolor, debajo, los consejos para cuidarse.
// «Cambiar» abre la hoja y elegir otro re-adapta la rutina (gmPickMood); ya no se borra el ánimo para volver a
// mostrar el selector arriba.
function gmAnimoPreguntaHTML(){
  return `<div class="gm-animo gm-animo-preg"><span class="gm-animo-tx">¿Cómo te sientes hoy?</span><button type="button" class="gm-animo-btn" aria-haspopup="dialog" onclick="animoAbrir(true)">Elegir</button></div>`;
}
function gmAnimoLineaHTML(adapt,mood){
  const st=MOOD_STATES.find(m=>m.id===mood)||{};
  const l=animoLinea(adapt,st.label||adapt.title||'');
  const ic=(typeof aviIcon==='function'&&typeof AVI_ICONS!=='undefined'&&st.icon&&AVI_ICONS[st.icon])?aviIcon(st.icon,18):'';
  const mc=((typeof MOOD_COLORS!=='undefined'&&MOOD_COLORS[mood])||['var(--g2)'])[0];
  return `<div class="gm-animo-wrap"><div class="gm-animo" style="--mc:${mc}">${ic?`<span class="gm-animo-ic" aria-hidden="true">${ic}</span>`:''}`
    +`<span class="gm-animo-tx"><b>${esc(l.titulo)}:</b> ${esc(l.resumen)}.</span><button type="button" class="gm-animo-btn" aria-haspopup="dialog" onclick="animoAbrir(true)">Cambiar</button></div>`
    +(l.cuidado.length?`<ul class="gm-animo-cuida">${l.cuidado.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'')+`</div>`;
}

// ── Finalizar/Reiniciar desde el guiado (plan unificación P2) ──
// Reusan las funciones de la clásica (mismo guardado de historial/PRs y mismo reset de
// claves); aquí solo se re-sincroniza el estado GM y sus overlays/timers.
// v819 · Con series pendientes, primero la hoja «¿Terminas por hoy?» (antes, un `confirm()` del navegador y,
// si cambió un ejercicio, otro más). La hoja vuelve a llamar con la respuesta: `decision.siempre` dice si el
// cambio de hoy se queda en el plan. Sin series pendientes no se pregunta: el cambio, si lo hubo, se pregunta
// al cerrar la celebración (`closeWorkoutFinish`).
function gmFinishEarly(decision){
  if(!decision){
    const r=CUR.activeRoutine, n=r?sesionConteo(r):null;
    const hoja=n?terminarHojaModelo({done:n.done,total:n.total-(n.opcPend||0),cambio:cambioDeHoy()}):null; // v823: lo opcional de hoy no es pendiente
    if(hoja&&hoja.tipo==='terminar'){ terminarPreguntar(hoja,siempre=>gmFinishEarly({siempre})); return; }
  }
  const stats=finishSessionEarly(); if(!stats) return; // no guardó (0 series)
  if(typeof wfRepintarHoyAlSalir==='function') wfRepintarHoyAlSalir(); // v826: sesión cerrada → al salir del cierre, «Hoy» se repinta
  if(decision) guardarCambioDeHoy(!!decision.siempre); // lo que eligió en la hoja: «Solo hoy» o «Siempre»
  // La rutina se captura ANTES de cerrar: `closeGuidedMode` limpia el estado del guiado.
  const routine=CUR.activeRoutine;
  // 🔴 El ORDEN importa: `closeGuidedMode` devuelve `document.body.style.overflow` a '' en el
  // camino de overlay, así que celebrar antes dejaría la página de atrás desplazándose bajo la
  // pantalla de cierre. Cerrar primero también deja pintado el progreso (updateClientProgress).
  closeGuidedMode();
  // v579 — TERMINAR TEMPRANO PREMIA. Antes esto acababa en un `toast` y la duración, las
  // calorías, los récords, la subida de nivel y el pedido de avisos solo existían para quien
  // llegaba al 100%. Al 100% la celebración ya la dispara `updateClientProgress` desde
  // `closeGuidedMode`; su guard por día (`_wfShownFor`) hace que esta llamada no la repita.
  if(typeof showWorkoutFinish==='function' && routine) showWorkoutFinish(routine,stats);
  // El toast solo si la celebración NO salió (guard del día ya consumido, o la pantalla no está
  // en el DOM): sin él la persona se quedaría sin ninguna señal de que su entreno se guardó.
  const wf=document.getElementById('workout-finish');
  if(!wf||!wf.classList.contains('on')){ toast('✅ Entrenamiento guardado'); offerKeepReorder(typeof wfRepintarHoy==='function'?wfRepintarHoy:null); }
}
function gmResetSession(){
  if(!resetSession()) return; // canceló el confirm (o no hay rutina)
  if(GM.restTimer){ clearInterval(GM.restTimer); GM.restTimer=null; }
  if(GM.holding) _gmEndHoldUI();
  if(GM.hiit){ clearInterval(GM.hiit); GM.hiit=null; }
  relWake();
  document.getElementById('gm-rest-overlay').classList.add('hidden');
  GM.currentStep=0;
  gmUpdateProgress();
  gmRender();
  gmScrollToCurrent();
}

// v682 · LAS REPS EN RESERVA (docs/plan-barra-rir.md). Un toque, opcional, en la última serie de
// cada ejercicio de peso. Tocar la que ya está marcada la quita (un toque de más se deshace).
const GM_RIR_Q='¿Cuántas más te salían en la última?';
const GM_RIR_HELP='0 = no te daba ni una más con buena forma'; // Sofía: sin esto el 0 se lee «no hice ninguna»
function gmRirButtonsHTML(ei,sel,cls){
  return RIR_CHOICES.map(n=>`<button type="button" class="${cls}${n===sel?' on':''}" aria-pressed="${n===sel}" aria-label="${n===3?'3 o más':n} en reserva" onclick="gmPickRir(${ei},${n})">${rirLabel(n)}</button>`).join('');
}
function gmRirRowHTML(ei,ex){
  const sel=sessionRir(GM.routine,ei,ex);
  return `<div class="gm-rir" id="gm-rir-${ei}"><div class="gm-rir-q">${GM_RIR_Q}</div>`
    +`<div class="gm-rir-opts" role="group" aria-label="${GM_RIR_Q}">${gmRirButtonsHTML(ei,sel,'gm-rir-opt')}</div><div class="gm-rir-help">${GM_RIR_HELP}</div></div>`;
}
// Pinta (o esconde) la pregunta DENTRO del descanso. `ei` = el ejercicio que se acaba de terminar.
function _gmRestRir(ei){
  const box=document.getElementById('gm-rest-rir'); if(!box) return;
  const ex=(ei!=null)?GM.exercises[ei]:null;
  if(!ex||exTrack(ex)!=='peso_reps'||typeof sessionRir!=='function'){ box.hidden=true; box.innerHTML=''; box.dataset.ei=''; return; }
  const sel=sessionRir(GM.routine,ei,ex);
  box.dataset.ei=String(ei);
  box.innerHTML=`<div class="gm-rest-rir-q">${GM_RIR_Q}</div><div class="gm-rest-rir-opts" role="group" aria-label="${GM_RIR_Q}">${gmRirButtonsHTML(ei,sel,'gm-rest-rir-opt')}</div><div class="gm-rest-rir-help">${GM_RIR_HELP}</div>`;
  box.hidden=false;
}
function gmPickRir(ei,n){
  const ex=GM.exercises[ei]; if(!ex||typeof rirSetIndex!=='function') return;
  const si=rirSetIndex(ex);
  const cur=sessionRir(GM.routine,ei,ex);
  setLog(GM.routine.id,ei,si,'rir',cur===n?'':String(n));
  // El entreno guardado se rehace para llevar el dato, SIN volver a celebrar (v681).
  if(typeof resaveSessionPartial==='function') resaveSessionPartial(GM.routine);
  const box=document.getElementById('gm-rest-rir');
  if(box&&!box.hidden&&box.dataset.ei===String(ei)) _gmRestRir(ei);
  _gmKeepAnchor('gm-ex-'+ei,gmRender);
}

// v689 · EL AVISO DE SALTO (docs/plan-barra-rir.md, punto 3; veredicto de Coach Pro y texto de Sofía, 29-sep).
// Suave y sin bloquear: si lo ignora, no pasa nada. La SUBIDA se pregunta al teclear el peso; la BAJADA
// al cerrar el ejercicio, con el tope del día (una primera serie liviana no es un salto: medido, 9 rampas).
// Una vez por ejercicio y por sesión. No sale si ya saltó la confirmación de un peso fuera de rango (v417).
function gmSaltoNoteHTML(ei,ex,cls){
  const st=sessionJump(GM.routine,ei,ex);
  const t=(st&&st.estado==='pregunta'&&typeof jumpText==='function')?jumpText(jumpImplement(ex,DB.exercises),st.prevKg):null;
  if(!t) return '';
  return `<div class="${cls}" id="${cls}-${ei}" role="group" aria-label="${esc(t.q)}">`
    +`<div class="${cls}-q">${esc(t.lead)} <b>${esc(t.q)}</b></div>`
    +`<div class="${cls}-opts"><button type="button" class="${cls}-opt" onclick="gmSaltoResp(${ei},'si')">${esc(t.si)}</button>`
    +`<button type="button" class="${cls}-opt ${cls}-fix" onclick="gmSaltoResp(${ei},'no')">${esc(t.no)}</button></div></div>`;
}
// La subida, al anotar el peso de una serie (lo llama `kgSanityHint` si no saltó otro aviso antes).
function gmSaltoAlAnotar(rid,ei,si){
  try{
    const r=GM.routine, ex=(GM.exercises||[])[ei];
    if(!r||r.id!==rid||!ex||exTrack(ex)!=='peso_reps') return;
    if(sessionJump(r,ei,ex)) return;                          // una vez por ejercicio y por sesión
    const prev=sessionJumpPrev(r,ex); if(!prev) return;
    if(jumpCheck(prev.kg,parseFloat(getLog(rid,ei,si,'kg')),'sube')!=='sube') return;
    if(!jumpImplement(ex,DB.exercises)) return;               // implemento sin pregunta escrita: se calla
    if(setSessionJump(r,ei,ex,'pregunta',prev.kg,si)) _gmKeepAnchor('gm-ex-'+ei,gmRender);
  }catch(_e){}
}
// La bajada, al cerrar el ejercicio: se compara el TOPE del día (la serie más pesada hecha). La llama
// `gmToggleSet` al marcar la serie que lo cierra, en orden o no (el descanso solo se abre en orden).
// Devuelve si quedó una pregunta nueva.
function gmSaltoAlCerrar(ei){
  try{
    const r=GM.routine, ex=(GM.exercises||[])[ei];
    if(!r||!ex||exTrack(ex)!=='peso_reps') return;
    if(sessionJump(r,ei,ex)) return;
    const n=parseInt(ex.sets)||3; let top=0, topSi=0;
    for(let s=0;s<n;s++){ if(!isDone(r.id,ei,s)) continue; const k=parseFloat(getLog(r.id,ei,s,'kg')); if(isFinite(k)&&k>top){ top=k; topSi=s; } }
    const prev=sessionJumpPrev(r,ex); if(!prev) return;
    if(jumpCheck(prev.kg,top,'baja')!=='baja') return;
    if(!jumpImplement(ex,DB.exercises)) return;
    return setSessionJump(r,ei,ex,'pregunta',prev.kg,topSi);
  }catch(_e){}
}
// La misma pregunta DENTRO del descanso (es donde está quieta y mirando, como las reps en reserva).
function _gmRestSalto(ei){
  const box=document.getElementById('gm-rest-salto'); if(!box) return;
  const ex=(ei!=null)?(GM.exercises||[])[ei]:null;
  const h=ex?gmSaltoNoteHTML(ei,ex,'gm-rest-salto-in'):'';
  if(!h){ box.hidden=true; box.innerHTML=''; box.dataset.ei=''; return; }
  box.dataset.ei=String(ei); box.innerHTML=h; box.hidden=false;
}
function gmSaltoResp(ei,r){
  const R=GM.routine, ex=(GM.exercises||[])[ei]; if(!R||!ex) return;
  const st=sessionJump(R,ei,ex); if(!st) return;
  setSessionJump(R,ei,ex,r==='si'?'corte':'visto',st.prevKg,st.si);
  // «Es otra máquina» viaja al entreno guardado, SIN volver a celebrar (v681).
  if(r==='si'&&typeof resaveSessionPartial==='function') resaveSessionPartial(R);
  const box=document.getElementById('gm-rest-salto');
  const enRest=!!(box&&!box.hidden&&box.dataset.ei===String(ei));
  if(enRest) _gmRestSalto(ei);
  // «Lo corrijo» lleva al campo del peso: desde el descanso hay que salir de él para verlo.
  if(r==='no'&&enRest&&typeof gmSkipRest==='function') gmSkipRest();
  _gmKeepAnchor('gm-ex-'+ei,gmRender);
  if(r==='no'&&st.si!=null) setTimeout(()=>{ const f=document.querySelector(`#gm-set-${ei}-${st.si} .gm-sinput[data-field="kg"]`); if(f){ try{ f.focus(); f.select&&f.select(); }catch(_e){} } },enRest?260:40);
}

// v681 · la línea de la barra de UN ejercicio (y sus opciones, si están abiertas). `GM.barOpen`
// vive en memoria y no en el DOM: el guiado repinta entero con cada toque.
function gmBarLine(ei,ex,bkIn,okIn){
  const bk=bkIn!==undefined?bkIn:sessionBarKg(GM.routine,ei,ex);
  const open=GM.barOpen===ei;
  const el=document.createElement('div');
  el.className='gm-bar';
  // v695 · Si todavía no ELIGIÓ la barra de este ejercicio (ni hoy ni en un entreno anterior), se le pregunta
  //   UNA vez, con las opciones a la vista y ninguna marcada: sin la elección el 1RM no le suma la barra
  //   (decisión del PO sobre R17 A2) y casi nadie abre «Cambiar». Un toque y queda para los próximos días.
  const elegida=okIn!==undefined?okIn:((typeof sessionBarConfirmed==='function')?sessionBarConfirmed(GM.routine,ei,ex,bk):true);
  if(!elegida){
    el.classList.add('gm-bar-ask');
    el.innerHTML=`<div class="gm-bar-q" id="gm-bar-q-${ei}">¿Con qué barra lo haces?<span>Se suma a los discos que anotas.</span></div>`
      +`<div class="gm-bar-opts" role="group" aria-labelledby="gm-bar-q-${ei}">`
      +barChoices(ex).map(k=>`<button type="button" class="gm-bar-opt" onclick="gmPickBar(${ei},${k})">${k>0?k+' kg':'Sin barra'}</button>`).join('')
      +`</div>`;
    return el;
  }
  // Sofía (28-sep): «todos» dice que se anota el TOTAL de discos, no los de un lado (un error de mitad
  // del peso que nadie notaría). v714: la casilla ya dice KG, así que esta línea dice QUÉ se anota.
  const txt=bk>0?`Barra de ${bk} kg · anota todos los discos`:'Sin barra · solo cuentan los discos';
  el.innerHTML=`<button type="button" class="gm-bar-btn" aria-expanded="${open}" aria-controls="gm-bar-opts-${ei}"><span>${txt}</span><span class="gm-bar-edit">${open?'Listo':'Cambiar'}</span></button>`
    +(open?`<div class="gm-bar-opts" id="gm-bar-opts-${ei}" role="group" aria-label="¿Cuánto pesa la barra?">`
      +barChoices(ex).map(k=>`<button type="button" class="gm-bar-opt${k===bk?' on':''}" aria-pressed="${k===bk}" onclick="gmPickBar(${ei},${k})">${k>0?k+' kg':'Sin barra'}</button>`).join('')
      +`</div>`:'');
  el.querySelector('.gm-bar-btn').onclick=()=>{ GM.barOpen=open?null:ei; _gmKeepAnchor('gm-ex-'+ei,gmRender); };
  return el;
}
// v714 · el total con barra se reescribe al teclear, sin repintar el guiado (repintar le quitaría el foco).
function gmBarTotal(inp){
  const sub=inp&&inp.parentElement&&inp.parentElement.querySelector('.gm-bar-total');
  if(sub&&typeof barTotalLabel==='function') sub.textContent=barTotalLabel(inp.value||inp.dataset.bsug,inp.dataset.bar); // v844 · `bsug`: el sugerido de la aproximación o el dropset
  // v783 · si es la serie de la tarjeta «En cada lado», la tarjeta sigue al número (vacía = vuelve al gris).
  const row=inp&&inp.closest&&inp.closest('.gm-set-row');
  const m=row&&/^gm-set-(\d+)-(\d+)$/.exec(row.id);
  const card=m&&document.getElementById('gm-lado-'+m[1]);
  if(card&&card.dataset.si===m[2]) gmLadoPaint(card,String(inp.value).trim()!==''?inp.value:inp.dataset.sug);
}
// v783 · LA TARJETA «EN CADA LADO» (auditoría de UX 6-dic, hallazgo 3). Siempre se crea —oculta si no hay número— para
// que al teclear el primer kilo aparezca sin repintar el guiado (repintar le quitaría el foco a la casilla).
function gmLadoCard(ei,si,kg,bar){
  const el=document.createElement('div');
  el.className='gm-lado';
  el.id='gm-lado-'+ei;
  el.dataset.si=String(si);
  el.dataset.bar=String(bar);
  gmLadoPaint(el,kg);
  return el;
}
// v784 · marcar una serie en orden NO repinta el guiado (sale el descanso), así que la tarjeta se quedaba diciendo los
// discos de la serie que ya se hizo (visto en `_verify-discos-lado`: marcada la 1, seguía en «20 + 10» y no en los 100 kg
// de la 2). Marcar o desmarcar la pasa a la PRÓXIMA serie sin marcar de ese ejercicio, con lo que tenga escrito o su
// número gris, igual que al pintar. Sin series pendientes se esconde.
function gmLadoSync(ei){
  const card=document.getElementById('gm-lado-'+ei); if(!card) return;
  const st=(GM.steps||[]).find(s=>s.ei===ei&&!isDone(GM.routine.id,ei,s.si));
  if(!st){ card.dataset.si=''; gmLadoPaint(card,''); return; }
  card.dataset.si=String(st.si);
  const k=document.querySelector(`#gm-set-${ei}-${st.si} [data-field="kg"]`);
  gmLadoPaint(card, k ? (String(k.value).trim()!==''?k.value:k.dataset.sug) : getLog(GM.routine.id,ei,st.si,'kg'));
}
function gmLadoPaint(el,kg){
  const t=(typeof discosPorLadoTexto==='function')?discosPorLadoTexto(kg,el.dataset.bar):null;
  el.hidden=!t;
  el.innerHTML=t?_gmLadoSvg(t.lado)+`<div><div class="gm-lado-t">${esc(t.titulo)}</div><div class="gm-lado-s">${esc(t.sub)}</div></div>`:'';
}
// El dibujo: el pedazo de barra y los discos de UN lado, de adentro hacia afuera, alto según el peso. Los de 2,5 y 1,25
// van en otro color, como en el gimnasio. Más de 8 discos no caben: se dibujan 8 (el texto dice todos). Decorativo.
function _gmLadoSvg(lado){
  const ALTO={20:34,15:29,10:24,5:19,2.5:14,1.25:11};
  const ds=(lado||[]).slice(0,8), w=7, gap=2, x0=12;
  const ancho=x0+ds.length*(w+gap)+10;
  let x=x0, p='';
  ds.forEach(d=>{ const h=ALTO[d]||12; p+=`<rect class="${d<5?'lp ch':'lp'}" x="${x}" y="${(38-h)/2}" width="${w}" height="${h}" rx="1.5"/>`; x+=w+gap; });
  return `<svg width="${ancho}" height="38" viewBox="0 0 ${ancho} 38" aria-hidden="true" focusable="false"><rect class="lb" x="0" y="16.5" width="${ancho}" height="5" rx="2.5"/><rect class="lb" x="${x0-5}" y="11" width="3" height="16" rx="1"/>${p}</svg>`;
}
function gmPickBar(ei,kg){
  const ex=GM.exercises[ei]; if(!ex) return;
  setSessionBar(GM.routine,ei,ex,kg);
  GM.barOpen=null;
  // Si ya marcó series, el entreno guardado se rehace para que lleve la barra nueva.
  if(typeof resaveSessionPartial==='function') resaveSessionPartial(GM.routine);
  _gmKeepAnchor('gm-ex-'+ei,gmRender);
}

// Mostrar/ocultar los "Sets de calentamiento" (aproximación) de UN ejercicio desde el guiado.
// Comparte la clave wshow_<rid>_<ei> y exWarmShown con la clásica; re-renderiza el guiado (la
// clásica usa toggleExWarm→renderClientExList). Añadido tras el reporte de Camilo (guiado default).
function gmToggleExWarm(ei){
  if(!GM.routine) return;
  localStorage.setItem(`wshow_${GM.routine.id}_${ei}`, exWarmShown(GM.routine,ei)?'0':'1');
  // Anclado en SU tarjeta: lo que se abre queda donde el dedo lo tocó (v572).
  _gmKeepAnchor('gm-ex-'+ei,gmRender);
}

// Fila auxiliar del guiado (calentamiento/dropset): NO entra en GM.steps ni dispara
// descanso. El usuario la marca manualmente; no toca volumen/récords (token w0/d0).
// v844 · `bar` (la barra que ELIGIÓ): debajo del peso va el total con la barra, y si toca con la barra sola la casilla dice «barra».
function gmAuxRowHTML(ei,ex,tok,kind,num,sug,repsPh,bar){
  const done=isDone(GM.routine.id,ei,tok);
  const g=f=>getLog(GM.routine.id,ei,tok,f);
  const ro=done?'readonly':'';
  const rid=`gm-aux-${ei}-${tok}`, cid=`gm-auxchk-${ei}-${tok}`;
  return `<div class="gm-set-row gm-peso gm-${kind}${done?' set-done':''}" id="${rid}">
    <div class="gm-set-num ${kind}">${num}</div>
    <div><input class="gm-sinput" data-field="kg" inputmode="decimal" type="number" step="0.5" min="0" placeholder="${sug?('~'+sug):sug===0?'barra':'kg'}" value="${g('kg')}" ${ro}${bar?` data-bar="${bar}" data-bsug="${sug??''}"`:''} oninput="setLog('${GM.routine.id}',${ei},'${tok}','kg',this.value)${bar?';gmBarTotal(this)':''}"><div class="gm-sinput-label">${kind==='warm'?'KG · CALENT.':_esAsistida(ex)?'AYUDA · DROP':'KG · DROP'}</div>${bar?`<div class="gm-bar-total">${esc(barTotalLabel(g('kg')||sug,bar))}</div>`:''}</div>
    <div><input class="gm-sinput" data-field="reps" inputmode="numeric" type="number" min="1" placeholder="${repsPh}" value="${g('reps')}" ${ro} oninput="setLog('${GM.routine.id}',${ei},'${tok}','reps',this.value)"><div class="gm-sinput-label">${(typeof repsRotulo==='function'?repsRotulo(ex):'reps').toUpperCase()}</div></div>
    <button class="gm-check ${kind}${done?' checked':''}" id="${cid}" aria-label="Marcar ${kind==='warm'?'calentamiento':'dropset'} como hecho" onclick="gmToggleAux(${ei},'${tok}','${rid}','${cid}')">${done?'✓':'○'}</button>
  </div>`;
}
// Marca/desmarca una fila auxiliar (calentamiento/dropset) sin avanzar el paso activo
// ni lanzar el cronómetro de descanso.
function gmToggleAux(ei,tok,rid,cid){
  const done=isDone(GM.routine.id,ei,tok);
  const row=document.getElementById(rid), chk=document.getElementById(cid);
  const inps=row?row.querySelectorAll('.gm-sinput[data-field]'):[];
  if(!done){
    inps.forEach(inp=>setLog(GM.routine.id,ei,tok,inp.dataset.field,inp.value));
    setDone(GM.routine.id,ei,tok,true);
    if(navigator.vibrate)navigator.vibrate(30);
    if(row)row.classList.add('set-done');
    if(chk){chk.classList.add('checked');chk.textContent='✓';_gmPop(chk);}
    inps.forEach(inp=>inp.readOnly=true);
    toast(tok===WARM_SI?'🔥 Calentamiento listo':'🔻 Dropset al fallo, ¡bien!');
  } else {
    setDone(GM.routine.id,ei,tok,false);
    if(row)row.classList.remove('set-done');
    if(chk){chk.classList.remove('checked');chk.textContent='○';}
    inps.forEach(inp=>inp.readOnly=false);
  }
}

// 🔴 Aviso de peso que desentona, EN EL MOMENTO DE ANOTAR (2026-08-03). Nace de un caso real:
// una asesorada tiene 200 kg × 12 en peso muerto piernas rígidas en 5 fechas, con sus otras dos
// series del mismo día en 20 kg — un cero de más. Ese fantasma le bloqueó el récord para
// siempre, le infló la gráfica ×4 y envenenó el peso que la app le sugiere.
// AVISA, NO BLOQUEA (decisión del PO): un día pesado de verdad se anota igual, solo confirma.
// Va en `onchange` y no en `oninput` — si no, avisaría al teclear el «2» de «200».
// Mejor marca de esta persona en ESE ejercicio, y su mejor marca global. Salen de sus récords
// (`ax_pr`), que es donde vive «lo máximo que ha levantado». Si el récord estaba mal anotado, el
// coach ya puede corregirlo (v457) y el tope se corrige con él.
function _kgBests(exId){
  const prs=(typeof DB!=='undefined'&&DB.prs&&DB.prs[CUR.clientId])||{};
  let ex=0, glob=0;
  Object.entries(prs).forEach(([k,p])=>{
    if(!p||(p.unit||'kg')!=='kg')return;
    const v=parseFloat(p.val!=null?p.val:p.kg)||0;
    if(v>glob)glob=v;
    if(exId&&k===exId&&v>ex)ex=v;
  });
  return {ex,glob};
}
// 🔴 «No se lo acepta hasta que lo confirme» (decisión del PO). El valor se BORRA del campo
// mientras decide: si se quedara puesto y la persona ignora el modal, el 800 entra igual — y el
// candado sería decorativo. Al confirmar se vuelve a escribir tal cual.
// `el` es el propio input, que llega desde el `onchange` (`this`). Se pasa en vez de buscarlo por
// selector: las celdas del guiado no tienen id ni clave propia, y un selector inventado habría
// fallado en silencio dejando el valor puesto — o sea, un candado que no cierra.
let _kgConf=null;
function kgConfirmGuard(rid, ei, si, el){
  try{
    if(typeof kgNeedsConfirm!=='function') return false;
    const ex=(GM.exercises||[])[ei]; if(!ex) return false;
    const v=getLog(rid,ei,si,'kg');
    const n=parseFloat(v); if(!isFinite(n)||n<=0) return false;
    const b=_kgBests(ex.id);
    if(!kgNeedsConfirm(n,b.ex,b.glob)) return false;
    _kgConf={rid,ei,si,val:v,el:el||null};
    setLog(rid,ei,si,'kg','');                 // fuera del campo mientras decide
    if(el)el.value='';
    const t=document.getElementById('kgconf-txt');
    if(t)t.innerHTML=b.ex>0
      ? `Anotaste <b>${esc(String(n))} kg</b> en <b>${esc(ex.name||'este ejercicio')}</b>, y tu mejor marca ahí es de <b>${esc(String(b.ex))} kg</b>.<br><br>Si de verdad fue así, confírmalo y seguimos.`
      : `Anotaste <b>${esc(String(n))} kg</b> en <b>${esc(ex.name||'este ejercicio')}</b>, que es la primera vez que lo registras.<br><br>Si de verdad fue así, confírmalo y seguimos.`;
    om('m-kgconf');
    return true;
  }catch(_e){ return false; }
}
function kgConfOk(){
  if(!_kgConf){ cm('m-kgconf'); return; }
  const {rid,ei,si,val,el}=_kgConf;
  setLog(rid,ei,si,'kg',val);
  if(el)el.value=val;
  _kgConf=null; cm('m-kgconf');
}
function kgConfCorregir(){
  const f=_kgConf; _kgConf=null; cm('m-kgconf');
  if(f&&f.el){ try{ f.el.focus(); }catch(_e){} }
}
function kgSanityHint(rid, ei, si, el){
  try{
    // El tope relativo va PRIMERO: si hay que confirmar, el aviso blando sobra.
    if(kgConfirmGuard(rid,ei,si,el)) return;
    if(typeof kgOutlier!=='function') return;
    const kgs=[]; let mio=-1;
    for(let k=0;k<12;k++){
      const v=getLog(rid,ei,k,'kg');
      if(v==='' || v==null) continue;
      if(String(k)===String(si)) mio=kgs.length;
      kgs.push(v);
    }
    if(mio<0) return;
    if(kgOutlier(kgs,mio)){
      const v=getLog(rid,ei,si,'kg');
      toast('¿'+v+' kg? Revisa el número — tus otras series de hoy van mucho más abajo');
      return;   // v689: con ese aviso ya puesto, el del salto sobra
    }
    gmSaltoAlAnotar(rid,ei,si);
  }catch(_e){}
}

// v593 · El mismo aviso, para las REPETICIONES. Nace de un caso real: Luisa anotó `10 / 110` en
// Dead Bug dos días distintos (su plan dice 2×10) y ese 110 se convirtió en su récord — con lo
// que ese ejercicio le quedaba imposible de superar. Avisa y deja seguir, como el de los kilos:
// quien sabe si hizo 110 repeticiones es ella, no la app.
function repsSanityHint(rid, ei, si, el){
  try{
    if(typeof repsOutlier!=='function') return;
    const reps=[]; let mio=-1;
    for(let k=0;k<12;k++){
      const v=getLog(rid,ei,k,'reps');
      if(v==='' || v==null) continue;
      if(String(k)===String(si)) mio=reps.length;
      reps.push(v);
    }
    if(mio<0) return;
    if(repsOutlier(reps,mio)){
      const v=getLog(rid,ei,si,'reps');
      // v611: el aviso nombra lo que la persona está contando (pasos en el granjero), o pregunta
      // por unas «repeticiones» que su propia pantalla no le está pidiendo.
      const _u=(typeof repsUnitOf==='function'&&GM&&GM.exercises)?repsUnitOf(GM.exercises[ei]):'reps';
      toast('¿'+v+' '+(_u==='reps'?'repeticiones':_u)+'? Revisa el número — tus otras series de hoy van mucho más abajo');
    }
  }catch(_e){}
}

// v814 · la casilla de REPS nace EN BLANCO, sin número de referencia (decisión del dueño, 18-dic). Hasta v813 traía
// lo de la última vez (`gmRepsDefault`, v752) y la gente tocaba «hecho» sin mirarla: la serie quedaba con reps que no hizo.
// La meta de hoy sigue ARRIBA, en la línea del plan o «🎯 Haz de X a Y repeticiones» (v812/v813), nunca dentro de la casilla.
// Sin número escrito la serie NO se marca: `_gmPideReps` (abajo) enfoca la casilla y lo pide.

// Celdas de input del modo guiado SEGÚN la modalidad (espeja el flujo clásico):
// peso_reps → KG+REPS · reps → REPS · tiempo → SEG+▶crono · cardio → MIN+KM.
function gmSetCellsHTML(track, ex, ei, si, done, gmSug, lastre, barSum){
  const ro=done?'readonly':'';
  // v611: el rótulo de la casilla de repeticiones lo dice el ejercicio, no la modalidad — el
  // granjero cuenta PASOS. Una sola fuente (`repsUnitOf`) para las tres ramas que la pintan.
  // v784 · y en los de un lado, cómo se cuenta: «REPS POR PIERNA», «REPS EN TOTAL» (`repsRotulo`, la misma fuente).
  const RL=(typeof repsRotulo==='function'?repsRotulo(ex):(typeof repsUnitOf==='function'?repsUnitOf(ex):'reps')).toUpperCase();
  const g=f=>getLog(GM.routine.id,ei,si,f);
  // v714 · `B` (solo peso con barra ELEGIDA): la casilla del peso lleva debajo el total con la barra y
  // las dos casillas se alinean arriba, para que REPS no baje cuando aparece esa línea.
  const cell=(f,attrs,ph,val,label,span,B)=>`<div${span?' style="grid-column:2/4"':''}${B?' class="gm-scell-top"':''}>
    <input class="gm-sinput" data-field="${f}" inputmode="${(f==='kg'||f==='dist')?'decimal':'numeric'}" ${attrs} placeholder="${ph}" value="${val}" ${ro}${B&&B.bar!=null?` data-bar="${B.bar}"`:''}
      oninput="setLog('${GM.routine.id}',${ei},${si},'${f}',this.value)${B&&B.bar!=null?';gmBarTotal(this)':''}"${f==='kg'?` onchange="kgSanityHint('${GM.routine.id}',${ei},${si},this)"`:(f==='reps'?` onchange="repsSanityHint('${GM.routine.id}',${ei},${si},this)"`:'')}>
    <div class="gm-sinput-label">${label}</div>${B&&B.bar!=null?`<div class="gm-bar-total">${esc(barTotalLabel(val,B.bar))}</div>`:''}</div>`;
  // Peso corporal con lastre activo: celda KG (peso añadido) + REPS, igual que la clásica
  // (mismo campo 'kg' → entra al volumen). Sin lastre: solo REPS a lo ancho.
  if(track==='reps'&&lastre) return cell('kg','type="number" step="0.5" min="0"','lastre',g('kg'),'LASTRE',false)+cell('reps','type="number" min="1"','',g('reps'),RL,false);
  if(track==='reps') return cell('reps','type="number" min="1"','',g('reps'),RL,true);
  if(track==='tiempo') return cell('secs','type="number" min="0"',holdSecsOf(ex),g('secs')||holdSecsOf(ex),'SEG',false)
    +gmTiempoBotonHTML(ei,si,done); // v790 · un solo botón: cuenta y marca
  if(track==='cardio') return cell('min','type="number" min="0"','min',g('min')||ex.reps,'MIN',false)+cell('dist','type="number" min="0" step="0.1"','km',g('dist'),'KM',false);
  // v681: con barra se escriben los DISCOS. v714 (el PO, 19-oct: el rótulo «DISCOS» confundía; eligió la
  // opción C): la casilla dice KG como en todo lo demás y debajo va el total con la barra — «60» con barra
  // de 15 → «75 kg con barra». Si se le coló la barra al número, el total le sale raro y se da cuenta.
  // Sin barra elegida no hay total: la línea de arriba se la está preguntando.
  const B=(barSum!=null&&typeof barTotalLabel==='function')?{bar:barSum}:null;
  // v772 · el número gris viaja en `data-sug` (crudo, sin separador de miles): `gmLogRow` lo guarda si la persona no escribe kilos.
  const _gris=(typeof kgSugeridoGris==='function')?kgSugeridoGris(ex.defaultKg,gmSug):null;
  return cell('kg','type="number" step="0.5" min="0"'+(_gris!=null?' data-sug="'+_gris+'"':''),ex.defaultKg||(gmSug?fmtMiles(gmSug):'kg'),g('kg'),'KG',false,B)+cell('reps','type="number" min="1"','',g('reps'),RL,false,B&&{});
}

// v814 · ¿falta escribir las reps de esta serie? Si falta: enfoca la casilla, la marca en rojo, lo dice y devuelve
// true (quien llama NO marca la serie). Solo mira la casilla de REPS de una serie normal; kilos, segundos, cardio,
// calentamiento y dropset siguen como estaban. Ya marcada (readonly) no se pregunta.
function _gmPideReps(ei, si){
  const row=document.getElementById(`gm-set-${ei}-${si}`);
  const inp=row?row.querySelector('.gm-sinput[data-field="reps"]'):null;
  if(!inp||inp.readOnly||!repsFaltan(inp.value)) return false;
  inp.classList.remove('gm-falta'); void inp.offsetWidth; inp.classList.add('gm-falta');
  inp.addEventListener('input',()=>inp.classList.remove('gm-falta'),{once:true});
  try{ inp.focus({preventScroll:false}); }catch(_e){ inp.focus(); }
  if(navigator.vibrate)navigator.vibrate(30); // toque de dedo (≤40 ms, v703): no es un aviso
  toast('✍️ Escribe cuántas repeticiones hiciste');
  if(typeof a11ySay==='function') a11ySay('Escribe cuántas repeticiones hiciste para marcar la serie.');
  return true;
}
// Registra los inputs (cualquier modalidad) de una serie del guiado y los bloquea.
function gmLogRow(ei, si){
  const ex=GM.exercises[ei];
  // v717 · el cardio no tiene fila por serie: sus casillas viven en su tarjeta (gmRenderCardio).
  if(exTrack(ex)==='cardio'){ gmLogCardio(ei, null); return; }
  const row=document.getElementById(`gm-set-${ei}-${si}`);
  if(!row) return;
  const inps=row.querySelectorAll('.gm-sinput[data-field]');
  inps.forEach(inp=>{
    let v=inp.value;
    // v814 · las reps NO se rellenan: sin número la serie ni llega aquí (`_gmPideReps`).
    // v772 · kilos vacíos con un número gris → se guarda ESE número (la serie sin kilos no cuenta para subir ni para el récord).
    if(inp.dataset.field==='kg'){ const _k=kgAGuardar(v,inp.dataset.sug); if(_k!=null){ v=_k; inp.value=_k; if(inp.dataset.bar!=null&&typeof gmBarTotal==='function') gmBarTotal(inp); } }
    setLog(GM.routine.id, ei, si, inp.dataset.field, v);
    inp.readOnly=true;
  });
}
// v717 · anota los minutos del cardio al cerrarlo (antes solo al teclear: la casilla mostraba el
// último o el objetivo y el historial guardaba vacío). `secsRan` = lo que corrió el cronómetro;
// null = se cerró con «✓ Completar» y vale lo que dice la casilla. Regla en `cardioLoggedMin`.
function gmLogCardio(ei, secsRan){
  const ex=GM.exercises[ei], rid=GM.routine.id;
  const inp=document.getElementById(`gm-cardio-min-${ei}`);
  const min=cardioLoggedMin(secsRan, inp&&inp.value, ex&&ex.reps);
  if(min!=null) setLog(rid, ei, 0, 'min', String(min));
  const km=document.getElementById(`gm-cardio-km-${ei}`);
  if(km&&km.value) setLog(rid, ei, 0, 'dist', km.value);
}

// Cronómetro de isométrico en el guiado: cuenta regresiva en el overlay y, al
// terminar, marca la serie (clic en el check) → registra los segundos y avanza.
// El overlay pasa a ÁMBAR (clase gm-hold) y el botón de abajo dice "⏹ Cancelar":
// mientras aguantas NO es un descanso y cancelar no marca nada (reporte 2026-07-02).
function _gmEndHoldUI(){
  GM.holding=null;
  const overlay=document.getElementById('gm-rest-overlay');
  if(!overlay)return;
  overlay.classList.remove('gm-hold','gm-cardio');
  const sk=overlay.querySelector('.gm-rest-skip'); if(sk)sk.textContent='⏩ Saltar descanso';
}
function gmHoldTimer(ei, si, secs){
  if(!secs || secs<1){ toast('⏱ Pon los segundos a aguantar y vuelve a tocar Empezar'); return; }
  if(GM.restTimer){ clearInterval(GM.restTimer); GM.restTimer=null; }
  reqWake();
  GM.holding={ei,si};
  const overlay=document.getElementById('gm-rest-overlay');
  const secEl=document.getElementById('gm-rest-sec');
  const arc=document.getElementById('gm-rest-arc');
  const titleEl=document.getElementById('gm-rest-title');
  const lblEl=overlay.querySelector('.gm-rest-lbl');
  const nextEl=document.getElementById('gm-rest-next');
  const breEl=document.getElementById('gm-rest-breath');
  _gmRestRir(null); // v682: el mismo recuadro sirve a la plancha y al cardio — ahí no se pregunta
  _gmRestSalto(null);   // v689 · la plancha: ahí no hay salto que preguntar
  if(breEl) breEl.style.display='none';
  if(nextEl) nextEl.textContent='';
  if(titleEl) titleEl.textContent='💪 ¡Aguanta la posición!';
  if(lblEl) lblEl.textContent='segundos'; // v790 · la frase larga se salía del aro; «se marca sola» lo dice la nota bajo las series
  overlay.classList.add('gm-hold');
  const sk=overlay.querySelector('.gm-rest-skip'); if(sk)sk.textContent='⏹ Cancelar sin marcar la serie';
  const C=439.8;
  overlay.classList.remove('hidden','gm-rest-paused'); GM.restPaused=false;
  _gmSetSec(secEl,secs);
  arc.style.transition='none'; arc.style.strokeDashoffset='0';
  setTimeout(()=>{ arc.style.transition='stroke-dashoffset 1s linear'; },50);
  const endAt=Date.now()+secs*1000; // conteo por timestamp absoluto (robusto a iOS bloqueado)
  let left=secs;
  GM.restTimer=setInterval(()=>{
    left=Math.max(0,Math.round((endAt-Date.now())/1000));
    _gmSetSec(secEl,left); secEl.classList.remove('tick'); void secEl.offsetWidth; secEl.classList.add('tick');
    arc.style.strokeDashoffset=C*((secs-left)/secs);
    if(left>0&&left<=5) playRestTick();
    if(left<=0){
      clearInterval(GM.restTimer); GM.restTimer=null;
      _gmEndHoldUI();
      overlay.classList.add('hidden'); relWake(); playRestEndBeep();
      _gmMarcarSerie(ei,si);
    }
  },1000);
}
// v790 · el botón de la serie por tiempo (`serieTiempoBoton`, avi-core) y cómo se marca sin el círculo de marcar.
function gmTiempoBotonHTML(ei,si,done){
  const b=serieTiempoBoton(si,done);
  return `<button type="button" class="gm-timer-go${b.hecha?' hecha':''}" id="gm-go-${ei}-${si}" aria-label="${esc(b.aria)}">${esc(b.t)}</button>`;
}
function _gmGoSync(ei,si){
  const go=document.getElementById(`gm-go-${ei}-${si}`); if(!go) return;
  const b=serieTiempoBoton(si,isDone(GM.routine.id,ei,si));
  go.textContent=b.t; go.setAttribute('aria-label',b.aria); go.classList.toggle('hecha',b.hecha);
}
// Marca la serie como la marcaba el círculo: con su paso, para que si es el paso en curso arranque el descanso.
function _gmMarcarSerie(ei,si){
  if(isDone(GM.routine.id,ei,si)) return;
  gmToggleSet(ei,si,GM.steps.findIndex(s=>s.ei===ei&&s.si===si));
}
// «✓ Ya la hice» en el recuadro de la plancha: la terminó antes o la hizo sin mirar el conteo.
function gmHoldYa(){
  const h=GM.holding; if(!h) return;
  if(GM.restTimer){ clearInterval(GM.restTimer); GM.restTimer=null; }
  _gmEndHoldUI();
  const overlay=document.getElementById('gm-rest-overlay'); if(overlay) overlay.classList.add('hidden');
  relWake();
  _gmMarcarSerie(h.ei,h.si);
}

// Tarjeta de intervalos HIIT dentro del modo guiado (trabajo/descanso × rondas).
// IDs propios `gm-hiit-*` para NO chocar con la tarjeta HIIT del flujo clásico que
// vive detrás del overlay (ambas con el mismo ei → getElementById tomaba la oculta).
// 🔴 v810 · EL HIIT VIVE EN `GM.hiitRun`, NO EN LA TARJETA. Auditoría R25 (A1, H2): con el HIIT corriendo, cualquier
// `gmRender` (abrir otro ejercicio, «Me duele», calentamiento, barra, RIR, plegar) recreaba la tarjeta en «Listo para
// empezar · ▶ Iniciar HIIT» y el reloj seguía pintando en los nodos VIEJOS; tocar «Iniciar» borraba las rondas hechas.
// Ahora la fase, la ronda y el fin de fase viven en `GM.hiitRun` (válido solo mientras `GM.hiit` corre), la tarjeta se
// pinta DESDE ahí y el tick busca los nodos por id cada vez. «Iniciar» no existe mientras corre.
function gmRenderHiit(setsEl, ei, ex, sets){
  const cfg=hiitCfg(ex);
  const done=Array.from({length:sets},(_,si)=>isDone(GM.routine.id,ei,si)).filter(Boolean).length;
  const run=(GM.hiit&&GM.hiitRun&&GM.hiitRun.ei===ei)?GM.hiitRun:null;
  const left=run?Math.max(0,Math.round((run.phaseEnd-Date.now())/1000)):0;
  const card=document.createElement('div');
  card.style.cssText='padding:16px;text-align:center;background:var(--bg);border-radius:12px';
  card.innerHTML=`
    <div style="font-size:12px;color:var(--t2);margin-bottom:10px;font-family:'JetBrains Mono',monospace">${cfg.work}s 🔥 · ${cfg.rest}s 😌 · ${sets} rondas</div>
    <div id="gm-hiit-disp-${ei}" style="font-size:46px;font-weight:800;font-family:'JetBrains Mono',monospace;line-height:1">${run?String(left).padStart(2,'0'):(done>=sets?'✓':cfg.work)}</div>
    <div id="gm-hiit-phase-${ei}" style="font-size:14px;font-weight:700;margin:4px 0;color:${run?(run.phase==='work'?'var(--rdt)':'var(--gt)'):'var(--t3)'}">${run?(run.phase==='work'?'🔥 TRABAJO':'😌 DESCANSO'):(done>=sets?'¡Completado!':'Listo para empezar')}</div>
    <div id="gm-hiit-rounds-${ei}" style="font-size:12px;color:var(--t2);margin-bottom:12px">Ronda ${run?Math.min(run.round+1,run.rounds):Math.min(done+1,sets)} de ${run?run.rounds:sets}</div>
    <button class="btn bp" id="gm-hiit-btn-${ei}" style="width:100%">${run?'⏹ Detener':(done>=sets?'▶ Reiniciar':'▶ Iniciar HIIT')}</button>`;
  setsEl.appendChild(card);
  card.querySelector(`#gm-hiit-btn-${ei}`).onclick=run?(()=>gmStopHiit()):(()=>gmStartHiit(ei,sets,cfg.work,cfg.rest));
}
// Pinta el HIIT en curso DESDE `GM.hiitRun`, buscando los nodos por id cada vez (la tarjeta puede haberse recreado).
function _gmHiitPintar(){
  const r=GM.hiitRun; if(!r) return;
  const disp=document.getElementById(`gm-hiit-disp-${r.ei}`), phaseEl=document.getElementById(`gm-hiit-phase-${r.ei}`);
  const roundsEl=document.getElementById(`gm-hiit-rounds-${r.ei}`), btn=document.getElementById(`gm-hiit-btn-${r.ei}`);
  if(disp) disp.textContent=String(r.left).padStart(2,'0');
  if(phaseEl){ phaseEl.textContent=r.phase==='work'?'🔥 TRABAJO':'😌 DESCANSO'; phaseEl.style.color=r.phase==='work'?'var(--rdt)':'var(--gt)'; }
  if(roundsEl) roundsEl.textContent=`Ronda ${Math.min(r.round+1,r.rounds)} de ${r.rounds}`;
  if(btn){ btn.textContent='⏹ Detener'; btn.onclick=()=>gmStopHiit(); }
}
function gmStartHiit(ei, rounds, work, rest){
  if(GM.hiit&&GM.hiitRun&&GM.hiitRun.ei===ei) return;   // v810: corriendo, «Iniciar» no reinicia ni borra las rondas
  if(GM.hiit){ clearInterval(GM.hiit); GM.hiit=null; }
  for(let s=0;s<rounds;s++) setDone(GM.routine.id,ei,s,false);
  reqWake();
  if(!document.getElementById(`gm-hiit-disp-${ei}`)) return;
  // fin de la fase actual por timestamp (robusto a iOS bloqueado)
  GM.hiitRun={ei,rounds,work,rest,round:0,phase:'work',left:work,phaseEnd:Date.now()+work*1000};
  _gmHiitPintar(); playRestTick();
  gmUpdateProgress(); updateClientProgress(GM.routine);
  GM.hiit=setInterval(()=>{
    const r=GM.hiitRun; if(!r) return;
    r.left=Math.max(0,Math.round((r.phaseEnd-Date.now())/1000));
    if(r.left>0&&r.left<=3) playRestTick();
    if(r.left<=0){
      if(r.phase==='work'){
        setDone(GM.routine.id,ei,r.round,true); r.round++;
        gmUpdateProgress(); updateClientProgress(GM.routine);
        if(r.round>=rounds){
          const d=document.getElementById(`gm-hiit-disp-${ei}`), p=document.getElementById(`gm-hiit-phase-${ei}`), q=document.getElementById(`gm-hiit-rounds-${ei}`);
          if(d) d.textContent='✓'; if(p){ p.textContent='¡Completado!'; p.style.color='var(--gt)'; } if(q) q.textContent=`${rounds}/${rounds} rondas`;
          clearInterval(GM.hiit); GM.hiit=null; GM.hiitRun=null; relWake(); playRestEndBeep();
          gmAfterHiit(ei); return;
        }
        r.phase='rest'; r.left=rest; r.phaseEnd=Date.now()+rest*1000; playRestEndBeep();
      } else { r.phase='work'; r.left=work; r.phaseEnd=Date.now()+work*1000; playRestEndBeep(); }
    }
    _gmHiitPintar();
  },1000);
}
function gmStopHiit(){
  if(GM.hiit){ clearInterval(GM.hiit); GM.hiit=null; }
  GM.hiitRun=null;
  relWake();
  gmRender(); // vuelve la tarjeta al estado actual
}
// Tras completar un HIIT en el guiado: sincroniza progreso, avanza y refresca.
function gmAfterHiit(ei){
  if(document.getElementById('guided-mode').classList.contains('hidden')) return;
  gmUpdateProgress(); updateClientProgress(GM.routine);
  let next=GM.currentStep;
  while(next<GM.steps.length && isDone(GM.routine.id, GM.steps[next].ei, GM.steps[next].si)) next++;
  GM.currentStep=next;
  gmRender();
  if(GM.currentStep>=GM.steps.length){ setTimeout(()=>{ closeGuidedMode(); checkAndShowCongrats(GM.routine); }, 500); }
  else { _gmDeferScrollToCurrent(100); }
}

// ── Tarjeta de CARDIO del guiado (pedido Camilo 2026-07-06): pones los minutos (y km
// opcional), das ▶ Empezar y corre una cuenta regresiva fullscreen que AVISA al llegar
// a 0 (pitido + vibración) y marca la sesión sola. Como es larga (ej. 20 min), SÍ se
// puede minimizar al banner flotante (a diferencia de la plancha, v245): tocar a un
// lado o dar atrás la esconde y el conteo sigue.
function gmRenderCardio(setsEl, ei, ex, sets){
  const rid=GM.routine.id;
  const done=Array.from({length:sets},(_,si)=>isDone(rid,ei,si)).filter(Boolean).length;
  const g=f=>getLog(rid,ei,0,f);
  const card=document.createElement('div');
  card.style.cssText='padding:16px;text-align:center;background:var(--bg);border-radius:12px';
  // 🔴 v810 · con ESTE cardio corriendo (minimizado), la tarjeta lo dice y su botón vuelve a abrir la pantalla del
  // cardio; antes seguía con «▶ Empezar» y tocarlo lo REINICIABA (14:56 → 19:59; auditoría R25, H4).
  if(GM.holding&&GM.holding.cardio&&GM.holding.ei===ei&&GM.restTimer){
    const left=GM.restPaused?(GM.restFrozen||0):Math.max(0,Math.round(((GM.restEndAt||Date.now())-Date.now())/1000));
    card.innerHTML=`
    <div style="font-size:12px;color:var(--t2);margin-bottom:6px">🚴 Tu cardio está en marcha</div>
    <div id="gm-cardio-left-${ei}" style="font-size:40px;font-weight:800;font-family:'JetBrains Mono',monospace;line-height:1">${_gmFmtSec(left)}</div>
    <div style="font-size:12px;color:var(--t2);margin:4px 0 12px">te avisamos al llegar a 0</div>
    <button class="btn bp" id="gm-cardio-btn-${ei}" style="width:100%" onclick="gmExpandRest()">Ver el cardio</button>`;
    setsEl.appendChild(card);
    return;
  }
  card.innerHTML=`
    <div style="display:flex;gap:10px;justify-content:center;margin-bottom:12px">
      <div style="flex:1;max-width:110px"><input id="gm-cardio-min-${ei}" class="gm-sinput" type="number" min="1" inputmode="numeric" placeholder="min" value="${g('min')||ex.reps||20}" ${done>=sets?'readonly':''} oninput="setLog('${rid}',${ei},0,'min',this.value)"><div class="gm-sinput-label">MINUTOS</div></div>
      <div style="flex:1;max-width:110px"><input id="gm-cardio-km-${ei}" class="gm-sinput" type="number" min="0" step="0.1" inputmode="decimal" placeholder="km" value="${g('dist')||''}" oninput="setLog('${rid}',${ei},0,'dist',this.value)"><div class="gm-sinput-label">KM (OPCIONAL)</div></div>
    </div>
    <button class="btn bp" id="gm-cardio-btn-${ei}" style="width:100%">${done>=sets?'✓ Completado':'▶ Empezar'}</button>
    ${done>=sets?'':'<div style="font-size:11px;color:var(--t3);margin-top:8px">Te avisamos al terminar — puedes ocultar la pantalla y seguir usando la app</div>'}`;
  setsEl.appendChild(card);
  if(done<sets){
    card.querySelector(`#gm-cardio-btn-${ei}`).onclick=()=>{
      const inp=document.getElementById(`gm-cardio-min-${ei}`);
      gmCardioTimer(ei, parseInt(inp&&inp.value)||0, sets);
    };
  }
}
// Cuenta regresiva del cardio (mm:ss). Reusa el overlay del descanso en modo "en curso"
// (ámbar gm-hold) + clase gm-cardio (hint de ocultar visible, tamaño mm:ss). Al llegar
// a 0: pitido + vibración + toast + marca todas las series del bloque y avanza (mismo
// cierre que el HIIT). Cancelar (⏹ o el atrás en fullscreen NO — el atrás minimiza) es
// explícito desde el botón y no marca nada.
function gmCardioTimer(ei, mins, sets){
  if(!mins||mins<1){ toast('⏱ Pon los minutos y vuelve a tocar ▶ Empezar'); return; }
  if(GM.restTimer){ clearInterval(GM.restTimer); GM.restTimer=null; }
  _gmRemoveRestMini();
  reqWake();
  GM.holding={ei,si:0,cardio:true};
  const overlay=document.getElementById('gm-rest-overlay');
  const secEl=document.getElementById('gm-rest-sec');
  const arc=document.getElementById('gm-rest-arc');
  const titleEl=document.getElementById('gm-rest-title');
  const lblEl=overlay.querySelector('.gm-rest-lbl');
  const nextEl=document.getElementById('gm-rest-next');
  const breEl=document.getElementById('gm-rest-breath');
  _gmRestRir(null); // v682: el mismo recuadro sirve a la plancha y al cardio — ahí no se pregunta
  _gmRestSalto(null);   // v689 · el cardio: ahí no hay salto que preguntar
  if(breEl)breEl.style.display='none';
  // v821 · «se marca solo al llegar a 0» se salía del aro (lo mismo que la plancha en v790): en el aro va una
  // palabra y el aviso pasa a la línea de debajo, que en el cardio estaba vacía.
  if(nextEl)nextEl.textContent='El cardio se marca solo al llegar a 0.';
  if(titleEl)titleEl.textContent='🚴 ¡Dale! Cardio en marcha';
  if(lblEl)lblEl.textContent='quedan';
  overlay.classList.add('gm-hold','gm-cardio');
  _gmWireRestMinimize(overlay);
  const sk=overlay.querySelector('.gm-rest-skip'); if(sk)sk.textContent='⏹ Cancelar sin marcar';
  const C=439.8;
  overlay.classList.remove('hidden','gm-rest-paused'); GM.restPaused=false;
  const secs=Math.round(mins*60);
  _gmSetSec(secEl,secs);
  arc.style.transition='none'; arc.style.strokeDashoffset='0';
  setTimeout(()=>{ arc.style.transition='stroke-dashoffset 1s linear'; },50);
  // Estado en GM.restEndAt/restTotal (no en locales) → los botones ⏸ Pausar y +15s del
  // overlay FUNCIONAN durante el cardio (pausa de agua en 20 min es real). Timestamp
  // absoluto: robusto a pantalla bloqueada.
  GM.restTotal=secs; GM.restEndAt=Date.now()+secs*1000;
  const pbtn=document.getElementById('gm-rest-pause');if(pbtn){pbtn.textContent='⏸ Pausar';pbtn.setAttribute('aria-label','Pausar el cardio');}
  let left=secs;
  GM.restTimer=setInterval(()=>{
    if(GM.restPaused)return;
    left=Math.max(0,Math.round((GM.restEndAt-Date.now())/1000));
    _gmSetSec(secEl,left);
    arc.style.strokeDashoffset=C*((GM.restTotal-left)/GM.restTotal);
    const _ms=document.getElementById('gm-rest-mini-sec'); if(_ms)_ms.textContent=_gmFmtSec(left);
    const _cl=document.getElementById(`gm-cardio-left-${ei}`); if(_cl)_cl.textContent=_gmFmtSec(left);   // v810: la tarjeta del cardio minimizado
    if(left>0&&left<=5) playRestTick();
    if(left<=0){
      clearInterval(GM.restTimer); GM.restTimer=null;
      _gmEndHoldUI(); _gmRemoveRestMini();
      overlay.classList.add('hidden'); relWake(); playRestEndBeep();
      if(typeof alertVibrate==='function') alertVibrate([300,120,300]);
      toast('🚴 ¡Cardio completado! Quedó registrado.');
      a11ySay('Cardio completado. Quedó registrado.');
      gmLogCardio(ei, GM.restTotal); // v717 · lo que corrió, con los +15 s
      for(let s=0;s<sets;s++) setDone(GM.routine.id,ei,s,true);
      gmAfterHiit(ei); // sincroniza progreso, avanza y refresca (cierre genérico de bloque)
    }
  },1000);
}

function gmUpdateProgress(){
  const total = GM.steps.length;
  const done = GM.steps.filter(({ei,si}) => isDone(GM.routine.id,ei,si)).length;
  const pct = total ? Math.round(done/total*100) : 0;
  const fill = document.getElementById('gm-prog-fill');
  const pctEl = document.getElementById('gm-prog-pct');
  const lbl = document.getElementById('gm-prog-label');
  if(fill) fill.style.width = pct+'%';
  if(pctEl) pctEl.textContent = pct+'%';
  if(lbl){
    const cur = GM.steps[GM.currentStep];
    lbl.textContent = cur ? `${esc(cur.ex.name)} · Serie ${cur.si+1}/${cur.sets}` : '¡Completado!';
  }
}

function gmUpdateActionBtn(){
  const btn = document.getElementById('gm-action-btn');
  if(!btn) return;
  btn.style.display='';
  if(GM.currentStep >= GM.steps.length){
    // Embebido: "Cerrar entrenamiento" no aplica (es la pantalla de Hoy) → ocultar el botón;
    // las tarjetas en verde + la celebración de fin ya comunican que terminó.
    if(_gmIsEmbedded()){ btn.style.display='none'; return; }
    btn.textContent = '🏆 ¡Listo! Cerrar entrenamiento';
    btn.onclick = () => closeGuidedMode();
    return;
  }
  const {ex, si, sets} = GM.steps[GM.currentStep];
  if(exTrack(ex)==='hiit'){
    btn.textContent = `▶ Inicia el HIIT — ${esc(ex.name)}`;
    btn.onclick = () => { gmScrollToCurrent(); const b=document.getElementById(`gm-hiit-btn-${GM.steps[GM.currentStep].ei}`); if(b) b.click(); };
    return;
  }
  if(exTrack(ex)==='tiempo'){   // v790 · la plancha arranca con su botón: el de abajo hace lo mismo (contar), no marca de una
    btn.textContent = `▶ Empezar serie ${si+1}/${sets} — ${ex.name}`;
    btn.onclick = () => { gmScrollToCurrent(); const st=GM.steps[GM.currentStep]; const b=st&&document.getElementById(`gm-go-${st.ei}-${st.si}`); if(b) b.click(); else gmActionBtn(); };
    return;
  }
  btn.textContent = `✓ Completar serie ${si+1}/${sets} — ${esc(ex.name)}`;
  btn.onclick = () => gmActionBtn();
}

function gmActionBtn(){
  if(GM.currentStep >= GM.steps.length){ closeGuidedMode(); return; }
  const {ei, si, ex} = GM.steps[GM.currentStep];
  if(exTrack(ex)==='hiit'){ toast('▶ Inicia el HIIT con el botón de su tarjeta'); return; } // el HIIT lo maneja su tarjeta de intervalos
  if(_gmPideReps(ei, si)) return; // v814 · sin reps escritas no se marca
  gmLogRow(ei, si); // registra los inputs de la modalidad (kg/reps, reps, secs, min/km)
  setDone(GM.routine.id, ei, si, true);
  if(navigator.vibrate)navigator.vibrate(40);
  const row = document.getElementById(`gm-set-${ei}-${si}`);
  const chk = document.getElementById(`gm-chk-${ei}-${si}`);
  const num = document.getElementById(`gm-snum-${ei}-${si}`);
  if(row){ row.classList.remove('active-set'); row.classList.add('set-done'); }
  if(chk){ chk.classList.add('checked'); chk.textContent='✓';_gmPop(chk); }
  if(num) num.textContent='✓';
  _gmGoSync(ei,si);
  const sets2 = parseInt(ex.sets)||3;
  const exDone = Array.from({length:sets2},(_,s)=>isDone(GM.routine.id,ei,s)).every(Boolean);
  if(exDone){ const c=document.getElementById(`gm-ex-${ei}`);if(c){c.classList.add('done');c.classList.remove('active');}}
  let next = GM.currentStep + 1;
  while(next < GM.steps.length && isDone(GM.routine.id, GM.steps[next].ei, GM.steps[next].si)) next++;
  GM.currentStep = next;
  gmUpdateProgress();
  updateClientProgress(GM.routine);
  if(GM.currentStep >= GM.steps.length){
    gmUpdateActionBtn();
    setTimeout(() => { closeGuidedMode(); checkAndShowCongrats(GM.routine); }, 400);
    return;
  }
  const nextStep = GM.steps[GM.currentStep];
  gmRest(ei, si, nextStep);
  setTimeout(() => _gmPasoSiguiente(nextStep), 100);
}

function gmToggleSet(ei, si, stepIdx){
  const done = isDone(GM.routine.id, ei, si);
  const row=document.getElementById(`gm-set-${ei}-${si}`);
  const chk=document.getElementById(`gm-chk-${ei}-${si}`);
  const num=document.getElementById(`gm-snum-${ei}-${si}`);
  const ex=GM.exercises[ei];
  if(!done){
    if(_gmPideReps(ei,si)) return; // v814 · sin reps escritas no se marca
    gmLogRow(ei,si); // registra los inputs de la modalidad y los bloquea
    setDone(GM.routine.id,ei,si,true);
    // v689 · la serie que CIERRA un ejercicio de peso mira la bajada contra la sesión anterior. En orden, la
    // pregunta sale en el descanso (`_gmRestSalto`); fuera de orden no hay descanso: se pinta en la tarjeta.
    const _enOrden=stepIdx===GM.currentStep;
    const _cierra=exTrack(ex)==='peso_reps'&&Array.from({length:parseInt(ex.sets)||3},(_,s)=>isDone(GM.routine.id,ei,s)).every(Boolean);
    if(_cierra&&gmSaltoAlCerrar(ei)&&!_enOrden) _gmKeepAnchor('gm-ex-'+ei,gmRender);
    if(row){row.classList.add('set-done');row.classList.remove('active-set');}
    if(chk){chk.classList.add('checked');chk.textContent='✓';_gmPop(chk);}
    if(num) num.textContent='✓';
    _gmGoSync(ei,si);
    // Avanzar paso actual y mostrar descanso si era el paso activo
    if(stepIdx === GM.currentStep){
      const sets2=parseInt(ex.sets)||3;
      const exDone=Array.from({length:sets2},(_,s)=>isDone(GM.routine.id,ei,s)).every(Boolean);
      if(exDone){const c=document.getElementById(`gm-ex-${ei}`);if(c){c.classList.add('done');c.classList.remove('active');}}
      let next=GM.currentStep+1;
      while(next<GM.steps.length&&isDone(GM.routine.id,GM.steps[next].ei,GM.steps[next].si))next++;
      GM.currentStep=next;
      if(GM.currentStep>=GM.steps.length){
        gmUpdateProgress();updateClientProgress(GM.routine);gmUpdateActionBtn();
        setTimeout(()=>{closeGuidedMode();checkAndShowCongrats(GM.routine);},400);
        return;
      }
      const nextStep=GM.steps[GM.currentStep];
      gmRest(ei, si, nextStep);
      setTimeout(()=>_gmPasoSiguiente(nextStep),100);
    }
  } else {
    setDone(GM.routine.id,ei,si,false);
    if(row) row.classList.remove('set-done');
    if(chk){chk.classList.remove('checked');chk.textContent='○';}
    if(num) num.textContent=si+1;
    _gmGoSync(ei,si);
    if(row) row.querySelectorAll('.gm-sinput[data-field]').forEach(inp=>inp.readOnly=false);
  }
  gmLadoSync(ei);
  gmUpdateProgress();
  updateClientProgress(GM.routine);
  gmUpdateActionBtn();
}

// ══════════ RESPIRACIÓN (recordatorios durante el entreno) ══════════
// Cue específico para los grandes compuestos (brace/Valsalva); para el resto, un
// default inteligente por TIPO. {s:corto (descanso), l:largo (tarjeta de inicio)}.
// Pedido de Camilo 2026-06-09 — va en el modo guiado (no en la ficha) para que se vea.
const EX_BREATH={
  e13:{s:'Toma aire arriba y aprieta el core; sostenlo al bajar y suéltalo al subir.',l:'Llena el pecho de aire y aprieta el abdomen ANTES de bajar (como si fueras a recibir un golpe). Mantén el aire mientras bajas y suéltalo con fuerza al subir. Ese core firme transfiere la fuerza de las piernas a todo el cuerpo y protege tu espalda.'},
  e70:{s:'Aire y core firme antes de bajar; suelta al subir.',l:'Toma aire y aprieta el abdomen antes de bajar; sostenlo en la bajada y exhala al subir. El core firme estabiliza la columna en cada repetición.'},
  e34:{s:'Llena el aire y aprieta el abdomen ANTES de jalar; exhala arriba.',l:'De pie sobre la barra, llena el aire y aprieta fuerte el abdomen ANTES de jalar. Mantén ese bloque de aire durante toda la subida y exhala solo arriba. Nunca sueltes el aire a mitad del esfuerzo: ahí es donde el core protege la zona lumbar.'},
  e14:{s:'Aire y core antes de bajar; exhala al subir.',l:'Toma aire y aprieta el abdomen antes de empujar la cadera hacia atrás. Mantén el aire mientras bajas sintiendo el femoral y exhala al volver arriba. Espalda siempre recta.'},
  e1:{s:'Inhala al bajar la barra · exhala empujando.',l:'Inhala mientras bajas la barra al pecho con control, aprieta el core y los omóplatos contra el banco, y exhala con fuerza mientras empujas hacia arriba.'},
  e7:{s:'Core firme · exhala al empujar arriba.',l:'Aprieta glúteos y abdomen para no arquear la espalda. Toma aire abajo y exhala al empujar la barra por encima de la cabeza. El core firme evita que la zona lumbar compense.'},
  e22:{s:'Core firme · exhala al subir las mancuernas.',l:'Mantén el abdomen apretado para no arquear la espalda. Inhala abajo y exhala al subir las mancuernas. No aguantes el aire entre repeticiones.'},
  e42:{s:'Exhala empujando la cadera arriba · inhala al bajar.',l:'Toma aire abajo, exhala mientras empujas la cadera hacia arriba apretando el glúteo al tope, e inhala al bajar con control. Costillas abajo, sin arquear la zona lumbar.'},
};
// Reutilizar los cues finos en variantes del mismo patrón
EX_BREATH.e33=EX_BREATH.e58=EX_BREATH.e80=EX_BREATH.e13; // sentadillas
EX_BREATH.e46=EX_BREATH.e50=EX_BREATH.e14;               // bisagra de cadera
EX_BREATH.e43=EX_BREATH.e42;                              // hip thrust
function breathCue(ex){
  if(!ex) return null;
  if(EX_BREATH[ex.id]) return EX_BREATH[ex.id];
  switch(ex.type){
    case 'Compuesto':   return {s:'Aprieta el core y exhala en el esfuerzo.',l:'Toma aire y aprieta el abdomen antes de empezar el movimiento; exhala en la parte de más esfuerzo (cuando empujas o levantas). No aguantes el aire serie tras serie.'};
    case 'Aislamiento': return {s:'Exhala al contraer · inhala al volver.',l:'Exhala cuando haces fuerza (al contraer el músculo) e inhala al volver a la posición inicial. Mantén un ritmo constante, sin contener el aire.'};
    case 'Cardio':      return {s:'Respira rítmico · no aguantes el aire.',l:'Respira de forma rítmica y constante; no contengas el aire. Si te falta el aire, baja el ritmo hasta recuperarte.'};
    case 'HIIT':        return {s:'Respira parejo · recupera en las pausas.',l:'Mantén una respiración rítmica durante el esfuerzo y aprovecha las pausas para respirar profundo y recuperar.'};
    case 'Isométrico':  return {s:'Sigue respirando · NO aguantes el aire.',l:'No contengas la respiración: sigue respirando lento y controlado mientras sostienes la posición.'};
    default:            return {s:'Exhala en el esfuerzo · core activo.',l:'Exhala cuando haces fuerza e inhala al volver. Mantén el core activo durante todo el movimiento y no aguantes el aire.'};
  }
}
// v787 · cómo respirar va en UNA línea bajo el nombre del ejercicio (`breathCue(ex).s`) y «Más» despliega ahí
// mismo la explicación completa (`.l`). Antes era una ventana encima de todo al empezar cada ejercicio, con
// «Empezar» para seguir: un toque más por ejercicio, y tapaba la serie (lote 3 de la auditoría de UX, 11-dic).
function gmRespiraHTML(ei,ex){
  const bc=breathCue(ex); if(!bc) return '';
  return `<div class="gm-respira" id="gm-resp-${ei}">${_gmIco('wind',14,'💨')}<div><b>Respira:</b> <span class="gm-resp-s">${esc(bc.s)}</span><span class="gm-resp-l">${glossarize(bc.l)}</span> <button type="button" class="gm-resp-mas" aria-expanded="false" onclick="gmRespiraMas(${ei})">Más</button></div></div>`;
}
function gmRespiraMas(ei){
  const el=document.getElementById('gm-resp-'+ei); if(!el) return;
  const ab=el.classList.toggle('abierto');
  const b=el.querySelector('.gm-resp-mas'); if(b){ b.textContent=ab?'Menos':'Más'; b.setAttribute('aria-expanded',ab?'true':'false'); }
}

// Plan de descanso tras completar la serie (ei,si). En biserie: si acabas el
// PRIMER ejercicio (rol A) y a la pareja le falta esa ronda → transición SIN
// descanso (pasas al otro ya). Al cerrar la pareja → descanso = el mayor de los dos.
function gmRestPlan(ei, si){
  const info = bisetInfo(GM.exercises, ei);
  if(info.biset && info.role==='a'){
    const pSets = parseInt(GM.exercises[info.partner].sets)||3;
    // Transición sin descanso solo si a la pareja le falta ESTA ronda (si toggleó
    // fuera de orden y ya la hizo, mejor un descanso normal).
    if(si < pSets && !isDone(GM.routine.id, info.partner, si)) return { transition:true, partner: GM.exercises[info.partner] };
  }
  let sec = restForExercise(GM.exercises[ei], GM.routine);
  if(info.biset) sec = Math.max(sec, restForExercise(GM.exercises[info.partner], GM.routine));
  return { transition:false, sec };
}
// Lanza el descanso/transición correcto según el plan de biserie.
// Isométricos INCLUIDOS (v299): al terminar de aguantar (o marcar ✓ a mano) el descanso
// arranca solo, igual que cualquier serie. Antes había un return especial heredado del
// clásico ("el descanso lo decide la persona") y la plancha quedaba muda al llegar a 0
// — reporte recurrente de Camilo, cerrado de raíz el 2026-07-09.
function gmRest(ei, si, nextStep){
  const plan = gmRestPlan(ei, si);
  // v682: si esta serie CERRÓ el ejercicio, el descanso pregunta las reps en reserva de la última.
  const ex=GM.exercises[ei], n=parseInt(ex&&ex.sets)||3;
  const cerro=!!ex && Array.from({length:n},(_,s)=>isDone(GM.routine.id,ei,s)).every(Boolean);
  const rirEi=cerro?ei:null;
  if(plan.transition){
    gmShowRest(BISET_TRANSITION_SEC, nextStep, { title:'🔗 Biserie — ¡sin pausa!', label:'cambia de ejercicio', biset:true, rirEi });
  } else {
    gmShowRest(plan.sec, nextStep, { rirEi });
  }
}
const BISET_TRANSITION_SEC = 12; // respiro mínimo para cambiar de estación en una biserie
// v774 · El descanso se lee en MINUTOS («1:59»), no en segundos sueltos («119»): misma regla que ya tenían el cardio y el
// banner minimizado. `gm-mmss` baja la letra para que el «m:ss» quepa en el círculo (como `.gm-cardio`).
function _gmFmtSec(s){ s=Math.max(0,Math.round(+s||0)); return s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):String(s); }
function _gmSetSec(el,s){ if(!el)return; const t=_gmFmtSec(s); el.textContent=t; el.classList.toggle('gm-mmss',t.indexOf(':')>=0); }
function gmShowRest(secs, nextStep, opts){
  opts=opts||{};
  _gmEndHoldUI(); // por si el overlay venía de un isométrico (clase/label de "aguanta")
  const overlay=document.getElementById('gm-rest-overlay');
  const secEl=document.getElementById('gm-rest-sec');
  const arc=document.getElementById('gm-rest-arc');
  const nextEl=document.getElementById('gm-rest-next');
  const titleEl=document.getElementById('gm-rest-title');
  const lblEl=overlay.querySelector('.gm-rest-lbl');
  if(titleEl) titleEl.textContent = opts.title || '¡Serie completada! 💪';
  if(lblEl) lblEl.textContent = opts.label || 'descanso';
  const C=439.8;
  overlay.classList.remove('hidden','gm-rest-paused');
  _gmRemoveRestMini(); // descanso nuevo siempre arranca a pantalla completa
  _gmWireRestMinimize(overlay);
  _gmSetSec(secEl,secs);
  arc.style.transition='none';
  arc.style.strokeDashoffset='0';
  if(nextStep) nextEl.textContent=`Siguiente: ${nextStep.ex.name} · serie ${nextStep.si+1} de ${nextStep.sets}`;   // v774: textContent no se escapa (salía «&amp;»)
  const breEl=document.getElementById('gm-rest-breath');
  if(breEl){ const bc=nextStep&&breathCue(nextStep.ex); breEl.innerHTML=bc?(_gmIco('wind',12,'💨')+' '+esc(bc.s)):''; breEl.style.display=bc?'block':'none'; }
  _gmRestRir(opts.rirEi!=null?opts.rirEi:null); // v682 (se esconde en cualquier otro descanso)
  _gmRestSalto(opts.rirEi!=null?opts.rirEi:null); // v689: el aviso de salto del ejercicio que se acaba de cerrar
  if(GM.restTimer) clearInterval(GM.restTimer);
  // 🔴 EL DESCANSO ENTRE SERIES ERA EL ÚNICO TIMER SIN CANDADO DE PANTALLA. El HIIT, el
  //    isométrico y el cardio ya lo pedían; éste no — y es el que corre en CADA serie de CADA
  //    entreno. La pantalla se apagaba a mitad del descanso y había que despertarla para anotar.
  reqWake();
  // Reset del estado de pausa/+15s y del botón de pausa (el overlay se reusa entre descansos).
  GM.restPaused=false;GM.restTotal=secs;GM.restEndAt=Date.now()+secs*1000;
  const pbtn=document.getElementById('gm-rest-pause');if(pbtn){pbtn.textContent='⏸ Pausar';pbtn.setAttribute('aria-label','Pausar descanso');}
  // Conteo por timestamp ABSOLUTO (no por ticks): iOS congela los setInterval con la
  // pantalla bloqueada; al volver, el reloj Date.now() ya avanzó y el siguiente tick
  // recalcula y cierra el descanso. Ver [[feedback_avi_timers_ios]] / auditoría 2026-06-21.
  let left=secs;
  setTimeout(()=>{ arc.style.transition='stroke-dashoffset 1s linear'; },50);
  GM.restTimer=setInterval(()=>{
    if(GM.restPaused)return;
    left=Math.max(0,Math.round((GM.restEndAt-Date.now())/1000));
    _gmSetSec(secEl,left);secEl.classList.remove('tick');void secEl.offsetWidth;secEl.classList.add('tick');
    arc.style.strokeDashoffset=C*((GM.restTotal-left)/GM.restTotal);
    const _ms=document.getElementById('gm-rest-mini-sec'); if(_ms)_ms.textContent=_gmFmtSec(left); // banner minimizado en vivo
    if(left>0&&left<=5)playRestTick();
    if(left<=0){
      clearInterval(GM.restTimer);GM.restTimer=null;
      overlay.classList.remove('gm-rest-paused');
      overlay.classList.add('hidden');
      _gmRemoveRestMini();
      relWake();
      playRestEndBeep();
      a11ySay('Descanso terminado. Empieza la siguiente serie.');
      // v787 · «¡VAMOS!» siempre: cómo respirar ya está en la tarjeta del ejercicio, sin ventana que cerrar.
      gmShowGoFlash();
      if(nextStep){ setTimeout(()=>{ const _r=document.getElementById(`gm-set-${nextStep.ei}-${nextStep.si}`);const inp=_r&&_r.querySelector('.gm-sinput[data-field]');if(inp)inp.focus();},600); }
    }
  },1000);
}

// Pausar / reanudar el descanso del guiado. No aplica al isométrico "aguanta"; el
// CARDIO sí se puede pausar (pausa de agua en 20 min — 2026-07-06).
function gmRestPause(){
  if((GM.holding&&!GM.holding.cardio)||!GM.restTimer)return;
  const overlay=document.getElementById('gm-rest-overlay');
  const btn=document.getElementById('gm-rest-pause');
  const arc=document.getElementById('gm-rest-arc');
  if(GM.restPaused){
    GM.restPaused=false;GM.restEndAt=Date.now()+GM.restFrozen*1000;
    overlay.classList.remove('gm-rest-paused');
    if(arc)arc.style.transition='stroke-dashoffset 1s linear';
    if(btn){btn.textContent='⏸ Pausar';btn.setAttribute('aria-label','Pausar descanso');}
    a11ySay('Descanso reanudado');
  }else{
    GM.restPaused=true;GM.restFrozen=Math.max(0,Math.round((GM.restEndAt-Date.now())/1000));
    overlay.classList.add('gm-rest-paused');
    if(arc)arc.style.transition='none'; // congela el arco donde está
    if(btn){btn.textContent='▶ Reanudar';btn.setAttribute('aria-label','Reanudar descanso');}
    a11ySay('Descanso en pausa');
  }
}
// Suma 15s al descanso del guiado (aumenta también el total para que el arco no salte feo).
function gmRestAdd15(){
  if((GM.holding&&!GM.holding.cardio)||!GM.restTimer)return;
  GM.restTotal=(GM.restTotal||0)+15;
  const secEl=document.getElementById('gm-rest-sec');
  // v774 · cardio y descanso en m:ss con la misma regla (`_gmFmtSec`).
  if(GM.restPaused){GM.restFrozen=(GM.restFrozen||0)+15;_gmSetSec(secEl,GM.restFrozen);}
  else{GM.restEndAt+=15000;_gmSetSec(secEl,Math.max(0,Math.round((GM.restEndAt-Date.now())/1000)));}
  a11ySay('15 segundos añadidos');toast('⏱ +15 segundos');
}
function gmSkipRest(){
  if(GM.restTimer){clearInterval(GM.restTimer);GM.restTimer=null;}
  GM.restPaused=false;
  _gmRemoveRestMini();
  relWake();   // saltar es una salida como cualquier otra
  const _ov=document.getElementById('gm-rest-overlay');
  _ov.classList.remove('gm-rest-paused');
  _ov.classList.add('hidden');
  if(GM.holding){ // cancelar el crono isométrico: NO marca la serie ni lanza "siguiente"
    const _cei=GM.holding.cardio?GM.holding.ei:null;
    _gmEndHoldUI();   // el candado ya lo solto la salida comun de arriba
    toast('⏹ Cronómetro cancelado — la serie no se marcó');
    if(_cei!=null) _gmKeepAnchor('gm-ex-'+_cei,gmRender);   // v810: la tarjeta del cardio vuelve a «▶ Empezar»
    return;
  }
  const next=GM.steps[GM.currentStep];
  if(next){ setTimeout(()=>{const _r=document.getElementById(`gm-set-${next.ei}-${next.si}`);const inp=_r&&_r.querySelector('.gm-sinput[data-field]');if(inp)inp.focus();},200); }
}

// ── Descanso MINIMIZABLE (pedido Camilo 2026-07-06): tocar a un lado o dar atrás
// esconde la pantalla completa y deja el conteo en un banner pequeño flotante (como
// el modo clásico) para poder ver el siguiente ejercicio, chatear, etc. El timer NO
// se toca. Tocar el banner re-abre la pantalla; "Saltar ⏭" salta el descanso normal.
// El isométrico (GM.holding) NO se minimiza: ahí cancelar es una acción explícita (v245).
// Tocar A UN LADO (fuera de los botones) minimiza a banner (pedido Camilo 2026-07-06).
// Se cablea UNA vez por overlay; lo llaman gmShowRest Y gmCardioTimer (cualquiera puede
// ser el primero en mostrar el overlay). En plancha (hold sin cardio) no aplica.
function _gmWireRestMinimize(overlay){
  if(!overlay||overlay._miniWired)return;
  overlay._miniWired=true;
  overlay.addEventListener('click',e=>{
    if(GM.holding&&!GM.holding.cardio)return; // plancha: cancelar es explícito; cardio sí se minimiza
    // Se pregunta por el RECORRIDO del toque, no por lo que se tocó: un botón que se repinta al
    // tocarlo («Silenciar», v703) deja su texto fuera del documento antes de que el clic llegue
    // aquí, y `closest('button')` sobre un nodo suelto da null → minimizaba sin querer.
    const ruta=(typeof e.composedPath==='function')?e.composedPath():[];
    if(ruta.some(n=>n&&n.tagName==='BUTTON'))return;
    if(e.target&&e.target.closest&&e.target.closest('button'))return;
    gmMinimizeRest();
  });
}
function gmMinimizeRest(){
  if((GM.holding&&!GM.holding.cardio)||!GM.restTimer)return; // cardio sí; plancha no (v245)
  const ov=document.getElementById('gm-rest-overlay');
  if(ov)ov.classList.add('hidden');
  _gmEnsureRestMini();
  a11ySay('Descanso minimizado. El conteo sigue.');
}
function gmExpandRest(){
  if(!GM.restTimer)return;
  _gmRemoveRestMini();
  const ov=document.getElementById('gm-rest-overlay');
  if(ov)ov.classList.remove('hidden');
}
function _gmEnsureRestMini(){
  if(document.getElementById('gm-rest-mini'))return;
  const el=document.createElement('div');
  el.id='gm-rest-mini';el.className='gm-rest-mini';el.setAttribute('role','timer');
  el.setAttribute('aria-label','Descanso en curso. Toca para verlo en grande.');
  const left=GM.restPaused?(GM.restFrozen||0):Math.max(0,Math.round(((GM.restEndAt||Date.now())-Date.now())/1000));
  const _f=_gmFmtSec(left);
  const esCardio=!!(GM.holding&&GM.holding.cardio);
  el.innerHTML=`<b id="gm-rest-mini-sec">${esCardio?'—':_f}</b><small>${esCardio?'cardio':'descanso'}</small><button onclick="event.stopPropagation();gmSkipRest()" aria-label="${esCardio?'Cancelar el cardio':'Saltar el descanso'}">${esCardio?'⏹':'Saltar ⏭'}</button>`;
  el.onclick=()=>gmExpandRest();
  // Watchdog: si el descanso murió por CUALQUIER camino de teardown (cerrar guiado,
  // reset de sesión, etc.), el banner se retira solo — nunca queda huérfano congelado.
  // v811: el mismo reloj lo vuelve a acomodar (la caja de escribir puede crecer, salir las respuestas rápidas…).
  el._watch=setInterval(()=>{ if(!GM.restTimer)_gmRemoveRestMini(); else _gmPosRestMini(); },1000);
  document.body.appendChild(el);
  _gmPosRestMini();
}
// 🔴 v811 · En «Mensajes» el aviso del descanso (fijo, a 76 px del fondo) tapaba la caja de escribir y las respuestas
// rápidas (auditoría R25, A1 H3). En esa pestaña se sube POR ENCIMA del primer control del bloque de escribir; en las
// demás vuelve a su sitio. Se mide, no se supone: la altura de ese bloque cambia con la letra grande y las respuestas rápidas.
function _gmPosRestMini(){
  const el=document.getElementById('gm-rest-mini'); if(!el) return;
  const msg=document.getElementById('cn-messages');
  let top=null;
  if(msg&&msg.classList.contains('on')){
    ['cn-msg-quick','cn-msg-composer'].forEach(id=>{
      const b=document.getElementById(id); if(!b||b.offsetParent===null) return;
      const t=b.getBoundingClientRect().top; if(top===null||t<top) top=t;
    });
  }
  el.style.bottom=top===null?'':restMiniBottom(window.innerHeight,top,10)+'px';
}
function _gmRemoveRestMini(){
  const el=document.getElementById('gm-rest-mini');
  if(el){ if(el._watch)clearInterval(el._watch); el.remove(); }
}

function gmShowGoFlash(){
  const el=document.createElement('div');
  el.className='gm-go-flash';
  el.innerHTML='<div style="font-size:64px;font-weight:900;color:white;letter-spacing:-2px">¡VAMOS!</div><div style="font-size:16px;color:rgba(255,255,255,.8);margin-top:8px;font-weight:600">Siguiente serie lista</div>';
  document.body.appendChild(el);
  setTimeout(()=>el.remove(),950);
}

function gmScrollToCurrent(){
  const step=GM.steps[GM.currentStep];if(!step)return;
  const card=document.getElementById(`gm-ex-${step.ei}`);
  if(card) card.scrollIntoView({behavior:'smooth',block:'center'});
}
// El scroll-a-current se difiere (tras el render) y se RASTREA en un solo handle para poder
// cancelarlo: al re-embeber (openGuidedEmbedded) se programa uno, y una acción de ánimo que
// quiere quedarse ARRIBA debía poder anularlo (si no, saltaba al ejercicio 120ms después —
// reporte Camilo 2026-07-03, sc=155).
let _gmScrollT=null;
function _gmDeferScrollToCurrent(ms){ if(_gmScrollT)clearTimeout(_gmScrollT); _gmScrollT=setTimeout(()=>{_gmScrollT=null;gmScrollToCurrent();},ms); }
// El elemento que scrollea de verdad: embebido es .cnbody del asesorado; si no, #gm-body.
function _gmScroller(){ return _gmIsEmbedded()? document.querySelector('#s-client .cnbody') : document.getElementById('gm-body'); }
// Repinta SIN que la lista se mueva bajo el dedo (v572). El guiado repinta entero, y si lo que
// hay ARRIBA del ejercicio que se está tocando cambia de alto, la pantalla se corre sola: el
// «salto» que reportó el PO el 4-sep-2026. La regla es la del ancla: la tarjeta que la persona
// está mirando tiene que quedar en el MISMO punto de la pantalla; lo que se mueve es el
// contenido, no su vista. Se mide en píxeles en `_repro-saltos-entreno.mjs`.
function _gmKeepAnchor(anchorId,fn){
  const sc=_gmScroller();
  const el0=document.getElementById(anchorId);
  const before=(sc&&el0)?el0.getBoundingClientRect().top:null;
  fn();
  // 🔒 Un repintado ANCLADO no puede llevar un scroll automático detrás: el re-embebido del
  // guiado programa un `gmScrollToCurrent` diferido (120 ms, suave) que llegaba tarde y se
  // llevaba la pantalla al ejercicio activo. Se cancela SIEMPRE, se haya corregido o no.
  if(_gmScrollT){clearTimeout(_gmScrollT);_gmScrollT=null;}
  if(before==null)return;
  const el1=document.getElementById(anchorId); if(!el1)return;
  const d=el1.getBoundingClientRect().top-before;
  if(d){ const prev=sc.style.scrollBehavior; sc.style.scrollBehavior='auto'; sc.scrollTop+=d; sc.style.scrollBehavior=prev||''; }
}
// Sube al tope del guiado. Embebido: el scroll real vive en .cnbody (NO en #cn-today, que es un
// .cnp sin overflow → la clásica hace today.scrollTop=0 pero es no-op inofensivo). Overlay: el
// scroll propio es #gm-body. Lo usan las acciones de ánimo (chooser/banner van arriba) para NO
// saltar la pantalla al ejercicio actual; cancela cualquier scroll-a-current diferido pendiente.
function gmScrollTop(){
  if(_gmScrollT){ clearTimeout(_gmScrollT); _gmScrollT=null; }
  if(_gmIsEmbedded()){ const b=document.querySelector('#s-client .cnbody'); if(b) b.scrollTop=0; }
  else { const b=document.getElementById('gm-body'); if(b) b.scrollTop=0; }
}

function checkAndShowCongrats(routine){
  const total=(routine.exercises||[]).reduce((s,e)=>s+(parseInt(e.sets)||0),0);
  let done=0,totalVol=0;
  (routine.exercises||[]).forEach((ex,ei)=>{const sets=parseInt(ex.sets)||3;for(let si=0;si<sets;si++){if(isDone(routine.id,ei,si)){done++;totalVol+=(parseFloat(getLog(routine.id,ei,si,'kg'))||0)*(parseFloat(getLog(routine.id,ei,si,'reps'))||0);}}});
  if(done>=total&&total>0){
    // Mismo blindaje que updateClientProgress (caso Carla 2026-07-07): la celebración
    // no puede morir por un throw en los pasos intermedios.
    let newPRs=[];
    // v483: los récords ya se escriben al marcar cada serie, así que la celebración tiene que
    // sumar los que se lograron ANTES de la última — o el guiado se queda mudo justo cuando la
    // persona sí superó su marca (`_prsMergeSession` vive en app-4).
    try{ const _n=checkAndUpdatePRs(routine)||[]; newPRs=(typeof _prsMergeSession==='function')?_prsMergeSession(routine,_n):_n; }
    catch(e){ warn('AVI: checkAndUpdatePRs falló:',e&&e.message); try{ _logAppError('error','wf-prs: '+(e&&e.message),e&&e.stack&&String(e.stack).split('\n')[1]); }catch(_e){} }
    try{ renderPRsInProfile(CUR.clientId); renderClientExProgress(CUR.clientId); }
    catch(e){ warn('AVI: refresh de PRs/progreso falló:',e&&e.message); try{ _logAppError('error','wf-refresh: '+(e&&e.message),e&&e.stack&&String(e.stack).split('\n')[1]); }catch(_e){} }
    showWorkoutFinish(routine,{done,total,totalVol,newPRs});
  }
}

// ══════════════════════════════════════════
// ONBOARDING — primer uso del asesorado
// ══════════════════════════════════════════
let _obSlide = 0;
const OB_SLIDES = 3;
const OB_KEY = 'apex_ob_done';

function shouldShowOnboarding(clientId){
  return !localStorage.getItem(OB_KEY + '_' + clientId);
}
// v827 · La primera vez de quien se registró sola (`entradaQueSale` → 'primera'): las láminas no salen y quedan como
// vistas en este teléfono, para que desde la próxima apertura vuelvan el aviso de la letra y el saludo.
function obMarcarVista(clientId){
  try{ localStorage.setItem(OB_KEY + '_' + clientId, '1'); }catch(e){}
}

// ══════════════════════ AYUDA CONTEXTUAL (asesorado) ══════════════════════
// Re-accesible desde el botón ❓ Ayuda. Explica la SECCIÓN actual en lenguaje
// sencillo (pensado para personas no técnicas — pedido de Andrés 2026-05-31).
const HELP_SECTIONS = {
  'cn-today': { emoji:'🏋️', title:'La pantalla "Hoy"', html:`
    Arriba está tu <b>entreno de hoy</b>, con los ejercicios que te tocan y un solo botón:
    <b>"Empezar mi entreno"</b>.
    <ul style="margin:10px 0 0;padding-left:18px">
      <li style="margin-bottom:7px">Al empezar, haz primero el <b>calentamiento</b>. El botón <b>🎥</b> te muestra cómo se hace cada movimiento.</li>
      <li style="margin-bottom:7px">En cada ejercicio, escribe el <b>peso (KG)</b> y las <b>repeticiones</b> que hiciste. Si no usas peso, deja 0.</li>
      <li style="margin-bottom:7px">Toca el <b>círculo verde ✓</b> al terminar cada serie. La app cuenta tu descanso sola.</li>
      <li style="margin-bottom:7px">¿No conoces un ejercicio? Toca su <b>nombre</b> para ver un video y la explicación.</li>
      <li style="margin-bottom:7px">Más abajo están tus <b>hábitos del día</b>: toca el vaso para sumar agua, o los pasos para anotar los que llevas.</li>
      <li style="margin-bottom:7px">Si ves <b>"Tienes N avisos más"</b>, tócalo: ahí te espera lo que no cupo en la pantalla.</li>
    </ul>
    <div style="margin-top:10px">Cuando termines todo, verás una <b>celebración 🎉</b>. ¡Sin presión, ve a tu ritmo!</div>` },
  'cn-routines': { emoji:'📋', title:'Tus "Rutinas"', html:`
    Aquí están <b>todas las rutinas</b> que tu entrenador armó para ti, organizadas por día.
    <ul style="margin:10px 0 0;padding-left:18px">
      <li style="margin-bottom:7px">Toca una rutina para ver sus ejercicios.</li>
      <li style="margin-bottom:7px">Sigue la rutina del <b>día que te toca</b> entrenar.</li>
    </ul>
    <div style="margin-top:10px">Si algo no te queda claro o sientes molestia, escríbele a tu entrenador por <b>Mensajes 💬</b>.</div>` },
  'cn-messages': { emoji:'💬', title:'"Mensajes" con tu entrenador', html:`
    Este es tu <b>chat directo</b> con tu entrenador, como un WhatsApp dentro de la app.
    <ul style="margin:10px 0 0;padding-left:18px">
      <li style="margin-bottom:7px">Escríbele si tienes <b>dudas</b>, una <b>molestia</b> o no pudiste entrenar.</li>
      <li style="margin-bottom:7px">Él te responde aquí mismo.</li>
    </ul>
    <div style="margin-top:10px">Nunca te quedes con la duda: para eso está tu entrenador 🙂</div>` },
  'cn-history': { emoji:'📊', title:'Tu "Historial" (progreso)', html:`
    Aquí ves cómo <b>avanzas con el tiempo</b>, en cuatro pestañas: <b>Resumen</b> (tu constancia y tus números),
    <b>Historial</b> (cada entreno), <b>Récords</b> (cómo avanza cada ejercicio) y <b>Logros</b> (tu nivel).
    Al final del Resumen está <b>Comunidad</b>, tu gente.
    <ul style="margin:10px 0 0;padding-left:18px">
      <li style="margin-bottom:7px">Cada entrenamiento que completas queda <b>guardado</b> solo.</li>
      <li style="margin-bottom:7px">Con las semanas verás cómo subes de peso o repeticiones 📈</li>
    </ul>
    <div style="margin-top:10px">Al principio estará casi vacío — es normal. <b>Entrena y vuelve en unas semanas</b> para ver tu cambio.</div>` },
  'cn-profile': { emoji:'👤', title:'Tu "Perfil"', html:`
    Aquí está lo tuyo, en filas: tus datos, tus récords, tu plan de alimentación, tu peso, tus medidas y tus fotos.
    <b>Toca una fila</b> para verla completa y vuelve con «‹ Perfil».
    <ul style="margin:10px 0 0;padding-left:18px">
      <li style="margin-bottom:7px">Puedes anotar tu <b>peso y medidas</b> para ver cómo cambian con el tiempo.</li>
      <li style="margin-bottom:7px">Tu entrenador usa estos datos para <b>ajustar tu plan</b>.</li>
      <li style="margin-bottom:7px">Arriba a la derecha está <b>Ajustes</b>: el tema, el tamaño del texto, el sonido del entreno y tu cuenta.</li>
    </ul>
    <div style="margin-top:10px">No es obligatorio llenarlo todo. Anota lo que puedas, cuando puedas.</div>` },
  // Comunidad existe desde v373 y esta ficha faltaba: `openHelp` cae al default (la de «Hoy»), así
  // que quien tocaba ❓ Ayuda parado aquí recibía la explicación del entreno. El fallback no da
  // error — por eso el candado de abajo, en avi.test.js, DERIVA las secciones de index.html.
  'cn-community': { emoji:'🤝', title:'La "Comunidad"', html:`
    Aquí te encuentras con <b>otras personas que entrenan</b>, en tu gimnasio y fuera de él. Se abre desde
    <b>Progreso</b>, al final del Resumen.
    <ul style="margin:10px 0 0;padding-left:18px">
      <li style="margin-bottom:7px"><b>Nadie te ve hasta que tú quieras.</b> Mientras no crees tu perfil aquí, no aparece nada tuyo.</li>
      <li style="margin-bottom:7px">Cuando lo crees, eliges tu <b>apodo</b> y tu foto. No tienes que poner tu nombre real.</li>
      <li style="margin-bottom:7px">Para conectarte con alguien, pásale tu <b>código</b> — o mira la gente de tu gimnasio.</li>
      <li style="margin-bottom:7px">Puedes <b>celebrar</b> lo de los demás con un ❤️ y escribirles un comentario.</li>
      <li style="margin-bottom:7px">Si alguien te incomoda, lo <b>bloqueas o lo reportas</b> cuando quieras.</li>
    </ul>
    <div style="margin-top:10px">Tu peso, tus medidas y tus datos de salud <b>nunca</b> se comparten aquí: solo se ve lo que tú publiques. Esta sección necesita internet.</div>` },
};
function openHelp(){
  const active = document.querySelector('#s-client .cnp.on');
  const id = (active && active.id) || 'cn-today';
  const h = HELP_SECTIONS[id] || HELP_SECTIONS['cn-today'];
  document.getElementById('help-title').innerHTML = `${h.emoji} ${esc(h.title)}`;
  document.getElementById('help-body').innerHTML = h.html;
  om('m-help');
}

function showOnboarding(clientId){
  _obSlide = 0;
  _obClientId = clientId;
  const el = document.getElementById('onboarding');
  el.style.display = 'flex';
  el.classList.remove('fade-out');
  obGoTo(0);
}

let _obClientId = null;

function obGoTo(idx){
  _obSlide = idx;
  document.getElementById('ob-track').style.transform = `translateX(-${idx * 100}%)`;
  for(let i = 0; i < OB_SLIDES; i++){
    document.getElementById('ob-dot-' + i).classList.toggle('on', i === idx);
  }
  const btn = document.getElementById('ob-next-btn');
  if(idx === OB_SLIDES - 1){
    btn.textContent = '¡Empezar entrenamiento! 💪';
  } else {
    btn.textContent = 'Siguiente →';
  }
}

function obNext(){
  if(_obSlide < OB_SLIDES - 1){
    obGoTo(_obSlide + 1);
  } else {
    obFinish();
  }
}

function obSkip(){ obFinish(); }

function obFinish(){
  const el = document.getElementById('onboarding');
  el.classList.add('fade-out');
  setTimeout(() => { el.style.display = 'none'; }, 400);
  if(_obClientId){
    localStorage.setItem(OB_KEY + '_' + _obClientId, '1');
    // Show data onboarding wizard if needed, otherwise show tooltip
    if(shouldShowDataOnboarding(_obClientId)){
      setTimeout(() => showDataOnboarding(_obClientId), 600);
    } else {
      setTimeout(() => showExTooltip(), 600);
    }
  }
}

// ── First-exercise tooltip ──
// Enseña las ayudas del guiado (❓ video + 💨 respiración). Vive DENTRO del guiado
// embebido (gmShowExTip). (La variante clásica sobre #cex-list se retiró en F5b.)
function _exTipClientId(){ return _obClientId || (typeof CUR!=='undefined' && CUR.clientId) || ''; }
function showExTooltip(){
  const cid=_exTipClientId();
  if(cid && localStorage.getItem('apex_tip_done_' + cid)) return; // ya lo cerró
  if(typeof _gmIsEmbedded==='function' && _gmIsEmbedded()) gmShowExTip();
}

// Tooltip del MODO GUIADO (pantalla default desde F4): vive en #gm-body, sobre la primera tarjeta
// de ejercicio, y enseña las DOS ayudas del guiado — el ❓ (video) y el 💨 "Cómo respirar aquí"
// (P13). gmRender lo re-inserta mientras no esté cerrado → aparece aunque el usuario elija primero
// su ánimo (el chooser va arriba, los ejercicios abajo) y no molesta al marcar series (eso no
// re-renderiza). Se cierra con la × (o queda cerrado por dispositivo en apex_tip_done_<cid>).
function gmShowExTip(){
  const cid=_exTipClientId();
  if(!cid || localStorage.getItem('apex_tip_done_' + cid)) return;
  const body = document.getElementById('gm-body'); if(!body) return;
  const firstCard = body.querySelector('.gm-ex-card,.gm-ex-fila'); if(!firstCard) return; // v786 · el primero puede ir plegado
  if(document.getElementById('ex-first-tip')) return; // ya está puesto
  // v827 · La pista dice lo que explicaban las 3 láminas de «Cómo funciona» (tanda 4, dibujo aprobado el 20-dic), con
  // los números de ESA tarjeta: «Son 4 series de 7 a 10 repeticiones. En cada una: escribe el peso…». El texto lo arma
  // `pistaPrimerEjercicio` (avi-core) con las series que tiene hoy ese ejercicio en el guiado.
  const ei = parseInt(String(firstCard.id || '').replace('gm-ex-', ''), 10);
  const ex = (GM.exercises || [])[ei];
  const series = (GM.steps || []).filter(st => st.ei === ei).length || parseInt(ex && ex.sets, 10) || 0;
  const c = DB.clients.find(x => x.id === cid);
  const pista = (typeof pistaPrimerEjercicio === 'function')
    ? pistaPrimerEjercicio(ex, series, (c && typeof repsFloorOf === 'function') ? repsFloorOf(c, Date.now()) : 0) : null;
  if(!pista) return;
  const tip = document.createElement('div');
  tip.className = 'ex-tooltip';
  tip.id = 'ex-first-tip';
  tip.innerHTML = `
    <div class="ex-tooltip-icon">👆</div>
    <div>${pista.fuerte ? `<strong>${esc(pista.fuerte)}</strong> ` : ''}${esc(pista.resto).replace('✓', '<strong>✓</strong>').replace('Técnica', '<strong>Técnica</strong>')}</div>
    <button class="ex-tooltip-close" onclick="dismissExTooltip()" aria-label="Cerrar la pista">×</button>`;
  body.insertBefore(tip, firstCard);
}

function dismissExTooltip(){
  const tip = document.getElementById('ex-first-tip');
  if(tip) tip.remove();
  const cid=_exTipClientId();
  if(cid) localStorage.setItem('apex_tip_done_' + cid, '1');
}

// ══════════════════════════════════════════
// DATA ONBOARDING WIZARD — baseline del asesorado
// ══════════════════════════════════════════
let _dobClientId = null;
let _dobStep = 0;
let _dobPhotoFile = null;
// v827 · Desde el cierre del primer entreno («Guarda cómo empiezas») el asistente va ENCIMA del cierre, son solo el
// peso y la foto, y al terminar vuelve al cierre (no encadena las láminas). `_dobSec` = los pasos que tocan.
let _dobDesdeCierre = false;
let _dobSec = [0, 1, 2, 3];

// Cuántas tomas VIVAS tiene de su punto de partida: {pesos, medidas, fotos}. La leen el asistente del Día 1 y la fila
// «Guarda cómo empiezas» del cierre (v827).
function dobVivas(clientId){
  // 🔴 v827 · DE `DB`, NO DEL TELÉFONO. Con cuenta (todos desde la Fase 4) el peso, las medidas y las fotos viven en la
  //    fila de la persona: `sv` no escribe `ax_bw`/`ax_med`/`ax_photos` en el teléfono, así que leerlos de ahí daba
  //    «no ha guardado nada» a TODOS — el asistente le volvía a salir a quien ya tenía datos al entrar en otro teléfono.
  const bw = (typeof DB !== 'undefined' && DB.bodyweight) || ld('ax_bw', {});
  const med = (typeof DB !== 'undefined' && DB.medidas) || ld('ax_med', {});
  const photos = (typeof DB !== 'undefined' && DB.photos) || ld('ax_photos', {});
  // 🔴 v617 · LAS TRES COLECCIONES TIENEN LÁPIDAS y las tres se contaban CRUDAS: medidas desde
  //    v566, fotos desde v568 y el peso desde v614 — o sea que esto llevaba DOS versiones mal
  //    antes de que el peso se sumara. Contando lápidas, quien borra su única toma queda con
  //    «ya tiene datos» para siempre y el asistente del Día 1 no vuelve a ofrecerse jamás.
  const vivas = (fn, l) => (typeof fn === 'function') ? fn(l || []) : (l || []);
  return {
    pesos: vivas(typeof bwLive === 'function' ? bwLive : null, bw[clientId]).length,
    medidas: vivas(typeof medLive === 'function' ? medLive : null, med[clientId]).length,
    fotos: vivas(typeof photoLive === 'function' ? photoLive : null, photos[clientId]).length,
  };
}
function shouldShowDataOnboarding(clientId){
  if(localStorage.getItem('apex_ob_data_done_' + clientId)) return false;
  const v = dobVivas(clientId);
  return !v.pesos && !v.medidas && !v.fotos;
}

function showDataOnboarding(clientId, opts){
  _dobClientId = clientId;
  _dobPhotoFile = null;
  _dobDesdeCierre = !!(opts && opts.desdeCierre);
  _dobSec = _dobDesdeCierre ? [1, 3] : [0, 1, 2, 3];
  const el = document.getElementById('data-ob');
  el.classList.toggle('sobre-cierre', _dobDesdeCierre);
  el.classList.add('on');
  _dobRenderStep(_dobSec[0]);
}
// «Paso 1 de 3» (o «de 2» desde el cierre) y el paso que sigue a `step`; sin más pasos, termina.
function _dobPasoTxt(step){
  const p = _dobSec.filter(x => x > 0);
  return 'Paso ' + (p.indexOf(step) + 1) + ' de ' + p.length;
}
function _dobSiguiente(step){
  const n = _dobSec[_dobSec.indexOf(step) + 1];
  if(n == null) _dobFinish(); else _dobRenderStep(n);
}
// Desde el cierre, el atrás del teléfono cierra el asistente y vuelve al cierre (no cierra el cierre por debajo).
function dobCerrarConAtras(){
  const el = document.getElementById('data-ob');
  if(!_dobDesdeCierre || !el || !el.classList.contains('on')) return false;
  _dobFinish();
  return true;
}

function _dobSetDots(step){
  for(let i = 0; i < 4; i++){
    const d = document.getElementById('dob-d' + i);
    if(d){ d.classList.toggle('on', i === step); d.style.display = _dobSec.includes(i) ? '' : 'none'; }
  }
}

function _dobRenderStep(step){
  _dobStep = step;
  _dobSetDots(step);
  const body = document.getElementById('dob-body');
  if(!body) return;
  const _dobC = DB.clients.find(x=>x.id===_dobClientId) || {}; // hereda datos del registro (ej. peso → no re-preguntar)

  if(step === 0){
    body.innerHTML = `
      <div class="dob-mid">
        <div class="dob-badge"><svg viewBox="0 0 24 24"><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16v-3M13 16V9M18 16v-6"/></svg></div>
        <div class="dob-eyebrow">Tu punto de partida</div>
        <div class="dob-title">¿Cómo estás hoy?</div>
        <div class="dob-sub">Guarda tu <b>peso, medidas y una foto</b> de hoy. En unas semanas vas a ver —con números— cuánto avanzaste.</div>
        <div class="dob-benefits"><div class="dob-ben"><div class="ic">${_gmIco('scale',18,'⚖️')}</div>Peso</div><div class="dob-ben"><div class="ic">${_gmIco('ruler',18,'📏')}</div>Medidas</div><div class="dob-ben"><div class="ic">${_gmIco('camera',18,'📸')}</div>Foto</div></div>
      </div>
      <div class="dob-foot">
        <button class="dob-cta" onclick="_dobRenderStep(1)">Empezar · 2 min</button>
        <button class="dob-skip" onclick="_dobFinish()">Saltar por ahora</button>
      </div>`;
  } else if(step === 1){
    body.innerHTML = `
      <div class="dob-mid">
        <div class="dob-badge"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 12l3.5-3.5"/><path d="M12 3.5v2M20.5 12h-2M5.5 12h-2"/></svg></div>
        <div class="dob-eyebrow" style="color:#10E0A0">${_dobPasoTxt(1)}</div>
        <div class="dob-title">¿Cuánto pesas hoy?</div>
        <div class="dob-sub">Será tu peso de inicio. Lo puedes cambiar cuando quieras desde tu perfil.</div>
        <div class="dob-stepper">
          <button class="dob-pm" type="button" onclick="_dobStepBW(-0.5)" aria-label="Bajar">−</button>
          <input id="dob-bw" class="dob-bwin" type="number" inputmode="decimal" step="0.1" min="20" max="300" placeholder="75.5" value="${_dobC.weight||''}"><span class="dob-bwu">kg</span>
          <button class="dob-pm" type="button" onclick="_dobStepBW(0.5)" aria-label="Subir">+</button>
        </div>
      </div>
      <div class="dob-foot">
        <button class="dob-cta" onclick="_dobSaveBW()">Guardar y continuar</button>
        <button class="dob-skip" onclick="_dobSiguiente(1)">Saltar este paso</button>
      </div>`;
  } else if(step === 2){
    body.innerHTML = `
      <div class="dob-mid">
        <div class="dob-badge"><svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M7 8v3M11 8v4M15 8v3M19 8v4"/></svg></div>
        <div class="dob-eyebrow" style="color:#10E0A0">${_dobPasoTxt(2)}</div>
        <div class="dob-title">Tus medidas</div>
        <div class="dob-sub">Todas son opcionales. Completa las que tengas a mano ahora.</div>
        <div class="dob-grid">
          <div class="fg"><label class="ilbl">Cintura (cm)</label><input class="inp" id="dob-cintura" type="number" inputmode="decimal" step="0.1" placeholder="Ej: 80"></div>
          <div class="fg"><label class="ilbl">Cadera (cm)</label><input class="inp" id="dob-cadera" type="number" inputmode="decimal" step="0.1" placeholder="Ej: 95"></div>
          <div class="fg"><label class="ilbl">Pecho (cm)</label><input class="inp" id="dob-pecho" type="number" inputmode="decimal" step="0.1" placeholder="Ej: 95"></div>
          <div class="fg"><label class="ilbl">Bíceps der. (cm)</label><input class="inp" id="dob-brazo" type="number" inputmode="decimal" step="0.1" placeholder="Ej: 35"></div>
          <div class="fg"><label class="ilbl">Muslo der. (cm)</label><input class="inp" id="dob-muslo" type="number" inputmode="decimal" step="0.1" placeholder="Ej: 55"></div>
          <div class="fg"><label class="ilbl">Pantorrilla der. (cm)</label><input class="inp" id="dob-pantorrilla" type="number" inputmode="decimal" step="0.1" placeholder="Ej: 38"></div>
        </div>
      </div>
      <div class="dob-foot">
        <button class="dob-cta" onclick="_dobSaveMed()">Continuar</button>
        <button class="dob-skip" onclick="_dobSiguiente(2)">Saltar este paso</button>
      </div>`;
  } else if(step === 3){
    body.innerHTML = `
      <div class="dob-mid">
        <div class="dob-badge"><svg viewBox="0 0 24 24"><path d="M4 8a2 2 0 0 1 2-2h2l1.4-2h5.2L18 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><circle cx="12" cy="12.5" r="3.4"/></svg></div>
        <div class="dob-eyebrow" style="color:#10E0A0">${_dobPasoTxt(3)}</div>
        <div class="dob-title">Tu foto de inicio</div>
        <div class="dob-sub">Guárdala hoy. En 4 semanas vas a comparar y ver el cambio. Solo tú y tu coach pueden verla.</div>
        <input type="file" id="dob-photo-input" class="dob-file" accept="image/*" onchange="_dobPreviewPhoto(this)">
        <img id="dob-photo-img" class="dob-preview" alt="Vista previa">
      </div>
      <div class="dob-foot">
        <button class="dob-cta" onclick="_dobSavePhoto()">Guardar foto</button>
        <button class="dob-skip" onclick="_dobFinish()">Saltar este paso</button>
      </div>`;
  }
}

function _dobStepBW(d){
  const i=document.getElementById('dob-bw'); if(!i) return;
  let v=parseFloat(i.value); if(isNaN(v)) v=70;
  v=Math.min(300,Math.max(20,Math.round((v+d)*10)/10));
  i.value=v;
}
function _dobSaveBW(){
  const val = parseFloat(document.getElementById('dob-bw').value);
  if(!val || val < 20 || val > 300){ toast('Ingresa un peso válido (20–300 kg)'); return; }
  const clientId = _dobClientId;
  if(!DB.bodyweight) DB.bodyweight = {};
  if(!DB.bodyweight[clientId]) DB.bodyweight[clientId] = [];
  const today = new Date().toISOString().split('T')[0];
  // v614: el mismo motor que «Mi peso». Esta copia ni siquiera aplicaba el tope de 52.
  DB.bodyweight[clientId] = bwUpsert(DB.bodyweight[clientId], today, val, new Date().toISOString());
  sv('ax_bw', DB.bodyweight);
  renderBodyWeightSection(clientId);
  toast('⚖️ Peso guardado');
  _dobSiguiente(1);
}

// 🔴 ESTE ASISTENTE PEDÍA EL LADO Y LO TIRABA. El formulario dice «Bíceps der.» y
//    «Muslo der.», y guardaba en las claves SIN LADO (`brazo`, `muslo`, `pantorrilla`) — que
//    desde v566 son `MED_LEGACY`: no se pueden re-teclear en ninguna pantalla y jamás se les
//    puede asignar un lado, porque nadie sabría cuál era. O sea que la puerta de entrada de
//    CADA asesorado nuevo fabricaba, desde el día 1, el único dato que esta versión declara
//    irreparable — y justo en los tres campos por los que existe la dirección A.
// 🔒 Y pasa por `medUpsert`, no por un `unshift` a mano: así hereda el id, el `mAt`, el
//    redondeo, el tope real y la regla de «dos tomas el mismo día no son dos puntos». Un
//    segundo camino de escritura con sus propias reglas es como se separan dos verdades.
function _dobSaveMed(){
  const clientId = _dobClientId;
  const fields = [
    {key:'cintura',        id:'dob-cintura'},
    {key:'cadera',         id:'dob-cadera'},
    {key:'pecho',          id:'dob-pecho'},
    {key:'brazo_der',      id:'dob-brazo'},
    {key:'muslo_der',      id:'dob-muslo'},
    {key:'pantorrilla_der',id:'dob-pantorrilla'}
  ];
  const vals = {};
  fields.forEach(f => {
    const el = document.getElementById(f.id);
    if(!el || el.value === '') return;
    const v = parseFloat(el.value);
    if(v > 0) vals[f.key] = v;
  });
  const lista = (typeof medUpsert === 'function')
    ? medUpsert((DB.medidas || {})[clientId] || [], vals, new Date().toISOString(), null)
    : null;
  if(lista){
    if(!DB.medidas) DB.medidas = {};
    DB.medidas[clientId] = lista;
    sv('ax_med', DB.medidas);
    renderMedidasClient(clientId);
    toast('📏 Medidas guardadas');
  }
  _dobSiguiente(2);
}

function _dobPreviewPhoto(input){
  const file = input.files[0];
  if(!file) return;
  _dobPhotoFile = file;
  const reader = new FileReader();
  reader.onload = e => {
    const img = document.getElementById('dob-photo-img');
    if(img){ img.src = e.target.result; img.style.display = 'block'; }
  };
  reader.readAsDataURL(file);
}

function _dobSavePhoto(){
  const clientId = _dobClientId;
  if(!_dobPhotoFile){ toast('Selecciona una foto primero'); return; }
  const reader = new FileReader();
  reader.onload = async e => {
    let base64 = e.target.result;
    toast('⏳ Subiendo foto...'); base64 = await compressImage(base64, 100000);
    const label = 'Foto inicial ' + new Date().toLocaleDateString('es-ES', {month:'short', year:'numeric'});
    // v650 · la MISMA puerta que el Perfil: bucket privado, `mAt` y el tope que respeta lápidas.
    if(typeof saveProgressPhoto === 'function') await saveProgressPhoto(clientId, base64, label);
    renderPhotosClient(clientId);
    toast('📸 Foto guardada');
    _dobFinish();
  };
  reader.readAsDataURL(_dobPhotoFile);
}

function _dobFinish(){
  const el = document.getElementById('data-ob');
  if(el) el.classList.remove('on', 'sobre-cierre');
  if(_dobClientId){
    localStorage.setItem('apex_ob_data_done_' + _dobClientId, '1');
  }
  _dobPhotoFile = null;
  // v827 · Desde el cierre se vuelve al cierre: la fila dice si ya quedó, y no se encadenan las láminas ni la pista.
  if(_dobDesdeCierre){
    _dobDesdeCierre = false; _dobSec = [0, 1, 2, 3];
    if(typeof wfPuntoPartidaPintar === 'function') wfPuntoPartidaPintar();
    return;
  }
  // After data wizard: show educational onboarding if not yet seen, otherwise show tooltip
  if(_dobClientId && shouldShowOnboarding(_dobClientId)){
    setTimeout(()=>showOnboarding(_dobClientId), 600);
  } else if(_dobClientId && localStorage.getItem(OB_KEY + '_' + _dobClientId)){
    setTimeout(() => {
      _obClientId = _dobClientId;
      showExTooltip();
    }, 400);
  }
}

// ══════════════════════════════════════════
// CALENTAMIENTO INTELIGENTE
// ══════════════════════════════════════════

// Biblioteca de ejercicios de movilidad y activación
// Catálogo de estilos = presets que combinan ENTORNO + METODOLOGÍA. Fase A (cimiento).
// `env` filtra la biblioteca; `methodBias` afinará selección/split en fases siguientes.
// Se cableará en la UI del generador en Fase D. Ver docs/estilos-y-entornos.md.
const TRAINING_STYLES = [
  {id:'gym_hipertrofia',  name:'Gym — Hipertrofia',          icon:'🏋️', env:'gym',      methodBias:'hipertrofia'},
  {id:'gym_fuerza',       name:'Gym — Fuerza',               icon:'🏋️', env:'gym',      methodBias:'fuerza'},
  // 🔴 SIN SESGO a propósito (v516). Este preset ya promete peso corporal con su ENTORNO
  // (`env:'corporal'` deja fuera barra, polea y máquina), así que pedir además el TIPO
  // `Funcional` no añade nada y encoge el pool a 5 ejercicios: medido sobre 36 planes,
  // **18 repetían un ejercicio TODOS los días** (peor caso, Step-up ×5 en una semana de 5)
  // contra **0 de 36** sin el sesgo, y la variedad SUBE de 38 a 46 ejercicios distintos.
  // Un sesgo de tipo solo tiene sentido cuando el entorno NO alcanza para expresar la
  // intención — aquí sí alcanza. (El preset «Funcional» de abajo es otra cosa: ahí el tipo
  // ES lo que el coach está pidiendo.)
  {id:'casa_corporal',    name:'Casa — Peso corporal',       icon:'🤸', env:'corporal', methodBias:null},
  {id:'casa_equipo',      name:'Casa — Bandas y mancuernas', icon:'🏠', env:'casa',     methodBias:'hipertrofia'},
  {id:'parque_calistenia',name:'Calistenia / Parque',        icon:'🌳', env:'parque',   methodBias:'calistenia'},
  {id:'funcional',        name:'Funcional',                  icon:'🔥', env:'casa',     methodBias:'funcional'},
];

const WARMUP_LIBRARY = {
  // 🔴 v721 · SIN EMOJIS (el PO, 24-oct: «esos stickers de animalitos y ladrillos nos hacen ver novatos»).
  // Las piezas ya no llevan `icon`: la tarjeta numera los movimientos (es una secuencia) y los títulos usan
  // los íconos de línea de la marca. Y fuera `wr1` círculos de rodilla, `we3` apertura de cadena posterior y
  // `wa2` remo invertido (decisión del PO, 23 y 24-oct): sus listas a mano los pierden solos, porque un id
  // que ya no está en la biblioteca no se pinta (v642).

  // ── CARDIO SUAVE (v721) ── el paso 1 de toda receta, que antes no existía. `WU_GEN_BY_PLACE`
  // elige cuál según dónde entrena la persona. Textos de Laura (`laura.md` §5.2): el ritmo es
  // «conversar» y cada uno trae su condición de parada.
  general:[
    {id:'wg1',pos:'cardio',name:'Cardio suave en máquina',reps:'3-5 min',desc:'Bici o elíptica (o caminadora plana si no tienes molestia en rodillas ni tobillos), a un ritmo en que puedas conversar. El último minuto sube un poco, sin ahogarte. Si te mareas o te falta el aire, baja el ritmo.',ytQuery:'calentamiento cardio suave bicicleta estática'},
    {id:'wg2',pos:'cardio',name:'Marcha en el lugar con brazos',reps:'3-5 min',desc:'Marcha con los brazos al ritmo. Las rodillas suben hasta la mitad del muslo, no más; pisa suave y sin saltar.',ytQuery:'marcha en el lugar calentamiento'},
    {id:'wg3',pos:'cardio',name:'Caminata rápida',reps:'5 min',desc:'Camina a paso firme y con los brazos sueltos, en terreno plano (en banda, sin inclinación). Debes poder hablar entrecortado, no cantar.',ytQuery:'caminata rápida calentamiento'},
    // v761 · SALTOS DE TIJERA: el cardio de quien entrena en casa o con su cuerpo. Es IMPACTO: cae por zona (rodilla, tobillo, lumbar,
    // aductor, abductor, cuello, abdomen y piso pélvico, embarazo y presión) y su respaldo es `wg2`, la marcha.
    {id:'wg4',pos:'cardio',name:'Saltos de tijera',reps:'2-3 min',desc:'Salta abriendo piernas y brazos a la vez y vuelve a juntarlos. Cae suave, con las rodillas apenas dobladas y a un ritmo en que puedas conversar. Si sientes molestia en rodillas, tobillos o espalda, o te falta el aire, para y marcha en el lugar.',ytQuery:'saltos de tijera jumping jacks calentamiento'},
  ],

  // ── MOVILIDAD ARTICULAR ──
  hombros:[
    {id:'wh1',pos:'pie',name:'Círculos de brazos',reps:'10 c/lado',desc:'Brazos extendidos, traza círculos amplios hacia adelante y luego hacia atrás. Siente la articulación soltarse.',ytQuery:'círculos de hombro movilidad calentamiento'},
    {id:'wh2',pos:'pie',name:'Rotación externa con banda',reps:'15 c/lado',desc:'Con una banda en las manos (o sin ella) y el codo doblado a 90° pegado al costado, gira el antebrazo hacia afuera y vuelve sin mover el codo. Lento y controlado.',ytQuery:'rotación de manguito rotador ejercicio calentamiento'},
    // v721 · Laura §5.3: «hasta sentir el pecho abrirse» invitaba a ir al final del rango.
    {id:'wh3',pos:'pie',retirada:true,name:'Apertura de pecho en pared',reps:'10 reps',desc:'Apoya el antebrazo en la pared a 90°. Gira el cuerpo alejándote solo hasta donde el pecho se estire suave, sin dolor en el hombro; mantén 2 s.',ytQuery:'estiramiento apertura de pecho en pared'},
    // 🔴 v720 · `wh4` «Rotación torácica sentado» salió por pedido del PO (23-oct): la rotación torácica
    // que se usa es la del suelo (`we2`, pool de espalda). Ninguna lista propia la tenía (0 de 12).
    // 🔴 v721 · `wh5` «Círculos de muñeca» salió: era un duplicado de `wm1` (0 listas propias la tenían).
    {id:'wah2',pos:'pie',retirada:true,name:'Deslizamiento en pared',reps:'10',desc:'De pie con la espalda cerca de la pared y el mentón recogido, codos y manos pegados a ella en «W». Sube a «Y» y baja sin arquear la espalda baja. Llega solo hasta donde los brazos sigan pegados; si el hombro molesta, no lo hagas.',ytQuery:'wall slides deslizamiento en pared hombro'},
  ],

  cadera:[
    {id:'wc1',pos:'pie',name:'Círculos de cadera de pie',reps:'10 c/dirección',desc:'Pies separados al ancho de hombros, manos en la cadera. Traza círculos grandes con la pelvis como si movieras un hula-hoop.',ytQuery:'círculos de cadera de pie movilidad'},
    // Texto corregido por Laura (2026-08-02): «rota el torso» invitaba a girar DESDE LA CINTURA.
    // El giro es torácico y la pelvis queda quieta — así es tratamiento para un lumbar, no riesgo.
    {id:'wc2',pos:'pie',name:'Estocada con rotación',reps:'6 c/lado',desc:'Da un paso largo al frente. En la posición de estocada, gira desde el pecho —la cadera y la pelvis quedan quietas— y lleva el brazo al techo hasta donde llegue sin dolor (o la mano en la nuca). Si la espalda baja se queja, gira menos.',ytQuery:'estocada con rotación torácica movilidad'},
    // v721 · Laura §5.1: ya no es una inclinación sobre la pierna delantera (flexión lumbar con la
    // rodilla doblada a fondo y cargada) sino la transición activa que pidió Coach Pro.
    {id:'wc3',pos:'piso',retirada:true,name:'Apertura de cadera (90/90)',reps:'6 cambios',desc:'Sentado en el suelo, las dos rodillas dobladas a 90°, una delante y otra detrás, el tronco ERGUIDO. Sin apoyar las manos si puedes, gira las rodillas hacia el otro lado y cambia de posición. Despacio, sin dejar caer la rodilla hasta el suelo ni forzar. Si sientes tirón o dolor en la rodilla, la cadera o la ingle, detente.',ytQuery:'movilidad de cadera 90 90 transiciones'},
    // v721 · Laura §5.1: sin «al frente y atrás» (la espalda baja se arquea al llevar la pierna atrás)
    // ni «lo más alto posible» (rota la pelvis). Hasta la cadera, con apoyo.
    {id:'wc5',pos:'pie',retirada:true,name:'Patada lateral de pie',reps:'12 c/lado',desc:'De pie, una mano apoyada en la pared y el tronco erguido. Lleva la pierna estirada hacia el lado hasta la altura de la cadera (no más), sin inclinar el cuerpo ni balancearte, y vuelve con control. Primero un lado, luego el otro.',ytQuery:'patada lateral de cadera glúteo medio de pie'},
    // v761 · los dos balanceos reemplazan a la isquios de pie (`wr3`) y a la patada lateral (`wc5`), de las más usadas. Mano
    // apoyada y hasta donde el movimiento fluya (Laura §5.1: nada «lo más alto posible»). Heredan las zonas de las que reemplazan.
    {id:'wb1',pos:'pie',name:'Balanceo de pierna adelante y atrás',reps:'12 por lado',desc:'De pie, con una mano apoyada en la pared o en un soporte. Balancea la pierna estirada hacia adelante y hacia atrás, suelta y con control, sin arquear la espalda baja ni inclinar el tronco. Primero un lado y luego el otro.',ytQuery:'balanceo de pierna adelante y atrás calentamiento'},
    {id:'wb2',pos:'pie',name:'Balanceo de pierna lateral',reps:'12 por lado',desc:'De pie, con una mano apoyada en la pared o en un soporte. Balancea la pierna estirada hacia el lado hasta donde el movimiento fluya (no más alto que la cadera), sin inclinar el cuerpo. Primero un lado y luego el otro.',ytQuery:'balanceo de pierna lateral calentamiento'},
  ],

  rodillas:[
    {id:'wr2',pos:'pie',retirada:true,name:'Sentadilla de movilidad lenta',reps:'10 reps',desc:'Baja la sentadilla muy despacio (4 segundos bajando, 4 subiendo). Sin peso. El objetivo es movilidad, no fuerza.',ytQuery:'sentadilla profunda movilidad lenta sin peso'},
    // v721 · Laura §5.3: «hasta sentir el estiramiento» invitaba a ir al final del rango.
    {id:'wr3',pos:'pie',retirada:true,name:'Movilidad de isquiotibiales de pie',reps:'10 c/lado',desc:'De pie, extiende una pierna al frente apoyando el talón. Lleva la cadera atrás con la espalda larga, sin redondearla ni rebotar. Si hormiguea o tira, detente.',ytQuery:'movilidad de isquiotibiales de pie talón'},
  ],

  tobillos:[
    {id:'wt1',pos:'pie',name:'Círculos de tobillo',reps:'10 c/dirección',desc:'Sentado o de pie, levanta un pie y traza círculos amplios con el tobillo. Lento y completo. Cambia dirección y luego repite con el otro pie.',ytQuery:'círculos de tobillo movilidad calentamiento'},
    {id:'wt2',pos:'pie',name:'Tobillo a la pared',reps:'10 c/lado',desc:'De pie frente a la pared a unos 10 cm. Dobla la rodilla hacia adelante intentando tocar la pared sin levantar el talón; la rodilla va en línea con el segundo dedo del pie. Aumenta la distancia progresivamente.',ytQuery:'movilidad de tobillo en pared dorsiflexión'},
  ],

  munecas:[
    {id:'wm1',pos:'pie',name:'Círculos de muñeca',reps:'10 c/dirección',desc:'Entrelaza los dedos y traza círculos amplios con ambas muñecas. Lento y completo en ambas direcciones.',ytQuery:'círculos de muñeca calentamiento'},
    {id:'wm2',pos:'pie',retirada:true,name:'Estiramiento extensor de muñeca',reps:'30 seg c/lado',desc:'Extiende el brazo al frente, dobla la muñeca hacia abajo, jala los dedos suavemente con la otra mano. Mantén 30 segundos.',ytQuery:'estiramiento extensor de muñeca antebrazo'},
    {id:'wm3',pos:'pie',retirada:true,name:'Estiramiento flexor de muñeca',reps:'30 seg c/lado',desc:'Extiende el brazo, dobla la muñeca hacia arriba, jala los dedos hacia ti con la otra mano. Sientes el antebrazo interior.',ytQuery:'estiramiento flexor de muñeca antebrazo'},
  ],

  espalda:[
    // v721 · Laura §5.1: fuera «masajeando y descomprimiendo» (una promesa terapéutica falsa) y
    // «rueda sobre la columna». Solo para listas a mano: ninguna receta la usa.
    {id:'we5',pos:'piso',name:'Rollitos sobre colchoneta',reps:'8',desc:'Acostado boca arriba sobre una colchoneta gruesa, abraza las rodillas y balancéate unos centímetros adelante y atrás, sin llegar a apoyar el cuello. Lento. Si sientes dolor o presión en la espalda o el cuello, detente.',ytQuery:'rollitos sobre colchoneta descompresión espalda baja'},
    {id:'we1',pos:'piso',name:'Gato-vaca',reps:'10 reps',desc:'En cuatro patas. Alterna entre arquear la espalda hacia arriba (gato) y hundirla hacia abajo (vaca). 1 segundo en cada posición.',ytQuery:'ejercicio gato vaca cat cow movilidad columna'},
    {id:'we2',pos:'piso',name:'Rotación torácica en el suelo',reps:'8 c/lado',desc:'Acostado de lado con rodillas dobladas. Extiende los brazos al frente. Rota el brazo de arriba hacia atrás abriendo el pecho. La cadera no se mueve.',ytQuery:'rotación torácica en el suelo movilidad'},
    // v721 · Laura §5.3: «los brazos no se doblan» pedía bloquear el codo. Y los dos rótulos estaban
    // al revés: bajar el pecho entre los hombros es juntar los omóplatos (retracción), empujar el
    // suelo es separarlos (protracción).
    {id:'we4',pos:'piso',retirada:true,name:'Plancha de hombros',reps:'10 reps',desc:'En posición de lagartija alta, con los codos estirados pero sin bloquearlos, el abdomen firme y la cadera en línea. Deja que el pecho baje entre los hombros juntando los omóplatos (retracción) y luego empuja el suelo para separarlos (protracción).',ytQuery:'protracción retracción escapular plancha tutorial'},
  ],

  // ── ACTIVACIÓN ──
  activacion_superior:[
    // v721 · Laura §5.3: Valery la usa inclinada; el texto da las tres alturas y la condición.
    {id:'wa1',pos:'pie',name:'Flexión inclinada en banco',reps:'10–15 reps',desc:'Manos en una pared o un banco (cuanto más alto, más fácil) o en el suelo si ya es fácil. Cuerpo recto de cabeza a talones; baja el pecho al apoyo y sube. La espalda baja no se hunde.',ytQuery:'flexiones inclinadas en banco principiantes'},
    {id:'wa3',pos:'pie',name:'Apertura con banda',reps:'15 reps',desc:'Sostén una banda o toalla con los brazos extendidos al frente. Jala los extremos hacia afuera hasta los lados, con los hombros lejos de las orejas. Aprieta la espalda alta.',ytQuery:'band pull apart apertura con banda tutorial'},
    {id:'wa4',pos:'pie',retirada:true,name:'Balanceo de brazos cruzados',reps:'15 reps',desc:'Balancéa los brazos abiertos y luego crúzalos frente al pecho. Alterna cuál brazo queda por encima. Calienta la articulación del hombro.',ytQuery:'balanceo de brazos calentamiento hombros'},
    {id:'wa5',pos:'piso',retirada:true,name:'Elevaciones en Y y T',reps:'8 de cada una',desc:'Boca abajo con la frente apoyada (en la colchoneta o con el pecho sobre un banco inclinado), sin peso. Con el cuello largo, levanta los brazos en Y y bájalos; luego en T, con los pulgares arriba. El pecho no se despega del apoyo. Si el hombro o el cuello molestan, no lo hagas.',ytQuery:'elevaciones Y T boca abajo hombro'},
    {id:'wa6',pos:'pie',name:'Colgarse de la barra',reps:'2 × 15-20 s',desc:'Cuélgate con las manos al ancho de los hombros y los brazos estirados. Baja los hombros lejos de las orejas sin doblar los codos y respira normal, sin aguantar el aire. Si no llegas, deja los pies apoyados en el suelo o en un banco. Suelta si el hombro, el codo o la mano molestan.',ytQuery:'colgado activo escapular en barra'},
    // Solo como alterna (Laura §2): es la única de espalda alta que sirve a la vez con hombro, cuello y muñeca.
    {id:'wah1',pos:'pie',name:'Jalón a la cara con banda',reps:'12-15',desc:'Banda a la altura de la cara. Jala hacia la nariz abriendo los codos a los lados, con los hombros lejos de las orejas. Liviano: si la banda te hace subir los hombros, es demasiado dura.',ytQuery:'face pull con banda calentamiento'},
  ],

  // v721 · LA ACTIVACIÓN DE GLÚTEO, que no existía: ningún día de glúteo la traía (Valery). El puente
  // pasa aquí desde `cadera`: en las recetas va como activación, no como movilidad.
  activacion_gluteo:[
    {id:'wc4',pos:'piso',name:'Puente de glúteo',reps:'15 reps',desc:'Acuéstate boca arriba, rodillas dobladas. Sube las caderas apretando el glúteo hasta que hombros, cadera y rodillas queden en línea recta, sin arquear la espalda baja. Aguanta 1 s arriba. Baja lento. Exhala al subir.',ytQuery:'puente de glúteo activación tutorial'},
    {id:'wag1',pos:'piso',name:'Almeja con banda',reps:'12 c/lado',desc:'Acuéstate de lado con la cabeza sobre el brazo o una almohada, las rodillas dobladas y la banda sobre ellas. Abre la rodilla de arriba sin que la cadera ruede hacia atrás. Despacio. Si duele la ingle o la cadera, detente.',ytQuery:'almeja con banda clamshell glúteo medio'},
    {id:'wag2',pos:'pie',name:'Caminata lateral con banda',reps:'10 pasos c/lado',desc:'Banda sobre las rodillas (nunca en los tobillos), rodillas apenas dobladas —un cuarto de sentadilla— y el tronco erguido. Da pasos cortos de lado manteniendo la tensión; las rodillas no se cierran ni se van hacia adentro.',ytQuery:'caminata lateral con banda glúteo'},
    {id:'wag3',pos:'piso',name:'Patada atrás en cuatro apoyos',reps:'10 c/lado',desc:'En cuatro apoyos, con una toalla doblada bajo las rodillas, lleva una pierna doblada hacia atrás y arriba apretando el glúteo, solo hasta que el muslo quede en línea con la espalda. La espalda no se arquea y la cadera no gira.',ytQuery:'patada de glúteo en cuatro apoyos'},
  ],

  activacion_inferior:[
    {id:'wai1',pos:'pie',name:'Sentadilla con peso corporal',reps:'15 reps',desc:'Sentadilla sin peso. Foco en profundidad y control. Prepara la rodilla, la cadera y el tobillo para la carga.',ytQuery:'sentadilla peso corporal técnica principiantes'},
    {id:'wai2',pos:'pie',name:'Desplante alterno',reps:'10 c/lado',desc:'Zancadas alternas sin peso. Activa el cuádricep y el glúteo de manera controlada.',ytQuery:'desplantes zancadas peso corporal tutorial'},
    {id:'wai3',pos:'pie',name:'Peso muerto sin peso',reps:'10 reps',desc:'Inclinación de cadera sin barra, con las manos en los muslos. Practica la bisagra de cadera y activa el femoral.',ytQuery:'bisagra de cadera peso muerto sin peso técnica'},
    {id:'wai4',pos:'pie',name:'Elevación de talones bilateral',reps:'15 reps',desc:'Sube de puntillas despacio y baja lento. Activa la pantorrilla y el tendón de Aquiles antes de la carga.',ytQuery:'elevación de talones pantorrilla de pie'},
  ],

  activacion_core:[
    {id:'wac1',pos:'piso',name:'Plancha isométrica corta',reps:'3 × 20 seg',desc:'Plancha frontal en antebrazos. Aprieta abdomen, glúteo y quads al mismo tiempo. 20 segundos, 3 veces. Respira; no aguantes el aire.',ytQuery:'cómo hacer plancha abdominal correctamente'},
    {id:'wac2',pos:'piso',name:'Dead bug',reps:'8 c/lado',desc:'Acostado boca arriba, brazos al techo, rodillas 90°. Extiende el brazo derecho y la pierna izquierda al mismo tiempo. Espalda pegada al suelo. Exhala al extender. Si ves un bulto en el centro del abdomen, detente.',ytQuery:'dead bug ejercicio core tutorial'},
    {id:'wac3',pos:'piso',retirada:true,name:'Rotación de cadera tumbado',reps:'8 c/lado',desc:'Acostado, rodillas juntas al pecho. Deja caer ambas rodillas a un lado y vuelve al centro. Espalda pegada al suelo. Activa oblicuos.',ytQuery:'rotación de columna tumbado movilidad lumbar'},
    {id:'wac4',pos:'piso',name:'Perro de caza (bird dog)',reps:'8 c/lado',desc:'En cuatro apoyos (toalla bajo las rodillas; puños o antebrazos si la muñeca molesta), estira un brazo al frente hasta la altura del hombro y la pierna contraria hacia atrás hasta alinearla con el tronco, sin mover la cadera. 2 s arriba y vuelve. Cambia de lado.',ytQuery:'bird dog perro de caza ejercicio'},
    {id:'wac5',pos:'piso',retirada:true,name:'Respiración 360°',reps:'5 respiraciones',desc:'Acuéstate boca arriba, rodillas dobladas, manos sobre las costillas. Inhala por la nariz: las costillas se abren a los lados y hacia atrás. Exhala largo por la boca soltando todo el aire. Sin forzar ni aguantar el aire.',ytQuery:'respiración 360 diafragmática costillas'},
  ],
};

// v761 · FOTOS DE LAS PIEZAS: el lugar ya está listo. Una pieza con foto va en esta lista EXPLÍCITA (como `EX_IMG_IDS`) y su
// archivo es `media/warmup/{id}.jpg`; la fila y la ficha la muestran. Sin foto se ve lo de siempre.
// 🔒 La lista y la carpeta se afirman en las DOS direcciones: un id sin archivo pinta una imagen rota.
// v764 · las 10 primeras (LOTE-13, revisadas por el dueño el 29-nov): la del FINAL, 720×720. El puente de glúteo (wc4)
// espera su foto del final y los círculos de cadera (wc1) se rehacen: salieron en una pierna y la pieza es con los dos pies.
// v800 · 18 más (13-dic, hechas con ElevenLabs sobre referencias de internet; el dueño: «el resto bien»), entre ellas el puente
// (wc4) y los círculos de cadera (wc1) rehechos. Sin foto quedan las retiradas y wc2, we5 y wt2 (sin referencia fiel).
const WARMUP_IMG_IDS=new Set(['wg1','wg3','wg4','wh1','wh2','wa3','wa1','wm1','wai1','wai2',
  'wac2','wc4','wac1','wa6','wag1','wac4','wc1','wb1','we1','wah1','wag2','wag3','wai3','wai4','wt1','wb2','wg2','we2']);
function warmupImgSrc(id){ return WARMUP_IMG_IDS.has(id)?'media/warmup/'+id+'.jpg':''; }

// Arma el calentamiento de una sesión: UNA RECETA por tipo de entrenamiento (v721). La receta, sus
// cadenas de alternas y las dos reglas de v594 viven PURAS en avi-core (`wuRecipeCode`,
// `wuResolveRecipe`); aquí solo se buscan las piezas en la biblioteca.
// `limKeys` (`limitationsFor(...).keys`) filtra lo contraindicado ANTES de elegir: hasta 2026-08-02
// el filtro de lesiones limpiaba el ENTRENO y dejaba el calentamiento intacto (hallazgo de Laura).
// Si una pieza cae entra su alterna, y si ninguna sirve el hueco queda vacío: NUNCA se cae a una
// pieza sin filtrar — un calentamiento de menos no le hace daño a nadie, uno contraindicado sí.
// `opts` = `wuOptsFor(cliente, rutina guardada)`: desplazamiento, sexo y dónde entrena.
function buildWarmup(exercises,limKeys,opts){
  const o=opts||{};
  const _lim=(limKeys&&limKeys.length)?limKeys:null;
  // Regla 3 de v594: con barra o en máquina, la versión con peso corporal es una serie de
  // aproximación legítima y se queda — por eso la sesión solo bloquea su patrón si va SIN carga.
  const _conCarga=ex=>exTrack(ex)==='peso_reps';
  const r=wuResolveRecipe(wuRecipeCode(exercises,o.sex),{
    lim:_lim, rot:o.rot, place:o.place,
    impacto:wuSessionImpact(exercises),
    sesPats:wuSessionPatterns(exercises,_conCarga),
    lookup:findWarmupEx,
  });
  // La receta puede dar su propia dosis (el puente de glúteo con 2 s arriba en el día A, los minutos
  // del cardio suave): se pinta esa sin tocar la pieza de la biblioteca, que es compartida.
  const pieza=s=>{ const ex=findWarmupEx(s.id); return (ex&&s.reps)?Object.assign({},ex,{reps:s.reps}):ex; };
  const general=r.gen?pieza(r.gen):null;
  const piso=r.piso.map(pieza).filter(Boolean);
  const pie=r.pie.map(pieza).filter(Boolean);
  return {sessionLabel:r.label,recipe:r.code,general,piso,pie};
}
// Lo que el motor necesita saber de la persona y del plan, en UN sitio: lo usan la pantalla donde
// se entrena y el editor del coach, y si cada uno lo armara por su lado acabarían enseñando dos
// calentamientos distintos para la misma rutina (la lección de v644 con el desplazamiento).
// 🔒 `rutina` es la GUARDADA, nunca la que ya adaptó el ánimo del día (ver `wuRotForRoutine`).
function wuOptsFor(cliente,rutina){
  return {rot:wuRotForRoutine(rutina), sex:(cliente&&cliente.sex)||'', place:(cliente&&cliente.place)||'gym'};
}

// Persistencia del calentamiento (igual que las series: localStorage por rutina).
// Antes vivía solo en memoria y se borraba al re-renderizar → al salir y volver a
// la rutina tocaba re-marcar todo. Se resetea por día (checkAndResetSession) y en
// el reinicio manual (resetSession), como el resto de la sesión.
function wuKey(routineId,exId){return `wu_${routineId}_${exId}`}
function wuIsDone(routineId,exId){return localStorage.getItem(wuKey(routineId,exId))==='1'}
function clearWarmup(routineId){
  Object.keys(localStorage).filter(k=>k.startsWith(`wu_${routineId}_`)).forEach(k=>localStorage.removeItem(k));
}

function wuToggle(id){
  const rid=CUR.activeRoutine&&CUR.activeRoutine.id;if(!rid)return;
  const done=!wuIsDone(rid,id);
  localStorage.setItem(wuKey(rid,id),done?'1':'0');
  const btn=document.getElementById('wu-btn-'+id);
  const row=document.getElementById('wu-row-'+id);
  if(btn){btn.textContent=done?'✓':'';btn.style.background=done?'var(--g)':'transparent';btn.style.borderColor=done?'var(--g)':'var(--br2)';}
  if(row){row.style.opacity=done?'.5':'1';}
  // v721 · el ✓ del cardio suave y «Ya vengo caliente» son la MISMA marca: si se quita el ✓, el botón
  // vuelve, y si se pone, sobra.
  const cal=document.getElementById('wu-caliente');
  if(cal&&cal.dataset.gen===id) cal.hidden=done;
  updateWarmupProgress();
}
// «Ya vengo caliente»: da por hecho el cardio suave. Solo marca, nunca desmarca (para eso está su ✓).
function wuYaCaliente(id){
  const rid=CUR.activeRoutine&&CUR.activeRoutine.id;if(!rid)return;
  if(!wuIsDone(rid,id)) wuToggle(id);
}

function updateWarmupProgress(){
  const wrap=document.getElementById('wu-wrap');
  if(!wrap)return;
  const all=wrap.querySelectorAll('[id^="wu-btn-"]');
  const done=[...all].filter(b=>b.textContent==='✓').length;
  const total=all.length;
  document.getElementById('wu-prog-num').textContent=done+'/'+total;
  const pct=total?Math.round(done/total*100):0;
  document.getElementById('wu-prog-fill').style.width=pct+'%';
  const badge=document.getElementById('wu-status-badge');
  if(done===total&&total>0){
    badge.textContent='¡Listo para entrenar!';
    badge.style.background='var(--gl)';
    badge.style.color='var(--gt)';
    badge.style.borderColor='var(--g)';
  } else {
    badge.textContent='Calentar antes de empezar';
    badge.style.background='var(--orl)';
    badge.style.color='var(--ort)';
    badge.style.borderColor='var(--or)';
  }
}

// v761 · lo que la pantalla del calentamiento necesita para editarse sin volver a pedirlo: la sesión que se está
// calentando, la lista vigente y las zonas de la persona. Lo arma `renderWarmup` en cada pintada.
let WU_CTX=null;
// Quién está entrenando y su rutina GUARDADA (nunca la que ya adaptó el ánimo: ver `wuRotForRoutine`).
function _wuClienteActual(){
  return (typeof DB!=='undefined'&&DB.clients)?DB.clients.find(x=>x.id===CUR.clientId)||null:null;
}
// v771 · UNA LISTA PROPIA QUE FUE SOLO UN ROCE SE BORRA, UNA VEZ Y EN EL TELÉFONO DE QUIEN LA TIENE (offline-first: arreglarlo
// solo en la nube no dura, el teléfono la volvería a subir). Hasta v770 la manija ≡ guardaba al primer contacto; quien la
// guardó a propósito quedó marcado en `warmupOwnHecho` por `wuGuardarPropia` y NO se toca. Las demás se comparan con la
// siguiente en precedencia (`base`: la del coach si hay, si no la receta, las dos ya por `wuListaVigente`) y solo se borran
// si tienen el MISMO conjunto de piezas (`wuOwnEsRoce`); las que tienen alguna distinta se quedan. Devuelve true si borró.
function wuCurarRoce(c,rid,propia,base){
  if(!c||!rid) return false;
  if(Array.isArray(c.warmupOwnHecho)&&c.warmupOwnHecho.indexOf(rid)>=0) return false;
  if(!wuOwnEsRoce(propia,base)) return false;
  const nuevo=wuOwnConGuardado(c.warmupOwn,rid,null,c.routines);
  if(nuevo) c.warmupOwn=nuevo; else if(c.isSelf) c.warmupOwn={}; else delete c.warmupOwn;
  if(typeof sv==='function') sv('ax_c',DB.clients);
  return true;
}
function renderWarmup(exercises){
  const con=document.getElementById('wu-wrap');
  if(!con)return;
  const rid=CUR.activeRoutine&&CUR.activeRoutine.id;
  // Limitaciones del asesorado que está entrenando → el calentamiento auto-derivado las respeta.
  const _wuCli=_wuClienteActual();
  // `limitationsFor` (no `parseLimitations`): el calentamiento respeta TAMBIÉN el dolor que la
  // persona reportó, no solo lo que escribió el coach. Es la ventana que quedó abierta en v424
  // con otra cara — entonces el calentamiento ignoraba las notas; hasta hoy ignoraba el dolor.
  const _wuLim=(_wuCli&&typeof limitationsFor==='function')?limitationsFor(_wuCli,Date.now()).keys:null;
  // 🔒 v644 · El desplazamiento se deriva de la RUTINA GUARDADA, no del día y no de la rutina que
  // ya adaptó el ánimo (`CUR.activeRoutine` ES la adaptada): mientras el coach no toque el plan, el
  // calentamiento es exactamente el mismo, que es lo que el PO pidió. Si la rutina no se encuentra
  // guardada (un entrenamiento rápido, una rutina elegida a mano), se usa la que se está entrenando.
  const _wuRutId=CUR.activeRoutine&&CUR.activeRoutine.id;
  const _wuGuardada=(_wuCli&&(_wuCli.routines||[]).find(r=>r&&r.id===_wuRutId))||CUR.activeRoutine;
  const auto=buildWarmup(exercises,_wuLim,wuOptsFor(_wuCli,_wuGuardada));
  const sessionLabel=auto.sessionLabel;
  // Las piezas de la receta traen SU dosis (el cardio con sus minutos, el puente con su pausa): se conserva aunque
  // la persona reacomode la lista.
  const _autoPiezas=[auto.general,...auto.piso,...auto.pie].filter(Boolean);
  const _pieza=id=>_autoPiezas.find(p=>p.id===id)||findWarmupEx(id);
  // v761 · QUÉ LISTA MANDA: lo que la persona personalizó > la lista manual del coach (`routine.warmup`) > la receta.
  // Las dos listas guardadas pasan por `wuListaVigente`: lo retirado se pinta con su reemplazo, y SIEMPRE en el orden
  // fijo (cardio → colchoneta → de pie). 🔒 v642 · una lista que no resuelve NINGÚN id queda vacía y cae a la
  // siguiente, así que no hay tarjeta muerta con «0/0» y una insignia que nunca pasa a verde.
  let _propia=wuListaVigente(_wuCli&&_wuCli.warmupOwn&&_wuCli.warmupOwn[rid],findWarmupEx);
  const _coach=wuListaVigente(CUR.activeRoutine&&CUR.activeRoutine.warmup,findWarmupEx);
  // v771 · una lista propia que fue solo un roce se borra (ver `wuCurarRoce`). Solo lo hace quien entrena (o el coach consigo
  // mismo), nunca el coach mirando la ficha de otra persona.
  if(_propia.length&&(CUR.loggedAs!=='coach'||(_wuCli&&_wuCli.isSelf))&&wuCurarRoce(_wuCli,rid,_propia,_coach.length?_coach:_autoPiezas.map(p=>p.id))) _propia=[];
  // v771 · y la que queda pasa por el filtro de lesiones (la del coach, no: se marca, v642).
  _propia=wuPropiaSegura(_propia,findWarmupEx,_wuLim);
  const _sel=wuElegirLista(_propia,_coach,_autoPiezas.map(p=>p.id));
  const items=_sel.ids.map(_pieza).filter(Boolean);
  // v823 · con cólicos (periodo), las piezas de movilidad que falten se SUMAN a la lista que manda, solo hoy y solo para
  // quien entrena. No entran a `WU_CTX.ids`: no se pueden editar ni quedan guardadas en su calentamiento propio.
  const _ad=CUR.loggedAs!=='coach'&&CUR.activeRoutine&&CUR.activeRoutine.adapt;
  const _masIds=(_ad&&Array.isArray(_ad.warmupMas))?wuPropiaSegura(_ad.warmupMas.filter(id=>items.every(p=>p.id!==id)),findWarmupEx,_wuLim):[];
  const _mas=_masIds.map(_pieza).filter(Boolean);
  const _esMas=id=>_mas.some(p=>p.id===id);
  const _baseIds=items.map(p=>p.id);
  items.push(..._mas);
  const total=items.length;
  // Sin un solo movimiento que ofrecer no se pinta la tarjeta: más vale nada que una tarjeta muerta
  // con una insignia que le pide calentar y una lista donde no hay con qué.
  if(!total){ con.innerHTML=''; WU_CTX=null; return; }
  // Editar solo lo puede hacer quien entrena (no el coach mirando) y sobre una rutina GUARDADA: la personalización
  // vive por rutina, y un entrenamiento rápido no es una.
  const _edita=!!_wuCli&&CUR.loggedAs!=='coach'&&!!rid&&(_wuCli.routines||[]).some(r=>r&&r.id===rid);
  WU_CTX={exercises,rid,ids:_baseIds,lim:_wuLim,fuente:_sel.fuente,edita:_edita};
  // Si la persona ya la había abierto, se repinta ABIERTA (ver toggleWarmup): así un repintado
  // del guiado no le cambia el alto de lo que está mirando.
  const _wuOpen=wuIsOpen(rid);

  // 🔴 v642 · EL AVISO «OJO CON SU ZONA» TAMBIÉN AQUÍ, NO SOLO EN EL EDITOR DEL COACH.
  // El calentamiento MANUAL (`routine.warmup`) es la única superficie que NO se filtra, y está
  // bien así: ahí decide una persona y hacerle desaparecer opciones en silencio sería peor
  // (`avi-core.js`, sobre `warmupWarnZones`). Pero el chip que existe para que eso se VEA vivía
  // SOLO en `renderRfWarmup`/`openWarmPicker` (app-3-coach) — o sea, en una pantalla a la que
  // nadie vuelve después de guardar. Quien entrena no veía absolutamente nada.
  // Medido el 20-sep (auditoría del calentamiento, E2+E3 por separado): el propio PO entrenaba
  // `we5` y `wai3` con una bandera roja ACTIVA (muslo por detrás, 14-sep) sin un solo aviso,
  // porque armó esa lista el 10-sep — cuatro días ANTES de lesionarse. Un aviso que solo existe
  // en el momento de configurar no protege de lo que pasa DESPUÉS.
  // 🔒 Se pinta para TODAS las filas a propósito, no solo las manuales: en el auto-derivado el
  // filtro ya quitó lo contraindicado, así que `warmupWarnZones` devuelve [] y no pinta nada — y
  // si mañana ese filtro se rompe, esto AVISA en vez de callar. Misma fuente que el editor
  // (`warmupWarnZones`/`warmupWarnText`), jamás una segunda lista: así es como se separan.
  // 🔒 El aviso va también en la CABECERA porque la tarjeta llega COLAPSADA: un aviso escondido
  // detrás de un toque es un aviso que no existe.
  const _wuItems=items;
  const _wuZonasDe=(ex)=>(typeof warmupWarnZones==='function')?warmupWarnZones(ex,_wuLim):[];
  const _wuTxt=(z)=>(typeof warmupWarnText==='function')?warmupWarnText(z,true):'';
  // v721 · el aviso lleva el ícono de alerta de la marca, no el emoji (el mismo del guiado, plan F4).
  const _wuAlerta=_gmIco('alert',12,'⚠️');
  const _wuAvisoFila=(ex)=>{
    const z=_wuZonasDe(ex); const t=z.length?_wuTxt(z):'';
    return t?`<div class="wu-ex-warn">${_wuAlerta} ${esc(t)}</div>`:'';
  };
  const _wuZonas=[];
  _wuItems.forEach(ex=>_wuZonasDe(ex).forEach(z=>{ if(_wuZonas.indexOf(z)<0)_wuZonas.push(z); }));
  const _wuAvisoCab=(()=>{ const t=_wuZonas.length?_wuTxt(_wuZonas):''; return t?`<div class="wu-warn-head">${_wuAlerta} ${esc(t)}</div>`:''; })();

  // v761 · TRES GRUPOS EN ORDEN FIJO (maqueta aprobada del 28-nov): cada grupo lleva su rótulo «N · TÍTULO · apunte» y
  // un grupo vacío no se pinta. La fila: la casilla, la foto (si hay), el nombre con su dosis, y a la derecha la guía,
  // la manija ≡ (solo si hay con quién acomodarse en SU grupo) y «Cambiar».
  // v764 · con foto, la FOTO es la guía (lleva un ▷ chico encima) y el ▷ aparte no se pinta: la maqueta aprobada no lo
  // tenía y, a 390 px, foto + ▷ + ≡ + «Cambiar» dejaban el nombre en una palabra por renglón y corrían «Cambiar» fuera de su línea.
  // v766 · A 360 px no cabe todo en una línea: con letra normal el nombre quedaba en ~70 px (una palabra por
  // renglón) y con «Muy grande» (zoom 1,4) «Cambiar» se salía de la tarjeta y la ≡ pisaba el nombre. La fila
  // ENVUELVE (`flex-wrap`): el nombre pide 140 px y, si no los tiene, ≡ y «Cambiar» bajan a su propia línea a la
  // derecha. Para que TODAS las filas envuelvan igual (y «Cambiar» no salte de sitio entre una fila y otra), las
  // piezas fijas miden lo mismo en todas: la miniatura va SIEMPRE (sin foto, un cuadro con ▷, como los «foto» de
  // la maqueta aprobada) y, donde no hay manija, queda su hueco.
  const grupos=wuAgrupar(items);
  const exRow=(ex,grupoN)=>{
    const d=rid&&wuIsDone(rid,ex.id); // estado persistido: queda marcado al salir y volver
    const img=warmupImgSrc(ex.id);
    const _tagMas=_esMas(ex.id)?' <span class="gm-hoy-tag">Para los cólicos</span>':'';
    return `
    <div id="wu-row-${ex.id}" class="wu-ex-row" data-wurow="${ex.id}" onclick="wuToggle('${ex.id}')" style="opacity:${d?'.5':'1'}">
      <button id="wu-btn-${ex.id}" class="wu-check-btn" aria-label="Marcar ${esc(ex.name)}" onclick="event.stopPropagation();wuToggle('${ex.id}')" style="${d?'background:var(--g);border-color:var(--g)':''}">${d?'✓':''}</button>
      <button class="wu-guide-btn wu-ex-foto${img?'':' wu-ex-foto-vacia'}" aria-label="Ver cómo se hace ${esc(ex.name)}: guía y video" title="Cómo se hace (guía + video)" onclick="event.stopPropagation();openWarmupDetail('${ex.id}')">${img?`<img class="wu-ex-img" src="${img}" alt="" loading="lazy" onerror="this.remove()">`:''}<span class="wu-ex-foto-play">${_gmIco('play',img?11:15,'▷')}</span></button>
      <div class="wu-ex-info">
        <div class="wu-ex-name">${esc(ex.name)}${_tagMas}</div>
        <div class="wu-ex-reps">${esc(ex.reps)}</div>
        ${_wuAvisoFila(ex)}
      </div>
      ${_edita&&!_esMas(ex.id)?`<div class="wu-ex-acts">
        ${grupoN>1?`<button class="wu-handle" aria-label="Arrastra para acomodar ${esc(ex.name)}" title="Arrastra para acomodar" onclick="event.stopPropagation()" onpointerdown="wuDragIniciar(event,'${ex.id}')">≡</button>`:'<span class="wu-hueco-manija" aria-hidden="true"></span>'}
        <button class="wu-cambiar" onclick="event.stopPropagation();wuAbrirCambiar('${ex.id}')">Cambiar</button>
      </div>`:''}
    </div>`;
  };

  // La "Aproximación" (series con % del peso) vive en los Sets de calentamiento POR ejercicio (en
  // cada tarjeta) — aquí no se duplica. v721 · pero es el paso 4 de la receta y llega oculto tras
  // un «Mostrar»: una línea al final dice dónde está, solo si la sesión trae algo con peso.
  // v842 · si el primero con peso es una máquina asistida, ahí no hay «Mostrar»: se nombra el ejercicio donde sí está.
  const _wuDonde=(exercises||[]).find(llevaAproximacion), _wuPrimero=(exercises||[]).find(e=>exTrack(e)==='peso_reps');
  const _wuAprox=_wuDonde
    ?`<div class="wu-aprox-nota"><span class="wu-ic">${_gmIco('flame',14,'')}</span> Después, en ${_wuDonde===_wuPrimero?'tu primer ejercicio con peso':'«'+esc(_wuDonde.name)+'»'}, toca «Mostrar» en «Sets de calentamiento»: son tus series livianas antes de las de verdad.</div>`:'';
  // v721 · EL CARDIO SUAVE, paso 1 de toda receta. «Ya vengo caliente» lo da por hecho a quien llegó
  // caminando o en bici: salta SOLO este bloque, nunca la movilidad ni la aproximación (Laura §4).
  // Es la misma marca que su ✓ (`wuToggle`), así que no hay un segundo estado que se pueda separar.
  const _cardio=grupos.cardio[0]||null;
  const _wuGenHecho=!!(_cardio&&rid&&wuIsDone(rid,_cardio.id));
  const _wuCaliente=_cardio
    ?`<button type="button" id="wu-caliente" class="wu-caliente" data-gen="${_cardio.id}" onclick="event.stopPropagation();wuYaCaliente('${_cardio.id}')"${_wuGenHecho?' hidden':''}>Ya vengo caliente</button>`:'';
  const _wuGrupo=(k,primero)=>{
    const lista=grupos[k]; if(!lista.length) return '';
    const r=WU_POS_ROTULO[k];
    return `<div class="wu-grp" data-wugrp="${k}"><div class="wu-section-title wu-grp-title"${primero?'':' style="margin-top:14px"'}><span>${r.n} · ${r.titulo}${r.apunte?` <span class="wu-grp-apunte">· ${r.apunte}</span>`:''}</span>${k==='cardio'?_wuCaliente:''}</div>
      ${lista.map(ex=>exRow(ex,lista.length)).join('')}</div>`;
  };
  let _prim=true;
  const _cuerpo=WU_POS.map(k=>{ const h=_wuGrupo(k,_prim); if(h)_prim=false; return h; }).join('');
  const _min=wuMinutos(items);
  const _resumen=`<div class="wu-sum">${total} ejercicio${total!==1?'s':''}${_mas.length?` (${_mas.length} para los cólicos)`:''} · unos ${_min} min · hazlos en este orden</div>`;
  const _origen=_coach.length?'tu coach':'la app';
  const _volver=_sel.fuente==='asesorado'?'<button type="button" class="wu-back" onclick="event.stopPropagation();wuVolverApp()">Volver al calentamiento de '+_origen+'</button>':'';
  const _pie=_edita?`
        <button type="button" class="wu-add" onclick="event.stopPropagation();wuAbrirAgregar()">＋ Agregar ejercicio</button>
        <div class="wu-note">${_sel.fuente==='asesorado'?'Este es tu calentamiento. Queda guardado para tus próximos días de esta rutina.':'Puedes dejar el de '+_origen+' tal cual o armar el tuyo: agregar, quitar, cambiar y acomodar. Queda guardado para tus próximos días de esta rutina.'}</div>
        ${_volver}`:'';

  con.innerHTML=`
    <div class="wu-card">
      <div class="wu-header" onclick="toggleWarmup()">
        <div>
          <div class="wu-title"><span class="wu-ic">${_gmIco('flame',17,'')}</span>Calentamiento — ${_sel.fuente==='asesorado'?'el tuyo':esc(sessionLabel)}</div>
          <div id="wu-status-badge" class="wu-badge">Calentar antes de empezar</div>
          ${_wuAvisoCab}
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <div class="wu-prog-txt"><span id="wu-prog-num">0/${total}</span></div>
          <div class="wu-chev" id="wu-chev"${_wuOpen?' style="transform:rotate(180deg)"':''}>▼</div>
        </div>
      </div>
      <div class="wu-prog-bar"><div class="wu-prog-fill" id="wu-prog-fill"></div></div>

      <div id="wu-body" class="wu-body${_wuOpen?' open':''}">
        ${_resumen}
        ${_cuerpo}
        ${_pie}
        ${_wuAprox}
      </div>
    </div>`;
  updateWarmupProgress(); // refleja el calentamiento ya marcado (persistido)
}

// ══════════ v761 · EDITAR EL CALENTAMIENTO (la persona; el coach reusa la hoja y el arrastre) ══════════
// UNA sola superficie de edición para los dos lados: `WU_ED` dice de dónde sale la lista, adónde se guarda y cómo se
// repinta. La lógica de qué cambia vive PURA en avi-core (`wuCambiar`, `wuReordenar`…): aquí solo se pinta y se delega.
let WU_ED=null;
function _wuEdPersona(){
  return {
    ids:()=>WU_CTX?WU_CTX.ids.slice():[],
    lim:()=>WU_CTX?WU_CTX.lim:null,        // la persona NO ve lo que choca con su zona
    chip:()=>'',
    ok:()=>true,
    set:ids=>wuGuardarPropia(ids),
    sinVacio:true,                          // la persona no se queda con la tarjeta vacía: vuelve al original
  };
}
// Guarda la lista de la persona POR RUTINA en `warmupOwn` de SU perfil: un campo que ella sí puede escribir (la regla de
// la base del 21-nov solo le quita payments, tier, suspended, courtesy y proTrialUntil) y que viaja por `ax_c` con el
// resto de su perfil, igual que `habits` o `swapLog`. NO es `routine.warmup`: ese es del coach, y las rutinas viajan
// enteras, así que lo de la persona se pisaría con cada guardado del coach (y al revés).
function wuGuardarPropia(ids){
  const c=_wuClienteActual(); if(!c||!WU_CTX||!WU_CTX.rid) return false;
  const nuevo=wuOwnConGuardado(c.warmupOwn,WU_CTX.rid,(ids&&ids.length)?ids:null,c.routines);
  // Sin nada que guardar se QUITA la clave del perfil. Una excepción: el coach entrenando consigo mismo (`isSelf`), cuya vista
  // sale de una lista blanca y se fusiona con la copia guardada (`mergeOwnProfile`): si la clave simplemente faltara, la fusión la
  // resucitaría desde la copia vieja, así que ahí se pisa con `{}` (no inventa nada: solo existe tras haber personalizado).
  if(nuevo) c.warmupOwn=nuevo; else if(c.isSelf) c.warmupOwn={}; else delete c.warmupOwn;
  // v771 · la rutina queda marcada como «guardada a propósito» (o desmarcada si volvió a la de la app): `renderWarmup` solo
  // borra, por ser un roce, las listas que NO están marcadas. Va en el perfil igual que `warmupOwn` (misma regla para `isSelf`).
  const hecho=wuHechoConGuardado(c.warmupOwnHecho,WU_CTX.rid,!!(ids&&ids.length),c.routines);
  if(hecho) c.warmupOwnHecho=hecho; else if(c.isSelf) c.warmupOwnHecho=[]; else delete c.warmupOwnHecho;
  if(typeof sv==='function') sv('ax_c',DB.clients);
  renderWarmup(WU_CTX.exercises);
  return true;
}
function wuVolverApp(){
  if(!WU_CTX) return;
  wuGuardarPropia(null);
  if(typeof toast==='function') toast('Volviste al calentamiento original');
}
const _WU_POS_ETIQ={cardio:'cardio',piso:'colchoneta',pie:'de pie'};
function _wuHoja(titulo,sub,cuerpo,pie){
  document.getElementById('wus-title').textContent=titulo;
  document.getElementById('wus-sub').textContent=sub||'';
  document.getElementById('wus-body').innerHTML=cuerpo;
  document.getElementById('wus-foot').innerHTML=pie||'';
  om('m-wusheet');
}
function wuAbrirCambiar(id,ed){
  WU_ED=ed||_wuEdPersona();
  const viejo=findWarmupEx(id); if(!viejo) return;
  const lim=WU_ED.lim();
  const ops=wuOpcionesCambiar(WARMUP_LIBRARY,id,{ya:WU_ED.ids(),lim});
  const pos=wuPosDe(viejo);
  const fila=o=>`<div class="wus-row" onclick="wuElegirCambio('${id}','${o.p.id}')">
      <div class="wus-info"><div class="wus-name">${esc(o.p.name)}</div><div class="wus-reps">${esc(o.p.reps)}${o.mismoGrupo?'':` · <b>${_WU_POS_ETIQ[o.pos]}</b>`}</div>${WU_ED.chip(o.p)}</div>
      <span class="wus-elegir">Elegir</span></div>`;
  const cuerpo=ops.length?ops.map(fila).join(''):'<div class="wu-note">No hay otro ejercicio que se pueda poner aquí.</div>';
  const sub=pos==='cardio'?'Otras formas de calentar con cardio suave.':(pos==='piso'?'Primero salen los de la colchoneta, para que no te toque pararte.':'Primero salen los de pie, que son los que te dejan listo para entrenar.');
  _wuHoja('Cambiar «'+viejo.name+'»',sub,
    cuerpo+((pos!=='cardio'||(lim&&lim.length))?`<div class="wu-note">${pos!=='cardio'?'Si eliges uno de otro grupo, se pasa solo a ese grupo.':''}${lim&&lim.length?' No te mostramos los que chocan con tu lesión.':''}</div>`:''),
    `<button type="button" class="wus-quitar" onclick="wuQuitarEj('${id}')">Quitar este ejercicio</button>`);
}
function wuElegirCambio(viejo,nuevo){
  if(!WU_ED) return;
  const p=findWarmupEx(nuevo);
  if(!WU_ED.ok(p)) return;
  cm('m-wusheet');
  WU_ED.set(wuCambiar(WU_ED.ids(),findWarmupEx,viejo,nuevo));
}
function wuQuitarEj(id){
  if(!WU_ED) return;
  const resto=wuQuitar(WU_ED.ids(),findWarmupEx,id);
  cm('m-wusheet');
  // Si era el último, no se deja la tarjeta vacía: se vuelve al original (en la persona; el coach SÍ puede dejarla vacía).
  if(!resto.length&&WU_ED.sinVacio&&typeof toast==='function') toast('Ese era el último: volviste al calentamiento original');
  WU_ED.set(resto);
}
function wuAbrirAgregar(ed){
  WU_ED=ed||_wuEdPersona();
  const ya=WU_ED.ids();
  const g=wuOpcionesAgregar(WARMUP_LIBRARY,{ya,lim:WU_ED.lim()});
  const tit={cardio:'Cardio',piso:'En la colchoneta',pie:'De pie'};
  const cuerpo=WU_POS.map(k=>g[k].length?`<div class="wus-grp">${tit[k]}</div>`+g[k].map(o=>{
    const usado=o.ya;
    return `<div class="wus-row${usado?' wus-usado':''}" data-wp="${o.p.id}" ${usado?'':`onclick="wuElegirAgregar('${o.p.id}')"`}>
      <div class="wus-info"><div class="wus-name">${esc(o.p.name)}</div><div class="wus-reps">${esc(o.p.reps)}</div>${WU_ED.chip(o.p)}</div>
      <span class="wus-elegir" data-wptick>${usado?'✓':'Agregar'}</span></div>`;}).join(''):'').join('');
  _wuHoja('Agregar ejercicio','Lo que agregues cae al final de su grupo.',cuerpo,'');
}
function wuElegirAgregar(id){
  if(!WU_ED) return;
  const p=findWarmupEx(id);
  if(!WU_ED.ok(p)) return;
  cm('m-wusheet');
  WU_ED.set(wuAgregar(WU_ED.ids(),findWarmupEx,id));
}

// ── Arrastrar con la manija ≡ (pointer events: sirve con el dedo y con el ratón) ──
// SOLO dentro del grupo de la fila: las filas hermanas (`[data-wurow]`) comparten contenedor con las de su grupo y con
// nadie más, así que no hay forma de sacarla. Mientras se arrastra, las demás se corren con `transform` (sin tocar el
// DOM) para abrir el hueco; al soltar se calcula el puesto y se delega en `wuReordenar`. El cardio, que va solo, no
// lleva manija.
// v771 · CON EL DEDO O EL LÁPIZ SE ARRASTRA SOLO CON PRESIÓN LARGA (300 ms). Hasta v770 la manija arrancaba al primer contacto y
// llevaba `touch-action:none`: un dedo que entraba por ahí a hacer scroll no desplazaba la pantalla y, al recorrer media fila,
// reordenaba y GUARDABA la lista (12 personas con la lista congelada por un roce). Ahora el `pointerdown` no se cancela: si el
// dedo se mueve más de 8 px antes de los 300 ms, o llega `pointercancel` (el navegador tomó el gesto para desplazar), se
// suelta y la pantalla se desplaza normal. Al vencer, la fila se levanta, vibra una vez y desde ahí un `touchmove` NO pasivo
// impide el desplazamiento mientras dure el arrastre. El ratón no cambia: arrastra de inmediato.
let WU_DRAG=null, WU_PRESION=null;
const WU_PRESION_MS=300, WU_PRESION_MOV=8;
function _wuSinMenu(e){ if(e.cancelable) e.preventDefault(); }
function wuDragIniciar(ev,id,ed){
  if(ev.button>0) return;
  WU_ED=ed||_wuEdPersona();
  const h=ev.currentTarget, row=h.closest('[data-wurow]'); if(!row) return;
  const grp=row.parentElement;
  const rows=[...grp.children].filter(x=>x.hasAttribute('data-wurow'));
  if(rows.length<2) return;
  ev.stopPropagation();
  if(ev.pointerType&&ev.pointerType!=='mouse'){
    wuPresionCancelar();
    WU_PRESION={h,row,rows,id,pid:ev.pointerId,x0:ev.clientX,y0:ev.clientY,y:ev.clientY,t:setTimeout(wuPresionVence,WU_PRESION_MS)};
    h.addEventListener('pointermove',wuPresionMover);
    h.addEventListener('pointerup',wuPresionCancelar);
    h.addEventListener('pointercancel',wuPresionCancelar);
    h.addEventListener('contextmenu',_wuSinMenu);
    return;
  }
  ev.preventDefault();
  wuDragArrancar(h,row,rows,id,ev.pointerId,ev.clientY);
}
function wuPresionMover(ev){
  const p=WU_PRESION; if(!p||ev.pointerId!==p.pid) return;
  p.y=ev.clientY;
  if(Math.hypot(ev.clientX-p.x0,ev.clientY-p.y0)>WU_PRESION_MOV) wuPresionCancelar();
}
function wuPresionCancelar(){
  const p=WU_PRESION; if(!p) return;
  clearTimeout(p.t);
  p.h.removeEventListener('pointermove',wuPresionMover);
  p.h.removeEventListener('pointerup',wuPresionCancelar);
  p.h.removeEventListener('pointercancel',wuPresionCancelar);
  p.h.removeEventListener('contextmenu',_wuSinMenu);
  WU_PRESION=null;
}
function wuPresionVence(){
  const p=WU_PRESION; if(!p) return;
  wuPresionCancelar();
  // el dedo ya está abajo: desde aquí el gesto es de la fila, no de la pantalla
  p.h.addEventListener('touchmove',_wuSinMenu,{passive:false});
  p.h.addEventListener('contextmenu',_wuSinMenu);
  wuDragArrancar(p.h,p.row,p.rows,p.id,p.pid,p.y);
  if(navigator.vibrate) navigator.vibrate(10);
}
function wuDragArrancar(h,row,rows,id,pid,y){
  try{ h.setPointerCapture(pid); }catch(_){}
  const r0=row.getBoundingClientRect();
  const i0=rows.indexOf(row);
  WU_DRAG={id,row,rows,h,pid,y0:y,top:r0.top,alto:r0.height,idx:i0,to:i0,
    mids:rows.map(r=>{const b=r.getBoundingClientRect();return b.top+b.height/2;})};
  row.classList.add('wu-lift');
  h.addEventListener('pointermove',wuDragMover);
  h.addEventListener('pointerup',wuDragSoltar);
  h.addEventListener('pointercancel',wuDragCancelar);
}
function wuDragMover(ev){
  const d=WU_DRAG; if(!d||ev.pointerId!==d.pid) return;
  const dy=ev.clientY-d.y0;
  d.row.style.transform='translateY('+dy+'px) scale(1.02)';
  const centro=d.top+d.alto/2+dy;
  let to=0; d.rows.forEach((r,i)=>{ if(r!==d.row&&centro>d.mids[i]) to++; });
  d.to=to;
  d.rows.forEach((r,i)=>{
    if(r===d.row) return;
    let s=0;
    if(i>d.idx&&i<=to) s=-d.alto;
    else if(i<d.idx&&i>=to) s=d.alto;
    r.style.transform=s?'translateY('+s+'px)':'';
  });
}
function _wuDragLimpiar(){
  const d=WU_DRAG; if(!d) return null;
  d.h.removeEventListener('pointermove',wuDragMover);
  d.h.removeEventListener('pointerup',wuDragSoltar);
  d.h.removeEventListener('pointercancel',wuDragCancelar);
  d.h.removeEventListener('touchmove',_wuSinMenu);
  d.h.removeEventListener('contextmenu',_wuSinMenu);
  try{ d.h.releasePointerCapture(d.pid); }catch(_){}
  d.rows.forEach(r=>{ r.style.transform=''; });
  d.row.classList.remove('wu-lift');
  WU_DRAG=null;
  return d;
}
function wuDragSoltar(ev){
  const d=WU_DRAG; if(!d||ev.pointerId!==d.pid) return;
  _wuDragLimpiar();
  if(d.to!==d.idx&&WU_ED) WU_ED.set(wuReordenar(WU_ED.ids(),findWarmupEx,d.id,d.to));
}
function wuDragCancelar(ev){ if(WU_DRAG&&ev.pointerId===WU_DRAG.pid) _wuDragLimpiar(); }

// Abierto/cerrado de la tarjeta de calentamiento de la sesión. PERSISTE (v572).
// 🔴 Vivía SOLO en el DOM, y el guiado repinta entero por cualquier cosa (mostrar los sets de
// calentamiento de un ejercicio, el lastre, reordenar): cada repintado la volvía a dibujar
// CERRADA. Con la tarjeta abierta eso encoge de golpe lo que hay ARRIBA y la lista se corre
// sola — medido en `_repro-saltos-entreno.mjs`: **543 px** al tocar «Mostrar» (reporte del PO,
// 4-sep-2026: «cuando le doy en mostrar calentamiento da un salto hacia abajo»). El estado que
// la persona eligió no puede vivir donde el próximo repintado lo borra: va en la misma clase de
// clave que `wshow_` de los sets por ejercicio.
function wuOpenKey(rid){return `wuopen_${rid}`}
function wuIsOpen(rid){return !!rid&&localStorage.getItem(wuOpenKey(rid))==='1'}
function toggleWarmup(){
  const body=document.getElementById('wu-body');
  const chev=document.getElementById('wu-chev');
  if(!body)return;
  const open=body.classList.toggle('open');
  chev.style.transform=open?'rotate(180deg)':'rotate(0deg)';
  const rid=CUR.activeRoutine&&CUR.activeRoutine.id;
  if(rid)localStorage.setItem(wuOpenKey(rid),open?'1':'0');
}


let CUR_EX_YT_QUERY = '';
let CUR_EX_REF = null; // ejercicio de biblioteca en edición (env), o null si no editable

// ══════════ GLOSARIO (tap-to-explain) ══════════
// Términos técnicos que un principiante no entiende. En la guía y la nota de coach
// se resaltan y, al tocarlos, abren una explicación en lenguaje simple. Pedido de
// Camilo 2026-06-09 ("nombres técnicos como omóplato necesitan una descripción").
const GLOSS=[
  {k:'omoplato',t:'Omóplato (escápula)',terms:['omóplatos','omóplato','escápulas','escápula'],b:'El hueso plano de la espalda alta, detrás de cada hombro. "Juntar los omóplatos" es llevarlos hacia atrás y al centro, como apretando un lápiz entre ellos.'},
  {k:'bisagra',t:'Bisagra de cadera',terms:['bisagra de cadera','bisagra'],b:'Empujar la cola hacia atrás doblando poco las rodillas, con la espalda recta. El movimiento sale de la cadera, no de la cintura — como cerrar una puerta con la cadera.'},
  {k:'protraccion',t:'Protracción',terms:['protracción'],b:'Separar los hombros hacia adelante, alejando los omóplatos entre sí.'},
  {k:'retraccion',t:'Retracción',terms:['retracción'],b:'Llevar los hombros hacia atrás juntando los omóplatos.'},
  {k:'isometrico',t:'Isométrico',terms:['isométricos','isométrico','isométrica'],b:'Ejercicio en el que aguantas una posición fija sin moverte (como la plancha). El músculo trabaja sin cambiar de largo.'},
  {k:'excentrico',t:'Fase excéntrica',terms:['excéntricos','excéntrico','excéntrica'],b:'La parte del movimiento en que el músculo se alarga bajo tensión, normalmente la bajada del peso. Hacerla lenta da más resultados.'},
  {k:'concentrico',t:'Fase concéntrica',terms:['concéntrico','concéntrica'],b:'La parte en que el músculo se acorta y levanta o empuja el peso (la subida).'},
  {k:'aduccion',t:'Aducción',terms:['aducción'],b:'Acercar una pierna o brazo hacia el centro del cuerpo (juntar).'},
  {k:'abduccion',t:'Abducción',terms:['abducción'],b:'Alejar una pierna o brazo del centro del cuerpo (abrir).'},
  {k:'propiocepcion',t:'Propiocepción',terms:['propiocepción','propioceptivo'],b:'El sentido de saber dónde está tu cuerpo en el espacio y mantener el equilibrio sin mirarte.'},
  {k:'manguito',t:'Manguito rotador',terms:['manguito rotador','manguito'],b:'Grupo de músculos pequeños que estabilizan el hombro. Cuidarlos previene lesiones.'},
  {k:'serrato',t:'Serrato',terms:['serrato'],b:'Músculo a los lados de las costillas, bajo la axila; ayuda a mover el omóplato.'},
  {k:'romboides',t:'Romboides',terms:['romboides'],b:'Músculos entre los omóplatos que los juntan hacia el centro de la espalda.'},
  {k:'soleo',t:'Sóleo',terms:['sóleo'],b:'Músculo profundo de la pantorrilla; trabaja sobre todo con la rodilla doblada.'},
  {k:'gastrocnemio',t:'Gastrocnemio',terms:['gastrocnemio'],b:'El músculo visible de la pantorrilla (el "gemelo").'},
  {k:'valsalva',t:'Maniobra de Valsalva',terms:['valsalva','maniobra de valsalva'],b:'Antes de levantar un peso grande: toma aire, llena la barriga y apriétala como si fueras a aguantar la respiración. Crea presión que protege la columna. Suelta el aire al terminar la repetición.'},
  {k:'tempo',t:'Tempo',terms:['tempo'],b:'La velocidad a la que haces cada parte del movimiento (bajar, pausar, subir). Bajar lento — por ejemplo en 3 segundos — da más resultados que dejar caer el peso.'},
  {k:'lumbar',t:'Zona lumbar',terms:['zona lumbar','lumbar'],b:'La parte baja de la espalda, justo encima de las nalgas. "Lumbar neutra" = ni arqueada ni redondeada de más, en su curva natural.'},
  {k:'valgo',t:'Valgo de rodilla',terms:['valgo'],b:'Cuando las rodillas se van hacia adentro al agacharte o subir. Hay que evitarlo: las rodillas siguen la dirección de los pies.'},
  {k:'core',t:'Core',terms:['core'],b:'El centro del cuerpo: abdomen, baja espalda y pelvis que te estabilizan. Un core fuerte protege la columna en todos los ejercicios.'},
  {k:'supino',t:'Agarre supino / prono',terms:['supino','supina','supinar','supinas','prono','prona'],b:'Supino = palmas hacia arriba o hacia ti. Prono = palmas hacia abajo o al frente. "Supinar la muñeca" es girarla para que la palma mire hacia arriba.'},
  {k:'femoral',t:'Femoral (isquiotibiales)',terms:['femoral','isquiotibiales'],b:'Los músculos de la parte de atrás del muslo. Doblan la rodilla y trabajan al estirar la cadera (como en el peso muerto rumano).'},
  {k:'dorsal',t:'Dorsal ancho',terms:['dorsal ancho','dorsales','dorsal'],b:'El músculo grande de la espalda que da la forma de "V". Trabaja al jalar o remar llevando los codos hacia abajo y atrás.'},
  {k:'gluteomedio',t:'Glúteo medio',terms:['glúteo medio'],b:'El músculo del lado de la cadera (no la nalga grande). Estabiliza la pelvis y evita que las rodillas se vayan hacia adentro.'},
  {k:'deltoides',t:'Deltoides',terms:['deltoides','deltoide'],b:'El músculo redondeado del hombro. Tiene tres partes: frontal, lateral (la que da anchura) y posterior (atrás).'},
  {k:'pectoral',t:'Pectoral',terms:['pectoral mayor','pectorales','pectoral'],b:'El músculo del pecho. Trabaja al empujar hacia adelante o arriba (press, flexiones, aperturas).'},
  {k:'clavicular',t:'Pecho clavicular (superior)',terms:['clavicular','clavícula'],b:'La parte de arriba del pecho, cerca de la clavícula (el hueso bajo el cuello). El press inclinado la trabaja más.'},
  {k:'erectores',t:'Erectores de la columna',terms:['erectores'],b:'Los músculos largos a los lados de la columna que mantienen la espalda erguida y recta.'},
  {k:'braquial',t:'Braquial y braquiorradial',terms:['braquiorradial','braquial'],b:'Músculos del brazo y antebrazo que ayudan al bíceps a doblar el codo. El agarre tipo martillo los trabaja más.'},
];
const _glossEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
let _glossRe=null,_glossMap=null;
function _glossInit(){
  const items=[];
  GLOSS.forEach(g=>g.terms.forEach(t=>items.push({term:t,key:g.k})));
  items.sort((a,b)=>b.term.length-a.term.length); // los largos primero (alternación es leftmost-first)
  _glossMap={}; items.forEach(i=>{ const lk=i.term.toLowerCase(); if(!(lk in _glossMap))_glossMap[lk]=i.key; });
  const alts=items.map(i=>_glossEsc(i.term)).join('|');
  // borde consumido a la izquierda + lookahead a la derecha (sin lookbehind: compat iOS viejo)
  _glossRe=new RegExp('(^|[^\\p{L}\\p{N}])('+alts+')(?=$|[^\\p{L}\\p{N}])','giu');
}
// Devuelve HTML seguro: escapa el texto y envuelve los términos conocidos en spans tocables.
function glossarize(text){
  if(!text) return '';
  if(!_glossRe){ try{ _glossInit(); }catch(e){ return esc(text); } }
  try{
    return esc(text).replace(_glossRe,(full,pre,term)=>{
      const key=_glossMap[term.toLowerCase()];
      if(!key) return full;
      return pre+'<span class="gloss-term" onclick="showGloss(event,\''+key+'\')">'+term+'<span class="gloss-i">ⓘ</span></span>';
    });
  }catch(e){ return esc(text); }
}
function showGloss(ev,key){
  if(ev){ ev.stopPropagation(); }
  const g=GLOSS.find(x=>x.k===key); if(!g) return;
  let el=document.getElementById('gloss-pop');
  if(!el){ el=document.createElement('div'); el.id='gloss-pop'; el.className='gloss-pop'; el.addEventListener('click',function(e){ if(e.target===el) closeGloss(); }); document.body.appendChild(el); }
  el.innerHTML='<div class="gloss-card"><div class="gloss-card-t">'+esc(g.t)+'</div><div class="gloss-card-b">'+esc(g.b)+'</div><button class="gloss-card-x" onclick="closeGloss()">Entendido</button></div>';
  el.classList.add('on');
}
function closeGloss(){ const el=document.getElementById('gloss-pop'); if(el) el.classList.remove('on'); }

function openExDetail(exId, forceCoachView){
  const inLib = DB.exercises.find(e=>e.id===exId);
  let ex = inLib;
  if(!ex){
    // Respaldo: ejercicio que NO está en la biblioteca de este usuario. Pasa cuando
    // el coach asigna un ejercicio propio (custom): su biblioteca ax_e no se sincroniza
    // al cliente, así que el cliente no lo tiene. Usamos el snapshot guardado en la
    // rutina activa / modo guiado para que la ficha abra igual y no quede "perdido".
    const pools=[ (typeof GM!=='undefined'&&GM.exercises)||[], (CUR.activeRoutine&&CUR.activeRoutine.exercises)||[] ];
    for(const p of pools){ const f=p.find(e=>e.id===exId); if(f){ ex=f; break; } }
  }
  if(!ex) return;
  // Solo editable (editor de entorno) si el ejercicio vive en la biblioteca.
  _showExSheet(ex, forceCoachView || CUR.loggedAs === 'coach', !!inLib);
}
// Busca un ejercicio de calentamiento por id en toda la WARMUP_LIBRARY.
function findWarmupEx(id){
  for(const k in WARMUP_LIBRARY){ const f = WARMUP_LIBRARY[k].find(e=>e.id===id); if(f) return f; }
  return null;
}
// Calentamiento: misma ficha (guía + video) que un ejercicio normal, para quien no
// conoce los nombres ("cat-cow", "band pull-apart"...). Pedido de Andrés 2026-05-30.
function openWarmupDetail(id){
  const w = findWarmupEx(id);
  if(!w) return;
  // v761 · `wuImg`: la foto de la pieza si ya tiene (`WARMUP_IMG_IDS`); sin ella la ficha se ve como siempre.
  _showExSheet({ ...w, muscleLabel:'Calentamiento · movilidad', type:w.type||'Movilidad', sets:'—', wuImg:warmupImgSrc(w.id) }, CUR.loggedAs === 'coach', false); // calentamiento: no editable
}
function _showExSheet(ex, isCoach, editable){
  const color = MC[ex.muscle] || '#888';

  // Icon block
  const iconEl = document.getElementById('exd-icon');
  const heroEl = document.getElementById('exd-hero');
  const _exdImg = exImgSrc(ex) || ex.wuImg || '';
  const _exdVid = exVidSrc(ex);
  iconEl.style.border = '1.5px solid ' + color + '40';
  if(_exdImg){
    // Si el ejercicio tiene VIDEO, lo reproducimos en loop (mudo, autoplay) con la
    // foto de poster (se ve al instante mientras carga). Si no, la foto normal.
    iconEl.innerHTML = _exdVid
      ? `<video class="exicon-vid" src="${_exdVid}" poster="${_exdImg}" data-name="${esc(ex.name)}" autoplay loop muted playsinline preload="metadata" style="cursor:zoom-in" onclick="event.stopPropagation();openExVid(this.src,this.dataset.name)"></video>`
      : exImgTag(_exdImg, ex.name);
    iconEl.style.background = 'none';
    iconEl.style.overflow = 'hidden';
    if(heroEl) heroEl.classList.add('has-photo');
  } else {
    iconEl.innerHTML = '';
    iconEl.innerHTML = muscleIcon(ex.muscle, 34);
    iconEl.style.background = color + '20';
    if(heroEl) heroEl.classList.remove('has-photo');
  }

  // Name & muscle label
  document.getElementById('exd-name').textContent = ex.name;
  document.getElementById('exd-muscle').textContent = (typeof exMuscleText==='function') ? exMuscleText(ex) : (ex.muscleLabel || ex.muscle);

  // Mapa muscular anatómico (sub-región por ejercicio). Solo si hay datos del músculo.
  const muscWrap = document.getElementById('exd-muscles-wrap');
  const muscEl = document.getElementById('exd-muscles');
  const hasMap = typeof muscleMapForExercise === 'function' && ex.id
    && (typeof exerciseMuscles === 'function' ? exerciseMuscles(ex.id) : true)
    && ex.muscle && ex.muscle !== 'cardio' && ex.muscle !== 'otro';
  if(hasMap){
    try{
      muscEl.innerHTML = muscleMapForExercise(ex.id, ex.muscle, { size: 168, gap: 14 });
      muscWrap.style.display = 'block';
    }catch(_){ muscWrap.style.display = 'none'; }
  } else { muscWrap.style.display = 'none'; }

  // Stats
  document.getElementById('exd-sets').textContent = ex.sets;
  // v784 · en segundos manda `holdSecsOf`: la ficha de escaladores en la biblioteca vieja trae «20» (reps) y son 30 s.
  document.getElementById('exd-reps').textContent = (typeof exTrack === 'function' && exTrack(ex) === 'tiempo' && typeof holdSecsOf === 'function') ? holdSecsOf(ex) : ex.reps;
  // v611: la ficha rotulaba «Reps» pasara lo que pasara, así que a un cardio le llamaba «Reps» a
  // sus MINUTOS y a un isométrico a sus SEGUNDOS. El rótulo lo dice la modalidad (y, dentro de las
  // que cuentan repeticiones, el ejercicio: el granjero cuenta pasos).
  const _rl = document.getElementById('exd-reps-lbl');
  if (_rl && typeof repsUnitOf === 'function') {
    const _u = (typeof repsRotulo === 'function') ? repsRotulo(ex, ex.reps) : repsUnitOf(ex);   // v784 · «Reps por pierna»
    _rl.textContent = _u.charAt(0).toUpperCase() + _u.slice(1);
  }
  document.getElementById('exd-type').textContent = (typeof exTipoTexto==='function') ? exTipoTexto(ex.type) : ex.type;   // v821 · «Peso corporal», no «Bodyweight»

  // Simple description (shown to asesorado)
  const simpleWrap = document.getElementById('exd-simple-wrap');
  const simpleEl = document.getElementById('exd-simple');
  const simpleText = ex.descSimple || ex.desc || '';
  // Nunca dejar la guía vacía: si el ejercicio no trae texto, mostramos un mensaje
  // que orienta al asesorado (al video o al coach) en vez de ocultar la sección.
  simpleEl.innerHTML = glossarize(simpleText || 'Aún no hay una descripción escrita de este ejercicio. Toca “Ver en YouTube” abajo para ver la técnica, o pregúntale a tu coach.');
  simpleWrap.style.display = 'block';

  // Nota del coach (cue profesional corto, visible para el asesorado)
  const tipWrap = document.getElementById('exd-coachtip-wrap');
  const tipEl = document.getElementById('exd-coachtip');
  const tipText = ex.coachTip || (typeof EX_COACHTIP!=='undefined' && EX_COACHTIP[ex.id]) || '';
  if(tipText){ tipEl.innerHTML = glossarize(tipText); tipWrap.style.display = 'block'; }
  else { tipWrap.style.display = 'none'; }

  // YouTube query
  CUR_EX_YT_QUERY = ex.ytQuery || (ex.name + ' ejercicio tutorial');

  // Editor de entorno (solo coach, ejercicios de la biblioteca)
  CUR_EX_REF = (isCoach && editable) ? ex : null;
  const envWrap = document.getElementById('exd-env-wrap');
  if(CUR_EX_REF){ renderExEnvChips(); envWrap.style.display='block'; }
  else { envWrap.style.display='none'; }

  // Show sheet — SIEMPRE por encima de cualquier habitación (.sroom) abierta. La ficha vive
  // en z-index 900 pero las habitaciones están en 1400+, así que al abrir "Ver técnica y video"
  // DESDE una habitación, la ficha salía DETRÁS y parecía que el botón no hacía nada. Subimos
  // su z por encima de la habitación más alta que esté abierta (y la dejamos en CSS si no hay).
  const bg = document.getElementById('exdetail-bg');
  const openRooms = [...document.querySelectorAll('.sroom.on')].map(e => parseInt(getComputedStyle(e).zIndex) || 0);
  bg.style.zIndex = openRooms.length ? String(Math.max(...openRooms) + 10) : '';
  // La ficha empuja su PROPIA capa de historial (como las habitaciones): así el atrás físico
  // la cierra descontando SU capa y no la de la sala que tenga debajo (bug #7 auditoría
  // 2026-06-30: atrás desde "Ver técnica" dentro de una .sroom podía cerrar la app en TWA).
  if(!bg.classList.contains('on')) navOpenLayer();
  bg.classList.add('on');
  document.body.style.overflow = 'hidden';
}

// Chips editables del entorno del ejercicio en edición (CUR_EX_REF).
const ENV_OPTS = [['corporal','🤸 Peso corporal'],['casa','🏠 Casa'],['parque','🌳 Parque'],['gym','🏋️ Gym']];
function renderExEnvChips(){
  const ex = CUR_EX_REF; if(!ex) return;
  const env = ex.env || ['gym'];
  document.getElementById('exd-env-chips').innerHTML = ENV_OPTS.map(([code,lbl])=>{
    const on = env.includes(code);
    return `<button onclick="toggleExEnv('${code}')" style="font-size:12px;padding:5px 10px;border-radius:14px;cursor:pointer;border:1.5px solid ${on?'var(--g)':'var(--br)'};background:${on?'var(--gl)':'var(--w)'};color:${on?'var(--g)':'var(--t2)'};font-weight:${on?'700':'500'}">${on?'✓ ':''}${lbl}</button>`;
  }).join('');
}
function toggleExEnv(code){
  const ex = CUR_EX_REF; if(!ex) return;
  let env = Array.isArray(ex.env)?ex.env.slice():['gym'];
  if(env.includes(code)){
    if(env.length===1){toast('⚠️ Debe quedar al menos un entorno');return;}
    env = env.filter(x=>x!==code);
  } else { env.push(code); }
  // Orden canónico para consistencia
  ex.env = ['corporal','casa','parque','gym'].filter(x=>env.includes(x));
  sv('ax_e',DB.exercises);
  renderExEnvChips();
  toast(`✓ Entorno actualizado: ${ex.name}`);
}

function closeExDetail(e){
  if(e && e.target !== document.getElementById('exdetail-bg')) return;
  // Cierre por UI (tap en el fondo): la ficha tiene capa de historial propia → consumirla
  // con history.back(); el popstate llama _closeExDetail y descuenta la capa.
  navCloseLayer(_closeExDetail);
}
function _closeExDetail(){
  const bg = document.getElementById('exdetail-bg');
  bg.classList.remove('on');
  bg.style.zIndex = '';
  // Si quedó una habitación abierta debajo, mantener el scroll bloqueado (lo resincroniza
  // _syncRoomBodyClass); si no, liberar el body.
  if(typeof _syncRoomBodyClass === 'function') _syncRoomBodyClass();
  else document.body.style.overflow = '';
}

function openExYoutube(){
  const q = encodeURIComponent(CUR_EX_YT_QUERY);
  window.open('https://www.youtube.com/results?search_query=' + q, '_blank');
}

// Close sheet with swipe down
(function(){
  let startY = 0, sheet;
  document.addEventListener('DOMContentLoaded', ()=>{
    sheet = document.getElementById('exdetail-sheet');
    if(!sheet) return;
    sheet.addEventListener('touchstart', e=>{ startY = e.touches[0].clientY; }, {passive:true});
    sheet.addEventListener('touchend', e=>{
      // Swipe hacia abajo = cierre por UI → consumir la capa de historial de la ficha.
      if(e.changedTouches[0].clientY - startY > 80) navCloseLayer(_closeExDetail);
    }, {passive:true});
  });
})();

// ══════════════════════════════════════════
// MEMBRESÍA — DETALLE Y ACCIONES
// ══════════════════════════════════════════

function renderDetailMembership(id){
  if(typeof detailSummaryLater==='function') detailSummaryLater(); // v707 · el Resumen y la marca de «Pagos»
  const con=document.getElementById('d-membership');
  if(!con)return;
  const c=DB.clients.find(x=>x.id===id);
  if(!c){con.innerHTML='';return;}
  if(typeof renderDetailCompras==='function')renderDetailCompras(id);   // v756 (c): los suplementos viven en la pestaña Compras, no en Pagos
  // v707 · en su propia ficha el coach no se cobra a sí mismo: la pestaña lo dice en vez de enseñarle
  // una membresía «Sin pago» con botones de cobro (QA Lucas; el Resumen ya callaba el plan).
  if(typeof isSelfClient==='function'&&isSelfClient(c)){
    con.innerHTML='<div class="card"><div class="cb" style="font-size:13px;color:var(--t2);line-height:1.5">Esta es tu propia ficha: no te cobras a ti mismo, así que aquí no hay membresía ni pagos.</div></div>';
    return;
  }
  // v733 · A un Libre no se le cobra: con pagos viejos esta tarjeta le pintaba «Vencido», «128 días vencidos»
  //    y el botón de cobrar por WhatsApp. Su historial de pagos se queda (es plata que sí entró).
  const _libre=clientPlan(c)==='libre';
  const st=_libre?'free':MS.getStatus(c);
  const pays=(c.payments||[]).slice().sort((a,b)=>new Date(b.date)-new Date(a.date));
  const last=pays[0]||null;
  // v841 · Los días van por calendario (`planLeido`, avi-core): la mañana en que vencía, aquí decía «1 día restante».
  const due=(last&&!_libre)?new Date(last.dueDate):null;
  const leido=(typeof planLeido==='function')?planLeido(st,due):{st,dias:null};   // guard caché vieja
  const badge=MS.badge(leido.st);

  // Fecha de vencimiento legible
  let dueStr='—', dateStr='—', daysLeftStr='';
  if(last&&!_libre){
    dateStr=new Date(last.date).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'});
    dueStr=due.toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'});
    const d=leido.dias, s=Math.abs(d)!==1?'s':'';
    if(d!==null) daysLeftStr=`<span style="font-size:11px;color:var(${d<0?'--rdt':'--t2'})">${d===0?'Vence hoy':d>0?`${d} día${s} restante${s}`:`${-d} día${s} vencido${s}`}</span>`;
  }

  // (El descuento por adherencia que se mostraba aquí se ELIMINÓ el 2026-07-06 —
  // decisión de Camilo: poca recepción. Ver avi-core.js, sección GAMIFICACIÓN.)

  // Historial últimos 5 pagos
  let histHTML='';
  if(pays.length){
    histHTML='<div style="font-size:11px;font-weight:700;color:var(--t3);letter-spacing:.5px;text-transform:uppercase;margin-bottom:10px">Historial de pagos</div>';
    pays.slice(0,5).forEach((p,i,arr)=>{
      const d=new Date(p.date).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'});
      const dd=new Date(p.dueDate).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'});
      const amt=p.amount?'$'+Number(p.amount).toLocaleString('es-CO'):'—';
      const isLast=i===arr.slice(0,5).length-1;
      histHTML+=`<div style="display:flex;justify-content:space-between;align-items:center;padding:11px 14px;background:var(--bg);border-radius:var(--rsm);${isLast?'':'margin-bottom:7px'}">
        <div>
          <div style="font-size:14px;font-weight:800;color:var(--t1)">${amt}</div>
          <div style="font-size:12px;color:var(--t2);margin-top:2px">Pagado: ${d} · Vence: ${dd}</div>
          ${p.note?`<div style="font-size:11px;color:var(--t3);font-style:italic;margin-top:2px">${esc(p.note)}</div>`:''}
        </div>
        <div style="background:var(--gl);color:var(--gt);border-radius:8px;padding:6px 8px;flex-shrink:0;display:flex;align-items:center">${_gmIco('card',18,'💳')}</div>
      </div>`;
    });
  }else{
    histHTML='<div style="font-size:13px;color:var(--t3);text-align:center;padding:16px 0">Sin pagos registrados</div>';
  }

  // Botones acción
  const suspLabel=c.suspended?'Reactivar':'Suspender';
  const suspClass=c.suspended?'btn bg':'btn bd';
  const whatsappBtn=(st==='overdue'||st==='expiring')
    ?`<button class="btn bo bsm" onclick="whatsappReminder('${id}')">WhatsApp</button>`
    :'';
  // CORTESÍA (v539). El botón se llama por lo que HACE, no por el estado en el que deja:
  // «No cobrarle» / «Volver a cobrarle». Y va aquí, junto a Suspender, porque son la misma
  // familia de decisión del coach sobre la cuenta — no un ajuste escondido en otra pantalla.
  const courtLabel=c.courtesy?'Volver a cobrarle':'No cobrarle';
  // v636: iba en ROJO (la clase de lo destructivo) al lado de «Suspender». No cobrarle a alguien
  // no le quita nada: se pinta neutra, y el rojo queda para lo que sí corta el acceso.
  const courtBtn=`<button class="btn bg bsm" onclick="toggleCourtesy('${id}')">${courtLabel}</button>`;

  con.innerHTML=`
    <div class="card">
      <div class="ch">
        <div>
          <div class="ctitle">${_gmIco('card',16,'💳')} Membresía</div>
          ${_libre
            ? `<div style="font-size:12px;color:var(--t2);margin-top:3px">Está en AVI FREE: no tiene un plan que cobrarle ni le llegan recordatorios. Si vuelve a pagar, registra el pago y súbelo de plan.</div>`
            : c.courtesy
            ? `<div style="font-size:12px;color:var(--t2);margin-top:3px">No se le cobra. La app no le pide pagos ni le manda recordatorios de renovación.</div>`
            : `<div style="font-size:12px;color:var(--t2);margin-top:3px">Último pago: ${dateStr} · Vence: ${dueStr}</div>
          ${daysLeftStr?`<div style="margin-top:4px">${daysLeftStr}</div>`:''}`}
        </div>
        <span style="background:${badge.bg};color:${badge.color};font-size:11px;font-weight:700;padding:5px 12px;border-radius:20px;white-space:nowrap;flex-shrink:0">${badge.label}</span>
      </div>
      <div class="cb">
        ${histHTML}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px">
          <button class="btn bp bsm" onclick="openPaymentModal('${id}')">+ Registrar pago</button>
          <button class="${suspClass} bsm" onclick="toggleSuspend('${id}')">${suspLabel}</button>
          ${courtBtn}
          ${whatsappBtn}
        </div>
      </div>
    </div>
  `;
}

function openPaymentModal(id){
  CUR.paymentClientId=id;
  const today=new Date().toISOString().split('T')[0];
  const due=new Date(Date.now()+30*86400000).toISOString().split('T')[0];
  document.getElementById('pay-amount').value='';
  document.getElementById('pay-date').value=today;
  document.getElementById('pay-due').value=due;
  document.getElementById('pay-note').value='';
  document.getElementById('pay-err').style.display='none';
  om('m-payment');
}
function payDateChanged(){
  const d=document.getElementById('pay-date').value;
  if(!d)return;
  const due=new Date(new Date(d+'T12:00').getTime()+30*86400000).toISOString().split('T')[0];
  document.getElementById('pay-due').value=due;
}

function registerPayment(){
  const id=CUR.paymentClientId;
  if(!id)return;
  const c=DB.clients.find(x=>x.id===id);
  if(!c)return;
  const amount=parseFloat(document.getElementById('pay-amount').value)||0;
  const dateVal=document.getElementById('pay-date').value;
  const dueVal=document.getElementById('pay-due').value;
  const note=document.getElementById('pay-note').value.trim();
  const errEl=document.getElementById('pay-err');
  if(!dateVal||!dueVal){
    errEl.textContent='Las fechas de pago y vencimiento son obligatorias.';
    errEl.style.display='block';
    return;
  }
  if(new Date(dueVal)<=new Date(dateVal)){
    errEl.textContent='La fecha de vencimiento debe ser posterior al pago.';
    errEl.style.display='block';
    return;
  }
  if(!c.payments)c.payments=[];
  c.payments.push({
    date:new Date(dateVal+'T12:00').toISOString(),
    dueDate:new Date(dueVal+'T12:00').toISOString(),
    amount:amount||0,
    note:note
  });
  // Si estaba suspendido y se registra pago, reactivar
  if(c.suspended)c.suspended=false;
  sv('ax_c',DB.clients);
  cm('m-payment');
  renderDetailMembership(id);
  renderClients();
  renderHome();
  toast('Pago registrado correctamente');
}

function toggleSuspend(id){
  const c=DB.clients.find(x=>x.id===id);
  if(!c)return;
  c.suspended=!c.suspended;
  sv('ax_c',DB.clients);
  renderDetailMembership(id);
  renderClients();
  renderHome();
  toast(c.suspended?'Asesorado suspendido':'Asesorado reactivado');
}

// CORTESÍA (v539) — «a esta persona no le cobro». Misma vía de persistencia que `suspended`
// (`sv('ax_c')` → fila del asesorado): es un campo más del perfil, sin tabla ni sync nuevos.
// 🔴 NO borra los pagos que ya tenga registrados: si el coach la desmarca mañana, su historial
// sigue ahí intacto y el vencimiento vuelve a contar solo. Marcar no es destruir.
function toggleCourtesy(id){
  const c=DB.clients.find(x=>x.id===id);
  if(!c)return;
  c.courtesy=!c.courtesy;
  sv('ax_c',DB.clients);
  renderDetailMembership(id);
  renderClients();
  renderHome();
  toast(c.courtesy?'Listo: a esta persona no se le cobra':'Vuelve a contar para cobros');
}

// 🔑 Quién ve la tienda (v756 b): la prende o la apaga el COACH y queda EXPLÍCITO en el perfil (`tiendaVer`), con el mismo guardado
// que «Cortesía» (`sv('ax_c')`). La persona no puede escribirlo: el trigger de la base se lo quita. Vive aquí, fuera del bloque de ventas,
// porque una venta de suplementos no toca al asesorado, pero la decisión de «quién ve la tienda» SÍ es un dato suyo.
function setClientTiendaVer(id,valor){
  const c=(DB.clients||[]).find(x=>x.id===id); if(!c||isSelfClient(c))return null;
  c.tiendaVer=valor;
  sv('ax_c',DB.clients);
  return c;
}

function whatsappReminder(id){
  const c=DB.clients.find(x=>x.id===id);
  if(!c)return;
  const pays=(c.payments||[]).slice().sort((a,b)=>new Date(b.dueDate)-new Date(a.dueDate));
  const last=pays[0];
  let dueStr='pronto';
  if(last){
    dueStr=new Date(last.dueDate).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'});
  }
  const nombre=c.name.split(' ')[0];
  const amount=last&&last.amount?` ($${last.amount.toLocaleString('es-CO')} COP)`:'';
  const msg=`Hola ${nombre} 👋, tu plan en AVI vence el ${dueStr}${amount}. Renuévalo hoy y no pierdas tu progreso 💪 — responde aquí o escríbeme directamente.`;
  // F14: si el numero no es plausible, waPhone devuelve '' y NO se abre chat con un
  // desconocido (un fijo de Bogota sin indicativo apuntaba a Malasia): se cae a elegir
  // contacto, y ahora se dice por que en vez de callarlo.
  const phone=waPhone(c.phone);
  const url=phone
    ?`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    :`https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url,'_blank');
  if(!phone&&typeof waPhoneNote==='function'&&typeof toast==='function'){
    const nota=waPhoneNote(c.phone); if(nota)toast('📲 '+nota+' Elige el contacto en WhatsApp.');
  }
}
// v770 · El WhatsApp de la fila «su mes PRO termina/terminó» de Pendientes. El texto sale de avi-core
// (`proTrialWaMsg`, sin cifras); escribirle cuenta como atenderla y la fila sale de Pendientes.
function whatsappTrialEnd(id){
  const c=DB.clients.find(x=>x.id===id); if(!c||typeof proTrialWaMsg!=='function')return;
  const fila=(typeof proTrialCoachList==='function')?proTrialCoachList([c],DB.history,{},Date.now())[0]:null;
  const msg=proTrialWaMsg(c,fila||null);
  const phone=waPhone(c.phone);
  window.open(phone?`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`:`https://wa.me/?text=${encodeURIComponent(msg)}`,'_blank');
  if(!phone&&typeof waPhoneNote==='function'&&typeof toast==='function'){
    const nota=waPhoneNote(c.phone); if(nota)toast('📲 '+nota+' Elige el contacto en WhatsApp.');
  }
  if(typeof trialEndMarkSeen==='function')trialEndMarkSeen(id);
  if(typeof renderPendientes==='function')renderPendientes();
}

// Empujón de entrenamiento por WhatsApp (adherencia, no pago). Mensaje cálido según
// si nunca entrenó o si dejó de venir. Ver vista de adherencia (banner del home).
function whatsappNudge(id){
  const c=DB.clients.find(x=>x.id===id);
  if(!c)return;
  const nombre=c.name.split(' ')[0];
  const nunca=!((DB.history[c.id]||[])[0]);
  const msg=nunca
    ?`Hola ${nombre} 👋 ¿Cómo vas? Vi que aún no has hecho tu primer entrenamiento en AVI. ¿Te ayudo a arrancar? Cualquier duda, aquí estoy 💪`
    :`Hola ${nombre} 👋 ¿Cómo vas? Hace unos días no te veo entrenar y no quiero que pierdas el ritmo que llevabas 💪 ¿Todo bien? Si necesitas ajustar la rutina o tienes alguna molestia, escríbeme.`;
  // F14: si el numero no es plausible, waPhone devuelve '' y NO se abre chat con un
  // desconocido (un fijo de Bogota sin indicativo apuntaba a Malasia): se cae a elegir
  // contacto, y ahora se dice por que en vez de callarlo.
  const phone=waPhone(c.phone);
  const url=phone
    ?`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    :`https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url,'_blank');
  if(!phone&&typeof waPhoneNote==='function'&&typeof toast==='function'){
    const nota=waPhoneNote(c.phone); if(nota)toast('📲 '+nota+' Elige el contacto en WhatsApp.');
  }
}

// ══════════════ NOVEDADES DE LA APP — TOUR GUIADO (v302→v304) ══════════════
// Pedido Camilo 2026-07-09 (2 iteraciones): los asesorados no se enteran de las features
// nuevas; la tarjeta de texto plano (v302) se quedó corta → TOUR a pantalla completa
// (v304): una slide por feature con ícono grande, pill NUEVO, PASOS numerados de cómo
// usarla, puntos de progreso y CTA opcional que lleva DIRECTO a la feature. Se abre solo
// UNA vez por tanda (gate ax_news_seen por dispositivo), "Saltar"/atrás lo cierran y
// marcan visto. Al publicar una feature visible: agregar entrada {v,icon,t,d,steps,cta}
// y podar viejas (tope 3 vía newsToShow, avi-core). Textos tono Sofía, sin jerga.
const AVI_NEWS=[
  // v793 — Pedido del PO (12-dic): explicar el entreno nuevo del lote 3 de la auditoría de UX (v785-v790): un solo
  // ejercicio abierto, botones con nombre, el ánimo al tocar «Empezar», la plancha que se cuenta sola y el volumen en
  // el cierre. Sin público marcado: el guiado es de TODOS, también del tier libre.
  {v:793, icon:'dumbbell', t:'Tu entreno, más limpio', d:'Ahora ves abierto solo el ejercicio en el que vas, y cada botón dice lo que hace. La plancha se cuenta sola y, al terminar, vuelves a ver el volumen que levantaste.',
   steps:['En «Hoy», toca «Empezar mi entreno» y cuéntanos cómo te sientes, o sáltalo','Toca otro ejercicio de la lista si quieres verlo; el que terminas se cierra solo','Debajo del ejercicio: «Técnica» para ver cómo se hace, «Cambiar» si la máquina está ocupada, «Me duele» si algo te molesta y «Más» para moverlo']},
  // v721 — Aprobado por el PO: el calentamiento por receta (Coach Pro, Valery y Laura). Se VE distinto —un
  // bloque nuevo de cardio suave y piezas nuevas—, así que se explica. Sin público marcado: todo el que
  // entrena tiene calentamiento, también el tier libre.
  {v:721, icon:'flame', t:'Un calentamiento para cada entrenamiento', d:'Tu calentamiento ahora depende de lo que entrenas ese día: unos minutos de cardio suave, la movilidad que necesitas y la activación del músculo que vas a trabajar. Si llegas caminando o en bici, toca «Ya vengo caliente».',
   steps:['En «Hoy», abre la tarjeta «Calentamiento»','Empieza por el cardio suave, o toca «Ya vengo caliente»','Marca cada movimiento; si no sabes cómo se hace, toca el botón de video']},
  // v718 — Pedido del PO: en los entrenamientos rápidos solo había intervalos y nadie podía caminar o montar
  // bici 20-30 min seguidos. Sin público marcado: los rápidos son de TODOS, también del tier libre.
  {v:718, icon:'heart', t:'Cardio a tu ritmo', d:'Si hoy solo quieres caminar, montar bici, elíptica o escaladora, ya puedes: eliges dónde, pones tus minutos y la app te lleva el tiempo. Cuenta en tu historial y en tu racha.',
   steps:['En «Hoy», toca «¿Hoy quieres algo distinto?»','Toca «Cardio a tu ritmo» y elige dónde lo vas a hacer','Pon tus minutos y toca ▶ Empezar: te avisamos al terminar'],
   cta:{label:'Elegir mi cardio',run:'ntGoCardio'}},
  // v710 —Lotes 4 y 5 del estudio de organización: Progreso en pestañas (v709) y la barra de cinco, con
  // Comunidad dentro de Progreso (v710). Una sola entrada: lo que cambió es CÓMO se llega a las cosas.
  // Sin público marcado: Progreso y Comunidad son de TODOS, también del tier libre.
  {v:710, icon:'users', t:'Progreso, ordenado, y Comunidad dentro', d:'Progreso ahora va en pestañas: Resumen, Historial, Récords y Logros. Y la barra de abajo quedó con cinco: Comunidad sigue igual que siempre, ahora se abre desde Progreso.',
   steps:['Toca «Progreso» en la barra de abajo','Arriba eliges qué ver: Resumen, Historial, Récords o Logros','Al final del Resumen, toca «Comunidad»']},
  // v704 — Pedido del PO: los ajustes salen del Perfil a su propia pantalla. Para TODOS los públicos.
  {v:704, icon:'sliders', t:'Los ajustes, en un solo lugar', d:'El tema, el tamaño del texto, el sonido del entreno y tu cuenta ahora están juntos en Ajustes. Tu Perfil queda solo con lo tuyo: tus datos y cómo vas.',
   steps:['Entra a «Perfil»','Toca «Ajustes», arriba a la derecha','Cada fila abre su pantalla y te dice lo que tienes elegido']},
  // v703 — Pedido de los asesorados: elegir el tono de los avisos, o dejarlos en vibración o en silencio.
  // Sin público marcado: el entreno guiado es de TODOS, también del tier libre.
  {v:703, icon:'bell', t:'Elige cómo te avisa la app', d:'Ya puedes cambiar el tono de los avisos del descanso (hay 11 para escoger), dejarlos solo en vibración o en silencio. Y si estás en pleno descanso, los callas con un toque.',
   steps:['Entra a «Perfil», toca «Ajustes» y luego «Sonido del entreno»','Toca un tono para oírlo y elegirlo','En el descanso, el botón «Silenciar» los calla al momento']},
  // v624 — La imagen del entreno dejo de caducar al tocar «Continuar». Sin publico marcado a
  // proposito: compartir un entreno guardado es de TODOS, tambien del tier libre.
  {v:639, icon:'medal', t:'Logros nuevos, y los puedes compartir', d:'Ahora hay 20 logros en 4 grupos, y los más importantes premian la constancia: semanas completas y meses seguidos. Cuando completas tu semana o ganas un logro, al terminar el entreno te ofrecemos una imagen para compartirlo.',
   steps:['Abre «Progreso» y toca la pestaña «Logros»','Cada logro pendiente te dice cuánto te falta','Toca uno que ya ganaste para compartirlo como imagen']},
  {v:624, icon:'camera', t:'Comparte cualquier entreno, no solo el de hoy', d:'Antes la imagen de tu entreno solo existía en la pantalla de celebración: si tocabas «Continuar», la perdías. Ahora entras a cualquier entreno tuyo y la armas cuando quieras.',
   steps:['Abre la pestaña «Progreso» y toca el entreno que quieras compartir','Debajo del resumen, toca «Compartir este entreno»','La imagen sale con las cifras y los récords de ESE día']},
  // v597 — ESTA ENTRADA EXISTE PARA QUE LA FUNCIÓN TENGA A QUIÉN SERVIR. El cierre solo se
  // personaliza si la persona subió su foto de perfil, y hoy casi nadie la tiene: sin avisar, la
  // función se queda esperando un acto que nadie sabe que puede hacer (la lección de «las 10 con
  // push son las 10 que ya entrenaban»). Sin público marcado: es de TODOS, también del tier libre.
  {v:597, icon:'camera', t:'Tu cierre de entreno ahora lleva tu cara', d:'Cuando terminas de entrenar, la pantalla de celebración muestra tu foto de perfil en vez del trofeo, y la imagen que compartes sale con tu nombre. Si todavía no tienes foto, sigue saliendo el trofeo — nada se pierde.',
   steps:['Entra a «Mi perfil» y toca el círculo con tus iniciales','Elige una foto tuya desde el celular','Termina tu próximo entreno y toca «Compartir mi entreno»']},
  // 🔴 v508: EL TEXTO DE ESTA ENTRADA DESCRIBÍA UNA PANTALLA QUE YA NO EXISTE. Decía «el agua, los
  // pasos y tu plato bajan a una tira de TRES» y mandaba a buscar el plato ahí. v507 dejó la tira en
  // dos (agua y pasos) — y para el tier libre el texto **ya era falso desde v504**, porque el chip
  // del plato lo gateaba `conComida=!isFreeClient`; encima, siendo la única entrada sin público
  // marcado, era **la única slide que un libre llegaba a ver**. Se corrige el texto Y sube a `v:506`
  // a propósito: el gate del tour es `n.v > seen`, así que dejarla en 505 habría corregido la
  // pantalla solo para quien AÚN no la había visto — o sea, para nadie de los que leyeron la mentira.
  // (Julián QA pista (a) + Lucas QA hallazgo B, auditoría de v507.)
  // Una sola entrada para el lote entero de la dirección B (v503 héroe + v504 chips + v505 tope):
  // lo que cambió es la FORMA de «Hoy», y contarlo en tres tandas sería tres avisos por un cambio.
  // Sin público marcado a propósito: el héroe, la tira de agua/pasos y el tope de avisos son de
  // TODOS, también del tier libre. Por eso el texto no puede nombrar nada de Premium.
  {v:507, icon:'utensils', t:'Tu registro de comida cambió de sitio', d:'Anotar lo que comes ya no tiene su propio botón en la tira de hábitos: ahora vive pegado a tu plan de comida, que es donde de verdad te sirve. No se perdió nada — sigue estando a un toque.',
   steps:['En «Tu comida de hoy» toca «✓ Me lo comí» y queda registrado con sus cantidades','¿Comiste algo distinto? Abre «Ver el detalle de mis hábitos» y toca el + de tu plato','También lo abres desde «Mi nutrición», en «Anotar lo que comí hoy»'],
   premium:true}, // premium, NO coach: el registro es Premium de app — las 7 personas del tier 'app' lo tienen
  {v:506, icon:'dumbbell', t:'«Hoy» ahora tiene una sola promesa', d:'Tu entreno del día ocupa la primera pantalla completa, con los ejercicios que te tocan y un solo botón para empezar. Debajo, el agua y los pasos quedan en una tira de dos, y los avisos ya no se apilan: salen máximo dos y el resto te espera en una línea.',
   steps:['Abre «Hoy»: arriba está tu entreno, con todo lo que vas a hacer','Toca «Empezar mi entreno» y arrancas — nada más compite por tu atención','Abajo, la tira de dos: toca el agua para sumar un vaso, igual que siempre','Si ves «Tienes N avisos más», tócalo y ahí está lo que no cupo hoy']},
  // Las tildes NO son cosmética: estas tres entradas del tour (v478, v479 y la de «Hoy») eran las
  // únicas del catálogo escritas sin ellas —«dia», «boton», «maximo», «atencion»— y son justo las
  // que más gente lee. Corregidas el 21-ago (Julián QA, hallazgo G de la auditoría de v507).
  {v:479, icon:'clipboard', t:'Tu lista del mercado, lista', d:'AVI suma los 7 días de tu plan y te arma la lista de todo lo que tienes que comprar, agrupada por sección del mercado. La puedes compartir con quien haga el mercado en tu casa.',
   steps:['En «Hoy» abre «Tu comida de hoy» y toca «🛒 Ver mi lista del mercado»','Ahí está todo lo de la semana: proteína, granos, verduras, frutas y grasas','Toca «Compartir mi lista» para mandarla por WhatsApp'],
   coach:true},
  {v:478, icon:'check', t:'Tu meta ahora es una franja', d:'Ya no tienes que clavar un número exacto: tienes un rango, y estar dentro es cumplir. Abajo verás tu semana completa de un vistazo.',
   steps:['Abre «Comida de hoy»: verás entre qué y qué cifra te toca','Cuando entres en tu franja aparece un ✓ — eso es meta cumplida','La fila de 7 días te dice si esto ya es un hábito o fue un día suelto'],
   coach:true},
  {v:477, icon:'check', t:'Tu plan se marca con un toque', d:'Ya no tienes que volver a escribir lo que la app te acaba de decir que comas: si te comiste lo del plan, lo marcas y queda registrado con sus cantidades.',
   steps:['En "Hoy" abre "Tu comida de hoy" y toca "Ver"','Toca "✓ Me lo comí" en la comida que acabas de terminar','¿Cambiaste algo? Toca "Deshacer", o agrega lo que sí comiste'],
   coach:true}, // solo con coach: el plan de comida y el registro son Premium
  {v:442, icon:'utensils', t:'Ya puedes registrar lo que comes', d:'Anota tus comidas del día y mira cómo vas contra tu plan, en calorías y en cada macro. La lista trae comida colombiana de verdad: lulo, curuba, arepa, sancocho de a poco.',
   steps:['En "Hoy", baja a tu tarjeta de hábitos y toca + en "Comida de hoy"','Busca el alimento (funciona sin tildes) y di cuánto comiste','Ve tu día completo: lo que llevas y lo que te falta'],
   coach:true}, // solo con coach: el registro es Premium y su valor es que el coach lo lea
  {v:316, icon:'chat', t:'Respuestas rápidas en el chat', d:'Escribirle a tu coach ahora toma UN toque.',
   steps:['Entra a Mensajes','Toca una respuesta lista: "¡Entrenamiento hecho!", "Tengo una duda" o "Algo me dolió"','Tu coach la recibe al instante — y te responde'],
   cta:{label:'Probarlas ahora',run:'ntGoMsgs'}, coach:true}, // solo con coach (aviso Lucas: al libre le prometía un chat que no tiene)
  {v:352, icon:'heart', t:'AVI está pendiente de ti', d:'Ahora AVI te acompaña de verdad: consejos según cómo amaneces y un mensaje cuando rompes un récord, cumples tu plan o te perdemos de vista.',
   steps:['En "Hoy", marca cómo te sientes — verás consejos para cuidarte','Cuando avances (un récord, una racha) AVI te lo celebra ahí mismo','Si algo se estanca o te ausentas, te lo dice con cariño']}, // coach:false → para todos (bienestar/racha/récord)
  {v:362, icon:'footprints', t:'Ahora cuentas tus pasos', d:'Junto a tu agua, registra los pasos que das cada día y ve qué tan cerca estás de tu meta.',
   steps:['En "Hoy", baja hasta tu tarjeta de hábitos','Escribe los pasos que marca tu celular, o suma de a 1.000','Mira tu semana de un vistazo y apunta a los 8.000 al día']}, // coach:false → para todos (hábito diario)
  {v:367, icon:'check', t:'Ya entrenaste hoy', d:'Cuando terminas tu entreno del día, "Hoy" se despeja para dejar agua y pasos a la mano — sin scrollear todo el entreno.',
   steps:['Termina tu entrenamiento como siempre','La pantalla "Hoy" se despeja: verás "¡Ya entrenaste hoy!"','¿Quieres más? Toca "Entrenar otra vez" para una segunda sesión']}, // coach:false → para todos
  {v:368, icon:'repeat', t:'¿Se te corrió un día?', d:'Si te faltó una rutina de esta semana, "Hoy" te lo recuerda y te deja recuperarla sin enredos.',
   steps:['En "Hoy" verás "Te quedó pendiente" si te saltaste una rutina (en día de entreno, debajo de "¿Otra cosa hoy?")','Puedes hacerla hoy — tu plan no se toca','O pasarla a hoy en tu plan para reacomodar tus días de una vez']}, // coach:false → para todos
  {v:373, icon:'users', t:'Llegó la Comunidad', d:'Comparte tu constancia con amigos que tú elijas y motívense juntos. Es opcional y muy privado.',
   steps:['Entra a «Progreso» y, al final del Resumen, toca «Comunidad»','Crea tu perfil (apodo + avatar) — nadie ve tu peso, fotos ni salud','Comparte tu código o pega el de un amigo, y véanse la racha con un ❤️']}, // coach:false → para todos
  {v:382, icon:'clipboard', t:'Publica tus rutinas', d:'Ahora puedes compartir una rutina en tu muro de la Comunidad y ver las de la gente que sigues. Solo el nombre y los ejercicios — nunca tus pesos ni tu salud.',
   steps:['Entra a "Comunidad": el muro es lo primero que ves','Toca "Publicar una de mis rutinas" y elige cuál compartir','Dale ❤️ a las rutinas que te inspiren de quienes sigues']}, // coach:false → para todos
  {v:386, icon:'star', t:'Tus logros, celebrados', d:'Cuando cumplas semanas seguidas entrenando o subas de nivel, puede aparecer en el muro de tu gente para que te feliciten. Tú decides si lo enciendes.',
   steps:['En "Comunidad" toca el engranaje ⚙️ arriba a la derecha','Enciende "Celebrar mis logros en el muro" (viene apagado)','Los calcula AVI con tus entrenos: nadie puede inventarse un logro']}, // coach:false → para todos
  {v:388, icon:'dumbbell', t:'Comparte tu entreno terminado', d:'Al terminar de entrenar puedes compartirlo con tu gente: el nombre, cuánto duró y cuántos ejercicios hiciste — nunca tus pesos. Con una nota corta si quieres.',
   steps:['Termina tu entreno como siempre','En la pantalla de "¡Buen trabajo!" toca "Compartir este entreno"','Escribe una nota si quieres y publícalo — o simplemente sigue, es opcional']}, // coach:false → para todos
  {v:390, icon:'chat', t:'Ahora puedes comentar', d:'Las publicaciones del muro se pueden comentar: un ánimo, una pregunta, un "¡vas durísimo!". Un ❤️ está bien, pero unas palabras acompañan más.',
   steps:['En "Comunidad" toca 💬 debajo de una publicación','Escribe tu comentario y envíalo','Puedes borrar los tuyos, y los de tu propia publicación']}, // coach:false → para todos
];
const _NEWS_SEEN_KEY='ax_news_seen';
// Deep-links permitidos desde las slides (allowlist — nada de window[string] arbitrario).
// Solo las ctas de las novedades VIVAS (los deep-links de entradas podadas se podan
// con ellas — git history los guarda si una news futura los revive).
const _NT_ACTIONS={
  ntGoMsgs:()=>{ const tab=document.getElementById('tab-msgs');
    if(typeof cnTab==='function'&&tab){ cnTab('cn-messages',tab); if(typeof markMsgsRead==='function')markMsgsRead(); } },
  // v718 · la biblioteca de rápidos y, encima, la ventana para elegir dónde hacer el cardio.
  ntGoCardio:()=>{ if(typeof openQuickWorkouts!=='function')return; openQuickWorkouts(); if(typeof openQuickCardio==='function')openQuickCardio(); },
};
let _ntItems=[],_ntIdx=0,_ntRetry=null;
// Punto de entrada (lo llama renderClientToday). Abre el tour si hay novedades sin ver.
// Si hay una pantalla de bienvenida/onboarding encima NO se rinde: reintenta solo hasta
// que se despeje (v305 — en login fresco #cwelcome tapa 5,2s y nadie re-renderiza Hoy
// después, así que "al próximo render" era NUNCA justo en los dispositivos nuevos).
function renderNewsCard(){
  const el=document.getElementById('cn-news'); if(el)el.innerHTML=''; // la tarjeta plana murió en v304
  clearTimeout(_ntRetry);
  const tour=document.getElementById('news-tour');
  if(!tour||!tour.classList.contains('hidden'))return; // ya abierto → no repintar encima
  if(!CUR.clientId)return; // sesión cerrada entre reintentos
  const seen=parseInt(localStorage.getItem(_NEWS_SEEN_KEY))||0;
  // v316 (aviso Lucas): las novedades `coach:true` no se le muestran al modo libre — le prometían
  // un chat que no tiene y el CTA lo estrellaba contra el candado.
  // 🔴 v478: ese filtro se aplicaba DESPUÉS de que `newsToShow` recortara a 3, así que en cuanto
  // las tres más nuevas fueron todas de Premium, al tier libre **no le quedaba ninguna y el tour
  // dejaba de abrir**. Ahora el público entra en la función pura y el recorte va al final.
  const _nc=DB.clients.find(x=>x.id===CUR.clientId);
  // 🔴 v508: DOS públicos, no uno. `coach` deja fuera al tier 'app' (Premium sin coach), que son 7
  // de las 24 personas reales: una novedad sobre el registro de comida marcada `coach:true` no les
  // llegaba aunque la tengan. `premium` es el corte que de verdad corresponde a lo Premium DE APP.
  const items=newsToShow(AVI_NEWS,seen,{
    coach:(typeof clientHasCoach==='function')?!!clientHasCoach(_nc):true,
    premium:(typeof premiumLocked==='function')?!premiumLocked(_nc):true});
  if(!items.length)return;
  // Visibilidad REAL de cada overlay: no todos se ocultan igual. #cwelcome y #onboarding
  // viven con display:flex y se ocultan con opacity:0 + pointer-events:none (el check
  // display!=='none' de v304 los veía "visibles" SIEMPRE → el tour jamás abría en prod).
  // #data-ob y #m-fsintro sí usan display:none. (v305; 'fsintro' a secas no existía.)
  const blocked=['cwelcome','onboarding','data-ob','m-fsintro'].some(id=>{
    const e=document.getElementById(id); if(!e)return false;
    const cs=getComputedStyle(e);
    if(cs.display==='none'||cs.visibility==='hidden')return false;
    if(parseFloat(cs.opacity)===0&&cs.pointerEvents==='none')return false;
    return true;
  });
  if(blocked){_ntRetry=setTimeout(renderNewsCard,1500);return;}
  _ntItems=items.slice().reverse(); // cronológico: la más vieja sin ver primero
  _ntIdx=0;
  tour.classList.remove('hidden');
  _ntPaint();
}
function _ntPaint(){
  const n=_ntItems[_ntIdx]; if(!n)return;
  const body=document.getElementById('nt-body');
  const dots=document.getElementById('nt-dots');
  const next=document.getElementById('nt-next');
  const ic=(nm,s)=>(typeof aviIcon==='function'?aviIcon(nm,s):'✨');
  if(body)body.innerHTML=`
    <div class="nt-chip">${ic(n.icon,34)}</div>
    <div class="nt-pill">NUEVO</div>
    <div class="nt-title">${esc(n.t)}</div>
    <div class="nt-desc">${esc(n.d)}</div>
    <div class="nt-steps">${(n.steps||[]).map((st,i)=>`<div class="nt-step"><span class="nt-stepnum">${i+1}</span><span>${esc(st)}</span></div>`).join('')}</div>
    ${n.cta?`<button type="button" class="nt-cta" onclick="ntCta()">${esc(n.cta.label)} →</button>`:''}`;
  if(dots)dots.innerHTML=_ntItems.map((_,i)=>`<span class="nt-dot${i===_ntIdx?' on':''}"></span>`).join('');
  if(next)next.textContent=_ntIdx<_ntItems.length-1?'Siguiente →':'¡Listo, entendido!';
  const card=document.querySelector('#news-tour .nt-card');
  if(card){card.classList.remove('nt-in');void card.offsetWidth;card.classList.add('nt-in');}
}
function ntNext(){ if(_ntIdx<_ntItems.length-1){_ntIdx++;_ntPaint();} else ntClose(true); }
function ntClose(done){
  const latest=AVI_NEWS.reduce((m,n)=>Math.max(m,n.v),0);
  localStorage.setItem(_NEWS_SEEN_KEY,String(latest));
  const tour=document.getElementById('news-tour');
  if(tour)tour.classList.add('hidden');
  _ntItems=[];_ntIdx=0;
  if(done)toast('✨ ¡Listo! Te avisamos cuando haya algo nuevo');
}
function ntCta(){
  const n=_ntItems[_ntIdx];
  const run=n&&n.cta&&_NT_ACTIONS[n.cta.run];
  ntClose(false);
  if(run)setTimeout(run,180); // deja cerrar el overlay antes de navegar
}


// ═══════════════════════════════════════════════════════════════════════════════════════════
// VENTAS DE SUPLEMENTOS (v748) — pantallas y escritura. SOLO el coach.
// La lógica (saldo, margen, mes, quién debe, aviso de menor) vive en avi-core (`supl*`, probada).
// 🔒 Dos tablas aparte en Supabase (`coach_productos`, `coach_ventas`; RLS solo del coach). NADA de
//    esto se guarda en el asesorado, ni en `payments`, ni toca el vencimiento o `MS.getStatus`.
// 📴 Sin red nada se pierde en silencio: cada fila queda en este teléfono (`ax_supl`) marcada como
//    pendiente, el aviso lo dice, y se manda sola al volver la señal o al abrir la app.
// ═══════════════════════════════════════════════════════════════════════════════════════════
const SUPL_T_PROD='coach_productos', SUPL_T_VENT='coach_ventas';
const SUPL_COLS={
  // 🔴 v756: el stock (`stock_entradas`, `stock_desde`, `stock_ultima_carga`) NO está aquí A PROPÓSITO. Este upsert sube el producto
  // ENTERO desde la copia del teléfono: una copia vieja pisaría el stock. Esas columnas solo las toca `tienda_cargar_stock`.
  // `descripcion` y `en_tienda` solo viajan si la fila ya las trae (o el coach las usó): sin la migración, el producto se guarda como siempre.
  // `foto` (v767) viaja igual que `descripcion`: solo si la fila la trae (el teléfono la pone al subir o al quitar la foto).
  // `detalle` (v768, «Presentación y beneficios») también: solo si el coach lo escribió o la fila ya lo trae.
  coach_productos:['id','coach_id','nombre','categoria','precio','costo','no_menores','activo','descripcion','en_tienda','foto','detalle','creado','actualizado'],
  coach_ventas:['id','coach_id','client_id','producto_id','producto_nombre','precio','costo','cuotas','fecha','abonos','borrado','cantidad','pedido_id','creado','actualizado'],
};
// v768 · «Presentación y beneficios» del producto: la MISMA cifra en el formulario (maxlength), al guardar y en la base (20261201).
const TIENDA_DETALLE_MAX=400;
const SUPL={productos:[],ventas:[],cargado:false,cargando:null,offline:false,_init:false,pend:{coach_productos:{},coach_ventas:{}},sucio:{coach_productos:{},coach_ventas:{}},ui:{}};
function _suplMon(n){ return '$'+Number(n||0).toLocaleString('es-CO'); }
function _suplHoy(){ const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function _suplFechaTxt(f){ if(!f)return ''; const d=new Date(String(f).slice(0,10)+'T12:00'); return isNaN(d)?'':d.toLocaleDateString('es-CO',{day:'numeric',month:'long'}); }
function _suplId(){ try{ return crypto.randomUUID(); }catch(_e){ return 'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,10); } }
function _suplEl(id){ return document.getElementById(id); }
function suplInit(){
  if(SUPL._init)return; SUPL._init=true;
  const d=ld('ax_supl',null);
  if(d&&typeof d==='object'){
    SUPL.productos=Array.isArray(d.p)?d.p:[]; SUPL.ventas=Array.isArray(d.v)?d.v:[];
    SUPL.pend=d.pend&&typeof d.pend==='object'?{coach_productos:d.pend.coach_productos||{},coach_ventas:d.pend.coach_ventas||{}}:SUPL.pend;
  }
}
function suplGuardarLocal(){ try{ localStorage.setItem('ax_supl',JSON.stringify({p:SUPL.productos,v:SUPL.ventas,pend:SUPL.pend})); }catch(_e){} }
function suplSellada(){ return typeof cloudWriteSealed==='function'&&cloudWriteSealed(location.hostname,window.AVI_ALLOW_CLOUD_WRITE); }
async function suplCliente(){
  try{ const c=AUTH.client(); const u=await AUTH.getUser(); return (c&&u)?{c,u}:null; }catch(_e){ return null; }
}
function _suplFila(tabla,row,coachId){
  const o={}; SUPL_COLS[tabla].forEach(k=>{ if(row[k]!==undefined)o[k]=row[k]; }); o.coach_id=coachId; return o;
}
// Lo de la nube manda, salvo las filas que este teléfono protege: las pendientes (no salieron) y las que se
// escribieron MIENTRAS la carga iba en camino (la foto de la nube es anterior y no las trae). Se une por id y
// gana lo del teléfono; nada de eso se descarta al mezclar.
function _suplMezcla(nube,local,protegidas){
  const porId={}; (nube||[]).forEach(r=>{ porId[r.id]=r; });
  (local||[]).forEach(r=>{ if(r&&protegidas&&protegidas[r.id])porId[r.id]=r; });
  return Object.keys(porId).map(k=>porId[k]);
}
function _suplProtegidas(tabla){ return Object.assign({},SUPL.sucio[tabla],SUPL.pend[tabla]); }
function suplHayPendientes(){ return !!(SUPL.offline||Object.keys(SUPL.pend[SUPL_T_PROD]||{}).length||Object.keys(SUPL.pend[SUPL_T_VENT]||{}).length); }
// Franja de «sin guardar en la nube»: la ficha, «Mis productos» y la tarjeta del panel la usan igual.
function _suplFranja(){
  return suplHayPendientes()?`<div class="vt-warn vt-pend"><span>📴</span><span>Hay ventas que aún no se guardan en la nube. Quedan en este teléfono y se mandan solas cuando haya señal.</span></div>`:'';
}
// UN solo aviso por acción (el toast tiene un solo lugar y gana el último): lo decide lo que devolvió suplEscribir.
function _suplAviso(ok,textoOk){
  toast(ok?textoOk:'Guardado en el celular; se sube cuando vuelva la señal',ok?2500:5200);
}
// Manda a la nube las filas pendientes. Devuelve true si no queda ninguna.
async function suplReintentar(){
  const k=await suplCliente(); if(!k)return false;
  let quedan=0, subidas=0;
  for(const tabla of [SUPL_T_PROD,SUPL_T_VENT]){
    const lista=tabla===SUPL_T_PROD?SUPL.productos:SUPL.ventas;
    for(const id of Object.keys(SUPL.pend[tabla]||{})){
      const row=lista.find(r=>r.id===id); if(!row){ delete SUPL.pend[tabla][id]; continue; }
      const {error}=await k.c.from(tabla).upsert(_suplFila(tabla,row,k.u.id));
      if(error){ quedan++; warn('AVI supl reintento:',error.message); } else { delete SUPL.pend[tabla][id]; subidas++; }
    }
  }
  suplGuardarLocal();
  if(subidas&&typeof tiendaStockRefrescar==='function')tiendaStockRefrescar();   // una venta que subió tarde mueve el stock
  return quedan===0;
}
async function suplCargar(force){
  suplInit();
  if(SUPL.cargado&&!force)return;
  if(SUPL.cargando)return SUPL.cargando;
  SUPL.cargando=(async()=>{
    try{
      if(suplSellada())return;
      SUPL.sucio={coach_productos:{},coach_ventas:{}};   // lo que se escriba desde aquí hasta que llegue la nube
      const k=await suplCliente(); if(!k){ SUPL.offline=true; return; }
      const [rp,rv]=await Promise.all([
        k.c.from(SUPL_T_PROD).select('*').eq('coach_id',k.u.id),
        k.c.from(SUPL_T_VENT).select('*').eq('coach_id',k.u.id)]);
      if(rp.error||rv.error)throw (rp.error||rv.error);
      SUPL.productos=_suplMezcla(rp.data,SUPL.productos,_suplProtegidas(SUPL_T_PROD));
      SUPL.ventas=_suplMezcla(rv.data,SUPL.ventas,_suplProtegidas(SUPL_T_VENT));
      SUPL.offline=false; suplGuardarLocal();
      await suplReintentar();
    }catch(e){ SUPL.offline=true; warn('AVI supl cargar:',e&&e.message); }
    finally{ SUPL.cargado=true; SUPL.cargando=null; }
  })();
  return SUPL.cargando;
}
// Escribe UNA fila. Si no llega, queda pendiente en el teléfono y se DICE (nunca en silencio).
async function suplEscribir(tabla,row){
  suplInit();
  row.actualizado=new Date().toISOString();
  const lista=tabla===SUPL_T_PROD?SUPL.productos:SUPL.ventas;
  const i=lista.findIndex(r=>r.id===row.id); if(i>=0)lista[i]=row; else lista.push(row);
  if(suplSellada()){ suplGuardarLocal(); return true; }   // localhost: solo local, como el resto de la app
  SUPL.sucio[tabla][row.id]=true; SUPL.pend[tabla][row.id]=true; suplGuardarLocal();
  const k=await suplCliente();
  let ok=false;
  if(k){ try{ const {error}=await k.c.from(tabla).upsert(_suplFila(tabla,row,k.u.id)); ok=!error; if(error)warn('AVI supl escribir:',error.message); }catch(_e){} }
  if(ok){ delete SUPL.pend[tabla][row.id]; SUPL.offline=false; suplGuardarLocal(); suplReintentar(); if(tabla===SUPL_T_VENT&&typeof tiendaStockRefrescar==='function')tiendaStockRefrescar(); }
  return ok;   // quien llama decide el aviso (_suplAviso): aquí no se avisa, para que no se pisen dos toasts
}
window.addEventListener('online',()=>{
  suplInit(); if(!suplHayPendientes())return;
  suplReintentar().then(ok=>{ if(ok){ SUPL.offline=false; toast('✅ Las ventas pendientes ya se guardaron'); } suplRepintar(); });
});

// ── Pantallas que se vuelven a pintar cuando cambia algo ──
function suplRepintar(){
  if(CUR.clientId&&_suplEl('d-ventas'))suplRenderFicha(CUR.clientId);
  tiendaRenderHome();
  if(_suplEl('p-productos')&&_suplEl('p-productos').classList.contains('on'))suplRenderProductos();
  if(_suplEl('p-ventas')&&_suplEl('p-ventas').classList.contains('on'))tiendaRenderVentas();
}
function suplPersona(id){ return (DB.clients||[]).find(x=>x.id===id)||null; }

// ── FICHA · pestaña COMPRAS (v756 c): el interruptor «Ve la tienda» y lo que ha comprado ──
function renderDetailCompras(id){
  const c=suplPersona(id);
  if(!c){ ['d-ventas','d-compras-ver'].forEach(b=>{ const e=_suplEl(b); if(e)e.innerHTML=''; }); return; }
  if(isSelfClient(c)){   // v756 (c) · como Pagos en su propia ficha: lo dice en vez de quedar en blanco
    const v=_suplEl('d-ventas'); if(v)v.innerHTML='';
    const e=_suplEl('d-compras-ver'); if(e)e.innerHTML='<div class="card"><div class="cb" style="font-size:13px;color:var(--t2);line-height:1.5">Esta es tu propia ficha: no te vendes a ti mismo, así que aquí no hay compras ni interruptor de la tienda.</div></div>';
    return;
  }
  tiendaRenderFichaVer(id); suplRenderFicha(id);
}
function tiendaRenderFichaVer(id){
  const box=_suplEl('d-compras-ver'); if(!box)return;
  const c=suplPersona(id);
  if(!c||isSelfClient(c)){ box.innerHTML=''; return; }
  const ve=tiendaVeTienda(c), nota=tiendaQuienNota(c);
  box.innerHTML=`<div class="card"><div class="cb" style="padding:4px 14px"><div class="tq-row"><div class="tq-mid"><div class="vt-nm">Ve la tienda</div><div class="tq-nota">La prendes o la apagas tú${nota?' · '+esc(nota):''}</div></div><button type="button" class="vt-tg${ve?' on':''}" role="switch" aria-checked="${ve?'true':'false'}" aria-label="Ve la tienda" onclick="tiendaToggleVer('${escJs(id)}')"></button></div></div></div>`;
}

// ── FICHA · pestaña Compras: lo que le has vendido (maqueta A) ──
function suplRenderFicha(id){
  const box=_suplEl('d-ventas'); if(!box)return;
  suplInit();
  if(!SUPL.cargado)suplCargar().then(()=>{ if(CUR.clientId===id)suplRenderFicha(id); });
  const ventas=suplVentasDe(SUPL.ventas,id);
  const debe=ventas.reduce((t,v)=>t+suplSaldo(v),0);
  const compro=ventas.reduce((t,v)=>t+suplMonto(v.precio),0);
  let h=_suplFranja()+`<div class="cm-money"><div><b class="${debe>0?'deb':''}">${_suplMon(debe)}</b><span>Te debe en suplementos</span></div><div><b>${_suplMon(compro)}</b><span>Ha comprado</span></div></div>`;
  h+=`<div class="card"><div class="ch" style="gap:10px"><div><div class="ctitle">Compras</div><div style="font-size:12px;color:var(--t2);margin-top:3px">Suplementos que le has vendido</div></div><span class="vt-priv">🔒 Solo tú lo ves</span></div><div class="cb">`;
  if(!ventas.length)h+=`<div style="font-size:13px;color:var(--t3);text-align:center;padding:10px 0 4px">Aún no le has vendido nada.</div>`;
  ventas.forEach(v=>{
    const abonado=suplAbonado(v), precio=suplMonto(v.precio), saldo=suplSaldo(v);
    const pct=precio>0?Math.min(100,Math.round(abonado/precio*100)):0;
    const cuotas=v.cuotas>1?v.cuotas+' cuotas':'de contado';
    const ult=suplAbonos(v).slice().sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)))[0];
    h+=`<div class="vt-row"><div class="vt-top"><div><div class="vt-nm">${esc(v.producto_nombre)}${v.cantidad>1?' × '+v.cantidad:''}</div><div class="vt-sub">${_suplMon(precio)} · ${cuotas} · ${esc(_suplFechaTxt(v.fecha))}${v.pedido_id?' · Pedido de la tienda':''}</div></div>
      ${saldo>0?`<div class="vt-saldo">Saldo<br>${_suplMon(saldo)}</div>`:`<span class="tag tg" style="flex-shrink:0">✓ Saldada</span>`}</div>
      <div class="pbar"><div class="pfill" style="width:${pct}%;background:var(--g)"></div></div>
      <div class="vt-bar-l"><span>Abonado <b>${_suplMon(abonado)}</b></span>${saldo>0?`<span>Falta <b>${_suplMon(saldo)}</b></span>`:`<span>${ult?'Pagó el '+esc(_suplFechaTxt(ult.fecha)):''}</span>`}</div>
      <div class="vt-gan">Costo ${_suplMon(v.costo)} · Ganancia <b>${_suplMon(suplGanancia(v.precio,v.costo))}</b></div>
      <div class="vt-act">${saldo>0?`<button class="btn bp bsm" onclick="suplOpenAbono('${escJs(v.id)}')">Registrar abono</button>`:''}<button class="btn bg bsm" onclick="suplOpenAbono('${escJs(v.id)}')">Ver abonos</button></div></div>`;
  });
  h+=`<button class="btn bg" style="width:100%;margin-top:13px;min-height:42px" onclick="suplOpenVenta('${escJs(id)}')">+ Venta</button>
    <div style="text-align:center;margin-top:12px"><button class="vt-lnk" onclick="suplAbrirProductos()">Mis productos y precios ›</button></div></div></div>`;
  box.innerHTML=h;
}

// ── MIS PRODUCTOS (maqueta E) ──
function suplAbrirProductos(){ tiendaCoachAbrir('productos'); }   // v756 (b): «Mis productos» es la parte Productos de la Tienda
function suplRenderProductos(){
  const box=_suplEl('pr-list'); if(!box)return;
  suplInit();
  if(!SUPL.cargado)suplCargar().then(()=>suplRenderProductos());
  const ver=SUPL.ui.verArchivados===true;
  const act=SUPL.productos.filter(p=>p.activo!==false).sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es'));
  const arch=SUPL.productos.filter(p=>p.activo===false).sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es'));
  const sub=_suplEl('pr-sub'); if(sub)sub.textContent='Solo tú los ves · '+act.length+(act.length===1?' producto':' productos');
  if(!TIENDA.stockCargado&&!TIENDA.stockCargando&&!TIENDA.sinFunciones)tiendaStockCargar();
  const fila=p=>`<div class="pr-item"><div class="pr-row" role="button" tabindex="0" style="cursor:pointer" onclick="suplAbrirProducto('${escJs(p.id)}')"><div class="pr-izq">${_tiendaFotoHTML(p,'pr-thumb')}<div style="min-width:0"><div class="vt-nm">${esc(p.nombre)}</div><div style="display:flex;gap:5px;margin-top:5px;flex-wrap:wrap"><span class="pr-chip">${esc(suplCategoria(p.categoria).label)}</span>${p.no_menores?`<span class="pr-chip" style="background:var(--orl);border-color:var(--or);color:var(--ort)">No para menores</span>`:''}${p.en_tienda?`<span class="pr-chip" style="background:var(--gl);border-color:var(--g);color:var(--gt)">En la tienda</span>`:''}${p.activo===false?`<span class="pr-chip">Archivado</span>`:''}</div><div class="vt-sub" style="margin-top:6px">Costo ${_suplMon(p.costo)}</div></div></div><div style="text-align:right;flex-shrink:0"><div class="pr-price">${_suplMon(p.precio)}</div><div style="margin-top:6px"><span class="pr-mg">${suplMargen(p.precio,p.costo)}%</span></div></div></div>${_tiendaStockHTML(p)}</div>`;
  let h=_suplFranja()+((act.length||arch.length)?_tiendaCifrasMes():'');
  if(!act.length&&!arch.length)h+=`<div class="card"><div class="cb" style="text-align:center;font-size:13px;color:var(--t2);padding:22px 16px;line-height:1.5">Aún no tienes productos.<br>Agrega el primero con «+ Producto» y al vender se llenan solos el precio y el costo.</div></div>`;
  else{
    h+=`<div class="card" style="margin-bottom:13px"><div class="cb" style="padding-top:6px;padding-bottom:6px">${act.map(fila).join('')||'<div style="font-size:13px;color:var(--t3);padding:14px 0">Todos tus productos están archivados.</div>'}</div></div>`;
    if(arch.length)h+=`<div style="text-align:center;margin-bottom:13px"><button class="vt-lnk" onclick="suplVerArchivados()">${ver?'Ocultar':'Ver'} archivados (${arch.length})</button></div>`+(ver?`<div class="card" style="margin-bottom:13px"><div class="cb" style="padding-top:6px;padding-bottom:6px">${arch.map(fila).join('')}</div></div>`:'');
  }
  box.innerHTML=h;
}
function suplVerArchivados(){ SUPL.ui.verArchivados=!SUPL.ui.verArchivados; suplRenderProductos(); }

// ── Modal de producto (maqueta F) ──
function suplAbrirProducto(id,volverAVenta){
  suplInit();
  const p=id?SUPL.productos.find(x=>x.id===id):null;
  SUPL.ui.prodId=p?p.id:null; SUPL.ui.prodVuelve=!!volverAVenta;
  _suplEl('pr-mt').textContent=p?'📦 Editar producto':'📦 Nuevo producto';
  const sel=_suplEl('pr-cat');
  sel.innerHTML=SUPL_CATEGORIAS.map(c=>`<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('');
  _suplEl('pr-nombre').value=p?p.nombre:'';
  sel.value=p?p.categoria:'otro';
  _suplEl('pr-precio').value=p&&p.precio?Number(p.precio).toLocaleString('es-CO'):'';
  _suplEl('pr-costo').value=p&&p.costo?Number(p.costo).toLocaleString('es-CO'):'';
  SUPL.ui.prodMenores=p?!!p.no_menores:suplNoMenoresPorDefecto(sel.value);
  // Tienda (v756): solo se ofrece cuando las funciones del servidor existen (TIENDA.listo).
  const est=p?tiendaStockEstado(TIENDA.stock[p.id]):null;
  SUPL.ui.prodTienda=!!(p&&p.en_tienda); SUPL.ui.prodTieneStock=!!(est&&est.nivel!=='sin_stock'); SUPL.ui.prodStock=SUPL.ui.prodTieneStock;
  _suplEl('pr-desc').value=p&&p.descripcion?p.descripcion:''; _suplEl('pr-stock-n').value='';
  const det=_suplEl('pr-detalle'); if(det){ det.value=p&&p.detalle?String(p.detalle):''; suplDetalleCuenta(); }
  const tn=_suplEl('pr-tienda-sec'); if(tn)tn.style.display=TIENDA.listo?'block':'none';
  _suplEl('pr-err').style.display='none';
  const arch=_suplEl('pr-arch'); if(arch){ arch.style.display=p?'inline':'none'; arch.textContent=p&&p.activo===false?'Volver a activar este producto':'Archivar este producto'; }
  // v767 · la foto: la que ya tiene (si vale), sin una nueva elegida y sin «quitar». Solo se ofrece con la tienda funcionando.
  _suplFotoSoltar();
  SUPL.ui.prodFoto={url:tiendaFotoUrl(p&&p.foto),blob:null,ver:'',quitar:false,achicando:false};
  const fs=_suplEl('pr-foto-sec'); if(fs)fs.style.display=TIENDA.listo?'block':'none';
  suplProductoFotoPintar();
  suplProductoPintar(); om('m-producto');
}
// ── Foto del producto (v767) ──
// La elegida se achica en el teléfono (800 px por el lado largo, JPEG, fondo blanco para los PNG transparentes) y se sube al GUARDAR.
function _suplFotoSoltar(){ const f=SUPL.ui&&SUPL.ui.prodFoto; if(f&&f.ver){ try{ URL.revokeObjectURL(f.ver); }catch(_e){} f.ver=''; } }
function suplProductoFotoPintar(){
  const f=SUPL.ui.prodFoto||{}; const box=_suplEl('pr-foto-ver'); if(!box)return;
  const p={categoria:_suplEl('pr-cat')?_suplEl('pr-cat').value:'otro'};
  const url=f.blob?f.ver:(f.quitar?'':f.url);
  box.innerHTML=_tiendaFotoHTML(p,'pr-foto-ver',url||'');
  const q=_suplEl('pr-foto-quitar'); if(q)q.style.display=url?'inline':'none';
  const n=_suplEl('pr-foto-nota');
  if(n)n.textContent=f.achicando?'Preparando la foto…':(f.error||(f.blob?'Se sube al tocar «Guardar producto».':'Que se vea el producto que de verdad entregas: el tarro de frente o el sobre, con buena luz. Si usas una imagen de internet, que sea la de ese mismo producto.'));
}
function _tiendaFotoAchicar(file){
  return new Promise((ok,mal)=>{
    const src=URL.createObjectURL(file), im=new Image();
    im.onload=()=>{
      try{
        const m=tiendaFotoMedidas(im.naturalWidth,im.naturalHeight,TIENDA_FOTO_LADO); if(!m){ URL.revokeObjectURL(src); return mal(new Error('medidas')); }
        const cv=document.createElement('canvas'); cv.width=m.w; cv.height=m.h;
        const cx=cv.getContext('2d'); cx.fillStyle='#ffffff'; cx.fillRect(0,0,m.w,m.h); cx.drawImage(im,0,0,m.w,m.h);
        URL.revokeObjectURL(src);
        cv.toBlob(b=>b?ok(b):mal(new Error('toBlob')),'image/jpeg',0.85);
      }catch(e){ URL.revokeObjectURL(src); mal(e); }
    };
    im.onerror=()=>{ URL.revokeObjectURL(src); mal(new Error('no es imagen')); };
    im.src=src;
  });
}
async function suplProductoFotoElegida(inp){
  const file=inp&&inp.files&&inp.files[0]; if(inp)inp.value='';
  const f=SUPL.ui.prodFoto; if(!file||!f)return;
  if(!/^image\//.test(file.type||'')){ f.error='Ese archivo no es una foto. Escoge una imagen.'; suplProductoFotoPintar(); return; }
  f.achicando=true; f.error=''; suplProductoFotoPintar();
  try{
    const b=await _tiendaFotoAchicar(file);
    if(SUPL.ui.prodFoto!==f)return;   // cerró el formulario mientras se achicaba
    _suplFotoSoltar(); f.blob=b; f.ver=URL.createObjectURL(b); f.quitar=false;
  }catch(_e){ f.error='No se pudo abrir esa foto. Prueba con otra.'; }
  f.achicando=false; suplProductoFotoPintar();
}
function suplProductoFotoQuitar(){
  const f=SUPL.ui.prodFoto; if(!f)return;
  _suplFotoSoltar(); f.blob=null; f.quitar=true; f.error=''; suplProductoFotoPintar();
}
// Sube la foto al almacén `tienda` (carpeta del coach). Devuelve {url} o {error:'sin_red'|'sellado'|'otro'}; nunca lanza.
async function _tiendaFotoSubir(productoId,blob){
  if(suplSellada())return {error:'sellado'};
  const k=await suplCliente(); if(!k||!k.c||!k.c.storage)return {error:'sin_red'};
  const ruta=tiendaFotoRuta(k.u.id,productoId,Date.now()); if(!ruta)return {error:'otro'};
  try{
    const r=await k.c.storage.from('tienda').upload(ruta,blob,{contentType:'image/jpeg',cacheControl:'31536000',upsert:false});
    if(r&&r.error){ warn('AVI tienda foto:',r.error.message); return {error:navigator.onLine===false?'sin_red':'otro'}; }
    const pub=k.c.storage.from('tienda').getPublicUrl(ruta);
    const url=tiendaFotoUrl(pub&&pub.data&&pub.data.publicUrl);
    return url?{url}:{error:'otro'};
  }catch(_e){ return {error:'sin_red'}; }
}
// La foto vieja se borra del almacén cuando ya no la usa el producto (si falla, solo queda un archivo de más).
async function _tiendaFotoBorrar(url){
  const u=tiendaFotoUrl(url); if(!u||suplSellada())return;
  try{ const k=await suplCliente(); if(k&&k.c&&k.c.storage)await k.c.storage.from('tienda').remove([u.slice(TIENDA_FOTO_BASE.length)]); }catch(_e){}
}
// v768 · cuántas letras van de «Presentación y beneficios»
function suplDetalleCuenta(){ const d=_suplEl('pr-detalle'), n=_suplEl('pr-detalle-n'); if(d&&n)n.textContent=d.value.length+' / '+TIENDA_DETALLE_MAX; }
function suplProductoPintar(){
  const t=_suplEl('pr-menores'); t.classList.toggle('on',!!SUPL.ui.prodMenores); t.setAttribute('aria-checked',SUPL.ui.prodMenores?'true':'false');
  const tt=_suplEl('pr-tienda'); if(tt){ tt.classList.toggle('on',!!SUPL.ui.prodTienda); tt.setAttribute('aria-checked',SUPL.ui.prodTienda?'true':'false'); }
  const ts=_suplEl('pr-stock-sw'); if(ts){ ts.classList.toggle('on',!!SUPL.ui.prodStock); ts.setAttribute('aria-checked',SUPL.ui.prodStock?'true':'false'); }
  const tf=_suplEl('pr-stock-f'); if(tf)tf.style.display=(SUPL.ui.prodStock&&!SUPL.ui.prodTieneStock)?'block':'none';
  suplProductoCalc();
}
function suplProductoMenores(){ SUPL.ui.prodMenores=!SUPL.ui.prodMenores; suplProductoPintar(); }
function suplProductoTienda(){ SUPL.ui.prodTienda=!SUPL.ui.prodTienda; suplProductoPintar(); }
function suplProductoStock(){ SUPL.ui.prodStock=!SUPL.ui.prodStock; suplProductoPintar(); }
// Cambiar de categoría solo reajusta «no para menores» si es un producto nuevo (en uno editado manda lo que el coach dejó).
function suplProductoCatCambio(){ suplProductoFotoPintar(); if(!SUPL.ui.prodId){ SUPL.ui.prodMenores=suplNoMenoresPorDefecto(_suplEl('pr-cat').value); suplProductoPintar(); } }
function suplProductoCalc(){
  const pr=suplMonto(_suplEl('pr-precio').value), co=suplMonto(_suplEl('pr-costo').value);
  _suplEl('pr-calc').innerHTML=pr>0?`Ganancia: <b>${_suplMon(pr-co)}</b> · margen: <b>${suplMargen(pr,co)}%</b>`:'Escribe el precio de venta y lo que te cuesta para ver tu ganancia.';
}
async function suplGuardarProducto(){
  const err=_suplEl('pr-err');
  const nombre=_suplEl('pr-nombre').value.trim().slice(0,80);
  const precio=suplMonto(_suplEl('pr-precio').value), costo=suplMonto(_suplEl('pr-costo').value);
  if(!nombre){ err.textContent='Ponle un nombre al producto.'; err.style.display='block'; return; }
  if(precio<=0){ err.textContent='Escribe el precio de venta.'; err.style.display='block'; return; }
  const ahora=new Date().toISOString();
  const previo=SUPL.ui.prodId?SUPL.productos.find(x=>x.id===SUPL.ui.prodId):null;
  const row=Object.assign({},previo||{id:_suplId(),activo:true,creado:ahora},{nombre,categoria:_suplEl('pr-cat').value,precio,costo,no_menores:!!SUPL.ui.prodMenores});
  // Descripción y «en la tienda»: solo viajan si hay algo que decir o la fila ya las traía (antes de la migración, el guardado es el de siempre).
  const desc=_suplEl('pr-desc').value.trim().slice(0,60);
  if(desc||(previo&&previo.descripcion!==undefined))row.descripcion=desc;
  // v768 · sin la migración 20261201 la columna no existe: solo viaja si el coach lo escribió o la fila ya lo trae (igual que la descripción).
  const detEl=_suplEl('pr-detalle'), det=detEl?String(detEl.value).trim().slice(0,TIENDA_DETALLE_MAX):'';
  if(det||(previo&&previo.detalle!==undefined&&previo.detalle!==null))row.detalle=det;
  if((SUPL.ui.prodTienda&&TIENDA.listo)||(previo&&previo.en_tienda!==undefined))row.en_tienda=TIENDA.listo?!!SUPL.ui.prodTienda:!!(previo&&previo.en_tienda);
  const quiereStock=TIENDA.listo&&!!SUPL.ui.prodStock, unidades=parseInt(String(_suplEl('pr-stock-n').value).replace(/[^\d]/g,''),10);
  const foto=SUPL.ui.prodFoto||{}; SUPL.ui.prodFoto=null;
  if(foto.achicando){ SUPL.ui.prodFoto=foto; err.textContent='Espera un momento: la foto se está preparando.'; err.style.display='block'; return; }
  cm('m-producto');
  const vuelve=SUPL.ui.prodVuelve;
  // v767 · la foto sube ANTES que el producto, para que la fila ya lleve su dirección. Sin señal el producto se guarda igual
  // (sin cambiar la foto) y se dice; «Quitar foto» deja `foto` vacía.
  const fotoVieja=tiendaFotoUrl(previo&&previo.foto);
  let avisoFoto='';
  if(foto.blob&&TIENDA.listo){
    const r=await _tiendaFotoSubir(row.id,foto.blob);
    if(r.url)row.foto=r.url;
    else avisoFoto=r.error==='sin_red'?' · La foto no se subió: necesitas señal':' · La foto no se subió, vuelve a intentarlo';
  }else if(foto.quitar&&fotoVieja)row.foto='';
  if(foto.ver){ try{ URL.revokeObjectURL(foto.ver); }catch(_e){} }
  const ok=await suplEscribir(SUPL_T_PROD,row);
  if(ok&&fotoVieja&&row.foto!==undefined&&row.foto!==fotoVieja)_tiendaFotoBorrar(fotoVieja);
  // El stock NUNCA va en el upsert: se carga por la función del servidor (solo si el producto ya llegó a la nube).
  let avisoStock='';
  if(ok&&TIENDA.listo){
    if(quiereStock&&!SUPL.ui.prodTieneStock&&isFinite(unidades)&&unidades>=0){
      const r=await _tiendaRpc('tienda_cargar_stock',{p_producto:row.id,p_unidades:unidades,p_modo:'fijar'});
      if(r.error)avisoStock=' · Las unidades no se cargaron ('+tiendaErrorTexto(r.error.codigo,'coach')+')'; else await tiendaStockCargar();
    }else if(!quiereStock&&SUPL.ui.prodTieneStock){
      const r=await _tiendaRpc('tienda_cargar_stock',{p_producto:row.id,p_unidades:null,p_modo:'quitar'});
      if(!r.error)await tiendaStockCargar();
    }
  }
  if(vuelve&&!previo)suplVentaElegir(row.id);
  suplRepintar(); _suplAviso(ok,(previo?'Producto actualizado':'Producto guardado')+avisoStock+avisoFoto);
}
async function suplArchivarProducto(){
  const p=SUPL.productos.find(x=>x.id===SUPL.ui.prodId); if(!p)return;
  const archivar=p.activo!==false;
  if(archivar&&!confirm('¿Archivar «'+p.nombre+'»? Deja de salir al vender; las ventas que ya hiciste se quedan como están.'))return;
  cm('m-producto');
  const ok=await suplEscribir(SUPL_T_PROD,Object.assign({},p,{activo:!archivar}));
  suplRepintar(); _suplAviso(ok,archivar?'Producto archivado':'Producto activado de nuevo');
}

// ── Modal de venta (maqueta B) ──
function suplOpenVenta(clientId){
  suplInit();
  const c=suplPersona(clientId); if(!c)return;
  SUPL.ui.venta={clientId,productoId:null,cuotas:1,cantidad:1};
  _suplEl('vt-para').innerHTML='Para <b style="color:var(--t1)">'+esc(c.name)+(parseInt(c.age,10)>0?' · '+parseInt(c.age,10)+' años':'')+'</b>';
  _suplEl('vt-q').value=''; _suplEl('vt-precio').value=''; _suplEl('vt-costo').value=''; _suplEl('vt-abono1').value='';
  _suplEl('vt-fecha').value=_suplHoy(); _suplEl('vt-err').style.display='none';
  suplVentaPintar(); om('m-venta');
}
function suplVentaBuscar(){ suplVentaPintar(); }
function suplNuevoProductoDesdeVenta(){ suplAbrirProducto(null,true); }
function suplVentaElegir(id){
  const v=SUPL.ui.venta; if(!v)return;
  const p=SUPL.productos.find(x=>x.id===id); if(!p)return;
  v.productoId=id; suplVentaPonTotales(p);
  suplVentaPintar();
}
// Precio y costo del modal son el TOTAL de la venta: unitario × cantidad.
function suplVentaPonTotales(p){
  const v=SUPL.ui.venta; if(!v||!p)return;
  const n=v.cantidad||1, pr=suplMonto(p.precio)*n, co=suplMonto(p.costo)*n;
  _suplEl('vt-precio').value=pr?pr.toLocaleString('es-CO'):'';
  _suplEl('vt-costo').value=co?co.toLocaleString('es-CO'):'';
}
function suplVentaCant(d){
  const v=SUPL.ui.venta; if(!v)return;
  v.cantidad=Math.min(99,Math.max(1,(v.cantidad||1)+d));
  const p=SUPL.productos.find(x=>x.id===v.productoId); if(p)suplVentaPonTotales(p);
  suplVentaPintar();
}
function suplVentaCuotas(n){ if(SUPL.ui.venta){ SUPL.ui.venta.cuotas=n; suplVentaPintar(); } }
function suplVentaPintar(){
  const v=SUPL.ui.venta; if(!v)return;
  const q=_suplEl('vt-q').value.trim().toLowerCase();
  const lista=SUPL.productos.filter(p=>p.activo!==false&&(!q||String(p.nombre).toLowerCase().indexOf(q)>=0)).sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es'));
  _suplEl('vt-chips').innerHTML=lista.length?lista.map(p=>`<button type="button" class="vt-chip${p.id===v.productoId?' on':''}" onclick="suplVentaElegir('${escJs(p.id)}')">${esc(p.nombre)}</button>`).join(''):`<div class="vt-hint">${SUPL.productos.some(p=>p.activo!==false)?'Ningún producto se llama así.':'Aún no tienes productos: toca «+ Nuevo producto».'}</div>`;
  const vc=_suplEl('vt-cant'); if(vc)vc.textContent=String(v.cantidad||1);
  _suplEl('vt-cuotas').innerHTML=[1,2,3,4].map(n=>`<button type="button" class="vt-chip${n===v.cuotas?' on':''}" onclick="suplVentaCuotas(${n})">${n===1?'1 · de contado':n}</button>`).join('');
  const p=SUPL.productos.find(x=>x.id===v.productoId), c=suplPersona(v.clientId);
  const av=p?suplAvisoMenor(p,c):{aviso:false};
  _suplEl('vt-aviso').innerHTML=av.aviso?`<div class="vt-warn"><span>⚠️</span><span>Este producto está marcado como no para menores. ${esc(c.name)} tiene ${av.edad} años. Puedes registrar la venta igual.</span></div>`:'';
  suplVentaCalc();
}
function suplVentaCalc(){
  const v=SUPL.ui.venta; if(!v)return;
  const pr=suplMonto(_suplEl('vt-precio').value), co=suplMonto(_suplEl('vt-costo').value);
  _suplEl('vt-calc').innerHTML=pr>0?`Ganancia: <b>${_suplMon(pr-co)}</b> · cada cuota: <b>${_suplMon(suplCuota(pr,v.cuotas))}</b>`:'Elige un producto para ver tu ganancia.';
}
async function suplGuardarVenta(){
  const v=SUPL.ui.venta; if(!v)return;
  const err=_suplEl('vt-err'); const falla=t=>{ err.textContent=t; err.style.display='block'; };
  const p=SUPL.productos.find(x=>x.id===v.productoId);
  const precio=suplMonto(_suplEl('vt-precio').value);
  if(!p)return falla('Elige el producto que le vendiste.');
  if(precio<=0)return falla('Escribe el precio de venta.');
  const venta=suplVentaNueva(p,{client_id:v.clientId,precio,costo:_suplEl('vt-costo').value,cuotas:v.cuotas,fecha:_suplEl('vt-fecha').value||_suplHoy()},{id:_suplId()});
  const a1=suplMonto(_suplEl('vt-abono1').value);
  if(a1>0){ const val=suplValidarAbono(venta,a1); if(!val.ok)return falla(val.error); venta.abonos.push(suplAbonoNuevo(a1,venta.fecha,_suplId())); }
  if((v.cantidad||1)>1)venta.cantidad=v.cantidad;   // sin cantidad en la fila = 1 (así una venta común sigue subiendo igual antes de la migración)
  cm('m-venta');
  const ok=await suplEscribir(SUPL_T_VENT,venta);
  suplRepintar(); _suplAviso(ok,'Venta guardada');
}

// ── Modal de abonos (maqueta C) ──
function suplOpenAbono(ventaId){
  suplInit();
  const v=SUPL.ventas.find(x=>x.id===ventaId&&!x.borrado); if(!v)return;
  SUPL.ui.abonoVenta=ventaId;
  _suplEl('ab-err').style.display='none';
  suplAbonoPintar(true); om('m-abono');
}
function suplAbonoPintar(reiniciar){
  const v=SUPL.ventas.find(x=>x.id===SUPL.ui.abonoVenta); if(!v)return;
  const c=suplPersona(v.client_id), saldo=suplSaldo(v), precio=suplMonto(v.precio);
  const pct=precio>0?Math.min(100,Math.round(suplAbonado(v)/precio*100)):0;
  _suplEl('ab-mt').textContent=saldo>0?'💵 Registrar abono':'💵 Abonos';
  _suplEl('ab-head').innerHTML=`<div class="vt-nm">${esc(v.producto_nombre)} · ${esc(c?c.name:'')}</div><div class="vt-sub">${_suplMon(precio)} · ${v.cuotas>1?v.cuotas+' cuotas':'de contado'} · saldo ${_suplMon(saldo)}</div><div class="pbar"><div class="pfill" style="width:${pct}%;background:var(--g)"></div></div>`;
  _suplEl('ab-form').style.display=saldo>0?'block':'none';
  _suplEl('ab-guardar').style.display=saldo>0?'':'none';
  if(saldo>0){
    const cuota=Math.min(saldo,suplCuota(precio,v.cuotas));
    if(reiniciar){ _suplEl('ab-monto').value=cuota?Number(cuota).toLocaleString('es-CO'):''; _suplEl('ab-fecha').value=_suplHoy(); }
    _suplEl('ab-chips').innerHTML=`<button type="button" class="vt-chip" onclick="suplAbonoPon(${cuota})">La cuota: ${_suplMon(cuota)}</button><button type="button" class="vt-chip" onclick="suplAbonoPon(${saldo})">Todo el saldo</button>`;
    suplAbonoCalc();
  }
  const ab=suplAbonos(v).slice().sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha)));
  _suplEl('ab-hist').innerHTML=ab.length?ab.map(a=>`<div class="vt-hist"><span>${esc(_suplFechaTxt(a.fecha))}</span><span><b>${_suplMon(a.monto)}</b> <button type="button" class="vt-lnk" style="color:var(--rdt);margin-left:8px" aria-label="Quitar este abono" onclick="suplQuitarAbono('${escJs(a.id)}')">Quitar</button></span></div>`).join(''):`<div class="vt-hint">Todavía no hay abonos.</div>`;
}
function suplAbonoPon(n){ _suplEl('ab-monto').value=Number(n).toLocaleString('es-CO'); suplAbonoCalc(); }
function suplAbonoCalc(){
  const v=SUPL.ventas.find(x=>x.id===SUPL.ui.abonoVenta); if(!v)return;
  const val=suplValidarAbono(v,_suplEl('ab-monto').value);
  const m=suplMonto(_suplEl('ab-monto').value);
  _suplEl('ab-calc').innerHTML=m<=0?`Saldo ahora: <b>${_suplMon(suplSaldo(v))}</b>`:val.ok?(val.saldoDespues===0?`Con este abono queda <b>saldada</b>. Saldo: <b>$0</b>`:`Con este abono el saldo queda en <b>${_suplMon(val.saldoDespues)}</b>`):`<span style="color:var(--rdt)">${esc(val.error)}</span>`;
}
async function suplGuardarAbono(){
  const v=SUPL.ventas.find(x=>x.id===SUPL.ui.abonoVenta); if(!v)return;
  const err=_suplEl('ab-err');
  const val=suplValidarAbono(v,_suplEl('ab-monto').value);
  if(!val.ok){ err.textContent=val.error; err.style.display='block'; return; }
  const nueva=Object.assign({},v,{abonos:suplAbonos(v).concat([suplAbonoNuevo(_suplEl('ab-monto').value,_suplEl('ab-fecha').value||_suplHoy(),_suplId())])});
  cm('m-abono');
  const ok=await suplEscribir(SUPL_T_VENT,nueva);
  suplRepintar(); _suplAviso(ok,val.saldoDespues===0?'Abono guardado: venta saldada':'Abono guardado');
}
// Un abono mal digitado se quita de la lista, con confirmación (el saldo se recalcula solo).
async function suplQuitarAbono(abonoId){
  const v=SUPL.ventas.find(x=>x.id===SUPL.ui.abonoVenta); if(!v)return;
  const a=suplAbonos(v).find(x=>x.id===abonoId); if(!a)return;
  if(!confirm('¿Quitar el abono de '+_suplMon(a.monto)+' del '+_suplFechaTxt(a.fecha)+'? El saldo vuelve a subir.'))return;
  const ok=await suplEscribir(SUPL_T_VENT,Object.assign({},v,{abonos:suplAbonos(v).filter(x=>x.id!==abonoId)}));
  suplAbonoPintar(true); suplRepintar(); _suplAviso(ok,'Abono quitado');
}
// Una venta mal hecha no se borra de la base: se marca con lápida y deja de contar.
async function suplBorrarVenta(){
  const v=SUPL.ventas.find(x=>x.id===SUPL.ui.abonoVenta); if(!v)return;
  if(!confirm('¿Borrar la venta de «'+v.producto_nombre+'»? Deja de contar en el saldo y en las ganancias.'))return;
  cm('m-abono');
  const ok=await suplEscribir(SUPL_T_VENT,Object.assign({},v,{borrado:true}));
  suplRepintar(); _suplAviso(ok,'Venta borrada');
}

// ── «Ingresos del mes» · bloque Suplementos, APARTE de las mensualidades (maqueta D) ──
// `stat`/`empty` son los ayudantes de la sala (openCoachStat). Nunca suma a las mensualidades.
function suplIngresosHTML(stat,empty){
  suplInit();
  const now=new Date();
  const ag=suplAgregadoMes(SUPL.ventas,now);
  const prods=suplPorProducto(SUPL.ventas,SUPL.productos,now);
  const debe=suplQuienDebe(SUPL.ventas,DB.clients,now);
  const hayAlgo=SUPL.ventas.some(v=>!v.borrado);
  let h=`<div class="sroom-sec">🧴 Suplementos · aparte de las mensualidades</div>`;
  if(!hayAlgo)return h+empty('🧴','Aún no has registrado ventas de suplementos.<br>Se hacen desde la pestaña Pagos de cada asesorado.')+`<div style="text-align:center;margin:8px 0 4px"><button class="vt-lnk" onclick="suplAbrirProductos()">Mis productos y precios ›</button></div>`;
  h+=`<div class="stat4">${stat('🛒','Vendido',_suplMon(ag.vendido),'#3a86c8')}${stat('💵','Cobrado este mes',_suplMon(ag.cobrado),'#10b981')}${stat('🧾','Costo',_suplMon(ag.costo),'#e0772e')}${stat('📈','Ganancia',_suplMon(ag.ganancia),'#9b6dd6')}</div>`;
  h+=`<div class="sroom-cmp flat" style="margin-bottom:12px"><span>Ganancia = lo vendido este mes menos su costo.${ag.debe>0?` Te deben <b>${_suplMon(ag.debe)}</b> de ${ag.personasDeben} ${ag.personasDeben===1?'persona':'personas'}.`:''}</span></div>`;
  h+=`<div class="sroom-sec">Por producto</div>`;
  h+=prods.length?prods.map((g,i)=>`<div class="crep-row" style="cursor:default"><div class="crep-av" style="background:var(--gl);color:var(--gt);font-size:17px">${i+1}</div><div class="crep-mid"><div class="crep-nm">${esc(g.nombre)}</div><div class="crep-meta">${g.cantidad} ${g.cantidad===1?'vendido':'vendidos'} · margen ${g.margen}%${g.archivado?' · archivado':''}</div></div><div class="crep-right"><span class="crep-amt" style="color:var(--gt)">${_suplMon(g.ganancia)}</span><span style="font-size:10px;color:var(--t3)">ganancia</span></div></div>`).join(''):`<div class="crep-meta" style="padding:6px 2px 10px">Este mes no hay ventas.</div>`;
  h+=`<div style="text-align:center;margin:8px 0 4px"><button class="vt-lnk" onclick="suplAbrirProductos()">Mis productos y precios ›</button></div>`;
  h+=`<div class="sroom-sec" style="margin-top:14px">Quién te debe</div>`;
  h+=debe.length?debe.map(g=>{
    const precio=g.ventas.reduce((t,v)=>t+suplMonto(v.precio),0), abonado=g.ventas.reduce((t,v)=>t+suplAbonado(v),0);
    const que=g.ventas.length===1?esc(g.ventas[0].producto_nombre):g.ventas.length+' productos';
    const cuotas=g.ventas.length===1&&g.ventas[0].cuotas>1?` · ${g.ventas[0].cuotas} cuotas`:'';
    return _crepRow(g.client_id,g.nombre,`${que}${cuotas} · abonó ${_suplMon(abonado)} de ${_suplMon(precio)}`,`<span class="crep-amt" style="color:var(--ort)">${_suplMon(g.saldo)}</span>`);
  }).join(''):`<div class="crep-meta" style="padding:6px 2px 10px">Nadie te debe suplementos. 🎉</div>`;
  return h;
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// TIENDA DE SUPLEMENTOS (v756) — pantallas y escritura. La lógica pura vive en avi-core (`tienda*`).
// Flujo: la persona PIDE (`tienda_pedir`) → al coach le llega el aviso → él toca «Entregado»
// (`tienda_entregar`) al dársela en el gym → queda como venta en su ficha y el stock baja.
// 🔒 Todo va por funciones del servidor (`security definer`): el teléfono nunca manda un precio, ni toca
//    `stock_entradas`/`stock_desde`/`stock_ultima_carga` (el upsert de productos NO las lleva: ver SUPL_COLS).
// 📴 SIN SEÑAL NO HAY COLA de pedidos: el stock vive en el servidor, un pedido encolado vendería lo que ya no hay.
// 🧱 Si la migración aún no está aplicada, las funciones no existen: la persona no ve la fila y el coach no ve nada
//    (`TIENDA.sinFunciones`); ningún error llega a la pantalla.
// ═══════════════════════════════════════════════════════════════════════════════════════════
function _tiendaNuevo(){ return {catalogo:[],catBajado:false,bajandoP:null,mis:[],pedidos:[],pedTs:0,stock:{},stockCargado:false,stockCargando:false,listo:false,sinFunciones:false,uid:null,ui:{ocupado:{}}}; }
const TIENDA=_tiendaNuevo();
// 🔒 Identidad (v756 · verificador): al salir de la cuenta TODO vuelve a cero (memoria y caché), y lo que se bajó queda atado al uid
// de quien lo bajó: una cuenta que entra en la MISMA pestaña jamás pinta el catálogo, los pedidos ni el conteo de la anterior.
function tiendaReset(){
  Object.keys(TIENDA).forEach(k=>{ delete TIENDA[k]; });
  Object.assign(TIENDA,_tiendaNuevo());
  try{ localStorage.removeItem('ax_tienda'); }catch(_e){}
}
function _tiendaUid(){
  try{ if(typeof _authUid!=='undefined'&&_authUid)return _authUid; }catch(_e){}
  return (typeof CUR!=='undefined'&&CUR.loggedAs==='client')?CUR.clientId:null;
}
// Si lo que hay en memoria es de OTRA persona, se descarta antes de pintar.
function tiendaGuardia(){ const u=_tiendaUid(); if(TIENDA.uid&&u&&TIENDA.uid!==u)tiendaReset(); }
function _tiendaFaltaFuncion(err){
  const m=String((err&&(err.message||err.details))||'')+' '+String((err&&err.code)||'');
  return /PGRST20[25]|could not find the (function|table)|does not exist|schema cache/i.test(m);
}
// Una sola puerta para llamar al servidor. Devuelve {data,error:{codigo}}; nunca lanza.
async function _tiendaRpc(nombre,args){
  if(suplSellada())return {data:null,error:{codigo:'sellado'}};
  const k=await suplCliente();
  if(!k||!k.c||typeof k.c.rpc!=='function')return {data:null,error:{codigo:'sin_red'}};
  try{
    const r=await k.c.rpc(nombre,args||{});
    if(r&&r.error){ warn('AVI tienda '+nombre+':',r.error.message); return {data:null,error:{codigo:_tiendaFaltaFuncion(r.error)?'no_funcion':tiendaErrorCodigo(r.error)}}; }
    return {data:r?r.data:null,error:null,uid:k.u.id};
  }catch(_e){ return {data:null,error:{codigo:'sin_red'}}; }
}
// Lee los pedidos (la RLS decide qué filas ve cada quien). `col`/`val`: coach_id (coach) o client_uid (persona).
async function _tiendaSelectPedidos(col){
  if(suplSellada())return {data:null,error:{codigo:'sellado'}};
  const k=await suplCliente(); if(!k)return {data:null,error:{codigo:'sin_red'}};
  try{
    const r=await k.c.from('tienda_pedidos').select('*').eq(col,k.u.id);
    if(r.error)return {data:null,error:{codigo:_tiendaFaltaFuncion(r.error)?'no_funcion':'otro'}};
    return {data:r.data||[],error:null,uid:k.u.id};
  }catch(_e){ return {data:null,error:{codigo:'sin_red'}}; }
}
// ¿La respuesta es de la persona que está AHORA? (si salió y entró otra mientras viajaba, se tira)
function _tiendaEsDeAhora(r){ const u=_tiendaUid(); return !(r&&r.uid&&u&&r.uid!==u); }
function _tiendaIcono(cat){
  const m={preentreno:'bolt',cafeina:'bolt',quemador:'bolt',creatina:'dumbbell',proteina:'dumbbell',ganador:'dumbbell',aminoacidos:'dumbbell',barras:'box'};
  return m[cat]||'bag';
}
// La foto del producto (v767) sobre su ícono: si la foto no está o no carga (sin señal la primera vez), queda el ícono de la categoría.
// `clase`: 'tn-ic' (tarjeta de la tienda), 'pr-thumb' (Mis productos), 'pd-foto-g' (hoja «Pedir»), 'pr-foto-ver' (formulario).
function _tiendaFotoHTML(p,clase,urlForzada){
  const u=urlForzada!==undefined?urlForzada:tiendaFotoUrl(p&&p.foto);
  const ic=aviIcon(_tiendaIcono(p&&p.categoria),clase==='pd-foto-g'?44:(clase==='pr-thumb'?18:26));
  return `<div class="${clase} tn-foto-caja${u?' con-foto':''}">${ic}${u?`<img class="tn-img" src="${esc(u)}" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.remove('con-foto');this.remove()">`:''}</div>`;
}
function _tiendaNombrePersona(p){
  const c=(DB.clients||[]).find(x=>x&&x.id===p.client_id);
  return (c&&c.name)||p.client_nombre||'Alguien';
}

// ═══════════════ ASESORADO ═══════════════
// Caché local del último catálogo (por persona: un celular compartido no mezcla catálogos).
function tiendaCacheLeer(){
  tiendaGuardia();
  const d=ld('ax_tienda',null), u=_tiendaUid();
  if(d&&u&&d.uid===u&&Array.isArray(d.c)){ if(!TIENDA.catBajado){ TIENDA.catalogo=d.c; TIENDA.uid=u; } }
  else if(d){ try{ localStorage.removeItem('ax_tienda'); }catch(_e){} }   // de otra persona (o sin dueño): se borra
}
function tiendaCacheGuardar(){ const u=TIENDA.uid||_tiendaUid(); if(!u)return; try{ localStorage.setItem('ax_tienda',JSON.stringify({uid:u,c:TIENDA.catalogo})); }catch(_e){} }
// Se baja UNA vez al abrir la app (y al entrar a la tienda). Sin señal se queda con la caché.
// Una sola bajada a la vez (quien llama mientras otra viaja espera a la misma).
function tiendaCatalogoBajar(){
  tiendaGuardia();
  if(TIENDA.bajandoP)return TIENDA.bajandoP;
  const p=_tiendaCatalogoBajar().finally(()=>{ if(TIENDA.bajandoP===p)TIENDA.bajandoP=null; });
  TIENDA.bajandoP=p;
  return p;
}
async function _tiendaCatalogoBajar(){
  const r=await _tiendaRpc('tienda_catalogo');
  if(!_tiendaEsDeAhora(r))return;
  // «Bajado» SOLO si salió bien (o si el servidor dice que no hay tienda): un primer intento sin señal se reintenta.
  if(!r.error){ TIENDA.catalogo=Array.isArray(r.data)?r.data:[]; TIENDA.sinFunciones=false; TIENDA.catBajado=true; TIENDA.uid=r.uid||TIENDA.uid; tiendaCacheGuardar(); }
  else if(r.error.codigo==='no_funcion'){ TIENDA.catalogo=[]; TIENDA.sinFunciones=true; TIENDA.catBajado=true; TIENDA.uid=r.uid||TIENDA.uid; tiendaCacheGuardar(); }
  else return;
  const c=suplPersona(CUR.clientId); if(c&&typeof renderProfileRows==='function')renderProfileRows(c);
  return true;   // trajo dato fresco
}
// Sin señal al abrir: al volver la señal se reintenta (y también al abrir el Perfil, que pinta la fila).
window.addEventListener('online',()=>{
  // Si un intento sin señal sigue en vuelo, se espera a que termine y se vuelve a intentar (no se queda con su fallo).
  try{ if(typeof CUR!=='undefined'&&CUR.loggedAs==='client'&&!TIENDA.catBajado)Promise.resolve(TIENDA.bajandoP).catch(()=>{}).then(()=>{ if(!TIENDA.catBajado)tiendaCatalogoBajar(); }); }catch(_e){}
});
// La fila de «Tienda» del Perfil: solo si la persona entrena con el coach y hay productos que mostrarle.
function tiendaFilaPerfil(client){
  if(!tiendaVeTienda(client))return '';
  tiendaGuardia();
  if(!TIENDA.catBajado){ tiendaCacheLeer(); if(!TIENDA.bajandoP)tiendaCatalogoBajar(); }
  const n=(TIENDA.catalogo||[]).filter(p=>tiendaMuestraProducto(p,client)).length;
  if(!n)return '';
  return `<button type="button" class="aj-row" data-pf-row="tienda" onclick="tiendaAbrir()"><span class="aj-ic">${aviIcon('bag',16)}</span><span class="aj-lbl">Tienda · suplementos de tu coach</span><span class="aj-val">${n} ${n===1?'producto':'productos'}</span><span class="aj-chev" aria-hidden="true">›</span></button>`;
}
function tiendaAbrir(){
  tiendaGuardia();
  const room=_suplEl('p-tienda'); if(!room)return;
  if(typeof _roomFront==='function')_roomFront(room); else room.classList.add('on');
  if(typeof _syncRoomBodyClass==='function')_syncRoomBodyClass();
  TIENDA.ui.exito='';
  tiendaRender();
  // «Mis pedidos» y el catálogo se recargan cada vez que se vuelve a la habitación.
  Promise.all([tiendaMisCargar(),tiendaCatalogoBajar()]).then(tiendaRender);
}
function closeTiendaRoom(){
  const r=_suplEl('p-tienda'); if(r)r.classList.remove('on');
  if(typeof _syncRoomBodyClass==='function')_syncRoomBodyClass();
}
async function tiendaMisCargar(){
  const r=await _tiendaSelectPedidos('client_uid');
  if(!_tiendaEsDeAhora(r))return;
  if(!r.error){ TIENDA.mis=r.data; TIENDA.uid=r.uid||TIENDA.uid; }
}
function tiendaRender(){
  tiendaGuardia();
  const body=_suplEl('tienda-body'); if(!body)return;
  const c=suplPersona(CUR.clientId);
  const lista=(TIENDA.catalogo||[]).filter(p=>tiendaMuestraProducto(p,c));
  let h=`<div class="tn-t">Tienda</div><div class="tn-s">Suplementos de tu coach · se pagan al recibirlos</div>`;
  if(TIENDA.ui.exito)h+=`<div class="tn-franja" role="status">${aviIcon('check',16)}<span>${esc(TIENDA.ui.exito)}</span></div>`;
  if(!lista.length)h+=`<div class="card"><div class="cb" style="text-align:center;font-size:13px;color:var(--t2);padding:22px 16px">Por ahora tu coach no tiene productos en la tienda.</div></div>`;
  lista.forEach(p=>{
    const hay=p.disponible!==false, pid=esc(p.id), ficha=!!(String(p.detalle||'').trim()||tiendaFotoUrl(p.foto));
    // v769 · tocar el producto (foto, nombre, precio) abre su ficha: foto grande, presentación y beneficios. Antes solo «Pedir»
    // la abría y nadie se enteraba de qué era sin dar ese paso. También agotado: se ve qué es, pero no se puede pedir.
    // «Ver detalles» es la pista visible (y lo que alcanza el teclado); los botones de adentro cortan el toque para no abrirla dos veces.
    h+=`<div class="tn-card tn-toca" onclick="tiendaPedir('${pid}')">${_tiendaFotoHTML(p,'tn-ic')}<div class="tn-mid"><div class="vt-nm">${esc(p.nombre)}</div>${p.descripcion?`<div class="vt-sub">${esc(p.descripcion)}</div>`:''}<div class="tn-precio">${esc(tiendaMoneda(p.precio))}</div><div class="tn-fila"><span class="tn-badge ${hay?'ok':'no'}">${hay?'Disponible':'Agotado'}</span>${ficha?`<button type="button" class="tn-ver" onclick="event.stopPropagation();tiendaPedir('${pid}')">Ver detalles<span aria-hidden="true"> ›</span></button>`:''}</div></div><button type="button" class="btn ${hay?'bp':'bg tn-off'} bsm" ${hay?`onclick="event.stopPropagation();tiendaPedir('${pid}')"`:'disabled aria-disabled="true"'}>${hay?'Pedir':'Agotado'}</button></div>`;
  });
  const mis=tiendaRecientes(TIENDA.mis,30);
  if(mis.length){
    h+=`<div class="tn-sec">Mis pedidos</div>`;
    mis.forEach(p=>{
      const e=tiendaPedidoEtiqueta(p.estado), total=suplMonto(p.precio_unit)*(parseInt(p.cantidad,10)||1);
      h+=`<div class="tn-ped"><div class="tn-ped-top"><div><div class="vt-nm">${esc(tiendaResumenPedido(p))} · ${esc(tiendaMoneda(total))}</div><div class="vt-sub">${esc(tiendaFechaTxt(p.creado))}</div></div><span class="tn-badge ${e.tono}">${esc(e.texto)}</span></div>${p.estado==='pendiente'?`<button type="button" class="vt-lnk" style="color:var(--rdt);margin-top:6px" onclick="tiendaCancelarMio('${escJs(p.id)}')">Cancelar este pedido</button>`:''}</div>`;
    });
  }
  body.innerHTML=h;
}
// ── Hoja «Pedir» = ficha del producto: foto, precio, presentación; si hay, cantidad (1 a 10) y total ──
function tiendaPedir(id){
  const p=(TIENDA.catalogo||[]).find(x=>x.id===id); if(!p)return;   // v769 · agotado también abre (para leer); el pie no deja confirmar
  TIENDA.ui.pedir={id,cant:1,enviando:false};
  _suplEl('pd-err').style.display='none';
  tiendaPedirPintar(); om('m-pedir');
}
function tiendaCant(d){
  const u=TIENDA.ui.pedir; if(!u)return;
  u.cant=Math.min(TIENDA_MAX_CANTIDAD,Math.max(1,u.cant+d)); tiendaPedirPintar();
}
function tiendaPedirPintar(){
  const u=TIENDA.ui.pedir; if(!u)return;
  const p=(TIENDA.catalogo||[]).find(x=>x.id===u.id); if(!p)return;
  _suplEl('pd-nombre').textContent=p.nombre;
  // v767 · con foto, sale grande para ver bien qué se pide; sin foto no se dibuja nada (el nombre basta).
  // v769 · y al tocarla se ve en pantalla completa («Ampliar»), para leer la etiqueta.
  const pf=_suplEl('pd-foto'); if(pf)pf.innerHTML=tiendaFotoUrl(p.foto)?`<button type="button" class="pd-foto-btn" onclick="tiendaFotoAmpliar()" aria-label="Ampliar la foto">${_tiendaFotoHTML(p,'pd-foto-g')}<span class="pd-lupa" aria-hidden="true">${aviIcon('search',13)}Ampliar</span></button>`:'';
  // v768 · la presentación y los beneficios, completos, antes de confirmar (textContent: lo que escribe el coach nunca es HTML).
  const pdd=_suplEl('pd-detalle'); if(pdd){ const t=String(p.detalle||'').trim(); pdd.textContent=t; pdd.style.display=t?'block':'none'; }
  const pp=_suplEl('pd-precio'); if(pp)pp.textContent=tiendaMoneda(p.precio);
  _suplEl('pd-cant').textContent=String(u.cant);
  _suplEl('pd-total').textContent=tiendaMoneda(suplMonto(p.precio)*u.cant);
  _suplEl('pd-mas').disabled=u.cant>=TIENDA_MAX_CANTIDAD; _suplEl('pd-menos').disabled=u.cant<=1;
  // v769 · agotado: sin cantidad ni total, y el botón dice que no hay (mientras envía, «Enviando…» no se toca).
  const hay=p.disponible!==false, cf=_suplEl('pd-cantf'), tf=_suplEl('pd-totf'), ok=_suplEl('pd-ok');
  if(cf)cf.style.display=hay?'':'none'; if(tf)tf.style.display=hay?'':'none';
  if(ok&&!u.enviando){ ok.disabled=!hay; ok.textContent=hay?'Confirmar pedido':'Agotado por ahora'; ok.classList.toggle('pd-agot',!hay); }
}
// v769 · la foto del producto en pantalla completa, con el visor de las fotos de ejercicio (tiene su capa de historial:
// el atrás lo cierra a él primero y deja la ficha abierta). Si la foto no cargó (sin señal), no abre un visor vacío.
function tiendaFotoAmpliar(){
  const u=TIENDA.ui.pedir; if(!u)return;
  const p=(TIENDA.catalogo||[]).find(x=>x.id===u.id), url=p&&tiendaFotoUrl(p.foto), pf=_suplEl('pd-foto');
  if(!url||!pf||!/<img\b/.test(pf.innerHTML)||typeof openExImg!=='function')return;
  openExImg(url,p.nombre);
}
async function tiendaConfirmarPedido(){
  const u=TIENDA.ui.pedir; if(!u||u.enviando)return;
  const err=_suplEl('pd-err'), btn=_suplEl('pd-ok');
  const quien=(suplPersona(CUR.clientId)||{}).name||null;   // quién pide: se anota ANTES de esperar (si cambia la cuenta, el aviso lleva SU nombre)
  u.enviando=true; err.style.display='none';
  if(btn){ btn.disabled=true; btn.textContent='Enviando…'; }
  const r=await _tiendaRpc('tienda_pedir',{p_producto:u.id,p_cantidad:u.cant});
  const vigente=_tiendaEsDeAhora(r);   // ¿sigue siendo la misma persona? (si salió y entró otra mientras viajaba, la pantalla nueva no se toca)
  if(vigente){ u.enviando=false; if(btn){ btn.disabled=false; btn.textContent='Confirmar pedido'; } }
  if(r.error){
    if(!vigente)return;
    let texto=tiendaErrorTexto(r.error.codigo);
    if(r.error.codigo==='agotado'){
      // Se vuelve a bajar el catálogo: si quedan algunas, «prueba con menos»; si ya no queda ninguna, «se acaba de agotar».
      if(TIENDA.bajandoP)await TIENDA.bajandoP;
      const fresco=await tiendaCatalogoBajar();
      if(!_tiendaEsDeAhora({uid:r.uid}))return;
      if(fresco){
        const p2=(TIENDA.catalogo||[]).find(x=>x.id===u.id);
        texto=tiendaErrorAgotado(!!(p2&&p2.disponible!==false));
      }else texto=tiendaErrorAgotado(u.cant>1);   // sin dato fresco: pidió 1 → se agotó; pidió más → no quedan tantas
      tiendaRender();
    }else if(r.error.codigo==='no_disponible'||r.error.codigo==='menor'){ tiendaCatalogoBajar().then(tiendaRender); }
    err.textContent=texto; err.style.display='block';
    return;
  }
  const p=r.data||{};
  // El aviso al coach va por el camino de siempre (asesorado → '_coach') y lleva el nombre de QUIEN PIDIÓ (no el de la cuenta actual).
  // Si falla, el pedido igual queda: el coach lo ve en su bandeja.
  try{
    const t=tiendaPushTexto(p,quien||p.client_nombre);
    Promise.resolve(pushToClient('_coach',t.title,t.body,{type:'pedido',tag:'avi-pedido-'+(p.id||'')})).catch(()=>{});
  }catch(_e){}
  if(!vigente)return;   // el pedido salió, pero la pantalla ya es de otra persona: no se le muestra «Pediste …»
  cm('m-pedir');
  TIENDA.ui.exito='Pediste '+tiendaResumenPedido(p)+'. Tu coach te lo entrega en el gym. Lo ves en «Mis pedidos».';
  await Promise.all([tiendaMisCargar(),tiendaCatalogoBajar()]);
  tiendaRender();
}
async function tiendaCancelarMio(id){
  if(TIENDA.ui.ocupado[id])return;
  if(!confirm('¿Cancelar este pedido? Tu coach ya no te lo entregará.'))return;
  TIENDA.ui.ocupado[id]=true;
  const r=await _tiendaRpc('tienda_cancelar',{p_pedido:id});
  delete TIENDA.ui.ocupado[id];
  if(!_tiendaEsDeAhora(r))return;
  if(r.error){ toast(tiendaErrorTexto(r.error.codigo),5200); await tiendaMisCargar(); tiendaRender(); return; }
  toast('Pedido cancelado',2500);
  await Promise.all([tiendaMisCargar(),tiendaCatalogoBajar()]); tiendaRender();
}

// ═══════════════ COACH · bandeja de pedidos ═══════════════
// Los pedidos se recargan como mucho cada minuto desde el Inicio, y siempre al abrir la bandeja.
async function tiendaCoachCargar(force){
  if(!force&&Date.now()-TIENDA.pedTs<60000)return;
  TIENDA.pedTs=Date.now();
  const r=await _tiendaSelectPedidos('coach_id');
  if(!_tiendaEsDeAhora(r))return;
  if(r.error){ if(r.error.codigo==='no_funcion')TIENDA.sinFunciones=true; return; }
  TIENDA.pedidos=r.data; TIENDA.listo=true; TIENDA.sinFunciones=false; TIENDA.uid=r.uid||TIENDA.uid;
}
function tiendaPorEntregar(){ return (TIENDA.pedidos||[]).filter(p=>p&&p.estado==='pendiente'); }
// La tarjeta de la TIENDA en el Inicio (v756 b): «N pedidos por entregar», lo vendido este mes y lo que te deben; toca → la Tienda
// (en Pedidos si hay algo por entregar). Sin productos ni ventas: «Arma tu catálogo». Reemplaza las tres tarjetas sueltas de antes
// (pedidos, «Te deben en suplementos» y «Mis productos»).
function tiendaRenderHome(){
  const box=_suplEl('h-tienda'); if(!box)return;
  suplInit();
  if(!SUPL.cargado)suplCargar().then(()=>tiendaRenderHome());
  if(typeof tiendaCoachCargar==='function')tiendaCoachCargar().then(()=>{ const k=tiendaPorEntregar().length; if(k!==(TIENDA.ui.nPedHome||0)){ TIENDA.ui.nPedHome=k; tiendaRenderHome(); } });
  const ag=suplAgregadoMes(SUPL.ventas,new Date());
  const hayProd=SUPL.productos.some(p=>p.activo!==false), hayVentas=SUPL.ventas.some(v=>!v.borrado);
  const n=TIENDA.sinFunciones?0:tiendaPorEntregar().length;
  const cuerpo=(!hayProd&&!hayVentas&&!n)
    ?`<div style="font-size:14px;font-weight:800;color:var(--t1)">Tienda</div><div style="font-size:12px;color:var(--t2);margin-top:2px">Arma tu catálogo</div>`
    :`<div style="font-size:14px;font-weight:800;color:var(--t1)">Tienda${n?' · '+n+' '+(n===1?'pedido':'pedidos')+' por entregar':''}</div><div class="hm-mini"><span><b>${_suplMon(ag.vendido)}</b>vendido este mes</span>${ag.debe>0?`<span><b class="deb">${_suplMon(ag.debe)}</b>te deben</span>`:''}</div>`;
  box.innerHTML=_suplFranja()+`<button type="button" class="card hm-tienda" onclick="tiendaCoachAbrir()" aria-label="Abrir la tienda"><div class="hm-ic">${aviIcon('bag',22)}</div><div style="flex:1;min-width:0">${cuerpo}</div><span class="hm-chev" aria-hidden="true">›</span></button>`;
}
// «Pedidos» es una parte de la Tienda del coach (menú ☰): el aviso del celular y la tarjeta del Inicio caen aquí.
function tiendaAbrirPedidos(){ tiendaCoachAbrir('pedidos'); }
const TIENDA_PARTE_SEC={pedidos:'p-pedidos',productos:'p-productos',ventas:'p-ventas',quien:'p-quien'};
function tiendaParteInicial(){ return tiendaPorEntregar().length?'pedidos':'productos'; }
function tiendaCoachAbrir(parte){
  const room=_suplEl('coach-stat-room');
  const ir=()=>{ gp('p-tiendac',_suplEl('sbi-tienda'),'Tienda'); tiendaCoachParte(parte||tiendaParteInicial()); };
  if(room&&room.classList.contains('on')){ history.back(); setTimeout(ir,60); } else ir();
}
function tiendaCoachParte(p){
  p=tiendaParteValida(p); TIENDA.ui.parte=p;
  Object.keys(TIENDA_PARTE_SEC).forEach(k=>{ const e=_suplEl(TIENDA_PARTE_SEC[k]); if(e)e.classList.toggle('on',k===p); });
  const seg=_suplEl('tc-seg');
  if(seg&&seg.querySelectorAll)seg.querySelectorAll('.dt-tab').forEach(b=>{ const on=b.getAttribute('data-t')===p; b.setAttribute('aria-selected',on?'true':'false'); });
  if(p==='pedidos'){ tiendaRenderPedidos(); tiendaCoachCargar(true).then(()=>{ tiendaRenderPedidos(); tiendaRenderHome(); }); }
  else if(p==='productos')suplRenderProductos();
  else if(p==='ventas')tiendaRenderVentas();
  else tiendaRenderQuien();
}
// VENTAS: lo que antes pintaba el reporte de ingresos (vendido, cobrado, costo, ganancia y quién te debe), ahora aparte de las mensualidades.
function tiendaRenderVentas(){
  const box=_suplEl('tc-ventas'); if(!box)return;
  suplInit();
  if(!SUPL.cargado)suplCargar().then(()=>tiendaRenderVentas());
  const stat=(ic,l,v,c)=>`<div class="sroom-stat" style="--sc:${c}"><div class="sroom-stat-ic">${ic}</div><div class="sroom-stat-v">${esc(String(v))}</div><div class="sroom-stat-l">${esc(l)}</div></div>`;
  const empty=(ic,txt)=>`<div class="crep-empty"><div class="crep-empty-ic">${ic}</div>${txt}</div>`;
  box.innerHTML=_suplFranja()+suplIngresosHTML(stat,empty);
}
// QUIÉN LA VE: cada asesorado, en su pestaña (Con coach · PRO · Libres), con su interruptor. Guarda `tiendaVer` EXPLÍCITO.
function tiendaQuienTab(k){ TIENDA.ui.quienTab=TIENDA_QUIEN_TABS.indexOf(k)>=0?k:'coach'; tiendaRenderQuien(); }
function tiendaRenderQuien(){
  const box=_suplEl('tc-quien'); if(!box)return;
  const tab=TIENDA_QUIEN_TABS.indexOf(TIENDA.ui.quienTab)>=0?TIENDA.ui.quienTab:'coach';
  const r=tiendaQuienResumen(DB.clients), filas=tiendaQuienLista(DB.clients,tab);
  const t=(k,l)=>`<button type="button" class="tq-tab${tab===k?' on':''}" onclick="tiendaQuienTab('${k}')">${l} · ${r.cuenta[k]}</button>`;
  let h=`<div class="tq-head">Quién ve la tienda</div><div class="tq-sub">${r.ven} de ${r.total} la ven</div><div class="tq-tabs">${t('coach','Con coach')}${t('pro','PRO')}${t('libre','Libres')}</div>`;
  h+=filas.length
    ?`<div class="card"><div class="cb" style="padding:2px 14px">${filas.map(f=>`<div class="tq-row"><div class="tq-mid"><div class="vt-nm">${esc(f.nombre)}</div><div class="tq-nota">${esc(f.plan)}${f.nota?' · '+esc(f.nota):''}</div></div><button type="button" class="vt-tg${f.ve?' on':''}" role="switch" aria-checked="${f.ve?'true':'false'}" aria-label="Ve la tienda: ${esc(f.nombre)}" onclick="tiendaToggleVer('${escJs(f.id)}')"></button></div>`).join('')}</div></div>`
    :`<div class="card"><div class="cb" style="text-align:center;font-size:13px;color:var(--t2);padding:22px 16px">No hay nadie en esta pestaña.</div></div>`;
  h+=`<div class="sroom-cmp flat"><span>Si apagas a alguien, deja de ver la tienda la próxima vez que abra la app. Lo que ya pidió te sigue llegando.</span></div>`;
  box.innerHTML=h;
}
// El interruptor (aquí y en la ficha → Compras): la prende o la apaga el COACH y queda EXPLÍCITO en su perfil (`tiendaVer`),
// con el mismo guardado que «Cortesía». La persona no puede escribirlo (lo quita el trigger de la base).
function tiendaToggleVer(id){
  const c=(DB.clients||[]).find(x=>x.id===id); if(!c)return;
  if(!setClientTiendaVer(id,!tiendaVeTienda(c)))return;
  tiendaRenderQuien();
  if(typeof tiendaRenderFichaVer==='function')tiendaRenderFichaVer(id);
  toast(c.tiendaVer?(String(c.name||'').split(' ')[0]+' ya ve la tienda'):(String(c.name||'').split(' ')[0]+' ya no ve la tienda'),2500);
}
function tiendaRenderPedidos(){
  const box=_suplEl('pd-list'); if(!box)return;
  const pend=tiendaPorEntregar().slice().sort((a,b)=>Date.parse(b.creado)-Date.parse(a.creado));   // el más nuevo arriba (como la maqueta)
  const sub=_suplEl('pd-sub'); if(sub)sub.textContent=pend.length?pend.length+' por entregar':'Nada por entregar';
  let h='';
  if(!pend.length)h+=`<div class="card"><div class="cb" style="text-align:center;font-size:13px;color:var(--t2);padding:22px 16px">No tienes pedidos por entregar.</div></div>`;
  pend.forEach(p=>{
    const total=suplMonto(p.precio_unit)*(parseInt(p.cantidad,10)||1), id=esc(p.id), oc=TIENDA.ui.ocupado[p.id]||'', dis=oc?' disabled aria-disabled="true"':'';
    h+=`<div class="pd-card"><div class="vt-nm">${esc(_tiendaNombrePersona(p))} · ${esc(tiendaResumenPedido(p))}</div><div class="vt-sub">${esc(tiendaFechaTxt(p.creado))} · ${esc(tiendaMoneda(total))}</div><div class="pd-act"><button type="button" class="btn bp bsm"${dis} onclick="tiendaEntregar('${id}')">${oc==='entregar'?'Enviando…':aviIcon('check',14)+' Entregado'}</button><button type="button" class="btn bg bsm"${dis} onclick="tiendaAbrirCuotas('${id}')">${oc==='cuotas'?'Enviando…':'Cuotas'}</button><button type="button" class="btn bd bsm"${dis} onclick="tiendaCancelarCoach('${id}')">${oc==='cancelar'?'Enviando…':'Cancelar'}</button></div></div>`;
  });
  h+=`<div class="sroom-cmp flat" style="margin:12px 0"><span>Al tocar <b>Entregado</b>: queda como venta en la ficha de la persona (con abonos si es a cuotas) y el stock baja lo que se entregó. Si cancelas, no se toca nada.</span></div>`;
  const hace7=Date.now()-7*86400000;
  const hechos=(TIENDA.pedidos||[]).filter(p=>p&&p.estado!=='pendiente'&&Date.parse(p.resuelto||p.creado)>=hace7)
    .sort((a,b)=>Date.parse(b.resuelto||b.creado)-Date.parse(a.resuelto||a.creado));
  if(hechos.length){
    h+=`<div class="tn-sec">Últimos 7 días</div>`;
    hechos.forEach(p=>{
      const e=tiendaPedidoEtiqueta(p.estado);
      const quien=p.estado==='cancelado'?(p.cancelado_por==='asesorado'?' · canceló la persona':' · la cancelaste tú'):'';
      h+=`<div class="tn-ped"><div class="tn-ped-top"><div><div class="vt-nm">${esc(_tiendaNombrePersona(p))} · ${esc(tiendaResumenPedido(p))}</div><div class="vt-sub">${esc(tiendaFechaTxt(p.resuelto||p.creado))}${esc(quien)}</div></div><span class="tn-badge ${e.tono}">${esc(e.texto)}</span></div></div>`;
    });
  }
  box.innerHTML=h;
}
// Al entregar: la venta ya está en el servidor; se suma a la copia local para que la ficha la muestre sin recargar.
function _tiendaAnotarVenta(v){
  if(!v||!v.id)return;
  suplInit();
  if(!SUPL.ventas.some(x=>x.id===v.id))SUPL.ventas.push(v);
  suplGuardarLocal();
}
async function _tiendaEntregarYa(id,cuotas,abono){
  if(TIENDA.ui.ocupado[id])return false;
  const ped=(TIENDA.pedidos||[]).find(p=>p.id===id); if(!ped)return false;
  TIENDA.ui.ocupado[id]=(cuotas===1&&abono==null)?'entregar':'cuotas'; tiendaRenderPedidos();
  const args={p_pedido:id,p_cuotas:cuotas};
  if(abono!=null)args.p_abono=abono;
  const r=await _tiendaRpc('tienda_entregar',args);
  delete TIENDA.ui.ocupado[id];
  if(!_tiendaEsDeAhora(r))return false;   // la venta ya quedó en el servidor; la pantalla es de otra cuenta: no se le avisa nada
  if(r.error){ toast(tiendaErrorTexto(r.error.codigo,'coach'),5200); await tiendaCoachCargar(true); tiendaRenderPedidos(); tiendaRenderHome(); return false; }
  const d=r.data||{};
  _tiendaAnotarVenta(d.venta);
  ped.estado='entregado'; ped.venta_id=d.venta&&d.venta.id; ped.resuelto=new Date().toISOString();
  let msg='Venta anotada en la ficha de '+_tiendaNombrePersona(ped).split(/\s+/)[0];
  if(d.pocas)msg+='. '+tiendaAvisoPocas(ped.producto_nombre,d.stock_actual);
  toast(msg,d.pocas?6500:3500);
  await tiendaStockCargar();
  tiendaRenderPedidos(); suplRepintar();
  return true;
}
// ✓ Entregado: de contado, pagado (se pagan al recibirlos).
function tiendaEntregar(id){ return _tiendaEntregarYa(id,1,null); }
function tiendaAbrirCuotas(id){
  const p=(TIENDA.pedidos||[]).find(x=>x.id===id); if(!p)return;
  TIENDA.ui.cuotas={id,n:2};
  _suplEl('cu-para').textContent=_tiendaNombrePersona(p)+' · '+tiendaResumenPedido(p)+' · '+tiendaMoneda(suplMonto(p.precio_unit)*(parseInt(p.cantidad,10)||1));
  _suplEl('cu-abono').value=''; _suplEl('cu-err').style.display='none';
  tiendaCuotasPintar(); om('m-cuotas');
}
function tiendaCuotasPon(n){ if(TIENDA.ui.cuotas){ TIENDA.ui.cuotas.n=n; tiendaCuotasPintar(); } }
function tiendaCuotasPintar(){
  const u=TIENDA.ui.cuotas; if(!u)return;
  _suplEl('cu-chips').innerHTML=[2,3,4,5,6,7,8,9,10,11,12].map(n=>`<button type="button" class="vt-chip${n===u.n?' on':''}" onclick="tiendaCuotasPon(${n})">${n}</button>`).join('');
}
async function tiendaCuotasOk(){
  const u=TIENDA.ui.cuotas; if(!u)return;
  const p=(TIENDA.pedidos||[]).find(x=>x.id===u.id); if(!p)return;
  const total=suplMonto(p.precio_unit)*(parseInt(p.cantidad,10)||1);
  const abono=suplMonto(_suplEl('cu-abono').value);
  if(abono>total){ const e=_suplEl('cu-err'); e.textContent='El abono no puede pasar del total ('+tiendaMoneda(total)+').'; e.style.display='block'; return; }
  const b=_suplEl('cu-ok'); if(b){ b.disabled=true; b.textContent='Enviando…'; }
  await _tiendaEntregarYa(u.id,u.n,abono);
  cm('m-cuotas'); if(b){ b.disabled=false; b.textContent='Entregar'; }
}
async function tiendaCancelarCoach(id){
  if(TIENDA.ui.ocupado[id])return;
  const p=(TIENDA.pedidos||[]).find(x=>x.id===id); if(!p)return;
  if(!confirm('¿Cancelar el pedido de '+_tiendaNombrePersona(p)+' ('+tiendaResumenPedido(p)+')? No se toca nada: ni la venta ni el stock.'))return;
  TIENDA.ui.ocupado[id]='cancelar'; tiendaRenderPedidos();
  const r=await _tiendaRpc('tienda_cancelar',{p_pedido:id});
  delete TIENDA.ui.ocupado[id];
  if(!_tiendaEsDeAhora(r))return;
  if(r.error){ toast(tiendaErrorTexto(r.error.codigo,'coach'),5200); await tiendaCoachCargar(true); tiendaRenderPedidos(); tiendaRenderHome(); return; }
  p.estado='cancelado'; p.cancelado_por='coach'; p.resuelto=new Date().toISOString();
  toast('Pedido cancelado',2500);
  tiendaRenderPedidos(); tiendaRenderHome(); tiendaStockCargar();
}

// ═══════════════ COACH · stock en «Mis productos» ═══════════════
async function tiendaStockCargar(){
  if(TIENDA.stockCargando)return;
  TIENDA.stockCargando=true;
  try{
    const r=await _tiendaRpc('coach_stock');
    if(r.error){ if(r.error.codigo==='no_funcion')TIENDA.sinFunciones=true; return; }
    TIENDA.stock={}; (r.data||[]).forEach(x=>{ TIENDA.stock[x.producto_id]=x; });
    TIENDA.stockCargado=true; TIENDA.listo=true; TIENDA.sinFunciones=false;
  }finally{ TIENDA.stockCargando=false; }
  if(_suplEl('p-productos')&&_suplEl('p-productos').classList.contains('on'))suplRenderProductos();
}
// Una venta nueva (a mano o desde un pedido) mueve el stock: se vuelve a leer, sin molestar si no hay señal.
function tiendaStockRefrescar(){ if(TIENDA.stockCargado)tiendaStockCargar(); }
function _tiendaStockHTML(p){
  if(!TIENDA.stockCargado)return '';
  const s=TIENDA.stock[p.id]; const e=tiendaStockEstado(s);
  if(e.nivel==='sin_stock')return '';
  const aviso=e.nivel==='agotado'?`<div class="pr-st-aviso no">Agotado: en la tienda sale «Agotado»</div>`
    :e.nivel==='pocas'?`<div class="pr-st-aviso no"><span style="display:inline-flex;vertical-align:-3px">${aviIcon('alert',14)}</span> Quedan pocas: pide más</div>`:'';
  return `<div class="pr-stock"><div class="pr-stock-top"><div style="min-width:0">${aviso}${e.apartado?`<div class="vt-sub">${e.apartado} ${e.apartado===1?'apartado':'apartados'}</div>`:''}</div><b class="pr-n ${e.nivel}">${esc(e.texto)}</b></div><div class="pbar"><div class="pfill pf-${e.nivel}" style="width:${e.pct}%"></div></div><button type="button" class="btn bg bsm" style="margin-top:9px" onclick="tiendaAbrirStock('${escJs(p.id)}')">+ Agregar unidades</button></div>`;
}
function _tiendaCifrasMes(){
  const ag=suplAgregadoMes(SUPL.ventas,new Date());
  return `<div class="pr-stats"><div class="pr-stat"><b>${_suplMon(ag.vendido)}</b><span>Vendido</span></div><div class="pr-stat"><b>${_suplMon(ag.ganancia)}</b><span>Ganancia</span></div><div class="pr-stat"><b>${ag.nVentas}</b><span>Ventas</span></div></div>`;
}
function tiendaAbrirStock(id){
  const p=SUPL.productos.find(x=>x.id===id); if(!p)return;
  const e=tiendaStockEstado(TIENDA.stock[id]);
  TIENDA.ui.stock={id,modo:'sumar'};
  _suplEl('st-mt').textContent=p.nombre;
  _suplEl('st-ahora').textContent=e.nivel==='sin_stock'?'Aún no lleva stock.':'Ahora: '+e.texto+(e.apartado?' · '+e.apartado+' apartadas':'');
  _suplEl('st-n').value=''; _suplEl('st-err').style.display='none';
  _suplEl('st-quitar').style.display=e.nivel==='sin_stock'?'none':'inline';
  tiendaStockPintar(); om('m-stock');
}
function tiendaStockModo(m){ if(TIENDA.ui.stock){ TIENDA.ui.stock.modo=m; tiendaStockPintar(); } }
function tiendaStockPintar(){
  const u=TIENDA.ui.stock; if(!u)return;
  _suplEl('st-chips').innerHTML=`<button type="button" class="vt-chip${u.modo==='sumar'?' on':''}" onclick="tiendaStockModo('sumar')">Sumar unidades</button><button type="button" class="vt-chip${u.modo==='fijar'?' on':''}" onclick="tiendaStockModo('fijar')">Contar lo que tengo</button>`;
  _suplEl('st-lbl').textContent=u.modo==='sumar'?'¿Cuántas unidades llegaron?':'¿Cuántas tienes ahora, contadas?';
}
async function tiendaStockGuardar(quitar){
  const u=TIENDA.ui.stock; if(!u)return;
  const err=_suplEl('st-err');
  const n=parseInt(String(_suplEl('st-n').value).replace(/[^\d]/g,''),10);
  if(!quitar&&(!isFinite(n)||(u.modo==='sumar'&&n<1))){ err.textContent=u.modo==='sumar'?'Escribe cuántas unidades llegaron.':'Escribe cuántas tienes.'; err.style.display='block'; return; }
  const r=await _tiendaRpc('tienda_cargar_stock',{p_producto:u.id,p_unidades:quitar?null:n,p_modo:quitar?'quitar':u.modo});
  if(r.error){ err.textContent=tiendaErrorTexto(r.error.codigo,'coach'); err.style.display='block'; return; }
  cm('m-stock');
  await tiendaStockCargar();
  toast(quitar?'Este producto ya no lleva stock':'Stock actualizado',2500);
  suplRepintar();
}
