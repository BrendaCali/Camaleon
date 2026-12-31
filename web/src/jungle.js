// The moving jungle behind two of the games. Each layer is one drawing repeated
// sideways; the closer it is, the faster it goes by.
import { h } from './ui.js';

const crowns = (list, color) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
const palm = (x, top, c, trunk) => `<path d="M${x - 7} 340Q${x + 12} ${(340 + top) / 2} ${x} ${top}Q${x + 26} ${(340 + top) / 2} ${x + 9} 340z" fill="${trunk}"/>`
  + [[-88, 26], [-66, -26], [-10, -52], [62, -30], [92, 22]].map(([dx, dy]) => `<path d="M${x} ${top}Q${x + dx * 0.45} ${top + dy - 34} ${x + dx} ${top + dy + 22}Q${x + dx * 0.4} ${top + dy - 6} ${x} ${top}z" fill="${c}"/>`).join('');
const tuft = (x, s, c) => `<path d="M${x} 40Q${x - 3 * s} ${40 - 9 * s} ${x - 7 * s} ${40 - 13 * s}Q${x + s} ${40 - 9 * s} ${x + 2 * s} ${40 - 20 * s}Q${x + 4 * s} ${40 - 9 * s} ${x + 10 * s} ${40 - 14 * s}Q${x + 7 * s} ${40 - 6 * s} ${x + 6 * s} 40z" fill="${c}"/>`;

const LAYERS = [
  { name: 'far', w: 520, h: 240, speed: 0.12, art: `<rect y="150" width="520" height="90" fill="#a9dcb4"/>${crowns([[70, 140, 62], [165, 118, 78], [272, 146, 66], [365, 112, 84], [452, 142, 60]], '#a9dcb4')}` },
  { name: 'mid', w: 640, h: 340, speed: 0.4, art: `<rect y="300" width="640" height="40" fill="#74c184"/>${crowns([[60, 300, 46], [250, 306, 56], [330, 298, 44], [560, 304, 54]], '#74c184')}${palm(150, 120, '#5bb070', '#8fb583')}${palm(450, 70, '#66b97a', '#8fb583')}` },
  { name: 'near', w: 420, h: 40, speed: 1, art: `${tuft(30, 1.2, '#3f8f4c')}${tuft(120, 0.9, '#57a95a')}<ellipse cx="190" cy="38" rx="20" ry="11" fill="#8fa39a"/>${tuft(260, 1.4, '#3f8f4c')}${tuft(345, 1, '#57a95a')}<circle cx="392" cy="24" r="6" fill="#ffd84a"/><path d="M392 30v10" stroke="#3f8f4c" stroke-width="3"/>` },
  { name: 'front', w: 760, h: 110, speed: 1.5, art: `<g fill="#1f5b3a"><path d="M40 110Q20 40 90 10Q100 70 60 110z"/><path d="M70 110Q90 40 170 40Q150 95 90 110z"/><path d="M430 110Q400 50 440 0Q490 50 460 110z"/><path d="M455 110Q480 50 560 50Q540 100 480 110z"/></g>` },
];

/** `behind` goes under the characters and `front` over them. */
export function jungle() {
  const strips = LAYERS.map(({ name, w, h: tall, art }) => {
    const src = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${tall}" viewBox="0 0 ${w} ${tall}">${art}</svg>`);
    return h('div', { class: `strip ${name}`, style: { width: `calc(100% + ${w}px)`, height: `${tall}px`, 'background-image': `url("data:image/svg+xml,${src}")` } });
  });
  const drift = [0, 1, 2, 3, 4].map((i) => h('i', { class: 'drift', style: { left: `${8 + i * 21}%`, 'animation-delay': `${-i * 1.9}s`, 'animation-duration': `${6 + (i % 3) * 1.6}s` } }));
  return {
    behind: [strips[0], strips[1], h('div', { class: 'soil' }), strips[2], drift],
    front: strips[3],
    scroll(x) { strips.forEach((el, i) => { el.style.transform = `translate3d(${-((x * LAYERS[i].speed) % LAYERS[i].w)}px,0,0)`; }); },
  };
}
