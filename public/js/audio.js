// Soft chimes for break start/end and routine steps.
// Browsers only allow audio after a user gesture, so the context is created on the first interaction.

let ctx = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (AudioContextClass) ctx = new AudioContextClass();
}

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
}

// kind: 'start' (two rising notes), 'end' (two falling notes), 'step' (one note)
export function chime(kind = 'step') {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  if (kind === 'start') {
    tone(523.25, t, 0.6, 0.12);
    tone(659.25, t + 0.18, 0.8, 0.12);
  } else if (kind === 'end') {
    tone(659.25, t, 0.6, 0.12);
    tone(523.25, t + 0.18, 0.9, 0.12);
  } else {
    tone(587.33, t, 0.5, 0.1);
  }
}
