const MENU_ID_FORCE_PASTE = "force-paste";
const INJECT_FILES = ["src/defaults.js", "src/force-paste.js"];

chrome.runtime.onInstalled.addListener(setupContextMenu);
chrome.runtime.onStartup.addListener(setupContextMenu);

function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID_FORCE_PASTE,
      title: "强制粘贴",
      contexts: ["editable"]
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID_FORCE_PASTE) {
    return;
  }

  runForcePaste(tab, info.frameId).catch((error) => {
    console.warn("[Force Paste] failed from context menu:", error);
  });
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== MENU_ID_FORCE_PASTE) {
    return;
  }

  runForcePasteOnActiveTab().catch((error) => {
    console.warn("[Force Paste] failed from command:", error);
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== "FORCE_PASTE_ACTIVE_TAB") {
    return false;
  }

  runForcePasteOnActiveTab()
    .then(() => sendResponse({ ok: true }))
    .catch((error) => sendResponse({ ok: false, error: getErrorMessage(error) }));

  return true;
});

async function runForcePasteOnActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return runForcePaste(tab);
}

async function runForcePaste(tab, frameId) {
  if (!tab || typeof tab.id !== "number") {
    throw new Error("没有找到可用的当前标签页。");
  }

  if (!isInjectableUrl(tab.url)) {
    throw new Error("当前页面不允许扩展注入脚本。");
  }

  const target = { tabId: tab.id };
  if (Number.isInteger(frameId) && frameId >= 0) {
    target.frameIds = [frameId];
  }

  await chrome.scripting.executeScript({
    target,
    files: INJECT_FILES
  });
}

function isInjectableUrl(url) {
  if (!url) {
    return true;
  }

  return /^(https?:|file:)/i.test(url);
}

function getErrorMessage(error) {
  if (error && typeof error.message === "string") {
    return error.message;
  }

  return String(error);
}
