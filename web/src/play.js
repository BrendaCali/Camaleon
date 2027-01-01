// The phone. Runs each stage's game, seals the score, opens it by itself when
// the stage closes, and wears the colour of the player's team.
import { StrKey } from '@stellar/stellar-sdk';
import { LEARN_SECS, LOOKBACK, NONE, STATUS, latestLedger, newSalt, now, sealOf, seedOf, sendOut, shareOf, sharesOf, sleep, stageAfter, startOf, syncClock } from './game.js';
import { api, explorer, fmt, langButton, teamVar, wallet, existingWallet } from './app.js';
import { CONTRACT_ID } from './config.js';
import { t } from './i18n.js';
import { chameleon } from './art.js';
import { GAMES, GAME_SECS } from './games.js';
import { Live } from './live.js';
import { liveRivals } from './pack.js';
import { CHANGE_SECS, COUNT_SECS, LAST_SECS, board, finalCount, score as scoreOf } from './board.js';
import { countdown, howTo, meanwhile } from './next.js';
import { linked } from './purse.js';
import { h, mount } from './ui.js';
import { w } from './words.js';

const READY_SECS = 3;
const SEND_SECS = 6; // room for the sealed score to reach the ledger

const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s) => Uint8Array.from(s.match(/../g), (x) => parseInt(x, 16));

export async function playPage(id, page) {
  let me = existingWallet('player');
  let key = '';
  let myVote = null; // { round, score, salt, state: sending | sealed | open | lost }
  let busy = false; // a game is on screen, so nothing else may replace it
  const live = new Live(id);
  page.onleave = () => live.close();
  let before = null; // what this player looked like after the last settled stage
  let news = null;
  let names = null; // address -> nickname, for the names above the chameleons
  async function learnNames() {
    if (names) return;
    names = new Map();
    try { (await api.joined(id, Math.max(1, (await latestLedger()) - LOOKBACK))).forEach((p) => names.set(p.player, p.name)); }
    catch (e) { console.warn(e); names = null; }
  }
  const nicknames = (g) => g.players.map((x) => (me && x.addr === me.publicKey() ? t.you : names?.get(x.addr)));
  let working = false;
  const voteKey = `vote:${CONTRACT_ID}:${id}`;
  try { const v = JSON.parse(localStorage.getItem(voteKey)); if (v) myVote = { ...v, salt: unhex(v.salt) }; } catch { /* no saved vote */ }
  await syncClock();

  const root = h('div', { class: 'phone' });
  const show = (k, color, ...mid) => {
    if (key === k) return;
    key = k;
    root.classList.toggle('team', color != null);
    root.style.setProperty('--team', color == null ? 'transparent' : `var(--c${color})`);
    root.replaceChildren(
      h('div', { class: 'row', style: { 'justify-content': 'space-between' } }, h('strong', {}, `Camaleón · ${t.game(id)}`), langButton()),
      h('div', { class: 'mid' }, mid), h('small', { style: { 'text-align': 'center' } }, t.testnet));
  };
  mount(root);
  const pet = (team = null, cls = '') => h('div', { class: `me ${cls}` }, chameleon('cham sway', team));

  const demo = location.hash.endsWith('/auto'); // opened by the demo: no nickname to type
  let autoJoin = demo;
  function askName() {
    if (key.startsWith('name')) return;
    const input = h('input', { maxlength: 20, autocomplete: 'nickname', required: true });
    const err = h('p', { class: 'err', role: 'alert' });
    const btn = h('button', { type: 'submit' }, t.join);
    show('name', null, pet(), h('p', { class: 'big' }, autoJoin ? t.joining : t.tagline), h('form', {
      hidden: autoJoin, class: 'stack', style: { width: '100%' },
      onsubmit: async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name || new TextEncoder().encode(name).length > 24) { err.textContent = t.badName; return; }
        btn.disabled = true; btn.textContent = t.joining; err.textContent = '';
        try { me = await wallet('player'); await api.join(me, id, name); joined = true; }
        catch (x) {
          if (x.code === 4) joined = true;
          else { console.error(x); err.textContent = t.error; btn.disabled = false; btn.textContent = t.join; btn.form.hidden = false; }
        }
      },
    }, h('label', {}, t.yourName, input, h('small', {}, t.nameHelp)), btn, err));
    if (autoJoin) { autoJoin = false; input.value = t.you; input.form.requestSubmit(); }
  }

  async function sendScore(g, index, score) {
    myVote = { round: g.round, score, salt: newSalt(), state: 'sending' };
    localStorage.setItem(voteKey, JSON.stringify({ ...myVote, state: 'sealed', salt: hex(myVote.salt) }));
    busy = false;
    playing(g, index);
    const seal = sealOf(id, g.round, index, score, myVote.salt);
    try { await api.vote(me, id, index, seal, g.vote_ends); myVote.state = 'sealed'; }
    catch (e) { console.warn(e); myVote.state = 'lost'; }
  }

  async function playGame(g, index) {
    const p = g.players[index];
    busy = true;
    try {
      show(`ready${g.round}`, p.color, h('p', {}, `${t.youAre} `, h('strong', {}, t.colors[p.color]), ` · ${t.points(1 + p.points)}`), h('p', {}, h('strong', {}, t.teamSize(g.players.filter((x) => x.color === p.color).length))),
        h('h2', {}, t.stages[g.stage]), countdown(startOf(g), t.startsIn), howTo(g.stage, p.color));
      // Everybody leaves at the same second. Whoever is late leaves right away.
      await sleep(Math.max(1, startOf(g) - now()) * 1000);
      if (!page.alive) return;
      live.enter(g.round); // before the first message of this stage
      const game = GAMES[g.stage](p.color, { seed: seedOf(id, g.round), rivals: liveRivals(live, g.round, index, g.players.map((x) => x.color), g.players.map((x) => names?.get(x.addr))) });
      key = `game${g.round}`;
      root.replaceChildren(game.el);
      const score = await game.done;
      if (page.alive) sendScore(g, index, score);
    } finally { busy = false; }
  }

  /** After each game: what you did and how every colour is doing. Nobody changes
   *  colour until the last one is over. */
  function report(g, p) {
    const settled = g.status === STATUS.PLAYING ? g.round - 1 : g.round;
    if (before && settled > before.settled) {
      news = { settled, until: g.status === STATUS.PLAYING ? startOf(g) - LEARN_SECS : now() + LAST_SECS, scored: p.points > before.points };
    }
    before = { settled, points: p.points };
    if (!news || now() > news.until) return false;
    const played = myVote?.round === settled && myVote.state !== 'lost';
    show(`news${settled}`, p.start_color,
      played && h('p', { class: 'big' }, t.mine[g.last.stage](myVote.score)),
      news.scored && h('p', {}, h('strong', {}, t.plusPoint)),
      h('h2', {}, t.standing), scoreOf(g, p.start_color),
      g.status === STATUS.PLAYING ? countdown(startOf(g)) : h('p', {}, h('strong', {}, t.changing)));
    return true;
  }

  function playing(g, index) {
    const p = g.players[index];
    if (myVote?.round === g.round && myVote.state !== 'lost') {
      const { state, score } = myVote;
      return show(`sent${g.round}${state}`, p.color, stageAfter(g) === NONE && pet(p.color, 'small'), h('p', { class: 'big' }, t.mine[g.stage](score)),
        h('p', {}, h('strong', {}, state === 'sending' ? t.sealing : t.sealed)), meanwhile(g, p.color), h('small', {}, t.sealedHelp));
    }
    if (myVote?.round === g.round || Number(g.vote_ends) - now() < READY_SECS + GAME_SECS[g.stage] + SEND_SECS) {
      return show(`missed${g.round}`, p.color, stageAfter(g) === NONE && pet(p.color, 'small'), h('p', { class: 'big' }, t.missed), h('p', {}, t.missedHelp), meanwhile(g, p.color));
    }
    playGame(g, index);
  }

  /** A shower of paper in the four colours, for whoever won something. */
  const confetti = () => h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 36 }, (_, i) => h('i', { style: { ...teamVar(i % 4), left: `${(i * 37) % 100}%`, 'animation-delay': `${(i % 9) * 0.22}s`, 'animation-duration': `${2.4 + (i % 5) * 0.35}s` } })));

  function finished(g, p) {
    // Whoever has just played sees the change of colours and the count first.
    const since = news ? now() - news.until : Infinity;
    const who = { who: nicknames(g), me: g.players.indexOf(p) };
    if (since < CHANGE_SECS) {
      return show('change', p.color, h('h2', {}, t.finalResult), h('p', { class: 'big' }, p.color !== p.start_color ? t.turned(t.colors[p.color]) : t.stay(t.colors[p.color])), board(g, { mine: p.color, ...who }));
    }
    if (since < CHANGE_SECS + COUNT_SECS) return show('count', p.color, finalCount(g.players.map((x) => x.color), g.winner_color, who.who, who.me));
    const prize = shareOf(g, p);
    const addr = me.publicKey();
    const dest = h('input', { placeholder: 'G…', autocomplete: 'off', spellcheck: 'false', value: linked()?.address ?? '' });
    const msg = h('p', { class: 'err', role: 'alert' });
    const btn = h('button', { type: 'submit' }, t.send);
    show(`end${p.paid}`, p.color, pet(p.color), h('p', { class: 'big' }, t.wins(t.colors[g.winner_color])),
      prize > 0n ? [confetti(), h('div', { class: 'prize-card' }, h('p', {}, t.youGot), h('p', { class: 'money' }, fmt(prize)), h('p', {}, `XLM · ${t.points(sharesOf(g, p))}`)), !p.paid && h('p', {}, t.payComing)]
        : h('p', {}, p.played ? t.notWinner(t.colors[p.color]) : t.noPrize),
      h('p', { class: 'row after' }, h('a', { class: 'btn', href: '#/billetera', target: '_top' }, w.open), h('a', { href: explorer('account', addr), target: '_blank', rel: 'noopener' }, w.history)),
      p.paid && h('details', {}, h('summary', {}, t.sendOut), h('form', {
        class: 'stack',
        onsubmit: async (e) => {
          e.preventDefault();
          const to = dest.value.trim();
          if (!StrKey.isValidEd25519PublicKey(to)) { msg.textContent = t.badAddress; return; }
          btn.disabled = true; btn.textContent = t.sending; msg.textContent = '';
          try { const r = await sendOut(me, to, prize); btn.textContent = t.sentOk; msg.replaceChildren(h('a', { href: explorer('tx', r.hash), target: '_blank', rel: 'noopener' }, t.sentOk)); }
          catch (x) { console.error(x); btn.disabled = false; btn.textContent = t.send; msg.textContent = t.error; }
        },
      }, h('label', {}, t.address, dest), btn, msg)));
  }

  /** Opens the vote, and keeps the game moving if the host's screen is gone. */
  async function chores(g, index) {
    if (working) return;
    working = true;
    try {
      if (g.status === STATUS.PLAYING) {
        if (myVote?.round === g.round && myVote.state === 'sealed' && now() > Number(g.vote_ends) + 1) {
          await api.reveal(me, id, index, myVote.score, myVote.salt);
          myVote.state = 'open';
        } else if (now() > Number(g.reveal_ends) + 8 + (index % 5) * 3) await api.resolve(me, id);
      } else if (g.status === STATUS.FINISHED) {
        endedAt ??= now();
        const p = g.players[index];
        if (!p.paid && shareOf(g, p) > 0n && now() > endedAt + 25) await api.pay(me, id, index, 1);
      }
    } catch (e) { if (![8, 9].includes(e.code)) console.warn(e); if (e.code === 9) myVote.state = 'open'; }
    working = false;
  }

  let joined = false;
  let endedAt = null;
  while (page.alive) {
    if (busy) { await sleep(500); continue; } // playing: nothing to ask or to change
    try {
      const g = await api.game(id);
      if (!page.alive) break;
      const index = me ? g.players.findIndex((p) => p.addr === me.publicKey()) : -1;
      if (g.status === STATUS.OPEN) {
        if (me && !joined && !key) joined = (await api.name(id, me.publicKey())) != null;
        if (joined) show('lobby', null, pet(), h('p', { class: 'big' }, t.inLobby), h('p', {}, demo ? t.demoHelp : t.lobbyHelp));
        else askName();
      } else if (g.status === STATUS.REFUNDED) show('refund', null, h('p', { class: 'big' }, t.refunded));
      else if (index < 0) show('out', null, h('p', { class: 'big' }, t.notIn), window === window.top && h('a', { class: 'btn', href: `#/pantalla/${id}` }, t.game(id)));
      else {
        learnNames();
        if (report(g, g.players[index])) { /* showing how the stage ended */ }
        else if (g.status === STATUS.PLAYING) playing(g, index);
        else finished(g, g.players[index]);
        chores(g, index);
      }
    } catch (e) {
      if (e.code === 1) { show('none', null, h('p', { class: 'big' }, t.notFound), h('a', { class: 'btn', href: '#/' }, t.back)); return; }
      console.warn(e);
    }
    await sleep(2500);
  }
}
