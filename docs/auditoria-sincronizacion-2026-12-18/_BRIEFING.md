# BRIEFING COMÚN — R26 «SINCRONIZACIÓN: QUE NADA SE PIERDA» (2026-12-18)

Lee este archivo completo antes de hacer nada. Aplica a las dos áreas (S1 y S2).

El encargo del dueño se juzga con el criterio de las rondas anteriores: **«auditorías serias, nada
genérico»**. Un informe lleno de buenas prácticas genéricas se considera FALLIDO aunque esté bien escrito.
Molde completo (qué es un hallazgo serio, reglas, cómo entregar): `docs/auditoria-construido-2026-09-30/_BRIEFING.md`
y `docs/auditoria-relojes-y-primera-semana-2026-12-17/_BRIEFING.md`. Aquí va lo que cambia.

---

## Por qué existe esta ronda

En 25 rondas **la sincronización nunca tuvo auditoría propia** (la de Cuentas, 27-sep, miró ingresos y servidor).
Y es la zona donde una falla cuesta más: un entreno, un récord, un pago o una rutina que **desaparece sin que nadie
lo borre** no vuelve, y nadie se entera. Las fallas de esta zona se han encontrado UNA POR UNA, después de que un
asesorado la sufrió: el vaso de agua que el panel borraba (v623), el récord borrado que volvía (v621), el «1 sin
guardar» pegado (v713), «necesito internet para entrar» (v688), los borrados de medidas/fotos/peso que la nube
resucitaba (v566/v568/v614). **Esta ronda busca las que todavía no ha sufrido nadie… o que alguien ya sufrió sin
saberlo.**

**El disparador (18-dic):** al cambiar rutinas de 17 asesorados desde la nube, el orquestador comprobó que la
fusión trata la lista de rutinas como UNA sola pieza (`mergeOwnRow3` → `mergeProfile3`, avi-core.js ~4943-4964): si
el teléfono la cambió respecto de la base, **gana el teléfono entero**, aunque el coach haya cambiado otra rutina
distinta en la nube. Nadie ha medido cuántas veces pasa eso en la vida real.

| Área | Qué cubre | Quién (lee su archivo de rol en `.claude/agents/`) |
|---|---|---|
| **S1** | **Forense con datos reales**: comparar los respaldos diarios día contra día y encontrar lo que **desapareció, se encogió o volvió atrás** sin una acción de borrar. **Solo Node + SQL de solo lectura. Sin navegador.** | `andres-dba.md` + `mateo-data.md` |
| **S2** | **Código y escenarios**: dos aparatos de la misma persona, coach y asesorado tocando lo mismo, entrenar sin internet y volver, la app cerrada a mitad de guardar, la cola de reintentos, relojes de teléfono desfasados. **Node con las funciones reales; navegador local opcional (puertos CDP 9620-9629, servidor 8970-8974).** | `julian-qa.md` + `lucas-qa-func.md` |

---

## El producto

PWA vanilla JS sin build (`index.html` + `app-1…7-*.js` + `avi-core.js` + `sw.js`), backend Supabase proyecto
**`eoebhrxbokyllqalyecj`**. *Offline-first*: `localStorage` es la caché y escribe HACIA Supabase. Los datos de cada
persona viven en `user_data` (columnas `profile`, `routines`, `history`, `prs`, `bodyweight`, `medidas`, `photos`,
`msgs`, `nutrition`, `templates`, `coach_settings`; las rutinas están en la COLUMNA `routines`). El coach escribe en
las filas de sus asesorados; cada asesorado en la suya. El repo es **PÚBLICO y seudonimizado**: escribe SOLO
seudónimos (`~/.avi/seudonimos.json`, nunca se copia ni se cita). Lee los **GOTCHAS VIGENTES** de `CLAUDE.md` y,
antes de reportar algo de una zona, `grep -n "<tema>" docs/gotchas.md` (la zona «App / datos» es larga y tiene
mucho de esto).

---

## MAPA DE LA SUPERFICIE (HEAD `213b291` = avi-v815, en producción)

### Fusiones puras (avi-core.js)
- `mergeProfile3(base, local, cloud)` (~4943): por CLAVE del perfil; si local cambió respecto de base → local, si no → nube.
- `mergeOwnRow3(base, local, cloud)` (~4957): perfil por clave + lápidas de récords; **rutinas = una sola clave**.
- `mergeAuthRow(localRow, cloudRow)` (~4965): history (`mergeHistory`), prs (`mergePRs` + `applyPrTombs`),
  msgs (`mergeMsgs`), bodyweight (`mergeBodyweight`, por día, gana la modificación más reciente), medidas
  (`mergeMedidas`, por id, más reciente), photos (`mergePhotos`). Búscalas todas y lee sus comentarios.
- `prTombsMerge`, `applyPrTombs`, `canonJSON`.

### Escrituras y lecturas (app-1-infra.js salvo que se diga)
- Asesorado, su propia fila: lectura y fusión de `profile,routines` (~1466-1492, `_authBaseGet/_authBaseSet`,
  `tocoRutinas`), envío (~1560-1570: `sendRoutines` decide si manda rutinas), `UD.upsertOwn`.
- Refresco desde la nube que pisa lo local: ~1170-1185 (`client.routines=row.routines`).
- Coach → filas de sus asesorados: bucle ~1643-1671 (`_coachSnap` como base, `UD.readClientCol` + `mergeOwnRow3`,
  `UD.updateClientRow`); fallas a la cola `_cwqAdd`/`_cwqDrop`.
- Coach → su propia fila: `_persistAuthUser` (~1516): plantillas (`ax_tpl` → `templates`, ARREGLO ENTERO),
  `coach_settings` (objeto entero). Carga al entrar: `_enterCoachAuth` (app-3-coach.js ~1450).
- La cola de reintentos `_cwq*` y `_setAuthDirty`; `cloudWriteSealed` (sella escrituras desde localhost).
- `SB_KEYS` (~467) y `_COACH_SETTINGS_KEYS`. El historial se empareja por `sessionId` (claves de sesión en CLAUDE.md).
- ¿Qué toca el TELÉFONO del asesorado dentro de `routines`? (mover ejercicio v806, «Cambiar ejercicio» v808,
  calentamiento, `todayPick*` v791, ánimo…). Cada vez que lo toca, su arreglo entero gana la próxima fusión.

---

## BASELINE MEDIDO HOY (18-dic-2026) — créelo, NO lo vuelvas a medir
- **Respaldos locales:** `C:/Users/KRONOS/Desktop/AVI/backups/avi-backup-AAAA-MM-DD.json`, uno por día del
  **22-oct al 17-dic** (tarea de Windows a las 8 p. m.; algún día puede faltar si la PC estaba apagada: dilo).
  Cada uno trae `user_data` (todas las columnas), `apex_data`, `push_subscriptions`, `coach_productos`,
  `coach_ventas`, `tienda_pedidos`, `auth_users`. **Tienen nombres reales: NADA de su contenido va al repo.**
- **Respaldos en la nube:** tabla `apex_data_backups` (14 diarios + domingos por 90 días): sirven para ir ANTES del
  22-oct con `SELECT`.
- `user_data` hoy: 49 filas (incluye el coach y una cuenta QA «🧪 QA COACH (harness — no borrar)»).
- **Cambios HECHOS A PROPÓSITO hoy, 18-dic ~2:35 p. m., desde la nube con la llave de servicio (NO son hallazgos):**
  en 17 asesorados, la rutina «Full body funcional» perdió el Crunch (e18) y ganó «Remo con mancuerna a una mano»
  (e52) 3×12 tras las Lagartijas; una asesorada ganó una rutina «Pecho espalda» (martes); la plantilla «Full body
  funcional (plantilla)» del coach, igual. **Pregunta de bonus para S1:** si al cerrar tu trabajo ya existe el
  respaldo del 18-dic (8 p. m.) o puedes leer la nube, ¿esos cambios siguen ahí o algún teléfono los pisó?
- Borrados LEGÍTIMOS que la app permite (no son pérdidas si hubo la acción): récords (v620, con lápidas
  `profile.prTombs`), medidas (v566), fotos (v568), peso (v614), mensajes (`ax_msgclear`), rutinas que el coach
  borra, sesiones que se borran desde el historial (verifica si existe y cómo se marca). Antes de llamar «pérdida» a
  algo, descarta estas vías por código.

### Ya conocido — NO lo reportes
- Lo arreglado en v566, v568, v614, v620/v621, v623, v688, v713 (léelo en `docs/historial-versiones.md` y
  `docs/gotchas.md`). Si encuentras que alguno sigue vivo, eso SÍ es hallazgo grande.
- Todo lo de `docs/auditoria-cuentas-2026-09-27/README.md` y `docs/auditoria-relojes-y-primera-semana-2026-12-17/README.md`.
- 🧊 Comunidad y Registro de alimentos están CONGELADOS (decisión del dueño): solo reporta pérdida de datos ahí.
- 🚫 «Nada de retención» (decisión del dueño, 17-dic): no propongas recordatorios ni empujones.

---

## PREGUNTAS DEL ORQUESTADOR (son HIPÓTESIS: pueden ser falsas)

### S1 · Forense (datos reales)
1. **Lo que desapareció:** para cada persona y cada par de días consecutivos, ¿hay sesiones del historial (por
   `sessionId`/`id`), récords, tomas de peso, medidas, fotos, mensajes, pagos (`profile.payments`) o rutinas (por
   `id`) que estaban el día N y no el N+1, sin una vía de borrado legítima? Cuenta personas, cosas y fechas.
2. **Lo que se encogió:** sesiones que siguen pero con MENOS series hechas, menos ejercicios o `doneSets` menor que
   el día anterior; rutinas con menos ejercicios sin que el coach las editara.
3. **Lo que volvió atrás (A → B → A):** un valor que cambió y al día siguiente regresó al anterior = una copia vieja
   pisó una nueva. Mira sobre todo `routines`, `profile.payments`, `profile.habits`, `templates` y `coach_settings`.
4. **Lo duplicado:** la misma sesión dos veces (mismo día y rutina, ids distintos) o el mismo pago dos veces.
5. **El conflicto rutinas coach ↔ teléfono:** ¿cuántas veces en 57 días cambiaron las rutinas de una persona Y en el
   mismo intervalo hubo cambios hechos por su teléfono (p. ej. `profile.swapLog`, orden de ejercicios)? ¿Se perdió
   algún cambio del coach por eso?
6. **Lo que la nube tiene y el respaldo no, o al revés**, en las tablas de la tienda y las ventas (`coach_ventas`,
   `tienda_pedidos`): ¿filas que desaparecen?
7. Bonus: los cambios de hoy (ver baseline), ¿siguen en la nube?

### S2 · Código y escenarios
1. **Rutinas como una sola pieza:** enumera por código TODO lo que el teléfono del asesorado escribe dentro de
   `routines`. Para cada uno, ¿qué pasa con un cambio del coach hecho mientras ese teléfono estaba sin internet o con
   la app abierta desde antes? Reprodúcelo con `mergeOwnRow3` real en Node. ¿Y una rutina que el coach BORRÓ:
   vuelve?
2. **Dos aparatos de la misma persona** (celular + PC, o dos celulares): la misma sesión tocada en los dos; una
   sesión hecha sin internet en uno mientras el otro escribe; ¿se pierde o se duplica algo?
3. **La cola de reintentos** (`_cwq*`): ¿puede reenviar DESPUÉS una escritura vieja que pise una más nueva? ¿Se
   puede quedar algo atascado para siempre o borrarse sin subir? ¿Sobrevive a cerrar la app?
4. **El panel del coach abierto por días** (copia vieja en memoria): si cobra un pago o edita una ficha, ¿qué arrastra
   de su copia vieja? ¿Plantillas y `coach_settings` (arreglos y objetos ENTEROS): con el coach en el celular y en
   la PC a la vez, ¿se pierde lo que hizo en el otro?
5. **Relojes desfasados:** las fusiones que deciden por «la modificación más reciente» (peso, medidas, …) usan la
   hora del teléfono: un teléfono con la hora mal, ¿gana siempre o pierde siempre?
6. **Entrenar sin internet y volver:** la sesión del día, los récords y el peso: ¿todo llega una vez, en orden?
7. **La app cerrada a mitad de guardar** (entre leer la nube y escribir): ¿queda algo a medias?

---

## REGLAS DURAS
1. 🔒 **SOLO LECTURA contra producción.** `SELECT` sí (llave en `~/.avi/service-role.key`, nunca la imprimas ni la
   copies). Nada que escriba, ni dentro de una transacción deshecha.
2. 🔒 Cero cuentas nuevas, cero correos, cero cambios de contraseña, cero mensajes o avisos a nadie.
3. 🔒 **NO toques el código del repo.** Solo escribes tu informe. Tus scripts van en tu carpeta temporal, no en
   `scripts/`. Para correr `avi-core.js` en Node, cárgalo como lo hace `avi.test.js` (`require('./avi-core.js')`).
4. 🔒 **Los respaldos tienen nombres, teléfonos y correos reales:** en el informe va SOLO el seudónimo; jamás copies
   una fila, una nota ni un correo. Nada de los respaldos se guarda dentro del repo.
5. 🔒 Evidencia verificable en cada hallazgo (`archivo:línea`, consulta y resultado, comparación de respaldos con
   fechas y conteos, o la salida del comando) y **cómo intentaste tumbarlo** (¿fue un borrado legítimo? ¿un cambio
   de esquema? ¿una persona que se dio de baja?).
6. ⚠️ Toda medición lleva **control de discriminación y de cobertura**: antes de reportar «no se perdió nada»,
   demuestra que tu comparador SÍ detecta una pérdida cuando la hay (bórrale una sesión a una copia en memoria y
   verifica que la ve). En S2, antes de decir «la fusión lo protege», demuestra que tu escenario reproduce el
   defecto con la versión vieja de la fusión (p. ej. `git show <commit anterior a v623>:avi-core.js` en tu carpeta
   temporal, sin tocar el árbol).
7. ⚠️ No corras matrices de sabotaje (`_sabotaje-*`): mutan el árbol y el otro agente lo está leyendo.
8. ⚠️ Navegador (solo S2, opcional) en `localhost` con TUS puertos; `cloudWriteSealed` impide escribir a producción
   desde ahí: **no lo desactives**. Prefiere el fixture sin login (`scripts/e2e/_fixture-12.mjs`). La cuenta QA tiene
   límite de logins: UN login por corrida como mucho.
9. ⚠️ En el Bash de esta máquina las barras invertidas dentro de un heredoc se destrozan: un script con `\` va a un
   archivo escrito con la herramienta de escribir. Los respaldos pesan: léelos de a dos (día N y N+1), no los 48 juntos.

---

## CÓMO ENTREGAS (obligatorio, y va PRIMERO)

**Antes de investigar nada, CREA tu archivo con el esqueleto vacío. Después, escribe en el archivo al cerrar
CADA pregunta, no al final.** En cuatro rondas los agentes se cortaron y lo no escrito se perdió.

Tu archivo: `docs/auditoria-sincronizacion-2026-12-18/S1-forense.md` o `…/S2-escenarios.md`

```
# <código> · <área> — <tus roles>
## Veredicto en una frase
## Los 3 más grandes
   (cada uno: qué le pasa a la persona · a quién le pasó o cuándo le va a pasar · evidencia · cómo intenté
    tumbarlo · qué costaría arreglarlo)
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
