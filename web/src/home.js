// The home page: what the game is, what happens to the money, and where to start.
import { bottle, chameleon, fly, fruit } from './art.js';
import { explorer, teamVar } from './app.js';
import { CONTRACT_ID } from './config.js';
import { latestLedger } from './game.js';
import { lang, t } from './i18n.js';
import { jungle } from './jungle.js';
import { frame, leaving } from './shell.js';
import { h, nextFrame } from './ui.js';
import { w } from './words.js';

/** Four chameleons running through the jungle, and the network's real ledger under them. */
function scene(page) {
  const land = jungle();
  const ledger = h('b', {}, '…');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let x = 0; let last = performance.now();
  const run = (at) => {
    if (!page.alive) return;
    x += Math.min(60, at - last) * 0.16; last = at;
    land.scroll(x);
    nextFrame(run);
  };
  if (!still) nextFrame(run);
  const ask = async () => { try { const n = await latestLedger(); ledger.textContent = n.toLocaleString(lang); } catch { /* the next one will do */ } };
  ask();
  const timer = setInterval(ask, 5000);
  leaving(page, () => clearInterval(timer));
  return h('div', { class: 'window' },
    h('div', { class: 'field runway', 'aria-hidden': 'true' }, land.behind,
      h('i', { class: 'snack one' }, fly()), h('i', { class: 'snack two' }, fly()), h('i', { class: 'snack three' }, bottle(3)),
      [1, 3, 0, 2].map((c, i) => h('div', { class: 'runner', style: { ...teamVar(c), '--i': i } }, chameleon('cham walk', c))), land.front),
    h('a', { class: 'pulse', href: explorer('contract', CONTRACT_ID), target: '_blank', rel: 'noopener' }, h('i'), h('span', {}, w.live), h('span', { class: 'num' }, `${w.ledger} `, ledger)));
}

export function homePage(page) {
  frame(page, 'home',
    h('section', { class: 'hero' },
      h('div', { class: 'pitch' }, h('h1', {}, w.title), h('p', { class: 'lead' }, w.lead),
        h('div', { class: 'row' }, h('a', { class: 'btn main', href: '#/crear' }, w.organize), h('a', { class: 'btn ghost', href: '#/entrar' }, w.play)),
        h('p', { class: 'row small' }, h('a', { href: '#/demo' }, w.demo), h('a', { href: '#/practica' }, w.practice))),
      scene(page)),
    h('section', { class: 'block' }, h('h2', {}, w.howTitle),
      h('ol', { class: 'steps' }, w.how.map(([a, b], i) => h('li', { style: teamVar([0, 2, 3][i]) }, h('b', { class: 'num' }, String(i + 1)), h('h3', {}, a), h('p', {}, b))))),
    h('section', { class: 'block' }, h('h2', {}, w.gamesTitle),
      h('ul', { class: 'games' }, t.stages.map((s, i) => h('li', { class: `game${i}` }, [fly, (c) => bottle(3, c), (c) => fruit(0, c)][i]('game-art'), h('div', {}, h('h3', {}, s), h('p', {}, t.stageHelp[i])))))),
    h('footer', { class: 'block foot-note' }, h('p', {}, h('b', {}, `${w.testnet}. `), w.testnetLong),
      h('p', { class: 'row' }, h('a', { href: explorer('contract', CONTRACT_ID), target: '_blank', rel: 'noopener' }, w.contract), h('a', { href: 'https://github.com/BrendaCali/Camaleon', target: '_blank', rel: 'noopener' }, w.code))));
}
