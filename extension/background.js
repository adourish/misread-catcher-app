/* The extension's background part. The finder runs in each page, so this only passes things on to the tab they
   belong to: the keyboard keys for the next and previous mark, the key to answer a mark, and the right-click menu's
   "Open in calm view" and "You missed this one" (that one only while the reader has feedback turned on). */
"use strict";
chrome.commands.onCommand.addListener((command, tab) => {
  if (tab && tab.id != null) chrome.tabs.sendMessage(tab.id, { type: command }).catch(() => {});
});

// The calm view's typefaces, from the extension's own folder: a page's script part can't read them itself
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== "font" || !/^[a-z0-9-]+\.woff2$/.test(msg.file)) return;
  fetch(chrome.runtime.getURL("fonts/" + msg.file)).then(r => r.arrayBuffer()).then(b => { let t = ""; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); reply(btoa(t)); }).catch(() => reply(""));
  return true;
});
const MENU = "missed", CALM = "calm-view";
function menu(on) {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: CALM, title: "Open in calm view", contexts: ["page", "selection", "link", "image"], documentUrlPatterns: ["http://*/*", "https://*/*"] });
    if (on) chrome.contextMenus.create({ id: MENU, title: "Misread Catcher: you missed this one", contexts: ["page", "selection"],
      documentUrlPatterns: ["http://*/*", "https://*/*"] });
  });
}
const sync = () => chrome.storage.local.get({ feedback: false }, v => menu(!!v.feedback));
chrome.runtime.onInstalled.addListener(sync);
chrome.runtime.onStartup.addListener(sync);
chrome.storage.onChanged.addListener((ch, area) => { if (area === "local" && ch.feedback) menu(!!ch.feedback.newValue); });
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === CALM && tab && tab.id != null) { chrome.tabs.sendMessage(tab.id, { type: "calm-view", pointed: true }, { frameId: 0 }).catch(() => {}); return; }
  if (info.menuItemId === MENU && tab && tab.id != null)
    chrome.tabs.sendMessage(tab.id, { type: "missed", text: info.selectionText || "" }, { frameId: info.frameId || 0 }).catch(() => {});
});
