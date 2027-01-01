// What every page outside a match shares: the top bar with the balance, the tabs
// on phones, and the windows that open over the page.
import { chameleon } from './art.js';
import { fmt, langButton, teamVar } from './app.js';
import { UNIT } from './game.js';
import { onMoney, total } from './purse.js';
import { h, mount, svg } from './ui.js';
import { w } from './words.js';

const ICONS = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  create: '<path d="M12 5v14M5 12h14"/>',
  join: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2z"/>',
  wallet: '<path d="M4 7h15a1 1 0 011 1v10a1 1 0 01-1 1H5a1 1 0 01-1-1zM4 7l11-3v3M16 13h1"/>',
};
export const icon = (name) => svg('0 0 24 24', `<g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${ICONS[name]}</g>`, 'icon');

const PAGES = [['home', '#/'], ['create', '#/crear'], ['join', '#/entrar'], ['wallet', '#/billetera']];

/** Shows a page with the bars around it. `page.leave` holds what to stop later. */
export function frame(page, active, ...content) {
  const links = (cls, withIcon) => h('nav', { class: cls }, PAGES.map(([id, href]) => h('a', { href, 'aria-current': id === active ? 'page' : null }, withIcon && icon(id), w.nav[id])));
  const amount = h('b', {}, '');
  const chip = h('a', { class: 'chip', href: '#/billetera', 'aria-label': w.myWallet }, icon('wallet'), amount);
  const refresh = async () => {
    try { const n = await total(); amount.textContent = n == null ? w.myWallet : `${fmt(n - (n % UNIT))} XLM`; }
    catch { amount.textContent = w.myWallet; }
  };
  refresh();
  leaving(page, onMoney(refresh));
  mount(h('div', { class: 'site' },
    h('header', { class: 'masthead' }, h('a', { class: 'logo', href: '#/' }, h('span', { style: teamVar(2) }, chameleon('cham')), 'Camaleón'), links('links'), h('div', { class: 'side' }, chip, langButton())),
    h('main', {}, content), links('tabs', true)));
  scrollTo(0, 0);
}

/** Runs `stop` when the person goes to another page. */
export function leaving(page, stop) {
  const before = page.onleave;
  page.onleave = () => { before?.(); stop(); };
}

/** A window over the page. It closes with Escape, the button, or a tap outside. */
export function sheet(title, ...content) {
  const box = h('dialog', { class: 'sheet', onclick: (e) => { if (e.target === box) box.close(); }, onclose: () => box.remove() },
    h('div', { class: 'sheet-in' }, h('div', { class: 'sheet-top' }, h('h2', {}, title), h('button', { class: 'link', type: 'button', onclick: () => box.close() }, w.close)), content));
  addEventListener('hashchange', () => box.close(), { once: true });
  document.body.append(box);
  box.showModal();
  return box;
}

/** A button that does something slow: it says so, can't be pressed twice, and shows what went wrong. */
export function slowButton(label, doing, job, props = {}) {
  const note = h('p', { class: 'note', role: 'status' });
  const btn = h('button', {
    type: 'button', ...props,
    onclick: async () => {
      btn.disabled = true; btn.textContent = doing; note.replaceChildren();
      try { const done = await job(); if (done) note.replaceChildren(done); }
      catch (e) { console.warn(e); note.textContent = w[e.why] ?? w.failed; }
      btn.disabled = false; btn.textContent = label;
    },
  }, label);
  return [btn, note];
}
