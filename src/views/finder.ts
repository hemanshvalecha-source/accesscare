// Smart Hospital Finder: searchable directory with filters, card view and illustrative map.
import { t, tx, getLang } from '../i18n';
import { icon, on, pageHead, empty, openModal, demoTag } from '../ui/core';
import { regionMap } from '../ui/widgets';
import { getDB, getSession, hospital, dept, patient, openSlots } from '../store';
import { distanceKm } from '../carelink';
import type { Hospital } from '../types';
import { esc, fmtDate, fmtTime, daysUntil } from '../util';

interface F { q: string; dep: string; access: boolean; maxKm: number; within: number; type: string; view: 'cards' | 'map'; from: string }
const f: F = { q: '', dep: '', access: false, maxKm: 150, within: 0, type: '', view: 'cards', from: '' };

function origin() {
  const s = getSession()!;
  const db = getDB();
  if (!f.from) f.from = s.role === 'patient' ? s.actingAs : db.patients[0].id;
  return patient(f.from) ?? db.patients[0];
}

export function finderView(): string {
  const db = getDB();
  const o = origin();
  const L = getLang();
  const rows = db.hospitals.map((h) => {
    const km = distanceKm(o, h);
    const slots = f.dep ? openSlots(h.id, f.dep) : h.departments.flatMap((d) => openSlots(h.id, d));
    slots.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    return { h, km, next: slots[0], count: slots.length };
  }).filter(({ h, km, next }) =>
    (!f.q || (h.name + h.city + h.departments.map((d) => dept(d).name).join(' ')).toLowerCase().includes(f.q.toLowerCase()))
    && (!f.dep || h.departments.includes(f.dep))
    && (!f.access || h.accessibility.some((a) => /wheelchair/i.test(a)))
    && km <= f.maxKm
    && (!f.within || (next && daysUntil(next.date) <= f.within))
    && (!f.type || h.type === f.type)).sort((a, b) => a.km - b.km);
  return `${pageHead(t('nav.finder'), `${tx('Participating demo hospitals. Suggestions use the department chosen by a clinician plus logistics; AccessCare does not diagnose.', 'भाग लेने वाले डेमो अस्पताल। सुझाव डॉक्टर के चुने विभाग और व्यवस्था पर आधारित हैं; AccessCare निदान नहीं करता।')} ${demoTag(tx('All hospitals fictional', 'सभी अस्पताल काल्पनिक'))}`)}
  <form class="filters-panel reveal" data-form="finder" onsubmit="return false">
    <label class="search grow">${icon('search', 18)}<input class="input" type="search" name="q" value="${esc(f.q)}" placeholder="${tx('Search hospital, town or department', 'अस्पताल, कस्बा या विभाग खोजें')}" data-input="fd" aria-label="${t('btn.search')}" id="fd-q"></label>
    <label class="field"><span>${tx('Distance from', 'दूरी कहाँ से')}</span><select class="input input-sm" name="from" data-change="fd">${[...new Map(db.patients.map((p) => [p.village, p])).values()].map((p) => `<option value="${p.id}" ${p.village === o.village ? 'selected' : ''}>${esc(p.village)}</option>`).join('')}</select></label>
    <label class="field"><span>${tx('Department', 'विभाग')}</span><select class="input input-sm" name="dep" data-change="fd"><option value="">${tx('Any', 'कोई भी')}</option>${db.departments.map((d) => `<option value="${d.id}" ${f.dep === d.id ? 'selected' : ''}>${esc(L === 'hi' ? d.hi : d.name)}</option>`).join('')}</select></label>
    <label class="field"><span>${tx('Max distance', 'अधिकतम दूरी')}: <output>${f.maxKm}</output> km</span><input type="range" name="maxKm" min="20" max="150" step="10" value="${f.maxKm}" data-change="fd"></label>
    <label class="field"><span>${tx('Availability', 'उपलब्धता')}</span><select class="input input-sm" name="within" data-change="fd"><option value="0">${tx('Any time', 'कभी भी')}</option><option value="3" ${f.within === 3 ? 'selected' : ''}>${tx('Within 3 days', '3 दिन में')}</option><option value="7" ${f.within === 7 ? 'selected' : ''}>${tx('Within 7 days', '7 दिन में')}</option></select></label>
    <label class="field"><span>${tx('Type', 'प्रकार')}</span><select class="input input-sm" name="type" data-change="fd"><option value="">${tx('All', 'सभी')}</option><option value="government" ${f.type === 'government' ? 'selected' : ''}>${tx('Government', 'सरकारी')}</option><option value="private" ${f.type === 'private' ? 'selected' : ''}>${tx('Private', 'निजी')}</option></select></label>
    <label class="check"><input type="checkbox" name="access" ${f.access ? 'checked' : ''} data-change="fd"> ♿ ${tx('Wheelchair access', 'व्हीलचेयर सुविधा')}</label>
    <div class="seg" role="group" aria-label="${tx('View', 'दृश्य')}"><button type="button" class="${f.view === 'cards' ? 'on' : ''}" data-act="fd-view" data-v="cards" aria-pressed="${f.view === 'cards'}">${icon('grid', 16)} ${tx('Cards', 'कार्ड')}</button><button type="button" class="${f.view === 'map' ? 'on' : ''}" data-act="fd-view" data-v="map" aria-pressed="${f.view === 'map'}">${icon('map', 16)} ${tx('Map', 'नक्शा')}</button></div>
  </form>
  <p class="muted tiny" aria-live="polite">${rows.length} ${tx('hospitals', 'अस्पताल')} · <button class="link" data-act="fd-reset">${t('btn.reset')}</button></p>
  ${!rows.length ? empty(tx('No hospitals match', 'कोई अस्पताल नहीं मिला'), tx('Try widening distance or clearing filters.', 'दूरी बढ़ाएँ या फ़िल्टर हटाएँ।'), 'search', `<button class="btn btn-ghost" data-act="fd-reset">${t('btn.reset')}</button>`)
    : f.view === 'map' ? `<div class="grid g-main"><div class="reveal">${regionMap(rows.map((r) => r.h), undefined, o)}</div><div class="stack">${rows.map((r) => miniCard(r.h, r.km, r.next)).join('')}</div></div>`
      : `<div class="hosp-grid">${rows.map((r) => card(r.h, r.km, r.next, r.count)).join('')}</div>`}`;
}

function card(h: Hospital, km: number, next: ReturnType<typeof openSlots>[0] | undefined, count: number) {
  const L = getLang();
  return `<article class="hosp reveal"><div class="hosp-top ${h.type}"><span class="hosp-ic">${icon('hospital', 24)}</span><span class="chip ${h.type === 'government' ? 'chip-teal' : 'chip-navy'}">${h.type === 'government' ? tx('Government', 'सरकारी') : tx('Private', 'निजी')}</span></div>
    <h3>${esc(h.name)}</h3><p class="muted">${icon('pin', 14)} ${esc(h.city)}, ${esc(h.district)} · ~${km} km</p>
    <p class="tiny"><strong>${tx('Departments', 'विभाग')}:</strong> ${h.departments.map((d) => esc(L === 'hi' ? dept(d).hi : dept(d).name)).join(', ')}</p>
    <p class="tiny"><strong>${tx('Next open slot', 'अगला खाली समय')}:</strong> ${next ? `${esc(fmtDate(next.date, L, { weekday: 'short', day: 'numeric', month: 'short' }))} ${esc(fmtTime(next.time, L))} · ${count} ${tx('open', 'खाली')}` : tx('None listed', 'कोई नहीं')}</p>
    <div class="row gap-s wrap">${h.accessibility.slice(0, 3).map((a) => `<span class="chip chip-grey">${esc(a)}</span>`).join('')}</div>
    <div class="row gap-s wrap">${h.transportOptions.map((c) => `<span class="tiny muted">${esc(t('cat.' + c))}</span>`).join(' · ')}</div>
    <button class="btn btn-ghost btn-block" data-act="hosp-detail" data-id="${h.id}">${tx('Details', 'विवरण')}</button></article>`;
}
function miniCard(h: Hospital, km: number, next?: ReturnType<typeof openSlots>[0]) {
  return `<button class="mini-hosp reveal" data-act="hosp-detail" data-id="${h.id}"><strong>${esc(h.name)}</strong><small>${esc(h.city)} · ~${km} km · ${next ? esc(fmtDate(next.date, getLang(), { day: 'numeric', month: 'short' })) : '—'}</small></button>`;
}

on('input:fd', (el) => { f.q = (el as HTMLInputElement).value; rer('#fd-q'); });
on('change:fd', (el) => {
  const i = el as HTMLInputElement;
  if (i.name === 'access') f.access = i.checked;
  else if (i.name === 'maxKm') f.maxKm = Number(i.value);
  else if (i.name === 'within') f.within = Number(i.value);
  else if (i.name === 'dep') f.dep = i.value;
  else if (i.name === 'type') f.type = i.value;
  else if (i.name === 'from') f.from = i.value;
  rer();
});
on('fd-view', (el) => { f.view = el.dataset.v as 'cards'; rer(); });
on('fd-reset', () => { Object.assign(f, { q: '', dep: '', access: false, maxKm: 150, within: 0, type: '' }); rer(); });
let tm: number | undefined;
function rer(focus?: string) {
  clearTimeout(tm);
  tm = window.setTimeout(() => {
    window.dispatchEvent(new Event('ac:render'));
    if (focus) setTimeout(() => { const e = document.querySelector<HTMLInputElement>(focus); if (e) { e.focus(); e.setSelectionRange(e.value.length, e.value.length); } }, 0);
  }, focus ? 220 : 0);
}

on('map-hospital', (el) => openDetail(el.dataset.id!));
on('hosp-detail', (el) => openDetail(el.dataset.id!));
document.addEventListener('keydown', (e) => {
  const el = (e.target as HTMLElement).closest?.('[data-act="map-hospital"]') as HTMLElement | null;
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openDetail(el.dataset.id!); }
});

function openDetail(id: string) {
  const h = hospital(id);
  const L = getLang();
  openModal(`<h2>${esc(h.name)}</h2><p class="muted">${esc(h.city)}, ${esc(h.district)} · ${h.type === 'government' ? tx('Government', 'सरकारी') : tx('Private', 'निजी')} ${demoTag()}</p>
    <h3>${tx('Departments and specialists', 'विभाग और विशेषज्ञ')}</h3>
    <ul class="list">${h.departments.map((d) => { const n = openSlots(h.id, d); return `<li><span>${icon('heart', 16)}</span><div><strong>${esc(L === 'hi' ? dept(d).hi : dept(d).name)}</strong><small>${esc((h.specialists[d] ?? []).join(', '))}</small></div><span class="chip ${n.length ? 'chip-teal' : 'chip-grey'}">${n.length} ${tx('open slots', 'खाली समय')}</span></li>`; }).join('')}</ul>
    <h3>${tx('Accessibility', 'सुगमता')}</h3><p>${h.accessibility.map(esc).join(' · ')}</p>
    <h3>${tx('Transport options', 'वाहन विकल्प')}</h3><p>${h.transportOptions.map((c) => esc(t('cat.' + c))).join(' · ')}</p>
    <h3>${tx('Contact', 'संपर्क')}</h3><p>${esc(h.contact)} <span class="chip chip-amber">${tx('Not verified', 'असत्यापित')}</span></p>
    <p class="notice notice-amber tiny">${icon('info', 16)} ${tx('Fictional hospital for demonstration. Slots and appointments shown are not real.', 'प्रदर्शन के लिए काल्पनिक अस्पताल। दिखाए गए समय और अपॉइंटमेंट असली नहीं हैं।')}</p>
    <div class="row gap-s"><a class="btn btn-ghost" href="#/app/explorer/${h.id}" data-act="modal-close-go">${icon('cube', 16)} ${tx('Explore in 3D (illustrative)', '3D में देखें (सांकेतिक)')}</a></div>`, { wide: true, label: h.name });
}
