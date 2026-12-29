// ══════════════ PLAN NUTRICIONAL ══════════════


const NUT_TEMPLATES=[
  {label:'Cutting 🔻',goal:'cutting',prot:160,carbs:160,fat:55,water:10,meals:'4',
   plan:'Déficit calórico moderado para perder grasa preservando músculo.\nPrioriza proteína en cada comida.',
   examples:'Desayuno: 3 claras + 1 huevo revuelto con avena y fruta\nAlmuerzo: Arroz integral, pechuga a la plancha y ensalada\nMerienda: Yogur griego con frutas\nCena: Sopa de verduras con atún al natural',
   avoid:'Azúcares simples, frituras, bebidas azucaradas, alcohol'},
  {label:'Volumen 💪',goal:'volumen',prot:180,carbs:380,fat:80,water:12,meals:'5',
   plan:'Superávit calórico limpio para ganar masa muscular con mínima grasa.\nDistribuye las comidas cada 3-4 horas.',
   examples:'Desayuno: Avena con leche, banano y 3 huevos revueltos\nMerienda AM: Batido de proteína con avena y mantequilla de maní\nAlmuerzo: Arroz, pasta o papa + carne roja o pollo + aguacate\nMerienda PM: Yogur griego con granola y frutas\nCena: Pollo o atún con camote y brócoli',
   avoid:'Comida chatarra, azúcares procesados en exceso'},
  {label:'Mantenimiento ⚖️',goal:'mantenimiento',prot:150,carbs:270,fat:75,water:9,meals:'3',
   plan:'Balance calórico para mantener el peso y la composición corporal actual.\nCome variado y equilibrado.',
   examples:'Desayuno: Huevos, tostadas integrales y fruta\nAlmuerzo: Proteína + carbohidrato complejo + vegetales\nCena: Proteína ligera con ensalada abundante',
   avoid:'Exceso de ultraprocesados y azúcares refinados'},
  {label:'Definición 🔥',goal:'definicion',prot:175,carbs:185,fat:60,water:11,meals:'4',
   plan:'Déficit moderado con alta proteína para definir músculo y perder grasa.\nIdeal para quienes ya tienen base muscular.',
   examples:'Desayuno: Claras de huevo, avena y café sin azúcar\nAlmuerzo: Pollo o pescado, arroz integral y vegetales al vapor\nMerienda: Atún con galletas de arroz\nCena: Ensalada grande con proteína magra',
   avoid:'Sodio en exceso, alcohol, azúcares, grasas saturadas'},
  // La recomposición NECESITA su propia plantilla, no solo su rótulo: `_nutSwapTemplateText`
  // busca los textos por clave de objetivo, y sin esta entrada un plan de recomposición se
  // quedaba con el texto de «mantenimiento» — el defecto de v437 con otra cara.
  {label:'Recomposición 🔄',goal:'recomposicion',prot:180,carbs:250,fat:70,water:10,meals:'4',
   plan:'Mantenimiento calórico con la proteína alta: comes lo que gastas.\nEl peso puede quedarse igual — lo que cambia es de qué está hecho.\nMide la cintura cada 3 semanas, no la balanza todos los días.',
   examples:'Desayuno: Huevos con arepa y fruta\nAlmuerzo: Arroz, carne o pollo, fríjol y ensalada\nMerienda: Yogur griego con maní\nCena: Proteína magra con verduras y un carbohidrato pequeño',
   avoid:'Saltarse comidas, alcohol en exceso, ultraprocesados'},
];

function applyNutTemplate(idx){
  const t=NUT_TEMPLATES[idx];if(!t)return;
  // 🔴 El titular se DERIVA de sus macros, NUNCA se guarda aparte (regla de v435/v444).
  // Las plantillas cargaban su propio `kcal` y cuatro de las cinco no cuadraban con sus
  // propios gramos: la de Volumen por **240 kcal**, que es EXACTAMENTE el desfase del plan
  // de Nayla que se cazo en v435. O sea que la causa raiz nunca fue su plan: era este
  // boton. Y el remate: como el plato se arma con los MACROS, el asesorado leia 2.960
  // mientras el coach habia escrito 3.200, y encima la ficha le saltaba al coach con
  // «tu plan dice 3.200 pero sus macros suman 2.960» — la app culpandolo de haber pulsado
  // nuestro propio boton. Los gramos NO se tocan (esos son de Andres); se borra el numero
  // que sobraba. Hallazgo de Isabella auditando v449.
  document.getElementById('nut-kcal').value=nutMacroKcal(t);
  document.getElementById('nut-prot').value=t.prot;
  document.getElementById('nut-carbs').value=t.carbs;
  document.getElementById('nut-fat').value=t.fat;
  document.getElementById('nut-water').value=t.water;
  document.getElementById('nut-meals').value=t.meals;
  document.getElementById('nut-goal').value=t.goal||'';
  document.getElementById('nut-plan').value=t.plan;
  document.getElementById('nut-examples').value=t.examples;
  document.getElementById('nut-avoid').value=t.avoid;
  document.getElementById('nut-calc-nota').style.display='none';
  nutGoalCheck();   // una plantilla genérica sobre una persona concreta puede contradecirla
}

function openNutModal(){
  const c=DB.clients.find(x=>x.id===CUR.clientId);if(!c)return;
  document.getElementById('m-nut-cn').textContent=c.name;
  const nut=(DB.nutrition||{})[CUR.clientId]||{};
  document.getElementById('nut-kcal').value=nut.kcal||'';
  document.getElementById('nut-prot').value=nut.prot||'';
  document.getElementById('nut-carbs').value=nut.carbs||'';
  document.getElementById('nut-fat').value=nut.fat||'';
  document.getElementById('nut-meals').value=nut.meals||'3';
  document.getElementById('nut-goal').value=nut.goal||'';
  document.getElementById('nut-plan').value=nut.plan||'';
  document.getElementById('nut-avoid').value=nut.avoid||'';
  document.getElementById('nut-water').value=nut.water||'';
  document.getElementById('nut-examples').value=nut.examples||'';
  if(!nut.kcal && !nut.plan) nutFillSuggested(c,true);
  else {
    const nota=document.getElementById('nut-calc-nota');
    if(nota)nota.style.display='none';
    nutGoalCheck();   // un plan YA guardado que se contradice se delata al abrirlo
  }
  om('m-nut');
}

// ── v436: EL FORMULARIO CALCULA CON EL MISMO MOTOR QUE LA APP ──────────────────
// 🔴 `calcMacrosSugeridos` era una CUARTA cuenta, distinta de la que la app entrega, y hacía sobre
// el PESO TOTAL lo que el motor ya corrige desde v428 (por encima de IMC 30 la proteína y la grasa
// van sobre peso de REFERENCIA, o no queda espacio para nada más). Medido 2026-08-04: a Karen
// (IMC 32) le proponía 2.710 kcal cuando le corresponden 1.930, y a Luisa (IMC 33,7) 2.602 contra
// 1.730 — a las dos, con objetivo de PERDER GRASA, les proponía comer POR ENCIMA de su gasto.
// El prefill pasa a `nutritionEstimate`, que es exactamente lo que come quien no tiene plan escrito.
function nutFillSuggested(c,silencioso){
  const est=(typeof nutritionEstimate==='function')?nutritionEstimate(c,_nutPesoDe(c)):null;
  const nota=document.getElementById('nut-calc-nota');
  if(!est||!est.macros){
    if(nota){nota.style.display='block';nota.innerHTML='&#9888;&#65039; Faltan datos del cuerpo (peso, estatura, edad o sexo) para calcularle el plan. Compl&eacute;talos en su perfil.';}
    // 🔒 Son DOS notas distintas y esta rama solo tocaba una: `nut-goal-nota` se quedaba con el
    // aviso del asesorado ANTERIOR, así que el coach podía leer «X es menor de edad…» encima de la
    // ficha de otra persona. Se recalcula siempre, también al salir temprano. (Lucas QA, L4.)
    nutGoalCheck();
    return false;
  }
  const m=est.macros;
  document.getElementById('nut-kcal').value=est.kcalObj;
  document.getElementById('nut-prot').value=m.prot_g;
  document.getElementById('nut-carbs').value=m.carb_g;
  document.getElementById('nut-fat').value=m.fat_g;
  if(est.water)document.getElementById('nut-water').value=est.water;
  // ── v437: EL RÓTULO VA CON LOS NÚMEROS ──────────────────────────────────────────────────
  // «Generar» calculó para el objetivo de ESTA persona, así que el objetivo del PLAN —el que le
  // explica el «por qué» al asesorado— se fija aquí mismo. Antes solo se tocaban las cifras:
  // medido en producción el 2026-08-05, Karen y Luisa (objetivo «Perder grasa») quedaron con el
  // rótulo «mantenimiento» de una plantilla vieja y su pantalla les decía «estás comiendo en
  // balance: lo que gastas» encima de un déficit real de 500 kcal/día.
  // El peso va explícito: el rótulo de un menor depende de su IMC para la edad (banda de menores),
  // y el IMC que manda es el del ÚLTIMO peso registrado, no el de la ficha, que envejece.
  const goalKey=nutGoalForClient(c.goal,c,_nutPesoDe(c));
  document.getElementById('nut-goal').value=goalKey;
  _nutSwapTemplateText(goalKey);
  if(nota){
    nota.style.display='block';
    nota.innerHTML='&#128161; Calculado para <strong>'+esc(c.name)+'</strong>: gasta ~<strong>'+est.tdee+' kcal</strong> al d&iacute;a y su objetivo es <strong>'+esc(c.goal||'salud general')+'</strong>. Revisa y ajusta antes de guardar &mdash; AVI propone, t&uacute; apruebas.';
  }
  if(!silencioso&&typeof toast==='function')toast('Plan propuesto — revísalo y guarda');
  nutGoalCheck();
  return true;
}
// Los textos de plantilla (plan / ejemplos / evitar) son NUESTROS, no del coach: si quedaron de
// una plantilla de OTRO objetivo, se cambian por los del objetivo que corresponde. Lo que él
// escribió a mano (cualquier texto que no sea verbatim de una plantilla) NO se toca — se le
// AVISA con `nutGoalCheck` y decide él. Filtrar y marcar son cosas distintas.
function _nutSwapTemplateText(goalKey){
  const t=NUT_TEMPLATES.find(x=>x.goal===goalKey); if(!t)return false;
  let cambio=false;
  [['nut-plan','plan'],['nut-examples','examples'],['nut-avoid','avoid']].forEach(function(par){
    const el=document.getElementById(par[0]); if(!el)return;
    const v=(el.value||'').trim();
    const esNuestro=(v==='')||NUT_TEMPLATES.some(x=>(x[par[1]]||'').trim()===v);
    if(!esNuestro)return;
    const nuevo=t[par[1]]||'';
    if(v!==nuevo.trim()){el.value=nuevo;cambio=true;}
  });
  return cambio;
}
// ⚠️ MARCAR, no filtrar: si el rótulo del plan contradice las calorías escritas, se avisa —
// nadie le quita opciones al coach. El oráculo es `inferNutGoal`, la MISMA función que decide
// qué explicación ve el asesorado, así que el aviso dice exactamente lo que él va a leer.
function nutGoalCheck(){
  const nota=document.getElementById('nut-goal-nota'); if(!nota)return;
  const apagar=function(){nota.style.display='none';nota.innerHTML='';};
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c)return apagar();
  const est=(typeof nutritionEstimate==='function')?nutritionEstimate(c,_nutPesoDe(c)):null;
  if(!est||!est.tdee)return apagar();
  const kcal=parseInt(document.getElementById('nut-kcal').value)||0;
  // El oráculo pasa por el MISMO candado que la pantalla de ella: si es menor, el rótulo de
  // composición corporal no le llega, y el aviso al coach tiene que decir lo que ella VA A LEER
  // — calcularlo con otra función es cómo el coach acaba aprobando una cosa y su asesorada
  // leyendo otra (lección de v437).
  const efectivo=nutWhyKey({
    goal:document.getElementById('nut-goal').value,
    plan:document.getElementById('nut-plan').value,
    avoid:document.getElementById('nut-avoid').value
  },c,_nutPesoDe(c));
  // 🔴 Si el PISO DE MENORES corrigió el plan, el coach tiene que enterarse: le estamos sirviendo
  // a su asesorada un número distinto del que él escribió, y callarlo es la mentira de v437 al
  // revés (cambiar la cifra y no decirlo). El aviso se calcula con `nutBaseFor`, que es LA MISMA
  // función que decide lo que ella ve — no con una cuenta paralela.
  const _pf=v=>parseFloat((document.getElementById(v)||{}).value)||0;
  const _bf=(typeof nutBaseFor==='function')
    ? nutBaseFor(c,{kcal:kcal,prot:_pf('nut-prot'),carbs:_pf('nut-carbs'),fat:_pf('nut-fat')},_nutPesoDe(c))
    : null;
  if(_bf&&_bf.minorFloor){
    const mf=_bf.minorFloor;
    nota.style.display='block';
    nota.innerHTML='&#128274; '+esc(c.name)+' es menor de edad y este plan queda por debajo de lo que gasta ('+
      mf.kcalAntes+' contra ~<strong>'+mf.tdee+' kcal</strong>). Un menor en crecimiento no lleva d&eacute;ficit, '+
      'as&iacute; que la app le va a servir <strong>'+_bf.kcalObj+' kcal</strong> (P'+_bf.macros.prot_g+
      ' C'+_bf.macros.carb_g+' G'+_bf.macros.fat_g+'), con el mismo reparto que t&uacute; elegiste. '+
      'Si quieres otro n&uacute;mero, s&uacute;belo t&uacute; aqu&iacute;.';
    return;
  }
  // Y el espejo: si el TECHO actuó, el coach también está escribiendo un número que ella no come.
  // Se dice sin una palabra de composición corporal (el coach lee «para su edad»; ella no lee nada
  // de esto), y con el número servido delante, que es lo único accionable.
  if(_bf&&_bf.minorCap){
    const mc=_bf.minorCap;
    nota.style.display='block';
    nota.innerHTML='&#128274; '+esc(c.name)+' es menor de edad y este plan le da <strong>'+mc.kcalAntes+
      ' kcal</strong> contra un gasto de ~<strong>'+mc.tdee+'</strong>. '+
      (mc.sobrepeso
        ? 'Para su edad y su sexo, un super&aacute;vit no es lo que le corresponde: su direcci&oacute;n es mantenimiento y el m&uacute;sculo lo pone el entrenamiento. '
        : 'Un menor no pasa de un 10% por encima de su gasto. ')+
      'As&iacute; que la app le va a servir <strong>'+_bf.kcalObj+' kcal</strong> (P'+_bf.macros.prot_g+
      ' C'+_bf.macros.carb_g+' G'+_bf.macros.fat_g+'), sin bajarle la prote&iacute;na. '+
      'Si quieres otro n&uacute;mero, escr&iacute;belo t&uacute; aqu&iacute;.';
    return;
  }
  // 🔴 `c` va como cuarto argumento y no es decorativo: sin él, el oráculo del editor mide a una
  // menor contra su gasto PELADO y su piso (gasto × 1,05) cae justo encima de la tolerancia del
  // detector — el falso positivo de 3 kcal que v485 cerró en la ficha y que aquí seguía vivo.
  const mm=nutGoalMismatch(efectivo,kcal,est.tdee,c); if(!mm)return apagar();
  const DIR={deficit:'un d&eacute;ficit',superavit:'un super&aacute;vit',balance:'un balance'};
  const titulo=(GOAL_WHY[efectivo]||{}).title||efectivo;
  nota.style.display='block';
  nota.innerHTML='&#9888;&#65039; A '+esc(c.name)+' la app le va a explicar <strong>'+esc(titulo)+
    '</strong>, pero gasta ~<strong>'+est.tdee+' kcal</strong> al d&iacute;a y el plan le da <strong>'+
    kcal+'</strong> &mdash; eso es <strong>'+DIR[mm.real]+'</strong>. Ajusta el objetivo o las calor&iacute;as.';
}
// El peso que manda es el ÚLTIMO registrado, no el del perfil (que envejece). Quién es «el
// último» lo decide `nutWeightFor` (avi-core) POR FECHA — aquí vivía un `bw[bw.length-1]` que
// leía el registro MÁS VIEJO, porque el arreglo se guarda en orden descendente.
function _nutPesoDe(c){
  return nutWeightFor(c,(DB.bodyweight||{})[c&&c.id]);
}
// «✨ Generar plan»: rellena el formulario con lo que le corresponde a ESTA persona, aunque ya
// tenga plan. No guarda nada — el coach revisa y aprueba, igual que con las rutinas.
function nutGenerate(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  nutFillSuggested(c,false);
}

function saveNutrition(){
  const clientId=CUR.clientId;if(!clientId)return;
  if(!DB.nutrition)DB.nutrition={};
  DB.nutrition[clientId]={
    kcal:parseInt(document.getElementById('nut-kcal').value)||0,
    prot:parseInt(document.getElementById('nut-prot').value)||0,
    carbs:parseInt(document.getElementById('nut-carbs').value)||0,
    fat:parseInt(document.getElementById('nut-fat').value)||0,
    meals:document.getElementById('nut-meals').value,
    goal:document.getElementById('nut-goal').value,
    plan:document.getElementById('nut-plan').value.trim(),
    avoid:document.getElementById('nut-avoid').value.trim(),
    water:parseInt(document.getElementById('nut-water').value)||0,
    examples:document.getElementById('nut-examples').value.trim(),
    updatedAt:new Date().toISOString()
  };
  sv('ax_nut',DB.nutrition);
  cm('m-nut');renderNutritionCoach(clientId);
  // v756 (e) · la alerta «revisa el plan de comida» (y la marca del Resumen) se apaga AL GUARDAR, sin salir de la ficha:
  // antes solo se repintaba la vista previa del plan y la alerta seguía ahí hasta volver a entrar.
  const _cNut=DB.clients.find(x=>x.id===clientId);
  if(_cNut&&typeof renderNutReviewCard==='function')renderNutReviewCard(_cNut);
  if(typeof detailSummaryLater==='function')detailSummaryLater();
  // En el propio entrenamiento del coach (COACH_SELF) la vista visible es la del
  // asesorado, as\u00ed que refrescamos tambi\u00e9n ese render para que el cambio se vea.
  if(typeof renderNutritionClient==='function')renderNutritionClient(clientId);
  toast('\u2705 Plan nutricional guardado');
}

function renderNutritionCoach(clientId){
  const con=document.getElementById('d-nut-preview');if(!con)return;
  const nut=(DB.nutrition||{})[clientId];
  if(!nut||(!nut.kcal&&!nut.plan)){con.innerHTML='<span style="color:var(--t3)">Sin plan asignado.</span>';return;}
  let html='';
  const _c=(DB.clients||[]).find(x=>x.id===clientId);
  // v706 · 🔴 La ficha pintaba las cifras ESCRITAS (`nut.kcal` crudo) y la persona ve las DERIVADAS de
  // los macros con el piso de menores: justo encima de «Enviar por WhatsApp» y «Crear imagen», que
  // mandan las derivadas. Dos números para el mismo plan a un toque de distancia (v435/v444). Se
  // pinta lo que ve la persona y se dice; si lo escrito no cuadra, ya lo explica la tarjeta de revisión.
  const _k=_c?_nutPlanCifras(_c,nut):{kcal:+nut.kcal||0,prot:+nut.prot||0,carb:+nut.carbs||0,fat:+nut.fat||0};
  if(_k.kcal||_k.prot||_k.carb||_k.fat){
    const _nomVe=esc(_c&&_c.name?String(_c.name).split(' ')[0]:'tu asesorado');
    const _noLoVe=_c&&(typeof premiumLocked==='function')&&premiumLocked(_c);
    html+=`<div class="nut-ve">${_noLoVe?`El plan de ${_nomVe} · hoy no le aparece en la app`:`Lo que ve ${_nomVe} en su app`}</div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px">
      ${_k.kcal?`<div style="text-align:center;background:var(--gl);border-radius:var(--rsm);padding:8px 4px"><div style="font-size:18px;font-weight:800;color:var(--gt)">${esc(fmtMiles(_k.kcal))}</div><div style="font-size:10px;color:var(--t2)">kcal</div></div>`:''}
      ${_k.prot?`<div style="text-align:center;background:var(--bll);border-radius:var(--rsm);padding:8px 4px"><div style="font-size:18px;font-weight:800;color:var(--blt)">${esc(String(_k.prot))} g</div><div style="font-size:10px;color:var(--t2)">prot</div></div>`:''}
      ${_k.carb?`<div style="text-align:center;background:var(--yll);border-radius:var(--rsm);padding:8px 4px"><div style="font-size:18px;font-weight:800;color:var(--t1)">${esc(String(_k.carb))} g</div><div style="font-size:10px;color:var(--t2)">carbs</div></div>`:''}
      ${_k.fat?`<div style="text-align:center;background:var(--orl);border-radius:var(--rsm);padding:8px 4px"><div style="font-size:18px;font-weight:800;color:var(--ort)">${esc(String(_k.fat))} g</div><div style="font-size:10px;color:var(--t2)">grasas</div></div>`:''}
    </div>`;
  }
  if(nut.meals)html+=`<div style="font-size:12px;color:var(--t2);margin-bottom:8px">\uD83C\uDF7D\ufe0f ${esc(String(nut.meals))} comidas/d\u00eda</div>`;
  if(nut.water)html+=`<div style="font-size:12px;color:var(--t2);margin-bottom:8px">\uD83D\uDCA7 ${esc(String(nut.water))} vasos de agua/d\u00eda</div>`;
  if(nut.plan)html+=`<div style="white-space:pre-line;font-size:13px;line-height:1.7">${esc(nut.plan)}</div>`;
  if(nut.avoid)html+=`<div style="margin-top:10px;background:var(--rdl);border-radius:var(--rsm);padding:8px 12px;font-size:12px;color:var(--rdt)">\u26a0\ufe0f Evitar: ${esc(nut.avoid)}</div>`;
  // v706 \u00b7 Compartir el plan con ESTA persona (pedido del PO): WhatsApp, imagen y aviso en la app.
  if(_c&&_hasCoachNutPlan(nut)){
    const _nom=esc(String(_c.name||'').split(' ')[0]||'tu asesorado');
    const _tel=(typeof waPhone==='function')?waPhone(_c.phone):'';
    const _bloq=_nutAvisoNo(_c);
    const _id=esc(clientId);
    html+=`<div class="nut-share"><div class="nut-share-t">Compartir con ${_nom}</div><div class="nut-share-b">`
      +`<button type="button" class="btn bp bsm" onclick="nutShareToClient('${_id}')">Enviar por WhatsApp</button>`
      +`<button type="button" class="btn bg bsm" onclick="nutShareImage('${_id}')">Crear imagen del plan</button>`
      +(_bloq?'':`<button type="button" class="btn bg bsm" onclick="nutNotifyInApp('${_id}')">Avisarle en la app</button>`)
      +`</div>`
      +(!_tel?`<div class="nut-share-n">No tiene un celular guardado: WhatsApp te pedir\u00e1 elegir su chat.</div>`:'')
      +(_bloq?`<div class="nut-share-n">${esc(_bloq)}</div>`:'')
      +`</div>`;
  }
  con.innerHTML=html;
}

// Estado de los "Ejemplos de alimentación" colapsables (dentro de la sesión).

// Fichas educativas de cada nutriente. Lenguaje simple, enfocado al entrenamiento
// (audiencia = asesorado no técnico). Se abren al tocar una tarjeta del plan.
const NUTRI_INFO={
  kcal:{emoji:'🔥',title:'Calorías',tag:'Tu energía del día',
    what:'Es la energía que tu cuerpo saca de la comida, como la gasolina de un carro.',
    why:'Es el total de energía que debes comer al día para lograr tu objetivo. Si comes de más, subes de peso; de menos, bajas. Tu coach calculó este número para ti.',
    where:'Todos los alimentos aportan calorías. Las "vacías" (gaseosa, fritos, dulces) llenan pero no nutren — prioriza comida real.'},
  prot:{emoji:'🍗',title:'Proteína',tag:'Construye y repara músculo',
    what:'Es el material con el que tu cuerpo construye y repara el músculo.',
    why:'Recupera el músculo después de entrenar, te mantiene lleno por más tiempo y cuida tu masa muscular cuando estás bajando de peso. Es el macro más importante para verte fuerte.',
    where:'Huevo, pollo, carne magra, pescado, atún, yogur griego, queso, lentejas, fríjoles y proteína en polvo.'},
  carbs:{emoji:'🍚',title:'Carbohidratos',tag:'Tu combustible para entrenar',
    what:'Son la fuente principal de energía rápida de tu cuerpo.',
    why:'Te dan fuerza para entrenar duro y mantienen tu cerebro funcionando. Llenan tus músculos de energía para rendir en cada serie.',
    where:'Arroz, papa, yuca, plátano, avena, pan, pasta y frutas. Prefiere los integrales y las frutas por encima del azúcar y las harinas refinadas.'},
  fat:{emoji:'🥑',title:'Grasas',tag:'Esenciales — no son el enemigo',
    what:'Son un nutriente que tu cuerpo necesita para vivir. No engordan por sí solas.',
    why:'Regulan tus hormonas (incluida la testosterona), ayudan a absorber vitaminas y te dan energía de larga duración.',
    where:'Aguacate, huevo, frutos secos (maní, almendras), aceite de oliva, salmón y semillas. Evita las grasas de frituras y ultraprocesados.'},
  water:{emoji:'💧',title:'Agua',tag:'Tu cuerpo es ~60% agua',
    what:'Sin suficiente agua, nada en tu cuerpo funciona bien.',
    why:'Mejora tu rendimiento, evita calambres, ayuda a la digestión y a que el músculo se recupere. Tomar poca te hace rendir menos sin que te des cuenta.',
    where:'El agua simple es lo mejor. También suman frutas y verduras con mucha agua (sandía, pepino). Limita gaseosas y jugos azucarados.'},
};
// El "por qué" del plan según el objetivo. Lo ve el asesorado encima de su plan.
const GOAL_WHY={
  volumen:{title:'🔼 Volumen / Superávit',
    text:'Estás en superávit calórico: comes un poco más de lo que gastas. Ese extra, sumado a entrenar con buena carga y a descansar bien, es la materia prima con la que tu cuerpo construye músculo nuevo y gana fuerza. Por eso subimos la proteína (el material con que se repara y crece el músculo) y los carbohidratos (la energía para empujar fuerte en cada serie y recuperarte). Sin ese excedente, tu cuerpo no tiene de dónde sacar para crecer.'},
  definicion:{title:'🔥 Definición / Déficit',
    text:'Estás en déficit calórico: comes un poco menos de lo que gastas, así tu cuerpo tira de la grasa guardada como energía. Mantenemos la proteína alta para que, mientras pierdes grasa, conserves el músculo que ya construiste. Ajustamos los carbohidratos para que tengas energía de entrenar sin frenar la pérdida. Clave: el déficit es moderado — uno muy agresivo te hace perder músculo y fuerza.'},
  cutting:{title:'🔻 Cutting / Pérdida de grasa',
    text:'El objetivo es perder grasa cuidando tu músculo. Comes algo menos de lo que gastas (déficit), pero mantenemos la proteína alta para no perder lo ganado y para llegar más lleno a cada comida. El entrenamiento de fuerza le dice a tu cuerpo "conserva este músculo"; la dieta hace el resto.'},
  mantenimiento:{title:'⚖️ Mantenimiento / Salud general',
    text:'Estás comiendo en balance: lo que gastas. El objetivo no es subir ni bajar, sino sostener tu composición, sentirte con energía y crear hábitos sostenibles. Comida variada, suficiente proteína para cuidar el músculo y carbohidratos para rendir en el día a día.'},
  // 🔴 Rótulo PROPIO de la recomposición (dictamen de Andrés Hyp, punto 4). Antes caía en
  // `mantenimiento`, cuyo texto dice «el objetivo no es subir ni bajar, sino SOSTENER tu
  // composición» — la negación exacta de lo que es una recomposición, que existe justamente para
  // cambiarla. Redactado por Sofía sobre el contenido que firmó Andrés; no agregar promesas.
  // El título sigue el patrón «término / traducción» de sus cuatro hermanas — y era el único que
  // no lo hacía, siendo la palabra más difícil de las cinco. Y el cuerpo dice «PUEDE quedarse
  // igual», que es lo que firmó Andrés: la versión anterior («con el mismo número en la pesa»)
  // lo afirmaba como un hecho y además se contradecía con el texto de la plantilla dos líneas
  // más abajo, en la misma pantalla. Las dos correcciones son de Sofía.
  recomposicion:{title:'🔄 Recomposición / Cambiar grasa por músculo',
    text:'Comes lo que gastas: ni más ni menos. Lo que sube es la proteína, porque aquí el objetivo no es que la balanza baje — es que cambie de qué está hecho ese peso: menos grasa y más músculo. Tu peso puede quedarse igual, y eso está bien. Por eso la balanza sola te va a confundir; lo que sí te va a mostrar el cambio es la cintura: mídetela cada 3 semanas y compárala, en vez de pesarte todos los días.'},
  // v730 · EMBARAZO (Andrés Hyp, 5-nov, T2): con embarazo el objetivo de composición NO gobierna el plan; sin esta
  // entrada la pantalla de ella seguía diciendo «estás en déficit» encima de un plan que ya no lo es. Se pone
  // después de elegir la clave (no en `nutGoalForClient`: el desplegable del editor no tiene la opción «embarazo»).
  embarazo:{title:'🤰 Embarazo / Tu plan no baja de lo que gastas',
    text:'Escribiste algo sobre tu embarazo, así que este plan no busca que bajes de peso ni que cambies tu cuerpo: comes lo que gastas, con proteína, carbohidratos y agua suficientes para sostener tu energía. No sabemos en qué semana vas, así que este número es un punto de partida y no una indicación para tu embarazo. Cuánto necesitas comer, y qué pasa con tu peso durante el embarazo, lo define tu médico, tu obstetra o un nutricionista: antes de seguirlo, pide su visto bueno. Si algo no te cuadra, no lo sigas y avísale a tu coach.'},
};
// inferNutGoal → avi-core.js (fuente única, testeada). GOAL_WHY (texto del "por qué")
// se queda aquí porque es data de presentación que usa renderNutritionClient.
// El mapa objetivo-del-cliente → clave de GOAL_WHY vive en avi-core (`nutGoalForClient`), que es
// la MISMA que usa «✨ Generar» para rotular el plan. Estaba duplicado aquí como GOAL_WHY_KEY.
// ¿El coach guardó un plan nutricional? Fuente ÚNICA para card/room/share — antes cada uno
// usaba una definición distinta y un plan SOLO con macros (sin kcal/plan/examples) se trataba
// como "sin plan" → se mostraba la estimación automática encima del plan real del coach.
// Bug Clase 4 auditoría 2026-06-30.
function _hasCoachNutPlan(nut){ return !!(nut&&(nut.kcal||nut.plan||nut.examples||nut.prot||nut.carbs||nut.fat||nut.water||nut.meals)); }
// Ideas para armar el plato (contexto colombiano) + tips prácticos. Llenan la
// habitación de Nutrición cuando el cliente solo tiene la estimación automática.
const NUT_PLATE=[
  {ic:'🍗',h:'Proteína · en cada comida',t:'Huevo, pollo, carne magra, pescado, atún, lentejas, fríjol, queso campesino, yogurt griego, proteína en polvo.'},
  {ic:'🍚',h:'Carbohidratos · tu energía',t:'Arroz, papa, yuca, plátano, avena, arepa, pasta, pan integral, fruta. Pon más alrededor de tu entrenamiento.'},
  {ic:'🥑',h:'Grasas saludables · poco y bueno',t:'Aguacate, aceite de oliva, maní, almendras, semillas, huevo entero. Pequeñas cantidades, mucho valor.'},
  {ic:'🥗',h:'Vegetales y fibra · libres',t:'Tomate, lechuga, espinaca, brócoli, zanahoria, pepino. Sacian, cuidan tu digestión y casi no suman calorías.'},
];
const NUT_TIPS=[
  '💧 Toma agua a lo largo del día, no toda de golpe. Muchas veces la sed se confunde con hambre.',
  '🍗 Reparte la proteína en todas tus comidas, no toda en una. Así tu cuerpo la aprovecha mejor para construir músculo.',
  '🥗 Llena medio plato de vegetales: te sacian, cuidan tu digestión y casi no suman calorías.',
  '📆 La constancia le gana a la perfección. Un día no define tu progreso; tu semana sí.',
];
function openNutriInfo(key){
  const d=NUTRI_INFO[key]; if(!d)return;
  const body=document.getElementById('m-nutri-body'); if(!body)return;
  body.innerHTML=`<div style="text-align:center;margin-bottom:16px;padding-top:6px">
      <div style="font-size:42px;line-height:1">${d.emoji}</div>
      <div class="mdtitle" style="margin:6px 0 2px">${d.title}</div>
      <div style="font-size:12px;color:var(--gt);font-weight:700">${d.tag}</div>
    </div>
    <div class="nutri-sec"><div class="nutri-h">¿Qué es?</div><div class="nutri-p">${d.what}</div></div>
    <div class="nutri-sec"><div class="nutri-h">¿Para qué te sirve?</div><div class="nutri-p">${d.why}</div></div>
    <div class="nutri-sec"><div class="nutri-h">¿Dónde lo encuentras?</div><div class="nutri-p">${d.where}</div></div>`;
  om('m-nutri-info');
}
// ── Calculadora nutricional automática (Premium): estima kcal + macros desde los
// datos del cliente (Mifflin-St Jeor → TDEE → objetivo por meta → macros). Para
// quien NO tiene plan escrito por un coach (self-serve). Reusa nutritionEstimate (core).
const _NUT_ACTS=[[1.2,'Sedentario'],[1.375,'Ligero'],[1.55,'Moderado'],[1.725,'Activo'],[1.9,'Muy activo']];
function setNutActivity(f){
  const c=_curClient();if(!c)return;
  c.activityFactor=f;sv('ax_c',DB.clients);
  renderNutritionClient(c.id);
  const nr=document.getElementById('nutrition-room');
  if(nr&&nr.classList.contains('on'))openNutritionRoom(c.id);
}
function nutCalcHTML(c){
  // El peso que manda es el ULTIMO registrado, no el de la ficha (que envejece). Estas tres
  // superficies se quedaron llamando sin peso: en Salomón eran 78 kg de ficha contra 86 reales,
  // o sea 138 kcal y 17 g de proteina de diferencia ENTRE PANTALLAS DE LA MISMA APP.
  // Cuarta superficie de la familia de v435/v444 (hallazgo de Andres Hyp, 2026-08-05).
  const est=nutritionEstimate(c,_nutPesoDe(c));
  if(!est){
    return `<div style="text-align:center;padding:22px 14px">
      <div style="margin-bottom:8px;color:var(--g2)">${typeof aviIcon==='function'?aviIcon('apple',34):'🍎'}</div>
      <div style="font-size:15px;font-weight:800;color:var(--t1);margin-bottom:6px">Calculadora nutricional</div>
      <div style="font-size:13px;line-height:1.6;color:var(--t2)">Completa tu <b>peso, estatura, edad y sexo</b> en tu Perfil y aquí verás tu estimación automática de calorías y macros para tu objetivo.</div>
    </div>`;
  }
  const curAf=parseFloat(c.activityFactor)||1.55;
  const actBtns=_NUT_ACTS.map(([f,l])=>`<button type="button" onclick="setNutActivity(${f})" style="flex:1;min-width:0;padding:8px 3px;border:1.5px solid ${curAf===f?'var(--g)':'var(--br2)'};border-radius:var(--rsm);background:${curAf===f?'var(--gl)':'transparent'};color:${curAf===f?'var(--gt)':'var(--t2)'};font-family:inherit;font-size:11px;font-weight:700;cursor:pointer">${l}</button>`).join('');
  const m=est.macros||{prot_g:0,carb_g:0,fat_g:0};
  return `<div style="font-size:12px;font-weight:700;color:var(--t2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">${typeof aviIcon==='function'?aviIcon('apple',13):'🍎'} Tu estimación automática</div>
    <div style="font-size:11px;color:var(--t2);margin-bottom:9px">¿Qué tan activo eres en tu día a día?</div>
    <div style="display:flex;gap:5px;margin-bottom:16px">${actBtns}</div>
    <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:12px">
      <div style="text-align:center;background:var(--gl);border-radius:var(--rsm);padding:14px 4px"><div style="font-size:26px;font-weight:800;color:var(--gt)">${fmtMiles(est.kcalObj)}</div><div style="font-size:11px;color:var(--t2);font-weight:600">KCAL / DÍA</div></div>
      <div style="text-align:center;background:var(--bll);border-radius:var(--rsm);padding:14px 4px"><div style="font-size:26px;font-weight:800;color:var(--blt)">${est.water||'—'}</div><div style="font-size:11px;color:var(--t2);font-weight:600">VASOS DE AGUA</div></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px">
      <div style="text-align:center;background:var(--bll);border-radius:var(--rsm);padding:10px 4px"><div style="font-size:18px;font-weight:800;color:var(--blt)">${m.prot_g} g</div><div style="font-size:10px;color:var(--t2)">Proteína</div><div style="font-size:10px;color:var(--blt);font-weight:600">${fmtMiles(m.prot_g*4)} kcal</div></div>
      <div style="text-align:center;background:var(--yll);border-radius:var(--rsm);padding:10px 4px"><div style="font-size:18px;font-weight:800;color:var(--t1)">${m.carb_g} g</div><div style="font-size:10px;color:var(--t2)">Carbos</div><div style="font-size:10px;color:var(--t2);font-weight:600">${fmtMiles(m.carb_g*4)} kcal</div></div>
      <div style="text-align:center;background:var(--orl);border-radius:var(--rsm);padding:10px 4px"><div style="font-size:18px;font-weight:800;color:var(--ort)">${m.fat_g} g</div><div style="font-size:10px;color:var(--t2)">Grasas</div><div style="font-size:10px;color:var(--ort);font-weight:600">${fmtMiles(m.fat_g*9)} kcal</div></div>
    </div>
    <div style="background:var(--gl);border-left:3px solid var(--g);border-radius:var(--rsm);padding:11px 13px;font-size:12px;color:var(--gt);line-height:1.55"><b>${esc(est.label)}.</b> Estimación automática según tus datos (${esc(tmbFormulaName(c))}). Ajústala según tu progreso real semana a semana.</div>`;
}

// ══════════════════════════════════════════════════════════════════════
// LA COMIDA DE HOY, PEGADA AL DÍA DE ENTRENO (2026-08-01)
// ──────────────────────────────────────────────────────────────────────
// Decisión del PO: «que sea un conjunto con su plan de entrenamiento y sus objetivos»,
// con comida colombiana y CANTIDADES de verdad, y más carbohidrato el día de pierna que
// el de descanso. Hasta hoy el plan decía «Desayuno: 600 kcal, 40 g de proteína» y no
// tenía una sola cantidad de comida.
// El motor vive en avi-core (puro y testeado); aquí solo se pinta.
// Regla que se respeta: si el coach escribió un plan, esos son los números — AVI solo
// los reparte por día y los convierte en comida.
function _mealsDayLabel(kind){
  return kind==='pierna' ? 'Hoy entrenas fuerte' : kind==='entreno' ? 'Hoy entrenas' : 'Hoy descansas';
}
// EL PLAN DE HOY, EN UNA SOLA FUNCIÓN. Lo leen la tarjeta de «Hoy» y la habitación del registro:
// desde que el plan se puede MARCAR (F7) son dos superficies sobre el mismo dato, y dos cálculos
// paralelos del mismo plan acabarían contradiciéndose — la regla que dejó v435.
// Devuelve `{base, kind, plan}`; `base` puede venir sin `plan` (faltan datos del cuerpo) y el
// llamador decide qué decir. Nunca lanza: un fallo aquí no puede tumbar el día de nadie.
function _nutPlanHoy(client){
  if(!client)return null;
  if(typeof premiumLocked==='function'&&premiumLocked(client))return null; // el plan es Premium
  if(typeof nutDayPlan!=='function'||typeof nutBaseFor!=='function')return null;
  try{
    // peso más reciente si lo hay (el del perfil puede estar viejo)
    const base=nutBaseFor(client,(DB.nutrition||{})[client.id],_nutPesoDe(client));
    if(!base)return {base:null,kind:null,plan:null};
    const shape=nutWeekShape(client.routines);
    const hoy=new Date();
    const dias=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
    const rHoy=(client.routines||[]).find(r=>r.day===dias[hoy.getDay()])||null;
    const kind=nutDayKind(rHoy);
    return {base,kind,plan:nutDayPlan(base,kind,shape.trainDays,shape.legDays,hoy.getDay())};
  }catch(e){ warn('AVI: el plan de comida de hoy no se pudo armar (no bloquea el día):',e&&e.message); return null; }
}
function renderMealsToday(client){
  const con=document.getElementById('cn-meals'); if(!con)return;
  con.innerHTML='';
  if(!client)return;
  if(typeof premiumLocked==='function'&&premiumLocked(client))return; // el plan de comida es Premium
  if(typeof nutDayPlan!=='function')return;
  try{
    const ph=_nutPlanHoy(client); if(!ph)return;
    const base=ph.base;
    if(!base){
      const peso=_nutPesoDe(client);
      // Sin datos del cuerpo NO se inventa un plan: se pide el dato que falta.
      const faltan=[];
      if(!(parseFloat(peso)>0))faltan.push('tu peso');
      if(!(parseFloat(client.height)>0))faltan.push('tu estatura');
      if(!(parseInt(client.age)>0))faltan.push('tu edad');
      if(client.sex!=='M'&&client.sex!=='F')faltan.push('tu sexo');
      if(!faltan.length)return;
      con.innerHTML=`<div class="card" style="padding:12px 14px">
        <div style="font-size:13px;font-weight:800;color:var(--t1);margin-bottom:4px">${typeof aviIcon==='function'?aviIcon('utensils',14):'🥗'} Tu plan de comida</div>
        <div style="font-size:12px;color:var(--t2)">Para armarlo necesito ${esc(faltan.join(', ').replace(/, ([^,]*)$/,' y $1'))}. Pídele a tu coach que los complete.</div>
      </div>`;
      return;
    }
    const kind=ph.kind, plan=ph.plan;
    if(!plan)return;
    const t=plan.target;
    // v435: el número de HOY se mueve con el tipo de entreno y el del perfil es el de la semana.
    // Sin esta línea son dos números que se contradicen a la vista (reporte del PO 2026-08-04).
    const nota=(typeof nutDayNote==='function')?nutDayNote(kind,t.kcal,base.kcalObj):'';
    const abierto=_mealsOpen;
    // F7 — CADA COMIDA SE MARCA CON UN TOQUE. Antes esto era una lista para leer y el registro
    // vivía en otra habitación: la persona veía «Huevo 2 huevos + Pan 2 tajadas» y tenía que ir a
    // buscar el huevo y el pan y teclear los gramos que la app acababa de decirle.
    const marcado=i=>(typeof foodLogPlanMealDone==='function')&&foodLogPlanMealDone(client.foodlog,i);
    const filas=plan.meals.map((m,i)=>{
      const comida=m.items.map(it=>`${esc(it.name)} <b style="color:var(--t1)">${esc(it.text)}</b>`).join(' + ');
      const acomp=m.acomp.length?`<div style="font-size:11px;color:var(--t3);margin-top:2px">con ${esc(m.acomp.join(', ').toLowerCase())}</div>`:'';
      const ok=marcado(i);
      return `<div style="padding:9px 0;${i?'border-top:1px solid var(--br)':''}">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <div style="font-size:11px;font-weight:800;color:var(--gt);text-transform:uppercase;letter-spacing:.3px;min-width:0">${esc(m.name)}${ok?' <span style="color:var(--g2)">· comido</span>':''}</div>
          <button type="button" class="btn ${ok?'bg':'bp'} bsm" style="flex-shrink:0;min-height:36px;padding:0 12px"
            aria-pressed="${ok?'true':'false'}"
            onclick="flTogglePlanMeal(${i})">${ok?'Deshacer':'✓ Me lo comí'}</button>
        </div>
        <div style="font-size:12.5px;color:var(--t2);margin-top:3px;line-height:1.5">${comida}</div>${acomp}
      </div>`;
    }).join('');
    con.innerHTML=`<div class="card" style="padding:12px 14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer" onclick="toggleMealsToday()">
        <div style="min-width:0">
          <div style="font-size:13px;font-weight:800;color:var(--t1)">${typeof aviIcon==='function'?aviIcon('utensils',14):'🥗'} Tu comida de hoy</div>
          <div style="font-size:11.5px;color:var(--t2);margin-top:2px">${esc(_mealsDayLabel(kind))} · ${fmtMiles(t.kcal)} kcal</div>
        </div>
        <button class="btn bg bsm" style="flex-shrink:0;min-height:36px" aria-expanded="${abierto?'true':'false'}">${abierto?'Ocultar':'Ver'}</button>
      </div>
      <div style="display:flex;gap:6px;margin-top:9px;flex-wrap:wrap">
        <span class="tag tb">Proteína ${t.prot_g} g</span>
        <span class="tag" style="background:var(--yll);color:var(--ort)">Carbohidrato ${t.carb_g} g</span>
        <span class="tag to">Grasa ${t.fat_g} g</span>
      </div>
      ${nota?`<div style="font-size:11.5px;color:var(--t2);background:var(--bg);border-radius:var(--rsm);padding:8px 10px;margin-top:9px;line-height:1.5">${esc(nota)}</div>`:''}
      ${abierto?`<div style="margin-top:8px">${filas}</div>
      <div style="font-size:11px;color:var(--t3);margin-top:8px;line-height:1.5">Son cantidades ya listas para comer. Puedes cambiar un alimento por otro parecido — lo que importa es acercarte a esos números.</div>
      <button class="btn bg bsm" style="width:100%;margin-top:9px;min-height:38px" onclick="openShopList()">🛒 Ver mi lista del mercado</button>`:''}
    </div>`;
  }catch(e){ warn('AVI: pintar la comida de hoy falló (no bloquea el día):',e&&e.message); con.innerHTML=''; }
}
let _mealsOpen=false;
function toggleMealsToday(){ _mealsOpen=!_mealsOpen; const c=DB.clients.find(x=>x.id===CUR.clientId); if(c)renderMealsToday(c); }

function renderNutritionClient(clientId){
  const con=document.getElementById('cn-nut-body');if(!con)return;
  if(premiumLocked(DB.clients.find(x=>x.id===clientId))){con.innerHTML=premiumLockHTML('Plan nutricional','Calorías, macros y un plan de alimentación armado para ti.');return;}
  // El bot\u00f3n "Editar" solo aparece para el coach en su propio entrenamiento (COACH_SELF):
  // as\u00ed el due\u00f1o ajusta su plan, pero los asesorados lo siguen viendo como lo dej\u00f3 el coach.
  const editBtn=document.getElementById('cn-nut-edit'); if(editBtn)editBtn.style.display=COACH_SELF?'':'none';
  const nut=(DB.nutrition||{})[clientId];
  if(!_hasCoachNutPlan(nut)){
    // Sin plan escrito por un coach \u2192 calculadora autom\u00e1tica (Premium self-serve).
    // El coach (COACH_SELF) ve adem\u00e1s el recordatorio de armar un plan a medida.
    const c=DB.clients.find(x=>x.id===clientId);
    con.innerHTML=`<button class="btn bp bsm" style="width:100%;margin-bottom:12px" onclick="openNutritionRoom('${clientId}')">${typeof aviIcon==='function'?aviIcon('utensils',15):'\ud83c\udf7d\ufe0f'} Ver mi plan en grande</button>`+nutCalcHTML(c)+(COACH_SELF
      ? '<div style="text-align:center;margin-top:12px;color:var(--t3);font-size:12px">O toca \u270f\ufe0f Editar para escribir un plan a medida.</div>'
      : '');
    return;
  }
  let html='';
  // ── v435: LA MISMA VERDAD QUE «HOY» ──────────────────────────────────────────
  // El PO reportó «hay dos planes y son diferentes». Lo eran: aquí se pintaba el titular escrito
  // por el coach (fijo) y en «Hoy» el objetivo DEL DÍA (que se mueve con el entreno) — a Karen le
  // salían 2.227 el domingo contra 2.400 aquí. Ahora esta pantalla lee del MISMO motor y muestra
  // la semana entera, para que el número de «Hoy» tenga dónde encajar.
  const _c=DB.clients.find(x=>x.id===clientId);
  let _sem=null, _semanaHtml='', _base=null;
  try{
    if(_c && typeof nutBaseFor==='function' && typeof nutWeekTargets==='function'){
      _base=nutBaseFor(_c,nut,_nutPesoDe(_c));
      if(_base)_sem=nutWeekTargets(_base,_c.routines);
    }
  }catch(e){ warn('AVI: la semana de nutrición no se pudo armar (no bloquea el perfil):',e&&e.message); }
  // 🔴 LOS MACROS SE LEEN DEL MISMO SITIO QUE EL TITULAR. Hasta v485 daba igual (el titular ERA la
  // suma de `nut.*`), pero el piso de menores los separa: la pantalla mostraba 1.910 kcal encima de
  // tarjetas que sumaban 1.695, y el plato servía un tercer juego. Es la familia v435/v444 otra vez
  // — el comentario de estas mismas líneas dice estar protegiendo justo eso. Hallazgo de Lucas QA.
  const _mac=(_base&&_base.macros)?_base.macros:{prot_g:+nut.prot||0,carb_g:+nut.carbs||0,fat_g:+nut.fat||0};
  if(_sem){
    const hoyIdx=new Date().getDay();
    const filas=_sem.days.map(d=>{
      const esHoy=d.dayIndex===hoyIdx;
      const et=d.kind==='pierna'?'Pierna':d.kind==='entreno'?'Entreno':'Descanso';
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 0;${d.dayIndex?'border-top:1px solid var(--br)':''}${esHoy?';font-weight:800':''}">
        <div style="font-size:12.5px;color:var(--t1);min-width:0">${esc(d.day)}${esHoy?' <span style="color:var(--gt);font-size:11px">· hoy</span>':''}</div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
          <span style="font-size:11px;color:var(--t3)">${esc(et)}</span>
          <span style="font-size:12.5px;color:var(--t1);min-width:62px;text-align:right">${fmtMiles(d.target.kcal)} kcal</span>
        </div>
      </div>`;}).join('');
    _semanaHtml=`<div class="card" style="padding:12px 14px;margin-bottom:16px">
      <div style="font-size:13px;font-weight:800;color:var(--t1);margin-bottom:2px">${typeof aviIcon==='function'?aviIcon('utensils',14):'🥗'} Tu semana de comida</div>
      <div style="font-size:11.5px;color:var(--t2);margin-bottom:8px">Promedio <b>${fmtMiles(_sem.promedioKcal)} kcal al día</b>. Los días que entrenas comes un poco más y los de descanso un poco menos — en la semana comes lo mismo.</div>
      ${filas}
    </div>`;
  }
  // Macros grid
  if(nut.kcal||nut.prot||nut.carbs||nut.fat){
    html+=`<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:16px">`;
    // v435: el número que se muestra es el que suman SUS PROPIOS macros — que es lo que el plato
    // entrega. El titular escrito puede no cuadrar (medido: 6 de 10 planes; Nayla por 240 kcal).
    // El titular tiene que cuadrar con las tarjetas de macros que van justo debajo (P×4+C×4+G×9);
    // el PROMEDIO de la semana puede diferir en 1-2 kcal por el redondeo del reparto diario y lo
    // dice la tarjeta de la semana. Dos números distintos a la vista es justo el bug que se arregla.
    const _kcalReal=_sem?_sem.baseKcal:(parseInt(nut.kcal)||0);
    if(_kcalReal)html+=`<div class="nutri-card" onclick="openNutriInfo('kcal')" style="--nc:var(--gt);text-align:center;background:var(--gl);border-radius:var(--r);padding:12px 4px"><span class="nutri-i">\u24d8</span><div style="font-size:22px;font-weight:800;color:var(--gt)">${esc(fmtMiles(_kcalReal))}</div><div style="font-size:11px;color:var(--t2);font-weight:600">CALOR\u00cdAS / D\u00cdA</div></div>`;
    if(nut.water)html+=`<div class="nutri-card" onclick="openNutriInfo('water')" style="--nc:var(--blt);text-align:center;background:var(--bll);border-radius:var(--r);padding:12px 4px"><span class="nutri-i">\u24d8</span><div style="font-size:22px;font-weight:800;color:var(--blt)">${esc(String(nut.water))}</div><div style="font-size:11px;color:var(--t2);font-weight:600">VASOS DE AGUA</div></div>`;
    html+=`</div>`;
    if(_mac.prot_g||_mac.carb_g||_mac.fat_g){
      html+=`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">`;
      if(_mac.prot_g)html+=`<div class="nutri-card" onclick="openNutriInfo('prot')" style="--nc:var(--blt);text-align:center;background:var(--bll);border-radius:var(--r);padding:11px 4px 10px"><span class="nutri-i">\u24d8</span><div style="font-size:18px;font-weight:800;color:var(--blt)">${esc(String(_mac.prot_g))} g</div><div style="font-size:10px;color:var(--t2)">Prote\u00edna</div><div style="font-size:10px;color:var(--blt);font-weight:600">${fmtMiles(_mac.prot_g*4)} kcal</div></div>`;
      if(_mac.carb_g)html+=`<div class="nutri-card" onclick="openNutriInfo('carbs')" style="--nc:var(--ylt);text-align:center;background:var(--yll);border-radius:var(--r);padding:11px 4px 10px"><span class="nutri-i">\u24d8</span><div style="font-size:18px;font-weight:800;color:var(--ylt)">${esc(String(_mac.carb_g))} g</div><div style="font-size:10px;color:var(--t2)">Carbos</div><div style="font-size:10px;color:var(--ylt);font-weight:600">${fmtMiles(_mac.carb_g*4)} kcal</div></div>`;
      if(_mac.fat_g)html+=`<div class="nutri-card" onclick="openNutriInfo('fat')" style="--nc:var(--ort);text-align:center;background:var(--orl);border-radius:var(--r);padding:11px 4px 10px"><span class="nutri-i">\u24d8</span><div style="font-size:18px;font-weight:800;color:var(--ort)">${esc(String(_mac.fat_g))} g</div><div style="font-size:10px;color:var(--t2)">Grasas</div><div style="font-size:10px;color:var(--ort);font-weight:600">${fmtMiles(_mac.fat_g*9)} kcal</div></div>`;
      html+=`</div>`;
    }
  }
  html+=_semanaHtml;   // la semana va DESPUES del numero grande, no antes
  // ── PERFIL = RESUMEN. El DETALLE vive en la habitación «Ver mi plan completo» ──
  // Antes esta tarjeta repetía casi entera la habitación: el «por qué», los ejemplos, el plan
  // escrito y el «evitar» salían en las DOS superficies, y el Perfil quedaba larguísimo con dos
  // bloques seguidos diciendo casi lo mismo (reporte del PO, 2026-08-05: «se siente muy larga…
  // quiero que se vea organizado, no en ese desorden»). Ahora hay UNA jerarquía:
  //   Perfil     → los NÚMEROS (kcal, agua, macros) + su semana + la puerta al detalle
  //   Habitación → el «por qué», los ejemplos, el plan escrito y qué evitar
  // Nada se pierde: todo lo que se quitó de aquí YA lo pintaba la habitación.
  const _pistas=[nut.examples?'ejemplos de comidas':null,nut.plan?'el plan de tu coach':null,nut.avoid?'qu\u00e9 evitar':null].filter(Boolean);
  con.innerHTML=html+`<button class="btn bp bsm" style="width:100%;margin-top:4px" onclick="openNutritionRoom('${clientId}')">${typeof aviIcon==='function'?aviIcon('utensils',15):'\ud83c\udf7d\ufe0f'} Ver mi plan completo</button>`
    +(_pistas.length?`<div style="font-size:11.5px;color:var(--t3);text-align:center;margin-top:7px;line-height:1.5">Adentro: ${esc(_pistas.join(' \u00b7 '))}</div>`:'');
}

// ── HABITACIÓN DE NUTRICIÓN: versión inmersiva del plan (se entra desde la tarjeta
// "Mi plan nutricional"). Une las dos fuentes: plan escrito por el coach (DB.nutrition)
// o estimación automática self-serve (nutritionEstimate). Reúne kcal, agua, macros con
// reparto visual, el "por qué", comidas/ejemplos y el selector de actividad (self-serve).
// 🔻 v507 — LA PUERTA DEL REGISTRO, EN LA HABITACIÓN DONDE VIVE LA COMIDA.
// Al sacar el plato de la tira de «Hoy» hacía falta darle un sitio propio: dejarlo SOLO dentro
// del detalle de hábitos no sería bajarlo de sitio, sería esconderlo. Aquí queda en su contexto
// —debajo de las calorías y los macros del día— y la persona que sí lo usa lo encuentra donde
// piensa en comida, no compitiendo con el entreno del día.
function _foodLogDoorHtml(c){
  if(!c)return '';
  if(typeof premiumLocked==='function'&&premiumLocked(c))return '';   // el registro es Premium
  if(typeof openFoodLogRoom!=='function')return '';
  return `<button type="button" class="btn bg bsm" style="width:100%;margin:11px 0 3px;min-height:38px"
    onclick="openFoodLogRoom()">${typeof aviIcon==='function'?aviIcon('utensils',15):'🍽️'} Anotar lo que comí hoy</button>`;
}
function openNutritionRoom(clientId){
  const room=document.getElementById('nutrition-room'),body=document.getElementById('nutroom-body');
  if(!room||!body)return;
  const c=(DB.clients||[]).find(x=>x.id===clientId);
  if(!c)return;
  const nut=(DB.nutrition||{})[clientId];
  const hasPlan=_hasCoachNutPlan(nut);
  let d;
  if(hasPlan){
    // 🔴 EL MISMO NÚMERO QUE LAS OTRAS DOS PANTALLAS. Esta habitación se quedó pintando el
    // titular ESCRITO por el coach (`nut.kcal`) mientras «Hoy» y «Perfil» ya pintan el derivado
    // de sus propios macros desde v435. Medido con un plan real: la habitación decía **2.900**
    // y el Perfil **2.805** — 95 kcal/día de diferencia para el MISMO plan, a un toque de
    // distancia. Es exactamente el defecto que v435 arregló… en las otras dos superficies.
    // El titular se DERIVA de sus componentes, nunca se guarda aparte.
    const _base=(typeof nutBaseFor==='function')?nutBaseFor(c,nut,_nutPesoDe(c)):null;
    const _kcal=(_base&&_base.kcalObj)?_base.kcalObj:nut.kcal;
    // 🔴 Y los MACROS del mismo sitio que el titular, o vuelve el defecto que estas líneas dicen
    // arreglar: con el piso de menores puesto, el titular subía y las tarjetas se quedaban en los
    // gramos crudos del coach — 503 kcal de contradicción en la MISMA tarjeta (Lucas QA + el
    // verificador, los dos lo reprodujeron). Las 5 superficies restantes ya leían de `base.macros`.
    const _m=(_base&&_base.macros)?_base.macros:{prot_g:+nut.prot||0,carb_g:+nut.carbs||0,fat_g:+nut.fat||0};
    d={kcal:_kcal,water:nut.water,prot:_m.prot_g,carb:_m.carb_g,fat:_m.fat_g,meals:nut.meals,examples:nut.examples,plan:nut.plan,avoid:nut.avoid,isEst:false,why:GOAL_WHY[nutWhyKeyShown(nut,c,_nutPesoDe(c))],minorFloor:_base&&_base.minorFloor,minorCap:_base&&_base.minorCap};
  } else {
    const est=nutritionEstimate(c,_nutPesoDe(c));
    if(!est){
      body.innerHTML=`<div class="sroom-hero exroom-hero"><div class="exroom-hero-ic" style="background:#10b98122;border:1px solid #10b98155;color:#10b981">${typeof aviIcon==='function'?aviIcon('apple',26):'🥗'}</div><div class="sroom-hero-txt"><div class="sroom-title" style="margin-top:0">Nutrición</div></div></div>
        <div class="exroom-note">Completa tu <b>peso, estatura, edad y sexo</b> en tu Perfil y aquí verás tu estimación automática de calorías y macros para tu objetivo 🍎</div><div style="height:30px"></div>`;
      body.scrollTop=0; _roomFront(room); _syncRoomBodyClass(); return;
    }
    const m=est.macros||{prot_g:0,carb_g:0,fat_g:0};
    // El «por qué» y las marcas de la banda viajan también por esta rama. Sin ellas, quien no
    // tiene plan escrito —que es justo por donde entró el caso de los +350 kcal— veía el número
    // corregido sin una línea que le dijera de dónde salió.
    d={kcal:est.kcalObj,water:est.water,prot:m.prot_g,carb:m.carb_g,fat:m.fat_g,isEst:true,label:est.label,why:GOAL_WHY[nutGoalForClient(c.goal,c,_nutPesoDe(c))],minorFloor:est.minorFloor,minorCap:est.minorCap};
  }
  // v730 · con embarazo (mujer + nota) el «por qué» es SIEMPRE el del embarazo, sea cual sea el objetivo: el de
  // «Perder grasa» le diría «estás en déficit» encima de un plan que ya no lo es (Andrés Hyp, T2).
  if(typeof nutEmbarazo==='function'&&nutEmbarazo(c)) d.why=GOAL_WHY.embarazo;
  const pk=d.prot*4, ck=d.carb*4, fk=d.fat*9, tot=pk+ck+fk||1;
  const pp=Math.round(pk/tot*100), cp=Math.round(ck/tot*100), fp=Math.max(0,100-pp-cp);

  // MISMAS tarjetas que el Perfil (`.nutri-card` + tokens del sistema): el asesorado pasa de
  // una pantalla a otra con UN toque, y el mismo dato tiene que verse igual. Antes esta
  // habitacion usaba `.sroom-stat` (aro y brillo) y colores escritos a mano.
  // `col` es SIEMPRE la variante legible del tinte (--gt/--blt/--ylt/--ort) y de ella se deriva
  // el filo con `--nc`. Antes «Comidas» iba con `--t1`: el filo habría salido NEGRO y, peor, la
  // fila de tarjetas pintaba azul/NEGRO/coral debajo de una barra de macros azul/ámbar/coral —
  // una leyenda que no coincidía con su propia gráfica.
  const tile=(bg,col,ic,val,lab,info)=>`<div class="nutri-card"${info?` onclick="openNutriInfo('${info}')"`:''} style="--nc:var(${col});text-align:center;background:var(${bg});border-radius:var(--r);padding:13px 4px 12px">${info?'<span class="nutri-i">ⓘ</span>':''}<div class="nutri-ic">${typeof aviIcon==='function'?aviIcon(ic,17):''}</div><div class="nutri-v" style="color:var(${col})">${esc(String(val))}</div><div style="font-size:11px;color:var(--t2);font-weight:600">${esc(lab)}</div></div>`;
  const _st=[
    tile('--gl','--gt','flame',d.kcal?fmtMiles(d.kcal):'—','CALORÍAS / DÍA','kcal'),
    d.water?tile('--bll','--blt','droplet',d.water,'VASOS DE AGUA','water'):null,
    d.meals?tile('--yll','--ylt','utensils',d.meals,'COMIDAS',null):null,
  ].filter(Boolean);
  const stats=`<div style="display:grid;grid-template-columns:repeat(${_st.length},1fr);gap:10px">${_st.join('')}</div>`;

  // Sin círculo de ícono: la barra de macros de arriba ya es su leyenda.
  const macroTile=(bg,col,g,lab,kc,info)=>`<div class="nutri-card" onclick="openNutriInfo('${info}')" style="--nc:var(${col});text-align:center;background:var(${bg});border-radius:var(--r);padding:11px 4px 10px"><span class="nutri-i">ⓘ</span><div style="font-size:18px;font-weight:800;color:var(${col})">${g} g</div><div style="font-size:10px;color:var(--t2)">${esc(lab)}</div><div style="font-size:10px;color:var(${col});font-weight:600">${fmtMiles(kc)} kcal</div></div>`;
  let macroHTML='';
  if(d.prot||d.carb||d.fat){
    macroHTML=`<div class="sroom-sec">Tus macros</div>
      <div class="nutr-bar">
        <div class="nutr-seg prot" style="width:${pp}%">${pp>=12?pp+'%':''}</div>
        <div class="nutr-seg carb" style="width:${cp}%">${cp>=12?cp+'%':''}</div>
        <div class="nutr-seg fat" style="width:${fp}%">${fp>=12?fp+'%':''}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:16px">
        ${macroTile('--bll','--blt',d.prot,'Proteína',pk,'prot')}
        ${macroTile('--yll','--ylt',d.carb,'Carbos',ck,'carbs')}
        ${macroTile('--orl','--ort',d.fat,'Grasas',fk,'fat')}
      </div>`;
  }

  let actHTML='';
  if(d.isEst){
    const curAf=parseFloat(c.activityFactor)||1.55;
    actHTML=`<div class="sroom-sec">¿Qué tan activo eres?</div><div class="nutr-acts">`+_NUT_ACTS.map(([f,l])=>`<button type="button" onclick="setNutActivity(${f})" class="nutr-act${curAf===f?' on':''}">${l}</button>`).join('')+`</div>`;
  }

  let whyHTML='';
  if(d.why)whyHTML=`<div class="sroom-sec">¿Por qué este plan?</div><div class="exroom-tech" style="border-left:3px solid #10b981"><b>${esc(d.why.title)}.</b> ${esc(d.why.text)}</div>`;
  // Un número que cambia sin explicación se lee como un error de la app (lección de v434). A ella
  // su plan le SUBIÓ sin que tocara nada, así que la pantalla lo dice — en su idioma, sin cifras
  // de antes/después y sin una palabra sobre composición corporal.
  if(d.minorCap)whyHTML+=`<div class="exroom-note" style="margin-top:8px">Todavía estás creciendo, así que tu plan acompaña la energía que tu cuerpo gasta en el día y no sube más. Por eso puede que veas un número un poco más bajo del que esperabas: es a propósito, tu entrenador lo sabe, y el músculo lo pone el entrenamiento.</div>`;
  else if(d.minorFloor)whyHTML+=`<div class="exroom-note" style="margin-top:8px">Todavía estás creciendo, así que tu plan nunca baja de la energía que tu cuerpo gasta en el día. Por eso puede que veas un número un poco más alto del que esperabas: es a propósito, y tu entrenador lo sabe.</div>`;
  if(d.isEst)whyHTML+=`<div class="exroom-note"><b>${esc(d.label||'')}.</b> Estimación automática según tus datos (fórmula ${esc(tmbFormulaName(c))}). Ajústala según tu progreso real semana a semana.</div>`;

  let mealsHTML='';
  if(d.examples){
    const lines=d.examples.split('\n').filter(l=>l.trim());
    mealsHTML=`<div class="sroom-sec">Ejemplos de alimentación</div>`+lines.map(line=>{
      const ci=line.indexOf(':');
      if(ci>0)return `<div class="nutr-meal"><div class="nutr-meal-h">${esc(line.slice(0,ci).trim())}</div><div class="nutr-meal-t">${esc(line.slice(ci+1).trim())}</div></div>`;
      return `<div class="nutr-meal"><div class="nutr-meal-t">${esc(line)}</div></div>`;
    }).join('');
  }
  let planHTML='';
  if(d.plan)planHTML=`<div class="sroom-sec">Plan</div><div class="exroom-tech" style="white-space:pre-line">📋 ${esc(d.plan)}</div>`;
  if(d.avoid)planHTML+=`<div class="nutr-avoid">⚠️ <b>Evitar:</b> ${esc(d.avoid)}</div>`;

  // Sin ejemplos del coach (estimación automática o plan solo con números) la
  // habitación quedaba vacía abajo: la llenamos con guía práctica self-serve.
  let guideHTML='';
  if(!d.examples){
    if(d.kcal&&d.prot){
      const split=nutMealSplit(d.kcal,d.prot,d.meals||4);
      guideHTML+=`<div class="sroom-sec">Cómo repartir tu día</div>`+split.map(s=>
        `<div class="nutr-meal" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div class="nutr-meal-h" style="margin:0">${esc(s.name)}</div>
          <div class="nutr-meal-t" style="white-space:nowrap;color:var(--t2)"><b style="color:var(--t1)">${fmtMiles(s.kcal)}</b> kcal · <b style="color:#3a86c8">${s.prot} g</b> prot</div>
        </div>`).join('')+
        `<div class="exroom-note" style="margin-top:9px">Guía aproximada. La proteína va repartida en partes iguales: tu cuerpo la aprovecha mejor cuando llega a cada comida, no toda de una.</div>`;
    }
    guideHTML+=`<div class="sroom-sec">Ideas para armar tu plato</div>`+NUT_PLATE.map(p=>
      `<div class="nutr-meal"><div class="nutr-meal-h">${p.ic} ${esc(p.h)}</div><div class="nutr-meal-t">${esc(p.t)}</div></div>`).join('');
    guideHTML+=`<div class="sroom-sec">Para que funcione</div><div class="exroom-tech" style="line-height:1.7">`+
      NUT_TIPS.map(t=>esc(t)).join('<br><br>')+`</div>`;
  }

  body.innerHTML=`
    <!-- Héroe de MARCA (verde profundo en los dos temas), no el tinte pálido. Decisión del PO
         2026-08-08 sobre la comparativa A/B. Criterio de Isabella: el tinte se gana cuando NOMBRA
         al sujeto — el oro de Récord nombra un récord, el lila de Músculo nombra un músculo, y el
         verde de nutrición no nombraba nada que el verde de marca no dijera ya con más fuerza:
         era el único de los cuatro que pagaba el ancla sin comprar identidad. -->
    <div class="sroom-hero exroom-hero">
      <div class="exroom-hero-ic" style="background:#10b98122;border:1px solid #10b98166;color:#10b981">${typeof aviIcon==='function'?aviIcon('apple',26):'🥗'}</div>
      <div class="sroom-hero-txt">
        <div class="sroom-title" style="margin-top:0">Mi nutrición</div>
        <div class="exroom-tags"><span>${d.isEst?'Estimación automática':'Plan de tu coach'}</span>${d.label?`<span>${esc(d.label)}</span>`:''}</div>
      </div>
    </div>
    ${stats}
    ${_foodLogDoorHtml(c)}
    ${macroHTML}
    ${actHTML}
    ${whyHTML}
    ${mealsHTML}
    ${planHTML}
    ${_shopListHtml(c)}
    ${guideHTML}
    <div style="height:30px"></div>`;
  body.scrollTop=0; _roomFront(room); _syncRoomBodyClass();
}
// ── LA LISTA DEL MERCADO (patrón 4 del estudio) ──────────────────────────────
// Fitia la COBRA y AVI ya tenía todo para generarla: los 7 días con sus alimentos y sus gramos.
// La cuenta vive en `avi-core` (`nutShoppingList`, pura y testeada); aquí solo se pinta.
function _shopListHtml(c){
  if(typeof nutShoppingList!=='function'||!c)return '';
  if(typeof premiumLocked==='function'&&premiumLocked(c))return '';
  let lista=null;
  try{
    const base=nutBaseFor(c,(DB.nutrition||{})[c.id],_nutPesoDe(c));
    lista=base?nutShoppingList(base,c.routines):null;
  }catch(e){ warn('AVI: la lista del mercado no se pudo armar (no bloquea el plan):',e&&e.message); return ''; }
  if(!lista||!lista.grupos.length)return '';
  const grupos=lista.grupos.map(g=>`
    <div style="margin-top:10px">
      <div style="font-size:11px;font-weight:800;color:var(--gt);text-transform:uppercase;letter-spacing:.3px;margin-bottom:5px">${esc(g.name)}</div>
      ${g.items.map(i=>`<div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--br)">
        <div style="font-size:13px;color:var(--t1);min-width:0">${esc(i.name)}</div>
        <div style="flex-shrink:0;text-align:right">
          <div style="font-size:13px;font-weight:800;color:var(--t1);white-space:nowrap">${esc(i.text)}</div>
          ${i.sub?`<div style="font-size:10.5px;color:var(--t2);white-space:nowrap">${esc(i.sub)}</div>`:''}
        </div>
      </div>`).join('')}
    </div>`).join('');
  return `<div class="sroom-sec">🛒 Tu lista del mercado</div>
    <div class="exroom-note" style="margin-bottom:2px">Todo lo que pide tu plan de los próximos <b>${lista.dias} días</b>, sumado. Son <b>${lista.items} cosas</b>.</div>
    ${grupos}
    <div class="exroom-note" style="margin-top:10px">${esc(lista.nota||'')}</div>
    <button class="btn bp bsm" style="width:100%;margin-top:12px" onclick="shopListShare()">Compartir mi lista</button>`;
}
// Desde «Tu comida de hoy»: abre la habitación del plan y LLEVA hasta la lista. Sin el scroll,
// el botón deja a la persona arriba del todo y con la lista cinco pantallas más abajo — que se
// lee como que el botón no hizo nada.
function openShopList(){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c)return;
  openNutritionRoom(c.id);
  setTimeout(()=>{
    const body=document.getElementById('nutroom-body'); if(!body)return;
    const sec=[...body.querySelectorAll('.sroom-sec')].find(e=>/lista del mercado/i.test(e.textContent||''));
    if(sec&&sec.scrollIntoView)sec.scrollIntoView({behavior:'smooth',block:'start'});
  },220);
}
// Compartir: `navigator.share` en el móvil, WhatsApp si no. Misma vía sancionada que `shareApp`.
function shopListShare(){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c)return;
  let txt='';
  try{
    const base=nutBaseFor(c,(DB.nutrition||{})[c.id],_nutPesoDe(c));
    const lista=base?nutShoppingList(base,c.routines):null;
    txt=lista?nutShoppingText(lista,(c.name||'').split(' ')[0]):'';
  }catch(e){ warn('AVI: no se pudo armar el texto de la lista:',e&&e.message); }
  if(!txt){ if(typeof toast==='function')toast('Todavía no hay lista que compartir'); return; }
  if(navigator.share){ navigator.share({title:'Mi lista del mercado',text:txt}).catch(()=>{}); return; }
  window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank');
}
function closeNutritionRoom(){
  const room=document.getElementById('nutrition-room');
  if(room)room.classList.remove('on');
  _syncRoomBodyClass();
}

// v706 · LAS CIFRAS DEL PLAN QUE VE LA PERSONA, en un solo sitio. Las usan el WhatsApp del asesorado,
// el del coach, la imagen del plan y la ficha del coach: 🔴 el titular se DERIVA de los macros y lleva
// el piso de menores (`nutBaseFor`) — tres cifras distintas para un mismo plan fue el defecto de v435.
function _nutPlanCifras(c,nut){
  const b=(typeof nutBaseFor==='function'&&c)?nutBaseFor(c,nut,_nutPesoDe(c)):null;
  const m=(b&&b.macros)?b.macros:{prot_g:+nut.prot||0,carb_g:+nut.carbs||0,fat_g:+nut.fat||0};
  return {kcal:(b&&b.kcalObj)?b.kcalObj:(+nut.kcal||0), prot:+m.prot_g||0, carb:+m.carb_g||0, fat:+m.fat_g||0};
}
// El cuerpo del mensaje del plan ESCRITO por el coach. `voz`: 'yo' lo manda la persona («MI PLAN»),
// 'tu' se lo manda su coach («TU PLAN», con saludo). Una sola redacción para los dos botones.
function _nutPlanTexto(c,nut,voz){
  const nombre=c&&c.name?String(c.name).split(' ')[0]:'';
  let msg=voz==='tu'
    ? `${nombre?'Hola '+nombre+' 👋 ':''}Este es tu plan de alimentación:\n\n🥗 *TU PLAN DE ALIMENTACIÓN · AVI*\n\n`
    : `🥗 *MI PLAN NUTRICIONAL - AVI*\n${nombre?'👤 '+nombre+'\n':''}\n`;
  // 🔴 El mensaje que se manda por WhatsApp es UNA SUPERFICIE MÁS: mandaba `nut.kcal` crudo
  // mientras las otras seis pintan el derivado, así que del mismo plan salían TRES cifras
  // distintas — y esta se queda en el teléfono de la persona, sin fecha y sin poder corregirla.
  // Familia v435/v444: al cerrar un bug de consistencia hay que listar TODAS las superficies.
  const k=_nutPlanCifras(c,nut);
  if(k.kcal)msg+=`🔥 *Calorías diarias:* ${fmtMiles(k.kcal)} kcal\n`;
  if(nut.water)msg+=`💧 *Agua:* ${nut.water} vasos/día\n`;
  if(nut.meals)msg+=`🍽️ *Comidas:* ${nut.meals} al día\n`;
  if(k.prot||k.carb||k.fat){
    msg+=`\n📊 *Macros:*\n`;
    if(k.prot)msg+=`  • Proteína: ${k.prot} g (${fmtMiles(k.prot*4)} kcal)\n`;
    if(k.carb)msg+=`  • Carbohidratos: ${k.carb} g (${fmtMiles(k.carb*4)} kcal)\n`;
    if(k.fat)msg+=`  • Grasas saludables: ${k.fat} g (${fmtMiles(k.fat*9)} kcal)\n`;
  }
  if(nut.examples){
    msg+=`\n💡 *Ejemplos de comidas:*\n`;
    nut.examples.split('\n').filter(l=>l.trim()).forEach(l=>msg+=`  ${l.trim()}\n`);
  }
  if(nut.plan){msg+=`\n📋 *Notas de tu coach:*\n${nut.plan}\n`;}
  if(nut.avoid){msg+=`\n⚠️ *Evitar:* ${nut.avoid}\n`;}
  return msg;
}
function shareNutWhatsapp(){
  const nut=(DB.nutrition||{})[CUR.clientId];
  const cl=DB.clients.find(x=>x.id===CUR.clientId);
  const nombre=cl?cl.name.split(' ')[0]:'';
  let msg;
  if(_hasCoachNutPlan(nut)){
    msg=_nutPlanTexto(cl,nut,'yo');
  } else {
    msg=`🥗 *MI PLAN NUTRICIONAL - AVI*\n`;
    if(nombre)msg+=`👤 ${nombre}\n`;
    msg+=`\n`;
    // Self-serve (Premium sin plan del coach): comparte la ESTIMACIÓN automática. Antes decía
    // "tu coach aún no ha asignado un plan" aunque la app mostraba kcal+macros. Bug #9 auditoría 2026-06-30.
    const est=cl?nutritionEstimate(cl,_nutPesoDe(cl)):null;
    if(!est){toast('Completa tu peso, estatura, edad y sexo en tu Perfil para ver tu estimación');return;}
    const m=est.macros||{};
    msg+=`🔥 *Calorías diarias:* ${fmtMiles(est.kcalObj)} kcal _(estimación automática)_\n`;
    if(est.water)msg+=`💧 *Agua:* ${est.water} vasos/día\n`;
    if(m.prot_g||m.carb_g||m.fat_g){
      msg+=`\n📊 *Macros:*\n`;
      if(m.prot_g)msg+=`  • Proteína: ${m.prot_g} g (${fmtMiles(m.prot_g*4)} kcal)\n`;
      if(m.carb_g)msg+=`  • Carbohidratos: ${m.carb_g} g (${fmtMiles(m.carb_g*4)} kcal)\n`;
      if(m.fat_g)msg+=`  • Grasas saludables: ${m.fat_g} g (${fmtMiles(m.fat_g*9)} kcal)\n`;
    }
    if(est.label)msg+=`\n🎯 ${est.label}\n`;
  }
  msg+=`\n_Plan generado por AVI 💪_`;
  window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank');
}

// ══════════ v706 · EL COACH COMPARTE EL PLAN DE ALIMENTACIÓN DESDE LA FICHA ══════════
// Pedido del PO (10-oct-2026): «en el panel de coach quiero poder compartir el plan de alimentación
// con mis asesorados». Eligió tres caminos: WhatsApp a ESA persona, una imagen del plan con la marca y
// un aviso dentro de la app. Los tres dicen las cifras que la persona ve en su app (`_nutPlanCifras`).
// 1) WhatsApp directo a su número. Sin un celular válido (`waPhone`), WhatsApp abre para elegir el chat.
function nutShareToClient(cid){
  const c=(DB.clients||[]).find(x=>x.id===cid); const nut=(DB.nutrition||{})[cid];
  if(!c||!_hasCoachNutPlan(nut)){ toast('Primero arma su plan de alimentación'); return; }
  const msg=_nutPlanTexto(c,nut,'tu')+`\n_Tu coach en AVI 💪_`;
  const tel=(typeof waPhone==='function')?waPhone(c.phone):'';
  if(!tel) toast('No tiene un celular guardado: elige su chat en WhatsApp');
  window.open('https://wa.me/'+(tel||'')+'?text='+encodeURIComponent(msg),'_blank');
}
// 2) Aviso dentro de la app: va por la MISMA ruta del chat (`sendCoachChatMsg`: espera a la nube, la
//    cola sin conexión, el ⏳ y el push después de guardar) con una marca que le pone a la persona el
//    botón «Ver mi plan» debajo del mensaje. El chat se abre para que el coach vea lo que salió.
//    🔒 Si su plan no le deja ver la comida (AVI FREE o vencido), no se ofrece: la llevaría a un candado.
//    🔒 Y si su plan no incluye chat (sin coach), el mensaje se guardaría y no le llegaría (v584).
function _nutAvisoNo(c){
  if(!c) return 'No se encontró a esta persona.';
  if(typeof premiumLocked==='function'&&premiumLocked(c)) return 'Su plan de hoy no le muestra la comida en la app, así que no hay aviso dentro de la app: mándaselo por WhatsApp.';
  const blk=(typeof chatDeliveryBlock==='function')?chatDeliveryBlock(c):null;
  if(blk) return `Su plan «${blk.label}» no incluye chat, así que el aviso no le llegaría: mándaselo por WhatsApp.`;
  return '';
}
function nutNotifyInApp(cid){
  const c=(DB.clients||[]).find(x=>x.id===cid); const nut=(DB.nutrition||{})[cid];
  if(!c||!_hasCoachNutPlan(nut)){ toast('Primero arma su plan de alimentación'); return; }
  const no=_nutAvisoNo(c); if(no){ toast(no); return; }
  if(typeof openCoachChat!=='function'||typeof sendCoachChatMsg!=='function'){ toast('No se pudo abrir el chat'); return; }
  openCoachChat(cid);
  const ta=document.getElementById('cchat-in'); if(!ta) return;
  ta.value='Te dejé tu plan de alimentación al día 🍽️ Lo ves en tu Perfil, en «Mi plan de alimentación».';
  _cchatAct='nutplan';
  sendCoachChatMsg();
}
// El botón que ve la PERSONA debajo de ese mensaje (lo pinta `_paintMsgThread`). Sin innerHTML.
// El COACH, en su hilo, ve una nota de lo que le aparece a la persona: el mensaje dice «tócalo
// aquí abajo» y sin la nota él vería un «aquí abajo» vacío.
function chatNutActNode(paraCoach){
  if(paraCoach){
    const n=document.createElement('div'); n.className='mact-n';
    n.textContent='Le aparece el botón «Ver mi plan de alimentación»';
    return n;
  }
  // 🔒 Si hoy su plan no le muestra la comida (AVI FREE o vencido), el aviso viejo del archivo del chat
  // no puede abrir el plan: lo de la comida es Premium (`renderNutritionClient`) y la comprobación va en
  // la ACCIÓN además de en lo que se pinta (v566). Lo que se dijo en el mensaje sigue siendo suyo.
  const _bloqueada=()=>{ const cc=(DB.clients||[]).find(x=>x.id===CUR.clientId); return (typeof premiumLocked==='function')&&premiumLocked(cc); };
  if(_bloqueada()){
    const n=document.createElement('div'); n.className='mact-n mact-l';
    n.textContent='Con tu plan de hoy, la comida no aparece en la app';
    return n;
  }
  const b=document.createElement('button'); b.type='button'; b.className='btn bp bsm mact';
  b.textContent='Ver mi plan de alimentación';
  b.onclick=()=>{ if(_bloqueada())return; if(typeof openNutritionRoom==='function') openNutritionRoom(CUR.clientId); };
  return b;
}
// 3) La imagen del plan con la marca (1080×1350, lo que WhatsApp e Instagram muestran entero). Mismo
//    lienzo, tipografía y colores que la tarjeta de progreso (modelo C); sale por `shareCanvasImage`.
//    Solo cifras y las notas del coach: ni objetivo ni peso (lenguaje de composición corporal: v448).
function _nutWrap(x,txt,maxW,maxLines){
  const out=[]; const parrafos=String(txt||'').split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const lleno=()=>out.length>=maxLines;
  for(const p of parrafos){
    let linea='';
    for(let w of p.split(/\s+/)){
      // Una palabra que no cabe sola (un enlace pegado en las notas) se parte por letras: si no, se
      // salía por el borde derecho de la imagen (QA de v706).
      while(w&&x.measureText(w).width>maxW){
        let k=w.length-1; while(k>1&&x.measureText(w.slice(0,k)).width>maxW)k--;
        if(linea){ out.push(linea); linea=''; if(lleno())break; }
        out.push(w.slice(0,k)); w=w.slice(k); if(lleno())break;
      }
      if(lleno())break;
      if(!w)continue;
      const prueba=linea?linea+' '+w:w;
      if(x.measureText(prueba).width>maxW&&linea){ out.push(linea); linea=w; } else linea=prueba;
      if(lleno()) break;
    }
    if(lleno()) break;
    if(linea) out.push(linea);
  }
  if(out.length>maxLines) out.length=maxLines;
  // ¿Quedó texto fuera? Se compara sin espacios: partir una palabra añade cortes que no estaban.
  const total=parrafos.join('').replace(/\s+/g,'').length, puesto=out.join('').replace(/\s+/g,'').length;
  if(puesto<total&&out.length){ let u=out[out.length-1]; while(u.length>3&&x.measureText(u+'…').width>maxW)u=u.slice(0,-1); out[out.length-1]=u.replace(/[\s,.;:]+$/,'')+'…'; }
  return out;
}
function nutPlanCanvas(c,nut){
  const W=1080,H=1350; const cv=document.createElement('canvas'); cv.width=W; cv.height=H;
  const x=cv.getContext('2d');
  const _cf=(typeof canvasFont==='function')?canvasFont:((px,w)=>w+' '+px+'px system-ui,Roboto,sans-serif');
  const bg=x.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#06120D');bg.addColorStop(.6,'#0A2118');bg.addColorStop(1,'#050C08');
  x.fillStyle='#06120D';x.fillRect(0,0,W,H); x.fillStyle=bg;x.fillRect(0,0,W,H);
  const glow=x.createRadialGradient(880,200,60,880,200,640);
  glow.addColorStop(0,'rgba(16,224,160,.18)');glow.addColorStop(1,'rgba(16,224,160,0)');
  x.fillStyle=glow;x.fillRect(0,0,W,900);
  const _rr=(cx,cy,w,h,r)=>{x.beginPath();if(x.roundRect)x.roundRect(cx,cy,w,h,r);else x.rect(cx,cy,w,h);};
  if(typeof dibujarLogoAVI==='function')dibujarLogoAVI(x,90,150,62);   // v778 · el logo, no la palabra
  x.fillStyle='#10E0A0';x.fillRect(90,172,104,6);
  // El bloque de la persona (nombre → notas) se ARMA primero como lista de trazos y se dibuja después
  // con un desplazamiento: lo que sobra hasta TOPE se parte por la mitad (regla de v624 — con un plan
  // corto quedaban ~280 px vacíos abajo). La tarjeta llena casi no se mueve: le sobra una línea.
  const ops=[];
  const T=(s,px,py,font,fill)=>{ ops.push({s,px,py,font,fill}); };
  T('PLAN DE ALIMENTACIÓN',90,250,_cf(30,'800'),'rgba(16,224,160,.7)');   // el rótulo va pegado al nombre
  const nombre=c&&c.name?String(c.name).split(' ')[0]:'';
  let fn=96; x.font=_cf(fn,'900',true);
  while(fn>48&&x.measureText(nombre).width>900){fn-=6;x.font=_cf(fn,'900',true);}
  if(nombre)T(nombre,90,350,x.font,'#FFFFFF');
  const k=_nutPlanCifras(c,nut);
  // EL NÚMERO: las calorías del día, con el acento vivo reservado para él (jerarquía de v602).
  const big=fmtMiles(k.kcal); x.font=_cf(170,'900',true); T(big,90,540,x.font,'#10E0A0');
  const wBig=x.measureText(big).width;
  T('KCAL',120+wBig,470,_cf(40,'800'),'rgba(234,251,244,.85)');
  T('al día',120+wBig,515,_cf(30,'600'),'rgba(234,251,244,.55)');
  // Los tres macros, en gramos.
  const tiles=[['PROTEÍNA',k.prot],['CARBOHIDRATOS',k.carb],['GRASAS',k.fat]];
  const tw=290,tg=15; let tx=90; const cajas=[];
  tiles.forEach(([lbl,g])=>{
    cajas.push(tx);
    T(fmtMiles(g)+' g',tx+26,672,_cf(64,'900',true),'#FFFFFF');
    T(lbl,tx+26,716,_cf(24,'800'),'rgba(234,251,244,.6)');
    tx+=tw+tg;
  });
  // El texto se reparte en el espacio que de verdad queda: ninguna línea base pasa de TOPE (la raya
  // del pie va en 1218). Con notas larguísimas, «Evitar» quedaba pegado a la raya (harness de v706).
  const TOPE=1180; let y=812, ultima=y;
  const _cabe=(desde,paso,reserva)=>Math.max(0,Math.floor((TOPE-reserva-desde)/paso)+1);
  const extra=[nut.meals?nut.meals+' comidas al día':'', nut.water?nut.water+' vasos de agua al día':''].filter(Boolean).join('   ·   ');
  if(extra){ T(extra,90,y,_cf(34,'700'),'rgba(234,251,244,.8)'); ultima=y; y+=70; }
  // Si hay «Evitar», se le guarda su sitio (título y una línea) antes de repartir las notas.
  const _reservaEvitar=nut.avoid?(18+44+42):0;
  if(nut.plan){
    const n=Math.min(nut.avoid?4:6,_cabe(y+48,44,_reservaEvitar));
    if(n>0){
      T('NOTAS DE TU COACH',90,y,_cf(26,'800'),'rgba(16,224,160,.75)'); y+=48;
      x.font=_cf(32,'600');
      _nutWrap(x,nut.plan,900,n).forEach(l=>{ T(l,90,y,x.font,'rgba(234,251,244,.88)'); ultima=y; y+=44; });
      y+=18;
    }
  }
  if(nut.avoid){
    const n=Math.min(2,_cabe(y+44,42,0));
    if(n>0){
      T('EVITAR',90,y,_cf(26,'800'),'rgba(255,155,115,.9)'); ultima=y; y+=44;
      x.font=_cf(30,'600');
      _nutWrap(x,nut.avoid,900,n).forEach(l=>{ T(l,90,y,x.font,'rgba(234,251,244,.8)'); ultima=y; y+=42; });
    }
  }
  const dy=Math.max(0,Math.floor((TOPE-ultima)/2));
  cajas.forEach(cx=>{ x.fillStyle='rgba(255,255,255,.07)';_rr(cx,590+dy,tw,150,22);x.fill(); });
  ops.forEach(o=>{ x.font=o.font; x.fillStyle=o.fill; x.fillText(o.s,o.px,o.py+dy); });
  ultima+=dy;
  x.fillStyle='rgba(16,224,160,.9)';x.fillRect(90,1218,900,4);
  x.fillStyle='rgba(234,251,244,.7)';x.font=_cf(30,'700');
  const coach=(typeof getCoachName==='function'&&getCoachName())||'';
  const site=(typeof shareSiteLabel==='function')?shareSiteLabel(typeof getCoachSite==='function'?getCoachSite():''):'avientrena.com';
  x.fillText('Tu coach: '+(coach&&coach!=='Mi Coach'?coach:'AVI')+'  ·  '+site,90,1278);
  try{ cv._ultimaY=ultima; cv._dy=dy; }catch(e){}   // ganchos del harness: última línea base escrita y desplazamiento
  return cv;
}
function nutShareImage(cid){
  const c=(DB.clients||[]).find(x=>x.id===cid); const nut=(DB.nutrition||{})[cid];
  if(!c||!_hasCoachNutPlan(nut)){ toast('Primero arma su plan de alimentación'); return; }
  const cv=nutPlanCanvas(c,nut);
  try{ window._nutLastCanvas=cv; }catch(e){}
  if(typeof shareCanvasImage==='function')shareCanvasImage(cv,'avi-plan-alimentacion','Plan de alimentación','📥 Imagen guardada — mándasela por WhatsApp');
  else toast('No se pudo crear la imagen');
}


// ══════════════ MEDIDAS CORPORALES ══════════════

// 🔴 `MED_FIELDS` YA NO VIVE AQUÍ: la lista de los 12 perímetros es de avi-core, para
//    que la suite y los harness lean UNA sola fuente. Aquí solo quedó la pantalla.
//    Decisión del PO (2026-09-02): dirección A, 12 perímetros con los miembros por lado.

// Qué toma se está corrigiendo (null = alta nueva).
let MED_EDIT_ID=null;
// Qué fila está pidiendo confirmación de borrado (null = ninguna).
let MED_CONFIRM_ID=null;

// 🔴 EL CANDADO PREMIUM VIVÍA SOLO EN EL RENDER, Y EL BOTÓN «+ Registrar» ES MARCADO
//    ESTÁTICO que vive FUERA de `#cn-med-list`: `renderMedidasClient` reemplaza la lista por
//    el candado y el botón sigue ahí, vivo. Un tier libre o un plan vencido abría
//    «Mi seguimiento personal» (su toggle tampoco preguntaba), tocaba «+ Registrar»,
//    guardaba — y el dato se sincronizaba a la nube — para ver después el candado otra vez.
//    El patrón correcto ya estaba en el mismo archivo (`openFoodLogRoom`, `flTogglePlanMeal`):
//    la comprobación va en la ACCIÓN, no solo en lo que se pinta.
function _medLocked(clientId){
  const c=(DB.clients||[]).find(x=>x.id===(clientId||CUR.clientId));
  return (typeof premiumLocked==='function')&&premiumLocked(c);
}
function openMedModal(editId){
  if(_medLocked())return;
  MED_EDIT_ID=editId||null;
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.value=v;};
  MED_FIELDS.forEach(f=>set('med-'+f.key,''));
  const t=document.getElementById('mdt-21');
  const b=document.getElementById('med-save-btn');
  const first=document.getElementById('med-first');
  const leg=document.getElementById('med-legacy');
  if(leg){leg.style.display='none';leg.innerHTML='';}
  if(MED_EDIT_ID){
    const e=(medLive((DB.medidas||{})[CUR.clientId]||[])||[]).find(x=>x.id===MED_EDIT_ID);
    if(!e){MED_EDIT_ID=null;}
    else{
      MED_FIELDS.forEach(f=>{ if(e[f.key]!=null) set('med-'+f.key,e[f.key]); });
      if(t)t.textContent='✏️ Corregir la medida del '+new Date(e.date).toLocaleDateString('es-ES',{day:'numeric',month:'long'});
      if(b)b.textContent='💾 Guardar la corrección';
      if(first)first.style.display='none';
      // 🔒 Las medidas VIEJAS sin lado no tienen dónde re-teclearse (el campo «Brazo»
      //    a secas ya no existe), así que se ENSEÑAN pero no se editan — y `medUpsert` las
      //    conserva. Callarlas haría creer que se perdieron.
      const vs=(typeof MED_LEGACY!=='undefined'?MED_LEGACY:[]).filter(f=>e[f.key]!=null);
      if(vs.length&&leg){
        leg.innerHTML='De esta toma quedó guardado, de cuando la app no preguntaba el lado: '
          +vs.map(f=>'<b>'+esc(f.label)+' '+esc(String(e[f.key]))+' cm</b>').join(', ')
          +'. No se puede corregir aquí porque no sabemos de qué lado era, pero no se pierde.';
        leg.style.display='block';
      }
    }
  }
  if(!MED_EDIT_ID){
    if(t)t.textContent='📏 Registrar medidas';
    if(b)b.textContent='💾 Guardar';
    // El aviso de las tres reglas sale la PRIMERA vez y nunca más (Coach Pro): repetirlo
    // en cada toma lo vuelve ruido que se aprende a saltar.
    // Con `medLive`, no con el largo crudo: una lapida no es una toma, y quien borro todo
    // lo suyo vuelve a ser alguien que se mide por primera vez.
    const vistas=medLive((DB.medidas||{})[CUR.clientId]||[]).length;
    if(first)first.style.display=vistas?'none':'block';
  }
  om('m-med');
}

function saveMedidas(){
  const clientId=CUR.clientId;if(!clientId)return;
  if(_medLocked(clientId))return;
  if(!DB.medidas)DB.medidas={};
  const vals={};
  MED_FIELDS.forEach(f=>{
    const el=document.getElementById('med-'+f.key);
    if(el&&el.value!=='')vals[f.key]=parseFloat(el.value);
  });
  const lista=medUpsert(DB.medidas[clientId]||[],vals,new Date().toISOString(),MED_EDIT_ID);
  if(!lista){toast('⚠️ Escribe al menos una medida');return;}
  DB.medidas[clientId]=lista;
  sv('ax_med',DB.medidas);
  const era=MED_EDIT_ID;MED_EDIT_ID=null;MED_CONFIRM_ID=null;
  cm('m-med');
  renderMedidasClient(clientId);
  renderMedidasCoach(clientId);
  // 🔴 NADIE VOLVIÓ A MEDIRSE PORQUE A NADIE SE LE DIJO CUÁNDO. La fecha se entrega en
  //    el momento en que se guarda la toma, no solo cuando el aviso salte 7 semanas después.
  const _prox=(typeof medNextDue==='function')?medNextDue(lista):null;
  if(!era&&_prox){
    toast('📏 Guardadas · vuelve a medirte el '+new Date(_prox).toLocaleDateString('es-ES',{day:'numeric',month:'long'}));
  } else toast(era?'✏️ Medida corregida':'📏 Medidas guardadas');
  // Al guardar una toma nueva, el aviso pospuesto deja de tener sentido.
  try{ localStorage.removeItem(_medDueSnoozeKey(clientId)); }catch(e){}
  if(typeof renderMedDueCard==='function')renderMedDueCard(DB.clients.find(x=>x.id===clientId));
}

// ── LA TARJETA DE «VUELVE A MEDIRTE» ────────────────────────────────────────
// 🔴 8 de 24 personas se midieron UNA vez y ninguna volvió. El diagnóstico de Coach Pro
//    no fue la pantalla: fue que **a nadie se le dijo cuándo volver**. Esta tarjeta y la línea
//    «Tu próxima medición» de abajo son las dos mitades de la misma respuesta — una avisa,
//    la otra deja la fecha puesta desde el momento en que se guarda la toma.
// 🔒 Solo a quien YA se midió: sin una toma anterior no hay fecha que recordar, y empujar
//    a medirse a quien nunca lo hizo es otra cosa (adopción) y otro texto.
function _medDueSnoozeKey(cid){ return 'ax_meddue_'+cid; }
function renderMedDueCard(client){
  const con=document.getElementById('cn-med-due'); if(!con)return;
  con.innerHTML='';
  if(!client||typeof medReminder!=='function')return;
  if(typeof premiumLocked==='function'&&premiumLocked(client))return;  // el candado va en la acción Y aquí
  let snooze=null;
  try{ snooze=localStorage.getItem(_medDueSnoozeKey(client.id))||null; }catch(e){}
  const r=medReminder((DB.medidas||{})[client.id]||[], new Date().toISOString(), snooze);
  if(!r)return;
  const fmt=d=>new Date(d).toLocaleDateString('es-ES',{day:'numeric',month:'long'});
  const toca=r.estado==='toca';
  const titulo=toca
    ? '📏 Toca volver a medirte'
    : (r.dias===1?'📏 Mañana toca volver a medirte':'📏 En '+r.dias+' días vuelves a medirte');
  // El POR QUÉ de las 8 semanas es de Andrés y se dice: sin él, esperar dos meses se lee como
  // que la app se olvidó de ti. Y con esa razón delante, la persona entiende que medirse antes
  // no le da más información.
  const sub=toca
    ? 'Pasaron 8 semanas desde tu última medida ('+esc(fmt(r.ultima))+'). Ahora sí hay cambio que ver: menos que eso y lo que se mueve es la cinta, no tu cuerpo.'
    : 'Prepárate para el '+esc(fmt(r.due))+'. Acuérdate: en ayunas, recién levantado y antes de entrenar.';
  con.innerHTML=`<div class="card" style="margin-bottom:12px;border-left:3px solid var(--g2)">
    <div class="cb" style="padding:13px 15px">
      <div style="font-size:13.5px;font-weight:800;color:var(--t1);margin-bottom:4px">${titulo}</div>
      <div style="font-size:12px;color:var(--t2);line-height:1.5;margin-bottom:11px">${sub}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn bp bsm" onclick="openMedModal()">Medirme ahora</button>
        <button class="btn bg bsm" onclick="medDueSnooze()">Más tarde</button>
      </div>
    </div></div>`;
}
// Posponer NO marca nada como visto ni cambia la fecha: solo calla el aviso una semana.
// Vive en localStorage y NO en SB_KEYS — es una preferencia del aparato (patrón `coachmute`).
function medDueSnooze(){
  const cid=CUR.clientId; if(!cid)return;
  try{ localStorage.setItem(_medDueSnoozeKey(cid), new Date(Date.now()+7*86400000).toISOString()); }catch(e){}
  const con=document.getElementById('cn-med-due'); if(con)con.innerHTML='';
  // `_applyTodayCap` y no `_todayOrder`: al esconder esta tarjeta puede caber una de las
  // que el tope había apartado, y el tope no necesita saber si hoy es día de entreno.
  if(typeof _applyTodayCap==='function')_applyTodayCap();
  toast('Listo, te lo recuerdo en unos días');
}

// 🔴 BORRAR NO ES UN `filter`. La fila del usuario se fusiona con la nube por UNIÓN,
//    así que lo que se quita de la lista local VUELVE en la siguiente fusión — basta con
//    que otro teléfono traiga una copia vieja. `medDelete` deja una lápida que gana por
//    fecha de modificación, y por eso el borrado dura.
function delMedida(id){
  const clientId=CUR.clientId;if(!clientId)return;
  if(_medLocked(clientId))return;
  const lista=medDelete((DB.medidas||{})[clientId]||[],id,new Date().toISOString());
  if(!lista){toast('Esa medida ya no está');return;}
  DB.medidas[clientId]=lista;
  MED_CONFIRM_ID=null;
  sv('ax_med',DB.medidas);
  renderMedidasClient(clientId);
  renderMedidasCoach(clientId);
  toast('Medida eliminada');
}
// La confirmación vive EN LA FILA, no en un diálogo del navegador: `confirm()` bloquea
// el hilo y en la PWA el navegador se lo puede comer (gotcha de la casa sobre alertas).
function askDelMedida(id){ MED_CONFIRM_ID=id; renderMedidasClient(CUR.clientId); }
function cancelDelMedida(){ MED_CONFIRM_ID=null; renderMedidasClient(CUR.clientId); }


// ── GRASA CORPORAL ESTIMADA (v607) ──────────────────────────────────────────
// Nace de que el PO leyó su IMC como si fuera su grasa corporal. El motor es
// `bodyFatEstimate` (avi-core, PURO); aquí solo se pinta.
// 🔒 A UN MENOR NO SE LE PINTA NADA — ni el número ni una explicación de por qué no: nombrar
//    la grasa corporal ES el lenguaje que el dictamen de Andrés prohíbe (v448/v449). El motor
//    devuelve `razon:'menor'` y esta función devuelve cadena vacía, en silencio.
// 🔒 SIN CATEGORÍA NI ADJETIVO hasta que el equipo dé su veredicto (pedido del PO el 11-sep):
//    la pantalla enseña el número y su franja, como `medAsimetria` desde v566.
// 🔴 Y cuando NO se puede estimar, se dice QUÉ perímetro falta: medido sobre los 28 perfiles
//    reales, a 5 personas les falta SOLO el cuello — «faltan datos» a secas las deja adivinando.
function _medGrasaHtml(cli, entries){
  if(typeof bodyFatEstimate!=='function') return '';
  const e=bodyFatEstimate(cli, entries);
  if(!e || e.razon==='menor' || e.razon==='sin_edad' || e.razon==='sin_sexo') return '';   // silencio, no explicación
  const box=(inner)=>`<div class="medgrasa">${inner}</div>`;
  if(!e.ok){
    if(e.razon==='sin_talla'){
      return box(`<div class="mg-h">Tu grasa corporal estimada</div>
        <div class="mg-falta">Nos falta tu <b>altura</b> para calcularla. Pídele a tu coach que la anote en tu ficha.</div>`);
    }
    if(e.razon==='faltan_medidas'||e.razon==='sin_tomas'){
      const nombres=(e.falta||[]).map(k=>{
        const f=(typeof MED_FIELDS!=='undefined'?MED_FIELDS:[]).filter(x=>x.key===k)[0];
        return f?f.label.toLowerCase():k;
      });
      if(!nombres.length) return '';
      // Texto de Valery (11-sep): el anterior sonaba a tarea pendiente, y 4 de las 5 personas a
      // las que solo les falta un dato son mujeres — la función nacía sin alcanzar a casi ninguna.
      const plural=nombres.length>1;
      return box(`<div class="mg-h">Tu grasa corporal estimada</div>
        <div class="mg-falta">Ya tienes lo demás registrado. Solo te falta${plural?'n estos datos':' un dato'}: <b>${esc(nombres.map(x=>'el '+x).join(' y '))}</b>. ${plural?'Mídelos':'Mídelo'} cuando quieras, con la misma cinta — no es una tarea, y en cuanto lo anotes aquí aparece tu estimación.</div>`);
    }
    return '';   // implausible: no se le enseña un número que sabemos que está mal
  }
  const dl=e.delta;
  const dia=f=>esc(new Date(f).toLocaleDateString('es-ES',{day:'numeric',month:'long'}));
  // 🔴 SIN COLOR EN NINGÚN SENTIDO (Valery, 11-sep). Verde al bajar y naranja al subir es decirle
  //    «bajar es bueno, subir es un problema» SIN preguntarle su objetivo: para quien está en
  //    recomposición o en volumen, subir un punto mientras gana músculo ES el plan funcionando.
  //    Familia de `nutWhyKeyShown` (v510): un número sin el objetivo al lado dice lo contrario de
  //    lo que pasó.
  // 🔴 Y UN CAMBIO MENOR QUE MEDIA FRANJA NO ES UN CAMBIO: enseñarlo con flecha y cifra es la
  //    falsa precisión que la franja existe para evitar. Lo decide el motor (`dentroDelMargen`).
  let flecha='';
  if(dl==null){
    flecha=`<div class="mg-delta">Cuando te vuelvas a medir <b>los mismos perímetros</b>, aquí aparece cuánto cambió.</div>`;
  } else if(e.dentroDelMargen){
    flecha=`<div class="mg-delta">Dentro del margen de tu cinta — con este método no se puede afirmar que haya cambio real desde el ${dia(e.prev.fecha)}.</div>`;
  } else if(dl===0){
    flecha=`<div class="mg-delta">Igual que la vez pasada.</div>`;
  } else {
    flecha=`<div class="mg-delta">${dl<0?'▼':'▲'} ${Math.abs(dl).toFixed(1).replace('.',',')} puntos desde el ${dia(e.prev.fecha)}.</div>`;
  }
  // 🔴 BANDERA de Laura: un cambio de más del DOBLE de la franja no lo explica el instrumento.
  //    No diagnostica cuál de las dos causas es (dato mal tomado / cambio muy rápido): la misma
  //    acción cubre las dos.
  const bandera=(e.bandera==='cambio_grande')
    ? `<div class="mg-flag">Este cambio es más grande de lo que este método suele medir bien. Antes de seguir, cuéntale a tu coach cómo te has sentido estos días — con la comida, con el sueño, con el ánimo — y si pueden, vuelvan a tomar la medida para confirmarla.</div>` : '';
  // La franja se DICE leyendo la constante del motor, nunca con el número escrito a mano: la
  // primera versión decía «3 puntos» para todo el mundo y a las mujeres la franja es más ancha.
  const pts=String(e.banda||'').replace('.',',');
  // 🔒 LA ETIQUETA, SOLO SI NO HAY DUDA (decisión del PO, 13-sep). La decide el motor comparando
  //    los DOS extremos de la franja: si pisan dos bandas no hay etiqueta, porque decir una u otra
  //    dependería de cómo quedó la cinta. Y cuando no la hay se DICE por qué — quien busca algo
  //    que no está no concluye «no aplica», concluye que la app está rota (v598).
  const catTxt=(typeof bfCategoryText==='function'&&e.categoria)?bfCategoryText(e.categoria):'';
  const cat=catTxt
    ? `<div class="mg-cat">${esc(catTxt)}</div>`
    : (e.categoriaAmbigua
      ? `<div class="mg-cat mg-cat-none">Tu rango cae entre dos categorías, así que no te ponemos etiqueta: con este método, decir una u otra dependería de cómo quedó la cinta ese día.</div>`
      : '');
  return box(`<div class="mg-h">Tu grasa corporal estimada</div>
    <div class="mg-n">${e.pct.toFixed(1).replace('.',',')}%</div>
    <div class="mg-band">entre ${String(e.lo).replace('.',',')}% y ${String(e.hi).replace('.',',')}%</div>
    ${cat}${flecha}${bandera}
    <div class="mg-src">Es una <b>estimación con cinta métrica</b>, no una medición de laboratorio: puede irse unos ${esc(pts)} puntos para cualquier lado.</div>
    <div class="mg-src">${esc(typeof bodyFatSourceText==='function'?bodyFatSourceText(e):'')}</div>`);
}

// ── BANDERA DE CINTURA (Laura, 11-sep-2026) ─────────────────────────────────
// 🔒 Independiente de la grasa estimada: alcanza a quien no tiene el cuello medido, que hoy son
//    5 de las 6 personas medibles. Y a un menor NO le sale (lo corta `waistFlag`).
// 🔒 NO diagnostica y NO nombra ninguna enfermedad: manda a un profesional de la salud, que es la
//    misma regla de v424 — la app dice lo que ve, jamás que lo demás esté bien.
function _medCinturaFlagHtml(cli, entries){
  if(typeof waistFlag!=='function') return '';
  const f=waistFlag(cli, entries);
  if(!f) return '';
  return `<div class="mg-flag">Tu cintura está en un rango que vale la pena revisar con un profesional de la salud, más allá de lo que hagamos aquí contigo entrenando. No es una alarma ni un diagnóstico — es cuidarte con toda la información, no solo con la del gimnasio.</div>`;
}

function renderMedidasClient(clientId){
  const listEl=document.getElementById('cn-med-list');
  const chartWrap=document.getElementById('cn-med-chart-wrap');
  if(!listEl)return;
  if(premiumLocked(DB.clients.find(x=>x.id===clientId))){listEl.innerHTML=premiumLockHTML('Medidas corporales','Registra cintura, cadera y más, y míralas evolucionar.');if(chartWrap)chartWrap.style.display='none';return;}
  const entries=medLive((DB.medidas||{})[clientId]||[]);
  if(!entries.length){
    listEl.innerHTML=`<div class="empty" style="padding:22px 12px"><div class="eico" style="color:var(--t3)">${typeof aviIcon==='function'?aviIcon('ruler',32):'📏'}</div><div class="etxt">Aún no has registrado medidas</div><div class="esub">Anota cintura, cadera y más — así ves cómo tu cuerpo cambia con el tiempo.</div></div>`;
    if(chartWrap)chartWrap.style.display='none';return;
  }
  if(chartWrap){
    const cintPts=entries.filter(e=>e.cintura).slice(0,12).reverse();
    if(cintPts.length>=2){
      chartWrap.style.display='block';
      // v668 · la línea en el color de gráfica de siempre: en naranja se leía como alarma aunque
      // la cintura bajara, y la dirección la dicen la línea y la tabla, no el color.
      drawMedChart(document.getElementById('cn-med-chart'),cintPts,'cintura','var(--chart-g)');
    } else chartWrap.style.display='none';
  }
  const cli=DB.clients.find(x=>x.id===clientId)||{};
  // 🔴 DICTAMEN DE LAURA (fisio): cintura y cadera son las dos medidas más ligadas al
  //    chequeo corporal y a la comparación con un ideal estético. A un MENOR se le guarda
  //    el dato pero NO se le interpreta ni se le destaca el cambio. Hay 3 menores en la base.
  const menor=(typeof consentNeedsGuardian==='function')&&consentNeedsGuardian(cli.age);
  const sinInterpretar=k=>menor&&(k==='cintura'||k==='cadera');
  const latest=entries[0];
  const primera=!medComparable((DB.medidas||{})[clientId]||[]);
  const fmt=d=>new Date(d).toLocaleDateString('es-ES',{day:'numeric',month:'short',year:'numeric'});
  let html='';

  // 🔴 EL DEFECTO QUE VIERON LAS 8 PERSONAS QUE SE MIDIERON. La tabla comparaba
  //    «Actual» contra «Inicio» y con UNA sola toma son el mismo registro: la columna
  //    «Cambio» decía 0.0 cm en todas las filas. Te mides el cuerpo entero y la app te
  //    devuelve una columna de ceros, como si no hubiera pasado nada. Con una toma, esto
  //    es tu PUNTO DE PARTIDA y así se dice.
  if(primera){
    html+=`<div class="medfirst" style="margin-bottom:12px"><b>Este es tu punto de partida</b>
      Guardamos tus medidas del ${esc(fmt(latest.date))}. Cuando vuelvas a medirte vas a ver aquí cuánto cambió cada una.</div>`;
  }
  const first=primera?null:entries[entries.length-1];
  const campos=(typeof MED_LEGACY!=='undefined'?MED_FIELDS.concat(MED_LEGACY):MED_FIELDS);
  html+=`<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px">
    <thead><tr style="border-bottom:2px solid var(--br)">
      <th style="text-align:left;padding:6px 8px;color:var(--t2);font-weight:700">Medida</th>
      <th style="text-align:right;padding:6px 8px;color:var(--t2);font-weight:700">${primera?'Tu medida':'Actual'}</th>
      ${primera?'':`<th style="text-align:right;padding:6px 8px;color:var(--t2);font-weight:700">Inicio</th>
      <th style="text-align:right;padding:6px 8px;color:var(--t2);font-weight:700">Cambio</th>`}
    </tr></thead><tbody>`;
  campos.forEach(f=>{
    const cur=latest[f.key];const ini=first?first[f.key]:null;
    if(!cur&&!ini)return;
    const mudo=sinInterpretar(f.key);
    const delta=(!primera&&!mudo&&cur&&ini)?(cur-ini).toFixed(1):null;
    // v668 · sin color por dirección (regla de Valery, v607): el brazo que crece en volumen no es
    // una alerta. El signo dice hacia dónde fue; el color no juzga.
    const dc=delta===null?'':'var(--t1)';
    html+=`<tr style="border-bottom:1px solid var(--br)">
      <td style="padding:7px 8px;font-weight:600">${esc(f.label)}</td>
      <td style="padding:7px 8px;text-align:right;font-family:'JetBrains Mono',monospace;font-weight:700">${cur?esc(String(cur))+' cm':'—'}</td>
      ${primera?'':`<td style="padding:7px 8px;text-align:right;color:var(--t3)">${ini?esc(String(ini))+' cm':'—'}</td>
      <td style="padding:7px 8px;text-align:right;font-weight:700;color:${dc}">${delta!==null?(parseFloat(delta)>0?'+':'')+delta+' cm':'—'}</td>`}
    </tr>`;
  });
  html+=`</tbody></table></div>`;

  // La grasa estimada va ANTES de la asimetría: responde la pregunta que la gente se hace
  // mirando la tabla («¿y esto qué significa?»), y la asimetría es un detalle de después.
  html+=_medGrasaHtml(cli,(DB.medidas||{})[clientId]||[]);
  html+=_medCinturaFlagHtml(cli,(DB.medidas||{})[clientId]||[]);

  html+=_medAsimetriaHtml(latest,primera);

  // Corregir y eliminar: hasta v565 no existía ninguna vía. Un 56 tecleado como 65
  // quedaba para siempre y envenenaba la columna de cambio de ahí en adelante.
  html+=`<div style="margin-top:14px"><div style="font-size:11px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--t3);margin-bottom:6px">Tus tomas</div>`;
  entries.slice(0,8).forEach(e=>{
    const n=medFilled(e).length;
    const pidiendo=(MED_CONFIRM_ID===e.id);
    html+=`<div class="medrow">
      <span style="min-width:0"><b>${esc(fmt(e.date))}</b> <span style="color:var(--t3)">· ${n} medida${n!==1?'s':''}</span></span>
      <span class="medacts">${pidiendo
        ? `<button onclick="delMedida('${escJs(e.id)}')" style="border-color:var(--rd);color:var(--rd)">Sí, eliminar</button><button onclick="cancelDelMedida()">Cancelar</button>`
        : `<button onclick="openMedModal('${escJs(e.id)}')">Corregir</button><button onclick="askDelMedida('${escJs(e.id)}')">Eliminar</button>`}</span>
    </div>`;
  });
  html+=`</div>`;
  html+=`<div style="font-size:11px;color:var(--t3);margin-top:8px;text-align:right">${entries.length} toma${entries.length!==1?'s':''} · última: ${esc(fmt(latest.date))}</div>`;
  // La fecha de regreso, SIEMPRE visible: es la mitad que faltaba del problema de las 8 que
  // se midieron una vez. Se DERIVA de `medNextDue`, jamás se escribe aparte.
  const _due=(typeof medNextDue==='function')?medNextDue((DB.medidas||{})[clientId]||[]):null;
  if(_due){
    html+=`<div class="medlegacy" style="margin-top:10px;text-align:center">
      Tu próxima medición: <b>${esc(fmt(_due))}</b><br>
      <span style="color:var(--t3)">Son 8 semanas a propósito: en menos tiempo lo que cambia es cómo quedó puesta la cinta, no tu cuerpo.</span>
    </div>`;
  }
  listEl.innerHTML=html;
}

// ── La diferencia izquierda/derecha ─────────────────────────────────────
// 🔴 LOS DOS DICTÁMENES, QUE COINCIDIERON POR SEPARADO:
//  · Andrés: el umbral va en % (un brazo de 30 y un muslo de 60 no comparten cm) y el
//    perímetro predice MAL la fuerza — explica el 13% de su varianza en la población más
//    favorable medida. Por eso aquí jamás se dice «desequilibrio de fuerza»: se dice
//    «diferencia de tamaño», que es lo único que una cinta puede sostener.
//  · Laura: por debajo de ~5% es ruido de medición; por encima de ~10% se pregunta más.
//    Y con UNA sola toma la app no tiene autoridad para tranquilizar: «aún no sabemos», no
//    «no es nada» — el error de una cinta en manos de una persona común es del mismo orden
//    que la asimetría que se busca.
// 🔒 TECHO DE LO QUE PUEDE DECIR: «comentáselo a tu coach». Nunca un nombre de
//    diagnóstico, nunca una prescripción de entrenamiento, nunca lenguaje estético.
const MED_ASIM_RUIDO=5, MED_ASIM_HABLAR=10;
function _medAsimetriaHtml(entry,primera){
  const as=(typeof medAsimetria==='function')?medAsimetria(entry):[];
  if(!as.length)return '';
  const nom={brazo:'Brazos',antebrazo:'Antebrazos',muslo:'Muslos',pantorrilla:'Pantorrillas'};
  let filas='';
  as.forEach(a=>{
    const lado=a.mayorLado==='der'?'derecho':'izquierdo';
    let txt,col;
    if(a.pct<MED_ASIM_RUIDO){ txt='Prácticamente iguales.'; col='var(--t3)'; }
    else if(a.pct<MED_ASIM_HABLAR){
      txt='El '+lado+' mide '+a.dif+' cm más. Es común, sobre todo del lado con el que más haces todo.';
      col='var(--t3)';
    } else {
      txt='El '+lado+' mide '+a.dif+' cm más ('+a.pct+'%). Vale la pena que se lo comentes a tu coach.'
        +(a.par==='antebrazo'?' En el antebrazo es lo más normal: es el que más usas a diario.':'');
      col='var(--ort)';
    }
    filas+=`<div class="medrow"><span style="min-width:0"><b>${esc(nom[a.par]||a.par)}</b>
      <span style="font-family:'JetBrains Mono',monospace;color:var(--t3)"> ${a.izq} / ${a.der} cm</span>
      <div style="font-size:11.5px;color:${col};line-height:1.4;margin-top:2px">${esc(txt)}</div></span></div>`;
  });
  // Con una sola toma NO se tranquiliza a nadie: no se puede distinguir una diferencia
  // real de haber apretado más la cinta. Se dice, en vez de callarlo.
  // 🔒 Se llama `leyenda`, no `nota`: es una frase FIJA nuestra con marcado a propósito
  //    (el <b> de «tamaño» es el dictamen de Andrés), no texto que teclee nadie. El candado
  //    de esc() vigila los nombres de campo de usuario, y `nota` es uno — el nombre mentía
  //    sobre lo que guarda. Si algún día aquí entra texto de una persona, va con esc().
  const leyenda=primera
    ? 'Con una sola toma esto todavía no es concluyente: una cinta puesta un poco más arriba cambia el número tanto como semanas de entreno. Vuelve a medirte para saberlo.'
    : 'Esto compara tu lado izquierdo con el derecho. Es una diferencia de <b>tamaño</b>, que no es lo mismo que una diferencia de fuerza.';
  return `<div style="margin-top:16px"><div style="font-size:11px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--t3);margin-bottom:6px">Tu equilibrio izquierda / derecha</div>
    ${filas}<div style="font-size:11px;color:var(--t3);margin-top:8px;line-height:1.45">${leyenda}</div></div>`;
}

function renderMedidasCoach(clientId){
  const con=document.getElementById('d-med-preview');if(!con)return;
  // Las lápidas no son tomas: el coach ve lo mismo que la persona.
  const entries=medLive((DB.medidas||{})[clientId]||[]);
  if(!entries.length){con.innerHTML='<div style="color:var(--t3);font-size:13px;padding:8px 0">Sin medidas aún</div>';return;}
  const latest=entries[0];
  // El mismo defecto de la columna de ceros, en la ficha del coach: con UNA toma
  // `first` ES `latest` y cada casilla remataba con un «0.0cm» que no significa nada.
  const first=entries.length>1?entries[entries.length-1]:null;
  let html='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">';
  // El coach SÍ ve las medidas viejas sin lado: son las únicas que tiene de 8 personas.
  (typeof MED_LEGACY!=='undefined'?MED_FIELDS.concat(MED_LEGACY):MED_FIELDS).forEach(f=>{
    const cur=latest[f.key];if(!cur)return;
    const ini=first?first[f.key]:null;
    const delta=ini?(cur-ini).toFixed(1):null;
    const dc='var(--t2)';   // v668 · sin color por dirección, igual que lo que ve la persona
    html+=`<div style="background:var(--w);border:1px solid var(--br);border-radius:var(--rsm);padding:10px;text-align:center;box-shadow:var(--sh)">
      <div style="font-size:10px;color:var(--t2);margin-bottom:3px">${f.label}</div>
      <div style="font-size:18px;font-weight:800">${esc(cur)}cm</div>
      ${delta!==null?`<div style="font-size:11px;font-weight:700;color:${dc}">${parseFloat(delta)>0?'+':''}${delta}cm</div>`:''}
    </div>`;
  });
  html+=`</div><div style="font-size:11px;color:var(--t3);margin-top:8px">${entries.length} registro${entries.length!==1?'s':''} \u00b7 \u00faltimo: ${new Date(latest.date).toLocaleDateString('es-ES',{day:'numeric',month:'short'})}</div>`;
  con.innerHTML=html;
}

// ── FOTOS DE PROGRESO, DEL LADO DEL COACH (v586) ────────────────────────────
// Hasta hoy el coach no veía NINGUNA foto de sus asesorados: `renderPhotosClient` vive
// exclusivamente en la pantalla del asesorado (`#cn-profile`) y en `p-detail` no existía
// ningún contenedor. Medido el 7-sep contra producción: **5 asesorados con 10 fotos vivas**
// (más las 2 del propio coach en su cuenta, que él sí ve por «Mi entrenamiento» — de ahí que
// el informe dijera 6: son 5 asesorados + él). Ese material se sube, sobrevive al borrado con
// lápida (v568) y no lo miraba nadie.
//
// 🔒 Que el dato LLEGUE está comprobado antes de escribir la pantalla, que es la lección de
// v540 (una feature puede nacer muerta porque su lector no tiene permiso): `_ensureClientHeavy`
// ya trae `DB.photos[id]` de la fila del asesorado, la RLS de `user_data` deja al coach leer
// las filas de sus asesorados, y medido, **9 de las 10 fotos son base64 dentro de la propia
// fila** (la décima es una URL de Storage PÚBLICA). O sea que no hace falta tocar Storage.
//
// 🔒 SOLO LECTURA: el visor se abre sin el botón de eliminar. Borrar una foto es irreversible
// (el archivo se va de Storage) y es la foto que marca el punto de partida de otra persona.
function renderPhotosCoach(clientId){
  const wrap=document.getElementById('d-photos-wrap');
  const con=document.getElementById('d-photos');
  if(!wrap||!con)return;
  const photos=(typeof photoLive==='function')?photoLive((DB.photos||{})[clientId]||[]):((DB.photos||{})[clientId]||[]);
  // Progressive disclosure, como el resto de la ficha: sin fotos no se pinta un hueco.
  wrap.style.display=photos.length?'block':'none';
  if(!photos.length){con.innerHTML='';return;}
  const dias=t=>Math.round((Date.now()-new Date(t).getTime())/86400000);
  con.innerHTML=`<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
    ${photos.map(p=>`
      <div style="position:relative;border-radius:var(--rsm);overflow:hidden;cursor:pointer" onclick="viewPhoto('${escJs(p.id)}','${escJs(clientId)}',true)">
        ${_photoImgHtml(p,clientId,'width:100%;aspect-ratio:3/4;object-fit:cover;display:block')}
        <div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(0,0,0,.65));padding:6px;font-size:10px;color:white;font-weight:600">${esc(p.label)}</div>
      </div>`).join('')}
  </div>
  <div style="font-size:11px;color:var(--t3);margin-top:8px">${photos.length} foto${photos.length!==1?'s':''} · la más reciente, de hace ${dias(photos[0].date)} días</div>`;
  hydratePrivatePhotos(con);
}

function drawMedChart(container,points,field,color){
  if(!container||!points.length)return;
  // v668 · 6 px más de alto para las fechas: con la línea base en el borde, «jul» y «sept» perdían
  // la parte de abajo de la j y la p. Y los extremos se anclan al borde (patrón v336) para no salirse.
  const W=Math.max(container.offsetWidth||280,200);const H=66;const pad=8;
  const vals=points.map(p=>p[field]);
  const maxV=Math.max(...vals)||1;const minV=Math.min(...vals);const span=maxV-minV||1;
  const pts=points.map((p,i)=>({
    x:pad+i*(W-pad*2)/Math.max(points.length-1,1),
    y:6+(H-22)-((p[field]-minV)/span)*(H-22),p
  }));
  const pathD=pts.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  // Mismo motor que las otras dos graficas: con muchas tomas de medidas las fechas se
  // encaballaban. 8px sans ~ 4.4px por caracter.
  const medFechas=pts.map(p=>new Date(p.p.date).toLocaleDateString('es-ES',{day:'numeric',month:'short'}));
  const medConFecha=new Set(typeof chartLabelIndices==='function'?chartLabelIndices(medFechas,W-pad*2,4.4):medFechas.map((_,i)=>i));
  // Colores en style= (no atributos): el caller pasa tokens var(--chart-*) — gotcha en styles.css
  container.innerHTML=`<svg width="100%" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <path d="${pathD} L${pts[pts.length-1].x},${H} L${pts[0].x},${H} Z" style="fill:${color}" fill-opacity="0.1"/>
    <path d="${pathD}" fill="none" style="stroke:${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    ${pts.map((p,i)=>`<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" style="fill:${color}"/>
      ${medConFecha.has(i)?`<text x="${(i===0?pad:i===pts.length-1?W-pad:p.x).toFixed(1)}" y="${H-3}" text-anchor="${i===0?'start':i===pts.length-1?'end':'middle'}" font-size="8" style="fill:var(--t3)" font-family="sans-serif">${medFechas[i]}</text>`:''}`).join('')}
  </svg>`;
}

// ══════════════ FOTOS DE PROGRESO — SUPABASE STORAGE ══════════════

// Token de la sesión del usuario para Storage. Las políticas del bucket limitan
// subir/borrar a la propia carpeta del usuario (o a la de sus clientes, si es coach),
// así que NO usamos la anon key para escribir. Fallback a anon solo en modo legacy.
// ── v600 · LA CARPETA DEL BUCKET ES EL uuid DE AUTH, NO EL ID DE CLIENTE DE LA APP ──
// 🔴 Medido el 10-sep-2026: en 3 meses y medio el bucket `apex-photos` recibió DOS objetos, los
// dos de una migración del 28-may, y el avatar no subió NUNCA. Las 11 fotos y 3 avatares de 6
// personas vivían como base64 dentro de sus filas (838 KB), porque `uploadPhotoToStorage` fallaba
// y el `catch` del llamador se lo tragaba con un `warn`. Dos causas, y hacían falta las dos:
//   1) la carpeta era el id de cliente de la APP (`mpis0v4bsd1geso7tt`), que no es `auth.uid()`
//      ni el `user_id` de nadie → la policy INSERT no matcheaba por ninguna de sus dos ramas;
//   2) 🔴 LA QUE DE VERDAD MANDABA: el POST va con `x-upsert:true` y un upsert necesita LEER la
//      fila para resolver el conflicto. `apex-photos` no tenía policy SELECT → la RLS la oculta y
//      RECHAZA con «new row violates row-level security policy» (HTTP 400). **Con la ruta ya
//      correcta seguía fallando**, así que arreglar solo la ruta no habría servido de nada.
// Reproducido con un JWT de usuario real: sin `x-upsert` daba 200, con `x-upsert` 400, y el mismo
// token con `x-upsert` contra el bucket `avatars` —que SÍ tiene su SELECT acotada— daba 200.
// El arreglo de la parte 2 es `apex_photos_select_own` (migración 20260910), espejo exacto de
// `avatars_select_own`: la MISMA lección se escribió el 12-jul para el bucket hermano y nunca se
// trajo a este. Puerta cerrada, ventana abierta.
async function _storageSession(){
  try{
    const s=await AUTH.getSession();
    if(s&&s.access_token)return {token:s.access_token,uid:(s.user&&s.user.id)||null};
  }catch(e){}
  return {token:SB_KEY,uid:null};
}
// UNA sola definición de la ruta, para subir Y para borrar: dos formas de construirla se acaban
// separando y el borrado se queda pidiendo un archivo que no existe (la lección de v435).
function _photoPath(uid,photoId){ return `${uid}/${photoId}.jpg`; }
// 🔴 EL NOMBRE DEL ARCHIVO TIENE QUE DECIR DE QUIÉN ES. Antes el avatar se llamaba `avatar.jpg`
// y era único porque la CARPETA era el id del asesorado. Al mover la carpeta al uuid de quien
// sube, los avatares de todos los asesorados de un coach caerían en el MISMO `avatar.jpg` y se
// sobrescribirían entre ellos — con `x-upsert:true` puesto, encima, sin un solo error. El id del
// asesorado se muda al nombre del objeto, y esta función es la única que lo escribe.
function avatarObjId(clientId){ return 'avatar-'+String(clientId||''); }
// Para BORRAR lo que YA está subido, la ruta se saca de la URL guardada. Las fotos de antes de
// v600 viven bajo la carpeta LEGACY: reconstruirla con el uuid nuevo pediría borrar algo que no
// existe y dejaría el archivo huérfano en el bucket para siempre.
function _photoPathFromUrl(url){
  const m=String(url||'').match(/\/apex-photos\/(.+?)(\?|$)/);
  return m?decodeURIComponent(m[1]):null;
}


async function deletePhotoFromStorage(photoId,url){
  const {token,uid}=await _storageSession();
  const path=_photoPathFromUrl(url)||(uid?_photoPath(uid,photoId):null);
  if(!path)return;                       // sin ruta no se le pide a Storage que borre a ciegas
  await fetch(`${SB_URL}/storage/v1/object/apex-photos`,{
    method:'DELETE',
    headers:{'apikey':SB_KEY,'Authorization':`Bearer ${token}`,'Content-Type':'application/json'},
    body:JSON.stringify({prefixes:[path]})
  }).catch(()=>{});
}

// ⛔ v652 · `uploadPhotoToStorage` y `migratePhotosToStorage` BORRADAS: subían fotos de progreso y
//    de perfil al bucket PÚBLICO `apex-photos`. Hoy todo va al privado `progress-photos` (progreso
//    desde v650, perfil desde v652) y la mudanza la hace el dueño (`migrateProgressPhotosPrivate`).
//    `deletePhotoFromStorage` se queda: limpia las copias viejas que todavía existan en el público.

// ══════════════ FOTOS DE PROGRESO ══════════════

function openPhotosModal(){
  // 🔒 v708 · el candado va en la ACCIÓN, no solo en la pantalla (v566): con la cuenta bloqueada, «Subir»
  // guardaba la foto igual (lo midió Lucas: de 2 a 3 fotos).
  const _c=(typeof _curClient==='function')?_curClient():null;
  if(_c&&typeof premiumLocked==='function'&&premiumLocked(_c)){ if(typeof toast==='function') toast('Las fotos de progreso vienen con tu plan'); return; }
  const input=document.getElementById('photo-input');
  if(input)input.value='';
  const lbl=document.getElementById('photo-label');
  if(lbl)lbl.value='';
  const prev=document.getElementById('photo-preview');
  if(prev)prev.style.display='none';
  om('m-photos');
}

function previewPhoto(input){
  const file=input.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=e=>{
    const img=document.getElementById('photo-img');
    const prev=document.getElementById('photo-preview');
    if(img)img.src=e.target.result;
    if(prev)prev.style.display='block';
  };
  reader.readAsDataURL(file);
}

function compressImage(base64,maxLen){
  return new Promise(resolve=>{
    const img=new Image();
    img.onerror=()=>resolve(base64);
    img.onload=()=>{
      const MAX=800;let w=img.width,h=img.height;
      if(w>MAX||h>MAX){if(w>h){h=Math.round(h*MAX/w);w=MAX;}else{w=Math.round(w*MAX/h);h=MAX;}}
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      canvas.getContext('2d').drawImage(img,0,0,w,h);
      let q=0.72,out=canvas.toDataURL('image/jpeg',q);
      while(out.length>maxLen&&q>0.2){q=Math.round((q-0.1)*10)/10;out=canvas.toDataURL('image/jpeg',q);}
      resolve(out);
    };
    img.src=base64;
  });
}

// ══════════ v650 · FOTOS DE PROGRESO EN EL BUCKET PRIVADO ══════════
// Una foto con `path` se pinta con un enlace FIRMADO que se pide después de dibujar; las viejas
// (base64 o enlace público) se siguen viendo mientras se mudan.
function _photoImgHtml(p,cid,style,alt){
  const a=esc(alt||'Foto de progreso');
  if(p&&p.path&&typeof progressPhotoPathOk==='function'&&progressPhotoPathOk(p.path,cid))
    return `<img data-ppath="${esc(p.path)}" alt="${a}" style="${style};background:var(--br)" loading="lazy">`;
  const src=p&&/^(data:image\/|https:\/\/)/.test(p.src||'')?p.src:'';
  return `<img src="${esc(src)}" alt="${a}" style="${style}" loading="lazy">`;
}
function hydratePrivatePhotos(root){
  if(!root||typeof _chatMediaUrl!=='function')return;
  root.querySelectorAll('img[data-ppath]').forEach(img=>{
    const path=img.getAttribute('data-ppath');
    _chatMediaUrl(path,PROGRESS_BUCKET).then(url=>{ if(url&&img.isConnected)img.src=url; }).catch(()=>{});
  });
}
// UNA sola puerta para guardar una foto de progreso (el Perfil y el asistente del día 1 pasaban
// cada uno por la suya, y la del día 1 ni ponía `mAt` ni respetaba las lápidas al topar).
async function saveProgressPhoto(clientId,base64,label){
  const photoId=uid(), ahora=new Date().toISOString();
  const entry={id:photoId,date:ahora,mAt:ahora,label};
  const path=(typeof progressPhotoPath==='function')?progressPhotoPath(clientId,photoId):null;
  try{
    if(!path)throw new Error('sin ruta');
    const blob=await (await fetch(base64)).blob();
    await _chatMediaUpload(path,blob,'image/jpeg',PROGRESS_BUCKET);
    entry.path=path;
  }catch(e){
    // Sin red o sin sesión se queda DENTRO de la fila, que también es privada (RLS por dueño),
    // y la mudanza la sube la próxima vez. Nunca cae al bucket público.
    warn('AVI foto de progreso: se guarda en la fila por ahora:',e&&e.message); entry.src=base64;
  }
  if(!DB.photos)DB.photos={};
  if(!DB.photos[clientId])DB.photos[clientId]=[];
  DB.photos[clientId].unshift(entry);
  // El tope lo aplica `photoPrune`: con un `slice` a secas una lápida ocuparía el cupo de
  // una foto viva y borrar se comería el historial (lección de las medidas, v566).
  if(typeof photoPrune==='function')DB.photos[clientId]=photoPrune(DB.photos[clientId],ahora);
  else if(DB.photos[clientId].length>12)DB.photos[clientId]=DB.photos[clientId].slice(0,12);
  svNow('ax_photos',DB.photos);
  return entry;
}
// La mudanza: las fotos PROPIAS que siguen en base64 o con enlace público pasan al bucket privado.
// La hace el dueño desde su teléfono (su carpeta), con la sesión ya puesta. Idempotente: la ruta
// sale del id de la foto y se sube con upsert, así que repetirla no duplica nada.
let _photoMigrando=false;
async function migrateProgressPhotosPrivate(){
  if(_photoMigrando||typeof photoNeedsPrivate!=='function')return;
  const cid=CUR&&CUR.clientId; const me=(typeof _authUid!=='undefined')?_authUid:null;
  if(!cid||!me||cid!==me)return;                      // solo el dueño, sobre su propia carpeta
  const lista=(DB.photos||{})[cid]||[];
  const yo=(DB.clients||[]).find(x=>x.id===cid);
  const _avPend=!!(yo&&typeof avatarNeedsPrivate==='function'&&avatarNeedsPrivate(yo));
  if(!_avPend&&(!Array.isArray(lista)||!lista.some(photoNeedsPrivate)))return;
  _photoMigrando=true;
  let cambio=false; const publicas=[];
  try{
    // v652 · su FOTO DE PERFIL también: al mismo bucket privado, con su propia ruta.
    if(_avPend){
      try{
        const path=profileAvatarPath(cid,Date.now().toString(36));
        if(path){
          const prev=yo.avatar;
          const blob=await (await fetch(prev)).blob();
          await _chatMediaUpload(path,blob,'image/jpeg',PROGRESS_BUCKET,true);
          if(CUR.clientId!==cid)return;             // cambió la vista: no se guarda por otro camino
          yo.avatarPath=path; delete yo.avatar;
          svNow('ax_c',DB.clients);
          if(/^https:/.test(prev)&&typeof avatarObjId==='function'){ try{ deletePhotoFromStorage(avatarObjId(cid),prev); }catch(e){} }
        }
      }catch(e){ warn('AVI mudanza de la foto de perfil pospuesta:',e&&e.message); }
    }
    for(let i=0;i<lista.length;i++){
      const p=lista[i]; if(!photoNeedsPrivate(p))continue;
      const path=progressPhotoPath(cid,p.id||('d'+String(p.date||'').replace(/\D/g,''))); if(!path)continue;
      try{
        const blob=await (await fetch(p.src)).blob();
        await _chatMediaUpload(path,blob,'image/jpeg',PROGRESS_BUCKET,true);
        if(/^https:/.test(p.src))publicas.push(p);
        lista[i]=photoMovedToPrivate(p,path,new Date().toISOString()); cambio=true;
      }catch(e){ warn('AVI mudanza de foto pospuesta:',p.id,e&&e.message); }
    }
    // 🔒 v651 · la mudanza es asíncrona: si en el camino cambió la vista (el coach volvió a su panel
    //    desde «Mi entrenamiento»), guardar ahora iría por OTRO camino de escritura. No se guarda:
    //    lo subido queda en su ruta y la próxima vez se re-adopta (upsert por id, idempotente).
    if(cambio&&CUR.clientId!==cid)return;
    if(cambio){
      svNow('ax_photos',DB.photos);
      // Recién guardada la entrada nueva, se pide borrar la copia PÚBLICA. Las de antes de v600
      // viven en una carpeta vieja que la RLS no deja borrar desde aquí: esas se limpian en el
      // servidor (queda escrito en la bitácora de v650).
      publicas.forEach(p=>{ try{ deletePhotoFromStorage(p.id,p.src); }catch(e){} });
      const g=document.getElementById('cn-photos-grid'); if(g&&typeof renderPhotosClient==='function')renderPhotosClient(cid);
    }
  }finally{ _photoMigrando=false; }
}

function savePhoto(){
  const clientId=CUR.clientId;if(!clientId)return;
  const input=document.getElementById('photo-input');
  const labelEl=document.getElementById('photo-label');
  const label=labelEl?labelEl.value.trim():'';
  const finalLabel=label||('Foto '+new Date().toLocaleDateString('es-ES',{month:'short',year:'numeric'}));
  if(!input||!input.files[0]){toast('\u26a0\ufe0f Selecciona una foto');return;}
  const file=input.files[0];
  const reader=new FileReader();
  reader.onload=async e=>{
    let base64=e.target.result;
    toast('\u23f3 Subiendo foto...');base64=await compressImage(base64,100000);
    await saveProgressPhoto(clientId,base64,finalLabel);
    cm('m-photos');
    renderPhotosClient(clientId);
    toast('\uD83D\uDCF8 Foto guardada');
  };
  reader.readAsDataURL(file);
}

function renderPhotosClient(clientId){
  const con=document.getElementById('cn-photos-grid');if(!con)return;
  const _c=DB.clients.find(x=>x.id===clientId);
  if(premiumLocked(_c)){con.innerHTML=premiumLockHTML('Fotos de progreso','Guarda tu antes/después y compara tu transformación.');return;}
  // 🔒 v586 — SE LO DECIMOS ANTES, NO DESPUÉS. Desde v586 el coach ve estas fotos en su ficha;
  // hasta entonces no las veía nadie, y cambiar quién mira algo tuyo sin avisarte es la clase de
  // cosa que la app no hace en silencio. El aviso va también en el estado VACÍO: enterarse antes
  // de subir la primera es justo el momento en que sirve de algo.
  // Solo a quien TIENE coach: a un plan 'libre' o 'app' esta frase le prometería un lector que
  // no existe.
  const _verCoach=(typeof clientHasCoach==='function')&&clientHasCoach(_c)
    ?'<div style="font-size:11px;color:var(--t3);margin-top:8px">Tu entrenador ve estas fotos desde su app para acompañar tu proceso. Nadie más las ve.</div>':'';
  // Las lápidas no son fotos: quien borró la suya ve el estado vacío, no un hueco.
  const photos=(typeof photoLive==='function')?photoLive((DB.photos||{})[clientId]||[]):((DB.photos||{})[clientId]||[]);
  if(!photos.length){
    con.innerHTML=`<div class="empty" style="padding:22px 12px"><div class="eico" style="color:var(--t3)">${typeof aviIcon==='function'?aviIcon('camera',32):'\ud83d\udcf7'}</div><div class="etxt">A\u00fan no tienes fotos de progreso</div><div class="esub">La primera es la m\u00e1s importante: marca tu punto de partida.</div></div>`+_verCoach;return;
  }
  con.innerHTML=`<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
    ${photos.map(p=>`
      <div style="position:relative;border-radius:var(--rsm);overflow:hidden;cursor:pointer" onclick="viewPhoto('${escJs(p.id)}','${escJs(clientId)}')">
        ${_photoImgHtml(p,clientId,'width:100%;aspect-ratio:3/4;object-fit:cover;display:block')}
        <div style="position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(0,0,0,.65));padding:6px;font-size:10px;color:white;font-weight:600">${esc(p.label)}</div>
      </div>`).join('')}
  </div>
  <div style="font-size:11px;color:var(--t3);margin-top:8px;text-align:right">${photos.length}/12 fotos guardadas</div>`+_verCoach;
  hydratePrivatePhotos(con);
}

// `soloLectura` (v586): el COACH abre el visor sin el botón de eliminar. Borrar es
// irreversible —el archivo se va de Storage— y no es su foto: es el punto de partida de
// otra persona. El parámetro es opcional, así que la pantalla del asesorado no cambia.
function viewPhoto(photoId,clientId,soloLectura){
  const cid=clientId||CUR.clientId;if(!cid)return;
  const _vivas=(typeof photoLive==='function')?photoLive((DB.photos||{})[cid]||[]):((DB.photos||{})[cid]||[]);
  const photo=_vivas.find(p=>p.id===photoId);if(!photo)return;
  const overlay=document.createElement('div'); overlay.id='ph-visor';
  overlay.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:20px';
  overlay.innerHTML=`
    ${_photoImgHtml(photo,cid,'max-width:100%;max-height:72vh;border-radius:var(--r);object-fit:contain','Foto de progreso ampliada')}
    <div style="color:white;font-size:14px;font-weight:700;margin-top:12px">${esc(photo.label)}</div>
    <div style="color:rgba(255,255,255,.55);font-size:12px;margin-top:4px">${new Date(photo.date).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'})}</div>
    <div style="display:flex;gap:10px;margin-top:16px">
      <button onclick="_phVisorCerrar()" style="padding:10px 24px;border-radius:20px;border:2px solid rgba(255,255,255,.4);background:transparent;color:white;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer">Cerrar</button>
      ${soloLectura?'':`<button id="ph-del-btn" onclick="_photoAskDelete(this,'${escJs(photoId)}','${escJs(cid)}')" style="padding:10px 24px;border-radius:20px;border:none;background:var(--rd);color:white;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer">Eliminar</button>`}
    </div>`;
  overlay.onclick=e=>{if(e.target===overlay)_phVisorCerrar();};
  document.body.appendChild(overlay);
  if(typeof navOpenLayer==='function') navOpenLayer();   // v708 · el atrás cierra el visor, no lo de debajo
  hydratePrivatePhotos(overlay);
}

// 🔒 Dos pasos, en el propio botón. Sin `confirm()` (bloquea el hilo y en la PWA se lo come
//    el navegador, regla de la casa) y sin modal encima de un overlay a pantalla completa.
//    El primer toque avisa que no hay vuelta atrás; el segundo borra.
function _phVisorQuitar(){ const v=document.getElementById('ph-visor'); if(v) v.remove(); }
function _phVisorCerrar(){ if(typeof navCloseLayer==='function') navCloseLayer(_phVisorQuitar); else _phVisorQuitar(); }
function _photoAskDelete(btn,photoId,cid){
  if(btn.dataset.armed==='1'){
    deletePhoto(photoId,cid);
    _phVisorCerrar();
    return;
  }
  btn.dataset.armed='1';
  btn.textContent='\u00bfSeguro? No se puede deshacer';
  // Si no confirma en unos segundos, el botón vuelve a su sitio: un botón que se queda
  // «armado» es una trampa esperando el próximo toque.
  setTimeout(()=>{ if(btn&&btn.isConnected&&btn.dataset.armed==='1'){btn.dataset.armed='';btn.textContent='Eliminar';} },6000);
}

// 🔴 BORRAR NO ERA UN BORRADO: era un `filter` sobre una lista que se fusiona con la nube
//    por UNIÓN, así que la foto volvía en la siguiente sincronización — y como el archivo SÍ
//    se borra de Storage, lo que resucitaba era un recuadro ROTO donde estaba su «antes».
//    `photoDelete` deja lápida y `mergePhotos` la hace ganar por fecha de modificación.
// 🔒 Y ahora PREGUNTA. El archivo se borra de verdad y no hay vuelta atrás: hasta v568 esto
//    era UN TOQUE, sin confirmación, sobre la foto que marca su punto de partida.
function deletePhoto(photoId,clientId){
  const cid=clientId||CUR.clientId;if(!cid)return;
  if(typeof premiumLocked==='function'&&premiumLocked((DB.clients||[]).find(x=>x.id===cid)))return;
  const lista=(typeof photoDelete==='function')?photoDelete((DB.photos||{})[cid]||[],photoId,new Date().toISOString()):null;
  if(!lista){toast('Esa foto ya no est\u00e1');return;}
  // El archivo se borra DESPUÉS de saber que la entrada existía: si no existía, no hay nada
  // que borrar y pedirle a Storage que borre algo ajeno no es gratis.
  // Y se le pasa la URL de la entrada, que es de donde sale la ruta REAL del archivo (las fotos
  // de antes de v600 viven bajo la carpeta vieja: ver `_photoPathFromUrl`).
  const _ent=((DB.photos||{})[cid]||[]).find(e=>(typeof photoEntryId==='function'?photoEntryId(e):e&&e.id)===photoId);
  // v650: la foto privada se borra de SU bucket; la vieja (enlace público) por el camino de antes.
  if(_ent&&_ent.path)_privDelete(_ent.path,PROGRESS_BUCKET);
  else deletePhotoFromStorage(photoId,_ent&&_ent.src);
  if(!DB.photos)DB.photos={};
  DB.photos[cid]=lista;
  sv('ax_photos',DB.photos);
  renderPhotosClient(cid);
  toast('Foto eliminada');
}

// ══════════════════════ NOTIFICACIONES PUSH ══════════════════════

let notifTimer=null;

function notifFillTemplate(){
  const sel=document.getElementById('notif-tpl');
  const ta=document.getElementById('notif-msg');
  if(sel.value&&sel.value!=='custom')ta.value=sel.value;
  else if(sel.value==='custom')ta.value='';
}

function openNotifModal(){
  // Llenar destinatarios
  const sel=document.getElementById('notif-target');
  sel.innerHTML='<option value="all">Todos los asesorados</option>';
  enEstaApp(DB.clients).forEach(c=>{   // v846 · a los de la app nueva les avisa la app nueva
    const opt=document.createElement('option');
    opt.value=c.id;opt.textContent=c.name;
    sel.appendChild(opt);
  });
  renderScheduledNotifs();
  om('m-notif');
  // Renderizar estado actual de permisos de notificación
  const st=document.getElementById('notif-status');
  if(!('Notification' in window)){
    if(st){st.textContent='Este navegador no soporta notificaciones push.';st.style.color='var(--rdt)';}
  } else if(Notification.permission==='granted'){
    if(st){st.innerHTML='<span style="color:var(--gt);font-weight:600">Notificaciones activas</span> — los pushes llegarán a los asesorados.';st.style.color='';}
  } else if(Notification.permission==='denied'){
    if(st){st.innerHTML='<span style="color:var(--rdt);font-weight:600">Permiso denegado.</span> Activa las notificaciones en la configuracion del navegador y recarga la app.';st.style.color='';}
  } else {
    // permission === 'default': todavía no se ha pedido o no se ha decidido
    if(st){
      st.innerHTML='<button class="btn bp bsm" style="font-size:12px;padding:5px 12px" onclick="Notification.requestPermission().then(p=>{ const s=document.getElementById(\'notif-status\'); if(p===\'granted\'){s.innerHTML=\'<span style=\\"color:var(--gt);font-weight:600\\">Notificaciones activas</span> — los pushes llegaran a los asesorados.\';subscribePush(\'_coach\');restoreNotifications();}else{s.innerHTML=\'<span style=\\"color:var(--rdt);font-weight:600\\">Permiso denegado.</span> Activalas en la configuracion del navegador.\';} })">Activar notificaciones</button>';
      st.style.color='';
    }
  }
}

function scheduleNotification(){
  if(!('Notification' in window)){toast('❌ Este navegador no soporta notificaciones');return;}
  if(Notification.permission!=='granted'){
    Notification.requestPermission().then(p=>{
      if(p==='granted')scheduleNotification();
      else toast('⚠️ Activa los permisos de notificación en tu navegador');
    });
    return;
  }
  const msg=document.getElementById('notif-msg').value.trim();
  const time=document.getElementById('notif-time').value;
  const target=document.getElementById('notif-target').value;
  const repeat=document.querySelector('input[name="notif-repeat"]:checked').value;
  if(!msg){toast('⚠️ Escribe un mensaje');return;}
  if(!time){toast('⚠️ Elige una hora');return;}

  // Guardar notificación programada
  const notifs=JSON.parse(localStorage.getItem('apex_notifs')||'[]');
  const notif={
    id:'n'+Date.now(),
    msg,time,target,repeat,
    createdAt:new Date().toISOString(),
    active:true
  };
  notifs.push(notif);
  localStorage.setItem('apex_notifs',JSON.stringify(notifs));

  // Programar la primera disparo
  fireNotifAt(notif);
  renderScheduledNotifs();
  toast('🔔 Notificación programada para las '+time);
  document.getElementById('notif-msg').value='';
  document.getElementById('notif-tpl').value='';
}

function fireNotifAt(notif){
  const [h,m]=notif.time.split(':').map(Number);
  const now=new Date();
  let target=new Date();
  target.setHours(h,m,0,0);
  if(target<=now)target.setDate(target.getDate()+1); // mañana si ya pasó
  const ms=target-now;

  // Timer principal
  const timerId=setTimeout(()=>{
    const activeNotifs=JSON.parse(localStorage.getItem('apex_notifs')||'[]');
    const still=activeNotifs.find(n=>n.id===notif.id&&n.active);
    if(!still)return;

    // Enviar el push SOLO a los asesorados (a SUS dispositivos). El bucle que mostraba una
    // notificación LOCAL en el navegador del COACH por cada asesorado se ELIMINÓ (v322):
    // hacía que Camilo recibiera en su teléfono las N que eran para ellos (bug 2026-07-11 —
    // "me llegaron las 21 que debían llegarle a los asesorados").
    if(notif.target==='all'){
      enEstaApp(DB.clients).forEach(cl=>{
        const body=notif.msg.replace(/\{nombre\}/g,cl.name);
        pushToClient(cl.id,'AVI — Recordatorio',body);
      });
    } else {
      const cl=DB.clients.find(x=>x.id===notif.target);
      if(cl){
        const body=notif.msg.replace(/\{nombre\}/g,cl.name);
        pushToClient(cl.id,'AVI — Recordatorio',body);
      }
    }

    // Reprogramar si es recurrente
    const shouldRepeat=notif.repeat==='daily'||(notif.repeat==='weekdays'&&[1,2,3,4,5].includes(new Date().getDay()));
    if(shouldRepeat)fireNotifAt(notif);
    else{
      // Marcar como completada si es 'once'
      const arr=JSON.parse(localStorage.getItem('apex_notifs')||'[]');
      const idx=arr.findIndex(n=>n.id===notif.id);
      if(idx>=0){arr[idx].active=false;localStorage.setItem('apex_notifs',JSON.stringify(arr));}
    }
  },ms);

  // Guardar timerId para poder cancelar
  window['_notifTimer_'+notif.id]=timerId;
}

function cancelNotification(id){
  const notifs=JSON.parse(localStorage.getItem('apex_notifs')||'[]');
  const idx=notifs.findIndex(n=>n.id===id);
  if(idx>=0){notifs[idx].active=false;localStorage.setItem('apex_notifs',JSON.stringify(notifs));}
  if(window['_notifTimer_'+id])clearTimeout(window['_notifTimer_'+id]);
  renderScheduledNotifs();
  toast('🗑️ Notificación cancelada');
}

function renderScheduledNotifs(){
  const cont=document.getElementById('notif-scheduled');
  if(!cont)return;
  const notifs=JSON.parse(localStorage.getItem('apex_notifs')||'[]').filter(n=>n.active);
  if(!notifs.length){cont.innerHTML='<div style="font-size:12px;color:var(--t3);text-align:center;padding:8px 0">Sin notificaciones programadas</div>';return;}
  cont.innerHTML='<div style="font-size:11px;font-weight:700;color:var(--t2);margin-bottom:8px;letter-spacing:.5px">PROGRAMADAS</div>'+
    notifs.map(n=>{
      const targetName=n.target==='all'?'Todos':DB.clients.find(c=>c.id===n.target)?.name||'?';
      const repeatLabel={once:'Una vez',daily:'Cada día',weekdays:'Lun–Vie'}[n.repeat]||n.repeat;
      return `<div style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:var(--s);border-radius:var(--rsm);margin-bottom:6px;font-size:12px">
        <div style="flex:1"><div style="font-weight:600;color:var(--t1)">🕐 ${esc(n.time)} · ${esc(targetName)} · ${esc(repeatLabel)}</div><div style="color:var(--t2);margin-top:2px">${esc(n.msg.substring(0,60))}${n.msg.length>60?'…':''}</div></div>
        <button class="btn bd" style="padding:3px 8px;font-size:11px" onclick="cancelNotification('${escJs(n.id)}')">✕</button>
      </div>`;
    }).join('');
}


function restoreNotifications(){
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  const notifs=JSON.parse(localStorage.getItem('apex_notifs')||'[]').filter(n=>n.active);
  notifs.forEach(n=>fireNotifAt(n));
  if(notifs.length)log('AVI: '+notifs.length+' notificaci\u00f3n(es) restauradas');
}

// ══════════════ HÁBITOS DE HOY (v300): 💧 AGUA POR VASOS ══════════════
// Tarjeta compacta en la pantalla "Hoy" (también en días de descanso — el agua es
// diaria). El registro vive en client.habits y viaja SOLO en el perfil (clientToRow
// copia todas las claves, mismo camino probado que painCare). La lógica es pura y
// testeada en avi-core (waterGoalGlasses/waterToday/waterAdd/waterWeek).
// La meta respeta el plan nutricional del coach (nut.water, ya viene en vasos);
// sin plan → se calcula del peso (~35 ml/kg). Diseñada para crecer: pasos y
// adherencia de comidas se sumarán a esta misma tarjeta.
function _waterGoalFor(client){
  const nut=(DB.nutrition||{})[client.id];
  const coachGoal=nut&&parseInt(nut.water);
  return (coachGoal>0)?Math.min(30,coachGoal):waterGoalGlasses(client.weight);
}
// Avance hacia la meta: SIEMPRE por `habitPct` (avi-core), nunca a mano. Las cuatro superficies
// que pintan una barra de hábito —los tres chips y las tres filas del detalle— tienen que dar el
// mismo número o se contradicen en la misma pantalla. El guard es por caché vieja de avi-core.
function _hbPct(n,goal){
  return (typeof habitPct==='function')?habitPct(n,goal)
    :{pct:(goal>0?Math.min(100,Math.round(n/goal*100)):0),met:goal>0&&n>=goal};
}
// Formatea un entero con separador de miles colombiano (8000 → "8.000").
function _fmtSteps(n){ return String(Math.max(0,parseInt(n)||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'.'); }
function _waterBlockHtml(client){
  const goal=_waterGoalFor(client);
  const n=waterToday(client.habits);
  const lts=v=>(Math.round(v*WATER_GLASS_ML/100)/10)+' L';
  const {pct,met}=_hbPct(n,goal);
  const dots=waterWeek(client.habits).map(d=>{
    const cls=d.n>=goal?' full':(d.n>0?' some':'');
    return `<span class="hb-dot${cls}" title="${d.day}: ${d.n} vaso${d.n!==1?'s':''}"></span>`;
  }).join('');
  return `<div class="hb-row">
      <span class="hb-ic" aria-hidden="true">${typeof aviIcon==='function'?aviIcon('droplet',21):'💧'}</span>
      <div class="hb-info">
        <div class="hb-title">Agua de hoy</div>
        <div class="hb-sub" aria-live="polite">${met
          ?`¡Meta cumplida! ${n} vasos · ${lts(n)} 🎉`
          :`<b>${n}</b> de ${goal} vasos · ${lts(n)} de ${lts(goal)}`}</div>
        <div class="hb-bar"><div class="hb-fill${met?' met':''}" style="width:${pct}%"></div></div>
      </div>
      <button type="button" class="hb-btn hb-minus" aria-label="Quitar un vaso (corregir)" onclick="waterTap(-1)">−</button>
      <button type="button" class="hb-btn hb-plus" aria-label="Agregar un vaso de agua" onclick="waterTap(1)">+1</button>
    </div>
    <div class="hb-week" aria-hidden="true">${dots}</div>`;
}
// 👟 Pasos (v362): el asesorado teclea el total que marca su celular (input = fija) y de
// paso puede sumar de a 1.000. Meta fija 8.000 (OMS). Acento verde para distinguir del agua.
function _stepsBlockHtml(client){
  const goal=STEPS_GOAL_DEFAULT;
  const n=stepsToday(client.habits);
  const {pct,met}=_hbPct(n,goal);
  const dots=stepsWeek(client.habits).map(d=>{
    const cls=d.n>=goal?' full':(d.n>0?' some':'');
    return `<span class="hb-dot st${cls}" title="${d.day}: ${_fmtSteps(d.n)} pasos"></span>`;
  }).join('');
  return `<div class="hb-sep"></div>
    <div class="hb-row">
      <span class="hb-ic st" aria-hidden="true">${typeof aviIcon==='function'?aviIcon('footprints',21):'👟'}</span>
      <div class="hb-info">
        <div class="hb-title">Pasos de hoy</div>
        <div class="hb-sub" aria-live="polite">${met
          ?`¡Meta cumplida! ${_fmtSteps(n)} pasos 🎉`
          :`<b class="st">${_fmtSteps(n)}</b> de ${_fmtSteps(goal)} pasos`}</div>
        <div class="hb-bar"><div class="hb-fill st${met?' met':''}" style="width:${pct}%"></div></div>
      </div>
    </div>
    <div class="hb-entry">
      <input type="number" class="hb-num" inputmode="numeric" min="0" max="${STEPS_MAX}" step="100"
        value="${n>0?n:''}" placeholder="Escribe tus pasos de hoy"
        aria-label="Escribe cuántos pasos llevas hoy" onchange="stepsSetInput(this)">
      <button type="button" class="hb-btn hb-plus st" aria-label="Sumar mil pasos" onclick="stepsQuick(1000)">+1.000</button>
    </div>
    <div class="hb-week" aria-hidden="true">${dots}</div>`;
}
// ══════════════════════════════════════════════════════════════════════
// REGISTRO DE ALIMENTOS — F2 (E9, E10, E11, E15 de Fable)
// ──────────────────────────────────────────────────────────────────────
// El motor (snapshot, poda, merge, totales) vive PURO en avi-core desde F0. Aquí va solo lo
// que toca el DOM. Decisiones del PO ya tomadas (§9 del plan): SOLO PREMIUM · el coach ve el
// DETALLE completo, y por eso al asesorado se le AVISA antes de registrar nada.
let _foodCat=null;          // catálogo en memoria (una sola carga por sesión)
let _foodCatCargando=null;
// E9 — DEGRADACIÓN: si `foods.json` no carga (primera visita sin red, archivo caído), NO se
// queda sin catálogo: `foodCatalog(null)` devuelve los 50 que viajan dentro de avi-core.
function foodCatalogLoad(){
  if(_foodCat)return Promise.resolve(_foodCat);
  if(_foodCatCargando)return _foodCatCargando;
  // El `?v=` tiene que ser el MISMO con el que el Service Worker precacheó el archivo, o la
  // petición no matchea el precache y la primera visita sin red se queda sin catálogo. No hay
  // constante de versión en runtime: se lee del propio `<script>` que cargó avi-core.
  let v='';
  try{ const s=document.querySelector('script[src*="avi-core.js?v="]');
       const m=s&&s.getAttribute('src').match(/\?v=(\d+)/); if(m)v='?v='+m[1]; }catch(e){}
  // F5 — TERCERA fuente: lo escaneado que este teléfono ya vio. Se SUMA a las otras dos (nunca
  // las sustituye) y por eso sigue estando aunque `foods.json` no cargue.
  _foodCatCargando=fetch('foods.json'+v)
    .then(r=>r.ok?r.json():null)
    .catch(()=>null)
    .then(j=>{ _foodCat=foodCatalog(j,_bcFoods()); _foodCatCargando=null; return _foodCat; });
  return _foodCatCargando;
}
const FOODLOG_MEAL_LABEL={desayuno:'Desayuno',media_m:'Media mañana',almuerzo:'Almuerzo',media_t:'Media tarde',cena:'Cena'};
// La semana de nutrición de UNA persona. Extraída de `renderNutritionClient`, que la calculaba
// inline: ahora las dos superficies leen de aquí y no se pueden separar (regla de v435).
function _nutSemanaDe(clientId){
  try{
    const c=(DB.clients||[]).find(x=>x.id===clientId);
    if(!c||typeof nutBaseFor!=='function'||typeof nutWeekTargets!=='function')return null;
    const base=nutBaseFor(c,(DB.nutrition||{})[clientId],_nutPesoDe(c));
    return base?nutWeekTargets(base,c.routines):null;
  }catch(e){ warn('AVI: la semana de nutrición no se pudo armar:',e&&e.message); return null; }
}
function _foodLogTargetHoy(clientId){
  const sem=_nutSemanaDe(clientId);
  if(!sem)return null;
  const d=sem.days.find(x=>x.dayIndex===new Date().getDay());
  return d?d.target:null;
}
// ── Tarjeta en «Hoy»: tercer bloque de hábitos, al lado del agua y los pasos ──
function _foodLogBlockHtml(client){
  const hoy=foodLogDay(client.foodlog);
  const tot=foodLogTotals(hoy);
  const meta=_foodLogTargetHoy(client.id);
  const pr=foodLogProgress(tot,meta);
  const pct=_hbPct(pr.kcal.hecho,pr.kcal.meta).pct;
  // LA FRANJA, NO LA CIFRA EXACTA. Ni el propio plato clava el número (sirve 94,7%-110,2% de lo
  // que promete, medido), así que exigirle a la persona un valor al gramo la pone a fallar
  // todos los días. Y se dice lo que le QUEDA, no lo que lleva.
  const band=(typeof foodLogBandFor==='function')?foodLogBandFor(pr.kcal.meta,pr.kcal.hecho):null;
  const sub=!meta||!band
    ? (tot.n?`<b>${fmtMiles(tot.kcal)}</b> kcal registradas hoy`:'Anota lo que comes y llévalo claro')
    : (tot.n
        ? (band.estado==='dentro'
            ? `<b>${fmtMiles(Math.round(band.hecho))}</b> kcal · ✓ vas en tu franja`
            : band.estado==='bajo'
              ? `<b>${fmtMiles(Math.round(band.hecho))}</b> kcal · te quedan ${fmtMiles(band.falta)}`
              : `<b>${fmtMiles(Math.round(band.hecho))}</b> kcal · ${fmtMiles(band.sobra)} por encima`)
        : `Hoy te toca entre <b>${fmtMiles(band.lo)}</b> y <b>${fmtMiles(band.hi)}</b> kcal`);
  return `<div class="hb-sep"></div>
    <div class="hb-row">
      <span class="hb-ic fl" aria-hidden="true">${typeof aviIcon==='function'?aviIcon('utensils',21):'🍽️'}</span>
      <div class="hb-info">
        <div class="hb-title">Comida de hoy</div>
        <div class="hb-sub" aria-live="polite">${sub}</div>
        <div class="hb-bar"><div class="hb-fill fl${band&&band.estado==='dentro'?' met':''}" style="width:${pct}%"></div></div>
      </div>
      <button type="button" class="hb-btn hb-plus fl" aria-label="Registrar lo que comí" onclick="openFoodLogRoom()">+</button>
    </div>`;
}
// ── LA TIRA DE 3 CHIPS (v504, dirección B «El Compromiso») ────────────────────────────────
// El día tiene UNA promesa (el entreno, en el héroe) y el resto CEDE: agua, pasos y plato dejan
// de ser una tarjeta apilada de tres filas y pasan a una tira de tres chips de una línea.
//
// 🔴 LO QUE NO SE PUEDE PERDER, MEDIDO SOBRE LOS 24 PERFILES REALES (19-ago, últimos 30 días):
//   agua   → 8 personas · 71 días registrados   ← el hábito con más adopción de la app
//   pasos  → 8 personas · 45 días
//   comida → 5 personas ·  7 días (ninguna desde el 13-ago)
// El vaso de agua es HOY un solo toque, y es justo el que más se usa. Un rediseño que lo
// convierta en «abrir, buscar, tocar» le sube el precio al único hábito que pegó — el pecado
// que el estudio de Fitia dejó documentado. Por eso cada chip conserva la acción que ESE hábito
// necesita: el de agua SUMA UN VASO (un toque, igual que antes), el de comida abre la habitación
// del registro (igual que antes) y el de pasos despliega el detalle, que es donde vive su campo
// para escribir el total del celular. Lo demás (corregir −1, la semana en puntos) vive en el
// detalle, a un toque: son correcciones y consulta, no el gesto diario.
function _habitChipHtml(o){
  const bar=_hbPct(o.n,o.goal);
  // `met` se puede forzar porque no todo hábito se cumple llegando a un número: el plato se
  // cumple cayendo DENTRO de su franja (v478), que es una condición de dos lados.
  const met=(o.met===undefined)?bar.met:!!o.met;
  const ic=(typeof aviIcon==='function')?aviIcon(o.icon,19):o.fb;
  return `<button type="button" class="hb-chip ${o.k}${met?' met':''}" onclick="${o.onclick}" aria-label="${esc(o.aria)}">
    <span class="hb-chip-ic" aria-hidden="true">${ic}</span>
    <span class="hb-chip-v">${o.v}</span>
    <span class="hb-chip-l">${esc(o.l)}</span>
    <span class="hb-chip-bar" aria-hidden="true"><i style="width:${bar.pct}%"></i></span>
  </button>`;
}
// 🔻 v507 — EL REGISTRO DE ALIMENTOS BAJA DE SITIO (decisión del PO, 2026-08-20).
// La tira nació con TRES chips (agua · pasos · plato). El plato SALE de la tira y se queda con
// las dos puertas que ya tenía: la fila del detalle, con su «+», y —desde hoy— «Mi nutrición»,
// que es donde el registro tiene sentido. No se borra nada: baja un piso.
// LO QUE SOSTIENE LA DECISIÓN, medido sobre los 24 perfiles reales (últimos 30 días al 19-ago):
//     agua   → 8 personas · 71 días registrados
//     pasos  → 8 personas · 45 días
//     comida → 5 personas ·  7 días, y NADIE desde el 13-ago
// Siete versiones de trabajo (F0-F7) para el hábito con menos adopción de los tres, ocupando un
// tercio de la única tira de «Hoy». El PO eligió bajarlo antes que empujarlo.
// 🔒 Y NO SE PIERDE INFORMACIÓN: el número del día (la franja, los macros) lo sigue diciendo la
// tarjeta del plan `#cn-meals`, que está justo debajo — de hecho el chip y esa tarjeta eran las
// DOS apariciones del mismo plato en la misma pantalla, así que esto cierra también ese
// apilamiento. El camino de UN TOQUE para registrar sigue vivo donde siempre fue más barato:
// «✓ Me lo comí» por comida, en el propio plan (F7).
function _habitStripHtml(client){
  const wGoal=_waterGoalFor(client), wN=waterToday(client.habits);
  const sGoal=STEPS_GOAL_DEFAULT, sN=stepsToday(client.habits);
  const chips=[
    _habitChipHtml({k:'w',icon:'droplet',fb:'💧',n:wN,goal:wGoal,
      v:`${wN}<small>/${wGoal}</small>`, l:'vasos', onclick:'waterTap(1)',
      aria:`Agregar un vaso de agua. Llevas ${wN} de ${wGoal} vasos hoy`}),
    _habitChipHtml({k:'s',icon:'footprints',fb:'👟',n:sN,goal:sGoal,
      v:_fmtSteps(sN), l:`de ${_fmtSteps(sGoal)} pasos`, onclick:"habitsToggle('steps')",
      aria:`Anotar tus pasos. Llevas ${_fmtSteps(sN)} de ${_fmtSteps(sGoal)} pasos hoy`}),
  ];
  return `<div class="hb-strip" role="group" aria-label="Tus hábitos de hoy">${chips.join('')}</div>`;
}
// El detalle se abre y se queda abierto: se guarda por asesorado y SOLO en este aparato
// (`ax_hbopen_<cid>`, fuera de SB_KEYS a propósito — es una preferencia de pantalla, no un dato
// suyo). Quien usa los pasos a diario no puede pagar un toque extra cada día.
function _habitsOpenKey(cid){ return 'ax_hbopen_'+cid; }
function habitsOpen(cid){ try{ return localStorage.getItem(_habitsOpenKey(cid))==='1'; }catch(e){ return false; } }
function habitsToggle(_focus){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const abierto=habitsOpen(c.id);
  try{ localStorage.setItem(_habitsOpenKey(c.id), abierto?'0':'1'); }catch(e){}
  renderHabitsCard(c);
  // «Anotar mis pasos» tiene que dejar el cursor donde se escribe, o el toque no sirvió de nada.
  if(!abierto&&_focus==='steps'){
    const inp=document.querySelector('#cn-habits .hb-num');
    if(inp){ if(inp.scrollIntoView)inp.scrollIntoView({block:'center',behavior:'smooth'}); inp.focus(); }
  }
}
// ── v828 · LA FILA «AGUA, PASOS Y COMIDA» (tanda 4 de la auditoría de experiencia, dibujo aprobado el 20-dic) ──
// Agua y pasos y la comida de hoy van plegados en UNA fila que se abre en el sitio (de 19 activos, el agua la registran 6
// y las comidas 0 en 30 días). Abierta o cerrada se guarda por persona y SOLO en este aparato (`ax_hoyfila_<cid>`, como
// `ax_hbopen_`): quien registra a diario la deja abierta y no paga un toque más cada día. El texto lo arma
// `filaHabitosModelo` (avi-core). Se repinta al final de `renderHabitsCard` (cada vaso o paso anotado se ve en el
// resumen) y en `renderClientToday`, después de la comida.
function _hoyFilaKey(cid){ return 'ax_hoyfila_'+cid; }
function hoyFilaAbierta(cid){ try{ return localStorage.getItem(_hoyFilaKey(cid))==='1'; }catch(e){ return false; } }
function hoyFilaToggle(){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  try{ localStorage.setItem(_hoyFilaKey(c.id), hoyFilaAbierta(c.id)?'0':'1'); }catch(e){}
  renderHoyFila(c);
}
function renderHoyFila(client){
  const el=document.getElementById('cn-habfila'); if(!el)return;
  const H=document.getElementById('cn-habits'), M=document.getElementById('cn-meals');
  const conH=!!(H&&H.innerHTML.trim()), conM=!!(M&&M.innerHTML.trim());
  let kcal='';
  if(client&&conM){ try{ const ph=_nutPlanHoy(client); const k=ph&&ph.plan&&ph.plan.target&&ph.plan.target.kcal; if(k)kcal=fmtMiles(k); }catch(e){} }
  const m=(client&&typeof filaHabitosModelo==='function')?filaHabitosModelo({habitos:conH,comida:conM,
    agua:waterToday(client.habits),meta:_waterGoalFor(client),pasos:_fmtSteps(stepsToday(client.habits)),kcal}):null;
  const abierta=!m||hoyFilaAbierta(client.id);
  [H,M].forEach(e=>{ if(e)e.classList.toggle('hoy-plegado',!abierta); });
  if(!m){ el.innerHTML=''; return; }
  el.innerHTML=`<button type="button" class="hoy-fila" onclick="hoyFilaToggle()" aria-expanded="${abierta?'true':'false'}" aria-controls="cn-habits cn-meals">
    <span class="hoy-fila-ic" aria-hidden="true">${typeof aviIcon==='function'?aviIcon('droplet',20):'💧'}</span>
    <span class="hoy-fila-tx"><b>${esc(m.titulo)}</b><small>${esc(m.resumen)}</small></span>
    <span class="hoy-fila-chev" aria-hidden="true">›</span>
  </button>`;
}
function renderHabitsCard(client){
  const el=document.getElementById('cn-habits'); if(!el)return;
  if(!client){ el.innerHTML=''; return; }
  // El registro es PREMIUM (decisión del PO): al tier libre no se le muestra ni el bloque, para
  // no ofrecerle una puerta que no puede abrir.
  const conComida=!(typeof premiumLocked==='function'&&premiumLocked(client));
  const abierto=habitsOpen(client.id);
  el.innerHTML=`${_habitStripHtml(client)}
    <button type="button" class="hb-more" onclick="habitsToggle()" aria-expanded="${abierto?'true':'false'}">
      ${abierto?'Ocultar el detalle':'Ver el detalle de mis hábitos'}
      <span class="hb-more-chev${abierto?' up':''}" aria-hidden="true">${typeof aviIcon==='function'?aviIcon('tridown',11):'▾'}</span>
    </button>
    ${abierto?`<div class="hb-card" role="group" aria-label="Tus hábitos de hoy, en detalle">
      ${_waterBlockHtml(client)}
      ${_stepsBlockHtml(client)}
      ${conComida?_foodLogBlockHtml(client):''}
    </div>`:''}`;
  renderHoyFila(client);
}
// ── La habitación del registro ────────────────────────────────────────────────
// Estado de la vista, NO de los datos (los datos viven en client.foodlog).
let _flView={modo:'dia',meal:'desayuno',q:'',offset:0,sel:null};
function openFoodLogRoom(meal){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c)return;
  if(typeof premiumLocked==='function'&&premiumLocked(c))return;
  _flScanStop();
  _flView={modo:'dia',meal:meal||_flView.meal||'desayuno',q:'',offset:0,sel:null,ean:'',err:'',errores:{},aviso:null,base:'porcion',draft:null};
  const room=document.getElementById('foodlog-room'); if(!room)return;
  renderFoodLogRoom();
  const body=document.getElementById('flroom-body'); if(body)body.scrollTop=0;
  _roomFront(room); _syncRoomBodyClass();
  foodCatalogLoad().then(()=>{ if(_flView.modo==='buscar')renderFoodLogRoom(); });
}
function closeFoodLogRoom(){
  _flScanStop();   // 🔒 salir de la habitación apaga la cámara — incluido el botón «‹ Volver»
  const room=document.getElementById('foodlog-room');
  if(room)room.classList.remove('on');
  _syncRoomBodyClass();
}
// El asesorado tiene que SABER que su coach ve el detalle antes de escribir nada. Decisión del
// PO (§9.2): la protección es la transparencia, no esconder el dato. La aceptación viaja en su
// perfil (sincroniza), no en una clave suelta del teléfono.
function _flAvisoHtml(c){
  // En SU PROPIO entrenamiento el coach es el dueño del dato: decirle «lo ve tu coach» no tiene
  // sentido y suena a que alguien más lo está mirando. Mismo patrón que el resto de COACH_SELF.
  const propio=(typeof COACH_SELF!=='undefined'&&COACH_SELF);
  const cuerpo=propio
    ? `Este es <b>tu propio registro</b>: lo que anotes aquí es tuyo y nadie más lo ve. Sirve para llevar la cuenta de tu día contra tu plan.<br><br>Puedes dejar de registrar cuando quieras.`
    : `Lo que registres aquí <b>lo ve tu coach</b>, con el detalle de cada comida. Es justamente para que pueda ayudarte: sin ver qué comiste, un «no cumpliste» no le dice si fue el pan de la noche o que te saltaste el desayuno.<br><br>Puedes dejar de registrar cuando quieras.`;
  return `<div style="background:var(--bll);border-left:3px solid var(--bl);border-radius:var(--rsm);padding:14px;margin-bottom:14px">
    <div style="font-size:14px;font-weight:800;color:var(--blt);margin-bottom:6px">Antes de empezar</div>
    <div style="font-size:13px;line-height:1.6;color:var(--blt)">${cuerpo}</div>
    <button class="btn bp bsm" style="width:100%;margin-top:12px" onclick="flAceptarAviso()">${propio?'Empezar a registrar':'Entendido, quiero registrar'}</button>
  </div>`;
}
function flAceptarAviso(){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c)return;
  c.foodlogOk=new Date().toISOString();
  sv('ax_c',DB.clients);
  renderFoodLogRoom();
}
// Cada contador lleva el MISMO código de color de macros que el resto de la app (kcal verde,
// proteína azul, carbos dorado, grasa naranja) y la clase compartida `.nutri-card`. Antes eran
// texto negro sobre el fondo de la página con una rayita verde de 3 px: los cuatro iguales, sin
// relación con la barra de macros que el asesorado acaba de ver en su plan, y sin despegarse del
// papel. Es la misma causa que la habitación de nutrición — sin rango tonal no hay pantalla, hay
// hoja. `--nc` alimenta el filo superior; el tinte de fondo lo da el par `--*l`.
const _FL_MACRO_COL = {
  kcal:   ['--gl', '--gt'],
  prot:   ['--bll', '--blt'],
  carbs:  ['--yll', '--ylt'],
  grasas: ['--orl', '--ort'],
};
function _flMacroChip(et,o,unidad){
  const pct=o.pct==null?null:Math.min(100,o.pct);
  const [bg,col]=_FL_MACRO_COL[et]||['--bg','--t1'];
  // Pasarse es una señal distinta a ir corto: ahí el color lo dice el estado, no el macro.
  const barra=o.pct>110?'var(--or)':`var(${col})`;
  return `<div class="nutri-card" style="--nc:var(${col});flex:1;min-width:0;text-align:center;background:var(${bg});border-radius:var(--r);padding:10px 4px 9px">
    <div style="font-size:15px;font-weight:800;color:var(${col})">${et==='kcal'?Math.round(o.hecho||0):o.hecho}${unidad}</div>
    <div style="font-size:10px;color:var(--t2)">${et}${o.meta?' de '+o.meta+unidad:''}</div>
    ${pct==null?'':`<div style="height:3px;background:color-mix(in srgb,var(${col}) 20%,transparent);border-radius:2px;margin-top:5px;overflow:hidden"><div style="height:100%;width:${pct}%;background:${barra}"></div></div>`}
  </div>`;
}
const _FL_VISTAS={buscar:_flBuscarHtml,escanear:_flEscanearHtml,buscando:_flBuscandoHtml,nuevo:_flNuevoHtml};
function renderFoodLogRoom(){
  const body=document.getElementById('flroom-body'); if(!body)return;
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c){body.innerHTML='';return;}
  if(!c.foodlogOk){ body.innerHTML=_flAvisoHtml(c)+'<div style="height:30px"></div>'; return; }
  const vista=_FL_VISTAS[_flView.modo]||_flDiaHtml;
  body.innerHTML=vista(c)+'<div style="height:40px"></div>';
  // 🔴 El `<video>` se destruye en cada repintado (todo esto es `innerHTML`), así que el stream
  // se re-engancha DESPUÉS de pintar. Sin esto, cualquier re-render deja la cámara encendida
  // detrás de un recuadro negro: prendida y sin servir para nada.
  if(_flView.modo==='escanear'&&_flScan.stream){
    const v=document.getElementById('fl-video');
    if(v&&v.srcObject!==_flScan.stream){ v.srcObject=_flScan.stream; v.play().catch(()=>{}); }
  }
}
// ── LA SEMANA EN UNA FILA (patrón 3 del estudio) ─────────────────────────────
// AVI ya calculaba esto para la ficha del coach y el asesorado nunca lo veía. Una sola fila de
// 7 días dice de un vistazo si esto es un hábito o un día suelto — que es la pregunta que la
// persona se hace y que un número de HOY no puede responder.
// 🔴 Un día sin registrar NO es «comió cero»: es «no sabemos», y se pinta distinto (hueco, no
// fallo). Es la misma regla que ya protege el promedio del coach de mentir.
const _FL_DIA_INI=['D','L','M','M','J','V','S'];
// El vocabulario de estados vive en avi-core (`FL_ESTADO_UI`): el coach lee EL MISMO, y así su
// fila y esta no pueden separarse. Aquí solo se elige la SEGUNDA persona (ella lee sobre sí
// misma). Los colores no cambian ni un token respecto de v478.
const _FL_ESTADO=(function(){
  const src=(typeof FL_ESTADO_UI==='object'&&FL_ESTADO_UI)?FL_ESTADO_UI:{
    dentro:{bg:'--gl',fg:'--gt',tu:'en tu franja'},
    bajo:{bg:'--bll',fg:'--blt',tu:'por debajo'},
    alto:{bg:'--orl',fg:'--ort',tu:'por encima'},
    sinmeta:{bg:'--bg',fg:'--t2',tu:'registrado'},
    vacio:{bg:'--bg',fg:'--t3',tu:'sin registrar'},
  };
  const o={}; Object.keys(src).forEach(k=>{ o[k]={bg:src[k].bg,fg:src[k].fg,t:src[k].tu}; });
  return o;
})();
function _foodLogTargetsSemana(clientId){
  const sem=_nutSemanaDe(clientId); if(!sem)return null;
  const m={}; (sem.days||[]).forEach(d=>{ m[d.dayIndex]=d.target; });
  return m;
}
function _flSemanaHtml(c){
  if(typeof foodLogWeekStates!=='function')return '';
  const dias=foodLogWeekStates(c.foodlog,_foodLogTargetsSemana(c.id),new Date(),7);
  // Si no hay NADA registrado en la semana, la fila sería siete huecos: no se pinta (la
  // pantalla ya dice qué hacer, y una fila vacía solo ocupa sitio el primer día).
  if(!dias.some(d=>d.n>0))return '';
  const enFranja=dias.filter(d=>d.estado==='dentro').length;
  const conReg=dias.filter(d=>d.n>0).length;
  const celdas=dias.map((d,i)=>{
    const e=_FL_ESTADO[d.estado]||_FL_ESTADO.vacio;
    const hoy=i===dias.length-1;
    const marca=d.estado==='dentro'?'✓':(d.n>0?'·':'');
    return `<div style="flex:1;min-width:0;text-align:center">
      <div style="font-size:10px;color:var(--t2);margin-bottom:3px">${_FL_DIA_INI[d.dayIndex]}</div>
      <div style="height:26px;border-radius:var(--rsm);background:var(${e.bg});color:var(${e.fg});
        display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;
        ${hoy?'box-shadow:0 0 0 2px var(--g2)':'border:1px solid var(--br)'}"
        title="${esc(d.day)} · ${e.t}">${marca}</div>
    </div>`;
  }).join('');
  return `<div class="card" style="padding:10px 12px;margin-bottom:10px">
    <div style="font-size:11.5px;color:var(--t2);margin-bottom:7px">Tu semana · <b style="color:var(--t1)">${enFranja} de ${conReg}</b> ${conReg===1?'día registrado te quedó':'días registrados te quedaron'} en tu franja</div>
    <div style="display:flex;gap:4px">${celdas}</div>
  </div>`;
}
function _flDiaHtml(c){
  const hoy=foodLogDay(c.foodlog);
  const tot=foodLogTotals(hoy);
  const pr=foodLogProgress(tot,_foodLogTargetHoy(c.id));
  // HÉROE: era la ÚNICA habitación que abría sin ninguno — pasaba de la barra directo a una fila
  // de números sueltos. Mismo héroe de marca que las demás (decisión del PO, 2026-08-08), con el
  // resumen del día dentro: lo primero que alguien quiere saber al abrir esto es cuánto le queda.
  // 🔴 `falta` — NO se recalcula aquí. La función pura ya lo da redondeado, y al restarlo a mano
  // salía la resta en coma flotante de un número con decimal: el PO vio «Te quedan
  // 36.799999999999955 kcal». Nunca se rehace fuera un cálculo que la función pura ya expone:
  // se rehace peor. Y en kcal se redondea a entero, que medias calorías no existen.
  // Desde v478 la referencia es la FRANJA, no la cifra exacta: se dice lo que falta para ENTRAR
  // en ella. Exigir el número al gramo es exigir lo que ni el propio plato clava.
  const _band=(typeof foodLogBandFor==='function')?foodLogBandFor(pr.kcal.meta,pr.kcal.hecho):null;
  const _sub=tot.n===0
    ? (_band?`Hoy te toca entre <b>${fmtMiles(_band.lo)}</b> y <b>${fmtMiles(_band.hi)}</b> kcal`:'Todavía no has anotado nada hoy')
    : (_band
        ? (_band.estado==='dentro' ? `✓ Vas en tu franja de hoy (<b>${fmtMiles(_band.lo)}</b>-<b>${fmtMiles(_band.hi)}</b> kcal)`
          : _band.estado==='bajo' ? `Te quedan <b>${fmtMiles(_band.falta)}</b> kcal para tu franja de hoy`
          : `Vas <b>${fmtMiles(_band.sobra)}</b> kcal por encima de tu franja de hoy`)
        : `${tot.n} ${tot.n===1?'alimento anotado':'alimentos anotados'} hoy`);
  let html=`<div class="sroom-hero exroom-hero" style="margin-bottom:14px">
      <div class="sroom-hero-txt">
        <div class="sroom-title">Comida de hoy</div>
        <div class="sroom-hero-feel">${_sub}</div>
      </div>
    </div>
    ${_flSemanaHtml(c)}
    <div style="display:flex;gap:6px;margin-bottom:6px">
      ${_flMacroChip('kcal',pr.kcal,'')}${_flMacroChip('prot',pr.p,'g')}${_flMacroChip('carbs',pr.c,'g')}${_flMacroChip('grasas',pr.f,'g')}
    </div>`;
  if(pr.parcial)html+=`<div style="font-size:11.5px;color:var(--t2);margin-bottom:10px">Alguno de estos alimentos no trae todos sus datos, así que el total va incompleto.</div>`;
  else html+=`<div style="height:8px"></div>`;
  // F7 — el plan de hoy, para poder ofrecer «me comí lo del plan» justo donde está el hueco.
  const _ph=(typeof _nutPlanHoy==='function')?_nutPlanHoy(c):null;
  const _plan=_ph&&_ph.plan;
  FOODLOG_MEALS.forEach((m,mi)=>{
    const items=hoy.filter(e=>e.meal===m);
    const kc=Math.round(items.reduce((a,e)=>a+(parseFloat(e.kcal)||0),0));
    const pm=_plan&&_plan.meals[mi];
    const marcada=typeof foodLogPlanMealDone==='function'&&foodLogPlanMealDone(c.foodlog,mi);
    html+=`<div style="margin-bottom:14px">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
        <div style="font-size:13px;font-weight:800;color:var(--t1)">${FOODLOG_MEAL_LABEL[m]}${items.length?` <span style="font-weight:600;color:var(--t2)">· ${fmtMiles(kc)} kcal</span>`:''}</div>
        <button class="btn bp bsm" style="min-height:34px;padding:0 13px;flex-shrink:0" onclick="flBuscar('${m}')">+ Agregar</button>
      </div>`;
    // El plan se ofrece SOLO si no está ya marcado. Deshacer se hace desde la tarjeta de «Hoy» o
    // quitando las entradas una a una con su ✕ — igual que cualquier otra entrada.
    const ofrecePlan=pm&&!marcada&&pm.items&&pm.items.length;
    if(!items.length){
      // Un hueco no se pinta como un bloque más: se marca con un borde punteado, que se lee como
      // «acá falta algo» y no como una tarjeta vacía. Y `--t2`, no `--t3`: se repite hasta 3 veces
      // en la pantalla y era de lo más apagado que había.
      // Y si hay plan para esa comida, el hueco deja de ser un cartel y pasa a ser una ACCIÓN: lo
      // que la app ya sabe que le tocaba comer, a un toque de quedar registrado.
      html+=ofrecePlan
        ? `<div style="padding:10px 12px;border:1px dashed var(--br2);border-radius:var(--rsm)">
            <div style="font-size:11px;font-weight:800;color:var(--gt);text-transform:uppercase;letter-spacing:.3px;margin-bottom:3px">Tu plan</div>
            <div style="font-size:12.5px;color:var(--t2);line-height:1.5;margin-bottom:9px">${pm.items.map(it=>`${esc(it.name)} <b style="color:var(--t1)">${esc(it.text)}</b>`).join(' + ')}${pm.acomp&&pm.acomp.length?`<div style="font-size:11px;color:var(--t2);margin-top:2px">con ${esc(pm.acomp.join(', ').toLowerCase())}</div>`:''}</div>
            <button type="button" class="btn bp bsm" style="width:100%;min-height:38px" onclick="flTogglePlanMeal(${mi})">✓ Me comí esto</button>
          </div>`
        : `<div style="font-size:12px;color:var(--t2);padding:9px 10px;border:1px dashed var(--br2);border-radius:var(--rsm)">Sin registrar</div>`;
    }else{
      if(ofrecePlan)html+=`<button type="button" class="btn bg bsm" style="width:100%;min-height:36px;margin-bottom:6px" onclick="flTogglePlanMeal(${mi})">✓ Agregar también lo del plan</button>`;
      items.forEach(e=>{
        html+=`<div style="display:flex;align-items:center;gap:10px;padding:9px 10px;background:var(--w);border:1px solid var(--br);border-radius:var(--rsm);margin-bottom:6px">
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;color:var(--t1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(e.name||'Alimento')}</div>
            <div style="font-size:11px;color:var(--t2)">${e.g} g · ${e.kcal==null?'sin datos':e.kcal+' kcal'}${(typeof foodLogIsPlanEntry==='function'&&foodLogIsPlanEntry(e))?' · <span style="color:var(--gt)">de tu plan</span>':''}</div>
          </div>
          <button class="btn bg bsm" style="min-height:34px;min-width:38px;padding:0 10px" aria-label="Quitar ${esc(e.name||'alimento')}" onclick="flQuitar('${escJs(e.id)}')">✕</button>
        </div>`;
      });
    }
    html+=`</div>`;
  });
  return html;
}
function _flBuscarHtml(c){
  const cat=_foodCat||[];
  const r=foodSearch(cat,_flView.q,{limit:FOOD_PAGE,offset:0});
  // Cuando el vacío ya trae su propia salida al escáner, este botón sobra: dos botones que hacen
  // LO MISMO en la misma pantalla reparten la atención y ninguno se lee como el camino a seguir
  // (la misma razón por la que el criterio de «no repetir» va en la SALIDA, v594).
  const sinResultados=cat.length&&!_flView.sel&&!r.total;
  let html=`<div style="margin-bottom:12px">
      <button class="btn bg bsm" style="margin-bottom:10px" onclick="flVolverDia()">‹ ${FOODLOG_MEAL_LABEL[_flView.meal]}</button>
      <input class="inp" id="fl-q" type="search" inputmode="search" placeholder="Busca un alimento (arroz, huevo, lulo…)"
        value="${esc(_flView.q)}" aria-label="Buscar alimento" oninput="flQ(this.value)">
      ${sinResultados?'':`<button class="btn bg" style="width:100%;margin-top:8px" onclick="flEscanear()">📷 Escanear un empaque</button>`}
    </div>`;
  if(!cat.length)return html+`<div class="empty" style="padding:24px"><div class="etxt">Cargando alimentos…</div></div>`;
  if(_flView.sel)return html+_flCantidadHtml(_flView.sel);
  // 🔴 «PRUEBA CON OTRO NOMBRE» ES UN CALLEJÓN SIN SALIDA PARA UN PRODUCTO DE MARCA.
  // La lista son alimentos BASE (USDA + TCAC del ICBF): una bebida de proteína del D1 no va a
  // estar ahí por más que se cambie el nombre. El camino para agregarla existe desde el 10-ago
  // (escanear el empaque o teclear el código) y estaba a un botón de distancia arriba —
  // pero **el mensaje que sale justo en el momento de no encontrarlo no lo mencionaba**, así
  // que la persona reintenta nombres, se rinde y concluye que la app no puede.
  // Medido el 10-sep-2026: `food_barcodes` tiene **0 filas en toda la historia de la app** con la
  // función desplegada hace un mes — y el primero en chocarse con la pared fue el propio PO.
  // El vacío ahora DICE por qué no está y ofrece la salida real como acción principal.
  if(!r.total)return html+`<div class="empty" style="padding:24px">
      <div class="etxt">No encontramos «${esc((_flView.q||'').slice(0,40))}»</div>
      <div class="esub" style="line-height:1.55;max-width:34ch;margin:0 auto">La lista tiene ${cat.length} alimentos base: arroz, huevo, pollo, lulo. <b>Si es un producto de marca</b> —una bebida, una barra, un yogur— no va a estar aquí por más que cambies el nombre.</div>
      <button class="btn bp" style="width:100%;margin-top:14px" onclick="flEscanear()">📷 Cópialo del empaque</button>
      <div style="font-size:11.5px;color:var(--t3);margin-top:8px">Escaneas el código o escribes los números. Queda para todos y lo usas de una.</div>
    </div>`;
  html+=`<div style="font-size:11px;color:var(--t3);margin-bottom:8px">${r.total} resultado${r.total!==1?'s':''}${r.hayMas?' · mostrando los primeros '+r.items.length:''}</div>`;
  r.items.forEach(f=>{
    html+=`<button type="button" style="display:block;width:100%;text-align:left;padding:10px 12px;background:var(--w);border:1px solid var(--br);border-radius:var(--rsm);margin-bottom:6px;cursor:pointer" onclick="flElegir('${escJs(f.id)}')">
      <div style="font-size:13px;color:var(--t1);font-weight:600">${esc(f.name)}${_flSinVerificarHtml(f)}</div>
      <div style="font-size:11px;color:var(--t2)">${f.kcal==null?'sin datos':f.kcal+' kcal por 100 g'}${f.un?` · ${esc(f.un.label)} ${f.un.g} g`:''}</div>
    </button>`;
  });
  return html;
}
function _flCantidadHtml(f){
  const un=f.un&&f.un.g>0?f.un:null;
  return `<div style="background:var(--w);border:1px solid var(--br);border-radius:var(--r);padding:14px">
    <div style="font-size:15px;font-weight:800;color:var(--t1);margin-bottom:2px">${esc(f.name)}${_flSinVerificarHtml(f)}</div>
    <div style="font-size:11.5px;color:var(--t2);margin-bottom:12px">${f.kcal==null?'sin datos':f.kcal+' kcal por 100 g'}</div>
    ${f.src==='bc'&&!f.verified?`<div style="font-size:11.5px;line-height:1.5;color:var(--t2);background:var(--surface,var(--bg));border-radius:var(--rsm);padding:8px 10px;margin-bottom:12px">Estos datos los copió del empaque otra persona y tu coach todavía no los ha revisado.</div>`:''}
    ${un?`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">
      ${[0.5,1,2].map(n=>`<button class="btn bg bsm" onclick="flGuardar('${escJs(f.id)}',${Math.round(un.g*n)})">${n===0.5?'½':n} ${esc(un.label)} · ${Math.round(un.g*n)} g</button>`).join('')}
    </div>`:''}
    <label class="ilbl">O escribe los gramos</label>
    <div style="display:flex;gap:8px;align-items:center">
      <input class="inp" id="fl-g" type="number" inputmode="numeric" min="1" max="${FOODLOG_MAX_G}" placeholder="Ej: 150" style="flex:1">
      <button class="btn bp" onclick="flGuardarInput('${escJs(f.id)}')">Agregar</button>
    </div>
    <button class="btn bg bsm" style="width:100%;margin-top:10px" onclick="flCancelarSel()">Elegir otro alimento</button>
  </div>`;
}
// ── F5 · las tres vistas del escáner ──────────────────────────────────────────
// Marca de «esto lo aportó alguien y nadie lo ha revisado». Va en TODAS las superficies donde
// aparece un alimento escaneado (lista de resultados y pantalla de cantidad): un dato sin
// revisar que se ve igual que uno verificado es peor que no tenerlo — la yuca «cocida» con los
// valores de la cruda cuadraba perfecto consigo misma y el motor recetaba 22% de menos.
function _flSinVerificarHtml(f){
  if(!f||f.src!=='bc'||f.verified)return '';
  return `<span style="display:inline-block;font-size:10px;font-weight:800;color:var(--ort);background:var(--orl);border-radius:99px;padding:1px 7px;margin-left:6px;vertical-align:middle">sin revisar</span>`;
}
function _flVolverBuscarHtml(){
  return `<button class="btn bg bsm" style="margin-bottom:12px" onclick="flSalirEscaner()">‹ Buscar alimento</button>`;
}
function _flEscanearHtml(){
  const m=_flScan.motivo;
  // Cuando la cámara no se puede usar se dice POR QUÉ y qué hacer. Nunca un botón que no
  // responde: eso se lee como que la app está rota, y la persona no vuelve a intentarlo.
  const excusa=m==='soporte'
      ? 'Tu navegador no puede leer códigos con la cámara (le pasa al Safari del iPhone). Escribe los números y funciona igual.'
    :m==='permiso'
      ? 'No nos diste permiso para usar la cámara. Puedes dárselo desde los ajustes del navegador, o escribir los números del código.'
    :m==='camara'
      ? 'No pudimos encender la cámara. Escribe los números del código y seguimos.'
    :null;
  let html=_flVolverBuscarHtml();
  if(!excusa&&_flScan.stream){
    html+=`<div style="position:relative;border-radius:var(--r);overflow:hidden;background:#000;margin-bottom:10px">
      <video id="fl-video" playsinline muted autoplay style="width:100%;display:block;max-height:46vh;object-fit:cover"></video>
      <div aria-hidden="true" style="position:absolute;inset:18% 8%;border:2px solid rgba(255,255,255,.9);border-radius:10px;box-shadow:0 0 0 999px rgba(0,0,0,.28)"></div>
    </div>
    <div style="font-size:13px;color:var(--t2);text-align:center;margin-bottom:14px" aria-live="polite">Apunta al código de barras del empaque</div>`;
  }else if(!excusa){
    html+=`<div class="empty" style="padding:24px"><div class="etxt">Encendiendo la cámara…</div><div class="esub">Si te pregunta, dale permiso para usarla.</div></div>`;
  }else{
    html+=`<div style="background:var(--bll);border-left:3px solid var(--bl);border-radius:var(--rsm);padding:12px 14px;margin-bottom:14px;font-size:13px;line-height:1.55;color:var(--blt)">${esc(excusa)}</div>`;
  }
  if(_flView.err)html+=`<div style="background:var(--orl);border-left:3px solid var(--or);border-radius:var(--rsm);padding:12px 14px;margin-bottom:14px;font-size:13px;line-height:1.55;color:var(--ort)">${esc(_flView.err)}</div>`;
  html+=`<label class="ilbl" for="fl-ean">O escribe los números que están debajo del código</label>
    <div style="display:flex;gap:8px;align-items:center">
      <input class="inp" id="fl-ean" type="text" inputmode="numeric" autocomplete="off" placeholder="Ej: 7702001008926" style="flex:1" value="${esc(_flView.ean||'')}">
      <button class="btn bp" onclick="flBuscarEan(document.getElementById('fl-ean').value)">Buscar</button>
    </div>`;
  return html;
}
function _flBuscandoHtml(){
  return _flVolverBuscarHtml()+`<div class="empty" style="padding:28px"><div class="etxt">Buscando ese producto…</div><div class="esub">Miramos si alguien ya lo agregó.</div></div>`;
}
function _flNuevoHtml(){
  const e=_flView.errores||{}, d=_flView.draft||{};
  const porcion=_flView.base==='porcion';
  const v=(k,def)=>esc(d[k]==null?(def==null?'':def):d[k]);
  const err=k=>e[k]?`<div style="font-size:11.5px;color:var(--ort);margin-top:4px">${esc(e[k])}</div>`:'';
  const num=(id,k,ph,lbl)=>`<div style="flex:1;min-width:96px">
      <label class="ilbl" for="${id}">${lbl}</label>
      <input class="inp" id="${id}" type="number" inputmode="decimal" step="0.1" min="0" placeholder="${ph}" value="${v(k)}">
      ${err(k)}</div>`;
  const tab=(base,txt)=>`<button type="button" class="btn ${_flView.base===base?'bp':'bg'} bsm" style="flex:1" onclick="flBase('${base}')" aria-pressed="${_flView.base===base}">${txt}</button>`;
  return _flVolverBuscarHtml()+`
    <div style="background:var(--gl);border-left:3px solid var(--g);border-radius:var(--rsm);padding:12px 14px;margin-bottom:14px">
      <div style="font-size:14px;font-weight:800;color:var(--gt);margin-bottom:4px">Este producto todavía no está</div>
      <div style="font-size:13px;line-height:1.55;color:var(--gt)">Cópiale los datos a la tabla nutricional del empaque y queda para todos: nadie más va a tener que escribirlo.</div>
      <div style="font-size:11.5px;color:var(--t2);margin-top:8px">Código: <b>${esc(_flView.ean||'')}</b></div>
    </div>
    ${e._red?`<div style="background:var(--orl);border-left:3px solid var(--or);border-radius:var(--rsm);padding:12px 14px;margin-bottom:14px;font-size:13px;color:var(--ort)">${esc(e._red)}</div>`:''}
    <label class="ilbl" for="bc-name">¿Qué es?</label>
    <input class="inp" id="bc-name" type="text" placeholder="Ej: Yogur griego natural" value="${v('name')}">${err('name')}
    <label class="ilbl" for="bc-brand" style="margin-top:10px">Marca <span style="font-weight:600;color:var(--t3)">(si quieres)</span></label>
    <input class="inp" id="bc-brand" type="text" placeholder="Ej: Alpina" value="${v('brand')}">${err('brand')}

    <div style="margin-top:16px;font-size:13px;font-weight:800;color:var(--t1)">Los números del empaque, ¿de qué cantidad hablan?</div>
    <div style="font-size:11.5px;color:var(--t2);margin:3px 0 8px">Mira arriba de la tabla: casi siempre dice «por porción».</div>
    <div style="display:flex;gap:6px;margin-bottom:${porcion?'10px':'14px'}">${tab('porcion','Por porción')}${tab('g100','Por 100 g')}</div>
    ${porcion?`<div style="margin-bottom:14px">
      <label class="ilbl" for="bc-porcion">¿De cuántos gramos es esa porción?</label>
      <input class="inp" id="bc-porcion" type="number" inputmode="decimal" step="0.1" min="1" placeholder="Ej: 30" value="${v('porcionG')}">
      ${err('porcionG')}</div>`:''}
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      ${num('bc-kcal','kcal','Ej: 120','Calorías')}
      ${num('bc-p','p','Ej: 8','Proteína (g)')}
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
      ${num('bc-c','c','Ej: 25','Carbohidratos (g)')}
      ${num('bc-f','f','Ej: 3','Grasa (g)')}
    </div>
    ${e.suma?`<div style="font-size:12px;color:var(--ort);background:var(--orl);border-radius:var(--rsm);padding:10px 12px;margin-top:10px">${esc(e.suma)}</div>`:''}
    ${_flView.aviso?`<div style="font-size:12px;color:var(--ylt);background:var(--yll);border-radius:var(--rsm);padding:10px 12px;margin-top:10px">${esc(_flView.aviso)}</div>`:''}
    ${porcion?'':`<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
      <div style="flex:2;min-width:140px"><label class="ilbl" for="bc-unlabel">Medida casera <span style="font-weight:600;color:var(--t3)">(opcional)</span></label>
        <input class="inp" id="bc-unlabel" type="text" placeholder="Ej: tarrina" value="${v('un_label')}">${err('un_label')}</div>
      <div style="flex:1;min-width:96px"><label class="ilbl" for="bc-ung">¿Cuánto pesa?</label>
        <input class="inp" id="bc-ung" type="number" inputmode="decimal" step="0.1" min="1" placeholder="g" value="${v('un_g')}">${err('un_g')}</div>
    </div>`}
    <button class="btn bp" id="bc-save" style="width:100%;margin-top:16px" onclick="flGuardarProducto()">Guardar y agregar</button>
    <div style="font-size:11.5px;color:var(--t3);text-align:center;margin-top:8px">Tu coach lo revisa después. Mientras tanto ya lo puedes usar.</div>`;
}
function flBuscar(meal){ _flView.modo='buscar'; _flView.meal=meal||_flView.meal; _flView.q=''; _flView.sel=null; renderFoodLogRoom(); foodCatalogLoad().then(()=>renderFoodLogRoom()); }
function flVolverDia(){ _flView.modo='dia'; _flView.sel=null; renderFoodLogRoom(); }
function flCancelarSel(){ _flView.sel=null; renderFoodLogRoom(); }
function flQ(v){
  _flView.q=v||'';
  const foco=document.activeElement===document.getElementById('fl-q');
  renderFoodLogRoom();
  if(foco){ const i=document.getElementById('fl-q'); if(i){ i.focus(); i.setSelectionRange(i.value.length,i.value.length); } }
}
function flElegir(id){
  const f=(_foodCat||[]).find(x=>x.id===id); if(!f)return;
  _flView.sel=f; renderFoodLogRoom();
}
function flGuardarInput(id){
  const i=document.getElementById('fl-g');
  flGuardar(id,i?i.value:0);
}
function flGuardar(id,gramos){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c)return;
  const f=(_foodCat||[]).find(x=>x.id===id); if(!f)return;
  const e=foodLogEntry(f,gramos,_flView.meal);
  if(!e){ toast('Escribe cuántos gramos comiste'); return; }
  c.foodlog=foodLogAdd(c.foodlog,e);
  sv('ax_c',DB.clients);
  _flView.modo='dia'; _flView.sel=null; _flView.q='';
  renderFoodLogRoom(); renderHabitsCard(c);
  if(navigator.vibrate)navigator.vibrate(15);
  toast('🍽️ '+f.name+' agregado');
}
function flQuitar(entryId){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c)return;
  c.foodlog=foodLogRemove(c.foodlog,habitDayKey(),entryId);
  sv('ax_c',DB.clients);
  renderFoodLogRoom(); renderHabitsCard(c);
}
// ── F7 · MARCAR EL PLAN COMO COMIDO ──────────────────────────────────────────
// Un toque por comida, en vez de buscar y teclear 3-4 alimentos que la app ACABA de dictarle.
// La cuenta la hace `avi-core` (puro y testeado); aquí solo se decide y se repinta.
function flTogglePlanMeal(idx){
  const c=(DB.clients||[]).find(x=>x.id===CUR.clientId); if(!c)return;
  if(typeof premiumLocked==='function'&&premiumLocked(c))return;
  if(typeof foodLogMarkPlanMeal!=='function')return;
  // 🔒 Marcar el plan ES registrar. Quien no ha leído todavía que su coach ve el detalle no puede
  // saltarse ese aviso por la puerta de al lado — lo llevamos a la habitación, que es donde vive.
  if(!c.foodlogOk){ openFoodLogRoom(FOODLOG_MEALS[idx]); return; }
  const ph=_nutPlanHoy(c); const plan=ph&&ph.plan; if(!plan)return;
  const hecho=foodLogPlanMealDone(c.foodlog,idx);
  const m=plan.meals[idx];
  c.foodlog=hecho?foodLogUnmarkPlanMeal(c.foodlog,idx):foodLogMarkPlanMeal(c.foodlog,plan,idx);
  sv('ax_c',DB.clients);
  // Las DOS superficies que muestran esto se repintan juntas, siempre: la tarjeta del plan, el
  // bloque de hábitos y —si está abierta— la habitación del registro.
  renderMealsToday(c); renderHabitsCard(c);
  const room=document.getElementById('foodlog-room');
  if(room&&room.classList.contains('on'))renderFoodLogRoom();
  if(navigator.vibrate)navigator.vibrate(15);
  if(typeof toast==='function')toast(hecho?'Listo, lo quité':'🍽️ '+(m&&m.name?m.name:'Comida')+' registrado');
}

// ══════════════════════════════════════════════════════════════════════
// F5 · ESCÁNER DE CÓDIGOS DE BARRAS — lo que toca cámara, red y DOM
// ──────────────────────────────────────────────────────────────────────
// Pedido del PO (2026-08-10): «que cualquier usuario pueda escanear cualquier alimento y ese
// quede guardado en nuestra base de datos, y así no tener que estar escaneando siempre».
// La parte que se puede decidir sin cámara vive PURA en avi-core (`barcodeDraft`, `eanValid`,
// `labelPer100`, `foodFromBarcode`); aquí va lo demás.
//
// 🔴 CERO DEPENDENCIAS: `BarcodeDetector` es NATIVO del navegador (Chrome/Android). No entra
// ninguna librería de lectura de códigos — la restricción del proyecto no se negocia por una
// feature. En iOS Safari NO existe: ahí se teclea el número, y se dice POR QUÉ, sin fingir que
// el botón está roto.
// 🔴 EL CATÁLOGO ESCANEADO ES PÚBLICO Y NO ES DATO PERSONAL: son empaques. Por eso su caché
// local (`ax_bccache`) NO va en SB_KEYS — no es del usuario, es del catálogo, y sincronizarlo
// haría que el yogur de uno viajara en la fila de datos personales de otro.

const BC_CACHE_KEY='ax_bccache';
const BC_CACHE_MAX=200;      // lo que una persona escanea de verdad son sus 20-30 de siempre
let _bcCache=null;

// Caché de lo YA visto en este teléfono. No es un lujo: es lo que hace que el yogur de todos los
// días aparezca al teclear «yogur» aunque no haya red, y que no haya que volver a escanearlo.
function _bcCacheGet(){
  if(_bcCache)return _bcCache;
  try{ const raw=JSON.parse(localStorage.getItem(BC_CACHE_KEY)||'[]'); _bcCache=Array.isArray(raw)?raw:[]; }
  catch(e){ _bcCache=[]; }
  return _bcCache;
}
// Guarda la fila y la pone de primera (recientes arriba), sin duplicar por código.
function _bcCachePut(row){
  if(!row||!row.ean)return;
  const ean=(typeof eanNormalize==='function')?eanNormalize(row.ean):String(row.ean);
  const lista=_bcCacheGet().filter(r=>r&&r.ean!==ean);
  lista.unshift(Object.assign({},row,{ean:ean}));
  _bcCache=lista.slice(0,BC_CACHE_MAX);
  try{ localStorage.setItem(BC_CACHE_KEY,JSON.stringify(_bcCache)); }catch(e){}
  _foodCat=null; _foodCatCargando=null;   // el catálogo en memoria se rearma con la fuente nueva
}
// Saca una fila de la caché (el coach la descartó del catálogo). No se toca el registro que la
// persona YA hizo: esa entrada lleva los macros copiados dentro y es suya.
function _bcCacheDrop(ean){
  const lista=_bcCacheGet().filter(r=>r&&r.ean!==ean);
  if(lista.length===_bcCacheGet().length)return;
  _bcCache=lista;
  try{ localStorage.setItem(BC_CACHE_KEY,JSON.stringify(_bcCache)); }catch(e){}
  _foodCat=null; _foodCatCargando=null;
}
// 🔴 REVALIDACIÓN EN SEGUNDO PLANO. La caché de este teléfono no tiene vencimiento a propósito
// (es lo que hace que el yogur de todos los días aparezca sin red), pero eso la volvía DEFINITIVA:
// una corrección del coach no llegaba nunca a quien ya había escaneado el producto. Se consulta
// detrás, sin bloquear ni mostrar «cargando», y solo se repinta si el dato REALMENTE cambió y la
// persona sigue mirando ese mismo producto. Sin red no pasa nada: se queda con lo que tenía.
async function _bcRevalidar(ean,local){
  try{
    const cli=_bcClient(); if(!cli)return;
    const {data,error}=await cli.from('food_barcodes').select(BC_COLS).eq('ean',ean).maybeSingle();
    if(error)return;
    if(!data){ _bcCacheDrop(ean); return; }          // lo descartaron del catálogo
    const igual=BC_COLS.split(',').every(k=>String(data[k])===String(local&&local[k]));
    if(igual)return;
    _bcCachePut(data);
    // Solo si sigue en pantalla con ESE producto: repintar por debajo de otra cosa sería peor.
    const f=(typeof foodFromBarcode==='function')?foodFromBarcode(data):null;
    if(f&&_flView&&_flView.sel&&_flView.sel.id===f.id){ _flView.sel=f; renderFoodLogRoom(); }
  }catch(e){ /* sin red: se queda con lo cacheado, que es el punto de tenerlo */ }
}
function _bcFoods(){
  return _bcCacheGet().map(r=>(typeof foodFromBarcode==='function')?foodFromBarcode(r):null).filter(Boolean);
}
function _bcClient(){ return (typeof AUTH!=='undefined'&&AUTH.client)?AUTH.client():null; }
function _bcSellado(){ return typeof cloudWriteSealed==='function'&&cloudWriteSealed(location.hostname,window.AVI_ALLOW_CLOUD_WRITE); }
const BC_COLS='ean,name,brand,kcal,p,c,f,un_label,un_g,verified';

// ── Estado del escaneo (cámara). Vive fuera de `_flView` a propósito: `_flView` se reescribe
// entero en cada navegación y la cámara TIENE que sobrevivir a eso para poder apagarse. ──
const _flScan={on:false,stream:null,timer:null,motivo:null};
function _flScanSoportado(){ return typeof window!=='undefined'&&'BarcodeDetector' in window; }
// 🔒 Apagar la cámara es obligación, no cortesía: un stream vivo deja la luz del celular
// encendida y es lo que la gente lee (con razón) como «esta app me está grabando». Se llama
// desde TODAS las salidas: cerrar la habitación, volver atrás, elegir producto, error.
function _flScanStop(){
  _flScan.on=false;
  if(_flScan.timer){ clearInterval(_flScan.timer); _flScan.timer=null; }
  if(_flScan.stream){ try{ _flScan.stream.getTracks().forEach(t=>t.stop()); }catch(e){} _flScan.stream=null; }
}
async function _flScanStart(){
  if(_flScan.on)return;
  _flScan.motivo=null;
  if(!_flScanSoportado()){ _flScan.motivo='soporte'; renderFoodLogRoom(); return; }
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});
    // Mientras pedíamos permiso la persona pudo haberse ido de la pantalla. Si ya no está en el
    // escáner, se suelta la cámara de inmediato en vez de dejarla prendida en segundo plano.
    if(_flView.modo!=='escanear'){ try{ stream.getTracks().forEach(t=>t.stop()); }catch(e){} return; }
    _flScan.stream=stream; _flScan.on=true;
    renderFoodLogRoom();
    const det=new window.BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e','itf','code_128']});
    _flScan.timer=setInterval(async()=>{
      const v=document.getElementById('fl-video');
      if(!v||!_flScan.on){ _flScanStop(); return; }
      if(v.readyState<2)return;
      try{
        const hits=await det.detect(v);
        const bueno=(hits||[]).map(h=>h.rawValue).find(x=>typeof eanValid==='function'&&eanValid(x));
        if(bueno){ _flScanStop(); if(navigator.vibrate)navigator.vibrate(30); flBuscarEan(bueno); }
      }catch(e){ /* un frame que no se pudo leer no es un error: el siguiente sí */ }
    },350);
  }catch(e){
    // NotAllowedError = dijo que no (o el navegador lo bloqueó). Todo lo demás = no hay cámara.
    _flScan.motivo=(e&&(e.name==='NotAllowedError'||e.name==='SecurityError'))?'permiso':'camara';
    renderFoodLogRoom();
  }
}
function flEscanear(meal){
  _flView.modo='escanear'; _flView.meal=meal||_flView.meal; _flView.sel=null; _flView.ean=''; _flView.err='';
  renderFoodLogRoom();
  _flScanStart();
}
function flSalirEscaner(){ _flScanStop(); _flView.modo='buscar'; renderFoodLogRoom(); }

// ── Buscar el código: primero aquí, después en la nube, y si no está, se aporta ──
async function flBuscarEan(raw){
  const ean=(typeof eanNormalize==='function')?eanNormalize(raw):String(raw||'');
  _flView.ean=ean; _flView.err='';
  if(typeof eanValid!=='function'||!eanValid(ean)){
    _flView.modo='escanear'; _flView.err='Ese código no cuadra. Revisa si falta o sobra un número.';
    renderFoodLogRoom(); return;
  }
  // 1) Lo que este teléfono ya vio: instantáneo y sin red.
  // 🔴 Y se REVALIDA por detrás. Sin esto la caché es definitiva: quien escaneó un producto antes
  // de que el coach lo revisara se quedaba con el dato malo PARA SIEMPRE — que es justo lo que la
  // cola de aprobación existe para arreglar. Se pinta al instante con lo cacheado (el offline-first
  // no se toca) y la nube corrige detrás si cambió.
  const local=_bcCacheGet().find(r=>r&&r.ean===ean);
  if(local){ _flAbrirBc(local); _bcRevalidar(ean,local); return; }
  // 2) Lo que aportó cualquier otra persona. Este paso ES la feature: que no haya que volver a
  //    escribir lo que alguien ya escribió.
  _flView.modo='buscando'; renderFoodLogRoom();
  try{
    const cli=_bcClient();
    if(!cli)throw new Error('sin sesión');
    const {data,error}=await cli.from('food_barcodes').select(BC_COLS).eq('ean',ean).maybeSingle();
    if(error)throw error;
    if(data){ _bcCachePut(data); _flAbrirBc(data); return; }
    flNuevoProducto(ean);                      // 3) no está: lo aporta quien lo tiene en la mano
  }catch(e){
    // Sin red no se puede saber si el producto existe. Decirlo, y dejar la puerta abierta a
    // escribirlo igual — nunca dejar a alguien mirando una pantalla que no hace nada.
    _flView.modo='escanear';
    _flView.err='No pudimos consultar el catálogo (revisa tu conexión). Puedes escribir el producto tú.';
    renderFoodLogRoom();
  }
}
// Un producto encontrado entra por la MISMA puerta que cualquier alimento del catálogo: la
// pantalla de cantidad. Sin flujo paralelo, sin segunda forma de registrar lo mismo.
function _flAbrirBc(row){
  _bcCachePut(row);
  const f=(typeof foodFromBarcode==='function')?foodFromBarcode(row):null;
  if(!f){ _flView.modo='buscar'; renderFoodLogRoom(); return; }
  foodCatalogLoad().then(()=>{
    _flView.modo='buscar'; _flView.q=''; _flView.sel=f;
    renderFoodLogRoom();
  });
}
function flNuevoProducto(ean){
  _flScanStop();
  _flView.modo='nuevo'; _flView.ean=(typeof eanNormalize==='function')?eanNormalize(ean):String(ean||'');
  _flView.errores={}; _flView.aviso=null; _flView.base='porcion';
  renderFoodLogRoom();
}
// Cambiar entre «por porción» y «por 100 g» conserva lo tecleado: se lee del DOM antes de
// repintar, o la persona pierde los seis números que acaba de copiar del empaque.
function flBase(base){
  _flView.base=base==='g100'?'g100':'porcion';
  _flView.draft=_flLeerForm();
  renderFoodLogRoom();
}
// Qué campo del formulario alimenta qué dato del borrador. Explícito a propósito: es la tabla
// que hay que mirar al agregar un campo, y una sola fuente para leerlos todos.
const _FL_CAMPOS={name:'bc-name',brand:'bc-brand',porcionG:'bc-porcion',kcal:'bc-kcal',p:'bc-p',c:'bc-c',f:'bc-f',un_label:'bc-unlabel',un_g:'bc-ung'};
function _flLeerForm(){
  // 🔴 Si el campo no está pintado (la medida casera se oculta en «por porción»), se conserva lo
  // que la persona ya había escrito. Cambiar de pestaña no puede borrarle seis números que
  // acaba de copiar del empaque.
  const prev=_flView.draft||{};
  const d={ean:_flView.ean,base:_flView.base};
  Object.keys(_FL_CAMPOS).forEach(k=>{
    const el=document.getElementById(_FL_CAMPOS[k]);
    d[k]=el?el.value:(prev[k]||'');
  });
  return d;
}
async function flGuardarProducto(){
  const d=_flLeerForm();
  _flView.draft=d;
  const r=(typeof barcodeDraft==='function')?barcodeDraft(d):{ok:false,errores:{},aviso:null,fila:null};
  _flView.errores=r.errores||{}; _flView.aviso=r.aviso||null;
  if(!r.ok){ renderFoodLogRoom(); toast('Revisa los campos marcados'); return; }
  if(_bcSellado()){ toast('🔒 (dev) el aporte al catálogo está sellado en localhost'); return; }
  const btn=document.getElementById('bc-save'); if(btn){ btn.disabled=true; btn.textContent='Guardando…'; }
  try{
    const cli=_bcClient(); if(!cli)throw new Error('sin sesión');
    const {error}=await cli.from('food_barcodes').insert(r.fila);
    // Si otra persona lo aportó en el mismo minuto, no es un error para quien está aquí: es que
    // el producto YA existe. Se lee el de ella y se sigue — nadie quiere ver «clave duplicada».
    if(error&&String(error.code)!=='23505')throw error;
    const {data}=await cli.from('food_barcodes').select(BC_COLS).eq('ean',r.fila.ean).maybeSingle();
    const fila=data||Object.assign({verified:false},r.fila);
    toast('🙌 Gracias — lo agregaste al catálogo');
    _flAbrirBc(fila);
  }catch(e){
    if(btn){ btn.disabled=false; btn.textContent='Guardar y agregar'; }
    _flView.errores={_red:'No se pudo guardar (revisa tu conexión). Vuelve a intentar en un momento.'};
    renderFoodLogRoom();
  }
}

function waterTap(delta){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const goal=_waterGoalFor(c);
  const before=waterToday(c.habits);
  c.habits=waterAdd(c.habits,delta);
  sv('ax_c',DB.clients); // debounce del sync: varios toques seguidos = una escritura
  renderHabitsCard(c);
  if(delta>0&&navigator.vibrate)navigator.vibrate(15);
  if(delta>0&&before<goal&&waterToday(c.habits)>=goal)toast('💧 ¡Meta de agua cumplida! Tu cuerpo te lo agradece');
}
// Fija el total de pasos del día con lo que escribió (lee su celular). El clamp vive en el core.
function stepsSetInput(inp){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const before=stepsToday(c.habits);
  c.habits=stepsSet(c.habits,inp?inp.value:0);
  sv('ax_c',DB.clients);
  renderHabitsCard(c);
  if(navigator.vibrate)navigator.vibrate(15);
  if(before<STEPS_GOAL_DEFAULT&&stepsToday(c.habits)>=STEPS_GOAL_DEFAULT)toast('👟 ¡Meta de pasos cumplida! Bien hecho');
}
// Suma rápida de +1.000 pasos.
function stepsQuick(delta){
  const c=DB.clients.find(x=>x.id===CUR.clientId); if(!c)return;
  const before=stepsToday(c.habits);
  c.habits=stepsAdd(c.habits,delta);
  sv('ax_c',DB.clients);
  renderHabitsCard(c);
  if(navigator.vibrate)navigator.vibrate(15);
  if(before<STEPS_GOAL_DEFAULT&&stepsToday(c.habits)>=STEPS_GOAL_DEFAULT)toast('👟 ¡Meta de pasos cumplida! Bien hecho');
}
