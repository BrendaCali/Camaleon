// The big screen: lobby with QR, live jungle, final result. In the browser that
// created the game it also carries the host controls.
import QRCode from 'qrcode';
import { BREAK_SECS, LEARN_SECS, LOOKBACK, NONE, PAY_BATCH, STAGE_SECS, STATUS, latestLedger, now, shareOf, sleep, startOf, syncClock } from './game.js';
import { api, existingWallet, explorer, fmt, langButton, teamVar } from './app.js';
import { Bots } from './bots.js';
import { CONTRACT_ID } from './config.js';
import { lang, t } from './i18n.js';
import { chameleon } from './art.js';
import { Live } from './live.js';
import { CHANGE_SECS, COUNT_SECS, LAST_SECS, board, finalCount, score } from './board.js';
import { lanes } from './lanes.js';
import { howTo } from './next.js';
import { h, mount } from './ui.js';

/** This computer's address on the Wi-Fi. Only the development server knows it. */
const LAN = import.meta.env.DEV ? import.meta.env.LAN_ADDRESS : '';

export async function screenPage(id, page) {
  const host = existingWallet('host');
  const live = new Live(id);
  const bots = new Bots(id, live);
  const names = new Map();
  const out = new Set();
  const refs = {};
  let view = '';
  let busy = ''; // what the host's button is doing
  let error = '';
  const here = `${location.origin}${location.pathname}#/jugar/${id}`;
  // "localhost" means nothing to a phone, so the QR carries this computer's network address.
  const link = LAN && location.hostname === 'localhost' ? here.replace('//localhost', `//${LAN}`) : here;
  const qr = await QRCode.toDataURL(link, { margin: 0, width: 640, color: { dark: '#10201a' } });
  const fromLedger = Math.max(1, (await latestLedger()) - LOOKBACK);
  await syncClock();

  /** The phone page next to the big screen, or above it in a narrow window, to play on the same computer. */
  let phone = null;
  const besideKey = `beside:${id}`; // so it is still there after a reload
  const closePhone = () => { phone?.remove(); phone = null; document.body.classList.remove('beside', 'solo', 'wide'); };
  /** In the demo there is only one phone on screen, and the host's button goes under it. */
  const phoneBar = h('div', { class: 'phone-bar' });
  const again = () => h('button', { onclick: () => { location.hash = '#/demo'; } }, t.again);
  const solo = (on) => { document.body.classList.toggle('solo', on); document.body.classList.toggle('wide', !on); if (phone) phone.firstChild.textContent = on ? t.seeBig : t.seeMine; };
  /** `auto` joins with a ready nickname, so in the demo you only press start. */
  function playHere(auto = false) {
    if (phone) return;
    phone = h('aside', { class: 'handset' }, h('button', { class: 'link', onclick: () => { if (auto) return solo(!document.body.classList.contains('solo')); sessionStorage.removeItem(besideKey); closePhone(); } }, t.closePhone), h('iframe', { src: auto ? `${here}/auto` : here, title: t.playHere }), phoneBar);
    document.body.append(phone);
    document.body.classList.add('beside');
    sessionStorage.setItem(besideKey, auto ? 'auto' : '1');
    if (auto) solo(true);
  }
  const wasBeside = sessionStorage.getItem(besideKey);
  if (wasBeside) playHere(wasBeside === 'auto');

  const isHost = (g) => host?.publicKey() === g.host;
  const act = async (label, button, job) => {
    if (busy) return;
    busy = label; error = '';
    const old = button.textContent;
    button.disabled = true; button.textContent = label;
    try { await job(); } catch (e) { console.error(e); error = t.error; button.disabled = false; button.textContent = old; }
    busy = '';
  };

  function lobby(g, list) {
    const chosen = list.filter((p) => !out.has(p.player));
    const me = phone && existingWallet('player')?.publicKey();
    const missingMe = Boolean(phone) && !list.some((p) => p.player === me); // starting now would leave you out
    const sign = JSON.stringify([list, [...out], error, missingMe, busy]);
    if (view === 'lobby' && refs.sign === sign) return;
    view = 'lobby'; refs.sign = sign;
    const min = g.settings.colors;
    const mine = isHost(g);
    const simulated = bots.addresses;
    const crowd = list.map((p) => h('button', {
      'aria-pressed': String(!out.has(p.player)), disabled: !mine, title: p.name,
      onclick: () => { out.has(p.player) ? out.delete(p.player) : out.add(p.player); lobby(g, list); },
    }, chameleon(), h('span', {}, p.name), simulated.has(p.player) && h('small', {}, t.botsNote)));
    const startBtn = h('button', {
      disabled: Boolean(busy) || missingMe || chosen.length < min || chosen.length > 40,
      onclick: (e) => act(t.starting, e.currentTarget, () => api.start(host, id, chosen.map((p) => p.player))),
    }, missingMe ? t.waitYou : chosen.length < min ? t.need(min) : t.start);
    phoneBar.replaceChildren(error && chosen.length < min ? again() : h('button', { disabled: startBtn.disabled, onclick: (e) => { startBtn.click(); e.currentTarget.disabled = true; e.currentTarget.textContent = busy; } },
      busy || (chosen.length < min ? t.addingBots : startBtn.textContent)), error && h('p', { class: 'err' }, error));
    const botsBtn = !bots.keys.length && h('button', { class: 'quiet', disabled: Boolean(busy), onclick: (e) => act(t.addingBots, e.currentTarget, () => bots.add(host)) }, t.bots);
    const cancel = h('button', { class: 'link', onclick: (e) => act('…', e.currentTarget, () => api.refund(host, id)) }, t.cancel);
    mount(h('div', { class: 'screen' },
      h('div', { class: 'top' }, h('h2', {}, `Camaleón · ${t.game(id)}`), h('h2', {}, `${fmt(g.settings.prize)} XLM`), langButton()),
      h('div', { class: 'lobby' },
        h('div', { class: 'stack' }, h('h1', {}, t.scan), h('div', { class: 'qr' }, h('img', { src: qr, alt: link })), h('a', { class: 'mono', href: link, target: '_blank' }, link)),
        h('div', { class: 'stack' }, h('h2', {}, list.length ? t.players(chosen.length) : t.waiting), mine && list.length > 0 && h('p', {}, t.approve), h('div', { class: 'crowd' }, crowd))),
      h('div', { class: 'foot' }, mine && [startBtn, h('button', { class: 'play-here', onclick: () => playHere() }, t.playHere), botsBtn, cancel], error && h('p', { class: 'err' }, error), h('small', {}, t.testnet))));
    if (mine && sessionStorage.getItem(`demo:${id}`) && botsBtn) {
      sessionStorage.removeItem(`demo:${id}`);
      botsBtn.click();
      playHere(true); // whoever watches the demo plays in it
    }
  }

  function jungle(g) {
    if (view !== 'jungle') {
      view = 'jungle';
      phoneBar.replaceChildren();
      refs.lands = Array.from({ length: g.settings.colors }, (_, c) => {
        const head = h('header'); const herd = h('div', { class: 'herd' });
        return { head, herd, el: h('section', { class: 'land', style: teamVar(c) }, head, herd) };
      });
      refs.pets = g.players.map((p) => ({ color: -1, el: h('div', { title: names.get(p.addr) }, h('i'), names.get(p.addr) ?? '·') }));
      refs.title = h('h2'); refs.phase = h('h2'); refs.fill = h('i'); refs.foot = h('div', { class: 'foot' }); refs.stage = h('div', { class: 'stage' });
      mount(h('div', { class: 'screen live' },
        h('div', { class: 'top' }, refs.title, refs.phase, h('div', { class: 'bar' }, refs.fill)),
        refs.stage, h('div', { class: 'jungle' }, refs.lands.map((l) => l.el)), refs.foot));
      refs.round = -1;
      const size = g.players.length <= 16 ? 'clamp(64px, 7.5vw, 120px)' : g.players.length <= 26 ? 'clamp(52px, 5.4vw, 96px)' : 'clamp(44px, 4.2vw, 80px)';
      document.querySelector('.jungle').style.setProperty('--pet', size);
    }
    if (refs.round === g.round && g.status === STATUS.PLAYING) return;
    refs.round = g.round;
    showStage(g);
    if (g.status === STATUS.PLAYING) settleTeams(g);
  }

  function settleTeams(g) {
    g.players.forEach((p, i) => {
      const pet = refs.pets[i];
      if (pet.color === p.color) return;
      pet.el.classList.toggle('new', pet.color !== -1);
      pet.color = p.color;
      pet.el.firstChild.replaceWith(chameleon('cham', p.color));
      refs.lands[p.color].herd.append(pet.el);
    });
    refs.lands.forEach((l, c) => {
      const n = g.players.filter((p) => p.color === c).length;
      l.el.style.flexGrow = n;
      l.el.style.minWidth = n ? `min(150px, ${100 / g.settings.colors}%)` : 0;
      const points = g.players.reduce((s, p) => s + (p.color === c ? 1 + p.points : 0), 0);
      l.head.replaceChildren(...(n ? [`${t.colors[c]} ${n}`, h('small', {}, t.points(points))] : []));
    });
    refs.foot.replaceChildren(h('p', { class: 'duel' }, g.status === STATUS.PLAYING ? t.whoWins[g.stage] : t.mostWins));
  }

  /** Shows how the last stage ended for a few seconds, then the current one. */
  function showStage(g) {
    const over = g.status !== STATUS.PLAYING;
    const past = g.last.stage !== NONE;
    refs.resultUntil = past ? (over ? Infinity : startOf(g) - LEARN_SECS) : 0;
    refs.sealed = 0;
    refs.title.textContent = past ? t.stages[g.last.stage] : '';
    refs.stage.replaceChildren(past ? score(g) : '');
    refs.shown = past || over ? null : undefined;
    refs.lanes = null;
  }

  function clock(g) {
    if (refs.shown !== g.round && now() > refs.resultUntil) {
      refs.shown = g.round;
      refs.title.textContent = `${t.round(g.round, g.settings.max_rounds)} · ${t.stages[g.stage]}`;
      refs.stage.replaceChildren(h('div', { class: 'lesson' }, howTo(g.stage)));
      refs.lanes = null;
    }
    const wait = startOf(g) - now();
    if (wait <= 0 && refs.shown === g.round && live.round === g.round && live.players.size) {
      if (!refs.lanes) {
        refs.lanes = lanes(g.players.map((p) => ({ color: p.color, name: names.get(p.addr) ?? '' })), g.stage);
        refs.stage.replaceChildren(refs.lanes.el);
      }
      refs.lanes.move((i) => live.where(i));
    }
    const left = wait + STAGE_SECS[g.stage];
    refs.phase.textContent = wait > 0 ? `${refs.shown === g.round ? t.startsIn : t.nextIn} ${Math.ceil(wait)}`
      : left > 0 && !refs.sealed ? `${t.voteNow[g.stage]} · ${Math.ceil(left)}` : now() < Number(g.vote_ends) ? t.ready(refs.sealed, g.players.length) : t.opening;
    refs.fill.style.transform = `scaleX(${Math.max(0, Math.min(1, wait > 0 ? wait / BREAK_SECS : left / STAGE_SECS[g.stage]))})`;
  }

  function final(g) {
    const paid = g.players.filter((p) => p.paid).length;
    const due = g.players.filter((p) => shareOf(g, p) > 0n).length;
    const sign = `${paid}`;
    if (view === 'final' && refs.sign === sign) return;
    view = 'final'; refs.sign = sign;
    phoneBar.replaceChildren(again());
    const c = g.winner_color;
    mount(h('div', { class: 'final', style: teamVar(c) }, chameleon('cham', c), h('h1', {}, t.wins(t.colors[c])),
      h('p', { class: 'unit' }, t.unit(fmt(g.share_value))),
      h('ul', { class: 'winners' }, g.players.filter((p) => shareOf(g, p) > 0n).sort((a, b) => b.points - a.points)
        .map((p) => h('li', {}, h('span', {}, names.get(p.addr) ?? '·'), h('b', {}, `${fmt(shareOf(g, p))} XLM`)))),
      h('p', {}, t.paid(paid, due)),
      h('div', { class: 'row' }, h('button', { onclick: () => { location.hash = '#/crear'; } }, t.again),
        h('a', { href: explorer('contract', CONTRACT_ID), target: '_blank', rel: 'noopener' }, t.verify))));
  }

  let current = null;
  const ticker = setInterval(() => { if (view === 'jungle' && current?.status === STATUS.PLAYING) clock(current); }, 250);
  page.onleave = () => { closePhone(); clearInterval(ticker); bots.stop(); live.close(); };

  let settling = false;
  const settle = async (g) => {
    if (settling || !isHost(g)) return;
    settling = true;
    try {
      if (g.status === STATUS.PLAYING) {
        if (now() > Number(g.vote_ends) + 3) await api.resolve(host, id);
        else if (refs.sealed === g.players.length && now() < Number(g.vote_ends)) await api.close(host, id);
      }
      if (g.status === STATUS.FINISHED) {
        const next = g.players.findIndex((p) => !p.paid && shareOf(g, p) > 0n);
        if (next >= 0) await api.pay(host, id, next, PAY_BATCH);
      }
    } catch (e) { if (e.code !== 8) console.warn(e); }
    settling = false;
  };

  while (page.alive) {
    try {
      const g = await api.game(id);
      current = g;
      if (g.status === STATUS.OPEN) {
        const list = await api.joined(id, fromLedger);
        list.forEach((p) => names.set(p.player, p.name));
        if (page.alive) lobby(g, list);
      } else {
        if (!names.size) (await api.joined(id, fromLedger)).forEach((p) => names.set(p.player, p.name));
        if (!page.alive) break;
        if (g.status === STATUS.PLAYING) {
          jungle(g); bots.tick(g); settle(g);
          if (now() < Number(g.vote_ends)) refs.sealed = (await api.votes(id)).filter(Boolean).length;
        }
        if (g.status === STATUS.FINISHED) {
          if (view === 'jungle') {
            const nicknames = g.players.map((p) => names.get(p.addr));
            jungle(g); refs.phase.textContent = t.changing; settle(g);
            await sleep(LAST_SECS * 1000); if (!page.alive) break;
            refs.title.textContent = t.finalResult; refs.phase.textContent = '';
            refs.stage.replaceChildren(board(g, { who: nicknames })); settleTeams(g);
            await sleep(CHANGE_SECS * 1000); if (!page.alive) break;
            view = 'count';
            mount(h('div', { class: 'screen counting' }, finalCount(g.players.map((p) => p.color), g.winner_color, nicknames)));
            await sleep(COUNT_SECS * 1000); if (!page.alive) break; }
          final(g); settle(g);
        }
        if (g.status === STATUS.REFUNDED) {
          mount(h('div', { class: 'panel stack' }, h('h2', {}, t.refunded), h('a', { class: 'btn', href: '#/' }, t.back)));
          return;
        }
      }
    } catch (e) {
      if (e.code === 1) { mount(h('div', { class: 'panel stack' }, h('h2', {}, t.notFound), h('a', { class: 'btn', href: '#/' }, t.back))); return; }
      console.warn(e);
    }
    await sleep(1500);
  }
}
