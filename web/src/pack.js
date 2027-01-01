// The other players, running next to yours on your phone.
import { chameleon } from './art.js';
import { MAX_SCORE, STAGE, STAGE_SECS } from './game.js';
import { t } from './i18n.js';
import { MOVE } from './live.js';
import { dice } from './track.js';
import { tag } from './trail.js';
import { h, teamVar } from './ui.js';

/** What simulated players are called. */
export const NAMES = ['Kala', 'Tito', 'Nina', 'Rayo', 'Uma', 'Beto', 'Lía', 'Max', 'Sami', 'Pía', 'Leo', 'Mora'];
const SEND_MS = 450;
const SHOWN = 10; // more than this is a blur on a phone, and slow on old ones
const NEAR = 260; // pixels; further away than this, gaps are squeezed to fit

/** Where a simulated player is after `ms` of a stage it ends with `score`. */
export function botMove(stage, score, index, ms, seed) {
  const k = Math.min(1, ms / 1000 / STAGE_SECS[stage]);
  if (stage !== STAGE.RACE) {
    const sideways = 0.5 + 0.42 * Math.sin(ms / (700 + (index % 5) * 160) + index * 1.9);
    return [Math.floor(score * k) / MAX_SCORE[stage], k === 1 ? MOVE.DONE : MOVE.RUN, ...(stage === STAGE.FRUIT ? [sideways] : [])];
  }
  const sway = 0.04 * Math.sin(k * Math.PI * 3 + index) * k * (1 - k) * 4;
  return [Math.max(0, (score / 100) * k + sway), k === 1 ? MOVE.DONE : Math.floor(ms / 900 + index * 0.37) % 2 ? MOVE.RUN : MOVE.UP];
}

/** Rivals of a real match, through the relays. */
export const liveRivals = (live, round, mine, colors, names = []) => ({
  name: names[mine],
  list: colors.map((color, index) => ({ index, color, name: names[index] })).filter((p) => p.index !== mine),
  where: (index) => (live.round === round ? live.where(index) : null),
  report: (...move) => live.send(round, [[mine, ...move]]),
});

/** Made-up rivals, for practice. */
export function practiceRivals(stage, color, seed) {
  const roll = dice(seed + 7);
  const list = Array.from({ length: 7 }, (_, index) => ({ index, name: NAMES[index], color: (color + index) % 4, score: [10 + Math.floor(roll() * 15), Math.min(100, 50 + Math.floor(roll() * 66)), 20 + Math.floor(roll() * 26)][stage] }));
  let start = 0;
  return {
    list,
    name: t.you,
    where(index) {
      start ||= performance.now();
      const [pos, state, x] = botMove(stage, list[index].score, index, performance.now() - start, seed);
      return { pos, state, x };
    },
    report() {},
  };
}

/** `length`: how many pixels the whole stage is worth. */
export function pack(rivals, length) {
  const el = h('div', { class: 'pack' });
  if (!rivals) return { el, update() {} };
  const pets = rivals.list.slice(0, SHOWN).map((p, i) => ({
    ...p, x: 0, beside: ((i * 3) % 5) * 22 - 40, // so they don't all start on one spot
    el: h('div', { class: 'rival', hidden: true, style: { ...teamVar(p.color), '--lane': `${(i * 7) % 10}`, '--tier': i % 3, 'z-index': 10 - ((i * 7) % 10) } }, h('div', {}, chameleon('cham walk', p.color), tag(p.name))),
  }));
  el.append(...pets.map((p) => p.el));
  let sent = 0;
  let told = -1;
  return {
    el,
    /** Call on every frame with your own progress, from 0 to 1. */
    update(now, pos, state = MOVE.RUN) {
      if (now - sent > SEND_MS || (state > MOVE.UP && told !== state)) { sent = now; told = state; rivals.report(Math.min(1, pos), state); }
      for (const p of pets) {
        const at = rivals.where(p.index);
        p.el.hidden = !at;
        if (!at) continue;
        const gap = (at.pos - pos) * length;
        const goal = (gap / (Math.abs(gap) + NEAR)) * el.clientWidth * 0.62;
        p.x += (goal - p.x) * 0.12;
        p.el.style.transform = `translate3d(${p.x + p.beside}px,0,0)`;
        p.el.dataset.state = at.state;
      }
    },
  };
}

/** The others in the fruit rain, each one where it really is on its own phone. */
export function strollers(rivals) {
  const el = h('div', { class: 'pack' });
  if (!rivals) return { el, update() {} };
  const pets = rivals.list.slice(0, SHOWN).map((p, i) => ({
    ...p, x: 0.5,
    el: h('div', { class: 'strolls', hidden: true, style: { ...teamVar(p.color), '--lane': `${(i * 7) % 10}`, '--tier': i % 3, 'z-index': 10 - ((i * 7) % 10) } }, h('div', {}, chameleon('cham walk', p.color), tag(p.name))),
  }));
  el.append(...pets.map((p) => p.el));
  let sent = 0;
  let told = -1;
  return {
    el,
    update(now, pos, state, x) {
      if (now - sent > SEND_MS || told !== state) { sent = now; told = state; rivals.report(pos, state, x); }
      for (const p of pets) {
        const at = rivals.where(p.index);
        p.el.hidden = !at;
        if (!at) continue;
        const way = (at.x ?? 0.5) - p.x;
        p.x += way * 0.08;
        if (Math.abs(way) > 0.02) p.el.classList.toggle('left', way < 0);
        p.el.style.transform = `translate3d(${p.x * el.clientWidth}px,0,0)`;
      }
    },
  };
}
