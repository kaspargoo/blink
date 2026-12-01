// Rings: full-screen moving patterns for the motion aftereffect. Stare at the centre dot while the pattern moves;
// when it stops, the still pattern (and the room, if you look up) seems to drift the other way for a few seconds.
// Patterns: rings (expand or contract), spiral, wheel (a rotating radial checkerboard) and stripes (drift sideways).
// Safety: any point on screen changes between light and dark at most 3 times per second, the photosensitivity
// flash limit; high contrast sits behind the pattern warning. The guided routine uses the soft, slow variant.
import { selectRow, formatClock } from '../ui.js';
import { chime } from '../audio.js';
import { progressBar, showSummary, warnPatterns } from '../session.js';

const PERIOD = 48;          // CSS px: one light and one dark band
const SPIRAL_ARMS = 4;
const WHEEL_PAIRS = 12;     // light and dark sector pairs around the wheel
const STILL_SECONDS = 10;
const PATTERNS = {
  rings:   { name: 'Rings',   directions: [['1', 'Outward'], ['-1', 'Inward']] },
  spiral:  { name: 'Spiral',  directions: [['1', 'Clockwise'], ['-1', 'Anticlockwise']] },
  wheel:   { name: 'Wheel',   directions: [['1', 'Clockwise'], ['-1', 'Anticlockwise']] },
  stripes: { name: 'Stripes', directions: [['1', 'Right'], ['-1', 'Left']] },
};
const SPEEDS = [['slow', 'Slow'], ['medium', 'Medium'], ['fast', 'Fast']];
const HZ = { slow: 1, medium: 2, fast: 3 }; // light-dark changes per second at any point
const CONTRASTS = [['full', 'Black and white'], ['soft', 'Soft']];
const COLORS = { full: ['#000000', '#ffffff', '#808080'], soft: ['#0d141b', '#2c4a52', '#1c2f36'] }; // dark, light, centre
const WATCH = [[20, '20 s'], [30, '30 s'], [45, '45 s'], [60, '60 s']];
const ROUNDS = [[1, '1'], [3, '3'], [5, '5']];

export function mount({ stage, controls, settings, save, options = {} }) {
  const cfg = { ...settings.rings, ...options };
  if (!PATTERNS[cfg.pattern]) cfg.pattern = 'rings';
  if (cfg.direction !== -1) cfg.direction = 1;
  if (!HZ[cfg.speed]) cfg.speed = 'medium';
  const inRoutine = Boolean(options.routine);

  const root = document.createElement('div');
  root.className = 'mode-rings';
  stage.append(root);

  const canvas = document.createElement('canvas');
  canvas.className = 'rings-canvas';
  const ctx = canvas.getContext('2d');
  let still = null;    // offscreen image for the rotating patterns (spiral, wheel)
  let stillKey = '';
  let phase = 0;       // in cycles: 1 = the pattern moved by one light-dark period
  let frame = 0;
  let paused = false;
  let drawing = false; // the canvas is on screen

  // ---------- Drawing ----------
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(stage.clientWidth * dpr);
    canvas.height = Math.round(stage.clientHeight * dpr);
    canvas.style.width = `${stage.clientWidth}px`;
    canvas.style.height = `${stage.clientHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (drawing) draw();
  }
  window.addEventListener('resize', resize);

  // Spiral and wheel are drawn once into a square image and rotated each frame
  function rotatingImage() {
    const size = Math.ceil(Math.hypot(stage.clientWidth, stage.clientHeight));
    const key = `${cfg.pattern}|${cfg.contrast}|${size}`;
    if (key === stillKey) return still;
    const [dark, light] = COLORS[cfg.contrast].map(hexToRgb);
    still = document.createElement('canvas');
    still.width = still.height = size;
    const c = still.getContext('2d');
    const img = c.createImageData(size, size);
    const half = size / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - half + 0.5;
        const dy = y - half + 0.5;
        const r = Math.hypot(dx, dy);
        const turn = Math.atan2(dy, dx) / (2 * Math.PI) + 0.5; // 0..1 around the centre
        const on = cfg.pattern === 'spiral'
          ? (r / PERIOD + turn * SPIRAL_ARMS) % 1 < 0.5
          : (Math.floor(turn * WHEEL_PAIRS * 2) + Math.floor(r / PERIOD)) % 2 === 0;
        const rgb = on ? light : dark;
        const i = (y * size + x) * 4;
        img.data[i] = rgb[0]; img.data[i + 1] = rgb[1]; img.data[i + 2] = rgb[2]; img.data[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    stillKey = key;
    return still;
  }

  function draw() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    const cx = w / 2;
    const cy = h / 2;
    const [dark, light, centre] = COLORS[cfg.contrast];
    const p = ((phase % 1) + 1) % 1;
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = light;

    if (cfg.pattern === 'rings') {
      const maxR = Math.hypot(cx, cy);
      for (let inner = p * PERIOD - PERIOD; inner < maxR; inner += PERIOD) {
        const outer = inner + PERIOD / 2;
        if (outer <= 0) continue;
        ctx.beginPath();
        ctx.arc(cx, cy, outer, 0, Math.PI * 2);
        if (inner > 0) ctx.arc(cx, cy, inner, 0, Math.PI * 2, true);
        ctx.fill();
      }
    } else if (cfg.pattern === 'stripes') {
      for (let x = p * PERIOD - PERIOD; x < w; x += PERIOD) ctx.fillRect(x, 0, PERIOD / 2, h);
    } else {
      const img = rotatingImage();
      const repeats = cfg.pattern === 'spiral' ? SPIRAL_ARMS : WHEEL_PAIRS;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((p * 2 * Math.PI) / repeats);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    }

    // Calm centre with a red fixation dot
    if (cfg.pattern !== 'stripes') {
      ctx.fillStyle = centre;
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---------- Session ----------
  function intro() {
    cancelAnimationFrame(frame);
    drawing = false;
    root.innerHTML = `
      <div class="rings-center">
        <div class="mode-label">Motion aftereffect</div>
        <div class="mode-sub">Stare at the red dot while the pattern moves. When it stops, keep looking:
          the still pattern seems to drift the other way for a few seconds. Then look around the room.
          A tick marks each stop and start; three rising notes mean you are done.</div>
        <button type="button" class="primary-button">Start</button>
      </div>`;
    root.querySelector('button').addEventListener('click', () => {
      if (cfg.contrast === 'full') warnPatterns(root.querySelector('.rings-center'), { settings, save }, run);
      else run();
    });
  }

  function run() {
    cancelAnimationFrame(frame);
    root.replaceChildren(canvas);
    const caption = document.createElement('div');
    caption.className = 'rings-caption';
    caption.innerHTML = '<span class="rings-text"></span><span class="rings-clock"></span><span class="rings-round"></span>';
    root.append(caption);
    const text = caption.querySelector('.rings-text');
    const clock = caption.querySelector('.rings-clock');
    const roundEl = caption.querySelector('.rings-round');
    const progress = progressBar();
    progress.el.classList.add('rings-progress');
    if (!inRoutine) root.append(progress.el);
    drawing = true;
    resize();

    let round = 0;
    let moving = true;
    let t = 0; // seconds into the current phase
    text.textContent = 'Stare at the red dot';

    let last = performance.now();
    frame = requestAnimationFrame(function loop(now) {
      frame = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (paused) return;
      t += dt;
      if (moving) phase += cfg.direction * HZ[cfg.speed] * dt;
      draw();
      if (inRoutine) return;

      const watch = cfg.watchSec;
      if (moving && t >= watch) {
        moving = false;
        t = 0;
        text.textContent = 'Keep looking: the pattern seems to drift back';
        if (settings.sound) chime('tick');
      } else if (!moving && t >= STILL_SECONDS) {
        round++;
        if (round >= cfg.rounds) {
          cancelAnimationFrame(frame);
          drawing = false;
          showSummary(root, {
            lines: [
              `${cfg.rounds} round${cfg.rounds === 1 ? '' : 's'} of ${watch} s`,
              'Blink a few times and look at something far away.',
            ],
            onAgain: run,
            sound: settings.sound,
          });
          return;
        }
        moving = true;
        t = 0;
        text.textContent = 'Stare at the red dot';
        if (settings.sound) chime('tick');
      }
      clock.textContent = formatClock((moving ? watch : STILL_SECONDS) - t);
      roundEl.textContent = cfg.rounds > 1 ? `Round ${round + 1} of ${cfg.rounds}` : '';
      const done = round * (watch + STILL_SECONDS) + (moving ? t : watch + t);
      progress.set(done / (cfg.rounds * (watch + STILL_SECONDS)));
    });
  }

  // ---------- Panel ----------
  const setting = (key, cast = (v) => v) => (v) => {
    cfg[key] = settings.rings[key] = cast(v);
    save();
    if (drawing) draw();
  };
  function buildPanel() {
    controls.replaceChildren(
      selectRow('Pattern', Object.entries(PATTERNS).map(([k, p]) => [k, p.name]), cfg.pattern, (v) => {
        setting('pattern')(v);
        buildPanel();
      }),
      selectRow('Direction', PATTERNS[cfg.pattern].directions, String(cfg.direction), setting('direction', Number)),
      selectRow('Speed', SPEEDS, cfg.speed, setting('speed')),
      selectRow('Contrast', CONTRASTS, cfg.contrast, (v) => {
        setting('contrast')(v);
        if (v === 'full' && drawing && !settings.focus.warningAccepted) intro(); // ask before showing it
      }),
      selectRow('Watch for', WATCH.map(([v, l]) => [String(v), l]), String(cfg.watchSec), setting('watchSec', Number)),
      selectRow('Rounds', ROUNDS.map(([v, l]) => [String(v), l]), String(cfg.rounds), setting('rounds', Number)),
    );
  }
  if (controls) buildPanel();

  if (inRoutine) run();
  else intro();

  return {
    setPaused(value) { paused = value; },
    destroy() {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      root.remove();
    },
  };
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
