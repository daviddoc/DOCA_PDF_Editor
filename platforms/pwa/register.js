/* PWA: registra el service worker y abre los PDF que lleguen desde el sistema ("Abrir con…") */
(function () {
  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) navigator.serviceWorker.register("sw.js").catch(function () {});
  if (!("launchQueue" in window)) return;
  window.launchQueue.setConsumer(async function (params) {
    if (!params.files || !params.files.length) return;
    try {
      var h = params.files[0], f = await h.getFile();
      var inp = document.getElementById("fileInput"); if (!inp) return;
      var dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files;
      inp.dispatchEvent(new Event("change", { bubbles: true }));
    } catch (e) {}
  });
})();
