// Settings persisted per browser. Every storage access is guarded: the app must work when storage is blocked.
const STORAGE_KEY = 'blink.settings.v2';

export const defaults = {
  mode: 'glide',
  panelCollapsed: null, // null = not chosen yet; decided by screen width
  sound: true,
  glide: { trajectory: 'eight', theme: 'default', speed: 15 },
  blink: { style: 'paced', interval: 4 },
  palming: { minutes: 1, breathTicks: false },
  breaks: {
    enabled: true,
    everyMin: 20,
    breakSec: 30,
    longEnabled: true,
    longEveryMin: 60,
    longMin: 5,
    notify: false,
  },
};

function load() {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch {
    stored = {};
  }
  const result = {};
  for (const [key, value] of Object.entries(defaults)) {
    result[key] = value && typeof value === 'object'
      ? { ...value, ...(stored[key] && typeof stored[key] === 'object' ? stored[key] : {}) }
      : (key in stored ? stored[key] : value);
  }
  return result;
}

export const settings = load();

export function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable (private mode, blocked site data): settings last for this visit only
  }
}
