// Look-away breaks: a wall-clock schedule that runs alongside every mode.
// Browsers throttle timers in background tabs, so every check compares timestamps instead of counting ticks.
import { heading, rangeRow, checkboxRow, button, formatClock } from './ui.js';
import { chime } from './audio.js';

const AWAY_RESET_MS = 10 * 60 * 1000; // overdue by this much: the user was away (or the laptop slept), restart the schedule

const SHORT_TEXT = {
  title: 'Look far away',
  body: 'Find something at least 6 metres away, ideally out of a window, and let your eyes rest on it. Blink a few times.',
};
const LONG_TEXT = {
  title: 'Stand up and walk',
  body: 'Step away from the screen: walk around, look out of a window, get some water.',
};

export function createBreaks({ settings, save, onBreakChange }) {
  const cfg = settings.breaks;
  const overlay = document.getElementById('breakOverlay');
  const titleEl = overlay.querySelector('.break-title');
  const bodyEl = overlay.querySelector('.break-body');
  const clockEl = overlay.querySelector('.break-clock');
  const chip = document.getElementById('breakChip');

  let nextAt = Date.now() + cfg.everyMin * 60000;
  let lastLongAt = Date.now();
  let busy = false;           // the guided routine is running: hold breaks until it finishes
  let active = null;          // { endAt, resolve }
  let missedWhileHidden = false;

  function reschedule() {
    nextAt = Date.now() + cfg.everyMin * 60000;
  }

  function isLongDue(now) {
    return cfg.longEnabled && now - lastLongAt >= cfg.longEveryMin * 60000;
  }

  // Shows the full-screen countdown. Resolves when it ends or is skipped.
  function showLookAway(seconds, text = SHORT_TEXT) {
    if (active) return Promise.resolve();
    titleEl.textContent = text.title;
    bodyEl.textContent = text.body;
    overlay.classList.add('visible');
    onBreakChange?.(true);
    if (cfg.sound) chime('start');
    return new Promise((resolve) => {
      active = { endAt: Date.now() + seconds * 1000, resolve };
      renderClock();
    });
  }

  function finishBreak(completed) {
    if (!active) return;
    const { resolve } = active;
    active = null;
    overlay.classList.remove('visible');
    onBreakChange?.(false);
    if (completed && cfg.sound) chime('end');
    resolve(completed);
  }

  function renderClock() {
    if (active) clockEl.textContent = formatClock((active.endAt - Date.now()) / 1000);
  }

  function notify(text, seconds) {
    if (!cfg.notify || !('Notification' in window) || Notification.permission !== 'granted') return false;
    const n = new Notification(`Blink: ${text.title.toLowerCase()}`, {
      body: `${text.body} (${formatClock(seconds)})`,
      tag: 'blink-break',
      silent: true, // our own chime plays instead
    });
    n.onclick = () => {
      window.focus();
      n.close();
      startBreak(true);
    };
    return true;
  }

  function startBreak(force = false) {
    const now = Date.now();
    const long = isLongDue(now);
    const text = long ? LONG_TEXT : SHORT_TEXT;
    const seconds = long ? cfg.longMin * 60 : cfg.breakSec;
    if (long) lastLongAt = now;
    reschedule();

    if (document.hidden && !force) {
      // The user is in another app: a notification is the reminder. Without one, show the break when they return.
      const notified = notify(text, seconds);
      if (cfg.sound) chime('start');
      missedWhileHidden = !notified;
      return;
    }
    showLookAway(seconds, text);
  }

  function tick() {
    const now = Date.now();
    renderClock();
    if (active && now >= active.endAt) finishBreak(true);

    if (!cfg.enabled) {
      chip.hidden = true;
      return;
    }
    if (now - nextAt > AWAY_RESET_MS) {
      reschedule();
      lastLongAt = now;
    } else if (now >= nextAt && !busy && !active) {
      startBreak();
    }
    chip.hidden = false;
    chip.textContent = busy ? 'Breaks on hold' : `Break in ${formatClock((nextAt - Date.now()) / 1000)}`;
  }

  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && missedWhileHidden) {
      missedWhileHidden = false;
      startBreak(true);
    }
    tick();
  });
  overlay.querySelector('.break-skip').addEventListener('click', () => finishBreak(false));
  chip.addEventListener('click', (e) => {
    if (e.detail > 0) chip.blur();
    if (!active && !busy) startBreak(true);
  });

  function renderControls(container) {
    const rows = [];
    const sync = () => {
      for (const r of rows) r.hidden = !cfg.enabled;
      longRows.forEach((r) => { r.hidden = !cfg.enabled || !cfg.longEnabled; });
    };
    const notifyNote = document.createElement('div');
    notifyNote.className = 'hint';

    rows.push(
      rangeRow('Every', { min: 5, max: 60, value: cfg.everyMin, format: (v) => `${v} min` }, (v) => {
        cfg.everyMin = v; reschedule(); save(); tick();
      }),
      rangeRow('Look away', { min: 20, max: 120, step: 10, value: cfg.breakSec, format: (v) => `${v} s` }, (v) => {
        cfg.breakSec = v; save();
      }),
      checkboxRow('Walk break', cfg.longEnabled, (v) => { cfg.longEnabled = v; save(); sync(); }),
    );
    const longRows = [
      rangeRow('Walk every', { min: 30, max: 120, step: 10, value: cfg.longEveryMin, format: (v) => `${v} min` }, (v) => {
        cfg.longEveryMin = v; save();
      }),
      rangeRow('Walk for', { min: 2, max: 15, value: cfg.longMin, format: (v) => `${v} min` }, (v) => {
        cfg.longMin = v; save();
      }),
    ];
    rows.push(...longRows,
      checkboxRow('Sound', cfg.sound, (v) => { cfg.sound = v; save(); }),
      checkboxRow('Notifications', cfg.notify, async (v, input) => {
        notifyNote.textContent = '';
        if (v) {
          if (!('Notification' in window)) {
            notifyNote.textContent = 'This browser does not support notifications.';
            input.checked = false;
            return;
          }
          const permission = await Notification.requestPermission();
          if (permission !== 'granted') {
            notifyNote.textContent = 'Notifications are blocked. Allow them in the site settings of your browser.';
            input.checked = false;
            return;
          }
        }
        cfg.notify = v;
        save();
      }),
      notifyNote,
      button('Take a break now', () => { if (!active && !busy) startBreak(true); }),
    );

    container.append(
      heading('Look-away breaks'),
      checkboxRow('Remind me', cfg.enabled, (v) => { cfg.enabled = v; reschedule(); save(); sync(); tick(); }),
      ...rows,
    );
    sync();
  }

  tick();

  return {
    renderControls,
    showLookAway,
    isActive: () => Boolean(active),
    setBusy(value) {
      busy = value;
      if (!value) reschedule(); // the routine itself was a break: restart the countdown
      tick();
    },
    skip: () => finishBreak(false),
  };
}
