// Look-away breaks: a wall-clock schedule that runs alongside every mode.
// Browsers throttle timers in background tabs, so every check compares timestamps instead of counting ticks,
// and the "look back" cue is scheduled on the audio clock the moment a break starts.
import { heading, rangeRow, checkboxRow, button, formatClock } from './ui.js';
import { chime, isAudioReady } from './audio.js';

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
  const cueEl = overlay.querySelector('.break-cue');
  const clockEl = overlay.querySelector('.break-clock');
  const chip = document.getElementById('breakChip');

  let nextAt = Date.now() + cfg.everyMin * 60000;
  let lastLongAt = Date.now();
  let busy = false;      // the guided routine is running: hold breaks until it finishes
  let active = null;     // { endAt, cancelBackCue }
  let pending = false;   // a break fell due while hidden with no way to signal it: start it when the user returns

  const audible = () => settings.sound && isAudioReady();

  function reschedule() {
    nextAt = Date.now() + cfg.everyMin * 60000;
  }

  function showOverlay() {
    if (!active || overlay.classList.contains('visible')) return;
    overlay.classList.add('visible');
    onBreakChange?.(true);
    renderClock();
  }

  function hideOverlay() {
    if (!overlay.classList.contains('visible')) return;
    overlay.classList.remove('visible');
    onBreakChange?.(false);
  }

  function renderClock() {
    if (active) clockEl.textContent = formatClock((active.endAt - Date.now()) / 1000);
  }

  function notify(text, seconds) {
    if (!cfg.notify || !('Notification' in window) || Notification.permission !== 'granted') return false;
    const cue = audible() ? ' A chime tells you when to look back.' : '';
    const n = new Notification(`Blink: ${text.title.toLowerCase()} for ${formatClock(seconds)}`, {
      body: text.body + cue,
      tag: 'blink-break',
      silent: true, // our own cue plays instead
    });
    n.onclick = () => {
      window.focus();
      n.close();
      showOverlay();
    };
    return true;
  }

  function startBreak() {
    if (active) return;
    const now = Date.now();
    const long = cfg.longEnabled && now - lastLongAt >= cfg.longEveryMin * 60000;
    const text = long ? LONG_TEXT : SHORT_TEXT;
    const seconds = long ? cfg.longMin * 60 : cfg.breakSec;
    if (long) lastLongAt = now;
    reschedule();

    const hidden = document.hidden;
    const notified = hidden && notify(text, seconds);
    if (hidden && !notified && !audible()) {
      pending = true; // nothing can reach the user now
      return;
    }

    titleEl.textContent = text.title;
    bodyEl.textContent = text.body;
    cueEl.textContent = audible()
      ? 'Low bell: look away. Bright chime: look back.'
      : 'Turn on sound cues to hear when the break ends.';
    active = {
      endAt: now + seconds * 1000,
      cancelBackCue: settings.sound ? chime('open', seconds) : () => {},
    };
    if (settings.sound) chime('close');
    if (!hidden) showOverlay();
  }

  function finishBreak(completed) {
    if (!active) return;
    if (!completed) active.cancelBackCue();
    active = null;
    hideOverlay();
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
    if (document.hidden) return;
    if (pending) {
      pending = false;
      startBreak();
    } else {
      showOverlay(); // a break started while hidden and is still running: show its countdown
    }
    tick();
  });
  overlay.querySelector('.break-skip').addEventListener('click', () => finishBreak(false));
  const takeBreakNow = () => { if (!active && !busy) startBreak(); };
  chip.addEventListener('click', (e) => {
    if (e.detail > 0) chip.blur();
    takeBreakNow();
  });

  function renderControls(container) {
    const notifyNote = document.createElement('div');
    notifyNote.className = 'hint';

    const longRows = [
      rangeRow('Walk every', { min: 30, max: 120, step: 10, value: cfg.longEveryMin, format: (v) => `${v} min` }, (v) => {
        cfg.longEveryMin = v; save();
      }),
      rangeRow('Walk for', { min: 2, max: 15, value: cfg.longMin, format: (v) => `${v} min` }, (v) => {
        cfg.longMin = v; save();
      }),
    ];
    const rows = [
      rangeRow('Every', { min: 5, max: 60, value: cfg.everyMin, format: (v) => `${v} min` }, (v) => {
        cfg.everyMin = v; reschedule(); save(); tick();
      }),
      rangeRow('Look away', { min: 20, max: 120, step: 10, value: cfg.breakSec, format: (v) => `${v} s` }, (v) => {
        cfg.breakSec = v; save();
      }),
      checkboxRow('Walk break', cfg.longEnabled, (v) => { cfg.longEnabled = v; save(); sync(); }),
      ...longRows,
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
      button('Take a break now', takeBreakNow),
    ];
    function sync() {
      for (const r of rows) r.hidden = !cfg.enabled;
      for (const r of longRows) r.hidden = !cfg.enabled || !cfg.longEnabled;
    }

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
    isActive: () => Boolean(active),
    setBusy(value) {
      busy = value;
      if (!value) reschedule(); // the routine itself was a break: restart the countdown
      tick();
    },
    skip: () => finishBreak(false),
  };
}
