// The wallet: how much there is, how to put money in for an event, and how to take prizes out.
import QRCode from 'qrcode';
import { existingWallet, explorer, fmt, wallet } from './app.js';
import { RESERVE, balanceOf, sendOut, toStroops } from './game.js';
import { SLOTS, connectVarial, depositFromVarial, link, linked, moneyMoved, onMoney, openPurse, refill, short, unlink, validAddress } from './purse.js';
import { frame, leaving, sheet, slowButton } from './shell.js';
import { h } from './ui.js';
import { w } from './words.js';

const txLink = (r) => h('a', { href: explorer('tx', r.hash), target: '_blank', rel: 'noopener' }, w.sent);
const why = (code) => { throw Object.assign(new Error(code), { why: code }); };
const copyButton = (text) => { const b = h('button', { class: 'quiet', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(text); b.textContent = w.copied; } catch { b.textContent = text; } setTimeout(() => { b.textContent = w.copy; }, 1800); } }, w.copy); return b; };
const amountField = (value = '') => h('input', { inputmode: 'decimal', autocomplete: 'off', placeholder: '0', value });

/** Every way to put money in one of the two wallets. */
export async function depositSheet(slot) {
  const address = existingWallet(slot).publicKey();
  const qr = await QRCode.toDataURL(address, { margin: 1, width: 480, color: { dark: '#10201a' } });
  const own = linked();
  const amount = amountField('100');
  sheet(w.depositTitle(w.pocket[slot][0]),
    h('div', { class: 'way-in' }, slowButton(w.free, w.refilling, async () => { await refill(address); return w.refilled; }), h('small', {}, w.freeHelp)),
    own?.signs && h('div', { class: 'way-in' }, h('label', {}, `${w.fromVarial} · ${short(own.address)}`, amount),
      slowButton(w.moveIn, w.approve, async () => txLink(await depositFromVarial(address, toStroops(amount.value) ?? why('badAmount'))), { class: 'quiet' })),
    h('div', { class: 'way-in by-qr' }, h('img', { src: qr, alt: address }), h('div', { class: 'stack tight' }, h('p', {}, w.scanQr), h('p', { class: 'mono' }, address), copyButton(address))),
    h('p', { class: 'warn' }, w.testnetLong));
}

function sendSheet(slot, balance) {
  const from = existingWallet(slot);
  const free = balance > RESERVE ? balance - RESERVE : 0n;
  const to = h('input', { autocomplete: 'off', spellcheck: 'false', placeholder: 'G…', value: linked()?.address ?? '' });
  const amount = amountField();
  sheet(w.sendTitle(w.pocket[slot][0]), h('label', {}, w.to, to),
    h('label', {}, w.amount, h('span', { class: 'with-button' }, amount, h('button', { class: 'quiet', type: 'button', onclick: () => { amount.value = (Number(free) / 1e7).toFixed(7).replace(/\.?0+$/, ''); } }, w.max)), h('small', {}, w.available(fmt(free)))),
    slowButton(w.send, w.sending, async () => {
      const address = to.value.trim();
      const n = toStroops(amount.value);
      if (!validAddress(address)) why('badAddress');
      if (!n) why('badAmount');
      if (n > free) why('tooMuch');
      const r = await sendOut(from, address, n);
      moneyMoved();
      return txLink(r);
    }));
}

function pasteSheet() {
  const to = h('input', { autocomplete: 'off', spellcheck: 'false', placeholder: 'G…' });
  const box = sheet(w.paste, h('label', {}, w.to, to, h('small', {}, w.pasteNote)),
    slowButton(w.save, w.save, async () => { const a = to.value.trim(); if (!validAddress(a)) why('badAddress'); link(a, false); box.close(); }));
}

function ownCard() {
  const own = linked();
  if (!own) {
    return h('section', { class: 'card own' }, h('div', {}, h('h2', {}, w.own), h('p', {}, w.ownHelp)),
      h('div', { class: 'choices' }, h('div', {}, slowButton(w.varial, w.connecting, connectVarial), h('small', {}, w.varialNote)),
        h('div', {}, h('button', { class: 'quiet', type: 'button', onclick: pasteSheet }, w.paste), h('small', {}, w.pasteNote))));
  }
  const sum = h('p', { class: 'sum' }, '…');
  const extra = h('div');
  balanceOf(own.address).then((n) => {
    if (n != null) sum.replaceChildren(fmt(n), h('small', {}, ' XLM'));
    else { sum.textContent = ''; extra.append(h('p', {}, w.inactive), ...slowButton(w.activate, w.refilling, () => refill(own.address), { class: 'quiet' })); }
  }, () => { sum.textContent = '—'; });
  return h('section', { class: 'card own' }, h('div', {}, h('h2', {}, w.connected), h('p', {}, own.signs ? `Varial · ${w.signsYes}` : w.signsNo)),
    h('div', {}, sum, extra, h('p', { class: 'mono' }, short(own.address)), h('div', { class: 'row' }, copyButton(own.address), h('a', { href: explorer('account', own.address), target: '_blank', rel: 'noopener' }, w.history), h('button', { class: 'link', type: 'button', onclick: unlink }, w.unlink))));
}

function pocket(slot, balance) {
  const address = existingWallet(slot).publicKey();
  const [name, help] = w.pocket[slot];
  return h('section', { class: `card pocket ${slot}` }, h('div', {}, h('h2', {}, name), h('p', {}, help)),
    h('p', { class: 'sum' }, fmt(balance), h('small', {}, ' XLM')),
    h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => depositSheet(slot) }, w.deposit), h('button', { class: 'quiet', type: 'button', onclick: () => sendSheet(slot, balance) }, w.send)),
    h('p', { class: 'row small' }, h('span', { class: 'mono' }, short(address)), h('a', { href: explorer('account', address), target: '_blank', rel: 'noopener' }, w.history)));
}

/** Whoever has only played has no wallet to organize yet, and the other way round. */
function emptyPocket(slot) {
  const [name, help] = w.pocket[slot];
  return h('section', { class: `card pocket ${slot}` }, h('div', {}, h('h2', {}, name), h('p', {}, help)), h('p', {}, w.noPocket),
    h('div', {}, slowButton(w.createPurse, w.creatingPurse, async () => { await wallet(slot); moneyMoved(); })));
}

export function walletPage(page) {
  const body = h('div', { class: 'purse', 'aria-live': 'polite' });
  let turn = 0;
  const draw = async () => {
    const mine = ++turn;
    if (!SLOTS.some(existingWallet)) {
      return body.replaceChildren(h('section', { class: 'card welcome' }, h('h1', {}, w.noPurse), h('p', { class: 'lead' }, w.noPurseHelp), slowButton(w.createPurse, w.creatingPurse, openPurse)), ownCard());
    }
    if (!body.childElementCount) body.append(h('p', { class: 'lead' }, w.loading));
    try {
      const sums = await Promise.all(SLOTS.map(async (s) => (existingWallet(s) ? await balanceOf(existingWallet(s).publicKey()) : null) ?? 0n));
      if (mine !== turn || !page.alive) return null;
      return body.replaceChildren(h('div', { class: 'total' }, h('p', {}, w.total), h('h1', { class: 'sum' }, fmt(sums[0] + sums[1]), h('small', {}, ' XLM')), h('span', { class: 'pill' }, w.testnet)),
        h('div', { class: 'pockets' }, SLOTS.map((s, i) => (existingWallet(s) ? pocket(s, sums[i]) : emptyPocket(s)))), ownCard(), h('p', { class: 'warn' }, w.keep));
    } catch (e) {
      console.warn(e);
      return mine === turn && body.replaceChildren(h('button', { class: 'quiet', type: 'button', onclick: draw }, w.offline));
    }
  };
  frame(page, 'wallet', body);
  leaving(page, onMoney(draw));
  draw();
}
