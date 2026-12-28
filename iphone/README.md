# GetReady iPhone (PWA) v4.0.1

Versión iPhone instalable desde Safari («Añadir a pantalla de inicio»),
con numeración pareja v4.0.1 con el resto de plataformas: menú
Cardio/Circuito/Metrónomo/Yoga, favoritos por sección, editor
Inicio/Principal/Final, selector con otras secciones, 107 ejercicios
(los 75 originales + 32 nombres nuevos v4), 29 posturas, 4 secuencias
de yoga con guías i, metrónomo tempo, cardio por tiempo/distancia GPS,
voz española, pitidos, pantalla encendida (wake lock), datos locales y
exportar/importar JSON.

**Novedad v4.0.1 — calentamientos y estiramientos.** En el editor, la
zona INICIO (naranja) tiene «Calentamientos sugeridos» y la zona FINAL
(turquesa) «Estiramientos sugeridos»: analizan los músculos ejercitados
(18 grupos, mapeo de los 75 ejercicios; los personalizados pueden
asignar músculos al crearlos) y proponen máximo 6 + 6 bloques con
casillas, razón («para Flexiones y Dominadas» / «por Dominadas») y
tiempo total antes de confirmar. También se pueden añadir a mano desde
la lista completa agrupada por grupo muscular con buscador (31
calentamientos, 36 estiramientos). Los bloques resultantes son
normales: editables (segundos/lados), reordenables, borrables con
DESHACER, con guía i que pausa, muñeco (31 nuevos con ampliaciones de
cuello/tronco/brazos/manos/pie), lado derecho/izquierdo, voz, siguiente
bloque y resumen con conteo de calentamientos/estiramientos. Sin
sección propia en el menú y **sin sesión espejo** en iPhone (no hay
reloj emparejado con la PWA).

**Botón i en todo ejercicio y Catálogo.** Selector (incluidas las
listas de calentamientos/estiramientos y los sugeridos), editor
(filas y bloque), sesión y catálogo muestran una **i** minúscula en
cada ejercicio: abre su guía con el muñeco animado en canvas y el
movimiento en 2-3 frases (los 46 originales sin guía de yoga, desde
`ExerciseGuides.java`; las 29 posturas y 4 secuencias conservan su
guía de yoga y los calentamientos/estiramientos la suya, según el
modo del bloque; un propio usa la guía de su muñeco o la genérica).
En sesión, abrir la i pausa y sigue en pausa al cerrarla; desde el
selector/editor se vuelve a donde estabas. Debajo de las 4 secciones
del menú principal, **Catálogo** (solo consulta) es el espejo de
`ExerciseGuides.catalogGroups()` del núcleo: inventario agrupado
por tipo **con solapes** — Cardio 7, Circuito 38, Metrónomo 25,
Yoga 33 (29 posturas + 4 secuencias), Calentamientos 31,
Estiramientos 36, Piscina 4, Descanso/Genérico 2 —; un ejercicio
recomendado en dos tipos aparece en ambos grupos con marca
«También en…» y la i de cada entrada resuelve la guía con el modo
de su grupo. El total de nombres únicos de serie es 107 (las 4
secuencias y el Genérico se listan en su grupo sin contar en ese
total). Con buscador (nombre, tipo o músculo), muñecos animados e
i con guía; los propios, si los hay, van aparte al final.

Los datos v4 no se copian a mano: `tools/generate_data.py` genera
`mobility.js` (taxonomía, mapeo, catálogos, guías i, BUILTIN 107,
periodos/poses estáticas), `poses.js` (107 muñecos) y `guides.js`
(guías de yoga y, en `GETREADY_EXERCISE_GUIDES`, las 2-3 frases de
los 46 originales sin yoga + la genérica) desde el núcleo Java
compartido (`Mobility.java`, `MobilityGuides.java`, `Model.java`,
`FigureView.java`, `YogaGuides.java`, `ExerciseGuides.java`) y
`animaciones.py`. Si `ExerciseGuides.java` no existiera o le faltara
alguna, el generador completa desde `MobilityGuides` y su respaldo
escrito, para que los 75 originales queden siempre cubiertos. El algoritmo de sugeridos de `app.js` es un port del
de `Mobility.java` (mismo resultado en «Fuerza en casa»: 4
calentamientos + 6 estiramientos, verificado en tests).

Compatibilidad: favoritos antiguos intactos; bloques con modos nuevos
(6/7, `mob`, `mSides`, `origin`) viajan en exportar/importar JSON, y al
importar se acepta también el formato de bloque del núcleo Java
(`e`/`v`). Una versión antigua que re-guarde dejará esos bloques como
filas de tiempo con su nombre y duración, sin romper.

## Archivos
- `index.html`, `styles.css`, `app.js` — la app (sin dependencias).
- `data.js` — secciones/secuencias y listas del selector (el catálogo
  viene de `mobility.js`).
- `mobility.js`, `poses.js`, `guides.js` — generados por
  `tools/generate_data.py` desde el núcleo; no editar a mano.
- `manifest.webmanifest`, `sw.js`, `icons/` — PWA instalable y offline
  (caché `getready-iphone-v4.0.1-i-minuscula-guia`).
- `tests/logic.test.js` — pruebas de lógica (`node tests/logic.test.js`).
- `manual-getready-iphone.pdf` — manual v4.0.1 (instalación, uso,
  calentamientos/estiramientos sugeridos máx. 6 + 6, sin sesión
  espejo en iPhone y anexo con el listado completo).

## Dónde está publicada
En GitHub Pages, dentro de su directorio propio:
**https://jdfresno.github.io/GetReady/iphone/**
(la raíz https://jdfresno.github.io/GetReady/ es la portada de GetReady).
Abre esa URL **en Safari en el iPhone** y sigue el manual
`manual-getready-iphone.pdf`: Compartir → «Añadir a pantalla de inicio».
Si la instalaste cuando estaba en la raíz, exporta tu copia JSON, borra el
icono antiguo, instala desde /iphone/ e importa la copia.

Notas de alojamiento:
- Sirve `manifest.webmanifest` como `application/manifest+json` si el host lo
  permite (si lo sirve como texto, Safari lo sigue aceptando en la práctica).
- No cambies la URL después de instalarla: los datos locales cuelgan del origen.
  Si cambias de dominio, exporta la copia JSON en Ajustes e impórtala en la nueva.
- Para actualizar: sube los archivos nuevos y sube la versión de caché en
  `sw.js` (`CACHE = 'getready-iphone-vX.Y'`) y `VERSION` en `app.js`.

## Limitaciones iOS (también en la app y el manual)
Sin vibración web fiable; con la pantalla bloqueada o en segundo plano iOS
puede pausar voz/temporizador (la app se pausa y reanuda donde estaba); la voz
puede no bajar la música; GPS solo con permiso y app visible; datos locales por
iPhone/navegador, sin sincronización automática con Android/reloj (usa
exportar/importar JSON) y sin sesión espejo.
