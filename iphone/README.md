# GetReady iPhone (PWA) v4.1

Versión iPhone instalable desde Safari («Añadir a pantalla de inicio»),
con compartir/importar, atajo por URL y plantillas por objetivo
en v4.1, sobre el catálogo por niveles de v4.0.3: menú
Cardio/Circuito/Metrónomo/Yoga, favoritos por sección, editor
Inicio/Principal/Final, selector con otras secciones, 107 ejercicios
(los 75 originales + 32 nombres nuevos v4), 29 posturas, 4 secuencias
de yoga con guías i, metrónomo tempo, cardio por tiempo/distancia GPS,
voz española, pitidos, pantalla encendida (wake lock), datos locales y
exportar/importar JSON.

**Novedad v4.1 — compartir, atajo y plantillas.**
- **Compartir un favorito** (menú ⋯ → «Compartir…»): enlace, QR dibujado
  en canvas con codificador propio (modo byte, corrección M, versiones
  1-40, sin dependencias; si el favorito es muy largo avisa de QR denso
  o de que no cabe) y archivo `.getready.json` descargable. Formato
  común entre plataformas: `payload = "GR41." + base64url(sin padding)`
  de `zlib(JSON)` con `{"v":1,"workout":<favorito>,"customs":[...]}`
  (los ejercicios propios usados viajan incluidos); enlace
  `https://jdfresno.github.io/GetReady/compartir/#<payload>` y en la
  PWA también `#importar=<payload>` sobre `/iphone/`. El archivo es el
  mismo envelope JSON sin comprimir. Sin cuenta ni servidor: quien
  tenga el enlace puede importarlo (se avisa en la pantalla).
  Compatibilidad: se comprime con `CompressionStream('deflate')`
  (zlib); si el navegador no lo tiene, el enlace va sin comprimir
  marcado `GR41U.` (esta PWA lo importa; otras plataformas pueden no
  entenderlo, por eso se ofrece el archivo como opción más compatible).
  Al importar (enlace, archivo o pegando el enlace en Ajustes) hay
  vista previa con Guardar como favorito / Empezar ahora / Cancelar;
  nunca sobrescribe: id/syncId nuevos y sufijo «(compartido)» si el
  nombre ya existe. Un ejercicio o muñeco desconocido cae a genérico.
- **Atajo por URL (equivalente al widget en iPhone)**: 
  `https://jdfresno.github.io/GetReady/iphone/#favorito=<syncId o nombre exacto>`
  abre GetReady y empieza ese favorito; pensado para Atajos de iOS
  («Abrir URL» + añadir a pantalla de inicio). En Ajustes se explica y
  se puede copiar el enlace ya hecho de cada favorito. Sin widget
  nativo: es una limitación de la PWA en iOS.
- **Plantillas por objetivo** (bajo Catálogo): Surf, Correr 5K y
  Movilidad de cadera, 4 semanas × 3 sesiones (A/B/C) con el detalle
  aprobado (repeticiones/tiempo, calentamientos y estiramientos con
  nombre y dosis, progresión semanal). Cada sesión se abre como copia
  editable (guardarla como favorito no rompe la plantilla), se puede
  empezar y marcar hecha (también se marca sola al completar la
  sesión); el progreso local (x/12, siguiente sesión) se guarda en el
  iPhone y viaja en la copia JSON. Las sesiones no añaden
  transiciones de movilidad/yoga (`mobilityTransitionSec:0`,
  `transition:0`) para que el total sea el de la lámina; donde la
  aritmética de la lámina era aproximada (Cadera; Saludo al sol 2 en
  Surf C) el total mostrado es el calculado con las dosis exactas.

**Indicador de trabajo (v4.1, sin publicar).** Al abrir el
catálogo o un subgrupo, buscar (catálogo/selector/movilidad, con
debounce de 90 ms), abrir el selector/sugeridos/lista de movilidad
e importar (enlace, archivo o copia) — y al generar el QR de
compartir — se muestra el logo en escala de grises con un círculo
girando superpuesto. `busy()` en `app.js` pinta el overlay
(`#busy`, logo `icons/icon-192.png` con `grayscale(1)`) antes del
trabajo (requestAnimationFrame + setTimeout) y lo retira al
terminar, con 150 ms mínimos en aperturas y sin mínimo en
buscadores.

**Novedad v4.0 — calentamientos y estiramientos.** En el editor, la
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

**Botón i en todo ejercicio real (Genérico no lleva guía) y Catálogo.** Selector (incluidas las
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
de su grupo (el Genérico, que solo es el muñeco de reserva, se lista
sin botón i y su fila no abre guía; Descanso sí la tiene). El total de nombres únicos de serie es 107 (las 4
secuencias y el Genérico se listan en su grupo sin contar en ese
total). Desde v4.0.3 se navega por niveles sin construir las 176
filas al abrir: botones por tipo con conteo + buscador global
(máximo 30 resultados pintados); los tipos grandes (Circuito,
Metrónomo, Yoga, Calentamientos y Estiramientos) abren botones de
subgrupo por zona muscular —derivada del grupo principal de
`mobility.js`, con las secuencias de yoga en su propio subgrupo— y
solo al elegir subgrupo se pintan sus filas y muñecos (animación
solo en los visibles); Cardio, Piscina y Descanso/Genérico van
directos a su lista. Atrás sube un nivel cada vez. Muñecos
animados e i con guía en cada lista; los propios, si los hay, van
aparte al final.

**Narración de posturas de yoga (v4.0.3).** En una sesión con yoga
aparece el botón «NARRACIÓN» (también en Ajustes): describe la postura
por voz (`speechSynthesis`) mientras se ejecuta, con los pasos de su
guía i repartidos por el tiempo de la permanencia y las extremidades
contrarias al cambiar de lado (derecha↔izquierda). Nunca pisa el
anuncio, el cambio de lado ni la respiración, deja silencio antes del
cambio y en posturas de menos de unos 14 s se resume u omite; el paso
actual también se lee en pantalla. Preferencia persistente, apagada
por defecto; pausa sin repetir ni saltar y desactivar a mitad corta
en seco.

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
  (caché `getready-iphone-v4.1-indicador-trabajo`).
- `tests/logic.test.js` — pruebas de lógica (`node tests/logic.test.js`).
- `manual-getready-iphone.pdf` — manual v4.1 (instalación, uso,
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
