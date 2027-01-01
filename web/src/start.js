// The two ways into a match: creating one, with the prize, and joining with its number.
import { chameleon } from './art.js';
import { api, existingWallet, fmt, teamVar, wallet } from './app.js';
import { RESERVE, STATUS, UNIT, VOTE_SECS, balanceOf, toStroops } from './game.js';
import { lang, t } from './i18n.js';
import { dollars, xlmPrice } from './price.js';
import { moneyMoved, onMoney } from './purse.js';
import { scanGame } from './scan.js';
import { frame, icon, leaving } from './shell.js';
import { winnersOf } from './stats.js';
import { h } from './ui.js';
import { depositSheet } from './walletpage.js';
import { w } from './words.js';

const MAX_PRIZE = 5000n * UNIT;
const games = () => { try { return JSON.parse(localStorage.getItem('games')) ?? []; } catch { return []; } };

/** Opens a game with the organizer's wallet and returns its number. */
export async function openGame(options, say) {
  say(t.preparing);
  const host = await wallet('host');
  say(t.creating);
  const { value } = await api.create(host, { voteSecs: VOTE_SECS, revealSecs: 30, ...options });
  moneyMoved();
  return value;
}

/** A row of options, one of them chosen. */
function options(name, label, values, chosen, onpick) {
  return h('fieldset', { class: 'options' }, h('legend', {}, label), h('div', {}, values.map((v) => h('label', {}, h('input', { type: 'radio', name, value: v, checked: v === chosen, onchange: () => onpick(v) }), h('span', {}, String(v))))));
}

export function createPage(page) {
  let teams = 4; let rounds = 3; let balance = null; let price = null;
  const prize = h('input', { class: 'huge', inputmode: 'decimal', autocomplete: 'off', value: '50', oninput: () => draw() });
  const people = h('input', { type: 'range', min: 4, max: 40, value: 20, oninput: () => draw() });
  const count = h('b', {});
  const money = h('div', { class: 'ledger-lines' });
  const ticket = h('div', { class: 'ticket' });
  const err = h('p', { class: 'err', role: 'alert' });
  const go = h('button', { class: 'main', type: 'submit' }, w.lock);
  let busy = false;

  function draw() {
    const n = toStroops(prize.value);
    const left = balance == null || n == null ? null : balance - n - RESERVE;
    count.textContent = people.value;
    err.textContent = '';
    money.replaceChildren(h('p', {}, h('span', {}, w.youHave), h('b', { class: 'num' }, balance == null ? '…' : `${fmt(balance)} XLM`)),
      left != null && left >= 0n ? h('p', {}, h('span', {}, w.after), h('b', { class: 'num' }, `${fmt(balance - n)} XLM`)) : '',
      left != null && left < 0n ? h('p', { class: 'lack' }, h('span', {}, w.short(fmt(-left)))) : '',
      h('button', { class: 'link', type: 'button', disabled: balance == null, onclick: () => depositSheet('host') }, w.deposit));
    const winners = winnersOf(Number(people.value), teams);
    ticket.replaceChildren(h('p', {}, w.preview), h('p', { class: 'sum' }, n == null ? '0' : fmt(n), h('small', {}, ' XLM')),
      price != null && n != null && h('div', { class: 'usd' }, h('b', {}, w.usd(dollars(n, price, lang))), h('small', {}, w.usdHelp)),
      h('div', { class: 'squad' }, Array.from({ length: teams }, (_, c) => h('div', { style: teamVar(c) }, chameleon('cham', c), h('span', {}, t.colors[c])))),
      h('ul', {}, h('li', {}, w.winners(winners)), n != null && h('li', {}, w.each(fmt(n / BigInt(winners)))), h('li', {}, w.minutes(Math.round(rounds * 1.6)))));
    if (!busy) go.disabled = n == null || n > MAX_PRIZE || left == null || left < 0n;
  }
  const look = async () => {
    try { const b = await balanceOf((await wallet('host')).publicKey()); if (page.alive) { balance = b ?? 0n; draw(); } }
    catch (e) { console.warn(e); err.textContent = t.error; }
  };
  const chips = h('div', { class: 'quick' }, [10, 50, 100, 500].map((v) => h('button', { type: 'button', class: 'quiet', onclick: () => { prize.value = String(v); draw(); } }, String(v))));
  frame(page, 'create', h('div', { class: 'split' },
    h('form', {
      class: 'card form',
      onsubmit: async (e) => {
        e.preventDefault();
        if (busy || go.disabled) return;
        busy = true; go.disabled = true; err.textContent = '';
        try {
          const id = await openGame({ prize: toStroops(prize.value), colors: teams, maxRounds: rounds }, (s) => { go.textContent = s; });
          localStorage.setItem('games', JSON.stringify([id, ...games()].slice(0, 6)));
          if (page.alive) location.hash = `#/pantalla/${id}`;
        } catch (x) { console.error(x); busy = false; go.textContent = w.lock; draw(); err.textContent = t.error; }
      },
    }, h('div', {}, h('h1', {}, w.createTitle), h('p', {}, w.createLead)), h('label', {}, w.prize, prize), chips, money,
      h('div', { class: 'pair' }, options('teams', w.teams, [2, 3, 4], teams, (v) => { teams = v; draw(); }), options('rounds', w.rounds, [3, 6, 9], rounds, (v) => { rounds = v; draw(); })),
      h('label', {}, h('span', { class: 'between' }, w.people, count), people, h('small', {}, w.peopleHelp)), go, err),
    h('aside', { class: 'stack' }, ticket, games().length > 0 && h('div', { class: 'card' }, h('h2', {}, w.mine), h('p', { class: 'row' }, games().map((id) => h('a', { class: 'pill', href: `#/pantalla/${id}` }, w.game(id))))))));
  draw(); look();
  xlmPrice().then((p) => { if (page.alive) { price = p; draw(); } });
  leaving(page, onMoney(look));
}

export function joinPage(page) {
  const empty = (text) => [h('div', { class: 'waiting' }, chameleon('cham sway')), h('p', {}, text)];
  const found = h('div', { class: 'found', 'aria-live': 'polite' }, empty(w.typeIt));
  let turn = 0; let href = '';
  const code = h('input', { class: 'huge code', inputmode: 'numeric', maxlength: 9, autocomplete: 'off', placeholder: '0', oninput: () => search() });
  async function search() {
    const mine = ++turn;
    code.value = code.value.replace(/\D/g, '');
    const id = Number(code.value);
    href = '';
    if (!id || id > 4294967295) return found.replaceChildren(...empty(w.typeIt));
    await new Promise((r) => setTimeout(r, 350)); // while it is being typed
    if (mine !== turn) return null;
    found.replaceChildren(h('p', {}, w.looking));
    try {
      const g = await api.game(id);
      if (mine !== turn || !page.alive) return null;
      const me = existingWallet('player')?.publicKey();
      const inside = g.players.some((p) => p.addr === me);
      const open = g.status === STATUS.OPEN;
      const back = g.status === STATUS.PLAYING && inside;
      href = open || back ? `#/jugar/${id}` : g.status === STATUS.REFUNDED ? '' : `#/pantalla/${id}`;
      return found.replaceChildren(h('p', { class: `pill state${g.status}` }, w.state[g.status]), h('p', {}, `${w.game(id)} · ${w.prizeIs}`), h('p', { class: 'sum' }, fmt(g.settings.prize), h('small', {}, ' XLM')),
        h('div', { class: 'squad' }, Array.from({ length: g.settings.colors }, (_, c) => h('div', { style: teamVar(c) }, chameleon('cham', c)))),
        href ? h('a', { class: 'btn main', href }, open ? w.enter : back ? w.comeBack : w.result) : '', open ? h('small', {}, w.whereTo) : '');
    } catch (e) {
      if (mine !== turn) return null;
      if (e.code !== 1) console.warn(e);
      return found.replaceChildren(...empty(e.code === 1 ? w.none : w.failed));
    }
  }
  frame(page, 'join', h('div', { class: 'split even' },
    h('form', { class: 'card form', onsubmit: (e) => { e.preventDefault(); if (href) location.hash = href; } }, h('div', {}, h('h1', {}, w.joinTitle), h('p', {}, w.joinLead)),
      h('button', { class: 'main scan', type: 'button', onclick: () => scanGame((id) => { location.hash = `#/jugar/${id}`; }) }, icon('join'), w.scan), h('label', {}, w.number, code), h('a', { href: '#/practica' }, w.practice)),
    h('div', { class: 'ticket' }, found)));
  if (matchMedia('(min-width: 800px)').matches) code.focus();
}
