# R23 «La plata y las llaves» — veredicto (5-dic-2026, HEAD f498cae = v769)

Primer frente de la auditoría de lo construido v693→v769. Informes: `P1-cobros.md` y `P2-tienda-llaves.md`.
Todo lo de abajo lo volvió a medir el orquestador (código contra HEAD y `SELECT` sobre producción) antes de
llevárselo al dueño.

## Veredicto
La plata cuadra: 0 falsos deudores entre las 46 personas, y las cifras del Inicio, Mensualidades, Ventas y Tienda
salen de las mismas funciones. La tienda está bien cerrada: precio, stock, quién pide y fotos los decide el servidor.
Lo serio es lo que viene: **el final del mes de AVI PRO de bienvenida es mudo**, y le llega a 12 personas entre el
8 y el 11 de diciembre.

## Confirmado por el orquestador
- 🟡 **El mes PRO se acaba en silencio** (P1 #1). Fin en hora de Colombia: **8 personas el 8-dic** (festivo),
  2 el 9, 1 el 10, 1 el 11 y 1 el 17. De las 13, **4 tienen entrenos** en `history`. Al vencer,
  `proTrialDaysLeft` da `null` → `renderTrialEndBand` (app-4-entreno.js:1769) no pinta, y `renderLapsedBand`
  (:1815) exige `clientIsChargeable`, que un Libre no cumple → **ninguna banda**: récords (:480), gráficas,
  constancia, comida con candado sin explicación. Es la misma falla que el propio comentario de v564 prohíbe
  («sin ella… parece que la app se dañó»). Ninguna edge function lee `proTrialUntil` (grep en
  `supabase/functions/`: 0) → el coach no se entera de quién terminó. La banda de los últimos 5 días omite que
  los récords también quedan en pausa. No se borra ningún dato.
- 🟡 **El mes PRO se puede renovar borrando la fila** (P2 #1): política `user_data_delete` (el dueño borra su
  fila) + rama INSERT del trigger (nace `libre` y se queda con la `proTrialUntil` que mande, con tope). Hace
  falta la API a mano y cuesta todo el historial. 0 casos.
- 🟡 **La edad la escribe la persona** (P2 #2): `_tienda_edad` lee `profile->>'age'`, que no está entre las
  claves protegidas. Hoy solo la creatina lleva `no_menores`. 0 casos.
- 🟢 Pedido pendiente desde el 2-dic 12:48 UTC (creatina, $110.000, persona adulta): se le avisó al dueño.
- ✅ Las 9 filas con `proTrialUntil: null` son a propósito: `setClientPlan` las apaga al subir de plan
  (app-3-coach.js:2260).

## Para decidir el dueño
1. ✅ **HECHO en v770 (5-dic, commit d2ca61a, en producción):** banda «Terminó tu mes de AVI PRO» 14 días + fila en Pendientes con su WhatsApp + la ficha dice cuándo terminó + las bandas nombran los récords.
2. «Recomienda AVI» promete $20.000 por persona sin rastro de quién trajo a quién (0 cuentas por el enlace hoy).
3. Lote chico: la cifra «Sin entrenar» cuenta a quien no se le cobra · «Entregado» de un toque = pagado completo ·
   borrar una venta con abonos borra lo cobrado · un pago de $0 cuenta como pago · el hueco del borrado de fila ·
   la edad protegida.

## Qué NO miró esta ronda
El segundo frente (entreno y salud: doble progresión, calentamiento nuevo, cardio y calorías, avisos de corazón y
embarazo) y la sesión con el teléfono real del dueño.
