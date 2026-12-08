/* Puente Android: los "download" con blob no funcionan en el WebView; se guardan en caché y se abre el menú Compartir/Guardar. */
(function(){
  var C = window.Capacitor; if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  delete window.showSaveFilePicker; delete window.showOpenFilePicker;
  var orig = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function(){
    var a = this;
    if (a.download && /^blob:/.test(a.href)) {
      fetch(a.href).then(function(r){return r.blob();}).then(function(b){
        return new Promise(function(res){var f=new FileReader();f.onload=function(){res(String(f.result).split(",")[1]);};f.readAsDataURL(b);});
      }).then(function(b64){
        var P = C.Plugins, name = a.download.replace(/[\\\/:*?"<>|]/g,"_");
        return P.Filesystem.writeFile({path:name,data:b64,directory:"CACHE"}).then(function(r){
          return P.Share.share({title:name,url:r.uri,dialogTitle:"Guardar o compartir"});
        });
      }).catch(function(e){ if (!/cancel/i.test(String(e&&e.message||e))) alert("No se pudo guardar: "+(e&&e.message||e)); });
      return;
    }
    return orig.apply(a, arguments);
  };
})();
