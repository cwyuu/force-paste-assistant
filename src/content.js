(function initializeForcePasteContentScript() {
  if (globalThis.__forcePasteAssistantContentLoaded) {
    return;
  }

  globalThis.__forcePasteAssistantContentLoaded = true;

  var state = {
    lastEditable: null,
    lastEditableAt: 0
  };

  document.addEventListener("contextmenu", rememberEditableFromEvent, true);
  document.addEventListener("focusin", rememberEditableFromEvent, true);
  document.addEventListener("selectionchange", rememberActiveEditable, true);

  globalThis.__forcePasteAssistant = {
    getLastEditable: function getLastEditable() {
      if (isUsableEditable(state.lastEditable)) {
        return state.lastEditable;
      }

      return null;
    },
    remember: function remember(element) {
      rememberEditable(element);
    }
  };

  function rememberEditableFromEvent(event) {
    var path = typeof event.composedPath === "function" ? event.composedPath() : [];
    var start = path.length > 0 ? path[0] : event.target;
    rememberEditable(findEditable(start));
  }

  function rememberActiveEditable() {
    rememberEditable(findEditable(getDeepActiveElement(document)));
  }

  function rememberEditable(element) {
    if (!isUsableEditable(element)) {
      return;
    }

    state.lastEditable = element;
    state.lastEditableAt = Date.now();
  }

  function findEditable(start) {
    var node = start;
    if (node && node.nodeType === Node.TEXT_NODE) {
      node = node.parentElement;
    }

    if (!(node instanceof Element)) {
      return null;
    }

    if (isUsableEditable(node)) {
      return normalizeEditable(node);
    }

    var closest = node.closest("input, textarea, [contenteditable], [role='textbox']");
    return isUsableEditable(closest) ? normalizeEditable(closest) : null;
  }

  function normalizeEditable(element) {
    if (!element) {
      return null;
    }

    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      return element;
    }

    if (element.isContentEditable) {
      return element.closest("[contenteditable]") || element;
    }

    return element;
  }

  function isUsableEditable(element) {
    if (!element || !element.isConnected) {
      return false;
    }

    if (element instanceof HTMLTextAreaElement) {
      return !element.disabled && !element.readOnly;
    }

    if (element instanceof HTMLInputElement) {
      return isEditableInput(element);
    }

    return element instanceof HTMLElement && element.isContentEditable;
  }

  function isEditableInput(input) {
    if (input.disabled || input.readOnly) {
      return false;
    }

    var type = (input.getAttribute("type") || "text").toLowerCase();
    return [
      "date",
      "datetime-local",
      "email",
      "month",
      "number",
      "password",
      "search",
      "tel",
      "text",
      "time",
      "url",
      "week"
    ].indexOf(type) !== -1;
  }

  function getDeepActiveElement(root) {
    var active = root.activeElement;
    while (active && active.shadowRoot && active.shadowRoot.activeElement) {
      active = active.shadowRoot.activeElement;
    }

    return active;
  }
})();
