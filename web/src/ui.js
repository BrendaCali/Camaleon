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

/** Inline style that gives an element a team's colour. */
export const teamVar = (c) => ({ '--team': `var(--c${c})` });

export function mount(...kids) {
  document.getElementById('app').replaceChildren(...kids);
}

/** Like requestAnimationFrame, but it also goes on, slowly, while the page is out of
 *  sight. Otherwise, whoever looks at another app would never send a score. */
export function nextFrame(draw) {
  let done = false;
  const go = () => { if (!done) { done = true; draw(performance.now()); } };
  requestAnimationFrame(go);
  setTimeout(go, 1000);
}
