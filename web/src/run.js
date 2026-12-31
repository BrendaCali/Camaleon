// The rules of the obstacle stretch, without any drawing, so they can be tested.
// Distances are pixels and times are ms. Heights go up from the ground.
import { LENGTH, track } from './track.js';

export const RUN_MS = 45_000;
export const [FIRE, WATER, JUMP, SPELL] = [0, 1, 2, 3]; // same order as the colours
export const POWER_MS = 7000;

const PACE = 0.31;
const GRAVITY = 0.0025;
const LEAP = 0.8; // take-off speed: 128 pixels up, 640 ms in the air
const WADE = 0.35; // how fast you go through water if you can't swim
export const STUMBLE_MS = 3000; // down on the ground, until it gets up again
const BOOST_MS = 700;
const GROUND = new Set(['log', 'rock', 'thorns']);
const FLYING = new Set(['wasp', 'hawk']);
/** Half the width in which each thing touches you, and the heights it takes up. */
const TOUCH = {
  log: [32, 0, 44], rock: [32, 0, 50], thorns: [32, 0, 44], wasp: [32, 0, 60], hawk: [40, 0, 72],
  bottle: [44, -30, 60], fly: [40, -40, 60],
};

export function newRun(seed) {
  return {
    things: track(seed).map((it) => ({ ...it, done: false })),
    ms: 0, far: 0, y: 0, vy: 0, jumps: 0, power: -1, powerEnds: 0, stumbleEnds: 0, safeUntil: 0, boostEnds: 0, shotAt: -1e9, wet: false, over: false,
  };
}

/** Whether the chameleon may leave the ground now. Green can do it twice, and
 *  nobody can in the water, unless it swims. */
export function leap(run) {
  if (run.over || run.ms < run.stumbleEnds || (run.wet && run.power !== WATER) || run.jumps >= (run.power === JUMP ? 2 : 1)) return false;
  run.jumps += 1;
  run.vy = LEAP;
  return true;
}

/** Moves everything on by `dt` and returns what happened: [[what, thing], ...] */
export function step(run, dt) {
  const events = [];
  if (run.over) return events;
  run.ms += dt;
  if (run.power >= 0 && run.ms > run.powerEnds) { run.power = -1; events.push(['calm']); }

  const hurt = run.ms < run.stumbleEnds;
  const swims = run.wet && run.power === WATER;
  const boost = hurt ? 0 : run.wet && !swims ? WADE : (run.ms < run.boostEnds ? 1.35 : 1) * (swims ? 1.4 : run.power >= 0 ? 1.1 : 1);
  run.far = Math.min(LENGTH, run.far + dt * PACE * boost);

  // Up, down, and onto a path if it was above it a moment ago.
  const before = run.y;
  run.vy -= GRAVITY * dt;
  run.y += run.vy * dt;
  let floor = 0;
  for (const p of run.things) {
    if (p.kind === 'path' && run.far > p.x - 24 && run.far < p.x + p.w + 24 && before >= p.y - 1) floor = Math.max(floor, p.y);
  }
  if (run.y <= floor) { run.y = floor; run.vy = 0; run.jumps = 0; } else if (run.jumps === 0) run.jumps = 1; // walked off the edge

  run.wet = false;
  for (const it of run.things) {
    if (it.speed && it.x - run.far < 700) it.x -= it.speed * dt;
    if (it.done || it.kind === 'path') continue;
    const dx = it.x - run.far;
    if (it.kind === 'pool') {
      if (dx > -it.w + 12 && dx < -12 && run.y < 4) {
        run.wet = true;
        if (run.power !== WATER && !it.splashed) { it.splashed = true; events.push(['splash', it]); }
      }
      continue;
    }
    // Fire clears what is on the ground, spells what flies.
    const shoots = (run.power === FIRE && GROUND.has(it.kind)) || (run.power === SPELL && FLYING.has(it.kind));
    if (shoots && dx > 30 && dx < 230 && run.ms - run.shotAt > 260) {
      run.shotAt = run.ms;
      it.done = true;
      events.push(['shot', it]);
      continue;
    }
    const [reach, low, high] = TOUCH[it.kind];
    if (Math.abs(dx) > reach || run.y < it.y + low || run.y > it.y + high) continue;
    if (it.kind === 'bottle') {
      it.done = true;
      run.power = it.color;
      run.powerEnds = run.ms + POWER_MS;
      events.push(['bottle', it]);
      // They come in pairs, one up and one down: taking one leaves the other.
      for (const other of run.things) if (other !== it && other.pair === it.pair && !other.done) { other.done = true; events.push(['left', other]); }
    } else if (it.kind === 'fly') {
      it.done = true;
      run.boostEnds = run.ms + BOOST_MS;
      events.push(['fly', it]);
    } else if (run.ms > run.safeUntil) {
      it.done = true;
      stumble(run);
      events.push(['hit', it]);
    }
  }
  if (run.ms >= RUN_MS || run.far >= LENGTH) { run.over = true; events.push(['end']); }
  return events;
}

function stumble(run) {
  run.stumbleEnds = run.ms + STUMBLE_MS;
  run.safeUntil = run.stumbleEnds + 1000;
}

export const scoreOf = (run) => Math.round((run.far / LENGTH) * 100);
