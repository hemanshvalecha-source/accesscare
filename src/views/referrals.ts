// Referral list, detail (role-aware actions), creation, printable summary.
import { t, tx, getLang } from '../i18n';
import { icon, on, toast, pageHead, empty, refChip, apChip, trChip, formData, confirmDialog, openModal, closeModal, demoTag } from '../ui/core';
import { refTimeline, slotPicker, personLine } from '../ui/widgets';
import {
  getDB, getSession, patient, hospital, worker, dept, referral, appointment, transport, provider, referralsForSession, can,
  saveReferral, submitReferral, startReview, acceptReferral, requestInfo, answerInfo, requestAppointment, confirmAppointment,
  reschedule, declineReschedule, cancelAppointment, completeVisit, scheduleFollowUp, registerPatient, caregiverScopes, ORDER,
} from '../store';
import { matchHospitals } from '../carelink';
import type { Referral } from '../types';
import { esc, fmtDate, fmtDateTime, fmtTime, download } from '../util';
import { navigate } from '../router';
import { printHtml } from './pass';

const L = () => getLang();
const deptName = (id: string) => (L() === 'hi' ? dept(id).hi : dept(id).name);

export function referralsList(): string {
  const s = getSession()!;
  const list = referralsForSession();
  const q = (new URLSearchParams(location.hash.split('?')[1] ?? '')).get('status') ?? '';
  const shown = q ? list.filter((r) => r.status === q) : list;
  return `${pageHead(t('nav.referrals'), s.role === 'worker' ? tx('Referrals you created, newest first.', 'आपके बनाए रेफ़रल, नए पहले।') : '', s.role === 'worker' ? `<a class="btn btn-primary" href="#/app/referral-new">${icon('plus', 18)} ${t('nav.newReferral')}</a>` : '')}
  <div class="filters reveal" role="group" aria-label="${tx('Filter by status', 'स्थिति से छाँटें')}">
    <a href="#/app/referrals" class="pill ${!q ? 'on' : ''}">${tx('All', 'सभी')} (${list.length})</a>
    ${ORDER.filter((st) => list.some((r) => r.status === st)).map((st) => `<a href="#/app/referrals?status=${st}" class="pill ${q === st ? 'on' : ''}">${t('st.' + st)} (${list.filter((r) => r.status === st).length})</a>`).join('')}
  </div>
  ${shown.length ? `<div class="table-wrap reveal"><table class="table">
    <thead><tr><th>${tx('Referral', 'रेफ़रल')}</th>${s.role !== 'patient' ? `<th>${t('role.patient')}</th>` : ''}<th>${tx('Department', 'विभाग')}</th><th>${t('role.hospital')}</th><th>${tx('Status', 'स्थिति')}</th><th>${tx('Updated', 'अपडेट')}</th><th><span class="sr-only">${t('btn.view')}</span></th></tr></thead>
    <tbody>${shown.map((r) => `<tr>
      <td><a href="#/app/referral/${r.id}" class="mono">${esc(r.id)}</a></td>
      ${s.role !== 'patient' ? `<td>${personLine(r.patientId)}</td>` : ''}
      <td>${esc(deptName(r.department))}</td><td>${esc(hospital(r.hospitalId).name)}</td><td>${refChip(r.status)}${r.infoRequest && !r.infoRequest.answered ? ` <span class="chip chip-amber">${tx('Info requested', 'जानकारी माँगी')}</span>` : ''}</td>
      <td class="muted">${esc(fmtDateTime(r.updatedAt, L()))}</td><td><a class="btn btn-ghost btn-sm" href="#/app/referral/${r.id}">${t('btn.view')}</a></td></tr>`).join('')}</tbody></table></div>`
    : empty(t('empty.referrals'), t('empty.referralsBody'), 'file', s.role === 'worker' ? `<a class="btn btn-primary" href="#/app/referral-new">${t('nav.newReferral')}</a>` : '')}`;
}

function canSee(r: Referral): boolean {
  const s = getSession()!;
  switch (s.role) {
    case 'patient': return r.patientId === s.actingAs;
    case 'caregiver': return caregiverScopes(s.actingAs, r.patientId).includes('referrals');
    case 'worker': return r.workerId === s.actingAs;
    case 'hospital': return r.hospitalId === s.actingAs;
    case 'admin': return true;
    default: return false;
  }
}

export function referralDetail(id: string): string {
  const r = referral(id);
  if (!r) return empty(tx('Referral not found', 'रेफ़रल नहीं मिला'), tx('It may have been removed by a demo reset.', 'डेमो रीसेट से हट गया हो सकता है।'), 'file', `<a class="btn btn-primary" href="#/app/home">${t('nav.home')}</a>`);
  if (!canSee(r)) return empty(tx('Access restricted', 'पहुँच सीमित'), tx('This referral is not shared with your role.', 'यह रेफ़रल आपकी भूमिका के साथ साझा नहीं है।'), 'lock');
  const s = getSession()!;
  const p = patient(r.patientId), h = hospital(r.hospitalId), w = worker(r.workerId);
  const ap = appointment(r.appointmentId);
  const tr = transport(r.transportId);
  const actions: string[] = [];
  const role = s.role;

  // ----- role-specific action panel -----
  if (role === 'worker') {
    if (r.status === 'draft') actions.push(`<a class="btn btn-ghost" href="#/app/referral-new?edit=${r.id}">${t('btn.edit')}</a><button class="btn btn-primary" data-act="ref-submit" data-id="${r.id}">${t('btn.submitReferral')}</button>`);
    if (r.infoRequest && !r.infoRequest.answered) actions.push(`<form data-form="ref-answer" data-id="${r.id}" class="card soft"><p><strong>${tx('Hospital asked', 'अस्पताल ने पूछा')}:</strong> ${esc(r.infoRequest.message)}</p><label class="field"><span>${tx('Your reply', 'आपका जवाब')}</span><textarea class="input" name="a" rows="2" required></textarea></label><button class="btn btn-primary btn-sm">${t('btn.submit')}</button></form>`);
  }
  if (role === 'hospital') {
    if (r.status === 'submitted') actions.push(`<button class="btn btn-ghost" data-act="ref-review" data-id="${r.id}">${tx('Start review', 'जाँच शुरू करें')}</button>`);
    if (['submitted', 'under_review'].includes(r.status)) actions.push(`<button class="btn btn-ghost" data-act="ref-info" data-id="${r.id}">${tx('Request more information', 'और जानकारी माँगें')}</button><button class="btn btn-primary" data-act="ref-accept" data-id="${r.id}">${icon('check', 18)} ${tx('Accept referral', 'रेफ़रल स्वीकार करें')}</button>`);
    if (ap?.status === 'requested') actions.push(`<button class="btn btn-primary" data-act="ap-confirm" data-id="${ap.id}">${icon('check', 18)} ${tx('Approve requested appointment', 'अनुरोधित अपॉइंटमेंट मंज़ूर करें')}</button>`);
    if (ap?.status === 'reschedule_requested') actions.push(`<span class="notice notice-amber tiny">${tx('Reschedule requested to', 'नया समय माँगा')}: ${esc(ap.proposed!.date)} ${esc(ap.proposed!.time)}</span><button class="btn btn-ghost" data-act="ap-resch-no" data-id="${ap.id}">${t('btn.decline')}</button><button class="btn btn-primary" data-act="ap-confirm" data-id="${ap.id}">${tx('Approve new time', 'नया समय मंज़ूर')}</button>`);
    if (ap?.status === 'confirmed') actions.push(`<button class="btn btn-primary" data-act="visit-complete" data-id="${r.id}">${icon('check', 18)} ${tx('Mark visit completed', 'मुलाक़ात पूरी दर्ज करें')}</button>`);
    if (r.status === 'visit_completed') actions.push(`<form class="card soft" data-form="followup" data-id="${r.id}"><h3>${tx('Follow-up instructions (from the treating clinician)', 'फ़ॉलो-अप निर्देश (इलाज करने वाले डॉक्टर से)')}</h3>
      <label class="field"><span>${tx('Instructions', 'निर्देश')}</span><textarea class="input" name="ins" rows="3" required></textarea></label>
      <label class="field"><span>${tx('Follow-up date (optional)', 'फ़ॉलो-अप तारीख़ (वैकल्पिक)')}</span><input class="input" type="date" name="date"></label>
      <button class="btn btn-primary btn-sm">${tx('Schedule follow-up', 'फ़ॉलो-अप तय करें')}</button></form>`);
  }
  if (['patient', 'worker', 'caregiver', 'hospital'].includes(role) && r.status === 'accepted' && (!ap || ['cancelled'].includes(ap.status))) {
    const hosp = role === 'hospital';
    if (hosp || can('appointment.request')) {
      actions.push(`<form data-form="ap-book" data-id="${r.id}" class="card soft book">
        <h3>${hosp ? tx('Schedule and confirm appointment', 'अपॉइंटमेंट तय और पक्की करें') : tx('Request an appointment', 'अपॉइंटमेंट का अनुरोध करें')}</h3>
        ${!hosp ? `<p class="tiny muted">${tx('Your request becomes confirmed only after the hospital approves it.', 'अस्पताल की मंज़ूरी के बाद ही अनुरोध पक्का होगा।')}</p>` : ''}
        ${slotPicker(r.hospitalId, r.department)}
        <button class="btn btn-primary">${hosp ? tx('Confirm appointment', 'अपॉइंटमेंट पक्की करें') : tx('Send request', 'अनुरोध भेजें')}</button></form>`);
    }
  }
  if (ap && ['confirmed', 'requested', 'reschedule_requested'].includes(ap.status) && (can('appointment.cancel') || can('appointment.request') || can('appointment.confirm'))) {
    actions.push(`<button class="btn btn-ghost" data-act="ap-resch" data-id="${ap.id}">${icon('calendar', 16)} ${t('btn.reschedule')}</button>`);
    if (can('appointment.cancel')) actions.push(`<button class="btn btn-danger-ghost" data-act="ap-cancel" data-id="${ap.id}">${t('btn.cancelAppt')}</button>`);
  }
  if (['patient', 'caregiver', 'worker'].includes(role) && ap?.status === 'confirmed' && (!tr || ['declined', 'cancelled'].includes(tr.status))) actions.push(`<a class="btn btn-primary" href="#/app/transport?r=${r.id}">${icon('bus', 18)} ${t('btn.requestTransport')}</a>`);
  if (['patient', 'caregiver'].includes(role) && tr && tr.status !== 'cancelled') actions.push(`<a class="btn btn-ghost" href="#/app/pass/${r.id}">${icon('ticket', 18)} ${t('btn.viewPass')}</a>`);
  if (['patient', 'caregiver'].includes(role)) actions.push(`<button class="btn btn-ghost" data-act="contact-worker">${icon('phone', 18)} ${tx('Contact coordinator', 'समन्वयक से संपर्क')}</button>`);

  const docs = r.documents.length ? `<ul class="docs">${r.documents.map((d) => `<li>${icon('file', 18)} <span>${esc(d.name)}<small>${esc(d.kind)} · ${(d.size / 1024).toFixed(0)} KB</small></span></li>`).join('')}</ul>` : `<p class="muted">${tx('No documents attached', 'कोई दस्तावेज़ नहीं')}</p>`;
  const showMedical = role !== 'transport';
  return `
  <a href="#/app/${role === 'hospital' ? 'home' : 'referrals'}" class="back">${icon('back', 16)} ${t('btn.back')}</a>
  ${pageHead(`${tx('Referral', 'रेफ़रल')} ${r.id}`, `${refChip(r.status)} ${demoTag()} <span class="muted">${tx('Created', 'बनाया')} ${esc(fmtDateTime(r.createdAt, L()))}</span>`,
    `<button class="btn btn-ghost" data-act="ref-print" data-id="${r.id}">${icon('print', 18)} ${t('btn.print')}</button><button class="btn btn-ghost" data-act="ref-download" data-id="${r.id}">${icon('download', 18)} ${t('btn.download')}</button>`)}
  <section class="card reveal">${refTimeline(r)}</section>
  ${actions.length ? `<section class="actions-bar reveal" aria-label="${tx('Actions', 'कार्य')}">${actions.join('')}</section>` : ''}
  <div class="grid g2">
    <section class="card reveal"><div class="card-head"><h2>${tx('Referral details', 'रेफ़रल विवरण')}</h2></div>
      <dl class="dl">
        <dt>${t('role.patient')}</dt><dd>${esc(p.name)} · ${p.age} · ${esc(p.village)}, ${esc(p.district)}</dd>
        <dt>${tx('Department (chosen by clinician)', 'विभाग (डॉक्टर द्वारा चुना)')}</dt><dd>${esc(deptName(r.department))}</dd>
        <dt>${t('role.hospital')}</dt><dd>${esc(h.name)}, ${esc(h.city)} <span class="chip chip-grey">${h.type === 'government' ? tx('Government', 'सरकारी') : tx('Private', 'निजी')}</span></dd>
        <dt>${t('role.worker')}</dt><dd>${esc(w.name)}, ${esc(w.centre)}</dd>
        ${showMedical ? `<dt>${tx('Referral note', 'रेफ़रल नोट')}</dt><dd>${esc(r.reason)}</dd>` : ''}
        <dt>${tx('Instructions', 'निर्देश')}</dt><dd>${esc(r.instructions)}</dd>
        <dt>${tx('Preparation', 'तैयारी')}</dt><dd>${esc(r.preparation)}</dd>
      </dl>
      <h3>${tx('Documents', 'दस्तावेज़')}</h3>${docs}
      ${r.followUp ? `<div class="notice notice-teal">${icon('info', 18)}<div><strong>${tx('Follow-up', 'फ़ॉलो-अप')}</strong><p>${esc(r.followUp.instructions)}${r.followUp.date ? ` · ${esc(fmtDate(r.followUp.date, L()))}` : ''}</p></div></div>` : ''}
    </section>
    <div class="stack">
      <section class="card reveal"><div class="card-head"><h2>${t('card.appointment')}</h2>${ap ? apChip(ap.status) : ''}</div>
        ${ap && ap.status !== 'cancelled' ? `<p class="big">${esc(fmtDate(ap.date, L(), { weekday: 'long', day: 'numeric', month: 'long' }))} · ${esc(fmtTime(ap.time, L()))}</p><p class="muted">${esc(ap.specialist)} · ${esc(deptName(ap.department))} · <span class="mono">${esc(ap.id)}</span></p>
          ${ap.status === 'confirmed' && ['patient', 'caregiver', 'worker', 'hospital'].includes(role) ? `<div class="row gap-s wrap"><button class="btn btn-ghost btn-sm" data-act="ap-print" data-id="${ap.id}">${icon('print', 16)} ${tx('Print confirmation', 'पुष्टि प्रिंट करें')}</button><a class="btn btn-ghost btn-sm" href="#/app/explorer/${ap.hospitalId}/${ap.department}">${icon('cube', 16)} ${tx('Explore hospital (3D)', 'अस्पताल देखें (3D)')}</a></div>` : ''}`
          : `<p class="muted">${r.status === 'accepted' ? tx('No active appointment. One can be requested now.', 'कोई सक्रिय अपॉइंटमेंट नहीं। अभी अनुरोध कर सकते हैं।') : tx('Appointment is offered after the hospital accepts.', 'अस्पताल की स्वीकृति के बाद अपॉइंटमेंट मिलती है।')}</p>`}
      </section>
      <section class="card reveal"><div class="card-head"><h2>${t('card.transport')}</h2>${tr ? trChip(tr.status) : ''}</div>
        ${tr && tr.status !== 'cancelled' ? `<p><strong>${esc(t('cat.' + tr.category))}</strong> · ${esc(provider(tr.providerId)?.name ?? tx('Unassigned', 'तय नहीं'))}</p><p class="muted">${t('q.leaveAt')} ${esc(fmtTime(tr.departure, L()))} · ${esc(tr.pickup)} · ${tr.distanceKm} km</p>${tr.status === 'declined' ? `<a class="btn btn-primary btn-sm" href="#/app/transport">${tx('Choose an alternative', 'दूसरा विकल्प चुनें')}</a>` : ''}`
          : `<p class="muted">${t('q.noHow')}</p>`}
      </section>
      <section class="card reveal"><div class="card-head"><h2>${tx('History', 'इतिहास')}</h2></div>
        <ul class="hist">${[...r.history].reverse().map((hh) => `<li><span class="hist-dot"></span><div><strong>${esc(t('st.' + hh.label) !== 'st.' + hh.label ? t('st.' + hh.label) : hh.label.replace(/_/g, ' '))}</strong><small>${esc(hh.by)} · ${esc(fmtDateTime(hh.at, L()))}</small>${hh.note ? `<p class="tiny">${esc(hh.note)}</p>` : ''}</div></li>`).join('')}</ul>
      </section>
    </div>
  </div>`;
}

// ----- handlers -----
on('ref-submit', (el) => { submitReferral(el.dataset.id!); toast(tx('Referral submitted to hospital', 'रेफ़रल अस्पताल को भेजा गया')); });
on('ref-review', (el) => { startReview(el.dataset.id!); toast(tx('Review started', 'जाँच शुरू')); });
on('ref-accept', (el) => { acceptReferral(el.dataset.id!); toast(tx('Referral accepted. Now schedule an appointment.', 'रेफ़रल स्वीकृत। अब अपॉइंटमेंट तय करें।')); });
on('ref-info', (el) => confirmDialog(tx('Request more information', 'और जानकारी माँगें'), tx('The health worker will be notified and can reply here.', 'स्वास्थ्य कार्यकर्ता को सूचना जाएगी और वे यहीं जवाब दे सकेंगे।'), t('btn.submit'), (v) => { requestInfo(el.dataset.id!, v ?? ''); toast(t('toast.saved')); }, { input: tx('What is needed?', 'क्या चाहिए?'), inputRequired: true }));
on('form:ref-answer', (f) => { answerInfo((f as HTMLElement).dataset.id!, formData(f as HTMLFormElement).a ?? ''); toast(tx('Reply sent to hospital', 'जवाब अस्पताल को भेजा')); });
on('form:ap-book', (f) => {
  const slotId = formData(f as HTMLFormElement).slot;
  if (!slotId) { toast(tx('Choose a slot first.', 'पहले समय चुनें।'), 'error'); return; }
  const hosp = getSession()!.role === 'hospital';
  requestAppointment((f as HTMLElement).dataset.id!, slotId, hosp);
  toast(hosp ? tx('Appointment confirmed. Patient and health worker notified.', 'अपॉइंटमेंट पक्की। मरीज़ और स्वास्थ्य कार्यकर्ता को सूचना गई।') : tx('Request sent. Waiting for hospital approval.', 'अनुरोध भेजा। अस्पताल की मंज़ूरी का इंतज़ार।'));
});
on('ap-confirm', (el) => { confirmAppointment(el.dataset.id!); toast(tx('Appointment confirmed', 'अपॉइंटमेंट पक्की')); });
on('ap-resch-no', (el) => { declineReschedule(el.dataset.id!); toast(tx('Original time kept', 'मूल समय रखा गया')); });
on('ap-resch', (el) => {
  const ap = appointment(el.dataset.id!)!;
  const hosp = getSession()!.role === 'hospital';
  const m = openModal(`<h2>${t('btn.reschedule')}</h2>
    <p class="muted">${tx('Current', 'मौजूदा')}: ${esc(fmtDate(ap.date, L()))} ${esc(fmtTime(ap.time, L()))}. ${transport(referral(ap.referralId)?.transportId) ? tx('CareLink will ask the transport provider to reconfirm.', 'CareLink वाहन सेवा से दोबारा पुष्टि माँगेगा।') : ''}</p>
    ${!hosp ? `<p class="tiny muted">${tx('The new time needs hospital approval. Your current time stays until then.', 'नए समय के लिए अस्पताल की मंज़ूरी चाहिए। तब तक मौजूदा समय रहेगा।')}</p>` : ''}
    <form data-form="ap-resch-go" data-id="${ap.id}">${slotPicker(ap.hospitalId, ap.department, 'slot', 10)}<button class="btn btn-primary">${hosp ? tx('Move appointment', 'अपॉइंटमेंट बदलें') : tx('Request new time', 'नया समय माँगें')}</button></form>`, { wide: true, label: t('btn.reschedule') });
  void m;
});
on('form:ap-resch-go', (f) => {
  const slotId = formData(f as HTMLFormElement).slot;
  if (!slotId) { toast(tx('Choose a slot first.', 'पहले समय चुनें।'), 'error'); return; }
  reschedule((f as HTMLElement).dataset.id!, slotId);
  closeModal();
  toast(getSession()!.role === 'hospital' ? tx('Appointment moved. Linked transport flagged for reconfirmation.', 'अपॉइंटमेंट बदली। जुड़ा वाहन दोबारा पुष्टि के लिए चिह्नित।') : tx('Reschedule requested', 'समय बदलने का अनुरोध भेजा'));
});
on('ap-cancel', (el) => confirmDialog(t('btn.cancelAppt'), tx('The linked transport will be cancelled and everyone involved will be notified. The referral stays accepted.', 'जुड़ा वाहन रद्द होगा और सबको सूचना जाएगी। रेफ़रल स्वीकृत रहेगा।'), t('btn.cancelAppt'), (v) => { cancelAppointment(el.dataset.id!, v ?? ''); toast(tx('Appointment cancelled', 'अपॉइंटमेंट रद्द')); }, { danger: true, input: tx('Reason (optional)', 'कारण (वैकल्पिक)') }));
on('visit-complete', (el) => confirmDialog(tx('Mark visit completed?', 'मुलाक़ात पूरी दर्ज करें?'), tx('The patient and health worker will be notified.', 'मरीज़ और स्वास्थ्य कार्यकर्ता को सूचना जाएगी।'), t('btn.confirm'), () => { completeVisit(el.dataset.id!); toast(t('toast.saved')); }));
on('form:followup', (f) => { const d = formData(f as HTMLFormElement); scheduleFollowUp((f as HTMLElement).dataset.id!, d.ins ?? '', d.date || undefined); toast(tx('Follow-up scheduled', 'फ़ॉलो-अप तय')); });

export function referralSummaryHtml(r: Referral): string {
  const p = patient(r.patientId), h = hospital(r.hospitalId), w = worker(r.workerId), ap = appointment(r.appointmentId);
  return `<div class="print-doc"><header><h1>AccessCare referral summary</h1><p><strong>${esc(r.id)}</strong> · ${esc(t('st.' + r.status))}</p><p class="demo-note">DEMONSTRATION DOCUMENT: fictional data, not valid for real care.</p></header>
    <table><tr><th>Patient</th><td>${esc(p.name)}, ${p.age} yrs, ${esc(p.village)}, ${esc(p.district)}</td></tr>
    <tr><th>Department</th><td>${esc(dept(r.department).name)}</td></tr><tr><th>Hospital</th><td>${esc(h.name)}, ${esc(h.city)}</td></tr>
    <tr><th>Referred by</th><td>${esc(w.name)}, ${esc(w.centre)}</td></tr><tr><th>Referral note</th><td>${esc(r.reason)}</td></tr>
    <tr><th>Instructions</th><td>${esc(r.instructions)}</td></tr><tr><th>Preparation</th><td>${esc(r.preparation)}</td></tr>
    <tr><th>Appointment</th><td>${ap && ap.status !== 'cancelled' ? `${esc(ap.date)} ${esc(ap.time)} (${esc(t('ap.' + ap.status))})` : 'Not yet scheduled'}</td></tr>
    <tr><th>Coordinator contact</th><td>${esc(w.phone)}</td></tr></table>
    <p class="small">AccessCare coordinates logistics only and does not provide diagnosis or treatment advice. Emergency: call 112.</p></div>`;
}
on('ref-print', (el) => printHtml(referralSummaryHtml(referral(el.dataset.id!)!)));
on('ref-download', (el) => {
  const r = referral(el.dataset.id!)!;
  download(`AccessCare-${r.id}-summary.html`, `<!doctype html><meta charset="utf-8"><title>${r.id}</title><style>${PRINT_CSS}</style>${referralSummaryHtml(r)}`, 'text/html');
});
on('ap-print', (el) => {
  const ap = appointment(el.dataset.id!)!; const h = hospital(ap.hospitalId); const p = patient(ap.patientId);
  printHtml(`<div class="print-doc"><header><h1>Appointment confirmation</h1><p><strong>${esc(ap.id)}</strong> · Referral ${esc(ap.referralId)}</p><p class="demo-note">DEMONSTRATION DOCUMENT: fictional data.</p></header>
    <table><tr><th>Patient</th><td>${esc(p.name)}</td></tr><tr><th>Hospital</th><td>${esc(h.name)}, ${esc(h.city)}</td></tr><tr><th>Department</th><td>${esc(dept(ap.department).name)}</td></tr>
    <tr><th>Specialist</th><td>${esc(ap.specialist)}</td></tr><tr><th>Date and time</th><td>${esc(fmtDate(ap.date, 'en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}, ${esc(fmtTime(ap.time))}</td></tr>
    <tr><th>Status</th><td>${esc(t('ap.' + ap.status))}</td></tr></table></div>`);
});

export const PRINT_CSS = `body{font-family:system-ui,sans-serif;color:#083B50;margin:24px}.print-doc{max-width:720px;margin:auto}h1{font-size:22px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #cfe3e0;padding:8px;text-align:left;vertical-align:top}th{width:30%;background:#E8F8F5}.demo-note{color:#a15c00;font-weight:600}.small{font-size:12px;color:#456}`;

// ---------------- new referral ----------------
let draftDocs: Referral['documents'] = [];
let preselect: string | undefined;
export function preselectPatient(id: string) { preselect = id; }

export function newReferral(): string {
  const s = getSession()!;
  const db = getDB();
  const editId = new URLSearchParams(location.hash.split('?')[1] ?? '').get('edit') ?? undefined;
  const ed = editId ? referral(editId) : undefined;
  const mine = db.patients.filter((p) => p.workerId === s.actingAs);
  draftDocs = ed ? [...ed.documents] : draftDocs;
  const selP = ed?.patientId ?? (preselect && mine.some((p) => p.id === preselect) ? preselect : mine[0]?.id);
  const selD = ed?.department ?? '';
  return `${pageHead(ed ? `${t('btn.edit')} ${ed.id}` : t('nav.newReferral'), tx('The department must come from the examining clinician. AccessCare suggests hospitals using logistics only.', 'विभाग जाँच करने वाले डॉक्टर से आना चाहिए। AccessCare केवल व्यवस्था के आधार पर अस्पताल सुझाता है।'))}
  <form class="ref-form" data-form="ref-new" ${ed ? `data-edit="${ed.id}"` : ''} novalidate>
    <section class="card reveal"><h2><span class="num">1</span> ${tx('Patient', 'मरीज़')}</h2>
      <div class="row gap wrap end">
        <label class="field grow"><span>${tx('Select a demo patient', 'डेमो मरीज़ चुनें')}</span>
          <select class="input" name="patientId" data-change="ref-recalc">${mine.map((p) => `<option value="${p.id}" ${p.id === selP ? 'selected' : ''}>${esc(p.name)} · ${esc(p.village)} · ${p.age}${p.needsWheelchair ? ' · ♿' : ''}</option>`).join('')}</select></label>
        <button type="button" class="btn btn-ghost" data-act="pt-register">${icon('plus', 16)} ${tx('Register fictional patient', 'काल्पनिक मरीज़ जोड़ें')}</button>
      </div>
    </section>
    <section class="card reveal"><h2><span class="num">2</span> ${tx('Department and instructions', 'विभाग और निर्देश')}</h2>
      <div class="grid g2 form-grid">
        <label class="field"><span>${tx('Recommended department (from clinician)', 'सुझाया गया विभाग (डॉक्टर से)')}</span>
          <select class="input" name="department" data-change="ref-recalc" required><option value="">${tx('Choose…', 'चुनें…')}</option>${db.departments.map((d) => `<option value="${d.id}" ${d.id === selD ? 'selected' : ''}>${esc(L() === 'hi' ? d.hi : d.name)}</option>`).join('')}</select></label>
        <label class="field"><span>${tx('Referral note (as written by clinician)', 'रेफ़रल नोट (डॉक्टर के अनुसार)')}</span><input class="input" name="reason" value="${esc(ed?.reason ?? '')}" placeholder="${tx('e.g. Medical officer requests specialist review', 'जैसे चिकित्सा अधिकारी विशेषज्ञ जाँच चाहते हैं')}" required></label>
        <label class="field"><span>${tx('Referral instructions', 'रेफ़रल निर्देश')}</span><textarea class="input" name="instructions" rows="3">${esc(ed?.instructions ?? 'Carry previous prescriptions and this referral ID. Bring one companion if possible.')}</textarea></label>
        <label class="field"><span>${tx('Preparation for the visit (for Journey Pass)', 'मुलाक़ात की तैयारी (यात्रा पास के लिए)')}</span><textarea class="input" name="preparation" rows="3">${esc(ed?.preparation ?? 'Carry ID card, previous reports and current medicines. Reach registration 30 minutes early.')}</textarea></label>
      </div>
      <p class="tiny muted">${icon('shield', 14)} ${tx('Use fictional details only. Do not enter real patient medical information in this demo.', 'केवल काल्पनिक जानकारी डालें। इस डेमो में असली चिकित्सा जानकारी न डालें।')}</p>
    </section>
    <section class="card reveal"><h2><span class="num">3</span> ${tx('Receiving hospital (CareLink suggestions)', 'प्राप्त करने वाला अस्पताल (CareLink सुझाव)')}</h2>
      <div id="hosp-suggest"></div>
    </section>
    <section class="card reveal"><h2><span class="num">4</span> ${tx('Sample documents', 'नमूना दस्तावेज़')}</h2>
      <div class="row gap wrap"><label class="btn btn-ghost file-btn">${icon('upload', 16)} ${tx('Attach file', 'फ़ाइल जोड़ें')}<input type="file" data-change="ref-file" multiple class="sr-only"></label>
      <button type="button" class="btn btn-ghost" data-act="ref-sample">${icon('file', 16)} ${tx('Attach sample referral slip', 'नमूना रेफ़रल पर्ची जोड़ें')}</button></div>
      <ul class="docs" id="doc-list"></ul>
      <p class="tiny muted">${tx('Demo: only the file name and size are recorded. File contents are never uploaded or stored.', 'डेमो: केवल फ़ाइल का नाम और आकार दर्ज होता है। सामग्री कभी अपलोड या सहेजी नहीं जाती।')}</p>
    </section>
    <div class="row gap sticky-actions">
      <button class="btn btn-ghost" name="mode" value="draft">${t('btn.saveDraft')}</button>
      <button class="btn btn-primary btn-lg" name="mode" value="submit">${icon('arrow', 18)} ${t('btn.submitReferral')}</button>
    </div>
  </form>`;
}

export function mountNewReferral(root: HTMLElement) {
  const ed = new URLSearchParams(location.hash.split('?')[1] ?? '').get('edit');
  recalc(root, ed ? referral(ed)?.hospitalId : undefined);
  renderDocs();
  const form = root.querySelector('form[data-form="ref-new"]');
  form?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button[name=mode]') as HTMLButtonElement | null;
    if (b) (form as HTMLFormElement).dataset.mode = b.value;
  });
}

function recalc(root: ParentNode = document, keep?: string) {
  const form = root.querySelector<HTMLFormElement>('form[data-form="ref-new"]');
  const box = root.querySelector<HTMLElement>('#hosp-suggest');
  if (!form || !box) return;
  const pid = (form.elements.namedItem('patientId') as HTMLSelectElement).value;
  const dep = (form.elements.namedItem('department') as HTMLSelectElement).value;
  const prev = keep ?? (form.querySelector<HTMLInputElement>('input[name=hospitalId]:checked')?.value);
  if (!dep) { box.innerHTML = `<p class="muted">${tx('Choose a department to see participating hospitals.', 'भाग लेने वाले अस्पताल देखने के लिए विभाग चुनें।')}</p>`; return; }
  const db = getDB();
  const matches = matchHospitals(dep, patient(pid), db.hospitals, db.slots);
  if (!matches.length) { box.innerHTML = `<p class="notice notice-amber">${tx('No participating demo hospital lists this department.', 'किसी डेमो अस्पताल में यह विभाग नहीं है।')}</p>`; return; }
  box.innerHTML = `<p class="tiny muted">${icon('info', 14)} ${tx('Ranked by distance, earliest open slot, slot availability, accessibility and transport options. Not a medical recommendation.', 'दूरी, सबसे जल्दी खाली समय, उपलब्धता, सुगमता और वाहन विकल्प के आधार पर। यह चिकित्सा सलाह नहीं है।')}</p>
  <div class="hosp-choices">${matches.map((m, i) => `<label class="hchoice ${i === 0 ? 'best' : ''}"><input type="radio" name="hospitalId" value="${m.hospital.id}" ${(prev ? prev === m.hospital.id : i === 0) ? 'checked' : ''} required>
    <span class="hc-body"><span class="row between"><strong>${esc(m.hospital.name)}</strong>${i === 0 ? `<span class="chip chip-teal">${icon('sparkle', 12)} ${tx('Best logistical match', 'सबसे सुविधाजनक')}</span>` : ''}</span>
    <small>${esc(m.hospital.city)} · ${m.hospital.type === 'government' ? tx('Government', 'सरकारी') : tx('Private', 'निजी')} · ${tx('next slot', 'अगला समय')} ${m.nextSlot ? esc(fmtDate(m.nextSlot.date, L(), { day: 'numeric', month: 'short' })) : '—'}</small>
    <span class="reasons">${m.reasons.map((x) => `<span>${esc(x)}</span>`).join('')}</span></span></label>`).join('')}</div>`;
}
on('change:ref-recalc', () => recalc());

function renderDocs() {
  const ul = document.getElementById('doc-list');
  if (!ul) return;
  ul.innerHTML = draftDocs.map((d, i) => `<li>${icon('file', 18)} <span>${esc(d.name)}<small>${esc(d.kind)} · ${(d.size / 1024).toFixed(0)} KB</small></span><button type="button" class="icon-btn sm" data-act="doc-rm" data-i="${i}" aria-label="${tx('Remove', 'हटाएँ')} ${esc(d.name)}">${icon('x', 14)}</button></li>`).join('');
}
on('change:ref-file', (el) => {
  const files = (el as HTMLInputElement).files;
  if (!files) return;
  for (const f of Array.from(files)) draftDocs.push({ name: f.name.slice(0, 80), size: f.size, kind: 'Attachment (name only, demo)' });
  (el as HTMLInputElement).value = '';
  renderDocs();
});
on('ref-sample', () => { draftDocs.push({ name: 'PHC-referral-slip-sample.pdf', size: 84211, kind: 'Referral slip (sample)' }); renderDocs(); });
on('doc-rm', (el) => { draftDocs.splice(Number(el.dataset.i), 1); renderDocs(); });

on('form:ref-new', (f) => {
  const form = f as HTMLFormElement;
  const d = formData(form);
  const mode = form.dataset.mode ?? 'submit';
  if (!d.department) { toast(tx('Choose a department.', 'विभाग चुनें।'), 'error'); return; }
  if (!d.reason?.trim()) { toast(tx('Add the clinician’s referral note.', 'डॉक्टर का रेफ़रल नोट जोड़ें।'), 'error'); (form.elements.namedItem('reason') as HTMLElement).focus(); return; }
  if (!d.hospitalId) { toast(tx('Choose a receiving hospital.', 'अस्पताल चुनें।'), 'error'); return; }
  const r = saveReferral({ patientId: d.patientId, department: d.department, hospitalId: d.hospitalId, reason: d.reason.trim(), instructions: d.instructions ?? '', preparation: d.preparation ?? '', documents: draftDocs }, mode === 'submit', form.dataset.edit);
  draftDocs = [];
  toast(mode === 'submit' ? tx(`Referral ${r.id} submitted to ${hospital(r.hospitalId).name}`, `रेफ़रल ${r.id} ${hospital(r.hospitalId).name} को भेजा गया`) : tx(`Draft ${r.id} saved`, `ड्राफ़्ट ${r.id} सहेजा`));
  navigate(`#/app/referral/${r.id}`);
});

on('pt-register', () => {
  openModal(`<h2>${tx('Register a fictional demo patient', 'काल्पनिक डेमो मरीज़ जोड़ें')}</h2>
  <p class="notice notice-amber tiny">${icon('shield', 16)} ${tx('Use made-up details only.', 'केवल काल्पनिक जानकारी डालें।')}</p>
  <form data-form="pt-new" class="grid g2 form-grid">
    <label class="field span2"><span>${t('auth.name')}</span><input class="input" name="name" required></label>
    <label class="field"><span>${tx('Age', 'आयु')}</span><input class="input" type="number" name="age" min="0" max="110" required></label>
    <label class="field"><span>${tx('Gender', 'लिंग')}</span><select class="input" name="gender"><option value="F">${tx('Female', 'महिला')}</option><option value="M">${tx('Male', 'पुरुष')}</option><option value="O">${tx('Other', 'अन्य')}</option></select></label>
    <label class="field"><span>${t('auth.village')}</span><input class="input" name="village" required></label>
    <label class="field"><span>${t('auth.lang')}</span><select class="input" name="language"><option value="hi">हिन्दी</option><option value="en">English</option></select></label>
    <label class="field"><span>${t('tf.companions')}</span><input class="input" type="number" name="companions" min="0" max="3" value="1"></label>
    <label class="check"><input type="checkbox" name="wc"> ${t('tf.wheelchair')}</label>
    <div class="span2"><button class="btn btn-primary">${t('btn.save')}</button></div>
  </form>`, { label: 'Register patient' });
});
on('form:pt-new', (f) => {
  const d = formData(f as HTMLFormElement);
  if (!d.name?.trim() || !d.village?.trim() || !d.age) { toast(t('err.fix'), 'error'); return; }
  const sel0 = document.querySelector<HTMLSelectElement>('select[name=patientId]');
  const p = registerPatient({ name: d.name, age: Number(d.age), gender: d.gender as 'F', village: d.village.trim(), district: 'Nirmalgarh', state: 'Demo State', language: d.language as 'hi', workerId: getSession()!.actingAs, needsWheelchair: d.wc === 'on', companionSeats: Number(d.companions) || 0 });
  closeModal();
  toast(tx(`${p.name} registered (demo)`, `${p.name} जोड़ा गया (डेमो)`));
  preselect = p.id;
  if (sel0) setTimeout(() => recalc(), 0);
});
