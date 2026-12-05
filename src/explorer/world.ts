// Procedural construction of the illustrative hospital: architecture, physically based materials,
// suspended ceilings with fixtures, furniture, medical equipment, signage, landscaping and people.
// Everything is generated in code (no downloaded assets). Static meshes are merged per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FLOOR_H, WALL_H, type Layout, type Zone } from './layout';
import { makePerson, crowd, type Person, type PersonSpec } from './people';
import { buildEquipment, EQUIP_TEXT, type Equip } from './equipment';

export interface Rect { x1: number; z1: number; x2: number; z2: number; floor: number }
export interface DoorObj { floor: number; x: number; z: number; width: number; leaves: THREE.Object3D[]; open: number; target: number; hold: boolean; zone: string; rect: Rect; lift?: boolean }
export interface Interactable { id: string; x: number; z: number; floor: number; r: number; label: string; kind: string; data?: unknown }
export interface Walker { p: Person; floor: number; path: { x: number; z: number }[]; i: number; speed: number; idle: number; still?: boolean; face?: number; staff?: boolean; hiddenQ?: boolean }

export const CEIL = 3.0; // suspended ceiling height above each floor

// ---------- procedural textures ----------
function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, w, h); return c;
}
function tex(c: HTMLCanvasElement, srgb = true, aniso = 4) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}
function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, colors: string[], size = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[i % colors.length]; g.fillRect(Math.random() * w, Math.random() * h, size, size); }
}
function veins(g: CanvasRenderingContext2D, w: number, h: number, n: number, color: string) {
  g.save(); g.filter = 'blur(1.2px)';
  for (let k = 0; k < n; k++) {
    g.strokeStyle = color; g.lineWidth = 0.6 + Math.random() * 2.2; g.globalAlpha = 0.06 + Math.random() * 0.12;
    let x = Math.random() * w, y = Math.random() * h; const a = Math.random() * Math.PI; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 40; s++) { x += Math.cos(a + Math.sin(s * 0.4) * 0.8) * w / 40; y += Math.sin(a + Math.cos(s * 0.3) * 0.8) * h / 40; g.lineTo(x, y); }
    g.stroke();
  }
  g.restore(); g.globalAlpha = 1;
}

export function makeMaterials(quality: number) {
  const R = quality === 0 ? 256 : quality >= 2 ? 1024 : 512;
  const an = [1, 4, 8, 12][quality] ?? 4;
  const marbleC = canvas(R, R, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#EEEDEA'); gr.addColorStop(1, '#E4E3DF'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    noise(g, w, h, R * 6, ['rgba(160,160,155,.10)', 'rgba(255,255,255,.25)', 'rgba(190,185,175,.12)'], R / 256);
    veins(g, w, h, 16, '#8E9094'); veins(g, w, h, 8, '#B9A88E');
    g.fillStyle = 'rgba(120,120,118,.5)'; for (const p of [0, w / 2]) { g.fillRect(p, 0, Math.max(1, R / 512), h); g.fillRect(0, p, w, Math.max(1, R / 512)); }
  });
  const marbleRough = canvas(R / 2, R / 2, (g, w, h) => { g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, w, h); noise(g, w, h, R * 2, ['#454545', '#303030'], 2); g.fillStyle = '#c8c8c8'; for (const p of [0, w / 2]) { g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); } });
  const vinylC = canvas(R / 2, R / 2, (g, w, h) => { g.fillStyle = '#D7DEDB'; g.fillRect(0, 0, w, h); noise(g, w, h, R * 4, ['#C9D1CE', '#E6EBE9', '#BFC9C6', '#D0C9BF'], 2); });
  const tilesC = canvas(R / 2, R / 2, (g, w, h) => { g.fillStyle = '#F1F3F2'; g.fillRect(0, 0, w, h); noise(g, w, h, R, ['#E8EBEA', '#F8F9F9'], 2); g.fillStyle = '#B8C0C0'; const n = 4; for (let i = 0; i <= n; i++) { g.fillRect(i * w / n - 1, 0, 2, h); g.fillRect(0, i * h / n - 1, w, 2); } });
  const paintC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, ['#7a7a7a', '#868686'], 2); });
  const woodC = canvas(R / 2, R / 2, (g, w, h) => {
    g.fillStyle = '#B8946C'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${95 + Math.random() * 40},${62 + Math.random() * 25},${35},.28)`; g.lineWidth = 0.6 + Math.random() * 1.8; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 5, w * 0.6, y - 5, w, y + 2); g.stroke(); }
  });
  const ceilC = canvas(R / 2, R / 2, (g, w, h) => {
    g.fillStyle = '#F3F3F0'; g.fillRect(0, 0, w, h); noise(g, w, h, R * 5, ['#E3E3DF', '#FAFAF8', '#D9D9D4'], 1.5);
    g.fillStyle = '#C9CDCF'; for (const p of [0, w / 2]) { g.fillRect(p, 0, Math.max(2, R / 128), h); g.fillRect(0, p, w, Math.max(2, R / 128)); }
  });
  const ceilBump = canvas(R / 4, R / 4, (g, w, h) => { g.fillStyle = '#bbb'; g.fillRect(0, 0, w, h); noise(g, w, h, R * 2, ['#a0a0a0', '#d0d0d0'], 1); g.fillStyle = '#000'; for (const p of [0, w / 2]) { g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); } });
  const ventC = canvas(128, 128, (g) => { g.fillStyle = '#E9EBEC'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#B9BEC1'; g.lineWidth = 3; for (let i = 0; i < 5; i++) g.strokeRect(8 + i * 11, 8 + i * 11, 112 - i * 22, 112 - i * 22); g.fillStyle = '#7E868B'; g.fillRect(58, 58, 12, 12); });
  const fabricC = canvas(128, 128, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.fillStyle = y % 4 ? '#8a8a8a' : '#767676'; g.fillRect(0, y, w, 1); } for (let x = 0; x < w; x += 2) { g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(x, 0, 1, h); } });
  const grassC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#6C8F52'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, ['#5F8248', '#78995C', '#829F62', '#557740', '#8C9B5E'], 2); });
  const asphaltC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#53595C'; g.fillRect(0, 0, w, h); noise(g, w, h, 9000, ['#4A5053', '#5F6669', '#44494C', '#6A7073'], 2); });
  const pavingC = canvas(256, 256, (g, w, h) => {
    g.fillStyle = '#CFCAC0'; g.fillRect(0, 0, w, h); noise(g, w, h, 3000, ['#C4BEB2', '#D9D5CC', '#BDB6A9'], 2);
    g.strokeStyle = '#B0A898'; g.lineWidth = 2; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
  });
  const facadeC = canvas(256, 256, (g, w, h) => { g.fillStyle = '#E2E4E2'; g.fillRect(0, 0, w, h); noise(g, w, h, 4000, ['#D9DBD9', '#EAECEA'], 2); g.fillStyle = '#B9BDBC'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); });
  const steelC = canvas(256, 64, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},${Math.random() > 0.5 ? 255 : 0},.05)`; g.fillRect(0, Math.random() * h, w, 1); } });
  const T = (c: HTMLCanvasElement, srgb = true) => tex(c, srgb, an);
  const marble = T(marbleC), vinyl = T(vinylC), tiles = T(tilesC), wood = T(woodC), ceil = T(ceilC), fabric = T(fabricC, false), paint = T(paintC, false), steel = T(steelC, false);
  const grass = T(grassC); grass.repeat.set(60, 60); const asphalt = T(asphaltC); asphalt.repeat.set(30, 8); const paving = T(pavingC); paving.repeat.set(16, 12);
  const facade = T(facadeC);
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
  const m = {
    marble: std({ map: marble, roughnessMap: T(marbleRough, false), roughness: 1, envMapIntensity: 1.1 }),
    vinyl: std({ map: vinyl, roughness: 0.42, envMapIntensity: 0.7 }),
    tiles: std({ map: tiles, roughness: 0.25, bumpMap: tiles, bumpScale: 0.6 }),
    wall: std({ color: '#EEEEEA', roughness: 0.92, bumpMap: paint, bumpScale: 0.15 }),
    wallMint: std({ color: '#D8E6DF', roughness: 0.92, bumpMap: paint, bumpScale: 0.15 }),
    wallBlue: std({ color: '#DCE3E9', roughness: 0.92, bumpMap: paint, bumpScale: 0.15 }),
    wallWarm: std({ color: '#EAE2D6', roughness: 0.92, bumpMap: paint, bumpScale: 0.15 }),
    facade: std({ map: facade, roughness: 0.75, bumpMap: facade, bumpScale: 0.3 }),
    spandrel: std({ color: '#2F3A40', roughness: 0.25, metalness: 0.3 }),
    navy: std({ color: '#1E3440', roughness: 0.45 }), teal: std({ color: '#2E8C86', roughness: 0.45 }), tealDoor: std({ color: '#5E8F8C', roughness: 0.5 }),
    wood: std({ map: wood, roughness: 0.55 }), quartz: std({ color: '#F2F1EE', roughness: 0.22, envMapIntensity: 1.2 }),
    alu: std({ color: '#AEB5B9', roughness: 0.35, metalness: 0.8, map: steel }), steel: std({ color: '#C6CBCE', roughness: 0.3, metalness: 0.9, map: steel }),
    chrome: std({ color: '#E7E9EA', roughness: 0.1, metalness: 1 }), dark: std({ color: '#2B3135', roughness: 0.5 }),
    white: std({ color: '#F6F7F6', roughness: 0.45 }), plastic: std({ color: '#E9ECEC', roughness: 0.35 }),
    seat: std({ color: '#4C6672', roughness: 0.85, bumpMap: fabric, bumpScale: 0.5 }), seat2: std({ color: '#6B7F78', roughness: 0.85, bumpMap: fabric, bumpScale: 0.5 }), seatWarm: std({ color: '#8A6E5A', roughness: 0.85, bumpMap: fabric, bumpScale: 0.5 }),
    vinylSeat: std({ color: '#3E6E6B', roughness: 0.4 }),
    glass: new THREE.MeshStandardMaterial({ color: '#D5E7EA', transparent: true, opacity: 0.18, roughness: 0.03, metalness: 0.25, envMapIntensity: 1.6, depthWrite: false }),
    windowGlass: new THREE.MeshStandardMaterial({ color: '#9FB9C2', transparent: true, opacity: 0.32, roughness: 0.04, metalness: 0.4, envMapIntensity: 2, depthWrite: false }),
    grass: std({ map: grass, roughness: 1 }), asphalt: std({ map: asphalt, roughness: 0.95 }), paving: std({ map: paving, roughness: 0.85 }), concrete: std({ color: '#BFC3C2', roughness: 0.9, bumpMap: paint, bumpScale: 0.4 }),
    kerb: std({ color: '#A7ABAA', roughness: 0.9 }),
    leaf: std({ color: '#4E7A45', roughness: 0.85, flatShading: true }), leaf2: std({ color: '#6A8F4E', roughness: 0.85, flatShading: true }), leaf3: std({ color: '#3D6638', roughness: 0.85, flatShading: true }), bark: std({ color: '#5E4A39', roughness: 1 }),
    soil: std({ color: '#5A4636', roughness: 1 }), planter: std({ color: '#8F969A', roughness: 0.7 }),
    ceiling: std({ map: ceil, roughness: 0.95, bumpMap: T(ceilBump, false), bumpScale: 0.4 }),
    panel: new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFF8EC', emissiveIntensity: 1.25, roughness: 0.4 }),
    vent: std({ map: T(ventC), roughness: 0.6 }),
    red: std({ color: '#B23A34', roughness: 0.4 }), yellow: std({ color: '#D9B44A' }), line: std({ color: '#E8E8E2', roughness: 0.8 }),
    rubber: std({ color: '#1E2225', roughness: 0.9 }), carBlue: std({ color: '#36506E', roughness: 0.25, metalness: 0.6 }), carWhite: std({ color: '#E8EAEA', roughness: 0.25, metalness: 0.5 }),
    carRed: std({ color: '#7E2F2B', roughness: 0.25, metalness: 0.6 }), carGrey: std({ color: '#7D858A', roughness: 0.25, metalness: 0.6 }), carSilver: std({ color: '#B4B9BC', roughness: 0.22, metalness: 0.7 }),
    bayBlue: std({ color: '#3A5F8F', roughness: 0.9 }), curtain: std({ color: '#A9C2C4', roughness: 0.95, side: THREE.DoubleSide, bumpMap: fabric, bumpScale: 0.6 }),
    mirror: std({ color: '#DDE6EA', roughness: 0.02, metalness: 1 }), paper: std({ color: '#F5F2E8', roughness: 0.95 }),
    box1: std({ color: '#D8D2C4', roughness: 0.8 }), box2: std({ color: '#C9D6DA', roughness: 0.8 }), box3: std({ color: '#E3D9C9', roughness: 0.8 }), box4: std({ color: '#B8C7BC', roughness: 0.8 }),
  };
  return m;
}
export type Mats = ReturnType<typeof makeMaterials>;
type MatKey = keyof Mats;

// ---------- batching ----------
export class Batcher {
  parts = new Map<string, { mat: MatKey; floor: number; detail: boolean; cast: boolean; geos: THREE.BufferGeometry[] }>();
  add(geo: THREE.BufferGeometry, mat: MatKey, pos: [number, number, number], floor: number, opts: { rotY?: number; rotX?: number; rotZ?: number; cast?: boolean; detail?: boolean; scale?: [number, number, number] } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    const mtx = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(opts.rotX ?? 0, opts.rotY ?? 0, opts.rotZ ?? 0)), new THREE.Vector3(...(opts.scale ?? [1, 1, 1])));
    g.applyMatrix4(mtx);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    const cast = opts.cast ?? true; const detail = !!opts.detail;
    const key = `${mat}|${floor}|${detail}|${cast}`;
    if (!this.parts.has(key)) this.parts.set(key, { mat, floor, detail, cast, geos: [] });
    this.parts.get(key)!.geos.push(g);
  }
  box(w: number, h: number, d: number, mat: MatKey, x: number, y: number, z: number, floor: number, opts: Parameters<Batcher['add']>[4] = {}) {
    this.add(new THREE.BoxGeometry(w, h, d), mat, [x, y + h / 2, z], floor, opts);
  }
  rbox(w: number, h: number, d: number, r: number, mat: MatKey, x: number, y: number, z: number, floor: number, opts: Parameters<Batcher['add']>[4] = {}) {
    this.add(new RoundedBoxGeometry(w, h, d, 2, Math.max(0.002, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))), mat, [x, y + h / 2, z], floor, opts);
  }
  /** Box whose UVs are scaled to world metres (for tiled textures). */
  tiled(w: number, h: number, d: number, mat: MatKey, x: number, y: number, z: number, floor: number, unit: number, opts: Parameters<Batcher['add']>[4] = {}) {
    const geo = new THREE.BoxGeometry(w, h, d); const uv = geo.attributes.uv as THREE.BufferAttribute; const nrm = geo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      const ny = Math.abs(nrm.getY(i)), nx = Math.abs(nrm.getX(i));
      const su = ny > 0.5 ? w : nx > 0.5 ? d : w; const sv = ny > 0.5 ? d : h;
      uv.setXY(i, uv.getX(i) * su / unit, uv.getY(i) * sv / unit);
    }
    this.add(geo, mat, [x, y + h / 2, z], floor, opts);
  }
  build(mats: Mats, groups: THREE.Group[]) {
    for (const p of this.parts.values()) {
      const merged = mergeGeometries(p.geos, false);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mats[p.mat]);
      const transparent = p.mat === 'glass' || p.mat === 'windowGlass' || p.mat === 'panel';
      mesh.castShadow = p.cast && !transparent; mesh.receiveShadow = !transparent;
      mesh.userData.detail = p.detail;
      groups[p.floor].add(mesh);
      p.geos.forEach((g) => g.dispose());
    }
    this.parts.clear();
  }
}

// ---------- signs ----------
export function signTexture(lines: string[], opts: { style?: 'hang' | 'plate' | 'green' | 'warn'; arrow?: 'left' | 'right' | 'up' | 'down' | ''; icon?: string; w?: number; h?: number } = {}) {
  const w = opts.w ?? 1024, h = opts.h ?? 256; const st = opts.style ?? 'hang';
  const bg = st === 'plate' ? '#F4F5F3' : st === 'green' ? '#1F7A4F' : st === 'warn' ? '#F6D44A' : '#1F3542';
  const fg = st === 'plate' || st === 'warn' ? '#1E2A30' : '#FFFFFF';
  const c = canvas(w, h, (g) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, h * 0.08); g.fill();
    if (st === 'plate') { g.strokeStyle = '#A9B0B3'; g.lineWidth = 6; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, h * 0.08); g.stroke(); g.fillStyle = '#2E8C86'; g.fillRect(0, h - 10, w, 10); }
    let x = h * 0.18;
    if (opts.icon) {
      const s = h * 0.62; g.fillStyle = st === 'plate' ? '#1F3542' : st === 'warn' ? '#1E2A30' : 'rgba(255,255,255,.95)';
      g.beginPath(); g.roundRect(x, (h - s) / 2, s, s, s * 0.14); g.fill();
      g.fillStyle = st === 'plate' || st === 'warn' ? '#FFFFFF' : bg; g.font = `700 ${s * 0.68}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(opts.icon, x + s / 2, h / 2 + s * 0.04);
      x += s + h * 0.16;
    }
    g.fillStyle = fg; g.textAlign = 'left'; g.textBaseline = 'middle';
    const avail = w - x - (opts.arrow ? h * 0.9 : h * 0.15);
    lines.forEach((ln, i) => {
      const size = (i === 0 ? 0.3 : 0.2) * h * (lines.length === 1 ? 1.25 : 1);
      g.font = `${i === 0 ? 600 : 500} ${size}px system-ui, "Noto Sans Devanagari", "Nirmala UI", sans-serif`;
      let s = ln; while (g.measureText(s).width > avail && s.length > 4) s = s.slice(0, -2);
      if (s !== ln) s = s.slice(0, -1) + '…';
      g.globalAlpha = i === 0 ? 1 : 0.8;
      g.fillText(s, x, lines.length === 1 ? h / 2 : h / 2 + (i === 0 ? -h * 0.14 : h * 0.19));
    });
    g.globalAlpha = 1;
    if (opts.arrow) {
      g.save(); g.translate(w - h * 0.45, h / 2); g.rotate({ left: Math.PI, right: 0, up: -Math.PI / 2, down: Math.PI / 2, '': 0 }[opts.arrow]); g.scale(h / 256, h / 256);
      g.fillStyle = st === 'plate' ? '#1F3542' : '#FFFFFF'; g.beginPath(); g.moveTo(-50, -14); g.lineTo(8, -14); g.lineTo(8, -42); g.lineTo(56, 0); g.lineTo(8, 42); g.lineTo(8, 14); g.lineTo(-50, 14); g.closePath(); g.fill(); g.restore();
    }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function signMesh(t: THREE.Texture, w: number, h: number, double = true) {
  const mat = new THREE.MeshStandardMaterial({ map: t, side: double ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.4, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.25 });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
}

// ---------- world ----------
export interface World {
  groups: THREE.Group[]; // 0 ground floor, 1 first floor, 2 roof, 3 site & dynamic
  colliders: Rect[]; doors: DoorObj[]; interactables: Interactable[]; liftCar: THREE.Group;
  people: Walker[]; ceilings: THREE.Object3D[]; accessIcons: THREE.Object3D[]; pointLights: THREE.PointLight[];
  equipment: Equip[]; liftDisplays: { floor: number; tex: THREE.CanvasTexture; g: CanvasRenderingContext2D }[]; sky: THREE.Mesh;
}

export async function buildWorld(L: Layout, mats: Mats, hospitalName: string, lang: 'en' | 'hi', progress: (p: number) => Promise<void>): Promise<World> {
  const groups = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()];
  const B = new Batcher();
  const colliders: Rect[] = []; const doors: DoorObj[] = []; const inter: Interactable[] = [];
  const ceilings: THREE.Object3D[] = []; const accessIcons: THREE.Object3D[] = []; const pointLights: THREE.PointLight[] = [];
  const hi = lang === 'hi';
  const zname = (z: Zone) => (hi ? z.hi : z.name);
  const col = (x1: number, z1: number, x2: number, z2: number, floor: number) => colliders.push({ x1: Math.min(x1, x2), z1: Math.min(z1, z2), x2: Math.max(x1, x2), z2: Math.max(z1, z2), floor });

  // ---- sky dome (gradient shader, no external assets) ----
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#5E95BF') }, mid: { value: new THREE.Color('#A9C8DC') }, bottom: { value: new THREE.Color('#DCE6E8') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, pow(h, 0.6)) : mix(mid, bottom, min(1.0, -h * 4.0)); gl_FragColor = vec4(c, 1.0); }',
  }));
  sky.renderOrder = -1; sky.frustumCulled = false; groups[3].add(sky);

  // ---- site ----
  B.add(new THREE.PlaneGeometry(320, 300), 'grass', [0, -0.47, 10], 3, { rotX: -Math.PI / 2, cast: false });
  B.box(130, 0.04, 12, 'asphalt', 0, -0.47, 31, 3, { cast: false });
  B.box(90, 0.04, 17, 'asphalt', 0, -0.47, 45, 3, { cast: false });
  B.box(130, 0.04, 9, 'asphalt', 0, -0.47, 62, 3, { cast: false });
  for (const [z, w] of [[24.9, 130], [37.1, 130], [53.6, 90]] as [number, number][]) B.box(w, 0.14, 0.25, 'kerb', 0, -0.47, z, 3, { cast: false });
  for (let i = -40.5; i <= 40.5; i += 2.7) { B.box(0.1, 0.006, 5, 'line', i, -0.43, 41.5, 3, { cast: false }); B.box(0.1, 0.006, 5, 'line', i, -0.43, 48.5, 3, { cast: false }); }
  for (let i = -60; i <= 60; i += 6) B.box(2.6, 0.006, 0.14, 'line', i, -0.43, 31, 3, { cast: false });
  for (const x of [-1.35, 1.35]) B.box(2.5, 0.008, 4.8, 'bayBlue', x, -0.435, 41.5, 3, { cast: false });
  for (let i = 0; i < 8; i++) B.box(0.5, 0.008, 3.2, 'line', -7 + i * 2, -0.43, 33.8, 3, { cast: false });
  B.tiled(76, 0.06, 52, 'paving', 0, -0.47, 0, 3, 3.2, { cast: false });
  // entrance plinth, steps with handrails, and ramp
  B.box(24, 0.45, 3, 'concrete', 0, -0.45, 21.5, 3);
  for (let i = 0; i < 3; i++) B.box(6, 0.15 * (3 - i), 0.4, 'concrete', 0, -0.45, 23.2 + i * 0.4, 3);
  for (const x of [-3.1, 3.1]) { B.box(0.05, 0.95, 0.05, 'steel', x, -0.45, 24.3, 3); B.box(0.05, 0.95, 0.05, 'steel', x, 0, 23.0, 3); B.add(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), 'steel', [x, 0.72, 23.65], 3, { rotX: Math.PI / 2 + Math.atan2(0.45, 1.3) }); }
  B.add(new THREE.BoxGeometry(8, 0.12, 1.5), 'concrete', [9, -0.28, 23.75], 3, { rotZ: -Math.atan2(0.45, 8) });
  for (const z of [23.0, 24.5]) { for (let x = 5.2; x <= 13; x += 1.6) B.box(0.05, 0.95, 0.05, 'steel', x, -0.45 + (13 - x) / 8 * 0.45, z, 3, { detail: true }); B.add(new THREE.CylinderGeometry(0.025, 0.025, 8.1, 8), 'steel', [9, 0.72 - 0.22, z], 3, { rotZ: Math.PI / 2 - Math.atan2(0.45, 8) }); }
  col(-12, 23, -3, 23.15, 0); col(3, 23, 5, 23.15, 0); col(5, 24.5, 13.2, 24.65, 0); col(-12.2, 20, -12, 23, 0); col(12, 20, 12.2, 22.95, 0); col(5.6, 22.95, 12, 23.05, 0);
  // drop-off canopy
  for (const x of [-10, -3.5, 3.5, 10]) for (const z of [25.4, 29]) { B.add(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 16), 'steel', [x, 1.35, z], 3); col(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0); }
  B.box(22, 0.35, 5.6, 'facade', 0, 3.1, 27.2, 3); B.box(22.1, 0.06, 5.7, 'navy', 0, 3.45, 27.2, 3); B.box(22.15, 0.1, 0.06, 'teal', 0, 3.25, 30.03, 3, { cast: false });
  for (let x = -9; x <= 9; x += 3) for (const z of [26.2, 28.2]) B.add(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16), 'panel', [x, 3.09, z], 3, { cast: false });
  // trees, shrubs, benches, lamps
  const tree = (x: number, z: number, s = 1, solid = true) => {
    B.add(new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 2.6 * s, 8), 'bark', [x, -0.45 + 1.3 * s, z], 3);
    B.add(new THREE.IcosahedronGeometry(1.3 * s, 1), 'leaf', [x, -0.45 + 3.0 * s, z], 3, { scale: [1, 0.85, 1] });
    B.add(new THREE.IcosahedronGeometry(0.95 * s, 1), 'leaf2', [x + 0.65 * s, -0.45 + 3.45 * s, z - 0.3 * s], 3, { detail: true });
    B.add(new THREE.IcosahedronGeometry(0.85 * s, 1), 'leaf3', [x - 0.6 * s, -0.45 + 3.3 * s, z + 0.4 * s], 3, { detail: true });
    if (solid) col(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0);
  };
  const shrub = (x: number, z: number) => { B.add(new THREE.IcosahedronGeometry(0.5, 1), 'leaf3', [x, -0.2, z], 3, { scale: [1.4, 0.7, 1], detail: true }); };
  for (let x = -26; x <= 26; x += 8.5) if (Math.abs(x) > 13) { B.box(6, 0.42, 2.4, 'planter', x, -0.45, 22.5, 3); B.box(5.8, 0.02, 2.2, 'soil', x, -0.04, 22.5, 3, { cast: false }); tree(x, 22.5, 1.1); shrub(x - 1.8, 22.5); shrub(x + 1.8, 22.6); col(x - 3, 21.3, x + 3, 23.7, 0); }
  for (let x = -54; x <= 54; x += 9) tree(x, 56.5, 1.15 + (Math.abs(x) % 3) * 0.08);
  for (let z = -18; z <= 18; z += 9) { tree(-37, z, 1); tree(37, z, 1.1); }
  for (let a = 0; a < 26; a++) { const ang = a / 26 * Math.PI * 2; tree(Math.cos(ang) * 95, 10 + Math.sin(ang) * 85, 1.6, false); }
  for (const x of [-16, 16]) { B.box(1.8, 0.06, 0.45, 'wood', x, -0.02, 26.5, 3); B.box(1.8, 0.4, 0.06, 'wood', x, 0.05, 26.75, 3); for (const dx of [-0.75, 0.75]) B.box(0.06, 0.45, 0.45, 'steel', x + dx, -0.45, 26.5, 3); col(x - 0.95, 26.2, x + 0.95, 26.85, 0); }
  for (let x = -40; x <= 40; x += 16) { B.add(new THREE.CylinderGeometry(0.06, 0.08, 6, 10), 'dark', [x, 2.55, 37.6], 3, { detail: true }); B.rbox(0.9, 0.12, 0.32, 0.04, 'dark', x, 5.5, 37.6, 3, { detail: true }); B.box(0.8, 0.01, 0.24, 'panel', x, 5.49, 37.6, 3, { detail: true, cast: false }); }
  const carMats: MatKey[] = ['carSilver', 'carWhite', 'carBlue', 'carGrey', 'carRed', 'carWhite', 'carSilver'];
  const car = (x: number, z: number, mk: MatKey, flip: boolean) => {
    const dz = flip ? -1 : 1;
    B.rbox(1.78, 0.62, 4.3, 0.18, mk, x, -0.2, z, 3);
    B.rbox(1.6, 0.5, 2.3, 0.2, mk, x, 0.35, z - 0.15 * dz, 3);
    B.rbox(1.62, 0.4, 2.2, 0.16, 'windowGlass', x, 0.4, z - 0.15 * dz, 3, { cast: false });
    for (const [wx, wz] of [[-0.82, 1.35], [0.82, 1.35], [-0.82, -1.35], [0.82, -1.35]]) B.add(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 18), 'rubber', [x + wx, -0.14, z + wz], 3, { rotZ: Math.PI / 2, detail: true });
    B.box(1.4, 0.08, 0.04, 'chrome', x, 0.0, z + 2.16 * dz, 3, { detail: true });
    col(x - 0.95, z - 2.2, x + 0.95, z + 2.2, 0);
  };
  [-39.15, -31.05, -25.65, -17.55, -12.15, 6.75, 12.15, 20.25, 28.35, 36.45].forEach((x, i) => car(x, 41.5, carMats[i % 7], false));
  [-36.45, -28.35, -20.25, -6.75, 9.45, 17.55, 31.05].forEach((x, i) => car(x, 48.5, carMats[(i + 3) % 7], true));
  await progress(0.18);

  // ---- floors, slabs, suspended ceilings ----
  const clinical = new Set(['opd', 'lab', 'ortho', 'cardio', 'consult', 'deptb', 'xray', 'usg', 'ct', 'mri', 'waiting1']);
  const ceilPanels: THREE.Matrix4[][] = [[], []]; const ceilVents: THREE.Matrix4[][] = [[], []];
  for (const f of [0, 1]) {
    const y0 = f * FLOOR_H;
    for (const z of L.zones.filter((zz) => zz.floor === f && zz.kind !== 'outdoor')) {
      const mat: MatKey = z.id.startsWith('wc') ? 'tiles' : z.id.startsWith('lift') || z.id.startsWith('stairs') ? 'concrete' : clinical.has(z.id) ? 'vinyl' : 'marble';
      const w = z.x2 - z.x1, d = z.z2 - z.z1;
      if (!((z.id.startsWith('stairs') || z.id.startsWith('lift')) && f === 1)) B.tiled(w, 0.06, d, mat, (z.x1 + z.x2) / 2, y0 - 0.06, (z.z1 + z.z2) / 2, f, mat === 'vinyl' ? 2.4 : 1.2, { cast: false });
      if (z.id.startsWith('lift') || z.id.startsWith('stairs')) continue;
      const cg = new THREE.PlaneGeometry(w, d); const uv = cg.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.2, uv.getY(i) * d / 1.2);
      const cm = new THREE.Mesh(cg, mats.ceiling); cm.rotation.x = Math.PI / 2; cm.position.set((z.x1 + z.x2) / 2, y0 + CEIL, (z.z1 + z.z2) / 2); cm.receiveShadow = true;
      groups[f].add(cm); ceilings.push(cm);
      let k = 0;
      for (let x = z.x1 + 1.8; x < z.x2 - 0.9; x += 3.6) for (let zz = z.z1 + 1.8; zz < z.z2 - 0.9; zz += 3.6) {
        (k++ % 3 === 2 ? ceilVents : ceilPanels)[f].push(new THREE.Matrix4().makeTranslation(x, y0 + CEIL - 0.012, zz));
      }
    }
    B.box(60, 0.004, 0.22, 'teal', 0, y0 + 0.0005, 5, f, { cast: false });
    const slabY = y0 + WALL_H;
    for (const [x1, z1, x2, z2] of [[-30, -20, 6, 20], [16, -20, 30, 20], [6, -20, 16, -8], [6, 2, 16, 20], [6, -8, 10, -4]] as [number, number, number, number][]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x2 - x1, FLOOR_H - WALL_H, z2 - z1), mats.concrete);
      m.position.set((x1 + x2) / 2, slabY + (FLOOR_H - WALL_H) / 2, (z1 + z2) / 2); m.receiveShadow = true; m.castShadow = true;
      groups[f].add(m); ceilings.push(m);
    }
  }
  for (const f of [0, 1]) {
    const pg = new THREE.BoxGeometry(0.6, 0.02, 1.2); const vg = new THREE.PlaneGeometry(0.6, 0.6); vg.rotateX(Math.PI / 2);
    const P = new THREE.InstancedMesh(pg, mats.panel, ceilPanels[f].length); ceilPanels[f].forEach((m, i) => P.setMatrixAt(i, m));
    const V = new THREE.InstancedMesh(vg, mats.vent, ceilVents[f].length); ceilVents[f].forEach((m, i) => V.setMatrixAt(i, m));
    groups[f].add(P, V); ceilings.push(P, V);
  }
  const roofY = 2 * FLOOR_H;
  const roof = new THREE.Group();
  const roofM = new THREE.Mesh(new THREE.BoxGeometry(60.6, 0.5, 40.6), mats.concrete); roofM.position.set(0, roofY + 0.25, 0); roofM.castShadow = roofM.receiveShadow = true; roof.add(roofM);
  for (const [w, d, x, z] of [[61, 0.3, 0, -20.2], [61, 0.3, 0, 20.2], [0.3, 40.6, -30.2, 0], [0.3, 40.6, 30.2, 0]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), mats.facade); p.position.set(x, roofY + 1.05, z); p.castShadow = true; roof.add(p); }
  for (const [x, z] of [[-18, -8], [-12, -8], [18, 6]]) { const u = new THREE.Mesh(new RoundedBoxGeometry(3, 1.6, 2.2, 2, 0.08), mats.alu); u.position.set(x, roofY + 1.3, z); u.castShadow = true; roof.add(u); }
  for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(4, 0.06, 1.8), mats.spandrel); sp.position.set(-24 + i * 4.6, roofY + 0.9, 12); sp.rotation.x = -0.3; sp.castShadow = true; roof.add(sp); }
  groups[2].add(roof);
  await progress(0.32);

  // ---- walls ----
  const T = 0.2;
  const wallMat = (f: number, x: number, z: number): MatKey => {
    const zn = L.zones.find((zz) => zz.floor === f && zz.kind === 'room' && x >= zz.x1 - 0.3 && x <= zz.x2 + 0.3 && z >= zz.z1 - 0.3 && z <= zz.z2 + 0.3);
    if (!zn) return 'wall';
    return zn.color === '#E6F7F4' ? 'wallMint' : zn.color === '#EEF6FF' || zn.color === '#EAF2FB' ? 'wallBlue' : zn.color === '#FFF6E8' ? 'wallWarm' : 'wall';
  };
  for (const w of L.walls) {
    const y0 = w.floor * FLOOR_H;
    const horiz = w.z1 === w.z2;
    const a1 = horiz ? w.x1 : w.z1, a2 = horiz ? w.x2 : w.z2;
    const gaps = (w.gaps ?? []).slice().sort((p, q) => p[0] - q[0]);
    const segs: [number, number][] = []; let cur = a1;
    for (const [g1, g2] of gaps) { if (g1 > cur) segs.push([cur, g1]); cur = g2; }
    if (cur < a2) segs.push([cur, a2]);
    const place = (s1: number, s2: number, yb: number, h: number, mat: MatKey, opts: { cast?: boolean; t?: number; off?: number } = {}) => {
      const len = s2 - s1, mid = (s1 + s2) / 2; const t = opts.t ?? T;
      if (len <= 0.01) return;
      if (horiz) B.box(len, h, t, mat, mid, y0 + yb, w.z1 + (opts.off ?? 0), w.floor, opts); else B.box(t, h, len, mat, w.x1 + (opts.off ?? 0), y0 + yb, mid, w.floor, opts);
    };
    for (const [s1, s2] of segs) {
      if (w.exterior) {
        place(s1, s2, 0, 0.9, 'facade'); place(s1, s2, 2.8, FLOOR_H - 2.8, 'facade');
        place(s1, s2, 0.9, 1.9, 'windowGlass', { cast: false, t: 0.04 });
        const inward = horiz ? (w.z1 > 0 ? -0.12 : 0.12) : (w.x1 > 0 ? -0.12 : 0.12);
        place(s1, s2, 0.86, 0.04, 'quartz', { t: 0.34, off: inward });
        place(s1, s2, 2.72, 0.08, 'alu', { t: 0.12 });
        for (let mm = Math.ceil(s1 / 1.5) * 1.5; mm < s2; mm += 1.5) { if (horiz) B.box(0.06, 1.9, 0.14, 'alu', mm, y0 + 0.9, w.z1, w.floor); else B.box(0.14, 1.9, 0.06, 'alu', w.x1, y0 + 0.9, mm, w.floor); }
        if (horiz && w.z1 === 20) for (let mm = Math.ceil(s1 / 3) * 3; mm < s2; mm += 3) B.box(0.1, FLOOR_H, 0.45, 'alu', mm, y0, 20.3, w.floor, { detail: true });
        if (w.floor === 1) place(s1, s2, FLOOR_H - 0.45, 0.45, 'spandrel', { t: 0.24 });
      } else {
        const mx = horiz ? (s1 + s2) / 2 : w.x1, mz = horiz ? w.z1 : (s1 + s2) / 2;
        place(s1, s2, 0, WALL_H, wallMat(w.floor, mx, mz + (horiz ? -0.4 : 0)));
        place(s1, s2, 0, 0.1, 'navy', { cast: false, t: T + 0.02 });
      }
      if (horiz) col(s1, w.z1 - T / 2, s2, w.z1 + T / 2, w.floor); else col(w.x1 - T / 2, s1, w.x1 + T / 2, s2, w.floor);
    }
    for (const [g1, g2] of gaps) {
      if (g2 - g1 > 8) continue;
      if (w.exterior) { place(g1, g2, 2.9, FLOOR_H - 2.9, 'facade'); continue; }
      place(g1, g2, 2.5, WALL_H - 2.5, 'wall');
      for (const e of [g1, g2]) { if (horiz) B.box(0.06, 2.5, T + 0.06, 'alu', e, y0, w.z1, w.floor); else B.box(T + 0.06, 2.5, 0.06, 'alu', w.x1, y0, e, w.floor); }
      place(g1, g2, 2.47, 0.06, 'alu', { t: T + 0.06 });
    }
  }
  // corridor handrails and wall protection
  for (const f of [0, 1]) for (const zW of [2, 8]) {
    const wl = L.walls.find((w) => w.floor === f && w.z1 === zW && w.z2 === zW)!;
    const gaps = (wl.gaps ?? []).slice().sort((p, q) => p[0] - q[0]); let cur = -30;
    const seg = (a: number, b: number) => { if (b - a < 0.6) return; const s = zW === 2 ? 1 : -1; B.box(b - a - 0.2, 0.12, 0.05, 'wood', (a + b) / 2, f * FLOOR_H + 0.84, zW + s * 0.16, f); B.box(b - a - 0.2, 0.2, 0.025, 'plastic', (a + b) / 2, f * FLOOR_H + 0.25, zW + s * 0.115, f, { cast: false }); };
    for (const [g1, g2] of gaps) { seg(cur + 0.15, g1 - 0.15); cur = g2; }
    seg(cur + 0.15, 30);
  }
  await progress(0.45);

  // ---- doors ----
  for (const d of L.doors) {
    const y0 = d.floor * FLOOR_H; const leaves: THREE.Object3D[] = [];
    for (const s of [-1, 1]) {
      const leaf = new THREE.Group(); leaf.position.set(d.x + s * d.width / 4, y0 + 1.2, d.z);
      if (d.auto) {
        leaf.add(new THREE.Mesh(new THREE.BoxGeometry(d.width / 2 - 0.04, 2.36, 0.02), mats.glass));
        for (const yy of [-1.17, 1.17]) { const fr = new THREE.Mesh(new THREE.BoxGeometry(d.width / 2, 0.06, 0.05), mats.alu); fr.position.y = yy; leaf.add(fr); }
        for (const xx of [-d.width / 4, d.width / 4]) { const fr = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.4, 0.05), mats.alu); fr.position.x = xx; leaf.add(fr); }
        const band = new THREE.Mesh(new THREE.BoxGeometry(d.width / 2 - 0.1, 0.06, 0.025), mats.teal); band.position.y = 0.3; leaf.add(band);
      } else {
        const p = new THREE.Mesh(new RoundedBoxGeometry(d.width / 2 - 0.02, 2.36, 0.05, 2, 0.015), mats.tealDoor); p.castShadow = true; leaf.add(p);
        const vp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.06), mats.glass); vp.position.set(s * -0.15, 0.35, 0); leaf.add(vp);
        const kick = new THREE.Mesh(new THREE.BoxGeometry(d.width / 2 - 0.06, 0.25, 0.06), mats.steel); kick.position.y = -1.05; leaf.add(kick);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.4, 0.08), mats.steel); handle.position.set(-s * (d.width / 4 - 0.12), 0, 0); leaf.add(handle);
      }
      leaf.userData.base = d.x + s * d.width / 4; leaf.userData.dir = s;
      groups[d.floor].add(leaf); leaves.push(leaf);
    }
    doors.push({ floor: d.floor, x: d.x, z: d.z, width: d.width, leaves, open: 0, target: 0, hold: false, zone: d.zone, rect: { x1: d.x - d.width / 2, z1: d.z - 0.15, x2: d.x + d.width / 2, z2: d.z + 0.15, floor: d.floor } });
  }
  const liftDisplays: World['liftDisplays'] = [];
  for (const f of [0, 1]) {
    const y0 = f * FLOOR_H, leaves: THREE.Object3D[] = [];
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.45, 0.05), mats.steel);
      leaf.position.set(8 + s * 0.9, y0 + 1.225, 2.06); leaf.userData.base = 8 + s * 0.9; leaf.userData.dir = s; leaf.castShadow = true;
      groups[f].add(leaf); leaves.push(leaf);
    }
    B.box(4, 0.5, 0.26, 'steel', 8, y0 + 2.45, 2.12, f);
    const c = canvas(256, 96, () => undefined); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.19), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); disp.position.set(8, y0 + 2.7, 2.26); groups[f].add(disp);
    liftDisplays.push({ floor: f, tex: t, g: c.getContext('2d')! });
    B.rbox(0.14, 0.3, 0.03, 0.01, 'steel', 10.25, y0 + 1.0, 2.23, f); B.add(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 16), 'panel', [10.25, y0 + 1.2, 2.25], f, { rotX: Math.PI / 2, cast: false });
    doors.push({ floor: f, x: 8, z: 2, width: 3.6, leaves, open: 0, target: 0, hold: false, zone: `lift${f}`, lift: true, rect: { x1: 6.2, z1: 1.85, x2: 9.8, z2: 2.15, floor: f } });
    inter.push({ id: `liftcall${f}`, x: 8, z: 3.2, floor: f, r: 2, label: hi ? 'लिफ़्ट बुलाएँ' : 'Call the elevator', kind: 'lift' });
    inter.push({ id: `liftin${f}`, x: 8, z: -1, floor: f, r: 1.8, label: hi ? 'लिफ़्ट पैनल' : 'Elevator panel', kind: 'lift' });
  }
  const liftCar = new THREE.Group();
  { const floor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 5.8), mats.marble); floor.position.y = -0.05; liftCar.add(floor);
    for (const [w, d, x, z] of [[0.06, 5.8, -1.9, 0], [0.06, 5.8, 1.9, 0], [3.8, 0.06, 0, -2.9]] as [number, number, number, number][]) { const wl = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), mats.steel); wl.position.set(x, 1.3, z); liftCar.add(wl); }
    const mir = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.02), mats.mirror); mir.position.set(0, 1.5, -2.86); liftCar.add(mir);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.4, 8), mats.chrome); rail.rotation.z = Math.PI / 2; rail.position.set(0, 0.92, -2.8); liftCar.add(rail);
    for (const x of [-1.8, 1.8]) { const r2 = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 5, 8), mats.chrome); r2.rotation.x = Math.PI / 2; r2.position.set(x, 0.92, 0); liftCar.add(r2); }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.6, 0.03), mats.dark); panel.position.set(1.86, 1.2, 2.2); panel.rotation.y = -Math.PI / 2; liftCar.add(panel);
    const light = new THREE.Mesh(new THREE.BoxGeometry(3, 0.02, 4.6), mats.panel); light.position.y = 2.58; liftCar.add(light);
    liftCar.position.set(8, 0, -1); }
  groups[3].add(liftCar);
  await progress(0.55);

  // ---- stairs ----
  for (let i = 0; i < 14; i++) {
    B.box(2.7, 0.15, 0.3, 'concrete', 11.55, i * 0.15, 0.4 - i * 0.3, 0); B.box(2.7, 0.012, 0.04, 'dark', 11.55, i * 0.15 + 0.15, 0.27 - i * 0.3, 0, { cast: false });
    B.box(2.7, 0.15, 0.3, 'concrete', 14.45, 2.1 + i * 0.15, -3.8 + i * 0.3, 0); B.box(2.7, 0.012, 0.04, 'dark', 14.45, 2.25 + i * 0.15, -3.67 + i * 0.3, 0, { cast: false });
  }
  B.box(5.8, 0.2, 3.9, 'concrete', 13, 2.0, -5.85, 0);
  B.box(0.06, 1.0, 4.2, 'glass', 13, 2.15, -1.7, 0, { cast: false });
  col(10, -8, 16, 1.2, 0);
  col(10, -8, 16, 2.1, 1);
  B.box(6, 1.05, 0.04, 'glass', 13, FLOOR_H, 2, 1, { cast: false }); B.box(6, 0.05, 0.08, 'steel', 13, FLOOR_H + 1.02, 2, 1);
  inter.push({ id: 'stairs0', x: 12.5, z: 2.8, floor: 0, r: 1.8, label: hi ? 'सीढ़ियों से ऊपर जाएँ' : 'Take the stairs up', kind: 'stairs' });
  inter.push({ id: 'stairs1', x: 13, z: 3, floor: 1, r: 1.8, label: hi ? 'सीढ़ियों से नीचे जाएँ' : 'Take the stairs down', kind: 'stairs' });

  // ---- furniture helpers ----
  const beamSeats = (x: number, z: number, n: number, facing: 0 | 1, f: number, mk: MatKey = 'seat') => {
    const y0 = f * FLOOR_H; const dz = facing ? -1 : 1; const len = n * 0.56;
    B.box(len, 0.06, 0.06, 'steel', x + len / 2 - 0.28, y0 + 0.36, z, f);
    for (const lx of [x - 0.05, x + len - 0.5]) { B.box(0.06, 0.36, 0.5, 'steel', lx, y0, z, f); }
    for (let i = 0; i < n; i++) {
      const sx = x + i * 0.56;
      B.rbox(0.5, 0.07, 0.48, 0.025, mk, sx, y0 + 0.42, z + 0.02 * dz, f);
      B.rbox(0.5, 0.48, 0.06, 0.025, mk, sx, y0 + 0.5, z - 0.24 * dz, f, { rotX: 0.12 * dz });
      B.box(0.04, 0.2, 0.42, 'steel', sx - 0.28, y0 + 0.5, z, f, { detail: true });
    }
    B.box(0.04, 0.2, 0.42, 'steel', x + (n - 1) * 0.56 + 0.28, y0 + 0.5, z, f, { detail: true });
    col(x - 0.3, z - 0.35, x + len - 0.26, z + 0.35, f);
  };
  const chair = (x: number, z: number, rot: number, f: number, mk: MatKey = 'seat') => {
    const y0 = f * FLOOR_H; const s = Math.sin(rot), c = Math.cos(rot);
    B.rbox(0.48, 0.07, 0.46, 0.025, mk, x, y0 + 0.44, z, f, { rotY: rot });
    B.rbox(0.46, 0.44, 0.06, 0.025, mk, x - s * 0.22, y0 + 0.5, z - c * 0.22, f, { rotY: rot });
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) B.add(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6), 'steel', [x + lx * c + lz * s, y0 + 0.22, z - lx * s + lz * c], f, { detail: true });
  };
  const planter = (x: number, z: number, f: number, s = 1) => {
    const y0 = f * FLOOR_H;
    B.add(new THREE.CylinderGeometry(0.28 * s, 0.24 * s, 0.6 * s, 20), 'planter', [x, y0 + 0.3 * s, z], f);
    B.add(new THREE.CylinderGeometry(0.26 * s, 0.26 * s, 0.02, 20), 'soil', [x, y0 + 0.6 * s, z], f, { cast: false });
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; B.add(new THREE.ConeGeometry(0.09 * s, 0.9 * s, 5), i % 2 ? 'leaf' : 'leaf2', [x + Math.cos(a) * 0.12 * s, y0 + 1.0 * s, z + Math.sin(a) * 0.12 * s], f, { rotX: Math.sin(a) * 0.4, rotZ: -Math.cos(a) * 0.4, detail: i > 3 }); }
    B.add(new THREE.IcosahedronGeometry(0.28 * s, 1), 'leaf3', [x, y0 + 1.1 * s, z], f, { scale: [1, 1.3, 1] });
    col(x - 0.32, z - 0.32, x + 0.32, z + 0.32, f);
  };
  const desk = (x: number, z: number, f: number, monitor = true) => {
    const y0 = f * FLOOR_H;
    B.rbox(1.5, 0.04, 0.75, 0.01, 'wood', x, y0 + 0.72, z, f); B.box(1.46, 0.68, 0.03, 'white', x, y0 + 0.04, z - 0.35, f);
    for (const dx of [-0.72, 0.72]) B.box(0.04, 0.72, 0.7, 'white', x + dx, y0, z, f);
    if (monitor) { B.rbox(0.55, 0.34, 0.03, 0.01, 'dark', x, y0 + 0.92, z - 0.2, f, { detail: true }); B.box(0.05, 0.16, 0.05, 'dark', x, y0 + 0.76, z - 0.22, f, { detail: true }); B.box(0.42, 0.015, 0.14, 'dark', x, y0 + 0.76, z + 0.05, f, { detail: true }); }
    col(x - 0.8, z - 0.42, x + 0.8, z + 0.42, f);
  };
  const examCouch = (x: number, z: number, f: number) => {
    const y0 = f * FLOOR_H;
    B.rbox(0.7, 0.12, 1.9, 0.04, 'vinylSeat', x, y0 + 0.62, z, f); B.rbox(0.7, 0.1, 0.55, 0.04, 'vinylSeat', x, y0 + 0.74, z - 0.7, f, { rotX: -0.35 });
    for (const dz of [-0.75, 0.75]) B.box(0.6, 0.62, 0.08, 'steel', x, y0, z + dz, f);
    B.box(0.6, 0.01, 1.4, 'paper', x, y0 + 0.745, z + 0.2, f, { cast: false });
    col(x - 0.4, z - 1, x + 0.4, z + 1, f);
  };
  const curtain = (x1: number, z1: number, x2: number, z2: number, f: number) => {
    const y0 = f * FLOOR_H; const len = Math.hypot(x2 - x1, z2 - z1); const rot = Math.atan2(-(z2 - z1), x2 - x1);
    B.add(new THREE.CylinderGeometry(0.012, 0.012, len, 6), 'steel', [(x1 + x2) / 2, y0 + 2.6, (z1 + z2) / 2], f, { rotZ: Math.PI / 2, rotY: rot, detail: true });
    const pleats = Math.max(2, Math.round(len / 0.25));
    for (let i = 0; i < pleats; i++) { const t0 = (i + 0.5) / pleats; const nx = -Math.sin(rot) * 0.025, nz = -Math.cos(rot) * 0.025; const sg = i % 2 ? 1 : -1; B.box(len / pleats * 1.07, 2.1, 0.02, 'curtain', x1 + (x2 - x1) * t0 + nx * sg, y0 + 0.45, z1 + (z2 - z1) * t0 + nz * sg, f, { rotY: rot + sg * 0.12, cast: false }); }
  };
  const extinguisher = (x: number, z: number, f: number) => { const y0 = f * FLOOR_H; B.add(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 12), 'red', [x, y0 + 0.55, z], f, { detail: true }); B.box(0.3, 0.02, 0.15, 'dark', x, y0 + 0.28, z, f, { detail: true }); };
  const sanitiser = (x: number, z: number, f: number, rotY = 0) => { const y0 = f * FLOOR_H; B.rbox(0.12, 0.25, 0.1, 0.02, 'white', x, y0 + 1.15, z, f, { rotY, detail: true }); B.box(0.06, 0.03, 0.06, 'dark', x, y0 + 1.12, z, f, { rotY, detail: true }); };
  const cooler = (x: number, z: number, f: number) => { const y0 = f * FLOOR_H; B.rbox(0.36, 1.0, 0.36, 0.03, 'white', x, y0, z, f); B.add(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 16), 'glass', [x, y0 + 1.22, z], f, { cast: false }); B.box(0.2, 0.06, 0.06, 'dark', x, y0 + 0.75, z + 0.18, f, { detail: true }); col(x - 0.2, z - 0.2, x + 0.2, z + 0.2, f); };
  const wheelchair = (x: number, z: number, f: number, rot = 0) => {
    const y0 = f * FLOOR_H; const c = Math.cos(rot), s = Math.sin(rot);
    for (const side of [-1, 1]) { B.add(new THREE.TorusGeometry(0.3, 0.02, 8, 24), 'rubber', [x + side * 0.3 * c, y0 + 0.31, z - side * 0.3 * s], f, { rotY: rot + Math.PI / 2 }); B.add(new THREE.TorusGeometry(0.27, 0.008, 6, 20), 'chrome', [x + side * 0.33 * c, y0 + 0.31, z - side * 0.33 * s], f, { rotY: rot + Math.PI / 2, detail: true }); }
    B.box(0.5, 0.05, 0.45, 'dark', x, y0 + 0.48, z, f, { rotY: rot }); B.box(0.5, 0.45, 0.04, 'dark', x - s * 0.22, y0 + 0.52, z - c * 0.22, f, { rotY: rot });
  };
  const shelfUnit = (x: number, z: number, f: number, w = 1.8) => {
    const y0 = f * FLOOR_H;
    B.box(w, 2.1, 0.42, 'white', x, y0, z, f);
    for (let s = 0; s < 5; s++) for (let k = 0; k < Math.floor(w / 0.22); k++) B.box(0.18, 0.18 + (k % 3) * 0.04, 0.24, (['box1', 'box2', 'box3', 'box4'] as MatKey[])[(s + k) % 4], x - w / 2 + 0.14 + k * 0.22, y0 + 0.12 + s * 0.4, z - 0.1, f, { detail: true, cast: false });
  };
  const clock = (x: number, y: number, z: number, f: number, rotY = 0) => { B.add(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 24), 'white', [x, f * FLOOR_H + y, z], f, { rotX: Math.PI / 2, rotY, detail: true }); B.add(new THREE.TorusGeometry(0.16, 0.012, 6, 24), 'dark', [x, f * FLOOR_H + y, z], f, { rotY, detail: true }); };

  const cardio = L.zones.find((z) => z.id === 'cardio')!;
  const span = (cardio.x2 - cardio.x1) / 2; const cmid = (cardio.x1 + cardio.x2) / 2;
  const equipment = buildEquipment({ cardioCubicles: [-1, 1].map((side) => ({ x: cmid + side * span / 2 + side * 1.4, z: cardio.z1 + 2.6 })), wardBeds: [] });

  const clinic = (z: Zone) => {
    const f = z.floor, y0 = f * FLOOR_H; const mid = (z.x1 + z.x2) / 2; const sp = (z.x2 - z.x1) / 2;
    desk(mid, z.z2 - 3.2, f); chair(mid, z.z2 - 3.9, 0, f, 'seat2');
    beamSeats(z.x1 + 1.8, z.z2 - 6.6, 5, 0, f); beamSeats(z.x1 + 1.8, z.z2 - 8.1, 5, 0, f, 'seat2');
    beamSeats(z.x2 - 4.6, z.z2 - 6.6, 5, 0, f);
    B.box(0.12, 2.6, 6, 'wall', mid, y0, z.z1 + 3, f); col(mid - 0.1, z.z1, mid + 0.1, z.z1 + 6, f);
    for (const side of [-1, 1]) {
      const cx = mid + side * sp / 2;
      const wallCx = cx - side * 0.8; const wl = sp - 1.6;
      B.box(wl, 2.6, 0.12, 'wall', wallCx, y0, z.z1 + 6, f); col(wallCx - wl / 2, z.z1 + 5.94, wallCx + wl / 2, z.z1 + 6.06, f);
      const doorX = cx + side * (sp / 2 - 0.8);
      B.box(1.4, 0.1, 0.12, 'wall', doorX, y0 + 2.5, z.z1 + 6, f);
      desk(cx - side * 1.6, z.z1 + 1.6, f); chair(cx - side * 1.6, z.z1 + 0.9, Math.PI, f, 'seat2'); chair(cx - side * 1.6, z.z1 + 2.4, 0, f, 'seatWarm');
      examCouch(cx + side * 1.4, z.z1 + 2.6, f);
      curtain(cx + side * 0.5, z.z1 + 4.2, cx + side * (sp / 2 - 0.3), z.z1 + 4.2, f);
      sanitiser(cx - side * (sp / 2 - 0.15), z.z1 + 3.5, f);
    }
    planter(z.x1 + 0.6, z.z2 - 0.7, f); planter(z.x2 - 0.6, z.z2 - 0.7, f);
    clock(mid, 2.5, z.z1 + 6.08, f);
    const tok = signMesh(signTexture([hi ? 'अभी टोकन: 23   अगला: 24, 25' : 'Now serving: 23   Next: 24, 25'], { w: 1024, h: 160 }), 1.9, 0.3);
    tok.position.set(mid, y0 + 2.45, z.z2 - 0.13); tok.rotation.y = Math.PI; groups[f].add(tok);
    inter.push({ id: `info-${z.id}`, x: mid, z: z.z2 - 2.2, floor: f, r: 2.2, label: hi ? `${z.hi}: जानकारी` : `${z.name}: information`, kind: 'zone', data: z.id });
  };
  for (const z of L.zones) {
    const f = z.floor, y0 = f * FLOOR_H;
    switch (z.id) {
      case 'lobby': {
        B.rbox(4.0, 1.08, 0.7, 0.03, 'wood', -0.6, y0, 12.85, f); B.rbox(4.1, 0.05, 0.8, 0.02, 'quartz', -0.6, y0 + 1.08, 12.85, f);
        B.rbox(1.4, 0.76, 0.7, 0.03, 'wood', 2.1, y0, 12.85, f); B.rbox(1.5, 0.04, 0.85, 0.02, 'quartz', 2.1, y0 + 0.76, 12.9, f);
        B.box(5.4, 0.1, 0.02, 'teal', 0.1, y0 + 0.86, 13.21, f, { cast: false });
        B.box(5.2, 0.74, 0.6, 'white', 0.1, y0, 12.0, f);
        for (const x of [-1.8, -0.4, 1.0]) { B.rbox(0.5, 0.32, 0.03, 0.01, 'dark', x, y0 + 0.92, 12.0, f, { detail: true }); B.box(0.04, 0.16, 0.04, 'dark', x, y0 + 0.76, 12.0, f, { detail: true }); }
        col(-2.7, 11.4, 2.85, 13.3, 0);
        const rs = signMesh(signTexture([hi ? 'रिसेप्शन और पंजीकरण' : 'Reception & Registration', hi ? 'Reception & Registration' : 'रिसेप्शन और पंजीकरण'], { icon: 'i', w: 1400, h: 260 }), 3.2, 0.6);
        rs.position.set(0, y0 + 2.6, 13.3); groups[f].add(rs);
        beamSeats(-8.6, 16, 5, 0, f); beamSeats(-8.6, 17.6, 5, 0, f, 'seat2');
        planter(-9.3, 19.3, f, 1.2); planter(9.3, 19.3, f, 1.2); planter(-9.3, 9, f); planter(9.3, 9, f);
        wheelchair(5.0, 18.9, f, Math.PI); wheelchair(5.8, 18.9, f, Math.PI); col(4.6, 18.5, 6.2, 19.3, 0);
        cooler(-6.5, 8.6, f); extinguisher(9.7, 12, f); sanitiser(-3, 19.85, f);
        B.rbox(0.55, 1.4, 0.4, 0.06, 'white', -3.6, y0, 15.4, f); B.rbox(0.45, 0.35, 0.03, 0.01, 'dark', -3.6, y0 + 1.15, 15.62, f, { rotX: -0.3 }); col(-3.9, 15.15, -3.3, 15.65, 0);
        inter.push({ id: 'help', x: 0, z: 14.4, floor: 0, r: 2.2, label: hi ? 'हेल्प डेस्क से बात करें' : 'Talk to the help desk', kind: 'help' });
        inter.push({ id: 'wcstation', x: 5.4, z: 17.8, floor: 0, r: 1.8, label: hi ? 'व्हीलचेयर उपलब्ध' : 'Wheelchairs available', kind: 'access' });
        inter.push({ id: 'directory', x: -4.6, z: 18, floor: 0, r: 1.8, label: hi ? 'अस्पताल निर्देशिका पढ़ें' : 'Read the hospital directory', kind: 'directory' });
        const dir = signMesh(directoryTexture(L, hi), 1.6, 2.0); dir.position.set(-4.6, y0 + 1.45, 18.68); dir.rotation.y = Math.PI; groups[0].add(dir);
        B.rbox(1.75, 2.2, 0.12, 0.03, 'navy', -4.6, y0 + 0.3, 18.76, 0); B.box(0.1, 0.3, 0.1, 'steel', -5.2, y0, 18.76, 0); B.box(0.1, 0.3, 0.1, 'steel', -4.0, y0, 18.76, 0); col(-5.5, 18.6, -3.7, 18.9, 0);
        break;
      }
      case 'waiting': for (let r = 0; r < 4; r++) beamSeats(12.5, 11 + r * 2, 8, 0, f, r % 2 ? 'seat2' : 'seat'); beamSeats(23.5, 11, 6, 0, f); beamSeats(23.5, 13, 6, 0, f, 'seat2');
        planter(29.2, 9, f); planter(29.2, 19.3, f); cooler(11, 19.4, f); clock(29.88, 2.5, 16, f, Math.PI / 2);
        { const tv = signMesh(signTexture([hi ? 'टोकन 23 → काउंटर 2' : 'Token 23 → Counter 2'], { w: 1024, h: 180 }), 2.2, 0.39); tv.position.set(29.86, y0 + 2.3, 14); tv.rotation.y = -Math.PI / 2; groups[f].add(tv); }
        break;
      case 'waiting1': for (let r = 0; r < 4; r++) beamSeats(-7.6, 11 + r * 2, 12, 0, f, r % 2 ? 'seat2' : 'seat'); planter(-9.3, 19.3, f); planter(9.3, 19.3, f); cooler(9.4, 9, f); break;
      case 'pharmacy':
        B.rbox(10, 1.05, 0.7, 0.03, 'white', -24, y0, 15.4, f); B.rbox(10.1, 0.05, 0.8, 0.02, 'quartz', -24, y0 + 1.05, 15.4, f);
        B.box(10, 1.2, 0.03, 'glass', -24, y0 + 1.1, 15.4, f, { cast: false });
        col(-29, 15, -19, 15.8, f);
        for (let x = -28.1; x <= -20; x += 2) shelfUnit(x, 19.55, f, 1.8);
        col(-29.8, 19.3, -19, 19.9, f); beamSeats(-28.6, 10.3, 6, 0, f); beamSeats(-28.6, 12, 6, 0, f, 'seat2');
        { const ps = signMesh(signTexture([hi ? 'दवा काउंटर' : 'Pharmacy', hi ? 'Pharmacy' : 'दवा काउंटर'], { icon: '℞', w: 1024, h: 240 }), 2.4, 0.56); ps.position.set(-24, y0 + 2.55, 15.0); groups[f].add(ps); }
        break;
      case 'cafe':
        for (const [x, z2] of [[-16.2, 11], [-12, 11], [-16.2, 14.6], [-12, 14.6]]) {
          B.add(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 24), 'quartz', [x, y0 + 0.74, z2], f); B.add(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), 'steel', [x, y0 + 0.36, z2], f, { detail: true }); B.add(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 16), 'steel', [x, y0 + 0.01, z2], f, { detail: true });
          chair(x - 0.75, z2, Math.PI / 2, f, 'seatWarm'); chair(x + 0.75, z2, -Math.PI / 2, f, 'seatWarm'); col(x - 1.05, z2 - 0.5, x + 1.05, z2 + 0.5, f);
        }
        B.rbox(6.5, 1.05, 0.7, 0.03, 'wood', -14, y0, 18.9, f); B.rbox(6.6, 0.05, 0.8, 0.02, 'quartz', -14, y0 + 1.05, 18.9, f);
        B.rbox(1.6, 0.5, 0.6, 0.02, 'glass', -15.5, y0 + 1.1, 18.9, f, { cast: false }); B.rbox(0.5, 0.6, 0.45, 0.04, 'steel', -12, y0 + 1.1, 19.3, f, { detail: true });
        col(-17.3, 18.5, -10.7, 19.3, f); break;
      case 'lab':
        for (const z2 of [-17, -13]) { B.rbox(10, 0.9, 0.75, 0.02, 'white', -7, y0, z2, f); B.rbox(10.1, 0.04, 0.8, 0.01, 'quartz', -7, y0 + 0.9, z2, f); B.box(10, 0.5, 0.3, 'white', -7, y0 + 1.45, z2 - 0.25, f);
          for (let x = -11; x <= -3; x += 2) { B.add(new THREE.CylinderGeometry(0.16, 0.18, 0.2, 16), 'plastic', [x, y0 + 1.04, z2], f, { detail: true }); B.rbox(0.28, 0.32, 0.25, 0.03, 'plastic', x + 0.9, y0 + 0.94, z2, f, { detail: true }); }
          col(-12, z2 - 0.45, -2, z2 + 0.45, f); }
        desk(-7, -4, f); chair(-7, -3.3, 0, f, 'seatWarm'); beamSeats(-12.6, -0.8, 6, 1, f);
        break;
      case 'admin1': desk(-20, 12, f); desk(-15, 12, f); chair(-20, 12.8, 0, f, 'seatWarm'); chair(-15, 12.8, 0, f, 'seatWarm'); beamSeats(-28.6, 17.8, 6, 1, f); planter(-29.2, 9, f); shelfUnit(-25, 8.4, f, 2.4); break;
      case 'wc0': case 'wc1':
        B.rbox(5.4, 0.08, 0.55, 0.02, 'quartz', 3, y0 + 0.82, -9.45, f); B.box(5.4, 0.82, 0.5, 'white', 3, y0, -9.5, f);
        for (const x of [1.4, 3, 4.6]) { B.add(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 'white', [x, y0 + 0.92, -9.4], f, { detail: true }); B.add(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 8), 'chrome', [x, y0 + 0.98, -9.62], f, { detail: true }); }
        B.box(5.4, 0.9, 0.02, 'mirror', 3, y0 + 1.15, -9.88, f, { cast: false });
        for (const x of [1.1, 2.4, 3.7]) B.box(0.04, 2.1, 2.2, 'plastic', x, y0 + 0.1, -5.6, f);
        B.add(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 8), 'steel', [5.85, y0 + 0.85, -5.5], f, { rotX: Math.PI / 2, detail: true });
        col(0, -10, 6, -9.15, f); col(1.0, -6.7, 1.2, -4.5, f);
        if (z.id === 'wc0') inter.push({ id: 'accwc', x: 3, z: -2.5, floor: 0, r: 1.8, label: hi ? 'सुलभ शौचालय' : 'Accessible washroom', kind: 'access' });
        break;
      case 'xray': case 'usg': case 'ct': case 'mri': {
        if (z.id !== 'usg') {
          B.box(1.4, 1.0, 0.1, z.id === 'xray' ? 'concrete' : 'wall', z.x2 - 0.75, y0, 10.8, f); B.box(1.4, 1.2, 0.04, 'glass', z.x2 - 0.75, y0 + 1.0, 10.8, f, { cast: false }); B.box(1.4, 0.4, 0.1, 'wall', z.x2 - 0.75, y0 + 2.2, 10.8, f);
          col(z.x2 - 1.45, 10.75, z.x2, 10.85, f);
          B.rbox(1.3, 0.04, 0.6, 0.01, 'white', z.x2 - 0.75, y0 + 0.74, 9.55, f); B.box(1.2, 0.72, 0.04, 'white', z.x2 - 0.75, y0, 9.85, f); col(z.x2 - 1.42, 9.25, z.x2, 9.88, f);
        }
        if (z.id === 'usg') { curtain(15.3, 12.2, 17.2, 12.2, f); chair(19.4, 15.8, -Math.PI / 2, f, 'seat2'); }
        if (z.id === 'mri') { B.box(4.4, 0.004, 5.6, 'yellow', 27.5, y0 + 0.002, 15.6, f, { cast: false }); B.box(4.2, 0.005, 5.4, 'vinyl', 27.5, y0 + 0.003, 15.6, f, { cast: false }); }
        const warn = z.id === 'xray' || z.id === 'ct' ? ['Radiation area — enter only when called', 'विकिरण क्षेत्र — बुलाए जाने पर ही प्रवेश'] : z.id === 'mri' ? ['Strong magnet — no metal beyond this door', 'शक्तिशाली चुंबक — धातु अंदर न ले जाएँ'] : null;
        if (warn) { const ws = signMesh(signTexture([hi ? warn[1] : warn[0], hi ? warn[0] : warn[1]], { style: 'warn', icon: z.id === 'mri' ? 'M' : '!', w: 1024, h: 220 }), 1.1, 0.24); ws.position.set((z.x1 + z.x2) / 2 - 1.75, y0 + 1.6, 7.88); ws.rotation.y = Math.PI; groups[f].add(ws); }
        sanitiser(z.x1 + 0.15, 9.5, f, Math.PI / 2);
        break;
      }
      case 'opd': case 'ortho': case 'cardio': case 'deptb': case 'consult': clinic(z); break;
    }
  }
  for (const e of equipment) {
    groups[e.floor].add(e.group); colliders.push(...e.colliders);
    if (!e.id) continue;
    const big = e.kind === 'ct' || e.kind === 'mri';
    inter.push({ id: 'eq-' + e.id, x: e.x + (big || e.kind === 'xray' ? 0.9 : 0), z: big ? e.z - 1.0 : e.kind === 'xray' ? e.z - 1.5 : e.kind === 'usg' ? e.z - 0.9 : e.z + (e.kind === 'ecg' ? 0.9 : e.kind === 'monitor' ? 0.8 : e.kind === 'bed' ? -1.4 : 0), floor: e.floor, r: e.kind === 'monitor' || e.kind === 'ecg' ? 1.5 : 2.2, label: `${hi ? 'जानें' : 'Learn about'}: ${hi ? EQUIP_TEXT[e.kind].name[1] : EQUIP_TEXT[e.kind].name[0]}`, kind: 'equip', data: e.id });
  }
  for (const f of [0, 1]) { for (const x of [-27, -11, 15, 27]) { extinguisher(x, 7.75, f); sanitiser(x + 1, 7.86, f, Math.PI); } clock(-18, 2.6, 2.12, f); clock(18, 2.6, 2.12, f); }
  await progress(0.72);

  // ---- signage ----
  for (const d of L.doors) {
    const z = L.zones.find((zz) => zz.id === d.zone);
    if (!z || d.zone === 'lobby') continue;
    const north = d.z === 2; const side = north ? 1 : -1;
    const sw = Math.min(2.4, d.width + 0.4);
    const above = signMesh(signTexture([zname(z), hi ? z.name : z.hi], { icon: z.id.startsWith('wc') ? '♿' : z.id === 'pharmacy' ? '℞' : z.id === 'cafe' ? 'C' : ['xray', 'ct', 'mri', 'usg'].includes(z.id) ? 'R' : '+', w: 1100, h: 220 }), sw, sw * 0.2);
    above.position.set(d.x, d.floor * FLOOR_H + 2.74, d.z + side * 0.115); if (!north) above.rotation.y = Math.PI; groups[d.floor].add(above);
    const plate = signMesh(signTexture([zname(z), hi ? z.name : z.hi], { style: 'plate', w: 900, h: 300 }), 0.5, 0.17, false);
    plate.position.set(d.x + d.width / 2 + 0.45, d.floor * FLOOR_H + 1.55, d.z + side * 0.112); if (!north) plate.rotation.y = Math.PI; groups[d.floor].add(plate);
  }
  for (const f of [0, 1]) {
    for (const x of [-18, 0, 18]) {
      const targets = L.zones.filter((zz) => zz.floor === f && zz.kind === 'room').filter((zz) => Math.abs((zz.x1 + zz.x2) / 2 - x) > 4).sort((a, b) => Math.abs((a.x1 + a.x2) / 2 - x) - Math.abs((b.x1 + b.x2) / 2 - x)).slice(0, 2);
      targets.forEach((tz, i) => {
        const s = signMesh(signTexture([zname(tz)], { arrow: (tz.x1 + tz.x2) / 2 < x ? 'left' : 'right', w: 1100, h: 170 }), 1.9, 0.29);
        s.position.set(x, f * FLOOR_H + 2.72 - i * 0.32, 5); s.rotation.y = Math.PI / 2 * (x > 0 ? -1 : 1);
        groups[f].add(s);
      });
      for (const dz of [-0.8, 0.8]) B.box(0.015, CEIL - 2.86, 0.015, 'steel', x, f * FLOOR_H + 2.86, 5 + dz, f, { detail: true, cast: false });
    }
    const liftSign = signMesh(signTexture([hi ? 'लिफ़्ट' : 'Elevator', hi ? 'Elevator' : 'लिफ़्ट'], { icon: '⇅', w: 768, h: 200 }), 1.0, 0.26);
    liftSign.position.set(10.9, f * FLOOR_H + 2.2, 2.13); groups[f].add(liftSign);
    const stairSign = signMesh(signTexture([hi ? 'सीढ़ियाँ' : 'Stairs'], { icon: '⇗', w: 768, h: 200 }), 0.9, 0.23);
    stairSign.position.set(13, f * FLOOR_H + 2.7, 2.13); groups[f].add(stairSign);
    const fl = signMesh(signTexture([f ? (hi ? 'पहली मंज़िल' : 'First floor') : (hi ? 'भूतल' : 'Ground floor')], { style: 'plate', w: 768, h: 180 }), 1.0, 0.23);
    fl.position.set(8, f * FLOOR_H + 1.6, -3.88); groups[f].add(fl);
    const exit = signMesh(signTexture([hi ? 'निकास · Exit' : 'Exit · निकास'], { style: 'green', icon: '→', w: 900, h: 220 }), 0.8, 0.2);
    exit.position.set(-5, f * FLOOR_H + 2.8, 5); exit.rotation.y = Math.PI / 2; groups[f].add(exit);
  }
  const facadeSign = signMesh(signTexture([hospitalName, hi ? 'सांकेतिक 3D मॉडल · Illustrative 3D model' : 'Illustrative 3D model · सांकेतिक मॉडल'], { icon: '+', w: 2048, h: 300 }), 12, 1.76, false);
  facadeSign.position.set(0, 6.4, 20.55); groups[2].add(facadeSign);
  const entrySign = signMesh(signTexture([hi ? 'मुख्य प्रवेश · Main entrance' : 'Main entrance · मुख्य प्रवेश'], { w: 1200, h: 200 }), 3.0, 0.5, false);
  entrySign.position.set(0, 2.95, 20.4); groups[0].add(entrySign);
  const rampSign = signMesh(signTexture([hi ? 'रैंप · Ramp' : 'Ramp · रैंप'], { style: 'plate', icon: '♿', arrow: 'left', w: 1024, h: 220 }), 1.2, 0.26);
  rampSign.position.set(13.6, 0.85, 24.62); groups[3].add(rampSign);
  B.box(0.06, 1.2, 0.06, 'steel', 13.6, -0.45, 24.66, 3);
  await progress(0.84);

  // ---- accessibility markers ----
  const accC = canvas(128, 128, (g) => { g.fillStyle = '#1F5FA8'; g.beginPath(); g.roundRect(6, 6, 116, 116, 18); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 80px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♿', 64, 70); });
  const accT = new THREE.CanvasTexture(accC); accT.colorSpace = THREE.SRGBColorSpace;
  const accMat = new THREE.SpriteMaterial({ map: accT, depthTest: true });
  for (const [x, y, z, id] of [[9, 0.9, 23.75, 'ramp'], [5.4, 1.5, 18.9, 'wcstation'], [8, 2.9, 3.4, 'liftacc'], [3, 2.6, 1.8, 'accwc'], [0, 0.6, 41.5, 'bays']] as [number, number, number, string][]) {
    const sp = new THREE.Sprite(accMat); sp.scale.set(0.42, 0.42, 0.42); sp.position.set(x, y, z); sp.userData.baseY = y; groups[3].add(sp); accessIcons.push(sp);
    if (!inter.some((i) => i.id === id)) inter.push({ id, x, z: z + (id === 'liftacc' ? 0.6 : 0), floor: 0, r: 2, label: hi ? 'सुगमता सुविधा' : 'Accessibility feature', kind: 'access' });
  }
  for (const d of L.doors) {
    const z = L.zones.find((zz) => zz.id === d.zone);
    if (!z || z.kind !== 'room' || d.zone === 'lobby') continue;
    inter.push({ id: `door-${d.zone}`, x: d.x, z: d.z === 2 ? 3.2 : 6.8, floor: d.floor, r: 1.5, label: hi ? `${z.hi}: बोर्ड पढ़ें` : `Read sign: ${z.name}`, kind: 'zone', data: z.id });
  }

  // ---- interior lights (High: some, Ultra: all), toggled by quality ----
  for (const [x, z, f] of [[0, 14, 0], [20, 14, 0], [-22, -9, 0], [23, -9, 0], [-7, -9, 0], [-14, 5, 0], [14, 5, 0], [-24, 14, 0], [0, 14, 1], [-22, -9, 1], [23, -9, 1], [-7, -9, 1], [-14, 5, 1], [14, 5, 1], [22.5, 14, 1], [12.5, 14, 1]] as [number, number, number][]) {
    const pl = new THREE.PointLight('#FFF1DC', 5, 13, 2); pl.position.set(x, f * FLOOR_H + CEIL - 0.2, z); pl.visible = false; groups[f].add(pl); pointLights.push(pl);
  }

  // ---- people ----
  const people: Walker[] = [];
  crowd(16).forEach((sp, i) => { const p = makePerson(sp); groups[3].add(p.lod); people.push({ p, floor: i % 3 === 2 ? 1 : 0, path: [], i: 0, speed: 0.95 + ((i * 37) % 10) * 0.05, idle: (i % 5) * 0.8 }); });
  const staffSpec = (role: string, i: number): PersonSpec => ({ outfit: role === 'pharm' ? 'coat' : 'scrubs', top: role === 'pharm' ? '#ECEFF1' : '#4F7F8C', bottom: role === 'pharm' ? '#3B4651' : '#4F7F8C', skin: ['#A86F4C', '#8D5A3B', '#C08A62', '#6F4630', '#94613F', '#B57E58'][i % 6], hair: '#1E1813', height: 1.6 + (i % 3) * 0.06, build: 1, longHair: i % 2 === 0, staff: true, role });
  const fixed: [number, number, number, number, string, string | undefined][] = [
    [0, 11.4, 0, 0, 'reception', undefined], [-24, 16.4, 0, Math.PI, 'pharm', undefined], [-25.6, 16.4, 0, Math.PI, 'pharm', undefined],
    [7.0, 16.0, 0, -Math.PI / 2, 'guide', 'staff0'], [-13.5, 3.0, 0, 0, 'guide', 'staff1'], [3.5, 6.6, 1, Math.PI, 'guide', 'staff2'],
  ];
  fixed.forEach(([x, z, f, rot, role, id], i) => {
    const p = makePerson(staffSpec(role, i)); p.lod.position.set(x, f * FLOOR_H, z); p.lod.rotation.y = rot; groups[3].add(p.lod);
    people.push({ p, floor: f, path: [], i: 0, speed: 0, idle: 0, still: true, face: rot, staff: !!id });
    if (id) { inter.push({ id, x, z, floor: f, r: 2.2, label: hi ? 'स्टाफ़ से रास्ता पूछें' : 'Ask staff for directions', kind: 'staff' }); col(x - 0.25, z - 0.25, x + 0.25, z + 0.25, f); }
  });

  B.build(mats, groups);
  await progress(1);
  return { groups, colliders, doors, interactables: inter, liftCar, people, ceilings, accessIcons, pointLights, equipment, liftDisplays, sky };
}

function directoryTexture(L: Layout, hi: boolean) {
  const c = canvas(512, 640, (g) => {
    g.fillStyle = '#1F3542'; g.beginPath(); g.roundRect(0, 0, 512, 640, 18); g.fill();
    g.fillStyle = '#2E8C86'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#FFFFFF'; g.font = '600 32px system-ui, "Noto Sans Devanagari"'; g.fillText(hi ? 'निर्देशिका · Directory' : 'Directory · निर्देशिका', 22, 44);
    let y = 104;
    for (const f of [1, 0]) {
      g.fillStyle = '#9ED8D2'; g.font = '600 25px system-ui, "Noto Sans Devanagari"'; g.fillText(f ? (hi ? 'पहली मंज़िल' : 'First floor') : (hi ? 'भूतल' : 'Ground floor'), 22, y); y += 36;
      g.fillStyle = '#F2F5F6'; g.font = '21px system-ui, "Noto Sans Devanagari"';
      for (const z of L.zones.filter((zz) => zz.floor === f && zz.kind !== 'corridor' && zz.kind !== 'outdoor' && !zz.id.startsWith('stairs'))) { g.fillText('· ' + (hi ? z.hi : z.name).slice(0, 34), 30, y); y += 27; }
      y += 14;
    }
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
