// Demo-mode data store and workflow engine.
// All state is synthetic and persisted in localStorage so the demo survives reloads.
// Permission checks here are CLIENT-SIDE ONLY because there is no server in demo
// mode; a production deployment must enforce the same rules server-side (RLS).
import type {
  DB, Role, Permission, Session, Settings, GuideState, Referral, ReferralStatus, Appointment, TransportRequest,
  TransportCategory, AppNotification, NotificationKind, CaregiverScope, Patient, Slot, JourneyPass,
} from './types';
import { buildSeed, DB_VERSION } from './seed';
import { code, today, uid } from './util';
import { assignProvider, departureTime, distanceKm, estimateCost, travelMinutes } from './carelink';

const K_DB = 'accesscare.demo.db';
const K_SESSION = 'accesscare.demo.session';
const K_SETTINGS = 'accesscare.settings';
const K_GUIDE = 'accesscare.demo.guide';
const K_OFFLINE = 'accesscare.offline.passes';

export const PERMS: Record<Role, Permission[]> = {
  patient: ['referral.view.own', 'appointment.request', 'appointment.cancel', 'transport.request', 'caregiver.grant'],
  caregiver: ['referral.view.own', 'appointment.request', 'transport.request'],
  worker: ['referral.create', 'referral.view.assigned', 'patient.register', 'appointment.request', 'appointment.cancel', 'transport.request'],
  hospital: ['referral.review', 'appointment.confirm', 'appointment.cancel', 'availability.manage', 'visit.complete'],
  transport: ['transport.respond', 'transport.update'],
  admin: ['analytics.view', 'activity.view.all'],
};

export const ORDER: ReferralStatus[] = ['draft', 'submitted', 'under_review', 'accepted', 'appointment_requested', 'appointment_confirmed', 'transport_coordinated', 'visit_completed', 'follow_up_scheduled'];

export const DEFAULT_SETTINGS: Settings = {
  lang: 'en', theme: 'light', largeText: false, highContrast: false, simple: false, lowBandwidth: false,
  reduceMotion: false,
  notifyPrefs: { referral: true, appointment: true, reschedule: true, transport: true, reminder: true, followup: true, issue: true },
};

// ---------- state ----------
function load<T>(key: string, fallback: T, storage: Storage = localStorage): T {
  try { const v = storage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
}

let db: DB = load<DB | null>(K_DB, null) ?? buildSeed();
if (db.version !== DB_VERSION) db = buildSeed();
let session: Session | null = load<Session | null>(K_SESSION, null) ?? load<Session | null>(K_SESSION, null, sessionStorage);
let settings: Settings = { ...DEFAULT_SETTINGS, ...load<Partial<Settings>>(K_SETTINGS, {}) };
let guide: GuideState = load<GuideState>(K_GUIDE, { active: false, startedAt: '' });

const listeners = new Set<() => void>();
export function subscribe(fn: () => void) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { listeners.forEach((f) => f()); }

function persist() {
  try { localStorage.setItem(K_DB, JSON.stringify(db)); } catch (e) { console.warn('Could not persist demo data', e); }
}
function commit() { persist(); emit(); }

// Sync across browser tabs: a hospital tab and a patient tab stay in step.
window.addEventListener('storage', (e) => {
  if (e.key === K_DB && e.newValue) { db = JSON.parse(e.newValue); emit(); }
  if (e.key === K_GUIDE && e.newValue) { guide = JSON.parse(e.newValue); emit(); }
});

export const getDB = () => db;
export const getSession = () => session;
export const getSettings = () => settings;
export const getGuide = () => guide;
persist();

export function setSettings(patch: Partial<Settings>) {
  settings = { ...settings, ...patch };
  localStorage.setItem(K_SETTINGS, JSON.stringify(settings));
  emit();
}

export function setGuide(patch: Partial<GuideState>) {
  guide = { ...guide, ...patch };
  localStorage.setItem(K_GUIDE, JSON.stringify(guide));
  emit();
}

// ---------- session (demo) ----------
export interface Persona { role: Role; id: string; name: string; subtitle: string; }

export function personas(role: Role): Persona[] {
  switch (role) {
    case 'patient': return db.patients.map((p) => ({ role, id: p.id, name: p.name, subtitle: `${p.village} · ${p.age} yrs` }));
    case 'caregiver': return [{ role, id: 'c-ravi', name: 'Ravi', subtitle: 'Son of Sunita Devi (permission granted)' }];
    case 'worker': return db.workers.map((w) => ({ role, id: w.id, name: w.name, subtitle: w.title }));
    case 'hospital': return db.hospitals.map((h) => ({ role, id: h.id, name: `${h.name} desk`, subtitle: `${h.city} · ${h.type === 'government' ? 'Government' : 'Private'}` }));
    case 'transport': return db.providers.map((p) => ({ role, id: p.id, name: p.name, subtitle: p.available ? 'Available' : 'Currently unavailable' }));
    case 'admin': return [{ role, id: 'admin', name: 'Programme administrator', subtitle: 'Demo analytics' }];
  }
}

export function signInDemo(role: Role, id?: string, remember = true) {
  const p = personas(role).find((x) => x.id === id) ?? personas(role)[0];
  session = { role, actingAs: p.id, name: p.name, remember, startedAt: new Date().toISOString() };
  const s = JSON.stringify(session);
  if (remember) { localStorage.setItem(K_SESSION, s); sessionStorage.removeItem(K_SESSION); }
  else { sessionStorage.setItem(K_SESSION, s); localStorage.removeItem(K_SESSION); }
  log(`Signed in (demo) as ${p.name}`);
  emit();
}

export function signOut() {
  session = null;
  localStorage.removeItem(K_SESSION);
  sessionStorage.removeItem(K_SESSION);
  emit();
}

export function resetDemo() {
  db = buildSeed();
  guide = { active: false, startedAt: '' };
  localStorage.removeItem(K_GUIDE);
  localStorage.removeItem(K_OFFLINE);
  commit();
}

export function can(p: Permission): boolean {
  return !!session && PERMS[session.role].includes(p);
}
function assertCan(p: Permission) {
  if (!can(p)) throw new Error('You do not have permission for this action.');
}

// ---------- helpers ----------
const now = () => new Date().toISOString();
export const patient = (id: string) => db.patients.find((p) => p.id === id)!;
export const hospital = (id: string) => db.hospitals.find((h) => h.id === id)!;
export const worker = (id: string) => db.workers.find((w) => w.id === id)!;
export const provider = (id?: string) => db.providers.find((p) => p.id === id);
export const dept = (id: string) => db.departments.find((d) => d.id === id)!;
export const referral = (id?: string) => db.referrals.find((r) => r.id === id);
export const appointment = (id?: string) => db.appointments.find((a) => a.id === id);
export const transport = (id?: string) => db.transports.find((t) => t.id === id);
export const slot = (id: string) => db.slots.find((s) => s.id === id);

function actor(): string { return session?.name ?? 'System'; }

function log(action: string, ref?: string, patientId?: string) {
  db.activity.unshift({ id: uid('a'), at: now(), role: session?.role ?? 'admin', actor: actor(), action, ref, patientId });
  if (db.activity.length > 400) db.activity.length = 400;
}

function notify(to: AppNotification['to'], kind: NotificationKind, title: string, body: string, link?: string) {
  db.notifications.unshift({ id: uid('n'), to, kind, title, body, link, read: false, at: now() });
}

/** Notify the patient and every caregiver whose granted scopes cover this kind of update. */
function notifyPatientSide(patientId: string, kind: NotificationKind, title: string, body: string, link?: string) {
  notify({ role: 'patient', id: patientId }, kind, title, body, link);
  const scopeFor: Record<NotificationKind, CaregiverScope> = {
    referral: 'referrals', appointment: 'appointments', reschedule: 'appointments', transport: 'transport',
    reminder: 'reminders', followup: 'appointments', issue: 'transport',
  };
  for (const c of db.caregivers) {
    if (c.patientId === patientId && c.status === 'active' && c.scopes.includes(scopeFor[kind])) {
      notify({ role: 'caregiver', id: c.caregiverId }, kind, `${patient(patientId).name}: ${title}`, body, link);
    }
  }
}

function setStatus(r: Referral, s: ReferralStatus, note?: string) {
  r.status = s;
  r.updatedAt = now();
  r.history.push({ at: r.updatedAt, label: s, by: actor(), note });
}

export function myNotifications(): AppNotification[] {
  if (!session) return [];
  return db.notifications.filter((n) => n.to.role === session!.role && n.to.id === session!.actingAs);
}
export function unreadCount(): number {
  return myNotifications().filter((n) => !n.read && settings.notifyPrefs[n.kind]).length;
}
export function markRead(id: string) { const n = db.notifications.find((x) => x.id === id); if (n) { n.read = true; commit(); } }
export function markAllRead() { myNotifications().forEach((n) => (n.read = true)); commit(); }

// ---------- patients ----------
export function registerPatient(data: Omit<Patient, 'id' | 'createdAt' | 'map' | 'phone'> & { phone?: string }): Patient {
  assertCan('patient.register');
  const clean = data.name.trim();
  if (!clean) throw new Error('Name is required.');
  const p: Patient = {
    ...data, name: clean, id: uid('p'), createdAt: now(), phone: data.phone ? `Demo: ${data.phone.slice(0, 2)}XXX-XX${data.phone.slice(-3)}` : 'Not provided',
    map: { x: 5 + Math.random() * 20, y: 20 + Math.random() * 40 },
  };
  db.patients.push(p);
  log(`Registered demo patient ${p.name}`, undefined, p.id);
  commit();
  return p;
}

export function updatePatient(id: string, patch: Partial<Patient>) {
  const p = patient(id);
  Object.assign(p, patch);
  log('Updated profile', undefined, id);
  commit();
}

// ---------- referrals ----------
export interface ReferralInput {
  patientId: string; department: string; hospitalId: string; reason: string; instructions: string; preparation: string;
  documents: Referral['documents'];
}

function newReferralId(): string {
  let id = '';
  do { id = `ACR-${String(new Date().getFullYear()).slice(2)}-${code(4)}`; } while (db.referrals.some((r) => r.id === id));
  return id;
}

export function saveReferral(input: ReferralInput, submit: boolean, existingId?: string): Referral {
  assertCan('referral.create');
  if (!input.patientId || !input.department || !input.hospitalId) throw new Error('Patient, department and hospital are required.');
  const w = session!.actingAs;
  let r = existingId ? referral(existingId) : undefined;
  if (r && r.status !== 'draft') throw new Error('Only drafts can be edited.');
  if (!r) {
    r = { id: newReferralId(), workerId: w, status: 'draft', history: [{ at: now(), label: 'draft', by: actor() }], createdAt: now(), updatedAt: now(), ...input };
    db.referrals.push(r);
    log(`Created draft referral ${r.id}`, r.id, r.patientId);
  } else {
    Object.assign(r, input, { updatedAt: now() });
  }
  if (submit) submitReferral(r.id, false);
  commit();
  return r;
}

export function submitReferral(id: string, doCommit = true) {
  assertCan('referral.create');
  const r = referral(id)!;
  if (r.status !== 'draft') throw new Error('Referral already submitted.');
  setStatus(r, 'submitted');
  const p = patient(r.patientId), h = hospital(r.hospitalId);
  notify({ role: 'hospital', id: r.hospitalId }, 'referral', `New referral ${r.id}`, `${p.name}, ${dept(r.department).name}. Sent by ${worker(r.workerId).name}.`, `#/app/referral/${r.id}`);
  notifyPatientSide(r.patientId, 'referral', 'Referral sent to hospital', `Your referral ${r.id} to ${h.name} (${dept(r.department).name}) was submitted.`, `#/app/referral/${r.id}`);
  log(`Submitted referral ${r.id} to ${h.name}`, r.id, r.patientId);
  if (doCommit) commit();
}

export function startReview(id: string) {
  assertCan('referral.review');
  const r = referral(id)!;
  if (r.status !== 'submitted') return;
  setStatus(r, 'under_review');
  notifyPatientSide(r.patientId, 'referral', 'Hospital is reviewing your referral', `${hospital(r.hospitalId).name} has started reviewing ${r.id}.`, `#/app/referral/${r.id}`);
  notify({ role: 'worker', id: r.workerId }, 'referral', `${r.id} under review`, `${hospital(r.hospitalId).name} started review.`, `#/app/referral/${r.id}`);
  log(`Started review of ${r.id}`, r.id, r.patientId);
  commit();
}

export function acceptReferral(id: string) {
  assertCan('referral.review');
  const r = referral(id)!;
  if (!['submitted', 'under_review'].includes(r.status)) throw new Error('Referral cannot be accepted in its current state.');
  if (r.status === 'submitted') setStatus(r, 'under_review');
  setStatus(r, 'accepted');
  r.infoRequest = undefined;
  notifyPatientSide(r.patientId, 'referral', 'Referral accepted', `${hospital(r.hospitalId).name} accepted your referral. An appointment will be offered next.`, `#/app/referral/${r.id}`);
  notify({ role: 'worker', id: r.workerId }, 'referral', `${r.id} accepted`, `${patient(r.patientId).name}: accepted by ${hospital(r.hospitalId).name}.`, `#/app/referral/${r.id}`);
  log(`Accepted referral ${r.id}`, r.id, r.patientId);
  commit();
}

export function requestInfo(id: string, message: string) {
  assertCan('referral.review');
  const r = referral(id)!;
  if (!message.trim()) throw new Error('Describe the information needed.');
  if (r.status === 'submitted') setStatus(r, 'under_review');
  r.infoRequest = { message: message.trim(), at: now() };
  r.history.push({ at: now(), label: 'info_requested', by: actor(), note: message.trim() });
  notify({ role: 'worker', id: r.workerId }, 'issue', `More information requested for ${r.id}`, message.trim(), `#/app/referral/${r.id}`);
  log(`Requested more information on ${r.id}`, r.id, r.patientId);
  commit();
}

export function answerInfo(id: string, answer: string) {
  assertCan('referral.create');
  const r = referral(id)!;
  if (!r.infoRequest || !answer.trim()) throw new Error('Write a reply first.');
  r.infoRequest.answered = answer.trim();
  r.history.push({ at: now(), label: 'info_provided', by: actor(), note: answer.trim() });
  notify({ role: 'hospital', id: r.hospitalId }, 'referral', `Information provided for ${r.id}`, answer.trim(), `#/app/referral/${r.id}`);
  log(`Answered information request on ${r.id}`, r.id, r.patientId);
  commit();
}

// ---------- appointments ----------
export function openSlots(hospitalId: string, department: string): Slot[] {
  const t = today();
  return db.slots.filter((s) => s.hospitalId === hospitalId && s.department === department && s.open && s.booked < s.capacity && s.date > t)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

function activeAppt(a: Appointment) { return ['requested', 'confirmed', 'reschedule_requested'].includes(a.status); }

/** Prevent duplicate and conflicting bookings for a patient. */
function checkConflict(patientId: string, date: string, time: string, ignoreId?: string) {
  const clash = db.appointments.find((a) => a.patientId === patientId && a.id !== ignoreId && activeAppt(a) && a.date === date &&
    Math.abs(Number(a.time.slice(0, 2)) * 60 + Number(a.time.slice(3)) - (Number(time.slice(0, 2)) * 60 + Number(time.slice(3)))) < 180);
  if (clash) throw new Error(`Conflicts with appointment ${clash.id} on the same day (${clash.time}). Choose another date.`);
}

export function requestAppointment(refId: string, slotId: string, confirmNow = false): Appointment {
  const r = referral(refId)!;
  if (confirmNow) assertCan('appointment.confirm'); else assertCan('appointment.request');
  if (!['accepted'].includes(r.status)) throw new Error('An appointment can be requested once the hospital has accepted the referral and no other appointment is active.');
  if (r.appointmentId && activeAppt(appointment(r.appointmentId)!)) throw new Error('This referral already has an active appointment.');
  const s = slot(slotId);
  if (!s || s.booked >= s.capacity || !s.open) throw new Error('That slot is no longer available. Pick another.');
  checkConflict(r.patientId, s.date, s.time);
  s.booked++;
  const ap: Appointment = {
    id: `APT-${code(5)}`, referralId: r.id, patientId: r.patientId, hospitalId: s.hospitalId, department: s.department,
    specialist: s.specialist, slotId: s.id, date: s.date, time: s.time, status: 'requested', requestedBy: session!.role,
    history: [{ at: now(), label: 'requested', by: actor() }], createdAt: now(),
  };
  db.appointments.push(ap);
  r.appointmentId = ap.id;
  setStatus(r, 'appointment_requested');
  log(`Requested appointment ${ap.id} (${s.date} ${s.time})`, r.id, r.patientId);
  if (confirmNow) {
    confirmAppointment(ap.id, false);
  } else {
    notify({ role: 'hospital', id: s.hospitalId }, 'appointment', `Appointment request ${ap.id}`, `${patient(r.patientId).name}, ${s.date} at ${s.time}. Needs approval.`, '#/app/appointments');
    notifyPatientSide(r.patientId, 'appointment', 'Appointment requested', `Waiting for ${hospital(s.hospitalId).name} to approve ${s.date} at ${s.time}.`, '#/app/appointments');
  }
  commit();
  return ap;
}

export function confirmAppointment(apptId: string, doCommit = true) {
  assertCan('appointment.confirm');
  const ap = appointment(apptId)!;
  const r = referral(ap.referralId)!;
  if (ap.status === 'reschedule_requested' && ap.proposed) {
    applyNewTime(ap, ap.proposed.slotId);
    ap.proposed = undefined;
  }
  ap.status = 'confirmed';
  ap.history.push({ at: now(), label: 'confirmed', by: actor() });
  if (ORDER.indexOf(r.status) < ORDER.indexOf('appointment_confirmed')) setStatus(r, 'appointment_confirmed');
  notifyPatientSide(ap.patientId, 'appointment', 'Appointment confirmed', `${hospital(ap.hospitalId).name}, ${dept(ap.department).name}: ${ap.date} at ${ap.time}. Request transport if you need it.`, '#/app/home');
  notify({ role: 'worker', id: r.workerId }, 'appointment', `Appointment confirmed for ${patient(ap.patientId).name}`, `${ap.date} at ${ap.time}, ${hospital(ap.hospitalId).name}.`, `#/app/referral/${r.id}`);
  log(`Confirmed appointment ${ap.id} for ${ap.date} ${ap.time}`, r.id, ap.patientId);
  if (doCommit) commit();
}

/** CareLink: moving an appointment flags its transport for reconfirmation and recalculates departure. */
function applyNewTime(ap: Appointment, newSlotId: string) {
  const ns = slot(newSlotId);
  if (!ns || ns.booked >= ns.capacity) throw new Error('That slot is no longer available.');
  checkConflict(ap.patientId, ns.date, ns.time, ap.id);
  const old = slot(ap.slotId);
  if (old) old.booked = Math.max(0, old.booked - 1);
  ns.booked++;
  const prev = `${ap.date} ${ap.time}`;
  ap.slotId = ns.id; ap.date = ns.date; ap.time = ns.time; ap.specialist = ns.specialist;
  ap.history.push({ at: now(), label: 'rescheduled', by: actor(), note: `From ${prev} to ${ns.date} ${ns.time}` });
  const r = referral(ap.referralId)!;
  const tr = transport(r.transportId);
  if (tr && !['cancelled', 'completed'].includes(tr.status)) {
    tr.departure = departureTime(ap.time, tr.durationMin, tr.bufferMin);
    const wasDeclined = tr.status === 'declined';
    if (!wasDeclined) {
      tr.status = 'needs_reconfirmation';
      tr.history.push({ at: now(), label: 'needs_reconfirmation', by: 'CareLink', note: `Appointment moved to ${ap.date} ${ap.time}. New departure ${tr.departure}.` });
      if (tr.providerId) notify({ role: 'transport', id: tr.providerId }, 'reschedule', `Please reconfirm ${tr.id}`, `Journey date/time changed to ${ap.date}, depart ${tr.departure}.`, `#/app/request/${tr.id}`);
      notifyPatientSide(ap.patientId, 'transport', 'Transport needs reconfirmation', `Your appointment moved, so CareLink asked the provider to reconfirm. New departure: ${tr.departure}.`, '#/app/transport');
      notify({ role: 'worker', id: r.workerId }, 'issue', `Transport reconfirmation for ${patient(ap.patientId).name}`, `Appointment moved to ${ap.date} ${ap.time}.`, '#/app/transport');
    }
    if (r.status === 'transport_coordinated') setStatus(r, 'appointment_confirmed', 'Transport awaiting reconfirmation after reschedule');
  }
  notifyPatientSide(ap.patientId, 'reschedule', 'Appointment rescheduled', `New time: ${ap.date} at ${ap.time} (was ${prev}).`, '#/app/appointments');
  notify({ role: 'worker', id: r.workerId }, 'reschedule', `Appointment moved: ${patient(ap.patientId).name}`, `${ap.date} at ${ap.time}.`, `#/app/referral/${r.id}`);
}

export function reschedule(apptId: string, newSlotId: string) {
  const ap = appointment(apptId)!;
  if (!activeAppt(ap)) throw new Error('Only active appointments can be rescheduled.');
  if (can('appointment.confirm')) {
    applyNewTime(ap, newSlotId);
    ap.status = 'confirmed';
    log(`Rescheduled ${ap.id} to ${ap.date} ${ap.time}`, ap.referralId, ap.patientId);
  } else {
    assertCan('appointment.request');
    const ns = slot(newSlotId);
    if (!ns || ns.booked >= ns.capacity) throw new Error('That slot is no longer available.');
    checkConflict(ap.patientId, ns.date, ns.time, ap.id);
    ap.proposed = { slotId: ns.id, date: ns.date, time: ns.time, specialist: ns.specialist, by: actor() };
    ap.status = 'reschedule_requested';
    ap.history.push({ at: now(), label: 'reschedule_requested', by: actor(), note: `Proposed ${ns.date} ${ns.time}` });
    notify({ role: 'hospital', id: ap.hospitalId }, 'reschedule', `Reschedule request ${ap.id}`, `${patient(ap.patientId).name} asks to move to ${ns.date} ${ns.time}.`, '#/app/appointments');
    notifyPatientSide(ap.patientId, 'reschedule', 'Reschedule requested', `Waiting for the hospital to approve ${ns.date} at ${ns.time}. Your current time stays until then.`, '#/app/appointments');
    log(`Requested reschedule of ${ap.id}`, ap.referralId, ap.patientId);
  }
  commit();
}

export function declineReschedule(apptId: string) {
  assertCan('appointment.confirm');
  const ap = appointment(apptId)!;
  ap.proposed = undefined;
  ap.status = 'confirmed';
  ap.history.push({ at: now(), label: 'reschedule_declined', by: actor() });
  notifyPatientSide(ap.patientId, 'reschedule', 'Reschedule not possible', `The hospital kept your original time: ${ap.date} at ${ap.time}.`, '#/app/appointments');
  commit();
}

export function cancelAppointment(apptId: string, reason: string) {
  assertCan('appointment.cancel');
  const ap = appointment(apptId)!;
  if (!activeAppt(ap)) throw new Error('Appointment is not active.');
  ap.status = 'cancelled';
  ap.history.push({ at: now(), label: 'cancelled', by: actor(), note: reason || undefined });
  const s = slot(ap.slotId); if (s) s.booked = Math.max(0, s.booked - 1);
  const r = referral(ap.referralId)!;
  // CareLink: cancel linked journey and notify everyone involved
  const tr = transport(r.transportId);
  if (tr && !['cancelled', 'completed'].includes(tr.status)) {
    tr.status = 'cancelled';
    tr.history.push({ at: now(), label: 'cancelled', by: 'CareLink', note: 'Linked appointment cancelled' });
    if (tr.providerId) notify({ role: 'transport', id: tr.providerId }, 'issue', `Journey ${tr.id} cancelled`, 'The linked hospital appointment was cancelled. No pickup needed.', `#/app/request/${tr.id}`);
  }
  r.appointmentId = undefined; r.transportId = undefined;
  setStatus(r, 'accepted', 'Appointment cancelled; a new appointment can be requested');
  notifyPatientSide(ap.patientId, 'appointment', 'Appointment cancelled', `${ap.date} at ${ap.time} was cancelled${tr ? ' and your transport was cancelled too' : ''}. Your referral is still accepted.`, `#/app/referral/${r.id}`);
  notify({ role: 'worker', id: r.workerId }, 'issue', `Appointment cancelled: ${patient(ap.patientId).name}`, reason || 'No reason given.', `#/app/referral/${r.id}`);
  if (session?.role !== 'hospital') notify({ role: 'hospital', id: ap.hospitalId }, 'appointment', `Appointment ${ap.id} cancelled`, `${patient(ap.patientId).name}. Slot released.`, '#/app/appointments');
  log(`Cancelled appointment ${ap.id}`, r.id, ap.patientId);
  commit();
}

export function completeVisit(refId: string) {
  assertCan('visit.complete');
  const r = referral(refId)!;
  const ap = appointment(r.appointmentId);
  if (!ap || ap.status !== 'confirmed') throw new Error('Visit can be completed only for a confirmed appointment.');
  ap.status = 'completed';
  ap.history.push({ at: now(), label: 'completed', by: actor() });
  setStatus(r, 'visit_completed');
  notifyPatientSide(r.patientId, 'referral', 'Visit marked complete', `${hospital(r.hospitalId).name} recorded your visit. Follow-up instructions will appear here.`, `#/app/referral/${r.id}`);
  notify({ role: 'worker', id: r.workerId }, 'followup', `Visit completed: ${patient(r.patientId).name}`, 'Watch for follow-up instructions.', `#/app/referral/${r.id}`);
  log(`Marked visit complete for ${r.id}`, r.id, r.patientId);
  commit();
}

export function scheduleFollowUp(refId: string, instructions: string, date?: string) {
  assertCan('visit.complete');
  const r = referral(refId)!;
  if (r.status !== 'visit_completed') throw new Error('Complete the visit first.');
  if (!instructions.trim()) throw new Error('Enter the clinician’s follow-up instructions.');
  r.followUp = { instructions: instructions.trim(), date, by: actor() };
  setStatus(r, 'follow_up_scheduled');
  if (date) db.reminders.push({ id: uid('r'), patientId: r.patientId, text: `Follow-up for ${r.id}`, date, createdBy: actor(), done: false });
  notifyPatientSide(r.patientId, 'followup', 'Follow-up instructions', instructions.trim() + (date ? ` Follow-up date: ${date}.` : ''), `#/app/referral/${r.id}`);
  notify({ role: 'worker', id: r.workerId }, 'followup', `Follow-up task: ${patient(r.patientId).name}`, instructions.trim(), '#/app/tasks');
  log(`Scheduled follow-up for ${r.id}`, r.id, r.patientId);
  commit();
}

// ---------- availability ----------
export function toggleSlot(id: string) {
  assertCan('availability.manage');
  const s = slot(id)!; s.open = !s.open;
  log(`${s.open ? 'Opened' : 'Closed'} slot ${s.date} ${s.time} (${s.department})`);
  commit();
}
export function addSlot(hospitalId: string, department: string, date: string, time: string, capacity: number, specialist: string) {
  assertCan('availability.manage');
  if (!date || !time) throw new Error('Choose a date and time.');
  if (date <= today()) throw new Error('Choose a future date.');
  if (db.slots.some((s) => s.hospitalId === hospitalId && s.department === department && s.date === date && s.time === time)) throw new Error('A session already exists at that time.');
  db.slots.push({ id: uid('s'), hospitalId, department, specialist: specialist || 'Specialist', date, time, capacity: Math.max(1, capacity), booked: 0, open: true });
  log(`Added ${department} session ${date} ${time}`);
  commit();
}

// ---------- transport ----------
export interface TransportInput {
  pickup: string; category: TransportCategory; wheelchair: boolean; companionSeats: number; shared: boolean;
  returnJourney: boolean; returnTime?: string; bufferMin: number; providerId?: string;
}

export function requestTransport(refId: string, input: TransportInput): TransportRequest {
  assertCan('transport.request');
  const r = referral(refId)!;
  const ap = appointment(r.appointmentId);
  if (!ap || ap.status !== 'confirmed') throw new Error('Transport can be requested once the appointment is confirmed.');
  const existing = transport(r.transportId);
  if (existing && !['cancelled', 'declined'].includes(existing.status)) throw new Error('Transport is already requested for this appointment.');
  if (!input.pickup.trim()) throw new Error('Enter a pickup point.');
  if (input.wheelchair && !['wheelchair', 'hospital'].includes(input.category)) throw new Error('Choose a wheelchair-accessible or hospital-arranged vehicle.');
  const p = patient(r.patientId), h = hospital(r.hospitalId);
  const dist = distanceKm(p, h);
  const dur = travelMinutes(dist, input.category);
  const excl = existing?.status === 'declined' && existing.providerId ? [existing.providerId] : [];
  const prov = input.providerId ? provider(input.providerId) : assignProvider(input.category, db.providers, input.wheelchair, excl);
  const tr: TransportRequest = {
    id: `TRN-${code(5)}`, referralId: r.id, appointmentId: ap.id, patientId: p.id, hospitalId: h.id, pickup: input.pickup.trim(),
    category: input.category, wheelchair: input.wheelchair, companionSeats: input.companionSeats, shared: input.shared,
    returnJourney: input.returnJourney, returnTime: input.returnJourney ? input.returnTime || '16:30' : undefined, bufferMin: input.bufferMin,
    distanceKm: dist, durationMin: dur, departure: departureTime(ap.time, dur, input.bufferMin),
    estCost: estimateCost(dist, input.category, input.companionSeats, input.returnJourney),
    providerId: prov?.id, status: prov && prov.available ? 'requested' : 'declined',
    declineReason: prov && prov.available ? undefined : 'No provider available for this vehicle type',
    history: [{ at: now(), label: 'requested', by: actor() }], createdAt: now(),
  };
  db.transports.push(tr);
  r.transportId = tr.id;
  if (tr.status === 'requested') {
    notify({ role: 'transport', id: prov!.id }, 'transport', `New journey request ${tr.id}`, `${ap.date}, pickup ${tr.pickup}, depart ${tr.departure}.`, `#/app/request/${tr.id}`);
    notifyPatientSide(p.id, 'transport', 'Transport requested', `${t_cat(tr.category)} via ${prov!.name}. Waiting for the provider to confirm.`, '#/app/transport');
    notify({ role: 'worker', id: r.workerId }, 'transport', `Transport requested: ${p.name}`, `${t_cat(tr.category)}, ${ap.date}.`, '#/app/transport');
  } else {
    transportUnavailable(tr);
  }
  log(`Requested ${tr.category} transport ${tr.id}`, r.id, p.id);
  commit();
  return tr;
}

const t_cat = (c: TransportCategory) => ({ shared: 'Shared vehicle', taxi: 'Taxi', bus: 'Bus', wheelchair: 'Wheelchair-accessible vehicle', hospital: 'Hospital transport' }[c]);

function transportUnavailable(tr: TransportRequest) {
  const r = referral(tr.referralId)!;
  notifyPatientSide(tr.patientId, 'issue', 'Transport not available', `${tr.declineReason ?? 'The provider could not take this journey'}. Open Transport to choose another option.`, '#/app/transport');
  notify({ role: 'worker', id: r.workerId }, 'issue', `Transport unavailable: ${patient(tr.patientId).name}`, 'Help the patient choose an alternative.', '#/app/transport');
  notify({ role: 'admin', id: 'admin' }, 'issue', 'Transport request unfulfilled', `${tr.id} needs an alternative.`, '#/app/analytics');
}

export function respondTransport(id: string, accept: boolean, reason?: string) {
  assertCan('transport.respond');
  const tr = transport(id)!;
  if (tr.providerId !== session!.actingAs) throw new Error('This request is not assigned to you.');
  if (!['requested', 'needs_reconfirmation'].includes(tr.status)) throw new Error('Request is not awaiting a response.');
  const r = referral(tr.referralId)!;
  if (accept) {
    tr.status = 'confirmed';
    tr.history.push({ at: now(), label: 'confirmed', by: actor() });
    if (r.status === 'appointment_confirmed') setStatus(r, 'transport_coordinated');
    notifyPatientSide(tr.patientId, 'transport', 'Transport confirmed', `Leave ${tr.pickup} at ${tr.departure}. Your Journey Pass is ready.`, `#/app/pass/${r.id}`);
    notify({ role: 'worker', id: r.workerId }, 'transport', `Transport confirmed: ${patient(tr.patientId).name}`, `Departure ${tr.departure}.`, '#/app/transport');
    log(`Confirmed journey ${tr.id}`, r.id, tr.patientId);
  } else {
    tr.status = 'declined';
    tr.declineReason = reason?.trim() || 'Provider unavailable';
    tr.history.push({ at: now(), label: 'declined', by: actor(), note: tr.declineReason });
    if (r.status === 'transport_coordinated') setStatus(r, 'appointment_confirmed', 'Transport declined');
    transportUnavailable(tr);
    log(`Declined journey ${tr.id}`, r.id, tr.patientId);
  }
  commit();
}

/** CareLink alternative: re-request with another category/provider after a decline. */
export function chooseAlternative(id: string, category: TransportCategory) {
  const tr = transport(id)!;
  if (tr.status !== 'declined') throw new Error('Only declined requests need an alternative.');
  const r = referral(tr.referralId)!;
  const prev = tr.providerId;
  tr.status = 'cancelled';
  tr.history.push({ at: now(), label: 'cancelled', by: 'CareLink', note: `Replaced with ${category} option` });
  r.transportId = undefined;
  const p = patient(tr.patientId);
  const prov = assignProvider(category, db.providers, tr.wheelchair, prev ? [prev] : []);
  return requestTransport(r.id, { pickup: tr.pickup, category, wheelchair: tr.wheelchair, companionSeats: tr.companionSeats ?? p.companionSeats, shared: category === 'shared', returnJourney: tr.returnJourney, returnTime: tr.returnTime, bufferMin: tr.bufferMin, providerId: prov?.id });
}

export function cancelTransport(id: string) {
  assertCan('transport.request');
  const tr = transport(id)!;
  if (['completed', 'cancelled'].includes(tr.status)) return;
  tr.status = 'cancelled';
  tr.history.push({ at: now(), label: 'cancelled', by: actor() });
  const r = referral(tr.referralId)!;
  r.transportId = undefined;
  if (r.status === 'transport_coordinated') setStatus(r, 'appointment_confirmed', 'Transport cancelled by patient side');
  if (tr.providerId) notify({ role: 'transport', id: tr.providerId }, 'issue', `Journey ${tr.id} cancelled`, 'The patient no longer needs this journey.', `#/app/request/${tr.id}`);
  log(`Cancelled transport ${tr.id}`, r.id, tr.patientId);
  commit();
}

export function updateJourney(id: string, status: 'pickup_confirmed' | 'in_transit' | 'arrived' | 'completed') {
  assertCan('transport.update');
  const tr = transport(id)!;
  if (tr.providerId !== session!.actingAs) throw new Error('This request is not assigned to you.');
  const flow = ['confirmed', 'pickup_confirmed', 'in_transit', 'arrived', 'completed'];
  if (flow.indexOf(status) !== flow.indexOf(tr.status) + 1) throw new Error('Update the journey one step at a time.');
  tr.status = status;
  tr.history.push({ at: now(), label: status, by: actor() });
  const msg = { pickup_confirmed: 'Driver confirmed the pickup point and time.', in_transit: 'You are on the way to the hospital.', arrived: 'Arrived at the hospital.', completed: 'Journey completed.' }[status];
  notifyPatientSide(tr.patientId, 'transport', msg, `${tr.id}`, '#/app/transport');
  log(`Journey ${tr.id}: ${status.replace('_', ' ')}`, tr.referralId, tr.patientId);
  commit();
}

export function setProviderAvailability(id: string, available: boolean) {
  assertCan('transport.update');
  const p = provider(id)!; p.available = available;
  log(`Set availability to ${available ? 'available' : 'unavailable'}`);
  commit();
}

// ---------- caregivers & reminders ----------
export function setCaregiverScopes(id: string, scopes: CaregiverScope[], status: 'active' | 'revoked') {
  assertCan('caregiver.grant');
  const c = db.caregivers.find((x) => x.id === id)!;
  if (c.patientId !== session!.actingAs) throw new Error('You can only change your own caregivers.');
  c.scopes = scopes; c.status = status;
  log(`${status === 'revoked' ? 'Revoked' : 'Updated'} caregiver access for ${c.caregiverName}`, undefined, c.patientId);
  commit();
}
export function addCaregiver(name: string, relation: string, scopes: CaregiverScope[]) {
  assertCan('caregiver.grant');
  if (!name.trim()) throw new Error('Enter the caregiver’s name.');
  db.caregivers.push({ id: uid('cg'), patientId: session!.actingAs, caregiverId: uid('c'), caregiverName: name.trim(), relation: relation.trim() || 'Family', scopes, status: 'active', grantedAt: now() });
  log(`Granted caregiver access to ${name.trim()}`, undefined, session!.actingAs);
  commit();
}
export function caregiverScopes(caregiverId: string, patientId: string): CaregiverScope[] {
  const c = db.caregivers.find((x) => x.caregiverId === caregiverId && x.patientId === patientId && x.status === 'active');
  return c ? c.scopes : [];
}
export function addReminder(patientId: string, text: string, date: string) {
  if (!text.trim() || !date) throw new Error('Enter reminder text and date.');
  db.reminders.push({ id: uid('r'), patientId, text: text.trim(), date, createdBy: actor(), done: false });
  notifyPatientSide(patientId, 'reminder', 'New reminder', `${text.trim()} (${date})`);
  commit();
}
export function toggleReminder(id: string) { const r = db.reminders.find((x) => x.id === id); if (r) { r.done = !r.done; commit(); } }

// ---------- journey pass ----------
export function ensurePass(refId: string): JourneyPass {
  let p = db.passes.find((x) => x.referralId === refId);
  if (!p) {
    p = { id: uid('jp'), referralId: refId, token: `ACP-${code(10)}`, generatedAt: now(), downloads: 0 };
    db.passes.push(p);
    persist();
  }
  return p;
}
export function recordPassDownload(refId: string) {
  const p = ensurePass(refId); p.downloads++;
  log(`Journey Pass ${p.token} downloaded/printed`, refId);
  if (guide.active) setGuide({ passDownloaded: true });
  commit();
}
export function saveOffline(key: string, html: string) {
  const store = load<Record<string, string>>(K_OFFLINE, {});
  store[key] = html;
  localStorage.setItem(K_OFFLINE, JSON.stringify(store));
}
export function offlineCopies(): Record<string, string> { return load<Record<string, string>>(K_OFFLINE, {}); }

export function messageWorker(text: string) {
  const s = session!;
  const pid = s.role === 'caregiver' ? (db.caregivers.find((c) => c.caregiverId === s.actingAs && c.status === 'active')?.patientId) : s.actingAs;
  if (!pid) throw new Error('No linked patient.');
  notify({ role: 'worker', id: patient(pid).workerId }, 'issue', `Message from ${s.name}`, text.trim().slice(0, 500));
  log('Sent in-app message to health worker', undefined, pid);
  commit();
}

export function saveContact(topic: string, message: string) {
  db.contactMessages.push({ at: now(), topic, message: message.slice(0, 1000) });
  commit();
}

// ---------- view helpers ----------
export function referralsForSession(): Referral[] {
  if (!session) return [];
  const s = session;
  const list = db.referrals.filter((r) => {
    switch (s.role) {
      case 'patient': return r.patientId === s.actingAs && r.status !== 'draft';
      case 'caregiver': return caregiverScopes(s.actingAs, r.patientId).includes('referrals') && r.status !== 'draft';
      case 'worker': return r.workerId === s.actingAs;
      case 'hospital': return r.hospitalId === s.actingAs && r.status !== 'draft';
      case 'admin': return true;
      default: return false;
    }
  });
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function isActive(r: Referral) { return !['visit_completed', 'follow_up_scheduled'].includes(r.status); }
