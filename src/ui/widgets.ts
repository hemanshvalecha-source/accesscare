// Reusable composite widgets: referral timeline, route visual, slot picker, map.
import { t, tx, getLang } from '../i18n';
import { icon } from './core';
import { ORDER, getDB, hospital, patient, openSlots } from '../store';
import type { Referral, TransportRequest, Hospital, Patient, Slot } from '../types';
import { esc, fmtDate, fmtDateTime, fmtTime } from '../util';

const lastSeen = new Map<string, number>();

/** Animated nine-stage referral timeline. Animates from the last status this browser rendered. */
export function refTimeline(r: Referral, compact = false): string {
  const idx = ORDER.indexOf(r.status);
  const from = lastSeen.get(r.id) ?? Math.max(0, idx - 1);
  lastSeen.set(r.id, idx);
  const when = (s: string) => [...r.history].reverse().find((h) => h.label === s);
  return `<ol class="tl ${compact ? 'tl-compact' : ''}" data-from="${from}" data-to="${idx}" style="--n:${ORDER.length}" aria-label="${esc(tx('Referral progress', 'रेफ़रल की प्रगति'))}">
    <span class="tl-track" aria-hidden="true"><i></i></span>
    ${ORDER.map((s, i) => {
      const h = when(s);
      const state = i < idx ? 'done' : i === idx ? 'current' : 'todo';
      return `<li class="tl-item ${state}" style="--i:${i}" ${i === idx ? 'aria-current="step"' : ''}>
        <span class="tl-dot">${i < idx || (i === idx && i === ORDER.length - 1) ? icon('check', 14) : i + 1}</span>
        <span class="tl-label">${esc(t('st.' + s))}</span>
        ${!compact && h && i <= idx ? `<span class="tl-time">${esc(fmtDateTime(h.at, getLang()))}</span>` : ''}
      </li>`;
    }).join('')}
  </ol>`;
}

export function animateTimelines(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('.tl[data-to]').forEach((el) => {
    const from = Number(el.dataset.from), to = Number(el.dataset.to);
    const n = ORDER.length - 1;
    el.style.setProperty('--p', String(from / n));
    requestAnimationFrame(() => requestAnimationFrame(() => el.style.setProperty('--p', String(to / n))));
    if (to > from) el.classList.add('tl-advanced');
  });
}

/** Illustrative route visual (not GPS): pickup and destination markers over a stylised map. */
export function routeViz(p: Patient, h: Hospital, tr?: Pick<TransportRequest, 'distanceKm' | 'durationMin' | 'departure' | 'status'>): string {
  const x1 = 20 + p.map.x * 5.6, y1 = 20 + p.map.y * 3.4, x2 = 20 + h.map.x * 5.6, y2 = 20 + h.map.y * 3.4;
  const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - 40;
  const d = `M${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`;
  return `<figure class="route">
    <svg viewBox="0 0 600 270" role="img" aria-label="${esc(tx(`Illustrative route from ${p.village} to ${h.name}`, `${p.village} से ${h.name} तक का सांकेतिक मार्ग`))}">
      <rect width="600" height="270" rx="18" class="map-bg"/>
      <g class="map-grid">${Array.from({ length: 11 }, (_, i) => `<path d="M${i * 60} 0V270"/>`).join('')}${Array.from({ length: 5 }, (_, i) => `<path d="M0 ${i * 60}H600"/>`).join('')}</g>
      <path d="M0 200 C 120 170 200 230 330 190 S 520 120 600 140" class="map-river"/>
      <path d="${d}" class="route-line"/>
      <path d="${d}" class="route-anim" pathLength="100"/>
      <g transform="translate(${x1} ${y1})" class="mk mk-a"><circle r="11"/><text y="4" text-anchor="middle">A</text></g>
      <g transform="translate(${x2} ${y2})" class="mk mk-b"><circle r="11"/><text y="4" text-anchor="middle">B</text></g>
      <text x="${x1}" y="${y1 + 28}" text-anchor="middle" class="mk-label">${esc(p.village)}</text>
      <text x="${x2}" y="${y2 + 28}" text-anchor="middle" class="mk-label">${esc(h.city)}</text>
    </svg>
    <figcaption>${icon('info', 14)} ${tx('Illustrative map for the demo, not GPS navigation.', 'डेमो के लिए सांकेतिक नक्शा, GPS नहीं।')}
      ${tr ? ` · ${tr.distanceKm} km · ~${Math.floor(tr.durationMin / 60)}h ${tr.durationMin % 60}m · ${t('q.leaveAt')} ${fmtTime(tr.departure, getLang())}` : ''}</figcaption>
  </figure>`;
}

/** Grouped-by-date slot picker as radio buttons. */
export function slotPicker(hospitalId: string, department: string, name = 'slot', limitDays = 8): string {
  const slots = openSlots(hospitalId, department);
  if (!slots.length) return `<p class="notice notice-amber">${tx('No open slots listed. The hospital can add sessions in Availability.', 'कोई खाली समय नहीं। अस्पताल उपलब्धता में सत्र जोड़ सकता है।')}</p>`;
  const byDate = new Map<string, Slot[]>();
  for (const s of slots) { if (!byDate.has(s.date)) byDate.set(s.date, []); byDate.get(s.date)!.push(s); }
  const dates = [...byDate.keys()].slice(0, limitDays);
  return `<fieldset class="slots"><legend>${tx('Available specialist slots', 'उपलब्ध विशेषज्ञ समय')}</legend>
    ${dates.map((d) => `<div class="slot-day"><span class="slot-date">${esc(fmtDate(d, getLang(), { weekday: 'short', day: 'numeric', month: 'short' }))}</span>
      <div class="slot-row">${byDate.get(d)!.map((s) => `<label class="slot"><input type="radio" name="${name}" value="${s.id}" required>
        <span><strong>${esc(fmtTime(s.time, getLang()))}</strong><small>${esc(s.specialist)} · ${s.capacity - s.booked} ${tx('left', 'बाकी')}</small></span></label>`).join('')}</div></div>`).join('')}
  </fieldset>`;
}

/** Illustrative region map with hospitals (and optionally a patient). */
export function regionMap(hs: Hospital[], highlight?: string, p?: Patient): string {
  const db = getDB();
  return `<figure class="region">
    <svg viewBox="0 0 600 420" role="img" aria-label="${esc(tx('Illustrative map of participating demo hospitals', 'भाग लेने वाले डेमो अस्पतालों का सांकेतिक नक्शा'))}">
      <rect width="600" height="420" rx="18" class="map-bg"/>
      <g class="map-grid">${Array.from({ length: 11 }, (_, i) => `<path d="M${i * 60} 0V420"/>`).join('')}${Array.from({ length: 8 }, (_, i) => `<path d="M0 ${i * 60}H600"/>`).join('')}</g>
      <path d="M0 330 C 140 290 230 360 360 300 S 540 210 600 230" class="map-river"/>
      ${db.patients.filter((x, i, a) => a.findIndex((y) => y.village === x.village) === i).map((v) => `<g transform="translate(${v.map.x * 6} ${v.map.y * 6})" class="vil"><circle r="5"/><text x="8" y="4">${esc(v.village)}</text></g>`).join('')}
      ${p ? `<g transform="translate(${p.map.x * 6} ${p.map.y * 6})" class="mk mk-a"><circle r="10"/><text y="4" text-anchor="middle">P</text></g>` : ''}
      ${hs.map((h) => `<g transform="translate(${h.map.x * 6} ${h.map.y * 6})" class="hmk ${h.id === highlight ? 'on' : ''} ${h.type}" data-act="map-hospital" data-id="${h.id}" tabindex="0" role="button" aria-label="${esc(h.name)}">
        <circle r="15"/><path d="M0 -7v14M-7 0h14" stroke-width="3.5"/><text y="32" text-anchor="middle">${esc(h.city)}</text></g>`).join('')}
    </svg>
    <figcaption>${icon('info', 14)} ${tx('Illustrative demo map. Positions and distances are fictional.', 'सांकेतिक डेमो नक्शा। स्थान और दूरी काल्पनिक हैं।')}
      <span class="legend"><i class="lgd gov"></i>${tx('Government', 'सरकारी')} <i class="lgd pvt"></i>${tx('Private', 'निजी')}</span></figcaption>
  </figure>`;
}

export function personLine(pid: string) {
  const p = patient(pid);
  return `<span class="person"><span class="avatar sm">${esc(p.name[0])}</span>${esc(p.name)} <small class="muted">${esc(p.village)}</small></span>`;
}
export function hospLine(hid: string) {
  const h = hospital(hid);
  return `${esc(h.name)} <small class="muted">${esc(h.city)}</small>`;
}
