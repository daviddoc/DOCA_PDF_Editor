#!/usr/bin/env python3
"""Publicación de una versión (lo llama .github/workflows/publicar.yml).

    publicar.py subir <archivo> <plataforma> <arquitectura> <tag>
        Copia el archivo con su nombre de versión (DOCPDF-1.3.1-linux-x86_64),
        escribe su .json (DOCPDF-linux-x86_64.json) y sube los dos a la release
        <tag>, que debe estar en borrador: una release ya publicada no cambia sus
        archivos.

    publicar.py paquete <archivo> <nombre> <tag>
        Sube un paquete que la app no usa para actualizarse (la extensión del
        navegador), con la versión en el nombre y sin .json.

    publicar.py comprobar <tag>
        Comprueba que la release tiene los archivos y .json de las tres
        plataformas, el paquete de la extensión y que los datos cuadran.

Necesita GH_TOKEN con permiso de escritura y el programa gh.
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import version as V  # noqa: E402

NOMBRE = "DOCPDF"
PLATAFORMAS = {  # plataforma: (arquitectura, extensión)
    "linux": ("x86_64", ""),
    "windows": ("x64", ".exe"),
    "android": ("arm64", ".apk"),
}
PAQUETES = ["extension.zip"]  # sufijos de los paquetes de primera instalación


def gh(*args, salida=False):
    r = subprocess.run(["gh", *args], check=True, capture_output=salida, text=True)
    return r.stdout if salida else None


def release(tag):
    return json.loads(gh("release", "view", tag, "--json", "isDraft,assets", salida=True))


def sha256(ruta):
    h = hashlib.sha256()
    with open(ruta, "rb") as f:
        for trozo in iter(lambda: f.read(1 << 20), b""):
            h.update(trozo)
    return h.hexdigest()


def commit():
    """Commit corto de lo que se compila (la etiqueta). GITHUB_SHA no vale: desde
    «Publicar versión» es el commit de antes del cambio de versión."""
    return subprocess.run(["git", "rev-parse", "--short=7", "HEAD"], capture_output=True,
                          text=True, check=True).stdout.strip()


def manifiesto(ruta, version, plataforma, arquitectura, tag):
    datos = {
        "version": version,
        "compilacion": int(os.environ.get("GITHUB_RUN_NUMBER", "0")),
        "commit": commit(),
        "fecha": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "plataforma": plataforma,
        "arquitectura": arquitectura,
        "canal": "estable",
        "archivo": ruta.name,
        "tamano": ruta.stat().st_size,
        "sha256": sha256(ruta),
        "tag": tag,
    }
    if plataforma == "android":
        datos["version_code"] = V.codigo_android(version)
    return datos


def en_borrador(tag):
    if not release(tag)["isDraft"]:
        sys.exit(f"La release {tag} ya está publicada: no se cambian sus archivos. Publica una versión nueva.")


def subir(origen, plataforma, arquitectura, tag):
    version = tag.removeprefix("v")
    if version != V.actual():
        sys.exit(f"La etiqueta {tag} no coincide con la versión del programa ({V.actual()}).")
    if plataforma not in PLATAFORMAS or PLATAFORMAS[plataforma][0] != arquitectura:
        sys.exit(f"Plataforma o arquitectura inesperada: {plataforma} {arquitectura}")
    en_borrador(tag)
    origen = Path(origen)
    destino = origen.with_name(f"{NOMBRE}-{version}-{plataforma}-{arquitectura}{PLATAFORMAS[plataforma][1]}")
    shutil.copyfile(origen, destino)
    datos = manifiesto(destino, version, plataforma, arquitectura, tag)
    js = origen.with_name(f"{NOMBRE}-{plataforma}-{arquitectura}.json")
    js.write_text(json.dumps(datos, indent=2, ensure_ascii=False) + "\n")
    print(js.read_text())
    gh("release", "upload", tag, str(destino), str(js), "--clobber")


def paquete(origen, nombre, tag):
    version = tag.removeprefix("v")
    if version != V.actual():
        sys.exit(f"La etiqueta {tag} no coincide con la versión del programa ({V.actual()}).")
    if nombre not in PAQUETES:
        sys.exit(f"Paquete desconocido: {nombre} (los hay: {', '.join(PAQUETES)})")
    en_borrador(tag)
    destino = Path(origen).with_name(f"{NOMBRE}-{version}-{nombre}")
    shutil.copyfile(origen, destino)
    gh("release", "upload", tag, str(destino), "--clobber")


def comprobar(tag):
    version = tag.removeprefix("v")
    nombres = {a["name"]: a for a in release(tag)["assets"]}
    faltan = []
    with tempfile.TemporaryDirectory() as d:
        for plataforma, (arq, ext) in PLATAFORMAS.items():
            binario, js = f"{NOMBRE}-{version}-{plataforma}-{arq}{ext}", f"{NOMBRE}-{plataforma}-{arq}.json"
            if binario not in nombres or js not in nombres:
                faltan.append(plataforma)
                continue
            gh("release", "download", tag, "--pattern", js, "--dir", d, "--clobber")
            m = json.loads(Path(d, js).read_text())
            assert m["tag"] == tag and m["version"] == version, f"{js}: versión o etiqueta distintas"
            assert m["archivo"] == binario and m["tamano"] == nombres[binario]["size"], f"{js}: archivo o tamaño distintos"
            assert m["plataforma"] == plataforma and m["arquitectura"] == arq, f"{js}: plataforma o arquitectura distintas"
            assert len(m["sha256"]) == 64, f"{js}: SHA-256 mal formado"
    for p in PAQUETES:
        if f"{NOMBRE}-{version}-{p}" not in nombres:
            faltan.append(p)
    if faltan:
        sys.exit(f"Faltan archivos de: {', '.join(faltan)}")
    print(f"{tag}: están las tres plataformas y la extensión.")


if __name__ == "__main__":
    orden, *args = sys.argv[1:] or ["?"]
    {"subir": subir, "paquete": paquete, "comprobar": comprobar}.get(orden, lambda *_: sys.exit(__doc__))(*args)
