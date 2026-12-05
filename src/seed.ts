// Synthetic demonstration data. Every person, village, hospital, provider and
// contact below is FICTIONAL and exists only to demonstrate the workflow.
import type {
  DB, Department, Hospital, HealthWorker, Patient, TransportProvider, Slot, Referral,
  Appointment, TransportRequest, ReferralStatus, HistoryEntry, AppNotification, ActivityLog,
  CaregiverPermission, TransportCategory,
} from './types';
import { addDays, code, mulberry32, ymd, today, parseYmd } from './util';
import { distanceKm, travelMinutes, departureTime, estimateCost } from './carelink';

export const DB_VERSION = 3;

export const departments: Department[] = [
  { id: 'cardiology', name: 'Cardiology', hi: 'हृदय रोग विभाग', icon: 'heart' },
  { id: 'orthopaedics', name: 'Orthopaedics', hi: 'हड्डी रोग विभाग', icon: 'bone' },
  { id: 'ophthalmology', name: 'Ophthalmology (Eye)', hi: 'नेत्र विभाग', icon: 'eye' },
  { id: 'obgyn', name: 'Obstetrics & Gynaecology', hi: 'स्त्री एवं प्रसूति विभाग', icon: 'mother' },
  { id: 'paediatrics', name: 'Paediatrics', hi: 'बाल रोग विभाग', icon: 'child' },
  { id: 'medicine', name: 'General Medicine', hi: 'सामान्य चिकित्सा', icon: 'stethoscope' },
  { id: 'ent', name: 'ENT', hi: 'नाक, कान, गला विभाग', icon: 'ear' },
  { id: 'nephrology', name: 'Nephrology (Kidney)', hi: 'गुर्दा रोग विभाग', icon: 'kidney' },
  { id: 'neurology', name: 'Neurology', hi: 'तंत्रिका रोग विभाग', icon: 'brain' },
  { id: 'oncology', name: 'Oncology', hi: 'कैंसर रोग विभाग', icon: 'ribbon' },
];

// Illustrative map: 0-100 wide, 0-70 high. Villages sit on the left, towns on the right.
export const hospitals: Hospital[] = [
  {
    id: 'h-meghpur', name: 'Meghpur District Hospital', city: 'Meghpur', district: 'Nirmalgarh', type: 'government',
    departments: ['cardiology', 'orthopaedics', 'ophthalmology', 'obgyn', 'paediatrics', 'medicine', 'ent'],
    specialists: {
      cardiology: ['Dr. K. Rao'], orthopaedics: ['Dr. S. Mehta', 'Dr. P. Das'], ophthalmology: ['Dr. N. Iyer'],
      obgyn: ['Dr. A. Khan'], paediatrics: ['Dr. R. Joshi'], medicine: ['Dr. V. Singh', 'Dr. L. Paul'], ent: ['Dr. T. Bose'],
    },
    accessibility: ['Wheelchair ramp', 'Wheelchairs at entrance', 'Hindi signage', 'Help desk'],
    transportOptions: ['shared', 'taxi', 'bus', 'wheelchair', 'hospital'],
    baseDistanceKm: 0, contact: 'Demo help desk (not a real number)', contactVerified: false, map: { x: 66, y: 22 },
  },
  {
    id: 'h-surya', name: 'Suryanagar Medical College Hospital', city: 'Suryanagar', district: 'Suryanagar', type: 'government',
    departments: ['cardiology', 'orthopaedics', 'ophthalmology', 'obgyn', 'paediatrics', 'medicine', 'ent', 'nephrology', 'neurology', 'oncology'],
    specialists: {
      cardiology: ['Dr. M. Pillai', 'Dr. G. Sethi'], orthopaedics: ['Dr. H. Nair'], ophthalmology: ['Dr. C. Roy'], obgyn: ['Dr. F. Ansari'],
      paediatrics: ['Dr. D. Kulkarni'], medicine: ['Dr. B. Verma'], ent: ['Dr. J. Sen'], nephrology: ['Dr. U. Reddy'],
      neurology: ['Dr. Y. Malik'], oncology: ['Dr. E. Thomas'],
    },
    accessibility: ['Wheelchair ramp', 'Lift', 'Accessible toilets', 'Hindi signage', 'Patient escort desk'],
    transportOptions: ['shared', 'taxi', 'bus', 'wheelchair'],
    baseDistanceKm: 0, contact: 'Demo help desk (not a real number)', contactVerified: false, map: { x: 92, y: 12 },
  },
  {
    id: 'h-shanti', name: 'Shantipuram Heart & Multispeciality Centre', city: 'Shantipuram', district: 'Nirmalgarh', type: 'private',
    departments: ['cardiology', 'nephrology', 'neurology', 'orthopaedics'],
    specialists: { cardiology: ['Dr. I. Kapoor'], nephrology: ['Dr. O. Shah'], neurology: ['Dr. Q. Bhat'], orthopaedics: ['Dr. W. Gill'] },
    accessibility: ['Wheelchair ramp', 'Lift', 'Accessible toilets'],
    transportOptions: ['taxi', 'wheelchair', 'hospital'],
    baseDistanceKm: 0, contact: 'Demo help desk (not a real number)', contactVerified: false, map: { x: 78, y: 48 },
  },
  {
    id: 'h-nilgaon', name: 'Nilgaon Eye & ENT Hospital', city: 'Nilgaon', district: 'Nirmalgarh', type: 'private',
    departments: ['ophthalmology', 'ent'],
    specialists: { ophthalmology: ['Dr. Z. Fernandes', 'Dr. K. Menon'], ent: ['Dr. X. Dutta'] },
    accessibility: ['Ground-floor clinics', 'Large-print signage'],
    transportOptions: ['shared', 'taxi', 'bus'],
    baseDistanceKm: 0, contact: 'Demo help desk (not a real number)', contactVerified: false, map: { x: 50, y: 58 },
  },
  {
    id: 'h-devgarh', name: 'Devgarh Mother & Child Hospital', city: 'Devgarh', district: 'Nirmalgarh', type: 'government',
    departments: ['obgyn', 'paediatrics'],
    specialists: { obgyn: ['Dr. P. Lal', 'Dr. S. Gupta'], paediatrics: ['Dr. A. Chauhan'] },
    accessibility: ['Wheelchair ramp', 'Waiting area for companions', 'Hindi signage'],
    transportOptions: ['shared', 'bus', 'hospital'],
    baseDistanceKm: 0, contact: 'Demo help desk (not a real number)', contactVerified: false, map: { x: 44, y: 30 },
  },
  {
    id: 'h-riverside', name: 'Riverside Community Health Centre', city: 'Ratanpur', district: 'Nirmalgarh', type: 'government',
    departments: ['medicine', 'paediatrics', 'obgyn', 'orthopaedics'],
    specialists: { medicine: ['Dr. R. Tiwari'], paediatrics: ['Dr. N. Saxena'], obgyn: ['Dr. M. Jain'], orthopaedics: ['Visiting specialist (Thursdays)'] },
    accessibility: ['Ground-floor clinics'],
    transportOptions: ['shared', 'bus'],
    baseDistanceKm: 0, contact: 'Demo help desk (not a real number)', contactVerified: false, map: { x: 32, y: 50 },
  },
];

export const workers: HealthWorker[] = [
  { id: 'w-meena', name: 'Meena Kumari', title: 'Community health worker (ASHA)', centre: 'Kesarpur Sub-Centre', district: 'Nirmalgarh', phone: 'Demo: 98XXX-XX101' },
  { id: 'w-rakesh', name: 'Rakesh Yadav', title: 'Community Health Officer', centre: 'Bhimgarh Health & Wellness Centre', district: 'Nirmalgarh', phone: 'Demo: 98XXX-XX102' },
];

const P = (id: string, name: string, age: number, gender: 'F' | 'M', village: string, workerId: string, x: number, y: number, wc = false, comp = 1, lang: 'en' | 'hi' = 'hi'): Patient => ({
  id, name, age, gender, village, district: 'Nirmalgarh', state: 'Demo State', language: lang,
  phone: `Demo: 97XXX-XX${id.slice(-3)}`, workerId, needsWheelchair: wc, companionSeats: comp, map: { x, y }, createdAt: '',
});

export const patients: Patient[] = [
  P('p-sunita', 'Sunita Devi', 58, 'F', 'Kesarpur', 'w-meena', 10, 44, false, 1),
  P('p-ramesh', 'Ramesh Patel', 67, 'M', 'Kesarpur', 'w-meena', 12, 47, true, 1),
  P('p-lakshmi', 'Lakshmi Bai', 31, 'F', 'Pipalwadi', 'w-meena', 6, 34, false, 1),
  P('p-arjun', 'Arjun (age 6)', 6, 'M', 'Pipalwadi', 'w-meena', 8, 31, false, 2),
  P('p-gopal', 'Gopal Singh', 72, 'M', 'Bhimgarh', 'w-rakesh', 16, 60, true, 1),
  P('p-fatima', 'Fatima Sheikh', 45, 'F', 'Bhimgarh', 'w-rakesh', 18, 62, false, 1, 'en'),
  P('p-kamla', 'Kamla Ahirwar', 63, 'F', 'Sonkheda', 'w-rakesh', 22, 20, false, 1),
  P('p-dinesh', 'Dinesh Meena', 39, 'M', 'Sonkheda', 'w-rakesh', 24, 17, false, 0, 'en'),
  P('p-shanti', 'Shanti Nishad', 54, 'F', 'Chandanpur', 'w-meena', 4, 55, false, 1),
  P('p-harish', 'Harish Kol', 50, 'M', 'Chandanpur', 'w-meena', 7, 58, false, 1),
];

export const providers: TransportProvider[] = [
  { id: 'tp-gramin', name: 'Gramin Sawari Community Vehicles', categories: ['shared', 'taxi'], available: true, seats: 7, wheelchairVehicles: 0, baseVillage: 'Kesarpur', phone: 'Demo: 96XXX-XX201' },
  { id: 'tp-sugam', name: 'Sugam Accessible Transport', categories: ['wheelchair', 'taxi'], available: true, seats: 4, wheelchairVehicles: 2, baseVillage: 'Bhimgarh', phone: 'Demo: 96XXX-XX202' },
  { id: 'tp-buslink', name: 'Block Bus Link Desk', categories: ['bus'], available: true, seats: 40, wheelchairVehicles: 0, baseVillage: 'Ratanpur', phone: 'Demo: 96XXX-XX203' },
  { id: 'tp-hospital', name: 'Hospital Patient Transport Desk', categories: ['hospital'], available: true, seats: 6, wheelchairVehicles: 1, baseVillage: 'Meghpur', phone: 'Demo: 96XXX-XX204' },
  { id: 'tp-sawari2', name: 'Pipalwadi Taxi Owners Group', categories: ['taxi', 'shared'], available: false, seats: 5, wheelchairVehicles: 0, baseVillage: 'Pipalwadi', phone: 'Demo: 96XXX-XX205' },
];

const caregivers: CaregiverPermission[] = [
  { id: 'cg-ravi', patientId: 'p-sunita', caregiverId: 'c-ravi', caregiverName: 'Ravi', relation: 'Son', scopes: ['appointments', 'transport', 'reminders', 'referrals', 'preparation'], status: 'active', grantedAt: '' },
  { id: 'cg-ravi-2', patientId: 'p-ramesh', caregiverId: 'c-ravi', caregiverName: 'Ravi', relation: 'Neighbour', scopes: ['transport'], status: 'active', grantedAt: '' },
];

const TIMES = ['09:30', '11:00', '14:00', '15:30'];

function makeSlots(rnd: () => number): Slot[] {
  const out: Slot[] = [];
  const start = new Date();
  for (let d = 1; d <= 21; d++) {
    const day = addDays(start, d);
    if (day.getDay() === 0) continue; // Sunday closed
    const date = ymd(day);
    for (const h of hospitals) {
      for (const dep of h.departments) {
        const specs = h.specialists[dep] ?? ['Specialist'];
        // each department runs 2 of the 4 sessions a day
        const times = TIMES.filter((_, i) => (i + d + dep.length) % 2 === 0);
        for (const t of times) {
          const cap = 2 + Math.floor(rnd() * 2);
          const booked = Math.min(cap, Math.floor(rnd() * (cap + 1)));
          out.push({ id: `s-${h.id.slice(2, 6)}-${dep.slice(0, 4)}-${date.slice(5)}-${t.replace(':', '')}`, hospitalId: h.id, department: dep, specialist: specs[Math.floor(rnd() * specs.length)], date, time: t, capacity: cap, booked, open: true });
        }
      }
    }
  }
  return out;
}

const ORDER: ReferralStatus[] = ['draft', 'submitted', 'under_review', 'accepted', 'appointment_requested', 'appointment_confirmed', 'transport_coordinated', 'visit_completed', 'follow_up_scheduled'];

const REASONS: Record<string, string[]> = {
  cardiology: ['Clinician requests specialist cardiac evaluation as per PHC medical officer note.'],
  orthopaedics: ['Clinician requests orthopaedic specialist review of knee pain (per medical officer).'],
  ophthalmology: ['Medical officer requests eye specialist assessment for reduced vision.'],
  obgyn: ['Medical officer requests specialist antenatal review.'],
  paediatrics: ['Medical officer requests paediatric specialist review.'],
  medicine: ['Medical officer requests physician review and tests not available at sub-centre.'],
  ent: ['Medical officer requests ENT specialist review for hearing difficulty.'],
  nephrology: ['Medical officer requests kidney specialist review of lab reports.'],
  neurology: ['Medical officer requests neurology specialist review.'],
  oncology: ['Medical officer requests specialist oncology consultation.'],
};

/** Builds ~24 historical referrals with linked appointments/transport, spread over 75 days. */
function makeHistory(rnd: () => number, db: DB) {
  const now = Date.now();
  const plan: { pid: string; dep: string; hid: string; daysAgo: number; final: ReferralStatus | 'cancelled_appt' | 'declined_transport'; cat: TransportCategory }[] = [];
  const combos: [string, string, string][] = [
    ['p-ramesh', 'orthopaedics', 'h-meghpur'], ['p-lakshmi', 'obgyn', 'h-devgarh'], ['p-arjun', 'paediatrics', 'h-devgarh'],
    ['p-gopal', 'cardiology', 'h-shanti'], ['p-fatima', 'ophthalmology', 'h-nilgaon'], ['p-kamla', 'ophthalmology', 'h-meghpur'],
    ['p-dinesh', 'nephrology', 'h-surya'], ['p-shanti', 'ent', 'h-nilgaon'], ['p-harish', 'medicine', 'h-riverside'],
    ['p-gopal', 'neurology', 'h-surya'], ['p-kamla', 'cardiology', 'h-meghpur'], ['p-fatima', 'oncology', 'h-surya'],
  ];
  const finals: (ReferralStatus | 'cancelled_appt' | 'declined_transport')[] = [
    'follow_up_scheduled', 'visit_completed', 'visit_completed', 'follow_up_scheduled', 'visit_completed', 'cancelled_appt',
    'visit_completed', 'follow_up_scheduled', 'visit_completed', 'declined_transport', 'visit_completed', 'visit_completed',
    'follow_up_scheduled', 'visit_completed', 'cancelled_appt', 'visit_completed', 'visit_completed', 'visit_completed',
  ];
  for (let i = 0; i < finals.length; i++) {
    const [pid, dep, hid] = combos[i % combos.length];
    const p = db.patients.find((x) => x.id === pid)!;
    const cat: TransportCategory = p.needsWheelchair ? 'wheelchair' : (['shared', 'bus', 'taxi', 'shared', 'hospital'] as TransportCategory[])[i % 5];
    plan.push({ pid, dep, hid, daysAgo: 75 - i * 4 - Math.floor(rnd() * 3), final: finals[i], cat });
  }
  // currently-open items so worker and hospital queues are not empty
  plan.push({ pid: 'p-ramesh', dep: 'cardiology', hid: 'h-meghpur', daysAgo: 3, final: 'under_review', cat: 'wheelchair' });
  plan.push({ pid: 'p-lakshmi', dep: 'paediatrics', hid: 'h-devgarh', daysAgo: 2, final: 'submitted', cat: 'shared' });
  plan.push({ pid: 'p-dinesh', dep: 'orthopaedics', hid: 'h-meghpur', daysAgo: 6, final: 'appointment_confirmed', cat: 'bus' });
  plan.push({ pid: 'p-gopal', dep: 'orthopaedics', hid: 'h-shanti', daysAgo: 8, final: 'transport_coordinated', cat: 'wheelchair' });
  plan.push({ pid: 'p-shanti', dep: 'ophthalmology', hid: 'h-meghpur', daysAgo: 5, final: 'declined_transport', cat: 'taxi' });
  plan.push({ pid: 'p-harish', dep: 'ent', hid: 'h-nilgaon', daysAgo: 4, final: 'accepted', cat: 'shared' });

  for (const pl of plan) {
    const p = db.patients.find((x) => x.id === pl.pid)!;
    const h = db.hospitals.find((x) => x.id === pl.hid)!;
    const w = db.workers.find((x) => x.id === p.workerId)!;
    const created = new Date(now - pl.daysAgo * 86400000 - Math.floor(rnd() * 8) * 3600000);
    const at = (hours: number) => new Date(created.getTime() + hours * 3600000).toISOString();
    const finalStatus: ReferralStatus =
      pl.final === 'cancelled_appt' ? 'accepted' : pl.final === 'declined_transport' ? 'appointment_confirmed' : pl.final;
    const idx = ORDER.indexOf(finalStatus);
    const h1 = 4 + rnd() * 30; // hours to review
    const steps: [ReferralStatus, number, string][] = [
      ['submitted', 0, w.name], ['under_review', h1, h.name], ['accepted', h1 + 2 + rnd() * 20, h.name],
      ['appointment_requested', h1 + 24, h.name], ['appointment_confirmed', h1 + 28 + rnd() * 10, h.name],
      ['transport_coordinated', h1 + 40 + rnd() * 24, 'Transport provider'],
    ];
    const history: HistoryEntry[] = [{ at: at(-0.5), label: 'draft', by: w.name }];
    for (const [st, hr, by] of steps) if (ORDER.indexOf(st) <= idx) history.push({ at: at(hr), label: st, by });
    const ref: Referral = {
      id: `ACR-${String(created.getFullYear()).slice(2)}-${code(4, rnd)}`,
      patientId: p.id, workerId: w.id, department: pl.dep, hospitalId: h.id,
      reason: REASONS[pl.dep][0], instructions: 'Carry previous prescriptions and the referral slip. Bring a companion if possible.',
      preparation: 'Carry ID card, previous reports and a list of current medicines. Reach the registration counter 30 minutes early.',
      documents: [{ name: 'PHC-referral-slip-sample.pdf', size: 84211, kind: 'Referral slip (sample)' }],
      status: finalStatus, history, createdAt: created.toISOString(), updatedAt: created.toISOString(),
    };

    if (idx >= ORDER.indexOf('appointment_requested') || pl.final === 'cancelled_appt') {
      const specs = h.specialists[pl.dep] ?? ['Specialist'];
      const future = ['appointment_confirmed', 'transport_coordinated', 'appointment_requested'].includes(finalStatus) || pl.final === 'declined_transport';
      const apptDate = future ? ymd(addDays(new Date(), 2 + Math.floor(rnd() * 6))) : ymd(new Date(created.getTime() + (3 + Math.floor(rnd() * 8)) * 86400000));
      const time = TIMES[Math.floor(rnd() * TIMES.length)];
      const ap: Appointment = {
        id: `APT-${code(5, rnd)}`, referralId: ref.id, patientId: p.id, hospitalId: h.id, department: pl.dep,
        specialist: specs[0], slotId: 'historic', date: apptDate, time,
        status: pl.final === 'cancelled_appt' ? 'cancelled' : idx >= ORDER.indexOf('visit_completed') ? 'completed' : idx >= ORDER.indexOf('appointment_confirmed') ? 'confirmed' : 'requested',
        requestedBy: 'hospital', history: [{ at: at(h1 + 24), label: 'requested', by: h.name }], createdAt: at(h1 + 24),
      };
      if (ap.status !== 'requested') ap.history.push({ at: at(h1 + 30), label: 'confirmed', by: h.name });
      if (ap.status === 'cancelled') {
        ap.history.push({ at: at(h1 + 50), label: 'cancelled', by: p.name, note: 'Patient unable to travel on this date' });
        ref.history.push({ at: at(h1 + 24), label: 'appointment_requested', by: h.name }, { at: at(h1 + 30), label: 'appointment_confirmed', by: h.name }, { at: at(h1 + 50), label: 'accepted', by: 'CareLink', note: 'Appointment cancelled; referral returned to accepted' });
        ref.appointmentId = undefined;
      } else {
        ref.appointmentId = ap.id;
      }
      db.appointments.push(ap);

      const needsTransport = idx >= ORDER.indexOf('transport_coordinated') || pl.final === 'declined_transport';
      if (needsTransport) {
        const dist = distanceKm(p, h);
        const dur = travelMinutes(dist, pl.cat);
        const prov = (pl.final === 'declined_transport' ? db.providers.find((x) => x.categories.includes(pl.cat) && x.id === 'tp-sawari2') : undefined) ?? db.providers.find((x) => x.categories.includes(pl.cat))!;
        const tr: TransportRequest = {
          id: `TRN-${code(5, rnd)}`, referralId: ref.id, appointmentId: ap.id, patientId: p.id, hospitalId: h.id,
          pickup: `${p.village} bus stand / panchayat bhavan`, category: pl.cat, wheelchair: p.needsWheelchair,
          companionSeats: p.companionSeats, shared: pl.cat === 'shared', returnJourney: true, returnTime: '17:00', bufferMin: 45,
          distanceKm: dist, durationMin: dur, departure: departureTime(ap.time, dur, 45), estCost: estimateCost(dist, pl.cat, p.companionSeats, true),
          providerId: prov.id, status: pl.final === 'declined_transport' ? 'declined' : idx >= ORDER.indexOf('visit_completed') ? 'completed' : 'confirmed',
          declineReason: pl.final === 'declined_transport' ? 'No vehicle available on that date' : undefined,
          history: [{ at: at(h1 + 34), label: 'requested', by: p.name }], createdAt: at(h1 + 34),
        };
        tr.history.push({ at: at(h1 + 40), label: tr.status === 'declined' ? 'declined' : 'confirmed', by: prov.name, note: tr.declineReason });
        if (tr.status === 'completed') tr.history.push({ at: at(h1 + 70), label: 'completed', by: prov.name });
        db.transports.push(tr);
        ref.transportId = tr.id;
      }
      if (idx >= ORDER.indexOf('visit_completed')) {
        ref.history.push({ at: at(h1 + 90), label: 'visit_completed', by: h.name });
      }
      if (finalStatus === 'follow_up_scheduled') {
        const fu = ymd(addDays(parseYmd(ap.date), 30));
        ref.followUp = { instructions: 'Review at sub-centre after 4 weeks; continue as advised by the treating specialist.', date: fu, by: h.name };
        ref.history.push({ at: at(h1 + 92), label: 'follow_up_scheduled', by: h.name });
      }
    }
    if (finalStatus === 'under_review') ref.infoRequest = undefined;
    ref.updatedAt = ref.history[ref.history.length - 1].at;
    db.referrals.push(ref);

    const log = (hr: number, role: ActivityLog['role'], actor: string, action: string) =>
      db.activity.push({ id: `a-${code(6, rnd)}`, at: at(hr), role, actor, action, ref: ref.id, patientId: p.id });
    log(0, 'worker', w.name, `Created referral ${ref.id} to ${h.name}`);
    if (idx >= 2) log(h1, 'hospital', h.name, `Started review of ${ref.id}`);
    if (idx >= 3) log(h1 + 3, 'hospital', h.name, `Accepted ${ref.id}`);
  }
}

function seedNotifications(_db: DB): AppNotification[] {
  const n: AppNotification[] = [];
  const now = Date.now();
  const add = (to: AppNotification['to'], kind: AppNotification['kind'], title: string, body: string, hoursAgo: number, read = false, link?: string) =>
    n.push({ id: `n-${code(6)}`, to, kind, title, body, read, at: new Date(now - hoursAgo * 3600000).toISOString(), link });
  add({ role: 'patient', id: 'p-sunita' }, 'reminder', 'Welcome to AccessCare (demo)', 'Your health worker Meena Kumari can create referrals for you. Updates will appear here.', 30, true);
  add({ role: 'worker', id: 'w-meena' }, 'issue', 'Transport declined for Shanti Nishad', 'The provider declined the request. Choose an alternative option.', 20, false, '#/app/transport');
  add({ role: 'worker', id: 'w-meena' }, 'referral', 'New referral submitted', 'Referral for Lakshmi Bai is waiting for hospital review.', 46, true);
  add({ role: 'hospital', id: 'h-meghpur' }, 'referral', 'Referral awaiting review', 'Ramesh Patel, Cardiology. Submitted 3 days ago.', 50);
  add({ role: 'transport', id: 'tp-sugam' }, 'transport', 'Journey confirmed', 'Pickup for Gopal S. is coordinated. See your requests.', 60, true);
  add({ role: 'admin', id: 'admin' }, 'issue', 'Coordination bottleneck', 'One transport request was declined and needs an alternative.', 20);
  return n;
}

export function buildSeed(): DB {
  const rnd = mulberry32(20261208);
  const nowIso = new Date().toISOString();
  const db: DB = {
    version: DB_VERSION, seededAt: nowIso,
    patients: patients.map((p) => ({ ...p, createdAt: new Date(Date.now() - 90 * 86400000).toISOString() })),
    caregivers: caregivers.map((c) => ({ ...c, grantedAt: new Date(Date.now() - 20 * 86400000).toISOString() })),
    workers: workers.map((w) => ({ ...w })),
    hospitals: hospitals.map((h) => ({ ...h })),
    departments,
    slots: makeSlots(rnd),
    referrals: [], appointments: [], providers: providers.map((p) => ({ ...p })), transports: [], passes: [],
    notifications: [], activity: [], reminders: [], contactMessages: [],
  };
  makeHistory(rnd, db);
  db.notifications = seedNotifications(db);
  db.reminders.push({ id: 'r-1', patientId: 'p-sunita', text: 'Ask Meena didi about the eye camp', date: today(), createdBy: 'Ravi', done: false });
  db.activity.sort((a, b) => b.at.localeCompare(a.at));
  return db;
}
