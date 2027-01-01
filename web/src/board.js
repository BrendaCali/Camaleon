// How the teams are doing. After each game, only each colour's percentage and
// total. After the last one, every chameleon by name, the ones that change sides
// moving to the winning colour, and the final count.
import { chameleon } from './art.js';
import { lang, t } from './i18n.js';
import { standings } from './stats.js';
import { h, teamVar } from './ui.js';

const WAIT_MS = 1800; // time to see the old teams first
const EACH_MS = 380; // between one change and the next
const MOVE_MS = 700;

const member = (name, color, mine) => h('span', { class: `member ${mine ? 'mine' : ''}`, style: teamVar(color) }, chameleon('cham', color), h('span', {}, name ?? '·'));

/** Moves a chameleon from its team to another one, and dyes it on the way. */
function convert(el, color, crew) {
  const from = el.getBoundingClientRect();
  crew.append(el);
  const to = el.getBoundingClientRect();
  const dye = () => { el.style.setProperty('--team', `var(--c${color})`); el.firstChild.replaceWith(chameleon('cham', color)); };
  el.animate([
    { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` },
    { transform: `translate(${(from.left - to.left) * 0.4}px, ${(from.top - to.top) * 0.4 - 18}px) scale(1.5) rotate(12deg)`, offset: 0.6 },
    { transform: 'none' },
  ], { duration: MOVE_MS, easing: 'ease-in-out' });
  setTimeout(dye, MOVE_MS * 0.55);
}

const bar = (k) => h('div', { class: 'bar' }, h('i', { style: { transform: `scaleX(${k})` } }));

/** After a game: what share of it each colour got, and how it is doing so far. */
export function score(g, mine = null) {
  return h('ul', { class: 'board score' }, standings(g).map((x) => h('li', { class: x.color === mine ? 'mine' : '', style: teamVar(x.color) },
    h('div', { class: 'line' }, h('strong', {}, t.colors[x.color]), h('b', { class: 'percent' }, `${x.percent} %`)),
    bar(x.percent / 100),
    h('div', { class: 'line' }, h('span', {}, t.average[g.last.stage](x.average.toLocaleString(lang, { maximumFractionDigits: 1 })), ' ', t.perPet), h('b', {}, t.soFar(x.total))))));
}

/** After the last game. `who`: everybody's names, in the order of the game.
 *  `me`: the reader's place in it. */
export function board(g, { mine = null, who = [], me = -1 } = {}) {
  const before = g.players.map((p) => p.start_color);
  const after = g.players.map((p) => p.color);
  const teams = standings(g);
  const all = teams.reduce((sum, x) => sum + x.total, 0) || 1;
  const members = before.map((color, i) => member(who[i], color, i === me));
  const size = before.length > 24 ? 'tiny' : before.length > 14 ? 'small' : '';
  const rows = new Map(teams.map((x) => {
    const change = x.now - x.size;
    const count = h('b', { class: 'count' }, t.pets(x.size));
    const crew = h('div', { class: 'crew' }, members.filter((_, i) => before[i] === x.color));
    const more = change !== 0 && h('em', {}, change > 0 ? `+${change}` : `−${-change}`);
    return [x.color, { has: x.size, count, crew, more, el: h('li', { class: x.color === mine ? 'mine' : '', style: teamVar(x.color) },
      h('div', { class: 'line' }, h('strong', {}, t.colors[x.color]), count, more),
      crew,
      h('div', { class: 'line' }, bar(x.total / all), h('b', {}, `${Math.round((x.total / all) * 100)} %`))) }];
  }));
  const el = h('ul', { class: `board ${size}` }, [...rows.values()].map((r) => r.el));
  const moves = before.flatMap((from, i) => (after[i] !== from ? [{ i, from, to: after[i] }] : []));
  moves.forEach(({ i, from, to }, k) => setTimeout(() => {
    if (!el.isConnected) return;
    convert(members[i], to, rows.get(to).crew);
    for (const [c, by] of [[from, -1], [to, 1]]) {
      const row = rows.get(c);
      row.has += by;
      row.count.textContent = t.pets(row.has);
      row.count.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], 300);
    }
  }, WAIT_MS + k * Math.min(EACH_MS, 3600 / moves.length)));
  return el;
}

/** How long each part of the ending is shown, in seconds: the last game, the
 *  change of colours and the count. Then comes the winner. */
export const LAST_SECS = 6;
export const CHANGE_SECS = 10;
export const COUNT_SECS = 8;

/** The final count: the chameleons step up one by one and each colour adds them up. */
export function finalCount(colors, winner, who = [], me = -1) {
  const teams = [0, 1, 2, 3].filter((c) => colors.includes(c));
  const totals = teams.map((c) => colors.filter((x) => x === c).length);
  const most = Math.max(...totals);
  const columns = teams.map((c) => {
    const number = h('b', {}, '0');
    const crew = h('div', { class: 'crew' });
    return { c, n: 0, number, crew, el: h('div', { class: 'pile', style: teamVar(c) }, number, h('strong', {}, t.colors[c]), crew) };
  });
  const verdict = h('p', { class: 'big verdict', role: 'status' }, t.counting);
  const el = h('div', { class: `final-count ${colors.length > 24 ? 'tiny' : colors.length > 14 ? 'small' : ''}` }, h('h2', {}, t.finalCount), h('div', { class: 'piles' }, columns.map((x) => x.el)), verdict, h('p', {}, t.mostWins));
  // One from each colour in turn, so nobody knows who wins until the end.
  const turns = Array.from({ length: most }, (_, k) => columns.flatMap((x) => { const i = colors.map((c, at) => (c === x.c ? at : -1)).filter((at) => at >= 0)[k]; return i === undefined ? [] : [[x, i]]; })).flat();
  const step = Math.min(420, 4800 / turns.length);
  turns.forEach(([x, i], k) => setTimeout(() => {
    x.n += 1;
    x.number.textContent = x.n;
    x.number.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], 220);
    const one = member(who[i], x.c, i === me);
    x.crew.append(one);
    one.animate([{ transform: 'translateY(40px) scale(.3)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.15)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 320);
  }, 600 + k * step));
  setTimeout(() => {
    columns.forEach((x) => x.el.classList.add(x.c === winner ? 'wins' : 'loses'));
    verdict.textContent = t.winsWith(t.colors[winner], most);
  }, 900 + turns.length * step);
  return el;
}
