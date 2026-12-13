// Tiny WebAudio bleeps, synthesised on the spot — no audio files.
// Starts on the first user gesture (browser policy); M mutes.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; return muted; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, durMs, type = 'sine', gain = 0.08, delayMs = 0, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delayMs / 1000;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + durMs / 1000);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + durMs / 1000);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + durMs / 1000 + 0.02);
}

// One named sound per game event drained from state.events.
export function playEvent(name) {
  switch (name) {
    case 'step': tone(220, 45, 'triangle', 0.02); break;
    case 'bump': tone(90, 90, 'square', 0.05); break;
    case 'gem': tone(880, 110, 'sine', 0.07); tone(1318, 140, 'sine', 0.06, 60); break;
    case 'key': tone(659, 120, 'triangle', 0.09); tone(988, 180, 'triangle', 0.09, 90); break;
    case 'locked': tone(196, 160, 'square', 0.06); tone(147, 200, 'square', 0.06, 110); break;
    case 'trap': tone(520, 180, 'sawtooth', 0.07, 0, 140); break;
    case 'caught': tone(392, 220, 'sawtooth', 0.08, 0, 98); break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 220, 'triangle', 0.09, i * 120));
      break;
    default: break;
  }
}
