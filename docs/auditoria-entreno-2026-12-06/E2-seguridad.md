# E2 · La seguridad del entreno — Laura (fisio) + Lucas (QA funcional)
## Veredicto en una frase
Lo que protege (filtros, lector de notas, matriz de embarazo y postparto) funciona y no encontré a nadie con un daño hoy, pero hay tres huecos reales: la manija de acomodar el calentamiento se come el scroll y guarda por accidente (17 de 21 listas "propias" no son decisión de nadie y quedaron sin filtro de lesiones), tres menores (dos de 12 años) hacen Clean & Press «AVANZADO» y saltos, y Caminar desaparece justo para quien más lo necesita.
## Los 3 más grandes
### 1. 🔴 La manija ≡ del calentamiento se come el scroll y guarda sin que nadie lo decida
- **Qué es:** la manija de acomodar mide 34×36 px, queda donde cae el pulgar derecho y tiene `touch-action:none` (styles.css:1703). Un dedo que arranca sobre ella para desplazar la pantalla NO la desplaza: arrastra la pieza, y si recorre media fila o más acomoda la lista y la GUARDA en el perfil (`wuDragSoltar` → `wuGuardarPropia`, app-6-extra.js:2981/2857). La persona no recibe aviso.
- **A quién le pasa HOY:** 13 personas tienen lista propia (21 listas). 17 de 21 (81 %) tienen exactamente las mismas piezas que ya traía la receta o el coach, solo con 1-4 pares de vecinas cruzadas: 21e46a, efcab7 (3 listas), 659c58, 2b305b, 782f3c (2), 1a1b3f (4; una idéntica al original), 8604e7, 0a6484 (el dueño), 31bf6d (1), 46485c (idéntica). Solo 4 listas se editaron de verdad (b9dadc, 2fc33b, 31bf6d, 782c6c).
- **Evidencia:** reconstrucción en Node de la receta de cada rutina real (coincide pieza por pieza en las 8 sin edición real) + prueba con dedo táctil (`Input.dispatchTouchEvent`): sobre la manija, 150 px = scroll 0 px y 1 guardado; sobre el nombre o «Cambiar», 150 px = scroll 166 px y 0 guardados; 60, 40, 20 px y toque simple = 0 guardados. Además `wuElegirLista` hace que la propia gane siempre (avi-core.js:5017).
- **Cómo intenté tumbarlo:** busqué otro escritor de `warmupOwn` (solo `wuGuardarPropia`), probé tap, temblor y los controles de scroll, y comprobé que «Cambiar/Quitar/Agregar» siempre cambian el conjunto (así que el reorden es el único camino a «mismas piezas»). Lo que NO puedo probar es la intención: alguien pudo acomodar a propósito.
- **Qué costaría:** pequeño. Que la manija arranque con un toque sostenido (o `touch-action:pan-y` y el arrastre solo tras ~250 ms), que un reorden sin cambio de piezas no cree lista propia o que la propia se guarde como «diferencias» y no como copia. Congela también lo que cambie el coach (la persona no lo sabe; el coach sí lo ve en su editor).

### 2. 🔴 Tres menores hacen Clean & Press ⚠️ AVANZADO, saltos y burpees
- **Qué es:** la rutina «Full body funcional» (la misma plantilla que tienen 3 adultas) lleva Clean & Press (levantamiento olímpico, «requiere dominio técnico»), Sentadilla con Salto y Burpees. La app no marca ni quita nada por edad ni por nivel en lo que arma el coach.
- **A quién le pasa HOY:** 4bb15d (12 años, Principiante, plan creado por el coach), b9dadc (12 años, Principiante, se registró sola con acudiente, plan Premium) y 31bf6d (15 años, Intermedio). **6 sesiones** registradas con 4 series de Clean & Press: 4bb15d el 21-oct, 26-oct y dos el 2-nov; 31bf6d el 24-oct; b9dadc el 1-dic y el **4-dic**.
- **Evidencia:** consulta sobre `user_data.routines` e `history` (nombres y fechas arriba); e69 en app-1-infra.js:2242. Control: la otra menor de 15 y la de 16 años no tienen ninguno de esos ejercicios (los filtros por edad del generador y del rápido de llanta sí funcionan: probado con 12, 15, 16 y 17).
- **Cómo intenté tumbarlo:** busqué un freno por edad/nivel en el editor del coach (`grep isMenor app-3-coach.js`: solo hay consentimiento, nada de ejercicios) y en el entreno de la persona (no hay). El generador sí tiene regla de nivel/edad (docs/gotchas, «el motor de hoy no viola el nivel»), pero esto no sale del generador sino de una plantilla.
- **Qué costaría:** una marca naranja en el editor del coach («este ejercicio es AVANZADO / de impacto y la persona es menor») en vez de quitarlo, igual que ya hace con las lesiones, más cambiar esa plantilla para los 3. Decisión de producto del dueño.

### 3. 🟡 La lista propia (y la del coach) no pasan por el filtro de lesiones: solo se marca
- **Qué es:** el filtro quita pieza por pieza en las recetas, pero una lista guardada se pinta tal cual y solo ganan una frase «Ojo con tu rodilla» (en la cabecera y en cada fila). Probado en el navegador: sin lista propia, nota de rodilla → receta filtrada y 0 avisos; con lista propia guardada antes → siguen saliendo las 2 piezas que chocan con rodilla, con la marca. Con 17 de 21 listas siendo la receta o el coach «congelados» por un roce, es como apagar el filtro de lesiones a esas personas.
- **A quién le pasa HOY:** a nadie con daño: las 2 listas propias con nota (46485c, 2b305b) tienen 0 piezas que choquen (control: la misma función marca 12 de 21 listas con «rodilla»). Si hoy se declarara rodilla, 12 de las 21 listas mostrarían 17 piezas contraindicadas; con lumbar 13 listas/15 piezas; embarazo 13/14; tobillo 16/31.
- **Cómo intenté tumbarlo:** miré si «Cambiar» y «Agregar» filtran (sí, `lim` en `wuOpcionesCambiar/Agregar`): la persona no puede añadir una pieza mala, solo conservar la que ya tenía. La regla del dueño del 27-sep («los ejercicios los decidí yo», marcar y no quitar) justifica la lista del COACH, no la de una persona que nunca la armó.
- **Qué costaría:** pequeño: pasar la lista propia por `warmupContraindicated` al pintar (quitar y avisar «sacamos X por tu rodilla»), o resolver el hallazgo 1 y dejar que lo propio solo exista si hubo una edición real.

## Todos los hallazgos
| Severidad | Qué | Dónde | ¿Víctima hoy? |
|---|---|---|---|
| 🔴 | Manija ≡ del calentamiento: `touch-action:none` se come el scroll y guarda `warmupOwn` (17 de 21 listas propias son un roce) | styles.css:1703, app-6-extra.js:2937-2990 | Sí: 13 personas; la lista de 9 solo reordenó |
| 🔴 | Clean & Press AVANZADO, saltos y burpees en 3 menores (12, 12, 15 años); 6 sesiones, la última el 4-dic | plantilla «Full body funcional»; app-1-infra.js:2242 | Sí: 4bb15d, b9dadc, 31bf6d |
| 🟡 | La lista propia y la del coach se marcan pero no se filtran por lesión; las 17 «propias» accidentales perdieron el filtro de la receta | app-6-extra.js:2709-2760, avi-core.js:5017 | No hoy; 12 de 21 listas afectadas si se declara rodilla |
| 🟡 | Las listas propias congelan lo que cambie el coach o la receta y la persona no se entera | avi-core.js:5017; app-3-coach.js:4479 (solo el coach lo ve) | Costo futuro en 13 personas |
| 🟡 | Caminar desaparece con abdomen/piso pélvico, postparto, pérdida y embarazo (e20 se llama «Carrera / Caminata» y la regla busca «carrera») | avi-core.js:985, :6650-6651 | Sí, leve: 2b305b (hernia umbilical) |
| 🟡 | Trotar (MET 7) se ofrece a rodilla (8 de 13 notas) y a presión | avi-core.js:6651; e20 fuera de las reglas de rodilla/presión | Sí: 8+1 personas con nota |
| 🟡 | Baseline contradicho: `limitReviewedAt` tiene fecha en 2 personas, no 21 (19 son null) | SQL jsonb_typeof | No es daño; corrige el briefing |
| 🟢 | La manija de acomodar bloquea también el scroll de quien la toca a propósito (la fila no se desplaza si el dedo cae en ella) | styles.css:1703 | Solo molestia |
| 🟢 | «Rodilla de Temu 😂» se lee como rodilla y quita sentadillas y zancadas | avi-core.js:764 GEN_LIMIT_KWS | 1 persona (f2ce72); conservador, se puede dejar |
| 🟢 | Briefing: 13 personas y 21 listas con `warmupOwn`, no 12 y 20 (la diferencia es el dueño y una lista de una persona de 15 años guardada el 6-dic a las 02:21 UTC) | SQL | — |
## Respuesta a las preguntas del orquestador
### P1 · ¿Las 12 listas propias son de verdad?
**CIERTA, en su mayor parte: el guardado es accidental, y la causa está medida.**

*Qué encontré en la base (solo SELECT, 13 personas, 21 listas; el briefing decía 12 y 20: la diferencia es el propio dueño, que entrena con su cuenta de coach, y una lista de una persona de 15 años guardada la noche del 5-dic).* Para cada lista propia reconstruí en Node, con `avi-core.js` y la biblioteca real, lo que la persona veía ANTES de tocar nada (la lista del coach pasada por `wuListaVigente`, o la receta calculada con sus ejercicios, su sexo y su nota). Control de que mi reconstrucción es fiel: en las 8 listas sin lista de coach de las 11 listas sin lista de coach, en 8 la receta recalculada da EXACTAMENTE el mismo conjunto que lo guardado y en las otras 3 la diferencia es una o dos piezas (las ediciones reales); si mi receta estuviera mal no coincidirían 8 de 8.

| Qué es la lista propia comparada con su punto de partida | Listas | Personas |
|---|---|---|
| Las MISMAS piezas, solo cambiadas de orden (1 a 4 pares cruzados; casi siempre 1 o 2 vecinas) | 15 | 9 (incluido el dueño) |
| Idéntica en piezas Y orden (se movió y se devolvió, o se guardó sin cambio neto) | 2 | 2 |
| Editada de verdad (quitó 1 pieza, o cambió 1 a 2) | 4 | 4 (una de 12 años, una de 15, y dos adultas) |

17 de 21 (81 %) no tienen NI UNA pieza distinta de la receta o del coach. La app solo puede guardar una lista con las mismas piezas por UN camino: reacomodar con la manija ≡ (`wuDragSoltar`, app-6-extra.js:2981). «Cambiar», «Quitar» y «Agregar» siempre cambian el conjunto (avi-core.js:4940-4970; `wuOpcionesCambiar` ni ofrece lo que ya está). Y nadie que reordene a propósito deja 1 par de vecinas cruzado en 9 de 15 listas.

*El mecanismo, probado con dedo de verdad* (`Input.dispatchTouchEvent`, Chrome móvil 390×844, la misma maqueta de `_verify-calentamiento-v761`, que solo probó con ratón): la manija ≡ mide 34×36 px, queda en x 236-270 de 390 (donde cae el pulgar derecho al hacer scroll) y su CSS trae `touch-action:none` (styles.css:1703). Resultado:
- Dedo que arranca sobre el NOMBRE de la fila y desliza 150 px: la página se desplaza (0→166 px), cero guardados. Igual sobre «Cambiar». (CONTROL: el scroll táctil sí funciona en la maqueta.)
- Dedo que arranca sobre la manija y desliza 150 px, hacia arriba o hacia abajo: la página NO se mueve y la pieza cambia de puesto y se guarda `warmupOwn` (1 guardado, lista nueva en el perfil).
- 60 px, 40 px, 20 px o un toque simple: nada se guarda. El umbral está entre 60 y 150 px (media fila).
O sea: el scroll que empieza sobre la ≡ no desplaza la pantalla, se queda «pegado» y, si el dedo recorre una fila, acomoda y GUARDA. La persona no recibe ningún aviso del guardado (sí cambia el título a «el tuyo» y aparece «Volver al calentamiento de la app», pero nadie lee eso mientras corre el dedo).

*Qué les cuesta (¿congeladas?):* SÍ, quedan congeladas, por diseño de precedencia (`wuElegirLista`, avi-core.js:5017: la propia manda si no está vacía). Hoy el costo en contenido es CERO, porque las 17 tienen las mismas piezas que el coach/receta. El costo es futuro y tiene tres caras: (1) lo que el coach cambie en `routine.warmup` o lo que la receta mejore ya no les llega; el editor del coach SÍ se lo dice al coach (app-3-coach.js:4479-4481, «armó su propio calentamiento y es el que hace») pero la persona nunca se entera de que dejó de recibir lo del coach; (2) las piezas que se retiren de la biblioteca solo se sustituyen (`WU_RETIRADAS`), no se recalculan; (3) lo más serio, ver P2: pierden el FILTRO de lesiones. Descarte: busqué otro escritor de `warmupOwn` (`grep warmupOwn *.js`): solo `wuGuardarPropia` (app-6-extra.js:2857), que solo llaman las acciones de la persona. No hay guardado al abrir ni al tocar «Cambiar» sin elegir (D, tap: cero).

### P2 · ¿La lista propia pasa por el filtro de lesiones?
**PARCIALMENTE CIERTA: la lista propia NO pasa por el filtro; solo se marca. La lista del coach tampoco, por decisión vieja (v642/v676).**

*Hoy, sin víctima:* de las 2 personas con lista propia Y nota (46485c, rodilla y espalda baja; 2b305b, hernia lumbar) ninguna pieza de su lista choca con sus zonas (`warmupContraindicated` sobre `limitationsFor`; 0 de 5 y 0 de 11). Control de discriminación: la misma función con la zona rodilla marca piezas en 12 de las 21 listas, y con lumbar en 13, así que no es que la función calle. El dueño tiene 2 reportes de dolor (codo y muslo por detrás) pero ninguno vigente hoy (cero zonas activas); su lista tampoco choca.

*Qué pasa si la lesión llega DESPUÉS de guardar la lista* (prueba en el navegador con la maqueta real, persona con lista propia de 5 piezas y nota «dolor de rodilla»): sin lista propia la receta sale filtrada (6 piezas, 0 avisos). Con la lista propia se siguen viendo `wc2` y `wai1` (las dos chocan con rodilla) y solo aparece «Ojo con tu rodilla» en la cabecera y en cada fila (app-6-extra.js:2740-2760). Es decir, se marca pero NO se quita. Lo mismo vale para el reporte de dolor, porque entra por la misma `limitationsFor`. «Cambiar» y «Agregar» SÍ filtran lo contraindicado (`wuOpcionesCambiar/Agregar` con `lim`, avi-core.js:4972-5000): la persona no puede AGREGAR una pieza mala una vez declarada la zona. El hueco es solo para lo que ya estaba guardado.

*Por qué es serio aunque la regla de la casa lo permita:* la regla «lo que arma el algoritmo se filtra, lo que arma una persona se marca» (comentario app-6-extra.js:2724-2740) supone que la persona eligió esa lista. Aquí 17 de 21 listas «armadas por la persona» son la receta o la lista del coach congeladas por un roce, o sea, algoritmo disfrazado de elección. Cuántas quedarían con piezas contraindicadas visibles si mañana se declara una zona (conteo sobre las 21 listas reales): rodilla 12 listas/17 piezas, lumbar 13/15, tobillo 16/31, aductor y abductor 14/22 cada una, embarazo 13/14, cuello 9/11, muñeca 10/13, hombro 7/8, presión 3/3, abdomen y piso pélvico 3/3, hueso 2/2, codo 2/2. La lista del coach (`routine.warmup`) tiene el mismo comportamiento y no cambió con v761; ahí sí hay un humano que decidió, y el coach ve la marca naranja en su editor.

### P3 · Lo que la app lee de las 13 notas reales
**Lo que la app lee de las 13 notas reales: 0 escapes y 1 lectura discutible.** Corrí `parseLimitations` (el lector real de `avi-core.js`) sobre cada nota (resumidas aquí; no copio el texto):

| Persona | Lo que dice (resumido) | Lo que lee la app | Veredicto |
|---|---|---|---|
| 206caa, 7dc351, c86992, e4fc4c | dolor de rodilla | rodilla | bien |
| 46485c | rodilla y espalda baja | rodilla + lumbar | bien |
| 16b3b9 | hernia discal L5 | lumbar | bien (sin nervio: la nota no lo dice) |
| 453d92 | molestia lumbar | lumbar | bien |
| 2b305b | hernia lumbar L5 y hernia umbilical (y que otra persona dice que no limitan) | lumbar + abdomen/piso pélvico (condición, revisión a 90 días) | bien: lee lo escrito aunque la nota diga que no limita |
| e3800a | rodilla + «presión alta o problemas del corazón» (la frase de la casilla del registro) | rodilla + presión (mínimo 8 reps, sin HIIT) | bien |
| edfef9 | rodilla operada, pérdida de cartílago | rodilla + «genérica» | bien |
| f2ce72 | «rodilla de Temu» con carita riendo | rodilla | discutible: es una broma, el filtro le quita sentadillas y zancadas |
| 8883ad, efe2c3 | «No», «Nada» | nada | bien (control: no hay falso positivo con negaciones) |

Cobertura: las 13 notas con texto (briefing: 13; rodilla 8, espalda 4, presión/corazón 1, embarazo 0: coinciden) más los dos controles de negación. Discriminación: la misma función marca embarazo, postparto y pérdida en las frases sintéticas de P4, así que no es un lector mudo.

*La persona de presión (e3800a):* en rápidos le quita «HIIT en Máquina», «HIIT sin equipo», «Cardio Pliométrico» y la llanta (quedan 3 de 5 en «Abdomen» y «Cuerpo completo», 4 de 5 en «Glúteo»); en calentamiento la receta no trae saltos de tijera (cae a marcha suave `wg2`, aunque su lugar es «cuerpo» donde por defecto saldrían) y sus rutinas están en 15 repeticiones (mínimo 8 cumplido). Control: sin nota, la misma receta en «cuerpo» sí da saltos de tijera (`wg4`).

*Los saltos de tijera de v761:* en las 16 zonas posibles (`wuResolveRecipe` por zona, lugar casa/cuerpo) caen a marcha suave con rodilla, lumbar, tobillo, cuello, aductor, abductor, presión, abdomen/piso pélvico y embarazo. SÍ llegan con hombro (los brazos suben sobre la cabeza), codo, muñeca, pecho, isquios y hueso. Hoy solo 5 personas entrenan en casa o con el cuerpo y 3 de ellas tienen nota (lumbar, rodilla, presión+rodilla): las 3 reciben la marcha, no el salto. Menores de 16: 0 de los 4 entrenan en casa. No hay víctima.

*Descubierto en esta pregunta (menores):* ver hallazgo H3, el más grave.

### P4 · Embarazo y postparto
**Matriz sintética (0 casos reales hoy).** Frases escritas como las escribiría una persona; lector real; filtros reales; catálogo real de 375 ejercicios; los 9 rápidos reales extraídos de `app-4-entreno.js`.

| | Embarazada (20 sem) | Postparto (parto o cesárea) | Pérdida (perdí el embarazo / aborto) |
|---|---|---|---|
| Lo que lee | embarazo + abdomen/piso pélvico | abdomen/piso pélvico + bandera postparto | abdomen/piso pélvico + bandera pérdida (sin la del embarazo) |
| Rápidos | ocultos: HIIT máquina, HIIT casa, llanta, pliométrico. Quedan 1/5 abdomen, 1/5 cuerpo completo, 3/5 glúteo, 5/6 movilidad | ocultos: HIIT casa, llanta, pliométrico. Quedan 2/5 abdomen, 4/5 cuerpo completo | igual que postparto (idéntico) |
| «Cardio a tu ritmo» | bici, elíptica, escaladora, remo, caminadora inclinada. SIN Caminar ni Trotar | igual | igual |
| Calentamiento (12 recetas × 4 lugares × con/sin impacto) | 0 piezas contraindicadas; cardio gym/parque/marcha suave, nunca tijeras | igual | igual |
| Comida | ≥ gasto × 1,05 con las 6 metas y 3 pesos (62 kg, 44 kg, 95 kg; la diferencia máxima es 1 kcal de redondeo) | sin regla de comida (correcto: no está embarazada) | ídem |
| Cómo se le nombra | «tu embarazo» | «tu abdomen o tu suelo pélvico» + aviso reciente que NO nombra parto/bebé | ídem; el hilo del coach no copia la frase textual |

Hechos a favor: la pérdida y el postparto no reciben ni una palabra de «embarazo» (`GEN_RECIENTE_CLIENT`, `GEN_COND_CLIENT`); «aborto» y «perdí el embarazo» dan exactamente la misma salida; el postparto con «hace 3 meses» y «cesárea» también.

Lo que NO está bien: **Caminar desaparece en las tres** (y en la hernia umbilical de 2b305b, el único caso real). La causa es que el catálogo llama al ejercicio e20 «Carrera / Caminata» y la regla de abdomen/piso pélvico (`GEN_ZONE_EXCL.core_central`, avi-core.js:985) busca la palabra «carrera»; v763 partió Caminar y Trotar pero comparten e20 y por tanto el mismo filtro. Quien más necesita caminar (embarazada, postparto) se queda con la caminadora inclinada («Caminar en subida, sin correr»), que sí aparece. Es una sobre-restricción, no un riesgo: 🟡.

Para intentar tumbarlo: probé también que el calentamiento propio de una embarazada NO se filtra (misma brecha de P2): con lista propia guardada antes de declararse, se ven las piezas que ahora chocan (13 de las 21 listas actuales tendrían alguna) con la marca «Ojo con tu embarazo», sin quitarlas.

### P5 · Vigencia y rápidos
**La vigencia (v728): hoy a nadie le toca, y el briefing se equivocó en el número.** `limitReviewedAt` aparece como clave en 21 filas, pero en 19 vale `null` (JSON null; en 27 más ni existe la clave): solo 2 personas tienen fecha real (`jsonb_typeof` = string: 2; null: 19; ausente: 27). Las dos son las únicas con condición de v727: 2b305b (abdomen/piso pélvico, fecha 9-nov, plazo 90 días: vence 7-feb-2027) y e3800a (presión, fecha 11-nov, plazo 180 días: vence ~10-may-2027, y es persona que se registró sola, así que verá «¿Sigue igual?» entonces). Ninguna vencida hoy. Control: `limitReview` sobre las 13 notas solo devuelve algo si hay condición; las 11 notas sin condición (solo zonas) devuelven null por diseño. El «21 con revisión» del briefing es un artefacto del operador `?` (clave presente aunque valga null), la misma trampa que el propio briefing advierte.

**Los rápidos:**
- *Trotar:* SE ofrece a quien tiene rodilla (8 de 13 notas, entre ellas la de rodilla operada) y a presión. Hecho: «Carrera / Caminata» (e20) no está en la regla de rodilla ni en la de presión (probado: `exerciseContraindicated(e20, ['rodilla'])` = false; con tobillo = true; con abdomen = true). Trotar, a MET 7, lleva el impacto que Caminar no. La sub-línea de la opción dice «a un ritmo que aguantes». Es decisión de Laura que la carrera libre no se quite por rodilla (la regla de rodilla pesa «sentadilla, zancada, salto…»), pero v763 la hizo una opción con nombre propio: 🟡 para que Laura lo confirme.
- *La llanta:* oculta a menores de 16 y a Principiantes, probado con 12, 15, 16 y 17 años en ambos niveles: 12 y 15 ocultos siempre; 16 y 17 solo si son Principiantes. Coincide con v749. Sano.
- HIIT: con presión o embarazo los rápidos HIIT quedan ocultos (v741 cumplido; se ve en la matriz).

## Lo que verifiqué y está SANO (con números)
- **Lector de notas:** 13 de 13 notas con texto bien leídas, 2 negaciones sin falso positivo; frases sintéticas de embarazo, parto, cesárea, aborto y «perdí el embarazo» con la salida esperada.
- **Calentamiento por receta:** 12 recetas × 4 lugares × con y sin impacto × 3 condiciones (embarazo, postparto, pérdida) + presión: 0 piezas contraindicadas (4 corridas de 96 combinaciones, ninguna se coló). Los saltos de tijera caen a marcha suave en 9 de las zonas, también para las 3 personas reales con nota que entrenan en casa o con el cuerpo.
- **Rápidos:** con embarazo, postparto y presión salen ocultos los HIIT y pliométricos; la llanta oculta a menores de 16 y a Principiantes probada con 12, 15, 16 y 17 años en dos niveles; «Cardio a tu ritmo» respeta tobillo y abdomen.
- **Comida con embarazo:** ≥ gasto × 1,05 con 6 metas y 3 pesos (62, 44 y 95 kg), incluso con IMC bajo y objetivo de bajar; sin violaciones (diferencia máxima de 1 kcal de redondeo).
- **Mensajes:** postparto y pérdida no nombran el parto, el bebé ni el embarazo; el aviso de pérdida al coach no copia la frase textual.
- **«Cambiar» y «Agregar» del calentamiento filtran lo contraindicado** (`lim`); la persona no puede añadir una pieza mala.
- **Vigencia:** nadie está vencido hoy (2 con fecha real, ambas dentro de plazo).
## Sospechas sin medir
- Si el reorden fue a propósito en algunas de las 15 listas «solo reorden»: no se puede saber sin preguntarles; un dato que lo probaría es el orden por pares cruzados (1 par en 9 listas, 2 en 5).
- `e327` «Press de Pecho Isométrico Autorresistido» y `e82` Superman están en los planes de la persona con presión (3 series de 12-20 repeticiones): el filtro de presión mira planchas y aguantes largos por nombre y no ve estos. Es una pregunta para Laura, no un hallazgo medido.
- La nota «L5» con hernia discal no activa nervio (sin ciática escrita): correcto, pero no probé qué ve la persona si lo escribe con otra frase.
- Si algún reorden accidental también ocurre con el ratón del coach en el editor (no probé el editor del coach con dedo).
- El texto exacto que ve quien guarda su lista por accidente (título «el tuyo», botón «Volver») lo vi en el código, no en pantalla móvil con captura.
## Qué NO miré y por qué
- La doble progresión, el cardio y las calorías de sesión (son del auditor E1).
- La app instalada en un teléfono real: todo el navegador fue Chrome headless con emulación táctil local, maqueta sin red ni sesión (la misma de `_verify-calentamiento-v761`); por eso el scroll de la lista propia lo probé en una caja con scroll propia, no en el `.cnbody` real.
- El editor del coach con dedo (la manija del coach reutiliza `wuDragIniciar`; se comporta igual por el código).
- Matrices de sabotaje (regla del encargo) y cualquier escritura a producción o prueba con cuentas reales.
- Los avisos a la persona por dolor reportado dentro de la sesión (`_painForEx`): hoy 0 reportes con contenido (2 personas con `painCare`, ninguno vigente).
