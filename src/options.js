(function initializeOptions() {
  var fields = {
    strategy: document.getElementById("strategy"),
    typingDelayMs: document.getElementById("typingDelayMs"),
    chunkSize: document.getElementById("chunkSize"),
    maxChars: document.getElementById("maxChars"),
    dispatchKeyboardEvents: document.getElementById("dispatchKeyboardEvents"),
    clearBeforePaste: document.getElementById("clearBeforePaste"),
    showToast: document.getElementById("showToast")
  };
  var status = document.getElementById("status");

  document.getElementById("save").addEventListener("click", saveSettings);
  document.getElementById("reset").addEventListener("click", resetSettings);

  loadSettings();

  function loadSettings() {
    chrome.storage.sync.get(globalThis.FORCE_PASTE_DEFAULTS, function handleSettings(items) {
      renderSettings(globalThis.normalizeForcePasteSettings(items));
    });
  }

  function renderSettings(settings) {
    fields.strategy.value = settings.strategy;
    fields.typingDelayMs.value = settings.typingDelayMs;
    fields.chunkSize.value = settings.chunkSize;
    fields.maxChars.value = settings.maxChars;
    fields.dispatchKeyboardEvents.checked = settings.dispatchKeyboardEvents;
    fields.clearBeforePaste.checked = settings.clearBeforePaste;
    fields.showToast.checked = settings.showToast;
  }

  function readSettings() {
    return globalThis.normalizeForcePasteSettings({
      strategy: fields.strategy.value,
      typingDelayMs: fields.typingDelayMs.value,
      chunkSize: fields.chunkSize.value,
      maxChars: fields.maxChars.value,
      dispatchKeyboardEvents: fields.dispatchKeyboardEvents.checked,
      clearBeforePaste: fields.clearBeforePaste.checked,
      showToast: fields.showToast.checked
    });
  }

  function saveSettings() {
    var settings = readSettings();
    chrome.storage.sync.set(settings, function handleSaved() {
      renderSettings(settings);
      setStatus("已保存");
    });
  }

  function resetSettings() {
    var defaults = globalThis.normalizeForcePasteSettings(globalThis.FORCE_PASTE_DEFAULTS);
    chrome.storage.sync.set(defaults, function handleReset() {
      renderSettings(defaults);
      setStatus("已恢复默认");
    });
  }

  function setStatus(message) {
    status.textContent = message;
    window.clearTimeout(setStatus.timer);
    setStatus.timer = window.setTimeout(function clearStatus() {
      status.textContent = "";
    }, 2400);
  }
})();
