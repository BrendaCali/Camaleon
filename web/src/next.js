// The break between two games: what comes next, how it is played, and the seconds left.
import { bottle } from './art.js';
import { STAGE, now } from './game.js';
import { t } from './i18n.js';
import { h, teamVar } from './ui.js';

/** Counts down to `at` by itself, for as long as it is on the page. */
export function countdown(at, label = t.nextIn) {
  const number = h('b');
  const el = h('p', { class: 'countdown', role: 'timer' }, `${label} `, number);
  const draw = () => { number.textContent = Math.max(0, Math.ceil(at - now())); };
  draw();
  const timer = setInterval(() => { if (el.isConnected) draw(); else clearInterval(timer); }, 250);
  return el;
}

/** How a game is played, in a few short lines. */
export const howTo = (stage) => h('div', { class: 'howto' },
  h('p', { class: 'big' }, t.stageHelp[stage]),
  stage === STAGE.RACE && h('ul', { class: 'powers' }, [0, 1, 2, 3].map((c) => h('li', { style: teamVar(c) }, bottle(c), h('span', {}, h('strong', {}, t.powers[c]), t.powerHelp[c])))),
  t.tips[stage].map((tip) => h('p', {}, tip)));
