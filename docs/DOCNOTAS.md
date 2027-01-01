# DOCNOTAS · Formato común de anotaciones de la suite DOC

Versión 1 (borrador para revisar) · 1 de enero de 2027

Este documento define el archivo de notas que comparten DOCPDF, DOCStudy, DOCListen y DOCTextPlus. Sirve para audio, PDF, EPUB y texto. DOCPDF es la primera aplicación que lo usa.

## 1. Principios

1. **Un documento, un archivo de notas.** Siempre el mismo, que se actualiza. No hay copias con fecha.
2. **Es Markdown.** Se lee y se edita con cualquier editor. DOCTextPlus es la aplicación de referencia.
3. **Nunca se modifica el original** para guardar la estructura o las notas de este formato. DOCPDF sigue guardando sus subrayados en el PDF como hasta ahora.
4. **Lo que va entre comillas “ ” es del documento. Lo demás es tuyo.**
5. **Ninguna aplicación borra en silencio** lo que no entiende o no ha creado.

## 2. Nombre y lugar del archivo

El nombre es el del original, completo y con su extensión, más `.notas.md`. Va **en la misma carpeta que el original**.

| Original | Notas |
|---|---|
| `capitulo_3.mp3` | `capitulo_3.mp3.notas.md` |
| `Markdown a Word.pdf` | `Markdown a Word.pdf.notas.md` |
| `libro.epub` | `libro.epub.notas.md` |
| `apuntes.txt` | `apuntes.txt.notas.md` |

Si no se puede escribir junto al original, se usa el mismo nombre en la carpeta de datos de la aplicación, o se descarga. Ocurre con carpetas de solo lectura, con DOCPDF en el navegador y con podcasts sin archivo local.

Codificación UTF-8 sin BOM, saltos de línea LF y una línea vacía al final. El archivo solo se reescribe si cambia algo más que la fecha, para no provocar subidas inútiles a OneDrive.

## 3. Cabecera

```yaml
---
docnotas: 1
tipo: pdf
titulo: "Markdown a Word"
fuente: "Markdown a Word.pdf"
estructura: inferida
categorias: {1: "Idea clave", 2: "Definición", 3: "Duda", 4: "Ejemplo", 5: "Acción", 6: "Cita"}
app: "DOCPDF"
actualizado: 2027-01-01T20:40:00Z
---
```

| Clave | Obligatoria | Valor |
|---|---|---|
| `docnotas` | sí | Versión del formato: `1` |
| `tipo` | sí | `audio`, `pdf`, `epub` o `texto` |
| `titulo` | sí | Título visible |
| `subtitulo` | no | Programa, autor o capítulo |
| `fuente` | sí | Nombre del archivo original, o dirección si es remoto |
| `duracion` | no | Solo audio, en segundos |
| `estructura` | no | `indice`, `inferida` o `manual` (apartado 7) |
| `categorias` | sí | Número y nombre de las categorías con nombre |
| `app` | sí | Última aplicación que cambió el archivo |
| `actualizado` | sí | Fecha y hora en UTC |

Las claves no se traducen. Los textos van siempre entre comillas dobles. Una clave desconocida se conserva tal cual.

## 4. La anotación

```text
- [etiqueta](<archivo#ancla>) 🟢 **Título** “cita” <!-- id:xxxxxxxx -->
    Nota tuya, sangrada 4 espacios. Puede llevar #etiquetas y @personas.
```

El orden de la primera línea es fijo:

| Parte | Obligatoria | Detalle |
|---|---|---|
| Enlace | sí | Etiqueta legible (`04:12`, `p. 16`, `cap. 3 · 41 %`, `l. 42`) y destino |
| Categoría | sí | El símbolo del apartado 6 |
| Título | no | En negrita |
| Cita | según el tipo | Entre “ ”, en una sola línea |
| Datos | sí | Comentario HTML, invisible al leer |

**El destino va siempre entre `<` y `>`.** Sin ellos, Markdown rompe los enlaces con espacios o paréntesis. Dentro del nombre se codifican solo `%` (`%25`), `#` (`%23`), `<` (`%3C`) y `>` (`%3E`).

**En la cita, el título y la etiqueta**, los saltos de línea y los espacios repetidos pasan a ser un espacio. Los caracteres `\`, `*`, `_`, `[`, `]`, `<`, `>` y el acento grave se escriben con `\` delante. En el destino del enlace no. La cita va desde la primera “ hasta la última ” de la línea, así que puede contener comillas.

**La nota** es Markdown libre: varias líneas, párrafos, listas o enlaces a otros documentos, todo sangrado 4 espacios.

### Datos del comentario

Separados por espacios y siempre en este orden:

| Dato | Significado |
|---|---|
| `id:` | Identificador (apartado 9) |
| `h:` | Nivel de encabezado manual: `1`, `2` o `3` |
| `repaso:` | `repetir` o `aprendida`. Si falta, está pendiente |
| `o:` | Aplicación que la creó: `docpdf`, `docstudy`, `doclisten`, `doctextplus` |
| `m:` | Última modificación, en UTC: `20270101T204000Z` |

Solo `id` es obligatorio al guardar. Un dato desconocido se conserva.

## 5. Tipos de anotación

No hay un campo de tipo: se deduce de lo que lleva la línea.

| Tipo | Cómo se reconoce | Para qué |
|---|---|---|
| Subrayado | Tiene cita | Texto del documento |
| Nota propia | No tiene cita | Aclaraciones, resúmenes, dudas. Sin título ni nota es un marcador |
| Región | El ancla lleva `rect` y no hay cita | Figuras, tablas, fórmulas, páginas escaneadas |
| Encabezado manual | Es un encabezado con `h:` | Estructura que marcas tú |

## 6. Categorías

| Nº | Símbolo | Nombre por defecto |
|---|---|---|
| 0 | ⚪ | Sin categoría |
| 1 | 🟡 | Idea clave |
| 2 | 🟢 | Definición |
| 3 | 🔴 | Duda |
| 4 | 🔵 | Ejemplo |
| 5 | 🟠 | Acción |
| 6 | 🟣 | Cita |
| 7 | ⑦ | (libre, cian) |
| 8 | ⑧ | (libre, oliva) |

El número y el color son fijos en todas las aplicaciones. El nombre se puede cambiar. En pantallas en blanco y negro cada número conserva su trazo.

Los nombres se guardan en `.doctext/categorias.md`, junto a etiquetas, personas y snippets:

```text
| Nº | Nombre |
|---|---|
| 1 | Idea clave |
| 7 | Para el claustro |
```

Para mostrar un nombre se busca, por este orden, en `.doctext/categorias.md`, en la cabecera del archivo y en la tabla por defecto.

## 7. Estructura del documento

Las secciones son encabezados Markdown que enlazan a su sitio. `#` queda reservado para el título, así que el nivel 1 del documento es `##`, el 2 es `###` y el 3 es `####`.

| Documento | De dónde sale |
|---|---|
| PDF | Del índice del PDF. Si no tiene, se infiere por tamaño y peso de letra |
| EPUB | Del índice del libro |
| Audio | De los capítulos del archivo, si los tiene |
| `.md` | De sus encabezados |
| `.txt` y similares | Solo patrones claros, como `2.1 Título` o líneas en mayúsculas |

- **Solo aparecen las secciones con notas**, junto con las que las contienen.
- **Los encabezados manuales** (h1, h2, h3) mandan sobre los inferidos. Se guardan aunque no tengan notas, porque si no se perderían.
- **Los inferidos no llevan comentario** y se recalculan. Si corriges uno, pasa a ser manual.
- Una nota pertenece a la última sección que empieza antes que ella o en el mismo punto. Las anteriores a la primera sección van justo después del título.
- En un PDF escaneado sin texto no se puede inferir nada: quedan el índice y los manuales.

## 8. Derivadas

Una anotación cuelga de otra cuando está sangrada 4 espacios bajo ella. Sirve para subideas, explicaciones y notas aclaratorias sobre una definición o un ejemplo.

- Cada derivada es completa: ancla, categoría, cita, nota e identificador propios. Puede estar en otra página.
- Como máximo hay tres niveles: la anotación y dos por debajo.
- Primero va la nota de la anotación y después sus derivadas.
- Una nota propia creada desde una anotación hereda su ancla.

Una viñeta sangrada es derivada si empieza por un enlace con ancla **seguido del símbolo de categoría**. Cualquier otra viñeta es parte de la nota. Así una lista o un enlace a otro documento dentro de una nota no se confunden con derivadas.

## 9. Identificador

Permite actualizar sin duplicar. Se calcula una vez, al crear la anotación, y después **no cambia** aunque edites la nota, el título o la categoría.

Son los 8 primeros caracteres hexadecimales del SHA-256 de este texto en UTF-8 (NFC):

```text
clase|ancla|texto
```

- **clase:** `cita`, `nota`, `region` o `h`.
- **ancla:** la parte principal, sin el final del tramo: `page=16`, `t=252`, `xp=…`, `L42`. En una región incluye `&rect=`.
- **texto:** la cita. Si no hay, el título. Si tampoco, vacío. Siempre sin los `\` añadidos y con espacios simples.

Si el resultado ya existe en el archivo para otra anotación, se añade `-2`, `-3`… Cuando la aplicación puede guardar el identificador en su propia base, lo guarda.

Si escribes una anotación a mano, no pongas identificador: la aplicación lo crea al guardar.

## 10. Anclas

| Tipo | Ancla | Ejemplo |
|---|---|---|
| Audio | Segundos enteros, con final opcional | `#t=252` o `#t=252,264` |
| PDF | Página física, desde 1 | `#page=16` |
| PDF, región o posición | Rectángulo en puntos desde la esquina superior izquierda | `#page=5&rect=72,140,520,388` |
| EPUB | Posición interna de KOReader, con final opcional | `#xp=INICIO` o `#xp=INICIO,FIN` |
| Texto | Línea, desde 1, con final opcional | `#L42` o `#L42-L44` |

**Cómo se encuentra el sitio.** Primero se va al ancla y se comprueba que la cita está ahí. Si no está, se busca la cita en el documento y se elige la aparición más cercana. Si tampoco aparece, la anotación se conserva y se marca como «sin localizar».

## 11. Orden

El archivo estable va siempre en orden de lectura: por ancla, después por altura en la página y después por fecha de creación. Las derivadas van bajo su anotación, aunque estén en otra página.

**Ver por categoría** es una vista de la aplicación. Si se exporta, es un archivo aparte, `Documento.pdf.categorias.md`, que no se vuelve a importar. En él cada línea indica su sección, y las derivadas, de qué anotación proceden.

## 12. Actualizar un archivo que ya existe

**Es automático, sin preguntas.** La aplicación que puede escribir junto al original actualiza las notas cada vez que guarda el documento o sus anotaciones. Se puede desactivar en cada aplicación. Donde no se puede escribir, se exporta a mano.

DOCPDF, DOCStudy y DOCTextPlus leen el archivo antes de escribirlo y lo combinan por `id`:

| Situación | Qué se hace |
|---|---|
| Solo está en la aplicación | Se añade |
| Solo está en el archivo | Se conserva |
| La has borrado en esta aplicación | Se quita del archivo. Sus derivadas suben un nivel |
| La has borrado aquí, pero se editó después en otra | Se conserva: su `m` es posterior |
| Está en los dos y es distinta | Gana la `m` más reciente, también para el lugar en el árbol. Si falta o coincide, gana el archivo |
| Está en los dos y la aplicación no conoce un dato (repaso, derivada) | Se conserva el del archivo |

**Cuándo se considera borrada.** Solo si la aplicación la ha visto en ese documento desde que lo abrió y ya no está. Que falte no basta: así, abrir una copia antigua del documento no borra notas.

El texto que escribas suelto en el archivo, entre secciones o anotaciones, también se conserva.

Si el archivo no se puede interpretar o su versión es superior a la que conoce la aplicación, **no se sobrescribe** y se avisa. Si al guardar con otro nombre el nuevo documento no tiene notas, parte de las del anterior, cuando la aplicación puede leerlas.

## 13. Audio: de DOCListen a DOCTextPlus

DOCListen no se sincroniza: exporta, y DOCTextPlus importa.

1. DOCListen exporta en este formato con el nombre `capitulo_3.mp3.doclisten.md`. Así nunca pisa las notas que tengas en DOCTextPlus.
2. DOCTextPlus lo importa y lo combina en `capitulo_3.mp3.notas.md`, junto al audio.

El importador acepta también los archivos actuales de DOCListen:

| Entrada actual | Resultado |
|---|---|
| `**[04:12]**` | Ancla `#t=252` |
| Título en negrita y texto debajo | Título y nota |
| Línea de tiempos del VTT | Solo el inicio. El final es automático, no un tramo elegido |
| `<v Nota>[NOTA]` | Se quita el prefijo |
| Otras voces del VTT y el apartado «Transcripción» | No se importan |
| Sin categoría | 0 |
| `- **Archivo de audio:**` | `fuente` |

Importar otra vez añade lo nuevo y no toca lo que hayas editado en DOCTextPlus. Si no se encuentra el audio, la aplicación lo pide o deja las notas sin reproducción.

En DOCTextPlus un enlace como `[04:12](<capitulo_3.mp3#t=252>)` salta a ese momento desde cualquier nota.

## 14. Cómo guarda DOCPDF estos datos

Dentro del PDF, cada anotación lleva una clave propia, `DOCNotas`, con su identificador, categoría, repaso, nivel de encabezado y de cuál cuelga. Otros lectores de PDF la ignoran. En una nota propia, si la primera línea tiene 80 caracteres o menos, es el título.

## 15. Cómo se ancla una nota a otra anotación

| Aplicación | Gesto propuesto |
|---|---|
| Todas | Abrir la anotación y «+ Nota». En el panel se puede sangrar o desvincular |
| DOCPDF | Con la herramienta Nota, pulsar sobre un subrayado la adjunta. En un hueco queda suelta |
| DOCListen | Pulsación larga sobre una nota y «+ Nota». Hereda el minuto |
| DOCStudy | Tocar una cita y «Nota derivada» |
| DOCTextPlus | Atajo sobre la línea anotada, o «+ Nota» y Tab en el panel |

## 16. Ejemplos completos

### PDF (DOCPDF)

Incluye un resumen de sección, una definición con aclaración, una idea con derivadas, una región y un encabezado manual.

```markdown
---
docnotas: 1
tipo: pdf
titulo: "Metodología (apuntes)"
fuente: "Metodologia (apuntes).pdf"
estructura: inferida
categorias: {1: "Idea clave", 2: "Definición", 3: "Duda", 4: "Ejemplo", 5: "Acción", 6: "Cita"}
app: "DOCPDF"
actualizado: 2027-01-01T20:40:00Z
---

# Metodología (apuntes)

## [3. Metodología](<Metodologia (apuntes).pdf#page=12>)

- [p. 12](<Metodologia (apuntes).pdf#page=12>) ⚪ **Resumen del capítulo** <!-- id:a0594c9d o:docpdf -->
    Explica cómo se elige a quién se pregunta y por qué.

### [3.2 Muestra](<Metodologia (apuntes).pdf#page=15>) <!-- id:d97e8751 h:2 o:docpdf -->

- [p. 16](<Metodologia (apuntes).pdf#page=16>) 🟢 “La muestra es la parte de la población que se analiza.” <!-- id:359d0c50 repaso:repetir o:docpdf -->
    - [p. 16](<Metodologia (apuntes).pdf#page=16>) ⚪ **Aclaración** <!-- id:9ab45cac o:docpdf -->
        No confundir con la población, que es el total. #estadística
- [p. 17](<Metodologia (apuntes).pdf#page=17>) 🟡 “El tamaño depende del error que se acepta.” <!-- id:438aa433 o:docpdf -->
    Relacionado con [el tema anterior](<Tema 2.pdf#page=8>).
    - [p. 18](<Metodologia (apuntes).pdf#page=18>) 🔵 “Con un error del 5 % bastan 385 respuestas.” <!-- id:78998345 o:docpdf -->
    - [p. 19](<Metodologia (apuntes).pdf#page=19>) 🔴 **¿Y si la población es pequeña?** <!-- id:ae05c6b3 o:docpdf -->
- [p. 20](<Metodologia (apuntes).pdf#page=20&rect=72,140,520,388>) 🔵 **Tabla de tamaños** <!-- id:491a8a8a o:docpdf -->
```

### Audio (DOCListen)

```markdown
---
docnotas: 1
tipo: audio
titulo: "El nombre del viento"
subtitulo: "Capítulo 3: La posada Roca de Guía"
fuente: "capitulo_3.mp3"
duracion: 2535
categorias: {1: "Idea clave", 2: "Definición", 3: "Duda", 4: "Ejemplo", 5: "Acción", 6: "Cita"}
app: "DOCListen"
actualizado: 2027-01-01T10:30:00Z
---

# El nombre del viento

- [04:12](<capitulo_3.mp3#t=252>) 🟡 **Descripción de la posada** <!-- id:f2493d14 o:doclisten -->
    Buen ejemplo de ritmo narrativo al presentar el silencio en tres partes. #estilo @Kvothe
- [18:45](<capitulo_3.mp3#t=1125>) 🟣 **Cita clave** <!-- id:ecbbdd2c repaso:repetir o:doclisten -->
    Volver a escuchar este pasaje para compararlo con el capítulo 7.
```

### EPUB (DOCStudy)

```markdown
---
docnotas: 1
tipo: epub
titulo: "Libro de ejemplo"
fuente: "libro.epub"
estructura: indice
categorias: {1: "Idea clave", 2: "Definición", 3: "Duda", 4: "Ejemplo", 5: "Acción", 6: "Cita"}
app: "DOCStudy"
actualizado: 2027-01-01T20:00:00Z
---

# Libro de ejemplo

## [Capítulo 3. La casa](<libro.epub#xp=/body/DocFragment[3]/body/h1/text().0>)

- [cap. 3 · 41 %](<libro.epub#xp=/body/DocFragment[3]/body/div/p[12]/text().15,/body/DocFragment[3]/body/div/p[12]/text().58>) 🟡 “Una frase subrayada en el libro.” <!-- id:6aff9c5a repaso:aprendida o:docstudy -->
    Nota opcional.
```

### Texto (DOCTextPlus)

```markdown
---
docnotas: 1
tipo: texto
titulo: "Apuntes de la reunión"
fuente: "apuntes.txt"
estructura: inferida
categorias: {1: "Idea clave", 2: "Definición", 3: "Duda", 4: "Ejemplo", 5: "Acción", 6: "Cita"}
app: "DOCTextPlus"
actualizado: 2027-01-01T20:10:00Z
---

# Apuntes de la reunión

## [2. Acuerdos](<apuntes.txt#L40>)

- [l. 42](<apuntes.txt#L42>) 🟠 “Pendiente de confirmar fechas” <!-- id:8f94d6db o:doctextplus -->
    Preguntar a coordinación.
```

## 17. Qué cambia en cada aplicación

| Aplicación | Hoy | Cambios |
|---|---|---|
| DOCPDF | Ya escribe el formato: categorías, notas que cuelgan, encabezados, estructura, combinar | Crear regiones. Llevar al PDF los cambios hechos en las notas |
| DOCStudy 0.7.0 | 8 categorías, archivos con fecha, EPUB sin posición | Posición de EPUB, archivo estable, categoría 0, notas derivadas, combinar, traducir `again` a `repetir` y `learned` a `aprendida` |
| DOCListen | Título, nota y minuto, sin categoría | Categoría, repaso, derivadas y exportación en este formato |
| DOCTextPlus | (en su propio chat) | Panel de anotaciones, importador, salto a audio, PDF y texto |

### Atención: DOCStudy usa otros colores del 5 al 8

| Nº | DOCStudy 0.7.0 | Formato común |
|---|---|---|
| 5 | Morado | 🟠 Naranja, Acción |
| 6 | Cian | 🟣 Morado, Cita |
| 7 | Naranja | Cian, libre |
| 8 | Oliva | Oliva, libre |

Las categorías 1 a 4 coinciden. Si ya has creado alguna de la 5 a la 7 en DOCStudy, hay que convertir sus marcas una sola vez, respetando el nombre que les diste. Si no las has usado, no hay nada que convertir.

## 18. Por comprobar en dispositivos reales

1. Que las posiciones de EPUB de KOReader sirven al volver a abrir el libro y entre Kindle y Android.
2. Si KOReader permite guardar una nota sin texto seleccionado.
3. Que DOCStudy puede escribir junto al libro en el Kindle.
4. Cuánto acierta la estructura inferida con tus PDF.
5. Si DOCTextPlus abrirá EPUB. Si no, las notas se leen igual, pero el enlace no salta al punto.
