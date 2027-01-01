/* docnotas.js — núcleo del formato común de anotaciones DOCNOTAS (versión 1).
 * Lee, escribe y combina archivos «documento.ext.notas.md». Sin dependencias y sin tocar la página:
 * lo usan DOCPDF y las pruebas (tests/docnotas.test.js). La especificación es docs/DOCNOTAS.md. */
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.DOCNOTAS = make(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const SIMBOLOS = ["⚪", "🟡", "🟢", "🔴", "🔵", "🟠", "🟣", "⑦", "⑧"];
  const NOMBRES = { 1: "Idea clave", 2: "Definición", 3: "Duda", 4: "Ejemplo", 5: "Acción", 6: "Cita" };
  const META = ["id", "h", "repaso", "o", "m"], CAB = ["docnotas", "tipo", "titulo", "subtitulo", "fuente", "duracion", "estructura", "categorias", "borradas", "app", "actualizado"];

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
  const fecha = (m) => { const x = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(m || ""); return x ? Date.UTC(x[1], x[2] - 1, x[3], x[4], x[5], x[6]) : 0; };
  /** La hora de ahora, pero siempre al menos un segundo después de las que se le dan (apartado 12.5). */
  const despues = (ahora, ...ms) => sello(Math.max(new Date(ahora).getTime(), ...ms.filter(Boolean).map((m) => fecha(m) + 1000)));
  const sinCortes = (t) => String(t || "").normalize("NFC").replace(/[\s\-\u00AD\u2010-\u2015]/g, "");      // para comparar citas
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
      if (m && CAB.includes(m[1])) doc.cab[m[1]] = m[1] === "categorias" ? categorias(m[2]) : m[1] === "borradas" ? borradas(m[2]) : comillas(m[2]); else if (l.trim()) doc.cabExtra.push(l);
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
  function borradas(s) { const o = {}; for (const m of String(s).matchAll(/([\w-]+)\s*:\s*(\d{8}T\d{6}Z)/g)) o[m[1]] = m[2]; return o; }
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
    const bor = Object.keys(c.borradas || {}).sort();
    out.push(`categorias: {${cats}}`, ...(bor.length ? [`borradas: {${bor.map((k) => `${k}: ${c.borradas[k]}`).join(", ")}}`] : []), `app: ${q(c.app)}`, `actualizado: ${c.actualizado}`, ...(extra || []), "---");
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

  /* ---------------------------------------------------------------- combinar (apartados 11 y 12) */
  const CAMPOS = { h: 0, cat: 0, titulo: "", nota: "", repaso: "", padre: "" }, igual = (a, b) => a === b, igualCita = (a, b) => sinCortes(a) === sinCortes(b);
  /** Decide una anotación que está en los dos sitios. a: la de la aplicación; p: la del archivo; a.rec: el recuerdo, si ya se combinó. */
  function decide(a, p) {
    const R = { ...CAMPOS, cita: "", m: "", ...(a.rec || {}) }, vieja = !!(p.m && R.m && p.m < R.m), gana = !!(a.m && p.m && a.m > p.m), out = { vieja: false };
    const campo = (k, eq, def) => {
      const A = a[k] || def, P = p[k] || def, r = a.rec && a.rec[k] === undefined && k === "cita" ? A : R[k] || def;
      if (p.h && k !== "h" && k !== "cita") return A;                          // un encabezado no lleva nada de esto en el archivo
      if (vieja) { if (!eq(A, P)) out.vieja = true; return A; }
      if (eq(A, P) || eq(A, r)) return P;
      if (eq(P, r)) return A;
      if (k !== "nota") return gana ? A : P;
      return !A.trim() || P.includes(A.trim()) ? P : !P.trim() || A.includes(P.trim()) ? A : P.trimEnd() + "\n\n" + A;      // dos notas distintas nunca se pisan
    };
    for (const k of Object.keys(CAMPOS)) out[k] = campo(k, igual, CAMPOS[k]);
    out.cita = campo("cita", igualCita, "");
    out.m = a.m && p.m ? (a.m > p.m ? a.m : p.m) : a.m || p.m;
    return out;
  }
  /** previo: resultado de leer(), o null. datos: lo que tiene la aplicación.
   *  datos.quitadas: Map id → m de las que la persona ha borrado en ella. Si una sigue en datos.notas, se ha vuelto a marcar.
   *  datos.abierto: false si la aplicación no tiene el documento a la vista (combinar dos archivos, por ejemplo).
   *  El resultado lleva «cambios»: lo que la aplicación tiene que hacer en sus anotaciones para quedar igual que el archivo. */
  function combinar(previo, datos) {
    const abierto = datos.abierto !== false, ahora = datos.ahora || Date.now(), c0 = (previo && previo.cab) || {}, PS = (previo && previo.secciones) || [];
    const P = new Map();                                                    // del archivo: notas y encabezados manuales, con los mismos campos
    ((previo && previo.notas) || []).forEach((n, k) => P.set(n.id, { ...n, h: 0, k }));
    PS.forEach((x, k) => { if (x.manual) P.set(x.id, { ...x, h: x.nivel, cita: x.titulo, titulo: "", nota: "", cat: 0, etiqueta: "", padre: null, sec: k, k }); });
    const apps = [...datos.notas.map((n) => ({ ...n, h: 0 })), ...(datos.secciones || []).filter((x) => x.manual).map((x) => ({ ...x, h: x.nivel, cita: x.titulo, titulo: "" }))].map((a, k) => ({ ...a, k: 1e6 + k, antes: a.id }));

    // borradas: primero se quitan las antiguas
    const bor = { ...(c0.borradas || {}) }, caidas = new Map(), quit = datos.quitadas || new Map();
    for (const [id, m] of quit) if (!bor[id] || m > bor[id]) bor[id] = m;
    for (const id of Object.keys(bor)) { const p = P.get(id); if (!p) continue; if (!quit.has(id) && p.m && p.m > bor[id]) delete bor[id]; else { caidas.set(id, p.padre); P.delete(id); } }

    // misma cita con otro corte: se adopta el identificador del archivo si no hay duda
    const suyos = new Set(apps.map((a) => a.id)), pide = new Map(), cl = (x) => (x.h ? "h" : claseDe({ ...x, h: 0 }));
    for (const a of apps) {
      if (P.has(a.id) || bor[a.id] || !a.cita) continue;
      const C = [...P.values()].filter((p) => !suyos.has(p.id) && cl(p) === cl(a) && anclaPrincipal(p.ancla) === anclaPrincipal(a.ancla) && igualCita(p.cita, a.cita));
      if (C.length === 1) pide.set(C[0].id, (pide.get(C[0].id) || []).concat(a));
    }
    const nuevoId = new Map();
    for (const [id, L] of pide) if (L.length === 1) { nuevoId.set(L[0].id, id); L[0].id = id; }
    for (const a of apps) if (a.padre && nuevoId.has(a.padre)) a.padre = nuevoId.get(a.padre);

    const N = new Map(), quitar = [], mias = new Map(), enArchivo = new Map();
    let antiguas = 0;
    for (const a of apps) {
      if (bor[a.id]) { if (a.m && a.m > bor[a.id]) delete bor[a.id]; else { quitar.push(a.antes); caidas.set(a.id, caidas.get(a.id) || a.padre || null); continue; } }
      const p = P.get(a.id), b = { ...CAMPOS, cita: "", extra: [], libre: "", ...a };
      for (const k of Object.keys(CAMPOS)) b[k] = b[k] || CAMPOS[k];
      let n = b;
      if (p) {
        const d = decide(b, p), suya = igualCita(d.cita, b.cita);             // ¿la cita elegida es la que tiene la aplicación?
        if (d.vieja) antiguas++;
        // «arch»: el recuerdo que vale mientras el resultado no se haya escrito: lo que hay ahora en el archivo
        enArchivo.set(a.id, p.m && a.rec && a.rec.m && p.m < a.rec.m ? a.rec : { h: p.h, ...Object.fromEntries(["cat", "titulo", "nota", "repaso", "padre"].map((k) => [k, (p.h ? b : p)[k] || CAMPOS[k]])), cita: undefined, m: p.m || "" });
        n = { ...b, ...d, extra: p.extra, libre: p.libre, o: p.o || a.o, k: p.k, sec: p.sec };
        if (!(suya && abierto)) { n.ancla = suya || igualCita(d.cita, p.cita) ? p.ancla : a.ancla; n.etiqueta = p.etiqueta; if (n.ancla !== a.ancla) n.y = undefined; }
        else if (datos.tipo === "epub" && p.etiqueta) n.etiqueta = p.etiqueta;
        if (n.h && !b.h) n.etiqueta = a.etiqueta;
      }
      delete n.rec; N.set(n.id, n); mias.set(n.id, b);
    }
    for (const p of P.values()) if (!N.has(p.id)) N.set(p.id, p);
    for (const n of N.values()) {                                            // padres: los borrados ceden sus hijas al de arriba; sin ciclos; tres niveles como mucho
      let g = 0; while (n.padre && caidas.has(n.padre) && !N.has(n.padre) && g++ < 9) n.padre = caidas.get(n.padre);
      if (!n.padre || !N.has(n.padre) || n.padre === n.id || n.h || N.get(n.padre).h) n.padre = null;
    }
    const cadena = (n) => { const c = [], v = new Set([n.id]); for (let x = n; x.padre; x = N.get(x.padre)) { if (v.has(x.padre)) return null; v.add(x.padre); c.push(x.padre); } return c; };
    for (const n of N.values()) if (!cadena(n)) n.padre = null;
    for (const n of [...N.values()].sort((a, b) => cadena(a).length - cadena(b).length)) { const c = cadena(n); if (c.length > 2) n.padre = c[c.length - 2]; }

    // secciones: las manuales mandan; las del archivo que la aplicación no conoce se conservan si son manuales o tienen texto tuyo
    const notas = [...N.values()].filter((n) => !n.h), aSec = (n) => ({ nivel: n.h, titulo: n.cita, ancla: n.ancla, y: n.y, manual: true, id: n.id, o: n.o, m: n.m, extra: n.extra || [], libre: n.libre || "", sec0: P.has(n.id) ? n.sec : undefined });
    const suelto = datos.tipo === "epub" && !abierto;                         // sin el libro a la vista no se sabe el orden: vale el del archivo
    const inf = datos.secciones && !suelto ? datos.secciones.filter((x) => !x.manual) : PS.filter((x) => !x.manual);
    let secs = [...inf.map((x) => ({ extra: [], libre: "", ...x })), ...[...N.values()].filter((n) => n.h).map(aSec)], ord;
    if (!suelto) {
      for (const p of PS) {
        if (p.manual) continue;
        const a = secs.find((x) => !x.manual && plano(x.titulo) === plano(p.titulo) && (x.ancla === p.ancla || secs.filter((z) => z.titulo === x.titulo).length === 1));
        if (a) a.libre = a.libre || p.libre; else if (p.libre && datos.secciones) secs.push({ ...p });
      }
      const man = secs.filter((x) => x.manual), T = (t) => plano(t).toLowerCase();
      secs = secs.filter((x) => x.manual || !man.some((m) => !cmp(m, x) && (T(m.titulo).includes(T(x.titulo)) || T(x.titulo).includes(T(m.titulo)))));
      secs.forEach((x, k) => { x.nivel = Math.max(1, Math.min(3, x.nivel)); x.k = k; });
    }
    if (datos.tipo === "epub") {
      // orden de lectura: el de quien tiene el libro; lo demás, detrás de lo que lo precede en su propio archivo
      const mio = datos.notas.map((n) => nuevoId.get(n.id) || n.id).filter((id) => N.has(id) && !N.get(id).h), suyo = ((previo && previo.notas) || []).map((n) => n.id).filter((id) => N.has(id) && !N.get(id).h);
      const [base, otra] = suelto ? [suyo, mio] : [mio, suyo], L = base.slice(), ya = new Set(L), tras = new Map(datos.notas.filter((n) => n.tras).map((n) => [nuevoId.get(n.id) || n.id, n.tras]));
      otra.forEach((id, i) => { if (ya.has(id)) return; const de = tras.get(id) || N.get(id).padre, k = de && L.includes(de) ? L.indexOf(de) : i ? L.indexOf(otra[i - 1]) : -1; L.splice(k + 1, 0, id); ya.add(id); });
      ord = L.map((id) => N.get(id));
      if (suelto) secs = PS.filter((x) => !x.manual || (N.has(x.id) && N.get(x.id).h)).map((x) => (x.manual ? { ...x, ...aSec(N.get(x.id)) } : { ...x }));
      const de = new Map(), ajenas = suelto ? datos.secciones || [] : PS, suyas = new Map((suelto ? datos.notas.map((n) => [nuevoId.get(n.id) || n.id, n.sec]) : ((previo && previo.notas) || []).map((n) => [n.id, n.sec])));
      const propias = new Map((suelto ? (previo && previo.notas) || [] : datos.notas).map((n) => [nuevoId.get(n.id) || n.id, (suelto ? PS : datos.secciones || [])[n.sec]]));
      const donde = (x) => secs.findIndex((z) => (x.manual ? z.id === x.id : !z.manual && plano(z.titulo) === plano(x.titulo) && z.nivel === x.nivel));
      let ult = null;
      for (const n of ord) {
        const x = propias.has(n.id) ? propias.get(n.id) : ajenas[suyas.get(n.id)];
        let s = x ? secs[donde(x)] : undefined;
        if (!s && x && !propias.has(n.id)) { s = { extra: [], libre: "", ...x }; secs.splice(ult ? secs.indexOf(ult) + 1 : 0, 0, s); }
        if (!s && !x && !propias.has(n.id)) s = ult;
        de.set(n, s); if (!n.padre) ult = s || null;
      }
      ord.forEach((n) => (n.sec = n.padre ? -1 : secs.indexOf(de.get(n))));
    } else {
      const ySec = (x) => (x.y != null ? x.y : -1);
      secs.sort((a, b) => cmp(a, b) || ySec(a) - ySec(b) || a.k - b.k);
      ord = notas.sort((a, b) => cmp(a, b) || yDe(a) - yDe(b) || a.k - b.k);
      for (const n of ord) { n.sec = -1; if (!n.padre) secs.forEach((x, k) => { if ((cmp(x, n) || ySec(x) - yDe(n)) <= 0) n.sec = k; }); }
    }
    // solo las secciones con notas, las que las contienen, las manuales y las que tienen texto
    const ver = new Set();
    secs.forEach((x, k) => { if (!(x.manual || x.libre || ord.some((n) => n.sec === k))) return; ver.add(k); for (let j = k - 1, l = x.nivel; j >= 0 && l > 1; j--) if (secs[j].nivel < l) { ver.add(j); l = secs[j].nivel; } });
    const idx = new Map([...ver].sort((a, b) => a - b).map((k, i) => [k, i]));
    ord.forEach((n) => (n.sec = idx.has(n.sec) ? idx.get(n.sec) : -1));
    const limite = sello(new Date(ahora).getTime() - 366 * 864e5);
    for (const id of Object.keys(bor)) if (bor[id] < limite) delete bor[id];

    const ficha = (n) => ({ id: n.id, h: n.h, cat: n.cat, titulo: n.titulo || "", nota: n.nota || "", repaso: n.repaso || "", padre: n.padre || "", cita: n.cita || "", ancla: n.ancla, etiqueta: n.etiqueta, m: n.m || "", o: n.o });
    const cambios = { quitar, antiguas, notas: [], nuevas: [] };
    for (const n of N.values()) {
      const b = mias.get(n.id), f = ficha(n);
      if (!b) { cambios.nuevas.push(f); continue; }
      if (n.h) for (const k of ["cat", "titulo", "nota", "repaso"]) f[k] = b[k];      // un encabezado no lleva esto en el archivo: se queda en la aplicación
      cambios.notas.push({ ...f, antes: b.antes, arch: enArchivo.get(n.id), rec: { h: f.h, cat: f.cat, titulo: f.titulo, nota: f.nota, repaso: f.repaso, padre: f.padre, cita: b.cita, m: f.m } });
    }
    return {
      cab: { ...c0, docnotas: 1, tipo: datos.tipo, titulo: c0.titulo || datos.titulo, subtitulo: c0.subtitulo || datos.subtitulo, fuente: datos.fuente, duracion: c0.duracion || datos.duracion, estructura: datos.secciones && !suelto ? datos.estructura : c0.estructura, categorias: { ...NOMBRES, ...(c0.categorias || {}), ...(datos.categorias || {}) }, borradas: bor, app: datos.app, actualizado: ymd(ahora) },
      cabExtra: (previo && previo.cabExtra) || [], titulo: (previo && previo.titulo) || datos.titulo, libre: (previo && previo.libre) || "", secciones: secs.filter((x, k) => ver.has(k)), notas: ord, cambios,
    };
  }
  /** Un archivo leído, como «datos» para combinarlo con otro del mismo documento. */
  function comoDatos(doc, app) { return { tipo: doc.cab.tipo, titulo: doc.cab.titulo, subtitulo: doc.cab.subtitulo, duracion: doc.cab.duracion, fuente: doc.cab.fuente, app, abierto: false, secciones: doc.secciones, notas: doc.notas, quitadas: new Map(Object.entries(doc.cab.borradas || {}).filter(([id]) => !doc.notas.some((n) => n.id === id))) }; }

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
  return { SIMBOLOS, NOMBRES, sha256, idDe, sello, fecha, despues, sinCortes, comoDatos, leer, escribir, iguales, combinar, porCategoria, plano };
});
