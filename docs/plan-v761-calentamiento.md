# Plan v761 · Calentamiento nuevo (aprobado por el dueño el 28-nov-2026: «calentamiento aprobado»)

Maqueta aprobada: `C:\Users\KRONOS\Desktop\AVI\DOCUMENTOS\maquetas\2026-11-28-calentamiento\maqueta.html` (y el .png). Lo que diga la maqueta manda.
Mapa del código actual (28-nov): catálogo `WARMUP_LIBRARY` app-6-extra.js:2465 · recetas `WU_RECIPES` avi-core.js:4727 · `WU_GEN_BY_PLACE` avi-core.js:4758 · `buildWarmup` app-6-extra.js:2580 · `wuRecipeCode` avi-core.js:4777 · `wuResolveRecipe` avi-core.js:4815 · `wuRotForRoutine` 4680 / `wuTake` 4695 · filtro `warmupContraindicated` avi-core.js:1460 con `GEN_ZONE_EXCL` (865) y `WARMUP_ZONE_EXCL_IDS` (1346-1382) · asesorado `renderWarmup` app-6-extra.js:2661, `wuToggle` ~2618, `openWarmupDetail` ~2908 · coach `_effWarmIds` app-3-coach.js:4410, `renderRfWarmup` 4444, `_rfWarmChip` 4429, `openWarmPicker` 4483, `rfWarmAdd` 4460, `rfWarmDel` 4459, se guarda en `routine.warmup`.

## Lo que pidió el dueño (sus palabras)
- «poder acomodarlos o cambiarlos en el mismo lugar»
- «que tengan un orden específico» y «buenos ejercicios que se complementen, de los más populares, que la gente no encuentre vainas raras»
- «si toca hacer varios ejercicios en la colchoneta, que estén seguidos, en lugar de estar parándose y acostándose»
- «que los usuarios puedan personalizar: elegir si dejan los que la app les da por defecto o agregar, quitar o cambiar»

## 1. Posición de cada pieza y orden fijo
- Cada pieza de `WARMUP_LIBRARY` lleva `pos`: `'cardio'` | `'piso'` (colchoneta, cuatro apoyos, boca arriba o de lado) | `'pie'` (de pie, banco, barra, pared).
- TODO calentamiento que se pinte (automático, el manual del coach y el personalizado del asesorado) sale en 3 grupos y en este orden: **1 · CARDIO SUAVE → 2 · EN LA COLCHONETA (todo seguido) → 3 · DE PIE**. Un grupo vacío no se pinta. Dentro de cada grupo se respeta el orden de la lista.
- Encabezados como en la maqueta: «1 · CARDIO SUAVE», «2 · EN LA COLCHONETA · todo seguido», «3 · DE PIE · ya para entrenar». Sube «N ejercicios · unos X min · hazlos en este orden».

## 2. Catálogo
**Salen** (no aparecen en recetas, ni en «Agregar», ni en «Cambiar»): `wah2` Deslizamiento en pared, `wh3` Apertura de pecho en pared, `we4` Plancha de hombros, `wac5` Respiración 360°, `wc3` Apertura de cadera 90/90, `wc5` Patada lateral de pie, `wa5` Elevaciones en Y y T, `wac3` Rotación de cadera tumbado. También salen, porque no están en la lista aprobada: `wr2` (repetía la sentadilla), `wr3`, `wa4`. `wm2`/`wm3`: si algo de las condiciones de muñeca depende de ellas (test «calentamientos de muñeca sobreviven», línea ~16011), se quedan SOLO para eso; si no, salen.
- No se borran de la librería (hay listas guardadas con esos ids): se marcan como retiradas. Una lista guardada (del coach o del asesorado) que traiga una retirada la pinta cambiada por su reemplazo: wah2→wa3, wh3→wh1, we4→wa1, wac5→we1, wc3→wc1, wc5→wb2, wa5→wah1, wac3→we5, wr2→wai1, wr3→wb1, wa4→wh1 (y wm2/wm3→wm1 si salen). Si el reemplazo ya está en la lista, solo se quita.

**Se queda** `we5` Rollitos sobre colchoneta (el dueño: «ese me gusta»), con `pos:'piso'`. Sale como opción en Cambiar y Agregar de la colchoneta.

**Entran** (con texto corto como las demás, y dosis):
- `wb1` Balanceo de pierna adelante y atrás · pie · 12 por lado (mano apoyada).
- `wb2` Balanceo de pierna lateral · pie · 12 por lado.
- `wg4` Saltos de tijera · cardio · 2-3 min · solo como cardio de casa o corporal, y es IMPACTO: debe caer con las mismas reglas de impacto/zona que ya usa el cardio con saltos (rodilla, tobillo, embarazo, etc.; mira el test «cardio suave según el lugar, impacto y dosis», ~25317). El respaldo sigue siendo `wg2`.
- Sus exclusiones por zona en `WARMUP_ZONE_EXCL_IDS`: wb1 hereda las de `wr3`, wb2 las de `wc5`. La matriz de Laura (candado 7, ~25303) tiene que cubrirlas.

**Nombres nuevos** (lo que ve el usuario): wh1 «Círculos de brazos» · wh2 «Rotación externa con banda» · wa3 «Apertura con banda» · wah1 «Jalón a la cara con banda» · wa1 «Flexión inclinada en banco» · wa6 «Colgarse de la barra» · wai3 «Peso muerto sin peso» · wt2 «Tobillo a la pared» · we1 «Gato-vaca» · wac4 «Perro de caza (bird dog)» · wac2 «Dead bug» · wai1 «Sentadilla con peso corporal» · wc4 «Puente de glúteo».

## 3. Recetas nuevas (cada hueco conserva una cadena de alternas DEL MISMO GRUPO, para que una lesión no mezcle piso y pie)
- PIERNA, GP_A, GP_B (pierna y glúteo): cardio bici 4-5 min → piso: wc4 puente (GP_A con «15 · aprieta 2 s arriba») · wag1 almeja → pie: wb1 · wb2 · wai1 sentadilla (GP_A y GP_B: wag2 caminata lateral con banda en vez de la sentadilla).
- EMPUJE y EMP_BRAZOS: cardio 3 min → piso: we2 rotación torácica → pie: wh1 · wh2 · wa3 · wa1.
- TRACCION: cardio 3 min → piso: we1 gato-vaca · we2 → pie: wh1 · wa3 · wah1 · wa6.
- TREN_SUP y TREN_SUP_F: cardio 3-4 min → piso: we2 → pie: wh1 · wh2 · wa3 · wah1.
- HOMBROS_BRAZOS: cardio 3 min → pie: wh1 · wh2 · wa3 · wm1 (sin colchoneta).
- FULL_BODY: cardio 4 min → piso: we1 · wc4 → pie: wb1 · wai1 · wh1 · wa3.
- CARDIO_CORE y CORE_CARDIO: cardio 3 min → piso: we1 · wac4 · wac2 → pie: wc1 (+ tobillo wt1/wt2 o wai4 si hay saltos, en el grupo de pie).
- Lo que YA funciona se conserva: cardio según el lugar, filtro por lesión con cadenas (nunca cae a una pieza sin filtrar), la rotación por rutina, no repetir el patrón del primer ejercicio si va sin carga, el calentamiento sigue al PLAN.

## 4. Personalización del ASESORADO (pantalla del calentamiento antes de la rutina)
- Por defecto ve el de la app (o el manual del coach si existe). Cada fila: casilla, foto (si hay), nombre, dosis, manija ≡ y botón **Cambiar**. Al final, **＋ Agregar ejercicio**. Abajo, **Volver al calentamiento de la app** (solo si personalizó).
- **Cambiar** abre una hoja: «Cambiar "X"»; muestra primero las opciones del MISMO grupo y del mismo propósito (mismo pool), después las de otro grupo marcadas «de pie»/«colchoneta»; si elige una de otro grupo, se pasa sola a su grupo. Abajo, en rojo, **Quitar este ejercicio**.
- **Agregar** abre el catálogo agrupado (Cardio / Colchoneta / De pie). Lo agregado cae al final de SU grupo.
- **Acomodar**: arrastrar con la manija ≡ (pointer events; `touch-action:none` en la manija), SOLO dentro de su grupo. El cardio va siempre de primero.
- En Cambiar y Agregar no aparecen las piezas que chocan con sus zonas o condiciones (mismo filtro que las recetas), ni las retiradas.
- Lo que personaliza queda guardado POR RUTINA (por día) y se sincroniza con su cuenta: debe vivir en un campo que el asesorado SÍ puede escribir. OJO: hay una regla de base de datos (21-nov) que no lo deja tocar los campos del coach en su fila (prueba «🔒 21-nov: el asesorado no se toca los campos del coach»). NO uses `routine.warmup` del coach para esto. Solo localStorage no sirve: se pierde al cambiar de celular.
- Precedencia: personalizado del asesorado > lista manual del coach > receta automática. «Volver al calentamiento de la app» borra solo lo del asesorado.
- Las casillas marcadas (`wu_{rutina}_{id}`) y «Ya vengo caliente» siguen como hoy.

## 5. Editor del COACH (rutina → calentamiento)
- Además de agregar y quitar: **Cambiar** y **acomodar** con los mismos controles, y la lista se pinta en los 3 grupos. El aviso naranja de zona (`_rfWarmChip`) se queda.

## 6. Fotos
- Las piezas de calentamiento aún no tienen foto. Prepara el lugar: si existe `media/warmup/{id}.jpg` (lista explícita en código, como `EX_IMG_IDS`), la fila y la ficha la muestran; si no, se ve lo de hoy. Las fotos llegan en otra versión.

## 7. Candados (en avi.test.js, cada uno con su sabotaje comprobado)
1. Para TODAS las recetas × sexo × cada zona o condición declarable × lugar: el resultado nunca tiene una pieza `pie` antes de una `piso`, ni `cardio` que no sea la primera.
2. Ninguna pieza retirada sale en recetas, en Agregar ni en Cambiar; una lista guardada con una retirada se pinta con su reemplazo.
3. Las 3 piezas nuevas están en la matriz de Laura y caen donde deben (wg4 con impacto).
4. Precedencia asesorado > coach > automático, y «Volver al calentamiento de la app» devuelve el automático o el del coach.
5. Lo del asesorado se guarda en un campo que puede escribir y que se sincroniza (no en el del coach).
6. Cambiar ofrece primero las del mismo grupo y nunca una contraindicada. Acomodar no saca a una pieza de su grupo.
- Arregla los tests existentes que fijan las recetas viejas, SIN aflojarlos: cada uno debe seguir probando su regla con las recetas nuevas.

## 8. Cómo entregar
- Versión **v761**: `?v=` y `CACHE_NAME` juntos, `docs/historial-versiones.md`, la línea de CLAUDE.md, el baseline de la suite si suben los tests.
- **UN solo commit** (dos como mucho), commit local, **sin push**. La suite completa corre en el hook (~12 min): no hagas un commit por paso.
- Una sola corrida al final de una sonda de Chrome que abra el calentamiento de un día de pierna y uno de empuje en 390×844, pruebe Cambiar, Quitar, Agregar y arrastrar, y guarde capturas en `C:\Users\KRONOS\avi-logs\v761\`.
- Si algo del plan choca con el código o con una regla de Laura, PARA y repórtalo. No inventes otra solución.
