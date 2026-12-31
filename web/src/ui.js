// Tiny DOM helpers. Text always goes in as text nodes, so player names are safe.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.entries(v).forEach(([p, x]) => el.style.setProperty(p, x));
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}

export function svg(viewBox, inner, cls) {
  const box = document.createElement('div');
  box.innerHTML = `<svg viewBox="${viewBox}" class="${cls}" aria-hidden="true">${inner}</svg>`;
  return box.firstChild;
}

const MOVE_ART = [
  '<path d="M6 14c10-4 16 2 24 2s12-8 6-10-10 6-3 9"/><circle cx="6" cy="14" r="3" fill="currentColor"/>',
  '<path d="M6 32C10 8 30 6 35 26"/><path d="M28 21l7 7 5-9"/><path d="M4 38h10"/>',
  '<path d="M8 34C4 14 20 5 37 6c1 17-8 31-25 27"/><path d="M6 38C12 26 19 19 28 14"/>',
];
export const moveIcon = (m, cls = 'move-icon') =>
  svg('0 0 44 44', `<g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${MOVE_ART[m] ?? '<path d="M10 22h24"/>'}</g>`, cls);

export function mount(...kids) {
  document.getElementById('app').replaceChildren(...kids);
}
