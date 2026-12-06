# BRIEFING COMÚN — R23 «LA PLATA Y LAS LLAVES» (2026-12-05)

Lee este archivo completo antes de hacer nada. Aplica a las dos áreas (P1 y P2).

El encargo del dueño se juzga con el criterio de las rondas anteriores: **«auditorías serias, nada
genérico»**. Un informe lleno de buenas prácticas genéricas se considera FALLIDO aunque esté bien escrito.
El molde completo (qué es un hallazgo serio, reglas, cómo entregar) es el de la R17:
`docs/auditoria-construido-2026-09-30/_BRIEFING.md`. Aquí va lo que cambia.

---

## Por qué existe esta ronda

Desde la última auditoría (R17, 30-sep, v692) salieron **77 versiones (v693 → v769)** sin una mirada
independiente. Esta ronda es el **primer frente**: lo que toca **plata y acceso**. (El segundo frente,
entreno y salud, va después.)

- **Cobros y planes:** v700 «Recomienda AVI» con premio ($20.000) · v731 la lista por plan · v733 «a un
  Libre no se le cobra» · v734 el mes de AVI PRO de bienvenida · v756 C la plata separada (Mensualidades
  sin suplementos, pestaña Compras, Pagos solo con la membresía).
- **La tienda de suplementos** (v756 A-E, v767-v769): la persona pide desde la app, el coach entrega,
  stock por libro, quién la ve persona por persona, fotos en un almacén público, cuotas y abonos.
- **Las llaves:** el arreglo de seguridad del 22-nov (`b12ec3c`, trigger `user_data_campos_del_coach`:
  el asesorado ya no se cambia plan, pagos ni prueba PRO desde su fila) y v765 cerrar sesión (fuera de
  las barras, con dos toques).

**Lo que lo vuelve urgente (medido hoy):** **13 personas Libres tienen su mes de AVI PRO de bienvenida
terminando entre el 9 y el 17 de diciembre** (la primera en 4 días). Nadie ha vivido todavía el final
de la prueba en producción: 0 pruebas vencidas. Y la tienda ya mueve plata real: 23 ventas, 5 pedidos.

| Área | Qué cubre | Quién (lee su archivo de rol en `.claude/agents/`) |
|---|---|---|
| **P1** | **Cobros y planes**: quién aparece debiendo y quién no, el mes PRO y su final, «Recomienda AVI» y su premio, que las cifras de plata cuadren entre Inicio, Mensualidades, Pagos, Compras y Ventas. **Código + SQL; navegador local opcional (puertos 9520-9529 / 8920-8924).** | `mateo-data.md` + `camilo-growth.md` |
| **P2** | **La tienda y las llaves**: quién puede pedir, stock y precio del lado del servidor, el almacén de fotos, el trigger del 22-nov y otros caminos para tocar plata o acceso, lo que queda en el teléfono al cerrar sesión. **Código + SQL; navegador local opcional (puertos 9530-9539 / 8925-8929).** | `andres-dba.md` + `julian-qa.md` |

---

## El producto (igual que en la R17)

PWA vanilla JS sin build (`index.html` + `app-1…7-*.js` + `avi-core.js` + `sw.js`), backend Supabase
proyecto **`eoebhrxbokyllqalyecj`** (el otro proyecto NO es este producto). *Offline-first*:
`localStorage` es la fuente de verdad y sincroniza hacia Supabase. El repo es **PÚBLICO y
seudonimizado**: escribe SOLO seudónimos; la tabla real está en `~/.avi/seudonimos.json` y nunca se
copia ni se cita. Lee los **GOTCHAS VIGENTES** de `CLAUDE.md` antes de reportar algo.

---

## MAPA DE LA SUPERFICIE (verificado contra HEAD `f498cae` = avi-v769)

### P1 · Cobros y planes
- `avi-core.js`: `isFreeClient` :7493 · `PRO_TRIAL_DAYS` :7505 (30) · `proTrialUntilFrom` :7506 ·
  `proTrialActive` :7510 · `proTrialDaysLeft` :7519 · `clientPlan` :7575 · `clientIsBillable` :7891 ·
  `clientIsChargeable` :7899 (cobrable = facturable, no Libre y sin prueba PRO vigente).
- `app-4-entreno.js`: `PRO_TRIAL_BAND_DAYS` :1768 (5) · `renderTrialEndBand` :1769 (la banda de los
  últimos días).
- «Recomienda AVI» (v700): `avi-core.js` `REFERIDO_CADA_DIAS` :5490 (14) · `REFERIDO_PREMIO` :5491
  (20000) · `referidoUrl` :5494 (`/de/referido` en la web) · `referidoPuede` :5496 ·
  `referidoTarjetaToca` :5510 · `referidoMensaje` :5522. `app-4-entreno.js`: `_referidoCliente` :1998 ·
  `shareReferido` :2012 · `renderWfReferido` :2023 · `renderReferidoPerfil` :2047. Condiciones públicas:
  `AVI_REFERIDO_CONDICIONES` = la web `…/ayuda#referidos` (el repo de la web es `Desktop/AVI/avi-web`).
- La plata separada (v756 C, `978a657`) y el Inicio (v756 D, `5c7baea`): `app-2-login.js`,
  `app-3-coach.js`, `app-6-extra.js` (usa `git show` de esos commits para ubicar las funciones).
- Suplementos (ventas del coach): `avi-core.js` `suplMonto` :14668 … `suplQuienDebe` :14769 ·
  `suplAgregadoMes` :14739 · `suplSaldo` :14687.

### P2 · La tienda y las llaves
- Migraciones (aplicadas en producción): `supabase/migrations/20261114_coach_ventas_suplementos.sql`
  (tablas `coach_productos`, `coach_ventas` + políticas) · `20261121_user_data_campos_del_coach.sql` ·
  `20261122_tienda_pedidos.sql` (tabla `tienda_pedidos`, `tienda_pedir`, `tienda_cancelar`,
  `tienda_entregar`, `tienda_cargar_stock`, `coach_stock`, `_tienda_edad`) · `20261123_tienda_por_persona.sql`
  (regla `tiendaVer` de tres estados; recrea el trigger con la clave nueva) · `20261130_tienda_fotos.sql`
  (almacén `tienda` y sus 4 políticas) · `20261201_tienda_detalle.sql`. **La versión vigente de
  `tienda_catalogo` es la ÚLTIMA que la recrea; lee la desplegada en la base, no solo el archivo.**
- Claves «del coach» dentro de `user_data.profile` que el trigger protege: `payments`, `tier`,
  `suspended`, `courtesy`, `proTrialUntil`, `tiendaVer` (+ las columnas `role` y `coach_id`).
- App: `avi-core.js` `tiendaVerPorDefecto` :14828 · `tiendaVeTienda` :14832 · `tiendaMuestraProducto`
  :14866 · `tiendaFotoRuta` :14886 · `tiendaPushTexto` :14904. `app-6-extra.js` `suplInit` :3713 (copia
  local `ax_supl`) · `suplEscribir` :3786 · `tiendaPedir` :4351 · `tiendaCoachAbrir` :4469.
- Cerrar sesión (v765): `app-2-login.js` `logout` :509 · `_salirDesarmar` :750 · `ajustesSalir` :755.
- Pruebas que ya existen (no las repitas: busca lo que NO cubren): `scripts/sql/probar-tienda.sql`,
  `scripts/sql/probar-tienda-por-persona.sql`, `scripts/comprobar-tienda-flujo.cjs`,
  `scripts/arnes-tienda.cjs`, `scripts/arnes-ventas.cjs`.

---

## BASELINE MEDIDO HOY (5-dic-2026) — créelo, NO lo vuelvas a medir

Medido por el orquestador con `SELECT` de solo lectura sobre producción. **Si tu trabajo contradice un
número de aquí, dilo explícitamente: eso es un hallazgo en sí mismo.**

- HEAD limpio en **`f498cae` (avi-v769)**, en producción desde el 1-dic. Suite 1740.
- `user_data`: **48 filas** = **2 coach** + **46 personas**. Por `profile->>'tier'` (unidad = filas de
  personas): **27 `libre`**, **14 `premium`**, **3 `app`**, **2 sin tier**. **4** con `courtesy` true ·
  **2** con `suspended` true · **22** con `payments` (arreglo no vacío) · **46** con la columna `coach_id`.
- Mes PRO de bienvenida: **22 filas tienen la clave `proTrialUntil`**: **13 Libres con fecha** (fin entre
  **2026-12-09 01:30 UTC** y **2026-12-17 16:28 UTC**, todas vigentes) y **9 con `null`** (8 `premium`,
  1 `app`). **0 pruebas vencidas.**
- `tiendaVer`: **20 filas** con la clave, **las 20 en `true`**, ninguna en `false`.
- Tienda: **8 productos** en `coach_productos` · **23 ventas** en `coach_ventas` · `tienda_pedidos`:
  **3 entregados, 1 cancelado, 1 pendiente** · **7 archivos** en el almacén `tienda`.
- El trigger `user_data_campos_del_coach` **existe** en producción (1).

### Ya conocido — NO lo reportes
- La tienda por defecto la ven solo quienes entrenan con el coach (plan distinto de `libre` y `app`);
  Libres y PRO no. **Decisión del dueño** (v756 A).
- Un pedido pendiente de alguien a quien luego se le apaga la tienda SIGUE llegando y se puede entregar
  o cancelar. **Documentado y a propósito** (`20261123_tienda_por_persona.sql`, cabecera).
- Cerrar sesión solo está en Perfil › Ajustes y al final del menú del coach, con dos toques. **Decisión
  del dueño** (v765: «cada rato toco ese botón y me cierro sesión»).
- Los suplementos se cobran aparte de la mensualidad. **Decisión del dueño.**
- Los falsos positivos 6 a 10 de la R17 siguen vigentes (historia del repo, protección de contraseñas
  filtradas, nutrición/comunidad congeladas, no perseguir a quien no abre, «faltan tests» sin víctima).

---

## PREGUNTAS DEL ORQUESTADOR (son HIPÓTESIS: pueden ser falsas)

### P1 · Cobros y planes
1. **El final del mes PRO (lo más urgente).** ¿Qué ve exactamente cada una de las 13 personas el día que
   se le acaba la prueba (9-dic en adelante), y qué deja de funcionar? ¿Pierde algo que armó durante el
   mes (una rutina, un historial, un ajuste PRO) o solo deja de verlo? ¿La banda de los últimos 5 días
   dice la verdad (fecha y lo que pasa después)? ¿El cálculo de días cruza bien la medianoche de
   Colombia frente a UTC (la primera vence a las 01:30 UTC = 8:30 p. m. del 8-dic en Colombia)?
2. **¿Qué son las 9 filas con `proTrialUntil: null`?** ¿Las dejó el código a propósito (al pasar a
   premium/app) o es un rastro de un error? ¿Alguna de esas personas ve algo raro por eso?
3. **¿Quién aparece debiendo?** Cruza `clientIsChargeable` con los 46 de la base: ¿alguien a quien NO se
   le debe cobrar (Libre, en prueba PRO, cortesía, el propio coach, suspendido) cuenta como deuda en
   Mensualidades, Pagos o el Inicio? ¿Y alguien que SÍ paga queda fuera?
4. **«Recomienda AVI».** ¿Qué promete exactamente (el texto en la app y las condiciones en la web), a
   quién se le muestra, y cómo sabría el coach que alguien se ganó los $20.000? ¿Hay hoy alguien que
   trajo a otra persona y nadie lo sabe? ¿Se le muestra a quien no debe (menores, Libres sin coach, el
   coach)?
5. **¿Cuadran las cifras de plata?** Entre el Inicio, Mensualidades, Pagos, la pestaña Compras de la
   ficha y Ventas: una venta en cuotas o con abonos, un pedido de la tienda entregado, una venta borrada.
   ¿Algo se cuenta dos veces o se pierde?

### P2 · La tienda y las llaves
1. **¿Hay otro camino para que un asesorado toque plata o acceso?** El trigger cubre el UPDATE y el
   INSERT de su fila en `user_data`. ¿Y borrar su fila y recrearla, otras columnas, `coach_settings`,
   las funciones `SECURITY DEFINER` de la tienda, las políticas de `coach_productos`, `coach_ventas` y
   `tienda_pedidos`? ¿El coach de OTRA persona puede leer o tocar lo que no es suyo?
2. **¿Quién puede pedir y a qué precio?** ¿Puede pedir alguien que no debe (Libre, menor con un producto
   `no_menores`, alguien a quien el coach apagó, alguien de otro coach)? ¿El precio y el stock salen del
   servidor o del teléfono? ¿Dos pedidos a la vez del último frasco dejan el stock en negativo?
3. **Las fotos de la tienda** (almacén público `tienda`): ¿puede un asesorado subir o pisar una foto?
   ¿Un coach puede pisar la de otro? ¿Algo en la ruta o en el archivo dice de quién es?
4. **Cerrar sesión en un teléfono compartido** (v765): después de salir, ¿qué queda en el teléfono de la
   persona anterior (`ax_supl`, ventas del coach, pedidos, pagos) y lo ve quien entra después? ¿Salir con
   escrituras pendientes sin red (la tienda guarda `pend`) las pierde en silencio, y la app lo avisa?
5. **El aviso del pedido al coach** (`tiendaPushTexto`): ¿qué dice y a quién le llega?

---

## REGLAS DURAS (las de la R17, con estos cambios)

1. 🔒 **SOLO LECTURA contra producción.** `SELECT` sí; para ver qué puede LEER un rol, impersonarlo dentro
   de `begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"<uuid>",
   "role":"authenticated"}', true); select …; rollback;` con SOLO `SELECT` dentro. **NO llames funciones
   que escriben (`tienda_pedir`, `tienda_entregar`, `tienda_cargar_stock`…) ni siquiera dentro de una
   transacción deshecha**: si necesitas esa prueba, escríbela completa en tu informe (sección «Sospechas
   sin medir») y el orquestador decide si la corre.
2. 🔒 Cero cuentas nuevas, cero correos, cero cambios de contraseña, cero pedidos. Ni la cuenta QA.
3. 🔒 **NO toques el código del repo.** Solo escribes tu informe. Un script propio va en tu carpeta
   temporal, no en `scripts/`.
4. 🔒 Evidencia verificable en cada hallazgo (`archivo:línea`, la consulta y su resultado, o la salida del
   comando), nombres verbatim, y **cómo intentaste tumbarlo**.
5. ⚠️ Toda medición lleva **control de discriminación y de cobertura**. Un cero sin control no vale. En SQL,
   `NOT (condición)` sobre una clave ausente descarta la fila en silencio; `?` es verdadero aunque el
   valor sea `null` (el baseline de arriba lo muestra).
6. ⚠️ No corras matrices de sabotaje (`_sabotaje-*`): mutan el árbol y el otro agente lo está leyendo.
7. ⚠️ Navegador solo en `localhost` con tus puertos; el sello `cloudWriteSealed` impide escribir a
   producción desde ahí: **no lo desactives**.
8. ⚠️ En el Bash de esta máquina las barras invertidas dentro de un heredoc se destrozan: un script con
   `\` va a un archivo escrito con la herramienta de escribir.

---

## CÓMO ENTREGAS (obligatorio, y va PRIMERO)

**Antes de investigar nada, CREA tu archivo con el esqueleto vacío. Después, escribe en el archivo al
cerrar CADA pregunta, no al final.** En tres rondas los agentes se cortaron por el límite de la cuenta y
lo que no estaba escrito se perdió.

Tu archivo: `docs/auditoria-plata-2026-12-05/P1-cobros.md` o `…/P2-tienda-llaves.md`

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
