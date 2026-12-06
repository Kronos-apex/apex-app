# R24 «Entreno y salud» — veredicto (6-dic-2026, HEAD d2ca61a = v770)

Segundo frente de la auditoría de lo construido v693→v770 (el primero fue la R23, la plata). Informes:
`E1-numeros.md` (Coach Pro + Andrés Hyp) y `E2-seguridad.md` (Laura + Lucas). Lo marcado ✔ lo volvió a medir el
orquestador (código contra HEAD y `SELECT` sobre producción) antes de llevárselo al dueño.

## Veredicto
Las cuentas están bien hechas y lo que protege funciona: 41 de 41 calorías del cardio se reproducen, los 42 «sube»
cumplen la regla, las 13 notas se leen bien, y la matriz de embarazo, postparto y pérdida no deja pasar nada
contraindicado. Lo que falla es **lo que le llega al motor**: un calentamiento que se guarda solo, series sin kilos,
una subida que se traba, y la comida de los días de descanso.

## Confirmado por el orquestador
- 🔴 ✔ **El calentamiento «propio» se guarda con un roce** (E2 #1). La manija ≡ empieza a arrastrar en el primer
  contacto (`wuDragIniciar` app-6-extra.js:2937, sin presión larga) y tiene `touch-action:none` (styles.css:1703):
  un dedo que entra a hacer scroll por ahí reordena y, al soltar, guarda (`wuDragSoltar` :2981). Datos: **12
  personas, 20 listas** (+ la del dueño = las 13/21 de E2). De las 10 que están sobre una lista del coach, 9 tienen
  sus mismas piezas (comparado tras las piezas retiradas); E2 midió 17 de 21 contra receta o coach. Costo:
  persona > coach > receta (`wuElegirLista` avi-core.js:5017) → **quedan congeladas**, no les llega lo que cambie
  el coach ni la receta, y la persona no lo sabe.
- 🟡 ✔ **La lista propia y la del coach no pasan por el filtro de lesiones, solo se marcan** (E2 #2):
  `renderWarmup` pinta `_sel.ids` tal cual (app-6-extra.js:2711-2713); solo la receta se filtra. 0 víctimas hoy;
  si mañana se declarara rodilla, 12 de las 21 listas mostrarían piezas que chocan.
- 🔴 ✔ **Tres menores con «Clean & Press ⚠️ AVANZADO», sentadilla con salto y burpees** (E2 #3), plantilla «Full
  body funcional»: dos de 12 años (Principiantes) y una de 15. La de 12 que sigue activa entrenó el 4-dic. La
  advertencia vive solo en el NOMBRE del ejercicio; ni el editor ni el entreno avisan por edad o nivel. Es una
  decisión de coaching del dueño, no un error de código.
- 🟡 ✔ **La subida de peso se traba en 10 de 20 personas** (E1 #1): `todasTope` (avi-core.js:2854) solo cuenta
  las series al peso MÁS ALTO del día; una primera serie más liviana o una última más pesada deja menos series que
  las del plan y ni «dos seguidas» ni «+2 en la última» pueden pasar. La app repite «la próxima subes».
- 🟡 ✔ **Series guardadas sin kilos** (E1 #2): el peso sugerido es solo el texto gris de la casilla
  (app-6-extra.js:1365); si la persona no lo teclea, se guarda vacío, mientras las reps vacías sí se rellenan
  (:1378). Medido: **563 de 2.396 series de peso desde el 16-nov (23 %), 17 personas**. Esa serie no cuenta para
  subir ni para el récord.
- 🟡 ✔ **El día de descanso queda bajo el piso de menores y embarazo** (E1 #3): `nutDayTarget` (avi-core.js:9927)
  reparte los carbohidratos por tipo de día conservando el total semanal, sin volver a mirar el piso por día. 2
  menores reales lo ven hoy (E1); 36 de 36 combinaciones de embarazo en la matriz sintética.
- 🟡 ✔ **Caminar desaparece para quien más lo necesita** (E2): «Cardio a tu ritmo» → Caminar es e20, que en el
  catálogo se llama «Carrera / Caminata», y la regla de abdomen y piso pélvico busca «carrera»
  (`GEN_ZONE_EXCL.core_central` avi-core.js:985). Afecta embarazo, postparto, pérdida y la hernia umbilical real.

## Medido por los agentes (sin re-medir; van al lote chico)
- Una sugerencia absurda por un dato mal puesto (3 kg en una máquina de 30-60 kg) · el mismo ejercicio con dos
  recetas en dos rutinas · 158 de 942 sesiones sin kcal ni duración (sesiones sin cerrar al 100 %, 50 de ellas con
  ≥ 80 % hecho) · la pregunta de v689 «¿cambiaste de máquina?» sin responder 9 de 10 veces y nadie la lee · Trotar
  se ofrece a rodilla y presión (lo decide Laura).
- **Falsa la sospecha del orquestador**: el `met` SÍ viaja en la sesión (app-4-entreno.js:3068); no aparece en
  producción porque nadie ha usado Caminar ni Trotar.
- **Error del baseline**: «21 con `limitReviewedAt`» contaba la clave con `?`; solo 2 tienen fecha (19 son null).
  Nadie tiene la revisión vencida hoy.

## Para decidir el dueño
1. **Calentamiento:** arrastrar solo con presión larga + borrar las listas que son solo un roce (escritura en la
   base) + que una lista guardada también se filtre cuando aparece una lesión después.
2. **Menores en «Full body funcional»:** ¿Clean & Press sigue para las de 12 años? ¿Aviso en el editor al poner un
   ejercicio avanzado a un menor o a un Principiante?
3. **La subida trabada:** cómo leer una serie más liviana (¿aproximación que no cuenta, o subir si las series al
   peso alto están todas en el tope?). La regla es suya (16-nov).
4. **Sin kilos:** guardar el peso sugerido cuando la persona no escribe otro, como ya pasa con las reps.
5. **Piso por día** para menores y embarazo (dictamen de Andrés Hyp) y **Caminar** de vuelta para embarazo y
   postparto: arreglos chicos, sin decisión de producto.

## Qué NO miró esta ronda
La sesión con el teléfono real del dueño (sigue pendiente en todas las rondas) · el flujo de Caminar/Trotar en el
navegador (E1 lo probó en Node) · iPhone.
