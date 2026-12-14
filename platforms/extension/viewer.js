/* Página de la extensión: descarga el PDF y se lo pasa al editor (en un marco aislado), y atiende guardar / imprimir / ajustes. */
(async () => {
  const q = location.search.startsWith("?file=") ? location.search.slice(6) : "";
  const msg = document.getElementById("msg");
  const say = (html) => { msg.innerHTML = html; msg.style.display = "flex"; };
  const store = (await chrome.storage.local.get("ls")).ls || {};
  const fr = document.createElement("iframe");
  fr.setAttribute("allow", "clipboard-read; clipboard-write; fullscreen");
  fr.src = "editor.html?ls=" + encodeURIComponent(JSON.stringify(store));
  document.body.append(fr);
  let name = "documento.pdf", bytes = null;
  try { name = decodeURIComponent(q.split(/[?#]/)[0].split("/").pop()) || name; } catch (e) {}
  if (!/\.pdf$/i.test(name)) name += ".pdf";
  document.title = name + " — DOCA PDF Editor";

  const fetchP = (async () => {
    if (!q) throw new Error("Falta la dirección del PDF.");
    const r = await fetch(q, { credentials: "include" });
    if (!r.ok) throw new Error("El servidor respondió " + r.status + ".");
    return new Uint8Array(await r.arrayBuffer());
  })().then((b) => { bytes = b; }, (e) => {
    const local = q.startsWith("file:");
    say(local
      ? "No se puede leer el archivo local.<br>Activa <b>«Permitir acceso a URL de archivos»</b> en chrome://extensions → DOCA PDF Editor → Detalles, y recarga."
      : "No se ha podido descargar el PDF.<br>" + String(e.message || e) + '<br><a href="' + q.replace(/"/g, "") + '">Abrirlo en el visor del navegador</a>');
  });

  let ready = false;
  const send = () => { if (ready && bytes) { fr.contentWindow.postMessage({ pdfe: "open", name, bytes }, "*", [bytes.buffer]); bytes = null; } };
  const dl = (b, n) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([b])); a.download = n; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
  window.addEventListener("message", (e) => {
    if (e.source !== fr.contentWindow || !e.data || !e.data.pdfe) return;
    const m = e.data;
    if (m.pdfe === "ready") { ready = true; fetchP.then(send); }
    else if (m.pdfe === "save") dl(m.bytes, m.name);
    else if (m.pdfe === "ls") chrome.storage.local.get("ls").then(({ ls = {} }) => { if (m.value == null) delete ls[m.key]; else ls[m.key] = m.value; chrome.storage.local.set({ ls }); });
    else if (m.pdfe === "print") {
      const url = URL.createObjectURL(new Blob([m.bytes], { type: "application/pdf" }));
      const p = document.createElement("iframe");
      p.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
      let done = false;
      const fb = () => { window.open(url, "_blank"); };
      p.onload = () => { if (done) return; done = true; setTimeout(() => { try { p.contentWindow.focus(); p.contentWindow.print(); } catch (err) { fb(); } }, 500); };
      p.src = url; document.body.append(p);
      setTimeout(() => { if (!done) { done = true; fb(); } }, 8000);
      setTimeout(() => { p.remove(); URL.revokeObjectURL(url); }, 180000);
    }
  });
})();
