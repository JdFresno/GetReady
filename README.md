# GetReady iPhone (PWA) v1.0

Versión iPhone instalable desde Safari («Añadir a pantalla de inicio»),
equivalente a GetReady Android móvil 2.0: menú Cardio/Circuito/Metrónomo/Yoga,
favoritos por sección, editor Inicio/Principal/Final, selector con otras
secciones, 59 ejercicios, 25 posturas, 4 secuencias de yoga con guías ⓘ,
metrónomo tempo, cardio por tiempo/distancia GPS, voz española, pitidos,
pantalla encendida (wake lock), datos locales y exportar/importar JSON.
Los 60 muñecos (59 + genérico) van animados en canvas desde las mismas poses
de Android (`poses.js`, generado por `tools/generate_data.py`).

## Archivos
- `index.html`, `styles.css`, `app.js` — la app (sin dependencias).
- `data.js` — catálogo/secciones/secuencias portados de `Model.java`.
- `poses.js`, `guides.js` — generados desde `animaciones.py` y `YogaGuides.java`.
- `manifest.webmanifest`, `sw.js`, `icons/` — PWA instalable y offline.
- `tests/logic.test.js` — pruebas de lógica (`node tests/logic.test.js`).

## Cómo publicarla para instalarla en un iPhone
Una PWA necesita estar servida por **HTTPS** (o localhost). Sube **toda esta
carpeta tal cual** a cualquier alojamiento web estático con HTTPS, por ejemplo:
- GitHub Pages (repositorio → Settings → Pages), o
- Netlify / Cloudflare Pages / Vercel (arrastrar la carpeta), o
- un servidor propio con HTTPS.

Después abre la URL resultante **en Safari en el iPhone** y sigue el manual
`manual-getready-iphone.pdf`: Compartir → «Añadir a pantalla de inicio».

Notas de alojamiento:
- Sirve `manifest.webmanifest` como `application/manifest+json` si el host lo
  permite (si lo sirve como texto, Safari lo sigue aceptando en la práctica).
- No cambies la URL después de instalarla: los datos locales cuelgan del origen.
  Si cambias de dominio, exporta la copia JSON en Ajustes e impórtala en la nueva.
- Para actualizar: sube los archivos nuevos y sube la versión de caché en
  `sw.js` (`CACHE = 'getready-iphone-vX.Y.Z'`) y `VERSION` en `app.js`.

## Limitaciones iOS (también en la app y el manual)
Sin vibración web fiable; con la pantalla bloqueada o en segundo plano iOS
puede pausar voz/temporizador (la app se pausa y reanuda donde estaba); la voz
puede no bajar la música; GPS solo con permiso y app visible; datos locales por
iPhone/navegador, sin sincronización automática con Android/reloj (usa
exportar/importar JSON).
