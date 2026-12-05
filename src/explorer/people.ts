// Original procedural human characters for the explorer (no external models).
// Jointed bodies (hip, knee, shoulder, elbow, neck) with clothing variants and a natural walk cycle.
// Each character is a THREE.LOD: full body near the camera, a single simplified mesh far away.
import * as THREE from 'three';

export type Outfit = 'scrubs' | 'coat' | 'kurta' | 'salwar' | 'shirt' | 'saree';
export interface PersonSpec { outfit: Outfit; top: string; bottom: string; skin: string; hair: string; height: number; build: number; longHair?: boolean; staff?: boolean; role?: string }

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function M(color: string, rough = 0.85, sheen = false): THREE.MeshStandardMaterial {
  const k = color + rough + sheen;
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMapIntensity: sheen ? 0.9 : 0.5 }));
  return matCache.get(k)!;
}
export function disposePeopleMaterials() { matCache.forEach((m) => m.dispose()); matCache.clear(); }

function lathe(points: [number, number][], segs = 16) { return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segs); }
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = false; return m; }

export interface Rig { root: THREE.Group; hips: THREE.Group; spine: THREE.Group; head: THREE.Group; thighL: THREE.Group; thighR: THREE.Group; shinL: THREE.Group; shinR: THREE.Group; armL: THREE.Group; armR: THREE.Group; foreL: THREE.Group; foreR: THREE.Group; phase: number; hipY: number }

/** Builds the detailed rig. Dimensions are in metres for a person of spec.height. */
function buildRig(sp: PersonSpec): Rig {
  const s = sp.height / 1.7; const w = sp.build;
  const root = new THREE.Group();
  const skin = M(sp.skin, 0.6, true); const top = M(sp.top, 0.9); const bottom = M(sp.bottom, 0.9); const hairM = M(sp.hair, 0.7, true); const shoe = M('#2B2724', 0.55);
  const hipY = 0.92 * s;
  const hips = new THREE.Group(); hips.position.y = hipY; root.add(hips);
  // pelvis
  hips.add(mesh(lathe([[0.001, -0.1], [0.15 * w, -0.08], [0.165 * w, 0.02], [0.15 * w, 0.1], [0.001, 0.1]].map(([r, y]) => [r * s, y * s] as [number, number])), sp.outfit === 'coat' || sp.outfit === 'kurta' ? bottom : bottom));
  // legs: thigh pivot at hip, shin pivot at knee
  const legLen = 0.44 * s, shinLen = 0.44 * s;
  const mkLeg = (x: number) => {
    const thigh = new THREE.Group(); thigh.position.set(x * w * s, -0.04 * s, 0); hips.add(thigh);
    const tg = new THREE.CapsuleGeometry(0.068 * s * w, legLen - 0.1 * s, 4, 10); tg.translate(0, -legLen / 2, 0); thigh.add(mesh(tg, sp.outfit === 'saree' || sp.outfit === 'salwar' ? bottom : bottom));
    const shin = new THREE.Group(); shin.position.y = -legLen; thigh.add(shin);
    const sg = new THREE.CapsuleGeometry(0.052 * s, shinLen - 0.09 * s, 4, 10); sg.translate(0, -shinLen / 2, 0); shin.add(mesh(sg, bottom));
    const foot = mesh(new THREE.BoxGeometry(0.095 * s, 0.07 * s, 0.25 * s), shoe); foot.position.set(0, -shinLen - 0.01 * s, 0.05 * s); foot.geometry.translate(0, 0, 0); shin.add(foot);
    return { thigh, shin };
  };
  const L = mkLeg(-0.095), Rr = mkLeg(0.095);
  // torso
  const spine = new THREE.Group(); spine.position.y = 0.06 * s; hips.add(spine);
  const torsoPts: [number, number][] = [[0.15, 0], [0.155, 0.12], [0.145, 0.24], [0.17, 0.4], [0.19, 0.5], [0.14, 0.56], [0.05, 0.6]];
  const torso = mesh(lathe(torsoPts.map(([r, y]) => [r * s * w, y * s] as [number, number]), 18), top); torso.scale.z = 0.72; spine.add(torso);
  // long garments
  if (sp.outfit === 'coat' || sp.outfit === 'kurta' || sp.outfit === 'salwar' || sp.outfit === 'saree') {
    const len = sp.outfit === 'saree' ? 0.86 : sp.outfit === 'coat' ? 0.5 : 0.42;
    const flare = sp.outfit === 'saree' ? 0.24 : 0.215;
    const g = lathe([[0.16, 0.12], [0.175, 0], [flare, -len * 0.6], [flare + 0.02, -len]].map(([r, y]) => [r * s * w, y * s] as [number, number]), 18);
    const skirt = mesh(g, sp.outfit === 'saree' ? M(sp.top, 0.8, true) : top); skirt.scale.z = 0.8; skirt.position.y = 0.0; spine.add(skirt);
    if (sp.outfit === 'saree') { const pallu = mesh(new THREE.BoxGeometry(0.06 * s, 0.6 * s, 0.24 * s), M(sp.bottom, 0.8, true)); pallu.position.set(0.12 * s, 0.32 * s, 0); pallu.rotation.z = 0.5; spine.add(pallu); }
  }
  if (sp.outfit === 'coat') { // lapels and pockets
    const lap = M('#E9ECEE', 0.8);
    for (const x of [-0.05, 0.05]) { const l = mesh(new THREE.BoxGeometry(0.05 * s, 0.24 * s, 0.01 * s), lap, false); l.position.set(x * s, 0.42 * s, 0.135 * s * w); l.rotation.z = x > 0 ? -0.25 : 0.25; spine.add(l); }
    const steth = mesh(new THREE.TorusGeometry(0.09 * s, 0.008 * s, 6, 20, Math.PI * 1.3), M('#2E3133', 0.4), false); steth.position.set(0, 0.47 * s, 0.11 * s); steth.rotation.set(0.35, 0, Math.PI * 1.15); spine.add(steth);
  }
  if (sp.staff) { const badge = mesh(new THREE.BoxGeometry(0.06 * s, 0.085 * s, 0.006 * s), M('#F4F6F7', 0.4), false); badge.position.set(0.085 * s, 0.38 * s, 0.13 * s * w); spine.add(badge); }
  // arms
  const armLen = 0.3 * s, foreLen = 0.27 * s;
  const mkArm = (x: number) => {
    const arm = new THREE.Group(); arm.position.set(x * s * w, 0.5 * s, 0); spine.add(arm);
    const ag = new THREE.CapsuleGeometry(0.05 * s, armLen - 0.07 * s, 4, 8); ag.translate(0, -armLen / 2, 0); arm.add(mesh(ag, sp.outfit === 'scrubs' ? skin : top));
    if (sp.outfit === 'scrubs') { const sl = mesh(new THREE.CylinderGeometry(0.062 * s, 0.058 * s, 0.13 * s, 10), top); sl.position.y = -0.05 * s; arm.add(sl); }
    const fore = new THREE.Group(); fore.position.y = -armLen; arm.add(fore);
    const fg = new THREE.CapsuleGeometry(0.04 * s, foreLen - 0.06 * s, 4, 8); fg.translate(0, -foreLen / 2, 0); fore.add(mesh(fg, sp.outfit === 'coat' ? top : skin));
    const hand = mesh(new THREE.SphereGeometry(0.045 * s, 10, 8), skin); hand.scale.set(0.8, 1.2, 0.55); hand.position.y = -foreLen - 0.03 * s; fore.add(hand);
    arm.rotation.z = x < 0 ? -0.06 : 0.06;
    return { arm, fore };
  };
  const AL = mkArm(-0.205), AR = mkArm(0.205);
  // neck and head
  const neck = mesh(new THREE.CylinderGeometry(0.045 * s, 0.05 * s, 0.09 * s, 10), skin); neck.position.y = 0.62 * s; spine.add(neck);
  const head = new THREE.Group(); head.position.y = 0.67 * s; spine.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.1 * s, 20, 16), skin); skull.scale.set(0.92, 1.12, 1.0); skull.position.y = 0.1 * s; head.add(skull);
  const nose = mesh(new THREE.ConeGeometry(0.016 * s, 0.04 * s, 6), skin, false); nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.09 * s, 0.1 * s); head.add(nose);
  const eyeM = M('#1A1512', 0.3, true);
  for (const x of [-0.034, 0.034]) { const e = mesh(new THREE.SphereGeometry(0.011 * s, 8, 6), eyeM, false); e.position.set(x * s, 0.12 * s, 0.088 * s); head.add(e); }
  for (const x of [-0.094, 0.094]) { const ear = mesh(new THREE.SphereGeometry(0.02 * s, 8, 6), skin, false); ear.scale.set(0.5, 1, 0.8); ear.position.set(x * s, 0.1 * s, 0); head.add(ear); }
  const hair = mesh(new THREE.SphereGeometry(0.106 * s, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); hair.scale.set(0.95, 1.08, 1.05); hair.position.set(0, 0.115 * s, -0.008 * s); head.add(hair);
  if (sp.longHair) { const bun = mesh(new THREE.SphereGeometry(0.05 * s, 12, 10), hairM); bun.position.set(0, 0.1 * s, -0.11 * s); head.add(bun); const back = mesh(new THREE.CylinderGeometry(0.085 * s, 0.07 * s, 0.16 * s, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8), hairM); back.position.set(0, 0.04 * s, -0.01 * s); head.add(back); }
  if (sp.outfit === 'scrubs' && sp.staff) { const cap = mesh(new THREE.SphereGeometry(0.108 * s, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), top); cap.position.set(0, 0.125 * s, -0.005 * s); head.add(cap); }
  return { root, hips, spine, head, thighL: L.thigh, thighR: Rr.thigh, shinL: L.shin, shinR: Rr.shin, armL: AL.arm, armR: AR.arm, foreL: AL.fore, foreR: AR.fore, phase: Math.random() * 6.28, hipY };
}

function buildLow(sp: PersonSpec) {
  const s = sp.height / 1.7;
  const g = new THREE.Group();
  const body = mesh(new THREE.CapsuleGeometry(0.17 * s * sp.build, 1.05 * s, 2, 8), M(sp.top, 0.9), false); body.position.y = 0.72 * s; body.scale.z = 0.7; g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.1 * s, 8, 6), M(sp.skin, 0.6), false); head.position.y = 1.52 * s; g.add(head);
  return g;
}

export interface Person { lod: THREE.LOD; rig: Rig; spec: PersonSpec }
export function makePerson(sp: PersonSpec): Person {
  const rig = buildRig(sp);
  const lod = new THREE.LOD();
  lod.addLevel(rig.root, 0); lod.addLevel(buildLow(sp), 26);
  lod.autoUpdate = true;
  return { lod, rig, spec: sp };
}
export function setLodDistance(p: Person, d: number) { if (p.lod.levels[1]) p.lod.levels[1].distance = d; }

/** Natural walk cycle: thigh swing, knee flexion in swing phase, counter-swinging arms with elbow bend, pelvis bob and slight torso twist. */
export function animate(p: Person, speed: number, dt: number) {
  const r = p.rig;
  if (speed < 0.05) {
    // idle: weight shift and breathing
    r.phase += dt * 1.2;
    const k = Math.min(1, dt * 6);
    for (const g of [r.thighL, r.thighR, r.shinL, r.shinR, r.armL, r.armR]) g.rotation.x += (0 - g.rotation.x) * k;
    r.foreL.rotation.x += (-0.12 - r.foreL.rotation.x) * k; r.foreR.rotation.x += (-0.12 - r.foreR.rotation.x) * k;
    r.hips.position.y = r.hipY + Math.sin(r.phase) * 0.004; r.spine.rotation.y = 0; r.spine.rotation.x = Math.sin(r.phase * 0.5) * 0.01;
    return;
  }
  const stride = 0.75 * (p.spec.height / 1.7);
  r.phase += dt * speed / stride * Math.PI;
  const ph = r.phase; const amp = Math.min(1, speed / 1.2);
  const sw = Math.sin(ph), cw = Math.cos(ph);
  r.thighL.rotation.x = -0.42 * sw * amp; r.thighR.rotation.x = 0.42 * sw * amp;
  r.shinL.rotation.x = (0.08 + Math.max(0, cw) * 0.85) * amp; r.shinR.rotation.x = (0.08 + Math.max(0, -cw) * 0.85) * amp;
  r.armL.rotation.x = 0.36 * sw * amp; r.armR.rotation.x = -0.36 * sw * amp;
  r.foreL.rotation.x = -0.18 - Math.max(0, -sw) * 0.35 * amp; r.foreR.rotation.x = -0.18 - Math.max(0, sw) * 0.35 * amp;
  r.hips.position.y = r.hipY + Math.abs(Math.cos(ph)) * 0.035 * amp - 0.02 * amp;
  r.hips.rotation.y = sw * 0.07 * amp; r.spine.rotation.y = -sw * 0.1 * amp; r.spine.rotation.x = 0.04 * amp;
  r.head.rotation.y = sw * 0.03 * amp;
}

const SKIN = ['#8D5A3B', '#A86F4C', '#C08A62', '#6F4630', '#B57E58', '#5A3824', '#94613F'];
const HAIR = ['#151210', '#1E1813', '#2B2119', '#4A4440', '#8C8782'];
const pick = <T,>(a: T[], i: number) => a[i % a.length];
/** A believable mix of staff and visitors with muted, realistic colours. */
export function crowd(n: number): PersonSpec[] {
  const out: PersonSpec[] = [];
  for (let i = 0; i < n; i++) {
    const r = (i * 7919) % 97;
    const kind = i % 7;
    const female = i % 2 === 0;
    const base = { skin: pick(SKIN, r), hair: pick(HAIR, r + (i > 10 ? 3 : 0)), height: (female ? 1.55 : 1.68) + ((r % 10) - 5) * 0.012, build: 0.95 + (r % 5) * 0.03, longHair: female };
    if (kind === 0) out.push({ ...base, outfit: 'coat', top: '#ECEFF1', bottom: pick(['#3B4651', '#5A5F66', '#2F3A44'], r), staff: true, role: 'doctor' });
    else if (kind === 1) out.push({ ...base, outfit: 'scrubs', top: pick(['#4F7F8C', '#5D7A99', '#5C8A7A'], r), bottom: pick(['#4F7F8C', '#5D7A99', '#5C8A7A'], r), staff: true, role: 'nurse' });
    else if (female) out.push({ ...base, outfit: pick(['salwar', 'saree', 'kurta'] as Outfit[], r), top: pick(['#9C4A4A', '#6C5B8E', '#B98A3E', '#4F7563', '#A0607A', '#3F5F86'], r), bottom: pick(['#E7DCC9', '#3B3F46', '#D8C7A8', '#6E5A4B'], r + 1) });
    else out.push({ ...base, outfit: pick(['shirt', 'kurta', 'shirt'] as Outfit[], r), top: pick(['#7E8C96', '#C9C1AE', '#5B6E86', '#8C6E55', '#E4E1DA', '#556B5A'], r), bottom: pick(['#2E3238', '#4A4E55', '#6B5E4E', '#3A4250'], r) });
  }
  return out;
}
