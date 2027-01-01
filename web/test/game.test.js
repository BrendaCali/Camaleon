import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { readMoves, unpack } from '../src/live.js';
import { leap, newRun, scoreOf, step } from '../src/run.js';
import { dollars } from '../src/price.js';
import { standings, winnersOf } from '../src/stats.js';
import { track } from '../src/track.js';
import { addUp, rain, worth } from '../src/orchard.js';
import { MAX_SCORE, UNIT, botScore, gameIn, newSalt, sealOf, shareOf, stageAfter, toStroops } from '../src/game.js';

test('seal matches the byte layout used by the contract', () => {
  const salt = new Uint8Array(32).fill(7);
  const bytes = Buffer.concat([Buffer.from('00000001' + '00000002' + '00000003' + '00000001', 'hex'), salt]);
  assert.equal(Buffer.from(sealOf(1, 2, 3, 1, salt)).toString('hex'), createHash('sha256').update(bytes).digest('hex'));
});

test('seal changes with the player, the round and the score', () => {
  const salt = newSalt();
  const seals = [[1, 1, 0, 0], [1, 1, 1, 0], [1, 2, 0, 0], [1, 1, 0, 1]].map((a) => Buffer.from(sealOf(...a, salt)).toString('hex'));
  assert.equal(new Set(seals).size, 4);
});

test('shares follow the contract rules', () => {
  const g = { share_value: 10n, winner_color: 2 };
  assert.equal(shareOf(g, { played: true, color: 2, points: 3 }), 40n);
  assert.equal(shareOf(g, { played: true, color: 2, points: 0 }), 10n);
  assert.equal(shareOf(g, { played: true, color: 0, points: 3 }), 0n);
  assert.equal(shareOf(g, { played: false, color: 2, points: 3 }), 0n);
});

test('simulated players stay inside the limits of the contract', () => {
  MAX_SCORE.forEach((max, stage) => {
    for (let i = 0; i < 200; i++) {
      const s = botScore(stage);
      assert.ok(Number.isInteger(s) && s >= 0 && s <= max);
    }
  });
});

test('a race has the same track for everybody', () => {
  assert.deepEqual(track(5002), track(5002));
  assert.notDeepEqual(track(5002), track(5003));
});

/** Plays a whole stretch of obstacles; `jumps` decides when to jump. */
function playRun(seed, jumps) {
  const run = newRun(seed);
  while (!run.over) { if (jumps(run)) leap(run); step(run, 16); }
  return scoreOf(run);
}
const danger = (run) => run.jumps === 0 && run.things.some((o) => {
  const d = o.x - run.far;
  if (o.done || o.y !== run.y) return false;
  if (o.kind === 'pool') return run.power !== 1 && d > 5 && d < 45;
  return ['log', 'rock', 'thorns', 'wasp', 'hawk'].includes(o.kind) && d > 20 && d < 95;
});

test('jumping in time beats standing still on every track, and nobody gets stuck', () => {
  let ahead = 0;
  for (let seed = 0; seed < 100; seed++) {
    const idle = playRun(seed, () => false);
    const good = playRun(seed, danger);
    ahead += good - idle;
    assert.ok(idle > 25 && good > idle && good <= 100, `track ${seed}: ${idle} ${good}`);
  }
  assert.ok(ahead / 100 > 15, `on average ${ahead / 100}`);
});

test('each bottle gives its own power', () => {
  const alone = (power, thing) => {
    const run = Object.assign(newRun(1), { power, powerEnds: 1e9, things: [{ x: 300, y: 0, w: 0, done: false, ...thing }] });
    const seen = [];
    while (run.far < 600) seen.push(...step(run, 16).map(([what]) => what));
    return seen;
  };
  assert.deepEqual(alone(0, { kind: 'log' }), ['shot']);
  assert.deepEqual(alone(3, { kind: 'log' }), ['hit']);
  assert.deepEqual(alone(3, { kind: 'hawk' }), ['shot']);
  assert.deepEqual(alone(1, { kind: 'pool', w: 300 }), []);
  assert.deepEqual(alone(0, { kind: 'pool', w: 300 }), ['splash']);
  // A bottle on the ground is not for whoever runs on the path above it.
  assert.deepEqual(alone(-1, { kind: 'bottle', color: 1 }).slice(0, 1), ['bottle']);
  const over = Object.assign(newRun(1), { y: 100, things: [{ kind: 'path', x: -50, y: 100, w: 900 }, { kind: 'bottle', x: 300, y: 0, w: 0, color: 1, pair: 0, done: false }, { kind: 'bottle', x: 300, y: 100, w: 0, color: 2, pair: 0, done: false }] });
  const taken = [];
  while (over.far < 500) taken.push(...step(over, 16).filter(([what]) => what === 'bottle').map(([, it]) => it.color));
  assert.deepEqual(taken, [2]);
  const jumpsWith = (power) => { const run = Object.assign(newRun(1), { power }); return [leap(run), leap(run), leap(run)]; };
  assert.deepEqual(jumpsWith(2), [true, true, false]);
  assert.deepEqual(jumpsWith(-1), [true, false, false]);
});

test('the table orders the colours by total, and counts who changed', () => {
  const player = (start_color, color) => ({ start_color, color });
  const g = { players: [player(0, 1), player(0, 0), player(1, 1), player(1, 1)], last: { averages: [150, 50], shares: [7500, 2500] }, totals: [9000, 11000] };
  const [first, second] = standings(g);
  assert.deepEqual(first, { color: 1, size: 2, now: 3, average: 5, percent: 25, total: 110 });
  assert.deepEqual(second, { color: 0, size: 2, now: 1, average: 15, percent: 75, total: 90 });
});

test('the phone announces the same next stage as the contract', () => {
  const order = (last) => Array.from({ length: last }, (_, i) => stageAfter({ round: i + 1, settings: { max_rounds: last } }));
  assert.deepEqual(order(2), [1, 99]);
  assert.deepEqual(order(3), [1, 2, 99]);
  assert.deepEqual(order(6), [1, 2, 0, 1, 2, 99]);
});

test('positions from a public relay are checked before use', () => {
  assert.deepEqual(readMoves('[2,[[0,500,1]]]'), { round: 2, list: [[0, 500, 1]] });
  for (const bad of ['', '{}', '[1]', '[1,[[40,1,0]]]', '[1,[[0,1001,0]]]', '[1,[[0,"9",0]]]', '[1,[[0,5]]]', '[1,[[0,5,0,1001]]]']) assert.equal(readMoves(bad), null, bad);
});

test('packets that arrive together or in pieces are put back together', () => {
  const a = [0x30, 3, 1, 2, 3];
  const [all, rest] = unpack(new Uint8Array([...a, ...a, 0x30, 3, 1]));
  assert.equal(all.length, 2);
  assert.deepEqual([...all[1][1]], [1, 2, 3]);
  assert.deepEqual([...rest], [0x30, 3, 1]);
});

test('the fruit rain is the same for everybody, and its points follow the rules', () => {
  assert.deepEqual(rain(7003), rain(7003));
  assert.notDeepEqual(rain(7003), rain(7004));
  for (let seed = 0; seed < 200; seed++) {
    const list = rain(seed);
    const perfect = list.filter((item) => worth(item) > 0).reduce((sum, item) => sum + worth(item), 0);
    assert.ok(perfect > 20 && perfect < MAX_SCORE[2], `seed ${seed}: ${perfect}`);
    assert.ok(list.every((item) => item.x > 0 && item.x < 1));
  }
  assert.deepEqual([{ kind: 'fruit' }, { kind: 'bottle', away: 0 }, { kind: 'bottle', away: 2 }, { kind: 'chili' }].map(worth), [1, 2, -1, -1]);
  assert.equal(addUp(0, { kind: 'chili' }), 0);
  assert.equal(addUp(99, { kind: 'bottle', away: 0 }), 100);
});

test('amounts are read exactly, with a comma or a point', () => {
  assert.equal(toStroops('12.5'), 125_000_000n);
  assert.equal(toStroops(' 12,5 '), 125_000_000n);
  assert.equal(toStroops('0.0000001'), 1n);
  assert.equal(toStroops('5000'), 5000n * UNIT);
  for (const bad of ['', '0', '0,0', '-3', '1e3', '1.23456789', '1.000,5', 'diez']) assert.equal(toStroops(bad), null, bad);
});

test('the estimate of winners matches what the contract does', () => {
  // 13 players in 4 teams: 4 winners, and half of 3, 3 and 3 rounded up.
  assert.equal(winnersOf(13, 4), 10);
  assert.equal(winnersOf(4, 2), 3);
  assert.equal(winnersOf(40, 4), 25);
});

test('a QR code only gives a game number, whatever address it carries', () => {
  assert.equal(gameIn('https://brendacali.github.io/Camaleon/#/jugar/12'), 12);
  assert.equal(gameIn('http://192.168.1.5:5173/#/jugar/7/auto'), 7);
  for (const bad of ['', 'hola', 'https://example.com', 'https://example.com/#/pantalla/3', '#/jugar/0', '#/jugar/12abc', '#/jugar/1234567890']) assert.equal(gameIn(bad), null, bad);
});

test('the prize in dollars', () => {
  assert.equal(dollars(10n * UNIT, 0.10723, 'en'), '1.07');
  assert.equal(dollars(10n * UNIT, 0.10723, 'es'), '1,07');
  assert.equal(dollars(1n, 0.10723, 'en'), '< 0.01');
});
