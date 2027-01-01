// The break between two games: what comes next, how it is played, and the seconds left.
import { bottle } from './art.js';
import { NONE, STAGE, now, resultsOf, stageAfter } from './game.js';
import { t } from './i18n.js';
import { h, teamVar } from './ui.js';

/** Counts down to `at` by itself, for as long as it is on the page. `late` is what
 *  it says afterwards, when `at` is only an estimate. */
export function countdown(at, label = t.nextIn, late = null) {
  const number = h('b');
  const el = h('p', { class: 'countdown', role: 'timer' }, `${label} `, number);
  const draw = () => {
    const left = Math.max(0, Math.ceil(at - now()));
    if (left || !late) number.textContent = left;
    else if (number.isConnected) el.replaceChildren(late);
  };
  draw();
  const timer = setInterval(() => { if (el.isConnected) draw(); else clearInterval(timer); }, 250);
  return el;
}

/** How a game is played, in a few short lines. */
export const howTo = (stage) => h('div', { class: 'howto' },
  h('p', { class: 'big' }, t.stageHelp[stage]),
  stage === STAGE.RACE && h('ul', { class: 'powers' }, [0, 1, 2, 3].map((c) => h('li', { style: teamVar(c) }, bottle(c), h('span', {}, h('strong', {}, t.powers[c]), t.powerHelp[c])))),
  t.tips[stage].map((tip) => h('p', {}, tip)));

/** While the others finish: when the results come, and the game that follows. */
export function meanwhile(g) {
  const next = stageAfter(g);
  return [countdown(resultsOf(g), next === NONE ? t.finalIn : t.resultsIn, t.opening),
    next !== NONE && h('h2', {}, t.upNext(t.stages[next])), next !== NONE && howTo(next)];
}
