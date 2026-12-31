// What waits on the way. It comes from a seed, so the whole match gets the same.
export const LENGTH = 19_000; // pixels to the end of the obstacle stretch

/** Small seeded generator, so everybody in a match gets the same track. */
export function dice(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const [RED, BLUE, GREEN, PURPLE] = [0, 1, 2, 3];
/** A path with flies on it: where it starts, how high it is and how long. */
const path = (x, y, w, flies = 2) => [['path', x, y, w], ...Array.from({ length: flies }, (_, i) => ['fly', x + (w * (i + 1)) / (flies + 1), y])];
/** Each part can be run along the ground or over the paths, one step at a time. */
const FOR_COLOR = [
  // Red burns what is on the ground
  (at) => [['log', at], ['thorns', at + 330], ['rock', at + 400], ['log', at + 760], ['thorns', at + 830],
    ...path(at + 60, 100, 290), ...path(at + 420, 200, 300, 3), ['thorns', at + 640, 200], ...path(at + 780, 100, 260)],
  // Blue swims
  (at) => [['pool', at, 0, 320], ['pool', at + 500, 0, 380],
    ...path(at + 150, 100, 210), ...path(at + 420, 200, 270, 3), ...path(at + 750, 100, 270)],
  // Green jumps twice, up to the highest path
  (at) => [['rock', at + 190], ['pool', at + 400, 0, 300], ['thorns', at + 850],
    ...path(at, 100, 260), ...path(at + 310, 200, 360, 3), ['log', at + 520, 200], ...path(at + 720, 280, 300, 4), ...path(at + 700, 100, 240, 1)],
  // Purple shoots down what flies
  (at) => [['wasp', at], ['wasp', at + 340], ['hawk', at + 900],
    ...path(at + 80, 100, 280), ...path(at + 430, 200, 320, 3), ['wasp', at + 760, 200], ...path(at + 800, 100, 240)],
];
const SPEED = { wasp: 0.05, hawk: 0.12 };

/** Two bottles, one on a path and one below it, and then the place where one of
 *  them is worth having. You can only take one, and the good one changes sides. */
export function track(seed) {
  const roll = dice(seed);
  const list = [];
  const add = (kind, x, y = 0, w = 0, color, pair) => list.push({ kind, x, y, w, color, pair, speed: SPEED[kind] });
  let at = 620;
  let order = [];
  for (let i = 0; at < LENGTH - 1100; i++) {
    if (!order.length) order = [RED, BLUE, GREEN, PURPLE].map((c) => [roll(), c]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
    const color = order.pop();
    const other = (color + 1 + Math.floor(roll() * 3)) % 4;
    const [up, down] = roll() < 0.5 ? [color, other] : [other, color];
    path(at + 40, 100, 300).forEach((p) => add(...p));
    if (roll() < 0.5) path(at + 330, 200, 150, 1).forEach((p) => add(...p));
    add('bottle', at + 250, 100, 0, up, i);
    add('bottle', at + 250, 0, 0, down, i);
    at += 450;
    FOR_COLOR[color](at).forEach((p) => add(...p));
    at += 1060;
  }
  return list;
}

/** When the hawk is away, about to look, and looking, in ms from the start. */
export function hawkPlan(seed) {
  const roll = dice(seed);
  const plan = [];
  const add = (state, ms) => { const from = plan.at(-1)?.to ?? 0; plan.push({ state, from, to: from + ms }); };
  add('away', 1400);
  while (plan.at(-1).to < 15_000) {
    add('warn', 550);
    add('look', 800 + roll() * 500);
    add('away', 900 + roll() * 800);
  }
  return plan;
}
