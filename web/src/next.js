// The break between two games: what comes next, how it is played, and the seconds left.
import { bottle, chili, fruit } from './art.js';
import { clip } from './clip.js';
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

/** What each thing in the fruit rain gives. Before you know your colour, the bottles are plain. */
const worths = (color) => [[fruit(0), '+1'], [bottle(color ?? 0), '+2', color], [bottle(((color ?? 0) + 1) % 4), '−1', color == null ? null : (color + 1) % 4], [chili(), '−1']]
  .map(([art, points, c], i) => h('li', { style: { '--team': c == null ? '#c9d3cd' : `var(--c${c})` } }, art, h('span', {}, h('strong', {}, points), t.fruitWorth[i])));

/** How a game is played: a short animation and a few lines. `color`: the reader's team, if known. */
export const howTo = (stage, color = null) => h('div', { class: 'howto' }, clip(stage, color ?? undefined),
  h('p', { class: 'big' }, t.stageHelp[stage]),
  stage === STAGE.RACE && h('ul', { class: 'powers' }, [0, 1, 2, 3].map((c) => h('li', { style: teamVar(c) }, bottle(c), h('span', {}, h('strong', {}, t.powers[c]), t.powerHelp[c])))),
  stage === STAGE.FRUIT && h('ul', { class: 'powers' }, worths(color)),
  t.tips[stage].map((tip) => h('p', {}, tip)));

/** While the others finish: when the results come, and the game that follows. */
export function meanwhile(g, color) {
  const next = stageAfter(g);
  return [countdown(resultsOf(g), next === NONE ? t.finalIn : t.resultsIn, t.opening),
    next !== NONE && h('h2', {}, t.upNext(t.stages[next])), next !== NONE && howTo(next, color)];
}
