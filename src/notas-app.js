/* notas-app.js — une DOCPDF con el formato común de notas (docnotas.js): identificadores, estructura del PDF,
 * ventana «Exportar notas» y actualización automática del archivo «documento.pdf.notas.md» al guardar el PDF.
 * Dónde se puede escribir junto al PDF: escritorio (NOTAS_IO, lo pone exe.html) y Chrome/Edge con una carpeta elegida una vez. */
(function () {
  "use strict";
  const t = (s) => (window.I18N && I18N.t ? I18N.t(s) : s), tf = (s, o) => Object.entries(o).reduce((a, [k, v]) => a.split("{" + k + "}").join(String(v)), t(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const D = DOCNOTAS, AUTO = "docpdf.notas.auto", SUF = ".notas.md";
  const auto = () => { try { return localStorage.getItem(AUTO) !== "0"; } catch (e) { return true; } };
  const estado = () => window.DOC_NOTAS || (window.DOC_NOTAS = { ruta: "", vistas: new Map(), lista: false });
  const nombrePdf = (n) => { n = n || (S.doc && S.doc.name) || "documento"; return /\.pdf$/i.test(n) ? n : n + ".pdf"; };
  const sello = (d) => (d ? D.sello(d) : undefined);

  /* ---------------------------------------------------------------- de la anotación del PDF a la del formato */
  function partes(it) {
    const c = (it.contents || "").replace(/\r\n?/g, "\n").trim();
    if (it.text) return { cita: D.plano(it.text), titulo: "", nota: c };
    const k = c.indexOf("\n"), una = k < 0 ? c : c.slice(0, k).trim();
    return una.length <= 80 ? { cita: "", titulo: una, nota: k < 0 ? "" : c.slice(k + 1).trim() } : { cita: "", titulo: "", nota: c };
  }
  const ancla = (it) => `page=${it.page + 1}` + (!it.text && /^(Square|Circle|Polygon)$/.test(it.type) ? `&rect=${it.rect.map(Math.round).join(",")}` : "");
  /** Añade «id» a cada anotación: el guardado dentro del PDF o, si no tiene, el calculado. Las páginas duplicadas no comparten. */
  function conId(list) {
    const us = new Set(), dup = new Set();
    for (const it of list) { const id = it.meta && it.meta.id; if (!id) continue; if (us.has(id)) dup.add(it); us.add(id); }
    return list.map((it) => {
      const m = it.meta || {};
      let id = dup.has(it) ? "" : m.id;
      if (!id) { const p = partes(it); id = D.idDe({ h: m.h, ancla: ancla(it), cita: m.h ? "" : p.cita, titulo: m.h ? p.cita || p.titulo : p.titulo }, us); us.add(id); }
      return { ...it, id, nuevo: id !== m.id };
    });
  }
  /** Para el panel: cada derivada detrás de la suya, con su nivel. */
  function arbol(list) {
    const ids = new Set(list.map((x) => x.id)), H = new Map(), out = [], ya = new Set();
    const padre = (x) => { const p = x.meta && x.meta.p; return p && p !== x.id && ids.has(p) ? p : null; };
    list.forEach((x) => { const p = padre(x); if (p) H.set(p, (H.get(p) || []).concat(x)); });
    const pon = (x, n) => { if (ya.has(x.id)) return; ya.add(x.id); out.push({ ...x, nivel: Math.min(2, n) }); (H.get(x.id) || []).forEach((c) => pon(c, n + 1)); };
    list.forEach((x) => padre(x) || pon(x, 0)); list.forEach((x) => pon(x, 0));
    return out;
  }

  /* ---------------------------------------------------------------- estructura: índice del PDF o, si no hay, el tamaño de letra */
  let cache = { k: "", v: null };
  async function estructura() {
    let ol = [];
    try { ol = await call("xOutline"); } catch (e) {}
    const k = JSON.stringify([S.doc.name, S.doc.pages.length, ol]);
    if (cache.k === k) return cache.v;
    const plana = [], baja = (L, n) => (L || []).forEach((x) => { if (x.page != null && D.plano(x.title)) plana.push({ nivel: Math.min(3, n), titulo: D.plano(x.title), page: x.page }); baja(x.down, n + 1); });
    baja(ol, 1);
    let heads = [];
    try { heads = await call("xHeadings", plana.length ? [...new Set(plana.map((x) => x.page))] : undefined); } catch (e) {}
    const N = (s) => D.plano(s).toLowerCase(), pon = (x, y) => ({ nivel: x.nivel, titulo: x.titulo, ancla: `page=${x.page + 1}`, y });
    const v = plana.length
      ? { tipo: "indice", L: plana.map((x) => { const h = heads.find((q) => q.page === x.page && (N(q.title).includes(N(x.titulo)) || N(x.titulo).includes(N(q.title)))); return pon(x, h ? h.y - 5 : undefined); }) }
      : { tipo: "inferida", L: heads.map((h) => pon({ nivel: h.level, titulo: D.plano(h.title), page: h.page }, h.y - 5)) };
    cache = { k, v };
    return v;
  }

  async function datos(list, fuente, quitadas) {
    const L = conId(list), est = await estructura(), secciones = est.L.slice(), notas = [], X = XSTUDY, categorias = {};
    for (const it of L) {
      const m = it.meta || {}, p = partes(it), base = { id: it.id, ancla: ancla(it), etiqueta: `p. ${it.page + 1}`, y: it.rect[1], o: "docpdf", m: sello(it.date) };
      if (m.h) { secciones.push({ ...base, manual: true, nivel: m.h, titulo: p.cita || p.titulo || base.etiqueta, y: it.rect[1] - 5 }); continue; }
      const k = X.kOf(it);
      notas.push({ ...base, ...p, cat: k >= 0 && k < X.NC ? X.COLORS[k].n : 0, repaso: m.r, padre: m.p === undefined ? undefined : m.p || null });
    }
    X.COLORS.forEach((c, k) => { if (X.custom(k)) categorias[c.n] = X.custom(k); });
    const nom = nombrePdf(fuente);
    return { tipo: "pdf", titulo: nom.replace(/\.pdf$/i, ""), fuente: nom, app: "DOCPDF", estructura: est.L.length ? est.tipo : secciones.length ? "manual" : undefined, secciones, notas, categorias, quitadas, ahora: Date.now() };
  }

  /* ---------------------------------------------------------------- borradas: las que se han visto en este documento y ya no están */
  async function iniciar() {
    const e = estado();
    if (e.lista || !S.doc) return;
    e.lista = true;
    try { for (const [id, d] of await call("xNotesIds")) if (!e.vistas.has(id)) e.vistas.set(id, sello(d)); } catch (x) {}
  }
  function quitadas(list) { const hay = new Set(conId(list).map((x) => x.id)), q = new Map(); for (const [id, m] of estado().vistas) if (!hay.has(id)) q.set(id, m); return q; }
  const ver = (list) => { const e = estado(); conId(list).forEach((x) => e.vistas.set(x.id, sello(x.date))); };
  /** Justo antes de guardar el PDF: cada anotación se queda con su identificador dentro del archivo. */
  let ultima = null;
  async function sellar() {
    ultima = null;
    try {
      await iniciar();
      const list = await call("xAnnotList"), faltan = conId(list).filter((x) => x.nuevo);
      if (faltan.length) { await call("xNotesStamp", faltan.map((x) => ({ page: x.page, index: x.index, id: x.id }))); faltan.forEach((x) => { const y = list.find((q) => q.page === x.page && q.index === x.index); y.meta = { ...(y.meta || {}), id: x.id }; }); }
      ultima = { doc: S.doc, list };
    } catch (e) { console.warn("notas", e); }
  }

  /* ---------------------------------------------------------------- combinar y escribir en un destino {nombre, leer(), escribir(texto)} */
  const porque = (e) => (e.code === "FORMATO" ? t("it is not a notes file of this format") : e.code === "VERSION" ? t("it was written by a newer version") : (e && (e.message || e.code)) || String(e));
  async function texto(previo, list, fuente) {
    const doc = D.combinar(previo ? D.leer(previo) : null, await datos(list, fuente, quitadas(list)));
    return { doc, md: D.escribir(doc) };
  }
  async function actualizar(dst, list, fuente, semilla) {
    let prev = await dst.leer();
    if (prev != null && !prev.trim()) prev = null;
    if (prev == null && !list.length) return "nada";
    const r = await texto(prev == null ? semilla : prev, list, fuente);
    ver(list);
    if (prev != null && D.iguales(prev, r.md)) return "igual";
    await dst.escribir(r.md);
    return "escrito";
  }

  /* carpeta elegida una vez (Chrome, Edge): se recuerda en IndexedDB */
  const fsa = () => !window.NOTAS_IO && typeof window.showDirectoryPicker === "function" && typeof window.showSaveFilePicker === "function";
  const idb = (modo, f) => new Promise((res) => { try { const q = indexedDB.open("docpdf-notas", 1); q.onupgradeneeded = () => q.result.createObjectStore("kv"); q.onerror = () => res(null);
    q.onsuccess = () => { const db = q.result, tx = db.transaction("kv", modo), r = f(tx.objectStore("kv")); tx.oncomplete = () => { db.close(); res(r.result); }; tx.onerror = tx.onabort = () => { db.close(); res(null); }; }; } catch (e) { res(null); } });
  let carpeta;
  const miCarpeta = async () => (carpeta === undefined ? (carpeta = (fsa() && (await idb("readonly", (s) => s.get("carpeta")))) || null) : carpeta);
  const permiso = async (h) => (await h.queryPermission({ mode: "readwrite" })) === "granted" || (await h.requestPermission({ mode: "readwrite" }).catch(() => "denied")) === "granted";
  const escribeEn = async (fh, s) => { const w = await fh.createWritable(); try { await w.write(s); await w.close(); } catch (e) { try { await w.abort(); } catch (x) {} throw e; } };
  const deHandle = (fh) => ({ nombre: fh.name, leer: async () => (await fh.getFile()).text(), escribir: (s) => escribeEn(fh, s) });
  async function junto(h) {
    const c = await miCarpeta();
    if (!c || !h) return null;
    if (!(await permiso(c))) throw new Error(t("the folder did not give permission"));
    const ruta = await c.resolve(h);
    if (!ruta) return null;
    let d = c;
    for (const p of ruta.slice(0, -1)) d = await d.getDirectoryHandle(p);
    const n = h.name + SUF;
    return { nombre: n, leer: async () => { try { return await (await (await d.getFileHandle(n)).getFile()).text(); } catch (e) { if (e.name === "NotFoundError") return null; throw e; } }, escribir: async (s) => escribeEn(await d.getFileHandle(n, { create: true }), s) };
  }

  const avisa = (r, n) => { if (r === "escrito") setTimeout(() => toast(tf("Notes up to date in “{n}”", { n })), 1300); };
  const falla = (e, n) => toast(e.code ? tf("“{n}” has not been touched: {why}", { n: n || SUF, why: porque(e) }) : tf("The notes could not be written: {why}", { why: porque(e) }), true, 8000);
  /** El PDF se acaba de guardar: h es su handle (navegador) o su ruta (escritorio). */
  async function guardado(h) {
    const u = ultima, e = estado(), antes = e.ruta; ultima = null;
    if (typeof h === "string") e.ruta = h;
    if (!auto() || !u || u.doc.name === undefined) return;
    let dst = null;
    try {
      if (typeof h === "string") {
        dst = NOTAS_IO.junto(h);
        let semilla = null;
        if (antes && antes !== h) { try { const s = await NOTAS_IO.junto(antes).leer(); if (s && s.trim()) { D.leer(s); semilla = s; } } catch (x) {} }        // «Guardar como»: las notas del original pasan a la copia
        avisa(await actualizar(dst, u.list, NOTAS_IO.nombre(h), semilla), dst.nombre);
      } else if (fsa() && (dst = await junto(h))) avisa(await actualizar(dst, u.list, h.name), dst.nombre);
    } catch (x) { falla(x, dst && dst.nombre); }
  }

  /* ---------------------------------------------------------------- ventana «Exportar notas» */
  async function exportar() {
    if (!S.doc) return;
    await iniciar();
    let list = [];
    await busy(async () => { list = await call("xAnnotList"); });
    if (!list.length) return toast(t("This PDF has no notes yet"), true, 6000);
    const nom = nombrePdf(), n = nom + SUF, e = estado(), h = window.FILES && FILES.handle;
    let dst = null;
    if (window.NOTAS_IO) { if (e.ruta) dst = NOTAS_IO.junto(e.ruta); } else { try { const c = await miCarpeta(); if (c && h && (await c.queryPermission({ mode: "readwrite" })) === "granted") dst = await junto(h); } catch (x) {} }
    const chk = `<label class="check"><input type="checkbox" name="auto" ${auto() ? "checked" : ""}> ${esc(t("Update the notes file when I save the PDF"))}</label>`;
    const info = () => (window.NOTAS_IO ? `<p class="small">${esc(dst ? tf("It is written next to the PDF: {n}", { n: dst.nombre }) : t("Open the PDF from the disk or save it once, and its notes will be written next to it."))}</p>${chk}`
      : fsa() ? `<p class="small">${esc(carpeta ? tf("Folder: {n}", { n: carpeta.name }) + (h && !dst ? " · " + t("This PDF is not in that folder.") : "") : t("Choose the folder where your PDFs are, just once. The notes of every PDF in it, or in its subfolders, will be written next to it."))}</p><p><button type="button" class="nf-dir">${esc(t("Choose the folder…"))}</button></p>${chk}`
      : `<p class="small">${esc(t("Here the app cannot write next to the PDF. If it already has a notes file, choose it and nothing in it will be lost."))}</p><input type="file" class="nf-file" accept=".md,text/markdown,text/plain">`);
    const v0 = TOOLS.ask("notasDlg", t("Export notes"), `
      <label class="opt"><input type="radio" name="by" value="notas" checked> <span><b>${esc(t("Notes file"))}</b> – ${esc(t("the common format of the DOC apps, in reading order"))}<br><code class="small">${esc(n)}</code></span></label>
      <label class="opt"><input type="radio" name="by" value="cat"> <span><b>${esc(t("By colour"))}</b> – ${esc(t("all the key ideas together, all the definitions together… (a copy to read, it is not imported back)"))}</span></label>
      <div class="nf-box">${info()}</div>
      <label class="check"><input type="checkbox" name="copy"> ${esc(t("Copy to the clipboard instead of saving a file"))}</label>`, t("Export"));
    const box = document.querySelector("#notasDlg .nf-box");
    let archivo = null;
    box.addEventListener("change", (ev) => { if (ev.target.classList.contains("nf-file")) archivo = ev.target.files[0] || null; });
    box.addEventListener("click", async (ev) => {
      if (!ev.target.closest(".nf-dir")) return;
      try { const c = await window.showDirectoryPicker({ mode: "readwrite" }); carpeta = c; await idb("readwrite", (s) => s.put(c, "carpeta")); dst = h ? await junto(h) : null; box.innerHTML = info(); } catch (x) { if (x.name !== "AbortError") falla(x); }
    });
    const v = await v0;
    if (!v) return;
    if (v.auto !== undefined) try { localStorage.setItem(AUTO, v.auto ? "1" : "0"); } catch (x) {}
    const fuente = window.NOTAS_IO && e.ruta ? NOTAS_IO.nombre(e.ruta) : nom;
    let nombre = n;
    try {
      const previo = archivo ? await archivo.text() : dst ? await dst.leer() : null;
      if (v.by === "cat" || v.copy) {
        const r = await texto(previo && previo.trim() ? previo : null, list, fuente), s = v.by === "cat" ? D.porCategoria(r.doc) : r.md;
        if (v.copy) return XTRA.copyOrShow(s, tf("Copied: {what}", { what: tf("{n} highlights and notes", { n: list.length }) }));
        return await TOOLS.saveOut(new TextEncoder().encode(s), nom + ".categorias.md");
      }
      if (!dst && window.NOTAS_IO) { dst = await NOTAS_IO.elegir(n); if (!dst) return; }
      if (!dst && fsa()) { try { dst = deHandle(await window.showSaveFilePicker({ suggestedName: n, types: [{ description: "Markdown", accept: { "text/markdown": [".md"] } }] })); } catch (x) { if (x.name === "AbortError") return; throw x; } }
      if (dst) { nombre = dst.nombre; await busy(() => actualizar(dst, list, fuente)); return toast(tf("Notes written in “{n}”", { n: nombre })); }
      const r = await texto(previo && previo.trim() ? previo : null, list, fuente);
      ver(list);
      await TOOLS.saveOut(new TextEncoder().encode(r.md), n);
    } catch (x) { if (archivo) nombre = archivo.name; falla(x, nombre); }
  }

  // al abrir un documento se anotan las que ya tenía, para saber después cuáles se han borrado
  let t0 = 0;
  new MutationObserver(() => { clearTimeout(t0); t0 = setTimeout(iniciar, 1200); }).observe(document.getElementById("pages"), { childList: true });
  document.body.addEventListener("toolchange", () => document.body.classList.toggle("nota-tool", S.tool === "note" || S.tool === "mtext"));
  window.NOTAS = { conId, arbol, datos, sellar, guardado, exportar, iniciar };
})();
