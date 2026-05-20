(function initializeForcePasteDefaults() {
  var DEFAULT_SETTINGS = {
    strategy: "typing",
    typingDelayMs: 12,
    chunkSize: 1,
    maxChars: 20000,
    showToast: true,
    dispatchKeyboardEvents: true,
    clearBeforePaste: false
  };

  var LIMITS = {
    typingDelayMs: { min: 0, max: 500 },
    chunkSize: { min: 1, max: 100 },
    maxChars: { min: 1, max: 500000 }
  };

  globalThis.FORCE_PASTE_DEFAULTS = DEFAULT_SETTINGS;
  globalThis.FORCE_PASTE_LIMITS = LIMITS;
  globalThis.normalizeForcePasteSettings = normalizeForcePasteSettings;

  function normalizeForcePasteSettings(input) {
    var source = input || {};
    var normalized = Object.assign({}, DEFAULT_SETTINGS);

    if (["typing", "smart", "direct"].indexOf(source.strategy) !== -1) {
      normalized.strategy = source.strategy;
    }

    normalized.typingDelayMs = clampInteger(
      source.typingDelayMs,
      LIMITS.typingDelayMs.min,
      LIMITS.typingDelayMs.max,
      DEFAULT_SETTINGS.typingDelayMs
    );
    normalized.chunkSize = clampInteger(
      source.chunkSize,
      LIMITS.chunkSize.min,
      LIMITS.chunkSize.max,
      DEFAULT_SETTINGS.chunkSize
    );
    normalized.maxChars = clampInteger(
      source.maxChars,
      LIMITS.maxChars.min,
      LIMITS.maxChars.max,
      DEFAULT_SETTINGS.maxChars
    );

    normalized.showToast = source.showToast !== false;
    normalized.dispatchKeyboardEvents = source.dispatchKeyboardEvents !== false;
    normalized.clearBeforePaste = source.clearBeforePaste === true;

    return normalized;
  }

  function clampInteger(value, min, max, fallback) {
    var number = Number(value);
    if (!Number.isFinite(number)) {
      return fallback;
    }

    return Math.min(max, Math.max(min, Math.round(number)));
  }
})();
