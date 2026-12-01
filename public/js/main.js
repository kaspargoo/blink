import { settings, save } from './settings.js';
import { createBreaks } from './breaks.js';
import { unlockAudio, isAudioReady, onAudioStateChange } from './audio.js';
import { prefersReducedMotion, heading, checkboxRow } from './ui.js';

// Each mode module exports mount({ stage, controls, settings, save, options, ... }) -> { setPaused, destroy }
const MODES = {
  glide:   { name: 'Glide',   load: () => import('./modes/glide.js'),   motion: true },
  rings:   { name: 'Rings',   load: () => import('./modes/rings.js'),   motion: true },
  focus:   { name: 'Focus',   load: () => import('./modes/focus.js') },
  blink:   { name: 'Blink',   load: () => import('./modes/blink.js') },
  palming: { name: 'Palming', load: () => import('./modes/palming.js') },
  routine: { name: 'Routine', load: () => import('./modes/routine.js') },
};

const stage = document.getElementById('stage');
const modeControls = document.getElementById('modeControls');
const breakControls = document.getElementById('breakControls');
const tabs = document.getElementById('modeTabs');
const panel = document.getElementById('controls');
const toggleButton = document.getElementById('toggleButton');
const toggleIcon = document.getElementById('toggleIcon');
const pausedOverlay = document.getElementById('pausedOverlay');

let current = null;
let currentId = null;
let userPaused = false;
let breakShowing = false;
let switchToken = 0;

const breaks = createBreaks({
  settings,
  save,
  onBreakChange(showing) {
    breakShowing = showing;
    applyPause();
  },
});

// ---------- Sound and alerts ----------
const soundNote = document.createElement('div');
soundNote.className = 'hint';
function syncSoundNote() {
  soundNote.textContent = settings.sound && !isAudioReady()
    ? 'Click anywhere on the page once to turn sound on (browsers require it).'
    : '';
}
const soundControls = document.getElementById('soundControls');
soundControls.append(
  heading('Sound and alerts'),
  checkboxRow('Sound cues', settings.sound, (v) => { settings.sound = v; save(); syncSoundNote(); }),
  soundNote,
);
breaks.renderControls(breakControls, soundControls);
onAudioStateChange(syncSoundNote);
syncSoundNote();

function applyPause() {
  current?.setPaused(userPaused || breakShowing);
  pausedOverlay.classList.toggle('visible', userPaused && !breakShowing);
}

function setUserPaused(value) {
  userPaused = value;
  applyPause();
}

async function switchMode(id) {
  if (!MODES[id]) id = 'glide';
  const token = ++switchToken;
  current?.destroy();
  current = null;
  currentId = id;
  modeControls.replaceChildren();
  stage.className = `mode-${id}-stage`;

  settings.mode = id;
  save();
  history.replaceState(null, '', `#${id}`);
  for (const tab of tabs.children) tab.setAttribute('aria-selected', String(tab.dataset.mode === id));

  const module = await MODES[id].load();
  if (token !== switchToken) return; // the user switched again while loading
  current = module.mount({
    stage,
    controls: modeControls,
    settings,
    save,
    breaks,
    loadMode: (modeId) => MODES[modeId].load(),
  });
  // Respect "reduce motion": moving modes start paused, the user opts in
  userPaused = Boolean(MODES[id].motion && prefersReducedMotion());
  applyPause();
}

// ---------- Tabs ----------
for (const [id, mode] of Object.entries(MODES)) {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.role = 'tab';
  tab.dataset.mode = id;
  tab.textContent = mode.name;
  tab.addEventListener('click', (e) => {
    if (e.detail > 0) tab.blur(); // mouse click: hand keys (Space) back to the page
    if (id !== currentId) switchMode(id);
  });
  tabs.append(tab);
}

// ---------- Panel ----------
function setCollapsed(collapsed) {
  settings.panelCollapsed = collapsed;
  panel.classList.toggle('collapsed', collapsed);
  toggleIcon.textContent = collapsed ? '▶' : '▼';
  toggleButton.setAttribute('aria-expanded', String(!collapsed));
  save();
}
toggleButton.addEventListener('click', (e) => {
  if (e.detail > 0) toggleButton.blur();
  setCollapsed(!settings.panelCollapsed);
});
// First visit on a phone: start collapsed so the panel does not cover the exercise
setCollapsed(settings.panelCollapsed ?? window.innerWidth < 640);

// ---------- Input ----------
// Audio may only start after a user gesture
document.addEventListener('pointerdown', unlockAudio, { capture: true });
document.addEventListener('keydown', unlockAudio, { capture: true });

stage.addEventListener('click', (e) => {
  if (e.target.closest('button, input, select, a, .focus-patch, .pairs-field')) return;
  setUserPaused(!userPaused);
});

const modeKeys = Object.keys(MODES);
document.addEventListener('keydown', (e) => {
  if (e.target.matches('select, input, button') && e.key !== 'Escape') return;
  if (e.key === 'Escape' && breaks.isActive()) {
    breaks.skip();
  } else if (e.code === 'Space') {
    e.preventDefault();
    setUserPaused(!userPaused);
  } else if (e.key === 'f' || e.key === 'F') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  } else if (e.key === 'h' || e.key === 'H') {
    setCollapsed(!settings.panelCollapsed);
  } else if (/^[1-9]$/.test(e.key) && modeKeys[Number(e.key) - 1]) {
    const id = modeKeys[Number(e.key) - 1];
    if (id !== currentId) switchMode(id);
  }
});

window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (MODES[id] && id !== currentId) switchMode(id);
});

// ---------- Start ----------
const fromHash = location.hash.slice(1);
switchMode(MODES[fromHash] ? fromHash : settings.mode);
