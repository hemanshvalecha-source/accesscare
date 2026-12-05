// Smart Transportation Hub (patient/caregiver/worker) and Transport Provider dashboard.
import { t, tx, getLang } from '../i18n';
import { icon, on, toast, pageHead, empty, trChip, formData, confirmDialog, demoTag } from '../ui/core';
import { routeViz } from '../ui/widgets';
import {
  getDB, getSession, patient, hospital, dept, referral, appointment, transport, provider,
  requestTransport, respondTransport, chooseAlternative, cancelTransport, updateJourney, setProviderAvailability, isActive,
} from '../store';
import { distanceKm, transportOptions, travelMinutes, departureTime, estimateCost } from '../carelink';
import type { Referral, TransportCategory, TransportRequest } from '../types';
import { esc, fmtDate, fmtTime, inr, firstNameInitial, fmtDateTime } from '../util';

const L = () => getLang();
const CATS: TransportCategory[] = ['shared', 'taxi', 'bus', 'wheelchair', 'hospital'];
const CAT_ICON: Record<TransportCategory, string> = { shared: 'users', taxi: 'car', bus: 'bus', wheelchair: 'wheelchair', hospital: 'hospital' };
const dur = (m: number) => `${Math.floor(m / 60)}h ${m % 60}m`;

function patientIdsForSession(): string[] {
  const s = getSession()!;
  const db = getDB();
  if (s.role === 'patient') return [s.actingAs];
  if (s.role === 'caregiver') return db.caregivers.filter((c) => c.caregiverId === s.actingAs && c.status === 'active' && c.scopes.includes('transport')).map((c) => c.patientId);
  if (s.role === 'worker') return db.patients.filter((p) => p.workerId === s.actingAs).map((p) => p.id);
  return [];
}

export function transportHub(): string {
  const s = getSession()!;
  const db = getDB();
  const qs = new URLSearchParams(location.hash.split('?')[1] ?? '');
  const pids = patientIdsForSession();
  const refs = db.referrals.filter((r) => pids.includes(r.patientId) && isActive(r) && r.status !== 'draft');
  const needsTransport = refs.filter((r) => { const ap = appointment(r.appointmentId); const tr = transport(r.transportId); return ap?.status === 'confirmed' && (!tr || ['cancelled'].includes(tr.status)); });
  const trs = db.transports.filter((x) => pids.includes(x.patientId)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const issues = trs.filter((x) => ['declined', 'needs_reconfirmation'].includes(x.status) && referral(x.referralId)?.transportId === x.id);
  const pending = trs.filter((x) => x.status === 'requested');
  const live = trs.filter((x) => ['confirmed', 'pickup_confirmed', 'in_transit', 'arrived'].includes(x.status));
  const target = (qs.get('r') && referral(qs.get('r')!)) || needsTransport.find((r) => !qs.get('p') || r.patientId === qs.get('p')) || (s.role !== 'worker' ? needsTransport[0] : undefined);

  const notice = `<div class="notice notice-red reveal" role="note">${icon('alert', 20)}<div><strong>${t('tf.routine')}</strong><p>${t('emergencyBody')}</p></div></div>`;
  if (s.role === 'worker') {
    return `${pageHead(t('nav.transport'), tx('Patients who need logistical help appear first.', 'जिन मरीज़ों को व्यवस्था में मदद चाहिए, वे पहले दिखते हैं।'))}
    ${notice}
    <section class="card reveal"><div class="card-head"><h2>${icon('alert', 20)} ${tx('Unresolved transport issues', 'अनसुलझी वाहन समस्याएँ')}</h2><span class="chip chip-red">${issues.length}</span></div>
      ${issues.length ? journeyTable(issues, true) : `<p class="muted">${tx('No declined or unconfirmed journeys.', 'कोई अस्वीकृत या अपुष्ट यात्रा नहीं।')}</p>`}</section>
    <section class="card reveal"><div class="card-head"><h2>${tx('Confirmed appointments without transport', 'बिना वाहन वाली पक्की अपॉइंटमेंट')}</h2><span class="chip chip-amber">${needsTransport.length}</span></div>
      ${needsTransport.length ? `<ul class="list">${needsTransport.map((r) => { const ap = appointment(r.appointmentId)!; return `<li><span class="avatar sm">${esc(patient(r.patientId).name[0])}</span><div><strong>${esc(patient(r.patientId).name)}</strong><small>${esc(hospital(r.hospitalId).name)} · ${esc(fmtDate(ap.date, L()))} ${esc(fmtTime(ap.time, L()))}</small></div><a class="btn btn-primary btn-sm" href="#/app/transport?r=${r.id}">${t('btn.requestTransport')}</a></li>`; }).join('')}</ul>` : `<p class="muted">${t('empty.generic')}</p>`}</section>
    ${target ? requestForm(target) : ''}
    <section class="card reveal"><div class="card-head"><h2>${tx('Awaiting provider response', 'वाहन सेवा के जवाब का इंतज़ार')}</h2></div>${pending.length ? journeyTable(pending) : `<p class="muted">${t('empty.generic')}</p>`}</section>
    <section class="card reveal"><div class="card-head"><h2>${tx('Confirmed journeys', 'पक्की यात्राएँ')}</h2></div>${live.length ? journeyTable(live) : `<p class="muted">${t('empty.generic')}</p>`}</section>`;
  }

  // patient / caregiver
  const current = trs.find((x) => !['cancelled', 'completed'].includes(x.status) && referral(x.referralId)?.transportId === x.id);
  return `${pageHead(t('nav.transport'), tx('Request and track travel for your hospital visit.', 'अस्पताल जाने के लिए वाहन माँगें और देखें।'))}
  ${notice}
  ${current ? journeyCard(current) : ''}
  ${!current && target ? requestForm(target) : ''}
  ${!current && !target ? empty(tx('Nothing to arrange yet', 'अभी कुछ तय करने को नहीं'), tx('Transport can be requested once your appointment is confirmed by the hospital.', 'अस्पताल के अपॉइंटमेंट पक्की करने के बाद वाहन माँग सकते हैं।'), 'bus') : ''}
  ${trs.filter((x) => x !== current).length ? `<section class="card reveal adv"><h2>${tx('Past and cancelled journeys', 'पिछली और रद्द यात्राएँ')}</h2>${journeyTable(trs.filter((x) => x !== current))}</section>` : ''}`;
}

function journeyTable(list: TransportRequest[], withAction = false) {
  return `<div class="table-wrap"><table class="table"><thead><tr><th>${tx('Journey', 'यात्रा')}</th><th>${t('role.patient')}</th><th>${tx('Date', 'तारीख़')}</th><th>${tx('Type', 'प्रकार')}</th><th>${tx('Provider', 'वाहन सेवा')}</th><th>${tx('Status', 'स्थिति')}</th>${withAction ? '<th></th>' : ''}</tr></thead>
  <tbody>${list.map((x) => { const ap = appointment(x.appointmentId); return `<tr><td class="mono">${esc(x.id)}</td><td>${esc(patient(x.patientId).name)}</td><td>${ap ? esc(fmtDate(ap.date, L(), { day: 'numeric', month: 'short' })) : '—'}</td><td>${esc(t('cat.' + x.category))}</td><td>${esc(provider(x.providerId)?.name ?? '—')}</td><td>${trChip(x.status)}${x.declineReason && x.status === 'declined' ? `<small class="block muted">${esc(x.declineReason)}</small>` : ''}</td>
    ${withAction ? `<td>${x.status === 'declined' ? `<a class="btn btn-primary btn-sm" href="#/app/referral/${x.referralId}">${tx('Resolve', 'सुलझाएँ')}</a>` : `<span class="tiny muted">${tx('Provider asked to reconfirm', 'वाहन सेवा से पुष्टि माँगी')}</span>`}</td>` : ''}</tr>`; }).join('')}</tbody></table></div>
  ${withAction ? list.filter((x) => x.status === 'declined').map((x) => alternatives(x)).join('') : ''}`;
}

function alternatives(tr: TransportRequest): string {
  const ap = appointment(tr.appointmentId)!;
  const h = hospital(tr.hospitalId);
  const opts = transportOptions(tr.distanceKm, ap.time, tr.bufferMin, tr.companionSeats, tr.wheelchair, h, getDB().providers, tr.providerId ? [tr.providerId] : []);
  return `<div class="alts reveal"><h3>${icon('route', 18)} ${tx(`Alternatives for ${patient(tr.patientId).name}`, `${patient(tr.patientId).name} के लिए विकल्प`)}</h3>
    <div class="alt-grid">${opts.map((o) => `<div class="alt ${o.suitable ? '' : 'off'}"><span class="alt-ic">${icon(CAT_ICON[o.category], 22)}</span><strong>${esc(t('cat.' + o.category))}</strong>
      <small>${dur(o.durationMin)} · ${t('q.leaveAt')} ${esc(fmtTime(o.departure, L()))} · ${o.category === 'hospital' ? tx('per hospital policy', 'अस्पताल नीति अनुसार') : '~' + inr(o.cost)}</small>
      <small>${o.provider ? esc(o.provider.name) : ''}${o.note ? ` <em>${esc(o.note)}</em>` : ''}</small>
      ${o.suitable ? `<button class="btn btn-primary btn-sm" data-act="tr-alt" data-id="${tr.id}" data-cat="${o.category}">${tx('Request this', 'यह माँगें')}</button>` : ''}</div>`).join('')}</div></div>`;
}

function journeyCard(tr: TransportRequest): string {
  const r = referral(tr.referralId)!;
  const ap = appointment(tr.appointmentId)!;
  const p = patient(tr.patientId), h = hospital(tr.hospitalId);
  const steps = ['requested', 'confirmed', 'pickup_confirmed', 'in_transit', 'arrived', 'completed'];
  const si = Math.max(0, steps.indexOf(tr.status === 'needs_reconfirmation' ? 'requested' : tr.status));
  return `<section class="card reveal journey">
    <div class="card-head"><h2>${icon(CAT_ICON[tr.category], 22)} ${esc(t('cat.' + tr.category))}</h2>${trChip(tr.status)}</div>
    ${tr.status === 'needs_reconfirmation' ? `<p class="notice notice-amber">${icon('refresh', 18)} ${tx('Your appointment changed, so CareLink asked the provider to reconfirm. New departure time below.', 'आपकी अपॉइंटमेंट बदली, इसलिए CareLink ने वाहन सेवा से दोबारा पुष्टि माँगी। नया निकलने का समय नीचे है।')}</p>` : ''}
    ${tr.status === 'declined' ? `<p class="notice notice-red">${icon('alert', 18)} ${esc(tr.declineReason ?? '')}. ${tx('Your health worker has been notified. Choose an alternative below.', 'आपकी स्वास्थ्य कार्यकर्ता को सूचना दी गई है। नीचे दूसरा विकल्प चुनें।')}</p>${alternatives(tr)}` : ''}
    <ol class="mini-steps">${steps.map((s, i) => `<li class="${i < si ? 'done' : i === si ? 'current' : ''}">${esc(t('tr.' + s))}</li>`).join('')}</ol>
    <div class="grid g2">
      <dl class="dl">
        <dt>${tx('Appointment', 'अपॉइंटमेंट')}</dt><dd>${esc(fmtDate(ap.date, L(), { weekday: 'long', day: 'numeric', month: 'long' }))}, ${esc(fmtTime(ap.time, L()))}</dd>
        <dt>${tf('pickup')}</dt><dd>${esc(tr.pickup)}</dd>
        <dt>${tx('Destination', 'गंतव्य')}</dt><dd>${esc(h.name)}, ${esc(h.city)}</dd>
        <dt>${t('tf.departure')}</dt><dd class="big">${esc(fmtTime(tr.departure, L()))}</dd>
        <dt>${t('tf.duration')}</dt><dd>${dur(tr.durationMin)} · ${tr.distanceKm} km · ${tx('arrive', 'पहुँचें')} ${tr.bufferMin} ${tx('min early', 'मिनट पहले')}</dd>
        <dt>${tx('Seats', 'सीटें')}</dt><dd>1 + ${tr.companionSeats} ${tx('companion', 'साथी')}${tr.wheelchair ? ' · ♿' : ''}${tr.shared ? ` · ${tx('shared', 'साझा')}` : ''}</dd>
        <dt>${tx('Return', 'वापसी')}</dt><dd>${tr.returnJourney ? `${tx('Yes, pickup', 'हाँ, पिकअप')} ${esc(fmtTime(tr.returnTime ?? '16:30', L()))}` : tx('No', 'नहीं')}</dd>
        <dt>${t('tf.cost')}</dt><dd>${tr.category === 'hospital' ? tx('As per hospital policy', 'अस्पताल नीति अनुसार') : '~' + inr(tr.estCost)} <small class="muted">${t('tf.estimate')}</small></dd>
        <dt>${tx('Provider', 'वाहन सेवा')}</dt><dd>${esc(provider(tr.providerId)?.name ?? '—')} ${demoTag()}</dd>
      </dl>
      ${routeViz(p, h, tr)}
    </div>
    <div class="row gap wrap">
      <a class="btn btn-primary" href="#/app/pass/${r.id}">${icon('ticket', 18)} ${t('btn.viewPass')}</a>
      ${['requested', 'confirmed', 'needs_reconfirmation'].includes(tr.status) ? `<button class="btn btn-danger-ghost" data-act="tr-cancel" data-id="${tr.id}">${tx('Cancel transport', 'वाहन रद्द करें')}</button>` : ''}
    </div>
  </section>`;
}
const tf = (k: string) => t('tf.' + k);

function requestForm(r: Referral): string {
  const p = patient(r.patientId), h = hospital(r.hospitalId), ap = appointment(r.appointmentId)!;
  const km = distanceKm(p, h);
  const def: TransportCategory = p.needsWheelchair ? 'wheelchair' : 'shared';
  return `<section class="card reveal tr-form-card">
    <div class="card-head"><h2>${icon('bus', 22)} ${t('tf.title')}</h2><span class="chip chip-teal">${icon('link', 12)} CareLink</span></div>
    <p class="muted">${esc(p.name)} → ${esc(h.name)} · ${esc(dept(r.department).name)} · ${esc(fmtDate(ap.date, L(), { weekday: 'short', day: 'numeric', month: 'short' }))} ${esc(fmtTime(ap.time, L()))}</p>
    <form data-form="tr-request" data-ref="${r.id}" data-km="${km}" data-time="${ap.time}" class="tr-form">
      <div class="grid g2 form-grid">
        <label class="field span2"><span>${tf('pickup')}</span><input class="input" name="pickup" value="${esc(p.village)} bus stand" required data-input="tr-calc"></label>
        <fieldset class="span2 cat-pick"><legend>${tf('category')}</legend>
          ${CATS.map((c) => `<label class="cat ${p.needsWheelchair && !['wheelchair', 'hospital'].includes(c) ? 'warn' : ''}"><input type="radio" name="category" value="${c}" ${c === def ? 'checked' : ''} data-change="tr-calc"><span>${icon(CAT_ICON[c], 24)}<strong>${esc(t('cat.' + c))}</strong><small data-cat-info="${c}"></small></span></label>`).join('')}
        </fieldset>
        <label class="check"><input type="checkbox" name="wheelchair" ${p.needsWheelchair ? 'checked' : ''} data-change="tr-calc"> ${tf('wheelchair')}</label>
        <label class="check"><input type="checkbox" name="shared" ${def === 'shared' ? 'checked' : ''}> ${tf('shared')}</label>
        <label class="field"><span>${tf('companions')}</span><input class="input" type="number" name="companions" min="0" max="3" value="${p.companionSeats}" data-input="tr-calc"></label>
        <label class="field"><span>${tf('buffer')}: <output name="bufOut">45</output> min</span><input type="range" name="buffer" min="15" max="120" step="15" value="45" data-input="tr-calc"></label>
        <label class="check"><input type="checkbox" name="ret" checked data-change="tr-calc"> ${tf('return')}</label>
        <label class="field"><span>${tf('returnTime')}</span><input class="input" type="time" name="returnTime" value="16:30"></label>
      </div>
      <div class="calc" aria-live="polite" id="tr-calc"></div>
      <p class="tiny muted">${icon('info', 14)} ${tx('Request-and-confirm system. A provider must accept before the journey is confirmed. Not live ride-hailing.', 'अनुरोध और पुष्टि प्रणाली। यात्रा पक्की होने से पहले वाहन सेवा को स्वीकार करना होगा। यह लाइव टैक्सी बुकिंग नहीं है।')}</p>
      <label class="check"><input type="checkbox" name="routine" required> ${tf('routine')}</label>
      <button class="btn btn-primary btn-lg">${icon('arrow', 18)} ${t('btn.requestTransport')}</button>
    </form>
    ${routeViz(p, h, { distanceKm: km, durationMin: travelMinutes(km, def), departure: departureTime(ap.time, travelMinutes(km, def), 45), status: 'requested' })}
  </section>`;
}

export function mountTransport(root: HTMLElement) { calc(root); }

function calc(root: ParentNode = document) {
  const form = root.querySelector<HTMLFormElement>('form[data-form="tr-request"]');
  if (!form) return;
  const d = formData(form);
  const km = Number(form.dataset.km), time = form.dataset.time!;
  const buf = Number(d.buffer || 45);
  (form.elements.namedItem('bufOut') as HTMLOutputElement).value = String(buf);
  const comp = Math.max(0, Math.min(3, Number(d.companions) || 0));
  const cat = (d.category || 'shared') as TransportCategory;
  const r = referral(form.dataset.ref!)!;
  const opts = transportOptions(km, time, buf, comp, d.wheelchair === 'on', hospital(r.hospitalId), getDB().providers);
  for (const o of opts) {
    const el = form.querySelector(`[data-cat-info="${o.category}"]`);
    if (el) el.textContent = o.suitable ? `${dur(o.durationMin)} · ${o.category === 'hospital' ? tx('policy', 'नीति') : '~' + inr(o.cost)}` : (o.note ?? '');
    el?.closest('.cat')?.classList.toggle('off', !o.suitable);
  }
  const mins = travelMinutes(km, cat);
  const dep = departureTime(time, mins, buf);
  const cost = estimateCost(km, cat, comp, d.ret === 'on');
  const chosen = opts.find((o) => o.category === cat)!;
  form.querySelector('#tr-calc')!.innerHTML = `
    <div class="calc-item"><small>${tx('Distance', 'दूरी')}</small><strong>${km} km</strong></div>
    <div class="calc-item"><small>${t('tf.duration')}</small><strong>${dur(mins)}</strong></div>
    <div class="calc-item hi"><small>${t('tf.departure')}</small><strong>${esc(fmtTime(dep, L()))}</strong><small>= ${esc(fmtTime(time, L()))} − ${dur(mins)} − ${buf}m</small></div>
    <div class="calc-item"><small>${t('tf.cost')}</small><strong>${cat === 'hospital' ? tx('Policy', 'नीति') : '~' + inr(cost)}</strong><small>${t('tf.estimate')}</small></div>
    <div class="calc-item"><small>${tx('Provider', 'वाहन सेवा')}</small><strong>${chosen.provider ? esc(chosen.provider.name) : `<span class="txt-red">${tx('None available', 'कोई उपलब्ध नहीं')}</span>`}</strong></div>`;
}
on('input:tr-calc', () => calc());
on('change:tr-calc', () => calc());

on('form:tr-request', (f) => {
  const form = f as HTMLFormElement;
  const d = formData(form);
  if (d.routine !== 'on') { toast(tx('Please confirm this is a planned visit, not an emergency.', 'कृपया पुष्टि करें कि यह तय मुलाक़ात है, आपातकाल नहीं।'), 'error'); return; }
  const tr = requestTransport(form.dataset.ref!, {
    pickup: d.pickup ?? '', category: d.category as TransportCategory, wheelchair: d.wheelchair === 'on', companionSeats: Math.max(0, Math.min(3, Number(d.companions) || 0)),
    shared: d.shared === 'on', returnJourney: d.ret === 'on', returnTime: d.returnTime, bufferMin: Number(d.buffer || 45),
  });
  toast(tr.status === 'declined' ? tx('No provider available. See alternatives.', 'कोई वाहन सेवा उपलब्ध नहीं। विकल्प देखें।') : tx(`Requested from ${provider(tr.providerId)?.name}. Waiting for confirmation.`, `${provider(tr.providerId)?.name} से माँगा गया। पुष्टि का इंतज़ार।`), tr.status === 'declined' ? 'error' : 'ok');
  if (location.hash.includes('?')) location.hash = '#/app/transport';
});
on('tr-alt', (el) => { const tr = chooseAlternative(el.dataset.id!, el.dataset.cat as TransportCategory); toast(tr.status === 'requested' ? tx('Alternative requested', 'विकल्प माँगा गया') : tx('Still unavailable', 'अब भी उपलब्ध नहीं'), tr.status === 'requested' ? 'ok' : 'error'); });
on('tr-cancel', (el) => confirmDialog(tx('Cancel transport?', 'वाहन रद्द करें?'), tx('The provider will be notified. Your appointment stays as it is.', 'वाहन सेवा को सूचना जाएगी। अपॉइंटमेंट वैसी ही रहेगी।'), tx('Cancel transport', 'वाहन रद्द करें'), () => { cancelTransport(el.dataset.id!); toast(tx('Transport cancelled', 'वाहन रद्द')); }, { danger: true }));

// ---------------- provider dashboard ----------------
export function providerHome(): string {
  const s = getSession()!;
  const me = provider(s.actingAs)!;
  const mine = getDB().transports.filter((x) => x.providerId === me.id).sort((a, b) => (appointment(a.appointmentId)?.date ?? '').localeCompare(appointment(b.appointmentId)?.date ?? ''));
  const awaiting = mine.filter((x) => ['requested', 'needs_reconfirmation'].includes(x.status));
  const upcoming = mine.filter((x) => ['confirmed', 'pickup_confirmed', 'in_transit', 'arrived'].includes(x.status));
  const done = mine.filter((x) => ['completed', 'declined', 'cancelled'].includes(x.status));
  const row = (x: TransportRequest) => { const ap = appointment(x.appointmentId); return `<a class="req" href="#/app/request/${x.id}"><span class="req-ic">${icon(CAT_ICON[x.category], 22)}</span>
    <span class="req-main"><strong>${esc(firstNameInitial(patient(x.patientId).name))} · ${esc(x.pickup)} → ${esc(hospital(x.hospitalId).city)}</strong><small>${ap ? esc(fmtDate(ap.date, L(), { weekday: 'short', day: 'numeric', month: 'short' })) : ''} · ${t('q.leaveAt')} ${esc(fmtTime(x.departure, L()))} · ${x.distanceKm} km${x.wheelchair ? ' · ♿' : ''}${x.companionSeats ? ` · +${x.companionSeats}` : ''}</small></span>${trChip(x.status)}</a>`; };
  return `${pageHead(me.name, `${tx('Transport provider dashboard', 'वाहन सेवा डैशबोर्ड')} ${demoTag()}`, `<label class="switch"><input type="checkbox" data-change="prov-avail" ${me.available ? 'checked' : ''}><span>${me.available ? tx('Accepting requests', 'अनुरोध ले रहे हैं') : tx('Not accepting', 'अनुरोध नहीं ले रहे')}</span></label>`)}
  <div class="kpis reveal">
    <div class="kpi"><small>${tx('Awaiting response', 'जवाब बाकी')}</small><strong>${awaiting.length}</strong></div>
    <div class="kpi"><small>${tx('Upcoming journeys', 'आने वाली यात्राएँ')}</small><strong>${upcoming.length}</strong></div>
    <div class="kpi"><small>${tx('Completed', 'पूरी')}</small><strong>${mine.filter((x) => x.status === 'completed').length}</strong></div>
  </div>
  <p class="notice notice-teal tiny reveal">${icon('shield', 16)} ${tx('You see only what is needed to coordinate travel: first name, pickup, destination, time and accessibility needs. No medical details.', 'आपको केवल यात्रा के लिए ज़रूरी जानकारी दिखती है: पहला नाम, पिकअप, गंतव्य, समय और सुगमता ज़रूरतें। कोई चिकित्सा विवरण नहीं।')}</p>
  <section class="card reveal"><div class="card-head"><h2>${tx('Needs your response', 'आपका जवाब चाहिए')}</h2></div>${awaiting.length ? awaiting.map(row).join('') : `<p class="muted">${tx('No requests waiting.', 'कोई अनुरोध बाकी नहीं।')}</p>`}</section>
  <section class="card reveal"><div class="card-head"><h2>${tx('Upcoming', 'आने वाली')}</h2></div>${upcoming.length ? upcoming.map(row).join('') : `<p class="muted">${t('empty.generic')}</p>`}</section>
  <section class="card reveal adv"><div class="card-head"><h2>${tx('History', 'इतिहास')}</h2></div>${done.length ? done.map(row).join('') : `<p class="muted">${t('empty.generic')}</p>`}</section>`;
}
on('change:prov-avail', (el) => { setProviderAvailability(getSession()!.actingAs, (el as HTMLInputElement).checked); toast(t('toast.saved')); });

export function providerRequest(id: string): string {
  const s = getSession()!;
  const tr = transport(id);
  if (!tr || tr.providerId !== s.actingAs) return empty(tx('Request not found', 'अनुरोध नहीं मिला'), tx('It may be assigned to another provider.', 'यह किसी दूसरी वाहन सेवा को दिया गया हो सकता है।'), 'bus', `<a class="btn btn-primary" href="#/app/home">${t('btn.back')}</a>`);
  const ap = appointment(tr.appointmentId)!;
  const p = patient(tr.patientId), h = hospital(tr.hospitalId);
  const next: Record<string, ['pickup_confirmed' | 'in_transit' | 'arrived' | 'completed', string]> = {
    confirmed: ['pickup_confirmed', tx('Confirm pickup', 'पिकअप पक्का करें')], pickup_confirmed: ['in_transit', tx('Start journey', 'यात्रा शुरू')],
    in_transit: ['arrived', tx('Mark arrived', 'पहुँच गए')], arrived: ['completed', tx('Mark transport completed', 'यात्रा पूरी')],
  };
  return `<a href="#/app/home" class="back">${icon('back', 16)} ${t('btn.back')}</a>
  ${pageHead(`${tx('Journey', 'यात्रा')} ${tr.id}`, `${trChip(tr.status)} ${demoTag()}`)}
  ${tr.status === 'needs_reconfirmation' ? `<p class="notice notice-amber reveal">${icon('refresh', 18)} ${tx('The hospital appointment changed. Please reconfirm the new date and departure time.', 'अस्पताल अपॉइंटमेंट बदली है। नई तारीख़ और समय की दोबारा पुष्टि करें।')}</p>` : ''}
  <div class="grid g2">
    <section class="card reveal"><h2>${tx('Journey requirements', 'यात्रा की ज़रूरतें')}</h2>
      <dl class="dl">
        <dt>${tx('Passenger', 'यात्री')}</dt><dd>${esc(firstNameInitial(p.name))}</dd>
        <dt>${tx('Date', 'तारीख़')}</dt><dd class="big">${esc(fmtDate(ap.date, L(), { weekday: 'long', day: 'numeric', month: 'long' }))}</dd>
        <dt>${tf('pickup')}</dt><dd>${esc(tr.pickup)} · ${t('q.leaveAt')} <b>${esc(fmtTime(tr.departure, L()))}</b></dd>
        <dt>${tx('Drop at', 'छोड़ें')}</dt><dd>${esc(h.name)}, ${esc(h.city)} · ${tx('by', 'तक')} ${esc(fmtTime(ap.time, L()))} − ${tr.bufferMin}m</dd>
        <dt>${tx('Vehicle', 'वाहन')}</dt><dd>${esc(t('cat.' + tr.category))}${tr.wheelchair ? ` · <strong>♿ ${tx('wheelchair accessible required', 'व्हीलचेयर सुलभ ज़रूरी')}</strong>` : ''}</dd>
        <dt>${tx('Seats', 'सीटें')}</dt><dd>1 ${tx('passenger', 'यात्री')} + ${tr.companionSeats} ${tx('companion', 'साथी')}${tr.shared ? ` · ${tx('can share', 'साझा कर सकते हैं')}` : ''}</dd>
        <dt>${tx('Return', 'वापसी')}</dt><dd>${tr.returnJourney ? esc(fmtTime(tr.returnTime ?? '16:30', L())) : tx('Not needed', 'ज़रूरत नहीं')}</dd>
        <dt>${tx('Distance', 'दूरी')}</dt><dd>${tr.distanceKm} km · ~${dur(tr.durationMin)}</dd>
      </dl>
      <div class="actions-bar">
        ${['requested', 'needs_reconfirmation'].includes(tr.status) ? `<button class="btn btn-ghost" data-act="tr-decline" data-id="${tr.id}">${t('btn.decline')}</button><button class="btn btn-primary btn-lg" data-act="tr-accept" data-id="${tr.id}">${icon('check', 18)} ${tr.status === 'needs_reconfirmation' ? tx('Reconfirm journey', 'यात्रा दोबारा पक्की करें') : tx('Accept and confirm journey', 'यात्रा स्वीकार और पक्की करें')}</button>` : ''}
        ${next[tr.status] ? `<button class="btn btn-primary" data-act="tr-step" data-id="${tr.id}" data-to="${next[tr.status][0]}">${next[tr.status][1]}</button>` : ''}
      </div>
    </section>
    <div class="stack">${routeViz(p, h, tr)}
      <section class="card reveal"><h2>${tx('Updates', 'अपडेट')}</h2><ul class="hist">${[...tr.history].reverse().map((hh) => `<li><span class="hist-dot"></span><div><strong>${esc(t('tr.' + hh.label))}</strong><small>${esc(hh.by)} · ${esc(fmtDateTime(hh.at, L()))}</small>${hh.note ? `<p class="tiny">${esc(hh.note)}</p>` : ''}</div></li>`).join('')}</ul></section>
    </div>
  </div>`;
}
on('tr-accept', (el) => { respondTransport(el.dataset.id!, true); toast(tx('Journey confirmed. Patient and health worker notified.', 'यात्रा पक्की। मरीज़ और स्वास्थ्य कार्यकर्ता को सूचना गई।')); });
on('tr-decline', (el) => confirmDialog(tx('Decline this journey?', 'यह यात्रा अस्वीकार करें?'), tx('CareLink will notify the patient and health worker and show alternatives.', 'CareLink मरीज़ और स्वास्थ्य कार्यकर्ता को सूचना देकर विकल्प दिखाएगा।'), t('btn.decline'), (v) => { respondTransport(el.dataset.id!, false, v); toast(tx('Declined', 'अस्वीकृत')); }, { danger: true, input: tx('Reason', 'कारण') }));
on('tr-step', (el) => { updateJourney(el.dataset.id!, el.dataset.to as 'completed'); toast(t('toast.saved')); });

export function providerAvailability(): string {
  const me = provider(getSession()!.actingAs)!;
  return `${pageHead(t('nav.availability'))}
  <section class="card reveal"><label class="switch big"><input type="checkbox" data-change="prov-avail" ${me.available ? 'checked' : ''}><span>${me.available ? tx('Available for new requests', 'नए अनुरोधों के लिए उपलब्ध') : tx('Unavailable: CareLink will route requests to other providers', 'अनुपलब्ध: CareLink अनुरोध दूसरी सेवाओं को भेजेगा')}</span></label>
  <dl class="dl"><dt>${tx('Vehicle types', 'वाहन प्रकार')}</dt><dd>${me.categories.map((c) => esc(t('cat.' + c))).join(', ')}</dd><dt>${tx('Seats', 'सीटें')}</dt><dd>${me.seats}</dd><dt>${tx('Wheelchair vehicles', 'व्हीलचेयर वाहन')}</dt><dd>${me.wheelchairVehicles}</dd><dt>${tx('Base', 'आधार')}</dt><dd>${esc(me.baseVillage)}</dd></dl></section>`;
}

