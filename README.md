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

Los APK no van en la raíz del sitio: la raíz es la portada y `iphone/` es
la PWA. Cada instalable tiene su sitio y su versión.

Cada directorio lleva su manual PDF: `iphone/manual-getready-iphone.pdf`,
`android/manual-getready-android.pdf` y `watch/manual-getready-reloj.pdf`.
El manual iPhone también se enlaza desde la portada y desde Ajustes de la app.
