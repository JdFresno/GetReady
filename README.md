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
- `compartir/` — página que recibe un entrenamiento compartido por enlace
  (fragmento `#GR41.…`) y ofrece importarlo en Android o iPhone.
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

Versión v4.1 en todas las plataformas (códigos Android 18/21/8, sin publicar): compartir favoritos por enlace
(`compartir/#GR41.…`, el entrenamiento viaja en el fragmento, sin cuenta ni
servidor), QR o archivo `.getready.json`, con importación con vista previa
sin sobrescribir; widget Android 1–4 favoritos, tile Wear OS con 3, atajo
iPhone por URL `#favorito=` (sin widget nativo) y Garmin reloj sin tile ni
compartir (va en Android Garmin y llega por sincronización); plantillas por
objetivo Surf, Correr 5K y Movilidad de cadera (4 semanas × 3 sesiones,
progreso local por aparato). Sobre la v4.0: calentamientos y estiramientos
sugeridos (máximo 6 + 6), sesión espejo en las parejas móvil + reloj (iPhone
sin espejo), botón i en todo ejercicio y Catálogo por niveles (107 únicos; solo se carga el tipo/subgrupo elegido, con indicador de trabajo logo gris + círculo girando que confirma el toque).
La página `compartir/` lee el fragmento en el dispositivo y ofrece abrir la
app Android (intent) o la PWA iPhone (`#importar=`), sin enviar el payload a
ningún servidor.
