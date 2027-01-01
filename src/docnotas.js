/* docnotas.js — núcleo del formato común de anotaciones DOCNOTAS (versión 1).
 * Lee, escribe y combina archivos «documento.ext.notas.md». Sin dependencias y sin tocar la página:
 * lo usan DOCPDF y las pruebas (tests/docnotas.test.js). La especificación es docs/DOCNOTAS.md. */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.DOCNOTAS = make(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const SIMBOLOS = ["⚪", "🟡", "🟢", "🔴", "🔵", "🟠", "🟣", "⑦", "⑧"];
  const NOMBRES = { 1: "Idea clave", 2: "Definición", 3: "Duda", 4: "Ejemplo", 5: "Acción", 6: "Cita" };
  const META = ["id", "h", "repaso", "o", "m"], CAB = ["docnotas", "tipo", "titulo", "subtitulo", "fuente", "duracion", "estructura", "categorias", "app", "actualizado"];

  /* ---------------------------------------------------------------- SHA-256 (síncrono; también sin contexto seguro) */
  const K = [], H0 = [];
  (() => { let n = 2, c = 0; const fr = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
    while (c < 64) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) { if (c < 8) H0.push(fr(Math.pow(n, 1 / 2))); K.push(fr(Math.pow(n, 1 / 3))); c++; } n++; } })();
  function sha256(str) {
    const b = new TextEncoder().encode(str), L = ((b.length + 9 + 63) >> 6) << 6, u = new Uint8Array(L), dv = new DataView(u.buffer), H = H0.slice(), w = new Int32Array(64);
    u.set(b); u[b.length] = 128; dv.setUint32(L - 8, Math.floor(b.length / 536870912)); dv.setUint32(L - 4, (b.length << 3) >>> 0);
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < L; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getInt32(o + i * 4);
      for (let i = 16; i < 64; i++) { const a = w[i - 15], c = w[i - 2]; w[i] = (w[i - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[i - 7] + (r(c, 17) ^ r(c, 19) ^ (c >>> 10))) | 0; }
      let [a, B, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & B) ^ (a & c) ^ (B & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = B; B = a; a = (t1 + t2) | 0;
      }
      [a, B, c, d, e, f, g, h].forEach((v, i) => (H[i] = (H[i] + v) | 0));
    }
    return H.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }

  /* ---------------------------------------------------------------- piezas */
  const plano = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const esc = (s) => plano(s).replace(/[\\*_[\]<>`]/g, "\\$&");
  const des = (s) => String(s || "").replace(/\\([\\*_[\]<>`])/g, "$1");
  const nombreUrl = (s) => String(s).replace(/[%#<>]/g, (c) => ({ "%": "%25", "#": "%23", "<": "%3C", ">": "%3E" })[c]);
  const ymd = (d) => new Date(d).toISOString().replace(/\.\d+Z$/, "Z");
  const sello = (d) => ymd(d).replace(/[-:]/g, "");
  const anclaPrincipal = (a) => (/rect=/.test(a) ? a : /^xp=/.test(a) ? a.split(",")[0] : a.replace(/^(t=\d+),.*$/, "$1").replace(/^(L\d+)-L\d+$/, "$1"));
  const claseDe = (n) => (n.h ? "h" : n.cita ? "cita" : /rect=/.test(n.ancla) ? "region" : "nota");
  function idDe(n, usados) {
    const base = sha256(`${claseDe(n)}|${anclaPrincipal(n.ancla)}|${plano(n.cita || n.titulo)}`.normalize("NFC")).slice(0, 8);
    let id = base, k = 2;
    while (usados && usados.has(id)) id = base + "-" + k++;
    return id;
  }

  /* ---------------------------------------------------------------- leer */
  const SYM = SIMBOLOS.join("|"), DEST = "\\[((?:\\\\.|[^\\]\\\\])*)\\]\\(<([^<>#]*)#((?:page=|t=|xp=|L\\d)[^<>]*)>\\)", COM = "(?:\\s*<!--\\s*(.*?)\\s*-->)?\\s*$";
  const LINEA = new RegExp(`^( *)- ${DEST}(?: (${SYM}))?(?: \\*\\*((?:\\\\.|[^*\\\\])+)\\*\\*)?(?: “(.*)”)?${COM}`, "u");
  const CABEZA = new RegExp(`^(#{2,4}) ${DEST}${COM}`, "u");
  function meta(s) {
    const o = { extra: [] };
    for (const p of String(s || "").split(/\s+/).filter(Boolean)) { const i = p.indexOf(":"), k = p.slice(0, i); if (i > 0 && META.includes(k)) o[k] = p.slice(i + 1); else o.extra.push(p); }
    return o;
  }
  const comillas = (s) => { s = s.trim(); if (/^".*"$/.test(s)) { try { return JSON.parse(s); } catch (e) { return s.slice(1, -1); } } return s; };
  function error(code, msg) { const e = new Error(msg); e.code = code; return e; }

  function leer(texto) {
    const s = String(texto).replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n"), fm = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(s);
    if (!fm) throw error("FORMATO", "No es un archivo de notas: falta la cabecera");
    const doc = { cab: {}, cabExtra: [], titulo: "", libre: [], secciones: [], notas: [] };
    for (const l of fm[1].split("\n")) {
      const m = /^([\w-]+):\s*(.*)$/.exec(l);
      if (m && CAB.includes(m[1])) doc.cab[m[1]] = m[1] === "categorias" ? categorias(m[2]) : comillas(m[2]); else if (l.trim()) doc.cabExtra.push(l);
    }
    if (!doc.cab.docnotas) throw error("FORMATO", "No es un archivo de notas: falta «docnotas»");
    if (!(+doc.cab.docnotas <= 1)) throw error("VERSION", "El archivo de notas es de una versión posterior");
    const usados = new Set(), pend = [];
    let pila = [], sec = -1, ult = doc, hayTitulo = false;
    for (const l of s.slice(fm[0].length).split("\n")) {
      if (!hayTitulo && /^# /.test(l)) { doc.titulo = des(l.slice(2).trim()); hayTitulo = true; continue; }
      const h = CABEZA.exec(l);
      if (h) {
        const m = meta(h[5]), x = { nivel: m.h ? +m.h : h[1].length - 1, titulo: des(h[2]), ancla: h[4], manual: !!m.h, id: m.id, o: m.o, m: m.m, extra: m.extra, libre: [] };
        if (x.manual) { if (x.id) usados.add(x.id); else pend.push(x); }
        doc.secciones.push(x); sec = doc.secciones.length - 1; pila = []; ult = x; continue;
      }
      const a = LINEA.exec(l), niv = a ? a[1].length / 4 : -1;
      if (a && Number.isInteger(niv) && niv <= pila.length && (niv === 0 || a[5])) {
        const m = meta(a[8]), n = { ancla: a[4], etiqueta: des(a[2]), cat: a[5] ? SIMBOLOS.indexOf(a[5]) : 0, titulo: des(a[6]), cita: des(a[7]), nota: [], repaso: m.repaso, o: m.o, m: m.m, id: m.id, extra: m.extra, libre: [], padre: niv ? pila[niv - 1] : null, sec };
        if (n.id && !usados.has(n.id)) usados.add(n.id); else { n.id = null; pend.push(n); }
        pila = pila.slice(0, niv).concat(n); doc.notas.push(n); if (!niv) ult = n; continue;
      }
      if (!l.trim()) { if (pila.length) pila[pila.length - 1].nota.push(""); else ult.libre.push(""); continue; }
      const ind = /^ */.exec(l)[0].length, d = Math.min(pila.length, Math.floor(ind / 4));
      if (d > 0) { const n = pila[d - 1], t = pila[pila.length - 1]; if (t !== n && t.nota[t.nota.length - 1] === "" && n.nota.length) n.nota.push(""); n.nota.push(l.slice(4 * d)); pila = pila.slice(0, d); }
      else { pila = []; ult.libre.push(l); }
    }
    const recorta = (L) => L.join("\n").replace(/^\n+|\s+$/g, "");
    doc.libre = recorta(doc.libre); doc.secciones.forEach((x) => (x.libre = recorta(x.libre)));
    doc.notas.forEach((n) => { n.nota = recorta(n.nota); n.libre = recorta(n.libre); });
    for (const x of pend) { x.id = idDe(x.manual ? { h: 1, ancla: x.ancla, titulo: x.titulo } : x, usados); usados.add(x.id); }
    doc.notas.forEach((n) => (n.padre = n.padre ? n.padre.id : null));
    return doc;
  }
  function categorias(s) { const o = {}; for (const m of String(s).matchAll(/([0-8])\s*:\s*("(?:\\.|[^"\\])*"|[^,}]+)/g)) o[m[1]] = comillas(m[2]); return o; }

  /* ---------------------------------------------------------------- escribir */
  const sangra = (t, n) => t.split("\n").map((l) => (l.trim() ? " ".repeat(n) + l : "")).join("\n");
  function comentario(o) { const p = META.filter((k) => o[k]).map((k) => `${k}:${o[k]}`).concat(o.extra || []); return p.length ? ` <!-- ${p.join(" ")} -->` : ""; }
  const enlace = (et, f, a) => `[${esc(et)}](<${nombreUrl(f)}#${a}>)`;
  function linea(n, f) {
    return `- ${enlace(n.etiqueta, f, n.ancla)} ${SIMBOLOS[n.cat] || SIMBOLOS[0]}${n.titulo ? ` **${esc(n.titulo)}**` : ""}${n.cita ? ` “${esc(n.cita)}”` : ""}${comentario({ id: n.id, repaso: n.repaso, o: n.o, m: n.m, extra: n.extra })}`;
  }
  function cabecera(c, extra) {
    const q = (v) => JSON.stringify(String(v)), cats = Object.keys(c.categorias || {}).sort().filter((k) => c.categorias[k]).map((k) => `${k}: ${q(c.categorias[k])}`).join(", "), out = ["---", "docnotas: 1", `tipo: ${c.tipo}`];
    for (const k of ["titulo", "subtitulo", "fuente"]) if (c[k]) out.push(`${k}: ${q(c[k])}`);
    for (const k of ["duracion", "estructura"]) if (c[k]) out.push(`${k}: ${c[k]}`);
    out.push(`categorias: {${cats}}`, `app: ${q(c.app)}`, `actualizado: ${c.actualizado}`, ...(extra || []), "---");
    return out.join("\n");
  }
  function escribir(doc) {
    const f = doc.cab.fuente, B = [cabecera(doc.cab, doc.cabExtra), "# " + esc(doc.titulo || doc.cab.titulo)], hijos = new Map();
    if (doc.libre) B.push(doc.libre);
    doc.notas.forEach((n) => { if (n.padre) hijos.set(n.padre, (hijos.get(n.padre) || []).concat(n)); });
    const arbol = (n, d) => [" ".repeat(4 * d) + linea(n, f), ...(n.nota ? [sangra(n.nota, 4 * d + 4)] : []), ...(hijos.get(n.id) || []).flatMap((x) => arbol(x, d + 1))];
    const lista = (k) => { let L = []; const suelta = () => { if (L.length) B.push(L.join("\n")); L = []; };
      for (const n of doc.notas) if (!n.padre && n.sec === k) { L.push(...arbol(n, 0)); if (n.libre) { suelta(); B.push(n.libre); } } suelta(); };
    lista(-1);
    doc.secciones.forEach((x, k) => { B.push("#".repeat(x.nivel + 1) + " " + enlace(x.titulo, f, x.ancla) + (x.manual ? comentario({ id: x.id, h: x.nivel, o: x.o, m: x.m, extra: x.extra }) : "")); if (x.libre) B.push(x.libre); lista(k); });
    return B.join("\n\n") + "\n";
  }
  /** Iguales salvo la fecha y la aplicación que lo escribió. */
  const iguales = (a, b) => { const q = (s) => String(s).replace(/\r\n?/g, "\n").replace(/^(?:actualizado|app): .*\n/gm, ""); return q(a) === q(b); };

  /* ---------------------------------------------------------------- orden */
  const nums = (a) => (/^(?:page|t)=(\d+)/.exec(a) ? [+RegExp.$1] : /^L(\d+)/.test(a) ? [+RegExp.$1] : (a.split(",")[0].match(/\d+/g) || []).map(Number));
  const cmp = (a, b) => { const x = nums(a.ancla), y = nums(b.ancla); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] ?? -1) - (y[i] ?? -1); if (d) return d; } return 0; };
  const yDe = (n) => { if (n.y != null) return n.y; const r = /rect=[\d.-]+,([\d.-]+)/.exec(n.ancla); return r ? +r[1] : 1e9; };

  /* ---------------------------------------------------------------- combinar */
  /** previo: resultado de leer(), o null. datos: lo que tiene la aplicación.
   *  datos.quitadas: Map id → m de las que la persona ha borrado en esta aplicación (vistas antes y ya no). */
  function combinar(previo, datos) {
    const P = new Map(((previo && previo.notas) || []).map((n, k) => [n.id, { ...n, k }])), PS = (previo && previo.secciones) || [], quit = datos.quitadas || new Map();
    const quitada = (x) => quit.has(x.id) && !(x.m && quit.get(x.id) && x.m > quit.get(x.id));
    const gana = (a, p) => !!(p.m && a.m && a.m > p.m);                     // la de la aplicación es más reciente que la del archivo
    const manuales = (datos.secciones || []).filter((x) => x.manual), deApp = new Set([...datos.notas.map((n) => n.id), ...manuales.map((x) => x.id)]);
    const N = new Map();
    datos.notas.forEach((a, k) => {
      const p = P.get(a.id), n = { extra: [], libre: "", ...a, k: p ? p.k : 1e6 + k };
      if (p) {
        n.extra = p.extra; n.libre = p.libre; n.o = p.o || a.o; if (!a.cita && p.cita) n.cita = p.cita;
        if (!gana(a, p)) { n.cat = p.cat; n.titulo = p.titulo; n.nota = p.nota; n.repaso = p.repaso; n.padre = p.padre; n.m = p.m || a.m; }
        else { if (a.repaso === undefined) n.repaso = p.repaso; if (a.padre === undefined) n.padre = p.padre; }
      }
      N.set(n.id, n);
    });
    const caidas = new Map();
    for (const p of P.values()) { if (deApp.has(p.id)) continue; if (quitada(p)) caidas.set(p.id, p.padre); else N.set(p.id, p); }
    for (const n of N.values()) {                                            // padres: los borrados ceden sus hijas al de arriba; sin ciclos; tres niveles como mucho
      let g = 0; while (n.padre && caidas.has(n.padre) && g++ < 9) n.padre = caidas.get(n.padre);
      if (!n.padre || !N.has(n.padre) || n.padre === n.id) n.padre = null;
    }
    const cadena = (n) => { const c = [], v = new Set([n.id]); for (let x = n; x.padre; x = N.get(x.padre)) { if (v.has(x.padre)) return null; v.add(x.padre); c.push(x.padre); } return c; };
    for (const n of N.values()) { const c = cadena(n); if (!c) n.padre = null; }
    for (const n of [...N.values()].sort((a, b) => cadena(a).length - cadena(b).length)) { const c = cadena(n); if (c.length > 2) n.padre = c[c.length - 2]; }

    // secciones: las manuales mandan; las del archivo que la aplicación no conoce se conservan si son manuales o tienen texto tuyo
    let secs = (datos.secciones ? datos.secciones : PS.filter((x) => !x.manual)).map((x) => ({ extra: [], libre: "", ...x }));
    for (const p of PS) {
      const a = p.manual ? secs.find((x) => x.manual && x.id === p.id) : secs.find((x) => !x.manual && plano(x.titulo) === plano(p.titulo) && (x.ancla === p.ancla || secs.filter((z) => z.titulo === x.titulo).length === 1));
      if (a) { a.libre = a.libre || p.libre; a.extra = p.extra; if (p.manual) { a.o = p.o || a.o; if (!gana(a, p)) { a.titulo = p.titulo; a.nivel = p.nivel; a.m = p.m || a.m; } } }
      else if (p.manual ? !deApp.has(p.id) && !quitada(p) : p.libre && datos.secciones) secs.push({ ...p });
    }
    const man = secs.filter((x) => x.manual), T = (s) => plano(s).toLowerCase();
    secs = secs.filter((x) => x.manual || !man.some((m) => !cmp(m, x) && (T(m.titulo).includes(T(x.titulo)) || T(x.titulo).includes(T(m.titulo)))));
    secs.forEach((x, k) => { x.nivel = Math.max(1, Math.min(3, x.nivel)); x.k = k; });
    const ySec = (x) => (x.y != null ? x.y : -1);
    secs.sort((a, b) => cmp(a, b) || ySec(a) - ySec(b) || a.k - b.k);
    const ord = [...N.values()].sort((a, b) => cmp(a, b) || yDe(a) - yDe(b) || a.k - b.k);
    for (const n of ord) { n.sec = -1; if (!n.padre) secs.forEach((x, k) => { if ((cmp(x, n) || ySec(x) - yDe(n)) <= 0) n.sec = k; }); }
    // solo las secciones con notas, las que las contienen, las manuales y las que tienen texto
    const ver = new Set();
    secs.forEach((x, k) => { if (!(x.manual || x.libre || ord.some((n) => n.sec === k))) return; ver.add(k); for (let j = k - 1, l = x.nivel; j >= 0 && l > 1; j--) if (secs[j].nivel < l) { ver.add(j); l = secs[j].nivel; } });
    const idx = new Map([...ver].sort((a, b) => a - b).map((k, i) => [k, i]));
    ord.forEach((n) => (n.sec = idx.has(n.sec) ? idx.get(n.sec) : -1));
    const c0 = (previo && previo.cab) || {};
    return {
      cab: { ...c0, docnotas: 1, tipo: datos.tipo, titulo: c0.titulo || datos.titulo, fuente: datos.fuente, estructura: datos.secciones ? datos.estructura : c0.estructura, categorias: { ...NOMBRES, ...(c0.categorias || {}), ...(datos.categorias || {}) }, app: datos.app, actualizado: ymd(datos.ahora || Date.now()) },
      cabExtra: (previo && previo.cabExtra) || [], titulo: (previo && previo.titulo) || datos.titulo, libre: (previo && previo.libre) || "", secciones: secs.filter((x, k) => ver.has(k)), notas: ord,
    };
  }

  /* ---------------------------------------------------------------- vista por categoría (no se vuelve a importar) */
  function porCategoria(doc) {
    const f = doc.cab.fuente, N = new Map(doc.notas.map((n) => [n.id, n])), secDe = (n) => { while (n.padre) n = N.get(n.padre); return doc.secciones[n.sec]; }, corto = (s) => (s.length > 60 ? s.slice(0, 59).trimEnd() + "…" : s);
    const out = ["# " + esc(doc.titulo || doc.cab.titulo), `*Vista por categoría de ${esc(f)}.notas.md. Los cambios hechos aquí no se importan.*`];
    for (const c of [1, 2, 3, 4, 5, 6, 7, 8, 0]) {
      const L = doc.notas.filter((n) => n.cat === c); if (!L.length) continue;
      out.push(`## ${SIMBOLOS[c]} ${esc(c ? doc.cab.categorias[c] || "Categoría " + c : doc.cab.categorias[0] || "Sin categoría")} (${L.length})`);
      out.push(L.map((n) => { const s = secDe(n), p = n.padre && N.get(n.padre), t = p && (p.cita || p.titulo || p.nota.split("\n")[0]);
        return [`- ${enlace(n.etiqueta, f, n.ancla)}${n.titulo ? ` **${esc(n.titulo)}**` : ""}${n.cita ? ` “${esc(n.cita)}”` : ""}${s ? " · " + esc(s.titulo) : ""}`, ...(n.nota ? [sangra(n.nota, 4)] : []), ...(p ? [`    - ↳ de: «${esc(corto(plano(t) || p.etiqueta))}»`] : [])].join("\n"); }).join("\n"));
    }
    return out.join("\n\n") + "\n";
  }
  return { SIMBOLOS, NOMBRES, sha256, idDe, sello, leer, escribir, iguales, combinar, porCategoria, plano };
});
