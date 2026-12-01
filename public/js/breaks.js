// Breaks: two independent wall-clock schedules that run alongside every mode, short look-away breaks and longer
// walk breaks, each with its own switch and its own look. A walk also counts as a look-away break.
// Browsers throttle timers in background tabs, so every check compares timestamps instead of counting ticks,
// and the "look back" cue is scheduled on the audio clock the moment a break starts.
import { heading, rangeRow, checkboxRow, button, formatClock } from './ui.js';
import { chime, isAudioReady } from './audio.js';

const AWAY_RESET_MS = 10 * 60 * 1000; // overdue by this much: the user was away (or the laptop slept), restart the schedule

const KINDS = {
  look: {
    title: 'Look far away',
    body: 'Find something at least 6 metres away, ideally out of a window, and let your eyes rest on it. Blink a few times.',
    chip: 'Look away',
    // a horizon: hills and a sun far away
    icon: `<svg viewBox="0 0 120 64" aria-hidden="true"><circle cx="88" cy="18" r="9" fill="currentColor" opacity="0.6"/>
      <path d="M0 58 L30 30 L52 48 L74 22 L120 58 Z" fill="currentColor" opacity="0.35"/>
      <line x1="2" y1="58" x2="118" y2="58" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
  },
  walk: {
    title: 'Stand up and walk',
    body: 'Step away from the screen: walk around, look out of a window, get some water.',
    chip: 'Walk',
    // a walking figure
    icon: `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="5"
      stroke-linecap="round" stroke-linejoin="round"><circle cx="34" cy="9" r="5" fill="currentColor" stroke="none"/>
      <path d="M32 20 L28 38 L18 58 M28 38 L38 46 L42 60 M31 22 L20 30 L14 40 M31 22 L40 32 L50 34"/></svg>`,
  },
};

export function createBreaks({ settings, save, onBreakChange }) {
  const cfg = settings.breaks;
  const overlay = document.getElementById('breakOverlay');
  const iconEl = overlay.querySelector('.break-icon');
  const titleEl = overlay.querySelector('.break-title');
  const bodyEl = overlay.querySelector('.break-body');
  const cueEl = overlay.querySelector('.break-cue');
  const clockEl = overlay.querySelector('.break-clock');
  const chip = document.getElementById('breakChip');

  const enabled = { look: () => cfg.enabled, walk: () => cfg.longEnabled };
  const next = {
    look: Date.now() + cfg.everyMin * 60000,
    walk: Date.now() + cfg.longEveryMin * 60000,
  };
  let busy = false;      // the guided routine is running: hold breaks until it finishes
  let active = null;     // { kind, endAt, cancelBackCue }
  let pending = null;    // a break fell due while hidden with no way to signal it: start it when the user returns

  const audible = () => settings.sound && isAudioReady();

  function reschedule(kind) {
    if (kind !== 'walk') next.look = Date.now() + cfg.everyMin * 60000;
    if (kind !== 'look') next.walk = Date.now() + cfg.longEveryMin * 60000;
  }

  // The next enabled break, or null when both are off
  function upcoming() {
    const kinds = Object.keys(next).filter((k) => enabled[k]());
    if (!kinds.length) return null;
    return kinds.reduce((a, b) => (next[b] < next[a] ? b : a));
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
    const cue = audible() ? ' A chime tells you when to come back.' : '';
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

  function startBreak(kind) {
    if (active) return;
    const now = Date.now();
    const text = KINDS[kind];
    const seconds = kind === 'walk' ? cfg.longMin * 60 : cfg.breakSec;
    reschedule(kind);
    // A walk rests the eyes too: the next look-away break counts from its end
    if (kind === 'walk') next.look = Math.max(next.look, now + seconds * 1000 + cfg.everyMin * 60000);

    const hidden = document.hidden;
    const notified = hidden && notify(text, seconds);
    if (hidden && !notified && !audible()) {
      pending = kind; // nothing can reach the user now
      return;
    }

    overlay.dataset.kind = kind;
    iconEl.innerHTML = text.icon;
    titleEl.textContent = text.title;
    bodyEl.textContent = text.body;
    cueEl.textContent = !audible() ? 'Turn on sound cues to hear when the break ends.'
      : kind === 'walk' ? 'A bright chime calls you back.'
        : 'Low bell: look away. Bright chime: look back.';
    active = {
      kind,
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

    const kind = upcoming();
    if (!kind) {
      chip.hidden = true;
      return;
    }
    if (now - next[kind] > AWAY_RESET_MS) {
      reschedule();
    } else if (now >= next[kind] && !busy && !active) {
      startBreak(kind);
    }
    const shown = upcoming();
    chip.hidden = false;
    chip.dataset.kind = shown;
    chip.textContent = busy ? 'Breaks on hold' : `${KINDS[shown].chip} in ${formatClock((next[shown] - now) / 1000)}`;
  }

  setInterval(tick, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (pending) {
      const kind = pending;
      pending = null;
      startBreak(kind);
    } else {
      showOverlay(); // a break started while hidden and is still running: show its countdown
    }
    tick();
  });
  overlay.querySelector('.break-skip').addEventListener('click', () => finishBreak(false));
  const takeBreakNow = (kind) => { if (!active && !busy) startBreak(kind); };
  chip.addEventListener('click', (e) => {
    if (e.detail > 0) chip.blur();
    const kind = upcoming();
    if (kind) takeBreakNow(kind);
  });

  // Two sections for the break area of the panel; the notification switch goes with the sound settings
  function renderControls(container, alertsContainer) {
    function section(kind, title, enabledKey, rows) {
      rows.push(button(kind === 'walk' ? 'Walk now' : 'Look away now', () => takeBreakNow(kind)));
      const sync = () => { for (const r of rows) r.hidden = !cfg[enabledKey]; };
      container.append(
        heading(title),
        checkboxRow('Remind me', cfg[enabledKey], (v) => {
          cfg[enabledKey] = v;
          reschedule(kind);
          save();
          sync();
          tick();
        }),
        ...rows,
      );
      sync();
    }

    section('look', 'Look-away breaks', 'enabled', [
      rangeRow('Every', { min: 5, max: 60, value: cfg.everyMin, format: (v) => `${v} min` }, (v) => {
        cfg.everyMin = v; reschedule('look'); save(); tick();
      }),
      rangeRow('Look away for', { min: 20, max: 120, step: 10, value: cfg.breakSec, format: (v) => `${v} s` }, (v) => {
        cfg.breakSec = v; save();
      }),
    ]);

    section('walk', 'Walk breaks', 'longEnabled', [
      rangeRow('Every', { min: 30, max: 120, step: 10, value: cfg.longEveryMin, format: (v) => `${v} min` }, (v) => {
        cfg.longEveryMin = v; reschedule('walk'); save(); tick();
      }),
      rangeRow('Walk for', { min: 2, max: 15, value: cfg.longMin, format: (v) => `${v} min` }, (v) => {
        cfg.longMin = v; save();
      }),
    ]);

    const notifyNote = document.createElement('div');
    notifyNote.className = 'hint';
    alertsContainer.append(
      checkboxRow('Break notifications', cfg.notify, async (v, input) => {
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
    );
  }

  tick();

  return {
    renderControls,
    isActive: () => Boolean(active),
    setBusy(value) {
      busy = value;
      if (!value) reschedule('look'); // the routine itself was a look-away break: restart that countdown
      tick();
    },
    skip: () => finishBreak(false),
  };
}
