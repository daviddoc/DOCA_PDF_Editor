# DOCNOTAS · Formato común de anotaciones de la suite DOC

Versión 1, revisión 3 · 1 de enero de 2027

Este documento define el archivo de notas que comparten DOCPDF, DOCStudy, DOCListen y DOCTextPlus. Sirve para audio, PDF, EPUB y texto. Los archivos escritos con revisiones anteriores siguen siendo válidos: lo que cambia son las reglas para combinarlos (apartados 11 y 12). El apartado 19 resume los cambios.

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
| `borradas` | no | Identificadores de las anotaciones borradas y cuándo (apartado 12) |
| `app` | sí | Última aplicación que cambió el archivo |
| `actualizado` | sí | Fecha y hora en UTC |

`epub` vale para todos los libros cuyo texto se recoloca (EPUB, FB2, MOBI…) y `pdf` para lo que va por páginas fijas (PDF, DjVu…).

Las claves van en el orden de la tabla. `borradas` va en una línea, ordenada por identificador, y no se escribe si está vacía.

Las claves no se traducen. Los textos van siempre entre comillas dobles. Una clave desconocida se conserva tal cual.

## 4. La anotación

```text
- [etiqueta](<archivo#ancla>) 🟢 **Título** “cita” <!-- id:xxxxxxxx -->
    Nota tuya, sangrada 4 espacios. Puede llevar #etiquetas y @personas.
```

El orden de la primera línea es fijo:

| Parte | Obligatoria | Detalle |
|---|---|---|
| Enlace | sí | Etiqueta legible (`04:12`, `p. 16`, `41 %`, `l. 42`) y destino |
| Categoría | sí | El símbolo del apartado 6 |
| Título | no | En negrita |
| Cita | según el tipo | Entre “ ”, en una sola línea |
| Datos | sí | Comentario HTML, invisible al leer |

**El destino va siempre entre `<` y `>`.** Sin ellos, Markdown rompe los enlaces con espacios o paréntesis. Dentro del nombre se codifican solo `%` (`%25`), `#` (`%23`), `<` (`%3C`) y `>` (`%3E`).

**En la cita, el título y la etiqueta**, los saltos de línea y los espacios repetidos pasan a ser un espacio. Los caracteres `\`, `*`, `_`, `[`, `]`, `<`, `>` y el acento grave se escriben con `\` delante. En el destino del enlace no. La cita va desde la primera “ hasta la última ” de la línea, así que puede contener comillas.

**La nota** es Markdown libre: varias líneas, párrafos, listas o enlaces a otros documentos, todo sangrado 4 espacios.

**En EPUB la etiqueta es el porcentaje** y se conserva la del archivo, porque cambia con el tamaño de letra.

### Datos del comentario

Separados por espacios y siempre en este orden:

| Dato | Significado |
|---|---|
| `id:` | Identificador (apartado 9) |
| `h:` | Nivel de encabezado manual: `1`, `2` o `3` |
| `repaso:` | `repetir` o `aprendida`. Si falta, está pendiente |
| `o:` | Aplicación que la creó: `docpdf`, `docstudy`, `doclisten`, `doctextplus` |
| `m:` | Última modificación, en UTC: `20270101T204000Z`. Al cambiar algo debe quedar siempre por delante (apartado 12) |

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

El número y el color son fijos en todas las aplicaciones. El nombre se puede cambiar. En pantallas sin color, cada número tiene su forma:

| 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---|---|---|---|---|---|---|---|
| Línea fina | Fondo gris | Línea gruesa | Ondulada | Puntos | Recuadro | Esquinas | Rayas | Doble línea |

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

**En EPUB, los números de la posición no dicen el orden:** en `p[2]`, `h2`, `p[3]`, el título va en medio aunque su número parezca otra cosa. Solo sabe ordenar la aplicación que tiene el libro abierto. Las demás:

- respetan el orden y las secciones del archivo;
- ponen una nota nueva detrás de la anotación de la que sale;
- al combinar dos archivos del mismo libro, ponen cada anotación nueva detrás de la que la precede en su propio archivo, y en su misma sección.

**Ver por categoría** es una vista de la aplicación. Si se exporta, es un archivo aparte, `Documento.pdf.categorias.md`, que no se vuelve a importar. En él cada línea indica su sección, y las derivadas, de qué anotación proceden.

## 12. Combinar con un archivo que ya existe

**Es automático, sin preguntas.** La aplicación que puede escribir junto al original combina las notas cada vez que guarda el documento o sus anotaciones. Se puede desactivar en cada aplicación. Donde no se puede escribir, se exporta e importa a mano.

Combinar tiene tres pasos: leer el archivo, calcular el resultado y **dejar el mismo resultado en los dos sitios**, el archivo y la aplicación. DOCListen es la excepción: solo exporta.

### 12.1. Qué anotaciones son la misma

Las que tienen el mismo `id`. Si una anotación de la aplicación no está en el archivo por `id`, pero hay **una sola** de la misma clase y página cuya cita coincide al quitar guiones y espacios, también es la misma y se adopta el `id` del archivo. Dos programas pueden leer distinto el mismo PDF. Con varias candidatas no se adopta ninguna.

### 12.2. Campo a campo

La aplicación guarda, con cada anotación, un **recuerdo**: los valores de categoría, título, nota, repaso, cita y de cuál cuelga, tal como quedaron la última vez que se combinó, y la `m` del resultado. Si nunca se ha combinado, el recuerdo está vacío (categoría 0 y lo demás en blanco).

Con ese recuerdo se decide cada campo por separado:

| En la aplicación | En el archivo | Resultado |
|---|---|---|
| Igual que el recuerdo | Lo que sea | El del archivo |
| Distinto | Igual que el recuerdo | El de la aplicación |
| Distinto | Distinto | El de la `m` más reciente. Si falta o coincide, el del archivo |

**Copia antigua.** Antes de mirar la tabla: si la `m` del archivo es anterior a la del recuerdo, el archivo se ha quedado atrás y en esa anotación vale todo lo de la aplicación. Si el archivo no tiene `m`, no se aplica. Al importar a mano, la aplicación dice cuántas ha dejado sin cambiar por este motivo.

- **Vaciar un campo es un cambio** solo si el recuerdo tenía algo. Subrayar por primera vez una frase que ya tenía nota no la borra.
- **Dos notas distintas nunca se pisan.** Si la nota cambió en los dos sitios, se conservan las dos: primero la del archivo, una línea en blanco y la otra. Si una contiene a la otra, queda la que la contiene. Si una de las dos se vació, queda la que tiene texto.
- El resultado lleva la `m` más reciente de las dos, y pasa a ser el nuevo recuerdo.

Si no se pudo escribir el archivo, el recuerdo no se cambia.

### 12.3. Cita, ancla y etiqueta

- **Cita:** se decide como los demás campos, con la tabla de 12.2. Dos citas que solo se diferencian en guiones o espacios cuentan como iguales. Si no, dos programas que leen distinto el mismo PDF se corregirían sin parar.
- **Si la aplicación no puede ampliar su marca** para que coincida con la cita elegida, guarda en el recuerdo la cita que tiene ella. Así no parece un cambio suyo la próxima vez.
- **Ancla:** si la cita elegida es la misma que tiene la aplicación, la de la aplicación que tiene el documento abierto, porque las páginas pueden haberse movido. Si la cita es distinta, la que acompaña a la cita elegida.
- **Etiqueta:** acompaña al ancla, salvo en EPUB (apartado 4).

### 12.4. Añadidas y borradas

| Situación | Qué se hace |
|---|---|
| Solo está en la aplicación | Se añade al archivo |
| Solo está en el archivo | Se conserva, y la aplicación la muestra si puede |
| Se borra en una aplicación | Se quita del archivo y se apunta en `borradas`. Sus derivadas suben un nivel |
| Está en `borradas` y la aplicación aún la tiene | Se quita también de la aplicación, salvo que su `m` sea posterior al borrado. En ese caso vuelve y se retira de `borradas` |

```yaml
borradas: {a0594c9d: 20270101T204000Z, 359d0c50: 20270102T091500Z}
```

**Borrar y volver a marcar.** Si se borra una anotación y se marca otra vez la misma frase antes de combinar, es una anotación nueva aunque su `id` sea el mismo: empieza con el recuerdo vacío y no recupera la nota anterior. Al combinar, primero se quita la antigua y después se añade la nueva. Su `m` es posterior al borrado, así que no queda en `borradas`. **Deshacer** un borrado es otra cosa: vuelve la misma anotación, con su nota y su recuerdo, y el borrado se olvida.

**Que falte una anotación nunca significa que se haya borrado.** Solo cuenta lo apuntado en `borradas`, o lo que la persona borra en ese momento. Así, una copia antigua del documento o del archivo no borra nada. Se pueden retirar los apuntes de más de un año.

### 12.5. Hora de modificación

Al cambiar una anotación, su `m` nueva es la hora actual, pero siempre al menos un segundo posterior a la que tenía, aunque el reloj esté atrasado. La hora que se apunta en `borradas` sigue la misma regla: al menos un segundo posterior a la `m` de la anotación borrada.

### 12.6. Sustituir

Además de combinar, una aplicación puede ofrecer **sustituir**: dejar sus anotaciones igual que el archivo. Es siempre a mano, con confirmación y con una copia previa de lo que había.

### 12.7. Lo que no se toca

- El texto que escribas suelto en el archivo, entre secciones o anotaciones, se conserva.
- Si el archivo no se puede interpretar o su versión es superior a la que conoce la aplicación, **no se sobrescribe** y se avisa.
- Si al guardar con otro nombre el nuevo documento no tiene notas, parte de las del anterior, cuando la aplicación puede leerlas.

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

Dentro del PDF, cada anotación lleva una clave propia, `DOCNotas`, con su identificador, categoría, repaso, nivel de encabezado, de cuál cuelga y el recuerdo del apartado 12. Otros lectores de PDF la ignoran. En una nota propia, si la primera línea tiene 80 caracteres o menos, es el título.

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

- [41 %](<libro.epub#xp=/body/DocFragment[3]/body/div/p[12]/text().15,/body/DocFragment[3]/body/div/p[12]/text().58>) 🟡 “Una frase subrayada en el libro.” <!-- id:6aff9c5a repaso:aprendida o:docstudy -->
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
| DOCPDF 1.5.0 | Cumple la revisión 3, en los dos sentidos. La 1.4.2 y anteriores usan las reglas de la revisión 1 | Crear regiones. Sustituir |
| DOCStudy 0.8.1 | Cumple la revisión 2: posición de EPUB, archivo estable, categoría 0, repaso, combinar | Precisiones de la revisión 3. Crear notas derivadas, notas sin cita y encabezados |
| DOCListen | Título, nota y minuto, sin categoría | Categoría, repaso, derivadas y exportación en este formato |
| DOCTextPlus | (en su propio chat) | Panel de anotaciones, importador, salto a audio, PDF y texto |

## 18. Por comprobar en dispositivos reales

1. Que las posiciones de EPUB sirven entre Kindle y Android. En KOReader para Linux ya funcionan, también al pasar el libro a otra instalación.
2. Que DOCStudy puede escribir junto al libro en el Kindle.
3. Cuánto acierta la estructura inferida con tus PDF.
4. Si DOCTextPlus abrirá EPUB. Si no, las notas se leen igual, pero el enlace no salta al punto.

KOReader admite notas sin texto seleccionado, en un marcador de página.

## 19. Cambios

### Revisión 3

- El recuerdo guarda también la cita y la `m`. Un archivo más antiguo que el recuerdo no deshace cambios.
- La cita se decide con la misma tabla que los demás campos. Las diferencias de guiones y espacios no cuentan.
- Qué hacer si la aplicación no puede ampliar su marca.
- Borrar y volver a marcar la misma frase crea una anotación nueva. Deshacer recupera la de antes.
- La hora del borrado es siempre posterior a la `m` de lo borrado.
- Lugar y orden de `borradas` en la cabecera.

### Revisión 2

- Se combina campo a campo con un recuerdo, en lugar de ganar la anotación entera. Evita perder notas.
- El resultado queda igual en el archivo y en la aplicación.
- Las anotaciones borradas se apuntan en `borradas`.
- Orden en EPUB sin el libro abierto.
- Misma cita con guiones o espacios distintos: se adopta el identificador del archivo.
- Reglas para la cita, el ancla y la etiqueta; hora de modificación siempre posterior; opción de sustituir.
- Tipos `epub` y `pdf` para otros formatos, etiqueta de EPUB y formas para pantallas sin color.
