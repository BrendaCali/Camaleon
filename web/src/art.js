// All the drawings. Original artwork, kept as inline SVG so it stays sharp on a
// projector. The body follows the CSS variable --body, so a chameleon changes
// colour by moving to an element with another team colour.
import { svg } from './ui.js';

const INK = '#10201a';
const line = (d, w, color) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const limb = (d, w = 13) => line(d, w + 7, INK) + line(d, w, 'var(--body)');
const flame = (d, inner) => `<path d="${d}" fill="#ff8a1f" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="${inner}" fill="#ffd84a"/>`;
const star = (x, y, r) => `<path d="M${x} ${y - r}l${r * 0.3} ${r * 0.7}l${r * 0.7} ${r * 0.3}l${-r * 0.7} ${r * 0.3}l${-r * 0.3} ${r * 0.7}l${-r * 0.3} ${-r * 0.7}l${-r * 0.7} ${-r * 0.3}l${r * 0.7} ${-r * 0.3}z" fill="#ffe27a"/>`;

// What each team wears: [behind the body, in front of it].
const COSTUME = [
  // Fire
  [
    flame('M56 78C34 72 30 50 38 34C41 42 45 45 49 46C44 26 52 6 66 -8C66 4 70 10 76 12C78 4 84 -2 90 -6C90 8 104 16 106 34z', 'M60 66C46 58 42 48 43 44C50 50 54 50 57 50C54 32 58 16 64 6C68 16 74 18 78 20C82 14 84 10 87 8C88 20 94 24 98 34z')
      + flame('M42 98C22 92 16 76 26 56C28 66 32 68 35 72C38 66 38 60 37 54C50 66 54 84 42 98z', 'M40 94C30 88 26 80 28 70C34 78 38 78 41 70C46 78 46 88 40 94z'),
    '<path d="M70 20C66 26 62 30 60 40" fill="none" stroke="#ff8a1f" stroke-width="6" stroke-linecap="round"/><g fill="#ffd84a"><circle cx="70" cy="112" r="5"/><circle cx="67" cy="130" r="4"/><circle cx="64" cy="68" r="5"/><circle cx="76" cy="78" r="3.5"/></g>',
  ],
  // Water
  [
    '',
    `<path d="M52 50L82 46" stroke="${INK}" stroke-width="13"/><path d="M52 50L82 46" stroke="#ff8a1f" stroke-width="7"/>
     <rect x="76" y="32" width="56" height="42" rx="17" fill="#d8f4ff" fill-opacity=".45" stroke="${INK}" stroke-width="13"/>
     <rect x="76" y="32" width="56" height="42" rx="17" fill="none" stroke="#ff8a1f" stroke-width="6"/>
     <path d="M86 44l8-6" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
     <g fill="#e6f8ff" stroke="${INK}" stroke-width="3"><circle cx="146" cy="30" r="6"/><circle cx="152" cy="13" r="4"/><circle cx="136" cy="16" r="3.5"/></g>`,
  ],
  // Explorer
  [
    '',
    `<path d="M66 92L106 138" stroke="${INK}" stroke-width="10"/><path d="M66 92L106 138" stroke="#8a5a34" stroke-width="5"/>
     <rect x="92" y="124" width="22" height="19" rx="5" fill="#8a5a34" stroke="${INK}" stroke-width="4"/><path d="M93 131h20" stroke="${INK}" stroke-width="3"/>
     <path d="M53 46C70 30 100 26 122 38" fill="none" stroke="${INK}" stroke-width="13"/><path d="M53 46C70 30 100 26 122 38" fill="none" stroke="#8a5a34" stroke-width="7"/>
     <g fill="#bfeaff" stroke="#8a5a34" stroke-width="5"><circle cx="83" cy="27" r="11"/><circle cx="108" cy="26" r="11"/></g>
     <g fill="none" stroke="${INK}" stroke-width="3"><circle cx="83" cy="27" r="14.5"/><circle cx="108" cy="26" r="14.5"/></g>`,
  ],
  // Wizard
  [
    '',
    `<path d="M137 168L134 92" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M137 168L134 92" stroke="#9a6a3c" stroke-width="6" stroke-linecap="round"/>
     <circle cx="136" cy="84" r="15" fill="#ffe27a" opacity=".45"/><circle cx="136" cy="84" r="8" fill="#ffe27a" stroke="${INK}" stroke-width="3.5"/>
     <path d="M50 40C52 20 50 4 34 0C62-14 88-4 118 32z" fill="#4b2f86" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
     <path d="M53 26C72 20 92 18 110 22L118 33C96 28 72 32 50 41z" fill="#ffca3d" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
     <path d="M34 48C60 28 106 22 138 34C142 38 138 42 132 41C102 35 68 40 42 55C35 57 30 53 34 48z" fill="#4b2f86" stroke="${INK}" stroke-width="4"/>
     ${star(72, 8, 8)}${star(68, 116, 7)}${star(64, 70, 6)}`,
  ],
];

/** `team` 0-3 adds that team's costume. Without it, the plain chameleon. */
export function chameleon(cls = 'cham', team = null) {
  const [back, front] = COSTUME[team] ?? ['', ''];
  return svg('0 -14 164 192', `
    ${back}
    <g class="tail">${limb('M64 134C42 146 18 136 18 114C18 98 32 90 43 95C54 100 51 114 41 114C35 113 34 107 38 104', 11)}</g>
    <g class="leg back">${limb('M70 140L62 163H76')}</g><g class="leg">${limb('M96 142L102 164H116')}</g>
    <g class="arm back">${limb('M68 104L54 120L62 129', 10)}</g>
    <path d="M62 82C48 108 52 150 82 152C110 153 116 122 106 86z" fill="var(--body)" stroke="${INK}" stroke-width="4"/>
    <path d="M86 92C78 112 78 140 88 148C106 146 110 120 104 92z" fill="var(--belly)"/>
    <g class="arm">${limb('M102 106L120 118L132 110', 10)}</g>
    <path d="M52 72C42 44 54 18 74 6C88 10 96 22 104 32C130 34 150 46 150 62C150 80 126 92 98 94C74 95 58 88 52 72z" fill="var(--body)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M72 18C62 28 58 42 62 56" fill="none" stroke="${INK}" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/>
    <path d="M104 80C122 82 138 76 146 66" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="103" cy="52" r="18" fill="var(--belly)" stroke="${INK}" stroke-width="4"/><circle cx="104" cy="52" r="12" fill="#fff"/>
    <circle cx="107" cy="53" r="8" fill="${INK}"/><circle cx="110" cy="50" r="2.6" fill="#fff"/>
    ${front}`, cls);
}

export const tree = (cls = 'tree') => svg('0 0 100 100', `<path d="M42 96C46 80 45 68 42 56H60C57 68 56 80 62 96z" fill="#9a6a3c" stroke="${INK}" stroke-width="3.5"/><path d="M20 50C8 40 18 24 30 26C32 8 62 4 68 20C86 18 94 38 82 50C74 62 30 62 20 50z" fill="#4faf5d" stroke="${INK}" stroke-width="3.5"/><path d="M34 40C40 34 46 34 50 38M58 30C64 28 70 32 72 36" fill="none" stroke="${INK}" stroke-opacity=".35" stroke-width="3.5" stroke-linecap="round"/>`, cls);

export const fly = (cls = 'fly') => svg('0 0 60 48', `
  <g class="wings" fill="#e6f8ff" fill-opacity=".9" stroke="${INK}" stroke-width="2.5"><ellipse cx="20" cy="14" rx="13" ry="8" transform="rotate(28 20 14)"/><ellipse cx="38" cy="12" rx="13" ry="8" transform="rotate(-24 38 12)"/></g>
  <path d="M22 38l-5 7M30 40v7M38 38l5 7" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="29" cy="29" rx="16" ry="11" fill="${INK}"/><circle cx="43" cy="24" r="6.5" fill="#ff6152" stroke="${INK}" stroke-width="2.5"/>`, cls);

export const hawk = (cls = 'hawk') => svg('0 0 200 120', `
  <g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
  <path class="wing" d="M92 66C76 38 40 20 4 24C10 34 16 38 24 42C20 44 18 46 16 48C26 54 34 56 42 58C40 60 38 63 38 66C56 74 78 78 96 82z" fill="#8a5a34"/>
  <path class="wing" d="M108 66C124 38 160 20 196 24C190 34 184 38 176 42C180 44 182 46 184 48C174 54 166 56 158 58C160 60 162 63 162 66C144 74 122 78 104 82z" fill="#8a5a34"/>
  <path d="M86 84L78 114L92 106L100 116L108 106L122 114L114 84z" fill="#6b4226"/>
  <path d="M80 62C80 44 88 32 100 32C112 32 120 44 120 62C120 82 112 96 100 96C88 96 80 82 80 62z" fill="#f3e3c3"/>
  <path d="M82 40C82 24 90 14 100 14C110 14 118 24 118 40C112 46 88 46 82 40z" fill="#8a5a34"/>
  <path d="M94 38C96 34 104 34 106 38C105 46 102 52 100 54C98 52 95 46 94 38z" fill="#ffca3d"/></g>
  <g fill="#8a5a34"><path d="M92 62l3 7 3-7zM102 62l3 7 3-7zM97 74l3 7 3-7z"/></g>
  <path d="M85 27l10 5M115 27l-10 5" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="91" cy="33" r="3" fill="#ffca3d"/><circle cx="109" cy="33" r="3" fill="#ffca3d"/>
  <path d="M90 95v8M110 95v8" stroke="#ffca3d" stroke-width="6" stroke-linecap="round"/>`, cls);

// The obstacles: what is on the way, the bottles and their four powers.
const OBSTACLES = [
  // Log
  `<rect x="8" y="34" width="92" height="42" rx="20" fill="#9a6a3c" stroke="${INK}" stroke-width="4"/><ellipse cx="86" cy="55" rx="14" ry="21" fill="#e2bd86" stroke="${INK}" stroke-width="4"/><ellipse cx="86" cy="55" rx="6" ry="10" fill="none" stroke="#9a6a3c" stroke-width="3"/><path d="M24 47h30M20 62h36" stroke="${INK}" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/><path d="M40 35C38 22 46 16 56 14C58 24 54 32 46 35z" fill="#4faf5d" stroke="${INK}" stroke-width="3.5"/>`,
  // Rock
  `<path d="M8 76C4 52 20 24 44 18C68 12 98 36 102 76z" fill="#a9b3b8" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M30 44C36 34 44 30 52 30M62 58l14 6" fill="none" stroke="${INK}" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>`,
  // Thorns
  `<path d="M4 78C10 56 20 60 22 44L30 58L40 24L50 54L62 18L70 54L84 34L86 60C96 58 100 66 106 78z" fill="#5b8f3a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M26 74l6-10M50 74l4-14M76 74l4-12" stroke="${INK}" stroke-opacity=".4" stroke-width="4" stroke-linecap="round"/>`,
];
export const obstacle = (i, cls = 'obstacle') => svg('0 0 110 80', OBSTACLES[i], cls);

export const wasp = (cls = 'wasp') => svg('0 0 100 80', `
  <g class="wings" fill="#fff" fill-opacity=".9" stroke="${INK}" stroke-width="3"><ellipse cx="52" cy="18" rx="10" ry="17" transform="rotate(20 52 18)"/><ellipse cx="66" cy="20" rx="9" ry="15" transform="rotate(40 66 20)"/></g>
  <path d="M80 48l17 6-16 6z" fill="${INK}"/><ellipse cx="58" cy="50" rx="28" ry="19" fill="#ffca3d" stroke="${INK}" stroke-width="4"/><path d="M52 32v36M66 33v34" stroke="${INK}" stroke-width="7"/>
  <circle cx="26" cy="48" r="17" fill="#ffca3d" stroke="${INK}" stroke-width="4"/><circle cx="21" cy="48" r="6" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M10 36l16 6M20 32C18 22 12 18 6 18" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`, cls);

const POWER = [
  `<path d="M25 45C10 45 6 32 13 22C15 27 18 28 20 28C18 17 23 8 32 3C31 12 42 18 41 31C41 40 34 45 25 45z" fill="#ffca3d" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M25 41C18 40 18 33 24 27C25 32 31 33 31 37C30 40 28 41 25 41z" fill="#ff8a1f"/>`,
  `<path d="M24 4C32 16 39 23 39 31A15 15 0 0 1 9 31C9 23 16 16 24 4z" fill="#d3ecff" stroke="${INK}" stroke-width="3"/><path d="M17 31a8 8 0 0 0 6 8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  `<path d="M24 3L43 22H33V26H15V22H5z" fill="#d6f7de" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M24 24L41 41H32V45H16V41H7z" fill="#d6f7de" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  `<path d="M24 3l6 13 14 2-10 10 3 15-13-7-13 7 3-15L4 18l14-2z" fill="#ffe27a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
];
export const power = (i, cls = 'motif') => svg('0 0 48 48', POWER[i], cls);

export const bottle = (i, cls = 'potion') => svg('0 0 80 104', `
  <rect x="29" y="4" width="22" height="15" rx="4" fill="#b98452" stroke="${INK}" stroke-width="4"/>
  <path d="M30 19H50V34C66 40 75 54 75 68C75 88 60 100 40 100C20 100 5 88 5 68C5 54 14 40 30 34z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
  <path d="M10 60C22 54 32 66 44 60C54 55 62 56 70 60C74 82 60 96 40 96C20 96 6 82 10 60z" fill="var(--team)"/>
  <g transform="translate(21 55) scale(.8)">${POWER[i]}</g>`, cls);

// What falls in the fruit rain.
const FRUITS = [
  // Strawberry
  `<path d="M40 74C18 62 8 42 14 28C20 18 34 20 40 24C46 20 60 18 66 28C72 42 62 62 40 74z" fill="#ff5a5f" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M40 26L24 28L30 18L22 10L36 14L40 4L44 14L58 10L50 18L56 28z" fill="#43b45c" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><g fill="#ffe9a8"><ellipse cx="28" cy="40" rx="2" ry="3.2"/><ellipse cx="42" cy="38" rx="2" ry="3.2"/><ellipse cx="54" cy="42" rx="2" ry="3.2"/><ellipse cx="35" cy="53" rx="2" ry="3.2"/><ellipse cx="47" cy="55" rx="2" ry="3.2"/></g>`,
  // Orange
  `<circle cx="40" cy="44" r="29" fill="#ffa62b" stroke="${INK}" stroke-width="4"/><path d="M40 16C44 6 56 4 64 8C60 18 50 22 40 16z" fill="#43b45c" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M22 40a19 19 0 0 1 11-13" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>`,
  // Banana
  `<path d="M16 14C16 46 34 66 66 64C70 62 71 57 68 54C50 52 34 38 28 12C25 7 17 8 16 14z" fill="#ffdc4a" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M22 22C26 42 40 56 58 60" fill="none" stroke="${INK}" stroke-opacity=".3" stroke-width="3.5" stroke-linecap="round"/><path d="M15 15l3-9h8l3 7" fill="#8a5a34" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`,
];
export const fruit = (i, cls = 'fruit-art') => svg('0 0 80 80', FRUITS[i], cls);

export const chili = (cls = 'fruit-art') => svg('0 0 80 80', `<path d="M48 20C62 24 64 42 54 55C44 68 26 74 10 70C26 66 34 56 36 42C37 32 38 22 48 20z" fill="#d81f2e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M40 24C44 14 56 14 60 26C54 30 46 28 40 24z" fill="#43b45c" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M50 17C50 10 54 6 60 5" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M50 34C50 44 45 52 38 58" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>`, cls);

/** The leaves the fruit falls from. */
export const canopy = (cls = 'canopy') => {
  const el = svg('0 0 400 110', `<path d="M0 0H400V62C388 88 358 88 346 68C334 98 296 98 284 72C270 104 230 104 218 74C204 100 166 102 154 72C142 98 104 98 92 70C80 92 46 94 36 70C26 84 8 82 0 66z" fill="#4fa95c" stroke="${INK}" stroke-width="4"/><g fill="#6cc277"><circle cx="60" cy="34" r="22"/><circle cx="190" cy="40" r="26"/><circle cx="318" cy="34" r="24"/></g>`, cls);
  el.setAttribute('preserveAspectRatio', 'none');
  return el;
};

/** The hand that shows how to play. */
export const hand = (cls = 'hand') => svg('0 0 60 70', `<path d="M22 36V10C22 2 34 2 34 10V30C34 25 44 25 44 32C45 28 54 29 54 36V48C54 60 46 67 36 67C26 67 21 62 16 54L7 41C3 34 11 29 16 34z" fill="#fff" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M34 30V40M44 33V42" stroke="${INK}" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>`, cls);
