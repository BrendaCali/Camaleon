// The strip where the fly flies and the hawk hunts. Same scene on the phone and
// on the big screen.
import { fly, hawk, place } from './art.js';
import { NONE, STAGE } from './game.js';
import { t } from './i18n.js';
import { h, moveIcon } from './ui.js';

/** `spot` is null while people choose, then the final place. `onpick` makes the
 *  places tappable. */
export function scene(stage, { spot = null, clashes = [], onpick } = {}) {
  if (stage === STAGE.DUEL) {
    return h('div', { class: 'scene duel-scene' }, t.places[stage].map((m, i) =>
      h('div', { class: clashes.some((c) => c.winner !== NONE && (c.color_a === c.winner ? c.result_a : c.result_b) === i) ? 'spot hit' : 'spot' },
        moveIcon(i, 'place'), h('b', {}, m))));
  }
  const hunter = h('div', { class: `hunter ${spot == null ? 'roaming' : 'landed'}`, style: { '--spot': spot ?? 1 } }, stage === STAGE.FLY ? fly() : hawk());
  return h('div', { class: `scene ${stage === STAGE.FLY ? 'fly-scene' : 'hawk-scene'}` },
    t.places[stage].map((name, i) => h(onpick ? 'button' : 'div', { class: spot === i ? 'spot hit' : 'spot', onclick: onpick && (() => onpick(i)) }, place(stage, i), h('b', {}, name))), hunter);
}
