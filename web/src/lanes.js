// Everybody's race at once, live on the big screen.
import { bottle, canopy, chameleon, chili, fly, fruit, obstacle, tree } from './art.js';
import { t } from './i18n.js';
import { STAGE } from './game.js';
import { jungle } from './jungle.js';
import { MOVE } from './live.js';
import { h, teamVar } from './ui.js';

const laneOf = (i, n) => (n > 1 ? i / (n - 1) : 0.5);
const petSize = (n) => (n <= 13 ? 'clamp(46px, 7vw, 92px)' : 'clamp(34px, 4.4vw, 62px)');

/** What the players are meeting on their phones, as scenery. */
function props(stage) {
  if (stage === STAGE.FLY) return [14, 33, 52, 71, 88].map((x, i) => h('div', { class: 'roaming', style: { left: `${x}%`, top: `${6 + (i % 3) * 9}%`, 'animation-delay': `${-i * 1.7}s` } }, fly()));
  if (stage === STAGE.FRUIT) return [canopy(), [fruit(0), bottle(0), fruit(1), bottle(1), chili(), fruit(2), bottle(3)].map((art, i) => h('div', { class: 'raining', style: { ...teamVar([0, 0, 0, 1, 0, 0, 3][i]), left: `${6 + i * 13.5}%`, 'animation-delay': `${-((i * 1.1) % 2.6)}s` } }, art))];
  const along = [[17, 50, obstacle(0)], [31, 14, bottle(1), 1], [43, 42, obstacle(2)], [56, 8, obstacle(1)], [64, 46, bottle(3), 3], [69, 16, obstacle(0)]];
  return [...along.map(([left, bottom, art, color = 0]) => h('div', { class: 'prop', style: { ...teamVar(color), left: `${left}%`, bottom: `${bottom}%` } }, art)), h('div', { class: 'end' }, tree())];
}

/** `runners`: [{ name, color }]. Call `move` with where each one is now. */
export function lanes(runners, stage) {
  const n = runners.length;
  const pets = runners.map((r, i) => h('div', { class: 'sprinter gliding', style: { ...teamVar(r.color), bottom: `${50 - laneOf(i, n) * 47}%`, 'z-index': i + 1, 'margin-left': `${((i * 5) % 13) * 5}px` } },
    chameleon('cham walk', r.color), h('span', {}, r.name)));
  const world = jungle();
  return {
    el: h('div', { class: `replay field ${stage === STAGE.RACE ? 'to-tree' : ''}`, style: { '--pet': petSize(n) }, role: 'img', 'aria-label': t.stages[stage] }, world.behind, props(stage), pets),
    move(where) {
      const now = pets.map((_, i) => where(i));
      const full = stage === STAGE.FLY ? 0.7 : 1; // hardly anybody eats every fly
      const podium = now.map((p) => p?.pos ?? 0).sort((a, b) => b - a);
      now.forEach((p, i) => {
        if (!p) return;
        pets[i].style.left = `calc(${stage === STAGE.FRUIT ? p.x ?? 0.5 : Math.min(1, p.pos / full)} * (100% - var(--pet) - var(--end)))`;
        pets[i].classList.toggle('first', podium[0] > 0 && p.pos === podium[0]);
        pets[i].classList.toggle('named', podium[0] > 0 && p.pos >= podium[Math.min(2, podium.length - 1)]);
        pets[i].classList.toggle('rest', p.state === MOVE.DONE);
      });
    },
  };
}
