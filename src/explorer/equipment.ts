// Interactive, educational models of diagnostic and ward equipment.
// Every display shows clearly labelled simulated content: no diagnoses, no real results,
// and no instructions for operating real equipment.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FLOOR_H } from './layout';
import type { Rect } from './world';

import type { EquipKind } from './equip-text';
export type { EquipKind };
export interface Equip {
  id: string; kind: EquipKind; floor: number; x: number; z: number; group: THREE.Group;
  colliders: Rect[]; demo: number; dur: number; screens: Screen[];
  update(dt: number, t: number, near: boolean): void; start(): void; stop(): void;
  status(): string;
}
interface Screen { tex: THREE.CanvasTexture; g: CanvasRenderingContext2D; draw: (g: CanvasRenderingContext2D, t: number, eq: Equip) => void; acc: number }

export { EQUIP_TEXT, EQUIP_DISCLAIMER } from './equip-text';


// ---------- shared materials ----------
let MAT: ReturnType<typeof makeMats> | null = null;
function makeMats() {
  const S = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, ...o });
  return {
    shell: S({ color: '#F1F2F0', roughness: 0.28 }), shell2: S({ color: '#DDE1E2', roughness: 0.35 }), trim: S({ color: '#55606A', roughness: 0.4 }),
    dark: S({ color: '#24292D', roughness: 0.45 }), steel: S({ color: '#C9CED1', roughness: 0.28, metalness: 0.85 }), chrome: S({ color: '#E3E6E8', roughness: 0.12, metalness: 1 }),
    cushion: S({ color: '#4D5A63', roughness: 0.7 }), sheet: S({ color: '#EEF3F5', roughness: 0.9 }), mattress: S({ color: '#5E7F8C', roughness: 0.65 }),
    rubber: S({ color: '#1C1F21', roughness: 0.85 }), accent: S({ color: '#2E8C89', roughness: 0.4 }),
    ledG: new THREE.MeshBasicMaterial({ color: '#39D98A', toneMapped: false }), ledA: new THREE.MeshBasicMaterial({ color: '#FFB020', toneMapped: false }), ledB: new THREE.MeshBasicMaterial({ color: '#6FB4FF', toneMapped: false }),
    laser: new THREE.MeshBasicMaterial({ color: '#FF2A2A', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    field: new THREE.MeshBasicMaterial({ color: '#FFF3C4', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    glass: S({ color: '#CFE3E6', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.25, depthWrite: false }),
    lead: S({ color: '#B9C2C6', roughness: 0.6 }),
  };
}
export function equipMats() { return (MAT ??= makeMats()); }
export function disposeEquipMats() { if (MAT) Object.values(MAT).forEach((m) => m.dispose()); MAT = null; }

const rb = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, cast = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
}
function ringShell(w: number, h: number, depth: number, hole: number, holeY: number, r: number) {
  const s = new THREE.Shape();
  const x0 = -w / 2, y0 = 0, x1 = w / 2, y1 = h;
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  const p = new THREE.Path(); p.absarc(0, holeY, hole, 0, Math.PI * 2, true); s.holes.push(p);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 40 });
  g.translate(0, 0, -depth / 2);
  return g;
}
function screen(parent: THREE.Object3D, w: number, h: number, x: number, y: number, z: number, rotY: number, draw: Screen['draw'], list: Screen[]) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = rotY; parent.add(m);
  const sc: Screen = { tex, g: c.getContext('2d')!, draw, acc: 1 };
  list.push(sc); return sc;
}
function frameScreen(g: CanvasRenderingContext2D, title: string) {
  const { width: w, height: h } = g.canvas;
  g.fillStyle = '#071A22'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0E2E3B'; g.fillRect(0, 0, w, 40);
  g.fillStyle = '#BFE9E3'; g.font = '600 20px system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText(title, 14, 21);
  g.fillStyle = '#FFB020'; g.font = '700 15px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText('SIMULATION', w - 12, 21); g.textAlign = 'left';
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '13px system-ui, sans-serif'; g.fillText('Demo only · not patient data', 14, h - 14);
}
function stepScreen(steps: string[], extra?: (g: CanvasRenderingContext2D, k: number, t: number) => void): Screen['draw'] {
  return (g, t, eq) => {
    const k = eq.demo < 0 ? -1 : Math.min(steps.length - 1, Math.floor(eq.demo / eq.dur * steps.length));
    frameScreen(g, eq.kind === 'ct' ? 'CT console' : eq.kind === 'mri' ? 'MRI console' : 'X-ray console');
    g.font = '600 22px system-ui, sans-serif';
    steps.forEach((s, i) => { g.fillStyle = i < k ? '#5FD3A4' : i === k ? '#FFFFFF' : 'rgba(255,255,255,.35)'; g.fillText(`${i < k ? '✓' : i === k ? '▸' : '·'} ${s}`, 22, 74 + i * 34); });
    if (k < 0) { g.fillStyle = '#5FD3A4'; g.font = '600 20px system-ui'; g.fillText('Ready · press “Start demo”', 22, 74 + steps.length * 34); }
    const p = eq.demo < 0 ? 0 : eq.demo / eq.dur;
    const w = g.canvas.width; g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(22, g.canvas.height - 52, w - 44, 10); g.fillStyle = '#2EC4B6'; g.fillRect(22, g.canvas.height - 52, (w - 44) * p, 10);
    extra?.(g, k, t);
  };
}

// ---------- builders ----------
interface Ctx { floor: number; list: Equip[] }
function base(id: string, kind: EquipKind, floor: number, x: number, z: number, rotY = 0, dur = 12): Equip & { anim: (dt: number, t: number) => void } {
  const g = new THREE.Group(); g.position.set(x, floor * FLOOR_H, z); g.rotation.y = rotY;
  const eq = {
    id, kind, floor, x, z, group: g, colliders: [] as Rect[], demo: -1, dur, screens: [] as Screen[], anim: (_dt: number, _t: number) => undefined as void,
    update(dt: number, t: number, near: boolean) {
      if (eq.demo >= 0) { eq.demo += dt; if (eq.demo >= eq.dur) eq.demo = -1; }
      eq.anim(dt, t);
      if (!near) return;
      for (const s of eq.screens) { s.acc += dt; if (s.acc > 1 / 15) { s.acc = 0; s.draw(s.g, t, eq); s.tex.needsUpdate = true; } }
    },
    start() { eq.demo = 0; }, stop() { eq.demo = -1; },
    status() { return eq.demo < 0 ? 'idle' : 'running'; },
  };
  return eq;
}
const col = (eq: Equip, x1: number, z1: number, x2: number, z2: number) => eq.colliders.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), floor: eq.floor });

function patientTable(parent: THREE.Object3D, len: number, topY: number) {
  const m = equipMats();
  const ped = add(parent, rb(0.55, topY - 0.12, 1.0, 0.08), m.shell, 0, (topY - 0.12) / 2, -0.6);
  ped.userData.k = 'ped';
  const cradle = new THREE.Group(); cradle.position.set(0, topY, -len / 2 + 0.2); parent.add(cradle);
  add(cradle, rb(0.52, 0.07, len, 0.03), m.shell2, 0, 0, 0);
  add(cradle, rb(0.46, 0.06, len - 0.1, 0.03), m.cushion, 0, 0.06, 0);
  add(cradle, rb(0.3, 0.07, 0.25, 0.03), m.cushion, 0, 0.11, -len / 2 + 0.25); // head rest
  return cradle;
}

function buildCT(c: Ctx, x: number, z: number) {
  const eq = base('ct', 'ct', c.floor, x, z, 0, 16); const m = equipMats(); const g = eq.group;
  // gantry faces -z (towards the door), centred at local z = +1.4
  const gantry = new THREE.Group(); gantry.position.z = 1.5; g.add(gantry);
  add(gantry, ringShell(2.0, 2.0, 0.7, 0.38, 1.05, 0.38), m.shell, 0, 0.02, 0);
  const trim = add(gantry, new THREE.TorusGeometry(0.42, 0.035, 12, 48), m.trim, 0, 1.07, -0.39); trim.castShadow = false;
  const rotor = new THREE.Group(); rotor.position.set(0, 1.07, 0); gantry.add(rotor);
  add(rotor, new THREE.TorusGeometry(0.4, 0.03, 8, 40), m.dark, 0, 0, 0, false);
  for (let i = 0; i < 6; i++) { const b = add(rotor, new THREE.BoxGeometry(0.06, 0.05, 0.3), m.trim, Math.cos(i) * 0.41, Math.sin(i) * 0.41, 0, false); b.rotation.z = i; }
  // control pads and status lights on the gantry face
  for (const sx of [-1, 1]) { add(gantry, rb(0.16, 0.12, 0.03, 0.01), m.dark, sx * 0.62, 1.07, -0.39, false); add(gantry, new THREE.SphereGeometry(0.012, 8, 6), m.ledG, sx * 0.62 - 0.04, 1.1, -0.41, false); }
  const status = add(gantry, new THREE.BoxGeometry(0.5, 0.025, 0.02), m.ledG, 0, 1.68, -0.39, false);
  // laser alignment guides (thin positioning lines on the gantry face and table surface)
  const lasers = new THREE.Group(); g.add(lasers);
  add(lasers, new THREE.PlaneGeometry(0.004, 0.75), m.laser, 0, 1.12, 1.5 - 0.4, false);
  add(lasers, new THREE.PlaneGeometry(0.9, 0.004), m.laser, 0, 1.5, 1.5 - 0.4, false);
  const lt = add(lasers, new THREE.PlaneGeometry(0.5, 0.004), m.laser, 0, 0.99, 0.6, false); lt.rotation.x = -Math.PI / 2;
  const ll = add(lasers, new THREE.PlaneGeometry(0.004, 1.6), m.laser, 0, 0.99, 0.2, false); ll.rotation.x = -Math.PI / 2;
  const cradle = patientTable(g, 2.4, 0.86);
  col(eq, x - 1.05, z + 1.1, x + 1.05, z + 1.9); col(eq, x - 0.35, z - 1.4, x + 0.35, z + 1.1);
  eq.anim = (dt, t) => {
    const p = eq.demo < 0 ? 0 : eq.demo / eq.dur;
    const laserOn = p > 0.08 && p < 0.35; m.laser.opacity = laserOn ? 0.55 + Math.sin(t * 12) * 0.08 : Math.max(0, m.laser.opacity - dt * 2);
    lasers.visible = m.laser.opacity > 0.01;
    const target = p > 0.32 && p < 0.92 ? 0.15 + Math.min(1, (p - 0.32) / 0.5) * 1.1 : 0;
    cradle.position.z += (-2.4 / 2 + 0.2 + target - cradle.position.z) * Math.min(1, dt * 1.5);
    const scanning = p > 0.38 && p < 0.86; rotor.rotation.z += dt * (scanning ? 9 : 0.2);
    status.material = scanning ? m.ledA : m.ledG;
  };
  screen(g, 0.5, 0.3, 1.15, 1.15, -2.95, Math.PI * 0.05, stepScreen(['Patient positioning (guide lights on)', 'Table moves into the ring', 'Rotating scan (simulation)', 'Complete — no images are produced']), eq.screens);
  return eq;
}

function buildMRI(c: Ctx, x: number, z: number) {
  const eq = base('mri', 'mri', c.floor, x, z, 0, 18); const m = equipMats(); const g = eq.group;
  const mag = new THREE.Group(); mag.position.z = 1.7; g.add(mag);
  add(mag, ringShell(2.2, 2.15, 1.7, 0.33, 1.02, 0.55), m.shell, 0, 0.02, 0);
  add(mag, new THREE.TorusGeometry(0.4, 0.08, 14, 48), m.shell2, 0, 1.04, -0.88);
  const glow = add(mag, new THREE.TorusGeometry(0.47, 0.012, 8, 64), m.ledB, 0, 1.04, -0.9, false);
  add(mag, new THREE.CylinderGeometry(0.335, 0.335, 1.72, 40, 1, true), new THREE.MeshStandardMaterial({ color: '#E8ECEC', side: THREE.BackSide, roughness: 0.5 }), 0, 1.04, 0, false).rotation.x = Math.PI / 2;
  const status = add(mag, new THREE.BoxGeometry(0.3, 0.03, 0.02), m.ledG, 0.72, 1.85, -0.88, false);
  add(mag, rb(0.22, 0.14, 0.03, 0.01), m.dark, -0.72, 1.3, -0.88, false);
  const cradle = patientTable(g, 2.2, 0.84);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20, Math.PI), m.shell2); coil.position.set(0, 0.17, -2.2 / 2 + 0.25); cradle.add(coil);
  col(eq, x - 1.15, z + 0.8, x + 1.15, z + 2.6); col(eq, x - 0.35, z - 1.3, x + 0.35, z + 0.8);
  eq.anim = (dt, t) => {
    const p = eq.demo < 0 ? 0 : eq.demo / eq.dur;
    const target = p > 0.12 && p < 0.9 ? Math.min(1, (p - 0.12) / 0.25) * 1.35 : 0;
    cradle.position.z += (-2.2 / 2 + 0.2 + target - cradle.position.z) * Math.min(1, dt * 1.2);
    const scanning = p > 0.38 && p < 0.86; status.material = scanning ? m.ledA : m.ledG;
    (glow.material as THREE.MeshBasicMaterial).color.setHSL(0.58, 0.8, scanning ? 0.55 + Math.sin(t * 6) * 0.12 : 0.65);
  };
  screen(g, 0.5, 0.3, 1.6, 1.15, -2.95, -Math.PI * 0.05, stepScreen(['Safety check: no metal', 'Table moves into the tunnel', 'Scanning (simulation) — loud knocking is normal', 'Complete — no images are produced']), eq.screens);
  return eq;
}

function buildXray(c: Ctx, x: number, z: number) {
  const eq = base('xray', 'xray', c.floor, x, z, 0, 10); const m = equipMats(); const g = eq.group;
  add(g, rb(0.75, 0.68, 2.1, 0.05), m.shell, 0, 0.34, 0);
  add(g, rb(0.7, 0.05, 2.0, 0.02), m.cushion, 0, 0.71, 0);
  // floor-ceiling tube stand with horizontal arm
  add(g, rb(0.18, 2.6, 0.18, 0.03), m.shell2, 0.95, 1.3, 0);
  const carriage = new THREE.Group(); carriage.position.set(0.95, 1.95, 0); g.add(carriage);
  add(carriage, rb(0.26, 0.22, 0.26, 0.03), m.shell, 0, 0, 0);
  add(carriage, rb(0.9, 0.1, 0.12, 0.03), m.shell2, -0.5, 0, 0);
  const head = new THREE.Group(); head.position.set(-0.95, -0.12, 0); carriage.add(head);
  add(head, rb(0.42, 0.24, 0.26, 0.05), m.shell, 0, 0, 0);
  add(head, rb(0.24, 0.16, 0.24, 0.03), m.trim, 0, -0.2, 0);
  add(head, new THREE.BoxGeometry(0.18, 0.006, 0.18), m.dark, 0, -0.283, 0, false);
  add(head, rb(0.12, 0.08, 0.02, 0.01), m.dark, 0, -0.2, 0.125, false);
  // collimator light field: visible positioning light on the table (not X-rays)
  const field = add(g, new THREE.PlaneGeometry(0.42, 0.52), m.field, 0, 0.745, 0, false); field.rotation.x = -Math.PI / 2;
  // wall stand (bucky)
  add(g, rb(0.16, 2.1, 0.16, 0.03), m.shell2, -1.2, 1.05, 3.6);
  add(g, rb(0.55, 0.6, 0.09, 0.03), m.shell, -1.2, 1.35, 3.52);
  const ready = add(g, new THREE.SphereGeometry(0.02, 8, 6), m.ledG, 0.95, 1.95, 0.14, false);
  col(eq, x - 0.4, z - 1.08, x + 1.08, z + 1.08); col(eq, x - 1.32, z + 3.4, x - 1.08, z + 3.68);
  eq.anim = (dt, t) => {
    const p = eq.demo < 0 ? 0 : eq.demo / eq.dur;
    const tgt = p > 0.05 && p < 0.9 ? 1.72 : 1.95;
    carriage.position.y += (tgt - carriage.position.y) * Math.min(1, dt * 1.6);
    m.field.opacity = p > 0.15 && p < 0.6 ? 0.32 : Math.max(0, m.field.opacity - dt);
    const expo = p > 0.62 && p < 0.68; ready.material = expo ? m.ledA : m.ledG; ready.scale.setScalar(expo ? 1.6 + Math.sin(t * 30) * 0.3 : 1);
  };
  screen(g, 0.45, 0.28, 1.55, 1.15, -2.75, 0, stepScreen(['Patient positioning', 'Light field shows the area', 'Exposure (simulation)', 'Done — no image is produced']), eq.screens);
  return eq;
}

function speckle(g: CanvasRenderingContext2D, t: number) {
  const { width: w, height: h } = g.canvas; const cx = w / 2, cy = 52, R = h - 70;
  g.save(); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, Math.PI / 2 - 0.62, Math.PI / 2 + 0.62); g.closePath(); g.clip();
  g.fillStyle = '#0A0C0D'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const a = Math.PI / 2 + (Math.random() - 0.5) * 1.24, r = 20 + Math.random() * (R - 20);
    const band = 0.5 + 0.5 * Math.sin(r * 0.05 + t * 0.8 + Math.sin(a * 6 + t) * 1.5);
    const v = Math.floor(40 + band * 120 * Math.random());
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 2);
  }
  g.restore();
}
function buildUSG(c: Ctx, x: number, z: number, rotY: number) {
  const eq = base('usg', 'usg', c.floor, x, z, rotY, 14); const m = equipMats(); const g = eq.group;
  add(g, rb(0.55, 0.12, 0.65, 0.04), m.shell2, 0, 0.12, 0);
  for (const [dx, dz] of [[-0.22, -0.26], [0.22, -0.26], [-0.22, 0.26], [0.22, 0.26]]) add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 14), m.rubber, dx, 0.05, dz, false).rotation.z = Math.PI / 2;
  add(g, rb(0.14, 0.62, 0.14, 0.03), m.shell, 0, 0.5, 0.05);
  const panel = add(g, rb(0.62, 0.07, 0.46, 0.03), m.shell, 0, 0.86, -0.04); panel.rotation.x = -0.18;
  const keys = document.createElement('canvas'); keys.width = 256; keys.height = 180; const kg = keys.getContext('2d')!;
  kg.fillStyle = '#E6E9EA'; kg.fillRect(0, 0, 256, 180); kg.fillStyle = '#3B444A';
  for (let r = 0; r < 4; r++) for (let k = 0; k < 10; k++) kg.fillRect(12 + k * 23, 12 + r * 18, 18, 13);
  kg.beginPath(); kg.arc(128, 132, 24, 0, Math.PI * 2); kg.fillStyle = '#20272B'; kg.fill();
  for (const xx of [52, 204]) { kg.beginPath(); kg.arc(xx, 132, 14, 0, Math.PI * 2); kg.fillStyle = '#5A6870'; kg.fill(); }
  const kt = new THREE.CanvasTexture(keys); kt.colorSpace = THREE.SRGBColorSpace;
  const kp = add(g, new THREE.PlaneGeometry(0.56, 0.4), new THREE.MeshStandardMaterial({ map: kt, roughness: 0.6 }), 0, 0.903, -0.04, false); kp.rotation.x = -Math.PI / 2 - 0.18;
  add(g, rb(0.06, 0.3, 0.06, 0.02), m.trim, 0, 1.08, 0.18);
  add(g, rb(0.56, 0.38, 0.05, 0.02), m.dark, 0, 1.36, 0.16);
  // probes and gel
  for (const dx of [-0.26, 0.26]) { add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.08, 10), m.trim, dx, 0.9, -0.24, false); add(g, new THREE.CapsuleGeometry(0.022, 0.09, 4, 8), m.shell2, dx, 0.99, -0.24, false); }
  const cable = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.26, 0.92, -0.24), new THREE.Vector3(-0.4, 0.7, -0.3), new THREE.Vector3(-0.3, 0.45, -0.05), new THREE.Vector3(0, 0.75, 0.1)]), 24, 0.008, 6);
  add(g, cable, m.dark, 0, 0, 0, false);
  add(g, new THREE.CylinderGeometry(0.03, 0.035, 0.14, 10), m.ledB, 0.31, 0.95, 0.12, false);
  screen(g, 0.5, 0.33, 0, 1.36, 0.13, Math.PI, (gg, t, e) => {
    frameScreen(gg, 'Ultrasound');
    if (e.demo >= 0) speckle(gg, t);
    gg.fillStyle = 'rgba(255,255,255,.8)'; gg.font = '600 17px system-ui';
    gg.fillText(e.demo >= 0 ? 'Simulated pattern — not a scan' : 'Ready · press “Start demo”', 14, 62);
  }, eq.screens);
  const wx = Math.cos(rotY), wz = Math.sin(rotY);
  col(eq, x - 0.4 * Math.abs(wx) - 0.35 * Math.abs(wz), z - 0.4, x + 0.4, z + 0.4);
  void wx;
  return eq;
}

function ecgWave(phase: number) {
  const p = phase % 1;
  if (p < 0.1) return Math.sin(p / 0.1 * Math.PI) * 0.12;
  if (p < 0.16) return 0;
  if (p < 0.18) return -0.15;
  if (p < 0.21) return 1;
  if (p < 0.24) return -0.3;
  if (p < 0.4) return 0;
  if (p < 0.55) return Math.sin((p - 0.4) / 0.15 * Math.PI) * 0.25;
  return 0;
}
function traceScreen(title: string, rows: { color: string; fn: (x: number) => number; label: string }[], numbers?: [string, string, string][]): Screen['draw'] {
  return (g, t) => {
    frameScreen(g, title);
    const { width: w, height: h } = g.canvas; const areaW = numbers ? w * 0.66 : w - 28;
    rows.forEach((r, i) => {
      const y0 = 60 + i * ((h - 90) / rows.length), hh = (h - 110) / rows.length;
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.moveTo(14, y0 + hh * 0.6); g.lineTo(14 + areaW, y0 + hh * 0.6); g.stroke();
      g.strokeStyle = r.color; g.lineWidth = 2.2; g.beginPath();
      for (let px = 0; px < areaW; px += 2) { const v = r.fn(px / areaW * 3 + t * 1.1); const y = y0 + hh * 0.6 - v * hh * 0.5; if (px === 0) g.moveTo(14 + px, y); else g.lineTo(14 + px, y); }
      g.stroke(); g.fillStyle = r.color; g.font = '600 14px system-ui'; g.fillText(r.label, 16, y0 + 8);
    });
    numbers?.forEach(([lab, val, col], i) => { const y = 72 + i * 60; g.fillStyle = col; g.font = '600 14px system-ui'; g.fillText(lab, w * 0.7, y); g.font = '700 30px system-ui'; g.fillText(val, w * 0.7, y + 28); });
  };
}
function buildECG(c: Ctx, x: number, z: number, rotY: number) {
  const eq = base('ecg-' + x, 'ecg', c.floor, x, z, rotY, 8); const m = equipMats(); const g = eq.group;
  add(g, rb(0.48, 0.06, 0.4, 0.02), m.shell2, 0, 0.18, 0); add(g, rb(0.06, 0.6, 0.06, 0.02), m.trim, 0, 0.5, 0);
  add(g, rb(0.5, 0.08, 0.36, 0.02), m.shell, 0, 0.85, 0);
  add(g, rb(0.4, 0.28, 0.05, 0.02), m.dark, 0, 1.06, 0.14);
  for (const [dx, dz] of [[-0.18, -0.15], [0.18, -0.15], [-0.18, 0.15], [0.18, 0.15]]) add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), m.rubber, dx, 0.035, dz, false).rotation.z = Math.PI / 2;
  for (let i = 0; i < 4; i++) add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.2 + i * 0.05, 0.86, -0.18), new THREE.Vector3(-0.35 + i * 0.05, 0.6, -0.5), new THREE.Vector3(-0.2 + i * 0.1, 0.72, -0.9)]), 16, 0.004, 5), m.dark, 0, 0, 0, false);
  screen(g, 0.36, 0.24, 0, 1.06, 0.115, Math.PI, traceScreen('ECG · demo signal', [{ color: '#5FE38C', fn: ecgWave, label: 'Lead II (demo)' }, { color: '#5FE38C', fn: (v) => ecgWave(v + 0.05) * 0.7, label: 'Lead V1 (demo)' }]), eq.screens);
  col(eq, x - 0.28, z - 0.25, x + 0.28, z + 0.25);
  return eq;
}
function buildMonitor(c: Ctx, x: number, z: number, rotY: number) {
  const eq = base('mon-' + x + '-' + z, 'monitor', c.floor, x, z, rotY, 8); const m = equipMats(); const g = eq.group;
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const leg = add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), m.chrome, Math.cos(a) * 0.14, 0.05, Math.sin(a) * 0.14, false); leg.rotation.z = Math.PI / 2; leg.rotation.y = -a; add(g, new THREE.SphereGeometry(0.025, 8, 6), m.rubber, Math.cos(a) * 0.28, 0.025, Math.sin(a) * 0.28, false); }
  add(g, new THREE.CylinderGeometry(0.016, 0.016, 1.9, 8), m.chrome, 0, 0.97, 0);
  add(g, rb(0.4, 0.3, 0.08, 0.02), m.shell, 0, 1.3, 0.04);
  add(g, rb(0.08, 0.04, 0.12, 0.01), m.chrome, 0.3, 1.9, 0, false);
  screen(g, 0.34, 0.24, 0, 1.31, 0.085, 0, traceScreen('Patient monitor · DEMO', [{ color: '#5FE38C', fn: ecgWave, label: 'ECG' }, { color: '#4FD0FF', fn: (v) => Math.max(0, Math.sin((v % 1) * Math.PI * 2)) * 0.6, label: 'Pleth' }, { color: '#FFE066', fn: (v) => Math.sin(v * 1.6) * 0.5, label: 'Resp' }], [['HR (demo)', '72', '#5FE38C'], ['SpO2 (demo)', '98', '#4FD0FF'], ['NIBP (demo)', '120/80', '#FFFFFF']]), eq.screens);
  col(eq, x - 0.3, z - 0.3, x + 0.3, z + 0.3);
  return eq;
}
export function buildBed(c: Ctx, x: number, z: number, rotY = 0, interactive = true) {
  const eq = base('bed-' + x + '-' + z, 'bed', c.floor, x, z, rotY, 7); const m = equipMats(); const g = eq.group;
  for (const [dx, dz] of [[-0.4, -0.9], [0.4, -0.9], [-0.4, 0.9], [0.4, 0.9]]) { add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), m.rubber, dx, 0.06, dz, false).rotation.z = Math.PI / 2; add(g, rb(0.05, 0.2, 0.05, 0.01), m.chrome, dx, 0.18, dz, false); }
  add(g, rb(0.9, 0.12, 2.05, 0.03), m.shell2, 0, 0.32, 0);
  add(g, rb(0.86, 0.13, 1.25, 0.05), m.mattress, 0, 0.45, 0.38);
  add(g, rb(0.8, 0.02, 1.2, 0.01), m.sheet, 0, 0.52, 0.38, false);
  const back = new THREE.Group(); back.position.set(0, 0.45, -0.25); g.add(back);
  add(back, rb(0.86, 0.13, 0.78, 0.05), m.mattress, 0, 0, -0.39);
  add(back, rb(0.55, 0.1, 0.3, 0.05), m.sheet, 0, 0.1, -0.55);
  add(g, rb(0.92, 0.55, 0.06, 0.03), m.shell, 0, 0.62, -1.04); add(g, rb(0.92, 0.42, 0.06, 0.03), m.shell, 0, 0.56, 1.04);
  for (const sx of [-1, 1]) { const rail = add(g, rb(0.03, 0.22, 0.85, 0.012), m.shell, sx * 0.46, 0.68, -0.35); rail.castShadow = false; add(g, rb(0.03, 0.06, 0.6, 0.01), m.accent, sx * 0.47, 0.73, -0.4, false); }
  col(eq, x - (rotY ? 1.05 : 0.48), z - (rotY ? 0.48 : 1.05), x + (rotY ? 1.05 : 0.48), z + (rotY ? 0.48 : 1.05));
  if (!interactive) eq.id = '';
  eq.anim = (dt) => { const p = eq.demo < 0 ? 0 : eq.demo / eq.dur; const tgt = p > 0.1 && p < 0.75 ? -0.75 : 0; back.rotation.x += (tgt - back.rotation.x) * Math.min(1, dt * 1.6); };
  return eq;
}

/** Furnishes the four radiology rooms and the clinic cubicles. Coordinates follow layout.ts. */
export function buildEquipment(opts: { cardioCubicles: { x: number; z: number }[]; wardBeds: { x: number; z: number; floor: number }[] }): Equip[] {
  const list: Equip[] = [];
  const c1: Ctx = { floor: 1, list };
  list.push(buildXray(c1, 12.0, 14.8));
  list.push(buildUSG(c1, 18.7, 14.6, -Math.PI / 2));
  list.push(buildBed(c1, 16.8, 14.6, 0));
  list.push(buildCT(c1, 22.5, 14.6));
  list.push(buildMRI(c1, 27.5, 14.4));
  opts.cardioCubicles.forEach((p, i) => { list.push(buildECG(c1, p.x + 0.9, p.z, Math.PI)); if (i === 1) list.push(buildMonitor(c1, p.x - 0.95, p.z - 0.6, 0)); });
  opts.wardBeds.forEach((b) => list.push(buildBed({ floor: b.floor, list }, b.x, b.z, 0)));
  return list;
}
