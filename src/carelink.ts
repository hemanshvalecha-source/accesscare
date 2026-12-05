// CareLink engine: pure logistics calculations that link referrals,
// appointments and transport. It never makes clinical judgements:
// hospital suggestions use only the clinician-chosen department plus
// logistics (distance, slot availability, accessibility, transport options).
import type { Hospital, Patient, Slot, TransportCategory, TransportProvider } from './types';
import { fromMin, toMin, today } from './util';

/** Average door-to-door speed by category on rural roads (illustrative assumptions). */
export const SPEED_KMH: Record<TransportCategory, number> = {
  shared: 32, taxi: 42, bus: 28, wheelchair: 36, hospital: 38,
};
/** Extra minutes for waiting / transfers (illustrative assumptions). */
export const EXTRA_MIN: Record<TransportCategory, number> = {
  shared: 15, taxi: 0, bus: 30, wheelchair: 10, hospital: 10,
};
/** Illustrative cost model in rupees, NOT a fare quote. */
export const RATE: Record<TransportCategory, { perKm: number; perSeat: boolean }> = {
  shared: { perKm: 3.5, perSeat: true },
  taxi: { perKm: 14, perSeat: false },
  bus: { perKm: 1.2, perSeat: true },
  wheelchair: { perKm: 18, perSeat: false },
  hospital: { perKm: 0, perSeat: false },
};

export const ROAD_FACTOR = 1.35; // map units -> road km

export function distanceKm(p: Pick<Patient, 'map'>, h: Pick<Hospital, 'map'>): number {
  return Math.round(Math.hypot(h.map.x - p.map.x, h.map.y - p.map.y) * ROAD_FACTOR);
}

export function travelMinutes(km: number, cat: TransportCategory): number {
  return Math.round((km / SPEED_KMH[cat]) * 60 + EXTRA_MIN[cat]);
}

/** Suggested departure = appointment time - travel duration - arrival buffer. */
export function departureTime(apptTime: string, durationMin: number, bufferMin: number): string {
  const m = toMin(apptTime) - durationMin - bufferMin;
  // round down to nearest 5 minutes for a friendlier time
  return fromMin(Math.floor(m / 5) * 5);
}

export function estimateCost(km: number, cat: TransportCategory, companions: number, returnTrip: boolean): number {
  const r = RATE[cat];
  const seats = r.perSeat ? 1 + companions : 1;
  return Math.round(km * r.perKm * seats * (returnTrip ? 2 : 1) / 10) * 10;
}

export interface HospitalMatch {
  hospital: Hospital;
  distanceKm: number;
  nextSlot?: Slot;
  openSlots: number;
  score: number;
  reasons: string[];
}

/**
 * Rank participating hospitals for a referral department.
 * Inputs are the clinician's chosen department and logistics only.
 */
export function matchHospitals(dept: string, patient: Patient, hospitals: Hospital[], slots: Slot[]): HospitalMatch[] {
  const t = today();
  return hospitals
    .filter((h) => h.departments.includes(dept))
    .map((h) => {
      const d = distanceKm(patient, h);
      const open = slots.filter((s) => s.hospitalId === h.id && s.department === dept && s.open && s.booked < s.capacity && s.date > t)
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
      const next = open[0];
      const wait = next ? Math.max(1, Math.round((new Date(next.date).getTime() - Date.now()) / 86400000)) : 30;
      const wcOk = !patient.needsWheelchair || h.accessibility.some((a) => /wheelchair/i.test(a));
      const reasons: string[] = [];
      reasons.push(`${d} km by road (est.)`);
      reasons.push(next ? `${open.length} open slots in 3 weeks` : 'No open slots listed');
      if (patient.needsWheelchair) reasons.push(wcOk ? 'Wheelchair access listed' : 'Wheelchair access not listed');
      if (h.transportOptions.includes('hospital')) reasons.push('Hospital-arranged transport option');
      const score = 100 - d * 0.45 - wait * 2.2 + Math.min(open.length, 10) * 1.5 + (wcOk ? 0 : -25) + (h.transportOptions.includes('hospital') ? 4 : 0);
      return { hospital: h, distanceKm: d, nextSlot: next, openSlots: open.length, score: Math.round(score), reasons };
    })
    .sort((a, b) => b.score - a.score);
}

/** Pick a provider for a category, skipping unavailable ones and those listed in `exclude`. */
export function assignProvider(cat: TransportCategory, providers: TransportProvider[], wheelchair: boolean, exclude: string[] = []): TransportProvider | undefined {
  return providers.find((p) => p.available && p.categories.includes(cat) && !exclude.includes(p.id) && (!wheelchair || cat !== 'wheelchair' || p.wheelchairVehicles > 0));
}

export interface TransportOption {
  category: TransportCategory;
  durationMin: number;
  departure: string;
  cost: number;
  provider?: TransportProvider;
  suitable: boolean;
  note?: string;
}

/** All transport categories for a journey with availability, used for alternatives. */
export function transportOptions(km: number, apptTime: string, bufferMin: number, companions: number, wheelchair: boolean, hospital: Hospital, providers: TransportProvider[], exclude: string[] = []): TransportOption[] {
  const cats: TransportCategory[] = ['shared', 'taxi', 'bus', 'wheelchair', 'hospital'];
  return cats.map((c) => {
    const dur = travelMinutes(km, c);
    const prov = assignProvider(c, providers, wheelchair, exclude);
    let suitable = !!prov;
    let note: string | undefined;
    if (wheelchair && c !== 'wheelchair' && c !== 'hospital') { suitable = false; note = 'Not wheelchair accessible'; }
    if (c === 'hospital' && !hospital.transportOptions.includes('hospital')) { suitable = false; note = 'Not offered by this hospital'; }
    if (!prov) note = note ?? 'No provider available';
    return { category: c, durationMin: dur, departure: departureTime(apptTime, dur, bufferMin), cost: estimateCost(km, c, companions, true), provider: prov, suitable, note };
  });
}
