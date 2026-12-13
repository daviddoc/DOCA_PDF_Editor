const on = document.getElementById("on"), nat = document.getElementById("native");
chrome.storage.local.get("enabled").then(({ enabled = true }) => { on.checked = enabled; });
on.onchange = () => chrome.storage.local.set({ enabled: on.checked });
chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
  if (tab && tab.url && tab.url.startsWith(chrome.runtime.getURL("viewer.html"))) {
    nat.disabled = false;
    nat.onclick = async () => { await chrome.runtime.sendMessage({ type: "native", tabId: tab.id, url: tab.url.slice(chrome.runtime.getURL("viewer.html?file=").length) }); window.close(); };
  }
});
