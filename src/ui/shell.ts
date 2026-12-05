// Authenticated app frame: top bar, role navigation, guided-demo panel.
import { t, tx } from '../i18n';
import { icon, logoUrl, logoDarkUrl, iconUrl, on, openModal, closeModal, toast } from './core';
import {
  getSession, getSettings, unreadCount, signOut, personas, signInDemo, getGuide, setGuide, getDB, referral, transport, ORDER,
} from '../store';
import type { Role } from '../types';
import { esc, initials } from '../util';
import { navigate, current } from '../router';

interface NavItem { id: string; icon: string; label: string; href?: string }

export function navFor(role: Role): NavItem[] {
  const N = (id: string, ic: string, key: string, href?: string): NavItem => ({ id, icon: ic, label: t(key), href });
  switch (role) {
    case 'patient': return [N('home', 'home', 'nav.home'), N('referrals', 'file', 'nav.referrals'), N('appointments', 'calendar', 'nav.appointments'), N('transport', 'bus', 'nav.transport'), N('pass', 'ticket', 'nav.pass'), N('explorer', 'cube', 'nav.explorer'), N('finder', 'search', 'nav.finder'), N('caregivers', 'users', 'nav.caregivers'), N('notifications', 'bell', 'nav.notifications'), N('help', 'help', 'nav.help'), N('profile', 'user', 'nav.profile')];
    case 'caregiver': return [N('home', 'home', 'nav.home'), N('notifications', 'bell', 'nav.notifications'), N('explorer', 'cube', 'nav.explorer'), N('help', 'help', 'nav.help')];
    case 'worker': return [N('home', 'home', 'nav.home'), N('patients', 'users', 'nav.patients'), N('referral-new', 'plus', 'nav.newReferral'), N('referrals', 'file', 'nav.referrals'), N('appointments', 'calendar', 'nav.appointments'), N('transport', 'bus', 'nav.transport'), N('tasks', 'task', 'nav.tasks'), N('finder', 'search', 'nav.finder'), N('activity', 'activity', 'nav.activity'), N('notifications', 'bell', 'nav.notifications')];
    case 'hospital': return [N('home', 'inbox', 'nav.queue'), N('appointments', 'calendar', 'nav.appointments'), N('availability', 'clock', 'nav.availability'), N('arrivals', 'users', 'nav.arrivals'), N('explorer', 'cube', 'nav.explorer'), N('notifications', 'bell', 'nav.notifications')];
    case 'transport': return [N('home', 'bus', 'nav.requests'), N('availability', 'clock', 'nav.availability'), N('notifications', 'bell', 'nav.notifications')];
    case 'admin': return [N('analytics', 'chart', 'nav.analytics'), N('activity', 'activity', 'nav.activity'), N('finder', 'search', 'nav.finder'), N('notifications', 'bell', 'nav.notifications')];
  }
}

export function appShell(content: string, activeId: string): string {
  const s = getSession()!;
  const st = getSettings();
  const items = navFor(s.role);
  const n = unreadCount();
  const link = (it: NavItem) => `<a href="${it.href ?? '#/app/' + it.id}" class="nav-item ${it.id === activeId ? 'active' : ''}" ${it.id === activeId ? 'aria-current="page"' : ''}>
      ${icon(it.icon, 20)}<span>${esc(it.label)}</span>${it.id === 'notifications' && n ? `<b class="badge" aria-label="${n} unread">${n}</b>` : ''}</a>`;
  const mobileItems = items.slice(0, 4);
  return `<a href="#main" class="skip">${t('skip')}</a>
  <div class="app ${st.simple ? 'is-simple' : ''}">
    <header class="topbar">
      <button class="icon-btn md-only" data-act="drawer" aria-label="${t('nav.menu')}" aria-expanded="false" aria-controls="sidenav">${icon('menu')}</button>
      <a href="#/app/home" class="brand"><img class="logo-full" src="${st.theme === 'dark' ? logoDarkUrl : logoUrl}" alt="AccessCare" height="34"><img class="logo-mark" src="${iconUrl}" alt="AccessCare" height="34"></a>
      <span class="demo-pill" title="${esc(t('demoData'))}">${icon('shield', 14)} ${t('demoBadge')}</span>
      <div class="top-actions">
        <a class="emerg-link" href="tel:112" title="${esc(t('emergencyBody'))}">${icon('alert', 16)}<span>${tx('Emergency: 112', 'आपातकाल: 112')}</span></a>
        <button class="icon-btn" data-act="read-page" aria-label="${t('btn.readAloud')}" title="${t('btn.readAloud')}">${icon('speaker')}</button>
        <button class="icon-btn" data-act="toggle-lang" aria-label="Language / भाषा" title="Language / भाषा">${icon('globe')}<span class="sm-hide">${st.lang === 'en' ? 'हि' : 'EN'}</span></button>
        <button class="icon-btn" data-act="toggle-theme" aria-label="${t('set.theme')}" title="${t('set.theme')}">${icon(st.theme === 'dark' ? 'sun' : 'moon')}</button>
        <a class="icon-btn bell" href="#/app/notifications" aria-label="${t('nav.notifications')}${n ? `, ${n} unread` : ''}">${icon('bell')}${n ? `<b class="badge">${n}</b>` : ''}</a>
        <button class="who-btn" data-act="role-switch" aria-label="${t('nav.switchRole')}">
          <span class="avatar">${esc(initials(s.name))}</span>
          <span class="who-txt sm-hide"><strong>${esc(s.name)}</strong><small>${t('role.' + s.role)} · ${tx('switch', 'बदलें')}</small></span>
        </button>
      </div>
    </header>
    <nav class="sidenav" id="sidenav" aria-label="${t('nav.menu')}">
      <div class="nav-role">${icon('user', 16)} ${t('role.' + s.role)}</div>
      ${items.map(link).join('')}
      <div class="nav-sep"></div>
      <a href="#/app/settings" class="nav-item ${activeId === 'settings' ? 'active' : ''}">${icon('settings', 20)}<span>${t('nav.settings')}</span></a>
      <button class="nav-item" data-act="start-guide-app">${icon('play', 20)}<span>${t('hero.experience')}</span></button>
      <button class="nav-item" data-act="reset-demo">${icon('refresh', 20)}<span>${t('demo.reset')}</span></button>
      <button class="nav-item" data-act="signout">${icon('logout', 20)}<span>${t('nav.signout')}</span></button>
      <p class="nav-foot tiny">${t('demoData')}.</p>
    </nav>
    <main id="main" class="main" tabindex="-1">${content}</main>
    <nav class="bottomnav" aria-label="${t('nav.menu')}">
      ${mobileItems.map((it) => `<a href="${it.href ?? '#/app/' + it.id}" class="${it.id === activeId ? 'active' : ''}" ${it.id === activeId ? 'aria-current="page"' : ''}>${icon(it.icon, 22)}<span>${esc(it.label)}</span></a>`).join('')}
      <button data-act="drawer">${icon('menu', 22)}<span>${t('nav.menu')}</span></button>
    </nav>
    ${guidePanel()}
  </div>`;
}

on('drawer', () => {
  const nav = document.getElementById('sidenav');
  const open = !nav?.classList.contains('open');
  nav?.classList.toggle('open', open);
  document.querySelectorAll('[data-act="drawer"]').forEach((b) => b.setAttribute('aria-expanded', String(open)));
  if (open) nav?.querySelector<HTMLElement>('a,button')?.focus();
});
on('signout', () => { signOut(); setGuide({ active: false }); navigate('#/'); toast(tx('Signed out', 'साइन आउट हो गया')); });

const ROLES: Role[] = ['worker', 'hospital', 'patient', 'transport', 'caregiver', 'admin'];
on('role-switch', () => {
  const s = getSession()!;
  const m = openModal(`<h2>${t('nav.switchRole')}</h2>
    <p class="muted tiny">${tx('Demo only. Real deployments issue privileged roles after verification, with server-side permission checks.', 'केवल डेमो। असली व्यवस्था में विशेष भूमिकाएँ सत्यापन के बाद, सर्वर-स्तर की जाँच के साथ मिलती हैं।')}</p>
    <div class="switch-list">
      ${ROLES.map((r) => `<div class="switch-row"><strong>${t('role.' + r)}</strong>
        <select class="input input-sm" data-role="${r}" aria-label="${t('role.' + r)}">${personas(r).map((p) => `<option value="${p.id}" ${s.role === r && s.actingAs === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
        <button class="btn btn-sm ${s.role === r ? 'btn-ghost' : 'btn-primary'}" data-go="${r}">${t('demo.enter')}</button></div>`).join('')}
    </div>
    <div class="row between"><button class="btn btn-ghost btn-sm" data-act="signout">${icon('logout', 16)} ${t('nav.signout')}</button><a class="btn btn-ghost btn-sm" href="#/app/profile" data-act="modal-close-go">${t('nav.profile')}</a></div>`, { label: t('nav.switchRole') });
  m.querySelectorAll<HTMLButtonElement>('[data-go]').forEach((b) => b.addEventListener('click', () => {
    const r = b.dataset.go as Role;
    const sel = m.querySelector<HTMLSelectElement>(`select[data-role="${r}"]`)!;
    closeModal();
    signInDemo(r, sel.value);
    navigate(r === 'admin' ? '#/app/analytics' : '#/app/home');
    toast(`${t('role.' + r)}: ${getSession()!.name}`);
  }));
});
on('modal-close-go', (el) => { closeModal(); navigate((el as HTMLAnchorElement).getAttribute('href')!); });

// ---------------- guided demo ----------------
interface GStep { title: [string, string]; body: [string, string]; go: () => void }

function guideRef() {
  const g = getGuide();
  if (g.refId && referral(g.refId)) return referral(g.refId)!;
  const r = getDB().referrals.filter((x) => x.createdAt >= g.startedAt && x.status !== 'draft').sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (r) setTimeout(() => setGuide({ refId: r.id }), 0);
  return r;
}

const STEPS: GStep[] = [
  { title: ['Sign in as a health worker', 'स्वास्थ्य कार्यकर्ता के रूप में प्रवेश'], body: ['Enter as Meena Kumari, a fictional community health worker.', 'काल्पनिक स्वास्थ्य कार्यकर्ता मीना कुमारी के रूप में प्रवेश करें।'], go: () => { signInDemo('worker', 'w-meena'); navigate('#/app/home'); } },
  { title: ['Create a referral', 'रेफ़रल बनाएँ'], body: ['Choose Sunita Devi, a department, pick a suggested hospital and submit. A unique referral ID is assigned.', 'सुनीता देवी, विभाग और सुझाया गया अस्पताल चुनकर भेजें। अनोखी रेफ़रल आईडी मिलेगी।'], go: () => navigate('#/app/referral-new') },
  { title: ['Switch to the hospital', 'अस्पताल भूमिका पर जाएँ'], body: ['Open the receiving hospital’s desk to see the new referral in its queue.', 'प्राप्त करने वाले अस्पताल की डेस्क खोलें और कतार में नया रेफ़रल देखें।'], go: () => { const r = guideRef(); signInDemo('hospital', r?.hospitalId); navigate(r ? `#/app/referral/${r.id}` : '#/app/home'); } },
  { title: ['Accept and confirm an appointment', 'स्वीकार करें और अपॉइंटमेंट पक्की करें'], body: ['Accept the referral, then pick an open slot and confirm it.', 'रेफ़रल स्वीकार करें, फिर खाली समय चुनकर पक्का करें।'], go: () => { const r = guideRef(); navigate(r ? `#/app/referral/${r.id}` : '#/app/home'); } },
  { title: ['Switch to the patient', 'मरीज़ भूमिका पर जाएँ'], body: ['See where, when and how on the patient dashboard.', 'मरीज़ डैशबोर्ड पर कहाँ, कब और कैसे देखें।'], go: () => { const r = guideRef(); signInDemo('patient', r?.patientId); navigate('#/app/home'); } },
  { title: ['Request transportation', 'वाहन का अनुरोध करें'], body: ['CareLink suggests a departure time from the appointment time, travel time and your arrival buffer.', 'CareLink अपॉइंटमेंट समय, यात्रा समय और पहले पहुँचने के समय से निकलने का समय सुझाता है।'], go: () => navigate('#/app/transport') },
  { title: ['Switch to the transport provider', 'वाहन सेवा भूमिका पर जाएँ'], body: ['Open the assigned provider’s dashboard. Notice it shows no medical details.', 'निर्धारित वाहन सेवा का डैशबोर्ड खोलें। इसमें चिकित्सा विवरण नहीं दिखते।'], go: () => { const r = guideRef(); const tr = transport(r?.transportId); signInDemo('transport', tr?.providerId); navigate(tr ? `#/app/request/${tr.id}` : '#/app/home'); } },
  { title: ['Confirm the journey', 'यात्रा पक्की करें'], body: ['Accept the request. The referral moves to “Transport coordinated”.', 'अनुरोध स्वीकार करें। रेफ़रल “वाहन तय” पर पहुँचता है।'], go: () => { const tr = transport(guideRef()?.transportId); navigate(tr ? `#/app/request/${tr.id}` : '#/app/home'); } },
  { title: ['Return to the patient dashboard', 'मरीज़ डैशबोर्ड पर लौटें'], body: ['Everything is now confirmed: where, when and how.', 'अब सब पक्का है: कहाँ, कब और कैसे।'], go: () => { signInDemo('patient', guideRef()?.patientId); navigate('#/app/home'); } },
  { title: ['Download the Journey Pass', 'यात्रा पास डाउनलोड करें'], body: ['Download or print the offline pass with its opaque QR reference.', 'गुप्त QR संदर्भ वाला ऑफ़लाइन पास डाउनलोड या प्रिंट करें।'], go: () => { const r = guideRef(); navigate(r ? `#/app/pass/${r.id}` : '#/app/pass'); } },
  { title: ['View the updated analytics', 'अपडेट हुआ विश्लेषण देखें'], body: ['The admin dashboard recalculates every KPI from the demo records, including your journey.', 'प्रशासक डैशबोर्ड आपकी यात्रा सहित हर आँकड़ा डेमो रिकॉर्ड से फिर से गिनता है।'], go: () => { signInDemo('admin'); navigate('#/app/analytics'); } },
];

export function guideStep(): number {
  const g = getGuide();
  const s = getSession();
  const r = guideRef();
  const tr = transport(r?.transportId);
  const idx = r ? ORDER.indexOf(r.status) : -1;
  const role = s?.role;
  const pairs: [boolean, boolean][] = [
    [role === 'worker', !!r],
    [role === 'hospital' && s?.actingAs === r?.hospitalId, idx >= ORDER.indexOf('appointment_confirmed') || !!tr],
    [role === 'patient' && s?.actingAs === r?.patientId, !!tr && !['declined', 'cancelled'].includes(tr.status)],
    [role === 'transport' && s?.actingAs === tr?.providerId, !!tr && ['confirmed', 'pickup_confirmed', 'in_transit', 'arrived', 'completed'].includes(tr.status)],
    [role === 'patient', !!g.passDownloaded],
  ];
  for (let i = 0; i < pairs.length; i++) {
    const [first, second] = pairs[i];
    if (!second) return first ? i * 2 + 1 : i * 2;
  }
  return g.analyticsSeen ? 11 : 10;
}

export function guidePanel(): string {
  const g = getGuide();
  if (!g.active) return '';
  const step = guideStep();
  const L = getSettings().lang === 'hi' ? 1 : 0;
  if (step >= STEPS.length) {
    return `<aside class="guide done" aria-label="${t('guide.title')}"><div class="guide-head">${icon('check', 18)} <strong>${tx('Guided demo complete', 'निर्देशित डेमो पूरा')}</strong></div>
      <p>${tx('You followed one referral from a village to a confirmed, transport-coordinated hospital visit. Explore any role freely, or reset to start again.', 'आपने एक रेफ़रल को गाँव से पक्की, वाहन-सहित अस्पताल मुलाक़ात तक देखा। कोई भी भूमिका देखें या फिर से शुरू करने के लिए रीसेट करें।')}</p>
      <div class="row gap-s"><button class="btn btn-primary btn-sm" data-act="guide-end">${t('guide.done')}</button><button class="btn btn-ghost btn-sm" data-act="reset-demo">${t('demo.reset')}</button></div></aside>`;
  }
  const st = STEPS[step];
  const r = guideRef();
  const tr = transport(r?.transportId);
  const hint = step === 5 && tr?.status === 'declined' ? `<p class="notice notice-amber tiny">${tx('The request was declined. Choose an alternative option on the Transport page.', 'अनुरोध अस्वीकृत हुआ। वाहन पेज पर दूसरा विकल्प चुनें।')}</p>` : '';
  return `<aside class="guide ${g.minimized ? 'min' : ''}" aria-label="${t('guide.title')}" aria-live="polite">
    <div class="guide-head"><span class="guide-n">${step + 1}/${STEPS.length}</span><strong>${t('guide.title')}</strong>
      <button class="icon-btn sm" data-act="guide-min" aria-label="${g.minimized ? tx('Expand guide', 'गाइड खोलें') : tx('Minimise guide', 'गाइड छोटा करें')}">${icon(g.minimized ? 'plus' : 'x', 16)}</button></div>
    <div class="guide-body">
      <div class="guide-bar"><i style="width:${(step / STEPS.length) * 100}%"></i></div>
      <h3>${esc(st.title[L])}</h3><p>${esc(st.body[L])}</p>${hint}
      <div class="row between"><button class="btn btn-ghost btn-sm" data-act="guide-end">${t('guide.end')}</button>
      <button class="btn btn-primary btn-sm" data-act="guide-go" data-step="${step}">${t('guide.doIt')} ${icon('arrow', 14)}</button></div>
    </div></aside>`;
}

on('guide-go', (el) => STEPS[Number(el.dataset.step)].go());
on('guide-end', () => setGuide({ active: false }));
on('guide-min', () => setGuide({ minimized: !getGuide().minimized }));
on('start-guide-app', () => {
  setGuide({ active: true, startedAt: new Date().toISOString(), refId: undefined, passDownloaded: false, analyticsSeen: false, minimized: false });
  STEPS[0].go();
});

export function routeId(): string { return current().parts[1] ?? 'home'; }
