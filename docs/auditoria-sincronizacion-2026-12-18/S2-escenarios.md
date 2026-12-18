# S2 · Código y escenarios — Julián (QA estático) + Lucas (QA funcional)
Ronda R26 «Sincronización: que nada se pierda» · 18-dic-2026 · HEAD `213b291` (v815)

## Veredicto en una frase
🔴 La sincronización protege bien lo que cerraron v566-v625 (vaso de agua, lápidas, mensajes, peso borrado), pero quedan tres agujeros que pierden datos EN SILENCIO: (1) los cambios que el asesorado hace a su propio plan no suben (alias de memoria desde v623), (2) dos aparatos —o el panel del coach con la ficha abierta— se pisan la columna entera (historial, récords, medidas, peso, plantillas, pagos), y (3) cerrar la app a mitad de guardar puede borrar un pago que el coach acababa de cobrar. Todo reproducido en Node con las funciones reales (carpeta temporal `r26-s2`); nada visto todavía en un teléfono real.

## Los 3 más grandes

### 1 · 🔴 «Mover a hoy», «guardar el reorden para la próxima» y «ajustar series» no suben a la nube (desde v623)
- **Qué le pasa a la persona:** toca «Mover a hoy» (o confirma «¿Guardar estos cambios para la próxima vez?»), ve el cambio, sale; al reabrir, el plan vuelve a como estaba, sin aviso.
- **A quién / cuándo:** a cualquiera que use esas tres acciones desde v623 (commit `9c1012f`). Víctima confirmada: ninguna (no hay login en un teléfono); S1 puede buscar planes que nunca cambian pese a «Mover a hoy».
- **Evidencia:** `rowToClient` comparte el arreglo (`avi-core.js:8836-8843`); la base lo guarda tal cual (`app-3-coach.js:940`, `app-1-infra.js:1492,1569`); `tocoRutinas` se compara contra sí misma (`app-1-infra.js:1487`) → `sendRoutines=false`. `s1b.js`: HEAD escribe solo `upsertOwn:profile`; control v622 escribe `profile,routines`.
- **Cómo intenté tumbarlo:** el control v622 sí sube (el escenario ve el defecto); busqué un clon del arreglo en el camino (no hay); las otras dos vías (reasignar el arreglo, arranque sucio con base de localStorage) sí suben.
- **Costo:** bajo: guardar la base como copia (`JSON.parse(JSON.stringify())`) en `_authBaseSet` + test que edite en sitio.

### 2 · 🔴 Dos aparatos de la misma persona, o el panel del coach con la ficha abierta, pisan la columna ENTERA
- **Qué le pasa a la persona:** la sesión de ayer en el celular desaparece porque la PC (abierta desde antes) guardó otro entreno; el récord que batió la asesorada desaparece porque el coach corrigió OTRO récord con la ficha abierta hace días; el pago del celular del coach desaparece porque la PC cobró un abono.
- **Evidencia (`s2.js`, `s4.js`, HEAD):** historial nube `hA,h0` → tras la PC `hB,h0`; récords `e1` reemplazado por `e2`; celular sin red + PC escribe + vuelve la red con la app viva → la sesión de la PC se pierde (`_flushAuthOnline`, `app-3-coach.js:681-700`, solo fusiona perfil/rutinas); coach con ficha vieja pierde récord (4a), medida (4b) del asesorado (`_persistCoachWrite` sube `v[id]` sin leer la nube, `app-1-infra.js:1696-1705`; `_heavyLoaded` carga UNA vez por sesión, `app-3-coach.js:1419-1431`); pagos (4c), plantillas (4e), biblioteca `e` (4f).
- **Controles:** reabrir con arranque sucio SÍ conserva todo con `mergeAuthRow`, y con una fusión ingenua pierde (`s2ctl.js`); cobro con panel viejo vs vaso de agua: v623 lo conserva, v622 lo pierde (`s4.js old`).
- **Cómo intenté tumbarlo:** busqué un refresco del historial/récords en `_pollAuthClient`/`_pollAuthCoach` (solo mensajes, `coachReadAt` y rutinas) y una fusión al escribir (solo `msgs`, v625).
- **A quién:** nadie reportado; lo más probable es el patrón del coach. S1 debe buscar `prs`/`medidas`/`nutrition` que se encogen un día a otro.
- **Costo:** medio. Las fusiones puras ya existen (`mergeHistory`, `mergePRs`, `mergeBodyweight`, `mergeMedidas`): falta aplicarlas AL ESCRIBIR, como `_msgsUnionCloud`. Plantillas y pagos necesitan ids/lápidas.

### 3 · 🔴 Cerrar la app a mitad de guardar borra un pago que el coach acababa de cobrar
- **Qué le pasa a la persona:** el coach cobra; la asesorada toma agua y minimiza la app (el cierre dispara un guardado que primero LEE la nube y luego escribe); el teléfono muere entre las dos cosas. Al reabrir, el pago desaparece de la nube.
- **Evidencia (`s67.js` P7, `s7ctl.js`):** `_mergeOwnWithCloud` adelanta la base a la nube (`app-1-infra.js:1492`) antes de que `upsertOwn` termine (`:1567`); la copia local sigue vieja; al reabrir `mergeOwnRow3` cree que la persona borró el pago. REAL → `["nov"]`; CONTROL con la base sin adelantar → `["nov","dic (coach)"]`.
- **Cómo intenté tumbarlo:** si el envío FALLA (no muere) el `catch` refresca la copia y no pasa nada; solo ocurre con muerte real del proceso en una ventana de 1-2 viajes de red. El comentario `app-1-infra.js:1426-1428` («no se pierde nada») es falso para este caso.
- **Costo:** bajo: adelantar la base solo tras confirmar el envío.

## Todos los hallazgos
| Severidad | Qué | Dónde | ¿Víctima hoy? |
|---|---|---|---|
| 🔴 | Cambios del asesorado a su plan (mover a hoy, guardar reorden, ajustar series) no suben: alias base↔ficha | `app-1-infra.js:1487,1492,1569` · `app-3-coach.js:940` · `avi-core.js:8836` | Sin confirmar; posible desde v623 |
| 🔴 | Dos aparatos pisan historial/récords/peso/medidas (la escritura no lee la nube) | `app-1-infra.js:1571-1576` · `app-3-coach.js:681-700` | No reportada; S1 debe medir |
| 🔴 | Panel del coach con ficha abierta pisa récords/medidas/nutrición/fotos | `app-1-infra.js:1696-1705` · `app-3-coach.js:1419-1431` | No reportada; S1 debe medir |
| 🔴 | Matar la app entre «leer nube» y «escribir» borra el pago/cambio del coach | `app-1-infra.js:1474-1494,1560-1570` | No reportada |
| 🟡 | Cola del coach: con el reloj del asesorado ATRASADO el reenvío viejo pisa el récord nuevo (`updated_at` = hora del teléfono, sin trigger que lo corrija) | `avi-core.js:14778-14800` · `app-1-infra.js:617-622,703-709` | Posible con cualquier reloj mal |
| 🟡 | Cola del coach: un cobro/edición de ficha hecho sin red queda «retenido» si el asesorado tocó su perfil después (casi diario); descartar = perder el cobro | `app-3-coach.js:1208-1213` (no fusiona, solo mira `updated_at`) | Posible |
| 🟡 | Coach en dos aparatos: pagos (una clave), plantillas (arreglo entero) y biblioteca `e` → gana el último | `avi-core.js:4943-4954` · `app-1-infra.js:1521,1535` | Posible |
| 🟡 | Rutinas: cuando el teléfono SÍ gana (reasignación, arranque sucio) el arreglo entero pisa cambios, borrados y altas del coach | `avi-core.js:4957-4964` | Posible (descarga programada, cura de nivel) |
| 🟡 | Relojes: fusiones por `mAt` (peso, medidas, fotos): el teléfono adelantado gana siempre, el atrasado pierde siempre; una lápida con reloj adelantado entierra un pesaje nuevo | `avi-core.js:7766-7785` | Requiere dos aparatos + reloj malo |
| 🟡 | Récords que se van sin lápida: `sanitizePrs` los borra al arrancar (P8) | `app-3-coach.js:621-625` · `avi-core.js:5836-5872` | Probable caso Elena Romero |
| 🟢 | Reabrir sin red y que vuelva la red con la app viva: no sube hasta el siguiente arranque | `app-3-coach.js:682` | Retraso, no pérdida |

## Respuesta a las preguntas del orquestador
### P1 · Rutinas como una sola pieza — **CIERTA, y hay algo peor que lo que se sospechaba**
Método: scripts en `%TEMP%\...\r26-s2\` (`harness.js`, `s1b.js`, `s1c.js`). Corren las funciones REALES de `app-1-infra.js` / `app-3-coach.js` (`_persistAuthUser`, `_mergeOwnWithCloud`, `_flushAuthOnline`, el bloque de arranque «sucio» de `app-3-coach.js:898-941`) y `avi-core.js` HEAD, contra una nube de mentira (filas en memoria, `upsertOwn` = reemplazo de columna). Control: las mismas funciones de `d071aca^` (v622, antes de la fusión de tres vías).

**Qué escribe el teléfono dentro de `routines`** (todo lo que existe en el código):
| Qué | Dónde | ¿Cómo toca el arreglo? |
|---|---|---|
| «Mover a hoy» (cambia `day` de dos rutinas) | `app-4-entreno.js:2025` | EN SITIO |
| «¿Guardar estos cambios para la próxima vez?» tras reordenar/cambiar ejercicio (v806/v808) | `app-4-entreno.js:3066` (`stored.exercises=`) | EN SITIO |
| Ajustar series/reps desde Progreso (`saveAdjLoad`) | `app-2-login.js:1497-1498` | EN SITIO |
| Descarga programada (`applyDueDeload`) | `app-4-entreno.js:146` | REASIGNA `client.routines` |
| Cura de nivel (`healRoutineLevel`) | `app-4-entreno.js:182` | REASIGNA |
| Libre / coach-en-su-entreno guarda una rutina (`saveRoutine`) | `app-3-coach.js:4639-4642` | push + `sortRoutinesByDay` (reasigna) |
No tocan `routines`: el reorden/cambio «solo por hoy» (v806/v808 trabajan sobre una COPIA, `app-4-entreno.js:2989`), `todayPick*` (`ax_todaypick` es solo local), `swapLog`, ánimo, calentamiento (van en el perfil o en localStorage).

**Resultado A — la hipótesis del orquestador es CIERTA donde el teléfono «gana».** Si la lista cambió en el teléfono respecto de la base, gana el arreglo ENTERO del teléfono y la nube pierde lo del coach (salida de `s1c.js`, HEAD):
```
D+coach CAMBIA r2  -> r1@Sábado | r2:e3+e18 (el Crunch viejo; el Remo del coach se fue)
D+coach BORRA r3   -> r3 VUELVE
D+coach AGREGA r4  -> r4 desaparece
E+(los tres)       -> idéntico (arranque «sucio» tras tocar sin red)
```
Es decir: cambio de ejercicio, rutina borrada que resucita y rutina nueva que desaparece. Sin aviso para nadie. «Vuelve la rutina borrada» = CIERTO.

**Resultado B — y esto NO estaba en el briefing: la fusión casi nunca llega a decidir, porque el teléfono no detecta sus propios cambios en sitio. 🔴**
`rowToClient` (`avi-core.js:8836-8843`) deja `client.routines` = el MISMO arreglo que `row.routines`; el arranque guarda la base con ese mismo arreglo (`app-3-coach.js:940`, `_authBaseSet({...routines:row.routines})`) y tras cada envío también (`app-1-infra.js:1569`, `routines: patch.routines||_b.routines` = `client.routines`). `_authBase` vive en memoria (`app-1-infra.js:1451-1457`) → la base y la ficha comparten objetos. Editar «en sitio» (mover a hoy, guardar el reorden, ajustar series) cambia también la base, `tocoRutinas` (`app-1-infra.js:1487`) da `false`, `sendRoutines=false`, y `patch.routines` no se manda.
```
s1b.js · HEAD (v815)                                   | s1b.js · CONTROL v622
A. mover a hoy: nube queda r1@Lunes/r3@Viernes (igual) | nube r1@Viernes / r3@Lunes (SUBE)
   escribió solo: upsertOwn:profile                     |   escribió: upsertOwn:profile,routines
   al REABRIR la app ve el plan viejo                   |   al reabrir ve su cambio
B. «guardar el reorden para la próxima»: NO sube        | SUBE
C. ajustar series 3→5: la nube sigue en 3               | 5
D. reasignar client.routines: SUBE                      | SUBE
E. cambio SIN red y reabrir con red: SUBE (base de LS)  | (cae a la nube)
```
La bandera «sucio» se apaga tras el guardado del perfil (`_udMaybeClean`, `app-1-infra.js:1406`), así que ningún arranque posterior lo recupera: **el cambio se pierde en silencio al cerrar y abrir la app.** Efecto colateral que protege: justo porque casi nada «en sitio» sube, las ediciones de las 17 rutinas del 18-dic en la nube no las pisa un teléfono que solo hizo un vaso de agua (control 1a de `s1_rutinas.js`: solo el vaso sube; la rutina del coach queda). Pero lo mismo dicho al revés: la v623 dejó al asesorado sin poder guardar sus propios cambios de plan salvo que reasigne el arreglo.
Cómo intenté tumbarlo: (1) el control v622 SÍ sube A/B/C → el escenario discrimina; (2) busqué una segunda vía que mande rutinas (`_flushAuthOnline`, el arranque sucio) → solo con base de localStorage (E) o reasignación (D); (3) busqué un clon del arreglo entre `rowToClient` y `_authBaseSet` (`_applyAuthClientDB`, `initClientView`) → no lo hay; (4) los tests de v623 (`avi.test.js:20190-20240`) usan una base leída de `ax_udbase_*` (JSON, sin alias) y por eso no lo ven. **No lo vi en un teléfono real** (sin login en la cuenta QA); está reproducido con las funciones reales y falta confirmarlo con un caso vivo («mover a hoy» y reabrir).

### P2 · Dos aparatos de la misma persona — **CIERTA: se pierde, no se duplica**
`s2.js` (HEAD): 2a celular entrena, PC (abierta antes) entrena → nube `hB,h0`: la sesión del celular se pierde. 2b récords y peso igual (reemplazo de columna, `app-1-infra.js:1571-1576`). 2c celular sin red + PC escribe + vuelve la red con la app viva → pierde la PC. 2d con reabrir (arranque sucio) → `hB,hA,h0`, todo conservado (control con fusión ingenua pierde). 2e la MISMA sesión (mismo id) en los dos: gana la versión más reciente por `date` (`already.date=new Date()` en cada guardado, `app-4-entreno.js:3213`) → `doneSets=9`, sin encogerse. «Se duplica»: FALSA en este camino, porque cada aparato acuña ids propios y el reemplazo de columna elimina al otro; solo duplicaría si se fusionara. El mismo patrón del control v622 (`s2.js old`) da idéntico resultado: no es regresión, es diseño desde siempre.
### P3 · La cola de reintentos — **CIERTA en dos formas; sobrevive a cerrar la app**
La cola `_cwq*` existe SOLO para el coach (`app-3-coach.js:1084-1260`); el asesorado usa la bandera `ax_udirty_*` + copia. Persiste en `localStorage` (`ax_cwq_<uid>`) y se reintenta al entrar (`:1315`) y al volver la red (`:1224`): sobrevive. Una entrada por columna+asesorado (`coachQueuePut`).
- **Reenvía una escritura vieja sobre una nueva:** `s3.js` 3A. Reloj del asesorado bien → «retenida» (correcto, protege el `e2`). Reloj del asesorado ATRASADO 1 día → `ok:1`, el récord nuevo del asesorado se pierde. Causa: `updated_at` lo pone el teléfono que escribe (`app-1-infra.js:617-622,703-709`) y el único trigger de `user_data` no lo toca (SQL de solo lectura: `user_data_campos_del_coach` no menciona `updated_at`); la regla `t <= entry.ts` (`avi-core.js:14796`) compara dos relojes de teléfonos.
- **Se queda atascada y el cambio se pierde:** 3B. Un cobro hecho sin red (`ax_c`) con el asesorado usando la app después (cualquier guardado de perfil, hasta el «visto») queda «retenida» con el reloj bien o mal; para `ax_c` no hay `baseHash` (`avi-core.js:14796`) ni se usa `mergeOwnRow3` en el reenvío (`app-3-coach.js:1208-1213`). La salida es «descartar» = perder el cobro. Se borra sola solo si la nube ya tiene lo mismo o si se borra la ficha.
- Tumbarlo: reloj bien + columna intacta → sube (`baseHash`); `msgs` y `cs:*` están exentos y fusionan.
### P4 · Panel del coach abierto por días / plantillas / coach_settings — **CIERTA, con una buena noticia**
`s4.js`: cobro con panel viejo vs vaso del asesorado → SE CONSERVA (v623 funciona; v622 lo perdía). Pero la copia vieja que arrastra el coach pisa: récords (4a), medidas (4b), y lo mismo aplica a nutrición y fotos (misma ruta, `_heavyLoaded` una vez por sesión). Plantillas (`ax_tpl`, `app-1-infra.js:1521`): con celular y PC, `Plantilla 1 | Plantilla de la PC` (la del celular se pierde). `coach_settings`: la v589 fusiona en el servidor POR CLAVE, así que dos claves distintas conviven (`nequi` + `cn`, 4f); la MISMA clave (biblioteca `e`, 374 ejercicios + custom) gana el último. El briefing decía «objeto entero»: ya no es así. Pagos (`payments`): coach en dos aparatos, gana el último (4c).
### P5 · Relojes desfasados — **CIERTA: adelantado gana siempre, atrasado pierde siempre**
`s5.js` con `mergeBodyweight`/`mergeMedidas` reales: 5a teléfono +1 día guardó 80, la PC corrige a 78 una hora después → queda 80. 5b teléfono −1 día corrige a 78 después de que la PC guardó 80 → queda 80. 5c lápida con reloj adelantado vs pesaje nuevo con reloj bien → gana la LÁPIDA (el peso nuevo queda invisible). 5d medidas igual. Control: relojes bien → 78. Alcance real: solo cuando el MISMO id se edita en dos aparatos (poco común) → 🟡. El caso con más daño es el de la cola del coach (P3). Lo de `history.date` y rachas ya está en la ronda del 17-dic.
### P6 · Entrenar sin internet y volver — **FALSA para un solo aparato (llega todo, una vez); CIERTA con dos aparatos (P2)**
`s67.js`: 3 entrenos + récord + peso sin red → nube sigue en `h0`, bandera sucia en LS; al volver la red con la app viva (flush dos veces) → `h3,h2,h1,h0`, 1 récord, 1 peso, UNA escritura, bandera apagada: llega una vez, sin duplicar. El orden lo da `date` (más nuevo primero). Matiz 🟢: si se cierra y reabre SIN red y luego vuelve la red con la app viva, NO sube (la bandera sucia está en LS pero `_authDirty` en memoria arranca en `false`, `app-3-coach.js:652,682`): espera al siguiente arranque con red, donde sí se fusiona. Retraso, no pérdida.
### P7 · App cerrada a mitad de guardar — **CIERTA: queda a medias y puede borrar un pago** (ver «Los 3 más grandes», #3)
La lectura de la nube y la escritura son dos viajes; la base se adelanta entre ambos. Evidencia `s67.js` P7 + `s7ctl.js` (control). Lo que NO queda a medias: el historial/récords/peso (el guardado parcial deja bandera y copia antes de escribir, `app-1-infra.js:1408-1417`).

### P8 (extra del coordinador) · ¿Por qué otras rutas puede desaparecer un récord SIN lápida, y puede resucitar?
**Sí hay una ruta, y es probablemente la de Elena Romero (e8, 25 kg×12): la auto-cura de valores imposibles.** Cada vez que el asesorado ARRANCA, `_applyAuthClientDB` (`app-3-coach.js:577-625`) corre `sanitizeHistory` y luego `sanitizePrs(prs, historialSaneado)`. `sanitizeHistory` blanquea una serie cuyo kg es ≥ 4× la mediana de las otras series del mismo ejercicio ese día (`avi-core.js:5231-5240`); `sanitizePrs` borra el récord entero si su kg ≥ 4× el mejor kg que sobrevive en el historial (`:5836-5872`), y lo persiste con `svNow('ax_pr')` sin lápida (`app-3-coach.js:629`).
Reproducción (`s8.js`, datos sintéticos): sesión con series 5/5/**25** kg (el 25 es el tecleo) → `sanitizeHistory` corrige 1 valor (el 25 queda en blanco) → `sanitizePrs` quita el récord e8 25 kg → «removed: 1», sin lápida. Control: un récord legítimo de 8 kg con el mismo historial → 0 quitados (el comparador discrimina). Encaja con el caso: 25 kg presente el 29-oct, ausente el 31-oct, y un récord nuevo de 5 kg ×15 el 13-nov (el mejor real de su historial).
Otras rutas sin lápida (por código): (a) `prsRemapRetired` mueve el récord de un ejercicio retirado a otro id (`app-3-coach.js:621`, `app-2-login.js:73`): en la fila desaparece la llave vieja y aparece la nueva; (b) `delete DB.prs[CUR.clientId]` al eliminar al asesorado (`app-3-coach.js:3335`); (c) el reemplazo de columna de P2/P4a (un aparato con copia vieja o sin ese récord lo quita de la nube); (d) `healStalePrs` solo sube valores, nunca borra; no existe borrar sesión del historial desde el cliente (busqué `splice`/`filter` sobre `DB.history[...]`: ninguno); cambiar el ejercicio o su unidad (v784) NO borra: crea un récord nuevo en la unidad nueva.
¿Puede una copia vieja resucitarlo? **Sí, pero poco tiempo.** `mergePRs` es una unión y sin lápida `applyPrTombs` no lo tapa (`s8.js`: «vuelve»). Un aparato que lo tenga en memoria (app viva, ver P2b) lo reescribe a la nube; al volver a arrancar el asesorado, `sanitizePrs` lo quita otra vez. Mientras tanto el coach (que carga récords de la nube sin sanear, `app-3-coach.js:1419-1431`) puede verlo reaparecer. Recomendación: que `sanitizePrs` deje lápida (con `prTombsMerge`) para que la copia vieja no lo reponga, y que el historial conserve el valor original corregido en un campo (`valorOriginal`) para que el coach pueda ver qué se blanqueó.

## Lo que verifiqué y está SANO (con números)
- Vaso de agua/hábito del asesorado NO pisa rutinas del coach (control 1a: nube conserva e52 y guarda el vaso; solo se escribió `profile`).
- Cobro del coach con panel viejo NO borra el vaso del asesorado (4d) — v623 protege; v622 lo perdía (control).
- Arranque sucio con `mergeAuthRow` conserva historial de los dos aparatos (2d: `hB,hA,h0`), y con fusión ingenua lo pierde (control).
- Entrenar sin red y volver, un aparato: 3 entrenos + récord + peso, 1 escritura, sin duplicados (P6).
- Cola del coach con reloj bien: protege el récord nuevo del asesorado (`held`, 3A); `msgs` y `coach_settings` por clave se fusionan en servidor (4f dos claves).
- La cola sobrevive a cerrar la app (`ax_cwq_<uid>` en localStorage; se reintenta al entrar y al volver la red).
- Las lápidas de récords se unen siempre en `mergeOwnRow3` (no probé el resurgimiento con lápida: ya cubierto por tests v620/v621).

## Sospechas sin medir
- Que el alias base↔ficha ocurra en un teléfono real (falta un login real o QA en producción; S1: ¿hay asesorados cuyos `routines` jamás cambian aunque usen «Mover a hoy»?).
- `_ensureClientHeavy`: no probé si la ficha vuelve a cargar al reabrirla; leí `_heavyLoaded[id]` una sola vez por sesión.
- Fotos (`ax_photos`) y nutrición con ficha vieja: mismo camino que récords/medidas, no corrí el escenario por separado.
- Si `coach_settings.e` (biblioteca) se edita desde dos aparatos con frecuencia real.
- Edición simultánea con `deload`/`levelHealed` en ambos lados.

## Qué NO miré y por qué
- Navegador/CDP: sin login no hay sesión y `cloudWriteSealed` impide escribir; usé las funciones reales en Node con una nube de mentira (las partes copiadas del código son solo el reemplazo de columna del servidor, `upsertOwn`/`updateClientRow`).
- Datos reales: es de S1. Solo hice SELECT de metadatos de triggers (`pg_trigger` de `user_data`).
- Comunidad y Registro de alimentos (congelados), push, tienda.
- El camino legado `sbSet`/blob (cerrado por RLS).
