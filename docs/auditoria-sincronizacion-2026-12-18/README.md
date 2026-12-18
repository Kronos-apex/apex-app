# R26 · SINCRONIZACIÓN: QUE NADA SE PIERDA (2026-12-18) — consolidado del orquestador

Informes: `S1-forense.md` (respaldos día contra día) y `S2-escenarios.md` (código y escenarios). Cada punto de
abajo lo MIDIÓ el orquestador antes de llevarlo al dueño (código leído + reproducción con su control).

## Veredicto
En 45 días de respaldos reales (22-oct → 17-dic, 44 pares, 9 días sin respaldo) **no se perdió ningún entreno,
pago, peso, foto, mensaje, venta ni pedido, y ninguna rutina volvió atrás** (control: 6 de 6 pérdidas plantadas
detectadas). Las protecciones de v566-v625 funcionan. Pero el código tiene UN defecto confirmado con víctimas
posibles y dos riesgos reales que todavía no han dejado víctima medible.

## Confirmado por el orquestador
| # | Sev. | Qué | Evidencia | ¿Víctima? | Costo |
|---|---|---|---|---|---|
| 1 | 🔴 | **Lo que el asesorado cambia en su propio plan no sube a la nube desde v623 (17-sep):** «Mover a hoy en mi plan», «¿Guardar estos cambios para la próxima vez?» (reorden) y ajustar series. Al reabrir la app, el plan vuelve atrás sin aviso. | `rowToClient` comparte el arreglo de rutinas (avi-core.js ~8836) y la base lo guarda tal cual al arrancar con red (app-3-coach.js:940) y en el refresco (app-1-infra.js:1180); `_authBaseSet` guarda la REFERENCIA en memoria (app-1-infra.js:1458), así que `tocoRutinas` (app-1-infra.js:1487) compara la lista consigo misma. Reproducido (`r26-s2/s1b.js`): HEAD sube solo `profile`; control v622 sube `profile,routines`. `_missMoveTodayAhora` cambia `r.day` en sitio (app-4-entreno.js ~2018). | No medible: el defecto no deja rastro en la nube por construcción (la marca de «Mover a hoy» vive solo en el teléfono). La tarjeta de «Mover a hoy» sale cada vez que alguien se salta un día. | Bajo: la base como COPIA + test que edite en sitio. |
| 2 | 🟡 | **El panel del coach con una ficha abierta desde antes, o la misma persona en dos aparatos, sube columnas ENTERAS** (récords, medidas, historial, peso): lo que el asesorado registró después se borra. Solo los mensajes se unen (v625). | `_persistCoachWrite` → `UD.updateClientRow(id,{[col]:slice})` sin leer la nube salvo `msgs` (app-1-infra.js ~1695-1705); `_flushAuthOnline` fusiona solo perfil/rutinas (app-3-coach.js ~681-700). Reproducido en `s2.js`/`s4.js` con control. | **0 en 45 días** de respaldos (S1: ningún récord, medida ni sesión perdidos). | Medio: las fusiones puras ya existen (`mergeHistory`, `mergePRs`, `mergeMedidas`, `mergeBodyweight`); falta aplicarlas al escribir. |
| 3 | 🟡 | **Si el teléfono del asesorado muere justo entre «leer la nube» y «guardar», un pago que el coach acababa de registrar se borra.** | `_mergeOwnWithCloud` adelanta la base (app-1-infra.js:1492) antes de que `upsertOwn` confirme (~1567). `s67.js` P7: real → `["nov"]`, control sin adelantar → `["nov","dic (coach)"]`. | 0 pagos perdidos en 45 días. Ventana de 1-2 viajes de red. | Bajo, en la misma función que el 1. |

## Menores (no se llevan como decisión)
- El récord con error de tecleo (P «Elena Romero», e8, 25 kg×12) lo borró `sanitizePrs` al arrancar el asesorado
  (app-3-coach.js ~577-629), sin lápida: es el blanqueo de cifras absurdas, a propósito. Una copia vieja podría
  resucitarlo hasta el siguiente arranque.
- Una sesión «Pierna» guardada dos veces (P «Elena Romero», 16-nov): la 2.ª empezó 29 s después de guardarse la 1.ª,
  mismas series y kilos. 1 de 1.168. Mecanismo sin confirmar.
- 57 de 423 entrenos nuevos sin «Finalizar» (gente que sale sin cerrar), no pérdida.
- Relojes: en las fusiones por «modificación más reciente» gana siempre el teléfono adelantado.
- P-bb867c pasó de premium a libre el 6-dic desde el panel y volvió a premium el 10-dic: preguntar al dueño.

## Qué se arregló
- **v816:** el 1 (base como copia + fusión de rutinas rutina por rutina) y el 3 (respaldo local antes que la base).
- **v817:** el 2 (unir con la nube al escribir: panel, fila propia, reconexión y cola del coach) y la cola que dependía del reloj del teléfono.
- **Abierto:** un pago registrado a la vez desde dos aparatos del coach, plantillas y biblioteca del coach en dos aparatos (S2 4c/4e/4f).

## Qué NO miró esta ronda
Un teléfono real (otra vez), dos aparatos reales a la vez, y pérdidas que se deshacen el mismo día (los respaldos
son una foto diaria a las 8 p. m.).
