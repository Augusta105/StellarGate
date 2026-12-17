import {
  defaultPrefs,
  loadPrefs,
  normalizePrefs,
  resetToDefaults,
  savePrefs,
} from "./state.js";

export const COLUMNS = ["status", "amount", "asset", "webhook", "memo", "created", "id"];
export const ALWAYS_VISIBLE = ["status", "id"];

export function createPrefsStore(options) {
  var storage = options && options.local;
  var value = loadPrefs(storage);
  return {
    get: function () { return value; },
    update: function (patch) {
      value = normalizePrefs(Object.assign({}, value, patch || {}));
      savePrefs(value, storage);
      return value;
    },
    reset: function () {
      value = resetToDefaults(storage);
      return value;
    },
  };
}

export { defaultPrefs };
