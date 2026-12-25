// ══════════════════════ EXERCISES ══════════════════════
let exF='all';
// Estado del buscador y del pintado por tandas de la biblioteca (auditoría FASE 2). LOCAL a la
// sesión a propósito: es un filtro de vista, no un ajuste del coach — nada que sincronizar.
let exQ='', exPage=1;
const EX_PAGE=30;   // primera tanda; «Ver más» suma otra
// `activo` (v705): el músculo que de verdad se está mostrando. Antes siempre se marcaba «Todos», y al
// cambiar un ejercicio (que filtra por SU músculo) los botones decían una cosa y la lista otra.
function buildFilterBtns(containerId,handler,activo){
  const cats=['all','pecho','espalda','hombros','biceps','triceps','piernas','gluteo','core','cardio','otro'];
  const labels={all:'Todos',pecho:'Pecho',espalda:'Espalda',hombros:'Hombros',biceps:'Bíceps',triceps:'Tríceps',piernas:'Piernas',gluteo:'Glúteo',core:'Core',cardio:'Cardio',otro:'Otro'};
  const con=document.getElementById(containerId);if(!con)return;con.innerHTML='';
  cats.forEach(cat=>{
    const b=document.createElement('button');b.className='btn bg bsm';b.textContent=labels[cat];
    if(cat===(activo||'all')){b.style.background='var(--gl)';b.style.color='var(--gt)';b.style.borderColor='var(--g2)'}
    b.onclick=()=>handler(cat,b);con.appendChild(b);
  });
  // v705 · en una fila que se desliza (selector de ejercicios), el botón marcado se trae a la vista.
  // En el cuadro siguiente: la ventana todavía está oculta mientras se arma.
  const _ix=cats.indexOf(activo||'all');
  requestAnimationFrame(()=>{ const a=con.children[_ix]; if(!a||con.scrollWidth<=con.clientWidth)return;
    con.scrollLeft+=a.getBoundingClientRect().left-con.getBoundingClientRect().left-(con.clientWidth-a.offsetWidth)/2; });
}
function styleFilterBtns(containerId,activeEl){
  const con=document.getElementById(containerId);if(!con)return;
  con.querySelectorAll('.btn').forEach(b=>{b.style.background='';b.style.color='';b.style.borderColor=''});
  activeEl.style.background='var(--gl)';activeEl.style.color='var(--gt)';activeEl.style.borderColor='var(--g2)';
}
function exFilter(muscle,el){exF=muscle;exPage=1;styleFilterBtns('exf',el);renderExercises()}
// Buscador y pintado por tandas (auditoría FASE 2, 2026-07-27). La biblioteca medía 30.752 px
// —42 pantallas— con los 212 ejercicios dibujados de golpe (cada uno con su foto) y sin forma
// de buscar por nombre. Al escribir se vuelve a la primera tanda: si no, el «ver más» de la
// búsqueda anterior dejaría resultados nuevos escondidos.
function exSearch(term){ exQ=String(term||''); exPage=1; renderExercises(); }
function exMore(){ exPage++; renderExercises(); }
function renderExercises(){
  const grid=document.getElementById('ex-grid');
  const filtered=(typeof searchExercises==='function')
    ? searchExercises(DB.exercises,exQ,exF)
    : DB.exercises.filter(e=>exF==='all'||e.muscle===exF);
  const tope=EX_PAGE*exPage;
  const visibles=filtered.slice(0,tope);
  grid.innerHTML='';
  visibles.forEach(ex=>{
    const color=MC[ex.muscle]||'#6B6B6B';const div=document.createElement('div');div.className='exc';
    div.innerHTML=`<div style="display:flex;align-items:flex-start;gap:9px;margin-bottom:8px"><div style="width:36px;height:36px;border-radius:8px;background:${color}18;border:1.5px solid ${color}30;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;overflow:hidden">${exIcon(ex)}</div><div style="flex:1"><div style="font-size:13px;font-weight:700">${esc(ex.name)}</div><div style="font-size:11px;color:var(--t2)">${esc(ex.muscleLabel||ex.muscle||'')} · ${esc(ex.type||'')}</div></div><div style="display:flex;gap:4px"><button class="btn bg bsm" style="padding:0 9px;min-height:36px" title="Ver detalle" aria-label="Ver detalle del ejercicio" onclick="openExDetail('${ex.id}',true)">${typeof aviIcon==='function'?aviIcon('eye',15):'👁'}</button><button class="btn bg bsm" style="padding:0 9px;min-height:36px" title="Editar ejercicio" aria-label="Editar ejercicio" onclick="openEditEx('${ex.id}')">${typeof aviIcon==='function'?aviIcon('pencil',14):'✏️'}</button></div></div><span class="tag mc-chip" style="--mc:${color};--mct:${(typeof mcInk==='function'?mcInk(color):color)};--mcu:${(typeof mcInkUp==='function'?mcInkUp(color):color)};background:${color}15;border:1px solid ${color}30;font-size:11px">${ex.sets}×${ex.reps}</span>${ex.desc?`<div style="font-size:11px;color:var(--t3);margin-top:6px;line-height:1.4">${esc(ex.desc.slice(0,80))}${ex.desc.length>80?'…':''}</div>`:''}`;
    grid.appendChild(div);
  });
  // Estado vacío consciente de POR QUÉ está vacío: no es lo mismo un músculo sin ejercicios
  // que una búsqueda sin resultados (ahí lo accionable es borrar la búsqueda, no crear uno).
  if(!filtered.length){
    grid.innerHTML='<div class="empty" style="grid-column:1/-1"><div class="eico">'+(typeof aviIcon==='function'?aviIcon('dumbbell',34):'🏋️')+'</div>'
      +(exQ.trim()
        ? '<div class="etxt">Ningún ejercicio se llama así</div><div class="esub">Revisa cómo lo escribiste o borra la búsqueda para ver todos.</div>'
        : '<div class="etxt">Sin ejercicios aquí</div><div class="esub">Añade uno con el botón de arriba</div>')
      +'</div>';
  }
  const more=document.getElementById('ex-more');
  if(more){
    const faltan=filtered.length-visibles.length;
    more.innerHTML=faltan>0
      ? `<button class="btn bg" style="width:100%" onclick="exMore()">Ver ${faltan} más (${visibles.length} de ${filtered.length})</button>`
      : (filtered.length>EX_PAGE?`<div style="text-align:center;font-size:12px;color:var(--t3);padding:4px 0">${filtered.length} ejercicios</div>`:'');
  }
}
function openAddEx(){CUR.editExId=null;document.getElementById('m-ex-title').textContent='Nuevo ejercicio';['ex-n','ex-d','ex-i'].forEach(id=>document.getElementById(id).value='');document.getElementById('ex-s').value='3';document.getElementById('ex-r').value='12';document.getElementById('ex-m').value='pecho';document.getElementById('ex-t').value='Compuesto';['ex-hiit-work','ex-hiit-rest','ex-hold-secs'].forEach(id=>document.getElementById(id).value='');exFormSync();om('m-ex')}
function openEditEx(id){
  const ex=DB.exercises.find(e=>e.id===id);if(!ex)return;CUR.editExId=id;
  document.getElementById('m-ex-title').textContent='Editar ejercicio';
  document.getElementById('ex-n').value=ex.name;document.getElementById('ex-m').value=ex.muscle;document.getElementById('ex-t').value=ex.type;
  document.getElementById('ex-s').value=ex.sets;document.getElementById('ex-r').value=ex.reps;document.getElementById('ex-i').value=ex.icon||'';document.getElementById('ex-d').value=ex.desc||'';
  document.getElementById('ex-hiit-work').value=(ex.hiit&&ex.hiit.work)||'';document.getElementById('ex-hiit-rest').value=(ex.hiit&&ex.hiit.rest)||'';document.getElementById('ex-hold-secs').value=ex.holdSecs||'';
  exFormSync();om('m-ex');
}
function saveEx(){
  const name=document.getElementById('ex-n').value.trim();if(!name){toast('⚠️ El nombre es obligatorio');return}
  const muscle=document.getElementById('ex-m').value;
  const type=document.getElementById('ex-t').value;
  const data={name,muscle,type,sets:parseInt(document.getElementById('ex-s').value)||3,reps:parseInt(document.getElementById('ex-r').value)||12,icon:document.getElementById('ex-i').value.trim()||ME[muscle]||'💪',desc:document.getElementById('ex-d').value.trim()};
  // Config por modalidad
  data.hiit=type==='HIIT'?{work:parseInt(document.getElementById('ex-hiit-work').value)||30,rest:parseInt(document.getElementById('ex-hiit-rest').value)||15}:null;
  data.holdSecs=type==='Isométrico'?(parseInt(document.getElementById('ex-hold-secs').value)||60):null;
  let guardadoId=CUR.editExId;
  if(CUR.editExId){
    const i=DB.exercises.findIndex(e=>e.id===CUR.editExId);
    if(i!==-1){
      const ex={...DB.exercises[i],...data};
      // 🔒 Qué campos de catálogo separó el coach del código. Sin esta marca, `migrateExercises`
      // le revertía la edición en el siguiente login mientras el toast decía «actualizado».
      // Se RECALCULA en cada guardado: si lo deja igual al del código, el campo vuelve al redil.
      const ed=catalogEditedFields(ex,defaultExercises.find(d=>d.id===CUR.editExId),CATALOG_FIELDS);
      if(ed.length)ex._ed=ed; else delete ex._ed;
      DB.exercises[i]=ex;
    }
    toast(`✅ "${name}" actualizado`)}
  // El ejercicio nuevo va AL PRINCIPIO, no al final. Con la biblioteca entera pintada daba
  // igual; con el pintado por tandas, al final caía en la posición 213 y para enseñárselo al
  // coach había que abrir las 8 tandas —o sea volver a dibujar los 213 y perder la mejora el
  // resto de la sesión—. Arriba se ve solo, sin abrir nada. Y de paso es lo natural: lo último
  // que creaste, de primero.
  else{guardadoId=uid();DB.exercises.unshift({id:guardadoId,...data});toast(`✅ "${name}" añadido`)}
  sv('ax_e',DB.exercises);cm('m-ex');exReveal(guardadoId);renderHome();
}
// El ejercicio que el coach acaba de guardar TIENE que verse. Con la biblioteca entera pintada
// daba igual; desde el pintado por tandas (v405) un ejercicio nuevo cae al final del catálogo
// —posición 213 de 213— y quedaba escondido tras «Ver más» mientras el toast decía «añadido».
// Lo mismo si lo edita y deja de coincidir con la búsqueda o el filtro que tenga puestos.
// Regla: si con los filtros actuales NO se vería, se quitan (no se le miente al coach), y se
// abren tandas hasta incluirlo. Cazado en la verificación adversarial de v405, no por un usuario.
function exReveal(id){
  const _pos=()=>((typeof searchExercises==='function')?searchExercises(DB.exercises,exQ,exF):DB.exercises)
    .findIndex(e=>e&&e.id===id);
  let i=_pos();
  if(i===-1){
    exQ=''; exF='all';
    const inp=document.getElementById('ex-search'); if(inp)inp.value='';
    const todos=document.querySelector('#exf button'); if(todos&&typeof styleFilterBtns==='function')styleFilterBtns('exf',todos);
    i=_pos();
  }
  if(i>=0)exPage=Math.max(1,Math.ceil((i+1)/EX_PAGE));
  renderExercises();
  // Y se lleva a la vista: verlo es la confirmación de verdad, no el toast.
  if(i>=0)setTimeout(()=>{const c=document.querySelectorAll('#ex-grid .exc')[i];
    if(c&&c.scrollIntoView)c.scrollIntoView({behavior:'smooth',block:'center'});},80);
}

// ══════════════════════ CLIENT VIEW ══════════════════════
function initClientView(client){
  const h=new Date().getHours();
  // El saludo del asesorado vive en la CABECERA de «Hoy» (`renderTodayHead`, v503), que lo
  // pinta siempre —con heroe o sin el—. Repetirlo aqui lo mostraba DOS veces en «Hoy» y
  // apretaba una barra que ya iba justa; en las otras pestanas no hace falta, cada una
  // trae su propio encabezado.
  document.querySelectorAll('.cntab').forEach(t=>t.classList.remove('on'));document.querySelector('.cntab').classList.add('on');
  document.querySelectorAll('.cnp').forEach(p=>p.classList.remove('on'));document.getElementById('cn-today').classList.add('on');
  navReset('cn-today'); // botón atrás: inicio = Hoy, sin pasos previos
  if(!DB.prs)DB.prs=ld('ax_pr',{});if(!DB.bodyweight)DB.bodyweight=ld('ax_bw',{});
  // 🍃 Descarga PROGRAMADA que ya le tocaba (v532). Va aquí, ANTES de pintar «Hoy», porque si no
  // vería su entreno completo el primer día de su propia descarga. La app es offline-first y no
  // hay cron: la aplica la primera de las dos apps que se abra —esta o la del coach— y por eso
  // `applyDueDeload` es idempotente (no hace nada si ya hay una activa). Se cuenta desde la fecha
  // PROGRAMADA, así que abrir tarde no le alarga la descarga.
  try{
    if(typeof applyDueDeload==='function'){
      const _dl=applyDueDeload(client,Date.now());
      if(_dl){ client.routines=_dl.routines; client.deload=_dl.deload; delete client.deloadPlan; sv('ax_c',DB.clients); }
    }
  }catch(e){ if(typeof warn==='function')warn('AVI: descarga programada (asesorado):',e&&e.message); }
  // 📟 EL LATIDO DE VERSIÓN (v541). Hasta ahora la app solo registraba qué versión corre un
  // teléfono CUANDO FALLA (`app_errors.build`), así que después de desplegar un arreglo no había
  // forma de saber si le llegó a alguien — la pregunta que quedó abierta con el reporte de Karen.
  // Va aquí, en la misma puerta que la descarga programada y la cura de nivel: es lo que corre
  // cuando un asesorado abre su app. La decisión de escribir o no vive en `deviceStamp` (pura);
  // esto solo le pasa el número REAL con el que el navegador pidió los scripts.
  try{
    if(typeof deviceStamp==='function' && typeof appBuildFrom==='function'){
      const _urls=[].slice.call(document.querySelectorAll('script[src],link[href]'))
        .map(function(n){return n.getAttribute('src')||n.getAttribute('href');});
      // v575 · Y el permiso de AVISOS, que es la otra mitad de la pregunta del coach: no basta
      // saber que abrió la app, hace falta saber si puede recibir un recordatorio. Se lee del
      // navegador aquí porque es el único sitio que lo conoce; `deviceStamp` decide si escribe.
      const _perm=(typeof Notification==='undefined'||!('PushManager' in window))
        ? 'sin-soporte' : String(Notification.permission||'default');
      // v782 · Y si la abrió INSTALADA o en una pestaña del navegador: es lo único que dice si
      // la gente instala la app (v781 quitó la píldora que lo pedía siempre). Mismas dos pruebas
      // que usa `initPWA`: la de los navegadores y la propia de iPhone (`navigator.standalone`).
      let _inst='navegador';
      try{ if((window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true) _inst='app'; }catch(_e){}
      const _st=deviceStamp(client.dev, appBuildFrom(_urls), navigator.userAgent, Date.now(), _perm, _inst);
      if(_st){ client.dev=_st; sv('ax_c',DB.clients); }
    }
  }catch(e){ if(typeof warn==='function')warn('AVI: latido de versión:',e&&e.message); }
  // 🎚️ Cura de nivel (v536): los planes ya escritos se quedan con el nivel que tenía el catálogo
  // el día que se generaron, así que una re-etiquetación (como la de `e92` en v513) deja
  // ejercicios avanzados en el plan de un principiante. Va en las DOS puertas porque el asesorado
  // escribe su PROPIA fila: curarlo solo del lado del coach lo deja para que el teléfono lo vuelva
  // a pisar (lección de v518). `healRoutineLevel` es determinista → las dos eligen igual.
  try{
    if(typeof healRoutineLevel==='function'){
      const _hl=healRoutineLevel(client, DB.exercises||[]);
      if(_hl&&_hl.tocado){
        client.routines=_hl.routines;
        client.levelHealed={at:new Date().toISOString(), cambios:_hl.cambios.filter(x=>x.a)};
        sv('ax_c',DB.clients);
      }
    }
  }catch(e){ if(typeof warn==='function')warn('AVI: cura de nivel (asesorado):',e&&e.message); }
  // Fase 2 (perf móvil): en el login solo pintamos lo VISIBLE ("Hoy") + el badge de mensajes.
  // Perfil, Historial, Rutinas y Mensajes se pintan en cnTab al abrir su pestaña (lazy),
  // sacando 4 renders pesados (gráficas SVG, listas largas) de la ruta crítica de arranque.
  // v791: si hoy eligió otra rutina y el celular cerró la app, se abre en ESA (`todayPickRestore`).
  renderClientToday(client,(typeof todayPickRestore==='function'&&todayPickRestore(client))||undefined);updateMsgBadge(client.id);
  // (Eliminada la pantalla vieja "Cuéntanos de ti"/#profile-ob 2026-06-09: el wizard premium
  // de 7 pasos ya captura el perfil; si faltaran datos se genera con defaults y el usuario
  // puede regenerar desde Rutinas. Una sola onboarding = el wizard.)
  // Deep-link desde los app shortcuts de Android (manifest "shortcuts" → ?go=…).
  const _goId={hoy:'cn-today',rutinas:'cn-routines',mensajes:'cn-messages',progreso:'cn-history',perfil:'cn-profile'}[new URLSearchParams(location.search).get('go')];
  // v827 · Qué sale encima de «Hoy» lo decide `entradaQueSale` (avi-core). Quien se registró sola va de «Ver mi plan»
  // directo a «Hoy» (tanda 4, dibujo aprobado el 20-dic): ni el asistente de peso, medidas y foto ni las 3 láminas. Lo de
  // las láminas lo dice la pista del primer ejercicio y el peso y la foto se piden al cerrar su primer entreno. A quien
  // crea el coach, lo de siempre: primero el asistente, después las láminas; luego el aviso de agrandar la letra (una
  // vez) o el saludo, que no salen si entró directo a una pestaña por un acceso directo.
  const _sale=entradaQueSale({libre:!!client.selfReg, datosPendientes:shouldShowDataOnboarding(client.id),
    introPendiente:shouldShowOnboarding(client.id), irA:_goId||null,
    textoPendiente:typeof shouldShowFsIntro==='function'&&shouldShowFsIntro()});
  if(_sale==='primera') obMarcarVista(client.id);
  else if(_sale==='datos') setTimeout(()=>showDataOnboarding(client.id), 400);
  else if(_sale==='intro') setTimeout(()=>showOnboarding(client.id), 400);
  else if(_sale==='texto') setTimeout(()=>showFsIntro(), 650);
  else if(_sale==='saludo') setTimeout(()=>showClientWelcome(client), 350);
  if(_goId){
    const _tab=_cnTabEl(_goId);
    if(_tab)setTimeout(()=>{ cnTab(_goId,_tab); if(_goId==='cn-messages')markMsgsRead(); },450);
  }
}

// Momento de bienvenida personalizado al entrar — saluda por su nombre y
// conecta con el coach y con el día de hoy. Nuestra alma, no la de Nike.
// v820 · Solo la PRIMERA vez que abre la app en el día (por persona, en este celular), 3 s, y nunca con un
// entreno de hoy empezado o terminado: volver a la app a mitad del entreno no puede taparle la serie.
const SALUDO_DIA_KEY='ax_cw_dia_';
function _entrenoDeHoyEmpezado(client){
  const hoy=new Date().toDateString();
  try{
    return ((client&&client.routines)||[]).some(r=>r&&localStorage.getItem('session_date_'+r.id)===hoy&&_todayHasProgress(r));
  }catch(e){ return false; }
}
function showClientWelcome(client){
  const el=document.getElementById('cwelcome'); if(!el||!client) return;
  const _dia=habitDayKey(), _k=SALUDO_DIA_KEY+client.id;
  let _ultimo=null; try{ _ultimo=localStorage.getItem(_k); }catch(e){}
  if(!saludoToca({hoy:_dia,ultimo:_ultimo,entrenoEmpezado:_entrenoDeHoyEmpezado(client)})) return;
  try{ localStorage.setItem(_k,_dia); }catch(e){}
  const first=esc((client.name||'').split(' ')[0]||'crack');
  const h=new Date().getHours();
  const hi=h<13?'¡Buenos días':(h<20?'¡Buenas tardes':'¡Buenas noches');
  document.getElementById('cw-hi').innerHTML=`${hi}, <b>${first}</b>!`;
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const today=days[new Date().getDay()];
  const rt=(client.routines||[]).find(r=>r.day===today);
  let line;
  if(rt && rt.day!=='Libre'){
    line=`Hoy te toca <b>${esc(rt.name||'entrenar')}</b>. Tu coach la preparó para ti.`;
  } else if((client.routines||[]).length){
    line='Hoy es tu día de descanso. Recupera fuerzas y vuelve con todo 💪';
  } else {
    line='Tu coach está armando tu plan. En nada lo tienes listo 💪';
  }
  document.getElementById('cw-line').innerHTML=line;
  el.classList.add('on');
  clearTimeout(window._cwTimer);
  window._cwTimer=setTimeout(hideClientWelcome, SALUDO_MS);
}
function hideClientWelcome(){
  const el=document.getElementById('cwelcome'); if(el)el.classList.remove('on');
  clearTimeout(window._cwTimer);
}

// v710 · la pestaña se busca por su atributo, nunca por su posición: el orden de la barra cambió (Progreso
// antes que Mensajes) y Comunidad salió de ella. Mientras se está en Comunidad, la barra marca «Progreso»,
// que es por donde se entra.
const CN_TAB_HOST={'cn-community':'cn-history'};
function _cnTabEl(id){ return document.querySelector('.cntab[data-cn="'+(CN_TAB_HOST[id]||id)+'"]'); }
function cnOpenCommunity(){
  cnTab('cn-community',_cnTabEl('cn-community'));
}
function cnTab(id,el,_silent){
  const _antes=document.querySelector('#s-client .cnp.on');
  document.querySelectorAll('.cnp').forEach(p=>p.classList.remove('on'));document.querySelectorAll('.cntab').forEach(t=>t.classList.remove('on'));
  document.getElementById(id).classList.add('on');
  // v710 (QA Lucas) · todas las pantallas comparten UN scroller (.cnbody): sin esto, quien bajaba hasta el final
  // del Resumen (donde ahora está Comunidad) y tocaba «Perfil» aterrizaba a media pantalla. Solo al CAMBIAR de
  // pantalla: repintar la misma (el guiado, un ?go=) no la mueve.
  if(!_antes||_antes.id!==id){ const _sc=document.getElementById(id).closest('.cnbody'); if(_sc) _sc.scrollTop=0; }
  // v710 · la pestaña marcada sale de la pantalla abierta (regla de v635), no del botón que llamó: quien
  // la pasaba por posición marcaba otra en cuanto la barra cambió de orden.
  const _tabOn=_cnTabEl(id)||el; if(_tabOn)_tabOn.classList.add('on');
  // Botón atrás: registrar el salto de pestaña (solo navegación REAL hacia adelante).
  // _silent (lo usa el "undo" del stack) solo sincroniza la pestaña actual sin registrar.
  if(_silent){ AVINAV.curTab=id; }
  else if(id!==AVINAV.curTab){
    const prev=AVINAV.curTab;
    if(prev){ const pel=_cnTabEl(prev); navRecord(function(){ cnTab(prev,pel,true); }); }
    AVINAV.curTab=id;
  }
  if(typeof _gmPosRestMini==='function') _gmPosRestMini();   // v811: el aviso del descanso no tapa la caja de «Mensajes»
  // Re-render sections that depend on visible width or live data
  if(id==='cn-today'&&CUR.clientId){
    const c=DB.clients.find(x=>x.id===CUR.clientId);
    const _days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
    const _tod=_days[new Date().getDay()];
    if(cnTodayGuard(CUR,_tod,!!c)){renderClientToday(c);}
  }
  if(id==='cn-profile'&&CUR.clientId){
    const c=DB.clients.find(x=>x.id===CUR.clientId);
    if(c){renderClientProfile(c);}
    setTheme(ld('ax_theme','dark'));
    _syncFsBtns(ld('ax_textsize','normal'));
  }
  if(id==='cn-history'&&CUR.clientId){
    renderClientHistory(CUR.clientId);
  }
  if(id==='cn-routines'&&CUR.clientId){
    const c=DB.clients.find(x=>x.id===CUR.clientId);
    if(c)renderClientAllRoutines(c);
  }
  if(id==='cn-messages'&&CUR.clientId){
    renderClientMsgs(CUR.clientId);
  }
  if(id==='cn-community'&&typeof renderCommunity==='function'){
    renderCommunity();
  }
}

// PROFILE

// ══════════ BODY WEIGHT ══════════
function logBodyWeight(){
  const val=parseFloat(document.getElementById('bw-kg').value);
  if(!val||val<20||val>300){toast('⚠️ Ingresa un peso válido (20–300 kg)');return;}
  const clientId=CUR.clientId;if(!clientId)return;
  if(!DB.bodyweight[clientId])DB.bodyweight[clientId]=[];
  const today=new Date().toISOString().split('T')[0];
  // v614: reemplazar-o-añadir, ordenar y topar vive en `bwUpsert` (avi-core), que es el MISMO
  // motor que usa el asistente del Día 1. Antes había dos copias y ya habían divergido.
  DB.bodyweight[clientId]=bwUpsert(DB.bodyweight[clientId],today,val,new Date().toISOString());
  sv('ax_bw',DB.bodyweight);
  document.getElementById('bw-kg').value='';
  renderBodyWeightSection(clientId);
  toast('⚖️ Peso registrado');
}

function renderBodyWeightSection(clientId){
  if(!DB.bodyweight)DB.bodyweight=ld('ax_bw',{});
  // v614: SOLO las vivas. Con lápidas dentro, la gráfica dibujaba un punto sin `kg` y el
  // resumen decía «Inicio: undefined kg». `bwLive` las devuelve nueva→vieja; aquí se pinta
  // vieja→nueva, así que se invierte.
  const entries=bwLive(DB.bodyweight[clientId]||[]).slice().reverse();
  const listEl=document.getElementById('bw-list');
  const chartWrap=document.getElementById('bw-chart-wrap');
  const summEl=document.getElementById('bw-summary');
  if(!listEl)return;

  if(!entries.length){
    listEl.innerHTML='<div style="color:var(--t3);font-size:13px;text-align:center;padding:10px 6px;line-height:1.6">Aún no has anotado tu peso. Anótalo de vez en cuando (no todos los días) y verás cómo cambia con el tiempo ⚖️</div>';
    if(chartWrap)chartWrap.style.display='none';
    return;
  }

  // Chart
  if(chartWrap&&entries.length>=2){
    chartWrap.style.display='block';
    const W=Math.max(chartWrap.offsetWidth||window.innerWidth-64||280,200);const H=75;
    const vals=entries.map(e=>e.kg);
    const maxV=Math.max(...vals);const minV=Math.min(...vals);
    const pad=8;const cW=W-pad*2;const cH=H-16;
    const pts=entries.map((e,i)=>({
      x:pad+i*(cW/(entries.length-1||1)),
      y:8+cH-((e.kg-minV)/(maxV-minV||1))*cH,
      e
    }));
    const pathD=pts.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaD=`${pathD} L${pts[pts.length-1].x.toFixed(1)},${H} L${pts[0].x.toFixed(1)},${H} Z`;
    const trend=entries[entries.length-1].kg-entries[0].kg;
    // Tokens de gráfica (C6) — var() solo en style=, nunca en atributos SVG (gotcha en styles.css)
    // 🔴 v668 · SIN COLOR POR DIRECCIÓN (la regla de Valery para la grasa, v607, en el peso). Verde
    //    al bajar y naranja al subir le dice «bajar es bueno» a quien busca GANAR músculo, para quien
    //    subir es el plan funcionando. La flecha y la cifra dicen hacia dónde; el color no juzga.
    //    El rendimiento (kilos levantados) SÍ se colorea al subir: ahí subir es bueno para todos.
    const trendColor='var(--t1)';
    const lineColor='var(--chart-g)';
    document.getElementById('bw-chart').innerHTML=`<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="bwg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style="stop-color:${lineColor}" stop-opacity="0.15"/><stop offset="100%" style="stop-color:${lineColor}" stop-opacity="0"/></linearGradient></defs>
      <path d="${areaD}" fill="url(#bwg)"/>
      <path d="${pathD}" fill="none" style="stroke:${lineColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      ${pts.map(p=>`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" style="fill:${lineColor}"/>`).join('')}
    </svg>`;
    if(summEl){
      const arrow=trend<0?'↓':trend>0?'↑':'→';
      summEl.innerHTML=`Inicio: <strong>${entries[0].kg} kg</strong> · Actual: <strong>${entries[entries.length-1].kg} kg</strong> · <span style="color:${trendColor};font-weight:700">${arrow} ${Math.abs(trend).toFixed(1)} kg</span>`;
    }
  }

  // List (recent first)
  const recents=[...entries].reverse().slice(0,8);
  const first=entries[0].kg;
  listEl.innerHTML=recents.map((e,i)=>{
    const delta=e.kg-first;
    const isToday=e.date===new Date().toISOString().split('T')[0];
    // v668: la píldora es neutra (su estilo vive en `.wlog-delta`); ver la regla de arriba.
    const deltaStr=i===recents.length-1?'':(delta===0?'':`<span class="wlog-delta">${delta>0?'+':''}${delta.toFixed(1)}</span>`);
    return `<div class="wlog-row">
      <div class="wlog-date">${isToday?'<strong>Hoy</strong>':new Date(e.date+'T12:00').toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'})}</div>
      <div class="wlog-kg">${e.kg} kg</div>
      ${deltaStr}
      <button class="hit40" onclick="deleteBodyWeight('${escJs(bwEntryId(e))}')" style="border:none;background:none;cursor:pointer;color:var(--t3);font-size:14px;padding:0;line-height:1" aria-label="Eliminar registro de peso">✕</button>
    </div>`;
  }).join('');
}

// 🔴 ESTO NO BORRABA: era un `filter` sobre una colección que la fila fusiona por UNIÓN, así
//    que la toma volvía en la primera fusión tras entrenar sin conexión. Tercera víctima de la
//    clase (medidas v566, fotos v568) y se cierra DELEGANDO en la misma capa, no copiándola.
function deleteBodyWeight(id){
  const clientId=CUR.clientId;if(!clientId)return;
  const lista=bwDelete((DB.bodyweight||{})[clientId]||[],id,new Date().toISOString());
  if(!lista){toast('Ese registro ya no está');return;}
  if(!DB.bodyweight)DB.bodyweight={};
  DB.bodyweight[clientId]=lista;
  sv('ax_bw',DB.bodyweight);
  renderBodyWeightSection(clientId);
}

// ══════════ PERSONAL RECORDS ══════════
function checkAndUpdatePRs(routine){
  const clientId=CUR.clientId;if(!clientId)return[];
  if(!DB.prs[clientId])DB.prs[clientId]={};
  const newPRs=[];
  (routine.exercises||[]).forEach((ex,ei)=>{
    const sets=parseInt(ex.sets)||3;
    const track=exTrack(ex);
    // El récord se mide según la modalidad: kg (peso), reps (corporal),
    // segundos (isométrico), minutos totales (cardio), rondas (HIIT).
    // Construye las series HECHAS (lee del DOM/estado) y deja el cálculo a avi-core.
    const doneSets=[];
    for(let si=0;si<sets;si++){
      if(!isDone(routine.id,ei,si))continue;
      doneSets.push({
        kg:getLog(routine.id,ei,si,'kg'),
        reps:parseInt(getLog(routine.id,ei,si,'reps'))||parseInt(ex.reps)||0,
        secs:getLog(routine.id,ei,si,'secs'),
        min:getLog(routine.id,ei,si,'min'),
      });
    }
    const pr=prFromSets(doneSets,track);
    if(!pr)return;
    const {val,reps,unit}=pr;
    const key=ex.id||ex.name;
    const prev=DB.prs[clientId][key];
    const prevVal=prev?(prev.val!=null?prev.val:prev.kg):null;
    if(isBetterPR(val,reps,unit,prev)){
      // v784 · si el ejercicio cambió de unidad (escaladores: de reps a segundos), es su PRIMER récord en la unidad nueva:
      // no se celebra contra «antes 40» de otra unidad.
      const _otraUnidad=!!(prev&&prev.unit&&prev.unit!==unit);
      const isNew=!prev||_otraUnidad;
      DB.prs[clientId][key]={val,unit,reps,kg:unit==='kg'?val:0,date:new Date().toISOString(),name:ex.name,icon:ex.icon||'💪',muscle:ex.muscle};
      // `id` (v611): la celebración y la tarjeta compartible necesitan saber cómo se llama la
      // segunda cifra de ESE ejercicio (pasos en el granjero), y el récord guardado no trae id.
      newPRs.push({id:ex.id,name:ex.name,val,unit,reps,icon:ex.icon||'💪',isNew,prev:_otraUnidad?null:prevVal});
    }
  });
  if(newPRs.length){sv('ax_pr',DB.prs);}
  return newPRs;
}


// Récords personales: si hay pocos (≤3) se muestran todos; si son muchos, se
// colapsan (asoman 2) para que el perfil no quede larguísimo. _prsOpen guarda el
// estado dentro de la sesión.
let _prsOpen=false;
function togglePRs(){_prsOpen=!_prsOpen;renderPRsInProfile(CUR.clientId);}
// `exId` (v611) = la CLAVE con la que está guardado el récord (`ex.id||ex.name`): es lo único que
// dice si esa segunda cifra son repeticiones o pasos. El récord guardado no lleva el id dentro.
function _prRowHtml(pr,clientId,exId){
  // 1RM estimado (Epley) solo para récords de peso con >1 rep — si es 1 rep el récord YA
  // es el 1RM, y reps fuera de rango devuelven null (no se muestra). Es una estimación.
  const isKg=(pr.unit||'kg')==='kg';
  // v681: el récord está en DISCOS (así se anota); el 1RM es del peso REAL, con la barra.
  const _bar=isKg?(_barForRecord(clientId,exId||pr.id,pr.name,pr.date)||0):0;   // v694: la barra confirmada ese día
  const e1=isKg&&pr.reps>1?estimate1RM((parseFloat(pr.val!=null?pr.val:pr.kg)||0)+_bar,pr.reps):null;
  const tap=clientId?` pr-row-door" onclick="openRecordRoom('${escJs(String(clientId))}','${escJs(pr.name)}')` :'';
  return `<div class="pr-row${tap}">
    <div class="pr-ex-icon" style="background:${MC[pr.muscle]||'#ccc'}20">${muscleIcon(pr.muscle,20)}</div>
    <div style="flex:1;min-width:0">
      <div class="pr-ex-name">${esc(pr.name)}</div>
      <div class="pr-ex-date">${new Date(pr.date).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'})}</div>
    </div>
    <div style="text-align:right">
      <div class="pr-ex-val">${fmtMetric(pr.val!=null?pr.val:pr.kg,pr.unit||'kg')}</div>
      <div style="font-size:10px;color:var(--t2)">${isKg?`${pr.reps} ${esc(typeof repsUnitOf==='function'?repsUnitOf(exId||pr.id||''):'reps')}`:'récord'}</div>
      ${e1?`<div style="font-size:9.5px;color:var(--t3);margin-top:1px">≈ ${Math.round(e1)} kg · 1RM est.${_bar>0?' con barra':''}</div>`:''}
    </div>
  </div>`;}
// v694 · la barra de UN RÉCORD: la que la persona CONFIRMÓ el día que lo hizo (`recordBarKg`), o nada.
// Antes (v681) era la barra más reciente —o la del catálogo sin que nadie la tocara— para TODOS los
// récords: a un principiante con 10 kg le mostraba un 1RM «con barra» 2,6-3,2 veces lo anotado (R17 A2).
// El id solo se pasa si es de catálogo; si no, decide el nombre (puente de identidad).
function _barForRecord(clientId,exId,exName,fecha){
  if(typeof recordBarKg!=='function') return null;
  const hist=(DB.history&&DB.history[clientId])||[];
  const id=(exId&&/^e\d+$/.test(String(exId)))?String(exId):undefined;
  return recordBarKg(hist,{id,name:exName||''},fecha);
}
function renderPRsInProfile(clientId){
  if(!DB.prs)DB.prs=ld('ax_pr',{});
  const con=document.getElementById('cn-pr-list');if(!con)return;
  if(premiumLocked(DB.clients.find(x=>x.id===clientId))){con.innerHTML=premiumLockHTML('Tus récords (PRs)','Lleva el registro de tus marcas personales por ejercicio.');return;}
  const prs=DB.prs[clientId]||{};
  // v611: se recorre por ENTRADAS, no por valores — la clave es el id del ejercicio y es lo único
  // que dice si la segunda cifra son reps o pasos (el récord guardado no lo trae dentro).
  const list=Object.entries(prs).filter(([,p])=>p&&typeof p==='object')
    .sort((a,b)=>new Date(b[1].date)-new Date(a[1].date));
  if(!list.length){
    con.innerHTML='<div style="color:var(--t3);font-size:13px;text-align:center;padding:12px 0">Completa sesiones para ver tus récords 💪</div>';
    return;
  }
  const COLLAPSE_AT=3, PEEK=2;
  if(list.length>COLLAPSE_AT && !_prsOpen){
    con.innerHTML=list.slice(0,PEEK).map(([k,p])=>_prRowHtml(p,clientId,k)).join('')+
      `<button class="collapse-more" onclick="togglePRs()">Ver mis ${list.length} récords ▾</button>`;
  } else {
    con.innerHTML=list.map(([k,p])=>_prRowHtml(p,clientId,k)).join('')+
      (list.length>COLLAPSE_AT?`<button class="collapse-more" onclick="togglePRs()">Ver menos ▴</button>`:'');
  }
}

// F3 (v307): chips de estadísticas de las habitaciones — el emoji pasa al SVG de marca
// equivalente (hereda --sc del chip). Emojis sin ícono propio se quedan como están.
const _SROOM_IC={'📅':'calendar','🏆':'trophy','🔁':'repeat','📊':'chart','💪':'dumbbell','🏋️':'barbell','🔥':'flame','💧':'droplet','🍽️':'utensils','🥧':'pie','📈':'trend','📉':'trenddown','➖':'flat','⬆️':'arrowup','⚡':'bolt','⏱':'timer','✅':'check','📋':'clipboard'};
function _sroomIc(e){const n=_SROOM_IC[e];return (n&&typeof aviIcon==='function')?aviIcon(n,18):e;}

function renderClientProfile(client){
  // 🔴 v403 metió aquí `if(!_dia1)` reusando una `const` que vive DENTRO de renderClientToday:
  // desde ese deploy, abrir «Perfil» lanzaba ReferenceError en la PRIMERA línea y la pantalla
  // entera dejaba de pintarse. Cada función calcula su propio estado del día 1 — jamás se
  // comparte una local por nombre entre funciones (fix 2026-07-27).
  const _dia1 = (typeof firstSessionMode==='function')
    && firstSessionMode((typeof DB!=='undefined'&&DB.history&&DB.history[client.id])||[]);
  if(!_dia1) renderCoachUpsell(client);
  renderGoogleLink();
  // Current weight from bodyweight log (most recent entry)
  // v614: vivas. Leía el índice 0 a pelo y con una lápida ahí el perfil decía «undefined kg».
  const bwEntries=bwLive(DB.bodyweight[client.id]||[]);
  const currentKg=bwEntries.length?bwEntries[0].kg:client.weight;
  const _pfi=(nm,fb)=>typeof aviIcon==='function'?aviIcon(nm,12):fb;
  // v652 · la foto se pide aparte (enlace firmado): el `<img>` nace sin `src` y se llena al llegar.
  const _tieneAv=(typeof clientHasAvatar==='function')?clientHasAvatar(client):!!client.avatar;
  const avInner=_tieneAv?`<img class="profav-img" alt="">`:ini(client.name);
  const _pc=document.getElementById('cn-prof-card');
  _pc.style.backgroundImage=`url('${aviProfilePhoto(client.sex)}')`;
  _pc.innerHTML=`<div class="profav tap" onclick="openAvatarPicker()" title="${_tieneAv?'Cambiar foto':'Agregar foto'}">${avInner}<div class="profav-cam">${typeof aviIcon==='function'?aviIcon('camera',12):'📷'}</div></div><div><div class="profname">${esc(client.name)}</div><div class="profmeta">${esc(client.email)}</div><div class="profpills">${client.goal?`<span class="profpill">${_pfi('target','🎯')} ${esc(client.goal)}</span>`:''}${client.level?`<span class="profpill">${_pfi('chart','📊')} ${esc(client.level)}</span>`:''}<span class="profpill">${_pfi('calendar','📅')} ${esc(String(client.days||3))} días/sem</span>${currentKg?`<span class="profpill">${_pfi('scale','⚖️')} ${currentKg} kg</span>`:''}</div><div class="profnote">Tu foto puede salir en las imágenes que compartes al terminar un entreno o un logro.</div>${_tieneAv?`<div class="profrm" onclick="removeAvatar()">✕ Quitar foto</div>`:''}</div></div>`;
  if(_tieneAv&&typeof avatarUrlFor==='function'){
    const _im=_pc.querySelector('.profav-img');
    avatarUrlFor(client).then(u=>{ if(!_im||!_im.isConnected)return; if(u)_im.src=u; else _im.replaceWith(document.createTextNode(ini(client.name))); });
  }
  const rows=[[`${_pfi('target','🎯')} Objetivo`,client.goal],[`${_pfi('chart','📊')} Nivel`,client.level],[`${_pfi('calendar','📅')} Días de entreno`,`${client.days} días por semana`],currentKg?[`${_pfi('scale','⚖️')} Peso actual`,`${currentKg} kg`]:null,client.notes?[`${_pfi('pencil','📝')} Nota del coach`,client.notes]:null].filter(Boolean);
  document.getElementById('cn-prof-data').innerHTML=rows.map(([l,v])=>`<div style="display:flex;justify-content:space-between;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--br)"><span style="font-size:13px;color:var(--t2)">${l}</span><span style="font-size:13px;font-weight:600;text-align:right;max-width:60%">${esc(String(v||''))}</span></div>`).join('');
  renderPaymentCard(client);
  renderReferidoPerfil(client); // v700: «Recomienda AVI» con premio, junto a lo de su plan
  renderGamification(client);
  renderBodyWeightSection(client.id);
  renderPRsInProfile(client.id);
  renderClientExProgress(client.id);
  renderMedidasClient(client.id);
  renderNutritionClient(client.id);
  renderPhotosClient(client.id);
  renderAccountActions(client);
  renderLimitReviewAsk(client);
  renderProfileRows(client);   // v708 · va al final: cuenta lo que los renderizadores de arriba ya cargaron
}

// ── v728 · VIGENCIA DE LAS CONDICIONES (Laura Q5): «¿Sigue igual?» ──────────────────────────────────
// A quien se registró sola, UNA fila en su Perfil, una vez por plazo: ni modal ni push (el PO cortó dos veces
// los recordatorios a quien no contesta). Ella no puede editar su nota en la app y el plan libre no tiene
// chat, así que «Cambió» le avisa al coach por su hilo (el canal del reporte de dolor). Ninguna de las dos
// respuestas quita ni devuelve ejercicios: eso solo lo hace la nota.
function renderLimitReviewAsk(client){
  const el=document.getElementById('cn-limrev'); if(!el)return;
  const propio=(typeof COACH_SELF!=='undefined'&&COACH_SELF);
  const r=(!propio&&client&&typeof limitReviewAsk==='function')?limitReviewAsk(client,Date.now()):null;
  if(!r){ el.innerHTML=''; return; }
  const ic=typeof aviIcon==='function'?aviIcon('calendar',16):'🗓️';
  el.innerHTML=`<div class="card lim-ask"><div class="cb"><div class="lim-ask-t"><span class="lim-ask-ic" aria-hidden="true">${ic}</span>`+
    `<span>${esc(limitReviewAskText(r))}</span></div>`+
    `<div class="lim-acc"><button type="button" class="btn bsm bp" onclick="limitAskAnswer('igual')">Sigue igual</button>`+
    `<button type="button" class="btn bsm bg" onclick="limitAskAnswer('cambio')">Cambió</button></div></div></div>`;
}
function limitAskAnswer(resp){
  const c=(DB.clients||[]).find(x=>x&&x.id===CUR.clientId); if(!c)return;
  const r=(typeof limitReviewAsk==='function')?limitReviewAsk(c,Date.now()):null; if(!r)return;
  const at=new Date().toISOString();
  c.limitAsk={at,r:resp==='cambio'?'cambio':'igual'};
  svNow('ax_c',DB.clients);
  if(c.limitAsk.r==='cambio'){
    const txt=limitReviewChangedMsg(c.name,r);
    try{
      if(!DB.msgs[c.id])DB.msgs[c.id]=[];
      DB.msgs[c.id].push({from:'client',text:txt,date:at});
      svNow('ax_m',DB.msgs);
      if(typeof pushToClient==='function') pushToClient('_coach','🔄 '+((c.name||'Tu asesorado').split(' ')[0])+' dice que su condición cambió',
        txt.length>80?txt.slice(0,77)+'…':txt,{type:'message',chatId:c.id,tag:'avi-chat-coach'});
    }catch(_e){}
    toast('Le avisamos a tu coach. Mientras tanto, tu plan sigue cuidando lo que escribiste.');
  } else toast('Gracias por contarnos. Tu plan sigue igual.');
  renderLimitReviewAsk(c);
}

// (F5a 2026-07-06: el interruptor guiada/clásica y el flag ax_ui_guided se RETIRARON —
// el guiado es la única vista de "Hoy". Decisión de Camilo, validada en su celular.)

// Tarjeta "Cuenta" → eliminar cuenta (derecho de supresión / requisito Play Store).
// El borrado real lo hace la Edge Function delete-account (service role): borra
// user_data + push_subscriptions + auth.users (irreversible). Solo se muestra a
// asesorados reales en modo auth. El coach (incl. su propio entrenamiento COACH_SELF)
// NO la ve: su cuenta arrastraría las filas de todos sus asesorados — la Edge Function
// también la protege por COACH_UID.
function renderAccountActions(client){
  const el=document.getElementById('cn-danger-card'); if(!el)return;
  if(!AUTH_MODE||COACH_SELF||AUTH_ROLE==='coach'){ el.innerHTML=''; return; }
  el.innerHTML=`<div class="card" style="margin-bottom:12px">
    <div class="ch"><div class="ctitle">Cuenta</div></div>
    <div class="cb">
      <div style="font-size:12px;color:var(--t2);line-height:1.55;margin-bottom:12px">Eliminar tu cuenta borra de forma permanente tu perfil, rutinas, progreso, medidas y fotos. No se puede deshacer.</div>
      <button class="btn bsm" onclick="openDeleteAccount()" style="background:transparent;color:var(--rdt);border:1.5px solid var(--rd);font-weight:700">🗑️ Eliminar mi cuenta</button>
    </div>
  </div>`;
}

// ── Borrado de cuenta self-service (requisito Google Play) ──
// Llama la Edge Function delete-account, que borra user_data + push_subscriptions
// + auth.users con service role. Tras el OK, limpia el rastro local y recarga.
function delacctCheck(el){ const b=document.getElementById('delacct-go'); if(b)b.disabled=(el.value.trim()!=='ELIMINAR'); }
function openDeleteAccount(){
  if(!AUTH_MODE){ toast('Disponible solo con sesión iniciada'); return; }
  if(COACH_SELF||AUTH_ROLE==='coach'){ toast('La cuenta del coach no se elimina desde aquí'); return; }
  const i=document.getElementById('delacct-confirm'); if(i)i.value='';
  const b=document.getElementById('delacct-go'); if(b)b.disabled=true;
  const e=document.getElementById('delacct-err'); if(e)e.style.display='none';
  om('m-delacct');
}
async function confirmDeleteAccount(){
  const btn=document.getElementById('delacct-go');
  const err=document.getElementById('delacct-err');
  if(err)err.style.display='none';
  const c=(typeof AUTH!=='undefined')?AUTH.client():null;
  if(!c){ if(err){err.textContent='No hay conexión con el servidor. Intenta de nuevo.';err.style.display='block';} return; }
  if(btn){ btn.disabled=true; btn.textContent='Eliminando…'; }
  try{
    const { data, error } = await c.functions.invoke('delete-account',{ body:{} });
    if(error) throw new Error(error.message||'Error de red');
    if(!data || !data.ok) throw new Error((data&&data.error)||'No se pudo eliminar');
    // Éxito: cerrar sesión y borrar todo rastro local antes de recargar al login.
    try{ await AUTH.signOut(); }catch(_e){}
    try{ Object.keys(localStorage).forEach(k=>{ if(/^(ax_|avi_|apex)/.test(k)) localStorage.removeItem(k); }); }catch(_e){}
    cm('m-delacct');
    toast('Tu cuenta fue eliminada');
    setTimeout(()=>{ location.reload(); }, 900);
  }catch(e){
    if(btn){ btn.disabled=false; btn.textContent='Eliminar definitivamente'; }
    if(err){ err.textContent='No se pudo eliminar ('+((e&&e.message)||e)+'). Intenta de nuevo.'; err.style.display='block'; }
  }
}

// El asesorado puede poner su propia foto de perfil (opcional). Tap en el avatar
// abre el selector; se comprime, se sube al bucket (con respaldo base64) y se
// guarda en client.avatar para que sincronice y la vea también el coach.
function openAvatarPicker(){
  const inp=document.createElement('input');
  inp.type='file';inp.accept='image/*';
  inp.onchange=()=>{if(inp.files&&inp.files[0])saveAvatar(inp.files[0]);};
  inp.click();
}
function saveAvatar(file){
  const clientId=CUR.clientId;if(!clientId)return;
  const client=DB.clients.find(c=>c.id===clientId);if(!client)return;
  const reader=new FileReader();
  reader.onload=async e=>{
    toast('⏳ Subiendo foto...');
    const small=await compressImage(e.target.result,40000);
    // v652 · al bucket PRIVADO, en la carpeta de la persona. Sin red se queda en su ficha (también
    //    privada) y se muda después; nunca va al bucket público.
    const _prevPath=client.avatarPath, _prevLegacy=client.avatar;
    const path=(typeof profileAvatarPath==='function')?profileAvatarPath(clientId,Date.now().toString(36)):null;
    try{
      if(!path||typeof _chatMediaUpload!=='function')throw new Error('sin ruta');
      const blob=await (await fetch(small)).blob();
      await _chatMediaUpload(path,blob,'image/jpeg','progress-photos');
      client.avatarPath=path; delete client.avatar;
    }
    catch(err){warn('AVI foto de perfil: se guarda en la ficha por ahora:',err&&err.message); client.avatar=small; delete client.avatarPath;}
    svNow('ax_c',DB.clients);
    // La foto anterior se borra DESPUÉS de guardar la nueva (si falla al revés, se queda sin foto).
    if(_prevPath&&_prevPath!==client.avatarPath&&typeof _privDelete==='function')_privDelete(_prevPath,'progress-photos');
    if(_prevLegacy&&/^https:/.test(_prevLegacy)&&typeof deletePhotoFromStorage==='function'&&typeof avatarObjId==='function')deletePhotoFromStorage(avatarObjId(clientId),_prevLegacy);
    renderClientProfile(client);
    toast('📸 Foto de perfil actualizada');
  };
  reader.readAsDataURL(file);
}
function removeAvatar(){
  const clientId=CUR.clientId;if(!clientId)return;
  const client=DB.clients.find(c=>c.id===clientId);if(!client||!((typeof clientHasAvatar==='function')?clientHasAvatar(client):client.avatar))return;
  if(!confirm('¿Quitar tu foto de perfil? Volverás a ver tus iniciales.'))return;
  // La URL se guarda ANTES de borrar el campo: de ella sale la ruta real del archivo. Las fotos
  // subidas antes de v600 viven bajo la carpeta vieja, y reconstruir la ruta con el uuid nuevo
  // pediría borrar algo que no existe — el archivo quedaría huérfano en el bucket para siempre.
  const _prev=client.avatar, _prevPath=client.avatarPath;
  delete client.avatar; delete client.avatarPath;
  svNow('ax_c',DB.clients);
  if(_prevPath&&typeof _privDelete==='function')_privDelete(_prevPath,'progress-photos');
  else if(_prev&&typeof deletePhotoFromStorage==='function'&&typeof avatarObjId==='function')deletePhotoFromStorage(avatarObjId(clientId),_prev);
  renderClientProfile(client);
  toast('Foto quitada');
}

// ══════════════════════ GAMIFICACIÓN (nivel permanente + logros) ══════════════════════
// GX_LEVELS, gxLevel → avi-core.js (fuente única de verdad, con tests). El descuento por
// adherencia (gxDiscount/gxNextTier) se ELIMINÓ el 2026-07-06 — decisión de Camilo: poca recepción.
function renderGamification(client){
  const con=document.getElementById('cn-gamif'); if(!con)return;
  const hist=(DB.history||{})[client.id]||[];
  const pays=(client.payments||[]);
  if(!hist.length && !pays.length){ con.innerHTML=''; return; } // asesorado nuevo: nada que mostrar aún
  const total=hist.length;
  const totalVol=hist.reduce((s,h)=>s+(h.totalVol||0),0);
  const L=gxLevel(total);
  const prs=Object.keys((DB.prs||{})[client.id]||{}).length;
  // ── Tarjeta de nivel ──
  const circ2=276.5, off=circ2*(1-L.pct/100);
  const progHTML = L.next
    ? `<div class="gx-prog"><div class="gx-pbar"><div class="gx-pfill" style="width:${L.pct}%"></div></div>
        <div class="gx-plbl"><span>Te ${L.rem===1?'falta':'faltan'} <b>${L.rem} entreno${L.rem===1?'':'s'}</b> para <b>${esc(L.next.name)}</b></span><span>${total}/${L.next.min}</span></div></div>`
    : `<div class="gx-prog"><div class="gx-plbl"><span>Has llegado al nivel máximo 🏆</span><span>${total} entrenos</span></div></div>`;
  // «735.2k kg» juntaba el sufijo compacto y la unidad y se leia mal. Esta tarjeta era la
  // UNICA que lo hacia: la pantalla de cierre, el promedio de la grafica y el detalle de
  // sesion ya escriben el volumen con separador de miles. Se alinea con sus vecinos.
  const volTxt = `${fmtMiles(Math.round(totalVol))}<span class="u"> kg</span>`;
  const lvlHTML=`<div class="gx-lvl">
    <div class="gx-ltop">
      <div class="gx-ring"><svg viewBox="0 0 100 100" style="width:100%;height:100%;transform:rotate(-90deg)"><circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="7"/><circle cx="50" cy="50" r="44" fill="none" stroke="#10E0A0" stroke-width="7" stroke-linecap="round" stroke-dasharray="${circ2}" stroke-dashoffset="${off.toFixed(1)}" style="filter:drop-shadow(0 0 5px rgba(16,224,160,.6))"/></svg><div class="gx-num"><b>${L.cur.n}</b><small>NIVEL</small></div></div>
      <div class="gx-lname"><div class="gx-lk">Tu nivel</div><div class="gx-lt">${esc(L.cur.name)}</div><div class="gx-ls">Tu historia en AVI — no se reinicia. Sigue subiendo 🔥</div></div>
    </div>
    ${progHTML}
    <div class="gx-stats">
      <div class="gx-stat"><div class="gx-sv">${total}</div><div class="gx-sl">ENTRENAMIENTOS</div></div>
      <div class="gx-stat"><div class="gx-sv">${volTxt}</div><div class="gx-sl">VOLUMEN TOTAL</div></div>
    </div>
  </div>`;
  // ── Logros ──
  // ── Logros (v639) ── El catálogo vive en avi-core (`GX_ACH`): 4 grupos y la constancia por
  // delante, que es lo que los 8 de antes no premiaban. Un logro ganado se toca para COMPARTIRLO;
  // uno pendiente dice cuánto le falta — un candado sin número no invita a nada.
  const _st=(typeof gxStats==='function')?gxStats(client,hist,(DB.prs||{})[client.id]||{}):null;
  const _L=_st?gxAchievements(_st):[];
  gxSeenInit(client.id,_L);
  const _bIc=(n,fb)=>typeof aviIcon==='function'?aviIcon(n,19):fb;
  const _n=_L.filter(a=>a.earned).length;
  const _falta=a=>a.m==='totalVol'?fmtMiles(a.cur)+' / '+fmtMiles(a.goal):a.cur+' / '+a.goal;
  const grupos=(GX_ACH_GROUPS||[]).map(g=>{
    const items=_L.filter(a=>a.g===g.id);
    return `<div class="gx-gt">${esc(g.nm)}</div><div class="gx-badges">${items.map(a=>a.earned
      ?`<button type="button" class="gx-badge ${a.g==='constancia'?'gold':''}" onclick="gxShareLogro('${a.id}')" aria-label="Compartir el logro ${esc(a.nm)}"><div class="gx-bic">${_bIc(a.ic,'★')}</div><div class="gx-bn">${esc(a.nm)}</div></button>`
      :`<div class="gx-badge lock"><div class="gx-bic">${_bIc(a.ic,'·')}</div><div class="gx-bn">${esc(a.nm)}</div><div class="gx-bp">${_falta(a)}</div></div>`).join('')}</div>`;
  }).join('');
  const badgesHTML=`<div class="streak-title" style="margin-top:16px">${typeof aviIcon==='function'?aviIcon('medal',14):'🎖️'} Tus logros <span class="gx-cnt">${_n} de ${_L.length}</span></div>`
    +(_n?`<div class="gx-hint">Toca un logro ganado para compartirlo.</div>`:'')+grupos;
  con.innerHTML=lvlHTML+badgesHTML;
  if(typeof _wfPrepShareAvatar==='function'&&typeof avatarUrlFor==='function')avatarUrlFor(client).then(u=>_wfPrepShareAvatar(u||''));
}

// ── v639 · QUÉ LOGROS YA VIO LA PERSONA ── Para anunciar solo lo NUEVO. Local del teléfono
// (como los silencios de las tarjetas), con el id del asesorado en la clave (lección v398).
// 🔒 La primera vez se guarda lo que YA tenía sin anunciarlo: si no, el día que llega esta versión
//    le saltarían de golpe todos los logros de meses como si fueran de hoy.
function _gxSeenKey(cid){ return 'ax_gxseen_'+cid; }
function gxSeenGet(cid){ try{ const v=JSON.parse(localStorage.getItem(_gxSeenKey(cid))||'null'); return Array.isArray(v)?v:null; }catch(e){ return null; } }
function gxSeenAdd(cid,ids){ try{ const cur=gxSeenGet(cid)||[]; ids.forEach(id=>{ if(cur.indexOf(id)<0)cur.push(id); }); localStorage.setItem(_gxSeenKey(cid),JSON.stringify(cur)); }catch(e){} }
function gxSeenInit(cid,list){ if(!cid||gxSeenGet(cid))return; gxSeenAdd(cid,(list||[]).filter(a=>a.earned).map(a=>a.id)); }

// ── v639 · AL TERMINAR EL ENTRENO: ¿ganó algo? ── Pedido del PO: al cumplir la semana completa
// —o cualquier otro logro— invitar a compartirlo. Toma el TURNO de la pantalla de cierre (F13:
// un solo pedido por cierre) porque es lo más raro y lo que más vale de todo lo que se le pide.
// Orden: un logro NUEVO manda; si no hay, la semana completa (una vez por semana).
let _gxShare=null;   // lo que se va a compartir: {kind:'logro'|'semana', ...}
function renderWfLogro(){
  const el=document.getElementById('wf-logro'); if(!el)return;
  el.innerHTML=''; _gxShare=null;
  const c=(DB.clients||[]).find(x=>x&&x.id===CUR.clientId); if(!c||typeof gxStats!=='function')return;
  const hist=(DB.history||{})[c.id]||[];
  const list=gxAchievements(gxStats(c,hist,(DB.prs||{})[c.id]||{}));
  // Si el teléfono nunca guardó qué vio, se toma como visto lo que tenía ANTES de este entreno
  // (todo menos la sesión más reciente): así lo de hoy sí se anuncia y lo de meses atrás no.
  if(!gxSeenGet(c.id)){
    const ult=hist.reduce((m,s)=>(!m||String(s&&s.date)>String(m.date))?s:m,null);
    gxSeenInit(c.id,gxAchievements(gxStats(c,hist.filter(s=>s!==ult),(DB.prs||{})[c.id]||{})));
  }
  const nuevos=gxNewlyEarned(list,gxSeenGet(c.id));
  let html='';
  if(nuevos.length){
    const a=nuevos[nuevos.length-1];   // el de meta más alta: el catálogo va de menor a mayor
    gxSeenAdd(c.id,nuevos.map(x=>x.id));
    _gxShare={kind:'logro',id:a.id};
    html=`<div class="wf-logro"><div class="wf-logro-k">${typeof aviIcon==='function'?aviIcon(a.ic,16):''} ¡Logro nuevo!</div>
      <div class="wf-logro-t">${esc(a.nm)}</div><div class="wf-logro-d">${esc(a.ds)}${nuevos.length>1?` · y ${nuevos.length-1} logro${nuevos.length>2?'s':''} más`:''}</div>
      <button type="button" class="wf-logro-btn" onclick="gxShareLogro('${a.id}')">Compartir mi logro</button></div>`;
  } else {
    const w=gxWeekComplete(c,hist,Date.now());
    let visto=''; try{ visto=localStorage.getItem('ax_gxweek_'+c.id)||''; }catch(e){}
    if(w.met&&visto!==w.weekKey){
      try{ localStorage.setItem('ax_gxweek_'+c.id,w.weekKey); }catch(e){}
      _gxShare={kind:'semana',days:w.days,target:w.target,weekKey:w.weekKey};
      const tx=gxSemanaTextos(w.days,w.target);   // v792: con días de más ya no dice «3 de 2 días»
      html=`<div class="wf-logro"><div class="wf-logro-k">${typeof aviIcon==='function'?aviIcon('calendar',16):''} ¡Semana completa!</div>
        <div class="wf-logro-t">${esc(tx.titulo)}</div><div class="wf-logro-d">${esc(tx.texto)}</div>
        <button type="button" class="wf-logro-btn" onclick="gxShareWeek()">Compartir mi semana</button></div>`;
    }
  }
  if(!html)return;
  el.innerHTML=html;
  try{ _wfAskOwner='logro'; }catch(e){}   // F13: el resto de pedidos ceden en este cierre
}

// ── La imagen del logro ── Misma marca que la del entreno (fuentes, verde, retrato), pero su
// propia composición: el logro es el titular. Nada de peso, medidas ni % de grasa (regla de
// Valery): solo lo que la persona hizo.
// v794 · Cuánto sube el titular por encima de una mayúscula sin tilde (la tilde de «DÍAS»): el
//   hueco entre el rótulo y el titular estaba medido para mayúsculas lisas y la tilde se montaba
//   sobre «COMPLETA». Se mide con la fuente del titular ya puesta; sin la medida (navegador
//   viejo) da 0 y la tarjeta queda como antes.
function _gxAcento(x,t){
  try{ const a=x.measureText(t).actualBoundingBoxAscent, h=x.measureText('H').actualBoundingBoxAscent;
    return (a>0&&h>0)?Math.max(0,Math.ceil(a-h)):0; }catch(e){ return 0; }
}
function _gxCard(eyebrow,title,sub,name,avatarName){
  const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;
  const x=cv.getContext('2d');
  const _cf=(typeof canvasFont==='function')?canvasFont:((px,w)=>w+' '+px+'px system-ui,Roboto,sans-serif');
  const g=x.createLinearGradient(0,0,0,1920);g.addColorStop(0,'#0B2A1F');g.addColorStop(.55,'#06120D');g.addColorStop(1,'#030806');
  x.fillStyle=g;x.fillRect(0,0,1080,1920);
  const r=x.createRadialGradient(540,700,40,540,700,620);r.addColorStop(0,'rgba(16,224,160,.28)');r.addColorStop(1,'rgba(16,224,160,0)');
  x.fillStyle=r;x.fillRect(0,0,1080,1920);
  x.textAlign='center';
  // ══════════ v661 · CON FOTO, LA FOTO ES LA TARJETA (modelo G, elegido por el PO) ══════════
  // Decisión suya viendo siete modelos dibujados: *«no sé porque la foto debe estar encerrada en el
  // círculo si va a estar la foto completa»*. Con foto de perfil, va A SANGRE —sin marco y sin
  // recorte circular— y el texto encima; sin foto, se queda la tarjeta verde de v660.
  // 📊 Medido el 22-sep contra la nube: **8 de 27 asesorados tienen foto**, y son casi todos los que
  //    de verdad entrenan (mi cifra anterior, «solo 3», estaba vieja y la corrigió el PO).
  // 🔒 La foto que entra aquí ya pasó por `_wfPrepShareAvatar` → `canvasSafePhoto`, o sea que no
  //    tiñe el lienzo; si no hay, `foto` es null y no se dibuja nada (v597).
  const foto=(typeof _wfShareAvatar!=='undefined')?_wfShareAvatar:null;
  if(foto&&foto.width){
    // Cubre el lienzo entero conservando la proporción (lo que sobra se recorta por los lados).
    const rel=Math.max(1080/foto.width,1920/foto.height), fw=foto.width*rel, fh=foto.height*rel;
    x.save();
    // 🔴 Teñir con `multiply` sobre verde oscuro BORRABA la foto (medido en las pruebas): se aclara
    //    y se tiñe por encima con transparencia, que conserva los medios tonos.
    x.filter='saturate(.6) contrast(1.06) brightness(1.18)';
    x.drawImage(foto,(1080-fw)/2,(1920-fh)/2,fw,fh);
    x.filter='none';
    x.fillStyle='rgba(10,74,56,.30)';x.fillRect(0,0,1080,1920);
    x.restore();
    // El velo: oscuro arriba (para la marca) y abajo (para el texto), transparente en el medio,
    // que es donde se ve la persona.
    const vv=x.createLinearGradient(0,0,0,1920);
    vv.addColorStop(0,'rgba(3,10,7,.72)');vv.addColorStop(.40,'rgba(3,10,7,.10)');
    vv.addColorStop(.72,'rgba(3,10,7,.80)');vv.addColorStop(1,'rgba(3,10,7,.96)');
    x.fillStyle=vv;x.fillRect(0,0,1080,1920);
  }
  // v660 · MEDIDO sobre una captura real del PO: WhatsApp recorta la imagen en el chat a ~1080×1516
  //   centrado (queda visible y≈202-1718), así que la marca en 150 salía CORTADA y el pie en 1830
  //   no se veía. La marca baja y el pie sube: los dos dentro de lo que se ve sin abrir la imagen.
  x.fillStyle='#FFFFFF';x.font=_cf(40,'800');if(typeof dibujarLogoAVI==='function')dibujarLogoAVI(x,540,258,38,true);   // v778 · el logo, no «A V I» (y 220-258: dentro de lo que WhatsApp muestra)
  if(foto&&foto.width){
    // Con foto no hay retrato en círculo ni raya: el texto va abajo, sobre la imagen.
    // v794 · el titular se mide ANTES del rótulo: con tilde, el rótulo sube (abajo no hay sitio:
    //   el pie tiene que caber en lo que WhatsApp muestra).
    let pxG=150;
    do{ x.font=_cf(pxG,'900',true); pxG-=6; }while(x.measureText(title.toUpperCase()).width>960&&pxG>60);
    const fG=x.font, dyG=_gxAcento(x,title.toUpperCase());
    x.fillStyle='#10E0A0';x.font=_cf(42,'800');
    try{ x.letterSpacing='8px'; }catch(e){}
    x.fillText(eyebrow.toUpperCase(),540,1310-dyG);
    try{ x.letterSpacing='0px'; }catch(e){}
    x.fillStyle='#FFFFFF';x.font=fG;
    x.fillText(title.toUpperCase(),540,1460);
    x.fillStyle='rgba(234,251,244,.86)';x.font=_cf(46,'600');
    const wG=String(sub||'').split(' ');let lG='',yG=1548;
    wG.forEach(w=>{ const t=lG?lG+' '+w:w; if(x.measureText(t).width>900){ x.fillText(lG,540,yG); yG+=58; lG=w; } else lG=t; });
    if(lG)x.fillText(lG,540,yG);
    x.fillStyle='#FFFFFF';x.font=_cf(48,'800');x.fillText(name||'',540,yG+78);
    const coachG=(typeof coachNameForClient==='function'?coachNameForClient():((typeof getCoachName==='function'&&getCoachName())||''));
    const siteG=(typeof shareSiteLabel==='function')?shareSiteLabel(typeof getCoachSite==='function'?getCoachSite():''):'avientrena.com';
    x.fillStyle='rgba(234,251,244,.66)';x.font=_cf(32,'600');
    x.fillText('Entreno con '+(coachG||'mi coach')+'  ·  '+siteG,540,yG+146);   // dentro de la franja visible, con aire
    try{window._gxLastCanvas=cv;}catch(e){}
    return cv;
  }
  // v660 · el bloque baja 120 px para repartir el aire que dejó subir el pie: si no, el hueco
  //   entre el subtítulo y la raya se lee como que algo no cargó (misma regla que v624).
  const _gy=120;
  if(typeof _wfDrawCrest==='function')_wfDrawCrest(x,540,560+_gy,200,avatarName||name,(typeof _wfShareAvatar!=='undefined')?_wfShareAvatar:null,'system-ui,Roboto,sans-serif');
  x.fillStyle='#10E0A0';x.font=_cf(44,'800');
  try{ x.letterSpacing='8px'; }catch(e){}
  x.fillText(eyebrow.toUpperCase(),540,990+_gy);
  try{ x.letterSpacing='0px'; }catch(e){}
  // El titular en la tipografía display; se achica hasta caber en el ancho.
  let px=150; x.fillStyle='#FFFFFF';
  do{ x.font=_cf(px,'900',true); px-=6; }while(x.measureText(title.toUpperCase()).width>960&&px>60);
  // v794 · con tilde, el titular y el subtítulo bajan lo que la tilde sube (hay sitio hasta la raya).
  const dy=_gxAcento(x,title.toUpperCase());
  x.fillText(title.toUpperCase(),540,1160+_gy+dy);
  x.fillStyle='rgba(234,251,244,.82)';x.font=_cf(46,'600');
  const words=String(sub||'').split(' ');let line='',y=1270+_gy+dy;
  words.forEach(w=>{ const t=line?line+' '+w:w; if(x.measureText(t).width>900){ x.fillText(line,540,y); y+=62; line=w; } else line=t; });
  if(line)x.fillText(line,540,y);
  x.fillStyle='#FFFFFF';x.font=_cf(58,'800');x.fillText(name||'',540,860+_gy);  // el nombre va pegado a su retrato
  const coach=(typeof coachNameForClient==='function'?coachNameForClient():((typeof getCoachName==='function'&&getCoachName())||''));
  // v659 · el pie lleva el enlace de la web (pedido del PO): quien vea esta imagen en una historia
  //   tiene a dónde ir. Manda el sitio del coach si lo configuró; si no, la web de AVI.
  const _site=(typeof shareSiteLabel==='function')?shareSiteLabel(typeof getCoachSite==='function'?getCoachSite():''):'avientrena.com';
  x.fillStyle='rgba(16,224,160,.9)';x.fillRect(90,1600,900,4);   // la misma raya que las otras dos tarjetas
  x.fillStyle='rgba(234,251,244,.6)';x.font=_cf(34,'600');x.fillText('Entreno con '+(coach||'mi coach')+'  ·  '+_site,540,1670);
  try{window._gxLastCanvas=cv;}catch(e){}
  return cv;
}
function _gxShareCanvas(cv,file){
  // v654 · la puerta única (PNG, aviso inmediato, sin doble toque): ver `shareCanvasImage`.
  if(typeof shareCanvasImage==='function')shareCanvasImage(cv,file,'Mi logro en AVI');
  else toast('No se pudo crear la imagen');
}
function _gxFirstName(c){ return String((c&&c.name)||'').trim().split(/\s+/)[0]||''; }
function gxShareLogro(id){
  const c=(DB.clients||[]).find(x=>x&&x.id===CUR.clientId);
  const a=(typeof GX_ACH!=='undefined'?GX_ACH:[]).find(x=>x.id===id); if(!c||!a)return;
  _gxShareCanvas(_gxCard('Logro desbloqueado',a.nm,a.ds,_gxFirstName(c),c.name),'avi-logro.png');
}
function gxShareWeek(){
  const c=(DB.clients||[]).find(x=>x&&x.id===CUR.clientId); const s=_gxShare; if(!c||!s||s.kind!=='semana')return;
  const f=(typeof fechaDiaTexto==='function')?fechaDiaTexto(s.weekKey).split(', ')[1]:'';
  const tx=gxSemanaTextos(s.days,s.target,f?'la semana del '+f:'esta semana');
  _gxShareCanvas(_gxCard('Semana completa',tx.img,tx.imgSub,_gxFirstName(c),c.name),'avi-semana.png');
}

// Progressive disclosure del Perfil: para un asesorado nuevo, oculta las tarjetas de
// solo-lectura vacías (récords, nutrición sin asignar) y deja el seguimiento
// personal (peso/medidas/fotos) colapsado. Se revela solo cuando hay contenido real.
// ── EL PERFIL EN FILAS (v708, lote 3 del estudio de organización) ───────────────────────────────────
// Decisión del PO (11-oct-2026). Reemplaza a `applyProfileDisclosure` (que escondía tarjetas vacías y
// desplegaba «Mi seguimiento personal»): ahora cada sección es una fila que dice su dato y abre su pantalla.
// 🔒 Las colecciones con lápidas se cuentan VIVAS (bwLive/medLive/photoLive): una lápida no es una toma
//    (Julián QA v566, ampliado en v617). El candado de la suite vigila ESTE lector.
const _PF_TITULO={datos:'Mis datos',records:'Mis récords',comida:'Mi plan de alimentación',peso:'Mi peso',medidas:'Mis medidas',fotos:'Mis fotos de progreso'};
const _PF_IC={datos:['clipboard','📋'],records:['trophy','🏆'],comida:['apple','🥗'],peso:['scale','⚖️'],medidas:['ruler','📏'],fotos:['camera','📸']};
function renderProfileRows(client){
  const el=document.getElementById('cn-prof-rows'); if(!el||!client)return;
  if(typeof profileRowsModel!=='function'){ el.innerHTML=''; return; }
  const id=client.id;
  const bw=(typeof bwLive==='function')?bwLive((DB.bodyweight||{})[id]||[]):[];
  const med=(typeof medLive==='function')?medLive((DB.medidas||{})[id]||[]):[];
  const ph=(typeof photoLive==='function')?photoLive((DB.photos||{})[id]||[]):[];
  let medTs=0; med.forEach(e=>{ const t=Date.parse(e&&e.date); if(t>medTs) medTs=t; });
  const prs=(DB.prs||{})[id]||{};
  const nut=(DB.nutrition||{})[id];
  const filas=profileRowsModel(client,{
    bloqueo:premiumLocked(client)?((typeof planLockExit==='function')?planLockExit(client):'opciones'):null,
    records:Object.values(prs).filter(p=>p&&typeof p==='object').length,
    tienePlan:(typeof _hasCoachNutPlan==='function')?_hasCoachNutPlan(nut):!!(nut&&(nut.kcal||nut.plan)),
    tieneCoach:(typeof clientHasCoach==='function')?clientHasCoach(client):false,
    pesoKg:bw.length?bw[0].kg:client.weight,
    medTs, fotos:ph.length},Date.now());
  // La sección bloqueada se marca: su cabecera esconde las acciones (el candado es lo único que se ofrece).
  filas.forEach(f=>{ const card=document.querySelector('[data-pf="'+f.sec+'"]'); if(card) card.classList.toggle('pf-cerrada',!!f.bloqueado); });
  const I=typeof aviIcon==='function';
  el.innerHTML=filas.map(f=>{
    const ic=_PF_IC[f.sec]||['clipboard','·'];
    return `<button type="button" class="aj-row${f.bloqueado?' pf-bloq':''}" data-pf-row="${f.sec}" onclick="perfilAbrir('${f.sec}')">`+
      `<span class="aj-ic">${I?aviIcon(ic[0],16):ic[1]}</span><span class="aj-lbl">${esc(f.label)}</span>`+
      `<span class="aj-val">${esc(f.valor)}</span><span class="aj-chev" aria-hidden="true">›</span></button>`;
  }).join('')+(typeof tiendaFilaPerfil==='function'?tiendaFilaPerfil(client):'');   // v756 · «Tienda» solo si hay coach y productos
}
// Abre la pantalla de una fila: la sección guardada se MUDA a la habitación (conserva sus ids, así que cada
// renderizador la sigue encontrando). La que estuviera de antes vuelve primero a su sitio.
function perfilAbrir(sec){
  const room=document.getElementById('perfil-room'), body=document.getElementById('pfroom-body');
  if(!room||!body||!_PF_TITULO[sec]) return;
  _perfilDevolver();
  const card=document.querySelector('#prof-guardado [data-pf="'+sec+'"]'); if(!card) return;
  body.appendChild(card);
  const t=document.getElementById('pfroom-t'); if(t) t.textContent=_PF_TITULO[sec];
  body.scrollTop=0;
  if(typeof _roomFront==='function') _roomFront(room); else room.classList.add('on');
  if(typeof _syncRoomBodyClass==='function') _syncRoomBodyClass();
}
function _perfilDevolver(){
  const g=document.getElementById('prof-guardado'), b=document.getElementById('pfroom-body'); if(!g||!b) return;
  [...b.children].forEach(n=>{ if(n.dataset&&n.dataset.pf) g.appendChild(n); });
}
// Al cerrar, la sección se queda en la habitación (ya oculta) hasta la próxima: devolverla aquí la borraría
// a mitad de la animación de salida. Las filas se repintan: lo que se acaba de registrar ya cuenta.
function closePerfilRoom(){
  const r=document.getElementById('perfil-room'); if(r) r.classList.remove('on');
  if(typeof _syncRoomBodyClass==='function') _syncRoomBodyClass();
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(c) renderProfileRows(c);
}

// TODAY
// Cabecera del "Hoy": saludo grande con el nombre + chip de racha (días seguidos
// entrenando). La racha la calcula workoutStreak (avi-core, testeado).
// Fotos de marca por pantalla, según el sexo del asesorado (mismo criterio que los videos).
// Cualquier valor distinto de 'M' cae a la foto femenina (default seguro).
// Perfil/descanso: el hombre ve una foto del coach (coach-verde); la mujer, una atleta.
function aviProfilePhoto(sex){ return sex==='M' ? 'media/brand/coach-verde.jpg' : 'media/brand/ath-woman-2.jpg'; }
function aviRestPhoto(sex){ return sex==='M' ? 'media/brand/coach-verde.jpg' : 'media/brand/hiit-mujer.jpg'; }

// Saludo del "Hoy": texto simple (una sola imagen por pantalla, decisión de Camilo 2026-07-05;
// la foto grande del guiado, .wohero, se fue en v789; la foto del coach saludando vive en la bienvenida).
// `heroRoutine` (v503, dirección B «El Compromiso»): cuando el entreno de hoy llega colapsado,
// la cabecera DEJA de ser un saludo y se convierte en el héroe — saludo, racha y arranque del
// entreno FUNDIDOS en una sola superficie esmeralda. Sin rutina (descanso, ya entrenaste, sin
// plan, día 1, sesión en curso) vuelve a ser el saludo de siempre: el héroe no se pinta encima
// de ningún otro estado. Lo decide quien llama, con el mismo dato con el que decide colapsar.
function renderTodayHead(client, heroRoutine, isOverride){
  const el=document.getElementById('cn-today-head'); if(!el||!client)return;
  const h=new Date().getHours();
  const saludo=h<13?'Buenos días':h<20?'Buenas tardes':'Buenas noches';
  const name=esc((client.name||'').split(' ')[0]||'');
  // Racha SEMANAL (2026-07-06): semanas seguidas cumpliendo la meta del plan — la racha
  // por días consecutivos castigaba al de 3/sem (vivía en "Empieza tu racha hoy").
  const ws=weekStreak((DB.history&&DB.history[client.id])||[], streakTarget(client), new Date());
  // Íconos SVG de marca (v306, F2): flame para racha encendida, target para la meta en curso.
  const _ic=(n,s,fb)=>(typeof aviIcon==='function'?aviIcon(n,s):fb);
  const hero=(heroRoutine&&typeof todayHeroModel==='function')?todayHeroModel(heroRoutine,{secsPerSet:_secsPerSetDe(client)}):null;
  // La MISMA racha, dicha en dos anchos: la fila de arriba del héroe comparte renglón con el
  // nombre y no tiene sitio para una frase de 40 caracteres.
  const chip=hero
    ? (ws.weeks>=1
        ? `<div class="streak-chip">${_ic('flame',14,'🔥')} <b>${ws.weeks}</b> sem.</div>`
        : ws.thisWeekDays>0
          ? `<div class="streak-chip">${_ic('target',14,'💪')} <b>${ws.thisWeekDays}</b>/<b>${ws.target}</b> esta semana</div>`
          : `<div class="streak-chip streak-0">${_ic('target',14,'💪')} Empieza tu racha</div>`)
    : (ws.weeks>=1
        ? `<div class="streak-chip">${_ic('flame',15,'🔥')} <b>${ws.weeks}</b> semana${ws.weeks!==1?'s':''} seguida${ws.weeks!==1?'s':''} entrenando</div>`
        : ws.thisWeekDays>0
          ? `<div class="streak-chip">${_ic('target',15,'💪')} Vas <b>${ws.thisWeekDays}</b> de <b>${ws.target}</b> para encender tu racha</div>`
          : `<div class="streak-chip streak-0">${_ic('target',15,'💪')} Empieza tu racha esta semana</div>`);
  const greet=`<div class="today-greet"><div class="tg-hi">${saludo},</div><div class="tg-name">${name} 👋</div></div>`;
  if(!hero){
    el.classList.remove('hero-on');
    el.innerHTML=greet+chip;
  }else{
    el.classList.add('hero-on');
    // v780: el día que se corrió viaja DENTRO del héroe («¿Otra cosa hoy?»), con la misma regla que la tarjeta.
    el.innerHTML=_todayHeroHTML(greet,chip,hero,_missedTop(client,isOverride));
  }
  // Botón de entrenamientos rápidos (HTML estático): el ⚡ emoji pasa a bolt SVG (F2).
  const qe=document.querySelector('#qw-entry .qw-entry-ic');
  if(qe&&typeof aviIcon==='function')qe.innerHTML=aviIcon('bolt',22);
}
// El héroe, ya con el modelo puro resuelto (avi-core.todayHeroModel). Aquí solo se pinta y se
// escapa: TODO lo que viene del plan del asesorado pasa por esc().
function _todayHeroHTML(greet,chip,m,pend){
  const _ic=(n,s,fb)=>(typeof aviIcon==='function'?aviIcon(n,s):fb);
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  // v533: la coletilla «te toma menos de una hora» SE RETIRÓ — se incumplía en el 48 % de las
  // sesiones reales y ninguna calibración la salva (ver `underHour` en avi-core). Queda el número,
  // que ahora sí es honesto: se calibra con el ritmo propio de la persona cuando se conoce.
  const meta=[m.count+' ejercicio'+(m.count!==1?'s':'')]
    .concat(m.mins?['~'+m.mins+' min']:[]).join(' · ');       // sin estimación fiable no se inventa
  const filas=m.lines.map(l=>`<li class="thl"><span class="thl-n" aria-hidden="true">${esc(l.n)}</span><span class="thl-x">${esc(l.name)}</span>${l.dose?`<span class="thl-d">${esc(l.dose)}</span>`:''}</li>`).join('')
    +(m.rest>0?`<li class="thl thl-more">y ${m.rest} ejercicio${m.rest!==1?'s':''} más</li>`:'');
  return `<div class="tod-hero">
    <div class="tod-hero-top">${greet}${chip}</div>
    <div class="tod-hero-k">${_ic('dumbbell',13,'🏋️')} ${esc(days[new Date().getDay()])} · tu entreno de hoy</div>
    <h2 class="tod-hero-t" data-size="${esc(m.size)}">${esc(m.name)}</h2>
    <div class="tod-hero-m">${esc(meta)}</div>
    <ol class="tod-hero-list">${filas}</ol>
    <button type="button" class="tod-hero-cta" onclick="expandTodayWorkout()">${_ic('play',18,'▶')} Empezar mi entreno</button>
    ${_todayHeroAlt(pend)}
  </div>`;
}

// v780 · UN solo camino aparte de «Empezar» (auditoría UX 6-dic, hallazgo 1). Con un día corrido, la pista va debajo
// y el toque abre las opciones; sin nada pendiente va derecho a Rutinas (una hoja de UNA opción sería un toque de más).
function _todayHeroAlt(pend){
  const rid=pend&&pend.routine?pend.routine.id:'';
  const pista=rid&&typeof otraCosaModelo==='function'?otraCosaModelo({name:pend.routine.name,day:pend.routine.day||pend.dayName},'',null,'').pista:'';
  return `<button type="button" class="tod-hero-alt" onclick="otraCosaAbrir('${escJs(rid)}')"><span class="tod-hero-alt-l">¿Otra cosa hoy?</span>${pista?`<span class="tod-hero-alt-s">${esc(pista)}</span>`:''}</button>`;
}
// v313 (estudio de interfaz, mejora 1 aprobada por Camilo): en día de ENTRENO el entreno
// va PRIMERO (arriba del pliegue) y agua/rápidos/recordatorios/upsell después; en descanso
// o sin rutinas se mantiene el orden clásico. appendChild re-ancla en secuencia (idempotente,
// no duplica). Corre en cada render de Hoy — nunca con timer vivo (ese render se salta antes).
// ══════════ PORTADA DEL DÍA 1 — variante C del estudio de interfaz (PO, 2026-07-26) ══════════
// 8 de las 23 personas del gimnasio tienen rutina asignada y NUNCA completaron un entreno. El día 1
// «Hoy» les pedía primero autoevaluarse (ánimo) y dejaba bajo el pliegue lo único que importa: qué
// entrenan hoy y cómo empiezan. Esta portada ocupa la primera pantalla y solo tiene una salida.
// Se apaga SOLA en cuanto existe una sesión, aunque sea parcial (`firstSessionMode` — clase v367).
// `routine` = la rutina de HOY. Si viene null se entra en la variante «todavía no te toca»
// (v531): el plan cae de lunes a viernes, así que quien se registra sábado, domingo o festivo
// —el **43 % de los días**, medido por la auditoría de experiencia— abría la app y su primera
// pantalla era «hoy es tu día de descanso». Le pasó a Chucho el 22-ago, con plan de pago y cero
// sesiones. Ahora se le dice CUÁNDO empieza y se le enseña con qué, que es lo que responde la
// pregunta que trae encima: «¿y entonces yo qué hago?».
function renderFirstRun(client, routine, opts){
  const el=document.getElementById('cn-firstrun'); if(!el) return false;
  el.innerHTML='';
  if(!client) return false;
  if(typeof firstSessionMode!=='function') return false;
  const sess=(typeof DB!=='undefined'&&DB.history&&DB.history[client.id])||[];
  if(!firstSessionMode(sess)) return false;
  if(!routine) return _firstRunEspera(el, client, opts||{});
  const nombre=((client.name||'').trim().split(' ')[0])||'';
  const exN=(routine.exercises||[]).length;
  const mins=(typeof estimateWorkoutMinutes==='function')?estimateWorkoutMinutes(routine,{secsPerSet:_secsPerSetDe(client)}):null;
  const chips=[exN+' ejercicio'+(exN===1?'':'s')]
    .concat(mins?['~'+mins+' min']:[])   // sin estimación fiable NO se inventa un número
    .map(t=>'<span class="fr-chip">'+esc(t)+'</span>').join('');
  // «Mi Coach» es el valor POR DEFECTO de `getCoachName` (app-2): usarlo aquí sonaría a plantilla
  // sin rellenar («Mi Coach te armó tu plan»). Sin nombre real, la frase se dice sin nombre.
  const coach=(typeof coachNameForClient==='function'?coachNameForClient():((typeof getCoachName==='function'&&getCoachName())||''));
  const quien=(coach&&coach!=='Mi Coach')?(esc(coach)+' te armó tu plan. '):'';  // sin nombre, no se repite el título
  el.innerHTML='<div class="fr-wrap">'+
    '<div class="ic-circle" aria-hidden="true">'+(typeof aviIcon==='function'?aviIcon('barbell',22):'💪')+'</div>'+
    '<h2 class="fr-h">'+(nombre?esc(nombre)+', tu plan está listo':'Tu plan está listo')+'</h2>'+
    '<p class="fr-sub">'+quien+'Hoy empiezas con el primero — tómate tu tiempo, lo importante es terminarlo.</p>'+
    '<div class="fr-card">'+
      '<div class="fr-eyebrow">'+(typeof aviIcon==='function'?aviIcon('dumbbell',12):'⚡')+' TU PRIMER ENTRENO</div>'+
      '<div class="fr-name">'+esc(routine.name||'Entrenamiento')+'</div>'+
      '<div class="fr-chips">'+chips+'</div>'+
    '</div>'+
    '<button type="button" class="fr-cta" onclick="firstRunGo()">Empezar mi primer entreno&nbsp;→</button>'+
    '<div class="fr-foot">Lo demás aparece cuando termines este.</div>'+
  '</div>';
  return true;
}
// Variante «tu plan empieza el <día>» (v531). Se pinta EN LUGAR del banner de descanso, no encima:
// dos mensajes apilados («tu plan está listo» + «hoy descansa») se contradicen para quien acaba de
// entrar y no sabe todavía cómo funciona la app.
// 🔴 Nada de inventar: si el plan no tiene ningún día en los próximos 7, esto devuelve false y
// manda el banner de siempre. Es preferible el mensaje genérico a una fecha falsa.
// 🔴 v742 · SIN ENTRENADOR NO SE ESPERA (Fable, 10-nov). Quien se registraba sola un sábado, domingo o festivo leía «Tu plan
// va de lunes a viernes, que es cuando tu entrenador está en el gimnasio. Tu primer entreno es el miércoles» —sin tener
// entrenador— y la única salida era «Ver mi plan completo»: hasta 4 días sin poder entrenar con las ganas del registro.
// Medido: 6 de las 11 cuentas de registro propio desde el 15-oct llegaron un fin de semana, y ninguna entrenó. A quien
// no tiene coach se le ofrece el primer entreno HOY, con un toque; quien entrena en el gimnasio sigue igual (la regla
// de lunes a viernes es del gimnasio y es real para esa persona).
function _firstRunEspera(el, client, opts){
  if(typeof nextPlanDay!=='function') return false;
  const prox=nextPlanDay(client.routines||[], new Date());
  if(!prox) return false;
  if(typeof clientHasCoach==='function'&&!clientHasCoach(client)) return _firstRunHoySinCoach(el, client, nextPlanDay(client.routines||[], new Date(), {festivos:false})||prox);
  const nombre=((client.name||'').trim().split(' ')[0])||'';
  const coach=(typeof coachNameForClient==='function'?coachNameForClient():((typeof getCoachName==='function'&&getCoachName())||''));
  const quien=(coach&&coach!=='Mi Coach')?(esc(coach)+' te lo armó. '):'';
  // 🔴 Por encima de 7 días «el lunes» MIENTE (pasa cuando el día del plan cae festivo y hay que
  // saltar a la semana siguiente). El texto sigue a `enDias`, no al nombre del día.
  const cuando=prox.enDias===1?'mañana'
    :(prox.enDias<=7?('el '+prox.dia.toLowerCase())
                    :('el '+prox.dia.toLowerCase()+' de la otra semana'));
  // Por qué hoy no hay entreno: el festivo se NOMBRA (v515) y el fin de semana se explica, porque
  // «hoy no te toca» sin razón se lee como que la app no le preparó nada.
  const porque=opts.festivo
    ? ('Hoy es festivo ('+esc(opts.festivo)+') y tu entrenador no acompaña sesiones.')
    : 'Tu plan va de lunes a viernes, que es cuando tu entrenador está en el gimnasio.';
  const r=prox.rutina, exN=(r.exercises||[]).length;
  const mins=(typeof estimateWorkoutMinutes==='function')?estimateWorkoutMinutes(r,{secsPerSet:_secsPerSetDe(client)}):null;
  const chips=[exN+' ejercicio'+(exN===1?'':'s')]
    .concat(mins?['~'+mins+' min']:[])
    .map(t=>'<span class="fr-chip">'+esc(t)+'</span>').join('');
  el.innerHTML='<div class="fr-wrap">'+
    '<div class="ic-circle" aria-hidden="true">'+(typeof aviIcon==='function'?aviIcon('calendar',22):'📅')+'</div>'+
    '<h2 class="fr-h">'+(nombre?esc(nombre)+', tu plan ya está listo':'Tu plan ya está listo')+'</h2>'+
    '<p class="fr-sub">'+quien+porque+' Tu primer entreno es <b>'+esc(cuando)+'</b>.</p>'+
    '<div class="fr-card">'+
      '<div class="fr-eyebrow">'+(typeof aviIcon==='function'?aviIcon('dumbbell',12):'⚡')+' EMPIEZAS CON</div>'+
      '<div class="fr-name">'+esc(r.name||'Entrenamiento')+'</div>'+
      '<div class="fr-chips">'+chips+'</div>'+
    '</div>'+
    '<button type="button" class="fr-cta" onclick="cnTab(\'cn-routines\',document.querySelectorAll(\'.cntab\')[1])">Ver mi plan completo →</button>'+
    '<div class="fr-foot">Mientras tanto puedes ir mirando en qué consiste.</div>'+
  '</div>';
  return true;
}
function _firstRunHoySinCoach(el, client, prox){
  const nombre=((client.name||'').trim().split(' ')[0])||'';
  const cuando=prox.enDias===1?'mañana'
    :(prox.enDias<=7?('el '+prox.dia.toLowerCase()):('el '+prox.dia.toLowerCase()+' de la otra semana'));
  const r=prox.rutina, exN=(r.exercises||[]).length;
  const mins=(typeof estimateWorkoutMinutes==='function')?estimateWorkoutMinutes(r,{secsPerSet:_secsPerSetDe(client)}):null;
  const chips=[exN+' ejercicio'+(exN===1?'':'s')]
    .concat(mins?['~'+mins+' min']:[])
    .map(t=>'<span class="fr-chip">'+esc(t)+'</span>').join('');
  const rid=esc(String(r.id));
  el.innerHTML='<div class="fr-wrap">'+
    '<div class="ic-circle" aria-hidden="true">'+(typeof aviIcon==='function'?aviIcon('barbell',22):'💪')+'</div>'+
    '<h2 class="fr-h">'+(nombre?esc(nombre)+', tu plan está listo':'Tu plan está listo')+'</h2>'+
    '<p class="fr-sub">No tienes que esperar: tu primer entreno lo puedes hacer hoy. Si prefieres arrancar con tu plan, el próximo día es <b>'+esc(cuando)+'</b>.</p>'+
    '<div class="fr-card">'+
      '<div class="fr-eyebrow">'+(typeof aviIcon==='function'?aviIcon('dumbbell',12):'⚡')+' TU PRIMER ENTRENO</div>'+
      '<div class="fr-name">'+esc(r.name||'Entrenamiento')+'</div>'+
      '<div class="fr-chips">'+chips+'</div>'+
    '</div>'+
    '<button type="button" class="fr-cta" onclick="startRoutineNow(\''+rid+'\');firstRunGo()">Empezar mi primer entreno&nbsp;→</button>'+
    '<div class="fr-foot">Lo demás aparece cuando termines este.</div>'+
  '</div>';
  return true;
}
// El entreno YA está montado debajo (el guiado embebido ES el cuerpo de «Hoy»): el botón no
// "arranca" nada, lleva hasta él. Así no se toca el motor del guiado, que es zona caliente.
// v632: desde v447 el entreno llega COLAPSADO, así que «bajar hasta el entreno» llevaba a una
// SEGUNDA tarjeta con su propio «Empezar»: la persona nueva tenía que tocar dos veces para
// arrancar su primer entreno, y veía el mismo entreno dos veces seguidas. El botón de la portada
// ahora ABRE el entreno.
function firstRunGo(){
  if(typeof expandTodayWorkout==='function'){ expandTodayWorkout(); return; }
  const b=document.getElementById('cn-today-body');
  if(b&&b.scrollIntoView) b.scrollIntoView({behavior:'smooth',block:'start'});
}

// v828 · `hecho`: ya entrenó hoy. Entonces «¿Le sumas cardio?» va justo bajo el saludo (`rapidosEntrada`, avi-core) y en
// día de entreno ese botón no sale. `cn-habfila` (la fila «Agua, pasos y comida») va siempre justo antes de lo que pliega.
function _todayOrder(training, hecho){
  const panel=document.getElementById('cn-today'); if(!panel)return;
  // v352: la tarjeta del Coach Inteligente (#cn-coach-card) va DESPUÉS del entreno en día de
  // entreno (no empuja el guiado bajo el pliegue, decisión v313) y ARRIBA en descanso/sin rutina
  // (ahí es el contenido principal del día).
  // v368: #cn-missday (día que se corrió) — en día de entreno va tras el entreno (no empuja el
  // guiado bajo el pliegue) y en descanso/sin rutina arriba, junto a las tarjetas de coaching.
  // A2 (adopción, 2026-07-25): #cn-cmty-nudge va al FINAL, junto a #cn-share — es una invitación,
  // no una tarea del día; jamás debe empujar el entreno bajo el pliegue (regla R1.6).
  // Día 1 (variante C): #cn-firstrun va JUSTO tras el saludo y antes del entreno — es la portada
  // que ocupa la primera pantalla de quien nunca ha entrenado. Los demás días queda vacía.
  // v665: #cn-push-moved (quien se mudó y perdió sus avisos) va JUSTO bajo la cabecera y FUERA
  // del tope: es una acción de un solo toque que desaparece al hacerla, y si compitiera con los
  // demás avisos le tocaría esperar detrás de «Tienes N avisos más» — que es no recordárselo.
  const ids=training
    ? ['cn-today-head','cn-push-moved','cn-firstrun','cn-deload','cn-today-body','cn-missday','cn-coach-card','cn-med-due','cn-habfila','cn-habits','cn-meals','qw-entry','cn-push-nudge','cn-today-upsell','cn-news','cn-cmty-nudge','cn-share','cn-more']
    : ['cn-today-head','cn-push-moved','cn-firstrun','cn-deload','cn-missday','cn-coach-card','cn-med-due','qw-entry','cn-push-nudge','cn-today-upsell','cn-news','cn-habfila','cn-habits','cn-meals','cn-today-body','cn-cmty-nudge','cn-share','cn-more'];
  const qw=(typeof rapidosEntrada==='function')?rapidosEntrada(training?'entreno':(hecho?'hecho':'descanso')):null;
  if(qw&&qw.primero){ ids.splice(ids.indexOf('qw-entry'),1); ids.splice(ids.indexOf('cn-missday')+1,0,'qw-entry'); }
  ids.forEach(id=>{const el=document.getElementById(id); if(el&&el.parentElement===panel)panel.appendChild(el);});
  _pintarRapidos(qw);
  _applyTodayCap();
}
// El botón de los entrenamientos rápidos es HTML estático: aquí solo cambian su texto y si se ve. Se apaga con su propia
// clase (`hoy-off`), no con `style.display`, que es del modo día 1 (ver `_DIA1_OFF`).
function _pintarRapidos(qw){
  const el=document.getElementById('qw-entry'); if(!el) return;
  el.classList.toggle('hoy-off',!qw);
  const tx=el.querySelector('.qw-entry-tx');
  if(qw&&tx) tx.innerHTML=`<b>${esc(qw.titulo)}</b><small>${esc(qw.sub)}</small>`;
}
// ── EL TOPE DE TARJETAS (v505, dirección B) ───────────────────────────────────────────────
// Corre al final de `_todayOrder`, que es el ÚNICO punto por el que pasan TODOS los caminos de
// «Hoy» (entreno, descanso, ya entrenaste, sin plan). Cada tarjeta ya decidió por su cuenta si
// tiene algo que decir; aquí solo se decide cuántas hablan a la vez.
//
// 🔴 EL TOPE APARTA, NO SILENCIA. Lo que no cabe se esconde y se cuenta en una fila de una línea
// que la abre en el sitio. Nada se marca como visto ni se mutea: mañana vuelve a competir.
//
// 🔴 Y SE APAGA CON UNA CLASE PROPIA (`.cap-off`), NO con `style.display`. El modo día 1 ya
// gestiona el `display` de estos MISMOS once contenedores y lo devuelve a '' en cada render: si
// el tope usara la misma propiedad, la restauración de aquí sería redundante —lo comprobó un
// sabotaje que salió VERDE— y quedaría dependiendo de que nadie saque una tarjeta de `_DIA1_OFF`
// en el futuro, que es un acoplamiento invisible. Con clase propia, cada mecanismo apaga lo suyo
// y esta restauración es la única que enciende lo que ESTE tope apagó (clase v403 D5).
let _todayMoreOpen=false;
function _applyTodayCap(){
  const ids=(typeof TODAY_CARD_PRIORITY!=='undefined')?TODAY_CARD_PRIORITY:[];
  const more=document.getElementById('cn-more');
  // 1) ENCENDER de vuelta lo que este tope apagó antes (nunca lo que apagó el día 1: eso lo
  //    restaura su propio dueño, y su marca es `data-capoff` ausente).
  ids.forEach(id=>{const e=document.getElementById(id); if(e)e.classList.remove('cap-off');});
  if(more)more.innerHTML='';
  if(typeof todayCardPlan!=='function')return;
  // 2) Presentes = las que de verdad tienen algo pintado Y no las apagó otro (el día 1).
  const presentes=ids.filter(id=>{const e=document.getElementById(id);
    return !!(e && e.innerHTML.trim() && e.style.display!=='none' && !e.classList.contains('cap-off'));});
  const plan=todayCardPlan(presentes);
  if(!plan.ocultas.length)return;
  plan.ocultas.forEach(id=>{const e=document.getElementById(id); if(e)e.classList.add('cap-off');});
  if(!more)return;
  const n=plan.ocultas.length;
  more.innerHTML=`<button type="button" class="tod-more" onclick="todayMoreToggle()" aria-expanded="${_todayMoreOpen?'true':'false'}">
    <span class="tod-more-ic" aria-hidden="true">${typeof aviIcon==='function'?aviIcon('bell',15):'🔔'}</span>
    <span class="tod-more-tx">${_todayMoreOpen?'Ocultar':'Tienes'} <b>${n}</b> aviso${n!==1?'s':''} más</span>
    <span class="tod-more-chev${_todayMoreOpen?' up':''}" aria-hidden="true">${typeof aviIcon==='function'?aviIcon('tridown',12):'▾'}</span>
  </button>`;
  // Abierta, las apartadas se encienden de nuevo y quedan DEBAJO de la fila, en su orden.
  if(_todayMoreOpen){
    const panel=document.getElementById('cn-today');
    plan.ocultas.forEach(id=>{const e=document.getElementById(id);
      if(e){ e.classList.remove('cap-off');
             if(panel&&e.parentElement===panel)panel.appendChild(e); }});
  }
}
function todayMoreToggle(){
  _todayMoreOpen=!_todayMoreOpen;
  const c=DB.clients.find(x=>x.id===CUR.clientId);
  if(c)renderClientToday(c,CUR.todayOverride||undefined);
}
// Tarjeta compacta de "ya entrenaste hoy" (v366). Muestra QUÉ entrenó (routineName de las
// sesiones de hoy, deduplicado) y deja botones para entrenar otra vez o ver sus rutinas.
function _trainedTodayCardHTML(client){
  const today=(typeof localDayStart==='function')?localDayStart(new Date()):null;
  const sess=(DB.history[client.id]||[]).filter(s=>s&&today&&localDayStart(s.date)===today&&(typeof sessionFinished!=='function'||sessionFinished(s)));
  const names=[...new Set(sess.map(s=>s.routineName).filter(Boolean))];
  const trainedLine=names.length
    ? `Hoy entrenaste <b>${esc(names.join(' + '))}</b>${sess.length>1?` · ${sess.length} sesiones`:''}.`
    : 'Hoy ya hiciste tu entrenamiento.';
  return `<div class="trained-card">
    <div class="tc-ic">${typeof aviIcon==='function'?aviIcon('check',30):'✅'}</div>
    <div class="tc-title">¡Ya entrenaste hoy! 💪</div>
    <div class="tc-sub">${trainedLine} Tu cuerpo ya hizo el trabajo — hidrátate, registra tus pasos y descansa.</div>
    <div class="tc-actions">
      <button class="btn bo bsm" onclick="todayTrainAgain()">Entrenar otra vez</button>
      <button class="btn bg bsm" onclick="cnTab('cn-routines',document.querySelectorAll('.cntab')[1])">Ver mis rutinas</button>
    </div>
  </div>`;
}
// "Entrenar otra vez": muestra el entrenamiento de hoy aunque ya haya entrenado (2ª sesión del día).
// El flag vive en CUR (se resetea al recargar); un nuevo día ya no aplica (finishedTrainingToday será false).
// 🔴 v642 · ABRE UN ENTRENO LIMPIO, NO EL QUE ACABA DE TERMINAR.
// Hasta hoy esto solo levantaba la bandera y repintaba: las series seguían marcadas y el
// calentamiento seguía en ✓, así que la persona pedía «otra vez» y le aparecía un entreno YA
// TERMINADO — tenía que buscar «Reiniciar» para poder empezar. Medido el 20-sep contra el
// historial real: **4 personas ya entrenaron dos veces la misma rutina el mismo día** (Salomón,
// Elena, Nadia y el propio PO), así que no es hipotético.
// 🔒 Por qué aquí sí se limpia sin preguntar y en `startRoutineNow` NO: aquí la intención es
// inequívoca (tocó «Entrenar otra vez» sobre «¡Ya entrenaste hoy!»), mientras que elegir una
// rutina desde «Rutinas» también se usa para MIRARLA — borrarle ahí las marcas a quien solo está
// viendo sería destruir su sesión en curso.
// 🔒 El entreno de la mañana NO corre riesgo: cada sesión guarda su entrada de historial atada a
// su propio `session_id` (v260), y `startNewSession` acuña uno nuevo → la segunda sesión es una
// entrada APARTE y jamás pisa la primera. Los kg y las reps se conservan como sugerencia.
// 🔒 La bandera se CONSUME dentro de `renderClientToday` y no se limpia aquí a mano, porque cuál es
// «la rutina de hoy» lo resuelve el render (día de la semana, festivo, rutina elegida, ánimo,
// trabajo a medias restaurado). Resolverlo también aquí sería una segunda lista que se
// desincroniza — la clase de error que pagó este repo con el filtro de lesiones y el calentamiento.
function todayTrainAgain(){
  CUR.trainAgain=true;
  CUR.trainAgainWipe=true;
  const c=DB.clients.find(x=>x.id===CUR.clientId);
  if(c){ renderClientToday(c,CUR.todayOverride); const t=document.getElementById('cn-today'); if(t)t.scrollTop=0; }
}
// ¿Hay una sesión de HOY a medias en esta rutina? Cualquier serie marcada cuenta. Se lee del
// mismo sitio donde el entreno guarda su progreso (`done_<rid>_<ei>_<si>`), no de un espejo:
// un espejo se desincroniza y el candado dejaría de proteger justo cuando hace falta.
function _todayHasProgress(routine){
  if(!routine||!Array.isArray(routine.exercises))return false;
  try{
    for(let ei=0;ei<routine.exercises.length;ei++){
      const ex=routine.exercises[ei]; if(!ex)continue;
      const sets=parseInt(ex.sets)||3;
      for(let si=0;si<sets;si++){ if(localStorage.getItem(getDoneKey(routine.id,ei,si))==='1')return true; }
    }
  }catch(e){ return false; }
  return false;
}
// El ritmo PROPIO de esta persona (v533), para que el «~N min» no salga de un promedio de todos.
// Una sola función para las tres superficies que muestran el número (héroe, tarjeta de arranque y
// portada del día 1): si cada una lo calculara por su lado, se acabarían contradiciendo — es la
// lección de v435 aplicada a los minutos.
function _secsPerSetDe(client){
  try{
    if(typeof personalSecsPerSet!=='function'||!client)return undefined;
    return personalSecsPerSet((DB.history&&DB.history[client.id])||[])||undefined;
  }catch(e){ return undefined; }
}
// Tarjeta de arranque: lo que hay que saber ANTES de empezar (qué toca, cuánto dura) y un solo
// botón grande. Antes el «Empezar» estaba enterrado dentro de la primera serie.
function _startCardHTML(client,r){
  const n=(r.exercises||[]).filter(Boolean).length;
  const mins=(typeof estimateWorkoutMinutes==='function')?estimateWorkoutMinutes(r,{secsPerSet:_secsPerSetDe(client)}):null;
  const musculos=[...new Set((r.exercises||[]).filter(Boolean).map(e=>e.muscle).filter(Boolean))].slice(0,4);
  return `<div class="card start-card">
    <div class="start-card-k">Tu entreno de hoy</div>
    <div class="start-card-t">${esc(r.name||'Entrenamiento')}</div>
    <div class="start-card-m">${n} ejercicio${n!==1?'s':''}${mins?` \u00b7 ~${mins} min`:''}</div>
    ${musculos.length?`<div class="start-card-tags">${musculos.map(m=>`<span>${esc(m)}</span>`).join('')}</div>`:''}
    <button class="btn bp start-card-go" onclick="expandTodayWorkout()">${typeof aviIcon==='function'?aviIcon('play',16):'\u25b6'} Empezar</button>
    <button class="btn bg bsm start-card-alt" onclick="cnTab('cn-routines',document.querySelectorAll('.cntab')[1])">Ver otra rutina</button>
  </div>`;
}
// Despliega el entreno. El estado vive en CUR (no en disco): al volver a «Hoy» mañana arranca
// otra vez colapsado, que es lo que se quiere.
function expandTodayWorkout(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  // v789 · al tocar «Empezar» se pregunta cómo se siente (si hoy no lo eligió ni lo saltó, y nunca el día 1).
  const _dia1=typeof firstSessionMode==='function'&&firstSessionMode((DB.history&&DB.history[c.id])||[]);
  if(typeof animoAlEmpezar==='function'&&animoAlEmpezar(getTodayMood(c.id),animoSaltadoHoy(c.id),_dia1)&&animoAbrir(false)) return;
  _expandirEntreno(c);
}
function _expandirEntreno(c){
  CUR.todayExpanded=(CUR.activeRoutine&&CUR.activeRoutine.id)||null;
  renderClientToday(c,CUR.todayOverride||undefined);
  _bajarAlEntreno();
}
function _bajarAlEntreno(){
  const b=document.getElementById('cn-today-body');
  if(b&&b.scrollIntoView)b.scrollIntoView({block:'start',behavior:'smooth'});
}
// v789 · la hoja «¿Cómo te sientes hoy?» (#m-animo): el selector de siempre + «Saltar y empezar». La abren
// «Empezar» (enCurso=false) y, ya entrenando, «Elegir» o «Cambiar» de la línea del guiado (enCurso=true: ahí el
// botón de abajo dice «Ahora no», porque no hay nada que empezar).
let _animoEnCurso=false;
function animoAbrir(enCurso){
  const c=DB.clients.find(x=>x.id===CUR.clientId), m=document.getElementById('m-animo');
  if(!c||!m||typeof moodChooserHtml!=='function') return false;
  _animoEnCurso=!!enCurso;
  document.getElementById('an-body').innerHTML=moodChooserHtml(c,'animoElegir');
  document.getElementById('an-saltar').textContent=enCurso?'Ahora no':'Saltar y empezar';
  document.getElementById('an-saltar').hidden=false;
  om('m-animo');
  return true;
}
// v823 · «En mi periodo» no cierra la hoja: pregunta «¿Cómo lo llevas hoy?» (dibujo aprobado el 19-dic). Se marcan
// varios síntomas; «Me siento bien» es excluyente (`periodoTocar`). La hoja ya abierta guarda la selección en
// `_periodoSel` y solo al tocar el botón de abajo se anota y se ajusta el entreno.
let _periodoSel=[];
function periodoPaso(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c) return;
  _periodoSel=getTodayMood(c.id)==='periodo'?getTodaySint(c.id):[];
  const ic=(n,s)=>(typeof aviIcon==='function'?aviIcon(n,s):'');
  const chips=PERIODO_SINTOMAS.map(s=>`<button type="button" class="per-chip" data-sint="${s.id}" aria-pressed="false" onclick="periodoChip('${s.id}')"><span class="per-bx" aria-hidden="true">${ic('check',14)}</span><span class="per-tx"><b>${esc(s.label)}</b><span>${esc(s.desc)}</span></span></button>`).join('');
  document.getElementById('an-body').innerHTML=`<div class="per-top"><button type="button" class="per-back" aria-label="Volver a ¿Cómo te sientes hoy?" onclick="animoAbrir(_animoEnCurso)">‹</button><span class="per-gota" aria-hidden="true">${ic('droplet',18)}</span><span>En mi periodo</span></div>
    <div class="per-q">¿Cómo lo llevas hoy?</div>
    <div class="per-s">Marca todo lo que sientas y ajustamos tu entreno de hoy.</div>
    <div class="per-chips" role="group" aria-label="Cómo lo llevas hoy">${chips}</div>
    <div class="per-priv">${ic('lock',15)}<span>Esto solo lo ve la app. Tu coach no.</span></div>
    <button type="button" class="btn bp bfull per-go" onclick="periodoListo()">${_animoEnCurso?'Ajustar mi entreno':'Empezar mi entreno'}</button>`;
  document.getElementById('an-saltar').hidden=true;
  periodoPintarChips();
}
function periodoPintarChips(){
  document.querySelectorAll('#an-body .per-chip').forEach(b=>{
    const on=_periodoSel.indexOf(b.dataset.sint)>=0;
    b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false');
  });
}
function periodoChip(id){ _periodoSel=periodoTocar(_periodoSel,id); periodoPintarChips(); }
function periodoListo(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c) return;
  setTodaySint(c.id,_periodoSel);
  _animoAplicar('periodo');
}
function animoElegir(mood){
  if(mood==='periodo'&&typeof PERIODO_SINTOMAS!=='undefined'&&typeof periodoTocar==='function'){ periodoPaso(); return; }
  _animoAplicar(mood);
}
function _animoAplicar(mood){
  cm('m-animo');
  if(typeof _gmIsEmbedded==='function'&&_gmIsEmbedded()&&typeof gmPickMood==='function'){ gmPickMood(mood); return; }
  CUR.todayExpanded=(CUR.activeRoutine&&CUR.activeRoutine.id)||null;   // pickMood repinta «Hoy» ya abierto
  pickMood(mood);
  _bajarAlEntreno();
}
function animoSaltar(){
  cm('m-animo');
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c) return;
  localStorage.setItem(moodSkipKey(c.id),'1');
  if(typeof _gmIsEmbedded==='function'&&_gmIsEmbedded()) return;      // «Ahora no»: ya estaba entrenando
  _expandirEntreno(c);
}
function renderClientToday(client, overrideRoutine){
  const con=document.getElementById('cn-today-body');
  // F2 sub-3: si el guiado embebido está montado con un timer vivo (descanso/HIIT/isométrico),
  // NO re-renderizar "Hoy" — el poll en vivo de 15s (que refresca cuando el coach cambia el
  // plan) no debe cortar la serie en curso. El refresco entra en el próximo render sin timer.
  // Reorden/ánimo NO pasan por aquí para re-render (llaman gmRebuild aparte), así que siguen ágiles.
  if(typeof _gmIsEmbedded==='function'
     && _gmIsEmbedded() && typeof _gmLiveTimer==='function' && _gmLiveTimer()) return;
  // F2: devolver #guided-mode a su sitio de overlay ANTES de tocar con.innerHTML (si estaba
  // embebido, es hijo de `con` y un innerHTML='' lo borraría del DOM). Cada render decide
  // de nuevo si embebe. Guard typeof por si app-6 (donde vive) aún no cargó.
  if(typeof _gmCaptureHome==='function'){ _gmCaptureHome(); gmRestoreOverlayHome(); }
  renderTodayHead(client);
  // 🔔 Recordatorio de notificaciones (2026-07-11): antes se pintaba UNA vez (4s tras login);
  // ahora en cada render de Hoy, para que persista si el permiso sigue en 'default'. La propia
  // renderPushNudge decide (permiso/snooze/_pushCtx) — barato y sin efectos si no aplica.
  // DÍA 1 (variante C): quien no ha empezado NI UN entreno ve una portada y nada más. Las tarjetas
  // secundarias se apagan enteras — no compiten con lo único que tiene que pasar hoy. En cuanto
  // exista una sesión (aunque sea parcial) esto es false y «Hoy» vuelve a ser lo de siempre.
  const _dia1 = (typeof firstSessionMode==='function')
    && firstSessionMode((typeof DB!=='undefined'&&DB.history&&DB.history[client.id])||[]);
  // OJO: apagar con `display:none` obliga a ENCENDER de vuelta. Sin esta restauración, al terminar
  // el primer entreno la portada se apaga pero hábitos/coach/novedades quedaban invisibles el resto
  // de la sesión (lo cazó `_verify-firstrun` D5 antes de salir de aquí).
  const _DIA1_OFF=['cn-push-nudge','cn-habfila','cn-habits','cn-meals','cn-coach-card','cn-med-due','cn-deload','cn-missday','cn-news','cn-today-upsell','cn-cmty-nudge','cn-share','qw-entry'];
  // 🔴 `qw-entry` NO se vacía: su contenido es ESTÁTICO (vive en index.html) y nadie lo vuelve a
  // pintar. Vaciarlo lo destruye para el resto de la sesión — al terminar su PRIMER entreno la
  // persona se quedaba con una píldora en blanco, y encima pulsable (`openQuickWorkouts`), justo
  // en el momento que más importa. Los demás los repinta su render en cada pasada, así que ahí
  // vaciar sí protege de contenido viejo. Ocultar basta para los dos casos.
  const _DIA1_ESTATICOS=['qw-entry'];
  _DIA1_OFF.forEach(id=>{ const e=document.getElementById(id); if(!e) return;
    if(_dia1){ if(_DIA1_ESTATICOS.indexOf(id)===-1)e.innerHTML=''; e.style.display='none'; }
    else if(e.style.display==='none'){ e.style.display=''; } });
  // 🔴 LA PORTADA DEL DÍA 1 SE VACÍA AQUÍ, ARRIBA DE LOS `return`. `renderFirstRun` decide sola si
  // aplica y limpia `#cn-firstrun` al entrar — pero se la llama al FINAL (`:~964`, después de elegir
  // la rutina del día), así que los tres `return` de más abajo la SALTABAN: sin rutinas, «ya
  // entrenaste hoy» y descanso dejaban en pantalla la portada del render anterior.
  // Medido (Lucas QA, hallazgo A de la auditoría de v507): al terminar su PRIMER entreno la persona
  // se quedaba con 933 chars y 326 px de portada — «Hoy empiezas con el primero», la promesa falsa
  // «lo demás aparece cuando termines este» y el botón «Empezar mi primer entreno →» VIVO y
  // recibiendo el toque— encima de la tarjeta «¡Ya entrenaste hoy!».
  // Es la clase del `return` prematuro de v506 y del D5 de v403: **el limpiador vivía por debajo de
  // la puerta por la que se sale**. Vaciar aquí es seguro porque quien la pinta corre después.
  // Candado: D7 en `_verify-firstrun.mjs` (D4 no lo cazaba: usa sesión PARCIAL, que no dispara
  // ningún `return` y por eso sí llegaba a `renderFirstRun`).
  const _fr=document.getElementById('cn-firstrun'); if(_fr)_fr.innerHTML='';
  // 🟠 Período de gracia (v528): va ARRIBA de los `return` (sale también en descanso y sin
  // rutinas) y SIN el gate de `_dia1` — es el estado de su cuenta, no un aviso que compita.
  if(typeof renderGraceBand==='function')renderGraceBand(client);
  // ✉️ v735 · El mensaje de su coach: SIN el gate de `_dia1` — la persona nueva que no ha entrenado es
  //    justo a quien más se le escribe. Un fallo aquí nunca se lleva el entreno (lección F9).
  try{ if(typeof renderCoachNote==='function')renderCoachNote(client); }catch(e){ warn('AVI: mensaje del coach falló (no bloquea):',e&&e.message); }
  if(!_dia1 && typeof renderPushNudge==='function')renderPushNudge();
  // Self-heal del asesorado (v320): si ya dio permiso, re-suscribe forzado 1×/sesión (reintenta
  // si el intento de los 4s falló por la carrera del token). Guarded/idempotente.
  if(typeof ensureClientPush==='function')ensureClientPush();
  // 💧 Hábitos de hoy (v300): antes de los early-returns — la tarjeta también sale
  // en día de descanso y sin rutinas (el agua es diaria). Guard por caché vieja.
  if(!_dia1 && typeof renderHabitsCard==='function')renderHabitsCard(client);
  if(!_dia1 && typeof renderMealsToday==='function')renderMealsToday(client);
  // v828 · la fila «Agua, pasos y comida»: otra vez DESPUÉS de la comida (la de `renderHabitsCard` la vio sin pintar).
  if(!_dia1 && typeof renderHoyFila==='function')renderHoyFila(client);
  // 🧠 Coach Inteligente (v352): 1 insight priorizado (récord/racha/inactividad/…). Antes de los
  // early-returns → sale también en descanso y sin rutinas. Guard por caché vieja.
  if(!_dia1 && typeof renderDeloadCard==='function')renderDeloadCard(client);
  if(!_dia1 && typeof renderCoachCard==='function')renderCoachCard(client);
  // 📏 Volver a medirse (v567, decisión del PO): 8 semanas, avisando una semana antes.
  //    Antes de los early-returns — medirse no depende de si hoy toca entrenar.
  if(!_dia1 && typeof renderMedDueCard==='function')renderMedDueCard(client);
  // 🔁 Día que se corrió (v368, idea Camilo 2026-07-17): rutina de un día ya pasado esta
  // semana sin entrenar → tarjeta para recuperarla hoy o moverla en el plan. Recibe el
  // override para callarse cuando el asesorado ya está enfocado en un entreno concreto.
  if(!_dia1 && typeof renderMissedDayCard==='function')renderMissedDayCard(client, overrideRoutine);
  // 💚 Comparte AVI (v370): banner ocasional de crecimiento orgánico, solo tras engagement real.
  // 🌐 Comunidad — la puerta (A2, adopción 2026-07-25): invita a activar el perfil a quien nunca
  // lo hizo Y ya tiene gente a quien ver. Va ANTES del banner de compartir a propósito: si esta
  // sale, aquel cede el turno (dos pedidos apilados en la misma pantalla se anulan entre sí).
  // F9: NADA de comunidad puede impedir que se pinte el entreno. Estas dos tarjetas corren ANTES
  // del cuerpo de «Hoy» y leen datos de localStorage que pueden venir corruptos; un throw aquí
  // dejaba la pantalla sin entreno. El fallo se traga a propósito (la tarjeta simplemente no sale).
  try{
    if(!_dia1 && typeof renderCommunityNudge==='function')renderCommunityNudge(client);
    if(!_dia1 && typeof renderShareBanner==='function')renderShareBanner(client);
  }catch(_e){ if(typeof warn==='function')warn('tarjetas de comunidad en Hoy:', _e&&_e.message); }
  // ✨ Novedades (v302): una vez por tanda, descartable.
  if(!_dia1 && typeof renderNewsCard==='function')renderNewsCard();
  renderCoachUpsell(client);
  const routines=client.routines||[];
  if(!routines.length){_todayOrder(false);con.innerHTML='<div class="noroutine"><div class="ic-circle">'+(typeof aviIcon==='function'?aviIcon('clipboard',22):'📋')+'</div><div style="font-size:14px;font-weight:700;color:var(--gt);margin-bottom:6px">Tu plan aún está en preparación</div><div style="font-size:12px;color:var(--t2);margin-bottom:14px">Tu coach está personalizando tu rutina. Mientras tanto, puedes enviarle un mensaje.</div><button class="btn bp bsm" onclick="cnTab(\'cn-messages\',document.getElementById(\'tab-msgs\'))">Ir a mensajes →</button></div>';return}
  // ✅ "Ya entrenaste hoy" (v366, fix v367): si ya TERMINÓ un entreno hoy (CUALQUIER rutina
  // finalizada — el lunes de pierna pudo finalizar la de espalda), colapsamos el entrenamiento en una
  // tarjeta compacta para que agua/pasos queden a la mano sin scrollear. CLAVE DEL FIX: exige sesión
  // FINALIZADA (finishedAt), NO una parcial en curso — el auto-guardado parcial (1ª serie) NO debe
  // disparar la tarjeta, o cambiar ánimo/reordenar/dolor/poll del coach (que re-renderizan a media
  // sesión) le pisarían el entreno en curso. NO aplica con override ("quiere entrenar esa") ni con
  // "Entrenar otra vez" (CUR.trainAgain). Va DESPUÉS del no-hay-rutinas y ANTES del descanso.
  if(typeof finishedTrainingToday==='function' && !overrideRoutine && !CUR.trainAgain && finishedTrainingToday(DB.history[client.id],new Date())){
    _todayOrder(false,true);
    con.innerHTML=_trainedTodayCardHTML(client);
    return;
  }
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const today=days[new Date().getDay()];
  CUR.todayRenderedDay=today;
  const autoR=routines.find(r=>r.day===today)||routines.find(r=>r.day==='Libre');
  let baseR=overrideRoutine||autoR;
  const isOverride=!!overrideRoutine;
  // 🔴 FESTIVO (v515, regla de Camilo: «no trabajo sábados ni domingos ni festivos»). El coach
  // ACOMPAÑA las sesiones en su gimnasio, así que un festivo no hay entreno acompañado.
  // Se entra por la MISMA puerta que el día de descanso —se anula `baseR` y cae en el `if(!baseR)`
  // de abajo— y NO por un `return` nuevo: v508 costó un defecto en producción por abrir una
  // salida por encima de la limpieza que vive más abajo (`_todayOrder`). Aquí no se abre ninguna.
  // ⚠️ Si el asesorado eligió a mano otra rutina (`overrideRoutine`), manda su decisión: el
  // festivo apaga la programación automática, no le prohíbe entrenar si él quiere.
  // 🔴 v742 · y SOLO para quien entrena con el coach (`clientHasCoach`). Una cuenta sin entrenador no depende del horario
  // del gimnasio: antes, quien se registraba sola y su lunes caía festivo perdía ese día y leía «tu entrenador no
  // acompaña sesiones» sin tener entrenador (Fable, 10-nov).
  const _conCoach=typeof clientHasCoach!=='function'||clientHasCoach(client);
  const _festivoHoy=(_conCoach&&!isOverride&&typeof nombreFestivoCO==='function')?nombreFestivoCO(new Date()):null;
  if(_festivoHoy)baseR=null;
  // Recordamos la rutina mostrada para que el ánimo (pickMood/animoElegir)
  // re-renderice SIN perder la selección manual (ej. abrir una rutina de otro día).
  CUR.todayOverride=overrideRoutine||null;
  // v791: y en el teléfono, para que sobreviva a que el sistema cierre la app (ver `todayPickRecord`, avi-core).
  _todayPickSave(client,overrideRoutine,autoR,_conCoach&&typeof nombreFestivoCO==='function'&&!!nombreFestivoCO(new Date()));
  // Si el usuario reordenó/sustituyó hoy, usamos su copia de trabajo (misma rutina) para
  // que los cambios sobrevivan a los re-render (mood, etc.). El plan guardado no se toca.
  // v538: si dejó un reorden de HOY sin confirmar (y la app se recargó por una actualización,
  // por cerrarla o porque el sistema mató la pestaña), se recupera ANTES de pintar.
  if(baseR&&typeof restoreTodayWorkIfAny==='function')restoreTodayWorkIfAny(baseR);
  if(baseR&&CUR.todayWorking&&CUR.todayWorking.id===baseR.id)baseR=CUR.todayWorking;
  // v730: si el plan cambió por debajo (el coach reordenó o cambió ejercicios), los kilos de la vez
  // pasada se van con SU ejercicio antes de pintar. Sobre la rutina BASE, antes del ánimo.
  if(baseR)remapSessionKeysToOwners(baseR,client.id);
  if(!baseR){
    _todayOrder(false);
    // 🔴 DÍA 1 SIN ENTRENO HOY (v531). El plan va de lunes a viernes, así que quien se registra
    // sábado, domingo o festivo —el 43 % de los días— veía como PRIMERA pantalla de su vida en la
    // app un banner que le dice que hoy no entrene. Aquí la portada le dice CUÁNDO empieza y con
    // qué, y SUSTITUYE al banner: apilar los dos se contradice. Si no hay próximo día en 7,
    // devuelve false y manda el banner de siempre — antes una fecha falsa, ninguna.
    // ⚠️ Va DENTRO de esta rama, no en un `return` nuevo por encima: v508 costó un defecto en
    // producción por abrir una salida por encima de la limpieza (`_todayOrder`), que ya corrió.
    if(typeof renderFirstRun==='function' && renderFirstRun(client, null, {festivo:_festivoHoy})){
      con.innerHTML='';
      return;
    }
    // Mismo banner, dos textos. El del festivo DICE cuál es —«hoy es festivo» a secas se lee como
    // una excusa de la app— y deja claro que no se le está contando como entreno perdido, que es
    // justo la duda que tendría alguien que ve su lunes de pierna desaparecer.
    const _tit=_festivoHoy?`Hoy es festivo: ${esc(_festivoHoy)}`:'Hoy es tu día de descanso';
    const _sub=_festivoHoy
      ?'El gimnasio no abre con tu entrenador hoy, así que esta sesión no cuenta como perdida. Nos vemos el próximo día de tu plan.'
      :'El descanso es parte del entrenamiento. Hoy tu cuerpo repara y crece — regresa mañana listo para rendir.';
    con.innerHTML=`<div class="avi-restbnr"><div class="rb-bg" style="background-image:url('${aviRestPhoto(client.sex)}')"></div><div class="rb-ov"></div><div class="rb-in">
      <div style="color:#fff;opacity:.92">${typeof aviIcon==='function'?aviIcon(_festivoHoy?'calendar':'moon',34):(_festivoHoy?'📅':'💤')}</div>
      <div class="rb-title">${_tit}</div>
      <div class="rb-sub">${_sub}</div>
      <button class="btn bp bsm" style="margin-top:6px" onclick="cnTab('cn-routines',document.querySelectorAll('.cntab')[1])">Ver todas mis rutinas →</button>
    </div></div>`;
    return;
  }
  // Check-in diario: si el asesorado ya marcó cómo se siente hoy, la rutina se
  // adapta (avi-core.applyMood, regla universal). Si no, mostramos el selector.
  // Guard de caché: si avi-core.js está viejo (sin applyMood), degradamos sin
  // check-in en vez de romper toda la vista de "Hoy".
  const _moodOK=(typeof applyMood==='function'&&typeof MOOD_STATES!=='undefined');
  const _mood=_moodOK?getTodayMood(client.id):'';
  const _adapted=_mood?applyMood(baseR,_mood,moodOpts(client)):null;
  const todayR=_adapted||baseR;
  prepareTodaySession(todayR); // reset diario + reubicar dropsets huérfanos
  // «Entrenar otra vez» (v642): la limpieza se ejecuta AQUÍ, donde ya se sabe cuál es la rutina de
  // hoy de verdad, y se consume de una sola vez para que un repintado posterior (el poll de 15 s,
  // un cambio de ánimo) no vuelva a borrar lo que la persona acabe de marcar en la 2ª sesión.
  // Va DESPUÉS de `prepareTodaySession` a propósito: ese sella la fecha del día, y si se hiciera
  // antes, el reset diario podría acuñar sesión encima de la que acabamos de acuñar.
  if(CUR.trainAgainWipe){
    CUR.trainAgainWipe=false;
    _wipeSessionFlags(todayR);
    startNewSession(todayR.id);
  }
  // F5b (2026-07-06): la lista clásica se RETIRÓ. El guiado embebido es la única vista;
  // si no puede embeber (throw por SW/index desincronizado), tarjeta de error con
  // Reintentar — NUNCA pantalla en blanco (blindaje F4, adaptado).
  CUR.activeRoutine=todayR;
  // Portada del día 1 (variante C): se pinta ANTES del entreno y decide ella sola si aplica.
  if(typeof renderFirstRun==='function') renderFirstRun(client, todayR);
  _todayOrder(true); // v313: el entreno arriba del pliegue
  // ── El entreno llega COLAPSADO hasta que toque «Empezar» (v447) ────────────────────────
  // Medido: «Hoy» eran 5,6 pantallas y el entreno el 79%. Ver `workoutStartCollapsed` en
  // avi-core para el porqué y para el candado de la sesión en curso.
  if(typeof workoutStartCollapsed==='function' && workoutStartCollapsed({
      expanded: CUR.todayExpanded===todayR.id,
      hasProgress: _todayHasProgress(todayR),
      isOverride: isOverride,
      trainAgain: !!CUR.trainAgain })){
    // v503 · dirección B: el arranque del entreno SUBE a la cabecera y se funde con el saludo y
    // la racha en el héroe esmeralda. Solo cuando hay un héroe que pintar y el día 1 no manda:
    // la portada de quien nunca ha entrenado tiene su propia primera pantalla y las dos no
    // pueden ocupar la misma. Sin héroe (rutina sin ejercicios) queda la tarjeta de arranque.
    const _heroOK=!_dia1 && typeof todayHeroModel==='function' && !!todayHeroModel(todayR);
    renderTodayHead(client, _heroOK?todayR:null, isOverride);
    // v780: con héroe, el día que se corrió vive en «¿Otra cosa hoy?». La tarjeta ya se pintó (y el tope de avisos
    // ya la contó, en _todayOrder): se apaga y el tope se recalcula, para no esconder otro aviso por una que no está.
    if(_heroOK){ const _md=document.getElementById('cn-missday'); if(_md&&_md.innerHTML){ _md.innerHTML=''; if(typeof _applyTodayCap==='function')_applyTodayCap(); } }
    // v632: con la portada del día 1 pintada, la tarjeta de arranque repetía el mismo entreno y
    // otro «Empezar» justo debajo. La portada YA es el arranque (su botón abre el entreno).
    const _fr=document.getElementById('cn-firstrun');
    const _portada=!!(_dia1&&_fr&&_fr.innerHTML.trim());
    con.innerHTML=(_heroOK||_portada)?'':_startCardHTML(client,todayR);
    return;
  }
  con.innerHTML='';
  try{ if(typeof openGuidedEmbedded==='function' && openGuidedEmbedded(todayR)) return; }
  catch(err){ console.error('[AVI] el guiado embebido lanzó', err); }
  con.innerHTML=`<div class="card" style="text-align:center;padding:26px 18px">
    <div class="ic-circle">${typeof aviIcon==='function'?aviIcon('repeat',22):'🔄'}</div>
    <div style="font-size:14px;font-weight:700;color:var(--t1);margin-bottom:6px">No pudimos cargar tu entrenamiento</div>
    <div style="font-size:12px;color:var(--t2);margin-bottom:14px;line-height:1.5">Suele resolverse recargando la app. Tus datos están a salvo.</div>
    <button class="btn bp bsm" onclick="location.reload()">Recargar la app</button>
  </div>`;
}

// ── Check-in diario "¿cómo te sientes hoy?" ──
// El ánimo se guarda por asesorado y por día (localStorage). La lógica de
// adaptación vive en avi-core.applyMood (testeable); aquí solo UI + estado.
function _moodDay(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function moodKey(cid){return 'mood_'+cid+'_'+_moodDay();}
function moodAlertKey(cid){return 'moodalert_'+cid+'_'+_moodDay();}
function getTodayMood(cid){return localStorage.getItem(moodKey(cid))||'';}
function setTodayMood(cid,m){localStorage.setItem(moodKey(cid),m);}
// v789 · «Saltar y empezar»: no se vuelve a preguntar al tocar Empezar en todo el día.
function moodSkipKey(cid){return 'moodskip_'+cid+'_'+_moodDay();}
function animoSaltadoHoy(cid){return !!localStorage.getItem(moodSkipKey(cid));}
function clearTodayMood(cid){localStorage.removeItem(moodKey(cid));localStorage.removeItem(moodSkipKey(cid));}
// v823 · los síntomas del periodo que marcó hoy («colicos,energia»). Quedan SOLO en este teléfono: al historial (que lee
// el coach) va `moodParaHistorial`, que nunca escribe «periodo».
function moodSintKey(cid){return 'moodsint_'+cid+'_'+_moodDay();}
function getTodaySint(cid){return (typeof periodoSintomas==='function')?periodoSintomas(localStorage.getItem(moodSintKey(cid))||''):[];}
function setTodaySint(cid,l){localStorage.setItem(moodSintKey(cid),(l||[]).join(','));}
function moodDeHoyParaHistorial(cid){
  const m=(typeof getTodayMood==='function'?getTodayMood(cid):'')||'';
  return (typeof moodParaHistorial==='function')?moodParaHistorial(m,getTodaySint(cid)):(m==='periodo'?'':m);
}
// Lo que `applyMood` necesita para el periodo: los síntomas, el catálogo (la versión sin salto), las zonas de la
// persona y las piezas de movilidad que SÍ se le pueden sumar (las que chocan con una zona no entran, y así la línea
// no promete «movilidad» si no queda ninguna).
function moodOpts(client){
  const o={sex:client.sex};
  if(getTodayMood(client.id)!=='periodo') return o;
  const lim=(typeof limitationsFor==='function')?limitationsFor(client,Date.now()).keys:null;
  o.sint=getTodaySint(client.id);
  o.lib=DB.exercises||[];
  o.lim=lim;
  if(typeof PERIODO_MOVILIDAD!=='undefined'&&typeof findWarmupEx==='function'){
    o.movilidad=PERIODO_MOVILIDAD.filter(id=>{ const p=findWarmupEx(id); return !!p&&!(lim&&lim.length&&typeof warmupContraindicated==='function'&&warmupContraindicated(p,lim)); });
  }
  return o;
}

// Identidad de color por estado (solo presentación; la lógica vive en core).
// Usa los tokens de marca para adaptarse a claro/oscuro; el periodo lleva un
// rosa propio (rgba) porque no hay token y así funciona en ambos temas.
const MOOD_COLORS={
  bien:    ['var(--g2)','var(--gl)'],
  energia: ['var(--or)','var(--orl)'],
  cansado: ['var(--bl)','var(--bll)'],
  estres:  ['var(--yl)','var(--yll)'],
  periodo: ['#E0668A','rgba(224,102,138,.14)'],
  dolor:   ['var(--rd)','var(--rdl)'],
};
function moodChooserHtml(client,fnName){
  const fn=(fnName==='gmPickMood'||fnName==='animoElegir')?fnName:'pickMood'; // allowlist: el nombre viaja a onclick
  const opts=MOOD_STATES.filter(m=>!m.femaleOnly||client.sex==='F');
  const btns=opts.map(m=>{
    const [mc,mct]=MOOD_COLORS[m.id]||['var(--g2)','var(--gl)'];
    // v666 · el ícono de la MARCA en blanco sobre el color del ánimo (modelo D); sin el módulo de
    //   íconos, el emoji de siempre. `m.id` sale de MOOD_STATES (lista cerrada), nunca del usuario.
    const ic=(typeof aviIcon==='function'&&typeof AVI_ICONS!=='undefined'&&m.icon&&AVI_ICONS[m.icon])?aviIcon(m.icon,26):'';
    return `<button class="mood-btn" style="--mc:${mc};--mct:${mct};--ms:var(--mood-${m.id})" onclick="${fn}('${m.id}')" aria-label="${esc(m.label)}"><span class="mood-emoji${ic?' mood-ic':''}">${ic||m.emoji}</span><span class="mood-lbl">${esc(m.label)}</span></button>`;
  }).join('');
  return `<div class="checkin-card"><div class="checkin-q">¿Cómo te sientes hoy?</div><div class="checkin-sub">Ajustamos tu entrenamiento a cómo amaneciste.</div><div class="mood-grid">${btns}</div></div>`;
}
function pickMood(mood){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  setTodayMood(c.id,mood);
  renderClientToday(c,CUR.todayOverride);
  const today=document.getElementById('cn-today');if(today)today.scrollTop=0;
  // Estados que requieren avisar al coach (hoy: dolor). La verdad vive en
  // avi-core.applyMood (adapt.flagCoach) → si mañana otro estado lo activa,
  // esto lo respeta sin tocar nada aquí.
  const flagCoach=applyMood({},mood,{}).adapt.flagCoach;
  if(flagCoach){
    notifyCoachMood(c);
    // El texto no promete un aviso que no se manda cuando el que entrena es el propio coach.
    toast((typeof COACH_SELF!=='undefined'&&COACH_SELF)
      ? '🩺 Anotado. Ajustamos tu rutina — cuídate hoy.'
      : '🩺 Le avisamos a tu coach. Cuídate hoy.');
  } else {
    toast('✓ Ajustamos tu rutina a cómo te sientes');
  }
}
// Aviso real al coach cuando el cliente reporta dolor: crea un mensaje en el
// hilo (mismo camino que sendClientMsg) + push al coach ('_coach'). Guard por
// día para no spamear si el cliente cambia/re-marca el estado.
function notifyCoachMood(client){
  const cid=client.id;if(!cid)return;
  // 🔴 Entrenando el propio coach no hay a quién avisar: el mensaje iba a SU fila y el panel solo
  // lee hilos de filas de CLIENTE, así que se perdía (bug reportado por el PO). Su estado sale en
  // la tarjeta «Mi entrenamiento» del Inicio.
  if(typeof COACH_SELF!=='undefined'&&COACH_SELF)return;
  if(localStorage.getItem(moodAlertKey(cid)))return; // ya avisamos hoy
  localStorage.setItem(moodAlertKey(cid),'1');
  const name=client.name||'Tu asesorado';
  const text='🩺 '+name+' marcó que hoy entrena con dolor o molestia. Su rutina se ajustó a trabajo suave, sin carga. Conviene que lo revises.';
  if(!DB.msgs[cid])DB.msgs[cid]=[];
  DB.msgs[cid].push({from:'client',text,date:new Date().toISOString(),system:true});
  svNow('ax_m',DB.msgs);
  pushToClient('_coach','🩺 '+name+' tiene dolor hoy',text.length>80?text.slice(0,77)+'…':text,{type:'message',chatId:cid,tag:'avi-chat-coach'});
}

// ── Coach Inteligente: tarjeta de insight en "Hoy" (Capa B, v352) ──
// Lee el insight priorizado de avi-core.coachInsight (motor de REGLAS puro) y lo pinta como una
// tarjeta ligera. "Entendido" silencia ese tipo por unos días — localStorage por asesorado+tipo,
// LOCAL a propósito (no sincroniza: es preferencia efímera de UI, no dato del asesorado).
const _INSIGHT_MUTE_DAYS={inactivo:2,record:2,racha:3,adaptacion:5,deload:21,peso:5,agua:3};
function _coachMuteKey(cid,type){return 'coachmute_'+cid+'_'+type;}
function _coachMuteMap(cid){
  const m={};
  Object.keys(_INSIGHT_MUTE_DAYS).forEach(t=>{const v=parseInt(localStorage.getItem(_coachMuteKey(cid,t)));if(v)m[t]=v;});
  return m;
}
function dismissCoachInsight(type){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c||!type)return;
  const days=_INSIGHT_MUTE_DAYS[type]||3;
  localStorage.setItem(_coachMuteKey(c.id,type),String(Date.now()+days*86400000));
  renderCoachCard(c); // se oculta o muestra el siguiente insight
}
// 🍃 SEMANA DE DESCARGA (v434) — la asesorada tiene que saber POR QUÉ tiene menos series esta
// semana. Sin esto lo lee como un error de la app o como que la están descuidando. Va ARRIBA del
// entreno a propósito: explica el plan que está a punto de hacer, no es una invitación (R1.6).
function renderDeloadCard(client){
  const el=document.getElementById('cn-deload'); if(!el)return;
  el.innerHTML='';
  if(typeof deloadCardText!=='function')return;
  const t=deloadCardText(client,Date.now());
  if(!t)return;
  const ic=typeof aviIcon==='function'?aviIcon('wind',20):'🍃';
  el.innerHTML=`<div class="card" data-deload="1" style="padding:14px 15px;margin-bottom:12px;background:var(--yll);border-left:3px solid var(--yl)">
    <div style="display:flex;align-items:flex-start;gap:10px">
      <div style="color:var(--ylt);flex:0 0 auto;margin-top:1px">${ic}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:14px;font-weight:800;color:var(--t1);margin-bottom:3px">${esc(t.title)}</div>
        <div style="font-size:12.5px;color:var(--t2);line-height:1.55">${esc(t.msg)}</div>
      </div>
    </div>
  </div>`;
}

// ── v735 · EL MENSAJE DE SU COACH EN «HOY» ─────────────────────────────────────────────────────
// Lo escribe el coach desde su ficha o a un grupo (`sendCoachNote`). Lo que se pinta lo decide
// `coachNoteToShow` (avi-core, PURA): el más reciente, 14 días, si no lo apartó. «Entendido» y el
// botón lo apartan en ESTE teléfono (ax_cnote_seen_<id>); el mensaje sigue en su hilo.
function _cnoteSeen(cid){ try{ return +localStorage.getItem('ax_cnote_seen_'+cid)||0; }catch(e){ return 0; } }
function coachNoteSeen(cid){
  try{ localStorage.setItem('ax_cnote_seen_'+cid,String(Date.now())); }catch(e){}
  const el=document.getElementById('cn-coach-note'); if(el)el.innerHTML='';
  if(typeof _applyTodayCap==='function')_applyTodayCap();
}
function renderCoachNote(client){
  const el=document.getElementById('cn-coach-note'); if(!el)return;
  el.innerHTML='';
  if(!client||!client.id||typeof coachNoteToShow!=='function')return;
  const n=coachNoteToShow((DB.msgs&&DB.msgs[client.id])||[],_cnoteSeen(client.id),Date.now());
  if(!n)return;
  const coach=(typeof coachNameForClient==='function'&&coachNameForClient())||'';
  const cid=esc(client.id);
  // v825 · si responde a un entreno: «Andrés te respondió · sobre tu entreno de ayer», y «Responderle» abre el chat.
  const sobre=(n.ses&&typeof respSobreEntreno==='function')?respSobreEntreno((DB.history||{})[client.id]||[],n.ses,Date.now()):'';
  const titulo=n.ses?`${coach?esc(coach)+' te respondió':'Tu coach te respondió'} · ${esc(sobre)}`:(coach?'Mensaje de '+esc(coach):'Mensaje de tu coach');
  const cta=n.ses?`<button class="btn bp bsm" onclick="coachNoteResponder('${cid}')" style="flex:1;min-height:44px">Responderle</button>`
    :n.cta?`<button class="btn bp bsm" onclick="coachNoteGo('${cid}','${escJs(n.cta)}')" style="flex:1;min-height:36px">${esc(n.ctaLabel)}</button>`:'';
  el.innerHTML=`<div class="card" data-cnote="1"${n.ses?' data-cnote-ses="1"':''} style="padding:14px 15px;margin-bottom:12px;border-left:3px solid var(--g)">
    <div style="font-size:12px;font-weight:700;color:var(--gt);margin-bottom:6px">${typeof aviIcon==='function'?aviIcon('chat',14):'✉️'} ${titulo}</div>
    <div style="font-size:13.5px;color:var(--t1);line-height:1.55;white-space:pre-line;overflow-wrap:anywhere">${esc(n.text)}</div>
    <div style="display:flex;gap:8px;margin-top:12px">${cta}<button class="btn bg bsm" onclick="coachNoteSeen('${cid}')" style="${cta?'':'flex:1;'}min-height:36px">Entendido</button></div>
  </div>`;
}
// v825 · «Responderle»: la respuesta del coach a su entreno se contesta en el chat. Se aparta de «Hoy» (ya la leyó).
function coachNoteResponder(cid){
  coachNoteSeen(cid);
  cnTab('cn-messages',_cnTabEl('cn-messages'));
}
// El botón lo lleva a HACERLO, no a leer más. Primero se aparta (ya lo atendió).
function coachNoteGo(cid,cta){
  coachNoteSeen(cid);
  if(cta==='datos'){ cnTab('cn-profile',_cnTabEl('cn-profile')); if(typeof perfilAbrir==='function')perfilAbrir('datos'); return; }
  if(cta==='app'){ cnTab('cn-history',_cnTabEl('cn-history')); return; }
  const fr=document.getElementById('cn-firstrun');
  const dest=(fr&&fr.innerHTML.trim())?fr:document.getElementById('cn-today-body');
  if(dest&&dest.scrollIntoView)dest.scrollIntoView({behavior:'smooth',block:'start'});
}
function renderCoachCard(client){
  const el=document.getElementById('cn-coach-card');if(!el)return;
  const cid=client&&client.id;
  if(typeof coachInsight!=='function'||!cid){el.innerHTML='';return;} // guard caché vieja de avi-core
  // v353: pasamos peso (bodyweight) y meta de agua para las señales finas. Guard typeof:
  // _waterGoalFor vive en app-5; si aún no cargó, agua cae a waterGoalGlasses(peso) en core.
  const _bw=(DB.bodyweight&&DB.bodyweight[cid])||[];
  const _wg=(typeof _waterGoalFor==='function')?_waterGoalFor(client):undefined;
  const ins=coachInsight(client,(DB.history&&DB.history[cid])||[],(DB.prs&&DB.prs[cid])||{},Date.now(),{isFree:premiumLocked(client),muted:_coachMuteMap(cid),bw:_bw,waterGoal:_wg});
  if(!ins){el.innerHTML='';return;} // sin señal (o todas silenciadas) → la tarjeta desaparece sola
  const ic=typeof aviIcon==='function'?aviIcon(ins.icon,20):'';
  // El cta solo llega en insights premium (deload); premium sí tiene chat → coherente.
  const ctaBtn=(ins.cta&&ins.cta.action==='msgs')
    ?`<button class="btn bp bsm" onclick="cnTab('cn-messages',document.getElementById('tab-msgs'))" style="flex:1;min-height:36px">${esc(ins.cta.label)}</button>`
    :'';
  el.innerHTML=`<div class="card" data-insight="${esc(ins.type)}" style="padding:14px 15px;margin-bottom:12px">
    <div style="display:flex;align-items:flex-start;gap:10px">
      <div style="color:var(--g2);flex:0 0 auto;margin-top:1px">${ic}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:14px;font-weight:800;color:var(--t1);margin-bottom:3px">${esc(ins.title)}</div>
        <div style="font-size:12.5px;color:var(--t2);line-height:1.5">${esc(ins.msg)}</div>
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-top:11px">${ctaBtn}<button class="btn bg bsm" onclick="dismissCoachInsight('${escJs(ins.type)}')" style="${ins.cta?'':'flex:1;'}min-height:36px">Entendido</button></div>
  </div>`;
}

// ══════════════════ DÍA QUE SE CORRIÓ — recuperar / mover (v368) ══════════════════
// Idea de Camilo 2026-07-17 (híbrido elegido por él): si una rutina de un día YA PASADO de
// esta semana quedó sin entrenar, ofrecerle (1) "Entrenar hoy" = abrirla como override (el
// plan NO se toca), (2) "Mover a hoy en mi plan" = swap de días + sync a su fila, (3) "Hoy no"
// = mute por-rutina-por-semana (local). El motor (weeklyMissed) es puro en avi-core.
function _missMuteMap(cid){ try{ return JSON.parse(localStorage.getItem('ax_missmute_'+cid))||{}; }catch(e){ return {}; } }
function _missMuteSet(cid,rid){
  const map=_missMuteMap(cid);
  map[rid]=(typeof weekStartTs==='function')?weekStartTs(new Date()):Date.now();
  try{ localStorage.setItem('ax_missmute_'+cid, JSON.stringify(map)); }catch(e){}
}
// ── BANDA DEL PERÍODO DE GRACIA (v528) ───────────────────────────────────────────────────────
// Hasta v527 el plan vencía y la app se apagaba el mismo día, sin aviso previo en la pantalla del
// asesorado. `MS_GRACE_DAYS` (avi-core) le da 7 días de margen; esta banda es la ÚNICA forma que
// tiene de enterarse de que está en ellos — sin banda, la gracia sería un muro corrido una semana.
// 🔴 Se pinta SIEMPRE que el estado sea `grace`: ni el modo día 1 ni el tope de tarjetas la tocan
//    (`cn-grace` no está en `_DIA1_OFF` ni en `TODAY_CARD_PRIORITY`, y `todayCardPlan` respeta lo
//    que no tiene puesto en la lista). Es a propósito: es estado de cuenta, no un aviso.
// 🔴 Nada de cifras de dinero aquí. El monto y la forma de pago los habla el coach — la app solo
//    dice qué pasa y abre la conversación.
// ── Y SU MITAD DE ANTES: EL RECORDATORIO DE RENOVACIÓN (v540) ────────────────────────────────
// Decisión del PO: el aviso le llega al ASESORADO, en los 3 días previos, SIN cifras y sin número
// de cuenta — abre el chat con su coach y ya. Vive en el MISMO contenedor que la banda de gracia
// y por la misma razón: es estado de cuenta, no un aviso que compita por atención (ni el modo día
// 1 ni el tope de tarjetas de v505 lo tocan). Son excluyentes por construcción — `renewalNotice`
// exige que falten días y `grace` que ya haya vencido—, así que un solo contenedor basta y no
// pueden apilarse dos bandas de plata en la misma pantalla.
// 🔒 Quién queda fuera está decidido en la función pura, no aquí: el coach, la cortesía (v539),
// el suspendido y el que nunca ha pagado.
// ── v734 · LOS ÚLTIMOS DÍAS DE SU MES DE AVI PRO ──────────────────────────────────────────────
// Solo los 5 últimos días (antes es ruido). Dice cuándo termina, qué CONSERVA y qué queda en pausa,
// para que el día que vuelve a Libre no encuentre las gráficas apagadas sin explicación (lección v564).
const PRO_TRIAL_BAND_DAYS = 5;
function renderTrialEndBand(client){
  const el=document.getElementById('cn-grace'); if(!el||typeof proTrialDaysLeft!=='function')return false;
  const d=proTrialDaysLeft(client);
  if(d==null||d>=PRO_TRIAL_BAND_DAYS)return false;
  const t = d===0 ? 'Hoy termina tu mes de AVI PRO' : (d===1 ? 'Mañana termina tu mes de AVI PRO' : 'Te quedan '+d+' días de AVI PRO gratis');
  el.innerHTML='<div class="gband gband-soft">'
    +'<div class="gband-t">'+esc(t)+'</div>'
    +'<div class="gband-s">Después sigues entrenando gratis: <b>tus rutinas y todo tu historial se quedan</b>. '
      +'Lo que queda en pausa son tus récords, las gráficas de progreso, las medidas, las fotos y tu plan de comida.</div>'
    +'<button class="gband-b" onclick="abrirPlanWhatsApp(\'pro\')">Seguir con AVI PRO</button>'
    +'</div>';
  return true;
}
// ── v770 · Y CUANDO YA TERMINÓ ───────────────────────────────────────────────────────────────────
// Al vencer, la banda de arriba se apaga (`proTrialDaysLeft` da null) y la de «Estás en AVI FREE» no es para
// un Libre (exige `clientIsChargeable`). Sin esta, la persona encontraba récords, gráficas y comida con
// candado sin una palabra (auditoría R23). Dos semanas después de terminar ya no sale: los candados se
// explican solos. 🔒 Sin cifras, como sus hermanas.
function renderTrialOverBand(client){
  const el=document.getElementById('cn-grace'); if(!el||typeof proTrialEndedDays!=='function')return false;
  const d=proTrialEndedDays(client);
  if(d==null||d>=PRO_TRIAL_OVER_BAND_DAYS)return false;
  const t = d===0 ? 'Hoy terminó tu mes de AVI PRO' : 'Terminó tu mes de AVI PRO';
  el.innerHTML='<div class="gband gband-soft">'
    +'<div class="gband-t">'+esc(t)+'</div>'
    +'<div class="gband-s">Ahora estás en AVI FREE: <b>tus rutinas y todo tu historial siguen aquí</b> y puedes seguir entrenando. '
      +'Quedan en pausa tus récords, las gráficas de progreso, las medidas, las fotos y tu plan de comida.</div>'
    +'<button class="gband-b" onclick="abrirPlanWhatsApp(\'pro\')">Seguir con AVI PRO</button>'
    +'</div>';
  return true;
}
function renderRenewBand(client){
  const el=document.getElementById('cn-grace'); if(!el)return false;
  if(typeof renewalNotice!=='function')return false;                  // guard caché vieja
  const n=renewalNotice(client);
  if(!n)return false;
  const fecha=new Date(n.dueTs).toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long'});
  const cuando = n.days===0 ? 'Tu plan llega hasta hoy'
    : (n.days===1 ? 'Tu plan se renueva mañana' : 'Tu plan se renueva en '+n.days+' días');
  el.innerHTML='<div class="gband gband-soft">'
    +'<div class="gband-t">'+esc(cuando)+'</div>'
    +'<div class="gband-s">Va hasta el <b>'+esc(fecha)+'</b>. '
      +(_gbandVia(client)==='whatsapp-pro'?'Renuévalo para seguir entrenando sin cortes.':'Habla con tu coach para renovarlo y seguir entrenando sin cortes.')+'</div>'
    +_gbandBoton(client)
    +'</div>';
  return true;
}
// v696 (R18): las TRES bandas de cuenta (por renovar, gracia y vencido) mandaban al chat con el coach,
// que un AVI PRO no tiene: el botón lo dejaba frente a un candado. La vía la decide `planRenewVia`
// (avi-core). 🔒 Sin cifras en ninguno de los dos caminos: el mensaje de WhatsApp tampoco las lleva.
function _gbandVia(client){ return (typeof planRenewVia==='function')?planRenewVia(client):'chat'; }
function _gbandBoton(client){
  return _gbandVia(client)==='whatsapp-pro'
    ? '<button class="gband-b" onclick="abrirPlanWhatsApp(\'renovar-pro\')">Renovar mi AVI PRO</button>'
    : '<button class="gband-b" onclick="cnTab(\'cn-messages\',document.getElementById(\'tab-msgs\'))">Hablar con mi coach</button>';
}

// ── Y SU TERCER TRAMO: EL PLAN YA VENCIÓ DEL TODO → AVI FREE (v564) ─────────────────────────
// Cumple la promesa que la web ya hacía por escrito («vuelves a AVI FREE y tu historial sigue
// ahí»). Hasta v563 este tramo no existía porque la persona no llegaba a verlo: no entraba.
// 🔴 La banda es OBLIGATORIA, no decorativa. Sin ella la persona entra un día y se encuentra
//    las gráficas y el plan de comida apagados sin ninguna explicación — que es peor que el
//    bloqueo, porque parece que la app se dañó. Dice qué pasó, qué CONSERVA y cómo volver.
// 🔒 Sin cifras de dinero, igual que sus dos hermanas: el monto lo habla el coach.
function renderLapsedBand(client){
  const el=document.getElementById('cn-grace'); if(!el)return false;
  // `renderGraceBand` puede llamarnos con client=null (su propia guarda es la misma línea):
  // sin este corte, `MS.getStatus(null)` revienta al leer `.suspended` y se lleva la pantalla.
  // v733 · y solo a quien de verdad se le cobra: a un Libre con pagos viejos le decía «tu plan venció
  //    hace 128 días» cada vez que entraba, aunque el coach ya lo hubiera pasado a Libre.
  if(!client||typeof MS==='undefined'||!clientIsChargeable(client)||MS.getStatus(client)!=='overdue')return false;
  const d=MS.daysOverdue(client);
  el.innerHTML='<div class="gband">'
    +'<div class="gband-t">Estás en AVI FREE</div>'
    +'<div class="gband-s">Tu plan venció hace <b>'+esc(String(d))+(d===1?' día':' días')+'</b>, así que volviste al plan gratis. '
      +'<b>No perdiste nada:</b> tus rutinas y todo tu historial de entrenamientos siguen aquí, y puedes seguir entrenando. '
      +'Mientras tanto quedan en pausa tus récords, las gráficas de progreso, las medidas, las fotos y tu plan de comida.</div>'
    +_gbandBoton(client)
    +'</div>';
  return true;
}

function renderGraceBand(client){
  const el=document.getElementById('cn-grace'); if(!el)return;
  el.innerHTML='';
  if(!client || typeof MS==='undefined' || !clientIsChargeable(client) || MS.getStatus(client)!=='grace'){
    if(typeof renderLapsedBand==='function' && renderLapsedBand(client))return;   // guard caché vieja
    if(renderTrialEndBand(client))return;
    if(renderTrialOverBand(client))return;
    renderRenewBand(client); return;
  }
  const d=MS.daysOverdue(client);
  const cuando = d<=1 ? 'ayer' : ('hace '+d+' días');
  const quedan = Math.max(0, MS_GRACE_DAYS-d);
  const margen = quedan<=0 ? 'Hoy es el último día que puedes entrenar con este plan.'
    : (quedan===1 ? 'Te queda <b>1 día</b> para renovarlo y seguir entrenando sin cortes.'
                  : 'Te quedan <b>'+quedan+' días</b> para renovarlo y seguir entrenando sin cortes.');
  el.innerHTML='<div class="gband">'
    +'<div class="gband-t">Tu plan se venció '+cuando+'</div>'
    +'<div class="gband-s">Puedes seguir entrenando con normalidad mientras lo renuevas. '+margen+'</div>'
    +_gbandBoton(client)
    +'</div>';
}

// v780: la regla de «qué rutina se corrió» sale de la tarjeta a una función, porque ahora la usan DOS: la tarjeta (días
// sin héroe, como el descanso) y el héroe («¿Otra cosa hoy?»). Devuelve la más atrasada ({routine, dayName}) o null.
function _missedTop(client, override){
  if(typeof weeklyMissed!=='function'||!client)return null;                // guard caché vieja
  if(override||CUR.trainAgain)return null;                                // ya está en un entreno
  const hist=(DB.history&&DB.history[client.id])||[];
  // v372 (reserva Fable): NO mostrar si ya entrenó O está entrenando hoy. Antes solo miraba
  // finishedTrainingToday → con un entreno de hoy a MEDIA SESIÓN (parcial ya auto-guardado) la
  // tarjeta salía y "Mover a hoy" cambiaba la vista escondiendo el entreno en curso (misma CLASE
  // del bug que v367 mató en la trained-card). Cualquier sesión de hoy (parcial o cerrada) = hoy ya
  // hizo algo → sin nudge. Antes de la 1ª serie aún no hay sesión → puede salir (no hay qué pisar).
  const _td=(typeof localDayStart==='function')?localDayStart(new Date()):null;
  if(_td!==null && hist.some(s=>s&&localDayStart(s.date)===_td))return null;
  let missed=weeklyMissed(client,hist,new Date());
  // Mute por-rutina-por-semana (LOCAL, NO en SB_KEYS a propósito, como los mutes del coach).
  const mute=_missMuteMap(client.id), wk=(typeof weekStartTs==='function')?weekStartTs(new Date()):0;
  missed=(missed||[]).filter(m=>m&&m.routine&&mute[m.routine.id]!==wk);
  return missed.length?missed[0]:null;                                   // top-1: la más atrasada
}
function renderMissedDayCard(client, override){
  const el=document.getElementById('cn-missday'); if(!el)return;
  el.innerHTML='';
  const top=_missedTop(client, override); if(!top)return;
  const r=top.routine;
  const nm=esc(r.name||'tu rutina'), dn=esc(top.dayName||'');
  el.innerHTML=`<div class="card" style="padding:14px 15px;margin-bottom:12px">
    <div style="display:flex;align-items:flex-start;gap:10px">
      <div style="color:var(--g2);flex:0 0 auto;margin-top:1px">${typeof aviIcon==='function'?aviIcon('repeat',20):'🔁'}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:14px;font-weight:800;color:var(--t1);margin-bottom:3px">Te quedó pendiente esta semana</div>
        <div style="font-size:12.5px;color:var(--t2);line-height:1.5">No alcanzaste <b>${nm}</b> (${dn}). ¿La recuperas hoy?</div>
      </div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:11px">
      <button class="btn bp bsm" onclick="missTrainToday('${escJs(r.id)}')" style="flex:1;min-width:132px;min-height:36px">Entrenar hoy</button>
      <button class="btn bo bsm" onclick="missMoveToday('${escJs(r.id)}')" style="flex:1;min-width:132px;min-height:36px">Mover a hoy en mi plan</button>
    </div>
    <button class="btn bg bsm" onclick="missMute('${escJs(r.id)}')" style="width:100%;min-height:36px;margin-top:8px">Hoy no</button>
  </div>`;
}
// ── v780 · LA HOJA «¿OTRA COSA HOY?» (#m-otracosa) ──────────────────────────────────────────────────
// Las mismas acciones de la tarjeta, sin repetirlas: recuperar = missTrainToday, pasar = missMoveToday. Los textos los
// arma otraCosaModelo (avi-core). Es un .mdbg: cierran el atrás y el toque afuera, como cualquier ventana.
let _ocRid='';
function _ocRutinas(){ if(typeof cnTab==='function')cnTab('cn-routines',document.querySelectorAll('.cntab')[1]); }
function otraCosaAbrir(rid){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId);
  const r=c&&rid?(c.routines||[]).find(x=>x&&x.id===rid):null;
  const m=document.getElementById('m-otracosa');
  if(!r||!m||typeof otraCosaModelo!=='function'){ _ocRutinas(); return; }     // nada pendiente: derecho a Rutinas
  const diaHoy=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][new Date().getDay()];
  const ocupa=(c.routines||[]).find(x=>x&&x.day===diaHoy&&x.id!==r.id)||null;  // la que missMoveToday corre
  const hoy=(CUR.activeRoutine&&CUR.activeRoutine.name)||'';
  const mod=otraCosaModelo({name:r.name,day:r.day},hoy,ocupa?{name:ocupa.name}:null,diaHoy);
  _ocRid=r.id;
  const _ic=n=>(typeof aviIcon==='function'?aviIcon(n,20):'');
  document.getElementById('oc-s').textContent=mod.sub;
  document.getElementById('oc-list').innerHTML=mod.opciones.map(o=>`<button type="button" class="oc-op" onclick="otraCosaElegir('${escJs(o.accion)}')"><span class="oc-ic" aria-hidden="true">${_ic(o.ico)}</span><span class="oc-tx"><span class="oc-tt">${esc(o.t)}</span><span class="oc-ts">${esc(o.s)}</span></span><span class="oc-ch" aria-hidden="true">›</span></button>`).join('');
  om('m-otracosa');
}
function otraCosaElegir(accion){
  cm('m-otracosa');
  if(accion==='recuperar'&&_ocRid)return missTrainToday(_ocRid);
  if(accion==='mover'&&_ocRid)return missMoveToday(_ocRid);
  _ocRutinas();
}
// "Entrenar hoy": abre la rutina perdida como override — el plan guardado NO cambia (reusa startRoutineNow).
function missTrainToday(rid){ if(typeof startRoutineNow==='function')startRoutineNow(rid); }
// "Hoy no": mute de esa rutina por esta semana (caduca al cambiar de semana) + re-render.
// 🔴 v809 · todo lo que cambia «Hoy» pasa por la compuerta del reloj (`gmAntesDeCambiar`, app-6): con el descanso
// corriendo `renderClientToday` se abstiene y el botón decía «listo» sin que la pantalla cambiara (auditoría R25, H1).
function _antesDeCambiarHoy(accion){
  if(typeof gmAntesDeCambiar==='function') gmAntesDeCambiar(accion); else accion();
}
function missMute(rid){
  _antesDeCambiarHoy(function(){
    const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
    _missMuteSet(c.id,rid);
    renderClientToday(c);
  });
}
// "Mover a hoy en mi plan": SWAP de días — la perdida toma HOY; lo que ocupaba hoy toma el día
// que ella dejó libre. Persiste + sincroniza por la MISMA vía sancionada que cualquier edición
// del plan (sv('ax_c') → upsertOwn perfil+rutinas de la fila propia). Si el desplazado cae en un
// día ya pasado (porque el que dejó la perdida es pasado), lo muteamos esta semana: el asesorado
// lo desplazó a propósito, no es un "olvido" que valga la pena volver a gritar.
function missMoveToday(rid){
  _antesDeCambiarHoy(function(){ _missMoveTodayAhora(rid); });
}
function _missMoveTodayAhora(rid){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const routines=c.routines||[];
  const r=routines.find(x=>x.id===rid); if(!r)return;
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const today=days[new Date().getDay()];
  const oldDay=r.day;
  const occ=routines.find(x=>x&&x.day===today&&x.id!==r.id); // la que ocupaba hoy (si había)
  r.day=today;
  if(occ){
    occ.day=oldDay;                                          // swap
    if(typeof dayOrder==='function'&&dayOrder(oldDay)<dayOrder(today))_missMuteSet(c.id,occ.id); // cayó en pasado → no nagear
  }
  sv('ax_c',DB.clients);
  toast(`✅ ${r.name||'Rutina'} movida a hoy`);
  renderClientToday(c);                                      // ahora HOY es la rutina movida → entreno arriba
  const t=document.getElementById('cn-today'); if(t)t.scrollTop=0;
}

// ══════════════════ COMPARTE AVI — crecimiento orgánico (v370) ══════════════════
// Banner ocasional en "Hoy" para que el asesorado invite a alguien. Aparece SOLO tras engagement
// real (≥3 sesiones finalizadas, motor puro shareBannerEligible) y se pospone 45 días al descartar.
// Comparte con navigator.share nativo (móvil) y cae a WhatsApp (elige contacto) si no está.
const AVI_SHARE_URL='https://app.avientrena.com/';
// La WEB de venta (proyecto `avi-web` en Vercel, v543). Son DOS direcciones distintas y hacen
// cosas distintas: esta EXPLICA y vende (qué es AVI, los 3 pasos, testimonios, precios, el
// WhatsApp del coach) y `AVI_SHARE_URL` es la app, donde se crea la cuenta y salen las tarjetas
// de resultados que él publica. La web ya enlazaba hacia la app; faltaba el camino de vuelta.
// ⚠️ El PO comparte en sus historias el link de la APP (dicho por él, 25-ago), así que quien
// llega cae en una promesa y dos botones y nunca ve lo que de verdad vende.
// ⚠️ La misma dirección está escrita en el `<a class="cin-web">` de index.html —tiene que ser
// estática para sobrevivir a un módulo que no cargue— y un test de la suite las COMPARA.
// El día que haya dominio propio (`SEO-LANZAMIENTO.md` del proyecto web), se cambia en los dos.
const AVI_WEB_URL='https://avientrena.com/';
// ── Los botones de PLAN de dentro de la app abren WhatsApp por la web (v696, R18) ──────────────
// AVI PRO, el coaching y «Renovar mi AVI PRO» van por las páginas de paso de avientrena.com
// (`/ir/app-pro`, `/ir/app-coach`, `/ir/app-renovar-pro`, en avi-web `lib/site.ts`): el número del PO
// vive en UN solo repo —este es público y no lleva teléfonos— y cada toque se cuenta aparte de los de
// la web. Lista CERRADA en los dos lados: un test de la suite la compara con la de avi-web.
const AVI_PLAN_WA={pro:'ir/app-pro',coach:'ir/app-coach','renovar-pro':'ir/app-renovar-pro'};
function abrirPlanWhatsApp(k){
  const p=AVI_PLAN_WA[k]; if(!p)return;
  window.open(AVI_WEB_URL+p,'_blank','noopener');
}
const AVI_SHARE_MSG='Entreno con AVI 💪 una app para llevar mis rutinas y ver mi progreso. Míralo aquí:';
function renderShareBanner(client){
  const el=document.getElementById('cn-share'); if(!el)return;
  el.innerHTML='';
  if(typeof shareBannerEligible!=='function'||!client){ el.style.display='none'; return; }
  // v700: quien puede recomendar CON PREMIO (plan con coach) recibe esa invitación —al terminar un
  // entreno y en su perfil— y no esta sin premio: dos pedidos distintos para lo mismo se anulan.
  if(typeof referidoPuede==='function'&&_referidoEsAsesorado()&&referidoPuede(client,Date.now())){ el.style.display='none'; return; }
  // A2: si la tarjeta de Comunidad ya está pidiendo algo en esta misma pantalla, este banner
  // se calla (dos pedidos apilados se anulan entre sí). Vuelve solo cuando aquella se va.
  if(typeof CMTY!=='undefined'&&CMTY.nudgeOn){ el.style.display='none'; return; }
  let snooze=0; try{ snooze=parseInt(localStorage.getItem('ax_sharesnooze'))||0; }catch(e){}
  if(!shareBannerEligible((DB.history&&DB.history[client.id])||[],Date.now(),snooze)){ el.style.display='none'; return; }
  el.style.display='block';
  el.innerHTML=`<div class="card" style="padding:12px 14px;display:flex;align-items:center;gap:11px">
    <div style="color:var(--g2);flex:0 0 auto">${typeof aviIcon==='function'?aviIcon('heart',20):'💚'}</div>
    <div style="flex:1;min-width:0">
      <div style="font-size:13px;font-weight:800;color:var(--t1)">¿Te sirve AVI?</div>
      <div style="font-size:12px;color:var(--t2);line-height:1.45">Invita a alguien a empezar a entrenar contigo.</div>
    </div>
    <button class="btn bp bsm" style="flex:0 0 auto;min-height:36px" onclick="shareApp()">Compartir</button>
    <button class="btn bg bsm" style="flex:0 0 auto;min-height:36px;padding:0 10px" aria-label="Ahora no" onclick="dismissShare()">✕</button>
  </div>`;
}
async function shareApp(){
  const msg=AVI_SHARE_MSG+' '+AVI_SHARE_URL;
  try{
    if(navigator.share){
      await navigator.share({title:'AVI',text:AVI_SHARE_MSG,url:AVI_SHARE_URL});
      dismissShare(); // compartió → no seguir insistiendo pronto
      return;
    }
  }catch(e){ if(e&&e.name==='AbortError')return; } // canceló el share: silencio, sin snooze
  window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank'); // respaldo: elige contacto en WhatsApp
  dismissShare();
}
function dismissShare(){
  try{ localStorage.setItem('ax_sharesnooze',String(Date.now()+ (typeof SHARE_SNOOZE_DAYS!=='undefined'?SHARE_SNOOZE_DAYS:45)*86400000)); }catch(e){}
  const el=document.getElementById('cn-share'); if(el){ el.style.display='none'; el.innerHTML=''; }
}

// ── «Recomienda AVI» con premio (v700, decisión del PO 4-oct-2026) ──────────────────────────────
// Reglas y textos en avi-core (`referidoPuede`, `referidoTarjetaToca`, `referidoMensaje`); aquí solo
// se pinta. Dos puertas: la tarjeta al TERMINAR un entreno (turno F13, máx. 1 vez cada 14 días) y la
// tarjeta fija del PERFIL. Las dos comparten el mismo mensaje y la misma salida (`shareReferido`).
// Al coach nunca le sale: entrena en su propia fila y no tiene a quién pedirle el descuento. 🔴 OJO: en «Mi
// entrenamiento» (`openMyTraining`) el coach entra con `CUR.loggedAs='client'` y `tier:'premium'`, así que
// `loggedAs` solo NO lo distingue: hace falta `COACH_SELF`/`AUTH_ROLE`, el mismo guard de `renderAccountActions`
// (lo cazaron Julián y Lucas en el QA de v700; el primer harness simulaba al coach por una puerta que no usa).
function _referidoEsAsesorado(){ return CUR.loggedAs==='client' && !COACH_SELF && AUTH_ROLE!=='coach'; }
const AVI_REFERIDO_CONDICIONES=AVI_WEB_URL+'ayuda#referidos';
function _referidoCliente(){
  if(!_referidoEsAsesorado())return null;
  return (DB.clients||[]).find(x=>x&&x.id===CUR.clientId)||null;
}
function _referidoCoachPila(){
  const k=(typeof coachNameForClient==='function')?coachNameForClient():'';
  return String(k||'').trim().split(/\s+/)[0]||'';
}
function _referidoPremioTxt(){
  const k=_referidoCoachPila();
  return `Si alguien entra al coaching${k?' con '+k:''} por tu recomendación y paga su primer mes, tu siguiente mes te sale $${fmtMiles(REFERIDO_PREMIO)} más barato.`;
}
// Comparte con el menú del teléfono (WhatsApp, Instagram…); sin él, WhatsApp eligiendo contacto.
// Mismo patrón que `shareApp`: cancelar el menú no abre nada más.
async function shareReferido(){
  const c=_referidoCliente(); if(!c)return;
  const msg=referidoMensaje(c.name,(typeof coachNameForClient==='function')?coachNameForClient():'');
  try{
    if(navigator.share){ await navigator.share({title:'AVI',text:msg}); return; }
  }catch(e){ if(e&&e.name==='AbortError')return; }
  window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank','noopener');
}
// Pantalla de fin. `_wfRefVisible`: la tarjeta ya salió EN ESTE cierre — un repintado del mismo
// cierre la conserva aunque la fecha recién guardada ya diga «vista hace 0 días».
let _wfRefVisible=false;
function renderWfReferido(){
  const el=document.getElementById('wf-referido'); if(!el)return;
  el.innerHTML='';
  if(_wfAskOwner==='referido')_wfAskOwner=null;
  if(_wfAskOwner)return;
  const c=_referidoCliente(); if(!c||typeof referidoTarjetaToca!=='function')return;
  const llave='ax_refvista_'+c.id;
  let vista=0; try{ vista=parseInt(localStorage.getItem(llave)||'0',10)||0; }catch(_e){}
  if(!_wfRefVisible&&!referidoTarjetaToca(c,(DB.history&&DB.history[c.id])||[],Date.now(),vista))return;
  if(!_wfRefVisible){ _wfRefVisible=true; try{ localStorage.setItem(llave,String(Date.now())); }catch(_e){} }
  _wfAskOwner='referido';
  const ic=typeof aviIcon==='function'?aviIcon('users',15):'🤝';
  el.innerHTML=`<div class="wf-push">
    <div class="wf-push-txt"><b>${ic} ¿Conoces a alguien que quiera empezar?</b>${esc(_referidoPremioTxt())}</div>
    <div class="wf-push-btns"><button type="button" class="wf-push-on" onclick="wfReferidoCompartir()">Recomendar</button><button type="button" class="wf-push-later" onclick="wfReferidoCerrar()">Ahora no</button></div>
  </div>`;
}
function wfReferidoCerrar(){
  _wfRefVisible=false;
  if(_wfAskOwner==='referido')_wfAskOwner=null;
  const el=document.getElementById('wf-referido'); if(el)el.innerHTML='';
}
function wfReferidoCompartir(){ shareReferido(); wfReferidoCerrar(); }
// Perfil: fija mientras pueda recomendar (sin mínimo de entrenos ni silencio: aquí la busca quien quiere).
function renderReferidoPerfil(client){
  const el=document.getElementById('cn-referido'); if(!el)return;
  if(!_referidoEsAsesorado()||typeof referidoPuede!=='function'||!referidoPuede(client,Date.now())){ el.innerHTML=''; return; }
  const ic=typeof aviIcon==='function'?aviIcon('users',16):'🤝';
  el.innerHTML=`<div class="card" style="padding:14px 16px;margin-bottom:12px">
    <div style="display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:800;color:var(--t1)"><span style="color:var(--g2);display:inline-flex">${ic}</span>Recomienda AVI</div>
    <div style="font-size:12.5px;color:var(--t2);line-height:1.5;margin:6px 0 12px">${esc(_referidoPremioTxt())} Es por cada persona, sin tope.</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button type="button" class="btn bp bsm" style="min-height:40px" onclick="shareReferido()">Recomendar a alguien</button>
      <button type="button" class="btn bg bsm" style="min-height:40px" onclick="window.open(AVI_REFERIDO_CONDICIONES,'_blank','noopener')">Ver condiciones</button>
    </div>
  </div>`;
}

// ── v791 · La rutina que eligió hoy, guardada en el teléfono (solo aquí: no viaja a la nube) ──
// La regla (dura el día, es de esa persona, se re-busca en el plan, la del día no se guarda) vive en avi-core.
const TODAY_PICK_KEY='ax_todaypick';
function _todayPickSave(client,routine,autoR,festivo){
  try{
    const rec=(client&&typeof todayPickRecord==='function')?todayPickRecord(routine,client.id,client.routines,Date.now(),festivo?null:(autoR&&autoR.id)):null;
    if(rec)localStorage.setItem(TODAY_PICK_KEY,JSON.stringify(rec)); else localStorage.removeItem(TODAY_PICK_KEY);
  }catch(e){}
}
function todayPickRestore(client){
  try{
    if(!client||typeof todayPickResolve!=='function')return null;
    const raw=localStorage.getItem(TODAY_PICK_KEY); if(!raw)return null;
    return todayPickResolve(JSON.parse(raw),client.id,client.routines,Date.now(),(DB.history&&DB.history[client.id])||[]);
  }catch(e){ return null; }
}
function startRoutineNow(routineId){
  _antesDeCambiarHoy(function(){
    const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
    const routine=routineId?((c.routines||[]).find(r=>r.id===routineId)||null):null;
    const tabs=document.querySelectorAll('.cntab');
    cnTab('cn-today',tabs[0]);
    renderClientToday(c,routine);
    document.getElementById('cn-today').scrollTop=0;
  });
}

// ══════════════════════ BIBLIOTECA DE ENTRENAMIENTOS RÁPIDOS ══════════════════════
// Sesiones curadas para días FUERA del plan asignado (no pudo ir al gym, quiere un HIIT
// o abdomen suelto en casa…). No tocan el plan guardado, pero SÍ cuentan en el historial:
// cada una tiene id propio → session_id propio ([[project_avi_historial_session_id]]).
// Reusan el motor de "Hoy" vía renderClientToday(client, override). `track` explícito por
// ítem porque exTrack manda 'Movilidad' a 'peso_reps' (pediría kg). Todo sin equipo.
const QUICK_WORKOUTS=[
  // v718 · cardio continuo: no trae ejercicios propios, abre la ventana de opciones (QUICK_CARDIO_OPTIONS, avi-core).
  {id:'qw_cardio', emoji:'❤️', ic:'heart', name:'Cardio a tu ritmo', goal:'Cardio continuo', place:'Gym o afuera', dur:'tú eliges el tiempo',
   desc:'Caminar, bici, elíptica o escaladora a un ritmo parejo, sin intervalos. Eliges dónde y cuántos minutos.',
   cardio:true, items:[]},
  {id:'qw_hiit_maquina', emoji:'🚴', ic:'bike', name:'HIIT en Máquina', goal:'Cardio · HIIT', place:'Gym', dur:'~10 min',
   desc:'Bici estática, elíptica o trotadora: sprints fuertes con pausas suaves. Tú eliges las rondas.',
   items:[{id:'e74',sets:10,hiit:{work:30,rest:15}}]},
  // 🔴 v593 · SE LLAMABA «HIIT Quema-grasa» y esa biblioteca no tiene gate por edad: en la base hay
  //    CUATRO menores (15, 15, 16 y 17 años) y uno de ellos ya usa los rápidos. «Quema-grasa» es
  //    lenguaje de composición corporal, prohibido para menores desde el dictamen de v448 y los
  //    candados de v485/v493 — la misma clase que el `weekEditorial` que se retiró en v493 por
  //    decirle «RECOMPOSICIÓN · más definido» a dos menores. El circuito no tiene nada de malo; lo
  //    que sobraba era la promesa sobre el cuerpo. Nombrado por lo que ES, sirve igual para todos
  //    y no hay que gatear nada por edad. (v749: sigue así. La edad y el nivel solo gatean
  //    la llanta, `qw_llantas`; los demás rápidos dan lo mismo a cualquier edad, también «Sentadilla con Salto».)
  {id:'qw_hiit_casa', emoji:'🔥', ic:'flame', name:'HIIT sin equipo', goal:'Cardio · HIIT', place:'Casa/Parque', dur:'~15 min',
   desc:'Circuito de alta intensidad sin equipo: 4 rondas de 30s fuerte / 15s de pausa.',
   items:[{id:'e182',sets:4,hiit:{work:30,rest:15}},{id:'e81',sets:4,hiit:{work:30,rest:15}},{id:'e184',sets:4,hiit:{work:30,rest:15}},{id:'e202',sets:4,hiit:{work:30,rest:15}},{id:'e183',sets:4,hiit:{work:30,rest:15}}]},
  // v747 · pedido del dueño (14-nov): el volteo de llantas como cardio después del entreno, POR RONDAS.
  //    v749: 3 rondas de 5 volteos con 60 s (lo pidieron Laura y Coach Pro; el 4×6 fue un ejemplo). Cuenta volteos
  //    (track reps), así que no pide kilos. Pasa por la puerta de zonas de todos (quickWorkoutsFor) y SOLO ESTE rápido
  //    se oculta a menores de 16 y a Principiantes (`soloAdultoNivel`: e382 es nivel A, «Exige dominar bisagra y peso
  //    muerto»). Va con el MET de reps (4): ver docs/roadmap.md.
  {id:'qw_llantas', emoji:'🏋️', ic:'dumbbell', name:'Volteo de llantas', goal:'Cardio · Funcional', place:'Gym/Parque', dur:'~10 min',
   desc:'3 rondas de 5 volteos · 60 s de descanso. Después de tu entreno.',
   items:[{id:'e382',sets:3,reps:5,track:'reps',restSec:60,soloAdultoNivel:true}]},
  {id:'qw_abs_casa', emoji:'💥', ic:'burst', name:'Abdomen Express', goal:'Core', place:'Casa', dur:'~10 min',
   desc:'Cinco ejercicios para encender el abdomen en casa, sin equipo.',
   items:[{id:'e18',sets:3,reps:15,track:'reps'},{id:'e72',sets:3,reps:12,track:'reps'},{id:'e81',sets:3,reps:30,track:'tiempo'},{id:'e49',sets:3,reps:30,track:'tiempo'},{id:'e17',sets:3,reps:40,track:'tiempo'}]},
  {id:'qw_movilidad', emoji:'🧘', ic:'leaf', name:'Movilidad & Estiramiento', goal:'Movilidad · Recuperación', place:'Casa', dur:'~10 min',
   desc:'Sesión suave para descanso activo o cuando no puedes entrenar fuerte. Suelta espalda y caderas.',
   items:[{id:'e165',sets:2,reps:30,track:'tiempo'},{id:'e173',sets:2,reps:30,track:'tiempo'},{id:'e170',sets:2,reps:30,track:'tiempo'},{id:'e168',sets:2,reps:30,track:'tiempo'},{id:'e179',sets:2,reps:30,track:'tiempo'},{id:'e167',sets:2,reps:40,track:'tiempo'}]},
  {id:'qw_fullbody_casa', emoji:'⚡', ic:'bolt', name:'Full-Body Express', goal:'Cuerpo completo', place:'Casa', dur:'~20 min',
   desc:'Un poco de todo sin equipo: empuje, pierna, glúteo, tracción y core.',
   items:[{id:'e83',sets:3,reps:12,track:'reps'},{id:'e162',sets:3,reps:12,track:'reps'},{id:'e73',sets:3,reps:15,track:'reps'},{id:'e146',sets:3,reps:12,track:'reps'},{id:'e17',sets:3,reps:40,track:'tiempo'}]},
  {id:'qw_gluteo_casa', emoji:'🍑', ic:'dumbbell', name:'Glúteo & Pierna en casa', goal:'Glúteo · Pierna', place:'Casa', dur:'~15 min',
   desc:'Tren inferior sin equipo, enfocado en glúteo. Con banda, aún mejor.',
   items:[{id:'e73',sets:4,reps:15,track:'reps'},{id:'e162',sets:3,reps:12,track:'reps'},{id:'e130',sets:3,reps:15,track:'reps'},{id:'e106',sets:3,reps:10,track:'reps'},{id:'e163',sets:3,reps:15,track:'reps'}]},
  {id:'qw_plio', emoji:'🏃', ic:'gauge', name:'Cardio Pliométrico', goal:'Cardio · Potencia', place:'Parque/Casa', dur:'~12 min',
   desc:'Saltos e intervalos explosivos: 3 rondas de 40s fuerte / 20s de pausa. Alto impacto.',
   items:[{id:'e184',sets:3,hiit:{work:40,rest:20}},{id:'e185',sets:3,hiit:{work:40,rest:20}},{id:'e186',sets:3,hiit:{work:40,rest:20}},{id:'e198',sets:3,hiit:{work:40,rest:20}},{id:'e203',sets:3,hiit:{work:40,rest:20}}]}
];
// Arma una rutina válida para el motor de "Hoy" desde un preset: spread de la entrada del
// catálogo (hereda name/muscle/type/icon/desc) + override de sets/reps/track/hiit.
// cfg opcional (v301, pedido Camilo 2026-07-09): {rounds,work,rest} elegidos por el
// usuario en el mini-modal — se aplica SOLO a los ítems HIIT (rondas = sets).
function buildQuickRoutine(spec, cfg){
  const exercises=(spec.items||[]).map(it=>{
    const base=(DB.exercises||[]).find(e=>e.id===it.id)||{id:it.id,name:it.id,type:'Bodyweight'};
    const ex={...base};
    if(it.sets!=null)ex.sets=it.sets;
    if(it.reps!=null)ex.reps=it.reps;
    if(it.track)ex.track=it.track;
    if(it.restSec!=null)ex.restSec=it.restSec;
    if(it.hiit){
      ex.type='HIIT';ex.track='hiit';ex.hiit={...(base.hiit||{}),...it.hiit};
      if(cfg){ex.sets=cfg.rounds;ex.hiit={work:cfg.work,rest:cfg.rest};}
    }
    return ex;
  });
  return {id:spec.id,name:spec.name,day:'Libre',quick:true,exercises};
}
// v726 · los rápidos pasan por las limitaciones de la persona —su nota y el dolor que reportó—, por la
// MISMA puerta que el generador (`quickWorkoutsFor`, avi-core). Lo que no le va se quita y se le dice.
function _qwLib(){ return (DB.exercises||[]).concat(typeof defaultExercises!=='undefined'?defaultExercises:[]); }
function _qwLimKeys(){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId);
  return c?(limitationsFor(c,Date.now()).keys||[]):[];
}
// v749 · edad y nivel de la persona, para el ÚNICO rápido que los exige (la llanta). Menor de 16 = el corte del
// generador; sin nivel se trata como Principiante, igual que el generador (`client.level || 'Principiante'`).
function _qwOpts(){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId);
  const age=parseInt(c&&c.age);
  return {minor:Number.isFinite(age)&&age>0&&age<16, principiante:!!c&&(c.level||'Principiante')==='Principiante'};
}
function _qwFitOf(spec){ return quickWorkoutsFor([spec],_qwLimKeys(),_qwLib(),_qwOpts())[0]; }
// «A», «A ni B», «A, B ni C». Recibe los nombres YA escapados.
function _qwNi(nombres){ const l=nombres.map(n=>'«'+n+'»'); return l.length<2?l.join(''):l.slice(0,-1).join(', ')+' ni '+l[l.length-1]; }
function openQuickWorkouts(){
  const room=document.getElementById('quickwo-room'),body=document.getElementById('quickwo-body');
  if(!room||!body)return;
  const fits=quickWorkoutsFor(QUICK_WORKOUTS,_qwLimKeys(),_qwLib(),_qwOpts());
  const ocultos=fits.filter(f=>f.oculto);
  const aviso=ocultos.length?`<div class="qw-fit-note">No te mostramos ${_qwNi(ocultos.map(f=>esc(f.w.name)))}: no ${ocultos.length===1?'va':'van'} con lo que nos contaste de ${esc(quickFitZonas([].concat(...ocultos.map(f=>f.zonas))))}.</div>`:'';
  body.innerHTML=`<div class="qw-intro">Sesiones listas para un día fuera de tu plan. No cambian tu rutina asignada, pero <b>sí cuentan</b> en tu historial y tu racha 🔥</div>`+aviso+
    fits.filter(f=>!f.oculto).map(f=>{ const w=f.w; return `<button class="qw-card" onclick="startQuickWorkout('${w.id}')">
      <span class="qw-card-ic">${typeof aviIcon==='function'&&w.ic?aviIcon(w.ic,24):w.emoji}</span>
      <span class="qw-card-mid">
        <span class="qw-card-nm">${esc(w.name)}</span>
        <span class="qw-card-meta">${esc(w.goal)} · ${esc(w.place)} · ${esc(w.dur)}</span>
        <span class="qw-card-desc">${esc(w.desc)}</span>
        <span class="qw-card-tag">${f.quedan+(w.cardio?(f.quedan===1?' opción':' opciones'):(f.quedan===1?' ejercicio':' ejercicios'))}</span>
        ${f.quitados.length?`<span class="qw-card-fit">Quitamos ${f.quitados.length===1?(w.cardio?'una opción':'un ejercicio'):f.quitados.length+(w.cardio?' opciones':' ejercicios')} por lo que nos contaste de ${esc(quickFitZonas(f.zonas))}</span>`:''}
      </span>
      <span class="qw-card-go">›</span>
    </button>`; }).join('')+`<div style="height:30px"></div>`;
  body.scrollTop=0; _roomFront(room); _syncRoomBodyClass();
}
function closeQuickRoom(){ const r=document.getElementById('quickwo-room'); if(r)r.classList.remove('on'); _syncRoomBodyClass(); }
// Arranca un extra como "Hoy" (override) sin tocar el plan. Cierra la biblioteca consumiendo
// su capa de historial (como el botón atrás) antes de renderizar, para no dejar el overlay encima.
// Presets con HIIT (v301): antes de arrancar se abre el mini-modal de rondas/trabajo/descanso
// prellenado con los valores del preset — el usuario decide (pedido Camilo 2026-07-09).
let _qwCfgSpec=null;
function startQuickWorkout(id){
  const orig=QUICK_WORKOUTS.find(w=>w.id===id); if(!orig)return;
  // Se vuelve a medir al pulsar (no se reusa lo pintado): la sesión que arranca es la filtrada.
  const fit=_qwFitOf(orig); if(fit.oculto)return;
  const spec=fit.w;
  if(spec.cardio){ openQuickCardio(); return; }
  const hiitItem=(spec.items||[]).find(it=>it.hiit);
  if(hiitItem){
    _qwCfgSpec=spec;
    const nm=document.getElementById('qwcfg-name'); if(nm)nm.textContent=spec.name;
    // Ícono SVG de marca en el título (v303, F1): bici para máquina, rayo para el resto.
    const icEl=document.getElementById('qwcfg-ic');
    if(icEl)icEl.innerHTML=(typeof aviIcon==='function')?aviIcon(spec.ic||'bolt',20):(spec.emoji||'⚡');
    const set=(i,v)=>{const e=document.getElementById(i);if(e)e.value=v;};
    set('qwcfg-rounds',hiitItem.sets||4); set('qwcfg-work',(hiitItem.hiit&&hiitItem.hiit.work)||30); set('qwcfg-rest',(hiitItem.hiit&&hiitItem.hiit.rest)||15);
    om('m-qwcfg');
    return;
  }
  _qwGo(spec,null);
}
// Confirmación del mini-modal: clamps de cordura en avi-core (clampQwHiit, testeado).
function qwStartConfigured(){
  const spec=_qwCfgSpec; if(!spec){cm('m-qwcfg');return;}
  const hiitItem=(spec.items||[]).find(it=>it.hiit)||{};
  const def={rounds:hiitItem.sets||4,work:(hiitItem.hiit&&hiitItem.hiit.work)||30,rest:(hiitItem.hiit&&hiitItem.hiit.rest)||15};
  const g=i=>(document.getElementById(i)||{}).value;
  const cfg=clampQwHiit({rounds:g('qwcfg-rounds'),work:g('qwcfg-work'),rest:g('qwcfg-rest')},def);
  _qwCfgSpec=null;
  cm('m-qwcfg');
  _qwGo(spec,cfg);
}
// v718 · «Cardio a tu ritmo»: la ventana de opciones. Una por actividad; los minutos se eligen en la
// tarjeta del cardio del guiado (recuerda los de la última vez por actividad).
function openQuickCardio(){
  const list=document.getElementById('qwcardio-list'); if(!list)return;
  const spec=QUICK_WORKOUTS.find(w=>w.cardio);
  const fit=spec?_qwFitOf(spec):null;
  const ok=fit?new Set(fit.opciones):null;
  const fuera=QUICK_CARDIO_OPTIONS.filter(o=>ok&&!ok.has(o.id));
  list.innerHTML=(fuera.length?`<div class="qw-fit-note">No te mostramos ${_qwNi(fuera.map(o=>esc(o.label)))}: no ${fuera.length===1?'va':'van'} con lo que nos contaste de ${esc(quickFitZonas(fit.zonas))}.</div>`:'')+
    QUICK_CARDIO_OPTIONS.filter(o=>!ok||ok.has(o.id)).map(o=>`<button class="qwc-opt" onclick="qwStartCardio('${o.id}')">
      <span class="qwc-opt-ic">${typeof aviIcon==='function'?aviIcon(o.ic,20):''}</span>
      <span class="qwc-opt-tx"><b>${esc(o.label)}</b><small>${esc(o.sub)}</small></span>
      <span class="qwc-opt-go">›</span>
    </button>`).join('');
  om('m-qwcardio');
}
function qwStartCardio(exId){
  const routine=quickCardioRoutine(exId,(DB.exercises||[]).concat(typeof defaultExercises!=='undefined'?defaultExercises:[]));
  cm('m-qwcardio');
  if(routine)_qwRun(routine,routine.name);
}
function _qwGo(spec,cfg){ _qwRun(buildQuickRoutine(spec,cfg),spec.name); }
function _qwRun(routine,nombre){
  _antesDeCambiarHoy(function(){ _qwRunAhora(routine,nombre); });
}
function _qwRunAhora(routine,nombre){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  // La entrada vive dentro de "Hoy", así que ya estamos en esa pestaña: NO usamos cnTab (su
  // manejo de historial chocaría con el history.back que cierra la biblioteca). Solo renderizamos
  // el extra como override y dejamos que history.back cierre la sala (consume su capa).
  const room=document.getElementById('quickwo-room');
  const go=()=>{ renderClientToday(c,routine); const t=document.getElementById('cn-today'); if(t)t.scrollTop=0; toast('⚡ '+nombre+' — ¡a darle!'); };
  if(room&&room.classList.contains('on')){ history.back(); setTimeout(go,70); } else go();
}

// Key helpers for session log
function logKey(routineId,ei,si,field){return `log_${routineId}_${ei}_${si}_${field}`}
function getLog(routineId,ei,si,field){return localStorage.getItem(logKey(routineId,ei,si,field))||''}
// El tope vive en avi-core (clampLogValue): esta es la ÚNICA vía por la que un peso entra al
// historial, así que atajarlo aquí lo ataja en el guiado, en la clásica y en los dropsets.
function setLog(routineId,ei,si,field,val){localStorage.setItem(logKey(routineId,ei,si,field),(typeof clampLogValue==='function')?clampLogValue(field,val):val)}
function getDoneKey(routineId,ei,si){return `done_${routineId}_${ei}_${si}`}
function isDone(routineId,ei,si){return localStorage.getItem(getDoneKey(routineId,ei,si))==='1'}
function setDone(routineId,ei,si,val){localStorage.setItem(getDoneKey(routineId,ei,si),val?'1':'0')}

// ══════════════════════ MODALIDADES DE ENTRENAMIENTO ══════════════════════
// La modalidad ('track') decide qué se mide y qué UI se pinta. Se deriva del
// campo `type` que ya existe (con override opcional ex.track).
// Ver docs/modalidades-entrenamiento.md
// exTrack → avi-core.js (fuente única de verdad)
// Migración única: corrige el `type` de ejercicios por defecto mal clasificados
// (peso corporal que pedía kg, HIIT que pedía kg). Solo actualiza si el ejercicio
// aún tiene el type viejo → no pisa cambios del coach. Ver docs/modalidades.
function migrateExTypes(){
  if(localStorage.getItem('ax_track_migrated')==='2')return;
  const fix={
    e4:['Compuesto','Bodyweight'],e19:['Compuesto','Bodyweight'],    e47:['Compuesto','Bodyweight'],e18:['Aislamiento','Bodyweight'],e48:['Aislamiento','Bodyweight'],
    e72:['Funcional','Bodyweight'],e73:['Aislamiento','Bodyweight'],e75:['Funcional','Bodyweight'],
    e77:['Compuesto','Bodyweight'],e78:['Compuesto','Bodyweight'],e79:['Compuesto','Bodyweight'],
    e80:['Compuesto','Bodyweight'],e81:['Funcional','Bodyweight'],e62:['Aislamiento','Bodyweight'],
    e76:['Cardio','Bodyweight'],e74:['Cardio','HIIT']
  };
  // Los ejercicios se copian dentro de rutinas y plantillas (no son referencias),
  // así que hay que reclasificarlos en TODAS partes. Solo si aún tienen el type
  // viejo → no pisa cambios manuales del coach.
  let n=0;
  const apply=arr=>(arr||[]).forEach(ex=>{const f=fix[ex.id];if(f&&ex.type===f[0]){ex.type=f[1];n++;}});
  apply(DB.exercises);
  (DB.clients||[]).forEach(c=>(c.routines||[]).forEach(r=>apply(r.exercises)));
  (DB.templates||[]).forEach(t=>apply(t.exercises));
  if(n){sv('ax_e',DB.exercises);sv('ax_c',DB.clients);if(DB.templates)sv('ax_tpl',DB.templates);log(`AVI: ${n} ejercicios reclasificados (modalidades)`);}
  localStorage.setItem('ax_track_migrated','2');
}
// ── AUTO-CURA DEL ENTORNO (v517) ────────────────────────────────────────────────────────
// 🔴 Corre en CADA arranque, sin bandera. `migrateEnv` (abajo) la marcaba en localStorage —o sea
// por DISPOSITIVO— y en la cuenta del coach ya estaba dada por hecha, así que sus 91 ejercicios
// sin `env` no se iban a curar nunca: el generador los trataba como SOLO GIMNASIO y a quien
// entrena en casa le escondía las lagartijas, la plancha y la sentadilla de peso corporal.
// 🔴 Y arreglarlo solo en la nube NO dura: la app es offline-first y el teléfono pisa al
// servidor — se escribió el catálogo corregido en Supabase el 22-ago y el dispositivo del coach
// lo devolvió al estado viejo el mismo día. La reparación tiene que vivir AQUÍ.
// El valor NO se adivina: se toma de `defaultExercises`, que desde v516 lo declara para los 244
// y está revisado uno por uno. Solo para un ejercicio que el coach creó él (no está en el
// catálogo del código) se cae al heurístico, que es lo único disponible.
// Idempotente: tras la primera pasada no falta ninguno y no vuelve a escribir.
function healExerciseEnv(){
  if(!Array.isArray(DB.exercises)||!DB.exercises.length)return 0;
  const porId=new Map((typeof defaultExercises!=='undefined'?defaultExercises:[]).map(e=>[e.id,e]));
  let n=0, inferidos=0;
  DB.exercises.forEach(ex=>{
    if(!ex||(Array.isArray(ex.env)&&ex.env.length))return;
    const cod=porId.get(ex.id);
    if(cod&&Array.isArray(cod.env)&&cod.env.length){ ex.env=cod.env.slice(); n++; return; }
    if(typeof inferExerciseEnv==='function'){ ex.env=inferExerciseEnv(ex); n++; inferidos++; }
  });
  if(n){
    svNow('ax_e',DB.exercises);   // inmediato: el próximo `sv` de otra cosa no puede adelantarse
    log&&log('AVI: entorno repuesto en '+n+' ejercicios'+(inferidos?' ('+inferidos+' inferidos: son ejercicios propios del coach)':''));
  }
  return n;
}

// Migración: etiqueta `env` (entorno de equipo) en los ejercicios que no lo tengan,
// usando el heurístico inferExerciseEnv (avi-core.js). PROPONE — el coach valida/edita.
// Solo asigna si falta → no pisa ediciones del coach. Ver docs/estilos-y-entornos.md.
function migrateEnv(){
  if(localStorage.getItem('ax_env_migrated')==='1')return;
  // Si avi-core.js está desactualizado en caché, NO marcar como hecho → reintenta al recargar.
  if(typeof inferExerciseEnv!=='function'){warn('AVI: inferExerciseEnv no disponible aún — entorno se etiquetará al recargar');return;}
  let n=0;
  const apply=arr=>(arr||[]).forEach(ex=>{if(!ex.env){ex.env=inferExerciseEnv(ex);n++;}});
  apply(DB.exercises);
  (DB.clients||[]).forEach(c=>(c.routines||[]).forEach(r=>apply(r.exercises)));
  (DB.templates||[]).forEach(t=>apply(t.exercises));
  if(n){sv('ax_e',DB.exercises);sv('ax_c',DB.clients);if(DB.templates)sv('ax_tpl',DB.templates);log(`AVI: ${n} ejercicios etiquetados con entorno (env)`);}
  localStorage.setItem('ax_env_migrated','1');
}
// hiitCfg / holdSecsOf → avi-core.js (v503): la dosis del héroe de «Hoy» las necesita y la
// misma regla no puede vivir en dos archivos. Siguen siendo globales; los 8 usos no cambian.
// Formatea un valor de progreso/PR con su unidad según la modalidad.
// fmtMetric → avi-core.js (fuente única, testeada)
function lastreOn(routine,ei){return localStorage.getItem(`lastre_${routine.id}_${ei}`)==='1';}
function toggleLastre(routine,ei){localStorage.setItem(`lastre_${routine.id}_${ei}`,lastreOn(routine,ei)?'0':'1');}
// v681 · LA BARRA de este ejercicio en esta sesión: la que eligió hoy (`barra_<rid>_<ei>`, con el id
// del ejercicio dentro para que no se le pegue a otro si el plan cambia) o, si no tocó nada, la que
// dice su historial / el catálogo (`exerciseBarKg`, pura). `null` = el ejercicio no lleva barra.
function sessionBarKg(routine,ei,ex,idt){
  if(!routine||!ex||typeof exerciseBarKg!=='function'||barDefaultKg(ex)==null) return null;
  const hoy=barSessionValue(localStorage.getItem(`barra_${routine.id}_${ei}`),ex);
  if(hoy!=null) return hoy;
  return exerciseBarKg((DB.history&&DB.history[CUR.clientId])||[],ex,idt);
}
// v694 · ¿La barra de este ejercicio hoy la ELIGIÓ la persona? Sí si la tocó hoy, o si es la que ya había
// elegido antes (la hereda). La del catálogo sin tocar NO cuenta: el 1RM de ese récord no se la suma.
function sessionBarConfirmed(routine,ei,ex,bar,idt){
  if(!routine||!ex||typeof barSessionValue!=='function') return false;
  if(barSessionValue(localStorage.getItem(`barra_${routine.id}_${ei}`),ex)!=null) return true;
  const conf=(typeof exerciseBarKg==='function')?exerciseBarKg((DB.history&&DB.history[CUR.clientId])||[],ex,idt,{soloConfirmada:true}):null;
  return conf!=null&&conf===bar;
}
function setSessionBar(routine,ei,ex,kg){
  const v=barSessionEncode(ex,kg); if(!v) return;
  localStorage.setItem(`barra_${routine.id}_${ei}`,v);
}
// v689 · EL AVISO DE SALTO (docs/plan-barra-rir.md, punto 3). La respuesta del día vive en `salto_<rid>_<ei>`
// con el id del ejercicio dentro; una vez por ejercicio y por sesión (se borra con el día).
function sessionJump(routine,ei,ex){
  if(!routine||!ex||typeof jumpSessionValue!=='function') return null;
  try{ return jumpSessionValue(localStorage.getItem(`salto_${routine.id}_${ei}`),ex); }catch(_e){ return null; }
}
function setSessionJump(routine,ei,ex,estado,prevKg,si){
  const v=(typeof jumpSessionEncode==='function')?jumpSessionEncode(ex,estado,prevKg,si):''; if(!v) return false;
  try{ localStorage.setItem(`salto_${routine.id}_${ei}`,v); return true; }catch(_e){ return false; }
}
// El tope de la sesión ANTERIOR de ese ejercicio (la en curso se guarda serie a serie y no cuenta).
function sessionJumpPrev(routine,ex){
  if(!routine||!ex||typeof jumpPrevTop!=='function') return null;
  return jumpPrevTop((DB.history&&DB.history[CUR.clientId])||[],ex,{excludeSessionId:currentSessionId(routine.id)});
}

// Contenido de la celda ".exsets" (vista de rutina) según MODALIDAD. Antes se pintaba
// siempre "S×R series × reps" → para un cardio mostraba "1×20 series × reps" en vez de
// "20 min". Camilo 2026-06-29.
function exSetsCellHTML(e){
  const t=exTrack(e);
  if(t==='cardio')return `${esc(String(e.reps||0))}<small>min de cardio</small>`;
  if(t==='tiempo')return `${esc(String(e.sets||0))}×${esc(String(holdSecsOf(e)))}<small>series × seg</small>`;
  if(t==='hiit'){const c=hiitCfg(e);return `${esc(String(e.sets||0))}<small>rondas · ${c.work}s/${c.rest}s</small>`;}
  // v784 · cómo se cuenta va en su propia línea («por pierna»): la celda no se encoge y en una sola línea apretaba el nombre.
  const _lc=(typeof repsLadoCorto==='function')?repsLadoCorto(e,e.reps):'';
  return `${esc(String(e.sets||0))}×${esc(String(e.reps||0))}<small>series × ${esc(typeof repsUnitOf==='function'?repsUnitOf(e):'reps')}${_lc?'<br>'+esc(_lc):''}</small>`;
}

// (setLogHeadHTML — cabecera de la tabla clásica — RETIRADA en F5b 2026-07-06)

// ── Peso sugerido: la doble progresión por rango (v752, `progressionPlan` en avi-core) ──
// Solo modalidad de peso y fuera de la fase de adaptación (ahí la consigna es carga suave y
// técnica, no acercarse al máximo). El plan sale de las SESIONES de la persona con ese ejercicio y
// del rango de la rutina (el número que guarda es el TOPE; el mínimo se deriva), no del récord.
// Devuelve TODO lo que la tarjeta necesita (`plan`: peso, reps, rango y la frase), para que la
// PISTA que lee la persona y el PESO que se le sugiere salgan del mismo sitio. `_suggestKg` delega
// aquí: una segunda cuenta sería el bug del peso de v448/v511, con dos verdades sobre el mismo número.
function _progressInfo(ex){
  try{
    const _tr=exTrack(ex);
    if(_tr!=='peso_reps'&&_tr!=='reps')return null;
    const c=_curClient();if(!c)return null;
    if(isInAdaptation(c,DB.history,new Date()))return null;
    // 🔴 v813 · el peso del cuerpo (casa, parque, corporal) progresa en REPETICIONES: la misma doble progresión sin kilos
    // (`progressionPlanReps`). Antes salía aquí y nada progresaba nunca. Con kilos, TODO sigue exactamente igual (abajo).
    if(_tr==='reps'){
      if(typeof deloadState==='function'&&deloadState(c,Date.now()))return {sug:null,pr:null,reps:parseInt(ex.reps)||10,plan:null,deload:true};
      const _h=(DB.history&&DB.history[c.id])||[];
      const _pi=(typeof repsFloorOf==='function')?repsFloorOf(c,Date.now()):0;
      const _pl=(typeof progressionPlanReps==='function')?progressionPlanReps(_h,ex,{piso:_pi}):null;
      return {sug:null,pr:null,reps:parseInt(ex.reps)||10,plan:_pl,deload:false,soloReps:true};
    }
    const pr=(DB.prs[c.id]||{})[ex.id||ex.name];
    const reps=parseInt(ex.reps)||10;
    // Semana de descarga (v482): el peso lo decide el MOTOR entero, no un factor aplicado aquí al
    // final. Antes esta línea multiplicaba por 0,9 la sugerencia ya subida por la progresión, y el
    // resultado quedaba por encima del propio récord — ver `deloadSuggestKg` en avi-core.
    if(typeof deloadState==='function'&&typeof deloadSuggestKg==='function'&&deloadState(c,Date.now())){
      return {sug:deloadSuggestKg(pr,reps),pr:pr,reps:reps,plan:null,deload:true};
    }
    const _hist=(DB.history&&DB.history[c.id])||[];
    const piso=(typeof repsFloorOf==='function')?repsFloorOf(c,Date.now()):0;   // condiciones con mínimo de 8 reps
    const plan=(typeof progressionPlan==='function')?progressionPlan(_hist,ex,{pr:pr,piso:piso}):null;
    return {sug:plan?plan.kg:null,pr:pr,reps:reps,plan:plan,deload:false};
  }catch(e){return null;}
}
// El peso sugerido SALE de `_progressInfo` — jamás se recalcula aquí (ver el comentario de arriba).
function _suggestKg(ex){
  const i=_progressInfo(ex);
  return i?i.sug:null;
}
// Peso ligero sugerido para el calentamiento ≈ 50% del peso de trabajo, redondeado a
// 2.5 kg (sin bajar de 2.5). Devuelve null si no hay referencia de carga. v844 · `bar` = la barra que ELIGIÓ (o null):
// la mitad es de discos + barra, y 0 quiere decir la barra sola.
function _warmupKg(ex,bar){
  return parteConBarra(_suggestKg(ex)||parseFloat(ex.defaultKg)||0,bar,0.5);
}
// Estado de "mostrar/ocultar calentamiento" por ejercicio (default: OCULTO). El toggle
// del guiado es gmToggleExWarm (app-6); comparte esta clave wshow_. (toggleExWarm y
// buildWarmupSection — la sección clásica — se RETIRARON en F5b 2026-07-06.)
function exWarmShown(routine,ei){return localStorage.getItem(`wshow_${routine.id}_${ei}`)==='1';}
// Índice de log del set de calentamiento. Token 'w0' (string) → los bucles de
// volumen/récords/historial recorren si ENTEROS 0..sets-1, así que NUNCA lo tocan.
const WARM_SI='w0';

// ── Dropsets (uno por serie, opcional) ── peso reducido tras la serie, SIN descanso.
// Se ALTERNA deslizando la serie a la DERECHA (attachDropSwipe): añade o quita. Token 'd'+si →
// fuera de los bucles enteros de volumen/récords/historial (que recorren si ENTERO).
function dropTok(si){return 'd'+si;}
function dropSetOn(routine,ei,si){return localStorage.getItem(`drop_${routine.id}_${ei}_${si}`)==='1';}
// `rerender`: el guiado pasa gmRender para que la fila 🔻 aparezca/desaparezca.
// (El default clásico renderClientExList se retiró en F5b — sin rerender, no-op.)
function addDropSet(routine,ei,si,rerender){
  localStorage.setItem(`drop_${routine.id}_${ei}_${si}`,'1');
  if(navigator.vibrate)navigator.vibrate(25);
  toast(`🔻 Dropset añadido a la serie ${si+1}`);
  (rerender||(()=>{}))();
}
function removeDropSet(routine,ei,si,rerender){
  localStorage.removeItem(`drop_${routine.id}_${ei}_${si}`);
  const tok=dropTok(si); ['kg','reps'].forEach(f=>setLog(routine.id,ei,tok,f,'')); setDone(routine.id,ei,tok,false);
  (rerender||(()=>{}))();
}
// Si una adaptación reduce las series (check-in "Cansado"/"Con dolor", o el coach recorta el
// plan), un dropset configurado en una serie que ya NO existe quedaba huérfano e invisible.
// Lo reubicamos a la última serie vigente para no perder la intención del usuario, migrando su
// peso/reps/✓. Solo sobrevive el de mayor índice; los demás huérfanos se descartan. Idempotente.
function _rehomeOrphanDropsets(routine){
  if(!routine) return;
  const rid=routine.id;
  (routine.exercises||[]).forEach((ex,ei)=>{
    const sets=parseInt(ex.sets)||3; if(sets<1) return;
    const last=sets-1;
    const prefix=`drop_${rid}_${ei}_`;
    const orphans=Object.keys(localStorage)
      .filter(k=>k.indexOf(prefix)===0)
      .map(k=>parseInt(k.slice(prefix.length)))
      .filter(si=>!isNaN(si)&&si>=sets)
      .sort((a,b)=>b-a); // de mayor a menor: el más alto se reubica, el resto se quita
    if(!orphans.length) return;
    let lastHas=dropSetOn(routine,ei,last);
    orphans.forEach(si=>{
      if(!lastHas){
        const from=dropTok(si), to=dropTok(last);
        ['kg','reps'].forEach(f=>{ const v=getLog(rid,ei,from,f); if(v) setLog(rid,ei,to,f,v); });
        if(isDone(rid,ei,from)) setDone(rid,ei,to,true);
        localStorage.setItem(`drop_${rid}_${ei}_${last}`,'1');
        lastHas=true;
      }
      removeDropSet(routine,ei,si,()=>{}); // limpia config + logs del huérfano, sin re-render
    });
  });
}
// (`clearWarmDropDone` RETIRADA el 2026-09-20: desmarcaba a mano el calentamiento y los dropsets
//  recorriendo los ejercicios, y su único llamador es hoy `_wipeSessionFlags`, que los cubre con el
//  barrido por prefijo `done_<rid>_` sin que se le escape ningún índice viejo. Una sola puerta.)
// Peso de dropset ≈ 70% del peso registrado en SU serie (o del sugerido). v843 · en una máquina asistida, la ayuda que
// deja ese 70 % según el peso de la persona (`dropKgDe`). v844 · `bar` = la barra que ELIGIÓ, y 0 = la barra sola.
function _dropKg(routine,ex,ei,si,bar){
  const kg=parseFloat(getLog(routine.id,ei,si,'kg'))||_suggestKg(ex)||parseFloat(ex.defaultKg)||0;
  return dropKgDe(ex,kg,_entrenoPesoDe(DB.clients.find(x=>x.id===CUR.clientId)),bar);
}
// (buildDropRow — la fila de dropset de la tarjeta clásica — RETIRADA en F5b 2026-07-06;
// el guiado pinta la suya vía gmAuxRowHTML con las MISMAS claves d<si>.)
// Gesto: deslizar una serie (peso) a la DERECHA ALTERNA su dropset (añade si no hay,
// quita si ya hay). Solo actúa si el arrastre es claramente horizontal (no interfiere
// con scroll ni con tipear). La etiqueta del reveal dice "Quitar" cuando ya está activo.
function attachDropSwipe(row,routine,ei,si,rerender){
  let x0=0,y0=0,dx=0,dragging=false,decided=false,horiz=false;
  const TH=64;
  row.addEventListener('touchstart',e=>{
    if(e.touches.length!==1)return;
    x0=e.touches[0].clientX;y0=e.touches[0].clientY;dx=0;dragging=true;decided=false;horiz=false;
    row.style.transition='none';
  },{passive:true});
  row.addEventListener('touchmove',e=>{
    if(!dragging)return;
    dx=e.touches[0].clientX-x0; const dy=e.touches[0].clientY-y0;
    if(!decided&&(Math.abs(dx)>8||Math.abs(dy)>8)){decided=true;horiz=Math.abs(dx)>Math.abs(dy);}
    if(decided&&horiz){
      e.preventDefault();
      const t=Math.max(0,Math.min(dx,100));
      row.style.transform=`translateX(${t}px)`;
      const w=row.parentElement; if(w)w.classList.toggle('revealing',t>14);
    }
  },{passive:false});
  const end=()=>{
    if(!dragging)return; dragging=false;
    const fire=horiz&&dx>=TH;
    row.style.transition='transform .18s'; row.style.transform='';
    const w=row.parentElement; if(w)w.classList.remove('revealing');
    if(fire) dropSetOn(routine,ei,si)?removeDropSet(routine,ei,si,rerender):addDropSet(routine,ei,si,rerender);
  };
  row.addEventListener('touchend',end);
  row.addEventListener('touchcancel',end);
}

// (setLogInputsHTML y setDoneToast — inputs/toast de la tarjeta clásica — RETIRADOS en
// F5b 2026-07-06; el guiado usa gmSetCellsHTML y sus propios toasts.)

// ── Wake Lock: mantener pantalla encendida durante timers ──
// ── MANTENER LA PANTALLA ENCENDIDA ─────────────────────────────────────
// 🔴 EL SISTEMA OPERATIVO SUELTA EL CANDADO SOLO cuando la página deja de verse — y NO lo
//    devuelve al volver. Sin re-pedirlo, basta con mirar una notificación a mitad del descanso
//    para que la pantalla se apague en la siguiente serie, sin que nada haya fallado.
//    `_wakeWanted` recuerda si ALGUIEN lo quiere ahora mismo; es lo único que sabe si
//    re-pedirlo al volver. Sin esa memoria no hay forma de distinguir «nadie lo quiere» de
//    «el sistema me lo quitó».
let aviWakeLock=null, _wakeWanted=false;
async function reqWake(){
  _wakeWanted=true;
  // 🔒 IDEMPOTENTE: `gmShowRest` corre en CADA serie, y pedir un candado nuevo teniendo uno
  //    no reemplaza al anterior — lo deja colgado. Con una rutina de 24 series eso son 24
  //    candados vivos que nadie suelta.
  if(aviWakeLock)return;
  try{
    if(!('wakeLock'in navigator))return;
    aviWakeLock=await navigator.wakeLock.request('screen');
    // El sistema lo suelta por su cuenta al ocultarse la página: hay que enterarse, o
    // `aviWakeLock` queda apuntando a un candado muerto y el guard de arriba impide re-pedirlo.
    aviWakeLock.addEventListener('release',()=>{aviWakeLock=null;});
  }catch(e){}
}
// 🔒 IDEMPOTENTE A PROPÓSITO: soltarlo sin tenerlo no hace nada. Así cada salida puede
//    llamarlo sin preguntar de qué timer venía — y ese «preguntar» es justo lo que dejó el
//    candado colgado cuando se cerraba el guiado durante un isométrico o un cardio (v569).
function relWake(){
  _wakeWanted=false;
  try{if(aviWakeLock){aviWakeLock.release();aviWakeLock=null;}}catch(e){}
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible' && _wakeWanted && !aviWakeLock) reqWake();
});

// (El HIIT clásico — buildHiitCard/startHiit/stopHiit — y el cronómetro isométrico
// clásico — HOLD/_endHoldUI/cancelHold/startHoldTimer — se RETIRARON en F5b 2026-07-06.
// El guiado tiene los suyos: gmRenderHiit/gmStartHiit/gmStopHiit y gmHoldTimer, con la
// misma semántica v245: ámbar, cancelar honesto, marca sola al llegar a 0.)

// ── Sincroniza campos de config del formulario de ejercicio según el tipo ──
function exFormSync(){
  const t=document.getElementById('ex-t').value;
  const hiitRow=document.getElementById('ex-hiit-row');
  const holdRow=document.getElementById('ex-hold-row');
  if(hiitRow)hiitRow.style.display=t==='HIIT'?'':'none';
  if(holdRow)holdRow.style.display=t==='Isométrico'?'':'none';
}

// Devuelve true si reinició (el guiado lo usa para re-sincronizar su estado GM).
// ── Identidad de sesión (fix pérdida de datos, Camilo 2026-07-03) ──
// El historial se de-duplicaba por (rutina + día), así que un SEGUNDO entreno de la misma rutina
// el mismo día PISABA al primero (Camilo entrenó pierna en la mañana y al reiniciar por la tarde
// mientras probaba el guiado se borró el de la mañana). Ahora cada sesión tiene id propio: se
// acuña al arrancar fresca (día nuevo o reiniciar) y saveSessionToHistory hace match por ese id
// → un reinicio crea una entrada NUEVA, no destruye la anterior. Regla: nunca perder un entreno.
function _sessionIdKey(rid){ return 'session_id_'+rid; }
function currentSessionId(rid){ try{ return localStorage.getItem(_sessionIdKey(rid))||''; }catch(e){ return ''; } }
function startNewSession(rid){ const id=uid(); try{ localStorage.setItem(_sessionIdKey(rid),id); }catch(e){} _prsClearStash(rid); return id; }

// ── Los récords logrados DURANTE la sesión (v483) ────────────────────────────────────────────
// Desde v483 el récord se escribe en cuanto se marca la serie (auto-guardado parcial), no solo al
// terminar — ver el porqué en `updateClientProgress`. Sin esto la celebración del final se
// quedaría MUDA: al llegar al 100%, `isBetterPR` ya no ve nada nuevo porque el récord se guardó
// tres series antes. Se apartan POR SESIÓN (no en memoria) para que sobrevivan a un recargue de
// la app a mitad de entreno, que es justo cuando más se usa el auto-guardado.
function _prsStashKey(rid){ const sid=currentSessionId(rid); return sid?('prsnew_'+sid):''; }
function _prsReadStash(rid){ const k=_prsStashKey(rid); if(!k)return []; try{ return JSON.parse(localStorage.getItem(k)||'[]')||[]; }catch(e){ return []; } }
function _prsClearStash(rid){ const k=_prsStashKey(rid); if(k){ try{ localStorage.removeItem(k); }catch(e){} } }
function _prsStashSession(routine,nuevos){
  if(!nuevos||!nuevos.length)return nuevos;
  const k=_prsStashKey(routine.id); if(!k)return nuevos;
  try{ localStorage.setItem(k,JSON.stringify(_prsReadStash(routine.id).concat(nuevos))); }catch(e){}
  return nuevos;
}
// Une lo apartado con lo que se acabe de lograr en la última serie. Un ejercicio puede haber
// mejorado VARIAS veces en la misma sesión: se queda la última marca (la más alta) pero con el
// `prev` de la primera, que es contra lo que de verdad se comparó al empezar el entreno.
function _prsMergeSession(routine,nuevos){
  const todos=_prsReadStash(routine.id).concat(nuevos||[]);
  const por=new Map();
  todos.forEach(p=>{ if(!p||!p.name)return; const a=por.get(p.name); por.set(p.name, a?Object.assign({},p,{prev:a.prev,isNew:a.isNew}):p); });
  _prsClearStash(routine.id);
  return Array.from(por.values());
}

// Borra TODO lo que marca «esto ya lo hice» de una sesión: las series, el calentamiento de la
// sesión y los sets de calentamiento/dropsets por ejercicio. NO toca los kg ni las reps (esos se
// conservan como sugerencia) ni el historial ya guardado.
// 🔴 Nace el 20-sep-2026 porque esta limpieza vivía COPIADA a mano en dos sitios (`resetSession` y
// `checkAndResetSession`) y el tercero que la necesitaba no la tenía: «Entrenar otra vez». Una
// limpieza duplicada a mano es una lista de la que siempre se olvida alguien — y el olvidado aquí
// era justo el camino por el que la persona pide EXPLÍCITAMENTE empezar de nuevo.
// 🔒 Barre por PREFIJO (`done_<rid>_`) en vez de recorrer los ejercicios, y esa es la parte que
// importa: un solo barrido cubre las series, el token de calentamiento por ejercicio (`w0`) y los
// dropsets (`d<si>`), y no se le escapa nada cuando el coach cambió el número de series o el ánimo
// adaptó la rutina DESPUÉS de haberse marcado — recorrer `exercises` deja vivas justo las marcas de
// los índices que ya no existen, que es de donde salía el «esto ya está hecho» fantasma.
// `log_<rid>_` (los kg y las reps) es OTRO prefijo y no se toca: se conservan como sugerencia.
function _wipeSessionFlags(routine){
  if(!routine||!routine.id)return;
  const p='done_'+routine.id+'_';
  try{ Object.keys(localStorage).filter(k=>k.indexOf(p)===0).forEach(k=>localStorage.removeItem(k)); }catch(_e){}
  // v682: las reps en reserva viven en `log_…_rir`, y los `log_` se HEREDAN al día siguiente como
  // sugerencia. Lo de ayer no puede quedar marcado hoy: se borran con el día (y con «Reiniciar»).
  const lp='log_'+routine.id+'_';
  try{ Object.keys(localStorage).filter(k=>k.indexOf(lp)===0&&/_rir$/.test(k)).forEach(k=>localStorage.removeItem(k)); }catch(_e){}
  // v689: la pregunta del salto es de ESTA sesión: mañana se compara de nuevo.
  const sp='salto_'+routine.id+'_';
  try{ Object.keys(localStorage).filter(k=>k.indexOf(sp)===0).forEach(k=>localStorage.removeItem(k)); }catch(_e){}
  clearWarmup(routine.id);
}
// v682 · la serie que lleva las reps en reserva: la ÚLTIMA de trabajo del ejercicio.
function rirSetIndex(ex){ return Math.max(0,(parseInt(ex&&ex.sets)||3)-1); }
function sessionRir(routine,ei,ex){
  if(!routine||!ex||typeof rirValue!=='function') return null;
  return rirValue(getLog(routine.id,ei,rirSetIndex(ex),'rir'));
}
function resetSession(){
  const routine=CUR.activeRoutine;if(!routine)return false;
  if(!confirm('¿Reiniciar el entrenamiento de hoy? Se borrarán las series completadas pero se conservarán los pesos.'))return false;
  _wipeSessionFlags(routine);
  localStorage.removeItem(`session_date_${routine.id}`);
  startNewSession(routine.id); // reiniciar = sesión NUEVA → no pisa la entrada de historial ya guardada
  // (F5b: la limpieza de timers/overlay del guiado la hace gmResetSession, que es quien llama.)
  updateClientProgress(routine);toast('↺ Sesión reiniciada');
  return true;
}

// Preparación de la sesión del día, INDEPENDIENTE del modo (clásica o guiado): reset
// diario + reubicación de dropsets huérfanos. Debe correr al entrar a "Hoy" ANTES de
// cualquier render — cuando el guiado sea la pantalla principal (plan unificación F2),
// la lista clásica puede no renderizar nunca, así que esto no puede vivir dentro de
// renderClientExList. La llaman renderClientToday y openGuidedEmbedded; es idempotente
// dentro del mismo día.
function prepareTodaySession(routine){
  // Blindaje (F4): un hueco null/undefined en exercises (dato corrupto por sync/edición) haría
  // lanzar tanto a la clásica (checkAndResetSession recorre exercises) como al guiado
  // (gmRebuild/guidedStepOrder) → "Hoy" en blanco. Ignoramos los huecos aquí, en la raíz común
  // de ambas vistas. No-op si no hay huecos (no cambia índices en el caso sano).
  if(routine && Array.isArray(routine.exercises) && routine.exercises.some(e=>!e)) routine.exercises=routine.exercises.filter(Boolean);
  checkAndResetSession(routine);
  _rehomeOrphanDropsets(routine);
}

// SESSION RESET: clear done flags if last session was a different day (keep kg/reps as suggestions)
function checkAndResetSession(routine){
  const dateKey=`session_date_${routine.id}`;
  const lastDate=localStorage.getItem(dateKey);
  const today=new Date().toDateString();
  if(lastDate&&lastDate!==today){
    _wipeSessionFlags(routine); // series + calentamiento de la sesión + sets/dropsets: todo es por día
    _sweepOrphanSessionKeys(routine); // limpia log_/done_ de ei/si que ya no existen
    startNewSession(routine.id); // día nuevo = sesión nueva (entrada de historial aparte)
  }
  localStorage.setItem(dateKey,today);
}
// Barre las claves de sesión (log_/done_) de índices que ya no existen en la rutina: si el
// coach reduce las series o reordena/quita ejercicios, esos índices quedaban huérfanos y los
// `log_` NUNCA se borraban → crecían sin límite (riesgo de llenar localStorage). Auditoría 2026-06-21.
function _sweepOrphanSessionKeys(routine){
  try{
    const valid=new Set();      // 'ei_si' / 'ei_dSi' / 'ei_WARM' vigentes (por-serie)
    const validEi=new Set();    // 'ei' vigentes (por-ejercicio: lastre_/wshow_)
    (routine.exercises||[]).forEach((ex,ei)=>{
      validEi.add(String(ei));
      const sets=parseInt(ex.sets)||3;
      for(let si=0;si<sets;si++){ valid.add(ei+'_'+si); valid.add(ei+'_'+dropTok(si)); }
      valid.add(ei+'_'+WARM_SI);
    });
    const rid=routine.id;
    const dp='done_'+rid+'_', drp='drop_'+rid+'_', lp='log_'+rid+'_';
    const exP=_SK_EX.map(kind=>kind+'_'+rid+'_'); // ['lastre_<rid>_','wshow_<rid>_']
    Object.keys(localStorage).forEach(k=>{
      // por-serie con suffix 'ei_si' (done_/drop_): mismo formato → misma comprobación
      if(k.indexOf(dp)===0){ const t=k.slice(dp.length); if(!valid.has(t)) localStorage.removeItem(k); return; }
      if(k.indexOf(drp)===0){ const t=k.slice(drp.length); if(!valid.has(t)) localStorage.removeItem(k); return; }
      // log_ con suffix 'ei_si_field' → recortar el último '_field'
      if(k.indexOf(lp)===0){ const rest=k.slice(lp.length); const i=rest.lastIndexOf('_'); const t=i>0?rest.slice(0,i):rest; if(!valid.has(t)) localStorage.removeItem(k); return; }
      // por-ejercicio con suffix 'ei' (lastre_/wshow_)
      for(const p of exP){ if(k.indexOf(p)===0){ const t=k.slice(p.length); if(!validEi.has(t)) localStorage.removeItem(k); return; } }
    });
  }catch(e){ warn('AVI: barrido de claves de sesión falló (no bloquea):',e&&e.message); }
}

// ══════════ REORDENAR / SUSTITUIR EJERCICIOS (usuario, en "Hoy") ══════════
// Las claves de sesión se indexan por (routineId, ei). Al reordenar movemos TAMBIÉN todas
// para que sigan al ejercicio (no al índice): por-serie log_/done_/drop_ (suffix `ei_si…`)
// y por-ejercicio lastre_/wshow_ (clave exacta, sin si). Antes solo se movían log_/done_ →
// el dropset/lastre/calentamiento quedaba pegado al índice viejo: fila de dropset fantasma,
// peso del dropset perdido, lastre/🔥 en el ejercicio equivocado (bug #5 auditoría 2026-06-30).
// Al sustituir las limpiamos (es otro ejercicio). Las ediciones viven en una COPIA de trabajo
// en memoria (CUR.todayWorking); el plan guardado no se toca hasta confirmar al finalizar.
// Ver feedback_avi_practicidad_usuario.
const _SK_SET=['log','done','drop'];   // por-serie: clave `${kind}_${rid}_${ei}_${si}…`
const _SK_EX=['lastre','wshow','barra','salto','exid']; // por-ejercicio: clave exacta `${kind}_${rid}_${ei}` (v681: barra · v689: salto · v730: exid)
function _swapSessionKeys(rid,a,b){
  const grab=idx=>{ const out=[];
    _SK_SET.forEach(kind=>{ const p=`${kind}_${rid}_${idx}_`;
      Object.keys(localStorage).forEach(k=>{ if(k.indexOf(p)===0)out.push([kind,k.slice(p.length),localStorage.getItem(k),false]); }); });
    _SK_EX.forEach(kind=>{ const ek=`${kind}_${rid}_${idx}`; const v=localStorage.getItem(ek); if(v!=null)out.push([kind,'',v,true]); });
    return out; };
  const A=grab(a),B=grab(b);
  const wipe=idx=>{
    _SK_SET.forEach(kind=>{ const p=`${kind}_${rid}_${idx}_`; Object.keys(localStorage).forEach(k=>{ if(k.indexOf(p)===0)localStorage.removeItem(k); }); });
    _SK_EX.forEach(kind=>localStorage.removeItem(`${kind}_${rid}_${idx}`)); };
  wipe(a); wipe(b);
  const put=(es,idx)=>es.forEach(([kind,suf,val,isEx])=>localStorage.setItem(isEx?`${kind}_${rid}_${idx}`:`${kind}_${rid}_${idx}_${suf}`,val));
  put(A,b); put(B,a);
}
function _clearSessionKeys(rid,idx){
  _SK_SET.forEach(kind=>{ const p=`${kind}_${rid}_${idx}_`; Object.keys(localStorage).forEach(k=>{ if(k.indexOf(p)===0)localStorage.removeItem(k); }); });
  _SK_EX.forEach(kind=>localStorage.removeItem(`${kind}_${rid}_${idx}`));
}
// ── LOS PESOS SIGUEN A SU EJERCICIO CUANDO EL PLAN CAMBIA POR DEBAJO (v730) ─────────────────────
// 🔴 REPORTE DEL PO (8-nov): *«al mover el orden de los ejercicios en las rutinas los pesos no se
// mueven con el ejercicio… si cambio press de banca por elevaciones laterales los pesos de press se
// quedan en elevaciones laterales».* Reproducido (`_repro-orden-plan.mjs`): 100 kg anotados en el
// press de banca aparecían en el press militar en cuanto llegaba el plan reordenado, y un ejercicio
// que entraba en el puesto de otro QUITADO heredaba sus kilos.
// LA CAUSA: las claves van por POSICIÓN y se heredan como sugerencia; el reorden del EDITOR (`moveEx`)
// cambia solo el plan —y casi siempre en OTRO teléfono, el del coach—, así que nadie puede mover las
// claves en el momento. Se arregla en el teléfono que entrena: `exid_<rid>_<ei>` anota de qué
// ejercicio son las claves de cada puesto (viaja con ellas: está en `_SK_EX` y en `MV_MUST_RE`) y,
// antes de pintar «Hoy», `sessionKeyRemap` (avi-core, PURA) dice a dónde se va cada puesto.
// El formato de las claves de sesión NO cambia (doctrina). Sin anotación todavía —sesiones de antes
// de esta versión— el dueño sale de la última sesión guardada de ESA rutina: sus ejercicios están en
// el mismo orden en que se escribieron las claves.
// 🔒 Corre sobre la rutina BASE (plan o copia de trabajo de hoy), nunca sobre la adaptada al ánimo:
// `applyMood` quita el último ejercicio cuando la persona está cansada, y con esa lista sus kilos se
// borrarían por un cambio que es solo de hoy.
const _exOwnerId=e=>e?(e.id||(e.name?'n:'+e.name:null)):null;
function _grabSessionKeysAt(rid,idx){
  const out=[];
  _SK_SET.forEach(kind=>{ const p=`${kind}_${rid}_${idx}_`;
    Object.keys(localStorage).forEach(k=>{ if(k.indexOf(p)===0)out.push([kind,k.slice(p.length),localStorage.getItem(k),false]); }); });
  _SK_EX.forEach(kind=>{ const v=localStorage.getItem(`${kind}_${rid}_${idx}`); if(v!=null)out.push([kind,'',v,true]); });
  return out;
}
function remapSessionKeysToOwners(routine,clientId){
  if(!routine||!routine.id||typeof sessionKeyRemap!=='function')return;
  try{
    const rid=routine.id;
    const current=(routine.exercises||[]).filter(Boolean).map(_exOwnerId);
    const tp='exid_'+rid+'_';
    const keys=Object.keys(localStorage);
    const owners=[]; let tags=false, maxIdx=-1;
    keys.forEach(k=>{ if(k.indexOf(tp)===0){ const i=parseInt(k.slice(tp.length),10); if(i>=0){ owners[i]=localStorage.getItem(k); tags=true; } } });
    // Hasta qué puesto hay claves (las que no tienen dueño también cuentan: si un dueño llega a ese
    // puesto, las suyas no pueden quedar mezcladas con las viejas).
    _SK_SET.concat(_SK_EX).forEach(kind=>{ if(kind==='exid')return; const p=kind+'_'+rid+'_';
      keys.forEach(k=>{ if(k.indexOf(p)===0){ const i=parseInt(k.slice(p.length),10); if(i>maxIdx)maxIdx=i; } }); });
    // Sin anotación, el dueño sale de la última sesión guardada… salvo que HOY haya una copia de
    // trabajo (la persona reordenó en «Hoy»): `todayMoveEx` ya movió las claves con ella y la última
    // sesión guardada puede ser de antes de ese reorden. Ahí las claves ya cuadran con la copia.
    if(!tags&&!(CUR.todayWorking&&CUR.todayWorking.id===rid)){
      const h=((DB.history&&DB.history[clientId])||[]).find(x=>x&&x.routineId===rid&&Array.isArray(x.exercises));
      if(h) h.exercises.forEach((e,i)=>{ owners[i]=_exOwnerId(e); });
    }
    if(maxIdx>=0){
      const len=Math.max(owners.length,maxIdx+1);
      const map=sessionKeyRemap(Array.from({length:len},(_,i)=>owners[i]==null?null:owners[i]),current);
      if(map){
        const moved=Object.keys(map).map(oi=>[+oi,map[oi],_grabSessionKeysAt(rid,+oi)]);
        moved.forEach(([oi])=>_clearSessionKeys(rid,oi));
        moved.forEach(([,ni,es])=>{ if(ni>=0) es.forEach(([kind,suf,val,isEx])=>localStorage.setItem(isEx?`${kind}_${rid}_${ni}`:`${kind}_${rid}_${ni}_${suf}`,val)); });
      }
    }
    // Desde aquí cada puesto queda anotado con el ejercicio que lo ocupa hoy.
    current.forEach((id,i)=>{ if(id)localStorage.setItem(tp+i,id); else localStorage.removeItem(tp+i); });
    Object.keys(localStorage).forEach(k=>{ if(k.indexOf(tp)===0&&!(parseInt(k.slice(tp.length),10)<current.length))localStorage.removeItem(k); });
  }catch(e){ warn('AVI: reubicar los pesos al cambiar el plan falló (no bloquea):',e&&e.message); }
}
// ── EL REORDEN TIENE QUE SOBREVIVIR A UNA RECARGA (v538) ─────────────────────────────────────
// 🔴 REPORTE DEL PO (24-ago): *«si no pude empezar con press inclinado y lo roté por press plano,
// cuando la app se actualiza la rutina vuelve a su orden — y si en plano levanto 100 y en inclinado
// 70, inclinado me queda con 100 y plano con 70. Y eso le debe pasar a todo el que entrene.»*
// Tenía razón, y reproducido contra su rutina real: anotó 100 en un ejercicio y 70 en el otro, y
// tras recargar **los dos pesos salieron intercambiados**.
// LA CAUSA es que este cambio tenía **una mitad en memoria y la otra en disco**: el reorden vivía
// solo en `CUR.todayWorking`, pero las series se guardan por POSICIÓN
// (`log_<rid>_<ei>_<si>_kg`) y al rotar se intercambian también esas claves para que cuadre. Al
// recargar se pierde la mitad de memoria, la rutina vuelve a su orden guardado y **las claves
// intercambiadas se quedan**: cada peso acaba en el ejercicio del vecino.
// ⚠️ NO se arregla cambiando el formato de las claves de sesión — está prohibido por doctrina
// (rompe las sesiones en curso de gente real). Se arregla persistiendo la otra mitad.
// Se guarda POR DÍA, igual que `session_date_<rid>`, y es LOCAL a propósito: es una decisión de
// hoy, no un cambio del plan (ese lo pregunta `offerKeepReorder` al terminar).
function _workKey(rid){ return 'work_'+rid; }
function _saveTodayWork(w){
  try{
    if(!w||!w.id)return;
    localStorage.setItem(_workKey(w.id), JSON.stringify({
      d:new Date().toDateString(),
      ex:(w.exercises||[]).filter(Boolean).map(e=>({id:e.id,sets:e.sets,reps:e.reps,restSec:e.restSec})),
      dc:Array.isArray(w.decididos)?w.decididos:[],   // v822 · los cambios ya decididos «Solo hoy»
    }));
  }catch(e){}
}
function clearTodayWork(rid){ try{ localStorage.removeItem(_workKey(rid)); }catch(e){} }
// Reconstruye la copia de trabajo guardada. Devuelve null si no hay, si es de otro día o si algún
// ejercicio ya no se puede resolver — en ese caso manda el plan guardado: **antes el orden normal
// que un plan a medias**.
// Lee el guardado y delega la reconstrucción en `restoreWorkOrder` (avi-core, PURA). Aquí solo
// vive el acceso a disco: la regla —que caduca por día y que es todo-o-nada— se prueba allá, y no
// con un check de texto. (Los dos sabotajes que la atacaban salían VERDES cuando la afirmación era
// «la palabra `toDateString` aparece en la función».)
function _restoreTodayWork(baseR){
  try{
    if(typeof restoreWorkOrder!=='function')return null;
    const raw=localStorage.getItem(_workKey(baseR.id)); if(!raw)return null;
    const g=JSON.parse(raw);
    const exercises=restoreWorkOrder(g,baseR.exercises,DB.exercises,new Date().toDateString());
    // v822 · lo que ya se respondió «Solo hoy» sobrevive a la recarga: al terminar no se vuelve a preguntar.
    const decididos=(Array.isArray(g&&g.dc)?g.dc:[]).filter(x=>x&&x.v!=null&&x.n!=null);
    return exercises?{...baseR,exercises,decididos}:null;
  }catch(e){ return null; }
}
// Copia de trabajo del día (se crea al primer cambio; ligada a la rutina base por id).
function _todayWork(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return null;
  const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
  const today=days[new Date().getDay()];
  const autoR=(c.routines||[]).find(r=>r.day===today)||(c.routines||[]).find(r=>r.day==='Libre');
  const baseR=CUR.todayOverride||autoR; if(!baseR)return null;
  if(!CUR.todayWorking||CUR.todayWorking.id!==baseR.id){
    CUR.todayWorking=_restoreTodayWork(baseR)
      ||{...baseR,exercises:(baseR.exercises||[]).map(e=>({...e}))};
  }
  return CUR.todayWorking;
}
// Se llama al PINTAR «Hoy»: si la persona dejó un reorden de hoy sin confirmar, se recupera antes
// de que la pantalla se dibuje con el orden guardado. Sin esto, `_todayWork` solo lo recuperaría
// al hacer OTRO cambio — o sea, nunca, porque para entonces ya vio el plan al revés.
function restoreTodayWorkIfAny(baseR){
  if(!baseR||!baseR.id)return null;
  if(CUR.todayWorking&&CUR.todayWorking.id===baseR.id)return CUR.todayWorking;
  const w=_restoreTodayWork(baseR);
  if(w){ CUR.todayWorking=w; CUR.todayDirty=true; }
  return w;
}
// Devuelve `true` si de verdad se movió (v572): el guiado lo necesita para no repintar ni
// anclar la vista cuando el toque no cambió nada (↑ en el primero, ↓ en el último).
// 🔒 El re-render va AQUÍ y no en quien llama: `renderClientToday` es el único sitio que
// re-deriva la rutina activa desde la copia de trabajo Y le vuelve a aplicar el ánimo del día.
// Repintar solo el guiado sobre `CUR.todayWorking` se saltaría esa adaptación.
function todayMoveEx(ei,dir){
  const w=_todayWork(); if(!w)return false; const exs=w.exercises; const j=ei+dir;
  if(j<0||j>=exs.length)return false;
  const t=exs[ei];exs[ei]=exs[j];exs[j]=t;
  _swapSessionKeys(w.id,ei,j);
  if(typeof normalizeBisets==='function')normalizeBisets(exs);
  _saveTodayWork(w);            // v538: la otra mitad del cambio, para que sobreviva a una recarga
  CUR.todayDirty=true;
  const c=DB.clients.find(x=>x.id===CUR.clientId); renderClientToday(c,CUR.todayOverride);
  return true;
}
function todaySubstitute(ei){
  const w=_todayWork(); if(!w)return; const ex=w.exercises[ei]; if(!ex)return;
  // v809: con un cardio o un HIIT corriendo, se pregunta ANTES de abrir el selector (el descanso se para sin preguntar).
  _antesDeCambiarHoy(function(){
    CUR.subEi=ei; pickerTarget='substitute';
    // v836 · Si hoy en ese puesto sale OTRO ejercicio (la versión sin salto de `applyMood`), se cambia el de hoy y nada
    // más: con «Siempre» se borraba del plan el original, que la persona ni estaba viendo.
    const _hoy=(CUR.activeRoutine&&CUR.activeRoutine.id===w.id&&(CUR.activeRoutine.exercises||[])[ei])||null;
    CUR.subSoloHoy=!!(_hoy&&_hoy.sinSaltoDe);
    const _ve=CUR.subSoloHoy?_hoy:ex;   // el que se ve en la pantalla
    pkModoElegir(false);   // v822 · cada cambio empieza en «Solo hoy»: el plan nunca cambia sin tocar «Siempre»
    CUR.subFrom={id:_ve.id,name:_ve.name||''};   // v808: el que se cambia (el selector lo quita y busca su alternativa)
    CUR.pkFilter=_ve.muscle||'all'; CUR.pkEnv='all';
    const es=document.getElementById('pk-env'); if(es)es.value='all';
    if(typeof _pkResetQ==='function')_pkResetQ();
    buildFilterBtns('pk-f',pkFilter,CUR.pkFilter); renderPickerForTarget(); om('m-picker');
  });
}
// v822 · «Solo hoy | Siempre» arriba del selector cuando se cambia un ejercicio de Hoy (tanda 2, opción A).
function pkModoElegir(siempre){
  CUR.subSiempre=!!siempre;
  const s=document.getElementById('pk-solo'), p=document.getElementById('pk-siempre');
  if(s) s.setAttribute('aria-checked',String(!CUR.subSiempre));
  if(p) p.setAttribute('aria-checked',String(!!CUR.subSiempre));
}
function _applySubstitute(newEx){
  const w=_todayWork(); if(!w)return; const ei=CUR.subEi; const old=w.exercises[ei]; if(!old)return;
  // v809 · los relojes ya se resolvieron al ABRIR el selector (`todaySubstitute` → `gmAntesDeCambiar`).
  // Conserva el VOLUMEN planeado (series/reps/descanso); cambia el movimiento.
  w.exercises[ei]={...newEx,sets:old.sets,reps:old.reps,restSec:old.restSec};
  // v746 · queda una línea para el coach: qué cambió por cuál y cuándo (sin tablas nuevas, viaja en el perfil).
  try{
    const _cs=DB.clients.find(x=>x.id===CUR.clientId);
    if(_cs&&typeof swapLogAdd==='function'&&swapLogAdd(_cs,{rid:w.id,rn:w.name,from:old,to:newEx}))sv('ax_c',DB.clients);
  }catch(e){ warn('AVI: registro del cambio de ejercicio falló (no bloquea):',e&&e.message); }
  delete w.exercises[ei].ssNext; // no heredar la pareja de biserie del anterior
  if(typeof normalizeBisets==='function')normalizeBisets(w.exercises);
  _clearSessionKeys(w.id,ei); // ejercicio nuevo → empieza limpio
  // v822 · la respuesta se aplica AHORA. «Siempre» cambia ese ejercicio en el plan (y nada más: ni el orden de
  // hoy ni otros cambios de hoy); «Solo hoy» queda anotado para que el cierre no vuelva a preguntar por él.
  let _siempre=false;
  try{
    const _cp=DB.clients.find(x=>x.id===CUR.clientId);
    const _st=_cp&&(_cp.routines||[]).find(r=>r.id===w.id);
    if(CUR.subSiempre&&!CUR.subSoloHoy&&_st){
      const _np=planConCambioSiempre(_st.exercises,old.id,newEx,w.decididos,ei);
      if(_np){
        _st.exercises=_np;
        if(typeof normalizeBisets==='function')normalizeBisets(_st.exercises);
        sv('ax_c',DB.clients); _siempre=true;
      }
    }
    w.decididos=_siempre
      ? (w.decididos||[]).filter(x=>x&&String(x.n)!==String(old.id))
      : cambioDecididoAnotar(w.decididos,old,newEx);
  }catch(e){ warn('AVI: aplicar «Solo hoy / Siempre» falló (no bloquea):',e&&e.message); }
  CUR.subSiempre=false;
  _saveTodayWork(w);            // v538: igual que el reorden — media mitad en memoria no sirve
  CUR.todayDirty=true; cm('m-picker');
  // v572: MISMO trato que el reorden — el botón 🔄 vive en la misma fila que ↑↓ y traía el patrón
  // viejo: dos repintados completos y el scroll diferido del re-embebido llevándose la pantalla
  // al ejercicio activo 120 ms después. Un repintado, anclado en la tarjeta que se sustituye.
  // v806/v809: los relojes ya se resolvieron al abrir el selector, así que `renderClientToday` no se abstiene y re-embebe el guiado.
  const _pinta=function(){
    const c=DB.clients.find(x=>x.id===CUR.clientId); renderClientToday(c,CUR.todayOverride);
  };
  if(typeof _gmKeepAnchor==='function') _gmKeepAnchor('gm-ex-'+ei,_pinta); else _pinta();
  toast(_siempre?'✅ Cambiado también para la próxima':'🔄 Cambiado solo por hoy');
}
// Al finalizar: si la estructura (orden o ejercicios) cambió vs el plan guardado, ofrece
// conservarlo para la próxima. Si dice que no, el cambio fue solo por hoy.
// v819 · Antes esto era un `confirm()` del navegador. Ahora `cambioDeHoy` mide QUÉ cambió (avi-core
// `cambioRutinaHoy`), `offerKeepReorder(despues)` lo pregunta en la hoja de AVI y `guardarCambioDeHoy`
// aplica la respuesta. `despues` corre cuando ya respondió (la subida de nivel espera, no tapa la hoja).
function cambioDeHoy(){
  if(!CUR.todayDirty||!CUR.todayWorking) return null;
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c) return null;
  const stored=(c.routines||[]).find(r=>r.id===CUR.todayWorking.id); if(!stored) return null;
  // v822 · los cambios ya respondidos «Solo hoy» no cuentan: solo queda por preguntar lo que no se respondió.
  return cambioRutinaHoy(planConCambiosDeHoy(CUR.todayWorking.exercises,stored.exercises,CUR.todayWorking.decididos),stored.exercises);
}
function offerKeepReorder(despues){
  const fin=()=>{ if(typeof despues==='function') despues(); };
  const cambio=cambioDeHoy();
  if(cambio&&document.getElementById('m-terminar')){
    // Ya terminó: la hoja lleva solo la parte del cambio («¿Y la próxima vez?»).
    terminarPreguntar(terminarHojaModelo({done:1,total:1,cambio}),siempre=>{ guardarCambioDeHoy(siempre); fin(); });
    return;
  }
  guardarCambioDeHoy(false); fin();
}
function guardarCambioDeHoy(siempre){
  if(!CUR.todayDirty||!CUR.todayWorking){CUR.todayDirty=false;return;}
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c){CUR.todayDirty=false;return;}
  const stored=(c.routines||[]).find(r=>r.id===CUR.todayWorking.id);
  if(!stored){CUR.todayDirty=false;CUR.todayWorking=null;return;}
  // v822 · lo que se respondió «Solo hoy» en el momento vuelve a ser el del plan: un «Siempre» aquí (por un
  // reorden) guarda el orden, nunca un cambio que la persona dijo que era solo de hoy.
  const hoyPlan=planConCambiosDeHoy(CUR.todayWorking.exercises,stored.exercises,CUR.todayWorking.decididos);
  const a=hoyPlan.map(e=>e.id).join(',');
  const b=(stored.exercises||[]).map(e=>e.id).join(',');
  if(a!==b&&siempre){
    stored.exercises=hoyPlan.map(e=>({...e}));
    sv('ax_c',DB.clients); toast('✅ Guardado para la próxima');
  } else if(a!==b){ toast('Solo por hoy 👍'); }
  clearTodayWork(CUR.todayWorking&&CUR.todayWorking.id);   // v538: el reorden era de HOY
  CUR.todayDirty=false; CUR.todayWorking=null;
}

// v819 · La hoja `#m-terminar` («¿Terminas por hoy?»). `modelo` sale de `terminarHojaModelo` (avi-core) y
// `alOk(siempre)` recibe la respuesta del cambio («Solo hoy» = false). Cerrarla SIN elegir (tocar fuera, el
// botón atrás, Escape) es «Seguir entrenando» si preguntaba por terminar y «Solo hoy» si solo preguntaba por
// el cambio: el plan nunca cambia sin que la persona toque «Siempre».
let _terminar=null, _terminarObs=null;
function _trozosEn(el,trozos){
  if(!el) return;
  el.textContent='';
  (trozos||[]).forEach(p=>{
    if(p&&p.b!=null){ const b=document.createElement('b'); b.textContent=String(p.b); el.appendChild(b); }
    else if(p) el.appendChild(document.createTextNode(String(p.t||'')));
  });
}
function terminarPreguntar(modelo,alOk){
  const m=document.getElementById('m-terminar');
  if(!m||!modelo||(modelo.tipo!=='terminar'&&modelo.tipo!=='cambio')) return;
  const $=id=>document.getElementById(id);
  _terminar={tipo:modelo.tipo,alOk,siempre:false};
  $('te-t').textContent=modelo.titulo||'';
  _trozosEn($('te-s'),modelo.texto); $('te-s').hidden=!(modelo.texto&&modelo.texto.length);
  $('te-cambio').hidden=!modelo.cambio;
  _trozosEn($('te-cambio-tx'),cambioRutinaTexto(modelo.cambio,modelo.pregunta));
  terminarElegir(false);
  $('te-ok').textContent=modelo.ok||'Listo';
  $('te-no').textContent=modelo.no||''; $('te-no').hidden=!modelo.no;
  if(!_terminarObs&&typeof MutationObserver==='function'){
    _terminarObs=new MutationObserver(()=>{ if(!m.classList.contains('on')&&_terminar) _terminarSinElegir(); });
    _terminarObs.observe(m,{attributes:true,attributeFilter:['class']});
  }
  om('m-terminar');
}
function terminarElegir(siempre){
  if(_terminar) _terminar.siempre=!!siempre;
  const s=document.getElementById('te-solo'), p=document.getElementById('te-siempre');
  if(s) s.setAttribute('aria-checked',String(!siempre));
  if(p) p.setAttribute('aria-checked',String(!!siempre));
}
function terminarOk(){ const t=_terminar; _terminar=null; cm('m-terminar'); if(t&&typeof t.alOk==='function') t.alOk(!!t.siempre); }
function terminarNo(){ _terminarSinElegir(); cm('m-terminar'); }
function _terminarSinElegir(){
  const t=_terminar; _terminar=null;
  if(t&&t.tipo==='cambio'&&typeof t.alOk==='function') t.alOk(false);   // solo el cambio → «Solo hoy»
}

// (renderClientExList y updateBlockHeader — la LISTA CLÁSICA de "Hoy" completa —
// se RETIRARON en F5b 2026-07-06. El guiado embebido (gmRender, app-6) es la única vista.)

function updateVolSummary(routine,ei,sets,ex,el){
  if(!el)el=document.getElementById(`volsum_${ei}`);
  if(!el)return;
  const track=exTrack(ex);
  let totalVol=0,doneSets=0,totReps=0,totSecs=0,totMin=0;
  for(let si=0;si<sets;si++){
    if(isDone(routine.id,ei,si)){
      doneSets++;
      totalVol+=(parseFloat(getLog(routine.id,ei,si,'kg'))||0)*(parseFloat(getLog(routine.id,ei,si,'reps'))||0);
      totReps+=parseInt(getLog(routine.id,ei,si,'reps'))||0;
      totSecs+=parseInt(getLog(routine.id,ei,si,'secs'))||0;
      totMin+=parseFloat(getLog(routine.id,ei,si,'min'))||0;
    }
  }
  if(!doneSets){el.textContent='';return;}
  let txt;
  if(track==='peso_reps'||(track==='reps'&&totalVol>0))txt=`Volumen: ${fmtMiles(Math.round(totalVol))} kg`;
  else if(track==='reps')txt=`Total: ${totReps} ${typeof repsUnitOf==='function'?repsUnitOf(ex):'reps'}${typeof repsPorLadoTxt==='function'?repsPorLadoTxt(ex):''}`;
  else if(track==='tiempo')txt=`Tiempo: ${totSecs}s`;
  else if(track==='cardio')txt=`Cardio: ${totMin} min`;
  else if(track==='hiit')txt=`${doneSets} ronda${doneSets!==1?'s':''}`;
  else txt=`${doneSets} completada${doneSets!==1?'s':''}`;
  el.textContent=`${txt} · ${doneSets}/${sets}`;
}

// v681/v682 · vuelve a guardar el entreno de hoy tal como está, SIN disparar el cierre: lo usan los
// datos que se anotan después de marcar una serie (la barra, las reps en reserva). `updateClientProgress`
// no sirve para eso: con todo marcado vuelve a celebrar. Sin series hechas no hay nada que guardar.
// Un entreno ya cerrado conserva su `finishedAt` (saveSessionToHistory solo lo pone, nunca lo quita).
function resaveSessionPartial(routine){
  if(!routine) return false;
  let done=0,totalVol=0;
  (routine.exercises||[]).forEach((ex,ei)=>{
    const sets=parseInt(ex.sets)||3;
    for(let si=0;si<sets;si++) if(isDone(routine.id,ei,si)){
      done++; totalVol+=(parseFloat(getLog(routine.id,ei,si,'kg'))||0)*(parseFloat(getLog(routine.id,ei,si,'reps'))||0);
    }
  });
  if(!done) return false;
  saveSessionToHistory(routine,totalVol,done,false,false);
  return true;
}

function updateClientProgress(routine){
  let total=0,done=0,totalVol=0;
  (routine.exercises||[]).forEach((ex,ei)=>{
    const sets=parseInt(ex.sets)||3;total+=sets;
    for(let si=0;si<sets;si++){
      if(isDone(routine.id,ei,si)){
        done++;
        const kg=parseFloat(getLog(routine.id,ei,si,'kg'))||0;
        const reps=parseFloat(getLog(routine.id,ei,si,'reps'))||0;
        totalVol+=kg*reps;
      }
    }
    updateVolSummary(routine,ei,sets,ex,null);
  });
  // (Los contadores del hero clásico — prog-num/prog-fill/prog-vol/wohero-* — se
  // retiraron en F5b; el progreso visible lo pinta el guiado con gmUpdateProgress.)
  if(done===total&&total>0){
    saveSessionToHistory(routine,totalVol,done,true,true); // finalizada al 100% → marca finishedAt
    // Blindaje (caso Carla 2026-07-07: historial guardado 19/19 pero SIN pantalla de fin):
    // si algo entre el guardado y la celebración lanza, la celebración NO puede morir en
    // silencio — se atrapa, se reporta a app_errors y la pantalla sale igual.
    let newPRs=[];
    try{ newPRs=_prsMergeSession(routine,checkAndUpdatePRs(routine)||[]); }
    catch(e){ warn('AVI: checkAndUpdatePRs falló:',e&&e.message); try{ _logAppError('error','wf-prs: '+(e&&e.message),e&&e.stack&&String(e.stack).split('\n')[1]); }catch(_e){} }
    try{ renderPRsInProfile(CUR.clientId); renderClientExProgress(CUR.clientId); }
    catch(e){ warn('AVI: refresh de PRs/progreso falló:',e&&e.message); try{ _logAppError('error','wf-refresh: '+(e&&e.message),e&&e.stack&&String(e.stack).split('\n')[1]); }catch(_e){} }
    showWorkoutFinish(routine,{done,total,totalVol,newPRs});
  } else if(done>0){
    // Auto-guardado PARCIAL: en cuanto marca la 1ª serie, el entreno queda registrado
    // (y se va actualizando). Así no se pierde aunque no llegue al 100% ni toque
    // "Finalizar", o si la app se cierra/congela a mitad. Sync con debounce.
    saveSessionToHistory(routine,totalVol,done,false);
    // 🔴 v483 — LOS RÉCORDS VAN AQUÍ TAMBIÉN, no solo al terminar. El historial se guardaba desde
    // la 1ª serie pero el récord solo al 100% o con «Finalizar»: medido el 14-ago, **62% de las
    // sesiones con peso no se cierran nunca** → Nayla hizo Prensa de Pierna 100 kg ×15 en CINCO
    // sesiones y no tenía récord. Sin récord no hay peso sugerido, y sin peso sugerido la semana
    // de descarga (v482) no tiene sobre qué bajar. El esfuerzo quedaba registrado y sin premiar.
    // Lo que se logre aquí se APARTA para que la celebración del final lo siga anunciando.
    try{ _prsStashSession(routine,checkAndUpdatePRs(routine)||[]); }
    catch(e){ warn('AVI: récords del guardado parcial fallaron:',e&&e.message); }
  }
}

function saveSessionToHistory(routine,totalVol,doneSets,immediate=true,finished=false){
  const clientId=CUR.clientId;if(!clientId)return;
  if(!DB.history)DB.history=ld('ax_hist',{});
  if(!DB.history[clientId])DB.history[clientId]=[];
  const today=new Date().toDateString();
  // Snapshot de series — se reconstruye SIEMPRE para que el guardado parcial y la
  // posterior finalización al 100% queden consistentes (antes solo se construía al crear).
  // Calentamiento (w0, uno por ejercicio) y dropset (dN, uno por serie de trabajo) se
  // guardan en campos APARTE (warm/drop) — visibles para cliente y coach, pero SIN entrar
  // en volumen ni récords (misma regla que en vivo). Solo se incluyen si tienen datos.
  const auxVal=(ei,tok)=>{ const kg=getLog(routine.id,ei,tok,'kg'), reps=getLog(routine.id,ei,tok,'reps'); return (kg||reps)?{kg,reps}:null; };
  // v686 · la identidad de ejercicios se arma UNA vez por guardado (y solo si hay algún ejercicio con barra),
  // no una vez por ejercicio con barra: este guardado corre con CADA serie marcada.
  const _barIdt=((routine.exercises||[]).some(e=>typeof barDefaultKg==='function'&&barDefaultKg(e)!=null)&&typeof exerciseIdentity==='function')
    ?exerciseIdentity(DB.history[clientId]||[]):null;
  const _hechos=(routine.exercises||[]).map((ex,ei)=>{
    const sets=parseInt(ex.sets)||3;
    const warm=auxVal(ei,WARM_SI);
    // v681: la barra de ese día viaja con el ejercicio (el `kg` de cada serie siguen siendo los DISCOS).
    const bar=(typeof sessionBarKg==='function')?sessionBarKg(routine,ei,ex,_barIdt):null;
    // v694 · y si la ELIGIÓ (`barOk`): sin la marca, el 1RM de ese día no le suma la barra.
    const barOk=bar!=null&&sessionBarConfirmed(routine,ei,ex,bar,_barIdt);
    // v689: «es otra máquina / otra barra / las dos mancuernas» = punto de partida NUEVO para la curva
    // (punto 4). Solo dato: ninguna regla lo lee todavía (Coach Pro, 29-sep).
    const _salto=sessionJump(routine,ei,ex);
    const corte=!!(_salto&&_salto.estado==='corte');
    // v694 · y lo que NO fue «sí» también queda (R17 A2, decisión del PO): «lo corrijo» (`visto`) y la pregunta
    // que se mostró sin respuesta (`pregunta`). Sin esto, la curva de noviembre no sabría qué saltos se preguntaron.
    const saltoOtro=(_salto&&_salto.estado!=='corte')?_salto.estado:null;
    return {id:ex.id,name:ex.name,muscle:ex.muscle,icon:ex.icon,track:exTrack(ex),...(ex.met?{met:ex.met}:{}),...(warm?{warm}:{}),...(bar!=null?{bar,...(barOk?{barOk:true}:{})}:{}),...(corte?{corte:true}:{}),...(saltoOtro?{salto:saltoOtro}:{}),sets:Array.from({length:sets},(_,si)=>{const drop=auxVal(ei,dropTok(si));
      // v682: las reps en reserva solo viajan en una serie HECHA (sin serie no hay «cuántas más»).
      const done=isDone(routine.id,ei,si);
      const rir=(done&&typeof rirValue==='function')?rirValue(getLog(routine.id,ei,si,'rir')):null;
      return {kg:getLog(routine.id,ei,si,'kg'),reps:getLog(routine.id,ei,si,'reps')||ex.reps,secs:getLog(routine.id,ei,si,'secs'),min:getLog(routine.id,ei,si,'min'),dist:getLog(routine.id,ei,si,'dist'),done,...(drop?{drop}:{}),...(rir!=null?{rir}:{})};})};
  });
  // Evita duplicar DENTRO de una misma sesión (cada serie marcada re-guarda) matcheando por el
  // id de sesión, NO por (rutina+día): así un 2º entreno de la misma rutina el mismo día crea
  // una entrada NUEVA en vez de pisar la anterior (fix pérdida de datos Camilo 2026-07-03).
  let sid=currentSessionId(routine.id);
  let already;
  if(sid){
    already=DB.history[clientId].find(h=>h.sessionId===sid);
  }else{
    // Sesión iniciada antes de esta versión (sin id): se acuña uno y se ADOPTA solo una entrada
    // del mismo día/rutina SIN id y NO completada (misma sesión en curso, para no duplicar); una
    // sesión ya COMPLETADA no se toca (justo el caso que borraba el entreno de la mañana).
    sid=startNewSession(routine.id);
    already=DB.history[clientId].find(h=>!h.sessionId&&h.routineId===routine.id&&new Date(h.date).toDateString()===today&&(h.doneSets||0)<(h.totalSets||0));
  }
  // v836 · lo que hoy era opcional y no se hizo no viaja como faltante (regla y porqué en `sesionSinOpcionales`).
  // «Cerrada» también si ya lo estaba: al salir del guiado se vuelve a guardar como parcial.
  const {exercises:setsData,totalSets}=sesionSinOpcionales(routine.exercises,_hechos,finished||!!(already&&already.finishedAt));
  const _enDescarga=(typeof deloadState==='function')&&!!deloadState(_curClient(),Date.now());   // v752: la sesión de la semana de descarga no cuenta para subir el peso
  if(already){if(_enDescarga)already.deload=true;already.sessionId=sid;already.mood=moodDeHoyParaHistorial(clientId)||already.mood||'';already.totalVol=Math.round(totalVol);already.doneSets=doneSets;already.totalSets=totalSets;already.exercises=setsData;already.date=new Date().toISOString();if(finished&&!already.finishedAt)already.finishedAt=new Date().toISOString();}
  else{
    // 🔴 `mood` = el ánimo que la persona declaró HOY («cansada», «con dolor», «en mi periodo»).
    // Hasta el 2026-08-03 vivía SOLO en localStorage (`mood_<cid>_<fecha>`) y se borraba a
    // medianoche: ningún motor podía verlo nunca. Consecuencia real: alguien declara dolor, la
    // app le BAJA la carga ese día (`applyMood`) y después la penaliza por no haber levantado
    // peso — un falso estancamiento fabricado por la propia app. Ahora viaja en la sesión, que
    // ya sincroniza (`ax_hist` está en SB_KEYS). Se guarda en las DOS ramas: si solo estuviera
    // en la que crea la entrada, una sesión que arranca sin ánimo y lo declara después lo perdería.
    // startedAt = primera serie marcada (este else corre la 1ª vez de la sesión) → duración real.
    // 🔴 v723 · MENOS el cardio que ya va hecho: un cardio se marca cuando su cronómetro TERMINA, así que si
    // abre la sesión su inicio está sus minutos atrás. Sin esto, 10 min de bici salían «1 min · 11 kcal»
    // (reporte del PO, 28-oct). Regla y medición en `cardioDoneSec` (avi-core).
    // finishedAt: solo si esta llamada viene de un flujo de FIN (100% o "Finalizar temprano") — es
    // lo que distingue una sesión TERMINADA de una parcial en curso (fix tarjeta "ya entrenaste" v367).
    const _ini=new Date(Date.now()-(typeof cardioDoneSec==='function'?cardioDoneSec(setsData):0)*1000).toISOString();
    DB.history[clientId].unshift({mood:moodDeHoyParaHistorial(clientId)||'',id:uid(),sessionId:sid,routineId:routine.id,routineName:routine.name,date:new Date().toISOString(),startedAt:_ini,totalVol:Math.round(totalVol),doneSets,totalSets,exercises:setsData,...(_enDescarga?{deload:true}:{}),...(finished?{finishedAt:new Date().toISOString()}:{})});
    if(DB.history[clientId].length>365)DB.history[clientId]=DB.history[clientId].slice(0,365);
  }
  // El parcial usa sync con debounce (sv) para no disparar una llamada de red por cada
  // serie marcada; el 100%/Finalizar fuerza el envío inmediato (svNow). flushPendingSync
  // (pagehide/visibilitychange) asegura que lo parcial suba aunque cierren la app.
  if(immediate) svNow('ax_hist',DB.history);
  else sv('ax_hist',DB.history);
}

// Guardado PARCIAL: registra el entreno con lo que el asesorado lleve hecho, aunque no
// haya marcado el 100% de las series. Antes solo se guardaba al completar todo, así que
// un entreno real se perdía si no se palomeaba todo. Botón "Finalizar" en la vista de hoy.
// 🔴 v579 — DEVUELVE EL RESUMEN DE LA SESIÓN, no `true`. Quien cierra temprano se ganó lo mismo
// que quien llega al 100% (duración, calorías, récords, subida de nivel, el pedido de avisos) y
// hasta hoy solo recibía un `toast`: `showWorkoutFinish` tenía DOS puntos de entrada y los dos
// eran el camino del 100% (`updateClientProgress` y `checkAndShowCongrats`). Medido el 6-sep:
// 4 de 213 cierres usaron este botón, con el 24,5% de las sesiones sin cerrar nunca.
// El llamador celebra con lo que se devuelve; `null` = no guardó (0 series o canceló el confirm).
// v819 · Cuenta las series de la sesión: la usan `finishSessionEarly` y la hoja «¿Terminas por hoy?».
// v823 · `opcPend` = series sin hacer de lo que hoy es OPCIONAL (el abdomen con cólicos, `applyMood`): quien pregunta
// «¿Terminas por hoy?» no las cuenta como pendientes. `total` es el del plan de hoy; quien cierra le resta `opcPend` (v836).
function sesionConteo(routine){
  let total=0,done=0,totalVol=0,opcPend=0;
  ((routine&&routine.exercises)||[]).forEach((ex,ei)=>{
    const sets=parseInt(ex.sets)||3;total+=sets;
    for(let si=0;si<sets;si++){
      if(isDone(routine.id,ei,si)){
        done++;
        totalVol+=(parseFloat(getLog(routine.id,ei,si,'kg'))||0)*(parseFloat(getLog(routine.id,ei,si,'reps'))||0);
      } else if(ex.opcionalHoy) opcPend++;
    }
  });
  return {done,total,totalVol,opcPend};
}
function finishSessionEarly(){
  const routine=CUR.activeRoutine;if(!routine)return null;
  const {done,total:_plan,totalVol,opcPend}=sesionConteo(routine);
  const total=_plan-opcPend;   // v836: quien hizo todo menos lo opcional de hoy terminó COMPLETO (el título del cierre lo dice)
  if(done===0){toast('Marca al menos una serie para guardar tu entreno 💪');return null;}
  // v819 · Ya no pregunta con `confirm()`: si faltan series, `gmFinishEarly` mostró antes la hoja
  // «¿Terminas por hoy?», y el cambio de hoy lo aplica quien llama (o se pregunta al cerrar la celebración).
  saveSessionToHistory(routine,totalVol,done,true,true); // "Finalizar temprano" → marca finishedAt (sesión cerrada, no parcial)
  // Mismo blindaje que updateClientProgress (caso Carla 2026-07-07): ahora que de esto cuelga
  // la celebración, un throw aquí NO puede dejar a la persona sin su pantalla de cierre.
  let newPRs=[];
  try{ newPRs=_prsMergeSession(routine,checkAndUpdatePRs(routine)||[])||[]; } // cierra la sesión → vacía lo apartado
  catch(e){ warn('AVI: checkAndUpdatePRs falló:',e&&e.message); try{ _logAppError('error','fse-prs: '+(e&&e.message),e&&e.stack&&String(e.stack).split('\n')[1]); }catch(_e){} }
  try{ renderPRsInProfile(CUR.clientId); renderClientExProgress(CUR.clientId); }
  catch(e){ warn('AVI: refresh de PRs/progreso falló:',e&&e.message); try{ _logAppError('error','fse-refresh: '+(e&&e.message),e&&e.stack&&String(e.stack).split('\n')[1]); }catch(_e){} }
  return {done,total,totalVol,newPRs,partial:done<total};
}

// ── Fin de entrenamiento: celebración full-bleed (se dispara al 100%) ──
// Foto: window.AVI_FINISH_PHOTO la sobreescribe; si no, la que le corresponde a la persona.
// v604 · Esto era `ob-2.jpg` —un hombre— PARA TODO EL MUNDO: `AVI_FINISH_PHOTO` existia para
// sobreescribirla y no la fijaba nadie. Ahora la decide `finishPhotoFor` (avi-core, PURA) con el
// MISMO `getSexCode` que usa el resto de la app. Este default queda solo como red de seguridad
// por si avi-core no cargo: la pantalla tiene que salir igual, no en blanco.
const WF_DEFAULT_PHOTO='media/brand/ob-2.jpg';
let _wfShownFor=null; // routineId|día ya celebrado → evita re-pop al re-marcar la última serie
// fmtDuration → avi-core.js (fuente única, testeada)
// "¿Cómo te sentiste?" — calificación de la sesión que el COACH ve en el panel (foso vs Gravl).
// WF_FEELINGS + feelingEmoji/feelingLabel → avi-core.js (fuente única, testeada)
let _wfEntry=null; // entrada de historial de la sesión recién cerrada (para guardar la calificación)
function wfRate(n){
  if(_wfEntry){_wfEntry.feeling=n;svNow('ax_hist',DB.history);}
  document.querySelectorAll('#wf-faces .wf-face').forEach((b,i)=>b.classList.toggle('sel',WF_FEELINGS[i].v===n));
  const lbl=document.getElementById('wf-feeling-lbl');if(lbl)lbl.textContent=`¡Gracias! · ${feelingLabel(n)}`;
}
// v762 · Las calorías de la sesión las calcula `sessionKcal` (avi-core, pura): por TIEMPO (el cardio pesa sus minutos,
// no 1/N de los ejercicios) y con el MET de cada actividad de cardio (dictamen de Andrés Hyp). Antes vivían aquí
// `_trackMET`/`_sessionMET`, que promediaban por número de ejercicios y daban 7 a todo cardio.
// Rondas/series CERRADAS por ejercicio, en el orden de routine.exercises. Lo necesita
// hiitProtocolSec, que es pura y no puede leer las banderas de sesión.
function _roundsDoneByEx(routine){
  return ((routine&&routine.exercises)||[]).map((ex,ei)=>{
    const sets=parseInt(ex.sets)||3; let n=0;
    for(let si=0;si<sets;si++)if(isDone(routine.id,ei,si))n++;
    return n;
  });
}
// El peso corporal con el que se estiman las calorías. `c.weight` se teclea UNA VEZ en el alta y
// nadie lo vuelve a tocar (v511): manda el último registrado, y la ficha es solo el respaldo de
// quien no se ha pesado nunca. Delega en nutWeightFor — una sola definición de "su peso".
function _entrenoPesoDe(c){ return nutWeightFor(c,(DB.bodyweight||{})[c&&c.id]); }
function showWorkoutFinish(routine,stats){
  if(!routine)return;
  const key=routine.id+'|'+new Date().toDateString();
  if(_wfShownFor===key)return;
  // OJO: el guard se fija AL FINAL (junto al classList.add). Si se fijara aquí y algo
  // lanzara a mitad de la función, el día entero quedaría sin celebración aunque el
  // usuario re-marque (caso Carla 2026-07-07: guardado OK, pantalla nunca salió).
  const c=DB.clients.find(x=>x.id===CUR.clientId);
  const name=((c&&c.name)||'').trim().split(/\s+/)[0]||'';
  const done=(stats&&stats.done)||0, total=(stats&&stats.total)||0;
  const vol=Math.round((stats&&stats.totalVol)||0);
  const prs=(stats&&stats.newPRs)||[];
  // Duración (desde la 1ª serie) + calorías aproximadas (MET·peso·horas). Se persisten en la sesión.
  let durationSec=null, kcal=null;
  const today=new Date().toDateString();
  const _sid=currentSessionId(routine.id); // la sesión recién guardada (no la de la mañana)
  const entry=(DB.history[CUR.clientId]||[]).find(h=>_sid?h.sessionId===_sid:(h.routineId===routine.id&&new Date(h.date).toDateString()===today));
  _wfEntry=entry||null;
  if(entry&&entry.startedAt){
    // Reloj de pared: desde la 1ª serie cerrada hasta ahora. Es la fuente de siempre y la única
    // honesta en una sesión de fuerza, donde el descanso lo pone la persona.
    const reloj=Math.max(60,Math.min(4*3600,Math.round((Date.now()-Date.parse(entry.startedAt))/1000)));
    // …salvo si la sesión es 100% HIIT: ahí el tiempo lo decide el PROTOCOLO, no el reloj. Ver
    // hiitProtocolSec (avi-core) para el caso real que lo motivó (Luisa y Carla, 27-ago).
    const proto=hiitProtocolSec(routine,_roundsDoneByEx(routine));
    durationSec=proto!=null?proto:reloj;
    const w=parseFloat(_entrenoPesoDe(c))||70;      // kg; fallback 70 si no hay peso
    // v762 · sobre el snapshot GUARDADO (sus minutos de cardio marcados), no sobre la rutina: es la misma fuente de la duración.
    kcal=sessionKcal((entry.exercises&&entry.exercises.length)?entry.exercises:(routine.exercises||[]),durationSec,w);
    entry.durationSec=durationSec; entry.kcal=kcal;
    // Récords logrados este día → se guardan en la sesión para mostrarlos luego en
    // la "habitación" de detalle (el historial viejo no los tiene; se omiten sin romper).
    if(prs&&prs.length)entry.prs=prs.slice(0,6).map(pr=>({name:pr.name,val:pr.val!=null?pr.val:pr.kg,unit:pr.unit||'kg',reps:pr.reps,isNew:!!pr.isNew}));
    svNow('ax_hist',DB.history);
  }
  // ¿Esta sesión cruzó un nivel (gamificación)? v824 · es una LÍNEA de este mismo cierre (tanda 3, dibujo
  // aprobado el 19-dic): antes salía otra pantalla al tocar «Continuar», con la foto de un hombre también para
  // las mujeres. Guarda por nivel ya celebrado en este teléfono (`gx_lvlup_<id>`), como antes. «Constante · 10 entrenos»
  // no se parte (&nbsp;): con letra grande quedaba «· 10 entrenos» sola en el renglón de abajo.
  // v825 · «Andrés va a ver tu entreno y te responde en «Hoy»» (tanda 3, dibujo aprobado el 19-dic): SOLO a quien paga el
  // coaching y está al día. Él le responde desde «Responder entrenos» de su Inicio; a nadie más se le promete.
  const _wfCoach=document.getElementById('wf-coach');
  if(_wfCoach){
    _wfCoach.innerHTML='';
    if(c&&typeof clientHasCoach==='function'&&clientHasCoach(c)&&!premiumLocked(c,Date.now())&&!isSelfClient(c)){
      const _cn=(typeof coachNameForClient==='function'&&coachNameForClient())||'';
      _wfCoach.innerHTML=`<div class="wf-linea">${typeof aviIcon==='function'?aviIcon('chat',18):''}<span><b>${_cn?esc(_cn):'Tu coach'} va a ver tu entreno</b> y te responde en «Hoy».</span></div>`;
    }
  }
  const _wfNivel=document.getElementById('wf-nivel');
  if(_wfNivel)_wfNivel.innerHTML='';
  try{
    const tot=((DB.history||{})[CUR.clientId]||[]).length, seenKey='gx_lvlup_'+CUR.clientId;
    const L=nivelSubido(tot,parseInt(localStorage.getItem(seenKey)||'0',10)||0);
    if(L){
      localStorage.setItem(seenKey,String(L.n));
      if(_wfNivel)_wfNivel.innerHTML=`<div class="wf-linea">${typeof aviIcon==='function'?aviIcon('flame',18):''}<span>Subiste a nivel <b>${esc(L.name)}</b>&nbsp;·&nbsp;${tot}&nbsp;entrenos</span></div>`;
    }
  }catch(e){}
  // La foto que le corresponde a ESTA persona. `window.AVI_FINISH_PHOTO` sigue mandando si
  // alguien la fija; `typeof` porque `finishPhotoFor` vive en avi-core.
  // v605 · Si la persona subio su foto de perfil, ESA es el fondo (pedido del PO). Si no, la
  // generica que le corresponde. `window.AVI_FINISH_PHOTO` sigue mandando por encima de las dos.
  const _bgSrc=_wfShareBgSrc(c);   // v624 · UNA sola definición de «qué foto le toca» (ver abajo)
  const _wfPh=document.getElementById('wf-photo');
  _wfPh.style.backgroundImage=`url('${_bgSrc}')`;
  _wfPh.dataset.for=(c&&c.id)||'';   // v652 · la foto privada llega después: solo se pone si sigue siendo el cierre de ESTA persona
  // La MISMA foto va al lienzo compartible, para que la imagen que sale sea la pantalla que se
  // ve. Se prepara aqui y no al tocar «Compartir»: `navigator.share` exige activacion reciente.
  // v624 · el fondo y el retrato del lienzo los prepara `_wfPrepShareCanvas`, que es la MISMA
  // función que usa la habitación de una sesión guardada (una sola definición de qué foto le toca).
  _wfPrepShareCanvas(c);
  // v597 — el retrato de QUIEN entrenó, en el sitio del trofeo (pedido del PO: «que esa pantalla
  // sea totalmente personalizada»). La foto ya la sube el propio asesorado desde su perfil
  // (`openAvatarPicker` → `client.avatar`): aquí no nace ningún dato nuevo, se conecta el que ya
  // existía con la ranura que ya existía. 🔒 SIN foto NO se degrada a iniciales: se queda el
  // trofeo, que es lo que ya celebraba — una pantalla nueva no puede empeorarle el cierre a los
  // que no tienen foto (la mayoría).
  _wfRenderCrest(c);
  // v579 — quien cierra TEMPRANO también llega aquí, y «¡Lo lograste!» sobre 6 de 12 series sería
  // felicitarla por algo que no hizo: el titular lo decide `wfTitle` (avi-core, pura).
  document.getElementById('wf-title').textContent=wfTitle(name,!!(stats&&stats.partial));
  // toLocaleDateString con options lanza RangeError en WebViews sin ICU completo (Huawei
  // viejos) — y aquí un throw mata la celebración entera. Fallback manual sin locale.
  let fecha;
  try{ fecha=new Date().toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long'}); }
  catch(e){ const d=new Date(); fecha=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][d.getDay()]+', '+d.getDate()+' de '+['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][d.getMonth()]; }
  document.getElementById('wf-sub').textContent=(routine.name?routine.name+' · ':'')+fecha;
  const chips=[];
  if(durationSec!=null)chips.push(['Duración',fmtDuration(durationSec)]);
  if(kcal!=null&&kcal>0)chips.push(['Calorías',`${fmtMiles(kcal)} kcal`]);
  chips.push(['Series',`${done}/${total}`]);
  if(vol>0)chips.push(['Volumen',`${fmtMiles(vol)} kg`]);
  // v785 · las cifras en UNA fila con su nombre debajo, y el VOLUMEN de vuelta: v779 lo había sacado y las asesoradas
  // preguntaron por él (11-dic). Qué cifras salen y cómo se escriben lo decide `wfCifras` (avi-core, PURA). La imagen
  // para compartir sigue con sus fichas (`chips` → _wfShareData).
  document.getElementById('wf-stats').innerHTML=wfCifras(durationSec,done,total,kcal,vol).map(x=>`<div class="wf-cifra wf-cifra-${x.k}"><b>${esc(x.v)}${x.u?`<small> ${esc(x.u)}</small>`:''}</b><span>${esc(x.l)}</span></div>`).join('');
  // v779 · LO MEJOR DE HOY y LA PRÓXIMA VEZ SUBE: el texto lo arman wfLoMejorDeHoy / wfProximaSube (avi-core, PURAS). La
  // próxima subida es la misma doble progresión del entreno guiado, con el historial que ya incluye la sesión de hoy.
  const _hist=(DB.history||{})[CUR.clientId]||[];
  const _mejor=wfLoMejorDeHoy(_hist,entry||null,prs,done,total);
  const _sube=entry?wfProximaSube(_hist,routine.exercises||[],entry,(DB.prs||{})[CUR.clientId]||{},(typeof repsFloorOf==='function'?repsFloorOf(c,Date.now()):0)):null;
  const _tarjeta=(t,extra)=>`<div class="wf-best${extra}"><div class="wf-best-k">${esc(t.ojo)}</div><div class="wf-best-t">${esc(t.nombre)}</div>${t.valor?`<div class="wf-best-v">${esc(t.valor)}</div>`:''}<div class="wf-best-d">${esc(t.detalle)}</div></div>`;
  document.getElementById('wf-prs').innerHTML=(_mejor?_tarjeta(_mejor,''):'')+(_sube?_tarjeta(_sube,' wf-best-next'):'');
  // v827 · «Guarda cómo empiezas» (tanda 4, dibujo aprobado el 20-dic): en el PRIMER entreno y sin nada guardado de su
  // punto de partida, una fila que abre el peso y la foto ENCIMA del cierre; al volver, la fila dice que ya quedó.
  const _vivas=(typeof dobVivas==='function')?dobVivas(CUR.clientId):{};
  _wfPartida=(typeof puntoPartidaPide==='function'&&puntoPartidaPide({primero:!!(_mejor&&_mejor.tipo==='primero'),
    pesos:_vivas.pesos, medidas:_vivas.medidas, fotos:_vivas.fotos}))?'pide':null;
  wfPuntoPartidaPintar();
  // Calificación "¿Cómo te sentiste?" (resetea estado según lo ya guardado)
  const curFeel=(entry&&entry.feeling)||0;
  document.getElementById('wf-faces').innerHTML=WF_FEELINGS.map(f=>`<button type="button" class="wf-face${f.v===curFeel?' sel':''}" onclick="wfRate(${f.v})">${f.e}</button>`).join('');
  document.getElementById('wf-feeling-lbl').textContent=curFeel?feelingLabel(curFeel):'';
  // v313 (estudio, mejora 2): datos para la imagen compartible del cierre.
  // v597 — `fullName` es para el círculo de iniciales de la imagen: `ini`/`avc` se alimentan del
  // nombre COMPLETO en toda la app (dos iniciales y el mismo color de siempre), mientras `name`
  // sigue siendo el de pila, que es el que se lee bonito en grande.
  _wfShareData={name:name||'',fullName:((c&&c.name)||'').trim(),rname:(routine&&routine.name)||'',fecha,chips:chips.slice(),
    prs:prs.slice(0,3).map(pr=>({name:pr.name,val:pr.val!=null?pr.val:pr.kg,unit:pr.unit||'kg',reps:pr.reps}))};
  // F13 — TURNOS: la pantalla de fin llegó a apilar TRES pedidos (logro + compartir + activar
  // notificaciones) y eso empujaba el trofeo y «¡Lo lograste!» fuera de la pantalla. Se muestra UNO
  // por cierre, por rareza y valor: el hito manda (solo cae en 2/4/8/12/24/52 semanas), luego el
  // push (que ya trae su propio silencio de 7 días) y por último compartir, que se puede hacer
  // después desde el muro. Mismo criterio que A2 cediéndole el turno a «Comparte AVI» en «Hoy».
  // v700: «Recomienda AVI» entra DESPUÉS del push y ANTES de compartir en el muro — sale como mucho
  // una vez cada 14 días y solo a quien tiene coach, así que casi siempre le deja el turno al muro.
  _wfAskOwner=null;
  _wfRefVisible=false;
  renderWfLogro(); // v639: logro nuevo o semana completa → invitar a compartir (toma el turno)
  // v779 · UN solo «Compartir» (hallazgo 9: competían tres botones). Si salió un logro, el suyo es el de este cierre.
  { const _b=document.querySelector("#workout-finish .wf-share"); if(_b) _b.style.display=_gxShare?"none":""; }
  if(typeof renderWfMilestoneAsk==='function')renderWfMilestoneAsk(); // A4: el opt-in de logros EN el hito
  renderWfInstall(); // v781: instalar la app, UNA vez por teléfono (antes del push: en iPhone el aviso necesita la app instalada)
  renderWfPushNudge(); // v325: activar notificaciones en el momento de máximo compromiso
  renderWfReferido(); // v700: recomendar con premio (solo plan con coach)
  _wfCmtyRoutineName=(routine&&routine.name)||''; if(typeof renderWfCmtyShare==='function')renderWfCmtyShare(); // v3-a: compartir en el muro
  if(typeof cmtyOnWorkoutFinished==='function')cmtyOnWorkoutFinished(); // C3: refresca el snapshot de comunidad (debounced) al terminar
  document.getElementById('workout-finish').classList.add('on');
  _wfShownFor=key; // la pantalla YA está visible — ahora sí vale el anti re-pop del día
  document.body.style.overflow='hidden';
  wfConfetti();
}
// ── v781 · «DEJA AVI EN TU PANTALLA DE INICIO» (auditoría UX 6-dic, hallazgo 13) ─────────────────────────────
// La píldora flotante tapaba textos y botones. Se pide aquí, al terminar un entreno —cuando la persona está más
// contenta— y UNA sola vez por teléfono (`ax_install_asked`, local a propósito: instalar es de ESTE teléfono; no va a
// SB_KEYS). Turno F13: cede al logro y al hito (más raros) y va antes del push. Solo donde de verdad se puede
// instalar (`_aviCanInstall(true)`, app-6): no instalada, fuera del navegador de una red social, y con el instalador
// de un toque o en iPhone. Quien dice «Ahora no» tiene la fila de Ajustes.
function renderWfInstall(){
  const el=document.getElementById('wf-install'); if(!el) return;
  el.innerHTML='';
  if(_wfAskOwner==='install') _wfAskOwner=null;
  if(_wfAskOwner) return;
  if(typeof CUR!=='undefined'&&CUR.loggedAs==='coach') return;
  if(typeof window._aviCanInstall!=='function'||!window._aviCanInstall(true)) return;
  let ya=null; try{ ya=localStorage.getItem('ax_install_asked'); }catch(e){ return; }
  if(ya) return;
  try{ localStorage.setItem('ax_install_asked',String(Date.now())); }catch(e){}
  _wfAskOwner='install';
  el.innerHTML=`<div class="wf-install">
    <div class="wf-install-t">Deja AVI en tu pantalla de inicio</div>
    <div class="wf-install-d">Se abre en un toque, como cualquier app, sin buscarla en el navegador.</div>
    <div class="wf-install-btns"><button type="button" class="wf-install-on" onclick="wfInstallTap()">Instalar AVI</button><button type="button" class="wf-install-no" onclick="wfInstallCerrar()">Ahora no</button></div>
  </div>`;
}
function wfInstallCerrar(){ const el=document.getElementById('wf-install'); if(el) el.innerHTML=''; }
function wfInstallTap(){ wfInstallCerrar(); if(typeof window._aviInstall==='function') window._aviInstall(); }
// v325 (adopción push, palanca #1): al TERMINAR el entreno, ofrecer activar notificaciones al
// asesorado que aún no las tiene (permiso 'default') — el momento de máximo compromiso. Reusa
// aviAskPush/aviSnoozePush y RESPETA el mismo snooze de 7 días de la tarjeta de "Hoy" (no
// duplica el fastidio). 'denied' y 'granted' no se molestan aquí (denied → instrucciones en
// "Hoy"; granted → ya está). El coach nunca lo ve (su nudge vive en su home).
function renderWfPushNudge(){
  const el=document.getElementById('wf-push-nudge'); if(!el) return;
  el.innerHTML='';
  // F13: si el turno era MÍO se suelta antes de recalcular (idempotente: repintarme no me
  // bloquea a mí mismo); si lo tiene otro, cedo.
  if(_wfAskOwner==='push') _wfAskOwner=null;
  if(_wfAskOwner) return;
  const cid=_pushCtx&&_pushCtx.clientId;
  if(!cid||cid==='_coach'||typeof Notification==='undefined'||!('PushManager' in window)) return;
  if(Notification.permission!=='default') return;
  let snooze=0; try{ snooze=parseInt(localStorage.getItem('ax_push_snooze_'+cid)||'0',10)||0; }catch(_e){}
  if(Date.now()-snooze<7*86400000) return;
  const bell=typeof aviIcon==='function'?aviIcon('bell',15):'🔔';
  _wfAskOwner='push';
  el.innerHTML=`<div class="wf-push">
    <div class="wf-push-txt"><b>${bell} No te pierdas tu próximo entreno</b>Te aviso en tus días, con tips de hidratación y recuperación. Sin spam — cuando quieras lo apagas.</div>
    <div class="wf-push-btns"><button type="button" class="wf-push-on" onclick="aviAskPush().then(renderWfPushNudge)">Activar recordatorios</button><button type="button" class="wf-push-later" onclick="aviSnoozePush();renderWfPushNudge()">Ahora no</button></div>
  </div>`;
}
// ── Compartir el ENTRENO en el MURO de comunidad (v3-a #2+#3) ──
// Distinto de wfShare (imagen a WhatsApp): publica un post kind='workout' en el muro. Opt-in POR
// publicación (decisión PO): nada automático, botón explícito. Solo si el asesorado es MIEMBRO de la
// comunidad (CMTY.profile). Se comparte nombre + duración + nº de ejercicios + nota opcional (≤140);
// JAMÁS kilos (el mapeador puro communityWorkoutPayload los descarta, el trigger los rechaza).
let _wfCmtyRoutineName='';
// F13: QUIÉN tiene el turno en esta pantalla de fin ('milestone'|'install'|'push'|'share'|null). No es un
// booleano a propósito: la tarjeta que ya lo tiene debe poder repintarse a sí misma (el push se
// re-renderiza tras conceder el permiso), y solo cede cuando deja de aplicar.
let _wfAskOwner=null;
function renderWfCmtyShare(){
  const el=document.getElementById('wf-cmty-share'); if(!el) return;
  el.innerHTML='';
  // F13: si el turno era MÍO se suelta antes de recalcular (idempotente: repintarme no me
  // bloquea a mí mismo); si lo tiene otro, cedo.
  if(_wfAskOwner==='share') _wfAskOwner=null;
  if(_wfAskOwner) return;
  // Solo miembros de comunidad, y solo si la sesión se puede compartir (finalizada, con nombre).
  // F2: `_cmtyMe()` en vez de `CMTY.profile` — este bloque sufría el mismo mal que A4 y no salía
  // nunca en la sesión típica (hay que haber abierto la pestaña Comunidad en ESA carga).
  if(typeof CMTY==='undefined' || typeof _cmtyMe!=='function' || !_cmtyMe()) return;
  if(typeof communityWorkoutPayload!=='function') return;
  const pl=communityWorkoutPayload(_wfEntry, _wfCmtyRoutineName);
  if(!pl) return;
  const dur=pl.duration_min!=null?(' · '+pl.duration_min+' min'):'';
  const resumen=esc(pl.name)+dur+' · '+pl.exercises_count+' ejercicio'+(pl.exercises_count===1?'':'s');
  _wfAskOwner='share';
  el.innerHTML='<div class="wf-cshare">' +
    '<div class="wf-cshare-h">Compártelo con tu gente</div>' +
    '<div class="wf-cshare-sum">'+resumen+'</div>' +
    '<textarea id="wf-cshare-note" class="wf-cshare-note" rows="2" maxlength="140" placeholder="Cuéntale algo a tu gente (opcional)" oninput="_wfCshareCount()"></textarea>' +
    '<div class="wf-cshare-count"><span id="wf-cshare-n">0</span>/140</div>' +
    '<button type="button" class="wf-cshare-btn" onclick="wfShareToCommunity()">Compartir este entreno</button>' +
    '</div>';
}
function _wfCshareCount(){ const t=document.getElementById('wf-cshare-note'), n=document.getElementById('wf-cshare-n'); if(t&&n)n.textContent=String(t.value.length); }
async function wfShareToCommunity(){
  const el=document.getElementById('wf-cmty-share'); if(!el) return;
  const ta=document.getElementById('wf-cshare-note');
  const note=ta?ta.value:'';
  const btn=el.querySelector('.wf-cshare-btn'); if(btn){ btn.disabled=true; btn.textContent='Compartiendo…'; }
  let okShare=false;
  try{ okShare=(typeof cmtyShareWorkout==='function') ? await cmtyShareWorkout(_wfEntry, _wfCmtyRoutineName, note) : false; }
  catch(e){ okShare=false; }
  if(okShare){ el.innerHTML='<div class="wf-cshare wf-cshare-done">'+(typeof aviIcon==='function'?aviIcon('check',15):'✓')+' Compartido con tu gente</div>'; }
  else if(btn){ btn.disabled=false; btn.textContent='Compartir este entreno'; }
}

// ── Compartir el cierre (v313, estudio de interfaz mejora 2, aprobada por Camilo) ──
// Imagen 1080×1920 (formato historia/estado de WhatsApp) dibujada en canvas con la marca:
// gradiente esmeralda, números grandes, récords y el sitio del coach. navigator.share con
// archivo si el dispositivo puede (Android/TWA sí); si no, descarga el PNG.
// v597 — SU NOMBRE Y SU RETRATO entran al lienzo (pedido del PO). Hasta aquí no había ninguna
// foto a propósito, porque una imagen ajena tiñe el canvas y `toBlob` lanza: la única foto que
// entra es la que el propio asesorado subió, verificada CORS-limpia por `_wfPrepShareAvatar`
// antes de tocar el lienzo. Si no pasa la sonda, el círculo va con sus iniciales y se comparte
// igual — nunca se pierde el compartir por una foto. ⏭️ Enlace de la app: NO va todavía
// (decisión del PO 10-sep-2026: entra cuando haya dominio propio, no `…vercel.app`).
let _wfShareData=null;

// ── v597 · EL RETRATO DEL CIERRE (pantalla y imagen compartible) ──
// Retrato de quien acaba de entrenar, donde estaba el trofeo. La foto se pinta con un `<img>` y
// `src` por PROPIEDAD: interpolarla dentro de un `url('…')` de CSS —como hace la foto de marca,
// que es una ruta nuestra y fija— con una URL de usuario rompería la regla entera con un apóstrofo.
function _wfRenderCrest(client){
  const el=document.getElementById('wf-crest'); if(!el)return;
  const trofeo=()=>{el.classList.remove('wf-crest-photo');el.textContent='🏆';};
  trofeo();                    // el estado de partida es SIEMPRE el trofeo (el cierre de otro asesorado no hereda su foto)
  // v652 · la foto de perfil es privada: se pide su enlace y, al llegar, se comprueba que el cierre
  //    siga siendo el de esta persona antes de pintarla.
  const _quien=(client&&client.id)||''; el.dataset.for=_quien;
  (typeof avatarUrlFor==='function'?avatarUrlFor(client):Promise.resolve('')).then(src=>{
  if(el.dataset.for!==_quien)return;
  _wfPrepShareAvatar(src);
  if(!src)return;
  const img=document.createElement('img');
  img.className='wf-crest-img'; img.alt='';
  // Si la foto no carga (bucket caído, sin red, base64 corrupto) se queda el trofeo: la
  // celebración no puede terminar con un cuadro roto encima. Y se pinta al CARGAR, no antes,
  // para que no asome el ícono de imagen rota mientras baja.
  img.onerror=trofeo;
  img.onload=()=>{ if(el.dataset.for!==_quien)return; el.textContent='';el.appendChild(img);el.classList.add('wf-crest-photo');};
  img.src=src;
  });
}

// Copia de la foto apta para el LIENZO de la imagen compartible.
// 🔴 Una foto remota TIÑE el canvas y `toBlob` lanza SecurityError: eso no se llevaría la foto,
// se llevaría el COMPARTIR ENTERO (por eso v313 lo prohibió y dibujó solo texto). Se pide con
// CORS y se COMPRUEBA el teñido con una sonda de 1 px antes de darla por buena; si no pasa, la
// tarjeta dibuja el círculo de iniciales y se comparte igual. Se prepara al ABRIR la pantalla,
// no al tocar «Compartir», para no meter una espera entre el toque y `navigator.share` (que
// exige activación reciente del usuario).
// v602 · La comprobación del teñido se mudó a `canvasSafePhoto` (app-1): la tarjeta del HITO
// necesita exactamente la misma, y dos copias de una regla de seguridad se acaban separando —
// una se arregla y la otra se queda con el hueco (es el patrón de v424 y del bucket de v600).
// Aquí queda solo la ranura: de quién es la foto de ESTE cierre.
let _wfShareAvatar=null;
// v603 · La FOTO DE FONDO del lienzo: la misma que la pantalla pinta en `#wf-photo`. Es del
// mismo origen, asi que nunca tiñe, pero pasa por la misma comprobacion que cualquier otra:
// una regla de seguridad con excepciones deja de ser una regla.
let _wfBgPhoto=null;
// v624 · Las DOS fotos del lienzo (el fondo de su sexo o su propia foto de perfil, y el retrato
// del círculo) se preparan aquí, en UNA función: la pantalla de cierre y la habitación de una
// sesión guardada comparten lienzo, así que dos copias de «qué foto le toca» se acabarían
// separando (la lección del peso, v448/v511). Asíncronas a propósito: quien llame prepara al
// ABRIR la pantalla, no al tocar «Compartir».
// Qué foto de fondo le toca a esta persona: la suya si la subió, si no la que corresponde a su
// sexo, y `window.AVI_FINISH_PHOTO` manda por encima de las dos. UNA definición para la pantalla
// de cierre y para el lienzo — si se separan, la imagen que se comparte deja de ser la pantalla
// que se vio, que es justo lo que v603 vino a arreglar.
function _wfShareBgSrc(c,avatarUrl){
  return window.AVI_FINISH_PHOTO
    ||((typeof finishBackdropFor==='function')?finishBackdropFor(c,avatarUrl)
      :((typeof finishPhotoFor==='function')?finishPhotoFor(c&&c.sex):WF_DEFAULT_PHOTO));
}
function _wfPrepShareCanvas(c){
  const src=_wfShareBgSrc(c);
  _wfBgPhoto=null;
  if(typeof canvasSafePhoto==='function')canvasSafePhoto(src,img=>{_wfBgPhoto=img||null;});
  // v652 · la foto de perfil privada llega después (enlace firmado): cuando llega, manda en el fondo
  //    del lienzo, en el retrato y —si sigue abierto el cierre de esta persona— en la pantalla.
  if(c&&c.avatarPath&&typeof avatarUrlFor==='function'){
    _wfPrepShareAvatar('');
    avatarUrlFor(c).then(u=>{
      if(!u)return;
      const bg=_wfShareBgSrc(c,u);
      if(typeof canvasSafePhoto==='function')canvasSafePhoto(bg,img=>{_wfBgPhoto=img||null;});
      _wfPrepShareAvatar(u);
      const ph=document.getElementById('wf-photo');
      if(ph&&ph.dataset.for===c.id&&!/['\\]/.test(bg))ph.style.backgroundImage=`url('${bg}')`;
    });
  } else _wfPrepShareAvatar((c&&c.avatar)||'');
}
function _wfPrepShareAvatar(src){
  _wfShareAvatar=null;
  // 🔒 Cruza módulos: sin app-1 no hay comprobación de teñido, y sin comprobación NO se arriesga
  //    el lienzo — se comparte con el círculo de iniciales, que es el respaldo de siempre.
  if(typeof canvasSafePhoto!=='function')return;
  canvasSafePhoto(src,img=>{_wfShareAvatar=img||null;});
}

// El círculo del retrato dentro del lienzo: la foto recortada en redondo si se pudo cargar sin
// teñir, y si no las iniciales con SU color de la paleta (`avc`) y la tinta que contrasta
// (`inkOn`) — el mismo avatar que la persona ya se ve en su perfil, no un gris inventado aquí.
function _wfDrawCrest(x,cx,cy,r,name,img,F){
  x.save();
  x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.closePath();
  if(img&&img.width&&img.height){
    x.clip();
    const s=Math.max(2*r/img.width,2*r/img.height);   // cubre el círculo sin deformar la cara
    x.drawImage(img,cx-img.width*s/2,cy-img.height*s/2,img.width*s,img.height*s);
  }else{
    // El color y SU tinta se declaran juntos, en la misma línea: es el candado de la auditoría
    // del 29-jul (dos sitios que pintaban con `avc` a dos líneas de su tinta se quedaron con el
    // blanco fijo, y 6 de los 8 colores no llegaban al mínimo de lectura).
    const col=(typeof avc==='function'&&name)?avc(name):'#0A7C5B', tinta=(typeof inkOn==='function')?inkOn(col):'#FFFFFF';
    x.fillStyle=col;x.fill();
    x.fillStyle=tinta;
    // Las iniciales tambien en la tipografia de la marca (v602); `F` se conserva de respaldo.
    x.font=(typeof canvasFont==='function')?canvasFont(Math.round(r*0.95),'900')
      :('900 '+Math.round(r*0.95)+'px '+F);
    x.textAlign='center';x.textBaseline='middle';
    x.fillText((typeof ini==='function'&&name)?ini(name):'AVI',cx,cy+4);
  }
  x.restore();
  x.save();                                            // el anillo va fuera del recorte, o se comería la mitad
  x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);
  x.strokeStyle='#10E0A0';x.lineWidth=9;x.stroke();
  x.restore();
}
// ══════════ v664 · CON FOTO DE PERFIL, LA IMAGEN DEL CIERRE ES LA FOTO (modelo G) ══════════
// Pedido del PO (23-sep): la tarjeta de logro de v661 —la foto A SANGRE, sin círculo— pasa a ser el
// modelo de las imágenes que se comparten: *«a las personas que les mostré hoy querían esa imagen
// grande para compartir al finalizar el entrenamiento»*. Sin foto de perfil se queda el modelo C
// (retrato de iniciales), igual que la de logro se queda verde.
// El cierre trae MÁS que un logro (hasta 4 cifras y 3 récords), así que el bloque de texto se ancla
// ABAJO y crece hacia ARRIBA según lo que haya: la foto queda libre arriba, que es donde suele estar
// la cara, y el velo empieza justo encima del texto (no en un punto fijo). Todo cae dentro de la
// franja que WhatsApp muestra en el chat sin abrir la imagen (y≈202-1718, medido en v660).
// 🔒 La foto ya pasó por `canvasSafePhoto` (no tiñe el lienzo) y recibe el MISMO tratamiento que la
//    de logro: aclarar y teñir con transparencia (el `multiply` sobre verde la borraba, v661).
function _wfDrawShareG(x,d,foto){
  const _cf=(typeof canvasFont==='function')?canvasFont:((px,w)=>w+' '+px+'px system-ui,Roboto,sans-serif');
  const _rr=(cx,cy,w,h,r)=>{x.beginPath();if(x.roundRect)x.roundRect(cx,cy,w,h,r);else x.rect(cx,cy,w,h);};
  // ── Las alturas, de ABAJO hacia arriba ──
  const cells=d.chips.slice(0,4), prs=d.prs.slice(0,3);
  const GW=210,GH=140,GG=20, GPR=84,GPRG=12;
  let y=1610;                                            // borde inferior del contenido
  const prTop=prs.length?y-(prs.length*GPR+(prs.length-1)*GPRG):y;
  if(prs.length)y=prTop-24;
  const stTop=cells.length?y-GH:y;
  if(cells.length)y=stTop-40;
  const subY=y, nameY=subY-60, titleY=nameY-80, eyeY=titleY-132, textTop=eyeY-34;
  // ── La foto se ENCUADRA en la zona que queda libre sobre el texto, no en la imagen entera ──
  // Medido con las primeras pruebas: una foto de perfil suele ser CUADRADA, y cubriendo los
  // 1080×1920 su cara cae en y≈800-950, justo donde empieza el texto cuando hay récords. Se cubre
  // el rectángulo que va de arriba hasta 300 px por debajo del inicio del texto, con el ancla un
  // poco por encima del centro (en una foto alta la cara está arriba), y por debajo se funde en el
  // fondo oscuro: sigue viéndose a sangre y la cara queda en lo que se ve.
  const H=Math.min(1920,textTop+300);
  const rel=Math.max(1080/foto.width,H/foto.height), fw=foto.width*rel, fh=foto.height*rel;
  x.save();
  try{ x.filter='saturate(.6) contrast(1.06) brightness(1.18)'; }catch(e){}
  x.drawImage(foto,(1080-fw)/2,(H-fh)*0.4,fw,fh);
  try{ x.filter='none'; }catch(e){}   // SIEMPRE se quita, o todo lo de abajo sale filtrado
  x.fillStyle='rgba(10,74,56,.30)';x.fillRect(0,0,1080,H);
  x.restore();
  const fundido=x.createLinearGradient(0,H-320,0,H);
  fundido.addColorStop(0,'rgba(3,10,7,0)');fundido.addColorStop(1,'rgba(3,10,7,1)');
  x.fillStyle=fundido;x.fillRect(0,H-320,1080,320);
  x.fillStyle='#030A07';x.fillRect(0,H,1080,1920-H);
  // El velo: oscuro arriba (la marca) y desde un poco antes del texto hasta abajo; transparente en medio.
  const t0=Math.max(.24,(textTop-260)/1920), t1=Math.min(.97,(textTop-30)/1920);
  const vv=x.createLinearGradient(0,0,0,1920);
  vv.addColorStop(0,'rgba(3,10,7,.72)');vv.addColorStop(.18,'rgba(3,10,7,.10)');
  vv.addColorStop(t0,'rgba(3,10,7,.12)');vv.addColorStop(t1,'rgba(3,10,7,.84)');vv.addColorStop(1,'rgba(3,10,7,.96)');
  x.fillStyle=vv;x.fillRect(0,0,1080,1920);
  x.textAlign='center';
  x.fillStyle='#FFFFFF';x.font=_cf(40,'800');if(typeof dibujarLogoAVI==='function')dibujarLogoAVI(x,540,258,38,true);   // v778 · el logo, no «A V I» (y 220-258: dentro de lo que WhatsApp muestra)   // la marca, como la de logro
  // la etiqueta, el titular, el nombre y la rutina — cada uno se achica hasta caber
  x.fillStyle='#10E0A0';
  let es=40; x.font=_cf(es,'800');
  try{ x.letterSpacing='6px'; }catch(e){}
  while(es>26&&x.measureText('ENTRENAMIENTO COMPLETADO').width>960){es-=2;x.font=_cf(es,'800');}
  x.fillText('ENTRENAMIENTO COMPLETADO',540,eyeY);
  try{ x.letterSpacing='0px'; }catch(e){}
  x.fillStyle='#FFFFFF';
  const tit=d.name?'¡Lo logré!':'¡Sesión lista!';
  let ts=104; x.font=_cf(ts,'900',true);
  while(ts>56&&x.measureText(tit.toUpperCase()).width>960){ts-=6;x.font=_cf(ts,'900',true);}
  x.fillText(tit.toUpperCase(),540,titleY);
  if(d.name){
    let ns=52; x.font=_cf(ns,'800');
    while(ns>30&&x.measureText(d.name).width>900){ns-=4;x.font=_cf(ns,'800');}
    x.fillText(d.name,540,nameY);
  }
  x.fillStyle='rgba(234,251,244,.86)';
  const sub=(d.rname?d.rname+'  ·  ':'')+d.fecha;
  let ss=36; x.font=_cf(ss,'600');
  while(ss>22&&x.measureText(sub).width>940){ss-=2;x.font=_cf(ss,'600');}
  x.fillText(sub,540,subY);
  // las cifras, en UNA fila centrada (la misma ficha que el modelo C)
  const X0=540-(cells.length*GW+Math.max(0,cells.length-1)*GG)/2;
  cells.forEach((c2,i)=>{
    const cx=X0+i*(GW+GG);
    x.fillStyle='rgba(4,8,10,.62)';_rr(cx,stTop,GW,GH,30);x.fill();
    x.strokeStyle='rgba(255,255,255,.16)';x.lineWidth=3;_rr(cx,stTop,GW,GH,30);x.stroke();
    x.fillStyle='#10E0A0';
    let vs=48; x.font=_cf(vs,'800');
    while(vs>26&&x.measureText(String(c2[1])).width>GW-26){vs-=2;x.font=_cf(vs,'800');}
    x.fillText(String(c2[1]),cx+GW/2,stTop+76);
    x.fillStyle='rgba(242,245,244,.72)';
    let ls=24; x.font=_cf(ls,'600');
    while(ls>16&&x.measureText(String(c2[0]).toUpperCase()).width>GW-20){ls-=2;x.font=_cf(ls,'600');}
    x.fillText(String(c2[0]).toUpperCase(),cx+GW/2,stTop+114);
  });
  // los récords, compactos: una línea cada uno (estrella · ejercicio · marca a la derecha)
  let ry=prTop;
  prs.forEach(pr=>{
    x.fillStyle='rgba(4,8,10,.62)';_rr(90,ry,900,GPR,26);x.fill();
    x.strokeStyle='rgba(16,224,160,.35)';x.lineWidth=3;_rr(90,ry,900,GPR,26);x.stroke();
    const marca=pr.unit==='kg'?(pr.val+' kg'+(pr.reps?' × '+pr.reps:'')):(pr.val+' '+pr.unit);
    x.textAlign='right';x.fillStyle='#10E0A0';x.font=_cf(32,'800');x.fillText(marca,958,ry+54);
    const anchoMarca=x.measureText(marca).width;
    x.textAlign='left';x.fillStyle='#F2C94C';x.font=_cf(36,'900');x.fillText('★',122,ry+56);
    x.fillStyle='#FFFFFF';x.font=_cf(30,'800');
    const maxN=958-anchoMarca-30-176; let nm=pr.name;
    if(x.measureText(nm).width>maxN){ while(nm.length>4&&x.measureText(nm+'…').width>maxN)nm=nm.slice(0,-1); nm=nm.replace(/\s+$/,'')+'…'; }
    x.fillText(nm,176,ry+54);
    ry+=GPR+GPRG;
  });
  // el pie con el enlace, dentro de la franja visible (como la de logro)
  x.textAlign='center';
  const coach=(typeof coachNameForClient==='function'?coachNameForClient():((typeof getCoachName==='function'&&getCoachName())||''));
  const site=(typeof shareSiteLabel==='function')?shareSiteLabel(typeof getCoachSite==='function'?getCoachSite():''):'avientrena.com';
  x.fillStyle='rgba(234,251,244,.72)';x.font=_cf(32,'600');
  x.fillText('Entreno con '+(coach||'mi coach')+'  ·  '+site,540,1670);
  x.textAlign='start';
  return {modo:'G',textTop,eyeY,titleY,nameY,subY,stTop,prTop,pie:1670,fotoH:H};
}
function wfShare(){
  const d=_wfShareData; if(!d){toast('Aún no hay datos de esta sesión');return;}
  const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;
  const x=cv.getContext('2d');
  // ══ v603 · LA IMAGEN COMPARTIDA ES LA MISMA PANTALLA QUE EL PO ADORA ══════════════════
  // Reporte suyo con una captura de su telefono: «esta imagen encanta, pero la que se comparte no
  // es nada parecida». Tenia razon y eran TRES diferencias, no una: la pantalla lleva FOTO de
  // fondo con su degradado, esta CENTRADA, y sus cifras son tarjetas oscuras translucidas. El
  // lienzo no tenia ninguna de las tres — era un degradado plano con el texto a la izquierda.
  // 🔒 La foto se pudo meter porque es del MISMO ORIGEN (`media/brand/…`), que nunca tiñe el
  //    lienzo, y aun asi pasa por `canvasSafePhoto`: la regla es una para todas las fotos.
  //    Si no cargo, queda el degradado de marca de siempre — la tarjeta nunca sale rota.
  const _cf=(typeof canvasFont==='function')?canvasFont:((px,w)=>w+' '+px+'px system-ui,Roboto,sans-serif');
  const F='system-ui,Roboto,sans-serif';   // el circulo de iniciales lo sigue usando via _wfDrawCrest
  const _rr=(cx,cy,w,h,r)=>{x.beginPath();if(x.roundRect)x.roundRect(cx,cy,w,h,r);else x.rect(cx,cy,w,h);};
  x.fillStyle='#06120D';x.fillRect(0,0,1080,1920);
  // v664 · con foto de perfil, la foto ES la tarjeta (modelo G); sin ella, el modelo C de abajo.
  const _conFoto=!!(_wfShareAvatar&&_wfShareAvatar.width&&_wfShareAvatar.height);
  if(_conFoto){ const lyG=_wfDrawShareG(x,d,_wfShareAvatar); try{ cv._layout=lyG; }catch(e){} }
  else{
  if(_wfBgPhoto&&_wfBgPhoto.width&&_wfBgPhoto.height){
    // 🔴 DESENFOCADA A PROPÓSITO. Con la foto nítida, una selfie de cara cubriendo 1080×1920 deja
    // una cara ENORME a medio recortar detrás del texto: compite con lo que la tarjeta viene a
    // decir. Desenfocada es atmósfera —el color y el sitio de la persona— y el retrato del
    // círculo, que sí está nítido, es quien la muestra. Y de paso tapa que el avatar se guarda a
    // 800 px: un fondo desenfocado no tiene resolución que delatar.
    // El `filter` del lienzo puede no existir en WebViews viejos: si no lo acepta, se dibuja
    // nítida (como hasta ahora) en vez de no dibujar nada.
    let _blur=false;
    try{ x.filter='blur(16px)'; _blur=(x.filter!=='none'); }catch(e){ _blur=false; }
    // El 1,10 de más compensa el borde que el desenfoque deja transparente al difuminar.
    const s2=Math.max(1080/_wfBgPhoto.width,1920/_wfBgPhoto.height)*(_blur?1.10:1);
    x.drawImage(_wfBgPhoto,(1080-_wfBgPhoto.width*s2)/2,(1920-_wfBgPhoto.height*s2)/2,
      _wfBgPhoto.width*s2,_wfBgPhoto.height*s2);
    try{ x.filter='none'; }catch(e){}   // SIEMPRE se quita, o lo de abajo sale borroso también
    // ── v605 · QUE LA FOTO DE CADA UNO LLEVE LA PALETA DE AVI Y NO DESENTONE ──────────────
    // Pedido del PO: si el fondo pasa a ser la foto de perfil de cada persona, esa foto viene de
    // donde venga —una selfie con luz amarilla, un espejo de gimnasio— y sin tratar rompe la
    // marca. Se hace un DUOTONO: se le quita el color, las sombras se tiñen del verde oscuro de
    // AVI y las luces reciben un toque de esmeralda. Cualquier foto acaba en la misma paleta.
    // 🔴 LOS MODOS DE FUSIÓN PUEDEN NO EXISTIR, Y FALLAR AQUÍ ES CATASTRÓFICO: si el motor no
    //    conoce `saturation`, el `gco` se queda en `source-over` **en silencio** y el relleno
    //    siguiente TAPA la foto con un rectángulo gris. Por eso se COMPRUEBA leyendo el valor de
    //    vuelta, y si no lo aceptó se deja la foto tal cual — apagada, pero la foto.
    const _modo=(m)=>{ x.globalCompositeOperation=m; return x.globalCompositeOperation===m; };
    if(_modo('saturation')){
      x.fillStyle='hsl(0,0%,50%)';x.fillRect(0,0,1080,1920);          // 1· sin color
      if(_modo('multiply')){ x.fillStyle='#123A2C';x.fillRect(0,0,1080,1920); }   // 2· sombras al verde
      if(_modo('screen')){ x.fillStyle='rgba(16,224,160,.12)';x.fillRect(0,0,1080,1920); } // 3· luces
    }
    x.globalCompositeOperation='source-over';   // SIEMPRE se devuelve, o todo lo de abajo se funde
  }
  // El MISMO degradado que la pantalla (`.wf-photo::after`): sin el, el texto no se lee sobre la
  // foto — y con el, la foto se intuye sin competir. Los cuatro topes son los del CSS.
  const bg=x.createLinearGradient(0,0,0,1920);
  bg.addColorStop(0,'rgba(6,26,19,.58)');bg.addColorStop(.26,'rgba(6,26,19,.58)');
  bg.addColorStop(.56,'rgba(5,20,15,.74)');bg.addColorStop(1,'rgba(4,9,6,.97)');
  x.fillStyle=bg;x.fillRect(0,0,1080,1920);

  // ── Todo CENTRADO, como la pantalla ──
  x.textAlign='center';
  // v622 · el sello sube 40 px: es el sitio que el retrato del modelo C necesita arriba.
  if(typeof dibujarLogoAVI==='function')dibujarLogoAVI(x,540,100,56,true);   // v778 · el logo, no la palabra
  x.fillStyle='#10E0A0';x.fillRect(495,120,90,6);
  // ── v619 · EL RETRATO, MÁS GRANDE ────────────────────────────────────────────────────
  // Reporte del PO (15-sep): «se ve muy pequeña la foto». Medido sobre el lienzo real: el radio
  // era 92, o sea **184 px de diámetro en un lienzo de 1080 = el 17% del ancho** — en una imagen
  // que se comparte para que se vea QUIÉN entrenó, la persona era lo más chico de la tarjeta.
  // 🔒 El sitio de donde sale el espacio está MEDIDO, no estimado: en el caso APRETADO (4 cifras
  //    y 3 récords, el máximo que caben) sobraban ~120 px muertos entre la última tarjeta y la
  //    raya del pie, y otros 38 entre el subrayado de «AVI» y el círculo. De ahí sale todo.
  // 🔒 Y la posición de lo que viene debajo se DERIVA del propio círculo (`_dy`): con los seis
  //    números escritos a mano, tocar el radio deja seis sitios que hay que acordarse de mover
  //    —y el que se olvide se monta encima del vecino, que es justo lo que no se ve en un test.
  // ── v622 · EL MODELO C, «MUY GRANDE», ELEGIDO POR EL PO ────────────────────────────────
  // Entre cinco modelos dibujados con este mismo código (26% · 39% · 54% · foto de portada · sin
  // foto) eligió el C: **580 px = el 54% del ancho**. Para que quepa sin tocar el pie, las cuatro
  // cifras pasan a UNA fila y los récords se compactan (124 → 108 px): así el caso apretado
  // termina en y≈1609 con la raya del pie en 1760, el mismo aire que tenía v619.
  const CR_R=290, CR_TOP0=150;                     // 580 px = 54% del ancho (v619: 26%, antes 17%)
  const _dy0=(CR_TOP0+2*CR_R)-422;                 // 422 era el borde inferior del círculo viejo
  // ── v624 · EL AIRE QUE SOBRA SE REPARTE, NO SE DEJA TODO ABAJO ─────────────────────────
  // La composición se armó con la tarjeta LLENA (4 cifras + 3 récords), que termina en y≈1624
  // con la raya del pie en 1760. Una sesión vieja del historial trae 2 cifras y ningún récord:
  // ahí el bloque terminaba en 1252 y quedaban **508 px de vacío**, el 26% de la imagen, que en
  // una imagen que se comparte se lee como que algo no cargó.
  // 🔒 La regla es que lo que sobra se parte por la mitad —la mitad arriba, la mitad abajo—, y
  //    por construcción la tarjeta llena NO se mueve ni un píxel: ahí no sobra nada y el modelo
  //    que eligió el PO queda intacto (ese es el control del test).
  const CW=210,CH=150,GAP=20;                      // ficha de cifra (v622: las cuatro en UNA fila)
  const PRH=108, PRGAP=16;                         // tarjeta de récord
  const cells=d.chips.slice(0,4), prs3=d.prs.slice(0,3);
  const _endNat=764+_dy0+(cells.length?CH:0)+30+prs3.length*(PRH+PRGAP);
  const _sobra=Math.max(0,Math.round((1624-_endNat)/2));
  const CR_TOP=CR_TOP0+_sobra, CR_CY=CR_TOP+CR_R, _dy=_dy0+_sobra;
  // v653 · la geometría que salió, pegada al lienzo: las sondas la LEEN en vez de copiarla. Con las
  //    coordenadas escritas a mano, `_verify-v597` quedó midiendo el fondo desde v619 (4 FAIL).
  try{ cv._layout={cx:540,cy:CR_CY,r:CR_R,nameY:492+_dy}; }catch(e){}
  // el retrato (o el trofeo de siempre si no hay foto de perfil), como en la pantalla
  if(_wfShareAvatar||d.fullName||d.name){
    _wfDrawCrest(x,540,CR_CY,CR_R,d.fullName||d.name,_wfShareAvatar,F);
  }
  x.textAlign='center';                       // `_wfDrawCrest` lo restaura, pero no se asume
  // 🔒 EL NOMBRE, debajo del retrato. En la PANTALLA el nombre viaja dentro del titular («¡Lo
  //    lograste, Andres!»), pero aqui el titular es en primera persona porque lo comparte ella
  //    misma — asi que si no se dibuja aparte, la imagen no dice de quien es (candado de v597).
  if(d.name){
    x.fillStyle='#FFFFFF';
    let ns=58; x.font=_cf(ns,'900',true);
    while(ns>30&&x.measureText(d.name).width>900){ns-=4;x.font=_cf(ns,'900',true);}
    x.fillText(d.name,540,492+_dy);
  }
  x.fillStyle='#10E0A0';x.font=_cf(34,'800');x.fillText('ENTRENAMIENTO COMPLETADO',540,548+_dy);
  x.fillStyle='#FFFFFF';
  let ts=112; x.font=_cf(ts,'900',true);
  const _tit=d.name?('¡Lo logré!'):'¡Sesión lista!';
  while(ts>56&&x.measureText(_tit).width>920){ts-=6;x.font=_cf(ts,'900',true);}
  x.fillText(_tit,540,660+_dy);
  x.fillStyle='rgba(242,245,244,.8)';x.font=_cf(36,'600');
  const _sub=(d.rname?d.rname+'  ·  ':'')+d.fecha;
  let ss=36; x.font=_cf(ss,'600',false);
  while(ss>22&&x.measureText(_sub).width>920){ss-=2;x.font=_cf(ss,'600');}
  x.fillText(_sub,540,722+_dy);

  // ── Las cifras, en UNA fila (v622), con la MISMA ficha de la pantalla (.wf-stat) ──
  // La fila se CENTRA con las fichas que haya: una sesión sin volumen trae 3, y alinearlas a la
  // izquierda dejaría un hueco a la derecha que se lee como una ficha que falta.
  const X0=540-(cells.length*CW+Math.max(0,cells.length-1)*GAP)/2;
  let yc=764+_dy;
  cells.forEach((c2,i)=>{
    const cx=X0+i*(CW+GAP), cy=yc;
    x.fillStyle='rgba(4,8,10,.58)';_rr(cx,cy,CW,CH,30);x.fill();
    x.strokeStyle='rgba(255,255,255,.16)';x.lineWidth=3;_rr(cx,cy,CW,CH,30);x.stroke();
    x.fillStyle='#10E0A0';
    // En 210 px no cabe «4.320 kg» a 62: la cifra se ajusta a su ficha, nunca se sale de ella.
    let vs=48; x.font=_cf(vs,'800',false);
    while(vs>26&&x.measureText(String(c2[1])).width>CW-26){vs-=2;x.font=_cf(vs,'800');}
    x.fillText(String(c2[1]),cx+CW/2,cy+80);
    x.fillStyle='rgba(242,245,244,.7)';
    let ls=24; x.font=_cf(ls,'600');
    while(ls>16&&x.measureText(String(c2[0]).toUpperCase()).width>CW-20){ls-=2;x.font=_cf(ls,'600');}
    x.fillText(String(c2[0]).toUpperCase(),cx+CW/2,cy+120);
  });
  let ry=yc+(cells.length?CH:0)+30;

  // ── Los récords, con la MISMA tarjeta de la pantalla (.wf-pr) ──
  prs3.forEach(pr=>{
    const h=PRH;
    const g3=x.createLinearGradient(90,ry,990,ry+h);
    g3.addColorStop(0,'rgba(4,8,10,.62)');g3.addColorStop(1,'rgba(4,8,10,.52)');
    x.fillStyle=g3;_rr(90,ry,900,h,28);x.fill();
    x.strokeStyle='rgba(16,224,160,.35)';x.lineWidth=3;_rr(90,ry,900,h,28);x.stroke();
    x.textAlign='start';
    x.fillStyle='#F2C94C';x.font=_cf(42,'900');x.fillText('★',126,ry+70);
    x.fillStyle='#FFFFFF';x.font=_cf(32,'800');
    let nm=(pr.isNew?'¡Primer récord! ':'¡Nuevo récord! ')+pr.name;
    while(nm.length>6&&x.measureText(nm).width>720)nm=nm.slice(0,-1);
    if(nm!==((pr.isNew?'¡Primer récord! ':'¡Nuevo récord! ')+pr.name))nm=nm.replace(/\s+\S*$/,'')+'…';
    x.fillText(nm,192,ry+50);
    x.fillStyle='rgba(242,245,244,.92)';x.font=_cf(28,'600');
    x.fillText(pr.unit==='kg'?(pr.val+' kg'+(pr.reps?' × '+pr.reps+' '+(typeof repsUnitOf==='function'?repsUnitOf(pr.id||''):'reps'):'')):(pr.val+' '+pr.unit),192,ry+88);
    x.textAlign='center';
    ry+=h+PRGAP;
  });
  x.textAlign='start';
  // pie con el coach
  x.fillStyle='rgba(16,224,160,.9)';x.fillRect(90,1760,900,4);
  // El pie CENTRADO como todo lo demas: era lo unico que quedaba alineado a la izquierda y en una
  // composicion centrada eso se lee como un descuido, no como una decision.
  x.textAlign='center';
  x.fillStyle='rgba(234,251,244,.8)';x.font=_cf(34,'700');
  const coach=(typeof coachNameForClient==='function'?coachNameForClient():((typeof getCoachName==='function'&&getCoachName())||''));
  // v659 · sin sitio propio del coach cae a la web de AVI: antes esta imagen salía sin enlace.
  const site=(typeof shareSiteLabel==='function')?shareSiteLabel(typeof getCoachSite==='function'?getCoachSite():''):'avientrena.com';
  x.fillText('Entreno con '+(coach||'mi coach')+'  ·  '+site,540,1830);
  x.textAlign='start';
  }   // fin del modelo C (sin foto de perfil)
  try{window._wfLastCanvas=cv;}catch(e){} // gancho de verificación visual (harness v313)
  // 🔒 Cinturón sobre los tirantes: `toBlob` de un lienzo teñido lanza SÍNCRONO. La sonda de
  // `_wfPrepShareAvatar` ya impide que una foto teñida llegue aquí, pero si alguna vez entra una
  // imagen por otra puerta, el asesorado tiene que ver un aviso — no una excepción que se lleve
  // el cierre entero (misma razón que el blindaje de los récords en v579).
  // v654 · la puerta única (PNG, aviso inmediato, sin doble toque): ver `shareCanvasImage`.
  if(typeof shareCanvasImage==='function')shareCanvasImage(cv,'avi-entreno','Mi entreno en AVI');
  else toast('No se pudo crear la imagen');
}
// v826 · TERMINAR TEMPRANO DEJA «HOY» COMO QUEDARÍA AL VOLVER A ABRIR LA APP. Con el guiado embebido, «Hoy» ES
// el entreno, y `closeGuidedMode` (embebido) solo limpia relojes: tras «Guardar y terminar» → «Continuar» la
// pantalla seguía en «Serie 3/4 · Completar serie» con la sesión ya cerrada, y cambiar de pestaña no la
// repintaba (`cnTodayGuard` solo repinta si cambió el día). Quien termina temprano deja este aviso; se repinta
// DESPUÉS de la hoja del cambio de hoy (`offerKeepReorder` lee `CUR.todayWorking`). Sin la rutina elegida a mano:
// al volver a abrir, la que ya terminó no vuelve (v791), así que «Hoy» muestra «¡Ya entrenaste hoy!».
// Al 100 % no se marca: la lista con todo hecho no engaña a nadie.
// v827 · LA FILA «GUARDA CÓMO EMPIEZAS» DEL CIERRE. `_wfPartida`: null (no sale) · 'pide' (la fila) · 'hecho' (volvió del
// asistente con algo guardado: la fila se vuelve «Ya guardaste cómo empiezas»). La repinta `_dobFinish` al volver.
let _wfPartida=null;
function wfPuntoPartidaPintar(){
  const el=document.getElementById('wf-partida'); if(!el) return;
  if(_wfPartida==='pide'){
    const v=(typeof dobVivas==='function')?dobVivas(CUR.clientId):{};
    if(v.pesos||v.medidas||v.fotos) _wfPartida='hecho';
  }
  const ic=n=>typeof aviIcon==='function'?aviIcon(n,18):'';
  if(_wfPartida==='pide') el.innerHTML=`<button type="button" class="wf-partida" onclick="wfPuntoPartida()">${ic('camera')}<span><b>Guarda cómo empiezas</b><small>Tu peso y una foto de hoy, para comparar después.</small></span><span class="wf-partida-chev" aria-hidden="true">›</span></button>`;
  else if(_wfPartida==='hecho') el.innerHTML=`<div class="wf-linea">${ic('check')}<span>Ya guardaste cómo empiezas.</span></div>`;
  else el.innerHTML='';
}
function wfPuntoPartida(){ if(typeof showDataOnboarding==='function') showDataOnboarding(CUR.clientId,{desdeCierre:true}); }
let _wfHoyRepintar=false;
function wfRepintarHoyAlSalir(){ _wfHoyRepintar=true; }
function wfRepintarHoy(){
  if(!_wfHoyRepintar) return;
  _wfHoyRepintar=false;
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(c) renderClientToday(c);
}
function closeWorkoutFinish(){
  document.getElementById('workout-finish').classList.remove('on');
  document.body.style.overflow='';
  // ¿Guardar el cambio de hoy para la próxima? v819: con la hoja de AVI. v824: la subida de nivel ya no es otra
  // pantalla detrás de esta (es una línea del cierre), así que no queda nada que encadenar. v826: y luego «Hoy».
  offerKeepReorder(wfRepintarHoy);
}
function wfConfetti(){
  const colors=['#10E0A0','#52B788','#D3F4E8','#13B583','#F2C94C','#ffffff'];
  for(let i=0;i<32;i++){
    const c=document.createElement('div');
    c.style.cssText=`position:fixed;top:${8+Math.random()*26}%;left:${Math.random()*100}%;width:${6+Math.random()*8}px;height:${6+Math.random()*8}px;border-radius:${Math.random()>.5?'50%':'2px'};background:${colors[Math.floor(Math.random()*colors.length)]};animation:confettiFall ${0.8+Math.random()*1}s ease-out ${Math.random()*0.4}s forwards;pointer-events:none;z-index:9999`;
    document.body.appendChild(c);
    setTimeout(()=>c.remove(),2200);
  }
}

// ── Momentos full-bleed: upsell Premium + subida de nivel (reusan el molde wf-*) ──
const PU_DEFAULT_PHOTO='media/brand/ob-3.jpg';
function showPremiumUpsell(){
  // Lo puede abrir cualquiera SIN coach (libre o Premium app) para pedir un coach.
  const c=_curClient(); if(!c||clientHasCoach(c))return;
  document.getElementById('pu-photo').style.backgroundImage=`url('${window.AVI_UPSELL_PHOTO||PU_DEFAULT_PHOTO}')`;
  // v696 (R18): las opciones las decide `planUpsellOptions` — al libre AVI PRO y el coaching, a un PRO
  // solo el coaching (no se le ofrece lo que ya tiene).
  const ops=(typeof planUpsellOptions==='function')?planUpsellOptions(c):['coach'];
  const pro=document.getElementById('pu-opt-pro'); if(pro)pro.style.display=ops.includes('pro')?'':'none';
  // Y el titular dice lo mismo que las opciones: a un PRO no se le ofrece «desbloquear la app» que ya tiene
  // (aviso de Julián QA).
  const _t=document.getElementById('pu-title'), _s=document.getElementById('pu-sub');
  if(_t)_t.textContent=ops.includes('pro')?'Elige cómo seguir':'Súmale un coach';
  if(_s)_s.textContent=ops.includes('pro')?'Desbloquea la app entera, o súmale un coach que te arme el plan.'
    :'Ya tienes la app entera. Con un coach, además, te arma el plan y te responde en el chat.';
  _puState(!!c.wantsCoach);
  const _pu=document.getElementById('premium-upsell'); _alzarSobreSalas(_pu); _pu.classList.add('on');
  document.body.style.overflow='hidden';
}
function _puState(sent){
  document.getElementById('pu-sell').style.display=sent?'none':'flex';
  document.getElementById('pu-sent').style.display=sent?'flex':'none';
}
// AVI PRO se pide por WhatsApp: ahí se paga (Bre-B y el pantallazo) y el coach lo activa.
function puPro(){
  abrirPlanWhatsApp('pro');
  closePremiumUpsell();
}
// El coaching: WhatsApp PRIMERO, dentro del mismo toque (después de un `await` el navegador ya no
// lo deja abrir), y la solicitud de siempre en la app, que le deja el aviso en su panel. Las dos
// cosas: sin WhatsApp, el coach no tiene cómo contestarle a alguien sin chat y sin teléfono guardado.
async function puConfirm(){
  const btn=document.getElementById('pu-cta');btn.disabled=true;
  abrirPlanWhatsApp('coach');
  try{ await requestCoach(); _puState(true); wfConfetti(); }
  finally{ btn.disabled=false; }
}
function closePremiumUpsell(){
  document.getElementById('premium-upsell').classList.remove('on');
  document.body.style.overflow='';
}


// ALL ROUTINES
// Intro editorial de la semana — voz de coach, contextual al objetivo del asesorado.
// La decisión (kick/título/cuerpo/días) → avi-core.js (weekEditorial); aquí solo el markup.
function clientWeekEditorial(client){
  const e=weekEditorial(client);
  const daysNote=e.trainDays?` <b>${e.trainDays} día${e.trainDays!==1?'s':''}</b> de entreno te esperan.`:'';
  return `<div class="weekly-ed"><div class="we-kick">${e.kick}</div><div class="we-title">${esc(e.title)}</div><div class="we-body">${esc(e.body)}${daysNote}</div></div>`;
}

function renderClientAllRoutines(client){
  const ed=document.getElementById('cn-week-ed');
  const con=document.getElementById('cn-all-rut');const routines=sortRoutinesByDay(client.routines||[]);
  // TODO cliente puede editar SUS propias rutinas (Opción B, Camilo 2026-06-25). Antes los
  // premium quedaban bloqueados, así que "Activar Premium" le QUITABA al usuario la capacidad
  // de ajustar su plan que ya tenía gratis — un contrasentido. El coach sigue editándolas desde
  // su panel (renderDetailRoutines). Esta vista es siempre el entreno propio del que entró.
  // (Las gráficas avanzadas siguen siendo Premium; esto es solo armar/ajustar ejercicios.)
  const canEdit=true;
  if(ed)ed.innerHTML=routines.length?clientWeekEditorial(client):'';
  if(!routines.length){
    con.innerHTML=COACH_SELF
      ? '<div class="empty" style="padding:36px"><div class="eico" style="color:var(--g2)">'+(typeof aviIcon==='function'?aviIcon('dumbbell',34):'🏋️')+'</div><div class="etxt">Crea tu primera rutina</div><div class="esub">Arma tu propio entrenamiento igual que el de un asesorado.</div><button class="btn bp bsm" style="margin-top:12px" onclick="openNewRoutine()">+ Nueva rutina</button></div>'
      : client.selfReg
      ? '<div class="empty" style="padding:36px"><div class="eico" style="color:var(--g2)">'+(typeof aviIcon==='function'?aviIcon('sparkles',34):'✨')+'</div><div class="etxt">Crea tu primera rutina</div><div class="esub">Generamos un plan a tu medida según tus datos — o ármalo tú mismo si ya tienes el tuyo.</div><button class="btn bp bsm" style="margin-top:12px" onclick="clientSelfGenerate()">Generar mi semana</button><button class="btn bg bsm" style="margin-top:8px" onclick="openNewRoutine()">+ Crear rutina manual</button></div>'
      : '<div class="empty" style="padding:36px"><div class="eico" style="color:var(--g2)">'+(typeof aviIcon==='function'?aviIcon('clipboard',34):'📋')+'</div><div class="etxt">Tu plan está en preparación</div><div class="esub">Escríbele a tu coach si tienes alguna pregunta mientras tanto.</div><button class="btn bp bsm" style="margin-top:12px" onclick="cnTab(\'cn-messages\',document.getElementById(\'tab-msgs\'))">Ir a mensajes →</button></div>';
    return;
  }
  con.innerHTML='';
  if(client.selfReg){
    const regen=document.createElement('button');
    regen.className='btn bd bsm';
    regen.style.cssText='width:100%;margin-bottom:10px';
    regen.textContent='✨ Regenerar mi semana';
    regen.onclick=function(){ clientSelfGenerate(this); };
    con.appendChild(regen);
  }
  // (El botón «+ Nueva rutina» va DESPUÉS de la lista — ver más abajo. Estudio de interfaz
  //  2026-07-27, defecto 4: era el botón más llamativo de la pantalla, verde y de ancho
  //  completo, ENCIMA del plan. A alguien a quien su entrenador ya le armó la semana, lo que
  //  más le gritaba «Rutinas» era que se creara otra.)
  routines.forEach((r,ri)=>{
    const exN=(r.exercises||[]).length;const totS=(r.exercises||[]).reduce((s,e)=>s+(parseInt(e.sets)||0),0);
    const isRest=r.day==='Libre';
    const isToday=!isRest && r.day===['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][new Date().getDay()];
    const dayAb=isRest?'💤':esc(typeof diaCorto==='function'?diaCorto(r.day):String(r.day).slice(0,3));   // v774 · «Mié», no «MI»
    // v315 (estudio, mejora 4): la foto del primer ejercicio con foto de fondo del encabezado.
    // exImgSrc solo devuelve rutas internas del catálogo (respeta variante F) — sin datos de usuario.
    const ph=(r.exercises||[]).map(e=>exImgSrc(e)).find(Boolean)||'';
    const div=document.createElement('div');div.className='rc'+(isToday?' rc-today':'');
    div.innerHTML=`<div class="rch" onclick="this.closest('.rc').classList.toggle('open')">${ph?`<div class="rc-photo" style="background-image:url('${ph}')"></div>`:''}<div class="rcthumb${isRest?' rest':''}">${dayAb}</div><div class="rci"><div class="rcname">${esc(r.name)}${isToday?'<span class="rc-today-tag">Hoy</span>':''}</div><div class="rcpills"><span class="rcpill">${esc(r.day)}</span>${exN?`<span class="rcpill">${exN} ejercicio${exN!==1?'s':''}</span><span class="rcpill">${totS} series</span>`:''}</div></div><div class="rcchev">▾</div></div><div class="rcbody">${r.note?`<div style="background:rgba(242,201,76,.10);border:1px solid rgba(242,201,76,.30);border-radius:var(--rsm);padding:8px 12px;font-size:12px;color:var(--t1);margin-bottom:9px">💡 ${esc(r.note)}</div>`:''}${!(r.exercises||[]).length?'<div style="color:var(--t3);font-size:13px">Sin ejercicios</div>':(r.exercises||[]).map((e,_ei,_arr)=>`<div class="exrow"><div class="exicon" style="background:${MC[e.muscle]||'#ccc'}18;border:1px solid ${MC[e.muscle]||'#ccc'}30">${exIcon(e)}</div><div><div class="exname">${esc(e.name||'')}</div><div class="exmet">${esc(typeof exMuscleText==='function'?exMuscleText(e):(e.muscle||''))} · ${typeof aviIcon==='function'?aviIcon('timer',11):'⏱'}${restForExercise(e,r)}s${bisetInfo(_arr,_ei).biset?` · <span class="biset-tag">${typeof aviIcon==='function'?aviIcon('link',10):'🔗'} biserie</span>`:''}</div></div><div class="exsets">${exSetsCellHTML(e)}</div></div>`).join('')}<button onclick="startRoutineNow('${r.id}')" style="margin-top:12px;width:100%;padding:12px;background:linear-gradient(135deg,var(--g),var(--g2));color:white;border:none;border-radius:var(--r);font-family:inherit;font-size:14px;font-weight:800;cursor:pointer;letter-spacing:.2px">${typeof aviIcon==='function'?aviIcon('play',14):'▶'} Hacer esta rutina ahora</button>${!isRest?`<button class="btn bg bsm" style="width:100%;margin-top:8px" onclick="event.stopPropagation();openRoutineRoom('${client.id}','${r.id}')">${typeof aviIcon==='function'?aviIcon('chart',14):'📊'} Mi progreso con esta rutina</button>`:''}${canEdit?`<div style="display:flex;gap:8px;margin-top:8px"><button class="btn bg bsm" style="flex:1" onclick="event.stopPropagation();openEditRoutine('${client.id}',${ri})">${typeof aviIcon==='function'?aviIcon('pencil',13):'✏️'} Editar</button><button class="btn bd bsm" aria-label="Eliminar rutina" onclick="event.stopPropagation();delRoutine('${client.id}',${ri})">${typeof aviIcon==='function'?aviIcon('trash',14):'🗑️'}</button></div>`:''}</div>`;
    con.appendChild(div);
  });
  // Crear rutinas propias sigue disponible (decisión de Camilo 2026-06-25, Opción B) pero ya no
  // compite con el plan: va al FINAL y como acción secundaria, no como el botón principal.
  if(canEdit){
    const nb=document.createElement('button');
    nb.className='btn bg bsm';
    nb.style.cssText='width:100%;margin-top:14px';
    nb.textContent='+ Nueva rutina';
    nb.onclick=openNewRoutine;
    con.appendChild(nb);
  }
}

function renderVolChart(sessions){
  const wrap=document.getElementById('vol-chart-wrap');
  const con=document.getElementById('vol-chart');
  if(wrap&&premiumLocked(_curClient())){wrap.style.display='none';return;} // analítica avanzada = Premium
  if(!wrap||!con)return;
  const withVol=sessions.filter(s=>s.totalVol>0).slice(0,12).reverse();
  if(withVol.length<2){wrap.style.display='none';return;}
  wrap.style.display='block';
  const W=Math.max(con.offsetWidth||window.innerWidth-64||280,200);const H=80;
  const vals=withVol.map(s=>s.totalVol);
  const maxV=Math.max(...vals)||1;const minV=Math.min(...vals);
  const pad=8;const chartW=W-pad*2;const chartH=H-16;
  const avg=Math.round(vals.reduce((a,b)=>a+b,0)/vals.length);
  document.getElementById('vol-chart-avg').textContent=`Promedio: ${fmtMiles(avg)} kg`;
  const pts=withVol.map((s,i)=>{
    const x=pad+i*(chartW/(withVol.length-1));
    const y=8+chartH-((s.totalVol-minV)/(maxV-minV||1))*chartH;
    return {x,y,s};
  });
  const pathD=pts.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaD=`${pathD} L${pts[pts.length-1].x.toFixed(1)},${H} L${pts[0].x.toFixed(1)},${H} Z`;
  // CUALES fechas se pintan lo decide el ancho: con 12 sesiones en un movil no caben 12
  // y se encaballaban. 9px en Plus Jakarta Sans ~ 5px por caracter.
  const volFechas=pts.map(p=>new Date(p.s.date).toLocaleDateString('es-ES',{day:'numeric',month:'short'}));
  const volConEtiqueta=new Set(typeof chartLabelIndices==='function'?chartLabelIndices(volFechas,chartW,5):volFechas.map((_,i)=>i));
  con.innerHTML=`<svg width="100%" height="${H+16}" viewBox="0 0 ${W} ${H+16}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="vg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style="stop-color:var(--chart-g)" stop-opacity="0.18"/><stop offset="100%" style="stop-color:var(--chart-g)" stop-opacity="0"/></linearGradient></defs>
    <path d="${areaD}" fill="url(#vg)"/>
    <path d="${pathD}" fill="none" style="stroke:var(--chart-g)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    ${pts.map((p,i)=>{
      // Etiquetas en su propia banda (y=H+11), y las de los extremos ancladas hacia
      // dentro (start/end) para que "23 jun" y la última no se salgan del borde.
      const anc=i===0?'start':(i===pts.length-1?'end':'middle');
      const lx=i===0?pad:(i===pts.length-1?W-pad:p.x);
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" style="fill:var(--chart-g)"/>
      ${volConEtiqueta.has(i)?`<text x="${lx.toFixed(1)}" y="${H+11}" text-anchor="${anc}" font-family="Plus Jakarta Sans,sans-serif" font-size="9" style="fill:var(--t3)">${volFechas[i]}</text>`:''}`;
    }).join('')}
  </svg>`;
}

// Detalle de una sesión (ejercicios → series). Compartido por la vista del cliente y la
// del coach. Calentamiento (🔥 ámbar) y dropset (🔻 azul) se muestran como chips aparte,
// SIN sumar al volumen (que solo cuenta series de trabajo hechas). Valores escapados.
function _sessionExercisesHTML(s,clientId){
  // Volumen por ejercicio + barrita relativa al ejercicio que más movió en la sesión
  // → de un vistazo se ve dónde estuvo el trabajo pesado. Color = músculo (MC).
  // clientId → cada ejercicio es una "puerta" a su habitación (historial/progresión).
  const _exVol=ex=>(ex.sets||[]).filter(st=>st.done).reduce((t,st)=>t+(parseFloat(st.kg)||0)*(parseFloat(st.reps)||0),0);
  const _maxVol=(s.exercises||[]).reduce((m,ex)=>Math.max(m,_exVol(ex)),0);
  return (s.exercises||[]).map(ex=>{
    const exVol=_exVol(ex);
    const auxChip=(emoji,label,col,bg,a)=>`<div style="background:${bg};border:1px solid ${col}55;border-radius:6px;padding:6px 8px;text-align:center">
        <div style="font-size:10px;color:${col};margin-bottom:2px">${emoji} ${label}</div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:600;color:${col}">${a.kg?esc(a.kg)+' kg':'—'}${a.reps?'<br>× '+esc(a.reps):''}</div>
      </div>`;
    const chips=[];
    if(ex.warm&&(ex.warm.kg||ex.warm.reps))chips.push(auxChip(typeof aviIcon==='function'?aviIcon('flame',11):'🔥','Calent.','#E8973A','rgba(232,151,58,.10)',ex.warm));
    ex.sets.forEach((st,si)=>{
      chips.push(`<div style="background:${st.done?'var(--gl)':'var(--bg)'};border:1px solid ${st.done?'var(--g2)':'var(--br)'};border-radius:6px;padding:6px 8px;text-align:center">
          <div style="font-size:10px;color:var(--t3);margin-bottom:2px">Serie ${si+1}</div>
          ${st.done?`<div style="font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:600;color:var(--gt)">${st.kg?esc(st.kg)+' kg':'—'}<br>× ${esc(st.reps)}</div>${(typeof rirHistText==='function'&&rirHistText(st.rir))?`<div class="hist-rir">${esc(rirHistText(st.rir))}</div>`:''}`:`<div style="font-size:11px;color:var(--t3)">No completada</div>`}
        </div>`);
      if(st.drop&&(st.drop.kg||st.drop.reps))chips.push(auxChip(typeof aviIcon==='function'?aviIcon('tridown',10):'🔻','Drop','#3B82F6','rgba(59,130,246,.08)',st.drop));
    });
    const barCol=(typeof MC!=='undefined'&&MC[ex.muscle])||'var(--g)';
    const barW=_maxVol>0?Math.max(5,Math.round(exVol/_maxVol*100)):0;
    const volBar=exVol>0?`<div style="height:5px;background:var(--bg);border-radius:3px;overflow:hidden;margin:0 0 8px"><div style="height:100%;width:${barW}%;background:${barCol};border-radius:3px"></div></div>`:'';
    const door=clientId?` data-exid="${esc(ex.id||'')}" data-exname="${esc(ex.name||'')}" onclick="event.stopPropagation();openExerciseRoom('${escJs(String(clientId))}',this.dataset.exid,this.dataset.exname)" style="cursor:pointer"`:'';
    return `<div style="margin-bottom:10px">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px"${door}>
          ${muscleIcon(ex.muscle,18)}
          <div style="font-size:13px;font-weight:700">${esc(ex.name)}${(typeof ex.bar==='number'&&ex.bar>0)?`<span style="font-size:11px;font-weight:600;color:var(--t3)"> · discos + barra de ${esc(String(ex.bar))} kg</span>`:''}</div>
          ${exVol>0?`<span style="margin-left:auto;font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--gt);font-weight:600">${fmtMiles(Math.round(exVol))} kg</span>`:''}
          ${clientId?`<span style="${exVol>0?'':'margin-left:auto;'}color:var(--t3);font-size:16px;flex-shrink:0">›</span>`:''}
        </div>
        ${volBar}
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:5px">${chips.join('')}</div>
      </div>`;
  }).join('');
}

// HISTORY
// ── Racha y constancia (Premium): racha actual + récord + calendario del mes.
// La racha simple ya vive como chip en "Hoy" (libre); esta vista rica es Premium.
function renderClientStreak(clientId){
  const con=document.getElementById('cn-streak');if(!con)return;
  const c=DB.clients.find(x=>x.id===clientId);
  if(premiumLocked(c)){con.innerHTML=premiumLockHTML('Tu constancia','Cuántas semanas seguidas llevas cumpliendo tu plan, tu récord y el calendario del mes.');return;}
  const sessions=(DB.history&&DB.history[clientId])||[];
  const now=new Date();
  // Racha SEMANAL (2026-07-06): semanas seguidas cumpliendo la meta del plan.
  // El umbral de la racha se TOPA (streakTarget): mide que VUELVAS cada semana, no que
  // cumplas el plan entero. Ver la nota de STREAK_WEEK_MIN_DAYS en avi-core.
  const tgt=streakTarget(c);
  const ws=weekStreak(sessions,tgt,now);
  const record=longestWeekStreak(sessions,tgt);
  const cal=adherenceMonth(sessions,now);
  const mes=now.toLocaleDateString('es-ES',{month:'long',year:'numeric'});
  const dows=['L','M','M','J','V','S','D'];
  let grid='';
  cal.weeks.forEach(w=>w.forEach(d=>{
    if(!d.inMonth){grid+='<div class="cal-cell empty"></div>';return;}
    let cls='cal-cell';
    if(d.trained)cls+=' trained'+(d.count>=2?' t2':'');
    else if(d.isFuture)cls+=' future';
    if(d.isToday)cls+=' today';
    // Día con entreno → clickeable: lleva a la sesión que hizo ese día.
    const click=d.trained?` onclick="cnOpenDayHistory('${clientId}',${cal.year},${cal.month},${d.day})" style="cursor:pointer" title="Ver el entrenamiento de este día"`:'';
    grid+=`<div class="${cls}"${click}>${d.day}</div>`;
  }));
  // Mensaje en lenguaje claro: explica qué es la racha y qué hacer ahora.
  const falta=Math.max(0,ws.target-ws.thisWeekDays);
  const textoRacha = ws.weeks>=2
    ? `Llevas <b>${ws.weeks} semanas seguidas</b> entrenando. ¡Sigue así!${!ws.metThisWeek?` Esta semana vas <b>${ws.thisWeekDays}/${ws.target}</b>.`:''}`
    : ws.weeks===1
      ? `¡Semana cumplida! 🎉 Completa esta (${ws.thisWeekDays}/${ws.target}) para encadenar 2 seguidas.`
      : ws.thisWeekDays>0
        ? `Esta semana llevas <b>${ws.thisWeekDays} de ${ws.target}</b> día${ws.target!==1?'s':''}. Te ${falta===1?'falta':'faltan'} <b>${falta}</b> para encender tu racha 🔥`
        : `Tu racha son las <b>semanas seguidas</b> en las que entrenas al menos ${ws.target} día${ws.target!==1?'s':''}. ¡Esta semana cuenta!`;
  con.innerHTML=`<div class="card streak-card">
    <div class="streak-title">${typeof aviIcon==='function'?aviIcon('flame',14):'🔥'} Tu constancia</div>
    <div class="streak-stats">
      <div class="sstat sstat-g"><div class="sstat-n">${ws.weeks}</div><div class="sstat-l">Semanas seguidas</div></div>
      <div class="sstat sstat-y"><div class="sstat-n">${record}</div><div class="sstat-l">Tu récord</div></div>
      <div class="sstat sstat-b"><div class="sstat-n">${cal.trainedDays}</div><div class="sstat-l">Días este mes</div></div>
    </div>
    <div class="streak-msg">${textoRacha}</div>
    <div class="cal-month cal-month-door" onclick="openMonthRoom('${clientId}',${cal.year},${cal.month})" title="Ver el resumen del mes">${mes.charAt(0).toUpperCase()+mes.slice(1)} <span class="cal-month-chev">›</span></div>
    <div class="cal-dows">${dows.map(x=>`<span>${x}</span>`).join('')}</div>
    <div class="cal-grid">${grid}</div>
    <div class="cal-legend"><i></i> Días que entrenaste · <span>toca un día para ver ese entreno</span></div>
  </div>`;
}

// Tocar un día entrenado del calendario → abre la "habitación" de esa sesión.
function cnOpenDayHistory(clientId,year,month,day){
  const sessions=(DB.history&&DB.history[clientId])||[];
  const target=sessions.find(s=>{const d=new Date(s.date);return d.getFullYear()===year&&d.getMonth()===month&&d.getDate()===day;});
  if(target)openSessionRoom(clientId,target.id);
}

// ── "Habitación" de detalle de una sesión: pantalla dedicada que entra con
// profundidad (no es una pestaña plana). Muestra todo el entreno de ese día.
function _sessionSummary(s,reps,exCount,pct){
  const nEx=exCount||((s.exercises||[]).length);
  let t=`Completaste <b>${s.doneSets} de ${s.totalSets} series</b> (${pct}%) en <b>${nEx} ejercicio${nEx===1?'':'s'}</b>`;
  if(s.durationSec)t+=`, durante <b>${fmtDuration(s.durationSec)}</b>`;
  t+='. ';
  if(s.totalVol>0)t+=`Moviste <b>${fmtMiles(s.totalVol)} kg</b> en total`;
  if(s.kcal)t+=`${s.totalVol>0?' y':'Quemaste'} unas <b>${fmtMiles(s.kcal)} kcal</b>`;
  if(s.totalVol>0||s.kcal)t+='. ';
  const np=(s.prs||[]).length;
  if(np)t+=`¡Y marcaste <b>${np} récord${np===1?'':'s'}</b>! 🏆`;
  else if(pct===100)t+='¡Sesión redonda! 💪';
  return t;
}
function openSessionRoom(clientId,sid){
  const sessions=(DB.history&&DB.history[clientId])||[];
  const s=sessions.find(x=>x.id===sid);
  const room=document.getElementById('session-room'),body=document.getElementById('sroom-body');
  if(!s||!room||!body)return;
  const exs=s.exercises||[];
  let reps=0,exCount=0;
  exs.forEach(ex=>{let any=false;(ex.sets||[]).forEach(st=>{if(st&&st.done){reps+=parseInt(st.reps)||0;any=true;}});if(any)exCount++;});
  const d=new Date(s.date);
  const dateStr=d.toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'});
  const timeStr=d.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
  const pct=s.totalSets>0?Math.round(s.doneSets/s.totalSets*100):0;
  const stats=[];
  if(s.durationSec)stats.push(['⏱','Duración',fmtDuration(s.durationSec),'#3a86c8']);
  if(s.kcal)stats.push(['🔥','Calorías',s.kcal+' kcal','#e0772e']);
  if(s.totalVol>0)stats.push(['🏋️','Volumen',fmtMiles(s.totalVol)+' kg','#10b981']);
  if(reps>0)stats.push(['🔁','Reps totales',String(reps),'#9b6dd6']);
  stats.push(['📋','Ejercicios',String(exCount||exs.length),'#0ea5b7']);
  stats.push(['✅','Series',`${s.doneSets}/${s.totalSets}`,pct===100?'#10b981':'#e0a72e']);
  const statsHTML=stats.map(([ic,l,v,col])=>`<div class="sroom-stat" style="--sc:${col}"><div class="sroom-stat-ic">${_sroomIc(ic)}</div><div class="sroom-stat-v">${esc(v)}</div><div class="sroom-stat-l">${esc(l)}</div></div>`).join('');
  // Comparación con la última vez que hizo ESTA rutina (no con cualquier otra, que sería
  // peras con manzanas): sube/baja de volumen → engancha a superarse. Solo si hay con qué.
  let cmpHTML='';
  const _idx=sessions.findIndex(x=>x.id===s.id);
  const _prev=_idx>=0?sessions.slice(_idx+1).find(x=>(x.routineId&&x.routineId===s.routineId)||(x.routineName&&x.routineName===s.routineName)):null;
  if(_prev&&s.totalVol>0&&_prev.totalVol>0){
    const dv=s.totalVol-_prev.totalVol, pd=Math.round(dv/_prev.totalVol*100);
    const cls=pd>=2?'up':pd<=-2?'down':'flat';
    const ic=cls==='up'?'📈':cls==='down'?'📉':'➖';
    const txt=cls==='flat'?'Mismo volumen que la vez anterior de esta rutina':`${dv>0?'Subiste':'Bajaste'} el volumen vs la vez anterior de esta rutina`;
    cmpHTML=`<div class="sroom-cmp ${cls}"><span class="sroom-cmp-ic">${_sroomIc(ic)}</span><span>${txt}</span><span class="sroom-cmp-d">${dv>0?'+':''}${fmtMiles(dv)} kg</span></div>`;
  }
  let prHTML='';
  const prs=s.prs||[];
  if(prs.length){
    prHTML=`<div class="sroom-sec">${typeof aviIcon==='function'?aviIcon('trophy',14):'🏆'} Récords de este día</div>`+prs.map(pr=>{
      const detail=(pr.unit==='kg'||!pr.unit)?`${fmtMetric(pr.val,pr.unit||'kg')}${pr.reps?` × ${pr.reps} ${typeof repsUnitOf==='function'?repsUnitOf(pr.id||''):'reps'}`:''}`:fmtMetric(pr.val,pr.unit);
      return `<div class="sroom-pr"><span class="sroom-pr-ic">${(typeof aviIcon==='function'?aviIcon('trophy',20):'🏆')}</span><div><div class="sroom-pr-n">${pr.isNew?'¡Primer récord!':'¡Nuevo récord!'} ${esc(pr.name)}</div><div class="sroom-pr-d">${esc(detail)}</div></div></div>`;
    }).join('');
  }
  // ── v624 · COMPARTIR UN ENTRENO YA GUARDADO ───────────────────────────────────────────────
  // Reporte del PO: la imagen solo existía en la pantalla de cierre y «si de casualidad oprimes
  // Continuar ya perdiste la opción». El entreno queda guardado; su imagen no se podía volver a
  // sacar. Aquí vive la sesión, así que aquí va la puerta (clase v613).
  // 🔒 Las fotos del lienzo se preparan al ABRIR la habitación, no al tocar el botón:
  //    `navigator.share` exige activación reciente del usuario, así que una espera entre el toque
  //    y el share es un riesgo gratis (misma razón que en el cierre).
  const _shClient=(DB.clients||[]).find(x=>x&&x.id===clientId)||null;
  const _shData=(typeof sessionShareData==='function')?sessionShareData(s,_shClient):null;
  // 🔒 El COACH no comparte el entreno de un menor sin el permiso del acudiente (misma puerta que
  //    la tarjeta de progreso, v573). En la app del propio asesorado no cambia nada: es su dato y
  //    su pantalla de cierre ya se lo ofrece.
  //    v671 · y sin edad TAMPOCO: `parseInt('')<18` es false y dejaba compartir (auditoría 25-sep F2-1).
  const _shMenor=CUR.loggedAs==='coach' && _shClient && !(parseInt(_shClient.age)>=18)
    && !(typeof showcaseMinorOk==='function' && showcaseMinorOk(_shClient));
  let shareHTML='';
  if(_shData&&!_shMenor){
    _wfShareData=_shData;
    _wfPrepShareCanvas(_shClient);
    shareHTML=`<button type="button" class="btn bp" style="width:100%;margin:16px 0 14px" onclick="wfShare()" aria-label="Compartir este entreno como imagen">Compartir este entreno</button>`;
  }
  const circ=2*Math.PI*26, off=(circ*(1-pct/100)).toFixed(1);
  const feelHero=s.feeling?`<div class="sroom-hero-feel">${feelingEmoji(s.feeling)} ${esc(feelingLabel(s.feeling))}</div>`:'';
  body.innerHTML=`
    <div class="sroom-hero">
      <div class="sroom-ring">
        <svg viewBox="0 0 60 60"><circle class="sr-bg" cx="30" cy="30" r="26"/><circle class="sr-fg" cx="30" cy="30" r="26" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${off}"/></svg>
        <div class="sroom-ring-n"><span id="sroom-pct">${pct}</span><small>%</small></div>
      </div>
      <div class="sroom-hero-txt">
        <div class="sroom-date">${dateStr.charAt(0).toUpperCase()+dateStr.slice(1)} · ${timeStr}</div>
        <div class="sroom-title">${esc(s.routineName||'Entrenamiento')}</div>
        ${feelHero}
      </div>
    </div>
    <div class="sroom-stats">${statsHTML}</div>
    ${cmpHTML}
    <div class="sroom-summary">${_sessionSummary(s,reps,exCount,pct)}</div>
    ${shareHTML}
    ${prHTML}
    <div class="sroom-sec">Ejercicios de la sesión <span style="font-weight:600;text-transform:none;letter-spacing:0;color:var(--t3)">· toca uno para ver su progreso</span></div>
    <div class="sroom-exs">${_sessionExercisesHTML(s,clientId)}</div>
    <div style="height:30px"></div>`;
  body.scrollTop=0;
  _roomFront(room);
  // El % del anillo cuenta hacia arriba a la par del trazo → sensación viva (no número seco).
  const pn=document.getElementById('sroom-pct');
  if(pn)_roomCountUp(pn,pct,750);
  _syncRoomBodyClass();
}
// Una o más habitaciones (.sroom) abiertas → bloquea el scroll de fondo. Robusto a que la
// habitación de sesión conviva con la de ejercicio encima. (Hasta v781 ponía además la clase
// `sroom-open`, que solo leía el CSS que escondía la píldora «Instalar app»; se fue con ella.)
function _syncRoomBodyClass(){
  const any=document.querySelector('.sroom.on');
  document.body.style.overflow=any?'hidden':'';
}
// Abre una habitación SIEMPRE encima de las demás. Todas las .sroom comparten z-index, así
// que sin esto la que pinta arriba es la última en el DOM (no la recién abierta) → una
// habitación abierta sobre otra posterior en el HTML quedaría DETRÁS. Bumpeamos su z al abrir.
let _roomZSeq=1400;
function _roomFront(room){ if(room){ if(!room.classList.contains('on')){ navOpenLayer(); room.scrollTop=0; } room.style.zIndex=String(++_roomZSeq); room.classList.add('on'); } }
function _roomCountUp(el,target,dur){
  target=parseInt(target)||0;
  if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=target;return;}
  const t0=performance.now();
  const step=now=>{
    const p=Math.min(1,(now-t0)/dur), e=1-Math.pow(1-p,3); // easeOutCubic
    el.textContent=Math.round(target*e);
    if(p<1)requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function closeSessionRoom(){
  const room=document.getElementById('session-room');
  if(room)room.classList.remove('on');
  _syncRoomBodyClass();
}

// ── HABITACIÓN DE EJERCICIO: historial + progresión de carga/1RM + récord + técnica.
// Se entra tocando un ejercicio (en la habitación de sesión o en la vista del coach).
// Resuelve por id (sesiones nuevas) o por nombre (historial viejo) contra el catálogo.
function openExerciseRoom(clientId,exId,exName){
  const room=document.getElementById('exercise-room'),body=document.getElementById('exroom-body');
  if(!room||!body)return;
  exId=(exId&&exId!=='null'&&exId!=='')?exId:null;
  const cat=DB.exercises||[];
  let def=exId?cat.find(e=>e.id===exId):null;
  if(!def&&exName)def=cat.find(e=>e.name&&e.name.toLowerCase().trim()===String(exName).toLowerCase().trim());
  const name=(def&&def.name)||exName||'Ejercicio';
  const muscle=(def&&def.muscle)||'otro';
  const type=(def&&def.type)||'';
  const muscleLabel=(def&&def.muscleLabel)||(typeof MUSCLE_GROUP_LABEL!=='undefined'&&MUSCLE_GROUP_LABEL[muscle])||muscle;
  const col=(typeof MC!=='undefined'&&MC[muscle])||'#0A7C5B';
  const sessions=(DB.history&&DB.history[clientId])||[];
  // Por IDENTIDAD, no por nombre: si el ejercicio se renombró, su historial es UNO solo
  //  (v558). El nombre sale del CATÁLOGO y puede no ser aquel con el que se registró.
  const _idt=(typeof exerciseIdentity==="function")?exerciseIdentity(sessions):null;
  const _key=_idt?_idt.keyOf({id:exId,name:exName||name}):null;
  const prog=computeExerciseProgress(sessions).find(e=>_key?e.key===_key:e.name===name);
  const pts=(prog&&prog.points)||[];
  const unit=(prog&&prog.unit)||'kg';
  const prs=(DB.prs&&DB.prs[clientId])||{};
  const pr=prs[exId]||prs[name]||null;
  const recordVal=pr?(pr.val!=null?pr.val:pr.kg):(pts.length?Math.max(...pts.map(p=>p.maxKg)):null);
  const _bar=unit==='kg'?(_barForRecord(clientId,exId,exName||name,pr&&pr.date)||0):0;   // v694: la barra confirmada ese día
  const e1=(unit==='kg'&&pr&&pr.reps>1)?estimate1RM((parseFloat(pr.val!=null?pr.val:pr.kg)||0)+_bar,pr.reps):null;
  const did=sessions.filter(s=>(s.exercises||[]).some(x=>_key?(_idt.keyOf(x)===_key):((exId&&x.id===exId)||x.name===name)));
  const veces=did.length;
  const lastDate=did.reduce((m,s)=>(!m||new Date(s.date)>new Date(m))?s.date:m,null);
  const lastStr=lastDate?new Date(lastDate).toLocaleDateString('es-ES',{day:'numeric',month:'short'}):'—';
  const first=pts.length?pts[0].maxKg:null,last=pts.length?pts[pts.length-1].maxKg:null;
  const trend=(first!=null&&last!=null)?last-first:0;
  const trendStr=!pts.length?'':trend>0?`↑ +${fmtMetric(trend,unit)}`:trend<0?`↓ ${fmtMetric(trend,unit)}`:'↔ estable';
  const trendCol=trend>0?'var(--gt)':trend<0?'var(--ort)':'var(--t3)';
  const stat=(ic,l,v,c)=>`<div class="sroom-stat" style="--sc:${c}"><div class="sroom-stat-ic">${_sroomIc(ic)}</div><div class="sroom-stat-v">${esc(v)}</div><div class="sroom-stat-l">${esc(l)}</div></div>`;
  const statsHTML=[
    stat('🏆','Récord',recordVal!=null?fmtMetric(recordVal,unit):'—','#e0a72e'),
    stat('🔁','Veces',String(veces),'#9b6dd6'),
    stat('📅','Última vez',lastStr,'#3a86c8'),
  ].join('');
  const chartHTML=pts.length>=2
    ? `<div class="sroom-sec">Progresión de carga</div><div id="exroom-chart" style="width:100%;min-height:78px;background:var(--w);border:1px solid var(--br);border-radius:14px;padding:10px 6px;box-shadow:0 4px 12px rgba(0,0,0,.1)"></div>
       <div style="display:flex;justify-content:space-between;margin:9px 2px 16px;font-size:11.5px;color:var(--t2)"><span>Inicio <b>${fmtMetric(first,unit)}</b></span><span style="color:${trendCol};font-weight:700">${trendStr}</span><span>Actual <b style="color:${col}">${fmtMetric(last,unit)}</b></span></div>`
    : pts.length===1
    ? `<div class="exroom-note">Lo registraste una vez (<b>${fmtMetric(pts[0].maxKg,unit)}</b>). Con más sesiones verás aquí tu curva de progreso 📈</div>`
    : `<div class="exroom-note">Aún no hay cargas registradas. Cuando lo entrenes en <b>"Hoy"</b>, aquí verás cómo progresas.</div>`;
  const recent=did.slice(0,6).map(s=>{
    const ex=(s.exercises||[]).find(x=>(exId&&x.id===exId)||x.name===name)||{};
    const done=(ex.sets||[]).filter(st=>st.done);
    let best='—';
    if(done.length){const bw=done.reduce((m,st)=>Math.max(m,parseFloat(st.kg)||0),0);const br=done.find(st=>(parseFloat(st.kg)||0)===bw);best=bw>0?`${bw} kg × ${br?esc(String(br.reps)):''}`:`${done.length} serie${done.length!==1?'s':''}`;}
    return `<div class="exroom-hrow"><span>${new Date(s.date).toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'})}</span><span class="exroom-hrow-v">${best}</span></div>`;
  }).join('');
  const recentHTML=did.length?`<div class="sroom-sec">Últimas veces</div>${recent}`:'';
  const tech=def?`<div class="sroom-sec">Cómo hacerlo</div>${(def.descSimple||def.desc)?`<div class="exroom-tech">${esc(def.descSimple||def.desc)}</div>`:''}${def.id?`<button class="exroom-tech-btn" onclick="openExDetail('${escJs(def.id)}')">▶ Ver técnica y video</button>`:''}`:'';
  body.innerHTML=`
    <div class="sroom-hero exroom-hero">
      <div class="exroom-hero-ic" style="background:${col}22;border:1px solid ${col}55">${muscleIcon(muscle,38)}</div>
      <div class="sroom-hero-txt">
        <div class="sroom-title" style="margin-top:0">${esc(name)}</div>
        <div class="exroom-tags"><span>${esc(muscleLabel)}</span>${type?`<span>${esc(type)}</span>`:''}</div>
        ${e1?`<div class="sroom-hero-feel">≈ ${Math.round(e1)} kg · 1RM estimado${_bar>0?' con la barra':''}</div>`:''}
      </div>
    </div>
    <div class="sroom-stats">${statsHTML}</div>
    ${chartHTML}
    ${recentHTML}
    ${tech}
    <div style="height:30px"></div>`;
  body.scrollTop=0;
  _roomFront(room);
  _syncRoomBodyClass();
  if(pts.length>=2)requestAnimationFrame(()=>{const ch=document.getElementById('exroom-chart');if(ch)drawExProgChart(ch,pts,col,unit);});
}
function closeExerciseRoom(){
  const room=document.getElementById('exercise-room');
  if(room)room.classList.remove('on');
  _syncRoomBodyClass();
}

// ── HABITACIÓN DEL MES: reporte mensual (se entra tocando el nombre del mes en el
// calendario de Progreso). Reúne lo que ya existe: adherenceMonth, longestStreak,
// muscleVolume + pushPullBalance, y agrega volumen/kcal/duración del mes calendario.
function openMonthRoom(clientId,year,month){
  const room=document.getElementById('month-room'),body=document.getElementById('mroom-body');
  if(!room||!body)return;
  const all=(DB.history&&DB.history[clientId])||[];
  const ms=all.filter(s=>{const d=new Date(s.date);return d.getFullYear()===year&&d.getMonth()===month;});
  const ref=new Date(year,month,15);
  const monthName=ref.toLocaleDateString('es-ES',{month:'long',year:'numeric'});
  const adh=adherenceMonth(all,ref);
  const now=new Date();
  const isCurrent=(now.getFullYear()===year&&now.getMonth()===month);
  const denom=isCurrent?now.getDate():new Date(year,month+1,0).getDate();
  const adhPct=denom?Math.round(adh.trainedDays/denom*100):0;
  let vol=0,kcal=0,dur=0,reps=0;
  ms.forEach(s=>{vol+=s.totalVol||0;kcal+=s.kcal||0;dur+=s.durationSec||0;(s.exercises||[]).forEach(ex=>(ex.sets||[]).forEach(st=>{if(st&&st.done)reps+=parseInt(st.reps)||0;}));});
  const streakRec=longestStreak(ms);
  const exVol={};
  ms.forEach(s=>(s.exercises||[]).forEach(ex=>{const v=(ex.sets||[]).filter(st=>st.done).reduce((t,st)=>t+(parseFloat(st.kg)||0)*(parseFloat(st.reps)||0),0);if(v>0){const k=ex.name||'?';if(!exVol[k])exVol[k]={name:k,muscle:ex.muscle,id:ex.id,vol:0};exVol[k].vol+=v;}}));
  const topEx=Object.values(exVol).sort((a,b)=>b.vol-a.vol).slice(0,5);
  const mv=muscleVolume(ms,99999,ref), bal=pushPullBalance(mv.byCat);
  const cap=monthName.charAt(0).toUpperCase()+monthName.slice(1);

  if(!ms.length){
    body.innerHTML=`<div class="sroom-hero exroom-hero"><div class="exroom-hero-ic" style="background:#3a86c822;border:1px solid #3a86c855;color:#3a86c8">${typeof aviIcon==='function'?aviIcon('calendar',26):'📅'}</div><div class="sroom-hero-txt"><div class="sroom-title" style="margin-top:0">${esc(cap)}</div><div class="exroom-tags"><span>Sin entrenos este mes</span></div></div></div>
      <div class="exroom-note">No registraste entrenamientos en ${esc(cap)}. Cada sesión que completes en <b>"Hoy"</b> sumará a tu resumen del mes 💪</div><div style="height:30px"></div>`;
    body.scrollTop=0; _roomFront(room); _syncRoomBodyClass(); return;
  }
  const stat=(ic,l,v,c)=>`<div class="sroom-stat" style="--sc:${c}"><div class="sroom-stat-ic">${_sroomIc(ic)}</div><div class="sroom-stat-v">${esc(v)}</div><div class="sroom-stat-l">${esc(l)}</div></div>`;
  const statsHTML=[
    stat('🏋️','Entrenos',String(ms.length),'#10b981'),
    stat('📊','Volumen',vol>=1000?(vol/1000).toFixed(1).replace('.0','')+' t':vol+' kg','#9b6dd6'),
    stat('🔥','Calorías',kcal?fmtMiles(kcal):'—','#e0772e'),
    stat('⏱','Tiempo',dur?fmtDuration(dur):'—','#3a86c8'),
    stat('📅','Días','+'+adh.trainedDays,'#0ea5b7'),
    stat('⚡','Racha máx',streakRec+(streakRec===1?' día':' días'),'#e0a72e'),
  ].join('');
  // mini calendario del mes
  const dows=['L','M','M','J','V','S','D'];
  // hoy/futuro se calculan contra la fecha REAL (no contra `ref`, que es mitad de mes y
  // solo sirve para fijar el mes en adherenceMonth) → así el mes en curso marca bien el día
  // de hoy y los meses pasados no grisan días como si fueran futuros.
  const todayStr=now.toDateString();
  let grid='';
  adh.weeks.forEach(w=>w.forEach(d=>{
    if(!d.inMonth){grid+='<div class="cal-cell empty"></div>';return;}
    const dd=new Date(year,month,d.day);
    let cls='cal-cell'; if(d.trained)cls+=' trained'+(d.count>=2?' t2':''); else if(dd>now)cls+=' future'; if(dd.toDateString()===todayStr)cls+=' today';
    grid+=`<div class="${cls}">${d.day}</div>`;
  }));
  const calHTML=`<div class="sroom-sec">Tu mes día a día</div><div class="mroom-cal"><div class="cal-dows">${dows.map(x=>`<span>${x}</span>`).join('')}</div><div class="cal-grid">${grid}</div><div class="cal-legend"><i></i> Días que entrenaste</div></div>`;
  // top ejercicios por volumen
  const maxV=topEx.length?topEx[0].vol:1;
  const topHTML=topEx.length?`<div class="sroom-sec">Tus ejercicios estrella</div>`+topEx.map((e,i)=>{
    const col=(typeof MC!=='undefined'&&MC[e.muscle])||'var(--g)'; const w=Math.max(8,Math.round(e.vol/maxV*100));
    return `<div class="mroom-top" onclick="openExerciseRoom('${escJs(String(clientId))}','${escJs(e.id||'')}','${escJs(e.name||'')}')"><div class="mroom-top-rk">${i+1}</div><div class="mroom-top-mid"><div class="mroom-top-nm">${esc(e.name)}</div><div class="mroom-top-track"><div class="mroom-top-fill" style="width:${w}%;background:${col}"></div></div></div><div class="mroom-top-v">${fmtMiles(Math.round(e.vol))}<small>kg</small></div></div>`;
  }).join(''):'';
  // balance empuje/tracción
  let balHTML='';
  if(bal.total){
    const vcol={equilibrado:'#10b981','mas-empuje':'#e0a72e','mas-traccion':'#e0a72e'}[bal.verdict]||'#8a8f98';
    balHTML=`<div class="sroom-sec">Equilibrio del mes</div>
      <div class="adv-bal" style="margin-bottom:8px"><div class="adv-bal-bar"><div class="adv-bal-seg push" style="width:${bal.pushPct}%">${bal.pushPct>=16?bal.pushPct+'%':''}</div><div class="adv-bal-seg pull" style="width:${bal.pullPct}%">${bal.pullPct>=16?bal.pullPct+'%':''}</div></div>
      <div class="adv-bal-legend"><span><i class="dot push"></i> Empuje · ${bal.push}</span><span><i class="dot pull"></i> Tracción · ${bal.pull}</span></div>
      <div class="adv-verdict" style="border-color:${vcol}55"><span>${bal.verdict==='equilibrado'?'✅':'⚖️'}</span><span>${esc(bal.msg)}</span></div></div>`;
  }
  const summary=`Entrenaste <b>${ms.length} ${ms.length===1?'vez':'veces'}</b> en ${esc(cap)} (${adh.trainedDays} ${adh.trainedDays===1?'día':'días'}, ${adhPct}% de adherencia). Moviste <b>${fmtMiles(vol)} kg</b> en total${kcal?` y quemaste unas <b>${fmtMiles(kcal)} kcal</b>`:''}. ${streakRec>=2?`Encadenaste hasta <b>${streakRec} días seguidos</b> 🔥`:'¡A sumar más días el próximo mes! 💪'}`;

  body.innerHTML=`
    <div class="sroom-hero exroom-hero">
      <div class="exroom-hero-ic" style="background:#10b98122;border:1px solid #10b98155;color:#10b981">${typeof aviIcon==='function'?aviIcon('calendar',26):'📅'}</div>
      <div class="sroom-hero-txt"><div class="sroom-title" style="margin-top:0">${esc(cap)}</div>
        <div class="exroom-tags"><span>${ms.length} ${ms.length===1?'entreno':'entrenos'}</span><span>${adhPct}% adherencia</span></div></div>
    </div>
    <div class="sroom-stats">${statsHTML}</div>
    <div class="sroom-summary">${summary}</div>
    ${calHTML}
    ${topHTML}
    ${balHTML}
    <div style="height:30px"></div>`;
  body.scrollTop=0; _roomFront(room); _syncRoomBodyClass();
}
function closeMonthRoom(){
  const room=document.getElementById('month-room');
  if(room)room.classList.remove('on');
  _syncRoomBodyClass();
}

// ── HABITACIÓN DE RÉCORD/PR: línea de tiempo de marcas de UN ejercicio (se entra
// tocando un récord en "Tus récords"). Reúne el PR guardado + computeExerciseProgress:
// recorre los puntos (oldest-first) y marca cada vez que el máximo SUPERÓ a todos los
// anteriores = un récord nuevo. Muestra hito a hito + curva + 1RM estimado.
function openRecordRoom(clientId,exName){
  const room=document.getElementById('record-room'),body=document.getElementById('rroom-body');
  if(!room||!body)return;
  const prs=(DB.prs&&DB.prs[clientId])||{};
  const pr=Object.values(prs).find(p=>p.name===exName)||{name:exName};
  const hist=(DB.history&&DB.history[clientId])||[];
  const prog=computeExerciseProgress(hist).find(e=>e.name===exName);
  const unit=(prog&&prog.unit)||pr.unit||'kg';
  const muscle=(prog&&prog.muscle)||pr.muscle;
  const col=(typeof MC!=='undefined'&&MC[muscle])||'var(--g)';
  // hitos: cada punto cuyo máximo superó a todos los previos
  const milestones=[]; let run=-Infinity;
  if(prog)prog.points.forEach(p=>{ if(p.maxKg>run){ milestones.push({date:p.date,dateStr:p.dateStr,val:p.maxKg,first:run===-Infinity}); run=p.maxKg; } });
  const cur=milestones.length?milestones[milestones.length-1]:null;
  const first=milestones.length?milestones[0]:null;
  const recVal=cur?cur.val:(pr.val!=null?pr.val:pr.kg);
  const isKg=unit==='kg';
  const _bar=isKg?(_barForRecord(clientId,pr.id,exName,pr.date||(cur&&cur.date))||0):0;   // v694: la barra confirmada ese día
  const e1=isKg&&pr.reps>1?estimate1RM((parseFloat(recVal)||0)+_bar,pr.reps):null;
  const beat=Math.max(0,milestones.length-1);
  const gain=(first&&cur)?(cur.val-first.val):0;
  const recDate=pr.date?new Date(pr.date):(cur?new Date(cur.date):null);

  const stat=(ic,l,v,c)=>`<div class="sroom-stat" style="--sc:${c}"><div class="sroom-stat-ic">${_sroomIc(ic)}</div><div class="sroom-stat-v">${esc(v)}</div><div class="sroom-stat-l">${esc(l)}</div></div>`;
  const stats=[
    stat('🏆','Récord',fmtMetric(recVal,unit),'#e0a72e'),
    e1?stat('💪',_bar>0?'1RM con barra':'1RM est.','≈ '+Math.round(e1)+' kg','#9b6dd6'):null,
    beat>0?stat('📈','Lo superaste',beat+(beat===1?' vez':' veces'),'#10b981'):null,
    (gain>0&&isKg)?stat('⬆️','Desde el inicio','+'+Math.round(gain)+' kg','#0ea5b7'):null,
  ].filter(Boolean).join('');

  // línea de tiempo (más reciente arriba)
  const tl=milestones.slice().reverse().map((m,i)=>{
    const isCur=(i===0);
    const d=new Date(m.date).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
    const hito=m.first?'Primer registro':(isCur?'Récord actual':'Nueva marca');
    return `<div class="rr-mile${isCur?' cur':''}"><div class="rr-mile-dot">${isCur?'🏆':'•'}</div><div class="rr-mile-body"><div class="rr-mile-top"><span class="rr-mile-val">${fmtMetric(m.val,unit)}</span><span class="rr-mile-tag">${hito}</span></div><div class="rr-mile-date">${d}</div></div></div>`;
  }).join('');
  const tlHTML=milestones.length?`<div class="sroom-sec">Tu línea de marcas</div><div class="rr-timeline">${tl}</div>`:`<div class="exroom-note">Aún no hay marcas registradas para este ejercicio. Completa una sesión con peso para empezar tu historial 💪</div>`;

  const chartHTML=(prog&&prog.points.length>=2)?`<div class="sroom-sec">Cómo subió tu marca</div><div id="rroom-chart" style="width:100%;min-height:78px;background:var(--w);border:1px solid var(--br);border-radius:14px;padding:10px 6px;box-shadow:0 4px 12px rgba(0,0,0,.1)"></div>`:'';

  body.innerHTML=`
    <div class="sroom-hero exroom-hero hero-tint" style="background:linear-gradient(135deg,#e0a72e18,#e0a72e08),var(--w);border-color:#e0a72e44">
      <div class="exroom-hero-ic" style="background:#e0a72e22;border:1px solid #e0a72e66;color:#e0a72e">${(typeof aviIcon==='function'?aviIcon('trophy',26):'🏆')}</div>
      <div class="sroom-hero-txt">
        <div class="sroom-title" style="margin-top:0">${esc(exName)}</div>
        <div class="rr-hero-rec">${fmtMetric(recVal,unit)}${isKg&&pr.reps?` <small>× ${pr.reps}</small>`:''}</div>
        <div class="exroom-tags"><span>Récord personal</span>${recDate?`<span>${recDate.toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'})}</span>`:''}</div>
      </div>
    </div>
    <div class="sroom-stats">${stats}</div>
    ${tlHTML}
    ${chartHTML}
    <div style="height:30px"></div>`;
  body.scrollTop=0; _roomFront(room); _syncRoomBodyClass();
  if(prog&&prog.points.length>=2)requestAnimationFrame(()=>{const ch=document.getElementById('rroom-chart');if(ch)drawExProgChart(ch,prog.points,col,unit);});
}
function closeRecordRoom(){
  const room=document.getElementById('record-room');
  if(room)room.classList.remove('on');
  _syncRoomBodyClass();
}

// ── HABITACIÓN DE RUTINA: el plan + el historial de cumplimiento (se entra desde la
// tarjeta de cada rutina en "Rutinas"). Reúne client.routines (el plan) + las sesiones
// del historial que la realizaron (match por routineId, o por nombre en datos viejos).
function openRoutineRoom(clientId,routineId){
  const room=document.getElementById('routine-room'),body=document.getElementById('rtroom-body');
  if(!room||!body)return;
  const client=(DB.clients||[]).find(c=>c.id===clientId)||(typeof _curClient==='function'?_curClient():null);
  const rt=((client&&client.routines)||[]).find(r=>r.id===routineId);
  if(!rt){ if(typeof toast==='function')toast('No encontré esa rutina'); return; }
  const hist=(DB.history&&DB.history[clientId])||[];
  const done=hist.filter(s=>s.routineId===routineId||(rt.name&&s.routineName===rt.name)).slice().sort((a,b)=>new Date(b.date)-new Date(a.date));
  const exN=(rt.exercises||[]).length, totS=(rt.exercises||[]).reduce((s,e)=>s+(parseInt(e.sets)||0),0);
  const vols=done.map(s=>s.totalVol||0).filter(v=>v>0);
  const avgVol=vols.length?Math.round(vols.reduce((a,b)=>a+b,0)/vols.length):0;
  const bestVol=vols.length?Math.max(...vols):0;
  const last=done.length?new Date(done[0].date):null;
  const daysAgo=last?Math.floor((Date.now()-last.getTime())/864e5):null;
  const lastStr=daysAgo===null?'—':daysAgo<=0?'Hoy':daysAgo===1?'Ayer':daysAgo<7?'Hace '+daysAgo+' d':last.toLocaleDateString('es-ES',{day:'numeric',month:'short'});
  const IND='#6366f1';
  const fv=v=>v>=1000?fmtMiles(v/1000)+' t':fmtMiles(v)+' kg';

  const stat=(ic,l,v,c)=>`<div class="sroom-stat" style="--sc:${c}"><div class="sroom-stat-ic">${_sroomIc(ic)}</div><div class="sroom-stat-v">${esc(v)}</div><div class="sroom-stat-l">${esc(l)}</div></div>`;
  const stats=[
    stat('🔁','Veces',String(done.length),IND),
    stat('📅','Última vez',lastStr,'#3a86c8'),
    avgVol?stat('📊','Volumen típico',fv(avgVol),'#10b981'):null,
    bestVol?stat('🏆','Tu mejor día',fv(bestVol),'#e0a72e'):null,
  ].filter(Boolean).join('');

  // historial de veces — cada una abre la habitación de sesión, con ▲/▼ vs la anterior
  let sessHTML='';
  if(done.length){
    const rows=done.map((s,i)=>{
      const prev=done[i+1]; const v=s.totalVol||0;
      let delta=''; if(prev&&prev.totalVol>0&&v>0){ const d=v-prev.totalVol; const pc=Math.abs(d/prev.totalVol); if(pc>=0.02)delta=d>0?`<span class="rtr-up">▲ ${fv(Math.abs(d))}</span>`:`<span class="rtr-dn">▼ ${fv(Math.abs(d))}</span>`; }
      const dd=new Date(s.date).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
      return `<div class="rtr-sess" onclick="openSessionRoom('${escJs(String(clientId))}','${escJs(s.id||'')}')"><div class="rtr-sess-d">${dd}</div><div class="rtr-sess-r"><span class="rtr-sess-v">${v?fv(v):'—'}</span>${delta}<span class="rtr-chev">›</span></div></div>`;
    }).join('');
    sessHTML=`<div class="sroom-sec">Tus veces con esta rutina</div>${rows}`;
  } else {
    sessHTML=`<div class="exroom-note">Aún no has hecho esta rutina. Tócala en «Hoy» o usa <b>«Hacer esta rutina ahora»</b> y aquí verás tu progreso cada vez 💪</div>`;
  }

  const planHTML=(rt.exercises||[]).length?`<div class="sroom-sec">El plan</div>`+(rt.exercises||[]).map(e=>`<div class="exrow"><div class="exicon" style="background:${(MC[e.muscle]||'#ccc')}18;border:1px solid ${(MC[e.muscle]||'#ccc')}30">${exIcon(e)}</div><div style="flex:1;min-width:0"><div class="exname">${esc(e.name||'')}</div><div class="exmet">${esc(typeof exMuscleText==='function'?exMuscleText(e):(e.muscle||''))}</div></div><div class="exsets">${exSetsCellHTML(e)}</div></div>`).join(''):'';

  const chartHTML=vols.length>=2?`<div class="sroom-sec">Tu volumen, vez a vez</div><div id="rtroom-chart" style="width:100%;min-height:78px;background:var(--w);border:1px solid var(--br);border-radius:14px;padding:10px 6px;box-shadow:0 4px 12px rgba(0,0,0,.1)"></div>`:'';

  const isToday=rt.day===['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][new Date().getDay()];
  body.innerHTML=`
    <div class="sroom-hero exroom-hero hero-tint" style="background:linear-gradient(135deg,${IND}18,${IND}08),var(--w);border-color:${IND}44">
      <div class="exroom-hero-ic" style="background:${IND}22;border:1px solid ${IND}66;color:${IND}">${typeof aviIcon==='function'?aviIcon('clipboard',26):'📋'}</div>
      <div class="sroom-hero-txt">
        <div class="sroom-title" style="margin-top:0">${esc(rt.name)}</div>
        <div class="exroom-tags"><span>${esc(rt.day||'')}${isToday?' · hoy':''}</span><span>${exN} ejercicio${exN!==1?'s':''}</span><span>${totS} series</span></div>
      </div>
    </div>
    <div class="sroom-stats">${stats}</div>
    <button onclick="startRoutineNow('${escJs(String(rt.id))}')" style="width:100%;padding:12px;margin-bottom:6px;background:linear-gradient(135deg,var(--g),var(--g2));color:#fff;border:none;border-radius:var(--r);font-family:inherit;font-size:14px;font-weight:800;cursor:pointer">▶ Hacer esta rutina ahora</button>
    ${chartHTML}
    ${sessHTML}
    ${planHTML}
    <div style="height:30px"></div>`;
  body.scrollTop=0; _roomFront(room); _syncRoomBodyClass();
  if(vols.length>=2)requestAnimationFrame(()=>{const ch=document.getElementById('rtroom-chart');if(ch){const pts=done.slice().reverse().filter(s=>s.totalVol>0).map(s=>({date:s.date,dateStr:new Date(s.date).toLocaleDateString('es-ES',{day:'numeric',month:'short'}),maxKg:s.totalVol}));drawExProgChart(ch,pts,IND,'kg',fv);}});
}
function closeRoutineRoom(){
  const room=document.getElementById('routine-room');
  if(room)room.classList.remove('on');
  _syncRoomBodyClass();
}

// ── HABITACIÓN DE MÚSCULO: detalle de un grupo (se entra tocándolo en estadísticas).
// Reúne muscleVolume (series del grupo en la ventana _advWin) + submuscleVolume (subregiones)
// + los ejercicios del historial que lo trabajan (cada uno = puerta a su habitación) +
// la tendencia de series por sesión. Usa la misma ventana 7/30 que las estadísticas.
function openMuscleRoom(clientId,group){
  const room=document.getElementById('muscle-room'),body=document.getElementById('mscroom-body');
  if(!room||!body)return;
  const sessions=(DB.history&&DB.history[clientId])||[];
  const win=_advWin, winLbl=win===7?'7 días':'30 días';
  const vol=muscleVolume(sessions,win,new Date());
  const g=vol.groups.find(x=>x.group===group)||{group,label:group,cat:'otro',sets:0};
  const catColor={empuje:'#3ba776',traccion:'#3a86c8',piernas:'#9b6dd6',core:'#e0a72e',cardio:'#e07a5f',otro:'#8a8f98'};
  const col=catColor[g.cat]||catColor.otro;
  const catLabel={empuje:'Empuje',traccion:'Tracción',piernas:'Piernas',core:'Core',cardio:'Cardio',otro:'Otro'}[g.cat]||'';
  const pct=vol.totalSets?Math.round(g.sets/vol.totalSets*100):0;
  const subs=(group==='cardio'||group==='otro')?[]:submuscleVolume(sessions,group,win,new Date(),_exSubregions);
  // Ejercicios que lo trabajan (en la ventana): por IDENTIDAD → series done + volumen.
  // Agrupar por NOMBRE partía en dos un ejercicio renombrado (el nombre es una copia
  // editable; el id es la identidad). La identidad se aprende del historial COMPLETO,
  // no solo de la ventana, para que el puente nombre→id de las sesiones viejas —las de
  // antes de que existiera el id— tenga de dónde deducirse. Ver `exerciseIdentity`.
  const ident=(typeof exerciseIdentity==='function')?exerciseIdentity(sessions):{keyOf:ex=>ex.name||'?',nameOf:k=>k};
  const cutoff=Date.now()-win*864e5, exMap={};
  sessions.forEach(s=>{ const t=new Date(s.date).getTime(); if(isNaN(t)||t<cutoff)return; (s.exercises||[]).forEach(ex=>{ if(ex.muscle!==group)return; const done=(ex.sets||[]).filter(st=>st&&st.done); if(!done.length)return; const k=ident.keyOf(ex)||'?'; if(!exMap[k])exMap[k]={name:ident.nameOf(k)||ex.name||'?',id:(String(k).slice(0,2)==='n:'?(ex.id||''):k),muscle:ex.muscle,sets:0,vol:0}; exMap[k].sets+=done.length; exMap[k].vol+=done.reduce((a,st)=>a+(parseFloat(st.kg)||0)*(parseFloat(st.reps)||0),0); }); });
  const exList=Object.values(exMap).sort((a,b)=>b.sets-a.sets);
  // tendencia: series del músculo por sesión (todas, últimas 10 con datos)
  const trend=[];
  sessions.slice().reverse().forEach(s=>{ let n=0; (s.exercises||[]).forEach(ex=>{ if(ex.muscle===group)n+=(ex.sets||[]).filter(st=>st&&st.done).length; }); if(n>0)trend.push({date:s.date,dateStr:new Date(s.date).toLocaleDateString('es-ES',{day:'numeric',month:'short'}),maxKg:n}); });
  const trendPts=trend.slice(-10);

  const stat=(ic,l,v,c)=>`<div class="sroom-stat" style="--sc:${c}"><div class="sroom-stat-ic">${_sroomIc(ic)}</div><div class="sroom-stat-v">${esc(v)}</div><div class="sroom-stat-l">${esc(l)}</div></div>`;
  const stats=[
    stat('💪','Series',String(g.sets),col),
    stat('🏋️','Ejercicios',String(exList.length),'#10b981'),
    stat('🥧','Del total',pct+'%','#9b6dd6'),
  ].join('');

  let subHTML='';
  if(subs.length){
    const smMax=subs[0].sets||1;
    subHTML=`<div class="sroom-sec">Por dónde le pegas</div>`+subs.map(s=>{
      const sw=Math.max(8,Math.round(s.sets/smMax*100));
      return `<div class="msc-sub"><div class="msc-sub-lbl">${esc(s.label)}</div><div class="msc-sub-track"><div class="msc-sub-fill" style="width:${sw}%;background:${col}"></div></div><div class="msc-sub-val">${s.sets}</div></div>`;
    }).join('');
  }

  let exHTML='';
  if(exList.length){
    const mxs=exList[0].sets||1;
    exHTML=`<div class="sroom-sec">Ejercicios que lo trabajan</div>`+exList.map(e=>{
      const w=Math.max(8,Math.round(e.sets/mxs*100));
      return `<div class="msc-ex" onclick="openExerciseRoom('${escJs(String(clientId))}','${escJs(e.id||'')}','${escJs(e.name||'')}')"><div class="msc-ex-mid"><div class="msc-ex-nm">${esc(e.name)}</div><div class="msc-ex-track"><div class="msc-ex-fill" style="width:${w}%;background:${col}"></div></div></div><div class="msc-ex-v">${e.sets}<small>series</small></div><span class="rtr-chev">›</span></div>`;
    }).join('');
  } else {
    exHTML=`<div class="exroom-note">No registré ejercicios de este grupo en los últimos ${winLbl}.</div>`;
  }

  const chartHTML=trendPts.length>=2?`<div class="sroom-sec">Tus series, sesión a sesión</div><div id="mscroom-chart" style="width:100%;min-height:78px;background:var(--w);border:1px solid var(--br);border-radius:14px;padding:10px 6px;box-shadow:0 4px 12px rgba(0,0,0,.1)"></div>`:'';

  body.innerHTML=`
    <div class="sroom-hero exroom-hero hero-tint" style="background:linear-gradient(135deg,${col}18,${col}08),var(--w);border-color:${col}44">
      <div class="exroom-hero-ic" style="background:${col}1f;border:1px solid ${col}55">${typeof muscleIcon==='function'?muscleIcon(group,30):'💪'}</div>
      <div class="sroom-hero-txt">
        <div class="sroom-title" style="margin-top:0">${esc(g.label)}</div>
        <div class="exroom-tags"><span>${g.sets} series · ${winLbl}</span>${catLabel?`<span>${catLabel}</span>`:''}</div>
      </div>
    </div>
    <div class="sroom-stats">${stats}</div>
    ${subHTML}
    ${exHTML}
    ${chartHTML}
    <div style="height:30px"></div>`;
  body.scrollTop=0; _roomFront(room); _syncRoomBodyClass();
  if(trendPts.length>=2)requestAnimationFrame(()=>{const ch=document.getElementById('mscroom-chart');if(ch)drawExProgChart(ch,trendPts,col,'series');});
}
function closeMuscleRoom(){
  const room=document.getElementById('muscle-room');
  if(room)room.classList.remove('on');
  _syncRoomBodyClass();
}

// Ventana de días para estadísticas avanzadas (7 = semana, 30 = mes). Por cliente-sesión.
let _advWin=30;
function setAdvWin(d){_advWin=d;renderAdvStats(CUR.clientId);}
// Estadísticas avanzadas Premium: balance empuje/tracción + volumen por grupo muscular.
// Series EFECTIVAS (completadas) de las últimas _advWin días. Funciona sobre el historial
// que YA existe. Patrón premium: tarjetas etiquetadas + lenguaje claro (no datos sueltos).
function renderAdvStats(clientId){
  const con=document.getElementById('cn-advstats');if(!con)return;
  const c=DB.clients.find(x=>x.id===clientId);
  if(premiumLocked(c)){con.innerHTML=premiumLockHTML('Tu entrenamiento en números','Cuántas series le das a cada músculo y si tu empuje y tu tracción están equilibrados.');return;}
  const sessions=(DB.history&&DB.history[clientId])||[];
  const win=_advWin;
  const vol=muscleVolume(sessions,win,new Date());
  const bal=pushPullBalance(vol.byCat);
  const winLbl=win===7?'7 días':'30 días';
  const pills=`<div class="adv-win">
    <button class="adv-pill${win===7?' on':''}" onclick="setAdvWin(7)">7 días</button>
    <button class="adv-pill${win===30?' on':''}" onclick="setAdvWin(30)">30 días</button>
  </div>`;
  if(!vol.totalSets){
    con.innerHTML=`<div class="card adv-card">
      <div class="adv-head"><div class="streak-title">${typeof aviIcon==='function'?aviIcon('chart',14):'📊'} Tu entrenamiento en números</div>${pills}</div>
      <div class="empty" style="padding:26px 10px"><div class="eico" style="color:var(--t3)">${typeof aviIcon==='function'?aviIcon('chart',34):'📊'}</div><div class="etxt">Aún no hay series en los últimos ${winLbl}</div><div class="esub">Cuando completes entrenamientos en <b>"Hoy"</b>, aquí verás cuántas series le das a cada músculo y si tu cuerpo entrena equilibrado 💪</div></div>
    </div>`;
    return;
  }
  // Balance empuje/tracción — barra de dos segmentos + veredicto.
  const vcolor={equilibrado:'var(--g2,#2ecc71)','mas-empuje':'var(--yl,#f1c40f)','mas-traccion':'var(--yl,#f1c40f)','sin-datos':'var(--t3,#888)'}[bal.verdict];
  const vicon={equilibrado:'✅','mas-empuje':'⚖️','mas-traccion':'⚖️','sin-datos':'—'}[bal.verdict];
  let balHTML='';
  if(bal.total){
    balHTML=`<div class="adv-bal">
      <div class="adv-bal-bar">
        <div class="adv-bal-seg push" style="width:${bal.pushPct}%">${bal.pushPct>=16?bal.pushPct+'%':''}</div>
        <div class="adv-bal-seg pull" style="width:${bal.pullPct}%">${bal.pullPct>=16?bal.pullPct+'%':''}</div>
      </div>
      <div class="adv-bal-legend"><span><i class="dot push"></i> Empuje · ${bal.push} series</span><span><i class="dot pull"></i> Tracción · ${bal.pull} series</span></div>
      <div class="adv-verdict" style="border-color:${vcolor}55"><span>${vicon}</span><span>${esc(bal.msg)}</span></div>
    </div>`;
  }
  // Volumen por grupo muscular — barras horizontales (color por categoría).
  // Cada grupo con desglose es expandible: al tocarlo muestra sus subregiones
  // (Cuádriceps, Femoral, Aductores…) calculadas con MM_EX (vía _exSubregions).
  const catColor={empuje:'#3ba776',traccion:'#3a86c8',piernas:'#9b6dd6',core:'#e0a72e',cardio:'#e07a5f',otro:'#8a8f98'};
  const maxSets=vol.groups[0]?vol.groups[0].sets:1;
  // Cada grupo es una PUERTA a su Habitación de Músculo (detalle: subregiones + ejercicios
  // que lo trabajan + tendencia). El desglose de subregiones vive ahora dentro de la habitación.
  const bars=vol.groups.map(g=>{
    const w=Math.max(6,Math.round(g.sets/maxSets*100));
    const col=catColor[g.cat]||catColor.otro;
    return `<div class="adv-grp">
      <div class="adv-row adv-row-door" onclick="openMuscleRoom('${clientId}','${g.group}')">
        <div class="adv-row-lbl">${esc(g.label)} <span class="adv-chev">›</span></div>
        <div class="adv-row-track"><div class="adv-row-fill" style="width:${w}%;background:${col}"></div></div>
        <div class="adv-row-val">${g.sets}<span>series</span></div>
      </div>
    </div>`;
  }).join('');
  con.innerHTML=`<div class="card adv-card">
    <div class="adv-head"><div class="streak-title">${typeof aviIcon==='function'?aviIcon('chart',14):'📊'} Tu entrenamiento en números</div>${pills}</div>
    <div class="adv-sub">Series <b>completadas</b> en los últimos ${winLbl} · ${vol.totalSets} en total, ${vol.sessions} entreno${vol.sessions===1?'':'s'}.</div>
    ${balHTML}
    <div class="adv-sech">Cuánto le das a cada músculo <span style="font-weight:600;text-transform:none;letter-spacing:0;color:var(--t3)">· toca un grupo para entrar al detalle</span></div>
    <div class="adv-bars">${bars}</div>
    <div class="adv-foot">Contamos solo las <b>series que marcaste como hechas</b> (sin calentamiento). Más series = más estímulo para ese músculo.</div>
  </div>`;
}
// Expandir/colapsar el desglose de subgrupos de una fila de grupo muscular.
function cnToggleSub(rowEl){
  const grp=rowEl.parentElement;const sm=grp.querySelector('.adv-sm');if(!sm)return;
  const open=sm.style.display!=='none';
  sm.style.display=open?'none':'block';
  const chev=rowEl.querySelector('.adv-chev');if(chev)chev.style.transform=open?'':'rotate(180deg)';
}
// Resuelve las subregiones PRIMARIAS de un ejercicio del historial. La sesión guarda
// nombre+grupo (y, en sesiones nuevas, id). Estrategia, de más a menos confiable:
//   1) por id (sesiones nuevas) → exacto.
//   2) por nombre NORMALIZADO exacto (ignora mayúsculas, tildes, paréntesis, puntuación).
//   3) aproximado SEGURO: entre catálogo del MISMO grupo, candidatos cuyo nombre
//      normalizado es prefijo-superset del histórico (o viceversa); se usa SOLO si TODOS
//      coinciden en la misma subregión del grupo. Si no, cae a [] ("General"): preferimos
//      no atribuir antes que mostrar un submúsculo equivocado. Datos nuevos (con id)
//      resuelven al 100%; esto recupera el historial viejo cuyo nombre derivó del catálogo.
function _normExName(s){
  return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')
    .replace(/\([^)]*\)/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
}
let _subCache=null; // { exact:{norm:subs}, group:{muscle:[{norm,subs}]} }
function _buildSubCache(){
  _subCache={exact:{},group:{}};
  if(typeof MM_EX==='undefined')return;
  (DB.exercises||[]).forEach(e=>{
    if(!e||!e.name)return;
    const subs=(MM_EX[e.id]&&MM_EX[e.id].p)||[];
    const nm=_normExName(e.name);
    if(nm&&!_subCache.exact[nm])_subCache.exact[nm]={subs};
    (_subCache.group[e.muscle]=_subCache.group[e.muscle]||[]).push({norm:nm,subs});
  });
}
function _exSubregions(ex){
  // 1) por id directo
  const id=ex&&ex.id;
  if(id&&typeof MM_EX!=='undefined'&&MM_EX[id])return MM_EX[id].p||[];
  if(typeof MM_EX==='undefined')return [];
  if(!_subCache)_buildSubCache();
  const nm=_normExName(ex&&ex.name);
  if(!nm)return [];
  // 2) normalizado exacto
  if(_subCache.exact[nm])return _subCache.exact[nm].subs;
  // 3) aproximado seguro dentro del grupo del ejercicio
  const grp=ex&&ex.muscle;
  const pool=(grp&&_subCache.group[grp])||[];
  const cand=pool.filter(p=>p.norm&&(p.norm===nm||p.norm.startsWith(nm+' ')||nm.startsWith(p.norm+' ')));
  if(cand.length){
    const inGrpKey=c=>JSON.stringify([...new Set((c.subs||[]).filter(s=>SUBMUSCLE_GROUP[s]===grp))].sort());
    const k0=inGrpKey(cand[0]);
    if(k0!=='[]'&&cand.every(c=>inGrpKey(c)===k0))return cand[0].subs;
  }
  return [];
}

let _cnHistOpen={}; // clientId -> ver TODO el historial (por defecto colapsado a 2)
// ── PROGRESO EN PESTAÑAS (v709, lote 4 del estudio de organización) ─────────────────────────────────
// Decisión del PO (11-oct-2026): Resumen · Historial · Récords · Logros, con el control segmentado de la ficha
// del coach (v707). Reemplaza a la fila de anclas de v314 (Progreso medía ~3,7 pantallas). La pestaña la decide
// un atributo de la pantalla + CSS (`.pg-sec`): ningún renderizador pelea por un `style.display` (v505).
// 🔒 Cambiar de pestaña NO empuja historial (el atrás no recorre pestañas); la elegida se recuerda mientras la
//    app esté abierta, como en cualquier app con pestañas abajo.
const PROG_TABS=['resumen','historial','records','logros'];
function progTab(t,opts){
  t=PROG_TABS.indexOf(t)>=0?t:'resumen';
  const P=document.getElementById('cn-history'); if(!P) return;
  const antes=P.getAttribute('data-ptab');
  CUR.progTab=t; P.setAttribute('data-ptab',t);
  const bar=document.getElementById('pg-tabs');
  if(bar){
    bar.querySelectorAll('.dt-tab').forEach(b=>{ const on=b.getAttribute('data-t')===t; b.setAttribute('aria-selected',on?'true':'false'); b.tabIndex=on?0:-1; });
  }
  if(t==='historial'&&antes!==t&&CUR.clientId&&typeof renderVolChart==='function') renderVolChart((DB.history||{})[CUR.clientId]||[]);
  // Con la pantalla bajada, la pestaña nueva empieza arriba (la barra queda fija debajo de la cabecera).
  if(antes!==t&&!(opts&&opts.quieto)&&P.classList.contains('on')){
    const sc=P.closest('.cnbody'); if(sc&&sc.scrollTop>0) sc.scrollTop=0;
  }
}
// Teclado: ← → Inicio Fin (lo que Julián pidió para la ficha del coach, v707).
function progTabKey(e){
  const k=e&&e.key, i=PROG_TABS.indexOf(CUR.progTab||'resumen');
  const j=k==='ArrowRight'?Math.min(PROG_TABS.length-1,i+1):k==='ArrowLeft'?Math.max(0,i-1):k==='Home'?0:k==='End'?PROG_TABS.length-1:-1;
  if(j<0) return;
  e.preventDefault(); progTab(PROG_TABS[j]);
  const b=document.querySelector('#pg-tabs .dt-tab[data-t="'+PROG_TABS[j]+'"]'); if(b) b.focus();
}
// Con todo pintado: la pestaña que toca, y Logros dice qué esperar cuando todavía no hay nada (renderGamification
// lo deja vacío a propósito en un asesorado nuevo, y una pestaña en blanco se lee como un error).
function _progSync(){
  progTab(CUR.progTab||'resumen',{quieto:true});
  const g=document.getElementById('cn-gamif'), v=document.getElementById('pg-logros-vacio');
  if(v) v.hidden=!!(g&&g.innerHTML.trim());
}
function renderClientHistory(clientId){
  if(!DB.history)DB.history=ld('ax_hist',{});
  const sessions=DB.history[clientId]||[];
  const con=document.getElementById('cn-hist-list');if(!con)return;
  // Gamificación (Tu nivel + Tus logros) vive en este panel pero la pintaba solo
  // el Perfil → al entrar a Progreso llegaba tarde. La pintamos aquí, de una.
  const _gc=DB.clients.find(x=>x.id===clientId); if(_gc)renderGamification(_gc);
  renderClientStreak(clientId);
  renderAdvStats(clientId);
  renderVolChart(sessions);
  // v709 · «Mi progreso por ejercicio» vive en esta pantalla (pestaña Récords) y solo se pintaba al abrir el
  // Perfil o al terminar un entreno: quien entraba directo aquí la veía vacía o vieja.
  if(typeof renderClientExProgress==='function') renderClientExProgress(clientId);
  _progSync();
  if(!sessions.length){
    con.innerHTML='<div class="empty" style="padding:36px"><div class="eico" style="color:var(--g2)">'+(typeof aviIcon==='function'?aviIcon('chart',34):'📊')+'</div><div class="etxt">Aquí verás tu progreso</div><div class="esub">Cada entrenamiento que completes en <b>"Hoy"</b> queda guardado aquí. Con las semanas verás cómo avanzas 📈<br><br>Al principio está vacío — ¡es normal!</div><button class="btn bp bsm" style="margin-top:14px" onclick="cnTab(\'cn-today\',document.querySelectorAll(\'.cntab\')[0])">Ir a mi entrenamiento →</button></div>';
    return;
  }
  con.innerHTML='';
  // Plegable: por defecto solo los últimos 2 entrenos; el resto tras "Ver todos".
  const open=_cnHistOpen[clientId];
  const shown=open?sessions:sessions.slice(0,2);
  shown.forEach(s=>{
    const d=new Date(s.date);
    const dateStr=d.toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
    const timeStr=d.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
    const div=document.createElement('div');
    if(s.id)div.id='sescard-'+s.id;
    const pct=s.totalSets>0?Math.round((s.doneSets/s.totalSets)*100):0;
    const pcol=pct===100?'var(--gt)':'var(--ort)';
    div.className='sescard door'+(pct===100?' done':'');
    // La tarjeta es una "puerta": al tocarla entra a la habitación de esa sesión.
    div.innerHTML=`
      <div class="sescard-h" onclick="openSessionRoom('${clientId}','${s.id}')">
        <div class="sescard-top">
          <div><div class="sescard-name">${esc(s.routineName||"")}</div><div class="sescard-date">${dateStr} · ${timeStr}</div></div>
          <div class="sescard-sets"><b>${s.doneSets}/${s.totalSets}</b><small>series</small></div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <div class="pbar" style="flex:1;margin-top:0"><div class="pfill" style="width:${pct}%;background:${pcol}"></div></div>
          <span class="sescard-pct" style="color:${pcol}">${pct}%</span>
          ${s.totalVol>0?`<span class="sescard-vol">${fmtMiles(s.totalVol)} kg</span>`:''}
          <span class="sescard-arrow">›</span>
        </div>
      </div>`;
    con.appendChild(div);
  });
  if(sessions.length>2){
    const mb=document.createElement('button');
    mb.className='collapse-more';
    mb.textContent=open?'Ver menos ▴':`Ver todos (${sessions.length}) ▾`;
    mb.onclick=()=>{_cnHistOpen[clientId]=!open;renderClientHistory(clientId);};
    con.appendChild(mb);
  }
}

// COACH sees client history
let _histOpen={}; // clientId -> mostrar TODAS las sesiones (colapsado por defecto)
function renderCoachClientHistory(clientId){
  if(!DB.history)DB.history=ld('ax_hist',{});
  const sessions=DB.history[clientId]||[];
  const con=document.getElementById('d-history');if(!con)return;
  if(!sessions.length){con.innerHTML='<div style="color:var(--t3);font-size:13px;padding:12px 0;text-align:center">Sin sesiones registradas todavía</div>';return;}
  con.innerHTML='';
  const _open=_histOpen[clientId];
  const _shown=_open?sessions:sessions.slice(0,3);
  _shown.forEach(s=>{
    const d=new Date(s.date);
    const dateStr=d.toLocaleDateString('es-ES',{weekday:'short',day:'numeric',month:'short'});
    const pct=s.totalSets>0?Math.round((s.doneSets/s.totalSets)*100):0;
    const div=document.createElement('div');
    div.style.cssText='border-bottom:1px solid var(--br)';
    const feel=s.feeling?` <span title="${esc(feelingLabel(s.feeling))}">${feelingEmoji(s.feeling)}</span>`:'';
    const meta=[s.durationSec?fmtDuration(s.durationSec):'',s.kcal?`${fmtMiles(s.kcal)} kcal`:''].filter(Boolean).join(' · ');
    const hasDetail=(s.exercises||[]).length>0;
    div.innerHTML=`<div style="padding:9px 0${hasDetail?';cursor:pointer':''}"${hasDetail?` onclick="this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'block':'none'"`:''}><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px"><div><div style="font-size:13px;font-weight:600">${esc(s.routineName)}${feel}${hasDetail?' <span style="color:var(--t3);font-size:11px">▾</span>':''}</div><div style="font-size:11px;color:var(--t3)">${dateStr}${meta?' · '+meta:''}</div></div><div style="text-align:right"><span style="font-size:13px;font-weight:700;color:${pct===100?'var(--gt)':'var(--ort)'}">${pct}%</span>${s.totalVol>0?`<span style="font-size:11px;color:var(--t2);margin-left:8px">${fmtMiles(s.totalVol)} kg</span>`:''}</div></div><div class="pbar" style="margin-top:0"><div class="pfill" style="width:${pct}%;background:${pct===100?'var(--g)':'var(--or)'}"></div></div></div>${hasDetail?`<div style="display:none;background:var(--bg);border-radius:8px;padding:10px 12px;margin:0 0 9px">${_sessionExercisesHTML(s,clientId)}</div>`:''}`;
    con.appendChild(div);
  });
  if(sessions.length>3){
    const mb=document.createElement('button');
    mb.className='collapse-more';
    mb.textContent=_open?'Ver menos ▴':`Ver las ${sessions.length} sesiones ▾`;
    mb.onclick=()=>{_histOpen[clientId]=!_open;renderCoachClientHistory(clientId);};
    con.appendChild(mb);
  }
}
function markMsgsRead(){
  if(!CUR.clientId)return;
  localStorage.setItem(`msg_read_${CUR.clientId}`,new Date().toISOString());
  const badge=document.getElementById('msg-badge');
  if(badge){badge.removeAttribute('data-count');}
}
function updateMsgBadge(clientId){
  const badge=document.getElementById('msg-badge');if(!badge)return;
  const lastRead=localStorage.getItem(`msg_read_${clientId}`);
  const msgs=_clientMsgs(clientId);
  const unread=msgs.filter(m=>m.from==='coach'&&(!lastRead||new Date(m.date)>new Date(lastRead))).length;
  if(unread>0){badge.setAttribute('data-count',unread>9?'9+':String(unread));}
  else{badge.removeAttribute('data-count');}
}

// ══════════ v645 · ELIMINAR LA CONVERSACIÓN — SOLO PARA EL ASESORADO ══════════
// Su coach conserva la suya (decisión del PO). No se toca `DB.msgs` (append-only, se fusiona por
// unión): la marca `chatClearedAt` vive en SU perfil —que se fusiona a tres vías (v623), así que
// el panel del coach no se la pisa— y todo lector del chat de este lado pasa por `_clientMsgs`.
function _clientMsgs(clientId){
  const ms=(DB.msgs&&DB.msgs[clientId])||[];
  const c=(DB.clients||[]).find(x=>x.id===clientId);
  return (typeof msgsVisible==='function')?msgsVisible(ms,c&&c.chatClearedAt):ms;
}
// Dos toques sobre el propio botón y se desarma solo (regla v568: sin `confirm()`).
function _clientChatDelDisarm(btn){
  if(!btn||btn.dataset.armed!=='1')return;
  btn.dataset.armed=''; btn.classList.remove('armed'); btn.textContent='Eliminar chat';
}
function clientChatAskDelete(btn){
  const clientId=CUR.clientId; if(!clientId||!btn)return;
  const c=(DB.clients||[]).find(x=>x.id===clientId); if(!c)return;
  const vis=_clientMsgs(clientId); if(!vis.length)return;
  if(btn.dataset.armed!=='1'){
    btn.dataset.armed='1'; btn.classList.add('armed'); btn.textContent='¿Seguro? Toca otra vez';
    toast('Se borra solo para ti. Tu coach conserva su copia');
    setTimeout(()=>_clientChatDelDisarm(btn),6000);
    return;
  }
  const v=chatClearLater(c.chatClearedAt,chatClearMark(vis)); if(v)c.chatClearedAt=v;
  svNow('ax_c',DB.clients);
  markMsgsRead();
  renderClientMsgs(clientId);
  toast('Listo, la conversación ya no aparece para ti');
}
function renderClientMsgs(clientId){
  const msgs=_clientMsgs(clientId);const con=document.getElementById('cn-msg-thread');con.innerHTML='';
  const del=document.getElementById('cn-msg-del');
  const composer=document.getElementById('cn-msg-composer');
  const quick=document.getElementById('cn-msg-quick'); // v316: respuestas rápidas
  // El chat es SOLO-COACH (Premium + Coach). ESCRIBIR sigue siendo lo premium; LEER lo que ya
  // se habló, no. `chatViewMode` (avi-core, puro) decide cuál de los 3 estados toca — ver ahí
  // por qué el candado ya no se come el historial (v584, caso Salomón: 40 mensajes ocultos).
  const _vista=chatViewMode(DB.clients.find(x=>x.id===clientId),msgs);
  if(del){ _clientChatDelDisarm(del); del.style.display=(msgs.length&&_vista!=='lock')?'':'none'; }
  if(_vista!=='open'){
    if(composer)composer.style.display='none';
    if(quick)quick.style.display='none';
    if(_vista==='lock'){
      con.innerHTML=premiumLockHTML('Chat con tu coach','Habla directo con un entrenador que te guía, ajusta tu plan y te responde.');
      return;
    }
    // 'archive': su conversación sigue siendo suya. Se pinta completa y el candado baja al
    // sitio donde estaría la caja de escribir, que es lo único que de verdad se perdió.
    _paintMsgThread(con,msgs,(DB.clients.find(x=>x.id===clientId)||{}).coachReadAt);
    const pie=document.createElement('div');
    pie.style.cssText='margin-top:12px';
    pie.innerHTML=premiumLockHTML('Aquí quedó tu conversación','Puedes releerla cuando quieras. Para volver a escribirle a tu coach necesitas plan con coach.');
    con.appendChild(pie);
    con.scrollTop=con.scrollHeight;
    return;
  }
  if(composer)composer.style.display='';
  if(quick)quick.style.display='flex';
  // Sin mensajes NO es un caso raro: 11 de los 23 del gimnasio no han cruzado uno nunca (medido
  // 2026-07-28). Es la primera impresión de la pestaña, así que dice para qué sirve y qué hacer,
  // y las respuestas rápidas de abajo ya le dan el primer toque sin escribir nada.
  if(!msgs.length){
    const nom=(DB.clients.find(x=>x.id===clientId)?.name||'').split(' ')[0];
    con.innerHTML='<div class="mempty"><div class="eico">'+(typeof aviIcon==='function'?aviIcon('chat',34):'💬')+'</div>'
      +'<div class="etxt">Aquí hablas con tu coach</div>'
      +'<div class="esub">Cuéntale cómo te fue, pregúntale una duda o avísale si algo te dolió'+(nom?', '+esc(nom):'')+'. Te responde por acá mismo.</div></div>';
    return;
  }
  _paintMsgThread(con,msgs,(DB.clients.find(x=>x.id===clientId)||{}).coachReadAt);
  con.scrollTop=con.scrollHeight;
}
// Pinta el hilo tal cual lo ve el ASESORADO. Una sola función para los dos estados que lo
// muestran (chat abierto y archivo en solo lectura): dos copias serían dos verdades sobre la
// misma conversación, y la del archivo envejecería sin que nadie la mire.
function _paintMsgThread(con,msgs,coachReadAt){
  // v648 · «Visto» bajo el último mensaje suyo que su coach ya leyó.
  const _visto=(typeof chatSeenIndex==='function')?chatSeenIndex(msgs,coachReadAt):-1;
  (msgs||[]).forEach((m,_i)=>{
    // Vista del CLIENTE: lo MÍO (from==='client') va a la derecha/verde (cs); el coach a la izquierda (cl).
    const mine=m.from!=='coach';
    const b=document.createElement('div');b.className=`mb ${mine?'cs':'cl'}`;
    if(m.media&&typeof chatMediaNode==='function'){ b.classList.add('mb-media'); b.appendChild(chatMediaNode(m,CUR.clientId)); }
    else b.textContent=m.text||'';
    con.appendChild(b);
    if(m.ctx&&typeof chatCtxNode==='function')con.appendChild(chatCtxNode(m.ctx,mine,true));
    // v706 · el aviso del plan de alimentación lleva su botón debajo (solo en lo que manda el coach).
    if(m.act==='nutplan'&&!mine&&typeof chatNutActNode==='function')con.appendChild(chatNutActNode());
    const t=document.createElement('div');t.className=`mt${mine?' r':''}`;t.textContent=`${mine?'Tú':'Coach'} · ${fmtD(m.date)} ${fmtT(m.date)}${_i===_visto?' · Visto':''}`;con.appendChild(t);
  });
}
// Ruta ÚNICA de envío del asesorado — la usan el textarea y las respuestas rápidas (v316).
// v646 · `ctx` (opcional) = el entreno de hoy que acompaña a una respuesta rápida (chatMsgContext).
function _clientSend(text,ctx){
  const clientId=CUR.clientId;if(!text||!clientId)return;
  if(!DB.msgs[clientId])DB.msgs[clientId]=[];
  const _m={from:'client',text,date:new Date().toISOString()};
  if(ctx)_m.ctx=ctx;
  DB.msgs[clientId].push(_m);
  svNow('ax_m',DB.msgs);
  const clientName=DB.clients.find(c=>c.id===clientId)?.name||'Asesorado';
  // Push al coach para notificación en tiempo real (con la rutina, si viaja contexto)
  const _cuerpo=(text.length>80?text.slice(0,77)+'…':text)+(ctx?' · '+ctx.rutina:'');
  pushToClient('_coach','💬 '+clientName+' te escribió',_cuerpo,{type:'message',chatId:clientId,tag:'avi-chat-coach'});
  renderClientMsgs(clientId);toast('💬 Mensaje enviado a tu coach');
}
// v649 · foto o video a su coach. Va a SU carpeta del bucket privado; si la subida falla no se
//    crea el mensaje (un mensaje que apunta a un archivo que no existe es peor que ninguno).
let _mediaSubiendo=false;
function clientSendMedia(){
  const clientId=CUR.clientId; if(!clientId||_mediaSubiendo)return;
  if(typeof chatPickMedia!=='function')return;
  chatPickMedia(async prep=>{
    const id=(typeof uid==='function'?uid():String(Date.now()));
    const path=chatMediaPath(clientId,id,prep.kind);
    if(!path){ toast('No se pudo preparar el envío'); return; }
    _mediaSubiendo=true; toast(prep.kind==='vid'?'Subiendo video…':'Subiendo foto…');
    try{ await _chatMediaUpload(path,prep.blob,prep.type); }
    catch(e){ _mediaSubiendo=false; toast('No se pudo enviar. Revisa tu conexión e inténtalo de nuevo'); return; }
    _mediaSubiendo=false;
    if(!DB.msgs[clientId])DB.msgs[clientId]=[];
    const texto=prep.kind==='vid'?'🎥 Video':'📷 Foto';
    DB.msgs[clientId].push({from:'client',text:texto,date:new Date().toISOString(),media:{path,kind:prep.kind}});
    svNow('ax_m',DB.msgs);
    const clientName=DB.clients.find(c=>c.id===clientId)?.name||'Asesorado';
    pushToClient('_coach','💬 '+clientName+' te escribió',prep.kind==='vid'?'Te mandó un video':'Te mandó una foto',{type:'message',chatId:clientId,tag:'avi-chat-coach'});
    renderClientMsgs(clientId); toast(prep.kind==='vid'?'Video enviado a tu coach':'Foto enviada a tu coach');
  });
}
function sendClientMsg(){
  // Guard ANTES de limpiar (aviso Julián v316): sin sesión el texto no se borra en silencio.
  const ta=document.getElementById('cn-msg-in');const text=ta.value.trim();if(!text||!CUR.clientId)return;
  ta.value='';ta.style.height='auto';
  _clientSend(text);
}
// v316 (estudio, mejora 6): chip de respuesta rápida — un toque, mensaje enviado.
// v646 · la respuesta rápida viaja con el entreno de HOY, si lo hay — así «Algo me dolió» ya dice en qué.
function clientQuickMsg(t){
  if(navigator.vibrate)navigator.vibrate(15);
  const ctx=(typeof chatMsgContext==='function')?chatMsgContext((DB.history||{})[CUR.clientId],new Date()):null;
  _clientSend((t||'').trim(),ctx);
}

// (restInt/_restVis/_restPaused — estado del rest-banner clasico — RETIRADOS en F5b)

// ── Audio iOS-safe ──────────────────────────────────────────────
// iOS solo reproduce sonido si el AudioContext se "desbloquea" DENTRO de un
// gesto del usuario. Antes creábamos un contexto NUEVO en cada beep → nacía
// suspendido y el iPhone quedaba MUDO (el beep lo dispara el temporizador, no
// un toque). Ahora: UN contexto compartido, desbloqueado en el primer toque y
// reutilizado; cada beep lo reanuda por si iOS lo suspendió al ir a segundo plano.
let _actx=null, _audioUnlocked=false;
function getAudioCtx(){
  if(!_actx){
    try{ _actx=new(window.AudioContext||window.webkitAudioContext)(); }catch(e){ return null; }
    // El compresor de los tonos nace YA (v703): recién creado se come el primer sonido (medido:
    // 0,07 de 0,30) y tarda una décima en asentarse.
    try{ if(typeof _sndOut==='function') _sndOut(_actx,false); }catch(e){}
  }
  return _actx;
}
function _unlockAudio(){
  const ctx=getAudioCtx(); if(!ctx) return;
  if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  if(!_audioUnlocked){
    // Buffer silencioso = desbloqueo definitivo en iOS (debe correr en un gesto).
    try{ const b=ctx.createBuffer(1,1,22050),s=ctx.createBufferSource(); s.buffer=b; s.connect(ctx.destination); s.start(0); }catch(e){}
    _audioUnlocked=true;
  }
}
['pointerdown','touchend','click'].forEach(ev=>window.addEventListener(ev,_unlockAudio,{passive:true,capture:true}));

// ── Sonido del entreno (v703) ───────────────────────────────────────────────────────────────────
// Cada aviso pasa por el ajuste de ESTE teléfono (`ax_sound`, fuera de SB_KEYS): sonido y vibración,
// solo vibración o silencio, y el tono elegido entre los 11 de `SOUND_TONES` (avi-core). Las notas
// las decide avi-core; aquí solo se tocan. «Clásico» sale nota por nota igual que hasta v702.
function soundPref(){
  let raw=null; try{ raw=JSON.parse(localStorage.getItem('ax_sound')||'null'); }catch(e){}
  return (typeof soundPrefNormalize==='function')?soundPrefNormalize(raw):{mode:'sonido',tone:'clasico'};
}
function setSoundPref(p){
  const v=(typeof soundPrefNormalize==='function')?soundPrefNormalize(p):p;
  try{ localStorage.setItem('ax_sound',JSON.stringify(v)); }catch(e){}
  if(typeof renderSoundSettings==='function') renderSoundSettings();
  _syncRestSoundBtn();
  return v;
}
let _sndComp=null, _sndCompAt=null;
function _sndOut(ctx,crudo){
  // Las campanas suman varias notas: el compresor evita que se rompan. «Clásico» va directo al
  // parlante, como siempre, para que suene idéntico.
  if(crudo) return ctx.destination;
  if(!_sndComp){ try{ _sndComp=ctx.createDynamicsCompressor(); _sndComp.threshold.value=-6; _sndComp.ratio.value=4; _sndComp.release.value=0.05; _sndComp.connect(ctx.destination); _sndCompAt=ctx.currentTime; }catch(e){ return ctx.destination; } }
  return _sndComp;
}
function _sndPlay(notes){
  const ctx=getAudioCtx(); if(!ctx||!notes||!notes.length) return 0;
  if(ctx.state==='suspended') ctx.resume().catch(()=>{});
  let t0=ctx.currentTime, n=0;
  // Si el compresor acaba de nacer, el primer sonido espera a que se asiente (0,1 s con la
  // recuperación de 0,05; medido): si no, sale casi cuatro veces más bajo. «Clásico» va directo.
  if(notes.some(o=>!o.crudo)){ _sndOut(ctx,false); if(_sndCompAt!=null) t0=Math.max(t0,_sndCompAt+0.12); }
  notes.forEach(o=>{
    try{
      const t=t0+(o.at||0), out=_sndOut(ctx,o.crudo);
      if(o.ruido){
        const len=Math.max(1,Math.floor(ctx.sampleRate*o.d)), b=ctx.createBuffer(1,len,ctx.sampleRate), x=b.getChannelData(0);
        for(let i=0;i<len;i++) x[i]=(Math.random()*2-1)*(1-i/len);
        const s=ctx.createBufferSource(), g=ctx.createGain(); s.buffer=b; g.gain.value=o.v; s.connect(g); g.connect(out); s.start(t); n++;
        return;
      }
      const osc=ctx.createOscillator(), g=ctx.createGain();
      osc.type=o.tipo||'sine'; osc.frequency.setValueAtTime(o.f,t);
      if(o.fFin) osc.frequency.exponentialRampToValueAtTime(o.fFin,t+(o.barrido||o.d));
      if(o.trino){ const lfo=ctx.createOscillator(), lg=ctx.createGain(); lfo.frequency.value=o.trino; lg.gain.value=o.prof||120; lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t+o.d+0.05); }
      const at=o.ataque||0.008, env=o.env||'exp';
      if(env==='lin'){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(o.v,t+at); g.gain.linearRampToValueAtTime(0,t+o.d); }
      else if(env==='hold'){ g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(o.v,t+at); g.gain.setValueAtTime(o.v,t+Math.max(at,o.d-0.02)); g.gain.linearRampToValueAtTime(0,t+o.d); }
      else { g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(o.v,t+at); g.gain.exponentialRampToValueAtTime(0.0001,t+o.d); }
      osc.connect(g); g.connect(out); osc.start(t); osc.stop(t+o.d+0.05); n++;
    }catch(e){}
  });
  return n;
}
// Toda vibración de AVISO pasa por aquí (los toques cortitos de 15-25 ms al pulsar no son avisos).
function alertVibrate(pattern){
  if(typeof soundShouldVibrate==='function'&&!soundShouldVibrate(soundPref())) return false;
  try{ if(navigator.vibrate){ navigator.vibrate(pattern); return true; } }catch(e){}
  return false;
}
function playRestEndBeep(){
  const p=soundPref();
  if(typeof soundShouldPlay!=='function'||soundShouldPlay(p)){
    try{ _sndPlay(typeof soundToneNotes==='function'?soundToneNotes(p.tone,'fin'):[]); }catch(e){}
  }
  alertVibrate([200,80,200,80,500]);
}
function playRestTick(){
  const p=soundPref();
  if(typeof soundShouldPlay!=='function'||soundShouldPlay(p)){
    try{ _sndPlay(typeof soundToneNotes==='function'?soundToneNotes(p.tone,'cuenta'):[]); }catch(e){}
  }
  alertVibrate(60);
}
// El botón de la pantalla del descanso: silenciar en el momento, sin ir al Perfil.
function gmRestToggleSound(){
  const p=setSoundPref(typeof soundToggleMute==='function'?soundToggleMute(soundPref()):{mode:'silencio',tone:'clasico'});
  const sinVib=typeof navigator.vibrate!=='function';
  if(typeof toast==='function') toast(p.mode==='silencio'?'🔕 Avisos en silencio · lo cambias en Perfil › Ajustes':(p.mode==='vibracion'?(sinVib?'📳 Solo vibración · este teléfono no vibra, así que quedan en silencio':'📳 Avisos con vibración'):'🔔 Avisos con sonido'));
}
function _syncRestSoundBtn(){
  const b=document.getElementById('gm-rest-snd'); if(!b) return;
  const mudo=soundPref().mode==='silencio';
  const ico=typeof aviIcon==='function'?aviIcon(mudo?'bell-off':'bell',16):(mudo?'🔕':'🔔');
  b.innerHTML=ico+'<span>'+(mudo?'En silencio':'Silenciar')+'</span>';
  // Botón que CAMBIA su texto: sin aria-pressed, o el lector anuncia el estado dos veces (QA Julián).
  // La etiqueta empieza por lo que se ve (WCAG 2.5.3).
  b.setAttribute('aria-label',mudo?'En silencio. Toca para volver a activar los avisos':'Silenciar los avisos');
}
// La tarjeta del Perfil. Tocar un tono lo ELIGE y lo hace sonar (aunque esté en silencio: lo pidió).
function renderSoundSettings(){
  const box=document.getElementById('cn-sound'); if(!box||typeof SOUND_MODES==='undefined') return;
  const p=soundPref();
  // Por capacidad y no por el nombre del teléfono: un iPad en modo escritorio dice ser un Mac.
  const sinVib=typeof navigator.vibrate!=='function';
  const modos=SOUND_MODES.map(m=>`<button type="button" class="snd-mode${p.mode===m.id?' on':''}" aria-pressed="${p.mode===m.id}" data-snd="m-${m.id}" onclick="soundSetMode('${m.id}')">${esc(m.nombre)}</button>`).join('');
  const tonos=SOUND_TONES.map(t=>`<button type="button" class="snd-tone${p.tone===t.id?' on':''}" aria-pressed="${p.tone===t.id}" data-snd="t-${t.id}" onclick="soundPickTone('${t.id}')"><b>${esc(t.nombre)}</b><span>${esc(t.tag)}</span></button>`).join('');
  box.innerHTML=`<div class="snd-modes" role="group" aria-label="Cómo te avisa la app">${modos}</div>
    ${sinVib&&p.mode==='vibracion'?'<div class="snd-pie">Este teléfono no deja que la app lo haga vibrar (pasa en iPhone): con «Solo vibración» los avisos quedan en silencio.</div>':''}
    <div class="snd-sub">Tono · toca uno para oírlo y elegirlo${p.mode!=='sonido'?' (solo suena si eliges «Sonido y vibración»)':''}</div>
    <div class="snd-tones">${tonos}</div>
    <div class="snd-pie">Se recuerda en este teléfono. El sonido de las notificaciones lo maneja tu celular: en Android, Ajustes → Aplicaciones → AVI → Notificaciones; en iPhone, Ajustes → Notificaciones → AVI.</div>`;
}
// Repintar la tarjeta deja el foco en el <body>: con lector de pantalla se pierde el sitio. Si el
// toque vino de la tarjeta, el foco vuelve al botón que se tocó.
function _sndRefocus(antes,clave){
  if(!antes||!antes.closest||!antes.closest('#cn-sound')) return;
  const b=document.querySelector('#cn-sound [data-snd="'+clave+'"]');
  if(b) try{ b.focus({preventScroll:true}); }catch(e){}
}
function soundSetMode(m){
  const antes=document.activeElement;
  setSoundPref(typeof soundWithMode==='function'?soundWithMode(soundPref(),m):{mode:m,tone:soundPref().tone});
  _sndRefocus(antes,'m-'+m);
}
function soundPickTone(id){
  const antes=document.activeElement;
  const p=soundPref(); setSoundPref({mode:p.mode,tone:id,prev:p.prev});
  _sndRefocus(antes,'t-'+id);
  try{ if(typeof _unlockAudio==='function') _unlockAudio(); _sndPlay(soundToneNotes(id,'fin')); }catch(e){}
}
function initSoundSettings(){ try{ renderSoundSettings(); _syncRestSoundBtn(); }catch(e){ console.warn('[sonido]',e); } }

// El conteo se basa en un timestamp ABSOLUTO (endAt), no en restar ticks. iOS suspende
// los setInterval cuando se bloquea la pantalla / la app pasa a segundo plano, así que un
// contador por ticks se congela y nunca avisa. Aquí el reloj es Date.now(): el tiempo
// transcurre igual aunque el timer no dispare, y al volver (visibilitychange) recalculamos
// al instante y, si ya venció, sonamos/avisamos en ese momento.
// NOTA iOS: con la pantalla bloqueada una PWA no puede reproducir sonido en segundo plano;
// el aviso suena en cuanto el usuario vuelve a la app. Sonido con pantalla bloqueada exige
// push nativo programado desde servidor (no implementado).
// (_stopRest/startClientRest/restPause/restAdd15/skipRest — el rest-banner clasico completo —
// se RETIRARON en F5b 2026-07-06; el guiado usa gm-rest-overlay + #gm-rest-mini.)

function exportData(){
  const data={
    version:'1.3.1',
    exportedAt:new Date().toISOString(),
    clients:DB.clients,
    exercises:DB.exercises,
    msgs:DB.msgs,
    history:DB.history||{},
    prs:DB.prs||{},
    bodyweight:DB.bodyweight||{},
    templates:DB.templates||[],
    nutrition:DB.nutrition||{},
    medidas:DB.medidas||{},
    photos:DB.photos||{}
  };
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  const date=new Date().toLocaleDateString('es-ES').replace(/\//g,'-');
  a.download=`avi-backup-${date}.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast('✅ Backup descargado correctamente');
}

function importData(input){
  const file=input.files[0];
  if(!file)return;
  const reader=new FileReader();
  reader.onload=(e)=>{
    try{
      const data=JSON.parse(e.target.result);
      if(!data.clients||!data.exercises){
        toast('⚠️ Archivo inválido. Usa un backup generado por AVI');
        return;
      }
      if(!confirm(`¿Restaurar backup del ${new Date(data.exportedAt).toLocaleDateString('es-ES')}?\n\nSe reemplazarán: ${data.clients.length} asesorados, ${data.exercises.length} ejercicios.\n\nEsta acción no se puede deshacer.`))return;

      DB.clients=data.clients||[];
      DB.exercises=data.exercises||[];
      DB.msgs=data.msgs||{};
      DB.history=data.history||{};
      DB.prs=data.prs||{};
      DB.bodyweight=data.bodyweight||{};
      DB.templates=data.templates||[];
      DB.nutrition=data.nutrition||{};
      DB.medidas=data.medidas||{};
      DB.photos=data.photos||{};
      sv('ax_c',DB.clients);
      sv('ax_e',DB.exercises);
      sv('ax_m',DB.msgs);
      sv('ax_hist',DB.history);
      sv('ax_pr',DB.prs);
      sv('ax_bw',DB.bodyweight);
      sv('ax_tpl',DB.templates);
      sv('ax_nut',DB.nutrition);
      sv('ax_med',DB.medidas);
      sv('ax_photos',DB.photos);

      renderAll();
      cm('m-backup');
      toast(`✅ Backup restaurado: ${DB.clients.length} asesorados, ${DB.exercises.length} ejercicios`);
    }catch(err){
      toast('⚠️ Error al leer el archivo. Verifica que sea un backup válido de AVI');
    }
  };
  reader.readAsText(file);
  // Reset input
  input.value='';
}

function openBackup(){
  // Calcular uso de localStorage
  try{
    let bytes=0;
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      bytes+=(k.length+(localStorage.getItem(k)||'').length)*2;
    }
    const kb=Math.round(bytes/1024);
    const el=document.getElementById('backup-size');
    if(el){
      const pct=Math.round(kb/5120*100);
      el.textContent=`${kb} KB / ~5 MB (${pct}%)`;
      el.style.color=kb>3500?'var(--rdt)':kb>2000?'var(--ort)':'var(--gt)';
    }
  }catch(e){}
  om('m-backup');
}
// v704 · Una ventana (.mdbg, z 1000) que se abre ENCIMA de una habitación (.sroom, z 1400 y subiendo con
// `_roomFront`) quedaba DETRÁS de ella: «Eliminar mi cuenta», desde Ajustes, no mostraba nada (QA Lucas y
// Julián). Se sube por encima de la habitación más alta que esté abierta; sin habitaciones manda su CSS
// (y una ventana con z propio más alto, como la del HIIT, lo conserva).
// Sube un elemento por encima de la habitación más alta abierta (sin habitaciones, deja su CSS). Es la regla
// de v704 para las ventanas `.mdbg`, y v708 la extendió a la ventana de venta (`#premium-upsell`), que no pasa
// por om(): abierta desde el candado de una fila del Perfil quedaba DEBAJO y el botón parecía muerto (QA).
function _alzarSobreSalas(m){
  if(!m) return;
  m.style.zIndex='';
  const base=parseInt(getComputedStyle(m).zIndex)||0;
  const salas=[...document.querySelectorAll('.sroom.on')].map(e=>parseInt(getComputedStyle(e).zIndex)||0);
  const tope=salas.length?Math.max(...salas):0;
  if(tope>=base) m.style.zIndex=String(tope+10);
}
function om(id){
  const m=document.getElementById(id);
  _alzarSobreSalas(m);
  m.classList.add('on');
}
function cm(id){document.getElementById(id).classList.remove('on')}
// Cierre por click en el FONDO (tap-fuera) — DELEGADO en document para cubrir TODOS los .mdbg,
// incluidos los declarados DESPUÉS de este <script> (m-qwcfg/m-notif/m-nut/m-med/m-delacct/
// m-payment/m-photos). El binding por-elemento anterior (`querySelectorAll('.mdbg').forEach`)
// corría en tiempo de PARSEO y no veía esos modales tardíos → el tap-fuera no los cerraba
// (bug cazado y reproducido 2026-07-13). La delegación es inmune al orden de declaración.
document.addEventListener('click',e=>{const t=e.target;if(t&&t.classList&&t.classList.contains('mdbg')&&t.classList.contains('on'))t.classList.remove('on');});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.mdbg.on').forEach(m=>m.classList.remove('on'))});

// ── Accesibilidad de modales (Grupo D) ──────────────────────────────────────────────
// Al ABRIR, el foco entra al diálogo (enfoca el contenedor .md, NO un input → no dispara el
// teclado en móvil); Tab queda ATRAPADO dentro; al CERRAR, el foco vuelve a quien lo abrió.
// Un MutationObserver por .mdbg detecta abrir/cerrar por la clase 'on' → cubre TODAS las vías
// de cierre (cm, tap-fuera, Escape, botón atrás/_aviCloseTopOverlay) sin tocar la navegación.
// Init tras el parseo completo: los modales tardíos aún no existen cuando corre este script.
function _initModalA11y(){
  const _mReturn=new WeakMap();
  const _focusables=m=>[...m.querySelectorAll('a[href],button:not([disabled]),input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(el=>el.offsetParent!==null||el===document.activeElement);
  document.querySelectorAll('.mdbg').forEach(m=>{
    new MutationObserver(()=>{
      const open=m.classList.contains('on');
      if(open&&!m._a11yOpen){
        m._a11yOpen=true; _mReturn.set(m,document.activeElement);
        requestAnimationFrame(()=>{
          if(!m.classList.contains('on'))return;
          if(m.contains(document.activeElement)&&document.activeElement!==document.body)return; // foco manual del modal ya ganó
          const md=m.querySelector('.md')||m;
          if(!md.hasAttribute('tabindex'))md.setAttribute('tabindex','-1');
          try{md.focus({preventScroll:true});}catch(e){}
        });
      }else if(!open&&m._a11yOpen){
        m._a11yOpen=false;
        const r=_mReturn.get(m); _mReturn.delete(m);
        if(r&&document.body.contains(r)&&typeof r.focus==='function'){try{r.focus({preventScroll:true});}catch(e){}}
      }
    }).observe(m,{attributes:true,attributeFilter:['class']});
  });
  // Tab atrapado dentro del modal de más arriba (último .mdbg.on en el DOM = el recién abierto)
  document.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const open=document.querySelectorAll('.mdbg.on'); if(!open.length)return;
    const m=open[open.length-1], f=_focusables(m);
    if(!f.length){e.preventDefault();return;}
    const first=f[0], last=f[f.length-1];
    if(!m.contains(document.activeElement)){e.preventDefault();first.focus();return;}
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  },true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',_initModalA11y);else _initModalA11y();

// INIT filter buttons
buildFilterBtns('exf',exFilter);
// restoreNotifications() se llama después del login del coach, una vez confirmados los permisos
