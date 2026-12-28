# GetReady

Director de entrenamiento personal: cardio, circuito, metrónomo y yoga de
movilidad para surf, con editor Inicio / Principal / Final.

## Estructura del repositorio

- `iphone/` — GetReady iPhone (PWA instalable desde Safari). Publicada en
  GitHub Pages en https://jdfresno.github.io/GetReady/iphone/
  La raíz del sitio (https://jdfresno.github.io/GetReady/) es la portada
  que enlaza a cada dispositivo.
- `android/` — notas del instalable Android (APK). El APK versionado se
  publica como asset de GitHub Releases con tag `android-vX.Y`:
  https://github.com/JdFresno/GetReady/releases
- `watch/` — notas del instalable Wear OS (Galaxy Watch). El APK versionado
  se publica como asset de GitHub Releases con tag `watch-vX.Y`:
  https://github.com/JdFresno/GetReady/releases
- `garmin/` — notas de la app Connect IQ para Venu 2/2S y de su compañera
  Android Garmin. Se publican como assets de GitHub Releases con tags
  `garmin-vX.Y` y `garmin-android-vX.Y`.

Los APK no van en la raíz del sitio: la raíz es la portada y `iphone/` es
la PWA. Cada instalable tiene su sitio y su versión.

Cada directorio lleva su manual PDF: `iphone/manual-getready-iphone.pdf`,
`android/manual-getready-android.pdf`, `watch/manual-getready-reloj.pdf` y
`garmin/manual-getready-garmin.pdf`. El manual iPhone también se enlaza desde
la portada y desde Ajustes de la app. En la raíz va además
`historial-versiones-getready.pdf`, enlazado desde la portada.

Versión v4.0.1 en todas las plataformas (calentamientos y estiramientos
sugeridos, máximo 6 + 6; sesión espejo en las parejas móvil + reloj,
iPhone sin espejo; botón i en todo ejercicio —muñeco animado y el
movimiento en 2-3 frases, pausa en sesión— y sección Catálogo bajo el
menú principal, por tipo con solapes «También en…»: Cardio 7, Circuito
38, Metrónomo 25, Yoga 33 (29 posturas + 4 secuencias), Calentamientos
31, Estiramientos 36, Piscina 4 y Descanso/Genérico 2; 107 únicos).
