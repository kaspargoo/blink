// Spot the stripes: a 4x4 grid of Gabor patches on grey discs, one tilted differently. Rounds of 20.
// Difficulty is a 2-down/1-up staircase: two correct in a row lower contrast and tilt difference, a miss raises them.
import { drawGabor, createPatch, flash } from '../gabor.js';
import { progressBar, showSummary } from '../session.js';
import { chime } from '../audio.js';
import { button } from '../ui.js';

const TRIALS = 20;
const GRID = 4;
const PATCH = 140;  // CSS px disc
const CYCLES = [4.5, 6, 7.5, 9, 11]; // stripe pairs across the disc: each round picks a new stripe width
const MIN_CONTRAST = 0.4;
const MAX_TILT = 35;
const MIN_TILT = 4;
// Difficulty comes mostly from the tilt; contrast starts black and white and only fades slowly from level 6
const contrastAt = (level) => Math.max(MIN_CONTRAST, 1 - Math.max(0, level - 5) * 0.05);
const tiltAt = (level) => Math.max(MIN_TILT, MAX_TILT * Math.pow(0.88, level));

export function mountStripes({ root, panel, settings, save, isPaused }) {
  const cfg = settings.focus;
  let timer = 0;

  function start() {
    clearTimeout(timer);
    const startLevel = cfg.level;
    let trial = 0;
    let correct = 0;
    let streak = 0;
    let odd = 0;
    let locked = false;
    let lastCycles = 0;
    let lastBase = Math.random() * 180;

    root.innerHTML = `
      <div class="mode-label">Tap the patch whose stripes are tilted differently</div>
      <div class="focus-grid"></div>
      <div class="session-row"><span class="session-count"></span><span class="session-level"></span></div>`;
    const grid = root.querySelector('.focus-grid');
    const count = root.querySelector('.session-count');
    const levelEl = root.querySelector('.session-level');
    const progress = progressBar();
    root.append(progress.el);

    const cssSize = Math.floor(Math.min(PATCH, (Math.min(window.innerWidth, window.innerHeight - 220) - 24 * GRID) / GRID));
    const patches = [];
    for (let i = 0; i < GRID * GRID; i++) {
      const canvas = createPatch(cssSize);
      canvas.addEventListener('click', () => answer(i));
      grid.append(canvas);
      patches.push(canvas);
    }

    function renderStatus() {
      count.textContent = `Round ${Math.min(trial + 1, TRIALS)} of ${TRIALS} · ${correct} correct`;
      levelEl.textContent = `Level ${cfg.level + 1}`;
      progress.set(trial / TRIALS);
    }

    function newTrial() {
      locked = false;
      // A new angle each round, at least 30° away from the last one (angles repeat every 180°)
      const base = lastBase = (lastBase + 30 + Math.random() * 120) % 180;
      const tilt = tiltAt(cfg.level) * (Math.random() < 0.5 ? -1 : 1);
      const contrast = contrastAt(cfg.level);
      const others = CYCLES.filter((c) => c !== lastCycles); // never the same stripe width twice in a row
      const cycles = lastCycles = others[Math.floor(Math.random() * others.length)];
      odd = Math.floor(Math.random() * patches.length);
      patches.forEach((canvas, i) => {
        canvas.classList.remove('correct', 'wrong', 'pop', 'shake');
        drawGabor(canvas, { orientation: i === odd ? base + tilt : base, contrast, cycles });
      });
      renderStatus();
    }

    function answer(i) {
      if (locked || isPaused()) return;
      locked = true;
      if (i === odd) {
        correct++;
        patches[i].classList.add('correct');
        flash(patches[i], 'pop');
        if (settings.sound) chime('tick');
        if (++streak >= 2) {
          streak = 0;
          cfg.level++;
          cfg.best = Math.max(cfg.best, cfg.level);
        }
      } else {
        patches[i].classList.add('wrong');
        flash(patches[i], 'shake');
        patches[odd].classList.add('correct');
        if (settings.sound) chime('miss');
        streak = 0;
        cfg.level = Math.max(0, cfg.level - 1);
      }
      save();
      trial++;
      renderStatus();
      timer = setTimeout(() => {
        if (trial >= TRIALS) {
          showSummary(root, {
            lines: [
              `${correct} of ${TRIALS} correct`,
              `Level ${startLevel + 1} → ${cfg.level + 1} (best ${cfg.best + 1})`,
              'Now look at something far away for a few seconds.',
            ],
            onAgain: start,
            sound: settings.sound,
          });
        } else {
          newTrial();
        }
      }, i === odd ? 650 : 1500);
    }

    newTrial();
  }

  start();

  if (panel) {
    panel.append(button('Restart from level 1', () => {
      cfg.level = 0;
      save();
      start();
    }));
  }
  return () => clearTimeout(timer);
}
