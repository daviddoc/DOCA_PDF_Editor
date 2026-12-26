#!/usr/bin/env python3
"""Genera las variantes de DOCPDF a partir de src/DOCPDF.html.
Salida en dist/:  exe/, apk/www/, ext/, pwa/   (cada una con su index.html o editor.html listo)."""
import os, shutil, json, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(R, *a)
rd = lambda p: open(p, encoding="utf8").read()
def wr(p, s):
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, "w", encoding="utf8").write(s)
src = rd(P("src", "DOCPDF.html"))
HEAD = "<head>"
i0 = src.index(HEAD) + len(HEAD)
def inject(html, snippet):
    i = html.index(HEAD) + len(HEAD); return html[:i] + snippet + html[i:]
OUT = P("dist"); shutil.rmtree(OUT, ignore_errors=True)

# --- Windows / escritorio (Neutralino)
wr(os.path.join(OUT, "exe", "resources", "index.html"), inject(src, rd(P("platforms", "heads", "exe.html"))))
shutil.copy(P("platforms", "desktop", "neutralino.config.json"), os.path.join(OUT, "exe"))
shutil.copytree(P("platforms", "desktop", "resources", "icons"), os.path.join(OUT, "exe", "resources", "icons"))

# --- Android (Capacitor)
CSP_OLD = "connect-src https://cdn.jsdelivr.net data: blob:"
assert src.count(CSP_OLD) == 1, "no encuentro connect-src en la CSP"
apk_src = src.replace(CSP_OLD, "connect-src 'self' https://cdn.jsdelivr.net data: blob:")  # el APK lee los PDF recibidos desde su propio origen
wr(os.path.join(OUT, "apk", "www", "index.html"), inject(apk_src, rd(P("platforms", "heads", "apk.html"))))

# --- Extensión de Chrome / Vivaldi / Edge
HOOK_A = '      if (!bytes) return;\n      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));'
assert src.count(HOOK_A) == 1, "no encuentro el punto de impresión para la extensión"
ext = src.replace(HOOK_A, '      if (!bytes) return;\n      if (window.__PRINT_HOOK) return window.__PRINT_HOOK(bytes);\n      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));')
ed = os.path.join(OUT, "ext", "pdf-editor-ext")
shutil.copytree(P("platforms", "extension"), ed)
wr(os.path.join(ed, "editor.html"), inject(ext, rd(P("platforms", "heads", "ext.html"))))

# --- PWA (instalable desde Chrome/Vivaldi/Edge; abre PDF desde el sistema)
pwa_head = ('<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#c8382f">'
            '<link rel="icon" type="image/png" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">')
pwa_tail = rd(P("platforms", "pwa", "register.js"))
html = inject(src, pwa_head)
j = html.rindex("</body>")
wr(os.path.join(OUT, "pwa", "index.html"), html[:j] + "<script>" + pwa_tail + "</script>" + html[j:])
for f in ("manifest.webmanifest", "sw.js", "icon-192.png", "icon-512.png"):
    shutil.copy(P("platforms", "pwa", f), os.path.join(OUT, "pwa", f))
print("dist listo:", ", ".join(sorted(os.listdir(OUT))))
