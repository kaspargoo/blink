// Blink coach: blink along with an animated eye.
// "paced" gives a quick full blink every few seconds; "full" walks through the full-blink exercise.
import { selectRow, rangeRow } from '../ui.js';
import { chime } from '../audio.js';

const STYLES = [['paced', 'Paced blinks'], ['full', 'Full-blink exercise']];

// Full-blink exercise: close gently, pause, squeeze softly, open, rest.
// openness: 1 = open, 0 = closed. squeeze adds a slight narrowing of the whole eye.
const FULL_PHASES = [
  { label: 'Close gently',   sec: 1.0, from: 1, to: 0, cue: 'close' },
  { label: 'Pause',          sec: 2.0, from: 0, to: 0 },
  { label: 'Squeeze softly', sec: 1.5, from: 0, to: 0, squeeze: true, cue: 'tick' },
  { label: 'Open',           sec: 0.8, from: 0, to: 1, cue: 'open' },
  { label: 'Rest',           sec: 3.0, from: 1, to: 1 },
];

// A quick natural blink: close 0.12 s, hold 0.08 s, open 0.18 s
const BLINK_CLOSE = 0.12;
const BLINK_HOLD = 0.08;
const BLINK_OPEN = 0.18;

const ease = (t) => t * t * (3 - 2 * t);

const EYE_SVG = `
<svg class="eye" viewBox="0 0 200 110" aria-hidden="true">
  <defs>
    <clipPath id="eyeClip"><path d="M10 55 Q100 -5 190 55 Q100 115 10 55Z"/></clipPath>
  </defs>
  <g class="eye-shape">
    <g clip-path="url(#eyeClip)">
      <rect x="0" y="0" width="200" height="110" class="sclera"/>
      <circle cx="100" cy="55" r="30" class="iris"/>
      <circle cx="100" cy="55" r="13" class="pupil"/>
      <circle cx="110" cy="45" r="5" class="glint"/>
      <rect class="lid upper" x="0" y="-110" width="200" height="110"/>
      <rect class="lid lower" x="0" y="110" width="200" height="110"/>
      <path class="lash" d="M12 57 Q100 82 188 57" opacity="0"/>
    </g>
    <path d="M10 55 Q100 -5 190 55 Q100 115 10 55Z" class="outline"/>
  </g>
</svg>`;

export function mount({ stage, controls, settings, save, options = {} }) {
  const cfg = { ...settings.blink, ...options };

  const root = document.createElement('div');
  root.className = 'mode-blink';
  root.innerHTML = `${EYE_SVG}<div class="mode-label" aria-live="polite"></div><div class="mode-sub"></div>`;
  stage.append(root);

  const upper = root.querySelector('.lid.upper');
  const lower = root.querySelector('.lid.lower');
  const shape = root.querySelector('.eye-shape');
  const lash = root.querySelector('.lash');
  const label = root.querySelector('.mode-label');
  const sub = root.querySelector('.mode-sub');

  function setOpenness(openness, squeeze = 0) {
    const closed = 1 - openness;
    // The upper lid travels most of the way down, the lower lid meets it a little below centre
    upper.setAttribute('y', String(-110 + closed * 68));
    lower.setAttribute('y', String(110 - closed * 52));
    lash.setAttribute('opacity', String(Math.max(0, (closed - 0.7) / 0.3)));
    shape.style.transform = `scale(${1 - squeeze * 0.06}, ${1 - squeeze * 0.12})`;
  }

  let elapsed = 0;
  let blinks = 0;
  let phaseIndex = -1;

  function reset() {
    elapsed = 0;
    blinks = 0;
    phaseIndex = -1;
    if (cfg.style === 'paced') {
      label.textContent = 'Blink with the eye';
      sub.textContent = 'Close your eyes fully each time.';
    } else {
      sub.textContent = settings.sound
        ? 'Do it with your eyes closed and follow the sounds: low bell to close, soft tick to squeeze, bright chime to open.'
        : 'Turn on sound cues in the settings to know when to open your eyes.';
    }
  }
  reset();

  function updatePaced() {
    const cycle = cfg.interval;
    const t = elapsed % cycle;
    const blinkStart = cycle - (BLINK_CLOSE + BLINK_HOLD + BLINK_OPEN);
    let openness = 1;
    if (t >= blinkStart) {
      const b = t - blinkStart;
      if (b < BLINK_CLOSE) openness = 1 - ease(b / BLINK_CLOSE);
      else if (b < BLINK_CLOSE + BLINK_HOLD) openness = 0;
      else openness = ease((b - BLINK_CLOSE - BLINK_HOLD) / BLINK_OPEN);
    }
    const count = Math.floor(elapsed / cycle);
    if (count !== blinks) {
      blinks = count;
      sub.textContent = `${blinks} blink${blinks === 1 ? '' : 's'}. Close your eyes fully each time.`;
    }
    setOpenness(openness);
  }

  const fullCycle = FULL_PHASES.reduce((sum, p) => sum + p.sec, 0);
  function updateFull() {
    let t = elapsed % fullCycle;
    for (const [i, phase] of FULL_PHASES.entries()) {
      if (t < phase.sec) {
        if (i !== phaseIndex) {
          phaseIndex = i;
          if (phase.cue && settings.sound) chime(phase.cue);
        }
        const k = ease(t / phase.sec);
        label.textContent = phase.label;
        const squeeze = phase.squeeze ? Math.sin(Math.PI * (t / phase.sec)) : 0;
        setOpenness(phase.from + (phase.to - phase.from) * k, squeeze);
        return;
      }
      t -= phase.sec;
    }
  }

  let paused = false;
  let last = performance.now();
  let frame = requestAnimationFrame(function loop(now) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (paused) return;
    elapsed += dt;
    if (cfg.style === 'paced') updatePaced();
    else updateFull();
  });

  if (controls) {
    const intervalRow = rangeRow('Every', { min: 2, max: 8, step: 0.5, value: cfg.interval, format: (v) => `${v} s` }, (v) => {
      cfg.interval = settings.blink.interval = v;
      save();
    });
    const syncRows = () => { intervalRow.hidden = cfg.style !== 'paced'; };
    controls.append(
      selectRow('Style', STYLES, cfg.style, (v) => {
        cfg.style = settings.blink.style = v;
        reset();
        syncRows();
        save();
      }),
      intervalRow,
    );
    syncRows();
  }

  return {
    setPaused(value) { paused = value; },
    destroy() {
      cancelAnimationFrame(frame);
      root.remove();
    },
  };
}
