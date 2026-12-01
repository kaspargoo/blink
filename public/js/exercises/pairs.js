// Find pairs: a full-screen board of small striped discs in fixed positions. Every pattern appears exactly twice.
// Tap two equal ones and they disappear; their spots stay empty, so nothing moves. Clear the board to finish.
// Patterns differ by stripe angle and stripe width. The board either grows with your level or has a fixed size;
// bigger boards pack the angles closer together.
import { drawGabor, createPatch, flash } from '../gabor.js';
import { progressBar, showSummary } from '../session.js';
import { chime } from '../audio.js';
import { button, selectRow } from '../ui.js';

const CONTRAST = 1;                                      // black and white stripes
const DISC = 96;                                         // CSS px, shrinks only when the board does not fit
const CYCLES = [5, 7.5, 11];                             // stripe pairs across the disc: three clearly different widths
const pairsAt = (level) => Math.min(48, 8 + level * 4);  // growing board: 8 pairs (16 discs) up to 48 pairs
const BOARDS = [['grow', 'Grows with level'], ['12', 'About 12 pairs'], ['24', 'About 24 pairs'], ['36', 'About 36 pairs'], ['48', 'About 48 pairs']];

// A full rectangle of cells near the wanted pair count: no half-empty last row. Prefers near-square cells.
function gridFor(pairs, w, h) {
  let best = null;
  for (let rows = 1; rows <= 16; rows++) {
    for (let cols = 1; cols <= 24; cols++) {
      const n = cols * rows;
      if (n % 2) continue;
      const shape = Math.abs(Math.log((w / cols) / (h / rows)));
      const count = Math.abs(n / 2 - pairs) / pairs;
      const score = shape + 4 * count;
      if (!best || score < best.score) best = { cols, rows, score };
    }
  }
  return best;
}

function makePatterns(count) {
  const perWidth = Math.ceil(count / CYCLES.length);
  const step = 180 / perWidth;
  const offset = Math.random() * step;
  const patterns = [];
  for (let i = 0; i < count; i++) {
    patterns.push({
      cycles: CYCLES[i % CYCLES.length],
      orientation: offset + Math.floor(i / CYCLES.length) * step,
    });
  }
  return patterns;
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function mountPairs({ root, panel, settings, save, isPaused }) {
  const cfg = settings.focus;
  let frame = 0;
  let relayout = () => {};

  function start() {
    cancelAnimationFrame(frame);
    const level = cfg.pairsLevel;
    const growing = cfg.board === 'grow' || !Number(cfg.board);
    let selected = null;
    let cleared = 0;
    let misses = 0;
    let elapsed = 0;
    let done = false;

    root.innerHTML = `
      <div class="search-head">
        <span class="mode-label pairs-title">Find the two discs with the same stripes</span>
      </div>
      <div class="search-head">
        <span class="session-count"></span>
        <span class="search-clock"></span>
        <span class="session-level"></span>
      </div>
      <div class="pairs-field"></div>`;
    const field = root.querySelector('.pairs-field');
    const count = root.querySelector('.session-count');
    const clock = root.querySelector('.search-clock');
    const levelEl = root.querySelector('.session-level');
    // The board shape is fixed when it is dealt; resizing only rescales it
    const { cols, rows } = gridFor(growing ? pairsAt(level) : Number(cfg.board), field.clientWidth || 800, field.clientHeight || 500);
    const pairCount = (cols * rows) / 2;
    const patterns = makePatterns(pairCount);
    const cards = shuffle(patterns.flatMap((p, id) => [{ ...p, id }, { ...p, id }]));
    const progress = progressBar();
    root.append(progress.el);
    levelEl.textContent = growing ? `Level ${level + 1}` : `${pairCount} pairs`;

    function status() {
      count.textContent = `${cleared} of ${pairCount} pairs · ${misses} miss${misses === 1 ? '' : 'es'}`;
      progress.set(cleared / pairCount);
    }

    // Each disc gets a fixed spot: a grid cell spread over the whole field, plus a small random offset in the cell
    const cells = cards.map((card) => {
      const cell = document.createElement('div');
      cell.className = 'pairs-cell';
      field.append(cell);
      return { cell, card, canvas: null, gone: false, jx: Math.random() * 2 - 1, jy: Math.random() * 2 - 1 };
    });

    relayout = () => {
      const w = field.clientWidth;
      const h = field.clientHeight;
      const cellW = w / cols;
      const cellH = h / rows;
      const size = Math.floor(Math.min(DISC, cellW * 0.8, cellH * 0.8));
      field.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
      field.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
      for (const c of cells) {
        c.cell.style.transform = `translate(${(c.jx * (cellW - size)) / 3}px, ${(c.jy * (cellH - size)) / 3}px)`;
        if (c.gone) continue;
        const canvas = createPatch(size);
        drawGabor(canvas, { orientation: c.card.orientation, cycles: c.card.cycles, contrast: CONTRAST, phase: 0 });
        canvas.addEventListener('click', () => pick(c));
        if (c === selected) canvas.classList.add('selected');
        c.canvas?.remove();
        c.canvas = canvas;
        c.cell.append(canvas);
      }
    };

    function pick(c) {
      if (done || c.gone || isPaused()) return;
      if (!selected) {
        selected = c;
        c.canvas.classList.add('selected');
        return;
      }
      if (selected === c) {
        c.canvas.classList.remove('selected');
        selected = null;
        return;
      }
      const first = selected;
      selected = null;
      first.canvas.classList.remove('selected');
      if (first.card.id === c.card.id) {
        if (settings.sound) chime('tick');
        for (const x of [first, c]) {
          x.gone = true;
          x.canvas.classList.add('vanish');
        }
        cleared++;
        status();
        if (cleared === pairCount) finish();
      } else {
        misses++;
        if (settings.sound) chime('miss');
        flash(first.canvas, 'shake');
        flash(c.canvas, 'shake');
        status();
      }
    }

    function finish() {
      done = true;
      cancelAnimationFrame(frame);
      // Growing board: few misses make the next board bigger, many misses one step smaller
      if (growing) {
        if (misses <= Math.floor(pairCount / 3)) cfg.pairsLevel++;
        else if (misses > pairCount) cfg.pairsLevel = Math.max(0, cfg.pairsLevel - 1);
        cfg.pairsBest = Math.max(cfg.pairsBest, cfg.pairsLevel);
        save();
      }
      setTimeout(() => showSummary(root, {
        lines: [
          `${pairCount} pairs in ${elapsed.toFixed(0)} s · ${misses} miss${misses === 1 ? '' : 'es'}`,
          ...(growing ? [cfg.pairsLevel > level ? `Next board: level ${cfg.pairsLevel + 1}, about ${pairsAt(cfg.pairsLevel)} pairs`
            : `Next board: level ${cfg.pairsLevel + 1}`] : []),
          'Now look at something far away for a few seconds.',
        ],
        onAgain: start,
        sound: settings.sound,
      }), 500);
    }

    let last = performance.now();
    frame = requestAnimationFrame(function loop(now) {
      frame = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!isPaused() && !done) elapsed += dt;
      clock.textContent = `${elapsed.toFixed(0)} s`;
    });

    status();
    relayout();
  }

  const resize = () => relayout();
  window.addEventListener('resize', resize);
  start();

  if (panel) {
    panel.append(
      selectRow('Board', BOARDS, BOARDS.some(([v]) => v === String(cfg.board)) ? String(cfg.board) : 'grow', (v) => {
        cfg.board = v;
        save();
        start();
      }),
      button('Restart from level 1', () => {
        cfg.pairsLevel = 0;
        save();
        start();
      }),
    );
  }
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
  };
}
