// The strip on the big screen that shows which game the room is playing.
import { teamVar } from './app.js';
import { bottle, chameleon, fly, obstacle } from './art.js';
import { STAGE } from './game.js';
import { h } from './ui.js';

export function scene(stage) {
  if (stage === STAGE.FLY) {
    return h('div', { class: 'scene fly-scene' }, [0, 1, 2, 3].map((c) => h('div', { class: 'actor', style: teamVar(c) }, chameleon('cham', c))),
      [0, 1, 2, 3, 4].map((i) => h('div', { class: 'roaming', style: { 'animation-delay': `${-i * 1.7}s`, 'animation-duration': `${5 + i}s` } }, fly())));
  }
  return h('div', { class: 'scene race-scene' }, [0, 1, 2, 3].map((c) => [h('div', { class: 'actor', style: teamVar(c) }, chameleon('cham walk', c)), h('div', { class: 'prop', style: teamVar(c) }, c % 2 ? bottle(c) : obstacle(c))]));
}
