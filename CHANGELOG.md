# Cambios de DOCPDF

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Las notas de «Sin publicar» pasan a la versión nueva cuando se publica.

## [Sin publicar]

## [1.5.0] - 2027-01-01

### Nuevas funcionalidades
- **Las notas van en los dos sentidos**: al abrir un PDF llegan las categorías, notas, repasos y subrayados que hayas escrito en otras apps, y lo que borres en una se borra en las demás (`docs/DOCNOTAS.md`, revisión 3).
- **Botón «Traer notas»** en el panel de anotaciones: trae las del archivo que está junto al PDF o las del que elijas. En el navegador, si hace falta permiso para leer la carpeta, se avisa.

### Correcciones
- Las hojas y las miniaturas podían quedarse en blanco, por ejemplo al maximizar la ventana, y no volvían a pintarse.
- «Exportar notas» no dejaba elegir la carpeta si el PDF no tenía anotaciones.
- Cambiar en DOCPDF un subrayado que tenía una nota escrita en otra app borraba esa nota.
- Subrayar por primera vez una frase que el archivo de notas ya tenía podía vaciar su nota.
- Una copia antigua del PDF o del archivo de notas ya no deshace cambios más recientes.
- La misma frase leída con guiones o espacios distintos ya no sale dos veces.
- El orden de las notas en EPUB, para las apps que usan este código.

## [1.4.2] - 2027-01-01

### Nuevas funcionalidades
- **Windows y Linux: portable de verdad**. Los ajustes se guardan en `DOCPDF-ajustes.json`, junto a los ejecutables, y los comparten los dos sistemas. Si la carpeta no se puede escribir, van a la carpeta personal. Las firmas guardadas no se incluyen.
- **Linux**: desde un USB no se crean el `.desktop` ni el icono en el equipo.

### Correcciones
- **Windows y Linux**: los ajustes (tema, tamaño, nombres de las categorías…) se perdían al cerrar el programa.
- **Linux**: el `.desktop` y el icono seguían sin crearse, porque la política de seguridad de la página impedía leer el icono.

## [1.4.1] - 2027-01-01

### Nuevas funcionalidades
- **Notas en el formato común de las apps DOC** (`docs/DOCNOTAS.md`): «Exportar notas» crea `documento.pdf.notas.md`, en orden de lectura, con las secciones del PDF (de su índice o inferidas), las categorías y un identificador estable por anotación.
- **Actualización automática**: al guardar el PDF se actualizan las notas que tiene al lado, en Windows, Linux y Chrome (con una carpeta elegida una vez). Se combina con lo que hayas escrito en otras apps y no se pisa.
- **Notas que cuelgan de una anotación**: con la herramienta Nota sobre un subrayado, con «+ Nota» o desde el panel.
- **Categorías nuevas**: Acción, Cita, Sin categoría y dos libres. Estado de repaso en cada anotación.
- **Encabezados H1, H2 y H3** marcados a mano.

### Cambios
- Al subrayar, cada color muestra su nombre.
- El tema (automático, claro u oscuro) se elige en el menú ⋯ y ya no ocupa sitio en la barra.
- «Resumen de estudio» pasa a ser «Exportar notas». Los enlaces ya no usan la sintaxis de Obsidian.
- **Windows y Linux**: «Abrir» usa el diálogo del sistema, para saber dónde está el PDF.

### Correcciones
- El botón de alejar el zoom mostraba una ✕ en lugar de un menos.
- **Linux**: la carpeta propuesta al guardar usaba la barra de Windows.
- **Windows y Linux**: se compila con una versión estable de Neutralino (6.11.0) en lugar de la diaria, que dejó de estar disponible.

## [1.3.3] - 2026-12-27

### Correcciones
- **Linux**: el registro automático del `.desktop` y del icono no se creaba porque faltaban permisos de Neutralino (`os.getEnv`, `filesystem.readFile/writeFile/createDirectory`); añadidos.

## [1.3.2] - 2026-12-27

### Cambios
- **Icono nuevo en la barra superior**: el logo ya es el icono de escritorio (degradado rojo con «PDF») y no se encoge ni se recorta en ventanas estrechas.
- **Iconos más grandes** en la barra, los menús y el panel lateral.
- **Linux/KDE**: el registro del `.desktop` usa el nombre real del ejecutable, para que Plasma asocie el icono a la ventana y a la barra de tareas.
- **Miniaturas y páginas**: se vuelven a comprobar al redimensionar la ventana y cada pocos segundos, para que no queden en blanco o desaparezcan.

## [1.3.1] - 2026-12-27

## [1.3.0] - 2026-12-27

### Nuevas funcionalidades
- **Digitalizar documento** (Herramientas): hace fotos o carga imágenes, detecta los bordes con scanic, permite ajustar las esquinas con lupa, aplica filtros (color, documento, grises, blanco y negro) y crea un PDF nuevo.
- **Unir PDF**: junta varios PDF en uno nuevo, ordenándolos y quitando los que no quieras.
- **Propiedades del documento**: edita título, autor, asunto y palabras clave (con el XMP sincronizado) o borra todos los metadatos.
- **Pantalla de inicio nueva**: accesos a Digitalizar, Crear PDF desde imágenes, Unir PDF y Procesar varios PDF; se puede pegar con Ctrl+V y abrir varios PDF a la vez.
- **Android: abrir PDF desde otras apps**: DOCPDF aparece en «Abrir con» y en «Compartir» para los PDF.
- **Actualizaciones desde GitHub** (Herramientas → «Acerca de y actualizaciones»): la app avisa cuando hay una versión nueva y, en Android, Windows y Linux, la descarga, la comprueba (tamaño y SHA-256) y se reinstala. Nunca se actualiza sin que lo pidas.

### Mejoras
- Nuevo aspecto Breeze (KDE): tema claro, oscuro o automático (botón de tema en la barra), acento azul, esquinas más rectas e iconos de Breeze.
- Iconos nuevos con las letras PDF en todas las plataformas.
- Los botones de la pantalla de inicio usan los colores del tema.

### Problemas conocidos
- La primera versión con actualizador va firmada con una clave nueva: en Android hay que desinstalar la app anterior una vez. A partir de aquí se actualiza encima.
