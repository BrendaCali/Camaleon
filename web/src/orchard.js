// The rules of the fruit rain, apart from the screen so they can be tested.
import { MAX_SCORE, STAGE, STAGE_SECS } from './game.js';
import { dice } from './track.js';

export const FALL_MS = [2300, 1500]; // from the leaves to the ground: at the start and at the end
const GAP_MS = [640, 400]; // between one thing and the next
const mix = ([a, b], k) => a + (b - a) * k;

/** Everything that falls in a match, the same for everybody: when, where and what.
 *  A bottle says how many colours away from yours it is, so every team gets as
 *  many of its own. */
export function rain(seed) {
  const roll = dice(seed + 31);
  const list = [];
  const secs = STAGE_SECS[STAGE.FRUIT] * 1000;
  let x = 0.5;
  for (let at = 300; at < secs - FALL_MS[1]; at += mix(GAP_MS, at / secs)) {
    // Never so far from the last one that nobody could reach both.
    x = Math.min(0.92, Math.max(0.08, x + (roll() - 0.5) * 1.1));
    const what = roll();
    const fall = mix(FALL_MS, at / secs);
    if (what < 0.56) list.push({ kind: 'fruit', look: Math.floor(roll() * 3), at, x, fall });
    else if (what < 0.72) list.push({ kind: 'bottle', away: 0, at, x, fall });
    else if (what < 0.87) list.push({ kind: 'bottle', away: 1 + Math.floor(roll() * 3), at, x, fall });
    else list.push({ kind: 'chili', at, x, fall });
  }
  return list;
}

/** Fruit 1, a bottle of your colour 2; another colour or a chili take one away. */
export const worth = ({ kind, away }) => (kind === 'fruit' ? 1 : kind === 'bottle' && away === 0 ? 2 : -1);

export const addUp = (score, item) => Math.min(MAX_SCORE[STAGE.FRUIT], Math.max(0, score + worth(item)));
