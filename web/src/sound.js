// Short sounds made on the spot, so there are no audio files to download.
import { t } from './i18n.js';
import { h } from './ui.js';

const store = (v) => { try { return v === undefined ? localStorage.getItem('mute') === '1' : localStorage.setItem('mute', v ? '1' : '0'); } catch { return false; } };
let muted = store();
let ctx = null;

// Browsers only allow sound after the first touch.
addEventListener('pointerdown', () => {
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio here */ }
}, { capture: true });

/** Each note: [start, from Hz, to Hz, seconds, shape, volume]. */
const SOUNDS = {
  lick: [[0, 260, 900, 0.1, 'sine', 0.2]],
  eat: [[0, 520, 780, 0.07, 'triangle', 0.3], [0.07, 780, 1040, 0.08, 'triangle', 0.25]],
  tint: [[0, 420, 620, 0.09, 'sine', 0.22]],
  good: [[0, 660, 660, 0.08, 'triangle', 0.25], [0.08, 990, 990, 0.12, 'triangle', 0.25]],
  bad: [[0, 240, 90, 0.28, 'sawtooth', 0.14]],
  win: [[0, 523, 523, 0.1, 'triangle', 0.25], [0.1, 659, 659, 0.1, 'triangle', 0.25], [0.2, 784, 1046, 0.28, 'triangle', 0.25]],
  screech: [[0, 1500, 1050, 0.16, 'sawtooth', 0.07], [0.18, 1650, 900, 0.24, 'sawtooth', 0.07]],
};

/** Plays a sound and, on phones that can, a short vibration. */
export function play(name, buzz = 0) {
  if (muted) return;
  if (buzz && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(buzz);
  if (ctx?.state !== 'running') return;
  for (const [at, from, to, secs, type, volume] of SOUNDS[name]) {
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(to, start + secs);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + secs);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + secs);
  }
}

export function soundButton() {
  const label = () => (muted ? t.soundOff : t.soundOn);
  const btn = h('button', { class: 'link sound', type: 'button', onclick: () => { muted = !muted; store(muted); btn.textContent = label(); } }, label());
  return btn;
}
