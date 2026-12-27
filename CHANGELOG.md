# Cambios de DOCPDF

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Las notas de «Sin publicar» pasan a la versión nueva cuando se publica.

## [Sin publicar]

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
