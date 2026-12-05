// Shared UI primitives: icons, chips, modals, toasts, action delegation.
import { t } from '../i18n';
import { esc } from '../util';
import type { ReferralStatus } from '../types';
import logoUrl from '../assets/logo.png';
import logoDarkUrl from '../assets/logo-dark.png';
import iconUrl from '../assets/icon.png';

export { logoUrl, logoDarkUrl, iconUrl };

// ---- icons (original simple stroke icons, 24x24) ----
const P: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  file: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M8 13h8M8 17h5',
  calendar: 'M4 6h16v14H4zM4 10h16M9 3v4M15 3v4',
  bus: 'M5 4h14a1 1 0 0 1 1 1v11H4V5a1 1 0 0 1 1-1zM4 11h16M7 19v2M17 19v2M4 16v3h16v-3M7.5 14h.01M16.5 14h.01',
  car: 'M5 13l2-5h10l2 5M4 13h16v5H4zM7 18v2M17 18v2M7.5 15.5h.01M16.5 15.5h.01',
  ticket: 'M4 7a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v3a2 2 0 0 0 0 4v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3a2 2 0 0 0 0-4zM14 6v12',
  search: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  help: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  send: 'M4 12l16-8-6 16-2.5-6.5zM11.5 13.5L20 4',
  check: 'M5 12l5 5L20 7',
  x: 'M6 6l12 12M18 6L6 18',
  clock: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 7v5l3 2',
  map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  hospital: 'M4 21V7l8-4 8 4v14M2 21h20M10 21v-4h4v4M12 8v4M10 10h4',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  logout: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  task: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  inbox: 'M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z',
  speaker: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  globe: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  print: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  info: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 11v6M12 7.5h.01',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  back: 'M19 12H5M11 6l-6 6 6 6',
  wheelchair: 'M11 4a1.5 1.5 0 1 0 0-.01M10 7v6h6l2 6M10 10h5M14 17a5 5 0 1 1-6-6',
  heart: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  refresh: 'M20 11a8 8 0 0 0-14.8-4M4 4v4h4M4 13a8 8 0 0 0 14.8 4M20 20v-4h-4',
  route: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15V9a4 4 0 0 1 4-4h2M18 9v6a4 4 0 0 1-4 4h-2',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  play: 'M7 4l13 8-13 8z',
  text: 'M4 7V5h16v2M9 19h6M12 5v14',
  contrast: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 3v18',
  wifi: 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
  menu: 'M4 6h16M4 12h16M4 18h16',
  cube: 'M12 2l9 5v10l-9 5-9-5V7zM12 22V12M21 7l-9 5-9-5',
  sparkle: 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  village: 'M3 21V11l5-4 5 4v10M13 21v-6l4-3 4 3v6M2 21h20M7 21v-4h2v4',
};

export function icon(name: string, size = 20, cls = ''): string {
  const d = P[name] ?? P.info;
  return `<svg class="ic ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
}

// ---- chips ----
const REF_TONE: Record<ReferralStatus, string> = {
  draft: 'grey', submitted: 'navy', under_review: 'amber', accepted: 'teal', appointment_requested: 'amber',
  appointment_confirmed: 'teal', transport_coordinated: 'green', visit_completed: 'green', follow_up_scheduled: 'violet',
};
export function refChip(s: ReferralStatus) { return `<span class="chip chip-${REF_TONE[s]}">${esc(t('st.' + s))}</span>`; }
export function apChip(s: string) {
  const tone = { requested: 'amber', confirmed: 'teal', reschedule_requested: 'amber', cancelled: 'red', completed: 'green' }[s] ?? 'grey';
  return `<span class="chip chip-${tone}">${esc(t('ap.' + s))}</span>`;
}
export function trChip(s: string) {
  const tone = { requested: 'amber', confirmed: 'teal', declined: 'red', needs_reconfirmation: 'amber', pickup_confirmed: 'teal', in_transit: 'navy', arrived: 'green', completed: 'green', cancelled: 'grey' }[s] ?? 'grey';
  return `<span class="chip chip-${tone}">${esc(t('tr.' + s))}</span>`;
}
export const demoTag = (txt = 'Fictional') => `<span class="chip chip-demo" title="Demo data">${esc(txt)}</span>`;

export function empty(title: string, body: string, art = 'inbox', action = '') {
  return `<div class="empty reveal">
    <div class="empty-art">${icon(art, 34)}</div>
    <h3>${esc(title)}</h3><p>${esc(body)}</p>${action}</div>`;
}

export function skeleton(rows = 3) {
  return `<div class="skel-wrap" aria-busy="true" aria-label="Loading">
    <div class="skel skel-title"></div>
    <div class="grid g3">${Array.from({ length: 3 }, () => '<div class="skel skel-card"></div>').join('')}</div>
    ${Array.from({ length: rows }, () => '<div class="skel skel-line"></div>').join('')}</div>`;
}

export function pageHead(title: string, sub = '', actions = '') {
  return `<header class="page-head reveal"><div><h1 tabindex="-1" id="page-title">${esc(title)}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div><div class="page-actions">${actions}</div></header>`;
}

// ---- action delegation ----
type Handler = (el: HTMLElement, ev: Event) => void;
const handlers = new Map<string, Handler>();
export function on(name: string, fn: Handler) { handlers.set(name, fn); }

document.addEventListener('click', (ev) => {
  const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el) return;
  const fn = handlers.get(el.dataset.act!);
  if (!fn) return;
  ev.preventDefault();
  try { fn(el, ev); } catch (e) { toast((e as Error).message, 'error'); }
});
document.addEventListener('submit', (ev) => {
  const form = ev.target as HTMLFormElement;
  const name = form.dataset.form;
  if (!name) return;
  ev.preventDefault();
  const fn = handlers.get('form:' + name);
  if (!fn) return;
  try { fn(form, ev); } catch (e) { toast((e as Error).message, 'error'); }
});
document.addEventListener('change', (ev) => {
  const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-change]');
  if (!el) return;
  const fn = handlers.get('change:' + el.dataset.change);
  if (fn) try { fn(el, ev); } catch (e) { toast((e as Error).message, 'error'); }
});
document.addEventListener('input', (ev) => {
  const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-input]');
  if (!el) return;
  const fn = handlers.get('input:' + el.dataset.input);
  if (fn) fn(el, ev);
});

// ---- toast ----
export function toast(msg: string, kind: 'ok' | 'error' | 'info' = 'ok') {
  let host = document.getElementById('toasts');
  if (!host) { host = document.createElement('div'); host.id = 'toasts'; host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.innerHTML = `${icon(kind === 'error' ? 'alert' : kind === 'info' ? 'info' : 'check', 18)}<span>${esc(msg)}</span>`;
  host.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4000);
}

// ---- modal ----
let lastFocus: HTMLElement | null = null;
export function openModal(html: string, opts: { wide?: boolean; label?: string } = {}) {
  closeModal();
  lastFocus = document.activeElement as HTMLElement;
  const wrap = document.createElement('div');
  wrap.id = 'modal';
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal-back" data-act="modal-close"></div>
    <div class="modal ${opts.wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.label ?? 'Dialog')}">
      <button class="icon-btn modal-x" data-act="modal-close" aria-label="${esc(t('btn.close'))}">${icon('x')}</button>
      ${html}
    </div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('modal-open');
  const f = wrap.querySelector<HTMLElement>('input:not([type=hidden]),select,textarea,button:not(.modal-x)');
  (f ?? wrap.querySelector<HTMLElement>('.modal'))?.focus();
  return wrap;
}
export function closeModal() {
  const m = document.getElementById('modal');
  if (m) { m.remove(); document.body.classList.remove('modal-open'); lastFocus?.focus?.(); }
}
on('modal-close', () => closeModal());
document.addEventListener('keydown', (e) => {
  const m = document.getElementById('modal');
  if (!m) return;
  if (e.key === 'Escape') closeModal();
  if (e.key === 'Tab') {
    const f = Array.from(m.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])')).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  }
});

export function confirmDialog(title: string, body: string, okLabel: string, onOk: (input?: string) => void, opts: { danger?: boolean; input?: string; inputRequired?: boolean } = {}) {
  const m = openModal(`<h2>${esc(title)}</h2><p>${esc(body)}</p>
    ${opts.input ? `<label class="field"><span>${esc(opts.input)}</span><textarea id="cd-input" rows="3" class="input"></textarea></label>` : ''}
    <div class="row end gap"><button class="btn btn-ghost" data-act="modal-close">${esc(t('btn.cancel'))}</button>
    <button class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" id="cd-ok">${esc(okLabel)}</button></div>`, { label: title });
  m.querySelector('#cd-ok')!.addEventListener('click', () => {
    const v = (m.querySelector('#cd-input') as HTMLTextAreaElement | null)?.value ?? '';
    if (opts.inputRequired && !v.trim()) { toast(t('err.required'), 'error'); return; }
    try { onOk(v); closeModal(); } catch (e) { toast((e as Error).message, 'error'); }
  });
}

export function formData(form: HTMLFormElement): Record<string, string> {
  const fd = new FormData(form);
  const o: Record<string, string> = {};
  fd.forEach((v, k) => { o[k] = typeof v === 'string' ? v : ''; });
  return o;
}

export function setFieldError(form: HTMLElement, name: string, msg: string | null) {
  const input = form.querySelector<HTMLElement>(`[name="${name}"]`);
  if (!input) return;
  const field = input.closest('.field');
  let err = field?.querySelector('.err');
  if (msg) {
    input.setAttribute('aria-invalid', 'true');
    if (!err && field) { err = document.createElement('p'); err.className = 'err'; err.id = `err-${name}`; field.appendChild(err); }
    if (err) { err.textContent = msg; input.setAttribute('aria-describedby', err.id); }
  } else {
    input.removeAttribute('aria-invalid');
    err?.remove();
  }
}
