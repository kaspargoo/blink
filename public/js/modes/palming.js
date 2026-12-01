// Palming: palms rest over closed eyes for a set time. The eyes are closed, so sound carries the session:
// low bell to start, optional soft ticks to pace the breath, bright chime to open the eyes.
import { selectRow, checkboxRow, formatClock } from '../ui.js';
import { chime } from '../audio.js';

const INHALE = 4; // seconds
const EXHALE = 6;
const DURATIONS = [[0.5, '30 s'], [1, '1 min'], [2, '2 min'], [3, '3 min'], [5, '5 min']];

const HOW_TO = 'Wash your hands, rub your palms together until warm, then cup them over your closed eyes. ' +
  'Rest the heels of your hands on your cheekbones and keep all pressure off the eyes.';

// In the guided routine (options.routine) the routine owns the timing and the start/end cues.
export function mount({ stage, controls, settings, save, options = {} }) {
  const cfg = { ...settings.palming, ...options };
  const inRoutine = Boolean(options.routine);

  const root = document.createElement('div');
  root.className = 'mode-palming';
  root.innerHTML = `
    <div class="breath-circle"></div>
    <div class="mode-label" aria-live="polite"></div>
    <div class="mode-clock"></div>
    <div class="mode-sub"></div>
    <button type="button" class="primary-button palming-go">Start</button>`;
  stage.append(root);

  const circle = root.querySelector('.breath-circle');
  const label = root.querySelector('.mode-label');
  const clock = root.querySelector('.mode-clock');
  const sub = root.querySelector('.mode-sub');
  const go = root.querySelector('.palming-go');

  let running = false;
  let elapsed = 0;
  let lastBreath = -1;
  let paused = false;

  function showIntro(title = 'Palming') {
    running = false;
    label.textContent = title;
    clock.textContent = '';
    sub.textContent = HOW_TO + (settings.sound
      ? ' A low bell starts the session, a bright chime tells you to open your eyes.'
      : ' Turn on sound cues in the settings to know when to open your eyes.');
    sub.classList.remove('faded');
    go.hidden = false;
    circle.style.transform = 'scale(0.55)';
  }

  function start() {
    running = true;
    elapsed = 0;
    lastBreath = -1;
    go.hidden = true;
    sub.textContent = inRoutine ? HOW_TO : 'Close your eyes now.';
    if (settings.sound && !inRoutine) chime('close');
  }

  function finish() {
    if (settings.sound) chime('open');
    showIntro('Open your eyes slowly');
    go.textContent = 'Again';
  }

  go.addEventListener('click', start);
  if (inRoutine) start();
  else showIntro();

  let last = performance.now();
  let frame = requestAnimationFrame(function loop(now) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (paused || !running) return;
    elapsed += dt;

    const breath = Math.floor(elapsed / (INHALE + EXHALE));
    const t = elapsed % (INHALE + EXHALE);
    const inhaling = t < INHALE;
    const k = inhaling ? t / INHALE : 1 - (t - INHALE) / EXHALE;
    circle.style.transform = `scale(${0.55 + (0.5 - Math.cos(Math.PI * k) / 2) * 0.45})`;
    label.textContent = inhaling ? 'Breathe in' : 'Breathe out';
    if (breath !== lastBreath) {
      if (lastBreath >= 0 && cfg.breathTicks && settings.sound) chime('tick');
      lastBreath = breath;
    }
    if (elapsed > 8) sub.classList.add('faded');

    if (!inRoutine) {
      const left = cfg.minutes * 60 - elapsed;
      clock.textContent = formatClock(left);
      if (left <= 0) finish();
    }
  });

  if (controls) {
    controls.append(
      selectRow('Duration', DURATIONS.map(([v, l]) => [String(v), l]), String(cfg.minutes), (v) => {
        cfg.minutes = settings.palming.minutes = Number(v);
        save();
      }),
      checkboxRow('Breath ticks', cfg.breathTicks, (v) => {
        cfg.breathTicks = settings.palming.breathTicks = v;
        save();
      }),
    );
  }

  return {
    setPaused(value) { paused = value; },
    destroy() {
      cancelAnimationFrame(frame);
      root.remove();
    },
  };
}
