// The flies or fruit each colour has so far, live, above the game.
import { t } from './i18n.js';
import { h, teamVar } from './ui.js';

const EVERY_MS = 250;

/** `most`: the score that a position of 1 stands for. `drops`: points can be lost. */
export function tally(color, rivals, most, drops = false) {
  const others = rivals?.list ?? [];
  const best = new Map(); // a guess between two messages must never make a total go down
  const teams = [0, 1, 2, 3].filter((c) => c === color || others.some((p) => p.color === c));
  const numbers = teams.map(() => h('b', {}, '0'));
  const boxes = teams.map((c, i) => h('div', { class: c === color ? 'mine' : '', style: teamVar(c) }, h('span', {}, t.colors[c]), numbers[i]));
  let next = 0;
  return {
    el: h('div', { class: 'tally' }, boxes),
    update(now, mine) {
      if (now < next) return;
      next = now + EVERY_MS;
      for (const p of others) {
        const at = rivals.where(p.index);
        if (at) best.set(p.index, Math.max(drops ? 0 : best.get(p.index) ?? 0, Math.floor(at.pos * most + 0.01)));
      }
      const totals = teams.map((c) => others.reduce((sum, p) => sum + (p.color === c ? best.get(p.index) ?? 0 : 0), c === color ? mine : 0));
      const top = Math.max(...totals);
      teams.forEach((c, i) => {
        // Nobody of that colour can be seen live: say so instead of showing a zero.
        const seen = c === color || others.some((p) => p.color === c && best.has(p.index));
        numbers[i].textContent = seen ? totals[i] : '–';
        boxes[i].classList.toggle('leads', top > 0 && totals[i] === top);
      });
    },
  };
}
