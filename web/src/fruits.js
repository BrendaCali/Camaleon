// Third stretch: fruit falls from the trees, and the chameleon goes from side to
// side to catch it. Bottles of its own colour are worth double; any other one
// takes a point away and dyes it for a moment.
import { bottle, canopy, chameleon, chili, fruit } from './art.js';
import { MAX_SCORE, STAGE, STAGE_SECS } from './game.js';
import { t } from './i18n.js';
import { jungle } from './jungle.js';
import { MOVE } from './live.js';
import { addUp, rain, worth } from './orchard.js';
import { strollers } from './pack.js';
import { play, soundButton } from './sound.js';
import { tag } from './trail.js';
import { tally } from './tally.js';
import { h, nextFrame, teamVar } from './ui.js';

const MOST = MAX_SCORE[STAGE.FRUIT];
const SPEED = 1.5; // screens per second
const REACH = 56; // pixels to each side that count as a catch
const DYED_MS = 1600;

/** Returns the arena and a promise with the points. */
export function fruits(color, { seed = Math.floor(Math.random() * 1e9), seconds = STAGE_SECS[STAGE.FRUIT], rivals } = {}) {
  const count = h('b', { class: 'eaten-count' }, '0');
  const fill = h('i');
  const world = jungle();
  const totals = tally(color, rivals, MOST, true);
  const others = strollers(rivals);
  const body = h('div', { class: 'picker-body' }, chameleon('cham walk', color));
  const pet = h('div', { class: 'picker', style: teamVar(color) }, body, tag(rivals?.name));
  const said = h('p', { class: 'said', role: 'status' }, t.fruitHint);
  const arena = h('div', { class: 'field orchard', role: 'application', 'aria-label': t.stageHelp[STAGE.FRUIT] }, world.behind, others.el, pet, canopy(), world.front, totals.el, said);
  const el = h('div', { class: 'hunt' }, h('div', { class: 'hunt-top' }, count, h('div', { class: 'bar' }, fill), soundButton()), arena);

  const waiting = rain(seed);
  const falling = [];
  const held = new Set(); // arrow keys
  let score = 0;
  let x = 0.5;
  let goal = 0.5;
  let dyedUntil = 0;
  let start = 0;
  let last = 0;
  let finish;
  const done = new Promise((r) => { finish = r; });

  function say(text) {
    said.textContent = text;
    said.animate([{ transform: 'scale(.6)', opacity: 1 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.15 }, { transform: 'none', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 0 }], { duration: 1300, fill: 'forwards' });
  }
  function wear(c) {
    pet.style.setProperty('--team', `var(--c${c})`);
    body.firstChild.replaceWith(chameleon('cham walk', c));
  }
  function draw(item) {
    const c = (color + (item.away ?? 0)) % 4;
    const art = { fruit: () => fruit(item.look), bottle: () => bottle(c), chili: () => chili() }[item.kind]();
    const node = h('div', { class: `drop ${item.kind} ${item.kind === 'bottle' && !item.away ? 'own' : ''}`, style: teamVar(c) }, art);
    arena.append(node);
    return { item, c, el: node };
  }
  function take(drop, now) {
    const points = worth(drop.item);
    score = addUp(score, drop.item);
    count.textContent = score;
    const plus = h('span', { class: `plus ${points < 0 ? 'less' : ''}`, style: { left: `${x * 100}%`, top: `${pet.offsetTop - 20}px` } }, points > 0 ? `+${points}` : '−1');
    setTimeout(() => plus.remove(), 700);
    arena.append(plus);
    body.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12,.88)' }, { transform: 'scale(1)' }], 220);
    if (drop.item.kind === 'bottle') {
      if (points < 0) { wear(drop.c); dyedUntil = now + DYED_MS; say(t.dyed(t.colors[drop.c])); play('bad', 60); } else { say(t.ownBottle); play('win', 30); }
    } else if (points < 0) { say(t.spicy); play('bad', 60); } else play('eat', 15);
  }

  function frame(now) {
    if (!el.isConnected) return finish(score);
    start ||= now;
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const ms = now - start;
    const left = seconds * 1000 - ms;
    const over = left <= 0;
    fill.style.transform = `scaleX(${Math.max(0, left / (seconds * 1000))})`;

    if (held.size) goal = x + (held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0);
    goal = Math.min(0.94, Math.max(0.06, goal));
    const way = goal - x;
    const moved = Math.sign(way) * Math.min(Math.abs(way), SPEED * dt);
    x += moved;
    if (Math.abs(way) > 0.01) pet.classList.toggle('left', way < 0);
    pet.classList.toggle('still', Math.abs(way) < 0.005);
    pet.style.left = `${x * 100}%`;
    if (dyedUntil && now > dyedUntil) { dyedUntil = 0; wear(color); play('tint'); }

    while (waiting.length && waiting[0].at <= ms) falling.push(draw(waiting.shift()));
    const wide = arena.clientWidth;
    const from = 70;
    const ground = pet.offsetTop + pet.offsetHeight - 24;
    for (let i = falling.length - 1; i >= 0; i--) {
      const drop = falling[i];
      const k = (ms - drop.item.at) / drop.item.fall;
      const y = from + (ground - from) * k * (0.55 + 0.45 * k);
      const near = Math.abs(drop.item.x - x) * wide < REACH;
      if (!over && near && y > pet.offsetTop && y < ground - 20) { take(drop, now); drop.el.remove(); falling.splice(i, 1); continue; }
      if (k >= 1) { drop.el.classList.add('lost'); setTimeout(() => drop.el.remove(), 350); falling.splice(i, 1); continue; }
      drop.el.style.transform = `translate3d(${drop.item.x * wide}px, ${y}px, 0) translate(-50%, -50%) rotate(${Math.sin(ms / 260 + drop.item.at) * 14}deg)`;
    }
    world.scroll(x * 60);
    totals.update(now, score);
    others.update(now, score / MOST, over ? MOVE.DONE : MOVE.RUN, x);
    if (over) { if (dyedUntil) wear(color); return finish(score); }
    nextFrame(frame);
  }

  const aim = (e) => { const box = arena.getBoundingClientRect(); goal = (e.clientX - box.left) / box.width; };
  arena.addEventListener('pointerdown', (e) => { e.preventDefault(); aim(e); });
  arena.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) aim(e); });
  const key = (e) => {
    if (!el.isConnected) { removeEventListener('keydown', key); removeEventListener('keyup', key); return; }
    if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
    e.preventDefault();
    if (e.type === 'keydown') held.add(e.code); else { held.delete(e.code); goal = x; }
  };
  addEventListener('keydown', key);
  addEventListener('keyup', key);
  nextFrame(frame);
  return { el, done };
}
