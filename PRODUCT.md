# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primero (confirmado por el dueño, 6-dic-2026): quien llega desde redes.** Personas que ven a @avientrena en
  Instagram, Threads o TikTok, abren la app (muchas veces dentro del navegador de esa red), se registran solas,
  reciben un mes de AVI PRO y deciden si se quedan. Entrenan solas en un gimnasio, en casa o en un parque, casi
  siempre desde un teléfono Android, muchas por primera vez con un plan.
- **También:** las personas que entrenan con el coach en su gimnasio de Guaduas (Cundinamarca), que usan la app a
  diario para seguir su rutina, y el propio coach, que administra personas, rutinas, cobros y la tienda de
  suplementos desde el panel del coach.

## Product Purpose
AVI le da a cada persona un entrenamiento con nombre propio: su rutina, el peso de hoy, cuándo subir, su
calentamiento, su comida y su progreso, con un entrenador real detrás. El éxito del negocio hoy es **usuarios que se
quedan**: que quien llega de redes entrene al menos 8 días su primer mes.

## Positioning
Lo que el dueño confirmó como distinto (6-dic-2026):
- **Un entrenador real detrás**, no un algoritmo anónimo.
- **Hecha en Colombia, a precio local**: lenguaje, precios y realidad de aquí, por debajo de las apps de afuera.
- **Progreso que se nota**: la app dice cuándo subir el peso, lleva los récords y muestra que la persona avanza.

## Operating Context
- Se usa de pie en el gimnasio, entre series, con una mano, sudando, con poca señal y la pantalla a medio brillo.
- La PWA vive en `app.avientrena.com`; la web de venta en `avientrena.com` (repo aparte, `Desktop/AVI/avi-web`).
- Llega mucho tráfico desde el navegador interno de Instagram, Threads, Facebook y TikTok.

## Capabilities and Constraints
- PWA vanilla JS sin build ni frameworks, offline-first, mínimo 360 px, táctil ≥ 36 px, letra grande (`data-fs`),
  tema claro y oscuro con tokens CSS (los tres bloques `:root` de `styles.css`). Ver `CLAUDE.md`.
- Gráficas en SVG a mano; sin dependencias JS externas.
- Los identificadores internos (`apex`, `ax_`) no se renombran.
- El % de grasa nunca sale de su pantalla (regla de la casa).

## Brand Commitments
- **Se queda el nombre AVI.** Todo lo demás (colores, logo, tipografía, estilo) puede cambiar por completo
  (el dueño, 6-dic-2026).
- El dueño rechaza la paleta actual verde esmeralda/menta sobre crema o negro por genérica y plana, y el logo actual
  (un ala verde y dorada tipo swoosh).
- No van fotos del dueño ni fotos generadas de personas en las piezas ni en la entrada; la foto generada del banner
  del Inicio del coach sale.
- En lo público el coach es «Andrés Martínez»; el repo es público y va seudonimizado.
- Voz: español colombiano, cálido, directo, sin jerga técnica, que incluya a las mujeres; vender con impulso, nunca
  con lástima.

## Evidence on Hand
- 46 personas reales en producción (6-dic-2026); 12 autorregistros desde el 10-nov.
- Fotos de ejercicio propias en `media/` (generadas por lotes y aprobadas por el dueño una por una).
- Benchmark de identidad de apps de fitness: `Desktop/AVI/DOCUMENTOS/diseno-2026-12/benchmark-apps.md`.
- No hay testimonios, logos de prensa ni métricas públicas: no se inventan.

## Product Principles
1. Quien llega de redes entiende en segundos qué le da AVI y entrena su primer día.
2. El entrenador real se nota en el trato, no en una foto.
3. El progreso se muestra con datos de la persona, nunca con promesas.
4. Primero la persona entrenando en el gimnasio: legible y usable con una mano entre series.

## Accessibility & Inclusion
Contraste AA en los dos temas, letra grande sin cortes, tocables ≥ 36 px, lenguaje que incluya a las mujeres,
menores de edad con su propio consentimiento y reglas.

## Leyes de UX (lente del dueño, 6-dic-2026)
No son reglas fijas: se tienen en cuenta al diseñar y se aplican donde mejoran la pantalla, con criterio. Cómo se leen en AVI:
1. **Tesler.** La complejidad la absorbe la app: calcula el peso de hoy, los discos por lado, el descanso y la progresión. La persona solo levanta.
2. **Carga cognitiva.** Una tarea por pantalla. En el entreno se ve la serie de ahora; lo demás se esconde.
3. **Proximidad.** Cada dato va pegado a lo que explica: el «antes» junto al peso, la nota de Andrés junto a su ejercicio.
4. **Pico y final.** Se diseñan a propósito el pico (subir de peso, récord) y el final (pantalla de cierre del entreno, fin de la primera semana).
5. **Pareto.** Lo que más se usa (Hoy → Empezar → marcar series) recibe el 80 % del cuidado; lo raro va un nivel más adentro.
6. **Similitud.** Lo que se ve igual funciona igual. El rojo solo significa actuar o subir; el amarillo solo, récord.
7. **Divulgación progresiva.** Primero lo esencial; el «por qué», la técnica y el detalle se abren al tocar.
8. **Estética-usabilidad.** Que se vea bien hace que se perdonen más fallas; por eso no tapa fallas: se prueba con una mano entre series.
9. **Posición serial.** Lo primero y lo último se recuerdan: arriba qué toca hoy, abajo la acción (al alcance del pulgar).
10. **Reconocer en vez de recordar.** Mostrar la vez pasada, la foto de la máquina y las opciones; nunca pedir que recuerde.
11. **Parkinson.** Toda tarea tiene un tiempo visible: duración estimada, hora de salida, cuenta regresiva del descanso.
12. **Región común.** Lo que va junto comparte un mismo módulo con borde.
13. **Efecto por defecto.** Todo viene lleno con el valor correcto (peso, reps, descanso); tocar «listo» acepta. Los valores por defecto son honestos.
14. **Usuario activo.** Nadie lee instrucciones: nada de tutoriales; se enseña en el momento y en una línea.
15. **Conexión uniforme.** Lo que es secuencia se une con una línea: la ruta de ejercicios por la zona del gimnasio, las series de un ejercicio.
