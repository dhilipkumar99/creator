// Small synthesized sounds: no audio files.
let ctx: AudioContext | null = null;
let on = true;
try { on = localStorage.getItem('creator.sound') !== 'off'; } catch { /* private mode */ }
export const soundOn = () => on;
export function toggleSound() { on = !on; try { localStorage.setItem('creator.sound', on ? 'on' : 'off'); } catch { /* private mode */ } return on; }
function tone(f: number, at: number, len: number, type: OscillatorType, vol: number, slide = 1) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * slide, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + len);
}
export function sfx(kind: 'tick' | 'pick' | 'equip' | 'power') {
  if (!on) return;
  try {
    ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume();
    if (kind === 'tick') tone(620, 0, 0.05, 'triangle', 0.035);
    if (kind === 'pick') { tone(392, 0, 0.16, 'triangle', 0.06); tone(587, 0.06, 0.28, 'triangle', 0.05); }
    if (kind === 'equip') { tone(1900, 0, 0.18, 'square', 0.012, 0.6); tone(2750, 0.02, 0.35, 'sine', 0.03, 0.9); tone(160, 0, 0.14, 'sine', 0.09, 0.5); }
    if (kind === 'power') { tone(98, 0, 0.9, 'sawtooth', 0.035, 2); [294, 370, 440, 587].forEach((f, i) => tone(f, 0.08 + i * 0.07, 0.8, 'sine', 0.035)); }
  } catch { /* no audio device */ }
}
