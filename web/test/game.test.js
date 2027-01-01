import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { readMoves, unpack } from '../src/live.js';
import { leap, newRun, scoreOf, step } from '../src/run.js';
import { teamStats } from '../src/stats.js';
import { track } from '../src/track.js';
import { MAX_SCORE, botScore, newSalt, sealOf, shareOf, stageAfter } from '../src/game.js';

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

test('the table after a stretch counts chameleons and scores by colour', () => {
  const [first, second] = teamStats(0, [0, 0, 1, 1], [0, 0, 0, 1], [20, 10, 6, 4]);
  assert.deepEqual([first.color, first.now, first.average, first.percent], [0, 3, 15, 75]);
  assert.deepEqual([second.color, second.now, second.average, second.percent], [1, 1, 5, 25]);
  assert.equal(teamStats(1, [0, 0, 1], [0, 0, 0], [80, 40, 0])[0].percent, 60);
});

test('the phone announces the same next stage as the contract', () => {
  const order = (last) => Array.from({ length: last }, (_, i) => stageAfter({ round: i + 1, settings: { max_rounds: last } }));
  assert.deepEqual(order(2), [1, 99]);
  assert.deepEqual(order(3), [1, 1, 99]);
  assert.deepEqual(order(4), [1, 0, 1, 99]);
});

test('positions from a public relay are checked before use', () => {
  assert.deepEqual(readMoves('[2,[[0,500,1]]]'), { round: 2, list: [[0, 500, 1]] });
  for (const bad of ['', '{}', '[1]', '[1,[[40,1,0]]]', '[1,[[0,1001,0]]]', '[1,[[0,"9",0]]]', '[1,[[0,5]]]']) assert.equal(readMoves(bad), null, bad);
});

test('packets that arrive together or in pieces are put back together', () => {
  const a = [0x30, 3, 1, 2, 3];
  const [all, rest] = unpack(new Uint8Array([...a, ...a, 0x30, 3, 1]));
  assert.equal(all.length, 2);
  assert.deepEqual([...all[1][1]], [1, 2, 3]);
  assert.deepEqual([...rest], [0x30, 3, 1]);
});
