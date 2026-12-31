// How the teams are doing after a stretch: chameleons and score of each colour.
import { chameleon } from './art.js';
import { STAGE } from './game.js';
import { lang, t } from './i18n.js';
import { teamStats } from './stats.js';
import { h, teamVar } from './ui.js';

export function board(stage, before, after, scores, mine = null) {
  const teams = teamStats(stage, before, after, scores);
  return h('ul', { class: 'board' }, teams.map((x) => {
    const change = x.now - x.ran;
    const did = stage === STAGE.FLY ? t.eachAte(x.average.toLocaleString(lang, { maximumFractionDigits: 1 })) : stage === STAGE.RACE ? t.ofTheWay : t.arrived(x.sum, x.ran);
    return h('li', { class: x.color === mine ? 'mine' : '', style: teamVar(x.color) },
      h('div', { class: 'face' }, chameleon('cham', x.color)),
      h('div', { class: 'line' }, h('strong', {}, t.colors[x.color]), h('b', {}, t.pets(x.now)), change !== 0 && h('em', {}, change > 0 ? `+${change}` : `−${-change}`)),
      h('div', { class: 'line' }, h('div', { class: 'bar' }, h('i', { style: { transform: `scaleX(${x.percent / 100})` } })), h('b', {}, `${x.percent} %`)),
      h('small', {}, x.ran ? did : t.noOneRan));
  }));
}
