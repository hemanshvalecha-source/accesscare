// Accessible 2D floor plan: used as the low-bandwidth / no-WebGL fallback and as the explorer's plan view.
import { buildLayout, findPath, deptLabel, type Layout, BLD } from './layout';
import { hospital } from '../store';
import { tx, getLang } from '../i18n';
import { icon, on, iconUrl } from '../ui/core';
import { esc } from '../util';

const SX = (x: number) => (x + 42) * 10, SZ = (z: number) => (z + 24) * 10;

export function floorPlanSvg(L: Layout, floor: number, path: string[] = [], player?: { x: number; z: number }, clickable = true): string {
  const hi = getLang() === 'hi';
  const pos = new Map(L.nodes.map((n) => [n.id, n]));
  const pts = path.map((id) => pos.get(id)!).filter((n) => n.floor === floor);
  return `<svg viewBox="0 0 840 760" class="plan-svg" role="img" aria-label="${esc(tx(`Illustrative floor plan, ${floor ? 'first' : 'ground'} floor`, `सांकेतिक नक्शा, ${floor ? 'पहली' : 'भूतल'} मंज़िल`))}">
    <rect x="0" y="0" width="840" height="760" fill="#DDEFE9"/>
    ${floor === 0 ? `<rect x="${SX(-40)}" y="${SZ(28)}" width="800" height="200" fill="#CBD5DA"/>${Array.from({ length: 16 }, (_, i) => `<line x1="${SX(-38 + i * 5)}" y1="${SZ(30)}" x2="${SX(-38 + i * 5)}" y2="${SZ(36)}" stroke="#fff" stroke-width="2"/>`).join('')}<rect x="${SX(-12)}" y="${SZ(20)}" width="240" height="80" fill="#E6EEF0" stroke="#9fb3bb" stroke-dasharray="6 4"/>` : ''}
    <rect x="${SX(BLD.x1)}" y="${SZ(BLD.z1)}" width="600" height="400" fill="#fff" stroke="#083B50" stroke-width="4"/>
    ${L.zones.filter((z) => z.floor === floor && z.kind !== 'outdoor').map((z) => `<g class="pz ${clickable ? 'click' : ''}" ${clickable ? `data-act="plan-go" data-zone="${z.id}" tabindex="0" role="button"` : ''} aria-label="${esc(hi ? z.hi : z.name)}">
      <rect x="${SX(z.x1)}" y="${SZ(z.z1)}" width="${(z.x2 - z.x1) * 10}" height="${(z.z2 - z.z1) * 10}" fill="${z.color}" stroke="#9fb3bb"/>
      <text x="${SX((z.x1 + z.x2) / 2)}" y="${SZ((z.z1 + z.z2) / 2)}" text-anchor="middle" font-size="${z.x2 - z.x1 < 8 ? 10 : 13}" font-weight="700" fill="#083B50">${esc((hi ? z.hi : z.name).slice(0, 26))}</text></g>`).join('')}
    ${L.zones.filter((z) => z.floor === 0 && z.kind === 'outdoor' && floor === 0).map((z) => `<text x="${SX((z.x1 + z.x2) / 2)}" y="${SZ((z.z1 + z.z2) / 2) + 4}" text-anchor="middle" font-size="13" font-weight="700" fill="#083B50">${esc(hi ? z.hi : z.name)}</text>`).join('')}
    ${pts.length > 1 ? `<polyline points="${pts.map((p) => `${SX(p.x)},${SZ(p.z)}`).join(' ')}" fill="none" stroke="#00B8A9" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 14" class="plan-route"/>` : ''}
    ${pts.length ? `<circle cx="${SX(pts[pts.length - 1].x)}" cy="${SZ(pts[pts.length - 1].z)}" r="11" fill="#D9692B" stroke="#fff" stroke-width="3"/>` : ''}
    ${player ? `<circle cx="${SX(player.x)}" cy="${SZ(player.z)}" r="9" fill="#083B50" stroke="#fff" stroke-width="3"/>` : ''}
  </svg>`;
}

export function directions(L: Layout, path: string[]): string[] {
  const hi = getLang() === 'hi';
  const pos = new Map(L.nodes.map((n) => [n.id, n]));
  const zoneName = (id?: string) => { const z = L.zones.find((x) => x.id === id); return z ? (hi ? z.hi : z.name) : ''; };
  const steps: string[] = [];
  let lastZone = '';
  for (let i = 0; i < path.length; i++) {
    const n = pos.get(path[i])!;
    const prev = i ? pos.get(path[i - 1])! : undefined;
    if (prev && prev.floor !== n.floor) {
      const viaLift = path[i].startsWith('lift');
      steps.push(viaLift ? tx(`Take the elevator to the ${n.floor ? 'first' : 'ground'} floor`, `लिफ़्ट से ${n.floor ? 'पहली मंज़िल' : 'भूतल'} जाएँ`) : tx(`Take the stairs to the ${n.floor ? 'first' : 'ground'} floor`, `सीढ़ियों से ${n.floor ? 'पहली मंज़िल' : 'भूतल'} जाएँ`));
      lastZone = n.zone ?? '';
      continue;
    }
    if (n.zone && n.zone !== lastZone) {
      if (n.zone.startsWith('corr')) {
        const next = path.slice(i).map((id) => pos.get(id)!).find((x) => !x.zone?.startsWith('corr'));
        if (next) steps.push(tx(`Walk along the corridor ${next.x < n.x ? 'to the left (west)' : 'to the right (east)'}`, `गलियारे में ${next.x < n.x ? 'बाईं ओर (पश्चिम)' : 'दाईं ओर (पूर्व)'} चलें`));
      } else steps.push(i === 0 ? tx(`Start at ${zoneName(n.zone)}`, `${zoneName(n.zone)} से शुरू करें`) : tx(`Enter ${zoneName(n.zone)}`, `${zoneName(n.zone)} में जाएँ`));
      lastZone = n.zone;
    }
  }
  steps.push(tx('You have arrived', 'आप पहुँच गए'));
  return steps;
}

let st = { floor: 0, dest: '', wc: true };
let current: Layout | null = null;

export function floorPlanOnly(hid?: string, deptId?: string): string {
  const d = deptLabel(deptId?.split('?')[0]);
  current = buildLayout(d.name, d.hi, d.id);
  if (!st.dest) st.dest = current.target;
  return renderFallback(hid);
}

function renderFallback(hid?: string): string {
  const L = current!;
  const h = hid ? hospital(hid) : undefined;
  const dest = L.destinations.find((x) => x.id === st.dest) ?? L.destinations[0];
  const path = findPath(L, 'entrance', dest.node, st.wc);
  const hi = getLang() === 'hi';
  return `<div class="plan-only" id="plan-only" data-h="${esc(hid ?? '')}">
    <header class="row between wrap"><div class="row gap-s"><img src="${iconUrl}" width="34" alt=""><div><strong>${tx('Hospital floor plan', 'अस्पताल का नक्शा')}</strong><small class="block muted">${esc(h?.name ?? tx('Illustrative hospital', 'सांकेतिक अस्पताल'))} · ${tx('illustrative model, not a verified floor plan', 'सांकेतिक मॉडल, सत्यापित नक्शा नहीं')}</small></div></div>
    <a class="btn btn-ghost btn-sm" href="#/app/home">${icon('x', 16)} ${tx('Exit', 'बाहर')}</a></header>
    <p class="notice notice-teal tiny">${icon('info', 16)} ${tx('2D plan shown because low-bandwidth mode is on or 3D is not supported. Turn off low-bandwidth mode in Accessibility settings to load the 3D explorer.', 'कम इंटरनेट मोड चालू है या 3D समर्थित नहीं, इसलिए 2D नक्शा। 3D के लिए सुगमता सेटिंग में यह मोड बंद करें।')}</p>
    <div class="row gap wrap">
      <label class="field"><span>${tx('Destination', 'गंतव्य')}</span><select class="input input-sm" data-change="plan-dest">${L.destinations.map((x) => { const z = L.zones.find((zz) => zz.id === x.id) ?? L.zones.find((zz) => zz.id === L.nodes.find((n) => n.id === x.node)?.zone); const label = x.id === 'entrance' ? tx('Main entrance', 'मुख्य प्रवेश') : z ? (hi ? z.hi : z.name) : x.id; return `<option value="${x.id}" ${x.id === dest.id ? 'selected' : ''}>${esc(label)}</option>`; }).join('')}</select></label>
      <label class="check"><input type="checkbox" data-change="plan-wc" ${st.wc ? 'checked' : ''}> ♿ ${tx('Step-free route', 'बिना सीढ़ी का रास्ता')}</label>
      <div class="seg">${[0, 1].map((f) => `<button class="${st.floor === f ? 'on' : ''}" data-act="plan-floor" data-f="${f}" aria-pressed="${st.floor === f}">${f ? tx('First floor', 'पहली मंज़िल') : tx('Ground floor', 'भूतल')}</button>`).join('')}</div>
    </div>
    <div class="plan-grid"><div class="plan-map">${floorPlanSvg(L, st.floor, path)}</div>
    <ol class="plan-steps">${directions(L, path).map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
  </div>`;
}

function rerender() { const el = document.getElementById('plan-only'); if (el && current) el.outerHTML = renderFallback(el.dataset.h || undefined); }
on('change:plan-dest', (el) => { st.dest = (el as HTMLSelectElement).value; const d = current!.destinations.find((x) => x.id === st.dest)!; st.floor = current!.nodes.find((n) => n.id === d.node)!.floor; rerender(); });
on('change:plan-wc', (el) => { st.wc = (el as HTMLInputElement).checked; rerender(); });
on('plan-floor', (el) => { st.floor = Number(el.dataset.f); rerender(); });
on('plan-go', (el) => {
  if (!document.getElementById('plan-only')) return;
  const z = el.dataset.zone!; const d = current!.destinations.find((x) => x.id === z || x.node === z);
  if (d) { st.dest = d.id; rerender(); }
});
export function resetPlanState() { st = { floor: 0, dest: '', wc: true }; }
