// F5 (v310): iconos de marca en el panel del coach — solo presentacion (innerHTML).
const _coIco=(n,sz,fb)=>typeof aviIcon==='function'?aviIcon(n,sz):fb;
// ══════════════════════ CLIENTS ══════════════════════
// v731 · El buscador y las pestañas por plan son UN solo filtro (`clientListVisible`, avi-core): con
// algo escrito se busca en TODAS las pestañas; sin nada, se ve la pestaña elegida.
function filterClients(q){ _cliApplyFilter(q); }

// ── Pestañas por plan (v731) — «Entrenan conmigo» · PRO · Libres · Todos ──────────────────────
// Decisión del PO (8-nov): abre siempre en «Entrenan conmigo» y se arma sola con el plan. La pestaña
// elegida vive solo mientras la app está abierta (al volver a entrar, otra vez «Entrenan conmigo»).
let _cliN=null, _cliDots=null;
function _cliActiveTab(){ return CUR.cliTab=(typeof clientListTabValid==='function')?clientListTabValid(CUR.cliTab):'coach'; }
function cliTab(t){
  CUR.cliTab=(typeof clientListTabValid==='function')?clientListTabValid(t):'coach';
  _cliPaintTabs(); _cliApplyFilter();
}
function cliTabKey(e){
  const k=e&&e.key, tabs=(typeof CLIENT_LIST_TABS!=='undefined')?CLIENT_LIST_TABS:['coach','pro','libre','todos'];
  const i=tabs.indexOf(_cliActiveTab());
  const j=k==='ArrowRight'?Math.min(tabs.length-1,i+1):k==='ArrowLeft'?Math.max(0,i-1):k==='Home'?0:k==='End'?tabs.length-1:-1;
  if(j<0)return;
  e.preventDefault(); cliTab(tabs[j]);
  const b=document.querySelector('#cli-tabs .dt-tab[data-t="'+tabs[j]+'"]'); if(b)b.focus();
}
// Cifras en cada pestaña y un punto en la que esconde a alguien que pide atención (pide coach, le
// escribió o reportó dolor): mirar «Entrenan conmigo» no puede tapar un lead que está en «Libres».
function _cliPaintTabs(n,dots){
  if(n)_cliN=n; if(dots)_cliDots=dots;
  const bar=document.getElementById('cli-tabs'); if(!bar)return;
  const t=_cliActiveTab();
  bar.querySelectorAll('.dt-tab').forEach(b=>{
    const k=b.getAttribute('data-t'), on=k===t;
    b.setAttribute('aria-selected',on?'true':'false'); b.tabIndex=on?0:-1;
    const s=b.querySelector('.cli-tab-n'); if(s&&_cliN)s.textContent=String(_cliN[k]||0);
    let dot=b.querySelector('.dt-dot'); const want=!!(_cliDots&&_cliDots[k]&&!on);
    if(want&&!dot){ dot=document.createElement('span'); dot.className='dt-dot'; dot.setAttribute('aria-hidden','true'); b.appendChild(dot); }
    else if(!want&&dot) dot.remove();
  });
}
const CLI_TAB_EMPTY={coach:'Todavía nadie tiene plan con coach.',pro:'Todavía nadie está en AVI PRO.',libre:'Nadie en el plan libre por ahora.',todos:'Todavía no hay asesorados.'};
function _cliApplyFilter(q){
  const list=document.getElementById('cli-list'); if(!list)return;
  const searchEl=document.getElementById('cli-search');
  const term=String(q!=null?q:(searchEl?searchEl.value:'')).trim();
  const tab=_cliActiveTab();
  let vis=0;
  list.querySelectorAll('.cli').forEach(el=>{
    const name=(el.querySelector('.cn')||{}).textContent||'';
    const meta=(el.querySelector('.cm')||{}).textContent||'';
    const on=(typeof clientListVisible==='function')?clientListVisible(el.getAttribute('data-tab'),tab,term,name+' '+meta):true;
    el.style.display=on?'':'none'; if(on)vis++;
  });
  let emp=document.getElementById('cli-tab-empty');
  const hay=list.querySelectorAll('.cli').length>0;
  if(hay&&!vis){
    if(!emp){ emp=document.createElement('div'); emp.id='cli-tab-empty'; emp.className='empty'; list.appendChild(emp); }
    emp.innerHTML=`<div class="etxt">${term?'Nadie coincide con «'+esc(term)+'».':esc(CLI_TAB_EMPTY[tab]||'')}</div>`;
    emp.style.display='';
  } else if(emp) emp.remove();
  const n=(DB.clients||[]).filter(clientIsBillable).length;
  const lbl=document.getElementById('cli-lbl');
  if(lbl)lbl.textContent=term?`${vis} resultado${vis!==1?'s':''} de ${n}`:`${n} asesorado${n!==1?'s':''} registrado${n!==1?'s':''}`;
}

function miniSparkline(clientId){
  // v614: solo las vivas — una lápida no tiene `kg` y partía la línea de la gráfica.
  const entries=bwLive(DB.bodyweight[clientId]||[]).slice().reverse();
  if(entries.length<2)return '';
  const vals=entries.map(e=>e.kg);
  const maxV=Math.max(...vals),minV=Math.min(...vals);
  const W=40,H=18,pad=1;
  const pts=entries.map((e,i)=>({x:pad+i*((W-pad*2)/(entries.length-1)),y:pad+(H-pad*2)*(1-(e.kg-minV)/(maxV-minV||1))}));
  const d=pts.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  // v668 · sin color por dirección: subir de peso no es un problema para quien busca ganar músculo.
  const col='var(--chart-g)';
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="display:block;margin:0 auto 2px"><path d="${d}" fill="none" style="stroke:${col}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function renderClients(){
  const list=document.getElementById('cli-list');
  // Preservar el filtro activo (C2 auditoría 2026-07-13): antes se limpiaba el buscador en CADA
  // render, así que el poll de 15s (o la llegada de un mensaje) borraba el término mientras el
  // coach filtraba. Ahora navegar limpia (gp→p-clients); render sólo reconstruye y re-aplica.
  const searchEl=document.getElementById('cli-search');
  const _term=searchEl?searchEl.value:'';
  // El coach aparece en la lista (marcado «Yo») pero NO cuenta como asesorado registrado:
  // esa cifra es de negocio y no puede subir porque él también entrene.
  const _nReales=DB.clients.filter(clientIsBillable).length;
  document.getElementById('cli-lbl').textContent=`${_nReales} asesorado${_nReales!==1?'s':''} registrado${_nReales!==1?'s':''}`;
  const _tabsBar=document.getElementById('cli-tabs'); if(_tabsBar)_tabsBar.style.display=DB.clients.length?'':'none';
  if(!DB.clients.length){list.innerHTML=`<div style="padding:20px 0"><div style="text-align:center;padding:8px 0 20px"><div style="width:56px;height:56px;border-radius:50%;background:var(--gl);color:var(--gt);display:flex;align-items:center;justify-content:center;margin:0 auto 12px">${_coIco('users',26,'👥')}</div><div style="font-size:17px;font-weight:800;color:var(--t1);margin-bottom:6px">Aún no hay asesorados</div><div style="font-size:13px;color:var(--t2);margin-bottom:18px;line-height:1.5">Crea tu primer cliente para comenzar<br>a gestionar rutinas y progreso.</div><button class="btn bp" onclick="openAddClient()" style="padding:12px 28px;font-size:14px">+ Nuevo asesorado</button></div>${[0,1,2].map(()=>`<div class="cli" style="pointer-events:none;opacity:.3"><div style="width:42px;height:42px;border-radius:50%;background:var(--br2);flex-shrink:0"></div><div style="flex:1;min-width:0"><div style="height:13px;width:55%;background:var(--br2);border-radius:6px;margin-bottom:7px"></div><div style="height:11px;width:80%;background:var(--br);border-radius:6px"></div></div><div style="width:54px;height:22px;background:var(--br2);border-radius:20px;flex-shrink:0"></div></div>`).join('')}</div>`;return}
  list.innerHTML='';
  // Orden inteligente (mejora 7 + v360): quién necesita atención primero. sortClientsByAttention
  // (avi-core, puro/testeado) NO muta DB.clients — home y otras vistas conservan su orden.
  // Determinista (desempata por nombre) → el poll de 15s no reordena la lista en vivo.
  // v360: armamos optsById { id: {msgs, lastReadTs} } desde DB.msgs + el mapa de leído del coach
  // (ax_msgreads, v321) para que un 💬 mensaje sin responder suba (tier 2) y un 🙋 lead persista
  // (tier 3). La función es PURA — el estado de lectura entra por aquí, no lo lee ella.
  const _reads=(typeof _coachReads==='function')?_coachReads():{};
  const _ldone=_leadsDone(); // leads ya atendidos (registro del coach) → no vuelven a subir al tope
  const _optsById={};
  DB.clients.forEach(c=>{
    const ms=_coachMsgs(c.id);
    const o={};
    if(ms&&ms.length){ const iso=_reads[c.id]; o.msgs=ms; o.lastReadTs=iso?Date.parse(iso):null; }
    if(_ldone[c.id]) o.leadsDone=_ldone;
    if(Object.keys(o).length) _optsById[c.id]=o;
  });
  const _dots={};
  sortClientsByAttention(DB.clients,DB.history,undefined,_optsById).forEach(({c,r})=>{ try{   // v835 · una ficha dañada no tumba la lista
    const _tab=(typeof clientListTab==='function')?clientListTab(c):'coach';
    if(r&&(r.reason==='lead'||r.reason==='unread'||r.reason==='pain'))_dots[_tab]=true;
    const ms=_coachMsgs(c.id);const last=ms[ms.length-1];
    // Rutina del día o mañana
    const _days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
    const _todayName=_days[new Date().getDay()];
    const _tomorrowName=_days[(new Date().getDay()+1)%7];
    const _ruts=c.routines||[];
    const _todayR=_ruts.find(r=>r.day===_todayName);
    const _tomorrowR=!_todayR?_ruts.find(r=>r.day===_tomorrowName):null;
    const _todayStr=new Date().toISOString().split('T')[0];
    const _trained=(DB.history&&DB.history[c.id]||[]).some(s=>s.date&&s.date.startsWith(_todayStr));
    // Estado del día → color (verde entrenó · coral pendiente · rojo sin rutinas · azul mañana · gris descanso)
    let st;
    if(_trained){
      st={ring:'var(--g2)',bg:'var(--gl)',col:'var(--gt)',ico:_coIco('check',12,'✓'),txt:'Entrenó hoy'};
    } else if(_todayR){
      st={ring:'var(--or)',bg:'var(--orl)',col:'var(--ort)',ico:_coIco('timer',12,'⏳'),txt:`${esc(_todayR.name)} · hoy`};
    } else if(_tomorrowR){
      st={ring:'var(--bl)',bg:'var(--bll)',col:'var(--blt)',ico:_coIco('calendar',12,'📅'),txt:`${esc(_tomorrowR.name)} · mañana`};
    } else if(_ruts.length){
      st={ring:'var(--br2)',bg:'var(--bg)',col:'var(--t3)',ico:_coIco('moon',12,'💤'),txt:'Descanso hoy'};
    } else {
      st={ring:'var(--rd)',bg:'var(--rdl)',col:'var(--rdt)',ico:_coIco('flag',12,'🚩'),txt:'Sin rutinas asignadas'};
    }
    // v846 · Lo de hoy ya no se sabe aquí: decir «pendiente» o «sin rutinas» sería falso.
    const _allaya=enAppNueva(c);
    if(_allaya)st={ring:'var(--br2)',bg:'var(--gl)',col:'var(--gt)',ico:_coIco('check',12,'✓'),txt:'En la app nueva'};
    const lvlCls=c.level==='Principiante'?'tg':c.level==='Intermedio'?'tb':'to';
    const spark=miniSparkline(c.id);
    // selfBadge: cuando el asesorado es un lead que YA aparece con el chip "🙋 Pidió coach" de
    // atención (reason==='lead'), NO repetimos el "🙋 Quiere coach" (dos píldoras 🙋 idénticas se
    // veían redundantes) — el chip de atención lo supersede y además trae la antigüedad. El badge
    // 🆓 Libre (para libres que NO piden coach) se conserva igual.
    // El coach se distingue de un asesorado a simple vista; lo demás de su fila se ve igual.
    const yoBadge=isSelfClient(c)?'<span class="tag" style="background:var(--gl);color:var(--gt)">Yo</span>':'';
    const selfBadge=c.selfReg?(_leadPending(c)?(r.reason==='lead'?'':'<span class="tag" style="background:var(--orl);color:var(--ort)">🙋 Quiere coach</span>'):`<span class="tag" style="background:var(--bll);color:var(--blt)">${_coIco('leaf',12,'🆓')} Libre</span>`):'';
    // Chip de ATENCIÓN (mejora 7 + v360): la RAZÓN por la que este asesorado sube en la lista.
    // r.label es texto fijo + un entero (días) → sin datos de usuario, seguro sin esc.
    // v360: unread → azul info (💬); lead → naranja (🙋, coherente con "Quiere coach").
    // 9-oct-2026 · 'grace' faltaba: v528 partió `overdue` en dos y quien estaba en gracia subía al tope
    // de la lista SIN su chip — el mapa no lo conocía y la razón se perdía en silencio (gotcha v528).
    const _ATN={pain:['--rdl','--rdt'],overdue:['--rdl','--rdt'],grace:['--orl','--ort'],unread:['--bll','--blt'],lead:['--orl','--ort'],expiring:['--orl','--ort'],idle:['--br','--t2'],nostart:['--br','--t2']};
    const _ac=_ATN[r.reason];
    const atn=(r.label&&_ac)?`<span class="cli-pill" style="background:var(${_ac[0]});color:var(${_ac[1]})">${r.label}</span>`:'';
    const d=document.createElement('div');d.className='cli';d.setAttribute('data-tab',_tab);
    d.innerHTML=`<div class="cav ring" style="${avcStyle(c.name)};--cring:${st.ring}">${esc(ini(c.name))}</div>
      <div style="flex:1;min-width:0">
        <div class="cn cn-full">${esc(c.name)}</div>
        <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="tag ${lvlCls}">${esc(c.level||'—')}</span>${yoBadge}${selfBadge}</div>
        <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap"><span class="cli-pill" style="background:${st.bg};color:${st.col}">${st.ico} ${esc(st.txt)}</span>${atn}</div>
        <div class="cm" style="margin-top:6px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>${esc(c.goal||'—')} · ${esc(String(c.days||3))} días/sem · ${(c.routines||[]).length} rutina${(c.routines||[]).length!==1?'s':''}</span>${spark||''}</div>
        ${last?`<div style="font-size:11px;color:var(--t3);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${_coIco('chat',11,'💬')} «${esc(last.text.slice(0,45))}${last.text.length>45?'…':''}»</div>`:''}
      </div>
      <span aria-hidden="true" style="flex-shrink:0;align-self:center;color:var(--t3);font-size:22px;line-height:1">›</span>`;
    // 9-oct-2026 · La columna de la derecha («Ver →» + la mini-gráfica) se comía el ancho: con la
    // letra en «Muy grande» al nombre le quedaban 96 px y hasta las píldoras salían cortadas. La
    // tarjeta entera ya abría la ficha, así que el botón sobraba: ahora la TARJETA es el botón
    // (teclado y lector de pantalla incluidos) y a la derecha queda solo un «›».
    d.setAttribute('role','button'); d.tabIndex=0; d.setAttribute('aria-label','Ver la ficha de '+(c.name||''));
    d.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openDetail(c.id); } };
    d.onclick=()=>openDetail(c.id);list.appendChild(d);
  }catch(e){ warn('AVI: una tarjeta no se pudo pintar:',e&&e.message); } });
  // v731: cifras y puntos de las pestañas, y el filtro (pestaña + buscador) SIEMPRE — antes solo
  // corría con algo escrito, y ahora la pestaña también filtra.
  _cliPaintTabs((typeof clientListCounts==='function')?clientListCounts(DB.clients):null,_dots);
  _cliApplyFilter(_term);
}

function openAddClient(){CUR.editClientId=null;_mcToggleAccountFields(true);{const _dw=document.getElementById('cf-del-wrap');if(_dw)_dw.hidden=true;}_cfPassReset('Mín. 8 · sin su nombre');document.getElementById('mc-title').textContent='Nuevo asesorado';document.getElementById('save-cli-btn').textContent='Guardar';['cf-name','cf-last','cf-email','cf-pass','cf-weight','cf-height','cf-age','cf-phone','cf-notes'].forEach(id=>document.getElementById(id).value='');document.getElementById('cf-goal').value='Perder grasa';document.getElementById('cf-level').value='Principiante';document.getElementById('cf-days').value='3';document.getElementById('cf-place').value='gym';document.getElementById('cf-sex').value='';document.getElementById('cf-activity').value='1.55';cfLoadConsent(null);om('m-client')}

// Muestra u oculta los campos que solo tienen sentido para un ASESORADO (correo y clave de
// acceso, WhatsApp). En mi propio perfil no aplican: entro como coach y no me escribo.
function _mcToggleAccountFields(show){
  const email=document.getElementById('cf-email'), pass=document.getElementById('cf-pass'), tel=document.getElementById('cf-phone');
  [[email,2],[pass,3],[tel,1]].forEach(([el,up])=>{
    if(!el)return; let box=el; for(let i=0;i<up&&box&&box.parentElement;i++)box=box.parentElement;
    if(box)box.style.display=show?'':'none';
  });
}
// v565 · La ruta del COACH tampoco capturaba consentimiento: medido el 2026-09-02, de 24
// personas reales solo 5 tenían autorización guardada y las 5 venían del auto-registro — de
// las que creó él, ninguna, y una de ellas es menor.
// `cfSyncConsentAge` enseña la fila del acudiente en cuanto la edad declarada es de menor.
// 🔒 La casilla NO se auto-marca al editar a alguien que ya autorizó: se rellena desde la
//    evidencia guardada, y si no hay evidencia queda vacía. Una casilla marcada sola sería
//    fabricar la prueba, que es justo lo contrario de lo que la evidencia sirve.
function cfSyncConsentAge(){
  if(typeof consentNeedsGuardian!=='function')return;                 // guard caché vieja
  const ageEl=document.getElementById('cf-age');
  const menor=consentNeedsGuardian(ageEl?parseInt(ageEl.value):null);
  const box=document.getElementById('cf-menor-box');
  if(box)box.classList.toggle('cx-off',!menor);
}
// Rellena la caja de consentimiento con lo que YA hay guardado de esa persona (o la vacía).
function cfLoadConsent(c){
  const ck=document.getElementById('cf-ck-consent');
  const nom=document.getElementById('cf-acu-nombre');
  const tel=document.getElementById('cf-acu-tel');
  const ev=(c&&c.consent)||null;
  if(ck)ck.checked=!!(ev&&ev.general&&ev.salud);
  const ac=(ev&&ev.acudiente)||{};
  if(nom)nom.value=ac.nombre||'';
  if(tel)tel.value=ac.tel||'';
  cfSyncConsentAge();
}

// v692 · El campo de contraseña del alta vuelve a su estado: vacío, oculto, con el ojo cerrado y
// el ejemplo de ese modo. El ejemplo era un nombre con el año: la app ENSEÑABA el patrón adivinable.
function _cfPassReset(ejemplo){
  const el=document.getElementById('cf-pass'); if(!el)return;
  el.value=''; el.type='password'; el.placeholder=ejemplo;
  const ojo=el.parentElement&&el.parentElement.querySelector('button use');
  if(ojo)ojo.setAttribute('href','#i-eye');
}
// v692 · «Generar una»: una contraseña al azar que se puede dictar (`generatePassword`), A LA VISTA
// para copiarla y mandársela. Cuenta como cambio de clave también al editar.
function cfGenPass(){
  if(typeof generatePassword!=='function')return;                 // guard caché vieja
  const el=document.getElementById('cf-pass'); if(!el)return;
  const v=id=>(document.getElementById(id)||{}).value||'';
  const p=generatePassword({name:v('cf-name')+' '+v('cf-last'),email:v('cf-email')}); if(!p)return;
  el.value=p; el.type='text'; el.dataset.unchanged='0';
  const ojo=el.parentElement&&el.parentElement.querySelector('button use');
  if(ojo)ojo.setAttribute('href','#i-eye-off');
  toast('🔑 Contraseña lista: cópiala para mandársela');
}
function openEditClient(){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  _mcToggleAccountFields(!isSelfClient(c));
  {const _dw=document.getElementById('cf-del-wrap');if(_dw)_dw.hidden=isSelfClient(c);}   // v774 · borrar vive en Editar
  CUR.editClientId=c.id;document.getElementById('mc-title').textContent='Editar asesorado';document.getElementById('save-cli-btn').textContent='Guardar cambios';
  const ps=c.name.split(' ');document.getElementById('cf-name').value=ps[0]||'';document.getElementById('cf-last').value=ps.slice(1).join(' ')||'';
  document.getElementById('cf-email').value=c.email||'';
  const passEl=document.getElementById('cf-pass');
  _cfPassReset('••••••• (dejar en blanco para no cambiar)');
  passEl.dataset.unchanged='1';
  passEl.oninput=()=>{passEl.dataset.unchanged='0';};
  document.getElementById('cf-goal').value=c.goal||'Perder grasa';
  document.getElementById('cf-level').value=c.level||'Principiante';
  document.getElementById('cf-weight').value=c.weight||'';
  document.getElementById('cf-height').value=c.height||'';
  document.getElementById('cf-age').value=c.age||'';
  cfLoadConsent(c);
  document.getElementById('cf-sex').value=c.sex||'';
  document.getElementById('cf-activity').value=c.activityFactor||'1.55';
  document.getElementById('cf-days').value=c.days||'3';
  document.getElementById('cf-place').value=c.place||'gym';
  document.getElementById('cf-phone').value=c.phone||'';
  document.getElementById('cf-notes').value=c.notes||'';
  om('m-client');
}
// v728 · «Sigue vigente»: el coach habló con la persona y la condición sigue. Renueva la fecha y NADA más:
// no toca la nota ni los filtros. «Ya no aplica» abre la nota para quitar la frase (la fecha se renueva sola
// al guardar si las condiciones cambiaron; si las deja iguales, el aviso sigue).
function limitStillValid(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  c.limitReviewedAt=new Date().toISOString();
  sv('ax_c',DB.clients);
  toast('✅ Anotado. Te lo vuelvo a recordar cuando se cumpla el plazo.');
  openDetail(c.id,true);
}
function limitNoLongerApplies(){
  openEditClient();
  const n=document.getElementById('cf-notes'); if(!n)return;
  setTimeout(()=>{ try{ n.scrollIntoView({block:'center'}); n.focus(); }catch(_e){} },250);
  toast('Quita de la nota lo que ya no aplica y guarda.');
}

// ¿El id ya es de una cuenta auth real (uuid)? Los clientes creados localmente por el coach
// tienen id de uid() (base36, no-uuid) → aún sin cuenta de acceso.
function _isAuthId(id){ return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id||'')); }
// Crea la CUENTA DE ACCESO real (Supabase Auth, pre-confirmada) del asesorado vía la Edge
// Function coach-create-client, para que pueda ingresar con su correo+clave.
// ⚠️ R14 (27-sep): «un correo ficticio sirve» para ENTRAR, pero un correo inventado en un dominio que
//    no es tuyo (`avi.com`, `apex.com`) SÍ recibe correo — de un desconocido. Usa el correo real de la
//    persona o uno tuyo (`tugmail+nombre@gmail.com`). Ver `resetPassWouldLeak` en avi-core.
// Sube su perfil + rutina ACTUAL tal cual (no regenera). Re-vincula el cliente local a su
// user_id (así coincide con su fila en la nube y futuras ediciones van por updateClientRow).
// Devuelve el nuevo user_id o null si no se provisionó. Camilo 2026-06-29.
// Devuelve: user_id (string) si se provisionó · null si falló de forma TRANSITORIA (sin red /
// auth no lista / 5xx) → la cola lo reintenta · false si el rechazo es PERMANENTE (correo en uso,
// datos inválidos, no-coach) → NO reintentar. Ver _addPending/_flushPendingClients (#8/#D3).
async function _provisionClientAccount(client, rawPass){
  if(!AUTH_MODE || !AUTH.ready()) return null;   // transitorio: auth aún no lista
  if(!client || !client.email || !rawPass) return false; // permanente: faltan credenciales
  if(_isAuthId(client.id)) return false;         // permanente: ya vinculado a una cuenta
  const c=AUTH.client(); if(!c) return null;
  const row=clientToRow(client,{});              // profile (escalares) + routines (sin id/password)
  let data,error;
  try{ ({data,error}=await c.functions.invoke('coach-create-client',{body:{
    email:client.email, password:rawPass, profile:row.profile, routines:row.routines
  }})); }catch(e){ error=e; }
  if(data && data.ok && data.user_id){
    const i=DB.clients.findIndex(x=>x.id===client.id);
    if(i!==-1){ DB.clients[i].id=data.user_id; sv('ax_c',DB.clients); }
    return data.user_id;
  }
  // Rechazo PERMANENTE (la edge respondió con un motivo de negocio) → no reintentar.
  const code=(data&&data.error)||'';
  const PERMA=_ACCOUNT_ERR;
  if(PERMA[code]){ toast('⚠️ No se pudo crear el acceso: '+PERMA[code]); return false; }
  // Transitorio (sin red / 5xx / función caída) → se reintenta al reconectar.
  toast('⚠️ No se pudo crear el acceso ahora: '+((error&&error.message)||code||'error de red'));
  return null;
}
// Motivos PERMANENTES de la edge coach-create-client, en español. v692 · `weak_password` decía «muy
// corta» aunque fallara por la mayúscula, y `password_has_name` es nuevo (el nombre en la clave).
const _ACCOUNT_ERR={email_taken:'ese correo ya pertenece a otra cuenta',forbidden_not_coach:'no autorizado',invalid_email:'correo inválido',
  weak_password:'la contraseña necesita 8 o más, con mayúscula, minúscula y número',password_has_name:'la contraseña lleva su nombre o su correo'};
// Edición de un asesorado YA provisionado (su id es uuid): cambiar su CLAVE y/o CORREO de
// acceso real (Supabase Auth) vía la edge admin en modo update (por user_id). Sin esto era un
// no-op silencioso: clientToRow descarta `password` y updateClientRow nunca toca auth.users
// (bug #3 auditoría 2026-06-30). Devuelve true si la nube confirmó el cambio.
async function _updateClientAccount(client, changes){
  if(!AUTH_MODE || !AUTH.ready()) return false;
  if(!client || !_isAuthId(client.id)) return false;   // sin cuenta real → nada que actualizar
  const email=(changes&&changes.email)||'', password=(changes&&changes.password)||'';
  if(!email && !password) return false;
  const c=AUTH.client(); if(!c) return false;
  let data,error;
  try{ ({data,error}=await c.functions.invoke('coach-create-client',{body:{
    user_id:client.id, email:email||undefined, password:password||undefined
  }})); }catch(e){ error=e; }
  if(error || !data || !data.ok){
    const _code=(data&&data.error)||'';
    toast('⚠️ No se pudo actualizar el acceso: '+(_ACCOUNT_ERR[_code]||_code||(error&&error.message)||'error de red'));
    return false;
  }
  return true;
}
async function saveClient(){
  const fn=document.getElementById('cf-name').value.trim();
  const ln=document.getElementById('cf-last').value.trim();
  const email=document.getElementById('cf-email').value.trim().toLowerCase();
  const pass=document.getElementById('cf-pass').value.trim();
  if(!fn){toast('⚠️ El nombre es obligatorio');return}
  if(!CUR.editClientId&&(!email||!pass)){toast('⚠️ Email y contraseña son obligatorios');return}
  // v671 · La EDAD es obligatoria al dar de alta (auditoría 25-sep, F2-1): decide qué autorización
  //   corresponde, qué se puede compartir y cómo se calcula su plan. Una ficha sin edad se trataba como
  //   ADULTA en lo que se publica. Al EDITAR no se exige: no se encierra a nadie con una ficha vieja.
  const _ageAlta=parseInt(document.getElementById('cf-age').value);
  if(!CUR.editClientId&&!(_ageAlta>=10&&_ageAlta<=100)){
    toast('⚠️ Escribe su edad: decide qué autorización corresponde y qué se puede compartir');
    const _ae=document.getElementById('cf-age'); if(_ae)_ae.focus();
    return;
  }
  // v692 · con su nombre y su correo: 6 de 16 cuentas tenían «Nombre2026/1234» (medido el 30-sep).
  const _pp=pass?passwordProblem(pass,{name:fn+' '+ln,email}):null; if(_pp){toast('⚠️ '+_pp+(/nombre/.test(_pp)?'. Toca «Generar una».':''));return}
  const dup=DB.clients.find(c=>clientIsBillable(c)&&c.email&&c.email.toLowerCase()===email&&c.id!==CUR.editClientId);
  if(dup){toast('⚠️ Ya existe un asesorado con ese email');return}
  const clientId=CUR.editClientId||uid();
  const hashedPass=pass?await hashClientPass(pass,clientId):null;
  const data={
    name:ln?`${fn} ${ln}`:fn,
    email,
    goal:document.getElementById('cf-goal').value,
    level:document.getElementById('cf-level').value,
    weight:parseFloat(document.getElementById('cf-weight').value)||null,
    height:parseFloat(document.getElementById('cf-height').value)||null,
    age:parseInt(document.getElementById('cf-age').value)||null,
    sex:document.getElementById('cf-sex').value||null,
    activityFactor:parseFloat(document.getElementById('cf-activity').value)||1.55,
    days:parseInt(document.getElementById('cf-days').value)||3,
    place:document.getElementById('cf-place').value||'gym',
    notes:document.getElementById('cf-notes').value.trim(),
    phone:document.getElementById('cf-phone').value.trim(),
    updatedAt:new Date().toISOString()
  };
  // v565 · La autorización que el coach recogió EN PERSONA, con su fecha. Misma función pura
  // que el auto-registro (`consentEvidence`), así que un menor NUNCA queda firmado como adulto:
  // si le falta el acudiente, devuelve null y aquí no se escribe nada — jamás una evidencia
  // a medias, que sería peor que ninguna.
  {
    const _ckC=document.getElementById('cf-ck-consent');
    const _acN=document.getElementById('cf-acu-nombre');
    const _acT=document.getElementById('cf-acu-tel');
    // 🔴 MARCAR LA CASILLA EXIGE LA EDAD, igual que en el auto-registro. Sin edad,
    //    `consentNeedsGuardian` devuelve false y la evidencia salía `adulto:true, edad:null`:
    //    la rama por defecto es la MENOS protectora, que es justo lo que v565 vino a cerrar.
    //    Se exige solo cuando se registra la autorización — guardar la ficha SIN marcarla
    //    sigue sin pedir edad, porque entonces no se está acreditando nada.
    //    Medido: las 5 personas con consentimiento guardado tienen edad, así que esto no
    //    deja a nadie encerrado al editar su ficha.
    if(_ckC&&_ckC.checked&&!(data.age>0)){
      toast('⚠️ Escribe su edad: es la que decide qué autorización corresponde');
      const _ae=document.getElementById('cf-age'); if(_ae)_ae.focus();
      return;
    }
    const _menor=(typeof consentNeedsGuardian==='function')&&consentNeedsGuardian(data.age);
    const _prev=(CUR.editClientId&&(DB.clients.find(x=>x.id===CUR.editClientId)||{}).consent)||null;
    const _ev=(typeof consentEvidence==='function')?consentEvidence(
      {general:!!(_ckC&&_ckC.checked),salud:!!(_ckC&&_ckC.checked),adulto:!_menor,acudiente:_menor},
      LEGAL_V, null,
      {age:data.age, acudienteNombre:_acN?_acN.value:'', acudienteTel:_acT?_acT.value:''}
    ):null;
    if(_ev){
      _ev.por='coach';
      // 🔒 Si lo declarado es LO MISMO que ya estaba guardado, se conserva la evidencia
      //    ORIGINAL con su fecha y su versión: editarle el peso a alguien no puede mover
      //    la fecha de su autorización ni cambiarle el texto que aceptó (aviso de Julián QA).
      data.consent=(typeof consentKeep==='function')?consentKeep(_prev,_ev):_ev;
    }
    else if(_ckC&&_ckC.checked&&_menor){ toast('⚠️ Es menor de edad: escribe el nombre de su acudiente'); return; }
    // 🔒 Desmarcar NO borra una autorización que ya se dio: la prueba se conserva, o un
    //    clic destruiría lo único que acredita que esa persona autorizó. Pero hay que DECIRLO,
    //    o la casilla reaparece marcada y parece que la app no guardó.
    else if(_prev&&_ckC&&!_ckC.checked){ toast('La autorización que ya dio queda registrada. Para retirarla, hay que eliminar sus datos.'); }
  }
  if(hashedPass) data.password=hashedPass;
  // v728 · VIGENCIA (Laura Q5): la fecha de revisión se escribe solo si la nota CAMBIA las condiciones.
  // Guardar la ficha con las mismas (cambiarle el peso, por ejemplo) no cuenta como revisar.
  if(typeof limitReviewStamp==='function'){
    const _prevC=CUR.editClientId?(DB.clients.find(x=>x.id===CUR.editClientId)||{}):{};
    const _lrs=limitReviewStamp(_prevC.notes||'',data.notes,_prevC.limitReviewedAt||null,data.updatedAt);
    if(_lrs||_prevC.limitReviewedAt) data.limitReviewedAt=_lrs; // quien nunca tuvo condiciones no estrena un null
  }
  let _oldEmail=null; // correo previo, para detectar cambio de correo de acceso (bug #3)
  if(CUR.editClientId){
    const i=DB.clients.findIndex(c=>c.id===CUR.editClientId);
    if(i!==-1){
      const existing=DB.clients[i];
      _oldEmail=(existing.email||'').toLowerCase();
      // MI PROPIO perfil: el correo y la clave son los de MI cuenta de coach, no los de un
      // asesorado. Sin esto, guardar con el campo vacío me borraría el correo y más abajo la
      // app intentaría CREARME una cuenta de acceso de asesorado sobre mi propia fila.
      if(isSelfClient(existing)){ delete data.email; delete data.password; delete data.phone; }
      if(document.getElementById('cf-pass').dataset.unchanged==='1') data.password=existing.password;
      // ¿Cambiaron datos que afectan la rutina de un usuario LIBRE (auto-generada)?
      const trainingChanged=isFreeClient(existing)&&(existing.place!==data.place||existing.goal!==data.goal||existing.level!==data.level||existing.days!==data.days);
      DB.clients[i]={...existing,...data};
      // v746 · ya NO regenera aquí (era un confirm() nativo sobre algo irreversible, regla v568): la semana nueva se pide con
      // «Generar semana» en su ficha, que enseña el plan antes y pide dos toques para reemplazar. Solo se avisa.
      if(trainingChanged)setTimeout(()=>toast('Cambiaste sus datos de entrenamiento. Para que su semana los refleje usa «Generar semana» en su ficha: ahí ves el plan antes de reemplazar nada.',6000),2700);
    }
    toast(`✅ ${data.name} actualizado`);
  } else {
    data.password=hashedPass;
    DB.clients.push({id:clientId,routines:[],...data,createdAt:new Date().toISOString()});
    toast(`✅ ${data.name} añadido`);
  }
  sv('ax_c',DB.clients);
  // ── Crear/asegurar la CUENTA DE ACCESO real del asesorado (Supabase Auth, pre-confirmada),
  // para que pueda ingresar con su correo+clave. Solo si hay credenciales y aún no está
  // vinculado. Re-vincula su id al de la cuenta. Camilo 2026-06-29 (Carla no podía entrar
  // porque el form creaba un cliente LOCAL sin cuenta de acceso).
  const _target=DB.clients.find(x=>x.id===(CUR.editClientId||clientId));
  // Mi propia fila NO lleva cuenta de acceso de asesorado: ya entro como coach.
  if(_target && isSelfClient(_target)){ /* sin provisión ni cambio de credenciales */ }
  else if(_target && AUTH_MODE && _target.email && pass && !_isAuthId(_target.id)){
    const _pr=await _provisionClientAccount(_target,pass);
    if(_pr){ toast(`🔑 ${_target.name} ya puede ingresar con ${_target.email}`); if(CUR.editClientId)CUR.editClientId=_pr; _removePending(_target); }
    else if(_pr===null){ _addPending(_target,pass); toast('📴 Guardé el alta; crearé el acceso de '+_target.name+' al reconectar'); } // #8: transitorio, no se pierde
    // _pr===false: rechazo permanente (correo en uso, etc.), el error ya se avisó; no encolar
  }
  // Asesorado YA con cuenta de acceso (uuid): aplicar a Supabase Auth los cambios de CLAVE
  // y/o CORREO. Antes no surtían efecto (bug #3 auditoría 2026-06-30).
  else if(_target && AUTH_MODE && _isAuthId(_target.id)){
    const _passChanged = !!pass && document.getElementById('cf-pass').dataset.unchanged!=='1';
    const _emailChanged = _oldEmail!=null && !!email && email!==_oldEmail;
    if(_passChanged || _emailChanged){
      const ok=await _updateClientAccount(_target,{ email:_emailChanged?email:'', password:_passChanged?pass:'' });
      if(ok) toast('🔑 Acceso de '+_target.name+' actualizado');
    }
  }
  cm('m-client');renderAll();if(CUR.editClientId)openDetail(CUR.editClientId);
}

// ── Auto-registro (modo libre) ──────────────────────────────────────────
// Genera y APLICA una semana al cliente `c` reusando el motor del coach (adaptación +
// perfil de carga). Para modo libre no hay coach que revise → se aplica directo.
// La grasa estimada que alimenta el perfil de carga (v609, decisión del PO). UNA definición para
// las dos vías de generación: dos copias del mismo número son dos verdades, que es cómo volvió el
// bug del peso en v448 y otra vez en v511. Sin dato devuelve null y `bodyLoadProfile` se queda con
// el IMC de siempre — incluidos los menores, a los que el motor no les estima nada.
function _coachGrasaPct(c){
  if(typeof bodyFatEstimate!=='function')return null;
  const e=bodyFatEstimate(c,(DB.medidas&&DB.medidas[c.id])||[]);
  return (e&&e.ok)?e.pct:null;
}
function _autoGenerateWeek(c){
  const styleId=PLACE_DEFAULT_STYLE[c.place]||'gym_hipertrofia';
  const style=TRAINING_STYLES.find(s=>s.id===styleId)||TRAINING_STYLES[0];
  const inAdapt=isInAdaptation(c,DB.history,new Date());
  // `medLive` ordena y descarta lapidas: sin el, «la ultima medida» depende de que el
  // arreglo venga ordenado, que es la clase de suposicion que costo el bug del peso (v448).
  const _med=(typeof medLive==='function')?medLive((DB.medidas&&DB.medidas[c.id])||[]):((DB.medidas&&DB.medidas[c.id])||[]);
  const _waist=_med.length?_med[0].cintura:null;
  const loadProfile=bodyLoadProfile(c,_waist,_coachPesoDe(c),_coachGrasaPct(c));
  const _p=genPrefs(c);
  // 🔴 El plan arranca HOY, no el lunes. Esta es la vía del que se registra solo: si empezara
  // siempre en lunes, quien se inscribe un sábado o un domingo vería «hoy es tu día de descanso»
  // el mismo día que se anotó — medido, el 100% de las veces (viernes 75%, jueves 50%), justo en
  // el momento de más ganas. Ocho personas tienen rutina y nunca completaron un entreno.
  // El coach que genera desde su panel NO manda `startDay` y sigue viendo lunes, que es lo que espera.
  const _hoy=GEN_WEEK_DAYS[genDayIdxFromDate(new Date())];
  // `audience:'client'` — la nota de la rutina la va a leer ELLA, no un coach: sin «aprueba» ni
  // «ajusta antes de asignar», que es vocabulario de otro oficio (v552).
  const res=generarRutinas(c,DB.exercises,{idFn:uid,startDay:_hoy,seed:_genSeed(c.id),place:style.env,methodBias:style.methodBias,adaptation:inAdapt,loadProfile,excludeIds:_p.exclude,preferIds:_p.prefer,audience:'client'});
  if(res.routines&&res.routines.length){
    // 🔴 NO SE MARCA `reviewed:true`. Hasta v552 este camino sellaba «revisado» las 32 rutinas de
    // producción **sin que nadie las hubiera mirado** — el sello lo ponía el comentario «para modo
    // libre no hay coach que revise», que es exactamente la razón por la que NO se puede poner.
    // Hoy no lo lee ninguna pantalla, así que el daño era latente: el primer sitio que lo pinte
    // estaría afirmando una revisión que no existió (familia del texto de v424).
    c.routines=sortRoutinesByDay(res.routines);
  }
  return res;
}

// ── AVISO AL COACH: alguien se registró SOLO y declaró una limitación (v552) ──────────
// El ÚNICO sitio donde la app avisaba de una limitación era el banner de la vista previa del
// generador, y esa vista **solo se abre cuando el coach pulsa ✨ Generar**: en el registro por
// cuenta propia nadie la abre, así que la persona entraba a entrenar con su hernia declarada y
// el coach no se enteraba por ninguna parte. Mismo canal que el reporte de dolor (mensaje en su
// hilo + push), que lleva versiones funcionando.
// 🔒 Se avisa UNA vez (`limAlertAt` en el perfil): «✨ Regenerar mi semana» vuelve a pasar por
// aquí y un aviso repetido en cada toque es ruido que se aprende a ignorar.
function _selfRegLimAlert(c,res){
  try{
    if(!c||!c.selfReg||c.limAlertAt)return false;
    const lim=(res&&res.limitations)||((typeof parseLimitations==='function')?parseLimitations(c.notes):null);
    const txt=(typeof limitationCoachAlert==='function')?limitationCoachAlert(c.name,lim,c.notes):null;
    if(!txt)return false;
    c.limAlertAt=new Date().toISOString();
    if(!DB.msgs[c.id])DB.msgs[c.id]=[];
    DB.msgs[c.id].push({from:'client',text:txt,date:c.limAlertAt});
    svNow('ax_m',DB.msgs); svNow('ax_c',DB.clients);
    if(typeof pushToClient==='function'){
      pushToClient('_coach','⚠️ '+((c.name||'Alguien').split(' ')[0])+((lim&&!lim.detected&&lim.cardiac)?' se registró con síntomas para valorar':' se registró con una limitación'),
        txt.length>80?txt.slice(0,77)+'…':txt,{type:'message',chatId:c.id,tag:'avi-chat-coach'});
    }
    return true;
  }catch(e){ warn('AVI: aviso de limitación falló (no bloquea):',e&&e.message); return false; }
}

// ── AVISO AL COACH: se registró SOLA una persona MENOR de edad (v565) ──────────────────
// Mismo canal y mismo candado que el aviso de limitación de v552: mensaje en su hilo + push,
// UNA sola vez (`minorAlertAt`). El formulario le PROMETE al menor que su coach va a hablar
// con su acudiente — sin esto, esa frase sería mentira.
// 🔒 Se deriva de la EVIDENCIA guardada (`consent.menor`), no de `c.age`: el perfil se puede
//    editar después y la autorización se dio con la edad de ese día.
function _selfRegMinorAlert(c){
  try{
    if(!c||!c.selfReg||c.minorAlertAt)return false;
    const txt=(typeof minorCoachAlert==='function')?minorCoachAlert(c.name,c.consent):null;
    if(!txt)return false;
    c.minorAlertAt=new Date().toISOString();
    if(!DB.msgs[c.id])DB.msgs[c.id]=[];
    DB.msgs[c.id].push({from:'client',text:txt,date:c.minorAlertAt});
    svNow('ax_m',DB.msgs); svNow('ax_c',DB.clients);
    if(typeof pushToClient==='function'){
      pushToClient('_coach','⚠️ '+((c.name||'Alguien').split(' ')[0])+' es menor de edad',
        txt.length>80?txt.slice(0,77)+'…':txt,{type:'message',chatId:c.id,tag:'avi-chat-coach'});
    }
    return true;
  }catch(e){ warn('AVI: aviso de menor falló (no bloquea):',e&&e.message); return false; }
}

// ── Modo auth: poblar DB SOLO con el usuario logueado (aislado del blob global) ──
// coll = colecciones de SU fila user_data {history,prs,bodyweight,medidas,nutrition,photos,msgs}.
// La app indexa por clientId, así que envolvemos cada colección en {[id]: …}.
function _applyAuthClientDB(client, coll){
  coll=coll||{};
  const id=client.id;
  DB.clients=[client];
  // 🧹 Auto-cura (v298): barre sesiones-fixture (rTest/rVis/rf5) que un harness pudo
  // inyectar en el historial real antes del sello. Si limpió algo, lo persiste a la nube
  // (svNow, ya con sesión y en https) para que no vuelva a re-empujarse al entrenar.
  const _hclean=(typeof stripFixtureSessions==='function')?stripFixtureSessions(coll.history):{history:coll.history||[],removed:0};
  DB.history   ={[id]: _hclean.history};
  if(_hclean.removed>0){ try{ svNow('ax_hist',DB.history); log&&log('AVI: purgadas '+_hclean.removed+' sesiones-fixture del historial'); }catch(_e){} }
  // 🧹 Auto-cura (2026-07-30): borra valores IMPOSIBLES ya guardados (había 800.000.090 kg
  // en un curl femoral) y recalcula el volumen de esa sesión. Va aquí y no solo en la nube porque
  // la app es offline-first: si se arregla solo en Supabase, el teléfono lo vuelve a pisar.
  const _sh=(typeof sanitizeHistory==='function')?sanitizeHistory(DB.history[id]):{history:DB.history[id],fixed:0};
  if(_sh.fixed>0){ DB.history={[id]: _sh.history};
    try{ svNow('ax_hist',DB.history); log&&log('AVI: saneados '+_sh.fixed+' valores imposibles del historial'); }catch(_e){} }
  // 🧹 Auto-cura (v723): la sesión de cardio que quedó guardada con «1 min» (el inicio se sellaba al TERMINAR
  // el cardio) vuelve a los minutos que tiene anotados, con sus calorías. Regla en `healCardioDuration`.
  const _hc=(typeof healCardioDuration==='function')?healCardioDuration(DB.history[id]):{history:DB.history[id],fixed:0};
  if(_hc.fixed>0){ DB.history={[id]: _hc.history};
    try{ svNow('ax_hist',DB.history); log&&log('AVI: '+_hc.fixed+' sesión(es) de cardio con la duración corregida'); }catch(_e){} }
  // El historial YA saneado va como 2.º argumento: sin él, un récord fantasma (200 kg cuando lo
  // más pesado real son 40) sobrevive y deja ese ejercicio imposible de superar para siempre.
  // ⛔ AQUÍ NO VA UNA AUTO-CURA QUE RELLENE RÉCORDS DESDE EL HISTORIAL. Se construyó, se midió
  // sobre los datos reales el 14-ago y se DESCARTÓ (v483) por dos razones que solo aparecieron al
  // probarla, ninguna visible leyendo el código:
  //  1. **Las sesiones viejas no traen `id` de ejercicio** (`{id: undefined, name:'Jalón al
  //     Pecho'}`), así que el récord derivado cae bajo el NOMBRE mientras el que ya existe está
  //     bajo `e6` → DOS récords del mismo ejercicio. De los 26 que «recuperaba» en Karen, casi
  //     todos eran duplicados de los que ya tenía.
  //  2. **Resucitaría lo que el coach curó a mano.** `coachEditPR` permite BORRAR un récord falso
  //     («si vuelve a levantar ese peso, se vuelve a crear solo en la siguiente sesión»), y el
  //     historial que lo originó sigue ahí: el borrado volvería en el siguiente arranque. El caso
  //     que motivó esa función —Nayla, «Patada de Glúteo en Polea 30 kg» cuando levanta 15— está
  //     vivo en los datos de hoy.
  // Y el premio era mínimo: la cobertura del peso sugerido pasaba de 34,2% a 35,1%.
  // La causa raíz se arregló donde de verdad estaba: el récord se escribe al GUARDAR la sesión
  // (app-4, `updateClientProgress`), no solo al cerrarla.
  // ⚠️ MATIZ DE v591, porque lo de arriba dice «el backlog se cura solo la próxima vez que la
  // persona haga ese ejercicio» y eso resultó ser FALSO para un caso: si la persona ya lo hizo
  // —con la serie MARCADA— y el récord se quedó igual, no hay próxima vez que lo arregle. Medido
  // el 8-sep: 9 récords de 4 personas, todos de sesiones ANTERIORES a v483/v579, o sea el residuo
  // de esos dos defectos ya arreglados. `healStalePrs` cura eso y SOLO eso: nunca CREA un récord
  // (que es lo que se rechazó arriba, por los duplicados por nombre y por el borrado del coach),
  // solo mueve hacia arriba uno que YA existe cuando una sesión posterior con la serie marcada lo
  // superó. Las dos razones de v483 siguen intactas.
  // 🧹 Auto-cura (v484): el récord que apunta a un ejercicio RETIRADO se muda al id bueno. El
  // remapeo existía desde junio para el catálogo y las rutinas (`dedupeExercises`) pero NUNCA tocó
  // los récords, y esa función solo corre en el arranque del COACH — el asesorado, que es quien
  // escribe su propia fila, no la ejecutaba jamás. Por eso va también aquí: si solo se arreglara
  // del lado del coach, el teléfono lo volvería a pisar (offline-first).
  const _pr=(typeof prsRemapRetired==='function')?prsRemapRetired(coll.prs||{}):{prs:coll.prs||{},moved:0};
  const _sp=(typeof sanitizePrs==='function')?sanitizePrs(_pr.prs, _sh.history):{prs:_pr.prs,removed:0};
  // 🧹 Auto-cura (v591) — DESPUÉS de sanear, y sobre el historial YA saneado: si corriera antes,
  // un 200 kg imposible (que `sanitizeHistory` deja en blanco) se convertiría en récord.
  const _hp=(typeof healStalePrs==='function')?healStalePrs(_sp.prs,_sh.history):{prs:_sp.prs,curados:[]};
  // 🪦 v620 · lo que el coach BORRÓ no vuelve aunque este teléfono traiga la copia vieja.
  const _tb=(typeof applyPrTombs==='function')?applyPrTombs(_hp.prs,client.prTombs):{prs:_hp.prs,removed:0};
  DB.prs       ={[id]: _tb.prs};
  if(_sp.removed>0||_pr.moved>0||_hp.curados.length||_tb.removed){ try{ svNow('ax_pr',DB.prs);
    if(_pr.moved>0)log&&log('AVI: '+_pr.moved+' récord(s) reasignados desde un ejercicio retirado');
    if(_sp.removed>0)log&&log('AVI: retirados '+_sp.removed+' récords imposibles');
    if(_hp.curados.length)log&&log('AVI: '+_hp.curados.length+' récord(s) atascados puestos al día'); }catch(_e){} }
  DB.bodyweight={[id]: coll.bodyweight||[]};
  DB.medidas   ={[id]: coll.medidas   ||[]};
  DB.nutrition ={[id]: coll.nutrition ||{}};
  DB.photos    ={[id]: coll.photos    ||[]};
  DB.msgs      ={[id]: coll.msgs      ||[]};
}

// ── OFFLINE para clientes auth (entrenar en el parque sin señal) ──────────
// En modo auth los datos del cliente NO van a localStorage (van a su fila
// user_data en la nube). Sin red, el arranque no tenía de dónde leer y expulsaba
// al login. Solución: respaldo local de SU fila, keyed por uid (no cruza cuentas
// en un mismo dispositivo). Se refresca al cargar online y en cada guardado; el
// arranque cae a él cuando no hay red. Guarda SOLO columnas de datos — nunca
// coach_id/role (esos viven en la nube y no se deben pisar desde el cliente).
let _authUid=null;       // uid del usuario auth en sesión (de getSession, offline-safe)
// _authDirty = hubo cambios que la nube no confirmó (reintentar al reconectar).
// PERSISTE en localStorage (ax_udirty_{uid}): si Android mata la app antes de
// reconectar, el próximo arranque sabe que el respaldo local trae datos que la
// nube no tiene y los FUSIONA en vez de pisarlos (P0-2 auditoría 2026-07-01).
let _authDirty=false;
function _dirtyKey(uid){ return 'ax_udirty_'+uid; }
function _setAuthDirty(v){
  _authDirty=!!v;
  if(!_authUid)return;
  try{ if(v)localStorage.setItem(_dirtyKey(_authUid),'1'); else localStorage.removeItem(_dirtyKey(_authUid)); }catch(e){}
}
function _readAuthDirty(uid){ try{ return localStorage.getItem(_dirtyKey(uid))==='1'; }catch(e){ return false; } }
function _authRowKey(uid){ return 'ax_udcache_'+uid; }
function _cacheAuthRow(uid,row){ if(!uid||!row)return; try{ localStorage.setItem(_authRowKey(uid),JSON.stringify(row)); }catch(e){} }
function _readAuthRow(uid){ try{ const r=uid&&localStorage.getItem(_authRowKey(uid)); return r?JSON.parse(r):null; }catch(e){ return null; } }
// Reconstruye la fila del usuario desde el estado en memoria (DB.*). role explícito
// (rowToClient no conserva coach_id/role); las columnas de datos salen de DB.
function _snapshotAuthRow(){
  const client=(DB.clients&&DB.clients[0]); if(!client)return null;
  const id=client.id;
  const base=clientToRow(client,{}); // user_id + profile + routines
  return Object.assign(base,{
    role:AUTH_ROLE,
    history:(DB.history&&DB.history[id])||[], prs:(DB.prs&&DB.prs[id])||{},
    bodyweight:(DB.bodyweight&&DB.bodyweight[id])||[], medidas:(DB.medidas&&DB.medidas[id])||[],
    nutrition:(DB.nutrition&&DB.nutrition[id])||{}, photos:(DB.photos&&DB.photos[id])||[],
    msgs:(DB.msgs&&DB.msgs[id])||[],
  });
}
// Refresca el respaldo local con el estado actual (tras cualquier guardado).
function _refreshAuthCache(){ if(AUTH_MODE&&AUTH_ROLE!=='coach'&&_authUid){ _cacheAuthRow(_authUid,_snapshotAuthRow()); } }
// Al reconectar: si quedaron cambios sin confirmar, sube la fila completa de datos
// (sin coach_id/role → upsert deja esas columnas intactas). Idempotente.
async function _flushAuthOnline(){
  if(!AUTH_MODE||AUTH_ROLE==='coach'||!_authDirty)return;
  // 🔀 v623 · esta subida lleva el perfil ENTERO: primero se fusiona con la nube (y con él las
  //    lápidas de v621). Sin respuesta de la nube, `_mergeOwnWithCloud` cae a solo las lápidas.
  let _mg=null;
  if(typeof _mergeOwnWithCloud==='function'&&DB.clients&&DB.clients[0]) _mg=await _mergeOwnWithCloud(DB.clients[0].id);
  const row=_snapshotAuthRow(); if(!row)return;
  const patch={profile:row.profile,routines:row.routines,history:row.history,prs:row.prs,
    bodyweight:row.bodyweight,medidas:row.medidas,nutrition:row.nutrition,photos:row.photos,msgs:row.msgs};
  if(_mg&&!_mg.sendRoutines) delete patch.routines;   // las rutinas que este aparato no tocó no se mandan
  // 🔀 v817 · Las colecciones también se UNEN con la nube antes de subir: con la app viva, este aparato
  //    no sabe qué guardó otro mientras estaba sin red (la PC, el panel del coach). Sin respuesta, sube lo suyo.
  if(typeof unirColumnaAlEscribir==='function'&&UD.readClientCol&&_authUid){
    try{
      const _lec=await UD.readClientCol(_authUid,'history,prs,bodyweight,medidas,photos,msgs');
      if(_lec&&_lec.estado==='ok'&&_lec.row){
        const _id=DB.clients&&DB.clients[0]&&DB.clients[0].id, _tb=DB.clients&&DB.clients[0]&&DB.clients[0].prTombs;
        ['history','prs','bodyweight','medidas','photos','msgs'].forEach(col=>{
          if(_lec.row[col]==null)return;
          patch[col]=unirColumnaAlEscribir(col,patch[col],_lec.row[col],_tb);
          if(_id&&DB[col])DB[col][_id]=patch[col];
        });
      }
    }catch(e){ warn('AVI: unir con la nube al reconectar falló, sube lo de este aparato:',e&&e.message); }
  }
  try{
    await UD.upsertOwn(patch);
    if(typeof _authBaseSet==='function'){ const _b=_authBaseGet(); _authBaseSet({profile:row.profile,routines:patch.routines||(_b&&_b.routines)||row.routines}); }
    // Subió la fila COMPLETA de datos → todo confirmado: limpia claves fallidas y el flag.
    Object.keys(_udFailedKeys).forEach(k=>{delete _udFailedKeys[k];});
    _setAuthDirty(false);
    log('AVI: cambios offline sincronizados con la nube');
  }
  catch(e){ warn('AVI: reintento de sync al reconectar falló:',e&&e.message); }
}
window.addEventListener('online',_flushAuthOnline);

// Lee las respuestas que el wizard guardó ANTES de redirigir a Google (wzGoogle). Google
// no devuelve goal/level en su metadata, así que sin esto el usuario perdía lo que ya había
// contestado y caía al formulario viejo. Caduca a los 30 min para no contaminar logins futuros.
function _pendingWizard(){
  try{
    const raw=localStorage.getItem('ax_wz_pending'); if(!raw)return{};
    const p=JSON.parse(raw); if(p&&p.ts&&(Date.now()-p.ts)<1800000)return p;
  }catch(e){}
  return {};
}

// Perfil mínimo desde la metadata del usuario Auth (lo que se guardó en signUp). Para el
// registro por Google completa los huecos con lo que el wizard dejó en ax_wz_pending.
function _profileFromMeta(authUser){
  const m=(authUser&&authUser.user_metadata)||{};
  const w=_pendingWizard();
  const goal=m.goal||w.goal, level=m.level||w.level;
  return {
    name:m.name||m.full_name||w.name||((authUser&&authUser.email)||'').split('@')[0]||'Crack',
    email:authUser&&authUser.email,
    goal:goal||'Salud general', level:level||'Principiante', days:parseInt(m.days||w.days)||3,
    sex:m.sex||w.sex||null, age:m.age||w.age||null, weight:m.weight||w.weight||null, height:m.height||w.height||null, place:m.place||w.place||'gym',
    // 🔴 ESTE ERA EL ESLABÓN ROTO. El teléfono se recogía en el wizard y viajaba en la
    // metadata de la cuenta, pero esta función NO lo devolvía, así que `_provisionFreeClient`
    // leía `p.phone` = undefined y la ficha quedaba con el teléfono VACÍO. O sea: el arreglo
    // de v418 —«convierte 13 inalcanzables en alcanzables»— no guardaba nada. Probado
    // ejecutando la función el 2026-08-01. El candado estático de entonces revisaba 4 eslabones
    // y la cadena tiene 6: se le escapó justo el del medio.
    phone:m.phone||w.phone||'',
    notes:m.notes||w.notes||'',
    consent:m.consent||w.consent||null, // evidencia Habeas Data (email: metadata; Google: ax_wz_pending)
    // v743 · el canal de llegada (el registro lo deja en la metadata): sin este eslabón, el arreglo no guardaba nada,
    // la misma trampa que el teléfono de v418. `_provisionFreeClient` lo pasa por `canalRecord`.
    canal:m.canal||null,
    _complete:!!(goal&&level), // email trae estos del form; Google los toma del wizard guardado
  };
}

// Provisiona la fila de un asesorado libre nuevo: arma el cliente, genera su semana y
// crea su fila en user_data. Se usa en el 1er ingreso (registro o primer login tras confirmar).
// ── AVISO AL COACH: llegó una cuenta NUEVA (v732) ───────────────────────────────────────────
// Pedido del PO (8-nov): *«hoy no me doy cuenta si llegan nuevos usuarios»* — medido: 4 en 7 días
// sin que nada se lo dijera. Mismo canal que los avisos de limitación y de menor (push al coach),
// después de crear la fila. UNA vez por cuenta (`newAlertAt`). El texto lo arma `newAccountPush`
// (avi-core, PURA); tocarlo abre la app, y la tarjeta «Cuentas nuevas» de Inicio la muestra.
function _selfRegNewAlert(c){
  try{
    if(!c||!c.selfReg||c.newAlertAt||typeof pushToClient!=='function'||typeof newAccountPush!=='function')return false;
    c.newAlertAt=new Date().toISOString();
    const p=newAccountPush(c);
    pushToClient('_coach',p.title,p.body,{type:'newclient',tag:'avi-new-'+c.id});
    return true;
  }catch(e){ warn('AVI: aviso de cuenta nueva falló (no bloquea):',e&&e.message); return false; }
}

async function _provisionFreeClient(authUser, p){
  // 🔴 v743 · EL CANAL SOBREVIVE A LA CONFIRMACIÓN DEL CORREO (Fable, 10-nov). Quien se registra con correo dentro de
  // Threads confirma desde su correo, que abre OTRO navegador: ahí se crea la cuenta, `ax_canal` no existe y el perfil
  // y la fila del embudo (paso 10) salían sin canal. El registro lo deja en la metadata de la cuenta; aquí, si este
  // navegador no lo tiene, se repone desde ahí (pasado por la misma regla de forma y 30 días) y sigue el camino de siempre.
  try{
    if(!_canalDeLlegada() && p && p.canal && typeof canalRecord==='function'){
      const cm=canalRecord(p.canal, Date.now());
      if(cm) localStorage.setItem('ax_canal', JSON.stringify(cm));
    }
  }catch(e){}
  const complete = !!(p && p._complete); // ¿el usuario YA eligió objetivo/nivel? (registro por correo)
  const rec={
    id:authUser.id, name:p.name, email:authUser.email||p.email,
    goal:p.goal, level:p.level, weight:p.weight, height:p.height,
    age:p.age, sex:p.sex, activityFactor:1.55, days:p.days, place:p.place,
    // phone: llega del wizard (ya normalizado por waPhone). Antes iba vacío a la fuerza y por eso
    // los 13 auto-registrados eran inalcanzables: sin push y sin número, no había CÓMO escribirles.
    notes:(p&&p.notes)||'', phone:(p&&p.phone)||'', selfReg:true, tier:'libre', routines:[],
    consent:p.consent||null, // prueba de autorización (fecha + versión de los textos legales)
    // v699 · por qué canal llegó (Instagram, TikTok, una recomendación…), si llegó por un enlace con canal.
    // Sin dato no se inventa: queda null y la ficha no dice nada.
    canal:_canalDeLlegada(),
    needsProfile:false, // (vestigial) la pantalla vieja "Cuéntanos de ti" fue eliminada 2026-06-09
    createdAt:new Date().toISOString(), updatedAt:new Date().toISOString(),
  };
  // v734 · su mes de AVI PRO de bienvenida (decisión del PO, 8-nov): cuenta desde el alta y se apaga sola.
  if(typeof proTrialUntilFrom==='function') rec.proTrialUntil=proTrialUntilFrom(rec.createdAt);
  // v728 · la nota que escribió al registrarse ya trae su fecha: su plazo de revisión cuenta desde HOY.
  if(typeof limitReviewStamp==='function') rec.limitReviewedAt=limitReviewStamp('',rec.notes,null,rec.createdAt);
  rec.coach_id=COACH_UID; // modelo de un solo coach: todo self-registro entra al pipeline del coach
  _applyAuthClientDB(rec,{}); // colecciones vacías (usuario nuevo)
  // Siempre auto-generamos la semana (con defaults si faltara algún dato) — ya no hay 2ª pantalla
  // "Cuéntanos de ti". El wizard premium ya recoge el perfil; el usuario puede regenerar desde Rutinas.
  let _genRes=null;
  try{ _genRes=_autoGenerateWeek(rec); }catch(e){ warn('AVI: auto-generación falló (no bloquea):',e&&e.message); }
  // coachId=COACH_UID → la fila es visible para el coach por RLS (ve TODOS los registros como leads,
  // con tag 🆓 Libre o 🙋 Quiere coach). El usuario sigue tier:'libre' (premium bloqueado hasta convertir).
  try{ await UD.createFromClient(rec,{role:'client',coachId:COACH_UID}); }
  catch(e){ warn('AVI: crear fila user_data falló:',e&&e.message); }
  // El aviso de limitación va DESPUÉS de crear la fila: escribe en `ax_m`/`ax_c` de esta persona,
  // y sin fila esa escritura no tiene dónde caer.
  _selfRegLimAlert(rec,_genRes);
  _selfRegMinorAlert(rec);
  _selfRegNewAlert(rec);
  // R22 · la cuenta quedó lista: 8 contra 10 dice cuántos se pierden en el correo. ANTES de soltar el canal:
  // `_wzFunnel` lo lee de ahí, y después ya no está (lo cazó Julián).
  _wzFunnel(10);
  // El canal ya quedó en SU perfil: se suelta, para no atribuírselo a otra cuenta creada en este aparato.
  try{ localStorage.removeItem('ax_canal'); }catch(e){}
  return rec;
}

// v699 · Lo que `index.html` guardó al llegar, pasado por la regla de avi-core (forma y 30 días).
function _canalDeLlegada(){
  try{
    if(typeof canalRecord!=='function') return null;
    return canalRecord(JSON.parse(localStorage.getItem('ax_canal')||'null'), Date.now());
  }catch(e){ return null; }
}


// Reveal del plan — pantalla cumbre tras el registro. Construye la semana REAL desde
// client.routines + el resumen del wizard. onContinue (opcional) corre al tocar "Ver mi plan".
const _RV_DAY={'Lunes':'LUN','Martes':'MAR','Miércoles':'MIÉ','Miercoles':'MIÉ','Jueves':'JUE','Viernes':'VIE','Sábado':'SÁB','Sabado':'SÁB','Domingo':'DOM'};
const _RV_PAL=['#10E0A0','#F2C94C','#5FE3D0','#FF8A5B','#A8E060','#7FD1A8'];
function showPlanReveal(client, onContinue){
  try{
    const g=id=>document.getElementById(id);
    const first=esc(((client.name||'Crack').trim().split(/\s+/)[0])||'Crack');
    g('rv-title').innerHTML=first+', ya armamos tu <b>semana</b>.';
    const placeLbl={gym:'Gym',casa:'Casa',corporal:'Peso corporal',parque:'Parque'}[client.place]||'Gym';
    const placeIc={gym:'i-dumbbell',casa:'i-home',corporal:'i-body',parque:'i-tree'}[client.place]||'i-dumbbell';
    const goalIc={'Perder grasa':'i-fire','Ganar músculo':'i-muscle','Recomposición':'i-recomp','Fuerza':'i-barbell','Resistencia':'i-pulse','Salud general':'i-leaf'}[client.goal]||'i-muscle';
    const stats=[['i-cal',(client.days||3)+' días'],[placeIc,placeLbl],[goalIc,client.goal||'']];
    g('rv-stats').innerHTML=stats.map(s=>`<span class="rv-stat"><svg class="ic"><use href="#${s[0]}"/></svg>${esc(String(s[1]))}</span>`).join('');
    const rts=client.routines||[];
    g('rv-days').innerHTML=rts.map((r,i)=>{
      const c=_RV_PAL[i%_RV_PAL.length];
      const dd=_RV_DAY[r.day]||String(r.day||'').slice(0,3).toUpperCase()||('D'+(i+1));
      const mus=[];(r.exercises||[]).forEach(e=>{if(e.muscle&&mus.indexOf(e.muscle)<0)mus.push(e.muscle);});
      const musTxt=mus.slice(0,3).join(' · ')||'Entrenamiento';
      return `<div class="rv-day" style="--c:${c};animation-delay:${(0.6+i*0.1).toFixed(2)}s"><span class="dchip">${esc(dd)}</span><span class="info"><div class="nm">${esc(r.name||('Día '+(i+1)))}</div><div class="mu">${esc(musTxt)}</div></span><span class="go">→</span></div>`;
    }).join('');
    // Foto de marca de fondo, según el sexo (v830, `revealPhotoFor` en avi-core): un hombre ve la de siempre; una mujer, o
    // quien no lo dijo, la mujer de pie con camiseta AVI. `window.AVI_REVEAL_PHOTO` la sigue sobreescribiendo. Sin avi-core
    // no se pinta foto (mejor fondo liso que la de otra persona).
    const ph=g('rv-photo'); const _revPhoto=window.AVI_REVEAL_PHOTO||(typeof revealPhotoFor==='function'?revealPhotoFor(client.sex):'');
    if(ph){ if(_revPhoto){ ph.style.backgroundImage='url('+_revPhoto+')'; ph.classList.add('on'); } else { ph.classList.remove('on'); } }
    const ov=g('plan-reveal');
    g('rv-btn').onclick=()=>{ ov.classList.remove('on'); if(typeof onContinue==='function'){try{onContinue();}catch(e){}} };
    ov.classList.add('on'); ov.scrollTop=0;
  }catch(e){ warn('AVI: showPlanReveal falló:',e&&e.message); if(typeof onContinue==='function'){try{onContinue();}catch(_){}} }
}

// Entra a la app en modo auth para un usuario con sesión Supabase. Carga su fila (o la
// provisiona si es su 1er ingreso). Por ahora todos los auth users son asesorados libres;
// el rol coach se conecta en 2.2e.
async function _enterAuthSession(authUser,opts){
  AUTH_MODE=true;
  _authUid=(authUser&&authUser.id)||null;
  // Hidrata el flag dirty persistido: si la sesión anterior dejó cambios sin confirmar,
  // el reintento al reconectar (_flushAuthOnline) debe saberlo aunque arranquemos offline.
  _authDirty=_readAuthDirty(_authUid);
  // 🔴 v688 · Con la WiFi colgada, `loadOwn` esperaba a la nube SIN LÍMITE y la persona acababa en el login.
  //    Con copia local, la nube tiene BOOT_NET_MS; si no contesta, se sigue como sin red (con la copia).
  //    Si el arranque YA sabe que no hay red (`sinRed`), ni se pregunta. Sin copia local se espera como
  //    siempre: con `row` vacío este camino CREA una cuenta nueva, y eso no se decide por un tope.
  const _sinRedTope={};
  let sinRed=!!(opts&&opts.sinRed);
  const _conCopia=!!_readAuthRow(_authUid);
  let row=null;
  if(!(sinRed&&_conCopia)){
    const _r=(_conCopia&&typeof conTope==='function')?await conTope(UD.loadOwn(),(typeof bootNetWait==='function')?bootNetWait(navigator.onLine):BOOT_NET_MS,_sinRedTope):await UD.loadOwn();   // null si no hay red (loadOwn ya no lanza)
    if(_r===_sinRedTope)sinRed=true; else row=_r;
  }
  // 🔴 v693 · Sin fila y la nube SÍ contestó, pero la sesión guardada ya no está: el servidor la cerró
  //    (contraseña cambiada, cuenta borrada, «cerrar en todos»). Antes caía a la copia local «como sin red»
  //    aunque hubiera red, y la persona seguía adentro sin que nada subiera (R17 A1, caso 1). Ahora sale al
  //    login con el aviso; la copia y lo pendiente se quedan para cuando vuelva a entrar.
  if(!row&&!sinRed&&typeof authClosedByServer==='function'&&authClosedByServer({antes:authUser,contesto:true,despues:AUTH.storedUser()})){
    if(typeof _sesionCerrada==='function'){ _sesionCerrada(); return; }
  }
  // Y si la cierra MIENTRAS está adentro (con la app abierta, o al volver la red), que se entere.
  if(typeof _aviVigilarSesion==='function')_aviVigilarSesion();
  const online=!!row;
  // Sin fila desde la nube: ¿es porque no hay red? → cae al respaldo local para
  // poder entrenar offline. Si no hay respaldo tampoco, sigue el flujo normal
  // (usuario realmente nuevo → onboarding / pedir crear cuenta).
  if(!row){ const cached=_readAuthRow(_authUid); if(cached){ row=cached; log('AVI: sin red — usando respaldo local de tu fila'); } }
  // Rol coach: carga SOLO sus clientes (filas con coach_id = su uid) y abre el panel.
  if(row&&row.role==='coach'){ AUTH_ROLE='coach'; return await _enterCoachAuth(authUser,row,{sinRed:sinRed}); }
  AUTH_ROLE='client';
  // v846 · ¿Ya pasó a la app nueva? Aquí no entra: ve dónde quedó lo suyo. Sin red lo dice la seña que guardó el celular.
  // La copia del celular NO se toca: si algo se quedó sin subir, está ahí.
  const _sena=online?((row.profile&&row.profile.enAvi2)||''):app2Guardada(_authUid);
  if(online)app2Anotar(_authUid,_sena);
  if(_sena){ app2Mostrar({row:online?row:null,sena:_sena}); return; }
  let client;
  // P0-2 (auditoría 2026-07-01): si el arranque anterior dejó cambios SIN confirmar
  // (flag dirty persistido — p.ej. entrenó offline y Android mató la app antes de
  // reconectar), la fila de la nube NO trae esa sesión. Antes se aplicaba tal cual
  // y en la línea de abajo PISABA el respaldo local (pérdida silenciosa). Ahora se
  // FUSIONA respaldo local + nube (mergeAuthRow, pura y testeada: une historial/PRs/
  // mensajes/peso/medidas/fotos sin perder nada; perfil/rutinas los manda la nube)
  // y se re-sube la fila fusionada.
  let _mergedOffline=false;
  if(online && row && _readAuthDirty(_authUid)){
    const cached=_readAuthRow(_authUid);
    if(cached){
      try{
        const _nube=row;
        row=mergeAuthRow(cached,row); _mergedOffline=true; log('AVI: fusionando datos offline pendientes con la nube');
        // 🔀 v623 · `mergeAuthRow` deja el perfil de la NUBE, así que lo que se tocó sin red (un vaso
        //    de agua, un hábito) se perdía al volver. Con la base guardada se sabe qué cambió cada lado.
        const _b=(typeof _authBaseGet==='function')?_authBaseGet():null;
        if(_b&&typeof mergeOwnRow3==='function'){
          const _m=mergeOwnRow3(_b,{profile:cached.profile,routines:cached.routines},{profile:_nube.profile,routines:_nube.routines});
          row.profile=_m.profile; row.routines=_m.routines;
          if(_m.profile.prTombs&&typeof applyPrTombs==='function') row.prs=applyPrTombs(row.prs,_m.profile.prTombs).prs;
        }
        if(typeof _authBaseSet==='function') _authBaseSet({profile:_nube.profile||{},routines:Array.isArray(_nube.routines)?_nube.routines:[]});
      }
      catch(e){ warn('AVI: merge offline falló, se usa la nube tal cual:',e&&e.message); }
    }
  }
  if(row){
    client=rowToClient(row);
    // P1-1 (auditoría 2026-07-01): el gate de membresía murió con el cutover a Auth —
    // un asesorado suspendido o con plan vencido entraba normal. Mismo criterio y
    // mensajes del camino legacy (tryAutoLogin): pending/active/expiring SÍ entran.
    // v564: el plan vencido YA NO rebota aquí — entra y cae en AVI FREE (`premiumLocked`).
    // Solo el suspendido a mano sigue sin pasar, y por eso el mensaje ya no se bifurca.
    if(!MS.canLogin(client)){
      try{ await AUTH.signOut(); }catch(e){}
      AUTH_MODE=false; _authUid=null;
      showScreen('s-login');
      const cta=document.getElementById('cin-cta'),card=document.getElementById('cin-card');
      if(cta)cta.style.display='none'; if(typeof cinFormMode==='function')cinFormMode(true); if(card)card.style.display='block';
      const er=document.getElementById('lerr');
      if(er){ er.textContent = 'Tu acceso está pausado. Escríbele a tu coach para reactivarlo 🟡'; er.classList.add('on'); }
      return;
    }
    _applyAuthClientDB(client,{
      history:row.history, prs:row.prs, bodyweight:row.bodyweight,
      medidas:row.medidas, nutrition:row.nutrition, photos:row.photos, msgs:row.msgs,
    });
    if(online) _cacheAuthRow(_authUid,row); // refresca el respaldo con lo recién bajado (ya fusionado)
    // v623 · recién bajado de la nube y sin nada pendiente: esto ES la base de la próxima fusión.
    if(online&&!_mergedOffline&&typeof _authBaseSet==='function') _authBaseSet({profile:row.profile||{},routines:Array.isArray(row.routines)?row.routines:[]});
    if(_mergedOffline){ _setAuthDirty(true); _flushAuthOnline(); } // sube la fila fusionada; al confirmar limpia el flag
  } else {
    const prof=_profileFromMeta(authUser);
    if(!prof._complete){
      // Usuario NUEVO sin perfil = entró por "Iniciar sesión con Google" SIN haberse registrado
      // antes (los registros por email o por "Crear cuenta con Google" sí traen perfil/pending).
      // No creamos cuenta a la fuerza con datos por defecto: cerramos sesión y le pedimos crear
      // cuenta primero (así su rutina se arma con su objetivo/nivel/sexo/edad reales).
      // MATA AL FANTASMA AL NACER (auditoría 2026-07-01): este "Continuar con Google"
      // ya AUTO-CREÓ una cuenta auth vacía con su Gmail; si queda viva, bloquea para
      // siempre el "Conectar mi Google" de su cuenta real (identity_already_exists —
      // caso Luisa/Nayla). La edge delete-account en modo ghost la borra SOLO si no
      // tiene fila de datos (candado en el SERVIDOR — una cuenta con datos es intocable
      // por esta vía). Si falla (red caída), no bloquea: el mensaje de abajo guía y el
      // próximo intento con Google vuelve a pasar por aquí y la limpia (self-healing).
      try{
        const c=AUTH.client();
        if(c){ const r=await c.functions.invoke('delete-account',{body:{ghost:true}});
               if(r&&r.data&&r.data.ok) log('AVI: cuenta fantasma de Google limpiada');
               else warn('AVI: limpieza de fantasma no aplicó:',JSON.stringify((r&&r.data)||(r&&r.error&&r.error.message)||'')); }
      }catch(e){ warn('AVI: limpieza de cuenta fantasma falló (self-healing al próximo intento):',e&&e.message); }
      try{ await AUTH.signOut(); }catch(e){}
      AUTH_MODE=false;
      try{localStorage.removeItem('ax_wz_pending');}catch(e){}
      showScreen('s-login');
      const er=document.getElementById('lerr');
      // OJO (auditoría 2026-07-01): a este punto llegan también asesoradas a las que el
      // coach YA les creó cuenta (correo+clave) pero que tocaron "Continuar con Google".
      // Ese toque auto-crea una cuenta vacía con su Gmail que luego BLOQUEA el
      // "Conectar mi Google" del Perfil (identity_already_exists). El mensaje las
      // redirige al camino correcto: entrar con correo y clave.
      if(er){ er.textContent='Ese Google no tiene cuenta en AVI. Si tu coach ya te creó una, entra con tu correo y clave (Google se conecta después, desde Ajustes en tu Perfil). Si eres nuevo, toca “Crear cuenta”.'; er.classList.add('on'); }
      toast('Entra con tu correo y clave, o crea tu cuenta. 👇');
      return;
    }
    client=await _provisionFreeClient(authUser,prof);
  }
  try{localStorage.removeItem('ax_wz_pending');}catch(e){} // ya consumido (o usuario existente)
  CUR.loggedAs='client'; CUR.clientId=client.id;
  showScreen('s-client');
  initClientView(client);
  startMsgPolling();
  abrirDeAviso('client');   // el aviso de un mensaje del coach con la app cerrada abre su chat
  // v650 · sus fotos de progreso viejas (base64 o enlace público) se mudan al bucket privado.
  setTimeout(()=>{ if(typeof migrateProgressPhotosPrivate==='function')migrateProgressPhotosPrivate(); },4000);
  // Push: el registro vivía SOLO en tryAutoLogin (camino legacy) → desde el cutover a auth
  // NINGÚN dispositivo se re-registraba y los envíos dirigidos (chat) no encontraban
  // suscripción (última fila: 2026-06-02, cazado en auditoría 2026-07-06). Mismo patrón
  // que el camino legacy: espera 4s para no competir con el arranque.
  setTimeout(()=>{
    try{
      const _plan=pushPlanFromRoutines(client.routines);
      _pushCtx={clientId:client.id,days:_plan.days,shifts:Object.keys(_plan.shift).length?_plan.shift:null};
      // Con permiso ya dado: self-heal FORZADO (v320 — el no-forzado no re-insertaba la fila
      // muerta del cutover; CERO asesorados suscritos en 40+ días). Sin pedir aún ('default'):
      // tarjeta amable en "Hoy" — auditoría 2026-07-07: nadie le pedía el permiso al asesorado.
      if(typeof Notification!=='undefined'&&Notification.permission==='granted'){
        if(typeof ensureClientPush==='function')ensureClientPush();
      } else { renderPushNudge(); }
    }catch(_e){}
  },4000);
  // Registro nuevo con semana ya generada → Reveal del plan (la app queda lista detrás).
  if(!row && client.selfReg && client.routines && client.routines.length){ showPlanReveal(client); }
  return client;
}

// Coach en modo auth: trae sus clientes (RLS filtra por coach_id) y los carga al DB.
// 2.2e-1 = solo lectura/visualización; la escritura del coach (convertir/editar/chat)
// se conecta en 2.2e-2 (por ahora _persistAuthUser la difiere en rol coach).
// Carga las filas de los clientes del coach al DB (reusado al entrar y al volver de "Mi entrenamiento").
// Clientes cuyas colecciones pesadas ya se trajeron en esta sesión (cache del lazy-load).
let _heavyLoaded={};
// Caché local de la lista de asesorados del coach (sin colecciones pesadas) → para que el
// panel no aparezca VACÍO si el coach lo abre sin red. Auditoría 2026-06-21.
function _coachCacheKey(){ return 'ax_coachcache_'+(_authUid||'x'); }
function _cacheCoachClients(rows){ try{ localStorage.setItem(_coachCacheKey(),JSON.stringify(rows)); }catch(e){} }
function _readCoachCache(){ try{ const r=localStorage.getItem(_coachCacheKey()); return r?JSON.parse(r):null; }catch(e){ return null; } }

// ── Cola de ALTAS PENDIENTES (#8 auditoría 2026-06-30) ──────────────────────────────────────
// Si el coach crea un asesorado SIN conexión (o la edge coach-create-client falla), su cuenta
// de acceso no se provisiona y antes el cliente quedaba SOLO en memoria → al recargar
// _hydrateCoachFromRows (que reemplaza DB.clients con las filas de la nube) lo borraba. Lo
// guardamos en una cola local por coach y: (1) lo re-inyectamos en DB.clients al hidratar (no se
// pierde), (2) reintentamos provisionar al reconectar y al cargar el panel. Guarda la clave en
// claro porque la edge la necesita para crear la cuenta; es el dispositivo del coach y la entrada
// se BORRA en cuanto se provisiona (self-healing por email si quedó alguna huérfana).
function _pendingKey(){ return 'ax_coachpending_'+(_authUid||'x'); }
function _readPending(){ try{ const r=localStorage.getItem(_pendingKey()); return r?JSON.parse(r):[]; }catch(e){ return []; } }
function _writePending(list){ try{ localStorage.setItem(_pendingKey(),JSON.stringify(list||[])); }catch(e){} }
function _addPending(client,rawPass){
  if(!client)return;
  const em=(client.email||'').toLowerCase();
  const list=_readPending().filter(p=>p.client.id!==client.id && (p.client.email||'').toLowerCase()!==em);
  list.push({client:{...client}, pass:rawPass, ts:Date.now()});
  _writePending(list);
}
function _removePending(client){
  if(!client)return;
  const id=client.id, em=(client.email||'').toLowerCase();
  _writePending(_readPending().filter(p=> p.client.id!==id && (p.client.email||'').toLowerCase()!==em));
}
// Re-inyecta en DB.clients las altas pendientes que aún no están (por id o email) → sobreviven
// a la recarga aunque la nube todavía no las tenga. Llamado dentro de _hydrateCoachFromRows.
function _mergePendingIntoDB(){
  const pend=_readPending(); if(!pend.length)return;
  pend.forEach(p=>{
    const c=p.client; if(!c)return;
    const em=(c.email||'').toLowerCase();
    const exists=(DB.clients||[]).some(x=>x.id===c.id||(em&&(x.email||'').toLowerCase()===em));
    if(exists)return;
    DB.clients.push(c);
    const id=c.id;
    DB.history[id]=DB.history[id]||[]; DB.msgs[id]=DB.msgs[id]||[];
    DB.bodyweight[id]=DB.bodyweight[id]||[]; DB.prs[id]=DB.prs[id]||{};
    DB.medidas[id]=DB.medidas[id]||[]; DB.nutrition[id]=DB.nutrition[id]||{}; DB.photos[id]=DB.photos[id]||[];
  });
}
// Reintenta provisionar las altas pendientes (al reconectar / al cargar el panel). Idempotente:
// si una ya quedó con cuenta real (uuid), solo limpia la cola.
async function _flushPendingClients(){
  if(!AUTH_MODE||AUTH_ROLE!=='coach'||!AUTH.ready())return;
  const list=_readPending(); if(!list.length)return;
  for(const p of list){
    const em=(p.client.email||'').toLowerCase();
    const inDb=(DB.clients||[]).find(c=>c.id===p.client.id||(em&&(c.email||'').toLowerCase()===em));
    if(inDb && _isAuthId(inDb.id)){ _removePending(p.client); continue; } // ya provisionado
    const target=inDb||p.client;
    // r=string → provisionado; r=false → rechazo permanente (correo en uso): se saca de la cola
    // para no reintentar en vano; r=null → transitorio: sigue en cola.
    try{ const r=await _provisionClientAccount(target,p.pass); if(r||r===false) _removePending(p.client); }
    catch(e){ warn('AVI: reintento de alta pendiente falló (sigue en cola):',e&&e.message); }
  }
}
window.addEventListener('online',()=>{ _flushPendingClients(); });

// ══════════════════════════════════════════════════════════════════════
// LO QUE EL COACH ESCRIBE Y LA NUBE NO CONFIRMÓ (v588) — hallazgo D1-2
// ──────────────────────────────────────────────────────────────────────
// El alta de un asesorado sin red YA tenía cola desde la auditoría de junio
// (`_addPending`/`_flushPendingClients`). Lo que el coach ESCRIBE, no: `_persistCoachWrite`
// solo hacía `warn()` y en modo auth nada suyo se espeja a localStorage, así que el mensaje
// desaparecía al recargar mientras la app decía «Mensaje enviado». Misma medicina, misma forma.
// Las reglas del reintento (fusionar `msgs`, no pisar lo que cambió después) viven en avi-core.
function _cwqKey(){ return 'ax_cwq_'+(_authUid||'anon'); }
function _cwqRead(){ try{ const r=localStorage.getItem(_cwqKey()); const l=r?JSON.parse(r):[]; return Array.isArray(l)?l:[]; }catch(e){ return []; } }
function _cwqWrite(list){ try{ localStorage.setItem(_cwqKey(),JSON.stringify(list||[])); }catch(e){ warn('AVI: no cabe la cola de pendientes:',e&&e.message); } }
function _cwqAdd(col,id,val,nombre,base){
  const c=(DB.clients||[]).find(x=>x.id===id);
  // v672 · `base` = lo que la nube tenía confirmado ANTES de este cambio (`_coachSnap`). Se guarda su
  //    HUELLA: al reintentar, si esa columna sigue igual, nadie más la tocó y se reenvía aunque la fila
  //    se haya movido por otra cosa (el «visto»). Ver `coachQueueVerdict`.
  let baseHash=null;
  if(typeof base==='string'&&typeof coachColHash==='function'){ try{ baseHash=coachColHash(JSON.parse(base)); }catch(e){ baseHash=null; } }
  const r=coachQueuePut(_cwqRead(),{col:col,id:id,name:nombre||(c&&c.name)||'Asesorado',val:val,ts:Date.now(),baseHash:baseHash});
  _cwqWrite(r.list); _setAuthDirty(true); _renderCoachSync();
  return r.tooBig;
}
// ── LOS AJUSTES DEL COACH TAMBIÉN VAN A LA COLA (v616) ────────────────────────
// 🔴 `_persistCoachWrite` ganó su cola en v588 y la rama de `coach_settings` se quedó FUERA: al
//    fallar solo hacía `warn()` + `_setAuthDirty(true)`… y esa bandera NADIE la lee cuando el rol
//    es coach — `_enterCoachAuth` devuelve ANTES del bloque que la consume. O sea, pérdida
//    silenciosa de lo que él edita de SÍ MISMO: su número de Nequi, su nombre, su sitio, sus
//    ejercicios propios y la BIBLIOTECA de ejercicios, que es justo lo que v608 acaba de dejarle
//    editar. Y no da error: localStorage se queda con el valor, así que la app le dice que guardó.
// 🔒 Se DELEGA en la cola de v588 (misma forma, mismo aviso, mismo reintento al reconectar), no
//    se copia: dos definiciones de «lo que falta por subir» serían dos avisos que se contradicen.
//    Solo aporta su identidad (`cs:<clave corta>`, una entrada por ajuste para que cambiar el
//    Nequi no borre de la cola la biblioteca) y su forma de escritura (el patch del servidor).
const _CS_NOMBRE={e:'biblioteca de ejercicios',nequi:'número de Nequi',cn:'tu nombre',
  ce:'ejercicios propios',site:'tu sitio web',mr:'chats leídos',ld:'leads atendidos',mc:'chats eliminados',qr:'respuestas guardadas'};
function _cwqSettingId(){ return _authUid||'coach'; }
function _cwqAddSetting(short,val){ return _cwqAdd('cs:'+short,_cwqSettingId(),val,'Tus ajustes'); }
function _cwqDropSetting(short){ _cwqDrop('cs:'+short,_cwqSettingId()); }
function _cwqDrop(col,id){
  const antes=_cwqRead(); const desp=antes.filter(x=>!(x&&x.col===col&&x.id===id));
  if(desp.length===antes.length)return;
  _cwqWrite(desp); if(!desp.length)_setAuthDirty(false); _renderCoachSync();
}
// Eliminar la ficha se lleva lo que quedara pendiente PARA esa persona. No es descartar en
// silencio: el coach acaba de confirmar que se borran todos sus datos. Sin esto, cada borrado
// deja un pendiente que apunta a una fila que él mismo mandó borrar — y que por tanto NUNCA se
// va a poder escribir (el aviso clavado que reportó el PO el 14-sep).
function _cwqDropClient(id){
  const antes=_cwqRead(); const desp=coachQueueDropClient(antes,id);
  if(desp.length===antes.length)return;
  _cwqWrite(desp); if(!desp.length)_setAuthDirty(false); _renderCoachSync();
}
// Una entrada HUÉRFANA (su fila ya no existe, o la RLS dejó de dejármela ver) no se borra sola:
// se MARCA para dejar de reintentarla y que el aviso pueda decir la verdad. La descarta el coach.
function _cwqMarkOrphan(col,id){
  const l=_cwqRead(); const e=l.find(x=>x&&x.col===col&&x.id===id);
  if(!e||e.huerfana)return;
  e.huerfana=true; _cwqWrite(l);
}
// v620 · RETENIDA = la nube tiene algo más nuevo y no se pisa (regla v588). Hasta v619 eso no
// tenía salida: el aviso decía «vuelve a hacerlo desde la ficha» y se quedaba ahí para siempre —
// el caso real fue el de una asesorada que usa la app todos los días, así que su fila SIEMPRE es
// más nueva que cualquier pendiente viejo. Se marca para que el coach la pueda soltar, igual que
// la huérfana. Quien decide quedarse con lo de la nube es él, no la app.
function _cwqMarkHeld(col,id){
  const l=_cwqRead(); const e=l.find(x=>x&&x.col===col&&x.id===id);
  if(!e||e.retenida)return;
  e.retenida=true; _cwqWrite(l);
}
function _cwqDescartable(x){ return !!(x&&(x.huerfana||x.retenida||x.tooBig)); }
// ¿Este mensaje concreto está esperando en la cola? (para pintarlo «sin enviar» en el hilo)
// 🔴 La cola guarda el HILO ENTERO (es lo que se sube), así que preguntar «¿está en el payload?»
// marca «sin enviar» también los mensajes que la nube ya tiene — se vio MIRANDO la captura, no
// midiendo: la aserción de que el texto aparecía salía verde con todo el hilo marcado.
// Lo que de verdad falta por subir es lo que no está en `_coachSnap`, que es la última versión
// que la nube CONFIRMÓ (se pone al hidratar y en cada escritura buena).
function _cwqHasMsg(clientId,date){
  const e=_cwqRead().find(x=>x&&x.col==='msgs'&&x.id===clientId);
  if(!e||!Array.isArray(e.val)||!e.val.some(m=>m&&m.date===date))return false;
  let conf=[]; try{ conf=JSON.parse((typeof _coachSnap!=='undefined'&&_coachSnap['ax_m:'+clientId])||'[]')||[]; }catch(err){ conf=[]; }
  return !conf.some(m=>m&&m.date===date);
}
// Columnas que hay que LEER de la nube para decidir el reintento de esta entrada.
function _cwqSelect(col){ return col==='ax_c' ? 'profile,routines' : col; }

// Reintenta las escrituras que quedaron pendientes. Devuelve {ok, held, fail}:
//   ok   = subidas · held = NO se pisan (la nube tiene algo más nuevo, o no cabía el payload)
//   fail = no se pudo hablar con la nube (siguen en cola)
// 🔒 `held` NO se descarta: se queda en la cola y el coach lo ve, porque quien decide pisar el
// trabajo de otro es él y no la app.
async function _flushCoachWrites(){
  if(!AUTH_MODE||AUTH_ROLE!=='coach'||!AUTH.ready())return {ok:0,held:0,fail:0,orphan:0};
  const list=_cwqRead(); if(!list.length)return {ok:0,held:0,fail:0,orphan:0};
  let ok=0,held=0,fail=0,orphan=0;
  for(const e of list){
    if(!e||!e.col||!e.id){ continue; }
    if(e.huerfana){ orphan++; continue; }   // ya se preguntó: su fila no está. No se reintenta.
    if(e.tooBig){ _cwqMarkHeld(e.col,e.id); held++; continue; }
    // Un ajuste del coach vive en SU fila y se escribe con el patch del servidor (jamás con un
    // upsert de la columna entera: ahí adentro está la biblioteca, 240 KB — lección v589).
    if(String(e.col).indexOf('cs:')===0){
      try{
        const lec=await UD.readClientCol(_authUid,'coach_settings');
        const _cs=lec&&lec.row&&lec.row.coach_settings;
        const v=coachQueueVerdict(e,{estado:(lec&&lec.estado)||'mudo',updatedAt:lec&&lec.row&&lec.row.updated_at,
          valor:(_cs&&typeof _cs==='object')?_cs[e.col.slice(3)]:undefined});
        if(v==='mudo'){ fail++; continue; }
        if(v==='huerfana'){ _cwqMarkOrphan(e.col,e.id); orphan++; continue; }
        if(v==='igual'){ _cwqDrop(e.col,e.id); ok++; continue; }
        if(v!=='subir'){ _cwqMarkHeld(e.col,e.id); held++; continue; }
        const patch={}; patch[e.col.slice(3)]=e.val;
        await UD.patchCoachSettings(patch);
        _cwqDrop(e.col,e.id); ok++;
      }catch(err){ fail++; warn('AVI: reintento de ajustes del coach falló ('+e.col+'):',err&&err.message); }
      continue;
    }
    const esMio=(e.id===SELF_CLIENT_ID);
    try{
      const lec=await UD.readClientCol(esMio?_authUid:e.id,_cwqSelect(e.col));
      const fila=lec&&lec.row;
      // La decisión es PURA y vive en avi-core: aquí solo se obedece.
      const _valNube=!fila?undefined:(e.col==='ax_c'?{profile:fila.profile||{},routines:fila.routines||[]}:fila[e.col]);
      const v=coachQueueVerdict(e,{estado:(lec&&lec.estado)||'mudo',updatedAt:fila&&fila.updated_at,valor:_valNube});
      if(v==='mudo'){ fail++; continue; }                  // no se pudo preguntar → sigue en cola
      if(v==='huerfana'){ _cwqMarkOrphan(e.col,e.id); orphan++; continue; }
      if(v==='igual'){ _cwqDrop(e.col,e.id); ok++; continue; }   // la nube ya lo tiene: nada pendiente
      // 🔀 v817 · Historial, récords, peso, medidas y fotos se UNEN con lo que la nube tiene ahora (abajo):
      //    reenviarlos ya no puede pisar lo de la persona, así que no hace falta retenerlos por si acaso
      //    (la retención dependía del reloj del teléfono de ella, que puede estar atrasado).
      const _unible=e.col!=='msgs'&&typeof unirColumnaAlEscribir==='function'&&COLS_UNIBLES.indexOf(e.col)>=0;
      if(v!=='subir'&&!(_unible&&v==='retener')){ _cwqMarkHeld(e.col,e.id); held++; continue; }
      if(e.col==='msgs'){
        // Fusión por unión: nunca pisa lo que el asesorado escribió desde su teléfono.
        const fus=mergeCoachMsgs(fila.msgs||[],e.val||[]);
        if(esMio) await UD.upsertOwn({msgs:fus}); else await UD.updateClientRow(e.id,{msgs:fus});
        if(DB.msgs) DB.msgs[e.id]=fus;
      } else if(e.col==='ax_c'){
        const patch={profile:(e.val&&e.val.profile)||{},routines:(e.val&&e.val.routines)||[]};
        // 🪦 v621 · lo encolado es una foto VIEJA del perfil: se le unen las lápidas que la nube ya
        //    tiene (vienen en la fila recién leída, sin otra consulta).
        if(typeof foldPrTombs==='function') patch.profile=foldPrTombs(patch.profile,fila.profile&&fila.profile.prTombs,null).profile;
        if(esMio) await UD.upsertOwn(patch); else await UD.updateClientRow(e.id,patch);
      } else {
        const patch={};
        if(_unible){
          const _cl=(DB.clients||[]).find(x=>x&&x.id===e.id);
          patch[e.col]=unirColumnaAlEscribir(e.col,e.val,fila[e.col],_cl&&_cl.prTombs);
          if(DB[e.col])DB[e.col][e.id]=patch[e.col];
        } else patch[e.col]=e.val;
        if(esMio) await UD.upsertOwn(patch); else await UD.updateClientRow(e.id,patch);
      }
      _cwqDrop(e.col,e.id); ok++;
    }catch(err){
      // v846 · lo suyo, con su entrenamiento ya en la app nueva: la base no lo va a recibir nunca, reintentarlo dejaría el aviso clavado.
      if(esMio&&esEnAvi2(err)){ _cwqDrop(e.col,e.id); continue; }
      fail++; warn('AVI: reintento de escritura del coach falló ('+e.col+'):',err&&err.message); }
  }
  _renderCoachSync();
  return {ok,held,fail,orphan};
}
window.addEventListener('online',()=>{ _flushCoachWrites(); });

// El aviso de la barra: mientras haya algo sin guardar, se VE. Un fallo silencioso es el
// defecto que esta versión mata, así que la señal no puede vivir solo en la consola.
function _renderCoachSync(){
  const el=document.getElementById('coach-sync'); if(!el)return;
  const list=_cwqRead();
  if(!list.length||AUTH_ROLE!=='coach'){ el.style.display='none'; _cwqArmed=false; return; }
  const n=list.length;
  el.style.display='';
  // Armado = ya se preguntó y esas filas no están; el siguiente toque las suelta. Se DICE con el
  // nombre por delante, porque en un celular no hay `title` que alguien pueda leer.
  if(_cwqArmed){
    const hu=list.filter(_cwqDescartable);
    el.textContent='🗑️ Descartar '+(hu.length===1?('el de '+_cwqCorto(hu[0].name)):(hu.length+' cambios'));
    el.title='No se pueden subir: '+hu.map(x=>x.name).join(' · ')+' — toca para descartarlos';
    return;
  }
  el.textContent='⚠️ '+n+' sin guardar';
  el.title='Sin guardar: '+list.map(x=>x.name+' · '+_cwqLabel(x.col)).join(' · ')+' — toca para reintentar';
}
function _cwqCorto(n){ const t=String(n||'Asesorado').trim().split(/\s+/)[0]; return t.length>14?t.slice(0,13)+'…':t; }
function _cwqLabel(col){
  // Un ajuste se nombra por lo que ES para él («número de Nequi»), nunca por su clave corta.
  if(String(col).indexOf('cs:')===0) return _CS_NOMBRE[col.slice(3)]||'ajustes';
  return {msgs:'mensajes',ax_c:'plan y ficha',history:'entrenos',prs:'récords',bodyweight:'peso',
    medidas:'medidas',nutrition:'nutrición',photos:'fotos'}[col]||col;
}
// Reintento a mano (el coach toca el aviso). Le dice qué pasó con palabras, no con un código.
// 🔒 «Sigo sin conexión» solo se dice cuando de verdad NO SE PUDO PREGUNTAR. Antes salía
// también cuando la fila no existía, y con eso el aviso se quedaba clavado mintiendo por
// semanas — justo encima de la única señal que avisa de que algo suyo de verdad no subió.
let _cwqArmed=false,_cwqArmT=null;
function _cwqDisarm(){ _cwqArmed=false; if(_cwqArmT){clearTimeout(_cwqArmT);_cwqArmT=null;} _renderCoachSync(); }
async function coachSyncRetry(){
  // Segundo toque del descarte. Se desarma solo: un botón que se queda armado es una trampa (v568).
  if(_cwqArmed){
    const hu=_cwqRead().filter(_cwqDescartable);
    _cwqWrite(_cwqRead().filter(x=>!_cwqDescartable(x)));
    if(!_cwqRead().length)_setAuthDirty(false);
    _cwqDisarm();
    toast('✅ Listo — '+(hu.length===1?'ese cambio ya no aparece':'esos cambios ya no aparecen'));
    return;
  }
  const el=document.getElementById('coach-sync'); if(el)el.textContent='⏳ reintentando…';
  const r=await _flushCoachWrites();
  if(typeof _cchatId!=='undefined'&&_cchatId&&typeof renderCoachChatThread==='function')renderCoachChatThread(_cchatId);
  if(!_cwqRead().length){ toast('✅ Ya quedó todo guardado'); return; }
  _renderCoachSync();
  // Lo que NO se puede subir tiene salida, con el nombre por delante y un segundo toque:
  //  · huérfana (v612): la consulta SÍ llegó y esa fila ya no está.
  //  · retenida (v620): la nube tiene algo más nuevo. Antes el toast mandaba a «rehacerlo desde
  //    la ficha» y el aviso no se iba NUNCA; soltarla es quedarse con lo que ya está en la nube,
  //    que es lo que la persona ve hoy en su app.
  // No se descarta sola (regla v588: quien descarta su trabajo es él).
  if(r.orphan||r.held){
    const hu=_cwqRead().filter(_cwqDescartable);
    if(hu.length){
      // v713 · el huérfano de un id provisional NO es alguien que salió de su lista: es lo que quedó de
      //    antes de crear su cuenta. Decirle «ya no está en tu lista» sobre alguien que ve ahí mismo, no.
      const uno=hu[0], porque=uno.huerfana?(_isAuthId(uno.id)?'ya no está en tu lista':'era de antes de crear su cuenta y ya no hace falta'):'en la nube hay algo más nuevo';
      const q=hu.length===1?('El cambio de '+(uno.name||'un asesorado')+' ('+_cwqLabel(uno.col)+') no se puede guardar: '+porque)
        :(hu.length+' cambios viejos no se pueden guardar ('+hu.map(x=>_cwqCorto(x.name)).join(', ')+')');
      toast('🕓 '+q+'. Toca otra vez para descartar'+(hu.length===1?'lo':'los')+'.');
      _cwqArmed=true; _renderCoachSync();
      _cwqArmT=setTimeout(_cwqDisarm,8000);
      return;
    }
  }
  if(r.fail){ toast('📴 Sigo sin conexión — lo vuelvo a intentar al reconectar'); }
}
function _hydrateCoachFromRows(rows){
  DB.clients=rows.map(rowToClient);
  DB.history={};DB.msgs={};DB.prs={};DB.bodyweight={};DB.medidas={};DB.nutrition={};DB.photos={};
  _heavyLoaded={};
  rows.forEach(r=>{
    const id=r.user_id;
    // Lo que la lista del coach SÍ usa (viene en loadCoachClients):
    DB.history[id]   =r.history   ||[];
    DB.msgs[id]      =r.msgs      ||[];
    DB.bodyweight[id]=r.bodyweight||[];
    // Pesadas: vacías hasta abrir el cliente (_ensureClientHeavy las llena).
    DB.prs[id]={};DB.medidas[id]=[];DB.nutrition[id]={};DB.photos[id]=[];
  });
  _hydrateSelfClient(); // el coach también entrena: su fila entra como un asesorado más
  _mergePendingIntoDB(); // #8: no perder altas offline aún no provisionadas
  _arrancarDescargasProgramadas(); // v532: las que ya les tocaba, ANTES de la foto base
  _curarNivelDeLosPlanes();        // v536: ejercicios por encima del nivel en planes ya escritos
  _primeCoachSnap(); // foto base: solo se escribirá lo que el coach cambie de aquí en más
  // v588 · lo que la sesión anterior no logró subir. VA DESPUÉS de la foto base: si corriera
  // antes, el reintento cambiaría DB y `_primeCoachSnap` lo daría por ya persistido.
  _renderCoachSync(); _flushCoachWrites();
}

// 🍃 DESCARGAS PROGRAMADAS QUE YA LES TOCABA (v532). AVI es offline-first y no hay cron, así que
// una descarga con fecha futura la aplica la primera app que se abra: aquí (el coach) o la del
// propio asesorado. `applyDueDeload` es idempotente —no hace nada si ya hay una activa—, que es lo
// único que hace segura esa doble vía. Va ANTES de `_primeCoachSnap` para que el cambio entre en
// la foto base y se sincronice como cualquier edición suya.
// 🎚️ AUTO-CURA DEL NIVEL (v536). El gate se corrige HACIA ADELANTE y nunca hacia atrás: cuando un
// ejercicio se re-etiqueta (como `e92` en v513), los planes YA escritos se quedan con él. Corre en
// las DOS puertas —esta y la app del asesorado, que escribe su propia fila— porque curarlo solo
// aquí lo deja para que el teléfono lo vuelva a pisar (lección de v518). `healRoutineLevel` es
// determinista, así que las dos eligen el MISMO reemplazo y no se pelean.
// 🔴 La app NO cambia un plan en silencio: lo que cambió queda en `levelHealed` y la ficha lo dice.
function _curarNivelDeLosPlanes(){
  if(typeof healRoutineLevel!=='function')return 0;
  let n=0;
  enEstaApp(DB.clients).forEach(c=>{
    try{
      const res=healRoutineLevel(c, DB.exercises||[]);
      if(!res||!res.tocado)return;
      c.routines=res.routines;
      c.levelHealed={at:new Date().toISOString(), cambios:res.cambios.filter(x=>x.a)};
      n++;
    }catch(e){ if(typeof warn==='function')warn('AVI: cura de nivel de',c&&c.id,e&&e.message); }
  });
  if(n&&typeof sv==='function')sv('ax_c',DB.clients);
  return n;
}
function _arrancarDescargasProgramadas(){
  if(typeof applyDueDeload!=='function')return 0;
  let n=0;
  enEstaApp(DB.clients).forEach(c=>{
    try{
      const res=applyDueDeload(c,Date.now());
      if(!res)return;
      c.routines=res.routines; c.deload=res.deload; delete c.deloadPlan;
      n++;
    }catch(e){ if(typeof warn==='function')warn('AVI: descarga programada de',c&&c.id,e&&e.message); }
  });
  if(n&&typeof sv==='function')sv('ax_c',DB.clients);
  return n;
}

// ── El coach como asesorado (`_self`) ──────────────────────────────────
// Pedido del PO: «que mi perfil sea como cualquier perfil de asesorado». Su fila propia
// tiene su entrenamiento (53 sesiones medidas en producción) y el panel no lo veía.
// Se inyecta como un cliente más para que los ~200 `DB.clients.find(...)` y las
// estadísticas lo tomen sin tocarlos uno por uno.
// Va ANTES de `_primeCoachSnap` a propósito: así entra en la foto base y no se
// re-escribe solo en el primer guardado.
// ⚠️ Idempotente: se llama en las dos vías de carga (red y caché offline).
function _hydrateSelfClient(){
  try{
    const row=COACH_OWN_ROW||_readAuthRow(_authUid);
    const self=(typeof selfClientFromRow==='function')?selfClientFromRow(row):null;
    if(!self)return;                                   // coach sin fila propia → no aparece
    DB.clients=(DB.clients||[]).filter(c=>!isSelfClient(c));
    DB.clients.push(self);
    const id=SELF_CLIENT_ID;
    DB.history[id]   =Array.isArray(row.history)?row.history:[];
    // v723 · la cura de la duración del cardio va también en esta puerta: 2 de las 6 sesiones medidas son del
    // coach, y su fila no pasa por `_applyAuthClientDB` (lección de v518: curar en un solo lado no dura).
    // Como la de los récords de abajo, corre en cada arranque (es idempotente) y sube a la nube con el siguiente
    // guardado de su historial: `_primeCoachSnap` toma la foto base DESPUÉS y este `sv` no encuentra diferencia.
    const _hcSelf=(typeof healCardioDuration==='function')?healCardioDuration(DB.history[id]):{history:DB.history[id],fixed:0};
    if(_hcSelf.fixed>0){ DB.history[id]=_hcSelf.history; try{ sv('ax_hist',DB.history); log&&log('AVI: '+_hcSelf.fixed+' sesión(es) mías de cardio con la duración corregida'); }catch(_e){} }
    DB.bodyweight[id]=Array.isArray(row.bodyweight)?row.bodyweight:[];
    // v591 · el coach entrena, y 5 de los 9 récords atascados medidos son SUYOS. Su fila entra
    // por aquí y no por `_applyAuthClientDB`, así que la cura va en las DOS puertas o la mitad
    // del caso real se queda sin arreglar (lección de v518: curar en un solo lado no dura).
    const _prSelf=(row.prs&&typeof row.prs==='object')?row.prs:{};
    const _hpSelf=(typeof healStalePrs==='function')?healStalePrs(_prSelf,DB.history[id]):{prs:_prSelf,curados:[]};
    const _tbSelf=(typeof applyPrTombs==='function')?applyPrTombs(_hpSelf.prs,row.profile&&row.profile.prTombs):{prs:_hpSelf.prs,removed:0};
    DB.prs[id]       =_tbSelf.prs;
    if(_hpSelf.curados.length||_tbSelf.removed){ try{ sv('ax_pr',DB.prs); log&&log('AVI: '+_hpSelf.curados.length+' récord(s) míos atascados puestos al día'); }catch(_e){} }
    DB.medidas[id]   =Array.isArray(row.medidas)?row.medidas:[];
    DB.nutrition[id] =(row.nutrition&&typeof row.nutrition==='object')?row.nutrition:{};
    DB.photos[id]    =Array.isArray(row.photos)?row.photos:[];
    DB.msgs[id]      =[];                              // nadie se escribe a sí mismo
    _heavyLoaded[id] =true;                            // su fila ya viene completa: no hay que re-pedirla
  }catch(e){ warn('AVI: hidratar mi propio perfil falló (no bloquea el panel):',e&&e.message); }
}
async function _loadCoachClientsIntoDB(opts){
  // v688 · Al ARRANCAR, con la lista guardada, la nube tiene BOOT_NET_MS (y si ya se sabe que no hay red, ni se
  // pregunta): con la WiFi colgada el panel esperaba sin límite. Los demás llamadores esperan como siempre.
  const _cache=(opts&&opts.arranque)?_readCoachCache():null;
  const _conCopia=!!(_cache&&_cache.length);
  const rows=(_conCopia&&opts.sinRed)?null
    :(_conCopia&&typeof conTope==='function')?await conTope(UD.loadCoachClients(),(typeof bootNetWait==='function')?bootNetWait(navigator.onLine):BOOT_NET_MS,null)
    :await UD.loadCoachClients();
  if(!rows){
    // Falló la carga (sin red/auth) → NO pisar la lista; caer al caché si lo hay.
    const cached=_readCoachCache();
    if(cached&&cached.length){ _hydrateCoachFromRows(cached); toast('📴 Sin conexión — mostrando tus asesorados guardados'); }
    else if(!(DB.clients&&DB.clients.length)){ DB.clients=DB.clients||[]; }
    return;
  }
  _cacheCoachClients(rows); // refresca el respaldo local de la lista
  _hydrateCoachFromRows(rows);
  _flushPendingClients(); // #8: ya hay red → reintenta provisionar altas que quedaron en cola
}
// Trae las colecciones pesadas de un cliente la primera vez que el coach abre su detalle.
// No-op en modo legacy (blob): allí DB ya tiene todo. Idempotente por _heavyLoaded.
async function _ensureClientHeavy(id){
  if(!AUTH_MODE)return;
  if(_heavyLoaded[id])return;
  const h=await UD.loadClientHeavy(id);
  if(h){
    const _cl=(DB.clients||[]).find(x=>x.id===id);
    DB.prs[id]      =(typeof applyPrTombs==='function')?applyPrTombs(h.prs||{},_cl&&_cl.prTombs).prs:(h.prs||{});
    DB.medidas[id]  =h.medidas  ||[];
    DB.nutrition[id]=h.nutrition||{};
    DB.photos[id]   =h.photos   ||[];
  }
  _heavyLoaded[id]=true;
}

// 🔔 El aviso del celular con la app CERRADA abre la app con `?avi-chat=<id>` (mensaje) o `?avi-pedidos=1` (pedido de la tienda).
// Se lee en la entrada REAL (sesión de Supabase Auth), cuando ya se sabe quién es y su pantalla está pintada: abre el chat o la bandeja
// y limpia la URL con replaceState (sin añadir ni quitar entradas: el atrás sigue igual, y recargar no lo reabre).
// 🔴 Antes vivía en `tryAutoLogin`, que solo corre sin sesión de Auth y lee `ax_session` (nadie la escribe): nunca se ejecutaba.
function abrirDeAviso(rol){
  let chat=null, pedidos=null;
  try{
    const q=new URLSearchParams(location.search);
    chat=q.get('avi-chat'); pedidos=q.get('avi-pedidos');
    if(chat!==null||pedidos!==null){
      const u=new URL(location.href); u.searchParams.delete('avi-chat'); u.searchParams.delete('avi-pedidos');
      history.replaceState(history.state,'',u.pathname+u.search+u.hash);
    }
  }catch(_e){}
  if(chat)setTimeout(()=>{ try{ openChatFor(chat); }catch(_e){} },600);
  if(pedidos&&rol==='coach')setTimeout(()=>{ try{ if(typeof tiendaAbrirPedidos==='function')tiendaAbrirPedidos(); }catch(_e){} },900);
}
async function _enterCoachAuth(authUser, ownRow, opts){
  COACH_OWN_ROW=ownRow||null;                    // ya la cargamos aquí → "Mi entrenamiento" no re-pide red
  if(ownRow&&_authUid) _cacheAuthRow(_authUid,ownRow); // respaldo local (también sirve offline)
  // Plantillas del coach: viven en SU fila (columna `templates`). Cargarlas a DB para que el
  // cargador de plantillas las muestre. Antes no se guardaban en modo auth → se perdían al recargar.
  DB.templates = Array.isArray(ownRow&&ownRow.templates) ? ownRow.templates : (DB.templates||[]);
  // Ajustes globales del coach (ejercicios custom, Nequi, nombre/email/sitio): viven en SU fila
  // (columna `coach_settings`). Reflejarlos a localStorage para que los lectores ld()-based
  // (getCoachName/Email/Site, DB.nequi/exercises) los vean. Antes se perdían al recargar en
  // AUTH_MODE (bug #1 auditoría 2026-06-30). Guardas anti-vacío: no pisar defaults con nada.
  const _cs = ownRow && ownRow.coach_settings;
  if(_cs && typeof _cs==='object'){
    try{
      if(Array.isArray(_cs.e) && _cs.e.length){ localStorage.setItem('ax_e',JSON.stringify(_cs.e)); DB.exercises=_cs.e;
        // 🔴 La cura del entorno va TAMBIÉN aquí, no solo en el arranque: esta línea pisa
        // `DB.exercises` DESPUÉS de que corrió `healExerciseEnv`, así que sin esto el catálogo
        // del coach volvía a quedar con 91 ejercicios sin `env` —tratados como solo-gimnasio—
        // en cada sesión suya. Es idempotente: si no falta ninguno, no escribe nada.
        try{ if(typeof healExerciseEnv==='function')healExerciseEnv(); }catch(e){ warn('AVI: healExerciseEnv (coach) falló:',e&&e.message); }
      }
      if(_cs.nequi!=null){ localStorage.setItem('ax_nequi',JSON.stringify(_cs.nequi)); DB.nequi=_cs.nequi; }
      if(_cs.cn)        localStorage.setItem('ax_cn',  JSON.stringify(_cs.cn));
      if(_cs.ce)        localStorage.setItem('ax_ce',  JSON.stringify(_cs.ce));
      if(_cs.site!=null)localStorage.setItem('ax_site',JSON.stringify(_cs.site));
      // v321: estado de leído del chat sincronizado (fusiona con lo local, gana el más reciente
      // por asesorado) → los mensajes ya leídos NO reaparecen como nuevos en otro dispositivo.
      if(_cs.mr && typeof _cs.mr==='object'){
        const loc=(function(){try{return JSON.parse(localStorage.getItem('ax_msgreads')||'{}')||{};}catch(e){return {};}})();
        const merged={...loc};
        Object.keys(_cs.mr).forEach(id=>{ if(!merged[id]||new Date(_cs.mr[id])>new Date(merged[id]))merged[id]=_cs.mr[id]; });
        localStorage.setItem('ax_msgreads',JSON.stringify(merged));
      }
      // Leads ya atendidos (mismo patrón de fusión: gana la marca más reciente por asesorado)
      // → «ya lo atendí» viaja entre los dispositivos del coach y no lo revive el del asesorado.
      if(_cs.ld && typeof _cs.ld==='object'){
        const locL=(function(){try{return JSON.parse(localStorage.getItem('ax_leadsdone')||'{}')||{};}catch(e){return {};}})();
        const mergedL={...locL};
        Object.keys(_cs.ld).forEach(id=>{ if(!mergedL[id]||new Date(_cs.ld[id])>new Date(mergedL[id]))mergedL[id]=_cs.ld[id]; });
        localStorage.setItem('ax_leadsdone',JSON.stringify(mergedL));
      }
      // v645 · chats que el coach eliminó para él: gana la marca más reciente (una marca solo
      // avanza), así que un aparato con la copia vieja no le devuelve la conversación.
      // v647 · sus respuestas guardadas: la nube manda si trae una lista (vacía también es una decisión).
      if(Array.isArray(_cs.qr)) localStorage.setItem('ax_cqr',JSON.stringify(_cs.qr));
      if(_cs.mc && typeof _cs.mc==='object' && typeof chatClearMapMerge==='function'){
        localStorage.setItem('ax_msgclear',JSON.stringify(chatClearMapMerge(_coachClears(),_cs.mc)));
      }
    }catch(e){ warn('AVI: hidratar coach_settings falló (no bloquea):',e&&e.message); }
  }
  await _loadCoachClientsIntoDB({arranque:true,sinRed:!!(opts&&opts.sinRed)});
  CUR.loggedAs='coach'; CUR.clientId=null; COACH_SELF=false;
  if(typeof coachStampName==='function')coachStampName();   // v640: su nombre, en la ficha de cada asesorado
  showScreen('s-coach');
  initCoach();
  abrirDeAviso('coach');   // el aviso con la app cerrada: abre el chat o la bandeja de pedidos
  // Push del coach ('_coach'): igual que el cliente, el registro se perdió con el cutover
  // a auth (vivía solo en tryAutoLogin). Ver nota en el camino del cliente (2026-07-06).
  if(typeof Notification!=='undefined'&&Notification.permission==='granted') setTimeout(()=>{
    try{ subscribePush('_coach'); if(typeof restoreNotifications==='function')restoreNotifications(); }catch(_e){}
  },3000);
  return null;
}

// "Mi entrenamiento": el coach ve/entrena su PROPIA rutina (su fila user_data) reusando la
// vista del asesorado. COACH_SELF enruta el guardado a SU fila (no a la de un cliente).
async function openMyTraining(){
  closeDrawer(); // feedback INMEDIATO: el panel se cierra al toque, no después de la red
  // Fuente instantánea: tu fila propia ya se cargó al entrar al panel (COACH_OWN_ROW) o
  // quedó en el respaldo local. Evita el await de red que dejaba el panel "congelado".
  // Solo si no hay ninguna (caso raro) se pide a la nube, con aviso de carga.
  let row=COACH_OWN_ROW||_readAuthRow(_authUid);
  if(!row){
    toast('Cargando tu entrenamiento…');
    try{ row=await UD.loadOwn(); }catch(e){ row=null; }
  }
  if(!row){ toast('No se pudo cargar tu entrenamiento'); return; }
  COACH_OWN_ROW=row;
  COACH_SELF=true;
  if(enAppNueva(row)){ app2Mostrar({coach:true,row}); return; }   // v846
  const me=rowToClient(row);
  me.tier='premium'; // el coach tiene acceso completo en su propio entrenamiento (sin candados)
  _applyAuthClientDB(me,{history:row.history,prs:row.prs,bodyweight:row.bodyweight,medidas:row.medidas,nutrition:row.nutrition,photos:row.photos,msgs:row.msgs});
  CUR.loggedAs='client'; CUR.clientId=me.id; // vista de asesorado, pero sigue siendo el coach
  const bk=document.getElementById('coach-self-topbar-btn'); if(bk)bk.style.display='';
  showScreen('s-client');
  initClientView(me);
  // v651 · tus fotos de progreso viejas (base64 dentro de tu ficha) también pasan al bucket privado.
  setTimeout(()=>{ if(typeof migrateProgressPhotosPrivate==='function')migrateProgressPhotosPrivate(); },4000);
}
async function backToCoachPanel(){
  // Conserva las ediciones de esta sesión: re-snapshot de tu fila ANTES de recargar clientes,
  // así reabrir "Mi entrenamiento" sigue siendo instantáneo Y refleja lo recién cambiado.
  try{ const s=_snapshotAuthRow(); if(s) COACH_OWN_ROW=s; }catch(e){}
  COACH_SELF=false; CUR.clientId=null;
  const bk=document.getElementById('coach-self-topbar-btn'); if(bk)bk.style.display='none';
  await _loadCoachClientsIntoDB();
  CUR.loggedAs='coach';
  showScreen('s-coach');
  initCoach();
}

// ══════════════════════════════════════════
// WIZARD DE REGISTRO PREMIUM (modo libre)
// Maneja los 7 pasos del auto-registro. Los chips/steppers escriben en los
// controles ocultos su-* (fuente de verdad de signupClient) — la lógica de
// creación de cuenta NO cambia.
// ══════════════════════════════════════════
// ── Consentimiento Habeas Data en el registro (Ley 1581/2012) ──
// Versión de los textos legales que el usuario acepta — súbela cuando cambien los
// documentos de legal/ para que la evidencia guardada diga QUÉ versión se aceptó.
// Los textos son BORRADORES pendientes de revisión de abogado (legal/LEEME-IMPORTANTE.md);
// Camilo decidió conectarlos tal cual mientras tanto (2026-07-06).
// 2026-09-02 (v565): §C del consentimiento pasa a tener DOS caminos — el de adulto y el del
// ACUDIENTE para quien declara menos de 18. Antes la única salida era declararse mayor de edad,
// así que la app archivaba una mentira como prueba de autorización (dos menores reales la tenían).
// La versión SUBE porque el texto que la persona acepta ya no es el mismo: la evidencia guarda
// qué versión se aceptó, y dejarla igual haría que apuntara a un texto que nadie vio.
// 2026-09-05 (v574): la política gana un §10 «Qué pasa cuando eliminas tu cuenta», que declara
// dos cosas que antes no decía y que la auditoría de la app instalada destapó: que al borrar la
// cuenta se retira TAMBIÉN la tarjeta pública del progreso, y que los respaldos conservan una
// copia hasta 90 días (medido: 25 instantáneas, ventana de 83 días). Un respaldo no se puede
// editar sin romperlo, así que la ley pide declarar la ventana, no fingir que no existe.
// 🔒 Subir la versión NO re-pide consentimiento ni re-fecha el de nadie: `consentSame` compara
//    lo declarado (menor/adulto/acudiente; la edad sola no, v841), no `v`, y `consentKeep` conserva la evidencia
//    anterior. Cada quien queda apuntando al texto que de verdad aceptó.
// 2026-10-02 (v698): a pedido del responsable salen de la política y de los términos su número de cédula
// y su dirección física; queda el domicilio (Guaduas, Cundinamarca) con correo y WhatsApp. El Decreto 1377
// (art. 13) no pide la cédula; si exige una dirección física lo resuelve el abogado (notas, «Datos del responsable»).
const LEGAL_V='2026-10-10'; // v704: la ruta para eliminar la cuenta pasa por Perfil → Ajustes → Cuenta y acceso.
// v697 publicó 2026-10-01: la versión que se PUBLICA (en la app y en avientrena.com/privacidad,
// /terminos y /cookies): cubre la web, WhatsApp, pagos y lo presencial, con los datos del responsable y sin
// las notas internas que antes veía quien se registraba. Quien aceptó una versión anterior conserva la suya
// guardada; si hay que pedirles la nueva lo dice el abogado (legal/notas-para-el-abogado.md, pregunta 9).
const LEGAL_DOCS={
  politica:{file:'politica-tratamiento-datos.md',title:'Política de Tratamiento de Datos'},
  terminos:{file:'terminos-y-condiciones.md',title:'Términos y Condiciones'},
};

// Render mínimo de los .md legales (títulos, negrita, listas, citas). No es un parser
// markdown general: cubre exactamente lo que usan los documentos de legal/.
function _legalMdToHtml(md){
  const inline=s=>esc(s)
    .replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')
    .replace(/\*(.+?)\*/g,'<i>$1</i>')
    .replace(/\[(.+?)\]/g,'$1'); // enlaces placeholder [Doc] → texto plano
  const out=[]; let list=false;
  const closeList=()=>{ if(list){out.push('</ul>');list=false;} };
  String(md||'').split(/\r?\n/).forEach(ln=>{
    const t=ln.trim();
    if(/^- /.test(t)){ if(!list){out.push('<ul>');list=true;} out.push('<li>'+inline(t.slice(2))+'</li>'); return; }
    closeList();
    if(!t){ return; }
    if(/^### /.test(t)){ out.push('<h4>'+inline(t.slice(4))+'</h4>'); return; }
    if(/^## /.test(t)){ out.push('<h4>'+inline(t.slice(3))+'</h4>'); return; }
    if(/^# /.test(t)){ out.push('<h3>'+inline(t.slice(2))+'</h3>'); return; }
    if(/^> /.test(t)){ out.push('<p class="lg-quote">'+inline(t.slice(2))+'</p>'); return; }
    if(/^---+$/.test(t)){ return; }
    out.push('<p>'+inline(t)+'</p>');
  });
  closeList();
  return out.join('');
}

// Abre el visor con un documento de legal/ (links de las casillas del registro).
async function showLegalDoc(which){
  const doc=LEGAL_DOCS[which]; if(!doc)return;
  const tt=document.getElementById('legal-title'), bd=document.getElementById('legal-body');
  if(tt)tt.textContent=doc.title;
  if(bd)bd.innerHTML='Cargando…';
  om('m-legal');
  try{
    const r=await fetch('legal/'+doc.file);
    if(!r.ok)throw new Error('HTTP '+r.status);
    if(bd)bd.innerHTML=_legalMdToHtml(await r.text());
  }catch(e){
    if(bd)bd.innerHTML='<p>No se pudo cargar el documento. Revisa tu conexión e intenta de nuevo.</p>';
  }
}

// ══════════ COMUNIDAD DEL GYM (C5) — el COACH controla la membresía ══════════
// La pertenencia al directorio vive en community_gym_members, escrita SOLO por el coach
// (ni coach_id ni tier sirven: el cliente los escribe — hallazgo Fable). member_id = auth uid
// del asesorado (= DB.clients[].id en modo auth). Todo por AUTH.client() y sellado en localhost.
let _gymMembers = null;   // Set de member_ids en mi comunidad
let _gymCoachUid = null;  // mi uid (coach)
let _gymActive = null;    // A3: Set de member_ids que YA crearon su perfil de comunidad
async function openGymMgr(){
  om('m-gym');
  const body=document.getElementById('gym-mgr-body'); if(body)body.innerHTML='Cargando…';
  try{
    const cli=AUTH.client(); const u=await AUTH.getUser(); if(!cli||!u){ if(body)body.innerHTML='Conéctate para gestionar tu comunidad.'; return; }
    _gymCoachUid=u.id;
    const {data,error}=await cli.from('community_gym_members').select('member_id').eq('coach_id',u.id);
    if(error)throw error;
    _gymMembers=new Set((data||[]).map(r=>r.member_id));
    // A3: quién de mi directorio YA activó su perfil. La RLS (`cp_sel` vía `_same_community`) deja
    // al coach ver el perfil de sus miembros de gym — verificado por impersonación 2026-07-25 (los
    // 7 perfiles del gym vuelven). Falla en silencio: sin este dato el modal sigue funcionando
    // igual, solo sin las etiquetas ni el botón de invitar.
    // CLAVE: `_gymActive` queda en NULL si no se pudo leer. Un Set VACÍO diría «nadie activó» y
    // el modal ofrecería invitar a los que YA están — inventarle un estado al coach es peor que
    // no mostrarlo. null = «no sé» y la UI se calla; Set = dato real.
    await _gymLoadActive(cli);
    _renderGymMgr();
  }catch(e){ if(body)body.innerHTML='<div style="color:var(--rdt);font-size:13px">No se pudo cargar. Revisa tu conexión.</div>'; }
}
// F4: se consulta CADA VEZ que cambia el directorio, no solo al abrir el modal. Antes el Set se
// calculaba una sola vez con los miembros de ese momento: al AGREGAR a alguien que ya tenía perfil,
// su id no estaba en la consulta previa → el modal lo marcaba como «no activado» y empujaba a
// invitarlo a algo donde ya estaba.
async function _gymLoadActive(cli){
  _gymActive=null;
  try{
    const ids=_gymMembers?[..._gymMembers]:[];
    if(!ids.length){ _gymActive=new Set(); return; }
    const {data:profs,error:perr}=await cli.from('community_profiles').select('user_id').in('user_id',ids);
    if(perr)throw perr;
    _gymActive=new Set((profs||[]).map(p=>p.user_id));
  }catch(e){ _gymActive=null; } // null = «no sé» (la UI se calla); Set vacío = «nadie activó»
}
function _gymSwitch(id,on){
  return '<button class="cmty-sw'+(on?' on':'')+'" role="switch" aria-checked="'+(on?'true':'false')+'" onclick="toggleGymMember(\''+id+'\')" style="flex:0 0 auto;width:46px;height:28px;border-radius:14px;border:none;cursor:pointer;position:relative;background:'+(on?'var(--g2)':'var(--br2)')+';transition:background var(--dur,220ms) var(--ease-out,ease)"><span style="position:absolute;top:3px;left:'+(on?'21px':'3px')+';width:22px;height:22px;border-radius:50%;background:#fff;transition:left var(--dur,220ms) var(--ease-out,ease)"></span></button>';
}
// A3: etiqueta de estado por miembro. Solo tiene sentido para quien YA está en el directorio
// (a quien no está no se le invita: abriría Comunidad y no vería a nadie — mismo candado del
// "cuarto vacío" de A2). Sin el dato de perfiles (falló la consulta) no se pinta nada.
function _gymStatusHtml(id){
  if(!_gymActive||!_gymMembers||!_gymMembers.has(id)) return '';
  if(_gymActive.has(id)) return '<span style="font-size:11px;font-weight:700;color:var(--gt);background:var(--gl);padding:2px 7px;border-radius:99px">✓ Ya está</span>';
  // F6: 36px es el mínimo táctil (R1.5) y aquí importa el doble — el botón vive pegado al switch
  // que da o quita la membresía, así que un dedo impreciso cambia el directorio sin querer.
  return '<button class="btn bg bsm" style="min-height:36px;padding:0 10px;font-size:12px" onclick="gymInvite(\''+escJs(id)+'\')">Invitar</button>';
}
function _renderGymMgr(){
  const body=document.getElementById('gym-mgr-body'); if(!body||!_gymMembers)return;
  const row=(id,name,sub,status)=>'<div style="display:flex;align-items:center;gap:10px;padding:9px 2px;border-bottom:1px solid var(--br)"><div style="flex:1;min-width:0"><div style="font-weight:600;color:var(--t1);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(name)+'</div>'+(sub?'<div style="font-size:11px;color:var(--t3)">'+esc(sub)+'</div>':'')+'</div>'+(status||'')+_gymSwitch(id,_gymMembers.has(id))+'</div>';
  // A3: la cifra que le importa al coach — cuántos de su gym ya activaron. Motor puro.
  const cls=(DB.clients||[]).filter(c=>c&&c.id);
  // F5: la frase se deriva de lo que la lista REALMENTE ofrece. Con botón solo salen los
  // asesorados con fila (el coach nunca lo tiene, y un archivado ni siquiera aparece).
  let h='';
  if(_gymActive&&typeof communityGymAdoption==='function'){
    const a=communityGymAdoption([..._gymMembers],[..._gymActive],cls.map(c=>c.id));
    if(a.total){
      const hint=(typeof communityGymHint==='function')
        ? communityGymHint(a,{coachPending:!!(_gymCoachUid&&_gymMembers.has(_gymCoachUid)&&!_gymActive.has(_gymCoachUid))})
        : '';
      h+='<div style="font-size:12px;color:var(--t2);background:var(--gl);border-radius:var(--rsm);padding:9px 11px;margin-bottom:10px;line-height:1.45">'+
        '<b style="color:var(--gt)">'+a.active+' de '+a.total+'</b> ya crearon su perfil. '+esc(hint)+
      '</div>';
    }
  }
  h+=row(_gymCoachUid,'Yo (mi perfil)','Participas como uno más de tu gym','');
  if(!cls.length) h+='<div style="font-size:12px;color:var(--t3);padding:12px 0">Aún no tienes asesorados que agregar.</div>';
  cls.forEach(c=>{ h+=row(c.id, c.name||'Asesorado', '', _gymStatusHtml(c.id)); });
  body.innerHTML=h;
}

// A3: abre WhatsApp con la invitación PRELLENADA. Como en v364, el mensaje lo revisa y lo envía
// el coach — AVI nunca le escribe sola a un asesorado. `waPhone` normaliza el móvil colombiano
// (sin +57 el enlace de wa.me es inválido, bug de clase v365); sin teléfono cae a `wa.me/?text=`
// para elegir contacto, igual que el banner de compartir.
function gymInvite(memberId){
  const c=(DB.clients||[]).find(x=>x&&x.id===memberId);
  const peers=_gymActive?_gymActive.size:0;
  const msg=(typeof communityInviteMsg==='function')?communityInviteMsg(c&&c.name,peers):'';
  if(!msg)return;
  const phone=(typeof waPhone==='function')?waPhone(c&&c.phone):'';
  window.open('https://wa.me/'+(phone||'')+'?text='+encodeURIComponent(msg),'_blank');
  // F14: sin número plausible se elige el contacto a mano — y se explica por qué (un fijo de
  // Bogotá guardado sin indicativo abría chat con Malasia).
  const nota=(!phone&&typeof waPhoneNote==='function')?waPhoneNote(c&&c.phone):'';
  toast(phone?'📲 Invitación lista en WhatsApp':(nota?('📲 '+nota+' Elige el contacto.'):'📲 Elige a quién enviarle la invitación'));
}
async function toggleGymMember(memberId){
  const on=_gymMembers&&_gymMembers.has(memberId);
  if(cloudWriteSealed(location.hostname, window.AVI_ALLOW_CLOUD_WRITE)){
    // Sellado = no se ESCRIBE a la nube, pero leer sí se puede: el simulacro local debe
    // comportarse como producción, incluida la relectura de estados de F4.
    if(_gymMembers){ on?_gymMembers.delete(memberId):_gymMembers.add(memberId);
      const c=AUTH.client(); if(c) await _gymLoadActive(c);
      _renderGymMgr(); }
    return;
  }
  try{
    const cli=AUTH.client(); const u=await AUTH.getUser(); if(!cli||!u)return;
    if(on){ const {error}=await cli.from('community_gym_members').delete().eq('coach_id',u.id).eq('member_id',memberId); if(error)throw error; _gymMembers.delete(memberId); }
    else { const {error}=await cli.from('community_gym_members').insert({coach_id:u.id,member_id:memberId}); if(error)throw error; _gymMembers.add(memberId); }
    await _gymLoadActive(cli); // F4: el directorio cambió → el estado «ya activó» hay que releerlo
    _renderGymMgr();
  }catch(e){ toast('No se pudo actualizar. Intenta de nuevo.'); }
}

// Lee las casillas y arma la evidencia (o null si falta algo). La usan los DOS caminos de
// registro: email (signupClient) y Google (wzGoogle).
// v565: la 3ª casilla depende de la EDAD declarada en el paso 6 — adulto o acudiente. Aquí
// solo se leen los campos; quien manda es `consentEvidence`, que jamás firma `adulto:true`
// con una edad de menor aunque el formulario mande la casilla equivocada.
function _wzConsent(){
  const ck=id=>{const e=document.getElementById(id);return !!(e&&e.checked);};
  const val=id=>{const e=document.getElementById(id);return e?e.value:'';};
  const age=parseInt(val('su-age'));
  return consentEvidence(
    {general:ck('su-ck-general'),salud:ck('su-ck-salud'),adulto:ck('su-ck-adulto'),acudiente:ck('su-ck-acudiente')},
    LEGAL_V, null,
    {age:isFinite(age)?age:null, acudienteNombre:val('su-acu-nombre'), acudienteTel:val('su-acu-tel')}
  );
}

// Enseña la rama de consentimiento que le toca a la edad declarada, y APAGA la otra —
// dejar las dos a la vista sería pedirle a un menor que elija si miente.
function wzSyncConsentAge(){
  if(typeof consentNeedsGuardian!=='function')return;                 // guard caché vieja
  const ageEl=document.getElementById('su-age');
  const menor=consentNeedsGuardian(ageEl?parseInt(ageEl.value):null);
  const rowAd=document.getElementById('su-ck-adulto-row');
  const boxMe=document.getElementById('su-menor-box');
  // Se apaga con la clase propia, NO con `hidden`: `.wz-ck` lleva display:flex y le gana
  // al `display:none` del navegador — la casilla de adulto seguia visible para el menor.
  if(rowAd)rowAd.classList.toggle('cx-off',menor);
  if(boxMe)boxMe.classList.toggle('cx-off',!menor);
  // Desmarcar la casilla de la rama que se apaga: si alguien puso 25, marcó «soy mayor» y
  // luego corrigió a 15, esa marca no puede quedarse viva escondida.
  const off=document.getElementById(menor?'su-ck-adulto':'su-ck-acudiente');
  if(off)off.checked=false;
}

// El mensaje dice QUÉ falta, y en la rama del menor nombra al acudiente: «marca las 3
// casillas» sería una instrucción imposible para quien tiene la de adulto apagada.
function _wzConsentError(){
  const ck=id=>{const e=document.getElementById(id);return !!(e&&e.checked);};
  const ageEl=document.getElementById('su-age');
  const menor=(typeof consentNeedsGuardian==='function')&&consentNeedsGuardian(ageEl?parseInt(ageEl.value):null);
  if(!ck('su-ck-general')||!ck('su-ck-salud'))
    return 'Para crear tu cuenta acepta las dos primeras autorizaciones (la de datos de salud es la que nos deja armar tu rutina).';
  if(menor){
    const nom=document.getElementById('su-acu-nombre');
    if(!ck('su-ck-acudiente'))return 'Como eres menor de 18, marca que tu acudiente está de acuerdo.';
    if(!nom||nom.value.trim().length<2)return 'Escribe el nombre de tu acudiente para poder continuar.';
    return 'Falta el permiso de tu acudiente para crear la cuenta.';
  }
  return 'Marca la última casilla para confirmar que eres mayor de 18 años.';
}

const WZ={
  // v744 · el objetivo primero y el nombre al final (dentro de la cuenta). El paso del nombre era el 1 y ahí se iban
  // 9 de 30 (signup_funnel, 6-oct a 10-nov): teclado en el primer toque, antes de ver nada a cambio.
  steps:['wz-s-goal','wz-s-place','wz-s-level','wz-s-when','wz-s-body','wz-s-account'],
  cur:0,
  open(){
    this.cur=0;
    // limpia selecciones previas y re-aplica el día por defecto (3)
    document.querySelectorAll('#cin-signup .wz-chip.on,#cin-signup .wz-gchip.on').forEach(c=>c.classList.remove('on'));
    const d3=document.getElementById('wz-day3'); if(d3)d3.classList.add('on');
    const sd=document.getElementById('su-days'); if(sd)sd.value='3';
    // R22 · el correo vuelve a quedar plegado: quien abre el asistente otra vez empieza por Google.
    const mb=document.getElementById('su-mail-box'); if(mb)mb.classList.add('cx-off');
    const mt=document.getElementById('su-mail-toggle'); if(mt)mt.setAttribute('aria-expanded','false');
    // v744 · lesiones con botones y WhatsApp plegado: se reabren limpios, igual que los chips.
    document.querySelectorAll('#wz-lchips .wz-lchip').forEach(b=>b.setAttribute('aria-pressed','false'));
    const lo=document.getElementById('wz-lim-otra'); if(lo)lo.classList.add('cx-off');
    const pb=document.getElementById('su-phone-box'); if(pb)pb.classList.add('cx-off');
    const pt=document.getElementById('su-phone-toggle'); if(pt)pt.setAttribute('aria-expanded','false');
    this._limSync();
    this._sync();
  },
  _sync(){
    this.steps.forEach((id,i)=>{const el=document.getElementById(id);if(el)el.classList.toggle('on',i===this.cur);});
    const pct=Math.round((this.cur+1)/this.steps.length*100);
    const f=document.getElementById('wz-fill'); if(f)f.style.width=pct+'%';
    const c=document.getElementById('wz-count'); if(c)c.textContent='0'+(this.cur+1)+'/0'+this.steps.length;
    const e=document.getElementById('su-err'); if(e)e.classList.remove('on');
    const sg=document.getElementById('cin-signup'); if(sg)sg.scrollTop=0;
    _wzFunnel(this.cur+1);
    // v565: la rama de consentimiento se decide con la edad del paso 6, así que se resuelve
    // AL PINTAR el paso de la cuenta (no al teclear: puede volver atrás y corregirla).
    if(typeof wzSyncConsentAge==='function')wzSyncConsentAge();
    // v744 · «Embarazo» no se le ofrece a quien marcó «Hombre» (y si estaba marcado, se suelta).
    const em=document.querySelector('#wz-lchips [data-frase="embarazo"]');
    if(em){ const h=((document.getElementById('su-sex')||{}).value==='M'); em.classList.toggle('cx-off',h); if(h&&em.getAttribute('aria-pressed')==='true'){ em.setAttribute('aria-pressed','false'); this._limSync(); } }
    this._plan();
  },
  next(){
    if(!this._valid())return;
    if(this.cur<this.steps.length-1){this.cur++;this._sync();}
  },
  back(){
    if(this.cur===0){ // volver a la bienvenida (CTA)
      document.getElementById('cin-signup').style.display='none';
      // v571 · la 4ª puerta: al volver, la bienvenida recupera sus tarjetas y el bloque de
      // instalación. Vive en otro módulo, así que va con guarda (regla del arranque, v537).
      if(typeof cinFormMode==='function')cinFormMode(false);
      document.getElementById('cin-cta').style.display='flex';
      return;
    }
    this.cur--; this._sync();
  },
  pick(field,val,btn){
    const el=document.getElementById(field); if(el)el.value=val;
    const grp=btn.closest('[data-wzgroup]');
    if(grp)grp.querySelectorAll('.wz-chip,.wz-gchip').forEach(c=>c.classList.remove('on'));
    btn.classList.add('on');
    this._plan(); // v744 · la casilla se llena en el toque, antes de avanzar
    if(btn.dataset.adv!=='0'){ setTimeout(()=>WZ.next(),230); } // auto-avanza en selección simple
  },
  // v744 · LESIONES CON BOTONES. «Nada» suelta los demás; cualquier otro suelta «Nada»; «Otra cosa…» abre el texto.
  // Lo que queda marcado se escribe en `su-notes` (`_limSync`), el campo que leen las dos vías del registro.
  lim(btn){
    const box=document.getElementById('wz-lchips'); if(!box||!btn)return;
    const on=btn.getAttribute('aria-pressed')!=='true';
    if(btn.dataset.nada){ box.querySelectorAll('.wz-lchip').forEach(b=>b.setAttribute('aria-pressed','false')); }
    else { const n=box.querySelector('[data-nada]'); if(n)n.setAttribute('aria-pressed','false'); }
    btn.setAttribute('aria-pressed',on?'true':'false');
    const otra=box.querySelector('[data-otra]');
    const abierta=!!(otra&&otra.getAttribute('aria-pressed')==='true');
    const ob=document.getElementById('wz-lim-otra'); if(ob)ob.classList.toggle('cx-off',!abierta);
    if(btn===otra&&abierta){ const i=document.getElementById('su-notes-otra'); if(i){ try{ i.focus({preventScroll:true}); }catch(e){ i.focus(); } } }
    this._limSync();
  },
  _limSync(){
    const box=document.getElementById('wz-lchips'), out=document.getElementById('su-notes'); if(!box||!out)return;
    const frases=[...box.querySelectorAll('.wz-lchip[data-frase][aria-pressed="true"]')].map(b=>b.dataset.frase);
    if(box.querySelector('[data-otra][aria-pressed="true"]')){
      const t=((document.getElementById('su-notes-otra')||{}).value||'').trim(); if(t)frases.push(t);
    }
    out.value=frases.join(', ').slice(0,300);
  },
  // v744 · «TU SEMANA» SE ARMA EN VIVO. Solo pinta: los valores siguen en los controles ocultos (su-goal, su-place…).
  // Una casilla se llena cuando su paso tiene un chip marcado; los días, desde su paso (el 3 viene marcado de fábrica
  // y mostrarlo antes sería contestar por la persona). La semana es la de `_wzPreviewWeek`, la misma que se le arma.
  _plan(){
    try{
      const g=id=>document.getElementById(id);
      const card=g('wz-plan'); if(!card)return;
      const step=this.steps[this.cur], iw=this.steps.indexOf('wz-s-when');
      const marcado=id=>{const st=g(id);return !!(st&&st.querySelector('.wz-chip.on,.wz-gchip.on'));};
      const texto=id=>{const el=g(id);if(!el)return '';const o=el.options&&el.options[el.selectedIndex];return o?o.textContent:el.value;};
      const diasOk=this.cur>=iw;
      const nd=parseInt((g('su-days')||{}).value)||3;
      const slots=[['wz-slot-goal',marcado('wz-s-goal'),texto('su-goal')],['wz-slot-place',marcado('wz-s-place'),texto('su-place')],
        ['wz-slot-level',marcado('wz-s-level'),texto('su-level')],['wz-slot-days',diasOk,nd+' por semana']];
      let listos=0;
      slots.forEach(([id,ok,t])=>{const el=g(id);if(!el)return;el.classList.toggle('on',!!ok);const v=el.querySelector('.v');if(v)v.textContent=ok?t:'—';if(ok)listos++;});
      const modo=step==='wz-s-account'?'listo':(step==='wz-s-body'?'compacto':'armando');
      card.dataset.modo=modo;
      const rut=diasOk?_wzPreviewWeek():null;
      const idx={'Lunes':0,'Martes':1,'Miércoles':2,'Miercoles':2,'Jueves':3,'Viernes':4,'Sábado':5,'Sabado':5,'Domingo':6};
      const on=new Set((rut||[]).map(r=>idx[r.day]));
      const wk=g('wz-plan-week'); if(wk)[...wk.children].forEach((d,i)=>d.classList.toggle('on',on.has(i)));
      const k=g('wz-plan-k'), n=g('wz-plan-n');
      if(k)k.textContent=modo==='listo'?'Tu plan está listo':'Tu plan AVI';
      if(n)n.textContent=modo==='listo'?(rut?rut.length+' entrenos por semana':'Listo para empezar'):(listos?listos+' de 4 listos':'Se arma con tus respuestas');
      const dd=g('wz-plan-days');
      if(dd)dd.innerHTML=(modo==='listo'&&rut)?rut.map(r=>{
        const dia=(typeof _RV_DAY!=='undefined'&&_RV_DAY[r.day])||String(r.day||'').slice(0,3).toUpperCase();
        const nom=String(r.name||'').replace(/\s+(?:[A-Z]|\d+)$/,'');
        const ne=(r.exercises||[]).length;
        return `<div class="d"><span class="dn">${esc(dia)}</span><span class="dt">${esc(nom)}</span><span class="ds">${ne} ejercicios</span></div>`;
      }).join(''):'';
    }catch(e){}
  },
  step(field,delta,min,max){
    const el=document.getElementById(field); if(!el)return;
    let v=parseFloat(el.value);
    if(isNaN(v))v=({'su-age':25,'su-weight':70,'su-height':168}[field])||min;
    v=Math.min(max,Math.max(min,v+delta));
    el.value=(field==='su-weight')?(Math.round(v*10)/10):Math.round(v);
  },
  // R22 · el aviso vive ARRIBA del paso, y en el 7 la persona toca Google o «Crear cuenta» ABAJO: sin traerlo a la
  // vista, el botón parecía no hacer nada (lo cazó Lucas). `nearest` no mueve nada si ya se ve.
  _err(msg){ const e=document.getElementById('su-err'); if(e){e.textContent=msg;e.classList.add('on'); try{ e.scrollIntoView({block:'nearest'}); }catch(_e){} } },
  _valid(){
    // v744 · el nombre vive en el paso de la cuenta: lo piden Google y el correo antes de salir.
    if(this.steps[this.cur]==='wz-s-account'){
      const n=document.getElementById('su-name');
      if(!n||!n.value.trim()){ this._err('Escribe tu nombre para guardar tu plan'); if(n)n.focus(); return false; }
    }
    // v565 · LA EDAD DEJA DE SER OPCIONAL, y es lo único obligatorio de este paso.
    // Es el dato que DECIDE qué autorización se pide: en blanco, `consentNeedsGuardian`
    // devuelve false y un menor volvía al camino de adulto — el mismo hueco que esta
    // versión existe para cerrar, alcanzable dejando un campo vacío (aviso de Julián QA).
    // El peso y la altura SIGUEN siendo opcionales: no deciden nada legal.
    if(this.steps[this.cur]==='wz-s-body'){
      const a=document.getElementById('su-age'); const n=a?parseInt(a.value):NaN;
      if(!isFinite(n)||n<12||n>99){ this._err('Escribe tu edad para continuar — con ella sabemos qué permiso pedirte'); if(a)a.focus(); return false; }
    }
    return true;
  }
};

async function signupClient(){
  const err=document.getElementById('su-err');
  const btn=document.querySelector('#cin-signup button[onclick*="signupClient"], #cin-card button[onclick*="signupClient"]');
  const g=id=>document.getElementById(id);
  const data={
    name:g('su-name').value.trim(),
    email:g('su-email').value.trim().toLowerCase(),
    password:g('su-pass').value,
    goal:g('su-goal').value,
    place:g('su-place').value||'gym',
    level:g('su-level').value||'Principiante',
    days:parseInt(g('su-days').value)||3,
    sex:g('su-sex').value||null,
    age:parseInt(g('su-age').value)||null,
    weight:parseFloat(g('su-weight').value)||null,
    height:parseFloat(g('su-height').value)||null,
    // Normalizado YA aquí con waPhone (avi-core): un móvil colombiano sin +57 da un wa.me roto
    // — gotcha vigente del fix v365. Vacío se queda vacío: el campo es opcional.
    phone:(typeof waPhone==='function')?waPhone(g('su-phone')&&g('su-phone').value||''):'',
    // Lesiones: alimentan `parseLimitations`, que hasta hoy era código muerto para quien se
    // registraba solo. Va como texto libre, igual que las notas que escribe el coach.
    notes:(g('su-notes')&&g('su-notes').value||'').trim(),
  };
  if(!data.name&&!WZ._valid())return; // v744 · el nombre está en este paso: aviso y foco ahí
  const v=validateSignup(data,[],getCoachEmail()); // unicidad la valida Supabase Auth
  if(!v.ok){WZ._err(v.error);return;}
  const consent=_wzConsent();
  if(!consent){WZ._err(_wzConsentError());return;}
  if(!AUTH.ready()){WZ._err('Sin conexión para crear la cuenta. Revisa tu internet.');return;}
  err.classList.remove('on');
  if(btn){btn.disabled=true;}
  try{
    // 1. Crear cuenta en Supabase Auth (la contraseña la maneja Auth; el perfil va en metadata)
    const meta={name:data.name,goal:data.goal,level:data.level,days:data.days,sex:data.sex,age:data.age,weight:data.weight,height:data.height,place:data.place,phone:data.phone,notes:data.notes,selfReg:true,consent,
      // v743 · el canal viaja en la CUENTA: si confirma el correo en otro navegador, allá no existe `ax_canal`.
      canal:_canalDeLlegada()};
    let res;
    try{ res=await AUTH.signUpEmail(data.email,data.password,meta); }
    catch(e){ WZ._err('No se pudo crear la cuenta. Intenta de nuevo.');return; }
    if(res.error){
      const m=res.error.message||'';
      WZ._err(/registered|already|exists/i.test(m)?'Ya existe una cuenta con ese email. Inicia sesión.':('No se pudo crear: '+m));
      return;
    }
    const session=res.data&&res.data.session;
    const user=res.data&&res.data.user;
    // 2. Si Supabase exige confirmar correo, no hay sesión aún → provisionará en el 1er login.
    _wzFunnel(8);
    if(!session){
      err.classList.remove('on');
      toast('📧 Te enviamos un correo para confirmar tu cuenta. Confírmalo e inicia sesión.');
      return;
    }
    // 3. Hay sesión → provisionar (rutina auto-generada + fila) y entrar.
    await _enterAuthSession(user);
    toast('🎉 ¡Bienvenido a AVI! Tu rutina ya está lista.');
  } finally {
    if(btn){btn.disabled=false;}
  }
}

// El usuario llegó al paso 7 del wizard y eligió Google. signInWithOAuth nos saca de la
// página y se perderían sus respuestas, así que las guardamos primero; al volver,
// _profileFromMeta las recupera → genera su semana → Reveal nuevo (no el formulario viejo).
function wzGoogle(){
  const g=id=>{const e=document.getElementById(id);return e?e.value:'';};
  const name=(g('su-name')||'').trim();
  if(!name){ if(!WZ._valid())return; }
  // Mismo gate de consentimiento que el registro por email: sin las 3 casillas no se
  // redirige a Google (la evidencia viaja en ax_wz_pending porque OAuth nos saca de la página).
  const consent=_wzConsent();
  if(!consent){ WZ._err(_wzConsentError()); return; }
  try{
    localStorage.setItem('ax_wz_pending', JSON.stringify({
      name, goal:g('su-goal')||null, place:g('su-place')||'gym', level:g('su-level')||'Principiante',
      days:parseInt(g('su-days'))||3, sex:g('su-sex')||null,
      age:parseInt(g('su-age'))||null, weight:parseFloat(g('su-weight'))||null, height:parseFloat(g('su-height'))||null,
      // 🔴 El teléfono y las lesiones también por aquí: quien entra con Google no pasa por la
      // metadata del signup, y sin esto se perdían igual que se perdían por el otro camino.
      phone:(typeof waPhone==='function')?waPhone(g('su-phone')||''):(g('su-phone')||''),
      notes:(g('su-notes')||'').trim(),
      consent,
      ts:Date.now()
    }));
  }catch(e){}
  // R22 · la salida a Google navega fuera de la página y puede cortar la fila del paso 9 en vuelo (lo vio Julián):
  // se le dan hasta 400 ms para llegar, nunca más. Si la medición no se manda (sin red, en local), no se espera nada.
  Promise.race([_wzFunnel(9), new Promise(r=>setTimeout(r,400))]).then(()=>loginWithGoogle());
}

// R22 · El correo a un toque: Google va primero porque es el camino que termina (medido: 6 de 6
// contra 2 de 4), pero quien no tiene Gmail no puede quedarse sin salida. Abre los mismos campos
// que lee signupClient, en el sitio, y lleva el foco al correo.
// v744 · LA SEMANA QUE VE MIENTRAS SE REGISTRA ES LA QUE SE LE VA A ARMAR: la misma función (`_autoGenerateWeek`) con
// las mismas respuestas. Medido el 10-nov en el navegador, 5 perfiles × 7 personas distintas: los días, los nombres y
// la cantidad de ejercicios salen iguales para cualquier persona con las mismas respuestas (la semilla de cada cuenta no
// los cambia), y tarda entre 5 y 25 ms. Si algo falla, devuelve null y la tarjeta solo no pinta días.
function _wzPreviewWeek(){
  try{
    if(typeof _autoGenerateWeek!=='function'||typeof DB==='undefined'||!DB||!Array.isArray(DB.exercises)||!DB.exercises.length)return null;
    const g=id=>{const e=document.getElementById(id);return e?e.value:'';};
    const c={id:'wz-preview',name:'',selfReg:true,tier:'libre',goal:g('su-goal')||'Perder grasa',place:g('su-place')||'gym',
      level:g('su-level')||'Principiante',days:parseInt(g('su-days'))||3,sex:g('su-sex')||null,age:parseInt(g('su-age'))||null,
      weight:parseFloat(g('su-weight'))||null,height:parseFloat(g('su-height'))||null,notes:(g('su-notes')||'').trim(),routines:[]};
    _autoGenerateWeek(c);
    return (c.routines&&c.routines.length)?c.routines:null;
  }catch(e){ return null; }
}

// v744 · El WhatsApp va plegado en el último paso: opcional de verdad, sin pesar en la pantalla. Mismo patrón que el correo.
function wzShowPhone(){
  const box=document.getElementById('su-phone-box'), tg=document.getElementById('su-phone-toggle');
  if(box)box.classList.remove('cx-off');
  if(tg)tg.setAttribute('aria-expanded','true');
  const i=document.getElementById('su-phone'); if(i){ try{ i.focus({preventScroll:true}); }catch(e){ i.focus(); } }
}

// v744 · El consentimiento conserva su texto COMPLETO (el aprobado, sin cambiar una palabra); solo se pliega a 3 líneas.
// El lector de pantalla lo lee entero igual: el pliegue es solo visual.
function wzCkLeer(btn){
  const lab=btn&&btn.previousElementSibling; if(!lab)return;
  const ab=lab.classList.toggle('abierto');
  btn.setAttribute('aria-expanded',ab?'true':'false');
  btn.textContent=ab?'Leer menos':'Leer todo';
}

function wzShowMail(){
  const box=document.getElementById('su-mail-box');
  const tg=document.getElementById('su-mail-toggle');
  if(box)box.classList.remove('cx-off');
  if(tg)tg.setAttribute('aria-expanded','true');
  const em=document.getElementById('su-email');
  if(em){ try{ em.focus({preventScroll:true}); }catch(e){ em.focus(); } try{ em.scrollIntoView({block:'center'}); }catch(e){} }
}

// R22 · CUÁNTA GENTE LLEGA A CADA PASO DEL REGISTRO (s5_signup_funnel). Una fila por paso, UNA vez
// por carga de página, SIN NADA de la persona: la fila la arma `signupFunnelRow` (avi-core) con el
// paso, si llegó desde la web y la etiqueta del canal. No espera respuesta: medir nunca puede
// frenar un registro. Sellado en localhost como toda escritura (v298).
const _wzFunnelSent=new Set();
function _wzFunnel(paso){
  try{
    if(_wzFunnelSent.has(paso))return;
    if(typeof signupFunnelRow!=='function')return;
    if(typeof cloudWriteSealed==='function'&&cloudWriteSealed(location.hostname,window.AVI_ALLOW_CLOUD_WRITE))return;
    if(typeof AUTH==='undefined'||!AUTH.ready||!AUTH.ready())return;
    let canal=null;
    try{ const r=JSON.parse(localStorage.getItem('ax_canal')||'null'); if(r&&typeof r.c==='string')canal=r.c; }catch(e){}
    // La web manda `?origen=web` y el retorno de Google vuelve SIN la dirección: el script inline de
    // index.html lo deja en sessionStorage, que sobrevive a esa ida y vuelta en la misma pestaña. El enlace
    // de confirmación del correo abre otra pestaña y ahí se pierde: ese paso 10 cuenta como 'app'.
    let srch=location.search;
    try{ if(sessionStorage.getItem('ax_origen')==='web')srch='?origen=web'; }catch(e){}
    const row=signupFunnelRow(paso,srch,canal);
    if(!row)return;
    _wzFunnelSent.add(paso);
    return AUTH.client().from('signup_funnel').insert(row).then(()=>{},()=>{});
  }catch(e){}
}

// Regenerar la semana desde la vista del asesorado (solo modo libre).
function clientSelfGenerate(btn){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  const _aviso=regenerarAviso(regenerarMotivos(c,DB.history&&DB.history[c.id]),(typeof clientHasCoach==='function'&&clientHasCoach(c))?'client_coach':'client');
  if(!_regenDosToques(btn,_aviso,'Toca otra vez para cambiar mi semana'))return;
  try{
    const res=_autoGenerateWeek(c);
    svNow('ax_c',DB.clients);
    // Segunda puerta al mismo camino: quien declaró su limitación DESPUÉS del registro (editando
    // su perfil) entra por aquí, no por el provisionamiento. `_selfRegLimAlert` avisa una sola vez.
    _selfRegLimAlert(c,res);
    _selfRegMinorAlert(c);
    renderClientAllRoutines(c);
    toast(res.routines&&res.routines.length?'✨ ¡Tu nueva semana está lista!':'No se pudo generar, intenta de nuevo');
  }catch(e){ warn('AVI: regenerar libre falló:',e&&e.message); toast('No se pudo generar, intenta de nuevo'); }
}

// ── Invitación a Premium / coach real (solo modo libre) ──
function coachUpsellHTML(c){
  // Solo a usuarios LIBRES (tier='libre'). Antes gateaba por selfReg, así que un auto-registrado
  // YA convertido a Premium (selfReg + tier='premium') seguía viendo "Pásate a Premium" — se le
  // ofrecía algo que ya tiene. Premium/gestionados no llevan upsell. (Auditoría Camilo 2026-06-25)
  if(!c||!isFreeClient(c))return '';
  if(c.wantsCoach){
    return `<div style="background:var(--gl);border:1px solid var(--g2);border-radius:var(--r);padding:12px 14px;margin-bottom:12px;font-size:13px;color:var(--gt);line-height:1.5">✅ <b>¡Solicitud enviada!</b> Tu coach te contactará pronto para guiarte de cerca. 💪</div>`;
  }
  return `<div style="background:linear-gradient(135deg,#06402E,#0A7C5B);border-radius:var(--r);padding:14px 16px;margin-bottom:12px;color:#fff;box-shadow:0 6px 18px rgba(27,67,50,.25)">
    <div style="font-size:14px;font-weight:800;margin-bottom:4px">🌟 ¿Quieres más de AVI?</div>
    <div style="font-size:12px;opacity:.92;line-height:1.55;margin-bottom:11px">Con <b>AVI PRO</b> desbloqueas la app entera. Con un coach, además, te arma el plan y te acompaña semana a semana.</div>
    <button onclick="showPremiumUpsell()" style="width:100%;padding:11px;background:#10E0A0;color:#06231a;border:none;border-radius:10px;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer">Ver opciones →</button>
  </div>`;
}
function renderCoachUpsell(c){
  ['cn-today-upsell','cn-profile-upsell'].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=coachUpsellHTML(c);});
}
// Candado para funciones Premium: atenuado + la salida que corresponda.
// 🔴 v564 — EL CANDADO TIENE DOS PÚBLICOS, Y ANTES SOLO TENÍA UNO. Hasta v563 esto solo lo veía
// el usuario del plan libre, que NO tiene coach: por eso el botón decía «Quiero un coach →» y
// abría `showPremiumUpsell`. Desde v564 también lo ve quien tiene el plan VENCIDO — y ese ya
// tiene coach, solo dejó de pagar. Para él las dos mitades estaban mal: el texto le ofrecía algo
// que ya tiene, y el botón **no hacía absolutamente nada** (`showPremiumUpsell` corta en silencio
// con `clientHasCoach(c)`), sin abrir ni avisar. Aviso de Lucas QA antes de desplegar.
// La salida del vencido es hablar con SU coach, que es justo lo que dice su banda de AVI FREE.
// 🔴 v696 (R18) — Y TIENE UN TERCER PÚBLICO: AVI PRO, la app sin coach. A él el candado le decía
// «Disponible con un coach (Premium)» y, vencido, «Hablar con mi coach» — un chat que un PRO nunca
// tuvo, así que el botón lo devolvía al mismo candado. La salida la decide `planLockExit` (avi-core).
function _lockAlChat(){
  const ir=()=>{ if(typeof cnTab==='function') cnTab('cn-messages',document.getElementById('tab-msgs')); };
  const salas=document.querySelectorAll('.sroom.on').length;
  if(salas===1&&typeof AVINAV!=='undefined'&&AVINAV.layers>0){ history.back(); setTimeout(ir,60); } else ir();
}
function premiumLockHTML(title,desc){
  const c=(typeof _curClient==='function')?_curClient():null;
  const salida=(typeof planLockExit==='function')?planLockExit(c):'opciones';   // guard caché vieja
  const cierre={
    'renovar-pro':'Vuelve a estar disponible en cuanto renueves tu <b>AVI PRO</b>.',
    'coach-chat':'Vuelve a estar disponible en cuanto renueves tu plan.',
    'coach':'Esto viene con el <b>coaching</b>.',
    'opciones':'Se desbloquea con <b>AVI PRO</b> o con un coach.',
  }[salida];
  const _b=(on,txt)=>`<button onclick="${on}" style="padding:10px 18px;background:#10E0A0;color:#06231a;border:none;border-radius:10px;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer">${txt}</button>`;
  const accion={
    'renovar-pro':_b("abrirPlanWhatsApp('renovar-pro')",'Renovar mi AVI PRO'),
    'coach-chat':_b('_lockAlChat()','Hablar con mi coach'),
    'coach':_b('showPremiumUpsell()','Ver el coaching →'),
    'opciones':_b('showPremiumUpsell()','Ver cómo desbloquearlo →'),
  }[salida];
  return `<div style="background:var(--w);border:1px dashed var(--br2);border-radius:var(--r);padding:18px 16px;text-align:center">
    <div class="ic-circle">${_coIco('lock',22,'🔒')}</div>
    <div style="font-size:14px;font-weight:800;color:var(--t1);margin-bottom:4px">${esc(title)}</div>
    <div style="font-size:12px;color:var(--t2);line-height:1.5;margin-bottom:12px">${esc(desc)} ${cierre}</div>
    ${accion}
  </div>`;
}
// Cliente actual (para gating en vistas del asesorado).
function _curClient(){ return DB.clients.find(x=>x.id===CUR.clientId); }
async function requestCoach(){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  c.wantsCoach=true;c.wantsCoachAt=new Date().toISOString();c.coach_id=COACH_UID;
  svNow('ax_c',DB.clients);
  // Avisar al coach por el chat: le llega a su bandeja + notificación vía su sondeo.
  if(!DB.msgs[c.id])DB.msgs[c.id]=[];
  DB.msgs[c.id].push({from:'client',text:'🙋 ¡Hola! Me gustaría pasar a AVI COACH VIRTUAL y tener un coach que me guíe. ¿Me cuentas cómo seguir?',date:new Date().toISOString()});
  svNow('ax_m',DB.msgs);
  // CLAVE: asignar coach_id en la fila (columna, no profile) para que el coach pueda LEERLA
  // por RLS (select: coach_id = auth.uid()). Sin esto, la solicitud y el mensaje quedaban
  // atrapados en una fila con coach_id=null que el coach nunca cargaba. upsert parcial
  // preserva las demás columnas. Ver fix bug "solicitudes de coach invisibles" 2026-06-07.
  try{ if(AUTH_MODE) await UD.upsertOwn({coach_id:COACH_UID}); }
  catch(e){ warn('AVI: no se pudo asignar coach_id en requestCoach:',e&&e.message); }
  renderCoachUpsell(c);
  toast('🎉 ¡Listo! Tu coach te contactará pronto.');
}

// Selector de nivel del cliente (3): Libre / Premium app / Premium + Coach.
// El coach elige el nivel; el actual va resaltado. Cambiar pide confirmación.
function planControlHTML(c){
  if(!c)return '';
  const cur=clientPlan(c);
  const opts=[
    ['libre','leaf','🆓','Libre','Gratis · app auto-generada'],
    ['app','star','⭐','Premium app','$30.000 · toda la app, sin coach'],
    ['coach','crown','👑','Premium + Coach','$100.000 · todo + chat y ajustes'],
  ];
  const btns=opts.map(([k,ico,fb,lbl,sub])=>{
    const on=k===cur;
    return `<button class="planopt${on?' on':''}"${on?' disabled':''} onclick="setClientPlan('${escJs(c.id)}','${k}')">
      <div class="planopt-lbl">${_coIco(ico,14,fb)} ${lbl}${on?' ✓':''}</div>
      <div class="planopt-sub">${sub}</div>
    </button>`;
  }).join('');
  const wants=(cur!=='coach'&&_leadPending(c))?`<div class="plan-wants">🙋 <b>Pidió un coach.</b> Súbelo a <b>Premium + Coach</b> cuando confirmes el pago.` +
    `<button class="btn bg bsm" style="margin-top:8px;min-height:36px;width:100%" onclick="markLeadDone('${escJs(c.id)}')">Ya lo atendí — quitar el aviso</button></div>`:'';
  // Colapsable (progressive disclosure): el nivel rara vez cambia → colapsado muestra el tier
  // ACTUAL en el encabezado; se expande con un toque para cambiarlo. El aviso "Pidió un coach"
  // (lead caliente) se mantiene visible aunque esté colapsado.
  // v734 · En su mes de AVI PRO se dice hasta cuándo y qué pasa después (vuelve sola a Libre).
  const _trial=(typeof proTrialActive==='function'&&proTrialActive(c))
    ?`<div class="plan-wants" style="margin-top:10px">🎁 <b>Mes de AVI PRO gratis</b> hasta el ${esc(proTrialEndLabel(c))}. Al terminar vuelve sola a Libre; si te paga, súbela de plan aquí.</div>`
    // v770 · y cuando ya terminó, la ficha lo dice (el coach llega aquí desde su fila de Pendientes).
    :(typeof proTrialEndedDays==='function'&&proTrialEndedDays(c)!=null)
    ?`<div class="plan-wants" style="margin-top:10px">🎁 Su <b>mes de AVI PRO</b> terminó el ${esc(proTrialEndLabel(c))} y volvió a Libre. Si te paga, súbela de plan aquí.</div>`:'';
  const _co=opts.find(o=>o[0]===cur);
  const _curSum=_co?`${_coIco(_co[1],13,_co[2])} ${_co[3]}`:'';
  return `<div class="plan-control">
    <div class="plan-control-h" onclick="togglePlanControl(this)" style="cursor:pointer;user-select:none;display:flex;align-items:center;justify-content:space-between;margin-bottom:0">
      <span>Nivel de acceso</span>
      <span style="display:flex;align-items:center;gap:8px;text-transform:none">
        <span style="font-size:12.5px;font-weight:800;color:var(--t1);display:flex;align-items:center;gap:4px">${_curSum}</span>
        <span class="plan-chev" style="font-size:11px;color:var(--t3);transition:transform .2s">▼</span>
      </span>
    </div>
    ${wants?`<div style="margin-top:10px">${wants}</div>`:''}
    ${_trial}
    <div class="planopts" style="display:none;margin-top:10px">${btns}</div>
  </div>`;
}
// Cambia el nivel del cliente. 'coach' se persiste como tier='premium' (compatibilidad
// con datos existentes; clientHasCoach lo trata como coacheado).
// ¿Este lead sigue pendiente? Lee el registro del COACH (ax_leadsdone), no el flag del asesorado.
// El motor está en avi-core (`leadPending`, puro y testeado); esto solo le pasa el mapa local.
function _leadsDone(){ try{ return JSON.parse(localStorage.getItem('ax_leadsdone')||'{}')||{}; }catch(e){ return {}; } }
function _leadPending(c){ if(enAppNueva(c))return false; return (typeof leadPending==='function') ? leadPending(c,_leadsDone()) : !!(c&&c.wantsCoach); }
// Marca un lead como ATENDIDO. Vía sancionada: sv() sobre una clave que está en SB_KEYS +
// _COACH_SETTINGS_KEYS + _coachSettingsObj (las tres, lección v321) → viaja a la nube y a sus
// otros dispositivos. Si el asesorado vuelve a pedir coach MÁS TARDE, reaparece solo.
function markLeadDone(cid){
  const c=DB.clients.find(x=>x.id===cid); if(!c)return;
  const done=_leadsDone(); done[cid]=new Date().toISOString();
  sv('ax_leadsdone',done);
  toast(`✅ ${c.name.split(' ')[0]}: solicitud marcada como atendida`);
  if(typeof openDetail==='function')openDetail(cid);
  if(typeof renderClients==='function')renderClients();
  if(typeof renderHome==='function')renderHome();
}
function setClientPlan(cid,plan){
  const c=DB.clients.find(x=>x.id===cid);if(!c)return;
  // v734 · En su mes de AVI PRO `clientPlan` ya dice 'app': sin la segunda condición, tocar «Premium app»
  //    para cobrarle no hacía NADA y al terminar el mes volvía a Libre aunque hubiera pagado.
  const _prueba=(typeof proTrialActive==='function')&&proTrialActive(c);
  if(clientPlan(c)===plan&&!_prueba)return;
  const labels={libre:'Libre (gratis)',app:'Premium app (sin coach)',coach:'Premium + Coach'};
  if(!confirm(`¿Cambiar a ${c.name.split(' ')[0]} al nivel "${labels[plan]}"?`+(_prueba?' Se termina su mes de prueba.':'')))return;
  c.tier = plan==='coach' ? 'premium' : plan;
  // El nivel que el coach elige manda sobre la prueba: si la baja a Libre, la baja HOY.
  if(c.proTrialUntil) c.proTrialUntil=null;
  // Cambiar el plan ES atender la solicitud, sea cual sea el plan elegido (el bug de Hugo y
  // César: se los pasó a "Premium app" y la marca quedó encendida para siempre porque solo
  // la rama 'coach' la apagaba). El registro del coach es el que manda; el flag del asesorado se
  // apaga además en su fila cuando aplica, pero ya no es quien decide.
  if(_leadPending(c)){ const d=_leadsDone(); d[cid]=new Date().toISOString(); sv('ax_leadsdone',d); }
  if(plan==='coach'){ c.wantsCoach=false; if(!c.coach_id)c.coach_id=COACH_UID; }
  c.updatedAt=new Date().toISOString();
  svNow('ax_c',DB.clients);
  toast(`✅ ${c.name.split(' ')[0]}: ${labels[plan]}`);
  openDetail(cid);renderClients();renderHome();
}
// Compat: alias del botón anterior (Premium = con coach).
function convertToPremium(cid){ setClientPlan(cid,'coach'); }

// ══════════════════════════════════════════
// 🗂️ LA FICHA EN PESTAÑAS (v707, lote 2 del estudio de organización)
// ══════════════════════════════════════════
// Decisión del PO (11-oct-2026): Resumen · Entreno · Comida · Cuerpo · Pagos, en vez de 13 bloques
// seguidos (medido: de 5,8 a 7,2 pantallas con asesorados reales). La pestaña la decide un ATRIBUTO
// del panel (`data-dtab`) más el CSS: cada renderizador sigue pintando su bloque como siempre y
// ninguno pelea con otro por el mismo `style.display` (lección v505).
// 🔒 Cambiar de pestaña NO empuja historial: es la misma pantalla, y el atrás vuelve a la lista.
function detailTab(t,opts){
  t=(typeof detailTabValid==='function')?detailTabValid(t):'resumen';
  const P=document.getElementById('p-detail'); if(!P)return;
  const antes=P.getAttribute('data-dtab');
  CUR.detailTab=t; P.setAttribute('data-dtab',t);
  const bar=document.getElementById('d-tabs');
  if(bar){
    bar.querySelectorAll('.dt-tab').forEach(b=>{ const on=b.getAttribute('data-t')===t; b.setAttribute('aria-selected',on?'true':'false'); b.tabIndex=on?0:-1; });
  }
  // Si la ficha estaba bajada, la pestaña nueva empieza arriba (justo bajo la cabecera): quedarse a
  // media altura enseñaría el final de otra cosa.
  if(antes!==t&&!(opts&&opts.quieto)&&P.classList.contains('on')){
    const main=P.closest('.main'), head=P.querySelector('.dt-head');
    if(main&&head){ const y=main.scrollTop+head.getBoundingClientRect().bottom-main.getBoundingClientRect().top; if(main.scrollTop>y) main.scrollTop=y; }
  }
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId);
  if(c&&antes!==t) renderDetailSummary(c);
}
// Con teclado (el coach también usa la app en el computador): ← → Inicio Fin recorren las pestañas,
// y solo la elegida queda en el orden de Tab (QA Julián: sin esto, las otras cuatro eran inalcanzables).
function detailTabKey(e){
  const k=e&&e.key, tabs=(typeof DETAIL_TABS!=='undefined')?DETAIL_TABS:['resumen','entreno','comida','cuerpo','pagos','compras'];
  const i=tabs.indexOf(CUR.detailTab||'resumen');
  const j=k==='ArrowRight'?Math.min(tabs.length-1,i+1):k==='ArrowLeft'?Math.max(0,i-1):k==='Home'?0:k==='End'?tabs.length-1:-1;
  if(j<0)return;
  e.preventDefault(); detailTab(tabs[j]);
  const b=document.querySelector('#d-tabs .dt-tab[data-t="'+tabs[j]+'"]'); if(b)b.focus();
}
// Repinta el Resumen DESPUÉS de que termine la tarjeta que lo pidió (setTimeout 0): así sirve aunque la
// tarjeta salga antes por un `return`, y varias peticiones seguidas se juntan en una.
let _dtSumT=0;
function detailSummaryLater(){
  clearTimeout(_dtSumT);
  _dtSumT=setTimeout(()=>{ const P=document.getElementById('p-detail'); const c=(DB.clients||[]).find(x=>x.id===CUR.clientId);
    if(P&&P.classList.contains('on')&&c) renderDetailSummary(c); },0);
}
// ¿La tarjeta se está mostrando? Lo que ya decidió cada tarjeta se LEE de ella (el plan de choque, la
// revisión del plan de comida): re-derivarlo sería una segunda cuenta que acaba diciendo otra cosa.
function _detailVisible(id){ const el=document.getElementById(id); return !!(el&&el.style.display!=='none'&&el.innerHTML.trim()); }
const _DT_NOMBRE={resumen:'Resumen',entreno:'Entreno',comida:'Comida',cuerpo:'Cuerpo',pagos:'Pagos',compras:'Compras'};
function renderDetailSummary(c){
  const el=document.getElementById('d-sum'); if(!el||!c)return;
  if(typeof detailSummary!=='function'){ el.innerHTML=''; return; }
  // Mientras no llegan sus datos pesados (el plan de comida entre ellos), la tarjeta de revisión cree que no
  // tiene plan: el Resumen no lo repite hasta que llegan (QA Julián; se re-pinta al final de la carga).
  const _nr=document.getElementById('d-nutreview');
  const _pesados=!(typeof AUTH_MODE!=='undefined'&&AUTH_MODE)||!!_heavyLoaded[c.id];
  const s=detailSummary(c,DB.history[c.id]||[],Date.now(),{choque:_detailVisible('d-shock'),comida:(_pesados&&_detailVisible('d-nutreview'))?((_nr&&_nr.dataset.rev)||'revisar'):null,
    lead:clientPlan(c)!=='coach'&&_leadPending(c)});
  const _alla=enAppNueva(c); if(_alla){ s.revisar=[]; s.marcas={}; }   // v846 · su semana y lo pendiente se ven en la app nueva
  // v759 · La tile cuenta desde el LUNES (el avance contra el plan de la semana: `weekStreak`), no los últimos 7 días del reporte de Sesiones, que se abre desde aquí;
  // por eso dice «Desde el lunes» y no «Esta semana»: dos cifras con el mismo nombre y distinta ventana se leían como una contradicción.
  const semana=`<div class="dt-tile"><span class="dt-k">Desde el lunes</span><span class="dt-v">${esc(s.semana.titulo)}</span><span class="dt-s">Último: ${esc(s.semana.ultimo)}</span></div>`;
  const plan=s.plan?`<button class="dt-tile" onclick="detailTab('pagos')"><span class="dt-k">Plan</span><span class="dt-v">${esc(s.plan.etiqueta)}</span><span class="dt-s">${esc(s.plan.detalle)}</span></button>`:'';
  const rev=s.revisar.length
    ? s.revisar.map(r=>`<button class="dt-rev-row" onclick="detailTab('${r.tab}')"><span style="flex:1;min-width:0">${esc(r.texto)}</span><span class="dt-go">${_DT_NOMBRE[r.tab]} ›</span></button>`).join('')
    : '<div class="dt-rev-nada">Nada pendiente por ahora.</div>';
  // v735 · A quien no tiene chat se le escribe en su app (al que tiene coach, el chat de siempre).
  const _nota=(typeof clientHasCoach==='function'&&!clientHasCoach(c)&&!(typeof isSelfClient==='function'&&isSelfClient(c))&&typeof coachNoteMsg==='function')
    ?`<button class="btn bg" style="width:100%;min-height:40px;margin-top:10px" onclick="openCoachNote('${escJs(c.id)}')">✉️ Escribirle en su app</button>`:'';
  el.innerHTML=_alla?'':`<div class="dt-tiles${s.plan?'':' solo'}">${semana}${plan}</div><div class="dt-rev"><span class="dt-k">Para revisar</span>${rev}</div>${_nota}`;
  // Un punto en la pestaña donde hay algo por revisar (y el lector de pantalla lo dice).
  document.querySelectorAll('#d-tabs .dt-tab').forEach(b=>{
    const t=b.getAttribute('data-t'); let d=b.querySelector('.dt-dot');
    if(s.marcas[t]){
      if(!d){ d=document.createElement('span'); d.className='dt-dot'; d.setAttribute('aria-hidden','true'); b.appendChild(d); }
      b.setAttribute('aria-label',_DT_NOMBRE[t]+', tiene algo por revisar');
    } else { if(d)d.remove(); b.removeAttribute('aria-label'); }
  });
}
async function openDetail(id,_silent){
  const c=DB.clients.find(x=>x.id===id);if(!c)return;
  // v707 · Al ENTRAR a la ficha (la lista, el Inicio, una notificación) se abre en Resumen; un
  // re-pintado de la MISMA ficha —registrar un pago, cambiar el plan, guardar sus datos— se queda en
  // la pestaña donde está el coach (si no, cada acción en «Pagos» lo devolvería al Resumen).
  const _yaEnFicha=document.getElementById('p-detail').classList.contains('on')&&CUR.detailTabFor===id;
  if(!_yaEnFicha) CUR.detailTab='resumen';
  CUR.detailTabFor=id; CUR.clientId=id;
  detailTab(CUR.detailTab,{quieto:true});
  const av=document.getElementById('d-av');
  // v652 · primero las iniciales; la foto (privada, con enlace firmado) llega después si la hay.
  av.textContent=ini(c.name);av.style.background=avc(c.name);av.style.color=inkOn(avc(c.name));av.style.backgroundImage='';
  if(typeof clientHasAvatar==='function'&&clientHasAvatar(c)&&typeof avatarUrlFor==='function')
    avatarUrlFor(c).then(u=>{ if(u&&CUR.clientId===id&&!/["\\]/.test(u)){av.textContent='';av.style.background=`#ccc center/cover url("${u}")`;} });
  document.getElementById('d-name').textContent=c.name;
  // v846 · Su ficha se puede mirar, pero lo que se cambie aquí ya no le llega: se dice arriba, en todas las pestañas.
  const _alla=enAppNueva(c), _avA2=document.getElementById('d-app2'), _desdeA2=_alla?enAppNuevaDesde(c):'';
  _avA2.hidden=!_alla; document.getElementById('d-acc').style.display=_alla?'none':'flex';
  if(_alla){
    const yo=isSelfClient(c), pila=String(c.name||'').split(' ')[0];
    document.getElementById('d-app2-t').textContent=(yo?'Tu entreno está en ':pila+' está en ')+APP2_NOMBRE+(_desdeA2?' desde el '+_desdeA2:'');
    document.getElementById('d-app2-p').textContent=yo?'Aquí queda tu historia hasta ese día. Lo nuevo se anota allá.':'Aquí queda su historia hasta ese día. La rutina, los pagos y los mensajes van allá: lo que cambies aquí no le llega.';
  }
  // Identidad y datos organizados en grupos (skill: agrupar por whitespace, jerarquía):
  // (1) CORREO en su propia línea con ícono de sobre — contacto, separado de las medidas.
  const _emailEl=document.getElementById('d-email');
  if(c.email){ _emailEl.style.display='flex'; _emailEl.innerHTML=`${_coIco('mail',13,'✉')}<span style="min-width:0;overflow-wrap:break-word">${esc(c.email)}</span>`; }
  else { _emailEl.style.display='none'; _emailEl.innerHTML=''; }
  // (2) DATOS FÍSICOS (sexo · edad · altura · peso) en su propia fila a ancho completo.
  const _stats=[];
  if(c.sex) _stats.push(c.sex==='M'?'♂ Masculino':'♀ Femenino');
  if(c.age) _stats.push(c.age+' años');
  if(c.height) _stats.push(c.height+' cm');
  const _pesoReal=_coachPesoDe(c);
  if(_pesoReal) _stats.push(_pesoReal+' kg');
  // (2-bis) QUÉ VERSIÓN TRAE SU TELÉFONO (v541). Va en la misma fila de datos y en gris: no es
  // una alarma, es el dato que hasta hoy no existía —la app solo registraba la versión cuando
  // había un error— y sin el cual no se puede responder «¿le llegó el arreglo?».
  // Se compara contra la versión que corre el COACH ahora mismo, que es la referencia honesta.
  try{
    if(!enAppNueva(c) && typeof deviceInfo==='function' && typeof appBuildFrom==='function'){
      const _u=[].slice.call(document.querySelectorAll('script[src],link[href]'))
        .map(function(n){return n.getAttribute('src')||n.getAttribute('href');});
      const _dv=deviceInfo(c.dev, appBuildFrom(_u));
      // «sin datos» solo se dice de quien todavía no ha abierto la app desde este cambio —
      // no se inventa un «al día» para rellenar (la regla de v491 aplicada a otro número).
      // v782 · y si la usa instalada o desde el navegador, pegado a la versión: es el mismo
      // latido y responde «¿por qué no le llegan los avisos?» en iPhone sin abrir nada más.
      if(_dv.estado!=='sin-dato') _stats.push('app '+_dv.texto+(_dv.instTexto?' · '+_dv.instTexto:'')+(_dv.estado==='atrasada'?' ⚠️':''));
      // v575 · Si no puede recibir un recordatorio, el coach tiene que saberlo AQUÍ: es lo que
      // decide si le escribe por WhatsApp o se lo dice en persona. Solo se dice cuando el
      // teléfono lo reportó — «no sé» no se pinta como «no los tiene».
      if(_dv.push && _dv.push!=='granted') _stats.push(_dv.pushTexto+' ⚠️');
    }
  }catch(e){}
  // (2-ter) v699 · POR QUÉ CANAL LLEGÓ, si se registró por un enlace con canal. Solo se dice cuando hay dato.
  try{
    if(c.canal && typeof canalLabel==='function'){ const _cl=canalLabel(c.canal.c); if(_cl) _stats.push('llegó por '+_cl); }
  }catch(e){}
  const _statsEl=document.getElementById('d-stats');
  if(_stats.length){ _statsEl.style.display='flex'; _statsEl.textContent=_stats.join(' · '); }
  else { _statsEl.style.display='none'; }
  const _plan=clientPlan(c);
  const _planCls={libre:'tb',app:'tg',coach:'ty'}[_plan]||'';
  const _planIco={libre:_coIco('leaf',12,'🆓'),app:_coIco('star',12,'⭐'),coach:_coIco('crown',12,'👑')}[_plan];
  const _wantsTag=(_plan!=='coach'&&_leadPending(c))?`<span class="tag" style="background:var(--orl);color:var(--ort)">🙋 Quiere coach</span>`:'';
  document.getElementById('d-tags').innerHTML=`<span class="tag ${c.level==='Principiante'?'tg':c.level==='Intermedio'?'tb':'to'}">${esc(c.level)}</span><span class="tag ty">${_coIco('target',12,'🎯')} ${esc(c.goal)}</span><span class="tag tg">${_coIco('calendar',12,'📅')} ${esc(String(c.days))} días/sem</span><span class="tag ${_planCls}">${_planIco} ${PLAN_LABEL[_plan]}</span>${_wantsTag}`;
  const freeLead=document.getElementById('d-freelead');
  if(freeLead) freeLead.innerHTML=(typeof isSelfClient==='function'&&isSelfClient(c))?'':planControlHTML(c);
  const dn=document.getElementById('d-notes');
  // Dolor vigente reportado por el asesorado (feature 2026-07-07): el coach lo ve de
  // frente en la ficha, con qué ejercicio y hace cuánto — para ajustar la rutina.
  let _painHTML='';
  try{
    const _act=(typeof painCareActive==='function')?painCareActive(c.painCare):[];
    if(_act.length){
      const _lv={1:'🟡 leve',2:'🟠 molesto',3:'🔴 no pudo hacerlo'};
      _painHTML='<div style="background:var(--orl);border:1px solid var(--or);border-radius:var(--rsm);padding:8px 10px;margin-bottom:8px;line-height:1.6">🩹 <strong>Dolor reportado:</strong> '+
        _act.slice(-3).map(p=>{
          const _fl=(p.flags||[]).map(id=>(typeof PAIN_FLAGS!=='undefined'?(PAIN_FLAGS.find(f=>f.id===id)||{}).txt:null)).filter(Boolean);
          // 🔒 SI CORRIGIÓ SU RESPUESTA, EL COACH VE LAS DOS. Es lo único que hace seguro dejarle
          // corregir: sin esto, alguien podría bajarse una bandera roja en silencio.
          const _prev=p.previo?`<br><span style="opacity:.9">↩️ <b>Antes había marcado:</b> ${esc(p.previo.area||'—')}${p.previo.side?' ('+esc(p.previo.side)+')':''}${p.previo.triaje!=null?` · N${esc(p.previo.triaje)}`:''}${(p.previo.flags||[]).length?' · 🚩 '+esc((p.previo.flags||[]).join(', ')):''}</span>`:'';
          return `${esc(p.area)}${p.side?` <b>(${esc(p.side)})</b>`:''}${p.triaje!=null?` · <b>N${esc(p.triaje)}</b>`:` (${esc(_lv[p.level]||p.level)})`} con ${esc(p.exName||'—')} · ${fmtD(p.at)}`+
            `${_fl.length?`<br>🚩 ${esc(_fl.join(' · '))}`:''}${p.note?` — “${esc(p.note)}”`:''}${_prev}`;
        }).join('<br>')+
        '</div>';
    }
  }catch(_e){}
  // 🔒 Aviso de REVISIÓN del correctivo (Laura): un correctivo que lleva un mes idéntico o ya
  // funcionó o no está funcionando, y las dos cosas piden decisión humana. A las 8 semanas se
  // acaba solo, así que él tiene que enterarse ANTES. Regla de v434: un estado que no expira por
  // sí mismo necesita su aviso al responsable.
  try{
    const _rv=(typeof correctiveReview==='function')?correctiveReview(c):null;
    if(_rv){
      _painHTML+=`<div style="background:var(--yll);border:1px solid var(--yl);border-radius:var(--rsm);padding:8px 10px;margin-bottom:8px;line-height:1.6;color:var(--ylt)">`+
        `⏳ <strong>Lleva ${_rv.semanas} semanas con el trabajo correctivo de ${esc(_rv.area)}${_rv.side?' ('+esc(_rv.side)+')':''}.</strong> `+
        `¿Lo progresas, lo cambias o lo quitas? <b>Si no haces nada, se deja de poner solo a las 8 semanas.</b></div>`;
    }
  }catch(_e){}
  // v728 · VIGENCIA DE LAS CONDICIONES (Laura Q5): una línea y dos botones. Vencer el plazo NO quita ni
  // devuelve nada solo; esto es lo único que pasa.
  try{
    const _lr=(typeof limitReview==='function')?limitReview(c,Date.now()):null;
    if(_lr){
      _painHTML+=`<div class="lim-rev" style="background:var(--yll);border:1px solid var(--yl);border-radius:var(--rsm);padding:8px 10px;margin-bottom:8px;line-height:1.6;color:var(--ylt)">`+
        `🗓️ <strong>Revisar condición.</strong> ${esc(limitReviewCoachText(_lr))}`+
        `<div class="lim-acc"><button type="button" class="btn bsm bp" onclick="limitStillValid()">Sigue vigente</button>`+
        // v729 · con embarazo, «Ya no aplica» invitaba a BORRAR la frase (y con ella el filtro del postparto): Laura P1.
        `<button type="button" class="btn bsm bg" onclick="limitNoLongerApplies()">${_lr.conds.indexOf('embarazo')>=0?'Terminó o cambió':'Ya no aplica'}</button></div></div>`;
    }
  }catch(_e){}
  dn.style.display=(c.notes||_painHTML)?'block':'none';
  dn.innerHTML=_painHTML+(c.notes?`${_coIco('pencil',12,'📝')} <strong>Notas:</strong> ${esc(c.notes)}`:'');
  renderValoracion(c);
  renderShockCard(c);
  renderDeloadPanel(c);
  renderLevelHealCard(c);
  renderNutReviewCard(c);
  renderCoachHabitsCard(c);
  renderCoachFoodLogCard(c);
  renderCoachPRsCard(c);
  renderStoryCard(c);
  renderDetailRoutines(c);renderDetailMsgs(id);renderCoachClientHistory(id);renderCoachVolumen(id);renderCoachExProgress(id);renderNutritionCoach(id);renderMedidasCoach(id);renderPhotosCoach(id);
  renderDetailMembership(id);
  renderDetailSummary(c);   // v707 · va al final: lee lo que las tarjetas de arriba decidieron mostrar
  gp('p-detail',null,'Detalle',_silent);document.querySelectorAll('.sbi').forEach(s=>s.classList.remove('on'));document.getElementById('sbi-clients').classList.add('on');
  document.querySelectorAll('.cbnav-item').forEach(b=>b.classList.remove('on'));document.querySelectorAll('.cbnav-item')[1].classList.add('on');
  // El panel YA se mostró con lo que había en memoria (perfil/rutinas/historial/mensajes).
  // Las colecciones pesadas (PRs/medidas/nutrición/fotos) se cargan DESPUÉS, sin congelar la
  // pantalla, y se re-renderiza SOLO esas secciones. Re-open de un cliente ya cargado = instantáneo.
  if(!_heavyLoaded[id]){
    await _ensureClientHeavy(id);
    if(CUR.clientId!==id) return; // el coach abrió otro cliente mientras cargaba → no pisar
    renderValoracion(c);renderCoachExProgress(id);renderNutritionCoach(id);renderMedidasCoach(id);renderPhotosCoach(id);
    renderNutReviewCard(c);   // la nutrición llega con los datos pesados: recién ahí se puede revisar
    renderCoachHabitsCard(c); // la meta puede afinarse con el plan nutricional recién cargado
    renderDetailSummary(c);   // la revisión del plan de comida recién se pudo decidir
  }
}

// ══════════════════════════════════════════
// 📣 LA HISTORIA DE PROGRESO, LISTA PARA COMPARTIR (v522)
// ══════════════════════════════════════════
// El PO vende voz a voz y compartiendo el link en historias de Instagram, Facebook y WhatsApp, y
// dice que lo que MÁS le vende es «el resultado visual de las personas que entrenan conmigo».
// Medido sobre sus 9 activos: las fotos de progreso son 7 en total (3 personas) —así que un
// «antes y después» no tiene material— pero hay 219 récords y progresiones grandes en 8 de 9.
// Esto arma la imagen 1080×1920 con los números REALES, que es lo que él ya postea a mano.
// El motor (`clientProgressStory`) es PURO y vive en avi-core; aquí solo se dibuja.
function renderStoryCard(c){
  const el=document.getElementById('d-story'); if(!el)return;
  el.innerHTML=''; el.style.display='none';
  if(typeof clientProgressStory!=='function')return;
  const st=clientProgressStory(c,(DB.history&&DB.history[c.id])||[],new Date());
  _storyData=null;
  if(!st||!st.ok){
    // 🔴 v570 · AQUÍ VIVÍA LA TRAMPA. Este `return` se daba ANTES de dibujar `#d-story-pub`, que
    //    es donde vive el botón «Quitar». O sea: corregirle la edad a un menor escondía el único
    //    botón para bajar la tarjeta que esa misma corrección volvía ilegal. Ahora el control de
    //    la tarjeta PUBLICADA se dibuja pase lo que pase — quitar no depende de poder publicar.
    // Solo se explica el caso del MENOR: los demás («aún no hay entrenos suficientes») no son un
    // problema que el coach deba resolver y una tarjeta por cada uno sería ruido en su ficha.
    const _menor=!!(st&&st.razon==='menor');
    // v573 · La puerta del acudiente. Hasta v572 esta rama SOLO explicaba por qué no se podía y
    // no ofrecía nada: el coach con el permiso en la mano quedaba en el mismo sitio que el que
    // no lo tenía. El nombre viene precargado del consentimiento de v565 si ya está —es el mismo
    // acudiente— pero se CONFIRMA a mano: autorizar el tratamiento de sus datos no es autorizar
    // publicarlo (ver `showcaseMinorOk`), así que la casilla no puede venir marcada.
    const _acuPrev=((c&&c.consent&&c.consent.acudiente)||{});
    // v671 · Sin edad tampoco se arma (antes pasaba como adulta, auditoría 25-sep F2-1). Se explica
    //    porque es algo que el coach SÍ puede resolver: escribirla en la ficha.
    const _sinEdad=!!(st&&st.razon==='sin_edad');
    el.innerHTML=`<div class="card"><div class="cb">`+
      (_sinEdad?`<div style="font-size:12.5px;color:var(--t2);line-height:1.55">
        ${_coIco('lock',13,'🔒')} <b>Sin imagen para compartir:</b> falta su edad. Escríbela en su ficha:
        la app necesita saber si es mayor de edad antes de armar algo que se publica.</div>`:'')+
      (_menor?`<div style="font-size:12.5px;color:var(--t2);line-height:1.55">
        ${_coIco('lock',13,'🔒')} <b>Sin imagen para compartir:</b> es menor de edad. Publicar su nombre y sus
        datos de entrenamiento en una página abierta necesita el permiso de su acudiente, y ese
        permiso es aparte del que dio para que entrene.</div>
      <details style="margin-top:9px">
        <summary style="font-size:12.5px;font-weight:800;color:var(--gt);cursor:pointer">Tengo el permiso de su acudiente</summary>
        <div style="margin-top:9px">
          <label class="ilbl" for="d-story-acu-nom">Nombre del acudiente que autoriza</label>
          <input id="d-story-acu-nom" class="inp" type="text" maxlength="80"
                 placeholder="Nombre y apellido" value="${esc(_acuPrev.nombre||'')}">
          <label class="ilbl" for="d-story-acu-tel" style="margin-top:7px">Su WhatsApp <span style="font-weight:400;color:var(--t3)">(opcional)</span></label>
          <input id="d-story-acu-tel" class="inp" type="tel" inputmode="tel" maxlength="20" value="${esc(_acuPrev.tel||'')}">
          <label class="wz-ck" style="margin-top:9px"><input type="checkbox" id="d-story-acu-ck">
            <span>Su acudiente me autorizó a <b>publicar su nombre y sus números de entrenamiento</b>
            en mi página pública, que puede ver cualquiera.</span></label>
          <button class="btn bo bsm" style="width:100%;margin-top:9px" onclick="registrarPermisoVitrina()">
            Registrar la autorización</button>
          <div style="font-size:11.5px;color:var(--t3);margin-top:7px;line-height:1.5">
            Queda guardado quién autorizó y en qué fecha. Lo puedes retirar cuando quieras.</div>
        </div>
      </details>`:'')+
      `<div id="d-story-pub"${(_menor||_sinEdad)?' style="margin-top:9px"':''}></div></div></div>`;
    // La tarjeta se muestra ya si hay algo que decir; si no, la revela `_renderStoryPub` cuando
    // encuentra una fila publicada (la lectura es de red y no se puede resolver aquí).
    if(_menor||_sinEdad) el.style.display='block';
    _renderStoryPub({nombre:(typeof showcaseFirstName==='function')?showcaseFirstName(c.name):'',
                     ok:false, razon:(st&&st.razon)||null});
    return;
  }
  _storyData=st;
  // 🔒 Guarda de módulo: sin app-1 no hay comprobación de teñido, y sin comprobación NO se
  //    arriesga el lienzo — sale el círculo de iniciales, que es el respaldo de siempre.
  _storyAvatar=null;
  if(typeof canvasSafePhoto==='function'&&typeof avatarUrlFor==='function')avatarUrlFor(c).then(u=>canvasSafePhoto(u,img=>{_storyAvatar=img||null;}));
  const filas=st.subidas.map(x=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;font-size:12.5px">
      <span style="color:var(--t2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.ejercicio)}</span>
      <b style="color:var(--gt);white-space:nowrap">${esc(String(x.de))} → ${esc(String(x.a))} kg</b></div>`).join('');
  // v573 · Si esto se puede publicar SOLO porque su acudiente lo autorizó, se dice y se puede
  // retirar aquí mismo. 🔒 Una autorización que no se ve por ninguna parte no se puede revocar
  // —sería otra salida tapiada— y además el coach tiene que poder recordar QUIÉN se la dio.
  let _permisoFila='';
  if((typeof consentNeedsGuardian==='function')&&consentNeedsGuardian(c.age)
     &&(typeof showcaseMinorOk==='function')&&showcaseMinorOk(c)){
    const _sc=c.showcaseConsent||{}, _ac=_sc.acudiente||{};
    const _cuando=_sc.at?new Date(_sc.at).toLocaleDateString('es-CO',{day:'numeric',month:'short',year:'numeric'}):'';
    _permisoFila=`<div style="margin-top:10px;border-top:1px solid var(--br);padding-top:9px;
        display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11.5px;color:var(--t2);line-height:1.5">
      <span style="flex:1;min-width:150px">${_coIco('check',12,'✓')} Es menor: publicarlo lo autorizó
        <b style="color:var(--t1)">${esc(_ac.nombre||'su acudiente')}</b>${_cuando?' el '+esc(_cuando):''}.</span>
      <button class="btn bd bsm" onclick="retirarPermisoVitrina()">Retirar</button></div>`;
  }
  el.style.display='block';
  el.innerHTML=`<div class="card">
    <div class="ch"><div class="ctitle">${_coIco('camera',14,'📣')} Su progreso, listo para tu historia</div></div>
    <div class="cb">
      <div style="font-size:12.5px;color:var(--t2);margin-bottom:8px">
        <b style="color:var(--t1)">${esc(st.nombre)}</b> · ${st.entrenos} entrenos en ${st.meses} ${st.meses===1?'mes':'meses'}
        · subió carga en ${st.subieron} de ${st.conCarga} ejercicios</div>
      ${filas}
      <button class="btn bp bsm" style="margin-top:10px;width:100%" onclick="shareClientProgress()">
        ${_coIco('camera',13,'📸')} Crear la imagen para compartir</button>
      ${_permisoFila}
      <div id="d-story-pub" style="margin-top:8px"></div>
    </div></div>`;
  _renderStoryPub(st);
}

// ── EL PERMISO DEL ACUDIENTE PARA PUBLICAR A UN MENOR (v573) ──────────────────────────
// El motor es puro y vive en avi-core (`showcaseMinorConsent` / `showcaseMinorOk`); aquí solo
// se recoge lo que el coach declara y se guarda.
// 🔒 LA CASILLA NO SE PRE-MARCA ni se deduce del consentimiento de v565: autorizar que la app
//    trate los datos de su hijo NO es autorizar publicarlo en una página abierta. Son dos
//    finalidades y la ley pide autorización por finalidad.
function registrarPermisoVitrina(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const nom=document.getElementById('d-story-acu-nom');
  const tel=document.getElementById('d-story-acu-tel');
  const ck=document.getElementById('d-story-acu-ck');
  if(!ck||!ck.checked){ toast('⚠️ Marca la casilla: es lo que acredita que te autorizó'); return; }
  const ev=(typeof showcaseMinorConsent==='function')?showcaseMinorConsent(
    {autoriza:true, acudienteNombre:nom?nom.value:'', acudienteTel:tel?tel.value:'', edad:c.age},
    (typeof SHOWCASE_MINOR_V!=='undefined')?SHOWCASE_MINOR_V:'', null):null;
  if(!ev){ toast('⚠️ Escribe el nombre del acudiente que autoriza'); if(nom)nom.focus(); return; }
  ev.por='coach';
  // 🔒 Una autorización que se REEMPLAZA no se tira a la basura: se archiva con su fecha y con
  //    la de su retiro. Si algún día alguien reclama «publicaste a mi hijo después de que dije
  //    que no», esto es lo único que puede contar qué pasó y cuándo. Nada lo LEE hoy, y es a
  //    propósito: es prueba, no una pantalla. Topado para que no crezca sin freno.
  if(c.showcaseConsent){
    c.showcaseConsentLog=(c.showcaseConsentLog||[]).concat([c.showcaseConsent]).slice(-10);
  }
  c.showcaseConsent=ev;
  sv('ax_c',DB.clients);
  toast('✅ Autorización registrada');
  renderStoryCard(c);
}
// 🔒 v570 · LA SALIDA NO PUEDE DEPENDER DE LA ENTRADA. Retirar NO borra la prueba —eso destruiría
//    lo único que acredita que sí autorizó en su momento— sino que la fecha.
// ⚠️ Retirar NO baja la tarjeta que ya está publicada, y NO se hace solo a propósito: borrar de
//    `avi_showcase` no se puede deshacer. Al repintar, `_renderStoryPub` cae en la rama de v570
//    («tiene una tarjeta publicada y la app hoy no la publicaría») con su botón Quitar al lado.
function retirarPermisoVitrina(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const sc=c.showcaseConsent; if(!sc||sc.retiradoAt)return;
  if(!confirm('¿Retirar la autorización de su acudiente?\n\nDeja de poder publicarse. Si su tarjeta ya está en tu web, hay que quitarla aparte — te lo va a decir ahí mismo.'))return;
  sc.retiradoAt=new Date().toISOString();
  sv('ax_c',DB.clients);
  toast('Autorización retirada');
  renderStoryCard(c);
}
let _storyData=null;
// v602 · la foto de ESTA tarjeta, ya comprobada contra el teñido del lienzo (`canvasSafePhoto`).
// Se prepara al PINTAR la tarjeta del panel, no al tocar «compartir»: `navigator.share` exige
// activación reciente del usuario y meter una espera entre el toque y el share es un riesgo gratis.
let _storyAvatar=null;
// Dibuja 1080×1920 (formato historia) con la MISMA marca que el cierre del asesorado (v313):
// gradiente esmeralda, sin fotos en el lienzo (jamás canvas contaminado ni dependencias de red).
// ── v667 · EL MODELO G EN LA TARJETA DE PROGRESO ─────────────────────────────────────────
// La misma forma que la de logro (v661) y la del cierre (v664): la foto de perfil a sangre, el
// texto anclado abajo y la marca y el enlace dentro de la franja que WhatsApp muestra en el chat
// (y≈202-1718, medido en v660). Lo que NO cambia es lo que dice: la mediana y no el máximo, CARGA
// y no fuerza, y la barra mide kilos ganados (ver los candados de v601).
// 🔒 La foto sigue yendo SOLO en esta imagen, la que el coach comparte con su dedo: no entra en
//    `showcaseRow`, que se publica sola en la web.
// Hasta 5 barras y no 8: con la foto arriba no caben 8 sin taparle la cara (con 8 el texto
// empezaría en y≈370). El recuento completo va debajo, así que el total sigue diciéndose.
const STORY_G_BARS=5;
function _storyDrawG(x,d,foto){
  const _cf=(typeof canvasFont==='function')?canvasFont:((px,w)=>w+' '+px+'px system-ui,Roboto,sans-serif');
  const _rr=(cx,cy,w,h,r)=>{x.beginPath();if(x.roundRect)x.roundRect(cx,cy,w,h,r);else x.rect(cx,cy,w,h);};
  const lista=(d.subidas||[]).slice(0,STORY_G_BARS), FILA=86;
  const conPct=d.medianaPct!=null&&d.medianaPct>0;
  const conVol=conPct&&d.volRatio!=null&&d.volRatio>=1.15;
  // ── Las alturas, de ABAJO hacia arriba: en un lienzo no hay reflow que avise ──
  const totY=1606;
  const lastY=lista.length?totY-86:totY;               // la última barra termina 50 px sobre el total
  const firstY=lastY-Math.max(0,lista.length-1)*FILA;
  const labelY=lista.length?firstY-64:totY-60;
  const volY=labelY-66;
  const subY=conVol?volY-50:labelY-66;
  const cargaY=subY-48;
  const bigSize=conPct?150:110;
  const bigY=conPct?cargaY-58:subY-54;
  // Anton es ALTA: su versal ocupa ~0,87 del cuerpo (medido en la imagen: el «+38%» de 150 px
  // mide 130). Con 0,74 la etiqueta y el nombre quedaban pegados.
  const nameY=bigY-Math.round(bigSize*0.87)-40;
  const eyeY=nameY-118, textTop=eyeY-34;
  // ── La foto se ENCUADRA en la zona libre sobre el texto (lección del cierre, v664) ──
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
  const t0=Math.max(.24,(textTop-260)/1920), t1=Math.min(.97,(textTop-30)/1920);
  const vv=x.createLinearGradient(0,0,0,1920);
  vv.addColorStop(0,'rgba(3,10,7,.72)');vv.addColorStop(.18,'rgba(3,10,7,.10)');
  vv.addColorStop(t0,'rgba(3,10,7,.12)');vv.addColorStop(t1,'rgba(3,10,7,.84)');vv.addColorStop(1,'rgba(3,10,7,.96)');
  x.fillStyle=vv;x.fillRect(0,0,1080,1920);
  x.textAlign='center';
  x.fillStyle='#FFFFFF';x.font=_cf(40,'800');if(typeof dibujarLogoAVI==='function')dibujarLogoAVI(x,540,258,38,true);   // v778 · el logo, no «A V I» (y 220-258: dentro de lo que WhatsApp muestra)
  // la etiqueta (cuánto lleva), el nombre y el titular — cada uno se achica hasta caber
  const eye=(d.meses===1?'UN MES':d.meses+' MESES')+' ENTRENANDO  ·  '+d.entrenos+' ENTRENOS';
  x.fillStyle='#10E0A0';
  let es=36; x.font=_cf(es,'800');
  try{ x.letterSpacing='5px'; }catch(e){}
  while(es>22&&x.measureText(eye).width>960){es-=2;x.font=_cf(es,'800');}
  x.fillText(eye,540,eyeY);
  try{ x.letterSpacing='0px'; }catch(e){}
  x.fillStyle='#FFFFFF';
  let ns=96; x.font=_cf(ns,'900',true);
  while(ns>52&&x.measureText(d.nombre).width>940){ns-=6;x.font=_cf(ns,'900',true);}
  x.fillText(d.nombre,540,nameY);
  if(d.medianaPct!=null&&d.medianaPct>0){
    x.fillStyle='#10E0A0';x.font=_cf(bigSize,'900',true);
    x.fillText('+'+d.medianaPct+'%',540,bigY);
    x.fillStyle='rgba(234,251,244,.9)';x.font=_cf(40,'800');
    x.fillText('DE CARGA',540,cargaY);
    x.fillStyle='rgba(234,251,244,.62)';x.font=_cf(30,'600');
    x.fillText('en la mitad de sus '+d.subieron+' ejercicios que subieron',540,subY);
    if(conVol){
      x.fillStyle='rgba(234,251,244,.72)';x.font=_cf(34,'600');
      x.fillText('Y mueve '+Math.round((d.volRatio-1)*100)+'% más peso en cada entreno',540,volY);
    }
  }else{
    // Sin titular en % (volumen a la baja): el recuento, que es verdad igual y no presume.
    x.fillStyle='#10E0A0';x.font=_cf(bigSize,'900',true);
    x.fillText(d.subieron+' de '+d.conCarga,540,bigY);
    x.fillStyle='rgba(234,251,244,.85)';
    let rs=34; x.font=_cf(rs,'800');
    while(rs>22&&x.measureText('EJERCICIOS CON MÁS CARGA QUE AL EMPEZAR').width>960){rs-=2;x.font=_cf(rs,'800');}
    x.fillText('EJERCICIOS CON MÁS CARGA QUE AL EMPEZAR',540,subY);
  }
  // ── LA GRÁFICA: la barra mide KILOS GANADOS (el % va de etiqueta, al lado de sus kilos) ──
  x.textAlign='start';
  if(lista.length){
    x.fillStyle='rgba(234,251,244,.5)';x.font=_cf(28,'700');
    try{ x.letterSpacing='4px'; }catch(e){}
    x.fillText('DÓNDE SUBIÓ',90,labelY);
    try{ x.letterSpacing='0px'; }catch(e){}
  }
  const maxGano=Math.max.apply(null,lista.map(s2=>s2.gano||0).concat([1]));
  let y=firstY;
  lista.forEach(s2=>{
    x.fillStyle='rgba(234,251,244,.92)';x.font=_cf(34,'700');
    let nom=String(s2.ejercicio);
    while(nom.length>4&&x.measureText(nom).width>600)nom=nom.slice(0,-1);
    if(nom!==s2.ejercicio)nom=nom.replace(/\s+\S*$/,'')+'…';
    x.fillText(nom,90,y);
    x.textAlign='right';
    x.fillStyle='rgba(234,251,244,.62)';x.font=_cf(32,'700');
    x.fillText(s2.de+' → '+s2.a+' kg',990,y);
    x.textAlign='start';
    const w=Math.max(8,Math.round(560*((s2.gano||0)/maxGano)));
    x.fillStyle='rgba(255,255,255,.08)';_rr(90,y+16,560,20,10);x.fill();
    const g2=x.createLinearGradient(90,0,90+w,0);
    g2.addColorStop(0,'#0A6B4F');g2.addColorStop(1,'#13B583');
    x.fillStyle=g2;_rr(90,y+16,w,20,10);x.fill();
    if(s2.pct!=null){
      x.fillStyle='rgba(234,251,244,.82)';x.font=_cf(34,'900');
      x.fillText('+'+s2.pct+'%',668,y+38);
    }
    y+=FILA;
  });
  // El recuento completo: la gráfica muestra hasta 5 y el titular habla de la mitad. Con el
  // titular en recuento ya lo dice el titular, y repetirlo abajo sería decirlo dos veces.
  x.textAlign='center';
  if(conPct){
    x.fillStyle='rgba(234,251,244,.6)';x.font=_cf(32,'600');
    x.fillText('Subió carga en '+d.subieron+' de '+d.conCarga+' ejercicios',540,totY);
  }
  const coach=(typeof getCoachName==='function'&&getCoachName())||'';
  const site=(typeof shareSiteLabel==='function')?shareSiteLabel(typeof getCoachSite==='function'?getCoachSite():''):'avientrena.com';
  x.fillStyle='rgba(234,251,244,.72)';x.font=_cf(32,'600');
  x.fillText('Entrena con '+(coach||'AVI')+'  ·  '+site,540,1670);
  x.textAlign='start';
  return {modo:'G',textTop,eyeY,nameY,bigY,labelY,firstY,lastY,totY,barras:lista.length,pie:1670,fotoH:H};
}
function shareClientProgress(){
  const d=_storyData; if(!d){toast('Aún no hay historia que contar');return;}
  const cv=document.createElement('canvas');cv.width=1080;cv.height=1920;
  const x=cv.getContext('2d');
  // v667 · con foto de perfil, la tarjeta es la FOTO (modelo G, el de la de logro y el del cierre):
  // lo pidió el PO para TODAS las imágenes que se comparten. Sin foto, el modelo C de siempre.
  const _conFoto=!!(_storyAvatar&&_storyAvatar.width&&_storyAvatar.height);
  if(_conFoto){ const lyG=_storyDrawG(x,d,_storyAvatar); try{ cv._layout=lyG; }catch(e){} }
  else{
  const bg=x.createLinearGradient(0,0,0,1920);
  bg.addColorStop(0,'#06120D');bg.addColorStop(.55,'#0A2118');bg.addColorStop(1,'#04090688');
  x.fillStyle='#06120D';x.fillRect(0,0,1080,1920);
  x.fillStyle=bg;x.fillRect(0,0,1080,1920);
  const glow=x.createRadialGradient(870,240,60,870,240,700);
  glow.addColorStop(0,'rgba(16,224,160,.20)');glow.addColorStop(1,'rgba(16,224,160,0)');
  x.fillStyle=glow;x.fillRect(0,0,1080,1100);
  // v602 · la tipografia de la MARCA en el lienzo. `canvasFont` (app-1) resuelve en el momento
  // de dibujar si Anton / Plus Jakarta estan cargadas; si no, devuelve la del sistema y la
  // tarjeta sale como antes (nunca una rota). Se cruza de modulo, asi que va con guarda.
  const _cf=(typeof canvasFont==='function')?canvasFont:((px,w)=>w+' '+px+'px system-ui,Roboto,sans-serif');
  if(typeof dibujarLogoAVI==='function')dibujarLogoAVI(x,90,190,72);   // v778 · el logo, no la palabra
  x.fillStyle='#10E0A0';x.fillRect(90,215,120,7);
  x.fillStyle='rgba(234,251,244,.45)';x.font=_cf(26,'700');
  x.fillText('ENTRENAMIENTO CON NOMBRE PROPIO',90,275);
  const _rr=(cx,cy,w,h,r)=>{x.beginPath();if(x.roundRect)x.roundRect(cx,cy,w,h,r);else x.rect(cx,cy,w,h);};
  // Los meses y los entrenos van en UNA línea: son el mismo dato (cuánto lleva) y separarlos
  // gastaba dos renglones de los que hacen falta abajo para la gráfica.
  // v602 · JERARQUIA DE COLOR: antes el mismo #10E0A0 pintaba el rotulo, el titular, las 8
  // barras y los 8 porcentajes. Cuando todo grita, nada destaca. El acento vivo se reserva
  // para EL NUMERO; lo demas retrocede a verde apagado o a blanco tenue.
  x.fillStyle='rgba(16,224,160,.62)';x.font=_cf(34,'800');
  x.fillText((d.meses===1?'UN MES':d.meses+' MESES')+' ENTRENANDO  ·  '+d.entrenos+' ENTRENOS',90,395);
  // ── v602 · EL RETRATO: una tarjeta de testimonio sin cara es un informe ────────────────────
  // La foto sale de `client.avatar` —la que sube la propia persona— y solo entra al lienzo si pasó
  // la comprobación de teñido (`canvasSafePhoto`, app-1). Si no hay foto o no pasa, va el círculo
  // de iniciales con SU color de la paleta, que es el avatar que ella ya se ve en la app.
  // 🔒 Va SOLO en esta imagen, la que el coach comparte con su dedo. **No entra en `showcaseRow`**:
  //    esa fila se publica sola en la web, y la cara de una persona no se publica de rebote.
  // v667 · aquí solo se llega SIN foto (con foto se dibuja el modelo G), así que el círculo lleva
  // siempre las iniciales.
  const _cx=880,_cy=420,_cr=100;
  x.save();
  x.beginPath();x.arc(_cx,_cy,_cr,0,Math.PI*2);x.closePath();
  {
    // El color y SU tinta se declaran juntos (candado del 29-jul: separarlos dejó dos avatares
    // con el blanco fijo y 6 de los 8 colores por debajo del mínimo de lectura).
    const _col=(typeof avc==='function'&&d.nombre)?avc(d.nombre):'#0A7C5B',_tin=(typeof inkOn==='function')?inkOn(_col):'#FFFFFF';
    x.fillStyle=_col;x.fill();
    x.fillStyle=_tin;x.font=_cf(Math.round(_cr*0.95),'900');
    x.textAlign='center';x.textBaseline='middle';
    x.fillText((typeof ini==='function'&&d.nombre)?ini(d.nombre):'AVI',_cx,_cy+4);
  }
  x.restore();
  x.save();                                   // el anillo, fuera del recorte o se come la mitad
  x.beginPath();x.arc(_cx,_cy,_cr,0,Math.PI*2);
  x.strokeStyle='rgba(16,224,160,.75)';x.lineWidth=9;x.stroke();
  x.restore();
  // El nombre se ENCOGE hasta no chocar con el retrato: en un canvas no hay reflow que avise, y
  // «Nelson» a 120 px se metería dentro del círculo sin que nada lo impida.
  x.fillStyle='#FFFFFF';
  let _fn=120; x.font=_cf(_fn,'900',true);
  while(_fn>52&&x.measureText(d.nombre).width>660){_fn-=6;x.font=_cf(_fn,'900',true);}
  x.fillText(d.nombre,90,520);

  // ── EL TITULAR ─────────────────────────────────────────────────────────────────────────
  // 🔴 Es la MEDIANA de sus subidas, no el máximo, y dice CARGA, no FUERZA. Ver la nota de
  // `STORY_VOL_MIN_RATIO` en avi-core: con el máximo, la tarjeta de Nayla gritaría «+650%»
  // (una polea de 2 → 15 kg) mientras su volumen por sesión CAYÓ un 42%.
  // v602 · 728 y no 700: Anton tiene una caja MUCHO mas alta que la fuente del sistema, asi que
  // al cambiar la tipografia el «+133%» subio y casi toca el nombre. Se vio mirando la imagen,
  // no midiendo: un cambio de fuente mueve la composicion aunque no se toque una coordenada.
  let yTit=728;
  if(d.medianaPct!=null&&d.medianaPct>0){
    x.fillStyle='#10E0A0';x.font=_cf(190,'900',true);
    const big='+'+d.medianaPct+'%';
    x.fillText(big,90,yTit);
    const wBig=x.measureText(big).width;
    x.fillStyle='rgba(234,251,244,.85)';x.font=_cf(40,'800');
    x.fillText('DE CARGA',124+wBig,yTit-92);
    x.fillStyle='rgba(234,251,244,.55)';x.font=_cf(30,'600');
    x.fillText('en la mitad de sus '+d.subieron,124+wBig,yTit-44);
    x.fillText('ejercicios que subieron',124+wBig,yTit-6);
    yTit+=64;
    // El volumen solo se dice cuando suma de verdad: un «+3%» al lado de un titular grande resta.
    if(d.volRatio!=null&&d.volRatio>=1.15){
      x.fillStyle='rgba(234,251,244,.7)';x.font=_cf(36,'600');
      x.fillText('Y mueve '+Math.round((d.volRatio-1)*100)+'% más peso en cada entreno',90,yTit);
      yTit+=54;
    }
  }else{
    // Sin titular en % (volumen a la baja): el recuento, que es verdad igual y no presume.
    x.fillStyle='#10E0A0';x.font=_cf(96,'900',true);
    x.fillText(d.subieron+' de '+d.conCarga,90,yTit-20);
    x.fillStyle='rgba(234,251,244,.85)';x.font=_cf(38,'800');
    x.fillText('EJERCICIOS CON MÁS CARGA QUE AL EMPEZAR',90,yTit+34);
    yTit+=96;
  }

  // ── LA GRÁFICA: la barra mide KILOS GANADOS ────────────────────────────────────────────
  // 🔒 La barra NO mide el %, y el orden tampoco: si midiera el %, encabezaría la gráfica el
  //    ejercicio de carga más pequeña (2 → 15 kg = +650%) y la tarjeta entera se leería como si
  //    ese fuera su mejor levantamiento. Los kilos ganados son una cantidad física comparable;
  //    el % va al lado, como etiqueta, para que las dos cosas se vean a la vez.
  x.fillStyle='rgba(234,251,244,.4)';x.font=_cf(30,'700');
  x.fillText('DÓNDE SUBIÓ',90,yTit+34);
  const lista=(d.subidas||[]).slice(0,8);
  const maxGano=Math.max.apply(null,lista.map(s2=>s2.gano||0).concat([1]));
  let y=yTit+92;
  const FILA=Math.min(92,Math.floor((1690-y)/Math.max(1,lista.length)));
  lista.forEach(s2=>{
    // El nombre se RECORTA por ancho MEDIDO, no por número de letras: «Extensión de Cuádriceps en
    // Máquina» y «Prensa» no ocupan lo mismo y un corte fijo parte palabras.
    x.fillStyle='rgba(234,251,244,.9)';x.font=_cf(34,'700');
    let nom=String(s2.ejercicio);
    while(nom.length>4&&x.measureText(nom).width>600)nom=nom.slice(0,-1);
    if(nom!==s2.ejercicio)nom=nom.replace(/\s+\S*$/,'')+'…';
    x.fillText(nom,90,y);
    // los kilos, a la derecha y alineados al borde
    x.textAlign='right';
    x.fillStyle='rgba(234,251,244,.6)';x.font=_cf(32,'700');
    x.fillText(s2.de+' → '+s2.a+' kg',990,y);
    x.textAlign='start';
    // la barra
    const w=Math.max(8,Math.round(560*((s2.gano||0)/maxGano)));
    x.fillStyle='rgba(255,255,255,.07)';_rr(90,y+16,560,20,10);x.fill();
    const g2=x.createLinearGradient(90,0,90+w,0);
    g2.addColorStop(0,'#0A6B4F');g2.addColorStop(1,'#13B583');
    x.fillStyle=g2;_rr(90,y+16,w,20,10);x.fill();
    if(s2.pct!=null){
      x.fillStyle='rgba(234,251,244,.8)';x.font=_cf(34,'900');
      x.fillText('+'+s2.pct+'%',668,y+38);
    }
    y+=FILA;
  });
  // El recuento COMPLETO cierra la tarjeta: el titular habla de la mitad de los que subieron, y
  // esta línea dice sobre cuántos. Sin ella la tarjeta no dice nunca el total (y de paso, el hueco
  // entre la última barra y el pie quedaba muerto). Se topa para no pisar el pie.
  x.fillStyle='rgba(234,251,244,.55)';x.font=_cf(34,'600');
  x.fillText('Subió carga en '+d.subieron+' de '+d.conCarga+' ejercicios',90,Math.min(y+40,1690));
  x.fillStyle='rgba(16,224,160,.9)';x.fillRect(90,1760,900,4);
  x.fillStyle='rgba(234,251,244,.7)';x.font=_cf(34,'700');
  const coach=(typeof getCoachName==='function'&&getCoachName())||'';
  // v659 · sin sitio propio del coach cae a la web de AVI (medido: `ax_site` está vacío).
  const site=(typeof shareSiteLabel==='function')?shareSiteLabel(typeof getCoachSite==='function'?getCoachSite():''):'avientrena.com';
  x.fillText('Entrena con '+(coach||'AVI')+'  ·  '+site,90,1830);
  }   // fin del modelo C (sin foto de perfil)
  try{window._storyLastCanvas=cv;}catch(e){} // gancho de verificación visual (harness)
  // v654 · la puerta única (PNG, aviso inmediato, sin doble toque): ver `shareCanvasImage`.
  if(typeof shareCanvasImage==='function')shareCanvasImage(cv,'avi-progreso','Progreso en AVI','📥 Imagen guardada — súbela a tu historia');
  else toast('No se pudo crear la imagen');
}

// ── PUBLICAR ESA TARJETA EN LA PÁGINA DE LLEGADA (v523) ──────────────────────────────
// El PO comparte el link en historias de Instagram/Facebook/WhatsApp y quien llega ve una promesa
// y CERO pruebas (medido contra producción el 22-ago). Esto le deja poner ahí las tarjetas que él
// elija. La tabla `avi_showcase` es pública POR DISEÑO: es lo único que se muestra sin cuenta.
//
// ⚖️ EL AVISO NO ES DECORACIÓN. Una historia de Instagram se borra en 24 h; esto queda PERMANENTE
// y lo ve cualquiera. Por eso la confirmación lo dice con esas palabras y el borrado es de un
// toque: si la persona se lo pide, se quita ya.
let _pubCache=null;   // filas publicadas del coach (se relee tras publicar/quitar)
async function _loadShowcase(force){
  if(_pubCache&&!force)return _pubCache;
  try{
    const c=AUTH.client(); if(!c)return (_pubCache=[]);
    const u=await AUTH.getUser(); if(!u)return (_pubCache=[]);
    const {data,error}=await c.from('avi_showcase').select('id,nombre,created_at')
      .eq('coach_id',u.id).order('created_at',{ascending:false});
    if(error){warn('AVI showcase:',error.message);return (_pubCache=[]);}
    // v691 · de quién es cada una, por su ATADURA privada (`avi_showcase_dueno`): con dos personas
    // que se llaman igual, la ficha de una mostraba (y dejaba quitar) la tarjeta de la otra. Sin
    // respuesta de esa tabla se sigue sin `dueno` y manda el nombre, como antes (showcaseOwner).
    const filas=data||[];
    try{
      const {data:dd,error:ed}=await c.from('avi_showcase_dueno').select('showcase_id,user_id').eq('coach_id',u.id);
      if(!ed&&Array.isArray(dd)){ const m={}; dd.forEach(x=>{ m[x.showcase_id]=x.user_id; }); filas.forEach(f=>{ if(m[f.id])f.dueno=m[f.id]; }); }
    }catch(_e){}
    return (_pubCache=filas);
  }catch(e){ warn('AVI showcase:',e&&e.message); return (_pubCache=[]); }
}
async function _renderStoryPub(st){
  const el=document.getElementById('d-story-pub'); if(!el)return;
  const filas=await _loadShowcase();
  const el2=document.getElementById('d-story-pub'); if(!el2)return;  // cambió de ficha mientras cargaba
  // v691 · la tarjeta de ESTA persona, no la primera que se llame igual (showcaseCardFor, avi-core).
  const ya=(typeof showcaseCardFor==='function')?showcaseCardFor(CUR.clientId,filas,DB.clients):filas.find(f=>f.nombre===st.nombre);
  if(ya){
    // «Ver» va aquí y no solo en el Inicio (v542): es el momento en que quiere comprobar cómo
    // quedó — publicar a ciegas y tener que buscar la puerta en otra pantalla es lo que reportó.
    // 🔒 v570 · Si HOY no se publicaría, se dice y se dice POR QUÉ. Una tarjeta que ya está
    //    afuera no se cae sola cuando cambian las condiciones: alguien tiene que enterarse.
    const mal=st.ok===false;
    const _pq=st.razon==='menor'
      ? 'es menor de edad, y publicar su nombre necesita permiso de su acudiente'
      : st.razon==='sin_edad'
        ? 'a su ficha le falta la edad, y sin ella no se sabe si es mayor de edad'
        : 'hoy ya no cumple las condiciones para publicarse';
    el2.innerHTML=(mal
      ? `<div style="font-size:12px;color:var(--ort);line-height:1.5;margin-bottom:7px">
           ${_coIco('alert',13,'⚠️')} <b>Tiene una tarjeta publicada</b> en tu web y la app hoy no la
           publicaría: ${_pq}. Si no debe seguir ahí, quítala.</div>`
      : '')+
      `<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--gt);flex-wrap:wrap">
      ${mal?'':_coIco('check',13,'✓')} <span>${mal?'En tu web pública':'Publicada en tu web'}</span>
      <button class="btn bg bsm" style="margin-left:auto" onclick="verMiWeb()">Ver</button>
      <button class="btn bd bsm" onclick="unpublishProgress('${escJs(ya.id)}')">Quitar</button></div>`;
    const _cont=document.getElementById('d-story'); if(_cont)_cont.style.display='block';
    return;
  }
  // Sin tarjeta publicada y sin historia que publicar no hay nada que ofrecer: el botón de
  // publicar exige una historia válida, así que aquí se acaba.
  if(st.ok===false){ el2.innerHTML=''; return; }
  const lleno=filas.length>=(typeof SHOWCASE_MAX==='number'?SHOWCASE_MAX:6);
  el2.innerHTML=lleno
    ? `<div style="font-size:12px;color:var(--t2)">Tu web ya tiene ${filas.length} tarjetas (el tope). Quita una para publicar esta.</div>`
    : `<button class="btn bo bsm" style="width:100%" onclick="publishProgress()">
         ${_coIco('users',13,'🌐')} Publicar en mi web (la ve cualquiera)</button>`;
}
async function publishProgress(){
  const st=_storyData; if(!st){toast('Aún no hay historia que contar');return;}
  const row=(typeof showcaseRow==='function')?showcaseRow(st):null;
  if(!row){toast('Esta historia no se puede publicar');return;}
  if(!confirm(`Vas a publicar la tarjeta de ${row.nombre} en tu web (la de los planes y precios).\n\n`+
    `La va a ver CUALQUIERA que entre, sin cuenta, y se queda ahí hasta que la quites — no es `+
    `como una historia de Instagram, que se borra en 24 horas.\n\n`+
    `¿Ya le avisaste a ${row.nombre}?`))return;
  if(cloudWriteSealed(location.hostname, window.AVI_ALLOW_CLOUD_WRITE)){
    toast('Sellado en local: no se publica de verdad'); return;
  }
  try{
    const c=AUTH.client(); const u=await AUTH.getUser();
    if(!c||!u){toast('Necesitas conexión para publicar');return;}
    const {data:nueva,error}=await c.from('avi_showcase').insert({...row,coach_id:u.id}).select('id').single();
    if(error){ toast(/6 tarjetas/.test(error.message)?'Tu web ya tiene el tope de tarjetas':'No se pudo publicar'); return; }
    // 🔒 v691 · LA TARJETA NACE ATADA A SU PERSONA (privado, `avi_showcase_dueno`). Sin la atadura, con
    //    dos asesorados que se llaman igual, borrar la cuenta de uno se llevaba la tarjeta del otro. Si la
    //    atadura no se puede escribir, la tarjeta se quita: una a medias no se deja publicada.
    const _cid=CUR.clientId;
    if(nueva&&nueva.id&&typeof _isAuthId==='function'&&_isAuthId(_cid)){
      const {error:eD}=await c.from('avi_showcase_dueno').insert({showcase_id:nueva.id,user_id:_cid,coach_id:u.id});
      if(eD){
        warn('AVI showcase: no se pudo atar la tarjeta a su persona:',eD.message);
        try{ await c.from('avi_showcase').delete().eq('id',nueva.id); }catch(_e){}
        await _loadShowcase(true); toast('No se pudo publicar. Intenta de nuevo con señal.'); return;
      }
    }
    await _loadShowcase(true);
    toast('🌐 Publicada en tu web');
    const cl=DB.clients.find(x=>x.id===CUR.clientId); if(cl)renderStoryCard(cl);
  }catch(e){ toast('No se pudo publicar'); }
}
async function unpublishProgress(id){
  if(!confirm('¿Quitarla de tu web? Deja de verse de inmediato.'))return;
  if(cloudWriteSealed(location.hostname, window.AVI_ALLOW_CLOUD_WRITE)){
    toast('Sellado en local'); return;
  }
  try{
    const c=AUTH.client(); if(!c)return;
    const {error}=await c.from('avi_showcase').delete().eq('id',id);
    if(error){toast('No se pudo quitar');return;}
    const filas=await _loadShowcase(true);
    toast('Quitada de tu web');
    const cl=DB.clients.find(x=>x.id===CUR.clientId); if(cl)renderStoryCard(cl);
    // Se puede quitar desde el Inicio (una huérfana no tiene ficha donde volver): ese bloque se
    // repinta aquí o seguiría mostrando la tarjeta que se acaba de borrar.
    if(typeof _renderPagePendientes==='function')_renderPagePendientes(filas);
  }catch(e){ toast('No se pudo quitar'); }
}

// ══════════════════════════════════════════
// ⚖️ EL PESO QUE MANDA ES EL ÚLTIMO REGISTRADO, NO EL DE LA FICHA.
// `profile.weight` se escribe UNA VEZ al dar de alta y nadie vuelve a tocarlo; la persona sí se
// sigue pesando. Medido el 2026-08-21: **5 de las 14 con peso registrado tenían la ficha
// desfasada** — Salomón decía 78 kg pesando 86 (su ficha nunca se corrigió desde el alta, y el
// MISMO día él registró 88), y el propio coach apareciía con IMC 29,4 estando en 30,0.
// Quién es «el último» lo decide `nutWeightFor` (avi-core) POR FECHA, y es la MISMA función que
// usa nutrición (`_nutPesoDe` en app-5): una sola definición, dos envoltorios que le dan su lista.
// Sin ninguna pesada cae al peso de la ficha, que es lo único que hay.
function _coachPesoDe(c){
  return (typeof nutWeightFor==='function')
    ? nutWeightFor(c,(DB.bodyweight||{})[c&&c.id])
    : (c&&c.weight);
}
// VALORACIÓN FÍSICA AUTOMÁTICA
// ══════════════════════════════════════════
function renderValoracion(c){
  const con = document.getElementById('d-valoracion-body');
  if(!con) return;

  const w = parseFloat(_coachPesoDe(c));   // el ÚLTIMO registrado, no el de la ficha
  const h = parseFloat(c.height);
  const age = parseInt(c.age);
  const sex = c.sex;
  const af = parseFloat(c.activityFactor)||1.55;
  const goal = c.goal||'Salud general';

  const sumEl=document.getElementById('d-valoracion-sum');
  // Need at least weight + height for basic calculations
  if(!w || !h){
    if(sumEl){sumEl.textContent='Faltan peso y altura';sumEl.style.color='var(--t3)';}
    con.innerHTML=`<div style="font-size:13px;color:var(--t3);text-align:center;padding:12px 0">
      Completa peso y altura del asesorado para ver la valoración.
    </div>`;
    return;
  }


  // ── TMB (Mifflin-St Jeor) y TDEE → avi-core.js ──
  const tmb = calcTMB(w, h, age, sex);
  const tdee = calcTDEE(tmb, af);

  // ── RCT e ICC (reemplaza peso ideal y BMI) ──
  // Las medidas se guardan con unshift (la más NUEVA en índice 0). Antes se leía [length-1]
  // = la más VIEJA → RCT/ICC/getRctLabel/getGoalMsg invertidos (podía decir "riesgo elevado"
  // cuando el asesorado mejoró). Bug #4 auditoría 2026-06-30.
  const _medLive = (typeof medLive==='function')
    ? medLive((DB.medidas && DB.medidas[c.id]) || [])
    : ((DB.medidas && DB.medidas[c.id]) || []);
  const latestMed = _medLive.length ? _medLive[0] : {};
  const cinturaCm = latestMed.cintura ? parseFloat(latestMed.cintura) : null;
  const caderaCm  = latestMed.cadera  ? parseFloat(latestMed.cadera)  : null;
  const sexCode   = getSexCode(c.sex);

  let rct = null, icc = null;
  if(cinturaCm && h) rct = cinturaCm / parseFloat(h);
  if(cinturaCm && caderaCm) icc = cinturaCm / caderaCm;

  // getRctLabel / getIccLabel → avi-core.js (fuente única de verdad)
  const rctInfo = rct ? getRctLabel(rct) : null;
  const iccInfo = icc ? getIccLabel(icc, sexCode) : null;

  // getGoalMsg → avi-core.js (fuente única de verdad)

  // ── Calorías objetivo y macros sugeridos → avi-core.js ──
  // 🔴 Aquí vivía `kcalTargetFor` + `calcMacrosFromKcal` a pelo, y el comentario de abajo decía
  // «misma función que el asesorado» siendo falso: era una cuenta PARALELA que se saltaba los
  // pisos fisiológicos y las reglas de menores. Se vio en pantalla al llegar la banda de v493 —
  // esta cabecera decía «2.917 kcal/día» tres centímetros encima de la tarjeta que avisaba que la
  // app le sirve 2.696—, pero ya estaba mal antes: a un menor con «Perder grasa» le mostraba un
  // DÉFICIT, que es justo lo que el dictamen prohíbe desde v448. Sexta superficie de la familia
  // v435/v444/v485: la cuenta es UNA, y todas las pantallas leen de ella.
  const _est = (typeof nutritionEstimate === 'function') ? nutritionEstimate(c, w) : null;
  const _kcalT = kcalTargetFor(goal, tdee);
  const kcalObj = _est ? _est.kcalObj : _kcalT.kcalObj;
  const kcalLabel = _est ? _est.label : _kcalT.label;
  const macros = _est ? _est.macros : calcMacrosFromKcal(kcalObj, w, goal, h);
  // Resumen visible cuando la tarjeta está colapsada: el dato clave (objetivo calórico).
  if(sumEl){ sumEl.textContent = kcalObj ? fmtMiles(kcalObj)+' kcal/día' : (tdee?fmtMiles(tdee)+' kcal TDEE':''); sumEl.style.color='var(--gt)'; }

  // ── Render ──
  const statBox = (icon, label, val, sub, color) =>
    `<div style="background:var(--bg);border:1px solid var(--br);border-radius:10px;padding:12px 14px;text-align:center">
      <div style="font-size:11px;color:var(--t3);font-weight:600;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">${icon} ${label}</div>
      <div style="font-size:22px;font-weight:900;color:${color||'var(--t1)'};font-family:var(--mono,'JetBrains Mono',monospace)">${val}</div>
      ${sub?`<div style="font-size:11px;color:${color||'var(--t3)'};margin-top:2px">${sub}</div>`:''}
    </div>`;

  const row = (label, val, note) =>
    `<div style="display:flex;justify-content:space-between;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--br)">
      <span style="font-size:13px;color:var(--t2)">${label}</span>
      <span style="font-size:13px;font-weight:700;text-align:right;max-width:55%">${val}${note?`<span style="font-size:11px;font-weight:400;color:var(--t3);display:block">${note}</span>`:''}
      </span>
    </div>`;

  let html = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-bottom:14px">`;
  if(rct && rctInfo){
    html += statBox(_coIco('ruler',12,'📐'),'Cintura/Talla', rct.toFixed(2), rctInfo.label, rctInfo.color);
  } else if(h) {
    html += statBox(_coIco('ruler',12,'📐'),'Cintura/Talla','—','Registra tu cintura','var(--t3)');
  }
  if(icc && iccInfo){
    html += statBox(_coIco('scale',12,'⚖️'),'Cintura/Cadera', icc.toFixed(2), iccInfo.label, iccInfo.color);
  }
  // GRASA ESTIMADA (v607). El IMC no distingue músculo de grasa y el propio PO lo leyó como si
  // fuera su grasa corporal; estos perímetros sí dan una estimación. 🔒 A un MENOR no se le pinta
  // (el motor devuelve `razon:'menor'`). Cuando falta un perímetro, la casilla dice CUÁL — a 5 de
  // sus asesoradas les falta solo el cuello.
  // 🔒 v609 · La CATEGORÍA se añade solo cuando la franja entera cae en una banda (decisión del
  //    PO); si pisa dos, la casilla se queda con el rango y sin etiqueta. Sin color de juicio:
  //    teñirla sería decirle al coach «esto está mal» sin saber el objetivo de esa persona.
  const _bf=(typeof bodyFatEstimate==='function')
    ? bodyFatEstimate(c,(DB.medidas&&DB.medidas[c.id])||[]) : null;
  if(_bf && _bf.ok){
    const _cat=(typeof bfCategoryShort==='function'&&_bf.categoria)?bfCategoryShort(_bf.categoria):'';
    html += statBox(_coIco('scale',12,'⚖️'),'Grasa estim.', _bf.pct.toFixed(1).replace('.',',')+'%',
      String(_bf.lo).replace('.',',')+'–'+String(_bf.hi).replace('.',',')+'%'+(_cat?' · '+_cat:''),'var(--t1)');
  } else if(_bf && _bf.razon==='menor'){
    // 🔒 Al MENOR no se le muestra nada (eso no cambia), pero el COACH es un adulto y necesita
    //    distinguir «no hay dato» de «la app decidió no mostrarlo» — si no, le pide a la familia
    //    que «complete la medida». Corrección pedida por Laura el 11-sep.
    html += statBox(_coIco('scale',12,'⚖️'),'Grasa estim.','—','No se estima en menores de edad','var(--t3)');
  } else if(_bf && _bf.razon==='sin_edad'){
    // v671 · Sin edad no se estima (podría ser menor). Al coach se le dice qué falta, igual que las medidas.
    html += statBox(_coIco('scale',12,'⚖️'),'Grasa estim.','—','Falta su edad en la ficha','var(--t3)');
  } else if(_bf && _bf.razon==='faltan_medidas' && (_bf.falta||[]).length){
    const _fn=_bf.falta.map(k=>{const f=(typeof MED_FIELDS!=='undefined'?MED_FIELDS:[]).filter(x=>x.key===k)[0];return f?f.label.toLowerCase():k;});
    html += statBox(_coIco('scale',12,'⚖️'),'Grasa estim.','—','Falta medir '+esc(_fn.join(' y ')),'var(--t3)');
  }
  if(tmb)  html += statBox(_coIco('flame',12,'🔥'),'TMB',tmb+' kcal','En reposo','var(--or)');
  if(tdee) html += statBox(_coIco('bolt',12,'⚡'),'TDEE',tdee+' kcal','Con actividad','var(--g)');
  html += `</div>`;

  // Tablero de macros: superficie OSCURA propia en los dos temas (decisión del PO 2026-07-30).
  // Todos los colores viven en `.vmac` (styles.css) — aquí NO va color inline, justamente para
  // que nadie vuelva a meter un `var(--t3)` que se rompa en tema claro.
  if(kcalObj || macros){
    html += `<div class="vmac">`;
    if(kcalObj){
      html += `<div class="vmac-obj">
        <div class="vmac-obj-t">${_coIco('target',12,'🎯')} OBJETIVO: ${esc(goal).toUpperCase()}</div>
        <div class="vmac-kcal">${fmtMiles(kcalObj)} kcal/día</div>
        <div class="vmac-lbl">${kcalLabel}</div>
      </div>`;
    }
    if(macros){
      html += `<div class="vmac-h">Distribución de macronutrientes</div>
      <div class="vmac-g">
        <div class="vmac-c prot">
          <div class="vmac-k">Proteína</div>
          <div class="vmac-n">${macros.prot_g} g</div>
          <div class="vmac-u">${fmtMiles(macros.prot_g*4)} kcal</div>
        </div>
        <div class="vmac-c carb">
          <div class="vmac-k">Carbos</div>
          <div class="vmac-n">${macros.carb_g} g</div>
          <div class="vmac-u">${fmtMiles(macros.carb_g*4)} kcal</div>
        </div>
        <div class="vmac-c fat">
          <div class="vmac-k">Grasas</div>
          <div class="vmac-n">${macros.fat_g} g</div>
          <div class="vmac-u">${fmtMiles(macros.fat_g*9)} kcal</div>
        </div>
      </div>`;
    }
    html += `</div>`;
  }

  // Datos base: Peso/Altura, Edad y Sexo ya viven en la CABECERA del asesorado (no repetir —
  // anti-redundancia). Solo queda Actividad diaria, que no aparece en otro lado y alimenta el TDEE.
  html += `<div style="margin-top:4px">`;
  const actLabels={1.2:'Sedentario',1.375:'Ligera',1.55:'Moderada',1.725:'Alta',1.9:'Muy alta'};
  html += row('Actividad diaria', actLabels[af]||'Moderada');
  const goalMsg = getGoalMsg(goal, rct);
  html += `<div style="background:var(--gl);border-radius:var(--rsm);padding:10px 14px;font-size:13px;color:var(--gt);margin-top:4px;line-height:1.5">${goalMsg}</div>`;
  html += `</div>`;

  // 🔴 DE DÓNDE SALIÓ EL PESO. Si el de la ficha no es el último que se pesó, la valoración usa el
  // ÚLTIMO (que es lo correcto) pero el coach lee en la cabecera un número distinto del que escribió
  // al dar de alta y no sabe de dónde salió — literalmente el reporte del PO («no sé de dónde
  // salieron esos pesos»). Cambiar el número en silencio es la mitad del arreglo: la otra es DECIRLO.
  // Va aquí y no como aviso aparte porque no es un problema que él deba resolver: es el dato bueno.
  // v587 — DE CUÁNDO ES ESE PESO. `nutWeightFor` elige bien el número desde v511, pero nadie
  // decía su ANTIGÜEDAD, y con él se calculan TMB, TDEE, macros y el perfil de carga del
  // generador. Medido: 7 de 25 sin ningún pesaje (se calcula con el número del alta, que nadie
  // confirmó) y 9 de 18 con el suyo de hace más de 60 días.
  // 🔒 Los DOS avisos pueden coexistir y ninguno se calla: el de la fuente/antigüedad y el del
  //    descuadre con la ficha responden preguntas distintas. Nada de `return` prematuro (v506).
  // v614: vivas. Más abajo se pregunta `_bwList.length` («¿tiene pesadas?») y una lápida
  //       haría decir que sí a quien borró la única que tenía.
  const _bwList=bwLive((DB.bodyweight||{})[c.id]||[]);
  const _pesoFicha=parseFloat(c.weight);
  const _bw=(typeof bodyWeightSource==='function')?bodyWeightSource(c,_bwList,Date.now()):null;
  const _fFecha=d=>d?new Date(d).toLocaleDateString('es-CO',{day:'numeric',month:'short'}):null;
  if(_bw && _bw.fuente==='ninguno'){
    html += `<div style="background:var(--orl);border-radius:var(--rsm);padding:9px 12px;font-size:11.5px;color:var(--ort);margin-top:8px;line-height:1.5">
      ⚖️ <strong>No tiene ninguna pesada registrada.</strong> Estos números salen del peso que se
      escribió al darlo de alta, y nadie lo ha confirmado desde entonces.
    </div>`;
  }else if(_bw && _bw.fuente==='ficha'){
    html += `<div style="background:var(--orl);border-radius:var(--rsm);padding:9px 12px;font-size:11.5px;color:var(--ort);margin-top:8px;line-height:1.5">
      ⚖️ Calculado con los <strong>${_bw.kg} kg</strong> que se escribieron al darlo de alta:
      <strong>no tiene ninguna pesada registrada</strong>, así que no hay con qué confirmarlo.
    </div>`;
  }else if(_bw && _bw.stale){
    // No se afirma que el plan esté mal: en la mediana de esta gente la deriva a 60 días son
    // ~43 kcal. Lo que es verdad es que no se puede SABER si sigue cuadrando.
    html += `<div style="background:var(--orl);border-radius:var(--rsm);padding:9px 12px;font-size:11.5px;color:var(--ort);margin-top:8px;line-height:1.5">
      ⚖️ Calculado con <strong>${_bw.kg} kg</strong>, ${_bw.tomas>1?'su pesada más reciente':'la única pesada que tiene'}${_bw.date?' ('+esc(_fFecha(_bw.date))+')':''}
      — de hace <strong>${_bw.ageDays} días</strong>. Con una pesada nueva se sabe si estos números siguen cuadrando.
    </div>`;
  }else if(_bw && _bw.fuente==='pesaje'){
    html += `<div style="background:var(--bll);border-radius:var(--rsm);padding:9px 12px;font-size:11.5px;color:var(--blt);margin-top:8px;line-height:1.5">
      ⚖️ Calculado con <strong>${_bw.kg} kg</strong>, su pesada${_bw.date?' del '+esc(_fFecha(_bw.date)):''} (hace ${_bw.ageDays} día${_bw.ageDays===1?'':'s'}).
    </div>`;
  }
  if(_bwList.length && _pesoFicha && Math.abs(w-_pesoFicha)>=1){
    html += `<div style="background:var(--bll);border-radius:var(--rsm);padding:9px 12px;font-size:11.5px;color:var(--blt);margin-top:8px;line-height:1.5">
      ⚖️ Ojo: la ficha dice <strong>${_pesoFicha} kg</strong> — ese número se escribió al darlo de
      alta y no se actualiza solo. Los cálculos usan su pesada, que es el dato bueno.
    </div>`;
  }

  html += `<div style="font-size:10px;color:var(--t3);margin-top:10px;line-height:1.5;border-top:1px solid var(--br);padding-top:8px">
    ⚕️ <strong>Nota clínica:</strong> Estos cálculos son estimaciones de referencia basadas en fórmulas estándar (${esc(tmbFormulaName(c))}).
    Ajusta las calorías y macros según la respuesta individual del asesorado.
  </div>`;

  con.innerHTML = html;
}

// Valoración física colapsable (progressive disclosure): es data de REFERENCIA (calorías/macros/
// fórmulas) que el coach consulta, no necesita ocupar la pantalla siempre. Colapsada muestra el
// dato clave (objetivo calórico) en el encabezado; se expande con un toque.
function toggleValoracion(){
  const b=document.getElementById('d-valoracion-body');
  const ch=document.getElementById('d-valoracion-chev');
  if(!b)return;
  const open=b.style.display!=='none';
  b.style.display=open?'none':'block';
  if(ch)ch.style.transform=open?'rotate(0deg)':'rotate(180deg)';
}

// Nivel de acceso colapsable (mismo patrón que la valoración). Restaura display:'' (no 'block')
// para no romper el flex-column de .planopts.
function togglePlanControl(h){
  const pc=h.closest('.plan-control'); if(!pc)return;
  const opts=pc.querySelector('.planopts'); const ch=pc.querySelector('.plan-chev');
  if(!opts)return;
  const open=opts.style.display!=='none';
  opts.style.display=open?'none':'';
  if(ch)ch.style.transform=open?'rotate(0deg)':'rotate(180deg)';
}

// ══════ v680 · ELIMINAR A UN ASESORADO LE QUITA TAMBIÉN EL ACCESO (R14, hallazgo H1) ══════
// Antes solo se borraba su ficha (`user_data`): su cuenta de acceso, sus fotos en el almacenamiento,
// sus avisos y su tarjeta pública quedaban, y quien se había registrado solo volvía a entrar con su
// contraseña vieja y la app le fabricaba una ficha nueva sin que el coach se enterara. Ahora lo borra
// el SERVIDOR (`delete-account` modo coach), que es el único que puede tocar su cuenta.
// 🔒 SIN SERVIDOR NO SE BORRA NADA: antes, sin señal, la ficha se borraba solo en este teléfono y
//    reaparecía al volver a entrar — un medio borrado es peor que un «inténtalo de nuevo».
// 🔒 SELLADO en localhost (v298): un harness jamás elimina a nadie de verdad.
async function _delClientServer(id){
  if(typeof cloudWriteSealed==='function'&&cloudWriteSealed(location.hostname,window.AVI_ALLOW_CLOUD_WRITE)) return true;
  const c=AUTH.client();
  if(!c){ toast('⚠️ Para eliminar a alguien necesitas internet. Intenta de nuevo con señal.'); return false; }
  let data,error;
  try{ ({data,error}=await c.functions.invoke('delete-account',{body:{cliente:id}})); }catch(e){ error=e; }
  if(error||!data||!data.ok){
    warn('AVI: eliminar asesorado en el servidor falló:',(data&&data.error)||(error&&error.message));
    toast('⚠️ No se pudo eliminar ahora. Revisa tu conexión e intenta de nuevo — no se borró nada.');
    return false;
  }
  // v691 · una tarjeta VIEJA (sin atar) con el mismo primer nombre que otro asesorado se quita igual
  // (decisión de v574: primero la privacidad de quien se va), pero se DICE: puede ser de la otra persona.
  if(data.tarjetasDudosas>0) _delTarjetaDudosa=true;
  return true;
}
let _delTarjetaDudosa=false;
async function delClient(){
  const c=DB.clients.find(x=>x.id===CUR.clientId);
  if(!delClientGuard(c,()=>confirm(`¿Eliminar a ${c.name}? Se borrarán sus rutinas, historial, fotos y todos sus datos, y ya no podrá entrar con su cuenta. Esta acción no se puede deshacer.`)))return;
  const delId=CUR.clientId;
  _delTarjetaDudosa=false;
  if(AUTH_MODE){
    if(_isAuthId(delId)){ if(!(await _delClientServer(delId))) return; }
    // Una ficha sin cuenta real (id legacy) no tiene acceso que quitar: basta su fila.
    else UD.deleteClientRow(delId).catch(e=>warn('AVI: borrar fila cliente en nube falló:',e&&e.message));
  }
  // 🔒 Y se lleva lo que quedara PENDIENTE para él: esa fila la acaba de mandar borrar, así que
  // ese cambio no se va a poder escribir jamás y el aviso «N sin guardar» se quedaría clavado
  // para siempre (reporte del PO, 14-sep). No es descartar en silencio — acaba de confirmar que
  // se borran todas sus cosas.
  if(typeof _cwqDropClient==='function')_cwqDropClient(delId);
  DB.clients=DB.clients.filter(x=>x.id!==CUR.clientId);delete DB.msgs[CUR.clientId];
  if(DB.history)delete DB.history[CUR.clientId];
  if(DB.prs)delete DB.prs[CUR.clientId];
  if(DB.bodyweight)delete DB.bodyweight[CUR.clientId];
  if(DB.nutrition)delete DB.nutrition[CUR.clientId];
  if(DB.medidas)delete DB.medidas[CUR.clientId];
  if(DB.photos)delete DB.photos[CUR.clientId];
  sv('ax_c',DB.clients);sv('ax_m',DB.msgs);sv('ax_hist',DB.history||{});sv('ax_pr',DB.prs||{});sv('ax_bw',DB.bodyweight||{});sv('ax_nut',DB.nutrition||{});sv('ax_med',DB.medidas||{});sv('ax_photos',DB.photos||{});renderAll();gp('p-clients',document.getElementById('sbi-clients'),'Asesorados',true);
  toast(_delTarjetaDudosa
    ? `🗑️ ${c.name} eliminado. Se quitó también una tarjeta de tu web con su mismo nombre: si era de otra persona, vuelve a publicarla desde su ficha.`
    : `🗑️ ${c.name} eliminado`, _delTarjetaDudosa?7000:undefined);
}

// ══════════════════════ ROUTINES ══════════════════════

// ══════════════════════ PLAN DE CHOQUE (v354 Fase 4 · v355 Fase 4.1) ══════════════════════
// Detectar un estancamiento y no proponer nada es medio producto (Camilo, v353). Cuando un
// asesorado se planta, el coach ve aquí una propuesta concreta y la aplica en un toque. La lógica
// es PURA y vive en avi-core (`shockTargets`/`shockPlan`/`applyShockOption`); esto solo pinta y
// cablea. CANDADO: nada llega al asesorado sin que el coach lo toque — "Aplicar" cambia su rutina
// y PRELLENA el chat, pero el mensaje lo envía él.
// Fase 4.1 (múltiples estancamientos, criterio del coach profesional):
//   · 1-2 músculos → tarjeta multi-sección (uno por músculo, el más plantado; el hermano en `also`).
//     Aplicar/Escribirle POR sección; mute POR ejercicio → aplicar a uno NO oculta al otro.
//   · 3+ ejercicios a la vez → fatiga sistémica → tarjeta GLOBAL: no propone protocolos por
//     ejercicio, sino una SEMANA DE DESCARGA sobre el plan que ya tiene (v434: ya no se genera).
function _shockMuteKey(cid,exName){ return 'shockmute_'+cid+'_'+(typeof _norm==='function'?_norm(exName):exName); }
function _shockMuted(cid,exName){ const v=parseInt(localStorage.getItem(_shockMuteKey(cid,exName))); return !!v&&Date.now()<v; }
// Mute LOCAL (no va a SB_KEYS a propósito: es ruido de UI de ESTE dispositivo, no dato del negocio).
function _shockMute(cid,exName){
  const days=(typeof SHOCK_MUTE_DAYS==='number')?SHOCK_MUTE_DAYS:21;
  localStorage.setItem(_shockMuteKey(cid,exName),String(Date.now()+days*86400000));
}
// Mute del modo GLOBAL: clave propia, ventana más corta (SHOCK_GLOBAL_MUTE_DAYS=7) — si está
// sistémicamente fundido, una semana después hay que volver a mirar.
function _shockGlobalMuteKey(cid){ return 'shockmute_'+cid+'__global'; }
function _shockGlobalMuted(cid){ const v=parseInt(localStorage.getItem(_shockGlobalMuteKey(cid))); return !!v&&Date.now()<v; }
function _shockGlobalMute(cid){
  const days=(typeof SHOCK_GLOBAL_MUTE_DAYS==='number')?SHOCK_GLOBAL_MUTE_DAYS:7;
  localStorage.setItem(_shockGlobalMuteKey(cid),String(Date.now()+days*86400000));
}
function _shockBolt(){ return typeof aviIcon==='function'?aviIcon('bolt',14):'⚡'; }
// HTML del análisis de un target (kg plantado + fecha + sesiones planas).
function _shockAnalysisLine(a){
  const _since=a.sinceStr?` desde el ${esc(a.sinceStr)}`:'';
  const _flat=a.flatPoints>0?` · ${a.flatPoints} ${a.flatPoints===1?'sesión':'sesiones'} sin superarlo`:'';
  return `<div style="font-size:12px;color:var(--t2);margin-bottom:8px">Plantado en <strong>${esc(String(a.bestKg))} kg</strong>${_since}${_flat}.</div>`;
}
// ── REVISIÓN DEL PLAN DE ALIMENTACIÓN (2026-08-01) ─────────────────────
// «AVI propone, el coach aprueba» — decisión del PO, mismo candado que el plan de choque:
// esto NO cambia nada por su cuenta, solo avisa cuando el plan que la persona tiene se
// aleja de lo que su cuerpo necesita, y dice QUÉ SIGNIFICA para SU objetivo.
// Nace de medir los 9 planes reales: 5 de 8 calculables estaban desviados ≥300 kcal, y a
// dos mujeres que querían perder grasa el plan las tenía comiendo por encima de su
// mantenimiento — o sea, les impedía su objetivo.
// El motor (`nutPlanReview`) es puro y vive en avi-core.
// La frase accionable de la proteína, en las palabras del dictamen: **no se toca el total**, se
// mueve carbohidrato. Vive aquí (y no en dos sitios) porque la usan la tarjeta propia y la línea
// que se le añade a las demás — dos copias del mismo consejo acabarían diciendo cosas distintas.
function _protFrase(p){
  const kcal=Math.abs(p.gramos)*4;
  return p.dir==='corta'
    ? `<b>No hay que subirle las calorías:</b> se mueven ~${fmtMiles(kcal)} kcal de carbohidrato a proteína y el total queda igual.`
    : `Esos ${fmtMiles(kcal)} kcal rinden más como <b>carbohidrato</b>, que es el combustible del entrenamiento.`;
}
function renderNutReviewCard(c){
  detailSummaryLater(); // v707 · el Resumen y las marcas leen lo que esta tarjeta decide
  const el=document.getElementById('d-nutreview'); if(!el)return;
  el.innerHTML='';el.style.display='none';el.dataset.rev=''; // v707 · el Resumen lee QUÉ caso se pintó
  if(typeof nutPlanReview!=='function'||!c)return;
  // El coach también se revisa a sí mismo: su plan es uno más y puede estar igual de desviado.
  try{
    const peso=nutWeightFor(c,(DB.bodyweight||{})[c.id]);
    const _nut=(DB.nutrition||{})[c.id];
    // v435: el titular escrito y la suma de SUS PROPIOS macros pueden no cuadrar (medido
    // 2026-08-04: 6 de 10 planes; el de Nayla por 240 kcal/día). El plato se arma con los MACROS,
    // así que el asesorado come lo que suman ellos — y el coach tiene que enterarse de que el
    // número que escribió no es el que se está entregando.
    // 🔴 …pero «come lo que suman sus macros» dejó de ser cierto para un MENOR: la banda de v493
    // puede cambiarle el número. Con el techo puesto, esta tarjeta le decía al coach «está
    // comiendo 3.352 kcal» mientras la app le servía 2.696 — y como corta con `return`, el aviso
    // de la regla dura ni siquiera llegaba a pintarse. Cuando la banda actúa manda ella: es la
    // regla más fuerte Y la única de las dos que dice un número verdadero. (Lo cazó el harness.)
    const _b=(typeof nutBaseFor==='function')?nutBaseFor(c,_nut,peso):null;
    const _banda=!!(_b&&(_b.minorCap||_b.minorFloor));
    // 🔴 EL DESFASE YA NO CORTA CON `return`. Esta tarjeta cortaba antes de llamar al revisor, así
    // que en cuanto un plan tenía las DOS cosas mal, la app hablaba de la de MENOS peso: medido con
    // Luisa (39 años, «Perder grasa»), 45 kcal de descuadre entre titular y macros TAPABAN que su
    // plan le da ~600 kcal por encima de lo que le corresponde — y la tarjeta la mandaba a
    // «ajustar el número para que digan lo mismo», que no es lo que hay que arreglar.
    // Es la MISMA clase que v496 ya cerró dentro de `nutPlanReview` (el rótulo dejó de ir antes que
    // el desvío) y que este archivo ya había cerrado para la banda de menores: **cuando dos
    // defectos coexisten, el titular es la palanca grande y el otro viaja como línea de más.**
    let _desfase=null;
    if(!_banda&&typeof nutMacroKcal==='function'&&_nut&&parseFloat(_nut.kcal)>0){
      const _real=nutMacroKcal({prot_g:_nut.prot,carb_g:_nut.carbs,fat_g:_nut.fat});
      const _dif=_real-Math.round(parseFloat(_nut.kcal));
      const _tope=(typeof NUT_KCAL_MISMATCH==='number')?NUT_KCAL_MISMATCH:25;
      if(_real>0&&Math.abs(_dif)>=_tope)_desfase={real:_real,dif:_dif,titular:Math.round(parseFloat(_nut.kcal))};
    }
    const r=nutPlanReview(c,_nut,peso);
    const _hayReview=!!(r&&r.status!=='ok');
    if(!_hayReview&&!_desfase)return;              // plan sano → sin ruido
    if(!_hayReview&&_desfase){
      // El descuadre es lo ÚNICO que falla: entonces sí es el titular.
      el.style.display='';el.dataset.rev='desfase';
      el.innerHTML=`<div class="card" style="padding:12px 14px;background:var(--yll);border-left:3px solid var(--yl)">
        <div style="font-size:13px;font-weight:800;color:var(--ylt);margin-bottom:5px">${_coIco('alert',13,'⚠️')} El plan dice ${esc(fmtMiles(_desfase.titular))} kcal, pero sus macros suman ${_desfase.real}</div>
        <div style="font-size:12.5px;color:var(--t1);line-height:1.5">La comida se arma con los <b>macros</b>, así que está comiendo <b>${fmtMiles(_desfase.real)} kcal</b> — ${Math.abs(_desfase.dif)} ${_desfase.dif<0?'menos':'más'} de lo que dice el titular. Ajusta el número o los macros en <b>Nutrición</b> para que digan lo mismo.</div>
      </div>`;
      return;
    }
    let tono='--yll', tinta='--ort', titulo='', cuerpo='';
    if(r.status==='sin_datos'){
      if(!r.falta||!r.falta.length)return;
      titulo='Faltan datos para calcularle el plan';
      cuerpo=`Sin ${esc(r.falta.join(', ').replace(/, ([^,]*)$/,' y $1'))} no puedo estimar sus calorías. Complétalos en su perfil.`;
      tono='--bll'; tinta='--blt';
    } else if(r.status==='sin_plan'){
      titulo='No tiene plan de alimentación';
      cuerpo=`Según su cuerpo y su objetivo le corresponden <b>${fmtMiles(r.sugerido)} kcal</b> al día.`;
      tono='--bll'; tinta='--blt';
    } else if(r.status==='rotulo_miente'){
      // 🔒 Este aviso dice lo CONTRARIO que el de abajo: sus números están bien y no hay que
      // tocarlos. Lo que está mal es la etiqueta, que es lo ÚNICO que la persona lee. Decirle al
      // coach «está desviado» aquí sería mandarlo a arreglar lo que no está roto.
      const _DIR={deficit:'un d&eacute;ficit',superavit:'un super&aacute;vit',balance:'un balance'};
      const _tit=((typeof GOAL_WHY==='object'&&GOAL_WHY[r.rotulo])||{}).title||r.rotulo||'';
      titulo=`Sus n&uacute;meros est&aacute;n bien, pero su app le explica otra cosa`;
      cuerpo=`A <b>${esc(c.name||'')}</b> la app le dice que est&aacute; en <b>${esc(_tit)}</b>, `+
        `pero su plan le da <b>${fmtMiles(r.sirve||r.actual)} kcal</b> contra un gasto de <b>${r.base&&r.base.tdee}</b> `+
        `&mdash; eso es <b>${_DIR[r.mismatch.real]||''}</b>. `+
        `El plan est&aacute; bien para su objetivo (<b>${esc(c.goal||'sin objetivo')}</b>); lo que no cuadra es el `+
        `<b>Objetivo del plan</b> en <b>Nutrici&oacute;n</b>, que se qued&oacute; de una plantilla anterior.`;
      tono='--yll'; tinta='--ylt';
    } else if(r.status==='menor_bajo_gasto'){
      // 🔒 Este aviso NO es «se desvió tanto»: es una regla del dictamen que no admite grados, y
      // por eso vive fuera del umbral de 300 kcal (que se midió sobre adultos). Es el ÚNICO sitio
      // donde el coach se entera sin abrir el editor de esa persona.
      titulo=`${esc(c.name||'')} es menor de edad y su plan queda bajo su gasto`;
      const _b=(typeof nutBaseFor==='function')?nutBaseFor(c,_nut,peso):null;
      const _sirve=(_b&&_b.kcalObj)?_b.kcalObj:null;
      cuerpo=`Su plan dice <b>${fmtMiles(r.actual)} kcal</b> y gasta <b>${fmtMiles(r.sugerido)}</b>. Un menor en crecimiento no lleva déficit, `+
        (_sirve?`así que la app le está sirviendo <b>${fmtMiles(_sirve)} kcal</b> con el mismo reparto que tú elegiste.`
              :`así que la app le sube el plan hasta su gasto.`)+
        ` Si quieres otro número, súbelo tú en <b>Nutrición</b>.`;
      tono='--bll'; tinta='--blt';
    } else if(r.status==='proteina_fuera'){
      // 🔒 El punto 1 del dictamen de Andrés Hyp (2026-08-05), sin ejecutar hasta v496: el revisor
      // miraba calorías y rótulo, así que daba por bueno un plan con 37 g de proteína de menos.
      // Son 4 de los 10 planes escritos, y las 4 son mujeres en «Perder grasa» o «Recomposición»,
      // que es el cubo donde la proteína alta importa MÁS, no menos.
      const corta=r.prot.dir==='corta';
      titulo=`A ${esc(c.name||'')} le ${corta?'falta':'sobra'} proteína: ${Math.abs(r.prot.gramos)} g`;
      cuerpo=`Su plan le da <b>${r.prot.g} g</b> (${String(r.prot.dosis).replace('.',',')} g por kg de peso de referencia) y le corresponden <b>${r.prot.objetivo}</b> `+
        `(${String(r.prot.doctrina).replace('.',',')} g/kg). ${_protFrase(r.prot)}`;
      tono='--yll'; tinta='--ylt';
    } else if(r.status==='menor_sobre_techo'){
      // 🔒 El espejo del de arriba, y también fuera del umbral de 300 kcal: la regla del dictamen
      // no admite grados en ninguno de los dos sentidos. Aquí el coach lee «para su edad» porque
      // es información clínica que él SÍ necesita; ella no lee ni una palabra de esto.
      titulo=`${esc(c.name||'')} es menor de edad y su plan queda por encima de su techo`;
      cuerpo=`Su plan le da <b>${fmtMiles(r.cap.kcalAntes)} kcal</b> y gasta <b>${fmtMiles(r.cap.tdee)}</b>. `+
        (r.cap.sobrepeso
          ? `Para su edad y su sexo no le corresponde un superávit: su dirección es mantenimiento y el músculo lo pone el entrenamiento. `
          : `Un menor no pasa de un 10% por encima de su gasto. `)+
        `Así que la app le está sirviendo <b>${fmtMiles(r.sirve||r.cap.techo)} kcal</b>, sin bajarle la proteína. `+
        `Si quieres otro número, escríbelo tú en <b>Nutrición</b>.`;
      tono='--bll'; tinta='--blt';
    } else {
      const sobra=r.gap>0;
      titulo=`Su plan está ${sobra?'por encima':'por debajo'} en ${fmtMiles(Math.abs(r.gap))} kcal`;
      const riesgo=r.riesgo==='come_de_mas_para_bajar'
        ? ' Quiere <b>perder grasa</b> y está comiendo por encima de su mantenimiento: así no va a bajar.'
        : r.riesgo==='come_de_menos_para_subir'
        ? ' Quiere <b>ganar músculo</b> y está comiendo por debajo de lo que necesita: así no va a subir.'
        : '';
      cuerpo=`Tiene <b>${fmtMiles(r.actual)} kcal</b> y le corresponden <b>${r.sugerido}</b>.${riesgo}`;
      if(r.riesgo){ tono='--rdl'; tinta='--rdt'; }
    }
    // 🔒 LA PROTEÍNA VIAJA CON CUALQUIER TARJETA, no solo con la suya. Karen y Luisa tienen el rótulo
    // mal Y la proteína corta, y el consejo de Andrés para ellas es literalmente «no toques el
    // total: mueve carbohidrato a proteína» — si el aviso de proteína solo saliera cuando es el
    // ÚNICO problema, justo a ellas no les llegaría nunca.
    if(r.prot&&r.prot.dir&&r.status!=='proteina_fuera'&&r.status!=='sin_plan'&&r.status!=='sin_datos'){
      cuerpo+=` <span style="opacity:.9">${_protFrase(r.prot)}</span>`;
    }
    // 🔒 Y EL DESCUADRE DE TITULAR VIAJA IGUAL, por la misma razón: no se calla porque haya algo
    // más grande, pero tampoco se queda con el titular. Se dice al final y con su propio verbo.
    if(_desfase&&r.status!=='sin_plan'&&r.status!=='sin_datos'){
      cuerpo+=` <span style="opacity:.9">Además, su plan dice <b>${fmtMiles(_desfase.titular)} kcal</b> y sus macros suman <b>${_desfase.real}</b>: como la comida se arma con los macros, el titular está de más.</span>`;
    }
    el.style.display='';el.dataset.rev=r.status;
    el.innerHTML=`<div class="card" style="padding:12px 14px;background:var(${tono});border-left:3px solid var(${tinta})">
      <div style="font-size:13px;font-weight:800;color:var(${tinta});margin-bottom:5px">${_coIco('alert',13,'⚠️')} ${esc(titulo)}</div>
      <div style="font-size:12.5px;color:var(--t1);line-height:1.5">${cuerpo}</div>
      <div style="font-size:11px;color:var(--t2);margin-top:8px">AVI no cambia nada por su cuenta. Abre <b>Nutrición</b> para ajustarlo tú.</div>
    </div>`;
  }catch(e){ warn('AVI: revisión del plan de alimentación falló (no bloquea la ficha):',e&&e.message); }
}

// ══ SEMANA DE DESCARGA (v434) ══
// La descarga NO se genera: se ACTIVA sobre el plan que el asesorado ya tiene. Mismos ejercicios,
// mismos días, mismas repeticiones; bajan las series (×0,6, piso 2) y el peso sugerido.
// Las series originales quedan guardadas para que «Volver al plan normal» las devuelva exactas.
// 🔴 El porcentaje que lee el coach se DERIVA del factor de avi-core. Estaba escrito a mano («~10%»)
// en dos sitios de este archivo: la misma forma exacta que ya estalló con las calorías (v435/v444) y
// con el ancho de la franja (v478) — dos números que significan lo mismo en dos archivos distintos.
const _DELOAD_PCT=(typeof DELOAD_LOAD_FACTOR==='number')?Math.round((1-DELOAD_LOAD_FACTOR)*100):15;
// Lo que la auto-cura de nivel cambió, dicho en la ficha (v536). Sin esto, la app le habría
// reescrito el plan a alguien y el coach se enteraría de casualidad — que es justo lo que v434
// dejó escrito: quien recibe el cambio tiene que saber POR QUÉ su plan cambió.
function renderLevelHealCard(c){
  detailSummaryLater(); // v707 · el Resumen y las marcas leen lo que esta tarjeta decide
  const el=document.getElementById('d-levelheal'); if(!el)return;
  el.innerHTML='';
  const h=c&&c.levelHealed;
  if(!h||!Array.isArray(h.cambios)||!h.cambios.length)return;
  const filas=h.cambios.slice(0,6).map(x=>
    `<li style="margin-bottom:3px">${esc(x.de)} <span style="color:var(--t3)">→</span> <b>${esc(x.a)}</b>`
    +(x.rutina?` <span style="color:var(--t3)">(${esc(x.rutina)})</span>`:'')+'</li>').join('');
  const mas=h.cambios.length>6?`<li style="color:var(--t2)">y ${h.cambios.length-6} más</li>`:'';
  el.innerHTML=`<div class="card" style="padding:11px 13px;background:var(--bll);border-left:3px solid var(--bl)">
    <div style="font-size:12.5px;color:var(--t1);line-height:1.5;margin-bottom:7px">${_coIco('shield',13,'🎚️')} Su plan tenía ejercicios <b>por encima de su nivel</b> (${esc(c.level||'')}) y se sustituyeron por otros del mismo músculo. Revísalo y cámbialo si prefieres otra cosa.</div>
    <ul style="font-size:12px;color:var(--t1);line-height:1.45;margin:0 0 9px 16px;padding:0">${filas}${mas}</ul>
    <button class="btn bg bsm" style="width:100%;min-height:36px" onclick="dismissLevelHeal('${escJs(c.id)}')">Entendido</button>
  </div>`;
}
function dismissLevelHeal(cid){
  const c=DB.clients.find(x=>x.id===cid); if(!c)return;
  delete c.levelHealed;
  sv('ax_c',DB.clients);
  renderLevelHealCard(c);
}

function renderDeloadPanel(c){
  detailSummaryLater(); // v707 · el Resumen y las marcas leen lo que esta tarjeta decide
  const el=document.getElementById('d-deload'); if(!el)return;
  el.innerHTML='';
  if(!c||typeof deloadState!=='function')return;
  const st=deloadState(c,Date.now());
  if(st){
    const hasta=new Date(st.until).toLocaleDateString('es-CO',{day:'numeric',month:'short'});
    const linea=st.over
      ? `<b>La semana de descarga ya terminó</b> (hace ${st.daysOver===0?'hoy':st.daysOver+(st.daysOver===1?' día':' días')}). Devuélvele el plan completo cuando lo revises.`
      : `En <b>semana de descarga</b> hasta el <b>${esc(hasta)}</b> — ${st.daysLeft===1?'queda 1 día':'quedan '+st.daysLeft+' días'}.`;
    el.innerHTML=`<div class="card" style="padding:11px 13px;background:var(--yll);border-left:3px solid var(--yl)">
      <div style="font-size:12.5px;color:var(--t1);line-height:1.5;margin-bottom:8px">${_coIco('wind',13,'🍃')} ${linea}</div>
      <div style="font-size:11px;color:var(--t2);line-height:1.45;margin-bottom:9px">Mismos ejercicios y mismas repeticiones; menos series y ~${_DELOAD_PCT}% menos peso del que ya levanta.</div>
      <button class="btn bp bsm" style="width:100%;min-height:36px" onclick="endDeloadFor('${escJs(c.id)}')">Volver al plan normal</button>
    </div>`;
    return;
  }
  // Programada y todavía sin arrancar (v532): se ve CUÁNDO empieza y se puede cancelar. Sin esto,
  // el coach programa algo que desaparece de su vista hasta el día que se aplica solo.
  const pl=(typeof deloadPlanState==='function')?deloadPlanState(c,Date.now()):null;
  if(pl){
    const dia=new Date(pl.from).toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'short'});
    el.innerHTML=`<div class="card" style="padding:11px 13px;background:var(--bll);border-left:3px solid var(--bl)">
      <div style="font-size:12.5px;color:var(--t1);line-height:1.5;margin-bottom:8px">${_coIco('calendar',13,'📅')} Descarga <b>programada</b> para el <b>${esc(dia)}</b> — ${pl.enDias===0?'empieza hoy':(pl.enDias===1?'empieza mañana':'empieza en '+pl.enDias+' días')}, ${pl.days} días.</div>
      <button class="btn bg bsm" style="width:100%;min-height:36px" onclick="cancelDeloadPlanFor('${escJs(c.id)}')">Cancelar la programación</button>
    </div>`;
    return;
  }
  if(!(c.routines||[]).length)return; // sin plan no hay nada que descargar
  el.innerHTML=`<button class="btn bg bsm" style="width:100%" onclick="startDeloadFor('${escJs(c.id)}')" title="Baja el volumen sobre el plan actual, sin cambiarle los ejercicios. Puedes elegir cuándo empieza y cuánto dura.">🍃 Semana de descarga</button>`;
}

// ── MODAL DE DESCARGA (v532) ─────────────────────────────────────────────────────────────────
// Pedido del PO: elegir CUÁNDO empieza, CUÁNTO dura y hacerlo a VARIOS de una pasada. Antes era un
// `confirm()` que arrancaba hoy y duraba 7 días fijos.
// El aviso de `deloadWarnings` sigue AVISANDO sin bloquear: la decisión es suya («Carla y Luisa,
// que se están recuperando de una gripa» no es una señal que la app pueda ver en los datos).
function _dlFechaHoy(){ const d=new Date(); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10); }
function startDeloadFor(cid){
  const c=DB.clients.find(x=>x.id===cid); if(!c)return;
  if(typeof scheduleDeload!=='function')return;
  CUR.deloadFor=cid;
  const av=(typeof deloadWarnings==='function')?deloadWarnings(c,DB.history[cid]||[],Date.now()):[];
  const w=document.getElementById('dlm-warn');
  if(w) w.innerHTML=av.length
    ? '<div class="card" style="padding:10px 12px;background:var(--yll);border-left:3px solid var(--yl);margin-bottom:12px;font-size:12.5px;line-height:1.5">'
      +av.map(a=>esc(a)).join('<br>')+'</div>'
    : '';
  const f=document.getElementById('dlm-desde'); if(f){ f.min=_dlFechaHoy(); f.value=_dlFechaHoy(); }
  const d=document.getElementById('dlm-dias'); if(d) d.value=String(DELOAD_DAYS);
  // «También para»: el resto de asesorados CON plan y SIN descarga activa. Los que ya están en una
  // no salen — programarle otra encima es la puerta al doble recorte que `applyDueDeload` prohíbe.
  const otros=(DB.clients||[]).filter(x=>x.id!==cid && (x.routines||[]).length
    && !(typeof deloadState==='function'&&deloadState(x,Date.now())));
  const o=document.getElementById('dlm-otros');
  if(o) o.innerHTML=otros.length
    ? '<label class="flabel">También para</label>'
      +'<div style="max-height:150px;overflow-y:auto;border:1.5px solid var(--br);border-radius:var(--rsm);padding:8px 10px">'
      +otros.map(x=>'<label style="display:flex;align-items:center;gap:8px;padding:5px 0;font-size:13.5px;cursor:pointer">'
        +'<input type="checkbox" class="dlm-otro" value="'+esc(x.id)+'"> '+esc(x.name||'—')+'</label>').join('')
      +'</div>'
    : '';
  om('m-deload');
}
function deloadModalApply(){
  const cid=CUR.deloadFor; const c=DB.clients.find(x=>x.id===cid); if(!c){cm('m-deload');return;}
  const desdeStr=(document.getElementById('dlm-desde')||{}).value||_dlFechaHoy();
  const dias=parseInt((document.getElementById('dlm-dias')||{}).value)||DELOAD_DAYS;
  // La fecha del input viene sin hora: se ancla al MEDIODÍA local para que no se corra de día al
  // pasar por UTC (Colombia es UTC-5, así que un `T00:00Z` cae el día anterior aquí).
  const desde=new Date(desdeStr+'T12:00:00');
  if(isNaN(desde)){ if(typeof toast==='function')toast('Revisa la fecha'); return; }
  const ids=[cid].concat([...document.querySelectorAll('.dlm-otro:checked')].map(x=>x.value));
  const hoy=Date.now();
  let arrancadas=0, programadas=0;
  ids.forEach(id=>{
    const cl=DB.clients.find(x=>x.id===id); if(!cl)return;
    const plan=scheduleDeload(desde,dias,hoy); if(!plan)return;
    cl.deloadPlan=plan;
    // Si la fecha es HOY (o ya pasó) se aplica de una: programar algo para ahora mismo y dejarlo
    // esperando a que alguien abra la app sería el mismo botón, pero peor.
    const res=(typeof applyDueDeload==='function')?applyDueDeload(cl,hoy):null;
    if(res){ cl.routines=res.routines; cl.deload=res.deload; delete cl.deloadPlan; arrancadas++; }
    else programadas++;
  });
  sv('ax_c',DB.clients);
  cm('m-deload');
  renderDeloadPanel(c); renderDetailRoutines(c); renderShockCard(c);
  if(typeof renderClients==='function')renderClients();
  if(typeof toast==='function'){
    const partes=[];
    if(arrancadas)partes.push(arrancadas===1?'1 descarga activada':arrancadas+' descargas activadas');
    if(programadas)partes.push(programadas===1?'1 programada':programadas+' programadas');
    toast(partes.join(' · ')||'Sin cambios');
  }
}
function cancelDeloadPlanFor(cid){
  const c=DB.clients.find(x=>x.id===cid); if(!c)return;
  delete c.deloadPlan;
  sv('ax_c',DB.clients);
  renderDeloadPanel(c);
  if(typeof toast==='function')toast('Descarga programada cancelada');
}
function endDeloadFor(cid){
  const c=DB.clients.find(x=>x.id===cid); if(!c)return;
  if(typeof endDeload!=='function')return;
  const res=endDeload(c);
  c.routines=res.routines; delete c.deload;
  sv('ax_c',DB.clients);
  renderDeloadPanel(c); renderDetailRoutines(c); renderShockCard(c);
  if(typeof toast==='function')toast('Plan normal restaurado');
}

function renderShockCard(c){
  detailSummaryLater(); // v707 · el Resumen y las marcas leen lo que esta tarjeta decide
  const el=document.getElementById('d-shock'); if(!el)return;
  el.innerHTML='';el.style.display='none';CUR.shock=null;
  if(typeof shockTargets!=='function'||typeof shockPlan!=='function'||!c)return;
  // Quien YA está en descarga no recibe planes de choque: sería pedirle esfuerzo justo en la
  // semana en que la consigna es recuperar.
  if(typeof deloadState==='function'&&deloadState(c,Date.now()))return;
  const sessions=(DB.history[c.id]||[]);
  const tg=shockTargets(sessions,c,Date.now()); if(!tg)return;

  // ── Modo REBUILD: 3+ estancados pero entrenó a saltos → recuperar ritmo, NO descarga ──
  // La descarga a quien ya entrena poco es el consejo equivocado (baja aún más el volumen). AVI se
  // lo dice al coach y NO ofrece generar descarga: primero constancia.
  if(tg.mode==='rebuild'){
    if(_shockGlobalMuted(c.id))return;
    CUR.shock={cid:c.id,mode:'rebuild',count:tg.count,names:tg.names};
    // Cifra de constancia = la EVIDENCIA de por qué no es descarga. Se mide SIN contar la semana en
    // curso (un retornante que vuelve fuerte no es constancia establecida). Decimal con coma (es-CO).
    const _cad=String(tg.cadence).replace('.',',');
    const _plan=tg.plan+(tg.plan===1?' día':' días');
    // cadencia 0 = casi no entrenó las semanas previas (ausente / apenas volvió) → frase digna, no "~0".
    const _cadLine=tg.cadence>0
      ? `Viene entrenando <strong>~${_cad}</strong> de sus <strong>${_plan}</strong> por semana (sin contar esta).`
      : `Casi no entrenó las semanas previas (su plan son <strong>${_plan}</strong> por semana).`;
    el.style.display='block';
    el.innerHTML=`<div class="card" style="padding:12px 14px">
      <div class="ctitle" style="margin-bottom:4px">${_shockBolt()} ${tg.count} estancados — pero es por constancia</div>
      <div style="font-size:12px;color:var(--t2);line-height:1.55;margin-bottom:8px">${esc(tg.names.join(', '))} llevan rato sin subir, pero <strong>no ha venido entrenando parejo</strong>. Antes de tocar el plan, lo que más mueve la aguja es <strong>afianzar el ritmo</strong> — cuando sostenga la constancia unas semanas, revisamos si algo se estancó de verdad. (Una descarga ahora bajaría aún más el volumen: no es lo que necesita.)</div>
      <div style="background:var(--bll);border-radius:var(--rsm);padding:7px 10px;margin-bottom:10px;font-size:12px;color:var(--blt);line-height:1.5">${typeof aviIcon==='function'?aviIcon('calendar',13):'📅'} ${_cadLine}</div>
      <div style="display:flex;gap:6px">
        <button class="btn bp bsm" style="flex:1;min-height:36px" onclick="shockWriteRebuild()">${_coIco('pencil',13,'✍️')} Escribirle</button>
        <button class="btn bg bsm" style="min-height:36px" onclick="dismissShockGlobal()">Descartar</button>
      </div>
    </div>`;
    return;
  }

  // ── Modo GLOBAL: fatiga sistémica → semana de descarga (no N protocolos) ──
  if(tg.mode==='global'){
    if(_shockGlobalMuted(c.id))return;
    CUR.shock={cid:c.id,mode:'global',count:tg.count,names:tg.names};
    el.style.display='block';
    el.innerHTML=`<div class="card" style="padding:12px 14px">
      <div class="ctitle" style="margin-bottom:4px">${_shockBolt()} Atención — ${tg.count} ejercicios plantados a la vez</div>
      <div style="font-size:12px;color:var(--t2);line-height:1.55;margin-bottom:10px">${esc(tg.names.join(', '))} se estancaron a la vez. Eso ya no es un problema de un ejercicio: es <strong>fatiga acumulada</strong> (sueño, comida o estrés cuentan). Lo correcto es una <strong>semana de descarga</strong>, no forzar cada uno.</div>
      <button class="btn bp bsm" style="width:100%;min-height:38px;margin-bottom:8px" onclick="shockDeload()">Generar semana de descarga</button>
      <div style="display:flex;gap:6px">
        <button class="btn bg bsm" style="flex:1;min-height:36px" onclick="shockWriteGlobal()">${_coIco('pencil',13,'✍️')} Escribirle</button>
        <button class="btn bg bsm" style="min-height:36px" onclick="dismissShockGlobal()">Descartar</button>
      </div>
    </div>`;
    return;
  }

  // ── Modo MULTI: 1-2 secciones (una por músculo). Filtra los targets muteados por ejercicio. ──
  const targets=[];
  tg.targets.forEach(t=>{
    if(_shockMuted(c.id,t.name))return;
    const plan=shockPlan(c,t.name,sessions,DB.exercises,Date.now());
    if(!plan||!plan.options.length)return;
    targets.push({exName:t.name,also:(t.also||[]),plan});
  });
  if(!targets.length)return; // todos muteados o sin plan aplicable
  // El plan vive en memoria (CUR.shock): los onclick van por ÍNDICE de sección+opción, así ningún
  // dato del usuario (nombre de ejercicio/variante) se interpola dentro de un atributo.
  CUR.shock={cid:c.id,mode:'multi',targets};
  const multi=targets.length>1;
  el.style.display='block';
  el.innerHTML=`<div class="card" style="padding:12px 14px">
    <div class="ctitle" style="margin-bottom:8px">${_shockBolt()} ${multi?'Planes de choque':'Plan de choque'}</div>
    ${targets.map((T,ti)=>`<div style="padding:9px 0;border-top:1px solid var(--br)">
      <div style="font-size:13px;font-weight:700;margin-bottom:3px">${esc(T.exName)}</div>
      ${_shockAnalysisLine(T.plan.analysis)}
      ${T.also.length?`<div style="background:var(--gl);border-radius:var(--rsm);padding:6px 9px;margin-bottom:8px;font-size:11px;color:var(--gt);line-height:1.5">${esc(T.also.join(', '))} también se plantó — destrabemos este primero.</div>`:''}
      ${T.plan.warnings.map(w=>`<div style="background:var(--orl);border:1px solid var(--or);border-radius:var(--rsm);padding:7px 9px;margin-bottom:8px;font-size:12px;line-height:1.5">${esc(w)}</div>`).join('')}
      ${T.plan.options.map((o,oi)=>`<div style="padding:7px 0 3px">
        <div style="font-size:13px;font-weight:700;margin-bottom:2px">${esc(o.title)}</div>
        <div style="font-size:12px;color:var(--t2);line-height:1.5;margin-bottom:7px">${esc(o.desc)}</div>
        <button class="btn bp bsm" style="min-height:36px" onclick="applyShock(${ti},${oi})">Aplicar</button>
      </div>`).join('')}
      <div style="margin-top:8px"><button class="btn bg bsm" style="min-height:36px" onclick="shockWrite(${ti})">${_coIco('pencil',13,'✍️')} Escribirle</button></div>
    </div>`).join('')}
    <div style="display:flex;margin-top:10px">
      <button class="btn bg bsm" style="min-height:36px" onclick="dismissShock()">${multi?'Descartar todos':'Descartar'}</button>
    </div>
  </div>`;
}
// ── Hábitos: adherencia de agua del asesorado (I2) — el COACH la ve en la ficha ──
// Los datos viven en client.habits (sincronizan como painCare, ya viajan). Meta = plan del
// coach (nut.water) o peso, vía waterGoalFor puro. OCULTO si 0 días registrados
// (progressive disclosure: ni tarjeta vacía ni regaño al asesorado). Solo lectura.
function renderCoachHabitsCard(c){
  const el=document.getElementById('d-habits'); if(!el)return;
  el.innerHTML='';el.style.display='none';
  if(typeof waterAdherence!=='function'||typeof waterGoalFor!=='function'||!c)return;
  const nut=(DB.nutrition||{})[c.id];
  const goal=waterGoalFor(c,nut);
  const a=waterAdherence(c.habits||{},goal,new Date());
  if(a.loggedDays===0)return; // nada registrado → no mostrar (sin tarjeta vacía)
  // Puntos: lleno (azul) = cumplió la meta ese día; vacío (aro gris) = no. Título con el conteo.
  const dots=a.week.map(d=>`<span title="${d.n} vaso${d.n!==1?'s':''}" style="width:13px;height:13px;border-radius:50%;box-sizing:border-box;${d.met?'background:var(--bl)':'background:transparent;border:2px solid var(--br2)'}"></span>`).join('');
  const done=a.metDays===7?'Cumplió la meta los 7 días 💧':`Cumplió la meta ${a.metDays} de los últimos 7 días`;
  el.style.display='block';
  el.innerHTML=`<div class="card" style="padding:12px 14px">
    <div class="ctitle" style="margin-bottom:9px">${_coIco('droplet',15,'💧')} Hidratación</div>
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:9px">${dots}</div>
    <div style="font-size:12.5px;color:var(--t2);line-height:1.5">${done} · meta ${goal} vaso${goal!==1?'s':''}/día</div>
  </div>`;
}
// ══════════════════════════════════════════════════════════════════════
// F4 — LO QUE VE EL COACH DEL REGISTRO DE COMIDA
// ──────────────────────────────────────────────────────────────────────
// Decisión del PO (§9.2 del plan): ve el DETALLE completo, y el asesorado lo sabe desde antes de
// registrar nada. Sin ver QUÉ comió, un «no cumplió» no dice si fue el pan de la noche o que se
// saltó el desayuno — y entonces el coach no puede corregir nada.
let _flDiaAbierto=null;   // qué día tiene el detalle desplegado (null = ninguno)
function _flCoachTargets(c){
  // Los objetivos POR DÍA salen del mismo motor que ve el asesorado (`nutWeekTargets`), no de
  // una cuenta paralela: si se separan, coach y asesorado ven planes distintos (lección v435).
  try{
    if(typeof nutBaseFor!=='function'||typeof nutWeekTargets!=='function')return null;
    const peso=nutWeightFor(c,(DB.bodyweight||{})[c.id]);
    const base=nutBaseFor(c,(DB.nutrition||{})[c.id],peso);
    const sem=base?nutWeekTargets(base,c.routines):null;
    if(!sem)return null;
    const map={}; sem.days.forEach(d=>{map[d.dayIndex]=d.target;});
    return map;
  }catch(e){ return null; }
}
// 🔴 EL UMBRAL DE «SE ESTÁ DESVIANDO» ES EL MISMO ANCHO QUE LA FRANJA QUE VE EL ASESORADO.
// Era un `12` escrito aquí y otro `0.12` en avi-core: dos números que significan lo mismo en dos
// archivos distintos, o sea la contradicción de v435/v444 esperando su turno — el coach viendo
// una alerta naranja por el mismo día en que la app le dice a ella «✓ vas en tu franja».
// Se DERIVA del ancho, y hay un test que impide separarlos. `>` y no `>=`: justo en el borde la
// persona está DENTRO, así que el coach no puede verlo como desvío.
const _FL_DESVIO_MEDIO=(typeof FOODLOG_BAND==='number')?Math.round(FOODLOG_BAND*100):12;
function _flDesvioChip(et,pct,unidad,prom,meta){
  if(pct==null)return `<div style="flex:1;text-align:center;font-size:11px;color:var(--t3)">${et}<br>sin plan</div>`;
  const grave=Math.abs(pct)>=25, medio=Math.abs(pct)>_FL_DESVIO_MEDIO;
  const col=grave?'var(--rdt)':(medio?'var(--ort)':'var(--gt)');
  const bg=grave?'var(--rdl)':(medio?'var(--orl)':'var(--gl)');
  return `<div style="flex:1;min-width:0;text-align:center;background:${bg};border-radius:var(--rsm);padding:7px 3px">
    <div style="font-size:14px;font-weight:800;color:${col}">${pct>0?'+':''}${pct}%</div>
    <div style="font-size:10px;color:var(--t2)">${et}</div>
    <div style="font-size:9.5px;color:var(--t3)">${prom}${unidad} de ${meta}${unidad}</div>
  </div>`;
}
// ── Corregir un récord (pedido del PO, 2026-08-08) ───────────────────────────────────────────
// NACE DE UN CASO REAL: Nayla tenía «Patada de Glúteo en Polea 30 kg» y de verdad levantaba 15
// (anotó el número de la placa de la máquina, no la carga). Hasta hoy NO HABÍA forma de corregir
// un récord: solo se escriben solos cuando alguien supera su marca. Y un récord falso hace daño
// por tres lados — nadie puede volver a superarlo, infla la gráfica de progreso y **envenena el
// peso que la app le sugiere** (`suggestFromPR` sale del PR). Esto último es lo que el PO quiere
// arreglar: «que los pesos sugeridos sean pesos de récords reales».
//
// 🔒 SOLO EL COACH. Si el asesorado pudiera editar su propio récord podría inflarlo, y de ahí
// cuelgan el muro de comunidad y las medallas. Misma doctrina que el resto: AVI propone, el coach
// aprueba. Por eso vive en `p-detail` y no en el perfil del asesorado.
function renderCoachPRsCard(c){
  const el=document.getElementById('d-prs'); if(!el)return;
  const prs=(DB.prs&&DB.prs[c.id])||{};
  const list=Object.entries(prs)
    .filter(([,p])=>p&&typeof p==='object')
    .sort((a,b)=>new Date(b[1].date||0)-new Date(a[1].date||0));
  if(!list.length){ el.style.display='none'; el.innerHTML=''; return; }
  el.style.display='block';
  // 9-oct-2026 · «los récords se ven muy largos» (PO). Medido en el respaldo del 7-oct: la mediana
  // es 24 récords por persona y el máximo 42 → la tarjeta medía hasta tres pantallas. Abre con los
  // PR_CARD_VISIBLE más recientes (la lista ya viene del más nuevo al más viejo, que es lo que se
  // corrige: un récord mal anotado se nota a los pocos días) y el resto queda a un toque, en el
  // sitio. «Corregir» pasa a ser un lápiz de 36 px: le devuelve al nombre el ancho del botón.
  // 🔴 El valor va DEBAJO del nombre, no al lado: al lado, con la letra en «Muy grande» a 360 px
  // el nombre quedaba en 51 px y se partía a mitad de palabra (lo midió Lucas QA, 9-oct).
  if(_prCardLast!==c.id){ _prCardOpen=null; _prCardLast=c.id; }
  const abierta=_prCardOpen===c.id;
  const visibles=abierta?list:list.slice(0,PR_CARD_VISIBLE);
  const fila=([exId,p])=>{
    const unit=p.unit||'kg';
    const val=p.val!=null?p.val:p.kg;
    const nomEsc=esc(p.name||exId);
    return `<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid var(--br)">
      <div style="flex:1;min-width:0">
        <div class="pr-nm" style="font-size:13px;color:var(--t1);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;line-height:1.3;overflow-wrap:break-word">${nomEsc}</div>
        <div style="font-size:12px;font-weight:700;color:var(--t1)">${esc(String(val))} ${esc(unit)}${p.reps?`<span style="font-weight:500;color:var(--t2)"> × ${esc(String(p.reps))} ${esc(typeof repsUnitOf==='function'?repsUnitOf(exId):'reps')}</span>`:''}</div>
      </div>
      <button class="btn bg bsm" style="flex-shrink:0;min-height:36px;min-width:36px;padding:0;display:inline-flex;align-items:center" aria-label="Corregir el récord de ${nomEsc}" title="Corregir" onclick="coachEditPR('${escJs(exId)}')">${_coIco('pencil',15,'✎')}</button>
    </div>`;
  };
  const resto=list.length-PR_CARD_VISIBLE;
  const toggle=resto>0?`<button class="btn bg bsm" data-prtoggle style="width:100%;margin-top:8px;min-height:36px" onclick="prCardToggle('${escJs(c.id)}')">${abierta?'Ver menos':`Ver los ${list.length} récords`}</button>`:'';
  el.innerHTML=`<div class="card"><div class="ch"><div class="ctitle">${_coIco('trophy',15,'🏆')} Récords</div></div>
    <div class="cb">
      <div style="font-size:12px;color:var(--t2);line-height:1.55;margin-bottom:4px">De aquí sale el peso que la app le sugiere. Si una marca quedó mal anotada, corrígela y la sugerencia se corrige con ella.</div>
      ${visibles.map(fila).join('')}
      ${toggle}
    </div></div>`;
}

// v815 · «SERIES POR MÚSCULO» en la ficha (pestaña Entreno). SOLO el coach (decisión del dueño, 18-dic): promedio por
// semana de las últimas 4 semanas con la regla de VOLUMEN de `volumenCredito` (1 al músculo que trabaja el ejercicio,
// ½ al que ayuda moviendo) y la zona de `volumenEstado` (<6 poco · 6-10 justo · 10-20 en la zona · >20 mucho).
// Sin entrenos en esas 4 semanas la tarjeta no sale (el historial de abajo ya lo dice).
function _volMapaDe(){
  const porNombre={};
  return ex=>{
    if(typeof MM_EX==='undefined'||!ex) return null;
    if(ex.id&&MM_EX[ex.id]) return MM_EX[ex.id];
    const nm=(typeof _normExName==='function')?_normExName(ex.name):String(ex.name||'').trim().toLowerCase();
    if(!nm) return null;
    if(!(nm in porNombre)){ const hit=(DB.exercises||[]).find(e=>e&&e.id&&MM_EX[e.id]&&((typeof _normExName==='function')?_normExName(e.name):String(e.name||'').trim().toLowerCase())===nm); porNombre[nm]=hit?MM_EX[hit.id]:null; }
    return porNombre[nm];
  };
}
function renderCoachVolumen(clientId){
  const el=document.getElementById('d-volmus'); if(!el) return;
  const sessions=(DB.history&&DB.history[clientId])||[];
  const v=volumenSemanal(sessions,Date.now(),_volMapaDe());
  if(!v.entrenos){ el.style.display='none'; el.innerHTML=''; return; }
  const MAX=32, pct=n=>Math.min(n,MAX)/MAX*100, num=n=>String(n).replace('.',',');
  const CHIP={poco:'Poco',justo:'Justo',zona:'En la zona',mucho:'Mucho'};
  const filas=v.porMusculo.map(m=>`<div class="vm-row"><div class="vm-mn">${esc(m.label)}</div>`+
    `<div class="vm-bar" aria-hidden="true"><div class="vm-band" style="left:${pct(10)}%;width:${pct(20)-pct(10)}%"></div><div class="vm-min" style="left:${pct(6)}%"></div>`+
    `<div class="vm-fill ${m.estado}" style="width:${m.series?Math.max(pct(m.series),1.5):0}%"></div></div>`+
    `<div class="vm-num">${num(m.series)}</div><div class="vm-chip ${m.estado}">${CHIP[m.estado]}</div></div>`).join('');
  const bajos=v.porMusculo.filter(m=>m.estado==='poco').map(m=>m.label.toLowerCase());
  const ico=(n,f)=>typeof aviIcon==='function'?aviIcon(n,14):f;
  el.style.display='';
  el.innerHTML=`<div style="font-size:14px;font-weight:700;margin-bottom:9px">${ico('dumbbell','💪')} Series por músculo</div>
    <div class="card vm-card"><div class="cb">
      <div class="vm-sub">Promedio por semana · ${v.semanas===1?'última semana':'últimas '+v.semanas+' semanas'} · ${v.entrenos} ${v.entrenos===1?'entreno':'entrenos'}</div>
      <div class="vm-leg"><span><i class="vm-lb"></i>zona que más rinde: 10 a 20</span><span><i class="vm-lm"></i>mínimo: 6</span></div>
      ${filas}
      ${bajos.length?`<div class="vm-aviso">${ico('alert','⚠️')} Por debajo de 6 series: <b>${esc(bajos.join(', '))}</b></div>`:''}
      <div class="vm-pie">Cuenta 1 el músculo que trabaja el ejercicio y ½ el que ayuda (el tríceps en el press de pecho). Abdomen, cardio y saltos no suman de rebote.</div>
    </div></div>`;
}
// Cuántos récords se ven al abrir la ficha, y de quién está desplegada la lista. En memoria y por
// asesorado: cambiar de ficha la vuelve a cerrar (también al volver a la primera).
const PR_CARD_VISIBLE=6;
let _prCardOpen=null, _prCardLast=null;
function prCardToggle(cid){
  // Al PLEGAR, la tarjeta se encoge ~900 px por ENCIMA del botón y el navegador no puede anclar
  // el scroll (el innerHTML se reemplaza entero): la persona quedaba mirando otras tarjetas, con
  // «Ver los N» fuera de la pantalla por arriba (lo midió Lucas QA). Se deja el botón donde estaba
  // el dedo. Al DESPLEGAR no: ahí lo que se quiere ver son las filas nuevas, que salen debajo.
  const plegando=_prCardOpen===cid;
  const antes=plegando?document.querySelector('#d-prs [data-prtoggle]'):null;
  const y0=antes?antes.getBoundingClientRect().top:null;
  _prCardOpen=plegando?null:cid;
  const c=DB.clients.find(x=>x.id===cid); if(c) renderCoachPRsCard(c);
  const despues=y0!=null?document.querySelector('#d-prs [data-prtoggle]'):null;
  if(!despues) return;
  const dy=despues.getBoundingClientRect().top-y0;
  let sc=despues.parentElement;
  while(sc&&sc!==document.body){ const oy=getComputedStyle(sc).overflowY; if((oy==='auto'||oy==='scroll')&&sc.scrollHeight>sc.clientHeight) break; sc=sc.parentElement; }
  if(sc&&sc!==document.body) sc.scrollTop+=dy; else window.scrollBy(0,dy);
}
// Corregir = escribir el valor bueno, o borrar el récord si nunca existió. Borrar NO es destructivo
// de verdad: si vuelve a levantar ese peso, el récord se vuelve a crear solo en la siguiente sesión.
// Va por MODAL y no por `prompt()`: la app no usa diálogos nativos en ningún sitio, y además
// bloquean cualquier harness (el CDP se queda esperando y no vuelve).
let _prfixId=null;
function coachEditPR(exId){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const p=((DB.prs||{})[c.id]||{})[exId]; if(!p)return;
  _prfixId=exId;
  const unit=p.unit||'kg';
  const actual=p.val!=null?p.val:p.kg;
  const ex=document.getElementById('prfix-ex');
  if(ex)ex.innerHTML=`<b>${esc(p.name||exId)}</b> — hoy dice <b>${esc(String(actual))} ${esc(unit)}</b>${p.reps?` × ${esc(String(p.reps))} ${esc(typeof repsUnitOf==='function'?repsUnitOf(exId):'reps')}`:''}`;
  const inp=document.getElementById('prfix-val');
  if(inp)inp.value=String(actual);
  om('m-prfix');
}
function prfixSave(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c||!_prfixId)return;
  const p=((DB.prs||{})[c.id]||{})[_prfixId]; if(!p)return;
  const inp=document.getElementById('prfix-val');
  const n=parseFloat(String((inp&&inp.value)||'').replace(',','.'));
  // Mismo tope de cordura que la entrada de series: un récord también entra al historial.
  if(!isFinite(n)||n<=0||n>1000){ toast('Escribe un número entre 0 y 1000'); return; }
  const unit=p.unit||'kg';
  const actual=p.val!=null?p.val:p.kg;
  DB.prs[c.id][_prfixId]=Object.assign({},p,{
    val:n, kg:unit==='kg'?n:0,
    // 🔴 La fecha NO se toca: es la fecha en que OCURRIÓ, no la de la corrección. Moverla haría
    // que un récord viejo pareciera reciente y dispararía el «¡nuevo récord!» del pulso del coach.
    corregido:new Date().toISOString(), corregidoDe:actual,
  });
  svNow('ax_pr',DB.prs);
  cm('m-prfix'); _prfixId=null;
  toast(`Récord corregido: ${n} ${unit}`);
  renderCoachPRsCard(c);
}
function prfixDelete(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c||!_prfixId)return;
  const p=((DB.prs||{})[c.id]||{})[_prfixId];
  if(!confirm(`¿Borrar el récord de ${(p&&p.name)||_prfixId}?\n\nSi vuelve a levantar ese peso, se crea de nuevo solo.`))return;
  // 🔴 v620 · Un `delete` solo NO borra: `mergePRs` es una unión y la copia vieja de su teléfono
  //    lo devolvía en la primera fusión. Se deja LÁPIDA con el número que se quitó, en el perfil
  //    (no en `prs`: la medalla pública cuenta sus claves). Se guarda el perfil ANTES que los
  //    récords, para que ninguna lectura vea el récord ya ido sin su lápida.
  const _val=p?(p.val!=null?p.val:(p.kg||0)):0;
  c.prTombs=prTombsPrune(Object.assign({},c.prTombs||{},{[_prfixId]:{at:new Date().toISOString(),val:_val}}));
  svNow('ax_c',DB.clients);
  delete DB.prs[c.id][_prfixId];
  svNow('ax_pr',DB.prs);
  cm('m-prfix'); _prfixId=null;
  toast('Récord borrado');
  renderCoachPRsCard(c);
}

function renderCoachFoodLogCard(c){
  const el=document.getElementById('d-foodlog'); if(!el)return;
  el.innerHTML='';el.style.display='none';
  if(!c||typeof foodLogAdherence!=='function')return;
  const targets=_flCoachTargets(c);
  const a=foodLogAdherence(c.foodlog,targets,new Date(),7);
  if(!a.registrados)return;             // nada registrado → sin tarjeta vacía
  // 🔴 LOS PUNTOS ERAN BINARIOS («registró / no registró») mientras ella leía «✓ vas en tu
  // franja» del MISMO día: el coach no podía ver en qué días le sale bien. Y el promedio de
  // abajo no lo dice, porque CANCELA — medido: una semana con un día a −30% y otro a +40% le
  // sale al coach como «desvío 3%», que se lee como «va perfecta», y ella estuvo dentro de su
  // franja 3 de 6 días. Son dos preguntas distintas y las dos valen, así que la fila pasa a
  // franja y el promedio SE QUEDA.
  // Sin plan con qué comparar, `estados` es null y se cae al binario de siempre: decir «está en
  // su franja» sin franja sería inventarla.
  const estados=(typeof foodLogWeekStates==='function'&&targets)
    ? foodLogWeekStates(c.foodlog,targets,new Date(),7) : null;
  const VOC=(typeof FL_ESTADO_UI==='object'&&FL_ESTADO_UI)?FL_ESTADO_UI:null;
  const dots=(estados||a.week).map(d=>{
    const lleno=d.n>0;
    const abierto=_flDiaAbierto===d.day;
    const e=(estados&&VOC)?(VOC[d.estado]||VOC.vacio):null;
    const marca=e?(d.estado==='dentro'?'✓':(d.estado==='bajo'?'▼':(d.estado==='alto'?'▲':(lleno?'·':'')))):(lleno?'':'·');
    const tip=e?`${d.day} · ${e.su}${lleno?' ('+d.kcal+' kcal)':''}`:`${d.day}${lleno?': '+d.kcal+' kcal':': sin registrar'}`;
    const pinta=e
      ? `background:var(${e.bg});color:var(${e.fg});border:1px solid var(--br)`
      : (lleno?'background:var(--or);color:#fff;border:none':'background:transparent;color:var(--t3);border:2px solid var(--br2)');
    return `<button type="button" title="${esc(tip)}" onclick="flCoachDia('${d.day}')"
      style="width:22px;height:22px;border-radius:50%;box-sizing:border-box;padding:0;cursor:pointer;font-size:9px;font-weight:800;
      ${pinta}
      ${abierto?';outline:2px solid var(--t1);outline-offset:1px':''}">${marca}</button>`;
  }).join('');
  // La misma cuenta que ella ve en su fila, con la MISMA función — no una resta paralela.
  const cnt=(estados&&typeof foodLogBandCount==='function')?foodLogBandCount(estados):null;
  let html=`<div class="card" style="padding:12px 14px">
    <div class="ctitle" style="margin-bottom:9px">${_coIco('utensils',15,'🍽️')} Su comida</div>
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:9px">${dots}</div>
    <div style="font-size:12.5px;color:var(--t2);line-height:1.5;margin-bottom:${a.desvio?'10px':'0'}">
      Registró <b>${a.registrados}</b> de los últimos ${a.dias} días${cnt?` · <b style="color:var(--t1)">${cnt.dentro} de ${cnt.registrados}</b> ${cnt.registrados===1?'le quedó':'le quedaron'} en su franja`:''}</div>`;
  if(a.desvio){
    html+=`<div style="display:flex;gap:5px;margin-bottom:8px">
      ${_flDesvioChip('calorías',a.desvio.kcal,'',a.prom.kcal,a.meta.kcal)}
      ${_flDesvioChip('proteína',a.desvio.p,'g',a.prom.p,a.meta.p)}
      ${_flDesvioChip('carbos',a.desvio.c,'g',a.prom.c,a.meta.c)}
      ${_flDesvioChip('grasas',a.desvio.f,'g',a.prom.f,a.meta.f)}
    </div>
    <div style="font-size:11px;color:var(--t3);line-height:1.5">Promedio de los <b>${a.registrados} días que registró</b>, contra su plan. Los días sin registrar no cuentan.</div>`;
  }else{
    html+=`<div style="font-size:11.5px;color:var(--t3);line-height:1.5">Todavía no tiene plan nutricional con el cual comparar.</div>`;
  }
  if(a.parcial)html+=`<div style="font-size:11px;color:var(--ort);margin-top:6px">Algún alimento no trae todos sus datos: el promedio va incompleto.</div>`;
  if(_flDiaAbierto)html+=_flCoachDetalleHtml(c,_flDiaAbierto);
  else html+=`<div style="font-size:11px;color:var(--t3);margin-top:8px">Toca un día para ver qué comió.</div>`;
  html+=`</div>`;
  el.style.display='block';
  el.innerHTML=html;
}
function _flCoachDetalleHtml(c,dayKey){
  const arr=(((c.foodlog||{}).d)||{})[dayKey]||[];
  if(!arr.length)return `<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--br);font-size:12px;color:var(--t3)">${esc(typeof fechaDiaTexto==='function'?fechaDiaTexto(dayKey):dayKey)} — no registró nada ese día.</div>`;
  const orden=arr.slice().sort((a,b)=>(a.ts-b.ts));
  let html=`<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--br)">
    <div style="font-size:12px;font-weight:800;color:var(--t1);margin-bottom:7px">${esc(typeof fechaDiaTexto==='function'?fechaDiaTexto(dayKey):dayKey)}</div>`;
  FOODLOG_MEALS.forEach(m=>{
    const items=orden.filter(e=>e.meal===m); if(!items.length)return;
    const kc=Math.round(items.reduce((a,e)=>a+(parseFloat(e.kcal)||0),0));
    html+=`<div style="margin-bottom:7px">
      <div style="font-size:11px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.4px">${esc(FOODLOG_MEAL_LABEL_COACH[m]||m)} · ${fmtMiles(kc)} kcal</div>`;
    items.forEach(e=>{
      html+=`<div style="font-size:12px;color:var(--t1);padding:3px 0">• ${esc(e.name||'Alimento')} <span style="color:var(--t3)">${esc(e.g)} g${e.kcal==null?'':' · '+esc(e.kcal)+' kcal'}</span></div>`;
    });
    html+=`</div>`;
  });
  return html+`</div>`;
}
const FOODLOG_MEAL_LABEL_COACH={desayuno:'Desayuno',media_m:'Media mañana',almuerzo:'Almuerzo',media_t:'Media tarde',cena:'Cena'};
function flCoachDia(dayKey){
  _flDiaAbierto=(_flDiaAbierto===dayKey)?null:dayKey;
  const c=DB.clients.find(x=>x.id===CUR.clientId);
  if(c)renderCoachFoodLogCard(c);
}

// Abre el chat con el mensaje YA ESCRITO — el coach lo edita y lo envía. Jamás se envía solo.
function _shockChat(cid,msg){
  if(typeof openCoachChat!=='function')return;
  openCoachChat(cid); // openCoachChat vacía el textarea al abrir → prellenar DESPUÉS
  const ta=document.getElementById('cchat-in'); if(!ta)return;
  ta.value=msg||'';
  if(typeof _cchatGrow==='function')_cchatGrow(ta);
  ta.focus();
}
// Aplica la opción `oi` del target `ti` a la rutina. Muta SOLO ese ejercicio → los otros targets
// siguen visibles. Prellena el chat con el mensaje de esa opción.
function applyShock(ti,oi){
  const S=CUR.shock; if(!S||S.mode!=='multi')return;
  const T=S.targets[ti]; if(!T)return;
  const opt=T.plan.options[oi]; if(!opt)return;
  const c=DB.clients.find(x=>x.id===S.cid); if(!c)return;
  c.routines=applyShockOption(c.routines||[],T.exName,opt,DB.exercises);
  sv('ax_c',DB.clients);
  _shockMute(S.cid,T.exName);
  renderDetailRoutines(c);renderShockCard(c);renderHome();
  toast('✅ Plan aplicado a la rutina de '+(c.name||'').split(' ')[0]);
  _shockChat(S.cid,opt.msg);
}
// Escribirle SIN tocar la rutina: usa el mensaje de la opción recomendada (la primera) de ese target.
function shockWrite(ti){
  const S=CUR.shock; if(!S||S.mode!=='multi')return;
  const T=S.targets[ti]; if(!T||!T.plan.options.length)return;
  _shockChat(S.cid,T.plan.options[0].msg);
}
// Descartar: silencia TODOS los targets visibles (mute por ejercicio) y re-renderiza.
function dismissShock(){
  const S=CUR.shock; if(!S||S.mode!=='multi')return;
  S.targets.forEach(T=>_shockMute(S.cid,T.exName));
  const c=DB.clients.find(x=>x.id===S.cid);
  if(c)renderShockCard(c);
}
// ── Modo global: descarga / escribir / descartar ──
// v434: ya NO abre el generador. Antes marcaba #mg-deload y regeneraba la semana → el asesorado
// recibía OTRA rutina (queja del PO). Ahora activa la descarga sobre el plan que YA tiene.
function shockDeload(){
  const S=CUR.shock; if(!S||S.mode!=='global')return;
  CUR.clientId=S.cid;
  startDeloadFor(S.cid);
}
function shockWriteGlobal(){
  const S=CUR.shock; if(!S||S.mode!=='global')return;
  const first=(((DB.clients.find(x=>x.id===S.cid)||{}).name||'').split(' ')[0])||'';
  _shockChat(S.cid,first+', vi que varios ejercicios se te estancaron a la vez. Esta semana bajamos revoluciones a propósito: es una descarga programada para recuperar, no un retroceso. Volvemos con todo la próxima 💪');
}
// Rebuild: escribirle enfocado en volver al ritmo (nada de descarga; nada toca la rutina).
function shockWriteRebuild(){
  const S=CUR.shock; if(!S||S.mode!=='rebuild')return;
  const first=(((DB.clients.find(x=>x.id===S.cid)||{}).name||'').split(' ')[0])||'';
  _shockChat(S.cid,first+', he visto que varios ejercicios llevan rato sin subir, pero también que las últimas semanas fueron a saltos. No es para preocuparse: lo primero es volver a un ritmo parejo, aunque sean sesiones cortas. En cuanto retomemos la constancia tu cuerpo vuelve a responder, y ahí sí ajustamos lo que haga falta 💪');
}
function dismissShockGlobal(){
  const S=CUR.shock; if(!S)return;
  _shockGlobalMute(S.cid);
  const c=DB.clients.find(x=>x.id===S.cid);
  if(c)renderShockCard(c);
}

// v746 · lo que el coach quiere saber de una rutina de su plantilla: qué ejercicio SUYO se cambió y por cuál.
function _plCambioTag(e){
  if(!e||!e.plantillaReemplazo)return '';
  const por=e.plantillaMotivo==='carga'?'por el peso de la persona (prioriza máquinas)':'por una limitación declarada';
  return `<div class="exmet" style="color:var(--gt)">↔ Cambia «${esc(e.plantillaReemplazoNombre||e.plantillaReemplazo)}» de tu plantilla ${por}</div>`;
}
function renderDetailRoutines(c){
  const con=document.getElementById('d-routines');
  if(!(c.routines||[]).length){con.innerHTML='<div class="empty" style="padding:18px 0"><div class="eico" style="color:var(--g2)">'+_coIco('clipboard',34,'📋')+'</div><div class="etxt">Sin rutinas todavía</div><div class="esub">Crea la primera para este asesorado</div></div>';return}
  con.innerHTML='';
  const _limKeys=limitationsFor(c,Date.now()).keys; // sus lesiones Y el dolor que reportó
  c.routines.forEach((r,ri)=>{
    const exN=(r.exercises||[]).length;
    const totS=(r.exercises||[]).reduce((s,e)=>s+(parseInt(e.sets)||0),0);
    const div=document.createElement('div');div.className='rc';

    // Vista previa del calentamiento. 🔴 v721 · tiene que ser EL QUE ESA PERSONA VA A HACER: hasta
    // v720 llamaba al motor sin el desplazamiento del plan (v644 lo cableó en «Hoy» y en el editor, y
    // esta tercera superficie se quedó fuera) e ignoraba la lista propia, así que con una lista a mano
    // el coach revisaba un calentamiento que nadie entrenaba. Con las recetas por sexo la diferencia
    // habría sido una receta entera.
    const wu = exN ? buildWarmup(r.exercises,_limKeys,wuOptsFor(c,r)) : null;
    const _wuPropia=(Array.isArray(r.warmup)&&r.warmup.length)?wuListaVigente(r.warmup,findWarmupEx).map(id=>findWarmupEx(id)).filter(Boolean):[];
    // v761 · si la persona armó el SUYO para este día, ese es el que hace (persona > coach > receta): la vista previa lo
    // muestra y lo dice, para que el coach no revise ni cambie un calentamiento que nadie entrena (la lección de v721).
    const _wuSuya=wuListaVigente(c.warmupOwn&&c.warmupOwn[r.id],findWarmupEx).map(id=>findWarmupEx(id)).filter(Boolean);
    const _wuYo=typeof isSelfClient==='function'&&isSelfClient(c);
    const _wuNom=esc((c.name||'').split(' ')[0])||'Esta persona';
    const _wuNotaSuya=_wuSuya.length?`<div class="wu-suya-nota" style="font-size:11px;color:var(--t2);padding:2px 0 8px">${_wuYo?'Armaste tu propio calentamiento para este día y es el que haces.':_wuNom+' armó su propio calentamiento para este día y es el que hace. Si cambias el de la rutina, lo verá solo si toca «Volver al calentamiento».'}</div>`:'';
    const _wuLista=_wuSuya.length?_wuSuya:_wuPropia;
    // v721 · sin emojis (el PO, 24-oct): numerado como lo ve la persona, y los títulos con el ícono de la marca.
    const _wupFila=(e,n)=>`<div style="font-size:12px;color:var(--t2);padding:4px 0;border-bottom:1px solid var(--br)"><span style="display:inline-block;min-width:18px;font:700 11px 'JetBrains Mono',monospace;color:var(--gt)">${n}</span>${esc(e.name)} <span style="color:var(--t3)">· ${esc(e.reps)}</span></div>`;
    // v761 · la vista previa también va en los tres grupos (cardio → colchoneta → de pie), con su rótulo.
    const _wupTit=(k,primero)=>{const r=WU_POS_ROTULO[k];return `<div style="font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--t3);margin:${primero?'0':'8px'} 0 6px">${r.n} · ${r.titulo}</div>`;};
    const _wupGrupos=(piezas)=>{const g=wuAgrupar(piezas);let n=0,prim=true;return WU_POS.map(k=>{if(!g[k].length)return '';const h=_wupTit(k,prim)+g[k].map(e=>_wupFila(e,++n)).join('');prim=false;return h;}).join('');};
    const _wupN=_wuLista.length||(wu?(wu.general?1:0)+wu.piso.length+wu.pie.length:0);
    const wuPreview = (wu&&_wupN) ? `
      <div style="margin-top:10px;background:var(--bg);border:1px solid var(--br);border-radius:var(--rsm);overflow:hidden">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 12px;border-bottom:1px solid var(--br);cursor:pointer" onclick="this.nextElementSibling.classList.toggle('open');this.querySelector('.wupchev').style.transform=this.nextElementSibling.classList.contains('open')?'rotate(180deg)':'rotate(0deg)'">
          <div style="font-size:12px;font-weight:700;color:var(--t2)"><span style="color:var(--g2);margin-right:5px">${_coIco('flame',13,'')}</span>Calentamiento — ${_wuSuya.length?(_wuYo?'el tuyo':'el de '+_wuNom):(_wuPropia.length?'tu lista':esc(wu.sessionLabel))}</div>
          <div style="display:flex;align-items:center;gap:6px">
            <span style="font-size:11px;color:var(--t3)">${_wupN} ejercicio${_wupN!==1?'s':''}</span>
            <span class="wupchev" style="font-size:10px;color:var(--t3);transition:transform .2s">▼</span>
          </div>
        </div>
        <div class="wup-body">
          ${_wuNotaSuya}${_wuLista.length
            ? _wupGrupos(_wuLista)
            : _wupGrupos([...(wu.general?[wu.general]:[]),...wu.piso,...wu.pie])}
        </div>
      </div>` : '';

    div.innerHTML=`<div class="rch" onclick="this.closest('.rc').classList.toggle('open')"><div class="rcnum">${ri+1}</div><div class="rci"><div class="rcname">${esc(r.name)}</div><div class="rcmeta">${esc(r.day)} · ${exN} ejercicio${exN!==1?'s':''} · ${totS} series · ${_coIco('timer',11,'⏱')}${esc(r.restSec||60)}s</div></div><div style="display:flex;gap:4px;margin-right:4px"><button class="btn bg bsm" style="padding:0 9px;min-height:36px" title="Guardar como plantilla" aria-label="Guardar como plantilla" onclick="event.stopPropagation();saveRoutineAsTemplate('${c.id}',${ri})">${_coIco('folder',14,'📂')}</button><button class="btn bg bsm" style="padding:0 9px;min-height:36px" title="Editar rutina" aria-label="Editar rutina" onclick="event.stopPropagation();openEditRoutine('${c.id}',${ri})">${_coIco('pencil',13,'✏️')}</button><button class="btn bd bsm" style="padding:0 9px;min-height:36px" title="Eliminar rutina" aria-label="Eliminar rutina" onclick="event.stopPropagation();delRoutine('${c.id}',${ri})">${_coIco('trash',14,'🗑️')}</button></div><div class="rcchev">▼</div></div><div class="rcbody">${r.note?`<div style="background:rgba(242,201,76,.10);border:1px solid rgba(242,201,76,.30);border-radius:var(--rsm);padding:8px 12px;font-size:12px;color:var(--t1);margin-bottom:9px">💡 ${esc(r.note)}</div>`:''}${!(r.exercises||[]).length?'<div style="color:var(--t3);font-size:13px">Sin ejercicios</div>':(r.exercises||[]).map((e,_ei,_arr)=>`<div class="exrow"><div class="exicon" style="background:${MC[e.muscle]||'#ccc'}18;border:1px solid ${MC[e.muscle]||'#ccc'}30">${exIcon(e)}</div><div><div class="exname">${esc(e.name)}</div><div class="exmet">${esc(typeof exMuscleText==='function'?exMuscleText(e):e.muscle)} · ${esc(typeof exTipoTexto==='function'?exTipoTexto(e.type):e.type)} · ${_coIco('timer',11,'⏱')}${restForExercise(e,r)}s${bisetInfo(_arr,_ei).biset?' · <span class="biset-tag">'+_coIco('link',10,'🔗')+' biserie</span>':''}</div>${_plCambioTag(e)}${_exWarnChip(e,_limKeys,c.id==='_self')}</div><div class="exsets">${exSetsCellHTML(e)}</div></div>`).join('')}${wuPreview}</div>`;
    con.appendChild(div);
  });
  // v746 · lo que la persona cambió por su cuenta en el entreno (🔄): qué por cuál y cuándo. Un cambio repetido del
  // mismo ejercicio suele ser una máquina que su gimnasio no tiene.
  const _sw=(Array.isArray(c.swapLog)?c.swapLog:[]).slice(-8).reverse();
  if(_sw.length){
    const box=document.createElement('div');
    box.style.cssText='margin-top:10px;padding:10px 12px;background:var(--bg);border:1px solid var(--br);border-radius:var(--rsm)';
    box.innerHTML='<div style="font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--t3);margin-bottom:6px">Cambios que hizo en el entreno</div>'
      +_sw.map(s=>{
        const f=s.at?new Date(s.at).toLocaleDateString('es-CO',{day:'numeric',month:'short'}):'';
        return `<div style="font-size:12px;color:var(--t2);padding:4px 0;border-bottom:1px solid var(--br)"><span style="color:var(--t3)">${esc(f)}${s.rn?' · '+esc(s.rn):''}</span><br>${esc((s.from||{}).name||'')} → <b>${esc((s.to||{}).name||'')}</b></div>`;
      }).join('');
    con.appendChild(box);
  }
}

// 🔴 v590 · EL FORMULARIO DE RUTINA SE VACÍA EN UN SOLO SITIO (hallazgo D2-4).
// Al modal se entra por TRES puertas —«+ Nueva rutina», aplicar una plantilla y cargar una
// plantilla dentro del modal— y solo la primera limpiaba el estado. Las otras dos rellenaban
// nombre, nota y ejercicios y dejaban puesto lo que quedó de la rutina anterior: el
// CALENTAMIENTO personalizado (`CUR.routineWarmup`) y el «por qué de la rutina» (`#r-why`), que
// es texto que LEE el asesorado. Como la rutina anterior suele ser de OTRA persona, aplicarle una
// plantilla a Karen podía escribirle el calentamiento y la explicación de Andrea.
// Vaciar en una función y que las tres puertas la llamen es lo único que impide que la cuarta
// puerta que alguien abra mañana nazca con el mismo defecto.
function rfBlank(){
  const g=id=>document.getElementById(id);
  ['rf-name','rf-note','rf-shift','r-why'].forEach(id=>{ const el=g(id); if(el)el.value=''; });
  const day=g('rf-day'); if(day)day.value='Lunes';
  CUR.editRoutineIdx=null; CUR.routineExs=[]; CUR.restSec=60; CUR.routineWarmup=null;
  document.querySelectorAll('#rf-rp .rp').forEach(b=>b.classList.remove('on'));
  const rp=document.querySelectorAll('#rf-rp .rp')[1]; if(rp)rp.classList.add('on');
}
function openNewRoutine(){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  rfBlank();
  document.getElementById('mr-title').innerHTML=`Nueva rutina — <span style="color:var(--gt)">${esc(c.name)}</span>`;
  document.getElementById('save-rut-btn').textContent='Guardar rutina';
  // Show template loader only if templates exist
  const tplRow=document.getElementById('tpl-load-row');
  if(tplRow)tplRow.style.display=DB.templates.length?'block':'none';
  renderRfExList();om('m-routine');
}

// ══════════════════════ AUTO-GENERADOR DE RUTINAS (Paso 1) ══════════════════════
// El motor vive en avi-core.js (generarRutinas, testeado). Aquí solo el preview + confirmación.
// Principio: genera un BORRADOR; el coach revisa, confirma y ajusta. Nunca se auto-asigna a ciegas.
function _genSeed(s){let h=0;s=s||'';for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h;}
// Estilo por defecto según el entorno del asesorado.
const PLACE_DEFAULT_STYLE={gym:'gym_hipertrofia',casa:'casa_equipo',corporal:'casa_corporal',parque:'parque_calistenia'};
// ── Fase C: preferencias del generador por asesorado (excluir 🚫 / priorizar ⭐) ──
// Viven en el propio objeto del cliente (c.genPrefs) → viajan y se sincronizan con él,
// igual que sus rutinas. El deload 🔄 es por-sesión de generación (no se persiste).
function genPrefs(c){ if(!c.genPrefs)c.genPrefs={exclude:[],prefer:[]}; c.genPrefs.exclude=c.genPrefs.exclude||[]; c.genPrefs.prefer=c.genPrefs.prefer||[]; return c.genPrefs; }
function _updateGenPrefBtns(c){ const p=genPrefs(c); const eb=document.getElementById('mg-excl-btn'),pb=document.getElementById('mg-pref-btn'); if(eb)eb.textContent=`Excluidos (${p.exclude.length})`; if(pb)pb.textContent=`Priorizados (${p.prefer.length})`; }
function openGenPrefsPicker(kind){
  pickerTarget=kind; CUR.pkFilter='all'; CUR.pkEnv='all';
  const es=document.getElementById('pk-env'); if(es)es.value='all';
  if(typeof _pkResetQ==='function')_pkResetQ();
  buildFilterBtns('pk-f',pkFilter); renderPickerForTarget(); om('m-picker');
}
function openGenRutinas(){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  // Poblar el selector de estilos; default = el que corresponde al entorno del cliente.
  const def=PLACE_DEFAULT_STYLE[c.place]||'gym_hipertrofia';
  document.getElementById('mg-style').innerHTML=TRAINING_STYLES.map(s=>`<option value="${s.id}"${s.id===def?' selected':''}>${s.icon} ${esc(s.name)}</option>`).join('');
  document.getElementById('mg-title').innerHTML=`✨ Borrador de la semana — <span style="color:var(--gt)">${esc(c.name)}</span>`;
  _updateGenPrefBtns(c);
  if(!genWithStyle(def))return;
  om('m-gen');
}
// Genera (o regenera) el borrador con el estilo elegido. El estilo fija entorno + methodBias.
function genWithStyle(styleId){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return false;
  const style=TRAINING_STYLES.find(s=>s.id===styleId)||TRAINING_STYLES[0];
  const inAdapt=isInAdaptation(c,DB.history,new Date());
  // `medLive` ordena y descarta lapidas: sin el, «la ultima medida» depende de que el
  // arreglo venga ordenado, que es la clase de suposicion que costo el bug del peso (v448).
  const _med=(typeof medLive==='function')?medLive((DB.medidas&&DB.medidas[c.id])||[]):((DB.medidas&&DB.medidas[c.id])||[]);
  const _waist=_med.length?_med[0].cintura:null;
  const loadProfile=bodyLoadProfile(c,_waist,_coachPesoDe(c),_coachGrasaPct(c));
  const _p=genPrefs(c);
  const res=generarRutinas(c,DB.exercises,{idFn:uid,seed:_genSeed(c.id),place:style.env,methodBias:style.methodBias,adaptation:inAdapt,loadProfile,excludeIds:_p.exclude,preferIds:_p.prefer});
  if(!res.routines.length){toast('⚠️ No se pudo generar el borrador');return false;}
  CUR.genDraft=res;CUR.genStyleId=style.id;
  _updateGenPrefBtns(c);
  renderGenPreview(c,res);
  return true;
}
const PLACE_LABELS={gym:'🏋️ Gym completo',casa:'🏠 Casa (bandas/mancuernas)',corporal:'🤸 Solo peso corporal',parque:'🌳 Aire libre / parque'};
function renderGenPreview(c,res){
  // El banner se gatilla con la LIMITACIÓN, no con needsReview: needsReview también es true por
  // huecos de entorno o días vacíos, y entonces salía «⚠️ Limitación detectada ()» con la lista
  // de zonas VACÍA a quien no había declarado nada (defecto visto al tocar esta línea 2026-08-02).
  const _lim=res.limitations||{};
  const _nerve=_lim.nerve?`<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--rd)"><b>🚑 Ojo:</b> ${esc(_lim.nerveAdvice)}</div>`:'';
  // v727 · lo que el coach tiene que saber de cada condición (Laura Q4/E3), dentro del mismo aviso.
  const _cond=_lim.condAdvice?`<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--rd)">${esc(_lim.condAdvice)}</div>`:'';
  // v727 · la alerta del corazón va APARTE y sale aunque no haya ninguna limitación (Laura E4: dentro
  // del aviso de limitación quedaba muda, como la del nervio, para quien solo escribe «me desmayo»).
  const _card=_lim.cardiac?`<div style="background:#fde8e8;border:1px solid var(--rd);border-radius:var(--rsm);padding:10px 12px;font-size:12px;color:#a02020;margin-bottom:12px"><b>🚑 Valoración médica primero:</b> ${esc(_lim.cardiacAdvice)}</div>`:'';
  const warn=_card+(_lim.detected?`<div style="background:#fde8e8;border:1px solid var(--rd);border-radius:var(--rsm);padding:10px 12px;font-size:12px;color:#a02020;margin-bottom:12px"><b>⚠️ Limitación detectada</b> (${esc(_lim.zones.join(', '))}). ${esc(_lim.advice)} <b>Revisa cada día antes de aprobar</b> — un algoritmo no conoce el detalle clínico, tú sí.${_cond}${_nerve}</div>`:'');
  const gaps=(res.envGaps&&res.envGaps.length)?`<div style="background:var(--yll);border:1px solid var(--yl);border-radius:var(--rsm);padding:10px 12px;font-size:12px;color:var(--ylt);margin-bottom:12px"><b>ℹ️ Sin opciones en este entorno para:</b> ${esc(res.envGaps.join(', '))}. Esos grupos quedaron sin cubrir (en peso corporal, tirar y curl exigen resistencia). Sugerencia: una <b>banda elástica</b> los desbloquea, o cambia el entorno del asesorado.</div>`:'';
  const adaptBanner=res.adaptation?`<div style="background:#e9f8f0;border:1px solid var(--g);border-radius:var(--rsm);padding:10px 12px;font-size:12px;color:#1c6b4a;margin-bottom:12px"><b>🌱 Fase de adaptación</b> — este asesorado lleva pocas semanas, así que el borrador usa <b>15-20 reps con poco o nada de peso</b> y foco en técnica (sin importar el objetivo). Las cargas suben solas cuando pase la fase (~3 semanas). Profesional desde el día 1.</div>`:'';
  const plBanner=res.plantilla?`<div style="background:#e9f8f0;border:1px solid var(--g);border-radius:var(--rsm);padding:10px 12px;font-size:12px;color:#1c6b4a;margin-bottom:12px"><b>📋 Plantilla de inicio</b> — este borrador es TU plantilla para quien empieza, con las series y repeticiones que escribiste y en tu orden. Solo cambia un ejercicio si una limitación declarada lo prohíbe o si su perfil de carga pide máquinas; cada cambio sale marcado en su fila (↔).</div>`:'';
  const loadBanner=res.loadProfile==='high'?`<div style="background:var(--bll);border:1px solid var(--bl);border-radius:var(--rsm);padding:10px 12px;font-size:12px;color:var(--blt);margin-bottom:12px"><b>⚖️ Perfil de carga alto</b> (IMC/cintura) — el borrador prioriza <b>máquinas y movimientos guiados/asistidos</b> y evita saltos/pliométricos, para cuidar articulaciones mientras gana base. Ajústalo según veas a la persona.</div>`:'';
  const intro=`<div style="font-size:12px;color:var(--t2);margin-bottom:12px">Borrador para <b>${esc(c.goal||'—')}</b> · ${esc(c.level||'—')} · ${res.routines.length} días/semana · ${PLACE_LABELS[res.place]||'🏋️ Gym'}. Es un punto de partida: confírmalo y luego ajusta cada rutina en el editor (✏️).</div>`;
  const cards=res.routines.map(r=>{
    const totS=r.exercises.reduce((s,e)=>s+(parseInt(e.sets)||0),0);
    const exs=r.exercises.map((e,_ei,_arr)=>`<div class="exrow"><div class="exicon" style="background:${MC[e.muscle]||'#ccc'}18;border:1px solid ${MC[e.muscle]||'#ccc'}30">${exIcon(e)}</div><div><div class="exname">${esc(e.name)}</div><div class="exmet">${esc(typeof exMuscleText==='function'?exMuscleText(e):e.muscle)} · ${esc(typeof exTipoTexto==='function'?exTipoTexto(e.type):e.type)} · ${_coIco('timer',11,'⏱')}${restForExercise(e,r)}s${bisetInfo(_arr,_ei).biset?' · <span class="biset-tag">'+_coIco('link',10,'🔗')+' biserie</span>':''}</div>${_plCambioTag(e)}</div><div class="exsets">${exSetsCellHTML(e)}</div></div>`).join('');
    return `<div class="rc open" style="margin-bottom:8px"><div class="rch"><div class="rcnum">${r.day.slice(0,2)}</div><div class="rci"><div class="rcname">${esc(r.name)}</div><div class="rcmeta">${esc(r.day)} · ${r.exercises.length} ejercicios · ${totS} series · ⏱${r.restSec}s</div></div></div><div class="rcbody" style="display:block">${exs}</div></div>`;
  }).join('');
  document.getElementById('mg-body').innerHTML=warn+gaps+plBanner+adaptBanner+loadBanner+intro+cards;
}
// v746 · REEMPLAZAR UNA SEMANA NO SE PREGUNTA CON confirm() (regla v568): dos toques sobre el propio botón, que se desarma
// solo a los 6 segundos. Devuelve true si ya se puede seguir (no hay nada que cuidar, o es el segundo toque).
function _regenDosToques(btn,aviso,textoArmado){
  if(!aviso)return true;
  if(!btn)return false;                                  // sin botón no se puede preguntar: no se reemplaza nada
  if(btn.dataset.armed==='1'){ btn.dataset.armed=''; if(btn._txt!=null)btn.textContent=btn._txt; return true; }
  btn._txt=btn.textContent; btn.dataset.armed='1'; btn.textContent=textoArmado;
  toast(aviso,6000);
  setTimeout(()=>{ if(btn&&btn.isConnected&&btn.dataset.armed==='1'){ btn.dataset.armed=''; btn.textContent=btn._txt; } },6000);
  return false;
}
function confirmGenRutinas(btn){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c||!CUR.genDraft)return;
  // v746 · regenerar REEMPLAZA: si ya hay algo que valía la pena (revisado, de plantilla, con entrenos), se pregunta.
  const _aviso=regenerarAviso(regenerarMotivos(c,DB.history&&DB.history[c.id]),'coach');
  if(!_regenDosToques(btn,_aviso,'Toca otra vez para reemplazar'))return;
  const n=CUR.genDraft.routines.length;
  // REEMPLAZA la semana, no la acumula: antes hacía push y regenerar daba 3+3=6 días
  // (bug reportado por Camilo 2026-06-23). Consistente con _autoGenerateWeek/clientSelfGenerate,
  // que ya reemplazaban. Los logs de las viejas (por id) los barre _sweepOrphanSessionKeys.
  c.routines=sortRoutinesByDay(CUR.genDraft.routines.map(r=>({...r,exercises:r.exercises.map((e,_ei,_arr)=>({...e}))})));
  sv('ax_c',DB.clients);
  cm('m-gen');renderDetailRoutines(c);renderHome();
  toast(`✨ ${n} rutina${n!==1?'s':''} generada${n!==1?'s':''} para ${c.name} — revísalas y ajusta`);
  CUR.genDraft=null;
}

function openEditRoutine(cid,ri){
  const c=DB.clients.find(x=>x.id===cid);if(!c)return;
  const r=c.routines[ri];if(!r)return;
  CUR.clientId=cid;CUR.editRoutineIdx=ri;
  document.getElementById('mr-title').innerHTML=`Editar rutina — <span style="color:var(--gt)">${esc(c.name)}</span>`;
  document.getElementById('save-rut-btn').textContent='Guardar cambios';
  document.getElementById('rf-name').value=r.name;
  document.getElementById('rf-note').value=r.note||'';
  const whyEl=document.getElementById('r-why');if(whyEl)whyEl.value=r.why||'';
  document.getElementById('rf-day').value=r.day||'Lunes';
  document.getElementById('rf-shift').value=r.shift||'';
  CUR.routineExs=(r.exercises||[]).map((e,_ei,_arr)=>({...e}));
  CUR.routineWarmup=(r.warmup&&r.warmup.length)?r.warmup.slice():null;
  CUR.restSec=r.restSec||60;
  // Activate correct rest preset button
  const restMap={45:0,60:1,90:2,120:3,180:4};
  document.querySelectorAll('#rf-rp .rp').forEach(b=>b.classList.remove('on'));
  const idx=restMap[CUR.restSec];
  if(idx!==undefined)document.querySelectorAll('#rf-rp .rp')[idx].classList.add('on');
  renderRfExList();om('m-routine');
  // Hide template loader when editing
  const tplRow=document.getElementById('tpl-load-row');
  if(tplRow)tplRow.style.display='none';
}

function selR(sec,el){CUR.restSec=sec;document.querySelectorAll('#rf-rp .rp').forEach(b=>b.classList.remove('on'));el.classList.add('on')}

function moveEx(i,dir){
  const j=i+dir;
  if(j<0||j>=CUR.routineExs.length)return;
  const tmp=CUR.routineExs[i];CUR.routineExs[i]=CUR.routineExs[j];CUR.routineExs[j]=tmp;
  normalizeBisets(CUR.routineExs);
  renderRfExList();
}
function rfDelEx(i){ CUR.routineExs.splice(i,1); normalizeBisets(CUR.routineExs); renderRfExList(); }
// Biseries: unir el ejercicio i con el siguiente (sin descanso entre ambos) / deshacer.
function linkBiset(i){ if(CUR.routineExs[i]){CUR.routineExs[i].ssNext=true;normalizeBisets(CUR.routineExs);renderRfExList();} }
function unlinkBiset(i){ if(CUR.routineExs[i]){delete CUR.routineExs[i].ssNext;renderRfExList();} }

// Una fila de ejercicio del constructor. abMark: 'A'|'B' si va dentro de una biserie.
// v784 · los segundos de un ejercicio por tiempo se escriben donde los LEE `holdSecsOf`: si la copia trae `holdSecs`, ahí
// también (antes el editor solo escribía `reps` y la persona seguía viendo los `holdSecs` viejos), y una copia sin modalidad
// propia queda con `track:'tiempo'`: si no, los `reps` de escaladores (`EX_SEGUNDOS`) se seguirían leyendo como repeticiones.
function rfSetSecs(i,inp){
  const x=CUR.routineExs[i]; if(!x) return;
  const v=Math.max(1,parseInt(inp.value)||1);
  if(!x.track) x.track='tiempo';
  x.reps=v; if(x.holdSecs!=null) x.holdSecs=v;
  inp.value=v;
}
function rfExRow(i,n,abMark){
  const e=CUR.routineExs[i];
  const _lim=_rfWarmLim();
  const inpSt=`width:50px;padding:6px 4px;border:1.5px solid var(--g);border-radius:6px;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:700;text-align:center;background:var(--surface);outline:none;color:var(--gt)`;
  const upDis=i===0; const dnDis=i===n-1;
  const ab=(dir,dis)=>`<button onclick="moveEx(${i},${dir})" ${dis?'disabled':''} style="width:30px;height:30px;border-radius:6px;border:1.5px solid var(--br2);background:var(--bg);color:${dis?'var(--t3)':'var(--t1)'};cursor:${dis?'default':'pointer'};font-size:14px;display:flex;align-items:center;justify-content:center;opacity:${dis?.3:1}">${dir===-1?'↑':'↓'}</button>`;
  // Botón de unir en biserie: solo si i no está ya en pareja, hay un siguiente, y el siguiente tampoco está en pareja.
  const canLink = !abMark && i<n-1 && !bisetInfo(CUR.routineExs,i).biset && !bisetInfo(CUR.routineExs,i+1).biset;
  const linkBtn = canLink
    ? `<button title="Unir en biserie con el ejercicio de abajo (sin descanso entre ambos)" onclick="linkBiset(${i})" style="width:30px;height:30px;border-radius:6px;border:1.5px solid #A855F7;background:#A855F710;color:#A855F7;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center">${_coIco('link',15,'🔗')}</button>`
    : '';
  const abChip = abMark ? `<span style="font-size:10px;font-weight:900;color:#A855F7;background:#A855F718;border-radius:5px;padding:1px 6px;margin-right:2px;flex-shrink:0">${abMark}</span>` : '';
  const border = abMark ? 'border:none;border-radius:0' : `border:1px solid var(--br);border-left:3px solid ${MC[e.muscle]||'var(--g)'};border-radius:var(--rsm)`;
  // Controles según MODALIDAD (track): cardio→minutos, isométrico→series×segundos,
  // resto→series×reps. Antes pintaba siempre "Series × Reps" y para cardio confundía
  // (e.reps ES minutos, no reps; el "seg" era el descanso). Camilo 2026-06-29.
  const track = (typeof exTrack==='function') ? exTrack(e) : 'peso_reps';
  const lbl = t => `<span style="font-size:11px;color:var(--t3);font-weight:600;margin-right:2px">${t}</span>`;
  const restCtl = `<span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap"><span title="Descanso entre series — por defecto según el tipo de ejercicio; edítalo para fijarlo" style="font-size:11px;color:var(--t3);font-weight:600;margin-left:6px;margin-right:2px;display:inline-flex">${_coIco('timer',14,'⏱')}</span>`
    + `<input type="number" inputmode="numeric" style="${inpSt};width:58px;color:var(--t2);border-color:var(--br2)" value="${esc(restForExercise(e,{restSec:CUR.restSec}))}" min="0" max="600" step="5" onchange="CUR.routineExs[${i}].restSec=Math.max(0,parseInt(this.value)||0);renderRfExList()" onfocus="this.select()"><span style="color:var(--t3);font-size:11px;font-weight:600">seg</span></span>`;
  const delCtl = `<button onclick="rfDelEx(${i})" style="margin-left:auto;width:28px;height:28px;border-radius:50%;border:none;background:var(--rdl);color:var(--rdt);cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;flex-shrink:0">✕</button>`;
  const setsIn = `<input type="number" inputmode="numeric" style="${inpSt}" value="${esc(e.sets)}" min="1" max="20" onchange="CUR.routineExs[${i}].sets=Math.max(1,parseInt(this.value)||1);this.value=CUR.routineExs[${i}].sets" onfocus="this.select()">`;
  let ctl;
  if(track==='cardio'){
    // Cardio: SOLO duración en minutos (e.reps = minutos). Sin series ni descanso.
    ctl = lbl('Duración')
      + `<input type="number" inputmode="numeric" style="${inpSt};width:58px" value="${esc(e.reps)}" min="1" max="240" onchange="CUR.routineExs[${i}].reps=Math.max(1,parseInt(this.value)||1);CUR.routineExs[${i}].sets=1;this.value=CUR.routineExs[${i}].reps" onfocus="this.select()">`
      + `<span style="color:var(--t3);font-size:11px;font-weight:600">min de cardio</span>` + delCtl;
  } else if(track==='tiempo'){
    // Isométrico: series × SEGUNDOS de aguante (e.reps = segundos).
    ctl = lbl('Series') + setsIn + `<span style="color:var(--t3);font-size:14px;font-weight:700">×</span>` + lbl('Seg')
      + `<input type="number" inputmode="numeric" style="${inpSt}" value="${esc(typeof holdSecsOf==='function'?holdSecsOf(e):e.reps)}" min="1" max="999" onchange="rfSetSecs(${i},this)" onfocus="this.select()">`
      + restCtl + delCtl;
  } else {
    // peso/reps/hiit: series × reps + descanso (comportamiento de siempre).
    // v611: el rótulo lo dice el EJERCICIO — el granjero cuenta pasos, así que el coach fija
    // «Pasos», que es lo que su asesorado va a ver al entrenar.
    // v784 · y en los de un lado, cómo se cuenta («Reps por pierna»): el coach fija lo mismo que su asesorado va a leer.
    const _ru = (typeof repsRotulo==='function') ? repsRotulo(e) : ((typeof repsUnitOf==='function') ? repsUnitOf(e) : 'reps');
    const _rl = _ru.charAt(0).toUpperCase()+_ru.slice(1);
    ctl = lbl('Series') + setsIn + `<span style="color:var(--t3);font-size:14px;font-weight:700">×</span>` + lbl(_rl)
      + `<input type="number" inputmode="numeric" style="${inpSt}" value="${esc(e.reps)}" min="1" max="999" onchange="CUR.routineExs[${i}].reps=Math.max(1,parseInt(this.value)||1);this.value=CUR.routineExs[${i}].reps" onfocus="this.select()">`
      + restCtl + delCtl;
  }
  return `<div style="background:var(--w);${border};margin-bottom:${abMark?'0':'6px'};overflow:hidden">
      <div style="display:flex;align-items:center;gap:8px;padding:9px 10px">
        ${abChip}${muscleIcon(e.muscle,20)}
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:600;line-height:1.3">${esc(e.name)}</div>
          <div style="font-size:11px;color:var(--t2);margin-top:1px">${esc([typeof muscleHuman==='function'?muscleHuman(e.muscle):e.muscle,e.type].filter(Boolean).join(' · '))}</div>
          ${_exWarnChip(e,_lim.keys,_lim.propio)}
          ${_exNivelChip(e)}
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0">${linkBtn}${ab(-1,upDis)}${ab(1,dnDis)}</div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;padding:0 10px 9px;padding-left:44px;flex-wrap:wrap">${ctl}</div>
    </div>`;
}

// v773 · etiqueta DISCRETA (no un bloque rojo) en la fila del ejercicio cuando es avanzado y la persona es menor de 18 o Principiante.
// Solo avisa: la decisión es del coach. El texto sale de `exAvisoNivel` (pura); sin persona (una plantilla) no hay aviso.
function _exNivelChip(ex){
  if(typeof exAvisoNivel!=='function') return '';
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId);
  const t=c?exAvisoNivel(ex,c):'';
  return t?`<div class="ex-nivel">${esc(t)}</div>`:'';
}
function renderRfExList(){
  const con=document.getElementById('rf-exlist');
  if(!CUR.routineExs.length){
    con.innerHTML='<div style="color:var(--t3);font-size:13px;padding:14px 0;text-align:center;border:1.5px dashed var(--br2);border-radius:var(--rsm)">Toca «+ Añadir ejercicios» para comenzar</div>';
    renderRfWarmup();
    return;
  }
  normalizeBisets(CUR.routineExs);
  const n=CUR.routineExs.length;
  let html='';
  bisetBlocks(CUR.routineExs).forEach(block=>{
    if(block.length===1){ html+=rfExRow(block[0],n,null); }
    else {
      html+=`<div style="border:1.5px solid #A855F7;border-radius:var(--rsm);margin-bottom:6px;overflow:hidden;background:#A855F708">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px;background:#A855F712">
          <span style="font-size:11px;font-weight:800;color:#A855F7;letter-spacing:.3px">${_coIco('link',11,'🔗')} BISERIE · alterna sin descanso entre ambos</span>
          <button onclick="unlinkBiset(${block[0]})" style="font-size:11px;font-weight:700;color:#A855F7;background:none;border:none;cursor:pointer;text-decoration:underline">Deshacer</button>
        </div>
        ${rfExRow(block[0],n,'A')}
        <div style="height:1px;background:#A855F725;margin:0 10px"></div>
        ${rfExRow(block[1],n,'B')}
      </div>`;
    }
  });
  con.innerHTML=html;
  renderRfWarmup();
}

// ── Calentamiento editable por rutina (coach) ──
// CUR.routineWarmup: null = no personalizado (se muestra el auto-sugerido y, al editar, se
// "materializa"); array = lista propia de ids de WARMUP_LIBRARY. Vacío/[] = el cliente
// auto-sugiere. Resuelto por id con findWarmupEx (app-6-extra.js). Pedido de Camilo 2026-06-23.
function _effWarmIds(){
  // v761 · una lista guardada pasa SIEMPRE por `wuListaVigente`: lo retirado sale con su reemplazo y todo en el orden
  // fijo (cardio → colchoneta → de pie). Lo que el coach ve aquí es lo mismo que va a leer la persona.
  if(CUR.routineWarmup) return wuListaVigente(CUR.routineWarmup,findWarmupEx);
  // Auto-sugerido según músculos, respetando las lesiones del asesorado. Si el coach ARMÓ su
  // propia lista (CUR.routineWarmup) se respeta tal cual: ahí decidió una persona, no el filtro.
  const _c=DB.clients.find(x=>x.id===CUR.clientId);
  // 🔒 v644 · El mismo desplazamiento que va a recibir la persona, derivado de la rutina que el
  // coach tiene delante: si aqui se quedara fijo, lo que el revisa y lo que ella entrena serian dos
  // calentamientos distintos. `CUR.routineExs` es justo lo que esta editando, asi que el
  // calentamiento sugerido se mueve mientras arma la rutina — que es lo que pidio el PO.
  // v721 · y la MISMA receta: `wuOptsFor` lleva también el sexo y el lugar de la persona.
  const w=buildWarmup(CUR.routineExs||[],_c?limitationsFor(_c,Date.now()).keys:null,wuOptsFor(_c,{exercises:CUR.routineExs||[]}));
  return [...(w.general?[w.general]:[]),...w.piso,...w.pie].map(e=>e.id);
}
// Limitaciones del asesorado que se está editando + si es el entrenamiento PROPIO del coach.
// El calentamiento manual NO se filtra (ahí decide él); esto es lo que se lo hace VER.
function _rfWarmLim(){
  const c=DB.clients.find(x=>x.id===CUR.clientId);
  return {keys:c?limitationsFor(c,Date.now()).keys:[], propio:CUR.clientId==='_self', nombre:c?(c.name||'').split(' ')[0]:''};
}
// Chip naranja de aviso para una fila de calentamiento. Naranja y no rojo: rojo significa
// roto/bloqueado y esto no lo está — el coach lo puede poner igual. Tinta `--ort` (la variante
// legible), NUNCA el token crudo como letra ni `opacity` sobre el texto.
function _rfWarmChip(ex,lim){
  const z=warmupWarnZones(ex,lim.keys); if(!z.length) return '';
  return `<div style="font-size:10.5px;font-weight:700;color:var(--ort);margin-top:2px">⚠️ ${esc(warmupWarnText(z,lim.propio))}</div>`;
}
// v676 · La MISMA marca para un EJERCICIO del plan (editor, plantilla aplicada y ficha). Marca, no
// quita ni bloquea: el plan lo decide el coach; esto solo le pone delante lo que él mismo escribió
// en las notas o lo que la persona reportó (`limitationsFor` une las dos).
function _exWarnChip(ex,keys,propio){
  if(!keys||!keys.length||typeof exerciseWarnZones!=='function') return '';
  const z=exerciseWarnZones(ex,keys,DB.exercises); if(!z.length) return '';
  return `<div class="ex-warn" style="font-size:10.5px;font-weight:700;color:var(--ort);margin-top:2px">⚠️ ${esc(warmupWarnText(z,propio))}</div>`;
}
function renderRfWarmup(){
  const con=document.getElementById('rf-warmup'); if(!con) return;
  const isCustom=!!CUR.routineWarmup;
  const lim=_rfWarmLim();
  const items=_effWarmIds().map(id=>findWarmupEx(id)).filter(Boolean);
  // v761 · EN LOS TRES GRUPOS, igual que lo lee la persona: cardio → colchoneta (todo seguido) → de pie. Cada fila trae la
  // manija ≡ para acomodarla DENTRO de su grupo, «Cambiar» y ✕. (Antes iba numerada de corrido, sin grupos.)
  const grupos=wuAgrupar(items);
  const fila=(ex,n)=>`<div data-wurow="${ex.id}" style="display:flex;align-items:center;gap:8px;padding:7px 8px;background:var(--bg);border:1px solid var(--br);border-radius:9px;margin-bottom:6px">
      ${n>1?`<button class="wu-handle" aria-label="Arrastra para acomodar ${esc(ex.name)}" title="Arrastra para acomodar" onpointerdown="wuDragIniciar(event,'${ex.id}',_rfWarmEd())">≡</button>`:''}
      <div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:700">${esc(ex.name)}</div><div style="font-size:10.5px;color:var(--t3)">${esc(ex.reps)}</div>${_rfWarmChip(ex,lim)}</div>
      <button class="wu-cambiar" onclick="wuAbrirCambiar('${ex.id}',_rfWarmEd())">Cambiar</button>
      <button onclick="rfWarmDel('${ex.id}')" title="Quitar" aria-label="Quitar ${esc(ex.name)}" style="background:none;border:none;color:var(--t3);font-size:16px;cursor:pointer;padding:2px 6px;flex-shrink:0;min-width:36px;min-height:36px">✕</button>
    </div>`;
  const rows=WU_POS.map(k=>{
    const l=grupos[k]; if(!l.length) return '';
    const r=WU_POS_ROTULO[k];
    return `<div class="wu-grp" data-wugrp="${k}"><div style="font-size:10px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:var(--t3);margin:8px 0 6px">${r.n} · ${r.titulo}${r.apunte?` <span style="font-weight:600;letter-spacing:0;text-transform:none">· ${r.apunte}</span>`:''}</div>${l.map(ex=>fila(ex,l.length)).join('')}</div>`;
  }).join('');
  // v761 · si la persona armó el suyo para ESTE día, lo que el coach cambie aquí no es lo que ella hace: se le dice arriba.
  const _cS=DB.clients.find(x=>x.id===CUR.clientId);
  const _rS=(_cS&&CUR.editRoutineIdx!=null)?(_cS.routines||[])[CUR.editRoutineIdx]:null;
  const _suya=!!(_rS&&_cS.warmupOwn&&wuListaVigente(_cS.warmupOwn[_rS.id],findWarmupEx).length);
  const _avisoSuya=_suya?`<div class="wu-suya-nota" style="font-size:11px;color:var(--t2);background:var(--bg);border:1px solid var(--br);border-radius:9px;padding:7px 9px;margin-bottom:8px">${lim.propio?'Armaste tu propio calentamiento para este día y es el que haces. Lo de aquí lo ves solo si tocas «Volver al calentamiento».':(esc(lim.nombre)||'Esta persona')+' armó su propio calentamiento para este día y es el que hace. Lo que cambies aquí lo verá solo si toca «Volver al calentamiento».'}</div>`:'';
  con.innerHTML=_avisoSuya+`${isCustom?'':'<div style="font-size:10.5px;color:var(--t3);margin-bottom:6px">Sugerido según el tipo de entrenamiento. Quita, cambia, acomoda o agrega para personalizarlo.</div>'}`
    +(rows||'<div style="font-size:11.5px;color:var(--t3);margin-bottom:6px">Sin movimientos — la app auto-sugiere el calentamiento.</div>')
    +`<button class="btn bg bsm" onclick="openWarmPicker()" style="margin-top:2px">+ Agregar movimiento</button>`;
}
function rfWarmDel(id){ CUR.routineWarmup=wuQuitar(_effWarmIds(),findWarmupEx,id); renderRfWarmup(); }
// v761 · el editor del coach para la hoja «Cambiar» y el arrastre (los mismos de la persona, en app-6). A diferencia de
// la persona, a él NO se le esconde nada: ve todo y la marca naranja le avisa (decide una persona, no el filtro).
function _rfWarmEd(){
  return {
    ids:()=>_effWarmIds(),
    lim:()=>null,
    chip:ex=>_rfWarmChip(ex,_rfWarmLim()),
    ok:ex=>{
      const lim=_rfWarmLim(); const z=ex?warmupWarnZones(ex,lim.keys):[];
      if(!z.length) return true;
      const quien=lim.propio?'tus notas':`las notas de ${lim.nombre||'esta persona'}`;
      return confirm(`${ex.name}\n\nEn ${quien} está una molestia en ${lim.propio?'tu':'su'} ${z.join(' y ')}, y este movimiento es de los que la app le quita solita a su plan.\n\nSi lo estás poniendo a propósito, dale.`);
    },
    set:ids=>{ CUR.routineWarmup=ids; renderRfWarmup(); },
  };
}
function rfWarmAdd(id){
  // El chip solo es pasivo: se agrega de un toque sin haberlo leído. La confirmación garantiza
  // que lo leyó y NO le quita la decisión (Laura: «si lo estás poniendo a propósito, dale»).
  const lim=_rfWarmLim(); const ex=findWarmupEx(id);
  const z=ex?warmupWarnZones(ex,lim.keys):[];
  if(z.length){
    const quien=lim.propio?'tus notas':`las notas de ${lim.nombre||'esta persona'}`;
    const suTu=lim.propio?'tu':'su';
    if(!confirm(`${ex.name}\n\nEn ${quien} está una molestia en ${suTu} ${z.join(' y ')}, y este movimiento es de los que la app le quita solita a su plan.\n\nSi lo estás poniendo a propósito, dale.`))return;
  }
  // v761 · cae al final de SU grupo (la colchoneta con la colchoneta), no al final de la lista.
  CUR.routineWarmup=wuAgregar(_effWarmIds(),findWarmupEx,id); renderRfWarmup(); _wpMarkUsed(id);
}
// 🔒 v642 · El selector YA NO SE CIERRA en cada toque (`cm('m-warmpick')`): armar un calentamiento
// de 4 movimientos costaba 8 toques en vez de 5, porque había que volver a abrirlo cada vez.
// Y la marca se pone EN SITIO en vez de repintar con `openWarmPicker()`: reconstruir `#wp-body`
// devuelve el scroll al principio, y en una lista de 34 eso es perder el sitio en cada toque —
// se cambiaría una molestia por otra. Si el selector no está abierto, no hace nada.
function _wpMarkUsed(id){
  const row=document.querySelector('#wp-body [data-wp="'+id+'"]'); if(!row)return;
  row.removeAttribute('onclick'); row.onclick=null;
  row.style.cursor='default'; row.style.background='var(--bg)';
  const tk=row.querySelector('[data-wptick]'); if(tk){ tk.textContent='✓'; tk.style.color='var(--g)'; }
}
function openWarmPicker(){
  const body=document.getElementById('wp-body'); if(!body) return;
  const have=new Set(_effWarmIds());
  const lim=_rfWarmLim();
  const labels={general:'Cardio suave',hombros:'Hombro',cadera:'Cadera',rodillas:'Rodilla',tobillos:'Tobillo',munecas:'Muñeca',espalda:'Espalda / columna',activacion_superior:'Activación — tren superior',activacion_gluteo:'Activación — glúteo',activacion_inferior:'Activación — tren inferior',activacion_core:'Activación — core'};
  let html='';
  for(const area in WARMUP_LIBRARY){
    // v761 · lo retirado no se ofrece (sigue en la biblioteca solo para pintar listas viejas con su reemplazo).
    const pool=(WARMUP_LIBRARY[area]||[]).filter(e=>!e.retirada); if(!pool.length) continue;
    html+=`<div style="font-size:10.5px;font-weight:800;letter-spacing:.4px;text-transform:uppercase;color:var(--t3);margin:10px 0 5px">${esc(labels[area]||area)}</div>`;
    // `data-wp`/`data-wptick`: los usa `_wpMarkUsed` para marcar lo recién agregado sin repintar.
    // 🔒 Lo que ya está puesto se distingue por el ✓ y por el fondo, NUNCA con `opacity` sobre la
    // letra (regla del repo desde v453): ahí sigue estando el nombre del movimiento, y si no se lee
    // el coach deja de saber qué tiene ya en la lista, que es justo lo que esa marca viene a decir.
    html+=pool.map(ex=>{const used=have.has(ex.id);return `<div data-wp="${ex.id}" ${used?'':`onclick="rfWarmAdd('${ex.id}')"`} style="display:flex;align-items:center;gap:9px;padding:8px 10px;border:1px solid var(--br);border-radius:9px;margin-bottom:5px;cursor:${used?'default':'pointer'};background:${used?'var(--bg)':'transparent'}">
        <div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:700">${esc(ex.name)}</div><div style="font-size:10.5px;color:var(--t3)">${esc(ex.reps)}</div>${_rfWarmChip(ex,lim)}</div>
        <span data-wptick style="font-size:13px;font-weight:800;color:${used?'var(--g)':'var(--g2)'};flex-shrink:0">${used?'✓':'+'}</span>
      </div>`;}).join('');
  }
  body.innerHTML=html;
  om('m-warmpick');
}

function autoRoutineNote(exs){
  if(!exs.length)return '';
  const counts={};
  exs.forEach(e=>{counts[e.muscle]=(counts[e.muscle]||0)+1;});
  const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([m])=>m);
  const labels={pecho:'Pecho',espalda:'Espalda',hombros:'Hombros',biceps:'Bíceps',triceps:'Tríceps',piernas:'Piernas',gluteo:'Glúteo',core:'Core',cardio:'Cardio',otro:'Cuerpo completo'};
  const ctx={pecho:'Empuje y desarrollo completo del pectoral.',espalda:'Tracción para fortalecer la espalda y el dorsal.',hombros:'Desarrollo del deltoides en sus tres cabezas.',biceps:'Aislamiento y volumen del bíceps.',triceps:'Fortalecimiento de la cabeza posterior del tríceps.',piernas:'Tren inferior: cuádriceps, femoral y pantorrilla.',gluteo:'Activación y desarrollo del glúteo.',core:'Estabilidad del núcleo y zona lumbar.',cardio:'Resistencia cardiovascular y quema calórica.',otro:'Trabajo funcional y cuerpo completo.'};
  const focus=top.slice(0,2).map(m=>labels[m]||m).join(' y ');
  return `Sesión de ${focus}. ${ctx[top[0]]||''}`;
}

function saveRoutine(){
  const name=document.getElementById('rf-name').value.trim();
  if(!name){toast('⚠️ Escribe un nombre para la rutina');return}
  if(!CUR.routineExs.length){toast('⚠️ Añade al menos un ejercicio');return}
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  if(!c.routines)c.routines=[];
  const noteVal=document.getElementById('rf-note').value.trim()||autoRoutineNote(CUR.routineExs);
  // warmup: lista propia si el coach personalizó; [] = auto-sugerir en la app (y sobrescribe
  // cualquier personalización vieja al editar, ya que el merge es {...existing,...rutData}).
  const rutData={name,day:document.getElementById('rf-day').value,shift:document.getElementById('rf-shift').value||null,note:noteVal,why:(document.getElementById('r-why')?.value||'').trim(),restSec:CUR.restSec,exercises:CUR.routineExs.map(e=>({...e})),warmup:(CUR.routineWarmup&&CUR.routineWarmup.length)?CUR.routineWarmup.slice():[]};
  if(CUR.editRoutineIdx!==null){
    const existing=c.routines[CUR.editRoutineIdx];
    c.routines[CUR.editRoutineIdx]={...existing,...rutData};
    // v746 · el coach guardó una rutina que armó la app: ya la revisó (regenerar le va a preguntar antes de pisarla).
    if(existing&&existing.generated&&CUR.loggedAs!=='client')Object.assign(c.routines[CUR.editRoutineIdx],{reviewed:true,reviewedAt:new Date().toISOString()});
    toast(`✅ Rutina "${name}" actualizada`);
  } else {
    c.routines.push({id:uid(),...rutData,createdAt:new Date().toISOString()});
    toast(`✅ Rutina "${name}" guardada para ${c.name}`);
  }
  c.routines=sortRoutinesByDay(c.routines);
  sv('ax_c',DB.clients);cm('m-routine');renderDetailRoutines(c);renderHome();
  // v707 · la rutina recién guardada se VE: la ficha pasa a «Entreno» aunque se haya creado desde la cabecera.
  if(typeof detailTab==='function')detailTab('entreno');
  // v590 · si el NOMBRE promete un músculo que no está adentro, se dice — después de guardar y
  // sin bloquear: puede sobrar la palabra en el nombre o faltar el ejercicio, y eso lo sabe él.
  const _gap=(typeof routinePromiseGap==='function')?routinePromiseGap(name,rutData.exercises):[];
  if(_gap.length)setTimeout(()=>toast('⚠️ '+routinePromiseText(_gap)),900);
  if(CUR.loggedAs==='client'){renderClientAllRoutines(c);renderClientToday(c);} // coach-en-su-entreno o cliente libre: refrescar SU vista
}

function delRoutine(cid,ri){
  const c=DB.clients.find(x=>x.id===cid);if(!c||!confirm('¿Eliminar esta rutina?'))return;
  const r=c.routines[ri];
  if(r){// Limpiar claves de log huérfanas en localStorage
    const rid=r.id;
    (r.exercises||[]).forEach((ex,ei)=>{
      const sets=parseInt(ex.sets)||3;
      for(let si=0;si<sets;si++){
        localStorage.removeItem(logKey(rid,ei,si,'kg'));
        localStorage.removeItem(logKey(rid,ei,si,'reps'));
        localStorage.removeItem(getDoneKey(rid,ei,si));
      }
    });
    localStorage.removeItem(`session_date_${rid}`);
    localStorage.removeItem(`session_id_${rid}`);
  }
  c.routines.splice(ri,1);sv('ax_c',DB.clients);renderDetailRoutines(c);renderHome();toast('🗑️ Rutina eliminada');
  if(CUR.loggedAs==='client'){renderClientAllRoutines(c);renderClientToday(c);} // coach-en-su-entreno o cliente libre: refrescar SU vista
}

// PICKER
function openPicker(){
  pickerTarget='routine';
  CUR.pkFilter='all';
  // Por defecto, filtra por el entorno del asesorado actual → el coach ve lo relevante.
  const c=DB.clients.find(x=>x.id===CUR.clientId);
  CUR.pkEnv=(c&&c.place)||'all';
  const envSel=document.getElementById('pk-env');if(envSel)envSel.value=CUR.pkEnv;
  buildFilterBtns('pk-f',pkFilter);
  if(typeof _pkResetQ==='function')_pkResetQ();
  renderPickerForTarget();om('m-picker');
}
function pkFilter(muscle,el){CUR.pkFilter=muscle;styleFilterBtns('pk-f',el);renderPickerForTarget()}
function pkEnvFilter(v){CUR.pkEnv=v;renderPickerForTarget();}
// Chip compacto del entorno MÍNIMO necesario (el más accesible) de un ejercicio.
function envChips(env){
  env=env||['gym'];
  // v638: era un emoji (🏋️/🏠/🌳/🤸) pegado al nombre; se escribe la palabra en una etiqueta.
  const lbl=env.includes('corporal')?'Peso corporal':env.includes('casa')?'Casa':env.includes('parque')?'Parque':'Gym';
  return `<span class="envtag">${lbl}</span>`;
}

// ══════════════════════ MESSAGES (COACH) ══════════════════════
function renderDetailMsgs(id){
  // v363: la ficha ya NO tiene input propio. Un solo lugar para escribir = el chat de pantalla
  // completa (openCoachChat, botón «Abrir chat»). Aquí va solo un PREVIEW de los últimos 2
  // mensajes, SOLO LECTURA. El leído NO se marca por abrir el PERFIL (v321, aviso Lucas): se
  // abre para editar rutina/medidas sin ver el chat → limpiaría el badge en falso.
  const msgs=_coachMsgs(id);const con=document.getElementById('d-msgs');if(!con)return;con.innerHTML='';
  if(!msgs.length){con.innerHTML='<div style="text-align:center;padding:18px;color:var(--t3);font-size:13px">Sin mensajes. Abre el chat para escribir el primero 👇</div>';return}
  const prev=msgs.slice(-2);
  if(msgs.length>prev.length){
    const more=document.createElement('div');more.style.cssText='text-align:center;color:var(--t3);font-size:11px;padding:2px 0 8px';
    const extra=msgs.length-prev.length;more.textContent=`+${extra} mensaje${extra>1?'s':''} más — abre el chat para ver todo`;con.appendChild(more);
  }
  prev.forEach(m=>{
    const isC=m.from==='coach';
    const b=document.createElement('div');b.className=`mb ${isC?'cs':'cl'}`;b.textContent=m.text||'';con.appendChild(b);
    const t=document.createElement('div');t.className=`mt${isC?' r':''}`;t.textContent=`${isC?'Coach':'Asesorado'} · ${fmtD(m.date)} ${fmtT(m.date)}`;con.appendChild(t);
  });
  con.scrollTop=con.scrollHeight;
}
function renderMsgs(){
  const con=document.getElementById('msgs-list');
  const list=DB.clients.map(c=>{const ms=_coachMsgs(c.id);return ms.length?{c,last:ms[ms.length-1],count:ms.length}:null}).filter(Boolean).sort((a,b)=>new Date(b.last.date)-new Date(a.last.date));
  // Badge on sidebar msgs item: count clients with last msg from client (unread by coach)
  const unreadClients=enEstaApp(DB.clients).filter(c=>{
    const ms=_coachMsgs(c.id);
    const lastClientMsg=ms.filter(m=>m.from==='client').slice(-1)[0];
    if(!lastClientMsg)return false;
    const lastRead=_coachReadOf(c.id);
    return !lastRead||new Date(lastClientMsg.date)>new Date(lastRead);
  }).length;
  const sbBdg=document.getElementById('sb-msgs-bdg');
  if(sbBdg){sbBdg.textContent=unreadClients;sbBdg.style.display=unreadClients>0?'inline-flex':'none';}
  con.innerHTML='';
  // v647 · quién lleva más de 24 h esperando: se marca en la fila y sube arriba de la lista.
  const _espera={}; if(typeof chatAwaiting==='function')chatAwaiting(enEstaApp(DB.clients),DB.msgs,_coachClears(),new Date()).forEach(x=>{_espera[x.id]=x;});
  list.sort((a,b)=>(enAppNueva(a.c)-enAppNueva(b.c))||((_espera[b.c.id]?_espera[b.c.id].horas:-1)-(_espera[a.c.id]?_espera[a.c.id].horas:-1)));
  if(!list.length)con.innerHTML='<div class="empty" style="padding:28px 20px"><div class="eico" style="color:var(--g2)">'+_coIco('chat',34,'💬')+'</div><div class="etxt">Todavía no hay conversaciones</div><div class="esub">Toca a cualquiera de abajo y escríbele el primer mensaje</div></div>';
  list.forEach(({c,last,count})=>{
    const lastClientMsg=_coachMsgs(c.id).filter(m=>m.from==='client').slice(-1)[0];
    const lastRead=_coachReadOf(c.id);
    const hasUnread=!enAppNueva(c)&&lastClientMsg&&(!lastRead||new Date(lastClientMsg.date)>new Date(lastRead));
    const div=document.createElement('div');div.className='cli';
    const _esp=_espera[c.id];
    div.innerHTML=`<div class="cav" style="width:38px;height:38px;font-size:14px;${avcStyle(c.name)}">${esc(ini(c.name))}</div><div style="flex:1;min-width:0">${_esp?`<div class="msg-wait">Espera tu respuesta · ${esc(chatWaitText(_esp.horas))}</div>`:''}<div class="cn">${esc(c.name)}${hasUnread?'<span style="display:inline-block;width:8px;height:8px;background:var(--rd);border-radius:50%;margin-left:6px;vertical-align:middle"></span>':''}</div><div class="cm">${last.from==='coach'?'<span style="color:var(--g2);font-weight:600">Tú</span>':'<span style="color:var(--blt);font-weight:600">'+esc(String(c.name||'').trim().split(/\s+/)[0]||'Asesorado')+'</span>'}: «${esc(last.text.slice(0,45))}${last.text.length>45?'…':''}»</div></div><div style="font-size:11px;color:var(--t3);text-align:right">${fmtD(last.date)}<br>${count} mensaje${count===1?'':'s'}</div>`;
    div.onclick=()=>openCoachChat(c.id);con.appendChild(div);
  });
  renderMsgsSinConversar(con);
}

// ══════════ LOS QUE NUNCA HAN ESCRITO (F4, 2026-07-28) ══════════
// La bandeja mostraba SOLO las conversaciones existentes y dejaba media pantalla en blanco.
// Lo que falta ahí no es decoración: medido contra el backup del 2026-07-27, **11 de los 23
// asesorados no han cruzado NUNCA un mensaje con el coach** — y el problema nº1 de la app es
// justo que la gente no arranca. Así que el hueco lo ocupa la lista de a quién le falta el
// primer mensaje, a un toque de escribirle. Sin flujo nuevo: reusa openCoachChat.
// Los suspendidos no aparecen (no son un pendiente, son bajas).
// 🔒 Mira el hilo ENTERO, no lo visible (v645): quien eliminó la conversación sí ha hablado con
//    esa persona, y decirle «nunca han cruzado un mensaje» sería falso.
function _sinConversar(){
  return enEstaApp(DB.clients).filter(c=>!c.suspended&&!((DB.msgs[c.id]||[]).length));
}
function renderMsgsSinConversar(con){
  const pend=_sinConversar();
  if(!pend.length)return;
  const wrap=document.createElement('div');
  wrap.id='msgs-sinconv';
  wrap.innerHTML=`<div style="display:flex;align-items:baseline;gap:7px;margin:18px 2px 9px">
      <div style="font-size:13px;font-weight:800;color:var(--t1)">Sin conversación</div>
      <div style="font-size:12px;color:var(--t3)">${pend.length} de ${(DB.clients||[]).filter(c=>c&&!c.suspended).length}</div>
    </div>
    <div style="font-size:12px;color:var(--t3);margin:0 2px 10px;line-height:1.45">Nunca han cruzado un mensaje contigo. Un «¿cómo vas?» suele ser lo que los devuelve a entrenar.</div>`;
  pend.forEach(c=>{
    const div=document.createElement('div');div.className='cli';
    div.innerHTML=`<div class="cav" style="width:38px;height:38px;font-size:14px;${avcStyle(c.name)}">${esc(ini(c.name))}</div>`
      +`<div style="flex:1;min-width:0"><div class="cn">${esc(c.name)}</div>`
      +`<div class="cm" style="color:var(--t3)">Todavía no se han escrito</div></div>`
      +`<div class="btn bg bsm" style="pointer-events:none;padding:0 12px;min-height:36px;font-size:11px">Escribir</div>`;
    div.onclick=()=>openCoachChat(c.id);
    wrap.appendChild(div);
  });
  con.appendChild(wrap);
}

// ══════════ ESTADO DE LEÍDO DEL COACH — sincronizado a la nube (v321) ══════════
// Antes vivía SOLO en localStorage (`coach_read_<id>`) → al cambiar de dispositivo/navegador
// (o tras el cutover) se perdía y los mensajes ya leídos volvían a verse como nuevos y a
// re-notificar (bug reportado por Camilo). Ahora es un mapa `ax_msgreads` {id: iso} que viaja
// en coach_settings.mr (ver _coachSettingsObj + la hidratación al entrar como coach, arriba).
function _coachReads(){ try{ return JSON.parse(localStorage.getItem('ax_msgreads')||'{}')||{}; }catch(e){ return {}; } }
function _coachReadOf(id){ const m=_coachReads(); return m[id]||null; }
function markCoachRead(id){
  if(!id)return;
  const ahora=new Date().toISOString();
  const m=_coachReads(); m[id]=ahora;
  if(typeof sv==='function')sv('ax_msgreads',m); // sv espeja a localStorage y sube coach_settings
  else { try{ localStorage.setItem('ax_msgreads',JSON.stringify(m)); }catch(e){} }
  // v648 · «Visto» para el asesorado: se estampa en SU perfil, que es lo que su celular puede leer.
  //    Solo si hay un mensaje suyo nuevo desde la última marca — abrir el chat sin novedades no sube nada.
  const c=(DB.clients||[]).find(x=>x.id===id);
  if(c&&typeof coachReadShouldStamp==='function'&&coachReadShouldStamp(DB.msgs[id],c.coachReadAt)){
    c.coachReadAt=ahora;
    if(typeof sv==='function')sv('ax_c',DB.clients);
  }
}

// ══════════ v647 · QUIÉN ESPERA TU RESPUESTA + TUS RESPUESTAS GUARDADAS ══════════
// Medido 21-sep: la mitad de las respuestas del coach tardan 13 h o más; 1 de cada 10, 15 días.
// ══════════ v732 · CUENTAS NUEVAS — quién llegó esta semana ══════════
// Decisión del PO (8-nov): tarjeta en Inicio con quien se registró solo en los últimos 7 días
// (`newAccountsList`, avi-core), hasta que la abra. Va FUERA del tope de avisos (v581) a propósito,
// como «quién entrenó hoy» (v592): lo pidió para no perderse a nadie, y un aviso apartado en
// «Tienes N avisos más» es justo lo que no vería. Lo «ya visto» es LOCAL de este aparato
// (`avi_newseen`, silencio local permitido por R1.6) y se poda a los 30 días.
const NEW_SEEN_KEY='avi_newseen';
function _newSeen(){ try{ return JSON.parse(localStorage.getItem(NEW_SEEN_KEY)||'{}')||{}; }catch(e){ return {}; } }
function _newSeenSave(m){
  const lim=Date.now()-30*864e5, out={};
  Object.keys(m||{}).forEach(k=>{ const t=Date.parse(m[k]); if(!isNaN(t)&&t>=lim)out[k]=m[k]; });
  try{ localStorage.setItem(NEW_SEEN_KEY,JSON.stringify(out)); }catch(e){}
}
function newAccountOpen(id){
  const m=_newSeen(); m[id]=new Date().toISOString(); _newSeenSave(m);
  if(typeof openDetail==='function')openDetail(id);
  if(typeof renderPendientes==='function')renderPendientes();   // v756 (b): ya vista, sale de Pendientes
}
// ── v770 · SU MES DE AVI PRO TERMINA: quién puede pasar a pagar ─────────────────────────────────
// La lista sale de `proTrialCoachList` (avi-core, PURA). Igual que las cuentas nuevas (decisión del 23-nov:
// sin botón «Ya la vi»), la fila se va cuando el coach la ABRE o le ESCRIBE por WhatsApp, o sola a los 7 días.
// Lo «ya visto» es LOCAL de este aparato (`avi_trialseen`, clave 'id|fecha de fin') y se poda a los 30 días.
const TRIAL_SEEN_KEY='avi_trialseen';
function _trialSeen(){ try{ return JSON.parse(localStorage.getItem(TRIAL_SEEN_KEY)||'{}')||{}; }catch(e){ return {}; } }
function trialEndMarkSeen(id){
  const c=(DB.clients||[]).find(x=>x.id===id); if(!c||!c.proTrialUntil)return;
  const m=_trialSeen(), lim=Date.now()-30*864e5, out={};
  m[id+'|'+c.proTrialUntil]=new Date().toISOString();
  Object.keys(m).forEach(k=>{ const t=Date.parse(m[k]); if(!isNaN(t)&&t>=lim)out[k]=m[k]; });
  try{ localStorage.setItem(TRIAL_SEEN_KEY,JSON.stringify(out)); }catch(e){}
}
function trialEndOpen(id){
  trialEndMarkSeen(id);
  if(typeof openDetail==='function')openDetail(id);
  if(typeof renderPendientes==='function')renderPendientes();
}
// ── v735 · MENSAJE EN SU APP ───────────────────────────────────────────────────────────────────
// A una persona (desde su ficha) o a un grupo (desde Inicio). Solo a quien NO tiene chat: a quien
// entrena con el coach se le escribe por el chat de siempre. Los grupos y los textos salen de avi-core
// (`coachNoteAudience`, `COACH_NOTE_TEMPLATES`, `coachNoteText`, `coachNoteMsg`): aquí solo se pinta y se guarda.
let _cnoteOne=null;
function _cnoteGroups(){ return (typeof coachNoteAudience==='function')?coachNoteAudience(DB.clients,DB.history,new Date()):{nuevos:[],dormidos:[],todos:[]}; }
function openCoachNote(clientId,grupo){
  if(typeof coachNoteAudience!=='function'){ toast('Actualiza la app para usar esto'); return; }
  const c=clientId?(DB.clients||[]).find(x=>x.id===clientId):null;
  if(c&&typeof clientHasCoach==='function'&&clientHasCoach(c)){ openCoachChat(c.id); return; }
  _cnoteOne=c?c.id:null;
  const g=_cnoteGroups(), sel=document.getElementById('cnote-to'); if(!sel)return;
  const op=(v,t)=>`<option value="${v}">${esc(t)}</option>`;
  sel.innerHTML=(c?op('uno','Solo a '+String(c.name||'').split(' ')[0]):'')
    +op('nuevos',`Cuentas nuevas sin entrenar (${g.nuevos.length})`)
    +op('dormidos',`Llevan 14 días o más sin entrenar (${g.dormidos.length})`)
    +op('todos',`Todos los Libres y PRO (${g.todos.length})`);
  sel.value=c?'uno':(grupo||'nuevos');
  const tp=document.getElementById('cnote-tpls');
  if(tp)tp.innerHTML=COACH_NOTE_TEMPLATES.map((t,i)=>`<button type="button" class="btn bg bsm" style="min-height:36px" onclick="cnoteTpl(${i})">${esc(t.titulo)}</button>`).join('');
  document.getElementById('cnote-txt').value='';
  document.getElementById('cnote-cta').value='';
  cnoteCount();
  om('m-cnote');
}
function cnoteTpl(i){
  const t=COACH_NOTE_TEMPLATES[i]; if(!t)return;
  document.getElementById('cnote-txt').value=t.texto;
  document.getElementById('cnote-cta').value=t.cta||'';
}
function _cnoteTargets(){
  const v=(document.getElementById('cnote-to')||{}).value;
  if(v==='uno')return _cnoteOne?[_cnoteOne]:[];
  return (_cnoteGroups()[v]||[]).slice();
}
function cnoteCount(){
  const el=document.getElementById('cnote-n'); if(!el)return;
  const n=_cnoteTargets().length;
  el.textContent=n?`Le llega a ${n} ${n===1?'persona':'personas'}.`:'Nadie en este grupo por ahora.';
}
async function sendCoachNote(){
  const raw=(document.getElementById('cnote-txt').value||'').trim();
  const cta=document.getElementById('cnote-cta').value||null;
  const ids=_cnoteTargets();
  const grupo=(document.getElementById('cnote-to')||{}).value!=='uno';   // v841 · a un grupo: no cuenta como respuesta a nadie
  if(!raw){ toast('✏️ Escribe el mensaje'); return; }
  if(!ids.length){ toast('Nadie en este grupo por ahora'); return; }
  const btn=document.getElementById('cnote-send'); if(btn)btn.disabled=true;
  const now=new Date(), salen=[];
  ids.forEach(id=>{
    const c=(DB.clients||[]).find(x=>x.id===id); if(!c)return;
    const text=coachNoteText(raw,c); if(!text)return;
    if(!DB.msgs[id])DB.msgs[id]=[];
    DB.msgs[id].push(coachNoteMsg(text,cta,now,grupo));
    salen.push({id,text});
  });
  try{ await svNow('ax_m',DB.msgs); }catch(e){ warn('AVI: mensaje en la app falló:',e&&e.message); }
  if(btn)btn.disabled=false;
  const n0=getCoachName(), titulo=(n0&&n0!=='Mi Coach')?('Mensaje de '+n0):'Mensaje de tu coach';
  salen.forEach(x=>pushToClient(x.id,'✉️ '+titulo,x.text.length>80?x.text.slice(0,77)+'…':x.text,{type:'note',tag:'avi-note-'+x.id}));
  cm('m-cnote');
  toast(salen.length===1?'✉️ Mensaje enviado':`✉️ Mensaje enviado a ${salen.length} personas`);
  if(CUR.clientId&&typeof renderDetailMsgs==='function'&&document.getElementById('p-detail').classList.contains('on'))renderDetailMsgs(CUR.clientId);
}
function _coachQrList(){ let v=null; try{ v=JSON.parse(localStorage.getItem('ax_cqr')||'null'); }catch(e){} return (typeof coachQuickReplies==='function')?coachQuickReplies(v):[]; }
function renderCoachQr(){
  const el=document.getElementById('cchat-qr'); if(!el)return;
  el.innerHTML='';
  // «Editar» va PRIMERO: al final de una fila que se desliza queda fuera de la pantalla y no se encuentra.
  const ed=document.createElement('button'); ed.type='button'; ed.className='cchat-qr-b cchat-qr-edit'; ed.textContent='Editar'; ed.setAttribute('aria-label','Editar respuestas guardadas'); ed.onclick=coachQrEditOpen; el.appendChild(ed);
  _coachQrList().forEach((t,i)=>{ const b=document.createElement('button'); b.type='button'; b.className='cchat-qr-b'; b.textContent=t; b.onclick=()=>coachQrUse(i); el.appendChild(b); });
}
// Pone la frase en la caja; la envía él (misma regla que el plan de choque: nada sale sin su toque).
function coachQrUse(i){
  const t=_coachQrList()[i]; const ta=document.getElementById('cchat-in'); if(!t||!ta)return;
  ta.value=t; if(typeof _cchatGrow==='function')_cchatGrow(ta); ta.focus();
}
function coachQrEditOpen(){
  const ed=document.getElementById('cchat-qr-ed'), ta=document.getElementById('cchat-qr-in'); if(!ed||!ta)return;
  ta.value=_coachQrList().join('\n'); ed.style.display='block'; ta.focus();
}
function coachQrEditClose(){ const ed=document.getElementById('cchat-qr-ed'); if(ed)ed.style.display='none'; }
function coachQrEditSave(){
  const ta=document.getElementById('cchat-qr-in'); if(!ta)return;
  const lista=coachQuickReplies(ta.value.split('\n'));
  sv('ax_cqr',lista);
  coachQrEditClose(); renderCoachQr();
  toast(lista.length?'Respuestas guardadas':'Quitaste todas tus respuestas guardadas');
}

// ══════════ v645 · ELIMINAR LA CONVERSACIÓN — SOLO PARA EL COACH ══════════
// El asesorado conserva la suya (decisión del PO). No se toca `DB.msgs`: se guarda una marca en
// `ax_msgclear` {clientId: iso}, que viaja en coach_settings.mc a sus otros aparatos, y TODO
// lector del chat del lado del coach pasa por `_coachMsgs`. El motor está en avi-core.
function _coachClears(){ try{ return JSON.parse(localStorage.getItem('ax_msgclear')||'{}')||{}; }catch(e){ return {}; } }
function _coachMsgs(id){
  const ms=(DB.msgs&&DB.msgs[id])||[];
  return (typeof msgsVisible==='function')?msgsVisible(ms,_coachClears()[id]):ms;
}
// Dos toques sobre el propio botón y se desarma solo (regla v568: sin `confirm()`).
function _cchatDelDisarm(btn){
  if(!btn||btn.dataset.armed!=='1')return;
  btn.dataset.armed=''; btn.classList.remove('armed');
  // Se devuelve el MISMO marcado que traía (el del index), o el icono cambia de color al desarmarse.
  btn.innerHTML=btn._ico||((typeof aviIcon==='function')?aviIcon('trash',20):'🗑️');
}
function coachChatAskDelete(btn){
  const id=_cchatId; if(!id||!btn)return;
  const vis=_coachMsgs(id);
  if(!vis.length)return;
  const c=DB.clients.find(x=>x.id===id)||{};
  const first=String(c.name||'').trim().split(/\s+/)[0]||'Tu asesorado';
  if(btn.dataset.armed!=='1'){
    btn._ico=btn.innerHTML; btn.dataset.armed='1'; btn.classList.add('armed'); btn.textContent='Eliminar';
    toast(`Toca «Eliminar» otra vez. Solo se borra para ti: ${first} conserva la suya`);
    setTimeout(()=>_cchatDelDisarm(btn),6000);
    return;
  }
  const m=_coachClears(); const v=chatClearLater(m[id],chatClearMark(vis)); if(v)m[id]=v;
  sv('ax_msgclear',m);
  markCoachRead(id);
  renderCoachChatThread(id,true);
  if(typeof renderMsgs==='function')renderMsgs();
  if(typeof renderHome==='function')renderHome();
  if(typeof renderClients==='function')renderClients();
  const det=document.getElementById('p-detail');
  if(CUR.clientId===id&&det&&det.classList.contains('on')&&typeof renderDetailMsgs==='function')renderDetailMsgs(id);
  toast('Conversación eliminada');
}

// ══════════ CHAT DE PANTALLA COMPLETA DEL COACH (v321) ══════════
// La conversación con un asesorado en una vista dedicada (no enterrada en el perfil). La abren
// la notificación (openChatFor) y la bandeja (renderMsgs). Aterriza SIEMPRE en el último msg.
let _cchatId=null;
// v706 · marca que viaja con el PRÓXIMO mensaje (p. ej. 'nutplan': la persona ve «Ver mi plan»
// debajo). Se consume al enviar y se limpia al abrir o cerrar el chat: nunca se pega a otro.
let _cchatAct=null;
function _cchatGrow(ta){ ta.style.height='auto'; ta.style.height=Math.min(ta.scrollHeight,120)+'px'; }
function openCoachChat(clientId){
  const c=DB.clients.find(x=>x.id===clientId); if(!c)return;
  _cchatId=clientId; _cchatAct=null;
  document.getElementById('coach-chat').classList.toggle('en-app2',enAppNueva(c));   // v846 · se lee, no se escribe
  const av=document.getElementById('cchat-av'); if(av){ av.style.background=avc(c.name); av.style.color=inkOn(avc(c.name)); av.textContent=ini(c.name); }
  const nm=document.getElementById('cchat-name'); if(nm)nm.textContent=c.name; // textContent → sin XSS
  renderCoachChatThread(clientId,true); // al abrir SIEMPRE al final
  coachQrEditClose(); renderCoachQr();
  markCoachRead(clientId);
  if(typeof renderMsgs==='function')renderMsgs(); // refresca badges/lista detrás
  const el=document.getElementById('coach-chat'); if(!el)return;
  if(!el.classList.contains('on'))navOpenLayer();
  el.classList.add('on');
  // Aterrizar al final DESPUÉS de mostrar (con display:none el scrollHeight es 0 y no scrollea).
  const con=document.getElementById('cchat-thread'); if(con)con.scrollTop=con.scrollHeight;
  const ta=document.getElementById('cchat-in'); if(ta){ ta.value=''; ta.style.height='auto'; }
}
function renderCoachChatThread(clientId, forceBottom){
  const con=document.getElementById('cchat-thread'); if(!con)return;
  // Solo auto-scrollear si el coach YA estaba pegado al fondo (o al abrir, forceBottom). Si está
  // leyendo mensajes de arriba y llega uno nuevo por el poll, NO lo tiramos al fondo (aviso Lucas).
  const nearBottom=forceBottom||con.scrollHeight<=con.clientHeight||(con.scrollHeight-con.clientHeight-con.scrollTop)<=48;
  const prevTop=con.scrollTop;
  const msgs=_coachMsgs(clientId); con.innerHTML='';
  const del=document.getElementById('cchat-del'); if(del){ _cchatDelDisarm(del); del.style.display=msgs.length?'':'none'; }
  const cli=DB.clients.find(x=>x.id===clientId)||{};
  const first=(cli.name||'Asesorado').split(' ')[0];
  // Aviso de NO-ENTREGA: el chat es solo-coach, así que a un plan 'libre'/'app' el mensaje se
  // guarda y nunca se ve. Antes esto era mudo (20 mensajes reales en el aire, ver avi-core).
  // No bloqueamos escribir — decisión del PO: avisar al coach y ofrecerle subir el plan.
  const blk=(typeof chatDeliveryBlock==='function')?chatDeliveryBlock(cli):null;
  if(blk){
    const w=document.createElement('div'); w.className='cchat-noliv';
    const t=document.createElement('div'); t.className='cchat-noliv-t';
    t.textContent=`${first} tiene plan «${blk.label}», que no incluye chat: lo que escribas aquí se guarda, pero no le llega.`;
    w.appendChild(t); // textContent → el nombre nunca entra como HTML
    const b=document.createElement('button'); b.type='button'; b.className='btn bp bsm';
    b.textContent='Activar Premium + Coach';
    b.onclick=()=>{ if(typeof setClientPlan==='function')setClientPlan(clientId,'coach'); };
    w.appendChild(b); con.appendChild(w);
  }
  if(!msgs.length){
    const e=document.createElement('div'); e.className='cchat-empty';
    e.textContent='Aún no hay mensajes. Escríbele el primero 👇';
    con.appendChild(e); con.scrollTop=nearBottom?con.scrollHeight:prevTop; return;
  }
  msgs.forEach(m=>{
    const isC=m.from==='coach';
    const b=document.createElement('div');b.className=`mb ${isC?'cs':'cl'}`;
    if(m.media&&typeof chatMediaNode==='function'){ b.classList.add('mb-media'); b.appendChild(chatMediaNode(m,clientId)); }
    else b.textContent=m.text||'';
    con.appendChild(b);
    if(m.ctx&&typeof chatCtxNode==='function')con.appendChild(chatCtxNode(m.ctx,isC,false));
    if(m.act==='nutplan'&&isC&&typeof chatNutActNode==='function')con.appendChild(chatNutActNode(true));
    const t=document.createElement('div');t.className=`mt${isC?' r':''}`;
    // v588 · el estado REAL del mensaje. Antes todos se pintaban igual y el que nunca salió
    // se veía idéntico al entregado — con la app diciendo además «Mensaje enviado».
    const _env=isC&&_cchatSending[m.date]?' · ⏳ enviando…':(isC&&_cwqHasMsg(clientId,m.date)?' · ⚠️ sin enviar':'');
    t.textContent=`${isC?'Tú':first} · ${fmtD(m.date)} ${fmtT(m.date)}${_env}`;con.appendChild(t);
  });
  con.scrollTop=nearBottom?con.scrollHeight:prevTop; // aterriza en el más reciente solo si procede
}
// v588 · mensajes del coach cuya escritura sigue en vuelo (clave: su fecha ISO, que es única
// por mensaje). Solo para pintar el ⏳; lo que SOBREVIVE a la recarga es la cola persistida.
const _cchatSending={};
// 🔴 Hasta v587 esto era `sv()` (a ciegas, con 800 ms de debounce) + `toast('Mensaje enviado')`
// incondicional: si la nube no aceptaba, el mensaje se perdía al recargar Y el coach quedaba
// convencido de haberlo mandado. Ahora se espera el resultado, el hilo dice en qué estado está,
// y el PUSH sale solo cuando el mensaje existe de verdad (avisar de algo que no está guardado
// deja al asesorado abriendo un chat vacío).
async function sendCoachChatMsg(){
  const ta=document.getElementById('cchat-in'); const text=(ta&&ta.value||'').trim(); const id=_cchatId;
  const act=_cchatAct; _cchatAct=null;   // v706 · se consume aunque no salga nada
  if(!text||!id)return;
  if(enAppNueva((DB.clients||[]).find(x=>x.id===id))){ toast('Ya está en '+APP2_NOMBRE+': escríbele allá'); return; }   // v846 · lo pasaron con el chat abierto
  if(!DB.msgs[id])DB.msgs[id]=[];
  const _msg={from:'coach',text,date:new Date().toISOString()};
  if(act)_msg.act=act;
  DB.msgs[id].push(_msg);
  _cchatSending[_msg.date]=1;
  ta.value=''; ta.style.height='auto';
  markCoachRead(id);
  renderCoachChatThread(id,true); // acabas de enviar → sigue al fondo
  if(typeof renderMsgs==='function')renderMsgs();
  if(typeof renderHome==='function')renderHome();
  const det=document.getElementById('p-detail');
  if(CUR.clientId===id&&det&&det.classList.contains('on')&&typeof renderDetailMsgs==='function')renderDetailMsgs(id);
  try{ await svNow('ax_m',DB.msgs); }catch(e){ warn('AVI: enviar mensaje falló:',e&&e.message); }
  delete _cchatSending[_msg.date];
  const _enCola=(typeof _cwqHasMsg==='function')&&_cwqHasMsg(id,_msg.date);
  if(_cchatId===id)renderCoachChatThread(id,true);
  if(_enCola){ toast('📴 Sin conexión: guardé el mensaje y lo envío al reconectar'); return; }
  if(DB.clients.find(x=>x.id===id))pushToClient(id,'💬 Mensaje de tu Coach',text.length>80?text.slice(0,77)+'…':text,{type:'message',chatId:id,tag:'avi-chat-'+id});
  toast('💬 Mensaje enviado');
}
// v649 · foto o video al asesorado: va a la carpeta DEL ASESORADO (así lo pueden ver los dos).
let _cchatMediaSubiendo=false;
function coachSendMedia(){
  const id=_cchatId; if(!id||_cchatMediaSubiendo||typeof chatPickMedia!=='function')return;
  chatPickMedia(async prep=>{
    const path=chatMediaPath(id,(typeof uid==='function'?uid():String(Date.now())),prep.kind);
    if(!path){ toast('No se pudo preparar el envío'); return; }
    _cchatMediaSubiendo=true; toast(prep.kind==='vid'?'Subiendo video…':'Subiendo foto…');
    try{ await _chatMediaUpload(path,prep.blob,prep.type); }
    catch(e){ _cchatMediaSubiendo=false; toast('No se pudo enviar. Revisa tu conexión e inténtalo de nuevo'); return; }
    _cchatMediaSubiendo=false;
    if(!DB.msgs[id])DB.msgs[id]=[];
    // v673 · El MISMO trato que el texto (v588): el archivo ya subió, pero el MENSAJE que lo nombra
    //   puede no guardarse (sin señal justo después). Hasta hoy la foto decía «enviada» y le mandaba el
    //   push al asesorado pase lo que pase — un aviso de algo que su app todavía no tiene (auditoría
    //   25-sep, F3-3). Ahora se espera, el hilo lo marca ⏳ mientras vuela, y si quedó en la cola se dice.
    const _msg={from:'coach',text:prep.kind==='vid'?'🎥 Video':'📷 Foto',date:new Date().toISOString(),media:{path,kind:prep.kind}};
    DB.msgs[id].push(_msg);
    _cchatSending[_msg.date]=1;
    markCoachRead(id);
    if(_cchatId===id)renderCoachChatThread(id,true);
    if(typeof renderMsgs==='function')renderMsgs();
    try{ await svNow('ax_m',DB.msgs); }catch(e){ warn('AVI: enviar archivo falló:',e&&e.message); }
    delete _cchatSending[_msg.date];
    const _enCola=(typeof _cwqHasMsg==='function')&&_cwqHasMsg(id,_msg.date);
    if(_cchatId===id)renderCoachChatThread(id,true);
    if(_enCola){ toast(prep.kind==='vid'?'📴 Sin conexión: guardé el video y lo envío al reconectar':'📴 Sin conexión: guardé la foto y la envío al reconectar'); return; }
    if(DB.clients.find(x=>x.id===id))pushToClient(id,'💬 Mensaje de tu Coach',prep.kind==='vid'?'Te mandó un video':'Te mandó una foto',{type:'message',chatId:id,tag:'avi-chat-'+id});
    toast(prep.kind==='vid'?'Video enviado':'Foto enviada');
  });
}
// v364 (adopción, ítem c): invitar al asesorado a ABRIR la app para activar sus notificaciones.
// RAÍZ del problema de adopción: un mensaje del chat interno solo llega como PUSH a quien YA está
// suscrito → a quien no ha abierto la app NO lo alcanza (huevo/gallina). Por eso el canal es
// WhatsApp (el que sí llega, como whatsappNudge/whatsappReminder). Sin teléfono → se prellena el
// chat interno (el coach revisa y envía; patrón del plan de choque). NADA se envía solo.
function coachInviteOpenApp(){
  const id=_cchatId; const c=DB.clients.find(x=>x.id===id); if(!c)return;
  const nombre=(c.name||'').split(' ')[0]||'';
  const saludo=nombre?`Hola ${nombre} 👋 `:'¡Hola! 👋 ';
  // El enlace NO es opcional: el mensaje pedía «abre AVI» sin decir DÓNDE, así que el asesorado
  // recibía la orden sin la puerta (hallazgo 2026-07-31). Mismo patrón defensivo que app-7.
  const url=(typeof AVI_SHARE_URL!=='undefined')?AVI_SHARE_URL:'https://app.avientrena.com/';
  const msg=`${saludo}Abre AVI un momentito (solo entrar) para activar tus recordatorios y no perderte tus rutinas ni tu progreso 💪\n\n${url}`;
  const phone=waPhone(c.phone); // normaliza (móvil CO sin +57 → 57…) — bug de clase v364
  if(phone){ window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,'_blank'); toast('📲 Invitación lista en WhatsApp'); return; }
  const ta=document.getElementById('cchat-in'); if(ta){ ta.value=msg; if(typeof _cchatGrow==='function')_cchatGrow(ta); ta.focus(); }
  // F14: `waPhone` ya no devuelve un número dudoso (abría chat con un desconocido). Si el teléfono
  // no sirve se dice por qué, en vez de dejar al coach creyendo que WhatsApp «no funcionó».
  const nota=(typeof waPhoneNote==='function')?waPhoneNote(c.phone):'';
  toast(nota?('✍️ '+nota+' Te lo dejé listo en el chat'):'✍️ Revísalo y envíaselo para invitarlo');
}
function closeCoachChat(){ navCloseLayer(_closeCoachChat); }
function _closeCoachChat(){ const el=document.getElementById('coach-chat'); if(el)el.classList.remove('on'); _cchatId=null; _cchatAct=null; }
function coachChatOpenProfile(){ const id=_cchatId; if(!id)return; closeCoachChat(); setTimeout(()=>{ if(typeof openDetail==='function')openDetail(id); },60); }

// ══════════ MODERACIÓN — BANDEJA DE REPORTES (lote v3-a #1, backend c14) ══════════
// El coach-moderador ve los reportes de la comunidad y actúa. La autoridad vive en la tabla
// community_moderators (solo service_role escribe) y TODO pasa por RPCs DEFINER gateadas por
// _is_moderator: cmty_mod_reports (bandeja) / cmty_mod_resolve (marcar resuelto) /
// cmty_mod_delete_post (borrar el post reportado por id). El cliente JAMÁS lee community_reports
// crudo. Un no-moderador recibe 0 filas de la RPC → la tarjeta ni aparece (no hace falta saber
// client-side "soy moderador"). Escrituras selladas en localhost como el resto de comunidad.
let _modReports=[];
function _modSealed(){ return typeof cloudWriteSealed==='function' && cloudWriteSealed(location.hostname, window.AVI_ALLOW_CLOUD_WRITE); }
async function renderReportsCard(){
  const el=document.getElementById('h-reports'); if(!el) return;
  let cli=null; try{ cli=(typeof AUTH!=='undefined'&&AUTH.client)?AUTH.client():null; }catch(e){}
  if(!cli){ el.style.display='none'; el.innerHTML=''; return; }
  try{
    const { data, error } = await cli.rpc('cmty_mod_reports');
    if(error) throw error;
    _modReports=(data||[]).filter(r=>r.rstatus==='open');
    if(!_modReports.length){ el.style.display='none'; el.innerHTML=''; return; }
    const n=_modReports.length;
    el.style.display='block';
    el.innerHTML='<div class="card" style="border-left:3px solid var(--rd);padding:12px 14px;cursor:pointer" onclick="openReportsInbox()">' +
      '<div style="display:flex;align-items:center;gap:8px">' +
        '<span style="font-size:12px;font-weight:800;color:var(--rdt);flex:1">' +
          (typeof aviIcon==='function'?aviIcon('flag',13):'🚩') + ' ' + n + (n>1?' reportes por revisar':' reporte por revisar') + '</span>' +
        '<span style="font-size:11px;color:var(--t3)">Ver ›</span>' +
      '</div></div>';
  }catch(e){ el.style.display='none'; el.innerHTML=''; if(typeof warn==='function')warn('mod reports:', e&&e.message); }
}
// Extracto humano de un reporte (motivo + a quién + contenido). esc() en TODO lo de usuario.
function _modReportRow(r){
  const rep=r.reporter_handle?esc(r.reporter_handle):'Alguien';
  const tgt=r.reported_handle?esc(r.reported_handle):'Ya no está en la comunidad';
  const motivo=r.rreason?esc(r.rreason):'Sin motivo';
  const cuando=r.rcreated_at?new Date(r.rcreated_at).toLocaleDateString('es-CO',{day:'numeric',month:'short'}):'';
  const excerpt=r.excerpt?('<div style="font-size:12px;color:var(--t2);background:var(--surface);border-radius:var(--rsm);padding:8px 10px;margin-top:7px">'+esc(r.excerpt)+'</div>'):'';
  const isPost=typeof r.rcontext==='string' && r.rcontext.indexOf('post:')===0;
  const delBtn=isPost?('<button class="btn bg bsm" style="min-height:36px;color:var(--rdt)" onclick="modDeletePost(\''+escJs(r.rid)+'\')">Eliminar publicación</button>'):'';
  return '<div class="card" style="padding:12px;margin-bottom:9px">' +
    '<div style="font-size:13px;color:var(--t1);line-height:1.5"><b>'+rep+'</b> reportó a <b>'+tgt+'</b></div>' +
    '<div style="font-size:11.5px;color:var(--t3);margin-top:2px">'+motivo+' · '+esc(cuando)+'</div>' +
    excerpt +
    '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<button class="btn bp bsm" style="min-height:36px;flex:1" onclick="modResolve(\''+escJs(r.rid)+'\')">Marcar resuelto</button>' +
      delBtn +
    '</div></div>';
}
function openReportsInbox(){
  const host=document.getElementById('reports-body'); const scr=document.getElementById('s-reports');
  if(!host||!scr){ toast('No pude abrir los reportes.'); return; }
  if(!_modReports.length){
    host.innerHTML='<div class="empty"><div class="etxt">Sin reportes por revisar</div><div class="esub">Cuando alguien reporte contenido, aparecerá aquí.</div></div>';
  }else{
    host.innerHTML=_modReports.map(_modReportRow).join('');
  }
  if(!scr.classList.contains('on')){ if(typeof navOpenLayer==='function')navOpenLayer(); scr.classList.add('on'); scr.scrollTop=0; }
}
function closeReportsInbox(){ navCloseLayer(_closeReportsInbox); }
function _closeReportsInbox(){ const s=document.getElementById('s-reports'); if(s)s.classList.remove('on'); }
async function modResolve(rid){
  if(_modSealed()){ toast('🔒 (dev) sellado en localhost'); return; }
  try{
    const cli=AUTH.client(); if(!cli)return;
    const { error } = await cli.rpc('cmty_mod_resolve', { p_report: rid });
    if(error) throw error;
    _modReports=_modReports.filter(r=>r.rid!==rid);
    toast('✅ Reporte resuelto');
    openReportsInbox(); renderReportsCard();
  }catch(e){ toast('No pude resolver el reporte.'); if(typeof warn==='function')warn('mod resolve:',e&&e.message); }
}
async function modDeletePost(rid){
  const r=_modReports.find(x=>x.rid===rid); if(!r)return;
  const pid=(typeof r.rcontext==='string')?r.rcontext.split(':')[1]:null;
  if(!pid){ toast('Este reporte no apunta a una publicación.'); return; }
  if(!confirm('¿Eliminar la publicación reportada? No se puede deshacer.')) return;
  if(_modSealed()){ toast('🔒 (dev) sellado en localhost'); return; }
  try{
    const cli=AUTH.client(); if(!cli)return;
    const { error } = await cli.rpc('cmty_mod_delete_post', { p_post: pid });
    if(error) throw error;
    // borrar el post cierra el reporte también
    await cli.rpc('cmty_mod_resolve', { p_report: rid });
    _modReports=_modReports.filter(x=>x.rid!==rid);
    toast('🗑️ Publicación eliminada');
    openReportsInbox(); renderReportsCard();
  }catch(e){ toast('No pude eliminar la publicación.'); if(typeof warn==='function')warn('mod delete:',e&&e.message); }
}

// ══════════ F6 · COLA DE APROBACIÓN DE PRODUCTOS ESCANEADOS ══════════
// Cierra lo que F5 dejó abierto: `fb_verify` existía desde el 10-ago pero no había pantalla que
// la llamara, así que NADA llegaba a `verified` y el rótulo «sin revisar» salía en el 100%.
// Toda la autoridad vive en el servidor (`fb_pending`/`fb_verify`/`fb_delete`, gateadas por
// `community_moderators`): un no-moderador recibe 0 filas y la tarjeta ni se pinta — no hace falta
// que el cliente sepa «soy moderador», que es exactamente el gate que NO se debe usar (clase F7).
let _fbQueue=[];
async function renderFbQueueCard(){
  const el=document.getElementById('h-fbqueue'); if(!el) return;
  let cli=null; try{ cli=(typeof AUTH!=='undefined'&&AUTH.client)?AUTH.client():null; }catch(e){}
  if(!cli){ el.style.display='none'; el.innerHTML=''; return; }
  try{
    const { data, error } = await cli.rpc('fb_pending');
    if(error) throw error;
    _fbQueue=data||[];
    const split=(typeof fbQueueSplit==='function')?fbQueueSplit(_fbQueue):{porRevisar:0};
    const n=split.porRevisar;
    // El contador cuenta SOLO lo pendiente: uno que incluyera lo ya aprobado no bajaría nunca.
    if(!n){ el.style.display='none'; el.innerHTML=''; return; }
    el.style.display='block';
    el.innerHTML='<div class="card" style="border-left:3px solid var(--bl);padding:12px 14px;cursor:pointer" onclick="openFbQueue()">' +
      '<div style="display:flex;align-items:center;gap:8px">' +
        '<span style="font-size:12px;font-weight:800;color:var(--blt);flex:1">📷 ' + n +
          (n>1?' productos por revisar':' producto por revisar') + '</span>' +
        '<span style="font-size:11px;color:var(--t3)">Ver ›</span>' +
      '</div></div>';
  }catch(e){ el.style.display='none'; el.innerHTML=''; if(typeof warn==='function')warn('fb queue:', e&&e.message); }
}
// Los macros por 100 g, que es lo que el coach tiene que juzgar. Sin adornos: el dato tal cual,
// más las señales aritméticas que `fbReviewNotes` puede afirmar con certeza.
function _fbRow(r,i){
  const nombre=esc(r.name||'(sin nombre)')+(r.brand?' <span style="color:var(--t3);font-weight:600">'+esc(r.brand)+'</span>':'');
  const cuando=r.created_at?new Date(r.created_at).toLocaleDateString('es-CO',{day:'numeric',month:'short'}):'';
  const un=(r.un_label&&r.un_g)?(' · 1 '+esc(r.un_label)+' = '+esc(String(r.un_g))+' g'):'';
  const notas=(typeof fbReviewNotes==='function')?fbReviewNotes(r):[];
  const avisos=notas.length?('<div style="font-size:11.5px;line-height:1.5;color:var(--ort);background:var(--orl);border-radius:var(--rsm);padding:8px 10px;margin-top:8px">⚠️ '+notas.map(esc).join('<br>⚠️ ')+'</div>'):'';
  const acciones=r.verified
    ? '<button class="btn bg bsm" style="min-height:36px;flex:1" onclick="fbUnverify('+i+')">Quitar aprobación</button>'
    : '<button class="btn bp bsm" style="min-height:36px;flex:1" onclick="fbApprove('+i+')">Aprobar</button>' +
      '<button class="btn bg bsm" style="min-height:36px" onclick="fbEdit('+i+')">Corregir</button>' +
      '<button class="btn bg bsm" style="min-height:36px;color:var(--rdt)" onclick="fbDiscard('+i+')">Descartar</button>';
  const sello=r.verified
    ? '<span style="font-size:10.5px;font-weight:800;color:var(--gt);background:var(--gl);border-radius:99px;padding:2px 8px">✓ Aprobado</span>'
    : '<span style="font-size:10.5px;font-weight:800;color:var(--t3);background:var(--surface);border-radius:99px;padding:2px 8px">Sin revisar</span>';
  return '<div class="card" style="padding:12px;margin-bottom:9px">' +
    '<div style="display:flex;align-items:flex-start;gap:8px">' +
      '<div style="flex:1;font-size:13.5px;color:var(--t1);line-height:1.45;font-weight:700">'+nombre+'</div>'+sello +
    '</div>' +
    '<div style="font-size:11.5px;color:var(--t3);margin-top:3px">'+esc(String(r.ean))+' · '+esc(cuando)+'</div>' +
    '<div style="font-size:12.5px;color:var(--t2);margin-top:7px;line-height:1.6">Por cada 100 g: <b>'+esc(String(r.kcal))+' kcal</b> · '+
      esc(String(r.p))+' g proteína · '+esc(String(r.c))+' g carbohidratos · '+esc(String(r.f))+' g grasa'+un+'</div>' +
    avisos +
    '<div id="fb-edit-'+i+'"></div>' +
    '<div style="display:flex;gap:8px;margin-top:10px">'+acciones+'</div></div>';
}
function openFbQueue(){
  const host=document.getElementById('fbqueue-body'); const scr=document.getElementById('s-fbqueue');
  if(!host||!scr){ toast('No pude abrir la cola.'); return; }
  const split=(typeof fbQueueSplit==='function')?fbQueueSplit(_fbQueue):{pendientes:[],verificados:[]};
  if(!_fbQueue.length){
    host.innerHTML='<div class="empty"><div class="etxt">Nada por revisar</div><div class="esub">Cuando alguien escanee un producto que no está en el catálogo, aparecerá aquí para que lo apruebes.</div></div>';
  }else{
    // Los índices son sobre `_fbQueue` (la lista que devolvió el servidor), no sobre cada grupo:
    // así el onclick apunta siempre a la misma fila aunque cambie el orden de presentación.
    const idx=r=>_fbQueue.indexOf(r);
    let html='';
    if(split.pendientes.length){
      html+='<div style="font-size:11.5px;font-weight:800;color:var(--t3);margin:2px 0 9px">POR REVISAR</div>';
      html+=split.pendientes.map(r=>_fbRow(r,idx(r))).join('');
    }
    if(split.verificados.length){
      html+='<div style="font-size:11.5px;font-weight:800;color:var(--t3);margin:16px 0 9px">YA APROBADOS</div>';
      html+=split.verificados.map(r=>_fbRow(r,idx(r))).join('');
    }
    host.innerHTML=html;
  }
  if(!scr.classList.contains('on')){ if(typeof navOpenLayer==='function')navOpenLayer(); scr.classList.add('on'); scr.scrollTop=0; }
}
function closeFbQueue(){ navCloseLayer(_closeFbQueue); }
function _closeFbQueue(){ const s=document.getElementById('s-fbqueue'); if(s)s.classList.remove('on'); }

// Refresca desde el servidor tras cada acción: el estado de la cola es del servidor, no nuestro.
async function _fbReload(){
  try{
    const cli=AUTH.client(); if(!cli)return;
    const { data, error } = await cli.rpc('fb_pending');
    if(!error) _fbQueue=data||[];
  }catch(e){}
  openFbQueue(); renderFbQueueCard();
}
async function fbApprove(i){
  const r=_fbQueue[i]; if(!r)return;
  if(_modSealed()){ toast('🔒 (dev) sellado en localhost'); return; }
  try{
    const cli=AUTH.client(); if(!cli)return;
    const { error } = await cli.rpc('fb_verify',{ p_ean:r.ean, p_ok:true });
    if(error) throw error;
    toast('✅ Aprobado');
    await _fbReload();
  }catch(e){ toast('No pude aprobar el producto.'); if(typeof warn==='function')warn('fb approve:',e&&e.message); }
}
async function fbUnverify(i){
  const r=_fbQueue[i]; if(!r)return;
  if(_modSealed()){ toast('🔒 (dev) sellado en localhost'); return; }
  try{
    const cli=AUTH.client(); if(!cli)return;
    const { error } = await cli.rpc('fb_verify',{ p_ean:r.ean, p_ok:false });
    if(error) throw error;
    toast('Le quitaste la aprobación');
    await _fbReload();
  }catch(e){ toast('No pude cambiar el producto.'); if(typeof warn==='function')warn('fb unverify:',e&&e.message); }
}
// 🔒 Descartar BORRA la fila, y por eso el servidor se niega si ya está aprobada (hay que
// quitarle la aprobación primero). Borrar no rompe ningún registro: `foodLogEntry` COPIA los
// macros dentro de la entrada del asesorado, así que su historial queda intacto — y el código
// queda libre para que alguien vuelva a aportar el producto bien.
async function fbDiscard(i){
  const r=_fbQueue[i]; if(!r)return;
  if(!confirm('¿Descartar «'+(r.name||r.ean)+'»? Se borra del catálogo. Lo que ya registró alguien con este producto NO se toca.')) return;
  if(_modSealed()){ toast('🔒 (dev) sellado en localhost'); return; }
  try{
    const cli=AUTH.client(); if(!cli)return;
    const { error } = await cli.rpc('fb_delete',{ p_ean:r.ean });
    if(error) throw error;
    toast('🗑️ Descartado');
    await _fbReload();
  }catch(e){ toast('No pude descartar el producto.'); if(typeof warn==='function')warn('fb delete:',e&&e.message); }
}
// Corregir usa el MISMO validador que la pantalla del asesorado (`barcodeDraft`), no una copia:
// el coach puede teclear un 500 igual que cualquiera, y los CHECK del servidor son los mismos.
// Aquí los números YA están por 100 g, así que la base es 'g100' — no se vuelve a convertir.
const _FB_EDIT={name:'fbe-name',brand:'fbe-brand',kcal:'fbe-kcal',p:'fbe-p',c:'fbe-c',f:'fbe-f',un_label:'fbe-unlabel',un_g:'fbe-ung'};
function fbEdit(i){
  const r=_fbQueue[i]; if(!r)return;
  const host=document.getElementById('fb-edit-'+i); if(!host)return;
  if(host.innerHTML){ host.innerHTML=''; return; }      // segundo toque = cerrar
  const v=x=>esc(x==null?'':String(x));
  const campo=(id,lbl,val,tipo)=>'<div style="flex:1;min-width:78px"><label class="ilbl" style="font-size:10.5px">'+lbl+'</label>'+
    '<input class="inp" id="'+id+'" value="'+v(val)+'"'+(tipo==='num'?' type="number" inputmode="decimal" step="0.1"':'')+' style="padding:7px 9px;font-size:13px"></div>';
  host.innerHTML='<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--br)">' +
    '<div style="display:flex;gap:7px;margin-bottom:7px">'+campo('fbe-name','Nombre',r.name)+'</div>' +
    '<div style="display:flex;gap:7px;margin-bottom:7px">'+campo('fbe-brand','Marca',r.brand)+'</div>' +
    '<div style="display:flex;gap:7px;margin-bottom:7px">'+campo('fbe-kcal','kcal/100g',r.kcal,'num')+campo('fbe-p','Proteína',r.p,'num')+'</div>' +
    '<div style="display:flex;gap:7px;margin-bottom:7px">'+campo('fbe-c','Carbos',r.c,'num')+campo('fbe-f','Grasa',r.f,'num')+'</div>' +
    '<div style="display:flex;gap:7px;margin-bottom:7px">'+campo('fbe-unlabel','Medida (taza…)',r.un_label)+campo('fbe-ung','Pesa (g)',r.un_g,'num')+'</div>' +
    '<div id="fbe-err" style="font-size:11.5px;color:var(--rdt);line-height:1.5;margin-bottom:7px"></div>' +
    '<button class="btn bp bsm" style="width:100%;min-height:36px" onclick="fbSaveEdit('+i+')">Guardar y aprobar</button>' +
    '</div>';
}
async function fbSaveEdit(i){
  const r=_fbQueue[i]; if(!r)return;
  const d={ean:r.ean, base:'g100'};
  Object.keys(_FB_EDIT).forEach(k=>{ const el=document.getElementById(_FB_EDIT[k]); d[k]=el?el.value:''; });
  const res=(typeof barcodeDraft==='function')?barcodeDraft(d):{ok:false,errores:{_:'sin validador'},fila:null};
  const err=document.getElementById('fbe-err');
  if(!res.ok){
    if(err)err.innerHTML=Object.keys(res.errores).map(k=>esc(res.errores[k])).join('<br>');
    toast('Revisa los campos'); return;
  }
  if(err)err.innerHTML=res.aviso?esc(res.aviso):'';
  if(_modSealed()){ toast('🔒 (dev) sellado en localhost'); return; }
  try{
    const cli=AUTH.client(); if(!cli)return;
    // `ean` NO viaja en el update: es la clave primaria y el cliente no tiene grant sobre ella.
    const fila=res.fila, cambios={name:fila.name,brand:fila.brand,kcal:fila.kcal,p:fila.p,c:fila.c,f:fila.f,un_label:fila.un_label,un_g:fila.un_g};
    const { error } = await cli.from('food_barcodes').update(cambios).eq('ean',r.ean);
    if(error) throw error;
    const { error:e2 } = await cli.rpc('fb_verify',{ p_ean:r.ean, p_ok:true });
    if(e2) throw e2;
    toast('✅ Corregido y aprobado');
    await _fbReload();
  }catch(e){
    if(err)err.textContent='No se pudo guardar (revisa tu conexión).';
    if(typeof warn==='function')warn('fb edit:',e&&e.message);
  }
}
