// The phone. Seals the vote, opens it by itself when voting closes, and wears
// the colour of the player's team.
import { StrKey } from '@stellar/stellar-sdk';
import { NONE, STAGE, STATUS, newSalt, now, sealOf, sendOut, shareOf, sharesOf, sleep, syncClock } from './game.js';
import { api, explorer, fmt, langButton, teamVar, wallet, existingWallet } from './app.js';
import { CONTRACT_ID } from './config.js';
import { t } from './i18n.js';
import { chameleon, fly, place } from './art.js';
import { scene } from './scene.js';
import { h, mount, moveIcon } from './ui.js';

const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (s) => Uint8Array.from(s.match(/../g), (x) => parseInt(x, 16));

export async function playPage(id, page) {
  let me = existingWallet('player');
  let key = '';
  let myVote = null; // { round, choice, salt, state: sending | sealed | open }
  let before = null; // what this player looked like after the last settled stage
  let news = null;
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
  const pet = (team = null, cls = '') => h('div', { class: `me ${cls}` }, chameleon('cham', team));

  function askName() {
    if (key.startsWith('name')) return;
    const input = h('input', { maxlength: 20, autocomplete: 'nickname', required: true });
    const err = h('p', { class: 'err', role: 'alert' });
    const btn = h('button', { type: 'submit' }, t.join);
    show('name', null, pet(), h('p', { class: 'big' }, t.tagline), h('form', {
      class: 'stack', style: { width: '100%' },
      onsubmit: async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name || new TextEncoder().encode(name).length > 24) { err.textContent = t.badName; return; }
        btn.disabled = true; btn.textContent = t.joining; err.textContent = '';
        try { me = await wallet('player'); await api.join(me, id, name); joined = true; }
        catch (x) {
          if (x.code === 4) joined = true;
          else { console.error(x); err.textContent = t.error; btn.disabled = false; btn.textContent = t.join; }
        }
      },
    }, h('label', {}, t.yourName, input, h('small', {}, t.nameHelp)), btn, err));
  }

  async function castVote(g, index, choice) {
    myVote = { round: g.round, choice, salt: newSalt(), state: 'sending' };
    localStorage.setItem(voteKey, JSON.stringify({ ...myVote, state: 'sealed', salt: hex(myVote.salt) }));
    playing(g, index);
    try { await api.vote(me, id, index, sealOf(id, g.round, index, choice, myVote.salt)); myVote.state = 'sealed'; }
    catch (e) { console.warn(e); if (e.code !== 9) { myVote = null; localStorage.removeItem(voteKey); } else myVote.state = 'sealed'; }
  }

  /** After each stage: what happened and which colour you are now. */
  function report(g, p) {
    const settled = g.status === STATUS.PLAYING ? g.round - 1 : g.round;
    if (before && settled > before.settled) {
      news = { settled, until: now() + 6, changed: before.color !== p.color, scored: p.points > before.points };
    }
    before = { settled, color: p.color, points: p.points };
    if (!news || now() > news.until) return false;
    const { stage, spot } = g.last;
    const played = spot !== NONE && myVote?.round === settled;
    const good = played && (stage === STAGE.FLY) === (myVote.choice === spot);
    const caught = stage === STAGE.FLY && good;
    const mascot = pet(p.color, `${news.changed ? 'turn' : ''} ${caught ? 'catch' : ''}`);
    if (caught) mascot.append(h('i', { class: 'tongue' }), fly());
    show(`news${settled}`, p.color, mascot,
      spot !== NONE && h('p', {}, t.landed[stage](t.places[stage][spot]), played && h('strong', {}, ` · ${t.mine[stage][Number(good)]}`)),
      h('p', { class: 'big' }, news.changed ? t.turned(t.colors[p.color]) : t.stay(t.colors[p.color])),
      news.scored && h('p', {}, h('strong', {}, t.plusPoint)));
    return true;
  }

  function playing(g, index) {
    const p = g.players[index];
    const color = t.colors[p.color];
    const choice = (i, cls) => (g.stage === STAGE.DUEL ? moveIcon(i, cls) : place(g.stage, i, cls));
    const left = Number(g.vote_ends) - now();
    const voted = myVote?.round === g.round;
    if (voted) {
      return show(`voted${g.round}${myVote.state}`, p.color, h('div', { class: 'chosen' }, choice(myVote.choice, 'place')),
        h('p', { class: 'big' }, myVote.state === 'sending' ? t.sealing : `${t.sealed}: ${t.places[g.stage][myVote.choice]}`), h('p', {}, t.sealedHelp));
    }
    // Leave room for the vote to reach the ledger before voting closes.
    if (left < 6) return show(`missed${g.round}`, p.color, pet(p.color), h('p', { class: 'big' }, t.missed), h('p', {}, t.missedHelp));
    show(`vote${g.round}`, p.color, h('p', {}, `${t.youAre} `, h('strong', {}, color), ` · ${t.points(1 + p.points)}`), h('p', { class: 'big' }, t.pick[g.stage]),
      h('div', { class: 'bar' }, h('i', { id: 'left' })),
      g.stage !== STAGE.DUEL ? scene(g.stage, { onpick: (i) => castVote(g, index, i) }) : h('div', { class: 'moves' }, t.places[STAGE.DUEL].map((m, i) => h('button', { onclick: () => castVote(g, index, i) },
        moveIcon(i), h('span', {}, m, h('small', {}, `${t.beats[i]} ${t.places[STAGE.DUEL][(i + 1) % 3]}`))))));
    const bar = document.getElementById('left');
    bar?.animate([{ transform: `scaleX(${Math.min(1, (left - 6) / (Number(g.settings.vote_secs) - 6))})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, left - 6) * 1000, fill: 'forwards' });
  }

  function finished(g, p) {
    const prize = shareOf(g, p);
    const addr = me.publicKey();
    const dest = h('input', { placeholder: 'G…', autocomplete: 'off', spellcheck: 'false' });
    const msg = h('p', { class: 'err', role: 'alert' });
    const btn = h('button', { type: 'submit' }, t.send);
    show(`end${p.paid}`, p.color, pet(p.color), h('p', { class: 'big' }, t.wins(t.colors[g.winner_color])),
      prize > 0n ? [h('p', {}, t.youGot), h('p', { class: 'money' }, fmt(prize)), h('p', {}, `XLM · ${t.points(sharesOf(g, p))}`), !p.paid && h('p', {}, t.payComing)]
        : h('p', {}, p.played ? t.notWinner(t.colors[p.color]) : t.noPrize),
      h('a', { href: explorer('account', addr), target: '_blank', rel: 'noopener' }, t.yourWallet),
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
          await api.reveal(me, id, index, myVote.choice, myVote.salt);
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
    try {
      const g = await api.game(id);
      if (!page.alive) break;
      const index = me ? g.players.findIndex((p) => p.addr === me.publicKey()) : -1;
      if (g.status === STATUS.OPEN) {
        if (me && !joined && !key) joined = (await api.name(id, me.publicKey())) != null;
        if (joined) show('lobby', null, pet(), h('p', { class: 'big' }, t.inLobby), h('p', {}, t.lobbyHelp));
        else askName();
      } else if (g.status === STATUS.REFUNDED) show('refund', null, h('p', { class: 'big' }, t.refunded));
      else if (index < 0) show('out', null, h('p', { class: 'big' }, t.notIn), h('a', { class: 'btn', href: `#/pantalla/${id}` }, t.game(id)));
      else {
        if (report(g, g.players[index])) { /* showing how the stage ended */ }
        else if (g.status === STATUS.PLAYING) playing(g, index);
        else finished(g, g.players[index]);
        chores(g, index);
      }
    } catch (e) {
      if (e.code === 1) { show('none', null, h('p', { class: 'big' }, t.notFound), h('a', { class: 'btn', href: '#/' }, t.back)); return; }
      console.warn(e);
    }
    await sleep(2000);
  }
}
