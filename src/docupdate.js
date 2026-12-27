/* Actualizaciones de DOCPDF desde las releases de GitHub (una por versión, SemVer).
 *
 * - Núcleo puro (comparar versiones, validar release y manifiesto): se prueba en Node
 *   (tests/actualizacion.test.js).
 * - Plataformas: Android (complemento nativo Updater), Windows y Linux (Neutralino:
 *   curl + comprobación SHA-256 + sustitución del ejecutable) y extensión (solo avisa).
 *   La PWA y la web se actualizan solas.
 * - Nunca se actualiza sin que el usuario lo pida: la app avisa y él decide.
 * Las plantillas de plataforma ponen window.DOC_BUILD = {version, compilacion, commit, local, plataforma}.
 */
(function (root) {
  "use strict";

  var REPO = "daviddoc/DOCPDF";
  var API = "https://api.github.com/repos/" + REPO + "/releases/latest";
  var DESCARGAS = "https://github.com/" + REPO + "/releases/download/";
  var VERSIONES = "https://github.com/" + REPO + "/releases";
  var ARQ = { android: "arm64", windows: "x64", linux: "x86_64" };
  var LIM_API = 512 * 1024, LIM_JSON = 64 * 1024, LIM_NOTAS = 8000;

  /* ------------------------------------------------------------ núcleo (puro) */

  function parse(v) {
    var m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(String(v));
    return m ? { n: [+m[1], +m[2], +m[3]], pre: m[4] ? m[4].split(".") : null } : null;
  }

  /** SemVer: negativo si a < b. Una versión final va después de sus -alpha, -beta, -rc. */
  function comparar(a, b) {
    var pa = parse(a), pb = parse(b);
    if (!pa || !pb) throw new Error("versión no válida: " + (pa ? b : a));
    for (var i = 0; i < 3; i++) if (pa.n[i] !== pb.n[i]) return pa.n[i] < pb.n[i] ? -1 : 1;
    if (!pa.pre && !pb.pre) return 0;
    if (!pa.pre) return 1;
    if (!pb.pre) return -1;
    for (var j = 0; j < Math.min(pa.pre.length, pb.pre.length); j++) {
      var x = pa.pre[j], y = pb.pre[j], nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
      if (nx && ny) { if (+x !== +y) return +x < +y ? -1 : 1; }
      else if (nx !== ny) return nx ? -1 : 1;
      else if (x !== y) return x < y ? -1 : 1;
    }
    return pa.pre.length === pb.pre.length ? 0 : pa.pre.length < pb.pre.length ? -1 : 1;
  }

  function sha(v) { return /^[0-9a-fA-F]{64}$/.test(String(v)); }

  /**
   * Busca la última release publicada y devuelve null (no hay nada nuevo) o los datos
   * de la versión nueva ya comprobados. Si algo no cuadra, lanza un Error: no se ofrece nada.
   * ctx: { plataforma: android|windows|linux|extension, instalada, versionCode, getText(url, limite), api?, descargas? }
   */
  async function buscar(ctx) {
    var desc = ctx.descargas || DESCARGAS;
    var rel = JSON.parse(await ctx.getText(ctx.api || API, LIM_API));
    if (!rel || rel.draft || rel.prerelease) return null;
    var tag = String(rel.tag_name || ""), version = tag.replace(/^v/, "");
    if (!/^v/.test(tag) || !parse(version)) throw new Error("etiqueta no válida: " + tag);
    if (comparar(version, ctx.instalada) <= 0) return null;
    var assets = rel.assets || [];
    var por = function (n) { return assets.filter(function (a) { return a.name === n; })[0]; };
    var notas = String(rel.body || "").slice(0, LIM_NOTAS);
    var base = { version: version, tag: tag, fecha: rel.published_at || "", notas: notas, pagina: rel.html_url || VERSIONES, instalada: ctx.instalada };

    if (ctx.plataforma === "extension") {            // la extensión no se actualiza sola: solo se avisa
      var z = por("DOCPDF-" + version + "-extension.zip");
      if (!z) return null;
      var urlz = z.browser_download_url;
      if (String(urlz).indexOf(desc + tag + "/") !== 0) throw new Error("dirección de descarga inesperada");
      base.archivo = z.name; base.url = urlz; base.tamano = z.size;
      return base;
    }

    var arq = ARQ[ctx.plataforma];
    if (!arq) throw new Error("plataforma desconocida: " + ctx.plataforma);
    var js = por("DOCPDF-" + ctx.plataforma + "-" + arq + ".json");
    if (!js) return null;                             // esta versión no trae archivo para esta plataforma
    var m = JSON.parse(await ctx.getText(js.browser_download_url, LIM_JSON));
    if (m.tag !== tag || m.version !== version) throw new Error("el manifiesto no es de " + tag);
    if (m.plataforma !== ctx.plataforma || m.arquitectura !== arq) throw new Error("el manifiesto no es para " + ctx.plataforma + " " + arq);
    if (m.canal !== "estable") throw new Error("canal no válido en el manifiesto");
    if (!sha(m.sha256)) throw new Error("SHA-256 no válido en el manifiesto");
    if (ctx.plataforma === "android" && !(m.version_code > (ctx.versionCode || 0))) return null;
    var bin = por(String(m.archivo));
    if (!bin) throw new Error("falta " + m.archivo + " en la release");
    if (!(m.tamano > 0) || bin.size !== m.tamano) throw new Error("el tamaño no coincide con el del manifiesto");
    var url = String(bin.browser_download_url);
    if (url.indexOf(desc + tag + "/") !== 0) throw new Error("dirección de descarga inesperada");
    base.archivo = m.archivo; base.url = url; base.tamano = m.tamano; base.sha256 = m.sha256.toLowerCase();
    return base;
  }

  /** Markdown sencillo (títulos, listas, negrita, código) con el HTML escapado. */
  function mdSeguro(t) {
    var e = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
    var inline = function (s) { return e(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>"); };
    var out = [], lista = false;
    String(t || "").split(/\r?\n/).forEach(function (l) {
      var h = /^(#{1,6})\s+(.*)$/.exec(l), li = /^\s*[-*]\s+(.*)$/.exec(l);
      if (li) { if (!lista) { out.push("<ul>"); lista = true; } out.push("<li>" + inline(li[1]) + "</li>"); return; }
      if (lista) { out.push("</ul>"); lista = false; }
      if (h) out.push("<h4>" + inline(h[2]) + "</h4>");
      else if (l.trim()) out.push("<p>" + inline(l) + "</p>");
    });
    if (lista) out.push("</ul>");
    return out.join("");
  }

  function tamanoLegible(b) { return (b / 1048576).toFixed(1).replace(".", ",") + " MB"; }
  function fechaLegible(iso) {
    var d = new Date(iso); if (isNaN(d)) return "";
    var M = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    return d.getDate() + " de " + M[d.getMonth()] + " de " + d.getFullYear();
  }

  /* --------------------------------------- instalación en escritorio (Windows y Linux) */

  var SEGURA = /^[^"$`\\\n\r%!^&|<>]+$|^[A-Za-z]:\\[^"$`\n\r%!^&|<>]+$/;   // rutas sin caracteres que el intérprete tomaría como órdenes

  function sh(os, cmd) { return os === "windows" ? 'cmd.exe /d /s /c "' + cmd + '"' : cmd; }
  function dirDe(p) { var i = Math.max(p.lastIndexOf("\\"), p.lastIndexOf("/")); return i < 0 ? "." : p.slice(0, i); }

  async function sha256Hex(buf) {
    var h = await crypto.subtle.digest("SHA-256", buf), s = "", a = new Uint8Array(h);
    for (var i = 0; i < a.length; i++) s += (a[i] < 16 ? "0" : "") + a[i].toString(16);
    return s;
  }

  /**
   * Descargar → comprobar tamaño y SHA-256 → sustituir el ejecutable → reiniciar.
   * io: { os, exec(cmd, bg), size(path), readBinary(path), exePath(), pid, exit(), sleep(ms), descargas? }
   */
  async function instalarEscritorio(n, io, progreso) {
    var desc = io.descargas || DESCARGAS;
    if (String(n.url).indexOf(desc) !== 0 || !/^DOCPDF-[0-9A-Za-z.\-]+-(windows-x64\.exe|linux-x86_64)$/.test(n.archivo) || n.url.slice(-n.archivo.length - 1) !== "/" + n.archivo || !sha(n.sha256) || !(n.tamano > 0))
      throw new Error("datos de la actualización no válidos");
    var win = io.os === "windows", sep = win ? "\\" : "/";
    var exe = await io.exePath();
    if (!exe || !SEGURA.test(exe)) throw new Error("no se puede sustituir un programa con esta ruta: " + exe);
    var dir = dirDe(exe), parte = dir + sep + "DOCPDF-nueva.part", nuevo = dir + sep + "DOCPDF-nueva.tmp", viejo = exe + ".old";
    progreso("Descargando la versión " + n.version + "… 0 %", false);
    // se descarga a .part y solo al terminar pasa a .tmp: así nunca se usa un archivo a medias
    var orden = 'curl -sSL --fail --max-time 900 -A DOCPDF -o "' + parte + '" "' + n.url + '"';
    var r = io.exec(sh(io.os, orden + (win ? ' && move /Y "' + parte + '" "' + nuevo + '" >nul' : ' && mv -f "' + parte + '" "' + nuevo + '"')));
    var fin = false, res;
    r.then(function (x) { fin = true; res = x; }, function (e) { fin = true; res = { exitCode: 1, stdErr: String(e && e.message || e) }; });
    var ultimo = -1;
    while (!fin) {
      await io.sleep(400);
      var t = 0; try { t = await io.size(parte); } catch (e) { t = 0; }
      var p = Math.min(99, Math.floor(t * 100 / n.tamano));
      if (p !== ultimo) { ultimo = p; progreso("Descargando la versión " + n.version + "… " + p + " %", false); }
    }
    if (!res || res.exitCode !== 0) { await limpiar(io, win, parte, nuevo); throw new Error("no se pudo descargar" + (res && res.stdErr ? ": " + String(res.stdErr).trim().slice(0, 200) : "")); }
    progreso("Comprobando…", false);
    var tam = await io.size(nuevo);
    if (tam !== n.tamano) { await limpiar(io, win, parte, nuevo); throw new Error("la descarga está incompleta (" + tam + " de " + n.tamano + " bytes)"); }
    var hex = await sha256Hex(await io.readBinary(nuevo));
    if (hex !== n.sha256) { await limpiar(io, win, parte, nuevo); throw new Error("el archivo no coincide con el publicado (SHA-256 distinto)"); }
    progreso("Instalando…", false);
    var cmd = win
      ? 'move /Y "' + exe + '" "' + viejo + '" >nul && move /Y "' + nuevo + '" "' + exe + '" >nul'
      : 'chmod +x "' + nuevo + '" && mv -f "' + nuevo + '" "' + exe + '"';
    var s = await io.exec(sh(io.os, cmd));
    if (s.exitCode !== 0) {
      if (win) await io.exec(sh("windows", 'if not exist "' + exe + '" move /Y "' + viejo + '" "' + exe + '" >nul'));   // deshacer
      await limpiar(io, win, parte, nuevo);
      throw new Error("no se pudo sustituir el programa (¿la carpeta no se puede escribir?)" + (s.stdErr ? ": " + String(s.stdErr).trim().slice(0, 200) : ""));
    }
    progreso("Reiniciando…", false);
    io.exec(win ? sh("windows", 'start "" "' + exe + '" --esperar ' + io.pid) : 'nohup "' + exe + '" --esperar ' + io.pid + " >/dev/null 2>&1 &", true);
    await io.sleep(1200);
    await io.exit();
  }

  async function limpiar(io, win, a, b) {
    try { await io.exec(sh(io.os, win ? 'del /Q "' + a + '" "' + b + '" 2>nul' : 'rm -f "' + a + '" "' + b + '"')); } catch (e) {}
  }

  var NUCLEO = { parse: parse, comparar: comparar, buscar: buscar, mdSeguro: mdSeguro, instalarEscritorio: instalarEscritorio, sha256Hex: sha256Hex, tamanoLegible: tamanoLegible, SEGURA: SEGURA, API: API, DESCARGAS: DESCARGAS, VERSIONES: VERSIONES };
  if (typeof module !== "undefined" && module.exports) { module.exports = NUCLEO; return; }
  root.DOCUPD_CORE = NUCLEO;

  /* ------------------------------------------------------------------ plataforma */

  var B = root.DOC_BUILD || {};
  var LOCAL = !root.DOC_BUILD || !!B.local;
  var Cap = root.Capacitor && root.Capacitor.isNativePlatform && root.Capacitor.isNativePlatform() ? root.Capacitor : null;
  var UPD = Cap ? (Cap.Plugins && Cap.Plugins.Updater || Cap.registerPlugin("Updater")) : null;
  var NL = typeof root.NL_PORT !== "undefined" && root.Neutralino ? root.Neutralino : null;
  var PLAT = B.plataforma === "ext" ? "extension" : Cap ? "android" : NL ? (/windows/i.test(root.NL_OS || "") ? "windows" : "linux") : (B.plataforma === "pwa" ? "pwa" : "web");
  var INSTALA = PLAT === "android" || PLAT === "windows" || PLAT === "linux";
  var estado = { nueva: null, error: null, buscando: false, progreso: "", fallo: false, ocupado: false, ultima: 0 };

  function textoVersion() {
    if (!root.DOC_BUILD) return "";
    return B.version + " · " + (B.local ? "compilación local" : "compilación " + B.compilacion + (B.commit ? " · " + B.commit : ""));
  }

  var transporte = {
    android: function (url, lim) { return UPD.httpGet({ url: url, limit: lim }).then(function (r) { return r.texto; }); },
    escritorio: function (url, lim) {
      if (url.indexOf("https://api.github.com/repos/" + REPO + "/") !== 0 && url.indexOf(DESCARGAS) !== 0) return Promise.reject(new Error("dirección no permitida"));
      return NL.os.execCommand(sh(PLAT, 'curl -sSL --fail --max-time 25 --max-filesize ' + lim + ' -A DOCPDF -H "Accept: application/vnd.github+json" "' + url + '"')).then(function (r) {
        if (r.exitCode !== 0) throw new Error("no se pudo leer de GitHub (¿hay conexión y curl?)");
        return r.stdOut;
      });
    },
    web: function (url) { return fetch(url, { headers: { Accept: "application/vnd.github+json" } }).then(function (r) { if (!r.ok) throw new Error("GitHub respondió " + r.status); return r.text(); }); }
  };

  async function instalada() {
    if (PLAT === "android") {
      var i = await UPD.info(), m = /^(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)/.exec(i.versionName || "");
      return { version: m ? m[1] : B.version, versionCode: i.versionCode };
    }
    return { version: B.version, versionCode: 0 };
  }

  /** Mira si hay una versión nueva. manual: también cuenta que no la hay o que no se pudo mirar. */
  async function comprobar(manual) {
    if (!INSTALA && PLAT !== "extension") {
      if (manual && "serviceWorker" in navigator) { try { var rg = await navigator.serviceWorker.getRegistration(); if (rg) await rg.update(); } catch (e) {} }
      return;
    }
    if (LOCAL) { if (manual) { estado.error = "Es una compilación local: no se actualiza."; pintar(); } return; }
    if (estado.buscando) return;
    estado.buscando = true; estado.error = null; pintar();
    try {
      var ins = await instalada();
      var get = PLAT === "android" ? transporte.android : PLAT === "extension" ? transporte.web : transporte.escritorio;
      var n = await buscar({ plataforma: PLAT, instalada: ins.version, versionCode: ins.versionCode, getText: get });
      estado.nueva = n; estado.ultima = Date.now();
      if (!n && manual) estado.error = "";
    } catch (e) {
      estado.nueva = null;
      estado.error = manual ? "No se pudo comprobar: " + (e && e.message || e) : null;
    }
    estado.buscando = false; pintar();
  }

  function abrirPagina(url) {
    url = url || VERSIONES;
    if (url.indexOf(VERSIONES) !== 0 && url.indexOf("https://github.com/" + REPO + "/") !== 0) return;
    if (UPD) UPD.abrir({ url: url.indexOf(VERSIONES) === 0 ? url : VERSIONES });
    else if (NL) NL.os.open(url);
    else window.open(url, "_blank", "noopener");
  }

  function ioEscritorio() {
    var win = PLAT === "windows";
    return {
      os: PLAT, pid: root.NL_PID,
      exec: function (c, bg) { return NL.os.execCommand(c, bg ? { background: true } : undefined); },
      size: function (p) { return NL.filesystem.getStats(p).then(function (s) { return s.size; }); },
      readBinary: function (p) { return NL.filesystem.readBinaryFile(p); },
      sleep: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
      exit: function () { return NL.app.exit(); },
      exePath: async function () {
        try {
          var r = win ? await NL.os.execCommand('powershell -NoProfile -Command "(Get-Process -Id ' + root.NL_PID + ').Path"') : await NL.os.execCommand("readlink -f /proc/" + root.NL_PID + "/exe");
          var p = String(r.stdOut || "").trim().split(/\r?\n/)[0];
          if (p) return p;
        } catch (e) {}
        return (root.NL_ARGS && root.NL_ARGS[0] || "").replace(/^"|"$/g, "");
      }
    };
  }

  async function actualizar() {
    var n = estado.nueva; if (!n || estado.ocupado) return;
    if (PLAT === "extension") return abrirPagina(n.pagina);
    estado.ocupado = true; estado.fallo = false; progreso("Preparando…", false);
    try {
      if (PLAT === "android") {
        await UPD.install({ url: n.url, archivo: n.archivo, tamano: n.tamano, sha256: n.sha256, version: n.version });
      } else {
        await instalarEscritorio(n, ioEscritorio(), progreso);
      }
    } catch (e) { progreso("No se pudo actualizar: " + (e && e.message || e), true); }
    if (PLAT !== "android") estado.ocupado = false;
  }
  function progreso(t, fallo) {
    estado.progreso = t; estado.fallo = !!fallo; if (fallo) estado.ocupado = false;
    if (PLAT === "android" && /Instalando|Permite/.test(t)) estado.ocupado = false;
    pintar();
  }

  /* ------------------------------------------------------------------------- interfaz */

  var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
  var textoBoton = PLAT === "android" ? "Descargar" : PLAT === "extension" ? "Ver la versión" : "Actualizar y reiniciar";

  function pintar() {
    var n = estado.nueva;
    // aviso discreto
    var bar = document.getElementById("updBar");
    if (n && !estado.ocultoAviso) {
      if (!bar) {
        bar = document.createElement("div"); bar.id = "updBar"; bar.setAttribute("role", "status");
        bar.innerHTML = '<span class="upd-t"></span><button type="button" class="upd-go primary"></button><button type="button" class="upd-more" title="Novedades">Novedades</button><button type="button" class="upd-x" title="Ocultar" aria-label="Ocultar">×</button>';
        bar.querySelector(".upd-go").onclick = actualizar;
        bar.querySelector(".upd-more").onclick = function () { DOCUPD.abrir(); };
        bar.querySelector(".upd-x").onclick = function () { estado.ocultoAviso = true; pintar(); };
        document.body.appendChild(bar);
      }
      bar.querySelector(".upd-t").textContent = estado.progreso ? estado.progreso : "Versión " + n.version + " disponible";
      var go = bar.querySelector(".upd-go"); go.textContent = textoBoton; go.hidden = !!estado.ocupado; go.disabled = !!estado.ocupado;
      bar.classList.toggle("upd-fallo", !!estado.fallo);
    } else if (bar) bar.remove();
    // diálogo (si está abierto)
    var d = document.getElementById("updDlg"); if (d) rellenar(d);
    // enlace de la pantalla de inicio
    var h = document.querySelector(".upd-home .upd-badge"); if (h) h.hidden = !n;
  }

  function rellenar(d) {
    var n = estado.nueva, q = function (s) { return d.querySelector(s); };
    q(".upd-ver").textContent = textoVersion() || "(sin datos de compilación)";
    var st = q(".upd-st"), notas = q(".upd-notas"), go = q(".upd-go2");
    notas.innerHTML = ""; go.hidden = true;
    if (estado.progreso && (estado.ocupado || estado.fallo)) { st.textContent = estado.progreso; st.className = "upd-st" + (estado.fallo ? " upd-err" : ""); }
    else if (estado.buscando) { st.textContent = "Buscando…"; st.className = "upd-st"; }
    else if (n) {
      var partes = ["Versión " + n.version + " disponible"]; if (n.fecha) partes.push(fechaLegible(n.fecha)); if (n.tamano) partes.push(tamanoLegible(n.tamano));
      st.textContent = partes.join(" · ") + " (instalada: " + n.instalada + ")"; st.className = "upd-st upd-ok";
      go.hidden = false; go.textContent = textoBoton; go.disabled = !!estado.ocupado;
      notas.innerHTML = mdSeguro(n.notas || "");
    } else if (estado.error) { st.textContent = estado.error; st.className = "upd-st upd-err"; }
    else if (LOCAL && !root.DOC_BUILD) { st.textContent = "Esta copia no lleva datos de compilación: no busca actualizaciones."; st.className = "upd-st"; }
    else if (!INSTALA && PLAT !== "extension") { st.textContent = "Esta versión se actualiza sola al abrirla."; st.className = "upd-st"; }
    else { st.textContent = "Tienes la última versión (" + B.version + ")."; st.className = "upd-st"; }
    q(".upd-buscar").disabled = !!estado.buscando || !!estado.ocupado;
  }

  var DOCUPD = {
    abrir: function () {
      var old = document.getElementById("updDlg"); if (old) old.remove();
      var d = document.createElement("div");
      d.id = "updDlg"; d.className = "dlg tool-dlg"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "updT");
      d.innerHTML = '<div class="box upd-box">' +
        '<div class="dlg-head"><h2 id="updT">Acerca de y actualizaciones</h2><button class="icon close" title="Cerrar (Esc)" aria-label="Cerrar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>' +
        '<p class="upd-name"><b>DOCPDF</b> <span class="upd-ver"></span></p>' +
        '<p class="upd-st" role="status"></p>' +
        '<div class="upd-notas"></div>' +
        '<div class="actions"><button type="button" class="primary upd-go2" hidden></button>' +
        '<button type="button" class="upd-buscar">Buscar actualizaciones</button>' +
        '<button type="button" class="upd-gh">Ver las versiones en GitHub</button></div>' +
        '<p class="muted small">Nunca se actualiza sin que lo pidas.</p></div>';
      document.body.appendChild(d);
      var cerrar = function () { d.remove(); document.removeEventListener("keydown", tecla, true); };
      var tecla = function (e) { if (e.key === "Escape") { e.stopPropagation(); cerrar(); } };
      document.addEventListener("keydown", tecla, true);
      d.querySelector(".close").onclick = cerrar;
      d.addEventListener("pointerdown", function (e) { if (e.target === d) cerrar(); });
      d.querySelector(".upd-buscar").onclick = function () { comprobar(true); };
      d.querySelector(".upd-gh").onclick = function () { abrirPagina(estado.nueva ? estado.nueva.pagina : VERSIONES); };
      d.querySelector(".upd-go2").onclick = actualizar;
      rellenar(d);
      d.querySelector(".upd-buscar").focus();
    },
    /** Para las pruebas de interfaz: enseña el aviso y el diálogo con datos simulados. */
    simular: function (n, extra) { estado.nueva = n; Object.assign(estado, extra || {}); estado.ocultoAviso = false; pintar(); },
    estado: estado, textoVersion: textoVersion, plataforma: PLAT
  };
  root.DOCUPD = DOCUPD;

  function montar() {
    // pie de la pantalla de inicio
    var drop = document.querySelector("#empty .drop");
    if (drop && !drop.querySelector(".upd-home")) {
      var p = document.createElement("p"); p.className = "upd-home muted small";
      p.innerHTML = (textoVersion() ? "Versión " + esc(B.version) + " · " : "") + '<button type="button" class="upd-link">Acerca de y actualizaciones</button><span class="upd-badge" hidden> ● nueva versión</span>';
      p.querySelector(".upd-link").onclick = DOCUPD.abrir;
      drop.appendChild(p);
    }
    // menú Herramientas
    var m = document.getElementById("toolsMenu");
    if (m && !m.querySelector('[data-k="about"]')) {
      var b = document.createElement("button"); b.setAttribute("role", "menuitem"); b.dataset.k = "about";
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg><span><b>Acerca de y actualizaciones</b><small>Versión instalada y novedades</small></span>';
      b.onclick = function () { m.hidden = true; DOCUPD.abrir(); };
      m.appendChild(b);
    }
    return !!(drop && m);
  }

  function arrancar() {
    var intentos = 0, t = setInterval(function () { if (montar() || ++intentos > 50) clearInterval(t); }, 200);
    if (NL && PLAT === "windows") setTimeout(function () {   // la versión anterior queda como .old hasta el siguiente arranque
      ioEscritorio().exePath().then(function (p) { if (p && SEGURA.test(p)) NL.os.execCommand(sh("windows", 'del /Q "' + p + '.old" 2>nul')); }).catch(function () {});
    }, 4000);
    if (LOCAL || (!INSTALA && PLAT !== "extension")) return;
    var cada = PLAT === "android" ? 5 * 60e3 : 6 * 3600e3;
    var arranque = PLAT === "android" ? 3000 : 5000;
    var intenta = function () {
      if (PLAT === "extension") { try { var ult = +localStorage.getItem("docpdf.updcheck") || 0; if (Date.now() - ult < cada) return; localStorage.setItem("docpdf.updcheck", String(Date.now())); } catch (e) {} }
      if (Date.now() - estado.ultima < cada || estado.ocupado) return;
      comprobar(false);
    };
    setTimeout(intenta, arranque);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) intenta(); });
    if (PLAT === "android") UPD.addListener("progreso", function (e) { progreso(e.texto, e.fallo); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrancar); else arrancar();
})(typeof window !== "undefined" ? window : globalThis);
