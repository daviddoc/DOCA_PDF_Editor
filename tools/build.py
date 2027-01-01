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
VERSION = json.loads(rd(P("version.json")))["version"]
RUN = os.environ.get("GITHUB_RUN_NUMBER", "")
COMMIT = (os.environ.get("DOC_COMMIT") or "")[:7]
LOCAL = not RUN  # sin número de compilación de Actions: compilación local, nunca busca actualizaciones
def build_head(plataforma):
    """Datos de compilación que la app enseña en «Acerca de y actualizaciones»."""
    d = {"version": VERSION, "compilacion": int(RUN) if RUN else 0, "commit": COMMIT, "local": LOCAL, "plataforma": plataforma}
    return "<script>window.DOC_BUILD=" + json.dumps(d) + ";</script>"
HEAD = "<head>"
i0 = src.index(HEAD) + len(HEAD)
UPD_JS, UPD_CSS = rd(P("src", "docupdate.js")), rd(P("src", "docupdate.css"))
j0 = src.rindex("</body>")
NOTAS_JS = rd(P("src", "docnotas.js")) + rd(P("src", "notas-app.js"))  # formato común de anotaciones (docs/DOCNOTAS.md)
src = src[:j0] + "<style>" + UPD_CSS + "</style><script>" + UPD_JS + "</script><script>" + NOTAS_JS + "</script>" + src[j0:]
def inject(html, snippet):
    i = html.index(HEAD) + len(HEAD); return html[:i] + snippet + html[i:]
OUT = P("dist"); shutil.rmtree(OUT, ignore_errors=True)

# --- HTML suelto (un solo archivo, para abrir en el navegador)
wr(os.path.join(OUT, "html", "DOCPDF.html"), inject(src, build_head("html")))

# --- Windows / escritorio (Neutralino)
CSP_OLD = "connect-src https://cdn.jsdelivr.net data: blob:"
assert src.count(CSP_OLD) == 1, "no encuentro connect-src en la CSP"
exe_src = src.replace(CSP_OLD, "connect-src 'self' https://cdn.jsdelivr.net data: blob:")  # el registro en Linux lee su propio icono
wr(os.path.join(OUT, "exe", "resources", "index.html"), inject(exe_src, build_head("exe") + rd(P("platforms", "heads", "exe.html"))))
shutil.copy(P("platforms", "desktop", "arranque.html"), os.path.join(OUT, "exe", "resources", "arranque.html"))  # carga los ajustes y abre index.html
cfg = json.loads(rd(P("platforms", "desktop", "neutralino.config.json"))); cfg["version"] = VERSION
wr(os.path.join(OUT, "exe", "neutralino.config.json"), json.dumps(cfg, indent=2, ensure_ascii=False) + "\n")
shutil.copytree(P("platforms", "desktop", "resources", "icons"), os.path.join(OUT, "exe", "resources", "icons"))

# --- Android (Capacitor)
apk_src = src.replace(CSP_OLD, "connect-src 'self' https://cdn.jsdelivr.net data: blob:")  # el APK lee los PDF recibidos desde su propio origen
wr(os.path.join(OUT, "apk", "www", "index.html"), inject(apk_src, build_head("apk") + rd(P("platforms", "heads", "apk.html"))))

# --- Extensión de Chrome / Vivaldi / Edge
HOOK_A = '      if (!bytes) return;\n      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));'
assert src.count(HOOK_A) == 1, "no encuentro el punto de impresión para la extensión"
ext = src.replace(HOOK_A, '      if (!bytes) return;\n      if (window.__PRINT_HOOK) return window.__PRINT_HOOK(bytes);\n      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));')
ed = os.path.join(OUT, "ext", "pdf-editor-ext")
shutil.copytree(P("platforms", "extension"), ed)
CSP_EXT = "connect-src https://cdn.jsdelivr.net data: blob:"
assert ext.count(CSP_EXT) == 1
ext = ext.replace(CSP_EXT, "connect-src https://cdn.jsdelivr.net https://api.github.com data: blob:")  # avisar de versiones nuevas
wr(os.path.join(ed, "editor.html"), inject(ext, build_head("ext") + rd(P("platforms", "heads", "ext.html"))))
mf = json.loads(rd(os.path.join(ed, "manifest.json"))); mf["version"] = VERSION
wr(os.path.join(ed, "manifest.json"), json.dumps(mf, indent=2, ensure_ascii=False) + "\n")

# --- PWA (instalable desde Chrome/Vivaldi/Edge; abre PDF desde el sistema)
pwa_head = ('<link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#c8382f">'
            '<link rel="icon" type="image/png" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">')
pwa_tail = rd(P("platforms", "pwa", "register.js"))
html = inject(src, build_head("pwa") + pwa_head)
j = html.rindex("</body>")
wr(os.path.join(OUT, "pwa", "index.html"), html[:j] + "<script>" + pwa_tail + "</script>" + html[j:])
for f in ("manifest.webmanifest", "icon-192.png", "icon-512.png"):
    shutil.copy(P("platforms", "pwa", f), os.path.join(OUT, "pwa", f))
import re
sw = rd(P("platforms", "pwa", "sw.js"))
assert re.search(r'const V = "docpdf-v[^"]*";', sw)
wr(os.path.join(OUT, "pwa", "sw.js"), re.sub(r'const V = "docpdf-v[^"]*";', 'const V = "docpdf-v%s";' % VERSION, sw))
print("dist listo:", ", ".join(sorted(os.listdir(OUT))))
