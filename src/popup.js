(function initializePopup() {
  var fields = {
    strategy: document.getElementById("strategy"),
    typingDelayMs: document.getElementById("typingDelayMs"),
    showToast: document.getElementById("showToast")
  };
  var status = document.getElementById("status");

  document.getElementById("pasteNow").addEventListener("click", pasteNow);
  document.getElementById("openOptions").addEventListener("click", function openOptions() {
    chrome.runtime.openOptionsPage();
  });

  Object.keys(fields).forEach(function bindAutosave(key) {
    fields[key].addEventListener("change", saveQuickSettings);
  });

  loadSettings();

  function loadSettings() {
    chrome.storage.sync.get(globalThis.FORCE_PASTE_DEFAULTS, function handleSettings(items) {
      var settings = globalThis.normalizeForcePasteSettings(items);
      fields.strategy.value = settings.strategy;
      fields.typingDelayMs.value = settings.typingDelayMs;
      fields.showToast.checked = settings.showToast;
    });
  }

  function saveQuickSettings() {
    var settings = {
      strategy: fields.strategy.value,
      typingDelayMs: Number(fields.typingDelayMs.value),
      showToast: fields.showToast.checked
    };

    chrome.storage.sync.set(settings, function showSaved() {
      setStatus("已保存");
    });
  }

  function pasteNow() {
    setStatus("执行中...");
    chrome.runtime.sendMessage({ type: "FORCE_PASTE_ACTIVE_TAB" }, function handleResponse(response) {
      if (chrome.runtime.lastError) {
        setStatus(chrome.runtime.lastError.message);
        return;
      }

      if (response && response.ok) {
        setStatus("已发送到当前页面");
        return;
      }

      setStatus(response && response.error ? response.error : "执行失败");
    });
  }

  function setStatus(message) {
    status.textContent = message;
    window.clearTimeout(setStatus.timer);
    setStatus.timer = window.setTimeout(function clearStatus() {
      status.textContent = "";
    }, 2200);
  }
})();
