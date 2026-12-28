import { buzz } from './native.js';
import { load, save } from './api.js';
let on = load('sound', true), ctx;
export const soundOn = () => on;
export const setSound = (v) => { on = v; save('sound', v); };
const TUNES = { start: [[392, 0, 0.1], [523, 0.14, 0.1], [784, 0.95, 0.35]], tap: [[520, 0, 0.05]], right: [[660, 0, 0.1], [880, 0.1, 0.16]], wrong: [[240, 0, 0.14], [190, 0.12, 0.18]], win: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.3]] };
const BUZZ = { right: 35, wrong: [40, 60, 40], win: [40, 50, 40, 50, 140], start: 60 };
export function play(name) {
  if (BUZZ[name]) buzz(BUZZ[name]);
  if (!on) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    for (const [f, at, len] of TUNES[name]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(name === 'tap' ? 0.05 : 0.14, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02);
    }
  } catch { /* no sound on this device */ }
}
