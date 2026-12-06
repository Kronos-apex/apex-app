# P1 · Cobros y planes — Mateo (datos) + Camilo (growth)

Ronda R23 · 5-dic-2026 · HEAD avi-v769. Solo lectura: código del repo + SELECT contra producción. Seudónimos = los 6 primeros caracteres del id interno (nunca nombres).

## Veredicto en una frase
La plata cuadra y nadie que no deba pagar aparece debiendo (0 falsos deudores medidos con el código real de la app); lo que está flojo es lo que viene: el día que se acaba el mes PRO (9-dic) la app no le explica nada a la persona ni le avisa nada al coach, y el premio de «Recomienda AVI» no deja ningún rastro dentro de la app.

## Los 3 más grandes

**1. 🟡 El mes PRO se acaba en silencio: la persona no recibe explicación y el coach no recibe aviso (13 personas, la primera el 8-dic a las 8:30 p. m.).**
- Qué es: la banda «Hoy termina tu mes de AVI PRO» sale solo MIENTRAS dura la prueba (`renderTrialEndBand`, app-4-entreno.js:1769-1772, solo si quedan menos de 5 días). Apenas termina, `proTrialActive` da falso (avi-core.js:7515), la persona pasa a Libre y NO sale ninguna banda: la que explica «Estás en AVI FREE» (`renderLapsedBand`, :1815-1821) exige `clientIsChargeable`, y un Libre no lo es (decisión v733). La lección que el propio código escribió en v564 («la banda es obligatoria: sin ella la persona entra y se encuentra las gráficas apagadas sin explicación», :1811-1814) vuelve a pasar justo con el mes de bienvenida. Del lado del coach: `grep` de prueba/trial en app-3-coach.js y avi-core.js solo da la nota de la ficha (:2216) y el estado 'trial'; no hay pendiente, tarjeta ni aviso al celular de «terminó su prueba».
- A quién le pasa HOY: a las 13. De ellas solo 4 han entrenado (resto: 9 con 0 sesiones; ver P1.1). Las que pierden algo real de ver: `4da883` (17 sesiones, 19 récords, peso y plan de comida), `8883ad` (4 sesiones, 17 récords), `e3800a` (1 sesión, 6 récords, medida y foto), `453d92` (2 sesiones, 1 récord, 2 pesos, 1 medida). Esas 4 son además las 4 pistas más calientes para venderles AVI PRO.
- Evidencia: lectura de código arriba + SQL (conteo de sesiones/récords/medidas por persona, fechas de fin 9-dic 01:30Z a 17-dic 16:28Z, todas Libres con `proTrialUntil` vigente, 0 pagos).
- Cómo intenté tumbarlo: busqué otra vía que le explique a un ex-prueba (otras bandas en `renderGraceBand` :1833-1840: solo lapsed/trial/renew, las tres exigen cobrable o prueba vigente); busqué push en `supabase/` (cero coincidencias de trial fuera de las migraciones del trigger); las pantallas bloqueadas sí muestran un candado con texto propio (`premiumLockHTML`), así que no es pantalla en blanco: por eso 🟡 y no 🔴.
- Qué costaría: chico. Una banda de un solo uso «Terminó tu mes de AVI PRO» (misma redacción que la de los últimos días, `proTrialEndLabel` ya da la fecha) y una tarjeta/pendiente del coach «Terminó su prueba: N» con los 4 con entrenos arriba.

**2. 🟡 «Recomienda AVI» promete $20.000 pero la app no guarda a quién se le debe ni cuánto (sin víctima hoy).**
- Qué es: el texto de la app (app-4-entreno.js:2008 y 2053) y la web (FAQ.tsx:199-214) prometen que el mes siguiente sale $20.000 más barato por cada persona que llegue y pague su primer mes, sin tope, y que «lo que sobra sigue al mes siguiente». El único rastro es que el amigo escriba el nombre de pila en un WhatsApp (`referidoMensaje`, avi-core.js:5522-5528, y `canales.ts:26-29`: «El nombre NO viaja en el enlace»). La app no tiene campo de descuento, crédito ni «recomendado por»: el pago solo lleva fecha, vencimiento, monto y nota. Control de cobertura: `grep` de descuento/REFERIDO_PREMIO en app-*.js: solo el texto (2008). Y el canal `referido` existe en la app (CANAL_LABELS avi-core.js:14332) pero 0 cuentas lo traen (canal por cuenta: 28 sin canal, 11 web, 5 threads, 2 ig-bio).
- A quién le pasa HOY: a nadie (0 cuentas por recomendación). Pasa el día de la primera: 11 adultos con coaching al día pueden recomendar; el crédito acumulado (varios amigos, descuento mayor que el mes) vive en la cabeza del coach. Además solo viaja el nombre de pila: con dos personas del mismo nombre no sabrá a quién.
- Cómo intenté tumbarlo: busqué un campo en pagos, en la ficha y en `coach_settings` (no hay); busqué si el registro por `/de/referido` marca algo en la ficha (solo `canal`, sin nombre).
- Qué costaría: medio. Un campo «Recomendado por» en el alta/ficha y una nota de crédito en el pago («−$20.000 · por X»), o decidir conscientemente llevarlo en una hoja aparte.

**3. 🟢→🟡 La cifra «Sin entrenar» del Inicio mezcla a quien paga con quien no (≈25 de 46).**
- Qué es: `renderHome` (app-2-login.js:2046-2050) excluye solo `inactive` y `overdue`; el comentario v759 (:2056) dice «con la membresía al día». Entran las 13 en prueba, los Libres sin pago (`pending`), cortesía y los no pagados. Con el código real de avi-core sobre los 46 de hoy: 26 salen en mi simulación (±1 por un redondeo de hora), de las que solo 2 son clientes de coaching al día. El coach lee «26 sin entrenar con membresía» y son casi todo gente a la que no se le cobra.
- A quién le pasa HOY: al coach (cifra del Inicio). No daña plata, daña la lectura de retención.
- Cómo intenté tumbarlo: verifiqué si Libres quedan fuera por otro filtro (`MS.getStatus` los da `pending`, no excluidos); control: la misma simulación clasifica bien los otros filtros (ver P1.3).
- Qué costaría: chico (usar `clientIsChargeable` o separar «entrenan conmigo»).

## Todos los hallazgos
| Sev | Qué | Dónde | ¿Víctima hoy? |
|---|---|---|---|
| 🟡 | Al acabar el mes PRO no sale ninguna banda de «terminó» (la de los últimos 5 días desaparece justo al vencer) | app-4-entreno.js:1769-1772, 1833-1840 | Sí: 13 (4 con datos): `4da883`, `8883ad`, `e3800a`, `453d92` |
| 🟡 | El coach no tiene aviso ni lista de «terminó su prueba» | grep prueba/trial app-3-coach.js, avi-core.js | Sí: las mismas 13 son pistas sin seguimiento |
| 🟡 | «Recomienda AVI»: sin registro del premio ni de quién recomendó (solo nombre de pila a mano en WhatsApp) | avi-core.js:5522; app-4-entreno.js:2008; canales.ts:26 | No hoy (0 por recomendación) |
| 🟡 | «Sin entrenar» cuenta ≈25 personas a las que no se cobra, bajo el rótulo «con membresía al día» | app-2-login.js:2046-2056 | Sí, solo como lectura |
| 🟢 | La banda de los últimos días dice «tus rutinas y todo tu historial se quedan; en pausa: gráficas, medidas, fotos, plan de comida»; también quedan bajo candado los récords (PRs), la constancia, «tu entrenamiento en números» y el registro de comida | app-4-entreno.js:1776-1777 vs :480, :4005, :4594, app-5-salud.js:623 | `4da883` (19 récords) y `8883ad` (17) |
| 🟢 | Botón «Entregado» (un toque) registra el pedido como PAGADO COMPLETO hoy (cuotas 1, abono = total); el fiado exige pasar por «Cuotas» | app-6-extra.js:4568; 20261122_tienda_pedidos.sql:326-333 | No: los 3 pedidos entregados están saldados |
| 🟢 | Borrar una venta con abonos hace desaparecer lo ya cobrado de «Cobrado este mes» y del total (el aviso solo habla de saldo y ganancia) | app-6-extra.js:4162-4167; avi-core.js:14734 | No: las 2 ventas borradas tenían 0 abonos |
| 🟢 | Pedido entregado usa el costo ACTUAL del producto; si el producto ya no existe el costo queda en 0 y la ganancia sale inflada | 20261122_tienda_pedidos.sql:314-322 | No (3 entregados con costo correcto) |
| 🟢 | Un pago de monto 0 cuenta como «pago» y como persona que «pagó» en el reporte de Mensualidades y baja el promedio | app-2-login.js:2508-2517 | No en dic; 3 existen en meses pasados (`78fe5c`, `245244`, `edfef9`) |
| 🟢 | 3 cuentas de coaching/PRO figuran «Sin pago»: `efe2c3` (PRO sin pago), `bb867c` (premium, 4-dic, sin pago) y `941864` (premium, 0 sesiones, perfil mínimo, aspecto de cuenta de prueba) | simulación P1.3 | `941864` mete ruido permanente en «Sin pago» y en «Entrenan conmigo» |

## Respuesta a las preguntas del orquestador

### P1.1 El final del mes PRO — CIERTA en lo urgente; la fecha se calcula bien, la explicación falla
Medido: 13 Libres con `proTrialUntil` del 9-dic 01:30Z al 17-dic 16:28Z, todas con el coach, 0 pagos, 3-5 rutinas cada una (autogeneradas). Ninguna menor. **9 de las 13 nunca han entrenado** (0 sesiones); entrenaron `4da883` (17), `8883ad` (4), `453d92` (2), `e3800a` (1).
- Medianoche Colombia vs UTC: **SANO.** `proTrialDaysLeft` (avi-core.js:7519-7524) cuenta días de calendario Colombia (`floor((ms-5h)/86400000)`) y `proTrialEndLabel` (:7527-7532) resta 5 h. La primera (9-dic 01:30Z = 8-dic 8:30 p. m.) ve «Hoy termina» todo el 8-dic y «8 de diciembre». Desde hoy 5-dic ya ve «Te quedan 3 días» (la banda sale con menos de 5). Control: con 00:30Z del 9-dic da 0 = «hoy», con 01:31Z `proTrialActive` da falso.
- Qué cambia al vencer (sin escritura, por reloj): plan `libre`; se apagan progreso por ejercicio (app-2-login.js:1277), récords (app-4-entreno.js:480), constancia (:4005), entrenamiento en números (:4594), plan y registro de comida (app-5-salud.js:527, 623, 779), medidas (:1336), fotos (:1793; al intentar subir: «vienen con tu plan», :1633) y los consejos del coach en Hoy (app-4-entreno.js:1717). El candado está en la VISTA: ningún dato se borra ni se poda (revisé que no hay limpieza al bajar de plan). Rutinas e historial de sesiones siguen. También cambia el regenerado automático: un Libre que cambie lugar/objetivo/nivel/días recibe rutina nueva (app-3-coach.js:436); durante la prueba no.
- ¿La banda dice la verdad? Fecha: sí. Lo que se queda: sí para rutinas e historial de sesiones. Omite récords, constancia y «en números» (ver hallazgos). Sin precio, por decisión del PO. Botón «Seguir con AVI PRO» → `avientrena.com/ir/app-pro` (app-4:1942-1946), correcto.
- Lo que falla: después del vencimiento no hay banda (Hallazgo 1) y el coach no se entera (Hallazgo 2).

### P1.2 Las 9 filas con `proTrialUntil: null` — FALSA como «error»: es el rastro a propósito de `setClientPlan`
`setClientPlan` hace `c.proTrialUntil=null` al subir de plan (app-3-coach.js:2260; comentario «el nivel que el coach elige manda sobre la prueba»). Medido: las 9 son EXACTAMENTE personas auto-registradas desde el 8-nov que el coach subió (8 premium + 1 PRO), 7 de las premium con 1 pago y subidas 0-2 días después de registrarse. Control de cobertura: 22 con clave = 13 con fecha + 9 con null; ninguna Libre con null. Efecto en lo que ven: ninguno, `proTrialActive` exige tier libre (avi-core.js:7511). Dos de las nueve no tienen pago (`efe2c3` PRO, `bb867c` premium): ver P1.3.

### P1.3 ¿Quién aparece debiendo? — FALSA la hipótesis de falsos deudores; 0 casos
Corrí el avi-core.js real (`MS.getStatus`, `clientPlan`, `clientIsBillable`, `clientIsChargeable`) sobre los 46 de producción (campos de plan, cortesía, suspensión y pagos; script propio en la carpeta temporal, fecha de corte 5-dic). Resultado (plan | estado | cobrable):
- PRO en prueba: 13 → `trial`, NO cobrable.
- Cortesía: 4 (2 PRO, 1 premium, 1 libre) → `courtesy`, NO cobrable. Suspendidos: 2 (Libres) → `inactive`, NO cobrable.
- Libres: 14 sin pago (`pending`, NO cobrable: 6) o con pagos viejos (`overdue`, 5, NO cobrable). Ningún Libre cuenta como deuda.
- Coaching: 11 al día + 1 por vencer + 1 en gracia (`5635f2`, vencía 29-nov: deuda legítima).
- Sin pago y cobrables: `efe2c3` (PRO), `bb867c` y `941864` (premium). Legítimo salvo `941864` (parece cuenta de prueba, ver tabla).
- El coach (`_self`) queda fuera por `isSelfClient`; las 2 filas coach no son clientes.
- Falsos negativos (alguien que paga y no aparece): ninguno. Hay 5 Libres con pagos viejos (`78fe5c`, `245244`, `6e54e2`, `4bb15d`, `5ef864`); es la regla v733 a propósito. El más reciente es `4bb15d` (pagó 17-oct, venció 16-nov): conviene que el coach lo confirme como baja y no como olvido.
- Cifras que salen: Activos del Inicio = 12 (11 al día + 1 por vencer); mensualidades de diciembre = $510.000 (3 pagos: `b9dadc` 130k, `782c6c` 180k, `03b37e` 200k); ingreso mensual recurrente de los que están al día o por vencer ≈ $1.890.000 (12 personas) + $130.000 en gracia.
- Control: la misma simulación reproduce los números del baseline (22 con pagos, 4 cortesía, 2 suspendidos).

### P1.4 «Recomienda AVI» — CIERTA en lo difícil de seguir; el alcance está bien cerrado
- Qué promete: «Si alguien entra al coaching con <coach> por tu recomendación y paga su primer mes, tu siguiente mes te sale $20.000 más barato. Es por cada persona, sin tope» (app-4-entreno.js:2008, 2053). La web lo repite y agrega que lo que sobra sigue al mes siguiente (FAQ.tsx:207-210).
- A quién se le muestra (`referidoPuede`, avi-core.js:5496-5504): plan con coach, facturable (ni cortesía ni coach), edad registrada ≥ 18, estado `active` o `expiring`. Con los datos de hoy: 11 adultos. Fuera correctamente: menores (`b9dadc`, 12 años, premium y pagando, queda fuera), cortesía, en gracia, sin pago, Libres, PRO, en prueba y el coach (UI, app-4:1996). Control: el menor pagando sí queda fuera, o sea el filtro discrimina.
- Cómo sabría el coach quién se ganó el premio: solo si el amigo escribe el nombre en WhatsApp. En la app no hay registro (Hallazgo 2). «Hoy alguien trajo a otra persona y nadie lo sabe?»: **NO SE PUDO MEDIR** del todo: la prueba vive en WhatsApp (fuera de la base). Lo medible: 0 cuentas llegaron por el enlace de recomendación.
- El mensaje que comparte la persona dice «prueba la app gratis» y manda a la web, no a la app; el amigo cae en AVI Libre con su mes PRO, no en el coaching; el premio exige pasar luego al coaching. Es coherente, pero mide que la ruta es larga.

### P1.5 ¿Cuadran las cifras de plata? — CIERTA que cuadran; hay bordes sin víctima
- Inicio, Mensualidades y Pagos usan el mismo filtro (`clientIsBillable`) y el mismo criterio de mes por la fecha del pago (app-2-login.js:1998-2003 y 2507-2512): mismo $510.000.
- Tienda separada: «Mensualidades» no suma suplementos; la Tienda del Inicio y «Ventas» salen de la misma `suplAgregadoMes` (app-6-extra.js:4457, 4175): imposible que difieran. Diciembre: vendido $313.000 (4 ventas vivas: 2 creatinas de 110.000, 1 colágeno de 90.000, 1 sobre de 3.000), cobrado $6.000, te deben en total $549.000.
- Ventas en cuotas y abonos: `suplSaldo` = precio − abonos (no se guarda), cobrado por la fecha del abono (una venta de nov con abono el 2-dic cuenta en dic): coherente. Total y cantidad: el `precio` de una venta con cantidad 3 es el total (9.000 de 3×3.000), verificado en las 21 ventas vivas.
- Pedido entregado: se vuelve UNA venta enlazada (`pedido_id`), no se cuenta dos veces: los 3 pedidos entregados tienen venta con el mismo total y cantidad; el cancelado y el pendiente no tienen venta (control: 1 y 1).
- Venta borrada: sale de saldo, vendido y ganancia; con abonos también hace desaparecer lo cobrado (hallazgo menor). 0 casos hoy.
- Pagos de membresía y suplementos nunca se cruzan: ni en la ficha (pestaña Compras, app-6-extra.js:3833) ni en el Inicio.

## Lo que verifiqué y está SANO (con números)
- Cálculo de días de la prueba y etiqueta de fecha cruzan bien la medianoche Colombia/UTC (casos 00:30Z y 01:31Z del 9-dic).
- 0 falsos deudores sobre 46 personas con el código real; 13 en prueba, 4 cortesía, 2 suspendidos, 14 Libres: 0 cobrables.
- Fechas de fin de la prueba: ninguna pasa de 30 días contados desde el momento en que se concedió. Ojo, el fin NO es siempre «alta + 30 días»: 4 personas con altas distintas (3, 6, 8 y 9-nov) comparten exactamente el mismo fin (9-dic 01:30:21Z) y una registrada el 6-oct también termina el 9-dic: se les concedió el mes de una sola vez al salir v734 (~9-nov), no desde su alta. Lo registradas desde entonces sí cuentan alta+30 (alta 17-nov → fin 17-dic). Por eso 12 de las 13 vencen en una semana (9 al 11-dic): el pico de decisiones de venta cae junto.
- «Recomienda»: el menor que paga queda fuera; cortesía y gracia fuera.
- Ventas: 21 ventas vivas, 2 borradas (0 abonos), 3 pedidos entregados enlazados 1 a 1.

## Sospechas sin medir
- Si `daily-notifs` o algún push avisa del fin de la prueba al propio asesorado: no encontré nada en `supabase/` (solo migraciones), pero no leí las 3 funciones completas.
- Un asesorado que borra su cuenta y se registra de nuevo recibe otro mes PRO (el trigger lo permite si trae `proTrialUntil` ≤ 31 días). Es para P2 / el DBA; no lo probé.
- Cuántos de los 11 con permiso para recomendar ya mandaron el mensaje: no hay registro de envíos (`ax_refvista_*` vive en el teléfono).
- Si el coach, al subir de plan a quien pagó, siempre registra el pago: `efe2c3` y `bb867c` están subidas sin pago; puede ser regalo o tecleo pendiente (solo el coach lo sabe).

## Qué NO miré y por qué
- Navegador local: no hizo falta, todo se resolvió leyendo el código y con SQL.
- La web de venta más allá de `FAQ.tsx` y `canales.ts` (es de otro repo y no cambia la plata de la app).
- Precios de AVI PRO y del coaching como política (decisión del PO); solo medí lo que la app calcula.
- Seguridad de tienda y llaves: es el frente P2.
