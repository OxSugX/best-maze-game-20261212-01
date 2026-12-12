// Tiny WebAudio synth: no audio files, every sound is an oscillator blip.
// Created lazily on the first user gesture so browsers never block it.
let ctx = null;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type = 'sine', gain = 0.08, when = 0, slideTo = null) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

export const sounds = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.015); },
  bump() { tone(90, 0.09, 'square', 0.03); },
  coin() { tone(1180, 0.09, 'sine', 0.06); tone(1560, 0.14, 'sine', 0.05, 0.07); },
  relight() { tone(520, 0.16, 'sine', 0.07, 0, 980); tone(1040, 0.2, 'triangle', 0.05, 0.1); },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.08, i * 0.13)); },
  lose() { tone(392, 0.4, 'sawtooth', 0.04, 0, 130); },
  start() { tone(659, 0.14, 'triangle', 0.06); tone(880, 0.18, 'triangle', 0.06, 0.1); },
};
