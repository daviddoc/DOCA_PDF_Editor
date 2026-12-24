# DOCPDF

Editor de PDF de un solo archivo (MuPDF en WebAssembly): editar texto, anotar, dibujar a mano alzada y con formas, organizar páginas, OCR…
Basado en [PierrickLozach/pdf-editor](https://github.com/PierrickLozach/pdf-editor) (AGPL-3.0).

## Estructura

- `src/DOCPDF.html` — **la app** (fuente única). Para actualizarla, sustituye este archivo y haz commit en `main`.
- `platforms/` — lo específico de cada plataforma (puentes de guardado/apertura, iconos, manifiestos).
- `tools/build.py` — genera las variantes (`dist/`) a partir de la app.
- `android/` — proyecto Capacitor (APK).

## Qué se compila (Actions → «Compilar y publicar»)

Cada cambio en `main` (o lanzándolo a mano) publica en **Releases → «Última versión»**:

| Archivo | Para |
|---|---|
| `DOCPDF.apk` | Android |
| `DOCPDF_Windows.exe` | Windows (portable) |
| `DOCPDF_Linux_x64` | Linux (`chmod +x` y ejecutar: se añade solo al menú con su icono; necesita WebKitGTK) |
| `DOCPDF_extension.zip` | Chrome / Vivaldi / Edge (descomprimir y «Cargar descomprimida») |

Además se publica una **app instalable (PWA)** en GitHub Pages: `https://daviddoc.github.io/DOCA_PDF_Editor/`.
Ábrela en Chrome/Vivaldi/Edge y elige «Instalar». No necesita librerías del sistema y puede registrarse para abrir PDF.
(Primera vez: Settings → Pages → Source: **GitHub Actions**.)

## Licencia

GNU AGPL-3.0 (código del editor y MuPDF, © Artifex Software).

Componentes de terceros en «Digitalizar documento»: scanic (MIT, detección de bordes, con el modelo DocCornerNet) e idea del refinado de bordes de MakeACopy (Apache-2.0).
