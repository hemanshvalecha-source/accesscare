// Patient dashboard, caregiver portal, caregiver permissions, help centre, profile.
import { t, tx, getLang } from '../i18n';
import { icon, on, toast, openModal, closeModal, pageHead, empty, refChip, apChip, trChip, formData } from '../ui/core';
import { refTimeline, routeViz } from '../ui/widgets';
import {
  getDB, getSession, patient, hospital, worker, dept, appointment, transport, isActive, myNotifications,
  setCaregiverScopes, addCaregiver, caregiverScopes, addReminder, toggleReminder, updatePatient, messageWorker,
} from '../store';
import type { CaregiverScope, Referral } from '../types';
import { esc, fmtDate, fmtTime, daysUntil, relTime, fromMin, toMin } from '../util';
import { speak } from '../a11y';

function greeting() {
  const h = new Date().getHours();
  return t(h < 12 ? 'greet.morning' : h < 17 ? 'greet.afternoon' : 'greet.evening');
}

export function activeReferral(pid: string): Referral | undefined {
  const list = getDB().referrals.filter((r) => r.patientId === pid && r.status !== 'draft').sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return list.find(isActive) ?? undefined;
}

function whenText(date: string) {
  const d = daysUntil(date);
  if (d === 0) return tx('Today', 'आज');
  if (d === 1) return tx('Tomorrow', 'कल');
  return tx(`In ${d} days`, `${d} दिन बाद`);
}

/** The three-question panel: where, when, how. Shared by patient and caregiver views. */
export function threeQuestions(r: Referral | undefined, allowTransport = true): string {
  const ap = appointment(r?.appointmentId);
  const tr = transport(r?.transportId);
  const h = r ? hospital(r.hospitalId) : undefined;
  const L = getLang();
  const live = tr && !['cancelled', 'declined'].includes(tr.status);
  const where = h ? `<strong class="q-main">${esc(h.name)}</strong><span>${esc(r ? (L === 'hi' ? dept(r.department).hi : dept(r.department).name) : '')} · ${esc(h.city)}</span>`
    : `<strong class="q-main muted">${t('q.noWhere')}</strong>`;
  const when = ap && ['confirmed', 'reschedule_requested'].includes(ap.status)
    ? `<strong class="q-main">${esc(fmtDate(ap.date, L, { weekday: 'long', day: 'numeric', month: 'long' }))}</strong><span>${t('q.arriveBy')} ${esc(fmtTime(fromMin(toMin(ap.time) - (tr?.bufferMin ?? 30)), L))} · ${tx('Appointment', 'अपॉइंटमेंट')} ${esc(fmtTime(ap.time, L))}</span><span class="chip chip-teal">${whenText(ap.date)}</span>`
    : ap?.status === 'requested' ? `<strong class="q-main">${esc(fmtDate(ap.date, L))}</strong><span>${apChip('requested')}</span>`
      : `<strong class="q-main muted">${t('q.noWhen')}</strong>`;
  const how = live
    ? `<strong class="q-main">${esc(t('cat.' + tr!.category))}</strong><span>${t('q.leaveAt')} <b>${esc(fmtTime(tr!.departure, L))}</b> · ${esc(tr!.pickup)}</span>${trChip(tr!.status)}`
    : tr?.status === 'declined' ? `<strong class="q-main">${t('tr.declined')}</strong><span>${esc(tr.declineReason ?? '')}</span><a class="btn btn-sm btn-primary" href="#/app/transport">${tx('See alternatives', 'विकल्प देखें')}</a>`
      : `<strong class="q-main muted">${t('q.noHow')}</strong>${ap?.status === 'confirmed' && allowTransport ? `<a class="btn btn-primary" href="#/app/transport">${icon('bus', 18)} ${t('btn.requestTransport')}</a>` : ''}`;
  return `<section class="three reveal" aria-label="${esc(tx('Your visit at a glance', 'आपकी मुलाक़ात एक नज़र में'))}" id="three-q">
    <article class="q q-where"><span class="q-ic">${icon('pin', 26)}</span><h2>${t('q.where')}</h2>${where}</article>
    <article class="q q-when"><span class="q-ic">${icon('calendar', 26)}</span><h2>${t('q.when')}</h2>${when}</article>
    <article class="q q-how"><span class="q-ic">${icon('bus', 26)}</span><h2>${t('q.how')}</h2>${how}</article>
    <button class="btn btn-ghost read-q" data-act="read-three">${icon('speaker', 18)} ${t('btn.readAloud')}</button>
  </section>`;
}

export function patientHome(): string {
  const s = getSession()!;
  const p = patient(s.actingAs);
  const db = getDB();
  const r = activeReferral(p.id);
  const w = worker(p.workerId);
  const ap = appointment(r?.appointmentId);
  const tr = transport(r?.transportId);
  const notes = myNotifications().slice(0, 4);
  const past = db.appointments.filter((a) => a.patientId === p.id && ['completed', 'cancelled'].includes(a.status)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  const cgs = db.caregivers.filter((c) => c.patientId === p.id && c.status === 'active');
  const L = getLang();
  return `
  ${pageHead(`${greeting()}, ${p.name.split(' ')[0]}`, `${esc(p.village)} · ${tx('Demo patient (fictional)', 'डेमो मरीज़ (काल्पनिक)')}`, `<a class="btn btn-ghost" href="#/app/profile">${icon('user', 18)} ${t('nav.profile')}</a>`)}
  ${threeQuestions(r)}
  <div class="quick reveal" role="group" aria-label="${t('card.quick')}">
    <a href="#/app/transport" class="qa">${icon('bus', 28)}<span>${t('btn.requestTransport')}</span></a>
    <a href="#/app/pass${r ? '/' + r.id : ''}" class="qa">${icon('ticket', 28)}<span>${t('btn.viewPass')}</span></a>
    <a href="#/app/referrals" class="qa">${icon('file', 28)}<span>${t('nav.referrals')}</span></a>
    ${ap && ap.status === 'confirmed' ? `<a href="#/app/explorer/${ap.hospitalId}/${ap.department}" class="qa qa-hi">${icon('cube', 28)}<span>${tx('Explore your hospital', 'अपना अस्पताल देखें')}</span></a>` : ''}
    <button data-act="contact-worker" class="qa">${icon('phone', 28)}<span>${t('btn.callWorker')}</span></button>
    <a href="#/app/help" class="qa">${icon('help', 28)}<span>${t('btn.help')}</span></a>
  </div>
  <div class="grid g-main">
    <div class="stack">
      <section class="card reveal">
        <div class="card-head"><h2>${t('card.journey')}</h2>${r ? `<a href="#/app/referral/${r.id}" class="link">${esc(r.id)} ${icon('arrow', 14)}</a>` : ''}</div>
        ${r ? refTimeline(r) : empty(t('empty.referrals'), t('empty.referralsBody'), 'file')}
      </section>
      ${r && tr && !['cancelled'].includes(tr.status) ? `<section class="card reveal adv"><div class="card-head"><h2>${t('card.transport')}</h2>${trChip(tr.status)}</div>${routeViz(p, hospital(r.hospitalId), tr)}</section>` : ''}
      <section class="card reveal adv">
        <div class="card-head"><h2>${t('card.history')}</h2></div>
        ${past.length ? `<ul class="list">${past.map((a) => `<li><span>${icon(a.status === 'completed' ? 'check' : 'x', 18)}</span><div><strong>${esc(hospital(a.hospitalId).name)}</strong><small>${esc(dept(a.department).name)} · ${esc(fmtDate(a.date, L))}</small></div>${apChip(a.status)}</li>`).join('')}</ul>` : `<p class="muted">${tx('No previous visits recorded.', 'कोई पिछली मुलाक़ात दर्ज नहीं।')}</p>`}
      </section>
    </div>
    <div class="stack">
      <section class="card reveal">
        <div class="card-head"><h2>${t('card.activeReferral')}</h2>${r ? refChip(r.status) : ''}</div>
        ${r ? `<p><strong>${esc(L === 'hi' ? dept(r.department).hi : dept(r.department).name)}</strong> · ${esc(hospital(r.hospitalId).name)}</p>
          ${ap ? `<p class="row gap-s">${icon('calendar', 16)} ${esc(fmtDate(ap.date, L))}, ${esc(fmtTime(ap.time, L))} ${apChip(ap.status)}</p>` : ''}
          <a class="btn btn-ghost btn-block" href="#/app/referral/${r.id}">${t('btn.view')}</a>` : `<p class="muted">${t('empty.referralsBody')}</p>`}
      </section>
      <section class="card reveal">
        <div class="card-head"><h2>${t('card.worker')}</h2></div>
        <div class="person-card"><span class="avatar lg">${esc(w.name[0])}</span><div><strong>${esc(w.name)}</strong><small>${esc(w.title)}</small><small>${esc(w.centre)}</small></div></div>
        <button class="btn btn-ghost btn-block" data-act="contact-worker">${icon('phone', 18)} ${t('btn.callWorker')}</button>
      </section>
      <section class="card reveal">
        <div class="card-head"><h2>${t('card.notifications')}</h2><a href="#/app/notifications" class="link">${tx('All', 'सभी')}</a></div>
        ${notes.length ? `<ul class="list notes">${notes.map((n) => `<li class="${n.read ? '' : 'unread'}"><span>${icon('bell', 16)}</span><div><strong>${esc(n.title)}</strong><small>${esc(relTime(n.at, L))}</small></div></li>`).join('')}</ul>` : `<p class="muted">${t('empty.notifications')}</p>`}
      </section>
      <section class="card reveal adv">
        <div class="card-head"><h2>${t('card.caregivers')}</h2><a href="#/app/caregivers" class="link">${tx('Manage', 'प्रबंधित करें')}</a></div>
        ${cgs.length ? `<ul class="list">${cgs.map((c) => `<li><span class="avatar sm">${esc(c.caregiverName[0])}</span><div><strong>${esc(c.caregiverName)}</strong><small>${esc(c.relation)} · ${c.scopes.length} ${tx('permissions', 'अनुमतियाँ')}</small></div></li>`).join('')}</ul>` : `<p class="muted">${tx('No caregivers have access.', 'किसी देखभालकर्ता को पहुँच नहीं।')}</p>`}
      </section>
      <section class="card reveal soft">
        <div class="card-head"><h2>${t('card.helpCentre')}</h2></div>
        <p>${tx('Step-by-step help, read aloud in Hindi or English.', 'हिन्दी या अंग्रेज़ी में पढ़कर सुनाई जाने वाली मदद।')}</p>
        <a class="btn btn-ghost btn-block" href="#/app/help">${icon('help', 18)} ${t('btn.help')}</a>
      </section>
    </div>
  </div>`;
}

on('read-three', () => {
  const el = document.getElementById('three-q');
  if (el) speak(Array.from(el.querySelectorAll('.q')).map((q) => (q as HTMLElement).innerText.replace(/\s+/g, ' ')).join('. '));
});

on('contact-worker', () => {
  const s = getSession()!;
  const pid = s.role === 'caregiver' ? (getDB().caregivers.find((c) => c.caregiverId === s.actingAs)?.patientId ?? 'p-sunita') : s.actingAs;
  const w = worker(patient(pid).workerId);
  openModal(`<h2>${t('btn.callWorker')}</h2>
    <div class="person-card"><span class="avatar lg">${esc(w.name[0])}</span><div><strong>${esc(w.name)}</strong><small>${esc(w.title)}, ${esc(w.centre)}</small><small>${esc(w.phone)}</small></div></div>
    <p class="notice notice-amber tiny">${icon('info', 16)} ${tx('Demo contact. This number is not real and calling or SMS is not connected in demo mode.', 'डेमो संपर्क। यह नंबर असली नहीं है; डेमो में कॉल या SMS नहीं जुड़ा है।')}</p>
    <form data-form="msg-worker"><label class="field"><span>${tx('Send an in-app message (demo)', 'ऐप में संदेश भेजें (डेमो)')}</span><textarea class="input" name="m" rows="3" required></textarea></label>
    <button class="btn btn-primary btn-block">${t('btn.submit')}</button></form>`, { label: t('btn.callWorker') });
});
on('form:msg-worker', (f) => {
  const m = formData(f as HTMLFormElement).m;
  if (!m?.trim()) { toast(t('err.required'), 'error'); return; }
  messageWorker(m);
  closeModal(); toast(tx('Message delivered in-app (demo).', 'संदेश ऐप में पहुँचा (डेमो)।'));
});

// ---------------- caregiver ----------------
const SCOPES: { id: CaregiverScope; en: string; hi: string }[] = [
  { id: 'appointments', en: 'Appointment coordination', hi: 'अपॉइंटमेंट समन्वय' },
  { id: 'transport', en: 'Travel arrangements', hi: 'यात्रा व्यवस्था' },
  { id: 'reminders', en: 'Reminder management', hi: 'रिमाइंडर प्रबंधन' },
  { id: 'referrals', en: 'Referral tracking', hi: 'रेफ़रल देखना' },
  { id: 'preparation', en: 'Visit preparation', hi: 'मुलाक़ात की तैयारी' },
];

export function caregiversView(): string {
  const s = getSession()!;
  const list = getDB().caregivers.filter((c) => c.patientId === s.actingAs);
  return `${pageHead(t('nav.caregivers'), tx('You decide what each family member or caregiver can see and do. You can change or revoke access at any time.', 'आप तय करते हैं कि हर देखभालकर्ता क्या देखे और करे। कभी भी बदलें या हटाएँ।'))}
  <div class="grid g2">
    ${list.map((c) => `<form class="card reveal" data-form="cg-scopes" data-id="${c.id}">
      <div class="card-head"><div class="person-card"><span class="avatar">${esc(c.caregiverName[0])}</span><div><strong>${esc(c.caregiverName)}</strong><small>${esc(c.relation)} · ${tx('since', 'से')} ${esc(fmtDate(c.grantedAt, getLang()))}</small></div></div>
      <span class="chip ${c.status === 'active' ? 'chip-teal' : 'chip-grey'}">${c.status === 'active' ? tx('Active', 'सक्रिय') : tx('Revoked', 'हटाया गया')}</span></div>
      <fieldset class="checks"><legend class="sr-only">${tx('Permissions', 'अनुमतियाँ')}</legend>
      ${SCOPES.map((sc) => `<label class="check"><input type="checkbox" name="scope" value="${sc.id}" ${c.scopes.includes(sc.id) ? 'checked' : ''} ${c.status !== 'active' ? 'disabled' : ''}> ${tx(sc.en, sc.hi)}</label>`).join('')}</fieldset>
      <div class="row between">${c.status === 'active' ? `<button type="button" class="btn btn-danger-ghost btn-sm" data-act="cg-revoke" data-id="${c.id}">${tx('Revoke access', 'पहुँच हटाएँ')}</button><button class="btn btn-primary btn-sm">${t('btn.save')}</button>` : `<button type="button" class="btn btn-primary btn-sm" data-act="cg-restore" data-id="${c.id}">${tx('Restore access', 'पहुँच लौटाएँ')}</button>`}</div>
    </form>`).join('')}
    <form class="card reveal dashed" data-form="cg-add">
      <h2>${tx('Add a caregiver', 'देखभालकर्ता जोड़ें')}</h2>
      <label class="field"><span>${t('auth.name')}</span><input class="input" name="name" required></label>
      <label class="field"><span>${tx('Relationship', 'संबंध')}</span><input class="input" name="relation" placeholder="${tx('e.g. Daughter', 'जैसे बेटी')}"></label>
      <fieldset class="checks"><legend>${tx('Allow them to help with', 'इनमें मदद की अनुमति')}</legend>${SCOPES.map((sc) => `<label class="check"><input type="checkbox" name="scope" value="${sc.id}" ${sc.id !== 'referrals' ? 'checked' : ''}> ${tx(sc.en, sc.hi)}</label>`).join('')}</fieldset>
      <p class="tiny muted">${tx('Demo: the caregiver would receive an invitation to verify their identity before seeing anything.', 'डेमो: देखभालकर्ता को कुछ देखने से पहले पहचान सत्यापित करने का निमंत्रण मिलेगा।')}</p>
      <button class="btn btn-primary">${tx('Grant access', 'पहुँच दें')}</button>
    </form>
  </div>`;
}
const scopesOf = (f: HTMLFormElement) => Array.from(f.querySelectorAll<HTMLInputElement>('input[name=scope]:checked')).map((i) => i.value as CaregiverScope);
on('form:cg-scopes', (f) => { setCaregiverScopes((f as HTMLElement).dataset.id!, scopesOf(f as HTMLFormElement), 'active'); toast(t('toast.saved')); });
on('cg-revoke', (el) => { const c = getDB().caregivers.find((x) => x.id === el.dataset.id)!; setCaregiverScopes(c.id, c.scopes, 'revoked'); toast(tx('Access revoked', 'पहुँच हटाई गई')); });
on('cg-restore', (el) => { const c = getDB().caregivers.find((x) => x.id === el.dataset.id)!; setCaregiverScopes(c.id, c.scopes, 'active'); toast(t('toast.saved')); });
on('form:cg-add', (f) => { const d = formData(f as HTMLFormElement); addCaregiver(d.name ?? '', d.relation ?? '', scopesOf(f as HTMLFormElement)); toast(t('toast.saved')); });

export function caregiverHome(): string {
  const s = getSession()!;
  const db = getDB();
  const links = db.caregivers.filter((c) => c.caregiverId === s.actingAs);
  const L = getLang();
  return `${pageHead(`${greeting()}, ${s.name}`, tx('Caregiver portal. You see only what each patient has allowed.', 'देखभालकर्ता पोर्टल। आप केवल वही देखते हैं जिसकी मरीज़ ने अनुमति दी है।'))}
  ${links.map((c) => {
    const p = patient(c.patientId);
    const active = c.status === 'active';
    const sc = active ? caregiverScopes(s.actingAs, p.id) : [];
    const r = activeReferral(p.id);
    const ap = appointment(r?.appointmentId);
    const tr = transport(r?.transportId);
    const rem = db.reminders.filter((x) => x.patientId === p.id).sort((a, b) => a.date.localeCompare(b.date));
    const lock = (what: string) => `<div class="locked">${icon('lock', 18)} ${tx(`${what}: not shared with you`, `${what}: आपके साथ साझा नहीं`)}</div>`;
    return `<section class="card reveal cg-patient">
      <div class="card-head"><div class="person-card"><span class="avatar lg">${esc(p.name[0])}</span><div><strong>${esc(p.name)}</strong><small>${esc(c.relation)} · ${esc(p.village)}</small></div></div>
        <div class="row gap-s wrap">${sc.map((x) => `<span class="chip chip-teal">${tx(SCOPES.find((y) => y.id === x)!.en, SCOPES.find((y) => y.id === x)!.hi)}</span>`).join('') || `<span class="chip chip-grey">${tx('No access', 'कोई पहुँच नहीं')}</span>`}</div></div>
      ${!active ? `<p class="notice notice-amber">${tx('The patient has revoked your access.', 'मरीज़ ने आपकी पहुँच हटा दी है।')}</p>` : `
      ${sc.includes('appointments') || sc.includes('transport') ? threeQuestions(r, sc.includes('transport')) : lock(tx('Appointments and travel', 'अपॉइंटमेंट और यात्रा'))}
      <div class="grid g2">
        <div>${sc.includes('referrals') && r ? `<h3>${t('card.journey')}</h3>${refTimeline(r, true)}` : sc.includes('referrals') ? `<p class="muted">${t('empty.referrals')}</p>` : lock(tx('Referral tracking', 'रेफ़रल'))}</div>
        <div>${sc.includes('preparation') && r ? `<h3>${tx('Visit preparation', 'मुलाक़ात की तैयारी')}</h3><p>${esc(r.preparation)}</p>${ap?.status === 'confirmed' ? `<a class="btn btn-ghost btn-sm" href="#/app/explorer/${ap.hospitalId}/${ap.department}">${icon('cube', 16)} ${tx('Explore the hospital', 'अस्पताल देखें')}</a>` : ''}` : sc.includes('preparation') ? '' : lock(tx('Visit preparation', 'तैयारी'))}</div>
      </div>
      ${sc.includes('transport') && ap?.status === 'confirmed' && (!tr || ['declined', 'cancelled'].includes(tr.status)) ? `<a class="btn btn-primary" href="#/app/transport?p=${p.id}">${icon('bus', 18)} ${t('btn.requestTransport')}</a>` : ''}
      ${sc.includes('transport') && r && tr && tr.status !== 'cancelled' ? `<a class="btn btn-ghost" href="#/app/pass/${r.id}">${icon('ticket', 18)} ${t('btn.viewPass')}</a>` : ''}
      ${sc.includes('reminders') ? `<div class="reminders"><h3>${tx('Reminders', 'रिमाइंडर')}</h3>
        <ul class="list">${rem.map((x) => `<li><label class="check"><input type="checkbox" data-change="rem" data-id="${x.id}" ${x.done ? 'checked' : ''}> <span class="${x.done ? 'strike' : ''}">${esc(x.text)}</span></label><small>${esc(fmtDate(x.date, L))}</small></li>`).join('') || `<li class="muted">${t('empty.generic')}</li>`}</ul>
        <form class="row gap-s wrap" data-form="rem-add" data-pid="${p.id}"><input class="input" name="text" placeholder="${tx('Reminder', 'रिमाइंडर')}" aria-label="${tx('Reminder', 'रिमाइंडर')}" required><input class="input" type="date" name="date" aria-label="${tx('Date', 'तारीख़')}" required><button class="btn btn-primary btn-sm">${icon('plus', 16)} ${tx('Add', 'जोड़ें')}</button></form></div>` : lock(tx('Reminders', 'रिमाइंडर'))}
      `}
    </section>`;
  }).join('') || empty(tx('No one has shared access with you', 'किसी ने आपके साथ पहुँच साझा नहीं की'), tx('A patient must grant permission before you can help.', 'मदद से पहले मरीज़ की अनुमति ज़रूरी है।'), 'users')}`;
}
on('change:rem', (el) => toggleReminder(el.dataset.id!));
on('form:rem-add', (f) => { const d = formData(f as HTMLFormElement); addReminder((f as HTMLElement).dataset.pid!, d.text ?? '', d.date ?? ''); toast(t('toast.saved')); });

// ---------------- help ----------------
export function helpView(): string {
  const topics = [
    ['pin', tx('What happens after I am referred?', 'रेफ़र होने के बाद क्या होता है?'), tx('Your health worker sends the referral to a hospital. The hospital checks it and gives you a date and time. You will see it on your home screen.', 'आपकी स्वास्थ्य कार्यकर्ता रेफ़रल अस्पताल भेजती हैं। अस्पताल जाँच कर तारीख़ और समय देता है। यह आपकी होम स्क्रीन पर दिखेगा।')],
    ['bus', tx('How do I ask for a ride?', 'गाड़ी कैसे माँगूँ?'), tx('When your appointment is confirmed, press “Request transport”. Choose the vehicle type and how many people come with you. The provider will confirm.', 'अपॉइंटमेंट पक्की होने पर “वाहन का अनुरोध करें” दबाएँ। वाहन का प्रकार और साथ आने वालों की संख्या चुनें। वाहन सेवा पुष्टि करेगी।')],
    ['ticket', tx('What is the Journey Pass?', 'यात्रा पास क्या है?'), tx('One page with where, when and how. Print it or save it. It works without internet. Show it at the hospital help desk.', 'एक पन्ना जिसमें कहाँ, कब और कैसे लिखा है। छापें या सहेजें। बिना इंटरनेट चलता है। अस्पताल की हेल्प डेस्क पर दिखाएँ।')],
    ['calendar', tx('I cannot go on that day', 'मैं उस दिन नहीं जा सकता/सकती'), tx('Open Appointments and press “Reschedule” or “Cancel”. Your transport will be updated automatically.', 'अपॉइंटमेंट खोलें और “समय बदलें” या “रद्द करें” दबाएँ। आपका वाहन अपने-आप अपडेट होगा।')],
    ['users', tx('Can my family help me?', 'क्या मेरा परिवार मदद कर सकता है?'), tx('Yes. Open “Caregivers” and choose what they are allowed to help with.', 'हाँ। “देखभालकर्ता” खोलें और चुनें कि वे किसमें मदद कर सकते हैं।')],
    ['alert', t('emergencyTitle'), t('emergencyBody')],
  ];
  return `${pageHead(t('card.helpCentre'), tx('Tap a question. Press the speaker to hear the answer.', 'प्रश्न पर टैप करें। जवाब सुनने के लिए स्पीकर दबाएँ।'))}
  <div class="help-grid">${topics.map(([ic, q, a], i) => `<details class="help reveal" ${i === 0 ? 'open' : ''}><summary><span class="help-ic">${icon(ic, 26)}</span>${q}</summary>
    <p>${a}</p><button class="btn btn-ghost btn-sm" data-act="speak" data-text="${esc(q + '. ' + a)}">${icon('speaker', 16)} ${t('btn.readAloud')}</button></details>`).join('')}</div>
  <section class="card reveal"><h2>${tx('Still need help?', 'अब भी मदद चाहिए?')}</h2><p>${tx('Your health worker can do any of these steps for you.', 'आपकी स्वास्थ्य कार्यकर्ता ये सब आपके लिए कर सकती हैं।')}</p>
  ${getSession()!.role === 'patient' || getSession()!.role === 'caregiver' ? `<button class="btn btn-primary" data-act="contact-worker">${icon('phone', 18)} ${t('btn.callWorker')}</button>` : ''}</section>`;
}
on('speak', (el) => speak(el.dataset.text ?? ''));

// ---------------- profile ----------------
export function profileView(): string {
  const s = getSession()!;
  if (s.role !== 'patient') {
    return `${pageHead(t('nav.profile'))}<section class="card"><p><strong>${esc(s.name)}</strong></p><p class="muted">${t('role.' + s.role)} · ${tx('Demo account. Profile details for staff accounts are managed by the administrator.', 'डेमो खाता। स्टाफ़ खातों का विवरण प्रशासक संभालते हैं।')}</p></section>`;
  }
  const p = patient(s.actingAs);
  return `${pageHead(t('nav.profile'), tx('Demo profile. Only the details needed to coordinate travel are collected.', 'डेमो प्रोफ़ाइल। केवल यात्रा समन्वय के लिए ज़रूरी जानकारी ली जाती है।'))}
  <form class="card grid g2 form-grid reveal" data-form="profile">
    <label class="field span2"><span>${t('auth.name')}</span><input class="input" name="name" value="${esc(p.name)}" required></label>
    <label class="field"><span>${t('auth.village')}</span><input class="input" name="village" value="${esc(p.village)}" required></label>
    <label class="field"><span>${t('auth.district')}</span><input class="input" name="district" value="${esc(p.district)}" required></label>
    <label class="field"><span>${t('auth.lang')}</span><select class="input" name="language"><option value="hi" ${p.language === 'hi' ? 'selected' : ''}>हिन्दी</option><option value="en" ${p.language === 'en' ? 'selected' : ''}>English</option></select></label>
    <label class="field"><span>${t('tf.companions')}</span><input class="input" type="number" min="0" max="3" name="companionSeats" value="${p.companionSeats}"></label>
    <label class="check span2"><input type="checkbox" name="needsWheelchair" ${p.needsWheelchair ? 'checked' : ''}> ${t('tf.wheelchair')}</label>
    <p class="span2 tiny muted">${tx('Mobile', 'मोबाइल')}: ${esc(p.phone)} · ${tx('Health worker', 'स्वास्थ्य कार्यकर्ता')}: ${esc(worker(p.workerId).name)}</p>
    <div class="span2"><button class="btn btn-primary">${t('btn.save')}</button></div>
  </form>`;
}
on('form:profile', (f) => {
  const d = formData(f as HTMLFormElement);
  if (!d.name?.trim() || !d.village?.trim()) { toast(t('err.fix'), 'error'); return; }
  const s = getSession()!;
  updatePatient(s.actingAs, { name: d.name.trim(), village: d.village.trim(), district: d.district.trim(), language: d.language as 'en' | 'hi', companionSeats: Math.max(0, Math.min(3, Number(d.companionSeats) || 0)), needsWheelchair: d.needsWheelchair === 'on' });
  toast(t('toast.saved'));
});

