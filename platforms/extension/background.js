/* DOCA PDF Editor — redirige las pestañas de PDF al editor. Solo pestañas principales http(s)/file: los iframes y los blob: (p. ej. la impresión) no se tocan. */
const RULE_ID = 1;
async function enabled() { const { enabled = true } = await chrome.storage.local.get("enabled"); return enabled; }
async function applyRules() {
  const on = await enabled();
  const base = "chrome-extension://" + chrome.runtime.id + "/viewer.html?file=";
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [RULE_ID],
    addRules: on ? [{
      id: RULE_ID, priority: 1,
      action: { type: "redirect", redirect: { regexSubstitution: base + "\\1" } },
      condition: { regexFilter: "^((?:https?|file)://[^#]*\\.[pP][dD][fF](?:\\?[^#]*)?)(?:#.*)?$", resourceTypes: ["main_frame"] }
    }] : []
  });
  chrome.action.setBadgeText({ text: on ? "" : "off" });
  chrome.action.setBadgeBackgroundColor({ color: "#888" });
}
applyRules();
chrome.runtime.onInstalled.addListener(applyRules);
chrome.runtime.onStartup.addListener(applyRules);
chrome.storage.onChanged.addListener((c) => { if (c.enabled) applyRules(); });

/* abrir una pestaña en el visor nativo: regla de sesión que deja pasar esa pestaña */
async function bypass(tabId, url) {
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [100000 + tabId],
    addRules: [{ id: 100000 + tabId, priority: 10, action: { type: "allow" }, condition: { tabIds: [tabId], resourceTypes: ["main_frame"] } }]
  });
  const { bypassTabs = {} } = await chrome.storage.session.get("bypassTabs");
  bypassTabs[tabId] = true; await chrome.storage.session.set({ bypassTabs });
  await chrome.tabs.update(tabId, { url });
}
chrome.tabs.onRemoved.addListener(async (tabId) => {
  chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [100000 + tabId] }).catch(() => {});
  const { bypassTabs = {} } = await chrome.storage.session.get("bypassTabs");
  if (bypassTabs[tabId]) { delete bypassTabs[tabId]; chrome.storage.session.set({ bypassTabs }); }
});
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  (async () => {
    if (m.type === "shouldRedirect") {                       // detect.js: PDF sin extensión .pdf
      const { bypassTabs = {} } = await chrome.storage.session.get("bypassTabs");
      reply({ go: (await enabled()) && !bypassTabs[sender.tab && sender.tab.id] });
    } else if (m.type === "native" && m.tabId != null) { await bypass(m.tabId, m.url); reply({ ok: true }); }
    else reply({});
  })();
  return true;
});
