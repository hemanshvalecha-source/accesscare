import './styles.css';
import { setLang, setSimple, t, tx } from './i18n';
import { subscribe, getSession, getSettings } from './store';
import { current, setRenderer, navigate } from './router';
import { applySettings } from './a11y';
import { skeleton, empty, icon, iconUrl } from './ui/core';
import { appShell, routeId, guidePanel } from './ui/shell';
import { animateTimelines } from './ui/widgets';
import { landing, mountLanding } from './views/landing';
import { signin, signup, forgot, demoPicker } from './views/auth';
import { patientHome, caregiverHome, caregiversView, helpView, profileView } from './views/patient';
import { referralsList, referralDetail, newReferral, mountNewReferral } from './views/referrals';
import { transportHub, providerHome, providerRequest, providerAvailability, mountTransport } from './views/transport';
import { hospitalHome, appointmentsView, availabilityView, arrivalsView } from './views/hospital';
import { workerHome, patientsView, tasksView, activityView } from './views/worker';
import { finderView } from './views/finder';
import { analyticsView } from './views/admin';
import { notificationsView, settingsView } from './views/common';
import { passView } from './views/pass';
import type { Role } from './types';
import { initCareBot } from './carebot/carebot';

const app = document.getElementById('app')!;
let lastPath = '';
let explorerCleanup: (() => void) | null = null;

// favicon from the brand mark
const fav = document.querySelector<HTMLLinkElement>('link[rel=icon]') ?? Object.assign(document.createElement('link'), { rel: 'icon' });
fav.href = iconUrl; document.head.appendChild(fav);

const ALLOWED: Record<string, Role[]> = {
  home: ['patient', 'caregiver', 'worker', 'hospital', 'transport', 'admin'],
  referrals: ['patient', 'worker', 'hospital', 'admin'], referral: ['patient', 'caregiver', 'worker', 'hospital', 'admin'],
  'referral-new': ['worker'], appointments: ['patient', 'caregiver', 'worker', 'hospital'], transport: ['patient', 'caregiver', 'worker'],
  pass: ['patient', 'caregiver', 'worker'], finder: ['patient', 'caregiver', 'worker', 'admin', 'hospital'], caregivers: ['patient'],
  notifications: ['patient', 'caregiver', 'worker', 'hospital', 'transport', 'admin'], help: ['patient', 'caregiver', 'worker', 'hospital', 'transport', 'admin'],
  profile: ['patient', 'caregiver', 'worker', 'hospital', 'transport', 'admin'], settings: ['patient', 'caregiver', 'worker', 'hospital', 'transport', 'admin'],
  patients: ['worker'], tasks: ['worker'], activity: ['worker', 'admin'], availability: ['hospital', 'transport'], arrivals: ['hospital'],
  request: ['transport'], analytics: ['admin'], explorer: ['patient', 'caregiver', 'worker', 'hospital', 'admin'],
};

function appView(id: string, arg?: string): string {
  const s = getSession()!;
  if (!ALLOWED[id]) return empty(tx('Page not found', 'पेज नहीं मिला'), tx('Check the link or go home.', 'लिंक जाँचें या होम पर जाएँ।'), 'help', `<a class="btn btn-primary" href="#/app/home">${t('nav.home')}</a>`);
  if (!ALLOWED[id].includes(s.role)) return empty(tx('Not available for this role', 'इस भूमिका के लिए उपलब्ध नहीं'), tx('Each role sees only the information it needs.', 'हर भूमिका केवल ज़रूरी जानकारी देखती है।'), 'lock', `<a class="btn btn-primary" href="#/app/home">${t('nav.home')}</a>`);
  switch (id) {
    case 'home': return ({ patient: patientHome, caregiver: caregiverHome, worker: workerHome, hospital: hospitalHome, transport: providerHome, admin: analyticsView } as Record<Role, () => string>)[s.role]();
    case 'referrals': return referralsList();
    case 'referral': return referralDetail(arg ?? '');
    case 'referral-new': return newReferral();
    case 'appointments': return appointmentsView();
    case 'transport': return transportHub();
    case 'pass': return passView(arg);
    case 'finder': return finderView();
    case 'caregivers': return caregiversView();
    case 'notifications': return notificationsView();
    case 'help': return helpView();
    case 'profile': return profileView();
    case 'settings': return settingsView();
    case 'patients': return patientsView();
    case 'tasks': return tasksView();
    case 'activity': return activityView();
    case 'availability': return s.role === 'hospital' ? availabilityView() : providerAvailability();
    case 'arrivals': return arrivalsView();
    case 'request': return providerRequest(arg ?? '');
    case 'analytics': return analyticsView();
    case 'explorer': return `<div id="explorer-host" class="explorer-host"><div class="ex-loading"><img src="${iconUrl}" alt="" width="56"><p>${tx('Loading 3D Hospital Explorer…', '3D अस्पताल एक्सप्लोरर लोड हो रहा है…')}</p><div class="ex-bar"><i id="ex-progress"></i></div></div></div>`;
  }
  return '';
}

function reducedMotion() { return document.documentElement.classList.contains('reduce-motion'); }

function render(force = false) {
  const st = getSettings();
  setLang(st.lang); setSimple(st.simple); applySettings();
  const r = current();
  const pathKey = r.path.split('?')[0];
  const routeChanged = pathKey !== lastPath;
  // Keep a running 3D explorer alive across unrelated store updates.
  if (!routeChanged && !force && pathKey.startsWith('/app/explorer')) return;
  if (explorerCleanup && (routeChanged || force)) { explorerCleanup(); explorerCleanup = null; }
  const scrollY = window.scrollY;
  const top = r.parts[0];
  document.body.classList.toggle('in-app', top === 'app');

  if (top === 'app') {
    if (!getSession()) { navigate('#/demo'); return; }
    const id = routeId();
    const arg = r.parts[2]?.split('?')[0];
    const html = appView(id, arg);
    const navId = id === 'referral' ? (getSession()!.role === 'hospital' ? 'home' : 'referrals') : id === 'request' ? 'home' : id;
    if (routeChanged && !reducedMotion() && id !== 'explorer') {
      app.innerHTML = appShell(skeleton(), navId);
      lastPath = pathKey;
      setTimeout(() => { if (current().path.split('?')[0] === pathKey) { app.innerHTML = appShell(appView(id, arg), navId); after(id, true); } }, 220);
    } else {
      app.innerHTML = appShell(html, navId);
      after(id, routeChanged);
    }
    if (!routeChanged) window.scrollTo(0, scrollY);
  } else {
    const views: Record<string, () => string> = { signin, signup, forgot, demo: demoPicker };
    if (top === 'settings') { if (getSession()) { navigate('#/app/settings'); return; } navigate('#/demo'); return; }
    app.innerHTML = (top && views[top] ? views[top]() : landing()) + (top === 'demo' ? guidePanel() : '');
    if (!top) mountLanding(app);
    lastPath = pathKey;
    reveal(app);
    if (routeChanged) { window.scrollTo(0, 0); (document.getElementById('page-title') as HTMLElement | null)?.focus({ preventScroll: true }); }
    else window.scrollTo(0, scrollY);
  }
  lastPath = pathKey;
  offlineBanner();
}

function after(id: string, routeChanged: boolean) {
  reveal(app);
  animateTimelines(app);
  if (id === 'referral-new') mountNewReferral(app);
  if (id === 'transport') mountTransport(app);
  if (id === 'explorer') mountExplorer();
  if (routeChanged) {
    window.scrollTo(0, 0);
    (document.getElementById('page-title') as HTMLElement | null)?.focus({ preventScroll: true });
    document.getElementById('sidenav')?.classList.remove('open');
  }
}

async function mountExplorer() {
  const host = document.getElementById('explorer-host');
  if (!host) return;
  const r = current();
  if (getSettings().lowBandwidth) {
    const { floorPlanOnly } = await import('./explorer/fallback');
    host.innerHTML = floorPlanOnly(r.parts[2], r.parts[3]);
    return;
  }
  try {
    const mod = await import('./explorer/explorer');
    explorerCleanup = mod.mountExplorer(host, { hospitalId: r.parts[2], dept: r.parts[3]?.split('?')[0] });
  } catch (e) {
    console.error(e);
    const { floorPlanOnly } = await import('./explorer/fallback');
    host.innerHTML = floorPlanOnly(r.parts[2], r.parts[3]);
  }
}

// Scroll animation: blocks float up and settle once visible.
let io: IntersectionObserver | null = null;
function reveal(root: ParentNode) {
  const els = root.querySelectorAll<HTMLElement>('.reveal');
  if (reducedMotion() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  io?.disconnect();
  io = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) { (en.target as HTMLElement).classList.add('in'); io?.unobserve(en.target); }
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
  let i = 0;
  els.forEach((e) => {
    const r = e.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) { e.style.setProperty('--stagger', String(Math.min(i++, 8))); requestAnimationFrame(() => e.classList.add('in')); }
    else io!.observe(e);
  });
}

function offlineBanner() {
  let b = document.getElementById('offline');
  if (navigator.onLine) { b?.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'offline'; b.className = 'offline'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.innerHTML = `${icon('wifi', 16)} ${t('offline.banner')} <a href="#/app/pass">${t('nav.pass')}</a>`;
}
window.addEventListener('online', offlineBanner);
window.addEventListener('offline', offlineBanner);

setRenderer(() => render());
subscribe(() => render());
window.addEventListener('ac:render', () => render());
render();

// Offline cache for the app shell (only on real HTTPS hosting, not inside preview frames).
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window && import.meta.env.PROD && !document.documentElement.dataset.single) {
  navigator.serviceWorker.register('/sw.js').catch(() => { /* optional */ });
}
initCareBot();
