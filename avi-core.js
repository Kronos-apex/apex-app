// avi-core.js — Lógica de negocio pura de AVI (sin DOM, sin globals de app)
// ─────────────────────────────────────────────────────────────────────
// FUENTE ÚNICA DE VERDAD para la lógica crítica testeable.
//
// Se carga en index.html como <script src="avi-core.js"></script> ANTES
// del script principal, por lo que estas funciones quedan disponibles como
// globales del navegador. También se exporta con module.exports para que
// avi.test.js pruebe ESTE archivo (no una copia).
//
// REGLA: si tocas una de estas funciones, los tests reflejan el cambio
// automáticamente. No dupliques esta lógica dentro de index.html.
// ─────────────────────────────────────────────────────────────────────
'use strict';

// ── ICC — etiqueta de riesgo por sexo ──
// Umbral masculino [0.90, 0.95], femenino [0.80, 0.85].
function getIccLabel(v, sex) {
  const lim = sex === 'M' ? [0.90, 0.95] : [0.80, 0.85];
  if (v < lim[0]) return { label: 'Distribución favorable', color: 'var(--g2)' };
  if (v < lim[1]) return { label: 'Riesgo moderado', color: 'var(--yl)' };
  return { label: 'Distribución de riesgo', color: 'var(--rd)' };
}

// ── Código de sexo normalizado ('M' / 'F') ──
function getSexCode(sex) {
  return sex === 'M' ? 'M' : 'F';
}

// ── v604 · LA FOTO DEL CIERRE NO PUEDE SER UN HOMBRE PARA TODO EL MUNDO ──────────────────
// 🔴 Lo cazó el PO: *«¿y si es una mujer quien comparte, también le sale un hombre de fondo?»*.
// Sí. `WF_DEFAULT_PHOTO` era `ob-2.jpg` —un hombre— y `window.AVI_FINISH_PHOTO`, que existía para
// sobreescribirla, **no la fijaba nadie**: la leían dos sitios y no la escribía ninguno. Así que
// esa foto salía en la pantalla de cierre Y en la imagen compartible de TODAS las personas.
// Medido el 10-sep-2026 sobre las fichas reales: **12 de 27 son mujeres, y de las 11 que de verdad
// entrenan (≥8 sesiones), 7 son mujeres**. O sea que a la mayoría de quien termina un entreno le
// salía de fondo alguien que no se le parece, justo en la imagen que va a compartir con su gente.
// 🔒 El sexo sale de `getSexCode`, la ÚNICA definición que la app ya usa: sin dato trata a la
//    persona como 'F' en todo lo demás (gasto, % de grasa), y que la foto dijera otra cosa sería
//    abrir una segunda definición de lo mismo — que es como empiezan las contradicciones (v435).
// PURA: recibe el sexo, devuelve la ruta. Sin DOM y sin decidir nada más.
// v605 · LAS DOS LAS ELIGIÓ EL PO MIRÁNDOLAS, y son del MISMO set (mismo gimnasio, misma luz
// verde de contra): emparejan entre sí, que es lo que hace que la tarjeta no desentone según a
// quién le toque. Las anteriores las rechazó él: «esa imagen de mujer se ve muy ruda y parece
// hombre, y esa foto de hombre tampoco me gusta».
const WF_PHOTO_M = 'media/brand/ath-stand.jpg';
const WF_PHOTO_F = 'media/brand/ath-woman-1.jpg';
function finishPhotoFor(sex) {
  return getSexCode(sex) === 'M' ? WF_PHOTO_M : WF_PHOTO_F;
}

// ── v605 · EL FONDO ES LA FOTO DE LA PERSONA, Y LA GENÉRICA ES EL RESPALDO ───────────────
// Pedido del PO: «la idea es que cuando cada asesorado suba su propia foto de perfil, sea la foto
// de perfil de cada asesorado la que aparezca de fondo». Esta función decide QUÉ foto va de fondo;
// el TRATAMIENTO de color para que no desentone vive en el lienzo (`_wfPaintBackdrop`).
// PURA: no toca el DOM ni carga nada — recibe lo que hay y devuelve la ruta.
// 🔒 El avatar solo manda si existe de verdad: una cadena vacía o un `null` caen a la genérica,
//    porque un fondo negro sin foto rompe la tarjeta entera (y es lo que pasaría si se confiara
//    en que «si hay campo, hay foto»).
// v652 · `avatarUrl` (opcional): la foto de perfil privada no vive en `client.avatar` sino en una ruta
//    que hay que firmar; quien ya tiene el enlace lo pasa aquí y manda sobre el campo viejo.
function finishBackdropFor(client, avatarUrl) {
  const av = typeof avatarUrl === 'string' ? avatarUrl.trim()
    : (client && typeof client.avatar === 'string' ? client.avatar.trim() : '');
  if (av) return av;
  return finishPhotoFor(client && client.sex);
}

// ⛔ `calcMacrosSugeridos` BORRADA en v436: era una CUARTA cuenta (la que rellenaba «Editar
// plan») que dosificaba sobre el PESO TOTAL — a quien tiene IMC>30 le proponía comer por encima
// de su gasto con objetivo de perder grasa. El formulario usa `nutritionEstimate`, que es lo que
// la app entrega de verdad y ya corrige el peso de referencia (v428).

// ── Migración: asigna .id a rutinas que no lo tengan ──
// idFn: generador de ids (el navegador pasa uid(); fallback incluido para tests).
function migrateRoutineIds(clients, idFn) {
  const genId = idFn || (() => Date.now().toString(36) + Math.random().toString(36).slice(2));
  let migrated = false;
  (clients || []).forEach(c => {
    (c.routines || []).forEach(r => {
      if (!r.id) { r.id = genId(); migrated = true; }
    });
  });
  return migrated;
}

// ── Push: ¿debe enviarse el POST de suscripción? ──
// true si el endpoint guardado difiere del actual (suscripción nueva o renovada).
// Guard contra reenvíos duplicados que rompieron las notificaciones (2026-05-25).
function shouldPostPush(storedEndpoint, newEndpoint) {
  return storedEndpoint !== newEndpoint;
}

// ── delClient: guard de confirmación ──
// true solo si hay cliente Y el usuario confirma.
function delClientGuard(client, confirmFn) {
  if (!client) return false;
  // 🔴 La fila propia del coach aparece en la lista como un asesorado más, así que el botón
  // de borrar la alcanza. Borrarla se llevaría su entrenamiento, sus rutinas y su cuenta.
  // Nunca se pide confirmación siquiera: no es una acción disponible.
  if (isSelfClient(client)) return false;
  if (!confirmFn()) return false;
  return true;
}

// ── cn-today: guard de re-render (muta CUR.todayRenderedDay) ──
// true (y actualiza CUR) solo si hay cliente y cambió el día.
function cnTodayGuard(CUR, todayLabel, clientExists) {
  if (clientExists && CUR.todayRenderedDay !== todayLabel) {
    CUR.todayRenderedDay = todayLabel;
    return true;
  }
  return false;
}

// ═══════════════════════════════════════════════════════════════════════
// AUTO-GENERADOR DE RUTINAS (Paso 1) — ver docs/auto-generador-rutinas.md
// ─────────────────────────────────────────────────────────────────────
// Produce un BORRADOR completo de la semana a partir del perfil del cliente.
// El coach SIEMPRE revisa/aprueba (innegociable por seguridad). Función pura,
// sin DOM. Config en objetos (splits/slots/scheme/exclusiones) → fácil de tunear.
// ─────────────────────────────────────────────────────────────────────

// Normaliza texto: minúsculas + sin acentos (para matching robusto de notas/nombres).
function _norm(s) {
  return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// Etiquetas de día (1..6) y nombres legibles de cada bloque.
const GEN_DAY_LABELS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
// Los 7 días arrancando en LUNES (índice 0 = Lunes … 6 = Domingo). Ojo: NO es el orden de
// `Date.getDay()`, que empieza en domingo — `genDayIdxFromDate` hace la conversión.
const GEN_WEEK_DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
function genDayIdxFromDate(d) { const n = (d instanceof Date ? d : new Date(d)).getDay(); return (n + 6) % 7; }

// ── EN QUÉ DÍAS CAE EL PLAN ─────────────────────────────────────────────
// Dos defectos que arreglaba esta función, medidos el 2026-08-01 sobre 864 planes:
//
// 1. 🔴 **Todos los planes arrancaban el LUNES — el 100%.** Quien se registraba un sábado o un
//    domingo veía «hoy es tu día de descanso» el mismo día que se inscribió (el 100% de las
//    veces; viernes 75%, jueves 50%), justo en el momento de más ganas. Ocho personas tienen
//    rutina y nunca completaron un entreno.
// 2. 🔴 **Los días iban CONSECUTIVOS** (`GEN_DAY_LABELS` es Lunes·Martes·Miércoles…): un
//    principiante de 3 días entrenaba lunes, martes y miércoles y después descansaba cuatro.
//    Amontonar no es programar; el trabajo se distribuye para que haya recuperación entre
//    sesiones.
//
// 3. 🔴 **SOLO DÍAS HÁBILES** (2026-08-22, regla de Camilo): *«mi horario laboral en el gym es
//    solo entre semana, no trabajo sábados ni domingos ni festivos»*. El coach ACOMPAÑA las
//    sesiones en su gimnasio, así que programar un entreno un domingo es programarlo sin él.
//    Medido sobre los planes reales antes del cambio: a Darío le tocaba el DOMINGO y a Fabio
//    el SÁBADO. Los festivos son otra cosa —son FECHAS, no días de la semana— y se resuelven
//    aparte (ver `esFestivoCO`): aquí solo vive el patrón semanal.
//
// Reparte `n` días entre LUNES y VIERNES, empezando en `startIdx` (0 = Lunes … 6 = Domingo).
// Pura y determinista.
// El reparto usa los EXTREMOS de la franja (0 y 4) y no huecos parejos: con 5 casillas la
// fórmula de huecos parejos daba lunes-miércoles-JUEVES para 3 días, y una semana de 3 se
// programa lunes-miércoles-viernes. Sale: 2→Lu·Vi · 3→Lu·Mi·Vi · 4→Lu·Ma·Ju·Vi · 5→Lu a Vi.
const GEN_WORK_DAYS = GEN_WEEK_DAYS.slice(0, 5); // Lunes…Viernes
const GEN_MAX_WORK_DAYS = GEN_WORK_DAYS.length;  // tope de días de entreno por semana
function genWeekDays(n, startIdx) {
  const d = Math.max(1, Math.min(GEN_MAX_WORK_DAYS, parseInt(n) || 3));
  let s = ((parseInt(startIdx) || 0) % 7 + 7) % 7;
  // Quien se registra SÁBADO o DOMINGO arranca el lunes: es el próximo día que el coach trabaja.
  // ⚠️ Para esa persona el «día 1 con entreno» de la nota de arriba deja de ser posible por
  // definición — no es una regresión del reparto, es el horario del gimnasio. Lo que su pantalla
  // le diga ese fin de semana es un asunto aparte y sigue abierto.
  if (s >= GEN_MAX_WORK_DAYS) s = 0;
  const out = [];
  for (let i = 0; i < d; i++) {
    const paso = d === 1 ? 0 : Math.round(i * (GEN_MAX_WORK_DAYS - 1) / (d - 1));
    out.push(GEN_WORK_DAYS[(s + paso) % GEN_MAX_WORK_DAYS]);
  }
  return out;
}


// v746 · DÍAS DE PIERNA NO SEGUIDOS. `genWeekDays` reparte los días en la semana sin saber qué se entrena
// en cada uno: quien se registra de martes a viernes quedaba con Pierna y Glúteo en días consecutivos
// (el 3-4 días de la mujer: Glúteo en el día de inicio, Pierna donde cayera). `dias` = los días del plan en
// orden (`dias[0]` es el de hoy y NO se mueve), `piernas` = si ese puesto es de pierna/glúteo. Reordena
// SOLO los demás entre los mismos días de la semana, con el menor número de cambios, para que dos días de
// pierna no queden pegados (lunes-martes sí cuenta; viernes-lunes no). Sin solución, devuelve lo mismo.
function genSepararPiernas(dias, piernas) {
  const n = (dias || []).length;
  if (n < 3 || !piernas || piernas.filter(Boolean).length < 2) return (dias || []).slice();
  const ix = d => GEN_WEEK_DAYS.indexOf(d);
  const valida = arr => {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++)
      if (piernas[i] && piernas[j] && Math.abs(ix(arr[i]) - ix(arr[j])) === 1) return false;
    return true;
  };
  const resto = dias.slice(1);
  let mejor = null, mejorCosto = Infinity;
  const permutar = (acc, libres) => {
    if (!libres.length) {
      const arr = [dias[0]].concat(acc);
      if (!valida(arr)) return;
      const costo = acc.reduce((t, d, k) => t + (d === resto[k] ? 0 : 1), 0);
      if (costo < mejorCosto) { mejorCosto = costo; mejor = arr; }
      return;
    }
    libres.forEach((d, k) => permutar(acc.concat(d), libres.slice(0, k).concat(libres.slice(k + 1))));
  };
  permutar([], resto);
  return mejor || dias.slice();
}

// ── FESTIVOS DE COLOMBIA ─────────────────────────────────────────────────────────────
// Camilo (2026-08-22): *«no trabajo sábados ni domingos ni festivos con el calendario
// colombiano»*. Los fines de semana los resuelve `genWeekDays` porque son días de la SEMANA;
// un festivo es una FECHA y no se puede expresar en un plan semanal — vive aquí.
//
// Son 18 al año y se calculan, no se listan: una lista escrita a mano caduca cada 1 de enero
// y nadie se entera hasta que alguien entrena un festivo. Tres reglas:
//  1. FIJOS que nunca se mueven: 1-ene, 1-may, 20-jul, 7-ago, 8-dic, 25-dic.
//  2. LEY EMILIANI (Ley 51 de 1983): estos siete se corren al LUNES siguiente si no caen lunes
//     — Reyes (6-ene), el del 19-mar (su santo va escapado abajo: v690 lo cambió), San Pedro y San Pablo (29-jun), Asunción (15-ago),
//     Día de la Raza (12-oct), Todos los Santos (1-nov), Independencia de Cartagena (11-nov).
//  3. MÓVILES por Pascua: Jueves y Viernes Santo NO se mueven (Pascua −3 y −2); Ascensión,
//     Corpus Christi y Sagrado Corazón sí, y por eso su desplazamiento ya cae en lunes
//     (Pascua +43, +64, +71).
// La Pascua sale del cómputo gregoriano anónimo (Meeus/Jones/Butcher), que es exacto.
// Todo en UTC a propósito: solo se comparan año/mes/día, y construir fechas locales metería el
// huso del navegador en una cuenta que no lo necesita.
function pascuaGregoriana(anio) {
  const a = anio % 19, b = Math.floor(anio / 100), c = anio % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);       // 3 = marzo, 4 = abril
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(anio, mes - 1, dia);
}
const _MS_DIA = 86400000;
// Corre `ms` al lunes siguiente si no es lunes (Ley Emiliani). getUTCDay: 0 = domingo.
function _aLunes(ms) {
  const dow = new Date(ms).getUTCDay();
  return dow === 1 ? ms : ms + ((8 - dow) % 7) * _MS_DIA;
}
// Los festivos del año, como 'YYYY-MM-DD', ordenados y SIN REPETIR. Puro y determinista.
// 🔴 Son 18 fechas casi siempre, pero NO siempre: dos reglas distintas pueden aterrizar en el
// mismo lunes y el país se queda con un festivo menos. Pasa de verdad — en 2025 San Pedro y San
// Pablo (29-jun, domingo → lunes 30) cayó encima de Sagrado Corazón (Pascua +71 = 30-jun), y en
// 2030 vuelve a pasar el 1-jul. Sin el `Set`, `festivosCO(2025).length` diría 18 sobre 17 fechas
// y cualquier cuenta hecha con eso saldría torcida.
function _festivosDelAnio(anio) {
  const P = pascuaGregoriana(anio);
  const pares = [
    ...[[[0, 1], 'Año Nuevo'], [[4, 1], 'Día del Trabajo'], [[6, 20], 'Día de la Independencia'],
        [[7, 7], 'Batalla de Boyacá'], [[11, 8], 'Inmaculada Concepción'], [[11, 25], 'Navidad']]
      .map(([[m, d], n]) => [Date.UTC(anio, m, d), n]),
    ...[[[0, 6], 'Reyes Magos'], [[2, 19], 'Día de San Jos\u00e9'], [[5, 29], 'San Pedro y San Pablo'],
        [[7, 15], 'La Asunción'], [[9, 12], 'Día de la Raza'], [[10, 1], 'Todos los Santos'],
        [[10, 11], 'Independencia de Cartagena']]
      .map(([[m, d], n]) => [_aLunes(Date.UTC(anio, m, d)), n]),
    [P - 3 * _MS_DIA, 'Jueves Santo'], [P - 2 * _MS_DIA, 'Viernes Santo'],
    [P + 43 * _MS_DIA, 'La Ascensión'], [P + 64 * _MS_DIA, 'Corpus Christi'], [P + 71 * _MS_DIA, 'Sagrado Corazón'],
  ];
  // Mapa fecha→nombre. Cuando dos reglas caen el mismo día ese día ES los dos, así que el nombre
  // los lleva a ambos (2025-06-30 = «San Pedro y San Pablo y Sagrado Corazón»).
  const mapa = new Map();
  pares.forEach(([ms, nombre]) => {
    const iso = new Date(ms).toISOString().slice(0, 10);
    mapa.set(iso, mapa.has(iso) ? `${mapa.get(iso)} y ${nombre}` : nombre);
  });
  return mapa;
}
function festivosCO(anio) {
  anio = parseInt(anio); if (!anio) return [];
  return [..._festivosDelAnio(anio).keys()].sort();
}
// ¿Esta fecha es festivo en Colombia? Acepta Date o 'YYYY-MM-DD'.
// ⚠️ De un `Date` se leen los componentes LOCALES: quien lo usa está mirando su propio
// calendario, y un 25 de diciembre a las 8 p.m. en Bogotá ya sería 26 en UTC.
const _festivosCache = {};
// Fecha → 'YYYY-MM-DD' leyendo los componentes LOCALES. Null si no es una fecha.
function _isoLocal(fecha) {
  // 🔴 `new Date(null)` NO es Invalid Date: es la ÉPOCA, 1970-01-01 — que es Año Nuevo, o sea
  // que una fecha AUSENTE se reportaba como FESTIVO. `isNaN` no lo ataja (el gotcha ya estaba
  // escrito en CLAUDE.md por el `training_since` de comunidad). Lo tapaba el huso: en Colombia
  // (UTC-5) la época cae el 31 de diciembre y da false; en UTC da true, y por eso lo cazó CI y
  // no mi máquina. Se ataja el nulo ANTES de construir la fecha.
  // `!fecha` cubre null, undefined, '' y **0** — que también es la época y es como llega un
  // «no hay fecha» de un `|| 0`. Nadie entrena el 1 de enero de 1970.
  if (!fecha) return null;
  if (typeof fecha === 'string') return fecha.slice(0, 10) || null;
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  if (isNaN(d)) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
// El NOMBRE del festivo, o null. Se expone porque una pantalla que dice «hoy es festivo» a secas
// se lee como una excusa de la app; «hoy es festivo (Día de la Raza)» se lee como un calendario.
function nombreFestivoCO(fecha) {
  const iso = _isoLocal(fecha); if (!iso) return null;
  const anio = parseInt(iso.slice(0, 4)); if (!anio) return null;
  if (!_festivosCache[anio]) _festivosCache[anio] = _festivosDelAnio(anio);
  return _festivosCache[anio].get(iso) || null;
}
function esFestivoCO(fecha) { return nombreFestivoCO(fecha) != null; }
// ¿El coach trabaja ese día? = día hábil Y no festivo. Es la pregunta que hace el resto de la app.
function esDiaLaboralCO(fecha) {
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  if (isNaN(d)) return false;
  const dow = d.getDay(); // 0 = domingo, 6 = sábado
  if (dow === 0 || dow === 6) return false;
  return !esFestivoCO(d);
}

// ── ¿CUÁNDO ES SU PRÓXIMO ENTRENO? (v531) ────────────────────────────────────────────────────
// El plan cae de lunes a viernes (v514), así que quien se registra un sábado, un domingo o un
// festivo abre la app y su primera pantalla dice «hoy es tu día de descanso» — medido por la
// auditoría de experiencia: **la puerta del día 1 está cerrada el 43 % de los días**, y le pasó a
// Chucho el sábado 22-ago con plan de pago y cero sesiones. Para poder decirle CUÁNDO empieza en
// vez de solo que hoy no, hace falta saber cuál es el próximo día de su plan.
// PURA y determinista (recibe `now`). Salta los festivos, porque un festivo tampoco hay entreno.
// Devuelve `null` si no hay ninguno en la ventana — quien llame decide qué decir entonces.
// 🔴 La ventana son 14 días y no 7 POR EL FESTIVO: quien tiene plan de un solo día a la semana y
// se registra el sábado antes de que ese día caiga festivo se queda sin respuesta dentro de 7
// (caso real del calendario: sábado 10-oct-2026, plan de lunes, el 12 es Día de la Raza → el
// próximo entreno de verdad es el 19). Lo cazó el test al escribirlo, no la app en producción.
// Quien pinte el texto tiene que mirar `enDias`: por encima de 7, «el lunes» a secas MIENTE.
const _DIAS_ES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const NEXT_PLAN_WINDOW_DAYS = 14;
// v742 · `opts.festivos === false`: para quien no entrena con el coach, el festivo NO salta el día (no depende del gimnasio).
function nextPlanDay(routines, now, opts) {
  const base = now != null ? new Date(now) : new Date();
  if (isNaN(base)) return null;
  for (let i = 1; i <= NEXT_PLAN_WINDOW_DAYS; i++) {
    const d = new Date(base.getTime());
    d.setDate(d.getDate() + i);
    if ((!opts || opts.festivos !== false) && esFestivoCO(d)) continue;
    const nombre = _DIAS_ES[d.getDay()];
    const r = (routines || []).find(x => x && x.day === nombre);
    if (r) return { dia: nombre, enDias: i, rutina: r };
  }
  return null;
}

// Deltoides POSTERIOR (face pull, pájaro, pec deck inverso, Y-T-W…) = músculo de TRACCIÓN
// aunque su etiqueta de catálogo sea "hombros". No debe caer en día de EMPUJE; pertenece al
// de jalón. Se detecta por el muscleLabel ("Hombro posterior…") — más fiable que el nombre,
// que no siempre lleva la palabra (ej. e109 "Elevaciones Y-T-W") — con respaldo por nombre.
// Pedido de Camilo 2026-06-25.
const _isRearDelt = ex => /posterior|face pull|pajaro/.test(_norm(((ex && ex.muscleLabel) || '') + ' ' + ((ex && ex.name) || '')));
// 🔴 v725 · El puesto de «espalda compuesto» es un JALÓN o un REMO. El catálogo también etiqueta
// así bisagras de cadena posterior (peso muerto convencional, buenos días, hiperextensiones), y el
// cursor las entregaba en ese puesto: medido, 30 de 720 semanas de gym (3-5 días) salían SIN un solo
// jalón ni remo — una asesorada nueva recibió Hiperextensiones como su única «espalda» de la semana.
// Va como `prefer` y no como `avoid`: si en ese sitio no hay ningún jalón ni remo, el puesto se llena
// igual (un hueco es peor). Ver `_genMoveFamily`.
const _isPull = ex => { const f = _genMoveFamily(ex); return f === 'jalon' || f === 'remo'; };

// Plantillas de bloque: cada slot = [muscle, type|null, n] (4º opcional = {avoid|prefer:RegExp}
// para filtrar por nombre dentro del slot). type null = cualquiera de ese músculo.
// `focus` (v746) = el/los músculos OBJETIVO del día: el primer ejercicio es el compuesto de uno de ellos
// (`_genOrdenar`). Día de glúteo → compuesto de glúteo. La PIERNA del hombre trae además un compuesto
// de glúteo (cadera) como segundo puesto: antes podía salir sin ninguno.
const GEN_DAYS = {
  // 🔴 PUESTO DE GLÚTEO (2026-08-03, decisión del PO validada por Valery). El Full Body —lo que
  // recibe TODO principiante, y también quien entrena ≤2 días— no tenía puesto dedicado de
  // glúteo: el estímulo llegaba solo indirecto por sentadilla/zancada (9 de 10 compuestos de
  // pierna lo reclutan), pero cero trabajo dirigido. De las 9 principiantes de producción, 6
  // son mujeres. Va SEGUNDO, y `_genRank` lo baja solo a la posición 5 en gym (detrás de los
  // compuestos) y lo deja arriba en casa/corporal, donde sus vecinos tienen el mismo rango.
  // **`Aislamiento`, NO `Compuesto`:** medido, `Compuesto` entregaba Hip Thrust Unilateral el
  // 24,6% de los días (su propia ficha lo llama «progresión avanzada») y, con lumbar declarada,
  // el filtro borra sumo y peso muerto y CONCENTRA el pool en barra sobre la cadera (24 → 128
  // apariciones). `Aislamiento` entrega 100% nivel P en los 4 entornos. Para TODOS, sin
  // condicionar por sexo: el hombre intermedio ya tiene su glúteo en PIERNA, y `sexKey` cae a
  // 'M' cuando no se declaró sexo → colgar el beneficio de un campo opcional fabrica un defecto.
  FULL_BODY:      { name: 'Full Body', focus: ['piernas'], slots: [['piernas', 'Compuesto', 1], ['gluteo', 'Aislamiento', 1], ['pecho', 'Compuesto', 1], ['espalda', 'Compuesto', 1, { prefer: _isPull }], ['hombros', 'Compuesto', 1], ['core', null, 1]] },
  GP_A:           { name: 'Glúteo y Piernas A', focus: ['gluteo'], legs: true, slots: [['gluteo', 'Compuesto', 2], ['piernas', 'Compuesto', 1], ['gluteo', 'Aislamiento', 1], ['piernas', 'Aislamiento', 2], ['core', null, 1]] },
  GP_B:           { name: 'Glúteo y Piernas B', focus: ['piernas', 'gluteo'], legs: true, slots: [['piernas', 'Compuesto', 2], ['gluteo', 'Compuesto', 1], ['gluteo', 'Aislamiento', 2], ['piernas', 'Aislamiento', 1], ['core', null, 1]] },
  TREN_SUP:       { name: 'Tren Superior', focus: ['pecho', 'espalda'], slots: [['pecho', 'Compuesto', 1], ['espalda', 'Compuesto', 1, { prefer: _isPull }], ['hombros', 'Compuesto', 1], ['biceps', 'Aislamiento', 1], ['triceps', 'Aislamiento', 1]] },
  EMP_BRAZOS:     { name: 'Empuje y Brazos', focus: ['pecho', 'hombros'], slots: [['pecho', 'Compuesto', 1], ['hombros', 'Compuesto', 1], ['triceps', 'Aislamiento', 2], ['biceps', 'Aislamiento', 2]] },
  CORE_CARDIO:    { name: 'Core y Cardio', slots: [['core', null, 2], ['cardio', null, 2]] },
  EMPUJE:         { name: 'Empuje', focus: ['pecho'], slots: [['pecho', 'Compuesto', 2], ['hombros', 'Compuesto', 1], ['pecho', 'Aislamiento', 1], ['hombros', 'Aislamiento', 1, { avoid: _isRearDelt }], ['triceps', 'Aislamiento', 2]] },
  TRACCION:       { name: 'Tracción', focus: ['espalda'], slots: [['espalda', 'Compuesto', 2, { prefer: _isPull }], ['espalda', 'Aislamiento', 1], ['hombros', 'Aislamiento', 1, { prefer: _isRearDelt }], ['biceps', 'Aislamiento', 2]] },
  PIERNA:         { name: 'Pierna', focus: ['piernas'], legs: true, slots: [['piernas', 'Compuesto', 1], ['gluteo', 'Compuesto', 1], ['piernas', 'Funcional', 1], ['piernas', 'Aislamiento', 2], ['gluteo', 'Aislamiento', 1], ['core', null, 1]] },
  HOMBROS_BRAZOS: { name: 'Hombros y Brazos', focus: ['hombros'], slots: [['hombros', 'Compuesto', 1], ['hombros', 'Aislamiento', 2], ['biceps', 'Aislamiento', 2], ['triceps', 'Aislamiento', 2]] },
  CARDIO_CORE:    { name: 'Cardio y Core', slots: [['cardio', null, 2], ['core', null, 2]] },
};

// Splits por sexo + días (regla de Andrés: mujer→glúteo/pierna primero; hombre→tren sup/fuerza).
const GEN_SPLITS = {
  F: {
    3: ['GP_A', 'TREN_SUP', 'GP_B'],
    4: ['GP_A', 'TREN_SUP', 'GP_B', 'CORE_CARDIO'],
    5: ['GP_A', 'TREN_SUP', 'GP_B', 'EMP_BRAZOS', 'CORE_CARDIO'],
    6: ['GP_A', 'TREN_SUP', 'GP_B', 'GP_A', 'TREN_SUP', 'GP_B'], // ⚠️ INALCANZABLE desde 2026-08-22: el tope es 5 (lunes a viernes). Se conserva para el día que el coach trabaje sábados.
  },
  M: {
    3: ['EMPUJE', 'TRACCION', 'PIERNA'],
    4: ['EMPUJE', 'TRACCION', 'PIERNA', 'TREN_SUP'],
    5: ['EMPUJE', 'PIERNA', 'TRACCION', 'HOMBROS_BRAZOS', 'CARDIO_CORE'],
    6: ['EMPUJE', 'PIERNA', 'TRACCION', 'EMPUJE', 'PIERNA', 'TRACCION'], // ⚠️ INALCANZABLE: ver la nota del split de 6 días de arriba.
  },
};

// ═══════════════════════════════════════════════════════════════════════
// PLANTILLAS DE INICIO (v746) — la rutina del COACH para quien empieza
// ─────────────────────────────────────────────────────────────────────
// 🔴 POR QUÉ EXISTEN. Dato del 11-nov-2026: de 20 personas con rutina GENERADA, 10 no registraron ni
// un entreno; de 16 con rutina del coach, 15 entrenaron. El coach borraba lo que armaba la app y ponía
// sus plantillas (la app traía máquinas que el gimnasio no tiene y el orden no era el suyo). Ahora lo
// que él aprobó SALE de la app, sin semilla ni rotación: dos personas iguales reciben exactamente lo
// mismo, en el orden escrito.
// FORMA: PLANTILLAS_INICIO[lugar][sexo 'F'|'M'][días] = { id, nombre, dias:[{ nombre, ejercicios:[
//   { id:'eNN' (del catálogo), series:N, reps:N, alternativa?:'eNN' } ], focus?:[músculos objetivo], piernas?:true } ] }
//   · `focus`: el compuesto de uno de esos músculos abre el día si se reemplazó algo. `piernas`: día de pierna/glúteo
//     (no cae en días seguidos).
//   · `reps` de un ejercicio de tiempo son SEGUNDOS y los de cardio, MINUTOS (igual que el catálogo).
//   · Solo se usa con nivel 'Principiante'. Sin plantilla para la combinación → generador de siempre.
//   · El nivel NO la frena (decisión del director): solo la saca una regla de salud. El filtro de
//     lesiones es el MISMO de siempre (`_genMakeExcluder`): un ejercicio excluido se cambia por su
//     `alternativa` si ESTA pasa el filtro y, si no, por lo que el generador elegiría para ese hueco.
//   · Cómo añadir más: docs/plantillas-inicio.md. `validarPlantillasInicio` las revisa contra el catálogo.
const _PI_GLUTEO = { nombre: 'Glúteo', focus: ['gluteo'], piernas: true, ejercicios: [
  { id: 'e42', series: 4, reps: 10 },                          // Hip Thrust con Barra
  { id: 'e61', series: 4, reps: 10 },                          // Sentadilla Sumo
  { id: 'e37', series: 4, reps: 15 },                          // Extensión de Cuádriceps en Máquina
  { id: 'e15', series: 3, reps: 15 },                          // Curl Femoral Tumbado en Máquina
  { id: 'e60', series: 4, reps: 15 },                          // Aducción de Cadera en Máquina
  { id: 'e45', series: 4, reps: 15 },                          // Abducción de Cadera en Máquina
] };
const _PI_TREN_SUP = { nombre: 'Tren superior', focus: ['espalda', 'pecho'], ejercicios: [
  { id: 'e6', series: 4, reps: 12 },                           // Jalón al Pecho en Polea
  { id: 'e83', series: 3, reps: 15 },                          // Lagartijas (Push-up)
  { id: 'e51', series: 4, reps: 12 },                          // Remo Gironda en Polea
  { id: 'e84', series: 4, reps: 10 },                          // Press en Máquina Hammer (Pecho)
  { id: 'e24', series: 3, reps: 12 },                          // Pullover en Polea
] };
const _PI_PIERNA = { nombre: 'Pierna', focus: ['piernas'], piernas: true, ejercicios: [
  { id: 'e80', series: 3, reps: 15 },                          // Sentadilla de Peso Corporal
  { id: 'e35', series: 3, reps: 12 },                          // Desplantes / Zancada
  { id: 'e36', series: 4, reps: 12 },                          // Prensa de Pierna
  { id: 'e15', series: 3, reps: 15 },                          // Curl Femoral Tumbado en Máquina
  { id: 'e37', series: 4, reps: 15 },                          // Extensión de Cuádriceps en Máquina
  { id: 'e64', series: 1, reps: 15 },                          // Bicicleta Estática (15 min)
] };
const _PI_BRAZO_ABD = { nombre: 'Brazo y abdomen', focus: ['hombros'], ejercicios: [
  { id: 'e23', series: 4, reps: 10 },                          // Press Militar en Máquina
  { id: 'e8', series: 4, reps: 15 },                           // Elevaciones Laterales
  { id: 'e29', series: 3, reps: 12 },                          // Curl de Bíceps con Mancuernas
  { id: 'e10', series: 3, reps: 12 },                          // Curl Martillo con Mancuernas
  { id: 'e11', series: 4, reps: 15 },                          // Extensión de Tríceps con Cuerda en Polea
  { id: 'e164', series: 3, reps: 30 },                         // Plancha en Rodillas (30 s)
  { id: 'e134', series: 3, reps: 10 },                         // Bird Dog
  { id: 'e72', series: 3, reps: 10 },                          // Dead Bug
] };
const PLANTILLAS_INICIO = {
  gym: {
    F: {
      3: { id: 'inicio-gym-F-3', nombre: 'Inicio · mujer · gimnasio · 3 días', dias: [_PI_GLUTEO, _PI_TREN_SUP, _PI_PIERNA] },
      4: { id: 'inicio-gym-F-4', nombre: 'Inicio · mujer · gimnasio · 4 días', dias: [_PI_GLUTEO, _PI_TREN_SUP, _PI_PIERNA, _PI_BRAZO_ABD] },
    },
  },
};

// ¿Hay plantilla de inicio para esta persona? PURA. Solo Principiante; sin sexo declarado (cae a 'M')
// y sin plantilla para la combinación → null y el generador sigue como siempre.
function plantillaInicioFor(place, sexKey, days, level, plantillas) {
  if (level !== 'Principiante') return null;
  const t = (plantillas || PLANTILLAS_INICIO)[place];
  const s = t && t[sexKey];
  return (s && s[days]) || null;
}

// Revisa una tabla de plantillas contra el catálogo (para cuando se peguen las del coach). PURA.
// Devuelve la lista de problemas ([] = bien): id inexistente, ejercicio que no se hace en ese lugar,
// alternativa inexistente, días que no cuadran con la clave, series/reps no positivos, repetidos en un día.
function validarPlantillasInicio(plantillas, lib) {
  const errs = [], porId = {};
  (lib || []).forEach(e => { if (e && e.id) porId[e.id] = e; });
  Object.keys(plantillas || {}).forEach(place => Object.keys(plantillas[place] || {}).forEach(sx => Object.keys(plantillas[place][sx] || {}).forEach(n => {
    const p = plantillas[place][sx][n], tag = place + '/' + sx + '/' + n;
    if (!p || !p.id) errs.push(tag + ': falta id');
    if (!p || !Array.isArray(p.dias) || p.dias.length !== +n) { errs.push(tag + ': los días no cuadran con ' + n); return; }
    p.dias.forEach((d, i) => {
      const vistos = {};
      if (!d || !d.nombre || !Array.isArray(d.ejercicios) || !d.ejercicios.length) { errs.push(tag + ' día ' + (i + 1) + ': sin nombre o sin ejercicios'); return; }
      d.ejercicios.forEach(it => {
        const ex = porId[it.id];
        if (!ex) errs.push(tag + ' día ' + (i + 1) + ': ' + it.id + ' no está en el catálogo');
        else if (!(ex.env || ['gym']).includes(place)) errs.push(tag + ' día ' + (i + 1) + ': ' + it.id + ' no se hace en ' + place);
        if (vistos[it.id]) errs.push(tag + ' día ' + (i + 1) + ': ' + it.id + ' repetido');
        vistos[it.id] = 1;
        if (!(it.series > 0) || !(it.reps > 0)) errs.push(tag + ' día ' + (i + 1) + ': ' + it.id + ' sin series o repeticiones válidas');
        if (it.alternativa && !porId[it.alternativa]) errs.push(tag + ' día ' + (i + 1) + ': la alternativa ' + it.alternativa + ' no está en el catálogo');
      });
    });
  })));
  return errs;
}

// Patrón de movimiento para RELLENAR una plantilla: la familia de siempre (`_genMoveFamily`) más dos que el
// generador no distinguía y que aquí sí importan —la prensa (horizontal, vertical, de pies altos…) y la
// elevación de talones (de pie, sentado, en prensa)— porque con rodilla o aductor el filtro sacaba lo
// demás y el relleno caía una y otra vez en ellas (3 prensas, 2 gemelos, un día que abría con gemelo).
function _genPatron(ex) {
  const f = _genMoveFamily(ex);
  if (f) return f;
  const n = _norm((ex && ex.name) || '');
  if (/elevacion de talones/.test(n)) return 'talones';
  if (/prensa/.test(n)) return 'prensa';
  return null;
}

// Arma los días de una plantilla pasando cada ejercicio por el filtro de siempre (`st.exclude`, la
// lista negra del coach y el lugar). Pura salvo `st` (como `_genPick`). Los ejercicios del coach que
// pasan SALEN TAL CUAL, en su sitio, con sus series y repeticiones. Lo que no pasa se reemplaza así:
//   · POR SALUD (el filtro lo sacó): su `alternativa` si pasa; si no, un ejercicio del mismo músculo
//     que cumpla lo de abajo; si no hay ninguno, el hueco QUEDA VACÍO (un día de 5 es mejor que uno con
//     3 prensas) — salvo que el hueco sea la apertura del día, que se intenta con cualquier compuesto
//     de los músculos objetivo del día.
//   · POR PERFIL DE CARGA ALTO (IMC ≥ 30…): lo que no sea guiado o de máquina se cambia por su variante
//     guiada del mismo músculo (y del mismo patrón si existe) — lo que hacía el generador. Si no hay
//     ninguna guiada, se queda el ejercicio del coach (es una preferencia, no una prohibición).
//   Un reemplazo NUNCA repite un patrón de movimiento (`_genPatron`) que ya esté en el día, ni es
//   «casi igual» (mismo músculo, mismo tipo y mismo patrón) a uno que ya está; no es equipo poco común
//   (salvo que se haya declarado), no pasa el tope de nivel del generador ni es movilidad, y no es el
//   correctivo reservado de la zona. Es determinista: el primero que cumpla en el orden del catálogo.
//   Si algo se reemplazó y el día tiene un compuesto de sus músculos objetivo, ese compuesto abre.
// Series y repeticiones son las del coach; la ÚNICA regla que las toca es la de salud de 8 repeticiones
// mínimas (presión, abdomen y piso pélvico, embarazo), que ya vale en el generador.
function _genDiasPlantilla(pl, lib, st, schemeTpl, minReps8, opt) {
  opt = opt || {};
  const reservados = opt.reservados || new Set();
  const altaCarga = !!opt.altaCarga;
  const porId = new Map(lib.map(e => [e.id, e]));
  const pasa = e => !!e && !st.exclude(e) && !st.excludeIds.has(e.id) && (e.env || ['gym']).includes(st.place);
  const guiado = e => GEN_ASSISTED_RE.test(_norm(e.name));
  const deFuerza = e => !_genKeepNatural(e) && e.muscle !== 'core' && e.muscle !== 'cardio';
  const candidato = e => pasa(e) && e.type !== 'Movilidad' && exLevelRank(e) <= (st.levelCap == null ? 2 : st.levelCap)
    && (st.fullEquip || !exUncommon(e) || st.preferIds.has(e.id)) && !reservados.has(e.id);
  const ajustar = (c, it) => {
    c.sets = it.series;
    c.reps = (minReps8 && !_genKeepNatural(c) && it.reps < 8) ? 8 : it.reps;
    delete c.repsMin; delete c.repsMinDeTope;   // el número es del coach: el mínimo se deriva (⅔)
    return c;
  };
  return pl.dias.map(dia => {
    const foco = dia.focus || [];
    const usados = new Set(), patrones = new Set(), enDia = [];
    const registrar = e => { usados.add(e.id); const p = _genPatron(e); if (p) patrones.add(p); enDia.push(e); };
    // Fase 1: lo del coach que se queda tal cual.
    const sel = dia.ejercicios.map(it => {
      const ex = porId.get(it.id);
      const porSalud = !pasa(ex);
      const porCarga = !porSalud && altaCarga && deFuerza(ex) && !guiado(ex);
      if (!porSalud && !porCarga) { registrar(ex); return { it, ex, tal: true }; }
      return { it, orig: ex, porSalud, tal: false };
    });
    // Fase 2: los que hay que cambiar, en el orden del coach.
    sel.forEach((s, k) => {
      if (s.tal) return;
      const orig = s.orig;
      const valido = c => candidato(c) && !usados.has(c.id) && (!_genPatron(c) || !patrones.has(_genPatron(c)))
        && !enDia.some(d => d.muscle === c.muscle && d.type === c.type && _genPatron(d) === _genPatron(c));
      const primero = (lista) => lista.find(valido) || null;
      const mismo = lib.filter(c => c.muscle === orig.muscle);
      // Con carga alta: primero la guiada; si el cambio es por salud y no hay guiada, cualquiera; si es solo por carga, solo guiadas.
      const ord = f => !altaCarga ? [f] : s.porSalud ? [c => f(c) && guiado(c), f] : [c => f(c) && guiado(c)];
      let nuevo = null;
      const alt = s.it.alternativa ? porId.get(s.it.alternativa) : null;
      if (alt && valido(alt) && (!altaCarga || guiado(alt) || !deFuerza(alt))) nuevo = alt;
      const tiers = [c => c.type === orig.type && _genPatron(c) === _genPatron(orig), c => c.type === orig.type, c => true];
      for (let t = 0; !nuevo && t < tiers.length; t++) for (const f of ord(tiers[t])) { nuevo = primero(mismo.filter(f)); if (nuevo) break; }
      // Si el hueco es la apertura del día (primer puesto o compuesto objetivo), cualquier compuesto de los músculos objetivo.
      if (!nuevo && s.porSalud && foco.length && (k === 0 || (orig.type === 'Compuesto' && foco.indexOf(orig.muscle) >= 0)))
        nuevo = (altaCarga && primero(lib.filter(c => c.type === 'Compuesto' && foco.indexOf(c.muscle) >= 0 && guiado(c))))
          || primero(lib.filter(c => c.type === 'Compuesto' && foco.indexOf(c.muscle) >= 0));
      if (!nuevo && !s.porSalud) nuevo = orig; // carga alta sin variante guiada: se queda la del coach
      if (nuevo) registrar(nuevo);
      s.ex = nuevo; s.nuevo = !!nuevo && nuevo !== orig;
    });
    const out = [];
    sel.forEach(s => {
      if (!s.ex) return;
      const c = ajustar(_genMaterialize(s.ex, schemeTpl), s.it);
      if (s.nuevo) {
        c.plantillaReemplazo = s.it.id;
        c.plantillaReemplazoNombre = (porId.get(s.it.id) || {}).name || '';
        c.plantillaMotivo = s.porSalud ? 'salud' : 'carga';
      }
      out.push(c);
    });
    // Si algo se reemplazó, el compuesto de un músculo objetivo abre el día (como en el resto del generador).
    if (out.some(c => c.plantillaReemplazo) && foco.length && out.length) {
      const k = out.findIndex(c => c.type === 'Compuesto' && foco.indexOf(c.muscle) >= 0);
      if (k > 0) out.unshift(out.splice(k, 1)[0]);
    }
    return { nombre: dia.nombre, exs: out };
  });
}

// ── REGENERAR NO BORRA SIN PREGUNTAR (v746) ───────────────────────────────────────────────────────
// 🔴 Regenerar sobrescribía `c.routines` sin avisar: lo que el coach había revisado, lo puesto desde su
// plantilla de inicio y hasta una semana con entrenos registrados desaparecían con un toque.
// `regenerarMotivos` dice POR QUÉ habría que preguntar (PURA): rutinas revisadas por el coach
// (`reviewed:true`, que se marca cuando él guarda una rutina generada), armadas por él a mano (sin
// `generated`), puestas desde plantilla (`origen:'plantilla-inicio'`) o con entrenos registrados.
// `regenerarAviso` arma el texto (para quien lee: 'coach' o 'client'); null = no hace falta preguntar.
function regenerarMotivos(client, history) {
  const rs = (client && Array.isArray(client.routines)) ? client.routines.filter(r => r && typeof r === 'object') : [];
  const out = [];
  if (!rs.length) return out;
  if (rs.some(r => r.reviewed === true)) out.push('revisadas');
  if (rs.some(r => !r.generated)) out.push('del_coach');
  if (rs.some(r => r.origen === 'plantilla-inicio')) out.push('plantilla');
  if (Array.isArray(history) && history.length) out.push('entrenos');
  return out;
}
function regenerarAviso(motivos, audience) {
  if (!motivos || !motivos.length) return null;
  // Tres lectores: 'coach' (tú), 'client' (la persona SIN entrenador: no hay nadie a quien nombrar) y
  // 'client_coach' (la persona con entrenador). Nunca dice que se borren los entrenos (no se borran).
  const quien = audience === 'coach' ? 'coach' : audience === 'client_coach' ? 'client_coach' : 'client';
  const txt = {
    coach:        { revisadas: 'rutinas que ya revisaste', del_coach: 'rutinas armadas por ti', plantilla: 'la rutina de inicio de tu plantilla' },
    client:       { revisadas: 'una semana que ya ajustaste', del_coach: 'rutinas que armaste tú', plantilla: 'tu rutina de inicio' },
    client_coach: { revisadas: 'rutinas que tu entrenador ya revisó', del_coach: 'rutinas que armó tu entrenador', plantilla: 'tu rutina de inicio' },
  }[quien];
  const lista = motivos.filter(m => m !== 'entrenos').map(m => txt[m]).filter(Boolean);
  const unida = lista.length > 1 ? lista.slice(0, -1).join(', ') + ' y ' + lista[lista.length - 1] : lista[0];
  const sujeto = quien === 'coach' ? 'Esta persona ya tiene ' : 'Ya tienes ';
  const suya = quien === 'coach' ? 'su' : 'tu';
  const entrenos = motivos.indexOf('entrenos') >= 0;
  const cola = entrenos ? (quien === 'coach' ? ' Sus entrenos registrados se conservan.' : ' Tus entrenos registrados se conservan.') : '';
  if (!unida) return sujeto + 'entrenos registrados. Si sigues, ' + suya + ' semana se reemplaza por una nueva; los entrenos quedan guardados.';
  return sujeto + unida + '. Si sigues, se reemplazan por una semana nueva y no se puede deshacer.' + cola;
}

// ── CAMBIOS DE EJERCICIO EN EL ENTRENO (v746) ─────────────────────────────────────────────────────
// Cuando alguien cambia un ejercicio de HOY (🔄) queda UNA línea para que el coach lo vea después: qué
// cambió por cuál y cuándo. Viaja en el perfil de la persona (sin tablas nuevas) y se poda a 40.
// Dice más que cualquier encuesta: un cambio repetido del mismo ejercicio es una máquina que no hay.
const SWAP_LOG_MAX = 40;
function swapLogAdd(client, ev) {
  if (!client || !ev || !ev.from || !ev.to || !ev.from.id || !ev.to.id || ev.from.id === ev.to.id) return null;
  const e = {
    at: ev.at || new Date().toISOString(), rid: ev.rid || '', rn: String(ev.rn || '').slice(0, 60),
    from: { id: ev.from.id, name: String(ev.from.name || '').slice(0, 80) },
    to: { id: ev.to.id, name: String(ev.to.name || '').slice(0, 80) },
  };
  const lista = Array.isArray(client.swapLog) ? client.swapLog.slice() : [];
  lista.push(e);
  client.swapLog = lista.slice(-SWAP_LOG_MAX);
  return e;
}

// Detección de limitaciones físicas en `notes` (lo que hace Laura, codificado).
// `lumbar` ampliada 2026-08-02 con las formas que la gente SÍ escribe (lumbago, espondilo-,
// protrusión, estenosis, sacroilíaco, "me duele la espalda", L4/L5/S1).
// 🔒 `hernia` A SECAS SE QUEDA EN `lumbar`, Y NO SE «CORRIGE» (Laura, 2-ago y 5-nov Q6). Dos motivos:
//  (1) desaconseja Valsalva y carga axial alta, así que con cualquier hernia el error va hacia el lado
//      seguro; (2) desde v727, con una hernia del ABDOMEN (umbilical, inguinal, ventral…) la clave
//      `core_central` saca lo que carga la pared, pero por NOMBRE no puede ver cuánta carga lleva un
//      peso muerto ni si se retiene el aire: `lumbar` hace de MEDIDOR DE CARGA (saca peso muerto,
//      sentadilla con barra, remo con barra, militar con barra). Por eso «hernia umbilical» da las DOS
//      claves y el aviso al coach explica que la zona lumbar se activó a propósito. Candado en la suite:
//      «hernia umbilical» → lumbar + core_central · «hernia discal L5» → solo lumbar · «tengo una hernia»
//      → solo lumbar · «hernia inguinal» → lumbar + core_central + aductor + abductor.
// ── v727 · CONDICIONES (dictámenes de Laura del 5-nov, `docs/poblaciones-2026-11-05/`) ──────────
// `core_central` (abdomen y piso pélvico), `hueso` (salud ósea), `presion` (presión arterial o
// corazón) y `embarazo` NO son zonas de dolor: son condiciones. Filtran igual que una zona (misma
// puerta, `GEN_ZONE_EXCL`), pero se le HABLAN distinto a la persona (`GEN_COND_KEYS`). El PO decidió
// (5-nov) que la app NO pregunta por ellas: solo se leen si la persona o el coach las ESCRIBE.
// 🔒 Sin lookbehind en ninguna (`(?<!…)` revienta el parseo en Safari < 16.4 y tumba avi-core entero;
// la suite lo verifica). Cada término corto con su borde de palabra y su CONTROL en la suite.
// Una sola constante para la palabra embarazo: la usan `core_central`, `embarazo` y `lim.embarazo`.
const GEN_EMBARAZO_RE = /embaraz(?!os[oa])|gestante|gestacion|prenada|dulce espera|futura mama|bebe (viene )?en camino|(estoy|ando|vamos|estamos) esperando (un |mi |a mi |al )?(bebe|hij[oa]|nino|nina)|espero (un |mi )?(bebe|hij[oa]|nino|nina)|(voy|vamos) a (tener (un |una |mi |nuestro |nuestra )(bebe|hij[oa])|ser (mama|madre))|\bencinta\b|\ben cinta\b|gestando|(estoy|ando|esta) en estado(?! de (salud|animo|forma|shock|coma|alerta))|^ *en estado *$|en estado de (gravidez|buena esperanza)|estoy esperando *([.,;!)]|$)|(tengo|llevo|voy en|voy por|ya tengo|ya voy en|ya llevo) \d+ semanas *([.,;!)]|$)/;
// ── v729 · CUANDO EL EMBARAZO TERMINA (Laura, 5-nov noche: `docs/poblaciones-2026-11-05/laura-postparto.md`) ──
// 🔴 El texto de v727 le pedía al coach «si el embarazo ya terminó, quita la frase», y quitarla apagaba TAMBIÉN el
// filtro del abdomen y del suelo pélvico justo en el postparto. Y las formas naturales de anotar el parto («ya nació
// el bebé», «parto hace 1 mes», «recién parida») no se leían. Cuatro regex armadas por piezas con nombre (una literal
// de 3.000 caracteres no se puede revisar); la suite afirma sobre su `.source` que no llevan lookbehind.
// «Hace años»: mira UNA palabra adelante. Más ancha se comía «tuvo un bebé y es de 30 años».
const GEN_NUM = String.raw`(\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|varios|muchos)`;
const GEN_ANT = String.raw`(?!( \w+)? (hace|de)( mas de| como| unos| casi)? ${GEN_NUM} anos|( \w+)? (en|del) (19|20)\d\d)`;
const GEN_BEBE = String.raw`(bebe|bebita|bebito|beba)`;
const GEN_HIJO = String.raw`(hij[oa]|nene|nena|nino|nina|gemelos|mellizos)`;
const GEN_DET = String.raw`(un |una |mi |su |el |al |nuestro |nuestra |a mi |a su )?`;
const GEN_TIEMPO = String.raw`(\d+ (dias?|semanas?)|([1-9]|1\d|2[0-4]|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce) mes(es)?|(un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) (dias?|semanas?))`;
// La lactancia entra como SEÑAL de postparto (no limita la carga por sí misma, pero quien la escribe suele estar en los
// dos años del parto: la población invisible de la diástasis). Decisión del PO (5-nov): como prevención.
const GEN_LACTANCIA_SRC = String.raw`lactanc|lactand|amamant|lactante|(doy|dando|dar|di|le doy|le estoy dando) (el )?pecho (a |al )?(mi |un |el |su )?(${GEN_BEBE}|${GEN_HIJO})`;
const GEN_LACTANCIA_RE = new RegExp(GEN_LACTANCIA_SRC);
const GEN_POSTPARTO_RE = new RegExp([
  String.raw`post[ -]?parto|pos[ -]?parto|puerper`,
  String.raw`(tras|luego del?|despues del?) (el |mi |un |este )?parto`,
  String.raw`\bparto${GEN_ANT} (hace|reciente|fue|prematur|complicad|dificil|largo|rapido|asistid|inducid)`,
  String.raw`\b(el |mi |su )?${GEN_BEBE}${GEN_ANT} (ya )?nacio`,
  String.raw`\b${GEN_HIJO}${GEN_ANT} (ya )?nacio`,
  String.raw`\bnacio ${GEN_DET}(${GEN_BEBE}|${GEN_HIJO})${GEN_ANT}`,
  String.raw`\bnacieron (mis |los |las |nuestros )?(gemelos|mellizos|hijos|bebes)`,
  String.raw`\b(tuve|tuvo|tuvimos|tuvieron|acab\w* de tener) ${GEN_DET}${GEN_BEBE}${GEN_ANT}`,
  String.raw`\b(tuve|tuvo|tuvimos) ${GEN_DET}${GEN_HIJO} hace ${GEN_TIEMPO}`,
  String.raw`\b(tengo|tiene|tenemos) ${GEN_DET}${GEN_BEBE}${GEN_ANT}`,
  String.raw`\b${GEN_BEBE} (tiene |de |con )${GEN_TIEMPO}`,
  String.raw`\b${GEN_HIJO} (tiene |de |con )${GEN_TIEMPO}`,
  String.raw`recien (parid[ao]|mama|madre|dio a luz|di a luz|tuve|tuvo)`,
  String.raw`\b(mi|su|nuestro) (bebe )?recien nacid`,
  String.raw`acab\w* de (parir|dar a luz|ser (mama|madre))`,
  String.raw`\b(mama|madre) (reciente|primeriza|nueva)\b`,
  String.raw`\b(mama|madre)${GEN_ANT} hace`,
  // 🔴 Con el `\b`: sin él «cesaria» cae dentro de «nece-SARIA» y el ejercicio e93 se leía como cesárea (lo cazó Laura).
  String.raw`\bcezarea|\bsesarea|\bcesaria\b`,
  GEN_LACTANCIA_SRC,
].join('|'));
// La bandera `postparto` también la levantan las frases que ya leía la entrada vieja de `core_central` (y no la diástasis,
// la hernia ni la cirugía: esas no son recientes).
const GEN_POSTPARTO_VIEJO_RE = /post ?parto|pos ?parto|despues (de|del) (mi |el )?parto|(tuve|tras) (un |mi )?parto|parto (natural|vaginal|por cesarea)|(^| )(di|dio|dieron|dar) a luz( |$)|cesarea/;
// «Ya no estoy embarazada», «mi embarazo terminó»: NO es «no hay embarazo», es que hubo parto o pérdida. Se quitan del
// texto antes de buscar `embarazo` y suman `core_central`. 🔒 Las demás negaciones («no estoy embarazada», «no sé si
// estoy embarazada») NO se leen a propósito: el falso positivo cuesta sobrerrestricción; el falso negativo dejaría a
// una embarazada sin filtro (Laura P3).
const GEN_EMBARAZO_FIN_RE = new RegExp([
  String.raw`ya no (estoy|esta|ando|andaba) (embarazad[ao]|en embarazo|gestando)`,
  String.raw`(deje|dejo) de estar embarazad[ao]`,
  String.raw`(el |mi |su )embarazo (ya )?(termino|acabo|finalizo|paso|concluyo)`,
  String.raw`(termino|acabo|finalizo) (el |mi |su )embarazo`,
  String.raw`ya no hay embarazo`,
].join('|'));
// La pérdida del embarazo: `core_central` SOLA, nunca la lista ni los textos del embarazo (Laura P4). «Perdí a mi hijo»
// queda fuera a propósito: es un duelo, no una pérdida gestacional, y la app no debe asumirlo.
const GEN_PERDIDA_RE = new RegExp([
  String.raw`perd(i|io|imos|ieron) (a |al |el )?(mi |su |nuestro )?(embarazo|${GEN_BEBE}|gestacion)`,
  String.raw`perdida (gestacional|del embarazo|de (mi |un |el )?(embarazo|bebe|gestacion))`,
  String.raw`\baborto|\bme aborto|\babortamos|legrado|curetaje|malparto|mortinato`,
  String.raw`muerte (fetal|gestacional|perinatal|intrauterina)`,
  String.raw`embarazo (ectopico|molar|anembrionic\w*|bioquimico|no evolutivo|detenido)`,
  String.raw`(se )?(me|nos) murio (el |mi |nuestro )?${GEN_BEBE}|${GEN_BEBE} (murio|fallecio|sin vida)|nacio (muert[oa]|sin vida)`,
].join('|'));
// Con una pérdida anotada, el embarazo solo se conserva si la nota dice que HOY hay uno («estoy embarazada de nuevo»).
const GEN_EMBARAZO_ACTUAL_RE = /(estoy|ando|estamos|quede|volvi a quedar|volvi a estar|de nuevo|otra vez) (de nuevo |otra vez )?(en )?embarazad|embarazad[ao] (de nuevo|otra vez)|\d+ (semanas|meses) de (embarazo|gestacion)/;
// 🚑 Síntomas que pueden venir del corazón o de la respiración (Laura, E4). SOLO AVISO, decisión del PO
// (5-nov): «recomendar de una vez valoración por profesionales de la salud y listo». No quita nada y,
// a diferencia de la del nervio, DISPARA SOLA (sin otra limitación). «Dolor de pecho» a secas NO
// dispara: en un gimnasio es músculo; el corazón se separa por la irradiación, el esfuerzo general
// («al correr», no «por el press») y las palabras que el músculo no usa («opresión»).
const GEN_CARDIAC_RE = /palpitacion|taquicardia|desmay|sincope|(perdi|perdida de)l? (el )?conocimiento|se me (acelera|dispara|sale|salta)\w* (el )?(corazon|pecho)|corazon (acelerado|desbocado)|(el )?corazon (me )?(late|se pone)( muy| demasiado| super| bien)? \w*(rapido|fuerte|raro|acelerad)|latidos? (irregulares|raros|fuertes|descontrolados)|me duele el corazon|dolor\w* (fuerte |agudo )?(en|del|de) (el )?(corazon|pecho)[^.]{0,40}(al|cuando|mientras|despues de|con) (hacer |el |un |mucho |algun |cualquier |subir |subiendo )?(ejercicio|esfuerzo|corr(er|o|iendo)|trot(ar|o|ando)|camin(ar|o|ando)|escaleras|cardio|actividad)|dolor\w* (en|del|de) (el )?pecho (que )?(se )?(me )?(irradia|baja|pasa|va|se corre|se extiende) (al|a la|hacia|por)( el)? (brazo|mandibula|quijada|espalda|cuello)|opresion (en|del|de) (el )?(pecho|torax)|presion (fuerte )?en (el )?pecho|se me aprieta (el )?pecho|me aprieta (el )?pecho (al|cuando|mientras) (corro|camino|subo|hago|me esfuerzo|troto|entreno)|siento (que )?(me )?aprieta (el )?pecho|(siento|tengo|con) (como )?(un )?peso en (el )?pecho|me falta (el )?(aire|aliento|respiracion)|falta de (aire|aliento)|no puedo respirar|dificultad para respirar|disnea|me ahogo (al|cuando|con|sin|de repente|en reposo|caminando|subiendo)|\bmare(o|os|ada|ado)\b(?! (en|de|por|al) (el |un |los |las )?(carro|carros|bus|buses|avion|barco|bote|moto|viaje|viajar|viajes|transporte))|me marea\b|vertigo(?! a (las |la )?altura)|vision (borrosa|nublada)|se me nubla la vista/;
const GEN_COND_KEYS = ['core_central', 'hueso', 'presion', 'embarazo'];
// Con `presion` o `core_central` (y `embarazo`, que siempre viaja con `core_central`) el esquema NUNCA
// baja de 8 repeticiones y no se ofrece el bloque 5×5 del estancamiento: lo que el nombre de un
// ejercicio no deja ver es la carga máxima y el aire retenido (Laura, Q2). `hueso` NO: ahí la carga
// progresiva ES el tratamiento.
const GEN_MIN_REPS8_KEYS = ['presion', 'core_central', 'embarazo'];
// 🔴 v676 · LAS NOTAS SOLO RECONOCÍAN 3 ZONAS DE 11 (R13, 27-sep). Lucía Ríos tiene escrito
// «Rodillas desgastadas, dolor en la espalda alta, dolor en los codos» y el lector devolvía SOLO
// `rodilla`: las reglas de codo y cuello existían y no le llegaban. Las zonas nuevas NO traen
// reglas nuevas: cada entrada apunta a un ÁREA del cuestionario de dolor y hereda sus reglas de
// `painExclZones` — el mapa que Laura ya aprobó («espalda alta» → cuello, «cadera o ingle» →
// aductor+abductor, «muslo por detrás» → lumbar+isquios). Una sola fuente: si mañana cambia el
// mapa, cambian las dos puertas a la vez.
// 🔒 LÍMITES DE PALABRA, cada uno con su control en la suite: `\bcodos?\b` (a secas se come
//    «huevos de CODOrniz»), `\bingle\b` (a secas se come «inglés» normalizado), sin `mano` suelta
//    («a una mano», «mano derecha»), sin `gluteo` (es el objetivo nº1 que se escribe, no una
//    lesión, y el abductor quitaría el clamshell, que es el correctivo de rodilla), sin `pie`
//    («de pie») y sin `gemelo`.
// 🔒 `lumbar` ya no se come «me duele la espalda ALTA»: esa frase es cuello, no columna baja.
const GEN_LIMIT_KWS = [
  { zone: 'rodilla', re: /rodilla|menisco|patela|rotula|ligamento|\blca\b|\blcl\b|condromalac|condropat|cartilago|osgood/ },
  { zone: 'lumbar', re: /lumbar|lumbago|espalda baja|lumbalgia|hernia|ciatic|disco|escolios|espondil|protusi|protrusi|estenosis|sacroil|dolor de espalda(?! alta)|me duele la espalda(?! alta)|\bl4\b|\bl5\b|\bs1\b|columna|me duele (la |mi )?cintura|dolor\w* (de|en) (la |mi )?cintura|cintura (adolorida|lastimada|mala)|(dolor|problema|molestia|lesion)\w* (de|en|con) (la |mi )?espalda(?! alta)|espalda (me (molesta|duele)|mala|lastimada|lesionada|adolorida)(?! alta)|(mala|lastimada|lesionada) (la |mi )?espalda(?! alta)|parte baja de (la |mi )?espalda|artrodesis|coxis|coccix|rabadilla|discal|discopat|abombamiento|(dolor|corrientazo)\w* que (me )?(baja|corre|recorre|se va) (por|a) (la |las |mi |mis )?pierna/ },
  { zone: 'hombro', re: /hombro|manguito|rotador|deltoid|supraespinos|subacromial|pinzamiento|clavicula|bursitis|(el |los |mi |mis )?brazos? no (me )?(sube|suben|levanta|levantan)|no (puedo|logro) (subir|levantar) (el |los |mi |mis )?brazo/ },
  { zone: 'generic', re: /lesion|operad|postoperat|posoperat|tendon|cirugia|protesis|fractura/ },
  { area: 'cuello', re: /cuello|cervical|torticolis|\bnuca\b/ },
  { area: 'espalda alta', re: /espalda alta|parte alta de la espalda|trapecio|interescapular|omoplato/ },
  { area: 'codo', re: /\bcodos?\b|epicondil|epitrocle/ },
  { area: 'muñeca o mano', re: /muneca|carpian|quervain|(dolor|lesion|fractura|molestia)\w* (de |en )?(la |las )?manos?\b/ },
  { area: 'pecho', re: /\bpecho\b|pectoral|esternon|costocondr|costilla/ },
  { area: 'tobillo o pie', re: /tobillo|aquiles|fascitis|fascia plantar|espolon|\btalon\b/ },
  { area: 'pantorrilla', re: /pantorrilla|\bsoleo\b/ },
  { area: 'muslo por detrás', re: /isquio|femoral|muslo por detras|detras del muslo|parte de atras del muslo/ },
  { area: 'muslo por delante', re: /muslo por delante|cuadricep/ },
  { area: 'cadera o ingle', re: /cadera|\bingle\b|inguinal|pubalgia|\bpubis\b/ },
  { area: 'muslo por dentro (aductores)', re: /\baductor/ },
  { area: 'cara externa del muslo o glúteo (abductores)', re: /abductor|trocanter/ },
  // v727 · condiciones (Laura, 5-nov Q1; 60 frases medidas, 0 discrepancias). `parto` suelto NO entra
  // («parto de cero», «reparto»); `presion` a secas NO entra jamás («presión en el pecho» es bandera
  // roja, no hipertensión); `bypass` solo con «gastric» o «coronari»; `\bstent\b` («consistente»).
  { zone: 'core_central', re: /post ?parto|pos ?parto|despues (de|del) (mi |el )?parto|(tuve|tras) (un |mi )?parto|parto (natural|vaginal|por cesarea)|(^| )(di|dio|dieron|dar) a luz( |$)|diastasis|separacion (abdominal|de (los )?(rectos|abdominales))|cesarea|(piso|suelo) pelvic|prolapso|incontinencia|hernias? (umbilical|abdominal|ventral|epigastric|incisional|inguinal|hiatal)|hernias? (en |de |del )(el |mi )?(ombligo|abdomen|vientre|estomago)|eventracion|histerectom|abdominoplast|bariatric|manga gastric|bypass gastric|laparotom|(cirugia|operacion) (abdominal|de abdomen)|(se me|me) (sale|escapa|salen|escapan) (la )?(orina|pipi|chichi)|escapes? de orina|perdidas? de orina|me orino|me hago (pipi|chichi)|(vejiga|matriz|utero) caid|caida de (la )?(vejiga|matriz|utero)|(operaron|operada|operado|operacion|cirugia|sacaron|quitaron|extirparon)\w* (de |del )?(la |el )?(matriz|utero)/ },
  { zone: 'hueso', re: /osteopeni|osteopor|descalcifi|densidad osea|huesos (fragiles|debiles|porosos)|fragilidad osea|fractura (vertebral|por compresion|por fragilidad|de (la )?columna)|aplastamiento vertebral|vertebra aplastada|huesos de cristal|(falta|perdida|poco|bajo|baja)\w* (de )?calcio|calcio (bajo|en los huesos)/ },
  { zone: 'presion', re: /hipertens|(presion|tension) (arterial )?(alta|elevada)(?! en )|\bhta\b|cardiopat|arritmia|taquicardia|infarto|angina de pecho|\bstent\b|marcapaso|angioplast|bypass coronari|insuficiencia cardiac|enfermedad (del )?corazon|problemas? (del |de |en el )?(el )?corazon|problemas? cardiac|soplo cardiac|valvulopat|losartan|enalapril|amlodipin|captopril|metoprolol|atenolol|carvedilol|hidroclorotiazida|valsartan|preeclampsia|(sufro|padezco|sufre|padece)\w* (de |del )?(la )?(presion|tension)(?! (baja|en ))|(presion|tension) (se me|me) (sube|dispara|pone alta)|se me (sube|dispara) la (presion|tension)|(pastilla|medicamento|medicina|remedio|droga)s? (para|de) la (presion|tension)|problemas? (de|con) (la )?(presion|tension)(?! (baja|en ))|^ *(la |mi )?(presion|tension)( arterial)? *$|(sufro|padezco|sufre|padece|enferm[oa])\w* del corazon|(tengo|tiene) un soplo|soplo (en el |del |al )?corazon|^ *soplo *$|(opera\w*|cirugia) (del |al |a |de )?(corazon|cardiac)|corazon abierto|cateterism|(falla|insuficiencia|enfermedad) cardiac|(soy|es) cardiac|paciente cardiac|preinfarto/ },
  // 🔒 EMBARAZO = `embarazo` + `core_central`, SIEMPRE juntas (Laura E1): el abdomen, el impacto y los
  // lastres los quita `core_central`; `embarazo` suma boca arriba, boca abajo, caídas y esfuerzo
  // máximo. El trimestre NO se lee (E1): un número en la nota casi nunca es la edad gestacional y
  // solo serviría para RELAJAR la lista.
  // v729 · `emb:true`: esta entrada se prueba sobre la nota SIN las frases de pérdida ni de fin del embarazo (ver
  // `parseLimitations`), y se calla si hay una pérdida anotada sin un embarazo actual.
  { zones: ['embarazo', 'core_central'], re: GEN_EMBARAZO_RE, emb: true },
  // v729 · el parto dicho como lo dice la gente, la pérdida y el fin del embarazo: `core_central` SOLA (Laura P2-P4).
  { zone: 'core_central', re: GEN_POSTPARTO_RE },
  { zone: 'core_central', re: GEN_PERDIDA_RE },
  { zone: 'core_central', re: GEN_EMBARAZO_FIN_RE },
];
// 🔴 ESTE MAPA SE LLENA COMPLETO O LA ZONA NACE MUDA. Lo cazó Laura midiendo (dictamen del
// 27-ago §5): desde la adenda del 8-ago, `aductor`, `abductor`, `cuello` y `tobillo` no tenían
// etiqueta, así que la ficha del coach le decía «reportó dolor: quitamos de su plan lo que suele
// molestar ahí» SIN DECIR DÓNDE, y —peor— `warmupWarnZones` hace `.map(...).filter(Boolean)` y
// devolvía VACÍO: cuando el coach armaba el calentamiento a mano, la app no le marcaba nada.
// Al motor se le FILTRA y al coach se le MARCA; sin etiqueta, la marca no existe.
const GEN_ZONE_LABEL = {
  rodilla: 'rodilla', lumbar: 'zona lumbar', hombro: 'hombro',
  aductor: 'muslo por dentro', abductor: 'cara externa del muslo o glúteo',
  cuello: 'cuello', tobillo: 'tobillo',
  codo: 'codo', muneca: 'muñeca o mano', pecho: 'pecho',
  isquios: 'la parte de atrás de tu muslo (isquiotibiales)',
  generic: 'lesión/postoperatorio',
  // v727 · condiciones (Laura Q4/E3): sustantivo singular que acepta el «su» fijo de «Ojo con su …».
  core_central: 'abdomen y piso pélvico', hueso: 'salud ósea', presion: 'presión arterial o corazón',
  embarazo: 'embarazo',
};
// El embarazo implica la regla del abdomen: si las dos salen juntas en una etiqueta, solo se nombra el
// embarazo («Ojo con su embarazo», no «…su abdomen y piso pélvico y embarazo»). Laura E3 §1.
function _dedupCondKeys(keys) {
  const k = keys || [];
  return k.indexOf('embarazo') >= 0 ? k.filter(z => z !== 'core_central') : k.slice();
}
// Síntomas que sugieren compromiso NERVIOSO (radiculopatía). No cambian qué se excluye —
// cambian lo que la app le dice al coach: esto es criterio de DERIVACIÓN médica antes de
// cargar, no de sustituir un ejercicio por otro. (Veredicto de Laura, fisio, 2026-08-02.)
const GEN_NERVE_RE = /ciatic|irradia|hormigueo|adormec|se me duerme|pierda fuerza|debilidad|que (me )?(baja|corre|recorre) por (la |las |mi |mis )?pierna/;
// Ejercicios a EXCLUIR por zona (match contra nombre normalizado). Preferimos variantes seguras
// dejando que el fallback elija otras del mismo músculo.
//
// ⚕️ Listas dictadas por Laura (fisioterapeuta) el 2026-08-02 — veredicto VINCULANTE, no se
// tocan sin ella. Nacen de una medición: con «hernia discal» declarada el generador entregaba
// las MISMAS 1.246 flexiones de columna que sin declarar nada (Russian Twist 462 veces, Crunch
// 448) mientras el texto le prometía al coach que había excluido lo contraindicado.
//  · lumbar  — antes solo cubría bisagra e hiperextensión: NADA de flexión, rotación cargada ni
//              impacto, que es el 100% del hueco de core de cada día. `sentadilla` a secas se
//              ESTRECHÓ a las variantes con barra: borraba el wall-sit y el sit-to-stand, que
//              son terapéuticos. En rodilla, en cambio, se conserva ancho A PROPÓSITO (ahí el
//              riesgo está en rango y alineación, y el sistema no controla ninguno de los dos).
//  · rodilla — se le iba `extension de cuadriceps`: extensión terminal bajo carga es el pico de
//              estrés femoropatelar, el ejercicio nº1 de su columna «Evitar».
//  · hombro  — cubría 3 patrones de ~10: se colaba TODO el press por encima de la cabeza que no
//              fuera con barra (mancuernas, máquina, banda, mochila, pike, Arnold).
//  · 2026-08-08 (ADENDA de Laura, `docs/dictamen-laura-dolor-2026-08-08.md`): entran las 4 zonas
//    que faltaban —aductor, abductor, cuello, tobillo— y se parchean 3 huecos VIVOS que encontró
//    Coach Pro. Los tres se colaban porque **el filtro mira el NOMBRE y no la descripción**:
//    `e212 «Paseo del Camarero»` es un acarreo con la mancuerna SOBRE LA CABEZA, `e211 «Colgarse
//    de la Barra»` es tracción pura, y el patrón de ESCALÓN (e41/e107/e145/e199) es carga
//    unilateral sobre una rodilla. Van como REGEX y no como lista de ids a propósito: son
//    familias nombrables, y una lista solo atrapa lo que ya existe.
//    🔒 `e211` sale de `hombro` pero SE QUEDA en `lumbar`: ahí la descompresión sí es útil y no
//    hay articulación irritada colgando. Criterio de Laura, no simetría automática.
// 🔒 `\bsalto` Y NO `salto` A SECAS, en las SEIS zonas que lo usan. Segunda vez de esta clase
// (la primera fue `rana` dentro de «araña», v547): «Bicicleta de A-SALTO» contiene `salto`, y sin el
// límite de palabra la máquina de MENOR impacto que existe caía en rodilla, lumbar, aductor,
// abductor, cuello y tobillo — justo la que se le da a quien tiene esas zonas. El límite va solo al
// principio para que siga cazando «saltos», «saltar» y «salto» (medido: las 8 del catálogo siguen
// cayendo). ⚠️ Al escribir un término CORTO en estas listas, pregúntate de qué palabras es subcadena.
// 🛞 v719 · VOLTEO DE LLANTA (Laura y Coach Pro, 23-oct-2026): cae en SIETE zonas por su mecanismo — lumbar
// (carga pesada desde el suelo en bisagra, como `peso muerto`), rodilla (arranque en flexión profunda y empuje
// con el muslo, como `clean`), codo (agarre supino bajo carga: el mecanismo descrito de rotura distal del bíceps),
// muñeca (dedos en hiperextensión bajo la llanta y empuje con la muñeca extendida), hombro (empuje explosivo de
// la carga), cuello (tracción pesada de trapecio, como `farmer`) y pecho (el pecho apoyado contra la llanta al
// arrancar). 🔒 NO cae en aductor, abductor, tobillo ni isquios: sin base abierta, sin apoyo unilateral
// sostenido, sin impacto, y la bisagra ya la cubre `lumbar`. El término va COMPLETO (`volteo de llanta`, no
// `llanta` ni `volteo`): medido, en el catálogo solo lo contiene e382.
const GEN_ZONE_EXCL = {
  rodilla: /sentadilla|zancada|estocada|desplante|\bsalto|saltarin|pistol|bulgara|extension de cuadriceps|burpee|sprawl|thruster|lanzamiento|clean|man maker|sprint|rodillas altas|step ?-?up|escalon|subida con rodilla|volteo de llanta|tire flip/,
  // ⚠️ `buenos dias CON BARRA` y no a secas (Laura, auditoría 2026-08-08): a secas se llevaba
  // `e148 «Patrón de Bisagra (Buenos Días SIN PESO)»`, que es el ejercicio con el que se le enseña
  // a alguien con lumbalgia a moverse desde la cadera y no desde la columna. No es un caso de
  // «ancho a propósito» como rodilla: allí el riesgo vive en el rango y la alineación y el sistema
  // no controla ninguno; aquí **el peso está en el nombre**, así que no hay ambigüedad.
  // 🔒 `wai3` («Peso muerto con peso corporal») SIGUE fuera por id, y la razón no es el riesgo
  // sino el PROPÓSITO: es un ensayo del peso muerto justo antes de una sesión de la que el filtro
  // ya quitó todos los pesos muertos — no tiene beneficio que compense. `e148` sí lo tiene.
  lumbar: /peso muerto|remo con barra|buenos dias con barra|hiperexten|sentadilla con barra|sentadilla frontal|sentadilla hack|sentadilla en smith|sentadilla sumo|crunch|russian twist|hollow|rueda abdominal|ab wheel|elevacion de piernas|oruga|superman|azote|pesa rusa|man maker|thruster|clean|push press|lanzamiento|militar con barra|\bsalto|saltarin|burpee|sprawl|sprint|caminata del granjero|farmer|paseo del camarero|camarero|volteo de llanta|tire flip/,
  hombro: /tras ?nuca|trasnuca|fondos|press militar|press de hombro|arnold|pike|push press|thruster|clean|azote|man maker|sobre la cabeza|agarre amplio|pasa-?vallas|cuerdas de batalla|aperturas con mancuernas|aperturas declinadas|press de banca con barra|press inclinado con barra|press declinado con barra|paseo del camarero|camarero|colgarse|volteo de llanta|tire flip/,
  // 🔒 ADUCTOR — ANCHO en lateral/apertura/explosivo, ESTRECHO en sentadilla (solo `sumo`). El
  // mecanismo de lesión es el cambio de dirección y la base abierta, no la sentadilla: la
  // sentadilla estrecha, la prensa y el wall-sit son EL CAMINO DE VUELTA. Si `sentadilla` entrara
  // a secas se repetiría el error que borraba el sit-to-stand.
  aductor: /aduccion|abduccion|sumo|clamshell|concha|hidrante|fire hydrant|frog|\brana\b|patinador|tijera|90\/90|estiramiento del mundo|zancada con giro|balanceo de piernas|(zancada|paseo|paso|patada|estocada|desplante|abduccion|balanceo) lateral|\bsalto|saltarin|burpee|sprawl|sprint/,
  // 🔒 ABDUCTOR — ANCHO en abducción/lateral/UNILATERAL DE PIE. El glúteo medio se provoca
  // sosteniendo la pelvis sobre UNA pierna: por eso caen búlgara, step-up y las variantes a una
  // pierna. La zancada bilateral con apoyo sobrevive (es 🟡, no ❌).
  abductor: /abduccion|aduccion|clamshell|concha|hidrante|fire hydrant|patinador|90\/90|(zancada|paseo|paso|patada|estocada|desplante|balanceo) lateral|zancada caminando|bulgara|step ?-?up|escalon|subida con rodilla|sentadilla a una pierna|rumano a una pierna|\bsalto|saltarin|burpee|sprawl|sprint|tijera/,
  // 🔒 CUELLO — MEDIO-ANCHO. Cae lo que carga por encima de la cabeza, lo que cuelga, lo que mete
  // al cuello en el crunch y el impacto; NO cae lo que se hace sentado con respaldo.
  // ⚠️ `buenos dias con barra` y no `buenos dias`: el segundo se comía `e148 Patrón de Bisagra
  // (sin peso)`, que es la versión terapéutica. Igual `elevacion de piernas colgado` y no a secas,
  // que se comía `e132` (tumbado, cuello apoyado). Los dos los cazó Laura midiendo.
  cuello: /encogimiento|press militar|press de hombro|arnold|push press|thruster|clean|sobre la cabeza|tras ?nuca|pike|dominada|chin ?-?up|colgarse|crunch|hollow|russian twist|elevacion de piernas colgado|rueda abdominal|ab wheel|peso muerto convencional|remo con barra|buenos dias con barra|hiperexten|caminata del granjero|farmer|paseo del camarero|camarero|cuerdas de batalla|azote|man maker|burpee|sprawl|\bsalto|saltarin|sprint|superman|nadador|volteo de llanta|tire flip/,
  // 🔒 TOBILLO — ANCHO en impacto y carga en pie, ESTRECHO en movilidad. `e177` y `wt1` NO se
  // excluyen: son el tratamiento. La fase aguda la cubre el NIVEL del reporte, que para todo — el
  // regex codifica «qué agrava esta zona», el nivel codifica «cuánto movimiento se permite».
  // ⚠️ Sin `cuerda`: se comía `e11 Extensión de Tríceps con Cuerda en Polea`.
  tobillo: /\bsalto|saltarin|burpee|sprawl|sprint|carrera|trote|tijera|rodillas altas|talones al gluteo|patinador|escalador|mountain climber|elevacion de talones|escalon|step ?-?up|escaladora|subida con rodilla|caminata del granjero|farmer|zancada caminando|perro boca abajo|paso lateral|talones atras|oruga|caminata del oso|caminata del cangrejo/,
  // ── ISQUIOS (dictamen de Laura, 11-sep-2026) ──────────────────────────────────────────────
  // 🔴 EL HUECO QUE LA MOTIVA, MEDIDO: «muslo por detrás» apuntaba SOLO a `lumbar`, que atrapa la
  // BISAGRA DE CADERA (peso muerto rumano, sentadilla) y **ningún trabajo de FLEXIÓN DE RODILLA**.
  // Con isquios lesionados la app dejaba puesto el curl femoral, que es contracción resistida
  // DIRECTA del músculo que duele — y se vio con el plan real del PO el día después de lesionarse
  // corriendo. Contra POLICE: eso es cargar tejido lesionado en fase aguda.
  // 🔒 VA EN SU PROPIA ZONA Y NO DENTRO DE `lumbar`: quien tiene hernia o lumbalgia pura no
  // necesita perder el curl femoral (otra articulación, y en máquina con apoyo la carga lumbar es
  // mínima). Meterlo ahí sería la regla ANCHA que ya costó el sit-to-stand y el wall-sit (v424).
  // 🔒 Y VA COMO NOMBRE, NO COMO LISTA DE IDS, a propósito (Laura): es nombrable, cubre las 4
  // variantes que existen hoy (e15, e39, e126, e332) más el nórdico (e333), y seguirá cazando las
  // que traiga el próximo lote sin que nadie se acuerde de actualizar una lista.
  // ⚠️ EL CONTROL, con su razón clínica — lo que NO debe caer: **Hip Thrust (e42/e43) y Puente de
  // Glúteo (e73/e106)**, porque la rodilla va flexionada todo el movimiento y el isquio nunca se
  // alarga bajo carga (son de los más seguros para reintroducir carga posterior) · **Extensión de
  // cuádriceps (e37)**, otro grupo · **el patrón de bisagra SIN peso (e148) y los estiramientos
  // (e179, e166, e176)**, porque un estiramiento suave y autolimitado es parte del tratamiento.
  // «La lista existe para sacar lo que carga directamente el músculo lesionado, no para vaciarle
  // a nadie la cadena posterior completa.»
  isquios: /curl femoral|curl nordico/,
  // ── CODO · MUÑECA · PECHO (dictamen de Laura, 27-ago-2026) ────────────────────────────────
  // 🔴 LAURA RECTIFICA SU PROPIA DECISIÓN, y el caso que la falsea es del PO. Aquí decía que codo
  // y muñeca «son de CARGA y AGARRE, no de patrón — un regex acertaría por azar». Él reportó dolor
  // de codo el 17-ago con `e11` y, entrenando diez días, produjo un patrón limpio: le molestan las
  // extensiones (polea, trasnuca, a una mano) y NO le molesta la patada en polea. Eso no es ruido
  // de carga: los tres cargan el codo en FLEXIÓN PROFUNDA CON EL TRÍCEPS ALARGADO (la trasnuca
  // suma el hombro flexionado → cabeza larga en su longitud máxima), y la patada lo carga
  // ACORTADO, con el pico de resistencia en la extensión terminal. La tensión sobre el tendón es
  // máxima con el músculo largo y cargado. Es un mecanismo, es nombrable, y por lo tanto filtrable.
  // Su frase seguía siendo cierta en una mitad —el agarre NO está en el nombre, §1.6— pero «el
  // filtro no es perfecto» nunca fue argumento para no tener filtro: es argumento para no prometer
  // más de lo que hace, y eso lo resuelve el TEXTO (`painResultText`), no la lista.
  // 🔒 CINCO ESTRECHAMIENTOS MEDIDOS, cada uno es el `sentadilla` que borraba el sit-to-stand:
  //  · `curl de muneca|rotaciones de muneca` y NUNCA `muneca` a secas → con `muneca` caen los 4
  //    calentamientos de muñeca (wm1/wm2/wm3/wh5), y el estiramiento del extensor ES el automanejo
  //    de primera línea de una epicondilalgia. Medido: con la versión estrecha, 0 calentamientos.
  //  · `banca agarre cerrado` y no `agarre cerrado` → se llevaba `e28 Jalón al Pecho Agarre
  //    Cerrado`, que es la posición MÁS amable para el codo de los cuatro jalones.
  //  · `escaladores` (plural) + `mountain climber` y no `escalador` → se llevaba `e135 Escaladora`,
  //    que es una máquina de piernas.
  //  · solo las planchas DE MANO (`plancha saltarina`, `plancha a flexion`, `toques de hombro`) y
  //    nunca `plancha` a secas → las de antebrazo (e17/e49/e164) son justo adonde se manda a
  //    alguien con problema de codo o de muñeca.
  //  · NO se excluye `kickback`: se llevaría `e96 Kickback con Banda`, que es de GLÚTEO. Queda
  //    escrito por si alguien decide algún día excluir la patada.
  // ⚠️ `colgarse` y `colgad` hacen falta LOS DOS: ninguno contiene al otro.
  // ⚠️ La ñ SÍ se normaliza (`_norm` hace NFD y quita diacríticos), así que va `muneca`: escribir
  //    `muñeca` en el regex no matchearía jamás.
  // 🔒 `GEN_EXCL_IDS.codo` va VACÍO y es una decisión medida, no un olvido: Laura barrió las 244
  //    descripciones y no encontró ninguno que el nombre no delatara. El falso negativo de esta
  //    zona no es un ejercicio, es una VARIABLE (cuánto peso y con qué agarre), y por eso el texto
  //    de codo/muñeca lleva su línea propia.
  codo: /extension de triceps|press frances|skull|trasnuca|tras ?nuca|fondos|diamante|flexion cerrada|banca agarre cerrado|curl de muneca|rotaciones de muneca|curl invertido|zottman|scott|predicador|colgarse|colgad|dominada|chin ?-?up|azote|cuerdas de batalla|clean|man maker|lanzamiento|burpee|sprawl|escaladores|mountain climber|toques? de hombro|plancha saltarina|plancha a flexion|caminata del oso|caminata del cangrejo|caminata del granjero|farmer|paseo del camarero|camarero|volteo de llanta|tire flip/,
  // 🔒 MUÑECA — un agravador domina a todos: CARGAR PESO SOBRE LA MANO CON LA MUÑECA EN EXTENSIÓN
  // MÁXIMA (cadena cerrada). De ahí la familia de lagartijas, planchas de mano, gateos, burpees y
  // la rueda abdominal. Luego el trabajo directo de muñeca, y luego el agarre sostenido bajo
  // tracción. Va `flexiones` en PLURAL (con `flexion` a secas caería cualquier «flexión de cadera»
  // futura). Se acepta que caiga toda la familia de lagartijas, incluidas `e77` en pared y `e78` en
  // rodillas: aquí, a diferencia del sit-to-stand, NO son insustituibles — un press en máquina o
  // unas aperturas en polea cargan el pecho con cero apoyo sobre la mano, y son mejor respuesta.
  muneca: /flexiones|flexion cerrada|lagartija|push ?-?up|pike|plancha saltarina|plancha a flexion|toques? de hombro|caminata del oso|caminata del cangrejo|burpee|sprawl|escaladores|mountain climber|oruga|man maker|clean|azote|cuerdas de batalla|lanzamiento|colgarse|colgad|dominada|chin ?-?up|curl de muneca|rotaciones de muneca|curl invertido|zottman|caminata del granjero|farmer|paseo del camarero|camarero|fondos|rueda abdominal|ab wheel|volteo de llanta|tire flip/,
  // 🔒 PECHO — Laura también rectifica aquí. Decía que excluir «borraría todo el patrón de empuje»
  // y que el dolor torácico que importa ya lo cubre la bandera roja. Las dos mitades eran flojas:
  // medido, esta lista deja 16 de 22 de pecho vivos y NO TOCA UN SOLO PRESS (borra el patrón de
  // ESTIRAMIENTO, no el de empuje); y la bandera roja se evalúa ANTES y es independiente — el
  // filtro no la reemplaza, se suma. El criterio que deja escrito para la próxima zona ambigua:
  // un filtro es admisible cuando el PEOR CASO que esconde la ambigüedad no sale perjudicado por
  // él. En «pecho» el peor caso es cardíaco y el filtro no ayuda, pero tampoco daña, y la capa que
  // sí responde a ese caso ya existe y va primero; sin filtro, al dolor costocondral —que es lo que
  // de verdad tiene un asesorado de gimnasio— se le sirven mañana cinco aperturas y un pec deck.
  // Mecanismo: lo que agrava es el FIN DE RANGO BAJO CARGA (aperturas y contractora llevan el
  // pectoral a su longitud máxima con la resistencia puesta; los fondos añaden compresión
  // esternoclavicular; lanzamientos y azotes suman impacto costal).
  // ⚠️ `contractora` y NUNCA `pec deck`: se llevaba `e119 Pec Deck INVERSO`, que es deltoides
  //    posterior y de los seguros. Y `aperturas` en plural + `apertura de pecho`, nunca `apertura`
  //    a secas: se llevaría `wc3 Apertura de cadera` y `we3 Apertura de cadena posterior`.
  // Los presses se quedan TODOS y son 🟡 (rango corto, sin tocar el pecho): eso va en texto.
  pecho: /aperturas|apertura de pecho|contractora|fondos|lanzamiento|azote|volteo de llanta|tire flip/,
  // ── v727 · CONDICIONES (Laura, `docs/poblaciones-2026-11-05/laura.md` Q2 y `laura-embarazo.md` E1) ──
  // La lista saca lo que AGRAVA a esa población, jamás lo que es su tratamiento. Lo que el nombre no
  // ve (carga máxima, aire retenido) lo cubren el mínimo de 8 repeticiones y el TEXTO.
  // 🔒 ABDOMEN Y PISO PÉLVICO (65 de 375): flexión y torsión de tronco, elevaciones de piernas,
  // planchas de peso completo, impacto, lo que empuja sobre el suelo pélvico (lastres, trineo,
  // acarreos) y los explosivos. SE QUEDAN (son el tratamiento): dead bug, Pallof, bird dog, plancha en
  // rodillas y plancha lateral, puente, prensa, sentadilla y rumano (la carga la cuida el candado de
  // repeticiones, no la lista: si el nombre los sacara, una mujer a 14 meses del parto perdería todo
  // su tren inferior). ⚠️ `plancha(?! en rodillas$)(?! lateral$)` depende de que el nombre termine
  // ahí: «Plancha Lateral con Elevación de Cadera» cae, y toda plancha NUEVA cae por defecto.
  core_central: /crunch|abdominales|sit-?up|russian twist|giro ruso|hollow|rueda abdominal|ab wheel|elevacion de (piernas|rodillas)|\bv-?ups?\b|dragon flag|lenador|plancha(?! en rodillas$)(?! lateral$)|toques de hombro|mountain climber|caminata del (oso|cangrejo)|oruga|cobra|\bsalto|saltarin|burpee|sprawl|sprint|carrera|rodillas altas|talones al gluteo|caminata del granjero|farmer|trineo|lastrad|lanzamiento|thruster|man maker|azote|clean|push press|cuerdas de batalla|pesa rusa|volteo de llanta|tire flip/,
  // 🔒 SALUD ÓSEA (31 de 375): flexión y torsión CARGADAS de la columna y lo de mayor riesgo de caída.
  // SE QUEDAN A PROPÓSITO, la evidencia es a favor: peso muerto, sentadilla con barra, hip thrust,
  // prensa, remo y press militar con barra (la carga axial con columna neutra es el estímulo óseo),
  // superman e hiperextensiones (corrigen la cifosis), salto a la cuerda y saltos de tijera (impacto
  // moderado). `buenos dias con barra` y no a secas: `e148` (sin peso) es la versión terapéutica.
  hueso: /crunch|abdominales|sit-?up|russian twist|giro ruso|lenador|hollow|rueda abdominal|ab wheel|elevacion de (piernas|rodillas)|\bv-?ups?\b|dragon flag|oruga|postura del nino|buenos dias con barra|salto al cajon|doble salto|sprint|burpee|sprawl|volteo de llanta|tire flip/,
  // 🔒 PRESIÓN ARTERIAL O CORAZÓN (44 de 375): isométricos máximos (todas las planchas, wall sit,
  // colgarse), apnea y explosivos (saltos de potencia, sprint, HIIT, thruster). SE QUEDAN: bici,
  // elíptica, caminata, prensa, sentadilla y rumano con peso moderado, remos, jalones, crunch, dead
  // bug, los isométricos autorresistidos de brazo (terapéuticos en hipertensión), salto a la cuerda.
  // Sacar el HIIT es criterio de Laura (la app no ve la cifra de tensión) y Andrés Hyp puede revisarlo.
  presion: /plancha|wall sit|sentadilla isometrica|hollow|colgarse|dragon flag|caminata del granjero|farmer|trineo|lastrad|volteo de llanta|tire flip|con salto|salto al cajon|salto del patinador|salto agrupado|doble salto|sprint|burpee|sprawl|hiit|man maker|thruster|cuerdas de batalla|clean|push press|azote|lanzamiento|pesa rusa/,
  // 🔒 EMBARAZO (60 de 375; con `core_central` la unión es 124): boca arriba (ACOG 804 lo desaconseja
  // prolongado tras el primer trimestre y la app no ve el síntoma que obliga a cambiar de posición),
  // boca abajo, el peso del cuerpo colgando sobre el vientre, la barra sobre un solo apoyo y lo que cae
  // hacia adelante (caídas), la sobrecarga y el esfuerzo máximo. SE QUEDAN: caminar, bici, elíptica,
  // sentadilla, prensa 45° y horizontal, rumano, remos sentado, jalones, hombro sentado, flexiones en
  // pared o rodillas, Pallof, bird dog, cuadrupedia y lo que va de lado (abducción tumbado, almeja).
  // ⚠️ `hiperextensi(on|ones)` y no `hiperextensiones?`: lo segundo no atrapa «hiperextensión» y así
  // se le coló `e357` a Laura en su primera pasada (lo cazó el generador, no el listado).
  embarazo: /press de banca|press declinado|aperturas declinadas|aperturas con mancuernas en banco|press de pecho en el suelo|press frances|press jm|press tate|pullover con (mancuerna en banco|barra z)|curl femoral tumbado|hip thrust|puente|frog pump|prensa vertical|superman|nadador|elevaciones y-t-w|hiperextensi(on|ones) (en banco|de cadera)|curl de biceps arana|remo invertido|remo renegado|curl nordico|sissy|zercher|bicicleta de asalto|hiit|intervalos|lagartijas|push-?up|flexiones (diamante|arqueras|con )|dead bug/,
};
// Ejercicios que el NOMBRE genuinamente no delata. En todo el dictamen es UN solo caso, y por eso
// esto no es una lista paralela sino la excepción documentada: `e93 «Sentadilla con Banda de
// Resistencia»` es trabajo directo de abductor disfrazado de sentadilla (su descripción dice que
// «la banda fuerza la activación del glúteo medio»). 🔒 NO va en `aductor`: la banda RESISTE
// abducción, así que el aductor no se estira — Laura lo tenía en las dos y lo corrigió al medir.
// 🔒 `e127 Sentadilla Frontal con Barra` va en MUÑECA y no en codo: el rack frontal fuerza
// extensión extrema de muñeca bajo el peso de la barra, pero el peso descansa sobre los
// deltoides, así que el codo no sufre. Su propia ficha dice «exige movilidad de muñeca/hombro»
// y el nombre solo dice «sentadilla» — es exactamente el caso para el que existe esta lista.
// 🔒 CODO — tres del lote 1 que el nombre NO delata. No es criterio nuevo: es el MECANISMO que
// Laura dejó escrito el 27-ago aplicado a ejercicios que entonces no existían.
//  · `e275 Press JM` y `e276 Press Tate`: su regla de `press frances|skull` es «tríceps aislado
//    con el pico de carga en FLEXIÓN PROFUNDA DE CODO», y los dos son exactamente eso —el JM es
//    un híbrido de press cerrado y press francés—; sus nombres no llevan ninguno de sus términos.
//  · `e264 Curl Araña`: su regla de `scott|predicador` es «abajo el brazo queda en extensión
//    completa con la carga sobre un apoyo fijo → tracción sobre el tendón distal del bíceps», y
//    el curl araña tiene esa misma posición de abajo, boca abajo en un banco inclinado.
// ⏭️ PENDIENTE DE SU CONFIRMACIÓN. Se cae del lado de EXCLUIR a propósito: si se equivoca, a
// alguien con el codo malo le sobra un ejercicio; al revés, le duele.
// 🔒 LO QUE EL NOMBRE NO DELATA, POR ID. Cada lote de repoblación se barre contra las 10 zonas y
// lo que debería caer y no cae entra aquí, con su mecanismo escrito. No es criterio nuevo: es el
// de Laura aplicado a ejercicios que cuando ella dictaminó no existían. ⏭️ Pendiente de su
// confirmación; se cae del lado de EXCLUIR a propósito.
//
// HOMBRO
//  · `e313`/`e314` REMO AL MENTÓN (barra y polea): elevar el codo por encima del hombro con el
//    brazo en rotación interna es el gesto de pinzamiento subacromial por excelencia, y su nombre
//    no lleva ninguno de los términos de la lista. Es EL ejercicio que un fisio retira primero.
//  · `e325` PRESS CUBANO: termina en press por encima de la cabeza; su nombre no dice «sobre la
//    cabeza» ni «press militar», que son los términos que cazan a los demás.
//  · `e290`/`e291`/`e242` PRESS EN MULTIPOWER (inclinado, declinado y banca): la lista dice
//    `press inclinado con barra` y `press de banca con barra`, y en el multipower el implemento ES
//    una barra —guiada, pero barra—. `e242` llevaba así desde v497: es un hueco PREEXISTENTE que
//    este lote destapó, no uno que introdujera.
// LUMBAR
//  · `e305` REMO INCLINADO CON MANCUERNAS A DOS MANOS y `e306` REMO EN PUNTA: remo inclinado SIN
//    apoyo, o sea la lumbar sosteniendo el torso en flexión de cadera todo el tiempo — exactamente
//    lo que hace caer a `e5 Remo con Barra`. El de una mano (`e52`) NO entra: va apoyado en el banco.
//  · `e247` REMO PENDLAY y `e244` REMO EN MULTIPOWER: PREEXISTENTES desde v497. El Pendlay exige
//    MÁS lumbar que el remo normal (arranca del piso en cada repetición) y llevaba sin caer.
// MUÑECA y CODO
//  · `e307` REMO RENEGADO: se hace en plancha alta apoyado sobre las mancuernas, así que es peso
//    corporal sobre muñeca en extensión y codo bloqueado, más el remo. El nombre no dice «plancha».
const GEN_EXCL_IDS = {
  abductor: ['e93'],
  muneca: ['e127', 'e307'],
  codo: ['e264', 'e275', 'e276', 'e307'],
  // v741 · `e274` EXTENSIÓN DE TRÍCEPS A UNA MANO: su ficha dice «extensión sobre la cabeza» y la regla de hombro ya
  //    caza `sobre la cabeza`; el nombre no lo dice (Fable, 10-nov: salía 40 veces en casa con hombro).
  hombro: ['e313', 'e314', 'e325', 'e290', 'e291', 'e242', 'e274'],
  // LUMBAR (lote 3)
  //  · `e335` SENTADILLA ZERCHER: la barra va en el pliegue de los codos, o sea carga FRONTAL —la
  //    lista ya caza `sentadilla frontal` por eso mismo— y exige aún más de la lumbar para no irse
  //    adelante. Su nombre no contiene ninguno de los cinco patrones de sentadilla de la lista.
  //  · `e333` CURL NÓRDICO: «muslo por detrás» mapea a `lumbar` (isquios y lumbar son una cadena,
  //    decisión de Laura), y el nórdico es el excéntrico de isquios más duro que existe. El curl
  //    femoral en máquina (`e15`) NO entra y está bien: es otra magnitud de carga.
  // LUMBAR (lote 4) — flexión y ROTACIÓN de columna bajo carga, que es lo que la lista ya caza
  // con `crunch`, `russian twist` y `hollow`; estos cuatro hacen lo mismo y su nombre no lo dice:
  //  · `e360`/`e361` LEÑADOR en polea: rotación de tronco CONTRA carga, en diagonal. Es el gesto
  //    por el que `russian twist` está en la lista, con más brazo de palanca.
  //  · `e367` DRAGON FLAG: el cuerpo entero en palanca desde los hombros — el momento sobre la
  //    columna más alto de todo el catálogo de abdomen.
  //  · `e364` ELEVACIÓN DE RODILLAS COLGADO: hermano de `e48 Elevación de Piernas Colgado`, que
  //    SÍ cae por `elevacion de piernas`. Con las rodillas dobladas pesa menos, pero es el mismo
  //    patrón de enrollar la pelvis colgado.
  // LUMBAR y RODILLA (v741, Fable 10-nov) — el IMPACTO de carrera que el texto promete quitar y el nombre no delata:
  //  · `e182` RODILLAS ALTAS y `e183` TALONES AL GLÚTEO: correr en el sitio, el mismo impacto por el que `sprint` y
  //    `carrera` están en la lista. En rodilla `e182` ya caía por `rodillas altas`; `e183` no.
  // ⏭️ PENDIENTE DE CONFIRMACIÓN DE LAURA: se cae del lado de EXCLUIR, como los de codo del lote 1.
  lumbar: ['e305', 'e306', 'e247', 'e244', 'e335', 'e333', 'e360', 'e361', 'e367', 'e364', 'e182', 'e183'],
  rodilla: ['e183'],
  // ADUCTOR (lote 3)
  //  · `e336` SENTADILLA COSACO: base MUY abierta y descenso sobre una pierna con la otra
  //    extendida — la posición de máximo estiramiento del aductor. El mecanismo que Laura nombró
  //    para esta zona es «el cambio de dirección y la base abierta», y esto es las dos cosas.
  aductor: ['e336'],
  // EMBARAZO (Laura E1, v727) — lo que el nombre no delata: `e72` Dead Bug (también por nombre; id por
  // si lo renombran) · `e110` Press Inclinado con Barra (banco a 30°, casi plano) · `e246` Zancada con
  // Barra al Hombro y `e334` Búlgara con Barra (barra sobre UN apoyo: caída) · `e309` Peso Muerto
  // Parcial en Rack (sobrecarga por definición) · `e322` Pájaro en Banco Inclinado (boca abajo) ·
  // `e332` Curl Femoral a una Pierna (la máquina es la tumbada).
  embarazo: ['e72', 'e110', 'e246', 'e309', 'e322', 'e332', 'e334'],
};
// 🔴 v741 · POR TIPO, NO SOLO POR NOMBRE (Fable, 10-nov). La regla de Laura para presión arterial dice «explosivos y
// HIIT» y la del embarazo «el esfuerzo máximo (HIIT…)», pero el filtro buscaba la PALABRA «hiit» en el nombre: a una
// persona con hipertensión le llegaban `e182` Rodillas Altas (80 de 1.440 planes), `e183` Talones al Glúteo y `e294`
// Flexiones con Palmada, los tres del tipo HIIT del catálogo, y el rápido «HIIT sin equipo» se le ofrecía con 3 de 5.
// El tipo es el dato que dice lo que el nombre no: se excluye todo ejercicio de tipo HIIT para esas dos condiciones.
const GEN_EXCL_TYPES = { presion: ['HIIT'], embarazo: ['HIIT'] };
// 🔴 v676 · LO QUE LA REGLA ANCHA SE LLEVABA Y LAURA DICTÓ QUE NO SE BORRA. `rodilla` conserva
// `sentadilla` a secas A PROPÓSITO (el riesgo vive en rango y alineación, y el sistema no controla
// ninguno), pero el MISMO párrafo del dictamen (`dictamen-laura-dolor-2026-08-08.md` §3.2) dice:
// «`e128` Wall Sit y `e158` Sit-to-Stand hasta el punto que no duela — son terapéuticos y NO se
// borran». Medido en R13: la regla se los llevaba a los dos, y nadie lo había cruzado. Es la misma
// clase que v424 cerró en lumbar, resuelta por ID y no estrechando la regex: aquí lo ancho es la
// decisión, y lo que sobra son dos ejercicios con nombre propio.
// 🔒 `e70` Goblet NO entra: Laura lo dejó 🟡 «en rango corto solo si va sin dolor», que es una
// condición que el sistema no puede verificar — no es un «no se borra».
const GEN_KEEP_IDS = {
  rodilla: ['e128', 'e158'],
};

// ── TRABAJO CORRECTIVO (pedido del PO, 2026-08-08) ───────────────────────────────────────────
// 🔴 HASTA AQUÍ TODO EL MOTOR SABÍA EXCLUIR Y NO SABÍA PRESCRIBIR. Lo destapó el propio PO: «me
// duelen los codos al hacer extensión de tríceps y necesito fortalecer el manguito rotador, ¿eso
// está cubierto?». Lo primero sí (se le quita); lo segundo NO existía — la app puede sacarte lo
// que te hace daño pero no tenía forma de ponerte lo que te hace falta. Quien tiene una molestia
// necesita las dos cosas.
// Los ejercicios salen de los bloques que armó Coach Pro dentro de los límites de Laura.
//
// 🔒 REGLA QUE NO SE PUEDE ROMPER: un correctivo NUNCA puede ser algo que el filtro de SU PROPIA
// zona excluya — sería prescribir lo que se acaba de prohibir. Se verificó midiendo, y la trampa
// era real: `e163 Abducción Tumbado` y `e89 Clamshell` los excluye la regla de abductor (aunque
// Coach Pro los proponga a partir de las 72 h). Hay un test que lo afirma zona por zona.
// Se dan CANDIDATOS y no un id fijo para poder respetar el entorno: `e73 Puente de Glúteo` solo
// declara `gym`, así que en casa hace falta la alternativa.
// 🔒 CADA CANDIDATO LLEVA SU PROPIO `why` — no lo hereda de la zona. Auditoría de Laura (F2): con
// el `why` en la zona, el fallback conservaba el HUECO y perdía la PROMESA — en 3 de 4 entornos
// entregaba `e134 Bird Dog` (que es CORE) diciendo «para el glúteo medio, que controla la
// rodilla». Es la clase «rótulo que niega lo que rotula» que ya costó v437. Un candidato que no
// sostiene su propia frase NO es candidato: se devuelve null y el puesto queda vacío.
// ✅ ADUCTOR y ABDUCTOR REACTIVADOS (Laura, 2026-08-09) — y por eso existe `fase`.
// Estuvieron RETIRADOS desde v461 con una razón que sigue siendo cierta: el correctivo real del
// abductor ES la abducción, y eso es justo lo que el filtro quita en fase aguda, con razón. «La
// misma cosa es el veneno a las 24 h y la medicina a las 72, y el motor no tiene noción de fase».
// Ahora el triaje existe, así que el motor SÍ puede saber en qué fase está y las dos zonas vuelven
// en DOS ESCALONES:
//  · 🔴 AGUDO (<72 h, o nivel 3, o bandera roja, o sin reporte que lo diga) → `e73`/`e106` Puente
//    de Glúteo: extensión de cadera en línea recta, cero apertura. No lo excluye ninguna regla.
//  · 🟢 SUBAGUDO (≥72 h, nivel ≤2 y sin bandera) → `e163`/`e89`, que SÍ son abducción — y por eso
//    son el único sitio de todo el motor donde un correctivo puede saltarse el filtro de su
//    propia zona (`saltaSuZona`). Los TRES candados de Laura, y ninguno es opcional:
//      1. Salta SOLO su zona. Las demás siguen filtrando: quien reporta «cadera o ingle» mapea a
//         aductor **y** abductor a la vez, así que la otra zona lo bloquea y no progresa nunca —
//         que es exactamente lo que ella quiere («sin exploración no se separa una ingle de un
//         trocánter»).
//      2. CARGA CERO. `e89` se llama «Clamshell con Banda» y aquí va SIN banda; el texto lo dice
//         con esas palabras, porque el nombre del ejercicio afirma lo contrario.
//      3. Un reporte nuevo lo devuelve al escalón agudo — sale gratis: un reporte nuevo tiene
//         menos de 72 h.
// 🔒 `codo` NO TIENE CORRECTIVO, Y ES DELIBERADO — no rellenar el hueco (Laura, 27-ago §1.9).
// El correctivo de un codo depende de QUÉ tendón es (extensor, flexor, tríceps, bíceps distal) y
// eso no se decide desde una app: son tres pruebas de exploración con las manos encima.
// Prescribir «lo que le hace falta» sin saber cuál es le daría trabajo excéntrico de antebrazo a
// quien tiene una inserción tricipital irritada, que es agravarlo. `null` es la respuesta correcta
// y `correctiveFor` ya la contempla. Lo mismo `muneca` y `pecho`.
const GEN_CORRECTIVE = {
// 🔒 EL SITIO LO DICTA LA FUNCIÓN, y lo decide Laura — no se deriva del `type` del catálogo (mi
// primera versión lo hacía y mandaba solo la movilidad al calentamiento):
//  · ACTIVACIÓN → CALENTAMIENTO. «Activar el glúteo medio DESPUÉS de la sentadilla no protege la
//    sentadilla que ya hizo.» Innegociable en rodilla y tobillo.
//  · FORTALECIMIENTO → AL FINAL. Al principio fatigarían el estabilizador justo antes de exigirlo,
//    que con el manguito es de manual y es peor que no hacer nada.
  hombro: [
    { id: 'e138', sets: 2, reps: 15, porLado: true, when: 'final', why: 'para el manguito rotador', extra: 'Con la banda más floja de lo que creas que necesitas: el manguito se arruina con exceso de carga, no con falta.' },
    { id: 'e109', sets: 2, reps: 15, porLado: false, when: 'final', why: 'para el hombro de atrás y el trapecio bajo' },
  ],
  // ⚠️ Texto corregido por Laura: el face pull FORTALECE trapecio medio/bajo y rotadores; no
  // «descarga» nada. Decir lo contrario es explicar al revés lo que la persona está haciendo.
  cuello: [
    { id: 'e100', sets: 2, reps: 15, porLado: false, when: 'final', why: 'para la espalda alta, que es la que sostiene el cuello' },
    { id: 'e109', sets: 2, reps: 15, porLado: false, when: 'final', why: 'para la espalda alta, que es la que sostiene el cuello' },
  ],
  lumbar: [
    { id: 'e133', sets: 2, reps: 10, porLado: true, when: 'calentamiento', why: 'para el control del core', extra: 'Aguanta 3 segundos en cada repetición: sin ese aguante es un movimiento de brazos y no entrena nada.' },
  ],
  rodilla: [
    { id: 'e89', sets: 2, reps: 15, porLado: true, when: 'calentamiento', why: 'para el glúteo medio, que es el que controla la rodilla' },
  ],
  tobillo: [
    // 🔒 EN TIEMPO, NO EN REPETICIONES (Laura, 2026-08-09): la movilidad se dosifica sosteniendo el
    // rango, y 10 repeticiones rápidas no son lo mismo que 30 segundos ahí metido. El catálogo lo
    // declara `track:'reps'` y NO se toca — es un ejercicio con vida propia fuera del correctivo;
    // aquí se sobrescribe en la COPIA, que es lo único que se prescribe.
    { id: 'e177', sets: 2, reps: 30, track: 'tiempo', porLado: true, when: 'calentamiento', why: 'para recuperar el movimiento del tobillo' },
  ],
  // ── Las dos zonas con FASE. Ver el bloque de arriba: el escalón subagudo es el único sitio del
  // motor donde un correctivo se salta el filtro de su propia zona.
  aductor: [
    { id: 'e163', fase: 'subagudo', saltaSuZona: true, cargaCero: true, sets: 1, reps: 12, porLado: true, when: 'calentamiento',
      why: 'para el glúteo medio, que sostiene la pelvis cuando apoyas una pierna',
      extra: 'Sin banda y sin peso: solo el peso de la pierna, y hasta donde NO duela.' },
    { id: 'e89', fase: 'subagudo', saltaSuZona: true, cargaCero: true, sets: 2, reps: 15, porLado: true, when: 'calentamiento',
      why: 'para el glúteo medio, que sostiene la pelvis cuando apoyas una pierna',
      extra: 'Sin banda, aunque el nombre la mencione: por ahora va solo con el peso de la pierna.' },
    { id: 'e73', fase: 'agudo', sets: 2, reps: 12, porLado: false, when: 'calentamiento',
      why: 'para el glúteo, que trabaja sin que tengas que abrir las piernas',
      extra: 'Con la pelvis firme y sin llevar la pierna hacia afuera. Sube lento y baja lento.' },
    // ⚠️ `e106` no está en la tabla de Coach Pro: es el RESPALDO de entorno de `e73` (que solo
    // declara gym). Dosis 2×10 por lado —más corta que el bilateral— porque es unilateral. Si
    // Laura la quiere distinta, es una línea.
    { id: 'e106', fase: 'agudo', sets: 2, reps: 10, porLado: true, when: 'calentamiento',
      why: 'para el glúteo, que trabaja sin que tengas que abrir las piernas',
      extra: 'Con la pelvis firme y sin llevar la pierna hacia afuera. Sube lento y baja lento.' },
  ],
  abductor: [
    { id: 'e163', fase: 'subagudo', saltaSuZona: true, cargaCero: true, sets: 1, reps: 12, porLado: true, when: 'calentamiento',
      why: 'para el glúteo medio, que es el que te duele y el que hay que volver a poner a trabajar',
      extra: 'Sin banda y sin peso: solo el peso de la pierna, y hasta donde NO duela.' },
    { id: 'e89', fase: 'subagudo', saltaSuZona: true, cargaCero: true, sets: 2, reps: 15, porLado: true, when: 'calentamiento',
      why: 'para el glúteo medio, que es el que te duele y el que hay que volver a poner a trabajar',
      extra: 'Sin banda, aunque el nombre la mencione: por ahora va solo con el peso de la pierna.' },
    { id: 'e73', fase: 'agudo', sets: 2, reps: 12, porLado: false, when: 'calentamiento',
      why: 'para el glúteo mayor, que empuja en línea recta y no te pide abrir la pierna',
      extra: 'Con la pelvis firme y sin llevar la pierna hacia afuera. Sube lento y baja lento.' },
    { id: 'e106', fase: 'agudo', sets: 2, reps: 10, porLado: true, when: 'calentamiento',
      why: 'para el glúteo mayor, que empuja en línea recta y no te pide abrir la pierna',
      extra: 'Con la pelvis firme y sin llevar la pierna hacia afuera. Sube lento y baja lento.' },
  ],
};
// PURA. Devuelve UN ejercicio correctivo o null. Null es una respuesta válida y CORRECTA.
// `limKeys` = TODAS las zonas de la persona · `painKeys` = las que vienen de un reporte suyo
// (para el texto) · `orden` = las zonas por prioridad (el dolor de hoy antes que la nota vieja).
function correctiveFor(limKeys, lib, place, opts) {
  const todas = limKeys || [];
  const o = opts || {};
  // 🔴 F5: el dolor VIGENTE va antes que la nota del coach. `limitationsFor` compone
  // [...notas, ...dolor], así que sin esto una nota de hace ocho meses le gana a un reporte de
  // esta semana y la persona recibe el correctivo de la zona equivocada.
  const pain = o.painKeys || [];
  const zonas = [...new Set([...pain, ...todas])].filter(z => GEN_CORRECTIVE[z]);
  if (!zonas.length) return null;
  const env = place || 'gym';
  const fases = o.fases || {};
  for (const z of zonas) {
    // 🔒 EL DEFAULT ES EL ESCALÓN AGUDO. Sin fase declarada (una zona que viene de la NOTA del
    // coach no tiene reporte del que sacarla) se prescribe lo que es seguro para cualquiera.
    // Los candidatos sin `fase` son de las zonas de siempre y valen en las dos.
    const fase = fases[z] === 'subagudo' ? 'subagudo' : 'agudo';
    const cands = GEN_CORRECTIVE[z].filter(c => !c.fase || c.fase === fase || c.fase === 'agudo');
    // En subagudo se prefiere la progresión, pero si no cabe (entorno, nivel, otra zona que la
    // bloquea) se CAE al escalón agudo en vez de dejar el puesto vacío.
    if (fase === 'subagudo') cands.sort((a, b) => (a.fase === 'subagudo' ? 0 : 1) - (b.fase === 'subagudo' ? 0 : 1));
    for (const cand of cands) {
      const ex = (lib || []).find(e => e && e.id === cand.id);
      if (!ex) continue;
      if (!((ex.env || ['gym']).indexOf(env) >= 0)) continue;
      // 🔴 F1 (P0 de la auditoría): el candado pregunta por TODAS las zonas declaradas, no por la
      // del propio correctivo. Con `[z]` a secas, alguien con rodilla en notas + abductor
      // reportado recibía `e89 Clamshell` todos los días — el ejercicio que la regla de abductor
      // le acababa de borrar de todo el plan. La puerta cerrada con la ventana abierta, otra vez,
      // esta vez DENTRO de la misma función.
      // 🔒 CANDADO 1 DE LAURA: `saltaSuZona` exime de la regla de SU PROPIA zona y de ninguna más,
      // y solo en el escalón subagudo. Es la única excepción de todo el motor a «un correctivo
      // nunca es algo que su zona excluya», y existe porque en abductor el correctivo real ES la
      // abducción. Se comprueban DOS cosas antes de eximir (`cand.fase === fase`), o el día que
      // alguien reordene la lista el escalón agudo hereda la excepción.
      const _exime = !!cand.saltaSuZona && cand.fase === 'subagudo' && fase === 'subagudo';
      if (exerciseContraindicated(ex, _exime ? todas.filter(k => k !== z) : todas)) continue;
      // 🔒 F4: el correctivo pasa por el mismo gate de nivel que el resto del plan, o el día que
      // alguien reordene la lista se cuela un avanzado a un principiante.
      if (o.levelCap != null && exLevelRank(ex) > o.levelCap) continue;
      return {
        ex, zona: z, sets: cand.sets, reps: cand.reps, porLado: !!cand.porLado,
        why: cand.why, extra: cand.extra || '',
        cuando: cand.when || 'final',
        fase, track: cand.track || null, cargaCero: !!cand.cargaCero,
        // 🔴 F3: la zona puede venir de la NOTA del coach y entonces nadie reportó nada. Decirle
        // «por el dolor que reportaste» a quien no reportó es afirmar algo falso — y es justo el
        // caso del PO, que preguntó por el manguito sin haber reportado ningún dolor.
        // La fuente se decide POR ZONA, no globalmente: `dolor` si el reporte sigue vigente,
        // `sigue` si lo hubo y ya caducó (mantenimiento), y `nota` si nunca hubo reporte y la
        // zona viene de la ficha. Decidirlo global hacía que a quien solo tenía nota del coach se
        // le dijera «aunque ya no te duela» — a alguien que nunca dijo que le doliera.
        fuente: pain.indexOf(z) >= 0 ? 'dolor' : ((o.corrKeys || []).indexOf(z) >= 0 ? 'sigue' : 'nota'),
      };
    }
  }
  return null;
}

// Calentamientos contraindicados por zona (ids de WARMUP_LIBRARY, en app-6-extra).
// Hasta hoy el filtro limpiaba el entreno y dejaba el calentamiento intacto: a quien declaraba
// hernia L4-L5 se le seguía pidiendo «dobla el cuerpo hacia adelante y RELAJA la espalda
// completamente» (we3) antes de entrenar. Se filtra por DOS vías porque ninguna basta sola:
//  · por NOMBRE con el mismo GEN_ZONE_EXCL del entreno (atrapa lo de hoy y lo que se agregue);
//  · por ID para los que el nombre NO delata — «Apertura de cadena posterior» no dice «flexión»
//    y es la postura de mayor presión intradiscal medida en humanos.
// `wac3` añadido el 2026-08-02 por segundo veredicto de Laura: «Rotación de cadera tumbado» se
// ejecuta con las RODILLAS AL PECHO (flexión lumbar de rango final) y desde ahí rota — flexión +
// rotación es el mecanismo de cizalla del anillo en L4-L5. Estar tumbado quita la carga, no el
// rango. HOY no cambia ni un plan (es el 3.º de 3 en `activacion_core` y el motor toma 2): entra
// precisamente por eso, porque es una trampa que se armaría sola el día que alguien reordene el
// array. `wc2` «Estocada con rotación» NO entra: la estocada bloquea la pelvis, así que la
// rotación es TORÁCICA y sin carga — es tratamiento, no riesgo (mismo criterio que salvó las
// sentadillas terapéuticas).
// Zonas nuevas (adenda de Laura, 2026-08-08) y por qué cada id hace falta —el nombre no delata—:
// `wc2` «Estocada con rotación» no dice apertura de cadera · `wai2` «Desplante alterno» no dice
// zancada · `we4» «Plancha de hombros» y `wa1` «Flexión de pecho» no dicen que el cuello queda
// colgando · `wac1` «Plancha isométrica corta» no dice que el cuello sostiene la cabeza ·
// `wt2` «Movilidad tobillo en pared» no dice que es dorsiflexión BAJO CARGA.
// 🔒 `wt1` «Círculos de tobillo» se queda DENTRO a propósito: sin carga y sentado, es el
// tratamiento y no el riesgo. Mismo criterio que salvó al wall-sit y al sit-to-stand.
// 🔴 `wc3` añadido el 2026-09-20 por dictamen de Laura (auditoría del calentamiento, E2):
// «`wc3` "Apertura de cadera (90/90)": la rodilla delantera queda en flexión profunda sosteniendo
// el peso del tronco inclinado sobre ella, con la tibia rotada bajo el fémur — el mismo patrón que
// agrava un menisco o un cartílago desgastado, y sin ningún componente terapéutico que lo
// justifique (a diferencia de `wr3`, que es un estiramiento suave sin flexión forzada).»
// CÓMO LLEGÓ AHÍ, que es la lección: `wc3` **no se la sirve nadie a propósito**. Se PROMUEVE. El
// pool de cadera es [wc1,wc2,wc3,wc4,wc5] y el motor toma 2; con `rodilla` declarada, `wc2` sale
// por el regex del ENTRENO (contiene «estocada») y `wc3` hereda su puesto. Nadie la revisó porque
// nadie sabía que el pool se reordena solo. Medido el 20-sep contra las rutinas REALES: se la
// estaban comiendo dos personas con la rodilla dañada (una operada). Con `wc3` fuera el par queda
// `wc1`+`wc4` (puente de glúteo), que Laura sí aprobó el 8-ago y que además ACTIVA lo que van a
// usar ese día — el arreglo las deja mejor, no solo distinto.
// 🔒 LA CLASE: ensanchar una regla del ENTRENO reordena en silencio el CALENTAMIENTO de quien
// tenga esa zona. Laura barrió el 20-sep las 8 zonas × 9 pools buscando toda promoción sin
// dictamen: `wa4` (por cuello y por muñeca), `wac3` (por cuello) y `wai3`/`wai4` (por rodilla)
// quedaron ✅; `wai1` (por aductor/abductor) sigue 🟡 con su matiz del 8-ago; lumbar, hombro y
// tobillo no promueven nada nuevo. Si mañana se toca `GEN_ZONE_EXCL`, esto se vuelve a barrer.
// 🔴 TERCERA RONDA DE LAURA (20-sep, v644). Al dejar que el calentamiento siga al PLAN, CUALQUIER
// pieza puede llegarle a CUALQUIER persona — antes las del 3.º en adelante solo aparecían si el
// filtro quitaba a otra, y su barrido cubría exactamente esas promociones. Con eso su matriz dejó
// de ser suficiente y dictó las seis casillas que faltaban (las de abajo van marcadas «v644»).
// `wa4` «Balanceo de brazos cruzados» quedó 🟡 en hombro (posición provocadora solo en impingement
// agudo): NO entra, porque un 🟡 no cambia la conducta y una regla ancha también hace daño (v424).
// 🔴 v721 · CUARTA RONDA DE LAURA (`docs/calentamiento-2026-10-23/laura.md` §1), con las recetas por
// sesión. Cambiar el mecanismo caducó su barrido de v644, y midiendo encontró que los nombres de las
// piezas NUEVAS esquivan casi todas las reglas («almeja» no dice `clamshell`, «caminata lateral» no
// dice `paso lateral`, «colgado» no dice `colgarse`). Por eso desde aquí TODO va por id, también lo
// que hoy caía solo por el nombre (`wc2` en rodilla, `wh3` en pecho, `wa1` en muñeca): basta renombrar
// una pieza para que el filtro deje de protegerla sin que nada lo note. Las casillas nuevas (✱):
//  · ✱ `wc3`, `wr3` en LUMBAR: ahora son FIJAS en los días de glúteo, y la clave junta hernia, disco y
//    ciática — el isquio de pie con el tronco al frente es la postura de tensión neural, y el 90/90
//    sentado mete flexión lumbar sostenida con rotación de cadera. Las dos tienen alterna segura.
//  · ✱ `wc2`, `wag2` en TOBILLO: dorsiflexión del pie de delante bajo el peso del cuerpo, y paso lateral
//    con apoyo unilateral y banda (la regla del entreno ya quita `paso lateral` por eso).
//  · ✱ `wag1`, `wag2` en ADUCTOR y ABDUCTOR: la almeja es el clamshell; la caminata lateral sostiene la
//    pelvis sobre una pierna.
//  · ✱ `wa5`, `wa6`, `wah2` en HOMBRO y ✱ `wa5`, `wa6` en CUELLO: la Y es brazo arriba en el arco de
//    60-120°, el deslizamiento cruza el mismo arco con fricción, el colgado pone todo el peso en la
//    cápsula y el manguito, y la Y-T boca abajo es el nadador de la regla de cuello.
//  · ✱ `wa6`, `wac4`, `wag3` en MUÑECA y ✱ `wa6` en CODO: agarre colgado, y cuadrupedia con la muñeca
//    en extensión máxima (el texto de `wac4` ofrece puños, pero el filtro no puede leer eso).
// 🔒 `we3` y `wa2` salieron de la biblioteca (decisión del PO, 24-oct) y con ellas de estas listas: un id
//    que no existe es una protección que no protege (candado 3 de Laura).
// 🔒 `wg1` y `wg2` no entran en NINGUNA lista (su candado 5): el bloque general existe siempre.
// 🔴 v761 · `wb1` hereda las casillas de `wr3` (balanceo de pierna y movilidad de isquios, de pie) y `wb2` las de `wc5` (la patada
//    lateral que reemplaza). `wg4` SALTOS DE TIJERA es IMPACTO: cae en rodilla, lumbar, tobillo, aductor, abductor, cuello
//    y abdomen/piso pélvico (como los saltos del entreno), y en embarazo y presión (la regla de los HIIT). 🔒 Y SIEMPRE
//    por id: su nombre ya lo cazaba el regex en siete zonas, pero embarazo y presión solo caen por aquí, y un nombre
//    se corrige un día. Su respaldo es `wg2` (la marcha), que ninguna zona excluye. Falta el dictamen de Laura sobre
//    `hueso`: hasta que lo dicte, la tijera NO cae ahí (el entreno tampoco quita los saltos por esa condición).
const WARMUP_ZONE_EXCL_IDS = {
  lumbar: ['we5', 'wai3', 'wac3', 'wc3', 'wr3', 'wb1', 'wg4'],
  rodilla: ['wr2', 'wai1', 'wai2', 'wc3', 'wc2', 'wg4'],
  // v644 · `we4` plancha de hombros y `wa1` lagartija: CIERRE EN CADENA, el peso del cuerpo sobre el
  // hombro y el manguito cargado en la posición baja — el mismo mecanismo por el que `we4` ya salía
  // de cuello y de muñeca, que nadie había mirado para el hombro.
  hombro: ['wh3', 'we4', 'wa1', 'wa5', 'wa6', 'wah2'],
  aductor: ['wc2', 'wc3', 'wc5', 'wai2', 'wag1', 'wag2', 'wb2', 'wg4'],
  abductor: ['wc2', 'wc3', 'wc5', 'wai2', 'wag1', 'wag2', 'wb2', 'wg4'],
  // v644 · `we5` rollitos: rodar el peso del tronco mete carga axial VARIABLE sobre las cervicales.
  cuello: ['we4', 'wa1', 'wac1', 'we5', 'wa5', 'wa6', 'wg4'],
  // v644 · `wr2` sentadilla de movilidad lenta: dorsiflexión BAJO CARGA, el mismo patrón por el que
  // su hermana `wai1` ya estaba fuera de esta zona.
  tobillo: ['wai1', 'wai2', 'wai4', 'wt2', 'wr2', 'wc2', 'wag2', 'wg4'],
  // 🔒 `we4 «Plancha de hombros»` habla del hombro en el nombre y es peso corporal completo sobre las
  // muñecas en extensión máxima. El arquetipo del gesto que hay que quitar, escondido bajo un nombre
  // de escápula, y EN EL CALENTAMIENTO.
  // v644 · `we1` Cat-Cow: cuadrupedia con la muñeca en extensión máxima, el mismo mecanismo que ya
  // excluye la plancha y la lagartija.
  muneca: ['we4', 'we1', 'wa1', 'wa6', 'wac4', 'wag3'],
  codo: ['wa6'],
  pecho: ['wh3'],
  // ── v727 · CONDICIONES (Laura, 5-nov Q3 y E2). Barridas las 12 recetas × 2 sitios × con/sin impacto:
  // 0 violaciones contra su oráculo escrito a mano, y la ÚNICA pieza que asciende es `wah1` (jalón
  // facial liviano, ✅ en las cuatro). 🔒 `wf1` no puede entrar a la biblioteca sin estar ya en estas
  // listas, en el MISMO commit (un id huérfano es una protección que no protege).
  // `core_central`: la plancha corta, la plancha de hombros y los rollitos. 🔒 `wac2` (dead bug) NO
  // está, a propósito (rectificación de Laura del 5-nov): su texto pide exhalar y parar ante un bulto,
  // y en el entreno `e72` se queda; quitarlo aquí sería incoherente.
  core_central: ['wac1', 'we4', 'we5', 'wg4'],
  hueso: ['we5', 'wac3'],
  // `presion`: el colgado y la plancha corta (`we4` cae además por el nombre, «plancha»).
  presion: ['wa6', 'wac1', 'wg4'],
  // `embarazo`: boca arriba (rollitos, puente, dead bug, rotación tumbado, respiración 360°), boca abajo
  // (Y-T) y la plancha de hombros. Aquí `wac2` SÍ cae: la razón ya no es la población invisible sino
  // la posición. 6 de 12 recetas quedan con una activación menos: un hueco no lastima a nadie.
  embarazo: ['we5', 'wc4', 'wac2', 'wac3', 'wac5', 'wa5', 'we4', 'wg4'],
};
// Zonas DECLARADAS por esa persona para las que ESTE calentamiento está contraindicado. Puras.
// Alimentan la marca del selector manual del coach: cuando él arma el calentamiento a mano NO se
// filtra nada (ahí decide una persona, y hacer desaparecer opciones en silencio sería peor), pero
// tiene que VERLO. Misma fuente que el generador — jamás una segunda lista, que se separan.
function warmupWarnZones(wu, limKeys) {
  return _dedupCondKeys((limKeys || []).filter(z => warmupContraindicated(wu, [z]))).map(_zoneLabelCoach).filter(Boolean);
}
// 🔴 v676 · LA MARCA DE LOS EJERCICIOS QUE ARMA EL COACH, QUE NUNCA EXISTIÓ (R13). La regla de la
// casa dice «lo que arma el algoritmo se FILTRA, lo que arma una persona se MARCA», y el selector
// del constructor lo repetía en su comentario — pero la única marca real era la 🩹 del entreno, que
// sale SOLO con un reporte de dolor. Lo que el coach escribe en las NOTAS no marcaba nada en el
// editor, al aplicar una plantilla ni en la ficha. Medido: Lucía Ríos («rodillas desgastadas…
// codos») hizo el 23-sep una plantilla con saltos y escaladores sin que ninguna pantalla lo dijera.
// 🔒 MARCA, NO QUITA NI BLOQUEA: el plan lo decide el coach (el PO, 27-sep: «los ejercicios los
// decidí yo y no presenta dolor»). La marca solo le recuerda lo que él mismo escribió.
// Misma puerta que el filtro (`exerciseContraindicated`, con `lib` por los nombres renombrados).
function exerciseWarnZones(ex, limKeys, lib) {
  return _dedupCondKeys((limKeys || []).filter(z => exerciseContraindicated(ex, [z], lib))).map(_zoneLabelCoach).filter(Boolean);
}
// La etiqueta de `isquios` le habla a la PERSONA («la parte de atrás de TU muslo») y en la marca
// del coach salía «Ojo con su la parte de atrás de tu muslo». Las demás sirven tal cual.
const GEN_ZONE_LABEL_COACH = { isquios: 'muslo por detrás' };
function _zoneLabelCoach(z) {
  return GEN_ZONE_LABEL_COACH[z] || GEN_ZONE_LABEL[z];
}
// «Ojo con su zona lumbar y rodilla». `propio` = el coach editando SU propio entrenamiento.
// Enuncia un HECHO (qué declaró la persona), nunca un consejo clínico ni un permiso: cero jerga
// («contraindicado», «L4-L5», «flexión») en algo que ve un entrenador, no un médico.
function warmupWarnText(zonas, propio) {
  zonas = zonas || [];
  if (!zonas.length) return '';
  const l = zonas.length === 1 ? zonas[0] : zonas.slice(0, -1).join(', ') + ' y ' + zonas[zonas.length - 1];
  return 'Ojo con ' + (propio ? 'tu ' : 'su ') + l;
}
// PURA. ¿este calentamiento está contraindicado para estas zonas? `limKeys` = parseLimitations().keys
// ¿Este EJERCICIO está contraindicado para estas zonas? PURA. Misma fuente que el generador
// (`GEN_ZONE_EXCL`) — jamás una segunda lista, que se separan.
// Nace del hallazgo más embarazoso del dictamen de Laura: el selector de sustitución filtraba por
// MÚSCULO, así que a quien decía «no puedo con esta sentadilla, me duele la rodilla» la app le
// ofrecía sentadilla en Smith y sentadilla hack. La reacción de la app al dolor era ofrecer más
// de lo que duele.
// 🔴 `lib` NO ES OPCIONAL POR COMODIDAD: sin él la regla existe y no protege a nadie. Una rutina
// guarda una COPIA del ejercicio, y su `name` puede no ser el del catálogo — el coach lo renombra
// al armar el plan. Medido el 27-ago sobre los planes reales: `e11` es «Extensión de Tríceps con
// Cuerda en Polea» en el catálogo y **«Extensión en Polea» en el plan del PO**, que es justo el
// ejercicio con el que reportó su dolor de codo. La lista de Laura lo atrapa por el nombre bueno y
// se le escapaba por el guardado: el filtro habría entrado en producción sin quitarle nada a la
// única persona que lo reportó. No es hipotético ni nuevo: 24 de los 150 nombres en uso difieren
// del catálogo, y ya había una fuga viva —`e7` está como «Press Militar» y la regla lumbar dice
// «militar con barra»—. Se prueba contra los DOS nombres; el del catálogo manda porque es donde
// vive el criterio clínico, y el guardado se conserva porque un ejercicio propio del coach no está
// en el catálogo. Sin `lib` el comportamiento es el de siempre (ningún caller queda roto).
function exerciseContraindicated(ex, limKeys, lib) {
  if (!ex || !limKeys || !limKeys.length) return false;
  const nombres = [_norm(ex.name)];
  const tipos = ex.type ? [ex.type] : [];
  if (lib && ex.id) {
    const canon = (Array.isArray(lib) ? lib : []).find(x => x && x.id === ex.id);
    if (canon && canon.name) {
      const nc = _norm(canon.name);
      if (nombres.indexOf(nc) < 0) nombres.push(nc);
    }
    if (canon && canon.type && tipos.indexOf(canon.type) < 0) tipos.push(canon.type);
  }
  return limKeys.some(z => {
    const keep = GEN_KEEP_IDS[z];
    if (keep && ex.id && keep.indexOf(ex.id) >= 0) return false;
    const ids = GEN_EXCL_IDS[z];
    if (ids && ex.id && ids.indexOf(ex.id) >= 0) return true;
    const porTipo = GEN_EXCL_TYPES[z];
    if (porTipo && tipos.some(t => porTipo.indexOf(t) >= 0)) return true;
    const re = GEN_ZONE_EXCL[z];
    return !!re && nombres.some(n => re.test(n));
  });
}

function warmupContraindicated(wu, limKeys) {
  if (!wu || !limKeys || !limKeys.length) return false;
  const n = _norm(wu.name);
  return limKeys.some(z => {
    const ids = WARMUP_ZONE_EXCL_IDS[z];
    if (ids && ids.indexOf(wu.id) >= 0) return true;
    const re = GEN_ZONE_EXCL[z];
    return !!re && re.test(n);
  });
}

// 🔴 EL DOLOR QUE REPORTA LA PERSONA PESA IGUAL QUE LA NOTA DEL COACH — y hasta v454 no pesaba
// NADA. `generarRutinas` y `buildWarmup` leían SOLO `parseLimitations(client.notes)`, o sea lo que
// escribió el COACH; `client.painCare` —lo que la persona declara con el ⚠️— no entraba por ningún
// lado. Consecuencia medida: quien marcaba 🔴 «rodilla» recibía al día siguiente la semana entera
// con sentadillas, y el calentamiento sin filtrar. El mapa `_PAIN_ZONE_TO_EXCL` existía desde
// v355… usado SOLO para la propuesta que la app le hace al coach cuando alguien se estanca.
// Hallazgo P0 del dictamen de Laura (`docs/dictamen-laura-dolor-2026-08-08.md` §0).
//
// UNA función por la que pasan TODAS las rutas: si mañana aparece otra superficie se le pide esto
// y NO una segunda lista, que es exactamente como se separan (lección del filtro de lesiones y el
// calentamiento, v424: puerta cerrada, ventana abierta).
// ── VIDA DEL TRABAJO CORRECTIVO (auditoría de Laura, respuesta 4 — «la más importante») ───────
// 🔴 EL REPORTE DE DOLOR ES UN EVENTO; EL DÉFICIT QUE LO CAUSÓ ES UNA CONDICIÓN. El reporte
// caduca a los 14 días (`PAIN_TTL_MS`) y un manguito no se fortalece en 14 días: tarda 6-8
// semanas. Si el correctivo muriera con el reporte, la app se lo quitaría a la persona **justo
// cuando empieza a servir**, que es la receta exacta de la recaída — literalmente el patrón del
// aductor, la lesión que más recae porque deja de doler mucho antes de estar curada.
// Por eso el correctivo mira una ventana propia y MÁS LARGA, y **no le importa `cleared`**: haber
// tocado «Ya estoy bien ✓» significa que se fue el dolor, no que se fue el déficit.
const CORRECTIVE_TTL_MS = 56 * 86400000;   // 8 semanas
const CORRECTIVE_REVIEW_MS = 28 * 86400000; // 4 semanas → aviso al coach
function correctiveZoneKeys(client, nowTs) {
  const now = nowTs || Date.now();
  const out = [];
  ((client && client.painCare) || []).forEach(p => {
    if (!p || !p.at) return;
    const dt = now - Date.parse(p.at);
    if (!(dt >= 0 && dt < CORRECTIVE_TTL_MS)) return;
    painExclZones(p.area).forEach(k => out.push(k));
  });
  return [...new Set(out)];
}
// ── FASE de cada zona (Laura, 2026-08-09) — lo que faltaba para devolver aductor y abductor ────
// 🔴 «La misma cosa es el veneno a las 24 h y la medicina a las 72.» El motor no tenía forma de
// saber en cuál de las dos estaba y por eso las dos zonas quedaron retiradas en v461. Con el
// triaje ya construido, sí la tiene.
// SUBAGUDO exige las TRES cosas a la vez, sobre TODOS los reportes vigentes de esa zona:
//   ≥72 h · nivel ≤2 · sin bandera roja.
// Cualquier otra cosa —incluido no tener reporte ninguno, que es el caso de una zona que viene de
// la nota del coach— es AGUDO. 🔒 El default cae del lado seguro, como la regla 3 del triaje: un
// dato que falta es una señal, no un permiso.
// ⚠️ LECTURA LITERAL A PROPÓSITO: un reporte de nivel 3 mantiene la zona en agudo durante las 8
// semanas de la ventana, aunque ya haya pasado el tiempo. Es lo que ella escribió («<72 h **o**
// nivel 3») y el precio de equivocarse hacia el otro lado es peor. Si quiere que el nivel 3 caduque
// con el reporte (14 días), es una condición más.
const CORRECTIVE_ACUTE_MS = 72 * 3600000;
function correctivePhases(client, nowTs) {
  const now = nowTs || Date.now();
  const out = {};
  ((client && client.painCare) || []).forEach(p => {
    if (!p || !p.at) return;
    const dt = now - Date.parse(p.at);
    if (!(dt >= 0 && dt < CORRECTIVE_TTL_MS)) return;
    const zs = painExclZones(p.area);
    if (!zs.length) return;
    const agudo = dt < CORRECTIVE_ACUTE_MS
      || (parseInt(p.level, 10) || 0) >= 3
      || (parseInt(p.triaje, 10) || 0) >= 3
      || ((p.flags || []).length > 0);
    zs.forEach(k => {
      if (out[k] !== 'agudo') out[k] = agudo ? 'agudo' : 'subagudo';
    });
  });
  return out;
}
// Lo que el COACH tiene que ver. 🔒 Un correctivo que lleva un mes idéntico o ya funcionó o no
// está funcionando, y las dos cosas piden decisión humana; a las 8 semanas se acaba solo y él
// tiene que saberlo ANTES. Es la regla de v434: un estado que no expira por sí mismo necesita su
// aviso al responsable, o alguien se queda meses en él sin que nadie lo mire.
function correctiveReview(client, nowTs) {
  const now = nowTs || Date.now();
  let peor = null;
  ((client && client.painCare) || []).forEach(p => {
    if (!p || !p.at || !painExclZones(p.area).length) return;
    const dt = now - Date.parse(p.at);
    if (!(dt >= 0 && dt < CORRECTIVE_TTL_MS)) return;
    if (dt < CORRECTIVE_REVIEW_MS) return;
    const semanas = Math.floor(dt / (7 * 86400000));
    if (!peor || semanas > peor.semanas) peor = { area: p.area, semanas, side: p.side || null };
  });
  return peor;
}

function painZoneKeys(client, nowTs) {
  const act = painCareActive(client && client.painCare, nowTs) || [];
  const out = [];
  act.forEach(p => {
    // Una zona puede mapear a DOS reglas («cadera o ingle» → aductor + abductor).
    painExclZones(p && p.area).forEach(k => out.push(k));
  });
  return [...new Set(out)];
}

// Limitaciones EFECTIVAS de una persona = lo que escribió el coach ∪ lo que ella declaró que le
// duele. Misma forma que `parseLimitations` (es su superconjunto), para que ningún llamador tenga
// que enterarse. `fromPain` deja por escrito qué zonas entraron por el reporte de dolor: el coach
// tiene que poder ver QUÉ hizo la app, o va a contradecirla (§6.2 del dictamen).
function limitationsFor(client, nowTs) {
  const lim = parseLimitations((client && client.notes) || '');
  const fromPain = painZoneKeys(client, nowTs);
  if (!fromPain.length) return Object.assign({}, lim, { fromPain: [] });
  const keys = [...new Set([...(lim.keys || []), ...fromPain])];
  const hasExclusions = keys.some(z => GEN_ZONE_EXCL[z]);
  const dolorTxt = fromPain.map(z => GEN_ZONE_LABEL[z]).filter(Boolean).join(', ');
  return Object.assign({}, lim, {
    detected: true,
    keys,
    zones: [...new Set(_dedupCondKeys(keys).map(z => GEN_ZONE_LABEL[z]).filter(Boolean))],
    hasExclusions,
    fromPain,
    // El aviso DICE que el filtro salió de un reporte de la propia persona, no de sus notas. Y
    // sigue sin afirmar que lo que queda sea seguro para ella — esa regla no se toca.
    advice: (lim.advice ? lim.advice + ' ' : '') +
      `Además, ${dolorTxt ? 'reportó dolor en ' + dolorTxt : 'reportó dolor'}: quitamos de su plan y de su calentamiento lo que suele molestar ahí. Es un filtro automático por lo que ELLA marcó, NO una valoración clínica.`,
  });
}

// 🔴 v676 · QUÉ QUITA CADA ZONA, DICHO POR ZONA. Hasta aquí el aviso decía SIEMPRE «flexión y
// carga sobre la columna, giros cargados e impacto» —la frase de lumbar— y a quien tiene las
// rodillas desgastadas le describía la columna (clase «rótulo que niega lo que rotula», v437).
// Cada frase resume la regla de su zona en `GEN_ZONE_EXCL` y NO promete nada de lo que queda.
const GEN_ZONE_QUITA = {
  rodilla: 'rodilla: sentadillas, zancadas, saltos y extensión de cuádriceps',
  lumbar: 'zona lumbar: flexión y carga sobre la columna, giros cargados e impacto',
  hombro: 'hombro: lo que va por encima de la cabeza, los fondos y las aperturas profundas',
  cuello: 'cuello: lo que va por encima de la cabeza, lo que cuelga, el crunch y el impacto',
  codo: 'codo: extensiones de tríceps, fondos, colgarse de la barra y lo explosivo con los brazos',
  muneca: 'muñeca: lagartijas y planchas sobre la mano, colgarse de la barra y el trabajo directo de muñeca',
  pecho: 'pecho: aperturas, contractora, fondos y lanzamientos',
  tobillo: 'tobillo: saltos, carrera, elevación de talones y escalones',
  isquios: 'isquiotibiales: el curl femoral y el curl nórdico',
  aductor: 'muslo por dentro: lo lateral, la base abierta y los saltos',
  abductor: 'cara externa del muslo: abducción, lo lateral, lo que va sobre una pierna y los saltos',
  // v727 · condiciones (Laura Q4/E3). 🔴 Sin su entrada aquí el aviso salía «Quitamos lo que suele
  // molestar ahí — .» (lo midió Laura): ESTE MAPA SE LLENA COMPLETO O LA CLAVE NACE MUDA.
  core_central: 'abdomen y piso pélvico: abdominales de flexión y torsión, planchas, saltos y carreras, y lo que carga hacia abajo (lastres, trineo, acarreos)',
  hueso: 'salud ósea: abdominales de flexión, giros con carga, buenos días con barra y los saltos y carreras de mayor riesgo de caída',
  presion: 'presión arterial: planchas y aguantes largos, colgarse, explosivos y HIIT, y lo que obliga a aguantar el aire',
  embarazo: 'embarazo: ejercicios boca arriba o boca abajo, el peso del cuerpo sobre el vientre (lagartijas, pike), barras sobre una sola pierna, sobrecargas y el esfuerzo máximo (HIIT, bicicleta de asalto)',
};
function _zonasQueQuita(keys) {
  return (keys || []).map(z => GEN_ZONE_QUITA[z]).filter(Boolean).join('; ');
}

// ── v727 · LOS TEXTOS DE LAS CONDICIONES (Laura, 5-nov Q4 y E3) ─────────────────────────────────
// Tres razones por las que no sirve la plantilla del dolor: (1) quien está en postparto o tiene la
// tensión alta no tiene «una molestia en» una zona; (2) «si algo te duele, no lo hagas» no aplica: la
// señal de parar es un bulto, un escape de orina, un mareo, presión en el pecho; (3) a la persona NO
// se le nombran diagnósticos (al coach sí: es su oficio). Siguen las reglas de siempre: la app dice
// qué QUITÓ, jamás que lo que queda sea seguro; sin plazos; sin «no te preocupes».
const GEN_COND_CLIENT = {
  core_central: 'tu abdomen o tu suelo pélvico', hueso: 'tus huesos',
  presion: 'tu presión arterial o tu corazón', embarazo: 'tu embarazo',
};
// El criterio de PARAR de cada condición: reemplaza al «si algo te duele».
// ⚠️ La del embarazo sale de ACOG 804 y SOGC/CSEP 2019, citadas de memoria por Laura (su competencia es
// la musculoesquelética): un obstetra debería leerla. No usa ninguna cifra de semanas ni de carga.
const GEN_COND_PARADA = {
  core_central: 'Exhala siempre al hacer el esfuerzo y no aguantes el aire. Si ves o sientes un bulto en el centro del abdomen, se te escapa orina o sientes peso o presión abajo, detente y avísale a tu coach.',
  hueso: 'Mantén la espalda recta en cada ejercicio, sin redondearla con peso. Si te da un dolor fuerte o repentino en la espalda o en otro hueso, detente y consúltalo con tu médico.',
  presion: 'Respira normal en cada repetición, sin aguantar el aire, y haz el cardio a un ritmo en que puedas conversar. Si sientes presión en el pecho, mareo o te falta el aire, detente y busca atención médica.',
  embarazo: 'Entrena a un ritmo en que puedas conversar, exhala en cada esfuerzo sin aguantar el aire y toma agua. Detente y consulta a tu médico u obstetra si tienes sangrado, pérdida de líquido, contracciones o dolor en el vientre, mareo o desmayo, dolor de cabeza fuerte, dolor en el pecho, falta de aire que aparece antes de esforzarte o no pasa al descansar, dolor o hinchazón en una pantorrilla, debilidad que te quite el equilibrio, o si notas que el bebé se mueve menos; si es fuerte, ve a urgencias. También detente si ves un bulto en el centro del abdomen.',
};
// Lo que el COACH tiene que saber (vista previa del generador, nota de la rutina y aviso del registro).
// 🔒 El de embarazo REEMPLAZA a la frase de la mañana («NO controla la posición boca arriba ni boca
// abajo»), que dejó de ser cierta en cuanto la lista existió.
const GEN_COND_COACH = {
  core_central: 'Declaró una condición del abdomen o del suelo pélvico (postparto, diástasis, hernia, cirugía abdominal o embarazo). Pregúntale hace cuánto y si tiene visto bueno de su médico o fisioterapeuta. Todas las series exhalando en el esfuerzo; si aparece un bulto en el centro del abdomen, que pare.',
  hueso: 'Declaró osteopenia u osteoporosis (o una fractura por fragilidad). El peso muerto y la sentadilla NO se quitaron a propósito: la carga progresiva con la columna neutra es parte del tratamiento. Sí se quitó la flexión y la torsión cargadas. Si hubo fractura vertebral, el impacto y la carga los define su médico.',
  presion: 'Declaró hipertensión o una condición del corazón. Pregúntale si está controlada y qué medicación toma. Cardio a ritmo de conversación, series que no aguanten el aire; si se marea, siente presión en el pecho o le falta el aire, que pare y consulte.',
  embarazo: 'Menciona un embarazo. Este plan NO es un plan de embarazo y nadie lo ha revisado: que tenga el visto bueno de su médico u obstetra antes de entrenar. La app quitó lo que va boca arriba o boca abajo, el peso del cuerpo sobre el vientre, los saltos, el esfuerzo máximo y las barras sobre un solo apoyo, y pide 8 repeticiones o más exhalando. NO sabe en qué semana va (aplica todo desde que lo nombra), ni si tiene una condición que prohíbe entrenar (sangrado, placenta previa, preeclampsia, rotura de membranas, embarazo múltiple, hipertensión o diabetes sin control): pregúntale semanas, visto bueno y síntomas. No controla el calor, el agua ni los rangos extremos de cadera (la laxitud del embarazo). Cuando el embarazo termine, NO borres la frase: sin ella la app apaga el filtro del abdomen y del suelo pélvico justo cuando más lo necesita. Cámbiala por «postparto» (y «cesárea» si la hubo) o, si no continuó, por «pérdida del embarazo». Solo la quitas del todo cuando su médico o su fisio la den de alta. Si la frase era un descarte («no estoy embarazada») o hablaba de otra persona, sí bórrala.',
};
// v729 · LO QUE YA TERMINÓ (Laura, 5-nov noche, P4). ⚠️ Las señales médicas están citadas de memoria (ACOG sobre el
// postparto) y las tiene que leer un obstetra: decisión del PO publicarlas como prevención mientras tanto.
// Al coach, con una pérdida: reemplaza al texto genérico de `core_central`.
const GEN_PERDIDA_COACH = 'Anotó una pérdida del embarazo. La app aplicó el filtro del abdomen y del suelo pélvico, como en el postparto, y NO el del embarazo; a ella solo le habla de «tu abdomen o tu suelo pélvico». No sabe de cuántas semanas fue ni si hubo legrado, cirugía o parto: pregúntalo solo si ella quiere contarlo, y pídele el visto bueno de su médico antes de entrenar. Si hay sangrado abundante, fiebre o dolor fuerte, que consulte. No uses frases como «ya vendrá otro» o «sigue adelante», ni hables de peso o del cuerpo; escúchala y sigue su ritmo. Si la ves muy afectada, sugiérele apoyo profesional: eso no lo resuelve la app ni el entreno. Es un dato sensible: no lo comentes con terceros.';
// Al coach, con un postparto: se SUMA al de `core_central`.
const GEN_POSTPARTO_COACH = 'Postparto: pregúntale hace cuánto nació, si fue vaginal o cesárea y si ya tuvo la revisión de su médico o fisio; con cesárea, la cicatriz y el abdomen pesan más. Si está lactando, eso no es motivo para quitar el entreno, pero consulta la comida con nutrición.';
// A la persona, con postparto, pérdida o fin: 🔒 no nombra lo ocurrido (ni bebé, ni embarazo, ni parto, ni pérdida).
const GEN_RECIENTE_CLIENT = 'Si todavía no lo has hecho, confirma con tu médico que ya puedes entrenar. Detente y consulta a tu médico si el sangrado aumenta o vuelve a ser rojo vivo, si tienes fiebre, dolor fuerte en el vientre, dolor o hinchazón en una pantorrilla, dolor de cabeza fuerte, dolor en el pecho o falta de aire; si es fuerte, ve a urgencias.';
// Q6 de Laura: con una hernia del abdomen la etiqueta «zona lumbar» aparece sin que la espalda esté mal.
const GEN_HERNIA_LUMBAR_COACH = 'Con hernia, la zona lumbar se activa a propósito como filtro de cargas altas (peso muerto, sentadilla con barra); no significa que tenga la espalda lastimada.';
const GEN_EMBARAZO_CLIENT = '⚠️ Escribiste algo sobre tu embarazo, así que armamos este plan cuidándolo, pero NO es un plan de embarazo. Todavía no lo ha revisado un profesional de la salud: antes de entrenar, pide el visto bueno de tu médico u obstetra. Quitamos los ejercicios boca arriba o boca abajo, los saltos y el esfuerzo máximo, y no sabemos en qué semana vas. ' + GEN_COND_PARADA.embarazo + ' Si algo no te cuadra, no lo hagas y avísale a tu coach.';
const GEN_CARDIAC_ADVICE = 'Menciona síntomas que pueden venir del corazón o de la respiración (palpitaciones, desmayo, mareo, falta de aire, o dolor o presión en el pecho al esfuerzo). Antes de cargar, que lo valore un profesional de la salud: este plan es un borrador y no reemplaza esa valoración. No se quitó ningún ejercicio por esto.';
// A la persona no se le repiten los síntomas que escribió («algo que puede tener que ver con»): no se diagnostica.
const GEN_CARDIAC_CLIENT = '⚠️ Escribiste algo que puede tener que ver con el corazón o con la respiración. Te recomendamos que lo consultes con un profesional de la salud antes de entrenar: este plan no reemplaza esa valoración, y no quitamos ningún ejercicio por esto. Si lo sientes mientras entrenas, detente; y si es fuerte o no pasa, busca atención médica de una vez.';
function _listaY(l) {
  return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];
}
function _isCond(z) { return GEN_COND_KEYS.indexOf(z) >= 0; }
// Lo que el filtro QUITÓ, para el coach. 🔒 Sin condiciones devuelve EXACTAMENTE la frase de siempre.
function _limAdvice(keys) {
  if (!(keys || []).some(z => GEN_ZONE_EXCL[z]))
    return 'Limitación sin zona específica: NO se excluyó ningún ejercicio automáticamente. Revísala y ajústala a mano antes de aprobar.';
  const dolor = keys.some(z => !_isCond(z) && GEN_ZONE_EXCL[z]);
  const cond = keys.some(_isCond);
  const que = !cond ? 'lo que suele molestar ahí' : dolor ? 'lo que suele molestar ahí y lo que no conviene con lo que escribió' : 'lo que no conviene con lo que escribió';
  const cierre = (cond && !dolor) ? 'ajusta cargas y confírmale lo que su médico le permite.' : 'ajusta cargas y rangos, y confírmale qué hace hoy sin dolor.';
  return 'Quitamos ' + que + ' — ' + _zonasQueQuita(keys) + '. Es un filtro automático por lo que escribió, NO una valoración clínica: ' + cierre;
}
// Las hernias del ABDOMEN (la misma alternancia que la entrada de `core_central` en `GEN_LIMIT_KWS`).
const GEN_HERNIA_ABD_RE = /hernias? (umbilical|abdominal|ventral|epigastric|incisional|inguinal|hiatal)|hernias? (en |de |del )(el |mi )?(ombligo|abdomen|vientre|estomago)/g;
function _condAdviceCoach(keys, n) {
  // v729 · con una pérdida, el texto de `core_central` se REEMPLAZA (el genérico nombra el embarazo como causa posible);
  // con un postparto, se le SUMA lo que hay que preguntar.
  const perdida = GEN_PERDIDA_RE.test(String(n || ''));
  const postparto = !perdida && (GEN_POSTPARTO_RE.test(String(n || '')) || GEN_POSTPARTO_VIEJO_RE.test(String(n || '')));
  const out = _dedupCondKeys(keys).filter(_isCond).map(z => (z === 'core_central' && perdida) ? GEN_PERDIDA_COACH : GEN_COND_COACH[z]).filter(Boolean);
  if (postparto && _dedupCondKeys(keys).indexOf('core_central') >= 0) out.push(GEN_POSTPARTO_COACH);
  // 🔴 La frase «no significa que tenga la espalda lastimada» SOLO si la zona lumbar viene de la hernia
  // del abdomen y de nada más. La nota real que motivó todo esto dice «Hernia lumbar L5 · Hernia
  // umbilical»: ahí la espalda SÍ está comprometida y la frase le mentiría al coach.
  if (keys.indexOf('lumbar') >= 0 && keys.indexOf('core_central') >= 0) {
    const s = String(n || '');
    const lumbarRe = (GEN_LIMIT_KWS.find(k => k.zone === 'lumbar') || {}).re;
    if (s.replace(GEN_HERNIA_ABD_RE, ' ') !== s && lumbarRe && !lumbarRe.test(s.replace(GEN_HERNIA_ABD_RE, ' '))) out.push(GEN_HERNIA_LUMBAR_COACH);
  }
  return out.join(' ');
}

// ── v739 · LA NOTA COMO LA ESCRIBE LA GENTE (Fable, 10-nov) ──────────────────────────────────────
// 🔴 Quien se registra sola escribe sus lesiones en UN campo libre que le promete «tu plan evita los
// ejercicios que puedan agravarla», y el lector solo reconocía la ortografía de un médico: de 133
// frases reales, 64 no daban NADA — «embarasada», «ernia discal», «siatica», «servical», «rodiya»,
// «ipertension». La causa no era una lista corta: cada regla está escrita con la forma CORRECTA de la
// palabra y la gente escribe como suena. Se arregla la clase, no la lista: antes de leer, cada palabra
// que SUENA igual que una palabra de salud se reescribe con su forma correcta (h muda, ll/y, b/v,
// s/z/c, n/m antes de b y p, letras dobles). Solo se toca una palabra si su sonido coincide EXACTO
// con una del diccionario; las bien escritas no cambian, así que ninguna regla vieja cambia de
// resultado. Las frases que no son errores de ortografía («me duele la cintura», «sufro de la
// presión», «estoy encinta») van en sus reglas. Candado: las 133 frases y sus controles en la suite.
const LIM_CANON = ['hernia', 'hernias', 'embarazada', 'embarazado', 'embarazo', 'hipertension', 'hipertenso',
  'hipertensa', 'hombro', 'hombros', 'cervical', 'cervicales', 'ciatica', 'ciatico', 'rodilla', 'rodillas',
  'columna', 'cintura', 'corazon', 'cardiaco', 'cardiaca', 'presion', 'tension', 'osteoporosis', 'osteopenia',
  'tendinitis', 'artrosis', 'artritis', 'bursitis', 'menisco', 'meniscos', 'lumbar', 'lumbago', 'lumbalgia',
  'escoliosis', 'rotula', 'tobillo', 'tobillos', 'codo', 'codos', 'cadera', 'prolapso', 'incontinencia',
  'diastasis', 'cesarea', 'ligamento', 'espalda', 'cirugia', 'lesion', 'lesionado', 'lesionada', 'fractura',
  'tendon', 'manguito', 'rotador', 'arritmia', 'taquicardia', 'infarto', 'marcapasos', 'cuadriceps',
  'esguince', 'luxacion', 'vertebra', 'vertebras', 'matriz', 'vejiga', 'orina', 'descalcificacion',
  'clavicula', 'cartilago', 'cervicalgia'];
// Errores que NO son de sonido (una vocal cambiada, una ele que falta).
const LIM_ALIAS = { hernea: 'hernia', herneas: 'hernias', rodila: 'rodilla', rodilas: 'rodillas', cesaria: 'cesarea' };
function _limSonido(w) {
  return w.replace(/ch/g, '\u0001').replace(/h/g, '').replace(/\u0001/g, 'ch')
    .replace(/ll/g, 'y').replace(/v/g, 'b').replace(/z/g, 's').replace(/c([ei])/g, 's$1')
    .replace(/qu/g, 'k').replace(/c/g, 'k').replace(/x/g, 'ks').replace(/n([bp])/g, 'm$1').replace(/(.)\1+/g, '$1');
}
const LIM_POR_SONIDO = LIM_CANON.reduce((m, w) => { m[_limSonido(w)] = w; return m; }, {});
// Recibe texto YA normalizado (`_norm`). Devuelve el mismo texto con cada palabra de salud mal escrita corregida.
function _limCanon(n) {
  return String(n || '').replace(/[a-z]+/g, w => LIM_ALIAS[w] || LIM_POR_SONIDO[_limSonido(w)] || w);
}

// Parsea las notas del cliente → limitaciones detectadas. Exportada para tests.
function parseLimitations(notes) {
  const n = _limCanon(_norm(notes));
  const keys = [];
  // v729 · el embarazo se busca en la nota SIN las frases de pérdida ni de fin («perdí el embarazo», «ya no estoy
  // embarazada»), y con una pérdida anotada solo cuenta si HOY hay uno («estoy embarazada de nuevo»).
  const perdida = GEN_PERDIDA_RE.test(n);
  const fin = GEN_EMBARAZO_FIN_RE.test(n);
  const nEmb = n.replace(new RegExp(GEN_PERDIDA_RE.source, 'g'), ' ').replace(new RegExp(GEN_EMBARAZO_FIN_RE.source, 'g'), ' ');
  const sinEmb = perdida && !GEN_EMBARAZO_ACTUAL_RE.test(nEmb);
  GEN_LIMIT_KWS.forEach(k => {
    if (k.emb && sinEmb) return;
    if (k.re.test(k.emb ? nEmb : n)) (k.zones ? k.zones : k.area ? painExclZones(k.area) : [k.zone]).forEach(z => keys.push(z));
  });
  const uniq = [...new Set(keys)];
  const detected = uniq.length > 0;
  // Solo rodilla/lumbar/hombro tienen reglas de exclusión. Una limitación "genérica"
  // (p.ej. "operado", "cirugía" sin nombrar zona) se DETECTA pero NO excluye nada:
  // el mensaje no debe prometer una exclusión que no ocurrió (lo arregla la auditoría 2026-06-01).
  const hasExclusions = uniq.some(z => GEN_ZONE_EXCL[z]);
  // Compromiso nervioso: solo se anuncia si además hay algo detectado (un texto suelto con
  // "debilidad" hablando de otra cosa no debe disparar una derivación médica).
  const nerve = detected && GEN_NERVE_RE.test(n);
  // 🚑 v727 · la alerta cardíaca NO exige `detected` (a diferencia de la del nervio): quien escribe solo
  // «a veces me desmayo» no tiene zona, y sin esto la app no diría nada. No toca keys ni exclusiones.
  const cardiac = GEN_CARDIAC_RE.test(n);
  return {
    detected,
    keys: uniq,
    zones: [...new Set(_dedupCondKeys(uniq).map(z => GEN_ZONE_LABEL[z]))],
    hasExclusions,
    nerve,
    // v727 · condiciones (se le hablan distinto a la persona) y las dos banderas que cambian lo que se dice.
    conds: uniq.filter(_isCond),
    embarazo: uniq.indexOf('embarazo') >= 0,
    cardiac,
    // v729 · banderas de lo que ya TERMINÓ (Laura P2-P4): no cambian `detected`, `keys`, `zones` ni `hasExclusions`;
    // cambian lo que se le dice a cada quien. `lactancia` la usa la nutrición (Andrés, N3).
    postparto: !perdida && (GEN_POSTPARTO_RE.test(n) || GEN_POSTPARTO_VIEJO_RE.test(n)),
    perdida,
    fin,
    lactancia: GEN_LACTANCIA_RE.test(n),
    // El texto dice QUÉ SE QUITÓ; jamás que lo que queda esté bien para esa persona. La versión
    // vieja ("Se excluyeron ejercicios contraindicados y se priorizaron variantes seguras")
    // afirmaba una revisión clínica que nunca ocurrió y le bajaba la guardia a quien revisa.
    // Sin repetir «revisa cada día»: el banner del coach ya cierra con eso (se vio MIRANDO
    // la captura, no leyendo el texto — el string suelto no delata la redundancia).
    advice: !detected ? '' : _limAdvice(uniq),
    condAdvice: _condAdviceCoach(uniq, n),
    nerveAdvice: !nerve ? ''
      : 'Menciona síntomas que pueden venir del nervio (dolor que baja por la pierna, hormigueo o falta de fuerza). Antes de cargar, que lo valore un profesional de la salud: este plan es un borrador y no reemplaza esa valoración.',
    cardiacAdvice: cardiac ? GEN_CARDIAC_ADVICE : '',
  };
}

// ── ¿QUIÉN VA A LEER ESTA NOTA? (v552) ───────────────────────────────────────────────
// Los textos de arriba están escritos para el COACH: «ajusta antes de aprobar», «confírmale qué
// hace hoy sin dolor». En el registro por cuenta propia la persona escribe sus lesiones en el
// paso 6 del asistente, `_autoGenerateWeek` genera el plan y **el único que lee esa nota es ella
// misma** — a la que se le pide aprobar un plan que no tiene a quién aprobarle, con vocabulario
// de otro oficio. Aquí no cambia NADA de lo clínico: `lim.advice` y `lim.nerveAdvice` (las frases
// que dictó Laura) viajan VERBATIM; lo que cambia es la frase que las enmarca y a quién le habla.
//
// 🔒 LA LÍNEA QUE NO SE MUEVE: la app dice QUÉ QUITÓ, jamás que lo que queda esté bien para esa
// persona (gotcha de v424). En la versión del asesorado eso pesa MÁS, no menos: es la única que
// lee alguien sin criterio clínico para dudar de ella.
// v727 · Con condiciones el texto se arma por partes: (1) el de siempre, SOLO para las zonas de dolor
// (sin condiciones sale idéntico al de antes); (2) el del embarazo, SIEMPRE que se nombre, aunque sea lo
// único; (3) el de las demás condiciones, con su criterio de parar; (4) el cardíaco, que sale aunque no
// haya ninguna limitación.
function genLimitationNote(lim, audience) {
  const l = lim || {};
  const zonas = (l.zones || []).join(', ');
  const nerv = l.nerve ? ' 🚑 ' + l.nerveAdvice : '';
  const conds = l.conds || [];
  if (audience === 'client') {
    const partes = [];
    let nervPuesto = false;
    const dolor = (l.keys || []).filter(z => !_isCond(z));
    if (l.detected && (dolor.length || !conds.length)) {
      const zonasD = conds.length ? [...new Set(dolor.map(z => GEN_ZONE_LABEL[z]).filter(Boolean))].join(', ') : zonas;
      const adv = conds.length ? _limAdvice(dolor) : l.advice;
      partes.push(`⚠️ Escribiste que tienes una molestia en ${zonasD || 'una zona'}, así que este plan la tuvo en cuenta. ${adv}${nerv} Todavía no lo ha revisado un profesional: si algo te duele, no lo hagas y avísale a tu coach.`);
      nervPuesto = true;
    }
    if (l.embarazo) partes.push(GEN_EMBARAZO_CLIENT);
    const otras = _dedupCondKeys(conds).filter(z => z !== 'embarazo');
    if (otras.length) {
      partes.push(`⚠️ Escribiste algo sobre ${_listaY(otras.map(z => GEN_COND_CLIENT[z]))}, así que armamos este plan cuidándolo. Quitamos lo que no conviene — ${_zonasQueQuita(otras)}. ${otras.map(z => GEN_COND_PARADA[z]).join(' ')}${nervPuesto ? '' : nerv} Todavía no lo ha revisado un profesional de la salud: si algo no te cuadra, no lo hagas y avísale a tu coach.`);
      nervPuesto = true;
    }
    if (!nervPuesto && nerv) partes.push(nerv.trim());
    // v729 · postparto, pérdida o fin del embarazo: la señal médica de lo reciente, sin nombrar lo ocurrido (Laura P4).
    if (!l.embarazo && (l.postparto || l.perdida || l.fin)) partes.push(GEN_RECIENTE_CLIENT);
    if (l.cardiac) partes.push(GEN_CARDIAC_CLIENT);
    return partes.join(' ');
  }
  const card = l.cardiac ? ' 🚑 ' + l.cardiacAdvice : '';
  if (!l.detected) return `⚠️ REVISAR —${card} Ajusta antes de aprobar.`;
  return `⚠️ REVISAR — limitación detectada (${zonas}). ${l.advice}${l.condAdvice ? ' ' + l.condAdvice : ''}${nerv}${card} Ajusta antes de aprobar.`;
}

// El aviso que le llega al COACH cuando alguien se registra SOLO y declara una limitación.
// 🔴 Hasta v552 esa persona era invisible: el único sitio donde la app avisaba de una limitación
// era el banner de la vista previa del generador, **que solo se abre cuando el coach pulsa
// ✨ Generar** — y en este camino nadie lo pulsa. El plan se armaba, se marcaba `reviewed:true`
// (v552 también quita ese sello: nadie lo revisó) y la persona entraba a entrenar.
// Mismo canal que el reporte de dolor, que lleva versiones funcionando: mensaje en su hilo + push.
function limitationCoachAlert(name, lim, notes) {
  const l = lim || {};
  // v727 · la alerta cardíaca avisa sola (Laura E4): con «!l.detected» a secas quedaba muda.
  if (!l.detected && !l.cardiac) return null;
  const first = String(name || '').trim().split(/\s+/)[0] || 'Un asesorado';
  const zonas = (l.zones || []).join(', ') || 'sin zona específica';
  const nota = String(notes || '').trim().replace(/\s+/g, ' ').slice(0, 200);
  const card = l.cardiac ? ' 🚑 ' + l.cardiacAdvice : '';
  // v729 · con una pérdida del embarazo, la frase textual NO se copia al hilo (Laura P4, prohibida 9): el coach la lee
  // en la ficha, y el hilo es un lugar que ella puede llegar a ver.
  const escribio = (nota && !l.perdida) ? ` Escribió: «${nota}»` : '';
  // Solo síntomas, sin limitación: NO se habla de una «zona» que no existe ni de un filtro que no hubo.
  if (!l.detected) {
    return `⚠️ ${first} se registró por su cuenta y escribió algo que puede venir del corazón o de la respiración. `
      + `Su plan se generó solo y NADIE lo ha revisado.${card}${escribio}`;
  }
  // El texto NO afirma que el filtro alcance: si la zona no tiene lista clínica, lo dice.
  const filtro = l.hasExclusions
    ? 'El generador sacó lo que carga esa zona, que es un filtro por lo que escribió y no una valoración.'
    : 'Esa zona NO tiene filtro automático: no se excluyó ni un ejercicio.';
  return `⚠️ ${first} se registró por su cuenta y declaró una limitación (${zonas}). `
    + `Su plan se generó solo y NADIE lo ha revisado. ${filtro}`
    + (l.condAdvice ? ' ' + l.condAdvice : '')
    + (l.nerve ? ' 🚑 ' + l.nerveAdvice : '')
    + card + escribio;
}

// ── v728 · VIGENCIA DE LAS CONDICIONES (Laura, 5-nov Q5 y §11 del embarazo) ─────────────────────────
// La condición dura hasta que el coach la quite o la confirme: JAMÁS caduca sola (regla madre del
// dictamen del 8-ago: el retorno se decide por criterios cumplidos, nunca por días; y la lección de
// `PAIN_TTL_MS`: un dolor que caduca solo no se resolvió, se dejó de mirar). Pero hasta v727 la nota no
// tenía fecha, y «cesárea hace 10 años» se quedaba para siempre sin crunch, planchas ni saltos: eso
// también es un daño (sobrerrestricción permanente). Por eso se REVISA:
//   · `limitReviewedAt` (ISO, en el registro del asesorado; viaja con su perfil) se escribe al GUARDAR una
//     nota que CAMBIA las condiciones y cuando el coach pulsa «Sigue vigente». Nunca por abrir la ficha ni
//     por guardarla con las mismas condiciones.
//   · Al vencer el plazo NO se abre ni se quita nada: 🔒 `limitationsFor` no mira esta fecha. Sale UNA
//     línea al coach en la ficha y, a quien se registró sola, UNA fila en su Perfil, una vez por plazo.
//   · Sin fecha (notas de antes de v728) cuenta como vencida: una condición que nadie confirmó no se puede
//     dar por revisada. Medido el 5-nov: 1 persona en ese caso (la hernia umbilical, creada por el coach).
// La persona NO puede editar su nota en la app (solo la escribe al registrarse) y el plan libre no tiene
// chat: su «Cambió» le avisa al coach por su hilo, el mismo canal del reporte de dolor.
const COND_REVIEW_DAYS = { core_central: 90, embarazo: 90, hueso: 180, presion: 180 };
// Cómo se le nombra la condición al COACH (a él sí se le dicen diagnósticos: es su oficio).
const COND_REVIEW_COACH = {
  core_central: 'una condición del abdomen o del suelo pélvico', hueso: 'osteopenia u osteoporosis',
  presion: 'hipertensión o una condición del corazón', embarazo: 'embarazo',
};
const _DIA_MS = 86400000;
function _condsOf(notes) { return (parseLimitations(notes || '').conds || []).slice().sort(); }
// La fecha de revisión que queda al GUARDAR la nota. `prevNotes` es la que había (vacía en un alta). PURA.
function limitReviewStamp(prevNotes, nextNotes, prevStamp, nowIso) {
  const antes = _condsOf(prevNotes), ahora = _condsOf(nextNotes);
  if (!ahora.length) return null;                                    // sin condiciones no hay nada que revisar
  if (antes.join('|') === ahora.join('|')) return prevStamp || null; // mismas condiciones: guardar NO es revisar
  return nowIso;
}
// Una fecha que no se entiende o que llega DÍAS en el futuro cuenta como «sin fecha» (callaría el aviso para
// siempre); un reloj adelantado unos minutos en otro teléfono, no.
function _reviewTs(v, now) {
  const t = Date.parse(v || '');
  return (isFinite(t) && t > 0 && t <= now + 2 * _DIA_MS) ? t : null;
}
function _fechaCorta(ts) {
  const d = new Date(ts);
  return d.getDate() + ' de ' + SHARE_MESES[d.getMonth()];
}
// ¿Toca revisar? null si no. `respondio` = lo que contestó la persona EN ESTE ciclo. PURA (recibe `now`).
function limitReview(client, nowTs) {
  const c = client || {};
  const now = nowTs || Date.now();
  const conds = _condsOf(c.notes);
  if (!conds.length) return null;
  const t = _reviewTs(c.limitReviewedAt, now);
  const vencidas = t == null ? conds : conds.filter(k => now - t >= (COND_REVIEW_DAYS[k] || 90) * _DIA_MS);
  if (!vencidas.length) return null;
  const plazos = vencidas.map(k => COND_REVIEW_DAYS[k] || 90);
  const corto = Math.min(...plazos);
  // El ciclo empieza cuando vence la PRIMERA. Una respuesta de la persona cuenta si llegó desde ahí y vale UN
  // plazo: si el coach no renueva la fecha, se le vuelve a preguntar al plazo siguiente (una vez por plazo,
  // no una vez para siempre).
  const desde = t == null ? null : t + corto * _DIA_MS;
  const a = (c.limitAsk && typeof c.limitAsk === 'object') ? c.limitAsk : null;
  const at = a ? _reviewTs(a.at, now) : null;
  const enCiclo = at != null && now - at < corto * _DIA_MS && (desde == null || at >= desde);
  return {
    conds: _dedupCondKeys(vencidas), plazo: Math.max(...plazos), sinFecha: t == null, revisado: t, desde,
    respondio: enCiclo ? { at, r: a.r === 'cambio' ? 'cambio' : 'igual' } : null,
  };
}
// La fila del Perfil: solo a quien se registró sola y solo si no contestó en este ciclo.
function limitReviewAsk(client, nowTs) {
  if (!client || !client.selfReg) return null;
  const r = limitReview(client, nowTs);
  return (r && !r.respondio) ? r : null;
}
function limitReviewCoachText(r) {
  if (!r) return '';
  const que = _listaY(r.conds.map(k => COND_REVIEW_COACH[k]).filter(Boolean));
  const quien = r.conds.indexOf('embarazo') >= 0 ? 'médico u obstetra' : 'médico o fisio';
  const cabeza = r.sinFecha
    ? `Anotó ${que} y no hay registro de cuándo se revisó.`
    : `Anotó ${que} hace más de ${r.plazo} días.`;
  const resp = !r.respondio ? ''
    : r.respondio.r === 'cambio'
      ? ` El ${_fechaCorta(r.respondio.at)} avisó desde la app que CAMBIÓ: revisa la nota.`
      : ` El ${_fechaCorta(r.respondio.at)} respondió en la app que sigue igual.`;
  // v729 · con embarazo, «actualiza la nota» se leía como «bórrala» y apagaba el filtro del abdomen en el postparto
  // (Laura P1): se le dice QUÉ escribir en su lugar.
  if (r.conds.indexOf('embarazo') >= 0) {
    return `${cabeza} Pregúntale cómo está. Si sigue embarazada, pulsa «Sigue vigente». Si ya nació el bebé, cambia la frase `
      + 'por «postparto»; si el embarazo no continuó, por «pérdida del embarazo». No la borres: sin la frase se apaga el '
      + `filtro del abdomen.${resp}`;
  }
  return `${cabeza} Pregúntale cómo va; si ya tiene visto bueno de su ${quien}, actualiza la nota.${resp}`;
}
// A la persona: sin diagnósticos (habla de «tu abdomen», no de lo que escribió) y sin plazos de recuperación.
function limitReviewAskText(r) {
  if (!r) return '';
  // v729 · con embarazo NO se nombra (Laura P5): para quien parió es torpe y para quien perdió el embarazo, una herida
  // abierta en su Perfil. La frase neutra sirve para las tres situaciones sin saber cuál fue.
  if (r.conds.indexOf('embarazo') >= 0) {
    return `${r.sinFecha ? 'Hace un tiempo' : 'Hace unos meses'} nos contaste algo sobre cómo estabas. ¿Sigue igual? `
      + 'Si algo cambió, cuéntale a tu coach para que revise tu nota y tu plan.';
  }
  const que = _listaY(r.conds.map(k => GEN_COND_CLIENT[k]).filter(Boolean));
  return `${r.sinFecha ? 'Hace un tiempo' : 'Hace unos meses'} escribiste algo sobre ${que}. ¿Sigue igual? `
    + 'Si cambió, cuéntale a tu coach para que revise tu nota y tu plan.';
}
// Lo que le llega al coach a su hilo cuando la persona toca «Cambió».
function limitReviewChangedMsg(name, r) {
  if (!r) return '';
  const first = String(name || '').trim().split(/\s+/)[0] || 'Tu asesorado';
  // v729 · el mensaje queda en SU hilo como suyo: con embarazo no se nombra (Laura P5).
  if (r.conds.indexOf('embarazo') >= 0) {
    return `🔄 ${first} avisó desde la app que cambió algo de lo que anotó sobre su salud. El filtro sigue puesto hasta que `
      + 'actualices su nota: pregúntale cómo está y si ya tiene el visto bueno de su médico.';
  }
  const que = _listaY(r.conds.map(k => COND_REVIEW_COACH[k]).filter(Boolean));
  const quien = r.conds.indexOf('embarazo') >= 0 ? 'médico u obstetra' : 'médico o fisio';
  return `🔄 ${first} avisó desde la app que cambió algo de lo que anotó (${que}). `
    + `El filtro sigue puesto hasta que actualices su nota: pregúntale cómo va y si tiene visto bueno de su ${quien}.`;
}

// ── AVISO AL COACH: se registró SOLA una persona MENOR de edad (v565) ──────────────
// El formulario le promete al menor que «tu coach va a hablar con él o ella antes de
// empezar», y una promesa que la app no cumple es peor que no hacerla: sin este aviso el
// coach no tiene forma de enterarse (la evidencia vive en el perfil y no la lee nadie).
// Devuelve null si la persona no es menor — el aviso se DERIVA de la evidencia guardada,
// jamás de la edad del perfil, que se puede editar después de haber autorizado.
function minorCoachAlert(name, consent) {
  const c = consent || {};
  if (!c.menor) return null;
  const first = String(name || '').trim().split(/\s+/)[0] || 'Alguien';
  const ac = c.acudiente || {};
  const nombre = String(ac.nombre || '').trim();
  const tel = String(ac.tel || '').trim();
  const edad = (c.edad != null && isFinite(c.edad)) ? c.edad + ' años' : 'menor de 18';
  const quien = nombre
    ? 'Su acudiente es ' + nombre + (tel ? ' (' + tel + ')' : ' (no dejó teléfono)') + '.'
    : 'No quedó registrado quién es su acudiente.';
  return '⚠️ ' + first + ' se registró por su cuenta y es MENOR de edad (' + edad + '). '
    + quien + ' Marcó que su acudiente está de acuerdo, pero eso lo declaró ella, no él. '
    + 'Habla con el acudiente antes de que empiece a entrenar.';
}

// Scheme de series/reps/descanso según objetivo (regla de Andrés §2.4) + nivel.
// `adaptation`: si es true (principiante en sus primeras semanas) sobrescribe el
// esquema del objetivo por una FASE DE ADAPTACIÓN ANATÓMICA — ver isInAdaptation().
function genSchemeFor(goal, level, adaptation) {
  const g = _norm(goal);
  let base;
  // `rangos` = la fila de GEN_REPS_RANGOS (v752: el rango sale del objetivo Y del tipo de ejercicio).
  if (g.includes('perder') || g.includes('grasa') || g.includes('defin')) base = { rangos: 'grasa', sets: [3, 4], rest: 55, cardioClose: true };
  else if (g.includes('ganar') || g.includes('masa') || g.includes('musc') || g.includes('volum')) base = { rangos: 'masa', sets: [3, 4], rest: 90 };
  else if (g.includes('recomp')) base = { rangos: 'masa', sets: [3, 4], rest: 70, coreClose: true };
  else if (g.includes('fuerza')) base = { rangos: 'fuerza', sets: [4, 5], rest: 120 };
  else if (g.includes('resist')) base = { rangos: 'resistencia', sets: [3, 4], rest: 45, cardioClose: true };
  else base = { rangos: 'grasa', sets: [3, 3], rest: 60 }; // salud general / default
  const [lo, hi] = base.sets;
  const setsN = level === 'Principiante' ? Math.min(lo, 3) : level === 'Avanzado' ? hi : Math.min(hi, 4);
  const rangos = GEN_REPS_RANGOS[base.rangos];
  // `repsN` = el tope de los COMPUESTOS (el ejercicio que manda el día); cada ejercicio toma el suyo con `genRepsFor`.
  const scheme = { setsN, repsN: rangos.compuesto[1], repsRangos: rangos, restSec: base.rest, cardioClose: !!base.cardioClose, coreClose: !!base.coreClose };
  // Fase de adaptación: reps altas (mín. 15; la nota indica 15-20) con poco o nada de
  // peso, descanso corto, técnica primero. Sobrescribe el objetivo SIN importar cuál sea
  // (primero el cuerpo aprende el patrón, luego progresamos cargas).
  if (adaptation) {
    scheme.setsN = 3;
    scheme.repsN = 15;
    scheme.repsRangos = null;   // 15 para todos: en adaptación no hay rango por tipo de ejercicio
    scheme.restSec = 60;
    scheme.adaptation = true;
  }
  // ⛔ La SEMANA DE DESCARGA ya NO pasa por aquí (v434). Pasaba: `opts.deload` bajaba una serie
  // dentro del generador, y el generador VUELVE A ELEGIR EJERCICIOS — por eso el PO recibía «una
  // rutina totalmente distinta». Ahora la descarga es un modo temporal sobre el plan que la persona
  // YA tiene (`startDeload`/`endDeload`), sin tocar la selección. Ver §3 del plan vivo.
  scheme.goalBucket = _restGoalBucket(goal); // cubeta para el descanso por tipo de ejercicio
  return scheme;
}

// ── DESCANSO POR TIPO DE EJERCICIO (validado con Camilo, coach, 2026-06-19) ──
// El descanso ya NO es uniforme: un compuesto pesado pide más recuperación que un
// aislamiento. La tabla cruza el TIPO del ejercicio × la cubeta del OBJETIVO.
// Cardio/HIIT NO usan esta tabla (tienen su propio flujo de intervalos).
const REST_BY_TYPE = {
  // hipertrofia / recomposición / salud general (default moderado)
  hipertrofia: { Compuesto: 120, Aislamiento: 60, Funcional: 75, Isométrico: 45, Bodyweight: 60 },
  // fuerza: cargas altas, recuperación neural completa
  fuerza:      { Compuesto: 180, Aislamiento: 90, Funcional: 90, Isométrico: 60, Bodyweight: 75 },
  // pérdida de grasa / resistencia: densidad alta, descansos cortos
  resistencia: { Compuesto: 75,  Aislamiento: 45, Funcional: 45, Isométrico: 30, Bodyweight: 45 },
};
// Mapea el objetivo del cliente a una de las 3 columnas de REST_BY_TYPE.
function _restGoalBucket(goal) {
  const g = _norm(goal || '');
  if (g.includes('fuerza')) return 'fuerza';
  if (g.includes('perder') || g.includes('grasa') || g.includes('defin') || g.includes('resist')) return 'resistencia';
  return 'hipertrofia'; // ganar masa / recomp / salud general / default
}
// Descanso (seg) recomendado para un TIPO de ejercicio bajo un objetivo dado.
function restForType(type, goal) {
  // Cardio/HIIT no tienen "descanso entre series": su intervalo lo maneja su propio flujo.
  // Devolvemos null (antes daba un número de aislamiento engañoso a quien lo llamara directo).
  if (type === 'Cardio' || type === 'HIIT') return null;
  const bucket = REST_BY_TYPE[_restGoalBucket(goal)] || REST_BY_TYPE.hipertrofia;
  return bucket[type] || bucket.Aislamiento; // otros tipos sin entrada (raros) caen a aislamiento
}
// Descanso EFECTIVO de un ejercicio dentro de una rutina. Orden de prioridad:
//   1) descanso propio del ejercicio (override manual del coach o horneado al generar)
//   2) derivado de su TIPO × objetivo de la rutina (mejora aplicada a TODA rutina)
//   3) descanso base de la rutina (compatibilidad con rutinas viejas) · 4) 60s
// Cardio/HIIT sin descanso propio → caen al de la rutina (su intervalo lo maneja su flujo).
function restForExercise(ex, routine) {
  ex = ex || {};
  const own = +ex.restSec;
  if (Number.isFinite(own) && own > 0) return own;
  const t = ex.type;
  if (t && t !== 'Cardio' && t !== 'HIIT') {
    const goal = (routine && (routine.goalBucket || routine.why || routine.goal)) || '';
    return restForType(t, goal);
  }
  return (routine && +routine.restSec) || 60;
}

// ── BISERIES (superseries de a 2) — manual, validado con Camilo 2026-06-19 ──
// Una biserie = dos ejercicios ADYACENTES que se hacen alternados SIN descanso
// entre ellos; el descanso va al terminar la pareja. Modelo: el primer ejercicio
// lleva `ssNext:true` (se empareja con el siguiente). Solo parejas: si el segundo
// también trae ssNext, se ignora (no encadena triseries).
function bisetBlocks(exercises) {
  const exs = exercises || [];
  const blocks = [];
  let i = 0;
  while (i < exs.length) {
    if (exs[i] && exs[i].ssNext && i + 1 < exs.length) { blocks.push([i, i + 1]); i += 2; }
    else { blocks.push([i]); i += 1; }
  }
  return blocks;
}
// Orden de ejecución para el modo guiado: dentro de una biserie intercala por
// RONDA (A1, B1, A2, B2…); los ejercicios normales van serie por serie.
function guidedStepOrder(exercises) {
  const exs = exercises || [];
  const order = [];
  bisetBlocks(exs).forEach(block => {
    if (block.length === 1) {
      const ei = block[0]; const sets = parseInt(exs[ei] && exs[ei].sets) || 3;
      for (let si = 0; si < sets; si++) order.push({ ei, si });
    } else {
      const [a, b] = block;
      const sa = parseInt(exs[a].sets) || 3, sb = parseInt(exs[b].sets) || 3;
      const rounds = Math.max(sa, sb);
      for (let r = 0; r < rounds; r++) {
        if (r < sa) order.push({ ei: a, si: r });
        if (r < sb) order.push({ ei: b, si: r });
      }
    }
  });
  return order;
}
// ¿El ejercicio `ei` es parte de una biserie? Devuelve su rol y la pareja.
function bisetInfo(exercises, ei) {
  const blocks = bisetBlocks(exercises);
  for (const blk of blocks) {
    if (blk.length === 2) {
      if (blk[0] === ei) return { biset: true, role: 'a', partner: blk[1] };
      if (blk[1] === ei) return { biset: true, role: 'b', partner: blk[0] };
    }
  }
  return { biset: false, role: null, partner: null };
}
// Limpia flags ssNext inválidos tras mover/borrar (último sin pareja, o encadenados).
function normalizeBisets(exercises) {
  const exs = exercises || [];
  let i = 0;
  while (i < exs.length) {
    if (exs[i] && exs[i].ssNext) {
      if (i + 1 >= exs.length) { delete exs[i].ssNext; i += 1; continue; } // último: no hay pareja
      if (exs[i + 1]) delete exs[i + 1].ssNext; // el segundo de la pareja NO puede iniciar otra
      i += 2; continue;
    }
    i += 1;
  }
  return exs;
}

// ── Fase de adaptación: ¿el cliente está en sus primeras semanas de entreno? ──
// Solo aplica a principiantes. La ventana arranca cuando EMPIEZAN a entrenar:
// usa client.startDate si existe, si no la primera sesión registrada, si no la fecha
// de alta; sin ninguna referencia → recién empieza (en adaptación). Default 21 días.
const ADAPT_DAYS = 21;
function trainingStartTs(client, history) {
  client = client || {};
  if (client.startDate) return new Date(client.startDate).getTime();
  const sess = (history && history[client.id]) || [];
  let first = Infinity;
  sess.forEach(s => { const t = new Date(s.date).getTime(); if (t < first) first = t; });
  if (first !== Infinity) return first;
  if (client.createdAt) return new Date(client.createdAt).getTime();
  return null;
}
function isInAdaptation(client, history, now, adaptDays) {
  client = client || {};
  if ((client.level || 'Principiante') !== 'Principiante') return false;
  const start = trainingStartTs(client, history);
  if (start == null) return true; // sin historial ni fecha → semana 1
  const ref = (now ? new Date(now) : new Date()).getTime();
  return (ref - start) < (adaptDays || ADAPT_DAYS) * 86400000;
}

// ── EJERCICIOS RETIRADOS: a dónde va lo que apuntaba a ellos ──────────────────────────────────
// Vivía en app-2-login.js. Se subió a avi-core (v484) porque el remapeo hace falta en DOS
// superficies —el arranque del coach y el del asesorado— y dos copias de este mapa serían dos
// verdades sobre el mismo hecho.
//   e38  «Curl Femoral Acostado en Máquina» = e15 (2026-06-10)
//   e32  = e19
//   e181 «Escaladores» = e81 · e208 «Caminata del Granjero» = e136
//   e221 «Pullover con Mancuerna» = e137 · e224 «Press Francés con Barra Z» = e12
//   e227 «Curl de Bíceps en Banco Inclinado» = e121                        (los 5 últimos, v408)
const REMOVED_EXERCISES = { 'e38': 'e15', 'e32': 'e19', 'e181': 'e81', 'e208': 'e136', 'e221': 'e137', 'e224': 'e12', 'e227': 'e121' };

// prsRemapRetired(prs, remap) → { prs, moved }. PURA.
// 🔴 EL DEFECTO (v484): al retirar un ejercicio duplicado, `dedupeExercises` remapeaba el catálogo
// y las RUTINAS… y dejaba los RÉCORDS apuntando al id muerto. La rutina pasaba a `e15` y el récord
// se quedaba en `e38`, así que la app dejaba de encontrarlo. Puerta cerrada, ventana abierta — la
// misma clase que el filtro de lesiones y el calentamiento (v424).
// Medido contra producción el 14-ago: **3 récords varados en `e38`** (Karen, Nayla, Mario; ningún
// otro id retirado tiene récords, y ni las rutinas ni el historial quedaron con huérfanos), y la
// consecuencia real es **Mario sin peso sugerido** en un ejercicio donde tiene marca de 30 kg.
// 🔒 Cuando el id bueno YA tiene récord, se funden con `isBetterPR` — la ÚNICA definición de
// récord de la app. Inventar aquí otra regla («se queda el más reciente») sería una segunda
// definición de lo mismo, que es la forma exacta del bug de v435/v444.
function prsRemapRetired(prs, remap) {
  const src = (prs && typeof prs === 'object') ? prs : {};
  const mapa = remap || REMOVED_EXERCISES;
  const viejos = Object.keys(mapa).filter(k => src[k]);
  if (!viejos.length) return { prs: src, moved: 0 };
  const out = Object.assign({}, src);
  let moved = 0;
  viejos.forEach(viejo => {
    const rec = out[viejo];
    const nuevo = mapa[viejo];
    delete out[viejo];              // el huérfano se va SIEMPRE: si no, queda duplicado en pantalla
    if (!nuevo || !rec || typeof rec !== 'object') { moved++; return; }
    const val = rec.val != null ? rec.val : rec.kg;
    if (isBetterPR(val, rec.reps, rec.unit || 'kg', out[nuevo])) out[nuevo] = rec;
    moved++;
  });
  return { prs: out, moved: moved };
}

// ── EL CATÁLOGO REFRESCA, PERO LO QUE EL COACH EDITÓ MANDA ───────────────────────────────────
// Campos de "catálogo" (presentación) cuya fuente de verdad es el código: se refrescan desde
// `defaultExercises` en cada arranque para que las fichas viejas no queden desfasadas. Lo
// editable por el coach dentro de una rutina —sets, reps, env, track, holdSecs…— nunca entra aquí.
// 🔴 EL DEFECTO (radar, cerrado en v608): `saveEx` deja que el coach cambie nombre/músculo/tipo/
// ícono/descripción de un ejercicio del catálogo y canta «✅ actualizado»… y el siguiente arranque
// los reescribía TODOS desde el código, o sea revertía la edición sin decir nada. Medido con
// `_verify-edicion-coach`: el nombre volvía al del código en el primer login. La app le mentía.
// 🔒 La regla: un campo que el coach separó del catálogo queda marcado en `_ed` y a partir de ahí
// manda él; los demás se siguen refrescando. Y `_ed` se RECALCULA en cada guardado, así que si lo
// deja otra vez igual al del código el campo vuelve al redil — si no, una edición congelaría ese
// campo para siempre (la ficha nunca volvería a recibir una corrección del catálogo).
const CATALOG_FIELDS = ['name', 'muscle', 'type', 'icon', 'desc', 'descSimple', 'muscleLabel', 'ytQuery'];

// catalogEditedFields(ex, def, campos) → qué campos de catálogo separó el coach. PURA.
// Sin `def` (ejercicio propio del coach, id no-catálogo) devuelve [] : no hay nada de qué separarse.
function catalogEditedFields(ex, def, campos) {
  if (!ex || !def) return [];
  const f = (Array.isArray(campos) && campos.length) ? campos : CATALOG_FIELDS;
  return f.filter(k => def[k] !== undefined && ex[k] !== def[k]);
}

// refreshCatalogFields(lista, defs, campos) → {list, added, refreshed, kept, changed}. PURA.
// No muta la lista que recibe: devuelve una nueva (y objetos nuevos solo para lo que cambió).
// (1) agrega los ejercicios del catálogo que falten, (2) refresca los campos de presentación de
// los que ya están, SALTÁNDOSE los que el coach marcó en `_ed`, (3) no toca los ejercicios
// propios del coach (id fuera del catálogo).
function refreshCatalogFields(list, defs, campos) {
  const f = (Array.isArray(campos) && campos.length) ? campos : CATALOG_FIELDS;
  const byDef = {}; (defs || []).forEach(d => { if (d && d.id) byDef[d.id] = d; });
  let refreshed = 0, kept = 0, added = 0;
  const out = (Array.isArray(list) ? list : []).map(ex => {
    const def = (ex && ex.id) ? byDef[ex.id] : null;
    if (!def) return ex;                                   // propio del coach: intocable
    const mios = Array.isArray(ex._ed) ? ex._ed : [];
    let copia = null;
    f.forEach(k => {
      if (def[k] === undefined || ex[k] === def[k]) return;
      if (mios.indexOf(k) !== -1) { kept++; return; }       // lo editó el coach: manda él
      copia = copia || Object.assign({}, ex);
      copia[k] = def[k]; refreshed++;
    });
    return copia || ex;
  });
  const vistos = {}; out.forEach(e => { if (e && e.id) vistos[e.id] = 1; });
  (defs || []).forEach(d => { if (d && d.id && !vistos[d.id]) { out.push(Object.assign({}, d)); added++; } });
  return { list: out, added: added, refreshed: refreshed, kept: kept, changed: !!(added || refreshed) };
}

// ── Peso sugerido por PR (estimación de 1RM, fórmula de Epley) ──
// No se hacen tests de máximos (peligrosos para principiantes): el 1RM se ESTIMA
// desde cualquier serie registrada (kg × reps). Epley: 1RM ≈ kg·(1 + reps/30).
// Confiable hasta ~12-15 reps; fuera de ese rango devolvemos null (mejor no sugerir
// que sugerir mal). Es una guía: el coach y la sensación del asesorado mandan.
function estimate1RM(kg, reps) {
  kg = parseFloat(kg); reps = parseInt(reps);
  if (!kg || kg <= 0 || !reps || reps < 1 || reps > 15) return null;
  if (reps === 1) return kg;
  return kg * (1 + reps / 30);
}

// ══════════════════════════════════════════════════════════════════════
// LA BARRA (v681) — ver docs/plan-barra-rir.md
// ──────────────────────────────────────────────────────────────────────
// Se anotan los DISCOS y la app sabe cuánto pesa la barra. Medido el 28-sep-2026 sobre el
// respaldo: 9 de las 15 personas que usan barra anotan SOLO los discos (el PO incluido, barra
// de 20; el hip thrust de Andrea, 15), con remos «de 5 kg» que pesan menos que la barra vacía.
// Pedir el TOTAL partiría el historial en dos: el primer día saldría un récord falso de +20.
// Así que la barra se SUMA donde hace falta el peso real (el 1RM estimado) y NO en el volumen,
// los récords, el peso sugerido ni el detector de estancamiento: meterla ahí de golpe fabrica
// un salto el día del cambio. La lista es de Coach Pro (veredicto del 28-sep, en el plan):
// «ninguna» = la carga es la pila de la polea, una mancuerna, el cuerpo, o un extremo ANCLADO
// (landmine, remo en T): sumarle 20 kg a una palanca inventaría un 1RM. Smith/multipower = 0,
// porque cada máquina tiene su contrapeso; la persona lo ajusta.
const BAR_KG = { olimpica: 20, z: 10, hexagonal: 25, smith: 0 };
const BAR_DEFAULTS = {
  e1: 'olimpica', e110: 'olimpica', e5: 'olimpica', e34: 'olimpica', e50: 'olimpica', e7: 'olimpica',
  e9: 'olimpica', e13: 'olimpica', e14: 'olimpica', e42: 'olimpica', e46: 'olimpica', e68: 'olimpica',
  e69: 'olimpica', e127: 'olimpica', e139: 'olimpica', e140: 'olimpica', e206: 'olimpica', e215: 'olimpica',
  e222: 'olimpica', e246: 'olimpica', e247: 'olimpica', e265: 'olimpica', e268: 'olimpica', e275: 'olimpica',
  e308: 'olimpica', e309: 'olimpica', e313: 'olimpica', e334: 'olimpica', e335: 'olimpica', e350: 'olimpica',
  e12: 'z', e266: 'z', e280: 'z', e296: 'z',
  e338: 'hexagonal',
  e33: 'smith', e242: 'smith', e243: 'smith', e244: 'smith', e245: 'smith', e251: 'smith', e290: 'smith',
  e291: 'smith', e320: 'smith', e342: 'smith', e353: 'smith',
};
// Las opciones del selector salen del ejercicio (la hexagonal pesa 25: una lista fija de cuatro
// no la dejaría confirmar — riesgo que marcó Coach Pro). De mayor a menor, «sin barra» al final.
const BAR_CHOICES_BASE = [20, 15, 10, 0];

// ¿Cuánto pesa la barra de este ejercicio según el catálogo? `null` = no lleva barra.
function barDefaultKg(ex) {
  const id = ex && ex.id != null ? String(ex.id) : '';
  const cat = Object.prototype.hasOwnProperty.call(BAR_DEFAULTS, id) ? BAR_DEFAULTS[id] : null;
  return cat == null ? null : BAR_KG[cat];
}
function barChoices(ex) {
  const def = barDefaultKg(ex);
  if (def == null) return [];
  return [...new Set([def, ...BAR_CHOICES_BASE])].sort((a, b) => b - a);
}
// Un peso de barra válido: número finito entre 0 y 50 (sin eso, `null`).
function _barNum(v) {
  if (v === '' || v == null || typeof v === 'boolean') return null;
  const n = Number(v);
  return isFinite(n) && n >= 0 && n <= 50 ? n : null;
}
// v714 · Lo que dice debajo de la casilla del peso: los discos anotados MÁS la barra elegida
// («60» con barra de 15 → «75 kg con barra»). Pedido del PO el 19-oct: el rótulo «DISCOS» confundía;
// eligió que la casilla diga KG como en todo lo demás y que el total se vea al escribir. PURA.
// '' cuando no hay qué sumar: sin barra (o de 0), o sin un número anotado. Acepta la coma decimal.
function barTotalLabel(kg, bar) {
  const b = _barNum(bar);
  if (b == null || b <= 0) return '';
  if (kg == null || typeof kg === 'boolean') return '';
  const s = String(kg).trim();
  if (!s) return '';   // Number('') es 0: sin esto, la casilla VACÍA diría «20 kg con barra»
  const n = Number(s.replace(',', '.'));
  if (!isFinite(n) || n < 0) return '';
  return fmtMiles(n + b) + ' kg con barra';
}
// ¿Qué barra usa ESTA persona en ESTE ejercicio? PURA. La última `bar` que dejó anotada en su
// historial para ese ejercicio —por IDENTIDAD, no por nombre (v585: un ejercicio renombrado es el
// mismo)—; si nunca la anotó, la del catálogo. `null` si el ejercicio no lleva barra.
// El historial puede venir en cualquier orden: manda la fecha.
// v686 · `idtOpt` (opcional): la identidad YA calculada sobre ESE historial. Quien pregunta por varios
// ejercicios del mismo historial (el guardado de cada serie) la arma una vez y la pasa: sin eso se
// reconstruía entera una vez POR ejercicio con barra, en cada toque (R16 #5, costo de v681).
// v694 · `opts.soloConfirmada`: solo la barra que la persona ELIGIÓ (null si nunca). Sin opción, manda la
// última confirmada; si no hay, la última guardada; si no, la del catálogo (es lo que se le PROPONE).
function exerciseBarKg(history, ex, idtOpt, opts) {
  const idt = (idtOpt && typeof idtOpt.keyOf === 'function') ? idtOpt : exerciseIdentity(history || []);
  const key = idt.keyOf(ex || {});
  // Sin id propio, el puente nombre→id de la identidad dice qué ejercicio del catálogo es.
  const id = ex && ex.id ? String(ex.id) : (/^e\d+$/.test(key) ? key : '');
  const def = barDefaultKg({ id });
  if (def == null) return null;
  let best = null, bt = -Infinity, conf = null, ct = -Infinity;
  (history || []).forEach(s => {
    const t = new Date(s && s.date).getTime();
    ((s && s.exercises) || []).forEach(x => {
      if (!x || idt.keyOf(x) !== key) return;
      const b = _barNum(x.bar);
      if (b == null) return;
      const tt = isNaN(t) ? -Infinity : t;   // sin fecha: cuenta, pero pierde contra cualquiera con fecha
      if (best == null || tt > bt) { best = b; bt = tt; }
      if (barConfirmed(x, def) && (conf == null || tt > ct)) { conf = b; ct = tt; }
    });
  });
  if (opts && opts.soloConfirmada) return conf;
  return conf != null ? conf : (best != null ? best : def);
}
// ── v694 · ¿La persona ELIGIÓ esta barra, o es la del catálogo que se guardó sola? (R17 A2, decisión del PO)
// De v681 a v693 cada sesión guardaba una barra aunque nadie la tocara (la del catálogo, casi siempre 20),
// y el «1RM est. con barra» sumaba esos 20 kg a quien pudo haber usado una barra liviana: 16 récords de
// 11 personas salían 2,6-3,2 veces lo anotado. Desde v694 la elección de ese día viaja como `barOk`.
// Lo viejo, sin `barOk`: una barra DISTINTA a la del catálogo solo pudo salir de un toque (cuenta); una
// igual a la del catálogo no se distingue de «nadie la tocó» (no cuenta).
function barConfirmed(x, def) {
  if (!x) return false;
  const b = _barNum(x.bar);
  if (b == null) return false;
  if (x.barOk === true) return true;
  return def != null && b !== def;
}
// La barra CONFIRMADA del día de un récord (`fecha`), o null. Para el 1RM del récord: cada récord suma la
// barra con la que se hizo, no la de hoy (antes se recalculaban todos con la más reciente). Si ese día no
// la confirmó, el 1RM es de lo anotado. Busca la sesión de ese ejercicio más cercana a `fecha` (±36 h: un
// récord se estampa en la hora de la serie, la sesión en la de su comienzo).
function recordBarKg(history, ex, fecha, idtOpt) {
  const tRec = new Date(fecha).getTime();
  if (isNaN(tRec)) return null;
  const idt = (idtOpt && typeof idtOpt.keyOf === 'function') ? idtOpt : exerciseIdentity(history || []);
  const key = idt.keyOf(ex || {});
  const id = ex && ex.id ? String(ex.id) : (/^e\d+$/.test(key) ? key : '');
  const def = barDefaultKg({ id });
  if (def == null) return null;
  let mejor = null, dist = Infinity;
  (history || []).forEach(s => {
    const t = new Date(s && s.date).getTime();
    if (isNaN(t) || Math.abs(t - tRec) > 36 * 3600 * 1000) return;
    ((s && s.exercises) || []).forEach(x => {
      if (!x || idt.keyOf(x) !== key) return;
      const d = Math.abs(t - tRec);
      if (d < dist) { dist = d; mejor = x; }
    });
  });
  return (mejor && barConfirmed(mejor, def)) ? _barNum(mejor.bar) : null;
}
// La elección del día se guarda como «<id del ejercicio>|<kg>» en `barra_<rid>_<ei>`: si el plan
// cambia y en ese índice queda OTRO ejercicio, la barra vieja no se le pega (clase de v538).
function barSessionEncode(ex, kg) {
  const n = _barNum(kg);
  return n == null || !ex || !ex.id ? '' : String(ex.id) + '|' + n;
}
function barSessionValue(raw, ex) {
  if (typeof raw !== 'string' || !ex || !ex.id) return null;
  const i = raw.lastIndexOf('|');
  if (i <= 0 || raw.slice(0, i) !== String(ex.id)) return null;
  return _barNum(raw.slice(i + 1));
}

// ══════════════════════════════════════════════════════════════════════
// LA PANTALLA DE CARGA (v683) — R16, docs/auditoria-velocidad-2026-09-28/README.md
// ──────────────────────────────────────────────────────────────────────
// Hasta v682 la marca se quedaba 2,8-3,2 s A PROPÓSITO («+1 s», 8-jun) y la app esperaba DETRÁS sin
// hacer nada: el 54 % de cada apertura. Y como se quitaba ANTES de restaurar la sesión, quien ya había
// entrado veía un instante el LOGIN (con su video arrancando) antes de su plan. Decisión del PO
// (28-sep): *«1 segundo la marca está bien»*. Ahora la app arranca mientras se ve la marca, y la marca
// se va cuando la app ya sabe qué pantalla mostrar — nunca antes de 1 s, nunca después del tope (una
// red colgada no la deja pegada; la red de 12 s de index.html sigue debajo por si todo falla).
const SPLASH_MIN_MS = 1000;
const SPLASH_MAX_MS = 4000;
// ¿Cuánto falta para poder quitar la marca? `shownAt` = cuándo apareció (performance.now()).
function splashHideDelay(nowMs, shownAtMs) {
  const now = Number(nowMs), at = Number(shownAtMs);
  if (!isFinite(now)) return 0;
  const visto = now - (isFinite(at) ? at : 0);
  return Math.max(0, Math.min(SPLASH_MIN_MS, SPLASH_MIN_MS - visto));
}
// ¿Cuándo salta el tope, contado desde ahora?
function splashCapDelay(nowMs, shownAtMs) {
  const now = Number(nowMs), at = Number(shownAtMs);
  if (!isFinite(now)) return 0;
  return Math.max(0, SPLASH_MAX_MS - (now - (isFinite(at) ? at : 0)));
}

// ══════════════════════════════════════════════════════════════════════
// ENTRAR CON LA SESIÓN GUARDADA AUNQUE LA RED NO CONTESTE (v688)
// ──────────────────────────────────────────────────────────────────────
// 🔴 Reproducido el 29-sep (`_verify-red-colgada`): con la sesión guardada y SIN red, quien abría la
//    app más de una hora después de usarla veía EL LOGIN. El token de acceso dura una hora; al
//    vencer, la librería intenta renovarlo, sin red no puede, y `getSession()` responde «no hay
//    sesión» aunque la sesión siga guardada. Con la sesión fresca (lo que midió septiembre) sí
//    entraba: por eso el reporte de Carla («necesito internet para entrar») no se reproducía.
//    Con la WiFi colgada pasaba lo mismo con cualquier sesión: el arranque esperaba a la nube sin
//    límite y a los 12 s la red de seguridad mostraba el login.
// Lo que decide es esto: con respuesta de la nube, manda la nube. Sin ella, se entra con la sesión
//    guardada SOLO si hay copia local de los datos de esa persona (si no, un primer ingreso en un
//    teléfono nuevo se tomaría por «persona sin datos») y SOLO si la librería no la borró mientras
//    tanto — si la borró, es que la sesión ya no vale (contraseña cambiada, cerrada en otro lado).
// Cuánto se espera a la nube al arrancar, si hay copia local. Tiene que acabar ANTES de que se retire
// la marca de carga (SPLASH_MAX_MS, 4 s): si no, el login se ve un instante antes de su pantalla —
// medido con 4 s, lo veía. En 4G lenta la carga de su fila cabe de sobra (el arranque ENTERO tardaba
// 3,7 s en R16), y si alguna vez no cabe, entra con su copia: no es un error, es la de ayer.
const BOOT_NET_MS = 3000;
// Sin conexión de verdad (`navigator.onLine === false`) no hay nada que esperar: la librería
// reintenta renovar el token con pausas y tardaría hasta el tope sin poder lograrlo.
function bootNetWait(online) { return online === false ? 0 : BOOT_NET_MS; }
// Una promesa con tope: si no resolvió en `ms`, devuelve `siVence`. No cancela la original.
function conTope(promesa, ms, siVence) {
  let t = null;
  const tope = new Promise(r => { t = setTimeout(() => r(siVence), ms); });
  return Promise.race([Promise.resolve(promesa), tope]).finally(() => clearTimeout(t));
}
// r = { session: lo que respondió la librería (o nada si se venció el tope), antes/despues: el usuario de la
//       sesión guardada leída antes y después de preguntar, respaldo: ¿hay copia local de sus datos? }
// → { user, sinRed } para entrar, o null para ir al login.
function bootAuthDecision(r) {
  r = r || {};
  if (r.session && r.session.user) return { user: r.session.user, sinRed: false };
  if (!r.respaldo || !r.antes || !r.antes.id) return null;
  if (!r.despues || r.despues.id !== r.antes.id) return null;
  return { user: r.despues, sinRed: true };
}
// v693 · ¿El SERVIDOR cerró la sesión guardada? (contraseña cambiada, cuenta borrada, «cerrar en todos»).
// R17 A1: la app lo trataba igual que «no hay red» — entraba con la copia, no subía nada y no decía nada.
// Se distingue así: había sesión guardada ANTES de preguntar, la nube CONTESTÓ (no se venció el tope) y
// DESPUÉS la sesión ya no está. La librería la borra solo cuando el servidor la rechaza; sin red o con un
// error de red la CONSERVA para reintentar — por eso «sin red» nunca da true aquí.
// r = { antes: usuario guardado antes, contesto: ¿la nube respondió?, despues: usuario guardado después }
function authClosedByServer(r) {
  r = r || {};
  return !!(r.antes && r.antes.id && r.contesto && !(r.despues && r.despues.id));
}

// ══════════════════════════════════════════════════════════════════════
// EL AVISO DE SALTO (v689) — punto 3 del lote de progresión, docs/plan-barra-rir.md
// ──────────────────────────────────────────────────────────────────────
// Cuando el peso de un ejercicio se duplica o cae a la mitad respecto de la sesión anterior, casi
// siempre NO es progreso: es otra máquina, las dos mancuernas sumadas, o un dedo (42,5 → 4,5).
// Medido (respaldo del 28-sep, 1.776 pares de sesiones persona × ejercicio): 80 saltos en 10 personas.
// Para la curva de cada asesorado (punto 4) eso es suciedad, y solo la persona sabe cuál de las tres.
// Umbrales aprobados por Coach Pro (29-sep): ≤55 % o ≥180 % Y al menos 15 kg de diferencia (sin el
// piso, una mancuerna de 5 → 2,5 kg saltaría). Una semana de descarga (−10/15 %) nunca llega.
const JUMP_LOW = 0.55, JUMP_HIGH = 1.8, JUMP_MIN_KG = 15, JUMP_WINDOW_DAYS = 90;

// El tope (la serie más pesada HECHA) de la sesión anterior de ese ejercicio, por IDENTIDAD (v585).
// `opts.excludeSessionId` = la sesión en curso (se guarda serie a serie y no es «la anterior»).
// Más de JUMP_WINDOW_DAYS atrás no hay con qué comparar: quien vuelve de un receso no es un salto.
function jumpPrevTop(history, ex, opts) {
  opts = opts || {};
  const now = Number(opts.now) || Date.now();
  const idt = (opts.idt && typeof opts.idt.keyOf === 'function') ? opts.idt : exerciseIdentity(history || []);
  const key = idt.keyOf(ex || {});
  let best = null;
  (history || []).forEach(s => {
    if (!s || !s.date) return;
    if (opts.excludeSessionId && s.sessionId === opts.excludeSessionId) return;
    const t = new Date(s.date).getTime();
    if (isNaN(t) || t > now || now - t > JUMP_WINDOW_DAYS * 864e5) return;
    (s.exercises || []).forEach(x => {
      if (!x || idt.keyOf(x) !== key) return;
      let top = 0;
      (x.sets || []).forEach(st => { if (!st || !st.done) return; const k = parseFloat(st.kg); if (isFinite(k) && k > top) top = k; });
      if (top > 0 && (!best || t > best.t)) best = { kg: top, t };
    });
  });
  return best ? { kg: best.kg, date: new Date(best.t).toISOString() } : null;
}
// ¿Es un salto? 'sube' | 'baja' | null. `dir` limita a una sola dirección: la SUBIDA se pregunta al
// teclear el peso; la BAJADA solo al cerrar el ejercicio y con el tope del día — medido, preguntarla
// serie a serie cazaba 9 RAMPAS (una primera serie liviana) sobre 41 bajadas de verdad.
function jumpCheck(prevKg, kg, dir) {
  const p = Number(prevKg), k = Number(kg);
  if (!(p > 0) || !(k > 0)) return null;
  if (dir !== 'baja' && k / p >= JUMP_HIGH && k - p >= JUMP_MIN_KG) return 'sube';
  if (dir !== 'sube' && k / p <= JUMP_LOW && p - k >= JUMP_MIN_KG) return 'baja';
  return null;
}
// ¿Con qué se hace? Decide QUÉ se pregunta (Sofía: «¿son las dos mancuernas?» no tiene sentido en
// una prensa). 'barra' | 'mancuerna' | 'maquina' | null. Por el NOMBRE DEL CATÁLOGO (el de la rutina
// puede estar renombrado, v546) y el de la rutina. `null` = no hay pregunta escrita para ese
// implemento (bandas, pesa rusa, disco, trineo, objetos de casa…): medido, 7 de 80 saltos, y NO se
// pregunta — preguntarle por mancuernas a quien hace sentadilla sumo con UNA sería peor que callar.
const _JUMP_MAQ_RE = /maquina|polea|cable|prensa|hack|pendular|contractora|jalon|pec deck/;
function jumpImplement(ex, lib) {
  if (!ex) return null;
  const nn = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const canon = (Array.isArray(lib) ? lib : []).find(x => x && ex.id != null && x.id === ex.id);
  const nombres = nn((canon && canon.name) || '') + ' | ' + nn(ex.name);
  if (/smith|multipower/.test(nombres)) return 'maquina';   // lleva barra, pero cada máquina pesa distinto
  if (barDefaultKg(canon || ex) != null) return 'barra';
  if (/mancuerna/.test(nombres)) return 'mancuerna';
  if (_JUMP_MAQ_RE.test(nombres)) return 'maquina';
  return null;
}
// El texto (Sofía, 29-sep): sin emoji, tutea, cabe en dos líneas a 360 px. «Lo corrijo» es igual en las
// tres; el sí ECOA lo que se preguntó (no se le dice «es otra máquina» a quien respondió por una barra).
const JUMP_TEXTS = {
  mancuerna: { q: '¿Son las dos mancuernas?', si: 'Sí, las dos' },
  maquina: { q: '¿Cambiaste de máquina?', si: 'Es otra máquina' },
  barra: { q: '¿Cambiaste de barra?', si: 'Es otra barra' },
};
const JUMP_FIX = 'Lo corrijo';
function jumpText(impl, prevKg) {
  const t = JUMP_TEXTS[impl];
  if (!t || !(Number(prevKg) > 0)) return null;
  return { lead: 'La vez pasada anotaste ' + fmtMiles(prevKg) + ' kg aquí.', q: t.q, si: t.si, no: JUMP_FIX };
}
// La respuesta del día vive en `salto_<rid>_<ei>` = «<id del ejercicio>|<estado>|<kg anterior>|<serie>».
// Con el id DENTRO (clase de v681): si el plan cambia y en ese índice queda otro ejercicio, no se le pega.
// Estados: 'pregunta' (sin responder) · 'corte' (dijo que sí: punto de partida nuevo) · 'visto' (lo corrige).
const JUMP_ESTADOS = ['pregunta', 'corte', 'visto'];
function jumpSessionEncode(ex, estado, prevKg, si) {
  if (!ex || ex.id == null || String(ex.id).indexOf('|') >= 0 || JUMP_ESTADOS.indexOf(estado) < 0) return '';
  const p = Number(prevKg), s = parseInt(si, 10);
  return String(ex.id) + '|' + estado + '|' + (p > 0 ? p : '') + '|' + (s >= 0 ? s : '');
}
function jumpSessionValue(raw, ex) {
  if (typeof raw !== 'string' || !ex || ex.id == null) return null;
  const p = raw.split('|');
  if (p.length !== 4 || p[0] !== String(ex.id) || JUMP_ESTADOS.indexOf(p[1]) < 0) return null;
  const kg = Number(p[2]), si = parseInt(p[3], 10);
  return { estado: p[1], prevKg: kg > 0 ? kg : null, si: si >= 0 ? si : null };
}

// ══════════════════════════════════════════════════════════════════════
// LAS REPS EN RESERVA (v682) — ver docs/plan-barra-rir.md
// ──────────────────────────────────────────────────────────────────────
// «¿Cuántas más te salían?» en la ÚLTIMA serie de cada ejercicio de peso, un toque y opcional (la
// sensación de la sesión se llena en 60 de 550 sesiones: más fricción = cero dato). Veredicto de
// Coach Pro (28-sep): escala 0·1·2·3+, donde 3 = «3 O MÁS» — jamás «3 exactas» en ninguna pantalla.
// HOY es solo dato que se junta para la curva: NINGUNA regla lo lee. Si algún día entra al índice de
// rendimiento, una serie SIN dato es DESCONOCIDA, nunca 0 (0 es una respuesta: «no salía ni una»).
const RIR_CHOICES = [0, 1, 2, 3];
function rirValue(v) {
  if (v === '' || v == null || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 3 ? n : null;
}
function rirLabel(n) { n = rirValue(n); return n == null ? '' : (n === 3 ? '3+' : String(n)); }
// Lo que dice el historial bajo la serie (lo leen la persona Y su coach: sin «tú» ni «le»).
function rirHistText(n) {
  n = rirValue(n);
  if (n == null) return '';
  return n === 0 ? 'sin reserva' : n === 1 ? 'sobraba 1' : n === 2 ? 'sobraban 2' : 'sobraban 3+';
}
// Inversa de Epley: peso para un objetivo de reps, con factor conservador (default
// 0.95 — es sugerencia de trabajo, no reto) y redondeo a discos reales (step 2.5kg).
function suggestLoad(e1rm, targetReps, opts) {
  opts = opts || {};
  e1rm = parseFloat(e1rm); targetReps = parseInt(targetReps);
  if (!e1rm || e1rm <= 0 || !targetReps || targetReps < 1 || targetReps > 15) return null;
  const base = targetReps === 1 ? e1rm : e1rm / (1 + targetReps / 30);
  const raw = base * (opts.factor != null ? opts.factor : 0.95);
  const step = opts.step || 2.5;
  const kg = Math.round(raw / step) * step;
  return kg > 0 ? kg : null;
}
// ── Escalón de carga cuando el catálogo NO sabe el equipo: el salto más pequeño ──
// 🔴 Un paso fijo de 2,5 kg es +100% sobre una mancuerna de 2,5 kg: bajo 10 kg el salto es de 1 kg.
// v752: ya no crece con el peso (antes +5 desde 30 kg): la regla es «el salto más pequeño».
function loadStep(kg) {
  kg = parseFloat(kg) || 0;
  return kg < 10 ? 1 : 2.5;
}
// Lleva un peso a la rejilla de cargas del equipo (barra 47,5 · mancuerna al par · máquina de 5 en 5).
function _aGrilla(kg, paso) {
  return Math.round(Math.round(kg / paso) * paso * 100) / 100;
}

// Desde un PR guardado ({val|kg, reps, unit:'kg'}) → kg de REFERENCIA para targetReps.
// Solo aplica a modalidad de peso; PRs en reps/seg/min no estiman 1RM.
// v752 · YA NO decide cuándo subir ni bajar la carga de trabajo: eso lo hace `progressionPlan`
// (doble progresión por rango, sobre las SESIONES y no sobre el récord). Esta función queda como
// referencia pura de «qué peso corresponde a este récord», y la usa la semana de descarga
// (`deloadSuggestKg`), que la topa con el propio récord.
// 🔴 Historia que no se debe repetir (bucle cerrado, 2026-08-03): estimar el 1RM desde el récord y
// devolver el 95% para ESAS MISMAS repeticiones da exactamente el peso que la persona ya levanta.
// Por eso, si el récord ya cumple las reps objetivo, la referencia es el propio récord.
function suggestFromPR(pr, targetReps, opts) {
  if (!pr || (pr.unit || 'kg') !== 'kg') return null;
  const kg = parseFloat(pr.val != null ? pr.val : pr.kg);
  if (!(kg > 0)) return null;
  const reps = parseInt(pr.reps) || 1;
  const tgt = parseInt(targetReps) || 10;
  if (reps >= tgt) return kg;
  // El récord es a MENOS reps que el objetivo → sí hay que estimar (más reps = menos peso).
  const e1 = estimate1RM(kg, Math.min(reps, 15));
  return e1 ? suggestLoad(e1, tgt, opts) : null;
}

// ══════════════════════════════════════════════════════════════════════════════════════════
// LA DOBLE PROGRESIÓN POR RANGO (v752) — regla APROBADA por el PO el 16-nov-2026
// («Regla aprobada y escribe tú los rangos según tu regla»). Estudio y números en
// DOCUMENTOS/investigacion-progresion-2026-11-16.md.
// ──────────────────────────────────────────────────────────────────────────────────────────
// Antes cada ejercicio tenía UN número de repeticiones y, tras 3 sesiones cumpliéndolo, la app subía
// el peso un escalón: quien iba 50×8→9→10→12 y quien se quedaba en 50×8 recibían lo mismo, y quien
// no llegaba al número recibía una rebaja por Epley («meta 10, hiciste 8 → baja a 45»).
// Ahora:
//  1. Cada ejercicio tiene un RANGO. La rutina guarda UN número, que es el TOPE; el mínimo se
//     DERIVA al leerla (`repRangeOf`: tope × 2/3). Las rutinas viejas no se reescriben.
//  2. Cada sesión: mismo peso y +1 rep a la serie más floja, sin pasar el tope.
//  3. Sube cuando todas las series llegan al tope en 2 sesiones seguidas, O cuando en 1 sola
//     sesión la última serie pasa el tope por 2 o más.
//  4. Sube el salto más chico del equipo, y arranca con las reps que da Epley. Si esas reps caen
//     por debajo del mínimo del rango, NO sube: sigue sumando reps (tope duro 30) y avisa al COACH.
//  5. Una serie corta no baja nada: solo baja si la MEJOR serie queda bajo el mínimo en 2 sesiones
//     seguidas.
// SIN RIR NI RPE (v682: son solo dato). Este bloque no los lee.
// ══════════════════════════════════════════════════════════════════════════════════════════
const PROG_HARD_CAP_REPS = 30;     // más reps que esto con un peso no es progresar: es otro ejercicio
const PROG_AVISO_REPS_SOBRE_TOPE = 5;   // el aviso de «salto grande» (solo del coach) sale con 5+ reps por encima del tope sin poder subir
const PROG_RAISE_OVER_REPS = 2;    // la última serie pasa el tope por tanto → sube en UNA sesión
// «2 sesiones seguidas» (subir y bajar) vive en la forma de `progressionPlan`: mira la sesión de hoy
// y la anterior. Subir ese número exige reescribir la función, no mover una constante.

// Rango desde el TOPE (lo que la rutina guarda). round(tope × 2/3): 12→8-12, 15→10-15, 6→4-6, 10→7-10, 20→13-20.
function repRangeFromTope(tope) {
  const max = parseInt(tope);
  if (!(max >= 1) || max > 200) return null;
  return { min: Math.max(1, Math.round(max * 2 / 3)), max: max };
}
// El rango de un ejercicio de la rutina. Casi siempre sale de UN número (el tope); si alguna vez una
// rutina trae «8-12» escrito, se respeta tal cual.
// `piso` (opcional) = las repeticiones mínimas que una condición de salud exige (presión, abdomen o piso
// pélvico, embarazo: 8). El rango NUNCA baja de ahí: el mínimo es max(⅔ del tope, piso) y, si el tope no
// deja margen sobre el piso, el tope sube (piso 8 → 8-12).
function repRangeOf(ex, piso) {
  if (!ex) return null;
  const r = ex.reps;
  let rg = null;
  if (typeof r === 'string') {
    const m = /^\s*(\d+)\s*[-–]\s*(\d+)\s*$/.exec(r);
    if (m) {
      const lo = parseInt(m[1]), hi = parseInt(m[2]);
      if (lo >= 1 && hi >= lo && hi <= 200) rg = { min: lo, max: hi };
    }
  }
  if (!rg) {
    // Rutinas GENERADAS: guardan el mínimo EXACTO de la tabla (`repsMin`) junto al tope que lo acompañaba. Si
    // el coach cambió el tope después, el mínimo guardado ya no vale y se deriva (⅔ del tope), como en las
    // plantillas del coach y las rutinas viejas.
    const tope = parseInt(r);
    const rm = parseInt(ex.repsMin);
    if (rm >= 1 && rm < tope && parseInt(ex.repsMinDeTope) === tope) rg = { min: rm, max: tope };
    else rg = repRangeFromTope(r);
  }
  const f = parseInt(piso) || 0;
  if (rg && f > 0 && rg.min < f) {
    rg = { min: f, max: rg.max <= f ? Math.ceil(f * 1.5) : rg.max };
  }
  return rg;
}
// El piso de repeticiones de ESTA persona (0 si ninguna condición lo pide). Misma lista que el generador.
function repsFloorOf(client, nowTs) {
  const lim = limitationsFor(client || {}, nowTs != null ? nowTs : Date.now());
  return (lim.keys || []).some(z => GEN_MIN_REPS8_KEYS.indexOf(z) >= 0) ? 8 : 0;
}

// El TIPO de ejercicio para elegir su rango: 'compuesto' | 'aislado' | 'chico' (laterales, pantorrilla,
// abdomen) | null (cardio, isométrico, HIIT, movilidad: no cuentan repeticiones de fuerza).
// Sale de lo que el catálogo ya dice: `type` (Compuesto/Aislamiento/…), `muscle` y el nombre.
// 🔎 Funcional y Bodyweight (que no son «Aislamiento») cuentan como compuestos: son movimientos de varias
// articulaciones. Un ejercicio sin tipo cuenta como compuesto.
function repTierOf(ex) {
  if (!ex) return null;
  if (_genKeepNatural(ex) || ex.type === 'Movilidad') return null;
  const nombre = _norm(ex.name || '');
  if (ex.muscle === 'core') return 'chico';
  if (/pantorrilla/.test(_norm(ex.muscleLabel || '')) || /elevacion(es)? de talones|pantorrilla|gemelo/.test(nombre)) return 'chico';
  if (ex.muscle === 'hombros' && /elevacion(es)? lateral/.test(nombre)) return 'chico';
  if (ex.type === 'Aislamiento') return 'aislado';
  return 'compuesto';
}

// Los rangos de las rutinas GENERADAS, por objetivo y tipo de ejercicio. La rutina guarda el TOPE.
const GEN_REPS_RANGOS = {
  fuerza:      { compuesto: [4, 6],   aislado: [8, 12],  chico: [10, 15] },
  masa:        { compuesto: [8, 12],  aislado: [10, 15], chico: [12, 20] },   // Ganar masa y Recomposición
  grasa:       { compuesto: [10, 15], aislado: [12, 15], chico: [15, 20] },   // Perder grasa y Salud general
  resistencia: { compuesto: [15, 20], aislado: [15, 20], chico: [15, 25] },
};
// Las repeticiones (el TOPE del rango) con que nace un ejercicio generado.
function genRepsFor(scheme, ex) {
  const tier = scheme && scheme.repsRangos ? repTierOf(ex) : null;
  const tope = tier ? scheme.repsRangos[tier][1] : scheme.repsN;
  return Math.max(tope, (scheme && scheme.repsFloor) || 0);
}
// El MÍNIMO exacto de la tabla para ese ejercicio (o null si no aplica: adaptación, cardio, isométrico).
function genRepsMinFor(scheme, ex) {
  const tier = scheme && scheme.repsRangos ? repTierOf(ex) : null;
  return tier ? scheme.repsRangos[tier][0] : null;
}

// El salto de peso MÁS CHICO que permite el equipo, según lo que el catálogo sabe del ejercicio:
// barra con discos 2,5 kg · mancuerna 2 kg (por mancuerna) · máquina de placas o polea 5 kg.
// `null` si el catálogo no lo dice: ahí manda `loadStep` (proporcional al peso, 1 kg bajo 10 kg).
function exerciseStepKg(ex) {
  if (!ex) return null;
  const nombre = _norm(ex.name || '');
  if (barDefaultKg(ex) != null || /\bbarra\b|\bdiscos?\b/.test(nombre)) return 2.5;
  if (/pesa rusa|kettlebell/.test(nombre)) return 4;
  if (/mancuerna|zottman/.test(nombre)) return 2;
  if (/maquina|polea|cable|prensa|jalon|multipower|peck|contractora|hack|palanca/.test(nombre)) return 5;
  const desc = _norm((ex.desc || '') + ' ' + (ex.descSimple || ''));
  if (/mancuerna/.test(desc)) return 2;
  if (/polea|maquina|cable/.test(desc)) return 5;
  return null;
}

// Epley sin tope de repeticiones: aquí las reps pueden pasar de 15 (la regla las deja llegar a 30).
function _epley(kg, reps) { return kg * (1 + reps / 30); }
function _kgTxt(kg) { return fmtMiles(Math.round(kg * 100) / 100); }

// ¿Máquina ASISTIDA? Ahí el número es la AYUDA: subir de nivel es QUITAR ayuda y bajar es ponerle más.
function _esAsistida(ex) {
  return !!ex && (ex.id === 'e225' || ex.id === 'e231' || /asistid/.test(_norm(ex.name || '')));
}
// Rejilla del equipo: hacia abajo (lo que se puede cargar sin pasarse) y hacia arriba.
function _pisoGrilla(kg, paso) { return Math.round(Math.floor(kg / paso + 1e-9) * paso * 100) / 100; }
function _techoGrilla(kg, paso) { return Math.round(Math.ceil(kg / paso - 1e-9) * paso * 100) / 100; }

// progressionPlan(history, ex, opts) → qué hacer HOY con ese ejercicio. PURA.
//   history: sesiones de la persona (en cualquier orden; manda la fecha). ex: el ejercicio de la rutina
//   ({id, name, sets, reps = TOPE, repsMin?, …}). opts.pr: récord, solo para cuando no hay sesiones con carga.
//   opts.piso: repeticiones mínimas que exige una condición de salud (`repsFloorOf`).
// → null si no hay con qué hablar · {
//     estado: 'sube'|'baja'|'repite', kg, reps (meta o reps de arranque), rango:{min,max},
//     hechas (reps de la última sesión con ese peso, por serie), texto (lo que lee la persona),
//     saltoGrande (true → el aviso es del COACH), avisoCoach (texto) }
function progressionPlan(history, ex, opts) {
  opts = opts || {};
  const rango = repRangeOf(ex, opts.piso);
  if (!rango) return null;
  const exKey = String((ex && (ex.id != null && ex.id !== '' ? ex.id : ex.name)) || '');
  if (!exKey) return null;
  const mismo = e => e && (String(e.id || '') === exKey || String(e.name || '') === exKey);
  const unidad = repsUnitOf(ex), uno = unidad.replace(/s$/, '');
  const rangoTxt = rango.min + '-' + rango.max;
  const asistida = _esAsistida(ex);
  const ses = (Array.isArray(history) ? history : []).filter(s => s && s.date && isFinite(new Date(s.date).getTime()))
    .map(s => ({ s, t: new Date(s.date).getTime() })).sort((a, b) => a.t - b.t);
  // Un DÍA = un entrenamiento (dos entradas del mismo día son el mismo; misma regla de v529).
  const crudos = [], porDia = {};
  ses.forEach(({ s }) => {
    const dia = String(s.date).slice(0, 10);
    (Array.isArray(s.exercises) ? s.exercises : []).forEach(e => {
      if (!mismo(e)) return;
      (Array.isArray(e.sets) ? e.sets : []).forEach(st => {
        if (!st || !st.done) return;
        const kg = parseFloat(st.kg), reps = parseFloat(st.reps);
        if (!(kg > 0) || !(reps > 0)) return;
        if (!porDia[dia]) { porDia[dia] = { sets: [], descarga: false, dolor: false }; crudos.push(porDia[dia]); }
        porDia[dia].sets.push({ kg, reps });
        if (s.deload) porDia[dia].descarga = true;
        if (s.mood === 'dolor') porDia[dia].dolor = true;
      });
    });
  });
  // 🔴 La semana de DESCARGA no cuenta: ni para el peso de partida ni para «sesiones seguidas». Se reconoce
  // por la marca que el guardado le pone a la sesión (`deload`) y, en las viejas sin marca, por su peso
  // (≈ ×0,85 del día normal anterior) SOLO si una sesión posterior ya volvió al peso. La ÚLTIMA sesión nunca
  // se descarta por su peso: si la persona bajó (una molestia, un mal día), ese es su peso de hoy.
  const topDe = d => Math.max.apply(null, d.sets.map(x => x.kg));
  const diasObj = [];
  crudos.forEach((d, i) => {
    if (d.descarga) return;
    const prev = diasObj.length ? topDe(diasObj[diasObj.length - 1]) : 0;
    const t = topDe(d);
    if (prev && t <= prev * (DELOAD_LOAD_FACTOR + 0.02) && t >= prev * 0.75) {
      let sig = null;
      for (let j = i + 1; j < crudos.length && !sig; j++) if (!crudos[j].descarga) sig = crudos[j];
      if (sig && topDe(sig) >= prev * 0.95) return;
    }
    diasObj.push(d);
  });
  const dias = diasObj.map(d => d.sets);

  // Sin sesiones con carga: lo único que hay es el récord. Con una sola marca no se sube ni se repite a ciegas:
  // el peso con el que se llega al MÍNIMO del rango (Epley), hacia abajo a lo que el equipo puede cargar.
  if (!dias.length) {
    const pr = opts.pr;
    const kgPr = pr ? parseFloat(pr.val != null ? pr.val : pr.kg) : NaN;
    if (!(kgPr > 0) || (pr.unit || 'kg') !== 'kg') return null;
    let kg = kgPr;
    if (!asistida) {
      const p0 = exerciseStepKg(ex) || loadStep(kgPr);
      const calc = _pisoGrilla(_epley(kgPr, parseInt(pr.reps) || 1) / (1 + rango.min / 30), p0);
      if (calc > 0) kg = Math.min(kgPr, calc);
    }
    return { estado: 'repite', kg, reps: rango.min, rango, hechas: [], saltoGrande: false, avisoCoach: '',
      texto: `${_kgTxt(kg)} kg · rango ${rangoTxt} · hoy busca ${rango.min} ${unidad}` };
  }

  const D0 = dias[dias.length - 1], D1 = dias.length > 1 ? dias[dias.length - 2] : null;
  const W = Math.max.apply(null, D0.map(x => x.kg));
  const enPeso = d => d.filter(x => x.kg >= W - 1e-9);
  const nSeries = Math.max(1, parseInt(ex && ex.sets) || 1);   // TODAS las series de trabajo del plan
  // «Seguidas» = con el MISMO peso: una sesión más pesada que la de hoy (antes de bajar) no cuenta como segunda.
  const mismoPeso = d => !!d && Math.max.apply(null, d.map(x => x.kg)) <= W + 1e-9;
  const todasTope = d => { const a = d && mismoPeso(d) ? enPeso(d) : []; return a.length >= nSeries && a.every(x => x.reps >= rango.max); };
  const w0 = enPeso(D0);
  const hechas = w0.map(x => x.reps);
  const floja0 = Math.min.apply(null, hechas);
  const e1 = Math.max.apply(null, D0.map(x => _epley(x.kg, x.reps)));
  const paso = exerciseStepKg(ex) || loadStep(W);
  const grilla = kg => _aGrilla(kg, paso);
  const repite = (texto, meta, extra) => Object.assign({ estado: 'repite', kg: W, reps: meta, rango, hechas, saltoGrande: false, avisoCoach: '', texto }, extra || {});

  // ── ¿SUBE? ──
  const dosSeguidas = todasTope(D0) && todasTope(D1);
  // +2 en la última serie: con TODAS las series hechas y las anteriores ya en el tope.
  const pasaUltima = w0.length >= nSeries && w0[w0.length - 1].reps >= rango.max + PROG_RAISE_OVER_REPS
    && w0.slice(0, -1).every(x => x.reps >= rango.max);
  if (dosSeguidas || pasaUltima) {
    const porque = dosSeguidas ? `Hiciste ${rango.max} en todas dos veces seguidas`
      : `Tu última serie pasó el tope de ${rango.max}`;
    // Si el último entrenamiento de este ejercicio quedó con molestia, esta vez no se sube.
    if (diasObj[diasObj.length - 1].dolor) {
      return repite(`${_kgTxt(W)} kg · rango ${rangoTxt} · la última vez te molestó algo: hoy repite este peso`, Math.max(rango.min, floja0));
    }
    if (asistida) {
      // Máquina asistida: subir de nivel es QUITAR ayuda.
      const nuevo = _pisoGrilla(W - paso, paso);
      if (nuevo > 0) {
        return { estado: 'sube', kg: nuevo, reps: rango.min, rango, hechas, saltoGrande: false, avisoCoach: '',
          texto: `${porque} · hoy con ${_kgTxt(W - nuevo)} kg menos de ayuda (${_kgTxt(nuevo)} kg) × ${rango.min}` };
      }
      return repite(`${_kgTxt(W)} kg de ayuda · rango ${rangoTxt} · ya casi sin ayuda: busca 1 ${uno} más`, Math.min(rango.max, floja0 + 1));
    }
    const nuevo = grilla(W + paso);
    const arranque = Math.round(30 * (e1 / nuevo - 1));
    if (arranque >= rango.min) {
      const reps = Math.min(arranque, rango.max);
      return { estado: 'sube', kg: nuevo, reps, rango, hechas, saltoGrande: false, avisoCoach: '',
        texto: `${porque} · hoy ${_kgTxt(nuevo)} kg × ${reps}` };
    }
    // El salto es demasiado grande para este ejercicio: NO se sube. Se sigue sumando reps (tope duro 30).
    // El aviso al COACH solo sale cuando la persona ya lleva 5 o más reps por encima del tope sin poder subir.
    const meta = Math.min(PROG_HARD_CAP_REPS, floja0 + 1);
    const aviso = floja0 >= rango.max + PROG_AVISO_REPS_SOBRE_TOPE;
    return repite(floja0 >= PROG_HARD_CAP_REPS ? `${_kgTxt(W)} kg · ya llegas a ${PROG_HARD_CAP_REPS} ${unidad}: mantén ese ritmo`
      : `${_kgTxt(W)} kg · sigue sumando ${unidad}: hoy busca 1 más en la serie que más te costó`, meta, {
      saltoGrande: aviso,
      avisoCoach: aviso ? 'El salto de peso es muy grande para este ejercicio (' + _kgTxt(W) + ' → ' + _kgTxt(nuevo)
        + ' kg dejaría menos de ' + rango.min + ' repeticiones): ya va ' + (floja0 - rango.max) + ' por encima del tope; valora una mancuerna o disco intermedio, polea o unilateral.' : '' });
  }

  // ── ¿BAJA? La MEJOR serie bajo el mínimo en 2 sesiones seguidas con ese peso (una serie corta no baja nada). ──
  const bajo = d => { const a = d && mismoPeso(d) ? enPeso(d) : []; return a.length > 0 && Math.max.apply(null, a.map(x => x.reps)) < rango.min; };
  if (bajo(D0) && bajo(D1)) {
    if (asistida) {
      const kg = Math.round((W + paso) * 100) / 100;
      return { estado: 'baja', kg, reps: rango.min, rango, hechas, saltoGrande: false, avisoCoach: '',
        texto: `Hoy con ${_kgTxt(paso)} kg más de ayuda (${_kgTxt(kg)} kg) para volver a tu rango de ${rangoTxt}` };
    }
    // Siempre desde el peso ACTUAL (nunca un peso viejo del historial): Epley al mínimo del rango, hacia abajo a lo
    // que el equipo puede cargar, y acotado entre un paso por debajo del actual y el actual × 0,90.
    // El peso sugerido nunca baja del MÍNIMO del equipo (máquina o polea 5 · mancuerna 1 · pesa rusa 4 · barra y
    // desconocido un paso de 2,5). Si bajar dejaría el peso por debajo, NO se baja: se repite y avisa al coach.
    const pEq = exerciseStepKg(ex);
    const minEq = pEq === 2 ? 1 : (pEq === 4 ? 4 : (pEq === 5 ? 5 : 2.5));
    const hi = _pisoGrilla(W - paso, paso);
    if (hi < minEq - 1e-9) {
      return repite(`Repite ${_kgTxt(W)} kg · busca llegar a ${rango.min} en todas`, rango.min,
        { avisoCoach: 'No puede bajar más de peso: revisa el ejercicio.' });
    }
    const lo = Math.min(hi, _techoGrilla(W * 0.90, paso));
    let kg = Math.min(_pisoGrilla(e1 / (1 + rango.min / 30), paso), hi);
    kg = Math.max(kg, lo, Math.min(paso, hi));
    return { estado: 'baja', kg, reps: rango.min, rango, hechas, saltoGrande: false, avisoCoach: '',
      texto: `Hoy ${_kgTxt(kg)} kg para volver a tu rango de ${rangoTxt}` };
  }

  // ── REPITE: mismo peso, +1 rep a la serie más floja, sin pasar el tope. ──
  if (floja0 >= rango.max) {
    return repite(`${_kgTxt(W)} kg · rango ${rangoTxt} · repite con todas las series en ${rango.max} y la próxima subes`, rango.max);
  }
  const meta = Math.max(rango.min, floja0 + 1);
  return repite(`${_kgTxt(W)} kg · rango ${rangoTxt} · hoy busca 1 ${uno} más en la serie que más te costó`, meta);
}

// ── Calentamiento + dropset: peso derivado del peso de trabajo ──
// Calentamiento ≈ 50% del peso de trabajo; dropset ≈ 70% del peso de la última serie.
// Ambos redondean a discos reales (2.5 kg) con piso de 2.5 kg. null si no hay base.
function warmupLoad(workKg, opts) {
  opts = opts || {};
  workKg = parseFloat(workKg);
  if (!workKg || workKg <= 0) return null;
  const step = opts.step || 2.5;
  const frac = opts.frac != null ? opts.frac : 0.5;
  // Limpia el ruido de punto flotante (87.5*0.7 = 61.2499…) antes de redondear a disco,
  // para que un empate exacto (61.25) suba al disco superior y no caiga por el error FP.
  const raw = Math.round(workKg * frac * 1e6) / 1e6;
  return Math.max(step, Math.round(raw / step) * step);
}
function dropLoad(baseKg, opts) {
  return warmupLoad(baseKg, Object.assign({ frac: 0.7 }, opts || {}));
}

// ── Perfil de carga corporal: ¿conviene priorizar máquina/asistido y bajo impacto? ──
// Señales: IMC (peso/estatura²) y relación cintura-talla (RCT = cintura/estatura, el
// mismo indicador que ya usa la app). Devuelve 'high' cuando IMC≥30 (obesidad) o
// RCT≥0.60 (riesgo elevado); si no, 'normal'. Mover más masa hace el peso corporal y
// el impacto articular más exigentes, así que en 'high' el generador prefiere variantes
// guiadas y evita pliométricos. OJO: el IMC no distingue músculo de grasa — por eso la
// cintura, cuando existe, puede subir el perfil. Es una guía, no diagnóstico clínico.
function bmiFrom(weightKg, heightCm) {
  const w = parseFloat(weightKg), h = parseFloat(heightCm);
  if (!w || !h) return null;
  const m = h > 3 ? h / 100 : h; // tolera cm (168) o m (1.68)
  return w / (m * m);
}
// 🔴 `weightKg` OPCIONAL, y en producción es el que manda: `client.weight` se escribe UNA VEZ al
// dar de alta y **nadie lo vuelve a tocar**, mientras la persona sí se sigue pesando. Medido el
// 2026-08-21: 5 de las 14 personas con peso registrado tienen la ficha desfasada, y el coach
// cruzaba el umbral de IMC 30 en la vida real mientras su ficha decía 29,4 — o sea que el
// generador le habría dado el perfil de carga equivocado. Sin `weightKg` se comporta como antes
// (compatibilidad); quien lo tenga a mano DEBE pasarlo, resuelto con `nutWeightFor`.
// Mismo patrón que ya usa `bmiFrom` dentro de `nutMinorBand`.
// 🔴 v609 · LA GRASA ESTIMADA REEMPLAZA AL IMC CUANDO EXISTE. Decisión del PO (13-sep-2026), con
// el desacuerdo del equipo delante: Andrés Hyp y Coach Pro a favor (el IMC no distingue músculo de
// grasa, así que a alguien musculoso le pone el perfil duro sin motivo); **Laura en contra** —
// *«lo que decide la física del aterrizaje es la MASA TOTAL, no la composición; una tercera vía que
// desbloquee pliométricos sería un retroceso de seguridad disfrazado de personalización»*. Queda
// escrito porque es su objeción, no un detalle: si mañana alguien se lesiona aterrizando, este es
// el comentario que hay que releer.
// 🔒 Lo que la decisión NO toca, y por eso Laura queda cubierta en las dos puntas:
//    (a) la **cintura-talla** sigue subiendo el perfil por su cuenta — es masa y es distribución,
//        no composición, y alcanza a quien no tiene el cuello medido;
//    (b) el **filtro de dolor** es independiente de todo esto: a quien declara una molestia se le
//        siguen sacando los saltos aunque su perfil sea 'normal'.
// 🔒 Sin SEXO no se usa la grasa (los cortes son distintos y adivinarlo es el defecto de v604) y
//    sin dato se cae al IMC de siempre, que es la conducta anterior intacta.
const BF_LOAD_HIGH_M = 25;   // ≥25% en hombre · ≥32% en mujer → perfil de carga 'high'
const BF_LOAD_HIGH_F = 32;
function bodyLoadProfile(client, waistCm, weightKg, bfPct) {
  client = client || {};
  const bmi = bmiFrom((weightKg != null && weightKg !== '') ? weightKg : client.weight, client.height);
  const waist = parseFloat(waistCm);
  const h = parseFloat(client.height);
  const rct = (waist && h) ? waist / (h > 3 ? h : h * 100) : null; // cintura/estatura, ambos en cm
  const sexo = client.sex === 'F' ? 'F' : (client.sex === 'M' ? 'M' : null);
  const bf = parseFloat(bfPct);
  const usaBf = !!sexo && isFinite(bf) && bf >= BF_MIN_PCT && bf <= BF_MAX_PCT;
  const corte = sexo === 'F' ? BF_LOAD_HIGH_F : BF_LOAD_HIGH_M;
  // v746 · `>= 30 - 1e-9`: 76,8 kg y 1,60 m dan 29,99999999999999 en flotante y la regla dice «30 o más».
  const masa = usaBf ? (bf >= corte) : (bmi != null && bmi >= 30 - 1e-9);
  if (masa || (rct != null && rct >= 0.60)) return 'high';
  return 'normal';
}

// ¿El ejercicio se trackea sin peso (cardio/hiit/isométrico)? → conserva sets/reps de biblioteca.
function _genKeepNatural(ex) {
  return ex.muscle === 'cardio' || /cardio|hiit/i.test(ex.type || '') || ex.type === 'Isométrico';
}

// Copia enriquecida del ejercicio para la rutina (§2.6 CRÍTICO: id+icon+muscle+type siempre).
function _genMaterialize(ex, scheme) {
  const c = { ...ex };
  c.icon = ex.icon || '💪';
  if (_genKeepNatural(ex)) {
    c.sets = parseInt(ex.sets) || scheme.setsN; // reps natural (minutos/segundos/rondas)
  } else {
    c.sets = scheme.setsN;
    c.reps = genRepsFor(scheme, ex);   // v752: el TOPE del rango de ESTE ejercicio (objetivo × tipo)
    let rmin = genRepsMinFor(scheme, ex);
    if (rmin != null) rmin = Math.max(rmin, scheme.repsFloor || 0);   // el piso de las condiciones manda sobre la tabla
    if (rmin != null && rmin < c.reps) { c.repsMin = rmin; c.repsMinDeTope = c.reps; }   // y su MÍNIMO exacto de la tabla
    else { delete c.repsMin; delete c.repsMinDeTope; }
  }
  // Hornea el descanso por tipo (cada ejercicio nace con su descanso correcto).
  // En adaptación se respeta el descanso corto uniforme (técnica primero, ver genSchemeFor).
  // Cardio/HIIT no llevan descanso propio: su intervalo lo maneja su flujo.
  if (scheme.adaptation) {
    c.restSec = scheme.restSec;
  } else if (ex.type && ex.type !== 'Cardio' && ex.type !== 'HIIT') {
    c.restSec = restForType(ex.type, scheme.goalBucket);
  }
  return c;
}

// v746 · ORDEN DEL DÍA. Además del §2.5 (abajo): SIN GEMELOS SEGUIDOS. Dos Compuestos del mismo músculo
// y del mismo patrón (misma familia de movimiento, o ambas sin familia: dos presses de pecho) no van
// pegados si hay otro compuesto distinto del mismo bloque para ponerlo en medio. No cruza bloques: el
// orden Compuesto → Funcional → Aislamiento → Cardio/Core se conserva.
// (La «apertura» —el primer ejercicio es el compuesto del músculo objetivo, `GEN_DAYS.focus`— ya la
// cumplen los puestos de cada día: medido, 0 de 221.550 días la necesitaban. Se QUITÓ el código que la
// forzaba y queda como propiedad vigilada por la prueba de barrido.)
function _genGemelos(a, b) {
  return !!a && !!b && a.type === 'Compuesto' && b.type === 'Compuesto' && a.muscle === b.muscle
    && _genMoveFamily(a) === _genMoveFamily(b);
}
function _genOrdenar(exs) {
  const out = exs.slice().sort((a, b) => _genRank(a) - _genRank(b));
  for (let i = 0; i + 1 < out.length; i++) {
    if (!_genGemelos(out[i], out[i + 1])) continue;
    const r = _genRank(out[i + 1]);
    let j = -1;
    for (let q = i + 2; q < out.length; q++) {
      if (_genRank(out[q]) === r && !_genGemelos(out[i], out[q])) { j = q; break; }
    }
    if (j > 0) out.splice(i + 1, 0, out.splice(j, 1)[0]);
  }
  return out;
}

// Orden §2.5: Compuesto → Funcional → Aislamiento → Cardio/Core al final (sort estable).
function _genRank(e) {
  if (e.muscle === 'cardio' || e.muscle === 'core' || _genKeepNatural(e)) return 5;
  if (e.type === 'Compuesto') return 1;
  if (e.type === 'Funcional') return 2;
  return 3; // Aislamiento / Bodyweight
}

// Selector con rotación: avanza un cursor por (muscle|type) para que A y B no salgan idénticos.
// Cae a "solo músculo" si el slot exacto (type) está agotado o vacío (ej. Funcional escaso).
// ── NIVEL DE DIFICULTAD POR EJERCICIO (id → P/I/A) ──────────────────────
// Borrador aprobado por Camilo (2026-06-14). Gobierna el gate del generador:
// un Principiante NUNCA recibe movimientos avanzados (sentadilla a una pierna,
// dominadas, rueda abdominal, flexión pica, fondos…). Editable. Un ejercicio con
// `level` propio manda sobre este mapa; lo no listado cae a 'I' por seguridad.
const EX_LEVEL = {
  e1:'I',e2:'I',e110:'I',e3:'P',e71:'I',e84:'P',e85:'P',e86:'P',e111:'P',e112:'I',e77:'P',e78:'P',e113:'P',e83:'I',
  e4:'A',e5:'I',e6:'P',e24:'P',e25:'P',e26:'P',e27:'P',e28:'P',e34:'A',e50:'A',e51:'P',e52:'P',e104:'P',e114:'P',e116:'I',e137:'I',e82:'P',
  e7:'I',e8:'P',e21:'P',e22:'I',e23:'P',e53:'P',e54:'P',e97:'A',e98:'P',e99:'P',e100:'P',e109:'P',e115:'P',e117:'P',e118:'I',e119:'P',e138:'P',
  e9:'P',e10:'P',e29:'P',e55:'P',e56:'P',e101:'P',e102:'P',e103:'A',e120:'P',e121:'P',e139:'P',e140:'P',
  e11:'P',e12:'I',e19:'A',e30:'P',e31:'P',e57:'I',e105:'P',e122:'P',e123:'A',e79:'P',
  e13:'I',e14:'I',e15:'P',e16:'P',e33:'P',e35:'I',e36:'P',e37:'P',e39:'P',e40:'A',e41:'I',e58:'P',e59:'P',e70:'P',e80:'P',e93:'P',e95:'A',e107:'P',e108:'A',e124:'I',e125:'I',e126:'P',e127:'A',e128:'P',
  e42:'I',e43:'P',e44:'P',e45:'P',e60:'P',e46:'I',e61:'P',e73:'P',e87:'P',e88:'P',e89:'P',e90:'P',e91:'P',e92:'A',e94:'P',e96:'P',e106:'I',e129:'P',e130:'P',
  // e92 (Hip Thrust Unilateral) pasó de 'I' a 'A' en v513: su PROPIA ficha lo llama «progresión
  // avanzada del hip thrust convencional» y sus hermanos unilaterales de tren inferior ya estaban
  // en 'A' (e95 peso muerto a una pierna, e108 sentadilla a una pierna, e40 búlgara) — era el
  // outlier. Lo destapó el split de gym para principiantes: v513 abre puestos de `gluteo
  // Compuesto` (GP_A/GP_B) que el Full Body evitaba a propósito, y con el pool de nivel 'P'
  // agotado por la variedad de la semana caía él. Medido: 12 días de 2.016 de principiante.
  // Mismo caso que e186/e205 (pliometrías en nivel 'I' contra sus gemelas en 'A').
  e17:'P',e18:'P',e47:'A',e48:'A',e49:'P',e62:'P',e63:'I',e72:'P',e81:'I',e131:'P',e132:'P',e133:'P',e134:'P',
  e20:'P',e64:'P',e65:'P',e66:'I',e67:'P',e74:'A',e75:'A',e76:'I',e135:'P',
  e68:'I',e69:'A',e136:'P',
  // NUEVOS 2026-07-27 (e215-e227). Se declaran EXPLÍCITAMENTE: un id que no esté aquí y no traiga
  // `level` propio cae a 'I' por el default de exLevel(), y entonces un PRINCIPIANTE no lo recibe
  // JAMÁS. Criterio: 'P' lo que un novato puede hacer sin técnica previa
  // ni riesgo (polea de pie, floor press, máquina asistida, curl en banco); 'I' lo que exige
  // banco declinado, barra libre sobre la cara o una base de fuerza (flexión con pies elevados).
  e215:'I',e216:'I',e217:'I',e218:'P',e219:'P',e220:'I',
  e222:'I',e223:'I',e225:'P',e226:'I',
  // ── LOTE DE MÁQUINAS (e228-e249, 2026-08-18). Criterio: 'P' la máquina GUIADA que un novato usa
  // sin técnica previa (prensa, poleas, selectorizadas, asistida, Smith en banca); 'I' lo que exige
  // bisagra de cadera, banco declinado o estabilidad sobre una pierna; 'A' solo el Pendlay, que
  // arranca parado desde el suelo y no perdona una espalda redondeada.
  e228:'P',e229:'P',e230:'I',e231:'P',e232:'I',e233:'P',e234:'P',e235:'P',e236:'P',e237:'P',e238:'P',e239:'P',e240:'P',e241:'I',e242:'P',e243:'I',e244:'I',e245:'I',e246:'I',e247:'A',e248:'P',e249:'P',
  // e250: la pendular la señaló el PO al revisar el lote. Guiada y con la espalda apoyada: es de
  // las sentadillas MÁS amables para un principiante, así que va 'P'.
  e250:'P',
  // e251: bisagra de cadera, aunque la barra vaya guiada. No es de entrada: si la espalda se
  // redondea el ejercicio se vuelve otra cosa. 'I'.
  e251:'I',
  // ── LOTE DE JUNIO (e165-e214): entró SIN nivel y llevaba un mes cayendo a 'I' por el default.
  // No fue una decisión de nadie: 48 ejercicios de último recurso para un principiante (el gate
  // agota lo de nivel P antes de tocar lo 'I') y, peor, con el riesgo al revés — el burpee
  // completo y el salto al cajón quedaban ANTES que un salto de patinador, porque nadie dijo
  // que fueran avanzados.
  // Criterio aplicado (2026-07-28): 'P' movilidad/estiramiento completo, cardio de bajo impacto,
  // agarre y antebrazo; 'I' lo que pide sostener una plancha, saltar con caída controlada o
  // llevar peso sobre la cabeza; 'A' impacto alto o movimiento encadenado (thruster, man maker,
  // burpee completo, salto al cajón, zancada con salto, salto agrupado) — mismo listón que ya
  // tenían e75 Burpees y e74 HIIT.
  e165:'P',e166:'P',e167:'P',e168:'P',e169:'P',e170:'P',e171:'P',e172:'P',
  e173:'P',e174:'P',e175:'P',e176:'P',e177:'P',e178:'P',e179:'P',e180:'P',
  // e186 «Salto del Patinador» → 'A' (2026-08-03, Valery): es pliometría de alto impacto, igual
  // que sus hermanas e185 «Zancadas con Salto» y e187 «Salto al Cajón», que sí estaban en 'A'.
  // El criterio escrito seis líneas más arriba dice 'A' = impacto alto; esta contradecía el
  // propio criterio y era alcanzable por una principiante EN FASE DE ADAPTACIÓN, donde el
  // impacto está explícitamente prohibido.
  e182:'P',e183:'P',e184:'I',e185:'A',e186:'A',e187:'A',e188:'I',e189:'I',
  e190:'I',e191:'A',e192:'I',e193:'P',e194:'I',e195:'P',e196:'I',e197:'P',
  // e205 «Zancada Lateral con Salto» → 'A' por el mismo motivo que e186.
  e198:'P',e199:'P',e200:'A',e201:'I',e202:'A',e203:'I',e204:'A',e205:'A',
  e206:'P',e207:'P',e209:'P',e210:'P',e211:'P',e212:'I',e213:'P',e214:'P',
};
// ── TINTA LEGIBLE PARA LOS COLORES DE MÚSCULO (FASE 3, 2026-07-28) ──────────────────────
// El código de colores por músculo (MC) pinta a la vez el TINTE de fondo de una etiqueta y su
// TEXTO. Medido: 7 de los 10 colores no llegan al mínimo de lectura usados así sobre su propio
// tinte en tema claro (piernas 2.14:1, gluteo 2.33, tríceps 2.47, pecho 2.80…). Oscurecer solo
// el TEXTO respeta el código de colores —el ojo sigue leyendo «naranja = pecho»— y lo sube a
// 6:1 o más.
// Puro y sin DOM para poder probarlo en la suite.
//
// ⚠️ CORRECCIÓN (2026-07-29): la nota original decía que «en tema oscuro el color crudo ya se
// lee, no se toca». Medido con la lista completa, es FALSO — sobre el tinte al 8% encima de una
// tarjeta oscura el crudo se queda en 2.66-4.46 (la etiqueta de series salía a 3.04). Ahí hay
// que ir al otro lado: ACLARAR el texto mezclándolo con blanco, que es lo que hace `mcInkUp`.
// Mezclar hacia blanco (no multiplicar) es lo que conserva el tono: multiplicar por un factor
// >1 satura y clipa los canales que ya venían altos, y el color deja de identificar al músculo.
function mcInk(hex, factor) {
  const h = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return hex;
  const f = factor == null ? 0.55 : factor;
  const p2 = n => n.toString(16).padStart(2, '0');
  const c = [0, 2, 4].map(i => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * f))));
  return '#' + c.map(p2).join('');
}
// Gemela de `mcInk` para el TEMA OSCURO: mezcla el color con blanco en vez de oscurecerlo.
// Con t=0.35 los 10 colores de músculo pasan de 2.66-4.46 a 5.14 o más sobre su propio tinte
// encima de la tarjeta oscura, y siguen siendo el mismo tono (versión pastel, no otro color).
function mcInkUp(hex, t) {
  const h = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return hex;
  const k = t == null ? 0.35 : Math.max(0, Math.min(1, t));
  const p2 = n => n.toString(16).padStart(2, '0');
  const c = [0, 2, 4].map(i => { const v = parseInt(h.slice(i, i + 2), 16); return Math.round(v + (255 - v) * k); });
  return '#' + c.map(p2).join('');
}
// ── TINTA SOBRE UN RELLENO SATURADO (2026-07-29) ─────────────────────────────────────────
// Las iniciales del avatar iban en `color:white` fijo sobre una paleta de 8 colores: medido,
// **6 de los 8 no llegaban** al mínimo y el amarillo daba 1.67:1 (prácticamente invisible). La
// auditoría solo cazó uno (3.96) porque el color sale de un hash del NOMBRE — con los nombres
// del fixture nunca salieron los peores. En vez de embarrar la paleta oscureciéndola entera,
// cada relleno declara su tinta, que es el patrón que AVI ya usa (`--on-or`, `--on-bl`, mcInk):
// se elige blanco o tinta oscura, la que contraste MÁS con ese color.
const INK_DARK = '#1A1A1A';
function _relLum(h) {
  const v = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function inkOn(hex) {
  const h = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return '#FFFFFF';
  const L = _relLum(h);
  const conBlanco = 1.05 / (L + 0.05);
  const conOscuro = (L + 0.05) / (_relLum(INK_DARK.slice(1)) + 0.05);
  return conBlanco >= conOscuro ? '#FFFFFF' : INK_DARK;
}

const _LVL_RANK = { P: 0, I: 1, A: 2 };
function exLevel(ex) {
  const v = (ex && (ex.level || EX_LEVEL[ex.id])) || 'I';
  return (v === 'P' || v === 'I' || v === 'A') ? v : 'I';
}
function exLevelRank(ex) { return _LVL_RANK[exLevel(ex)]; }

// ── EL REORDEN DE HOY, RECONSTRUIDO (v538) ───────────────────────────────────────────────────
// Reporte del PO: rotó dos ejercicios, la app se actualizó a mitad del entreno y al volver la
// rutina estaba en su orden original **con los pesos cambiados de sitio**. La causa era que el
// reorden vivía en memoria y las claves de sesión (que van por POSICIÓN) en disco: media mitad no
// sobrevive a una recarga. Ahora el orden de trabajo se guarda, y esto es lo que lo reconstruye.
// PURA a propósito: vive aquí y no en la vista para poder probar los dos casos que de verdad
// importan y que un check de texto no puede dar —que CADUCA por día y que NO arma medio plan—.
//   `guardado` = { d:'<toDateString>', ex:[{id,sets,reps,restSec}] }
//   → array de ejercicios listo para usar, o `null` si no aplica (manda el plan guardado).
function restoreWorkOrder(guardado, baseExercises, catalogo, hoyStr) {
  if (!guardado || !Array.isArray(guardado.ex) || !guardado.ex.length) return null;
  // 🔒 Caduca por DÍA, igual que `session_date_<rid>`: un reorden de ayer no manda hoy — si no, la
  // decisión de un día se heredaría para siempre sin que nadie la volviera a confirmar.
  if (!hoyStr || guardado.d !== hoyStr) return null;
  const enBase = new Map((baseExercises || []).filter(Boolean).map(e => [e.id, e]));
  const enCat = new Map((catalogo || []).filter(Boolean).map(e => [e.id, e]));
  const out = [];
  for (const g of guardado.ex) {
    const src = enBase.get(g && g.id) || enCat.get(g && g.id);
    // 🔒 TODO O NADA: si un id ya no se puede resolver (el coach cambió el plan, se retiró el
    // ejercicio del catálogo), se devuelve null y manda el orden guardado. **Antes el plan normal
    // que un plan a medias** — un hueco silencioso es peor que perder el reorden.
    if (!src) return null;
    out.push(Object.assign({}, src, { sets: g.sets, reps: g.reps, restSec: g.restSec }));
  }
  return out;
}

// ── LOS PESOS SIGUEN A SU EJERCICIO CUANDO CAMBIA EL PLAN (v730) ─────────────────────────────
// 🔴 REPORTE DEL PO (8-nov): *«al mover el orden de los ejercicios en las rutinas los pesos no se
// mueven con el ejercicio… si cambio press de banca por elevaciones laterales los pesos de press se
// quedan en elevaciones laterales».* Las claves de sesión van por POSICIÓN (`log_<rid>_<ei>_…`) y se
// heredan al día siguiente como sugerencia; el reorden del EDITOR cambia solo el plan (y casi
// siempre desde el teléfono del coach), así que cada peso queda en el ejercicio que ocupa su puesto.
// `todayMoveEx` sí mueve las claves, pero el plan cambia por debajo en el teléfono que entrena.
// Esta función dice, para cada puesto VIEJO, a qué puesto NUEVO se van sus claves. PURA.
//   owners[oi]  = id del ejercicio dueño de las claves del puesto oi (null = no se sabe)
//   current[ni] = id del ejercicio que hoy está en el puesto ni
// Devuelve { oi: ni } (ni = -1 → se borran) o null si no hay nada que mover.
// Reglas: (1) un dueño conocido se va a donde está su ejercicio; si está repetido, en orden de
// aparición; (2) si su ejercicio ya no está en el plan, sus kilos se BORRAN —nunca se le quedan al
// que entró en su puesto—; (3) un puesto sin dueño conocido se queda donde está, salvo que un dueño
// conocido llegue a ese puesto (ahí manda el dato con dueño) o que el puesto ya no exista.
function sessionKeyRemap(owners, current) {
  const own = Array.isArray(owners) ? owners : [];
  const cur = Array.isArray(current) ? current : [];
  const libres = new Map();
  cur.forEach((id, ni) => {
    if (id == null || id === '') return;
    if (!libres.has(id)) libres.set(id, []);
    libres.get(id).push(ni);
  });
  const map = {}, ocupados = new Set();
  for (let oi = 0; oi < own.length; oi++) {
    const id = own[oi];
    if (id == null || id === '') continue;
    const cola = libres.get(id);
    if (cola && cola.length) { const ni = cola.shift(); map[oi] = ni; ocupados.add(ni); }
    else map[oi] = -1;
  }
  for (let oi = 0; oi < own.length; oi++) {
    if (own[oi] != null && own[oi] !== '') continue;
    map[oi] = (oi < cur.length && !ocupados.has(oi)) ? oi : -1;
  }
  return Object.keys(map).every(k => map[k] === +k) ? null : map;
}

// ── AUTO-CURA DEL NIVEL EN PLANES YA ESCRITOS (v536) ─────────────────────────────────────────
// 🔴 EL DEFECTO: **el gate de nivel se corrige HACIA ADELANTE y nunca hacia atrás.** El motor de
// hoy no comete el fallo (0 violaciones en 5.760 planes del barrido), pero **nada recalcula los
// planes YA escritos**: quedan en la fila de cada persona con el nivel que tenía el catálogo el
// día que se generaron. Medido en producción (24-ago, cruzando los 18 ids de nivel `A` contra
// `user_data.routines`): **4 ejercicios avanzados vivos en planes de principiante e intermedio** —
// Fabio con Pike Push-up (×2) y Rueda Abdominal, y Sofía con el Hip Thrust Unilateral, que entró
// ahí **por la propia corrección de v513** al re-etiquetar `e92` de `'I'` a `'A'`.
// Las cuatro rutinas están marcadas `generated:true`; **ninguna hecha a mano por el coach viola el
// gate**, y por eso esta cura NO las toca: lo que arma el algoritmo se filtra, lo que arma el
// coach se MARCA (regla del repo desde el filtro de lesiones).
//
// 🔒 DETERMINISTA A PROPÓSITO: la cura corre en las DOS puertas (el panel del coach y la app del
// asesorado, que escribe su propia fila — lección de v518), así que **las dos tienen que elegir el
// MISMO reemplazo** o se pisarían la una a la otra en cada sincronización. Por eso el candidato se
// escoge por orden de `id`, no al azar ni por semilla.
// Devuelve `null` si no hay nada que curar — quien llama no escribe ni sincroniza.
function healRoutineLevel(client, lib) {
  if (!client || !Array.isArray(client.routines) || !client.routines.length) return null;
  const cap = _levelGate(client.level || 'Principiante').cap;
  const place = client.place || 'gym';
  const catalogo = Array.isArray(lib) ? lib : [];
  if (!catalogo.length) return null;                 // sin biblioteca no se opina (guarda de población)
  const porId = new Map(catalogo.map(e => [e.id, e]));
  const cambios = [];
  let tocado = false;

  const routines = client.routines.map(r => {
    if (!r || r.generated !== true) return r;         // el plan hecho a mano no se toca
    const usados = new Set((r.exercises || []).map(e => e && e.id).filter(Boolean));
    let cambioAqui = false;
    const exercises = (r.exercises || []).map(e => {
      if (!e || !e.id) return e;
      const ficha = porId.get(e.id) || e;
      if (exLevelRank(ficha) <= cap) return e;        // dentro de su nivel: nada que hacer
      // Reemplazo: mismo músculo y mismo tipo, dentro del nivel, que se pueda hacer donde entrena
      // y que no esté ya en esa rutina. Por orden de id = misma decisión en los dos aparatos.
      const candidatos = catalogo
        .filter(c => c.muscle === ficha.muscle && exLevelRank(c) <= cap
                     && (c.env || ['gym']).includes(place) && !usados.has(c.id))
        .sort((a, b) => String(a.id).localeCompare(String(b.id), 'en'));
      const mismoTipo = candidatos.filter(c => c.type === ficha.type);
      const nuevo = mismoTipo[0] || candidatos[0];
      // 🔴 Si no hay ninguno, se DEJA como está y se REPORTA. Un hueco en el plan es peor que un
      // ejercicio duro, y el coach necesita enterarse para decidir él.
      if (!nuevo) { cambios.push({ rutina: r.name || '', de: ficha.name || e.id, a: null }); return e; }
      usados.add(nuevo.id);
      cambios.push({ rutina: r.name || '', de: ficha.name || e.id, a: nuevo.name || nuevo.id });
      tocado = true; cambioAqui = true;
      // Se conservan series y repeticiones: la cura cambia QUÉ ejercicio, no la dosis (igual que
      // `applyShockOption`).
      return Object.assign({}, e, {
        id: nuevo.id, name: nuevo.name, muscle: nuevo.muscle, type: nuevo.type,
        icon: nuevo.icon || e.icon, desc: nuevo.desc || '', descSimple: nuevo.descSimple || '',
        imgUrl: nuevo.imgUrl || '',
      });
    });
    return cambioAqui ? Object.assign({}, r, { exercises }) : r;
  });

  if (!cambios.length) return null;
  return { routines: tocado ? routines : client.routines, cambios, tocado };
}
// Tope de nivel + preferencia según el perfil. Principiante: P primero, I solo como
// respaldo cuando un músculo no tiene opción P, NUNCA A. Intermedio: P+I. Avanzado: todo.
function _levelGate(level) {
  if (level === 'Avanzado') return { cap: 2, preferP: false };
  if (level === 'Intermedio') return { cap: 1, preferP: false };
  return { cap: 1, preferP: true };
}

// Familia de MOVIMIENTO: evita dos ejercicios del MISMO patrón el mismo día (ej. dos
// abducciones de cadera —máquina, banda o tumbado— que son redundantes). null = no se
// deduplica. Camilo 2026-06-29: abducción (abre) y aducción (cierra) son OPUESTOS → familias
// DISTINTAS, deben poder convivir.
// 🔴 v725 · SOLO CONOCÍA ESAS DOS FAMILIAS y el generador escoge por MÚSCULO: un día con dos
// puestos de «glúteo compuesto» sacaba Hip Thrust con Barra + Hip Thrust en Máquina, uno con dos de
// «pierna compuesto» sacaba dos sentadillas o dos pesos muertos, y el de tracción dos remos y ningún
// jalón. Lo cazó el PO en el plan de una asesorada nueva (4-nov). Medido sobre los 14.400 días que
// puede generar la app: el 21,1 % repetía uno de estos patrones. Ahora cada patrón de fuerza es
// UNA familia por día. Cardio y core no se tocan (Remo Ergómetro no es un remo de espalda).
// 🔒 El patrón se lee del NOMBRE pero se acota por MÚSCULO: «Remo al Mentón» es hombro y «Patada de
// Tríceps» es brazo — por nombre solo, caerían en remo y en patada de glúteo.
function _genMoveFamily(ex) {
  const n = _norm((ex && ex.name) || '');
  const m = (ex && ex.muscle) || '';
  if (/abducc/.test(n)) return 'abduccion_cadera';
  if (/aducc/.test(n))  return 'aduccion_cadera';
  if (m === 'cardio' || m === 'core') return null;
  if (/hip thrust|puente de gluteo/.test(n)) return 'empuje_cadera';
  if (/peso muerto|buenos dias|hiperextensi|patron de bisagra|pull.?through/.test(n)) return 'bisagra';
  if (/zancada|desplante|bulgar|step.?up|subida con rodilla/.test(n)) return 'zancada';
  if (/sentadilla(?! sissy)/.test(n)) return 'sentadilla';
  if (m === 'gluteo' && /patada/.test(n)) return 'patada_gluteo';
  if (/curl femoral/.test(n)) return 'curl_femoral';
  if (/extension de cuadriceps/.test(n)) return 'extension_rodilla';
  if ((m === 'espalda' || m === 'biceps') && /jalon|dominada/.test(n)) return 'jalon';
  if (m === 'espalda' && /\bremo\b/.test(n)) return 'remo';
  return null;
}
function _genPick(lib, muscle, type, st, slotOpts) {
  const cap = st.levelCap == null ? 2 : st.levelCap;
  // Filtro por SLOT (4º elemento): `avoid` es un predicado que saca ejercicios de este slot
  // (ej. deltoides posteriores fuera del día de EMPUJE — son músculo de tracción, no de empuje).
  const avoidFn = slotOpts && slotOpts.avoid;
  const ok = e => e.muscle === muscle && !st.exclude(e)
    && !(st.excludeIds && st.excludeIds.has(e.id)) // 🚫 lista negra manual del coach (Fase C)
    && !(avoidFn && avoidFn(e))                    // 🚫 predicado a evitar en este slot (Camilo 2026-06-25)
    // La MOVILIDAD no es un ejercicio de entreno: es calentamiento. Los slots `[músculo, null]`
    // (core, cardio) aceptaban cualquier tipo, así que en casa/parque —donde el pool del tipo se
    // agota— el plan salía con «Postura del Niño» o «Círculos de Brazos» ocupando el sitio de una
    // plancha, con series y repeticiones. Medido: pasaba en 60 de 384 planes al darle nivel P a
    // la movilidad (2026-07-28). Su lugar es el calentamiento (WARMUP_LIBRARY) y la sesión rápida
    // «Movilidad & Estiramiento». Un slot que la pidiera por su nombre sí la recibe.
    && !(e.type === 'Movilidad' && type !== 'Movilidad')

    && exLevelRank(e) <= cap // gate por nivel: el ejercicio no puede exceder el tope del cliente
    && (!st.tier || (e.tier || 'premium') === st.tier)
    && (e.env || ['gym']).includes(st.place) // entorno: el ejercicio debe ser realizable ahí
    // v746 · equipo poco común: solo si la persona declaró que su gimnasio lo tiene o el coach lo priorizó a propósito
    && (st.fullEquip || !exUncommon(e) || !!(st.preferIds && st.preferIds.has(e.id)));
  // ⭐ Priorizados (Fase C): si el coach marcó un ejercicio de este músculo/tipo, va PRIMERO
  // (cubre "impulsar" y "asegurar que entre"). Respeta ok() (nivel/entorno/tier/exclusión) y
  // el tipo del slot; si no pasa esos filtros, simplemente no se fuerza.
  if (st.preferIds && st.preferIds.size) {
    const pref = lib.find(e => st.preferIds.has(e.id) && e.muscle === muscle
      && (type ? e.type === type : true) && ok(e) && !st.usedInDay.has(e.id));
    if (pref) { st.usedInDay.add(pref.id); if(st.usedInWeek)st.usedInWeek.add(pref.id); const fm=_genMoveFamily(pref); if(fm&&st.usedFamiliesInDay)st.usedFamiliesInDay.add(fm); return pref; }
  }
  // Pools en orden de prioridad. Se usa el primero que tenga algo sin usar hoy:
  //  1) methodBias (ej. calistenia → peso corporal) ANTES que el tipo del slot,
  //  2) tipo exacto del slot, 3) fallback solo-músculo (cuando el tipo está agotado/vacío).
  // `extra` permite anteponer una tanda más estricta (ej. solo-Principiante) antes de la normal.
  // `loose` = la tanda que SUELTA el tipo del slot y se queda solo con el músculo.
  //
  // Se separan en DOS grupos, y la distinción importa (ver la elección del pool, abajo):
  //   · `prefPools` = INTENCIÓN EXPLÍCITA de quien pidió el plan (estilo calistenia/funcional,
  //     perfil de carga alto, `prefer` del slot). La variedad NUNCA los puede saltar: si el
  //     coach pidió peso corporal y sólo hay un ejercicio de pecho corporal, ese va los 3 días
  //     — repetirlo es correcto; meterle un press de banca sería desobedecer lo que pidió.
  //   · `tierPools` = escalones de RELLENO (nivel, tipo del slot). Aquí sí manda la variedad.
  const prefPools = [], tierPools = [];
  const addTier = (extra, loose) => {
    if (loose) { tierPools.push(lib.filter(e => ok(e) && extra(e))); return; }
    if (st.preferType) prefPools.push(lib.filter(e => ok(e) && e.type === st.preferType && extra(e)));
    // Perfil de carga 'high' (IMC/cintura altos): prioriza variantes guiadas/asistidas
    // (máquina, polea, prensa…) DENTRO del tipo del slot, antes de las libres.
    if (st.preferName) prefPools.push(lib.filter(e => ok(e) && (type ? e.type === type : true) && st.preferName.test(_norm(e.name)) && extra(e)));
    tierPools.push(lib.filter(e => ok(e) && (type ? e.type === type : true) && extra(e)));
  };
  // `prefer` del slot: predicado cuyos ejercicios van PRIMERO (ej. los posteriores en el día
  // de TRACCIÓN), respetando nivel/entorno/tier y el tipo del slot.
  if (slotOpts && slotOpts.prefer) {
    prefPools.push(lib.filter(e => ok(e) && (type ? e.type === type : true) && slotOpts.prefer(e)));
  }
  // ORDEN DE DESCARTES: se afloja el NIVEL antes que el TIPO DE MOVIMIENTO.
  // El slot pide un patrón (empuje vertical, tracción, sentadilla); rellenarlo con un
  // aislamiento del mismo músculo cambia el entrenamiento, mientras que subir un escalón de
  // dificultad NO sale del tope ya sancionado (`levelCap`: un principiante siempre pudo
  // recibir Intermedio; Avanzado sigue fuera). Con el orden anterior —nivel primero— el
  // principiante de gym perdía el press por encima de la cabeza 2 de 3 días y en su lugar
  // le caían elevaciones laterales, y en casa el compuesto de espalda lo ocupaban unos
  // encogimientos (trapecio). Medido 2026-08-01 sobre 1.440 planes.
  if (st.preferP) addTier(e => exLevelRank(e) === 0, false);
  addTier(() => true, false);
  if (st.preferP) addTier(e => exLevelRank(e) === 0, true);
  addTier(() => true, true);
  // ── Elección del POOL ────────────────────────────────────────────────
  // El cursor (`st.cursors`) ya rota entre días, así que un pool de 2+ sale variado solo.
  // Lo que NO se puede rotar es un pool de UNO: el Principiante recibe Full Body los 3 días
  // (mismos slots), y si el nivel P sólo tiene un compuesto para ese músculo en ese entorno,
  // ese ejercicio caía los 3 días, en TODA semilla. Medido 2026-08-01: hombro compuesto en
  // gym = 1 opción («Press Militar en Máquina» lunes/martes/miércoles) · pecho en casa = 1 ·
  // espalda en casa/parque = 1. Es el origen de «a nadie le gustan las rutinas».
  // Fix: si la tanda estricta (solo nivel P) ya se agotó ESTA SEMANA, se cede a la siguiente,
  // que para un principiante incluye Intermedio — permitido desde siempre por `levelCap`
  // (_levelGate: cap 1 = P+I); `preferP` era una PREFERENCIA, no un tope. Avanzado sigue fuera.
  // La variedad se busca DENTRO de cada grupo, nunca saltando del de intención al de relleno:
  // se agota lo explícito (fresco, y si no, repitiendo) antes de tocar los escalones.
  const libreHoy = e => !st.usedInDay.has(e.id);
  const libreEstaSemana = e => libreHoy(e) && !(st.usedInWeek && st.usedInWeek.has(e.id));
  const primero = (lista, regla) => { for (const p of lista) if (p.some(regla)) return p; return null; };
  const pool = primero(prefPools, libreEstaSemana) || primero(prefPools, libreHoy)
    || primero(tierPools, libreEstaSemana) || primero(tierPools, libreHoy);
  if (!pool) {
    // Sin NINGUNA opción de este músculo en este entorno → hueco real (lo reporta al coach).
    if (st.envShortfall && !lib.some(ok)) st.envShortfall.add(muscle);
    return null;
  }
  const key = muscle + '|' + (type || '*');
  const start = st.cursors[key] != null ? st.cursors[key] : (st.seed % pool.length);
  const tomar = idx => {
    const cand = pool[idx];
    st.cursors[key] = (idx + 1) % pool.length;
    st.usedInDay.add(cand.id);
    if (st.usedInWeek) st.usedInWeek.add(cand.id);
    const fam = _genMoveFamily(cand);
    if (fam && st.usedFamiliesInDay) st.usedFamiliesInDay.add(fam);
    return cand;
  };
  let fb = -1; // fallback: primer candidato libre cuya FAMILIA ya se usó hoy (último recurso)
  let fw = -1; // fallback: primer candidato libre que ya salió ESTA SEMANA (antes que fb)
  for (let i = 0; i < pool.length; i++) {
    const idx = (start + i) % pool.length;
    const cand = pool[idx];
    if (st.usedInDay.has(cand.id)) continue;
    const fam = _genMoveFamily(cand);
    if (fam && st.usedFamiliesInDay && st.usedFamiliesInDay.has(fam)) { if (fb < 0) fb = idx; continue; }
    if (st.usedInWeek && st.usedInWeek.has(cand.id)) { if (fw < 0) fw = idx; continue; }
    return tomar(idx);
  }
  // Repetir un ejercicio de la semana es menos malo que repetir el PATRÓN dentro del mismo día
  // (eso desbalancea la sesión), y las dos cosas son mejores que dejar el slot vacío.
  if (fw >= 0) return tomar(fw);
  if (fb >= 0) return tomar(fb);
  return null; // todo el pool ya está usado en este día
}

// Movimientos guiados/asistidos (cargan parte del peso o estabilizan) — se prefieren
// cuando el perfil de carga es alto. Patrones en minúsculas SIN tilde (van contra _norm).
const GEN_ASSISTED_RE = /maquina|polea|cable|prensa|smith|hack|peck|contractora|hammer|multipower|jaca|asistid|guiad|sentado|banda/;
// Alto impacto / pliométrico: se evita con perfil de carga alto (más masa = más estrés articular).
const GEN_HIIMPACT_RE = /salto|jump|burpee|pliometr|plyo|sprint|saltar|box jump|tijera saltada|skipping/;

// Excluder combinado: carga axial con barra para menores + contraindicaciones por zona
// + (perfil de carga alto) alto impacto/pliométrico + (gym completo) NO bandas como
// ejercicio PRINCIPAL. En gym hay equipo real → las bandas se ven pobres como trabajo
// principal (sí valen para calentar/activar o para casa/parque). Pedido de Camilo 2026-06-23.
// Variantes de SUSTITUCIÓN por falta de equipo: en un gimnasio con bancos, el floor press es la
// respuesta a una carencia que ahí no existe — su propia ficha dice «es la variante de press
// cuando no hay banco». Es la misma familia que las bandas (abajo), pero va por ID y NO por
// nombre: una regex sobre «suelo» se llevaría por delante e109 «Elevaciones Y-T-W en Suelo»,
// que sí es trabajo legítimo de gimnasio. Medido antes de abrir la regla (v513): de los 5
// ejercicios del catálogo cuya propia ficha se declara sustituto y que además declaran `gym`,
// este es el único que cae en un barrido de gym — 116 de 1.008 días, 11,5% — y los otros dos
// que caerían son de banda, ya borrados por la línea de arriba. Fuera del gym sigue entrando.
const GEN_GYM_SUB_IDS = ['e219'];

// ── EQUIPO POCO COMÚN (v746) ──────────────────────────────────────────────────────────────────────
// 🔴 POR QUÉ: la app armaba rutinas con máquinas que muchos gimnasios NO tienen (hip thrust en máquina,
// sentadilla hack, pendular, variantes de multipower…) y la persona llegaba al gimnasio sin poder
// hacer su primer entreno; el coach terminaba borrándolo todo. Es un dato por id, como `EX_LEVEL`:
// vive aquí y no en el catálogo guardado de cada teléfono (`ax_e` solo refresca ciertos campos, y un
// campo nuevo no llegaría a los ejercicios ya guardados). Un ejercicio propio del coach puede traer
// `uncommon:true`. Lista propuesta por el equipo: EL COACH LA CORRIGE (docs/plantillas-inicio.md).
// El generador NO los elige salvo que la persona declare `gymFullEquip:true` en su perfil (campo
// preparado, todavía sin pantalla) o que el coach los priorice a propósito (⭐).
const EX_UNCOMMON = {
  e43: 'hip thrust en máquina', e348: 'hip thrust a una pierna en máquina',
  e58: 'sentadilla hack', e250: 'sentadilla en máquina pendular', e345: 'prensa vertical',
  // multipower (la misma máquina Smith: su sentadilla e33 se deja como común, ver el informe)
  e242: 'multipower', e243: 'multipower', e244: 'multipower', e245: 'multipower', e251: 'multipower',
  e290: 'multipower', e291: 'multipower', e320: 'multipower', e342: 'multipower', e353: 'multipower',
  // máquinas específicas de un solo uso
  e229: 'remo con apoyo pectoral', e285: 'press de pecho convergente', e287: 'aperturas en máquina inclinada',
  e232: 'pullover en máquina', e239: 'patada de glúteo en máquina', e346: 'extensión de cadera en máquina',
  e352: 'abducción con torso inclinado', e311: 'hiperextensión en máquina', e310: 'encogimientos en máquina',
  e302: 'remo en máquina a una mano', e286: 'press de pecho en máquina a una mano',
  e326: 'press de hombro en máquina a una mano', e278: 'extensión de tríceps en máquina a una mano',
  // barra especial y cardio de equipo grande
  e338: 'barra hexagonal', e135: 'escaladora', e372: 'ski erg', e373: 'bicicleta de asalto',
  e374: 'escalador vertical', e376: 'trineo', e377: 'trineo',
};
function exUncommon(ex) { return !!ex && (ex.uncommon === true || !!EX_UNCOMMON[ex.id]); }

function _genMakeExcluder(lim, minor, avoidHighImpact, place) {
  const res = [];
  if (minor) res.push(/sentadilla|peso muerto|militar con barra|volteo de llanta|tire flip/); // §2.2 <16: sin carga axial con barra (incluye press de barra sobre la cabeza)
  if (avoidHighImpact) res.push(GEN_HIIMPACT_RE);
  if (place === 'gym') res.push(/banda|elastic|\bliga\b/); // gym completo: bandas no como principal
  // Las zonas van por `exerciseContraindicated`, la MISMA puerta que el 🔄 y la marca del coach:
  // regex + `GEN_EXCL_IDS` (si el generador solo mirase el nombre, `e93` «Sentadilla con Banda» =
  // abductor disfrazado se colaría) + `GEN_KEEP_IDS` (v676: antes el generador empujaba la regex
  // cruda y ninguna excepción podía llegarle).
  const zonas = (lim.keys || []).filter(z => GEN_ZONE_EXCL[z] || GEN_EXCL_IDS[z]);
  const ids = new Set();
  if (place === 'gym') GEN_GYM_SUB_IDS.forEach(i => ids.add(i));
  return ex => {
    if (ex && ex.id && ids.has(ex.id)) return true;
    if (zonas.length && exerciseContraindicated(ex, zonas)) return true;
    const n = _norm(ex.name); return res.some(re => re.test(n));
  };
}

// Resuelve la lista de bloques (split). NIVEL manda, no la edad: un menor INTERMEDIO/AVANZADO sin
// condiciones recibe su split de gym (PPL hombre / glúteo-pierna+tren mujer); la seguridad de
// menores es de SELECCIÓN de ejercicios (sin carga axial con barra, ver _genMakeExcluder), no de
// estructura. Antes `minor` forzaba Full Body toda la semana y un joven intermedio (Salomón, 14)
// quedaba como principiante — corregido 2026-06-23 por pedido de Camilo.
//
// El SITIO también manda (2026-08-22, decisión de Camilo tras ver la rutina de un alta nueva):
// un Full Body EN GIMNASIO obliga a pasear — piernas→pecho→espalda→hombros→glúteo→core son
// **5 cambios de zona por sesión, 15 en la semana**, contra los 8 del split que ya reciben los
// intermedios. Así que un Principiante de GYM con 3+ días recibe el split de su sexo; Full Body
// se queda para casa/parque/corporal (donde no hay zonas que recorrer) y para ≤2 días en
// cualquier sitio (poco margen para dividir). Costo aceptado con la cifra delante: la frecuencia
// por músculo baja de ×3 a ×1 por semana.
// ⚠️ `place` es OBLIGATORIO en la práctica: sin él se asume gym (es el sitio por defecto de
// `generarRutinas`), y un principiante de CASA recibiría el split de gym.
function _genResolveSplit(sexKey, days, level, place) {
  if (days <= 2) return Array(Math.max(1, days)).fill('FULL_BODY');
  const enGym = (place || 'gym') === 'gym';
  if (level === 'Principiante' && !enGym) return Array(days).fill('FULL_BODY');
  return (GEN_SPLITS[sexKey] && GEN_SPLITS[sexKey][days]) || Array(days).fill('FULL_BODY');
}

// ── API principal: genera el borrador de rutinas de la semana ──
// client: {sex,age,level,days,goal,notes}. lib: DB.exercises. opts: {idFn,now,seed,tier,audience}.
// `audience`: quién va a LEER la nota de la rutina — 'coach' (por defecto) o 'client' (registro
// por cuenta propia, donde no hay coach que apruebe). Ver `genLimitationNote`.
// Devuelve { routines:[...], needsReview:bool, limitations:{...} }.
function generarRutinas(client, lib, opts) {
  client = client || {};
  opts = opts || {};
  lib = (lib || []).filter(e => e && e.id && e.muscle);
  const idFn = opts.idFn || (() => Date.now().toString(36) + Math.random().toString(36).slice(2));
  const now = opts.now || new Date().toISOString();
  // Tope 5 y no 6: las rutinas van de lunes a viernes (ver `genWeekDays`), así que un sexto
  // día no tendría dónde caer y `_genDays[5]` saldría `undefined`. A quien tenga 6 en su
  // ficha se le entregan 5 — `planDays` lee las rutinas reales, así que la app no le promete
  // un día que no tiene.
  const days = Math.max(1, Math.min(GEN_MAX_WORK_DAYS, parseInt(client.days) || 3));
  const level = client.level || 'Principiante';
  const age = parseInt(client.age) || null;
  const minor = age != null && age < 16;
  const sexKey = client.sex === 'F' ? 'F' : 'M'; // sexo desconocido → PPL neutro (M)
  const scheme = genSchemeFor(client.goal || '', level, opts.adaptation);
  // `limitationsFor` y no `parseLimitations`: el dolor que declaró la persona excluye igual que la
  // nota del coach (P0 del dictamen de Laura). Determinista — la ventana de vigencia se mide
  // contra `opts.now`, no contra el reloj.
  const lim = limitationsFor(client, Date.parse(now) || Date.now());
  // 🔒 v727 · candado de Laura (Q2): con presión arterial, abdomen y piso pélvico o embarazo, NUNCA
  // menos de 8 repeticiones (medido antes: «Fuerza» daba 6 con o sin «hipertensión» en la nota). El
  // nombre de un ejercicio no deja ver la carga máxima ni el aire retenido; esto sí lo controla.
  if ((lim.keys || []).some(z => GEN_MIN_REPS8_KEYS.indexOf(z) >= 0)) { scheme.repsN = Math.max(scheme.repsN, 8); scheme.repsFloor = 8; }
  const place = opts.place || client.place || 'gym'; // entorno de equipo (Fase C)
  const methodBias = opts.methodBias || null;        // del estilo/preset (calistenia/funcional/...)
  const loadProfile = opts.loadProfile === 'high' ? 'high' : 'normal'; // por IMC/cintura (ver bodyLoadProfile)
  const highLoad = loadProfile === 'high';
  const _gate = _levelGate(level); // tope/preferencia de dificultad por perfil (Principiante NUNCA recibe avanzados)
  const st = {
    cursors: {}, seed: opts.seed || 0, tier: opts.tier || null, place,
    levelCap: _gate.cap, preferP: _gate.preferP,
    fullEquip: opts.fullEquip === true || client.gymFullEquip === true, // v746 · su gimnasio SÍ tiene el equipo poco común
    preferType: methodBias === 'calistenia' ? 'Bodyweight' : methodBias === 'funcional' ? 'Funcional' : null,
    preferName: highLoad ? GEN_ASSISTED_RE : null, // perfil alto → variantes guiadas/asistidas primero
    // usedInDay/usedFamiliesInDay se reinician CADA día; usedInWeek NO — es la memoria que
    // evita que el mismo ejercicio caiga los 3 días cuando su pool de nivel es de uno solo.
    scheme, usedInDay: new Set(), usedFamiliesInDay: new Set(), usedInWeek: new Set(), exclude: _genMakeExcluder(lim, minor, highLoad, place), envShortfall: new Set(),
    excludeIds: new Set(opts.excludeIds || []), // 🚫 lista negra manual (Fase C)
    preferIds: new Set(opts.preferIds || []),   // ⭐ priorizados manuales (Fase C)
  };

  // 📋 v746 · PLANTILLA DE INICIO: si hay una para (lugar, sexo, días) y la persona es Principiante, el
  // plan ES la plantilla del coach (sin semilla ni rotación). `opts.plantillas` solo lo usan las pruebas;
  // `opts.sinPlantilla` fuerza el generador de siempre.
  let pl = opts.sinPlantilla ? null : plantillaInicioFor(place, sexKey, days, level, opts.plantillas);
  // Una biblioteca a la que le falta algún ejercicio de la plantilla (la del coach, recortada o sin el
  // catálogo) no puede armarla entera: mejor el generador de siempre que un día con huecos.
  if (pl) { const ids = new Set(lib.map(e => e.id)); if (!pl.dias.every(d => d.ejercicios.every(i => ids.has(i.id)))) pl = null; }
  const codes = pl ? pl.dias.map(d => d.nombre) : _genResolveSplit(sexKey, days, level, place);
  // En qué días de la semana cae el plan. `opts.startDay` = nombre del día en que la persona
  // ARRANCA (lo usa el auto-registro para que el día 1 tenga entreno). Sin él, lunes: es lo que
  // el coach espera al generar desde su panel.
  const _startIdx = opts.startDay ? Math.max(0, GEN_WEEK_DAYS.indexOf(opts.startDay)) : 0;
  const _legs = pl ? pl.dias.map(d => !!d.piernas) : codes.map(c => !!(GEN_DAYS[c] || {}).legs);
  const _genDays = genSepararPiernas(genWeekDays(codes.length, _startIdx), _legs);
  const nameCount = {};
  const _nowTs = Date.parse(now) || Date.now();
  const _bloquea = painCareActive(client.painCare, _nowTs).some(p => p && p.level === 3);
  // 🔴 Las zonas del CORRECTIVO no son las del filtro: viven 8 semanas y sobreviven a que el
  // reporte caduque o a que la persona toque «Ya estoy bien». El filtro protege del dolor de HOY;
  // el correctivo trabaja el déficit que lo causó, y ese tarda 6-8 semanas.
  const _corrKeys = correctiveZoneKeys(client, _nowTs);
  const _corr = _bloquea ? null : correctiveFor([...new Set([...lim.keys, ..._corrKeys])], lib, place, {
    painKeys: painZoneKeys(client, _nowTs),   // dolor VIGENTE: manda sobre la nota vieja (F5)
    corrKeys: _corrKeys,                      // reportes de hasta 8 semanas → texto de mantenimiento
    levelCap: _gate.cap,                      // el correctivo pasa el mismo gate que el resto (F4)
    fases: correctivePhases(client, _nowTs),  // agudo/subagudo por zona (aductor y abductor)
  });
  // La plantilla NO pasa por la fase de adaptación (15 reps, 3 series): el coach ve las series y
  // repeticiones que él escribió. Descanso por tipo y objetivo como en una rutina normal.
  let diasPl = null;
  if (pl) {
    const schemeTpl = genSchemeFor(client.goal || '', level, false);
    const minReps8 = (lim.keys || []).some(z => GEN_MIN_REPS8_KEYS.indexOf(z) >= 0);
    if (minReps8) { schemeTpl.repsN = Math.max(schemeTpl.repsN, 8); schemeTpl.repsFloor = 8; }
    diasPl = _genDiasPlantilla(pl, lib, st, schemeTpl, minReps8, { reservados: new Set(_corr ? [_corr.ex.id] : []), altaCarga: highLoad });
    scheme.restSec = schemeTpl.restSec;
  }
  const routines = codes.map((code, idx) => {
    if (diasPl) {
      const exs = diasPl[idx].exs;
      const note = exs.length === 0
        ? '⚠️ REVISAR — no se pudieron generar ejercicios para este día con la biblioteca/entorno actual. Agrega ejercicios manualmente antes de asignar.'
        : (lim.detected || lim.cardiac)
        ? genLimitationNote(lim, opts.audience)
        : (opts.audience === 'client' ? '📋 Tu rutina de inicio. ' : '📋 Rutina de inicio (tu plantilla). ') + 'Las primeras semanas usa poco peso y sin llegar al fallo: la técnica primero; las cargas suben cuando el movimiento salga limpio.';
      return {
        id: idFn(), name: diasPl[idx].nombre, day: _genDays[idx] || ('Día ' + (idx + 1)), shift: null,
        note, why: client.goal || '', restSec: scheme.restSec, exercises: exs,
        createdAt: now, generated: true, reviewed: false, origen: 'plantilla-inicio', plantillaId: pl.id,
        needsReview: lim.detected || !!lim.cardiac || exs.length === 0,
      };
    }
    const tpl = GEN_DAYS[code] || GEN_DAYS.FULL_BODY;
    st.usedInDay = new Set();
    st.usedFamiliesInDay = new Set();
    let exs = [];
    tpl.slots.forEach(([muscle, type, n, slotOpts]) => {
      for (let i = 0; i < n; i++) {
        const ex = _genPick(lib, muscle, type, st, slotOpts);
        if (ex) exs.push(_genMaterialize(ex, scheme));
      }
    });
    // Cierre por objetivo (§2.4): + cardio/HIIT o + core, si el día no lo trae ya.
    if (scheme.cardioClose && !exs.some(e => e.muscle === 'cardio')) {
      const f = _genPick(lib, 'cardio', null, st); if (f) exs.push(_genMaterialize(f, scheme));
    }
    if (scheme.coreClose && !exs.some(e => e.muscle === 'core')) {
      const f = _genPick(lib, 'core', null, st); if (f) exs.push(_genMaterialize(f, scheme));
    }
    exs = _genOrdenar(exs);

    let nm = tpl.name;
    nameCount[nm] = (nameCount[nm] || 0) + 1;
    if (nameCount[nm] > 1) nm += ' ' + nameCount[nm];
    const note = exs.length === 0
      ? '⚠️ REVISAR — no se pudieron generar ejercicios para este día con la biblioteca/entorno actual. Agrega ejercicios manualmente antes de asignar.'
      : (lim.detected || lim.cardiac)
      ? genLimitationNote(lim, opts.audience)
      : scheme.adaptation
      ? '🌱 Fase de adaptación (primeras semanas): 15-20 reps con poco o nada de peso, sin llegar al fallo. La técnica primero; las cargas suben cuando el patrón esté limpio.'
      : 'Borrador generado automáticamente. Revisa y ajusta antes de asignar.';
    return {
      id: idFn(), name: nm, day: _genDays[idx] || ('Día ' + (idx + 1)), shift: null,
      note, why: client.goal || '', restSec: scheme.restSec, exercises: exs,
      // needsReview también si el día quedó VACÍO (lib/entorno sin match) — el coach no
      // debe poder aprobar un día en blanco sin alerta. Auditoría 2026-06-21.
      createdAt: now, generated: true, reviewed: false, needsReview: lim.detected || !!lim.cardiac || exs.length === 0,
    };
  });
  // 🔴 TRABAJO CORRECTIVO: la mitad que faltaba. El motor sabía quitar lo que hace daño y no
  // sabía poner lo que hace falta (lo destapó el PO con «necesito fortalecer el manguito»).
  // Va como accesorio AL FINAL de cada día —no reemplaza nada— y solo si hay una zona declarada
  // con bloque. Lleva su propio `why` porque la persona tiene que saber por qué apareció: un
  // ejercicio nuevo sin explicación se lee como un error de la app (regla de v434).
  // 🔒 CON DOLOR QUE IMPIDE HACER EL EJERCICIO (nivel 3) NO SE PRESCRIBE NADA. Laura: con ese
  // nivel la sesión no debería existir, y añadirle un ejercicio a quien acabamos de decirle que
  // pare es contradecirnos en la misma pantalla. (Mapeo provisional: cuando exista el triaje de
  // 5 niveles, esto pasa a ser N3 y N4.)
  // (el correctivo se calcula arriba, antes de armar los días: la plantilla reserva su ejercicio)
  if (_corr) routines.forEach(r => {
    if (!r.exercises || !r.exercises.length) return;          // un día vacío no se «arregla» con esto
    if (r.exercises.some(e => e.id === _corr.ex.id)) return;  // ya lo tiene: no duplicar
    // 🔴 F3: el texto dice de dónde salió la zona. «por el dolor que reportaste» a quien no
    // reportó nada (la zona venía de la nota del coach) es afirmar algo falso.
    // 🔒 Tres textos, no dos. El tercero es el que evita que lo abandone: si ya no le duele y
    // nadie le explica por qué sigue haciéndolo, lo deja — y ahí es justo cuando empieza a servir.
    const _porQue = _corr.fuente === 'dolor'
      ? 'por el dolor que reportaste'
      : _corr.fuente === 'nota'
      ? 'por lo que tu coach anotó en tu ficha'
      : 'y se queda un tiempo aunque ya no te duela: esto es lo que evita que vuelva';
    const _dosis = _corr.porLado ? ' Hazlo por cada lado.' : '';
    r.exercises.push(Object.assign({}, _corr.ex, {
      sets: _corr.sets, reps: _corr.reps,
      // 🔒 El `track` de la COPIA manda sobre el del catálogo: `e177` se dosifica en TIEMPO como
      // correctivo (30 s por lado) y en repeticiones cuando el coach lo pone a mano. Sin esto,
      // `reps:30` se leería como 30 repeticiones de movilidad, que es otra cosa.
      // (Sin `track` propio no se toca la clave: el ejercicio conserva la del catálogo.)
      corrective: true, correctiveZone: _corr.zona, correctiveWhen: _corr.cuando,
      correctiveFase: _corr.fase,
      correctiveWhy: `Va aquí ${_corr.why}, ${_porQue}. No lo cargues: busca sentirlo, no moverlo con peso.${_dosis}${_corr.extra ? ' ' + _corr.extra : ''}`,
    }));
    if (_corr.track) r.exercises[r.exercises.length - 1].track = _corr.track;
  });
  const envGaps = [...st.envShortfall];
  // Eleva la revisión global si hay huecos de entorno o algún día sin ejercicios (antes solo
  // lo hacían las limitaciones, así que un plan a medio cubrir pasaba sin bandera).
  const anyEmpty = routines.some(r => !(r.exercises || []).length);
  return { routines, needsReview: lim.detected || envGaps.length > 0 || anyEmpty, limitations: lim, place, envGaps, adaptation: !!scheme.adaptation && !pl, plantilla: pl ? pl.id : null, loadProfile };
}

// ═══════════════════════════════════════════════════════════════════════
// ENTORNOS DE EQUIPO (env) — ver docs/estilos-y-entornos.md (Fase A)
// ─────────────────────────────────────────────────────────────────────
// Eje INDEPENDIENTE de `goal` y de `tier`. Responde: ¿dónde/con qué se hace?
// Heurístico por nombre+tipo: PROPONE, el coach valida (no es exacto).
// Regla de compatibilidad: lo 'corporal' sirve en todos; 'casa'/'parque' también en 'gym'.
// ─────────────────────────────────────────────────────────────────────
const ENV_ALL = ['corporal', 'casa', 'parque', 'gym'];

function inferExerciseEnv(ex) {
  ex = ex || {};
  const n = _norm(ex.name);
  const type = ex.type || '';
  const muscle = ex.muscle || '';
  // 1) Aparatos exclusivos de gym
  if (/maquina|polea|cable|prensa|smith|hack|gironda|peck|contractora|hammer|multipower|jaca/.test(n)) return ['gym'];
  // 2) Calistenia en barra/paralelas (peso corporal pero necesita estructura)
  if (/dominad|chin.?up|muscle.?up|paralel|colgad|remo invertid|australian/.test(n)) return ['parque', 'gym'];
  // 3) Barra cargada (olímpica / EZ) → gym
  if (/\bbarra\b|\bez\b|olimpic/.test(n)) return ['gym'];
  // 4) Banda elástica → casa / parque / gym
  if (/banda|elastic|\bliga\b/.test(n)) return ['casa', 'parque', 'gym'];
  // 5) Mancuerna → casa / gym
  if (/mancuern/.test(n)) return ['casa', 'gym'];
  // 6) Cardio: máquina vs corporal
  if (muscle === 'cardio') {
    if (/estatic|eliptic|ergometr|cinta|escaladora|spinning/.test(n)) return ['gym'];
    return ENV_ALL.slice(); // carrera, cuerda, burpees, saltos, mountain climbers...
  }
  // 7) Peso corporal / isométrico / funcional / patrones sin implemento → todos
  if (type === 'Bodyweight' || type === 'Isométrico' || type === 'Funcional') return ENV_ALL.slice();
  if (/peso corporal|lagartij|flexion|plancha|superman|puente|zancada|desplante|bulgar|a una pierna|unilateral|pike|burpee|step.?up|crunch|abdominal|mountain|escalador|wall sit|patada de gluteo en cuadrupedia/.test(n)) return ENV_ALL.slice();
  // 8) Por defecto, conservador: gym (el coach reabre a casa si aplica)
  return ['gym'];
}

// ═══════════════════════════════════════════════════════════════════════
// FUSIÓN DE HISTORIAL (sync) — incidente 2026-06-01
// ─────────────────────────────────────────────────────────────────────
// El historial es APPEND-ONLY: cada entreno completado se agrega. El sync
// guardaba el bloque completo (last-write-wins), así que un dispositivo con
// datos viejos podía PISAR sesiones recién registradas por otro → se perdían
// entrenos (Nayla y Andrés Martínez, 2026-06-01).
//
// mergeHistory une nube + local SIN PERDER NADA: dedupe por id de sesión
// (fallback rutina+día para sesiones viejas sin id), en conflicto conserva la
// versión de fecha más reciente (cubre la re-edición del mismo día que hace
// saveSessionToHistory), ordena nuevo→viejo y respeta el tope de 365 por
// cliente. Pura y testeable. La usa syncFromCloud en index.html.
// ─────────────────────────────────────────────────────────────────────
function _histKey(s) {
  if (s && s.id) return 'id:' + s.id;
  // Sesiones viejas sin id: misma clave que usa saveSessionToHistory (rutina + día).
  const day = s && s.date ? new Date(s.date).toDateString() : '?';
  return (s && (s.routineId || s.routineName) || '?') + '|' + day;
}

// Une dos colecciones por-cliente { clientId: [items] } SIN PERDER NADA.
// keyOf(item) = identidad para dedupe; en conflicto conserva la de fecha más reciente.
// order: 'desc' (nuevo→viejo, p.ej. historial/medidas) o 'asc' (viejo→nuevo, p.ej. chat).
// cap: máximo por cliente (conserva siempre los más nuevos). Pura y testeable.
function mergeClientArrays(local, cloud, keyOf, order, cap) {
  local = local && typeof local === 'object' ? local : {};
  cloud = cloud && typeof cloud === 'object' ? cloud : {};
  const out = {};
  const ids = new Set([...Object.keys(local), ...Object.keys(cloud)]);
  ids.forEach(cid => {
    const a = Array.isArray(local[cid]) ? local[cid] : [];
    const b = Array.isArray(cloud[cid]) ? cloud[cid] : [];
    const byKey = new Map();
    a.concat(b).forEach(it => {
      if (it == null) return;
      const k = keyOf(it);
      const prev = byKey.get(k);
      if (!prev || new Date(it.date || 0) >= new Date(prev.date || 0)) byKey.set(k, it);
    });
    let merged = [...byKey.values()];
    merged.sort((x, y) => {
      const dx = new Date(x.date || 0), dy = new Date(y.date || 0);
      return order === 'asc' ? dx - dy : dy - dx;
    });
    if (cap && merged.length > cap) merged = order === 'asc' ? merged.slice(merged.length - cap) : merged.slice(0, cap);
    out[cid] = merged;
  });
  return out;
}

// Historial: dedupe por id de sesión (fallback rutina+día), nuevo→viejo, tope 365.
function mergeHistory(local, cloud, cap) {
  return mergeClientArrays(local, cloud, _histKey, 'desc', cap || 365);
}

// Récords personales { clientId: { exKey: {val,unit,reps,kg,date,...} } }.
// Conserva el MEJOR récord: mayor valor → más reps → más reciente. Nunca pierde un PR.
// 🔴 UN RÉCORD ES UN MÁXIMO, ASÍ QUE LA FUSIÓN SE QUEDA CON EL MAYOR — y eso REVERTÍA LA
//    CORRECCIÓN DEL COACH. `coachEditPR` existe justo para bajar un récord falso (el caso vivo:
//    200.000 kg de un dedo gordo), y una copia rezagada trae el valor VIEJO, que es más ALTO:
//    en la primera fusión tras entrenar sin conexión, el número corregido perdía contra el error
//    que se vino a corregir. Sin víctima medida (45 respaldos, 10-jul→15-sep: 8 correcciones
//    vivas y 0 reversiones), pero son 8 decisiones del coach que el motor puede deshacer.
// 🔒 La regla NO es «gana el más reciente»: un récord sin tocar sigue siendo un máximo. Es que
//    **una corrección explícita es un HECHO con fecha**, así que cuando alguno de los dos lados
//    la trae, gana el que se estableció después — la corrección, o un récord NUEVO posterior a
//    ella. Esa segunda mitad es obligatoria: sin ella la corrección bloquearía para siempre, y
//    está medido que la gente vuelve a levantar el peso (Salomón, e24, 6-ago) y el récord se
//    re-crea solo, que es exactamente lo que le promete el botón de borrar.
function mergePRs(local, cloud) {
  local = local && typeof local === 'object' ? local : {};
  cloud = cloud && typeof cloud === 'object' ? cloud : {};
  const valOf = p => (p && p.val != null ? p.val : (p && p.kg) || 0);
  const tsOf = raw => { const t = new Date(raw || 0).getTime(); return Number.isFinite(t) ? t : 0; };
  // Cuándo quedó establecida esta entrada: la corrección a mano, o la fecha del récord.
  const setAt = p => Math.max(tsOf(p && p.corregido), tsOf(p && p.date));
  const out = {};
  const ids = new Set([...Object.keys(local), ...Object.keys(cloud)]);
  ids.forEach(cid => {
    const m = {};
    const absorb = src => {
      const o = (src && src[cid]) || {};
      Object.keys(o).forEach(k => {
        const cand = o[k], cur = m[k];
        if (!cur) { m[k] = cand; return; }
        if (cand && cand.corregido || cur && cur.corregido) {
          // 🔴 v618 · UNA CORRECCIÓN RECHAZA EL VALOR QUE QUITÓ, NO TODO LO QUE SEA MAYOR.
          //    v615 hacía ganar a la corrección por ser la más reciente, y con eso se comía un
          //    récord LEGÍTIMO: un teléfono que estuvo sin red mientras la persona batía su marca
          //    (30 kg el 20-ago) perdía contra una corrección hecha después (el 1-sep) que no
          //    hablaba de él, sino del typo de 200.000. Comparaba dos relojes distintos —cuándo
          //    se LOGRÓ contra cuándo se ADMINISTRÓ— y trataba «llegó tarde a sincronizar» como
          //    «es más viejo». Lo demostró Fable verificando v615, y la regla vieja (puro máximo)
          //    acertaba en ese caso: era una regresión nuestra.
          // 🔒 `corregidoDe` dice EXACTAMENTE qué número rechazó el coach, así que la corrección
          //    solo tapa ese número y todo lo demás sigue compitiendo como un récord normal.
          //    Y solo mientras el candidato no sea POSTERIOR a la corrección: si lo es, es que
          //    volvió a levantarlo (caso medido: Salomón el 6-ago, el PO el 27-ago).
          // 🔒 Dos CORRECCIONES del mismo récord (el coach lo tocó en dos aparatos): manda la más
          //    reciente. Sin esta rama ninguna rechaza a la otra —cada una habla de un número
          //    distinto— y caían a «gana el mayor», o sea que ganaba la corrección MÁS VIEJA.
          if (cand && cand.corregido && cur && cur.corregido) {
            if (tsOf(cand.corregido) > tsOf(cur.corregido)) m[k] = cand;
            return;
          }
          const rechaza = (corr, otro) => !!(corr && corr.corregido && corr.corregidoDe != null
            && valOf(otro) === corr.corregidoDe && setAt(otro) <= tsOf(corr.corregido));
          if (rechaza(cand, cur)) { m[k] = cand; return; }
          if (rechaza(cur, cand)) { return; }
          // Sin `corregidoDe` no se puede saber qué rechazó (correcciones anteriores a v615):
          // se cae a «gana el que se estableció después», que es lo que protegía hasta ahora.
          if (!(cand && cand.corregidoDe != null) && !(cur && cur.corregidoDe != null)) {
            const sc = setAt(cand), su = setAt(cur);
            if (sc > su || (sc === su && cand && cand.corregido && !(cur && cur.corregido))) m[k] = cand;
            return;
          }
          // La corrección no habla de este candidato → compite como un récord cualquiera.
        }
        const cv = valOf(cand), uv = valOf(cur);
        const better = cv > uv
          || (cv === uv && (cand.reps || 0) > (cur.reps || 0))
          || (cv === uv && (cand.reps || 0) === (cur.reps || 0) && new Date(cand.date || 0) > new Date(cur.date || 0));
        if (better) m[k] = cand;
      });
    };
    absorb(local); absorb(cloud);
    out[cid] = m;
  });
  return out;
}

// Identidad de un mensaje de chat para dedupe (quién + cuándo + qué).
function _msgKey(m) {
  return (m && m.from || '?') + '|' + (m && m.date || '?') + '|' + (m && m.text || '');
}

// Une dos listas de mensajes SIN PERDER NINGUNO (unión por identidad, orden
// cronológico viejo→nuevo). Reemplaza la comparación por longitud de los pollers,
// que descartaba un mensaje local sin subir cuando el remoto venía más largo
// (P1-3 auditoría 2026-07-01). Pura y testeable.
function mergeMsgs(local, cloud, cap) {
  const merged = mergeClientArrays(
    { x: Array.isArray(local) ? local : [] },
    { x: Array.isArray(cloud) ? cloud : [] },
    _msgKey, 'asc', cap
  );
  return merged.x || [];
}

// ── v645 · ELIMINAR LA CONVERSACIÓN — SOLO PARA QUIEN LA ELIMINA ────────────────────────
// Decisión del PO (21-sep-2026): como «Vaciar chat» de WhatsApp. El otro conserva su copia —
// al coach no se le puede borrar el «me duele la rodilla» ni un pago acordado.
// 🔴 NO se borra nada de `msgs`: es APPEND-ONLY y se fusiona por UNIÓN (v625), así que un
//    `filter` resucitaría en la siguiente fusión y, peor, se lo quitaría TAMBIÉN al otro. Cada
//    lado guarda una MARCA — «no me enseñes nada de esta fecha para atrás» — y la vista filtra.
//    Una marca solo avanza (`chatClearLater`), así que ninguna copia vieja la deshace.
// 🔒 La marca es la fecha del ÚLTIMO MENSAJE QUE SE ESTABA VIENDO, no el reloj del teléfono:
//    un mensaje que el otro escribió sin conexión antes de que se borrara y sube después, o uno
//    cuyo teléfono va adelantado, es NUEVO para quien borró y tiene que llegarle.
function chatClearMark(list) {
  let best = null;
  (Array.isArray(list) ? list : []).forEach(m => {
    const t = new Date(m && m.date).getTime();
    if (Number.isFinite(t) && (best === null || t > best)) best = t;
  });
  return best === null ? null : new Date(best).toISOString();
}
function chatClearLater(a, b) {
  const ta = new Date(a).getTime(), tb = new Date(b).getTime();
  if (!Number.isFinite(ta)) return Number.isFinite(tb) ? b : null;
  if (!Number.isFinite(tb)) return a;
  return tb > ta ? b : a;
}
// Mapa {clientId: marca} del coach: gana la marca más reciente por asesorado.
function chatClearMapMerge(a, b) {
  const out = {};
  [a, b].forEach(src => {
    if (!src || typeof src !== 'object') return;
    Object.keys(src).forEach(k => { const v = chatClearLater(out[k], src[k]); if (v) out[k] = v; });
  });
  return out;
}
// Lo que esta persona ve: solo lo POSTERIOR a su marca. Sin marca válida, todo.
function msgsVisible(list, clearedAt) {
  const arr = Array.isArray(list) ? list : [];
  const c = new Date(clearedAt).getTime();
  if (!Number.isFinite(c)) return arr;
  return arr.filter(m => new Date(m && m.date).getTime() > c);
}

// ── v646 · LA RESPUESTA RÁPIDA LLEVA SU ENTRENO ──────────────────────────────────────────
// Medido 21-sep: las respuestas rápidas son más de un tercio de lo que escriben los asesorados
// (18 de ~50) y llegan como texto pelado — «🤕 Algo me dolió» obliga al coach a preguntar «¿en
// qué?». El mensaje viaja con la sesión de HOY que ya está en el historial (se guarda desde la
// 1.ª serie, v483, así que también vale a mitad de entreno).
// 🔒 La sesión se elige por FECHA, nunca por posición (v448: el historial no garantiza orden).
// 🔒 Sin sesión de hoy devuelve null: un contexto de otro día confundiría más que no tenerlo.
// 🔒 Compacto y sin datos de salud: solo lo que se ve en la pantalla del entreno.
const CHAT_CTX_MAX_EX = 8;
function chatMsgContext(sessions, now) {
  const hoy = new Date(now || Date.now());
  const mismoDia = d => { const x = new Date(d); return Number.isFinite(x.getTime()) && x.getFullYear() === hoy.getFullYear() && x.getMonth() === hoy.getMonth() && x.getDate() === hoy.getDate(); };
  let s = null;
  (Array.isArray(sessions) ? sessions : []).forEach(x => {
    if (!x || !x.date || !mismoDia(x.date)) return;
    if (!s || new Date(x.date) > new Date(s.date)) s = x;
  });
  if (!s) return null;
  const ejs = (Array.isArray(s.exercises) ? s.exercises : []).map(e => {
    const sets = (Array.isArray(e && e.sets) ? e.sets : []).filter(x => x && x.done);
    let kg = 0, reps = 0;
    sets.forEach(x => { const k = parseFloat(x.kg) || 0, r = parseInt(x.reps, 10) || 0; if (k > kg || (k === kg && r > reps)) { kg = k; reps = r; } });
    return { n: String(e && e.name || '').slice(0, 60), s: sets.length, kg, reps };
  }).filter(e => e.n && e.s > 0).slice(0, CHAT_CTX_MAX_EX);
  const hechas = Number.isFinite(+s.doneSets) ? +s.doneSets : ejs.reduce((a, e) => a + e.s, 0);
  return {
    sid: s.id || null,
    rutina: String(s.routineName || 'Entreno').slice(0, 60),
    hechas, total: Number.isFinite(+s.totalSets) ? +s.totalSets : null,
    fin: !!s.finishedAt, ejs,
  };
}
// Una línea legible por ejercicio: «Hip Thrust con Barra · 4 series · 80 kg × 10».
function chatCtxExLine(e) {
  if (!e) return '';
  const carga = e.kg > 0 ? ` · ${e.kg} kg × ${e.reps}` : (e.reps > 0 ? ` · ${e.reps} reps` : '');
  return `${e.n} · ${e.s} serie${e.s === 1 ? '' : 's'}${carga}`;
}

// ── v647 · QUIÉN ESPERA RESPUESTA DEL COACH ─────────────────────────────────────────────
// Medido 21-sep: la mitad de las respuestas del coach tardan 13 h o más y 1 de cada 10, 15 días
// o más. Una conversación ESPERA cuando lo último que se ve es de la persona (incluye los avisos
// automáticos de dolor: también piden respuesta) y lleva más de `horas` así.
// 🔒 Mira lo VISIBLE para el coach (su marca de «eliminé», v645): lo que eliminó no le reclama.
// 🔒 Ordenado de la espera más larga a la más corta; empate por nombre (determinista, v360).
const CHAT_WAIT_HOURS = 24;
// v675 · Lo que NO pide respuesta no cuenta como espera (decisión del PO, 25-sep, auditoría F3-2). Dos de
// las cuatro respuestas rápidas del asesorado —«💪 ¡Entrenamiento hecho!» y «🙏 ¡Gracias, coach!»— no
// preguntan nada, y el aviso no se podía apagar sin escribir: el 25-sep marcaba a Carla por un
// «Entrenamiento hecho». Las otras dos (duda, dolor), los avisos automáticos y lo escrito a mano SÍ
// cuentan. El texto es el de los botones de `index.html` EXACTO: un test lo compara contra el marcado.
const CHAT_NO_REPLY_TEXTS = ['💪 ¡Entrenamiento hecho!', '🙏 ¡Gracias, coach!'];
function chatNeedsReply(m) {
  if (!m || m.from !== 'client') return false;
  if (m.media) return true;   // una foto o un video del asesorado siempre merecen mirada
  return !(typeof m.text === 'string' && CHAT_NO_REPLY_TEXTS.indexOf(m.text.trim()) >= 0);
}
function chatAwaiting(clients, msgsById, clearsById, now, horas) {
  const lim = (horas === undefined ? CHAT_WAIT_HOURS : horas) * 3600000;
  const t0 = new Date(now || Date.now()).getTime();
  const out = [];
  (Array.isArray(clients) ? clients : []).forEach(c => {
    if (!c || !c.id || c.suspended) return;
    const vis = msgsVisible((msgsById || {})[c.id], (clearsById || {})[c.id])
      .slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    if (!vis.length || vis[vis.length - 1].from !== 'client') return;
    // desde el PRIMER mensaje sin respuesta (después de la última respuesta del coach)
    let i = vis.length - 1;
    while (i > 0 && vis[i - 1].from === 'client') i--;
    // v675 · de lo que quedó sin respuesta, solo cuenta lo que la pide: se espera desde el primero de ESOS.
    const pide = vis.slice(i).filter(chatNeedsReply);
    if (!pide.length) return;
    const desde = new Date(pide[0].date).getTime();
    if (!Number.isFinite(desde) || t0 - desde < lim) return;
    out.push({ id: c.id, name: c.name || '', desde: pide[0].date, horas: Math.floor((t0 - desde) / 3600000), n: pide.length });
  });
  return out.sort((a, b) => (b.horas - a.horas) || String(a.name).localeCompare(String(b.name)));
}
// «hace 30 h» / «hace 3 días»: lo que el coach lee.
function chatWaitText(horas) {
  if (!(horas >= 0)) return '';
  if (horas < 48) return `hace ${horas} h`;
  return `hace ${Math.floor(horas / 24)} días`;
}
// Las frases guardadas del coach. Sin nada guardado, las de fábrica; lo que él escriba MANDA.
const COACH_QR_DEFAULT = [
  '¡Bien hecho! 💪 Sigue así',
  'Baja un poco la carga y me cuentas cómo te sientes',
  'La próxima sesión subimos el peso',
  'Recibido, lo reviso y te escribo',
];
const COACH_QR_MAX = 8, COACH_QR_LEN = 200;
function coachQuickReplies(saved) {
  if (!Array.isArray(saved)) return COACH_QR_DEFAULT.slice();
  return saved.map(x => String(x == null ? '' : x).trim().slice(0, COACH_QR_LEN)).filter(Boolean).slice(0, COACH_QR_MAX);
}

// ── v648 · «VISTO»: EL ASESORADO SABE QUE SU COACH LEYÓ ────────────────────────────────────
// Lo que lee el coach vive en SUS ajustes (coach_settings.mr), que el celular del asesorado no puede
// leer (RLS por dueño). Por eso al leer se estampa `coachReadAt` en el PERFIL del asesorado, que sí
// viaja a su celular en el refresco en vivo.
// 🔒 Solo se estampa si hay algo NUEVO que marcar (un mensaje suyo posterior a la marca anterior):
//    abrir el chat sin novedades no escribe nada — cada escritura del perfil es una subida.
function coachReadShouldStamp(msgs, prevReadAt) {
  const prev = new Date(prevReadAt).getTime();
  return (Array.isArray(msgs) ? msgs : []).some(m => m && m.from === 'client' &&
    Number.isFinite(new Date(m.date).getTime()) && (!Number.isFinite(prev) || new Date(m.date).getTime() > prev));
}
// Índice del ÚLTIMO mensaje del asesorado que su coach ya vio (-1 si ninguno). La marca va solo en
// ese, como en cualquier chat: repetir «Visto» en cada burbuja es ruido.
function chatSeenIndex(msgs, coachReadAt) {
  const r = new Date(coachReadAt).getTime();
  if (!Number.isFinite(r)) return -1;
  const arr = Array.isArray(msgs) ? msgs : [];
  for (let i = arr.length - 1; i >= 0; i--) {
    const m = arr[i];
    if (!m || m.from !== 'client') continue;
    const t = new Date(m.date).getTime();
    if (Number.isFinite(t) && t <= r) return i;
  }
  return -1;
}

// ── v649 · FOTO O VIDEO EN EL CHAT ──────────────────────────────────────────────────────
// Bucket PRIVADO `chat-media` (migración 20260921_chat_media.sql): todo lo de una pareja vive en
// la carpeta del ASESORADO, suba quien suba. Estos topes son el ESPEJO de los del bucket (20 MB y
// los mismos tipos): un archivo que el servidor va a rechazar se frena aquí con un texto humano.
// 📏 El video se topa también por DURACIÓN (60 s): una técnica se ve en una serie, y el plan gratis
//    de Supabase trae 1 GB para todos.
const CHAT_MEDIA_MAX_BYTES = 20 * 1024 * 1024;
const CHAT_VIDEO_MAX_S = 60;
const CHAT_MEDIA_TYPES = { 'image/jpeg': 'img', 'image/webp': 'img', 'image/png': 'img', 'video/mp4': 'vid', 'video/quicktime': 'vid', 'video/webm': 'vid' };
function chatMediaCheck(f) {
  f = f || {};
  const kind = CHAT_MEDIA_TYPES[String(f.type || '').toLowerCase()];
  if (!kind) return { ok: false, motivo: 'Ese tipo de archivo no se puede enviar. Manda una foto o un video.' };
  if (kind === 'vid') {
    if (!(f.size > 0) || f.size > CHAT_MEDIA_MAX_BYTES) return { ok: false, kind, motivo: `El video pesa demasiado (máximo ${CHAT_MEDIA_MAX_BYTES / 1048576} MB). Graba uno más corto.` };
    if (!(f.duration > 0)) return { ok: false, kind, motivo: 'No se pudo leer ese video. Prueba con otro.' };
    if (f.duration > CHAT_VIDEO_MAX_S + 0.5) return { ok: false, kind, motivo: `El video dura más de ${CHAT_VIDEO_MAX_S} segundos. Con una serie basta.` };
  }
  return { ok: true, kind };
}
// La ruta del archivo: SIEMPRE la carpeta del asesorado. Sin uuid válido no hay ruta (la RLS la
// rechazaría igual, y así no se sube a ciegas).
function chatMediaPath(folderUid, id, kind) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(folderUid || ''))) return null;
  const limpio = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  if (!limpio) return null;
  return `${folderUid}/chat-${limpio}.${kind === 'vid' ? 'mp4' : 'jpg'}`;
}
// Solo se pinta un archivo de la carpeta que se espera: un mensaje con una ruta ajena no se sigue.
function chatMediaPathOk(path, folderUid) {
  return typeof path === 'string' && !!folderUid && path.indexOf(String(folderUid) + '/chat-') === 0 && !/\.\./.test(path);
}

// ── v650 · LAS FOTOS DE PROGRESO VIVEN EN UN BUCKET PRIVADO ────────────────────────────────
// `apex-photos` es PÚBLICO (quien tenga el enlace ve la foto). Las fotos de progreso pasan a
// `progress-photos` (privado, migración 20260921_progress_photos.sql), en la carpeta del
// asesorado; la entrada guarda la RUTA (`path`) y no una URL: el enlace se firma al pintar.
// Allí se quedan solo las fotos de perfil.
const PROGRESS_BUCKET = 'progress-photos';
function progressPhotoPath(folderUid, id) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(folderUid || ''))) return null;
  const limpio = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return limpio ? `${folderUid}/progreso-${limpio}.jpg` : null;
}
function progressPhotoPathOk(path, folderUid) {
  return typeof path === 'string' && !!folderUid && path.indexOf(String(folderUid) + '/progreso-') === 0 && !/\.\./.test(path);
}
// ¿Esta foto todavía vive fuera del bucket privado? (base64 en la fila, o enlace PÚBLICO).
function photoNeedsPrivate(p) {
  if (!p || p.del || p.path || typeof p.src !== 'string') return false;
  return p.src.indexOf('data:image/') === 0 || /\/object\/public\/apex-photos\//.test(p.src);
}
// La entrada ya mudada: sin `src` (ni base64 ni enlace público) y con `mAt` nuevo, para que la
// fusión por modificación (v568) la haga ganar sobre una copia vieja de otro teléfono.
function photoMovedToPrivate(p, path, nowIso) {
  const out = Object.assign({}, p, { path, mAt: nowIso || new Date().toISOString() });
  delete out.src;
  return out;
}

// ── v652 · LA FOTO DE PERFIL TAMBIÉN ES PRIVADA ─────────────────────────────────────────
// Vive en el mismo bucket privado que las de progreso (`progress-photos`), en la carpeta de la
// persona, como `perfil-<marca>.jpg`. El perfil guarda la RUTA (`avatarPath`); `avatar` queda
// solo para lo viejo (base64 dentro de la ficha) mientras se muda.
function profileAvatarPath(folderUid, stamp) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(folderUid || ''))) return null;
  const limpio = String(stamp || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return limpio ? `${folderUid}/perfil-${limpio}.jpg` : null;
}
function profileAvatarPathOk(path, folderUid) {
  return typeof path === 'string' && !!folderUid && path.indexOf(String(folderUid) + '/perfil-') === 0 && !/\.\./.test(path);
}
function clientHasAvatar(c) {
  return !!(c && (c.avatarPath || (typeof c.avatar === 'string' && c.avatar.trim())));
}
// ¿Su foto de perfil todavía vive fuera del bucket privado? (base64 en la ficha o enlace PÚBLICO)
function avatarNeedsPrivate(c) {
  if (!c || c.avatarPath || typeof c.avatar !== 'string') return false;
  return c.avatar.indexOf('data:image/') === 0 || /\/object\/public\/apex-photos\//.test(c.avatar);
}

// Fusiona la fila user_data local (respaldo offline con cambios sin confirmar)
// con la fila recién bajada de la nube. Regla: las COLECCIONES generadas por el
// usuario (historial, PRs, mensajes, peso, medidas, fotos) se UNEN con los merges
// de arriba (nada se pierde); el resto (perfil, rutinas, nutrición — territorio
// del coach) lo manda la nube. Cierra la ventana "entrené offline y Android mató
// la app antes de reconectar" (P0-2 auditoría 2026-07-01). Pura y testeable.
// ── v620 · LA LÁPIDA DE LOS RÉCORDS BORRADOS ─────────────────────────────────────────
// Cuarta víctima de la clase de v566/v568/v614: `prfixDelete` quitaba el récord con `delete` y
// `mergePRs` es una UNIÓN, así que una copia vieja del teléfono lo devolvía en la primera fusión.
// 🔒 La lápida NO vive en la columna `prs` sino en `profile.prTombs`: `refresh_snapshot` cuenta
//    `Object.keys(prs)` para la medalla pública «primer récord», y una lápida ahí dentro
//    contaría como récord. Así no hace falta tocar la edge function.
// 🔒 Tapa el NÚMERO que se borró y nada más (misma regla que `corregidoDe`, v618): un récord de
//    otro valor, o el mismo levantado DESPUÉS del borrado, compite normal. Si no, un teléfono
//    sin red que batió su marca de verdad la perdería contra un borrado que no hablaba de él.
const PR_TOMB_DAYS = 400;   // mismo plazo que las lápidas de medidas/fotos/peso
function prTombsMerge(a, b) {
  const out = {};
  [a, b].forEach(src => {
    if (!src || typeof src !== 'object') return;
    Object.keys(src).forEach(k => {
      const t = src[k]; if (!t || !t.at) return;
      if (!out[k] || new Date(t.at).getTime() > new Date(out[k].at).getTime()) out[k] = t;
    });
  });
  return out;
}
function prTombsPrune(tombs, nowIso) {
  const ahora = new Date(nowIso || Date.now()).getTime(), out = {};
  Object.keys(tombs || {}).forEach(k => {
    const t = new Date(tombs[k] && tombs[k].at).getTime();
    if (Number.isFinite(t) && (ahora - t) / 86400000 <= PR_TOMB_DAYS) out[k] = tombs[k];
  });
  return out;
}
function applyPrTombs(prs, tombs) {
  const out = Object.assign({}, prs && typeof prs === 'object' ? prs : {});
  let removed = 0;
  const tsOf = raw => { if (raw == null || raw === '') return 0; const t = new Date(raw).getTime(); return Number.isFinite(t) ? t : 0; };
  Object.keys(tombs || {}).forEach(k => {
    const t = tombs[k], p = out[k];
    if (!t || !p) return;
    const val = p.val != null ? p.val : (p.kg || 0);
    const setAt = Math.max(tsOf(p.corregido), tsOf(p.date));
    if (val === t.val && setAt <= tsOf(t.at)) { delete out[k]; removed++; }
  });
  return { prs: out, removed };
}
// ── v621 · LA LÁPIDA NO SE PIERDE CUANDO UN TELÉFONO VIEJO GUARDA EL PERFIL ──────────────────
// 🔴 v620 dejó un hueco: `upsertOwn`/`updateClientRow` REEMPLAZAN la columna `profile` entera, y
//    un teléfono con la app abierta desde ANTES del borrado tiene el perfil sin `prTombs`. Con
//    cualquier guardado del perfil (el check-in, un hábito) la lápida se iba de la nube, y con
//    ella la única defensa: la copia vieja de `prs` que ese mismo teléfono sube volvía para quedarse.
// Por eso, antes de escribir, quien escribe pregunta a la nube SOLO sus lápidas y las une a las
// suyas. Pura: recibe lo local y lo de la nube, devuelve el perfil y los récords ya tapados.
// 🔒 Sin lápidas en ningún lado, el perfil sale IDÉNTICO (no inventa `prTombs:{}`).
function foldPrTombs(profile, cloudTombs, prs, nowIso) {
  const base = (profile && typeof profile === 'object') ? profile : {};
  const tombs = prTombsPrune(prTombsMerge(base.prTombs, cloudTombs), nowIso);
  const hay = Object.keys(tombs).length > 0;
  const r = hay ? applyPrTombs(prs, tombs) : { prs: prs, removed: 0 };
  return { profile: hay ? Object.assign({}, base, { prTombs: tombs }) : base, tombs, prs: r.prs, removed: r.removed };
}

// ── v623 · LO QUE EL COACH CAMBIA EN EL PERFIL NO LO PISA UN TELÉFONO ABIERTO (NI AL REVÉS) ──
// v621 cerró la lápida de los récords, pero el defecto era de TODO el perfil: `upsertOwn` y
// `updateClientRow` reemplazan `profile` y `routines` ENTEROS, y cada lado escribe su copia de
// memoria. Un vaso de agua desde un teléfono abierto antes de que el coach registrara un pago
// borraba el pago; una rutina editada desde un panel abierto antes del vaso borraba el vaso. El
// refresco en vivo del asesorado solo trae las RUTINAS, así que el resto no se corrige solo.
// La regla es la de un merge de tres vías, por clave de primer nivel: `base` es lo último que este
// aparato sabe que estaba en la nube. Si ESTE lado no tocó la clave, manda la nube; si solo la
// tocó este lado, manda este lado; si la tocaron los dos, manda el que escribe ahora (es la acción
// que la persona acaba de hacer) — y eso es raro: el coach y el asesorado casi nunca editan la
// misma clave. PURA.
// 🔴 La comparación es CANÓNICA: `jsonb` reordena las claves de los objetos, así que comparar con
//    `JSON.stringify` a pelo daría «cambió» sobre un valor idéntico y este lado ganaría siempre —
//    o sea, el defecto de antes con otra cara.
function canonJSON(v) {
  if (Array.isArray(v)) return '[' + v.map(canonJSON).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
    .map(k => JSON.stringify(k) + ':' + canonJSON(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}
function mergeProfile3(base, local, cloud) {
  const b = (base && typeof base === 'object') ? base : {};
  const l = (local && typeof local === 'object') ? local : {};
  const c = (cloud && typeof cloud === 'object') ? cloud : {};
  const out = {};
  new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(c)]).forEach(k => {
    const tocoLocal = canonJSON(l[k]) !== canonJSON(b[k]);
    const v = tocoLocal ? l[k] : c[k];
    if (v !== undefined) out[k] = v;               // una clave borrada del lado que manda, se va
  });
  return out;
}
// El perfil y las rutinas de una fila, juntos. Las rutinas van como UNA clave (el plan se edita
// entero). Las lápidas de récords (v620/v621) no siguen la regla de «uno manda»: se UNEN siempre.
function mergeOwnRow3(base, local, cloud) {
  const B = base || {}, L = local || {}, C = cloud || {};
  let profile = mergeProfile3(B.profile, L.profile, C.profile);
  const tombs = prTombsMerge(L.profile && L.profile.prTombs, C.profile && C.profile.prTombs);
  if (Object.keys(tombs).length) profile = Object.assign({}, profile, { prTombs: tombs });
  const r = mergeProfile3({ r: B.routines }, { r: L.routines }, { r: C.routines }).r;
  return { profile, routines: Array.isArray(r) ? r : (Array.isArray(L.routines) ? L.routines : []) };
}

function mergeAuthRow(localRow, cloudRow) {
  localRow = localRow || {}; cloudRow = cloudRow || {};
  const out = Object.assign({}, cloudRow);
  const pair = (fn, l, c) => fn({ x: l }, { x: c }).x;
  out.history = pair(mergeHistory, localRow.history || [], cloudRow.history || []);
  out.prs = pair(mergePRs, localRow.prs || {}, cloudRow.prs || {});
  // 🔴 Los récords se pueden BORRAR (v620): la unión de arriba los resucitaría. Las lápidas de
  //    los DOS lados se unen, viajan en el perfil, y tapan lo que se borró.
  const _tombs = prTombsMerge(localRow.profile && localRow.profile.prTombs, cloudRow.profile && cloudRow.profile.prTombs);
  if (Object.keys(_tombs).length) {
    out.profile = Object.assign({}, cloudRow.profile || {}, { prTombs: _tombs });
    out.prs = applyPrTombs(out.prs, _tombs).prs;
  }
  out.msgs = mergeMsgs(localRow.msgs, cloudRow.msgs);
  // 🔴 El peso tampoco usa la unión por fecha: desde v614 se puede BORRAR, y una unión no sabe
  //    de borrados — la toma eliminada volvía de la nube en la primera fusión tras entrenar
  //    sin conexión. `mergeBodyweight` fusiona por día y deja ganar la modificación más reciente.
  out.bodyweight = pair((l, c) => mergeBodyweight(l, c), localRow.bodyweight || [], cloudRow.bodyweight || []);
  // 🔴 Las medidas NO usan la unión por fecha: desde v566 se pueden BORRAR, y una unión
  //    no sabe de borrados — lo eliminado en un teléfono volvía desde la copia de la nube.
  //    `mergeMedidas` fusiona por id y deja ganar a la modificación más reciente.
  out.medidas = pair((l, c) => mergeMedidas(l, c), localRow.medidas || [], cloudRow.medidas || []);
  // 🔴 Las fotos tampoco usan la unión por fecha: desde v568 se pueden BORRAR, y una unión
  //    no sabe de borrados — la foto eliminada volvía de la nube apuntando a un archivo que
  //    `deletePhotoFromStorage` ya había borrado, o sea un recuadro roto.
  out.photos = pair((l, c) => mergePhotos(l, c), localRow.photos || [], cloudRow.photos || []);
  return out;
}

// Retorno de OAuth (Google): GoTrue devuelve los ERRORES del vínculo/login por la
// URL de redirect (#error=…&error_code=…&error_description=…), NO en el valor de
// retorno de linkIdentity/signInWithOAuth — y supabase-js (detectSessionInUrl)
// consume el hash al crear el cliente. Sin parsear esto ANTES, la app tiraba los
// errores a la basura y "Conectar mi Google" fallaba en silencio (caso Luisa
// 2026-07-02). Pura y testeable: recibe hash y search crudos.
function parseOAuthReturn(hash, search) {
  const out = { error: '', code: '', desc: '' };
  const read = (raw, strip) => {
    try {
      const p = new URLSearchParams(String(raw || '').replace(strip, ''));
      out.error = out.error || p.get('error') || '';
      out.code = out.code || p.get('error_code') || '';
      out.desc = out.desc || p.get('error_description') || '';
    } catch (e) { /* URL malformada → sin error */ }
  };
  read(hash, /^#/); read(search, /^\?/);
  // error_description llega con + por espacios (form-encoding sobre el fragment)
  out.desc = out.desc.replace(/\+/g, ' ');
  return out;
}

// ══════════════════════════════════════════════════════════════════════
// AGREGADOS DE ACTIVIDAD POR FECHA (dashboard del coach)
// ──────────────────────────────────────────────────────────────────────
// Todas reciben `now` como parámetro (nunca llaman new Date() implícito sobre
// la "fecha de hoy"): así son deterministas y testeables. Operan en zona local
// del navegador. Se agruparon aquí porque la lógica de fechas es la más
// propensa a bugs sutiles (p.ej. mezclar el mismo día de la semana pasada con
// hoy) y antes vivía suelta en index.html, sin tests.
const MS_DAY = 86400000;
const _DOW = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

// Medianoche local (timestamp) del día al que pertenece `d`.
function localDayStart(d) {
  const x = new Date(d);
  return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
}

// Barras de retención: cuenta PERSONAS por DÍA DE CALENDARIO real en los últimos 7 días (v758: antes contaba sesiones, y la
// lista «quién entrenó» de cada día —una fila por persona— no cuadraba con el número de la barra cuando alguien hacía 2 entrenos).
// Devuelve 7 entradas de hace 6 días (i=0) a hoy (i=6): [{ms, label, dow, dia, count, sesiones, people:[{id, routines, sesiones, ultima}]}]; `ms` = la medianoche local de ese día (la FECHA que lo identifica).
// `count` = people.length; `sesiones` = cuántas sesiones hubo ese día (una persona con 2 entrenos suma 1 a `count` y 2 a `sesiones`).
// `clientIds` (opcional) limita a las personas que existen: así la barra y la lista de cada día hablan de la misma gente.
// v759 · TODAS las cifras «de la semana» (el %, «Sesiones semana», el reporte) salen de `semanaEntreno`, que se construye SOBRE esta
// función: una sola ventana (7 días de calendario, hoy incluido) y un solo filtro de personas.
// CLAVE: agrupa por fecha local, NO por getDay() — si agrupara por día de la
// semana, las sesiones del mismo día de la semana pasada caerían en la columna
// de "hoy" y mostrarían entrenos fantasma (bug real, 2026-06-02).
function retentionByDay(history, now, clientIds) {
  const startToday = localDayStart(now || new Date());
  const solo = clientIds ? new Set(clientIds) : null;
  const bars = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(startToday - (6 - i) * MS_DAY);
    return { ms: localDayStart(d), label: _DOW[d.getDay()], dow: d.getDay(), dia: d.getDate(), count: 0, sesiones: 0, people: [] };
  });
  Object.keys(history || {}).forEach(id => {
    if (solo && !solo.has(id)) return;
    ((history || {})[id] || []).forEach(s => {
      const idx = 6 - Math.round((startToday - localDayStart(s.date)) / MS_DAY);
      if (!(idx >= 0 && idx <= 6)) return;
      let p = bars[idx].people.find(x => x.id === id);
      if (!p) { p = { id, routines: [], sesiones: 0, ultima: 0 }; bars[idx].people.push(p); bars[idx].count++; }
      p.sesiones++; bars[idx].sesiones++;
      const t = new Date(s.date).getTime(); if (t > p.ultima) p.ultima = t;
      const rn = s.routineName || s.name;
      if (rn && !p.routines.includes(rn)) p.routines.push(rn);
    });
  });
  return bars;
}

// v759 · LA semana de entreno: la única fuente de todas las cifras «de la semana» (el % de «entrenaron esta semana», «Sesiones semana»
// del Inicio y el reporte de Sesiones). Se construye SOBRE `retentionByDay`: la misma ventana (7 días de calendario, hoy incluido) y el
// mismo filtro de personas, así que el % y las barras no pueden contar distinto. Antes eran tres ventanas (7×24 h para el %, 7×24 h
// sobre TODO el historial para «Sesiones semana», 7 días de calendario para las barras) y el Inicio se contradecía.
// Devuelve {dias (los 7 de retentionByDay), personas (la unión, una vez cada una, con sesiones y última, de más a menos sesiones),
// total (sesiones de los 7 días), desde (el día más viejo de la ventana)}.
function semanaEntreno(history, now, clientIds) {
  const dias = retentionByDay(history, now, clientIds);
  const por = new Map();
  dias.forEach(d => d.people.forEach(p => {
    let x = por.get(p.id);
    if (!x) { x = { id: p.id, sesiones: 0, ultima: 0, routines: [] }; por.set(p.id, x); }
    x.sesiones += p.sesiones;
    if (p.ultima > x.ultima) x.ultima = p.ultima;
    p.routines.forEach(r => { if (!x.routines.includes(r)) x.routines.push(r); });
  }));
  const personas = [...por.values()].sort((a, b) => b.sesiones - a.sesiones || b.ultima - a.ultima);
  return { dias, personas, total: dias.reduce((t, d) => t + d.sesiones, 0), desde: dias[0] };
}

// Clientes que entrenaron HOY (mismo día de calendario local que `now`).
// Devuelve [{client, sessions}] ordenado por la sesión más reciente (desc).
function clientsTrainedToday(clients, history, now) {
  const today = localDayStart(now || new Date());
  return (clients || [])
    .map(c => {
      const sess = ((history && history[c.id]) || []).filter(s => localDayStart(s.date) === today);
      return sess.length ? { client: c, sessions: sess } : null;
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.sessions[0].date) - new Date(a.sessions[0].date));
}

// ¿Una sesión ya está TERMINADA (no una serie suelta a media sesión)? La marca `finishedAt` la
// ponen los DOS flujos de fin (100% en updateClientProgress y "Finalizar temprano" en
// finishSessionEarly); una sesión 100% del historial VIEJO (sin flag) también cuenta por
// doneSets>=totalSets. Una parcial en curso (marcó 1 serie pero sigue entrenando) → false. PURA.
function sessionFinished(s) {
  if (!s) return false;
  if (s.finishedAt) return true;
  const ds = +s.doneSets || 0, ts = +s.totalSets || 0;
  return ts > 0 && ds >= ts;
}

// ¿El asesorado ya TERMINÓ un entrenamiento HOY? CUALQUIER rutina finalizada cuenta, no solo la
// del día: si el lunes de pierna FINALIZÓ la de espalda, igual entrenó. Una parcial EN CURSO no
// cuenta → la tarjeta "ya entrenaste" JAMÁS pisa un entreno a medias (bug v366). PURA. `sessions`
// = historial del asesorado (DB.history[id]); `now` opcional. Determinista por día LOCAL.
function finishedTrainingToday(sessions, now) {
  const today = localDayStart(now || new Date());
  return (sessions || []).some(s => s && localDayStart(s.date) === today && sessionFinished(s));
}

// Días enteros transcurridos desde la sesión MÁS RECIENTE (busca el máximo, no
// asume orden). Sin sesiones → Infinity (cuenta como "inactivo desde siempre").
function daysSinceLastSession(sessions, now) {
  const ref = (now ? new Date(now) : new Date()).getTime();
  let last = 0;
  (sessions || []).forEach(s => { const t = new Date(s.date).getTime(); if (t > last) last = t; });
  if (!last) return Infinity;
  return Math.floor((ref - last) / MS_DAY);
}

// ── Racha de entrenamiento: días de CALENDARIO consecutivos con ≥1 sesión,
// terminando HOY o AYER (no se rompe por no haber entrenado aún hoy). Si la última
// sesión fue hace 2+ días, la racha es 0. Varias sesiones el mismo día cuentan 1.
function workoutStreak(sessions, now) {
  const days = new Set();
  (sessions || []).forEach(s => { const d = new Date(s && s.date); if (!isNaN(d.getTime())) days.add(d.toDateString()); });
  if (!days.size) return 0;
  const cursor = now ? new Date(now) : new Date();
  // Si hoy aún no entrena, la racha puede seguir viva desde ayer.
  if (!days.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(cursor.toDateString())) { streak++; cursor.setDate(cursor.getDate() - 1); }
  return streak;
}

// ── Récord de racha: la racha de días de CALENDARIO consecutivos MÁS LARGA en todo
// el historial (vigente o pasada). Varias sesiones el mismo día cuentan 1. Pura/testeable.
function longestStreak(sessions) {
  const days = [...new Set((sessions || [])
    .map(s => { const d = new Date(s && s.date); return isNaN(d.getTime()) ? null : localDayStart(d); })
    .filter(v => v != null))].sort((a, b) => a - b);
  if (!days.length) return 0;
  let best = 1, cur = 1;
  for (let i = 1; i < days.length; i++) {
    const gap = days[i] - days[i - 1];
    if (gap === MS_DAY) { cur++; if (cur > best) best = cur; }
    else if (gap !== 0) cur = 1;
  }
  return best;
}

// ── Racha SEMANAL (decisión Camilo 2026-07-06): semanas de calendario (Lunes→Domingo)
// consecutivas CUMPLIENDO la meta de días del plan. La racha por días consecutivos
// castigaba al que entrena 3/sem (nunca pasaba de 2). La semana EN CURSO no rompe la
// racha mientras no termine; si ya cumplió, la extiende. Sin DST en Colombia (UTC-5
// fijo) → aritmética de 7 días exacta. Puras/testeables.

// Meta de días/semana del plan: rutinas con día real (≠ Libre) o client.days; clamp 1–7.
function planDays(client) {
  client = client || {};
  const fromRoutines = (client.routines || []).filter(r => r && r.day && r.day !== 'Libre').length;
  const d = fromRoutines || parseInt(client.days) || 3;
  return Math.max(1, Math.min(7, d));
}

// ── TOPE DE LO QUE SE REGISTRA EN UNA SERIE (2026-07-30) ─────────────────────────────
// MEDIDO en producción: hay **800.000.090 kg** guardados en un curl femoral y 200.000 en un
// pullover. Sin tope, un dedo gordo en el teclado entra tal cual al historial y de ahí contamina
// para SIEMPRE: el récord personal de ese ejercicio, la gráfica de progreso y el `totalVol` que
// alimenta las medallas (había una sesión con volumen de 12 mil millones).
// Los topes son generosos a propósito — el récord mundial de peso muerto ronda los 500 kg, así
// que 1.000 no le estorba a nadie real y sí ataja el error de digitación.
const LOG_MAX = { kg: 1000, lastre: 1000, reps: 999, min: 600, dist: 999, rir: 3 };   // v682: rir 0..3 (3 = «3 o más»)
function clampLogValue(field, val) {
  const max = LOG_MAX[field];
  if (max == null) return val;                    // campo sin tope definido → intacto
  if (val === '' || val == null) return val;      // borrar el campo sigue siendo válido
  const n = parseFloat(val);
  if (!isFinite(n)) return val;                   // basura → la deja pasar, no es lo nuestro
  if (n < 0) return '0';
  if (n > max) return String(max);
  return val;                                     // dentro de rango → literal, sin reformatear
}

// ── AUTO-CURA DE VALORES ABSURDOS YA GUARDADOS (2026-07-30) ──────────────────────────────────
// `clampLogValue` impide que entren nuevos, pero NO limpia los que ya están: en producción había
// un «Curl Femoral Tumbado» con 800.000.090 kg y un «Pullover en Polea» con 200.000, más un
// RÉCORD falso de 200.000 kg en el perfil de esa persona. Eso contamina la gráfica de progreso,
// el volumen total y las medallas del snapshot de comunidad, para siempre.
//
// POR QUÉ VA EN EL CLIENTE Y NO SOLO EN LA NUBE: la app es offline-first y el dispositivo pisa al
// servidor. Arreglar solo en Supabase no dura — el teléfono vuelve a empujar el valor viejo en el
// siguiente sync. Mismo patrón que `stripFixtureSessions`: se sanea AL CARGAR y, si algo cambió,
// se persiste. Así cada teléfono se cura solo la próxima vez que abra.
//
// QUÉ HACE, y qué NO: pone en BLANCO el valor imposible (la serie sigue contando como hecha, con
// sus repeticiones) y recalcula el volumen de esa sesión. **NO inventa un peso.** Poner el tope
// (1.000) sería afirmar que alguien levantó 1.000 kg, que es tan falso como el dato original.
const _SANE_MAX = { kg: 1000, lastre: 1000, reps: 999, secs: 86400, min: 600, dist: 999 };
function _saneNum(v, max) {
  // true = hay que borrarlo. Solo toca lo que es un número FUERA de rango; el texto raro, el
  // vacío y el 0 se dejan como están (no es asunto de esta función).
  if (v === '' || v == null) return false;
  const n = parseFloat(v);
  if (!isFinite(n)) return false;
  return n < 0 || n > max;
}
// ── Cordura RELATIVA: el cero de más que el tope absoluto no ve ────────────
// 🔴 El tope de `_SANE_MAX.kg` (1.000) atrapa el 800.000.090 de v417 pero deja pasar los
// **200 kg × 12** que una asesorada tiene sellados como récord de peso muerto piernas rígidas
// (medido en producción 2026-08-03, en 5 fechas). 200 es un número «posible» en abstracto; lo
// que lo delata es que **sus otras dos series de ESE MISMO día fueron de 20 kg**.
// La regla es relativa a la propia persona y DENTRO de la sesión, no un absoluto:
//   · un cero de más CONVIVE con valores normales el mismo día (20 / 20 / 200)
//   · progresar hace que el valor nuevo SEA el normal (todas las series suben a la vez)
// Medido sobre la base real: con el criterio absoluto se marcaban 21 series y **la mayoría era
// PROGRESO REAL** (alguien que pasó de 2,5 a 10 kg). Con este, 9 series y ninguna es progreso.
const _SANE_REL_FACTOR = 4;    // veces la mediana de las OTRAS series del ejercicio ese día
const _SANE_REL_MIN_SETS = 3;  // por debajo de 3 no hay con qué comparar: no se acusa a nadie
function _medianOf(nums) {
  const s = nums.slice().sort((a, b) => a - b);
  const n = s.length;
  if (!n) return 0;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}
// ¿El kg de la serie `i` es imposible frente a las otras series del mismo ejercicio ese día?
function _saneRelKg(sets, i) {
  const kgs = (sets || []).map(s => parseFloat(s && s.kg)).map(k => (isFinite(k) && k > 0 ? k : null));
  if (kgs.filter(k => k != null).length < _SANE_REL_MIN_SETS) return false;
  const mio = kgs[i];
  if (mio == null) return false;
  const otros = kgs.filter((k, j) => j !== i && k != null);
  if (otros.length < _SANE_REL_MIN_SETS - 1) return false;
  const m = _medianOf(otros);
  return m > 0 && mio >= _SANE_REL_FACTOR * m;
}
// Hermano del anterior para las repeticiones (v593). Mismo criterio, mínimo de series propio.
function _saneRelReps(sets, i) {
  const reps = (sets || []).map(x => (x && x.reps != null) ? x.reps : null);
  if (reps.filter(r => r != null && r !== '').length < _SANE_REL_MIN_SETS_REPS) return false;
  return repsOutlier(reps, i);
}

// Versión para el MOMENTO DE ANOTAR: recibe los kg que ya lleva ese ejercicio hoy y dice si el
// de la posición `i` desentona. Misma regla que la auto-cura, para que la app no avise de algo
// que después no limpia (ni al revés). AVISA, no bloquea: un día pesado de verdad se confirma.
// ── Tope RELATIVO A LA PROPIA PERSONA (pedido del PO, 2026-08-08) ────────────────────────────
// El tope duro de 1.000 kg (v417) atrapa el disparate absoluto y `kgOutlier` atrapa el cero de más
// comparando con las OTRAS series de ese día. Entre los dos queda un hueco por el que se cuela
// justo lo que el PO reporta: «a este niño le parece muy divertido poner un millón de kilos».
//   · 1.000 kg es «posible» en abstracto, así que 800 en una prensa pasa el tope.
//   · Y si lo pone en TODAS las series, la mediana del día también es 800 → `kgOutlier` no salta.
// Aquí la referencia es **su propia mejor marca en ESE ejercicio**, que es la única que sabe que
// 200 kg en una patada de glúteo es imposible aunque en un peso muerto no lo sea.
//
// 🔬 UMBRAL DERIVADO MIDIENDO, no escrito de memoria (1.258 series reales de la nube):
//   · solo `> 2×` marcaba 14 series, y muchas eran progreso REAL — doblar de 5 a 10 kg en un
//     accesorio es normal; doblar de 100 a 200 es imposible. Por eso hacen falta LAS DOS
//     condiciones: el múltiplo Y un salto absoluto de +20 kg.
//   · sin referencia previa en ese ejercicio (28,6% de las series), cae a su mejor marca GLOBAL.
//   Con la regla completa dispara en **9 de 1.258 (0,7%)**, una cada 140 series.
const KG_CONFIRM_FACTOR = 2, KG_CONFIRM_SALTO = 20, KG_CONFIRM_PISO = 120;
function kgConfirmLimit(bestEx, bestGlobal) {
  const be = parseFloat(bestEx) || 0;
  if (be > 0) return Math.max(KG_CONFIRM_FACTOR * be, be + KG_CONFIRM_SALTO);
  const bg = parseFloat(bestGlobal) || 0;
  return Math.max(KG_CONFIRM_FACTOR * bg, KG_CONFIRM_PISO);
}
// ¿Hay que pedirle que confirme este peso? PURA. No bloquea nada por sí sola: quien la llama
// decide, y la decisión del PO es que no se acepte hasta confirmar (un día pesado de verdad se
// confirma una vez y sigue; el que está jugando se topa siempre, aunque lo ponga en todas las series).
function kgNeedsConfirm(kg, bestEx, bestGlobal) {
  const v = parseFloat(kg);
  if (!isFinite(v) || v <= 0) return false;
  return v > kgConfirmLimit(bestEx, bestGlobal);
}

// ══════════════════════════════════════════════════════════════════════
// EL CALENTAMIENTO NO REPITE LO QUE YA VIENE (v594)
// ──────────────────────────────────────────────────────────────────────
// Reporte del PO (8-sep): *«he visto varios donde pones para calentar sentadillas peso corporal
// y en activación vuelves a poner sentadillas, en rutinas donde se arranca con sentadillas peso
// corporal; eso termina siendo redundante»*.
//
// Es estructural, no un descuido: `buildWarmup` toma **los dos primeros** de cada pool, y resulta
// que movilidad de rodilla trae `wr2` «Sentadilla de movilidad lenta» de segunda y activación
// inferior trae `wai1` «Sentadilla con peso corporal» de primera. Con eso, CUALQUIER día de
// pierna o glúteo se lleva las dos.
//
// Medido el 8-sep con la función REAL sobre las 105 rutinas vivas con calentamiento automático:
//   · **54 llevan dos SENTADILLAS** · **52 llevan dos ZANCADAS** («Estocada con rotación» en
//     movilidad + «Desplante alterno» en activación) — o sea que no era solo la sentadilla.
//   · **26 además ARRANCAN con una sentadilla**; en 4 de ellas el primer ejercicio es la misma
//     sentadilla SIN CARGA, o sea el mismo movimiento tres veces.
//
// Decisión del PO, que es entrenador y por eso la tomó él:
//   1. el calentamiento **nunca repite un patrón dentro de sí mismo**;
//   2. si el primer ejercicio de la sesión es ese mismo patrón **SIN CARGA**, la activación sobra
//      —es literalmente la primera serie—;
//   3. si arranca con la versión **CON CARGA** (barra, Smith, pendular), la activación con peso
//      corporal **se queda**: ahí es una serie de aproximación, no una repetición.
//
// 🔒 La lista es ESTRECHA a propósito y solo nombra patrones que EXISTEN en la biblioteca de
// calentamiento: una regla ancha aquí borraría trabajo legítimo, que es el error de v424.
const WU_PATTERNS = [
  ['sentadilla', /\bsentadill|\bsquat\b/i],
  ['zancada', /\bdesplante|\bzancada|\bestocada|\blunge\b|\bb[úu]lgara/i],
  ['bisagra', /peso muerto|bisagra de cadera|buenos d[íi]as/i],
  ['empuje', /flexi[óo]n de pecho|flexi[óo]n inclinada|\blagartija|push.?up/i],
  ['plancha', /\bplancha\b/i],
  ['talones', /\btalones\b|pantorrilla/i],
];

// El patrón de movimiento de un ejercicio, por su nombre. PURA. null = no es de los que colisionan.
function wuMovePattern(nombre) {
  const t = String(nombre == null ? '' : nombre);
  const hit = WU_PATTERNS.find(([, re]) => re.test(t));
  return hit ? hit[0] : null;
}

// Los patrones con los que un calentamiento NO debe volver a cargar, mirando lo que la sesión ya
// trae. PURA: recibe los ejercicios de la sesión y una forma de saber si uno lleva carga.
// 🔒 Solo cuenta el PRIMER ejercicio: es con el que la persona arranca en frío, y es el único al
// que la activación podría estar duplicando. Mirar la sesión entera vaciaría el calentamiento de
// un día de pierna.
// 🔒 Y solo si va SIN CARGA (regla 3 del PO): con barra o en máquina, la versión con peso corporal
// es una aproximación legítima y se queda.
function wuSessionPatterns(exercises, esConCarga) {
  const primero = (Array.isArray(exercises) ? exercises : [])[0];
  if (!primero) return [];
  const p = wuMovePattern(primero.name);
  if (!p) return [];
  const conCarga = typeof esConCarga === 'function' ? !!esConCarga(primero) : false;
  return conCarga ? [] : [p];
}

// ── EL CALENTAMIENTO SIGUE AL PLAN, NO AL CALENDARIO (v644) ────────────────────────────
// 🔴 De cada grupo el motor tomaba SIEMPRE los dos primeros, así que del 3.º en adelante solo se
// llegaba si el filtro de lesiones quitaba a uno de los dos de arriba. Medido el 20-sep corriendo
// el motor real sobre los 10 músculos × 5 tipos de primer ejercicio × los 3 perfiles de limitación
// que existen: **24 piezas alcanzables de 34, y 10 imposibles**. Una corrección clínica sobre una
// de esas 10 no la habría visto nadie jamás.
//
// 🔒 DECISIÓN DEL PO (20-sep), y es la que manda sobre el mecanismo: **NADA de rotar por día.**
// Un calentamiento se hace bien cuando la persona se lo sabe; barajarlo cada mañana lo vuelve algo
// que hay que leer. El desplazamiento se DERIVA DE LA RUTINA: mientras el plan no cambie, el
// calentamiento es el mismo para siempre — y cuando el coach lo modifica, se mueve.
//
// «Dependiendo de qué tanto se modifique» se implementa sumando un valor por ejercicio: cambiar
// uno de seis mueve UN término de la suma; cambiar cuatro mueve cuatro, así que cuanto más se
// toca la rutina más probable es que el calentamiento cambie. Honestidad sobre el límite: es
// aritmética modular, así que un cambio grande PUEDE caer en el mismo puesto — lo que se garantiza
// es que el calentamiento no se mueve solo, no que se mueva siempre que se toque el plan.
//
// 🔒 Se deriva del plan GUARDADO, nunca de la rutina que ya adaptó el ánimo del día: si mirara esa,
//    el calentamiento cambiaría con «hoy estoy cansada», que es rotar por día con otro nombre.
function wuRotForRoutine(routine) {
  const r = routine || {};
  const exs = Array.isArray(r.exercises) ? r.exercises : [];
  if (!exs.length) return 0;
  let acc = 0;
  for (const e of exs) {
    if (!e) continue;
    const s = String(e.id || e.name || '') + '|' + String(e.muscle || '');
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003;
    acc += h;
  }
  return acc % 1000003;
}

function wuTake(pool, n, rot) {
  const p = Array.isArray(pool) ? pool : [];
  const k = Math.max(0, Math.min(n | 0, p.length));
  if (!k) return [];
  const r = (!isFinite(rot) || rot < 0) ? 0 : Math.floor(rot) % p.length;
  const out = [];
  for (let i = 0; i < k; i++) out.push(p[(r + i) % p.length]);
  return out;
}

// ── EL CALENTAMIENTO POR RECETA (v721, 24-oct-2026) ─────────────────────────────────────
// 🔴 EL MOTOR VIEJO ELEGÍA POR MÚSCULO: sumaba los grupos de la rutina y tomaba dos piezas de cada
// zona. Por eso los dos días de glúteo (GP_A y GP_B) recibían casi el mismo calentamiento y NINGUNO
// traía activación de glúteo: el grupo de activación inferior era sentadilla, desplante, bisagra y
// talones. Lo midieron Coach Pro y Valery el 23-oct (`docs/calentamiento-2026-10-23/`) y el PO aprobó
// el reemplazo el 24-oct («me gusta el nuevo método de calentamiento, vamos a probarlo»): UNA RECETA
// FIJA POR TIPO DE SESIÓN, en cuatro pasos — cardio suave, movilidad del día, activación y las series
// de aproximación de cada ejercicio, que ya existían.
//
// ⚕️ LAS CADENAS SON DE LAURA (dictamen vinculante, `laura.md` §2), no un detalle de implementación:
//  · cada hueco es una CADENA ORDENADA escrita a mano: si la primera pieza cae por la zona de la
//    persona entra la siguiente, y si ninguna sirve el hueco queda VACÍO. **Jamás** se cae a
//    «cualquier pieza del grupo»: un calentamiento de menos no hace daño, uno contraindicado sí;
//  · la cadena se evalúa contra la UNIÓN de las zonas declaradas, y una pieza ya puesta no se repite;
//  · el par `[A, B]` al frente de una cadena es lo ÚNICO que mueve el desplazamiento de v644 (el que
//    sale del plan guardado): el resto de la receta es fija. «Fija» no es «inmune»: el filtro corre
//    igual sobre ella, y con tobillo declarado un día de pierna pierde sus dos fijas.
// 🔒 Cambiar el mecanismo CADUCA el dictamen que lo cubría (lección de v644). Estas recetas están
//    barridas por Laura contra las 11 zonas; el test recorre recetas × zonas solo, pero una pieza
//    NUEVA en una cadena necesita su casilla en la matriz de ella antes de entrar.
// 🔒 Los cortes del PO (24-oct, sobre la página que vio): GP_A sin `wr2` y GP_B sin el par 90/90 o
//    estocada, para que los días de glúteo queden en 7 movimientos con el cardio.
// ── v761 · EL CALENTAMIENTO NUEVO: POSICIÓN Y ORDEN FIJO (aprobado por el dueño el 28-nov, «calentamiento aprobado») ──
// Cada pieza de la biblioteca lleva `pos`: 'cardio' | 'piso' (colchoneta: cuatro apoyos, boca arriba o de lado) | 'pie'
// (de pie, banco, barra, pared). TODO calentamiento que se pinte —el automático, el manual del coach y el que arma la
// persona— sale en tres grupos y en este orden: 1 · cardio suave → 2 · la colchoneta, TODO SEGUIDO → 3 · de pie. Es
// lo que pidió el dueño: «si toca hacer varios en la colchoneta, que estén seguidos, en lugar de estar parándose y
// acostándose». Un grupo vacío no se pinta; dentro de cada grupo manda el orden de la lista.
// 🔒 Las recetas se escriben YA por grupo, y cada cadena de alternas es del MISMO grupo: así una lesión que quita la
//    primera pieza no mezcla colchoneta y de pie. Eso lo afirma la suite (no se «corrige» al ejecutar, v721).
const WU_POS = ['cardio', 'piso', 'pie'];
// Los rótulos del grupo (los de la maqueta aprobada): el número va primero y el apunte después.
const WU_POS_ROTULO = {
  cardio: { n: 1, titulo: 'CARDIO SUAVE', apunte: '' },
  piso: { n: 2, titulo: 'EN LA COLCHONETA', apunte: 'todo seguido' },
  pie: { n: 3, titulo: 'DE PIE', apunte: 'ya para entrenar' },
};
// Piezas RETIRADAS (raras o fuera de la lista aprobada). No se borran de la biblioteca —hay listas guardadas, del coach
// y de las personas, que traen sus ids— pero no salen en recetas, ni en «Agregar», ni en «Cambiar»; una lista guardada
// que traiga una se pinta con su REEMPLAZO. Si el reemplazo ya está en la lista, solo se quita (`wuListaVigente`).
const WU_RETIRADAS = {
  wah2: 'wa3', wh3: 'wh1', we4: 'wa1', wac5: 'we1', wc3: 'wc1', wc5: 'wb2', wa5: 'wah1', wac3: 'we5',
  wr2: 'wai1', wr3: 'wb1', wa4: 'wh1', wm2: 'wm1', wm3: 'wm1',
};
// Las piezas de ACTIVACIÓN (las que entrenan al músculo, no solo lo sueltan): son a las que se les aplica la regla 2
// de v594 (no repetir el primer ejercicio de la sesión si va sin carga). La suite exige que coincidan con los grupos
// `activacion_*` de la biblioteca, para que una pieza nueva no nazca fuera de la regla.
const WU_ACT_IDS = new Set(['wa1', 'wa3', 'wa6', 'wah1', 'wc4', 'wag1', 'wag2', 'wag3', 'wai1', 'wai2', 'wai3', 'wai4',
  'wac1', 'wac2', 'wac4']);
// La receta de cada tipo de sesión. `piso` y `pie` son listas de HUECOS; cada hueco es una cadena de alternas
// (la primera que no cae por la zona de la persona gana, y si ninguna sirve el hueco queda VACÍO: jamás se cae a «una
// pieza cualquiera del grupo», v721). Un hueco cuyo primer elemento es una lista `[['a','b']]` es un PAR que mueve el
// desplazamiento del plan guardado (`wuRotForRoutine`, v644): lo ÚNICO que rota. `imp` suma huecos de pie si la sesión
// trae saltos o trote. El cardio es el paso 1 de toda receta (`gen`).
// 🔒 `wac2` (dead bug) va SIEMPRE al final de su grupo en el día de core (Laura §3.2: la app aún no lee diástasis).
const WU_RECIPES = {
  EMPUJE:         { label: 'Empuje', gen: { min: 3 },
                    piso: [[['we2', 'we1']]], pie: [['wh1'], ['wh2'], ['wa3'], ['wa1', 'wah1']] },
  TRACCION:       { label: 'Tirón', gen: { min: 3 },
                    piso: [['we1', 'we2'], ['we2', 'we1']], pie: [['wh1'], ['wa3'], ['wah1'], ['wa6', 'wh2']] },
  PIERNA:         { label: 'Pierna', gen: { min: 4, maq: 'bici' },
                    piso: [['wc4', 'wag3'], ['wag1', 'wag3']], pie: [['wb1', 'wc1'], ['wb2', 'wc1'], ['wai1', 'wai4']] },
  TREN_SUP:       { label: 'Tren superior', gen: { min: 3 },
                    piso: [[['we2', 'we1']]], pie: [['wh1'], ['wh2'], ['wa3'], ['wah1']] },
  HOMBROS_BRAZOS: { label: 'Hombros y brazos', gen: { min: 3 },
                    piso: [], pie: [['wh1'], ['wh2'], ['wa3'], [['wm1', 'wah1']]] },
  CARDIO_CORE:    { label: 'Cardio y core', gen: { min: 3 },
                    piso: [['we1', 'we2'], ['wac4', 'wac2'], ['wac2']], pie: [['wc1']], imp: [['wt1'], ['wai4']] },
  FULL_BODY:      { label: 'Cuerpo completo', gen: { min: 4 },
                    piso: [['we1', 'we2'], ['wc4', 'wag3']], pie: [['wb1', 'wc1'], ['wai1', 'wai4'], ['wh1'], ['wa3']] },
  GP_A:           { label: 'Glúteo y pierna', gen: { min: 5 },
                    piso: [['wc4', 'wag3'], ['wag1', 'wag3']], pie: [['wb1', 'wc1'], ['wb2', 'wc1'], ['wag2', 'wai4']],
                    reps: { wc4: '15 · aprieta 2 s arriba' } },
  GP_B:           { label: 'Glúteo y pierna', gen: { min: 5 },
                    piso: [['wc4', 'wag3'], ['wag1', 'wag3']], pie: [['wb1', 'wc1'], ['wb2', 'wc1'], ['wag2', 'wai4']] },
  TREN_SUP_F:     { label: 'Tren superior', gen: { min: 4, maq: 'elíptica' },
                    piso: [[['we2', 'we1']]], pie: [['wh1'], ['wh2'], ['wa3'], ['wah1']] },
  EMP_BRAZOS:     { label: 'Empuje y brazos', gen: { min: 3 },
                    piso: [[['we2', 'we1']]], pie: [['wh1'], ['wh2'], ['wa3'], ['wa1', 'wah1']] },
  CORE_CARDIO:    { label: 'Core y cardio', gen: { min: 3 },
                    piso: [['we1', 'we2'], ['wac4', 'wac2'], ['wac2']], pie: [['wc1']], imp: [['wt2', 'wt1'], ['wai4']] },
};
// El cardio suave según DÓNDE entrena. 🔒 `wg2` cierra toda cadena del general: Laura lo dejó sin exclusión en ninguna
// zona, así que el bloque general existe siempre (su candado 5). v761: en casa y con el cuerpo, los saltos de tijera
// (`wg4`, impacto: lo cazan las zonas y la tijera cede a `wg2` por sí sola).
const WU_GEN_BY_PLACE = { gym: 'wg1', parque: 'wg3', casa: 'wg4', corporal: 'wg4' };
// La dosis propia del cardio de casa (no depende de la receta: son 2-3 minutos de saltos).
const WU_GEN_REPS = { wg4: '2-3 min' };
// Saltos o trote en la sesión → el día de core y cardio suma tobillo y talones (Coach Pro y Valery).
// Mismo criterio que `GEN_HIIMPACT_RE` más trote y carrera; `\bsalt` y no `salt` (v547: «asalto»).
const WU_IMPACT_RE = /\bsalt|jump|burpee|pliometr|plyo|sprint|skipping|\btrot|\bcorr(er|ida|iendo)\b|carrera|rodillas altas/;
function wuSessionImpact(exercises) {
  return (Array.isArray(exercises) ? exercises : []).some(e => !!e && WU_IMPACT_RE.test(_norm(e.name)));
}

// Qué receta le toca a una sesión, por los músculos de sus ejercicios. PURA.
// 🔒 Por MÚSCULOS y no por el nombre de la rutina: el código del generador (GP_A, EMPUJE…) no viaja en
//    la rutina, y la que arma el coach a mano lleva el nombre que él quiso.
// 🔒 GP_A (glúteo: almeja, caminata con banda) contra GP_B (pierna y bisagra: isquios, patada atrás) lo
//    decide el músculo con MÁS ejercicios; si empatan, el PRIMERO de tren inferior, que es con el que
//    arranca en frío. Las dos plantillas del generador traen 3 y 3, así que ahí decide el primero (el
//    hip thrust en A, la sentadilla o el rumano en B). Una regla por compuestos que probé primero salió
//    VERDE en la matriz: no decidía nada que esta no decida, y se quitó.
// 🔒 Sin sexo declarado cae a las de Coach Pro, que son las generales (igual que el generador).
const _WU_UPPER = ['pecho', 'espalda', 'hombros', 'biceps', 'triceps'];
const _WU_LOWER = ['piernas', 'gluteo'];
function wuRecipeCode(exercises, sex) {
  const exs = (Array.isArray(exercises) ? exercises : []).filter(Boolean);
  const n = {};
  exs.forEach(e => { const m = e.muscle || 'otro'; n[m] = (n[m] || 0) + 1; });
  const has = m => (n[m] || 0) > 0;
  const upper = _WU_UPPER.some(has), lower = _WU_LOWER.some(has);
  const mujer = sex === 'F';
  if (upper && lower) return 'FULL_BODY';
  if (lower) {
    if (!mujer) return 'PIERNA';
    const dt = (n.gluteo || 0) - (n.piernas || 0);
    if (dt) return dt > 0 ? 'GP_A' : 'GP_B';
    const primero = exs.find(e => _WU_LOWER.indexOf(e.muscle) >= 0);
    return primero && primero.muscle === 'piernas' ? 'GP_B' : 'GP_A';
  }
  if (upper) {
    const p = has('pecho'), e = has('espalda');
    if (p && e) return mujer ? 'TREN_SUP_F' : 'TREN_SUP';
    if (e) return 'TRACCION';
    if (p) return mujer ? 'EMP_BRAZOS' : 'EMPUJE';
    return mujer ? 'EMP_BRAZOS' : 'HOMBROS_BRAZOS';
  }
  if (has('core') || has('cardio')) return mujer ? 'CORE_CARDIO' : 'CARDIO_CORE';
  return 'FULL_BODY';
}

// Resuelve una receta para una persona. PURA: `lookup(id)` devuelve la pieza de la biblioteca (vive
// en app-6) y todo lo demás llega por parámetro. Devuelve ids, nunca piezas: quien pinta las busca.
//   opts.lim      zonas declaradas (`limitationsFor(...).keys`); se filtra contra su UNIÓN
//   opts.rot      desplazamiento del plan guardado (`wuRotForRoutine`); solo mueve los pares
//   opts.place    gym | casa | corporal | parque → qué cardio suave
//   opts.impacto  la sesión trae saltos o trote (`wuSessionImpact`)
//   opts.sesPats  patrones del primer ejercicio si va SIN carga (`wuSessionPatterns`, regla 2 de v594)
// 🔒 Las dos reglas del PO de v594 siguen vivas. La 1 (el calentamiento no repite un patrón dentro de
//    sí mismo) la cumplen las recetas POR CONSTRUCCIÓN y la vigila el test que las recorre todas: un
//    filtro aquí escondería en silencio una receta mal escrita, que es un error de quien la escribe.
//    La 2 sí vive aquí, porque depende de la sesión: la ACTIVACIÓN no repite el primer ejercicio
//    cuando ese va sin carga (con carga, la versión sin peso es una aproximación y se queda).
function wuResolveRecipe(code, opts) {
  const o = opts || {};
  const rec = WU_RECIPES[code] || WU_RECIPES.FULL_BODY;
  const lookup = typeof o.lookup === 'function' ? o.lookup : () => null;
  const lim = Array.isArray(o.lim) && o.lim.length ? o.lim : null;
  const sesPats = new Set(Array.isArray(o.sesPats) ? o.sesPats : []);
  const usados = new Set();
  const repsDe = id => (rec.reps && rec.reps[id]) || null;
  const tomar = cands => {
    for (const id of cands) {
      if (usados.has(id)) continue;
      const p = lookup(id);
      if (!p) continue;
      if (lim && warmupContraindicated(p, lim)) continue;
      if (WU_ACT_IDS.has(id) && sesPats.has(wuMovePattern(p.name))) continue;
      usados.add(id);
      return id;
    }
    return null;
  };
  const resolver = huecos => {
    const out = [];
    (huecos || []).forEach(h => {
      const cands = Array.isArray(h[0]) ? wuTake(h[0], h[0].length, o.rot).concat(h.slice(1)) : h.slice();
      const id = tomar(cands);
      if (id) out.push({ id, reps: repsDe(id) });
    });
    return out;
  };
  const genId = tomar([WU_GEN_BY_PLACE[o.place] || 'wg1', 'wg2']);
  const gen = genId ? { id: genId, reps: WU_GEN_REPS[genId] || (rec.gen.min + ' min' + (genId === 'wg1' && rec.gen.maq ? ' · ' + rec.gen.maq : '')) } : null;
  const piso = resolver(rec.piso);
  const pie = resolver(rec.pie);
  if (o.impacto && rec.imp) pie.push(...resolver(rec.imp));
  return { code: WU_RECIPES[code] ? code : 'FULL_BODY', label: rec.label, gen, piso, pie };
}

// ── v761 · LA LISTA DEL CALENTAMIENTO, EN TRES GRUPOS Y EDITABLE (todo PURO: la UI solo pinta y delega) ──────────────
// `lookup(id)` devuelve la pieza de la biblioteca (vive en app-6); las piezas traen `pos`. Todas devuelven IDS ya en el
// orden fijo (cardio → colchoneta → de pie), así que lo que se guarda y lo que se pinta es lo mismo.
function wuPosDe(p) { return p && WU_POS.indexOf(p.pos) >= 0 ? p.pos : 'pie'; }
// Reparte piezas en sus tres grupos conservando el orden relativo de la lista. Una pieza sin `pos` va de pie.
function wuAgrupar(piezas) {
  const g = { cardio: [], piso: [], pie: [] };
  (Array.isArray(piezas) ? piezas : []).filter(Boolean).forEach(p => g[wuPosDe(p)].push(p));
  return g;
}
// La lista guardada de cualquier lado (coach o persona) → ids VIGENTES: la retirada se cambia por su reemplazo, lo que ya
// no existe se cae, lo repetido se quita, y sale en el orden fijo. 🔒 Es la única puerta por la que pasa una lista guardada.
function wuListaVigente(ids, lookup) {
  const fin = [];
  (Array.isArray(ids) ? ids : []).forEach(id0 => {
    const id = WU_RETIRADAS[id0] || id0;
    if (fin.indexOf(id) >= 0 || !lookup(id)) return;
    fin.push(id);
  });
  const g = wuAgrupar(fin.map(lookup));
  return [].concat(g.cardio, g.piso, g.pie).map(p => p.id);
}
// Cuántos minutos «más o menos» dura: el cardio dice los suyos (3-5 min = 4) y cada pieza suma ~1,2.
function wuMinutos(piezas) {
  let m = 0;
  (Array.isArray(piezas) ? piezas : []).filter(Boolean).forEach(p => {
    const t = /(\d+)(?:\s*[-–]\s*(\d+))?\s*min/.exec(String(p.reps || ''));
    m += (wuPosDe(p) === 'cardio' && t) ? (t[2] ? (parseInt(t[1], 10) + parseInt(t[2], 10)) / 2 : parseInt(t[1], 10)) : 1.2;
  });
  return Math.max(1, Math.round(m));
}
function _wuPorGrupo(ids, lookup) {
  const g = { cardio: [], piso: [], pie: [] };
  wuListaVigente(ids, lookup).forEach(id => g[wuPosDe(lookup(id))].push(id));
  return g;
}
const _wuPlano = g => [].concat(g.cardio, g.piso, g.pie);
// Acomoda UNA pieza dentro de SU grupo, en el puesto `idx` de ese grupo. Nunca la saca de su grupo.
function wuReordenar(ids, lookup, id, idx) {
  const g = _wuPorGrupo(ids, lookup);
  const pos = lookup(id) ? wuPosDe(lookup(id)) : null;
  if (!pos || g[pos].indexOf(id) < 0) return _wuPlano(g);
  const sin = g[pos].filter(x => x !== id);
  const k = Math.max(0, Math.min(isFinite(idx) ? Math.floor(idx) : 0, sin.length));
  sin.splice(k, 0, id);
  g[pos] = sin;
  return _wuPlano(g);
}
function wuQuitar(ids, lookup, id) {
  const g = _wuPorGrupo(ids, lookup);
  WU_POS.forEach(k => { g[k] = g[k].filter(x => x !== id); });
  return _wuPlano(g);
}
// Agrega una pieza AL FINAL DE SU GRUPO (si ya estaba, no hace nada).
function wuAgregar(ids, lookup, id) {
  const g = _wuPorGrupo(ids, lookup);
  const p = lookup(id);
  if (!p || p.retirada) return _wuPlano(g);
  if (_wuPlano(g).indexOf(id) < 0) g[wuPosDe(p)].push(id);
  return _wuPlano(g);
}
// Cambia `viejo` por `nuevo`: del MISMO grupo ocupa su puesto; de OTRO grupo se pasa sola al suyo (al final). Si `nuevo`
// ya estaba en la lista, solo se quita `viejo`.
function wuCambiar(ids, lookup, viejo, nuevo) {
  const g = _wuPorGrupo(ids, lookup);
  const pn = lookup(nuevo), pv = lookup(viejo);
  if (!pn || pn.retirada || !pv) return _wuPlano(g);
  const yaEsta = _wuPlano(g).indexOf(nuevo) >= 0;
  const gv = wuPosDe(pv), gn = wuPosDe(pn);
  if (yaEsta) { g[gv] = g[gv].filter(x => x !== viejo); return _wuPlano(g); }
  const i = g[gv].indexOf(viejo);
  if (i < 0) return _wuPlano(g);
  if (gv === gn) g[gv][i] = nuevo;
  else { g[gv].splice(i, 1); g[gn].push(nuevo); }
  return _wuPlano(g);
}
// Las opciones de «Cambiar»: primero las del MISMO grupo (colchoneta/de pie) y dentro de ellas las del mismo propósito
// (misma área de la biblioteca); después las de otro grupo. Sin las retiradas, sin las que ya están en la lista y —con
// `lim`— sin las que chocan con las zonas de la persona (el mismo filtro de las recetas).
// `lib` = la biblioteca por áreas. Devuelve [{ p, area, pos, mismoGrupo }].
function wuOpcionesCambiar(lib, de, o) {
  const op = o || {};
  const ya = new Set(Array.isArray(op.ya) ? op.ya : []);
  const lim = Array.isArray(op.lim) && op.lim.length ? op.lim : null;
  let areaDe = null, posDe = null;
  const todas = [];
  Object.keys(lib || {}).forEach(area => (lib[area] || []).forEach(p => {
    if (p.id === de) { areaDe = area; posDe = wuPosDe(p); }
    todas.push({ p, area, n: todas.length });
  }));
  return todas
    // Mismo PROPÓSITO: el cardio se cambia solo por cardio, y la movilidad o la activación nunca por cardio (cambiar los
    // círculos de brazos por la marcha dejaba dos cardios y sin movilidad; la colchoneta y lo de pie sí se cruzan).
    .filter(x => posDe == null || (posDe === 'cardio') === (wuPosDe(x.p) === 'cardio'))
    .filter(x => !x.p.retirada && !ya.has(x.p.id) && x.p.id !== de && !(lim && warmupContraindicated(x.p, lim)))
    .map(x => ({ p: x.p, area: x.area, pos: wuPosDe(x.p), mismoGrupo: posDe == null || wuPosDe(x.p) === posDe,
      rank: (posDe != null && wuPosDe(x.p) !== posDe ? 2 : 0) + (x.area !== areaDe ? 1 : 0), n: x.n }))
    .sort((a, b) => a.rank - b.rank || a.n - b.n)
    .map(x => ({ p: x.p, area: x.area, pos: x.pos, mismoGrupo: x.mismoGrupo }));
}
// El catálogo de «Agregar», ya repartido en los tres grupos, con el mismo filtro. `ya` = lo que ya está en la lista.
function wuOpcionesAgregar(lib, o) {
  const op = o || {};
  const g = { cardio: [], piso: [], pie: [] };
  Object.keys(lib || {}).forEach(area => (lib[area] || []).forEach(p => {
    if (p.retirada) return;
    if (Array.isArray(op.lim) && op.lim.length && warmupContraindicated(p, op.lim)) return;
    g[wuPosDe(p)].push({ p, area, ya: (op.ya || []).indexOf(p.id) >= 0 });
  }));
  return g;
}
// El mapa `warmupOwn` del perfil de la persona ({ idRutina: [ids] }): lo que ella personalizó, POR RUTINA. Devuelve el
// mapa NUEVO (nunca toca el de entrada) con `ids` puesto en esa rutina, o la rutina quitada si `ids` es null; se podan
// las rutinas que ya no existen y, si no queda nada, devuelve null para no inventar una clave vacía en el perfil.
function wuOwnConGuardado(mapa, rid, ids, rutinas) {
  const vivas = new Set((Array.isArray(rutinas) ? rutinas : []).filter(Boolean).map(r => r.id));
  const out = {};
  Object.keys(mapa && typeof mapa === 'object' ? mapa : {}).forEach(k => {
    if (k !== rid && vivas.has(k) && Array.isArray(mapa[k])) out[k] = mapa[k].slice();
  });
  if (Array.isArray(ids) && rid) out[rid] = ids.slice();
  return Object.keys(out).length ? out : null;
}
// Qué lista manda: lo que personalizó la persona > la lista manual del coach > la receta automática.
// `propia` es el arreglo de la persona (puede venir vacío: no cuenta), `coach` la lista guardada de la rutina.
function wuElegirLista(propia, coach, auto) {
  if (Array.isArray(propia) && propia.length) return { fuente: 'asesorado', ids: propia };
  if (Array.isArray(coach) && coach.length) return { fuente: 'coach', ids: coach };
  return { fuente: 'app', ids: Array.isArray(auto) ? auto : [] };
}

// ── EL MISMO CERO DE MÁS, PERO EN LAS REPETICIONES (v593) ──────────────────────────────
// El candado de v431 vigila los KILOS. Auditando los entrenamientos rápidos (8-sep) apareció que
// las REPETICIONES no tienen ninguno, y que ya hay daño real:
//   · **Luisa, Dead Bug, 28-ago y 2-sep: series `10 / 110`** con su plan diciendo 2×10 — y ese 110
//     **es su récord**, así que ese ejercicio le queda imposible de superar (el detector de
//     estancamiento lo leerá como plantado para siempre) y su gráfica de reps va inflada ×11.
//   · **Andrea, Prensa, 2-sep: `10r×110kg | 110r×0kg | 10r | 8r`** — ahí el 110 es el PESO tecleado
//     en la casilla de repeticiones. Misma firma, otro origen.
//
// 🔬 EL UMBRAL SE ELIGIÓ BARRIENDO EL DATO REAL, no copiando el de los kilos — y menos mal, porque
// copiarlo habría dejado fuera el único caso con récord corrupto: `_SANE_REL_MIN_SETS` vale 3 y
// **Luisa solo tiene 2 series**. Barrido sobre las 7.116 series con repeticiones de toda la base:
//     mín. 2 series → 3 marcadas (las 3 reales) con CUALQUIER factor entre 2,5× y 5×
//     mín. 3 series → 1 marcada (se pierde Luisa, que es la del récord)
// Por eso aquí el mínimo es 2. El factor se queda en el mismo 4× de los kilos: la separación real
// es de 11×, así que no hace falta apretar, y una constante compartida es una decisión menos.
//
// 🔒 Por qué 2 series es seguro en REPS y no lo sería en KG: entre dos series de kilos, una de
// calentamiento a la cuarta parte del peso es normal y legítima (10 kg y 40 kg). Un salto de 4×
// en las REPETICIONES del mismo ejercicio el mismo día no es un patrón de entrenamiento — y el
// barrido lo confirma: 0 falsos positivos en 7.116 series.
const _SANE_REL_MIN_SETS_REPS = 2;   // ver el barrido de arriba antes de moverlo

function repsOutlier(reps, i) {
  const nums = (reps || []).map(r => { const n = parseInt(r, 10); return isFinite(n) && n > 0 ? n : null; });
  const mio = nums[i];
  if (mio == null) return false;
  const otros = nums.filter((r, j) => j !== i && r != null);
  if (otros.length < _SANE_REL_MIN_SETS_REPS - 1) return false;
  const m = _medianOf(otros);
  return m > 0 && mio >= _SANE_REL_FACTOR * m;
}

function kgOutlier(kgs, i) {
  const nums = (kgs || []).map(k => { const n = parseFloat(k); return isFinite(n) && n > 0 ? n : null; });
  const mio = nums[i];
  if (mio == null) return false;
  const otros = nums.filter((k, j) => j !== i && k != null);
  if (otros.length < _SANE_REL_MIN_SETS - 1) return false;
  const m = _medianOf(otros);
  return m > 0 && mio >= _SANE_REL_FACTOR * m;
}

// Volumen de una sesión = Σ(kg × reps) de las series HECHAS. Espejo de `updateClientProgress`.
function _volOf(sesion) {
  let vol = 0;
  ((sesion && sesion.exercises) || []).forEach(ex => {
    ((ex && ex.sets) || []).forEach(s => {
      if (!s || !s.done) return;
      vol += (parseFloat(s.kg) || 0) * (parseFloat(s.reps) || 0);
    });
  });
  return vol;
}
function sanitizeHistory(history) {
  const arr = Array.isArray(history) ? history : [];
  let fixed = 0;
  const out = arr.map(h => {
    if (!h || !Array.isArray(h.exercises)) return h;
    let tocado = false;
    const exercises = h.exercises.map(ex => {
      if (!ex || !Array.isArray(ex.sets)) return ex;
      let exTocado = false;
      const sets = ex.sets.map((s, i) => {
        if (!s) return s;
        let sTocado = false; const ns = { ...s };
        Object.keys(_SANE_MAX).forEach(f => {
          if (_saneNum(ns[f], _SANE_MAX[f])) { ns[f] = ''; sTocado = true; fixed++; }
        });
        // Cordura relativa: el kg que no cuadra con las OTRAS series de ese día. Se pone en
        // BLANCO, jamás se recorta: recortar 200 a 100 afirmaría que levantó 100, tan falso
        // como el original (lección de v417).
        if (!sTocado && _saneRelKg(ex.sets, i)) { ns.kg = ''; sTocado = true; fixed++; }
        // v593 · lo mismo para las REPETICIONES. En BLANCO, jamás recortado: poner 10 donde dice
        // 110 afirmaría que hizo 10, y eso no lo sabemos — lo único cierto es que 110 no fue.
        if (!sTocado && _saneRelReps(ex.sets, i)) { ns.reps = ''; sTocado = true; fixed++; }
        if (!sTocado) return s;
        exTocado = true; return ns;
      });
      if (!exTocado) return ex;
      tocado = true; return { ...ex, sets: sets };
    });
    if (!tocado) return h;
    const nh = { ...h, exercises: exercises };
    // El volumen guardado se derivó del valor corrupto: se recalcula desde lo que queda.
    nh.totalVol = _volOf(nh);
    return nh;
  });
  return { history: fixed ? out : arr, fixed: fixed };
}
// Los RÉCORDS son un objeto {exId: {kg, val, reps, date, …}} y se guardan aparte del historial:
// un récord imposible sobrevive aunque la sesión que lo originó ya esté limpia. Se ELIMINA el
// récord entero (no se recorta): la app lo vuelve a registrar sola la próxima vez que la persona
// haga ese ejercicio, y con su peso de verdad.
// `history` (opcional, YA saneado) permite la cordura RELATIVA: un récord de 200 kg cuando lo
// más pesado que queda en todo su historial de ese ejercicio son 40 kg es el fantasma del cero
// de más, y **mientras siga ahí esa persona no puede volver a batir ese récord nunca** — el
// ejercicio le queda «estancado» de por vida y su gráfica inflada (medido: ×4). Sin `history`
// se comporta exactamente como antes.
function sanitizePrs(prs, history) {
  const src = (prs && typeof prs === 'object') ? prs : {};
  // Mejor kg que SOBREVIVE en el historial, por id de ejercicio.
  const mejor = {}, mejorReps = {};
  (Array.isArray(history) ? history : []).forEach(h => {
    ((h && h.exercises) || []).forEach(ex => {
      if (!ex || !ex.id) return;
      ((ex.sets) || []).forEach(s => {
        const kg = parseFloat(s && s.kg);
        if (isFinite(kg) && kg > 0 && kg > (mejor[ex.id] || 0)) mejor[ex.id] = kg;
        const rp = parseInt(s && s.reps, 10);
        if (isFinite(rp) && rp > 0 && rp > (mejorReps[ex.id] || 0)) mejorReps[ex.id] = rp;
      });
    });
  });
  const out = {}; let removed = 0;
  Object.keys(src).forEach(k => {
    const p = src[k];
    const malo = p && typeof p === 'object' &&
      ['kg', 'val', 'reps', 'secs', 'min', 'dist'].some(f => _saneNum(p[f], _SANE_MAX[f] || 1000));
      // Relativo: el récord dice X pero en el historial limpio no hay nada que se le acerque.
    const kgPR = p && parseFloat(p.kg);
    const tope = mejor[k];
    let fantasma = !malo && isFinite(kgPR) && kgPR > 0 && tope > 0 && kgPR >= _SANE_REL_FACTOR * tope;
    // v593 · y el mismo fantasma en REPETICIONES: el récord de Luisa (110 reps de Dead Bug) sobrevive
    // aunque el historial ya esté limpio, y mientras siga ahí ese ejercicio le queda imposible de
    // superar. `mejorReps` se calcula del historial YA saneado, así que el 110 ya no está.
    if (!malo && !fantasma && p && (p.unit === 'reps')) {
      const vPR = parseFloat(p.val != null ? p.val : p.reps);
      const topeR = mejorReps[k];
      if (isFinite(vPR) && vPR > 0 && topeR > 0 && vPR >= _SANE_REL_FACTOR * topeR) fantasma = true;
    }
    if (malo || fantasma) { removed++; return; }
    out[k] = p;
  });
  return { prs: removed ? out : src, removed: removed };
}

// ── UMBRAL DE LA RACHA (2026-07-30) ───────────────────────────────────────────
// MEDIDO en producción: el plan del coach prescribe 4-5 días y la gente entrena 2-3. Como la
// racha exigía cumplir `planDays` ENTERO, ninguna semana contaba: `streak_weeks` marcaba **0
// para las 8 personas de la comunidad**, incluida quien lleva 31 sesiones y 10 semanas seguidas
// entrenando. La gamificación estaba desplegada y no premiaba a nadie — y los hitos al muro
// (`crossedStreak`) tampoco se disparaban nunca, porque nunca había cruce.
//
// La racha mide CONSTANCIA (¿volviste esta semana?), no CUMPLIMIENTO del plan (que es otra cosa
// y la ve el coach). Por eso el umbral se topa: una semana cuenta con `STREAK_WEEK_MIN_DAYS`
// días, o con `planDays` si el plan pide menos.
//
// ⚠️ NO usar esto para carga de entrenamiento. El detector de DESCARGA (`coachInsight` /
// `coachPulse`) sigue con `planDays` a propósito: «semanas seguidas A TOPE» significa cumplir el
// plan completo. Con el umbral topado, alguien que entrena 2 días se marcaría como necesitado de
// descarga, que es el consejo contrario al correcto.
const STREAK_WEEK_MIN_DAYS = 2;
function streakTarget(client) {
  return Math.max(1, Math.min(planDays(client), STREAK_WEEK_MIN_DAYS));
}

// Lunes 00:00 local de la semana de `d`, como timestamp.
function weekStartTs(d) {
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // 0 = lunes
  return x.getTime();
}

// weekStreak(sessions, target, now) → { weeks, thisWeekDays, target, metThisWeek }
// weeks = semanas consecutivas cumplidas terminando en la semana pasada, o en la
// actual si ya cumplió. Varias sesiones el mismo día cuentan 1 día.
function weekStreak(sessions, target, now) {
  const tgt = Math.max(1, Math.min(7, parseInt(target) || 3));
  const ref = now ? new Date(now) : new Date();
  const byWeek = {};
  (sessions || []).forEach(s => {
    const d = new Date(s && s.date); if (isNaN(d.getTime())) return;
    const wk = weekStartTs(d);
    (byWeek[wk] = byWeek[wk] || new Set()).add(d.toDateString());
  });
  const WEEK = 7 * 86400000;
  const curWk = weekStartTs(ref);
  const thisWeekDays = (byWeek[curWk] || { size: 0 }).size;
  const metThisWeek = thisWeekDays >= tgt;
  let weeks = 0;
  let cursor = metThisWeek ? curWk : curWk - WEEK;
  while (byWeek[cursor] && byWeek[cursor].size >= tgt) { weeks++; cursor -= WEEK; }
  return { weeks, thisWeekDays, target: tgt, metThisWeek };
}

// Récord histórico: la racha de semanas cumplidas MÁS LARGA de todo el historial.
function longestWeekStreak(sessions, target) {
  const tgt = Math.max(1, Math.min(7, parseInt(target) || 3));
  const byWeek = {};
  (sessions || []).forEach(s => {
    const raw = s && s.date; if (raw == null || raw === '') return; // new Date(null) = 1970, no NaN
    const d = new Date(raw); if (isNaN(d.getTime())) return;
    const wk = weekStartTs(d);
    (byWeek[wk] = byWeek[wk] || new Set()).add(d.toDateString());
  });
  const met = Object.keys(byWeek).filter(k => byWeek[k].size >= tgt).map(Number).sort((a, b) => a - b);
  if (!met.length) return 0;
  const WEEK = 7 * 86400000;
  let best = 1, cur = 1;
  for (let i = 1; i < met.length; i++) {
    if (met[i] - met[i - 1] === WEEK) { cur++; if (cur > best) best = cur; }
    else cur = 1;
  }
  return best;
}

// ── Calendario de adherencia del MES de `now`: filas de semanas (Lunes→Domingo);
// cada celda { inMonth, day, count, trained, isToday, isFuture } + días entrenados del
// mes. Para el heatmap Premium. Agrupa por día de calendario LOCAL. Pura/testeable.
function adherenceMonth(sessions, now) {
  const ref = now ? new Date(now) : new Date();
  const year = ref.getFullYear(), month = ref.getMonth();
  const todayStart = localDayStart(ref);
  const counts = {};
  (sessions || []).forEach(s => { const d = new Date(s && s.date); if (!isNaN(d.getTime())) { const k = localDayStart(d); counts[k] = (counts[k] || 0) + 1; } });
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7; // 0 = Lunes (semana arranca lunes)
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = []; let week = [];
  for (let i = 0; i < firstDow; i++) week.push({ inMonth: false });
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = localDayStart(new Date(year, month, d));
    const count = counts[ds] || 0;
    week.push({ inMonth: true, day: d, count, trained: count > 0, isToday: ds === todayStart, isFuture: ds > todayStart });
    if (week.length === 7) { weeks.push(week); week = []; }
  }
  if (week.length) { while (week.length < 7) week.push({ inMonth: false }); weeks.push(week); }
  let trainedDays = 0;
  for (const k in counts) { const dd = new Date(Number(k)); if (dd.getFullYear() === year && dd.getMonth() === month) trainedDays++; }
  return { year, month, weeks, trainedDays };
}

// ── Estadísticas avanzadas Premium: volumen por grupo muscular + balance
// empuje/tracción. Se calcula desde el historial REAL (cada sesión guarda, por
// ejercicio, su grupo `muscle` y las series con `done`). Cuenta SERIES EFECTIVAS
// (completadas) — la métrica que usa la ciencia del entrenamiento para volumen, y
// que funciona igual con peso corporal que con barra. El calentamiento y los
// dropsets ya van en campos aparte de la sesión, así que no inflan el conteo.
// Puras/testeables — sirven sobre datos que YA existen (sesiones viejas también).

// Grupo muscular AVI → categoría de patrón de movimiento.
const MUSCLE_GROUP_CAT = {
  pecho: 'empuje', hombros: 'empuje', triceps: 'empuje',
  espalda: 'traccion', biceps: 'traccion',
  piernas: 'piernas', gluteo: 'piernas',
  core: 'core', cardio: 'cardio', otro: 'otro',
};
// Etiqueta legible por grupo.
const MUSCLE_GROUP_LABEL = {
  pecho: 'Pecho', espalda: 'Espalda', hombros: 'Hombros', biceps: 'Bíceps',
  triceps: 'Tríceps', piernas: 'Piernas', gluteo: 'Glúteos', core: 'Core',
  cardio: 'Cardio', otro: 'Otro',
};

// Series efectivas por grupo muscular y por categoría en los últimos `windowDays`.
// sessions = DB.history[clientId]; `now` opcional (para tests). Devuelve:
// { days, totalSets, sessions, groups:[{group,label,cat,sets,pct}] (desc, solo >0),
//   byCat:{empuje,traccion,piernas,core,cardio,otro} }
function muscleVolume(sessions, windowDays, now) {
  const ref = now ? new Date(now) : new Date();
  const days = windowDays || 7;
  const cutoff = ref.getTime() - days * MS_DAY;
  const groups = {};
  const byCat = { empuje: 0, traccion: 0, piernas: 0, core: 0, cardio: 0, otro: 0 };
  let totalSets = 0, sessCount = 0;
  (sessions || []).forEach(s => {
    const t = new Date(s && s.date).getTime();
    if (isNaN(t) || t < cutoff) return;
    let sessHadSets = false;
    ((s && s.exercises) || []).forEach(ex => {
      const g = (ex && ex.muscle) || 'otro';
      const sets = (((ex && ex.sets) || []).filter(st => st && st.done)).length;
      if (sets > 0) {
        groups[g] = (groups[g] || 0) + sets;
        const cat = MUSCLE_GROUP_CAT[g] || 'otro';
        byCat[cat] = (byCat[cat] || 0) + sets;
        totalSets += sets;
        sessHadSets = true;
      }
    });
    if (sessHadSets) sessCount++;
  });
  const groupArr = Object.keys(groups).map(g => ({
    group: g,
    label: MUSCLE_GROUP_LABEL[g] || g,
    cat: MUSCLE_GROUP_CAT[g] || 'otro',
    sets: groups[g],
    pct: totalSets ? Math.round(groups[g] / totalSets * 100) : 0,
  })).sort((a, b) => b.sets - a.sets || a.label.localeCompare(b.label));
  return { days, totalSets, sessions: sessCount, groups: groupArr, byCat };
}

// Balance empuje/tracción desde las series por categoría. Buen entrenamiento =
// empuje y tracción parejos (la tracción puede ir ligeramente por encima). Devuelve
// { push, pull, total, pushPct, pullPct, ratio, verdict, msg }.
// verdict: 'sin-datos' | 'equilibrado' | 'mas-empuje' | 'mas-traccion'.
function pushPullBalance(byCat) {
  const push = (byCat && byCat.empuje) || 0;
  const pull = (byCat && byCat.traccion) || 0;
  const total = push + pull;
  if (!total) return { push: 0, pull: 0, total: 0, pushPct: 0, pullPct: 0, ratio: null, verdict: 'sin-datos', msg: 'Aún no hay series de empuje o tracción registradas. Completa un par de entrenamientos y aquí verás tu balance.' };
  const ratio = pull ? push / pull : Infinity;
  const pushPct = Math.round(push / total * 100);
  const pullPct = 100 - pushPct;
  let verdict, msg;
  // Tolerancia: si ninguno supera al otro por más de ~40% → equilibrado.
  if (push >= pull * 0.7 && push <= pull * 1.4) {
    verdict = 'equilibrado';
    msg = 'Tu empuje y tu tracción están parejos 💪 Así cuidas tu postura y tus hombros.';
  } else if (push > pull) {
    verdict = 'mas-empuje';
    msg = 'Estás empujando bastante más de lo que jalas. Suma algo de espalda y bíceps (remos, jalones) para equilibrar y cuidar tu postura.';
  } else {
    verdict = 'mas-traccion';
    msg = 'Estás jalando más de lo que empujas. Un poco más de pecho, hombros y tríceps equilibraría tu desarrollo.';
  }
  return { push, pull, total, pushPct, pullPct, ratio, verdict, msg };
}

// ── Desglose por SUBGRUPO muscular: al tocar un grupo (Piernas) se muestran sus
// subregiones (Cuádriceps, Femoral, Aductores…). Subregión canónica (la de MM_EX)
// → grupo AVI al que pertenece, y → etiqueta en español. Mantener en sync con
// MM_GROUP (muscle-map.js) y MM_EX (exercise-muscles.js).
const SUBMUSCLE_GROUP = {
  'chest-upper': 'pecho', 'chest-lower': 'pecho',
  'lats-upper': 'espalda', 'lats-mid': 'espalda', 'lats-lower': 'espalda',
  'traps-upper': 'espalda', 'traps-mid': 'espalda', 'traps-lower': 'espalda', 'lower-back-erectors': 'espalda',
  'shoulder-front': 'hombros', 'shoulder-side': 'hombros', 'deltoid-rear': 'hombros',
  'biceps': 'biceps', 'brachialis': 'biceps', 'brachioradialis': 'biceps', 'brachioradialis-back': 'biceps',
  'forearm': 'biceps', 'forearm-flexors': 'biceps', 'forearm-extensors': 'biceps',
  'triceps-long': 'triceps', 'triceps-lateral': 'triceps',
  'quads': 'piernas', 'hamstrings': 'piernas', 'adductors': 'piernas', 'calves-gastroc': 'piernas', 'calves-soleus': 'piernas',
  'gluteus-maximus': 'gluteo', 'gluteus-medius': 'gluteo',
  'abs-upper': 'core', 'abs-lower': 'core', 'obliques': 'core', 'hip-flexor': 'core',
};
const SUBMUSCLE_LABEL = {
  'chest-upper': 'Pecho superior', 'chest-lower': 'Pecho inferior',
  'lats-upper': 'Dorsal superior', 'lats-mid': 'Dorsal medio', 'lats-lower': 'Dorsal inferior',
  'traps-upper': 'Trapecio superior', 'traps-mid': 'Trapecio medio', 'traps-lower': 'Trapecio inferior', 'lower-back-erectors': 'Lumbares',
  'shoulder-front': 'Hombro anterior', 'shoulder-side': 'Hombro lateral', 'deltoid-rear': 'Hombro posterior',
  'biceps': 'Bíceps', 'brachialis': 'Braquial', 'brachioradialis': 'Braquiorradial', 'brachioradialis-back': 'Braquiorradial',
  'forearm': 'Antebrazo', 'forearm-flexors': 'Antebrazo', 'forearm-extensors': 'Antebrazo',
  'triceps-long': 'Tríceps (cabeza larga)', 'triceps-lateral': 'Tríceps (cabeza lateral)',
  'quads': 'Cuádriceps', 'hamstrings': 'Femoral', 'adductors': 'Aductores', 'calves-gastroc': 'Gemelos', 'calves-soleus': 'Sóleo',
  'gluteus-maximus': 'Glúteo mayor', 'gluteus-medius': 'Glúteo medio (abductores)',
  'abs-upper': 'Abdomen superior', 'abs-lower': 'Abdomen inferior', 'obliques': 'Oblicuos', 'hip-flexor': 'Flexores de cadera',
};

// Series efectivas por SUBREGIÓN dentro de UN grupo AVI, en los últimos windowDays.
// Solo cuenta ejercicios cuyo `muscle` ES el grupo pedido, y atribuye sus series a las
// subregiones PRIMARIAS que pertenecen a ESE grupo (las de otros grupos se ignoran;
// p.ej. el glúteo de una sentadilla no aparece bajo Piernas). Agrega por etiqueta
// (Antebrazo/Braquiorradial unen sus variantes). getSubregions(ex)→[subregión…] lo
// inyecta la UI (resuelve el ejercicio por id o nombre vía MM_EX). Pura/testeable.
// Devuelve [{label, sets}] desc (sets>0). Si un ejercicio no resuelve subregiones del
// grupo, su volumen cae en 'General'.
function submuscleVolume(sessions, group, windowDays, now, getSubregions) {
  const ref = now ? new Date(now) : new Date();
  const cutoff = ref.getTime() - (windowDays || 7) * MS_DAY;
  const counts = {};
  (sessions || []).forEach(s => {
    const t = new Date(s && s.date).getTime();
    if (isNaN(t) || t < cutoff) return;
    ((s && s.exercises) || []).forEach(ex => {
      if (((ex && ex.muscle) || '') !== group) return;
      const sets = (((ex && ex.sets) || []).filter(st => st && st.done)).length;
      if (!sets) return;
      const subs = (getSubregions && getSubregions(ex)) || [];
      const labels = [...new Set(subs.filter(sb => SUBMUSCLE_GROUP[sb] === group).map(sb => SUBMUSCLE_LABEL[sb] || sb))];
      if (labels.length) labels.forEach(lb => { counts[lb] = (counts[lb] || 0) + sets; });
      else counts['General'] = (counts['General'] || 0) + sets;
    });
  });
  return Object.keys(counts).map(lb => ({ label: lb, sets: counts[lb] }))
    .sort((a, b) => b.sets - a.sets || a.label.localeCompare(b.label));
}

// ── Orden de rutinas por día de la semana (Lunes primero, Libre al final) ──
// El día se guarda como nombre en español (con o sin tilde, defensivo). Cualquier
// valor desconocido va al final. Empieza en LUNES (no domingo) porque así lo lee
// la gente; ordenar por getDay() pondría el domingo primero.
const _DAY_ORDER = {
  'Lunes': 1, 'Martes': 2, 'Miércoles': 3, 'Miercoles': 3, 'Jueves': 4,
  'Viernes': 5, 'Sábado': 6, 'Sabado': 6, 'Domingo': 7, 'Libre': 8,
};
function dayOrder(day) {
  return _DAY_ORDER[day] || 99;
}
// Devuelve un array NUEVO ordenado por día. Ordenamiento estable: ante el mismo
// día, conserva el orden original (por eso lleva el índice como desempate).
function sortRoutinesByDay(routines) {
  return (routines || [])
    .map((r, i) => [r, i])
    .sort((a, b) => (dayOrder(a[0] && a[0].day) - dayOrder(b[0] && b[0].day)) || (a[1] - b[1]))
    .map(pair => pair[0]);
}

// ── Rutinas que se "corrieron": día programado ya pasó esta semana y no se entrenó ──
// PURA (recibe `now`), sin localStorage. Alimenta la tarjeta "te quedó pendiente" del
// asesorado (idea Camilo 2026-07-17): si el lunes de pierna quedó sin hacer y hoy es
// miércoles, la ofrece recuperar. Semana Lunes→Domingo (weekStartTs, mismo que weekStreak).
// Reglas:
//   • Solo rutinas con día real (dayOrder 1..7); 'Libre'/''/desconocido NO cuentan.
//   • El día de HOY NO es "perdido" (aún puede entrenarlo) → exige dayOrder(r.day) < hoy.
//   • "No entrenada" = ninguna sesión de ESTA semana con ese routineId (fallback por nombre);
//     cuenta cualquier sesión aun parcial (si ya la tocó, no la nagueamos).
//   • Orden: el día más lejano primero (dayOrder asc = el más atrasado arriba).
// Devuelve [{routine, dayName, weekdayIdx}]. El mute por-semana vive en la UI (no aquí).
function weeklyMissed(client, sessions, now) {
  const ref = now ? new Date(now) : new Date();
  const routines = (client && client.routines) || [];
  const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const todayOrd = dayOrder(days[ref.getDay()]);
  const wk = weekStartTs(ref);
  const trainedIds = new Set(), trainedNames = new Set();
  (sessions || []).forEach(s => {
    if (!s || !s.date || weekStartTs(s.date) !== wk) return;
    if (s.routineId) trainedIds.add(s.routineId);
    if (s.routineName) trainedNames.add(s.routineName);
  });
  const out = [];
  routines.forEach(r => {
    if (!r) return;
    const ord = dayOrder(r.day);
    if (ord < 1 || ord > 7) return;                       // Libre / '' / desconocido
    if (ord >= todayOrd) return;                          // hoy o futuro → aún no perdida
    // 🔴 FESTIVO (2026-08-22, decisión de Camilo): el coach no trabaja festivos, así que ese día
    // NO hubo entreno que perder. Sin esto la app le reclamaría a la persona una sesión que
    // nunca estuvo disponible — y la Ley Emiliani manda casi todos los festivos a LUNES, que es
    // día de entreno en el 100% de los planes. Se mira la FECHA real de esa rutina en esta
    // semana, no el nombre del día: «lunes» no dice nada sobre si ese lunes fue festivo.
    if (esFestivoCO(new Date(wk + (ord - 1) * 86400000))) return;
    if (trainedIds.has(r.id)) return;                     // ya la entrenó esta semana
    if (r.name && trainedNames.has(r.name)) return;       // fallback por nombre
    out.push({ routine: r, dayName: r.day, weekdayIdx: ord });
  });
  return out.sort((a, b) => a.weekdayIdx - b.weekdayIdx);
}

// ── ¿Mostrar el banner "comparte AVI"? (idea Camilo 2026-07-18, crecimiento orgánico) ──
// PURA. Se muestra SOLO tras engagement real (>= SHARE_MIN_SESSIONS sesiones FINALIZADAS — que el
// asesorado ya le sacó provecho antes de pedirle que invite) y si no lo silenció hace poco
// (snoozeUntil, timestamp). Al descartarlo se pospone SHARE_SNOOZE_DAYS días (ocasional, no molesto).
const SHARE_MIN_SESSIONS = 3;
const SHARE_SNOOZE_DAYS = 45;
function shareBannerEligible(sessions, now, snoozeUntil) {
  const t = +new Date(now == null ? Date.now() : now);
  if (snoozeUntil && t < +snoozeUntil) return false;
  let finished = 0;
  (sessions || []).forEach(s => { if (sessionFinished(s)) finished++; });
  return finished >= SHARE_MIN_SESSIONS;
}

// ── REFERIDOS: «Recomienda AVI» con premio (v700, decisión del PO 4-oct-2026) ──────────────────
// Quien entrena con coach (virtual o presencial) paga $20.000 menos su siguiente mes por cada persona
// que llegue por su recomendación y pague su primer mes de virtual o presencial, SIN TOPE. La invitación
// sale (1) al TERMINAR un entreno, como mucho una vez cada REFERIDO_CADA_DIAS días, y (2) fija en el
// perfil. Las condiciones públicas viven en avientrena.com/ayuda#referidos (avi-web, FAQ).
// 🔒 Solo plan con coach (`clientPlan` 'coach'): a quien no paga un mes no hay mes que descontarle — a
//    esa gente le sigue saliendo el «¿Te sirve AVI?» de v370, sin premio.
// 🔒 Nunca a un menor: es una invitación a traer clientes, y AVI no le hace marketing a menores. Y SIN
//    EDAD NO SE PRESUME ADULTO (regla de v671): `isMenor('')` da false, así que aquí se exige la edad.
// 🔒 Solo con el plan al día o por vencer, y nunca a quien no se le cobra (`clientIsBillable`: cortesía
//    o el asesorado sintético del coach): el premio es un descuento sobre un mes que esa persona paga.
// 🔒 El coach entrenando en «Mi entrenamiento» entra con `tier:'premium'` y vista de asesorado: eso lo
//    corta la UI (`COACH_SELF`/`AUTH_ROLE`), porque su ficha no lleva ninguna marca que avi-core vea.
// Puras: la UI solo pinta lo que devuelvan.
const REFERIDO_CADA_DIAS = 14;
const REFERIDO_PREMIO = 20000;
// Función y no constante: `AVI_WEB_HOST` se declara más abajo en este archivo (una `const` leída antes
// de su línea revienta la carga entera de avi-core).
function referidoUrl() { return 'https://' + AVI_WEB_HOST + '/de/referido'; }
// ¿Esta persona puede recomendar con premio? (decide la tarjeta del perfil, que está siempre).
function referidoPuede(client, now) {
  if (!client || clientPlan(client) !== 'coach' || !clientIsBillable(client)) return false;
  if (!(parseInt(client.age) >= TMB_MENOR_EDAD)) return false;
  // Solo con el plan AL DÍA o por vencer. Fuera quedan: vencido (`overdue`), pausado (`inactive`), sin
  // ningún pago todavía (`pending`), cortesía, y también la GRACIA — vencido hace ≤7 días: ahí «Hoy» ya
  // le dice «Tu plan venció» y prometerle un descuento en «tu siguiente mes» se contradice (QA Lucas).
  const st = MS.getStatus(client, now);
  return st === 'active' || st === 'expiring';
}
// ¿Le toca la tarjeta al TERMINAR este entreno? Además de poder recomendar: que ya le haya sacado
// provecho (SHARE_MIN_SESSIONS sesiones terminadas, el mismo umbral del banner de v370) y que no la
// haya visto en los últimos REFERIDO_CADA_DIAS días. `lastShown` es CUÁNDO se le mostró (no cuándo
// la usó): verla ya cuenta, para que no salga en cada cierre. Una fecha guardada en el FUTURO (reloj
// del teléfono movido) no vale: si valiera, la tarjeta no volvería a salir nunca.
function referidoTarjetaToca(client, sessions, now, lastShown) {
  if (!referidoPuede(client, now)) return false;
  const t = +new Date(now == null ? Date.now() : now);
  const v = +lastShown || 0;
  if (v && v <= t && t - v < REFERIDO_CADA_DIAS * 864e5) return false;
  let fin = 0;
  (sessions || []).forEach(s => { if (sessionFinished(s)) fin++; });
  return fin >= SHARE_MIN_SESSIONS;
}
// El mensaje que la persona le manda a su amigo. Lleva su nombre de pila para que el amigo diga de
// parte de quién va: la web le pide ese nombre al escribirle al coach («Quien me recomendó: »), y sin
// él el coach no sabe a quién darle el descuento. Sin nombre del coach no se inventa uno.
function referidoMensaje(nombre, coach) {
  const n = String(nombre || '').trim().split(/\s+/)[0] || '';
  const k = String(coach || '').trim();
  const kPila = k.split(/\s+/)[0] || '';
  let msg = `Estoy entrenando ${k ? 'con ' + k + ' ' : ''}en AVI y me está sirviendo 💪 Si quieres empezar, prueba la app gratis: ${referidoUrl()}`;
  if (n) msg += kPila ? `\nCuando le escribas a ${kPila}, dile que vas de parte de ${n}.` : `\nCuando le escribas al entrenador, dile que vas de parte de ${n}.`;
  return msg;
}

// ── Resumen del PROPIO entrenamiento del coach para su panel (idea Camilo 2026-07-18) ──
// PURA. El coach entrena con "Mi entrenamiento" (COACH_SELF, en su fila propia); esto destila su
// historial en las 3 cifras de la tarjeta "Mi entrenamiento" del Inicio: racha de semanas, días
// entrenados esta semana (contra su meta) y hace cuántos días fue el último. `hasData` distingue
// "no hay entreno" de datos corruptos. Reusa weekStreak/daysSinceLastSession/planDays (ya testeadas).
function myTrainingSummary(client, sessions, now) {
  const ref = now ? new Date(now) : new Date();
  const sess = (sessions || []).filter(s => s && s.date && !isNaN(new Date(s.date).getTime()));
  // OJO: esta tarjeta mezcla DOS cosas y cada una lleva su umbral.
  //  · `streakWeeks` es CONSTANCIA  → umbral topado (streakTarget).
  //  · `target` es la META DEL PLAN que se MUESTRA («2 de 3 días esta semana») → planDays.
  // Un test de la suite cazó justo esto: al migrar todo a streakTarget, la tarjeta del coach le
  // decía que su plan era de 2 días cuando es de 3. `thisWeekDays` no depende del umbral (es el
  // conteo de días distintos de la semana), así que sale igual de cualquiera de las dos.
  const ws = weekStreak(sess, streakTarget(client), ref);
  const daysSince = daysSinceLastSession(sess, ref); // Infinity si nunca entrenó
  return {
    hasData: sess.length > 0,
    streakWeeks: ws.weeks,
    thisWeekDays: ws.thisWeekDays,
    target: planDays(client),
    daysSince: daysSince,
  };
}

// ── Requisitos de contraseña — pura, testeable ──
// DEBE coincidir con la política de Supabase Auth (Camilo la endureció 2026-07-07:
// mínimo 8, con minúscula, mayúscula y dígito). Si la validación local fuera más laxa,
// el registro pasaría aquí y Supabase lo rechazaría con un error EN INGLÉS confuso.
// Fuente única: la usan validateSignup (auto-registro) y el alta de asesorados del coach.
// Devuelve null si la contraseña cumple, o el mensaje de error (en español) si no.
// v692 · `who` ({name, email, self}) es opcional: con él, además se rechaza la contraseña que
// lleva el nombre o el correo de la persona (`passwordMentionsPerson`). Sin él, la regla de siempre.
function passwordProblem(pass, who) {
  pass = pass || '';
  if (pass.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (!/[a-z]/.test(pass)) return 'La contraseña debe incluir una letra minúscula';
  if (!/[A-Z]/.test(pass)) return 'La contraseña debe incluir una letra mayúscula';
  if (!/[0-9]/.test(pass)) return 'La contraseña debe incluir un número';
  if (who && passwordMentionsPerson(pass, who)) {
    return who.self
      ? 'Tu contraseña no puede llevar tu nombre ni tu correo: es lo primero que alguien probaría'
      : 'La contraseña no puede llevar su nombre ni su correo: es lo primero que alguien probaría';
  }
  return null;
}

// ── ¿La contraseña lleva el nombre o el correo de la persona? (v692) — pura, testeable ──
// Medido el 30-sep-2026: 6 de 16 cuentas tenían «Nombre2026» o «Nombre1234», y el alta del coach
// traía de ejemplo «Ej: Maria2026». Es lo primero que alguien probaría, y los nombres de los
// asesorados estuvieron en el repo público hasta v690.
// Piezas de la persona: cada tramo de letras de 3+ del nombre y de lo que va antes de la @ (sin
// tildes, sin partículas como «del»). Tramos de la contraseña: los de letras TAL CUAL («Aleja1234» →
// «aleja») y los que salen al deshacer los cambios de letra por número («Andr3a» → «andrea»): hacen
// falta los dos, porque deshacer el «1» de «Aleja1234» lo pega al nombre («alejai») y lo esconde.
// · pieza de 4+ letras DENTRO de un tramo → sí («MiAstrid26»)
// · pieza de 3 al EMPIEZO de un tramo → sí («Ana2026x»); en medio no, o «Manzana99» caería por Ana
// · tramo de 4+ que es el comienzo de una pieza → sí: el diminutivo («Samu2026», «Aleja1234»)
// 🔴 Espejo en supabase/functions/coach-create-client (`mentionsPerson`): cambiar las dos.
const PW_PARTICULAS = ['del', 'las', 'los', 'san', 'van', 'von'];
const PW_LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's' };
function _pwFold(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
function passwordMentionsPerson(pass, who) {
  if (!pass || !who) return false;
  const piezas = [];
  [who.name, String(who.email || '').split('@')[0]].forEach(src => {
    (_pwFold(src).match(/[a-z]+/g) || []).forEach(t => {
      if (t.length >= 3 && PW_PARTICULAS.indexOf(t) === -1 && piezas.indexOf(t) === -1) piezas.push(t);
    });
  });
  if (!piezas.length) return false;
  const base = _pwFold(pass);
  const tramos = (base.match(/[a-z]+/g) || []).concat(base.replace(/[0134578@$]/g, c => PW_LEET[c]).match(/[a-z]+/g) || []);
  return tramos.some(r => piezas.some(t =>
    (t.length >= 4 ? r.indexOf(t) !== -1 : r.indexOf(t) === 0) || (r.length >= 4 && t.indexOf(r) === 0)));
}

// ── Contraseña al azar LEGIBLE (v692) — para «Generar una» del alta del coach ──
// Se dicta por WhatsApp y se teclea en el teléfono: dos palabras inventadas de sílabas + 2 cifras,
// sin l/0/1 (se confunden). ~43 bits: de sobra contra adivinar en línea. Nunca lleva el nombre de
// `who` (se sortea otra). `rnd(n)` → entero en [0,n) inyectable para las pruebas; por defecto
// crypto.getRandomValues — NUNCA Math.random, que no sirve para una contraseña.
const PW_CONS = 'bcdfghjkmnprstvz', PW_VOC = 'aeiou', PW_DIG = '23456789';
function generatePassword(who, rnd) {
  rnd = rnd || function (n) { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] % n; };
  const palabra = () => {
    let w = '';
    for (let i = 0; i < 3; i++) w += PW_CONS[rnd(PW_CONS.length)] + PW_VOC[rnd(PW_VOC.length)];
    return w;
  };
  for (let intento = 0; intento < 20; intento++) {
    const a = palabra();
    const p = a[0].toUpperCase() + a.slice(1) + palabra() + PW_DIG[rnd(PW_DIG.length)] + PW_DIG[rnd(PW_DIG.length)];
    if (!passwordProblem(p, who)) return p;
  }
  return null;
}

// ── Validación de auto-registro (modo libre) — pura, testeable ──
// data: {name,email,password}. clients: DB.clients (para email único). coachEmail: el
// email del coach (no se puede registrar con él). Devuelve {ok} o {ok:false,error}.
function validateSignup(data, clients, coachEmail) {
  data = data || {};
  const name = (data.name || '').trim();
  const email = (data.email || '').trim().toLowerCase();
  const pass = data.password || '';
  if (!name) return { ok: false, error: 'Escribe tu nombre' };
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Escribe un email válido' };
  if (coachEmail && email === String(coachEmail).trim().toLowerCase()) return { ok: false, error: 'Ese email no está disponible' };
  if ((clients || []).some(c => c && c.email && c.email.toLowerCase() === email)) return { ok: false, error: 'Ya existe una cuenta con ese email. Inicia sesión.' };
  const pp = passwordProblem(pass, { name: name, email: email, self: true });
  if (pp) return { ok: false, error: pp };
  return { ok: true };
}

// ── Reporte de dolor (pedido Camilo 2026-07-07) — puro, testeable ──
// El asesorado marca DÓNDE le duele y QUÉ TANTO desde la tarjeta del ejercicio en el
// guiado. Niveles: 1=leve, 2=molesto, 3=me impide hacer el ejercicio. El reporte vive
// en client.painCare (perfil → sincroniza a user_data → el coach lo ve) y expira a los
// 14 días. Los tips son CONSERVADORES a propósito: la app no es un médico — la UI
// SIEMPRE añade el aviso de consultar a un profesional si persiste.
// 🔴 LAS ZONAS LAS DICTA LAURA (§1.2 de `docs/dictamen-laura-dolor-2026-08-08.md`), no el código.
// La lista vieja tenía 10 y le faltaban las que la gente realmente reporta: el PO marcó dolor «en
// los abductores de la pierna izquierda» y **esa zona no existía** → cayó en «otra zona», consejo
// genérico y CERO exclusión. Tampoco existían aductores, cuello, muslo ni pantorrilla.
// ⚠️ Tener la zona NO implica que se excluya algo: `_PAIN_ZONE_TO_EXCL` mapea solo las que tienen
// lista clínica firmada por Laura. Declarar una zona sin regla es mejor que no poder declararla
// (el coach se entera), pero la app NO debe prometer una exclusión que no ocurrió.
const PAIN_AREAS = [
  'cuello','hombro','pecho','codo','muñeca o mano','espalda alta','zona lumbar',
  'cadera o ingle','muslo por delante','muslo por detrás','muslo por dentro (aductores)',
  'cara externa del muslo o glúteo (abductores)','rodilla','pantorrilla','tobillo o pie','otra zona',
];
// El LADO es el dato que decide si el trabajo unilateral sigue siendo posible y el que permite
// medir simetría al dar el alta (§5.4). No se preguntaba.
const PAIN_SIDES = ['izquierda','derecha','ambos','centro'];
// 🔴 «CENTRO» NO SIGNIFICA NADA EN UN HOMBRO Y «AMBOS» NO SIGNIFICA NADA EN LA LUMBAR (Laura,
// 2026-08-09). Ofrecer los cuatro siempre no es neutral: obliga a elegir entre opciones que no
// aplican, y quien tiene dolor lumbar central marcaba «ambos» —que en una estructura de la línea
// media es literalmente lo mismo que «centro»— y el dato quedaba sucio para siempre.
// · LÍNEA MEDIA (cuello, lumbar, espalda alta, pecho): izquierda/derecha/centro. Sin «ambos»:
//   una estructura central no tiene dos ejemplares.
// · PAREADAS (el resto): izquierda/derecha/ambos. Sin «centro»: no hay centro de un hombro.
// · `otra zona`: los cuatro, porque no sabemos qué marcó.
const PAIN_AREAS_MEDIA = ['cuello', 'zona lumbar', 'espalda alta', 'pecho'];
function painSidesFor(area) {
  if (area === 'otra zona' || !PAIN_AREAS.includes(area)) return PAIN_SIDES.slice();
  if (PAIN_AREAS_MEDIA.indexOf(area) >= 0) return ['izquierda', 'derecha', 'centro'];
  return ['izquierda', 'derecha', 'ambos'];
}
const PAIN_LEVELS = [
  { v: 1, label: 'Leve', emoji: '🟡' },
  { v: 2, label: 'Molesto', emoji: '🟠' },
  { v: 3, label: 'No puedo hacerlo', emoji: '🔴' },
];
const PAIN_TIPS = {
  'hombro': 'Evita por ahora las cargas por encima de la cabeza y los rangos que duelan. Prueba agarres neutros (palmas enfrentadas) y baja el peso — como te pasó: a veces cambiar de mancuerna a barra (o al revés) cambia todo.',
  'pecho': 'Reduce el rango de bajada y el peso en los presses. Si un ángulo duele (inclinado), prueba plano o máquinas con recorrido guiado mientras pasa.',
  'codo': 'Baja el peso en empujes y jalones, y evita bloquear el codo con fuerza al final del movimiento. Agarres neutros suelen ayudar.',
  'muñeca o mano': 'Revisa que la muñeca vaya RECTA bajo la carga. Agarres neutros o straps pueden ayudar mientras se calma.',
  'espalda alta': 'Calienta más tiempo la zona antes de jalones/remos y baja el peso. Evita encoger los hombros al remar.',
  'zona lumbar': 'Evita por ahora cargar peso con la columna flexionada (peso muerto, remo con barra) y prefiere ejercicios con apoyo (máquinas, poleas). El core firme es tu protección.',
  'cadera o ingle': 'Reduce la profundidad en sentadillas/zancadas al rango que NO duela y trabaja movilidad suave de cadera en el calentamiento.',
  'rodilla': 'Controla la bajada (no rebotes), reduce profundidad y carga. Las extensiones/prensas con rango corto suelen tolerarse mejor mientras pasa.',
  'tobillo o pie': 'Evita impacto (saltos, trote) mientras duela; la bici estática y ejercicios sentado son buena alternativa.',
  // Zonas nuevas (§1.2 de Laura). Mismo criterio conservador: qué bajar y qué evitar, sin nombrar
  // ninguna lesión y sin prometer que lo demás sea seguro.
  'cuello': 'Evita por ahora lo que va por encima de la cabeza y los encogimientos de hombros. Trabaja sentado con respaldo, con el peso bajo y los hombros sueltos.',
  'muslo por dentro (aductores)': 'Evita por ahora abrir las piernas bajo carga (sentadilla sumo, aducción en máquina) y todo lo lateral o explosivo. Mantén los pies al ancho de la cadera.',
  'cara externa del muslo o glúteo (abductores)': 'Evita por ahora los movimientos que llevan la pierna hacia afuera con carga o banda, y los saltos laterales. El empuje de cadera en línea recta suele tolerarse mejor.',
  'muslo por delante': 'Reduce profundidad y carga en sentadillas y prensas, y quédate en el rango que NO duele. Evita la extensión de cuádriceps mientras pase.',
  'muslo por detrás': 'Baja la carga en peso muerto rumano y curl femoral, y NO lo estires buscando el tirón: eso suele empeorarlo. Quédate en el rango que no molesta.',
  'pantorrilla': 'Evita impacto (saltos, trote) y las elevaciones de talón mientras duela. La bici con sillín alto y el trabajo sentado suelen tolerarse mejor.',
  '_default': 'Baja la carga y quédate en el rango de movimiento que NO duele. Si un ejercicio puntual molesta, cámbialo por una variante — para eso está el botón 🔄.',
};
function painTipFor(area) {
  return PAIN_TIPS[area] || PAIN_TIPS._default;
}
// ── TRIAJE DE DOLOR (§1 del dictamen VINCULANTE de Laura, 2026-08-08) ────────────────────────
// 5 niveles, de agujetas a bandera roja. Reglas suyas que gobiernan TODO lo de abajo:
//  1. 🔒 NADA DE ESCALAS 0-10: «un 6 para uno es un 3 para otro». Todo se ancla a CONDUCTA
//     OBSERVABLE — qué puede o no puede hacer ahora mismo.
//  2. 🔒 LA BANDERA ROJA GANA SOBRE LA INTENSIDAD, siempre. «Leve» + «se me duerme el pie» es N4,
//     no N1. Se evalúa la bandera ANTES que el nivel.
//  3. 🔒 EL DEFAULT ES EL LADO SEGURO: un reporte incompleto se trata como N2, nunca como N1. Un
//     reporte a medias es una señal, no un silencio.
//  4. 🔒 N0 (agujetas) existe para que el triaje NO se apague solo: si la app declara protocolo de
//     lesión por unas agujetas, la gente aprende que reportar es un fastidio y DEJA DE REPORTAR —
//     y el día que sea de verdad no nos enteramos. Un triaje que sobre-reacciona se suicida.
const PAIN_LIMITA = ['normal', 'cambia', 'no_puedo', 'reposo'];   // P2, en orden de gravedad
// P3. `unilateral` = «ayer, después de entrenar, pero solo en un lado»: NO es agujetas (las
// agujetas son parejas en los dos lados) y por eso no abre la puerta de N0.
const PAIN_INICIO = ['agujetas', 'unilateral', 'golpe_seco', 'progresivo', 'traumatismo', 'cronico'];
// P4 — lista CERRADA. `U` = urgencias hoy · `R` = valoración en 24-72 h. Textos exactos de Laura.
const PAIN_FLAGS = [
  // ⚠️ Redacción revisada por Sofía (2026-08-08). Sus cambios NO son de tono, son de seguridad:
  //  · 🔴 U3 decía «no puedo apoyar el peso NI mover esa parte» → exigía LAS DOS cosas. Quien no
  //    puede apoyar pero sí mueve el pie no la marcaba, y U3 es fractura hasta que se demuestre lo
  //    contrario. **Un conector de dos letras apagaba una urgencia.**
  //  · 🔴 U1 cubría incontinencia pero NO retención: quien «no logra orinar» no se reconocía, y esa
  //    es la urgencia real de la columna lumbar. (Pendiente del visto de Laura.)
  //  · «articulación» fuera (es anatomía), «mandíbula» con «quijada» al lado, «6 semanas» → «mes y
  //    medio» porque obligaba a hacer una cuenta que con dolor viejo nadie sabe.
  { id: 'U1', urg: true, txt: 'Desde que empezó: se me sale el pipí o la popó, o no logro orinar, o siento dormida la zona de entre las piernas (como cuando se le duerme a uno un pie)' },
  { id: 'U2', urg: true, txt: 'Me duele el pecho, el brazo o la mandíbula (la quijada) y además me falta el aire, tengo sudor frío o mareo' },
  { id: 'U3', urg: true, txt: 'Fue por un golpe o una caída fuerte y no puedo apoyar el peso, o no puedo mover esa parte' },
  { id: 'R1', urg: false, txt: 'El dolor se corre por el brazo o por la pierna, y pasa del codo o de la rodilla' },
  { id: 'R2', urg: false, txt: 'Siento hormigueo, corrientazos, o se me duerme una parte del brazo, la pierna o el pie' },
  { id: 'R3', urg: false, txt: 'Se me afloja o no me responde: se me cae lo que agarro, se me vence la rodilla, no levanto bien el pie' },
  { id: 'R4', urg: false, txt: 'Me duele en la noche o me despierta el dolor' },
  { id: 'R5', urg: false, txt: 'Empezó con un golpe, una caída o un tirón fuerte' },
  { id: 'R6', urg: false, txt: 'La zona está hinchada, caliente o morada' },
  { id: 'R7', urg: false, txt: 'Se me traba: no la puedo estirar o doblar del todo' },
  { id: 'R8', urg: false, txt: 'Además del dolor, tengo fiebre o me siento enfermo (escalofrío, malestar)' },
  { id: 'R9', urg: false, txt: 'Llevo más de mes y medio con esto y no mejora' },
];
// Zonas donde unas agujetas son plausibles: VIENTRE MUSCULAR. Nunca una articulación ni la lumbar.
const PAIN_N0_ZONAS = ['pecho', 'espalda alta', 'muslo por delante', 'muslo por detrás',
  'muslo por dentro (aductores)', 'cara externa del muslo o glúteo (abductores)', 'pantorrilla'];

// PURA. Devuelve el nivel y por qué. `rep` = {area, side, limita, inicio, flags[], note}.
function painTriage(rep) {
  const r = rep || {};
  const flags = Array.isArray(r.flags) ? r.flags.filter(f => PAIN_FLAGS.some(x => x.id === f)) : [];
  // 🔴 FUGA QUE CAZÓ SOFÍA: P3 «Después de un golpe, una caída o un accidente» es PALABRA POR
  // PALABRA la bandera R5 de P4. Quien ya lo contestó en P3 no vuelve a marcarlo en P4 —«ya lo
  // dije»— y el nivel N4 depende de las casillas de P4, no de P3. O sea: contestar bien la
  // pregunta anterior APAGABA una bandera roja. Se marca sola.
  if (r.inicio === 'traumatismo' && flags.indexOf('R5') < 0) flags.push('R5');
  // 🔴 Y LA MISMA FUGA UN NIVEL MÁS ABAJO, que es la que importa (Laura, v468): los dos hechos que
  // componen **U3** —«fue por un golpe o una caída» y «no puedo apoyar el peso o mover esa parte»—
  // YA están los dos en P3 y P2. Pedirle que los vuelva a marcar en P4 es el mismo «ya lo dije», y
  // el precio es que un trauma con pérdida funcional recibía «pide cita» en vez de «urgencias
  // hoy». Eso es una fractura hasta que se demuestre lo contrario.
  // No crea urgencias falsas: trauma + pérdida funcional es exactamente el umbral de imagen.
  if (r.inicio === 'traumatismo' && (r.limita === 'no_puedo' || r.limita === 'reposo')
      && flags.indexOf('U3') < 0) flags.push('U3');
  const urg = flags.filter(f => (PAIN_FLAGS.find(x => x.id === f) || {}).urg);
  // 🔒 REGLA 2 — la bandera roja se evalúa PRIMERO y gana sobre cualquier intensidad.
  if (urg.length) return { nivel: 4, urgente: true, flags, motivo: 'bandera_urgente', texto: 'U' };
  if (flags.length) return { nivel: 4, urgente: false, flags, motivo: 'bandera_roja', texto: 'A' };
  // 🔒 La MISMA regex de compromiso nervioso que ya usa el generador, ahora sobre lo que escribe
  // LA PERSONA. Existía y solo miraba las notas del coach: describir el síntoma con palabras
  // propias y no reconocerlo en una lista es lo más normal del mundo (§2.3).
  if (r.note && GEN_NERVE_RE.test(_norm(r.note)))
    return { nivel: 4, urgente: false, flags, motivo: 'nervio_en_la_nota', texto: 'A' };

  const limita = PAIN_LIMITA.indexOf(r.limita);
  // 🔒 REGLA 3 — incompleto ⇒ N2, jamás N1. El default cae del lado seguro.
  if (limita < 0) return { nivel: 2, urgente: false, flags, motivo: 'incompleto', texto: 'N2' };
  if (limita >= 2) return { nivel: 3, urgente: false, flags, motivo: 'no_puede', texto: 'C' };

  const inicio = r.inicio;
  // Un tirón seco es N2 aunque hoy se sienta poco: el mecanismo manda sobre la sensación.
  if (inicio === 'golpe_seco' || inicio === 'traumatismo' || inicio === 'cronico')
    return { nivel: 2, urgente: false, flags, motivo: 'mecanismo', texto: 'N2' };
  if (limita === 1) return { nivel: 2, urgente: false, flags, motivo: 'limita', texto: 'N2' };

  // N0 sólo con TODO a favor: se mueve normal, es de ayer, parejo en los dos lados, sin banderas,
  // y en vientre muscular. Cualquier duda cae a N1.
  // 🔒 Y no se abre con UN SOLO LADO: `agujetas` significa «parejo en los dos lados», así que
  // marcarlo junto a `side:'izquierda'` es la misma contradicción que motivó crear `unilateral`.
  const _unLado = r.side === 'izquierda' || r.side === 'derecha';
  if (inicio === 'agujetas' && !_unLado && PAIN_N0_ZONAS.indexOf(r.area) >= 0)
    return { nivel: 0, urgente: false, flags, motivo: 'agujetas', texto: 'N0' };
  return { nivel: 1, urgente: false, flags, motivo: 'leve', texto: 'N1' };
}
// ¿Este nivel PARA la sesión? N3 y N4. Con dolor en reposo o bandera roja la app no propone nada:
// ofrecer una alternativa automática es afirmar que esa alternativa es segura, y eso está prohibido.
function painStopsSession(nivel) { return nivel >= 3; }

// Agrega un reporte normalizado a la lista de cuidado (inmutable). Cap 20 (los más recientes).
function painCareAdd(list, rep, nowIso) {
  rep = rep || {};
  const entry = {
    id: 'p' + Math.random().toString(36).slice(2, 9),
    area: PAIN_AREAS.includes(rep.area) ? rep.area : 'otra zona',
    // Lado: sin él no se puede prescribir trabajo unilateral ni medir simetría al dar el alta
    // (§5.4 del dictamen). `null` cuando no se marcó — NUNCA se inventa un lado.
    // 🔒 Se valida contra los lados QUE APLICAN A ESA ZONA, la misma función que pinta los chips.
    // Con `PAIN_SIDES` a secas, un «centro» en un hombro entraba y quedaba guardado: la pantalla
    // dejaba de ofrecerlo y la capa que guarda seguía aceptándolo. Es la clase de v468 (un dato
    // que la UI calcula bien y la capa de abajo no respeta), esta vez al revés.
    side: painSidesFor(PAIN_AREAS.includes(rep.area) ? rep.area : 'otra zona').includes(rep.side) ? rep.side : null,
    level: Math.min(3, Math.max(1, parseInt(rep.level) || 1)),
    exId: rep.exId || null,
    exName: String(rep.exName || '').slice(0, 80),
    note: String(rep.note || '').slice(0, 300),
    at: nowIso || new Date().toISOString(),
    // 🔴 P0 QUE CAZÓ LAURA AUDITANDO (v468): esto era una LISTA BLANCA de 7 campos y **se comía el
    // triaje entero**. `painSubmit` calculaba bien y pasaba {triaje, motivo, flags, limita,
    // inicio}, y aquí se tiraban en silencio. Tres consecuencias, las tres reales:
    //  1. Las BANDERAS ROJAS no se persistían nunca. La ficha del coach está escrita para
    //     pintarlas (`p.flags`, `p.triaje`) y no pintaba ninguna — la interfaz era correcta y la
    //     capa que guarda la vaciaba.
    //  2. N3 y N4 eran indistinguibles en disco (los dos `level:3`).
    //  3. 🔴 **La salvaguarda de v466 no existía.** Su comentario dice que el coach viendo la
    //     respuesta original «es la única razón por la que esto es seguro» — y `previo.flags`
    //     siempre venía `[]`. Alguien marcaba hormigueo, la app lo mandaba a N4, se arrepentía, y
    //     el coach leía la corrección SIN la bandera. Justo el escenario que decía prevenir.
    // Misma familia que ya nos mordió tres veces: un dato que se calcula bien y NO SOBREVIVE a la
    // capa que lo guarda. Las banderas se normalizan aquí igual que en `painTriage`.
    triaje: rep.triaje == null ? null : Math.min(4, Math.max(0, parseInt(rep.triaje) || 0)),
    motivo: rep.motivo || null,
    flags: Array.isArray(rep.flags) ? rep.flags.filter(f => PAIN_FLAGS.some(x => x.id === f)) : [],
    limita: PAIN_LIMITA.indexOf(rep.limita) >= 0 ? rep.limita : null,
    inicio: PAIN_INICIO.indexOf(rep.inicio) >= 0 ? rep.inicio : null,
  };
  return (list || []).concat([entry]).slice(-20);
}
// ── «Me equivoqué al responder» (Sofía, 2026-08-08) ──────────────────────────────────────────
// 🔴 POR QUÉ EXISTE: sin esto, quien marca una casilla sin querer y se le cae la sesión entera
// aprende una sola cosa — **la próxima vez reporta menos**. Es el mismo modo de falla que Laura
// describe para N0 («un triaje que sobre-reacciona se apaga solo»), entrando por otra puerta.
// ⚠️ NO es la «confirmación disuasoria» que prohíbe el dictamen: esa empuja a seguir entrenando;
// esto permite corregir un dato mal marcado.
// 🔒 UNA SOLA VEZ, y el COACH VE LAS DOS RESPUESTAS. Sin el límite se vuelve el botón de saltarse
// el triaje; sin que el coach vea la original, alguien puede bajarse una bandera roja en silencio
// — y esa es la única razón por la que esto es seguro.
function painCareCorrect(list, entryId, nuevo, nowIso) {
  const arr = (list || []).slice();
  const i = arr.findIndex(p => p && p.id === entryId);
  if (i < 0) return arr;
  const viejo = arr[i];
  if (viejo.corregido) return arr;          // ya se usó su única corrección
  arr[i] = Object.assign({}, viejo, nuevo, {
    id: viejo.id, at: viejo.at,             // sigue siendo el MISMO reporte, no uno nuevo
    corregido: true, corregidoAt: nowIso || new Date().toISOString(),
    // Lo que dijo la primera vez queda guardado: es lo que el coach tiene que poder comparar.
    previo: { area: viejo.area, side: viejo.side, limita: viejo.limita, inicio: viejo.inicio,
              flags: viejo.flags || [], triaje: viejo.triaje, level: viejo.level },
  });
  return arr;
}
// ¿A este reporte le queda su corrección? Puro, para que la UI no adivine.
function painCanCorrect(list, entryId) {
  const p = (list || []).find(x => x && x.id === entryId);
  return !!p && !p.corregido;
}

// ¿A qué reporte se le puede ofrecer HOY su corrección? PURA. Devuelve el id del más reciente
// que siga VIGENTE y no se haya corregido, o null.
//
// 🔴 Nace del caso del PO (14-sep): registró su dolor y marcó «muslo por dentro (aductores)»
// cuando el tirón fue en la parte de ATRÁS de la pierna — dos chips vecinos, y el que eligió
// marca 2 de sus 53 ejercicios mientras el correcto marca 13, con el curl femoral entre ellos.
// La app SÍ le debía la corrección (`painCanCorrect` no caduca nunca: el derecho queda abierto
// hasta que se usa) y NO tenía dónde ejercerla: el botón vivía solo en la pantalla de resultado,
// o sea los segundos siguientes a enviar, porque el id del reporte se guardaba en una variable en
// memoria que se pierde al cerrar la app. Derecho sin puerta.
// Es la clase de v570 («la salida no puede depender de la entrada») aplicada al tiempo: lo que se
// puede hacer no puede depender de seguir parado en la pantalla donde se pudo.
//
// 🔒 Solo entre los VIGENTES: un reporte que ya no filtra nada no tiene nada que corregir, y
// ofrecerlo sería una puerta que no lleva a ninguna parte. Y sigue siendo UNA sola corrección:
// esto no relaja la regla, solo la hace alcanzable.
function painLastCorrectable(list, nowTs) {
  const vivos = painCareActive(list, nowTs).filter(p => p && !p.corregido && p.id);
  if (!vivos.length) return null;
  // El más reciente: es del que la persona se acuerda, y el que la pantalla está describiendo.
  let mejor = null, mejorT = -Infinity;
  vivos.forEach(p => {
    const t = Date.parse(p.at);
    if (Number.isFinite(t) && t >= mejorT) { mejorT = t; mejor = p; }
  });
  return mejor ? mejor.id : null;
}

// Reportes vigentes: menos de 14 días y no descartados por el usuario ("Ya estoy bien").
const PAIN_TTL_MS = 14 * 86400000;
function painCareActive(list, nowTs) {
  const now = nowTs || Date.now();
  return (list || []).filter(p => p && !p.cleared && p.at && (now - Date.parse(p.at)) < PAIN_TTL_MS && (now - Date.parse(p.at)) >= 0);
}

// ── Tarjeta "Activa notificaciones" (2026-07-11): decisión pura/testeable ──
// Gobierna la tarjeta del coach (y sirve para la del asesorado). 'granted' → oculta;
// 'denied' → 'denied' (instrucciones, sin botón inútil); 'default' → 'ask' salvo snooze
// vigente. `now`/`snoozeDays` inyectables para tests.
// ── v665 · QUIEN TENÍA AVISOS Y LOS PERDIÓ (la mudanza a app.avientrena.com) ──
// Pedido del PO (23-sep): *«recuérdale a las personas que se mudaron activar las notificaciones»*.
// El permiso de avisos es POR DIRECCIÓN: quien salta al hogar nuevo llega sin él, aunque en
// github.io lo tuviera dado. La señal exacta de «los tenía y los perdió» es que su teléfono guarda
// la marca de su suscripción (`apex_push:<id>`, que viaja con la mudanza) y hoy el permiso vuelve
// a estar SIN DAR. No se mira la dirección: un navegador que borró sus permisos es el mismo caso.
// 🔒 Bloqueadas (`denied`) NO es este caso: ahí sale su propia tarjeta con instrucciones.
// 🔒 Su «mañana» dura UN día y vive en su propia clave: el «ahora no» de 7 días de la dirección
//    vieja viajó con la mudanza y, si se respetara, escondería justo este recordatorio.
const PUSH_LOST_SNOOZE_DAYS = 1;
function pushLostReminder(perm, hadEndpoint, snoozeTs, now) {
  if (perm !== 'default' || !hadEndpoint) return false;
  const n = (now != null ? new Date(now).getTime() : Date.now());
  const s = parseInt(snoozeTs, 10) || 0;
  return n - s >= PUSH_LOST_SNOOZE_DAYS * 86400000;
}
function pushNudgeDecision(perm, snoozeTs, now, snoozeDays) {
  if (perm === 'granted') return 'hidden';
  if (perm === 'denied') return 'denied';
  const days = snoozeDays || 7;
  const n = (now != null ? new Date(now).getTime() : Date.now());
  const s = parseInt(snoozeTs, 10) || 0;
  if (n - s < days * 86400000) return 'hidden';
  return 'ask';
}

// ── Hábitos diarios (v300): AGUA por vasos — puro, testeable ──
// El registro vive en client.habits (viaja en el perfil vía clientToRow, igual que
// painCare). Vaso estándar 250ml; la meta sale del peso (~35 ml/kg) acotada a un
// rango humano [6..12]; sin peso → 8. Todo recibe `now` (determinista).
const WATER_GLASS_ML = 250;
const WATER_KEEP_DAYS = 30; // poda: el objeto no crece sin límite
function habitDayKey(now) {
  const d = now || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function waterGoalGlasses(weightKg) {
  const w = +weightKg;
  if (!Number.isFinite(w) || w <= 0) return 8;
  return Math.min(12, Math.max(6, Math.round((w * 35) / WATER_GLASS_ML)));
}
function waterToday(habits, now) {
  const w = (habits && habits.water) || {};
  return Math.max(0, parseInt(w[habitDayKey(now)]) || 0);
}
// Suma delta (puede ser negativo) al día de `now`. Inmutable. Clamp [0..30] (30 vasos
// = 7.5L, tope de cordura). Poda entradas con más de WATER_KEEP_DAYS días.
function waterAdd(habits, delta, now) {
  const h = Object.assign({}, habits || {});
  const w = Object.assign({}, h.water || {});
  const k = habitDayKey(now);
  w[k] = Math.max(0, Math.min(30, (parseInt(w[k]) || 0) + (parseInt(delta) || 0)));
  const cutoff = habitDayKey(new Date((now ? now.getTime() : Date.now()) - WATER_KEEP_DAYS * 86400000));
  Object.keys(w).forEach(dk => { if (dk < cutoff) delete w[dk]; }); // YYYY-MM-DD ordena lexicográfico
  h.water = w;
  return h;
}
// Últimos 7 días (hoy de último) para la mini-fila de la tarjeta: [{day, n}].
function waterWeek(habits, now) {
  const base = now || new Date();
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base.getTime() - i * 86400000);
    out.push({ day: habitDayKey(d), n: waterToday(habits, d) });
  }
  return out;
}
// Meta de agua PURA — réplica del criterio de `_waterGoalFor` (app-5, que toca DOM/estado
// leyendo DB.nutrition): el plan del coach manda (nut.water, ya en vasos) si es >0, acotado
// a 30; sin plan → se calcula del peso (~35 ml/kg). Recibe el registro nutricional del
// asesorado (o null) para NO tocar estado global. Determinista.
function waterGoalFor(client, nut) {
  const coachGoal = nut && parseInt(nut.water);
  return (coachGoal > 0) ? Math.min(30, coachGoal) : waterGoalGlasses(client && client.weight);
}
// Adherencia de agua de los últimos 7 días — para que el COACH la vea en la ficha.
// `goal` = meta ya resuelta (usar waterGoalFor); si viene inválida se cae al default por peso.
// Devuelve: week = [{n, met}×7] cronológico (hoy al final, met = cumplió la meta ese día),
// metDays = cuántos cumplieron la meta, loggedDays = cuántos tienen ≥1 vaso registrado
// (la ficha se OCULTA si loggedDays === 0: progressive disclosure, sin regañar al asesorado).
function waterAdherence(habits, goal, now) {
  const g = (parseInt(goal) > 0) ? parseInt(goal) : waterGoalGlasses();
  const week = waterWeek(habits, now).map(d => ({ n: d.n, met: d.n >= g }));
  let metDays = 0, loggedDays = 0;
  week.forEach(d => { if (d.met) metDays++; if (d.n > 0) loggedDays++; });
  return { week, metDays, loggedDays };
}

// ── Pasos diarios (v362 — 👟 hábito parte 2, mismo hogar que el agua) ──
// Viven en client.habits.steps {'YYYY-MM-DD': pasos} y viajan en el perfil (clientToRow
// copia todo, como painCare). A diferencia del agua (se suma vaso a vaso), los pasos se
// LEEN del celular: la entrada natural es teclear el total del día (stepsSet), y de paso
// hay atajos de +1.000 (stepsAdd). Meta FIJA 8.000 (referencia OMS) — no depende del peso.
// Todo recibe `now` (determinista). Retención compartida con el agua (WATER_KEEP_DAYS).
const STEPS_GOAL_DEFAULT = 8000;
const STEPS_MAX = 100000; // tope de cordura (una jornada extrema ronda un maratón a pie)
function stepsToday(habits, now) {
  const s = (habits && habits.steps) || {};
  return Math.max(0, parseInt(s[habitDayKey(now)]) || 0);
}
// Fija el total del día de `now` (lo que marca el celular). Inmutable. Clamp [0..STEPS_MAX].
// Basura/NaN → 0. Poda entradas con más de WATER_KEEP_DAYS días.
function stepsSet(habits, value, now) {
  const h = Object.assign({}, habits || {});
  const s = Object.assign({}, h.steps || {});
  s[habitDayKey(now)] = Math.max(0, Math.min(STEPS_MAX, parseInt(value) || 0));
  const cutoff = habitDayKey(new Date((now ? now.getTime() : Date.now()) - WATER_KEEP_DAYS * 86400000));
  Object.keys(s).forEach(dk => { if (dk < cutoff) delete s[dk]; }); // YYYY-MM-DD ordena lexicográfico
  h.steps = s;
  return h;
}
// Suma delta (puede ser negativo) al día de `now`, para los atajos +1.000. Inmutable.
// Clamp [0..STEPS_MAX], misma poda que stepsSet.
function stepsAdd(habits, delta, now) {
  return stepsSet(habits, stepsToday(habits, now) + (parseInt(delta) || 0), now);
}
// Últimos 7 días (hoy de último) para la mini-fila de la tarjeta: [{day, n}].
function stepsWeek(habits, now) {
  const base = now || new Date();
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(base.getTime() - i * 86400000);
    out.push({ day: habitDayKey(d), n: stepsToday(habits, d) });
  }
  return out;
}

// Avance de un hábito hacia su meta, para la barra y el color. PURA.
// Existe porque v504 pone los MISMOS tres hábitos en dos sitios a la vez —la tira de chips y el
// bloque desplegado— y ese cálculo estaba escrito a mano tres veces en app-5. Dos superficies
// con dos cuentas del mismo dato se acaban contradiciendo (lección v435): aquí hay una sola.
// Sin meta legible el avance es 0 y NUNCA «cumplido» — una barra llena sobre una meta que no
// existe le diría que terminó algo que nadie le pidió.
function habitPct(n, goal) {
  const v = Math.max(0, Number(n) || 0);
  const g = Number(goal) || 0;
  if (g <= 0) return { pct: 0, met: false };
  return { pct: Math.min(100, Math.round(v / g * 100)), met: v >= g };
}

// ══════════════════════════════════════════════════════════════════════
// REGISTRO DE ALIMENTOS — F0: MODELO DE DATOS (estipulaciones E1-E4 de Fable)
// ──────────────────────────────────────────────────────────────────────
// Todo PURO: sin DOM, sin DB, `now` siempre por parámetro. La UI llega en F2.
//
// E1 — DÓNDE VIVE: en el perfil propio del asesorado (`client.foodlog`), el mismo vehículo
// probado de `habits`/`painCare` → viaja en `clientToRow` a su fila de `user_data`. NUNCA en
// una clave suelta de localStorage (lo que solo vive en el teléfono no existe para ningún
// motor) y NUNCA dentro del `ax_c` del coach.
//
// FORMA:  { d: { 'YYYY-MM-DD': [entrada, …] }, m: { 'YYYY-MM': {dias,kcal,p,c,f} } }
// Claves cortas a propósito: `sv()` hace REPLACE TOTAL del objeto en cada escritura, así que
// cada byte se re-sube 3-5 veces al día.
//
// E2 — LA ENTRADA ES UN SNAPSHOT, no una referencia:
//   { id, ts, meal, src:'tcac2018'|'avi50'|'off', foodId, name, g, kcal, p, c, f[, barcode, brand] }
// Los macros se copian al momento de anotar. Corregir el catálogo después NO reescribe el
// pasado de nadie (ya corregimos la yuca, la avena y el atún: sin snapshot, esas correcciones
// habrían cambiado en silencio lo que la gente ya tenía registrado).
// E3 — RETENCIÓN DEL DETALLE. Fable estipuló 90 días con el número «a confirmar midiendo, no de
// memoria». Medido el 2026-08-05 y la medición manda: 90 días × 5 comidas pesan 78 KB (106 KB si
// todo viene de código de barras), y los perfiles REALES de producción pesan ~600 bytes (Luisa 600,
// Karen 619) con el historial completo de meses de entreno en 10-18 KB. A 90 días el registro de
// comida multiplicaría el perfil por más de 100 y sería, de lejos, lo más pesado de la fila — y
// ese objeto se re-sube ENTERO en cada una de las 3-5 anotaciones del día.
// A 30 días (la misma retención que ya usan agua y pasos) el detalle pesa ~26 KB, proporcionado
// al historial, y el coach conserva un mes completo — más de lo que revisa de una sentada.
// Lo anterior NO se pierde: se agrega al resumen mensual. Desviación de E3 documentada en el plan.
const FOODLOG_KEEP_DAYS = 30;
const FOODLOG_MAX_G = 5000;      // tope de cordura por entrada (5 kg de un alimento)
// El nombre del snapshot es para RELEER una entrada pasada, no para identificar el alimento
// (para eso está `foodId`). Medido el 2026-08-05: sin acotarlo, 90 días de productos de código
// de barras («Galletas Festival Sabor a Vainilla Paquete x 12 unidades») pesan 109 KB contra
// 78 KB de comida normal, y ese objeto se re-sube ENTERO en cada anotación.
const FOODLOG_NAME_MAX = 48;
const FOODLOG_BRAND_MAX = 24;
function _flCut(s, max) { s = String(s == null ? '' : s).trim(); return s.length > max ? s.slice(0, max - 1) + '…' : s; }
const FOODLOG_MEALS = ['desayuno', 'media_m', 'almuerzo', 'media_t', 'cena'];

// Objeto vacío por FÁBRICA, no literal suelto: un campo nuevo queda cubierto solo (lección
// del reset de Comunidad, v398).
function foodLogBlank() { return { d: {}, m: {} }; }
function _flNorm(fl) {
  const o = foodLogBlank();
  if (fl && typeof fl === 'object') {
    if (fl.d && typeof fl.d === 'object') o.d = Object.assign({}, fl.d);
    if (fl.m && typeof fl.m === 'object') o.m = Object.assign({}, fl.m);
  }
  return o;
}
// Un macro puede faltar en la fuente: se conserva `null` («sin dato»), JAMÁS 0 — un 0 es una
// afirmación nutricional falsa, un null es honestidad (E7).
function _flMacro(per100, g) {
  if (per100 == null || per100 === '') return null;
  const n = parseFloat(per100);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * g) / 100;
}
// Construye la entrada-snapshot desde un alimento del catálogo (macros por 100 g) y los gramos
// servidos. Devuelve null si el alimento o la cantidad no son utilizables — el llamador decide
// qué decirle a la persona; aquí no se inventa nada.
function foodLogEntry(food, grams, meal, now, idFn) {
  if (!food || !food.id) return null;
  const g = parseFloat(grams);
  if (!Number.isFinite(g) || g <= 0) return null;
  const gg = Math.min(FOODLOG_MAX_G, Math.round(g));   // tope en el punto ÚNICO de escritura
  const t = now ? now.getTime() : Date.now();
  const e = {
    id: (typeof idFn === 'function' ? idFn() : 'fl' + t + Math.random().toString(36).slice(2, 7)),
    ts: t,
    meal: FOODLOG_MEALS.indexOf(meal) !== -1 ? meal : 'almuerzo',
    src: food.src || 'avi50',
    foodId: food.id,
    name: _flCut(food.name, FOODLOG_NAME_MAX),
    g: gg,
    kcal: _flMacro(food.kcal, gg),
    p: _flMacro(food.p, gg),
    c: _flMacro(food.c, gg),
    f: _flMacro(food.f, gg),
  };
  if (food.barcode) e.barcode = String(food.barcode);
  if (food.brand) e.brand = _flCut(food.brand, FOODLOG_BRAND_MAX);
  return e;
}
// Las entradas de un día (orden estable por ts y luego por id: el render no debe saltar).
function foodLogDay(foodlog, now) {
  const d = (foodlog && foodlog.d) || {};
  const arr = d[habitDayKey(now)] || [];
  return arr.slice().sort((a, b) => (a.ts - b.ts) || String(a.id).localeCompare(String(b.id)));
}
// Suma del día POR MACRO, no solo el total: un total bueno puede tapar un macro roto (lección
// del plan de comida). `parcial` avisa que algún alimento no traía ese macro, para que la
// pantalla no presente como completo lo que no lo está.
function foodLogTotals(entries) {
  const out = { kcal: 0, p: 0, c: 0, f: 0, n: 0, parcial: false };
  (entries || []).forEach(e => {
    if (!e) return;
    out.n++;
    ['kcal', 'p', 'c', 'f'].forEach(k => {
      const v = e[k];
      if (v == null || !Number.isFinite(parseFloat(v))) { out.parcial = true; return; }
      out[k] += parseFloat(v);
    });
  });
  ['kcal', 'p', 'c', 'f'].forEach(k => { out[k] = Math.round(out[k] * 10) / 10; });
  return out;
}
// E3 — PODA con memoria: lo que sale del detalle NO se pierde, se agrega al resumen del mes.
// Sin esto la fila del asesorado crece sin techo y cada anotación re-sube el objeto entero.
function foodLogPrune(foodlog, now) {
  const o = _flNorm(foodlog);
  const base = now ? now.getTime() : Date.now();
  const cutoff = habitDayKey(new Date(base - FOODLOG_KEEP_DAYS * 86400000));
  Object.keys(o.d).forEach(dk => {
    if (dk >= cutoff) return;                       // 'YYYY-MM-DD' ordena lexicográfico
    const tot = foodLogTotals(o.d[dk]);
    if (tot.n > 0) {
      const mk = dk.slice(0, 7);
      const m = o.m[mk] || { dias: 0, kcal: 0, p: 0, c: 0, f: 0 };
      o.m[mk] = {
        dias: m.dias + 1,
        kcal: Math.round(m.kcal + tot.kcal),
        p: Math.round(m.p + tot.p),
        c: Math.round(m.c + tot.c),
        f: Math.round(m.f + tot.f),
      };
    }
    delete o.d[dk];
  });
  return o;
}
// Agregar / editar / borrar. Inmutables (nunca mutan lo que reciben) y siempre podan.
function foodLogAdd(foodlog, entry, now) {
  if (!entry || !entry.id) return _flNorm(foodlog);
  const o = _flNorm(foodlog);
  const k = habitDayKey(now);
  o.d = Object.assign({}, o.d);
  o.d[k] = (o.d[k] || []).filter(e => e && e.id !== entry.id).concat([entry]);
  return foodLogPrune(o, now);
}
function foodLogRemove(foodlog, dayKey, entryId) {
  const o = _flNorm(foodlog);
  if (!o.d[dayKey]) return o;
  o.d = Object.assign({}, o.d);
  const rest = o.d[dayKey].filter(e => e && e.id !== entryId);
  if (rest.length) o.d[dayKey] = rest; else delete o.d[dayKey];
  return o;
}
// E4 — MERGE MULTI-DISPOSITIVO. La app es offline-first: el teléfono PISA la nube con un
// replace total. Sin esto, anotar el almuerzo en el celular y abrir la app en otro aparato
// BORRA el almuerzo — «la app me borró lo que comí» en el módulo que pide 3-5 toques de fe
// al día. Regla: unión por `id` dentro de cada día; si la misma entrada existe en los dos
// lados (se editó), gana el `ts` mayor. Los resúmenes mensuales toman el MÁXIMO de cada lado
// (los dos vienen del mismo pasado; sumarlos lo duplicaría).
function foodLogMerge(a, b) {
  const A = _flNorm(a), B = _flNorm(b);
  const out = foodLogBlank();
  const dias = new Set(Object.keys(A.d).concat(Object.keys(B.d)));
  dias.forEach(dk => {
    const porId = new Map();
    (A.d[dk] || []).concat(B.d[dk] || []).forEach(e => {
      if (!e || !e.id) return;
      const prev = porId.get(e.id);
      if (!prev || (parseFloat(e.ts) || 0) > (parseFloat(prev.ts) || 0)) porId.set(e.id, e);
    });
    const arr = Array.from(porId.values()).sort((x, y) => (x.ts - y.ts) || String(x.id).localeCompare(String(y.id)));
    if (arr.length) out.d[dk] = arr;
  });
  const meses = new Set(Object.keys(A.m).concat(Object.keys(B.m)));
  meses.forEach(mk => {
    const x = A.m[mk] || {}, y = B.m[mk] || {};
    out.m[mk] = {
      dias: Math.max(x.dias || 0, y.dias || 0),
      kcal: Math.max(x.kcal || 0, y.kcal || 0),
      p: Math.max(x.p || 0, y.p || 0),
      c: Math.max(x.c || 0, y.c || 0),
      f: Math.max(x.f || 0, y.f || 0),
    };
  });
  return out;
}
// Progreso del día contra el objetivo, POR MACRO y no solo en el total (un total bueno puede
// tapar un macro roto: lección del plan de comida). `target` es el objetivo del día que ya
// calcula `nutWeekTargets` — aquí no se recalcula nada, se compara. Devuelve, por cada macro,
// lo hecho, la meta, el porcentaje y lo que falta (nunca negativo: el exceso se lee en `pct`).
const FOODLOG_MACROS = [['kcal', 'kcal'], ['p', 'prot_g'], ['c', 'carb_g'], ['f', 'fat_g']];
function foodLogProgress(totals, target) {
  const t = totals || {};
  const out = { parcial: !!t.parcial, n: t.n || 0 };
  FOODLOG_MACROS.forEach(([k, tk]) => {
    const hecho = Math.round((parseFloat(t[k]) || 0) * 10) / 10;
    const meta = Math.round(parseFloat(target && target[tk]) || 0);
    out[k] = {
      hecho, meta,
      pct: meta > 0 ? Math.round(hecho / meta * 100) : null,
      falta: meta > 0 ? Math.max(0, Math.round((meta - hecho) * 10) / 10) : null,
    };
  });
  return out;
}
// ══════════════════════════════════════════════════════════════════════
// LA FRANJA, NO LA CIFRA EXACTA (patrón 2 del estudio de Fitia/MFP)
// ──────────────────────────────────────────────────────────────────────
// Pedirle a alguien que clave «2.089 kcal» es pedirle una precisión que NI EL PROPIO PLAN
// tiene: el plato sirve entre el 94,7% y el 110,2% de lo que promete. Una cifra al gramo finge
// una exactitud que no existe y convierte cualquier día normal en un fracaso.
//
// 🔴 EL ANCHO ESTÁ MEDIDO, NO ESCRITO DE MEMORIA (2026-08-12, ruta `nutBaseFor` contra la nube):
// 25 filas de asesorado → 21 resueltas → **17 que en producción SÍ ven el plan de comida**
// (6 son `tier:'libre'` y nunca lo ven; 4 no resuelven), 119 días-plan. Lo que el plato SIRVE
// como % de lo que promete: min 94,7% · mediana 102,8% · max 110,2%.
//   franja ±5%  → 28 de 119 días-plan quedan fuera (10 personas)
//   franja ±8%  →  6 de 119 (4 personas)
//   franja ±10% →  1 de 119 (**Nayla**, cuyo plato entrega 110,2%)
//   franja ±12% →  0 de 119   ← ELEGIDA
// 🔒 La restricción es dura y no es de gusto: **una franja más estrecha de lo que el plato
// entrega le diría «te pasaste» a quien comió EXACTAMENTE lo que la app le mandó** — la misma
// contradicción de v435/v444, servida por la pantalla que existe para dar tranquilidad.
// Si algún día el plato entrega más fino, esta cifra se re-mide y se aprieta; no al revés.
// 🔁 RE-MEDIDA DOS VECES el 2026-08-15, y la segunda la volvió a APRETAR — que es la dirección que
// esta nota exige y casi no se cumple. (1) Al corregir la yuca (112 → 157) su ración mínima subió
// de 113 a 151 kcal y la esquina mala del barrido se fue a 113,9%: hubo que abrir a ±14%. (2) Al
// traer 8 filas más de la TCAC el plato volvió a entregar FINO y la curva es:
//   ±8% → 13 de 315 fuera · ±10% → 5 · ±11% → 2 · ±12% → 0   ← ELEGIDA (el plato da 94,6%-111,6%)
// ⚠️ Lo que enseña el par: **una franja ensanchada no se queda ensanchada por comodidad**. Si se
// hubiera dejado en 14 «porque ya pasaba», la app le estaría diciendo «vas bien» a alguien con un
// 13% de desvío real. Cada vez que cambie la tabla de alimentos, esta cifra se vuelve a medir en
// las DOS direcciones. Antes de abrirla se probaron dos arreglos del plato —bajarle el tope de
// ración a la yuca y darle un escalón chico de media medida— y ninguno movió una sola cifra.
// ⚠️ Solo para CALORÍAS. Por macro el reparto es mucho más ancho (grasa 80,9%-129,2%) y una
// franja de ±29% no dice nada: los macros siguen con su porcentaje.
// 🔁 CUARTA RE-MEDIDA (2026-08-18, v501) — y esta vez APRIETA, que es la dirección que esta nota
// exige. No cambió la tabla: cambió la forma de CONTAR. El plato sumaba sus calorías con la fórmula
// genérica `4p+4c+9f` mientras el registro sumaba el campo `kcal` de la fuente — dos definiciones
// de caloría vivas en la misma app. Medido: el plato **se contaba a sí mismo un +1,43% de más de
// media y hasta +5,18%**, y el sitio donde más pegaba eran los ACOMPAÑANTES, que son las verduras
// (la fórmula se pasa +28,7% en la espinaca porque su carbohidrato TOTAL incluye la fibra).
// Con la caloría de la fuente en las dos puntas, el barrido de 315 días-plan entrega **91,9%-112,3%**:
//   ±10% → 3 fuera · ±11% → 2 · ±12% → 1 · ±13% → 0   ← ELEGIDA
// 🔒 Y el efecto que de verdad importa: el plato y el REGISTRO ya dicen el mismo número para la
// misma comida (coinciden ±1 kcal en 202 de 315 días y el peor caso son **3 kcal**; antes se
// separaban ~35). La contradicción de v477 queda cerrada.
// 🔁 TERCERA RE-MEDIDA (2026-08-16, v490 — las 6 filas sin fuente pasaron a su valor real). Vuelve
// a abrirse a ±14%, y hay que decir con precisión POR QUÉ, porque la nota de arriba manda apretar:
//   BARRIDO SINTÉTICO (315 días-plan): el plato entrega 93,0%-114,0%
//     ±8% → 17 fuera · ±10% → 7 · ±11% → 5 · ±12% → 3 · ±13% → 3 · ±14% → 0   ← ELEGIDA
//   PERSONAS REALES (19 perfiles de la nube resueltos por `nutBaseFor`, 399 días-plan): el plato
//   entrega 95,7%-111,4% y **±12% deja 0 fuera** — o sea que HOY no hay nadie a quien esto afecte
//   (con la tabla vieja daba 95,2%-111,3%: la corrección de los datos casi no los movió).
// 🔴 Se abre por la ESQUINA, no por la gente, igual que en la primera re-medida: el barrido tiene
// un perfil (1.800 kcal con 30% de proteína en día de DESCANSO) que ninguna de las 19 ocupa, y una
// franja que no lo cubra le diría «te pasaste» a la primera persona que caiga ahí.
// 🔴 Y la causa de esa esquina NO es la tabla nueva: con la vieja ya entregaba 108,5%. Ahí el plato
// sirve **4 huevos en el desayuno y otros 4 en la cena** y la grasa se va a 67 g contra un objetivo
// de 50 — o sea que casi todo el exceso es la GRASA del huevo, no la proteína.
// 🔴 **CORRECCIÓN MEDIDA (2026-08-18, v494).** Esta nota decía que la causa era `NUT_PROT_MIN_SHARE`
// y que «el día que eso baje, esta cifra se vuelve a apretar a 12». **Es falso, y se supo bajándolo:
// con 0,70 y con 0,60 la esquina entrega exactamente lo mismo (93%-114%), el mismo día (1.800 kcal,
// descanso, día 3) y con los mismos 8 huevos.** **Una hipótesis escrita al lado de una constante se
// lee como un hecho: esta llevaba dos versiones diciéndole al siguiente por dónde atacar.**
// 🔁 SEGUIMIENTO (v495): se midió el otro sospechoso, el tope de ración del huevo. **Tampoco la
// cierra.** Con `maxG: 200` (4 huevos, el que se puso porque sale gratis) la esquina entrega
// exactamente lo mismo, y con 150 g **EMPEORA a 114,6%** — el «recorta en vez de repartir» del
// 2026-08-10 otra vez. Lo ÚNICO que la cierra es topar el huevo en **2 huevos** (93,3%-109,6%,
// ±12% → 0 fuera), y eso sí se paga: **tres cenas reales caen al 84% de su proteína**, las comidas
// pasadas del 130% suben de 3 a 7 y la variedad baja de 44 a 41. **Es una decisión dietética, de
// Andrés, no técnica: la franja se queda en ±14% hasta que él la tome**, y el precio queda medido
// aquí para que quien la tome no tenga que volver a medirlo.
// ──────────────────────────────────────────────────────────────────────
// LA VERSIÓN QUE SE MUESTRA SE DERIVA DE LA QUE SE SIRVIÓ (v491)
// ──────────────────────────────────────────────────────────────────────
// 🔴 Hasta v490 la barra del coach decía «v2.0 · Jun 2026» escrito a mano en el HTML: llevaba
// DOS MESES y ~490 despliegues mintiendo. Lo destapó una auditoría externa que copió esa etiqueta
// y fechó TODO su informe en «v2.0 (Junio 2026)» — o sea que el rótulo no solo estaba viejo:
// engañó a quien vino a evaluar la app. Es la clase de v437 y v486 (el número se arregla y el
// rótulo se queda), aquí aplicada a la propia app.
// 🔒 Ahora sale del `?v=` con el que el navegador PIDIÓ los scripts, que es el despliegue que la
// persona está corriendo de verdad. No se puede quedar viejo porque no hay nada que actualizar.
// 🔒 Y de paso cierra un punto abierto desde v415: cuando alguien reportaba un fallo no había
// forma de saber en qué versión iba su teléfono. Ahora lo lee en su propio perfil y lo dicta.
function appBuildFrom(urls) {
  const vs = [];
  (urls || []).forEach(u => {
    const m = /[?&]v=(\d+)/.exec(String(u || ''));
    if (m) { const n = parseInt(m[1], 10); if (n > 0) vs.push(n); }
  });
  return vs.length ? Math.max.apply(null, vs) : null;
}
function appBuildLabel(urls) {
  const b = appBuildFrom(urls);
  // Sin `?v=` NO se inventa un número ni se deja el último que se recuerde: se dice que no se
  // sabe. Un rótulo que adivina es exactamente lo que se está quitando de aquí.
  return b ? ('AVI · versión ' + b) : 'AVI';
}

const FOODLOG_BAND = 0.13;
function foodLogBandFor(meta, hecho) {
  const m = Math.round(parseFloat(meta) || 0);
  if (!(m > 0)) return null;
  const lo = Math.round(m * (1 - FOODLOG_BAND));
  const hi = Math.round(m * (1 + FOODLOG_BAND));
  const h = Math.round((parseFloat(hecho) || 0) * 10) / 10;
  return {
    lo, hi, meta: m, hecho: h,
    estado: h < lo ? 'bajo' : (h > hi ? 'alto' : 'dentro'),
    // 🔴 Lo que falta para ENTRAR EN LA FRANJA, no para clavar el número exacto. Y se redondea
    // AQUÍ, porque la pantalla que lo rehizo a mano sacó «36.799999999999955» (reporte del PO).
    falta: Math.max(0, Math.round(lo - h)),
    // Lo que sobra por encima del techo (0 si no se pasó). Sirve para no decir «te faltan 0».
    sobra: Math.max(0, Math.round(h - hi)),
  };
}
// ── LA SEMANA EN UNA FILA (patrón 3 del estudio) ──────────────────────────────
// El dato ya existía y solo lo veía el coach. `estado` por día: 'vacio' (no registró — que NO
// es «comió cero»: es «no sabemos», la misma regla que ya protege el promedio del coach),
// 'bajo' | 'dentro' | 'alto', o 'sinmeta' si ese día no tiene plan contra el que comparar.
function foodLogWeekStates(foodlog, targetsPorDia, now, dias) {
  return foodLogWeek(foodlog, now, dias).map(d => {
    const t = targetsPorDia && targetsPorDia[d.dayIndex];
    const band = (d.n > 0 && t) ? foodLogBandFor(t.kcal, d.kcal) : null;
    return Object.assign({}, d, {
      band,
      estado: d.n === 0 ? 'vacio' : (band ? band.estado : 'sinmeta'),
    });
  });
}
// ── EL VOCABULARIO DE LOS ESTADOS, EN UN SOLO SITIO ───────────────────────────
// 🔴 Vivía suelto en app-5-salud.js (`_FL_ESTADO`) y el coach no lo tenía: su fila de 7 días
// pintaba BINARIO («registró / no registró») mientras la asesorada leía «✓ vas en tu franja».
// Duplicarlo en app-3 era fabricar la segunda verdad de v435/v444 a mano, así que vive aquí y
// las DOS pantallas leen de esto. El TEXTO cambia por audiencia (`tu` / `su`) porque una lee
// sobre sí misma y el otro sobre ella; lo que NO puede cambiar es qué estados hay y cuáles
// cuentan como fuera.
// 🔒 `fuera` es lo que hace posible el candado por CONTEO: los días que el coach ve como
// desviados tienen que ser EXACTAMENTE los que ella ve fuera de su franja. Y ni `vacio` ni
// `sinmeta` cuentan como fuera —«no sabemos» y «no hay con qué comparar» no son un fallo—,
// que es la misma regla del hueco que protege el promedio.
const FL_ESTADO_UI = {
  dentro:  { bg: '--gl',  fg: '--gt',  tu: 'en tu franja',  su: 'en su franja',  fuera: false },
  bajo:    { bg: '--bll', fg: '--blt', tu: 'por debajo',    su: 'por debajo',    fuera: true  },
  alto:    { bg: '--orl', fg: '--ort', tu: 'por encima',    su: 'por encima',    fuera: true  },
  sinmeta: { bg: '--bg',  fg: '--t2',  tu: 'registrado',    su: 'registrado',    fuera: false },
  vacio:   { bg: '--bg',  fg: '--t3',  tu: 'sin registrar', su: 'sin registrar', fuera: false },
};
// Cuántos días de la semana caen dentro / fuera de franja. Fuente ÚNICA para las dos
// superficies: si el coach contara por su lado, volvería la contradicción que esto cierra.
function foodLogBandCount(semana) {
  const out = { dentro: 0, fuera: 0, registrados: 0 };
  (semana || []).forEach(d => {
    if (!d) return;
    if (d.n > 0) out.registrados++;
    if (d.estado === 'dentro') out.dentro++;
    const e = FL_ESTADO_UI[d.estado];
    if (e && e.fuera) out.fuera++;
  });
  return out;
}
// ── F4: lo que ve el COACH ────────────────────────────────────────────────────
// Últimos N días con su total (hoy de último), como `waterWeek`. `n` = cuántos alimentos anotó.
function foodLogWeek(foodlog, now, dias) {
  const base = now ? now.getTime() : Date.now();
  const N = Math.max(1, parseInt(dias) || 7);
  const out = [];
  for (let i = N - 1; i >= 0; i--) {
    const d = new Date(base - i * 86400000);
    const tot = foodLogTotals(foodLogDay(foodlog, d));
    out.push({ day: habitDayKey(d), dayIndex: d.getDay(), n: tot.n, kcal: tot.kcal, p: tot.p, c: tot.c, f: tot.f, parcial: tot.parcial });
  }
  return out;
}
// Adherencia y desvío por macro para la ficha del coach.
// 🔴 EL PROMEDIO SOLO CUENTA LOS DÍAS QUE REGISTRÓ. Un día sin registrar NO es «comió cero»: es
// «no sabemos». Promediarlo contra 0 haría ver a todo el mundo en déficit brutal y el coach
// tomaría decisiones sobre un dato inventado — la peor forma de mentir es con un promedio.
// `targetsPorDia` = mapa dayIndex(0..6) → objetivo de ese día (el que ya da `nutWeekTargets`).
function foodLogAdherence(foodlog, targetsPorDia, now, dias) {
  const week = foodLogWeek(foodlog, now, dias);
  const conRegistro = week.filter(d => d.n > 0);
  const out = {
    dias: week.length, registrados: conRegistro.length, week,
    parcial: conRegistro.some(d => d.parcial),
    prom: null, meta: null, desvio: null,
  };
  if (!conRegistro.length) return out;
  const suma = { kcal: 0, p: 0, c: 0, f: 0 }, metaSuma = { kcal: 0, p: 0, c: 0, f: 0 };
  let conMeta = 0;
  conRegistro.forEach(d => {
    ['kcal', 'p', 'c', 'f'].forEach(k => { suma[k] += d[k] || 0; });
    const t = targetsPorDia && targetsPorDia[d.dayIndex];
    if (t) {
      conMeta++;
      metaSuma.kcal += parseFloat(t.kcal) || 0;
      metaSuma.p += parseFloat(t.prot_g) || 0;
      metaSuma.c += parseFloat(t.carb_g) || 0;
      metaSuma.f += parseFloat(t.fat_g) || 0;
    }
  });
  const n = conRegistro.length;
  out.prom = { kcal: Math.round(suma.kcal / n), p: Math.round(suma.p / n), c: Math.round(suma.c / n), f: Math.round(suma.f / n) };
  if (!conMeta) return out;                       // sin plan no hay contra qué comparar: no se opina
  out.meta = { kcal: Math.round(metaSuma.kcal / conMeta), p: Math.round(metaSuma.p / conMeta), c: Math.round(metaSuma.c / conMeta), f: Math.round(metaSuma.f / conMeta) };
  out.desvio = {};
  ['kcal', 'p', 'c', 'f'].forEach(k => {
    out.desvio[k] = out.meta[k] > 0 ? Math.round((out.prom[k] - out.meta[k]) / out.meta[k] * 100) : null;
  });
  return out;
}
// Días DISTINTOS con al menos una comida guardada en los últimos N días. Es la métrica del
// criterio de corte (§8.4) y la usa `scripts/nut-adherencia.mjs`: se DERIVA del propio
// registro, sin tabla de telemetría ni dato personal nuevo.
function foodLogActiveDays(foodlog, now, ventanaDias) {
  const o = _flNorm(foodlog);
  const base = now ? now.getTime() : Date.now();
  const desde = habitDayKey(new Date(base - (ventanaDias || 21) * 86400000));
  const hasta = habitDayKey(now);
  return Object.keys(o.d).filter(dk => dk >= desde && dk <= hasta && (o.d[dk] || []).length > 0).length;
}

// ── Config de HIIT rápido (v301): el usuario elige rondas/trabajo/descanso ──
// Clamps de cordura: rondas 1-20, trabajo 10-180s, descanso 5-180s. Basura/NaN → el
// default del preset. Puro (lo usa el mini-modal de Entrenamientos rápidos).
function clampQwHiit(cfg, def) {
  cfg = cfg || {}; def = def || {};
  const pick = (v, d, lo, hi) => {
    const n = parseInt(v);
    if (!Number.isFinite(n)) return d;
    return Math.min(hi, Math.max(lo, n));
  };
  return {
    rounds: pick(cfg.rounds, def.rounds || 4, 1, 20),
    work:   pick(cfg.work,   def.work   || 30, 10, 180),
    rest:   pick(cfg.rest,   def.rest   || 15, 5, 180),
  };
}

// ── Los minutos que quedan anotados al cerrar un cardio (v717) ──
// 🔴 La casilla de MINUTOS del cardio en el guiado muestra el último registro o el objetivo, pero
// solo se anotaba al TECLEAR: quien tocaba ▶ Empezar con lo que ya decía la casilla terminaba el
// cardio con el cronómetro y el historial guardaba los minutos VACÍOS. Medido el 23-oct-2026: 37
// de 99 series de cardio cerradas, de 12 personas. Orden de la verdad: lo que CORRIÓ el
// cronómetro (con los +15 s que se le sumaron) → lo que dice la casilla → el objetivo de la
// rutina. Nada válido → null: no se inventan minutos. Un decimal (20,5 tras dos +15 s).
function cardioLoggedMin(secsRan, typed, target) {
  const s = Number(secsRan);
  if (Number.isFinite(s) && s > 0) return Math.round(s / 6) / 10;
  for (const v of [typed, target]) {
    const n = parseFloat(v);
    if (Number.isFinite(n) && n > 0) return Math.round(n * 10) / 10;
  }
  return null;
}

// ── Los segundos de CARDIO ya hechos en una sesión (v723) ──
// 🔴 Reporte del PO (28-oct-2026, capturas suyas y de Carla): 10 min de bici en «Cardio a tu ritmo» y la
// pantalla de cierre decía «1 min · 11 kcal» (a ella, 8). El inicio de la sesión (`startedAt`) se sellaba al
// marcar la PRIMERA serie, que en una serie de fuerza es casi su comienzo; pero un cardio se marca cuando el
// cronómetro TERMINA. Si el cardio abre la sesión, el reloj de pared arranca al final de él y sus minutos no
// existen: en una sesión de solo cardio midió 0 s, el piso de 60 s lo dejó en «1 min» y las calorías se
// estimaron sobre ese minuto. Medido en el respaldo del 28-oct: 6 sesiones de 3 personas, todas de solo cardio
// y todas con `startedAt` igual a `finishedAt`.
// Suma los minutos anotados de las series MARCADAS de cardio, con la forma del snapshot del historial
// ({track, sets:[{min, done}]}). Solo el cardio: una serie de fuerza, una plancha o una ronda de HIIT duran un
// minuto o menos, y la sesión de solo HIIT ya tiene su duración por protocolo (`hiitProtocolSec`). El tope de
// 600 min es el mismo de `_SANE_MAX`: lo que pasa de ahí no es un minuto, es un error de tecleo. PURA.
function cardioDoneSec(exercises) {
  let sec = 0;
  (Array.isArray(exercises) ? exercises : []).forEach(ex => {
    if (!ex || ex.track !== 'cardio' || !Array.isArray(ex.sets)) return;
    ex.sets.forEach(s => {
      if (!s || s.done !== true) return;
      const m = parseFloat(s.min);
      if (Number.isFinite(m) && m > 0 && m <= _SANE_MAX.min) sec += m * 60;
    });
  });
  return Math.round(sec);
}

// ── La cura de las sesiones que ya quedaron guardadas así (v723) ──
// El arreglo va hacia adelante (`saveSessionToHistory` resta el cardio ya hecho al sellar el inicio); las 6
// sesiones medidas seguirían diciendo «1 min · 8 kcal» en el historial, en la ficha del coach y en el resumen de
// la semana. Aquí SÍ se puede reescribir, a diferencia del HIIT (v545): la sesión guarda los minutos de su cardio,
// y una sesión no puede durar MENOS que el cardio que se hizo en ella. Si `durationSec` es menor:
//   · la duración pasa a ser la del cardio;
//   · las calorías se escalan en la misma proporción (son MET × peso × horas, lineales en el tiempo: así se
//     conservan el peso y el MET con que se estimaron, sin adivinar ninguno de los dos);
//   · el inicio se corre para que de inicio a fin cuente lo mismo (lo lee la tarjeta de Comunidad).
// Lo que había queda en `healedDur` (regla del repo desde v536: la app no cambia un dato de alguien en silencio).
// Idempotente por construcción: la curada ya dura lo que su cardio y no vuelve a entrar. PURA: no escribe ni
// decide cuándo correr.
function healCardioDuration(history) {
  const arr = Array.isArray(history) ? history : [];
  let fixed = 0;
  const out = arr.map(h => {
    if (!h) return h;
    const dur = Number(h.durationSec);
    if (!Number.isFinite(dur) || dur <= 0) return h;     // sin duración guardada no hay nada que corregir
    const cardio = cardioDoneSec(h.exercises);
    if (cardio <= dur) return h;
    const nh = { ...h, durationSec: cardio,
      healedDur: { durationSec: dur, kcal: h.kcal == null ? null : h.kcal, startedAt: h.startedAt || null } };
    const k = Number(h.kcal);
    if (Number.isFinite(k) && k > 0) nh.kcal = Math.round(k * cardio / dur);
    const fin = Date.parse(h.finishedAt || ''), ini = Date.parse(h.startedAt || '');
    if (Number.isFinite(fin) && (!Number.isFinite(ini) || fin - ini < cardio * 1000)) nh.startedAt = new Date(fin - cardio * 1000).toISOString();
    fixed++;
    return nh;
  });
  return { history: fixed ? out : arr, fixed };
}

// ── v762 · LAS CALORÍAS DE LA SESIÓN, POR TIEMPO Y CON EL MET DE CADA CARDIO ──────────────────────────────────────
// Roadmap «🏃 CARDIO — lo que sigue a v723» (guardado por el PO el 28-oct; «sigue con lo del cardio», 29-nov).
// 🔴 ANTES (`_sessionMET`, app-4): el MET de la sesión era el PROMEDIO por número de ejercicios. 20 min de cardio en una
// sesión de 6 ejercicios pesaban 1/7, igual que una serie de curl. Y todo cardio valía 7: caminar a paso normal anda
// por 3,5 y la escaladora por encima de 8. Medido el 28-oct: 93 sesiones mixtas con cardio (91 lo llevan al final).
// AHORA: kcal = peso × (Σ MET de cada cardio × SUS minutos anotados + MET del resto × el tiempo que queda) / 3600.
// · Los minutos del cardio son los que la persona marcó (`cardioDoneSec`, la misma fuente de la duración desde v723).
// · El resto de la sesión vale el promedio de las modalidades que NO son cardio (lo de siempre: pesas 5, reps 4…).
// · Una sesión de solo cardio: el hueco que el reloj mide fuera de los minutos (pasar de una máquina a otra) va al MET
//   de su cardio, como antes. Un cardio sin minutos anotados cuenta como un ejercicio más, al MET de su actividad.
// PURA: recibe el snapshot que guarda el historial ({id, track, sets:[{min, done}]}) y no lee nada global.
const TRACK_MET = { cardio: 5, hiit: 8, peso_reps: 5, reps: 4, tiempo: 4 };
const TRACK_MET_RESPALDO = 5.5;
// El MET de cada actividad de cardio continuo, por id del catálogo. DICTAMEN DE ANDRÉS HYP (29-nov-2026), vinculante:
// valores del Compendio de Actividades Físicas (Ainsworth 2011 / Herrmann 2024) para hacerlo «a su ritmo», REBAJADOS a
// propósito donde el Compendio da rango: la cifra es un ESTIMADO y es mejor quedarse corto que prometer de más.
// 🔴 La quema de la sesión NO se devuelve como comida (no se suma al gasto del día): hoy no se hace y no debe hacerse.
const CARDIO_MET = {
  e20: 4.5,   // Caminar o trotar: caminar a paso vivo 3,8-5,0; trotar 7,0. Una sola opción para los dos → 4,5 (el que trota queda corto, a propósito)
  e375: 5.5,  // Caminata en cinta inclinada: caminar en subida suave 5,3 (con 6 % o más sube a 8,0)
  e64: 6.0,   // Bicicleta estática: 100 W ligero 5,5 · 150 W moderado 7,0
  e67: 5.0,   // Elíptica, esfuerzo moderado
  e135: 8.0,  // Escaladora: stair-treadmill general 9,0, rebajado un punto
  e65: 6.0,   // Remo ergómetro: general 4,8 · 100 W moderado 7,0
  e66: 9.0,   // Salto a la cuerda, ritmo lento 8,8 (con pausas y tropiezos)
  e141: 3.0,  // Marcha en el sitio: caminar 2,5 mph 3,0
  e142: 4.0,  // Paso lateral: aeróbicos de bajo impacto 5,0, rebajado por suave
  e143: 3.8,  // Talones atrás suave: calistenia moderada
  e144: 5.5,  // Sombra de boxeo: POR ANALOGÍA con el saco (el Compendio no trae «sombra»)
  e145: 5.0,  // Subir y bajar escalón: step con escalón bajo 5,5 · escaleras lento 4,0
  e248: 4.5,  // Bicicleta reclinada: ritmo suave (pensada para sobrepeso o poca movilidad)
  e249: 8.0,  // Bici indoor (spinning): clase 8,5, a su ritmo no llega
  e372: 6.0,  // Ski erg: POR ANALOGÍA (remo moderado, esquí de fondo en máquina); la cifra más dudosa
  e373: 8.0,  // Bicicleta de asalto: 175-200 W 8,5-10,5, rebajado
  e374: 8.0,  // Escalador vertical: POR ANALOGÍA (stair-treadmill 9,0, escalada indoor 7,5)
  e381: 4.5,  // Caminata con chaleco lastrado: caminar 3,5 mph más la carga
};
// Un cardio que no está en la lista: el moderado típico del Compendio (antes 7, que no se sostenía). No bajarlo de 4,5.
const CARDIO_MET_RESPALDO = 5;
// Ejercicios que NO son cardio por minutos pero tienen un gasto propio que no es el de su modalidad. El volteo de llanta
// (reps) es entrenamiento de resistencia VIGOROSO (6,0), no el 4 de las repeticiones: vale porque su tiempo es el del
// reloj de la sesión, con sus pausas reales.
const EX_MET = { e382: 6.0 };
function exerciseMET(ex) {
  const t = ex && (ex.track || exTrack(ex));
  // v763 · una opción de «Cardio a tu ritmo» trae SU met (Caminar 4, Trotar 7) y viaja en la sesión; acotado por si acaso.
  const propio = Number(ex && ex.met);
  if (t === 'cardio' && propio >= 1 && propio <= 15) return propio;
  if (t === 'cardio') return (ex && CARDIO_MET[ex.id]) || CARDIO_MET_RESPALDO;
  if (ex && EX_MET[ex.id]) return EX_MET[ex.id];
  return TRACK_MET[t] || TRACK_MET_RESPALDO;
}
function sessionKcal(exercises, durationSec, weightKg) {
  const dur = Number(durationSec);
  if (!Number.isFinite(dur) || dur <= 0) return null;
  const w = Number(weightKg) > 0 ? Number(weightKg) : 70;
  const exs = (Array.isArray(exercises) ? exercises : []).filter(Boolean);
  if (!exs.length) return Math.round(TRACK_MET_RESPALDO * w * dur / 3600);
  const esCardio = ex => (ex.track || exTrack(ex)) === 'cardio';
  let cardioSec = 0, cardioMetSec = 0;
  exs.forEach(ex => {
    if (!esCardio(ex)) return;
    const s = cardioDoneSec([Object.assign({}, ex, { track: 'cardio' })]);
    cardioSec += s; cardioMetSec += s * exerciseMET(ex);
  });
  // Una sesión no dura menos que su cardio (v723); si el reloj dijera menos, manda el reloj y el cardio se escala.
  if (cardioSec > dur) { cardioMetSec *= dur / cardioSec; cardioSec = dur; }
  const prom = l => l.reduce((a, ex) => a + exerciseMET(ex), 0) / l.length;
  const otros = exs.filter(ex => !esCardio(ex));
  const sinMinutos = exs.filter(ex => esCardio(ex) && cardioDoneSec([Object.assign({}, ex, { track: 'cardio' })]) === 0);
  const metResto = otros.length || sinMinutos.length ? prom(otros.concat(sinMinutos))
    : (cardioSec > 0 ? cardioMetSec / cardioSec : TRACK_MET_RESPALDO);
  return Math.round(w * (cardioMetSec + metResto * (dur - cardioSec)) / 3600);
}

// ── CARDIO A TU RITMO (v718) ──
// Pedido del PO (23-oct-2026): en «¿Hoy quieres algo distinto?» solo había intervalos, y quien quería
// caminar o montar bici 20-30 minutos seguidos no podía: el HIIT en Máquina topa el trabajo en 180 s.
// Medido ese día: es el rápido más usado (105 sesiones, 10 personas) y dos lo forzaron a 1 ronda de 3 min.
// El cardio continuo ya existía en el catálogo y en el guiado (casilla de minutos + cronómetro); faltaba
// la puerta. La persona elige DÓNDE; los minutos van en la tarjeta del guiado, que recuerda los de la
// última vez POR actividad (id de rutina propio por opción → sus registros no se mezclan).
const QUICK_CARDIO_OPTIONS = [
  // v763 · «Caminar o trotar» se PARTIÓ en dos (recomendación de Andrés Hyp, 29-nov; el PO: «parte caminar o trotar»):
  // con un solo MET (4,5) quien trota quedaba corto. Las dos son el MISMO ejercicio del catálogo (`ex`, e20 «Carrera /
  // Caminata»): el filtro de lesiones (Laura) y el historial no cambian; cambia el gasto (`met`), que viaja en la sesión,
  // el nombre y la foto (Caminar usa la de la caminata en cinta: la de e20 es trotando). Caminar conserva el id `e20`,
  // así su rutina (`qw_cardio_e20`) recuerda los minutos de quien ya usaba la opción vieja.
  { id: 'e20',  label: 'Caminar',              sub: 'Afuera o en la caminadora, a paso vivo', ic: 'footprints', nombre: 'Caminata', met: 4, img: 'e375' },
  { id: 'e20t', ex: 'e20', label: 'Trotar',  sub: 'Afuera o en la caminadora, a un ritmo que aguantes', ic: 'footprints', nombre: 'Trote', met: 7 },
  { id: 'e375', label: 'Caminadora inclinada', sub: 'Caminar en subida, sin correr',   ic: 'footprints' },
  { id: 'e64',  label: 'Bicicleta estática',   sub: 'Sin impacto en las rodillas',     ic: 'bike' },
  { id: 'e67',  label: 'Elíptica',             sub: 'Sin impacto, piernas y brazos',   ic: 'heart' },
  { id: 'e135', label: 'Escaladora',           sub: 'Subir escalones a tu ritmo',      ic: 'heart' },
  { id: 'e65',  label: 'Remo',                 sub: 'Piernas, espalda y brazos',       ic: 'heart' },
];
// Arma la rutina de un solo bloque de cardio continuo. `catalog` = la lista donde buscar el ejercicio
// (la del dispositivo primero y el catálogo del código después: una copia vieja de `ax_e` puede no
// tener los más nuevos). Siempre `track:'cardio'` y 1 serie, aunque el coach le haya cambiado el tipo.
// Opción que no existe → null. Los minutos sugeridos son los del catálogo (20 si no trae).
function quickCardioRoutine(optId, catalog) {
  const opt = QUICK_CARDIO_OPTIONS.find(o => o.id === optId);
  if (!opt) return null;
  const exId = opt.ex || opt.id;
  const base = (Array.isArray(catalog) ? catalog : []).find(e => e && e.id === exId)
    || { id: exId, name: opt.label, muscle: 'cardio', type: 'Cardio' };
  const min = parseInt(base.reps);
  const ex = Object.assign({}, base, { sets: 1, reps: min > 0 ? min : 20, track: 'cardio' },
    opt.nombre ? { name: opt.nombre } : {}, opt.met ? { met: opt.met } : {}, opt.img ? { imgId: opt.img } : {});
  delete ex.hiit;
  return { id: 'qw_cardio_' + optId, name: 'Cardio · ' + opt.label, day: 'Libre', quick: true, exercises: [ex] };
}

// 🔴 v726 · LOS ENTRENAMIENTOS RÁPIDOS NO MIRABAN NINGUNA LIMITACIÓN. Era el hueco n.º 6 del dictamen
// de Laura del 8-ago, y lo volvió a medir el 5-nov (`docs/poblaciones-2026-11-05/laura.md`, «Qué NO
// miré»): el generador, el selector de sustitución, el calentamiento y la marca del coach pasan por
// `limitationsFor`; la biblioteca de rápidos, a un toque de «Hoy», no. Medido en los datos reales el
// mismo día: un asesorado con «hernia umbilical» en su nota hizo «Abdomen Express» dos veces, con el
// crunch que su plan le quita.
// 🔒 SE FILTRA, NO SE MARCA: los arma la app y los elige la persona, que no tiene criterio clínico para
// leer una marca (la regla de la casa: lo que arma el algoritmo se FILTRA, lo que arma una persona se
// MARCA). Misma puerta que todo lo demás (`exerciseContraindicated`), jamás una segunda lista.
// `lib` = la lista del dispositivo y el catálogo, en ese orden: se prueba CADA copia del id, porque el
// coach puede haber renombrado el ejercicio y el criterio clínico vive en el nombre del catálogo.
function quickWorkoutFit(items, limKeys, lib, opts) {
  const L = Array.isArray(lib) ? lib : [];
  const keys = limKeys || [];
  const keep = [], quitados = [];
  (items || []).forEach(it => {
    if (!it || !it.id) return;
    const copias = L.filter(e => e && e.id === it.id);
    if (!copias.length) copias.push({ id: it.id, name: it.name || '' });
    // v741 · en un rápido con protocolo HIIT (`hiit: {work, rest}`) el ejercicio se hace en HIIT aunque su tipo no lo sea:
    // con presión arterial o embarazo, «HIIT sin equipo» seguía ofreciéndose con los escaladores a 30 s fuerte / 15 s.
    if (it.hiit) copias.push({ id: it.id, name: copias[copias.length - 1].name || '', type: 'HIIT' });
    const zonas = keys.filter(z => copias.some(ex => exerciseContraindicated(ex, [z], L)));
    // v749 · edad y nivel SOLO donde el ítem lo pide (`soloAdultoNivel`: hoy la llanta del rápido `qw_llantas`).
    // La v747 pasaba a todos los rápidos por la regla de carga axial del generador y le quitaba a un menor de 15 la
    // «Sentadilla con Salto» (peso corporal) de «HIIT sin equipo» y «Cardio Pliométrico»: nadie pidió eso.
    // Menor de 16 (mismo corte que `_qwOpts`) → «tu edad»; nivel Principiante → «tu nivel» (e382 es nivel A).
    if (it.soloAdultoNivel && opts) {
      if (opts.minor && !zonas.includes('menor')) zonas.push('menor');
      if (opts.principiante && !zonas.includes('nivel')) zonas.push('nivel');
    }
    if (zonas.length) quitados.push({ id: it.id, name: copias[copias.length - 1].name || it.id, zonas });
    else keep.push(it);
  });
  return { keep, quitados, zonas: [...new Set([].concat(...quitados.map(q => q.zonas)))] };
}
// Cómo se le nombra la zona A LA PERSONA, con su posesivo. `GEN_ZONE_LABEL` le habla al coach y no
// siempre acepta un «tu» delante («tu la parte de atrás de tu muslo»).
// Las condiciones (v727) van con la frase de Laura, sin diagnósticos (`GEN_COND_CLIENT`).
const GEN_ZONE_LABEL_CLIENT = { isquios: 'la parte de atrás de tu muslo', generic: 'tu lesión', menor: 'tu edad', nivel: 'tu nivel' };
function zoneLabelClient(z) {
  return GEN_ZONE_LABEL_CLIENT[z] || GEN_COND_CLIENT[z] || (GEN_ZONE_LABEL[z] ? 'tu ' + GEN_ZONE_LABEL[z] : '');
}
// «tu rodilla y tu zona lumbar». Dice de DÓNDE sale el filtro, nunca que lo que queda sea seguro.
function quickFitZonas(zonas) {
  const l = [...new Set(_dedupCondKeys(zonas || []).map(zoneLabelClient).filter(Boolean))];
  if (!l.length) return '';
  return l.length === 1 ? l[0] : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];
}
// La biblioteca entera pasada por las limitaciones de la persona. Un rápido que se queda sin
// ejercicios no se ofrece (`oculto`); «Cardio a tu ritmo» se mide por sus OPCIONES (`opciones`).
function quickWorkoutsFor(list, limKeys, lib, opts) {
  return (list || []).map(w => {
    // v763 · el filtro mira el EJERCICIO (`ex`); la pantalla, la OPCIÓN (`opt`): Caminar y Trotar son el mismo e20.
    const items = w.cardio ? QUICK_CARDIO_OPTIONS.map(o => ({ id: o.ex || o.id, opt: o.id })) : (w.items || []);
    const fit = quickWorkoutFit(items, limKeys, lib, opts);
    return {
      w: w.cardio ? w : Object.assign({}, w, { items: fit.keep }),
      opciones: w.cardio ? fit.keep.map(i => i.opt || i.id) : null,
      total: items.length,
      quedan: fit.keep.length,
      quitados: fit.quitados,
      zonas: fit.zonas,
      oculto: items.length > 0 && fit.keep.length === 0,
    };
  });
}

// ── Novedades de la app (v302): qué mostrarle al asesorado — puro, testeable ──
// Devuelve las entradas MÁS NUEVAS que la última versión vista (seenV), de la más
// reciente a la más vieja, tope 3 (una tarjeta digerible; lo viejo ya no es noticia).
// 🔴 EL RECORTE VA DESPUÉS DEL FILTRO, NO ANTES. Cortaba a 3 y la pantalla filtraba las novedades
// `coach:true` DESPUÉS: en cuanto las tres más nuevas fueron todas de Premium (pasó en v478), a
// quien está en el tier libre **no le quedaba ninguna y el tour no abría nunca**. Nadie lo habría
// notado — un tour que no sale no da error, y las novedades viejas ya se habían pasado de largo.
// Puerta cerrada, ventana abierta: la misma familia del filtro de lesiones y el calentamiento.
// `opts.coach === false` = no tiene coach. Sin `opts` se comporta como antes (compatibilidad).
//
// 🔴 SON DOS PÚBLICOS, NO UNO (v508). `coach` y `premium` NO son el mismo corte y confundirlos
// deja gente sin enterarse de lo suyo: `clientHasCoach` excluye al tier **'app'** (Premium sin
// coach), que en producción son **7 personas de 24** — más que el tier libre. Una novedad sobre una
// función Premium-de-app (el registro de comida, el plan del día) marcada `coach:true` no les
// llegaría, aunque la tengan y la usen. Y al revés: marcarla para todos se la promete a las 4 del
// tier libre, que es el error que v316 ya pagó con el chat.
//   · `coach:true`   → solo quien tiene coach de verdad (chat, lista del mercado…).
//   · `premium:true` → todo el que NO es libre, coach o no (registro de comida, plan del día).
//   · sin marca      → para todos.
function newsToShow(list, seenV, opts) {
  const seen = parseInt(seenV) || 0;
  const conCoach = !opts || opts.coach !== false;
  const conPremium = !opts || opts.premium !== false;
  return (list || [])
    .filter(n => n && parseInt(n.v) > seen)
    .filter(n => conCoach || !n.coach)
    .filter(n => conPremium || !n.premium)
    .sort((a, b) => b.v - a.v)
    .slice(0, 3);
}

// ── Evidencia de consentimiento (Habeas Data, Ley 1581/2012) — pura, testeable ──
// Las 3 casillas del registro se marcan POR SEPARADO y ninguna viene pre-marcada
// (legal/autorizacion-consentimiento.md §E). Si falta alguna devuelve null (el registro
// no procede); si están todas, arma la "prueba de autorización" que exige la ley:
// qué se aceptó, cuándo y con qué versión de los textos. Va en la fila del usuario.
// ── LA APP YA NO OBLIGA A UN MENOR A MENTIR (v565) ──────────────────────────────────────
// Hasta v564 la casilla «Declaro que soy mayor de 18 anios» era OBLIGATORIA, no habia
// alternativa de acudiente, y **nadie la cruzaba contra la edad que el propio formulario
// acababa de pedir** dos pasos antes. Medido en produccion el 2-sep: Valery (15) y Sonia
// Sofia (16) tienen `consent:{adulto:true}` guardado — o sea que la unica forma de entrar
// era declarar algo falso, y encima esa mentira quedaba archivada como PRUEBA de que se
// autorizo siendo adulta, que es exactamente lo contrario de lo que la evidencia sirve.
// Decision del PO (2-sep): **si declara menos de 18, se le pide el permiso de su acudiente**
// y la evidencia dice la verdad. Regimen reforzado de la Ley 1581/2012 para menores.
// 🔒 EL CANDADO ES QUE `adulto:true` NO SE PUEDE EMITIR CON UNA EDAD DE MENOR, pase lo que
//    pase con las casillas: si el formulario se equivoca, la funcion pura NO firma la mentira.
// 🔒 La edad DECLARADA viaja dentro de la evidencia (`edad`), porque el perfil se puede
//    editar despues y entonces nadie sabria con que edad se autorizo.
// Reglas del `age`: null/vacio/ilegible = no se sabe -> se pide la de adulto (es el camino
// conservador: quien no dice su edad no habilita el camino del menor).
function consentNeedsGuardian(age) {
  const n = (age === '' || age === null || age === undefined) ? NaN : Number(age);
  if (!isFinite(n) || n <= 0) return false;
  return n < 18;
}

// checks: {general, salud, adulto, acudiente}. opts: {age, acudienteNombre, acudienteTel}.
// Devuelve null si falta algo (el registro no procede) o la evidencia si esta completa.
function consentEvidence(checks, version, nowIso, opts) {
  checks = checks || {};
  opts = opts || {};
  if (!checks.general || !checks.salud) return null;
  const at = nowIso || new Date().toISOString();
  const v = String(version || '');
  const age = (opts.age === '' || opts.age === null || opts.age === undefined) ? null : Number(opts.age);
  const edad = (age != null && isFinite(age) && age > 0) ? age : null;

  if (consentNeedsGuardian(edad)) {
    // Menor: la casilla que vale es la del ACUDIENTE, y su nombre es obligatorio — una
    // autorizacion de representante sin representante identificable no es una autorizacion.
    const nombre = String(opts.acudienteNombre || '').trim();
    if (!checks.acudiente || nombre.length < 2) return null;
    const tel = String(opts.acudienteTel || '').trim();
    return {
      general: true, salud: true,
      adulto: false, menor: true, edad,
      acudiente: tel ? { nombre, tel } : { nombre },
      v, at,
    };
  }
  if (!checks.adulto) return null;
  return { general: true, salud: true, adulto: true, edad, v, at };
}

// ── UNA AUTORIZACIÓN NO SE RE-FECHA CADA VEZ QUE SE GUARDA LA FICHA (v565) ────────
// `at` y `v` SON el propósito de la evidencia: cuándo autorizó esa persona y qué versión
// del texto aceptó. La primera versión de v565 los recalculaba en cada `saveClient`, así
// que editarle el peso a alguien le movía la fecha de su autorización al día de hoy y le
// cambiaba la versión legal aceptada por la vigente — la prueba pasaba a decir «la última
// vez que el coach tocó la ficha», que no prueba nada. Lo cazó Julián QA antes de desplegar.
// 🔒 Se conserva la evidencia ANTERIOR mientras lo declarado sea LO MISMO. Si cambia el
//    fondo —de adulto a menor, o el acudiente— es una autorización NUEVA y se re-fecha,
//    porque lo que se autorizó ya no es lo mismo.
function consentSame(a, b) {
  if (!a || !b) return false;
  if (!!a.menor !== !!b.menor) return false;
  if (!!a.adulto !== !!b.adulto) return false;
  if ((a.edad == null ? null : a.edad) !== (b.edad == null ? null : b.edad)) return false;
  const aa = a.acudiente || {}, ba = b.acudiente || {};
  return String(aa.nombre || '') === String(ba.nombre || '')
      && String(aa.tel || '') === String(ba.tel || '');
}
// prev = la que ya estaba guardada; next = la que arma el formulario ahora.
// Devuelve la que hay que ESCRIBIR (o null si no hay ninguna).
function consentKeep(prev, next) {
  if (!next) return prev || null;
  return consentSame(prev, next) ? prev : next;
}

// ═════════ MEDIDAS CORPORALES — el motor (v566) ════════════════════════════
// MEDIDO contra producción el 2026-09-02: 8 de 24 personas se han medido alguna vez y
// **las 8 tienen exactamente UNA toma — cero segundas tomas en toda la base**. De
// contraste, 18 se pesan y 6 suben fotos. Así que esta superficie no es que se use poco:
// es que **no retiene a nadie**, y eso enmarca todo lo de abajo.
//
// Decisión del PO (2026-09-02), tomada viendo tres pantallas dibujadas lado a lado:
// **dirección A — el mapa completo**, 12 perímetros con los miembros medidos POR LADO.
// La tomó contra mi recomendación medida (yo propuse 9, quitando pecho y antebrazo).
// Por eso nace con criterio de corte medido, igual que el registro de alimentos: si
// dentro de unas semanas los campos nuevos no se llenan, el dato lo dirá.
//
// 🔴 EL UMBRAL DE ASIMETRÍA NO VIVE AQUÍ TODAVÍA. `medAsimetria` devuelve la
//    diferencia en cm y en %, y **no dictamina nada**: cuánta diferencia es normal y
//    cuánta es señal lo tienen que decidir Andrés (hipertrofia) y Laura (fisio). Un
//    umbral inventado es la misma clase de error que la descarga de v433: un detector
//    que alarma a todo el mundo, o uno mudo que no alarma nunca.

// Los 12 perímetros. `par` agrupa izquierda/derecha; sin `par` es una medida única.
// ═════ BORRAR DE VERDAD EN UNA COLECCIÓN QUE SE FUSIONA POR UNIÓN ═════════════════
// 🔴 LA FILA DEL USUARIO SE FUSIONA CON LA NUBE POR UNIÓN (`mergeClientArrays`), Y UNA
//    UNIÓN NO SABE DE BORRADOS: lo que se quita de la lista local **vuelve** en la siguiente
//    fusión — basta con que otro teléfono traiga una copia vieja, o con haber borrado sin
//    conexión. Por eso borrar deja una **lápida** (`del:true`) que gana por `mAt`.
//
// 🔒 ESTO VIVE UNA SOLA VEZ. Nació para las medidas (v566) y las fotos tenían el MISMO
//    defecto (v568). Copiarlo habría sido una segunda definición de «borrado», que es
//    exactamente cómo volvió el bug del peso en v448 y en v511. Las funciones de cada
//    colección delegan aquí y solo aportan su IDENTIDAD y su cupo.

// Normaliza: pone `id` (con la identidad que decida el llamador) y `mAt` a lo que venga sin ellos.
function tombNormalize(items, idFn) {
  if (!Array.isArray(items)) return [];
  return items.filter(e => e && typeof e === 'object').map(e => {
    const out = Object.assign({}, e);
    out.id = idFn(e);
    if (!out.mAt) out.mAt = String(e.date || '');
    return out;
  });
}

// Las VIVAS, nueva → vieja. Las lápidas nunca salen de aquí.
function tombLive(items, idFn) {
  return tombNormalize(items, idFn)
    .filter(e => !e.del)
    .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
}

// Recorta. Las VIVAS se topan en `cap`; las lápidas NO consumen ese cupo (una lápida no es un
// registro) y solo se sueltan cuando son tan viejas que ninguna copia rezagada puede resucitar
// lo que tapan.
function tombPrune(items, idFn, cap, tumbaDias, nowIso) {
  const lista = tombNormalize(items, idFn).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  const ahora = new Date(nowIso || Date.now()).getTime();
  const vivas = [], tumbas = [];
  lista.forEach(e => {
    if (e.del) {
      const t = new Date(e.mAt || e.date || 0).getTime();
      const dias = isFinite(t) ? (ahora - t) / 86400000 : 0;
      if (dias <= tumbaDias) tumbas.push(e);
    } else vivas.push(e);
  });
  return vivas.slice(0, cap).concat(tumbas);
}

// Borra dejando lápida. `null` si no existía: el llamador no debe fingir que borró.
function tombDelete(items, id, idFn, cap, tumbaDias, nowIso) {
  const lista = tombNormalize(items, idFn);
  const at = nowIso || new Date().toISOString();
  const i = lista.findIndex(e => e.id === String(id));
  if (i < 0) return null;
  if (lista[i].del) return lista;                 // ya estaba borrada
  lista[i] = { id: lista[i].id, date: lista[i].date, del: true, mAt: at };
  return tombPrune(lista, idFn, cap, tumbaDias, at);
}

// Fusión por `id` donde **gana la más reciente por `mAt`**. La común (`mergeClientArrays`) es
// una unión por fecha: con ella una lápida local perdía contra la copia viva de la nube en el
// empate de fechas (`a.concat(b)` pone la nube de segunda y el `>=` la deja ganar).
function mergeTombstoned(local, cloud, idFn, cap, tumbaDias) {
  local = local && typeof local === 'object' ? local : {};
  cloud = cloud && typeof cloud === 'object' ? cloud : {};
  const out = {};
  const ids = new Set([...Object.keys(local), ...Object.keys(cloud)]);
  ids.forEach(cid => {
    const a = tombNormalize(Array.isArray(local[cid]) ? local[cid] : [], idFn);
    const b = tombNormalize(Array.isArray(cloud[cid]) ? cloud[cid] : [], idFn);
    const porId = new Map();
    a.concat(b).forEach(it => {
      const prev = porId.get(it.id);
      if (!prev) { porId.set(it.id, it); return; }
      const t = new Date(it.mAt || it.date || 0).getTime();
      const tp = new Date(prev.mAt || prev.date || 0).getTime();
      if (t > tp) porId.set(it.id, it);
    });
    out[cid] = tombPrune([...porId.values()], idFn, cap, tumbaDias);
  });
  return out;
}

// ── FOTOS DE PROGRESO (v568) ───────────────────────────────────────────
// 🔴 `deletePhoto` borraba con un `filter` — la misma clase que las medidas de v566, y aquí
//    PEOR: `deletePhotoFromStorage` sí borra el archivo, así que lo que resucitaba de la nube era
//    una entrada apuntando a una imagen que ya no existe. Un recuadro roto donde estaba tu
//    «antes» es más cruel que no haber borrado nada.
const PHOTO_CAP = 12;            // el mismo tope que ya aplicaba `savePhoto`
const PHOTO_TUMBA_DIAS = 400;
function photoEntryId(p) {
  if (!p) return '';
  if (p.id) return String(p.id);
  return 'd:' + String(p.date || '');   // las de antes de que existiera `uid()` se anclan a su fecha
}
function photoLive(list) { return tombLive(list, photoEntryId); }
function photoDelete(list, id, nowIso) {
  return tombDelete(list, id, photoEntryId, PHOTO_CAP, PHOTO_TUMBA_DIAS, nowIso);
}
function photoPrune(list, nowIso) {
  return tombPrune(list, photoEntryId, PHOTO_CAP, PHOTO_TUMBA_DIAS, nowIso);
}
function mergePhotos(local, cloud) {
  return mergeTombstoned(local, cloud, photoEntryId, PHOTO_CAP, PHOTO_TUMBA_DIAS);
}

// ── PESO CORPORAL (v614) ───────────────────────────────────────────────
// 🔴 TERCERA VÍCTIMA DE LA MISMA CLASE. `deleteBodyWeight` quitaba la toma con un `filter` y
//    `mergeAuthRow` fusionaba el peso por UNIÓN por fecha: el peso borrado volvía en la
//    siguiente fusión tras un entreno sin conexión. Medido sobre 45 respaldos (10-jul→15-sep):
//    1 borrado de peso real y 0 resurrecciones observadas — porque la fusión solo corre cuando
//    el arranque anterior quedó `dirty`. El defecto es estructural, no histórico: se cierra
//    delegando en la misma capa de lápidas, no copiándola (lección v568).
const BW_CAP = 52;              // el tope que YA aplicaba `logBodyWeight`: una toma semanal por año
const BW_TUMBA_DIAS = 400;
// El peso no tiene id propio: su identidad ES su día (un día, un peso — por eso registrar
// dos veces el mismo día reemplaza en vez de añadir). Mismo convenio que las fotos viejas.
function bwEntryId(e) {
  if (!e) return '';
  if (e.id) return String(e.id);
  return 'd:' + String(e.date || '');
}
function bwLive(list) { return tombLive(list, bwEntryId); }
function bwDelete(list, id, nowIso) {
  return tombDelete(list, id, bwEntryId, BW_CAP, BW_TUMBA_DIAS, nowIso);
}
function bwPrune(list, nowIso) { return tombPrune(list, bwEntryId, BW_CAP, BW_TUMBA_DIAS, nowIso); }
function mergeBodyweight(local, cloud) {
  return mergeTombstoned(local, cloud, bwEntryId, BW_CAP, BW_TUMBA_DIAS);
}

// 🔴 UN SOLO MOTOR PARA LOS DOS FORMULARIOS. «Mi peso» (`logBodyWeight`) y el asistente del
//    Día 1 (`_dobSaveBW`) tenían cada uno su copia de esta lógica, y ya habían divergido: el
//    del asistente NO aplicaba el tope de 52. Dos copias de una regla es como se separan dos
//    verdades (clase v566/v448).
// 🔒 Y aquí está el detalle que hace falta con lápidas: si el día que se registra tiene una,
//    el registro nuevo la REEMPLAZA y estrena `mAt`. Escribirle el `kg` encima a la lápida
//    (que es lo que hacía el `findIndex` viejo) dejaría `del:true` intacto y el peso recién
//    tecleado quedaría invisible para siempre.
function bwUpsert(list, date, kg, nowIso) {
  const at = nowIso || new Date().toISOString();
  const lista = tombNormalize(Array.isArray(list) ? list : [], bwEntryId);
  const id = bwEntryId({ date: date });
  const i = lista.findIndex(e => e.id === id);
  const entrada = { id: id, date: date, kg: kg, mAt: at };
  if (i > -1) lista[i] = entrada; else lista.unshift(entrada);
  return bwPrune(lista, at);
}

const MED_FIELDS = [
  { key: 'cuello',          label: 'Cuello',           grupo: 'Tronco' },
  // 13º campo, pedido por el PO el 10-sep-2026: fue a registrar sus hombros y no encontró dónde.
  // 🔴 Y el hueco era mío: se le pidió el dato sin comprobar que la app tuviera dónde guardarlo.
  // Va en el orden anatómico del grupo (de arriba hacia abajo), NO al final, o «Tronco» quedaría
  // con la lista desordenada respecto al cuerpo. SIN lado a propósito: el perímetro de hombros es
  // UNA circunferencia que rodea los dos deltoides — partirlo en izq/der no es medible con cinta,
  // y ofrecer los dos campos invitaría a una comparación que el dato no puede sostener.
  { key: 'hombros',         label: 'Hombros',          grupo: 'Tronco' },
  { key: 'pecho',           label: 'Pecho',            grupo: 'Tronco' },
  { key: 'cintura',         label: 'Cintura',          grupo: 'Tronco' },
  { key: 'cadera',          label: 'Cadera',           grupo: 'Tronco' },
  { key: 'brazo_izq',       label: 'Brazo izq.',       grupo: 'Brazos',  par: 'brazo',       lado: 'izq' },
  { key: 'brazo_der',       label: 'Brazo der.',       grupo: 'Brazos',  par: 'brazo',       lado: 'der' },
  { key: 'antebrazo_izq',   label: 'Antebrazo izq.',   grupo: 'Brazos',  par: 'antebrazo',   lado: 'izq' },
  { key: 'antebrazo_der',   label: 'Antebrazo der.',   grupo: 'Brazos',  par: 'antebrazo',   lado: 'der' },
  { key: 'muslo_izq',       label: 'Muslo izq.',       grupo: 'Piernas', par: 'muslo',       lado: 'izq' },
  { key: 'muslo_der',       label: 'Muslo der.',       grupo: 'Piernas', par: 'muslo',       lado: 'der' },
  { key: 'pantorrilla_izq', label: 'Pantorrilla izq.', grupo: 'Piernas', par: 'pantorrilla', lado: 'izq' },
  { key: 'pantorrilla_der', label: 'Pantorrilla der.', grupo: 'Piernas', par: 'pantorrilla', lado: 'der' },
];

// 🔒 LAS MEDIDAS VIEJAS NO SE LES ASIGNA UN LADO. Hasta v565 el campo decía «Brazo»
//    y nadie preguntaba cuál: 8 personas tienen guardado un número cuyo lado NO SE SABE.
//    Adivinarlo (meterlo en «derecho» porque la mayoría es diestra) fabricaría un dato que
//    nadie dio, y encima envenenaría justo la comparación izquierda/derecha que esta
//    versión existe para hacer. Se muestran tal cual, rotulados «sin lado», y ahí mueren.
const MED_LEGACY = [
  { key: 'brazo',       label: 'Brazo (sin lado)',       par: 'brazo' },
  { key: 'muslo',       label: 'Muslo (sin lado)',       par: 'muslo' },
  { key: 'pantorrilla', label: 'Pantorrilla (sin lado)', par: 'pantorrilla' },
];

const MED_PARES = ['brazo', 'antebrazo', 'muslo', 'pantorrilla'];
const MED_CAP = 60;          // tomas vivas que se conservan por persona
const MED_TUMBA_DIAS = 400;  // cuánto vive una lápida antes de poder soltarla (ver abajo)

// Identidad estable de una toma. Las viejas no tienen `id` y su identidad ERA la fecha
// (así las fusiona la nube desde siempre), de modo que el id derivado la conserva: una
// toma que ya existía no se duplica al actualizar la app.
function medEntryId(entry) {
  if (!entry) return '';
  if (entry.id) return String(entry.id);
  return 'd:' + String(entry.date || '');
}

// Normaliza una lista: pone `id` y `mAt` a lo que venga sin ellos. `mAt` (modificado-en)
// es lo que decide quién gana al fusionar; sin él, la fecha de la toma.
function medNormalize(entries) { return tombNormalize(entries, medEntryId); }

// Las tomas VIVAS, nueva → vieja. Las lápidas nunca salen de aquí.
function medLive(entries) { return tombLive(entries, medEntryId); }

// ¿Qué campos trae realmente esta toma? (los 12 nuevos + los 3 viejos sin lado)
function medFilled(entry) {
  if (!entry) return [];
  const todos = MED_FIELDS.concat(MED_LEGACY);
  return todos.filter(f => {
    const v = Number(entry[f.key]);
    return isFinite(v) && v > 0;
  });
}

// Crea o EDITA una toma. Devuelve la lista nueva (no muta la que recibe).
//   id === null  → alta; si ya hay una toma de ESE MISMO DÍA, se actualiza esa
//                  (misma regla de siempre: dos tomas del mismo día no son dos puntos)
//   id !== null  → edición de esa toma, conservando su fecha original
// 🔒 Editar NO mueve la fecha de la toma: si corriges un 65 que era 56, sigue siendo
//    la medida de aquel día. Mover la fecha reescribiría tu historia para tapar un dedazo.
function medUpsert(entries, valores, nowIso, id) {
  const lista = medNormalize(entries);
  const at = nowIso || new Date().toISOString();
  const limpio = {};
  let algo = false;
  MED_FIELDS.forEach(f => {
    const v = Number(valores && valores[f.key]);
    if (isFinite(v) && v > 0) { limpio[f.key] = Math.round(v * 10) / 10; algo = true; }
  });
  if (!algo) return null;   // el llamador avisa; jamás se guarda una toma vacía

  let i = -1;
  if (id) i = lista.findIndex(e => e.id === String(id) && !e.del);
  else {
    const hoy = new Date(at).toDateString();
    i = lista.findIndex(e => !e.del && new Date(e.date || 0).toDateString() === hoy);
  }

  if (i >= 0) {
    const prev = lista[i];
    // Al editar se REEMPLAZAN los campos, no se mezclan: si borraste un valor de la
    // pantalla es porque ese número no debe quedar. Mezclar dejaría vivo lo que
    // acabas de quitar, que es la forma más silenciosa de que un dedazo sobreviva.
    const base = { id: prev.id, date: prev.date, mAt: at };
    if (prev.por) base.por = prev.por;
    // Los campos viejos sin lado se CONSERVAN: no se pueden re-teclear desde la
    // pantalla nueva (no tienen dónde) y borrarlos aquí sería perder el único dato
    // que esa persona llegó a dar.
    MED_LEGACY.forEach(f => { if (prev[f.key] != null) base[f.key] = prev[f.key]; });
    lista[i] = Object.assign(base, limpio);
  } else {
    lista.unshift(Object.assign({ id: 'm' + at + '-' + Math.random().toString(36).slice(2, 7), date: at, mAt: at }, limpio));
  }
  return medPrune(lista, at);
}

// 🔴 BORRAR DE VERDAD EXIGE UNA LÁPIDA, NO UN `filter`. La fila del usuario se
//    fusiona con la nube por UNIÓN (`mergeClientArrays`): lo que se quita de la lista
//    local sigue estando en la nube y **vuelve** en la siguiente fusión — basta con que
//    otro teléfono traiga una copia vieja. Por eso el borrado deja la toma en la lista
//    marcada `del:true`, y la fusión de abajo hace que la lápida gane por `mAt`.
function medDelete(entries, id, nowIso) {
  return tombDelete(entries, id, medEntryId, MED_CAP, MED_TUMBA_DIAS, nowIso);
}

// Recorta la lista. Las VIVAS se topan en MED_CAP; las lápidas no cuentan para ese tope
// (una lápida no es una toma) y solo se sueltan cuando son tan viejas que ninguna copia
// rezagada puede resucitar lo que tapan.
function medPrune(entries, nowIso) {
  return tombPrune(entries, medEntryId, MED_CAP, MED_TUMBA_DIAS, nowIso);
}

// Fusión propia de las medidas: por `id`, y **gana la más reciente por `mAt`**.
// La común (`mergeClientArrays`) es una UNIÓN por fecha y no sabe de borrados: con ella
// una lápida local perdía contra la copia viva de la nube en el empate de fechas
// (`a.concat(b)` pone la nube de segunda y el `>=` la deja ganar) y lo borrado volvía.
function mergeMedidas(local, cloud) {
  return mergeTombstoned(local, cloud, medEntryId, MED_CAP, MED_TUMBA_DIAS);
}

// ── CADA CUÁNTO VOLVER A MEDIRSE ───────────────────────────────────────────
// 🔴 EL DIAGNÓSTICO QUE ORIGINÓ ESTO (Coach Pro, 2026-09-02): **8 de 24 personas se
//    midieron, las 8 EXACTAMENTE UNA VEZ**. No es que la pantalla estuviera mal — es que a
//    nadie se le dijo cuándo volver. Una medición sin fecha de regreso es una foto suelta.
//
// ⚖️ LOS DOS ESPECIALISTAS NO COINCIDIERON y decidió el PO (2026-09-03):
//    · Andrés pedía **8 semanas**: por debajo de eso el cambio real no supera el error de la
//      propia cinta (0,5-1,5 cm en manos de una persona común), así que la persona ve RUIDO
//      y aprende que medirse no dice nada.
//    · Coach Pro pedía **3 semanas**, por adherencia: a las 8 ya nadie vuelve.
//    El PO eligió las **8 semanas de Andrés** — la exactitud manda sobre la frecuencia —
//    **y compró la objeción de Coach Pro avisando UNA SEMANA ANTES**, que es lo que convierte
//    una fecha en algo que se puede planear. Las dos constantes son suyas, no del código.
const MED_CADENCIA_DIAS = 56;   // 8 semanas (Andrés)
const MED_AVISO_DIAS = 7;       // el aviso arranca una semana antes (decisión del PO)

// Cuándo toca la próxima. `null` si nunca se ha medido: sin toma no hay ancla, y empujar a
// medirse a quien jamás lo hizo es OTRA cosa (adopción), no un recordatorio.
function medNextDue(entries) {
  const vivas = medLive(entries);
  if (!vivas.length) return null;
  const t = new Date(vivas[0].date || 0).getTime();
  if (!isFinite(t) || !t) return null;   // `new Date(null)` es la ÉPOCA, no Invalid Date (v517)
  return new Date(t + MED_CADENCIA_DIAS * 86400000).toISOString();
}

// El estado del recordatorio. PURA y determinista (recibe `now`).
//   'pronto'    → faltan de 1 a MED_AVISO_DIAS días
//   'toca'      → hoy o pasado
//   null        → sin tomas, todavía lejos, o pospuesto
// 🔒 `snoozeUntilIso` lo decide el llamador y vive LOCAL (no en SB_KEYS): posponer un aviso
//    es una preferencia del aparato, no un dato de la persona.
function medReminder(entries, nowIso, snoozeUntilIso) {
  const due = medNextDue(entries);
  if (!due) return null;
  const now = new Date(nowIso || Date.now()).getTime();
  if (!isFinite(now)) return null;
  if (snoozeUntilIso) {
    const sn = new Date(snoozeUntilIso).getTime();
    if (isFinite(sn) && sn > now) return null;
  }
  const dueT = new Date(due).getTime();
  const dias = Math.ceil((dueT - now) / 86400000);
  if (dias > MED_AVISO_DIAS) return null;
  const vivas = medLive(entries);
  return {
    estado: dias > 0 ? 'pronto' : 'toca',
    dias: dias > 0 ? dias : 0,
    // Cuántos días lleva esperando cuando ya se pasó (0 si todavía no toca).
    atraso: dias < 0 ? -dias : 0,
    due,
    ultima: vivas[0].date,
  };
}

// La diferencia izquierda/derecha de una toma, en cm y en % del lado mayor.
// 🔴 NO DICTAMINA. Devuelve la medición cruda a propósito: qué diferencia es normal
//    y cuál merece decir algo lo deciden Andrés y Laura, y hasta que lo digan la pantalla
//    enseña el número sin adjetivo. Un umbral inventado alarma a todo el mundo o a nadie.
function medAsimetria(entry) {
  if (!entry) return [];
  const out = [];
  MED_PARES.forEach(par => {
    const i = Number(entry[par + '_izq']), d = Number(entry[par + '_der']);
    if (!isFinite(i) || !isFinite(d) || i <= 0 || d <= 0) return;
    const dif = Math.round(Math.abs(d - i) * 10) / 10;
    const mayor = Math.max(i, d);
    out.push({
      par, izq: i, der: d, dif,
      mayorLado: d > i ? 'der' : (i > d ? 'izq' : null),
      pct: mayor > 0 ? Math.round((dif / mayor) * 1000) / 10 : 0,
    });
  });
  return out;
}

// ¿Esta persona tiene con qué comparar? Con UNA sola toma no hay evolución que mostrar,
// y hasta v565 la tabla lo tapaba enseñando «0.0 cm» en todas las filas — mides el cuerpo
// entero y la app te devuelve una columna de ceros. Las 8 personas que se midieron vieron
// exactamente eso. Con una toma, la pantalla dice que es tu PUNTO DE PARTIDA.
function medComparable(entries) {
  return medLive(entries).length >= 2;
}

// ══════════════════════════════════════════════════════════════════════════════
// GRASA CORPORAL ESTIMADA (perímetros — Navy / Hodgdon-Beckett)
//
// Nace de una pregunta del PO el 11-sep-2026: leyó un «IMC 31,3» y entendió que era su grasa
// corporal. **No lo es, y él es el que sabe de esto** — el IMC es peso ÷ talla² y no distingue
// músculo de grasa, así que en alguien que entrena sale inflado (con sus medidas reales: IMC 31,3
// contra ~24% de grasa). Y la app YA TENÍA todo lo necesario para decirlo bien: los perímetros de
// v566 incluyen cuello, cintura y cadera, que son exactamente las entradas de este método. No se
// le pide un dato nuevo a nadie.
//
// 🔴 NO ES UNA MEDICIÓN, ES UNA ESTIMACIÓN, Y SE DICE. El error típico del método contra DEXA
// ronda los ±3-4 puntos, así que se devuelve una FRANJA además del número: un «24,4%» a secas
// finge una precisión que una cinta métrica no tiene (misma regla que la promesa de duración de
// v533 y que la franja del registro de comida).
//
// 🔒 LAS FÓRMULAS SON DISTINTAS POR SEXO Y NO SE ADIVINA EL SEXO. En el hombre entran cuello y
//    cintura; en la mujer, cuello, cintura Y CADERA (por eso `cadera` es obligatoria para ella y
//    no para él: no es un descuido). Sin `sex` NO se calcula — usar la de hombre «por defecto»
//    es exactamente el defecto de v604, donde una constante con una persona dentro decidía por
//    las 12 mujeres de la base.
//
// 🔒 LOS TRES PERÍMETROS SALEN DE LA MISMA TOMA. Mezclar la cintura de hoy con el cuello de junio
//    fabrica una medición que nadie hizo — y es justo lo que pasa en los datos reales: la toma del
//    17-jun del PO no tiene cuello. Se usa la toma más reciente que traiga TODO junto, y la
//    pantalla dice de qué día es (regla de v511: un número sin su procedencia no se reconoce).
//
// 🔒 A UN MENOR NO SE LE ESTIMA. Es lenguaje de composición corporal, que el dictamen de Andrés
//    (v448/v449) prohíbe para menores de 18, y además la referencia de grasa en 5-19 años no es
//    la del adulto. Devuelve `{ok:false, razon:'menor'}`, como `clientProgressStory`.
//
// ✅ VEREDICTOS CERRADOS (13-sep-2026, las dos decisiones las tomó el PO con el desacuerdo del
//    equipo delante): **(1) CATEGORÍA sí, pero solo cuando la franja ENTERA cae en una banda**
//    (síntesis entre Andrés, que la quería siempre, y Valery, que no la quería nunca), con la
//    fuente que pidió Valery — Gallagher 2000, ajustada por edad, no la tabla plana del ACE.
//    **(2) La grasa REEMPLAZA al IMC en `bodyLoadProfile` cuando existe** (Andrés y Coach Pro a
//    favor, **Laura en contra**: su objeción está escrita entera al lado de esa función, que es
//    donde hay que releerla si algún día alguien se lesiona aterrizando).
// ══════════════════════════════════════════════════════════════════════════════
// 🔴 LA FRANJA VA POR SEXO, y la primera versión no: era UNA constante tomada del error
// MASCULINO, o sea una constante «por defecto» con una persona dentro decidiendo por las 12
// mujeres de la base — la clase exacta de v604. Lo cazó Valery: la fórmula femenina compone TRES
// perímetros (cuello, cintura, cadera) contra dos en la masculina, así que arrastra tres errores
// de cinta, y la cadera es la más sensible a la postura y a la estructura ósea.
// Fuente de los dos números (la que citó Andrés Hyp): Hodgdon & Beckett, Naval Health Research
// Center, **Report 84-11 (1984)**, validado contra pesaje hidrostático — error estándar de
// estimación ~3,5 puntos en hombres y ~3,9 en mujeres.
// ⚠️ El TEXTO que la pantalla muestra LEE esta constante: llevaba el «3» escrito a mano y con eso
//    le mentía a las mujeres en cuanto los dos números dejaran de ser iguales.
const BF_BAND_PTS_M = 3.5;
const BF_BAND_PTS_F = 3.9;
const BF_BAND_PTS = BF_BAND_PTS_M;   // compatibilidad: el default sigue siendo el masculino
function bfBandFor(sexo) { return sexo === 'F' ? BF_BAND_PTS_F : BF_BAND_PTS_M; }
const BF_MIN_PCT = 3;      // por debajo: el dato de entrada está mal, no la persona
const BF_MAX_PCT = 60;

// ── LA CATEGORÍA (decisión del PO, 13-sep-2026) ──────────────────────────────────────────────
// Andrés Hyp la pedía siempre; Valery NO, porque el error del método (±3,5/±3,9) es del MISMO
// ancho que una categoría, así que alguien en el borde cae de un lado o del otro según cómo quedó
// la cinta ese día — *«eso no es información, es ruido con etiqueta»*. El PO eligió la síntesis:
// 🔒 **la etiqueta se muestra SOLO si la franja ENTERA cae dentro de una sola banda.** Si la franja
//    pisa dos, sale el número sin etiqueta — nadie recibe una categoría que dependa de la cinta.
// 🔒 Y la FUENTE es la que pidió Valery, no la tabla plana del ACE: **Gallagher et al. 2000,
//    Am J Clin Nutr 72(3):694-701** (NHANES), que **ajusta por EDAD y sexo**. Una tabla plana le
//    dice a una mujer de 48 que «pasó a estar mal» por un cambio fisiológico normal.
// 🔒 SIN EDAD NO HAY CATEGORÍA: el corte se mueve con ella, así que inventar el tramo es inventar
//    la etiqueta. Se devuelve null y la pantalla enseña el número solo.
// ⚠️ Estos cortes NO son los mismos que `BF_LOAD_HIGH_*` y no deben unificarse: aquí se describe
//    una referencia de SALUD poblacional; allá se decide si el impacto articular conviene.
const BF_GALLAGHER = {
  M: [{ hasta: 39, saludDesde: 8,  altoDesde: 20, muyAltoDesde: 25 },
      { hasta: 59, saludDesde: 11, altoDesde: 22, muyAltoDesde: 28 },
      { hasta: 200, saludDesde: 13, altoDesde: 25, muyAltoDesde: 30 }],
  F: [{ hasta: 39, saludDesde: 21, altoDesde: 33, muyAltoDesde: 39 },
      { hasta: 59, saludDesde: 23, altoDesde: 34, muyAltoDesde: 40 },
      { hasta: 200, saludDesde: 24, altoDesde: 36, muyAltoDesde: 42 }],
};
// bfCategoryKey(sexo, edad, pct) → 'bajo'|'saludable'|'porEncima'|'alto'|null. PURA.
function bfCategoryKey(sexo, edad, pct) {
  const tramos = BF_GALLAGHER[sexo === 'F' ? 'F' : 'M'];
  const a = parseInt(edad), p = parseFloat(pct);
  if (!isFinite(a) || a < 18 || !isFinite(p)) return null;   // sin edad no hay tramo, y un menor no llega aquí
  const t = tramos.filter(x => a <= x.hasta)[0] || tramos[tramos.length - 1];
  if (p < t.saludDesde) return 'bajo';
  if (p < t.altoDesde) return 'saludable';
  if (p < t.muyAltoDesde) return 'porEncima';
  return 'alto';
}
// Lo que necesita CADA sexo. La cadera solo entra en la fórmula femenina.
const BF_NEEDS = { M: ['cuello', 'cintura'], F: ['cuello', 'cintura', 'cadera'] };

// Navy / Hodgdon-Beckett, versión métrica (cm). Devuelve null si la combinación es imposible
// (un logaritmo de cero o negativo: cintura ≤ cuello en el hombre).
function _bfNavyPct(sexo, tallaCm, m) {
  const log10 = x => (x > 0 ? Math.log10(x) : NaN);
  let pct;
  if (sexo === 'F') {
    pct = 495 / (1.29579 - 0.35004 * log10(m.cintura + m.cadera - m.cuello) + 0.22100 * log10(tallaCm)) - 450;
  } else {
    pct = 495 / (1.0324 - 0.19077 * log10(m.cintura - m.cuello) + 0.15456 * log10(tallaCm)) - 450;
  }
  return isFinite(pct) ? pct : null;
}

// La toma más reciente que traiga los tres perímetros a la vez, con su índice.
// 🔴 RECIBE LA LISTA YA VIVA Y ORDENADA, no la cruda: antes llamaba a `medLive` por su cuenta y
//    quedaban DOS llamadas haciendo lo mismo — con eso, romper una de las dos no cambiaba el
//    resultado y su sabotaje salía VERDE (la lección de v505: dos capas solapadas se tapan entre
//    sí). Ahora el filtro y el orden por fecha entran UNA vez, y quien los rompa lo rompe todo.
function _bfPickEntry(vivas, sexo, desde) {
  const need = BF_NEEDS[sexo] || BF_NEEDS.M;
  for (let i = (desde || 0); i < vivas.length; i++) {
    const e = vivas[i];
    if (need.every(k => { const v = Number(e[k]); return isFinite(v) && v > 0; })) return { entry: e, idx: i };
  }
  return null;
}

// bodyFatEstimate(client, entries) → PURA.
//   { ok:true, pct, lo, hi, metodo:'navy', sexo, fecha, usados, prev?, delta? }
//   { ok:false, razon:'menor'|'sin_sexo'|'sin_talla'|'faltan_medidas'|'sin_tomas'|'implausible', falta? }
// `falta` son las CLAVES que hay que medir, para que la pantalla pueda decir cuál — «faltan datos»
// a secas manda a adivinar (lección del vacío de la búsqueda de alimentos, v599).
function bodyFatEstimate(client, entries) {
  client = client || {};
  const edad = parseInt(client.age);
  // v671 · Sin edad NO se estima: podría ser un menor, y a un menor esto no se le muestra (v607). Antes
  // `isFinite(edad) && edad < 18` dejaba pasar la ficha sin edad (misma clase que F2-1, auditoría 25-sep).
  if (!(edad > 0)) return { ok: false, razon: 'sin_edad' };
  if (edad < 18) return { ok: false, razon: 'menor' };
  const sexo = client.sex === 'F' ? 'F' : (client.sex === 'M' ? 'M' : null);
  if (!sexo) return { ok: false, razon: 'sin_sexo' };
  const talla = Number(client.height);
  if (!isFinite(talla) || talla < 100 || talla > 250) return { ok: false, razon: 'sin_talla' };

  const need = BF_NEEDS[sexo];
  const vivas = medLive(entries);
  if (!vivas.length) return { ok: false, razon: 'sin_tomas', falta: need.slice() };

  const pick = _bfPickEntry(vivas, sexo, 0);
  if (!pick) {
    // Hay tomas, pero ninguna trae los tres juntos: se dice qué falta en la más reciente.
    const ult = vivas[0];
    const falta = need.filter(k => { const v = Number(ult[k]); return !(isFinite(v) && v > 0); });
    return { ok: false, razon: 'faltan_medidas', falta, ultima: ult.date };
  }

  const usados = {};
  need.forEach(k => { usados[k] = Number(pick.entry[k]); });
  const crudo = _bfNavyPct(sexo, talla, usados);
  if (crudo == null || crudo < BF_MIN_PCT || crudo > BF_MAX_PCT) {
    return { ok: false, razon: 'implausible', usados, fecha: pick.entry.date };
  }
  const r1 = x => Math.round(x * 10) / 10;
  const banda = bfBandFor(sexo);
  const out = {
    ok: true, metodo: 'navy', sexo, fecha: pick.entry.date, banda,
    pct: r1(crudo),
    lo: r1(Math.max(BF_MIN_PCT, crudo - banda)),
    hi: r1(Math.min(BF_MAX_PCT, crudo + banda)),
    usados,
  };
  // 🔒 LA ETIQUETA SOLO SI NO HAY DUDA: se categoriza la franja ENTERA, no el punto central. Si
  //    los dos extremos caen en la misma banda, se muestra; si pisan dos, `categoria` es null y
  //    `categoriaAmbigua` queda en true para que la pantalla pueda DECIR por qué no hay etiqueta
  //    (callar del todo se lee como que la app está rota — lección de v598).
  const kLo = bfCategoryKey(sexo, edad, out.lo);
  const kHi = bfCategoryKey(sexo, edad, out.hi);
  out.categoria = (kLo && kLo === kHi) ? kLo : null;
  out.categoriaAmbigua = !!(kLo && kHi && kLo !== kHi);
  // La toma ANTERIOR que también traiga los tres: la flecha es lo que de verdad se acciona.
  // 🔒 Si la anterior no los trae, NO se rellena con los de otra fecha: se queda sin flecha.
  const antes = _bfPickEntry(vivas, sexo, pick.idx + 1);
  if (antes) {
    const usadosA = {};
    need.forEach(k => { usadosA[k] = Number(antes.entry[k]); });
    const pctA = _bfNavyPct(sexo, talla, usadosA);
    if (pctA != null && pctA >= BF_MIN_PCT && pctA <= BF_MAX_PCT) {
      out.prev = { pct: r1(pctA), fecha: antes.entry.date };
      out.delta = r1(crudo - pctA);
      // 🔴 UN CAMBIO MENOR QUE MEDIA FRANJA NO ES UN CAMBIO (Valery). Enseñarlo con flecha y cifra
      //    es la falsa precisión que esta misma franja existe para evitar: está DENTRO del margen
      //    de la propia cinta.
      out.dentroDelMargen = Math.abs(out.delta) < banda / 2;
      // 🔴 BANDERA ROJA de Laura: un cambio de MÁS DEL DOBLE de la franja no se explica por ruido
      //    del instrumento — o el dato está mal tomado, o el cambio es demasiado rápido para ser
      //    solo grasa. Las dos cosas merecen pausa y la MISMA acción las cubre (hablar con el
      //    coach), así que no hace falta diagnosticar cuál es.
      //    🔒 Y NO hay bandera por valor bajo absoluto: «flaggear a alguien solo por tener poca
      //    grasa castigaría a gente naturalmente delgada sin señal real de riesgo. El riesgo está
      //    en la VELOCIDAD del cambio, no en el punto aislado» (Laura, 11-sep).
      if (Math.abs(out.delta) > banda * 2) out.bandera = 'cambio_grande';
    }
  }
  return out;
}

// El texto de procedencia. La pantalla NUNCA muestra el número solo: dice de qué toma salió y con
// qué perímetros, o el coach no reconoce el dato (el reporte que originó v511).
// ── BANDERA DE CINTURA (dictada por Laura el 11-sep-2026) ───────────────────────────────────
// 🔴 Es INDEPENDIENTE de la grasa estimada: dispara con cintura + sexo, así que alcanza también a
// quien no tiene cuello medido (5 de las 6 personas medibles hoy). La cintura es un marcador de
// riesgo por sí sola.
// Fuente: **OMS, «Waist Circumference and Waist–Hip Ratio», informe de consulta de expertos,
// 2008** — ≥102 cm en hombre y ≥88 cm en mujer es riesgo cardiometabólico sustancialmente
// aumentado. Se usa ESE corte y no el de ≥94/≥80 («aumentado») a propósito: el alto es el que no
// sobre-alarma. ⚠️ El PO cae exactamente en el umbral (102 cm) y subió 7 cm en 3 meses.
// 🔒 NO es un diagnóstico y el texto lo dice: manda a un profesional de la salud, no da un nombre
//    a nada — la misma regla que v424 («la app dice qué quitó, jamás que lo que queda esté bien»).
const WAIST_RISK_CM = { M: 102, F: 88 };
function waistFlag(client, entries) {
  client = client || {};
  const edad = parseInt(client.age);
  if (!(edad >= 18)) return null;     // a un menor no se le habla de esto — y sin edad no se sabe (v671)
  const sexo = client.sex === 'F' ? 'F' : (client.sex === 'M' ? 'M' : null);
  if (!sexo) return null;
  const vivas = medLive(entries);
  const toma = vivas.filter(e => { const v = Number(e.cintura); return isFinite(v) && v > 0; })[0];
  if (!toma) return null;
  const cm = Number(toma.cintura);
  if (cm < WAIST_RISK_CM[sexo]) return null;
  return { cm, corte: WAIST_RISK_CM[sexo], sexo, fecha: toma.date };
}

// La fecha se formatea aquí y no con un helper de UI: `avi-core.js` corre también en Node (la
// suite) y no puede depender de nada del navegador.
function _bfDia(d) {
  try { return new Date(d).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }); }
  catch (e) { return String(d || ''); }
}
function bodyFatSourceText(est) {
  if (!est || !est.ok) return '';
  const partes = Object.keys(est.usados).map(k => {
    const f = MED_FIELDS.filter(x => x.key === k)[0];
    // Coma decimal: en es-CO «44.5» se lee como cuarenta y cuatro punto cinco de otra cosa.
    return (f ? f.label.toLowerCase() : k) + ' ' + String(est.usados[k]).replace('.', ',') + ' cm';
  });
  return 'Estimada con ' + partes.join(', ') + ', de tu toma del ' + _bfDia(est.fecha) + '.';
}

// El texto de la categoría vive AL LADO de la regla que la decide, no en la pantalla: si se
// separan, un día la etiqueta dice una cosa y el corte hace otra (la clase de v437).
// 🔒 Describe DÓNDE cae respecto de la referencia de su edad y no dice nada más: ni un adjetivo
//    sobre la persona, ni una meta de «% objetivo» (regla de Valery), ni un diagnóstico — de
//    mandar a un profesional ya se encarga la bandera de cintura de Laura, con su propio criterio.
const BF_CAT_TEXT = {
  bajo:       'Por debajo del rango de referencia para tu edad.',
  saludable:  'Dentro del rango de referencia para tu edad.',
  porEncima:  'Por encima del rango de referencia para tu edad.',
  alto:       'Bastante por encima del rango de referencia para tu edad.',
};
function bfCategoryText(key) { return BF_CAT_TEXT[key] || ''; }
// Versión corta para la ficha del COACH, que la lee al lado del rango y en una línea de 2 cm.
// Misma clave y mismo sitio que la larga, para que no puedan decir cosas distintas.
const BF_CAT_SHORT = { bajo: 'Por debajo del rango', saludable: 'En el rango', porEncima: 'Por encima del rango', alto: 'Muy por encima' };
function bfCategoryShort(key) { return BF_CAT_SHORT[key] || ''; }


// ── ¿Es usuario en modo libre (gratis, sin coach)? ──
// Gating de funciones Premium. Libre = tier 'libre' (auto-registrados). Los asesorados
// creados por el coach NO tienen tier → no son libres → acceso completo. Convertir a
// Premium = ponerle tier 'premium' (el coach lo activa).
function isFreeClient(client, now) {
  return !!(client && client.tier === 'libre') && !proTrialActive(client, now);
}

// ── v734 · EL MES DE AVI PRO DE BIENVENIDA ──────────────────────────────────────────────────────
// Decisión del PO (8-nov): *«que no sean 7 días, que por ahora sean un mes de AVI PRO»*. Medido ese
// día: de 6 cuentas reales que se registraron solas desde octubre, 4 no habían entrenado ni una vez;
// y los planes de comida que él les arma no los ven (la comida es PRO). Cada cuenta nueva entra con
// `proTrialUntil` = alta + 30 días: mientras dure, la app la trata como AVI PRO (lo PREMIUM de app,
// sin chat), no se le cobra nada y al vencer vuelve SOLA a Libre — sin que nadie escriba nada.
// 🔒 El nivel guardado NO se toca: sigue `tier:'libre'`. Así el fin no depende de una escritura que
//    pueda no llegar (offline-first), y el coach que la sube de plan la saca de la prueba (setClientPlan).
const PRO_TRIAL_DAYS = 30;
function proTrialUntilFrom(desde) {
  const t = desde == null ? NaN : Date.parse(desde);
  return isFinite(t) ? new Date(t + PRO_TRIAL_DAYS * 864e5).toISOString() : null;
}
function proTrialActive(client, now) {
  if (!client || client.tier !== 'libre' || !client.proTrialUntil) return false;
  const fin = Date.parse(client.proTrialUntil);
  if (!isFinite(fin)) return false;
  const t = now != null ? new Date(now).getTime() : Date.now();
  return t < fin;
}
// Días que le quedan, por día de CALENDARIO en Colombia: 0 = termina HOY (la vista dice «hoy», no
// «0 días»). null = no está en prueba.
function proTrialDaysLeft(client, now) {
  if (!proTrialActive(client, now)) return null;
  const t = now != null ? new Date(now).getTime() : Date.now();
  const dia = ms => Math.floor((ms - 5 * 3600e3) / 864e5);
  return Math.max(0, dia(Date.parse(client.proTrialUntil)) - dia(t));
}

// La fecha en que termina, como la lee una persona («8 de diciembre»), en hora de Colombia.
function proTrialEndLabel(client) {
  const t = client && Date.parse(client.proTrialUntil);
  if (!isFinite(t)) return '';
  const d = new Date(t - 5 * 3600e3);
  return d.getUTCDate() + ' de ' + SHARE_MESES[d.getUTCMonth()];
}

// ── Niveles de acceso (3): 'libre' | 'app' (Premium app, sin coach) | 'coach'
// (Premium + Coach). `isFreeClient` gatea lo PREMIUM DE APP (libre NO entra; app y
// coach SÍ). `clientHasCoach` gatea lo SOLO-COACH (hoy: el chat). Compatibilidad
// crítica: tiene coach TODO el que NO es libre y NO es el nuevo tier 'app' —
// incluido el cliente creado por coach SIN tier (isFreeClient=false, tier
// indefinido) que YA tenía chat. Así, al introducir el split, NADIE pierde el
// chat (regla: activar/cambiar un nivel nunca debe quitar capacidades).
function clientHasCoach(client) {
  // v734 · `tier:'libre'` en su mes de AVI PRO ya no es «libre» para `isFreeClient`, pero NO tiene coach:
  // sin esta condición le abría el chat (el PRO no lo trae).
  return !!client && !isFreeClient(client) && client.tier !== 'app' && client.tier !== 'libre';
}
// El chat es SOLO-COACH (`clientHasCoach`): el asesorado de plan 'libre' o 'app' NO tiene la
// pestaña de mensajes. Escribirle igual NO falla ni avisa — el mensaje se guarda en su fila y
// se queda ahí para siempre. Medido en producción el 2026-07-31: **20 mensajes del coach a 5
// personas de plan 'app'** que ninguna podía leer, el más reciente ese mismo día, a alguien con
// 15 sesiones. El código hacía lo que dice; lo que mentía era la interfaz del coach, que pinta
// un chat normal. Esto devuelve el motivo para que ESA pantalla lo diga.
// Puro: la UI solo pinta lo que esto devuelva. null = el mensaje sí llega.
function chatDeliveryBlock(client) {
  if (!client || clientHasCoach(client)) return null;
  const plan = clientPlan(client);
  return { plan, label: PLAN_LABEL[plan] || plan };
}
// ── Qué se le pinta al asesorado en su pestaña de mensajes (v584) ──────────────
// El chat es SOLO-COACH, pero el candado se estaba comiendo TAMBIÉN la conversación que esa
// persona YA tuvo: al bajar de nivel, `renderClientMsgs` reemplazaba el hilo entero por el
// upsell. Medido 2026-09-07 en producción: **68 de los 95 mensajes que existen** viven en las
// 5 conversaciones que hoy están bajo candado; la más larga es la de Salomón Cárdenas, 40
// mensajes en 5 meses, invisibles para él desde que pasó a 'libre'.
// Misma clase que el caso Salomón de v573: PODER QUITAR (o releer) algo no puede depender de
// seguir cumpliendo el requisito para ponerlo. Lo que ya se dijo es suyo.
// Escribir SIGUE siendo premium — eso no cambia. Puro: la UI solo pinta lo que esto devuelva.
//   'open'    → hilo + caja de escribir (tiene coach)
//   'archive' → hilo visible en SOLO LECTURA + aviso de por qué no puede responder
//   'lock'    → el candado de siempre (no tiene coach y nunca hubo conversación)
function chatViewMode(client, msgs) {
  if (clientHasCoach(client)) return 'open';
  return (Array.isArray(msgs) && msgs.length) ? 'archive' : 'lock';
}
// Nivel normalizado del cliente para etiquetas/UI.
function clientPlan(client, now) {
  if (!client || isFreeClient(client, now)) return 'libre';
  if (client.tier === 'app' || proTrialActive(client, now)) return 'app';
  return 'coach';
}
const PLAN_LABEL = { libre: 'Libre', app: 'Premium app', coach: 'Premium + Coach' };

// ── La lista del coach por PLAN (v731) ───────────────────────────────────────────────────────
// Pedido del PO (8-nov): *«necesito tener una lista personalizada de mis asesorados, quienes
// entrenan conmigo»*. Medido ese día: 29 cuentas, 14 con coach, 7 AVI PRO y 8 libres, todas en una
// sola lista; y 4 cuentas nuevas en 7 días (todas libres) que nadie vio. Decisión del PO: pestañas
// por plan, «Entrenan conmigo» por defecto, armadas solas con el plan (si alguien pasa a coach,
// cambia de pestaña sin que él haga nada). Sale de `clientPlan`, no de los pagos: un vencido sigue
// entrenando con él. El coach («Yo») va en «Entrenan conmigo» pero no suma: la cifra es de negocio.
const CLIENT_LIST_TABS = ['coach', 'pro', 'libre', 'todos'];
function clientListTab(c) {
  const p = clientPlan(c);
  return p === 'app' ? 'pro' : p === 'libre' ? 'libre' : 'coach';
}
function clientListTabValid(t) { return CLIENT_LIST_TABS.indexOf(t) >= 0 ? t : 'coach'; }
function clientListCounts(clients) {
  const n = { coach: 0, pro: 0, libre: 0, todos: 0 };
  (clients || []).forEach(c => { if (!c || isSelfClient(c)) return; n[clientListTab(c)]++; n.todos++; });
  return n;
}
// ¿Se ve esta fila? Con algo escrito en el buscador se busca en TODAS las pestañas (si no, quien
// busca a una persona libre desde «Entrenan conmigo» no la encuentra y cree que no existe).
function clientListVisible(rowTab, activeTab, term, haystack) {
  const q = String(term || '').toLowerCase().trim();
  if (q) return String(haystack || '').toLowerCase().indexOf(q) >= 0;
  const t = clientListTabValid(activeTab);
  return t === 'todos' || rowTab === t;
}

// ── CUENTAS NUEVAS: el coach se entera de quién llega (v732) ─────────────────────────────────
// Pedido del PO (8-nov): *«la verdad es que hoy no me doy cuenta si llegan nuevos usuarios»*.
// Medido ese día: 4 cuentas en 7 días (1 desde la bio de Instagram, 2 de la web, 1 sin canal),
// todas libres y 3 sin entrenar, y nada se lo avisó. Decisión del PO: aviso al celular apenas
// termina el registro + tarjeta «Cuentas nuevas» en Inicio hasta que abra a cada persona.
// Solo quien se registró SOLA (a quien crea el coach ya lo conoce) y solo 7 días: después ya no
// es nueva. `seen` = {id: fecha} de las que ya abrió. PURA.
const NEW_ACCOUNT_DIAS = 7;
function newAccountsList(clients, history, seen, now) {
  const t = (now instanceof Date) ? now.getTime() : Number(now);
  if (!isFinite(t)) return [];
  const vistos = (seen && typeof seen === 'object') ? seen : {};
  const out = [];
  (clients || []).forEach(c => {
    if (!c || isSelfClient(c) || !c.selfReg || vistos[c.id]) return;
    const at = Date.parse(c.createdAt);
    if (!c.createdAt || isNaN(at) || at > t + 60e3 || t - at > NEW_ACCOUNT_DIAS * 864e5) return;
    const ses = ((history && history[c.id]) || []).filter(s => s && (s.doneSets || 0) > 0).length;
    out.push({ id: c.id, name: c.name || '', at: new Date(at).toISOString(), canal: (c.canal && c.canal.c) || null, sesiones: ses, plan: clientPlan(c) });
  });
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || String(a.name).localeCompare(String(b.name)));
}
// «hoy» · «ayer» · «hace 3 días», por día de CALENDARIO (no por 24 h: quien llegó anoche es «ayer»).
function newAccountWhen(atIso, now) {
  const a = new Date(atIso), n = (now instanceof Date) ? now : new Date(now);
  if (isNaN(a.getTime()) || isNaN(n.getTime())) return '';
  const dia = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const k = Math.round((dia(n) - dia(a)) / 864e5);
  return k <= 0 ? 'hoy' : k === 1 ? 'ayer' : 'hace ' + k + ' días';
}
// El aviso al celular del coach cuando termina el registro. Sin canal no se inventa uno.
function newAccountPush(c) {
  const nombre = String((c && c.name) || 'Alguien').trim().split(/\s+/)[0] || 'Alguien';
  const canal = canalLabel(c && c.canal && c.canal.c);
  const partes = [canal ? 'Llegó desde ' + canal : '', c && c.goal ? String(c.goal) : '', c && c.days ? c.days + ' días por semana' : ''].filter(Boolean);
  return { title: '🆕 ' + nombre + ' se registró en AVI', body: partes.join(' · ') || 'Tiene su rutina lista. Mira su ficha.' };
}

// ── v735 · LOS MENSAJES DEL COACH DENTRO DE LA APP, PARA TODOS ────────────────────────────────
// Pedido del PO (8-nov): *«necesito poder dejarles mensajes o notificaciones dentro de la app
// invitándolos a entrenar o terminar de llenar sus datos o a conocer la app»*. El chat es SOLO-COACH:
// a un Libre o a un PRO no había por dónde escribirle (y lo que se le escribía por el chat no le
// llegaba nunca, v584). Un «mensaje en la app» viaja por el MISMO hilo (`ax_m`, la fila de la
// persona) con la marca `note`, y su «Hoy» lo pinta como tarjeta con un botón que lo lleva a hacerlo.
// No abre el chat: quien no tiene coach sigue sin poder responder (eso no cambia).
// 🔒 Vive COACH_NOTE_DIAS en «Hoy»; después queda solo en el hilo. «Entendido» lo aparta (local).
const COACH_NOTE_DIAS = 14;
const COACH_NOTE_CTA = { entrenar: 'Ver mi entreno', datos: 'Completar mis datos', app: 'Ver mi progreso' };
const COACH_NOTE_TEMPLATES = [
  { id: 'entrenar', titulo: 'Invitar a entrenar', cta: 'entrenar',
    texto: '{nombre}, tu rutina ya está lista en la app 💪 ¿Qué día arrancamos? La app te guía serie por serie: qué hacer, con cuánto peso y cuántas repeticiones.' },
  { id: 'datos', titulo: 'Completar sus datos', cta: 'datos',
    texto: '{nombre}, para ajustar tu rutina y tu plan de comida a tu cuerpo me faltan unos datos tuyos. Te toma un minuto.' },
  { id: 'app', titulo: 'Conocer la app', cta: 'app',
    texto: '{nombre}, en la app tienes más que la rutina: tu historial, tus récords y cómo vas semana a semana. Date una vuelta y me cuentas qué te parece.' },
];
const COACH_NOTE_MAX = 600;
// El texto que le llega: {nombre} = su PRIMER nombre; sin nombre, la frase arranca sin él.
function coachNoteText(texto, client) {
  const nombre = String((client && client.name) || '').trim().split(/\s+/)[0] || '';
  let t = String(texto || '');
  t = nombre ? t.replace(/\{nombre\}/g, nombre) : t.replace(/\{nombre\},?\s*/g, '');
  t = t.trim();
  if (!nombre && t) t = t.charAt(0).toUpperCase() + t.slice(1);
  return t.slice(0, COACH_NOTE_MAX);
}
// El mensaje que se guarda en su hilo. `cta` fuera de la lista → sin botón (nunca un botón que no hace nada).
function coachNoteMsg(texto, cta, now) {
  const t = (now instanceof Date) ? now : new Date(now == null ? Date.now() : now);
  return { from: 'coach', text: String(texto || ''), date: t.toISOString(), note: { cta: COACH_NOTE_CTA[cta] ? cta : null } };
}
// ¿Qué mensaje del coach pinta su «Hoy»? Solo el MÁS RECIENTE con marca `note`, si tiene menos de
// COACH_NOTE_DIAS y es posterior a lo que ya apartó (`seenTs`). Uno solo: el nuevo reemplaza al viejo.
function coachNoteToShow(msgs, seenTs, now) {
  const t = (now instanceof Date) ? now.getTime() : Number(now == null ? Date.now() : now);
  const lista = Array.isArray(msgs) ? msgs : [];
  for (let i = lista.length - 1; i >= 0; i--) {
    const m = lista[i];
    if (!m || m.from !== 'coach' || !m.note || !m.text) continue;
    const at = Date.parse(m.date);
    if (!isFinite(at) || at > t + 60e3 || t - at > COACH_NOTE_DIAS * 864e5) return null;
    if (at <= (Number(seenTs) || 0)) return null;
    const cta = (m.note && COACH_NOTE_CTA[m.note.cta]) ? m.note.cta : null;
    return { text: String(m.text), cta, ctaLabel: cta ? COACH_NOTE_CTA[cta] : '', date: m.date };
  }
  return null;
}
// A quién se le puede mandar, en tres grupos. Solo quien NO tiene chat (Libre, PRO y su mes de prueba):
// a quien entrena con el coach se le escribe por el chat, como siempre. Nunca el propio coach.
//   nuevos   → se registró sola hace ≤14 días y no ha entrenado
//   dormidos → lleva ≥14 días sin entrenar (o nunca) y su cuenta tiene ≥7 días
//   todos    → todos los anteriores y el resto de Libres y PRO
function coachNoteAudience(clients, history, now) {
  const t = (now instanceof Date) ? now.getTime() : Number(now == null ? Date.now() : now);
  const out = { nuevos: [], dormidos: [], todos: [] };
  (clients || []).forEach(c => {
    if (!c || !c.id || isSelfClient(c) || clientHasCoach(c)) return;
    out.todos.push(c.id);
    const ses = ((history && history[c.id]) || []).filter(s => s && (s.doneSets || 0) > 0);
    const ult = ses.reduce((m, s) => Math.max(m, Date.parse(s.date) || 0), 0);
    const alta = Date.parse(c.createdAt);
    const edad = isFinite(alta) ? t - alta : Infinity;
    if (c.selfReg && !ses.length && edad >= 0 && edad <= 14 * 864e5) out.nuevos.push(c.id);
    if (edad >= 7 * 864e5 && (!ult || t - ult >= 14 * 864e5)) out.dormidos.push(c.id);
  });
  return out;
}

// ── La SALIDA de un candado y de una banda de cuenta, según el plan (v696, R18) ──────────────
// La web vende AVI PRO (la app entera, sin coach) y la app solo conocía «Premium = un coach»: el
// candado decía «Disponible con un coach (Premium)» y su único botón pedía un coach. Quien quería PRO
// no tenía cómo pedirlo, y un PRO VENCIDO rebotaba entre «Hablar con mi coach» y el candado de la
// misma pestaña, porque un PRO nunca tuvo chat (`clientHasCoach`). Lo encontró la auditoría R18 (D2 🔴2)
// y el PO decidió el 1-oct: «PRO y coach». 9 de 22 asesorados son PRO.
// Puro: la UI solo pinta lo que esto devuelva.
//   'opciones'    → plan libre: puede elegir AVI PRO o el coaching
//   'coach'       → AVI PRO al día: lo único que le queda por fuera es lo del coach (el chat)
//   'renovar-pro' → AVI PRO vencido: renueva su PRO (por WhatsApp; no tiene chat)
//   'coach-chat'  → plan con coach vencido: su salida es el chat con SU coach (v564, que lo conserva)
function planLockExit(client, now) {
  const plan = clientPlan(client);
  if (plan === 'libre') return 'opciones';
  const vencido = MS.getStatus(client, now) === 'overdue';
  if (plan === 'app') return vencido ? 'renovar-pro' : 'coach';
  return 'coach-chat';
}
// Qué ofrece la ventana «Más de AVI». A un PRO no se le ofrece lo que ya tiene; al que ya tiene coach,
// nada (la ventana ni se abre: `showPremiumUpsell` corta con `clientHasCoach`).
function planUpsellOptions(client) {
  const plan = clientPlan(client);
  if (plan === 'libre') return ['pro', 'coach'];
  if (plan === 'app') return ['coach'];
  return [];
}
// Por dónde renueva quien está por vencer, en gracia o vencido. Las tres bandas mandaban al chat con el
// coach, que un AVI PRO no tiene: el botón lo dejaba en un candado. 🔒 Sin cifras en ninguno de los dos
// caminos (decisión del PO del 25-ago para las bandas de plata): el monto lo habla él.
function planRenewVia(client) {
  return clientPlan(client) === 'app' ? 'whatsapp-pro' : 'chat';
}

// ══════════ FASE 2 — Auth + fila por usuario (modelo user_data) ══════════
// La tabla user_data (Supabase) tiene una fila por usuario con columnas:
//   user_id, coach_id, role, profile(jsonb), routines, history, prs, bodyweight,
//   medidas, nutrition, photos, msgs, updated_at.
// En la app de hoy un "cliente" (DB.clients[i]) mezcla perfil + rutinas + id, y las
// colecciones (history/prs/…) viven globales indexadas por clientId. Estos helpers
// PUROS traducen entre el objeto cliente de la app y su fila user_data, para que la
// reescritura de la capa de datos (paso 2.2) los reuse en vez de inventar el mapeo.

// Colecciones por-usuario que en el modelo nuevo viven en SU PROPIA fila (no globales).
const USER_DATA_COLLECTIONS = ['history', 'prs', 'bodyweight', 'medidas', 'nutrition', 'photos', 'msgs'];

// Cliente → fila user_data. Separa el perfil (escalares) de las rutinas y el id.
// La contraseña NO viaja: Supabase Auth la maneja → se omite del perfil.
// opts: {coachId, role, userId}. coach_id = opts.coachId (null = libre/sin coach).
// ══════════════════════════════════════════════════════════════════════
// EL COACH TAMBIÉN ENTRENA — su perfil es un asesorado más (2026-08-01)
// ──────────────────────────────────────────────────────────────────────
// Pedido repetido del PO, y hasta hoy contestado a medias: primero con una
// tarjeta de resumen en su Inicio («lo mejor que hiciste fue poner un feo banner»).
// Lo que pidió es otra cosa: «que mi perfil sea como cualquier perfil de asesorado»
// — que aparezca en las estadísticas, en la lista, y que pueda EDITARLO desde su
// propio panel igual que edita a los demás.
//
// El dato que lo justifica (medido 2026-08-01 contra producción): su fila propia
// tiene 53 sesiones, 6 de ellas en la última semana y 27 en el último mes, y el
// panel no cuenta NINGUNA. Su tablero dice 30 sesiones semanales cuando son 36.
//
// CÓMO: su fila entra a la lista de asesorados como un cliente sintético con id
// reservado. Así los ~200 sitios que hacen `DB.clients.find(...)` lo encuentran
// solos, sin tocarlos uno por uno.
//
// 🔴 EL CANDADO QUE NO SE PUEDE QUITAR: `_persistCoachWrite` recorre `DB.clients` y
// llama `UD.updateClientRow(id, …)` por cada uno. Si el coach entra a esa lista sin
// blindaje, la app le CREA UN ASESORADO FANTASMA en la nube con su propio
// entrenamiento dentro. Todo lo suyo se guarda en SU fila (`upsertOwn`), jamás como
// fila de cliente. `isSelfClient` existe para que ese filtro sea una sola pregunta
// y no una comparación de strings repartida por el código.
const SELF_CLIENT_ID = '_self';
function isSelfClient(c) {
  const id = c && typeof c === 'object' ? c.id : c;
  return id === SELF_CLIENT_ID;
}

// Construye el asesorado sintético a partir de la fila propia del coach.
// `row` = fila `user_data` del coach (profile/routines/…). Sin fila → null.
// ⚠️ Un coach CON fila pero sin entrenar SÍ aparece, con los valores por defecto: es su
// puerta de entrada para armarse su propio plan, no un error. (La versión anterior de este
// comentario decía que no aparecía — falso, y es justo la clase de defecto que la auditoría
// persigue: texto que afirma algo que el código no hace.)
// NO lleva `payments` ni `tier` a propósito: no se cobra a sí mismo, y `MS.getStatus`
// sobre un cliente sin pagos da 'pending', que es justo «no me molestes con plata».
function selfClientFromRow(row, opts) {
  if (!row || typeof row !== 'object') return null;
  const p = (row.profile && typeof row.profile === 'object') ? row.profile : {};
  const nombre = (opts && opts.name) || p.name || 'Yo';
  return {
    id: SELF_CLIENT_ID,
    isSelf: true,                 // bandera explícita, además del id
    name: nombre,
    // datos de ENTRENAMIENTO: son los que hacen que el generador y la nutrición
    // funcionen igual que con cualquier otro
    sex: p.sex || '', age: p.age != null ? p.age : null,
    weight: p.weight != null ? p.weight : null,
    height: p.height != null ? p.height : null,
    goal: p.goal || '', level: p.level || 'Principiante',
    days: p.days != null ? p.days : 3, place: p.place || 'gym',
    activityFactor: p.activityFactor != null ? p.activityFactor : 1.55,
    notes: p.notes || '', habits: p.habits || null,
    startDate: p.startDate || null,
    // 🔴 `deload` VIAJA, y no es un capricho: es estado de ENTRENAMIENTO, igual que `habits` y
    // `startDate`, no dato de negocio. Sin él, el coach **no podía salir de su propia semana de
    // descarga**: su fila la tenía (vencida hacía 2 días, con las series aún recortadas) pero el
    // panel armaba su ficha desde esta lista blanca, `deloadState` devolvía null y la pantalla le
    // ofrecía ACTIVAR una descarga en vez de cerrarla — y `deloadOverdue`, que recorre `DB.clients`,
    // tampoco lo listaba nunca en su Inicio. Reportado por el PO el 21-ago: *«no tiene sentido
    // cambiar mi rutina totalmente si necesito salir de la descarga»*, y tenía razón: la única
    // salida que le quedaba era «✨ Generar», que RE-ELIGE ejercicios (medido sobre su plan real:
    // **sobrevivían 5 de 32**) y además habría dejado huérfano el respaldo de sus series, porque
    // se indexa por id de rutina y las nuevas traen ids nuevos.
    // Es la cara de LECTURA del mismo hueco que v509 cerró en la ESCRITURA.
    deload: p.deload || null,
    // 🔒 Y `deloadPlan` viaja por la misma razón (v532): es la descarga PROGRAMADA que todavía no
    // arranca. Sin él, el coach que se programa una descarga a sí mismo no la vería en su ficha
    // (no podría cancelarla) y `applyDueDeload` no la encontraría el día que le toca — o sea que
    // no arrancaría nunca. Es exactamente el hueco de v512, una feature más tarde.
    deloadPlan: p.deloadPlan || null,
    // 🔒 Las lápidas de récords (v620) también: el coach puede borrar un récord SUYO, y sin esto
    //    la lápida no viajaría en su vista y el borrado de su propio récord volvería a resucitar.
    //    Solo si existe: un `prTombs:null` inventaría una clave en el perfil al guardar.
    ...(p.prTombs ? { prTombs: p.prTombs } : {}),
    // 🔒 v728 · la fecha de revisión de sus condiciones, por lo mismo: sin ella su ficha diría «no hay registro
    //    de cuándo se revisó» para siempre, por más que pulse «Sigue vigente».
    ...(p.limitReviewedAt ? { limitReviewedAt: p.limitReviewedAt } : {}),
    // 🔒 v761 · el calentamiento que el coach armó para SU propio entreno viaja igual: sin esto lo que personaliza
    //    se guardaría y al abrir de nuevo su ficha lo daría por no hecho (el mismo hueco de `prTombs`).
    ...(p.warmupOwn ? { warmupOwn: p.warmupOwn } : {}),
    routines: Array.isArray(row.routines) ? row.routines : [],
    // NADA de negocio: sin payments, sin tier, sin suspended, sin wantsCoach.
  };
}

// ── El coach editándose a sí mismo NO puede borrarse lo que su panel no sabe leer ──────────────
// 🔴 EL DEFECTO (medido sobre su perfil REAL el 2026-08-21, auditoría de v507): `selfClientFromRow`
// es una LISTA BLANCA a propósito —el coach entra a `DB.clients` SIN nada de negocio— pero
// `_persistCoachWrite` armaba la fila desde esa vista PARCIAL y `upsertOwn` **REEMPLAZA la columna
// jsonb entera**. Resultado: **19 claves → 14**, y lo que se perdía era `foodlog` (6.476 B, 2 días
// de comida registrada), `deload` (2.373 B), `painCare` (el reporte de dolor de codo del 17-ago),
// `foodlogOk` y `tier`. Le pasaba con solo abrir su ficha y guardar, sin tocar nada de eso.
// Asimetría que lo delataba: **«Mi entrenamiento» era SEGURO** (usa `rowToClient`, que preserva
// todo); el que perdía era el PANEL.
//
// 🔑 EL ARREGLO NO ES ENSANCHAR LA LISTA BLANCA. Esa lista existe para que `payments`, `tier`,
// `suspended` y `wantsCoach` NO entren en la vista del coach-como-asesorado, y ensancharla ripplea
// a cada render que lo lee. El defecto es otro: **una vista parcial estaba pisando un registro
// completo**. Así que se arregla donde vive — en la ESCRITURA: se pisa lo que se sabe leer y se
// CONSERVA intacto lo demás.
//
// 💎 Las claves «conocidas» se DERIVAN del propio viaje de ida y vuelta (`selfClientFromRow` →
// `clientToRow`), no se listan a mano: si mañana alguien añade un campo a la lista blanca queda
// cubierto solo, sin que nadie tenga que acordarse de tocar esto.
function ownProfileKeys() {
  return Object.keys(clientToRow(selfClientFromRow({ profile: {} }), {}).profile);
}
// `guardado` = el perfil que HAY en la fila (la misma de la que se hidrató la vista).
// `nuevo`    = el perfil que produce el panel. Gana `nuevo` en todo lo que el panel sabe editar.
function mergeOwnProfile(guardado, nuevo) {
  const conocidas = ownProfileKeys();
  const base = (guardado && typeof guardado === 'object') ? guardado : {};
  const out = {};
  Object.keys(base).forEach(k => { if (conocidas.indexOf(k) === -1) out[k] = base[k]; });
  return Object.assign(out, (nuevo && typeof nuevo === 'object') ? nuevo : {});
}

// ¿Este cliente puede recibir cobros, recordatorios, chat o push? El coach NO:
// no se cobra, no se escribe ni se notifica a sí mismo. Un solo lugar donde
// preguntarlo, para que ninguna superficie nueva se olvide.
// 🔒 Y desde v539, tampoco quien está marcado como CORTESÍA. Es la única puerta por la que
// un cobro llega a alguien —ingresos del mes, contador de activos, banner de vencimientos,
// recordatorio de renovación—, así que la marca se pone AQUÍ y no en cada pantalla: una
// superficie de plata que se construya mañana la hereda sin que nadie se acuerde.
function clientIsBillable(c) { return !!c && !isSelfClient(c) && !c.courtesy; }
// ── v733 · 🔴 A UN LIBRE NO SE LE COBRA ───────────────────────────────────────────────────────
// Reporte del PO (8-nov): *«son usuarios de hace meses que no volvieron y sigue apareciendo una
// pantalla grande para cobrarles»*. Los pasó a Libre y seguían ahí, porque `MS.getStatus` mira SOLO
// los pagos: quien pagó en julio y hoy es Libre sigue dando «Vencido» para siempre. El nivel no lo
// leía ninguna superficie de cobro. `clientIsBillable` no es el sitio: también cuenta asesorados
// registrados e ingresos YA cobrados, y ahí un Libre sí cuenta. Esta es la puerta de lo que se COBRA
// HOY — banner de vencimientos, «Activos», renovaciones, prioritarios del Inicio, bandas de renovar.
function clientIsChargeable(c, now) { return clientIsBillable(c) && clientPlan(c, now) !== 'libre' && !proTrialActive(c, now); }
function clientIsContactable(c) { return !!c && !isSelfClient(c); }

// Separa la lista para persistir: el coach JAMÁS va como fila de cliente.
// Devuelve { clients, self } — `clients` es lo que se puede mandar a
// `updateClientRow`, `self` lo que va a `upsertOwn`. Pura y sin sorpresas.
function splitSelfFromClients(list) {
  const arr = Array.isArray(list) ? list : [];
  return {
    clients: arr.filter(c => !isSelfClient(c)),
    self: arr.find(isSelfClient) || null,
  };
}

function clientToRow(client, opts) {
  client = client || {};
  opts = opts || {};
  const profile = {};
  Object.keys(client).forEach(k => {
    if (k === 'id' || k === 'routines' || k === 'password') return;
    profile[k] = client[k];
  });
  const coachId = (opts.coachId !== undefined ? opts.coachId : client.coach_id);
  return {
    user_id: client.id || opts.userId || null,
    coach_id: coachId || null,
    role: opts.role || 'client',
    profile,
    routines: Array.isArray(client.routines) ? client.routines : [],
  };
}

// Fila user_data → cliente de la app. Reconstruye el objeto que esperan los renders:
// {id, ...perfil, routines}. (Las colecciones se cargan aparte a DB.history[id], etc.)
function rowToClient(row) {
  row = row || {};
  const profile = row.profile || {};
  return Object.assign({}, profile, {
    id: row.user_id || profile.id || null,
    routines: Array.isArray(row.routines) ? row.routines : [],
  });
}

// ── CHECK-IN DIARIO "¿cómo te sientes hoy?" — adapta la rutina al ánimo ──
// Cada estado es una REGLA UNIVERSAL que TRANSFORMA la rutina del día que el
// asesorado ya tiene (mismo patrón que la fase de adaptación). No es una rutina
// por estado por persona.
// v666 · `icon` es el ícono de la MARCA que pinta el selector (modelo D, elegido por el PO: *«no me
// gustan esos stickers genéricos»* — los emojis los dibuja cada teléfono a su manera y no son de AVI).
// El `emoji` se conserva como respaldo si el módulo de íconos no cargó.
const MOOD_STATES = [
  { id: 'bien',    emoji: '😊',   icon: 'sun',     label: 'Bien' },
  { id: 'energia', emoji: '🔥',   icon: 'flame',   label: 'Con toda la energía' },
  { id: 'cansado', emoji: '😴', icon: 'moon', label: 'Cansado' },  // v632: el anterior era un emoji compuesto (ZWJ) y en teléfonos viejos salía partido en dos
  { id: 'estres',  emoji: '😤',   icon: 'burst',   label: 'Estresado / enojado' },
  { id: 'periodo', emoji: '🩸',   icon: 'droplet', label: 'En mi periodo', femaleOnly: true },
  { id: 'dolor',   emoji: '🤕',   icon: 'bandage', label: 'Con dolor o molestia' },
];

// ¿El ejercicio es de carga (fuerza con peso externo)?
// 🔴 ANTES SE DECIDÍA POR EL MÚSCULO Y EL NOMBRE DEL TIPO —«core y funcional no cuentan»— y eso
// es un PROXY de la pregunta real, que es si hay peso externo. Medido el 29-ago sobre el catálogo
// de 374: **23 ejercicios cargados se escapaban** del alivio por dolor mientras la app le prometía
// a la persona, por escrito, «hoy trabajamos suave, SIN CARGA»:
//   · 11 de tipo `Funcional` — thruster, push press, clean & press, caminata del granjero,
//     balanceo con pesa rusa, man maker, remo renegado… nada de eso es ligero;
//   · 10 de músculo `core` — el abdomen CARGADO que entró con el lote 4 (leñador en polea en sus
//     dos direcciones, giro ruso en polea, crunch con disco, máquina abdominal). La regla se
//     escribió cuando «core» significaba trabajo de suelo y envejeció sin que nadie la mirara;
//   · 2 de `cardio` — el trineo, que se empuja CON DISCOS ENCIMA.
// La pregunta se le hace ahora a `exTrack`, que es quien ya sabe la respuesta en toda la app (es
// lo que decide si la pantalla pide KG). Peso corporal, isométrico, cardio y HIIT siguen fuera
// por su propia modalidad, no por una lista que hay que acordarse de actualizar.
// 🔒 Y queda IDEMPOTENTE: `_demoteToBodyweight` pone `track:'reps'`, así que un segundo repintado
// ya no lo vuelve a tocar.
function _isLoadedEx(ex) {
  return exTrack(ex) === 'peso_reps';
}

// Bloque de cardio "de relleno" autocontenido (no depende de la biblioteca).
function _cardioBlock(name, mins) {
  return { id: '_mood_cardio', name: name, muscle: 'cardio', type: 'Cardio', sets: 1, reps: mins + ' min', icon: '🏃', _added: true };
}

// Convierte un ejercicio de carga a peso corporal (sin peso, reps altas,
// menos series). Muta la copia recibida. Usado por 'dolor'.
function _demoteToBodyweight(e) {
  e.bodyweightMode = true;
  e.loadHint = 'Sin peso — solo tu cuerpo';
  // Forzar la modalidad a 'reps' (peso corporal): exTrack devuelve ex.track si existe, y TODO
  // lo de carga (input KG, peso sugerido, calentamiento 🔥, swipe→dropset) está gateado por
  // track==='peso_reps'. Antes solo se marcaba bodyweightMode (que ningún render lee) → seguía
  // pidiendo KG y podía registrar un PR de peso en un día sin carga (bug #6 auditoría 2026-06-30).
  e.track = 'reps';
  e.reps = Math.max(parseInt(e.reps) || 12, 15);
  e.sets = Math.min(parseInt(e.sets) || 3, 3);
}

// Aplica el modificador de ánimo a una rutina. opts: { sex }.
// Devuelve una copia nueva con `adapt` (meta para la UI) y `moodAdjusted`.
function applyMood(routine, mood, opts) {
  opts = opts || {};
  const base = routine || {};
  const exs = (base.exercises || []).map(e => Object.assign({}, e));
  const out = Object.assign({}, base, { exercises: exs });
  const rest = parseInt(base.restSec) || 60;
  // `care` = 1-3 consejos de BIENESTAR (voz AVI cálida). Consejos generales, NUNCA
  // médicos ni cifras prescriptivas. SIEMPRE presente (también en 'bien'/default).
  // Coach Inteligente Capa A (plan-coach-inteligente §11.E1, 2026-07-15).
  const adapt = { mood: mood || 'bien', title: '', why: '', tone: 'g', changes: [], care: [], flagCoach: false };

  switch (mood) {
    case 'energia':
      adapt.title = '¡A por todo hoy! 🔥';
      adapt.why = 'Te sientes con energía: rutina completa. Si hay un día para buscar un récord, es hoy.';
      adapt.care.push(
        'Aprovecha el día: hidrátate bien durante la sesión',
        'Esta noche duerme 7-8 horas — ahí se consolida lo que entrenas hoy'
      );
      break;

    case 'cansado': {
      exs.forEach(e => { e.sets = Math.max(2, (parseInt(e.sets) || 3) - 1); e.restSec = restForExercise(e, base) + 15; });
      out.restSec = rest + 15;
      let dropped = null;
      if (exs.length > 4) dropped = exs.pop(); // quita el último accesorio en sesiones largas
      adapt.title = 'Hoy entrenamos suave 😌';
      adapt.why = 'Bajamos una serie por ejercicio y subimos el descanso. Mejor entrenar liviano que no entrenar — mañana vuelves con todo.';
      adapt.tone = 'b';
      adapt.changes.push('−1 serie por ejercicio', '+15s de descanso');
      if (dropped) adapt.changes.push('Quitamos: ' + (dropped.name || 'último accesorio'));
      adapt.care.push(
        'Duerme 7-8 horas esta noche: el descanso también entrena',
        'Súbele hoy a los carbohidratos, son tu gasolina',
        'Sé amable contigo: el cansancio pone irritable a cualquiera'
      );
      break;
    }

    case 'estres': {
      if (!exs.some(e => e.muscle === 'cardio')) exs.push(_cardioBlock('Cardio de descarga', 10));
      adapt.title = 'Descarga la tensión 😤';
      adapt.why = 'Sumamos un bloque de cardio al final para soltar el estrés. Hoy el gimnasio es tu terapia.';
      adapt.tone = 'b';
      adapt.changes.push('+ Cardio de descarga (10 min)');
      adapt.care.push(
        'Respira profundo entre series — el ejercicio es tu descarga',
        'Al terminar, camina un poco sin afán',
        'Evita la cafeína en la tarde para dormir mejor'
      );
      break;
    }

    case 'periodo':
      // Evidencia 2023-2025: la fase del ciclo NO afecta la fuerza ni la
      // hipertrofia. "Nada de fuerza en el periodo" es un MITO. En vez de
      // despojar la carga, EMPODERAMOS + autorregulación: si hay síntomas
      // (cólicos/fatiga) ella marca 'Cansada'/'Con dolor' y esos estados
      // ajustan. Ver docs/entrenamiento-femenino.md.
      adapt.title = 'Entrena con confianza 🩸';
      adapt.why = 'Estar en tu periodo no te frena: puedes entrenar fuerza con normalidad y además te hace bien (huesos, energía, ánimo). Escucha tu cuerpo — si hoy tienes cólicos o te sientes cansada, marca "Cansada" o "Con dolor" y ajustamos la sesión por ti.';
      adapt.tone = 'g';
      adapt.care.push(
        'Hidrátate más de lo normal estos días',
        'Si hay cólicos, el movimiento suave ayuda — escucha tu cuerpo'
      );
      break;

    case 'dolor': {
      // Seguridad primero: trabajo suave (sin carga) + avisar al coach.
      let n = 0;
      exs.forEach(e => { if (_isLoadedEx(e)) { _demoteToBodyweight(e); e.sets = 2; n++; } e.restSec = restForExercise(e, base) + 20; });
      out.restSec = rest + 20;
      adapt.title = 'Escucha a tu cuerpo 🤕';
      adapt.why = 'Con dolor lo mejor es no forzar. Hoy trabajamos suave, sin carga, y le avisamos a tu coach para que te acompañe.';
      adapt.tone = 'r';
      adapt.flagCoach = true;
      if (n) adapt.changes.push(n + ' ejercicios sin carga');
      adapt.changes.push('Tu coach fue notificado');
      // Seguridad: el care empuja a PARAR, no a aguantar (el test lo verifica).
      adapt.care.push(
        'Si algo duele de verdad, para — no es negociable',
        'Al llegar a casa: hielo y descanso en la zona',
        'Si sigue igual en unos días, consúltalo con un profesional'
      );
      break;
    }

    case 'bien':
    default:
      adapt.title = 'A entrenar 💪';
      adapt.why = 'Te sientes bien: rutina completa, tal como tu coach la preparó para ti.';
      adapt.care.push('La constancia es lo que te transforma — hoy suma un día más');
      break;
  }

  out.adapt = adapt;
  out.moodAdjusted = !!mood && mood !== 'bien';
  return out;
}

// ── MEMBRESÍA — estado de pago, permiso de login y badge ──
// Lógica pura (extraída de index.html). getStatus deriva el estado del último
// pago; canLogin define quién entra (solo `inactive` queda fuera — ver v564 abajo);
// badge mapea estado → etiqueta/colores. Los colores son tokens CSS (var(--…)).
// ── PERÍODO DE GRACIA (v528) ────────────────────────────────────────────
// Hasta v527 el plan vencía y la app se apagaba **el mismo día**. La auditoría de negocio del
// 24-ago midió qué hizo eso de verdad, dos meses seguidos, y el resultado va en las dos
// direcciones: **cobra de quien iba a pagar igual y expulsa al que dudaba.**
//   · Carla y Luisa vencieron el 31-jul, **entrenaron el 1-ago con el plan vencido** y pagaron
//     el día 3 — a ellas el bloqueo no las empujó a nada, solo llegó tarde.
//   · Yamid y Vanesa Vargas vencieron el 31-jul y el 1-ago: llevan **24 días bloqueados,
//     no han vuelto y no han pagado.** Son las dos únicas bajas del delta.
//   · Y en 23 días de operación se acumularon **≈66 días-persona** de app apagada.
// 🔴 Y el dato que decide: **el bloqueo NUNCA fue una barrera real.** `payments` vive en
// `profile`, que el propio teléfono del asesorado escribe (gotcha F7), así que esto siempre fue
// un empujón, no un candado — ablandarlo no afloja ninguna seguridad.
// El número es de PRODUCTO, no derivado de una curva: 7 días cubre con margen lo que tardaron en
// pagar las 6 personas de agosto (todas entre el día 1 y el 3 de vencidas).
const MS_GRACE_DAYS = 7;

// ── CORTESÍA — «a esta persona no le cobro» (v539) ──────────────────────────────────────
// Decisión del PO (25-ago), sobre un caso concreto: *«Valery es mi hija, no le voy a cobrar»*.
// Hasta ahora la app no tenía forma de saberlo. Sin pagos registrados, `getStatus` devolvía
// `pending` («Sin pago») — un estado que significa *«todavía no ha pagado»*, o sea una deuda
// pendiente que en su caso NO EXISTE Y NUNCA VA A EXISTIR. La ficha se lo recordaba al coach
// cada vez que la abría, y cualquier superficie de cobro que se construya después la habría
// tratado como morosa.
// 🔴 Va como ESTADO propio y no como un `payments` falso: inventarle un pago de $0 con
// vencimiento lejano habría ensuciado los ingresos, el historial y el banner de vencimientos
// con un pago que nadie hizo. Un dato falso siempre se paga en otra pantalla.
// 🔒 Y no toca el acceso: `canLogin` la deja entrar SIEMPRE — es exactamente lo contrario de
// una suspensión. Lo único que hace es sacarla de TODO lo que habla de plata
// (`clientIsBillable`), que es la única puerta por la que un cobro puede llegarle.
// ── VENCER YA NO ES QUEDARSE POR FUERA: SE VUELVE A AVI FREE (v564) ──────────────────────
// Decisión del PO (2-sep-2026), sobre una promesa PÚBLICA que la app no cumplía. El FAQ de la
// web de venta dice, en «¿Cómo cancelo?»: *«Dejas de pagar el mes siguiente y ya… Tu cuenta no
// se borra — vuelves a AVI FREE y tu historial de entrenamientos sigue ahí.»*
// Hasta v563 eso era FALSO en el segundo tramo: pasados los 7 días de gracia, `canLogin`
// excluía `overdue` y la persona no entraba a NADA — leía «Tu plan venció. Habla con tu coach
// para continuar entrenando» y su historial quedaba del otro lado de la puerta. No volvía a
// AVI FREE: quedaba afuera hasta que el coach la tocara a mano.
// 🔴 Medido el 2-sep contra producción: **1 persona bloqueada por esto hoy** (Yamid Vargas,
//    vencido el 31-jul, 33 días) — precisamente una de las dos bajas que el bloque de v528 ya
//    había nombrado como «llevan 24 días bloqueados, no han vuelto y no han pagado». Y **4 más
//    vencen hoy** (Andrea, Luisa, Carla, Karen): sin esto, el día 10 caen en el mismo hueco.
// 🔒 Esto NO afloja ninguna seguridad, por el mismo argumento ya escrito en v528: `payments`
//    vive en `profile`, que el propio teléfono del asesorado escribe (gotcha F7). El bloqueo
//    nunca fue un candado — era un empujón. Lo que sí es un candado de verdad, `suspended`,
//    NO se toca: el suspendido sigue sin entrar.
// 🔒 Y NO se toca `client.tier`. El nivel que la persona compró se queda escrito tal cual, y el
//    descenso a libre se DERIVA del estado de pago en cada lectura. Regla del proyecto (v551):
//    si un dato tiene una fuente viva, no se guarda una copia congelada de lo que implica —
//    aquí, además, esa copia sería destructiva: al renovar habría que adivinar a qué nivel
//    volver, y nadie sería dueño de restaurarlo.
// ── Lo PREMIUM DE APP que se apaga mientras el plan está vencido ────────────────────────────
// `isFreeClient` sigue significando *«es un usuario del plan libre»* — se usa también en el
// panel del COACH (regenerar rutina auto, tarjeta «pásate a Premium») y ahí un vencido NO es un
// usuario libre: tiene coach y tiene plan, solo que sin pagar. Meterlos en el mismo saco le
// ofrecería «¿quieres un coach real?» a alguien que ya tiene el suyo.
// Por eso el descenso vive en una función APARTE, y solo la usan los candados de lo premium en
// la vista del asesorado.
// 🔓 El CHAT no entra aquí a propósito (`clientHasCoach` intacto): la única salida de este
//    estado es hablar con el coach, y la banda que ve la persona la manda justo ahí. Quitarle
//    el chat sería dejarla dentro pero incomunicada, con un botón que no lleva a ninguna parte.
function premiumLocked(client, now) {
  if (!client) return false;
  if (isFreeClient(client, now)) return true;
  return MS.getStatus(client, now) === 'overdue';
}

// ── RENOVACIONES PENDIENTES (v583) — la nota que le falta a dos cifras del Inicio ──────────
// 🔴 POR QUÉ EXISTE, y es lo contrario de lo que decía la auditoría del 6-sep. Ese informe dijo
// que «Ingresos mes» y «Activos» medían *la cadencia con que el coach teclea los pagos*. Medido
// contra los 26 pagos reales de la nube: **es falso**. Las fechas son reales y espaciadas, cada
// una encadenada con su propio vencimiento (Salomón 3-may → 7-jun → 6-jul → 6-ago, ~30 días).
// Lo que pasa de verdad es un artefacto del CICLO: casi todos renuevan en los primeros días del
// mes, así que dos días de retraso mueven la plata al mes siguiente —junio se ve hundido ($155k
// contra $890k de agosto) porque Andrea y Karen renovaron el 2-jul— y el día 6 de cada mes el
// tablero muestra la caja casi en cero y «Activos» en mínimos **por diseño**, con la mitad de la
// gente en período de gracia. Es un problema de LECTURA, no de cálculo.
// 🔒 Por eso esto NO cambia ninguna definición (decisión del PO, 6-sep): la cifra grande sigue
// siendo la misma y `MS.getStatus` no se toca. Se le pone al lado lo que falta para leerla.
// Solo cuenta `grace` —vencido hace ≤7 días, la ventana en la que el coach todavía llega a
// tiempo (v528)—; un `overdue` de 37 días no es una renovación pendiente, es alguien que se fue,
// y meterlo aquí sería inflar una expectativa de plata que no va a llegar.
// El monto es una ESTIMACIÓN declarada: lo que esa persona pagó la última vez. No hay forma de
// saber cuánto pagará; por eso quien la pinta lo escribe con «≈» y nunca la suma a la caja real.
function coachPendingRenewals(clients, now) {
  const t = now != null ? new Date(now).getTime() : Date.now();
  let count = 0, amount = 0;
  (clients || []).forEach(c => {
    if (!c || !clientIsChargeable(c)) return;
    if (MS.getStatus(c, t) !== 'grace') return;
    count++;
    const pays = (c.payments || []).slice().sort((a, b) => new Date(b.dueDate) - new Date(a.dueDate));
    amount += (parseFloat(pays[0] && pays[0].amount) || 0);
  });
  return { count, amount };
}
// Cuántos están en gracia AHORA (el número que explica un «Activos» bajo). Se deriva de lo
// anterior para que las dos notas no puedan decir cosas distintas.
function coachInGrace(clients, now) { return coachPendingRenewals(clients, now).count; }

const MS = {
  // `now` opcional (default Date.now()) para determinismo en tests/rank — los callers
  // viejos que pasan solo `c` siguen funcionando igual.
  getStatus(c, now) {
    if (c.suspended) return 'inactive';
    // v734 · En su mes de AVI PRO no hay nada que cobrar: ni «Sin pago» ni recordatorios.
    if (proTrialActive(c, now)) return 'trial';
    // Cortesía ANTES que los pagos: si el coach marcó que no le cobra, el estado no se
    // deriva de un historial de pagos que no va a existir nunca. Y va DESPUÉS de
    // `suspended` a propósito: suspender es una decisión de acceso y pesa más.
    if (c.courtesy) return 'courtesy';
    const pays = c.payments || [];
    if (!pays.length) return 'pending';
    const last = pays.reduce((a, b) => new Date(a.dueDate) > new Date(b.dueDate) ? a : b);
    const daysLeft = Math.ceil((new Date(last.dueDate) - (now != null ? new Date(now).getTime() : Date.now())) / 86400000);
    if (daysLeft < -MS_GRACE_DAYS) return 'overdue';
    if (daysLeft < 0) return 'grace';
    if (daysLeft <= 7) return 'expiring';
    return 'active';
  },
  // Días que lleva vencido el plan (0 si está al día). PURA. La usa la banda que lee el
  // asesorado, para no re-derivar la fecha en la vista.
  daysOverdue(c, now) {
    const pays = (c && c.payments) || [];
    if (!pays.length) return 0;
    const last = pays.reduce((a, b) => new Date(a.dueDate) > new Date(b.dueDate) ? a : b);
    const d = Math.ceil((new Date(last.dueDate) - (now != null ? new Date(now).getTime() : Date.now())) / 86400000);
    return d < 0 ? -d : 0;
  },
  // grace = venció hace ≤7 días → SÍ entra, con la banda puesta (ver MS_GRACE_DAYS).
  // pending = asesorado nuevo aún sin pago → SÍ entra (onboarding + tier libre).
  // overdue = SÍ entra, pero DE VUELTA EN AVI FREE (v564, ver bloque de abajo).
  // `courtesy` entra SIEMPRE: es lo contrario de una suspensión (v539).
  // 🔒 inactive (el coach lo pausó a mano) es el ÚNICO que sigue sin entrar. Suspender es una
  //    decisión deliberada de acceso; dejar de pagar no lo es, y ya no se tratan igual.
  canLogin(c) { const s = this.getStatus(c); return s !== 'inactive'; },
  // El color va como TEXTO sobre `bg`, así que aquí manda la regla de lectura de la FASE 3:
  // los tokens crudos (--or/--rd/--yl) son para RELLENAR, y encima de su propio tinte no se
  // leen (medido en claro: «Por vencer» daba 2.62:1, «Vencido» 3.45 y «Sin pago» 1.55, contra
  // el 4.5 que pide WCAG). Van sus variantes legibles. El amarillo no tiene variante propia
  // porque ya había precedente: la clase `.ty` pinta sobre --yll con --t1.
  // Esto se le escapó a la FASE 3 porque el badge lo arma JS (no CSS) y el fixture de la
  // auditoría solo llegaba a pintar el estado «Al día», el único que ya pasaba (--gt).
  badge(s) {
    return ({
      active:   { label: 'Al día',      color: 'var(--gt)',  bg: 'var(--gl)' },
      // Cortesía (v539): azul, no verde. «Al día» dice *pagó y está vigente*; esto dice
      // *no se le cobra*. Dos cosas distintas merecen dos etiquetas distintas, o el coach
      // no puede distinguir de un vistazo a quién sí tiene que cobrarle.
      courtesy: { label: 'Cortesía',    color: 'var(--blt)', bg: 'var(--bll)' },
      trial:    { label: 'Prueba PRO',  color: 'var(--blt)', bg: 'var(--bll)' },
      expiring: { label: 'Por vencer',  color: 'var(--ort)', bg: 'var(--orl)' },
      grace:    { label: 'Por renovar', color: 'var(--ort)', bg: 'var(--orl)' },
      overdue:  { label: 'Vencido',     color: 'var(--rdt)', bg: 'var(--rdl)' },
      pending:  { label: 'Sin pago',    color: 'var(--t1)',  bg: 'var(--yll)' },
      inactive: { label: 'Inactivo',    color: 'var(--t2)',  bg: 'var(--br)' },
      suspended:{ label: 'Suspendido',  color: 'var(--t2)',  bg: 'var(--br)' },
      // v733 · No es un estado de `getStatus` (los pagos no saben del nivel): es la etiqueta que pinta una
      // lista cuando la persona es Libre y no hay nada que cobrarle (`clientIsChargeable`).
      free:     { label: 'Libre',       color: 'var(--t2)',  bg: 'var(--br)' },
    }[s]) || { label: 'Sin pago', color: 'var(--t2)', bg: 'var(--br)' };
  }
};

// ── RECORDATORIO DE RENOVACIÓN — los días ANTES de que venza (v540) ─────────────────────
// Decisión del PO (25-ago): el aviso le llega AL ASESORADO, sin cifras y sin número de cuenta,
// y abre el chat con su coach. *«Que sea un recordatorio de pago sin que sea incómodo.»*
//
// 🔴 LO QUE HABÍA ERA LETRA MUERTA, medido contra la base el 25-ago. `renderPaymentCard` pinta
// una tarjeta de cobro cuando faltan ≤7 días… y solo si hay número de Nequi configurado. En la
// nube ese campo está VACÍO, y aunque estuviera lleno vive en la fila del COACH: la RLS de
// `user_data` deja que cada quien lea SU fila (o las de sus asesorados), así que el teléfono del
// asesorado no puede leerlo NUNCA. Dos puertas cerradas, una detrás de la otra: esa tarjeta no la
// ha visto nadie. Esta banda no depende de ningún dato del coach — la fecha de vencimiento vive
// en el perfil del propio asesorado, que su teléfono sí lee.
//
// 🔒 Quién NO recibe nada, y por qué cada uno:
//   · el coach consigo mismo y quien está en CORTESÍA → `clientIsBillable` (v539);
//   · quien nunca ha pagado (`pending`, sin `payments`) → no hay nada que RE-novar, y pedirle
//     plata a un asesorado nuevo el día que estrena la app es exactamente lo que el PO no quiere;
//   · el suspendido → el coach lo pausó a propósito;
//   · el que ya venció → esa es la banda de GRACIA (v528), que dice otra cosa distinta.
// El aviso vive SOLO en los 3 días previos: antes es ruido y el día 0 lo releva la gracia.
const RENEW_NOTICE_DAYS = 3;
// `now` opcional (determinismo en tests). Devuelve null o `{days, dueTs}`; el TEXTO lo arma la
// vista — el formato de fecha depende del idioma del navegador y aquí no hay DOM ni locale.
function renewalNotice(client, now) {
  if (!client || !clientIsChargeable(client) || client.suspended) return null;
  const pays = (client.payments || []).filter(p => p && p.dueDate);
  if (!pays.length) return null;
  const last = pays.reduce((a, b) => new Date(a.dueDate) > new Date(b.dueDate) ? a : b);
  const dueTs = new Date(last.dueDate).getTime();
  if (!isFinite(dueTs)) return null;                       // fecha ilegible → se calla (no se inventa)
  const nowTs = (now != null ? new Date(now).getTime() : Date.now());
  // MISMA cuenta que `MS.getStatus`, a propósito: dos formas de contar los días que faltan
  // acabarían diciendo «te quedan 3» en una pantalla y «por vencer» en otra el día que no toca.
  const days = Math.ceil((dueTs - nowTs) / 86400000);
  if (days < 0 || days > RENEW_NOTICE_DAYS) return null;
  return { days, dueTs };
}

// ── VER LA PÁGINA PÚBLICA SIN SALIR DE LA CUENTA (v542) ─────────────────────────────────
// Reporte del PO (25-ago): *«hoy aparece un botón de compartir datos de asesorados en la página,
// pero no aparece un link para visitar esa página»*. Tenía razón y es peor de lo que suena: desde
// v523 él puede PUBLICAR tarjetas en la página que abre su link, pero en toda la app **no había
// una sola puerta para verla ni para compartirla** — publicaba a ciegas.
// 🔴 Y aunque hubiera un enlace, tocarlo no le sirve: su sesión está guardada, así que el arranque
// lo mete DERECHO a su panel. Para ver su propia página tendría que cerrar sesión — o sea que la
// única forma de mirar su vitrina era dejar de ser él.
// La solución NO es dibujar una copia de la página dentro de la app (una maqueta se desincroniza
// y acaba mintiendo sobre lo que ve la gente): es abrir LA PÁGINA DE VERDAD con una marca en la
// dirección que le dice al arranque «esta vez no entres a la cuenta». No cierra sesión, no toca
// nada guardado, y vale solo para esa pestaña.
const LANDING_PREVIEW_Q = 'ver=pagina';
// PURA. Estricta a propósito: solo esa marca exacta, para que un parámetro cualquiera (o el hash
// que devuelve Google al conectar la cuenta) no deje a nadie fuera de su sesión por accidente.
function isLandingPreview(search) {
  const s = String(search || '');
  return /(^|[?&])ver=pagina(&|$)/.test(s);
}
// El mensaje con el que el COACH comparte su página. Va en su voz —es él quien lo publica en sus
// historias— y en español colombiano, como todo lo que lee un usuario. El enlace lo pega quien
// llama (`AVI_SHARE_URL` vive en app-4), para que no haya dos definiciones de la dirección.
const LANDING_SHARE_MSG = 'Así entrena mi gente 💪 Mira sus resultados reales y arma tu plan conmigo en AVI:';

// ── QUÉ VERSIÓN TRAE CADA TELÉFONO (v541) ───────────────────────────────────────────────
// Decisión del PO (25-ago), sobre la pregunta que dejó abierta la auditoría de móvil: *«¿se
// instrumenta la versión que trae cada teléfono?»* → sí.
//
// 🔴 EL PROBLEMA, TAL CUAL: hoy la app **solo registra su versión cuando hay un ERROR**
// (`app_errors.build`, v282). Así que después de desplegar un arreglo no hay forma de saber si
// le llegó a alguien — y esa fue exactamente la duda del reporte de Karen: se sospechó del
// Service Worker, se midió, se descartó… y quedó sin respuesta porque **no había dato**. Un
// teléfono sano es hoy invisible; solo se sabe de los que fallan.
//
// Lo que hace falta es un LATIDO: cada vez que alguien abre la app, su fila anota qué versión
// está corriendo y cuándo. Es un dato del dispositivo, así que lo escribe el dispositivo, en su
// propia fila (la vía que ya existe, `sv('ax_c')` → `upsertOwn`), sin tabla nueva ni RLS nueva.
//
// 🔒 Y se escribe LO MENOS POSIBLE, por dos razones que no son estéticas: cada escritura es una
// subida a la nube desde el celular de alguien que puede estar con datos móviles, y `profile` se
// reemplaza ENTERO en cada upsert (v509), así que cuantas menos veces se toque, mejor.
const DEV_STAMP_MAX_AGE_MS = 12 * 3600 * 1000;   // 12 h: dos aperturas al día bastan para saberlo
// Devuelve el sello NUEVO, o null si no hay que escribir nada. `prev` = lo que ya hay guardado.
// PURA: recibe el build y el `now`; no mira `caches`, ni el DOM, ni la hora del sistema.
// ── v575 · EL LATIDO TAMBIÉN DICE SI TIENE LOS AVISOS ACTIVADOS ──────────────────────
// 🔴 POR QUÉ. Medido el 5-sep: las 10 personas con push son las 10 que entrenan esta semana,
// y de las 14 sin push hay **5 que abrieron la app en los últimos 10 días**. O sea que la
// tarjeta que pide el permiso (`renderPushNudge`) las está alcanzando y aun así no lo tienen —
// pero **la app no sabía si dijeron que NO, si lo pospusieron, o si nunca se les preguntó**, y
// sin esa diferencia cualquier arreglo es adivinar. Es la ceguera que dejó el push roto meses
// en julio, aplicada a la otra punta: antes no sabíamos si SALÍA, ahora no sabemos si ENTRA.
// Va dentro del latido que ya existe: no hace falta tabla nueva ni una escritura más.
const DEV_PUSH_ESTADOS = ['granted', 'denied', 'default', 'sin-soporte'];
function deviceStamp(prev, build, ua, now, push) {
  const b = parseInt(build, 10);
  // Sin versión NO se inventa un número ni se deja el anterior: no se escribe (misma regla que
  // `appBuildLabel`, v491 — un rótulo que adivina es peor que no tenerlo).
  if (!(b > 0)) return null;
  const nowTs = (now != null ? new Date(now).getTime() : Date.now());
  const p = (prev && typeof prev === 'object') ? prev : null;
  const prevB = p ? parseInt(p.b, 10) : NaN;
  const prevAt = p && p.at ? Date.parse(p.at) : NaN;
  // Un valor raro no se guarda: este campo se lee para decidir a quién perseguir.
  const est = DEV_PUSH_ESTADOS.indexOf(String(push)) >= 0 ? String(push) : null;
  const prevEst = p && p.push ? String(p.push) : null;
  // 🔒 EL CAMBIO DE PERMISO DISPARA LA ESCRITURA. Sin esto el campo nace CONGELADO: el latido
  //    solo se reescribe al cambiar de versión, así que alguien que activa sus avisos hoy
  //    seguiría figurando como «denied» hasta el próximo despliegue. Es exactamente el defecto
  //    de v551 (una copia que solo se refresca por otro motivo) y no se repite.
  const cambioPush = est !== prevEst;
  // Se escribe si: no había nada · cambió la versión (el dato que de verdad importa) · cambió el
  // permiso de avisos · o el último latido ya envejeció. Un latido viejo no distingue «no ha
  // abierto la app» de «la abrió y no escribimos», y esa diferencia es justo la pregunta del coach.
  const fresco = isFinite(prevAt) && (nowTs - prevAt) < DEV_STAMP_MAX_AGE_MS;
  if (prevB === b && fresco && !cambioPush) return null;
  const out = { b: b, at: new Date(nowTs).toISOString() };
  // El navegador/sistema, RECORTADO: sirve para saber si un fallo es de Android o de iPhone y
  // no hace falta más (y una cadena de 300 caracteres en cada perfil sí se nota).
  const u = String(ua || '').trim();
  if (u) out.ua = u.slice(0, 120);
  if (est) out.push = est;
  return out;
}
// Cómo se lee ese sello en la ficha del coach. `build` = la versión que corre ÉL ahora mismo,
// que es la referencia honesta: «al día» significa «trae lo mismo que yo estoy viendo».
function deviceInfo(dev, build, now) {
  const b = parseInt(build, 10);
  const d = (dev && typeof dev === 'object') ? dev : null;
  const db = d ? parseInt(d.b, 10) : NaN;
  if (!(db > 0)) return { estado: 'sin-dato', version: null, dias: null, texto: 'sin datos todavía' };
  const nowTs = (now != null ? new Date(now).getTime() : Date.now());
  const at = d.at ? Date.parse(d.at) : NaN;
  const dias = isFinite(at) ? Math.floor((nowTs - at) / 86400000) : null;
  const cuando = dias === null ? '' : (dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : 'hace ' + dias + ' días');
  // Atrasado solo si HAY con qué comparar: sin saber la versión propia no se acusa a nadie.
  const estado = (b > 0 && db < b) ? 'atrasada' : (b > 0 ? 'al-dia' : 'sin-referencia');
  // v575 · El permiso de avisos, tal como lo reportó su teléfono la última vez. `null` = no lo
  // sabemos todavía, y eso NO es lo mismo que «no los tiene»: quien abrió la app antes de v575
  // no lo trae. Se dice «no sé», no se rellena con una suposición.
  const push = DEV_PUSH_ESTADOS.indexOf(String(d.push)) >= 0 ? String(d.push) : null;
  return { estado, version: db, dias, texto: 'versión ' + db + (cuando ? ' · ' + cuando : ''),
           ua: (d.ua || ''), push,
           pushTexto: push === 'granted' ? 'avisos activados'
             : push === 'denied' ? 'avisos BLOQUEADOS'
             : push === 'default' ? 'no ha activado los avisos'
             : push === 'sin-soporte' ? 'su teléfono no admite avisos'
             : '' };
}
// El resumen que responde «¿llegó el arreglo?» de un vistazo, sin abrir 22 fichas.
function coachBuildReport(clients, build, now) {
  const b = parseInt(build, 10);
  const out = { build: b > 0 ? b : null, alDia: [], atrasados: [], sinDato: [] };
  (clients || []).forEach(c => {
    if (!c || isSelfClient(c)) return;                  // el coach ve su propia versión en su barra
    const i = deviceInfo(c.dev, b, now);
    const fila = { id: c.id, name: c.name || '', version: i.version, dias: i.dias };
    if (i.estado === 'sin-dato') out.sinDato.push(fila);
    else if (i.estado === 'atrasada') out.atrasados.push(fila);
    else out.alDia.push(fila);
  });
  // Determinista: el panel del coach se repinta cada 15 s y una lista que salta es inservible.
  const ord = (x, y) => String(x.name).localeCompare(String(y.name), 'es');
  out.alDia.sort(ord); out.atrasados.sort(ord); out.sinDato.sort(ord);
  return out;
}

// ── Orden inteligente de asesorados (mejora 7 del estudio, 2026-07-11) — puro/testeable ──
// El coach con 20+ asesorados no puede escanear una lista plana. Esta función ordena por
// QUIÉN NECESITA ATENCIÓN, usando SOLO señales que ya existen en los datos. Devuelve un
// tier (0 = más urgente) + sev (desempate dentro del tier) + reason/label para el chip.
// El orden final (en renderClients) es: tier asc → sev desc → nombre asc — DETERMINISTA,
// para que el poll de 15s del coach no reordene la lista "en vivo" (el desempate por nombre
// es el candado contra el salto). NADA de DOM/colores aquí: el color lo pone la vista.
// Prioridades: dolor → vencido → 💬 mensaje sin leer → 🙋 pidió coach → por vencer →
// inactivo → al día → suspendido (siempre el fondo).
//
// FIRMA ADITIVA (v360): `opts = { msgs:[...], lastReadTs:number|null }` es OPCIONAL y trae el
// estado de conversación de ESTE asesorado. Sin opts el resultado es idéntico al de v317 (la
// vista y los callers viejos siguen funcionando). PURO: nada de localStorage/DB aquí — el
// estado de lectura entra por opts (lo arma la vista desde DB.msgs + ax_msgreads).
function clientAttentionRank(c, history, now, opts) {
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  c = c || {};
  opts = opts || {};
  // SUSPENDIDO primero: el coach lo pausó a propósito → tier 7, el FONDO (debajo incluso de
  // los sanos al día), SIN chip de atención. (Sin este corte un suspendido "no entrena" →
  // caería en inactivo y rankearía por encima de los sanos; con dolor hasta saltaría al tope.
  // Aviso Lucas v317. Un suspendido con mensaje sin leer TAMPOCO sube: el corte va primero.)
  if (c.suspended) return { tier: 7, sev: 0, reason: 'ok', label: '' };
  // 0) Dolor vigente: lo más urgente (nivel 3 = "no puedo" pesa más que leve).
  const pains = painCareActive(c.painCare, nowTs);
  if (pains.length) {
    const maxLvl = pains.reduce((m, p) => Math.max(m, p.level || 1), 1);
    return { tier: 0, sev: maxLvl, reason: 'pain',
             label: maxLvl >= 3 ? '🤕 Dolor le impide entrenar' : '🤕 Reportó dolor' };
  }
  // 1) Plan vencido (determinista con now).
  const st = MS.getStatus(c, nowTs);
  if (st === 'overdue')  return { tier: 1, sev: 0, reason: 'overdue',  label: '⛔ Plan vencido' };
  // 1-bis) EN GRACIA (v528). Va en el MISMO tier que el vencido y por encima de él en `sev`,
  // porque es donde el coach todavía llega a tiempo: la persona sigue entrenando y está a un
  // mensaje de renovar. Sin esto, ablandar el bloqueo la habría hecho DESAPARECER de la lista de
  // atención durante los 7 días que más importan — el defecto lo cazó el test del tier 1/2 al
  // caer, no yo. `sev` = días vencidos, para que el que lleva 6 salga antes que el que lleva 1.
  if (st === 'grace')    return { tier: 1, sev: MS.daysOverdue(c, nowTs), reason: 'grace', label: '🟠 Por renovar' };
  // 2) 💬 MENSAJE SIN LEER del asesorado — la señal #1 que el coach espera (aviso Lucas v317).
  //    Va ENCIMA del lead a propósito: un lead recién llegado también escribió al chat
  //    (requestCoach empuja un mensaje) → entra aquí hasta que el coach lo lea, y DESPUÉS
  //    persiste en el tier 3 hasta convertirlo. Unread = mensaje del asesorado (from !=='coach')
  //    con fecha VÁLIDA posterior a lastReadTs (null = nunca leyó → todo cuenta). sev = ms desde
  //    el unread MÁS VIEJO → quien más lleva esperando respuesta, primero. NO inventamos fechas:
  //    un mensaje sin fecha parseable NO cuenta (lección del bug v359, fallback = época/0).
  const msgs = opts.msgs;
  if (Array.isArray(msgs) && msgs.length) {
    const readTs = (opts.lastReadTs != null && isFinite(opts.lastReadTs)) ? opts.lastReadTs : 0;
    let oldestUnread = Infinity;
    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i];
      if (!m || m.from === 'coach') continue;
      const t = Date.parse(m.date);
      if (!isFinite(t)) continue;                 // sin fecha válida → no cuenta (no inventamos)
      if (t > readTs && t < oldestUnread) oldestUnread = t;
    }
    if (oldestUnread !== Infinity) {
      return { tier: 2, sev: Math.max(0, nowTs - oldestUnread), reason: 'unread',
               label: '💬 Mensaje sin responder' };
    }
  }
  // 3) 🙋 PIDIÓ COACH — lead libre que quiere coach = conversión a Premium enterrada. sev = días
  //    desde wantsCoachAt (el más antiguo primero). Sin wantsCoachAt VÁLIDO → sev 0, al FINAL del
  //    tier: JAMÁS inventar una fecha para adelantarlo (lección del bug v359).
  if (leadPending(c, opts.leadsDone)) {
    const at = c.wantsCoachAt != null ? Date.parse(c.wantsCoachAt) : NaN;
    if (isFinite(at)) {
      const d = Math.max(0, Math.floor((nowTs - at) / MS_DAY));
      return { tier: 3, sev: d, reason: 'lead',
               label: d === 0 ? '🙋 Pidió coach hoy' : `🙋 Pidió coach hace ${d}d` };
    }
    return { tier: 3, sev: 0, reason: 'lead', label: '🙋 Pidió coach' };
  }
  // 4) Plan por vencer.
  if (st === 'expiring') return { tier: 4, sev: 0, reason: 'expiring', label: '⏳ Plan por vencer' };
  // 5) Inactividad. Distinguimos "entrenaba y paró" de "nunca estrenó":
  //    - dejó de entrenar (≥7 días, tenía historial) → churn real, lo más accionable.
  //    - nunca estrenó → SOLO si ya lleva ≥7 días como asesorado Y tiene rutinas asignadas
  //      (si no tiene rutinas, el trabajo del coach es asignarlas y eso ya lo grita el
  //      estado "Sin rutinas" de la tarjeta; y ≥7 días evita marcar a un registro de hoy).
  const dsls = daysSinceLastSession((history && history[c.id]) || [], nowTs);
  const tenureDays = c.createdAt ? Math.floor((nowTs - Date.parse(c.createdAt)) / MS_DAY) : Infinity;
  if (dsls === Infinity) {
    if (tenureDays >= 7 && (c.routines || []).length) {
      return { tier: 5, sev: 9999, reason: 'nostart', label: '🚩 Aún no estrena' };
    }
  } else if (dsls >= 7) {
    // Ícono 📉 (no 💤): el pill de estado del día ya usa 💤 para "Descanso hoy" — dos lunas
    // pegadas confundían descanso planificado con abandono real (aviso Lucas v317).
    return { tier: 5, sev: dsls, reason: 'idle', label: `📉 ${dsls} días sin entrenar` };
  }
  // 6) Al día: sin chip de atención.
  return { tier: 6, sev: 0, reason: 'ok', label: '' };
}
// Ordena una copia de la lista de asesorados por atención (no muta el arreglo original —
// DB.clients lo comparten home y otras vistas). Estable/determinista.
// `optsById` (v360) es OPCIONAL: mapa { clientId: {msgs, lastReadTs} } con el estado de
// conversación por asesorado. Sin él, el orden es idéntico al de v317.
function sortClientsByAttention(clients, history, now, optsById) {
  optsById = optsById || {};
  return (clients || []).map(c => ({ c, r: clientAttentionRank(c, history, now, optsById[c && c.id]) }))
    .sort((a, b) => (a.r.tier - b.r.tier) || (b.r.sev - a.r.sev)
                    || String(a.c.name || '').localeCompare(String(b.c.name || ''), 'es'));
}

// ── Formato de métricas y duración (presentación, sin DOM) ──
function fmtMetric(v, unit) {
  const n = unit === 'kg' ? Math.round(v * 10) / 10 : Math.round(v);
  const u = unit === 'kg' ? ' kg' : unit === 'reps' ? ' reps' : unit === 's' ? ' s' : unit === 'min' ? ' min' : unit === 'rondas' ? ' rondas' : ' ' + (unit || '');
  return n + u;
}
// ── v628 · LOS MILES SE ESCRIBEN IGUAL EN TODOS LOS TELÉFONOS ─────────────────────────────
// `toLocaleString()` sin idioma pinta lo que diga el TELÉFONO: «3.400» en uno en español, «3,400»
// en uno en inglés y «3400» en un WebView sin datos de idioma (así salía en el banco). La misma
// cifra no puede verse de tres formas en la misma app. Español de Colombia, escrito a mano —sin
// depender de ICU, la misma razón por la que las fechas de v624 se arman sin
// `toLocaleDateString`—: punto de miles, coma decimal, máximo un decimal. PURA.
function fmtMiles(n) {
  const x = Number(n);
  if (!isFinite(x)) return '0';
  const r = Math.round(Math.abs(x) * 10) / 10;
  const partes = String(r).split('.');
  const ent = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (x < 0 && r !== 0 ? '-' : '') + ent + (partes[1] ? ',' + partes[1] : '');
}
// ── v629 · LA ETIQUETA DE UN PUNTO VA DEL LADO DONDE NO PASA LA LÍNEA ──────────────────────
// La gráfica de progresión ponía el valor SIEMPRE encima del punto (y el más alto, debajo): en
// cuanto la curva sube, la etiqueta del primer punto queda montada sobre la línea que arranca
// de él, y la del último, volteada hacia abajo, sobre la línea que le llega. La regla: un punto
// que es VALLE (todos sus vecinos valen más) lleva la etiqueta debajo; cualquier otro, encima.
// Recibe los VALORES, no las coordenadas de pantalla. PURA.
function chartLabelBelow(vals, i) {
  const v = Number(vals[i]);
  const vec = [vals[i - 1], vals[i + 1]].filter(x => x !== undefined && isFinite(Number(x))).map(Number);
  return vec.length > 0 && vec.every(x => x > v);
}
// ── v640 · EL NOMBRE DEL COACH TIENE QUE LLEGAR AL TELÉFONO DEL ASESORADO ────────────────────
// Reporte del PO (18-sep): puso su nombre en Ajustes y las imágenes que comparten sus asesorados
// seguían diciendo «Entreno con Mi Coach». El nombre vive en la fila del COACH (`coach_settings`)
// y la RLS es por dueño: el teléfono del asesorado NO puede leerla — la misma pared que dejó
// muerta la tarjeta de Nequi (v540). La salida es que el coach lo ESCRIBA en la ficha de cada
// asesorado (`coachName`), que su teléfono sí lee. PURA: marca los que cambian y dice cuáles.
// 🔒 El «Mi Coach» de fábrica NO se estampa: sería escribir en 20 fichas un nombre que no es de
//    nadie. Y la fila del propio coach (SELF_CLIENT_ID) queda fuera: su teléfono ya lo sabe.
function coachNameStamp(clients, name) {
  const nm = String(name || '').trim();
  if (!nm || nm === 'Mi Coach') return [];
  const cambiados = [];
  (clients || []).forEach(c => {
    if (!c || !c.id || c.id === SELF_CLIENT_ID) return;
    if (c.coachName !== nm) { c.coachName = nm; cambiados.push(c.id); }
  });
  return cambiados;
}
function fmtDuration(sec) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), mm = m % 60;
  return mm ? `${h} h ${mm} min` : `${h} h`;
}

// ── v624 · LA IMAGEN DE UN ENTRENO YA GUARDADO ───────────────────────────────────────────────
// Reporte del PO: la imagen para compartir solo existía en la pantalla de cierre, y «si de
// casualidad oprimes Continuar ya perdiste la opción» — el entreno queda guardado y su imagen no
// se puede volver a sacar. Es la clase de v613: el derecho no caduca, la PUERTA sí.
// Arma los mismos datos que la pantalla de cierre a partir de una sesión del historial. PURA.
// 🔒 LO QUE NO SE GUARDÓ NO SE PINTA: medido sobre las 482 sesiones reales (16-sep), la duración
//    y las calorías están en el 75% (88% en las de este mes) y los récords en el 41% — las de
//    mayo y junio son anteriores a esos campos. Una tarjeta que rellene esos huecos con un número
//    inventado es la mentira de v437; con menos fichas se ve igual de bien (la fila las centra).
// 🔒 La fecha se arma a mano y no con `toLocaleDateString`: en WebViews sin ICU completo lanza
//    RangeError (gotcha ya pagado en la pantalla de cierre).
const SHARE_DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const SHARE_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
// v637 · un día guardado como clave «2026-09-18» se pintaba TAL CUAL en la ficha del coach.
// Se escribe «Viernes, 18 de septiembre». 🔴 Se parte la cadena a mano: `new Date('2026-09-18')`
// la toma como medianoche UTC, que en Colombia es el día ANTERIOR. Sin clave válida, se devuelve
// lo que llegó (nunca un «Invalid Date»). PURA.
function fechaDiaTexto(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  if (!m) return String(ymd || '');
  const d = new Date(+m[1], +m[2] - 1, +m[3]);
  if (d.getMonth() !== +m[2] - 1) return String(ymd);
  const dia = SHARE_DIAS[d.getDay()];
  return dia.charAt(0).toUpperCase() + dia.slice(1) + ', ' + d.getDate() + ' de ' + SHARE_MESES[d.getMonth()];
}
function sessionShareData(session, client) {
  const s = session || {};
  if (!s.date) return null;                       // sin fecha no hay sesión que contar
  const t = Date.parse(s.date);
  if (!isFinite(t)) return null;
  const d = new Date(t);
  const fecha = SHARE_DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + SHARE_MESES[d.getMonth()];
  const full = ((client && client.name) || '').trim();
  const chips = [];
  if (s.durationSec > 0) chips.push(['Duración', fmtDuration(s.durationSec)]);
  if (s.kcal > 0) chips.push(['Calorías', s.kcal + ' kcal']);
  chips.push(['Series', (s.doneSets || 0) + '/' + (s.totalSets || 0)]);
  if (s.totalVol > 0) chips.push(['Volumen', fmtMiles(s.totalVol) + ' kg']);
  const prs = (Array.isArray(s.prs) ? s.prs : []).slice(0, 3).map(pr => ({
    name: pr.name, id: pr.id, val: pr.val != null ? pr.val : pr.kg, unit: pr.unit || 'kg', reps: pr.reps,
    isNew: !!pr.isNew,
  }));
  return { name: full.split(' ')[0] || '', fullName: full, rname: s.routineName || '', fecha, chips, prs };
}

// ── Titular de la pantalla de cierre (v579) ──
// Desde v579 esa pantalla también la ve quien cierra TEMPRANO, así que el titular tiene que
// cuadrar con las cifras que van justo debajo: «¡Lo lograste!» encima de «Series 6/12» es la
// mentira de v437 con otra cara (el número cambia y el rótulo se queda). Con la sesión completa
// el texto es EXACTAMENTE el de siempre — sin nombre incluido.
function wfTitle(name, partial) {
  const n = String(name == null ? '' : name).trim();
  if (partial) return n ? `¡Bien hecho, ${n}!` : '¡Bien hecho!';
  return n ? `¡Lo lograste, ${n}!` : '¡Lo lograste!';
}

// ── Calificación de sesión "¿cómo te sentiste?" (1–5 → emoji/etiqueta) ──
const WF_FEELINGS = [{ v: 1, e: '😫', l: 'Muy duro' }, { v: 2, e: '😕', l: 'Pesado' }, { v: 3, e: '😐', l: 'Normal' }, { v: 4, e: '🙂', l: 'Bien' }, { v: 5, e: '😄', l: 'Excelente' }];
function feelingEmoji(n) { const f = WF_FEELINGS.find(x => x.v === n); return f ? f.e : ''; }
function feelingLabel(n) { const f = WF_FEELINGS.find(x => x.v === n); return f ? f.l : ''; }

// ── Objetivo del plan nutricional: usa nut.goal si está fijado; si no, lo infiere
// del texto (planes guardados antes del campo). Devuelve null si no hay pista. ──
const _NUT_GOALS = ['volumen', 'definicion', 'cutting', 'mantenimiento', 'recomposicion'];
function inferNutGoal(nut) {
  if (!nut) return null;
  if (nut.goal && _NUT_GOALS.indexOf(nut.goal) !== -1) return nut.goal;
  const t = ((nut.plan || '') + ' ' + (nut.avoid || '')).toLowerCase();
  // «recomposición» va ANTES que mantenimiento: su texto habla de mantener las calorías y
  // caería en el cubo equivocado, que es justo el que NIEGA lo que es una recomposición.
  if (/recomposici/.test(t)) return 'recomposicion';
  if (/cutting/.test(t)) return 'cutting';
  if (/definici|definir/.test(t)) return 'definicion';
  if (/super[áa]vit|volumen|ganar m[áa]sa|masa muscular|ganancia/.test(t)) return 'volumen';
  if (/d[ée]ficit|perder grasa|p[ée]rdida de grasa|bajar de peso/.test(t)) return 'cutting';
  if (/mantener|mantenimiento|balance cal/.test(t)) return 'mantenimiento';
  return null;
}

// ── El objetivo del PLAN que le corresponde al objetivo del ASESORADO. Fuente ÚNICA: la usa
// «✨ Generar» para ROTULAR lo que acaba de calcular y la habitación de nutrición para explicar
// el «por qué» de la estimación automática (antes era un mapa suelto en app-5). ──
const NUT_GOAL_BY_CLIENT = {
  'Perder grasa': 'cutting',
  'Ganar músculo': 'volumen',
  'Fuerza': 'volumen',
  'Recomposición': 'recomposicion',
  'Resistencia': 'mantenimiento',
};
// `client` es opcional y sirve para dos cosas, las dos del dictamen de Andrés Hyp:
//  (1) si es menor de edad y su objetivo implicaría déficit, el rótulo dice MANTENIMIENTO —
//      porque eso es lo que el motor le entrega (ver `nutritionEstimate`). Cambiar el número y
//      dejar el rótulo viejo es el defecto de v437.
//  (2) «Recomposición» en un menor de peso normal NO es un objetivo: no tiene nada que
//      recomponer, y el texto de una recomposición es lenguaje de composición corporal, que es
//      exactamente lo que no debe leer una niña de 15 años. Se le habla de salud general.
function nutGoalForClient(goal, client, weightKg) {
  return nutMinorSafeGoal(NUT_GOAL_BY_CLIENT[goal] || 'mantenimiento', client, weightKg);
}

// 🔴 EL CANDADO DE MENORES VIVE AQUÍ, en un solo sitio, porque hay DOS caminos por los que se
// elige qué explicación lee el asesorado y el candado solo estaba en uno: cuando el coach TIENE
// un plan guardado, el rótulo salía de `inferNutGoal(nut)`, que ni siquiera recibe al cliente
// (`app-5-salud.js`, la habitación de nutrición). Hallazgo de Sofía al auditar v449 antes de
// publicarla: con un toque del botón «Recomposición 🔄» sobre el plan de una niña de 15 años, la
// app le explicaba «que cambie de qué está hecho ese peso: menos grasa y más músculo» — el
// lenguaje de composición corporal que el dictamen prohíbe justamente en lo que ella lee.
// La regla: el candado va donde se ELIGE EL TEXTO, no donde se infiere el objetivo.
const NUT_GOALS_COMPOSICION = ['cutting', 'definicion', 'recomposicion'];
function nutMinorSafeGoal(goalKey, client, weightKg) {
  if (!goalKey) return goalKey;
  if (!(client && isMenor(client))) return goalKey;
  if (NUT_GOALS_COMPOSICION.indexOf(goalKey) !== -1) return 'mantenimiento';
  // Y «volumen» tampoco, cuando la banda le acaba de quitar el superávit por IMC (REGLA 3): la
  // explicación «superávit calórico limpio para ganar masa» encima de un plan que ya NO lleva
  // superávit es el defecto de v437 en la única superficie que ella lee de verdad. Sin sobrepeso
  // se queda como está: un adolescente delgado que quiere músculo sí hace volumen (Andrés, §1.5).
  if (goalKey === 'volumen' && nutMinorBmiOver(client, weightKg)) return 'mantenimiento';
  return goalKey;
}
// El rótulo de un plan YA GUARDADO por el coach. Es la ruta hermana de `nutGoalForClient` (que
// sirve a la estimación automática) y pasa por el MISMO candado.
function nutWhyKey(nut, client, weightKg) {
  return nutMinorSafeGoal(inferNutGoal(nut), client, weightKg);
}

// ── 🔴 LO QUE EL PLAN DICE DE SÍ MISMO Y LO QUE LE AFIRMAMOS A ELLA SON DOS PREGUNTAS DISTINTAS ──
// `nutWhyKey` devuelve el rótulo DECLARADO, y tiene que seguir haciéndolo: es lo que los dos
// detectores comparan contra los números para avisarle al coach (el aviso del editor y
// `nutPlanReview`). **Si la corrección viviera dentro de `nutWhyKey`, el rótulo llegaría ya
// arreglado a los detectores y `rotulo_miente` no saltaría NUNCA** — sería apagar la alarma en vez
// del incendio, y encima el coach se quedaría sin enterarse de que su plantilla quedó mal.
//
// Esta función contesta la OTRA pregunta: qué texto se le PINTA a ella. Y la regla es una sola:
// **la app no le afirma una dirección calórica que sus propios números contradicen.**
// Medido en producción el 2026-08-21: **2 de 10 planes**. Karen (28) leía «estás comiendo en
// balance: lo que gastas» encima de un déficit REAL de 500 kcal —su plan es correcto, el rótulo se
// quedó de una plantilla vieja— y Salomón al revés, ganando músculo mientras leía «balance».
// Es la clase de v437 y v486, en la superficie que faltaba: la pantalla de la persona.
//
// Con la contradicción detectada, el texto sale de lo que los números HACEN, no de la etiqueta que
// quedó escrita: es lo que ella de verdad come, y es la misma doctrina de v435 («el titular se
// DERIVA de sus componentes, nunca se guarda aparte») aplicada al rótulo.
// ⚠️ EL GASTO SE CALCULA AQUÍ DENTRO, no se recibe. La primera versión lo pedía por parámetro y el
// llamador le pasaba `nutBaseFor(...).tdee` — que **no existe**: `nutBaseFor` devuelve
// `{origen,kcalObj,macros,kcalEscrito,desfase}` y el gasto vive en `nutritionEstimate`. El arreglo
// quedó INERTE y no lo cazó ningún test: lo cazó medirlo contra las filas reales. Calculándolo
// dentro, el llamador no puede equivocarse. `tdeeOverride` existe solo para los tests.
// Sin gasto calculable (falta sexo, talla o edad) se devuelve el declarado — no se adivina.
const NUT_DIR_GOAL = { deficit: 'cutting', superavit: 'volumen', balance: 'mantenimiento' };
function nutWhyKeyShown(nut, client, weightKg, tdeeOverride) {
  const declarado = nutWhyKey(nut, client, weightKg);
  let tdee = tdeeOverride;
  if (!tdee && typeof nutritionEstimate === 'function') {
    const est = nutritionEstimate(client, weightKg);
    tdee = est && est.tdee;
  }
  if (!tdee) return declarado;
  // Contra lo que se SIRVE, no contra el titular escrito: desde v485 pueden no ser el mismo número.
  const srv = (typeof nutBaseFor === 'function') ? nutBaseFor(client, nut, weightKg) : null;
  const kcal = (srv && srv.kcalObj) || (nut && nut.kcal);
  const mm = nutGoalMismatch(declarado, kcal, tdee, client);
  if (!mm) return declarado;
  return nutMinorSafeGoal(NUT_DIR_GOAL[mm.real] || declarado, client, weightKg);
}

// ── ¿El RÓTULO del plan contradice sus propios números? Un plan rotulado «mantenimiento» que
// entrega 500 kcal MENOS de lo que la persona gasta le explica al asesorado que «está comiendo
// en balance: lo que gastas» encima de un déficit. Devuelve null si concuerdan, o
// {dice, real} con la dirección que anuncia el rótulo y la que hacen los números.
// Tolerancia ±5% del gasto: redondeos y ciclado calórico no son una contradicción. ──
// La dirección calórica de una RECOMPOSICIÓN es 0 (Andrés Hyp, punto 2 del dictamen): el ±200
// desaparece dentro del error de la propia estimación. Lo que la dirige es la proteína alta.
const NUT_GOAL_DIR = { cutting: 'deficit', definicion: 'deficit', volumen: 'superavit', mantenimiento: 'balance', recomposicion: 'balance' };
const NUT_DIR_TOL = 0.05;
function nutKcalDirection(kcal, tdee) {
  const k = parseFloat(kcal), t = parseFloat(tdee);
  if (!k || !t) return null;
  if (k < t * (1 - NUT_DIR_TOL)) return 'deficit';
  if (k > t * (1 + NUT_DIR_TOL)) return 'superavit';
  return 'balance';
}
// `client` es opcional y sirve para UNA cosa: a un MENOR la app le impone un número dentro de una
// FRANJA (gasto ×1,05 a ×1,10), y esa franja entera cabe dentro de la tolerancia del detector —los
// dos márgenes son del mismo tamaño—. Sin esto, la app marca como «su rótulo se contradice» el
// número que ella misma acaba de elegir: primero por 3 kcal cuando llegó el piso (v485), y después
// el volumen legítimo de un adolescente delgado cuando llegó el techo (v493). Un detector que
// marca lo que el propio sistema hace a propósito enseña a ignorarlo.
function nutGoalMismatch(nutGoal, kcal, tdee, client) {
  const dice = NUT_GOAL_DIR[nutGoal];
  if (!dice) return null;                       // sin rótulo legible no hay contradicción que marcar
  // 🔴 Y desde la banda, el margen del piso ya no es un PUNTO sino una FRANJA — el mismo choque de
  // v485, una talla más grande. La app le impone al menor un número entre gasto ×1,05 y ×1,10, y
  // esa franja entera cabe DENTRO de la tolerancia del detector (±5%): con el techo puesto, un
  // adolescente delgado en volumen legítimo caía en «balance» y su ficha marcaba «el rótulo
  // miente» por un superávit que la app le acababa de recortar A PROPÓSITO. Dentro de la franja el
  // número lo elige el sistema, no el rótulo: no hay nada que corregirle al coach.
  // 🗑️ Aquí vivía además `ref = tdee × 1,05` para los menores (v485). Se BORRÓ al llegar la franja
  // y no por gusto: su sabotaje salió VERDE. La franja cubre el caso que aquel `ref` existía para
  // cubrir (el piso exacto) y los dos únicos llamadores le entregan siempre un número de dentro
  // —la ficha pasa lo SERVIDO y el editor corta antes con su propio aviso—, así que era una
  // segunda definición de «el punto de referencia de un menor» esperando a discrepar de esta.
  if (client && isMenor(client) && tdee > 0 && kcal > 0
    && kcal >= Math.round(tdee * NUT_MENOR_PISO_MARGEN)
    && kcal <= Math.round(tdee * NUT_MENOR_TECHO_MARGEN) + NUT_MENOR_GRANO) return null;
  const real = nutKcalDirection(kcal, tdee);
  if (!real) return null;                       // sin gasto (faltan datos del cuerpo) no se opina
  return real === dice ? null : { dice, real };
}

// ══════════════════════════════════════════════════════════════════════
// VALORACIÓN NUTRICIONAL / COMPOSICIÓN (panel del coach)
// ──────────────────────────────────────────────────────────────────────
// Fórmulas estándar, SIN DOM ni DB. Antes vivían sueltas dentro del render
// de la valoración (~150 líneas) sin tests. Todas toleran datos faltantes
// devolviendo null (TMB/TDEE/macros) o el caso por defecto, para que el
// render decida qué mostrar. getRctLabel es el hermano de getIccLabel.

// TMB — gasto basal por Mifflin-St Jeor. Requiere peso, altura, edad y sexo;
// si falta alguno → null (no se puede estimar). Redondeado a entero (kcal/día).
// 🔴 MENORES DE 18: Mifflin-St Jeor NO está validado por debajo de esa edad — no incluye el
// costo energético del crecimiento y SUBESTIMA. Medido en una asesorada real (F, 15 años, 52 kg,
// 161 cm): Mifflin da 1.290 kcal de basal y Schofield 1.389, y con su factor de actividad eso son
// ~136 kcal/día que la app le estaba quitando **a una niña en crecimiento**, bajo un rótulo que
// decía «mantenimiento». Para 10-18 años se usa **Schofield (FAO/OMS/UNU, 1985)**, que es la
// ecuación de referencia en esa franja. Veredicto de Andrés Hyp, 2026-08-05.
const TMB_MENOR_EDAD = 18;
function calcTMB(weightKg, heightCm, age, sex) {
  const w = parseFloat(weightKg), h = parseFloat(heightCm), a = parseInt(age);
  if (!w || !h || !a || !sex) return null;
  if (a < TMB_MENOR_EDAD) {
    // Schofield 10-18 años (por peso). Debajo de 10 usa la banda 3-10, por si acaso.
    const b = a >= 10
      ? (sex === 'M' ? 17.686 * w + 658.2 : 13.384 * w + 692.6)
      : (sex === 'M' ? 22.706 * w + 504.3 : 20.315 * w + 485.9);
    return Math.round(b);
  }
  const base = 10 * w + 6.25 * h - 5 * a;
  return Math.round(sex === 'M' ? base + 5 : base - 161);
}
// ¿Es menor de edad? Una sola definición para todo el motor.
function isMenor(client) {
  const a = parseInt(client && client.age);
  return Number.isFinite(a) && a > 0 && a < TMB_MENOR_EDAD;
}

// ── ¿EL IMC DE UN MENOR LO PONE EN SOBREPESO PARA SU EDAD Y SU SEXO? ──────────────────────
// En un adulto «sobrepeso» es un número quieto (IMC 25). Entre los 5 y los 19 años NO lo es: el
// corte se mueve con la edad y con el sexo, y compararlo contra 25 no es ser estricto, es medir
// otra cosa. A los 16 años el corte de una mujer son 24,3 y el de un hombre 23,9; a los 11 son
// 20,3 y 19,5.
// Tabla: OMS, *Growth reference data for 5-19 years* (2007), indicador **BMI-for-age**, columna
// **+1 DE** de las tablas de puntuación z (`bmi-girls-z-who-2007-exp.xlsx` y
// `bmi-boys-z-who-2007-exp.xlsx`, descargadas de who.int el 2026-08-18). En esa referencia la OMS
// define **sobrepeso > +1 DE** y obesidad > +2 DE.
// La app solo guarda la edad en AÑOS, así que de cada año se toma el mes CENTRAL (edad × 12 + 6):
// ni el corte más estricto del año ni el más laxo, el de la mitad del año que la persona declara.
// Debajo de 5 años manda otra referencia (OMS 0-5, donde sobrepeso es > +2 DE) y aquí NO se
// extrapola: devuelve null, y quien pregunte se queda sin recorte por IMC en vez de con uno
// inventado. Igual sin sexo declarado (el corte es distinto por sexo: no hay tabla neutra).
const WHO_BMI_SD1 = {
  F: { 5: 16.923, 6: 17.131, 7: 17.488, 8: 18.012, 9: 18.666, 10: 19.429, 11: 20.320, 12: 21.305, 13: 22.279, 14: 23.145, 15: 23.832, 16: 24.324, 17: 24.649 },
  M: { 5: 16.676, 6: 16.888, 7: 17.231, 8: 17.663, 9: 18.179, 10: 18.808, 11: 19.542, 12: 20.375, 13: 21.298, 14: 22.235, 15: 23.116, 16: 23.910, 17: 24.603 },
};
function nutMinorBmiOver(client, weightKg) {
  if (!client || !isMenor(client)) return null;
  const sx = client.sex === 'M' || client.sex === 'F' ? client.sex : null;
  if (!sx) return null;
  const corte = WHO_BMI_SD1[sx][parseInt(client.age)];
  if (corte == null) return null;
  const bmi = bmiFrom(weightKg != null && weightKg !== '' ? weightKg : client.weight, client.height);
  if (bmi == null) return null;
  return bmi > corte;
}

// 🔴 El nombre de la ecuación que DE VERDAD se usó, derivado de la misma pregunta que hace
// `calcTMB`. Estaba escrito a mano en tres pantallas y v448 cambió el cálculo sin tocar el texto:
// desde entonces la app le decía «fórmula Mifflin-St Jeor» a una asesorada de 16 años — que es
// justo la ecuación que el dictamen prohibió usarle por no estar validada bajo 18. Un rótulo que
// nombra el método tiene que salir del método, no de la memoria de quien escribió el HTML.
function tmbFormulaName(client) {
  return isMenor(client) ? 'Schofield (FAO/OMS/UNU)' : 'Mifflin-St Jeor';
}

// TDEE — gasto total = TMB × factor de actividad. Sin TMB → null.
function calcTDEE(tmb, activityFactor) {
  if (!tmb) return null;
  const af = parseFloat(activityFactor) || 1.55;
  return Math.round(tmb * af);
}

// Etiqueta de riesgo por relación cintura-talla (RCT = cintura/estatura).
// Mismos cortes que ya usaba el render. Color = token CSS.
function getRctLabel(v) {
  if (v < 0.40) return { label: 'Muy delgado/a', color: 'var(--bl)' };
  if (v < 0.50) return { label: 'Óptimo', color: 'var(--g2)' };
  if (v < 0.60) return { label: 'Riesgo moderado', color: 'var(--yl)' };
  return { label: 'Riesgo elevado', color: 'var(--rd)' };
}

// Mensaje educativo según objetivo + RCT (cintura/talla). rct null = sin medida.
// El foco es enseñar que la composición/cintura pesa más que la balanza.
function getGoalMsg(goal, rct) {
  const rctOk = !rct || rct < 0.50;
  if (goal && (goal.includes('músculo') || goal.includes('Ganar'))) {
    return rctOk
      ? '💪 Tu composición es favorable para ganar músculo. Enfócate en el progreso de carga, no en la balanza.'
      : '💪 Tu objetivo es ganar músculo. El peso puede subir — eso es normal y esperado. Monitorea la cintura como referencia de salud.';
  }
  if (goal && goal.includes('grasa')) {
    if (!rct) return '📉 Registra tu cintura para un seguimiento más preciso.';
    if (rct >= 0.60) return '📉 Tu relación cintura-talla indica riesgo elevado. Reducir 10% de cintura tiene impacto real en tu salud.';
    if (rct >= 0.50) return '📉 Estás en zona de mejora. Cada cm menos en cintura importa más que los kilos en la balanza.';
    return '📉 Tu relación cintura-talla está en zona óptima. Mantenerla es tu principal meta de salud.';
  }
  if (goal && goal.includes('omposición')) {
    return '⚖️ En recomposición el peso puede mantenerse igual mientras tu cuerpo cambia. Mide la cintura cada 3 semanas.';
  }
  if (goal && goal.includes('uerza')) {
    return '🏋️ Para fuerza máxima, la relación cintura-talla indica salud metabólica. El peso en sí es secundario al rendimiento.';
  }
  return rctOk
    ? '✅ Tu relación cintura-talla está en zona saludable.'
    : '📊 Mantener la relación cintura-talla por debajo de 0.50 es el indicador de salud más importante.';
}

// Calorías objetivo según meta. Devuelve { kcalObj, label, deficit }. Sin TDEE
// → kcalObj null (no hay base sobre la cual aplicar déficit/superávit).
function kcalTargetFor(goal, tdee) {
  let deficit = 0, label = 'Mantenimiento calórico';
  switch (goal) {
    case 'Perder grasa':  deficit = -500; label = 'Déficit de 500 kcal/día (aprox. 0.5 kg/sem)'; break;
    case 'Ganar músculo': deficit = +350; label = 'Superávit de 350 kcal/día (ganancia limpia)'; break;
    // Recomposición = mantenimiento calórico con la proteína arriba. NO lleva ±200: ese ajuste
    // desaparece dentro del error de la propia estimación (Mifflin × factor es ±10-15%). Lo que
    // la dirige es la proteína y la medición de cintura cada 3-4 semanas (dictamen, punto 2).
    case 'Recomposición': deficit = 0;    label = 'Mantenimiento calórico con proteína alta'; break;
    case 'Fuerza':        deficit = +200; label = 'Superávit moderado para rendimiento'; break;
    case 'Resistencia':   deficit = 0;    label = 'Mantenimiento con foco en carbohidratos'; break;
    default:              deficit = 0;    label = 'Mantenimiento calórico'; break;
  }
  return { kcalObj: tdee ? tdee + deficit : null, label, deficit };
}

// Macros desde las calorías objetivo: proteína por kg (`nutProtPerKg`), grasa
// 0.9 g/kg, el resto a carbohidratos con piso propio. Sin kcal o sin peso →
// null. Devuelve { prot_g, fat_g, carb_g, kcal }.
// ── PISOS FISIOLÓGICOS de una recomendación calórica (Andrés Hyp, 2026-08-03) ──
// Nadie recibe un objetivo por debajo de su metabolismo basal ni del mínimo por sexo.
const NUT_KCAL_FLOOR_F = 1200;
const NUT_KCAL_FLOOR_M = 1500;
const NUT_CARB_MIN_G_KG = 2.0;   // el carbohidrato es un PISO de rendimiento, no un residuo
const NUT_BMI_RAMPA_LO = 28;     // debajo de aquí se dosifica sobre el peso real
const NUT_BMI_RAMPA_HI = 32;     // desde aquí, el ajuste completo (ideal + 0,25 × exceso)
const NUT_BMI_IDEAL = 22.5;

function nutKcalFloor(tmb, sex) {
  const abs = sex === 'M' ? NUT_KCAL_FLOOR_M : NUT_KCAL_FLOOR_F;
  return Math.max(abs, Math.round(parseFloat(tmb) || 0));
}

// Peso de REFERENCIA para dosificar proteína y grasa. Dosificar sobre el peso TOTAL a partir de
// cierta grasa corporal dispara los dos macros hasta que no queda espacio para el carbohidrato
// — es lo que dejaba a una mujer de 82 kg con 0 g de carbohidrato. El ajuste completo es
// `ideal + 0,25 × exceso`, con el ideal en IMC 22,5.
// 🔴 Ese ajuste NO puede entrar de golpe en un umbral. Verificado el 2026-08-05: con el corte
// seco en IMC 30, **200 gramos de báscula cambiaban 30 g de proteína** — una mujer de 156 cm a
// 72,9 kg recibía 160 g y a 73,1 kg, 130 g. Y muerde al revés de como debería: Carla está en
// IMC 30,4, y si baja 1,1 kg —que es el propósito de su plan— su proteína SALTA de 131 a 160 sin
// ninguna razón que ella pueda ver. Al PO ya le pasó cruzando de 90 a 92 kg en julio.
// La rampa lo hace CONTINUO entre IMC 28 y 32 (146→145 al cruzar, en vez de 160→130). Es
// idéntica a la fórmula anterior por encima de 32 y por debajo de 28: solo cambia la franja que
// estaba rota. Regla de Andrés Hyp, punto 6 del dictamen.
function nutRefWeight(weightKg, heightCm) {
  const w = parseFloat(weightKg);
  if (!(w > 0)) return null;
  const h = parseFloat(heightCm);
  if (!(h > 0)) return w;                       // sin estatura no hay IMC: se queda como estaba
  const m = h / 100, imc = w / (m * m);
  const t = Math.max(0, Math.min(1, (imc - NUT_BMI_RAMPA_LO) / (NUT_BMI_RAMPA_HI - NUT_BMI_RAMPA_LO)));
  if (t <= 0) return w;                         // debajo de IMC 28: el peso real, sin tocar
  const ideal = NUT_BMI_IDEAL * m * m;
  const ajustado = ideal + 0.25 * (w - ideal);  // el ajuste COMPLETO (la fórmula de v428)
  // Los dos extremos se devuelven TAL CUAL, no como resultado de la interpolación: `w - 1×(w-a)`
  // es `a` en álgebra pero no bit a bit en punto flotante, y esa diferencia de última cifra caía
  // del otro lado del redondeo a 0,1 kg en IMC ~48-54. La identidad fuera de la franja tiene que
  // ser por construcción, no por suerte.
  if (t >= 1) return Math.round(ajustado * 10) / 10;
  return Math.round((w - t * (w - ajustado)) * 10) / 10;
}

// ── Cuánta proteína por kilo de peso de REFERENCIA ────────────────────────────────────────────
// 🔴 Regla de Andrés Hyp (punto 1 del dictamen, 2026-08-05): **2,2 g/kg si el objetivo depende de
// construir o CONSERVAR músculo; 1,8 si no.** Antes el 2,2 se daba solo a «músculo» y «fuerza», lo
// que metía a «Perder grasa» en el cubo bajo — que es donde la proteína alta importa MÁS, porque
// ahí hay un déficit de 500 kcal tirando del músculo. Y encima la app le decía a esa persona
// «mantenemos la proteína alta para no perder lo ganado» encima de la dosis más baja del motor:
// la mentira de v437 otra vez. «Recomposición» estaba en el mismo hueco.
// No 2,4 (aunque las tablas lo permitan): el carbohidrato paga la diferencia y es el combustible
// del estímulo; entre 2,2 y 2,4 se gana poco y en esta población nadie pesa al gramo.
const NUT_PROT_ALTA = ['Ganar músculo', 'Fuerza', 'Recomposición', 'Perder grasa'];
const NUT_PROT_G_KG_ALTA = 2.2;
const NUT_PROT_G_KG_BASE = 1.8;   // se queda con Resistencia y Salud general
function nutProtPerKg(goal) {
  return NUT_PROT_ALTA.indexOf(goal) !== -1 ? NUT_PROT_G_KG_ALTA : NUT_PROT_G_KG_BASE;
}

// Macros desde las calorías objetivo: proteína (`nutProtPerKg`) y grasa 0.9 g/kg sobre el peso
// de REFERENCIA (`nutRefWeight`); el carbohidrato tiene PISO propio.
// 🔴 Antes el carbohidrato era «lo que sobre, mínimo 0», y ese `Math.max(0, …)` se tragaba el
// desbordamiento EN SILENCIO: medido el 2026-08-03, una mujer de 50 años, 48 kg, 150 cm,
// sedentaria y con objetivo «Perder grasa» recibía **708 kcal/día con 0 g de carbohidrato** —
// el 70% de su propio metabolismo basal. Ninguna persona real cayó ahí (todas tienen factor
// 1.55), pero 3 de las 10 mujeres de producción quedaban a UN TOQUE: basta que se marquen
// «sedentaria». `heightCm` es opcional — sin ella se dosifica sobre el peso total, como antes.
function calcMacrosFromKcal(kcalObj, weightKg, goal, heightCm) {
  const w = parseFloat(weightKg);
  if (!kcalObj || !w) return null;
  const ref = nutRefWeight(w, heightCm);
  const prot_g = Math.round(ref * nutProtPerKg(goal));
  const fat_g = Math.round(ref * 0.9);
  const carbMin = Math.round(ref * NUT_CARB_MIN_G_KG);
  let kcal = kcalObj;
  let carb_g = Math.round((kcal - prot_g * 4 - fat_g * 9) / 4);
  if (carb_g < carbMin) {
    // No cabe el piso de carbohidrato → SUBE la caloría objetivo. Poner 0 g y callarse era
    // entregar una dieta sin carbohidratos sin que nadie se enterara.
    carb_g = carbMin;
    kcal = prot_g * 4 + fat_g * 9 + carb_g * 4;
  }
  return { prot_g, fat_g, carb_g, kcal };
}

// ── El peso VIGENTE de una persona ────────────────────────────────────────────────────────────
// 🔴 Fuente ÚNICA de «cuánto pesa hoy». Existía repetida en 5 sitios como `bw[bw.length-1]`, y
// ese índice es EL EXTREMO EQUIVOCADO: `saveBodyweight` guarda con `unshift` + `sort` DESCENDENTE
// (app-4-entreno.js), así que el último elemento del arreglo es el registro MÁS VIEJO. Medido
// contra producción el 2026-08-06: los 5 historiales con más de un registro están en orden
// descendente y 4 personas recibían un plan calculado sobre un peso que ya no era el suyo —
// Nayla con 54 kg cuando pesa 59,5 (85 kcal y 12 g de proteína de diferencia), Karen con los
// 85 kg de mayo cuando ya bajó a 83, Salomón con 88 en vez de 86. O sea: **pesarse no movía el
// plan**, que es justo lo que el plan promete. La app leía el primer peso de la persona, para
// siempre. Quinta superficie de la familia v435/v444/v448.
// Se decide por FECHA, no por posición, para no depender del orden en que llegue el arreglo.
// Si ningún registro trae fecha usable, gana el índice 0 (el convenio de escritura).
function lastBodyweightKg(bwList) {
  if (!Array.isArray(bwList) || !bwList.length) return null;
  let kgGanador = null, tGanador = -Infinity, kgSinFecha = null;
  for (const e of bwList) {
    if (!e) continue;
    if (e.del) continue;          // una lápida no es un pesaje (v614)
    const kg = parseFloat(e.kg);
    if (!(kg > 0)) continue;
    if (kgSinFecha == null) kgSinFecha = kg;
    // `new Date(null)` devuelve EPOCH, no Invalid Date: hay que atajar el nulo ANTES de parsear.
    if (e.date == null || e.date === '') continue;
    const t = new Date(e.date).getTime();
    if (!Number.isFinite(t)) continue;
    if (t > tGanador) { tGanador = t; kgGanador = kg; }
  }
  return kgGanador != null ? kgGanador : kgSinFecha;
}

// El peso con el que se le calcula el plan a alguien: el último que registró y, si nunca
// registró ninguno, el de su ficha (que envejece — por eso es el respaldo, no la fuente).
function nutWeightFor(client, bwList) {
  const ultimo = lastBodyweightKg(bwList);
  return ultimo != null ? ultimo : (client && client.weight);
}

// ══════════════════════════════════════════════════════════════════════
// ¿DE DÓNDE SALE EL PESO CON EL QUE SE LE CALCULA TODO, Y DE CUÁNDO ES? (v587)
// ──────────────────────────────────────────────────────────────────────
// `nutWeightFor` elige bien el número desde v511, pero NADIE dice de cuándo es — y con ese
// peso se calculan TMB, TDEE, el objetivo calórico, los macros y el perfil de carga con el que
// el generador arma la rutina. Medido el 7-sep contra producción (25 asesorados):
//   · **7 no tienen NINGÚN pesaje** → se calcula con el número que se escribió al darlos de
//     alta y que nadie confirmó nunca. Es el peor caso y no tenía ninguna señal.
//   · **9 de los 18 con pesaje lo tienen de hace más de 60 días** (el peor, 104).
//   · **12 de 18 tienen UNA sola toma**, o sea que no hay tendencia que leer.
//
// 🔬 El UMBRAL se eligió midiendo la deriva REAL de esta gente (`/tmp` → 7 tramos entre tomas
// consecutivas): mediana **1,43 kg/mes**, p75 **4,29**, máximo **8,25** (Nayla, 54 → 59,5 kg en
// 20 días). Con ~15 kcal de TDEE por kg, a los 60 días la deriva MEDIANA son ~43 kcal/día
// —dentro de la tolerancia del 5% que la app ya usa para juzgar dirección— pero a la tasa p75
// son ~129 kcal, o sea fuera. 60 días es donde la cola empieza a importar, y de ahí sale
// `BW_STALE_DAYS`.
//
// 🔴 Y por eso el mensaje NO puede ser «sus macros están mal»: en la mediana el sesgo es
// modesto. Lo honesto es que **sin una pesada reciente no se puede saber si siguen cuadrando**,
// que es una afirmación verdadera para los dos casos. Afirmar más sería la mentira de v437 con
// otra cara.
//
// PURA: recibe `now` siempre, sin DOM ni DB, y NO formatea (quien pinta decide las palabras).
const BW_STALE_DAYS = 60;   // ver la medición de arriba antes de moverlo

function bodyWeightSource(client, bwList, now) {
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const kgPesaje = lastBodyweightKg(bwList);
  const fichaKg = client && client.weight != null && client.weight !== '' ? parseFloat(client.weight) : null;
  if (kgPesaje == null) {
    // Sin pesaje: el cálculo se apoya en el número del alta. Si tampoco hay ficha, no hay nada.
    return {
      kg: (fichaKg != null && !isNaN(fichaKg)) ? fichaKg : null,
      fuente: (fichaKg != null && !isNaN(fichaKg)) ? 'ficha' : 'ninguno',
      date: null, ageDays: null, stale: true, tomas: 0,
      fichaKg: (fichaKg != null && !isNaN(fichaKg)) ? fichaKg : null,
    };
  }
  // La lista se guarda DESCENDENTE, pero el «más reciente» se decide por FECHA y nunca por
  // posición — es el bug de v448/v511 y no se reintroduce leyendo un extremo.
  // 🔒 v614: las lápidas se excluyen ANTES de contar y de elegir la más reciente. Con ellas
  //    dentro, «tomas» contaría borrados y `ult` podía ser la lápida — o sea el kg de un día
  //    rotulado con la fecha de OTRO. Es la clase de v566: un estado nuevo en la colección le
  //    cambia la forma a todos sus lectores, no solo a los que pintan.
  const conFecha = (bwList || []).filter(x => x && !x.del && x.date != null && x.date !== '');
  let ult = null;
  conFecha.forEach(x => { const t = new Date(x.date).getTime(); if (isNaN(t)) return; if (!ult || t > ult._t) ult = Object.assign({ _t: t }, x); });
  const ageDays = ult ? Math.floor((nowTs - ult._t) / 86400000) : null;
  return {
    kg: kgPesaje,
    fuente: 'pesaje',
    date: ult ? ult.date : null,
    ageDays,
    // Sin fecha legible no se puede afirmar que sea reciente: callar es decir «no sabemos».
    stale: ageDays == null ? true : ageDays >= BW_STALE_DAYS,
    tomas: conFecha.length,
    fichaKg: (fichaKg != null && !isNaN(fichaKg)) ? fichaKg : null,
  };
}

// ── v730 · EMBARAZO EN LA COMIDA (Andrés Hyp, 5-nov: `docs/poblaciones-2026-11-05/andres-embarazo.md`) ───────────
// 🔴 La nutrición NO leía la nota: una embarazada con «Perder grasa» recibía un déficit de ~450 kcal con el rótulo
// «Mínimo seguro para tu cuerpo», y con «Ganar músculo» un superávit libre. REGLA E1: mujer + nota con embarazo →
// nunca déficit ni superávit libre: gasto × 1,05 para los SEIS objetivos, sin leer el trimestre (Laura E1). Es la
// regla de menores en otro sitio. REGLA E2: peso REAL (sin la rampa de IMC: el peso del embarazo no es grasa, y con
// la rampa la proteína BAJABA mientras ella subía), proteína 1,6 g/kg con tope de 20 % de las kcal y piso de 1,1 g/kg,
// grasa 0,9 g/kg, carbohidrato con piso de max(175 g; 2,0 g/kg), agua con piso de 9 vasos.
// ⚠️ Cifras de Andrés citadas de memoria (IOM/ACOG): las tiene que leer un nutricionista u obstetra. El 2.º y 3.er
// trimestre piden más energía y la app no sabe la semana: eso llega por el plan escrito del coach, que NO tiene techo.
const NUT_EMB_MARGEN = 1.05;
const NUT_EMB_PROT_G_KG = 1.6;
const NUT_EMB_PROT_MIN_G_KG = 1.1;
const NUT_EMB_PROT_MAX_PCT = 0.20;
const NUT_EMB_FAT_G_KG = 0.9;
const NUT_EMB_CARB_MIN_G = 175;
const NUT_EMB_AGUA_MIN_VASOS = 9;
const NUT_EMB_LABEL = 'Mantenimiento: por lo que escribiste sobre tu embarazo, tu plan no baja de lo que gastas. Cuánto más necesitas lo define tu médico, obstetra o nutricionista.';
// Solo mujeres: sin esto, un hombre que escribe «mi esposa está embarazada» pasaba de déficit a superávit (lo midió Andrés).
function nutEmbarazo(client) {
  return !!client && client.sex === 'F' && !!parseLimitations((client && client.notes) || '').embarazo;
}
function nutEmbMacros(kcal, w) {
  const prot = Math.round(Math.max(NUT_EMB_PROT_MIN_G_KG * w, Math.min(NUT_EMB_PROT_G_KG * w, NUT_EMB_PROT_MAX_PCT * kcal / 4)));
  const fat = Math.round(NUT_EMB_FAT_G_KG * w);
  const carbMin = Math.max(NUT_EMB_CARB_MIN_G, Math.round(NUT_CARB_MIN_G_KG * w));
  const carb = Math.max(carbMin, Math.round((kcal - prot * 4 - fat * 9) / 4));
  const m = { prot_g: prot, carb_g: carb, fat_g: fat };
  m.kcal = nutMacroKcal(m);
  return m;
}
// La otra puerta: un plan ESCRITO por el coach por debajo del piso se escala (mismo reparto, como en menores); por encima
// no se toca. La proteína no sube más de lo que él escribió (o 1,6 g/kg si escribió menos).
function nutEmbFloorBase(base, client, weightKg) {
  if (!base || !base.macros || !(base.kcalObj > 0) || !nutEmbarazo(client)) return base;
  const w = parseFloat(weightKg != null && weightKg !== '' ? weightKg : client.weight);
  const tdee = nutMinorTdee(client, w);
  if (!tdee) return base;
  const piso = Math.round(tdee * NUT_EMB_MARGEN);
  if (base.kcalObj >= piso) return base;
  const factor = piso / base.kcalObj;
  const p0 = base.macros.prot_g;
  const macros = {
    prot_g: Math.min(Math.round(p0 * factor), Math.max(Math.round(p0), Math.round(NUT_EMB_PROT_G_KG * w))),
    carb_g: Math.round(base.macros.carb_g * factor),
    fat_g: Math.round(base.macros.fat_g * factor),
  };
  macros.kcal = nutMacroKcal(macros);
  if (macros.kcal < piso) { macros.carb_g += Math.ceil((piso - macros.kcal) / 4); macros.kcal = nutMacroKcal(macros); }
  return Object.assign({}, base, {
    kcalObj: macros.kcal, macros,
    embFloor: { tdee, piso, kcalAntes: base.kcalObj, factor: Math.round(factor * 1000) / 1000 },
  });
}

// v740 · peso bajo en un adulto (IMC < 18,5, el corte de la OMS). Los menores ya tienen su regla y su banda.
const NUT_IMC_BAJO = 18.5;
const NUT_IMC_BAJO_LABEL = 'Mantenimiento: con tu peso de hoy, tu plan no baja de lo que gastas. Para cambiar tu cuerpo, el entrenamiento hace el trabajo.';
function nutImcBajo(client, w) {
  const h = parseFloat(client && client.height) / 100;
  return !isMenor(client) && w > 0 && h > 0 && w / (h * h) < NUT_IMC_BAJO;
}

// ── Estimación nutricional AUTOMÁTICA (Premium self-serve): compone el pipeline
// TMB(Mifflin-St Jeor) → TDEE(×actividad) → objetivo calórico por meta → macros.
// weightKg opcional (si no, usa client.weight). Devuelve null si faltan datos
// (peso/estatura/edad). Pura/testeable; reúne las funciones ya existentes.
function nutritionEstimate(client, weightKg) {
  client = client || {};
  // Exigir sexo EXPLÍCITO: sin él no calibramos. Antes getSexCode caía a 'F' y estimaba a un
  // hombre sin sexo como mujer en silencio (~166 kcal menos), además incoherente con la
  // valoración del coach que ya muestra blanco sin sexo. La UI pide "peso, estatura, edad y
  // sexo" cuando esto devuelve null. Bug #10 auditoría 2026-06-30.
  const sx = client.sex === 'M' || client.sex === 'F' ? client.sex : null;
  if (!sx) return null;
  const w = parseFloat(weightKg != null && weightKg !== '' ? weightKg : client.weight);
  const tmb = calcTMB(w, client.height, client.age, sx);
  if (!tmb) return null;
  const af = parseFloat(client.activityFactor) || 1.55;
  const tdee = calcTDEE(tmb, af);
  const t = kcalTargetFor(client.goal, tdee);
  // v730 · EMBARAZO (Andrés E1+E2): el objetivo de composición no gobierna un embarazo. Mismo plan para los seis
  // objetivos; la banda de menores se aplica después (una embarazada menor de edad: las dos reglas a la vez).
  if (nutEmbarazo(client)) {
    const mE = nutEmbMacros(Math.round(tdee * NUT_EMB_MARGEN), w);
    const bE = nutMinorBandBase({ kcalObj: mE.kcal, macros: mE }, client, w);
    const outE = {
      tmb, tdee, af, kcalObj: bE.kcalObj, label: NUT_EMB_LABEL,
      deficit: Math.round(bE.kcalObj - tdee), floored: false, macros: bE.macros,
      water: Math.max(w ? Math.round(w * 35 / 250) : 0, NUT_EMB_AGUA_MIN_VASOS),
      embarazo: true,
    };
    if (bE.minorFloor) outE.minorFloor = bE.minorFloor;
    if (bE.minorCap) outE.minorCap = bE.minorCap;
    if (bE.minorFloorUnknown) outE.minorFloorUnknown = true;
    return outE;
  }
  // 🔴 UN MENOR NUNCA LLEVA DÉFICIT. Ni con objetivo «Perder grasa», ni con «Recomposición».
  // Está creciendo: restarle energía no es un plan, es un riesgo — y además «recomposición» en
  // alguien de peso normal no es un objetivo. Se le entrega su mantenimiento y el TEXTO lo dice
  // (si se cambiara el número y se dejara el rótulo, sería la mentira de v437 otra vez).
  // Regla de Andrés Hyp (2026-08-05), sobre 5 menores reales en la base.
  if (isMenor(client) && t.deficit < 0) {
    t.kcalObj = tdee;
    t.deficit = 0;
    t.label = 'Mantenimiento: estás creciendo, así que tu plan no baja de lo que gastas';
  }
  // 🔴 v740 · CON PESO BAJO TAMPOCO HAY DÉFICIT (Fable, 10-nov). Una mujer de 46 kg y 1,65 m (IMC 16,9) que eligió
  // «Perder grasa» recibía «Déficit de 500 kcal/día»: la app no tenía freno por peso, solo por edad. Misma regla que la
  // de menores, en adultos con IMC < 18,5: su mantenimiento, y el TEXTO lo dice sin nombrarle un diagnóstico. Solo el
  // plan AUTOMÁTICO; el que escribe el coach es suyo. ⚠️ Decisión del PO hasta que Andrés Hyp la revise.
  if (t.deficit < 0 && nutImcBajo(client, w)) {
    t.kcalObj = tdee;
    t.deficit = 0;
    t.label = NUT_IMC_BAJO_LABEL;
  }
  // El objetivo NUNCA baja del piso fisiológico. Y si lo tocó, el texto tiene que decir la
  // verdad: seguir anunciando «Déficit de 500 kcal/día» mientras se entrega el basal sería
  // cambiar el número y dejar la mentira.
  const piso = nutKcalFloor(tmb, sx);
  const tocoPiso = t.kcalObj != null && t.kcalObj < piso;
  const kcalPiso = tocoPiso ? piso : t.kcalObj;
  const macros = calcMacrosFromKcal(kcalPiso, w, client.goal, client.height);
  const kcalObj = macros ? macros.kcal : kcalPiso;
  const ajustado = tocoPiso || (kcalPiso != null && kcalObj > kcalPiso);
  const label = ajustado
    ? 'Mínimo seguro para tu cuerpo (no bajamos de lo que gastas en reposo)'
    : t.label;
  const water = w ? Math.round(w * 35 / 250) : null; // ~35 ml/kg en vasos de 250 ml
  // 🔴 LA BANDA DE MENORES SE APLICA AQUÍ TAMBIÉN, y no es una redundancia: `nutritionEstimate` es
  // una superficie PÚBLICA que leen cinco sitios por su cuenta (la habitación de Nutrición, la
  // calculadora del Perfil, el prefill de «✨ Generar», el oráculo del editor y el compartir por
  // WhatsApp), mientras el plato, «Hoy» y la lista del mercado leen la salida de `nutBaseFor`.
  // Con la banda en un solo lado, las dos mitades de la app pintaban números distintos para la
  // misma persona (medido: 2.111 contra 2.219 en una menor real). Misma función, mismos datos,
  // mismo resultado: la banda no es de una pantalla, es de la persona.
  const _band = nutMinorBandBase({ kcalObj, macros }, client, w);
  const out = {
    tmb, tdee, af, kcalObj: _band.kcalObj, label,
    deficit: _band.kcalObj != null && tdee ? Math.round(_band.kcalObj - tdee) : t.deficit,
    floored: !!ajustado, macros: _band.macros, water,
  };
  // El motivo viaja con el número: la pantalla de ella y la ficha del coach explican POR QUÉ le
  // cambió el plan, y sin esto la explicación se quedaba solo en la mitad `nutBaseFor` de la app.
  if (_band.minorFloor) out.minorFloor = _band.minorFloor;
  if (_band.minorCap) out.minorCap = _band.minorCap;
  if (_band.minorFloorUnknown) out.minorFloorUnknown = true;
  // Y el RÓTULO no puede quedarse anunciando el superávit que la banda acaba de quitar: cambiar el
  // número y dejar el texto viejo es, literalmente, el defecto de v437.
  if (_band.minorCap) {
    out.label = _band.minorCap.sobrepeso
      ? 'Mantenimiento: estás creciendo, así que tu plan acompaña lo que gastas y el músculo lo pone el entrenamiento'
      : 'Superávit de ' + Math.max(0, _band.minorCap.techo - tdee) + ' kcal/día (ganancia limpia)';
  }
  return out;
}

// ── Reparto del día en comidas: distribuye las kcal objetivo por comida según
// pesos típicos y reparte la proteína EN PARTES IGUALES (mejor síntesis cuando
// se distribuye en todas las tomas). n = nº de comidas (2–6; default 4). Pura:
// la usa la habitación de Nutrición para mostrar "cómo repartir tu día" cuando
// el cliente solo tiene la estimación automática (sin ejemplos del coach).
function nutMealSplit(kcal, protG, n) {
  kcal = parseFloat(kcal) || 0; protG = parseFloat(protG) || 0;
  n = Math.max(2, Math.min(6, parseInt(n) || 4));
  const NAMES = {
    2: ['Comida principal', 'Segunda comida'],
    3: ['Desayuno', 'Almuerzo', 'Cena'],
    4: ['Desayuno', 'Almuerzo', 'Snack', 'Cena'],
    5: ['Desayuno', 'Snack mañana', 'Almuerzo', 'Snack tarde', 'Cena'],
    6: ['Desayuno', 'Snack mañana', 'Almuerzo', 'Snack tarde', 'Cena', 'Antes de dormir'],
  };
  const WEIGHTS = {
    2: [0.55, 0.45],
    3: [0.30, 0.40, 0.30],
    4: [0.30, 0.35, 0.10, 0.25],
    5: [0.25, 0.10, 0.30, 0.10, 0.25],
    6: [0.22, 0.10, 0.28, 0.10, 0.22, 0.08],
  };
  const names = NAMES[n], w = WEIGHTS[n];
  const protEach = protG ? Math.round(protG / n) : 0;
  return names.map((name, i) => ({ name, kcal: kcal ? Math.round(kcal * w[i]) : 0, prot: protEach }));
}

// ══════════════════════════════════════════════════════════════════════
// PLAN DE ALIMENTACIÓN CON CANTIDADES REALES (2026-08-01)
// ──────────────────────────────────────────────────────────────────────
// Pedido del PO: «que sea un conjunto con su plan de entrenamiento y sus
// objetivos», con comida colombiana y cantidades de verdad — cuántos huevos,
// cuántos gramos de arroz. Hasta hoy el plan decía «Desayuno: 600 kcal, 40 g
// de proteína» (nutMealSplit) y NO tenía una sola cantidad de comida.
//
// Decisiones de producto del PO, ya tomadas (2026-07-31):
//   1. La tabla de alimentos la arma AVI con criterio de nutrición deportiva
//      y comida colombiana; el PO la aprueba. «Si mandas aguacate que sea
//      aguacate, no nombres raros de otros países.»
//   2. El plan de comida va PEGADO AL DÍA DE ENTRENO: más carbohidrato el día
//      de pierna, menos el día de descanso.
//
// 🔴 Esta lista es el POOL DEL RECETARIO: cerrada, curada, con `rol` y `maxG` de nutrición
// deportiva, y **referenciada POR ID desde `NUT_MENUS`** (41 de sus 50, verificado 2026-08-05).
// NO crece con el uso y NO se fusiona con nada. El registro de alimentos que el PO aprobó el
// 2026-08-04 —revirtiendo la decisión del 2026-07-09— vive en la OTRA capa (`foods.json`, ver
// `foodCatalog` más abajo): ahí sí entra la TCAC del ICBF y ahí busca el usuario. Mezclarlas
// rompería los platos que la app ya recomienda. Estipulación E5 de Fable.
//
// Macros por 100 g del alimento LISTO PARA COMER (cocido cuando aplica), que es
// como lo pesa una persona en su cocina. `un` = medida casera y sus gramos, para
// poder decir «2 huevos» o «1 taza de arroz» en vez de «104 g».
// ──────────────────────────────────────────────────────────────────────
const NUT_FOODS = [
  // ── PROTEÍNA ──
  { id: 'pollo_pechuga', src: 'usda_sr', ref: "FDC 171477 - Chicken, broilers or fryers, breast, meat only, cooked, roasted", name: 'Pechuga de pollo', rol: 'prot', kcal: 165, p: 31.0, c: 0, f: 3.6, un: { label: 'porción', g: 120 } },
  // 🔴 v490 · LAS CUATRO CARNES QUE QUEDABAN SIN FUENTE. Ninguno de sus números anteriores
  // reconcilia con NINGUNA fila de la TCAC ni de USDA (comprobado contra la API el 2026-08-16):
  // eran cifras de cabeza, la misma clase que el 112 de la yuca. Las de aquí son la fila que
  // imprime la fuente, sin factores ni ajustes. La sección F de la TCAC solo publica carbohidrato
  // TOTAL (no tiene columna de «disponibles»), así que en las carnes ese criterio ni se plantea.
  { id: 'pollo_muslo', src: 'tcac2018', ref: "TCAC 2018 (ICBF) F074, pag. 72 - Pollo, contramuslo sin piel, cocido, sin sal; carbohidrato TOTAL", name: 'Muslo de pollo sin piel', rol: 'prot', kcal: 186, p: 24.7, c: 0, f: 9.7, compra: 'un', un: { label: 'muslo', g: 95 } },
  // «Posta» en Colombia es el corte de CADERA (posta de cadera, posta negra), y esa es la fila.
  // Va la preparación «frita» porque la TCAC no publica cadera de otra forma — y no mete grasa
  // ajena: sus 6,6 g están a un pelo de la res magra CRUDA (F099, 5,7 g), o sea que lo que subió
  // es la concentración por pérdida de agua, no el aceite. Se dice aquí para que se pueda discutir.
  { id: 'res_magra', src: 'tcac2018', ref: "TCAC 2018 (ICBF) F095, pag. 74 - Res, cadera, frita, sin sal; carbohidrato TOTAL", name: 'Carne de res magra (posta)', rol: 'prot', kcal: 176, p: 28.7, c: 0.5, f: 6.6, un: { label: 'porción', g: 120 } },
  // 🔴 La TCAC NO tiene carne molida COCIDA: su única fila molida (F101) es CRUDA, y esta tabla es
  // cocido-base. Pero sí sirve para elegir la de USDA: la TCAC llama «semigorda» a la molida
  // colombiana (F101, 12,7 g de grasa en crudo), que cae entre el 85% magro de USDA (17,4 g crudo)
  // y el 90% (10,0 g crudo) — más cerca del 90. Y la forma es «crumbles», que es como se cocina
  // aquí (desmenuzada en el guiso), no en torta.
  { id: 'res_molida', src: 'usda_sr', ref: "FDC 171794 - Beef, ground, 90% lean meat / 10% fat, crumbles, cooked, pan-browned", name: 'Carne molida de res', rol: 'prot', kcal: 230, p: 28.4, c: 0, f: 12.0, un: { label: 'porción', g: 120 } },
  { id: 'cerdo_lomo', src: 'tcac2018', ref: "TCAC 2018 (ICBF) F018, pag. 68 - Cerdo, lomo, cocido, sin sal; carbohidrato TOTAL", name: 'Lomo de cerdo', rol: 'prot', kcal: 170, p: 35.1, c: 0, f: 3.2 , un: { label: 'porción', g: 120 } },
  // 🔒 `maxG: 200` = 4 huevos (v495). Era el ÚNICO proteico sin tope de ración, y el tope se pone
  // donde lo ponen sus pares por densidad: la clara también lo tiene en 200 g. Sin él, medido sobre
  // las 17 personas reales, **17 de las 117 comidas con huevo servían más de 4** — cinco huevos en
  // una sentada a Mario, Salomón, César, Yamid y Sonia, y **seis (300 g) en un desayuno**.
  // Cuesta CERO: comidas por debajo del 85% de su proteína 0 → 0, comidas pasadas del 130% 3 → 3,
  // variedad 44 → 44, ración proteica mínima 50 g. Solo desaparecen las raciones de 5 y 6.
  // ⚠️ Y lo que este tope NO hace, medido antes de ponerlo: **no cierra la esquina** del barrido
  // (93%-114% con tope y sin él), así que la franja del registro sigue en ±14%. Cerrarla exige
  // bajar el tope a **2 huevos**, y eso sí se paga: tres cenas reales caen al 84% de su proteína,
  // las comidas pasadas de proteína suben de 3 a 7 y la variedad baja de 44 a 41. Es una decisión
  // dietética, no técnica: la toma Andrés. Y el valor intermedio es PEOR que no poner nada —
  // con 150 g (3 huevos) la esquina EMPEORA a 114,6%, que es el «recorta en vez de repartir» del
  // 2026-08-10 otra vez: el menú deja de caber y el selector se va a otro con raciones mayores.
  { id: 'huevo', src: 'usda_sr', ref: "FDC 171287 - Egg, whole, raw, fresh", name: 'Huevo entero', rol: 'prot', kcal: 143, p: 13.0, c: 1.1, f: 9.9, maxG: 200, compra: 'un', un: { label: 'huevo', g: 50 } },
  { id: 'clara', src: 'usda_sr', ref: "FDC 172183 - Egg, white, raw, fresh", name: 'Clara de huevo', rol: 'prot', kcal: 52, p: 11.0, c: 0.7, f: 0.2, maxG: 200, un: { label: 'clara', g: 33 } },
  // ⏭️ PARA EL LOTE DE CONVERSIÓN (dictamen de Andrés Hyp + decisión del PO, 13-ago): estos
  // macros son de pescado COCIDO (la TCAC E043 da la mojarra entera cruda en 96 kcal / 20,1 P).
  // **El PO decidió que aquí se compra ENTERA**, así que el factor de compra es el peor de toda
  // la tabla: 100 g listos ← 128 g de filete crudo (Bognár 2002, tabla 13, pescado magro
  // hervido 0,77) ÷ 62% de parte comestible (TCAC 2018, E043, pág. 67) = **207 g comprados**.
  // O sea que hoy la lista pide MENOS DE LA MITAD del pescado. No se convierte todavía porque
  // la conversión va antes de repartir en unidades y eso toca los 14 `compra:'un'`.
  { id: 'tilapia', src: 'usda_sr', ref: "FDC 175177 - Fish, tilapia, cooked, dry heat", name: 'Mojarra o tilapia', rol: 'prot', kcal: 128, p: 26.0, c: 0, f: 2.7, un: { label: 'porción', g: 130 } },
  // `un.g` = 100: la lata colombiana de 160 g NETOS escurre ~104 g (Van Camp's, etiqueta y
  // ficha de Éxito/Open Food Facts, verificado 2026-08-03). Decía 120 g = una lata que no existe.
  { id: 'atun', src: 'usda_sr', ref: "FDC 171986 - Fish, tuna, light, canned in water, without salt, drained solids", name: 'Atún en agua (escurrido)', rol: 'prot', kcal: 116, p: 26.0, c: 0, f: 1.0, compra: 'un', un: { label: 'lata', g: 100 }, un2: { label: 'cucharada', g: 20 } },
  { id: 'queso_campesino', src: 'tcac2018', ref: "TCAC 2018 (ICBF) G017, pag. 78 - Queso fresco, semiduro, semigraso, tipo campesino; carbohidrato TOTAL", name: 'Queso campesino', rol: 'prot', kcal: 301, p: 17.5, c: 0.3, f: 25.5, maxG: 90, un: { label: 'tajada', g: 30 } },
  { id: 'cuajada', src: 'tcac2018', ref: "TCAC 2018 (ICBF) G016, pag. 78 - Queso fresco, semiblando, semimagro, tipo cuajada; carbohidrato TOTAL", name: 'Cuajada', rol: 'prot', kcal: 207, p: 15.2, c: 2.0, f: 15.4, maxG: 150, un: { label: 'porción', g: 60 } },
  { id: 'yogur_griego', src: 'usda_sr', ref: "FDC 170894 - Yogurt, Greek, plain, nonfat (Includes foods for USDAs Food Distributi", name: 'Yogur griego natural', rol: 'prot', kcal: 59, p: 10.0, c: 3.6, f: 0.4, maxG: 400, un: { label: 'vaso', g: 200 } },
  // 🔴 La TCAC NO tiene leche SEMIDESCREMADA: publica entera (G012), descremada (G007) y cruda,
  // nada en medio. No se cambia el alimento para que quepa en la fuente —el coach receta
  // semidescremada y eso es lo que se compra— así que la fila viene de USDA, como otras 35 de esta
  // tabla. El 2% de grasa de USDA cae DENTRO del rango que la norma colombiana le exige a una
  // semidescremada (1,5-2,0%), en su tope alto.
  { id: 'leche', src: 'usda_sr', ref: "FDC 172205 - Milk, reduced fat, fluid, 2% milkfat, without added vitamin A and vitamin D", name: 'Leche semidescremada', rol: 'prot', kcal: 50, p: 3.3, c: 4.8, f: 1.98, maxG: 400, un: { label: 'vaso', g: 200 } },
  { id: 'lenteja', src: 'usda_sr', ref: "FDC 172421 - Lentils, mature seeds, cooked, boiled, without salt", name: 'Lentejas cocidas', rol: 'prot', kcal: 116, p: 9.0, c: 20.0, f: 0.4, maxG: 350, un: { label: 'taza', g: 200 } },
  { id: 'frijol', src: 'usda_sr', ref: "FDC 175194 - Beans, kidney, red, mature seeds, cooked, boiled, without salt", name: 'Fríjol cocido', rol: 'prot', kcal: 127, p: 9.0, c: 23.0, f: 0.5, maxG: 350, un: { label: 'taza', g: 180 } },
  { id: 'garbanzo', src: 'usda_sr', ref: "FDC 173757 - Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled,", name: 'Garbanzo cocido', rol: 'prot', kcal: 164, p: 9.0, c: 27.0, f: 2.6, maxG: 300, un: { label: 'taza', g: 165 } },
  // ── CARBOHIDRATO ──
  // ⚠️ AQUÍ NO HAY `maxG` A PROPÓSITO, Y SE INTENTÓ (2026-08-10). Léelo antes de volver a ponerlo.
  // EL PROBLEMA ES REAL: `maxG` nació para los alimentos proteicos (la leche que pedía 1.000 g) y
  // ningún carbohidrato lo declara, así que —medido sobre 770 comidas reales— **170 sirven ≥3
  // raciones caseras**: «252 g de pan integral» son 9 tajadas y «800 g de papa criolla» son 8
  // porciones. Pero **topar NO lo arregla**, y esto está medido por alimento sobre las 22 personas:
  //   · los 5 topes «baratos» juntos → carbohidrato entregado **−6,8% → −11,1%** y las porciones
  //     sobre 3 raciones se quedan **igual (139 → 140)**. Dos de ellos las AUMENTAN, porque al
  //     recortar un alimento el selector se va a otro menú con porciones más grandes.
  //   · topar los 11 → **−20,9%** de carbohidrato y rompe el guardián de −13% que ya existe.
  //   · `mazorca` no cambia NADA (idéntico con y sin).
  // 🔑 LA CAUSA: **cada menú tiene UN SOLO carbohidrato**, así que topar no reparte — RECORTA. Se
  // cambiaría una ración fea (visible pero inocua) por un plato que no entrega lo que promete
  // (invisible y peor), que es la misma clase de defecto que se mató en v471, en espejo.
  // ✅ LA SALIDA es una SEGUNDA fuente de carbohidrato en el menú (arroz + tajada, arepa + papa),
  // que es un cambio de estructura de `NUT_MENUS` y decisión de Andrés — no un número aquí.
  { id: 'arroz', src: 'usda_sr', ref: "FDC 168878 - Rice, white, long-grain, regular, enriched, cooked", name: 'Arroz blanco cocido', rol: 'carb', kcal: 130, p: 2.7, c: 28.0, f: 0.3, maxG: 316, un: { label: 'taza', g: 158 }, un2: { label: 'cucharada', g: 20 } },
  { id: 'papa', src: 'usda_sr', ref: "FDC 170438 - Potatoes, boiled, cooked in skin, flesh, without salt", name: 'Papa cocida', rol: 'carb', kcal: 87, p: 2.0, c: 20.0, f: 0.1, maxG: 450, compra: 'un', un: { label: 'papa mediana', g: 150 } },
  { id: 'papa_criolla', src: 'tcac2018', ref: "TCAC 2018 (ICBF) B070, pag. 52 - Papa, variedad harinosa, criolla, con cascara, cocida, sin sal; carbohidrato TOTAL. La fuente imprime 85 kcal, pero 1,4 P + 18,1 C + 0 G no llegan a 85 con ningun factor (la propia fila no reconcilia); el plato se arma con los MACROS, asi que el titular se DERIVA de ellos (78) en vez de dejar un numero decorativo. Sus kJ (358) y su suma de componentes (99,9 g) confirman que la fila esta bien leida", name: 'Papa criolla cocida', rol: 'carb', kcal: 78, p: 1.4, c: 18.1, f: 0.0, maxG: 300, un: { label: 'porción', g: 100 } },
  // 🔴 Traía los valores de yuca CRUDA (USDA cassava raw = 160 kcal / 1,36 P / 38,1 C) con el
  // nombre «cocida». Cocida absorbe agua: 112 kcal / 1 P / 26,7 C / 0,2 G (verificado
  // 2026-08-03). El error de +28% en carbohidrato hacía que el motor recetara ~22% MENOS yuca
  // de la que la persona necesitaba. Hallazgo de Andrés Hyp, verificado contra fuente.
  // 🔴 ABIERTO Y SIN RESOLVER (Andrés Hyp, 13-ago) — **NO TOCAR ESTOS NÚMEROS TODAVÍA.** El 112
  // de arriba dice «verificado» pero **no cita contra qué**, y la TCAC 2018 (código B106, pág. 54,
  // yuca blanca sin cáscara cocida sin sal) da **157 kcal / 33,9 g de carbohidrato disponible**:
  // 29% más energía que lo que la app cree. Y la premisa con la que se dedujo el 112 —«cocida
  // absorbe agua»— **no se sostiene en esa misma tabla**: B106 (cocida) tiene 61,6% de humedad y
  // B107 (cruda) 60,9%, o sea que la yuca NO absorbe agua al hervirse. Si el 112 salió de una
  // deducción y no de una fila, el arreglo del 3-ago cambió un número malo por otro número
  // derivado — la clase de la yuca, otra vez en la yuca, con el signo al revés (hoy el motor la
  // cree más floja de lo que es y por eso sirve de MÁS).
  // ✅ EL PRIMER PASO YA ESTÁ HECHO (2026-08-15) — **el 112 NO SE VERIFICÓ CONTRA NADA.**
  // Es la fila CRUDA de USDA multiplicada por 0,70, en los cuatro macros:
  //     kcal  160   × 0,70 = 112,0   (AVI: 112)     factor implícito 0,7000
  //     carbo  38,1 × 0,70 =  26,67  (AVI: 26,7)    factor implícito 0,7008
  //     prot    1,36× 0,70 =   0,95  (AVI: 1,0)
  //     grasa   0,28× 0,70 =   0,20  (AVI: 0,2)
  // Comprobado además contra la API de USDA FoodData Central: **no existe ninguna fila de yuca
  // cocida con estos valores**. Las que hay son SR 169985 «Cassava, raw» (160/1,36/38,1/0,28) y
  // FNDDS 2709564 «Cassava, cooked» (191 kcal, porque lleva grasa de preparación). O sea que el
  // arreglo del 3-ago cambió un número malo por otro DERIVADO, exactamente como sospechaba la
  // nota de Andrés — y el factor 0,70 sale de una premisa («cocida absorbe agua») que la TCAC
  // desmiente con su propia humedad. Marcado `src:'derivado'` con test que lo afirma (v487).
  // ✅ CERRADO (2026-08-15): la fila B106 COMPLETA, leída del PDF oficial del ICBF (pág. 54
  // impresa). Se pudo porque las 147 páginas están escaneadas SIN capa de texto —`pdftotext`
  // devuelve vacío y por eso se creía que no había ruta— pero el PDF solo lleva cifrado de
  // propietario: se abre con contraseña vacía y cada página sale como un JPEG que SÍ se puede leer.
  //   B106 · Yuca blanca, sin cáscara, COCIDA, sin sal · Pulpa
  //     humedad 61,6 · 157 kcal · proteína 0,7 · lípidos 0,2 · carbo total 36,6 · DISPONIBLE 33,9
  //   B107 · la misma, CRUDA: humedad 60,9 · 159 kcal
  // 🔴 Los dos datos que cierran el caso: (1) la yuca **NO absorbe agua al hervirse** (61,6% contra
  // 60,9%), así que la premisa del factor 0,70 era falsa y está medida en la propia tabla; (2) la
  // TCAC cruda (159) y la USDA cruda (160) COINCIDEN — las dos fuentes concuerdan entre sí y el
  // 112 no sale de ninguna.
  // 🔴 SE USA EL CARBOHIDRATO **TOTAL** (36,6), NO el disponible (33,9) — y esto se aparta a
  // propósito de la convención de las 42 filas TCAC de fruta del repo. Dos razones MEDIDAS:
  //   (1) los otros 36 alimentos de esta tabla salen de USDA, cuyo campo es `Carbohydrate, by
  //       difference` = carbohidrato TOTAL con la fibra dentro. Usar aquí el disponible dejaría a
  //       la yuca midiéndose distinto que sus vecinas de la MISMA tabla.
  //   (2) Con el disponible, sus macros suman 140 kcal contra los 157 declarados (11% de hueco) y
  //       **el plato se arma con los MACROS** (4/4/9), así que el 157 sería decorativo. Con el
  //       total suman 151, dentro de lo que explica el redondeo.
  // ⏭️ QUEDA PARA ANDRÉS: las 42 filas de fruta usan DISPONIBLE y esta usa TOTAL, así que hoy
  // conviven dos criterios de carbohidrato en la misma tabla. No se unifica sin su dictamen.
  // ⚠️ Cambia el plato: la ración pasa de 200 g a 150 g (medido sobre los asesorados reales).
  { id: 'yuca', src: 'tcac2018', ref: "TCAC 2018 (ICBF) B106, pag. 54 - Yuca blanca, sin cascara, cocida, sin sal (pulpa); carbohidrato TOTAL 36,6 (el disponible es 33,9)", name: 'Yuca cocida', rol: 'carb', kcal: 157, p: 0.7, c: 36.6, f: 0.2, maxG: 300, un: { label: 'trozo', g: 100 } },
  { id: 'platano_maduro', src: 'tcac2018', ref: "TCAC 2018 (ICBF) B088, pag. 52 - Platano harton, maduro, cocido, sin sal; carbohidrato TOTAL", name: 'Plátano maduro cocido', rol: 'carb', kcal: 130, p: 0.8, c: 30.1, f: 0.2, maxG: 240, un: { label: 'tajada grande', g: 80 } },
  { id: 'platano_verde', src: 'usda_sr', ref: "FDC 169130 - Plantains, yellow, raw", name: 'Plátano verde cocido', rol: 'carb', kcal: 122, p: 1.2, c: 32.0, f: 0.4, maxG: 240, un: { label: 'trozo', g: 80 } },
  { id: 'arepa', src: 'tcac2018', ref: "TCAC 2018 (ICBF) A006, pag. 42 - Arepa de maiz, asada; carbohidrato TOTAL", name: 'Arepa de maíz asada', rol: 'carb', kcal: 162, p: 4.1, c: 36.3, f: 0.0, compra: 'un', un: { label: 'arepa', g: 80 } },
  { id: 'pan_integral', src: 'tcac2018', ref: "TCAC 2018 (ICBF) A069, pag. 46 - Pan integral, regular, horneado; carbohidrato TOTAL", name: 'Pan integral tajado', rol: 'carb', kcal: 279, p: 9.4, c: 50.4, f: 3.1, maxG: 112, compra: 'un', un: { label: 'tajada', g: 28 } },
  // 🔴 Decía «cucharada = 15 g» y una cucharada de hojuelas pesa **~5,6 g** (verificado
  // 2026-08-03): la persona servía un TERCIO de lo recetado, y la avena es lo más denso de la
  // tabla (389 kcal/100 g). Se pasa a TAZA, que además es como se sirve: con medios pasos se
  // lee «media taza (40 g)» en vez de «4 cucharadas» que nadie mide igual.
  { id: 'avena', src: 'usda_sr', ref: "FDC 169705 - Oats (Includes foods for USDA's Food Distribution Program)", name: 'Avena en hojuelas', rol: 'carb', kcal: 389, p: 17.0, c: 66.0, f: 7.0, un: { label: 'taza', g: 80 }, un2: { label: 'cucharada', g: 10 } },
  { id: 'pasta', src: 'usda_sr', ref: "FDC 169737 - Pasta, cooked, enriched, without added salt", name: 'Pasta cocida', rol: 'carb', kcal: 158, p: 6.0, c: 31.0, f: 0.9, un: { label: 'taza', g: 140 } },
  { id: 'mazorca', src: 'usda_sr', ref: "FDC 169999 - Corn, sweet, yellow, cooked, boiled, drained, without salt", name: 'Mazorca (maíz tierno)', rol: 'carb', kcal: 96, p: 3.4, c: 21.0, f: 1.5, compra: 'un', un: { label: 'mazorca', g: 130 } },
  // ── GRASA ──
  { id: 'aguacate', src: 'usda_sr', ref: "FDC 171705 - Avocados, raw, all commercial varieties", name: 'Aguacate', rol: 'fat', kcal: 160, p: 2.0, c: 9.0, f: 15.0, un: { label: 'octavo', g: 30 } },
  { id: 'aceite', src: 'usda_sr', ref: "FDC 171413 - Oil, olive, salad or cooking", name: 'Aceite de oliva o canola', rol: 'fat', kcal: 884, p: 0, c: 0, f: 100.0, un: { label: 'cucharada', g: 14 } },
  { id: 'mani', src: 'usda_sr', ref: "FDC 172430 - Peanuts, all types, raw", name: 'Maní', rol: 'fat', kcal: 567, p: 26.0, c: 16.0, f: 49.0, un: { label: 'puñado', g: 30 }, un2: { label: 'cucharada', g: 10 } },
  { id: 'almendra', src: 'usda_sr', ref: "FDC 170567 - Nuts, almonds", name: 'Almendras', rol: 'fat', kcal: 579, p: 21.0, c: 22.0, f: 50.0, un: { label: 'puñado', g: 30 }, un2: { label: 'almendra', g: 1.2 } },
  // La TCAC no llega hasta aquí: no tiene sección de leguminosas ni de frutos secos (salta las
  // letras I, M y O), así que ni maní ni crema de maní existen en ella. Va la fila SMOOTH porque
  // el alimento se llama «crema»; la de trozos (172469) queda más cerca de los números viejos,
  // y por eso mismo no se elige — elegir la fila que se parece a lo inventado es cómo se blinda
  // un dato inventado.
  { id: 'crema_mani', src: 'usda_sr', ref: "FDC 172470 - Peanut butter, smooth style, without salt", name: 'Mantequilla de maní', rol: 'fat', kcal: 598, p: 22.2, c: 22.3, f: 51.4, un: { label: 'cucharada', g: 16 } },
  // ── VERDURA (libre: acompañan, no se cuentan al ajustar macros) ──
  { id: 'tomate', src: 'usda_sr', ref: "FDC 170457 - Tomatoes, red, ripe, raw, year round average", name: 'Tomate', rol: 'verd', kcal: 18, p: 0.9, c: 3.9, f: 0.2, compra: 'un', un: { label: 'tomate', g: 120 } },
  { id: 'cebolla', src: 'usda_sr', ref: "FDC 170000 - Onions, raw", name: 'Cebolla', rol: 'verd', kcal: 40, p: 1.1, c: 9.0, f: 0.1, un: { label: 'porción', g: 60 } },
  { id: 'zanahoria', src: 'usda_sr', ref: "FDC 170393 - Carrots, raw", name: 'Zanahoria', rol: 'verd', kcal: 41, p: 0.9, c: 10.0, f: 0.2, compra: 'un', un: { label: 'zanahoria', g: 80 } },
  { id: 'espinaca', src: 'usda_sr', ref: "FDC 168462 - Spinach, raw", name: 'Espinaca', rol: 'verd', kcal: 23, p: 2.9, c: 3.6, f: 0.4, un: { label: 'taza', g: 30 } },
  { id: 'brocoli', src: 'usda_sr', ref: "FDC 170379 - Broccoli, raw", name: 'Brócoli', rol: 'verd', kcal: 34, p: 2.8, c: 7.0, f: 0.4, un: { label: 'taza', g: 90 } },
  { id: 'habichuela', src: 'usda_sr', ref: "FDC 169961 - Beans, snap, green, raw", name: 'Habichuela', rol: 'verd', kcal: 31, p: 1.8, c: 7.0, f: 0.2, un: { label: 'taza', g: 100 } },
  { id: 'pepino', src: 'usda_sr', ref: "FDC 168409 - Cucumber, with peel, raw", name: 'Pepino', rol: 'verd', kcal: 15, p: 0.7, c: 3.6, f: 0.1, un: { label: 'porción', g: 100 } },
  { id: 'lechuga', src: 'usda_sr', ref: "FDC 169249 - Lettuce, green leaf, raw", name: 'Lechuga', rol: 'verd', kcal: 15, p: 1.4, c: 2.9, f: 0.2, un: { label: 'taza', g: 50 } },
  { id: 'ahuyama', src: 'usda_sr', ref: "FDC 168448 - Pumpkin, raw", name: 'Ahuyama', rol: 'verd', kcal: 26, p: 1.0, c: 6.5, f: 0.1, un: { label: 'taza', g: 120 } },
  // ── FRUTA ──
  { id: 'banano', src: 'usda_sr', ref: "FDC 173944 - Bananas, raw", name: 'Banano', rol: 'fruta', kcal: 89, p: 1.1, c: 23.0, f: 0.3, compra: 'un', un: { label: 'banano', g: 118 } },
  { id: 'mango', src: 'usda_sr', ref: "FDC 169910 - Mangos, raw", name: 'Mango', rol: 'fruta', kcal: 60, p: 0.8, c: 15.0, f: 0.4, un: { label: 'taza', g: 165 } },
  { id: 'papaya', src: 'usda_sr', ref: "FDC 169926 - Papayas, raw", name: 'Papaya', rol: 'fruta', kcal: 43, p: 0.5, c: 11.0, f: 0.3, un: { label: 'taza', g: 145 } },
  { id: 'guayaba', src: 'usda_sr', ref: "FDC 173044 - Guavas, common, raw", name: 'Guayaba', rol: 'fruta', kcal: 68, p: 2.6, c: 14.0, f: 1.0, compra: 'un', un: { label: 'guayaba', g: 90 } },
  { id: 'naranja', src: 'usda_sr', ref: "FDC 169097 - Oranges, raw, all commercial varieties", name: 'Naranja', rol: 'fruta', kcal: 47, p: 0.9, c: 12.0, f: 0.1, compra: 'un', un: { label: 'naranja', g: 130 } },
  { id: 'mandarina', src: 'usda_sr', ref: "FDC 169105 - Tangerines, (mandarin oranges), raw", name: 'Mandarina', rol: 'fruta', kcal: 53, p: 0.8, c: 13.0, f: 0.3, compra: 'un', un: { label: 'mandarina', g: 90 } },
  { id: 'pina', src: 'usda_sr', ref: "FDC 169124 - Pineapple, raw, all varieties", name: 'Piña', rol: 'fruta', kcal: 50, p: 0.5, c: 13.0, f: 0.1, un: { label: 'taza', g: 165 } },
  { id: 'fresa', src: 'usda_sr', ref: "FDC 167762 - Strawberries, raw", name: 'Fresa', rol: 'fruta', kcal: 32, p: 0.7, c: 7.7, f: 0.3, un: { label: 'taza', g: 150 } },
  { id: 'maracuya', src: 'tcac2018', ref: "TCAC 2018 (ICBF) C056, pag. 58 - Maracuya, cruda (pulpa sin semillas); carbohidrato TOTAL", name: 'Maracuyá', rol: 'fruta', kcal: 60, p: 1.5, c: 12.4, f: 0.5, compra: 'un', un: { label: 'unidad', g: 60 } },
];

// Índice por id, null-proto para que un id raro NO herede del prototipo
// (misma clase de bug que EX_IMG_NAME, hallazgo C4 de la auditoría 2026-07-13).
const NUT_FOOD_BY_ID = NUT_FOODS.reduce((a, f) => { a[f.id] = f; return a; }, Object.create(null));

// ══════════════════════════════════════════════════════════════════════
// CATÁLOGO DE BÚSQUEDA — F1a del registro de alimentos (E5, E7, E9 de Fable)
// ──────────────────────────────────────────────────────────────────────
// 🔴 DOS CAPAS, NUNCA UNA FUSIÓN. `NUT_FOODS` (arriba) es el pool del RECETARIO: lista cerrada,
// curada, con `rol` y `maxG` decididos por nutrición deportiva, y **referenciada POR ID desde
// `NUT_MENUS`** — 41 de sus 50 alimentos (verificado 2026-08-05). Meterle encima los 773 de la
// TCAC rompería los platos que la app ya recomienda y pisaría valores verificados contra fuente.
// `foods.json` es la OTRA capa: el catálogo de BÚSQUEDA y REGISTRO, que sí crece. El generador
// de platos jamás lo lee; el buscador lee las dos.
const FOOD_PAGE = 30;                       // tandas, como la biblioteca de ejercicios (v405)
// Cuadre kcal ↔ macros: caza un número mal tecleado en UN campo. Hace falta el umbral RELATIVO
// **y** el ABSOLUTO, medido sobre los 50 el 2026-08-05: 4/4/9 (Atwater) sobreestima cuando hay
// fibra, así que la espinaca (23 kcal declaradas, 29,6 según sus macros) se desvía **29%** por
// 6,6 kcal, y las almendras 43 kcal por solo 7%. Con un solo umbral, cualquiera de los dos lados
// da falsos positivos. Se rechaza solo si falla EN LOS DOS. Máximo real medido: mazorca, 16% y
// 15,1 kcal — dentro.
// 🔴 LÍMITE HONESTO DE ESTE CANDADO: NO caza la clase de error que ya nos mordió. La yuca cruda
// etiquetada «cocida» traía 160 kcal *con los macros de la cruda*: internamente coherente, cuadre
// perfecto. Eso solo lo caza verificar contra la FUENTE (la muestra de E7), no una fórmula.
const FOOD_KCAL_TOL = 0.15;
const FOOD_KCAL_TOL_ABS = 25;               // kcal por 100 g
// Normaliza para buscar: sin tildes, sin signos, minúsculas. Buscar «platano» encuentra «plátano»
// (nadie escribe tildes en un buscador desde el celular).
// Reusa `_norm` (minúsculas + sin tildes) y le añade lo que ESTE caso necesita y los otros no:
// los nombres de alimento traen paréntesis y comas —«Carne de res magra (posta)», «Atún en agua
// (escurrido)»— que romperían el match por palabra.
function foodNormText(s) {
  return _norm(String(s == null ? '' : s)).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
// E9 — DEGRADACIÓN: si `foods.json` no cargó (primera visita sin red, fetch caído, archivo
// corrupto), la app NO se queda sin catálogo: cae a los 50 de `NUT_FOODS`, que viajan dentro del
// propio avi-core. Devuelve SIEMPRE un array usable — nunca null, nunca lanza.
// 🔴 `extra` es la TERCERA fuente (F5, lo escaneado en `food_barcodes`). Se AÑADE, nunca
// sustituye: si `foods.json` no cargó, el catálogo son los 50 de casa MÁS lo escaneado — quedarse
// sin red no puede borrarle a nadie el producto que él mismo aportó. Sus ids llevan prefijo
// `bc:` (ver `foodFromBarcode`), así que no pueden chocar con los de las otras dos capas.
function foodCatalog(json, extra) {
  const base = NUT_FOODS.map(f => Object.assign({}, f, { src: 'avi50' }));
  const arr = json && Array.isArray(json.foods) ? json.foods : null;
  const vistos = Object.create(null);
  const out = [];
  const push = f => {
    if (!f || !f.id || vistos[f.id]) return;      // sin id no se puede registrar ni deduplicar
    vistos[f.id] = 1;
    out.push(f);
  };
  (arr || []).forEach(push);
  if (!out.length) base.forEach(push);            // degradación E9: el catálogo de casa
  (Array.isArray(extra) ? extra : []).forEach(push);
  return out;
}
// Desfase entre las kcal declaradas y las que dan sus propios macros. null si falta algún macro
// (no se puede opinar) — el candado de la tabla lo usa para cazar errores de transcripción, que
// es la clase de defecto que NINGÚN test de cuadre ve porque el dato malo es coherente consigo.
function foodKcalGap(food) {
  if (!food) return null;
  const k = parseFloat(food.kcal), p = parseFloat(food.p), c = parseFloat(food.c), f = parseFloat(food.f);
  if (![k, p, c, f].every(Number.isFinite) || k <= 0) return null;
  const abs = Math.abs(k - (4 * p + 4 * c + 9 * f));
  return { abs: Math.round(abs * 10) / 10, rel: abs / k };
}
// ¿Este alimento huele a número mal tecleado? Solo si se pasa de los DOS umbrales (ver arriba).
function foodKcalSuspect(food) {
  const g = foodKcalGap(food);
  if (!g) return false;
  return g.rel > FOOD_KCAL_TOL && g.abs > FOOD_KCAL_TOL_ABS;
}
// Búsqueda por tandas. Ranking: empieza-por > palabra-que-empieza-por > contiene. Determinista
// (desempate por nombre) para que la lista no salte entre repintados.
function foodSearch(foods, q, opts) {
  opts = opts || {};
  const lista = Array.isArray(foods) ? foods : [];
  const offset = Math.max(0, parseInt(opts.offset) || 0);
  const limit = Math.max(1, parseInt(opts.limit) || FOOD_PAGE);
  const t = foodNormText(q);
  let hits;
  if (!t) {
    hits = lista.map(f => ({ f, r: 3 }));
  } else {
    hits = [];
    lista.forEach(f => {
      const n = foodNormText(f && f.name);
      if (!n) return;
      let r = -1;
      if (n.indexOf(t) === 0) r = 0;
      else if (n.split(' ').some(w => w.indexOf(t) === 0)) r = 1;
      else if (n.indexOf(t) !== -1) r = 2;
      if (r >= 0) hits.push({ f, r });
    });
  }
  hits.sort((a, b) => (a.r - b.r) || String(a.f.name).localeCompare(String(b.f.name), 'es'));
  return {
    total: hits.length,
    offset: offset,
    items: hits.slice(offset, offset + limit).map(h => h.f),
    hayMas: offset + limit < hits.length,
  };
}

// ══════════════════════════════════════════════════════════════════════
// F5 · ESCÁNER DE CÓDIGOS DE BARRAS — la parte pura
// ──────────────────────────────────────────────────────────────────────
// Tabla `public.food_barcodes` (ver `supabase/community/f5_food_barcodes.sql`). Aquí vive TODO lo
// que se puede decidir sin cámara, sin red y sin DOM: validar el número, convertir una etiqueta
// que habla «por porción» a los 100 g del resto del catálogo, y decir si lo que tecleó la persona
// va a ser aceptado ANTES de mandarlo. Lo demás (getUserMedia, BarcodeDetector) vive en app-5.
//
// 🔴 POR QUÉ SE VALIDA AQUÍ Y NO SOLO EN LA BASE: los CHECK de Postgres son el candado real, pero
// su mensaje de error es `new row violates check constraint "food_barcodes_p_check"`. Eso no se le
// puede mostrar a nadie. Estas funciones son el ESPEJO de esos CHECK, para poder decir «la
// proteína no puede pasar de 100 g por cada 100 g de producto» en vez de un error de motor.
// La regla: si se relaja un CHECK en el SQL, se relaja aquí; el espejo que miente es peor que
// ningún espejo.

const EAN_RE = /^[0-9]{8,14}$/;              // el MISMO rango que el check de la tabla
// Solo estas longitudes son GS1 con dígito de control (EAN-8, UPC-A, EAN-13, ITF-14). Las otras
// (9, 10, 11) las acepta la tabla porque existen códigos internos de tienda, pero no traen
// control: ahí no se puede opinar sobre si sobra o falta un dígito.
const EAN_GS1_LEN = [8, 12, 13, 14];

// Deja solo dígitos. Un código leído a ojo del empaque viene con espacios y guiones.
function eanNormalize(raw) {
  return String(raw == null ? '' : raw).replace(/[^0-9]/g, '');
}
// Dígito de control GS1 (mod 10, pesos 3-1 desde la derecha del cuerpo). Devuelve null si la
// longitud no lo lleva — `null` NO es «malo», es «no se puede saber».
function eanCheckDigit(ean) {
  const s = eanNormalize(ean);
  if (EAN_GS1_LEN.indexOf(s.length) === -1) return null;
  let suma = 0;
  const cuerpo = s.slice(0, -1);
  for (let i = cuerpo.length - 1, peso = 3; i >= 0; i--, peso = peso === 3 ? 1 : 3) {
    suma += parseInt(cuerpo[i], 10) * peso;
  }
  return (10 - (suma % 10)) % 10;
}
// ¿Este número puede ser un código de barras? El escáner nativo YA verifica el control, así que
// esto muerde sobre todo cuando alguien lo teclea: un dígito de menos o cambiado se caza aquí y
// no acaba siendo un producto fantasma que nadie vuelve a encontrar.
function eanValid(raw) {
  const s = eanNormalize(raw);
  if (!EAN_RE.test(s)) return false;
  const dc = eanCheckDigit(s);
  return dc == null || dc === parseInt(s[s.length - 1], 10);
}

// ── La etiqueta colombiana habla «por porción», el catálogo habla «por 100 g» ──
// ⚠️ Esto NO es un detalle de formato: es la diferencia entre 520 kcal y 156. La mayoría de los
// empaques de D1/ARA declaran la tabla POR PORCIÓN (30 g de cereal, 200 ml de leche) y quien
// transcribe copia lo que ve. Si la app no pregunta sobre qué cantidad son esos números, el dato
// entra mal — y entra COHERENTE consigo mismo, que es la clase de error que ningún cuadre caza
// (la yuca «cocida» con los valores de la cruda).
// `porcion` en gramos; devuelve los cuatro macros llevados a 100 g. Puro, sin redondeo de más
// que el de la tabla (numeric(x,1)).
function labelPer100(v, porcionG) {
  const x = parseFloat(v), g = parseFloat(porcionG);
  if (!Number.isFinite(x) || !Number.isFinite(g) || g <= 0) return null;
  return Math.round((x * 100 / g) * 10) / 10;
}

const FOOD_BC_MAX = { kcal: 900, p: 100, c: 100, f: 100, un_g: 2000 };
const FOOD_BC_LEN = { name: 80, brand: 60, un_label: 24 };

// Valida y NORMALIZA lo que tecleó quien escaneó. Devuelve siempre el mismo sobre:
//   { ok, errores:{campo:'texto humano'}, aviso:'…'|null, fila:{…listo para insert}|null }
// `errores` bloquea; `aviso` NO. La diferencia importa: un empaque puede declarar unas calorías
// que no cuadran con sus propios macros (fibra, polioles, redondeo del fabricante) y eso es un
// hecho de la etiqueta, no un error de la persona. Bloquear ahí sería llamarle mentiroso al
// producto que tiene en la mano. Se avisa, se deja pasar, y la fila nace `verified=false` para
// que un humano la mire.
// `d.base`: 'g100' (los números ya son por 100 g) | 'porcion' (hay que convertirlos).
function barcodeDraft(d) {
  d = d || {};
  const errores = {};
  const ean = eanNormalize(d.ean);
  if (!EAN_RE.test(ean)) errores.ean = 'El código tiene que ser de 8 a 14 números.';
  else if (!eanValid(ean)) errores.ean = 'Ese código no cuadra — revisa si falta o sobra un número.';

  const name = String(d.name == null ? '' : d.name).trim().replace(/\s+/g, ' ');
  if (!name) errores.name = 'Escribe cómo se llama el producto.';
  else if (name.length > FOOD_BC_LEN.name) errores.name = 'El nombre no puede pasar de ' + FOOD_BC_LEN.name + ' letras.';
  const brand = String(d.brand == null ? '' : d.brand).trim().replace(/\s+/g, ' ');
  if (brand.length > FOOD_BC_LEN.brand) errores.brand = 'La marca no puede pasar de ' + FOOD_BC_LEN.brand + ' letras.';

  // 🔴 La porción se valida ANTES de convertir, no después: sin ella la conversión da `null` y el
  // error que vería la persona sería «escribe las calorías» sobre un campo que SÍ llenó.
  const porcion = parseFloat(d.porcionG);
  const porBase = d.base === 'porcion';
  if (porBase && !(Number.isFinite(porcion) && porcion > 0 && porcion <= FOOD_BC_MAX.un_g)) {
    errores.porcionG = 'Escribe de cuántos gramos es la porción que dice el empaque.';
  }
  const conv = v => {
    if (v == null || v === '') return null;
    if (!porBase) { const x = parseFloat(v); return Number.isFinite(x) ? Math.round(x * 10) / 10 : null; }
    return errores.porcionG ? null : labelPer100(v, porcion);
  };
  const macro = (campo, etiqueta) => {
    const bruto = d[campo];
    if (bruto == null || String(bruto).trim() === '') { errores[campo] = 'Falta ' + etiqueta + '.'; return null; }
    const x = conv(bruto);
    if (x == null) { if (!errores.porcionG) errores[campo] = 'Escribe ' + etiqueta + ' en números.'; return null; }
    if (x < 0) { errores[campo] = etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1) + ' no puede ser negativa.'; return null; }
    if (x > FOOD_BC_MAX[campo]) {
      errores[campo] = porBase
        ? 'Con esa porción, ' + etiqueta + ' daría ' + x + ' por cada 100 g, y eso no cabe en un alimento. Revisa el tamaño de la porción.'
        : etiqueta.charAt(0).toUpperCase() + etiqueta.slice(1) + ' no puede pasar de ' + FOOD_BC_MAX[campo] + ' por cada 100 g.';
      return null;
    }
    return x;
  };
  const kcal = macro('kcal', 'las calorías');
  const p = macro('p', 'la proteína');
  const c = macro('c', 'los carbohidratos');
  const f = macro('f', 'la grasa');
  // Espejo del CHECK `p + c + f <= 100`. Sin este mensaje, el insert vuelve con un error de motor.
  if (p != null && c != null && f != null && Math.round((p + c + f) * 10) / 10 > 100) {
    errores.suma = 'Proteína, carbohidratos y grasa suman ' + (Math.round((p + c + f) * 10) / 10) +
      ' g por cada 100 g de producto, y eso es imposible. Revisa si esos números son por porción.';
  }

  // Medida casera. Si la etiqueta venía «por porción», esa porción YA es una medida casera de
  // verdad (1 tarrina, 1 vaso) → se ofrece sola, que es justo lo que evita que alguien tenga que
  // pesar una barra de cereal.
  let un_label = String(d.un_label == null ? '' : d.un_label).trim().replace(/\s+/g, ' ');
  let un_g = parseFloat(d.un_g);
  if (!un_label && !Number.isFinite(un_g) && porBase && Number.isFinite(porcion) && porcion > 0) {
    un_label = 'porción'; un_g = porcion;
  }
  if (un_label && !(Number.isFinite(un_g) && un_g > 0)) errores.un_g = 'Escribe cuántos gramos pesa una ' + un_label + '.';
  if (Number.isFinite(un_g) && un_g > 0 && !un_label) errores.un_label = 'Ponle nombre a esa medida (tarrina, vaso, cucharada…).';
  if (un_label.length > FOOD_BC_LEN.un_label) errores.un_label = 'Ese nombre de medida es muy largo.';
  if (Number.isFinite(un_g) && un_g > FOOD_BC_MAX.un_g) errores.un_g = 'Una medida casera no puede pesar más de ' + FOOD_BC_MAX.un_g + ' g.';

  const hayError = Object.keys(errores).length > 0;
  const fila = hayError ? null : {
    ean: ean, name: name, brand: brand || null,
    kcal: kcal, p: p, c: c, f: f,
    un_label: un_label || null,
    un_g: (un_label && Number.isFinite(un_g) && un_g > 0) ? Math.round(un_g * 10) / 10 : null,
  };
  // El aviso se calcula sobre la fila YA en 100 g, con el mismo detector de la tabla curada.
  const aviso = (fila && foodKcalSuspect(fila))
    ? 'Ojo: ' + fila.kcal + ' kcal no cuadra con esos macros (dan ' + Math.round(4 * fila.p + 4 * fila.c + 9 * fila.f) +
      '). Puede ser del empaque, pero revísalo antes de guardar.'
    : null;
  return { ok: !hayError, errores: errores, aviso: aviso, fila: fila };
}

// Una fila de `food_barcodes` vestida de alimento del catálogo, para que el buscador y el
// registro no tengan que saber de dónde salió. `bc:` delante del id: es lo que garantiza que la
// tercera fuente no pise ni a los 50 del recetario ni a los 181 de `foods.json`.
// `verified` viaja: la interfaz TIENE que poder decir «esto lo aportó alguien y nadie lo ha
// revisado». Un dato sin revisar que se ve igual que uno verificado es peor que no tenerlo.
function foodFromBarcode(row) {
  if (!row || !row.ean) return null;
  const num = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
  const g = num(row.un_g);
  const out = {
    id: 'bc:' + eanNormalize(row.ean),
    ean: eanNormalize(row.ean),
    name: String(row.name || '').trim() + (row.brand ? ' (' + String(row.brand).trim() + ')' : ''),
    kcal: num(row.kcal), p: num(row.p), c: num(row.c), f: num(row.f),
    src: 'bc',
    verified: !!row.verified,
  };
  if (row.un_label && g && g > 0) out.un = { label: String(row.un_label).trim(), g: g };
  return out;
}

// ══════════════════════════════════════════════════════════════════════
// F6 · LA COLA DE APROBACIÓN DEL COACH — la parte pura
// ──────────────────────────────────────────────────────────────────────
// Sin esta cola nada llega nunca a `verified` y el rótulo «sin revisar» sale en el 100%: una
// marca de calidad que nadie puede quitar es ruido que se aprende a ignorar.
//
// 🔴 QUÉ PUEDE AFIRMAR ESTA CAPA Y QUÉ NO. Lo que sigue son señales ARITMÉTICAS — cosas que no
// pueden ser ciertas de ningún alimento del mundo. NO hay aquí ningún detector del error que de
// verdad importa (copiar la etiqueta «por porción» como si fuera por 100 g), porque ese dato es
// COHERENTE consigo mismo y solo se delata contra el producto real. Se intentó calibrar un umbral
// de densidad calórica y **no hay con qué**: la tabla tiene 0 filas. Un umbral inventado sin datos
// es la clase de detector mudo que ya costó caro en este repo. Lo que la cola hace es enseñarle al
// coach el dato completo para que juzgue; cuando haya filas reales se podrá medir.
function fbReviewNotes(row) {
  const notas = [];
  if (!row) return notas;
  const n = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
  const k = n(row.kcal), p = n(row.p), c = n(row.c), f = n(row.f), g = n(row.un_g);
  const gap = foodKcalGap(row);
  if (gap && foodKcalSuspect(row)) {
    notas.push('Las calorías no cuadran con sus macros: dice ' + k + ' y sus gramos dan ' +
      Math.round(4 * p + 4 * c + 9 * f) + '.');
  }
  // Un producto que declara energía sin un solo gramo de macro no existe: o falta lo que aporta
  // esa energía, o las calorías son de otra cosa.
  if (k != null && k > 0 && p === 0 && c === 0 && f === 0) {
    notas.push('Declara ' + k + ' kcal pero proteína, carbohidratos y grasa están los tres en cero.');
  }
  // Y al revés: gramos que no pesan nada en energía.
  if (k === 0 && (p || c || f)) {
    notas.push('Dice 0 calorías pero sí declara macros. Alguno de los dos está mal.');
  }
  // Una medida casera que pesa más de un kilo no es una medida casera: es el peso del empaque
  // entero metido donde va «1 vaso».
  if (g != null && g > 1000) {
    notas.push('Una «' + String(row.un_label || 'medida') + '» de ' + g + ' g es más de un kilo. Revisa si ese es el peso del paquete completo.');
  }
  return notas;
}
// Parte la cola en lo que espera revisión y lo ya aprobado. La tarjeta del panel cuenta SOLO lo
// pendiente — un contador que incluya lo ya resuelto no baja nunca y deja de significar nada.
function fbQueueSplit(rows) {
  const lista = Array.isArray(rows) ? rows : [];
  const pendientes = [], verificados = [];
  lista.forEach(r => { if (r && r.ean) (r.verified ? verificados : pendientes).push(r); });
  return { pendientes: pendientes, verificados: verificados, porRevisar: pendientes.length };
}
// 'pierna'  = el día trae trabajo de pierna o full body → el que más carga
// 'entreno' = día de entreno sin pierna
// 'descanso'= sin rutina ese día
// Puro: recibe la rutina del día ya resuelta, no la busca.
function nutDayKind(routine) {
  if (!routine || !(routine.exercises || []).length) return 'descanso';
  const musculos = (routine.exercises || []).map(e => _norm(e.muscle || ''));
  const pierna = musculos.filter(m => m === 'piernas' || m === 'gluteo').length;
  // Full body y día de pierna piden más combustible. Umbral: 2+ ejercicios de
  // tren inferior, o que el nombre del día lo diga.
  const nm = _norm(routine.name || '');
  if (pierna >= 2 || /pierna|full body|inferior/.test(nm)) return 'pierna';
  return 'entreno';
}

// PESOS del carbohidrato por tipo de día. La PROTEÍNA no se toca (va por kg de peso
// y es la que sostiene el músculo) y la GRASA tampoco (mínimo hormonal).
// Son pesos RELATIVOS que después se normalizan: lo que importa es la forma de la
// semana, no el número. Medido 2026-08-01: con un corte del 25% y un extra de pierna
// suelto, a una mujer de 56 kg le salían 467 g de carbohidrato en el día de pierna
// (+45%) — «6 tazas de arroz y 6 papas». Nadie come eso. Con estos pesos el swing
// real queda en −8% / +18%, que es un ciclado que una persona puede sostener.
const NUT_DAY_W = { descanso: 0.85, entreno: 1.00, pierna: 1.10 };

// ── Objetivo del DÍA ────────────────────────────────────────────────────
// 🔴 REGLA QUE NO SE PUEDE ROMPER: el TOTAL DE LA SEMANA no cambia. Lo que se le
// quita al día de descanso se le devuelve a los de entreno, ni un gramo más. Bajar
// el carbohidrato del descanso sin devolverlo dejaría a la persona comiendo menos de
// lo que necesita TODA la semana, en silencio — y en nutrición deportiva el que manda
// es el total semanal, no el día suelto.
// Se consigue NORMALIZANDO: se reparte el presupuesto semanal (7 × carbohidrato base)
// según los pesos de los días que la persona realmente tiene. Por eso hacen falta
// `trainDays` Y `legDays`: sin saber cuántos días son de pierna, el extra de pierna
// se agregaba sin financiar y la semana se pasaba un 5,1% (medido con el caso real).
//
// base = macros de nutritionEstimate · trainDays = días de entreno (1-7) · legDays =
// cuántos de esos son de pierna/full body (0..trainDays).
// Devuelve null si no hay base (faltan peso/talla/edad/sexo) — nunca inventa.
function nutDayTarget(base, kind, trainDays, legDays) {
  if (!base || !base.macros) return null;
  const m = base.macros;
  const d = Math.max(1, Math.min(7, parseInt(trainDays) || 3));
  const L = Math.max(0, Math.min(d, parseInt(legDays) || 0));
  const rest = 7 - d;
  const C = m.carb_g;
  if (!C || kind === undefined || kind === null) {
    return { kind: kind || 'entreno', kcal: m.kcal, prot_g: m.prot_g, fat_g: m.fat_g, carb_g: C || 0 };
  }
  // Suma de pesos de la semana REAL de esta persona → factor que conserva el total.
  const suma = rest * NUT_DAY_W.descanso + (d - L) * NUT_DAY_W.entreno + L * NUT_DAY_W.pierna;
  const k = suma > 0 ? 7 / suma : 1;
  const w = NUT_DAY_W[kind] != null ? NUT_DAY_W[kind] : NUT_DAY_W.entreno;
  let carb = Math.round(C * w * k);
  const kcal = Math.round(m.prot_g * 4 + carb * 4 + m.fat_g * 9);
  return { kind, kcal, prot_g: m.prot_g, fat_g: m.fat_g, carb_g: carb };
}

// Plural en español de una medida casera. Un `+ 's'` a secas escribe «1.5 porcións»
// y «2 papa medianas» — lo lee el asesorado y rompe la barra de tono. Las irregulares
// y las de dos palabras se declaran; el resto sigue la regla (vocal → +s, si no → +es).
const NUT_PLURAL = Object.assign(Object.create(null), {
  'porción': 'porciones',
  'unidad': 'unidades',
  'papa mediana': 'papas medianas',
  'tajada grande': 'tajadas grandes',
});
function _nutPlural(label) {
  const l = String(label || '');
  if (NUT_PLURAL[l]) return NUT_PLURAL[l];
  if (/s$/.test(l)) return l;
  return /[aeiou]$/i.test(l) ? l + 's' : l + 'es';
}
// Género de una medida, para concordar «medio puñado» / «media arepa». Se mira el
// núcleo del sintagma —la PRIMERA palabra—, porque en «tajada grande» el género lo
// pone «tajada» y no «grande». Femenino: termina en -a, o es de las terminaciones
// que siempre lo son (-ción, -sión, -dad). Todo lo demás, masculino.
function _nutFem(label) {
  const nucleo = String(label || '').trim().split(/\s+/)[0].toLowerCase();
  return /a$/.test(nucleo) || /(ción|sión|dad)$/.test(nucleo);
}
// Cantidad escrita como la serviría una persona: «2 huevos», «1½ tazas», «media
// arepa», «medio puñado». Los medios van en fracción y no en decimal — «0.5 porción»
// no es como habla nadie. Sin medida casera, gramos redondeados a 5.
function _nutNumText(rn, label) {
  if (rn === 0.5) return _nutFem(label) ? 'media' : 'medio';
  const ent = Math.floor(rn);
  return rn === ent ? String(ent) : String(ent) + '½';
}
function nutPortionText(food, grams) {
  if (!food || !(grams > 0)) return null;
  // 🔴 DOS ESCALONES DE MEDIDA CASERA, GRANDE Y CHICO (v476). El plato escribía «avena 15 g»,
  // «maní 5 g», «almendras 5 g» — medido sobre las 22 personas reales, **78 de 2.310 raciones**
  // salían en gramos-polvo, y 40 de ellas eran la avena. La cantidad NO estaba mal: 15 g de avena
  // en hojuelas son **una cucharada y media**, y 5 g de maní **media cucharada**. Lo que estaba mal
  // era que cada alimento declaraba UNA sola medida casera y era demasiado grande para las
  // cantidades chicas (una TAZA de avena son 80 g, un PUÑADO de maní son 30).
  // ⚠️ Esto NO cambia lo que se sirve —ni un gramo, ni una caloría—, solo cómo se escribe. Por eso
  // es el arreglo correcto y no subir la ración a media medida: eso sí infla el plato, y ya rompió
  // el guardián de los extremos cuando se intentó en `carb2` (14,2% sobre una mujer de 55 kg).
  // La medida chica solo se usa cuando la grande NO alcanza; si alcanza, manda la grande, o se
  // leería «8 cucharadas de avena» donde cabe decir «1 taza».
  const escalon = (un) => {
    if (!un || !un.g) return null;
    const n = grams / un.g;
    // Hasta 4 unidades se permite medio; de ahí en adelante, enteras.
    const paso = n <= 4 ? 0.5 : 1;
    let rn = Math.round(n / paso) * paso;
    // El tope se aplica DESPUÉS de redondear, o el redondeo lo burla: 350 g de lentejas
    // caían en «2 tazas» = 400 g, por encima de su ración máxima. Se baja un escalón.
    if (food.maxG > 0) while (rn > paso && rn * un.g > food.maxG) rn -= paso;
    if (rn >= paso && !(food.maxG > 0 && rn * un.g > food.maxG)) {
      const label = rn > 1 ? _nutPlural(un.label) : un.label;
      const txt = _nutNumText(rn, un.label) + ' ' + label;
      return { n: rn, grams: Math.round(rn * un.g), text: txt + ' (' + Math.round(rn * un.g) + ' g)' };
    }
    return null;
  };
  const grande = escalon(food.un);
  if (grande) return grande;
  const chica = escalon(food.un2);
  if (chica) return chica;
  let g = Math.max(5, Math.round(grams / 5) * 5);
  if (food.maxG > 0) g = Math.min(g, Math.round(food.maxG / 5) * 5);
  return { n: null, grams: g, text: g + ' g' };
}

// ── De macros a COMIDA de verdad ────────────────────────────────────────
// Resuelve una comida en cantidades concretas de comida colombiana.
//
// 🔴 EL ALIMENTO NO ES PURO: el arroz aporta proteína, la carne aporta grasa y el
// aguacate aporta carbohidrato. Un reparto ingenuo —tanta carne para la proteína,
// tanto arroz para el carbohidrato— IGNORA esos aportes cruzados y el plato se pasa.
// Medido 2026-08-01 con las 3 personas reales: los platos salían entre +12% y +17%
// por encima del objetivo, y la proteína de Nayla llegaba a 176 g cuando su meta
// eran 123 g (+43%). Un plan que se pasa un 15% todos los días es un plan que no
// cumple el objetivo, y nadie lo habría notado mirando la pantalla.
//
// Se resuelve por ITERACIÓN de punto fijo: cada pasada recalcula la cantidad de cada
// alimento descontando lo que YA aportan los otros dos. Converge en 2-3 pasadas
// (`NUT_SOLVE_PASSES`); se redondea a medidas caseras sólo AL FINAL, porque redondear
// en cada pasada mete el error del redondeo dentro del bucle y ya no converge.
// Las verduras acompañan y NO se ajustan (aportan poco y nadie pesa la lechuga).
// Puro y determinista: mismos ingredientes + mismos macros = mismo resultado.
const NUT_SOLVE_PASSES = 4;
// 🔴 La PROTEÍNA es un PISO, no un techo: uno quiere comer AL MENOS X gramos, mientras
// que el carbohidrato y la grasa son «alrededor de». Descontarla igual que los otros dos
// deja platos que cuadran en macros y son absurdos en la mesa: medido 2026-08-01, con
// pasta (6 g de proteína por 100 g) el solver dejaba «20 g de atún con 490 g de pasta».
// Por eso el alimento proteico nunca baja de esta fracción de la meta de la comida.
// 🔒 0,70 → 0,60 (REGLA 4 del dictamen de Andrés Hyp, 2026-08-15, ejecutada en v494). Es el CODO
// de la curva, y la curva se volvió a medir contra el código de HOY antes de tocar nada — la del
// dictamen se hizo sobre v485 y entre medio se corrigió media tabla de alimentos, así que sus
// cifras absolutas ya no valían (él medía 48 comidas pasadas de proteína; hoy son 17).
// Medido el 2026-08-18 sobre las **17 personas reales que SÍ ven el plan** (595 comidas; 3 de las
// 20 que resuelve `nutBaseFor` están en tier libre y nunca lo ven), con la proteína servida
// recalculada desde los gramos y la tabla, NO preguntándole al plan:
//   piso   comidas >130%   <85%   combos   prot del día (mediana/peor)
//   0,70        17           0       43         +6,8% / +25,0%
//   0,65        11           0       43         +6,4% / +25,0%
//   0,60 ←       3           0       44         +5,2% / +23,4%   ELEGIDO
//   0,55         1           0       44         +4,7% / +14,3%
//   0,50         2           0       44         +4,6% / +16,2%
// **Lo que NO se paga, que es lo que autoriza el cambio:** ni una comida se queda corta (<85% sigue
// en 0), la ración proteica mínima sigue siendo media lata de atún (50 g) —no aparece el «5 g de
// atún» que se rechazó dos veces— y **la variedad SUBE** (43 → 44 combinaciones distintas).
// Por qué 0,60 y no 0,55: entre 0,70 y 0,60 se ganan 14 comidas, de 0,60 a 0,55 se ganan 2, y a
// 0,50 se pierde una. Es el codo, y coincide con el que midió Andrés sobre el código anterior.
// ⚠️ Lo que este cambio NO arregla, medido: **la esquina del barrido sintético no se mueve ni una
// décima** (93%-114% con 0,70 y con 0,60), así que la franja del registro NO se puede apretar.
// Ver la nota de `FOODLOG_BAND`, donde estaba escrito lo contrario.
const NUT_PROT_MIN_SHARE = 0.6;
// 🔴 SEGUNDA FUENTE DE CARBOHIDRATO (`pick.carb2`, dictamen de Andrés 2026-08-10).
// Un plato colombiano casi nunca trae un solo carbohidrato: es arroz + tajada, arepa + papa.
// Con UNO solo, cubrir el objetivo obliga a raciones que nadie sirve —«800 g de papa criolla»,
// «9 tajadas de pan»— y **topar el alimento no lo arregla: RECORTA** (medido: los 11 topes dejan
// el plato entregando −20,9% y las porciones feas igual, porque el menú deja de CABER, sale del
// pool factible y el selector se va a otro con raciones mayores). Repartir sí lo arregla.
// El objetivo de carbohidrato de la comida se parte 60/40 entre el principal y el segundo.
const NUT_CARB2_SHARE = 0.4;
// 🔒 Y LLEVA PISO: si al segundo no le toca ni MEDIA medida casera, no se parte el plato (todo
// al principal). Sin este piso salen «5 g de plátano» — exactamente la ración-que-no-es-ración
// que se rechazó en v471 («5 g de clara de huevo»). Medido: 14 de 349 segundas raciones.
const NUT_CARB2_MIN_UN = 0.5;
function nutSolveMeal(target, pick) {
  target = target || {};
  const prot = NUT_FOOD_BY_ID[pick && pick.prot] || null;
  const carb = NUT_FOOD_BY_ID[pick && pick.carb] || null;
  const carb2 = NUT_FOOD_BY_ID[pick && pick.carb2] || null;
  const fat = NUT_FOOD_BY_ID[pick && pick.fat] || null;
  const tP = target.prot_g > 0 ? target.prot_g : 0;
  const tC = target.carb_g > 0 ? target.carb_g : 0;
  const tF = target.fat_g > 0 ? target.fat_g : 0;
  // 🔒 ¿SE PARTE EL PLATO? Se decide ANTES de iterar, no después.
  // Si al segundo carbohidrato no le toca ni MEDIA medida casera, no se parte: todo al principal.
  // ⚠️ Y la decisión va aquí arriba a propósito. Al principio esto era un arreglo POSTERIOR
  // (resolver partido y devolver los gramos al principal si el segundo salía muy chico) y eso
  // rompió a una persona real: **Andrés Martínez pasó de 6 desayunos distintos a 1**. Su desayuno
  // pide mucha proteína y poco carbohidrato (36 g / 41 g), así que al partir, el principal se
  // encogía, el plato cambiaba de calorías y **dejaba de CABER en el filtro de menús** — devolver
  // los gramos al final ya no deshacía eso, porque la proteína y la grasa ya se habían resuelto
  // contra el reparto. **Una decisión que cambia el resultado del solver no puede tomarse después
  // de correrlo.**
  //
  // 🔴 Y LA PUERTA MIRA EL NÚMERO QUE DE VERDAD SE SIRVE, NO EL OBJETIVO BRUTO (hallazgo P1-1 de
  // Fable, 2026-08-12). La primera versión abría con `tC * SHARE`, pero lo que el solver reparte
  // es `falta` = tC MENOS el carbohidrato que ya traen la proteína y la grasa. Con un aporte
  // cruzado grande —fríjol, lenteja, avena— `falta` es una fracción de `tC`: la puerta veía 116 g
  // de plátano y el plato servía 15. Medido: 9 de 322 segundas raciones salían por debajo del piso
  // que la puerta acababa de exigir, en el almuerzo de 7 personas reales.
  //
  // ⚠️ NO se arregla estimando `falta` con una pre-pasada sin partir: se probó y CIERRA DE MÁS
  // (medido: en el menú del fríjol, a tC=100 dejaba de servir la media tajada que antes sí salía),
  // porque al partir, `carb2` aporta proteína y grasa, así que `gP` y `gF` bajan y `falta` SUBE.
  // La estimación sin partir es un PISO de `falta`, no su valor.
  //
  // Lo que se hace: resolver el plato ENTERO en las dos configuraciones y quedarse con la que
  // cumple el piso. **Esto NO es «decidir después de correr el solver»** —la trampa de aquí
  // arriba—: aquella devolvía los gramos del segundo al principal SOBRE un resultado ya calculado
  // contra el reparto, y dejaba un plato híbrido que no era solución de nada. Aquí cada
  // configuración se calcula completa y coherente consigo misma, y se DESCARTA una entera.
  //
  // ⚠️ Y EL PISO SIGUE MIDIÉNDOSE EN GRAMOS CRUDOS, no preguntándole a `nutPortionText`.
  // Se probó lo segundo —parecía más honesto, porque `nutPortionText` es lo que la persona LEE, y
  // redondea 25 g crudos de plátano a «media tajada (40 g)», una ración presentable que el umbral
  // crudo rechaza— y **rompe el guardián de los extremos: 14,2% de exceso** (tope 14%) sobre una
  // mujer de 55 kg con objetivo de perder grasa. La razón: ese redondeo es hacia ARRIBA, y sobre
  // un presupuesto chico el gramaje que añade es proporcionalmente enorme. El piso crudo no está
  // aproximando lo que se sirve: está impidiendo que se parta un plato tan pequeño que el propio
  // redondeo del segundo lo desborde. **Son dos trabajos distintos y el crudo hace el que importa.**
  const ap = (food, g, macro) => (food ? food[macro] * g / 100 : 0);
  const _c2min = (carb2 && carb2.un && carb2.un.g > 0) ? carb2.un.g * NUT_CARB2_MIN_UN : 0;
  const resolver = (parte) => {
  // gramos de cada alimento, en crudo (sin redondear) durante la iteración
  let gP = 0, gC = 0, gC2 = 0, gF = 0;
  for (let i = 0; i < NUT_SOLVE_PASSES; i++) {
    // proteína: la que falta después de la que traen el carbohidrato y la grasa, pero
    // NUNCA por debajo del piso (arriba) ni por encima de una ración creíble (`maxG`):
    // sin tope, la leche —3,3 g por 100 g— pedía 1.000 g para cubrir una merienda.
    if (prot && prot.p > 0 && tP > 0) {
      // ⚠️ NO ACREDITAR AQUÍ la proteína que traen el carbohidrato y la grasa. Se probó en v471
      // (`Math.max(0, tP*SHARE - ap(carb,gC,'p') - ap(fat,gF,'p')) / prot.p * 100`, la línea que
      // dejó escrita la auditoría diciendo que «no toca la doctrina de Andrés») y **sí la toca**:
      // este piso no mide GRAMOS DEL DÍA, mide que el plato sea creíble en la mesa. Medido sobre
      // las 21 personas reales (735 comidas): las comidas donde el alimento proteico aporta menos
      // de la mitad de la proteína de su propia comida pasan de **26 a 136**, y la peor ración
      // queda en **«5 g de clara de huevo»** — que no es una ración, es un redondeo en un plato.
      // Y ni siquiera compra lo que prometía: el peor hueco de proteína del día EMPEORA (−3,3% →
      // −5,0%). Es exactamente el caso que hizo nacer esta constante («20 g de atún con 490 g de
      // pasta») y hay un test que lo afirma.
      // ⚠️ CORRECCIÓN (Andrés, dictamen v471): el caso que la línea quería arreglar —«9 tajadas
      // de pan con 4 huevos encima»— **SÍ se reproduce en gente real**, al revés de lo que dijo
      // la auditoría anterior («era un perfil sintético»). Medido por la ruta de producción
      // (`nutBaseFor`, 22 personas, 770 comidas): **51 comidas sirven más del 130% de la proteína
      // de su propia comida**, p.ej. «clara 132 g + avena 120 g» para una meta de 23 g. No era el
      // PAN: es la **AVENA (17 g de proteína/100 g)**, que este piso no descuenta. O sea que el
      // diagnóstico era bueno y el remedio no. **Y el sitio donde se arregla es el MENÚ** —no
      // emparejar un carbohidrato de 17 g/100 g con una proteína atada a un piso—, no el solver.
      // Si algún día se toca esto, Andrés dice que el lever es BAJAR la constante (0,70 → 0,60),
      // nunca acreditar; y no antes de ampliar el banco de menús, porque a 0,60 la suite cae
      // 680/681 por VARIEDAD (`el menú se elige entre los que CABEN`), no por doctrina.
      const piso = tP * NUT_PROT_MIN_SHARE / prot.p * 100;
      // ⚠️ `carb2` también aporta proteína (la arepa 4,5 g/100 g, el arroz 2,7) y hay que restarla
      // aquí o el plato la sirve DOS veces — el mismo aporte cruzado que esta línea ya descuenta
      // del principal.
      gP = Math.max(piso, (tP - ap(carb, gC, 'p') - ap(carb2, gC2, 'p') - ap(fat, gF, 'p')) / prot.p * 100);
      if (prot.maxG > 0) gP = Math.min(gP, prot.maxG);
    }
    // carbohidrato: el que falta después del que traen la proteína y la grasa, REPARTIDO entre
    // las dos fuentes si hay segunda.
    // 🔴 EL APORTE CRUZADO SE DESCUENTA UNA SOLA VEZ, y luego se reparte. La primera versión lo
    // restaba en LAS DOS ramas —cada una del objetivo de su parte— y eso descuenta dos veces el
    // mismo gramo: medido, hundía la entrega de carbohidrato del peor día a **−14,2%** (era
    // −6,8%) y hacía fallar el guardián de los extremos. Es la misma clase de defecto que este
    // solver existe para evitar («el plato descuenta los aportes CRUZADOS»), reintroducida al
    // partir el plato en dos.
    if ((carb && carb.c > 0) && tC > 0) {
      const falta = Math.max(0, tC - ap(prot, gP, 'c') - ap(fat, gF, 'c'));
      gC = falta * (parte ? 1 - NUT_CARB2_SHARE : 1) / carb.c * 100;
      gC2 = parte ? falta * NUT_CARB2_SHARE / carb2.c * 100 : 0;
      // ⚠️ NO AÑADIR AQUÍ UN `if (carb.maxG > 0) gC = Math.min(gC, carb.maxG)`. Se probó y es
      // REDUNDANTE: `nutPortionText` YA aplica `maxG` a cualquier alimento que lo declare (en dos
      // sitios: la rama de medidas caseras, que es la que manda, y el clamp final). El tope de un
      // alimento se pone DECLARÁNDOLO en la tabla, no tocando el solver — medido, con la línea y
      // sin ella los resultados son idénticos en las 770 comidas reales.
      // 💎 Se supo porque el sabotaje que quitaba la línea salía VERDE. Un cambio que no mueve
      // ninguna cifra no es un arreglo, es una línea más que mantener.
    }
    // grasa: descontando la que traen la proteína y LOS DOS carbohidratos
    if (fat && fat.f > 0 && tF > 0) {
      gF = Math.max(0, (tF - ap(prot, gP, 'f') - ap(carb, gC, 'f') - ap(carb2, gC2, 'f')) / fat.f * 100);
    }
  }
    return { gP: gP, gC: gC, gC2: gC2, gF: gF };
  };
  // Se intenta partir; si al segundo no le toca ni media medida casera DE VERDAD (la que se va a
  // leer en el plato), se resuelve otra vez ENTERO sin partir y se tira el primer resultado.
  const _conDos = (carb2 && carb2.c > 0 && tC > 0) ? resolver(true) : null;
  const usaDos = !!(_conDos && _conDos.gC2 >= _c2min);
  const sol = usaDos ? _conDos : resolver(false);
  const gP = sol.gP, gC = sol.gC, gC2 = sol.gC2, gF = sol.gF;
  const items = [];
  let gotP = 0, gotC = 0, gotF = 0, gotK = 0;
  const poner = (food, g, rol) => {
    if (!food || !(g > 0)) return;
    const por = nutPortionText(food, g);
    if (!por) return;
    items.push({ id: food.id, name: food.name, rol, grams: por.grams, text: por.text });
    gotP += food.p * por.grams / 100; gotC += food.c * por.grams / 100; gotF += food.f * por.grams / 100;
    // 🔴 LA CALORÍA DE UN ALIMENTO SALE DE SU FILA, NO DE UNA FÓRMULA. Aquí se sumaba
    // `4p + 4c + 9f`, que es una aproximación genérica, mientras el REGISTRO de la persona suma el
    // campo `kcal` de la tabla —el de la fuente oficial, con los factores de Atwater propios del
    // alimento—. Eran DOS definiciones de caloría vivas en la misma app. Medido el 2026-08-18 sobre
    // las 50 filas: **40 se separan ≥1%**, y no al azar — la fórmula genérica se pasa hasta un
    // **+28,7% en la espinaca, +26,7% en la lechuga y +25,9% en el brócoli** (su `c` es carbohidrato
    // TOTAL e incluye la FIBRA, que no da 4 kcal/g) y se queda corta un **−6,5% en la clara y −5,2%
    // en la pechuga** (USDA les aplica factores específicos: 4,27 kcal/g de proteína, no 4).
    gotK += food.kcal * por.grams / 100;
  };
  poner(prot, gP, 'prot');
  poner(carb, gC, 'carb');
  poner(carb2, gC2, 'carb');
  poner(fat, gF, 'fat');
  return {
    items,
    real: { prot_g: Math.round(gotP), carb_g: Math.round(gotC), fat_g: Math.round(gotF), kcal: Math.round(gotK) },
  };
}

// ── MENÚS: qué se combina en cada comida ────────────────────────────────
// Combinaciones que un colombiano reconoce como una comida, no como una lista de
// macros. Cada una declara su proteína, su carbohidrato y su grasa; las verduras y
// frutas acompañan (`acomp`) y no se ajustan.
// Hay VARIAS por comida a propósito: la lección del generador de rutinas (2026-08-01)
// es que un pool de UNO obliga a repetir, y un plan que sirve el mismo desayuno los 7
// días es exactamente el mismo defecto en otra pantalla.
const NUT_MENUS = {
  desayuno: [
    { pick: { prot: 'huevo', carb: 'arepa', fat: 'aguacate' }, acomp: ['tomate'] },
    { pick: { prot: 'huevo', carb: 'pan_integral', carb2: 'banano', fat: 'aguacate' }, acomp: ['tomate', 'cebolla'] },
    { pick: { prot: 'yogur_griego', carb: 'avena', carb2: 'banano', fat: 'mani' }, acomp: [] },
    { pick: { prot: 'queso_campesino', carb: 'arepa', fat: 'aguacate' }, acomp: ['papaya'] },
    { pick: { prot: 'clara', carb: 'avena', carb2: 'banano', fat: 'almendra' }, acomp: ['fresa'] },
    // 🔴 LOS 3 DE ABAJO LOS AÑADIÓ ANDRÉS (dictamen v471) Y SON EL ARREGLO DE FONDO DE LA
    // VARIEDAD. El banco decía 5 y en la práctica eran 3: medido sobre los 154 presupuestos de
    // desayuno REALES (22 personas × 7 días), `huevo+pan_integral` cabe **31 veces** y
    // `queso_campesino+arepa` **22** — y el del queso no es mala suerte, es estructural: su
    // `maxG` de 90 g lo topa en 15 g de proteína cuando el piso le pide ~23, así que NUNCA llega.
    // La causa de que los otros se pasen: los carbohidratos del banco eran los más densos de la
    // tabla (avena 389 kcal/100 g, arepa 218, pan 247) **y la avena trae 17 g de proteína por
    // 100 g**, que se suman al piso del alimento proteico y disparan las calorías.
    // Por eso los nuevos traen carbohidratos de BAJA densidad (papa 87 kcal/100 g, plátano 116)
    // y rompen el monopolio de la avena en la rama del yogur.
    // Cobertura medida al añadirlos: los presupuestos con UNA SOLA opción pasan de **15 a 0** y
    // el promedio de opciones de **2,55 a 5,12**.
    { pick: { prot: 'huevo', carb: 'papa', carb2: 'arepa', fat: null }, acomp: ['cebolla'] },       // 140/154
    { pick: { prot: 'huevo', carb: 'platano_maduro', carb2: 'arepa', fat: null }, acomp: ['tomate'] }, // 122/154
    { pick: { prot: 'yogur_griego', carb: 'pan_integral', carb2: 'banano', fat: 'almendra' }, acomp: [] }, // 135/154
  ],
  // 🔴 MERIENDAS MAGRAS (Andrés Hyp, 2026-08-03). A la merienda se le pide el 10% de las
  // calorías del día pero el 15% de la proteína (`wProt`), así que la fuente que cubra esa
  // proteína NO puede traer su propia grasa encima: con queso campesino (17 g/100 g) y huevo
  // entero (9,9 g/100 g) las dos meriendas se iban +33% y +31%, y eran TODO el exceso del día
  // (desayuno, almuerzo y cena cuadraban). Se midieron 4 caminos sobre 8 perfiles × 7 días;
  // los otros tres (bajar wProt, subir el peso calórico de la merienda, y ambos) mejoraban el
  // promedio y EMPEORABAN el peor día. Cambiar la FUENTE es el único que mejora los dos.
  // No se toca `wProt` ni los pesos de NUT_MEALS_5: el reparto de proteína en 5 tomas de
  // 25-30 g clava el umbral de leucina y es correcto.
  media: [
    { pick: { prot: 'yogur_griego', carb: null, fat: 'almendra' }, acomp: ['mango'] },
    { pick: { prot: 'yogur_griego', carb: 'banano', fat: 'mani' }, acomp: [] },
    { pick: { prot: 'atun', carb: 'pan_integral', fat: null }, acomp: ['guayaba'] },      // era queso_campesino (17 g grasa/100 g → 1)
    { pick: { prot: 'clara', carb: 'avena', fat: 'mani' }, acomp: ['mandarina'] },        // era huevo entero (9,9 g grasa/100 g → 0,2)
    { pick: { prot: 'yogur_griego', carb: 'avena', fat: 'crema_mani' }, acomp: ['pina'] },
    // 🔴 Y LA MERIENDA ESTABA IGUAL DE ESTRECHA (Andrés, dictamen v471). Luisa no era un caso
    // aislado: medido sobre los 154 presupuestos reales, **37 se quedaban con UNA sola opción**.
    // Con estos dos bajan a 22 y el promedio sube de 2,55 a 3,68.
    // ⚠️ Queda un hueco CONOCIDO y sin cerrar: **10 presupuestos no tienen NINGÚN menú factible**
    // y esos dos no los arreglan (caen al respaldo, que sirve el que menos incumple). Es la
    // esquina del piso calórico; la salida es más banco, no aflojar el filtro.
    { pick: { prot: 'yogur_griego', carb: 'pan_integral', fat: null }, acomp: ['guayaba'] },  // 92/154
    { pick: { prot: 'clara', carb: 'pan_integral', fat: null }, acomp: ['mandarina'] },       // 81/154
  ],
  almuerzo: [
    { pick: { prot: 'pollo_pechuga', carb: 'arroz', carb2: 'platano_maduro', fat: 'aceite' }, acomp: ['ensalada', 'zanahoria'] },
    { pick: { prot: 'res_magra', carb: 'papa', carb2: 'arroz', fat: 'aguacate' }, acomp: ['habichuela'] },
    { pick: { prot: 'tilapia', carb: 'yuca', carb2: 'arroz', fat: 'aceite' }, acomp: ['tomate', 'cebolla'] },
    { pick: { prot: 'lenteja', carb: 'arroz', carb2: 'platano_maduro', fat: 'aguacate' }, acomp: ['ensalada'] },
    { pick: { prot: 'cerdo_lomo', carb: 'platano_maduro', carb2: 'arroz', fat: 'aceite' }, acomp: ['brocoli'] },
    { pick: { prot: 'pollo_muslo', carb: 'papa_criolla', carb2: 'arroz', fat: 'aguacate' }, acomp: ['ahuyama'] },
    { pick: { prot: 'frijol', carb: 'arroz', carb2: 'platano_maduro', fat: 'aguacate' }, acomp: ['tomate'] },
  ],
  cena: [
    { pick: { prot: 'tilapia', carb: 'papa', carb2: 'arroz', fat: 'aguacate' }, acomp: ['ensalada'] },
    { pick: { prot: 'pollo_pechuga', carb: 'platano_verde', carb2: 'arroz', fat: 'aceite' }, acomp: ['habichuela'] },
    { pick: { prot: 'huevo', carb: 'arepa', fat: 'aguacate' }, acomp: ['tomate'] },
    { pick: { prot: 'atun', carb: 'pasta', fat: 'aceite' }, acomp: ['brocoli'] },
    { pick: { prot: 'res_molida', carb: 'arroz', carb2: 'platano_maduro', fat: 'aguacate' }, acomp: ['zanahoria', 'habichuela'] },
  ],
};

// Reparto del día en 5 tomas (decisión del PO 2026-08-01). La proteína se reparte
// EN PARTES IGUALES —se sintetiza mejor distribuida— y el resto sigue estos pesos.
const NUT_MEALS_5 = [
  { key: 'desayuno', name: 'Desayuno', w: 0.25 },
  { key: 'media', name: 'Media mañana', w: 0.10 },
  { key: 'almuerzo', name: 'Almuerzo', w: 0.30 },
  { key: 'media', name: 'Media tarde', w: 0.10 },
  { key: 'cena', name: 'Cena', w: 0.25 },
];

// ── EL PLAN DEL DÍA, con comida de verdad ───────────────────────────────
// Compone todo: objetivo del día (ciclado según se entrene o no) → reparto en 5
// tomas → cada toma resuelta en cantidades servibles.
// `dayIndex` (0-6) rota los menús para que la semana no sea el mismo plato repetido;
// las dos medias del día se desfasan entre sí para no repetir merienda.
// Puro y determinista. Sin base (faltan peso/talla/edad/sexo) → null: no se inventa.
// ── Macros de los ACOMPAÑANTES de una comida ────────────────────────────
// 🔴 Los acompañantes SE COMEN. Hasta el 2026-08-03 se mapeaban solo a NOMBRE para
// pintarlos ("con guayaba, tomate") y sus macros no entraban ni en el presupuesto de la
// comida ni en la cuenta del día → el plan SERVÍA hasta un 22% más de lo que PROMETÍA en
// su propia tarjeta, y el error pegaba más fuerte justo en quien está en déficit: medido
// sobre perfiles reales, +22,1% en Luisa (perder grasa) y +11,4% en Salomón (ganar músculo).
// A ella el motor le calculó 500 kcal de déficit y el plato escrito se lo dejaba en ~110.
// Varios acompañantes son FRUTA (guayaba 61 kcal, banano 105), no lechuga.
// Un id que no esté en la tabla (p.ej. 'ensalada', que no es un alimento) aporta 0 — no se
// inventa nada, pero queda anotado en el radar.
// PURA: recibe ids, devuelve macros. `un.g` es la ración con la que se le habla a la persona.
// La ración con la que se sirve un acompañante. Vive en UNA función porque la usan dos sitios
// —los macros de aquí y las entradas que escribe `nutPlanMealEntries`— y si se separan, el
// registro diría una guayaba distinta de la que el plato contó.
function nutAcompGrams(food) { return (food && food.un && food.un.g > 0) ? food.un.g : 100; }
function nutAcompMacros(ids) {
  let p = 0, c = 0, f = 0, kcal = 0;
  (ids || []).forEach(id => {
    const food = NUT_FOOD_BY_ID[id];
    if (!food) return;
    const g = nutAcompGrams(food);
    p += food.p * g / 100; c += food.c * g / 100; f += food.f * g / 100;
    kcal += food.kcal * g / 100;
  });
  const prot_g = Math.round(p), carb_g = Math.round(c), fat_g = Math.round(f);
  // 🔴 Y aquí pegaba MÁS FUERTE que en ningún otro sitio: los acompañantes son justo las VERDURAS,
  // que son las filas donde la fórmula genérica más se pasa (+19% a +29%). El plan contaba la
  // ensalada con `4c` incluyendo la fibra y el registro la contaba por su valor real: la misma
  // ensalada, dos números distintos, en dos pantallas a un toque de distancia.
  return { prot_g, carb_g, fat_g, kcal: Math.round(kcal) };
}

// ── ELEGIR EL MENÚ QUE DE VERDAD CABE EN LA COMIDA ──────────────────────
// 🔴 EL PLATO SOLO SABE SUMAR, NUNCA RESTAR, y ahí estaba el desbordamiento. `nutSolveMeal`
// resuelve tres alimentos con la proteína como PISO (`NUT_PROT_MIN_SHARE`): cuando la proteína
// obligatoria y la grasa **ya se pasan** del presupuesto, poner el carbohidrato en cero es lo
// único que puede hacer — y no alcanza. Nadie absorbe el sobrante y la comida se sirve de más.
//
// Medido (mujer de 45 kg sedentaria, día 2): el almuerzo pide 29 g de carbohidrato al plato y
// le sirve 69, **172 kcal de más en un solo plato**. La razón no es un error de cuentas: la
// proteína de ese menú es **fríjol, que trae 2,56 g de carbohidrato por cada gramo de proteína**.
// Para darle sus 24 g de proteína hay que servirle 270 g de fríjol, y eso son 62 g de
// carbohidrato **haga lo que haga el solver**. Ese menú es INFACTIBLE con ese presupuesto, y
// ninguna aritmética lo arregla: el fríjol es así. Lo mismo con lenteja (2,22) y, más suave,
// con el yogur griego (0,36) en los desayunos chicos.
//
// 🔒 Por eso el arreglo NO va en el solver sino en QUIÉN ELIGE EL MENÚ: se evalúa el banco
// entero, se separan los que CABEN, y la rotación de siempre corre **sobre esos**. Se conserva
// todo lo que ya funcionaba —variedad a lo largo de la semana, el desfase entre Media mañana y
// Media tarde, y que el resultado sea determinista— y solo cambia la elección cuando la de hoy
// MIENTE.
// Se compara la comida COMPLETA (plato + acompañantes) contra lo que esa comida prometió, que
// es lo que la persona se lleva a la boca; comparar solo el plato dejaría fuera la fruta, que
// es justo el otro sitio por donde se colaba (una taza de piña son 91 kcal).
// ⚠️ LA ROTACIÓN VA SOBRE LOS FACTIBLES, y hay que decir la verdad sobre eso: **es forma, no
// fondo.** Escribí primero «el primero que cabe recorriendo desde donde apunta el día», creí que
// esa era la causa de que la variedad cayera, la cambié por esto… y el SABOTAJE SALIÓ VERDE. Las
// dos son equivalentes en cobertura, y la razón es de una línea: `start` recorre TODOS los
// índices, así que cualquier menú factible `j` sale elegido el día que `start` vale `j`. Lo que
// cambia es solo QUÉ día le toca cada uno. **La variedad la arregló el UMBRAL, no esta forma.**
// Se conserva porque es la que no se degrada si algún día se aprieta el tope, pero ningún test la
// protege y no se le puede atribuir un mérito que no tiene.
// 🔒 Y si NINGUNO cabe, se devuelve el que menos se pasa: un plan feo es mejor que ningún plan,
// y quedarse con el de la rotación sería preferir el azar al mejor disponible.
// 🔴 EL UMBRAL LO ELIGIÓ EL PO (2026-08-09) SOBRE UNA CURVA MEDIDA EN LAS 21 PERSONAS REALES,
// no sobre perfiles de laboratorio. Están en tensión dos cosas y no hay punto que gane las dos:
// cuánto se pasa el plato · cuántos platos distintos ve en la semana la persona PEOR SERVIDA
// (desayuno/almuerzo/cena — el mínimo de las 21, no el promedio, que aquí esconde el caso malo):
//    sin filtro (lo de antes) → peor +14,8% · promedio +8,9%              · 5/7/5
//    20% → peor +12,1% · prom +7,7% · mejoran 14, empeoran 7             · 3/7/4
//  ▶ 15% → peor +12,1% · prom +5,9% · mejoran 17, empeoran 3             · 2/5/3   ← ELEGIDO
//    10% → peor  +8,0% · prom +3,7% · mejoran 21, empeoran 0             · 1/3/2
// 🔴 Y por eso NO se apretó más, aunque al 10% mejoren las 21 sin excepción: ahí alguien
// (Hugo C., medido) comería **EL MISMO DESAYUNO LOS 7 DÍAS**. Un plan que repite es un
// plan que se abandona — el defecto del banco de UNO que ya costó una versión en el generador de
// rutinas, y un plan abandonado sirve 0% de lo que promete, no el 96%.
// ⚠️ Que 3 personas empeoren 1-2 puntos es real y va dicho: la elección es POR COMIDA contra el
// presupuesto de esa comida, así que un día puede acumular varias comidas cerca del tope. Sale a
// cuenta (el promedio de las 21 baja de 8,9% a 5,9%) pero no es una mejora persona a persona.
const NUT_MENU_MAX_OVER = 0.15;
// Cuanto puede QUEDARSE CORTO un menu (v470 no tenia piso: aceptaba uno que servia -13,9%).
const NUT_MENU_MAX_UNDER = 0.10;
// 🔒 Y la PROTEINA aparte, mas estrecha que las calorias: es el macro que Andres protege.
const NUT_MENU_PROT_UNDER = 0.10;
function nutPickMenu(banco, start, meta, evitar) {
  if (!banco || !banco.length) return null;
  const kMeta = (meta.prot_g || 0) * 4 + (meta.carb_g || 0) * 4 + (meta.fat_g || 0) * 9;
  const evaluar = menu => {
    const ac = nutAcompMacros(menu.acomp || []);
    const sub = {
      prot_g: Math.max(0, (meta.prot_g || 0) - ac.prot_g),
      carb_g: Math.max(0, (meta.carb_g || 0) - ac.carb_g),
      fat_g: Math.max(0, (meta.fat_g || 0) - ac.fat_g),
    };
    const solved = nutSolveMeal(sub, menu.pick);
    const kReal = (solved.real.prot_g + ac.prot_g) * 4 + (solved.real.carb_g + ac.carb_g) * 4
      + (solved.real.fat_g + ac.fat_g) * 9;
    const pReal = solved.real.prot_g + ac.prot_g;
    return { menu, ac, sub, solved,
      over: kMeta > 0 ? (kReal - kMeta) / kMeta : 0,
      protRatio: (meta.prot_g || 0) > 0 ? pReal / meta.prot_g : 1 };
  };
  const todos = banco.map(evaluar);
  // 🔴 «CABER» ES BILATERAL Y POR MACRO — v470 lo miraba solo en kcal y por eso salió RECHAZADA.
  // Dos agujeros que costaron caro y los dos son de la misma familia (un total que tapa un macro):
  //  1. Sin PISO, `over <= tope` aceptaba menús que se quedan CORTOS: con 1.400 kcal de
  //     presupuesto «cabían» los 7 menús, incluido uno que servía 1.206 (−13,9%).
  //     ⚠️ ALCANCE de la cifra, que antes iba sin él: el «32 → 677 días» sale de la MALLA
  //     SINTÉTICA (136.080 días), no de nadie real. En las 22 personas reales el piso **no mueve
  //     el total del día** (−1,41% con y sin, idéntico) y por eso Andrés lo dio por inerte — pero
  //     NO lo es: muerde **por COMIDA**, que es donde vive el defecto. Quitarlo lleva las comidas
  //     servidas 10% por debajo de su propio presupuesto de **10 a 34 de 770**, y la peor comida
  //     de −12,9% a −22,9%. **El total del día TAPA la comida rota** — la misma lección del
  //     promedio que escondía el carbohidrato, y la razón de que su test sea por comida.
  //  2. Sin mirar los MACROS, un menú que cuadra en calorías y entrega 20 g menos de proteína
  //     «cabía». **A Karen le quitaba 22 g de proteína en su peor día** — y Karen es exactamente
  //     la persona por la que Andrés peleó +26 g (119→145) en `dictamen-andres-macros-2026-08-05`.
  //     Las personas bajo −20% de proteína pasaron de 116 a 1.482.
  // 🔒 LA PROTEÍNA NO SE NEGOCIA (dictamen de Andrés §1): tiene su propio mínimo y es más estrecho
  // que el de las calorías. Es el gotcha que ya estaba escrito en el repo —«toda aserción sobre un
  // total lleva su hermana POR MACRO»— y que este filtro nació ignorando.
  const cabe = c => c.over <= NUT_MENU_MAX_OVER && c.over >= -NUT_MENU_MAX_UNDER
    && c.protRatio >= 1 - NUT_MENU_PROT_UNDER;
  const caben = todos.filter(cabe);
  // 🔴 `evitar` = lo que YA se sirvió hoy de ESTE MISMO banco. Sin esto, v470 le mandaba a la
  // persona **la misma merienda a media mañana y a media tarde el 60,4% de los días** (medido en
  // 1.260 días-plan; el control en v469 daba 0,0%). Lo cazaron DOS auditorías, no yo.
  // La causa era mía y es sutil: las dos meriendas comparten banco y se separaban con un desfase
  // FIJO de 4 índices (`i * 2`), que funcionaba porque el banco SIEMPRE tenía 5. Al rotar sobre el
  // subconjunto FACTIBLE el tamaño cambia, y con un pool de 1, 2 o 4 un desfase de 4 es un
  // **no-op**: las dos comidas caen en la misma casilla, los 7 días.
  // **Un desfase constante solo separa si el módulo es constante — y desde v470 no lo es.**
  // 🔒 Y es el MISMO defecto por el que se rechazó apretar el umbral al 10% («comería el mismo
  // desayuno los 7 días»), colado por la puerta de al lado: la curva que aprobó el PO medía
  // desayuno/almuerzo/cena, y las que colisionan son las dos `media`. **Una métrica que no mira la
  // superficie afectada no es un control.**
  // 🔴 CUÁNTO INCUMPLE un menú: la PEOR de las tres condiciones, medida en la misma unidad
  // (fracción de su objetivo). Sin pesos inventados, y ninguna condición puede ignorar a las
  // otras. Aquí vivía el MISMO defecto que se arregla arriba: el desempate era `|over|`, o sea
  // CALORÍAS PURAS, así que el respaldo podía entregar el menú que peor lleva la proteína con tal
  // de cuadrar el total — puerta cerrada, ventana abierta, otra vez. Medido en la malla de 5.200
  // perfiles × 7 días contra el desempate por kcal: peor hueco de proteína del día **−13,4% →
  // −9,3%** y días bajo −10% de proteína **0,16% → 0**, pagando 15,3% → 16,7% de exceso de kcal.
  // (El desempate «la proteína a cualquier precio» que probé primero lo disparaba a 23,6%: por eso
  // NO se pondera un macro sobre otro, se minimiza el peor incumplimiento.)
  const incumple = c => Math.max(
    c.over - NUT_MENU_MAX_OVER,               // se pasa de calorías
    -NUT_MENU_MAX_UNDER - c.over,             // se queda corto de calorías
    (1 - NUT_MENU_PROT_UNDER) - c.protRatio,  // se queda corto de proteína
  );
  const menosMalo = pool => pool.reduce((a, b) => (incumple(b) < incumple(a) ? b : a));
  const usados = evitar || [];
  const noUsado = c => usados.indexOf(c.menu) < 0;
  if (!caben.length) {
    // Ninguno cabe (5,9% de las comidas, medido sobre 182.000): manda el que menos incumple,
    // pero primero entre los que HOY no se han servido. Un plan feo es mejor que ningún plan.
    const libres = todos.filter(noUsado);
    return menosMalo(libres.length ? libres : todos);
  }
  const libres = caben.filter(noUsado);
  if (libres.length) {
    const i = ((parseInt(start, 10) || 0) % libres.length + libres.length) % libres.length;
    return libres[i];
  }
  // 🔴 TODOS LOS QUE CABEN YA SE SIRVIERON HOY. Antes se repetía uno, y ahí seguía viva la mitad
  // del P0 que reportaron las dos auditorías: a quien el presupuesto le deja UN SOLO menú de
  // merienda factible, `evitar` no tiene nada que evitar y le caía **la misma merienda a media
  // mañana y a media tarde, los 7 días**. Le pasa a gente real (Luisa, medida en el respaldo del
  // 9-ago), no a un perfil sintético.
  // Se prefiere un menú DISTINTO que se sale un poco antes que el MISMO plato dos veces el mismo
  // día. Medido sobre las 21 personas reales: **merienda repetida 27,2% → 0,0%**, pagando peor
  // proteína −2,6% → −3,3% y peor exceso de kcal +10,9% → +12,6%. Los dos siguen MUY dentro de
  // sus topes, y en producción (v470) esto era 55,1% con la proteína en −20,1%.
  const otros = todos.filter(noUsado);
  if (otros.length) return menosMalo(otros);
  // Ya se sirvió el banco ENTERO hoy: repetir antes que dejarla sin comer.
  return caben[((parseInt(start, 10) || 0) % caben.length + caben.length) % caben.length];
}
function nutDayPlan(base, kind, trainDays, legDays, dayIndex) {
  const t = nutDayTarget(base, kind, trainDays, legDays);
  if (!t) return null;
  const di = ((parseInt(dayIndex) || 0) % 7 + 7) % 7;
  // 🔴 La proteína NI se reparte por igual NI sigue el tamaño de la comida: va a MITAD DE
  // CAMINO. Repartirla por igual tiene su razón nutricional (se sintetiza mejor distribuida),
  // pero produce platos absurdos: medido 2026-08-01 sobre un plan de 180 g, la media mañana
  // cargaba los mismos 36 g que el almuerzo — «6 huevos» a las diez de la mañana, visible en
  // la captura y que el texto del harness no delataba. Seguir sólo el tamaño la dejaría
  // demasiado floja en las meriendas. La mezcla da comidas creíbles sin perder el reparto.
  const nM = NUT_MEALS_5.length;
  // Menus ya servidos hoy, POR BANCO: las dos meriendas comparten el de `media`.
  const _usados = {};
  const meals = NUT_MEALS_5.map((slot, i) => {
    const banco = NUT_MENUS[slot.key] || [];
    const wProt = (slot.w + 1 / nM) / 2;   // mezcla: mitad tamaño de la comida, mitad reparto parejo
    const meta = {
      prot_g: Math.round(t.prot_g * wProt),
      carb_g: Math.round(t.carb_g * slot.w),
      fat_g: Math.round(t.fat_g * slot.w),
    };
    // El menú se elige entre los que CABEN en el presupuesto de esta comida, empezando por el
    // que le tocaba a este día (el desfase `i * 2` mantiene distintas Media mañana y Media tarde).
    // Lo que traen los acompañantes se DESCUENTA del presupuesto del plato: si la comida
    // viene con guayaba, el arroz baja. Antes el plato se calculaba como si la fruta no
    // existiera y luego la fruta se servía igual, encima.
    const elegido = banco.length ? nutPickMenu(banco, di + i * 2, meta, _usados[slot.key]) : null;
    if (elegido) (_usados[slot.key] = _usados[slot.key] || []).push(elegido.menu);
    const menu = elegido ? elegido.menu : null;
    const ac = elegido ? elegido.ac : nutAcompMacros([]);
    const solved = elegido ? elegido.solved : { items: [], real: { prot_g: 0, carb_g: 0, fat_g: 0, kcal: 0 } };
    // `real` = lo que la persona SE COME de verdad: el plato MÁS los acompañantes.
    const real = {
      prot_g: solved.real.prot_g + ac.prot_g,
      carb_g: solved.real.carb_g + ac.carb_g,
      fat_g: solved.real.fat_g + ac.fat_g,
    };
    // El total de la comida es la SUMA de lo que trae cada alimento (plato + acompañantes), no
    // una re-derivación desde los macros redondeados: así `plan.real` y lo que el REGISTRO le
    // suma a esa misma comida son EL MISMO NÚMERO.
    real.kcal = Math.round(solved.real.kcal + ac.kcal);
    return {
      name: slot.name,
      target: meta,          // lo que esa comida DEBE aportar (acompañantes incluidos)
      items: solved.items,
      acomp: menu ? (menu.acomp || []).map(a => (NUT_FOOD_BY_ID[a] ? NUT_FOOD_BY_ID[a].name : a)) : [],
      // Los NOMBRES son para pintar; los IDS son para poder registrarlos (F7). `acomp` los perdía
      // por el camino, y sin ellos «me lo comí» habría anotado el plato sin la fruta — justo el
      // 22% de más que costó v470, pero al revés.
      acompIds: menu ? (menu.acomp || []).slice() : [],
      acompReal: ac,
      real,
    };
  });
  const real = meals.reduce((a, m) => ({
    prot_g: a.prot_g + m.real.prot_g, carb_g: a.carb_g + m.real.carb_g, fat_g: a.fat_g + m.real.fat_g,
  }), { prot_g: 0, carb_g: 0, fat_g: 0 });
  real.kcal = meals.reduce((a, m) => a + m.real.kcal, 0);
  return { kind: t.kind, target: t, meals, real };
}

// ══════════════════════════════════════════════════════════════════════
// EL PLAN SE MARCA, NO SE RE-ESCRIBE (F7 · patrón 1 del estudio Fitia/MFP)
// ──────────────────────────────────────────────────────────────────────
// Hasta hoy el plan de comida y el registro eran DOS MUNDOS: la app le decía a la persona qué
// comer y con cuántos gramos, y acto seguido le pedía buscarlo y teclearlo otra vez, 3-5 veces
// al día. El dato que lo decide: **el vaso de agua, que es UN toque, lo usan 6 de 24** — nada
// que pida más esfuerzo que eso se sostiene. En Fitia el plan del día ES el registro.
// Aquí la comida del plan se convierte en entradas NORMALES del registro (el mismo
// `foodLogEntry`, el mismo snapshot de macros) para que todo lo de aguas abajo —totales,
// progreso, la ficha del coach, la poda, el merge— siga funcionando sin enterarse de nada.
//
// 🔒 LOS TRES CANDADOS, y cada uno paga un bug ya conocido de este repo:
//  1. **El id es DETERMINISTA** (`pl-<día>-<comida>-<n>`). Marcar dos veces no duplica —
//     `foodLogAdd` reemplaza por id— y dos teléfonos que marcan la misma comida producen las
//     MISMAS entradas, así que `foodLogMerge` las une en vez de servir el desayuno dos veces.
//     Un id aleatorio habría convertido el merge multi-dispositivo (E4) en un duplicador.
//  2. **Los acompañantes CUENTAN.** Es el bug que costó v470 al revés: el plato servía 22% de
//     más porque la guayaba se pintaba y no se sumaba. Si aquí se registrara solo el plato, el
//     registro quedaría por debajo de lo que el propio plan dice que la persona se está comiendo.
//  3. **Se puede DESMARCAR.** Una marca que no se puede deshacer obliga a quien tocó por error a
//     borrar cuatro entradas a mano — la misma lección de la bandeja que no se puede vaciar.
const FOODLOG_PLAN_PREFIX = 'pl-';
// Los ids que escribe el registro a mano empiezan por `fl`; los del plan, por `pl-`. Distinguirlos
// permite decir en pantalla de dónde salió cada entrada Y desmarcar solo lo que puso el plan,
// sin tocar lo que la persona anotó ella misma en esa misma comida.
function foodLogIsPlanEntry(e) { return !!e && String(e.id || '').indexOf(FOODLOG_PLAN_PREFIX) === 0; }
function _flPlanId(dayKey, mealKey, n) { return FOODLOG_PLAN_PREFIX + dayKey + '-' + mealKey + '-' + n; }
// Las entradas de registro que corresponden a UNA comida del plan. PURA.
// `idx` es la posición de la comida en el plan (0..4) y también en `FOODLOG_MEALS`: los dos
// arreglos van en el mismo orden por construcción (`NUT_MEALS_5`) y **hay un test que lo afirma**
// — si alguien reordena uno solo de los dos, el desayuno se registraría como cena.
function nutPlanMealEntries(plan, idx, now) {
  const m = ((plan && plan.meals) || [])[idx];
  const mealKey = FOODLOG_MEALS[idx];
  if (!m || !mealKey) return [];
  const dayKey = habitDayKey(now);
  const out = [];
  const add = (foodId, grams) => {
    const food = NUT_FOOD_BY_ID[foodId];
    if (!food) return;                       // un id que no está en la tabla no se inventa
    const e = foodLogEntry(food, grams, mealKey, now, () => _flPlanId(dayKey, mealKey, out.length));
    if (e) out.push(e);
  };
  (m.items || []).forEach(it => add(it.id, it.grams));
  (m.acompIds || []).forEach(id => { const f = NUT_FOOD_BY_ID[id]; if (f) add(id, nutAcompGrams(f)); });
  return out;
}
function foodLogMarkPlanMeal(foodlog, plan, idx, now) {
  let fl = _flNorm(foodlog);
  nutPlanMealEntries(plan, idx, now).forEach(e => { fl = foodLogAdd(fl, e, now); });
  return fl;
}
// Desmarcar quita SOLO lo que puso el plan en esa comida: si la persona añadió un café a mano,
// el café se queda.
function foodLogUnmarkPlanMeal(foodlog, idx, now) {
  const o = _flNorm(foodlog);
  const mealKey = FOODLOG_MEALS[idx];
  const dayKey = habitDayKey(now);
  if (!mealKey || !o.d[dayKey]) return o;
  o.d = Object.assign({}, o.d);
  const rest = o.d[dayKey].filter(e => !(foodLogIsPlanEntry(e) && e.meal === mealKey));
  if (rest.length) o.d[dayKey] = rest; else delete o.d[dayKey];
  return o;
}
function foodLogPlanMealDone(foodlog, idx, now) {
  const mealKey = FOODLOG_MEALS[idx];
  if (!mealKey) return false;
  return foodLogDay(foodlog, now).some(e => foodLogIsPlanEntry(e) && e.meal === mealKey);
}

// ── De dónde salen los macros del día ───────────────────────────────────
// 🔴 EL PLAN DEL COACH MANDA. Si él escribió kcal y macros, esos son los números y
// AVI solo los REPARTE según el día y los convierte en comida. Recalcularlos por
// nuestra cuenta sería pisarle el criterio a quien conoce a la persona — y el PO fue
// explícito: «AVI propone, el coach aprueba».
// Sin plan del coach (o incompleto) se cae a la estimación automática, y si tampoco
// hay datos del cuerpo → null: no se inventa un plan.
// Las calorías que de verdad suman unos macros. Es la CUENTA, no el titular.
function nutMacroKcal(macros) {
  const m = macros || {};
  const p = parseFloat(m.prot_g != null ? m.prot_g : m.prot) || 0;
  const c = parseFloat(m.carb_g != null ? m.carb_g : m.carbs) || 0;
  const f = parseFloat(m.fat_g != null ? m.fat_g : m.fat) || 0;
  return Math.round(p * 4 + c * 4 + f * 9);
}
const NUT_KCAL_MISMATCH = 25; // desfase que ya no es redondeo y hay que avisarle al coach

// 🔴 EL CANDADO NUMÉRICO DE MENORES VIVE AQUÍ, a la SALIDA de `nutBaseFor`, que es el punto ÚNICO
// donde se ELIGE el número que lee el asesorado: las 7 superficies (Hoy · Perfil · «Ver mi plan en
// grande» · el plato · la lista del mercado ×2 · la franja del registro) leen de aquí.
// La regla «un menor NUNCA lleva déficit» (dictamen de Andrés Hyp, 2026-08-05) vivía SOLO dentro de
// `nutritionEstimate` — o sea, la calculadora automática. Un plan ESCRITO A MANO por el coach entra
// por la otra puerta y nadie le preguntaba la edad. Medido el 2026-08-15 sobre el backup del 12-ago:
// una asesorada de 15 años con plan escrito de 1.771 kcal y gasto de 1.910 comía un 7,3% POR DEBAJO
// de lo que gasta, todos los días, mientras su pantalla le explicaba «estás comiendo en balance».
// Puerta cerrada, ventana abierta: la misma clase que el filtro de lesiones y el calentamiento
// (v424), y que el candado de TEXTO de v449 — que sí cubre sus 3 rutas, pero solo protege el TEXTO.
// El plato se arma con los MACROS, así que subir el titular a secas no serviría de nada: se escalan
// los tres en la MISMA proporción (respeta el reparto que eligió el coach, corrige solo el total) y
// el faltante del redondeo se cierra con carbohidrato, para que el piso se cumpla SIEMPRE — un
// candado que afirma el signo y no la dosis deja pasar el defecto que lo motivó (lección de v482).
// Margen del piso sobre el gasto y techo de proteína del menor: los dos DICTADOS por Andrés Hyp
// (2026-08-15) con su medición al lado. El 1,05 sale del margen REAL del plato (−5,3% a +11,4%),
// no de una intuición sobre el crecimiento; el 2,2 g/kg es sobre peso de REFERENCIA, no de báscula.
const NUT_MENOR_PISO_MARGEN = 1.05;
const NUT_MENOR_PROT_MAX = 2.2;
// Y el otro lado de la banda (REGLA 3 del mismo dictamen, 2026-08-15): un menor tampoco lleva
// superávit libre. Tope general +10% del gasto, y **cero superávit** si su IMC lo pone en
// sobrepeso para su edad y su sexo — ahí su dirección es mantenimiento y el músculo lo pone el
// entrenamiento, no el exceso de comida. Cuando el IMC manda, el techo ES el piso: no queda una
// franja donde elegir, queda un número.
const NUT_MENOR_TECHO_MARGEN = 1.10;
// Un gramo de carbohidrato son 4 kcal, así que un techo nunca cae en un número exacto: se llega a
// él con un grano de 3 kcal de holgura. Sin esta holgura el recorte NO ES IDEMPOTENTE —la segunda
// pasada volvía a «recortar» su propio redondeo y pisaba el `kcalAntes` del aviso con un número
// que no era el original (cazado midiendo: decía «antes 2.697» cuando el plan real era 2.917)—
// y el mismo grano es el que le sobra al detector de contradicciones para no marcar la franja.
const NUT_MENOR_GRANO = 3;
function nutMinorTecho(tdee, client, weightKg) {
  if (!(tdee > 0) || !client || !isMenor(client)) return null;
  const margen = nutMinorBmiOver(client, weightKg) ? NUT_MENOR_PISO_MARGEN : NUT_MENOR_TECHO_MARGEN;
  return Math.round(tdee * margen);
}
// El gasto del menor se calcula en UN solo sitio: el piso y el techo son los dos bordes de la
// misma banda, y si cada uno lo dedujera por su cuenta podrían acabar mirando números distintos.
// Sin sexo declarado no hay gasto que calcular — y quien pregunte recibe `null`, no una suposición.
function nutMinorTdee(client, weightKg) {
  const sx = client && (client.sex === 'M' || client.sex === 'F') ? client.sex : null;
  if (!sx) return null;
  const w = parseFloat(weightKg != null && weightKg !== '' ? weightKg : client.weight);
  return calcTDEE(calcTMB(w, client.height, client.age, sx), client.activityFactor);
}
function nutMinorFloorBase(base, client, weightKg) {
  if (!base || !base.macros || !client || !isMenor(client)) return base;
  const w = parseFloat(weightKg != null && weightKg !== '' ? weightKg : client.weight);
  const tdee = nutMinorTdee(client, w);
  // 🔴 Sin gasto conocido NO se inventa un piso — pero TAMPOCO se calla: el plan sigue como está y
  // se MARCA, para que el coach vea que a esta persona el candado no la está cubriendo. Fallar en
  // silencio era el hallazgo L3 de Lucas: las dos puertas degradaban al revés (la calculadora se
  // cierra y pide datos; el plan escrito se abría y servía). Un candado que falla mudo no es un
  // candado. Hoy le toca a Sebastián, 17 años, que no declara sexo.
  if (!tdee) return Object.assign({}, base, { minorFloorUnknown: true });
  if (!(base.kcalObj > 0)) return base;
  // El piso NO es el gasto pelado: es gasto × 1,05. No por el crecimiento (son 1-2%, FAO/WHO/UNU
  // 2004) sino porque EL PLATO entrega entre −5,3% y +11,4% de lo que promete — con el piso clavado
  // en el gasto exacto, la menor real seguía comiendo −5,1% en su peor día. El piso tiene que
  // absorber el margen del plato o no es un piso. Dictamen de Andrés Hyp, 2026-08-15.
  const piso = Math.round(tdee * NUT_MENOR_PISO_MARGEN);
  if (base.kcalObj >= piso) return base;
  const factor = piso / base.kcalObj;
  // Techo de proteína: escalar sin tope convierte un plan escrito muy bajo en un disparate — un
  // plan de 1.000 kcal daría 287 g = 5,5 g/kg. Hoy no mueve a nadie (por eso el test lo fuerza).
  const ref = nutRefWeight(w, client.height) || w;
  const protTecho = Math.round(ref * NUT_MENOR_PROT_MAX);
  const macros = {
    prot_g: Math.min(Math.round(base.macros.prot_g * factor), protTecho),
    carb_g: Math.round(base.macros.carb_g * factor),
    fat_g: Math.round(base.macros.fat_g * factor),
  };
  macros.kcal = nutMacroKcal(macros);
  // El faltante (del redondeo, y de la proteína que el techo no dejó subir) va a carbohidrato, que
  // es el macro flexible. Así el piso se cumple SIEMPRE: un candado que afirma el signo y no la
  // DOSIS deja pasar el defecto que lo motivó (v482).
  if (macros.kcal < piso) {
    macros.carb_g += Math.ceil((piso - macros.kcal) / 4);
    macros.kcal = nutMacroKcal(macros);
  }
  return Object.assign({}, base, {
    kcalObj: macros.kcal, macros,
    minorFloor: {
      tdee, piso, kcalAntes: base.kcalObj, factor: Math.round(factor * 1000) / 1000,
      protTope: macros.prot_g >= protTecho,
    },
  });
}

// 🔴 EL OTRO LADO DEL CANDADO. El de v485 solo miraba hacia abajo, y hacia arriba sí había gente:
// medido el 2026-08-15 sobre la base real, una asesorada de 16 años con IMC 26,4 —sobrepeso para
// su edad en la referencia de la OMS— recibía **+350 kcal/día, todos los días**, y no lo escribió
// nadie: sale de la calculadora, porque su objetivo dice «Ganar músculo». Un candado que solo
// mira un lado no es medio candado: es un candado que enseña a confiar en la puerta.
// El recorte sale del CARBOHIDRATO, que es el macro flexible (mismo criterio que el piso), y la
// proteína se queda donde está —con el techo de 2,2 g/kg de REGLA 1— porque bajarla es
// exactamente lo que no se hace cuando se recorta energía. Si el carbohidrato ya está en su
// suelo, **el que cede es el TECHO, no el plato**: dejar a alguien sin carbohidrato para cumplir
// un tope es el defecto del 0-carb de v428 puesto del revés. Cuando cede, se dice (`apretado`).
function nutMinorCapBase(base, client, weightKg) {
  if (!base || !base.macros || !client || !isMenor(client)) return base;
  if (!(base.kcalObj > 0)) return base;
  const w = parseFloat(weightKg != null && weightKg !== '' ? weightKg : client.weight);
  const tdee = nutMinorTdee(client, w);
  if (!tdee) return base;                       // sin gasto no hay techo (el piso ya lo MARCA)
  const techo = nutMinorTecho(tdee, client, w);
  if (!techo || base.kcalObj <= techo + NUT_MENOR_GRANO) return base;
  const ref = nutRefWeight(w, client.height) || w;
  const prot_g = Math.min(base.macros.prot_g, Math.round(ref * NUT_MENOR_PROT_MAX));
  const fat_g = base.macros.fat_g;
  const carbMin = Math.round(ref * NUT_CARB_MIN_G_KG);
  // El residuo del redondeo se cierra HACIA ARRIBA a propósito. Cuando el IMC manda, techo y piso
  // son el MISMO número y un gramo de carbohidrato son 4 kcal: hay que caer de un lado. Pasarse
  // 3 kcal de un techo (una regla de dirección) es preferible a quedarse 3 por debajo de un piso
  // (una promesa de dosis, y la que v485 pagó caro). Así el piso de la banda queda en no-op.
  let carb_g = Math.ceil((techo - prot_g * 4 - fat_g * 9) / 4);
  const apretado = carb_g < carbMin;
  if (apretado) carb_g = carbMin;
  const macros = { prot_g, carb_g: Math.max(0, carb_g), fat_g };
  macros.kcal = nutMacroKcal(macros);
  return Object.assign({}, base, {
    kcalObj: macros.kcal, macros,
    minorCap: {
      tdee, techo, kcalAntes: base.kcalObj, apretado,
      sobrepeso: !!nutMinorBmiOver(client, w),
    },
  });
}

// La BANDA completa, y en este orden a propósito: primero el techo, el piso al final. Cuando el
// IMC manda, techo y piso son el MISMO número y el redondeo del recorte puede dejar la cifra 1-3
// kcal por debajo; que la última palabra la tenga el piso hace que la promesa «ningún menor por
// debajo de su gasto» siga siendo exacta, y que la que se pase por 3 kcal sea la del techo, que
// es una regla de dirección, no de dosis.
function nutMinorBandBase(base, client, weightKg) {
  return nutMinorFloorBase(nutMinorCapBase(base, client, weightKg), client, weightKg);
}

function nutBaseFor(client, nut, weightKg) {
  const k = parseFloat(nut && nut.kcal);
  const p = parseFloat(nut && nut.prot);
  const c = parseFloat(nut && nut.carbs);
  const f = parseFloat(nut && nut.fat);
  if (k > 0 && p > 0 && c > 0 && f > 0) {
    // 🔴 El titular que escribió el coach y la suma de SUS PROPIOS macros no siempre cuadran
    // (medido 2026-08-04: 6 de 10 planes, y el de Nayla por 240 kcal/día). El plato se arma con
    // los MACROS, así que el titular escrito es el número que miente: se muestra el DERIVADO y el
    // desfase viaja para que el coach lo vea y arregle uno de los dos. Cambiar el número y dejar
    // el titular viejo sería el mismo error de v428 (anunciar un déficit mientras se sirve otra cosa).
    const macros = { prot_g: Math.round(p), carb_g: Math.round(c), fat_g: Math.round(f) };
    macros.kcal = nutMacroKcal(macros);
    // `desfase` se calcula ANTES del piso a propósito: describe la contradicción del COACH (su
    // titular contra sus propios macros), no el efecto de nuestro candado. Mezclarlos le echaría
    // encima la culpa de algo que hicimos nosotros — el error de v471 con el botón «✨ Generar».
    // v730 · el piso del embarazo va ANTES de la banda de menores (orden de Andrés: embarazo → techo → piso de menores).
    return nutMinorBandBase(nutEmbFloorBase({
      origen: 'coach', kcalObj: macros.kcal, macros,
      kcalEscrito: Math.round(k), desfase: macros.kcal - Math.round(k),
    }, client, weightKg), client, weightKg);
  }
  const est = nutritionEstimate(client, weightKg);
  if (!est || !est.macros) return null;
  // 🔴 ESTA RAMA SÍ ES IDEMPOTENTE AHORA, Y ANTES NO LO ERA — decía serlo en este mismo comentario.
  // `nutritionEstimate` aplicaba la regla «un menor no lleva déficit» pero NO el piso ×1,05, que
  // v485 dejó solo aquí. Resultado medido el 2026-08-18 sobre la base real: a una asesorada de 16
  // años la habitación de Nutrición le decía **2.111 kcal** y «Hoy», el plato y la lista del
  // mercado **2.219** — 108 kcal para el MISMO plan, a un toque de distancia, porque esas dos
  // pantallas leen `nutritionEstimate` directo y estas leen la salida de aquí. Ahora la banda vive
  // DENTRO de la estimación, así que las dos puertas devuelven el mismo número y este paso no
  // mueve nada; se deja igual porque la garantía tiene que ser de la SALIDA de `nutBaseFor`, no de
  // una de sus ramas ni de que quien toque la otra puerta mañana se acuerde de la regla.
  const b = nutMinorBandBase({ origen: 'estimado', kcalObj: est.kcalObj, macros: est.macros, tdee: est.tdee }, client, weightKg);
  if (est.minorFloor && !b.minorFloor) b.minorFloor = est.minorFloor;
  if (est.minorCap && !b.minorCap) b.minorCap = est.minorCap;
  if (est.minorFloorUnknown) b.minorFloorUnknown = true;
  return b;
}

// ══════════════════════════════════════════════════════════════════════
// UNA SOLA VERDAD PARA LAS DOS PANTALLAS (v435)
// ──────────────────────────────────────────────────────────────────────
// El PO reportó «hay dos planes de nutrición y son diferentes». Medido el 2026-08-04 sobre los 21
// asesorados: el kcal BASE sí coincide, pero «Hoy» muestra el objetivo DEL DÍA (que se mueve con
// el tipo de entreno) y «Perfil» muestra el número FIJO de la semana. A Karen le salían 2.227 el
// domingo, 2.395 el martes y 2.507 el lunes contra los 2.400 del perfil: hasta 173 kcal de
// diferencia, sin una sola línea que explicara por qué. Está bien calculado y aun así, en pantalla,
// son dos números que se contradicen.
// `nutWeekTargets` es el reparto COMPLETO de la semana. Las dos pantallas leen de aquí: «Hoy» toma
// su día y «Perfil» pinta los siete. Puro.
const NUT_WEEK_DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
function nutWeekTargets(base, routines) {
  if (!base || !base.macros) return null;
  const shape = nutWeekShape(routines);
  const rs = Array.isArray(routines) ? routines : [];
  const days = NUT_WEEK_DAYS.map((name, i) => {
    const rut = rs.find(r => r && r.day === name) || null;
    const kind = nutDayKind(rut);
    return { dayIndex: i, day: name, kind, routineName: (rut && rut.name) || '', target: nutDayTarget(base, kind, shape.trainDays, shape.legDays) };
  });
  // El total de la semana NO cambia con el reparto: es la promesa que sostiene todo esto.
  const semana = days.reduce((t, d) => t + ((d.target && d.target.kcal) || 0), 0);
  return { days, shape, baseKcal: base.kcalObj, semanaKcal: semana, promedioKcal: Math.round(semana / 7) };
}

// ══════════════════════════════════════════════════════════════════════
// LA LISTA DEL MERCADO (patrón 4 del estudio de Fitia/MFP)
// ──────────────────────────────────────────────────────────────────────
// Fitia LA COBRA (está en su plan de pago) y AVI ya tiene todo lo necesario: los 7 días
// resueltos, con sus alimentos y sus gramos. Esto es sumar y agrupar — la mejor relación
// impresión/costo de lo que quedaba del estudio.
//
// 🔴 LO QUE SE COMPRA NO ES LO QUE SE SIRVE, y hay DOS diferencias que no se pueden callar:
//  1. **`maxG` NO se aplica aquí.** Es el tope de UNA ración («no le sirvas 400 g de clara de
//     huevo de una sentada»), no de la compra de la semana. Aplicarlo dejaría la lista pidiendo
//     200 g de clara para siete días. Hay un test que lo afirma, porque el reflejo de reusar
//     `nutPortionText` —que sí lo aplica— es fortísimo.
//  2. **La tabla habla de comida LISTA PARA COMER** (cocida cuando aplica): 1 kg de arroz cocido
//     no es 1 kg de arroz crudo. **Aquí NO se inventa el factor de conversión**: no hay fuente
//     citable por alimento, y un factor inventado es un número falso internamente coherente — la
//     clase de la yuca, que ya costó que el motor recetara un 22% de menos.
//     🔴 **CÓMO SE DECÍA ANTES, Y POR QUÉ ESTABA MAL (dictamen de Andrés Hyp, 13-ago).** Se
//     MARCABA alimento por alimento derivando la marca de su propio NOMBRE (`/cocid[ao]s?/`). Eso
//     parecía el candado derivado de siempre y era un colador, porque **la tabla entera es
//     cocido-base y solo algunos alimentos lo dicen en el nombre**: las 6 carnes (pechuga 165 kcal
//     y 31 g de proteína son valores COCIDOS — la cruda no llega, no cabe con 70-75% de agua)
//     **no se marcaban**, así que la lista pedía 1,4 kg de pechuga para que quedara 1 kg servido:
//     **~28% menos proteína de la semana, todas las semanas, sin un solo aviso.**
//     Y el aviso que sí salía estaba **al revés para la mayoría**, porque no hay UN mecanismo
//     sino TRES: ① ABSORCIÓN (arroz, pasta, granos: se compran secos y ganan agua → comprar
//     MENOS), ② MERMA (las carnes: pierden 25-33% de agua → comprar MÁS) y ③ CÁSCARA (papa,
//     yuca, plátano: la cocción es neutra —hervir papa pelada rinde 1,00— y lo que cambia el peso
//     es la parte que se bota → comprar MÁS). El texto viejo decía «crudo pesa menos»: cierto
//     para ①, **falso para ② y ③**. Acertaba en 5 de 17 alimentos.
//     ✅ **DECISIÓN DEL PO (13-ago): se quita el marcado por alimento y va UNA frase completa.**
//     Marcar 10 y dejar 6 sin marcar es peor que no marcar ninguno: el chip en el arroz le dice a
//     la persona, sin decirlo, que la pechuga SÍ es peso de compra — puerta cerrada, ventana
//     abierta. La frase es incondicional a propósito: si dependiera de detectar alimentos
//     afectados, el alimento que el detector no vea vuelve a salir mudo, que es este mismo bug.
//     ⏭️ Cerrarlo de verdad = CONVERTIR con los factores que ya trajo Andrés con fuente (TCAC
//     2018 con página · USDA Cooking Yields R2 2014). ⚠️ Al hacerlo: `un.g` es unidad de RACIÓN,
//     no de compra, así que la conversión va ANTES de dividir en unidades o la cuenta de «19
//     papas» sale mal en silencio.
// 🔴 EL TEXTO VIVE EN UNA SOLA CONSTANTE. Lo leen la pantalla Y el texto de WhatsApp: si cada
// una escribe el suyo, se separan a la primera corrección (familia v435/v444).
const NUT_SHOP_NOTA = 'Ojo: estos pesos son de la comida ya lista para comer. En el mercado el peso es otro: '
  + 'el arroz, la pasta y los granos pesan menos crudos, y las carnes, la papa, la yuca y el plátano pesan más.';
const NUT_SHOP_GROUPS = [
  ['prot', 'Proteína'],
  ['carb', 'Harinas, granos y tubérculos'],
  ['verd', 'Verduras'],
  ['fruta', 'Frutas'],
  ['fat', 'Grasas y frutos secos'],
];
function nutShopQty(food, grams) {
  const g = Math.round(parseFloat(grams) || 0);
  if (!food || !(g > 0)) return null;
  // En el mercado el kilo es la unidad: «1,2 kg» se lee, «1.240 g» hay que traducirlo.
  const peso = g >= 1000 ? String(Math.round(g / 100) / 10).replace('.', ',') + ' kg' : g + ' g';
  const un = food.un;
  // Se compran unidades ENTERAS y se redondea HACIA ARRIBA: nadie compra 11,3 huevos, y que
  // sobre un huevo es un problema mucho menor que quedarse corto el viernes.
  const n = (un && un.g > 0) ? Math.ceil(g / un.g) : null;
  const cuenta = n ? String(n) + ' ' + (n > 1 ? _nutPlural(un.label) : un.label) : null;
  // 🔴 LA MEDIDA DE RACIÓN NO ES LA MEDIDA DE COMPRA. `un` existe para decirle a la persona
  // cuánto SERVIRSE («un octavo de aguacate»), y sumada a la semana produce cantidades que en
  // un mercado no significan nada: «13 octavos de aguacate», «32 claras», «13 vasos de yogur».
  // Al mercado se va con el peso, salvo en lo que de verdad se compra por unidad — y eso es
  // una propiedad del ALIMENTO, no algo que se pueda deducir de su etiqueta, así que se declara
  // en la tabla (`compra:'un'`, 14 alimentos) donde el PO y Andrés pueden revisarla.
  const porUnidad = food.compra === 'un' && !!cuenta;
  return {
    grams: g, peso, n, porUnidad,
    text: porUnidad ? cuenta : peso,      // lo que se lee grande: con lo que se actúa
    // 🔴 La ayuda de al lado SOLO en lo que se compra por unidad («12 huevos · 575 g»). Al revés
    // no sirve: poner «13 octavos» debajo de «375 g de aguacate» devuelve por la puerta de atrás
    // el ruido que `compra:'un'` existe para quitar. Cada línea, UN número con el que actuar.
    sub: porUnidad ? peso : null,
  };
}
function nutShoppingList(base, routines) {
  if (!base || !base.macros) return null;
  const shape = nutWeekShape(routines);
  const rs = Array.isArray(routines) ? routines : [];
  const acum = Object.create(null);
  let dias = 0;
  NUT_WEEK_DAYS.forEach((name, i) => {
    const rut = rs.find(r => r && r.day === name) || null;
    const plan = nutDayPlan(base, nutDayKind(rut), shape.trainDays, shape.legDays, i);
    if (!plan) return;
    dias++;
    plan.meals.forEach(m => {
      (m.items || []).forEach(it => {
        if (it && it.id && it.grams > 0) acum[it.id] = (acum[it.id] || 0) + it.grams;
      });
      // Los acompañantes se COMPRAN igual que el plato: es la misma lección de F7 (si la fruta
      // no entra, la lista manda a la persona al mercado sin la mitad de lo que va a comer).
      (m.acompIds || []).forEach(id => {
        const f = NUT_FOOD_BY_ID[id];
        if (f) acum[id] = (acum[id] || 0) + nutAcompGrams(f);
      });
    });
  });
  if (!dias) return null;
  const grupos = NUT_SHOP_GROUPS.map(([rol, name]) => ({
    rol, name,
    items: Object.keys(acum)
      .filter(id => NUT_FOOD_BY_ID[id] && NUT_FOOD_BY_ID[id].rol === rol)
      .map(id => Object.assign({ id, name: NUT_FOOD_BY_ID[id].name, rol }, nutShopQty(NUT_FOOD_BY_ID[id], acum[id])))
      .sort((a, b) => b.grams - a.grams || a.name.localeCompare(b.name)),
  })).filter(g => g.items.length);
  const items = grupos.reduce((a, g) => a + g.items.length, 0);
  // `nota` viaja CON la lista para que las dos superficies pinten la misma, sin poder elegir.
  return { dias, grupos, items, nota: NUT_SHOP_NOTA };
}
// El mismo contenido en texto plano, para mandarlo por WhatsApp o pegarlo donde sea. Pura:
// recibe la lista ya armada, NO la vuelve a calcular (o serían dos verdades a un toque).
function nutShoppingText(lista, nombre) {
  if (!lista || !lista.grupos || !lista.grupos.length) return '';
  const l = ['🛒 Mi lista del mercado' + (nombre ? ' — ' + nombre : ''), 'Para ' + lista.dias + ' días de plan', ''];
  lista.grupos.forEach(g => {
    l.push(g.name.toUpperCase());
    g.items.forEach(i => l.push('• ' + i.name + ': ' + i.text + (i.sub ? ' (' + i.sub + ')' : '')));
    l.push('');
  });
  l.push(lista.nota || NUT_SHOP_NOTA);
  return l.join('\n').trim();
}

// nutDayNote: la línea que explica por qué HOY el número no es el de la semana. Sin esto, las dos
// pantallas se contradicen a la vista aunque por dentro estén bien. Pura; devuelve '' si no hay
// nada que explicar (el día que coincide con la base no necesita disculpa).
function nutDayNote(kind, dayKcal, baseKcal) {
  const d = Math.round(parseFloat(dayKcal) || 0);
  const b = Math.round(parseFloat(baseKcal) || 0);
  if (!d || !b) return '';
  const dif = d - b;
  if (Math.abs(dif) < 25) return ''; // ruido de redondeo: no vale la pena explicarlo
  const cuanto = Math.abs(dif) + ' kcal';
  if (kind === 'pierna') return 'Hoy entrenas pierna, así que llevas ' + cuanto + ' más de carbohidrato. En la semana comes lo mismo.';
  if (kind === 'entreno') return dif > 0
    ? 'Hoy entrenas, así que llevas ' + cuanto + ' más de carbohidrato. En la semana comes lo mismo.'
    : 'Hoy llevas ' + cuanto + ' menos que tu promedio: el carbohidrato se corre a los días de pierna. En la semana comes lo mismo.';
  return 'Hoy descansas, así que llevas ' + cuanto + ' menos de carbohidrato. En la semana comes lo mismo.';
}

// Cuenta los días del plan y cuántos son de pierna/full body — lo que `nutDayTarget`
// necesita para repartir el carbohidrato SIN cambiar el total de la semana.
function nutWeekShape(routines) {
  const rs = Array.isArray(routines) ? routines.filter(r => r && (r.exercises || []).length) : [];
  let leg = 0;
  rs.forEach(r => { if (nutDayKind(r) === 'pierna') leg++; });
  return { trainDays: rs.length || 3, legDays: leg };
}

// ── LA REVISIÓN PARA EL COACH ───────────────────────────────────────────
// «AVI propone, el coach aprueba» (decisión del PO 2026-08-01, mismo candado que el
// plan de choque): esto NO cambia nada, sólo dice qué tan lejos está el plan que la
// persona tiene hoy de lo que su cuerpo necesita. El coach decide.
// Devuelve null si no hay con qué comparar — jamás una alarma sin sustento.
const NUT_REVIEW_MIN_GAP = 300;   // kcal de diferencia para que valga la pena avisar
function nutPlanReview(client, currentPlan, weightKg) {
  const base = nutritionEstimate(client, weightKg);
  if (!base || !base.kcalObj) {
    // Sin peso/talla/edad/sexo no se puede opinar: se pide el dato, no se inventa el plan.
    return { status: 'sin_datos', falta: ['peso', 'estatura', 'edad', 'sexo'].filter(k => {
      if (k === 'peso') return !(parseFloat(weightKg != null && weightKg !== '' ? weightKg : (client || {}).weight) > 0);
      if (k === 'estatura') return !((client || {}).height > 0);
      if (k === 'edad') return !((client || {}).age > 0);
      return (client || {}).sex !== 'M' && (client || {}).sex !== 'F';
    }) };
  }
  const actual = parseFloat(currentPlan && currentPlan.kcal);
  if (!actual) return { status: 'sin_plan', sugerido: base.kcalObj, base };
  // 🔴 UN PLAN PUEDE ESTAR NUMÉRICAMENTE PERFECTO Y AUN ASÍ MENTIR SOBRE SÍ MISMO, y hasta hoy
  // este revisor solo sabía mirar números. Medido el 15-ago sobre los 10 planes escritos: Luisa
  // (objetivo «Perder grasa») tiene desfase **0** —su déficit es exactamente el que le toca— pero
  // su plan quedó rotulado `mantenimiento` de una plantilla vieja, así que su app le explica
  // «estás comiendo en balance: lo que gastas» mientras baja de peso a propósito. Igual Karen, e
  // igual Salomón al revés (gana músculo leyendo «balance»). Son 3 de 10 y **ninguno disparaba
  // ningún aviso**: el único detector vivía dentro del editor de nutrición, así que solo existía
  // si el coach reabría a esa persona. Detectar en el editor y callar sobre lo guardado deja vivos
  // exactamente los casos que ya estaban ahí — el mismo defecto de forma que v485 le cerró a los
  // menores. El rótulo se compara contra lo que de verdad se SIRVE (`nutBaseFor`), no contra el
  // titular escrito, porque desde v485 pueden no ser el mismo número.
  const _srv = (typeof nutBaseFor === 'function') ? nutBaseFor(client, currentPlan, weightKg) : null;
  const _kcalSirve = (_srv && _srv.kcalObj) || actual;
  const rotulo = (typeof nutWhyKey === 'function') ? nutWhyKey(currentPlan, client, weightKg) : null;
  const mismatch = nutGoalMismatch(rotulo, _kcalSirve, base.tdee, client);
  const gap = Math.round(actual - base.kcalObj);
  // La dosis de proteína se mide sobre lo que se SIRVE (`_srv.macros`), no sobre lo escrito: desde
  // v485 pueden no ser el mismo número, y auditar el titular es auditar algo que nadie se come.
  const prot = (_srv && _srv.macros) ? nutProtCheck(client, _srv.macros, weightKg) : null;
  // 🔴 UN UMBRAL DE TOLERANCIA NO SIRVE PARA MEDIR UNA REGLA DURA. `NUT_REVIEW_MIN_GAP` (300 kcal)
  // se derivó midiendo planes de ADULTOS, donde la pregunta es «¿cuánto se desvía?». Para un menor
  // la pregunta es otra: CUALQUIER déficit rompe la regla del dictamen, no es cuestión de grados.
  // Con el umbral de adulto, la menor real (−135 kcal) daba `status:'ok'` y la ficha del coach se
  // quedaba MUDA: el único aviso vivía dentro del editor, así que él podía no enterarse nunca de
  // que la app le subió el plan. Detectar en el editor y callar sobre lo guardado deja vivos justo
  // los casos que ya existían — el mismo defecto que sigue abierto para los adultos. (Sofía, v485.)
  if (isMenor(client) && gap < 0) {
    return { status: 'menor_bajo_gasto', gap, actual, sugerido: base.kcalObj, base, rotulo, mismatch, prot };
  }
  // El espejo exacto del de arriba, y por la misma razón: la regla no admite grados, así que no
  // puede vivir debajo del umbral de 300 kcal de los adultos. Si el techo actuó, el coach está
  // escribiendo un número que NO es el que su asesorada come, y tiene que enterarse sin abrirle
  // el editor. `minorCap` viene de la misma función que decide lo que ella ve, no de una cuenta
  // paralela — la lección de v485 sobre los oráculos que calculan por su cuenta.
  if (isMenor(client) && _srv && _srv.minorCap) {
    return { status: 'menor_sobre_techo', gap, actual, sugerido: base.kcalObj, base, rotulo, mismatch, prot, sirve: _kcalSirve, cap: _srv.minorCap };
  }
  // 🔴 EL ORDEN CAMBIÓ EN v496, y no por gusto: `rotulo_miente` iba ANTES que `desviado` y su
  // tarjeta afirma «sus números están bien, lo que está mal es la etiqueta». Cuando las DOS cosas
  // fallan a la vez, esa frase es falsa y manda al coach a arreglar lo que no toca. Se destapó
  // simulando el arreglo de un asesorado real: al corregirle el objetivo, su plan quedaba 387 kcal
  // por encima Y con el rótulo cambiado, y la app le decía que las cifras estaban bien.
  // Ahora manda el NÚMERO (que es la palanca grande) y el rótulo VIAJA en el resultado para que la
  // ficha lo diga en una línea de más. El caso de v486 —cifras perfectas, rótulo mentiroso— sigue
  // intacto: ahí el hueco es 0, así que `desviado` no se dispara y gana `rotulo_miente`.
  // 🔒 La decisión se toma sobre lo que se SIRVE, no sobre el titular escrito — el mismo principio
  // que v486 aplicó al rótulo, extendido al número. Con un plan descuadrado (titular 2.200, macros
  // 1.636) el titular dice «+470 sobre lo que le corresponde» y el plato dice «−94»: headlinear el
  // desvío con un número que nadie se come mandaría a corregir lo que no es. De ese caso ya se
  // ocupa, antes que este revisor, la tarjeta de desfase de la ficha.
  // ⚠️ …pero «lo que se sirve» solo EXISTE si el coach escribió los macros: un plan con titular y
  // nada más lo resuelve la estimación, y entonces el número que hay que juzgar es el que él
  // escribió. Sin esta rama, un plan de «2.400 kcal» a secas se comparaba consigo mismo y daba 0.
  const _conMacros = !!(_srv && _srv.origen === 'coach');
  const gapSirve = _conMacros ? Math.round(_kcalSirve - base.kcalObj) : gap;
  if (Math.abs(gapSirve) >= NUT_REVIEW_MIN_GAP) {
    // Qué significa la desviación PARA SU OBJETIVO — es lo que le importa al coach.
    const g = _norm((client || {}).goal || '');
    let riesgo = null;
    if (gapSirve > 0 && (g.includes('perd') || g.includes('grasa') || g.includes('defin'))) riesgo = 'come_de_mas_para_bajar';
    else if (gapSirve < 0 && (g.includes('gan') || g.includes('musc') || g.includes('masa'))) riesgo = 'come_de_menos_para_subir';
    return { status: 'desviado', gap: gapSirve, actual: _conMacros ? _kcalSirve : actual, sugerido: base.kcalObj, riesgo, base, rotulo, mismatch, prot, sirve: _kcalSirve };
  }
  // El número puede estar bien y el RÓTULO mentir: es un defecto propio, con su propio estado.
  if (mismatch) return { status: 'rotulo_miente', gap, actual, sugerido: base.kcalObj, base, rotulo, mismatch, prot, sirve: _kcalSirve };
  // 🔴 Y LA PROTEÍNA, que hasta v496 no miraba NADIE. El revisor juzgaba calorías y rótulo, así que
  // decía «ok» a 4 de los 10 planes escritos que están entre 25 y 37 g POR DEBAJO de la doctrina y
  // a uno que está 26 g POR ENCIMA del techo de 2,2 g/kg. Es el punto 1 del dictamen de Andrés Hyp
  // del 2026-08-05, y su nota lo dice entero: «todas mujeres, todas en Perder grasa o Recomposición,
  // que es el cubo donde la proteína alta importa MÁS; mientras eso no entre, cada plan nuevo que se
  // escriba va a nacer con la misma brecha».
  if (prot && prot.dir) return { status: 'proteina_fuera', gap, actual, sugerido: base.kcalObj, base, rotulo, mismatch, prot, sirve: _kcalSirve };
  return { status: 'ok', gap, actual, sugerido: base.kcalObj, base, rotulo, mismatch, prot };
}

// ── ¿LA PROTEÍNA DEL PLAN ESTÁ EN SU DOSIS? ─────────────────────────────────────────────
// Se juzga en **g por kg de peso de REFERENCIA**, que es el idioma del dictamen y el único que no
// se descuadra con la grasa corporal (dosificar sobre el peso de báscula es lo que v428 arregló).
// La tolerancia (±0,3 g/kg) NO se eligió a ojo: se derivó de los VEREDICTOS de Andrés sobre los 10
// planes escritos, midiendo el 2026-08-18. Él marcó a Carla (−0,56), Karen (−0,47), Nadia
// (−0,41) y Luisa (−0,40) como cortas y a Mario (+0,37) como pasado del techo; y dio por buenos a
// Nayla (−0,20), Salomón (+0,06) y Andrea (−0,01). **±0,3 es el único corte que reproduce sus 9
// veredictos**, y tiene aire a los dos lados (el peor aprobado está en 0,20 y el mejor marcado en
// 0,37). Con ±0,25 entraría el plan del propio coach, que él no juzgó.
const NUT_PROT_TOL_G_KG = 0.3;
function nutProtCheck(client, servido, weightKg) {
  if (!client || !servido || !(servido.prot_g > 0)) return null;
  const w = parseFloat(weightKg != null && weightKg !== '' ? weightKg : client.weight);
  if (!(w > 0)) return null;
  const ref = nutRefWeight(w, client.height) || w;
  if (!(ref > 0)) return null;
  const doctrina = nutProtPerKg(client.goal);
  const dosis = servido.prot_g / ref;
  const objetivo = Math.round(ref * doctrina);
  const dif = dosis - doctrina;
  return {
    g: servido.prot_g, objetivo, gramos: servido.prot_g - objetivo,
    dosis: Math.round(dosis * 100) / 100, doctrina,
    dir: Math.abs(dif) < NUT_PROT_TOL_G_KG ? null : (dif < 0 ? 'corta' : 'pasada'),
  };
}

// ══════════════════════════════════════════════════════════════════════
// GAMIFICACIÓN — nivel permanente
// ──────────────────────────────────────────────────────────────────────
// Lógica pura sin DOM ni DB. El nivel premia el TOTAL histórico de entrenos
// (nunca baja). El descuento por adherencia (gxDiscount/gxNextTier) se
// ELIMINÓ el 2026-07-06 por decisión de Camilo: tuvo poca recepción.

// ── v639 · LOS LOGROS ─────────────────────────────────────────────────────────────────────────
// Pedido del PO (18-sep): «revisa el tema de los logros, si podemos agregar o mejorar los que ya
// tenemos», y que al cumplir la semana completa —u otro logro— se pueda compartir.
// Los 8 de antes medían solo CANTIDAD (entrenos, kilos, nivel), dos repetían lo que ya dice la
// tarjeta de nivel, y NINGUNO premiaba la constancia, que es lo que de verdad cambia un cuerpo.
// Catálogo en 4 grupos. Reglas:
//  🔒 Un logro ganado NO se pierde: la racha cuenta la MEJOR racha histórica, no la actual.
//  🔒 «Semana completa» = TODOS los días de su plan en una semana (planDays). No es la racha,
//     que se cumple con STREAK_WEEK_MIN_DAYS: son dos cosas distintas con dos nombres distintos.
//  🔒 Los ids son estables: se guardan como «ya vistos» en el teléfono para saber qué es NUEVO.
//  🔒 `communitySnapshot` y la edge `refresh_snapshot` cuentan ESTE catálogo (v641): la edge
//     lleva su copia en `ACH_RULES` y un test de la suite exige que coincidan métrica por métrica.
const GX_ACH_GROUPS = [
  { id: 'constancia', nm: 'Constancia' },
  { id: 'entrenos', nm: 'Entrenos' },
  { id: 'fuerza', nm: 'Récords' },
  { id: 'volumen', nm: 'Kilos movidos' },
];
const GX_ACH = [
  { id: 'sem1', g: 'constancia', m: 'fullWeeks', goal: 1, ic: 'calendar', nm: 'Semana completa', ds: 'Todos los días del plan en una misma semana' },
  { id: 'sem4', g: 'constancia', m: 'fullWeeks', goal: 4, ic: 'calendar', nm: '4 semanas completas', ds: 'Cuatro semanas con el plan entero' },
  { id: 'sem12', g: 'constancia', m: 'fullWeeks', goal: 12, ic: 'calendar', nm: '12 semanas completas', ds: 'Doce semanas con el plan entero' },
  { id: 'racha4', g: 'constancia', m: 'bestStreak', goal: 4, ic: 'flame', nm: 'Un mes seguido', ds: 'Cuatro semanas seguidas sin fallar una' },
  { id: 'racha12', g: 'constancia', m: 'bestStreak', goal: 12, ic: 'flame', nm: 'Tres meses seguidos', ds: 'Doce semanas seguidas sin fallar una' },
  { id: 'racha24', g: 'constancia', m: 'bestStreak', goal: 24, ic: 'flame', nm: 'Medio año seguido', ds: 'Veinticuatro semanas seguidas' },
  { id: 'racha52', g: 'constancia', m: 'bestStreak', goal: 52, ic: 'crown', nm: 'Un año seguido', ds: 'Cincuenta y dos semanas seguidas' },
  { id: 'ent1', g: 'entrenos', m: 'total', goal: 1, ic: 'play', nm: 'Primer entreno', ds: 'El primero siempre es el más difícil' },
  { id: 'ent25', g: 'entrenos', m: 'total', goal: 25, ic: 'check', nm: '25 entrenos', ds: 'Veinticinco entrenos terminados' },
  { id: 'ent50', g: 'entrenos', m: 'total', goal: 50, ic: 'medal', nm: '50 entrenos', ds: 'Cincuenta entrenos terminados' },
  { id: 'ent100', g: 'entrenos', m: 'total', goal: 100, ic: 'star', nm: '100 entrenos', ds: 'Cien entrenos terminados' },
  { id: 'ent200', g: 'entrenos', m: 'total', goal: 200, ic: 'crown', nm: '200 entrenos', ds: 'Doscientos entrenos terminados' },
  { id: 'pr1', g: 'fuerza', m: 'prs', goal: 1, ic: 'trophy', nm: 'Primer récord', ds: 'La primera marca personal' },
  { id: 'pr5', g: 'fuerza', m: 'prs', goal: 5, ic: 'trophy', nm: '5 récords', ds: 'Marca personal en cinco ejercicios' },
  { id: 'pr15', g: 'fuerza', m: 'prs', goal: 15, ic: 'trophy', nm: '15 récords', ds: 'Marca personal en quince ejercicios' },
  { id: 'vol10k', g: 'volumen', m: 'totalVol', goal: 10000, ic: 'dumbbell', nm: '10.000 kg', ds: 'Diez mil kilos movidos en total' },
  { id: 'vol50k', g: 'volumen', m: 'totalVol', goal: 50000, ic: 'dumbbell', nm: '50.000 kg', ds: 'Cincuenta mil kilos movidos' },
  { id: 'vol100k', g: 'volumen', m: 'totalVol', goal: 100000, ic: 'barbell', nm: '100.000 kg', ds: 'Cien mil kilos movidos' },
  { id: 'vol250k', g: 'volumen', m: 'totalVol', goal: 250000, ic: 'barbell', nm: '250.000 kg', ds: 'Doscientos cincuenta mil kilos' },
  { id: 'vol1m', g: 'volumen', m: 'totalVol', goal: 1000000, ic: 'crown', nm: 'Un millón de kilos', ds: 'Un millón de kilos movidos' },
];
// Semanas en las que entrenó TODOS los días de su plan (o más). Varias sesiones el mismo día
// cuentan un día, igual que la racha.
function fullWeeksCount(sessions, planDaysN) {
  const tgt = Math.max(1, Math.min(7, parseInt(planDaysN) || 3));
  const byWeek = {};
  (sessions || []).forEach(s => {
    const raw = s && s.date; if (raw == null || raw === '') return;
    const d = new Date(raw); if (isNaN(d.getTime())) return;
    const wk = weekStartTs(d);
    (byWeek[wk] = byWeek[wk] || new Set()).add(d.toDateString());
  });
  return Object.keys(byWeek).filter(k => byWeek[k].size >= tgt).length;
}
// Los números de los que salen los logros. PURA.
function gxStats(client, sessions, prs) {
  const hist = sessions || [];
  return {
    total: hist.length,
    prs: prs ? Object.keys(prs).length : 0,
    totalVol: hist.reduce((s, h) => s + ((h && h.totalVol) || 0), 0),
    fullWeeks: fullWeeksCount(hist, planDays(client)),
    bestStreak: longestWeekStreak(hist, streakTarget(client)),
  };
}
// El catálogo con su estado: { ...logro, cur, earned }. PURA.
function gxAchievements(stats) {
  const st = stats || {};
  return GX_ACH.map(a => {
    const cur = Math.max(0, Number(st[a.m]) || 0);
    return Object.assign({}, a, { cur, earned: cur >= a.goal });
  });
}
// Los que están ganados y la persona todavía no ha visto. `seen` = ids ya vistos (o null si el
// teléfono nunca guardó nada: entonces NADA es nuevo, para no anunciarle de golpe todo lo que ya
// tenía el día que llega esta versión). PURA.
function gxNewlyEarned(list, seen) {
  if (!Array.isArray(seen)) return [];
  return (list || []).filter(a => a.earned && seen.indexOf(a.id) < 0);
}
// ¿Esta semana ya cumplió el plan ENTERO? → { met, days, target, weekKey } (weekKey 'YYYY-MM-DD'
// del lunes, para no volver a invitar a compartir la misma semana). PURA.
function gxWeekComplete(client, sessions, now) {
  const target = Math.max(1, Math.min(7, planDays(client) || 3));
  const ws = weekStreak(sessions || [], target, now);
  const lunes = new Date(weekStartTs(now ? new Date(now) : new Date()));
  const weekKey = lunes.getFullYear() + '-' + String(lunes.getMonth() + 1).padStart(2, '0') + '-' + String(lunes.getDate()).padStart(2, '0');
  return { met: ws.metThisWeek, days: ws.thisWeekDays, target, weekKey };
}

const GX_LEVELS = [{ n: 1, name: 'Arranque', min: 0 }, { n: 2, name: 'Constante', min: 10 }, { n: 3, name: 'Comprometido', min: 30 }, { n: 4, name: 'Imparable', min: 60 }, { n: 5, name: 'Élite AVI', min: 120 }];

// Nivel permanente según el total de entrenamientos completados.
// Devuelve { cur, next, pct (avance al siguiente), rem (entrenos que faltan) }.
function gxLevel(total) {
  let cur = GX_LEVELS[0];
  for (const l of GX_LEVELS) { if (total >= l.min) cur = l; }
  const i = GX_LEVELS.indexOf(cur), next = GX_LEVELS[i + 1] || null;
  let pct = 100, rem = 0;
  if (next) { pct = Math.max(0, Math.min(100, Math.round(((total - cur.min) / (next.min - cur.min)) * 100))); rem = Math.max(0, next.min - total); }
  return { cur, next, pct, rem };
}

// ── Snapshot de constancia para la COMUNIDAD (idea #5, C2) — PURA, fuente de verdad ──
// Destila el historial/prs/plan de un usuario en las 5 cifras públicas que ven sus amigos:
// racha de semanas, días entrenados en las últimas 4 semanas, nivel, nº de logros y si entrenó
// hoy. Reusa weekStreak/gxLevel/planDays/localDayStart (ya testeadas). Los logros son los de
// GX_ACH (v639/v641). **La edge function `refresh_snapshot` la PORTA a
// TS y la corre server-side (decisión #7): el cliente NO puede inflar estos números.** Nota TZ:
// aquí usa la zona local (= Colombia en los dispositivos reales); la edge la fija a America/Bogota.
function communitySnapshot(client, sessions, prs, now) {
  const hist = sessions || [];
  const total = hist.length;
  const lvl = gxLevel(total).cur.n;
  const streakWeeks = weekStreak(hist, streakTarget(client), now).weeks;
  const today = localDayStart(now || new Date());
  const cutoff = today - 27 * 86400000; // hoy + 27 días previos = ventana de 4 semanas
  const days4w = new Set();
  let trainedToday = false;
  let minDay = null; // #5: día de la PRIMERA sesión válida (antigüedad) — ignora fechas ilegibles
  hist.forEach(h => {
    const raw = h && h.date;
    if (raw == null || raw === '') return; // OJO: new Date(null) === epoch (1970), NO NaN — hay que atajarlo
    const d = new Date(raw); if (isNaN(d.getTime())) return;
    const ds = localDayStart(d);
    if (ds >= cutoff) days4w.add(ds);
    if (ds === today) trainedToday = true;
    if (minDay === null || ds < minDay) minDay = ds;
  });
  // v641: el catálogo de v639 (GX_ACH), el mismo que ve la persona en Progreso. Antes contaba
  // las 8 medallas viejas y Comunidad mostraba un número que no existía en ninguna pantalla.
  const achievements = gxAchievements(gxStats(client, hist, prs)).filter(a => a.earned).length;
  return {
    streak_weeks: streakWeeks,
    sessions_4w: days4w.size,
    level: lvl,
    achievements,
    trained_today: trainedToday,
    // #5 perfil rico (agregados seguros, mismo régimen server-side que streak/level):
    total_sessions: total,                                 // Nº de entrenos del historial
    training_since: minDay === null ? null : _ymdLocal(minDay), // 'YYYY-MM-DD' del primer entreno, o null
  };
}

// 'YYYY-MM-DD' del día de calendario LOCAL de un timestamp ya anclado a medianoche
// (localDayStart). La edge produce el equivalente en Bogota; en un dispositivo colombiano
// (UTC-5) coinciden — la paridad se prueba en c2_parity_snapshot.cjs.
function _ymdLocal(ts) {
  const x = new Date(ts);
  const mm = String(x.getMonth() + 1).padStart(2, '0');
  const dd = String(x.getDate()).padStart(2, '0');
  return x.getFullYear() + '-' + mm + '-' + dd;
}

// #5 — FRASE de antigüedad para el perfil: «Entrena desde marzo de 2026». Pinta MES y AÑO,
// nunca el día exacto (patrón «etiqueta redondeada» de ②: menos precisión = menos patrón
// reconstruible). Pura y fail-visible-nada: fecha faltante/ilegible/FUTURA → null (el caller
// omite la frase; jamás «desde Invalid Date» — clase «Hace -1d»/«Infinity días»).
const CMTY_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
function communityTrainingSinceText(dateStr, now) {
  if (typeof dateStr !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  if (isNaN(dt.getTime()) || dt.getMonth() !== mo - 1) return null; // '2026-02-31' → normaliza a marzo → rechazo
  const nTs = (typeof now === 'number') ? now : +new Date(now || Date.now());
  if (isNaN(nTs) || dt.getTime() > nTs) return null; // futura → nada (no se inventa una fecha por venir)
  return 'Entrena desde ' + CMTY_MESES[mo - 1] + ' de ' + y;
}

// ══════════════════════════════════════════════════════════════════════
// COMUNIDAD C3 — helpers PUROS de la UI del asesorado (Fase 1)
// ──────────────────────────────────────────────────────────────────────
// Deterministas, sin DOM/localStorage. La capa CMTY (app-N) delega en estos.
// El snapshot lo calcula el SERVIDOR (edge refresh_snapshot, decisión #7); aquí
// solo va la lógica de presentación/validación del cliente.

// Debounce del refresh del snapshot: la edge NO tiene rate-limit propio (requisito 🟢 de
// la auditoría C2) → el cliente no la invoca más de una vez cada 30 min.
const CMTY_REFRESH_MIN_MS = 30 * 60 * 1000;
// Un snapshot con más de 48 h se marca "puede estar desactualizado".
const CMTY_STALE_MS = 48 * 3600 * 1000;
// Prefijo público del bucket 'avatars' del proyecto (espejo del CHECK cp_avatar_url_bucket en DB):
// defensa DOBLE — antes de pintar un <img> con avatar de OTRO usuario, se exige este prefijo.
const CMTY_AVATAR_PREFIX = 'https://eoebhrxbokyllqalyecj.supabase.co/storage/v1/object/public/avatars/';

// Handle válido: 1-30 chars tras recortar (espejo del CHECK char_length(handle) between 1 and 30).
function cmtyHandleValid(h) {
  if (typeof h !== 'string') return false;
  const t = h.trim();
  return t.length >= 1 && t.length <= 30;
}

// Normaliza un código pegado por el usuario: mayúsculas, solo [A-Z0-9] (el share_code es
// 10 hex-upper). Tolera espacios/guiones/minúsculas que el usuario copie de más.
function cmtyCodeNormalize(s) {
  if (typeof s !== 'string') return '';
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// ¿Toca refrescar el snapshot? true si nunca (lastTs falsy/no numérico) o pasó el debounce.
function cmtyShouldRefresh(lastTs, now) {
  const n = (typeof now === 'number') ? now : +new Date(now || Date.now());
  const last = Number(lastTs);
  if (!last || isNaN(last)) return true;
  return (n - last) >= CMTY_REFRESH_MIN_MS;
}

// Frescura del snapshot para el aviso "desactualizado". snapshotAt = ISO string, ms o Date.
function cmtyFreshness(snapshotAt, now) {
  const n = (typeof now === 'number') ? now : +new Date(now || Date.now());
  const t = snapshotAt ? +new Date(snapshotAt) : NaN;
  if (isNaN(t)) return { fresh: false, daysOld: null };
  const age = n - t;
  return { fresh: age < CMTY_STALE_MS, daysOld: Math.floor(age / 86400000) };
}

// ¿Es un avatar seguro de pintar? Solo si es una URL del bucket propio (no externa).
// null/vacío/externa → false → el caller cae a iniciales.
function cmtyAvatarOk(url) {
  return typeof url === 'string' && url.indexOf(CMTY_AVATAR_PREFIX) === 0;
}

// Iniciales para el avatar sin foto: 1-2 letras del handle, mayúsculas.
function cmtyInitials(handle) {
  if (typeof handle !== 'string') return '?';
  const words = handle.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

// ④ FEED — mapea una rutina propia al payload ALLOW-LIST que acepta `community_posts`
// (trigger _community_post_validate): SOLO {name, days, exercises:[{name,muscle,sets,reps,type}]}.
// TODO lo demás (note/desc/imgUrl/icon/id/kg/peso/salud…) se DESCARTA aquí — nunca sale del
// dispositivo. Pura y determinista: sin DOM, sin localStorage. Caps espejo del trigger.
function communityPostPayload(routine) {
  routine = routine || {};
  const out = { name: String(routine.name || 'Mi rutina').slice(0, 80) };
  const day = routine.day;
  if (day != null && String(day) !== '') out.days = String(day).slice(0, 60);
  const exs = Array.isArray(routine.exercises) ? routine.exercises : [];
  out.exercises = exs.slice(0, 40).map(function (e) {
    e = e || {};
    const o = { name: String(e.name || 'Ejercicio').slice(0, 80) };
    if (e.muscle != null && String(e.muscle) !== '') o.muscle = String(e.muscle).slice(0, 40);
    if (e.type != null && String(e.type) !== '') o.type = String(e.type).slice(0, 20);
    if (e.sets != null && String(e.sets) !== '') o.sets = String(e.sets).slice(0, 20);
    if (e.reps != null && String(e.reps) !== '') o.reps = String(e.reps).slice(0, 20);
    return o;
  });
  return out;
}

// #6 PR PILOTO — mapea un récord de PESO YA REGISTRADO al payload allow-list `{exercise_name,
// value_kg}` que acepta `community_posts` (rama 'pr' del trigger, c18). ANTI-CHEAT DE UX, honesto:
// el valor NO se teclea, se LEE de una entrada de `ax_pr` del usuario (`DB.prs[cid][key]`), así que
// no puedes publicar un récord que nunca registraste entrenando. Es un candado de UX, NO de servidor
// (el trigger no puede leer user_data sin abrir superficie) — declarado como tal (§8-BIS.3), mismo
// patrón que el allow-list de nombres de rutina. SOLO récords de PESO (unit 'kg'): un PR de reps/seg/
// rondas → null (no es «Sentadilla 100 kg»). Caps espejo del trigger: nombre 1-80, value en (0,1000].
function communityPrPayload(prEntry) {
  const p = prEntry || {};
  if (p.unit !== 'kg') return null;                 // solo récords de peso
  const name = String(p.name || '').trim();
  if (!name) return null;
  const v = Number(p.val != null ? p.val : p.kg);
  if (!isFinite(v) || v <= 0 || v > 1000) return null;
  return { exercise_name: name.slice(0, 80), value_kg: v };
}

// LEAD «quiere coach» — ¿sigue PENDIENTE de atender?
// El flag `wantsCoach` vive en la fila del ASESORADO (su propio dispositivo la sincroniza), así
// que NO sirve como estado de "ya lo atendí": el coach lo apaga y el celular del asesorado puede
// volver a subirlo (misma clase que el hallazgo F7: jamás decidir con un campo que el cliente
// escribe). Por eso el "atendido" vive en `ax_leadsdone`, que SOLO escribe el coach.
//   leadsDone = { [clientId]: ISO de cuando el coach lo atendió }
// Si el asesorado vuelve a pedir coach DESPUÉS de esa fecha, reaparece (una solicitud nueva es
// una solicitud nueva). Marca corrupta/ilegible → se muestra: perder un lead cuesta plata,
// mostrar uno de más solo cuesta un toque.
function leadPending(client, leadsDone) {
  const c = client || {};
  if (!c.wantsCoach) return false;
  const done = (leadsDone || {})[c.id];
  if (done == null) return true;                       // nunca atendido → pendiente
  const doneTs = Date.parse(done);
  if (!isFinite(doneTs)) return true;                  // marca ilegible → fail-visible
  const askTs = c.wantsCoachAt != null ? Date.parse(c.wantsCoachAt) : NaN;
  if (!isFinite(askTs)) return false;                  // pidió sin fecha y ya fue atendido → resuelto
  return askTs > doneTs;                               // volvió a pedir después de atenderlo
}

// ④/v3-a — mapea una SESIÓN TERMINADA al payload allow-list de un post `kind='workout'`
// (trigger `_community_post_validate` rama workout): SOLO {name, duration_min?, exercises_count, note?}.
// PURA y determinista. Devuelve null si la sesión NO está finalizada (clase v367: una parcial en
// curso jamás se publica) o no tiene nombre. TODO lo demás (kilos, series, salud, ids) se DESCARTA
// aquí — nunca sale del dispositivo. Clamps espejo EXACTO del trigger (name 80 · dur 1-600 · exs 1-60
// · note 140). `duration_min` solo si startedAt/finishedAt dan 1-600 min (sesión legacy sin startedAt
// sano → se OMITE, la tarjeta no pinta el chip). La RACHA NO va aquí: la tarjeta la lee del perfil
// server-side del autor (un solo origen de verdad, cero falsificación).
function communityWorkoutPayload(session, routineName, note) {
  const s = session || {};
  if (!sessionFinished(s)) return null;
  const nm = String(routineName || s.routineName || '').trim();
  if (!nm) return null;
  const exs = Array.isArray(s.exercises) ? s.exercises : [];
  // ejercicios con al menos una serie hecha; si ninguno lo marca pero la sesión finalizó, cuenta los presentes
  let count = exs.filter(function (e) {
    return e && Array.isArray(e.sets) && e.sets.some(function (st) { return st && st.done; });
  }).length;
  if (count === 0) count = exs.length;
  if (count < 1) return null;                 // sin ejercicios no hay entreno que compartir
  const out = { name: nm.slice(0, 80), exercises_count: Math.min(60, count) };
  const st = +new Date(s.startedAt), fi = +new Date(s.finishedAt || s.date);
  if (isFinite(st) && isFinite(fi) && fi > st) {
    const mins = Math.round((fi - st) / 60000);
    if (mins >= 1 && mins <= 600) out.duration_min = mins;
  }
  if (note != null) {
    const t = String(note).trim();
    if (t.length >= 1 && t.length <= 140) out.note = t;
  }
  return out;
}

// R2 (re-forma) — TEXTO de una tarjeta de HITO del muro. Puro: recibe el kind y el payload que
// EMITIÓ EL SERVIDOR (la edge `refresh_snapshot`; el cliente no puede insertarlos — candado
// `cpost_ins`) y devuelve `{text, emoji}` en voz de AVI, o null si el hito no es reconocible
// (nunca una tarjeta rota: el caller no pinta). `mine` cambia la persona gramatical.
// Solo dos tipos en v1: racha de semanas y subida de nivel. El «récord personal» quedó FUERA
// a propósito (Fable §R2(c)): el peso es autoreportado y no se celebra un número autoafirmado.
function communityMilestoneText(kind, payload, mine) {
  const p = payload || {};
  if (kind === 'streak') {
    const w = Math.floor(Number(p.weeks));
    if (!isFinite(w) || w <= 0) return null;
    const semanas = w === 1 ? '1 semana seguida' : w + ' semanas seguidas';
    return { emoji: '🔥', text: (mine ? 'Cumpliste ' : 'Cumplió ') + semanas + ' entrenando' };
  }
  if (kind === 'level') {
    const l = Math.floor(Number(p.level));
    if (!isFinite(l) || l <= 0) return null;
    return { emoji: '⭐', text: (mine ? 'Subiste al nivel ' : 'Subió al nivel ') + l };
  }
  return null;
}

// ADOPCIÓN A4 — PEDIR EL OPT-IN DE LOGROS EN EL MOMENTO DEL HITO. Hasta hoy `show_milestones`
// vivía como un interruptor en Ajustes de Comunidad: quien nunca entra a Ajustes nunca lo
// enciende, y su constancia no se celebra nunca. Se pregunta cuando el logro acaba de pasar.
// ESPEJO EXACTO de STREAK_MILESTONES en la edge `refresh_snapshot` (decisión del PO 2026-07-22).
// Si estos números cambian, cambian en los DOS lados o la app promete un hito que el servidor
// no emite.
const STREAK_MILESTONES = [2, 4, 8, 12, 24, 52];
// El umbral más alto que YA ostenta con esa racha (no el que cruzó ahora): es lo que el servidor
// publicaría si el usuario dice que sí. PURA. null si aún no llega a ninguno.
function highestStreakMilestone(weeks) {
  const w = Math.floor(Number(weeks));
  if (!isFinite(w) || w <= 0) return null;
  let hit = null;
  STREAK_MILESTONES.forEach(m => { if (w >= m) hit = m; });
  return hit;
}
// ¿Le preguntamos AHORA? PURA. Candados:
//   1. sin perfil de comunidad no hay nada que celebrar (ni dónde publicarlo).
//   2. si ya dijo que sí (`show_milestones === true`), no se vuelve a preguntar. Nunca.
//   3. tiene que haber un umbral alcanzado de verdad.
//   4. una sola pregunta por umbral: si dijo «ahora no» en las 4 semanas, no se le repite hasta
//      las 8. `asked` es el mapa local {umbral: true} — vive en el dispositivo, como los mutes.
// F12 (2026-07-26): `asked[umbral]` ya no es solo `true`/ausente. Ahora también puede ser un
// NÚMERO = cuántas veces se mostró sin que el usuario tocara nada. Ignorar es una respuesta:
// a la tercera, ese umbral se calla. Antes, cerrar la pantalla dejaba la tarjeta reapareciendo en
// CADA entreno hasta el umbral siguiente — y en las 52 semanas, para siempre (R1.6).
const MILESTONE_ASK_MAX_SHOWS = 3;
function milestoneAskEligible(profile, weeks, asked) {
  if (!profile) return null;
  if (profile.show_milestones === true) return null;
  const m = highestStreakMilestone(weeks);
  if (m === null) return null;
  const seen = asked ? asked[m] : null;
  if (seen === true) return null;                              // ya dijo sí o no
  if (Number(seen) >= MILESTONE_ASK_MAX_SHOWS) return null;    // la ignoró tres veces = no
  return m;
}

// v3-a #4 — TEXTO de un comentario, saneado. Espejo EXACTO del CHECK de la tabla
// (`char_length between 1 and 280 and btrim(text) <> ''`, c16): recorta los extremos, corta a
// 280 y devuelve null cuando no queda nada que publicar. Puro: la UI no decide, solo delega —
// y así el cliente NUNCA manda un insert que el servidor va a rebotar por longitud o por vacío.
// El candado REAL de quién puede comentar vive en la RLS (_can_comment), no aquí.
function communityCommentText(raw) {
  if (raw == null) return null;
  const t = String(raw).trim();
  if (!t) return null;
  return t.slice(0, 280).trim() || null;
}

// P0 (2026-07-25) — NOMBRE de una clave local de comunidad, SIEMPRE atada a su dueño.
// El bug que reportó el PO («en el perfil de Andrea aparecía el mío») tenía dos vías: el objeto
// CMTY en memoria y las claves de disco GLOBALES del dispositivo (`ax_cmty_cache`,
// `ax_cmty_probe`, `ax_cmtynudge`, `ax_cmty_refresh`), que guardan apodos y caras de OTRAS
// personas y sobrevivían al cambio de cuenta. Una clave con datos ajenos sin uid en el nombre es
// un cruce de identidades esperando ocurrir: la 2ª cuenta lee lo de la 1ª.
// PURA. Sin uid devuelve null = «no sé de quién sería esto» → el llamador NI lee NI escribe.
// Callar es correcto: mejor la tarjeta sin datos que la tarjeta con los datos del anterior.
function cmtyLocalKey(base, uid) {
  if (typeof base !== 'string' || !base) return null;
  if (typeof uid !== 'string' || !uid) return null;
  return base + '_' + uid;
}

// R3 (re-forma) — ESTADO VACÍO ÚNICO del muro. Antes se apilaban dos vacíos («tu muro está
// tranquilo» + «aún no tienes amigos aquí») que decían lo mismo dos veces y ninguno resolvía
// el caso real: no tener a NADIE todavía. Esta función decide cuál (y solo uno) corresponde:
//   'none'   → hay publicaciones: se pinta el muro, ningún vacío
//   'quiet'  → ya tiene gente conectada, pero nadie ha publicado todavía → empuja a PUBLICAR
//   'lonely' → todavía no tiene a nadie (ni amigos, ni gym, ni seguidos, ni solicitudes) →
//              empuja a CONECTAR, que es lo único que destraba el muro
// Pura y defensiva: valores raros (null/NaN/negativos/strings) cuentan como 0.
// ⚠️ `discover` (perfiles PÚBLICOS de desconocidos) NO cuenta como gente — RESERVA de Fable
// (§veredicto R3, 2026-07-22): ver desconocidos en «Descubrir» no es tener una relación, y
// contarlos empujaba a PUBLICAR a alguien cuyo post no vería nadie. Es 'lonely' → conectar.
function communityEmptyState(counts) {
  const c = counts || {};
  const n = v => { const x = Number(v); return (isFinite(x) && x > 0) ? x : 0; };
  if (n(c.posts) > 0) return 'none';
  const people = n(c.friends) + n(c.gym) + n(c.following) +
    n(c.incoming) + n(c.outgoing) + n(c.followerReqs);
  return people > 0 ? 'quiet' : 'lonely';
}

// ADOPCIÓN A1 — PRUEBA SOCIAL de la pantalla de bienvenida. Dato real 2026-07-25: 23 personas
// en el directorio del gym, 6 con perfil → 17 nunca pasaron del opt-in, que hasta hoy era un
// explicador de privacidad SIN una sola cara conocida. Los referentes (Strava/Hevy) ponen
// primero a la gente que ya conoces y la política después. Esta función arma esa línea.
// Pura: recibe los perfiles que la RLS ya deja ver (sin perfil propio eso es exactamente el
// directorio del gym + los públicos) y devuelve `null` cuando no hay a quién nombrar.
//   scope 'gym' → los que el SERVIDOR dice que son del gym (`p.gym === true`).
//   scope 'avi' → no hay nadie del gym todavía; se nombra a los públicos sin mentir el origen.
// Orden alfabético estable a propósito: el mismo repintado no puede barajar los nombres.
//
// F3 (2026-07-26): antes la pertenencia se deducía de `is_private === true` («si lo veo y es
// privado solo puede ser del gym»). Es cierto en un sentido pero NO en el otro: un compañero que
// se hace PÚBLICO (c11_activate_public) deja de contarse. Con datos reales de prod eso escondía
// justo al COACH —el único perfil público del gym— y con 5 públicos + 1 privado la línea decía
// «Zulma de tu gym ya está aquí», en singular, escondiendo a cinco. Ahora la señal la pone el
// llamador con la RPC `cmty_gym_peers` (la misma que usa la RLS); si esa consulta no responde, el
// llamador cae al proxy viejo, que subcuenta pero nunca miente. Esta función ya no adivina.
const CMTY_PEERS_NAMES = 2; // cuántos nombres se dicen antes del «y N más»
function communityPeersLine(profiles, opts) {
  // F9: la lista viene de una clave de localStorage; si está corrupta (un string, un objeto) el
  // `.filter` de abajo LANZA, y esto se pinta en «Hoy» ANTES del entreno → pantalla sin entreno.
  // Un dato podrido de la comunidad no puede tumbar lo único que la app tiene que hacer siempre.
  if (profiles != null && !Array.isArray(profiles)) return null;
  const max = (opts && Number(opts.max) > 0) ? Math.floor(opts.max) : CMTY_PEERS_NAMES;
  const clean = (profiles || [])
    .filter(p => p && typeof p.handle === 'string' && p.handle.trim())
    .map(p => ({ handle: p.handle.trim(), gym: p.gym === true, prof: p }));
  const gym = clean.filter(p => p.gym);
  const pool = gym.length ? gym : clean;
  if (!pool.length) return null;
  const sorted = pool.slice().sort((a, b) => {
    const x = a.handle.toLowerCase(), y = b.handle.toLowerCase();
    return x < y ? -1 : (x > y ? 1 : 0);
  });
  const picked = sorted.slice(0, max);
  const names = picked.map(p => p.handle);
  const total = sorted.length;
  const extra = total - names.length;
  const parts = extra > 0 ? names.concat([extra + ' más']) : names.slice();
  const joined = parts.length > 1
    ? parts.slice(0, -1).join(', ') + ' y ' + parts[parts.length - 1]
    : parts[0];
  const scope = gym.length ? 'gym' : 'avi';
  const verb = total === 1 ? 'ya está' : 'ya están';
  const text = scope === 'gym'
    ? joined + ' de tu gym ' + verb + ' aquí'
    : joined + ' ' + verb + ' en AVI';
  // `picked` devuelve los perfiles ORIGINALES (no copias) para que la UI pinte sus avatares
  // sin repetir aquí el filtrado/orden — una sola fuente de verdad para nombres y caras.
  return { scope: scope, names: names, picked: picked.map(p => p.prof), extra: extra, total: total, text: text };
}

// ADOPCIÓN A2 — LA PUERTA. La prueba social de A1 solo la ve quien ya ABRIÓ la pestaña Comunidad;
// las 17 personas sin perfil no tienen motivo para abrirla. Esta es la invitación desde «Hoy»,
// que es la pantalla que sí visitan a diario. Mismo molde que `shareBannerEligible` (v370): pedir
// algo SOLO después de que la app ya le dio valor, y posponer de verdad al descartar.
// PURA. `probe` = sonda cacheada (¿tengo perfil? ¿a cuánta gente vería?) que arma la capa de red.
// Cuatro candados, en este orden:
//   1. sonda ausente/indecisa → NO (nunca invitar a ciegas: sin saber si ya tiene perfil, callar).
//   2. ya tiene perfil → NO, jamás. El objetivo es activar a quien no está, no molestar a quien sí.
//   3. cero personas visibles → NO. Es la misma lección de la reserva de Fable en R3: no empujar a
//      alguien a un cuarto vacío. Sin gente, la invitación es una promesa que la pestaña no cumple.
//   4. poco entreno / silenciada hace poco → NO.
const CMTY_NUDGE_MIN_SESSIONS = 3;   // espejo de SHARE_MIN_SESSIONS: primero valor, después el pedido
const CMTY_NUDGE_SNOOZE_DAYS = 30;
const CMTY_NUDGE_PROBE_TTL_H = 24;   // la sonda pega a la red 1×/día, no en cada render de «Hoy»
function communityNudgeEligible(sessions, now, snoozeUntil, probe) {
  if (!probe || probe.hasProfile !== false) return false;   // 1 y 2
  if (!(Number(probe.peers) > 0)) return false;             // 3
  const t = +new Date(now == null ? Date.now() : now);
  if (snoozeUntil && t < +snoozeUntil) return false;
  let finished = 0;
  (sessions || []).forEach(s => { if (sessionFinished(s)) finished++; });
  return finished >= CMTY_NUDGE_MIN_SESSIONS;
}
// ¿Toca volver a preguntarle al servidor? PURA. Sin sonda o con fecha ilegible → sí (y como
// `communityNudgeEligible` exige sonda, mientras tanto la tarjeta simplemente no se pinta).
// Ojo `new Date(null)` = epoch, no NaN (gotcha de `training_since`) → se ataja el null antes.
function communityProbeStale(probe, now, ttlHours) {
  if (!probe || probe.at == null || probe.at === '') return true;
  const at = +new Date(probe.at);
  if (isNaN(at)) return true;
  const ttl = (Number(ttlHours) > 0 ? Number(ttlHours) : CMTY_NUDGE_PROBE_TTL_H) * 3600000;
  return (+new Date(now == null ? Date.now() : now)) - at >= ttl;
}

// ══════════ PRIMERA SESIÓN (estudio de interfaz, variante C elegida por el PO 2026-07-26) ══════════
// Dato que lo motiva: de las 23 personas del gimnasio, **8 tienen rutina asignada y NUNCA
// completaron un entreno**. Abrieron la app, vieron el plan y no terminaron ni uno. El día 1, «Hoy»
// muestra primero lo que sirve a quien YA entrena (ánimo, hábitos, racha, comunidad) y deja bajo el
// pliegue lo único que le importa a quien nunca entrenó: qué hace hoy y cómo empieza.
//
// PURA. `true` SOLO si no hay NI UNA sesión registrada — ni siquiera parcial. Esa dureza es
// deliberada y es el candado anti-v367: el auto-guardado de la 1ª serie ya deja una sesión sin
// `finishedAt`, así que en cuanto alguien EMPIEZA su primer entreno esto devuelve false y la
// portada desaparece. Jamás puede taparle el entreno a alguien que está entrenando.
function firstSessionMode(sessions) {
  if (!Array.isArray(sessions)) return false;   // dato ilegible → conducta de siempre
  return sessions.length === 0;
}

// Estimación honesta de cuánto dura una rutina, en minutos. PURA. `null` si no se puede calcular
// (sin ejercicios, sin series legibles) → la UI omite el dato en vez de inventar un número: decirle
// «~35 min» a alguien que va a tardar 70 quema la confianza en el primer día, que es justo lo que
// se está intentando ganar. Series × (trabajo + descanso), con el descanso real de la rutina.
// ── CUÁNTO DURA DE VERDAD UN ENTRENO (recalibrado en v533) ───────────────────────────────────
// 🔴 Los 45 s eran «una serie de fuerza típica» y por eso la cuenta salía corta: no cuenta montar
// la máquina, cambiar discos, esperar el equipo ni el celular. Medido el 24-ago sobre **225
// sesiones reales con duración registrada**: la mediana es **56,4 min** y el **45 % pasa de la
// hora**, mientras la app predecía **42,0**. Por serie completada, lo real son **157 s** (p25 120,
// p75 210) contra los 45 + 73 = 118 que asumía la fórmula — o sea que estaba clavada en el p25.
// 📊 LA CURVA, sobre las 102 rutinas reales (mediana predicha / rutinas que decían «<1h»):
//     45 s → 42,0 min · 87 de 102        ← lo que había
//     65 s → 49,1 min · 78
//     84 s → 55,2 min · 59               ← elegido: cae sobre la mediana real de 56,4
// 🔴 Y LA LECCIÓN CARA: NINGUNA constante arregla la FRASE «te toma menos de una hora». Medido
// sobre las 172 sesiones que se pueden emparejar con su rutina, el incumplimiento va de **48 %
// (hoy)** a **43 % (84 s)** a **40 % (84 s con margen)**. Ni calibrando por persona baja: el error
// mediano sigue siendo **13,4 min**, y una franja de **±40 % solo cubre el 72 %**. La duración de
// una sesión de gimnasio NO es predecible desde el plan (depende de cuánta gente haya, de si se
// queda hablando, del celular). **Así que la promesa categórica se RETIRA** — ver `underHour`.
const SET_WORK_SECONDS = 84;
// Mínimo de sesiones para fiarse del ritmo PROPIO en vez del global. Con menos, la mediana de una
// persona la decide un mal día.
const SECS_PER_SET_MIN_SESSIONS = 3;
// Segundos por serie de ESTA persona, medidos de su propio historial. PURO. `null` si no hay con
// qué (entonces manda la constante global).
// 🔴 Por qué existe: entre las 7 personas con historial suficiente el ritmo va de **129 s/serie
// (Carla) a 192 (Karen)** — 1,5× — y cada una es consistente consigo misma a lo largo de 8-43
// sesiones. Un solo número para todas se equivoca por diseño con las dos puntas.
function personalSecsPerSet(sessions) {
  const vals = [];
  (sessions || []).forEach(s => {
    const dur = Number(s && s.durationSec);
    if (!isFinite(dur) || dur < 300 || dur > 10800) return;   // ni un toque suelto ni la app olvidada abierta
    // 🔴 v762 · el cardio contaba como UNA serie de 20-30 min: a quien cierra con cardio el ritmo le salía inflado y la
    // app le estimaba rutinas más largas. Ahora sus minutos se restan de la duración y sus series no cuentan (los
    // minutos del cardio los suma `estimateWorkoutMinutes` aparte, con los que pide la rutina).
    const fuerza = dur - cardioDoneSec(s.exercises);
    let hechas = 0;
    ((s.exercises) || []).forEach(e => { if (!e || e.track === 'cardio') return; (e.sets || []).forEach(st => { if (st && st.done) hechas++; }); });
    if (hechas < 5 || fuerza < 300) return;                    // una sesión de 2 series (o casi toda cardio) no dice el ritmo
    vals.push(fuerza / hechas);
  });
  if (vals.length < SECS_PER_SET_MIN_SESSIONS) return null;
  vals.sort((a, b) => a - b);
  const m = Math.floor(vals.length / 2);
  return vals.length % 2 ? vals[m] : (vals[m - 1] + vals[m]) / 2;
}
// `opts.secsPerSet` (v533) = el ritmo de esa persona, si se conoce. Incluye el descanso, porque se
// mide de punta a punta; por eso cuando se usa NO se le suma `restSec` otra vez.
function estimateWorkoutMinutes(routine, opts) {
  const exs = (routine && routine.exercises) || [];
  if (!exs.length) return null;
  const rest = Number(routine.restSec) > 0 ? Number(routine.restSec) : 90;
  let sets = 0, cardioSeg = 0;
  exs.forEach(e => {
    const n = Number(e && e.sets); if (!isFinite(n) || n <= 0) return;
    // v762 · un cardio dura los minutos que pide la rutina (sus «reps» son minutos), no lo de una serie de fuerza.
    if (exTrack(e) === 'cardio') { const m = parseInt(e.reps); if (m > 0 && m <= _SANE_MAX.min) { cardioSeg += Math.min(n, 20) * m * 60; return; } }
    sets += Math.min(n, 20);
  });
  if (!sets && !cardioSeg) return null;
  const sps = Number(opts && opts.secsPerSet);
  const porSerie = (isFinite(sps) && sps > 0) ? sps : (SET_WORK_SECONDS + rest);
  const mins = Math.round((sets * porSerie + cardioSeg) / 60);
  return mins > 0 ? mins : null;
}

// ── ¿El entreno de hoy llega COLAPSADO? (v447) ────────────────────────────────
// Medido el 2026-08-05: «Hoy» pesaba 4.709 px = 5,6 pantallas de celular, y el entreno era
// el 79% de eso (3.736 px). El PO propuso mudarlo a «Rutinas»; se midió y se descartó — eso
// dejaría a «Hoy» sin acción principal y pondría entrenar a un toque más, justo cuando 8 de 22
// asesorados nunca han completado una sesión. En vez de mudarlo, llega como tarjeta de arranque.
//
// 🔴 EL CANDADO QUE IMPORTA: si hay una sesión EN CURSO, NO se colapsa. Es exactamente el bug
// de v366 (`.trained-card` tapando un entreno a medias) que costó un rechazo de Fable: colapsar
// encima de alguien que va en la serie 3 le esconde su propio entreno y le hace perder el hilo.
// PURA: recibe el estado ya leído; quien lee localStorage es la vista.
function workoutStartCollapsed(o) {
  o = o || {};
  if (o.expanded) return false;      // ya tocó «Empezar» en esta visita
  if (o.hasProgress) return false;   // 🔴 sesión a medias: jamás se colapsa encima
  if (o.isOverride) return false;    // eligió una rutina a mano: la quiere abierta
  if (o.trainAgain) return false;    // pidió «entrenar otra vez»
  return true;
}

// ══════════════════════════════════════════════════════════════════════
// EL HÉROE DE «HOY» — dirección B «El Compromiso» (v503)
// ──────────────────────────────────────────────────────────────────────
// El PO eligió B viendo cuatro columnas lado a lado: el entreno del día ocupa la primera
// pantalla entera y el resto del día cede. Lo que la hizo elegible fue una medición: en «Hoy»
// salen hasta 6 tarjetas a la vez, y le caen a las 8 asesoradas que MÁS entrenan.
// Aquí vive SOLO el modelo (qué dice el héroe); el pintado y el `esc()` viven en app-4.
//
// 🔴 La maqueta se dibujó con una rutina de 4 ejercicios y un nombre de 15 letras. Los datos
// reales del 19-ago dicen otra cosa: de 93 rutinas, la moda son 6 ejercicios (39), 35 tienen
// 7 o más (una tiene 14) y el nombre más largo son 40 caracteres («Tren Superior — Espalda,
// Pecho y Hombros»). Por eso el título se escala por longitud y la lista tiene tope: un héroe
// que no cabe en la pantalla deja de ser una promesa y vuelve a ser un muro.

// ══════════════════════════════════════════════════════════════════════
// EL TOPE DE TARJETAS DE «HOY» — dirección B «El Compromiso» (v505)
// ──────────────────────────────────────────────────────────────────────
// La regla que NO existía. `_todayOrder` ordena los bloques y el modo día 1 apaga once de
// golpe, pero en un día normal nada limita CUÁNTAS salen a la vez. Medido sobre los 22
// asesorados reales (20-ago, con el historial recortado a la fecha): máximo **6 tarjetas
// simultáneas**, mediana 5 — y les caen a las que MÁS entrenan, no a las que no usan la app.
// Encima, tres de ellas viven en `localStorage` y no se pueden medir desde la nube
// (aviso de push, novedades, puerta a Comunidad): solo SUMAN. Así que 6 es el piso de lo peor.
//
// 🔴 EL TOPE NO BORRA NADA. Lo que no cabe hoy NO se silencia ni se marca como visto: se
// aparta detrás de una fila de una línea («+2 avisos») que la abre en el sitio. Silenciar por
// falta de espacio sería decidir por la persona, y una tarjeta que nunca gana su turno es una
// feature muerta que nadie sabe que existe.
//
// El orden es de VALOR, no de antigüedad: primero lo que cambia lo que hace hoy, después lo
// que le dice algo sobre ella, y de últimas lo que le pedimos nosotros.
const TODAY_CARD_PRIORITY = [
  'cn-coach-note',    // 0. v735 · su coach le escribió (una persona, no un aviso automático)
  'cn-deload',        // 1. la semana de descarga cambia CÓMO entrena hoy
  'cn-missday',       // 2. recuperar un día de ESTA semana: acción concreta sobre su plan
  'cn-coach-card',    // 3. alguien pendiente de ella (récord, racha, inactividad)
  'cn-med-due',       // 4. volver a medirse: aparece ~1 semana de cada 8 y trae FECHA.
                      //    Va encima del aviso de notificaciones — que sale casi siempre —
                      //    porque con el tope en 2 lo raro y fechado tiene que ganarle a lo
                      //    permanente, o no sale nunca.
  'cn-push-nudge',    // 5. sin permiso de notificaciones no la podemos alcanzar (15 de 16 lo están)
  'cn-today-upsell',  // 6. pedir coach (solo tier libre)
  'cn-news',          // 7. novedades de la app
  'cn-cmty-nudge',    // 8. la puerta a Comunidad
  'cn-share',         // 9. invitar a alguien
];
// 🔴 NUNCA entran al tope: el entreno y su cabecera (son la pantalla), la portada del día 1
// (que ya apaga todo lo demás por su cuenta) y las HERRAMIENTAS del día —la tira de hábitos,
// el plan de comida y los entrenamientos rápidos—, que no piden atención: esperan a que se las
// busque. Toparlas sería esconderle su propio registro, no quitarle ruido.
// LA CURVA, medida el 20-ago sobre el peor caso realista (el perfil de las 4 personas que hoy
// llegan a 6 tarjetas), alto de «Hoy» a 390×844 — `scripts/e2e/_verify-tope.mjs` la vuelve a
// imprimir en cada corrida, así que se re-mide, no se hereda:
//     sin tope → 1.526 px (2,1 pantallas) · 4 mensajes
//     tope 3   → 1.501 px (2,1)           · 3
//     tope 2   → 1.355 px (1,9)           · 2   ← elegido
//     tope 1   → 1.189 px (1,6)           · 1
//     tope 0   →   998 px (1,4)           · 0
// 🔴 NO hay codo en la curva: cada aviso cuesta 150-190 px, parejo. Así que el número NO lo
// eligió el dato — lo elige el criterio de producto, y el dato dice lo que cuesta cambiarlo:
// el héroe ya pide UNA cosa (entrenar), y dos avisos más es lo máximo que cabe en la pantalla
// sin obligar a la persona a decidir cuál de cinco atiende. Moverlo es una línea y el PO tiene
// la cuenta al lado.
const TODAY_MAX_CARDS = 2;
// ── El REPARTO de un tope, compartido por las dos pantallas que lo usan (v581) ──
// Nació dentro de `todayCardPlan` (v505, el asesorado) y se extrajo al aparecer la segunda
// superficie con la misma regla (el Inicio del coach). Una sola implementación: dos copias del
// «quién cabe y quién no» acaban decidiendo distinto, que es la clase v448/v511 aplicada al orden.
// Lo que cada pantalla aporta es SU lista de prioridad y SU tope; el reparto es el mismo.
function _capPlan(presentes, prioridad, max) {
  const tope = Math.max(0, parseInt(max) || 0);
  const hay = new Set(presentes || []);
  // El orden de salida es el de PRIORIDAD, no el que traiga quien llame: dos pantallas con la
  // misma gente tienen que decidir igual.
  const orden = prioridad.filter(id => hay.has(id));
  // Lo que llegue sin puesto en la lista se respeta y NO se topa: preferimos que salga una
  // tarjeta nueva de más a que desaparezca en silencio por habérsenos olvidado prioritizarla.
  const sinRango = (presentes || []).filter(id => prioridad.indexOf(id) === -1);
  return {
    visibles: orden.slice(0, tope).concat(sinRango),
    ocultas: orden.slice(tope),
  };
}
function todayCardPlan(presentes, opts) {
  opts = opts || {};
  const max = (opts.max === undefined) ? TODAY_MAX_CARDS : opts.max;
  return _capPlan(presentes, TODAY_CARD_PRIORITY, max);
}

// ── LOS PENDIENTES DEL INICIO DEL COACH (v756 b) ───────────────────────────────────────────────────
// Decisión del PO (22-nov): el Inicio queda en las cifras, UNA lista de Pendientes, la Tienda y los Prioritarios. Esta lista REEMPLAZA
// el tope de dos avisos de v581/v592 («Tienes N avisos más»): junta lo que eran cinco avisos sueltos, muestra 3 —del más urgente al
// menos urgente— y «Ver N más» abre el resto (nada se silencia). Si no hay nada pendiente, la tarjeta no aparece. El orden de urgencia:
//   await    · chats que llevan más de 24 h sin respuesta (v647)          — las esperas largas son lo que más cuesta
//   dolor    · el dolor que el propio coach reportó en «Mi entrenamiento» — salía en la tarjeta que se quitó del Inicio
//   vence    · planes que vencen en 5 días o ya vencieron (con WhatsApp)  — plata con fecha
//   nuevas   · cuentas que se registraron solas esta semana (v732)
//   descarga · semana de descarga terminada (v434): una tarea que no expira sola
//   pulso    · motivos para felicitar o escribir (v353)
const COACH_NOTICE_PRIORITY = ['await', 'dolor', 'vence', 'nuevas', 'descarga', 'pulso'];
const COACH_MAX_NOTICES = 3;
// Planes que vencen en 5 días o ya vencieron (por vencer, en gracia o vencido): el más urgente primero. PURA.
function coachVencimientos(clients, now) {
  const t = new Date(now == null ? Date.now() : now).getTime();
  return (clients || []).filter(c => c && clientIsChargeable(c)).map(c => {
    const pays = (c.payments || []).slice().sort((a, b) => new Date(b.dueDate) - new Date(a.dueDate));
    if (!pays.length) return null;
    const dueMs = new Date(pays[0].dueDate).getTime();
    const st = MS.getStatus(c, new Date(t));
    if (!(st === 'expiring' || st === 'overdue' || st === 'grace') || !(dueMs <= t + 5 * 86400000)) return null;
    return { id: c.id, name: c.name || '', dueMs, st };
  }).filter(Boolean).sort((a, b) => a.dueMs - b.dueMs);
}
// «venció hace 3 días» · «vence hoy» · «vence mañana» · «vence el jueves» · «vence el 28 de noviembre». PURA.
function pendVenceTxt(dueMs, now) {
  const t = new Date(now == null ? Date.now() : now);
  const dia = x => { const d = new Date(x); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const dif = Math.round((dia(dueMs) - dia(t)) / 86400000);
  if (dif < 0) return 'venció hace ' + (-dif) + (dif === -1 ? ' día' : ' días');
  if (dif === 0) return 'vence hoy';
  if (dif === 1) return 'vence mañana';
  const d = new Date(dueMs);
  return dif <= 6 ? 'vence el ' + d.toLocaleDateString('es-CO', { weekday: 'long' }) : 'vence el ' + d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
}
// Convierte lo que hay pendiente en UNA lista de filas {cat, id, nivel, texto, accion}. `d` = {now, await, dolor, vence, nuevas, descarga, pulso}.
// Los chats que esperan van en UNA fila (su acción abre Mensajes o el chat); lo demás, una fila por persona. PURA.
function coachPendientesLista(d) {
  d = d || {};
  const now = d.now == null ? Date.now() : d.now;
  const out = [];
  const aw = d.await || [];
  if (aw.length) {
    const h = Math.max.apply(null, aw.map(x => x.horas || 0));
    out.push({ cat: 'await', id: 'await', nivel: 'rojo', texto: aw.length + ' ' + (aw.length === 1 ? 'chat espera' : 'chats esperan') + ' tu respuesta · ' + chatWaitText(h), accion: { t: aw.length === 1 ? 'chat' : 'mensajes', id: aw[0].id } });
  }
  (d.dolor || []).forEach(x => out.push({ cat: 'dolor', id: 'dolor', nivel: 'ambar', texto: x.texto, accion: { t: 'entreno' } }));
  (d.vence || []).forEach(x => out.push({ cat: 'vence', id: 'vence:' + x.id, nivel: x.dueMs < now ? 'rojo' : 'ambar', texto: x.name + ' ' + pendVenceTxt(x.dueMs, now), accion: { t: 'detalle', id: x.id }, wa: x.id }));
  (d.nuevas || []).forEach(x => out.push({ cat: 'nuevas', id: 'nuevas:' + x.id, nivel: 'verde', texto: x.name + ' · cuenta nueva' + (x.when ? ' · ' + x.when : ''), accion: { t: 'nueva', id: x.id } }));
  (d.descarga || []).forEach(x => out.push({ cat: 'descarga', id: 'descarga:' + x.id, nivel: 'ambar', texto: x.name + ': terminó su descarga · devuélvele el plan', accion: { t: 'detalle', id: x.id } }));
  (d.pulso || []).forEach(x => out.push({ cat: 'pulso', id: 'pulso:' + x.id + ':' + x.type, nivel: 'verde', texto: x.name + ' · ' + x.label, accion: { t: 'pulso', id: x.id, type: x.type }, descartable: true }));
  return out;
}
// Las 3 de arriba (por urgencia, y dentro de cada tipo en el orden en que llegaron) y el resto. Lo que no tenga puesto va AL FINAL, nunca se pierde.
function coachPendientesPlan(items, opts) {
  const max = Math.max(0, parseInt(opts && opts.max !== undefined ? opts.max : COACH_MAX_NOTICES, 10) || 0);
  const rango = c => { const i = COACH_NOTICE_PRIORITY.indexOf(c); return i < 0 ? COACH_NOTICE_PRIORITY.length : i; };
  const orden = (items || []).map((x, i) => ({ x, i })).sort((a, b) => (rango(a.x.cat) - rango(b.x.cat)) || (a.i - b.i)).map(o => o.x);
  return { visibles: orden.slice(0, max), ocultos: orden.slice(max), total: orden.length };
}

// Config del HIIT de un ejercicio (trabajo/descanso en segundos) y segundos de un isométrico.
// Viven aquí —y no en app-4, donde nacieron— porque `exDoseShort` los necesita y la regla no
// puede tener dos fuentes: la dosis del héroe y la del entreno deben decir lo MISMO.
function hiitCfg(ex) { const c = (ex && ex.hiit) || {}; return { work: parseInt(c.work) || 30, rest: parseInt(c.rest) || 15 }; }
function holdSecsOf(ex) { ex = ex || {}; return parseInt(ex.holdSecs) || parseInt(ex.reps) || 60; }

// ── Duración PRESCRITA de una sesión que es SOLO HIIT (v545). PURA. ──
// POR QUÉ: Luisa y Carla hicieron el MISMO HIIT (10 rondas de 30/15), las dos marcaron 10/10, y
// la app les mostró «8 min · 92 kcal» y «7 min · 67 kcal» — 504 y 405 segundos guardados. Lo que
// les saltó a la vista fueron las calorías: 25 de diferencia por el mismo trabajo. Ninguno de los
// dos números estaba mal: medía el reloj de pared
// entre la 1ª ronda cerrada y la última, así que una pausa —o el celular bloqueado, que en Android
// congela el temporizador— se cuenta como entrenamiento. Y como las calorías se estiman sobre ese
// tiempo, Luisa recibió ~25 kcal por 99 segundos en los que quizá no estaba pedaleando.
// En un HIIT el tiempo NO es una medición: está decidido de antemano por el protocolo. 10 rondas
// de 30s con 9 pausas de 15s son 435s, para quien sea. Por eso, cuando la sesión es 100% HIIT, la
// duración se DERIVA de las rondas cerradas y deja de depender del reloj.
// Se aplica SOLO si TODOS los ejercicios son HIIT (los tres presets del catálogo lo son). En una
// sesión mixta —pesas + un HIIT al final— el reloj de pared sigue siendo la única fuente honesta
// del tiempo total, así que devuelve null y el llamador no toca nada.
// NO se clampa a 60s como el reloj: ese piso protege contra una MEDICIÓN absurda, y esto no se
// mide. Si alguien cerró una sola ronda de 30s, la respuesta honesta es 30s.
// doneByEx: rondas CERRADAS por ejercicio, en el mismo orden que routine.exercises.
function hiitProtocolSec(routine, doneByEx) {
  const exs = (routine && routine.exercises) || [];
  if (!exs.length) return null;
  if (!exs.every(e => exTrack(e) === 'hiit')) return null;
  let sec = 0;
  for (let i = 0; i < exs.length; i++) {
    const n = Math.max(0, parseInt((doneByEx || [])[i], 10) || 0);
    if (!n) continue;
    const c = hiitCfg(exs[i]);
    sec += n * c.work + (n - 1) * c.rest;
  }
  return sec > 0 ? sec : null;
}

// Dosis COMPACTA de un ejercicio, para la columna derecha del héroe. PURA.
// 🔴 Clase de bug ya conocida (Camilo, 2026-06-29): pintar «S×R» para todo le decía «1×20
// series × reps» a un cardio de 20 minutos. Cada modalidad se dice en su unidad o no se dice.
function exDoseShort(ex) {
  ex = ex || {};
  const t = exTrack(ex);
  const sets = Math.max(0, parseInt(ex.sets) || 0);
  if (t === 'cardio') { const m = parseInt(ex.reps) || 0; return m > 0 ? m + ' min' : ''; }
  if (t === 'hiit') return sets > 0 ? sets + ' ronda' + (sets === 1 ? '' : 's') : '';
  if (t === 'tiempo') return sets > 0 ? sets + ' × ' + holdSecsOf(ex) + 's' : holdSecsOf(ex) + 's';
  const reps = String(ex.reps == null ? '' : ex.reps).trim();
  // v611: la unidad solo se nombra cuando NO son repeticiones. El héroe es una lista compacta y
  // «3 × 12 reps» en 373 de 374 ejercicios es ruido; «3 × 40 pasos» es lo único que hace legible
  // la dosis del granjero (antes decía «3 × 40» sin unidad — reporte del PO).
  const u = repsUnitOf(ex);
  const rs = reps && u !== 'reps' ? reps + ' ' + u : reps;
  if (!sets) return rs;
  return rs ? sets + ' × ' + rs : String(sets);
}

// Tamaño del titular según lo LARGO que sea el nombre de la rutina. El 34 px de la maqueta solo
// funciona con nombres cortos; a 40 caracteres son cuatro líneas y el héroe se come la pantalla.
const HERO_TITLE_SIZES = ['xl', 'lg', 'md'];
function heroTitleSize(name) {
  const n = String(name == null ? '' : name).trim().length;
  if (n <= 18) return 'xl';   // «Pierna y glúteo» — 34 px
  if (n <= 30) return 'lg';   // 28 px
  return 'md';                // 24 px — a 40 caracteres caben en dos líneas a 360 px
}

// Cuántos ejercicios se listan como máximo. Si sobran, la última fila los resume («y 3 más»):
// nunca se listan MÁS de HERO_MAX_LINES filas, pero tampoco se esconde que existen.
const HERO_MAX_LINES = 6;
function todayHeroModel(routine, opts) {
  opts = opts || {};
  const exs = ((routine && routine.exercises) || []).filter(Boolean);
  if (!exs.length) return null;   // rutina vacía → no hay promesa que hacer; la vista degrada sola
  const max = Math.max(2, parseInt(opts.max) || HERO_MAX_LINES);
  const show = exs.length <= max ? exs.length : max - 1;
  const mins = estimateWorkoutMinutes(routine, { secsPerSet: opts.secsPerSet });
  return {
    name: String((routine && routine.name) || '').trim() || 'Entrenamiento',
    size: heroTitleSize((routine && routine.name) || ''),
    count: exs.length,
    mins: mins,
    // 🔴 `underHour` SE RETIRA en v533 y se deja en `false` para no romper a quien lo lea de una
    // caché vieja. La frase «te toma menos de una hora» se incumplía en el **48 %** de las 172
    // sesiones emparejadas con su rutina, y **no hay forma de arreglarla**: con la constante
    // recalibrada baja al 43 %, con margen al 40 %, y calibrando por persona el error mediano
    // sigue en 13,4 min (una franja de ±40 % solo cubre el 72 %). La duración de una sesión de
    // gimnasio no se puede predecir desde el plan. El NÚMERO sí se arregló y se queda; la promesa
    // categórica no, porque una frase que falla una de cada dos veces enseña a no creerle a la app.
    underHour: false,
    lines: exs.slice(0, show).map((e, i) => ({
      n: String(i + 1).padStart(2, '0'),
      name: String((e && e.name) || '').trim() || 'Ejercicio',
      dose: exDoseShort(e),
    })),
    rest: exs.length - show,
  };
}

// F2 (2026-07-26) — ¿QUIÉN SOY en la comunidad, sin haber abierto la pestaña?
// A4 preguntaba por los logros solo si `CMTY.profile` estaba cargado, y eso exige haber entrado a
// Comunidad en ESA MISMA carga (`renderCommunity` tiene un solo llamador). En la sesión típica
// —abrir, entrenar, cerrar— el perfil era null y la pregunta NO se pintaba nunca: la ironía de una
// feature que nació justo porque «quien no entra a Ajustes nunca lo enciende». Lo mismo tapaba
// «Compártelo con tu gente» y, peor, el refresco del snapshot al terminar el entreno (sin él el
// servidor nunca recalcula la racha de quien no abre la pestaña → sus logros no se emiten jamás).
// PURA. Fuentes de más fresca a menos: perfil cargado → sonda de A2 (1×/día desde «Hoy») → caché
// de la última vez que se abrió la pestaña en este aparato.
// Devuelve null cuando NINGUNA fuente sabe: no se pregunta a ciegas (mismo candado que A2).
function communityMe(profile, probe, cache) {
  if (profile && typeof profile === 'object') return profile;
  if (probe && probe.hasProfile === false) return null;   // la sonda SABE que no hay perfil
  if (probe && probe.hasProfile === true && typeof probe.showMilestones === 'boolean') {
    return { show_milestones: probe.showMilestones };
  }
  // Sonda vieja (sin el campo) o ausente → la caché de disco, que sí trae el perfil completo.
  const cp = cache && cache.profile;
  if (cp && typeof cp === 'object') return cp;
  return null;
}

// ADOPCIÓN A3 — EL COACH INVITA. A1 y A2 trabajan sobre quien ya abre la app; el canal que de
// verdad mueve a la gente del gym es Camilo escribiéndoles (misma lección de v364: el chat interno
// solo alcanza a quien ya entra, WhatsApp alcanza a quien no). Estas dos funciones son PURAS.
//
// Cuántos de mi gym ya activaron su perfil. `memberIds` = mi directorio (community_gym_members),
// `profileIds` = los que tienen fila en community_profiles Y me son visibles. Deduplica y solo
// cuenta como activo a quien esté en AMBAS listas: un perfil que no es de mi gym no infla la cifra.
// F5 (2026-07-26): `pending` NO es cuántos puede invitar. El modal decía «A los otros N puedes
// invitarlos desde esta lista» contando al PROPIO COACH (su fila nunca lleva botón) y a miembros
// que ya no están en `DB.clients` (archivados: no tienen fila en la lista) → podía decir «al que
// falta» con CERO botones en pantalla. `listedIds` = los que la lista realmente ofrece invitar;
// cuando se pasa, `invitable` es la cifra honesta para esa frase. Sin él, se comporta como antes.
function communityGymAdoption(memberIds, profileIds, listedIds) {
  const members = new Set((memberIds || []).filter(x => typeof x === 'string' && x));
  const withProf = new Set((profileIds || []).filter(x => typeof x === 'string' && x));
  let active = 0;
  members.forEach(id => { if (withProf.has(id)) active++; });
  const total = members.size;
  const out = { total: total, active: active, pending: total - active };
  if (listedIds != null) {
    const listed = new Set((listedIds || []).filter(x => typeof x === 'string' && x));
    let invitable = 0;
    members.forEach(id => { if (!withProf.has(id) && listed.has(id)) invitable++; });
    out.invitable = invitable;
  }
  return out;
}

// F5 — la SEGUNDA frase del modal («…y a los otros los invitas desde esta lista»). Pura, porque
// tiene cuatro casos con significados distintos y ninguno puede mentirle al coach:
//   · hay a quién invitar        → se dice cuántos (los que TIENEN botón en pantalla)
//   · no falta nadie             → celebración
//   · el único que falta es ÉL   → no se invita a sí mismo; se le dice dónde crear su perfil
//   · faltan, pero fuera de la lista (asesorados archivados) → se dice que desde aquí no se puede
// `opts.coachPending` = el coach está en su propio gym y todavía no tiene perfil de comunidad.
function communityGymHint(adoption, opts) {
  const a = adoption || {}, o = opts || {};
  const invitable = Number(a.invitable) > 0 ? Number(a.invitable) : 0;
  const pending = Number(a.pending) > 0 ? Number(a.pending) : 0;
  if (invitable === 1) return 'Al que falta puedes invitarlo por WhatsApp desde esta lista.';
  if (invitable > 1) return 'A los otros ' + invitable + ' puedes invitarlos por WhatsApp desde esta lista.';
  if (pending === 0) return 'Tu comunidad está completa 🎉';
  const fuera = pending - (o.coachPending ? 1 : 0);
  if (fuera <= 0) return 'El que falta eres tú: crea tu perfil desde «Mi entrenamiento» → Comunidad.';
  if (fuera === 1) return 'A quien falta no puedes invitarlo desde aquí: ya no está en tu lista de asesorados.';
  return 'A los ' + fuera + ' que faltan no puedes invitarlos desde aquí: ya no están en tu lista de asesorados.';
}

// El mensaje de invitación. Se manda por WhatsApp, así que es TEXTO PLANO (nada de HTML) y lo
// revisa el coach antes de enviarlo — AVI nunca escribe sola a un asesorado.
// El texto dice la verdad de lo que se verá (apodo + constancia) y de lo que NO (peso/fotos/kilos),
// que es exactamente la corrección de copy que salió en A1: el gym también te ve.
const CMTY_INVITE_URL = 'https://app.avientrena.com/';
function communityInviteMsg(name, peers, url) {
  const first = (typeof name === 'string' ? name.trim().split(/\s+/)[0] : '') || '';
  const saludo = first ? 'Hola ' + first + ' 👋' : '¡Hola! 👋';
  const n = Number(peers);
  const cuantos = (n > 0)
    ? (n === 1 ? ' Ya hay alguien del gym en la comunidad de AVI.' : ' Ya somos ' + n + ' del gym en la comunidad de AVI.')
    : ' Abrimos la comunidad del gym en AVI.';
  return saludo + cuantos +
    ' Puedes ver en qué van tus compañeros y darles ánimo.' +
    ' Se ve tu apodo y tu constancia — nunca tu peso, tus fotos ni tus kilos.' +
    ' Si te suena, entra a AVI, abre Progreso y toca Comunidad: ' +
    ((typeof url === 'string' && url) ? url : CMTY_INVITE_URL);
}

// ══════════════════════════════════════════════════════════════════════
// ¿EL LOGIN FALLO POR FALTA DE CONEXION O PORQUE LA CLAVE ESTA MAL?
// ──────────────────────────────────────────────────────────────────────
// Carla lo reporto el 31-ago: «necesito internet para entrar». Reproducido — sin señal
// la app respondia «Email o contraseña incorrectos», o sea que le echaba la culpa a su
// clave, y encima le GASTABA un intento de los 5 que la bloquean 30 segundos. La castigaba
// por no tener red.
//
// Ya existia un aviso de conexion, pero solo cubria que la libreria de auth no hubiera
// CARGADO (CDN caido). Cuando si carga —lo normal, la cachea el Service Worker— y lo que
// falla es la PETICION, caia al mensaje de credenciales. Puerta cerrada, ventana abierta.
//
// La señal que separa los dos casos es limpia y no necesita adivinar sobre el texto del
// error: si el servidor RESPONDIO, la respuesta trae un `status` HTTP y un 4xx significa
// que juzgó las credenciales; si la peticion no llego, no hay status (y `signInEmail`
// lanza). PURA: recibe el error y lo que dice el navegador de su conexion.
function loginFailIsNetwork(err, online) {
  if (online === false) return true;            // el propio navegador ya lo dice
  if (!err) return false;                       // sin error no hay nada que clasificar
  const st = (err.status != null) ? err.status : err.statusCode;
  // 4xx = el servidor contesto y rechazo las credenciales. 5xx o 0 = no fue culpa de ella.
  if (typeof st === 'number') return !(st >= 400 && st < 500);
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet|err_network/i
    .test(String((err && err.message) || err || ''));
}

// ══════════ v679 · «NO CONFIRMASTE TU CORREO» NO ES «CONTRASEÑA INCORRECTA» (R14, hallazgo H2) ══════════
// Supabase responde 400 con `error_code:'email_not_confirmed'` (la librería lo deja en `err.code`)
// DESPUÉS de comprobar la contraseña: la clave era buena. El login lo trataba como credenciales malas,
// gastaba uno de los 5 intentos que bloquean 30 s y no decía nada del correo, y no había forma de
// pedirlo otra vez. Medido: Elías A. (25-jul) se registró y nunca confirmó; Lucía Ríos (15-sep)
// se atascó y 76 s después se registró de nuevo con Google (hoy tiene una cuenta viva y una fantasma).
// PURA. Por código y, de respaldo, por el texto (una versión de la librería que no pase el código).
function loginNeedsConfirm(err) {
  if (!err) return false;
  if (err.code === 'email_not_confirmed') return true;
  return /email not confirmed/i.test(String(err.message || ''));
}

// ══════════ v679 · DOMINIOS QUE NO SON DEL COACH (R14, hallazgo H1) ══════════
// Hay cuentas creadas por el coach con correos inventados en `avi.com` y `apex.com`, y esos dominios
// SÍ reciben correo (MX de Microsoft 365 de terceros, medido el 27-sep: 9 asesorados, uno menor). Un
// «olvidé mi contraseña» ahí manda el enlace —que abre la cuenta— a un desconocido. La salida real es
// que el coach le cambie el correo o le ponga una clave nueva desde «Editar asesorado».
// 🔒 Esto NO cierra el riesgo: alguien puede pedirlo directo al servidor. Lo que evita es el caso más
//    probable — que la propia persona, sin saberlo, le mande su enlace a un tercero. Cuando el coach
//    cambie esos correos, la lista se queda sin nadie a quien aplicar y no estorba.
// PURA. Compara el dominio EXACTO: `avientrena.com` o `mail.avi.com` no son `avi.com`.
const RESET_DOMINIOS_AJENOS = ['avi.com', 'apex.com'];
function resetPassWouldLeak(email) {
  const e = String(email || '').trim().toLowerCase();
  const i = e.lastIndexOf('@');
  if (i < 1) return false;
  return RESET_DOMINIOS_AJENOS.indexOf(e.slice(i + 1)) >= 0;
}

// ══════════════════════════════════════════════════════════════════════
// ETIQUETAS DEL EJE DE UNA GRAFICA — cuales caben
// ──────────────────────────────────────────────────────────────────────
// Las tres graficas SVG pintaban una etiqueta por punto sin preguntar si cabia: con 12
// sesiones el eje de «Volumen por sesion» quedaba ilegible («15 a17ea9o18 ago…»), y lo
// mismo los valores de «tus series, sesion a sesion». La unica que se defendia lo hacia
// con un tope escrito a ojo (length<=8), que es el error contrario: en cuanto hay 9
// puntos ESCONDE TODAS las fechas.
//
// Aqui se DERIVA del ancho real. PRIMERO y ULTIMO siempre entran —son los que le dan el
// rango a la serie—, y si al ultimo le queda pegada la anterior, se cae la anterior.
//
// PURA. `charW` es el ancho aproximado de un caracter a la tipografia de esa grafica.
const CHART_LABEL_GAP = 6;   // aire minimo entre dos etiquetas vecinas, en px
function chartLabelIndices(labels, chartW, charW) {
  const n = Array.isArray(labels) ? labels.length : 0;
  if (n <= 0) return [];
  if (n === 1) return [0];
  const largo = labels.reduce((m, l) => Math.max(m, String(l == null ? '' : l).length), 0);
  const anchoEtiqueta = largo * Math.max(1, charW || 6) + CHART_LABEL_GAP;
  const espaciado = Math.max(1, (chartW || 0)) / (n - 1);
  const paso = Math.max(1, Math.ceil(anchoEtiqueta / espaciado));
  const idx = [];
  for (let i = 0; i < n - 1; i += paso) idx.push(i);
  const ultimo = n - 1;
  while (idx.length && (ultimo - idx[idx.length - 1]) * espaciado < anchoEtiqueta) idx.pop();
  idx.push(ultimo);
  return idx;
}

// ══════════════════════════════════════════════════════════════════════
// IDENTIDAD DE UN EJERCICIO DENTRO DEL HISTORIAL
// ──────────────────────────────────────────────────────────────────────
// El NOMBRE que guarda una sesión es una COPIA que el coach puede editar en la
// rutina; el ID es la identidad estable. Agrupar el historial por nombre parte un
// mismo ejercicio en dos filas en cuanto alguien lo renombra — medido en producción
// el 31-ago sobre el historial del PO: `e29`, `e10` y `e11` aparecían cada uno bajo
// DOS nombres (el suyo hasta el 26-ago y el del catálogo desde el 27), así que sus
// series salían repartidas y «cuánto le das a cada músculo» contaba de menos.
// Es la misma lección de v546 con el filtro de dolor, aplicada a las estadísticas.
//
// Segunda mitad del problema: **las sesiones anteriores a finales de junio NO traen
// `id`** (llegó después), así que para esas el id no se puede leer — se APRENDE, del
// propio historial, qué id le corresponde a cada nombre. El puente solo se usa cuando
// es INEQUÍVOCO: si un mismo nombre se vio con dos ids distintos, no se adivina y cada
// uno se queda por su lado.
//
// PURA: recibe las sesiones y devuelve dos funciones. `keyOf(ex)` da la clave de
// agrupación; `nameOf(key)` da el rótulo, que es el nombre MÁS RECIENTE visto para ese
// ejercicio — el que la persona está usando hoy y por lo tanto reconoce.
function exerciseIdentity(sessions) {
  const idsPorNombre = new Map();   // nombre normalizado → Set de ids vistos con él
  const vistas = [];
  (sessions || []).forEach(s => {
    const t = new Date(s && s.date).getTime();
    ((s && s.exercises) || []).forEach(ex => {
      if (!ex) return;
      const nombre = String(ex.name == null ? '' : ex.name).trim();
      const n = _norm(nombre).trim();
      if (ex.id) {
        if (!idsPorNombre.has(n)) idsPorNombre.set(n, new Set());
        idsPorNombre.get(n).add(String(ex.id));
      }
      vistas.push({ ex, nombre, t: isNaN(t) ? 0 : t });
    });
  });
  // El puente nombre→id SOLO cuando ese nombre nunca se vio con otro id.
  const puente = new Map();
  idsPorNombre.forEach((ids, n) => { if (ids.size === 1) puente.set(n, [...ids][0]); });

  const keyOf = ex => {
    if (!ex) return '';
    const n = _norm(String(ex.name == null ? '' : ex.name)).trim();
    if (ex.id) return String(ex.id);
    if (puente.has(n)) return puente.get(n);
    return 'n:' + n;   // sin id y sin puente: se agrupa por su propio nombre
  };

  // Rótulo = el nombre más reciente. Desempate por orden de aparición (determinista).
  const rotulo = new Map();
  vistas.forEach(({ ex, nombre, t }) => {
    const k = keyOf(ex); if (!k || !nombre) return;
    const prev = rotulo.get(k);
    if (!prev || t > prev.t) rotulo.set(k, { nombre, t });
  });
  return { keyOf, nameOf: k => (rotulo.get(k) || {}).nombre || '' };
}

// ══════════════════════════════════════════════════════════════════════
// PROGRESO POR EJERCICIO (gráfica de evolución del asesorado)
// ──────────────────────────────────────────────────────────────────────
// Agrega el historial en una serie por ejercicio: un punto por día entrenado
// con el MEJOR valor de ese día (y el volumen, en peso_reps). El "mejor valor"
// depende de la modalidad (track): peso máx, reps máx, segundos máx, minutos
// sumados o rondas. Pura: recibe el array de sesiones (como se guarda, nuevo→viejo)
// y lo invierte internamente para que la serie quede viejo→nuevo (la lee el chart).
// El consumidor (buildExerciseProgress en index.html) solo le pasa DB.history[cid].
function computeExerciseProgress(history) {
  const sessions = (history || []).slice().reverse(); // oldest first
  // Clave por IDENTIDAD, no por nombre: un ejercicio renombrado es el mismo ejercicio.
  const ident = exerciseIdentity(history || []);
  const map = {}; // key: identidad del ejercicio (id, o su nombre si nunca tuvo id)
  sessions.forEach(s => {
    const dateStr = new Date(s.date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    (s.exercises || []).forEach(ex => {
      // track viene del historial; las sesiones antiguas sin track son peso_reps.
      const track = ex.track || 'peso_reps';
      const done = (ex.sets || []).filter(st => st.done);
      let val = 0, vol = 0, unit = 'kg';
      if (track === 'peso_reps') {
        const ws = done.filter(st => parseFloat(st.kg) > 0);
        if (!ws.length) return; // sin peso registrado
        val = Math.max(...ws.map(st => parseFloat(st.kg)));
        vol = ws.reduce((t, st) => t + (parseFloat(st.kg) || 0) * (parseFloat(st.reps) || 0), 0);
        unit = 'kg';
      } else if (track === 'reps') {
        const rs = done.filter(st => parseInt(st.reps) > 0); if (!rs.length) return;
        val = Math.max(...rs.map(st => parseInt(st.reps) || 0)); unit = 'reps';
      } else if (track === 'tiempo') {
        const ts = done.filter(st => parseInt(st.secs) > 0); if (!ts.length) return;
        val = Math.max(...ts.map(st => parseInt(st.secs) || 0)); unit = 's';
      } else if (track === 'cardio') {
        const cs = done.filter(st => parseFloat(st.min) > 0); if (!cs.length) return;
        val = cs.reduce((t, st) => t + (parseFloat(st.min) || 0), 0); unit = 'min';
      } else if (track === 'hiit') {
        if (!done.length) return; val = done.length; unit = 'rondas';
      } else return;
      const k = ident.keyOf(ex);
      if (!map[k]) map[k] = { key: k, name: ident.nameOf(k) || ex.name, icon: ex.icon || '💪', muscle: ex.muscle, unit, points: [] };
      map[k].unit = unit;
      // Un punto por fecha de sesión (si entrenó dos veces el mismo día, toma el máx).
      const existing = map[k].points.find(p => p.dateStr === dateStr);
      if (existing) { existing.maxKg = Math.max(existing.maxKg, val); existing.vol += vol; }
      else map[k].points.push({ date: s.date, dateStr, maxKg: val, vol: Math.round(vol) });
    });
  });
  // Conserva ejercicios con ≥1 punto; ordena por nº de puntos (más datos primero).
  return Object.values(map).filter(e => e.points.length >= 1).sort((a, b) => b.points.length - a.points.length);
}

// ══════════════════════════════════════════════════════════════════════
// PANEL «CARGAS» DEL COACH — el modelo de UNA fila (v585)
// ──────────────────────────────────────────────────────────────────────
// El panel pintaba como titular `points[último].maxKg` —el peso de la ÚLTIMA
// sesión— SIN rotularlo, y la flecha ↑/↓ comparaba esa última contra la PRIMERA
// sesión de toda la historia. Medido el 7-sep-2026 sobre los 229 ejercicios-persona
// en kg de producción: en 59 (26%) el titular NO era el récord —Salomón, prensa de
// pierna: récord 90 kg y en pantalla 10— y de los 34 marcados «↓ bajando», 9 tenían
// el récord POR ENCIMA de su primera sesión, o sea progreso real contado como
// retroceso. Un día liviano no es una regresión, y el coach decide cargas leyendo
// esto.
//
// El récord se computa del PROPIO historial (`Math.max` de los puntos), igual que
// la tarjeta «Progreso por ejercicio» que ya lo hacía bien: NO se lee de `ax_pr`,
// que solo se carga al abrir la ficha de una persona (así que en este panel está
// vacío) y además se atasca — medido, coincide con el historial en 196 de 204 (96%),
// y donde no coincide el historial es el que tiene razón.
//
// `stalledKeys` = las claves que el detector de estancamiento (`stalledExercises`,
// v433) marcó para esta persona. Se casa por IDENTIDAD, que es lo que hizo posible
// agrupar `exercisePerfSeries` por id: casando por NOMBRE se perdían 2 de 20 marcas
// en producción. Ese detector ya está calibrado y tiene sus compuertas de persona
// (principiante en adaptación, historial mínimo) — aquí no se inventa un umbral.
//
// PURA: sin DOM, sin DB y SIN FORMATO — devuelve los números crudos y un estado;
// cómo se escriben lo decide quien pinta.
function progressRowModel(ex, stalledKeys) {
  const pts = (ex && ex.points) || [];
  if (!pts.length) return null;
  const vals = pts.map(p => p.maxKg);
  const record = Math.max.apply(null, vals);
  const first = vals[0], last = vals[vals.length - 1];
  // Sesiones transcurridas desde que estableció esa marca por PRIMERA vez — o sea
  // «cuánto lleva sin MEJORARLA», que es lo que el coach necesita leer en una meseta.
  // Ojo: no es «sesiones por debajo del récord»; quien repite su mejor peso cuatro
  // veces está plantado igual, y esa cuenta daría 0 justo en el caso más típico.
  let firstAt = 0;
  for (let i = 0; i < pts.length; i++) { if (pts[i].maxKg >= record) { firstAt = i; break; } }
  const sinceRecord = pts.length - 1 - firstAt;
  const stalled = !!(stalledKeys && (typeof stalledKeys.has === 'function'
    ? stalledKeys.has(ex.key) : stalledKeys[ex.key]));
  return {
    key: ex.key, name: ex.name, unit: ex.unit || 'kg', sessions: pts.length,
    record, first, last,
    gain: record - first,          // progreso REAL acumulado; nunca puede ser negativo
    atRecord: last >= record,      // su última sesión ES su mejor marca
    sinceRecord,
    // El estado que se pinta. `stalled` MANDA: es lo accionable para el coach, y lo
    // dice un detector con criterio, no la comparación de dos puntos sueltos.
    state: stalled ? 'stalled' : (record > first ? 'up' : 'flat'),
  };
}

// ¿Esta fila pasa el filtro del panel? Puro. El filtro «bajando» de antes NO tiene
// relevo directo: con la tendencia medida contra el récord es imposible por
// construcción (el récord nunca es menor que la primera sesión), así que quedaría
// SIEMPRE vacío. Lo que el coach necesitaba de ese filtro —«¿a quién no le está
// subiendo la carga?»— lo responde «estancados», que sí tiene población medida
// (20 ejercicios en 5 personas el 7-sep) y viene del detector calibrado.
function progressRowMatches(model, filter) {
  if (!model) return false;
  if (!filter || filter === 'all') return true;
  if (filter === 'up') return model.state === 'up';
  if (filter === 'stalled') return model.state === 'stalled';
  return true;
}

// ══════════════════════════════════════════════════════════════════════
// COACH INTELIGENTE — motor de insights proactivos (Capa B, v352)
// ──────────────────────────────────────────────────────────────────────
// Función PURA: recibe `now` SIEMPRE (jamás Date.now() adentro), sin DOM, sin
// localStorage, sin DB. Devuelve el insight de MAYOR prioridad NO silenciado, o
// null. Reglas deterministas (docs/plan-coach-inteligente §11.E3). Voz AVI cálida.
// sessions = DB.history[cid] (nuevo→viejo) · prs = DB.prs[cid] (mapa key→{val,unit,reps,date,name,…})
// opts = { isFree:bool, muted:{tipo: ts_hasta_ms} }. Umbrales como constantes para ajuste fácil.
const INSIGHT_INACTIVE_DAYS = 4;   // días sin entrenar → "te extrañamos"
const INSIGHT_RECORD_HOURS = 48;   // ventana de un PR "reciente"
const INSIGHT_STREAK_WEEKS = 2;    // semanas de plan cumplidas → celebrar racha
const INSIGHT_DELOAD_WEEKS = 4;      // semanas de plan a tope → sugerir descarga (premium, v353)
const INSIGHT_WATER_MIN_LOGGED = 3;  // días con agua registrada para evaluar el hábito (v353)
const INSIGHT_WATER_MET_MAX = 1;     // si cumplió la meta en ≤1 de esos días → anduvo flojo
const INSIGHT_BW_MIN_ENTRIES = 3;    // registros de peso mínimos para evaluar tendencia (v353)
const INSIGHT_BW_WINDOW_DAYS = 45;   // ventana de la tendencia de peso
const INSIGHT_BW_MIN_DELTA = 0.5;    // kg de cambio para que valga la pena celebrar

// ── Detectores COMPARTIDOS por coachInsight (asesorado) y coachPulse (coach), v353 ──
// Puros. Extraídos para no duplicar la detección entre los dos lados de la misma máquina.
// _insRecordOf: el PR más nuevo dentro de la ventana de 48 h, o null.
function _insRecordOf(prs, nowTs) {
  let best = null;
  Object.keys(prs || {}).forEach(k => {
    const p = prs[k]; if (!p || !p.date) return;
    const t = new Date(p.date).getTime(); if (isNaN(t)) return;
    if (t <= nowTs && nowTs - t <= INSIGHT_RECORD_HOURS * 3600000) {
      if (!best || t > best._t) best = Object.assign({ _t: t }, p);
    }
  });
  return best;
}
// ══════════════════════════════════════════════════════════════════════
// DETECTOR DE ESTANCAMIENTO (v433) — ver docs/plan-estancamiento-descarga.md
// ──────────────────────────────────────────────────────────────────────
// El detector viejo miraba SOLO `p.maxKg`, con una ventana de 4 PUNTOS y `recent <= prior`.
// Consecuencias medidas sobre los datos reales (2026-08-04): marcaba 41 ejercicios en 6 personas
// y disparaba 4 semanas de descarga. **Castigaba terminar bien una progresión**: Andrea subió el
// hip thrust 90→100 kg y lo consolidó, su récord quedó DENTRO de la ventana `prior` y la app le
// dijo «se estancó»; Nayla subió de 40 a 57 repeticiones con 80 kg fijos y también.
// Lo nuevo, con los criterios de Andrés Hyp:
//   · índice de rendimiento = Epley con TOPE de 20 reps (las repeticiones cuentan)
//   · ventana ELÁSTICA: dura ≥5-6 semanas Y contiene ≥6 puntos, lo que resulte más largo
//   · la referencia es lo de ANTES de la ventana (un récord reciente ya no condena)
//   · compuertas: principiante <12 semanas entrenando JAMÁS; <8 semanas de datos no se evalúa
const PERF_CLAMP_REPS = 20;          // tope de reps del índice: 30 reps de calentamiento no son un récord
const STALL_WIN_WEEKS = 5;           // ventana mínima; el principiante lleva una más (abajo)
const STALL_WIN_WEEKS_BEGINNER = 6;
const STALL_MIN_POINTS = 6;          // sesiones del ejercicio DENTRO de la ventana (Andrés)
const STALL_MIN_BEFORE = 1;          // puntos ANTES de la ventana que hacen de referencia
const STALL_MIN_DATA_WEEKS = 8;      // semanas de historial en AVI para siquiera evaluar
const STALL_BEGINNER_MIN_WEEKS = 12; // principiante con menos que esto: nunca estancado
const STALL_DELOAD_REGRESSION = 0.05; // caída del índice que cuenta como REGRESIÓN (no meseta)

// perfIndex: índice de rendimiento de una serie. Epley (`kg·(1+reps/30)`) con las reps topadas.
// ⚠️ NO se reusa `estimate1RM`: devuelve null con reps>15, justo el caso de quien progresa
// subiendo repeticiones — que es como progresa una principiante (aviso de Andrés).
function perfIndex(kg, reps) {
  kg = parseFloat(kg); reps = parseInt(reps);
  if (!(kg > 0) || !(reps >= 1)) return null;
  return kg * (1 + Math.min(reps, PERF_CLAMP_REPS) / 30);
}

// exercisePerfSeries: una serie de puntos {t, day, perf, kg} por ejercicio de CARGA (peso_reps).
// El punto de un día es el MEJOR índice de sus series hechas. Pura; recibe el historial tal como
// se guarda (nuevo→viejo) y devuelve cada serie ordenada viejo→nuevo.
//
// ⚠️ Agrupa por IDENTIDAD (`exerciseIdentity`), no por nombre — v585. Agrupar por `ex.name`
// partía un mismo ejercicio en dos series en cuanto alguien lo renombraba, y este detector pide
// 7 puntos-día (STALL_MIN_POINTS + STALL_MIN_BEFORE) para pronunciarse: partido, ninguna mitad
// llega al mínimo y el ejercicio se vuelve INVISIBLE justo cuando más historia tiene. Medido en
// producción el 7-sep: 3 de 201 ejercicios-persona estaban partidos («Pullover en Polea» y
// «Pull Over en Polea» de Karen son el mismo e24), y 2 de esos 3 quedaban fuera del detector solo
// por eso. Es la misma clase que ya se mató en `computeExerciseProgress` (v484) y en el filtro de
// dolor (v546): el nombre es una COPIA editable, el id es la identidad. `key` viaja en la serie
// para que quien la consuma pueda casar por identidad y no por rótulo.
function exercisePerfSeries(history) {
  const map = {};
  const ident = exerciseIdentity(history || []);
  const sessions = (history || []).slice().reverse();
  sessions.forEach(s => {
    const t = new Date(s && s.date).getTime();
    if (isNaN(t)) return;
    const day = new Date(t).setHours(0, 0, 0, 0);
    (s.exercises || []).forEach(ex => {
      if ((ex.track || 'peso_reps') !== 'peso_reps') return;
      let best = null, bestKg = 0;
      (ex.sets || []).forEach(st => {
        if (!st || !st.done) return;
        const v = perfIndex(st.kg, st.reps);
        if (v != null && (best == null || v > best)) best = v;
        const k = parseFloat(st.kg);
        if (k > bestKg) bestKg = k;
      });
      if (best == null) return;
      const k = ident.keyOf(ex);
      // El rótulo es el nombre MÁS RECIENTE del ejercicio (el que la persona reconoce hoy), el
      // mismo criterio que usa la gráfica de progreso: así los dos lados hablan del mismo nombre.
      const m = (map[k] = map[k] || { key: k, name: ident.nameOf(k) || ex.name, muscle: ex.muscle, icon: ex.icon || '💪', points: [] });
      const prev = m.points.find(p => p.day === day);
      if (prev) { prev.perf = Math.max(prev.perf, best); prev.kg = Math.max(prev.kg, bestKg); }
      else m.points.push({ t, day, perf: best, kg: bestKg });
    });
  });
  return Object.keys(map).map(k => map[k]);
}

// stallGateReason: por qué NO se puede evaluar a esta persona, o '' si sí se puede. Puro.
function stallGateReason(client, sessions, now) {
  // Sin perfil no se sabe el NIVEL, y sin nivel no se puede aplicar la compuerta que protege a la
  // principiante en adaptación. Callar es la única respuesta segura: decirle «te estancaste» a
  // quien lleva tres semanas entrenando es el daño que este detector existe para evitar.
  if (!client) return 'sin perfil';
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const ts = (sessions || []).map(s => new Date(s && s.date).getTime()).filter(t => !isNaN(t)).sort((a, b) => a - b);
  if (!ts.length) return 'sin sesiones';
  // Antigüedad: startDate si la hay, si no la primera sesión. `raw == null` ANTES de new Date()
  // (gotcha: new Date(null) es EPOCH, no Invalid Date).
  const raw = client.startDate;
  const sd = (raw == null || raw === '') ? NaN : new Date(raw).getTime();
  const desde = isNaN(sd) ? ts[0] : sd;
  const semEntrenando = (nowTs - desde) / (7 * 86400000);
  const esPrincipiante = !/avanz|interm/i.test(client.level || '');
  if (esPrincipiante && semEntrenando < STALL_BEGINNER_MIN_WEEKS) return 'principiante en adaptación';
  if ((nowTs - ts[0]) / (7 * 86400000) < STALL_MIN_DATA_WEEKS) return 'pocas semanas de datos';
  return '';
}

// stallReport(client, sessions, now) → PURA. El veredicto por ejercicio de carga:
//   { evaluable:bool, reason:'', items:[{name,muscle,icon,stalled,delta,before,after,sessions,weeks}] }
// `delta` = variación relativa del índice (negativa = regresión). `items` solo trae los ejercicios
// que SE PUDIERON evaluar; el orden es determinista (el poll de 15 s del coach no debe saltar).
function stallReport(client, sessions, now) {
  const reason = stallGateReason(client, sessions, now);
  if (reason) return { evaluable: false, reason, items: [] };
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const esPrincipiante = !/avanz|interm/i.test((client || {}).level || '');
  const winMs = (esPrincipiante ? STALL_WIN_WEEKS_BEGINNER : STALL_WIN_WEEKS) * 7 * 86400000;
  const items = [];
  exercisePerfSeries(sessions).forEach(e => {
    const pts = e.points.slice().sort((a, b) => a.t - b.t);
    if (pts.length < STALL_MIN_POINTS + STALL_MIN_BEFORE) return;
    // La ventana dura AL MENOS `winMs` y contiene AL MENOS STALL_MIN_POINTS puntos: se toma el
    // corte más ANTIGUO de los dos. Con ventana fija de 5 semanas, un ejercicio que solo sale
    // 1 vez por semana nunca junta 6 puntos y quedaría invisible para siempre (medido: 31 de 41
    // se salvaban por ahí, no por haber mejorado).
    const cut = Math.min(nowTs - winMs, pts[pts.length - STALL_MIN_POINTS].t);
    const dentro = pts.filter(p => p.t >= cut);
    const antes = pts.filter(p => p.t < cut);
    if (antes.length < STALL_MIN_BEFORE) return;
    const before = Math.max.apply(null, antes.map(p => p.perf));
    const after = Math.max.apply(null, dentro.map(p => p.perf));
    if (!(before > 0)) return;
    items.push({
      key: e.key, name: e.name, muscle: e.muscle || '', icon: e.icon,
      stalled: after <= before, delta: after / before - 1,
      before, after, sessions: dentro.length, weeks: (nowTs - cut) / (7 * 86400000),
    });
  });
  items.sort((a, b) => (a.delta - b.delta) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { evaluable: true, reason: '', items };
}

// stalledExercises(client, sessions, now) → solo los estancados, el más plantado primero. Puro.
function stalledExercises(client, sessions, now) {
  return stallReport(client, sessions, now).items.filter(x => x.stalled);
}
// _insStallOf: el ejercicio de carga MÁS plantado, o null. Predicado compartido por el pulso del
// coach y el plan de choque (la asesorada ya no recibe este aviso — decisión del PO 2026-08-04).
function _insStallOf(sessions, client, now) {
  return stalledExercises(client, sessions, now)[0] || null;
}
// _flatPointsOf: nº de sesiones desde el ÚLTIMO récord de kg de un ejercicio sin superarlo.
// Extraído de shockPlan para que shockTargets ordene por "el más plantado" sin duplicar el cálculo.
function _flatPointsOf(e) {
  if (!e || !e.points || !e.points.length) return 0;
  const bestKg = Math.max.apply(null, e.points.map(p => p.maxKg));
  let lastBestIdx = 0;
  e.points.forEach((p, i) => { if (p.maxKg === bestKg) lastBestIdx = i; });
  return e.points.length - 1 - lastBestIdx;
}

function coachInsight(client, sessions, prs, now, opts) {
  client = client || {};
  sessions = sessions || [];
  prs = prs || {};
  opts = opts || {};
  const muted = opts.muted || {};
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const isFree = !!opts.isFree;
  const isMuted = type => muted[type] != null && nowTs < muted[type];

  // Candidatos en ORDEN de prioridad (v353; el «estancado» salió en v433):
  //   inactivo > deload > récord > racha > adaptación > peso > agua.
  // Se construyen todos y luego se devuelve el primero NO silenciado (así, si el de mayor
  // prioridad está en "Entendido", aparece el siguiente).
  const candidates = [];

  // 1) Inactividad — la señal más accionable (churn real). Infinity = nunca entrenó (no aplica aquí).
  const dsls = daysSinceLastSession(sessions, nowTs);
  if (dsls !== Infinity && dsls >= INSIGHT_INACTIVE_DAYS) {
    candidates.push({
      type: 'inactivo', icon: 'moon',
      title: 'Te extrañamos por aquí',
      msg: 'Hace ' + dsls + ' días que no entrenas. ¿Todo bien? Sin presión — tu plan te espera para cuando quieras retomar.',
    });
  }

  // 2) Descarga (deload) — SOLO premium. Muchas semanas seguidas a tope → recuperar para crecer.
  // v433: pasa por los MISMOS pisos que la descarga del coach. Si no, la app le decía a alguien con
  // dos meses entrenando «pídele una semana suave a tu coach» mientras la herramienta del coach se
  // negaba a proponérsela — las dos descargas tienen que hablar el mismo idioma.
  const ws = weekStreak(sessions, planDays(client), nowTs);
  if (!isFree && ws.weeks >= INSIGHT_DELOAD_WEEKS && !deloadFloorReason(client, sessions, nowTs)) {
    candidates.push({
      type: 'deload', icon: 'wind',
      title: 'Vas duro hace semanas',
      msg: 'Llevas ' + ws.weeks + ' semanas a tope. Una semana más suave ayuda a crecer — coméntalo con tu coach.',
      cta: { label: 'Hablar con mi coach', action: 'msgs' },
    });
  }

  // 3) Récord reciente (últimas 48 h) — toma el PR más nuevo dentro de la ventana.
  const bestPr = _insRecordOf(prs, nowTs);
  if (bestPr) {
    // val ?? kg: los PR legacy guardaban solo `kg` (paridad con isBetterPR) — evita "undefined kg".
    const v = bestPr.val != null ? bestPr.val : bestPr.kg;
    candidates.push({
      type: 'record', icon: 'trend',
      title: '¡Récord en ' + (bestPr.name || 'tu ejercicio') + '!',
      msg: v + ' ' + (bestPr.unit || 'kg') + ' — tu mejor marca hasta hoy. Vas volando 🏆',
    });
  }

  // 4) Racha de semanas cumpliendo el plan (reusa ws — weekStreak es consciente de la semana en curso).
  if (ws.weeks >= INSIGHT_STREAK_WEEKS) {
    candidates.push({
      type: 'racha', icon: 'flame',
      title: '¡' + ws.weeks + ' semanas cumpliendo tu plan!',
      msg: 'Constancia pura. Esto es lo que te transforma 💪',
    });
  }

  // 5) ⛔ EL ESTANCAMIENTO YA NO SE LE MUESTRA A LA ASESORADA (v433, decisión del PO 2026-08-04).
  //    Era la tarjeta «X se estancó un poquito» + «Hablar con mi coach». Valery pidió las dos cosas:
  //    a ella NUNCA la palabra «estancada», y fuera ese CTA — le anuncia un problema que no puede
  //    resolver sola y la manda a pedirle explicaciones a su coach. El detector NO se borra: el
  //    aviso es ahora SOLO del coach (`coachPulse` + la tarjeta de choque de la ficha), y siempre
  //    con la acción concreta. Ella se entera cuando él le escribe o le cambia la rutina.

  // 6) Fase de adaptación — con ≥1 sesión (sin sesiones el onboarding ya habla).
  if (sessions.length >= 1 && isInAdaptation(client, sessions, nowTs)) {
    candidates.push({
      type: 'adaptacion', icon: 'leaf',
      title: 'Vas empezando, y vas bien',
      msg: 'En estas primeras semanas la constancia importa más que el peso. Tu cuerpo se está adaptando.',
    });
  }

  // 7) Peso hacia el objetivo — SOLO premium, SOLO en positivo. CANDADO DE PRODUCTO: si el peso
  //    va en dirección CONTRARIA al objetivo, SILENCIO TOTAL — esa conversación es del coach
  //    humano, no de una tarjeta automática (nunca regañamos por la báscula).
  //    🔒 v730 · y con embarazo, postparto, pérdida o fin del embarazo, SILENCIO en las dos direcciones (Andrés N4):
  //    con «Ganar músculo» aplaudía como músculo el peso del embarazo, y con «Perder grasa» el que baja por náuseas.
  const _limCuerpo = parseLimitations((client && client.notes) || '');
  const _cuerpoCallado = _limCuerpo.embarazo || _limCuerpo.postparto || _limCuerpo.perdida || _limCuerpo.fin;
  if (!isFree && Array.isArray(opts.bw) && !_cuerpoCallado) {
    const cutoff = nowTs - INSIGHT_BW_WINDOW_DAYS * 86400000;
    const bwPts = opts.bw
      .map(e => ({ t: new Date(e && e.date).getTime(), kg: parseFloat(e && e.kg) }))
      .filter(e => !isNaN(e.t) && Number.isFinite(e.kg) && e.t >= cutoff && e.t <= nowTs)
      .sort((a, b) => a.t - b.t);
    if (bwPts.length >= INSIGHT_BW_MIN_ENTRIES) {
      const delta = bwPts[bwPts.length - 1].kg - bwPts[0].kg;
      const g = (client.goal || '').toLowerCase();
      const wantsDown = /grasa|perder|baj|adelgaz/.test(g);
      const wantsUp = /m[uú]sculo|muscul|ganar|hipertrof/.test(g);
      const good = (wantsDown && delta <= -INSIGHT_BW_MIN_DELTA) || (wantsUp && delta >= INSIGHT_BW_MIN_DELTA);
      if (good) {
        candidates.push({
          type: 'peso', icon: 'scale',
          title: 'Vas en la dirección de tu objetivo',
          msg: Math.abs(delta).toFixed(1) + ' kg en las últimas semanas, paso a paso y sin afán. Así se hace.',
        });
      }
    }
  }

  // 8) Agua — para TODOS (hábito/gancho). SOLO si USA la feature (≥3 días registrados) y casi
  //    nunca llegó a la meta. HOY se excluye (a media mañana nadie ha cumplido). Candado
  //    anti-regaño: quien no registra agua (0-2 días) NUNCA recibe este mensaje.
  const goal = opts.waterGoal || waterGoalGlasses(client.weight);
  const week = waterWeek((client && client.habits) || {}, new Date(nowTs)).slice(0, 6); // sin HOY (último)
  const logged = week.filter(d => d.n > 0).length;
  const met = week.filter(d => d.n >= goal).length;
  if (logged >= INSIGHT_WATER_MIN_LOGGED && met <= INSIGHT_WATER_MET_MAX) {
    candidates.push({
      type: 'agua', icon: 'droplet',
      title: 'Esta semana anduvimos bajos de agua',
      msg: 'Tu cuerpo rinde mejor hidratado. Mañana súbele un vasito a la vez 💧',
    });
  }

  for (let i = 0; i < candidates.length; i++) {
    if (!isMuted(candidates[i].type)) return candidates[i];
  }
  return null;
}

// ══════════════════════════════════════════════════════════════════════
// EL PULSO DEL COACH — coach-para-el-coach (v353)
// ──────────────────────────────────────────────────────────────────────
// Motivos POSITIVOS/técnicos para escribirle a cada asesorado (récord/estancamiento/deload/
// racha). NO incluye inactividad: el home del coach ya la grita con el banner de adherencia 💤
// (no duplicar). Pura y DETERMINISTA (el poll de 15s del coach re-renderiza → orden estable o
// "salta"). SIN gating free/premium: el coach ve TODO lo suyo. Reusa los detectores compartidos.
// clients = DB.clients · history = DB.history · prs = DB.prs · opts.muted = {'<cid>_<type>': ts}
const PULSE_STREAK_WEEKS = 3;   // al coach solo lo NOTABLE (más exigente que el lado del asesorado)
const PULSE_TYPE_RANK = { record: 0, estancado: 1, deload: 2, racha: 3 };
function coachPulse(clients, history, prs, now, opts) {
  clients = clients || [];
  history = history || {};
  prs = prs || {};
  opts = opts || {};
  const muted = opts.muted || {};
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const rows = [];
  clients.forEach(c => {
    if (!c || c.suspended) return;
    const sessions = history[c.id] || [];
    // Un solo item por asesorado, prioridad: record > estancado > deload > racha.
    let item = null;
    const rec = _insRecordOf(prs[c.id] || {}, nowTs);
    if (rec) {
      item = { type: 'record', label: '🏆 Rompió récord en ' + (rec.name || 'un ejercicio') };
    } else {
      const stall = _insStallOf(sessions, c, nowTs);
      if (stall) {
        item = { type: 'estancado', label: 'Se estancó en ' + stall.name };
      } else {
        const weeks = weekStreak(sessions, planDays(c), nowTs).weeks;
        if (weeks >= INSIGHT_DELOAD_WEEKS) item = { type: 'deload', label: 'Lleva ' + weeks + ' semanas a tope — ¿descarga?' };
        else if (weeks >= PULSE_STREAK_WEEKS) item = { type: 'racha', label: weeks + ' semanas cumpliendo su plan' };
      }
    }
    if (!item) return;
    const mk = c.id + '_' + item.type;
    if (muted[mk] != null && nowTs < muted[mk]) return; // silenciado por el coach (✕)
    rows.push({ id: c.id, name: c.name || '', type: item.type, label: item.label });
  });
  // Orden DETERMINISTA: prioridad de tipo, luego nombre asc (candado contra el poll de 15s).
  rows.sort((a, b) => (PULSE_TYPE_RANK[a.type] - PULSE_TYPE_RANK[b.type]) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return rows.slice(0, 5);
}

// ══════════════════════════════════════════════════════════════════════
// PLAN DE CHOQUE contra estancamientos — coach propone, coach aprueba (v354, Fase 4)
// ──────────────────────────────────────────────────────────────────────
// Cuando un asesorado se planta en un ejercicio, el coach ve una PROPUESTA concreta (2-3 opciones
// de periodización) y la aplica en un toque. AVI PROPONE, el coach SIEMPRE aprueba — igual que el
// generador (nada toca la rutina del asesorado ni le llega mensaje sin acción del coach). Puras/
// testeables. Ver docs/plan-coach-inteligente §17. Los mensajes prellenados van en VOZ DEL COACH.
const SHOCK_REMONTA_REPS = 12;      // descarga: 2 semanas a reps altas con menos peso
const SHOCK_PESADO_SETS = 5;        // bloque de fuerza 5×5
const SHOCK_PESADO_REPS = 5;
const SHOCK_PESADO_REST_PLUS = 30;  // + descanso para el trabajo pesado
const SHOCK_MUTE_DAYS = 21;         // tras aplicar/descartar, no re-proponer por ~un mesociclo
const SHOCK_GLOBAL_MIN = 3;         // ≥3 ejercicios EN REGRESIÓN a la vez = fatiga sistémica → descarga global
const SHOCK_MULTI_MAX = 2;          // secciones por-ejercicio que muestra la tarjeta (el resto vuelve luego)
const SHOCK_GLOBAL_MUTE_DAYS = 7;   // re-chequear antes que los 21d: si está fundido, una semana después hay que volver a mirar
// «3+ estancados = descarga» SOLO vale si viene entrenando parejo (fatiga de tanto exigir). Si se
// estancó por FALTAS (poca frecuencia / huecos por trabajo), una descarga es el consejo equivocado
// —ya entrena poco— y toca RECUPERAR EL RITMO. Los separa la constancia reciente (decisión de
// Camilo con el caso real de Andrea, 2026-07-16). Ver [[avi-coach-inteligente-plan]].
const SHOCK_CONSISTENCY_DAYS = 28;       // ventana para medir la constancia reciente
const SHOCK_CONSISTENCY_MIN_RATIO = 0.8; // fracción del plan (días/sem) para llamarla "constante"
// (v433: sube de 0,7 a 0,8 — criterio de Andrés Hyp para la descarga)
// Pisos de ANTIGÜEDAD de la descarga (Andrés). Una semana de descarga es una herramienta de
// periodización para quien lleva meses acumulando fatiga; a quien lleva 8 semanas entrenando no le
// sobra volumen, le falta. DECISIÓN DEL PO (2026-08-04): van tal cual, con su consecuencia medida
// —hoy NADIE del gimnasio califica— porque el coach puede generar una descarga a mano cuando quiera.
const DELOAD_MIN_TRAINING_DAYS = 180;
const DELOAD_MIN_DATA_WEEKS = 10;
const SHOCK_RETURN_WEEK_DAYS = 7;        // la "primera semana de vuelta" NO cuenta: un retornante que
// entrena denso su 1ª semana tras faltar NO es constancia establecida (decisión de Camilo, radar de
// Fable §24). La constancia se juzga por lo SOSTENIDO (semanas anteriores a esta), no por el arranque.

// _recentCadence: días entrenados por semana en la ventana `[now-windowDays, now-skipRecentDays]`
// —ignora los últimos `skipRecentDays` (la semana en curso / de vuelta)— medidos hasta el FIN de esa
// ventana. Un parón reciente baja la cadencia aunque antes entrenara seguido → capta «huecos», «baja
// frecuencia» Y «acaba de volver» en una cifra. Puro. Varias sesiones el mismo día cuentan 1.
function _recentCadence(sessions, now, windowDays, skipRecentDays) {
  const ref = (now != null ? new Date(now) : new Date()).getTime();
  const end = ref - (skipRecentDays || 0) * 86400000;
  const cutoff = ref - windowDays * 86400000;
  const days = [...new Set((sessions || [])
    .map(s => { const t = new Date(s && s.date).getTime(); return isNaN(t) ? null : new Date(t).setHours(0, 0, 0, 0); })
    .filter(t => t != null && t <= end && t >= cutoff))].sort((a, b) => a - b);
  if (!days.length) return 0;
  const spanWeeks = Math.max(1, (end - days[0]) / (7 * 86400000));
  return days.length / spanWeeks;
}
// Área de dolor (PAIN_AREAS) → zona con reglas de exclusión (GEN_ZONE_EXCL). Solo estas 3 tienen
// exclusiones; un dolor de codo/muñeca no filtra variantes (no hay regla), pero SÍ genera warning.
// Mapa dictado por Laura (adenda 2026-08-08 §2). Una zona puede apuntar a DOS reglas.
// 🔒 `pecho`, `codo`, `muñeca o mano` y `otra zona` NO tienen regla, y NO se les inventa una:
//  · pecho — excluirlo borraría todo el patrón de empuje, y el dolor torácico que de verdad
//    importa lo cubre la bandera roja de urgencias, no un filtro de ejercicios. Un filtro aquí
//    daría falsa seguridad sobre lo único que no la admite.
//  · codo y muñeca — son de CARGA y AGARRE, no de patrón: la misma dominada duele o no según el
//    agarre, y el agarre no está en el nombre. Un regex acertaría por azar.
//  · otra zona — por definición no sabemos qué es, y filtrar sobre lo desconocido es inventar.
// En esos casos la app hace todo lo demás (aviso al coach, consejo, bloqueo del ejercicio
// reportado) pero NO excluye por zona **y no dice que lo hizo** — mismo criterio y mismas palabras
// que `parseLimitations` con una limitación sin zona.
const _PAIN_ZONE_TO_EXCL = {
  'cuello': 'cuello',
  'hombro': 'hombro',
  'espalda alta': 'cuello',            // comparten trapecio, escápula y lo que va sobre la cabeza
  'zona lumbar': 'lumbar',
  'cadera o ingle': ['aductor', 'abductor'],  // 🔒 las DOS: sin exploración no se separa una ingle de un trocánter
  'muslo por delante': 'rodilla',      // cuádriceps y rodilla comparten el aparato extensor
  // 🔴 LAS DOS (Laura, 11-sep-2026). `lumbar` sola atrapaba los patrones de BISAGRA DE CADERA
  //    (peso muerto rumano, sentadilla) y **ningún trabajo de FLEXIÓN DE RODILLA**: con isquios
  //    lesionados la app dejaba puesto el curl femoral, que es contracción resistida DIRECTA del
  //    músculo que duele. Medido contra el plan real del PO el día después de lesionarse.
  //    `lumbar` se conserva porque «detrás del muslo» es lo más parecido a una ciática que escribe
  //    alguien sin formación; `isquios` es lo que faltaba.
  'muslo por detrás': ['lumbar', 'isquios'],
  'muslo por dentro (aductores)': 'aductor',
  'cara externa del muslo o glúteo (abductores)': 'abductor',
  'rodilla': 'rodilla',
  'pantorrilla': 'tobillo',            // tríceps sural y Aquiles son la misma unidad
  'tobillo o pie': 'tobillo',
  // Las tres que Laura habilitó el 27-ago. 🔒 `otra zona` SIGUE sin lista y no se le inventa
  // una: por definición no sabemos qué es, y filtrar sobre lo desconocido es inventar. Esa
  // parte de su excepción original la sostiene entera.
  'codo': 'codo',
  'muñeca o mano': 'muneca',
  'pecho': 'pecho',
};

// Las reglas de exclusión de un área, SIEMPRE como lista. Una zona puede apuntar a DOS
// («cadera o ingle» → aductor+abductor desde v546; «muslo por detrás» → lumbar+isquios desde
// v607), y ese `Array.isArray(z) ? z : [z]` estaba copiado en TRES sitios y FALTABA en el cuarto:
// 🔴 `shockPlan` hacía `excludeZones.add(z)` con el array entero, así que `GEN_ZONE_EXCL[array]`
//    daba `undefined` y **el cambio de variante no excluía NADA** para esa zona. Defecto
//    PREEXISTENTE: vivía desde v546 para quien reportara dolor de cadera o ingle, y mi cambio de
//    hoy lo habría extendido a los isquios. Cuatro copias de un criterio son cuatro sitios donde
//    puede faltar una: ahora es UNA.
function painExclZones(area) {
  const z = _PAIN_ZONE_TO_EXCL[area];
  if (!z) return [];
  return Array.isArray(z) ? z.slice() : [z];
}

// shockTargets(sessions, client, now) → PURA. Decide CÓMO atacar cuando hay varios ejercicios
// plantados a la vez (v355 Fase 4.1; gate de constancia v356). Criterio del coach profesional
// (decisión de Camilo): mismo músculo = un problema con dos síntomas → se ataca UNO primero;
// músculos distintos = recuperación independiente → en paralelo; 3+ = fatiga sistémica → descarga
// global… PERO solo si viene entrenando parejo — si se estancó por FALTAS, toca recuperar el ritmo,
// no bajar aún más el volumen. Devuelve:
//   null                                              → 0 estancados
//   { mode:'global', count, names }                   → ≥SHOCK_GLOBAL_MIN en REGRESIÓN y constante → descarga
//   { mode:'rebuild', count, names, cadence }         → ≥SHOCK_GLOBAL_MIN en regresión pero entrenó a saltos
//   { mode:'multi', targets:[{name,muscle,also}] }    → el resto (uno por músculo)
// `client`/`now` hacen falta para las compuertas del detector; sin ellos no hay veredicto.
// v433 — el disparo de DESCARGA cambió: antes bastaban 3 ejercicios PLANTADOS y eso es un conteo
// absoluto que ignora cuántos van subiendo (medido: Andrea tenía 3 planos y 7 mejorando, y la app
// le mandaba una descarga). Ahora pide 3 en REGRESIÓN real (índice cayendo ≥5%), que es lo que
// significa fatiga sistémica — una meseta no lo es (criterio de Andrés Hyp).
// deloadFloorReason: por qué esta persona NO puede recibir una semana de descarga, o '' si puede.
// Pura. Los pisos son de Andrés (antigüedad e historial) y la PARADA por dolor es de Laura, cuyo
// veredicto es vinculante: `shockTargets` era CIEGA AL DOLOR mientras `shockPlan` sí lo miraba —
// justo al revés de como debía ser, porque esta es la que reescribe la rutina.
function deloadFloorReason(client, sessions, now) {
  client = client || {};
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  if (painCareActive(client.painCare, nowTs).length > 0) return 'dolor reciente';
  const ts = (sessions || []).map(s => new Date(s && s.date).getTime()).filter(t => !isNaN(t)).sort((a, b) => a - b);
  if (!ts.length) return 'sin sesiones';
  const raw = client.startDate;
  const sd = (raw == null || raw === '') ? NaN : new Date(raw).getTime();
  const desde = isNaN(sd) ? ts[0] : sd;
  if ((nowTs - desde) / 86400000 < DELOAD_MIN_TRAINING_DAYS) return 'lleva poco entrenando';
  if ((nowTs - ts[0]) / (7 * 86400000) < DELOAD_MIN_DATA_WEEKS) return 'poco historial en AVI';
  return '';
}

// ══════════════════════════════════════════════════════════════════════
// LA SEMANA DE DESCARGA (v434) — ver docs/plan-estancamiento-descarga.md §3
// ──────────────────────────────────────────────────────────────────────
// El PO reportó que la descarga «le manda una rutina totalmente distinta»: era cierto — el botón
// vivía DENTRO del generador y marcarlo llamaba a `generarRutinas`, que vuelve a ELEGIR ejercicios.
// Y no se guardaba el plan anterior, así que volver era imposible.
// La descarga deja de ser una rutina nueva y pasa a ser un MODO TEMPORAL de 7 días sobre el plan
// que la persona YA tiene. Lo único que cambia son las SERIES y la carga sugerida:
//   · ejercicios, días y REPETICIONES: intactos  (Laura, vinculante — Andrés lo reconfirmó 14-ago)
//   · series × 0,6 con piso de 2                 (Andrés)
//   · carga × 0,85 SOBRE EL RÉCORD               (Andrés, dictamen 2026-08-14)
//   · 7 días                                     (Andrés · decisión del PO 2026-08-04)
// Medido sobre planes reales: Karen 91 → 54 series (−41%), Andrea 113 → 64 (−43%).
//
// ── v482: LA DESCARGA NO DESCARGABA LA CARGA (reclamo del PO 13-ago, medido el 14-ago) ──
// Él dijo: «solo le bajas el 10% del peso y eso es prácticamente nada». Tenía razón en el dato y
// midiendo salió peor: el 10% casi nunca llegaba. Dos causas, las dos cerradas aquí:
//   1. El factor multiplica el PESO SUGERIDO, que solo existe donde hay récord guardado y fuera
//      de la fase de adaptación → llegaba a 186 de 544 ejercicios (34%), y a 9 de 21 personas no
//      les tocaba NI UNO. Para esas se dice EN PALABRAS (`deloadLoadHint`).
//   2. El factor caía ENCIMA del escalón de progresión de `suggestFromPR` → la sugerencia «de
//      descarga» quedaba por encima del propio récord en 130 de 148 casos (mediana +6,7%).
//      Ahora la base es el récord SIN escalón (`noProgress`), y el factor se aplica sobre eso.
// 📊 MEDIDO 2026-08-14, ruta `scripts/deload-carga.mjs` sobre 21 asesorados con rutina, 186 casos:
//    con 0,85 la sugerencia queda en mediana −15,0% respecto al récord (peor −25%, más suave −10%),
//    y 0 de 186 se quedan sin bajar. Antes: +6,7% de mediana.
// 🔴 POR QUÉ 0,85 Y NO EL 0,50 QUE PIDIÓ EL PO — dictamen de Andrés Hyp del 14-ago, que él NO
// firma: «bajar al 50%» viene del powerlifting, donde se trabaja al 85-90% del máximo. Medido, la
// mediana de repeticiones de estos planes es 12, o sea ~71% del máximo; ×0,50 deja a la persona en
// 36% pidiéndole 12 repeticiones cuando podría hacer ~54. El taper recorta VOLUMEN 40-60% y
// MANTIENE la intensidad (Bosquet et al., MSSE 2007;39(8):1358-65; Pritchard et al., Strength Cond
// J 2015;37(2):72-83), y lo que retiene la adaptación es la carga, no las series (Bickel et al.,
// MSSE 2011;43(7):1177-87). Recortar las dos a la vez (0,6 × 0,5 = 29% del tonelaje) no está en
// ninguna literatura. ⚠️ Y no hay ECA de semana de descarga en hipertrofia: esto es criterio
// apoyado, no dato. Además NINGUNA descarga ha corrido completa todavía (0 filas, medido 14-ago),
// así que no hay ni un resultado propio con qué calibrar.
// 🔒 El recorte de SERIES se queda como está porque está MEDIDO que no hace daño: de 158 pares
// persona-músculo, 0 caen bajo un tercio de su volumen y solo 4 cruzan hacia abajo las 4 series
// semanales (tríceps y cardio) — `scripts/deload-dosis.mjs`.
const DELOAD_DAYS = 7;
// Rango permitido cuando el coach elige la duración (v532). No es una opinión sobre entrenamiento
// —él decide—: es el candado contra el cero de más, la misma clase que el tope de kg de v417.
const DELOAD_MIN_DAYS = 3, DELOAD_MAX_DAYS = 21;
const DELOAD_SETS_FACTOR = 0.6;
const DELOAD_SETS_MIN = 2;
const DELOAD_LOAD_FACTOR = 0.85;
// Piso de Laura para AVISAR al coach cuando la activa a mano (no bloquea: él manda).
const DELOAD_WARN_DAYS = 56;
const DELOAD_WARN_SESSIONS = 12;

// deloadSets: las series de un ejercicio durante la descarga. Puro. Lo que no es un número de
// series se devuelve tal cual (cardio/HIIT traen su propia configuración).
function deloadSets(sets) {
  const n = parseInt(sets);
  if (!(n > 0)) return sets;
  return Math.max(DELOAD_SETS_MIN, Math.round(n * DELOAD_SETS_FACTOR));
}

// startDeload(client, now) → { routines, deload } NUEVOS. PURA: no muta al cliente.
// El snapshot guarda las series originales POR POSICIÓN, con el id y el nombre como testigo: si el
// coach cambia un ejercicio durante la semana, al volver se respeta SU cambio en vez de pisarlo.
// `days` (v532) es opcional y por defecto `DELOAD_DAYS`: el PO pidió poder acortarla o alargarla
// según el caso. Se acota a un rango con sentido para que un dedo gordo no deje a alguien medio año
// en descarga — el tope NO es una opinión sobre entrenamiento, es un candado contra el cero de más.
function startDeload(client, now, days) {
  client = client || {};
  const dias = Math.max(DELOAD_MIN_DAYS, Math.min(DELOAD_MAX_DAYS, parseInt(days) || DELOAD_DAYS));
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const snapshot = {};
  const routines = (client.routines || []).map(r => {
    const entries = [];
    const exercises = (r.exercises || []).map((e, i) => {
      const n = parseInt(e && e.sets);
      if (!(n > 0)) return e;
      entries.push({ i, id: (e.id || ''), name: (e.name || ''), sets: n });
      return Object.assign({}, e, { sets: deloadSets(n) });
    });
    if (entries.length) snapshot[r.id] = entries;
    return Object.assign({}, r, { exercises });
  });
  return {
    routines,
    deload: {
      from: new Date(nowTs).toISOString(),
      until: new Date(nowTs + dias * 86400000).toISOString(),
      days: dias,
      sets: snapshot,
    },
  };
}

// ── DESCARGA PROGRAMADA (v532) ───────────────────────────────────────────────────────────────
// Pedido del PO (24-ago): *«necesito poder programar las semanas de descarga a asesorados que
// según mi criterio la necesiten — por ejemplo Carla y Luisa, que se están recuperando de una
// gripa y ya casi cumplen las 8 semanas»*. El botón de v434 ya existía, pero arranca HOY y dura
// 7 días fijos; lo que faltaba era elegir CUÁNDO empieza, CUÁNTO dura y hacerlo a varios de una.
//
// 🔴 EL PROBLEMA DE FONDO NO ES LA UI, ES QUIÉN LA ACTIVA. AVI es offline-first y no hay cron: una
// descarga que empieza el lunes tiene que aplicarse sola en algún dispositivo. Por eso el plan
// pendiente vive aparte (`deloadPlan`) y NO toca las rutinas hasta que llega el día; cuando llega,
// `applyDueDeload` hace exactamente lo que habría hecho el botón. Se llama desde el arranque del
// coach Y desde el del asesorado, así que la primera de las dos apps que se abra la aplica.
// 🔒 Y por eso tiene que ser IDEMPOTENTE, que es lo único que hace segura esa doble vía:
//   · si ya hay una descarga activa (`client.deload`) NO hace nada — el que ya la aplicó, o el que
//     se sincronizó con las series bajadas, no la vuelve a bajar (sería una descarga sobre otra);
//   · el snapshot se toma en el momento de aplicar, sobre las rutinas de ESE momento, así que si
//     el coach editó el plan entre programarla y que arranque, se respeta lo último que él puso.
// Devuelve `null` cuando no hay nada que hacer: quien llama no escribe ni sincroniza.
function scheduleDeload(desde, days, now) {
  const dias = Math.max(DELOAD_MIN_DAYS, Math.min(DELOAD_MAX_DAYS, parseInt(days) || DELOAD_DAYS));
  const d = desde ? new Date(desde) : null;
  if (!d || isNaN(d)) return null;
  return { from: d.toISOString(), days: dias, at: (now != null ? new Date(now) : new Date()).toISOString() };
}
// ¿Está pendiente de arrancar? PURO. `enDias` es para que la ficha diga «empieza en 3 días».
function deloadPlanState(client, now) {
  const p = (client || {}).deloadPlan;
  if (!p || !p.from) return null;
  const from = new Date(p.from).getTime();
  if (isNaN(from)) return null;
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const ms = from - nowTs;
  return {
    from: p.from,
    days: parseInt(p.days) || DELOAD_DAYS,
    enDias: ms > 0 ? Math.ceil(ms / 86400000) : 0,
    vencida: ms <= 0,
  };
}
// Aplica la descarga programada si ya le tocaba. PURA e IDEMPOTENTE — ver el porqué arriba.
// → `null` si no hay nada que aplicar; `{routines, deload}` si sí (quien llama borra `deloadPlan`).
function applyDueDeload(client, now) {
  client = client || {};
  if (client.deload) return null;                 // ya hay una activa: jamás una descarga sobre otra
  const st = deloadPlanState(client, now);
  if (!st || !st.vencida) return null;            // todavía no le toca
  // Arranca contando desde la fecha PROGRAMADA, no desde hoy: si el coach la puso para el lunes y
  // nadie abrió la app hasta el miércoles, la descarga termina el día que él dijo, no dos después.
  return startDeload(client, st.from, st.days);
}

// endDeload(client) → { routines } con las series ORIGINALES devueltas. PURA.
function endDeload(client) {
  client = client || {};
  const snap = (client.deload || {}).sets || {};
  const routines = (client.routines || []).map(r => {
    const entries = snap[r.id];
    if (!Array.isArray(entries) || !entries.length) return r;
    const exercises = (r.exercises || []).slice();
    entries.forEach(en => {
      const e = exercises[en.i];
      if (!e) return;
      // Testigo: si en esa posición ya no está el mismo ejercicio, el coach lo cambió → no se toca.
      if ((e.id || '') !== (en.id || '') || (e.name || '') !== (en.name || '')) return;
      exercises[en.i] = Object.assign({}, e, { sets: en.sets });
    });
    return Object.assign({}, r, { exercises });
  });
  return { routines };
}

// deloadState(client, now) → null si no está en descarga, o el estado. Puro.
// `over` = ya pasaron los 7 días y el coach todavía no la ha cerrado. NO se cierra sola: fue
// decisión del PO (el coach reactiva con un toque). El aviso de `over` existe para que no se olvide.
function deloadState(client, now) {
  const d = (client || {}).deload;
  if (!d || !d.until) return null;
  const until = new Date(d.until).getTime();
  if (isNaN(until)) return null;
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const ms = until - nowTs;
  return {
    from: d.from || '',
    until: d.until,
    daysLeft: ms > 0 ? Math.ceil(ms / 86400000) : 0,
    daysOver: ms < 0 ? Math.floor(-ms / 86400000) : 0,
    over: ms <= 0,
  };
}
// deloadSuggestKg(pr, targetReps) → el peso sugerido DURANTE la semana de descarga, o null. Pura.
// Reemplaza a `deloadLoadFactor` (v434-v481), que era un multiplicador aplicado al final por la
// pantalla: eso dejaba la decisión fuera del motor y en cadena con la progresión. Aquí la decisión
// es UNA: en descarga no se progresa, y la referencia es el peso que la persona YA levanta.
function deloadSuggestKg(pr, targetReps) {
  const base = suggestFromPR(pr, targetReps);
  if (!base) return null;
  const rec = parseFloat(pr.val != null ? pr.val : pr.kg);
  // 🔒 TOPE — la descarga jamás parte de un peso por encima del que la persona YA levantó. Cubre
  // los dos caminos por los que la sugerencia se iba para arriba: la doble progresión (récord +
  // escalón, el defecto que reportó el PO) y el redondeo de `suggestLoad` a su rejilla de 2,5 kg
  // en récords muy livianos (récord 2 kg ×1 con un plan de 8 reps → sugería 2,5).
  // 🎓 Aquí hubo TERCER mecanismo —suprimir el escalón con una opción en `suggestFromPR`— y la
  // matriz de sabotaje demostró que era REDUNDANTE: borrarlo dejaba la suite verde porque este
  // tope da el mismo número. Se quitó. Dos arreglos para el mismo efecto son uno que nadie
  // mantiene y un candado que no muerde (precedente: el `maxG` redundante de v471).
  const partida = (rec > 0) ? Math.min(base, rec) : base;
  const kg = Math.round(partida * DELOAD_LOAD_FACTOR * 2) / 2;
  // 🔒 Y el redondeo a medio kilo tampoco puede EMPATAR el récord: con un récord de 1 kg,
  // 1 × 0,85 = 0,85 redondea a 1 y la «descarga» vuelve a no descargar. Este caso el tope de
  // arriba NO lo cubre — por eso son dos y no uno.
  if (rec > 0 && kg >= rec) return Math.max(0.5, Math.round((rec - 0.5) * 2) / 2);
  return kg;
}

// deloadLoadHint(client, history, ex, now) → la frase de carga para un ejercicio de peso al que la
// app NO le puede sugerir un número (sin récord), o null. Pura.
// 🔴 Existe porque el factor solo alcanzaba al 34% de los ejercicios: sin esto, la mitad de la
// descarga es invisible para 9 de 21 personas por más que se baje el número.
// La instrucción va anclada a un OBJETO (la mancuerna de al lado), no a una fracción suelta: quien
// no tiene un número de referencia no puede operar un porcentaje. La comprobación por sensación va
// en cristiano —«que te sobraran unas cinco repeticiones»—, nunca RIR ni RPE (texto de Andrés).
const DELOAD_NO_PR_HINT = 'Esta semana agarra la mancuerna que sigue por debajo de la de siempre. '
  + 'Le acertaste si al terminar la serie sientes que te sobraban unas cinco repeticiones.';
function deloadLoadHint(client, history, ex, now) {
  if (!deloadState(client, now)) return null;
  if (exTrack(ex) !== 'peso_reps') return null;
  // Andrés (14-ago): a quien lleva pocas semanas NO se le habla de bajar carga. Ahí el peso ES la
  // referencia técnica y todavía está armando el patrón del movimiento; «usa menos» es la peor
  // instrucción posible. `_suggestKg` ya se calla con ella — la frase tenía que callarse igual.
  if (isInAdaptation(client, history, now)) return null;
  return DELOAD_NO_PR_HINT;
}

// deloadCardText(client, now) → el texto que ve la ASESORADA, o null. Voz AVI: la descarga es una
// decisión de entrenamiento, no un castigo ni un error de la app — si no se explica, se lee como
// que alguien se equivocó o la están descuidando.
function deloadCardText(client, now) {
  const st = deloadState(client, now);
  if (!st) return null;
  if (st.over) return {
    title: 'Tu semana suave ya terminó',
    msg: 'Descansaste lo que había que descansar. Tu coach te devuelve el plan completo en cuanto lo revise.',
  };
  const d = st.daysLeft;
  // Texto de Andrés (14-ago). «Un poquito menos peso» se cayó con el número: era la descripción de
  // un −10% que además no llegaba. La instrucción va anclada a un objeto y con su comprobación por
  // sensación, para que sirva TAMBIÉN a quien no tiene un peso sugerido en pantalla.
  return {
    title: 'Esta semana bajamos revoluciones',
    msg: 'Baja un poco el peso y quédate ahí: agarra la mancuerna que sigue por debajo de la que usas '
      + 'siempre. Le acertaste si al terminar la serie sientes que te sobraban unas cinco repeticiones. '
      + 'Haces las mismas repeticiones de siempre, solo que sin llegar al límite: es la semana en que el '
      + 'cuerpo termina de armar lo que ya entrenaste. '
      + (d === 1 ? 'Queda un día.' : 'Quedan ' + d + ' días.'),
  };
}

// deloadWarnings(client, sessions, now) → avisos para el COACH al activarla a mano. NO bloquean:
// la decisión es suya. Pero AVI no se calla cuando la descarga no le cuadra a esa persona.
function deloadWarnings(client, sessions, now) {
  client = client || {};
  sessions = sessions || [];
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  const out = [];
  if (painCareActive(client.painCare, nowTs).length > 0) {
    out.push('🤕 Reportó dolor hace poco. Bajarle el volumen no atiende un dolor — revisa su estado primero.');
  }
  const ts = sessions.map(s => new Date(s && s.date).getTime()).filter(t => !isNaN(t)).sort((a, b) => a - b);
  const raw = client.startDate;
  const sd = (raw == null || raw === '') ? NaN : new Date(raw).getTime();
  const desde = !isNaN(sd) ? sd : (ts.length ? ts[0] : nowTs);
  const dias = Math.round((nowTs - desde) / 86400000);
  if (dias < DELOAD_WARN_DAYS || ts.length < DELOAD_WARN_SESSIONS) {
    out.push('Lleva ' + Math.max(0, Math.round(dias / 7)) + ' semanas y ' + ts.length +
      ' sesiones. Una descarga baja volumen a quien todavía está construyendo — ¿seguro?');
  }
  return out;
}

// deloadOverdue(clients, now) → los que llevan la descarga vencida, para el Inicio del coach.
// Determinista (el poll de 15 s no debe reordenar): por días vencidos desc, luego nombre.
function deloadOverdue(clients, now) {
  return (clients || [])
    .filter(c => c && !c.suspended)
    .map(c => ({ c, st: deloadState(c, now) }))
    .filter(x => x.st && x.st.over)
    .map(x => ({ id: x.c.id, name: x.c.name || '', daysOver: x.st.daysOver }))
    .sort((a, b) => (b.daysOver - a.daysOver) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

function shockTargets(sessions, client, now) {
  const stalled = stalledExercises(client, sessions, now);
  if (!stalled.length) return null;
  const enRegresion = stalled.filter(e => e.delta <= -STALL_DELOAD_REGRESSION);
  if (enRegresion.length >= SHOCK_GLOBAL_MIN && !deloadFloorReason(client, sessions, now)) {
    const names = enRegresion.map(e => e.name);
    if (now != null) {
      const cadence = _recentCadence(sessions, now, SHOCK_CONSISTENCY_DAYS, SHOCK_RETURN_WEEK_DAYS);
      const plan = planDays(client);
      if (cadence < plan * SHOCK_CONSISTENCY_MIN_RATIO) {
        // Se estancó entrenando a saltos → una descarga sería consejo equivocado. Recuperar ritmo.
        // Devuelve la cadencia y el plan para que la tarjeta muestre la evidencia («~1,2 de 3 días»).
        return { mode: 'rebuild', count: enRegresion.length, names, cadence: Math.round(cadence * 10) / 10, plan };
      }
    }
    return { mode: 'global', count: enRegresion.length, names };
  }
  // Por cada músculo gana el ejercicio que MÁS cayó (el más clavado); las hermanas del mismo
  // músculo van en `also` («X también se plantó — destrabemos este primero»).
  // Desempate por nombre asc = determinista (el poll de 15s del coach no debe reordenar).
  const byMuscle = {};
  stalled.forEach(e => { const m = e.muscle || ''; (byMuscle[m] = byMuscle[m] || []).push(e); });
  const targets = Object.keys(byMuscle).map(m => {
    const group = byMuscle[m].slice().sort((a, b) =>
      (a.delta - b.delta) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return { name: group[0].name, muscle: m, also: group.slice(1).map(e => e.name), delta: group[0].delta };
  });
  // La tarjeta muestra como mucho SHOCK_MULTI_MAX secciones: se atiende lo que MÁS cayó y el resto
  // vuelve a salir la próxima vez. Antes esto se cumplía solo (con <3 estancados había ≤2 targets);
  // ahora que la descarga pide REGRESIÓN, el modo multi puede recibir muchos más y hay que topar.
  targets.sort((a, b) => (a.delta - b.delta) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const top = targets.slice(0, SHOCK_MULTI_MAX);
  // Orden estable de las secciones por nombre del ganador (el poll de 15 s no debe reordenarlas).
  top.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { mode: 'multi', targets: top };
}

// shockPlan(client, exName, sessions, lib, now) → null si ESE ejercicio no está estancado, o el plan.
function shockPlan(client, exName, sessions, lib, now) {
  client = client || {};
  lib = lib || [];
  const nowTs = (now != null ? new Date(now) : new Date()).getTime();
  // El veredicto lo da el detector (v433); la GRÁFICA de kg sigue saliendo de computeExerciseProgress,
  // que es de donde el coach lee «se plantó en N kg desde tal fecha».
  if (!stalledExercises(client, sessions, now).some(x => x.name === exName)) return null;
  const e = computeExerciseProgress(sessions || []).find(x => x.name === exName);
  if (!e || !e.points || !e.points.length) return null;

  const bestKg = Math.max.apply(null, e.points.map(p => p.maxKg));
  let lastBestIdx = 0;
  e.points.forEach((p, i) => { if (p.maxKg === bestKg) lastBestIdx = i; });
  const analysis = {
    bestKg,
    flatPoints: _flatPointsOf(e), // sesiones desde el último récord sin superarlo (helper compartido)
    sinceStr: (e.points[lastBestIdx] || {}).dateStr || '',
  };

  // Zonas a excluir de las variantes: limitaciones anotadas + dolor activo. + warnings al coach.
  const warnings = [];
  const excludeZones = new Set();
  const lim = parseLimitations(client.notes);
  if (lim.detected) {
    warnings.push('Tiene una limitación anotada (' + lim.zones.join(', ') + ') — confirma que la opción no la comprometa.');
    lim.keys.forEach(z => { if (GEN_ZONE_EXCL[z]) excludeZones.add(z); });
  }
  const hasPain = painCareActive(client.painCare, nowTs).length > 0;
  if (hasPain) {
    warnings.push('🤕 Reportó dolor hace poco — revisa su estado antes de subir cargas.');
    painCareActive(client.painCare, nowTs).forEach(p => painExclZones(p.area).forEach(z => { if (GEN_ZONE_EXCL[z]) excludeZones.add(z); }));
  }

  const name = client.name || 'Tu asesorado';
  const options = [];
  // 1) Descarga y remonta — SIEMPRE (la recomendada, segura con o sin dolor).
  options.push({
    id: 'remonta', title: 'Descarga y remonta',
    desc: '2 semanas con ~10% menos peso a ' + SHOCK_REMONTA_REPS + ' repeticiones con técnica perfecta; en la semana 3 vuelve a su peso y lo supera.',
    apply: { reps: SHOCK_REMONTA_REPS },
    msg: name + ', vi que el ' + exName + ' se te plantó en ' + bestKg + ' kg. Vamos a destrabarlo: estas 2 semanas baja el peso ~10% y hazlo a ' + SHOCK_REMONTA_REPS + ' repeticiones con técnica perfecta. En la semana 3 volvemos por ese récord 💪',
  });
  // 2) Bloque de fuerza 5×5 — NO si hay dolor activo (subir carga con dolor es peligroso), y desde v727
  //    tampoco con presión arterial, abdomen y piso pélvico o embarazo (candado de 8 repeticiones, Laura Q2).
  const minReps8 = (lim.keys || []).some(z => GEN_MIN_REPS8_KEYS.indexOf(z) >= 0);
  if (!hasPain && !minReps8) {
    options.push({
      id: 'pesado', title: 'Bloque de fuerza 5×5',
      desc: '3 semanas de ' + SHOCK_PESADO_SETS + ' series × ' + SHOCK_PESADO_REPS + ' repeticiones con más carga y descansos largos — un estímulo distinto rompe la meseta.',
      apply: { sets: SHOCK_PESADO_SETS, reps: SHOCK_PESADO_REPS, restSecDelta: SHOCK_PESADO_REST_PLUS },
      msg: name + ', el ' + exName + ' se estancó en ' + bestKg + ' kg. Cambiemos el estímulo: 3 semanas de ' + SHOCK_PESADO_SETS + '×' + SHOCK_PESADO_REPS + ' con más peso y descansos largos. La fuerza que ganes ahí destraba el resto.',
    });
  }
  // 3) Rota a una variante — si hay candidata segura (mismo músculo, del nivel, sin chocar zonas).
  const cap = _levelGate(client.level || 'Principiante').cap;
  const exNorm = _norm(exName);
  const cand = lib.find(x => x && x.muscle === e.muscle && _norm(x.name) !== exNorm
    && exLevelRank(x) <= cap
    && !exerciseContraindicated(x, [...excludeZones]));   // v676: la misma puerta (ids + excepciones)
  if (cand) {
    options.push({
      id: 'variante', title: 'Rota a una variante',
      desc: 'Cambia ' + exName + ' por ' + cand.name + ' unas 3-4 semanas — un ejercicio nuevo para el mismo músculo reactiva el progreso.',
      apply: { swapTo: cand.id },
      msg: name + ', el ' + exName + ' lleva rato clavado en ' + bestKg + ' kg. Rotemos a ' + cand.name + ' unas 3-4 semanas: trabaja el mismo músculo desde otro ángulo y suele reactivar el progreso. Después volvemos por ese récord 💪',
    });
  }

  return { ex: { name: e.name, muscle: e.muscle }, analysis, warnings, options };
}

// applyShockOption(routines, exName, option, lib) → PURA, copia nueva de las rutinas con la opción
// aplicada a TODAS las entradas de ese ejercicio (mismo criterio de agrupación del estancamiento).
function applyShockOption(routines, exName, option, lib) {
  const opt = (option && option.apply) || {};
  lib = lib || [];
  const swap = opt.swapTo ? lib.find(x => x && x.id === opt.swapTo) : null;
  return (routines || []).map(r => {
    const rt = Object.assign({}, r);
    rt.exercises = (r.exercises || []).map(ex => {
      if (!ex || ex.name !== exName) return ex;
      const nx = Object.assign({}, ex);
      if (swap) {
        // Rota el ejercicio CONSERVANDO sets/reps de la entrada; cambia su identidad.
        nx.id = swap.id; nx.name = swap.name; nx.muscle = swap.muscle;
        if (swap.type != null) nx.type = swap.type;
        if (swap.track != null) nx.track = swap.track;
        nx.icon = swap.icon; nx.desc = swap.desc; nx.imgUrl = swap.imgUrl;
      } else {
        if (opt.sets != null) nx.sets = opt.sets;
        if (opt.reps != null) nx.reps = opt.reps;
        if (opt.restSecDelta != null) nx.restSec = (parseInt(ex.restSec) || parseInt(r.restSec) || 60) + opt.restSecDelta;
      }
      return nx;
    });
    return rt;
  });
}

// ══════════════════════════════════════════════════════════════════════
// EDITORIAL DE LA SEMANA — voz de coach según el objetivo del asesorado
// ──────────────────────────────────────────────────────────────────────
// Elige kick/título/cuerpo del banner semanal a partir del objetivo (matching
// por regex, antes sin test) y cuenta los días de entreno. Devuelve DATOS, no
// HTML: el armado del markup (con esc) se queda en index.html. Pura.
function weekEditorial(client) {
  client = client || {};
  const trainDays = (client.routines || []).filter(r => r.day !== 'Libre').length;
  // 🔴 A un MENOR no se le habla de grasa ni de recomposición: cae en la rama neutra. Las dos
  // asesoradas de 15 y 16 años con objetivo «Recomposición» leían cada semana «RECOMPOSICIÓN ·
  // Más fuerte y más definido» encima de sus rutinas, y el de 17 con objetivo de perder grasa,
  // «cada gota cuenta · encender tu metabolismo». Es la misma regla del dictamen que ya rige la
  // nutrición (cero lenguaje de composición corporal en lo que lee una menor), aplicada al texto
  // que la app pinta en su pantalla de entreno. «Ganar músculo» se conserva: habla de entrenar,
  // no de cómo se ve el cuerpo. Andrés dejó la revisión de los textos marcada como pendiente.
  const _g = (client.goal || '').toLowerCase();
  const g = (isMenor(client) && /grasa|perder|baj|adelgaz|recompos/.test(_g)) ? '' : _g;
  let kick, title, body;
  if (/grasa|perder|baj|adelgaz/.test(g)) {
    kick = 'QUEMA Y CONSTANCIA'; title = 'Esta semana, cada gota cuenta';
    body = 'Tu plan mezcla fuerza y movimiento para encender tu metabolismo. Preséntate aunque el día venga flojo — la constancia es la que transforma.';
  } else if (/m[uú]sculo|muscul|ganar|hipertrof/.test(g)) {
    kick = 'FUERZA Y CRECIMIENTO'; title = 'Esta semana construimos músculo';
    body = 'Sube el peso cuando la técnica te lo permita y respeta los descansos: ahí es donde creces. Tu coach diseñó cada rutina para ti.';
  } else if (/recompos/.test(g)) {
    kick = 'RECOMPOSICIÓN'; title = 'Más fuerte y más definido';
    body = 'Entrenas fuerza mientras cuidas tu energía. Ten paciencia: el cambio se nota en semanas, no en días. Vamos juntos.';
  } else {
    kick = 'TU SEMANA'; title = 'Entrenamos con propósito';
    body = 'Tu coach armó cada rutina pensando en tu objetivo. Preséntate, dale con todo y registra tus series — el progreso se construye día a día.';
  }
  return { kick, title, body, trainDays };
}

// ══════════════════════════════════════════════════════════════════════
// MODALIDAD (track) Y RÉCORDS PERSONALES (PR)
// ──────────────────────────────────────────────────────────────────────
// exTrack: cómo se mide un ejercicio (qué campo registra). Si no trae `track`
// explícito, lo infiere del tipo. prFromSets/isBetterPR son la lógica pura del
// récord: el valor según la modalidad y si supera al previo. El acceso a estado
// (getLog/isDone/DB.prs) se queda en index.html (checkAndUpdatePRs).
function exTrack(ex) {
  ex = ex || {};
  if (ex.track) return ex.track;
  const t = (ex.type || '').toLowerCase();
  if (t.includes('hiit')) return 'hiit';
  if (t === 'cardio') return 'cardio';
  if (t.includes('isom')) return 'tiempo';
  if (t === 'bodyweight') return 'reps';
  return 'peso_reps';
}

// ── CÓMO SE LLAMA LA SEGUNDA CIFRA DE UN EJERCICIO (v611) ──
// La modalidad ya dice QUÉ se cuenta (minutos, segundos, rondas). Lo que faltaba es que dentro de
// las que cuentan repeticiones hay UNA que no cuenta repeticiones: la Caminata del Granjero cuenta
// PASOS, y eso solo estaba escrito en su descripción larga («Reps = pasos»), que nadie lee mientras
// entrena. Reporte del PO (13-sep-2026): «en la caminata de granjero no salen pasos sino
// repeticiones, o las reps cuentan como pasos?».
//
// 🔒 Es un defecto de RÓTULO, no de modalidad, y por eso NO se toca el `track`: el granjero lleva
// carga externa de verdad (el KG está bien) y la doble progresión funciona igual contando pasos
// («cumple 40 con ese peso → sube»). Cambiarle el `track` movería sus RÉCORDS de unidad
// (`prFromSets` guarda kg en `peso_reps` y segundos en `tiempo`).
//
// 💎 Es un OUTLIER MEDIBLE dentro de su propia familia: de los 11 acarreos y caminatas del
// catálogo, las del oso/cangrejo y el paseo del camarero van en `tiempo`, el paseo lateral con
// banda en `reps` y la caminata con chaleco en `cardio`. e136 es el ÚNICO cuya ficha promete PASOS
// y cuya modalidad pide REPS. (El trineo, e376/e377, comparte `peso_reps` y su ficha NO promete
// pasos — medido, no supuesto.)
//
// El mapa va por ID y no por un campo del ejercicio A PROPÓSITO: una rutina guarda una COPIA del
// ejercicio y el coach le cambia el nombre al armarla (24 de 150 nombres en uso difieren del
// catálogo, v546), y un récord se guarda bajo la clave `ex.id||ex.name`. El id es lo único estable.
const REPS_UNIT_EX = { e136: 'pasos', e382: 'volteos' }; // v719 · la llanta cuenta VOLTEOS

// Acepta el ejercicio (objeto) o directamente su id/clave de récord (string).
function repsUnitOf(ex) {
  if (typeof ex === 'string') ex = { id: ex };
  ex = ex || {};
  const t = exTrack(ex);
  if (t === 'cardio') return 'min';
  if (t === 'tiempo') return 'seg';
  if (t === 'hiit') return 'rondas';
  return REPS_UNIT_EX[ex.id] || 'reps';
}

// ¿Se le ofrece «+ Lastre (peso añadido)»? (v719) Solo al peso corporal que cuenta REPETICIONES. La llanta
// cuenta en `reps` para que la progresión pida más volteos y no «sube 2,5 kg» a una llanta fija, pero no es
// peso corporal: un lastre ahí no significa nada.
function lastreApplies(ex) {
  return exTrack(ex || {}) === 'reps' && repsUnitOf(ex) === 'reps';
}

// Valor del récord a partir de las series HECHAS (ya filtradas) según la modalidad:
// peso_reps → kg máx (+ sus reps); reps → reps máx; tiempo → segundos máx;
// cardio → minutos sumados; hiit → nº de rondas. Sin valor positivo → null.
// set = { kg, reps, secs, min } (strings o números; se parsean aquí).
function prFromSets(sets, track) {
  let val = 0, reps = 0, unit = 'kg';
  (sets || []).forEach(s => {
    const kg = parseFloat(s.kg) || 0, rp = parseInt(s.reps) || 0, secs = parseInt(s.secs) || 0, min = parseFloat(s.min) || 0;
    if (track === 'peso_reps') { unit = 'kg'; if (kg > val) { val = kg; reps = rp; } }
    else if (track === 'reps') { unit = 'reps'; if (rp > val) { val = rp; reps = rp; } }
    else if (track === 'tiempo') { unit = 's'; if (secs > val) val = secs; }
    else if (track === 'cardio') { unit = 'min'; val += min; }
    else if (track === 'hiit') { unit = 'rondas'; val += 1; }
  });
  if (val <= 0) return null;
  return { val, reps, unit };
}

// ¿El candidato supera al récord previo? Sin previo → siempre (récord nuevo).
// Empate en kg se desempata por más reps (mismo peso a más repes = mejor récord).
function isBetterPR(val, reps, unit, prev) {
  if (!prev) return true;
  const prevVal = prev.val != null ? prev.val : prev.kg;
  return val > prevVal || (unit === 'kg' && val === prevVal && reps > (prev.reps || 0));
}

// ══════════════════════════════════════════════════════════════════════
// LO QUE LEE EL ASESORADO BAJO EL NOMBRE DEL EJERCICIO (2026-07-27)
// ──────────────────────────────────────────────────────────────────────
// Hasta ahora esa línea decía «músculo · tipo» tal cual salía del dato:
//   · 8 personas con rutinas viejas (163 ejercicios, medido en prod) no tienen
//     `muscleLabel` y leían el SLUG crudo, en minúscula y sin tilde: «biceps»,
//     «gluteo», «triceps».
//   · Y al lado, vocabulario de entrenador: «Compuesto», «Aislamiento» y hasta
//     «Bodyweight», en inglés. A quien nunca ha entrenado no le dice nada
//     (regla de tono del proyecto: cero jerga técnica para el asesorado).
// Decisión del PO (2026-07-27): el asesorado ve SOLO el músculo, bien escrito.
// El panel del coach conserva «músculo · tipo» — ahí sí significa algo.
// PURA: recibe el ejercicio, devuelve texto ya listo (nunca null; '' = no pintar
// la línea, que es mejor que pintar «otro»).
const MUSCLE_HUMAN = {
  pecho: 'Pecho', espalda: 'Espalda', hombros: 'Hombros', biceps: 'Bíceps',
  triceps: 'Tríceps', piernas: 'Piernas', gluteo: 'Glúteo', core: 'Abdomen',
  cardio: 'Cardio', otro: ''
};
function muscleHuman(slug) {
  const k = String(slug == null ? '' : slug).trim().toLowerCase();
  if (!k) return '';
  if (Object.prototype.hasOwnProperty.call(MUSCLE_HUMAN, k)) return MUSCLE_HUMAN[k];
  // Músculo que no está en el catálogo (custom del coach): al menos con mayúscula
  // inicial, jamás el slug crudo en minúscula.
  return k.charAt(0).toUpperCase() + k.slice(1);
}
// La línea completa para el asesorado. `muscleLabel` del catálogo ya viene escrito
// para humanos («Cuádriceps y glúteo») y manda; si falta, se humaniza el slug.
function exMuscleText(ex) {
  const e = ex || {};
  const label = String(e.muscleLabel == null ? '' : e.muscleLabel).trim();
  if (label) return label;
  return muscleHuman(e.muscle);
}

// ══════════════════════════════════════════════════════════════════════
// BUSCAR EN LA BIBLIOTECA DE EJERCICIOS (auditoría FASE 2, 2026-07-27)
// ──────────────────────────────────────────────────────────────────────
// La biblioteca del coach medía 30.752 px —42 pantallas de scroll— con los
// 212 ejercicios pintados de golpe y SIN buscador: para hallar uno había que
// filtrar por músculo y bajar a pulso. Y va a crecer al repoblarla.
// Busca por nombre y por músculo a la vez, sin distinguir mayúsculas NI
// TILDES («biceps» encuentra «Bíceps», que es como la gente teclea de afán).
// PURA: recibe la lista y devuelve otra; el render solo pinta.
function _exNorm(s) {
  return String(s == null ? '' : s).toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')   // quita tildes
    .trim();
}
function searchExercises(lib, term, muscle) {
  const list = Array.isArray(lib) ? lib : [];
  const m = String(muscle == null ? '' : muscle);
  const porMusculo = (!m || m === 'all') ? list : list.filter(e => e && e.muscle === m);
  const q = _exNorm(term);
  if (!q) return porMusculo;
  // Todas las palabras que escribió tienen que aparecer en algún lado del ejercicio:
  // «press banca» encuentra «Press de Banca con Barra» aunque no sea literal.
  const palabras = q.split(/\s+/).filter(Boolean);
  return porMusculo.filter(e => {
    if (!e) return false;
    const heno = _exNorm([e.name, e.muscleLabel, e.muscle, e.type].filter(Boolean).join(' '));
    return palabras.every(p => heno.indexOf(p) !== -1);
  });
}

// ══════════════════════════════════════════════════════════════════════
// LA PÍLDORA «INSTALAR APP» NO PUEDE QUEDARSE CON UN TOQUE
// ──────────────────────────────────────────────────────────────────────
// Medido con hit-testing a 390×844 (2026-07-27): el botón flotante se paraba
// sobre los campos KG/REPS de una serie — tocar para anotar el peso abría el
// instalador. No es que "tape": se lleva el toque, en LA tarea de la app. El
// mismo encimado le pasaba a «Hacer esta rutina ahora» en la pestaña Rutinas.
// La regla es de GEOMETRÍA y va CONTROL POR CONTROL, no por pantalla: la
// píldora solo se aparta si de verdad está encima de algo que se toca. Así
// sigue visible el resto del tiempo — instalar la app es el problema nº1 de
// adopción (a 15 de 16 no se les puede notificar) y no se sacrifica de gratis.
// PURA: recibe dos rectángulos tipo DOMRect; sin alguno de los dos → false
// (ante la duda la píldora se queda: esconderla de más cuesta instalaciones).
function pillStealsTap(pill, ctrl) {
  if (!pill || !ctrl) return false;
  const num = v => (typeof v === 'number' && isFinite(v)) ? v : null;
  const pt = num(pill.top), pb = num(pill.bottom), pl = num(pill.left), pr = num(pill.right);
  const ct = num(ctrl.top), cb = num(ctrl.bottom), cl = num(ctrl.left), cr = num(ctrl.right);
  if (pt === null || pb === null || pl === null || pr === null) return false;
  if (ct === null || cb === null || cl === null || cr === null) return false;
  if (pb <= pt || pr <= pl) return false;   // píldora sin caja (display:none) → nada que robar
  if (cb <= ct || cr <= cl) return false;   // control sin caja (oculto / aún sin pintar)
  return pt < cb && pb > ct && pl < cr && pr > cl;
}

// ══════════════════════════════════════════════════════════════════════
// TELEMETRÍA DE ERRORES — limitador puro (v282)
// ──────────────────────────────────────────────────────────────────────
// Decide si un error JS se reporta a la nube (tabla app_errors). Reglas:
// mensaje no vacío, dedupe por firma (primeros 120 chars), máx 5 por
// sesión y 20 por día de calendario. PURA: recibe y devuelve el estado;
// el caller lo persiste (sesión en memoria, tope diario en localStorage).
// state = { seen:[firmas], sent:n, day:'Mon Jul 06 2026', dayCount:n }
function errReportGate(state, msg, now) {
  const s = state || {};
  const seen = Array.isArray(s.seen) ? s.seen : [];
  const sent = s.sent || 0;
  const today = (now ? new Date(now) : new Date()).toDateString();
  const dayCount = s.day === today ? (s.dayCount || 0) : 0; // nuevo día → contador diario en cero
  const base = { seen, sent, day: today, dayCount };
  const clean = String(msg == null ? '' : msg).trim();
  if (!clean) return { report: false, state: base };
  const sig = clean.slice(0, 120);
  if (seen.indexOf(sig) !== -1) return { report: false, state: base };
  if (sent >= 5 || dayCount >= 20) return { report: false, state: base };
  return { report: true, state: { seen: seen.concat(sig), sent: sent + 1, day: today, dayCount: dayCount + 1 } };
}

// ══════════════════════════════════════════════════════════════════════
// SELLO ANTI-HARNESS — corta escrituras a la nube desde localhost (v298)
// ──────────────────────────────────────────────────────────────────────
// Incidente 2026-07-08 (Salomón): los harness E2E corren `python http.server`
// sobre el index.html LOCAL, que apunta al Supabase de PRODUCCIÓN. Al iniciar
// sesión con la cuenta REAL de un asesorado y hacer svNow('ax_c') con una
// rutina de PRUEBA (fixture rTest), el harness SOBRESCRIBIÓ las 4 rutinas
// reales de Salomón en la nube. Causa de raíz: la ruta de escritura (UD.upsert*)
// nunca se sellaba en localhost. Este guard la sella para CUALQUIER harness,
// presente o futuro, sin tener que tocar cada script. Pura y testeable:
// recibe hostname + flag de opt-in. Escape hatch para probar sync a propósito
// contra un proyecto de PRUEBA: window.AVI_ALLOW_CLOUD_WRITE = true.
function cloudWriteSealed(hostname, allowFlag) {
  if (allowFlag) return false;
  return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(String(hostname || ''));
}

// ══════════════════════════════════════════════════════════════════════
// LOS RÉCORDS QUE SE QUEDARON ATASCADOS (v591) — hallazgo D3-2
// ──────────────────────────────────────────────────────────────────────
// «Nayla, Curl Femoral Acostado: `prs` dice 20 kg del 25-may y su historial tiene 30 kg».
// v585 lo esquivó en el panel «Cargas» (calcula el récord del historial), pero `ax_pr` sigue
// alimentando **el peso sugerido** y la pantalla de récords del asesorado: con el récord
// atascado, la app le sugiere menos de lo que ya levanta — el bucle de v432 otra vez.
//
// 🔬 LO PRIMERO FUE BUSCAR LA CAUSA, Y RESULTÓ SER UN DEFECTO YA ARREGLADO (dos, de hecho):
// el récord se escribe desde `checkAndUpdatePRs`, y hasta **v483 (14-ago)** eso solo corría al
// llegar al 100%, mientras que «de 192 sesiones con peso solo 72 quedaron cerradas»; y hasta
// **v579 (7-sep)** «Finalizar temprano» tampoco pasaba por ahí. Las 9 sesiones que dejaron un
// récord atascado son **todas anteriores a esas dos versiones**. O sea que esto NO es un bug
// vivo: es el RESIDUO que dejaron, y el residuo no se cura solo porque el motor ya funcione.
//
// 🔒 LAS CUATRO REGLAS, y las tres primeras salen de lo que v483 midió y RECHAZÓ (rellenar
// récords desde el historial):
//   1. **Solo se ACTUALIZA lo que ya existe, jamás se CREA.** Un récord que no está puede ser uno
//      que el coach borró a mano con `coachEditPR` —cuya promesa es «se vuelve a crear la próxima
//      vez que lo levante»—, y crearlo aquí sería resucitarlo. Medido: 132 ejercicios tienen peso
//      en el historial y ningún récord; ninguno se toca.
//   2. **Solo cuenta una serie MARCADA** (`done`). Nayla tiene 30 kg anotados el 4-ago en una
//      serie que **no marcó**: eso no es un récord, es un número escrito en la casilla.
//   3. **Solo récords con CARGA** (`unit` kg y valor > 0). Un récord de 0 kg es de peso corporal;
//      convertirlo en uno de 40 kg no es «destrabar un récord», es cambiarle la modalidad — y
//      medido, esos casos son sesiones que el coach registró con un kg que ahí no significa nada.
//   4. **Solo si la sesión es POSTERIOR** a la fecha del récord. Si el mejor peso del historial es
//      ANTERIOR, lo más probable es que un humano corrigiera el récord hacia abajo a propósito.
//
// Medido el 8-sep contra producción con estas cuatro reglas: **9 récords de 4 personas**
// (5 del propio coach; Salomón 2, Mario 1, Nayla 1). Ejemplos: Salomón, Aperturas en Polea Alta
// 10 → 35 kg; Nayla, Curl Femoral 20 → 30; Mario, Jalón al Pecho 50 → 70.
//
// PURA: recibe los récords y el historial de UNA persona y devuelve unos récords nuevos + la
// lista de lo que cambió. No escribe, no formatea y no decide cuándo correr.
function healStalePrs(prs, history) {
  const out = {}, curados = [];
  const src = (prs && typeof prs === 'object') ? prs : {};
  Object.keys(src).forEach(k => { out[k] = src[k]; });
  const hist = Array.isArray(history) ? history : [];
  Object.keys(out).forEach(key => {
    const pr = out[key];
    if (!pr || typeof pr !== 'object') return;
    const unit = pr.unit || 'kg';
    const val = parseFloat(pr.val != null ? pr.val : pr.kg);
    if (unit !== 'kg' || !(val > 0)) return;                 // regla 3
    const prTs = pr.date ? new Date(pr.date).getTime() : NaN;
    if (!Number.isFinite(prTs)) return;                      // sin fecha no se puede comparar
    let mejor = null;
    for (const s of hist) {
      if (!s) continue;
      const ts = new Date(s.date || 0).getTime();
      if (!Number.isFinite(ts) || ts <= prTs) continue;       // regla 4
      for (const ex of (s.exercises || [])) {
        if (!ex) continue;
        const id = ex.id || ex.name;
        if (id !== key && ex.name !== pr.name) continue;
        if (ex.track && ex.track !== 'peso_reps') continue;   // regla 3, del lado del ejercicio
        for (const se of (ex.sets || [])) {
          if (!se || se.done !== true) continue;              // regla 2
          const kg = parseFloat(se.kg);
          if (!(kg > 0) || kg <= val) continue;
          const reps = parseInt(se.reps) || 0;
          if (!mejor || kg > mejor.kg || (kg === mejor.kg && reps > mejor.reps)) {
            mejor = { kg, reps, date: s.date };
          }
        }
      }
    }
    if (!mejor) return;
    // El récord se mueve SOLO hacia arriba y conserva de dónde venía: la app no cambia un dato
    // de alguien en silencio (regla del repo desde v536).
    out[key] = Object.assign({}, pr, {
      val: mejor.kg, kg: mejor.kg, reps: mejor.reps, unit: 'kg', date: mejor.date,
      healedFrom: { val, date: pr.date, at: mejor.date },
    });
    curados.push({ key, name: pr.name || key, de: val, a: mejor.kg, fecha: mejor.date });
  });
  return { prs: out, curados };
}

// ══════════════════════════════════════════════════════════════════════
// EL NOMBRE DE UNA RUTINA PROMETE, Y LO PROMETIDO TIENE QUE ESTAR DENTRO (v590)
// ──────────────────────────────────────────────────────────────────────
// Hallazgo D2-3 de la auditoría del 7-sep: la plantilla «Tren Superior — Espalda, Pecho y
// Hombros» son `e6, e83, e51, e84, e24` = 3 de espalda + 2 de pecho y **cero de hombro**. Se le
// aplicó a tres personas, y a Karen la dejó sin un solo ejercicio de hombro en TODO su plan
// (25 ejercicios, 4 rutinas). Se le corrigió a mano el 7-sep; la plantilla seguía igual para la
// siguiente persona a la que se la aplicara.
//
// Medido el 8-sep contra producción: **1 de las 5 plantillas** y **2 de las 108 rutinas vivas**
// (marta rojas y Andrea, las dos con ese mismo nombre heredado). O sea que la regla marca poco y
// lo que marca es de verdad — que es justo lo que hace que un aviso se siga leyendo.
//
// 🔒 AVISA, NO BLOQUEA ni corrige sola: lo que arma el algoritmo se filtra, lo que arma el coach
// se MARCA (regla del repo desde v424). El nombre puede estar bien y faltar el ejercicio, o al
// revés; quien sabe cuál de los dos es, es él.
// 🔒 Y la lista es ESTRECHA a propósito: solo palabras que nombran un músculo del catálogo sin
// ambigüedad. Una regla ancha aquí marcaría rutinas correctas y se aprendería a ignorar, que es
// como muere un gate (v424: `sentadilla` borraba el sit-to-stand).
const ROUTINE_PROMISES = [
  [/\bhombros?\b/i, 'hombros', 'hombros'],
  [/\bpecho\b|\bpectoral(es)?\b/i, 'pecho', 'pecho'],
  [/\bespalda\b|\bdorsal(es)?\b/i, 'espalda', 'espalda'],
  // 🔒 «bíceps FEMORAL» es el isquiotibial: un músculo de la PIERNA. Sin esta excepción, una
  // rutina de pierna llamada «Bíceps femoral y glúteo» se marcaría por no traer curl de brazo
  // — el falso positivo que hace que un aviso se aprenda a ignorar (v424). El `\b` no basta:
  // la palabra es la misma y lo que la desambigua es lo que viene DESPUÉS.
  [/\bb[ií]ceps\b(?!\s+femoral)/i, 'biceps', 'bíceps'],
  [/\btr[ií]ceps\b/i, 'triceps', 'tríceps'],
  [/\bgl[uú]teos?\b/i, 'gluteo', 'glúteo'],
  [/\bpiernas?\b|\bcu[aá]driceps\b/i, 'piernas', 'piernas'],
];

// Qué músculos promete el NOMBRE y no están entre los ejercicios. PURA. Devuelve las etiquetas
// como se le dicen a una persona ([] si no falta nada, o si el nombre no promete nada).
function routinePromiseGap(name, exercises) {
  const txt = String(name == null ? '' : name);
  const tiene = new Set();
  for (const e of (Array.isArray(exercises) ? exercises : [])) {
    const m = e && e.muscle;
    if (m) tiene.add(String(m).toLowerCase());
  }
  const falta = [];
  for (const [re, muscle, label] of ROUTINE_PROMISES) {
    if (re.test(txt) && !tiene.has(muscle)) falta.push(label);
  }
  return falta;
}

// La frase que se le muestra al coach. PURA y sin DOM: '' cuando no hay nada que decir.
// Dice lo que PASA («no tiene ninguno»), no lo que él tiene que hacer: puede ser que sobre la
// palabra en el nombre y no que falte el ejercicio.
function routinePromiseText(falta) {
  const l = Array.isArray(falta) ? falta.filter(Boolean) : [];
  if (!l.length) return '';
  const lista = l.length === 1 ? l[0] : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];
  return 'El nombre dice ' + lista + ', y no hay ningún ejercicio de ' +
    (l.length === 1 ? 'esa zona' : 'esas zonas') + '.';
}

// ══════════════════════════════════════════════════════════════════════
// LO QUE EL COACH ESCRIBE SIN RED (v588) — hallazgo D1-2 de la auditoría del 7-sep
// ──────────────────────────────────────────────────────────────────────
// El asesorado tiene red de seguridad desde la auditoría del 2026-06-21: respaldo local
// SIEMPRE + bandera `dirty` persistida + reintento al reconectar. El COACH no tenía NADA:
// `_persistCoachWrite` solo hacía `warn()` en el catch, y en modo auth sus escrituras no se
// espejan a localStorage — así que un mensaje escrito con mala señal desaparecía al recargar
// mientras la app le decía «💬 Mensaje enviado».
//
// Medido el 8-sep contra producción: **47 mensajes suyos** vivos, y el MISMO camino lleva
// perfil, rutinas, historial, récords, peso, medidas, nutrición y fotos de 25 asesorados
// (peor caso por columna: 280 KB de fotos, 136 KB de historial, 41 KB de perfil).
//
// 🔒 REGLA DURA DEL REINTENTO: reenviar una columna entera PISA lo que la otra punta haya
// escrito mientras tanto. El asesorado también escribe su historial, su perfil y sus mensajes
// desde su teléfono — replicar a ciegas un pago pendiente de ayer le borraría el entreno de
// hoy. Por eso hay DOS políticas y no una:
//   · `msgs` → se FUSIONA por unión (los mensajes son append-only y se de-duplican por
//     from+date+text). Nunca pisa: es el único caso demostrablemente seguro.
//   · el resto → se reenvía SOLO si la fila de la nube no cambió después de que el intento
//     fallara. Si cambió, no se pisa: se le dice al coach y él decide.
// Es la lección de «borrar con filter lo que se fusiona por unión resucita» leída al revés.

// Fusiona los mensajes que quedaron sin enviar con los que hay en la nube. PURA.
// Clave de identidad: from + date + text (un mismo mensaje reenviado no se duplica).
// Devuelve la lista ordenada por fecha ascendente, que es como la pinta el hilo.
function mergeCoachMsgs(cloud, pend) {
  // La identidad de un mensaje es la terna completa. Se serializa con `JSON.stringify` y no
  // con un separador: cualquier carácter elegido como separador puede aparecer en un texto
  // que escribió una persona, y entonces dos mensajes distintos colisionarían.
  const key = m => JSON.stringify([m && m.from, m && m.date, m && m.text]);
  const out = [], vistos = new Set();
  for (const m of [].concat(Array.isArray(cloud) ? cloud : [], Array.isArray(pend) ? pend : [])) {
    if (!m) continue;
    const k = key(m);
    if (vistos.has(k)) continue;
    vistos.add(k); out.push(m);
  }
  // Orden por fecha; lo que no tiene fecha legible se queda donde estaba (no se inventa un orden).
  return out.map((m, i) => ({ m, i, t: new Date(m.date).getTime() }))
    .sort((a, b) => (Number.isFinite(a.t) && Number.isFinite(b.t) ? a.t - b.t : 0) || a.i - b.i)
    .map(x => x.m);
}

// Topes de la cola de escrituras pendientes del coach. localStorage son ~5 MB para TODA la app
// (que ahí guarda además el caché de sesión), así que la cola no puede crecer sin freno.
const COACH_Q_MAX_ENTRY = 300 * 1024;   // una entrada (las fotos de Salomón pesan 280 KB)
const COACH_Q_MAX_TOTAL = 1024 * 1024;  // la cola entera

// Mete una escritura fallida en la cola. PURA: recibe la lista y devuelve una nueva.
// · UNA entrada por columna+asesorado: la última gana (reenviar la vieja sería volver atrás).
// · Si no cabe, la entrada se guarda SIN payload y marcada `tooBig`. 🔒 Jamás se descarta en
//   silencio: perder el aviso es exactamente el defecto que esta versión mata. Sin payload no
//   se puede reintentar sola, y por eso el aviso dice que hay que rehacer el cambio.
function coachQueuePut(list, entry, caps) {
  const max = (caps && caps.entry) || COACH_Q_MAX_ENTRY;
  const total = (caps && caps.total) || COACH_Q_MAX_TOTAL;
  const e = Object.assign({}, entry || {});
  const otras = (Array.isArray(list) ? list : []).filter(x => x && !(x.col === e.col && x.id === e.id));
  let bytes = 0;
  try { bytes = JSON.stringify(e.val === undefined ? null : e.val).length; } catch (err) { bytes = Infinity; }
  const usado = otras.reduce((s, x) => s + (x.bytes || 0), 0);
  if (!(bytes <= max) || usado + bytes > total) {
    return { list: otras.concat([{ col: e.col, id: e.id, name: e.name, ts: e.ts, val: null, bytes: 0, tooBig: true }]), tooBig: true };
  }
  return { list: otras.concat([Object.assign(e, { bytes, tooBig: false })]), tooBig: false };
}

// ¿Se puede reenviar esta entrada sin pisar trabajo ajeno? PURA.
// `rowUpdatedAt` es el `updated_at` que la nube tiene AHORA para esa fila; `entry.ts`, el
// momento en que el intento falló. Si la fila se tocó después, hay algo más nuevo que lo mío.
// `msgs` es la excepción: se fusiona, así que nunca pisa (y por eso siempre puede ir).
// Sin `updated_at` legible NO se reenvía: no saber es la razón para no pisar, no para pisar.
function coachQueueCanReplay(entry, rowUpdatedAt) {
  if (!entry || entry.tooBig) return false;
  if (entry.col === 'msgs') return true;
  // 🔒 Los AJUSTES del coach (`cs:<clave>`, v616) también quedan exentos, y por DOS razones que
  //    hay que leer juntas. (1) `coach_settings_patch` fusiona en el SERVIDOR (`||`), así que
  //    reenviar toca ESA clave y ninguna otra: no hay trabajo ajeno que pisar salvo el mismo
  //    ajuste cambiado desde otro aparato. (2) Sin la exención esto no funcionaría NUNCA: el
  //    `updated_at` de la fila del coach se mueve con TODO lo suyo —marcar un chat como leído ya
  //    lo mueve—, así que la regla daría «hay algo más nuevo» siempre y la entrada se quedaría
  //    retenida para siempre. Eso es exactamente el aviso clavado que el PO reportó el 14-sep.
  //    El riesgo que queda, escrito: si cambió ESE ajuste en otro aparato mientras tanto, el
  //    reintento lo pisa. Se acepta porque la alternativa es perderlo en silencio, que es el
  //    defecto que esta cola existe para matar.
  if (String(entry.col).indexOf('cs:') === 0) return true;
  // 🔒 `new Date(null)` devuelve EPOCH, no Invalid Date (clase v517): sin atajar el nulo ANTES
  // de parsear, una fila sin `updated_at` legible daría t=0 → «nadie escribió después» → PISA.
  if (rowUpdatedAt == null || rowUpdatedAt === '') return false;
  const t = new Date(rowUpdatedAt).getTime();
  if (!Number.isFinite(t)) return false;
  return t <= (entry.ts || 0);
}

// ¿Qué se hace con esta entrada de la cola? PURA. Nace del reporte del PO (14-sep): un aviso
// «1 sin guardar» que llevaba una semana clavado y que al tocarlo respondía «Sigo sin conexión»
// con WiFi y datos a la vista. Había creado un asesorado, le escribió algo sin señal, y después
// LO ELIMINÓ: la fila ya no existe, así que el reintento no encontraba nada, lo contaba como
// fallo de red y volvía a la cola PARA SIEMPRE. Un aviso que no se puede vaciar es una bandeja
// muerta (v474) — y peor: es la única señal que avisa de que algo suyo de verdad no subió, así
// que mentir ahí enseña a ignorarla.
// `lectura` es lo que devolvió la nube, ya clasificado por `UD.readClientCol`:
//   {estado:'ok', updatedAt} · {estado:'ausente'} · {estado:'mudo'}
// 🔒 La diferencia que importa es entre NO PODER PREGUNTAR y HABER PREGUNTADO: solo la segunda
// autoriza a concluir algo. Por eso 'ausente' y 'mudo' son estados distintos y no un `null`
// compartido — ese `null` común era exactamente el defecto.
// ⚠️ 'ausente' NO distingue «la fila se borró» de «la RLS me la esconde»: PostgREST devuelve
// cero filas en los dos casos. Da igual para la decisión (en los dos es inescribible para mí)
// pero NO da igual para el trato: por eso 'huerfana' no descarta nada, solo deja de reintentar
// y se lo dice al coach con el nombre por delante. Quien descarta su trabajo es él (regla v588).
function coachQueueVerdict(entry, lectura) {
  if (!entry || !entry.col || !entry.id) return 'retener';
  const estado = (lectura && lectura.estado) || 'mudo';
  if (estado === 'mudo') return 'mudo';
  if (estado === 'ausente') return 'huerfana';
  if (entry.tooBig) return 'retener';
  // v620 · Si la nube YA tiene exactamente lo que la cola quiere subir, no hay nada pendiente:
  // el cambio llegó por otra vía (el coach lo rehízo, u otro aparato lo subió). Va ANTES de la
  // regla de «no pisar», porque esa regla existe para no borrar trabajo ajeno, y aquí no hay
  // nada que escribir. Sin esto, «vuelve a hacerlo desde la ficha» no vaciaba nunca el aviso.
  if (lectura && lectura.valor !== undefined && coachQueueSameAsCloud(entry, lectura.valor)) return 'igual';
  // v672 · La FILA se tocó después, pero ESTA COLUMNA sigue exactamente como estaba antes del cambio del
  // coach: nadie más la escribió, así que reenviar es lo que habría pasado sin el fallo. Sin esto, el
  // «visto» (que escribe el PERFIL de esa persona y mueve el `updated_at` de su fila) dejaba retenida
  // cualquier corrección hecha sin señal sobre sus récords, su peso o sus medidas (auditoría 25-sep, F3-1).
  // Solo para las columnas de datos: los mensajes y los ajustes ya están exentos, y `ax_c` tiene su
  // propia fusión de tres vías (v623).
  if (entry.col !== 'msgs' && entry.col !== 'ax_c' && String(entry.col).indexOf('cs:') !== 0
      && typeof entry.baseHash === 'string' && lectura && lectura.valor !== undefined
      && coachColHash(lectura.valor) === entry.baseHash) return 'subir';
  return coachQueueCanReplay(entry, lectura && lectura.updatedAt) ? 'subir' : 'retener';
}

// Huella de un valor de columna, sin depender del orden de las claves (jsonb las reordena). PURA (v672).
// La cola guarda la huella de lo que la nube tenía ANTES del cambio del coach — no el valor entero,
// que duplicaría lo que ocupa en el teléfono. 53 bits (cyrb53): un choque no es una preocupación real.
function coachColHash(v) {
  let s;
  try { s = canonJSON(v === undefined ? null : v); } catch (e) { return ''; }
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

// ¿La nube ya tiene lo que esta entrada quiere subir? PURA (v620).
// `valorNube` es lo que la nube tiene HOY en el mismo sitio que la entrada escribiría:
// la columna (`history`, `prs`…), `{profile,routines}` para `ax_c`, o el valor del ajuste para
// `cs:<clave>`. Los mensajes se fusionan por unión, así que basta con que CADA mensaje en cola
// ya esté allá. El resto se compara por contenido, sin depender del orden de las claves.
// 🔒 Ante la duda devuelve false: decir «ya está» sobre algo que no está es perderlo en silencio.
function coachQueueSameAsCloud(entry, valorNube) {
  if (!entry || entry.tooBig || entry.val === undefined || valorNube === undefined) return false;
  const canon = v => {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort()
      .map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  };
  if (entry.col === 'msgs') {
    const mias = Array.isArray(entry.val) ? entry.val : null;
    const nube = Array.isArray(valorNube) ? valorNube : null;
    if (!mias || !nube) return false;
    const clave = m => m ? (String(m.from) + '|' + String(m.date) + '|' + String(m.text)) : '';
    const hay = new Set(nube.map(clave));
    return mias.every(m => hay.has(clave(m)));
  }
  try { return canon(entry.val) === canon(valorNube); } catch (e) { return false; }
}

// Saca de la cola TODO lo pendiente de un asesorado. PURA. La llama el borrado de la ficha:
// ahí el coach acaba de confirmar que se borran «sus rutinas, historial, fotos y todos sus
// datos», así que soltar lo que quedaba pendiente PARA ÉL no es descartar en silencio — es la
// consecuencia de lo que pidió. Sin esto, cada borrado deja un fantasma en la barra.
function coachQueueDropClient(list, clientId) {
  return (Array.isArray(list) ? list : []).filter(x => !(x && x.id === clientId));
}

// IDs de rutina que SOLO usan los harness E2E (nunca un asesorado real: las rutinas
// reales llevan id hex/base36 tipo "mqqx81o..."). Antes del sello v298, algún harness
// alcanzó a inyectar sesiones de PRUEBA en el historial real de un asesorado (y su
// teléfono las re-empujaba a la nube). stripFixtureSessions las barre de cualquier
// dispositivo al cargar. Blocklist explícita → cero riesgo de tocar datos reales.
const FIXTURE_ROUTINE_IDS = ['rTest', 'rVis', 'rf5'];
// Purga sesiones-fixture de un array de historial. Devuelve {history, removed}. PURA.
function stripFixtureSessions(history) {
  const arr = Array.isArray(history) ? history : [];
  const clean = arr.filter(h => !h || FIXTURE_ROUTINE_IDS.indexOf(h.routineId) === -1);
  return { history: clean, removed: arr.length - clean.length };
}

// Normaliza un teléfono a los dígitos que espera wa.me (E.164 sin '+'). PURA.
// RAÍZ del bug (2026-07-17, cazado por Fable): los 3 nudges de WhatsApp (recordatorio de pago,
// empujón de adherencia, invitar a abrir la app) hacían `wa.me/${phone.replace(/\D/g,'')}` →
// un móvil colombiano guardado SIN indicativo («300 123 4567») producía `wa.me/3001234567`,
// que WhatsApp NO reconoce (falta el país). Regla: móvil CO = 10 dígitos que empiezan por 3 →
// anteponer 57. Un número que YA trae indicativo (12 dígitos con 57, o cualquier otro largo) se
// respeta tal cual. Vacío/no reconocible → '' (el caller cae a `wa.me/?text=` para elegir contacto).
// Solo se toca el móvil CO pelón: NO adivinamos país de fijos ni de números internacionales.
// F14 (2026-07-26) — «devolver los dígitos tal cual» NO es neutral: `wa.me/<n>` interpreta el
// número como E.164, así que un FIJO de Bogotá guardado sin indicativo (6012345678) abría chat con
// **+60 12 345 678 = Malasia**. Un número equivocado no es un enlace roto: es escribirle a un
// desconocido de otro país. Ahora, si el número no es plausible como celular, se devuelve '' y el
// llamador cae a `wa.me/?text=` (elegir contacto), que ya estaba implementado en los 4 sitios.
//
// Sesgo declarado: la base de usuarios es colombiana. Un móvil de 10 dígitos que empieza por 3 se
// asume CO (+57). Un celular de OTRO país con esa forma (EE.UU. «305…») es indistinguible → hay
// que guardarlo con indicativo (+1 305…). `waPhoneNote` se lo dice al coach en vez de callar.
function waPhone(raw) {
  const s = String(raw == null ? '' : raw).trim();
  const plus = s.charAt(0) === '+';
  const d = s.replace(/\D/g, '');
  if (!d) return '';
  // Colombia explícita (con o sin «+»): 57 + 10 dígitos. El móvil empieza por 3; 60x… es fijo.
  if (d.length === 12 && d.slice(0, 2) === '57') return d[2] === '3' ? d : '';
  if (plus) return (d.length >= 8 && d.length <= 15) ? d : ''; // otro país con indicativo EXPLÍCITO
  if (d.length === 10) return d[0] === '3' ? '57' + d : '';    // local CO: móvil sí, fijo NO
  if (d.length >= 11 && d.length <= 15) return d;              // largo sin «+»: ya trae indicativo
  return ''; // corto, incompleto o ambiguo → mejor elegir el contacto que escribirle a un extraño
}

// Por qué no se pudo usar el teléfono, en cristiano y accionable (R1.5: estados no felices con
// mensaje útil). '' = el número sirve. PURA.
// ── LA HISTORIA DE PROGRESO DE UN ASESORADO (v522) ───────────────────────────────────
// El PO vende voz a voz y compartiendo el link en historias de Instagram, Facebook y WhatsApp,
// y dice que **lo que más le vende hoy es el resultado visual de las personas que entrenan con
// él**. Medido sobre sus 9 activos el 22-ago: fotos de progreso hay **7 en total, de 3 personas**
// —un «antes y después» de fotos NO tiene material— pero hay **219 récords** y progresiones de
// carga grandes en **8 de 9**. Esta función convierte eso en la historia que él ya cuenta a mano.
//
// 🔴 SE ORDENA POR KILOS GANADOS, NO POR PORCENTAJE. Medido sobre las 4 personas con más
// historial: el porcentaje saca accesorios de peso chico («Pullover 4 → 15 kg, +275%») y el kilo
// saca lo que de verdad impresiona y además es creíble («Prensa de Pierna 40 → 95 kg», Andrea).
// Y el porcentaje NO se muestra: un «+650%» en un post se lee como marketing inflado aunque sea
// verdad, y la credibilidad es justo lo que está vendiendo.
//
// 🔴 MENORES BLOQUEADOS SALVO PERMISO REGISTRADO DEL ACUDIENTE (v573). Publicar en redes el
// nombre y los datos de entrenamiento de un menor no es una decisión de un toque. Sin permiso
// devuelve `{ok:false, razon:'menor'}` y la pantalla lo explica. La frase que este comentario
// tenía desde v522 —«no es que no se pueda con permiso del acudiente, es que la app no lo hace
// fácil por accidente»— describía una puerta que NO EXISTÍA: no había forma de acreditar ese
// permiso, así que el candado era absoluto y la palabra «accidente» sobraba. Ahora la puerta
// existe, y sigue sin ser un toque — ver `showcaseMinorOk`.
const STORY_MIN_SESSIONS = 8;   // por debajo no hay historia que contar, hay un arranque
// v601 — 8, no 3. El PO: «solo se ven 3 ejercicios de 15 mejoras». Con tarjetas de 150 px cabían
// tres; con barras de 92 px caben ocho en el MISMO hueco y se lee mejor, porque una barra dice de
// un golpe lo que tres números obligan a comparar a mano. La fila que se PUBLICA en la web sigue
// recortando a 3 por su cuenta (`showcaseRow`), así que subir esto no toca el contrato del server.
const STORY_TOP_LIFTS = 8;
// 🔴 EL TITULAR EN % ES LA CIFRA MÁS FRÁGIL DE ESTA TARJETA, y por eso no es el máximo.
// Medido el 10-sep-2026 sobre las 11 personas con ≥8 sesiones: el máximo por ejercicio llega a
// **650%** y sale de cargas minúsculas (Nayla, «Extensión en Polea», 2 → 15 kg). Peor: Nayla y
// el propio PO tienen el **volumen por sesión A LA BAJA** (x0,58 y x0,70) mientras su máximo dice
// +650% y +140%. Un titular con el máximo los presentaría mejor de lo que están, que es
// exactamente «el arreglo que mejora el caso bueno y empeora el malo» (v595).
// La MEDIANA sí se sostiene y sigue siendo grande (Luisa 133%, Carla 133%, Valery 200%), y encima
// se puede decir en una frase verdadera: «en la mitad de sus ejercicios subió esto o más».
// Y se dice **CARGA, nunca FUERZA**: pasar de 2 a 15 kg en una polea es sobre todo técnica y
// aprendizaje del movimiento; multiplicar la fuerza por 7,5 no lo sostiene ningún dato nuestro.
const STORY_VOL_MIN_RATIO = 1.0; // con el volumen por sesión a la baja, la tarjeta NO presume en %

// ── EL PERMISO DEL ACUDIENTE PARA PUBLICAR (v573) ────────────────────────────────────
// 🔴 NO SIRVE EL CONSENTIMIENTO DE v565, Y ESA ES LA DECISIÓN DE FONDO. Lo que el acudiente
// acepta al inscribir al menor autoriza TRATAR sus datos y que ENTRENE. Publicar su nombre y
// sus kilos en una página abierta que el coach reparte por WhatsApp e Instagram es OTRA
// finalidad, y la Ley 1581/2012 pide que la autorización sea específica de su finalidad
// (régimen reforzado del art. 7 para menores). Si este candado leyera `consent.acudiente`,
// **cualquier menor inscrito con normalidad quedaría publicable de una** — que es exactamente
// el accidente que el candado vino a evitar. Familia del filtro de lesiones (v424): una regla
// ANCHA también hace daño, y de las dos formas de equivocarse esta es la cara.
//
// 🔒 Por eso vive en SU PROPIO campo, lo registra el coach a mano, y acredita QUIÉN autorizó,
//    CUÁNDO y con qué versión del texto — la misma forma que `consentEvidence`.
// 🔒 Y SE PUEDE RETIRAR (v570: la salida no puede depender de la entrada). Retirar NO borra la
//    prueba —eso destruiría lo único que acredita lo que pasó— sino que la fecha: la evidencia
//    queda, la autorización se acaba. Un consentimiento de publicación es revocable siempre.
// ⚠️ La edad viaja como CONSTANCIA de con qué edad se autorizó, y NO se re-verifica después:
//    corregir una edad no revoca lo que el acudiente autorizó. Quien quiera revocar, revoca.
const SHOWCASE_MINOR_V = 'vitrina-menor-1';
// opts: {autoriza, acudienteNombre, acudienteTel, edad}. null si falta algo — jamás a medias.
function showcaseMinorConsent(opts, version, nowIso) {
  opts = opts || {};
  if (!opts.autoriza) return null;
  // Una autorización de representante sin representante identificable no es una autorización
  // (mismo listón que `consentEvidence`).
  const nombre = String(opts.acudienteNombre || '').trim();
  if (nombre.length < 2) return null;
  const n = Number(opts.edad);
  const edad = (isFinite(n) && n > 0) ? n : null;
  const tel = String(opts.acudienteTel || '').trim();
  return {
    acudiente: tel ? { nombre, tel } : { nombre },
    edad, v: String(version || ''), at: nowIso || new Date().toISOString(),
  };
}
// ¿Hay hoy un permiso VIVO para publicar a este menor? PURA.
function showcaseMinorOk(client) {
  const sc = (client || {}).showcaseConsent;
  if (!sc || typeof sc !== 'object') return false;
  if (sc.retiradoAt) return false;                     // retirado: la prueba queda, el permiso no
  const ac = sc.acudiente || {};
  if (String(ac.nombre || '').trim().length < 2) return false;
  // Sin fecha ni versión no es evidencia de nada, y una evidencia a medias es peor que ninguna.
  return !!(sc.at && sc.v);
}

function clientProgressStory(client, sessions, now) {
  client = client || {};
  const ses = (sessions || []).filter(s => s && s.date);
  const edad = parseInt(client.age);
  // v671 · SIN EDAD NO SE PRESUME ADULTO (auditoría del 25-sep, F2-1). Aquí decía `edad && edad < 18`, y
  // `parseInt('')` es NaN: una ficha sin edad se trataba como ADULTA publicable — la regla de v565 al
  // revés («el defecto por defecto es la rama menos protectora»). Sin edad no se arma: la ficha lo dice
  // y el coach la completa.
  if (!(edad > 0)) return { ok: false, razon: 'sin_edad' };
  if (edad < 18 && !showcaseMinorOk(client)) return { ok: false, razon: 'menor' };
  if (ses.length < STORY_MIN_SESSIONS) return { ok: false, razon: 'pocos_entrenos', entrenos: ses.length, faltan: STORY_MIN_SESSIONS - ses.length };
  const ref = now ? new Date(now) : new Date();
  const ts = ses.map(s => Date.parse(s.date)).filter(t => isFinite(t)).sort((a, b) => a - b);
  if (!ts.length) return { ok: false, razon: 'pocos_entrenos', entrenos: 0, faltan: STORY_MIN_SESSIONS };
  const meses = Math.max(1, Math.round((ref.getTime() - ts[0]) / 86400000 / 30.4));

  // Primer peso registrado de cada ejercicio contra el mayor que llegó a mover.
  const primero = {}, mayor = {};
  // Y el VOLUMEN por sesión (kg × reps), para poder comparar el primer tercio de sus sesiones
  // contra el último: es la única cifra de esta tarjeta que habla del trabajo COMPLETO y no de un
  // ejercicio suelto, y es la que decide si el titular en % se puede presumir o no.
  const ordenadas = ses.slice().sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const vols = [];
  ordenadas.forEach(s => {
    let vol = 0;
    (s.exercises || []).forEach(e => {
      const nom = e && (e.name || e.id); if (!nom) return;
      const kgs = [];
      ((e.sets || e.series) || []).forEach(x => {
        const k = parseFloat(x && (x.kg != null ? x.kg : x.peso));
        if (!isFinite(k) || k <= 0) return;
        kgs.push(k);
        const reps = parseFloat(x && (x.reps != null ? x.reps : x.repes));
        if (isFinite(reps) && reps > 0) vol += k * reps;
      });
      if (!kgs.length) return;
      const mx = Math.max.apply(null, kgs);
      if (primero[nom] == null) primero[nom] = mx;
      mayor[nom] = Math.max(mayor[nom] || 0, mx);
    });
    vols.push(vol);
  });
  // Tercios por número de sesiones, no por fecha: quien entrena a rachas tendría meses vacíos que
  // moverían el corte sin que su trabajo cambiara.
  const tercio = Math.max(1, Math.floor(vols.length / 3));
  const media = a => a.length ? a.reduce((s2, v) => s2 + v, 0) / a.length : 0;
  const volPri = media(vols.slice(0, tercio)), volUlt = media(vols.slice(-tercio));
  const volRatio = (volPri > 0 && volUlt > 0) ? +(volUlt / volPri).toFixed(2) : null;
  const conCarga = Object.keys(primero);
  const subidas = conCarga.map(n => ({
    ejercicio: n, de: primero[n], a: mayor[n],
    gano: +(mayor[n] - primero[n]).toFixed(2),
    // El % viaja POR EJERCICIO, al lado de sus kilos: es lo único que impide que un «+650%»
    // se lea como un levantamiento serio cuando fue de 2 a 15 kg.
    pct: primero[n] > 0 ? Math.round(100 * (mayor[n] / primero[n] - 1)) : null,
  }))
    .filter(x => x.gano > 0)
    // por kilos ganados; a igualdad, el que arrancó más pesado (es el levantamiento más serio).
    // 🔒 NO se ordena por %, a propósito: encabezaría la lista el ejercicio de carga más pequeña.
    .sort((a, b) => (b.gano - a.gano) || (b.de - a.de) || (a.ejercicio < b.ejercicio ? -1 : 1));
  if (!subidas.length) return { ok: false, razon: 'sin_progresion', entrenos: ses.length };

  // La MEDIANA de los % (no el máximo: ver la nota de STORY_VOL_MIN_RATIO).
  const pcts = subidas.map(x => x.pct).filter(p => p != null).sort((a, b) => a - b);
  const mitad = pcts.length ? (pcts.length % 2
    ? pcts[(pcts.length - 1) / 2]
    : Math.round((pcts[pcts.length / 2 - 1] + pcts[pcts.length / 2]) / 2)) : null;

  return {
    ok: true,
    nombre: String(client.name || '').trim().split(/\s+/)[0] || 'Tu asesorado',
    entrenos: ses.length,
    meses,
    subidas: subidas.slice(0, STORY_TOP_LIFTS),
    subieron: subidas.length,
    conCarga: conCarga.length,
    // Cuánto MÁS trabajo mueve por sesión hoy contra sus primeras sesiones (null si no se puede).
    volRatio,
    // 🔒 EL TITULAR EN % SOLO EXISTE SI EL TRABAJO TOTAL NO BAJÓ. Con el volumen a la baja la
    //    tarjeta se queda con el recuento («subió carga en 15 de 22»), que es verdad igual.
    //    Sin dato de volumen NO se calla: la ausencia de una medición no puede volverse silencio
    //    (el detector mudo de v433 al revés) — se exige la baja PROBADA para callar.
    medianaPct: (mitad != null && (volRatio == null || volRatio >= STORY_VOL_MIN_RATIO)) ? mitad : null,
    // 🔴 EL OBJETIVO ES LA LENTE CON QUE SE LEEN LOS NÚMEROS (pedido del PO, 30-ago). Sin él la
    // misma cifra dice cosas opuestas: Nayla ganó 5,5 kg y eso es un ÉXITO porque su objetivo es
    // ganar músculo, pero en una tarjeta sin objetivo un «+5,5 kg» se lee como que engordó. Sale
    // del perfil, no lo teclea nadie: es dato de la app, como el resto de la tarjeta.
    objetivo: normalizeGoal(client.goal),
    // R22 · CÓMO ENTRENÓ (auditoría final del 5-oct). Sin esto, la web no puede decir si los kilos son de
    // alguien con coaching o de alguien solo con la app — y quien lee asume lo segundo.
    plan: showcasePlanOf(client),
  };
}

// ── OBJETIVOS VÁLIDOS ────────────────────────────────────────────────────────────────
// 🔒 ESPEJO del CHECK de `objetivo` en s2_showcase_objetivo.sql y de los <option> de index.html.
// Fuera de la lista devuelve null en vez de reventar: un objetivo raro no debe impedir publicar
// una tarjeta legítima, y mandar al servidor un valor que su CHECK rechaza sería un espejo que
// MIENTE (el insert volvería con «violates check constraint» en la cara del coach).
const SHOWCASE_OBJETIVOS = ['Perder grasa', 'Ganar músculo', 'Recomposición', 'Fuerza', 'Resistencia', 'Salud general'];
function normalizeGoal(goal) {
  // 🔴 EXIGE UNA CADENA DE VERDAD, no algo que se PAREZCA a una al convertirlo. `String(['Fuerza'])`
  // es 'Fuerza': con un `String(...)` por delante, un arreglo de un elemento entraba como objetivo
  // válido — y esto lee de un jsonb público. Lo cazó el caso de control de su propio test.
  if (typeof goal !== 'string') return null;
  const g = goal.trim();
  return SHOWCASE_OBJETIVOS.indexOf(g) >= 0 ? g : null;
}

// ── LA VITRINA PÚBLICA: qué se publica en la página de llegada (v523) ────────────────
// Quien toca el link que el PO comparte en sus historias ve una promesa y CERO pruebas (medido
// contra producción). Estas son las tarjetas que él elige publicar ahí.
//
// 🔒 ESPEJO DE LOS LÍMITES DE `avi_showcase` (supabase/community/s1_showcase.sql). El servidor es
// el candado —tiene CHECKs y un trigger con allow-list— pero su mensaje no se le puede mostrar a
// nadie: «new row violates check constraint» no es un texto para el coach. Aquí se rechaza antes,
// con los MISMOS números. Un espejo que MIENTE es peor que ninguno (o se bloquea sin motivo, o el
// insert vuelve con un error de motor), así que hay un test que lee el `.sql` y falla si se
// desalinean, incluido el CONTEO de checks — una lista solo caza que se quite uno, jamás que se
// AGREGUE uno nuevo sin espejo (lección P2-3).
//
// 🔒 SE CONSTRUYE DESDE `clientProgressStory`, no desde el cliente crudo: así lo que se publica no
// puede traer un campo que la historia no tenga, y el candado de MENORES viaja incluido (una
// historia bloqueada no produce fila).
const SHOWCASE_MAX = 6;            // tope por coach; el mismo que el trigger
const SHOWCASE_NOMBRE_MAX = 24;
const SHOWCASE_EJERCICIO_MAX = 60;
const SHOWCASE_KG_MAX = 1000;
function showcaseRow(story) {
  if (!story || story.ok !== true) return null;
  const nombre = String(story.nombre || '').trim();
  if (!nombre || nombre.length > SHOWCASE_NOMBRE_MAX) return null;
  const ent = parseInt(story.entrenos), mes = parseInt(story.meses);
  const sub = parseInt(story.subieron), con = parseInt(story.conCarga);
  if (!(ent >= 1 && ent <= 2000) || !(mes >= 1 && mes <= 240)) return null;
  if (!(sub >= 1 && sub <= 200) || !(con >= 1 && con <= 200) || sub > con) return null;
  const subidas = (story.subidas || []).slice(0, 3).map(x => ({
    ejercicio: String((x && x.ejercicio) || '').trim().slice(0, SHOWCASE_EJERCICIO_MAX),
    de: +x.de, a: +x.a,
  })).filter(x => x.ejercicio && isFinite(x.de) && isFinite(x.a)
    && x.de > 0 && x.a > x.de && x.a <= SHOWCASE_KG_MAX);
  if (!subidas.length) return null;
  const row = { nombre, entrenos: ent, meses: mes, subidas, subieron: sub, con_carga: con };
  // El objetivo viaja solo si es uno de los válidos. Va aparte y no rompe la fila: las 6 tarjetas
  // ya publicadas nacieron sin él, así que la columna es NULA en el servidor y aquí también.
  const obj = normalizeGoal(story.objetivo);
  if (obj) row.objetivo = obj;
  // R22: el plan viaja solo si es uno de los tres del CHECK (s4_showcase_plan.sql); si no, la columna queda null.
  if (SHOWCASE_PLANES.includes(story.plan)) row.plan = story.plan;
  return row;
}

// ── R22 · CÓMO ENTRENÓ CADA PERSONA (s4_showcase_plan.sql) ─────────────────────────────
// PURA. El NIVEL de la cuenta al publicar, en tres valores que no identifican a nadie: 'gratis' (tier libre),
// 'pro' (tier 'app', o sea AVI PRO sin coach) y 'coach' (todo lo demás: el tier premium y las cuentas que creó el
// coach, que son sus asesorados directos). Presencial o virtual NO se distingue: hoy la app no lo guarda, y
// adivinarlo sería inventar. 🔒 ESPEJO del CHECK de `plan`; un test lee el .sql y falla si se separan.
const SHOWCASE_PLANES = ['gratis', 'pro', 'coach'];
function showcasePlanOf(client) {
  const t = client && client.tier;
  if (t === 'libre') return 'gratis';
  if (t === 'app') return 'pro';
  return 'coach';
}

// ── R22 · CUÁNTA GENTE LLEGA A CADA PASO DEL REGISTRO (s5_signup_funnel.sql) ──────────
// PURA. Hasta hoy no se sabía dónde se iba la gente: 0 cuentas nuevas desde el 30-sep y ninguna forma de separar
// «no llegan» de «llegan y se van en el paso 7». Una fila por paso VISTO, SIN NINGÚN DATO DE LA PERSONA: ni id, ni
// correo, ni nombre — solo el paso, de dónde vino (web o no) y el canal, que es una etiqueta como «ig-bio».
// Pasos: 1-7 = el paso del asistente que se mostró · 8 = creó la cuenta con su correo (falta confirmarlo) ·
// 9 = salió a Google · 10 = la cuenta quedó lista y entró. Así 8 contra 10 dice cuántos se pierden en el correo.
// 🔒 ESPEJO de los CHECK de s5; un test lee el .sql y falla si se separan.
const FUNNEL_PASO_MAX = 10;
function signupFunnelRow(paso, search, canal) {
  const n = Number(paso);
  if (!Number.isInteger(n) || n < 1 || n > FUNNEL_PASO_MAX) return null;
  let origen = 'app';
  try { if (new URLSearchParams(String(search || '')).get('origen') === 'web') origen = 'web'; } catch (e) {}
  const row = { paso: n, origen };
  if (typeof canal === 'string' && CANAL_RE.test(canal)) row.canal = canal;
  return row;
}

// ── UNA TARJETA PUBLICADA ES UN HECHO VIVO, NO UN RECUERDO (v570) ────────────────────
// PURA. `avi_showcase` guarda SOLO el primer nombre, y esa decisión es correcta: es la única
// tabla que se lee sin cuenta, y lo que no está ahí no se puede filtrar. El precio es que una
// tarjeta publicada **no se puede volver a atar a su persona por id** — solo por ese nombre.
// Esta función hace esa atadura, y cuando no puede lo DICE en vez de adivinar.
//
// 🔴 EL DEFECTO QUE LA TRAE (medido el 3-sep en producción). Salomón se registró declarando 28
// años y tiene 15. Con esa edad falsa la app publicó su tarjeta el 29-ago: el candado de menores
// de `clientProgressStory` nunca se activó porque le preguntó a la cifra equivocada. Hasta ahí es
// un dato malo. Lo grave apareció al ir a corregirlo: **el único botón para QUITAR una tarjeta
// vive dentro de la ficha, y solo se dibuja cuando la historia SÍ es publicable**. O sea que
// corregirle la edad a 15 escondía el botón de bajar la tarjeta que esa misma corrección volvía
// ilegal. Y si además se borra a la persona de la lista, no queda ficha ninguna: la tarjeta se
// queda pública para siempre, sin puerta.
//
// 🔒 LA REGLA, y es la lección entera: **poder QUITAR algo no puede depender de que siga
//    cumpliendo los requisitos para PONERLO.** Es la misma clase que el calentamiento fuera del
//    filtro de lesiones (v424) y que el plan ya escrito que no se filtraba por dolor (v550):
//    un candado que cuida la entrada y deja la salida tapiada. La entrada se endurece; la salida
//    se deja SIEMPRE abierta, justo porque las condiciones cambian.
//
// Estados: 'ok' sigue calificando · 'revisar' hoy no se publicaría (+razon) · 'huerfana' ningún
// asesorado se llama así · 'ambigua' dos o más se llaman así y el nombre no alcanza para decidir.
function showcaseFirstName(name) {
  // MISMA derivación que `clientProgressStory` — si se separan, la atadura falla en silencio.
  return String(name || '').trim().split(/\s+/)[0] || '';
}
// 🔴 v691 · DE QUIÉN ES UNA TARJETA: primero por su ATADURA, y solo si no la tiene, por el nombre.
//    Desde v691 cada tarjeta nueva queda atada a su persona en `avi_showcase_dueno` (privada: la
//    tabla pública no cambia) y la app se la trae como `card.dueno`. Sin eso, con dos personas que se
//    llaman igual, la ficha de una mostraba (y dejaba QUITAR) la tarjeta de la otra, y borrar la
//    cuenta de una se llevaba la de la otra. Una tarjeta atada a alguien que ya no está en la lista
//    es huérfana: su dueño se fue, aunque otra persona se llame igual.
// → { estado: 'duena', cliente } · { estado: 'huerfana' } · { estado: 'ambigua', cuantos }
function showcaseOwner(card, clients) {
  const cls = (clients || []).filter(c => c && c.id);
  if (!card) return { estado: 'huerfana' };
  if (card.dueno) {
    const c = cls.find(x => x.id === card.dueno);
    return c ? { estado: 'duena', cliente: c } : { estado: 'huerfana' };
  }
  const norm = (s) => showcaseFirstName(s).toLocaleLowerCase('es');
  const cand = cls.filter(c => norm(c.name) === norm(card.nombre));
  if (!cand.length) return { estado: 'huerfana' };
  // 🔒 DOS PERSONAS CON EL MISMO PRIMER NOMBRE NO SE DESEMPATAN A DEDO. Elegir una sería decidir
  //    sobre la tarjeta equivocada; se muestra el caso y decide quien sí sabe de quién es.
  if (cand.length > 1) return { estado: 'ambigua', cuantos: cand.length };
  return { estado: 'duena', cliente: cand[0] };
}
// La tarjeta de ESTA persona (para su ficha), o null. Una tarjeta ambigua no es de nadie hasta que el
// coach la resuelva desde el Inicio: mostrarla en las dos fichas dejaba quitar la del otro.
function showcaseCardFor(clientId, cards, clients) {
  return (cards || []).filter(Boolean).find(card => {
    const o = showcaseOwner(card, clients);
    return o.estado === 'duena' && o.cliente.id === clientId;
  }) || null;
}
function showcaseAudit(cards, clients, historyByClient, now) {
  const hist = historyByClient || {};
  return (cards || []).filter(Boolean).map(card => {
    const nombre = String(card.nombre || '');
    const base = { id: card.id, nombre };
    const o = showcaseOwner(card, clients);
    if (o.estado === 'huerfana') return Object.assign(base, { estado: 'huerfana' });
    if (o.estado === 'ambigua') return Object.assign(base, { estado: 'ambigua', cuantos: o.cuantos });
    const c = o.cliente;
    const st = clientProgressStory(c, hist[c.id] || [], now);
    if (st && st.ok) return Object.assign(base, { estado: 'ok', clienteId: c.id });
    return Object.assign(base, {
      estado: 'revisar', clienteId: c.id, razon: (st && st.razon) || 'desconocida',
    });
  });
}
// Las que el coach tiene que mirar sí o sí. `ok` no entra: esa está bien donde está.
function showcasePendientes(cards, clients, historyByClient, now) {
  return showcaseAudit(cards, clients, historyByClient, now).filter(x => x.estado !== 'ok');
}

// ── ¿Puede el COACH avisarle a esta persona? (v520) ──────────────────────────────────
// PURA. Medido sobre las 22 fichas reales el 22-ago: **12 no tienen NINGUNA vía** —ni teléfono
// guardado ni notificaciones activas— y la app no se lo decía por ninguna parte. La separación es
// perfecta y vale la pena leerla con cuidado: los 10 alcanzables entrenaron esta semana o acaban
// de darse de alta, y los 12 inalcanzables llevan de 15 a 59 días fríos, o nunca empezaron. Parte
// de eso es que quien se engancha instala la app (y ahí nace la suscripción), así que el push es
// tanto consecuencia como causa; el TELÉFONO no: ese lo captura el coach.
//
// ⚠️ Solo mira el teléfono, y no por descuido: `push_subscriptions` tiene RLS por dueño
// (`push_sel_own`), así que **el coach NO PUEDE leer si su asesorado tiene notificaciones
// activas**. El teléfono es la única vía que él controla y la única que puede arreglar.
// Por eso la pregunta que responde esta función es «¿puedo escribirle YO?», no «¿le llega algo?».
function coachCanReach(client) {
  return !!waPhone(client && client.phone);
}

// ── ¿QUÉ DÍAS ENTRENA ESTA PERSONA? (v551) ───────────────────────────────────────────
// PURA. Una sola derivación para las TRES bocas que la necesitaban: los dos caminos de login
// que registran el push y la edge `daily-notifs`, que hasta hoy leía una COPIA congelada.
//
// 🔴 EL DEFECTO QUE LA TRAE (medido el 29-ago en producción): los días de entreno viajaban
// GUARDADOS en la fila de `push_subscriptions`, o sea una copia por APARATO de un hecho que es
// de la PERSONA. Esa copia solo se reescribe cuando el navegador cambia de endpoint — y cuando
// cambia, la fila vieja queda HUÉRFANA: ningún aparato la vuelve a tocar nunca, pero la ronda
// diaria le sigue enviando. Nadia Mejía tenía la fila del 7-ago con
// `["Lunes","Lunes","Martes"]` y la de hoy con su plan real de 4 días: **el jueves 28-ago recibió
// los dos avisos de la tarde, uno diciéndole que hoy entrenaba y otro que hoy descansaba**
// (verificado en los logs de la edge: mismo client_id, mismo turno, «(entreno) ✅» y
// «(descanso) ✅» con 14 segundos de diferencia).
// La misma puerta se abre sin duplicados: si el coach le cambia el plan a alguien y esa persona
// no vuelve a cambiar de endpoint, sus avisos siguen los días VIEJOS para siempre.
//
// La copia por aparato NO se borra: sigue siendo el respaldo para quien todavía no tiene plan
// (`days:[]`), y es lo que la edge usa cuando la persona no tiene rutinas.
function pushPlanFromRoutines(routines) {
  const rs = Array.isArray(routines) ? routines : [];
  const days = [], shift = {};
  rs.forEach(r => {
    const d = r && r.day;
    if (!d || d === 'Libre') return;
    if (days.indexOf(d) < 0) days.push(d);   // dos rutinas el mismo día no son dos días
    if (r.shift && !shift[d]) shift[d] = r.shift;
  });
  return { days, shift };
}

function waPhoneNote(raw) {
  const s = String(raw == null ? '' : raw).trim();
  if (!s) return 'No tienes su teléfono guardado.';
  if (waPhone(s)) return '';
  const d = s.replace(/\D/g, '');
  if (d.length === 10 || (d.length === 12 && d.slice(0, 2) === '57')) return 'Ese número parece un fijo, no un celular.';
  if (d.length < 10) return 'Ese teléfono está incompleto.';
  return 'No reconozco ese número. Si es de otro país, guárdalo con indicativo (+1, +34…).';
}

// ══════════ v659 · EL PIE DE LAS IMÁGENES QUE SE COMPARTEN ══════════
// Pedido del PO: que la imagen del cierre del entreno y la de los logros lleven el enlace de la
// WEB. Medido antes de tocar: el sitio del coach (`ax_site`) está VACÍO en producción, así que
// esas tres tarjetas salían SIN ningún enlace — quien las veía en una historia no tenía a dónde ir.
// Regla: manda el sitio propio del coach si lo configuró; si no, la web de AVI.
// Va sin `https://` porque es un pie para LEER, no para tocar (el enlace tocable viaja aparte,
// como texto del compartir).
const AVI_WEB_HOST = 'avientrena.com';
function shareSiteLabel(site) {
  const s = String(site == null ? '' : site).trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return s || AVI_WEB_HOST;
}

// ══════════ v662 · QUÉ SE LLEVA EL TELÉFONO AL MUDARSE A app.avientrena.com ══════════
// v658 se llevaba SOLO la sesión y las claves `ax_*` de hasta 4.000 caracteres. Revisado el 23-sep,
// antes de encender la mudanza, eso dejaba atrás tres cosas que solo viven en el teléfono:
//   · el ENTRENO A MEDIAS (`done_`, `log_`, `session_id_`…): quien reabre la app entre series
//     saltaba y encontraba sus series sin marcar — y con otra `session_id`, un segundo registro;
//   · las marcas de «ya lo vi» sin prefijo `ax_` (`apex_ob_done_<id>` es la bienvenida de 3
//     pantallas): a TODOS los asesorados les volvía a salir la bienvenida al llegar;
//   · la cola del coach (`ax_cwq_*`) si pesaba más de 4.000 caracteres: se descartaba en silencio.
// La regla nueva se invierte: viaja TODO menos los respaldos grandes que la nube ya tiene.
//   · IMPRESCINDIBLE (la sesión y el entreno en curso): viaja entero; si no cabe, NO se muda
//     (`ok:false`) — jamás se deja atrás en silencio.
//   · NUNCA viaja ni se acepta al llegar (`mudanzaKeyAllowed`):
//       - los respaldos grandes (`ax_udcache_`, `ax_coachcache_`, `ax_bccache`): el hogar nuevo los baja;
//       - lo que ESCRIBE en la nube al arrancar: las colas del coach (`ax_cwq_`, `ax_coachpending_`),
//         la bandera de «sin confirmar» (`ax_udirty_`) y la base de la fusión (`ax_udbase_`). Para
//         saltar tienen que estar vacías (`_mvHasPending`), así que no hace falta llevarlas; y la
//         llegada lee lo que venga en un ENLACE — quien fabrique uno no puede plantarle al coach
//         una cola que su app subiría con sus permisos.
//   · lo demás viaja si mide ≤ MV_ITEM_MAX y cabe en MV_TOTAL_MAX, de menor a mayor (determinista):
//     lo que se queda afuera es grande y, por eso mismo, es de lo que la nube tiene copia.
// El tope total existe porque todo viaja en el `#` de la dirección.
const MV_ITEM_MAX = 4000;
const MV_TOTAL_MAX = 100000;
// v681: `barra_` (la barra elegida del día, por ejercicio) viaja como `lastre_`: es del entreno a medias.
const MV_MUST_RE = /^(avi_auth$|done_|log_|lastre_|barra_|salto_|exid_|drop_|wshow_|wu_|wuopen_|session_date_|session_id_|work_|mood_|moodalert_)/;
const MV_SKIP_RE = /^(ax_udcache_|ax_coachcache_|ax_bccache$|ax_cwq_|ax_coachpending_|ax_udirty_|ax_udbase_)/;
// La MISMA regla del lado que envía y del que recibe (una sola definición).
function mudanzaKeyAllowed(k) {
  return typeof k === 'string' && k.length > 0 && !MV_SKIP_RE.test(k);
}
// v670 · ¿Qué suscripciones de avisos de ESTA persona sobran cuando los activa en el hogar nuevo? PURA.
// El permiso de avisos es POR DIRECCIÓN: quien se muda y los reactiva estrena una suscripción, y la de
// github.io SIGUE VIVA (su service worker no muere) — cada aviso le llega DOS veces. v662 lo intentó
// retirando «el endpoint anterior de este aparato», leído de `apex_push:<id>` en el localStorage, y
// medido el 25-sep NO FUNCIONÓ NUNCA: en 24 h de logs hubo cero DELETE, con tres personas (el PO
// incluido) recibiendo todo doble. Ese dato solo viaja en la PRIMERA llegada, y quien entró directo a
// la dirección nueva antes de saltar (el PO, probándola el 22-sep) nunca lo recibe.
// Ahora cada suscripción lleva el ORIGEN que la creó (`subscription.origin`), y en el hogar nuevo sobran
// las de esta persona que no son de aquí: las de la dirección vieja y las de antes de marcar el origen.
// 🔒 La del aparato que está activando no se toca jamás, venga marcada como venga.
// 🔒 Una fila ilegible tampoco: no saber qué es no autoriza a borrarla.
// ⚠️ Lo de antes de marcar el origen puede ser OTRO aparato ya mudado: pierde sus avisos hasta que se
//    vuelva a abrir allí (se re-suscribe solo, `ensureClientPush`), y desde entonces queda marcado.
function pushRowsToRetire(rows, homeOrigin, currentEndpoint) {
  if (!Array.isArray(rows) || !homeOrigin || !currentEndpoint) return [];
  return rows.filter(r => {
    const s = r && r.subscription;
    if (!r || r.id == null || !s || typeof s !== 'object' || typeof s.endpoint !== 'string') return false;
    if (s.endpoint === currentEndpoint) return false;
    return s.origin !== homeOrigin;
  }).map(r => r.id);
}
// v669 · ¿Esta llegada viene de verdad del SALTO de la dirección vieja? PURA.
// La sesión viaja en el `#` de la dirección y ese formato está en un repo público: cualquiera con
// cuenta puede armar un enlace con SU sesión adentro. Abierto por alguien que nunca había entrado al
// hogar nuevo, lo dejaba DENTRO DE LA CUENTA AJENA — y lo que esa persona registrara después (su
// peso, sus fotos, sus mensajes) le llegaba al que armó el enlace. Fijación de sesión: auditoría del
// 25-sep, hallazgo F1-1, reproducido en local.
// El salto legítimo lo hace `location.replace` DESDE el origen viejo, así que el navegador pone ese
// origen en `document.referrer`: GitHub Pages no manda Referrer-Policy (medido el 25-sep), así que
// vale la del navegador, que entre orígenes distintos deja el ORIGEN. Un enlace pegado en WhatsApp o
// en otra página llega sin referrer o con el de esa página — y en `kronos-apex.github.io` solo
// publica el PO.
// Se compara el HOST EXACTO: `kronos-apex.github.io.evil.test` u `otro.github.io` no pasan.
function mudanzaReferrerOk(referrer, oldHosts) {
  if (typeof referrer !== 'string' || !referrer || !Array.isArray(oldHosts)) return false;
  let u;
  try { u = new URL(referrer); } catch (_e) { return false; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  return oldHosts.indexOf(u.host) >= 0;
}
function mudanzaPick(entries) {
  const must = [], opt = [];
  for (const e of (Array.isArray(entries) ? entries : [])) {
    if (!Array.isArray(e)) continue;
    const k = e[0], v = e[1];
    if (v == null || !mudanzaKeyAllowed(k)) continue;
    (MV_MUST_RE.test(k) ? must : opt).push([k, String(v)]);
  }
  const carry = {}; let total = 0;
  for (const [k, v] of must) { carry[k] = v; total += k.length + v.length; }
  if (total > MV_TOTAL_MAX) return { ok: false, reason: 'imprescindible_no_cabe', carry: {}, dejados: [] };
  const dejados = [];
  opt.sort((a, b) => (a[1].length - b[1].length) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  for (const [k, v] of opt) {
    const peso = k.length + v.length;
    if (v.length > MV_ITEM_MAX || total + peso > MV_TOTAL_MAX) { dejados.push(k); continue; }
    carry[k] = v; total += peso;
  }
  return { ok: true, carry, dejados };
}
// ¿Quedó trabajo del COACH sin subir? La cola de escrituras (v588) y las altas sin red (junio)
// viven en localStorage; mudarse con algo ahí es arriesgar lo que escribió. Ante un valor que no
// se entiende, se responde «sí, hay algo» (no mudarse es el lado seguro).
function mudanzaQueuePending(entries) {
  for (const e of (Array.isArray(entries) ? entries : [])) {
    if (!Array.isArray(e) || typeof e[0] !== 'string' || !/^(ax_cwq_|ax_coachpending_)/.test(e[0])) continue;
    const v = e[1];
    if (v == null || v === '') continue;
    try {
      const x = JSON.parse(v);
      if (Array.isArray(x) ? x.length > 0 : (x && typeof x === 'object' ? Object.keys(x).length > 0 : !!x)) return true;
    } catch (_e) { return true; }
  }
  return false;
}

// ── Exportación dual: navegador (global) + Node (module.exports) ──
// ── EL CANAL POR EL QUE LLEGÓ (v699, 3-oct-2026) ─────────────────────────────────────────────────────
// Pedido del PO: medir qué canal (Instagram, TikTok, el estado de WhatsApp, una recomendación…) trae a
// quien se registra. La web pone `?canal=<etiqueta>` en el enlace a la app (avi-web `lib/canales.ts`); la
// app lo guarda al LLEGAR (`ax_canal`, inline en index.html, antes de los módulos: el retorno de Google
// pierde la dirección) y lo pasa al perfil al crear la cuenta (`_provisionFreeClient`).
// 🔒 La etiqueta es un SLUG cerrado por forma, no una lista: la web puede estrenar un canal sin publicar
//    una versión de la app, y nada que venga de la dirección entra al perfil si no cumple la forma.
// 🔒 Caduca: quien llegó por Instagram hace dos meses y se registra hoy no cuenta como Instagram.
// 🔒 Sin canal y con `?origen=web` → 'web' (vino por la web pero no por un enlace de canal); sin nada → null
//    (llegó directo a la app: un enlace del coach, el ícono instalado…). «No sé» nunca se rellena.
const CANAL_RE = /^[a-z0-9][a-z0-9-]{1,23}$/;
const CANAL_TTL_DIAS = 30;
const CANAL_LABELS = {
  'ig-bio': 'Instagram (enlace de la bio)', 'ig-historia': 'Instagram (historia)',
  'ig-publicacion': 'Instagram (publicación)', 'tiktok': 'TikTok', 'facebook': 'Facebook',
  'wa-estado': 'estado de WhatsApp', 'wa-perfil': 'perfil de WhatsApp', 'google': 'Google',
  'qr': 'código QR', 'referido': 'recomendación de un cliente', 'web': 'la web (sin canal)',
};
function canalFromSearch(search) {
  try {
    const q = new URLSearchParams(search || '');
    const c = q.get('canal');
    if (c && CANAL_RE.test(c)) return c;
    return q.get('origen') === 'web' ? 'web' : null;
  } catch (e) { return null; }
}
// Lo guardado al llegar → lo que entra al perfil, o null si no sirve (forma inválida, fecha ilegible o vencida).
function canalRecord(raw, now) {
  if (!raw || typeof raw !== 'object' || typeof raw.c !== 'string' || !CANAL_RE.test(raw.c)) return null;
  const t = Date.parse(raw.at);
  if (!raw.at || isNaN(t)) return null;
  const ahora = (now instanceof Date) ? now.getTime() : Number(now);
  if (!(ahora >= t) || ahora - t > CANAL_TTL_DIAS * 864e5) return null;
  return { c: raw.c, at: new Date(t).toISOString() };
}
function canalLabel(c) {
  if (!c || typeof c !== 'string' || !CANAL_RE.test(c)) return '';
  return CANAL_LABELS[c] || c;
}

// ── SONIDO DEL ENTRENO (v703, 9-oct-2026) ─────────────────────────────────────────────────────────────
// Pedido de los asesorados (por el PO): poder cambiar el tono o dejar la app en silencio o solo vibración.
// Medido antes: los avisos del descanso y de los ejercicios por tiempo eran SIEMPRE tres pitidos de onda
// cuadrada fuertes + vibración, sin ningún ajuste; y en Android salen por el volumen MULTIMEDIA, así que
// poner el teléfono en silencio NO los apaga (lo más probable detrás de la queja).
// El PO eligió dejar los 11 tonos de la página de prueba que escuchó el 9-oct-2026
// y que cada persona elija. Todo se SINTETIZA (Web Audio): sin archivos, funciona sin internet.
// 🔒 El ajuste es POR TELÉFONO (`ax_sound`, como el tamaño de letra): NO va en SB_KEYS.
// 🔒 «Clásico» es el de siempre, nota por nota: quien no toque nada oye exactamente lo mismo que antes.
// Aquí solo viven los DATOS (qué notas) y las reglas; quien suena es `_sndPlay` en app-4.
const SOUND_MODES = [
  { id: 'sonido', nombre: 'Sonido y vibración' },
  { id: 'vibracion', nombre: 'Solo vibración' },
  { id: 'silencio', nombre: 'Silencio' },
];
const SOUND_DEFAULT = { mode: 'sonido', tone: 'clasico' };
// Una campana o un gong son varias notas a la vez (parciales inarmónicos que caen a ritmos distintos).
function _sndGolpe(f, at, d, parciales, v) {
  return parciales.map(([r, g]) => ({ f: f * r, at, d: d * (r > 2 ? 0.85 : 1), v: v * g }));
}
// Nota: { f (Hz), at (s desde el inicio), d (s), v (0-1), tipo: 'sine'|'square', env: 'exp'|'lin'|'hold',
//   ataque (s), fFin+barrido (barrido de frecuencia), trino+prof (vibrato), crudo (sin compresor) }.
// Ruido (golpe del tambor): { ruido: true, at, d, v }.
const SOUND_TONES = [
  { id: 'clasico', nombre: 'Clásico', tag: 'El de siempre',
    // Copia EXACTA de playRestTick/playRestEndBeep hasta v702 (onda cuadrada, subida de 5-10 ms y caída
    // lineal), conectada directo al parlante como antes (`crudo`).
    cuenta: [{ tipo: 'square', f: 660, at: 0, d: 0.12, v: 0.7, env: 'lin', ataque: 0.005, crudo: true }],
    fin: [[660, 0, 0.15], [880, 0.2, 0.15], [1100, 0.4, 0.35]].map(([f, at, d]) =>
      ({ tipo: 'square', f, at, d, v: 0.9, env: 'lin', ataque: 0.01, crudo: true })) },
  { id: 'suave', nombre: 'Suave', tag: 'Para casa',
    cuenta: [{ f: 587, at: 0, d: 0.18, v: 0.3 }],
    fin: [{ f: 587, at: 0, d: 0.6, v: 0.45, ataque: 0.02 }, { f: 784, at: 0.22, d: 0.9, v: 0.45, ataque: 0.02 }] },
  { id: 'campana', nombre: 'Campana', tag: 'Para casa',
    cuenta: _sndGolpe(1320, 0, 0.3, [[1, 0.6], [2.76, 0.2]], 0.4),
    fin: _sndGolpe(880, 0, 2.0, [[1, 0.6], [2.76, 0.28], [5.4, 0.14], [8.93, 0.07]], 0.75) },
  { id: 'boxeo', nombre: 'Campana de boxeo', tag: 'Se oye con música',
    cuenta: _sndGolpe(1500, 0, 0.18, [[1, 0.6], [1.47, 0.3], [2.09, 0.18]], 0.5),
    fin: [0, 0.2, 0.4].flatMap(at => _sndGolpe(1500, at, 0.7, [[1, 0.6], [1.47, 0.32], [2.09, 0.2], [2.56, 0.12]], 0.7)) },
  { id: 'silbato', nombre: 'Silbato', tag: 'Se oye con música',
    cuenta: [{ f: 2600, at: 0, d: 0.09, v: 0.25, trino: 28, prof: 90, env: 'hold' }],
    fin: [{ f: 2700, at: 0, d: 0.3, v: 0.35, trino: 28, prof: 130, env: 'hold' },
          { f: 2700, at: 0.4, d: 0.65, v: 0.35, trino: 28, prof: 130, env: 'hold' }] },
  { id: 'marimba', nombre: 'Marimba', tag: 'Para casa',
    cuenta: [{ f: 784, at: 0, d: 0.2, v: 0.45 }, { f: 3136, at: 0, d: 0.05, v: 0.08 }],
    fin: [523, 659, 784, 1047].flatMap((f, i) => [{ f, at: i * 0.11, d: 0.5, v: 0.5 }, { f: f * 4, at: i * 0.11, d: 0.06, v: 0.08 }]) },
  { id: 'arcade', nombre: 'Arcade', tag: 'Divertido',
    cuenta: [{ tipo: 'square', f: 880, at: 0, d: 0.05, v: 0.25, env: 'hold' }],
    fin: [523, 659, 784, 1047, 1319].map((f, i) => ({ tipo: 'square', f, at: i * 0.07, d: 0.07, v: 0.3, env: 'hold' }))
      .concat([{ tipo: 'square', f: 1568, at: 0.38, d: 0.28, v: 0.3, env: 'hold' }]) },
  { id: 'reloj', nombre: 'Reloj digital', tag: 'Se oye con música',
    cuenta: [{ tipo: 'square', f: 2050, at: 0, d: 0.06, v: 0.22, env: 'hold' }],
    fin: [0, 0.13, 0.45, 0.58].map(at => ({ tipo: 'square', f: 2050, at, d: 0.08, v: 0.28, env: 'hold' })) },
  { id: 'gong', nombre: 'Gong', tag: 'Para casa',
    cuenta: _sndGolpe(392, 0, 0.35, [[1, 0.6], [2.24, 0.2]], 0.5),
    fin: _sndGolpe(196, 0, 3.0, [[1, 0.55], [1.5, 0.25], [2.24, 0.2], [2.9, 0.12], [4.1, 0.06]], 0.85) },
  { id: 'burbuja', nombre: 'Burbuja', tag: 'Discreto',
    cuenta: [{ f: 500, fFin: 1100, barrido: 0.05, at: 0, d: 0.09, v: 0.35 }],
    fin: [{ f: 400, fFin: 1200, barrido: 0.06, at: 0, d: 0.14, v: 0.5 }, { f: 500, fFin: 1500, barrido: 0.06, at: 0.18, d: 0.18, v: 0.5 }] },
  { id: 'tambor', nombre: 'Tambor', tag: 'Discreto',
    cuenta: [{ f: 160, fFin: 60, barrido: 0.12, at: 0, d: 0.16, v: 0.8 }],
    fin: [0, 0.18, 0.36].flatMap((at, i) => [{ f: 170, fFin: 55, barrido: 0.15, at, d: i === 2 ? 0.45 : 0.2, v: 0.9 }, { ruido: true, at, d: 0.03, v: 0.25 }]) },
];
const SOUND_TONE_IDS = SOUND_TONES.map(t => t.id);
// Lo guardado en el teléfono → un ajuste válido. Lo que no se reconoce cae al de siempre, nunca a silencio:
// quedarse mudo sin haberlo pedido es peor que el pitido (el descanso se pasaría sin aviso).
function soundPrefNormalize(raw) {
  const r = (raw && typeof raw === 'object') ? raw : {};
  const mode = SOUND_MODES.some(m => m.id === r.mode) ? r.mode : SOUND_DEFAULT.mode;
  const tone = SOUND_TONE_IDS.includes(r.tone) ? r.tone : SOUND_DEFAULT.tone;
  const out = { mode, tone };
  if (mode === 'silencio' && (r.prev === 'sonido' || r.prev === 'vibracion')) out.prev = r.prev;
  return out;
}
// El botón de la pantalla del descanso: silencia, y al volver a tocarlo devuelve el modo que había
// (no siempre «sonido»: quien usa «solo vibración» vuelve a vibración).
function soundToggleMute(pref) {
  const p = soundPrefNormalize(pref);
  if (p.mode === 'silencio') return { mode: p.prev || SOUND_DEFAULT.mode, tone: p.tone };
  return { mode: 'silencio', tone: p.tone, prev: p.mode };
}
// Cambiar el modo desde el Perfil. Elegir «Silencio» recuerda el modo de antes, igual que el
// botón del descanso: quien usa solo vibración y silencia, al volver no tiene que oír pitidos.
function soundWithMode(pref, mode) {
  const p = soundPrefNormalize(pref);
  if (mode === 'silencio') return soundPrefNormalize({ mode, tone: p.tone, prev: p.mode === 'silencio' ? p.prev : p.mode });
  return soundPrefNormalize({ mode, tone: p.tone });
}
function soundShouldPlay(pref) { return soundPrefNormalize(pref).mode === 'sonido'; }
function soundShouldVibrate(pref) { return soundPrefNormalize(pref).mode !== 'silencio'; }
// Las notas de un tono para una fase ('cuenta' = cada segundo de los últimos 5; 'fin' = terminó).
function soundToneNotes(id, fase) {
  const t = SOUND_TONES.find(x => x.id === id) || SOUND_TONES[0];
  return (fase === 'cuenta' ? t.cuenta : t.fin).map(n => Object.assign({}, n));
}
// Cuánto dura una fase (la última nota en apagarse). La cuenta suena una vez por segundo: si durara más,
// un aviso se montaría sobre el siguiente.
function soundToneLength(id, fase) {
  return soundToneNotes(id, fase).reduce((m, n) => Math.max(m, (n.at || 0) + n.d), 0);
}

// ── AJUSTES (v704, 10-oct-2026) ────────────────────────────────────────────────────────────────────
// Pedido del PO: *«organices todo lo que tiene que ver con ajustes en ajustes… como una app de
// verdad»*. Referencias (Apple, Android, Hevy, Strava, Fitia, MyFitnessPal, TrainHeroic, Fitsly,
// WhatsApp): el Perfil es quién eres y cómo vas; Ajustes, una lista corta y agrupada donde CADA FILA
// MUESTRA SU VALOR ACTUAL. Estas funciones dan ese valor; la pantalla solo lo pinta.
const THEME_LABEL = { light: 'Claro', dark: 'Oscuro', auto: 'Automático' };
const FS_LABEL = { normal: 'Normal', lg: 'Grande', xl: 'Muy grande' };
// Lo que dice la fila «Sonido del entreno». En solo vibración el tono no suena, así que no se nombra.
function soundSummary(pref) {
  const p = soundPrefNormalize(pref);
  if (p.mode === 'silencio') return 'En silencio';
  if (p.mode === 'vibracion') return 'Solo vibración';
  return (SOUND_TONES.find(t => t.id === p.tone) || SOUND_TONES[0]).nombre;
}
// La fila «Mi plan»: el nombre que usa la venta (AVI FREE · AVI PRO · con coach) y, si aplica, la
// fecha. 🔒 Sin montos (decisión del PO del 25-ago para todo lo que habla de plata con el asesorado).
// El estado lo decide MS.getStatus, la misma regla de las bandas de «Hoy»: dos cuentas de «cuándo
// vence» acabarían diciendo cosas distintas en dos pantallas.
const SETTINGS_PLAN_NAME = { libre: 'AVI FREE', app: 'AVI PRO', coach: 'Plan con coach' };
function _settingsDueDate(client) {
  const pays = (client && client.payments) || [];
  if (!pays.length) return null;
  const last = pays.reduce((a, b) => new Date(a.dueDate) > new Date(b.dueDate) ? a : b);
  const raw = String(last.dueDate || '');
  // «2026-11-02» a secas es medianoche UTC = el día ANTERIOR en Colombia: se arma en hora local.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  const t = Date.parse(raw);
  return isFinite(t) ? new Date(t) : null;
}
function settingsPlanSummary(client, now) {
  if (!client) return null;
  const plan = clientPlan(client);
  const nombre = SETTINGS_PLAN_NAME[plan];
  if (plan === 'libre') return { nombre, detalle: '' };
  const st = MS.getStatus(client, now);
  let detalle = '';
  if (st === 'trial') detalle = 'gratis hasta el ' + proTrialEndLabel(client);
  else if (st === 'courtesy') detalle = 'sin costo';
  else if (st === 'inactive') detalle = 'en pausa';
  else if (st === 'grace') detalle = 'venció';
  // Pasada la gracia ya no tiene lo pagado: entra en AVI FREE (v564, `premiumLocked`). La fila dice
  // en qué plan está HOY y cuál venció (QA Lucas: gracia y vencido se leían igual).
  else if (st === 'overdue') return { nombre: SETTINGS_PLAN_NAME.libre, detalle: (plan === 'coach' ? 'tu plan con coach' : 'tu ' + nombre) + ' venció' };
  else if (st === 'active' || st === 'expiring') {
    const d = _settingsDueDate(client);
    if (d) detalle = 'vence el ' + d.getDate() + ' de ' + SHARE_MESES[d.getMonth()];
  }
  return { nombre, detalle };
}

// ── LA FICHA DEL ASESORADO EN PESTAÑAS (v707, lote 2 del estudio de organización) ──────────────
// Decisión del PO (11-oct-2026, «dale con las tres»): la ficha pasa de una columna de 13 bloques
// —medida con cuatro asesorados reales: de 4.660 a 5.759 px, entre 5,8 y 7,2 pantallas— a cinco
// pestañas. El Resumen responde lo que el coach mira primero: cómo va la semana, cómo está su plan y
// qué tiene que revisar; y cada «para revisar» dice en qué pestaña se resuelve.
const DETAIL_TABS = ['resumen', 'entreno', 'comida', 'cuerpo', 'pagos', 'compras'];   // v756 (c): Compras = lo que ha comprado en la tienda (Pagos queda solo con la membresía)
function detailTabValid(t) { return DETAIL_TABS.indexOf(t) >= 0 ? t : 'resumen'; }
// PURA. `flags` trae lo que los renderizadores YA decidieron mostrar y aquí no se puede recalcular
// sin duplicar su regla (el plan de choque, la revisión del plan de comida): una segunda cuenta de
// «hay algo que revisar» acabaría diciendo otra cosa que la tarjeta de al lado. Lo que sí es puro
// (la descarga vencida, el cambio de nivel, el estado del plan) se deriva aquí, de la MISMA función
// que usan sus pantallas.
function detailSummary(client, sessions, now, flags) {
  const c = client || {};
  const f = flags || {};
  const nowTs = now != null ? new Date(now).getTime() : Date.now();
  const ses = Array.isArray(sessions) ? sessions : [];
  const pd = planDays(c);
  // Lo que se MUESTRA es «N de los días de su plan» (la regla de la racha: la meta que se enseña es
  // el plan, no el umbral topado de la racha).
  const ws = weekStreak(ses, planDays(c), nowTs);
  // Días de CALENDARIO (QA Julián): quien entrenó anoche a las 8 p. m. y se mira hoy a las 10 a. m.
  // entrenó «ayer», no «hoy» — `daysSinceLastSession` cuenta horas transcurridas.
  let lastTs = 0;
  ses.forEach(s => { const t = new Date(s && s.date).getTime(); if (t > lastTs) lastTs = t; });
  const dias = lastTs ? Math.round((localDayStart(nowTs) - localDayStart(lastTs)) / 86400000) : Infinity;
  const ultimo = !isFinite(dias) ? 'todavía no ha entrenado'
    : dias <= 0 ? 'hoy' : dias === 1 ? 'ayer' : 'hace ' + dias + ' días';
  // Quien entrena MÁS que su plan no lee «5 de 4 días» (lo cazó mirar la ficha con datos reales).
  const h = ws.thisWeekDays;
  const titulo = h >= pd ? h + (h === 1 ? ' día' : ' días') + ' · cumplió' : h + ' de ' + pd + ' días';
  const semana = { hechos: h, plan: pd, ultimo, titulo };
  const revisar = [];
  // Un lead caliente va PRIMERO: antes de v707 su aviso era lo primero de la ficha (QA Lucas).
  if (f.lead) revisar.push({ tab: 'pagos', tipo: 'lead', texto: 'Pidió un coach: súbelo a Premium + Coach cuando confirmes el pago' });
  if (f.choque) revisar.push({ tab: 'entreno', tipo: 'choque', texto: 'Tiene ejercicios estancados: hay un plan para destrabarlos' });
  const dl = deloadState(c, nowTs);
  if (dl && dl.over) revisar.push({ tab: 'entreno', tipo: 'descarga', texto: 'Su semana de descarga ya terminó: devuélvelo a su plan normal' });
  const lh = c.levelHealed && Array.isArray(c.levelHealed.cambios) ? c.levelHealed.cambios.length : 0;
  if (lh) revisar.push({ tab: 'entreno', tipo: 'nivel', texto: 'La app cambió ' + (lh === 1 ? 'un ejercicio' : lh + ' ejercicios') + ' de su plan por su nivel' });
  // `comida` es el CASO que pintó la tarjeta de revisión (v707): el Resumen dice lo mismo que ella —un
  // «su plan tiene algo que revisar» de quien no tiene plan sería falso (lo cazó el control del harness).
  if (f.comida) {
    const TXT = { sin_plan: 'No tiene plan de alimentación', sin_datos: 'Faltan datos para calcularle el plan de comida' };
    revisar.push({ tab: 'comida', tipo: 'comida', texto: TXT[f.comida] || 'Su plan de comida tiene algo que revisar' });
  }
  // El plan: el coach consigo mismo no se cobra (no hay tarjeta). La cuenta de días es la MISMA de
  // `MS.getStatus` —si no, el Resumen diría «vence en 3 días» el día que la etiqueta ya dice otra cosa.
  let plan = null;
  if (!isSelfClient(c)) {
    const st = MS.getStatus(c, nowTs);
    const pays = (c.payments || []).filter(p => p && p.dueDate);
    const due = _settingsDueDate(c);
    const fecha = due ? due.getDate() + ' de ' + SHARE_MESES[due.getMonth()] : '';
    let restan = null;
    if (pays.length) {
      const last = pays.reduce((a, b) => new Date(a.dueDate) > new Date(b.dueDate) ? a : b);
      restan = Math.ceil((new Date(last.dueDate) - nowTs) / 86400000);
    }
    const enDias = n => n === 0 ? 'hoy' : n === 1 ? 'mañana' : 'en ' + n + ' días';
    const hace = n => n === 1 ? 'hace 1 día' : 'hace ' + n + ' días';
    let etiqueta = MS.badge(st).label, detalle = '';
    if (clientPlan(c) === 'libre') { etiqueta = 'AVI FREE'; detalle = 'sin plan pagado'; }
    else if (st === 'trial') detalle = 'mes de AVI PRO gratis hasta el ' + proTrialEndLabel(c);
    else if (st === 'courtesy') detalle = 'no se le cobra';
    else if (st === 'inactive') detalle = 'en pausa';
    else if (st === 'pending') detalle = 'todavía no tiene pagos';
    else if (st === 'active' || st === 'expiring') detalle = (fecha ? 'vence el ' + fecha + ' · ' : 'vence ') + enDias(Math.max(0, restan));
    else if (st === 'grace' || st === 'overdue') detalle = 'venció ' + hace(Math.max(1, -restan)) + (st === 'overdue' ? ' · está en AVI FREE' : '');
    plan = { estado: st, etiqueta, detalle };
    if (clientPlan(c) !== 'libre') {
      if (st === 'expiring') revisar.push({ tab: 'pagos', tipo: 'plan', texto: 'Su plan vence ' + enDias(Math.max(0, restan)) });
      else if (st === 'grace') revisar.push({ tab: 'pagos', tipo: 'plan', texto: 'Su plan venció ' + hace(Math.max(1, -restan)) + ': está por renovar' });
      else if (st === 'overdue') revisar.push({ tab: 'pagos', tipo: 'plan', texto: 'Su plan venció ' + hace(Math.max(1, -restan)) + ': volvió a AVI FREE' });
    }
  }
  const marcas = {};
  revisar.forEach(r => { marcas[r.tab] = true; });
  return { semana, plan, revisar, marcas };
}
// ── EL PERFIL EN FILAS (v708, lote 3 del estudio de organización) ──────────────────────────────────
// Decisión del PO (11-oct-2026): el Perfil del asesorado medía 4,3 pantallas con el plan de comida y el
// seguimiento completos dentro. Pasa a cabecera + seis filas —como Ajustes (v704)—; cada fila dice su dato y
// abre su pantalla. PURA: la vista le pasa lo que ya contó con los lectores de siempre (vivas, sin lápidas).
const PROFILE_SECS = ['datos', 'records', 'comida', 'peso', 'medidas', 'fotos'];
// Lo que dice una fila con candado sale de la MISMA regla que el candado de su tarjeta (`planLockExit`):
// la fila y lo que abre no se pueden contradecir.
const PROFILE_LOCK_TXT = { 'renovar-pro': 'Al renovar tu AVI PRO', 'coach-chat': 'Al renovar tu plan', coach: 'Con el coaching', opciones: 'Con AVI PRO o un coach' };
function _pfHace(ts, nowTs) {
  const d = Math.round((localDayStart(nowTs) - localDayStart(ts)) / 86400000);   // días de CALENDARIO (v707)
  if (!isFinite(d) || d < 0) return '';
  if (d === 0) return 'hoy';
  if (d === 1) return 'ayer';
  if (d < 14) return 'hace ' + d + ' días';
  return 'hace ' + Math.round(d / 7) + ' semanas';
}
// d: { bloqueo: salida de planLockExit o null, records, tienePlan, tieneCoach, pesoKg, medTs, fotos }
// 🔒 La fila del plan de comida NO lleva cifra de calorías: el número del día se mueve con el entreno, y
// un segundo número aquí reabriría la contradicción entre pantallas que cerró v435.
function profileRowsModel(client, d, now) {
  const c = client || {}, x = d || {};
  const nowTs = now != null ? new Date(now).getTime() : Date.now();
  const lock = x.bloqueo ? (PROFILE_LOCK_TXT[x.bloqueo] || PROFILE_LOCK_TXT.opciones) : '';
  const cuenta = v => Math.max(0, parseInt(v, 10) || 0);
  // «Mis datos» dice lo que la cabecera NO dice: objetivo, nivel, días y peso ya van en sus etiquetas
  // (mirarlo con datos: repetirlos ocupaba tres líneas).
  const edad = parseInt(c.age, 10), talla = parseFloat(c.height);
  const datos = [edad > 0 ? edad + ' años' : '', talla > 0 ? Math.round(talla) + ' cm' : ''].filter(Boolean).join(' · ');
  const rec = cuenta(x.records), fot = cuenta(x.fotos), kg = parseFloat(x.pesoKg);
  const medTs = Number(x.medTs) > 0 ? Number(x.medTs) : 0;
  const hace = medTs ? _pfHace(medTs, nowTs) : '';
  return [
    { sec: 'datos', label: 'Mis datos', valor: datos || 'Sin edad ni estatura' },
    { sec: 'records', label: 'Mis récords', bloqueado: !!lock,
      valor: lock || (rec ? (rec === 1 ? '1 récord' : rec + ' récords') : 'Todavía ninguno') },
    { sec: 'comida', label: 'Mi plan de alimentación', bloqueado: !!lock,
      valor: lock || (x.tienePlan ? 'Armado por tu coach' : (x.tieneCoach ? 'Tu coach aún no lo arma' : 'Calcula el tuyo')) },
    { sec: 'peso', label: 'Mi peso', valor: kg > 0 ? String(Math.round(kg * 10) / 10).replace('.', ',') + ' kg' : 'Sin registrar' },
    { sec: 'medidas', label: 'Mis medidas', bloqueado: !!lock, valor: lock || (hace ? hace.charAt(0).toUpperCase() + hace.slice(1) : 'Sin registrar') },
    { sec: 'fotos', label: 'Mis fotos de progreso', bloqueado: !!lock,
      valor: lock || (fot ? (fot === 1 ? '1 foto' : fot + ' fotos') : 'Sin fotos') },
  ];
}
// ═══════════════════════════════════════════════════════════════════════════════════════════
// VENTAS DE SUPLEMENTOS (v748) — lógica pura. SOLO la ve el coach.
// ───────────────────────────────────────────────────────────────────────────────────────────
// 🔒 Viven en dos TABLAS APARTE (`coach_productos`, `coach_ventas`), jamás dentro del asesorado:
//    en `user_data` la asesorada puede leer, editar y borrar su propia fila (y su perfil es suyo),
//    así que un precio o un costo ahí lo vería ella. Por eso nada de esto toca la fila del
//    asesorado, los pagos de mensualidad, el vencimiento ni el estado de membresía: una venta de
//    suplementos NO es una mensualidad y no mueve el estado de nadie.
// 💎 El saldo se CALCULA (precio menos abonos), no se guarda: un campo guardado se desfasa.
// 💎 La venta guarda UNA COPIA de nombre, precio y costo del momento: editar el producto no
//    reescribe lo que ya se vendió.
// Las fechas son 'YYYY-MM-DD' (texto): comparar por mes es comparar prefijos, sin zonas horarias.
// ═══════════════════════════════════════════════════════════════════════════════════════════
const SUPL_MAYORIA_EDAD = 18;
const SUPL_CATEGORIAS = [
  { id: 'proteina', label: 'Proteína en polvo', noMenores: false },
  { id: 'barras', label: 'Barras de proteína', noMenores: false },
  { id: 'creatina', label: 'Creatina', noMenores: false },
  { id: 'preentreno', label: 'Preentreno', noMenores: true },
  { id: 'aminoacidos', label: 'Aminoácidos (BCAA/EAA)', noMenores: false },
  { id: 'glutamina', label: 'Glutamina', noMenores: false },
  { id: 'omega3', label: 'Omega 3', noMenores: false },
  { id: 'colageno', label: 'Colágeno', noMenores: false },
  { id: 'multivitaminico', label: 'Multivitamínico', noMenores: false },
  { id: 'vitamina-d', label: 'Vitamina D', noMenores: false },
  { id: 'magnesio', label: 'Magnesio', noMenores: false },
  { id: 'electrolitos', label: 'Electrolitos', noMenores: false },
  { id: 'cafeina', label: 'Cafeína', noMenores: true },
  { id: 'ganador', label: 'Ganador de peso', noMenores: false },
  { id: 'quemador', label: 'Quemador', noMenores: true },
  { id: 'otro', label: 'Otro', noMenores: false },
];
function suplCategoria(id) { return SUPL_CATEGORIAS.find(c => c.id === id) || SUPL_CATEGORIAS[SUPL_CATEGORIAS.length - 1]; }
// «No para menores» arranca encendido en las categorías de estimulantes; el coach lo cambia.
function suplNoMenoresPorDefecto(catId) { return suplCategoria(catId).noMenores === true; }

// '100.000' · '$100.000' · '100000' · 100000 → 100000. Vacío o basura → 0. Nunca negativo.
function suplMonto(v) {
  if (typeof v === 'number') return isFinite(v) && v > 0 ? Math.round(v) : 0;
  const s = String(v == null ? '' : v).replace(/[^\d]/g, '');
  const n = s ? parseInt(s, 10) : 0;
  return isFinite(n) && n > 0 ? n : 0;
}
function suplGanancia(precio, costo) { return suplMonto(precio) - suplMonto(costo); }
// Margen = ganancia sobre el PRECIO de venta, en % entero. Sin precio → 0.
function suplMargen(precio, costo) {
  const p = suplMonto(precio);
  return p > 0 ? Math.round(((p - suplMonto(costo)) / p) * 100) : 0;
}
function suplCuota(precio, cuotas) {
  const n = Math.max(1, parseInt(cuotas, 10) || 1);
  return Math.round(suplMonto(precio) / n);
}
function suplAbonos(venta) { return Array.isArray(venta && venta.abonos) ? venta.abonos : []; }
function suplAbonado(venta) { return suplAbonos(venta).reduce((t, a) => t + suplMonto(a && a.monto), 0); }
// El saldo no se guarda: es precio menos lo abonado (nunca negativo).
function suplSaldo(venta) { return Math.max(0, suplMonto(venta && venta.precio) - suplAbonado(venta)); }
function suplSaldada(venta) { return !!venta && suplMonto(venta.precio) > 0 && suplSaldo(venta) === 0; }
// Un abono: > 0 y no más que el saldo. Devuelve {ok, error, saldoDespues}.
function suplValidarAbono(venta, monto) {
  const m = suplMonto(monto);
  const saldo = suplSaldo(venta);
  if (!venta || venta.borrado) return { ok: false, error: 'Esa venta ya no existe.', saldoDespues: saldo };
  if (m <= 0) return { ok: false, error: 'Escribe cuánto te pagó.', saldoDespues: saldo };
  if (saldo <= 0) return { ok: false, error: 'Esta venta ya está saldada.', saldoDespues: 0 };
  if (m > saldo) return { ok: false, error: 'El abono no puede pasar del saldo ($' + saldo.toLocaleString('es-CO') + ').', saldoDespues: saldo };
  return { ok: true, error: '', saldoDespues: saldo - m };
}
// ¿Avisar «no para menores»? Solo si el producto lo marca y la persona REGISTRA una edad menor de 18.
// Sin edad no avisa (no se inventa). NUNCA bloquea: el aviso informa, la decisión es del coach.
function suplAvisoMenor(producto, client) {
  const edad = parseInt(client && client.age, 10);
  const aviso = !!(producto && producto.no_menores) && isFinite(edad) && edad > 0 && edad < SUPL_MAYORIA_EDAD;
  return { aviso, edad: aviso ? edad : null, bloquea: false };
}
// Venta nueva: COPIA nombre, precio y costo del momento (pueden venir cambiados para esta venta).
// 'YYYY-MM-DD' del día de calendario LOCAL (Bogotá en los teléfonos reales). NUNCA `toISOString().slice(0,10)`:
// a las 7 p.m. de Bogotá ya es «mañana» en UTC y la venta quedaba con la fecha del día siguiente.
function _suplFechaLocal(d) {
  const x = d instanceof Date ? d : new Date(d || Date.now());
  const y = isNaN(x) ? new Date() : x;
  return y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
}
function suplVentaNueva(producto, datos, ids) {
  datos = datos || {}; ids = ids || {};
  const precio = datos.precio != null && datos.precio !== '' ? suplMonto(datos.precio) : suplMonto(producto && producto.precio);
  const costo = datos.costo != null && datos.costo !== '' ? suplMonto(datos.costo) : suplMonto(producto && producto.costo);
  const ahora = ids.ahora || new Date().toISOString();
  return {
    id: ids.id || null,
    client_id: datos.client_id || null,
    producto_id: (producto && producto.id) || null,
    producto_nombre: String((producto && producto.nombre) || datos.nombre || '').trim(),
    precio, costo,
    cuotas: Math.min(12, Math.max(1, parseInt(datos.cuotas, 10) || 1)),
    fecha: datos.fecha || _suplFechaLocal(ids.ahora ? new Date(ids.ahora) : new Date()),
    abonos: [],
    borrado: false,
    creado: ahora, actualizado: ahora,
  };
}
function suplAbonoNuevo(monto, fecha, id, ahora) { return { id: id || null, monto: suplMonto(monto), fecha: fecha || _suplFechaLocal(ahora ? new Date(ahora) : new Date()) }; }
function _suplMes(now) { const d = now || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function _suplVivas(ventas) { return (ventas || []).filter(v => v && !v.borrado); }
function _suplEnMes(fecha, now) { return String(fecha || '').slice(0, 7) === _suplMes(now); }
// Agregado del mes: vendido (ventas hechas este mes), cobrado (abonos recibidos este mes, de ventas
// de cualquier mes), costo de lo vendido este mes, ganancia = vendido − su costo. «Debe» es el total
// pendiente de TODAS las ventas vivas (no solo las del mes).
function suplAgregadoMes(ventas, now) {
  const vivas = _suplVivas(ventas);
  const delMes = vivas.filter(v => _suplEnMes(v.fecha, now));
  const vendido = delMes.reduce((t, v) => t + suplMonto(v.precio), 0);
  const costo = delMes.reduce((t, v) => t + suplMonto(v.costo), 0);
  let cobrado = 0;
  vivas.forEach(v => suplAbonos(v).forEach(a => { if (_suplEnMes(a && a.fecha, now)) cobrado += suplMonto(a.monto); }));
  const debe = vivas.reduce((t, v) => t + suplSaldo(v), 0);
  const quienes = new Set(vivas.filter(v => suplSaldo(v) > 0).map(v => v.client_id));
  return { vendido, cobrado, costo, ganancia: vendido - costo, debe, personasDeben: quienes.size, nVentas: delMes.length };
}
// «Por producto» del mes, por ganancia. Agrupa por producto_id; si el producto está archivado
// (o ya no existe) manda el nombre COPIADO en la venta; si sigue activo, su nombre actual.
function suplPorProducto(ventas, productos, now) {
  const porId = {}; (productos || []).forEach(p => { if (p) porId[p.id] = p; });
  const grupos = {};
  _suplVivas(ventas).filter(v => _suplEnMes(v.fecha, now)).forEach(v => {
    const clave = v.producto_id || ('n:' + v.producto_nombre);
    const g = grupos[clave] || (grupos[clave] = { clave, producto_id: v.producto_id || null, nombre: '', cantidad: 0, vendido: 0, costo: 0, ganancia: 0, archivado: false });
    const p = v.producto_id ? porId[v.producto_id] : null;
    g.archivado = !p || p.activo === false;
    g.nombre = (p && p.activo !== false) ? p.nombre : v.producto_nombre;
    g.cantidad += 1; g.vendido += suplMonto(v.precio); g.costo += suplMonto(v.costo);
    g.ganancia = g.vendido - g.costo;
  });
  return Object.keys(grupos).map(k => { const g = grupos[k]; g.margen = suplMargen(g.vendido, g.costo); return g; })
    .sort((a, b) => b.ganancia - a.ganancia || a.nombre.localeCompare(b.nombre));
}
// «Quién te debe»: por persona, con el detalle de sus ventas con saldo. Cuentan TODAS las asesoradas
// del coach (también las de cortesía); solo se excluye al propio coach (`_self`).
function suplQuienDebe(ventas, clientes, now) {
  const porId = {}; (clientes || []).forEach(c => { if (c) porId[c.id] = c; });
  const hoy = (now || new Date());
  const hoyMs = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const gr = {};
  _suplVivas(ventas).forEach(v => {
    if (isSelfClient(v.client_id) || suplSaldo(v) <= 0) return;
    const c = porId[v.client_id];
    const g = gr[v.client_id] || (gr[v.client_id] = { client_id: v.client_id, nombre: c ? c.name : 'Asesorado que ya no está', saldo: 0, ventas: [], diasMasAntigua: 0 });
    g.saldo += suplSaldo(v); g.ventas.push(v);
    const f = String(v.fecha || '').split('-').map(Number);
    if (f.length === 3 && f[0]) g.diasMasAntigua = Math.max(g.diasMasAntigua, Math.max(0, Math.round((hoyMs - Date.UTC(f[0], f[1] - 1, f[2])) / 86400000)));
  });
  return Object.keys(gr).map(k => gr[k]).sort((a, b) => b.saldo - a.saldo);
}
// Ventas vivas de una persona, las más nuevas primero.
function suplVentasDe(ventas, clientId) {
  return _suplVivas(ventas).filter(v => v.client_id === clientId).slice()
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.creado).localeCompare(String(a.creado)));
}
function suplMargenPromedio(productos) {
  const act = (productos || []).filter(p => p && p.activo !== false && suplMonto(p.precio) > 0);
  return act.length ? Math.round(act.reduce((t, p) => t + suplMargen(p.precio, p.costo), 0) / act.length) : 0;
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// TIENDA DE SUPLEMENTOS (v756) — lógica pura. La persona pide, el coach entrega.
// ───────────────────────────────────────────────────────────────────────────────────────────
// 🔒 La persona NUNCA ve costo, margen ni unidades: el catálogo (`tienda_catalogo()`) solo trae nombre,
//    descripción, precio y «disponible». El stock vive en el servidor, «por libro» (entradas menos ventas):
//    por eso no hay cola de pedidos sin señal.
// 🧒 La edad del asesorado es `age` (la misma de `suplAvisoMenor`). Menor de 18 o sin edad = no ve los
//    «No para menores». (Distinto del aviso del coach al vender, que informa y no bloquea.)
// ═══════════════════════════════════════════════════════════════════════════════════════════
const TIENDA_POCAS = 5;          // con tantas unidades o menos, «quedan pocas»
const TIENDA_MAX_CANTIDAD = 10;  // por pedido
const TIENDA_MAX_PENDIENTES = 3; // pedidos esperando entrega por persona
function tiendaMoneda(n) { return '$' + suplMonto(n).toLocaleString('es-CO'); }
// Estado del stock de UN producto para pintar. `s` = fila de coach_stock():
// {lleva_stock, stock_actual, apartado, ultima_carga}. Sin stock → siempre disponible.
function tiendaStockEstado(s) {
  if (!s || !s.lleva_stock) return { texto: 'Sin límite', pct: 100, nivel: 'sin_stock', actual: null, apartado: 0 };
  const actual = Math.max(0, parseInt(s.stock_actual, 10) || 0);
  const apartado = Math.max(0, parseInt(s.apartado, 10) || 0);
  const base = Math.max(parseInt(s.ultima_carga, 10) || 0, actual);
  const pct = base > 0 ? Math.min(100, Math.round(actual / base * 100)) : 0;
  if (actual <= 0) return { texto: '0', pct: 0, nivel: 'agotado', actual: 0, apartado };
  return { texto: actual + ' de ' + base, pct, nivel: actual <= TIENDA_POCAS ? 'pocas' : 'ok', actual, apartado };
}
function tiendaPedidoEtiqueta(estado) {
  if (estado === 'entregado') return { texto: 'Entregado', tono: 'verde' };
  if (estado === 'cancelado') return { texto: 'Cancelado', tono: 'gris' };
  return { texto: 'Esperando entrega', tono: 'ambar' };
}
// ¿Ve la tienda? La entrega es en el gym. UNA sola regla, de TRES estados, que el coach cambia persona por persona (`profile.tiendaVer`):
//   true → la ve · false → no la ve · ausente → regla por defecto: la ve quien NO es de plan 'libre' ni 'app' (Libres y PRO no).
// 🔒 Es la MISMA que hace cumplir la base (20261123_tienda_por_persona.sql: tienda_catalogo y tienda_pedir); una prueba compara las dos
// en todas las combinaciones. `tiendaVer` solo lo escribe el coach (el trigger de user_data se lo quita a la propia persona).
function tiendaVerExplicito(c) { return !!c && c.tiendaVer !== undefined; }
function tiendaVerPorDefecto(c) {
  const t = String(c && c.tier != null ? c.tier : '').toLowerCase();
  return t !== 'libre' && t !== 'app';
}
function tiendaVeTienda(c) {
  if (!c || isSelfClient(c)) return false;
  if (tiendaVerExplicito(c)) return String(c.tiendaVer).toLowerCase() === 'true';
  return tiendaVerPorDefecto(c);
}
// ── La TIENDA del coach (v756 b): 4 partes en una pantalla y «Quién la ve» ─────────────────────────────────────────────
const TIENDA_PARTES = ['pedidos', 'productos', 'ventas', 'quien'];
function tiendaParteValida(p) { return TIENDA_PARTES.indexOf(p) >= 0 ? p : 'pedidos'; }
const TIENDA_QUIEN_TABS = ['coach', 'pro', 'libre'];
const TIENDA_QUIEN_PLAN = { coach: 'Con coach', pro: 'PRO', libre: 'Libre' };
// Debajo del nombre: a un menor (o a quien no tiene edad) se le dice que NO verá los «No para menores» (la base lo exige igual).
function tiendaQuienNota(c) {
  const edad = parseInt(c && c.age, 10);
  if (!(edad > 0)) return 'Sin edad: sin «No para menores»';
  return edad < SUPL_MAYORIA_EDAD ? edad + ' años: sin «No para menores»' : '';
}
function tiendaQuienFila(c) {
  const tab = clientListTab(c);
  return { id: c.id, nombre: String(c.name || ''), tab, plan: TIENDA_QUIEN_PLAN[tab], ve: tiendaVeTienda(c), explicito: tiendaVerExplicito(c), nota: tiendaQuienNota(c) };
}
// Las filas de una pestaña (Con coach · PRO · Libres), por nombre; el propio coach (_self) no aparece.
function tiendaQuienLista(clients, tab) {
  const t = TIENDA_QUIEN_TABS.indexOf(tab) >= 0 ? tab : 'coach';
  return (clients || []).filter(c => c && !isSelfClient(c) && clientListTab(c) === t).map(tiendaQuienFila)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
// «14 de 39 la ven» y los conteos de las pestañas (los de clientListCounts, sin «todos»).
function tiendaQuienResumen(clients) {
  const cuenta = { coach: 0, pro: 0, libre: 0 };
  let ven = 0, total = 0;
  (clients || []).forEach(c => { if (!c || isSelfClient(c)) return; cuenta[clientListTab(c)]++; total++; if (tiendaVeTienda(c)) ven++; });
  return { ven, total, cuenta };
}
// ¿Se le muestra este producto a esta persona? `no_menores`: solo con edad registrada de 18 o más.
function tiendaMuestraProducto(producto, client) {
  if (!producto) return false;
  if (!producto.no_menores) return true;
  const edad = parseInt(client && client.age, 10);
  return isFinite(edad) && edad >= SUPL_MAYORIA_EDAD;
}
// ── Foto del producto (v767) ──
// Solo vale una dirección del almacén PÚBLICO `tienda` de este proyecto: la MISMA regla que la restricción
// `coach_productos_foto_url` de la base (20261130_tienda_fotos.sql). Lo demás se pinta con el ícono de la categoría.
const TIENDA_FOTO_BASE = 'https://eoebhrxbokyllqalyecj.supabase.co/storage/v1/object/public/tienda/';
const TIENDA_FOTO_LADO = 800;   // la foto se achica a 800 px por el lado más largo antes de subirla
function tiendaFotoUrl(u) {
  const s = String(u == null ? '' : u).trim();
  if (s.indexOf(TIENDA_FOTO_BASE) !== 0) return '';
  const resto = s.slice(TIENDA_FOTO_BASE.length);
  // `..` no: el navegador lo resuelve y la dirección saldría del almacén `tienda`.
  return /^[A-Za-z0-9/_.-]+$/.test(resto) && resto.indexOf('..') < 0 ? s : '';
}
// Dónde se guarda: en la carpeta del coach (la política del almacén solo lo deja escribir ahí), con el id del producto y la hora
// (un nombre nuevo en cada cambio: el teléfono que ya tenía la foto vieja en caché ve la nueva sin esperar a que caduque).
function tiendaFotoRuta(coachUid, productoId, ts) {
  const limpio = v => String(v == null ? '' : v).replace(/[^A-Za-z0-9_-]/g, '');
  const c = limpio(coachUid), p = limpio(productoId), t = parseInt(ts, 10);
  if (!c || !p || !(t > 0)) return '';
  return c + '/' + p + '-' + t + '.jpg';
}
// Medidas para achicarla sin deformarla: el lado más largo queda en `max` (si ya es más chica, se deja igual).
function tiendaFotoMedidas(w, h, max) {
  const m = max > 0 ? max : TIENDA_FOTO_LADO;
  w = Math.round(+w || 0); h = Math.round(+h || 0);
  if (!(w > 0) || !(h > 0)) return null;
  const k = Math.min(1, m / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}
function tiendaResumenPedido(p) {
  return (parseInt(p && p.cantidad, 10) || 1) + ' × ' + String((p && p.producto_nombre) || '').trim();
}
// Aviso al coach: sin datos de salud, solo quién, qué y cuánto.
function tiendaPushTexto(p, nombre) {
  const quien = String(nombre || (p && p.client_nombre) || 'Alguien').trim().split(/\s+/)[0] || 'Alguien';
  const total = suplMonto(p && p.precio_unit) * (parseInt(p && p.cantidad, 10) || 1);
  return { title: 'Pedido de la tienda', body: quien + ' pidió ' + tiendaResumenPedido(p) + ' (' + tiendaMoneda(total) + ')' };
}
// El error de Postgres trae solo un código corto en el mensaje; sin señal es un fallo de red.
const TIENDA_CODIGOS = ['agotado', 'menor', 'limite', 'sin_stock', 'no_disponible'];
function tiendaErrorCodigo(err) {
  const m = String((err && (err.message || err.details || err)) || '').toLowerCase();
  if (/could not find the function|pgrst202|schema cache/.test(m)) return 'no_funcion';
  if (/failed to fetch|networkerror|network request|load failed|fetch failed|offline|sin_red/.test(m)) return 'sin_red';
  for (const c of TIENDA_CODIGOS) if (m.indexOf(c) >= 0) return c;
  return 'otro';
}
const TIENDA_ERRORES = {
  sin_red: 'Sin señal: tu pedido no salió. Inténtalo cuando tengas internet.',
  agotado: 'Se acaba de agotar.',
  menor: 'Este producto no es para menores de 18 años.',
  limite: 'Ya tienes 3 pedidos esperando entrega. Cuando tu coach te entregue uno, puedes pedir otro.',
  no_disponible: 'Este producto ya no está disponible.',
  sin_stock: 'No alcanza el stock para entregar este pedido. Agrega unidades en «Mis productos».',
  no_funcion: 'La tienda aún no está disponible. Inténtalo más tarde.',
  sellado: 'Esta copia es de pruebas: no manda pedidos a la nube.',
  otro: 'No pudimos completar el pedido. Inténtalo de nuevo en un momento.',
};
// El coach lee distinto algunos mensajes: él entrega, cancela y carga stock (no «pide»).
const TIENDA_ERRORES_COACH = {
  sin_red: 'Sin señal: hace falta internet para esto. Inténtalo cuando tengas.',
  no_disponible: 'Este pedido ya no está pendiente: otra pantalla ya lo entregó o lo canceló.',
  otro: 'No se pudo completar. Inténtalo de nuevo en un momento.',
};
// «agotado» al pedir: si el catálogo recién bajado todavía trae el producto, es que pidió MÁS de lo que queda.
function tiendaErrorAgotado(quedanAlgunas) {
  return quedanAlgunas ? 'No quedan tantas. Prueba con menos o pregúntale a tu coach.' : TIENDA_ERRORES.agotado;
}
function tiendaErrorTexto(codigo, rol) {
  if (rol === 'coach' && TIENDA_ERRORES_COACH[codigo]) return TIENDA_ERRORES_COACH[codigo];
  return TIENDA_ERRORES[codigo] || TIENDA_ERRORES.otro;
}
// «Hoy 7:42 a. m.» · «Ayer 3:10 p. m.» · «12 de noviembre»
function tiendaFechaTxt(iso, now) {
  const d = new Date(iso); if (isNaN(d)) return '';
  const hoy = now ? new Date(now) : new Date();
  const dia = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dif = Math.round((dia(hoy) - dia(d)) / 86400000);
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0');
  const suf = h >= 12 ? 'p. m.' : 'a. m.'; h = h % 12 || 12;
  const hora = h + ':' + m + ' ' + suf;
  if (dif === 0) return 'Hoy ' + hora;
  if (dif === 1) return 'Ayer ' + hora;
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
}
function tiendaAvisoPocas(nombre, quedan) { return 'Quedan ' + quedan + ' de ' + nombre + ': pide más'; }
// Pedidos de los últimos `dias` días, los más nuevos primero (para «Mis pedidos» y «Últimos 7 días»).
function tiendaRecientes(pedidos, dias, now) {
  const corte = (now ? new Date(now).getTime() : Date.now()) - dias * 86400000;
  return (pedidos || []).filter(p => p && Date.parse(p.creado) >= corte).slice()
    .sort((a, b) => Date.parse(b.creado) - Date.parse(a.creado));
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PROFILE_SECS, PROFILE_LOCK_TXT, profileRowsModel,
    DETAIL_TABS, detailTabValid, detailSummary,
    SOUND_MODES, SOUND_DEFAULT, SOUND_TONES, SOUND_TONE_IDS, soundPrefNormalize, soundToggleMute, soundWithMode,
    THEME_LABEL, FS_LABEL, soundSummary, SETTINGS_PLAN_NAME, settingsPlanSummary,
    soundShouldPlay, soundShouldVibrate, soundToneNotes, soundToneLength,
    REFERIDO_CADA_DIAS,
    REFERIDO_PREMIO,
    referidoUrl,
    referidoPuede,
    referidoTarjetaToca,
    referidoMensaje,
    CANAL_RE,
    CANAL_TTL_DIAS,
    canalFromSearch,
    canalRecord,
    canalLabel,
    SHOWCASE_PLANES,
    showcasePlanOf,
    FUNNEL_PASO_MAX,
    signupFunnelRow,
    MOOD_STATES,
    applyMood,
    waPhone,
    waPhoneNote,
    AVI_WEB_HOST,
    shareSiteLabel,
    MV_ITEM_MAX,
    MV_TOTAL_MAX,
    mudanzaPick,
    mudanzaKeyAllowed,
    mudanzaReferrerOk,
    pushRowsToRetire,
    mudanzaQueuePending,
    coachCanReach,
    coachPendingRenewals,
    coachInGrace,
    pushPlanFromRoutines,
    genLimitationNote,
    limitationCoachAlert,
    COND_REVIEW_DAYS,
    limitReviewStamp,
    limitReview,
    limitReviewAsk,
    limitReviewCoachText,
    limitReviewAskText,
    limitReviewChangedMsg,
    minorCoachAlert,
    clientProgressStory,
    showcaseMinorConsent,
    showcaseMinorOk,
    SHOWCASE_MINOR_V,
    showcaseRow,
    SHOWCASE_MAX,
    showcaseFirstName,
    showcaseAudit,
    showcasePendientes,
    showcaseOwner,
    showcaseCardFor,
    SHOWCASE_OBJETIVOS,
    normalizeGoal,
    STORY_MIN_SESSIONS,
    STORY_TOP_LIFTS,
    STORY_VOL_MIN_RATIO,
    MS,
    MS_GRACE_DAYS,
    RENEW_NOTICE_DAYS,
    renewalNotice,
    LANDING_PREVIEW_Q,
    isLandingPreview,
    LANDING_SHARE_MSG,
    DEV_STAMP_MAX_AGE_MS,
    deviceStamp,
    deviceInfo,
    coachBuildReport,
    fmtMetric,
    fmtDuration,
    fmtMiles,
    coachNameStamp,
    GX_ACH,
    GX_ACH_GROUPS,
    fullWeeksCount,
    gxStats,
    gxAchievements,
    gxNewlyEarned,
    gxWeekComplete,
    fechaDiaTexto,
    chartLabelBelow,
    wfTitle,
    sessionShareData,
    WF_FEELINGS,
    feelingEmoji,
    feelingLabel,
    FOODLOG_KEEP_DAYS,
    FOODLOG_MAX_G,
    FOODLOG_MEALS,
    foodLogBlank,
    foodLogEntry,
    foodLogDay,
    foodLogTotals,
    foodLogPrune,
    foodLogAdd,
    foodLogRemove,
    foodLogMerge,
    foodLogProgress,
    foodLogBandFor,
    foodLogWeekStates,
    FL_ESTADO_UI,
    foodLogBandCount,
    FOODLOG_BAND,
    appBuildFrom,
    appBuildLabel,
    foodLogWeek,
    foodLogAdherence,
    foodLogActiveDays,
    inferNutGoal,
    nutGoalForClient,
    nutMinorSafeGoal,
    nutWhyKey,
    nutWhyKeyShown,
    nutKcalDirection,
    nutGoalMismatch,
    getIccLabel,
    getRctLabel,
    getGoalMsg,
    calcTMB,
    isMenor,
    TMB_MENOR_EDAD,
    calcTDEE,
    tmbFormulaName,
    kcalTargetFor,
    calcMacrosFromKcal,
    NUT_CARB_MIN_G_KG,
    nutKcalFloor,
    nutRefWeight,
    nutProtPerKg,
    lastBodyweightKg,
    nutWeightFor,
    bodyWeightSource,
    BW_STALE_DAYS,
    nutritionEstimate,
    NUT_FOODS,
    NUT_FOOD_BY_ID,
    FOOD_PAGE,
    FOOD_KCAL_TOL,
    FOOD_KCAL_TOL_ABS,
    foodNormText,
    foodCatalog,
    foodKcalGap,
    foodKcalSuspect,
    foodSearch,
    EAN_RE,
    FOOD_BC_MAX,
    FOOD_BC_LEN,
    eanNormalize,
    eanCheckDigit,
    eanValid,
    labelPer100,
    barcodeDraft,
    foodFromBarcode,
    fbReviewNotes,
    fbQueueSplit,
    nutDayKind,
    nutDayTarget,
    nutPortionText,
    nutSolveMeal,
    nutPickMenu,
    NUT_MENU_MAX_OVER,
    NUT_MENU_MAX_UNDER,
    NUT_MENU_PROT_UNDER,
    NUT_DAY_W,
    NUT_SOLVE_PASSES,
    NUT_PROT_MIN_SHARE,
    NUT_CARB2_SHARE,
    NUT_CARB2_MIN_UN,
    NUT_MENUS,
    NUT_MEALS_5,
    nutAcompMacros,
    nutAcompGrams,
    nutDayPlan,
    nutShoppingList,
    nutShopQty,
    nutShoppingText,
    NUT_SHOP_NOTA,
    NUT_SHOP_GROUPS,
    nutPlanMealEntries,
    foodLogIsPlanEntry,
    foodLogMarkPlanMeal,
    foodLogUnmarkPlanMeal,
    foodLogPlanMealDone,
    FOODLOG_PLAN_PREFIX,
    nutPlanReview,
    nutProtCheck,
    NUT_PROT_TOL_G_KG,
    nutBaseFor,
    nutMinorFloorBase,
    nutMinorCapBase,
    nutMinorBandBase,
    nutMinorTecho,
    nutMinorBmiOver,
    WHO_BMI_SD1,
    NUT_MENOR_TECHO_MARGEN,
    nutMacroKcal,
    NUT_KCAL_MISMATCH,
    nutWeekShape,
    nutWeekTargets,
    nutDayNote,
    NUT_WEEK_DAYS,
    NUT_REVIEW_MIN_GAP,
    nutMealSplit,
    getSexCode,
    finishPhotoFor,
    finishBackdropFor,
    WF_PHOTO_M,
    WF_PHOTO_F,
    migrateRoutineIds,
    shouldPostPush,
    delClientGuard,
    cnTodayGuard,
    hiitCfg,
    hiitProtocolSec,
    holdSecsOf,
    exDoseShort,
    heroTitleSize,
    HERO_TITLE_SIZES,
    todayHeroModel,
    HERO_MAX_LINES,
    todayCardPlan,
    TODAY_CARD_PRIORITY,
    TODAY_MAX_CARDS,
    coachVencimientos,
    pendVenceTxt,
    coachPendientesLista,
    coachPendientesPlan,
    COACH_NOTICE_PRIORITY,
    COACH_MAX_NOTICES,
    generarRutinas,
    GEN_WEEK_DAYS,
    GEN_WORK_DAYS,
    festivosCO,
    esFestivoCO,
    nombreFestivoCO,
    esDiaLaboralCO,
    nextPlanDay,
    pascuaGregoriana,
    GEN_MAX_WORK_DAYS,
    genDayIdxFromDate,
    genWeekDays,
    EX_LEVEL,
    exLevel,
    GEN_GYM_SUB_IDS,
  mcInk,
    mcInkUp,
    inkOn,
    exLevelRank,
    healRoutineLevel,
    restoreWorkOrder,
    sessionKeyRemap,
    CLIENT_LIST_TABS,
    clientListTab,
    clientListTabValid,
    clientListCounts,
    clientListVisible,
    NEW_ACCOUNT_DIAS,
    newAccountsList,
    newAccountWhen,
    newAccountPush,
    COACH_NOTE_DIAS,
    COACH_NOTE_CTA,
    COACH_NOTE_TEMPLATES,
    coachNoteText,
    coachNoteMsg,
    coachNoteToShow,
    coachNoteAudience,
    parseLimitations,
    warmupContraindicated,
    warmupWarnZones,
    warmupWarnText,
    WARMUP_ZONE_EXCL_IDS,
    GEN_ZONE_EXCL,
    GEN_EXCL_IDS,
    GEN_LIMIT_KWS,
    _limCanon,
    GEN_EXCL_TYPES,
    LIM_CANON,
    GEN_EMBARAZO_RE,
    GEN_POSTPARTO_RE,
    GEN_PERDIDA_RE,
    GEN_EMBARAZO_FIN_RE,
    GEN_EMBARAZO_ACTUAL_RE,
    GEN_LACTANCIA_RE,
    GEN_PERDIDA_COACH,
    GEN_POSTPARTO_COACH,
    GEN_RECIENTE_CLIENT,
    nutEmbarazo,
    nutEmbMacros,
    nutEmbFloorBase,
    NUT_EMB_LABEL,
    GEN_CARDIAC_RE,
    GEN_COND_KEYS,
    GEN_COND_PARADA,
    GEN_COND_COACH,
    _zonasQueQuita,
    genSchemeFor,
    restForType,
    restForExercise,
    REST_BY_TYPE,
    bisetBlocks,
    guidedStepOrder,
    bisetInfo,
    normalizeBisets,
    inferExerciseEnv,
    ENV_ALL,
    mergeHistory,
    mergeClientArrays,
    mergePRs,
    mergeMsgs,
    chatClearMark,
    chatClearLater,
    chatClearMapMerge,
    msgsVisible,
    chatMsgContext,
    chatCtxExLine,
    CHAT_CTX_MAX_EX,
    chatAwaiting,
    chatNeedsReply,
    CHAT_NO_REPLY_TEXTS,
    chatWaitText,
    CHAT_WAIT_HOURS,
    coachQuickReplies,
    COACH_QR_DEFAULT,
    COACH_QR_MAX,
    coachReadShouldStamp,
    chatSeenIndex,
    chatMediaCheck,
    chatMediaPath,
    chatMediaPathOk,
    PROGRESS_BUCKET,
    progressPhotoPath,
    progressPhotoPathOk,
    photoNeedsPrivate,
    photoMovedToPrivate,
    profileAvatarPath,
    profileAvatarPathOk,
    clientHasAvatar,
    avatarNeedsPrivate,
    CHAT_MEDIA_MAX_BYTES,
    CHAT_VIDEO_MAX_S,
    mergeAuthRow,
    parseOAuthReturn,
    _msgKey,
    localDayStart,
    retentionByDay,
    semanaEntreno,
    clientsTrainedToday,
    sessionFinished,
    finishedTrainingToday,
    daysSinceLastSession,
    workoutStreak,
    longestStreak,
    planDays,
    streakTarget,
    STREAK_WEEK_MIN_DAYS,
    clampLogValue,
    kgOutlier,
    kgConfirmLimit,
    kgNeedsConfirm,
    sanitizeHistory,
    sanitizePrs,
    LOG_MAX,
    weekStreak,
    longestWeekStreak,
    adherenceMonth,
    dayOrder,
    sortRoutinesByDay,
    weeklyMissed,
    myTrainingSummary,
    shareBannerEligible,
    isInAdaptation,
    estimate1RM,
    BAR_KG,
    BAR_DEFAULTS,
    barDefaultKg,
    barChoices,
    barTotalLabel,
    exerciseBarKg,
    barConfirmed,
    recordBarKg,
    barSessionEncode,
    barSessionValue,
    SPLASH_MIN_MS,
    SPLASH_MAX_MS,
    splashHideDelay,
    splashCapDelay,
    BOOT_NET_MS,
    bootNetWait,
    conTope,
    bootAuthDecision,
    RIR_CHOICES,
    rirValue,
    rirLabel,
    rirHistText,
    JUMP_LOW,
    JUMP_HIGH,
    JUMP_MIN_KG,
    JUMP_WINDOW_DAYS,
    jumpPrevTop,
    jumpCheck,
    jumpImplement,
    jumpText,
    JUMP_TEXTS,
    jumpSessionEncode,
    jumpSessionValue,
    suggestLoad,
    loadStep,
    suggestFromPR,
    progressionPlan,
    repRangeOf,
    repsFloorOf,
    repRangeFromTope,
    repTierOf,
    genRepsFor,
    exerciseStepKg,
    genRepsMinFor,
    PROG_AVISO_REPS_SOBRE_TOPE,
    GEN_REPS_RANGOS,
    PROG_HARD_CAP_REPS,
    PROG_RAISE_OVER_REPS,
    warmupLoad,
    dropLoad,
    trainingStartTs,
    bmiFrom,
    bodyLoadProfile,
    validateSignup,
    passwordProblem,
    passwordMentionsPerson,
    generatePassword,
    authClosedByServer,
    consentEvidence,
    consentNeedsGuardian,
    tombNormalize,
    tombLive,
    tombDelete,
    tombPrune,
    mergeTombstoned,
    PHOTO_CAP,
    PHOTO_TUMBA_DIAS,
    photoEntryId,
    photoLive,
    photoDelete,
    photoPrune,
    mergePhotos,
    BW_CAP,
    BW_TUMBA_DIAS,
    bwEntryId,
    bwLive,
    bwDelete,
    bwPrune,
    bwUpsert,
    mergeBodyweight,
    MED_CADENCIA_DIAS,
    MED_AVISO_DIAS,
    medNextDue,
    medReminder,
    MED_FIELDS,
    MED_LEGACY,
    MED_PARES,
    MED_CAP,
    MED_TUMBA_DIAS,
    medEntryId,
    medNormalize,
    medLive,
    medFilled,
    medUpsert,
    medDelete,
    medPrune,
    mergeMedidas,
    medAsimetria,
    medComparable,
    bodyFatEstimate,
    bodyFatSourceText,
    BF_BAND_PTS,
    BF_BAND_PTS_M,
    BF_BAND_PTS_F,
    BF_GALLAGHER,
    bfCategoryKey,
    bfCategoryText,
    bfCategoryShort,
    BF_LOAD_HIGH_M,
    BF_LOAD_HIGH_F,
    bfBandFor,
    waistFlag,
    WAIST_RISK_CM,
    BF_NEEDS,
    consentSame,
    consentKeep,
    PAIN_AREAS,
    PAIN_SIDES,
    painSidesFor,
    PAIN_LEVELS,
    PAIN_LIMITA,
    PAIN_INICIO,
    PAIN_FLAGS,
    painTriage,
    painStopsSession,
    painCareCorrect,
    painCanCorrect,
    painLastCorrectable,
    painTipFor,
    painCareAdd,
    painCareActive,
    painZoneKeys,
    limitationsFor,
    GEN_ZONE_LABEL,
    GEN_ZONE_QUITA,
    GEN_KEEP_IDS,
    exerciseWarnZones,
    painExclZones,
    exerciseContraindicated,
    correctiveFor,
    correctiveZoneKeys,
    correctiveReview,
    correctivePhases,
    GEN_CORRECTIVE,
    clientAttentionRank,
    sortClientsByAttention,
    pushNudgeDecision,
    pushLostReminder,
    PUSH_LOST_SNOOZE_DAYS,
    isFreeClient,
    premiumLocked,
    clientHasCoach,
    chatDeliveryBlock,
    chatViewMode,
    clientPlan,
    planLockExit,
    planUpsellOptions,
    planRenewVia,
    PLAN_LABEL,
    USER_DATA_COLLECTIONS,
    clientToRow,
    SELF_CLIENT_ID,
    isSelfClient,
    selfClientFromRow,
    ownProfileKeys,
    mergeOwnProfile,
    clientIsBillable,
    clientIsChargeable,
    PRO_TRIAL_DAYS,
    proTrialUntilFrom,
    proTrialActive,
    proTrialDaysLeft,
    proTrialEndLabel,
    clientIsContactable,
    splitSelfFromClients,
    rowToClient,
    GX_LEVELS,
    gxLevel,
    communitySnapshot,
    communityTrainingSinceText,
    CMTY_REFRESH_MIN_MS,
    CMTY_STALE_MS,
    CMTY_AVATAR_PREFIX,
    cmtyHandleValid,
    cmtyCodeNormalize,
    cmtyShouldRefresh,
    cmtyFreshness,
    cmtyAvatarOk,
    cmtyInitials,
    cmtyLocalKey,
    communityPostPayload,
    communityPrPayload,
    communityWorkoutPayload,
    communityEmptyState,
    communityPeersLine,
    CMTY_PEERS_NAMES,
    communityNudgeEligible,
    communityProbeStale,
    communityMe,
    firstSessionMode,
    estimateWorkoutMinutes,
    SET_WORK_SECONDS,
    personalSecsPerSet,
    SECS_PER_SET_MIN_SESSIONS,
    workoutStartCollapsed,
    CMTY_NUDGE_MIN_SESSIONS,
    CMTY_NUDGE_SNOOZE_DAYS,
    CMTY_NUDGE_PROBE_TTL_H,
    communityGymAdoption,
    communityGymHint,
    communityInviteMsg,
    CMTY_INVITE_URL,
    communityMilestoneText,
    highestStreakMilestone,
    milestoneAskEligible,
    MILESTONE_ASK_MAX_SHOWS,
    STREAK_MILESTONES,
    communityCommentText,
    leadPending,
    computeExerciseProgress,
    progressRowModel,
    progressRowMatches,
    exerciseIdentity,
    chartLabelIndices,
    loginFailIsNetwork,
    loginNeedsConfirm,
    resetPassWouldLeak,
    RESET_DOMINIOS_AJENOS,
    coachInsight,
    coachPulse,
    stalledExercise: _insStallOf,
    perfIndex,
    exercisePerfSeries,
    stallGateReason,
    stallReport,
    stalledExercises,
    deloadFloorReason,
    DELOAD_MIN_TRAINING_DAYS,
    DELOAD_MIN_DATA_WEEKS,
    DELOAD_DAYS,
    DELOAD_MIN_DAYS,
    DELOAD_MAX_DAYS,
    scheduleDeload,
    deloadPlanState,
    applyDueDeload,
    DELOAD_SETS_FACTOR,
    DELOAD_SETS_MIN,
    DELOAD_LOAD_FACTOR,
    deloadSets,
    startDeload,
    endDeload,
    deloadState,
    deloadSuggestKg,
    deloadLoadHint,
    DELOAD_NO_PR_HINT,
    deloadCardText,
    deloadWarnings,
    deloadOverdue,
    PERF_CLAMP_REPS,
    STALL_WIN_WEEKS,
    STALL_WIN_WEEKS_BEGINNER,
    STALL_MIN_POINTS,
    STALL_MIN_DATA_WEEKS,
    STALL_BEGINNER_MIN_WEEKS,
    STALL_DELOAD_REGRESSION,
    shockTargets,
    shockPlan,
    applyShockOption,
    weekEditorial,
    exTrack,
    repsUnitOf,
    REPS_UNIT_EX,
    lastreApplies,
    prFromSets,
    isBetterPR,
    prsRemapRetired,
    REMOVED_EXERCISES,
    CATALOG_FIELDS,
    catalogEditedFields,
    refreshCatalogFields,
    muscleHuman,
    exMuscleText,
    searchExercises,
    pillStealsTap,
    MUSCLE_GROUP_CAT,
    MUSCLE_GROUP_LABEL,
    muscleVolume,
    pushPullBalance,
    SUBMUSCLE_GROUP,
    SUBMUSCLE_LABEL,
    submuscleVolume,
    errReportGate,
    cloudWriteSealed,
    repsOutlier,
    WU_PATTERNS,
    wuMovePattern,
    wuRotForRoutine,
    wuTake,
    wuSessionPatterns,
    WU_RECIPES,
    WU_POS,
    WU_POS_ROTULO,
    WU_RETIRADAS,
    WU_ACT_IDS,
    WU_GEN_REPS,
    wuPosDe,
    wuAgrupar,
    wuListaVigente,
    wuMinutos,
    wuReordenar,
    wuQuitar,
    wuAgregar,
    wuCambiar,
    wuOpcionesCambiar,
    wuOpcionesAgregar,
    wuOwnConGuardado,
    wuElegirLista,
    WU_GEN_BY_PLACE,
    wuSessionImpact,
    wuRecipeCode,
    wuResolveRecipe,
    GEN_SPLITS,
    PLANTILLAS_INICIO,
    genSepararPiernas,
    _genPatron,
    EX_UNCOMMON,
    regenerarMotivos,
    regenerarAviso,
    swapLogAdd,
    SWAP_LOG_MAX,
    GEN_DAYS,
    _genOrdenar,
    _genGemelos,
    exUncommon,
    plantillaInicioFor,
    validarPlantillasInicio,
    mergeCoachMsgs,
    ROUTINE_PROMISES,
    routinePromiseGap,
    healStalePrs,
    routinePromiseText,
    coachQueuePut,
    coachQueueCanReplay,
    coachQueueVerdict,
    coachColHash,
    coachQueueSameAsCloud,
    prTombsMerge,
    prTombsPrune,
    applyPrTombs,
    foldPrTombs,
    canonJSON,
    mergeProfile3,
    mergeOwnRow3,
    PR_TOMB_DAYS,
    coachQueueDropClient,
    COACH_Q_MAX_ENTRY,
    COACH_Q_MAX_TOTAL,
    FIXTURE_ROUTINE_IDS,
    stripFixtureSessions,
    WATER_GLASS_ML,
    clampQwHiit,
    cardioLoggedMin,
    cardioDoneSec,
    healCardioDuration,
    TRACK_MET,
    CARDIO_MET,
    CARDIO_MET_RESPALDO,
    EX_MET,
    exerciseMET,
    sessionKcal,
    QUICK_CARDIO_OPTIONS,
    quickCardioRoutine,
    quickWorkoutFit,
    zoneLabelClient,
    quickFitZonas,
    quickWorkoutsFor,
    newsToShow,
    habitDayKey,
    waterGoalGlasses,
    waterToday,
    waterAdd,
    waterWeek,
    waterGoalFor,
    waterAdherence,
    STEPS_GOAL_DEFAULT,
    STEPS_MAX,
    stepsToday,
    stepsSet,
    stepsAdd,
    stepsWeek,
    habitPct,
    SUPL_MAYORIA_EDAD,
    SUPL_CATEGORIAS,
    suplCategoria,
    suplNoMenoresPorDefecto,
    suplMonto,
    suplGanancia,
    suplMargen,
    suplCuota,
    suplAbonos,
    suplAbonado,
    suplSaldo,
    suplSaldada,
    suplValidarAbono,
    suplAvisoMenor,
    suplVentaNueva,
    suplAbonoNuevo,
    suplAgregadoMes,
    suplPorProducto,
    suplQuienDebe,
    suplVentasDe,
    suplMargenPromedio,
    TIENDA_POCAS,
    TIENDA_MAX_CANTIDAD,
    TIENDA_MAX_PENDIENTES,
    tiendaMoneda,
    tiendaStockEstado,
    tiendaPedidoEtiqueta,
    tiendaVeTienda,
    TIENDA_PARTES,
    tiendaParteValida,
    TIENDA_QUIEN_TABS,
    tiendaQuienNota,
    tiendaQuienFila,
    tiendaQuienLista,
    tiendaQuienResumen,
    tiendaVerExplicito,
    tiendaVerPorDefecto,
    tiendaMuestraProducto,
    TIENDA_FOTO_BASE,
    TIENDA_FOTO_LADO,
    tiendaFotoUrl,
    tiendaFotoRuta,
    tiendaFotoMedidas,
    tiendaResumenPedido,
    tiendaPushTexto,
    TIENDA_CODIGOS,
    tiendaErrorCodigo,
    TIENDA_ERRORES,
    TIENDA_ERRORES_COACH,
    tiendaErrorTexto,
    tiendaErrorAgotado,
    tiendaFechaTxt,
    tiendaAvisoPocas,
    tiendaRecientes,
  };
}
