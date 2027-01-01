import '@fontsource-variable/bricolage-grotesque';
import './style.css';
import './site.css';
import { STAGE, UNIT, balanceOf, topUp } from './game.js';
import { teamVar, wallet } from './app.js';
import { GAMES } from './games.js';
import { homePage } from './home.js';
import { t } from './i18n.js';
import { practiceRivals } from './pack.js';
import { playPage } from './play.js';
import { screenPage } from './screen.js';
import { createPage, joinPage, openGame } from './start.js';
import { walletPage } from './walletpage.js';
import { chameleon } from './art.js';
import { h, mount } from './ui.js';

/** The prize, the simulated players' accounts and every fee of a demo, with room to spare. */
const DEMO_COST = 150n * UNIT;

async function demoPage(page) {
  const line = h('h2', { role: 'status' });
  mount(h('div', { class: 'panel stack' }, h('div', { style: teamVar(2) }, chameleon('cham', 2)), line));
  try {
    line.textContent = t.preparing;
    const host = (await wallet('host')).publicKey();
    if (await balanceOf(host) < DEMO_COST) await topUp(host);
    const id = await openGame({ prize: 3n * UNIT, colors: 4, maxRounds: 3 }, (s) => { line.textContent = s; });
    sessionStorage.setItem(`demo:${id}`, '1');
    if (page.alive) location.replace(`#/pantalla/${id}`);
  } catch (e) { console.error(e); mount(h('div', { class: 'panel stack' }, h('h2', {}, t.error), h('a', { class: 'btn', href: '#/' }, t.back))); }
}

/** The games without a match, to try them or to warm up. */
function practicePage() {
  const color = Math.floor(Math.random() * 4);
  const show = (...kids) => mount(h('div', { class: 'phone team', style: teamVar(color) }, kids));
  const pet = () => h('div', { class: 'me' }, chameleon('cham sway', color));
  function card(stage, score) {
    show(h('strong', {}, t.stages[stage]), h('div', { class: 'mid' }, pet(),
      h('p', { class: 'big' }, score == null ? t.stageHelp[stage] : t.mine[stage](score)),
      h('button', { onclick: () => play(stage) }, score == null ? t.huntStart : t.huntAgain),
      h('button', { class: 'link', onclick: () => card((stage + 1) % GAMES.length) }, t.otherGame)), h('a', { href: '#/' }, t.back));
  }
  async function play(stage) {
    const seed = Math.floor(Math.random() * 1e9);
    const game = GAMES[stage](color, { seed, rivals: practiceRivals(stage, color, seed) });
    show(game.el);
    const score = await game.done;
    if (game.el.isConnected) card(stage, score);
  }
  card(STAGE.FLY);
}

let page = null;
function route() {
  if (page) { page.alive = false; page.onleave?.(); }
  page = { alive: true };
  const [, name, id] = location.hash.split('/');
  const n = Number(id);
  if (name === 'crear') return createPage(page);
  if (name === 'entrar') return joinPage(page);
  if (name === 'billetera') return walletPage(page);
  if (name === 'practica') return practicePage();
  if (name === 'demo') return demoPage(page);
  if (name === 'pantalla' && n) return screenPage(n, page);
  if (name === 'jugar' && n) return playPage(n, page);
  return homePage(page);
}
addEventListener('hashchange', route);
route();
