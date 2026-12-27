#!/usr/bin/env python3
"""Pruebas de scripts/version.py y scripts/publicar.py con un «gh» falso.
Ejecutar: python3 tests/test_scripts.py"""
import hashlib, json, os, shutil, stat, subprocess, sys, tempfile, unittest
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "scripts"))
import version as V  # noqa: E402

GH_FALSO = r'''#!/usr/bin/env python3
import json, os, shutil, sys
est = json.load(open(os.environ["GH_ESTADO"]))
a = sys.argv[1:]
if a[:2] == ["release", "view"]:
    r = est["releases"].get(a[2])
    if not r: sys.exit(1)
    print(json.dumps({"isDraft": r["draft"], "assets": [{"name": n, "size": os.path.getsize(p)} for n, p in r["assets"].items()]}))
elif a[:2] == ["release", "upload"]:
    r = est["releases"][a[2]]
    for f in a[3:]:
        if f.startswith("--"): continue
        dst = os.path.join(os.environ["GH_ALMACEN"], os.path.basename(f)); shutil.copyfile(f, dst)
        r["assets"][os.path.basename(f)] = dst
    json.dump(est, open(os.environ["GH_ESTADO"], "w"))
elif a[:2] == ["release", "download"]:
    r = est["releases"][a[2]]; pat = a[a.index("--pattern") + 1]; d = a[a.index("--dir") + 1]
    shutil.copyfile(r["assets"][pat], os.path.join(d, pat))
else:
    sys.exit("gh falso: " + " ".join(a))
'''


class Entorno(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, True)
        (self.tmp / "bin").mkdir(); (self.tmp / "almacen").mkdir()
        gh = self.tmp / "bin" / "gh"; gh.write_text(GH_FALSO); gh.chmod(gh.stat().st_mode | stat.S_IEXEC)
        self.estado = self.tmp / "estado.json"
        self.env = dict(os.environ, PATH=f"{self.tmp/'bin'}:{os.environ['PATH']}", GH_ESTADO=str(self.estado),
                        GH_ALMACEN=str(self.tmp / "almacen"), GITHUB_RUN_NUMBER="7")

    def release(self, tag, draft=True, assets=None):
        e = json.loads(self.estado.read_text()) if self.estado.exists() else {"releases": {}}
        e["releases"][tag] = {"draft": draft, "assets": assets or {}}
        self.estado.write_text(json.dumps(e))

    def pub(self, *args):
        return subprocess.run([sys.executable, str(RAIZ / "scripts" / "publicar.py"), *args], env=self.env, cwd=RAIZ,
                              capture_output=True, text=True)

    def archivo(self, nombre, contenido=b"datos"):
        p = self.tmp / nombre; p.write_bytes(contenido); return p


class TestVersion(unittest.TestCase):
    def test_siguiente(self):
        self.assertEqual(V.siguiente("1.3.0", "parche"), "1.3.1")
        self.assertEqual(V.siguiente("1.3.9", "menor"), "1.4.0")
        self.assertEqual(V.siguiente("1.3.9", "mayor"), "2.0.0")

    def test_codigo_android_crece(self):
        c = [V.codigo_android(v) for v in ["1.3.0", "1.3.1", "1.4.0", "2.0.0", "2.0.1"]]
        self.assertEqual(c, sorted(c)); self.assertEqual(V.codigo_android("1.3.1"), 1030100)
        self.assertGreater(V.codigo_android("1.2.0"), 2)

    def test_notas_y_cabecera(self):
        d = Path(tempfile.mkdtemp()); self.addCleanup(shutil.rmtree, d, True)
        (d / "scripts").mkdir(); shutil.copy(RAIZ / "scripts" / "version.py", d / "scripts")
        (d / "version.json").write_text('{"version": "1.2.0"}')
        (d / "CHANGELOG.md").write_text("# Cambios\n\n## [Sin publicar]\n\n### Novedades\n- Algo\n\n## [1.2.0] - 2026-01-01\n- Antes\n")
        run = lambda *a: subprocess.run([sys.executable, str(d / "scripts" / "version.py"), *a], capture_output=True, text=True)
        r = run("subir", "menor"); self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("version=1.3.0", r.stdout); self.assertIn("tag=v1.3.0", r.stdout)
        self.assertEqual(json.loads((d / "version.json").read_text())["version"], "1.3.0")
        self.assertIn("- Algo", run("notas", "1.3.0").stdout); self.assertNotIn("Algo", run("notas", "1.2.0").stdout)
        t = (d / "CHANGELOG.md").read_text()
        self.assertLess(t.index("[Sin publicar]"), t.index("[1.3.0]")); self.assertLess(t.index("[1.3.0]"), t.index("[1.2.0]"))
        self.assertEqual(run("codigo", "1.3.0").stdout.strip(), "1030000")
        self.assertNotEqual(run("subir", "raro").returncode, 0)


class TestPublicar(Entorno):
    def setUp(self):
        super().setUp()
        self.v = V.actual(); self.tag = "v" + self.v
        subprocess.run(["git", "-C", str(RAIZ), "rev-parse", "HEAD"], check=True, capture_output=True)

    def subir_todo(self):
        for p, arq, ext in [("linux", "x86_64", ""), ("windows", "x64", ".exe"), ("android", "arm64", ".apk")]:
            r = self.pub("subir", str(self.archivo("app-" + p, p.encode() * 10)), p, arq, self.tag)
            self.assertEqual(r.returncode, 0, r.stderr)

    def test_subir_escribe_manifiesto_correcto(self):
        self.release(self.tag)
        a = self.archivo("app", b"contenido-android")
        r = self.pub("subir", str(a), "android", "arm64", self.tag); self.assertEqual(r.returncode, 0, r.stderr)
        m = json.loads(Path(self.tmp / "DOCPDF-android-arm64.json").read_text())
        self.assertEqual(m["sha256"], hashlib.sha256(b"contenido-android").hexdigest()); self.assertEqual(m["tamano"], len(b"contenido-android"))
        self.assertEqual((m["version"], m["tag"], m["canal"], m["plataforma"], m["arquitectura"], m["compilacion"]), (self.v, self.tag, "estable", "android", "arm64", 7))
        self.assertEqual(m["archivo"], f"DOCPDF-{self.v}-android-arm64.apk"); self.assertEqual(m["version_code"], V.codigo_android(self.v))
        self.assertEqual(len(m["commit"]), 7)

    def test_subir_rechaza_release_publicada(self):
        self.release(self.tag, draft=False)
        r = self.pub("subir", str(self.archivo("app")), "linux", "x86_64", self.tag)
        self.assertNotEqual(r.returncode, 0); self.assertIn("ya está publicada", r.stderr + r.stdout)

    def test_subir_rechaza_etiqueta_que_no_es_la_version(self):
        self.release("v9.9.9")
        self.assertNotEqual(self.pub("subir", str(self.archivo("app")), "linux", "x86_64", "v9.9.9").returncode, 0)

    def test_subir_rechaza_plataforma_rara(self):
        self.release(self.tag)
        self.assertNotEqual(self.pub("subir", str(self.archivo("app")), "linux", "arm64", self.tag).returncode, 0)
        self.assertNotEqual(self.pub("subir", str(self.archivo("app")), "mac", "x64", self.tag).returncode, 0)

    def test_comprobar_exige_todo(self):
        self.release(self.tag); self.subir_todo()
        r = self.pub("comprobar", self.tag); self.assertNotEqual(r.returncode, 0); self.assertIn("extension.zip", r.stderr + r.stdout)
        self.assertEqual(self.pub("paquete", str(self.archivo("ext.zip")), "extension.zip", self.tag).returncode, 0)
        r = self.pub("comprobar", self.tag); self.assertEqual(r.returncode, 0, r.stderr + r.stdout)

    def test_comprobar_detecta_falta_de_plataforma(self):
        self.release(self.tag)
        self.assertEqual(self.pub("subir", str(self.archivo("a")), "linux", "x86_64", self.tag).returncode, 0)
        r = self.pub("comprobar", self.tag); self.assertNotEqual(r.returncode, 0); self.assertIn("windows", r.stderr + r.stdout)

    def test_paquete_desconocido(self):
        self.release(self.tag)
        self.assertNotEqual(self.pub("paquete", str(self.archivo("x")), "otro.zip", self.tag).returncode, 0)


if __name__ == "__main__":
    unittest.main(verbosity=1)
