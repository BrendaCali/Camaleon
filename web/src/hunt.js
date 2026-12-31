// First stretch: the chameleon runs, flies come at it, and tapping one sends the
// tongue to bring it back.
// Runs entirely on the phone, so a slow connection is no disadvantage.
import { chameleon, fly } from './art.js';
import { MAX_SCORE, STAGE, STAGE_SECS } from './game.js';
import { t } from './i18n.js';
import { jungle } from './jungle.js';
import { MOVE } from './live.js';
import { pack } from './pack.js';
import { play, soundButton } from './sound.js';
import { tag } from './trail.js';
import { tally } from './tally.js';
import { h, svg, nextFrame } from './ui.js';

const FLIES = 4;
const MOST = MAX_SCORE[STAGE.FLY];
const REACH = 52; // how far from a fly a tap still counts, in pixels
const OUT_MS = 110;
const BACK_MS = 190;
const MOUTH = { x: 0.85, y: 0.45 }; // inside the chameleon drawing

/** Returns the arena and a promise with the number of flies eaten. */
export function hunt(color, { seconds = STAGE_SECS[STAGE.FLY], rivals } = {}) {
  const count = h('b', { class: 'eaten-count' }, '0');
  const fill = h('i');
  const world = jungle();
  const totals = tally(color, rivals, MOST);
  const others = pack(rivals, 1800);
  const pet = h('div', { class: 'hunter-pet' }, chameleon('cham walk', color), tag(rivals?.name));
  const tongue = svg('0 0 1 1', '<path class="edge"/><path class="flesh"/><circle r="11"/>', 'tongue-line');
  tongue.removeAttribute('viewBox');
  const arena = h('div', { class: 'field arena', role: 'application', 'aria-label': t.stageHelp[STAGE.FLY] }, world.behind, others.el, tongue, pet, world.front, totals.el);
  const el = h('div', { class: 'hunt' }, h('div', { class: 'hunt-top' }, count, h('div', { class: 'bar' }, fill), soundButton()), arena);

  const [edge, flesh, tip] = tongue.children;
  const bugs = [];
  let size = { w: 0, h: 0 };
  let lick = null; // { x, y, bug, at }
  let score = 0;
  let start = 0;
  let last = 0;
  let finish;
  const done = new Promise((r) => { finish = r; });

  const rand = (a, b) => a + Math.random() * (b - a);
  const floor = () => pet.offsetTop - 6;

  function hatch(bug) {
    bug.x = size.w + rand(20, 160);
    bug.y = rand(100, floor() - 20);
    bug.angle = Math.PI + rand(-0.6, 0.6);
    bug.speed = rand(80, 130) + score * 3;
    bug.caught = false;
  }

  function mouth() {
    return {
      x: pet.offsetLeft + pet.offsetWidth * MOUTH.x,
      y: pet.offsetTop + pet.offsetHeight * MOUTH.y,
    };
  }

  function move(bug, dt) {
    bug.angle += rand(-5, 5) * dt;
    // Stay in the air, and always let the chameleon catch up.
    if (bug.y < 90 || bug.y > floor() || Math.cos(bug.angle) > 0.2) {
      const home = Math.atan2(floor() / 2 - bug.y, -size.w / 2);
      bug.angle += Math.atan2(Math.sin(home - bug.angle), Math.cos(home - bug.angle)) * Math.min(1, 6 * dt);
    }
    bug.x += (Math.cos(bug.angle) * bug.speed - 50) * dt;
    if (bug.x < -30) return hatch(bug);
    bug.y += Math.sin(bug.angle) * bug.speed * dt;
  }

  function eat(bug) {
    score += 1;
    count.textContent = score;
    play('eat', 15);
    const m = mouth();
    const plus = h('span', { class: 'plus', style: { left: `${m.x}px`, top: `${m.y - 30}px` } }, '+1');
    setTimeout(() => plus.remove(), 700);
    arena.append(plus);
    pet.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1,.9)' }, { transform: 'scale(1)' }], 220);
    hatch(bug);
  }

  function drawTongue(now) {
    if (!lick) return;
    const age = now - lick.at;
    if (age >= OUT_MS + BACK_MS) {
      if (lick.bug) eat(lick.bug);
      lick = null;
      tongue.classList.remove('on');
      return;
    }
    const m = mouth();
    const k = age < OUT_MS ? age / OUT_MS : 1 - (age - OUT_MS) / BACK_MS;
    const x = m.x + (lick.x - m.x) * k;
    const y = m.y + (lick.y - m.y) * k;
    const d = `M${m.x} ${m.y}Q${(m.x + x) / 2} ${(m.y + y) / 2 + 26 * k} ${x} ${y}`;
    edge.setAttribute('d', d);
    flesh.setAttribute('d', d);
    tip.setAttribute('cx', x);
    tip.setAttribute('cy', y);
    tongue.classList.add('on');
    if (lick.bug && age >= OUT_MS) { lick.bug.x = x; lick.bug.y = y; }
  }

  function frame(now) {
    if (!el.isConnected) return finish(score);
    start ||= now;
    const dt = Math.min(0.04, (now - (last || now)) / 1000);
    last = now;
    const left = seconds * 1000 - (now - start);
    fill.style.transform = `scaleX(${Math.max(0, left / (seconds * 1000))})`;
    for (const bug of bugs) {
      if (!bug.caught) move(bug, dt);
    }
    drawTongue(now);
    world.scroll((now - start) * 0.26);
    totals.update(now, score);
    others.update(now, score / MOST, left <= 0 || score >= MOST ? MOVE.DONE : MOVE.RUN);
    for (const bug of bugs) {
      const face = Math.cos(bug.angle) < 0 ? -1 : 1;
      bug.el.style.transform = `translate(${bug.x}px, ${bug.y}px) translate(-50%, -50%) scaleX(${face})`;
    }
    if ((left <= 0 || score >= MOST) && !lick) return finish(score);
    nextFrame(frame);
  }

  arena.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (lick || !start || score >= MOST || performance.now() - start > seconds * 1000) return;
    const box = arena.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const near = bugs.map((bug) => ({ bug, far: Math.hypot(bug.x - x, bug.y - y) })).sort((a, b) => a.far - b.far)[0];
    const bug = near.far <= REACH ? near.bug : null;
    if (bug) bug.caught = true;
    play('lick');
    lick = { bug, x: bug?.x ?? x, y: bug?.y ?? y, at: performance.now() };
  });

  requestAnimationFrame(() => {
    size = { w: arena.clientWidth, h: arena.clientHeight };
    for (let i = 0; i < FLIES; i++) {
      const bug = { el: h('div', { class: 'bug' }, fly()) };
      hatch(bug);
      bugs.push(bug);
      arena.append(bug.el);
    }
    nextFrame(frame);
  });
  return { el, done };
}
