/* PDF servido sin terminar en .pdf (p. ej. descargar.php?id=3): si el documento es un PDF, abrirlo en el editor. */
(() => {
  if (document.contentType !== "application/pdf") return;
  if (location.protocol !== "http:" && location.protocol !== "https:" && location.protocol !== "file:") return;
  chrome.runtime.sendMessage({ type: "shouldRedirect" }, (r) => {
    if (r && r.go) location.replace(chrome.runtime.getURL("viewer.html") + "?file=" + location.href);
  });
})();
