// Last stretch, don't be seen: hold to run to the tree, let go while the hawk is looking.
import { chameleon, hawk, tree } from './art.js';
import { t } from './i18n.js';
import { jungle } from './jungle.js';
import { MOVE } from './live.js';
import { pack } from './pack.js';
import { play, soundButton } from './sound.js';
import { hawkPlan } from './track.js';
import { tag, trail } from './trail.js';
import { h, nextFrame } from './ui.js';

const RUN_MS = 4400; // time on the move needed to reach the tree
const PACE = 0.34; // pixels per ms
const GRACE_MS = 200; // a late finger is forgiven for this long

/** Returns the game and a promise with 1 if the tree was reached unseen, or 0. */
export function sneak(color, { seconds = 12.5, seed = Math.floor(Math.random() * 1e9), rivals } = {}) {
  const world = jungle();
  const plan = hawkPlan(seed); // the same hawk for everybody
  const others = pack(rivals, RUN_MS * PACE);
  const fill = h('i');
  const runner = h('div', { class: 'runner' }, chameleon('cham walk', color), tag(rivals?.name));
  const map = trail(color, rivals, RUN_MS * PACE);
  const alarm = h('b', { class: 'alarm' }, '!');
  const bird = h('div', { class: 'watcher' }, hawk('hawk flying'));
  const shade = h('i', { class: 'shade' });
  const beam = h('i', { class: 'beam' });
  const goal = h('div', { class: 'goal' }, tree());
  const hint = h('p', { class: 'hint', role: 'status' }, t.run);
  const field = h('div', { class: 'field chase' }, world.behind, goal, shade, beam, others.el, runner, bird, alarm, world.front, map.el, hint);
  const el = h('div', { class: 'hunt' }, h('div', { class: 'hunt-top' }, h('div', { class: 'bar' }, fill), soundButton()), field);

  let held = false;
  let ran = 0;
  let state = 'away'; // away, warn, look, dive, gone
  let step = 0;
  let looksFrom = 0;
  let start = 0;
  let last = 0;
  let puff = 0;
  let over = false;
  let finish;
  const done = new Promise((r) => { finish = r; });
  const fly = { x: 0.8, y: 0.12, size: 0.6 }; // where the hawk is, as a share of the field

  function end(safe) {
    over = true;
    held = false;
    field.classList.remove('running');
    field.classList.add(safe ? 'safe' : 'seen');
    hint.textContent = safe ? t.home : t.seen;
    state = safe ? 'gone' : 'dive';
    play(safe ? 'win' : 'bad', safe ? [40, 40, 40] : 200);
    if (!safe) setTimeout(() => { state = 'gone'; field.classList.add('taken'); }, 420);
    setTimeout(() => finish(safe ? 1 : 0), 1500);
  }

  function change(now) {
    step += 1;
    state = plan[step].state;
    if (state === 'warn') play('screech', 30);
    if (state === 'look') looksFrom = now;
    field.dataset.hawk = state;
    hint.textContent = state === 'away' ? t.run : t.watchOut;
  }

  /** The hawk never stops: it roams far away, hovers to look, and dives. */
  function moveHawk(now, dt) {
    const s = now / 1000;
    const [x, y, size, quick] = {
      away: [0.5 + 0.42 * Math.sin(s * 1.5), 0.1 + 0.05 * Math.sin(s * 3.1), 0.62, 3],
      warn: [0.34, 0.17, 0.95, 7],
      look: [0.3 + 0.05 * Math.sin(s * 5), 0.2 + 0.02 * Math.sin(s * 8), 1.1, 8],
      dive: [0.27, 0.6, 1.15, 13],
      gone: [0.75, -0.5, 0.9, 4],
    }[state];
    const k = Math.min(1, (quick * dt) / 1000);
    const dx = (x - fly.x) * k;
    fly.x += dx;
    fly.y += (y - fly.y) * k;
    fly.size += (size - fly.size) * k;
    const lean = Math.max(-22, Math.min(22, dx * field.clientWidth * 2.2));
    bird.style.transform = `translate3d(${fly.x * field.clientWidth}px, ${fly.y * field.clientHeight}px, 0) translateX(-50%) rotate(${lean}deg) scale(${fly.size})`;
    shade.style.transform = `translate3d(${fly.x * field.clientWidth}px,0,0) translateX(-50%) scale(${fly.size})`;
  }

  function dust() {
    const p = h('i', { class: 'puff' });
    runner.append(p);
    setTimeout(() => p.remove(), 450);
  }

  function frame(now) {
    if (!el.isConnected) return;
    if (!start) { start = now; field.dataset.hawk = state; }
    const dt = Math.min(100, now - (last || now));
    last = now;
    moveHawk(now, dt);
    map.update(ran / RUN_MS);
    if (over) others.update(now, ran / RUN_MS, field.classList.contains('safe') ? MOVE.DONE : MOVE.OUT);
    else {
      const left = 1 - (now - start) / (seconds * 1000);
      fill.style.transform = `scaleX(${Math.max(0, left)})`;
      if (now - start > plan[step].to) change(now);
      if (held) {
        ran += dt;
        if (now > puff) { puff = now + 110; dust(); }
      }
      field.classList.toggle('running', held);
      world.scroll(ran * PACE);
      goal.style.transform = `translate3d(${Math.max(0, RUN_MS - ran) * PACE}px,0,0)`;
      const caught = left <= 0 || (held && state === 'look' && now > looksFrom + GRACE_MS);
      others.update(now, ran / RUN_MS, caught ? MOVE.OUT : ran >= RUN_MS ? MOVE.DONE : MOVE.RUN);
      if (held && state === 'look' && now > looksFrom + GRACE_MS) end(false);
      else if (ran >= RUN_MS) end(true);
      else if (left <= 0) end(false);
    }
    nextFrame(frame);
  }

  field.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (over) return;
    try { field.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    held = true;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) field.addEventListener(type, () => { held = false; });
  field.addEventListener('contextmenu', (e) => e.preventDefault());
  nextFrame(frame);
  return { el, done };
}
