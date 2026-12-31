// The little map above a race: everybody on the way, and how far the tree is.
import { chameleon, tree } from './art.js';
import { t } from './i18n.js';
import { h, teamVar } from './ui.js';

const METRE = 60; // pixels

/** A name above a chameleon. */
export const tag = (name) => name && h('span', { class: 'tag' }, name);

/** `length`: how many pixels the way to the tree has. */
export function trail(color, rivals, length) {
  const left = (pos) => `${Math.min(1, Math.max(0, pos)) * 100}%`;
  const dots = (rivals?.list ?? []).map((p) => ({ index: p.index, el: h('i', { class: 'dot', hidden: true, style: teamVar(p.color) }) }));
  const mine = h('div', { class: 'here' }, chameleon('cham', color));
  const far = h('b');
  return {
    el: h('div', { class: 'trail' }, h('div', { class: 'way' }, dots.map((d) => d.el), mine), tree(), far),
    update(pos) {
      mine.style.left = left(pos);
      far.textContent = t.metres(Math.max(0, Math.ceil(((1 - pos) * length) / METRE)));
      for (const d of dots) {
        const at = rivals.where(d.index);
        d.el.hidden = !at;
        if (at) d.el.style.left = left(at.pos);
      }
    },
  };
}
