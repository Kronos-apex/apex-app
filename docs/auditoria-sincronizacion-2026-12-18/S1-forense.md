# S1 · Forense con datos reales — Andrés DBA + Mateo Data
Ronda R26 «Sincronización: que nada se pierda» · 18-dic-2026 · Solo lectura (45 respaldos locales + 4 SELECT a la nube). Personas con seudónimo; quien no tiene seudónimo en la tabla va como `P-xxxxxx` (primeros 6 del id de cuenta).

## Veredicto en una frase
En 57 días **no se perdió ni una sesión, ni un pago, ni un peso, ni una foto, ni un mensaje, ni una venta, y no hubo ni una sola reversión A→B→A**: lo que el respaldo diario puede ver, está sano. Lo que sí apareció son tres rarezas chicas (un récord borrado sin lápida, una sesión que parece duplicada, 57 entrenos que nunca se cerraron) y un límite grande: un respaldo a las 8 p. m. es ciego a lo que pasa y se corrige DENTRO del mismo día, que es justo donde vive el riesgo de «rutinas como una sola pieza».

## Los 3 más grandes
1. **57 entrenos que se quedaron «abiertos» para siempre (🟡, sin pérdida de datos, sí de conteo).**
   - *Qué le pasa a la persona:* entrena, la app va guardando serie a serie, pero nunca llega el «cierre» (`finishedAt`). El entreno queda en su historial, pero las 3 cuentas que cuentan «entrenos terminados» (avi-core.js:6292, 6336, 12551) no lo suman y «Ya entrenaste hoy» no sale.
   - *A quién:* 17 personas. De las 423 sesiones nuevas desde el 22-oct, 57 (13 %) nunca recibieron el cierre; 10 más lo recibieron tarde. Nelson G. 14, P-8604e7 9, Lucía Ríos 6, Nadia Mejía 5.
   - *Evidencia:* las 343 sesiones nuevas con TODAS las series hechas cerraron bien (343/343), o sea el cierre automático del 100 % funciona; las 57 abiertas: 20 con ≥ 90 % de series, 11 con 75-90 %, 13 con 50-75 %, 13 con < 50 %. Ninguna al 100 %.
   - *Cómo intenté tumbarlo:* ¿se perdió la última escritura? Si fuera pérdida de sync, habría sesiones al 100 % sin cierre: hay 0. Lo más probable es que la persona deje de entrenar y no toque «Finalizar temprano» (hábito: 4 personas ponen 34 de las 57). **No lo puedo probar como falla de sync**: es una pregunta de producto (¿contar como entrenado lo que pasa de cierto %?).
   - *Costo:* una regla en `sessionFinished` (p. ej. ≥ 90 % de series cuenta). Decisión del dueño.
2. **El único récord borrado en 45 días se fue SIN lápida (🟡, sin víctima visible).**
   - *Qué:* Elena Romero, ejercicio e8 (elevaciones laterales): el 29-oct tenía 25 kg×12 (se ve como error de tecleo), el 31-oct ya no existía, el 13-nov salió uno nuevo de 5 kg×15 desde una sesión real. Fue arreglo legítimo del coach.
   - *El hallazgo:* desde v620 (16-sep) borrar un récord debe dejar lápida en `profile.prTombs`. **En los 45 respaldos y hoy en la nube hay 0 lápidas en 47 asesorados** (SELECT: `con_lapida 0 de 47`). O el borrado salió por un camino que no las deja, o la lápida se perdió. Solo existe `prfixDelete` (app-3-coach.js:3977) que la deja; no encontré otro camino que quite récords.
   - *Cómo intenté tumbarlo:* el récord no resucitó (el de 13-nov es otro, otra fecha y otra sesión), así que hoy no hay daño. Pero el mecanismo v620/v621 **nunca ha sido observado en datos reales**: sus pruebas son de laboratorio. Pendiente: que S2 revise si el borrado de ese día pasó por otra ruta.
3. **Una sesión que parece duplicada (🟡, 1 caso en 1.168).**
   - Elena Romero, 16-nov, rutina «Pierna»: sesión 1 de 16:05 a 18:01 (1 h 56) y sesión 2 de 18:14 a 18:31, 13 min después de cerrar la primera. Mismos 6 ejercicios, mismos kilos, 16/16 series, mismo volumen (4.815). Solo cambia dónde está un «0 kg». Es lo que pasa si las casillas de la sesión anterior quedan puestas y se vuelve a pulsar «Finalizar».
   - *Cómo intenté tumbarlo:* podría ser una persona que repite idéntico (casi imposible: 16 series iguales). Mecanismo NO confirmado en código. Una sesión de 1.168 no justifica alarma, sí un vistazo de S2 (segundo entreno de la misma rutina el mismo día).
   - *Costo:* bajo si se confirma (limpiar `log_*`/`done_*` al cerrar).

## Todos los hallazgos
| Sev. | Qué | Dónde | ¿Víctima hoy? |
|---|---|---|---|
| 🟡 | 57 entrenos sin cierre (13 % de los nuevos), no cuentan como terminados | historial de 17 personas | Sí, 17 (sin pérdida de datos) |
| 🟡 | Récord quitado sin lápida; 0 lápidas en toda la base | Elena Romero · e8 · 29→31-oct | No (no resucitó) |
| 🟡 | Posible sesión duplicada | Elena Romero · 16-nov · «Pierna» | 1 persona |
| 🟢 | `swapLog` se corta en 40 entradas por diseño (nunca se encogió en 44 pares) | avi-core.js:901 | No |
| 🟢 | Un respaldo diario no ve cambios dentro del día (límite de método) | todos | — |
| 🟢 | 9 huecos en los respaldos (días en que la PC no corrió) | ver abajo | — |

## Respuesta a las preguntas del orquestador
Cobertura: 45 respaldos (22-oct→17-dic), **44 pares consecutivos**, 47 asesorados + 2 cuentas de coach al final, 22 cuentas nuevas en el periodo. Huecos de respaldo (días sin archivo): 30-oct, 4-nov, 6-nov, 20-nov, 26-27-nov, 30-nov, 3-4-dic, 10-dic, 14-15-dic. Todo cambio entre dos archivos con hueco puede tener pasos intermedios que no veo.

**1. Lo que desapareció — FALSA.** Quitadas por tipo en los 44 pares: sesiones **0**, pagos **0**, pesos **0**, fotos **0**, mensajes **0**, cuentas **0**, ventas **0**, pedidos **0**, productos **0**, claves de `apex_data` **0**. Solo hay 3 tipos con quitadas: *rutinas* 30 (8 personas, todas el coach cambiando el plan: en cada intervalo salen rutinas viejas y entran nuevas, nunca quedó la persona con menos), *récord* 1 (hallazgo 2), *medida* 1 (Nelson G., 3-nov: la medida vieja sin id pasó a un id nuevo con lápida `del:true`, que es la migración v566, no pérdida). Además, ninguna sesión desapareció ni por el tope de 365.
**2. Lo que se encogió — FALSA.** 29 sesiones cambiaron entre días: 27 *crecieron* (se veían a medias a las 8 p. m. y siguieron; ej. 5→16 series) o cambiaron un milisegundo; 2 bajaron en volumen: 1.513→1.512,5 (redondeo) y P-782c6c 8.631→2.335 (el 1-dic alguien corrigió dos repeticiones tecleadas como «128» y «258»: el volumen se recalculó, las 22 series siguen). Rutinas con menos ejercicios: 2 casos (Pierna P-… 8→7 el 1-dic y Lucía Ríos 9→8 el 16-dic), ambos con reemplazo por el coach o por «mantener este orden» del teléfono; no se pierde series.
**3. Volvió atrás (A→B→A, ventana de 10 respaldos) — FALSA en el dato que importa.** 0 reversiones en historial, récords, pesos, medidas, fotos, rutinas, plantillas, `coach_settings` y pagos. Aparecieron 4 en `warmupOwn` (dario, Lucía Ríos, P-efcab7, P-8604e7: el calentamiento propio puesto y luego borrado entre el 5 y 11-dic): explicado, es la auto-cura de v771 (6-dic) que borra listas propias que fueron «solo un roce». 1 en `avatar` (Elena Romero, foto en base64 → ruta de storage: migración). 2 en `tier` y `wantsCoach` de P-bb867c: premium (4-dic) → libre (6-dic, 02:20 UTC) → premium (10-dic). Las tres marcas de hora son del panel del coach (`profile.updatedAt`) y el `tier` solo lo cambia el coach (app-3-coach.js:2262), así que parece decisión suya; **no concluyente**: si el coach no recuerda haberlo bajado a libre, eso sí sería una pérdida (ver sospechas).
**4. Duplicados — CIERTA solo en 1.** Sesiones: 1 par sospechoso (hallazgo 3) más 1 par real (Elena Romero, 1-ago, HIIT, 6 min, contenido distinto). Pagos: 0 duplicados. Ventas: 1 par igual (Colágeno, 15-nov, 31 segundos entre ambos) donde el primero ya nace `borrado:true`: el coach lo anuló, legítimo.
**5. Conflicto rutinas coach ↔ teléfono — NO SE PUDO MEDIR CON UN RESPALDO DIARIO.** Lo medible: 56 intervalos-persona con cambio de rutinas (18 personas); en 52 el teléfono también entrenó ese intervalo (sesión nueva), en 11 hizo un swap (`swapLog` creció) y en 3 el único cambio fue un reorden. Es decir: **la coincidencia es la norma (93 %)**, así que el defecto de «gana el teléfono entero» tiene exposición diaria. Pero: 0 cambios del coach se revirtieron en los datos (pregunta 3) y 0 rutinas del coach desaparecieron (pregunta 1). Lo que el respaldo no ve es un cambio del coach pisado y repuesto el MISMO día. Mi primer intento (comparar `swapLog` con la rutina) lo **descarté**: «Cambiar ejercicio» es solo por hoy salvo que la persona acepte «conservar» (app-4-entreno.js:3039 y `offerKeepReorder`), así que que la rutina vuelva al original es normal (65 «revertidos» eran falsos).
**6. Tienda y ventas — FALSA.** `coach_ventas` 0→26, `tienda_pedidos` 0→6, `coach_productos` 0→8 (primeras filas el 18-nov): 0 quitadas, 0 abonos que bajan, 0 ventas que reviven. Un `stock_entradas` bajó 40→19 (6-dic): el coach ajustó a 0 existencias (entradas = ventas vivas = 19); es `tienda_cargar_stock`, legítimo.
**7. Los cambios de hoy — CIERTA, siguen ahí.** SELECT a las ~18:40 UTC: las 17 rutinas «Full body funcional» de 17 personas tienen el Remo a una mano (e52) y ninguna conserva el Crunch (e18); las otras 2 «Full body» que no lo tienen son variantes anteriores. La plantilla del coach tiene e52 sin e18 (1 de 1). Hay 11 asesorados con una rutina «Pecho espalda» (no pude separar cuál es la de hoy sin un respaldo previo).

## Lo que verifiqué y está SANO (con números)
- 1.168 sesiones: 0 quitadas, 0 con series menos, 0 con ids repetidos dentro de una persona.
- 100 sesiones sin `sessionId` (todas anteriores a agosto): se emparejan por `id`, sin problema.
- Pagos: 11 agregados, 0 quitados, 0 duplicados, 0 reversiones.
- Pesos 7 agregados / 1 cambiado / 0 quitados; medidas 12 / 3 / 1 (migración); fotos 13 / 0 / 0; mensajes 71 / 0 / 0.
- `swapLog`: 15 personas, 101 entradas, 0 encogimientos (tope 40).
- **Controles:** en una copia en memoria planté una sesión borrada, una sesión con 2 series menos, un récord, un pago, una rutina y un peso borrados: el comparador los vio **6 de 6** (2 eventos reales → 8). Comparar un día contra sí mismo da 0 eventos. El detector A→B→A ve [x,x,y,x] y [x,∅,x], y no inventa en [x,y,y]; con una reversión plantada en la serie real de una rutina la encuentra y sin plantar no. El detector de duplicados pasó de 2 a 3 al copiar una sesión con otro id.

## Sospechas sin medir
- **Cambios del coach pisados el mismo día** (entre dos respaldos): invisibles a este método. Es lo que S2 debe reproducir con `mergeOwnRow3`. Dato de exposición: el 93 % de los intervalos con cambio de rutinas coinciden con actividad del teléfono.
- **P-bb867c** bajó de premium a libre el 6-dic sin que el coach lo haya dicho aquí: si no fue él, es un valor del coach pisado por un teléfono (preguntar al dueño; 1 persona).
- Por qué el borrado de e8 no dejó lápida (hallazgo 2).
- Si el 13 % de entrenos sin cierre incluye alguno que sí se cerró en el teléfono pero no subió (cola `_cwq*`): el dato no lo separa de «dejó de entrenar».

## Qué NO miré y por qué
- Respaldos de la nube `apex_data_backups` antes del 22-oct: el tiempo se fue en 45 respaldos × 11 colecciones; el comparador queda listo (`C:/Users/KRONOS/AppData/Local/Temp/claude/s/960547787206/scratchpad/r26-s1/`) para alimentarlo con ellos.
- `nutrition`, `msgs` de la nube de coaches, comunidad y registro de alimentos (congelados): no se compararon más allá de conteos.
- Estado intradía y la cola de reintentos: no existen en un respaldo; es de S2.
- El respaldo del 18-dic (8 p. m.) aún no existe; el bonus se contestó con SELECT.
