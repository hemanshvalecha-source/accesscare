// Tiny hash router. Hash routing works on static hosting (Vercel) and in sandboxed previews.
export interface Route { path: string; parts: string[]; }

export function current(): Route {
  const h = location.hash.replace(/^#/, '') || '/';
  const path = h.startsWith('/') ? h : '/';
  return { path, parts: path.split('/').filter(Boolean) };
}

let renderFn: () => void = () => {};
export function setRenderer(fn: () => void) { renderFn = fn; }

export function navigate(hash: string) {
  if (location.hash === hash) renderFn();
  else location.hash = hash;
}

window.addEventListener('hashchange', () => {
  // in-page anchors on the landing page (e.g. #how) are not routes
  if (!location.hash.startsWith('#/') && location.hash.length > 1) {
    const el = document.getElementById(location.hash.slice(1));
    if (el) { el.scrollIntoView(); return; }
  }
  renderFn();
});
