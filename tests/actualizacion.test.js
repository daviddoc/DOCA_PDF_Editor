// Pruebas del núcleo de actualización (src/docupdate.js). Ejecutar: node tests/actualizacion.test.js
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const cp = require("node:child_process");
const crypto = require("node:crypto");
const U = require("../src/docupdate.js");

let n = 0;
const prueba = async (nombre, f) => { try { await f(); n++; } catch (e) { console.error("FALLA:", nombre, "\n", e); process.exit(1); } };

(async () => {
  /* ---- comparación SemVer */
  await prueba("comparar", () => {
    const c = U.comparar;
    assert.ok(c("1.3.0", "1.2.9") > 0); assert.ok(c("1.2.9", "1.3.0") < 0); assert.equal(c("1.3.0", "1.3.0"), 0);
    assert.ok(c("1.10.0", "1.9.0") > 0); assert.ok(c("2.0.0", "1.99.99") > 0);
    assert.ok(c("1.3.0", "1.3.0-rc.1") > 0);
    assert.ok(c("1.3.0-rc.2", "1.3.0-rc.1") > 0); assert.ok(c("1.3.0-rc.10", "1.3.0-rc.9") > 0);
    assert.ok(c("1.3.0-alpha", "1.3.0-beta") < 0); assert.ok(c("1.3.0-1", "1.3.0-alpha") < 0);
    assert.ok(c("1.3.0-rc", "1.3.0-rc.1") < 0);
    assert.throws(() => c("1.3", "1.3.0")); assert.throws(() => c("v1.3.0", "1.3.0")); assert.throws(() => c("1.3.0", "x"));
  });

  /* ---- validación de la release y del manifiesto */
  const SHA = "a".repeat(64), D = U.DESCARGAS;
  function mundo(plat, mod = {}) {
    const arq = { android: "arm64", windows: "x64", linux: "x86_64" }[plat];
    const ext = { android: ".apk", windows: ".exe", linux: "" }[plat];
    const archivo = `DOCPDF-1.4.0-${plat}-${arq}${ext}`, jsn = `DOCPDF-${plat}-${arq}.json`;
    const man = Object.assign({ version: "1.4.0", compilacion: 3, commit: "abc1234", fecha: "2026-12-27T10:00:00Z", plataforma: plat, arquitectura: arq, canal: "estable", archivo, tamano: 1000, sha256: SHA, tag: "v1.4.0", version_code: 1040000 }, mod.man || {});
    const rel = Object.assign({ tag_name: "v1.4.0", draft: false, prerelease: false, body: "## Nuevo\n- algo", published_at: "2026-12-27T10:00:00Z", html_url: "https://github.com/daviddoc/DOCPDF/releases/tag/v1.4.0",
      assets: [{ name: archivo, size: 1000, browser_download_url: D + "v1.4.0/" + archivo }, { name: jsn, size: 400, browser_download_url: D + "v1.4.0/" + jsn }] }, mod.rel || {});
    const textos = { [U.API]: JSON.stringify(rel), [D + "v1.4.0/" + jsn]: JSON.stringify(man) };
    return { plataforma: plat, instalada: "1.3.0", versionCode: 1030000, getText: async (u) => { if (!(u in textos)) throw new Error("404 " + u); return textos[u]; } };
  }
  const rechaza = async (nombre, plat, mod) => prueba("rechaza: " + nombre, async () => {
    await assert.rejects(U.buscar(mundo(plat, mod)));
  });

  for (const plat of ["android", "windows", "linux"]) {
    await prueba("acepta " + plat, async () => {
      const r = await U.buscar(mundo(plat));
      assert.equal(r.version, "1.4.0"); assert.equal(r.sha256, SHA); assert.equal(r.tamano, 1000); assert.ok(r.url.startsWith(D + "v1.4.0/")); assert.equal(r.instalada, "1.3.0");
    });
  }
  await prueba("misma versión o anterior: nada", async () => {
    const c = mundo("windows"); c.instalada = "1.4.0"; assert.equal(await U.buscar(c), null);
    c.instalada = "1.5.0"; assert.equal(await U.buscar(c), null);
  });
  await prueba("borrador y prerelease: nada", async () => {
    assert.equal(await U.buscar(mundo("windows", { rel: { draft: true } })), null);
    assert.equal(await U.buscar(mundo("windows", { rel: { prerelease: true } })), null);
  });
  await prueba("android: versionCode no mayor → nada", async () => {
    const c = mundo("android"); c.versionCode = 1040000; assert.equal(await U.buscar(c), null);
  });
  await prueba("sin manifiesto de esta plataforma → nada", async () => {
    assert.equal(await U.buscar(mundo("windows", { rel: { assets: [] } })), null);
  });
  await rechaza("etiqueta sin v", "windows", { rel: { tag_name: "1.4.0" } });
  await rechaza("etiqueta no SemVer", "windows", { rel: { tag_name: "v1.4" } });
  await rechaza("etiqueta del manifiesto distinta", "windows", { man: { tag: "v1.3.5" } });
  await rechaza("versión del manifiesto distinta", "windows", { man: { version: "1.3.5" } });
  await rechaza("otra plataforma", "windows", { man: { plataforma: "linux" } });
  await rechaza("otra arquitectura", "windows", { man: { arquitectura: "arm64" } });
  await rechaza("canal distinto", "windows", { man: { canal: "beta" } });
  await rechaza("tamaño distinto", "windows", { man: { tamano: 999 } });
  await rechaza("SHA mal formado (corto)", "windows", { man: { sha256: "abc" } });
  await rechaza("SHA mal formado (no hex)", "windows", { man: { sha256: "z".repeat(64) } });
  await rechaza("archivo que no está en la release", "windows", { man: { archivo: "DOCPDF-1.4.0-windows-x64-otro.exe" } });
  await rechaza("URL de otro sitio", "windows", { rel: { assets: [
    { name: "DOCPDF-1.4.0-windows-x64.exe", size: 1000, browser_download_url: "https://malo.example/DOCPDF-1.4.0-windows-x64.exe" },
    { name: "DOCPDF-windows-x64.json", size: 1, browser_download_url: D + "v1.4.0/DOCPDF-windows-x64.json" }] } });
  await rechaza("URL de otra etiqueta", "windows", { rel: { assets: [
    { name: "DOCPDF-1.4.0-windows-x64.exe", size: 1000, browser_download_url: D + "v9.9.9/DOCPDF-1.4.0-windows-x64.exe" },
    { name: "DOCPDF-windows-x64.json", size: 1, browser_download_url: D + "v1.4.0/DOCPDF-windows-x64.json" }] } });
  await prueba("extensión: solo avisa si hay zip", async () => {
    const c = { plataforma: "extension", instalada: "1.3.0", getText: async () => JSON.stringify({ tag_name: "v1.4.0", draft: false, prerelease: false, body: "x", assets: [{ name: "DOCPDF-1.4.0-extension.zip", size: 5, browser_download_url: D + "v1.4.0/DOCPDF-1.4.0-extension.zip" }] }) };
    const r = await U.buscar(c); assert.equal(r.version, "1.4.0"); assert.equal(r.archivo, "DOCPDF-1.4.0-extension.zip");
  });
  await prueba("notas recortadas a 8000", async () => {
    const r = await U.buscar(mundo("windows", { rel: { body: "x".repeat(20000) } })); assert.equal(r.notas.length, 8000);
  });

  /* ---- notas: Markdown sencillo con HTML escapado */
  await prueba("mdSeguro", () => {
    const h = U.mdSeguro("## Mejoras\n- **negrita** y `código`\n<script>alert(1)</script>\n- [x](javascript:1)");
    assert.ok(h.includes("<h4>Mejoras</h4>") && h.includes("<b>negrita</b>") && h.includes("<code>código</code>"));
    assert.ok(!h.includes("<script>") && h.includes("&lt;script&gt;")); assert.ok(!/<a /.test(h));
  });

  /* ---- instalar en escritorio (Linux de verdad, con curl y la shell) */
  const crear = () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "docpdf-upd-"));
    const srv = path.join(raiz, "srv", "v1.4.0"), prog = path.join(raiz, "programa");
    fs.mkdirSync(srv, { recursive: true }); fs.mkdirSync(prog);
    const exe = path.join(prog, "DOCPDF");
    fs.writeFileSync(exe, "#!/bin/sh\necho viejo\n", { mode: 0o755 });
    const nuevo = "#!/bin/sh\necho nuevo > \"$(dirname \"$0\")/marca.txt\"\necho \"$@\" >> \"$(dirname \"$0\")/marca.txt\"\n";
    const archivo = "DOCPDF-1.4.0-linux-x86_64";
    fs.writeFileSync(path.join(srv, archivo), nuevo);
    const buf = Buffer.from(nuevo);
    const datos = { version: "1.4.0", archivo, url: "file://" + srv + "/" + archivo, tamano: buf.length, sha256: crypto.createHash("sha256").update(buf).digest("hex") };
    let salio = false;
    const io = {
      os: "linux", pid: 4242, descargas: "file://" + raiz + "/srv/",
      exec: (c, bg) => new Promise((res) => { if (bg) { cp.spawn("sh", ["-c", c], { detached: true, stdio: "ignore" }).unref(); return res({ exitCode: 0 }); }
        cp.exec(c, (e, so, se) => res({ exitCode: e ? (e.code || 1) : 0, stdOut: so, stdErr: se })); }),
      size: async (p) => fs.statSync(p).size, readBinary: async (p) => { const b = fs.readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); },
      exePath: async () => exe, sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 30))), exit: async () => { salio = true; }
    };
    return { raiz, prog, exe, datos, io, salio: () => salio };
  };
  await prueba("instalar: sustituye el ejecutable, lo relanza y limpia", async () => {
    const t = crear(), log = [];
    await U.instalarEscritorio(t.datos, t.io, (x) => log.push(x));
    assert.equal(fs.readFileSync(t.exe, "utf8").includes("nuevo"), true);
    assert.ok(fs.statSync(t.exe).mode & 0o100, "ejecutable");
    assert.deepEqual(fs.readdirSync(t.prog).filter((f) => /nueva/.test(f)), []);
    for (let i = 0; i < 50 && !fs.existsSync(path.join(t.prog, "marca.txt")); i++) await new Promise((r) => setTimeout(r, 100));
    assert.match(fs.readFileSync(path.join(t.prog, "marca.txt"), "utf8"), /nuevo\n--esperar 4242/);
    assert.ok(t.salio()); assert.ok(log.some((x) => /Comprobando/.test(x)) && log.some((x) => /Reiniciando/.test(x)));
  });
  await prueba("instalar: SHA distinto → no toca el ejecutable y borra lo descargado", async () => {
    const t = crear(); t.datos.sha256 = "b".repeat(64);
    await assert.rejects(U.instalarEscritorio(t.datos, t.io, () => {}), /SHA-256/);
    assert.ok(fs.readFileSync(t.exe, "utf8").includes("viejo")); assert.deepEqual(fs.readdirSync(t.prog), ["DOCPDF"]); assert.equal(t.salio(), false);
  });
  await prueba("instalar: tamaño distinto → rechaza", async () => {
    const t = crear(); t.datos.tamano += 1;
    await assert.rejects(U.instalarEscritorio(t.datos, t.io, () => {}), /incompleta/);
    assert.ok(fs.readFileSync(t.exe, "utf8").includes("viejo")); assert.deepEqual(fs.readdirSync(t.prog), ["DOCPDF"]);
  });
  await prueba("instalar: descarga que falla → error y limpio", async () => {
    const t = crear();
    fs.unlinkSync(path.join(t.raiz, "srv", "v1.4.0", "DOCPDF-1.4.0-linux-x86_64"));
    await assert.rejects(U.instalarEscritorio(t.datos, t.io, () => {}), /no se pudo descargar/);
    assert.deepEqual(fs.readdirSync(t.prog), ["DOCPDF"]);
  });
  await prueba("instalar: URL o archivo fuera de lo permitido", async () => {
    let t = crear(); t.datos.url = "https://malo.example/DOCPDF-1.4.0-linux-x86_64"; await assert.rejects(U.instalarEscritorio(t.datos, t.io, () => {}), /no válidos/);
    t = crear(); t.datos.archivo = "../../etc/passwd"; await assert.rejects(U.instalarEscritorio(t.datos, t.io, () => {}), /no válidos/);
    t = crear(); t.datos.sha256 = "xyz"; await assert.rejects(U.instalarEscritorio(t.datos, t.io, () => {}), /no válidos/);
  });
  await prueba("instalar: ruta del programa con caracteres peligrosos", async () => {
    const t = crear(); t.io.exePath = async () => '/tmp/a"; echo x; "/DOCPDF'; await assert.rejects(U.instalarEscritorio(t.datos, t.io, () => {}), /esta ruta/);
    assert.ok(!U.SEGURA.test("/tmp/$(x)/DOCPDF")); assert.ok(U.SEGURA.test("/home/david/Mis programas/DOCPDF")); assert.ok(U.SEGURA.test("C:\\Users\\David\\Mis programas\\DOCPDF.exe"));
    assert.ok(!U.SEGURA.test("C:\\a&calc\\DOCPDF.exe"));
  });

  /* ---- Windows: orden de las órdenes y vuelta atrás si falla (sin Windows real) */
  await prueba("windows: renombra a .old, escribe el nuevo y deshace si falla", async () => {
    const t = crear(), cmds = [];
    const exe = "C:\\Users\\David\\Programas\\DOCPDF.exe";
    const bin = fs.readFileSync(path.join(t.raiz, "srv", "v1.4.0", "DOCPDF-1.4.0-linux-x86_64"));
    const win = (falla) => Object.assign({}, t.io, {
      os: "windows", exePath: async () => exe,
      exec: async (c) => { cmds.push(c); return { exitCode: falla && /\.old" >nul &&/.test(c) ? 1 : 0, stdErr: "denegado" }; },
      size: async () => t.datos.tamano, readBinary: async () => bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)
    });
    const d = Object.assign({}, t.datos, { archivo: "DOCPDF-1.4.0-windows-x64.exe", url: t.io.descargas + "v1.4.0/DOCPDF-1.4.0-windows-x64.exe" });
    await U.instalarEscritorio(d, win(false), () => {});
    assert.ok(cmds.some((c) => c.startsWith("cmd.exe /d /s /c") && /curl /.test(c)));
    assert.ok(cmds.some((c) => c.includes('move /Y "' + exe + '" "' + exe + '.old"') && c.includes('DOCPDF-nueva.tmp" "' + exe + '"')));
    assert.ok(cmds.some((c) => c.includes('start "" "' + exe + '" --esperar 4242')));
    cmds.length = 0;
    await assert.rejects(U.instalarEscritorio(d, win(true), () => {}), /no se pudo sustituir/);
    assert.ok(cmds.some((c) => c.includes('if not exist "' + exe + '" move /Y "' + exe + '.old" "' + exe + '"')), "debe deshacer");
  });

  console.log("OK:", n, "pruebas de actualización");
})();
