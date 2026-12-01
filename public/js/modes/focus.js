// Focus: search games built on striped patches (Gabor patches).
// Safety: patches are static (no flicker) and a warning shows before the first patterns.
import { selectRow } from '../ui.js';
import { warnPatterns } from '../session.js';
import { mountStripes } from '../exercises/stripes.js';
import { mountPairs } from '../exercises/pairs.js';

const EXERCISES = {
  stripes: { name: 'Spot the stripes', mount: mountStripes },
  pairs:   { name: 'Find pairs', mount: mountPairs },
};

export function mount({ stage, controls, settings, save, options = {} }) {
  const cfg = { ...settings.focus, ...options };
  if (!EXERCISES[cfg.style]) cfg.style = 'stripes';

  const root = document.createElement('div');
  root.className = 'mode-focus';
  stage.append(root);

  let paused = false;
  let cleanup = () => {};
  const subPanel = document.createElement('div');
  subPanel.className = 'mode-controls-inner';

  function render() {
    cleanup();
    cleanup = () => {};
    subPanel.replaceChildren();
    warnPatterns(root, { settings, save }, () => {
      cleanup = EXERCISES[cfg.style].mount({
        root,
        panel: controls ? subPanel : null,
        settings,
        save,
        options,
        isPaused: () => paused,
      });
    });
  }

  if (controls) {
    controls.append(
      selectRow('Exercise', Object.entries(EXERCISES).map(([k, e]) => [k, e.name]), cfg.style, (v) => {
        cfg.style = settings.focus.style = v;
        save();
        render();
      }),
      subPanel,
    );
  }
  render();

  return {
    setPaused(value) { paused = value; },
    destroy() {
      cleanup();
      root.remove();
    },
  };
}
