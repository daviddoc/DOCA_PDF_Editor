# DOCPDF

Editor de PDF de un solo archivo (MuPDF en WebAssembly): editar texto, anotar, dibujar a mano alzada y con formas, organizar páginas, OCR…
Basado en [PierrickLozach/pdf-editor](https://github.com/PierrickLozach/pdf-editor) (AGPL-3.0).

## Estructura

- `src/DOCPDF.html` — **la app** (fuente única). Para actualizarla, sustituye este archivo y haz commit en `main`.
- `platforms/` — lo específico de cada plataforma (puentes de guardado/apertura, iconos, manifiestos).
- `tools/build.py` — genera las variantes (`dist/`) a partir de la app.
- `android/` — proyecto Capacitor (APK).

## Descargas (Releases)

Cada versión es una release de GitHub (`vX.Y.Z`) con estos archivos:

| Archivo | Para |
|---|---|
| `DOCPDF-X.Y.Z-android-arm64.apk` | Android |
| `DOCPDF-X.Y.Z-windows-x64.exe` | Windows (portable) |
| `DOCPDF-X.Y.Z-linux-x86_64` | Linux (`chmod +x` y ejecutar; necesita WebKitGTK y `curl`) |
| `DOCPDF-X.Y.Z-extension.zip` | Chrome / Vivaldi / Edge (descomprimir y «Cargar descomprimida») |

Cada archivo de app lleva un `DOCPDF-<plataforma>-<arquitectura>.json` (versión, tamaño, SHA-256…) que usa la propia app para actualizarse.
Además hay una **app instalable (PWA)** en GitHub Pages (Settings → Pages → Source: **GitHub Actions**; mientras no esté activado, ese trabajo falla sin afectar al resto).

## Actualizaciones

La app (Android, Windows y Linux) mira la última release publicada: unos segundos después de abrirse y, en escritorio, al volver a mostrarla tras más de 6 h (en Android al abrir, como mucho cada 5 min). Si hay una versión mayor avisa con una barra; **nunca actualiza sin que lo pidas**.
En «Acerca de y actualizaciones» (pantalla de inicio o menú Herramientas) se ve la versión instalada (`1.3.0 · compilación 12 · abc1234`, o «compilación local», que nunca busca), las novedades y «Buscar actualizaciones».

- **Windows/Linux:** descarga, comprueba tamaño y SHA-256, sustituye el ejecutable y se reinicia (Windows deja el anterior como `.exe.old` hasta el siguiente arranque). Usa `curl`.
- **Android:** descarga con el sistema, comprueba y abre el instalador (hay que permitir «instalar apps desconocidas» a DOCPDF una vez). Todas las versiones se firman con la misma clave (`android/app/docpdf.keystore`, pública en el repo: protege contra instalar algo de otro origen solo a medias, no es un secreto).
- **Extensión:** solo avisa y abre la página de la versión (se actualiza a mano).
- **PWA:** se actualiza sola.

La integridad es tamaño + SHA-256 del manifiesto, por HTTPS desde `github.com/daviddoc/DOCPDF/releases/download/<tag>/`.

## Publicar una versión

1. Anota los cambios bajo `## [Sin publicar]` en `CHANGELOG.md` (en español; son las notas que ve el usuario).
2. Opcional: lanza a mano los flujos «Compilar para Android», «Compilar para Windows y Linux» y «Empaquetar la extensión» sobre `main` y comprueba que pasan (solo compilan y guardan el resultado en Actions).
3. Actions → **Publicar versión** → *Run workflow* → elige `parche`, `menor` o `mayor`. El flujo pasa las pruebas, sube `version.json` y `CHANGELOG.md`, hace el commit «Versión X» y la etiqueta, crea la release en borrador, compila todo, comprueba los archivos y entonces la publica. Si falla algo queda en borrador (nadie la ve): usa «Re-run failed jobs», no lances otra versión.

Versión: una sola fuente, `version.json`. En Android el `versionCode` es `mayor·1.000.000 + menor·10.000 + parche·100`.
Pruebas: `node tests/actualizacion.test.js` y `python3 tests/test_scripts.py`.

## Licencia

GNU AGPL-3.0 (código del editor y MuPDF, © Artifex Software).

Iconos: [Breeze Icons](https://github.com/KDE/breeze-icons) de KDE (LGPL-3.0).

Componentes de terceros en «Digitalizar documento»: scanic (MIT, detección de bordes, con el modelo DocCornerNet) e idea del refinado de bordes de MakeACopy (Apache-2.0).
