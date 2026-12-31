// The other players, running next to yours on your phone.
import { chameleon } from './art.js';
import { MAX_SCORE, STAGE, STAGE_SECS } from './game.js';
import { t } from './i18n.js';
import { MOVE } from './live.js';
import { dice, hawkPlan } from './track.js';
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
  if (stage === STAGE.FLY) {
    return [Math.floor(score * k) / MAX_SCORE[STAGE.FLY], k === 1 ? MOVE.DONE : MOVE.RUN];
  }
  if (stage === STAGE.RACE) {
    const sway = 0.04 * Math.sin(k * Math.PI * 3 + index) * k * (1 - k) * 4;
    return [Math.max(0, (score / 100) * k + sway), k === 1 ? MOVE.DONE : Math.floor(ms / 900 + index * 0.37) % 2 ? MOVE.RUN : MOVE.UP];
  }
  // Runs while the hawk is away. The ones that get caught are seen on a look.
  const plan = hawkPlan(seed);
  const caught = score ? Infinity : plan.filter((p) => p.state === 'look')[index % 3].from + 350;
  let ran = 0;
  for (const p of plan) {
    if (p.state !== 'look' && p.from < Math.min(ms, caught)) ran += (Math.min(ms, caught, p.to) - p.from) * (0.86 + (index % 4) * 0.04);
  }
  const pos = Math.min(1, ran / 4400);
  return [score ? pos : Math.min(0.95, pos), ms > caught ? MOVE.OUT : pos === 1 ? MOVE.DONE : MOVE.RUN];
}

/** Rivals of a real match, through the relays. */
export const liveRivals = (live, round, mine, colors, names = []) => ({
  name: names[mine],
  list: colors.map((color, index) => ({ index, color, name: names[index] })).filter((p) => p.index !== mine),
  where: (index) => (live.round === round ? live.where(index) : null),
  report: (pos, state) => live.send(round, [[mine, pos, state]]),
});

/** Made-up rivals, for practice. */
export function practiceRivals(stage, color, seed) {
  const roll = dice(seed + 7);
  const list = Array.from({ length: 7 }, (_, index) => ({ index, name: NAMES[index], color: (color + index) % 4, score: [10 + Math.floor(roll() * 15), 45 + Math.floor(roll() * 46), Number(roll() < 0.65)][stage] }));
  let start = 0;
  return {
    list,
    name: t.you,
    where(index) {
      start ||= performance.now();
      const [pos, state] = botMove(stage, list[index].score, index, performance.now() - start, seed);
      return { pos, state };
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
