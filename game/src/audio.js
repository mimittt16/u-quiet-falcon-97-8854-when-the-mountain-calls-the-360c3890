// Tiny WebAudio synth: no assets, mute with M.
let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function beep(freq, dur = 0.08, type = 'square', gain = 0.04) {
  if (muted) return;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch (e) { /* audio is optional */ }
}

export const sfx = {
  step: () => beep(220, 0.04, 'triangle', 0.015),
  hit: () => beep(140, 0.09, 'sawtooth', 0.05),
  hurt: () => beep(90, 0.14, 'sawtooth', 0.06),
  pickup: () => { beep(660, 0.07); setTimeout(() => beep(990, 0.09), 60); },
  quest: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.16), i * 110)); },
  death: () => beep(60, 0.6, 'sawtooth', 0.07),
};
