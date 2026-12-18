// Synthesised sound: no audio files, just WebAudio oscillators and noise.
// A soft plucked-card snap, suit-coloured chimes, thuds for strikes, and a
// little arpeggio for the win / a falling line for the loss.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', gain = 0.16, slideTo = null) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function noiseBurst(start, dur, gain = 0.12, freq = 1400) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const t = ac.currentTime + start;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const amp = ac.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

const SUIT_NOTES = { ember: 392, tide: 523, thorn: 440, star: 659 };

export const sfx = {
  click() { tone(880, 0, 0.06, 'triangle', 0.07); },
  select() { noiseBurst(0, 0.07, 0.05, 2400); tone(660, 0, 0.08, 'triangle', 0.06); },
  play(suit) {
    noiseBurst(0, 0.1, 0.1, 1800);
    tone(SUIT_NOTES[suit] || 440, 0.02, 0.22, 'triangle', 0.14);
    tone((SUIT_NOTES[suit] || 440) * 1.5, 0.09, 0.2, 'sine', 0.09);
  },
  draw() { noiseBurst(0, 0.08, 0.045, 3000); },
  strike() { noiseBurst(0, 0.14, 0.16, 500); tone(140, 0, 0.18, 'sine', 0.2, 60); },
  burn() { noiseBurst(0, 0.25, 0.12, 900); tone(300, 0, 0.25, 'sawtooth', 0.05, 90); },
  heal() { tone(523, 0, 0.25, 'sine', 0.1); tone(784, 0.1, 0.3, 'sine', 0.09); },
  shield() { tone(740, 0, 0.2, 'triangle', 0.1, 990); },
  resonance(suit) {
    const base = SUIT_NOTES[suit] || 440;
    [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, i * 0.07, 0.32, 'triangle', 0.12));
  },
  death() { tone(220, 0, 0.3, 'triangle', 0.12, 70); noiseBurst(0, 0.18, 0.08, 700); },
  hurt() { tone(180, 0, 0.2, 'square', 0.07, 110); },
  turn() { tone(587, 0, 0.14, 'triangle', 0.09); tone(880, 0.09, 0.18, 'triangle', 0.08); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.5, 'triangle', 0.14)); },
  lose() { [440, 392, 330, 262].forEach((f, i) => tone(f, i * 0.2, 0.5, 'sine', 0.13)); },
};
