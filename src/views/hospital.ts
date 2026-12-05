// Hospital dashboard: referral queue, appointments, availability, arrivals. Also shared appointment list.
import { t, tx, getLang } from '../i18n';
import { icon, on, toast, pageHead, empty, refChip, apChip, trChip, formData, demoTag } from '../ui/core';
import { personLine } from '../ui/widgets';
import { getDB, getSession, patient, hospital, dept, referral, transport, addSlot, toggleSlot, caregiverScopes } from '../store';
import type { Appointment } from '../types';
import { esc, fmtDate, fmtTime, relTime, today, daysUntil, addDays, ymd } from '../util';

const L = () => getLang();
const dn = (id: string) => (L() === 'hi' ? dept(id).hi : dept(id).name);

export function hospitalHome(): string {
  const s = getSession()!;
  const h = hospital(s.actingAs);
  const db = getDB();
  const mine = db.referrals.filter((r) => r.hospitalId === h.id && r.status !== 'draft');
  const incoming = mine.filter((r) => ['submitted', 'under_review'].includes(r.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const toSchedule = mine.filter((r) => r.status === 'accepted');
  const apReq = db.appointments.filter((a) => a.hospitalId === h.id && ['requested', 'reschedule_requested'].includes(a.status));
  const arrivals = db.appointments.filter((a) => a.hospitalId === h.id && a.status === 'confirmed' && a.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const followUps = mine.filter((r) => r.status === 'visit_completed');
  const row = (r: typeof mine[0], extra = '') => `<a class="req" href="#/app/referral/${r.id}"><span class="req-ic">${icon('file', 20)}</span>
    <span class="req-main"><strong>${esc(patient(r.patientId).name)} · ${esc(dn(r.department))}</strong><small class="mono">${esc(r.id)}</small><small>${tx('from', 'से')} ${esc(patient(r.patientId).village)} · ${esc(relTime(r.createdAt, L()))}${r.infoRequest ? (r.infoRequest.answered ? ` · <b>${tx('info provided', 'जानकारी मिली')}</b>` : ` · ${tx('waiting for info', 'जानकारी का इंतज़ार')}`) : ''}</small></span>${refChip(r.status)}${extra}</a>`;
  return `${pageHead(h.name, `${esc(h.city)} · ${h.type === 'government' ? tx('Government', 'सरकारी') : tx('Private', 'निजी')} ${tx('hospital desk', 'अस्पताल डेस्क')} ${demoTag()}`, `<a class="btn btn-ghost" href="#/app/availability">${icon('clock', 18)} ${t('nav.availability')}</a>`)}
  <div class="kpis reveal">
    <a class="kpi" href="#incoming"><small>${tx('Incoming referrals', 'आने वाले रेफ़रल')}</small><strong>${incoming.length}</strong></a>
    <a class="kpi" href="#to-schedule"><small>${tx('Accepted, to schedule', 'स्वीकृत, समय देना है')}</small><strong>${toSchedule.length}</strong></a>
    <a class="kpi" href="#/app/appointments"><small>${tx('Appointment requests', 'अपॉइंटमेंट अनुरोध')}</small><strong>${apReq.length}</strong></a>
    <a class="kpi" href="#/app/arrivals"><small>${tx('Upcoming rural arrivals', 'आने वाले ग्रामीण मरीज़')}</small><strong>${arrivals.length}</strong></a>
  </div>
  <div class="grid g2">
    <section class="card reveal" id="incoming"><div class="card-head"><h2>${icon('inbox', 20)} ${tx('Incoming referral queue', 'आने वाले रेफ़रल की कतार')}</h2></div>
      ${incoming.length ? incoming.map((r) => row(r)).join('') : empty(tx('Queue is clear', 'कतार खाली है'), tx('New referrals from health workers appear here.', 'स्वास्थ्य कार्यकर्ताओं के नए रेफ़रल यहाँ दिखेंगे।'), 'inbox')}</section>
    <div class="stack">
      <section class="card reveal" id="to-schedule"><div class="card-head"><h2>${icon('calendar', 20)} ${tx('Accepted: schedule appointment', 'स्वीकृत: अपॉइंटमेंट तय करें')}</h2></div>
        ${toSchedule.length ? toSchedule.map((r) => row(r)).join('') : `<p class="muted">${t('empty.generic')}</p>`}</section>
      <section class="card reveal"><div class="card-head"><h2>${tx('Appointment and reschedule requests', 'अपॉइंटमेंट और समय बदलने के अनुरोध')}</h2></div>
        ${apReq.length ? apReq.map((a) => `<a class="req" href="#/app/referral/${a.referralId}"><span class="req-ic">${icon('calendar', 20)}</span><span class="req-main"><strong>${esc(patient(a.patientId).name)}</strong><small>${a.status === 'reschedule_requested' ? `${esc(a.date)} ${esc(a.time)} → ${esc(a.proposed!.date)} ${esc(a.proposed!.time)}` : `${esc(a.date)} ${esc(a.time)}`}</small></span>${apChip(a.status)}</a>`).join('') : `<p class="muted">${t('empty.generic')}</p>`}</section>
      <section class="card reveal"><div class="card-head"><h2>${tx('Visits awaiting follow-up instructions', 'फ़ॉलो-अप निर्देश बाकी')}</h2></div>
        ${followUps.length ? followUps.map((r) => row(r)).join('') : `<p class="muted">${t('empty.generic')}</p>`}</section>
    </div>
  </div>`;
}

export function appointmentsView(): string {
  const s = getSession()!;
  const db = getDB();
  let list: Appointment[] = [];
  if (s.role === 'hospital') list = db.appointments.filter((a) => a.hospitalId === s.actingAs);
  else if (s.role === 'patient') list = db.appointments.filter((a) => a.patientId === s.actingAs);
  else if (s.role === 'worker') { const pids = db.patients.filter((p) => p.workerId === s.actingAs).map((p) => p.id); list = db.appointments.filter((a) => pids.includes(a.patientId)); }
  else if (s.role === 'caregiver') list = db.appointments.filter((a) => caregiverScopes(s.actingAs, a.patientId).includes('appointments'));
  const up = list.filter((a) => ['requested', 'confirmed', 'reschedule_requested'].includes(a.status)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = list.filter((a) => !up.includes(a)).sort((a, b) => b.date.localeCompare(a.date));
  const card = (a: Appointment) => {
    const r = referral(a.referralId); const tr = transport(r?.transportId);
    return `<article class="appt reveal ${a.status}"><div class="appt-date"><span>${esc(fmtDate(a.date, L(), { month: 'short' }))}</span><strong>${esc(fmtDate(a.date, L(), { day: 'numeric' }))}</strong><span>${esc(fmtTime(a.time, L()))}</span></div>
      <div class="appt-main"><strong>${s.role === 'hospital' || s.role === 'worker' ? esc(patient(a.patientId).name) + ' · ' : ''}${esc(dn(a.department))}</strong>
        <small>${esc(hospital(a.hospitalId).name)} · ${esc(a.specialist)}</small>
        <span class="row gap-s wrap">${apChip(a.status)}${tr && tr.status !== 'cancelled' ? trChip(tr.status) : ''}${a.status === 'confirmed' && daysUntil(a.date) <= 2 ? `<span class="chip chip-violet">${tx('Soon', 'जल्द')}</span>` : ''}</span>
        ${a.proposed ? `<small>${tx('Proposed', 'प्रस्तावित')}: ${esc(a.proposed.date)} ${esc(a.proposed.time)}</small>` : ''}</div>
      <a class="btn btn-ghost btn-sm" href="#/app/referral/${a.referralId}">${t('btn.view')}</a></article>`;
  };
  return `${pageHead(t('nav.appointments'), tx('Appointments become confirmed only after hospital approval. Duplicate and same-day conflicting bookings are blocked.', 'अपॉइंटमेंट अस्पताल की मंज़ूरी के बाद ही पक्की होती है। दोहरी और एक ही दिन की टकराती बुकिंग रोकी जाती है।'))}
  <h2 class="h-sec">${tx('Upcoming and pending', 'आने वाली और बाकी')}</h2>
  ${up.length ? `<div class="appts">${up.map(card).join('')}</div>` : empty(tx('No upcoming appointments', 'कोई आने वाली अपॉइंटमेंट नहीं'), tx('Appointments appear once a referral is accepted and scheduled.', 'रेफ़रल स्वीकृत और तय होने पर अपॉइंटमेंट दिखेंगी।'), 'calendar')}
  <h2 class="h-sec">${tx('History', 'इतिहास')}</h2>
  ${past.length ? `<div class="appts">${past.slice(0, 20).map(card).join('')}</div>` : `<p class="muted">${t('empty.generic')}</p>`}`;
}

let availDept = '';
export function availabilityView(): string {
  const h = hospital(getSession()!.actingAs);
  if (!availDept || !h.departments.includes(availDept)) availDept = h.departments[0];
  const db = getDB();
  const days = Array.from({ length: 14 }, (_, i) => ymd(addDays(new Date(), i + 1)));
  const slots = db.slots.filter((s) => s.hospitalId === h.id && s.department === availDept);
  const times = [...new Set(slots.map((s) => s.time))].sort();
  return `${pageHead(t('nav.availability'), tx('Specialist sessions for the next two weeks. Click a session to open or close it.', 'अगले दो सप्ताह के विशेषज्ञ सत्र। खोलने या बंद करने के लिए सत्र पर क्लिक करें।'))}
  <div class="filters reveal">${h.departments.map((d) => `<button class="pill ${d === availDept ? 'on' : ''}" data-act="avail-dept" data-d="${d}">${esc(dn(d))}</button>`).join('')}</div>
  <section class="card reveal"><div class="table-wrap"><table class="table avail">
    <thead><tr><th>${tx('Time', 'समय')}</th>${days.map((d) => `<th>${esc(fmtDate(d, L(), { weekday: 'short', day: 'numeric' }))}</th>`).join('')}</tr></thead>
    <tbody>${times.map((tm) => `<tr><th>${esc(fmtTime(tm, L()))}</th>${days.map((d) => { const s = slots.find((x) => x.date === d && x.time === tm); return `<td>${s ? `<button class="slotcell ${s.open ? (s.booked >= s.capacity ? 'full' : 'open') : 'closed'}" data-act="slot-toggle" data-id="${s.id}" aria-label="${esc(d)} ${esc(tm)}: ${s.booked}/${s.capacity} ${s.open ? tx('open', 'खुला') : tx('closed', 'बंद')}">${s.booked}/${s.capacity}</button>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="legend tiny"><i class="lgd open"></i>${tx('Open', 'खुला')} <i class="lgd full"></i>${tx('Full', 'भरा')} <i class="lgd closed"></i>${tx('Closed', 'बंद')} · ${tx('booked/capacity', 'बुक/क्षमता')}</p></section>
  <form class="card reveal" data-form="slot-add"><h2>${tx('Add a specialist session', 'विशेषज्ञ सत्र जोड़ें')}</h2>
    <div class="grid g4 form-grid">
      <label class="field"><span>${tx('Date', 'तारीख़')}</span><input class="input" type="date" name="date" min="${ymd(addDays(new Date(), 1))}" required></label>
      <label class="field"><span>${tx('Time', 'समय')}</span><input class="input" type="time" name="time" value="10:00" required></label>
      <label class="field"><span>${tx('Capacity', 'क्षमता')}</span><input class="input" type="number" name="cap" min="1" max="20" value="3"></label>
      <label class="field"><span>${tx('Specialist', 'विशेषज्ञ')}</span><select class="input" name="spec">${(h.specialists[availDept] ?? ['Specialist']).map((x) => `<option>${esc(x)}</option>`).join('')}</select></label>
    </div><button class="btn btn-primary">${icon('plus', 16)} ${tx('Add session', 'सत्र जोड़ें')} · ${esc(dn(availDept))}</button></form>`;
}
on('avail-dept', (el) => { availDept = el.dataset.d!; location.hash = '#/app/availability?d=' + availDept; });
on('slot-toggle', (el) => { toggleSlot(el.dataset.id!); });
on('form:slot-add', (f) => { const d = formData(f as HTMLFormElement); addSlot(getSession()!.actingAs, availDept, d.date, d.time, Number(d.cap) || 1, d.spec); toast(tx('Session added', 'सत्र जोड़ा गया')); });

export function arrivalsView(): string {
  const h = hospital(getSession()!.actingAs);
  const db = getDB();
  const list = db.appointments.filter((a) => a.hospitalId === h.id && a.status === 'confirmed').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const byDate = new Map<string, Appointment[]>();
  for (const a of list) { if (!byDate.has(a.date)) byDate.set(a.date, []); byDate.get(a.date)!.push(a); }
  return `${pageHead(t('nav.arrivals'), tx('Rural patients arriving with coordinated transport. Use this to prepare the help desk.', 'समन्वित वाहन से आने वाले ग्रामीण मरीज़। हेल्प डेस्क की तैयारी के लिए उपयोग करें।'))}
  ${byDate.size ? [...byDate.entries()].map(([d, as]) => `<section class="card reveal"><div class="card-head"><h2>${esc(fmtDate(d, L(), { weekday: 'long', day: 'numeric', month: 'long' }))}</h2><span class="chip chip-teal">${as.length}</span></div>
    <div class="table-wrap"><table class="table"><thead><tr><th>${tx('Time', 'समय')}</th><th>${t('role.patient')}</th><th>${tx('Department', 'विभाग')}</th><th>${t('card.transport')}</th><th>${tx('Needs', 'ज़रूरतें')}</th><th></th></tr></thead>
    <tbody>${as.map((a) => { const r = referral(a.referralId)!; const tr = transport(r.transportId); const p = patient(a.patientId); return `<tr><td>${esc(fmtTime(a.time, L()))}</td><td>${personLine(p.id)}</td><td>${esc(dn(a.department))}</td><td>${tr && tr.status !== 'cancelled' ? `${trChip(tr.status)} <small class="muted">${esc(t('cat.' + tr.category))}</small>` : `<span class="chip chip-grey">${tx('Own arrangement', 'स्वयं व्यवस्था')}</span>`}</td><td>${p.needsWheelchair ? `♿ ${tx('Wheelchair at entrance', 'प्रवेश पर व्हीलचेयर')}` : ''} ${p.language === 'hi' ? tx('Hindi', 'हिन्दी') : ''}</td><td><a class="btn btn-ghost btn-sm" href="#/app/referral/${r.id}">${tx('Open', 'खोलें')}</a></td></tr>`; }).join('')}</tbody></table></div></section>`).join('')
    : empty(tx('No confirmed arrivals', 'कोई पक्का आगमन नहीं'), tx('Confirmed appointments appear here by day.', 'पक्की अपॉइंटमेंट दिन के अनुसार यहाँ दिखेंगी।'), 'users')}`;
}
