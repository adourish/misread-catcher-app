/* The extension's background part. The finder runs in each page now, so this only passes on the keyboard keys for
   the next and previous mark to the tab they were pressed in. */
"use strict";
chrome.commands.onCommand.addListener((command, tab) => {
  if (tab && tab.id != null) chrome.tabs.sendMessage(tab.id, { type: command }).catch(() => {});
});
