// Admin and impact analytics. Every number is calculated from the demo records in the
// store at render time; nothing is hardcoded. All values are DEMO analytics.
import { t, tx, getLang } from '../i18n';
import { icon, on, pageHead, demoTag } from '../ui/core';
import { getDB, setGuide, getGuide, patient, ORDER } from '../store';
import type { Referral } from '../types';
import { esc, download, fmtDate, addDays, ymd } from '../util';
import { printHtml } from './pass';
import { PRINT_CSS } from './referrals';

let range = 90;
let tableView = false;

const hoursBetween = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 3600000;
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

export function computeStats(days: number) {
  const db = getDB();
  const since = days ? Date.now() - days * 86400000 : 0;
  const refs = db.referrals.filter((r) => r.status !== 'draft' && new Date(r.createdAt).getTime() >= since);
  const ids = new Set(refs.map((r) => r.id));
  const appts = db.appointments.filter((a) => ids.has(a.referralId));
  const trs = db.transports.filter((x) => ids.has(x.referralId));
  const completed = refs.filter((r) => ['visit_completed', 'follow_up_scheduled'].includes(r.status));
  const pending = refs.filter((r) => ['submitted', 'under_review', 'accepted', 'appointment_requested'].includes(r.status));
  const confirmedAppts = appts.filter((a) => ['confirmed', 'completed'].includes(a.status));
  const fulfilled = trs.filter((x) => ['confirmed', 'pickup_confirmed', 'in_transit', 'arrived', 'completed'].includes(x.status));
  const declined = trs.filter((x) => x.status === 'declined' || x.history.some((h) => h.label === 'declined'));
  const coord: number[] = [];
  for (const r of refs) {
    const sub = r.history.find((h) => h.label === 'submitted');
    const conf = r.history.find((h) => h.label === 'appointment_confirmed');
    if (sub && conf) coord.push(hoursBetween(sub.at, conf.at));
  }
  const avgCoord = coord.length ? coord.reduce((a, b) => a + b, 0) / coord.length : 0;
  // weekly series (last 10 weeks)
  const weeks = Array.from({ length: 10 }, (_, i) => { const start = addDays(new Date(), -7 * (10 - i)); return { start, label: fmtDate(ymd(start), getLang(), { day: 'numeric', month: 'short' }), refs: 0, confirmed: 0, cancelled: 0 }; });
  const wk = (iso: string) => { const tm = new Date(iso).getTime(); return weeks.findIndex((w, i) => tm >= w.start.getTime() && (i === weeks.length - 1 || tm < weeks[i + 1].start.getTime())); };
  for (const r of db.referrals.filter((x) => x.status !== 'draft')) { const i = wk(r.createdAt); if (i >= 0) weeks[i].refs++; }
  for (const a of db.appointments) for (const h of a.history) { const i = wk(h.at); if (i < 0) continue; if (h.label === 'confirmed') weeks[i].confirmed++; if (h.label === 'cancelled') weeks[i].cancelled++; }
  const byVillage = new Map<string, number>();
  for (const r of refs) { const v = patient(r.patientId)?.village ?? 'Unknown'; byVillage.set(v, (byVillage.get(v) ?? 0) + 1); }
  const now = Date.now();
  const bottlenecks = [
    { k: tx('Awaiting hospital review > 48 h', 'अस्पताल जाँच 48 घंटे से ज़्यादा'), n: refs.filter((r) => ['submitted', 'under_review'].includes(r.status) && now - new Date(r.updatedAt).getTime() > 48 * 3600000).length },
    { k: tx('Hospital asked for information', 'अस्पताल ने जानकारी माँगी'), n: refs.filter((r) => r.infoRequest && !r.infoRequest.answered).length },
    { k: tx('Accepted, no appointment yet', 'स्वीकृत, अपॉइंटमेंट नहीं'), n: refs.filter((r) => r.status === 'accepted').length },
    { k: tx('Confirmed, no transport', 'पक्की, वाहन नहीं'), n: refs.filter((r) => r.status === 'appointment_confirmed' && !db.transports.some((x) => x.id === r.transportId && !['cancelled'].includes(x.status))).length },
    { k: tx('Transport declined', 'वाहन अस्वीकृत'), n: trs.filter((x) => x.status === 'declined').length },
    { k: tx('Transport needs reconfirmation', 'वाहन दोबारा पुष्टि'), n: trs.filter((x) => x.status === 'needs_reconfirmation').length },
  ];
  const funnel = ORDER.slice(1).map((s) => ({ s, n: refs.filter((r) => ORDER.indexOf(r.status) >= ORDER.indexOf(s)).length }));
  return { refs, appts, trs, completed, pending, confirmedAppts, fulfilled, declined, avgCoord, coordN: coord.length, weeks, byVillage, bottlenecks, funnel,
    cancelled: appts.filter((a) => a.status === 'cancelled').length };
}

function hbar(rows: { label: string; n: number }[], unit = '') {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return `<div class="hbars">${rows.map((r) => `<div class="hbar" tabindex="0" data-tip="${esc(r.label)}: ${r.n}${unit}"><span class="hbar-l">${esc(r.label)}</span><span class="hbar-t"><i style="--w:${(r.n / max) * 100}%"></i></span><span class="hbar-v">${r.n}</span></div>`).join('')}</div>`;
}

function columns(weeks: ReturnType<typeof computeStats>['weeks']) {
  const W = 560, H = 200, pad = 28;
  const max = Math.max(1, ...weeks.map((w) => Math.max(w.confirmed, w.cancelled)));
  const gw = (W - pad) / weeks.length;
  const bw = Math.min(14, gw / 2 - 3);
  const y = (v: number) => H - 24 - (v / max) * (H - 44);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tx('Weekly confirmed and cancelled appointments', 'साप्ताहिक पक्की और रद्द अपॉइंटमेंट'))}">
    ${[0, 0.5, 1].map((f) => `<line x1="${pad}" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" class="grid-l"/><text x="${pad - 6}" y="${y(max * f) + 4}" text-anchor="end" class="axis-t">${Math.round(max * f)}</text>`).join('')}
    ${weeks.map((w, i) => { const x = pad + i * gw + gw / 2; return `<g class="col-g" tabindex="0" data-tip="${esc(tx('Week of', 'सप्ताह'))} ${esc(w.label)}: ${w.confirmed} ${esc(tx('confirmed', 'पक्की'))}, ${w.cancelled} ${esc(tx('cancelled', 'रद्द'))}">
      <rect x="${x - gw / 2}" y="0" width="${gw}" height="${H - 20}" class="hit"/>
      <path d="${bar(x - bw - 1, y(w.confirmed), bw, H - 24)}" class="s1 grow"/>
      <path d="${bar(x + 1, y(w.cancelled), bw, H - 24)}" class="s2 grow"/>
      ${i % 2 === 0 ? `<text x="${x}" y="${H - 6}" text-anchor="middle" class="axis-t">${esc(w.label)}</text>` : ''}</g>`; }).join('')}
  </svg>
  <p class="legend"><i class="lgd s1"></i>${tx('Confirmed', 'पक्की')} <i class="lgd s2"></i>${tx('Cancelled', 'रद्द')}</p>`;
}
function bar(x: number, y: number, w: number, base: number) {
  const h = base - y;
  if (h <= 0) return '';
  const r = Math.min(4, h, w / 2);
  return `M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z`;
}

function area(weeks: ReturnType<typeof computeStats>['weeks']) {
  const W = 560, H = 180, pad = 28;
  const max = Math.max(1, ...weeks.map((w) => w.refs));
  const x = (i: number) => pad + (i / (weeks.length - 1)) * (W - pad - 10);
  const y = (v: number) => H - 24 - (v / max) * (H - 44);
  const line = weeks.map((w, i) => `${i ? 'L' : 'M'}${x(i)} ${y(w.refs)}`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tx('Referrals created per week', 'प्रति सप्ताह रेफ़रल'))}">
    ${[0, 1].map((f) => `<line x1="${pad}" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" class="grid-l"/><text x="${pad - 6}" y="${y(max * f) + 4}" text-anchor="end" class="axis-t">${Math.round(max * f)}</text>`).join('')}
    <path d="${line}L${x(weeks.length - 1)} ${H - 24}L${x(0)} ${H - 24}Z" class="area-f"/>
    <path d="${line}" class="line s1-stroke draw" pathLength="100"/>
    ${weeks.map((w, i) => `<g tabindex="0" class="pt-g" data-tip="${esc(w.label)}: ${w.refs} ${esc(tx('referrals', 'रेफ़रल'))}"><rect x="${x(i) - 20}" y="0" width="40" height="${H}" class="hit"/><circle cx="${x(i)}" cy="${y(w.refs)}" r="4.5" class="dot"/>${i % 3 === 0 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="axis-t">${esc(w.label)}</text>` : ''}</g>`).join('')}
  </svg>`;
}

function ring(p: number, label: string) {
  const r = 34, c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 84 84" class="ring" role="img" aria-label="${esc(label)} ${p}%"><circle cx="42" cy="42" r="${r}" class="ring-bg"/><circle cx="42" cy="42" r="${r}" class="ring-fg" style="--dash:${(p / 100) * c};--c:${c}"/><text x="42" y="47" text-anchor="middle">${p}%</text></svg>`;
}

export function analyticsView(): string {
  if (!getGuide().analyticsSeen && getGuide().active) setTimeout(() => setGuide({ analyticsSeen: true }), 400);
  const s = computeStats(range);
  const fr = pct(s.fulfilled.length, s.fulfilled.length + s.trs.filter((x) => x.status === 'declined').length);
  const cr = pct(s.completed.length, s.refs.length);
  const kpis = [
    [tx('Demo referrals', 'डेमो रेफ़रल'), s.refs.length, 'file', ''],
    [tx('Confirmed appointments', 'पक्की अपॉइंटमेंट'), s.confirmedAppts.length, 'calendar', ''],
    [tx('Completed visits', 'पूरी मुलाक़ातें'), s.completed.length, 'check', ''],
    [tx('Pending referrals', 'बाकी रेफ़रल'), s.pending.length, 'clock', ''],
    [tx('Avg. coordination time', 'औसत समन्वय समय'), s.coordN ? `${Math.round(s.avgCoord)} h` : '—', 'activity', tx(`submitted → appointment confirmed, n=${s.coordN}`, `भेजा → अपॉइंटमेंट पक्की, n=${s.coordN}`)],
  ];
  return `${pageHead(t('nav.analytics'), `${tx('Calculated live from this browser’s demo records. Not real-world impact data.', 'इस ब्राउज़र के डेमो रिकॉर्ड से गणना। यह वास्तविक प्रभाव डेटा नहीं है।')} ${demoTag(tx('Demo analytics', 'डेमो विश्लेषण'))}`,
    `<button class="btn btn-ghost" data-act="an-csv">${icon('download', 16)} CSV</button><button class="btn btn-ghost" data-act="an-print">${icon('print', 16)} ${tx('Summary', 'सारांश')}</button>`)}
  <div class="toolbar reveal" role="group" aria-label="${tx('Date range', 'तारीख़ सीमा')}">
    <div class="seg">${[[7, tx('7 days', '7 दिन')], [30, tx('30 days', '30 दिन')], [90, tx('90 days', '90 दिन')], [0, tx('All', 'सभी')]].map(([d, l]) => `<button class="${range === d ? 'on' : ''}" aria-pressed="${range === d}" data-act="an-range" data-d="${d}">${l}</button>`).join('')}</div>
    <label class="check"><input type="checkbox" data-change="an-table" ${tableView ? 'checked' : ''}> ${tx('Show tables instead of charts', 'चार्ट की जगह तालिका')}</label>
  </div>
  <div class="kpis kpis-5 reveal">${kpis.map(([l, v, ic, sub]) => `<div class="kpi"><span class="kpi-ic">${icon(ic as string, 18)}</span><small>${l}</small><strong data-count="${typeof v === 'number' ? v : ''}">${v}</strong>${sub ? `<small class="muted">${sub}</small>` : ''}</div>`).join('')}</div>
  <div class="grid g2">
    <section class="card reveal rings"><div>${ring(fr, 'Transport fulfilment')}<p><strong>${tx('Transport fulfilment', 'वाहन पूर्ति')}</strong><small>${s.fulfilled.length} ${tx('confirmed of', 'पक्के, कुल')} ${s.fulfilled.length + s.trs.filter((x) => x.status === 'declined').length} ${tx('answered requests', 'जवाब दिए अनुरोध')}</small></p></div>
      <div>${ring(cr, 'Referral completion')}<p><strong>${tx('Referral completion', 'रेफ़रल पूर्णता')}</strong><small>${s.completed.length} ${tx('of', 'में से')} ${s.refs.length} ${tx('reached visit completed', 'मुलाक़ात पूरी तक')}</small></p></div></section>
    <section class="card reveal"><div class="card-head"><h2>${tx('Referral funnel', 'रेफ़रल फ़नल')}</h2></div>
      ${tableView ? table(['Stage', 'Referrals reaching'], s.funnel.map((f) => [t('st.' + f.s), f.n])) : hbar(s.funnel.map((f) => ({ label: t('st.' + f.s), n: f.n })))}</section>
    <section class="card reveal"><div class="card-head"><h2>${tx('Referrals created per week', 'प्रति सप्ताह रेफ़रल')}</h2><small class="muted">${tx('last 10 weeks', 'पिछले 10 सप्ताह')}</small></div>
      ${tableView ? table(['Week of', 'Referrals'], s.weeks.map((w) => [w.label, w.refs])) : area(s.weeks)}</section>
    <section class="card reveal"><div class="card-head"><h2>${tx('Appointment cancellation trend', 'अपॉइंटमेंट रद्द होने का रुझान')}</h2><small class="muted">${s.cancelled} ${tx('cancelled in range', 'सीमा में रद्द')}</small></div>
      ${tableView ? table(['Week of', 'Confirmed', 'Cancelled'], s.weeks.map((w) => [w.label, w.confirmed, w.cancelled])) : columns(s.weeks)}</section>
    <section class="card reveal"><div class="card-head"><h2>${tx('Geographic distribution', 'भौगोलिक वितरण')}</h2><small class="muted">${tx('referrals by village (fictional)', 'गाँव अनुसार (काल्पनिक)')}</small></div>
      ${tableView ? table(['Village', 'Referrals'], [...s.byVillage.entries()].sort((a, b) => b[1] - a[1])) : hbar([...s.byVillage.entries()].sort((a, b) => b[1] - a[1]).map(([label, n]) => ({ label, n })))}</section>
    <section class="card reveal"><div class="card-head"><h2>${icon('alert', 18)} ${tx('Logistical bottlenecks now', 'अभी की रुकावटें')}</h2></div>
      ${tableView ? table(['Bottleneck', 'Count'], s.bottlenecks.map((b) => [b.k, b.n])) : hbar(s.bottlenecks.map((b) => ({ label: b.k, n: b.n })))}</section>
  </div>`;
}

function table(head: string[], rows: (string | number)[][]) {
  return `<div class="table-wrap"><table class="table"><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

on('an-range', (el) => { range = Number(el.dataset.d); window.dispatchEvent(new Event('ac:render')); });
on('change:an-table', (el) => { tableView = (el as HTMLInputElement).checked; window.dispatchEvent(new Event('ac:render')); });
on('an-csv', () => {
  const rows: (string | number)[][] = [['referral_id', 'created', 'status', 'department', 'hospital_id', 'village', 'appointment_status', 'transport_status']];
  const db = getDB();
  for (const r of db.referrals as Referral[]) {
    const a = db.appointments.find((x) => x.id === r.appointmentId); const tr = db.transports.find((x) => x.id === r.transportId);
    rows.push([r.id, r.createdAt, r.status, r.department, r.hospitalId, patient(r.patientId).village, a?.status ?? '', tr?.status ?? '']);
  }
  download('accesscare-demo-referrals.csv', '# DEMO DATA: fictional records\n' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
});
on('an-print', () => {
  const s = computeStats(range);
  printHtml(`<div class="print-doc"><h1>AccessCare coordination summary (demo)</h1><p class="demo-note">Calculated from fictional demo records. Range: ${range ? `last ${range} days` : 'all time'}.</p>
    <table><tr><th>Demo referrals</th><td>${s.refs.length}</td></tr><tr><th>Confirmed appointments</th><td>${s.confirmedAppts.length}</td></tr><tr><th>Completed visits</th><td>${s.completed.length}</td></tr><tr><th>Pending referrals</th><td>${s.pending.length}</td></tr>
    <tr><th>Transport fulfilment</th><td>${pct(s.fulfilled.length, s.fulfilled.length + s.trs.filter((x) => x.status === 'declined').length)}%</td></tr><tr><th>Referral completion</th><td>${pct(s.completed.length, s.refs.length)}%</td></tr>
    <tr><th>Avg. coordination time</th><td>${s.coordN ? Math.round(s.avgCoord) + ' h' : '—'}</td></tr></table>
    <h2>Bottlenecks</h2><table>${s.bottlenecks.map((b) => `<tr><th>${esc(b.k)}</th><td>${b.n}</td></tr>`).join('')}</table></div>`, PRINT_CSS);
});

// Shared hover/focus tooltip for chart marks.
let tip: HTMLDivElement | null = null;
function showTip(el: HTMLElement) {
  if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); }
  tip.textContent = el.dataset.tip!;
  const r = el.getBoundingClientRect();
  tip.style.left = `${r.left + r.width / 2 + window.scrollX}px`;
  tip.style.top = `${r.top + window.scrollY - 8}px`;
  tip.classList.add('on');
}
const hideTip = () => tip?.classList.remove('on');
document.addEventListener('mouseover', (e) => { const el = (e.target as Element).closest?.('[data-tip]') as HTMLElement | null; if (el) showTip(el); else hideTip(); });
document.addEventListener('focusin', (e) => { const el = (e.target as Element).closest?.('[data-tip]') as HTMLElement | null; if (el) showTip(el); else hideTip(); });
