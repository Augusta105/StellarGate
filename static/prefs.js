export const COLUMNS = ["id", "status", "amount", "asset", "memo", "created", "webhook"];
export const ALWAYS_VISIBLE = ["id", "status"];

const DEFAULTS = {
  autoRefresh: true,
  columns: {},
  idleMinutes: 30,
  pageSize: 25,
  refreshIntervalSec: 30,
  theme: "system",
  timezone: "local",
};

export function createPrefsStore(options = {}) {
  const storage = options.local;
  const key = "stellargate.prefs.v1";
  let value = { ...DEFAULTS };
  try {
    const parsed = JSON.parse(storage?.getItem(key) || "null");
    if (parsed && typeof parsed === "object") value = { ...value, ...parsed };
  } catch (_) {}
  return {
    get: () => ({ ...value, columns: { ...value.columns } }),
    update: (patch) => {
      value = { ...value, ...patch };
      try { storage?.setItem(key, JSON.stringify(value)); } catch (_) {}
      return { ...value, columns: { ...value.columns } };
    },
    reset: () => {
      value = { ...DEFAULTS, columns: {} };
      try { storage?.removeItem(key); } catch (_) {}
      return { ...value };
    },
  };
}
