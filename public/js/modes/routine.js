// Guided routine: chains the other modes into one short session.
import { formatClock } from '../ui.js';
import { chime } from '../audio.js';

const STEPS = [
  // cue: what the sound at the start of the step asks for (see audio.js)
  { mode: 'glide',   label: 'Follow the circle',       sec: 40, cue: 'tick',  options: { trajectory: 'circle', speed: 12 } },
  { mode: 'glide',   label: 'Follow the figure eight', sec: 30, cue: 'tick',  options: { trajectory: 'eight', speed: 12 } },
  { mode: 'glide',   label: 'Jump between points',     sec: 30, cue: 'tick',  options: { trajectory: 'jump', speed: 10 } },
  { mode: 'rings',   label: 'Watch the centre dot',    sec: 30, cue: 'tick',
    options: { pattern: 'rings', contrast: 'soft', speed: 'slow', direction: 1, routine: true } },
  { mode: 'blink',   label: 'Full blinks',             sec: 40, cue: 'tick',  options: { style: 'full' } },
  { mode: 'palming', label: 'Palming',                 sec: 40, cue: 'close', options: { routine: true } },
  { mode: 'far',     label: 'Look far away',           sec: 30, cue: 'open' },
];
const TOTAL = STEPS.reduce((sum, s) => sum + s.sec, 0);

// A tiny built-in step: no animation, just the instruction
function mountFar({ stage }) {
  const root = document.createElement('div');
  root.className = 'mode-far';
  root.innerHTML = `
    <div class="mode-label">Look far away</div>
    <div class="mode-sub">Find something at least 6 metres away, ideally out of a window, and let your eyes rest on it.</div>`;
  stage.append(root);
  return { setPaused() {}, destroy() { root.remove(); } };
}

export function mount({ stage, settings, save, loadMode, breaks }) {
  const root = document.createElement('div');
  root.className = 'mode-routine';
  root.innerHTML = `
    <div class="routine-stage"></div>
    <div class="routine-start">
      <div class="mode-label">Guided routine</div>
      <div class="mode-sub">${STEPS.length} steps, about ${Math.round(TOTAL / 60)} minutes: follow, jump, moving rings, blink, palming and a look into the distance.
        A sound marks each step: a low bell before palming, a bright chime when it is time to open your eyes.</div>
      <button type="button" class="primary-button routine-go">Start</button>
    </div>
    <div class="routine-bar" hidden>
      <span class="routine-step"></span>
      <span class="routine-clock"></span>
      <button type="button" class="routine-skip">Skip step</button>
    </div>
    <div class="routine-progress" hidden><div></div></div>`;
  stage.append(root);

  const stepStage = root.querySelector('.routine-stage');
  const startScreen = root.querySelector('.routine-start');
  const bar = root.querySelector('.routine-bar');
  const stepEl = root.querySelector('.routine-step');
  const clockEl = root.querySelector('.routine-clock');
  const progress = root.querySelector('.routine-progress');
  const progressFill = progress.firstElementChild;

  let index = -1;
  let stepElapsed = 0;
  let current = null;
  let paused = false;
  let running = false;
  let destroyed = false;
  let switching = false;

  async function goTo(i) {
    switching = true;
    current?.destroy();
    current = null;
    index = i;
    stepElapsed = 0;
    if (i >= STEPS.length) return finish();

    const step = STEPS[i];
    stepEl.textContent = `${i + 1}/${STEPS.length} · ${step.label}`;
    if (i > 0 && settings.sound) chime(step.cue);

    const instance = step.mode === 'far'
      ? mountFar({ stage: stepStage })
      : (await loadMode(step.mode)).mount({ stage: stepStage, controls: null, settings, save, options: step.options });
    if (destroyed || index !== i) { instance.destroy(); return; }
    current = instance;
    current.setPaused(paused);
    switching = false;
  }

  function finish() {
    running = false;
    switching = false;
    breaks.setBusy(false);
    bar.hidden = true;
    progress.hidden = true;
    if (settings.sound) chime('done');
    startScreen.querySelector('.mode-label').textContent = 'Well done';
    startScreen.querySelector('.mode-sub').textContent = 'Routine complete. The break timer has restarted.';
    startScreen.querySelector('.routine-go').textContent = 'Again';
    startScreen.hidden = false;
  }

  root.querySelector('.routine-go').addEventListener('click', () => {
    startScreen.hidden = true;
    bar.hidden = false;
    progress.hidden = false;
    running = true;
    breaks.setBusy(true);
    goTo(0);
  });
  root.querySelector('.routine-skip').addEventListener('click', () => {
    if (running && !switching) goTo(index + 1);
  });

  let last = performance.now();
  let frame = requestAnimationFrame(function loop(now) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!running || paused || switching) return;
    stepElapsed += dt;
    const step = STEPS[index];
    clockEl.textContent = formatClock(step.sec - stepElapsed);
    const done = STEPS.slice(0, index).reduce((sum, s) => sum + s.sec, 0) + stepElapsed;
    progressFill.style.width = `${Math.min(100, (done / TOTAL) * 100)}%`;
    if (stepElapsed >= step.sec) goTo(index + 1);
  });

  return {
    setPaused(value) {
      paused = value;
      current?.setPaused(value);
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      current?.destroy();
      if (running) breaks.setBusy(false);
      root.remove();
    },
  };
}
