// A short animation that plays over and over in the instructions: a hand shows
// how each game is played. It is drawn live with the game's own characters, so
// there is no video file to download.
import { bottle, chameleon, chili, fly, fruit, hand, obstacle, tree } from './art.js';
import { STAGE } from './game.js';
import { t } from './i18n.js';
import { jungle } from './jungle.js';
import { h, nextFrame, svg, teamVar } from './ui.js';

// Everything is placed on a strip of 300 by 176 pixels.
const ME = 40;
const TOP = 58; // where the chameleon starts, from above
const MOUTH = { x: 66, y: 40 }; // inside the chameleon
const part = (ms, from, to) => Math.min(1, Math.max(0, (ms - from) / (to - from)));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const put = (el, x, y, more = '') => { el.style.transform = `translate(${x}px, ${y}px) ${more}`; };
const see = (el, on) => { el.style.visibility = on ? 'visible' : 'hidden'; };
const thing = (cls, art, color = 0) => h('div', { class: `bit ${cls}`, style: teamVar(color) }, art);

/** The chameleon, in your colour and in the one a bottle gives. */
function pair(color, other) {
  const own = h('div', { style: teamVar(color) }, chameleon('cham walk', color));
  const dyed = h('div', { style: teamVar(other) }, chameleon('cham walk', other));
  return { el: h('div', { class: 'bit me-clip' }, own, dyed), wear(on) { own.hidden = on; dyed.hidden = !on; } };
}

/** A hand that goes where it has to tap, and presses. `taps`: [when, x, y]. */
function pointer(taps) {
  const ring = h('i', { class: 'bit ring' });
  const finger = h('div', { class: 'bit finger' }, hand());
  return {
    els: [ring, finger],
    at(ms) {
      const i = taps.findIndex(([when]) => ms < when + 350);
      const [when, x, y] = taps[i < 0 ? taps.length - 1 : i];
      const [, fromX, fromY] = taps[Math.max(0, (i < 0 ? taps.length : i) - 1)];
      const k = smooth(part(ms, when - 800, when - 150));
      const press = ms > when - 90 && ms < when + 140;
      put(finger, mix(fromX, x, k), mix(fromY, y, k), `scale(${press ? 0.84 : 1})`);
      const wave = part(ms, when, when + 340);
      see(ring, wave > 0 && wave < 1);
      put(ring, x, y, `scale(${0.4 + wave})`);
    },
  };
}

/** "+1" and the like, for a moment. `list`: [when, x, y, text]. */
function signs(list) {
  const els = list.map(([, , , text]) => h('b', { class: `bit sign ${text[0] === '−' ? 'less' : ''}` }, text));
  return { els, at(ms) { list.forEach(([when, x, y], i) => { const k = part(ms, when, when + 750); see(els[i], k > 0 && k < 1); put(els[i], x, y - 24 * k); }); } };
}

function flies(color) {
  const me = pair(color, color);
  const catches = [[1500, 210, 44], [3500, 176, 26]];
  const bugs = catches.map(() => thing('fly-clip', fly()));
  const tongue = svg('0 0 300 176', '<path class="edge"/><path class="flesh"/>', 'tongue-clip');
  const tap = pointer(catches);
  const plus = signs(catches.map(([at]) => [at + 420, ME + MOUTH.x - 6, TOP - 2, '+1']));
  const mouth = [ME + MOUTH.x, TOP + MOUTH.y];
  return {
    length: 5000, runs: true, els: [me.el, tongue, bugs, tap.els, plus.els],
    at(ms) {
      me.wear(false);
      put(me.el, ME, TOP);
      let reach = null;
      catches.forEach(([when, x, y], i) => {
        const back = part(ms, when + 160, when + 420);
        const out = part(ms, when, when + 160);
        const k = part(ms, when - 1500, when);
        const wave = Math.sin(ms / 130) * 7 * (1 - k);
        if (out > 0 && back < 1) reach = [mix(mouth[0], x, back ? 1 - back : out), mix(mouth[1], y, back ? 1 - back : out)];
        see(bugs[i], k > 0 && back < 1);
        put(bugs[i], back ? reach?.[0] ?? x : mix(330, x, k), back ? reach?.[1] ?? y : y + wave);
      });
      see(tongue, reach);
      if (reach) for (const line of tongue.children) line.setAttribute('d', `M${mouth[0]} ${mouth[1]}L${reach[0]} ${reach[1]}`);
      tap.at(ms);
      plus.at(ms);
    },
  };
}

function obstacles(color) {
  const other = color === 0 ? 1 : 0;
  const me = pair(color, other);
  const jumps = [[1150, 236, 96], [4000, 236, 96]];
  const tap = pointer(jumps);
  // [art, when it reaches the chameleon]
  const way = [[thing('log-clip', obstacle(0)), 1500], [thing('potion-clip', bottle(other), other), 2700], [thing('log-clip', obstacle(1)), 4350], [thing('tree-clip', tree()), 5900]];
  const say = h('b', { class: 'bit power-clip', style: teamVar(other) }, t.powers[other]);
  return {
    length: 6100, runs: true, els: [way.map(([el]) => el), me.el, tap.els, say],
    at(ms) {
      const up = Math.max(...jumps.map(([when]) => { const k = part(ms, when, when + 700); return 4 * k * (1 - k); }));
      me.wear(ms > 2700 && ms < 5300);
      put(me.el, ME, TOP - up * 58, `rotate(${up ? -6 * up : 0}deg)`);
      way.forEach(([el, when], i) => { put(el, ME + 38 + (when - ms) * 0.15, 0); see(el, i !== 1 || ms < 2700); });
      see(say, ms > 2700 && ms < 4000);
      tap.at(ms);
    },
  };
}

function rainOfFruit(color) {
  const other = (color + 1) % 4;
  const me = pair(color, other);
  // [when it is caught, where, art, what it gives]
  const falls = [[1200, 60, thing('drop-clip', fruit(0)), '+1'], [2500, 214, thing('drop-clip own', bottle(color), color), '+2'], [3800, 120, thing('drop-clip', bottle(other), other), '−1'], [5400, 226, thing('drop-clip', fruit(2)), '+1']];
  const miss = thing('drop-clip', chili());
  const finger = h('div', { class: 'bit finger' }, hand());
  const plus = signs(falls.map(([at, x, , text]) => [at, x - 14, TOP - 8, text]));
  return {
    length: 6300, runs: false, els: [me.el, falls.map(([, , el]) => el), miss, finger, plus.els],
    at(ms) {
      const next = falls.findIndex(([when]) => ms < when + 150);
      const [when, x] = falls[next < 0 ? falls.length - 1 : next];
      const from = next < 0 ? x : next ? falls[next - 1][1] : 150;
      const here = mix(from, x, smooth(part(ms, when - 900, when - 120)));
      me.wear(ms > falls[2][0] && ms < falls[2][0] + 1200);
      put(me.el, here - 38, TOP, x < from ? 'scaleX(-1)' : '');
      put(finger, here, 142);
      falls.forEach(([at, fx, el]) => { const k = part(ms, at - 1200, at); see(el, k > 0 && k < 1); put(el, fx, mix(-20, TOP + 22, k * (0.55 + 0.45 * k)), `rotate(${Math.sin(ms / 260) * 12}deg)`); });
      const k = part(ms, 3900, 5500);
      see(miss, k > 0 && k < 1);
      put(miss, 52, mix(-20, 140, k));
      plus.at(ms);
    },
  };
}

const CLIPS = { [STAGE.FLY]: flies, [STAGE.RACE]: obstacles, [STAGE.FRUIT]: rainOfFruit };

/** The animation of a game, with a chameleon of your colour. It stops by itself
 *  when it leaves the page. */
export function clip(stage, color = 2) {
  const play = CLIPS[stage](color);
  const world = jungle();
  const el = h('div', { class: 'clip', role: 'img', 'aria-label': t.stageHelp[stage] },
    h('div', { class: 'clip-back field' }, world.behind), h('div', { class: 'clip-set' }, play.els));
  let start = 0;
  let shown = false;
  const draw = (now) => {
    if (shown && !el.isConnected) return;
    shown ||= el.isConnected;
    start ||= now;
    if (!shown && now - start > 5000) return; // it was never put on the page
    play.at((now - start) % play.length);
    if (play.runs) world.scroll((now - start) * 0.3);
    nextFrame(draw);
  };
  play.at(0);
  nextFrame(draw);
  return el;
}
