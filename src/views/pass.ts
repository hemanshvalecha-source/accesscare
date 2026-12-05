// Digital Journey Pass: printable, downloadable, offline-friendly.
// The QR code encodes only an opaque token (e.g. ACP-7K3Q...), never personal or medical data.
import QR from 'qrcode';
import { t, tx, getLang } from '../i18n';
import { icon, on, toast, pageHead, empty, trChip, apChip, iconUrl } from '../ui/core';
import {
  getDB, getSession, patient, hospital, worker, dept, referral, appointment, transport, provider, ensurePass, recordPassDownload,
  saveOffline, offlineCopies, caregiverScopes,
} from '../store';
import type { Referral } from '../types';
import { esc, fmtDate, fmtTime, download } from '../util';

export function qrSvg(text: string, size = 148): string {
  const q = QR.create(text, { errorCorrectionLevel: 'M' });
  const n = q.modules.size;
  const cell = size / (n + 8);
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.modules.get(x, y)) d += `M${((x + 4) * cell).toFixed(2)} ${((y + 4) * cell).toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="QR code with opaque reference ${esc(text)}"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#083B50"/></svg>`;
}

function passCard(r: Referral, forFile = false): string {
  const p = patient(r.patientId), h = hospital(r.hospitalId), w = worker(r.workerId);
  const ap = appointment(r.appointmentId), tr = transport(r.transportId);
  const pass = ensurePass(r.id);
  const L = forFile ? 'en' : getLang();
  const confirmed = ap?.status === 'confirmed';
  const T = (en: string, hi: string) => (L === 'hi' ? hi : en);
  return `<article class="jpass" aria-label="AccessCare Journey Pass">
    <header class="jp-head">
      <img src="${iconUrl}" alt="" width="40" height="40">
      <div><strong>AccessCare</strong><span>${T('Journey Pass', 'यात्रा पास')}</span></div>
      <span class="jp-demo">${T('DEMO · fictional', 'डेमो · काल्पनिक')}</span>
    </header>
    <div class="jp-body">
      <div class="jp-main">
        <p class="jp-label">${T('Patient (demo)', 'मरीज़ (डेमो)')}</p><p class="jp-val">${esc(p.name)}</p>
        <p class="jp-label">${T('Referral ID', 'रेफ़रल आईडी')}</p><p class="jp-val mono">${esc(r.id)}</p>
        <div class="jp-grid">
          <div><p class="jp-label">${T('Where', 'कहाँ')}</p><p class="jp-val">${esc(h.name)}</p><p class="jp-sub">${esc(dept(r.department).name)} · ${esc(h.city)}</p></div>
          <div><p class="jp-label">${T('When', 'कब')}</p><p class="jp-val">${ap && ap.status !== 'cancelled' ? esc(fmtDate(ap.date, L, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })) : '—'}</p><p class="jp-sub">${ap && ap.status !== 'cancelled' ? `${T('Appointment', 'अपॉइंटमेंट')} ${esc(fmtTime(ap.time, L))}` : ''} ${forFile ? `(${esc(ap ? t('ap.' + ap.status) : 'not scheduled')})` : ap ? apChip(ap.status) : ''}</p></div>
          <div><p class="jp-label">${T('How', 'कैसे')}</p><p class="jp-val">${tr && tr.status !== 'cancelled' ? esc(t('cat.' + tr.category)) : T('Not arranged', 'तय नहीं')}</p>
            <p class="jp-sub">${tr && tr.status !== 'cancelled' ? `${T('Pickup', 'पिकअप')}: ${esc(tr.pickup)}<br>${T('Leave at', 'निकलें')} <b>${esc(fmtTime(tr.departure, L))}</b> · ${esc(provider(tr.providerId)?.name ?? '')}` : ''}</p>
            <p class="jp-sub">${tr ? (forFile ? esc(t('tr.' + tr.status)) : trChip(tr.status)) : ''}</p></div>
        </div>
        <p class="jp-label">${T('Preparation (from clinician)', 'तैयारी (डॉक्टर से)')}</p><p class="jp-prep">${esc(r.preparation)}</p>
        <p class="jp-label">${T('Support contact', 'सहायता संपर्क')}</p><p class="jp-sub">${esc(w.name)}, ${esc(w.centre)} · ${esc(w.phone)}</p>
      </div>
      <div class="jp-qr">${qrSvg(pass.token)}<p class="mono">${esc(pass.token)}</p><p class="jp-sub">${T('Opaque reference only. No personal or medical data.', 'केवल गुप्त संदर्भ। कोई निजी या चिकित्सा डेटा नहीं।')}</p></div>
    </div>
    <footer class="jp-foot">${!confirmed ? `<strong>${T('Not final: the appointment is not confirmed yet.', 'अंतिम नहीं: अपॉइंटमेंट अभी पक्की नहीं।')}</strong> ` : ''}${T('Medical emergency? Call 112. This pass is not an emergency booking.', 'आपातकाल? 112 पर कॉल करें। यह पास आपातकालीन बुकिंग नहीं है।')}</footer>
  </article>`;
}

const PASS_CSS = `body{font-family:system-ui,-apple-system,Segoe UI,sans-serif;background:#F8FAFC;color:#083B50;margin:0;padding:24px}
.jpass{max-width:760px;margin:auto;background:#fff;border:2px solid #083B50;border-radius:18px;overflow:hidden}
.jp-head{display:flex;gap:12px;align-items:center;background:#083B50;color:#fff;padding:14px 18px}.jp-head div{display:flex;flex-direction:column}.jp-head span{font-size:13px;opacity:.85}
.jp-demo{margin-left:auto;background:#FFD27A;color:#5a3b00;border-radius:999px;padding:4px 10px;font-weight:700;font-size:12px;opacity:1!important}
.jp-body{display:flex;gap:20px;padding:18px;flex-wrap:wrap}.jp-main{flex:1 1 360px}.jp-qr{flex:0 0 170px;text-align:center}
.jp-label{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#4b6b78;margin:10px 0 2px}.jp-val{font-size:18px;font-weight:700;margin:0}.jp-sub{font-size:13px;margin:2px 0;color:#26495a}
.jp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;background:#E8F8F5;border-radius:12px;padding:10px 12px;margin-top:10px}.jp-prep{margin:0;font-size:14px}
.jp-foot{background:#E8F8F5;padding:10px 18px;font-size:12px}.mono{font-family:ui-monospace,Menlo,monospace}.chip{font-size:12px}
@media print{body{padding:0;background:#fff}}@media(max-width:600px){.jp-grid{grid-template-columns:1fr}}`;

export function passFileHtml(r: Referral): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AccessCare Journey Pass ${esc(r.id)}</title><style>${PASS_CSS}</style></head><body>${passCard(r, true)}<p style="text-align:center;font-size:12px;color:#4b6b78">Saved ${new Date().toLocaleString('en-IN')}. This file works offline. Demonstration data only.</p></body></html>`;
}

function pickReferral(): Referral | undefined {
  const s = getSession()!;
  const db = getDB();
  const pids = s.role === 'caregiver' ? db.caregivers.filter((c) => c.caregiverId === s.actingAs && c.status === 'active' && caregiverScopes(s.actingAs, c.patientId).includes('transport')).map((c) => c.patientId) : [s.actingAs];
  return db.referrals.filter((r) => pids.includes(r.patientId) && r.appointmentId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

export function passView(id?: string): string {
  const s = getSession()!;
  const r = id ? referral(id) : pickReferral();
  const allowed = r && (s.role === 'patient' ? r.patientId === s.actingAs : s.role === 'caregiver' ? caregiverScopes(s.actingAs, r.patientId).includes('transport') : s.role === 'worker' ? r.workerId === s.actingAs : false);
  const copies = offlineCopies();
  if (!r || !allowed) {
    return `${pageHead(t('nav.pass'))}${empty(tx('No Journey Pass yet', 'अभी कोई यात्रा पास नहीं'), tx('A pass is created once the hospital confirms an appointment.', 'अस्पताल के अपॉइंटमेंट पक्की करने पर पास बनता है।'), 'ticket')}
    ${Object.keys(copies).length ? `<p class="center">${tx('Saved offline copies are available below.', 'ऑफ़लाइन सहेजी प्रतियाँ नीचे हैं।')}</p>${offlineList(copies)}` : ''}`;
  }
  return `${pageHead(t('nav.pass'), tx('Print it or keep it on your phone. It works without internet.', 'छापें या फ़ोन में रखें। बिना इंटरनेट काम करता है।'),
    `<button class="btn btn-primary" data-act="pass-download" data-id="${r.id}">${icon('download', 18)} ${t('btn.download')}</button>
     <button class="btn btn-ghost" data-act="pass-print" data-id="${r.id}">${icon('print', 18)} ${t('btn.print')}</button>
     <button class="btn btn-ghost" data-act="pass-offline" data-id="${r.id}">${icon('wifi', 18)} ${tx('Save offline', 'ऑफ़लाइन सहेजें')}</button>
     <button class="btn btn-ghost" data-act="read-pass">${icon('speaker', 18)} ${t('btn.readAloud')}</button>`)}
  <div class="pass-wrap reveal" id="pass-card">${passCard(r)}</div>
  ${Object.keys(copies).length ? `<section class="card reveal"><h2>${tx('Offline copies on this device', 'इस डिवाइस पर ऑफ़लाइन प्रतियाँ')}</h2>${offlineList(copies)}</section>` : ''}`;
}

function offlineList(copies: Record<string, string>) {
  return `<ul class="list">${Object.keys(copies).map((k) => `<li>${icon('ticket', 18)}<div><strong class="mono">${esc(k)}</strong></div><button class="btn btn-ghost btn-sm" data-act="pass-open-offline" data-k="${esc(k)}">${t('btn.view')}</button></li>`).join('')}</ul>`;
}

export function printHtml(inner: string, css = '') {
  let root = document.getElementById('print-root');
  if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
  root.innerHTML = (css ? `<style>${css}</style>` : '') + inner;
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); root!.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(() => { try { window.print(); } catch { toast(tx('Printing is blocked here. Use Download instead.', 'यहाँ प्रिंट बंद है। डाउनलोड करें।'), 'error'); } setTimeout(done, 1500); }, 50);
}

on('pass-download', (el) => {
  const r = referral(el.dataset.id!)!;
  download(`AccessCare-Journey-Pass-${r.id}.html`, passFileHtml(r), 'text/html');
  recordPassDownload(r.id);
  toast(tx('Journey Pass downloaded. Open the file any time, even offline.', 'यात्रा पास डाउनलोड हुआ। फ़ाइल कभी भी, बिना इंटरनेट भी खोलें।'));
});
on('pass-print', (el) => {
  const r = referral(el.dataset.id!)!;
  recordPassDownload(r.id);
  printHtml(passCard(r, true), PASS_CSS);
});
on('pass-offline', (el) => {
  const r = referral(el.dataset.id!)!;
  saveOffline(r.id, passFileHtml(r));
  toast(t('offline.saved'));
});
on('pass-open-offline', (el) => {
  const html = offlineCopies()[el.dataset.k!];
  if (!html) return;
  const w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); } else download(`AccessCare-Journey-Pass-${el.dataset.k}.html`, html, 'text/html');
});
on('read-pass', async () => {
  const { speak } = await import('../a11y');
  const el = document.querySelector('#pass-card .jp-main') as HTMLElement | null;
  if (el) speak(el.innerText.replace(/\s+/g, ' '));
});
