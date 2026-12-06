# BRIEFING COMÚN — R24 «ENTRENO Y SALUD» (2026-12-06)

Lee este archivo completo antes de hacer nada. Aplica a las dos áreas (E1 y E2).

El encargo del dueño se juzga con el criterio de las rondas anteriores: **«auditorías serias, nada
genérico»**. Un informe lleno de buenas prácticas genéricas se considera FALLIDO aunque esté bien escrito.
El molde completo (qué es un hallazgo serio, reglas, cómo entregar) es el de la R17:
`docs/auditoria-construido-2026-09-30/_BRIEFING.md`. Aquí va lo que cambia.

---

## Por qué existe esta ronda

La R23 (5-dic, `docs/auditoria-plata-2026-12-05/`) fue el **primer frente** de lo construido v693 → v770:
plata y acceso. Esta es el **segundo frente**: **lo que pasa cuando alguien entrena y lo que lo protege**.
Nada de esto ha tenido una mirada independiente.

- **Doble progresión** (v752, 16-nov, 4 commits): la rutina guarda el tope, el mínimo es ⅔; sube con todas las
  series en el tope 2 sesiones seguidas o con +2 en la última serie, con el salto del equipo; baja solo con la
  mejor serie bajo el mínimo 2 sesiones; la semana de descarga no cuenta. Alrededor: v682 «¿Cuántas más te
  salían?», v689 aviso de salto, v730 los pesos siguen a su ejercicio cuando el plan cambia.
- **Cardio y calorías** (v717, v718, v723, v747, v762, v763): minutos del cardio, calorías por tiempo con MET por
  actividad, «Cardio a tu ritmo» con Caminar (MET 4) y Trotar (MET 7), volteo de llantas, el ritmo personal sin
  el cardio. Y las calorías del plan de comida: IMC < 18,5 → mantenimiento (v740), embarazo ≥ gasto × 1,05 (v729).
- **Calentamiento nuevo** (v721 recetas, v761 tres grupos y **la persona lo personaliza** por rutina en
  `warmupOwn`, precedencia persona > coach > receta, v766 la fila a 360 px).
- **Condiciones y avisos de salud** (v726 rápidos con limitaciones, v727 condiciones + alerta del corazón, v728
  vigencia de las condiciones, v729 fin del embarazo, v739 la nota se lee como la escribe la gente, v741 HIIT
  filtrado por presión y embarazo).

| Área | Qué cubre | Quién (lee su archivo de rol en `.claude/agents/`) |
|---|---|---|
| **E1** | **Los números del entreno**: que el peso suba cuando toca y no cuando no, los avisos de salto, los minutos y las calorías del cardio, la duración estimada, las calorías del plan con IMC bajo. **Código + SQL; navegador local opcional (puertos 9540-9549 / 8930-8934).** | `coach-pro.md` + `andres-hyp.md` |
| **E2** | **La seguridad del entreno**: el calentamiento (receta, el del coach y el propio) frente a las lesiones, lo que la app lee de la nota, las condiciones (presión/corazón, embarazo y postparto, abdomen y piso pélvico, hueso), la alerta del corazón, los rápidos con limitaciones, los menores. **Código + SQL + navegador local (puertos 9550-9559 / 8935-8939).** | `laura-physio.md` + `lucas-qa-func.md` (para embarazo y postparto consulta también `valery-coach.md`) |

---

## El producto (igual que en la R17)

PWA vanilla JS sin build (`index.html` + `app-1…7-*.js` + `avi-core.js` + `sw.js`), backend Supabase
proyecto **`eoebhrxbokyllqalyecj`** (el otro proyecto NO es este producto). *Offline-first*:
`localStorage` es la fuente de verdad y sincroniza hacia Supabase. Los datos de cada persona viven en
`user_data` (columnas `profile`, `routines`, `history`, `prs`, `bodyweight`, `nutrition`…; `history` es un
arreglo de sesiones). El repo es **PÚBLICO y seudonimizado**: escribe SOLO seudónimos; la tabla real está
en `~/.avi/seudonimos.json` y nunca se copia ni se cita. Lee los **GOTCHAS VIGENTES** de `CLAUDE.md` y, antes
de reportar algo de una zona, `grep -n "<tema>" docs/gotchas.md`.

---

## MAPA DE LA SUPERFICIE (verificado contra HEAD `d2ca61a` = avi-v770)

### E1 · Los números del entreno
- Progresión: `avi-core.js` `repRangeFromTope` :2671 · `repRangeOf` :2681 · `progressionPlan` :2784 (la regla
  de v752; `todasTope` :2854) · `warmupLoad` :2939 · `deloadState` :12990 · `deloadLoadHint` :13039.
  `app-4-entreno.js` `sessionJump` :2375 · `sessionJumpPrev` :2384 · `_progressInfo` :2415 ·
  `updateClientProgress` :2996 (la descarga no cuenta :3089). `app-6-extra.js` `gmSaltoNoteHTML` :1058 …
  `gmSaltoResp` :1103 (el aviso de salto en el guiado).
- Cardio y calorías: `avi-core.js` `cardioLoggedMin` :6494 · `cardioDoneSec` :6516 · `healCardioDuration`
  :6541 · `TRACK_MET` :6573 · `CARDIO_MET` :6579 · `EX_MET` :6604 · `exerciseMET` :6605 · `sessionKcal` :6614 ·
  `QUICK_CARDIO_OPTIONS` :6644 · `quickCardioRoutine` :6662 · `estimateWorkoutMinutes` :11696 · `hiitProtocolSec`
  :11909. `app-4-entreno.js` `openQuickCardio` :2234 · `qwStartCardio` :2248. `app-6-extra.js` `gmLogCardio`
  :1386 · `gmRenderCardio` :1526 · `gmCardioTimer` :1552.
- Calorías del plan: `avi-core.js` `nutEmbarazo` :9208 · `NUT_IMC_BAJO` :9245 · `nutImcBajo` :9247 ·
  `nutritionEstimate` :9256.
- Historia de cada versión: `docs/historial-versiones.md` (busca «v752», «v762»…).

### E2 · La seguridad del entreno
- Calentamiento, núcleo: `avi-core.js` `WARMUP_ZONE_EXCL_IDS` :1352 · `warmupWarnZones` :1394 ·
  `warmupWarnText` :1418 · `warmupContraindicated` :1466 · `WU_POS` :4741 · `WU_RETIRADAS` :4751 · `WU_RECIPES`
  :4766 · `wuRecipeCode` :4817 · `wuResolveRecipe` :4855 · `wuListaVigente` :4904 · `wuReordenar` :4930 ·
  `wuQuitar` :4940 · `wuAgregar` :4946 · `wuCambiar` :4955 · `wuOpcionesCambiar` :4972 · `wuOpcionesAgregar`
  :4993 · `wuOwnConGuardado` :5006 · `wuElegirLista` :5017 (persona > coach > receta).
- Calentamiento, pantalla: `app-6-extra.js` `WARMUP_LIBRARY` :2465 · `buildWarmup` :2595 · `wuOptsFor` :2619 ·
  `renderWarmup` :2683 (la lista propia :2709) · `wuGuardarPropia` :2857 · `wuVolverApp` :2868 · arrastre
  `wuDragIniciar` :2937 / `wuDragMover` :2955 / `wuDragSoltar` :2981. Coach: `app-3-coach.js` :4122 (la ficha
  lee la lista propia) · `renderRfWarmup` :4457.
- Lo que la app lee de la nota: `avi-core.js` `GEN_EMBARAZO_RE` :674 · `GEN_POSTPARTO_RE` :691 ·
  `GEN_EMBARAZO_FIN_RE` :720 · `GEN_PERDIDA_RE` :729 · `GEN_CARDIAC_RE` :744 · `GEN_COND_KEYS` :745 ·
  `GEN_MIN_REPS8_KEYS` :750 · `GEN_LIMIT_KWS` :764 · `GEN_NERVE_RE` :825 · `GEN_EXCL_TYPES` :1097 ·
  `painZoneKeys` :1560 · `limitationsFor` :1574 · `GEN_COND_CLIENT` :1627 · `LIM_CANON` :1708 · `_limCanon`
  :1726 · `parseLimitations` :1731 · `genLimitationNote` :1800 · `limitationCoachAlert` :1838 ·
  `COND_REVIEW_DAYS` :1880 · `limitReview` :1906 · `limitReviewAsk` :1929.
- Rápidos: `app-4-entreno.js` `QUICK_WORKOUTS` :2095 · `buildQuickRoutine` :2142 · `startQuickWorkout` :2201.
  `avi-core.js` `quickWorkoutFit` :6686 · `quickWorkoutsFor` :6726. Dolor en el entreno: `app-6-extra.js`
  `_painForEx` :679.
- Las frases reales de la nota con las que se probó v739 están en la suite (`avi.test.js`, busca `_limCanon`).

---

## BASELINE MEDIDO HOY (6-dic-2026) — créelo, NO lo vuelvas a medir

Medido por el orquestador con `SELECT` de solo lectura sobre producción. **Si tu trabajo contradice un
número de aquí, dilo explícitamente: eso es un hallazgo en sí mismo.** Unidad entre paréntesis.

- HEAD limpio en **`d2ca61a` (avi-v770)**, en producción desde el 5-dic. Suite 1745.
- `user_data`: **46 personas** (filas sin rol coach). **33** tienen al menos una sesión; **942 sesiones** en total.
  Última sesión: 2026-12-04 23:41 UTC.
- Desde v752 (16-nov): **162 sesiones** de **20 personas**. Desde v761/v762 (29-nov): **47 sesiones** de **16
  personas**; **41** de esas 47 llevan `kcal` (6 no).
- Rutinas: **46 personas** con rutinas, **1.383 ejercicios** en rutinas. `reps` es **un número en los 1.383**
  (el tope; 0 con texto de rango). **19 ejercicios** llevan `repsMin`/`repsMinDeTope`, **todos de 1 persona**.
- Claves de un ejercicio dentro de una sesión guardada: `bar, barOk, corte, icon, id, muscle, name, salto, sets,
  track, warm` — **no hay `met`**, aunque v763 dice que «el met viaja en la sesión». **10 ejercicios** con `salto`
  desde el 16-nov (unidad: ejercicio dentro de una sesión).
- Cardio desde el 29-nov: **12 ejercicios** con `track` = `cardio`, **todos «Bicicleta Estática»**; **5 sesiones
  rápidas** (`routineId` que empieza por `qw_`). **0** usos de Caminar o Trotar.
- Calentamiento: **20 rutinas** con `warmup` puesto por el coach. 🔎 **12 personas tienen `warmupOwn`** (lista
  propia) en **20 rutinas**, listas de 5 a 12 piezas. **Las 12 entrenaron después del 29-nov** (de 16 que
  entrenaron) y las 12 filas cambiaron después de v761. **2** de ellas tienen nota de lesiones.
- Notas (`profile.notes`, unidad = personas): **13** con nota · **8** mencionan rodilla · **4** espalda/hernia/
  ciática · **1** presión o corazón · **0** embarazo o parto. **21** tienen `limitReviewedAt`. **2** tienen la
  clave `painCare`, **0** con reportes de dolor dentro. **0** en descarga (`deload`).
- **32 mujeres**, **10** de ellas con nota. **5 menores** de 18 (por `profile.age`).

### Ya conocido — NO lo reportes
- La alerta del corazón **solo avisa y recomienda valoración médica; no quita nada**. Decisión del dueño (5-nov).
  «Dolor de pecho» a secas **no** dispara, a propósito (`GEN_CARDIAC_RE`, comentario :739).
- Con `hueso` NO hay mínimo de 8 repeticiones: ahí la carga progresiva es el tratamiento (Laura).
- El aviso de salto grande es **solo del coach** (v752). La regla de la doble progresión la **aprobó el dueño** el
  16-nov: no se discute la regla, se audita que el código la cumpla.
- Los harness del entreno del día fallan en festivos colombianos (la app no programa entreno): **el 8-dic es
  festivo**. No es un defecto.
- Registro de alimentos y Comunidad están **congelados**; el generador de rutinas ya se auditó (v746). Nadie
  registra comidas: no audites el registro de comidas.
- Los falsos positivos 6 a 10 de la R17 siguen vigentes (historia del repo, protección de contraseñas
  filtradas, nutrición/comunidad congeladas, no perseguir a quien no abre, «faltan tests» sin víctima).

---

## PREGUNTAS DEL ORQUESTADOR (son HIPÓTESIS: pueden ser falsas)

### E1 · Los números del entreno
1. **La doble progresión con los historiales reales.** Para las 20 personas que entrenaron desde el 16-nov,
   corre `progressionPlan` (en Node, cargando `avi-core.js` como lo hace la suite) sobre su historial y rutina
   reales: ¿qué le propone HOY a cada ejercicio, y es lo que dice la regla? Busca a quien **nunca puede subir**
   (series sin anotar, series de aproximación contadas, ejercicios sin peso, por tiempo, asistidos, a una
   mano, cambiados de puesto por v730) y a quien **subiría de más** (salto del equipo mal escogido, reps
   tecleadas de más). ¿Qué pasa con la persona de los 19 `repsMin`?
2. **Los 10 `salto` desde el 16-nov.** ¿Qué fueron, el aviso era cierto, y el coach se enteró?
3. **Las calorías del cardio.** Recalcula `sessionKcal` sobre las 47 sesiones desde el 29-nov y compáralo con
   el `kcal` guardado y con una cuenta a mano (MET × kg × horas): ¿algo absurdo? ¿Por qué 6 de 47 no tienen
   `kcal`? ¿Si el `met` no queda en la sesión, una sesión de Trotar recalculada después (curación, gráficas,
   resumen semanal) se cuenta como bicicleta o con el respaldo? Prueba el flujo de Caminar/Trotar en el
   navegador local: nadie lo ha usado en producción.
4. **Duración y ritmo.** ¿La duración estimada de las rutinas reales (`estimateWorkoutMinutes`) se parece a la
   duración real (`durationSec`) de esas mismas rutinas? ¿El cardio la infla o la deja corta?
5. **Las calorías del plan.** ¿A cuántas personas les toca hoy el IMC < 18,5 y qué ven? ¿Con embarazo la comida
   cumple ≥ gasto × 1,05 en todos los caminos (objetivo de bajar, de subir, IMC bajo a la vez)?

### E2 · La seguridad del entreno
1. 🔎 **¿Las 12 listas propias son de verdad?** En una semana, 12 de las 16 personas que entrenaron tienen
   calentamiento propio. ¿Lo personalizaron a propósito, o algo lo guarda sin que la persona lo decida (un
   arrastre al hacer scroll con el dedo, un toque en «Cambiar», un guardado al abrir)? Compara cada lista con
   lo que la receta o el coach le darían hoy: si son iguales o casi, es un guardado accidental. Pruébalo en el
   navegador local con eventos táctiles reales (scroll vertical sobre la lista). Y dinos qué les cuesta:
   con persona > coach > receta, **¿esas 12 quedaron congeladas** (ya no les llega lo que cambie el coach ni
   la receta)?
2. **¿La lista propia pasa por el filtro de lesiones?** Si la persona agrega una pieza contraindicada, o si la
   lesión se declara (nota del coach o reporte de dolor) DESPUÉS de guardar su lista, ¿el calentamiento sigue
   mostrando la pieza? Mira a las 2 personas que tienen lista propia y nota. ¿Y la lista del coach
   (`routine.warmup`)?
3. **Lo que la app lee de las 13 notas reales.** Para cada una: zonas, condiciones, nervio, corazón. ¿Se le
   escapa algo que está escrito, o lee algo que no está (falso positivo que le quita ejercicios)? La persona
   con presión o corazón: ¿qué ve exactamente en rutina, rápidos y calentamiento (sin HIIT, mínimo 8 reps)?
   ¿Los saltos de tijera que entraron en v761 le llegan a quien no debe (presión, piso pélvico, embarazo,
   rodilla, menores)?
4. **Embarazo y postparto** (0 casos hoy: matriz sintética). Una embarazada, una postparto y una pérdida: ¿qué
   le quitan y qué le dicen en rutina, rápidos, «Cardio a tu ritmo» (Trotar), calentamiento y comida? ¿Algo
   la nombra de una forma que no debe (v729: la app lee el parto y la pérdida sin nombrárselos)?
5. **La vigencia y los rápidos.** De las 21 con `limitReviewedAt`, ¿a quién le toca hoy «Revisar condición» o
   «¿Sigue igual?» y es cierto? En los rápidos (v726, v741, v749): ¿Trotar se le ofrece a quien tiene rodilla o
   presión? ¿La llanta a menores de 16 y Principiantes?

---

## REGLAS DURAS (las de la R17, con estos cambios)

1. 🔒 **SOLO LECTURA contra producción.** `SELECT` sí. Nada que escriba, ni dentro de una transacción deshecha.
2. 🔒 Cero cuentas nuevas, cero correos, cero cambios de contraseña, cero mensajes o avisos a nadie. Ni la cuenta QA
   escribe.
3. 🔒 **NO toques el código del repo.** Solo escribes tu informe. Un script propio va en tu carpeta temporal, no
   en `scripts/`. Para correr funciones de `avi-core.js` en Node, cárgalo como lo hace `avi.test.js` (sin
   copiarlo al repo).
4. 🔒 Evidencia verificable en cada hallazgo (`archivo:línea`, la consulta y su resultado, o la salida del
   comando), nombres verbatim, y **cómo intentaste tumbarlo**.
5. ⚠️ Toda medición lleva **control de discriminación y de cobertura**. Un cero sin control no vale. En SQL,
   `NOT (condición)` sobre una clave ausente descarta la fila en silencio; `?` es verdadero aunque el valor sea
   `null`. Las fechas de `history[].date` son ISO en UTC.
6. ⚠️ No corras matrices de sabotaje (`_sabotaje-*`): mutan el árbol y el otro agente lo está leyendo.
7. ⚠️ Navegador solo en `localhost` con tus puertos; el sello `cloudWriteSealed` impide escribir a producción
   desde ahí: **no lo desactives**.
8. ⚠️ En el Bash de esta máquina las barras invertidas dentro de un heredoc se destrozan: un script con `\` va a
   un archivo escrito con la herramienta de escribir.
9. ⚠️ Las notas de salud son datos sensibles: en tu informe va el seudónimo y la frase **resumida** (la zona, la
   condición), nunca la nota copiada entera.

---

## CÓMO ENTREGAS (obligatorio, y va PRIMERO)

**Antes de investigar nada, CREA tu archivo con el esqueleto vacío. Después, escribe en el archivo al
cerrar CADA pregunta, no al final.** En cuatro rondas los agentes se cortaron por el límite de la cuenta y lo
que no estaba escrito se perdió.

Tu archivo: `docs/auditoria-entreno-2026-12-06/E1-numeros.md` o `…/E2-seguridad.md`

```
# <código> · <área> — <tus roles>
## Veredicto en una frase
## Los 3 más grandes
   (cada uno: qué es · a quién le pasa HOY (seudónimo) · evidencia · cómo intenté tumbarlo · qué costaría)
## Todos los hallazgos
   (tabla: severidad 🔴/🟡/🟢 · qué · dónde · ¿hay víctima hoy?)
## Respuesta a las preguntas del orquestador
   (una por una: CIERTA / FALSA / NO SE PUDO MEDIR, con la evidencia)
## Lo que verifiqué y está SANO (con números)
## Sospechas sin medir
## Qué NO miré y por qué
```

Al terminar, tu **última respuesta** es un resumen de máximo 15 líneas: el veredicto y los 3 grandes.
**Escribe en español de Colombia, en lenguaje de producto.** El dueño es entrenador, no desarrollador.
