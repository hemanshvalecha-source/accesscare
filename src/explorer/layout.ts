// Illustrative two-storey hospital layout shared by the 3D explorer and the 2D floor-plan fallback.
// This is NOT the floor plan of any real hospital. Units are metres; x runs west→east, z runs north→south.
import { getDB } from '../store';

export const FLOOR_H = 4.2;
export const WALL_H = 3.6;
export const BLD = { x1: -30, x2: 30, z1: -20, z2: 20 };

export interface Zone { id: string; floor: number; x1: number; z1: number; x2: number; z2: number; name: string; hi: string; kind: 'room' | 'corridor' | 'service' | 'outdoor'; info: string; color: string }
export interface Wall { floor: number; x1: number; z1: number; x2: number; z2: number; gaps?: [number, number][]; glass?: boolean; exterior?: boolean }
export interface Door { floor: number; x: number; z: number; axis: 'x' | 'z'; width: number; zone: string; auto?: boolean }
export interface NavNode { id: string; x: number; z: number; floor: number; zone?: string }
export interface NavEdge { a: string; b: string; stairs?: boolean; lift?: boolean }

export function buildLayout(deptName = 'Cardiology', deptHi = 'हृदय रोग विभाग', deptId = 'cardiology') {
  // Department slots; the patient's department replaces the label of one slot.
  const slotFor: Record<string, string> = { orthopaedics: 'ortho', cardiology: 'cardio', medicine: 'opd' };
  const target = slotFor[deptId] ?? 'deptb';
  const deptB = target === 'deptb' ? { n: deptName, h: deptHi } : { n: 'Eye & ENT Clinics', h: 'नेत्र एवं ENT क्लिनिक' };
  const Z = (id: string, floor: number, x1: number, z1: number, x2: number, z2: number, name: string, hi: string, kind: Zone['kind'], info: string, color: string): Zone => ({ id, floor, x1, z1, x2, z2, name, hi, kind, info, color });
  const zones: Zone[] = [
    // ground floor
    Z('lobby', 0, -10, 8, 10, 20, 'Reception & Registration', 'रिसेप्शन और पंजीकरण', 'room', 'Register here first. Show your Journey Pass or referral ID at the counter. Wheelchairs are available near the entrance.', '#E8F8F5'),
    Z('waiting', 0, 10, 8, 30, 20, 'Waiting Lounge', 'प्रतीक्षा कक्ष', 'room', 'Seating for patients and companions, drinking water and a token display.', '#EEF6FF'),
    Z('pharmacy', 0, -30, 8, -18, 20, 'Pharmacy', 'दवा काउंटर', 'room', 'Collect medicines prescribed by your doctor. Keep your prescription ready.', '#F3F0FF'),
    Z('cafe', 0, -18, 8, -10, 20, 'Cafeteria', 'कैंटीन', 'room', 'Food and tea for patients and families.', '#FFF6E8'),
    Z('corr0', 0, -30, 2, 30, 8, 'Main Corridor', 'मुख्य गलियारा', 'corridor', 'Follow the overhead signs. Elevator and stairs are in the middle.', '#F8FAFC'),
    Z('opd', 0, -30, -20, -14, 2, target === 'opd' ? deptName : 'General OPD', target === 'opd' ? deptHi : 'सामान्य ओपीडी', 'room', 'Outpatient consultations for general medicine.', '#E6F7F4'),
    Z('lab', 0, -14, -20, 0, 2, 'Laboratory & Diagnostics', 'प्रयोगशाला और जाँच', 'room', 'Blood tests and sample collection. Imaging is on the first floor.', '#EAF2FB'),
    Z('wc0', 0, 0, -10, 6, 2, 'Accessible Washrooms', 'सुलभ शौचालय', 'service', 'Includes a wheelchair-accessible washroom with grab rails.', '#F1F5F9'),
    Z('lift0', 0, 6, -4, 10, 2, 'Elevator', 'लिफ़्ट', 'service', 'Step-free access to all floors. Buttons have Braille-style raised markings in this model.', '#E2E8F0'),
    Z('stairs0', 0, 10, -8, 16, 2, 'Stairs', 'सीढ़ियाँ', 'service', 'Stairs to the first floor. Use the elevator for step-free access.', '#E2E8F0'),
    Z('ortho', 0, 16, -20, 30, 2, target === 'ortho' ? deptName : 'Orthopaedics', target === 'ortho' ? deptHi : 'हड्डी रोग विभाग', 'room', 'Orthopaedic outpatient clinic with plaster room.', '#E6F7F4'),
    // first floor
    Z('corr1', 1, -30, 2, 30, 8, 'First-floor Corridor', 'पहली मंज़िल गलियारा', 'corridor', 'Department clinics and the radiology rooms (X-ray, ultrasound, CT, MRI).', '#F8FAFC'),
    Z('cardio', 1, -30, -20, -14, 2, target === 'cardio' ? deptName : 'Cardiology', target === 'cardio' ? deptHi : 'हृदय रोग विभाग', 'room', 'Specialist outpatient clinic.', '#E6F7F4'),
    Z('consult', 1, -14, -20, 0, 2, 'Consultation Rooms', 'परामर्श कक्ष', 'room', 'Doctors call patients by token number. Wait outside until your number shows.', '#EEF6FF'),
    Z('wc1', 1, 0, -10, 6, 2, 'Accessible Washrooms', 'सुलभ शौचालय', 'service', 'Wheelchair-accessible washroom.', '#F1F5F9'),
    Z('lift1', 1, 6, -4, 10, 2, 'Elevator', 'लिफ़्ट', 'service', 'Elevator lobby, first floor.', '#E2E8F0'),
    Z('stairs1', 1, 10, -8, 16, 2, 'Stairs', 'सीढ़ियाँ', 'service', 'Stairs to the ground floor.', '#E2E8F0'),
    Z('deptb', 1, 16, -20, 30, 2, deptB.n, deptB.h, 'room', 'Specialist outpatient clinic.', '#E6F7F4'),
    Z('waiting1', 1, -10, 8, 10, 20, 'Clinic Waiting Area', 'क्लिनिक प्रतीक्षा क्षेत्र', 'room', 'Waiting area for first-floor clinics with token display.', '#EEF6FF'),
    Z('xray', 1, 10, 8, 15, 20, 'X-ray Room', 'एक्स-रे कक्ष', 'room', 'Radiology: digital X-ray. Enter only when your name or token is called.', '#EAF2FB'),
    Z('usg', 1, 15, 8, 20, 20, 'Ultrasound Room', 'अल्ट्रासाउंड कक्ष', 'room', 'Radiology: ultrasound scans. A staff member will guide you.', '#EAF2FB'),
    Z('ct', 1, 20, 8, 25, 20, 'CT Scan Room', 'सीटी स्कैन कक्ष', 'room', 'Radiology: computed tomography. Follow the radiographer’s instructions.', '#EAF2FB'),
    Z('mri', 1, 25, 8, 30, 20, 'MRI Room', 'एमआरआई कक्ष', 'room', 'Radiology: magnetic resonance imaging. Remove all metal objects before entering.', '#EAF2FB'),
    Z('admin1', 1, -30, 8, -10, 20, 'Patient Help Office', 'मरीज़ सहायता कार्यालय', 'room', 'Help with forms, schemes information and lost items.', '#FFF6E8'),
    // outdoor
    Z('dropoff', 0, -12, 20, 12, 28, 'Drop-off Zone', 'उतरने का स्थान', 'outdoor', 'Vehicles drop patients here under the canopy. A ramp leads to the entrance.', '#DDEFE9'),
    Z('parking', 0, -40, 28, 40, 48, 'Parking', 'पार्किंग', 'outdoor', 'Visitor parking with reserved accessible bays near the entrance.', '#DDE3E6'),
  ];

  const walls: Wall[] = [];
  for (const f of [0, 1]) {
    // exterior with windows (glass segments) and the entrance gap on the ground floor
    walls.push({ floor: f, x1: -30, z1: -20, x2: 30, z2: -20, exterior: true });
    walls.push({ floor: f, x1: -30, z1: -20, x2: -30, z2: 20, exterior: true });
    walls.push({ floor: f, x1: 30, z1: -20, x2: 30, z2: 20, exterior: true });
    walls.push({ floor: f, x1: -30, z1: 20, x2: 30, z2: 20, exterior: true, gaps: f === 0 ? [[-3, 3]] : [] });
    // corridor north wall with doors
    walls.push({ floor: f, x1: -30, z1: 2, x2: 30, z2: 2, gaps: [[-23, -21], [-8, -6], [2, 4], [6.2, 9.8], [11, 15], [22, 24]] });
    // corridor south wall
    walls.push({ floor: f, x1: -30, z1: 8, x2: 30, z2: 8, gaps: f === 0 ? [[-25, -23], [-15, -13], [-10, 10], [18, 22]] : [[-21, -19], [-10, 10], [11.5, 13.5], [16.5, 18.5], [21.5, 23.5], [26.5, 28.5]] });
    // north partitions
    for (const x of [-14, 0, 16]) walls.push({ floor: f, x1: x, z1: -20, x2: x, z2: 2 });
    walls.push({ floor: f, x1: 6, z1: -20, x2: 6, z2: 2 });
    walls.push({ floor: f, x1: 0, z1: -10, x2: 6, z2: -10 });
    walls.push({ floor: f, x1: 6, z1: -4, x2: 10, z2: -4 });
    walls.push({ floor: f, x1: 10, z1: -20, x2: 10, z2: 2 });
    walls.push({ floor: f, x1: 10, z1: -8, x2: 16, z2: -8 });
    // south partitions
    if (f === 0) { walls.push({ floor: 0, x1: -18, z1: 8, x2: -18, z2: 20 }); walls.push({ floor: 0, x1: -10, z1: 8, x2: -10, z2: 20 }); walls.push({ floor: 0, x1: 10, z1: 8, x2: 10, z2: 20, gaps: [[11, 18]] }); }
    else { walls.push({ floor: 1, x1: -10, z1: 8, x2: -10, z2: 20 }); for (const x of [10, 15, 20, 25]) walls.push({ floor: 1, x1: x, z1: 8, x2: x, z2: 20 }); }
  }

  const doors: Door[] = [
    { floor: 0, x: 0, z: 20, axis: 'x', width: 6, zone: 'lobby', auto: true },
    ...[0, 1].flatMap((f) => [
      { floor: f, x: -22, z: 2, axis: 'x' as const, width: 2, zone: f ? 'cardio' : 'opd' },
      { floor: f, x: -7, z: 2, axis: 'x' as const, width: 2, zone: f ? 'consult' : 'lab' },
      { floor: f, x: 3, z: 2, axis: 'x' as const, width: 2, zone: f ? 'wc1' : 'wc0', auto: true },
      { floor: f, x: 23, z: 2, axis: 'x' as const, width: 2, zone: f ? 'deptb' : 'ortho' },
    ]),
    { floor: 0, x: -24, z: 8, axis: 'x', width: 2, zone: 'pharmacy', auto: true },
    { floor: 0, x: -14, z: 8, axis: 'x', width: 2, zone: 'cafe', auto: true },
    { floor: 0, x: 20, z: 8, axis: 'x', width: 4, zone: 'waiting', auto: true },
    { floor: 1, x: -20, z: 8, axis: 'x', width: 2, zone: 'admin1' },
    ...(['xray', 'usg', 'ct', 'mri'] as const).map((zone, i) => ({ floor: 1, x: 12.5 + i * 5, z: 8, axis: 'x' as const, width: 2, zone })),
  ];

  // navigation graph
  const N: NavNode[] = [];
  const E: NavEdge[] = [];
  const n = (id: string, x: number, z: number, floor: number, zone?: string) => N.push({ id, x, z, floor, zone });
  const e = (a: string, b: string, extra: Partial<NavEdge> = {}) => E.push({ a, b, ...extra });
  n('out-car', 0, 36, 0, 'parking'); n('out-drop', 0, 27, 0, 'dropoff'); n('out-steps', 0, 24.6, 0, 'dropoff');
  n('ramp-b', 13.5, 23.75, 0, 'dropoff'); n('ramp-t', 5.5, 23.75, 0, 'dropoff'); n('plinth-r', 4.5, 21.6, 0, 'dropoff'); n('plinth', 0, 21.6, 0, 'dropoff');
  n('entrance', 0, 18.6, 0, 'lobby'); n('reception', 0, 15.2, 0, 'lobby'); n('lobby-c', 0, 10, 0, 'lobby');
  e('out-car', 'out-drop'); e('out-drop', 'out-steps'); e('out-steps', 'plinth', { stairs: true }); n('ramp-o', 14.5, 26, 0, 'dropoff'); e('out-drop', 'ramp-o'); e('ramp-o', 'ramp-b'); e('ramp-b', 'ramp-t'); e('ramp-t', 'plinth-r'); e('plinth-r', 'plinth'); e('plinth', 'entrance');
  n('lobby-w', -5.5, 12.5, 0, 'lobby'); e('entrance', 'reception'); e('reception', 'lobby-w'); e('lobby-w', 'lobby-c');
  for (const f of [0, 1]) {
    const xs = [-28, -24, -22, -14, -7, 0, 3, 8, 12.5, 13, 17.5, 20, 22.5, 23, 27.5, 28];
    xs.forEach((x, i) => { n(`c${f}_${x}`, x, 5, f, f ? 'corr1' : 'corr0'); if (i) e(`c${f}_${xs[i - 1]}`, `c${f}_${x}`); });
    n(`lift${f}`, 8, -1, f, `lift${f}`); e(`c${f}_8`, `lift${f}`);
    n(`stairs${f}`, 13, -1, f, `stairs${f}`); e(`c${f}_13`, `stairs${f}`);
    n(`wc${f}`, 3, -5, f, `wc${f}`); e(`c${f}_3`, `wc${f}`);
  }
  e('lift0', 'lift1', { lift: true }); e('stairs0', 'stairs1', { stairs: true });
  e('lobby-c', 'c0_0');
  n('opd', -22, -9, 0, 'opd'); e('c0_-22', 'opd');
  n('lab', -7, -9, 0, 'lab'); e('c0_-7', 'lab');
  n('ortho', 23, -9, 0, 'ortho'); e('c0_23', 'ortho');
  n('pharmacy', -24, 14, 0, 'pharmacy'); e('c0_-24', 'pharmacy');
  n('cafe', -14, 14, 0, 'cafe'); e('c0_-14', 'cafe');
  n('waiting', 20, 14, 0, 'waiting'); e('c0_20', 'waiting'); n('lobby-e', 8, 14.5, 0, 'lobby'); e('reception', 'lobby-e'); e('lobby-e', 'waiting');
  n('cardio', -22, -9, 1, 'cardio'); e('c1_-22', 'cardio');
  n('consult', -7, -9, 1, 'consult'); e('c1_-7', 'consult');
  n('deptb', 23, -9, 1, 'deptb'); e('c1_23', 'deptb');
  n('waiting1', 0, 14, 1, 'waiting1'); e('c1_0', 'waiting1');
  (['xray', 'usg', 'ct', 'mri'] as const).forEach((id, i) => { n(id, 12.5 + i * 5, 10.5, 1, id); e(`c1_${12.5 + i * 5}`, id); });
  n('admin1', -20, 14, 1, 'admin1'); e('c1_-22', 'admin1');

  const destinations = [
    { id: 'reception', node: 'reception', icon: 'R' },
    { id: target, node: target === 'deptb' ? 'deptb' : target, icon: '★' },
    { id: 'opd', node: 'opd', icon: 'O' }, { id: 'ortho', node: 'ortho', icon: 'B' }, { id: 'cardio', node: 'cardio', icon: 'H' },
    { id: 'consult', node: 'consult', icon: 'C' }, { id: 'pharmacy', node: 'pharmacy', icon: 'P' }, { id: 'lab', node: 'lab', icon: 'L' },
    { id: 'waiting', node: 'waiting', icon: 'W' }, { id: 'xray', node: 'xray', icon: 'X' }, { id: 'usg', node: 'usg', icon: 'U' }, { id: 'ct', node: 'ct', icon: 'C' }, { id: 'mri', node: 'mri', icon: 'M' }, { id: 'cafe', node: 'cafe', icon: 'F' },
    { id: 'lift0', node: 'lift0', icon: 'E' }, { id: 'wc0', node: 'wc0', icon: 'T' }, { id: 'entrance', node: 'entrance', icon: '⇦' }, { id: 'dropoff', node: 'out-drop', icon: '⇩' },
  ].filter((d, i, a) => a.findIndex((x) => x.id === d.id) === i);

  return { zones, walls, doors, nodes: N, edges: E, destinations, target };
}

export type Layout = ReturnType<typeof buildLayout>;

/** Dijkstra over the nav graph. Wheelchair routes exclude stair edges. */
export function findPath(L: Layout, from: string, to: string, wheelchair: boolean): string[] {
  const dist = new Map<string, number>(); const prev = new Map<string, string>();
  const q = new Set(L.nodes.map((n) => n.id));
  const pos = new Map(L.nodes.map((n) => [n.id, n]));
  L.nodes.forEach((n) => dist.set(n.id, Infinity)); dist.set(from, 0);
  while (q.size) {
    let u = ''; let best = Infinity;
    for (const id of q) if ((dist.get(id) ?? Infinity) < best) { best = dist.get(id)!; u = id; }
    if (!u || u === to) break;
    q.delete(u);
    for (const ed of L.edges) {
      if (ed.a !== u && ed.b !== u) continue;
      if (wheelchair && ed.stairs) continue;
      const v = ed.a === u ? ed.b : ed.a;
      if (!q.has(v)) continue;
      const a = pos.get(u)!, b = pos.get(v)!;
      const w = Math.hypot(a.x - b.x, a.z - b.z) + (ed.lift ? 12 : ed.stairs ? 9 : 0);
      if (best + w < dist.get(v)!) { dist.set(v, best + w); prev.set(v, u); }
    }
  }
  if (!prev.has(to) && from !== to) return [];
  const path = [to]; let c = to;
  while (c !== from) { c = prev.get(c)!; path.unshift(c); }
  return path;
}

export function zoneAt(L: Layout, x: number, z: number, floor: number) {
  return L.zones.find((zn) => zn.floor === floor && x >= zn.x1 && x <= zn.x2 && z >= zn.z1 && z <= zn.z2 && zn.kind !== 'corridor')
    ?? L.zones.find((zn) => zn.floor === floor && x >= zn.x1 && x <= zn.x2 && z >= zn.z1 && z <= zn.z2);
}

export function deptLabel(deptId?: string) {
  const d = deptId ? getDB().departments.find((x) => x.id === deptId) : undefined;
  return d ? { id: d.id, name: d.name, hi: d.hi } : { id: 'cardiology', name: 'Cardiology', hi: 'हृदय रोग विभाग' };
}
