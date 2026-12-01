// Shared pieces for exercises that run in rounds: a progress bar and an end-of-session card.
import { chime } from './audio.js';

export function progressBar() {
  const el = document.createElement('div');
  el.className = 'session-progress';
  el.innerHTML = '<div></div>';
  return {
    el,
    set(fraction) { el.firstElementChild.style.width = `${Math.max(0, Math.min(1, fraction)) * 100}%`; },
  };
}

// Replaces the content of `root` with a summary card. `lines` are short result lines.
export function showSummary(root, { title = 'Well done', lines, onAgain, sound }) {
  if (sound) chime('done');
  const card = document.createElement('div');
  card.className = 'summary-card';
  const h = document.createElement('div');
  h.className = 'mode-label';
  h.textContent = title;
  card.append(h);
  for (const line of lines) {
    const p = document.createElement('div');
    p.className = 'summary-line';
    p.textContent = line;
    card.append(p);
  }
  const again = document.createElement('button');
  again.type = 'button';
  again.className = 'primary-button';
  again.textContent = 'Again';
  again.addEventListener('click', onAgain);
  card.append(again);
  root.replaceChildren(card);
}

// One-time warning before high-contrast or moving stripes. Accepting it is remembered for every exercise.
export function warnPatterns(root, { settings, save }, then) {
  if (settings.focus.warningAccepted) return then();
  root.innerHTML = `
    <div class="pattern-warning">
      <div class="mode-label">Before you start</div>
      <div class="mode-sub">This exercise shows high-contrast striped or moving patterns. In people with photosensitive
        epilepsy or pattern-triggered migraine, such patterns can cause discomfort or seizures. If that applies to you,
        skip it. Stop if you feel unwell.</div>
      <button type="button" class="primary-button">I understand, continue</button>
    </div>`;
  root.querySelector('button').addEventListener('click', () => {
    settings.focus.warningAccepted = true;
    save();
    then();
  });
}
