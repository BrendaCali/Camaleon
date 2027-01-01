import '@fontsource-variable/bricolage-grotesque';
import './style.css';
import { STAGE, UNIT, VOTE_SECS } from './game.js';
import { api, explorer, langButton, teamVar, wallet } from './app.js';
import { CONTRACT_ID } from './config.js';
import { GAMES } from './games.js';
import { t } from './i18n.js';
import { practiceRivals } from './pack.js';
import { playPage } from './play.js';
import { screenPage } from './screen.js';
import { bottle, chameleon, fly, fruit } from './art.js';
import { h, mount } from './ui.js';

function home() {
  const code = h('input', { inputmode: 'numeric', pattern: '[0-9]+', required: true });
  mount(h('div', { class: 'home' },
    h('div', { class: 'parade' }, [0, 1, 2, 3].map((c) => h('div', { style: teamVar(c) }, chameleon('cham', c)))),
    h('div', { class: 'stack' }, h('h1', {}, 'Camaleón'), h('p', { class: 'tag' }, t.tagline), h('p', {}, t.intro),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/crear' }, t.create), h('button', { class: 'quiet', onclick: () => { location.hash = '#/demo'; } }, t.demo), h('a', { href: '#/practica' }, t.practice))),
    h('form', { class: 'codeform', onsubmit: (e) => { e.preventDefault(); location.hash = `#/jugar/${Number(code.value)}`; } }, h('label', {}, t.code, code), h('button', { class: 'quiet', type: 'submit' }, t.joinCode)),
    h('div', { class: 'rules', style: teamVar(3) }, h('h2', {}, t.rulesTitle), h('ul', {}, t.stages.map((s, i) => h('li', {}, [fly, (cls) => bottle(3, cls), (cls) => fruit(0, cls)][i]('rule-icon'), h('span', {}, h('strong', {}, s), h('br'), t.stageHelp[i], ' ', t.whoWins[i]))))),
    h('div', { class: 'row small' }, h('span', {}, t.testnet), h('a', { href: explorer('contract', CONTRACT_ID), target: '_blank', rel: 'noopener' }, t.verify), langButton())));
}

async function newGame(options, status) {
  status(t.preparing);
  const host = await wallet('host');
  status(t.creating);
  return (await api.create(host, options)).value;
}

function createPage() {
  const prize = h('input', { type: 'number', min: '0.1', max: '5000', step: '0.1', value: '3', required: true });
  const pick = (values, chosen) => h('select', {}, values.map((v) => h('option', { value: v, selected: v === chosen }, String(v))));
  const colors = pick([2, 3, 4], 4);
  const rounds = pick([3, 6, 9], 3);
  const err = h('p', { class: 'err', role: 'alert' });
  const btn = h('button', { type: 'submit' }, t.create);
  mount(h('form', {
    class: 'panel stack',
    onsubmit: async (e) => {
      e.preventDefault();
      btn.disabled = true; err.textContent = '';
      try {
        const id = await newGame({ prize: BigInt(Math.round(Number(prize.value) * Number(UNIT))), colors: Number(colors.value), maxRounds: Number(rounds.value), voteSecs: VOTE_SECS, revealSecs: 30 }, (s) => { btn.textContent = s; });
        location.hash = `#/pantalla/${id}`;
      } catch (x) { console.error(x); err.textContent = t.error; btn.disabled = false; btn.textContent = t.create; }
    },
  }, h('h1', {}, t.create), h('label', {}, t.prize, prize, h('small', {}, t.prizeHelp)), h('label', {}, t.teams, colors), h('label', {}, t.rounds, rounds, h('small', {}, t.roundsHelp)), btn, err, h('small', {}, t.testnet), h('a', { href: '#/' }, t.back)));
}

async function demoPage(page) {
  const line = h('h2', { role: 'status' });
  mount(h('div', { class: 'panel stack' }, h('div', { style: teamVar(2) }, chameleon('cham', 2)), line));
  try {
    const id = await newGame({ prize: 3n * UNIT, colors: 4, maxRounds: 3, voteSecs: VOTE_SECS, revealSecs: 30 }, (s) => { line.textContent = s; });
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
  if (name === 'crear') return createPage();
  if (name === 'practica') return practicePage();
  if (name === 'demo') return demoPage(page);
  if (name === 'pantalla' && n) return screenPage(n, page);
  if (name === 'jugar' && n) return playPage(n, page);
  return home();
}
addEventListener('hashchange', route);
route();
