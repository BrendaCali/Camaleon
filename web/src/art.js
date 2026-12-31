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
    ${limb('M64 134C42 146 18 136 18 114C18 98 32 90 43 95C54 100 51 114 41 114C35 113 34 107 38 104', 11)}
    ${limb('M70 140L62 163H76')}${limb('M96 142L102 164H116')}
    ${limb('M68 104L54 120L62 129', 10)}
    <path d="M62 82C48 108 52 150 82 152C110 153 116 122 106 86z" fill="var(--body)" stroke="${INK}" stroke-width="4"/>
    <path d="M86 92C78 112 78 140 88 148C106 146 110 120 104 92z" fill="var(--belly)"/>
    ${limb('M102 106L120 118L132 110', 10)}
    <path d="M52 72C42 44 54 18 74 6C88 10 96 22 104 32C130 34 150 46 150 62C150 80 126 92 98 94C74 95 58 88 52 72z" fill="var(--body)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M72 18C62 28 58 42 62 56" fill="none" stroke="${INK}" stroke-opacity=".25" stroke-width="4" stroke-linecap="round"/>
    <path d="M104 80C122 82 138 76 146 66" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="103" cy="52" r="18" fill="var(--belly)" stroke="${INK}" stroke-width="4"/><circle cx="104" cy="52" r="12" fill="#fff"/>
    <circle cx="107" cy="53" r="8" fill="${INK}"/><circle cx="110" cy="50" r="2.6" fill="#fff"/>
    ${front}`, cls);
}

const petals = (n, r, rx, ry, color) => Array.from({ length: n }, (_, i) =>
  `<ellipse cx="50" cy="${38 - r}" rx="${rx}" ry="${ry}" transform="rotate(${(360 / n) * i} 50 38)" fill="${color}" stroke="${INK}" stroke-width="3"/>`).join('');
const stem = `<path d="M50 50V98" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M50 50V97" stroke="#4faf5d" stroke-width="5" stroke-linecap="round"/>
  <path d="M50 88C62 88 72 80 74 68C60 68 51 76 50 88z" fill="#4faf5d" stroke="${INK}" stroke-width="3"/>`;

const PLACES = [
  [ // Flowers: daisy, tulip, sunflower
    `${stem}${petals(9, 20, 8, 15, '#ffffff')}<circle cx="50" cy="38" r="11" fill="#ffca3d" stroke="${INK}" stroke-width="3"/>`,
    `${stem}<path d="M26 18C34 20 38 24 40 30C42 20 46 13 50 8C54 13 58 20 60 30C62 24 66 20 74 18C80 42 70 58 50 58C30 58 20 42 26 18z" fill="#ff7fae" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M40 30C39 42 42 50 50 57M60 30C61 42 58 50 50 57" fill="none" stroke="${INK}" stroke-width="3"/>`,
    `${stem}${petals(14, 23, 6, 13, '#ffb52e')}<circle cx="50" cy="38" r="17" fill="#6b4226" stroke="${INK}" stroke-width="3"/><g fill="#a06a3e"><circle cx="45" cy="34" r="2"/><circle cx="54" cy="33" r="2"/><circle cx="50" cy="41" r="2"/><circle cx="58" cy="41" r="2"/><circle cx="42" cy="43" r="2"/></g>`,
  ],
  null, // Duel moves are icons, see ui.js
  [ // Hiding places: tree, rock, leaves
    `<path d="M42 96C46 80 45 68 42 56H60C57 68 56 80 62 96z" fill="#9a6a3c" stroke="${INK}" stroke-width="3.5"/><path d="M20 50C8 40 18 24 30 26C32 8 62 4 68 20C86 18 94 38 82 50C74 62 30 62 20 50z" fill="#4faf5d" stroke="${INK}" stroke-width="3.5"/><path d="M34 40C40 34 46 34 50 38M58 30C64 28 70 32 72 36" fill="none" stroke="${INK}" stroke-opacity=".35" stroke-width="3.5" stroke-linecap="round"/>`,
    `<path d="M8 92C6 70 22 44 42 36C62 28 86 48 92 92z" fill="#a9b3b8" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M42 36C40 52 50 58 46 72M64 44C68 56 78 60 78 72" fill="none" stroke="${INK}" stroke-opacity=".4" stroke-width="3.5" stroke-linecap="round"/><path d="M6 94h88" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    `<g fill="#7cc65a" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"><path d="M50 94C20 90 6 66 10 36C36 40 52 62 50 94z"/><path d="M50 94C80 90 94 66 90 36C64 40 48 62 50 94z"/><path d="M50 94C30 66 34 28 50 8C66 28 70 66 50 94z" fill="#4faf5d"/></g><path d="M50 90V26M44 84C36 66 28 56 20 48M56 84C64 66 72 56 80 48" fill="none" stroke="${INK}" stroke-opacity=".4" stroke-width="3"/>`,
  ],
];
export const place = (stage, i, cls = 'place') => svg('0 0 100 100', PLACES[stage][i], cls);

export const fly = (cls = 'fly') => svg('0 0 60 48', `
  <g class="wings" fill="#e6f8ff" fill-opacity=".9" stroke="${INK}" stroke-width="2.5"><ellipse cx="20" cy="14" rx="13" ry="8" transform="rotate(28 20 14)"/><ellipse cx="38" cy="12" rx="13" ry="8" transform="rotate(-24 38 12)"/></g>
  <path d="M22 38l-5 7M30 40v7M38 38l5 7" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="29" cy="29" rx="16" ry="11" fill="${INK}"/><circle cx="43" cy="24" r="6.5" fill="#ff6152" stroke="${INK}" stroke-width="2.5"/>`, cls);

export const hawk = (cls = 'hawk') => svg('0 0 200 120', `
  <g stroke="${INK}" stroke-width="4" stroke-linejoin="round">
  <path d="M92 66C76 38 40 20 4 24C10 34 16 38 24 42C20 44 18 46 16 48C26 54 34 56 42 58C40 60 38 63 38 66C56 74 78 78 96 82z" fill="#8a5a34"/>
  <path d="M108 66C124 38 160 20 196 24C190 34 184 38 176 42C180 44 182 46 184 48C174 54 166 56 158 58C160 60 162 63 162 66C144 74 122 78 104 82z" fill="#8a5a34"/>
  <path d="M86 84L78 114L92 106L100 116L108 106L122 114L114 84z" fill="#6b4226"/>
  <path d="M80 62C80 44 88 32 100 32C112 32 120 44 120 62C120 82 112 96 100 96C88 96 80 82 80 62z" fill="#f3e3c3"/>
  <path d="M82 40C82 24 90 14 100 14C110 14 118 24 118 40C112 46 88 46 82 40z" fill="#8a5a34"/>
  <path d="M94 38C96 34 104 34 106 38C105 46 102 52 100 54C98 52 95 46 94 38z" fill="#ffca3d"/></g>
  <g fill="#8a5a34"><path d="M92 62l3 7 3-7zM102 62l3 7 3-7zM97 74l3 7 3-7z"/></g>
  <path d="M85 27l10 5M115 27l-10 5" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><circle cx="91" cy="33" r="3" fill="#ffca3d"/><circle cx="109" cy="33" r="3" fill="#ffca3d"/>
  <path d="M90 95v8M110 95v8" stroke="#ffca3d" stroke-width="6" stroke-linecap="round"/>`, cls);
