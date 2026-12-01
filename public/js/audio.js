// Sound cues. One language across the app:
//   close - low soft bell: close your eyes / look away from the screen
//   open  - two bright rising notes: open your eyes / look back at the screen
//   tick  - short soft note: next phase while the eyes stay as they are
//   done  - three rising notes: the routine is finished
//   near / far - low / high short tick: focus on your thumb / on something far away
//   miss  - short dull note: wrong answer in a game
// Browsers only allow audio after a user gesture, so the context is created on the first interaction.

let ctx = null;
const listeners = new Set();

export function unlockAudio() {
  if (!ctx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    ctx = new AudioContextClass();
    ctx.addEventListener('statechange', () => listeners.forEach((fn) => fn()));
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export const isAudioReady = () => Boolean(ctx && ctx.state === 'running');
export const onAudioStateChange = (fn) => listeners.add(fn);

// [frequency, offset s, duration s, volume]
const CUES = {
  close: [[329.63, 0, 1.8, 0.16], [659.26, 0, 1.2, 0.03]],
  open:  [[659.25, 0, 0.5, 0.12], [880.0, 0.16, 0.9, 0.12]],
  tick:  [[523.25, 0, 0.35, 0.07]],
  done:  [[523.25, 0, 0.5, 0.1], [659.25, 0.16, 0.5, 0.1], [783.99, 0.32, 1.0, 0.1]],
  near:  [[392.0, 0, 0.35, 0.1]],
  far:   [[783.99, 0, 0.35, 0.1]],
  miss:  [[196.0, 0, 0.25, 0.08], [185.0, 0.08, 0.3, 0.06]],
};

function tone(freq, start, duration, volume) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
  return gain;
}

// Plays a cue now or after `delay` seconds. Scheduling on the audio clock keeps a delayed cue
// on time even when the tab is in the background and its timers are throttled.
// Returns a function that cancels the cue if it has not played yet.
export function chime(kind = 'tick', delay = 0) {
  if (!isAudioReady()) return () => {};
  const start = ctx.currentTime + delay;
  const nodes = (CUES[kind] || CUES.tick).map(([f, offset, d, v]) => tone(f, start + offset, d, v));
  return () => nodes.forEach((gain) => gain.disconnect()); // silences it, whether pending or playing
}
