// AccessCare 3D Hospital Explorer: an illustrative, procedurally built hospital that patients can
// walk through before a visit. It is NOT the real layout of any hospital. Loaded lazily (three.js).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildLayout, findPath, zoneAt, deptLabel, FLOOR_H, type Layout, type Zone } from './layout';
import { floorPlanSvg, floorPlanOnly } from './fallback';
import { makeMaterials, buildWorld, CEIL, type World, type Rect, type Interactable } from './world';
import { makePerson, animate, setLodDistance, disposePeopleMaterials } from './people';
import { EQUIP_TEXT, EQUIP_DISCLAIMER, disposeEquipMats, type Equip } from './equipment';
import { EQUIP_STAGES } from './equip-text';
import { hospital, getSession, patient, getSettings } from '../store';
import { tx, getLang } from '../i18n';
import { icon, iconUrl, toast } from '../ui/core';
import { navigate } from '../router';
import { esc } from '../util';

type Mode = 'fp' | 'tp' | 'bird' | 'iso' | 'plan' | 'orbit';
type Quality = 0 | 1 | 2 | 3;
const QNAMES: [string, string][] = [['Low', 'कम'], ['Medium', 'मध्यम'], ['High', 'उच्च'], ['Ultra', 'अल्ट्रा']];
const MODES: { id: Mode; en: string; hi: string; key: string }[] = [
  { id: 'fp', en: 'First person', hi: 'फ़र्स्ट-पर्सन', key: '1' },
  { id: 'tp', en: 'Third person', hi: 'थर्ड-पर्सन', key: '2' },
  { id: 'bird', en: "Bird's-eye", hi: 'ऊपर से', key: '3' },
  { id: 'iso', en: 'Isometric', hi: 'आइसोमेट्रिक', key: '4' },
  { id: 'plan', en: 'Floor plan', hi: 'फ़्लोर प्लान', key: '5' },
  { id: 'orbit', en: 'Exterior orbit', hi: 'बाहरी दृश्य', key: '6' },
];
const R = 0.33; // player radius (m)
const EYE = 1.6;

const ACCESS_TEXT: Record<string, [string, string]> = {
  wcstation: ['Wheelchairs are kept at the entrance. Ask the help desk and staff will assist you.', 'व्हीलचेयर प्रवेश द्वार पर रखी हैं। हेल्प डेस्क से कहें, स्टाफ़ मदद करेगा।'],
  accwc: ['Step-free washroom with a wide door, grab rails and an emergency pull cord.', 'चौड़े दरवाज़े, पकड़ने की रेलिंग और आपात डोरी वाला बिना सीढ़ी का शौचालय।'],
  ramp: ['A gentle ramp with handrails on both sides leads from the drop-off zone to the entrance.', 'उतरने के स्थान से प्रवेश द्वार तक दोनों ओर रेलिंग वाला ढलान (रैंप) है।'],
  liftacc: ['The elevator gives step-free access to every floor, with a floor announcement chime in this model.', 'लिफ़्ट हर मंज़िल तक बिना सीढ़ी पहुँच देती है।'],
  bays: ['Accessible parking bays are closest to the entrance, marked in blue.', 'सुलभ पार्किंग स्थान प्रवेश के सबसे पास, नीले रंग में चिह्नित हैं।'],
};

export function mountExplorer(host: HTMLElement, opts: { hospitalId?: string; dept?: string }): () => void {
  // ---------- renderer (throws synchronously when WebGL is unavailable → caller shows the 2D plan) ----------
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) throw new Error('WebGL not available');
  const isTouch = matchMedia('(pointer: coarse)').matches;
  const weak = isTouch || (navigator.hardwareConcurrency ?? 8) <= 4;
  const renderer = new THREE.WebGLRenderer({ antialias: !weak, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const hi = getLang() === 'hi';
  const h = opts.hospitalId ? hospital(opts.hospitalId) : undefined;
  const hName = h?.name ?? tx('Demo Hospital (fictional)', 'डेमो अस्पताल (काल्पनिक)');
  const dl = deptLabel(opts.dept);
  const L: Layout = buildLayout(dl.name, dl.hi, dl.id);
  const zById = new Map(L.zones.map((z) => [z.id, z]));
  const nodeById = new Map(L.nodes.map((n) => [n.id, n]));
  const zn = (z?: Zone) => (z ? (hi ? z.hi : z.name) : '');
  const s = getSession();
  const pat = s?.role === 'patient' ? patient(s.actingAs) : undefined;
  const reduce = getSettings().reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- state ----------
  const S = {
    mode: 'fp' as Mode, prevWalk: 'fp' as Mode, floor: 0, viewFloor: -1 as number,
    x: 0, z: 27, y: -0.45, yaw: 0, pitch: -0.05, fov: 70, tpDist: 4.2, zoom: 1,
    keys: new Set<string>(), joy: { x: 0, y: 0 }, run: false,
    wheelchair: !!pat?.needsWheelchair, dest: opts.dept ? L.target : '', navOn: !!opts.dept, voice: false,
    path: [] as string[], poly: [] as { x: number; z: number; f: number }[], arrived: false, lastStep: -1,
    quality: (weak ? 0 : 1) as Quality, auto: true, muted: true, preview: '' as string, fps: 60,
    busy: false, near: null as Interactable | null, started: false, lastRecalc: 0, lastToastRecalc: 0,
    lift: { at: 0, y: 0, moving: false, holdUntil: 0, target: 0 },
  };

  try { if (localStorage.getItem('accesscare.debug') === '1') (window as unknown as { __ex: unknown }).__ex = { S, get W() { return W; } }; } catch { /* storage blocked */ }
  // ---------- DOM ----------
  host.innerHTML = hudHtml();
  host.classList.add('ex-on');
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => host.querySelector<T>(sel)!;
  const stage = $('.ex-stage');
  stage.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', tx('3D view of the illustrative hospital', 'सांकेतिक अस्पताल का 3D दृश्य'));
  renderer.domElement.tabIndex = 0;
  const progEl = $('#ex-progress');
  const setProg = (p: number) => new Promise<void>((r) => { progEl.style.width = `${Math.round(5 + p * 95)}%`; setTimeout(r, 0); });

  // ---------- scene ----------
  const scene = new THREE.Scene();
  const sky = new THREE.Color('#BFE6EC');
  scene.background = sky; scene.fog = new THREE.Fog('#C9DCE3', 80, 260);
  const persp = new THREE.PerspectiveCamera(70, 1, 0.05, 700);
  persp.rotation.order = 'YXZ';
  const ortho = new THREE.OrthographicCamera(-20, 20, 20, -20, -200, 400);
  let cam: THREE.Camera = persp;
  const hemi = new THREE.HemisphereLight('#E6F0F6', '#B9B4A8', 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#FFF0D6', 2.6);
  sun.position.set(-35, 60, 45); sun.target.position.set(0, 0, 5);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 180 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const controls = new OrbitControls(persp, renderer.domElement);
  controls.enabled = false; controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.08; controls.minDistance = 12; controls.maxDistance = 140;
  controls.target.set(0, 3, 4);

  let W: World | null = null;
  let mats: ReturnType<typeof makeMaterials> | null = null;
  const avatar = makePerson({ outfit: 'shirt', top: '#2F6F7A', bottom: '#2B3440', skin: '#A0663F', hair: '#1E1813', height: 1.7, build: 1 });
  avatar.lod.visible = false; scene.add(avatar.lod);
  // post-processing (ambient occlusion on High/Ultra)
  let composer: EffectComposer | null = null; let gtao: GTAOPass | null = null; let renderPass: RenderPass | null = null;
  function setupComposer(on: boolean) {
    if (!on) { composer?.dispose(); gtao?.dispose(); composer = null; gtao = null; renderPass = null; return; }
    if (composer) return;
    const w = stage.clientWidth || 800, hh = stage.clientHeight || 500;
    composer = new EffectComposer(renderer); renderPass = new RenderPass(scene, cam); composer.addPass(renderPass);
    gtao = new GTAOPass(scene, cam, w, hh); gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1, scale: 1, samples: 12 });
    composer.addPass(gtao); composer.addPass(new OutputPass());
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, hh);
  }
  function syncComposerCamera() { if (renderPass) renderPass.camera = cam; if (gtao) gtao.camera = cam; }

  // CarePath objects
  const chevShape = new THREE.Shape();
  chevShape.moveTo(-0.38, -0.12); chevShape.lineTo(0, 0.26); chevShape.lineTo(0.38, -0.12); chevShape.lineTo(0.38, -0.34); chevShape.lineTo(0, 0.04); chevShape.lineTo(-0.38, -0.34); chevShape.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevShape); chevGeo.rotateX(-Math.PI / 2);
  const chevMat = new THREE.MeshBasicMaterial({ color: '#00E0CF', transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false });
  const MAXCH = 420;
  const chev = new THREE.InstancedMesh(chevGeo, chevMat, MAXCH); chev.count = 0; chev.frustumCulled = false; chev.renderOrder = 2; scene.add(chev);
  const marker = new THREE.Group();
  { const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 40), new THREE.MeshBasicMaterial({ color: '#FF8A3D', side: THREE.DoubleSide, transparent: true, opacity: .9, toneMapped: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; marker.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3.2, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#FF8A3D', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); beam.position.y = 1.6; marker.add(beam);
    const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshBasicMaterial({ color: '#FF8A3D', toneMapped: false })); pin.position.y = 2.6; pin.name = 'pin'; marker.add(pin); }
  marker.visible = false; scene.add(marker);
  const highlight = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#00B8A9', transparent: true, opacity: 0.18, depthWrite: false, toneMapped: false }));
  highlight.rotation.x = -Math.PI / 2; highlight.visible = false; scene.add(highlight);

  // ---------- helpers ----------
  const floorY = (f: number) => f * FLOOR_H;
  function ground(x: number, z: number, f: number) {
    if (f === 1) return FLOOR_H;
    if (x > -30 && x < 30 && z > -20 && z < 20.2) return 0;
    if (Math.abs(x) <= 12 && z >= 20 && z <= 23) return 0;
    if (Math.abs(x) <= 3 && z > 23 && z < 24.3) return -0.45 * Math.min(1, (z - 23) / 1.3);
    if (x >= 5 && x <= 13.2 && z > 23 && z < 24.5) return -0.45 * Math.min(1, Math.max(0, (x - 5) / 8));
    return -0.45;
  }
  let colByFloor: Rect[][] = [[], []];
  function blocked(x: number, z: number, f: number) {
    if (x < -60 || x > 60 || z < -30 || z > 56) return true;
    for (const r of colByFloor[f]) {
      const cx = Math.max(r.x1, Math.min(x, r.x2)), cz = Math.max(r.z1, Math.min(z, r.z2));
      if ((x - cx) ** 2 + (z - cz) ** 2 < R * R) return true;
    }
    if (W) for (const p of W.people) if (p.floor === f && !p.hiddenQ && !p.staff) { const q = p.p.lod.position; if ((x - q.x) ** 2 + (z - q.z) ** 2 < (R + 0.22) ** 2) return true; }
    if (W) for (const d of W.doors) if (d.floor === f && d.open < 0.75) {
      const r = d.rect; const cx = Math.max(r.x1, Math.min(x, r.x2)), cz = Math.max(r.z1, Math.min(z, r.z2));
      if ((x - cx) ** 2 + (z - cz) ** 2 < R * R) return true;
    }
    return false;
  }
  const say = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = hi ? 'hi-IN' : 'en-IN';
    const v = speechSynthesis.getVoices().find((x) => x.lang === u.lang) ?? speechSynthesis.getVoices().find((x) => x.lang.startsWith(u.lang.slice(0, 2)));
    if (v) u.voice = v; u.rate = 0.95; speechSynthesis.speak(u);
  };
  const floorName = (f: number) => (f ? tx('First floor', 'पहली मंज़िल') : tx('Ground floor', 'भूतल'));

  // ---------- audio (off by default) ----------
  let ac: AudioContext | null = null; let ambient: AudioBufferSourceNode | null = null; let master: GainNode | null = null;
  function audioOn() {
    if (!ac) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ac = new AC(); master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      const len = ac.sampleRate * 4; const buf = ac.createBuffer(1, len, ac.sampleRate); const d = buf.getChannelData(0);
      let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      ambient = ac.createBufferSource(); ambient.buffer = buf; ambient.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; const g = ac.createGain(); g.gain.value = 0.05;
      ambient.connect(lp).connect(g).connect(master); ambient.start();
    }
    void ac.resume();
  }
  function tone(freqs: number[], dur = 0.5, vol = 0.12) {
    if (S.muted || !ac || !master) return;
    freqs.forEach((f, i) => { const o = ac!.createOscillator(); const g = ac!.createGain(); o.type = 'sine'; o.frequency.value = f; const t0 = ac!.currentTime + i * dur * 0.6;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g).connect(master!); o.start(t0); o.stop(t0 + dur + 0.05); });
  }
  function step() {
    if (S.muted || !ac || !master) return;
    const len = Math.floor(ac.sampleRate * 0.07); const buf = ac.createBuffer(1, len, ac.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    const src = ac.createBufferSource(); src.buffer = buf; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 260 + Math.random() * 80; const g = ac.createGain(); g.gain.value = 0.35;
    src.connect(bp).connect(g).connect(master); src.start();
  }
  const ding = () => tone([880, 660], 0.6);
  // equipment & building sounds (synthesised; volume follows distance)
  let hum: { o: OscillatorNode; g: GainNode } | null = null;
  function whoosh() {
    if (S.muted || !ac || !master) return;
    const len = Math.floor(ac.sampleRate * 0.6); const buf = ac.createBuffer(1, len, ac.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len) * 0.5;
    const src = ac.createBufferSource(); src.buffer = buf; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6; const g = ac.createGain(); g.gain.value = 0.12;
    src.connect(bp).connect(g).connect(master); src.start();
  }
  function knock(vol: number) {
    if (S.muted || !ac || !master || vol < 0.01) return;
    const o = ac.createOscillator(); const g = ac.createGain(); o.type = 'square'; o.frequency.value = 520 + Math.random() * 30; const t0 = ac.currentTime;
    g.gain.setValueAtTime(vol * 0.06, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09); o.connect(g).connect(master); o.start(t0); o.stop(t0 + 0.1);
  }
  function setHum(vol: number, freq: number) {
    if (!ac || !master) return;
    if (!hum) { const o = ac.createOscillator(); o.type = 'sawtooth'; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; const g = ac.createGain(); g.gain.value = 0; o.connect(lp).connect(g).connect(master); o.start(); hum = { o, g }; }
    hum.g.gain.setTargetAtTime(S.muted ? 0 : vol * 0.025, ac.currentTime, 0.2); hum.o.frequency.setTargetAtTime(freq, ac.currentTime, 0.3);
  }
  const chime = () => tone([784, 988, 1175], 0.7, 0.06);

  // ---------- graphics quality ----------
  function applyQuality(q: Quality, announce = false) {
    S.quality = q;
    renderer.setPixelRatio(Math.min(devicePixelRatio, [0.75, 1.25, 1.5, 2][q]));
    renderer.shadowMap.enabled = q > 0; sun.castShadow = q > 0;
    const sm = [512, 1024, 2048, 4096][q];
    renderer.shadowMap.type = q >= 2 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    sun.shadow.radius = q >= 2 ? 3 : 1;
    sun.shadow.mapSize.set(sm, sm); sun.shadow.map?.dispose(); (sun.shadow as { map: THREE.WebGLRenderTarget | null }).map = null;
    scene.environment = q > 0 ? envTex : null;
    hemi.intensity = q > 0 ? 0.7 : 1.35; scene.environmentIntensity = 0.65;
    if (W) {
      W.groups.forEach((g) => g.traverse((o) => { if (o.userData.detail) o.visible = q > 0; }));
      W.pointLights.forEach((l, i) => (l.visible = q === 3 || (q === 2 && i % 4 === 0)));
      W.people.forEach((p, i) => { p.hiddenQ = q === 0 && i % 2 === 1 && !p.still; setLodDistance(p.p, [12, 22, 32, 45][q]); });
    }
    setLodDistance(avatar, 1000);
    setupComposer(q >= 2 && !weak);
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => (mm.needsUpdate = true)); });
    resize();
    const sel = host.querySelector<HTMLSelectElement>('[data-exc="gfx"]'); if (sel) sel.value = S.auto ? 'auto' : String(q);
    $('#ex-gfxnote').textContent = S.auto ? tx(`Auto: ${QNAMES[q][0]}`, `ऑटो: ${QNAMES[q][1]}`) : '';
    if (announce) toast(tx(`Graphics set to ${QNAMES[q][0]}`, `ग्राफ़िक्स: ${QNAMES[q][1]}`), 'info');
  }

  // ---------- resize ----------
  function resize() {
    const w = stage.clientWidth || 800, hh = stage.clientHeight || 500;
    renderer.setSize(w, hh, false);
    persp.aspect = w / hh; persp.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, hh); }
    const fr = 22 / S.zoom; ortho.left = -fr * w / hh; ortho.right = fr * w / hh; ortho.top = fr; ortho.bottom = -fr; ortho.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => resize()); ro.observe(stage);

  // ---------- visibility per mode ----------
  function applyVisibility() {
    if (!W) return;
    const overview = S.mode === 'bird' || S.mode === 'iso' || S.mode === 'plan' || (S.mode === 'orbit' && S.viewFloor >= 0);
    const vf = S.mode === 'orbit' ? S.viewFloor : overview ? S.viewFloor : -1;
    W.groups[2].visible = !overview;
    W.ceilings.forEach((c) => (c.visible = !overview));
    W.groups[1].visible = !(overview && vf === 0);
    avatar.lod.visible = S.mode !== 'fp' && !tour;
    scene.fog = S.mode === 'orbit' || overview ? null : (scene.fog ?? new THREE.Fog('#C9DCE3', 80, 260));
    if (W) W.sky.visible = !(overview && S.mode !== 'orbit');
  }
  function visibleFloor() { return S.mode === 'fp' || S.mode === 'tp' ? S.floor : S.viewFloor < 0 ? S.floor : S.viewFloor; }

  // ---------- camera modes ----------
  const tw = { on: false, t: 0, dur: 0.9, fromP: new THREE.Vector3(), fromQ: new THREE.Quaternion() };
  const dummy = new THREE.PerspectiveCamera(); dummy.rotation.order = 'YXZ'; // camera-style lookAt (looks down -z)
  function setMode(m: Mode) {
    if (tour && m !== S.mode) endTour(false);
    const prev = S.mode;
    if (m === 'fp' || m === 'tp') S.prevWalk = m;
    S.mode = m;
    if (m === 'bird' || m === 'iso' || m === 'plan') S.viewFloor = S.floor;
    if (m === 'orbit') S.viewFloor = -1;
    if (document.pointerLockElement && m !== 'fp' && m !== 'tp') document.exitPointerLock();
    controls.enabled = false;
    const wasPersp = cam === persp;
    cam = m === 'iso' ? ortho : persp; syncComposerCamera();
    if (wasPersp && cam === persp && prev !== m && !reduce) { tw.on = true; tw.t = 0; tw.fromP.copy(persp.position); tw.fromQ.copy(persp.quaternion); }
    else tw.on = false;
    if (m === 'orbit') { controls.target.set(0, 3, 4); }
    host.querySelector<HTMLSelectElement>('[data-exc="mode"]')!.value = m;
    $('#ex-plan').hidden = m !== 'plan';
    host.dataset.mode = m;
    applyVisibility(); renderFloors(); resize();
    if (m === 'plan') renderPlan(true);
  }
  const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  function desiredPose(out: THREE.Vector3, outQ: THREE.Quaternion) {
    const py = S.y;
    const fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw);
    if (S.mode === 'fp') {
      const bob = !reduce && moving ? Math.sin(perfNow * 0.011) * 0.035 : 0;
      out.set(S.x, py + EYE + bob, S.z); dummy.rotation.set(S.pitch, S.yaw, 0); outQ.copy(dummy.quaternion); return;
    }
    if (S.mode === 'tp') {
      let d = S.tpDist;
      for (let k = 0.4; k <= S.tpDist; k += 0.2) { const cx = S.x - fx * k, cz = S.z - fz * k; if (hitRect(cx, cz, S.floor, 0.18)) { d = Math.max(0.6, k - 0.3); break; } }
      const indoor = S.floor === 1 || (S.x > -30 && S.x < 30 && S.z > -20 && S.z < 20);
      const hgt = Math.min(1.25 + d * 0.28 - S.pitch * d * 0.6, indoor ? CEIL - 0.3 : 8);
      const sx = Math.cos(S.yaw) * 0.45, sz = -Math.sin(S.yaw) * 0.45; // over the right shoulder
      out.set(S.x - fx * d + sx, py + Math.max(0.8, hgt), S.z - fz * d + sz);
      dummy.position.copy(out); dummy.lookAt(S.x + fx * 2 + sx * 0.6, py + 1.5 + S.pitch * 1.2, S.z + fz * 2 + sz * 0.6); outQ.copy(dummy.quaternion); return;
    }
    if (S.mode === 'bird' || S.mode === 'plan') {
      const ty = floorY(Math.max(0, S.viewFloor));
      out.set(S.x, ty + 30 / S.zoom, S.z + 17 / S.zoom); dummy.position.copy(out); dummy.lookAt(S.x, ty, S.z - 1); outQ.copy(dummy.quaternion); return;
    }
    if (S.mode === 'orbit') { out.set(62, 42, 72); dummy.position.copy(out); dummy.lookAt(0, 3, 4); outQ.copy(dummy.quaternion); }
  }
  function hitRect(x: number, z: number, f: number, r: number) {
    for (const q of colByFloor[f]) if (x > q.x1 - r && x < q.x2 + r && z > q.z1 - r && z < q.z2 + r && (q.x2 - q.x1 < 30 || q.z2 - q.z1 < 30)) return true;
    if (W) for (const d of W.doors) if (d.floor === f && d.open < 0.6) { const q = d.rect; if (x > q.x1 - r && x < q.x2 + r && z > q.z1 - r && z < q.z2 + r) return true; }
    return false;
  }
  function updateCamera(dt: number) {
    if (tour) { tourCamera(dt); return; }
    if (S.mode === 'iso') {
      const ty = floorY(Math.max(0, S.viewFloor));
      ortho.position.set(S.x + 30, ty + 30, S.z + 30); ortho.lookAt(S.x, ty, S.z);
      const fr = 22 / S.zoom; const a = persp.aspect; ortho.left = -fr * a; ortho.right = fr * a; ortho.top = fr; ortho.bottom = -fr; ortho.updateProjectionMatrix();
      return;
    }
    if (S.mode === 'orbit' && !tw.on) { if (!controls.enabled) { controls.enabled = true; } controls.update(); return; }
    desiredPose(tmpV, tmpQ);
    persp.fov += ((S.mode === 'fp' ? S.fov : 60) - persp.fov) * Math.min(1, dt * 8); persp.updateProjectionMatrix();
    if (tw.on) {
      tw.t += dt / tw.dur; const e = tw.t >= 1 ? 1 : 1 - Math.pow(1 - tw.t, 3);
      persp.position.lerpVectors(tw.fromP, tmpV, e); persp.quaternion.slerpQuaternions(tw.fromQ, tmpQ, e);
      if (tw.t >= 1) { tw.on = false; if (S.mode === 'orbit') { controls.target.set(0, 3, 4); controls.update(); } }
    } else if (S.mode === 'tp' && !reduce) { const k = 1 - Math.exp(-dt * 10); persp.position.lerp(tmpV, k); persp.quaternion.slerp(tmpQ, Math.min(1, k * 1.6)); }
    else { persp.position.copy(tmpV); persp.quaternion.copy(tmpQ); }
  }

  // ---------- CarePath navigation ----------
  function nearestNode(x: number, z: number, f: number) {
    const zone = zoneAt(L, x, z, f);
    let cands = L.nodes.filter((n) => n.floor === f && n.zone === zone?.id);
    if (!cands.length) cands = L.nodes.filter((n) => n.floor === f);
    let best = cands[0], bd = Infinity;
    for (const n of cands) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } }
    return best;
  }
  function recalc(reason: 'set' | 'auto' | 'mode' = 'set') {
    S.arrived = false; S.lastStep = -1;
    const d = L.destinations.find((x) => x.id === S.dest);
    if (!S.navOn || !d) { S.path = []; S.poly = []; updateNavUi(); updateMarker(); return; }
    const start = nearestNode(S.x, S.z, S.floor);
    S.path = findPath(L, start.id, d.node, S.wheelchair);
    const pts = S.path.map((id) => nodeById.get(id)!);
    const poly: { x: number; z: number; f: number }[] = [{ x: S.x, z: S.z, f: S.floor }];
    pts.forEach((n, i) => {
      if (i === 0 && pts[1] && pts[1].floor === n.floor && Math.hypot(S.x - pts[1].x, S.z - pts[1].z) < Math.hypot(n.x - pts[1].x, n.z - pts[1].z)) return;
      poly.push({ x: n.x, z: n.z, f: n.floor });
    });
    S.poly = poly;
    if (reason === 'auto' && performance.now() - S.lastToastRecalc > 5000) { S.lastToastRecalc = performance.now(); toast(tx('Route recalculated', 'रास्ता दोबारा बनाया गया'), 'info'); }
    S.lastRecalc = performance.now();
    updateMarker(); updateNavUi();
    if (S.mode === 'plan') renderPlan(true);
  }
  function updateMarker() {
    const d = L.destinations.find((x) => x.id === (S.navOn ? S.dest : S.preview));
    if (!d) { marker.visible = false; highlight.visible = false; return; }
    const n = nodeById.get(d.node)!;
    marker.position.set(n.x, ground(n.x, n.z, n.floor) + 0.02, n.z); marker.visible = true;
    const z = zById.get(d.id) ?? zById.get(n.zone ?? '');
    if (z && z.kind === 'room') { highlight.scale.set(z.x2 - z.x1 - 0.4, z.z2 - z.z1 - 0.4, 1); highlight.position.set((z.x1 + z.x2) / 2, floorY(z.floor) + 0.03, (z.z1 + z.z2) / 2); highlight.visible = true; } else highlight.visible = false;
  }
  function remaining() {
    if (S.poly.length < 2) return 0;
    let d = Math.hypot(S.x - S.poly[1].x, S.z - S.poly[1].z);
    for (let i = 1; i < S.poly.length - 1; i++) { const a = S.poly[i], b = S.poly[i + 1]; d += a.f === b.f ? Math.hypot(a.x - b.x, a.z - b.z) : 6; }
    return d;
  }
  function distToPoly() {
    let best = Infinity;
    for (let i = 0; i < S.poly.length - 1; i++) {
      const a = S.poly[i], b = S.poly[i + 1]; if (a.f !== S.floor || b.f !== S.floor) continue;
      const vx = b.x - a.x, vz = b.z - a.z, l2 = vx * vx + vz * vz || 1;
      const t = Math.max(0, Math.min(1, ((S.x - a.x) * vx + (S.z - a.z) * vz) / l2));
      best = Math.min(best, Math.hypot(S.x - (a.x + vx * t), S.z - (a.z + vz * t)));
    }
    return best;
  }
  function stepsWithIndex(): { text: string; idx: number }[] {
    const out: { text: string; idx: number }[] = []; let last = '';
    for (let i = 0; i < S.path.length; i++) {
      const n = nodeById.get(S.path[i])!; const prev = i ? nodeById.get(S.path[i - 1])! : undefined;
      if (prev && prev.floor !== n.floor) {
        out.push({ idx: i, text: S.path[i].startsWith('lift') ? tx(`Take the elevator to the ${n.floor ? 'first' : 'ground'} floor`, `लिफ़्ट से ${floorName(n.floor)} जाएँ`) : tx(`Take the stairs to the ${n.floor ? 'first' : 'ground'} floor`, `सीढ़ियों से ${floorName(n.floor)} जाएँ`) });
        last = n.zone ?? ''; continue;
      }
      if (prev && prev.id === 'out-steps' && n.id === 'plinth') { out.push({ idx: i, text: tx('Climb the three entrance steps', 'प्रवेश की तीन सीढ़ियाँ चढ़ें') }); }
      if (n.id === 'ramp-b') out.push({ idx: i, text: tx('Go up the ramp on the right', 'दाईं ओर के रैंप से ऊपर जाएँ') });
      if (n.zone && n.zone !== last) {
        if (n.zone.startsWith('corr')) {
          const nx = S.path.slice(i).map((id) => nodeById.get(id)!).find((x) => !x.zone?.startsWith('corr'));
          if (nx) out.push({ idx: i, text: tx(`Follow the corridor ${nx.x < n.x ? 'to the left (west)' : 'to the right (east)'}`, `गलियारे में ${nx.x < n.x ? 'बाईं ओर' : 'दाईं ओर'} चलें`) });
        } else if (i > 0 && !['dropoff'].includes(n.zone)) out.push({ idx: i, text: tx(`Enter ${zn(zById.get(n.zone))}`, `${zn(zById.get(n.zone))} में जाएँ`) });
        last = n.zone;
      }
    }
    out.push({ idx: S.path.length - 1, text: tx('You have arrived', 'आप पहुँच गए') });
    return out;
  }
  let stepCache: { text: string; idx: number }[] = [];
  function updateNavUi() {
    const panel = $('#ex-navbody');
    const d = L.destinations.find((x) => x.id === S.dest);
    host.querySelector<HTMLButtonElement>('[data-ex="nav"]')!.setAttribute('aria-pressed', String(S.navOn));
    if (!S.navOn || !d) { panel.innerHTML = `<p class="ex-muted">${tx('Choose a destination to see glowing arrows on the floor.', 'फ़र्श पर चमकते तीर देखने के लिए गंतव्य चुनें।')}</p>`; return; }
    if (!S.path.length) { panel.innerHTML = `<p class="ex-warn">${tx('No step-free route found.', 'बिना सीढ़ी का रास्ता नहीं मिला।')}</p>`; return; }
    stepCache = stepsWithIndex();
    panel.innerHTML = `<div class="ex-dist"><b id="ex-rem">–</b><span id="ex-eta"></span></div>
      <div class="ex-next" id="ex-next"></div>
      <ol class="ex-steps" id="ex-steps">${stepCache.map((x, i) => `<li data-i="${i}">${esc(x.text)}</li>`).join('')}</ol>`;
    tickNavUi();
  }
  function tickNavUi() {
    if (!S.navOn || !S.path.length) return;
    const rem = remaining();
    const remEl = host.querySelector('#ex-rem'); if (!remEl) return;
    remEl.textContent = S.arrived ? tx('Arrived', 'पहुँच गए') : `${Math.max(1, Math.round(rem))} m`;
    host.querySelector('#ex-eta')!.textContent = S.arrived ? '' : tx(` · about ${Math.max(1, Math.round(rem / (S.wheelchair ? 0.8 : 1.1) / 60))} min · ${floorName(S.floor)}`, ` · लगभग ${Math.max(1, Math.round(rem / (S.wheelchair ? 0.8 : 1.1) / 60))} मिनट · ${floorName(S.floor)}`);
    // current step = last step whose node is already reached (closest path node)
    let ci = 0, bd = Infinity;
    S.path.forEach((id, i) => { const n = nodeById.get(id)!; if (n.floor !== S.floor) return; const dd = Math.hypot(n.x - S.x, n.z - S.z); if (dd < bd) { bd = dd; ci = i; } });
    let cur = 0; stepCache.forEach((x, i) => { if (x.idx <= ci + (bd < 2.5 ? 0 : -1) + 1) cur = i; });
    if (S.arrived) cur = stepCache.length - 1;
    if (cur !== S.lastStep) {
      S.lastStep = cur;
      host.querySelectorAll('#ex-steps li').forEach((li, i) => { li.classList.toggle('done', i < cur); li.classList.toggle('cur', i === cur); });
      const nxt = stepCache[cur]?.text ?? '';
      host.querySelector('#ex-next')!.innerHTML = `${icon('route', 16)} ${esc(nxt)}`;
      if (S.voice && S.started) say(nxt);
    }
  }
  function placeChevrons(t: number) {
    if (!S.navOn || S.poly.length < 2 || S.arrived) { chev.count = 0; return; }
    const vf = visibleFloor(); const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const sc = new THREE.Vector3(); const p = new THREE.Vector3();
    const spacing = 1.5; let n = 0; let carry = (t * 1.3) % spacing;
    for (let i = 0; i < S.poly.length - 1 && n < MAXCH; i++) {
      const a = S.poly[i], b = S.poly[i + 1];
      if (a.f !== b.f) { carry = (t * 1.3) % spacing; continue; }
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (a.f !== vf) { carry = (carry + len) % spacing; continue; }
      const yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      for (let d = carry; d < len && n < MAXCH; d += spacing) {
        const x = a.x + (b.x - a.x) * d / len, z = a.z + (b.z - a.z) * d / len;
        const near = Math.hypot(x - S.x, z - S.z);
        if (S.mode === 'fp' && near < 0.9) continue;
        const pulse = 0.85 + 0.2 * Math.sin(t * 5 - (i * 10 + d) * 0.8);
        sc.set(pulse, 1, pulse); p.set(x, ground(x, z, a.f) + 0.05, z); m.compose(p, q, sc); chev.setMatrixAt(n++, m);
      }
      carry = (carry + spacing - (len % spacing)) % spacing;
      carry = ((Math.ceil((len - carry) / spacing) * spacing + carry) - len + spacing) % spacing;
    }
    chev.count = n; chev.instanceMatrix.needsUpdate = true;
  }

  // ---------- doors, lift, people ----------
  function updateDoors(dt: number) {
    if (!W) return;
    for (const d of W.doors) {
      if (d.lift) { d.target = S.lift.at === d.floor && !S.lift.moving && performance.now() < S.lift.holdUntil ? 1 : 0; }
      else {
        let near = S.floor === d.floor && Math.hypot(S.x - d.x, S.z - d.z) < 2.9;
        if (!near) for (const p of W.people) if (!p.still && p.floor === d.floor && Math.hypot(p.p.lod.position.x - d.x, p.p.lod.position.z - d.z) < 2.2) { near = true; break; }
        if (near && d.target === 0 && S.floor === d.floor && Math.hypot(S.x - d.x, S.z - d.z) < 8) whoosh();
        d.target = near ? 1 : 0;
      }
      d.open += Math.sign(d.target - d.open) * Math.min(Math.abs(d.target - d.open), dt * (d.lift ? 1.4 : 2.2));
      const travel = d.width / 2 * 0.95;
      d.leaves.forEach((lf) => { lf.position.x = (lf.userData.base as number) + (lf.userData.dir as number) * travel * d.open; });
    }
    // elevator car
    const ly = floorY(S.lift.target);
    if (S.lift.moving) {
      const dy = ly - S.lift.y; const v = Math.sign(dy) * Math.min(Math.abs(dy), dt * 1.6);
      S.lift.y += v;
      if (inLift()) S.y = S.lift.y;
      if (Math.abs(ly - S.lift.y) < 0.001) {
        S.lift.moving = false; S.lift.at = S.lift.target; S.lift.holdUntil = performance.now() + 7000; ding();
        if (inLift()) { S.floor = S.lift.at; S.busy = false; toast(tx(`${floorName(S.floor)} — doors opening`, `${floorName(S.floor)} — दरवाज़े खुल रहे हैं`), 'info'); recalcIfNav(); }
      }
    }
    W.liftCar.position.y = S.lift.y;
  }
  const inLift = () => S.x > 6.1 && S.x < 9.9 && S.z > -3.9 && S.z < 1.95;
  function callLift(f: number) {
    if (S.lift.moving) return;
    if (S.lift.at === f) { S.lift.holdUntil = performance.now() + 7000; ding(); return; }
    S.lift.target = f; S.lift.moving = true; S.lift.holdUntil = 0;
    toast(tx('Elevator is on its way', 'लिफ़्ट आ रही है'), 'info');
  }
  function rideLift(f: number) {
    closePanel();
    if (f === S.lift.at) { S.lift.holdUntil = performance.now() + 7000; return; }
    S.lift.holdUntil = 0; S.busy = true;
    setTimeout(() => { S.lift.target = f; S.lift.moving = true; }, 900);
  }
  function teleport(f: number, x: number, z: number, yaw: number, msg: string) {
    const fade = $('.ex-fade'); fade.classList.add('on'); S.busy = true;
    setTimeout(() => { S.floor = f; S.x = x; S.z = z; S.y = ground(x, z, f); S.yaw = yaw; if (S.mode !== 'fp' && S.mode !== 'tp' && S.mode !== 'orbit') S.viewFloor = f; applyVisibility(); renderFloors(); fade.classList.remove('on'); S.busy = false; toast(msg, 'info'); recalcIfNav(); }, reduce ? 50 : 450);
  }
  function recalcIfNav() { if (S.navOn && S.dest) recalc('mode'); }
  const indoorNodes = [0, 1].map((f) => L.nodes.filter((n) => n.floor === f && !/^(lift|stairs|out-|ramp|plinth)/.test(n.id)));
  function updatePeople(dt: number) {
    if (!W) return;
    const vf = visibleFloor(); const overview = S.mode !== 'fp' && S.mode !== 'tp' && !(S.mode === 'orbit' && S.viewFloor < 0);
    for (const w of W.people) {
      const o = w.p.lod; const pos = o.position;
      o.visible = !w.hiddenQ && (!overview || w.floor === vf);
      if (w.still) {
        // staff turn politely towards a visitor standing close by
        let want = w.face ?? 0;
        if (w.staff && S.floor === w.floor && Math.hypot(S.x - pos.x, S.z - pos.z) < 3.2) want = Math.atan2(S.x - pos.x, S.z - pos.z);
        let dr = want - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); o.rotation.y += dr * Math.min(1, dt * 4);
        if (o.visible) animate(w.p, 0, dt); continue;
      }
      if (!w.path.length) {
        w.idle -= dt; if (o.visible) animate(w.p, 0, dt);
        if (w.idle > 0) continue;
        const nodes = indoorNodes[w.floor];
        const fresh = pos.lengthSq() === 0;
        const from = fresh ? nodes[Math.floor(Math.random() * nodes.length)] : nearestNode(pos.x, pos.z, w.floor);
        if (fresh) pos.set(from.x + (Math.random() - .5), floorY(w.floor), from.z + (Math.random() - .5));
        const to = nodes[Math.floor(Math.random() * nodes.length)];
        const path = findPath(L, from.id, to.id, true).map((id) => nodeById.get(id)!);
        if (path.some((n) => n.floor !== w.floor) || path.length < 2) { w.idle = 1; continue; }
        w.path = path.map((n) => ({ x: n.x + (Math.random() - .5) * 1.0, z: n.z + (Math.random() - .5) * 1.0 })); w.i = 0; w.idle = 2 + Math.random() * 6;
      }
      const tg = w.path[w.i]; const dx = tg.x - pos.x, dz = tg.z - pos.z; const dd = Math.hypot(dx, dz);
      if (dd < 0.2) { w.i++; if (w.i >= w.path.length) w.path = []; continue; }
      // yield to the visitor: slow down and step aside when the player is right ahead
      let sp = w.speed;
      if (w.floor === S.floor) { const px = S.x - pos.x, pz = S.z - pos.z; const pd = Math.hypot(px, pz); if (pd < 1.4 && (px * dx + pz * dz) / (dd * pd + 1e-6) > 0.5) { sp *= 0.25; pos.x += (dz / dd) * dt * 0.6; pos.z -= (dx / dd) * dt * 0.6; } }
      pos.x += dx / dd * Math.min(sp * dt, dd); pos.z += dz / dd * Math.min(sp * dt, dd);
      const want = Math.atan2(dx, dz); let dr = want - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); o.rotation.y += dr * Math.min(1, dt * 6);
      if (o.visible) animate(w.p, sp, dt);
    }
  }
  function updateEquipment(dt: number, t: number) {
    if (!W) return;
    let mriVol = 0, ctVol = 0;
    for (const e of W.equipment) {
      const near = e.floor === S.floor && Math.hypot(e.x - S.x, e.z - S.z) < 9;
      e.update(dt, t, near);
      if (e.demo >= 0 && e.floor === S.floor) {
        const v = Math.max(0, 1 - Math.hypot(e.x - S.x, e.z - S.z) / 10);
        if (e.kind === 'mri') mriVol = Math.max(mriVol, v); if (e.kind === 'ct') ctVol = Math.max(ctVol, v);
      }
    }
    if (mriVol > 0 && Math.floor(t * 6) !== Math.floor((t - dt) * 6) && Math.floor(t * 0.5) % 2 === 0) knock(mriVol);
    if (ac) setHum(ctVol, 90 + ctVol * 40);
    if (openEquip) { const e = W.equipment.find((x) => x.id === openEquip); const st = host.querySelector('#ex-eqstat'); if (e && st) { const txt = eqStatus(e); if (st.textContent !== txt) st.textContent = txt; const b = host.querySelector<HTMLButtonElement>('[data-ex="eq-run"]'); if (b) { const on = e.demo >= 0; if (b.dataset.on !== String(on)) { b.dataset.on = String(on); b.innerHTML = on ? `■ ${tx('Stop demo', 'डेमो रोकें')}` : `${icon('play', 16)} ${tx('Start demo', 'डेमो शुरू करें')}`; } } } }
  }
  let liftShown = '';
  function updateLiftDisplays() {
    if (!W) return;
    const dir = S.lift.moving ? (S.lift.target > S.lift.at ? '▲' : '▼') : '';
    const fl = S.lift.y > FLOOR_H / 2 ? '1' : 'G'; const key = dir + fl;
    if (key === liftShown) return; liftShown = key;
    for (const d of W.liftDisplays) {
      const g = d.g; const c = g.canvas; g.fillStyle = '#0B0F12'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#FFB547'; g.font = '700 64px ui-monospace, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(fl, c.width / 2 + 24, c.height / 2 + 4);
      if (dir) { g.font = '700 44px ui-monospace, monospace'; g.fillText(dir, c.width / 2 - 44, c.height / 2 + 2); }
      d.tex.needsUpdate = true;
    }
  }

  // ---------- player movement ----------
  let moving = false; let stepT = 0; let perfNow = 0;
  function updatePlayer(dt: number) {
    if (S.busy || tour || $('#ex-helpov').classList.contains('show')) { moving = false; return; }
    let f = 0, r = 0;
    const k = S.keys;
    if (k.has('KeyW') || k.has('ArrowUp')) f += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) f -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) r += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) r -= 1;
    f += -S.joy.y; r += S.joy.x;
    const mag = Math.hypot(f, r);
    moving = mag > 0.05 && S.mode !== 'orbit' && S.mode !== 'plan';
    if (!moving) return;
    if (mag > 1) { f /= mag; r /= mag; }
    const run = S.run || k.has('ShiftLeft') || k.has('ShiftRight');
    const sp = (run ? 3.4 : 1.7) * dt;
    const yaw = S.mode === 'iso' ? Math.PI / 4 : S.mode === 'bird' ? 0 : S.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const dx = (fx * f + rx * r) * sp, dz = (fz * f + rz * r) * sp;
    if ((S.mode === 'bird' || S.mode === 'iso') && (Math.abs(dx) + Math.abs(dz)) > 0) S.yaw = Math.atan2(-dx, -dz);
    const sub = Math.ceil(Math.hypot(dx, dz) / 0.15) || 1;
    for (let i = 0; i < sub; i++) {
      const nx = S.x + dx / sub, nz = S.z + dz / sub;
      const climbOk = (x: number, z: number) => Math.abs(ground(x, z, S.floor) - ground(S.x, S.z, S.floor)) < 0.2;
      if (!blocked(nx, S.z, S.floor) && climbOk(nx, S.z)) S.x = nx;
      if (!blocked(S.x, nz, S.floor) && climbOk(S.x, nz)) S.z = nz;
    }
    if (!S.lift.moving || !inLift()) S.y += (ground(S.x, S.z, S.floor) - S.y) * Math.min(1, dt * 12);
    stepT -= dt; if (stepT <= 0) { step(); stepT = run ? 0.3 : 0.48; }
  }

  // ---------- interactables ----------
  function updateNear() {
    if (!W) return;
    let best: Interactable | null = null, bd = Infinity;
    if (!tour && (S.mode === 'fp' || S.mode === 'tp' || S.mode === 'bird' || S.mode === 'iso')) for (const it of W.interactables) {
      if (it.floor !== S.floor) continue;
      if (it.id.startsWith('liftin') && !inLift()) continue;
      if (it.id.startsWith('liftcall') && inLift()) continue;
      const d = Math.hypot(it.x - S.x, it.z - S.z); if (d < it.r && d < bd) { bd = d; best = it; }
    }
    if (best?.id !== S.near?.id) {
      S.near = best; const pr = $('#ex-prompt');
      if (best) { pr.innerHTML = `<kbd>E</kbd> ${esc(best.label)}`; pr.hidden = false; } else pr.hidden = true;
      host.querySelector<HTMLButtonElement>('.ex-ebtn')!.disabled = !best;
    }
  }
  function interact() {
    const it = S.near; if (!it || S.busy) return;
    switch (it.kind) {
      case 'help': helpDesk(); break;
      case 'equip': equipPanel(String(it.data)); break;
      case 'staff': staffPanel(); break;
      case 'zone': zoneInfo(String(it.data)); break;
      case 'directory': directory(); break;
      case 'access': { const tt = ACCESS_TEXT[it.id]; openPanel(`<h3>♿ ${tx('Accessibility', 'सुगमता')}</h3><p>${esc(tt ? (hi ? tt[1] : tt[0]) : String(it.data))}</p><p class="ex-muted tiny">${tx('Illustrative feature in a model hospital. Check facilities with the real hospital before your visit.', 'यह सांकेतिक मॉडल है। जाने से पहले असली अस्पताल से सुविधाएँ पता करें।')}</p>${sayBtn(tt ? (hi ? tt[1] : tt[0]) : '')}`); break; }
      case 'lift':
        if (it.id.startsWith('liftcall')) callLift(it.floor);
        else openPanel(`<h3>${tx('Elevator', 'लिफ़्ट')}</h3><p>${tx('Choose a floor', 'मंज़िल चुनें')}</p><div class="ex-liftpad">${[1, 0].map((f) => `<button class="ex-lbtn ${S.lift.at === f ? 'on' : ''}" data-ex="ride" data-f="${f}" aria-label="${floorName(f)}"><b>${f ? '1' : 'G'}</b><small>${floorName(f)}</small></button>`).join('')}</div>`);
        break;
      case 'stairs':
        if (S.wheelchair) toast(tx('Step-free route is on. The elevator is next to the stairs.', 'बिना सीढ़ी का रास्ता चालू है। लिफ़्ट सीढ़ियों के पास है।'), 'info');
        if (it.floor === 0) teleport(1, 13, 3.4, 0, tx('You climbed the stairs to the first floor', 'आप सीढ़ियों से पहली मंज़िल पर हैं'));
        else teleport(0, 12.5, 3.6, 0, tx('You walked down to the ground floor', 'आप भूतल पर हैं'));
        break;
    }
  }
  const sayBtn = (text: string) => (text ? `<button class="ex-btn ghost" data-ex="say" data-text="${esc(text)}">${icon('speaker', 16)} ${tx('Read aloud', 'सुनें')}</button>` : '');
  const navBtn = (dest: string) => (L.destinations.some((d) => d.id === dest) ? `<button class="ex-btn" data-ex="goto" data-dest="${dest}">${icon('route', 16)} ${tx('Navigate here', 'यहाँ का रास्ता')}</button>` : '');
  function zoneInfo(id: string) {
    const z = zById.get(id); if (!z) return;
    const target = id === L.target;
    openPanel(`<h3>${esc(zn(z))}</h3><p class="ex-muted">${esc(hi ? z.name : z.hi)} · ${floorName(z.floor)}</p>${target ? `<p class="ex-badge">★ ${tx('Your appointment department', 'आपकी अपॉइंटमेंट का विभाग')}</p>` : ''}<p>${esc(z.info)}</p><div class="ex-row">${navBtn(id)}${sayBtn(`${zn(z)}. ${z.info}`)}</div>`);
  }
  function directory() {
    openPanel(`<h3>${tx('Hospital directory', 'अस्पताल निर्देशिका')}</h3>${[1, 0].map((f) => `<h4>${floorName(f)}</h4><ul class="ex-dir">${L.zones.filter((z) => z.floor === f && (z.kind === 'room' || z.id.startsWith('wc'))).map((z) => `<li><span>${esc(zn(z))}${z.id === L.target ? ' ★' : ''}</span>${L.destinations.some((d) => d.id === z.id) ? `<button class="ex-btn sm" data-ex="goto" data-dest="${z.id}">${tx('Go', 'चलें')}</button>` : ''}</li>`).join('')}</ul>`).join('')}`);
  }
  function helpDesk() {
    const tz = zById.get(L.target)!;
    const qa: [string, string, string][] = [
      [tx('Where do I register?', 'पंजीकरण कहाँ होगा?'), tx('Registration is at this reception counter. Show your Journey Pass or referral ID and you will get a token number.', 'पंजीकरण इसी रिसेप्शन काउंटर पर होगा। अपना जर्नी पास या रेफ़रल आईडी दिखाएँ, आपको टोकन नंबर मिलेगा।'), 'reception'],
      [tx(`Where is ${tz.name}?`, `${tz.hi} कहाँ है?`), tx(`${tz.name} is on the ${tz.floor ? 'first floor. Take the elevator in the middle of the main corridor' : 'ground floor, along the main corridor'}. I have marked the route for you.`, `${tz.hi} ${tz.floor ? 'पहली मंज़िल पर है। मुख्य गलियारे के बीच में लिफ़्ट लें' : 'भूतल पर, मुख्य गलियारे में है'}। रास्ता दिखा दिया गया है।`), L.target],
      [tx('Where is the accessible washroom?', 'सुलभ शौचालय कहाँ है?'), tx('On every floor, next to the elevator. It has grab rails and a wide door.', 'हर मंज़िल पर लिफ़्ट के पास। इसमें रेलिंग और चौड़ा दरवाज़ा है।'), 'wc0'],
      [tx('I need a wheelchair', 'मुझे व्हीलचेयर चाहिए'), tx('Wheelchairs are kept just inside the entrance, on the right. I have switched on step-free routes for you.', 'व्हीलचेयर प्रवेश के अंदर दाईं ओर रखी हैं। आपके लिए बिना सीढ़ी के रास्ते चालू कर दिए हैं।'), 'wheelchair'],
      [tx('Where do I collect medicines?', 'दवाइयाँ कहाँ मिलेंगी?'), tx('At the pharmacy on the ground floor, on the left (west) side. Keep your prescription ready.', 'भूतल पर बाईं (पश्चिम) ओर दवा काउंटर पर। पर्ची तैयार रखें।'), 'pharmacy'],
      [tx('Where can my family wait or eat?', 'परिवार कहाँ रुके या खाए?'), tx('The waiting lounge is on the right of reception and the cafeteria is on the left.', 'प्रतीक्षा कक्ष रिसेप्शन के दाईं ओर और कैंटीन बाईं ओर है।'), 'waiting'],
    ];
    openPanel(`<h3>${icon('help', 18)} ${tx('Help desk', 'हेल्प डेस्क')}</h3><p class="ex-muted tiny">${tx('Simulated assistant with scripted answers. Not a real person or medical advice.', 'स्क्रिप्ट वाले उत्तरों वाला सिम्युलेटेड सहायक। असली व्यक्ति या चिकित्सा सलाह नहीं।')}</p>
      <div class="ex-chat" id="ex-chat"><div class="ex-msg bot">${tx('Namaste! How can I help you today?', 'नमस्ते! मैं आपकी क्या मदद करूँ?')}</div></div>
      <div class="ex-qs">${qa.map((q, i) => `<button class="ex-chip" data-ex="ask" data-i="${i}">${esc(q[0])}</button>`).join('')}</div>`);
    panelQa = qa;
  }
  let panelQa: [string, string, string][] = [];
  let openEquip = '';
  function eqStatus(e: Equip) {
    const st = EQUIP_STAGES[e.kind];
    if (e.demo < 0) return tx('Ready. Press “Start demo” to see how it moves (simulation).', 'तैयार। यह कैसे चलती है देखने के लिए “डेमो शुरू करें” दबाएँ (सिमुलेशन)।');
    const k = Math.min(st.length - 1, Math.floor(e.demo / e.dur * st.length));
    return `${tx('Demo', 'डेमो')} ${k + 1}/${st.length}: ${hi ? st[k][1] : st[k][0]}`;
  }
  function equipPanel(id: string) {
    const e = W?.equipment.find((x) => x.id === id); if (!e) return;
    const T = EQUIP_TEXT[e.kind]; const L2 = (p: [string, string]) => (hi ? p[1] : p[0]);
    const canDemo = true;
    openPanel(`<h3>${esc(L2(T.name))}</h3><p class="ex-muted">${esc(hi ? T.name[0] : T.name[1])} · ${tx('Illustrative model', 'सांकेतिक मॉडल')}</p>
      <p><b>${tx('What it does', 'यह क्या करती है')}:</b> ${esc(L2(T.what))}</p>
      <p><b>${tx('What to expect', 'क्या उम्मीद करें')}:</b> ${esc(L2(T.expect))}</p>
      <p><b>${tx('Safety', 'सुरक्षा')}:</b> ${esc(L2(T.safety))}</p>
      <p class="ex-eqstat" id="ex-eqstat" aria-live="polite">${esc(eqStatus(e))}</p>
      <div class="ex-row">${canDemo ? `<button class="ex-btn" data-ex="eq-run" data-id="${esc(id)}" data-on="false">${icon('play', 16)} ${tx('Start demo', 'डेमो शुरू करें')}</button>` : ''}${sayBtn(`${L2(T.name)}. ${L2(T.what)} ${L2(T.expect)} ${L2(T.safety)}`)}</div>
      <p class="ex-muted tiny">${esc(L2(EQUIP_DISCLAIMER))}</p>`);
    openEquip = id;
  }
  const STAFF_DEST = ['reception', 'pharmacy', 'lab', 'xray', 'ct', 'mri', 'usg', 'wc0', 'cafe', 'waiting', 'opd'];
  function staffPanel() {
    const list = [L.target, ...STAFF_DEST.filter((d) => d !== L.target)].filter((d) => L.destinations.some((x) => x.id === d));
    const nm = (id: string) => zn(zById.get(id) ?? zById.get(nodeById.get(L.destinations.find((d) => d.id === id)?.node ?? '')?.zone ?? '')) || id;
    openPanel(`<h3>${icon('help', 18)} ${tx('Ask a staff member', 'स्टाफ़ से पूछें')}</h3><p class="ex-muted tiny">${tx('Simulated hospital staff with scripted directions for this illustrative model. Not a real person.', 'इस सांकेतिक मॉडल के लिए स्क्रिप्ट वाले निर्देश देने वाला सिम्युलेटेड स्टाफ़। असली व्यक्ति नहीं।')}</p>
      <div class="ex-chat" id="ex-chat"><div class="ex-msg bot">${tx('Hello! Where would you like to go?', 'नमस्ते! आपको कहाँ जाना है?')}</div></div>
      <div class="ex-qs">${list.map((d) => `<button class="ex-chip" data-ex="staff-ask" data-dest="${d}">${esc(nm(d))}${d === L.target ? ' ★' : ''}</button>`).join('')}</div>`);
  }
  function staffDirections(dest: string) {
    const d = L.destinations.find((x) => x.id === dest); if (!d) return;
    const start = nearestNode(S.x, S.z, S.floor); const path = findPath(L, start.id, d.node, S.wheelchair);
    const saveP = S.path; S.path = path; const steps = stepsWithIndex().map((x) => x.text); S.path = saveP;
    const n = nodeById.get(d.node)!; const z = zById.get(dest) ?? zById.get(n.zone ?? '');
    let len = 0; for (let i = 1; i < path.length; i++) { const a = nodeById.get(path[i - 1])!, b = nodeById.get(path[i])!; len += a.floor === b.floor ? Math.hypot(a.x - b.x, a.z - b.z) : 6; }
    const intro = tx(`${zn(z)} is on the ${n.floor ? 'first' : 'ground'} floor, about ${Math.max(5, Math.round(len / 5) * 5)} metres from here${S.wheelchair ? ' by a step-free route' : ''}.`, `${zn(z)} ${floorName(n.floor)} पर है, यहाँ से लगभग ${Math.max(5, Math.round(len / 5) * 5)} मीटर${S.wheelchair ? ', बिना सीढ़ी के रास्ते से' : ''}।`);
    const chat = $('#ex-chat');
    chat.insertAdjacentHTML('beforeend', `<div class="ex-msg me">${esc(zn(z))}?</div><div class="ex-msg bot">${esc(intro)}<ol class="ex-steps sm">${steps.slice(0, 6).map((x) => `<li>${esc(x)}</li>`).join('')}</ol><button class="ex-btn sm" data-ex="goto" data-dest="${dest}">${icon('route', 14)} ${tx('Guide me there', 'मुझे वहाँ ले चलें')}</button></div>`);
    chat.scrollTop = chat.scrollHeight;
    say(`${intro} ${steps[0] ?? ''}`);
  }
  /** CareBot asks to show a place: highlight it, then wait for the visitor to confirm before routing. */
  function previewDest(id: string) {
    const d = L.destinations.find((x) => x.id === id); if (!d) return;
    S.preview = id; updateMarker();
    const n = nodeById.get(d.node)!; const z = zById.get(id) ?? zById.get(n.zone ?? '');
    if (S.mode === 'fp' || S.mode === 'tp') { /* keep the visitor's view */ } else { S.viewFloor = n.floor; applyVisibility(); renderFloors(); }
    openPanel(`<h3>${icon('route', 18)} ${esc(zn(z))}</h3><p>${tx(`CareBot highlighted ${z?.name ?? id} (${n.floor ? 'first' : 'ground'} floor) with an orange marker. Start step-by-step navigation?`, `केयरबॉट ने ${z?.hi ?? id} (${floorName(n.floor)}) को नारंगी निशान से दिखाया है। क्या रास्ता शुरू करें?`)}</p>
      <div class="ex-row"><button class="ex-btn" data-ex="goto" data-dest="${id}">${icon('route', 16)} ${tx('Start navigation', 'रास्ता शुरू करें')}</button><button class="ex-btn ghost" data-ex="close">${tx('Not now', 'अभी नहीं')}</button></div>`);
  }
  function onCareBot(e: Event) {
    const det = (e as CustomEvent<{ dest: string }>).detail; if (!det?.dest) return;
    if (!W) { pendingDest = det.dest; return; }
    previewDest(det.dest);
  }
  let pendingDest = (() => { try { const v = sessionStorage.getItem('ac-carebot-dest') ?? ''; sessionStorage.removeItem('ac-carebot-dest'); return v; } catch { return ''; } })();
  window.addEventListener('carebot:explorer', onCareBot);
  function openPanel(html: string) { const p = $('#ex-panel'); p.innerHTML = `<button class="ex-x" data-ex="close" aria-label="${tx('Close', 'बंद करें')}">${icon('x', 16)}</button>${html}`; p.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); (p.querySelector('button:not(.ex-x)') as HTMLElement | null)?.focus(); }
  function closePanel() { $('#ex-panel').hidden = true; openEquip = ''; if (S.preview && !S.navOn) { S.preview = ''; updateMarker(); } else S.preview = ''; }

  // ---------- guided tour ----------
  type Stop = { title: [string, string]; text: [string, string]; eye: [number, number, number]; look: [number, number, number] };
  let tour: { i: number; paused: boolean; timer: number; fromP: THREE.Vector3; fromQ: THREE.Quaternion; t: number; prevMode: Mode } | null = null;
  function stops(): Stop[] {
    const tz = zById.get(L.target)!; const y0 = floorY(tz.floor); const cx = (tz.x1 + tz.x2) / 2;
    const wz = zById.get(tz.floor ? 'waiting1' : 'waiting')!; const wy = floorY(wz.floor);
    const fl = (f: number): [string, string] => [f ? 'first floor' : 'ground floor', f ? 'पहली मंज़िल' : 'भूतल'];
    return [
      { title: ['Arrival & drop-off', 'पहुँचना और उतरना'], text: [`Welcome. This is an illustrative 3D model, not the real layout of ${hName}. Vehicles drop you under the canopy. Step-free visitors can use the ramp on the right; there are three steps in the middle.`, `स्वागत है। यह एक सांकेतिक 3D मॉडल है, ${hName} का असली नक्शा नहीं। गाड़ियाँ आपको छत के नीचे उतारती हैं। दाईं ओर रैंप है; बीच में तीन सीढ़ियाँ हैं।`], eye: [9, 2.4, 35], look: [0, 1.8, 20] },
      { title: ['Reception', 'रिसेप्शन'], text: ['Go to reception first. Show your Journey Pass or referral ID to register and get a token. Wheelchairs are kept by the entrance.', 'सबसे पहले रिसेप्शन जाएँ। जर्नी पास या रेफ़रल आईडी दिखाकर पंजीकरण करें और टोकन लें। व्हीलचेयर प्रवेश के पास हैं।'], eye: [-6.5, 2.5, 18.8], look: [0, 1.0, 12.4] },
      { title: [tz.name, tz.hi], text: [`${tz.name} is on the ${fl(tz.floor)[0]}. ${tz.floor ? 'Take the elevator in the middle of the main corridor, then turn left or right following the overhead signs.' : 'Follow the teal stripe along the main corridor.'}`, `${tz.hi} ${fl(tz.floor)[1]} पर है। ${tz.floor ? 'मुख्य गलियारे के बीच में लिफ़्ट लें, फिर ऊपर लगे बोर्ड देखें।' : 'मुख्य गलियारे में हरी-नीली पट्टी के साथ चलें।'}`], eye: [cx + 5, y0 + 2.6, tz.z2 - 1.2], look: [cx - 2, y0 + 0.8, tz.z2 - 7] },
      { title: ['Waiting area', 'प्रतीक्षा क्षेत्र'], text: ['Sit in the waiting area until your token number appears on the screen. Drinking water and washrooms are nearby.', 'जब तक स्क्रीन पर आपका टोकन नंबर न आए, प्रतीक्षा क्षेत्र में बैठें। पानी और शौचालय पास में हैं।'], eye: [wz.x2 - 1.5, wy + 2.5, wz.z2 - 1.2], look: [(wz.x1 + wz.x2) / 2 - 2, wy + 0.6, wz.z1 + 3] },
      { title: ['Consultation room', 'परामर्श कक्ष'], text: ['When your number is called, the doctor sees you in a consultation room. Carry your referral papers and any old reports.', 'नंबर आने पर डॉक्टर परामर्श कक्ष में देखते हैं। रेफ़रल के कागज़ और पुरानी रिपोर्ट साथ रखें।'], eye: [tz.x1 + 7.5, y0 + 2.3, tz.z1 + 5.3], look: [tz.x1 + 3, y0 + 0.8, tz.z1 + 1.5] },
      { title: ['Pharmacy', 'दवा काउंटर'], text: ['Collect prescribed medicines at the pharmacy on the ground floor, on the west side near the cafeteria.', 'डॉक्टर की लिखी दवाइयाँ भूतल पर पश्चिम की ओर, कैंटीन के पास दवा काउंटर से लें।'], eye: [-19.5, 2.4, 9.2], look: [-24.5, 1.0, 17.5] },
      { title: ['Going home', 'घर वापसी'], text: ['Leave through the main entrance. Your transport pickup is at the drop-off zone; check the return time on your Journey Pass. The tour is over.', 'मुख्य द्वार से बाहर निकलें। वापसी की गाड़ी उतरने वाले स्थान पर मिलेगी; समय जर्नी पास पर देखें। टूर पूरा हुआ।'], eye: [0, 1.8, 15.5], look: [0, 1.4, 26] },
    ];
  }
  let STOPS: Stop[] = [];
  function startTour() {
    closePanel(); $('#ex-helpov').classList.remove('show');
    if (document.pointerLockElement) document.exitPointerLock();
    STOPS = stops();
    const prevMode = S.mode === 'iso' || S.mode === 'plan' ? 'fp' : S.mode;
    if (S.mode === 'iso' || S.mode === 'plan') { S.mode = 'fp'; cam = persp; $('#ex-plan').hidden = true; }
    controls.enabled = false;
    tour = { i: -1, paused: false, timer: 0, fromP: new THREE.Vector3(), fromQ: new THREE.Quaternion(), t: 1, prevMode };
    host.dataset.tour = '1';
    W?.groups[2] && (W.groups[2].visible = true); W?.ceilings.forEach((c) => (c.visible = true)); if (W) W.groups[1].visible = true; avatar.lod.visible = false;
    gotoStop(0);
  }
  function gotoStop(i: number) {
    if (!tour) return;
    if (i >= STOPS.length) { endTour(true); return; }
    tour.i = i; tour.t = 0; tour.fromP.copy(persp.position); tour.fromQ.copy(persp.quaternion);
    const st = STOPS[i];
    const text = hi ? st.text[1] : st.text[0];
    tour.timer = Math.max(9, text.split(/\s+/).length * 0.42) + 2.2;
    const el = $('#ex-tour'); el.hidden = false;
    el.innerHTML = `<div class="ex-tour-h"><span class="ex-badge">${tx('Guided tour', 'गाइडेड टूर')} · ${i + 1}/${STOPS.length}</span><b>${esc(hi ? st.title[1] : st.title[0])}</b></div>
      <p>${esc(text)}</p>
      <div class="ex-dots">${STOPS.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'cur' : ''}"></i>`).join('')}</div>
      <div class="ex-row"><button class="ex-btn" data-ex="tour-pause">${tour.paused ? icon('play', 16) + ' ' + tx('Resume', 'जारी रखें') : '❚❚ ' + tx('Pause', 'रोकें')}</button>
      <button class="ex-btn ghost" data-ex="tour-skip">${tx('Skip', 'आगे')} ›</button>
      <button class="ex-btn ghost" data-ex="tour-exit">${icon('x', 16)} ${tx('Exit tour', 'टूर बंद')}</button></div>`;
    if (!tour.paused) say(`${hi ? st.title[1] : st.title[0]}. ${text}`);
  }
  function tourCamera(dt: number) {
    if (!tour) return;
    const st = STOPS[tour.i]; if (!st) return;
    dummy.position.set(...st.eye); dummy.lookAt(...st.look);
    if (tour.t < 1) {
      tour.t = reduce ? 1 : Math.min(1, tour.t + dt / 2.2); const e = tour.t < .5 ? 4 * tour.t ** 3 : 1 - (-2 * tour.t + 2) ** 3 / 2;
      persp.position.lerpVectors(tour.fromP, dummy.position, e); persp.quaternion.slerpQuaternions(tour.fromQ, dummy.quaternion, e);
    } else {
      const sw = reduce ? 0 : Math.sin(perfNow * 0.0004) * 0.6;
      persp.position.set(st.eye[0] + sw, st.eye[1], st.eye[2]); dummy.position.copy(persp.position); dummy.lookAt(...st.look); persp.quaternion.copy(dummy.quaternion);
      if (!tour.paused) { tour.timer -= dt; if (tour.timer <= 0) gotoStop(tour.i + 1); }
    }
    persp.fov += (62 - persp.fov) * Math.min(1, dt * 4); persp.updateProjectionMatrix();
  }
  function endTour(done: boolean) {
    if (!tour) return;
    const pm = tour.prevMode; tour = null; delete host.dataset.tour;
    $('#ex-tour').hidden = true; if ('speechSynthesis' in window) speechSynthesis.cancel();
    tw.on = !reduce; tw.t = 0; tw.fromP.copy(persp.position); tw.fromQ.copy(persp.quaternion);
    S.mode = pm; applyVisibility();
    if (done) toast(tx('Tour complete. You can now explore on your own.', 'टूर पूरा। अब आप खुद घूम सकते हैं।'), 'ok');
  }

  // ---------- mini-map & plan ----------
  const mini = $<HTMLCanvasElement>('#ex-mini'); const mg = mini.getContext('2d')!;
  const MX = (x: number) => (x + 42) / 84 * mini.width, MZ = (z: number) => (z + 24) / 76 * mini.height;
  function drawMini() {
    const f = visibleFloor(); const w = mini.width, hh = mini.height;
    mg.clearRect(0, 0, w, hh); mg.fillStyle = '#DDEFE9'; mg.fillRect(0, 0, w, hh);
    if (f === 0) { mg.fillStyle = '#C3CDD2'; mg.fillRect(MX(-40), MZ(28), MX(40) - MX(-40), MZ(50) - MZ(28)); }
    for (const z of L.zones) {
      if (z.floor !== f || z.kind === 'outdoor') continue;
      mg.fillStyle = z.id === L.target ? '#9FE7DF' : z.color; mg.fillRect(MX(z.x1), MZ(z.z1), MX(z.x2) - MX(z.x1), MZ(z.z2) - MZ(z.z1));
      mg.strokeStyle = '#9fb3bb'; mg.lineWidth = 1; mg.strokeRect(MX(z.x1), MZ(z.z1), MX(z.x2) - MX(z.x1), MZ(z.z2) - MZ(z.z1));
    }
    mg.strokeStyle = '#083B50'; mg.lineWidth = 2; mg.strokeRect(MX(-30), MZ(-20), MX(30) - MX(-30), MZ(20) - MZ(-20));
    if (S.navOn && S.poly.length > 1) {
      mg.strokeStyle = '#00A99B'; mg.lineWidth = 3; mg.setLineDash([4, 3]); mg.beginPath(); let started = false;
      for (const p of S.poly) { if (p.f !== f) { started = false; continue; } if (!started) { mg.moveTo(MX(p.x), MZ(p.z)); started = true; } else mg.lineTo(MX(p.x), MZ(p.z)); }
      mg.stroke(); mg.setLineDash([]);
      const last = S.poly[S.poly.length - 1]; if (last.f === f) { mg.fillStyle = '#FF8A3D'; mg.beginPath(); mg.arc(MX(last.x), MZ(last.z), 5, 0, Math.PI * 2); mg.fill(); }
    }
    if (f === S.floor) {
      mg.save(); mg.translate(MX(S.x), MZ(S.z)); mg.rotate(-S.yaw); mg.fillStyle = '#083B50'; mg.strokeStyle = '#fff'; mg.lineWidth = 2;
      mg.beginPath(); mg.moveTo(0, -8); mg.lineTo(6, 6); mg.lineTo(0, 3); mg.lineTo(-6, 6); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
    }
    $('#ex-minif').textContent = floorName(f);
  }
  let planKey = '';
  function renderPlan(force = false) {
    const f = Math.max(0, S.viewFloor);
    const key = `${f}|${Math.round(S.x)}|${Math.round(S.z)}|${S.path.join(',')}`;
    if (!force && key === planKey) return; planKey = key;
    $('#ex-planbody').innerHTML = floorPlanSvg(L, f, S.navOn ? S.path : [], f === S.floor ? { x: S.x, z: S.z } : undefined, true);
    $('#ex-planf').textContent = floorName(f);
  }

  // ---------- HUD rendering ----------
  function renderFloors() {
    const el = $('#ex-floors'); const walk = S.mode === 'fp' || S.mode === 'tp';
    const cur = walk ? S.floor : S.viewFloor;
    const opts = S.mode === 'orbit' ? [-1, 1, 0] : [1, 0];
    el.innerHTML = `<span class="ex-fl-l">${walk ? tx('Go to', 'जाएँ') : tx('View', 'देखें')}</span>${opts.map((f) => `<button data-ex="floor" data-f="${f}" class="${cur === f ? 'on' : ''}" aria-pressed="${cur === f}" title="${f < 0 ? tx('Whole building', 'पूरी इमारत') : floorName(f)}">${f < 0 ? '⌂' : f ? '1' : 'G'}</button>`).join('')}`;
  }
  let lastZone = '';
  function updateWhere() {
    const z = zoneAt(L, S.x, S.z, S.floor);
    const name = z ? zn(z) : S.z > 20 ? tx('Outside the hospital', 'अस्पताल के बाहर') : '';
    if (name !== lastZone) { lastZone = name; $('#ex-zone').textContent = name; }
    $('#ex-floorchip').textContent = floorName(S.floor);
  }

  // ---------- input ----------
  const isField = (e: EventTarget | null) => !!(e as HTMLElement | null)?.closest?.('input, select, textarea');
  function onKeyDown(e: KeyboardEvent) {
    if (!host.isConnected) return;
    if (isField(e.target)) { if (e.key === 'Escape') (e.target as HTMLElement).blur(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if ($('#ex-helpov').classList.contains('show') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); begin(); return; }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    S.keys.add(e.code);
    if (e.code === 'KeyE') interact();
    else if (e.key === 'Escape') { if (!$('#ex-panel').hidden) closePanel(); else if (tour) endTour(false); }
    else if (/^Digit[1-6]$/.test(e.code)) setMode(MODES[Number(e.code.slice(5)) - 1].id);
    else if (e.code === 'KeyC') setMode(MODES[(MODES.findIndex((m) => m.id === S.mode) + 1) % MODES.length].id);
    else if (e.code === 'KeyM') { $('#ex-minibox').classList.toggle('hide'); }
    else if (e.code === 'KeyN') toggleNav();
    else if (e.code === 'KeyT') (tour ? endTour(false) : startTour());
    else if (e.code === 'KeyF') toggleFs();
    else if (e.code === 'KeyP' && tour) togglePause();
    else if (e.code === 'KeyQ') S.yaw += 0.2; else if (e.code === 'KeyR' && !e.shiftKey) S.yaw -= 0.2;
  }
  function onKeyUp(e: KeyboardEvent) { S.keys.delete(e.code); }
  const canvas = renderer.domElement;
  const ptrs = new Map<number, { x: number; y: number; sx: number; sy: number; look: boolean }>();
  let pinch0 = 0;
  function onPointerDown(e: PointerEvent) {
    if (S.mode === 'orbit' && controls.enabled) return;
    canvas.focus({ preventScroll: true });
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, look: true });
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); }
    if (e.pointerType === 'mouse' && (S.mode === 'fp' || S.mode === 'tp') && !tour && !document.pointerLockElement) {
      try { const r = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined; r?.catch?.(() => undefined); } catch { /* drag-look fallback */ }
    }
  }
  function onPointerMove(e: PointerEvent) {
    if (document.pointerLockElement === canvas) { look(e.movementX, e.movementY); return; }
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) zoomBy(d / pinch0); pinch0 = d; return; }
    if (S.mode === 'fp' || S.mode === 'tp') look(dx * (e.pointerType === 'touch' ? 1.4 : 1), dy * (e.pointerType === 'touch' ? 1.4 : 1));
    else if (S.mode === 'bird' || S.mode === 'iso') { S.yaw -= dx * 0.004; }
  }
  function onPointerUp(e: PointerEvent) {
    const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0;
    if (p && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6 && (S.mode === 'bird' || S.mode === 'iso')) pickZone(e);
  }
  function look(dx: number, dy: number) { if (tour || S.busy) return; S.yaw -= dx * 0.0026; S.pitch = Math.max(-1.25, Math.min(1.1, S.pitch - dy * 0.0026)); }
  function zoomBy(f: number) {
    if (S.mode === 'fp') S.fov = Math.max(35, Math.min(85, S.fov / f));
    else if (S.mode === 'tp') S.tpDist = Math.max(1.6, Math.min(9, S.tpDist / f));
    else if (S.mode === 'bird' || S.mode === 'iso' || S.mode === 'plan') { S.zoom = Math.max(0.45, Math.min(3.2, S.zoom * f)); resize(); }
  }
  function onWheel(e: WheelEvent) { if (S.mode === 'orbit') return; e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); }
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  function pickZone(e: PointerEvent) {
    const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam as THREE.PerspectiveCamera);
    const f = Math.max(0, S.viewFloor); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -floorY(f)); const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) return;
    const z = zoneAt(L, hit.x, hit.z, f); if (!z) return;
    if (L.destinations.some((d) => d.id === z.id)) zoneInfo(z.id);
  }
  // touch joystick
  const joy = $('.ex-joy'); const knob = $('.ex-joy i'); let joyId = -1;
  function joyMove(e: PointerEvent) {
    if (e.pointerId !== joyId) return;
    const r = joy.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2); const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    S.joy.x = dx; S.joy.y = dy; knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
  }
  const joyEnd = (e: PointerEvent) => { if (e.pointerId !== joyId) return; joyId = -1; S.joy.x = S.joy.y = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); joyMove(e); });
  joy.addEventListener('pointermove', joyMove); joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);

  function toggleNav(force?: boolean) {
    S.navOn = force ?? !S.navOn;
    if (S.navOn && !S.dest) { S.dest = L.target; }
    const sel = host.querySelector<HTMLSelectElement>('[data-exc="dest"]'); if (sel) sel.value = S.dest;
    $('#ex-navp').classList.toggle('collapsed', !S.navOn);
    recalc();
  }
  function setDest(id: string) {
    S.dest = id; S.navOn = true; closePanel(); S.preview = '';
    const sel = host.querySelector<HTMLSelectElement>('[data-exc="dest"]'); if (sel) sel.value = id;
    $('#ex-navp').classList.remove('collapsed');
    recalc();
    const z = zById.get(id) ?? zById.get(nodeById.get(L.destinations.find((d) => d.id === id)?.node ?? '')?.zone ?? '');
    toast(tx(`Route to ${z?.name ?? id}`, `${z?.hi ?? id} का रास्ता`), 'ok');
  }
  function togglePause() {
    if (!tour) return; tour.paused = !tour.paused;
    if ('speechSynthesis' in window) { if (tour.paused) speechSynthesis.pause(); else speechSynthesis.resume(); }
    const b = host.querySelector<HTMLButtonElement>('[data-ex="tour-pause"]'); if (b) b.innerHTML = tour.paused ? `${icon('play', 16)} ${tx('Resume', 'जारी रखें')}` : `❚❚ ${tx('Pause', 'रोकें')}`;
  }
  function toggleFs() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else host.requestFullscreen?.().catch(() => toast(tx('Fullscreen is not available here', 'यहाँ फ़ुलस्क्रीन उपलब्ध नहीं'), 'info'));
  }
  function begin() {
    $('#ex-helpov').classList.remove('show'); S.started = true; canvas.focus({ preventScroll: true });
    if (pendingDest) { const pd = pendingDest; pendingDest = ''; setTimeout(() => previewDest(pd), 300); }
    if (S.navOn) { recalc(); const z = zById.get(L.target); if (opts.dept && z) toast(tx(`${z.name} is highlighted. Follow the glowing arrows.`, `${z.hi} चिह्नित है। चमकते तीरों के साथ चलें।`), 'ok'); }
  }

  function onClick(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ex]');
    if (b) {
      const a = b.dataset.ex!;
      switch (a) {
        case 'start': begin(); break;
        case 'help': $('#ex-helpov').classList.add('show'); break;
        case 'exit': navigate(s?.role === 'patient' || s?.role === 'caregiver' ? '#/app/home' : '#/app/home'); break;
        case 'nav': toggleNav(); break;
        case 'tour': tour ? endTour(false) : startTour(); break;
        case 'tour-pause': togglePause(); break;
        case 'tour-skip': if (tour) { if ('speechSynthesis' in window) speechSynthesis.cancel(); gotoStop(tour.i + 1); } break;
        case 'tour-exit': endTour(false); break;
        case 'sound': S.muted = !S.muted; if (!S.muted) audioOn(); else void ac?.suspend(); b.setAttribute('aria-pressed', String(!S.muted)); b.innerHTML = soundIcon(); toast(S.muted ? tx('Sound off', 'आवाज़ बंद') : tx('Sound on', 'आवाज़ चालू'), 'info'); break;
        case 'fs': toggleFs(); break;
        case 'floor': {
          const f = Number(b.dataset.f);
          if (S.mode === 'fp' || S.mode === 'tp') { if (f !== S.floor) { S.lift.at = f; S.lift.y = floorY(f); S.lift.holdUntil = performance.now() + 6000; teleport(f, 8, 3.6, Math.PI, tx(`Elevator to ${floorName(f).toLowerCase()}`, `लिफ़्ट से ${floorName(f)}`)); ding(); } }
          else { S.viewFloor = f; applyVisibility(); renderFloors(); if (S.mode === 'plan') renderPlan(true); }
          break;
        }
        case 'close': closePanel(); break;
        case 'goto': setDest(b.dataset.dest!); break;
        case 'ride': rideLift(Number(b.dataset.f)); break;
        case 'say': say(b.dataset.text ?? ''); break;
        case 'eq-run': { const eq = W?.equipment.find((x) => x.id === b.dataset.id); if (!eq) break; if (eq.demo >= 0) eq.stop(); else { eq.start(); if (S.muted) toast(tx('Tip: turn on sound to hear the machine', 'सुझाव: मशीन की आवाज़ सुनने के लिए साउंड चालू करें'), 'info'); } break; }
        case 'staff-ask': staffDirections(b.dataset.dest!); break;
        case 'ask': {
          const q = panelQa[Number(b.dataset.i)]; if (!q) break; const chat = $('#ex-chat');
          chat.insertAdjacentHTML('beforeend', `<div class="ex-msg me">${esc(q[0])}</div><div class="ex-msg bot">${esc(q[1])}${q[2] !== 'wheelchair' ? ` <button class="ex-btn sm" data-ex="goto" data-dest="${q[2]}">${tx('Show me the way', 'रास्ता दिखाएँ')}</button>` : ''}</div>`);
          chat.scrollTop = chat.scrollHeight;
          if (q[2] === 'wheelchair') { S.wheelchair = true; host.querySelector<HTMLInputElement>('[data-exc="wc"]')!.checked = true; recalcIfNav(); }
          say(q[1]);
          break;
        }
        case 'navmore': { const o = $('#ex-navp').classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); break; }
        case 'e': interact(); break;
        case 'run': S.run = !S.run; b.setAttribute('aria-pressed', String(S.run)); break;
        case 'mini': setMode('plan'); break;
        case 'plan-close': setMode(S.prevWalk); break;
      }
      return;
    }
    const pz = (e.target as Element).closest?.('[data-zone]') as HTMLElement | null;
    if (pz && host.contains(pz) && S.mode === 'plan') zoneInfo(pz.dataset.zone!);
  }
  function onChange(e: Event) {
    const el = e.target as HTMLInputElement | HTMLSelectElement; const k = el.dataset.exc;
    if (k === 'mode') setMode(el.value as Mode);
    else if (k === 'gfx') { if (el.value === 'auto') { S.auto = true; applyQuality(weak ? 0 : 1, true); } else { S.auto = false; applyQuality(Number(el.value) as Quality, true); } }
    else if (k === 'dest') { if (el.value) setDest(el.value); else toggleNav(false); }
    else if (k === 'wc') { S.wheelchair = (el as HTMLInputElement).checked; recalcIfNav(); }
    else if (k === 'voice') { S.voice = (el as HTMLInputElement).checked; S.lastStep = -1; }
  }
  function onSubmit(e: Event) {
    const f = e.target as HTMLFormElement; if (f.dataset.exf !== 'search') return; e.preventDefault();
    let q = (f.querySelector('input') as HTMLInputElement).value.trim().toLowerCase(); if (!q) return;
    const alias: [RegExp, string][] = [[/radiolog|रेडियो|x-?ray|एक्स/, 'xray'], [/\bct\b|सीटी|cat scan/, 'ct'], [/mri|एमआरआई/, 'mri'], [/ultra|sonograph|अल्ट्रा|सोनो/, 'usg'], [/toilet|washroom|restroom|शौचालय/, 'wc0'], [/medicine|chemist|दवा/, 'pharmacy'], [/canteen|food|कैंटीन/, 'cafe'], [/blood|sample|खून|जाँच/, 'lab']];
    for (const [re, id] of alias) if (re.test(q)) { q = id; break; }
    const z = L.zones.find((zz) => L.destinations.some((d) => d.id === zz.id) && (zz.name.toLowerCase().includes(q) || zz.hi.includes(q) || zz.id.includes(q)))
      ?? L.zones.find((zz) => zz.info.toLowerCase().includes(q) && L.destinations.some((d) => d.id === zz.id));
    if (z) { setDest(z.id); (f.querySelector('input') as HTMLInputElement).blur(); }
    else toast(tx('No matching place in this model', 'इस मॉडल में ऐसी जगह नहीं मिली'), 'error');
  }
  const onFs = () => { host.classList.toggle('ex-fs', document.fullscreenElement === host); setTimeout(resize, 50); };
  const onLockChange = () => host.classList.toggle('ex-locked', document.pointerLockElement === canvas);
  const onBlur = () => S.keys.clear();
  window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp); window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown); window.addEventListener('pointermove', onPointerMove); window.addEventListener('pointerup', onPointerUp); window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  host.addEventListener('click', onClick); host.addEventListener('change', onChange); host.addEventListener('submit', onSubmit);
  document.addEventListener('fullscreenchange', onFs); document.addEventListener('pointerlockchange', onLockChange);
  mini.addEventListener('click', () => setMode('plan'));
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); disposed = true; host.innerHTML = floorPlanOnly(opts.hospitalId, opts.dept); toast(tx('3D view stopped; showing the 2D plan', '3D रुका; 2D नक्शा दिखाया गया'), 'info'); });

  // ---------- loop ----------
  let raf = 0; let last = performance.now(); let disposed = false;
  let fpsAcc = 0, fpsN = 0, fpsLowFor = 0; let uiT = 0, navT = 0, paT = 40;
  function frame(now: number) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now; perfNow = now;
    const t = now / 1000;
    updatePlayer(dt); updateDoors(dt); updatePeople(dt); updateEquipment(dt, t); updateLiftDisplays();
    paT -= dt; if (paT <= 0) { paT = 75 + Math.random() * 60; chime(); }
    avatar.lod.position.set(S.x, S.y, S.z); avatar.lod.rotation.y = S.yaw + Math.PI; if (avatar.lod.visible) animate(avatar, moving ? (S.run || S.keys.has('ShiftLeft') ? 3.0 : 1.4) : 0, dt);
    if (W) W.accessIcons.forEach((a, i) => { a.position.y = (a.userData.baseY as number) + (reduce ? 0 : Math.sin(t * 2 + i) * 0.08); });
    const pin = marker.getObjectByName('pin'); if (pin && !reduce) { pin.rotation.y = t * 1.5; pin.position.y = 2.6 + Math.sin(t * 3) * 0.15; }
    if (marker.visible && !reduce) { const sc = 1 + Math.sin(t * 4) * 0.08; marker.children[0].scale.set(sc, sc, 1); }
    placeChevrons(reduce ? 0 : t);
    updateCamera(dt);
    uiT -= dt; navT -= dt;
    if (uiT <= 0) { uiT = 0.15; updateNear(); updateWhere(); drawMini(); if (S.mode === 'plan') renderPlan(); }
    if (navT <= 0 && S.navOn && S.poly.length > 1) {
      navT = 0.3;
      const fin = S.poly[S.poly.length - 1];
      if (!S.arrived && fin.f === S.floor && Math.hypot(fin.x - S.x, fin.z - S.z) < 2.2) {
        S.arrived = true; tone([660, 880, 1100], 0.4);
        const z = zById.get(S.dest) ?? zById.get(nodeById.get(L.destinations.find((d) => d.id === S.dest)!.node)!.zone ?? '');
        toast(tx(`You have arrived at ${z?.name ?? ''}`, `आप ${z?.hi ?? ''} पहुँच गए`), 'ok'); if (S.voice) say(tx('You have arrived', 'आप पहुँच गए'));
        S.lastStep = -1;
      } else if (!S.arrived && performance.now() - S.lastRecalc > 1200 && (distToPoly() > 3.5 || (S.poly[0] && !S.poly.some((p) => p.f === S.floor)))) recalc('auto');
      tickNavUi();
    }
    if (composer && cam === persp) composer.render(); else renderer.render(scene, cam);
    // auto graphics: step down when the frame rate stays low
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 2) { const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; S.fps = fps; $('#ex-fps').textContent = `${Math.round(fps)} fps`; const fe = host.querySelector('#ex-fps2'); if (fe) fe.textContent = `${Math.round(fps)} FPS`;
      if (S.auto && W) { if (fps < 28) fpsLowFor++; else fpsLowFor = 0; if (fpsLowFor >= 2 && S.quality > 0) { fpsLowFor = 0; applyQuality((S.quality - 1) as Quality); toast(tx('Graphics lowered for smoother movement', 'सहज चलने के लिए ग्राफ़िक्स कम किए गए'), 'info'); } } }
  }

  // ---------- build (lazy, with progress) ----------
  (async () => {
    try {
      await setProg(0.05);
      mats = makeMaterials(S.quality);
      W = await buildWorld(L, mats, hName, hi ? 'hi' : 'en', (p) => setProg(0.05 + p * 0.85));
      if (disposed) return;
      colByFloor = [W.colliders.filter((c) => c.floor === 0), W.colliders.filter((c) => c.floor === 1)];
      W.groups.forEach((g) => scene.add(g));
      applyQuality(S.quality); setMode('fp'); updateMarker(); updateNavUi(); renderFloors(); updateLiftDisplays();
      renderer.compile(scene, persp);
      await setProg(1);
      host.querySelector('.ex-loading')?.remove();
      $('#ex-helpov').classList.add('show');
      ($('[data-ex="start"]') as HTMLButtonElement).focus();
      raf = requestAnimationFrame(frame);
    } catch (err) {
      console.error(err);
      if (!disposed) { host.innerHTML = floorPlanOnly(opts.hospitalId, opts.dept); }
    }
  })();

  function soundIcon() { return S.muted ? `${icon('speaker', 18)}<span class="ex-mute-x" aria-hidden="true"></span><span class="sr-only">${tx('Sound off', 'आवाज़ बंद')}</span>` : `${icon('speaker', 18)}<span class="sr-only">${tx('Sound on', 'आवाज़ चालू')}</span>`; }

  function hudHtml() {
    const dests = L.destinations.map((d) => { const z = zById.get(d.id) ?? zById.get(nodeById.get(d.node)?.zone ?? ''); return { id: d.id, label: d.id === 'dropoff' ? tx('Drop-off zone (exit)', 'उतरने का स्थान (निकास)') : d.id === 'entrance' ? tx('Main entrance', 'मुख्य प्रवेश') : zn(z) + (d.id === L.target ? ' ★' : ''), f: z?.floor ?? 0 }; });
    return `<div class="ex-root">
      <div class="ex-stage"></div>
      <div class="ex-loading"><img src="${iconUrl}" alt="" width="56"><p>${tx('Building the illustrative hospital…', 'सांकेतिक अस्पताल बन रहा है…')}</p><div class="ex-bar"><i id="ex-progress" style="width:5%"></i></div></div>
      <div class="ex-banner" role="note">${icon('info', 14)} <span class="ex-blong">${esc(tx(`Illustrative virtual model — not the real layout of ${hName}`, `सांकेतिक वर्चुअल मॉडल — ${hName} का असली नक्शा नहीं`))}</span><span class="ex-bshort">${tx('Illustrative model, not the real layout', 'सांकेतिक मॉडल, असली नक्शा नहीं')}</span></div>
      <header class="ex-top">
        <div class="ex-brand"><img src="${iconUrl}" alt="" width="30" height="30"><div><b>${tx('3D Hospital Explorer', '3D अस्पताल एक्सप्लोरर')}</b><small>${esc(hName)}</small></div></div>
        <div class="ex-where" aria-live="polite"><span class="ex-dept" id="ex-zone"></span><span class="ex-floorchip" id="ex-floorchip"></span></div>
        <div class="ex-tools">
          
          <label class="sr-only" for="ex-mode">${tx('Camera view', 'कैमरा दृश्य')}</label>
          <select id="ex-mode" class="ex-sel" data-exc="mode" title="${tx('Camera view (1–6, C)', 'कैमरा दृश्य (1–6, C)')}">${MODES.map((m) => `<option value="${m.id}">${m.key} · ${hi ? m.hi : m.en}</option>`).join('')}</select>
          <label class="sr-only" for="ex-gfx">${tx('Graphics quality', 'ग्राफ़िक्स गुणवत्ता')}</label>
          <select id="ex-gfx" class="ex-sel" data-exc="gfx" title="${tx('Graphics quality', 'ग्राफ़िक्स')}"><option value="auto">${tx('Auto graphics', 'ऑटो ग्राफ़िक्स')}</option><option value="0">${tx('Low', 'कम')}</option><option value="1">${tx('Medium', 'मध्यम')}</option><option value="2">${tx('High', 'उच्च')}</option><option value="3">${tx('Ultra', 'अल्ट्रा')}</option></select><span class="ex-fps2" id="ex-fps2" title="${tx('Frames per second', 'फ़्रेम प्रति सेकंड')}">– FPS</span>
          <button class="ex-ib" data-ex="nav" aria-pressed="false" title="${tx('CarePath navigation (N)', 'केयरपाथ नेविगेशन (N)')}">${icon('route', 18)}<span>${tx('CarePath', 'केयरपाथ')}</span></button>
          <button class="ex-ib" data-ex="tour" title="${tx('Guided tour (T)', 'गाइडेड टूर (T)')}">${icon('play', 18)}<span>${tx('Tour', 'टूर')}</span></button>
          <button class="ex-ib" data-ex="sound" aria-pressed="false" title="${tx('Sound', 'आवाज़')}">${soundIcon()}</button>
          <button class="ex-ib" data-ex="fs" title="${tx('Fullscreen (F)', 'फ़ुलस्क्रीन (F)')}">${icon('grid', 18)}<span class="sr-only">${tx('Fullscreen', 'फ़ुलस्क्रीन')}</span></button>
          <button class="ex-ib" data-ex="help" title="${tx('Controls', 'नियंत्रण')}">${icon('help', 18)}<span class="sr-only">${tx('Controls', 'नियंत्रण')}</span></button>
          <button class="ex-ib ex-exit" data-ex="exit">${icon('x', 18)}<span>${tx('Exit', 'बाहर')}</span></button>
        </div>
      </header>
      <div class="ex-floors" id="ex-floors" role="group" aria-label="${tx('Floor', 'मंज़िल')}"></div>
      <aside class="ex-navp ${S.navOn ? '' : 'collapsed'}" id="ex-navp" aria-label="${tx('CarePath navigation', 'केयरपाथ नेविगेशन')}">
        <div class="ex-navh"><b>${icon('route', 16)} CarePath</b><span class="ex-gfxnote" id="ex-gfxnote"></span><button class="ex-navmore" data-ex="navmore" aria-expanded="false">${tx('Options', 'विकल्प')}</button></div>
        <form class="ex-search" data-exf="search" role="search"><label class="sr-only" for="ex-q">${tx('Search a department', 'विभाग खोजें')}</label>${icon('search', 16)}<input id="ex-q" list="ex-dl" placeholder="${tx('Search department…', 'विभाग खोजें…')}" autocomplete="off"><datalist id="ex-dl">${L.zones.filter((z) => L.destinations.some((d) => d.id === z.id)).map((z) => `<option value="${esc(zn(z))}">`).join('')}</datalist></form>
        <label class="ex-lbl" for="ex-dest">${tx('Destination', 'गंतव्य')}</label>
        <select id="ex-dest" class="ex-sel wide" data-exc="dest"><option value="">${tx('Choose…', 'चुनें…')}</option>${dests.map((d) => `<option value="${d.id}" ${d.id === S.dest ? 'selected' : ''}>${esc(d.label)} · ${d.f ? '1' : 'G'}</option>`).join('')}</select>
        <label class="ex-tg"><input type="checkbox" data-exc="wc" ${S.wheelchair ? 'checked' : ''}> ♿ ${tx('Step-free route (no stairs)', 'बिना सीढ़ी का रास्ता')}</label>
        <label class="ex-tg"><input type="checkbox" data-exc="voice"> ${icon('speaker', 14)} ${tx('Speak directions', 'दिशा बोलकर बताएँ')}</label>
        <div id="ex-navbody"></div>
      </aside>
      <div class="ex-minibox" id="ex-minibox"><canvas id="ex-mini" width="200" height="180" role="img" aria-label="${tx('Mini-map. Click to open the floor plan.', 'मिनी-मैप। फ़्लोर प्लान के लिए क्लिक करें।')}"></canvas><span id="ex-minif"></span><span class="ex-fps" id="ex-fps"></span></div>
      <div class="ex-prompt" id="ex-prompt" hidden aria-live="polite"></div>
      <div class="ex-panel" id="ex-panel" hidden role="dialog" aria-live="polite"></div>
      <div class="ex-tour" id="ex-tour" hidden aria-live="polite"></div>
      <div class="ex-plan" id="ex-plan" hidden><div class="ex-plan-h"><b>${tx('Floor plan', 'फ़्लोर प्लान')} · <span id="ex-planf"></span></b><small>${tx('Illustrative. Tap a room for details.', 'सांकेतिक। जानकारी के लिए कमरे पर टैप करें।')}</small><button class="ex-btn ghost sm" data-ex="plan-close">${icon('x', 14)} ${tx('Back to 3D', '3D पर लौटें')}</button></div><div id="ex-planbody"></div></div>
      <div class="ex-touch" aria-hidden="${isTouch ? 'false' : 'true'}"><div class="ex-joy" aria-label="${tx('Move', 'चलें')}"><i></i></div>
        <button class="ex-ebtn" data-ex="e" disabled>E</button><button class="ex-runbtn" data-ex="run" aria-pressed="false">${tx('Run', 'दौड़ें')}</button></div>
      <div class="ex-fade"></div>
      <div class="ex-helpov" id="ex-helpov"><div class="ex-helpcard">
        <img src="${iconUrl}" alt="" width="44"><h2>${tx('Explore the hospital before you visit', 'जाने से पहले अस्पताल देखें')}</h2>
        <p class="ex-muted">${esc(tx(`This is an illustrative virtual model to help you prepare. It is not the real layout of ${hName}.`, `यह तैयारी में मदद के लिए एक सांकेतिक वर्चुअल मॉडल है। यह ${hName} का असली नक्शा नहीं है।`))}</p>
        <div class="ex-keys">
          <div><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> ${tx('move', 'चलें')}</div>
          <div><kbd>${tx('Mouse', 'माउस')}</kbd> ${tx('look (click to lock)', 'देखें (क्लिक करें)')} · <kbd>Esc</kbd> ${tx('release', 'छोड़ें')}</div>
          <div><kbd>E</kbd> ${tx('interact', 'बात करें / खोलें')} · <kbd>Shift</kbd> ${tx('run', 'दौड़ें')}</div>
          <div><kbd>1</kbd>–<kbd>6</kbd> ${tx('views', 'दृश्य')} · <kbd>N</kbd> CarePath · <kbd>T</kbd> ${tx('tour', 'टूर')} · <kbd>M</kbd> ${tx('mini-map', 'मिनी-मैप')}</div>
          <div class="ex-touchtip">${tx('On touch screens: left stick to move, drag to look, pinch to zoom, E button to interact.', 'टच स्क्रीन पर: बाएँ स्टिक से चलें, खींचकर देखें, पिंच से ज़ूम, E बटन से बात करें।')}</div>
        </div>
        <div class="ex-row center"><button class="ex-btn big" data-ex="start">${icon('play', 18)} ${tx('Start exploring', 'घूमना शुरू करें')}</button><button class="ex-btn ghost big" data-ex="tour">${tx('Take the guided tour', 'गाइडेड टूर लें')}</button></div>
      </div></div>
    </div>`;
  }

  // ---------- cleanup ----------
  return () => {
    disposed = true; cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur);
    window.removeEventListener('pointermove', onPointerMove); window.removeEventListener('pointerup', onPointerUp); window.removeEventListener('pointercancel', onPointerUp);
    document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('pointerlockchange', onLockChange);
    if (document.pointerLockElement) document.exitPointerLock();
    if (document.fullscreenElement === host) void document.exitFullscreen();
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    ro.disconnect(); controls.dispose(); window.removeEventListener('carebot:explorer', onCareBot);
    setupComposer(false); W?.equipment.forEach((e) => e.stop());
    try { hum?.o.stop(); } catch { /* stopped */ }
    try { ambient?.stop(); } catch { /* already stopped */ }
    void ac?.close();
    scene.traverse((o) => {
      const m = o as THREE.Mesh; m.geometry?.dispose?.();
      const mm = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mm) ? mm : mm ? [mm] : []).forEach((x) => { for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose(); x.dispose(); });
    });
    disposePeopleMaterials(); disposeEquipMats();
    envTex.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss();
    host.classList.remove('ex-on');
  };
}
