#!/usr/bin/env python3
"""Versión de DOCPDF. La única fuente es `version` en version.json; de ahí la leen
tools/build.py (HTML, Neutralino, extensión, PWA), Android (android/app/build.gradle)
y los scripts.

    python3 scripts/version.py actual            → 1.3.0
    python3 scripts/version.py subir parche      → 1.3.1 (o menor → 1.4.0, mayor → 2.0.0)
    python3 scripts/version.py notas 1.3.1       → notas de esa versión en CHANGELOG.md
    python3 scripts/version.py codigo 1.3.1      → versionCode de Android (1030100)

`subir` cambia version.json y, en CHANGELOG.md, convierte «## [Sin publicar]» en
«## [X.Y.Z] - fecha» (dejando un «Sin publicar» vacío encima). Escribe `version=` y
`tag=` para $GITHUB_OUTPUT.
"""
import datetime
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
FUENTE = RAIZ / "version.json"
CHANGELOG = RAIZ / "CHANGELOG.md"
SEMVER = re.compile(r"^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$")
SIN_PUBLICAR = "## [Sin publicar]"


def actual():
    v = json.loads(FUENTE.read_text())["version"]
    if not SEMVER.match(v):
        sys.exit(f"Versión no válida en {FUENTE}: {v}")
    return v


def siguiente(version, tipo):
    mayor, menor, parche = map(int, SEMVER.match(version).groups()[:3])
    if tipo == "mayor":
        return f"{mayor + 1}.0.0"
    if tipo == "menor":
        return f"{mayor}.{menor + 1}.0"
    if tipo == "parche":
        return f"{mayor}.{menor}.{parche + 1}"
    sys.exit(f"Tipo desconocido: {tipo} (parche, menor o mayor)")


def codigo_android(version):
    """Siempre crece entre versiones: 1.3.1 → 1030100. Las dos últimas cifras quedan
    libres por si hiciera falta una compilación de arreglo de la misma versión.
    (El de antes de las versiones era 2: cualquier valor de aquí es mayor.)"""
    mayor, menor, parche = map(int, SEMVER.match(version).groups()[:3])
    return mayor * 1_000_000 + menor * 10_000 + parche * 100


def subir(tipo):
    nueva = siguiente(actual(), tipo)
    FUENTE.write_text(json.dumps({"version": nueva}, indent=2) + "\n")
    if CHANGELOG.exists():
        hoy = datetime.date.today().isoformat()
        texto = CHANGELOG.read_text()
        if SIN_PUBLICAR in texto:
            texto = texto.replace(SIN_PUBLICAR, f"{SIN_PUBLICAR}\n\n## [{nueva}] - {hoy}", 1)
        CHANGELOG.write_text(texto)
    print(f"version={nueva}")
    print(f"tag=v{nueva}")


def notas(version):
    """El apartado «## [version]» de CHANGELOG.md, sin la cabecera."""
    if not CHANGELOG.exists():
        return ""
    texto = CHANGELOG.read_text()
    m = re.search(rf"(?ms)^## \[{re.escape(version)}\][^\n]*\n(.*?)(?=^## \[|\Z)", texto)
    return m[1].strip() if m else ""


if __name__ == "__main__":
    orden = sys.argv[1] if len(sys.argv) > 1 else "actual"
    if orden == "actual":
        print(actual())
    elif orden == "subir":
        subir(sys.argv[2] if len(sys.argv) > 2 else "parche")
    elif orden == "notas":
        print(notas(sys.argv[2]))
    elif orden == "codigo":
        print(codigo_android(sys.argv[2]))
    else:
        sys.exit(__doc__)
