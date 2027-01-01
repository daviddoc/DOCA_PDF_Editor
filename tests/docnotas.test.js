// Pruebas del formato común de anotaciones: node tests/docnotas.test.js
const fs = require("fs"), path = require("path"), A = require("assert"), crypto = require("crypto");
const D = require("../src/docnotas.js");
let n = 0; const ok = (t, f) => { try { f(); n++; } catch (e) { console.error("FALLA:", t); throw e; } };
const spec = fs.readFileSync(path.join(__dirname, "../docs/DOCNOTAS.md"), "utf8");
const ej = [...spec.matchAll(/```markdown\n([\s\S]*?)```/g)].map((m) => m[1]);
const nota = (o) => ({ ancla: "page=1", etiqueta: "p. 1", cat: 1, titulo: "", cita: "", nota: "", o: "docpdf", m: "20270101T100000Z", y: 100, ...o });
const datos = (notas, o = {}) => ({ tipo: "pdf", titulo: "Doc", fuente: "Doc.pdf", app: "DOCPDF", estructura: "inferida", secciones: [], notas, ahora: "2027-01-02T00:00:00Z", ...o });
const hazlo = (prev, d) => D.escribir(D.combinar(prev && D.leer(prev), d));
const M2 = "20270101T120000Z", M3 = "20270101T140000Z";

ok("sha256", () => { for (const s of ["", "abc", "ñandú “x” 🟡", "a".repeat(55), "a".repeat(56), "a".repeat(64), "é".repeat(500)]) A.equal(D.sha256(s), crypto.createHash("sha256").update(s).digest("hex")); });
ok("hay cuatro ejemplos", () => A.equal(ej.length, 4));
ej.forEach((t, i) => ok("ejemplo " + i + " ida y vuelta byte a byte", () => A.equal(D.escribir(D.leer(t)), t)));
ej.forEach((t, i) => ok("ejemplo " + i + " identificadores", () => { for (const x of D.leer(t).notas) A.equal(x.id, D.idDe(x)); }));
ok("anidado del PDF", () => { const d = D.leer(ej[0]); A.equal(d.notas.length, 7); A.equal(d.notas.filter((x) => x.padre).length, 3); A.ok(/Relacionado con \[el tema/.test(d.notas.find((x) => x.cita.startsWith("El tamaño")).nota)); });
ok("caracteres raros", () => { const t = hazlo(null, datos([nota({ id: "aa", cita: 'Con * _ [x] <b> \\ `c` “dentro” y – guion', titulo: "T**x", nota: "uno\n\n- lista\n- [enlace](<Otro.pdf#page=3>)\n\n    código" })], { fuente: "100% (a) #1.pdf" })), d = D.leer(t);
  A.equal(d.notas.length, 1); A.equal(d.notas[0].cita, 'Con * _ [x] <b> \\ `c` “dentro” y – guion'); A.equal(d.notas[0].titulo, "T**x"); A.equal(d.notas[0].nota, "uno\n\n- lista\n- [enlace](<Otro.pdf#page=3>)\n\n    código"); A.ok(t.includes("(<100%25 (a) %231.pdf#page=1>)")); A.equal(D.escribir(d), t); });
ok("escrita a mano, sin id ni categoría", () => { const d = D.leer(ej[3] + "\n- [l. 50](<apuntes.txt#L50>) “algo”\n"); const x = d.notas[1]; A.equal(x.cat, 0); A.match(x.id, /^[0-9a-f]{8}$/); });
ok("CRLF y BOM", () => A.equal(D.escribir(D.leer("\uFEFF" + ej[0].replace(/\n/g, "\r\n"))), ej[0]));
ok("rechaza lo ajeno y lo futuro", () => { A.throws(() => D.leer("# Mis notas\n"), { code: "FORMATO" }); A.throws(() => D.leer(ej[0].replace("docnotas: 1", "docnotas: 2")), { code: "VERSION" }); });

const base = hazlo(null, datos([nota({ id: "a1", cita: "idea" }), nota({ id: "b2", cita: "otra", ancla: "page=2", etiqueta: "p. 2" })]));
ok("repetir no cambia nada", () => A.ok(D.iguales(base, hazlo(base, datos([nota({ id: "a1", cita: "idea" }), nota({ id: "b2", cita: "otra", ancla: "page=2", etiqueta: "p. 2" })], { ahora: "2030-01-01T00:00:00Z" })))));
const conHija = base.replace(/(- \[p\. 1\].*\n)/, `$1    Nota de DOCTextPlus.\n    - [p. 1](<Doc.pdf#page=1>) ⚪ **hija** <!-- id:cc o:doctextplus m:${M2} -->\n`);
ok("conserva lo de otra app y lo escrito a mano", () => { const d = D.leer(hazlo(conHija, datos([nota({ id: "a1", cita: "idea" }), nota({ id: "b2", cita: "otra", ancla: "page=2" })]))); A.equal(d.notas.find((x) => x.id === "cc").padre, "a1"); A.equal(d.notas[0].nota, "Nota de DOCTextPlus."); });
ok("gana la más reciente", () => { const d = D.leer(hazlo(base, datos([nota({ id: "a1", cita: "idea", cat: 3, nota: "nueva", m: M2 })]))); A.equal(d.notas[0].cat, 3); A.equal(d.notas[0].nota, "nueva"); const e = D.leer(hazlo(D.escribir(d), datos([nota({ id: "a1", cita: "idea", cat: 1, nota: "vieja" })]))); A.equal(e.notas[0].nota, "nueva"); });
ok("una copia antigua del PDF no borra nada", () => A.equal(D.leer(hazlo(conHija, datos([]))).notas.length, 3));
ok("borrado automático: cae la borrada y su hija sube", () => { const d = D.leer(hazlo(conHija, datos([nota({ id: "b2", cita: "otra", ancla: "page=2" })], { quitadas: new Map([["a1", "20270101T100000Z"]]) }))); A.deepEqual(d.notas.map((x) => x.id), ["cc", "b2"]); A.equal(d.notas[0].padre, null); });
ok("no borra lo que se editó después en otra app", () => { const t = base.replace("id:a1 o:docpdf m:20270101T100000Z", `id:a1 o:docpdf m:${M3}`); A.notEqual(t, base); A.equal(D.leer(hazlo(t, datos([], { quitadas: new Map([["a1", M2], ["b2", M2]]) }))).notas.map((x) => x.id).join(), "a1"); });
ok("ciclos y demasiada profundidad", () => { const d = D.leer(hazlo(null, datos([nota({ id: "a", padre: "b", cita: "a" }), nota({ id: "b", padre: "a", cita: "b" }), nota({ id: "c", padre: "b", cita: "c" }), nota({ id: "d", padre: "c", cita: "d" }), nota({ id: "e", padre: "d", cita: "e" })]))); A.equal(d.notas.length, 5); });
const S = (nivel, titulo, page, y, o) => ({ nivel, titulo, ancla: "page=" + page, y, ...o });
ok("solo secciones con notas y sus contenedoras", () => { const d = D.leer(hazlo(null, datos([nota({ id: "x", cita: "c", ancla: "page=5" })], { secciones: [S(1, "Uno", 1, 0), S(2, "1.1", 2, 0), S(1, "Dos", 4, 0), S(2, "2.1", 4, 300), S(2, "2.2", 6, 0)] }))); A.deepEqual(d.secciones.map((x) => x.titulo), ["Dos", "2.1"]); A.equal(d.notas[0].sec, 1); });
ok("misma página: cuenta la altura", () => { const d = D.leer(hazlo(null, datos([nota({ id: "x", cita: "antes", y: 50 }), nota({ id: "y", cita: "después", y: 400 })], { secciones: [S(1, "A", 1, 200)] }))); A.equal(d.notas[0].sec, -1); A.equal(d.notas[1].sec, 0); });
ok("encabezado manual sin notas y por encima del inferido", () => { const d = D.leer(hazlo(null, datos([], { secciones: [S(1, "3.2 Muestra", 1, 200), S(2, "3.2 Muestra", 1, 198, { manual: true, id: "h1" })] }))); A.equal(d.secciones.length, 1); A.equal(d.secciones[0].nivel, 2); A.ok(d.secciones[0].manual); });
ok("texto suelto y claves desconocidas se conservan", () => { const t = base.replace("---\n\n# Doc\n", "mia: 7\n---\n\n# Doc\n\nMi introducción.\n"); const r = hazlo(t, datos([nota({ id: "a1", cita: "idea" }), nota({ id: "b2", cita: "otra", ancla: "page=2" })])); A.ok(r.includes("Mi introducción.") && r.includes("\nmia: 7\n")); });
ok("vista por categoría", () => { const t = D.porCategoria(D.leer(ej[0])); A.ok(t.includes("## 🔵 Ejemplo (2)") && t.includes("↳ de: «El tamaño depende") && !t.includes("<!--")); });
console.log(`OK: ${n} pruebas del formato de notas`);
