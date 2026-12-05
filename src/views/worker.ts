// Healthcare worker dashboard, patient directory, follow-up tasks, activity history.
import { t, tx, getLang } from '../i18n';
import { icon, on, pageHead, empty, refChip, demoTag } from '../ui/core';
import { getDB, getSession, patient, hospital, dept, referral, appointment, transport, worker, isActive } from '../store';
import type { Patient } from '../types';
import { esc, fmtDate, fmtTime, relTime, fmtDateTime, today, download } from '../util';
import { printHtml } from './pass';
import { PRINT_CSS, preselectPatient } from './referrals';

const L = () => getLang();

interface Need { p: Patient; reason: string; tone: string; href: string }

function needs(wid: string): Need[] {
  const db = getDB();
  const out: Need[] = [];
  for (const r of db.referrals.filter((x) => x.workerId === wid && isActive(x))) {
    const p = patient(r.patientId);
    const ap = appointment(r.appointmentId);
    const tr = transport(r.transportId);
    if (r.infoRequest && !r.infoRequest.answered) out.push({ p, reason: tx('Hospital asked for more information', 'अस्पताल ने और जानकारी माँगी'), tone: 'amber', href: `#/app/referral/${r.id}` });
    if (tr?.status === 'declined') out.push({ p, reason: tx('Transport declined: choose alternative', 'वाहन अस्वीकृत: विकल्प चुनें'), tone: 'red', href: '#/app/transport' });
    if (tr?.status === 'needs_reconfirmation') out.push({ p, reason: tx('Transport awaiting reconfirmation', 'वाहन की दोबारा पुष्टि बाकी'), tone: 'amber', href: '#/app/transport' });
    if (ap?.status === 'confirmed' && !tr) out.push({ p, reason: tx('Appointment confirmed, no transport', 'अपॉइंटमेंट पक्की, वाहन नहीं'), tone: 'amber', href: `#/app/transport?r=${r.id}` });
    if (r.status === 'accepted' && !ap) out.push({ p, reason: tx('Accepted: appointment not yet booked', 'स्वीकृत: अपॉइंटमेंट अभी नहीं'), tone: 'navy', href: `#/app/referral/${r.id}` });
    if (r.status === 'draft') out.push({ p, reason: tx('Draft referral not submitted', 'ड्राफ़्ट रेफ़रल भेजा नहीं'), tone: 'grey', href: `#/app/referral/${r.id}` });
  }
  return out;
}

export function workerHome(): string {
  const s = getSession()!;
  const w = worker(s.actingAs);
  const db = getDB();
  const refs = db.referrals.filter((r) => r.workerId === w.id);
  const active = refs.filter(isActive);
  const pendingHosp = refs.filter((r) => ['submitted', 'under_review'].includes(r.status));
  const pids = db.patients.filter((p) => p.workerId === w.id).map((p) => p.id);
  const upcoming = db.appointments.filter((a) => pids.includes(a.patientId) && ['confirmed', 'requested', 'reschedule_requested'].includes(a.status) && a.date >= today()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const unresolved = db.transports.filter((x) => pids.includes(x.patientId) && ['declined', 'needs_reconfirmation', 'requested'].includes(x.status) && referral(x.referralId)?.transportId === x.id);
  const fu = refs.filter((r) => r.status === 'follow_up_scheduled' || r.status === 'visit_completed');
  const nd = needs(w.id);
  return `${pageHead(`${tx('Namaste', 'नमस्ते')}, ${w.name.split(' ')[0]}`, `${esc(w.title)} · ${esc(w.centre)} ${demoTag()}`, `<a class="btn btn-primary btn-lg" href="#/app/referral-new">${icon('plus', 18)} ${t('nav.newReferral')}</a>`)}
  <div class="kpis reveal">
    <a class="kpi" href="#/app/referrals"><small>${tx('Active referrals', 'चालू रेफ़रल')}</small><strong>${active.length}</strong></a>
    <a class="kpi" href="#/app/referrals?status=submitted"><small>${tx('Pending hospital response', 'अस्पताल का जवाब बाकी')}</small><strong>${pendingHosp.length}</strong></a>
    <a class="kpi" href="#/app/appointments"><small>${tx('Upcoming appointments', 'आने वाली अपॉइंटमेंट')}</small><strong>${upcoming.length}</strong></a>
    <a class="kpi warn" href="#/app/transport"><small>${tx('Unresolved transport', 'अनसुलझा वाहन')}</small><strong>${unresolved.length}</strong></a>
    <a class="kpi" href="#/app/tasks"><small>${t('nav.tasks')}</small><strong>${fu.length}</strong></a>
  </div>
  <div class="grid g-main">
    <section class="card reveal"><div class="card-head"><h2>${icon('alert', 20)} ${tx('Patients needing logistical help', 'व्यवस्था में मदद चाहने वाले मरीज़')}</h2><span class="chip chip-red">${nd.length}</span></div>
      ${nd.length ? `<ul class="needs">${nd.map((n) => `<li><a href="${n.href}"><span class="avatar">${esc(n.p.name[0])}</span><span><strong>${esc(n.p.name)}</strong><small>${esc(n.p.village)}</small></span><span class="chip chip-${n.tone}">${esc(n.reason)}</span>${icon('arrow', 16)}</a></li>`).join('')}</ul>` : empty(tx('Everyone is on track', 'सब ठीक चल रहा है'), tx('No patient needs logistical help right now.', 'अभी किसी मरीज़ को मदद नहीं चाहिए।'), 'check')}
    </section>
    <div class="stack">
      <section class="card reveal"><div class="card-head"><h2>${tx('Upcoming appointments', 'आने वाली अपॉइंटमेंट')}</h2><a class="link" href="#/app/appointments">${tx('All', 'सभी')}</a></div>
        ${upcoming.length ? `<ul class="list">${upcoming.slice(0, 5).map((a) => `<li><span class="date-chip"><b>${esc(fmtDate(a.date, L(), { day: 'numeric' }))}</b>${esc(fmtDate(a.date, L(), { month: 'short' }))}</span><div><strong>${esc(patient(a.patientId).name)}</strong><small>${esc(hospital(a.hospitalId).city)} · ${esc(fmtTime(a.time, L()))}</small></div></li>`).join('')}</ul>` : `<p class="muted">${t('empty.generic')}</p>`}</section>
      <section class="card reveal"><div class="card-head"><h2>${tx('Pending hospital responses', 'अस्पताल का जवाब बाकी')}</h2></div>
        ${pendingHosp.length ? `<ul class="list">${pendingHosp.map((r) => `<li><a href="#/app/referral/${r.id}" class="mono">${esc(r.id)}</a><div><strong>${esc(patient(r.patientId).name)}</strong><small>${esc(hospital(r.hospitalId).name)} · ${esc(relTime(r.createdAt, L()))}</small></div>${refChip(r.status)}</li>`).join('')}</ul>` : `<p class="muted">${t('empty.generic')}</p>`}</section>
      <section class="card reveal adv"><div class="card-head"><h2>${tx('Recent activity', 'हाल की गतिविधि')}</h2><a class="link" href="#/app/activity">${tx('All', 'सभी')}</a></div>
        <ul class="hist">${db.activity.filter((a) => a.patientId && pids.includes(a.patientId)).slice(0, 5).map((a) => `<li><span class="hist-dot"></span><div><strong>${esc(a.action)}</strong><small>${esc(a.actor)} · ${esc(relTime(a.at, L()))}</small></div></li>`).join('')}</ul></section>
    </div>
  </div>`;
}

let ptQuery = '';
let ptFilter = 'all';
export function patientsView(): string {
  const s = getSession()!;
  const db = getDB();
  const list = db.patients.filter((p) => p.workerId === s.actingAs);
  const nd = needs(s.actingAs).map((n) => n.p.id);
  const villages = [...new Set(list.map((p) => p.village))];
  const shown = list.filter((p) => (!ptQuery || (p.name + p.village).toLowerCase().includes(ptQuery.toLowerCase()))
    && (ptFilter === 'all' || (ptFilter === 'help' ? nd.includes(p.id) : ptFilter === 'wc' ? p.needsWheelchair : p.village === ptFilter)));
  return `${pageHead(t('nav.patients'), tx('Fictional demo patients assigned to you.', 'आपको सौंपे गए काल्पनिक डेमो मरीज़।'), `<button class="btn btn-ghost" data-act="pt-register">${icon('plus', 16)} ${tx('Register patient', 'मरीज़ जोड़ें')}</button><button class="btn btn-ghost" data-act="pt-print">${icon('print', 16)} ${t('btn.print')}</button>`)}
  <div class="toolbar reveal">
    <label class="search"><span class="sr-only">${t('btn.search')}</span>${icon('search', 18)}<input class="input" type="search" value="${esc(ptQuery)}" placeholder="${tx('Search name or village', 'नाम या गाँव खोजें')}" data-input="pt-q" id="pt-q"></label>
    <select class="input input-sm" data-change="pt-f" aria-label="${tx('Filter', 'फ़िल्टर')}">
      <option value="all" ${ptFilter === 'all' ? 'selected' : ''}>${tx('All patients', 'सभी मरीज़')}</option>
      <option value="help" ${ptFilter === 'help' ? 'selected' : ''}>${tx('Needs logistical help', 'मदद चाहिए')}</option>
      <option value="wc" ${ptFilter === 'wc' ? 'selected' : ''}>${tx('Wheelchair users', 'व्हीलचेयर उपयोगकर्ता')}</option>
      ${villages.map((v) => `<option value="${esc(v)}" ${ptFilter === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
  </div>
  <div class="pt-grid" id="pt-grid">${shown.map((p) => {
    const r = db.referrals.filter((x) => x.patientId === p.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
    return `<article class="pt reveal"><div class="row gap-s"><span class="avatar lg">${esc(p.name[0])}</span><div><strong>${esc(p.name)}</strong><small class="block muted">${p.age} · ${esc(p.village)} · ${p.language === 'hi' ? 'हिन्दी' : 'English'}</small></div></div>
      <div class="row gap-s wrap">${p.needsWheelchair ? `<span class="chip chip-navy">♿ ${tx('Wheelchair', 'व्हीलचेयर')}</span>` : ''}${nd.includes(p.id) ? `<span class="chip chip-red">${tx('Needs help', 'मदद चाहिए')}</span>` : ''}${r ? refChip(r.status) : `<span class="chip chip-grey">${tx('No referral', 'रेफ़रल नहीं')}</span>`}</div>
      <div class="row gap-s"><a class="btn btn-primary btn-sm" href="#/app/referral-new" data-act="ref-for" data-p="${p.id}">${icon('plus', 14)} ${tx('Refer', 'रेफ़र करें')}</a>${r ? `<a class="btn btn-ghost btn-sm" href="#/app/referral/${r.id}">${tx('Latest referral', 'नया रेफ़रल')}</a>` : ''}</div></article>`;
  }).join('') || empty(tx('No matches', 'कोई परिणाम नहीं'), tx('Try another search or filter.', 'दूसरी खोज या फ़िल्टर आज़माएँ।'), 'search', `<button class="btn btn-ghost" data-act="pt-clear">${t('btn.reset')}</button>`)}</div>`;
}
let ptTimer: number | undefined;
on('input:pt-q', (el) => { ptQuery = (el as HTMLInputElement).value; clearTimeout(ptTimer); ptTimer = window.setTimeout(() => rerender('#pt-q'), 250); });
on('change:pt-f', (el) => { ptFilter = (el as HTMLSelectElement).value; rerender(); });
on('pt-clear', () => { ptQuery = ''; ptFilter = 'all'; rerender(); });
on('ref-for', (el) => { preselectPatient(el.dataset.p!); location.hash = '#/app/referral-new'; });
on('pt-print', () => {
  const db = getDB(); const s = getSession()!;
  const list = db.patients.filter((p) => p.workerId === s.actingAs);
  printHtml(`<div class="print-doc"><h1>Patient directory: ${esc(worker(s.actingAs).name)}</h1><p class="demo-note">DEMONSTRATION: fictional data.</p><table><tr><th>Name</th><th>Age</th><th>Village</th><th>Latest referral</th></tr>${list.map((p) => { const r = db.referrals.filter((x) => x.patientId === p.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]; return `<tr><td>${esc(p.name)}</td><td>${p.age}</td><td>${esc(p.village)}</td><td>${r ? `${esc(r.id)} (${esc(t('st.' + r.status))})` : '—'}</td></tr>`; }).join('')}</table></div>`, PRINT_CSS);
});
function rerender(focusSel?: string) {
  window.dispatchEvent(new Event('ac:render'));
  if (focusSel) setTimeout(() => { const el = document.querySelector<HTMLInputElement>(focusSel); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0);
}

export function tasksView(): string {
  const s = getSession()!;
  const db = getDB();
  const refs = db.referrals.filter((r) => r.workerId === s.actingAs);
  const fu = refs.filter((r) => r.status === 'follow_up_scheduled');
  const awaitingFu = refs.filter((r) => r.status === 'visit_completed');
  const info = refs.filter((r) => r.infoRequest && !r.infoRequest.answered);
  return `${pageHead(t('nav.tasks'))}
  <section class="card reveal"><div class="card-head"><h2>${tx('Follow-ups to coordinate', 'समन्वय के लिए फ़ॉलो-अप')}</h2><span class="chip chip-violet">${fu.length}</span></div>
    ${fu.length ? `<ul class="list">${fu.map((r) => `<li><span>${icon('task', 18)}</span><div><strong>${esc(patient(r.patientId).name)} · ${esc(dept(r.department).name)}</strong><small>${esc(r.followUp?.instructions ?? '')}${r.followUp?.date ? ` · ${esc(fmtDate(r.followUp.date, L()))}` : ''}</small></div><a class="btn btn-ghost btn-sm" href="#/app/referral/${r.id}">${t('btn.view')}</a></li>`).join('')}</ul>` : `<p class="muted">${t('empty.generic')}</p>`}</section>
  <section class="card reveal"><div class="card-head"><h2>${tx('Visits completed, instructions awaited', 'मुलाक़ात पूरी, निर्देश बाकी')}</h2></div>
    ${awaitingFu.length ? `<ul class="list">${awaitingFu.map((r) => `<li><span>${icon('clock', 18)}</span><div><strong>${esc(patient(r.patientId).name)}</strong><small>${esc(hospital(r.hospitalId).name)}</small></div><a class="btn btn-ghost btn-sm" href="#/app/referral/${r.id}">${t('btn.view')}</a></li>`).join('')}</ul>` : `<p class="muted">${t('empty.generic')}</p>`}</section>
  <section class="card reveal"><div class="card-head"><h2>${tx('Information requested by hospitals', 'अस्पतालों ने जानकारी माँगी')}</h2></div>
    ${info.length ? `<ul class="list">${info.map((r) => `<li><span>${icon('info', 18)}</span><div><strong>${esc(r.id)} · ${esc(patient(r.patientId).name)}</strong><small>${esc(r.infoRequest!.message)}</small></div><a class="btn btn-primary btn-sm" href="#/app/referral/${r.id}">${tx('Reply', 'जवाब दें')}</a></li>`).join('')}</ul>` : `<p class="muted">${t('empty.generic')}</p>`}</section>`;
}

let actQ = '';
export function activityView(): string {
  const s = getSession()!;
  const db = getDB();
  const pids = s.role === 'worker' ? db.patients.filter((p) => p.workerId === s.actingAs).map((p) => p.id) : null;
  const list = db.activity.filter((a) => (!pids || (a.patientId && pids.includes(a.patientId)) || a.actor === s.name) && (!actQ || (a.action + a.actor + (a.ref ?? '')).toLowerCase().includes(actQ.toLowerCase()))).slice(0, 150);
  return `${pageHead(t('nav.activity'), tx('Audit trail of coordination actions (demo).', 'समन्वय कार्यों का रिकॉर्ड (डेमो)।'), `<button class="btn btn-ghost" data-act="act-csv">${icon('download', 16)} CSV</button>`)}
  <div class="toolbar reveal"><label class="search">${icon('search', 18)}<input id="act-q" class="input" type="search" value="${esc(actQ)}" placeholder="${tx('Search activity', 'गतिविधि खोजें')}" data-input="act-q" aria-label="${tx('Search activity', 'गतिविधि खोजें')}"></label></div>
  <section class="card reveal"><ul class="hist">${list.map((a) => `<li><span class="hist-dot"></span><div><strong>${esc(a.action)}</strong><small>${esc(a.actor)} · ${esc(t('role.' + a.role))} · ${esc(fmtDateTime(a.at, L()))}</small>${a.ref ? `<a class="tiny mono" href="#/app/referral/${a.ref}">${esc(a.ref)}</a>` : ''}</div></li>`).join('') || `<li class="muted">${t('empty.generic')}</li>`}</ul></section>`;
}
let actTimer: number | undefined;
on('input:act-q', (el) => { actQ = (el as HTMLInputElement).value; clearTimeout(actTimer); actTimer = window.setTimeout(() => rerender('#act-q'), 250); });
on('act-csv', () => {
  const rows = [['time', 'role', 'actor', 'action', 'referral'], ...getDB().activity.map((a) => [a.at, a.role, a.actor, a.action, a.ref ?? ''])];
  download('accesscare-demo-activity.csv', rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
});
