# Auditoría con las leyes de UX (6-dic-2026, app v772)

Pedido del dueño: «haz una auditoría de algunas pantallas de AVI a ver qué puede mejorar», con las 15 leyes de UX
de `PRODUCT.md` como lente (no como reglas fijas). Pantallas reales abiertas con el fixture de la casa
(`scripts/e2e/_fixture-12.mjs`, sin login ni red): las 12 de `_audit-pantallas.mjs` más un recorrido del entreno
guiado (Hoy antes de entrenar, primera serie, descanso, cierre). Capturas e informe visual fuera del repo:
`.impeccable/auditoria-ux-2026-12-06/index.html` (sin seguimiento de git).

## Ya está bien
Hoy abre con el entreno y un solo botón; Empezar baja sola a la primera serie; series prellenadas; descanso con
cuenta regresiva y «Siguiente»; respuestas rápidas en Mensajes.

## Hallazgos (por el camino que más se usa)
| # | Pantalla | Ley | Qué pasa | Propuesta | Peso |
|---|---|---|---|---|---|
| 1 | Hoy | Carga cognitiva, similitud | 4 caminos alternos bajo Empezar; dos botones «entrenar hoy» con rutinas distintas, 3 colores de botón | Un enlace «¿Otra cosa hoy?» que abra opciones | Alto |
| 2 | Entreno | Posición serial | El check-in de ánimo queda arriba del punto donde aterriza la app. Medido (solo lectura): 124 de 249 entrenos de los últimos 30 días traen ánimo; 25 de 29 personas lo usaron alguna vez desde el 4-ago | Preguntar al tocar Empezar, un toque y «saltar»; quitar la foto decorativa | Medio |
| 3 | Entreno | Tesler | Meta «110 kg»; la persona calcula los discos | «Por lado: 20 + 20 + 5» bajo el peso | Alto |
| 4 | Entreno | Reconocer vs recordar | 5 íconos sin texto (ⓘ ↑ ↓ ⇄ ⚠) + aviso que los explica | «Técnica» y «Me duele» con palabras; el resto en «Más» | Medio |
| 5 | Entreno | Carga cognitiva, conexión uniforme | 5,4 pantallas con todo abierto | Solo el ejercicio actual abierto; los demás en una línea, como ruta | Medio |
| 6 | Entreno | Usuario activo | Tarjeta «Cómo respirar aquí» + Empezar antes de cada ejercicio | Una línea bajo el nombre | Medio |
| 7 | Entreno | Similitud | Plancha: ▶ CRONO y círculo de marcar en la misma fila | Un solo botón que cuenta y marca | Bajo |
| 8 | Descanso | Reconocer | «119» en vez de «1:59»; guiones largos en el texto | m:ss | Bajo |
| 9 | Cierre | Pico y final | Celebra duración/kcal/series/volumen; no sale lo mejor de hoy ni qué sube la próxima vez; 3 botones compiten | «Lo mejor de hoy» + «La próxima vez sube…»; un solo Compartir | Alto |
| 10 | Cierre | Verdad | «Semana completa: todos los días del plan» cuenta DÍAS (`fullWeeksCount`, avi-core), no rutinas; contradice «Te quedó pendiente Full body B» | Texto: «Entrenaste los 3 días de tu plan esta semana» | Medio |
| 11 | Rutinas | Reconocer, similitud | «MI/VI/DO» y la misma foto en todas | «Mié/Vie/Dom»; zona o primeros ejercicios | Medio |
| 12 | Progreso | Similitud | 3 colores para 3 cifras del mismo tipo | Un tratamiento; color solo en lo que importa | Bajo |
| 13 | Varias | Región común | Píldora «Instalar app» tapa texto y botones (Perfil, Inicio coach, ficha) | Pedirla una vez, en el cierre del primer entreno | Medio |
| 14 | Coach ficha | Proximidad | Papelera roja pegada a «+ Rutina» | Borrar dentro de Editar | Medio |

**Lote 2** (el dueño lo vio dibujado el 9-dic y dijo «A todas en orden»; maquetas en `.impeccable/auditoria-ux-2026-12-06/lote2/`):
#9 cierre → #1 «¿Otra cosa hoy?» → #13 instalar una vez → #3 discos por lado (espera: ¿los discos de su gym son kilos o libras?).
- #9 ✅ v779 — una línea de cifras, «Lo mejor de hoy», «La próxima vez sube» (la doble progresión del guiado) y un solo «Compartir».
- #1 ✅ v780 — «¿Otra cosa hoy?» bajo «Empezar» (con «Te quedó pendiente …» debajo si se corrió un día) abre una hoja con Recuperar · Pasar … a los … · Elegir otra rutina. En día de descanso la tarjeta del día corrido sigue igual.
- #13 ✅ v781 — la píldora flotante se fue; en el cierre, la primera vez que le toca el turno, «Deja AVI en tu pantalla de inicio» (Instalar AVI · Ahora no), y para después la fila «Instalar AVI en tu celular» en Ajustes. Solo donde se puede instalar de verdad.

**Lote 3** (el dueño lo vio dibujado el 11-dic y dijo «dale a todas»; maquetas en `.impeccable/auditoria-ux-2026-12-06/lote3/`):
el volumen de vuelta en el cierre (lo pidieron las asesoradas; #9 lo había sacado) → #5 solo el ejercicio en curso abierto → #6 cómo respirar en una línea → #4 botones con palabras → #2 «¿Cómo te sientes?» al tocar Empezar → #7 plancha con un solo botón.
- Volumen ✅ v785 — `wfCifras`: tiempo · series · volumen · kcal en una fila con su nombre (2 y 2 en teléfonos angostos).
- #8 ✅ v790 — la plancha con un solo botón «▶ Empezar» que cuenta y marca; «✓ Ya la hice» en el conteo. **Lote 3 completo (v785-v790).**
- #4 ✅ v789 — el ánimo se pregunta al tocar «Empezar» (con «Saltar y empezar», nunca el día 1); arriba del guiado, una línea con lo que cambió.
- #7 ✅ v788 — «Técnica · Me duele · Más» con palabra; mover y cambiar en la hoja «Más», solo lo que se puede.
- #6 ✅ v787 — cómo respirar en una línea bajo el nombre, «Más» despliega la explicación; la ventana al empezar cada ejercicio se fue.
- #5 ✅ v786 — abierto solo el ejercicio en el que vas (y su pareja de biserie); los demás en una línea que se abre al tocarla. 2,3 pantallas en vez de 7,2.

## De paso
- `scripts/smoke-run.mjs` falla porque sigue exigiendo `calcMacrosSugeridos`, borrada a propósito en v436. Es el script el que está viejo, no la app.
