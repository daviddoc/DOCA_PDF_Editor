/* notas-app.js — une DOCPDF con el formato común de notas (docnotas.js): identificadores, estructura del PDF,
 * ventana «Exportar notas» y actualización automática del archivo «documento.pdf.notas.md» al guardar el PDF.
 * Dónde se puede escribir junto al PDF: escritorio (NOTAS_IO, lo pone exe.html) y Chrome/Edge con una carpeta elegida una vez. */
(function () {
  "use strict";
  const t = (s) => (window.I18N && I18N.t ? I18N.t(s) : s), tf = (s, o) => Object.entries(o).reduce((a, [k, v]) => a.split("{" + k + "}").join(String(v)), t(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const D = DOCNOTAS, AUTO = "docpdf.notas.auto", SUF = ".notas.md";
  const auto = () => { try { return localStorage.getItem(AUTO) !== "0"; } catch (e) { return true; } };
  /* Por documento: ruta (escritorio); vistas: id → {m, rec} de lo que tenía el PDF, para saber qué se ha borrado; antes: recuerdos de antes de
   * un combinado que todavía no se ha escrito en el archivo; traidas: las que han llegado del archivo en esta sesión. */
  const estado = () => window.DOC_NOTAS || (window.DOC_NOTAS = { ruta: "", vistas: new Map(), lista: false, antes: new Map(), traidas: new Set() });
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

  const junta = (ti, no) => (ti ? ti + (no ? "\n" + no : "") : no || ""), limpio = (c) => String(c || "").replace(/\r\n?/g, "\n").trim();
  const deB = (b) => (b ? { h: b.h || 0, cat: b.c || 0, titulo: b.t || "", nota: b.n || "", repaso: b.r || "", padre: b.p || "", cita: b.q, m: b.m || "" } : undefined);
  const recuerdo = (it) => { const e = estado(); return e.antes.has(it.id) ? e.antes.get(it.id) : deB(it.meta && it.meta.b); };
  /** Título y nota: si el texto es el que se dejó al combinar, el mismo reparto de entonces. */
  function valores(it, rec) {
    const c = limpio(it.contents), p = partes(it);
    if (rec && limpio(junta(rec.titulo, rec.nota)) === c) return { ...p, titulo: rec.titulo, nota: rec.nota };
    if (it.text && rec && rec.titulo && c.split("\n")[0].trim() === rec.titulo) return { ...p, titulo: rec.titulo, nota: c.slice(c.indexOf("\n") + 1 || c.length).trim() };
    return p;
  }

  async function datos(list, fuente, quitadas) {
    const L = conId(list), est = await estructura(), secciones = est.L.slice(), notas = [], X = XSTUDY, categorias = {};
    for (const it of L) {
      const m = it.meta || {}, rec = recuerdo(it), p = valores(it, rec), base = { rec, id: it.id, ancla: ancla(it), etiqueta: `p. ${it.page + 1}`, y: it.rect[1], o: "docpdf", m: it.mNueva || sello(it.date) };
      if (m.h) { secciones.push({ ...base, manual: true, nivel: m.h, titulo: p.cita || p.titulo || base.etiqueta, nota: limpio(it.contents), repaso: m.r || "", padre: m.p || "", y: it.rect[1] - 5 }); continue; }
      const k = X.kOf(it);
      notas.push({ ...base, ...p, cat: k >= 0 && k < X.NC ? X.COLORS[k].n : 0, repaso: m.r || "", padre: m.p || "" });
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
    try { for (const [id, d, rec] of await call("xNotesIds")) if (!e.vistas.has(id)) e.vistas.set(id, { m: sello(d), rec }); } catch (x) {}
  }
  function quitadas(list) {
    const L = new Map(conId(list).map((x) => [x.id, x])), q = new Map(), crudas = new Map(list.map((x) => [x.page + "/" + x.index, x]));
    for (const [id, v] of estado().vistas) {
      const x = L.get(id);
      if (!x) q.set(id, D.despues(Date.now(), v.m));
      else if (v.rec && !(x.meta && x.meta.b)) {                            // borrada y vuelta a marcar: es otra, posterior al borrado
        const d = D.despues(0, v.m); q.set(id, d);
        if (!(sello(x.date) > d)) crudas.get(x.page + "/" + x.index).mNueva = D.despues(0, d);
      }
    }
    return q;
  }
  const ver = (list) => { const e = estado(); e.vistas = new Map(conId(list).map((x) => [x.id, { m: sello(x.date), rec: !!(x.meta && x.meta.b) }])); };
  /** Deshacer puede hacer desaparecer lo que llegó del archivo: eso no es borrarlo. */
  async function trasDeshacer() {
    const e = estado(); if (!e.traidas.size) return;
    try { const hay = new Set((await call("xNotesIds")).map((x) => x[0])); for (const id of e.traidas) if (!hay.has(id)) e.vistas.delete(id); } catch (x) {}
  }
  { const llama = window.call; window.call = function (op) { const p = llama.apply(this, arguments); return op === "undo" || op === "redo" ? p.then(async (r) => { await trasDeshacer(); return r; }) : p; }; }

  /* ---------------------------------------------------------------- dejar el PDF igual que el resultado */
  const aB = (rec, q) => ({ h: rec.h, c: rec.cat, t: rec.titulo, n: rec.nota, r: rec.repaso, p: rec.padre, ...(q === undefined ? {} : { q }), m: rec.m });
  const colorDe = (h, cat, libre) => { const X = XSTUDY, c = h ? X.ALL[X.NC - 1 + h] : X.ALL[cat ? cat - 1 : X.NC - 1]; return libre ? X.tint(c.rgb) : c.rgb; };
  /** «escrito»: el resultado ya está en el archivo, o se escribirá en cuanto se guarde el PDF. Si no, el recuerdo es lo que tiene el archivo. */
  async function aplicar(doc, list, escrito) {
    const cambios = doc.cambios, e = estado(), X = XSTUDY, L = conId(list), porId = new Map(L.map((x) => [x.id, x])), cambia = [], crea = [], quita = [], n = { nuevas: 0, cambiadas: 0, quitadas: 0 };
    for (const c of cambios.notas) {
      const it = porId.get(c.antes); if (!it) continue;
      const m = it.meta || {}, k = X.kOf(it), cat = k >= 0 && k < X.NC ? X.COLORS[k].n : 0, h = m.h || 0, texto = c.h ? limpio(it.contents) : junta(c.titulo, c.nota);
      const pinta = h !== c.h || (!c.h && cat !== c.cat), otroTexto = limpio(texto) !== limpio(it.contents), visible = pinta || otroTexto || (m.r || "") !== c.repaso || (m.p || "") !== c.padre;
      if (escrito) e.antes.set(c.id, c.arch);
      cambia.push({ page: it.page, index: it.index, visible, color: pinta ? colorDe(c.h, c.cat, it.type === "FreeText") : undefined, contents: otroTexto ? texto : undefined, m: D.fecha(c.m) || undefined,
        meta: { id: c.id, ...(escrito ? { b: aB(c.rec, c.rec.cita) } : c.arch ? { b: aB(c.arch, c.arch.cita) } : {}), ...(pinta ? { h: c.h || null, c: c.h ? null : c.cat } : {}), ...((m.r || "") !== c.repaso ? { r: c.repaso } : {}), ...((m.p || "") !== c.padre ? { p: c.padre } : {}) } });
      if (visible) n.cambiadas++;
    }
    for (const id of cambios.quitar) { const it = porId.get(id); if (it) { quita.push({ page: it.page, index: it.index }); e.vistas.delete(id); n.quitadas++; } }
    const fila = new Map();
    const altura = (c, page) => {                                            // una nota suelta va debajo de la anterior de su página, o de su encabezado: así no cambia de sección
      const k = doc.notas.findIndex((x) => x.id === c.id), x = doc.notas[k], s = x && doc.secciones[x.sec];
      for (let j = k - 1; j >= 0; j--) { const a = porId.get(doc.notas[j].id); if (a && a.page === page) return a.rect[3] + 2; }
      return s && s.y != null && s.ancla === `page=${page + 1}` ? s.y + 24 : 24;
    };
    for (const c of cambios.nuevas) {                                        // lo que solo está en el archivo: se busca su cita, o se pone la nota junto a la que la sostiene
      const pag = /^page=(\d+)/.exec(c.ancla), page = pag ? +pag[1] - 1 : -1, P = S.doc.pages[page];
      if (!P || /rect=/.test(c.ancla) || (!c.cita && !c.titulo && !c.nota)) continue;
      const pa = porId.get(c.padre), junto = pa && pa.page === page, clave = junto ? pa.id : "m" + page, i = fila.get(clave) || 0; if (!c.cita) fila.set(clave, i + 1);
      crea.push({ page, cita: c.cita || "", x: junto ? Math.max(4, Math.min(P.w - 24, pa.rect[2] + 4)) : P.w - 28, y: Math.min(P.h - 24, (junto ? pa.rect[1] : altura(c, page)) + 22 * i), contents: junta(c.titulo, c.nota), color: colorDe(c.h, c.cat), m: D.fecha(c.m) || undefined,
        meta: { id: c.id, b: aB(c), ...(c.h ? { h: c.h } : { c: c.cat }), ...(c.repaso ? { r: c.repaso } : {}), ...(c.padre ? { p: c.padre } : {}) } });
      if (escrito) e.antes.set(c.id, { ...c, cita: undefined });
    }
    if (!cambia.length && !crea.length && !quita.length) return n;
    const r = await call("xNotesApply", { cambia, crea, quita });
    n.nuevas = r.hechas.length; r.hechas.forEach((id) => e.traidas.add(id));
    if (r.paginas.length) { const d = S.dirty; applyInfo(r.info); if (!(n.nuevas || n.cambiadas || n.quitadas)) S.dirty = d; }
    return n;
  }
  const cuenta = (n) => [["{n} new", n.nuevas], ["{n} changed", n.cambiadas], ["{n} removed", n.quitadas]].filter((x) => x[1]).map((x) => tf(x[0], { n: x[1] })).join(", ");
  const viejas = (k) => (k ? " · " + tf("{n} left as they were: the file was older", { n: k }) : "");

  /** Dónde están las notas de este documento, sin preguntar nada; «pide»: se puede pedir permiso (al guardar). */
  async function destino(h, pide) {
    const e = estado();
    if (window.NOTAS_IO) return e.ruta ? { dst: NOTAS_IO.junto(e.ruta), fuente: NOTAS_IO.nombre(e.ruta), clave: e.ruta } : null;
    h = h || (window.FILES && FILES.handle);
    if (!fsa() || !h) return null;
    const c = await miCarpeta();
    if (!c || (!pide && (await c.queryPermission({ mode: "readwrite" })) !== "granted")) return null;
    const dst = await junto(h);
    return dst && { dst, fuente: h.name, clave: dst.nombre };
  }
  /** Al abrir: lo que se haya escrito en otras aplicaciones llega al PDF. El archivo no se toca hasta guardar. */
  let trayendo = null;
  async function traer() {
    const e = estado();
    if (!auto() || !S.doc || S.dirty) return;
    let d = null;
    try {
      d = await destino(); if (!d) return ofrece();
      const prev = await d.dst.leer(); if (!prev || !prev.trim()) return;
      const list = await call("xAnnotList"), doc = D.combinar(D.leer(prev), await datos(list, d.fuente, quitadas(list)));
      if (estado() !== e || S.dirty || document.querySelector(".x-dlg")) return;      // mientras tanto se ha cambiado de documento o se ha empezado a editar
      const n = await aplicar(doc, list, false), k = cuenta(n);
      ver(await call("xAnnotList"));
      if (k) toast(tf("Brought from “{n}”: {k}. Save the PDF to keep them in it.", { n: d.dst.nombre, k }), false, 7000);
    } catch (x) { if (x.code) falla(x, d && d.dst.nombre); else console.warn("notas", x); }
  }

  const quitaBarra = () => document.getElementById("notasBar")?.remove();
  /** Navegador: la carpeta existe, pero hay que volver a dar permiso (o no se ha elegido nunca). El permiso solo se puede pedir con un clic. */
  async function ofrece() {
    quitaBarra();
    const h = window.FILES && FILES.handle, e = estado();
    if (!fsa() || !h) return;
    const c = await miCarpeta();
    let m = "";
    if (c) { let dentro = true; try { dentro = !!(await c.resolve(h)); } catch (x) {} if (dentro && (await c.queryPermission({ mode: "readwrite" })) !== "granted") m = tf("This PDF may have notes in the folder “{n}”. The browser needs your permission to read them.", { n: c.name }); }
    else if (e.vistas.size) m = t("This PDF has notes from DOCPDF. Choose its folder once and they will be kept up to date by themselves.");
    if (!m || estado() !== e) return;
    const b = document.createElement("div"); b.id = "notasBar"; b.setAttribute("role", "status");
    b.innerHTML = `<span>${esc(m)}</span><button class="primary nb-si">${esc(c ? t("Bring notes") : t("Choose the folder…"))}</button><button class="nb-x" aria-label="${esc(t("Close"))}">×</button>`;
    b.querySelector(".nb-x").onclick = quitaBarra;
    b.querySelector(".nb-si").onclick = async () => { quitaBarra(); if (!c && !(await eligeCarpeta())) return; traerAhora(); };
    document.body.append(b);
  }
  async function eligeCarpeta() {
    try { const c = await window.showDirectoryPicker({ mode: "readwrite" }); carpeta = c; await idb("readwrite", (s) => s.put(c, "carpeta")); return c; } catch (x) { if (x.name !== "AbortError") falla(x); return null; }
  }
  const eligeArchivo = () => new Promise((res) => { const i = document.createElement("input"); i.type = "file"; i.accept = ".md,text/markdown,text/plain"; i.hidden = true; document.body.append(i);
    i.onchange = () => { const f = i.files[0] || null; i.remove(); res(f); }; i.addEventListener("cancel", () => { i.remove(); res(null); }); i.click(); });
  /** Botón «Traer notas»: del archivo que está junto al PDF o, si no se llega a él, del que se elija. */
  async function traerAhora() {
    if (!S.doc) return;
    quitaBarra(); await iniciar();
    const e = estado();
    let n = nombrePdf() + SUF, prev = null, d = null;
    try { d = await destino(null, true); if (d) { n = d.dst.nombre; prev = await d.dst.leer(); } } catch (x) { console.warn("notas", x); }
    try {
      if (prev == null || !prev.trim()) { toast(tf("“{n}” is not next to the PDF. Choose the notes file.", { n }), false, 6000); const f = await eligeArchivo(); if (!f) return; n = f.name; prev = await f.text(); }
      let k = "", viejo = 0;
      await busy(async () => {
        const list = await call("xAnnotList"), doc = D.combinar(D.leer(prev), await datos(list, d ? d.fuente : nombrePdf(), quitadas(list)));
        if (estado() !== e) return;
        k = cuenta(await aplicar(doc, list, false)); viejo = doc.cambios.antiguas; ver(await call("xAnnotList"));
      });
      toast((k ? tf("Brought from “{n}”: {k}. Save the PDF to keep them in it.", { n, k }) : tf("The notes are up to date: there is nothing new in “{n}”", { n })) + viejas(viejo), false, 7000);
    } catch (x) { falla(x, n); }
  }

  /** Justo antes de guardar el PDF: se combina con el archivo de notas, para que los dos queden igual, y cada anotación guarda su identificador y su recuerdo. */
  let ultima = null;
  async function sellar(h) {
    ultima = null;
    const e = estado();
    try {
      if (trayendo) await trayendo;
      await iniciar();
      let list = await call("xAnnotList");
      const faltan = conId(list).filter((x) => x.nuevo);
      if (faltan.length) { await call("xNotesStamp", faltan.map((x) => ({ page: x.page, index: x.index, id: x.id }))); list = await call("xAnnotList"); }
      const u = { e, list };
      if (auto()) try {
        const d = await destino(h, true);
        if (d) {
          let prev = await d.dst.leer(); if (prev != null && !prev.trim()) prev = null;
          if (prev != null || list.length) {
            const doc = D.combinar(prev == null ? null : D.leer(prev), await datos(list, d.fuente, quitadas(list)));
            await aplicar(doc, list, true);
            Object.assign(u, { clave: d.clave, prev, md: D.escribir(doc), list: await call("xAnnotList") });
          }
        }
      } catch (x) { console.warn("notas", x); }                              // se vuelve a intentar, y se avisa, después de guardar el PDF
      ultima = u;
    } catch (x) { console.warn("notas", x); }
  }

  /* ---------------------------------------------------------------- escribir en un destino {nombre, leer(), escribir(texto)} */
  const porque = (e) => (e.code === "FORMATO" ? t("it is not a notes file of this format") : e.code === "VERSION" ? t("it was written by a newer version") : (e && (e.message || e.code)) || String(e));
  async function texto(previo, list, fuente) {
    const doc = D.combinar(previo ? D.leer(previo) : null, await datos(list, fuente, quitadas(list)));
    return { doc, md: D.escribir(doc) };
  }
  const hecho = (list) => { estado().antes.clear(); ver(list); };
  async function actualizar(dst, list, fuente, semilla) {
    let prev = await dst.leer();
    if (prev != null && !prev.trim()) prev = null;
    if (prev == null && !list.length) return { r: "nada", k: "", antiguas: 0 };
    const x = await texto(prev == null ? semilla : prev, list, fuente), igual = prev != null && D.iguales(prev, x.md);
    if (!igual) await dst.escribir(x.md);
    const n = await aplicar(x.doc, list, true);
    hecho(await call("xAnnotList"));
    return { r: igual ? "igual" : "escrito", k: cuenta(n), antiguas: x.doc.cambios.antiguas };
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
    if (!auto() || !u || u.e !== e) return;
    let dst = null;
    try {
      const d = await destino(typeof h === "string" ? null : h, true);
      if (!d) return;
      dst = d.dst;
      if (u.md && u.clave === d.clave) {
        let ahora = await dst.leer(); if (ahora != null && !ahora.trim()) ahora = null;
        if (ahora === u.prev) {                                             // nadie lo ha tocado mientras se guardaba el PDF
          const igual = ahora != null && D.iguales(ahora, u.md);
          if (!igual) await dst.escribir(u.md);
          hecho(u.list);
          return avisa(igual ? "igual" : "escrito", dst.nombre);
        }
      }
      let semilla = null;
      if (typeof h === "string" && antes && antes !== h) { try { const s = await NOTAS_IO.junto(antes).leer(); if (s && s.trim()) { D.leer(s); semilla = s; } } catch (x) {} }        // «Guardar como»: las notas del original pasan a la copia
      avisa((await actualizar(dst, await call("xAnnotList"), d.fuente, semilla)).r, dst.nombre);
    } catch (x) { falla(x, dst && dst.nombre); }
  }

  /* ---------------------------------------------------------------- ventana «Exportar notas» */
  async function exportar() {
    if (!S.doc) return;
    await iniciar();
    let list = [];
    await busy(async () => { list = await call("xAnnotList"); });
    const nom = nombrePdf(), n = nom + SUF, e = estado(), h = window.FILES && FILES.handle;
    let dst = null;
    if (window.NOTAS_IO) { if (e.ruta) dst = NOTAS_IO.junto(e.ruta); } else { try { const c = await miCarpeta(); if (c && h && (await c.queryPermission({ mode: "readwrite" })) === "granted") dst = await junto(h); } catch (x) {} }
    const chk = `<label class="check"><input type="checkbox" name="auto" ${auto() ? "checked" : ""}> ${esc(t("Update the notes file when I save the PDF"))}</label>`;
    const info = () => (window.NOTAS_IO ? `<p class="small">${esc(dst ? tf("It is written next to the PDF: {n}", { n: dst.nombre }) : t("Open the PDF from the disk or save it once, and its notes will be written next to it."))}</p>${chk}`
      : fsa() ? `<p class="small">${esc(carpeta ? tf("Folder: {n}", { n: carpeta.name }) + (h && !dst ? " · " + t("This PDF is not in that folder.") : "") : t("Choose the folder where your PDFs are, just once. The notes of every PDF in it, or in its subfolders, will be written next to it."))}</p><p><button type="button" class="nf-dir">${esc(t("Choose the folder…"))}</button></p>${chk}`
      : `<p class="small">${esc(t("Here the app cannot write next to the PDF. If it already has a notes file, choose it and nothing in it will be lost."))}</p><input type="file" class="nf-file" accept=".md,text/markdown,text/plain">`);
    if (!list.length && !dst && window.NOTAS_IO) return toast(t("This PDF has no notes yet"), true, 6000);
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
      if (!(await eligeCarpeta())) return;
      quitaBarra();
      try { dst = h ? await junto(h) : null; box.innerHTML = info(); if (dst && (await dst.leer())) { document.querySelector("#notasDlg .td-cancel").click(); traerAhora(); } } catch (x) { falla(x); }      // ya hay notas junto al PDF: se traen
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
      if (dst) { nombre = dst.nombre; let q; await busy(async () => { q = await actualizar(dst, list, fuente); }); return toast(tf("Notes written in “{n}”", { n: nombre }) + viejas(q.antiguas)); }
      const r = await texto(previo && previo.trim() ? previo : null, list, fuente);
      await TOOLS.saveOut(new TextEncoder().encode(r.md), n);
      const c = await aplicar(r.doc, list, true), k = cuenta(c);
      hecho(await call("xAnnotList"));
      if (archivo && (k || r.doc.cambios.antiguas)) toast((k ? tf("Brought from “{n}”: {k}. Save the PDF to keep them in it.", { n: archivo.name, k }) : archivo.name) + viejas(r.doc.cambios.antiguas), false, 8000);
    } catch (x) { if (archivo) nombre = archivo.name; falla(x, nombre); }
  }

  // al abrir un documento se anotan las que ya tenía, para saber después cuáles se han borrado
  let t0 = 0;
  new MutationObserver(() => { clearTimeout(t0); t0 = setTimeout(() => { const e = estado(); if (e.lista) return; quitaBarra(); trayendo = iniciar().then(traer).finally(() => { trayendo = null; }); }, 1200); }).observe(document.getElementById("pages"), { childList: true });
  document.body.addEventListener("toolchange", () => document.body.classList.toggle("nota-tool", S.tool === "note" || S.tool === "mtext"));
  window.NOTAS = { conId, arbol, datos, sellar, guardado, exportar, iniciar, traerAhora };
})();
