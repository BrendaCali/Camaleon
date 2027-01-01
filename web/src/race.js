// Second stretch: the chameleon runs by itself and you tap to jump. Bottles turn
// it into another colour with its own power. The rules are in run.js.
import { bottle, chameleon, fly, hawk, obstacle, power, tree, wasp } from './art.js';
import { t } from './i18n.js';
import { jungle } from './jungle.js';
import { MOVE } from './live.js';
import { pack } from './pack.js';
import { POWER_MS, RUN_MS, STUMBLE_MS, WATER, leap, newRun, scoreOf, step } from './run.js';
import { play, soundButton } from './sound.js';
import { LENGTH } from './track.js';
import { tag, trail } from './trail.js';
import { h, teamVar, nextFrame } from './ui.js';

const DRAW = {
  log: () => obstacle(0), rock: () => obstacle(1), thorns: () => obstacle(2), wasp: () => wasp(), hawk: () => hawk('hawk flying'),
  fly: () => fly(), bottle: (it) => bottle(it.color), pool: () => h('i'), path: () => h('i'),
};

/** Returns the game and a promise with the share of the way covered, 0 to 100. */
export function race(color, { seed = Math.floor(Math.random() * 1e9), rivals } = {}) {
  const run = newRun(seed);
  const world = jungle();
  const others = pack(rivals, LENGTH);
  const items = run.things.map((it) => ({
    it,
    el: h('div', { class: `thing ${it.kind}`, hidden: true, style: { '--y': `${it.y}px`, ...(it.w && { width: `${it.w}px`, 'margin-left': 0 }), ...(it.kind === 'bottle' && teamVar(it.color)) } }, DRAW[it.kind](it)),
  }));
  const map = trail(color, rivals, LENGTH);
  const goal = h('div', { class: 'goal' }, tree());
  const revive = h('div', { class: 'revive' }, h('i'));
  const finishLine = h('div', { class: 'finish' });
  const aura = h('i', { class: 'aura' });
  const body = h('div', { class: 'racer-body' }, aura, chameleon('cham walk', color));
  const racer = h('div', { class: 'walker racer', style: teamVar(color) }, body, tag(rivals?.name), revive);
  const said = h('p', { class: 'said', role: 'status' }, t.raceHint);
  const badge = h('div', { class: 'badge' });
  const fill = h('i');
  const clock = h('b', { class: 'clock' });
  const field = h('div', { class: 'field dash' }, world.behind, goal, finishLine, others.el, items.map((x) => x.el), racer, world.front, map.el, badge, said);
  const el = h('div', { class: 'hunt' }, h('div', { class: 'hunt-top' }, clock, h('div', { class: 'bar grow' }, fill), soundButton()), field);

  let last = 0;
  let puff = 0;
  let finish;
  const done = new Promise((r) => { finish = r; });

  function say(text) {
    said.textContent = text;
    said.animate([{ transform: 'scale(.6)', opacity: 1 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.15 }, { transform: 'none', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 0 }], { duration: 1300, fill: 'forwards' });
  }
  /** Wears a colour and its costume: the one from a bottle, or your team's. */
  function wear(c, on) {
    racer.style.setProperty('--team', `var(--c${c})`);
    racer.dataset.power = on ? c : '';
    body.lastChild.replaceWith(chameleon('cham walk', c));
    badge.style.setProperty('--team', `var(--c${c})`);
    badge.replaceChildren(...(on ? [power(c), h('b', {}, t.powers[c]), h('i')] : []));
  }
  function shoot(target) {
    const dx = target.it.x - run.far;
    const ball = h('i', { class: 'shot' });
    racer.append(ball);
    const up = target.it.y - run.y;
    ball.animate([{ transform: 'none' }, { transform: `translate(${dx - 50}px, ${-up}px)` }], 130).onfinish = () => ball.remove();
    target.el.classList.add('burnt');
  }
  const react = {
    bottle(x) { x.el.classList.add('gone'); wear(x.it.color, true); say(t.powerHelp[x.it.color]); play('win', 30); },
    left(x) { x.el.classList.add('gone'); },
    calm() { wear(color, false); play('tint'); },
    fly(x) { x.el.classList.add('gone'); play('eat', 15); },
    shot(x) { shoot(x); play('good'); },
    splash() { say(t.splash); play('bad', 90); },
    hit() { say(t.ouch); play('bad', 90); },
    end() {
      racer.classList.add('rest');
      if (run.far >= LENGTH) racer.classList.add('home');
      say(run.far >= LENGTH ? t.goal : t.timeUp);
      play('win');
      setTimeout(() => finish(scoreOf(run)), 1300);
    },
  };
  function jump() { if (last && leap(run)) play('lick'); }
  function dust() {
    const p = h('i', { class: 'puff' });
    racer.append(p);
    setTimeout(() => p.remove(), 450);
  }

  function draw(now) {
    const hurt = run.ms < run.stumbleEnds;
    const swims = run.wet && run.power === WATER;
    racer.classList.toggle('hurt', hurt);
    if (hurt) revive.style.setProperty('--full', 1 - (run.stumbleEnds - run.ms) / STUMBLE_MS);
    racer.style.setProperty('--up', `${swims ? -34 : run.wet ? -24 : run.y}px`);
    racer.classList.toggle('swims', swims);
    racer.classList.toggle('quick', run.ms < run.boostEnds);
    body.style.transform = `translateY(${swims ? 34 : run.wet ? 24 : -run.y}px) rotate(${run.jumps ? Math.max(-14, Math.min(14, -run.vy * 18)) : 0}deg)`;
    if (!run.jumps && !hurt && !swims && now > puff && run.y === 0) { puff = now + 130; dust(); }
    const ahead = field.clientWidth;
    for (const { it, el: thing } of items) {
      const dx = it.x - run.far;
      thing.hidden = dx > ahead || dx + it.w < -ahead * 0.5;
      if (!thing.hidden) thing.style.transform = `translate3d(${dx}px,0,0)`;
    }
    finishLine.style.transform = `translate3d(${LENGTH - run.far}px,0,0)`;
    goal.style.transform = finishLine.style.transform;
    map.update(run.far / LENGTH);
    world.scroll(run.far);
    fill.style.transform = `scaleX(${run.far / LENGTH})`;
    clock.textContent = Math.max(0, Math.ceil((RUN_MS - run.ms) / 1000));
    if (run.power >= 0) badge.style.setProperty('--left', (run.powerEnds - run.ms) / POWER_MS);
    others.update(now, run.far / LENGTH, run.over ? MOVE.DONE : run.jumps ? MOVE.UP : MOVE.RUN);
  }

  function frame(now) {
    if (!el.isConnected) return;
    // Small steps, so a slow phone doesn't jump through things.
    for (let dt = Math.min(2500, now - (last || now)); dt > 0; dt -= 16) {
      for (const [what, it] of step(run, Math.min(16, dt))) react[what](items.find((x) => x.it === it));
    }
    last = now;
    draw(now);
    nextFrame(frame);
  }

  field.addEventListener('pointerdown', (e) => { e.preventDefault(); jump(); });
  const key = (e) => {
    if (!el.isConnected) return removeEventListener('keydown', key);
    if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); }
  };
  addEventListener('keydown', key);
  nextFrame(frame);
  return { el, done };
}
