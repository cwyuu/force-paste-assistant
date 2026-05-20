(async function runForcePaste() {
  if (globalThis.__forcePasteAssistantRunning) {
    return;
  }

  globalThis.__forcePasteAssistantRunning = true;

  try {
    var settings = await loadSettings();
    var target = resolveEditableTarget();

    if (!target) {
      notify("没有找到可输入的目标。请先点击输入框，再使用强制粘贴。", "error", settings);
      return;
    }

    focusTarget(target);

    var text = await readClipboardText(target);
    if (!text) {
      notify("剪贴板是空的。", "error", settings);
      return;
    }

    if (text.length > settings.maxChars) {
      notify("剪贴板文本超过 " + settings.maxChars + " 个字符。可在选项中调大限制。", "error", settings);
      return;
    }

    if (settings.clearBeforePaste) {
      selectAllTargetText(target);
    }

    var result = await insertClipboardText(target, text, settings);
    notify("已强制粘贴 " + text.length + " 个字符（" + result.method + "）。", "success", settings);
  } catch (error) {
    notify("强制粘贴失败：" + getErrorMessage(error), "error", globalThis.FORCE_PASTE_DEFAULTS || {});
  } finally {
    setTimeout(function clearRunningFlag() {
      globalThis.__forcePasteAssistantRunning = false;
    }, 50);
  }
})();

async function loadSettings() {
  var defaults = globalThis.FORCE_PASTE_DEFAULTS || {};
  var normalize = globalThis.normalizeForcePasteSettings || function identity(value) {
    return Object.assign({}, defaults, value || {});
  };

  if (!globalThis.chrome || !chrome.storage || !chrome.storage.sync) {
    return normalize(defaults);
  }

  return new Promise(function resolveSettings(resolve) {
    chrome.storage.sync.get(defaults, function handleSettings(items) {
      resolve(normalize(items));
    });
  });
}

async function readClipboardText(target) {
  var previousActive = getDeepActiveElement(document);
  var readError = null;

  if (navigator.clipboard && typeof navigator.clipboard.readText === "function") {
    try {
      var clipboardText = await navigator.clipboard.readText();
      focusTarget(target);
      return clipboardText;
    } catch (error) {
      readError = error;
      focusTarget(target);
    }
  }

  var pastedResult = readClipboardTextWithPasteCommand(previousActive);
  focusTarget(target);

  if (pastedResult.ok || pastedResult.text) {
    return pastedResult.text;
  }

  if (readError) {
    throw new Error("无法读取剪贴板。请确认扩展已获得剪贴板权限，并从右键菜单、扩展弹窗或快捷键触发。");
  }

  return "";
}

function readClipboardTextWithPasteCommand(previousActive) {
  var textarea = document.createElement("textarea");
  textarea.setAttribute("aria-hidden", "true");
  textarea.style.cssText = [
    "position: fixed",
    "left: -9999px",
    "top: 0",
    "width: 1px",
    "height: 1px",
    "opacity: 0",
    "pointer-events: none"
  ].join(";");

  document.documentElement.appendChild(textarea);
  textarea.focus();
  textarea.select();

  try {
    var ok = document.execCommand("paste");
  } catch (_error) {
    // The caller will surface an empty clipboard-style error.
    ok = false;
  }

  var text = textarea.value;
  textarea.remove();

  if (previousActive && typeof previousActive.focus === "function") {
    try {
      previousActive.focus({ preventScroll: true });
    } catch (_error) {
      previousActive.focus();
    }
  }

  return { ok: ok, text: text };
}

function resolveEditableTarget() {
  var candidates = [];
  var assistant = globalThis.__forcePasteAssistant;

  if (assistant && typeof assistant.getLastEditable === "function") {
    candidates.push(assistant.getLastEditable());
  }

  candidates.push(getDeepActiveElement(document));

  for (var index = 0; index < candidates.length; index += 1) {
    var target = findEditable(candidates[index]);
    if (target) {
      return target;
    }
  }

  return null;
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

function focusTarget(target) {
  if (!target || typeof target.focus !== "function") {
    return;
  }

  try {
    target.focus({ preventScroll: true });
  } catch (_error) {
    target.focus();
  }

  if (isFieldTarget(target)) {
    ensureFieldSelection(target);
  } else if (target.isContentEditable) {
    ensureEditableSelection(target);
  }
}

function ensureFieldSelection(field) {
  if (typeof field.selectionStart === "number" && typeof field.selectionEnd === "number") {
    return;
  }

  try {
    var end = field.value.length;
    field.setSelectionRange(end, end);
  } catch (_error) {
    // Some input types do not expose text selection APIs.
  }
}

function ensureEditableSelection(target) {
  var selection = target.ownerDocument.getSelection();
  if (selection && selection.rangeCount > 0 && target.contains(selection.anchorNode)) {
    return;
  }

  var range = target.ownerDocument.createRange();
  range.selectNodeContents(target);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function selectAllTargetText(target) {
  if (isFieldTarget(target)) {
    try {
      target.setSelectionRange(0, target.value.length);
    } catch (_error) {
      setNativeValue(target, "");
    }
    return;
  }

  if (target.isContentEditable) {
    var selection = target.ownerDocument.getSelection();
    var range = target.ownerDocument.createRange();
    range.selectNodeContents(target);
    selection.removeAllRanges();
    selection.addRange(range);
  }
}

async function insertClipboardText(target, text, settings) {
  if (settings.strategy === "direct") {
    insertDirect(target, text, "insertText");
    dispatchChange(target);
    return { method: "direct" };
  }

  if (settings.strategy === "smart" && tryExecCommandInsert(target, text)) {
    dispatchInput(target, text, "insertText");
    dispatchChange(target);
    return { method: "native insertText" };
  }

  await insertAsTyping(target, text, settings);
  dispatchChange(target);
  return { method: "typed" };
}

async function insertAsTyping(target, text, settings) {
  var pieces = splitIntoChunks(text, settings.chunkSize);

  for (var index = 0; index < pieces.length; index += 1) {
    var piece = pieces[index];

    if (settings.dispatchKeyboardEvents && piece.length === 1) {
      dispatchKeyboard(target, "keydown", piece);
      dispatchKeyboard(target, "keypress", piece);
    }

    dispatchBeforeInput(target, piece, "insertText");
    insertDirect(target, piece, "insertText");
    dispatchInput(target, piece, "insertText");

    if (settings.dispatchKeyboardEvents && piece.length === 1) {
      dispatchKeyboard(target, "keyup", piece);
    }

    if (settings.typingDelayMs > 0 && index < pieces.length - 1) {
      await sleep(settings.typingDelayMs);
    }
  }
}

function splitIntoChunks(text, chunkSize) {
  var size = Math.max(1, Number(chunkSize) || 1);
  var chunks = [];

  for (var index = 0; index < text.length; index += size) {
    chunks.push(text.slice(index, index + size));
  }

  return chunks;
}

function tryExecCommandInsert(target, text) {
  focusTarget(target);

  try {
    return document.execCommand("insertText", false, text) === true;
  } catch (_error) {
    return false;
  }
}

function insertDirect(target, text, inputType) {
  if (isFieldTarget(target)) {
    insertIntoField(target, text);
    return;
  }

  if (target.isContentEditable) {
    insertIntoContentEditable(target, text, inputType);
  }
}

function insertIntoField(field, text) {
  var value = field.value || "";
  var selection = getFieldSelection(field);
  var nextValue = value.slice(0, selection.start) + text + value.slice(selection.end);
  var nextCursor = selection.start + text.length;

  setNativeValue(field, nextValue);

  try {
    field.setSelectionRange(nextCursor, nextCursor);
  } catch (_error) {
    // Number/date-like fields may reject setSelectionRange.
  }
}

function getFieldSelection(field) {
  var value = field.value || "";
  var fallback = value.length;

  try {
    var start = typeof field.selectionStart === "number" ? field.selectionStart : fallback;
    var end = typeof field.selectionEnd === "number" ? field.selectionEnd : start;
    return { start: start, end: end };
  } catch (_error) {
    return { start: fallback, end: fallback };
  }
}

function setNativeValue(field, value) {
  var prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  var descriptor = Object.getOwnPropertyDescriptor(prototype, "value");

  if (descriptor && typeof descriptor.set === "function") {
    descriptor.set.call(field, value);
    return;
  }

  field.value = value;
}

function insertIntoContentEditable(target, text, inputType) {
  if (document.queryCommandSupported && document.queryCommandSupported("insertText")) {
    try {
      if (document.execCommand("insertText", false, text)) {
        return;
      }
    } catch (_error) {
      // Fall back to direct range manipulation below.
    }
  }

  var selection = target.ownerDocument.getSelection();
  var range = getSelectionRangeInside(target, selection);
  range.deleteContents();
  insertTextIntoRange(range, text, target.ownerDocument);
  selection.removeAllRanges();
  selection.addRange(range);

  dispatchBeforeInput(target, text, inputType);
}

function getSelectionRangeInside(target, selection) {
  if (selection && selection.rangeCount > 0) {
    var currentRange = selection.getRangeAt(0);
    if (target.contains(currentRange.commonAncestorContainer)) {
      return currentRange;
    }
  }

  var range = target.ownerDocument.createRange();
  range.selectNodeContents(target);
  range.collapse(false);
  return range;
}

function insertTextIntoRange(range, text, doc) {
  var lines = text.split("\n");

  lines.forEach(function insertLine(line, index) {
    if (index > 0) {
      var br = doc.createElement("br");
      range.insertNode(br);
      range.setStartAfter(br);
      range.collapse(true);
    }

    if (line) {
      var textNode = doc.createTextNode(line);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.collapse(true);
    }
  });
}

function isFieldTarget(target) {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

function dispatchBeforeInput(target, data, inputType) {
  var event = createInputEvent("beforeinput", data, inputType, true);
  target.dispatchEvent(event);
}

function dispatchInput(target, data, inputType) {
  var event = createInputEvent("input", data, inputType, false);
  target.dispatchEvent(event);
}

function createInputEvent(type, data, inputType, cancelable) {
  try {
    return new InputEvent(type, {
      bubbles: true,
      cancelable: cancelable,
      composed: true,
      data: data,
      inputType: inputType
    });
  } catch (_error) {
    var event = new Event(type, { bubbles: true, cancelable: cancelable, composed: true });
    event.data = data;
    event.inputType = inputType;
    return event;
  }
}

function dispatchKeyboard(target, type, char) {
  var eventInit = {
    bubbles: true,
    cancelable: true,
    composed: true,
    key: getKeyboardKey(char),
    code: getKeyboardCode(char),
    charCode: type === "keypress" ? char.charCodeAt(0) : 0,
    keyCode: getKeyCode(char),
    which: getKeyCode(char)
  };

  target.dispatchEvent(new KeyboardEvent(type, eventInit));
}

function getKeyboardKey(char) {
  if (char === "\n") {
    return "Enter";
  }

  if (char === "\t") {
    return "Tab";
  }

  return char;
}

function getKeyboardCode(char) {
  if (/^[a-z]$/i.test(char)) {
    return "Key" + char.toUpperCase();
  }

  if (/^[0-9]$/.test(char)) {
    return "Digit" + char;
  }

  if (char === "\n") {
    return "Enter";
  }

  if (char === " ") {
    return "Space";
  }

  return "";
}

function getKeyCode(char) {
  if (char === "\n") {
    return 13;
  }

  if (char === "\t") {
    return 9;
  }

  return char.length > 0 ? char.toUpperCase().charCodeAt(0) : 0;
}

function dispatchChange(target) {
  target.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
}

function sleep(ms) {
  return new Promise(function resolveAfterDelay(resolve) {
    setTimeout(resolve, ms);
  });
}

function notify(message, type, settings) {
  if (settings && settings.showToast === false) {
    return;
  }

  var existing = document.getElementById("__force_paste_toast__");
  if (existing) {
    existing.remove();
  }

  var toast = document.createElement("div");
  toast.id = "__force_paste_toast__";
  toast.textContent = message;
  toast.style.cssText = [
    "position: fixed",
    "z-index: 2147483647",
    "right: 18px",
    "bottom: 18px",
    "max-width: min(420px, calc(100vw - 36px))",
    "padding: 12px 14px",
    "border-radius: 8px",
    "box-shadow: 0 12px 32px rgba(15, 23, 42, 0.24)",
    "font: 14px/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    "color: #ffffff",
    "background: " + (type === "error" ? "#b42318" : "#136f63"),
    "white-space: pre-wrap"
  ].join(";");

  document.documentElement.appendChild(toast);
  setTimeout(function removeToast() {
    toast.remove();
  }, type === "error" ? 4200 : 2400);
}

function getErrorMessage(error) {
  if (error && typeof error.message === "string") {
    return error.message;
  }

  return String(error);
}
