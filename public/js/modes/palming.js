// Palming: a dark screen with a slow breathing guide while the palms rest over closed eyes.

const INHALE = 4; // seconds
const EXHALE = 6;
const INTRO_SECONDS = 10;

export function mount({ stage }) {
  const root = document.createElement('div');
  root.className = 'mode-palming';
  root.innerHTML = `
    <div class="breath-circle"></div>
    <div class="mode-label" aria-live="polite">Breathe in</div>
    <div class="mode-sub">Rub your palms together until warm, then cup them over your closed eyes.
      Breathe slowly with the circle.</div>`;
  stage.append(root);

  const circle = root.querySelector('.breath-circle');
  const label = root.querySelector('.mode-label');
  const sub = root.querySelector('.mode-sub');

  let elapsed = 0;
  let paused = false;
  let last = performance.now();
  let frame = requestAnimationFrame(function loop(now) {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (paused) return;
    elapsed += dt;

    const t = elapsed % (INHALE + EXHALE);
    const inhaling = t < INHALE;
    const k = inhaling ? t / INHALE : 1 - (t - INHALE) / EXHALE;
    const eased = 0.5 - Math.cos(Math.PI * k) / 2;
    circle.style.transform = `scale(${0.55 + eased * 0.45})`;
    label.textContent = inhaling ? 'Breathe in' : 'Breathe out';
    if (elapsed > INTRO_SECONDS) sub.classList.add('faded');
  });

  return {
    setPaused(value) { paused = value; },
    destroy() {
      cancelAnimationFrame(frame);
      root.remove();
    },
  };
}
