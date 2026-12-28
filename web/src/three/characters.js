// The live 3D characters. Built from simple shapes with real-looking surfaces, and moved by poses.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { surface } from './noise.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), mats = new Map();
export function mat(color, kind = 'plastic', extra = {}) {
  const key = color + kind + JSON.stringify(extra); if (mats.has(key)) return mats.get(key);
  const s = surface(kind), map = (t, n) => { const c = t.clone(); c.repeat.set(n, n); c.needsUpdate = true; return c; }, n = kind === 'metal' ? 1 : 2;
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 1, metalness: kind === 'metal' ? 1 : 0, normalMap: map(s.normalMap, n), roughnessMap: map(s.roughnessMap, n), normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: kind === 'plastic' ? 0.55 : 0, clearcoatRoughness: 0.18, envMapIntensity: 1, ...extra });
  mats.set(key, m); return m;
}
const mesh = (geo, material, p = [0, 0, 0], s = null) => { const m = new THREE.Mesh(geo, material); m.position.set(...p); if (s) m.scale.set(...s); m.castShadow = m.receiveShadow = true; return m; };
const geos = new Map(), geo = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
const ball = () => geo('ball', () => new THREE.SphereGeometry(1, 32, 24));
const disc = (R, h, r) => geo(`disc${R},${h},${r}`, () => { const p = [new THREE.Vector2(0.001, -h)]; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); p.push(new THREE.Vector2(R - r + Math.cos(a) * r, -h + r + Math.sin(a) * r)); } for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); p.push(new THREE.Vector2(R - r + Math.cos(a) * r, h - r + Math.sin(a) * r)); } p.push(new THREE.Vector2(0.001, h)); return new THREE.LatheGeometry(p, 56); });
const box = (x, y, z, r) => geo(`box${x},${y},${z},${r}`, () => new RoundedBoxGeometry(x * 2, y * 2, z * 2, 5, r));
const rod = () => geo('rod', () => new THREE.CylinderGeometry(1, 1, 1, 18, 1, true));
const between = (m, a, b, r) => { const d = b.clone().sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.scale.set(r, l, r); };

export const starShape = (R = 1, r = 0.51, n = 5) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + (i * Math.PI) / n, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; };
export const solid = (shape, depth, bevel) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -depth / 2); return g; };

export function trophy() {
  const g = new THREE.Group(), gold = mat('#ffb31a', 'metal'), p = [[0.001, 0.32], [0.3, 0.32], [0.31, 0.44], [0.13, 0.55], [0.1, 0.8], [0.14, 0.9], [0.4, 1.02], [0.56, 1.25], [0.61, 1.5], [0.63, 1.64], [0.58, 1.64], [0.55, 1.45], [0.4, 1.12], [0.001, 1]].map((q) => new THREE.Vector2(...q));
  g.add(mesh(new THREE.LatheGeometry(p, 48), gold), mesh(box(0.42, 0.16, 0.36, 0.06), mat('#26315c'), [0, 0.16, 0]));
  for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(0.23, 0.05, 12, 28), gold, [s * 0.66, 1.36, 0]); g.add(h); }
  const st = mesh(solid(starShape(0.24, 0.12), 0.05, 0.02), mat('#ffffff'), [0, 1.3, 0.57]); st.rotation.x = -0.2; g.add(st); return g;
}

const POSES = { // elbow and hand for each arm: [left x is mirrored]
  ready: { el: [1.12, 1.0, 0.25], ha: [0.82, 1.12, 0.72] }, idle: { el: [1.12, 1.02, 0.12], ha: [1.04, 0.72, 0.34] },
  up: { el: [1.18, 1.4, 0.14], ha: [1.3, 1.9, 0.2] }, hold: { el: [1.18, 1.62, 0.12], ha: [0.8, 2.26, 0.12] }, sad: { el: [1.02, 0.95, 0.1], ha: [0.94, 0.56, 0.16] }, back: { el: [1.22, 1.1, -0.2], ha: [1.35, 0.8, -0.45] },
};
const ARMS = { idle: ['idle', 'idle'], wave: ['idle', 'up'], cheer: ['up', 'up'], ready: ['ready', 'ready'], hold: ['hold', 'hold'], sad: ['sad', 'sad'], jump: ['back', 'back'] };

// kind: 'you' (blue), 'rival' (orange), 'bot' (robot)
export class Character extends THREE.Group {
  constructor(kind, { band = kind === 'rival', prize = false } = {}) {
    super(); this.kind = kind; this.body = new THREE.Group(); this.add(this.body); this.eyes = []; this.t0 = Math.random() * 9; this.pose = 'idle'; this.mood = 0; this.air = 0; this.lean = 0; this.squash = 0;
    const bot = kind === 'bot', C = bot ? ['#6d47dd', '#9a77f5', '#3e2a86'] : kind === 'rival' ? ['#ee5522', '#ff7f48', '#a63a12'] : ['#2478f0', '#4b9bff', '#1b4fb0'], b = this.body;
    const dark = mat('#14142a', 'plastic', { clearcoat: 1, clearcoatRoughness: 0.04 }), white = mat('#ffffff', 'rubber'), limb = mat(bot ? C[2] : C[0]);
    if (bot) this.buildBot(b, C, dark); else this.buildDrum(b, C, dark, white, band);
    this.arms = [-1, 1].map((s) => { const a = { s, up: mesh(rod(), limb), low: mesh(rod(), limb), sh: mesh(ball(), limb), elb: mesh(ball(), limb), hand: new THREE.Group(), el: V(...POSES.idle.el), ha: V(...POSES.idle.ha), shoulder: bot ? V(s * 0.54, 0.98, 0.05) : V(s * 0.8, 1.3, 0.08) };
      a.hand.add(mesh(ball(), white, [0, 0, 0], [0.165, 0.17, 0.16]), mesh(ball(), white, [-s * 0.11, 0.08, 0.08], [0.075, 0.085, 0.075]));
      a.fingers = new THREE.Group(); for (let i = -1; i <= 1; i++) { const f = mesh(geo('finger', () => new THREE.CapsuleGeometry(0.058, 0.13, 6, 12)), white, [i * 0.095, 0.19, 0]); f.rotation.z = -i * 0.28; a.fingers.add(f); } a.hand.add(a.fingers);
      b.add(a.up, a.low, a.sh, a.elb, a.hand); a.sh.position.copy(a.shoulder); a.sh.scale.setScalar(0.103); a.elb.scale.setScalar(0.103); return a; });
    this.legs = [-1, 1].map((s) => { const g = new THREE.Group(), x = bot ? 0.3 : 0.37, shoe = mat(bot ? '#ffc21c' : band ? C[2] : '#ee3b31'); const leg = mesh(rod(), mat(C[2]), [0, 0.36, 0], [0.12, 0.34, 0.12]), foot = mesh(geo('foot', () => new THREE.SphereGeometry(1, 28, 16, 0, 6.2832, 0, Math.PI * 0.6)), shoe, [s * 0.03, 0.13, 0.12], [0.235, 0.21, 0.33]), sole = mesh(disc(1, 0.2, 0.15), white, [s * 0.03, 0.05, 0.12], [0.245, 0.24, 0.34]); g.add(leg, foot, sole); g.position.x = s * x; this.add(g); return g; });
    if (prize) { this.prize = trophy(); this.prize.scale.setScalar(0.72); this.prize.position.y = 2.1; b.add(this.prize); }
  }
  buildDrum(b, C, dark, white, band) {
    b.add(mesh(disc(0.74, 0.72, 0.05), mat(C[2], 'rubber'), [0, 1.25, 0]), mesh(disc(0.82, 0.215, 0.12), mat(C[0]), [0, 0.67, 0]), mesh(disc(0.84, 0.385, 0.15), mat(C[1]), [0, 1.27, 0]), mesh(disc(0.82, 0.215, 0.12), mat(C[0]), [0, 1.87, 0]), mesh(disc(0.62, 0.03, 0.028), mat(C[1]), [0, 2.09, 0]));
    ['#53e05a', '#ffd23a', '#ffffff'].forEach((c, i) => { const a = -0.62 + 0.17 * i; b.add(mesh(ball(), mat(c, 'plastic', { emissive: c, emissiveIntensity: 0.9 }), [Math.sin(a) * 0.815, 0.67, Math.cos(a) * 0.815], [0.045, 0.045, 0.045])); });
    const pink = mat('#ff7f98', 'rubber');
    for (const s of [-1, 1]) {
      const e = new THREE.Group(), a = 0.35 * s; e.position.set(Math.sin(a) * 0.838, 1.33, Math.cos(a) * 0.838); e.rotation.y = a; const glint = mat('#ffffff', 'plastic', { emissive: '#ffffff', emissiveIntensity: 0.6 });
      e.add(mesh(ball(), dark, [0, 0, 0], [0.135, 0.18, 0.05]), mesh(ball(), glint, [-0.045, 0.07, 0.042], [0.046, 0.054, 0.018]), mesh(ball(), glint, [0.045, -0.075, 0.038], [0.024, 0.026, 0.014])); this.eyes.push(e); b.add(e);
      const c = mesh(ball(), pink, [Math.sin(0.62 * s) * 0.838, 1.1, Math.cos(0.62 * s) * 0.838], [0.1, 0.062, 0.02]); c.rotation.y = 0.62 * s; b.add(c);
      const w = new THREE.Group(); w.position.set(Math.sin(a) * 0.85, 1.58, Math.cos(a) * 0.85); w.rotation.y = a; const l = mesh(geo('brow', () => new THREE.CapsuleGeometry(0.034, 0.22, 6, 12)), dark); l.rotation.z = Math.PI / 2; w.add(l); (this.brows ??= []).push(w); b.add(w);
    }
    const half = geo('half', () => new THREE.SphereGeometry(1, 28, 14, 0, 6.2832, Math.PI / 2, Math.PI / 2)), m = new THREE.Group(); m.position.set(0, 1.155, 0.832);
    m.add(mesh(half, mat('#7d1d33', 'rubber', { side: THREE.DoubleSide }), [0, 0, 0], [0.14, 0.16, 0.035]), mesh(ball(), pink, [0, -0.095, 0.012], [0.078, 0.048, 0.03])); this.smile = m;
    const f = mesh(geo('frown', () => new THREE.TorusGeometry(0.1, 0.022, 10, 20, Math.PI * 0.8)), dark, [0, 1.0, 0.838]); f.rotation.z = Math.PI * 0.1; f.visible = false; this.frown = f; b.add(m, f);
    if (band) { const y = mat('#ffc21c', 'rubber'); const r = mesh(disc(0.865, 0.1, 0.04), y, [0, 1.88, 0]); r.rotation.z = 0.05; b.add(r, mesh(ball(), y, [0.9, 1.9, 0.12], [0.11, 0.11, 0.11])); this.tails = [-0.5, 0.35].map((z) => { const g = new THREE.Group(); g.position.set(0.9, 1.9, 0.12); g.add(mesh(ball(), y, [0.27, 0, 0], [0.27, 0.095, 0.035])); g.userData.z = z; b.add(g); return g; }); }
  }
  buildBot(b, C, dark) {
    const glow = mat('#5ff5e4', 'plastic', { emissive: '#4df0de', emissiveIntensity: 1.35 }), screen = mat('#1a2148', 'plastic', { clearcoat: 1, clearcoatRoughness: 0.05 });
    b.add(mesh(box(0.56, 0.4, 0.42, 0.18), mat(C[1]), [0, 0.82, 0]), mesh(box(0.36, 0.24, 0.08, 0.06), screen, [0, 0.82, 0.38]), mesh(disc(0.24, 0.08, 0.03), mat(C[2], 'rubber'), [0, 1.24, 0]), mesh(box(0.88, 0.5, 0.56, 0.24), mat(C[0]), [0, 1.72, 0]), mesh(box(0.7, 0.35, 0.1, 0.09), screen, [0, 1.7, 0.5]));
    ['#53e05a', '#ffc21c', '#2fd6c4'].forEach((c, i) => b.add(mesh(box(0.06, 0.08 + 0.06 * i, 0.02, 0.015), mat(c, 'plastic', { emissive: c, emissiveIntensity: 0.8 }), [-0.2 + 0.2 * i, 0.74 + 0.06 * i, 0.47])));
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.29, 1.785, 0.605); e.add(mesh(geo('boteye', () => new THREE.CapsuleGeometry(0.085, 0.13, 8, 16)), glow, [0, 0, 0], [1, 1, 0.3])); this.eyes.push(e); b.add(e); const ear = mesh(disc(0.24, 0.09, 0.05), mat(C[2]), [s * 0.92, 1.72, 0]); ear.rotation.z = Math.PI / 2; b.add(ear); }
    const arc = geo('botsmile', () => new THREE.TorusGeometry(0.15, 0.03, 10, 24, Math.PI * 0.8)); this.smile = new THREE.Group(); this.smile.position.set(0, 1.63, 0.605); const a = mesh(arc, glow, [0, 0, 0], [1, 1, 0.4]); a.rotation.z = Math.PI * 1.1; this.smile.add(a);
    this.frown = mesh(arc, glow, [0, 1.47, 0.605], [0.8, 0.8, 0.4]); this.frown.rotation.z = Math.PI * 0.1; this.frown.visible = false; b.add(this.smile, this.frown, mesh(rod(), mat(C[2]), [0, 2.35, 0], [0.036, 0.3, 0.036])); this.bulb = mesh(ball(), mat('#ffc21c', 'plastic', { emissive: '#ffb000', emissiveIntensity: 1.2 }), [0, 2.58, 0], [0.13, 0.13, 0.13]); b.add(this.bulb);
  }
  set(pose, mood = pose === 'sad' ? -1 : pose === 'ready' ? 1 : 0) { this.pose = pose; this.mood = mood; }
  update(t, dt) {
    const p = t + this.t0, k = 1 - Math.exp(-dt * 11), names = ARMS[this.pose] ?? ARMS.idle, cheer = this.pose === 'cheer', wave = this.pose === 'wave', hold = this.pose === 'hold', sad = this.mood < 0;
    const hop = cheer ? Math.abs(Math.sin(p * 5.2)) * 0.2 : 0, breathe = Math.sin(p * 2.3) * 0.012;
    this.legs.forEach((g, i) => { g.position.y = hop + this.air; g.rotation.x = this.air > 0.05 ? (i ? 0.5 : -0.35) : 0; });
    const sq = this.squash + (cheer ? (0.5 - Math.abs(Math.sin(p * 5.2))) * 0.07 : 0);
    this.body.position.y = hop + this.air + (sad ? -0.05 : 0); this.body.scale.set(1 + sq * 0.6 - breathe * 0.5, 1 - sq + breathe, 1 + sq * 0.6 - breathe * 0.5);
    this.body.rotation.set((sad ? 0.16 : 0) + (this.pose === 'ready' ? 0.03 : 0), Math.sin(p * 0.9) * 0.05, this.lean + Math.sin(p * (cheer ? 5.2 : 1.25)) * (cheer ? 0.06 : 0.022));
    for (const a of this.arms) {
      const q = POSES[names[a.s > 0 ? 1 : 0]], bot = this.kind === 'bot', w = (v, y, z) => V(a.s * v[0] * (bot ? 0.9 : 1), v[1] - (bot && v[1] < 1.3 ? 0.18 : 0) + y, v[2] + z), punch = this.pose === 'ready' ? Math.sin(p * 4 + (a.s > 0 ? 0 : 2.4)) * 0.05 : 0, el = w(q.el, 0, 0), ha = w(q.ha, 0, punch);
      if (wave && a.s > 0) { const r = Math.sin(p * 7.5) * 0.3; ha.x += r * 0.55; ha.y -= Math.abs(r) * 0.12; }
      if (cheer) ha.x += Math.sin(p * 10.4 + a.s) * 0.07;
      a.el.lerp(el, k); a.ha.lerp(ha, k); between(a.up, a.shoulder, a.el, 0.1); between(a.low, a.el, a.ha, 0.1); a.elb.position.copy(a.el); a.hand.position.copy(a.ha); a.hand.rotation.z = -a.s * 0.12 + (wave && a.s > 0 ? Math.sin(p * 7.5) * 0.35 : 0);
      a.fingers.scale.setScalar(THREE.MathUtils.lerp(a.fingers.scale.x, (cheer || (wave && a.s > 0)) ? 1 : 0.001, k)); a.fingers.visible = a.fingers.scale.x > 0.05;
    }
    const cyc = p % 3.7, blink = cyc < 0.16 ? Math.abs(cyc - 0.08) / 0.08 : 1; for (const e of this.eyes) e.scale.y = Math.max(0.08, blink * (sad ? 0.72 : 1));
    this.smile.visible = !sad; this.frown.visible = sad; this.smile.scale.setScalar(cheer || hold ? 1.18 : 1);
    this.brows?.forEach((w, i) => { const s = i ? 1 : -1; w.visible = this.mood !== 0; w.rotation.z = s * (sad ? -0.34 : 0.38); w.position.y = sad ? 1.6 : 1.585; });
    this.tails?.forEach((g, i) => { g.rotation.z = g.userData.z + Math.sin(p * 4 + i) * 0.13; g.rotation.y = Math.sin(p * 3 + i * 2) * 0.3; });
    if (this.prize) this.prize.rotation.y = Math.sin(p * 1.4) * 0.16;
  }
}

// Rank badges. Same order as the course: Bronze ... Legend
const RANK = [['#b5662f', '#e59a5f'], ['#8d99ab', '#d5dce6'], ['#d99400', '#ffc93a'], ['#6e8fa8', '#b9d8e8'], ['#0b8a56', '#3ed08f', '#2fe39a'], ['#b81538', '#f0567a', '#ff4d6d'], ['#1c49b8', '#5b8df5', '#3d7bff'], ['#2c97c8', '#9be6fa', '#bdf3ff'], ['#5a26b8', '#9b6bf2', '#ff7ac8'], ['#1d2750', '#45549a', '#ff5a4d']];
export function shield(i) {
  const g = new THREE.Group(), [a, b, gem] = RANK[i] ?? RANK[0], m1 = mat(a, 'metal'), m2 = mat(b, 'metal'), gold = mat('#ffc21c', 'metal'), pts = [-0.78, 0.62, -0.4, 0.72, 0, 0.9, 0.4, 0.72, 0.78, 0.62, 0.74, -0.1, 0.5, -0.62, 0, -0.98, -0.5, -0.62, -0.74, -0.1];
  const sh = (k) => { const s = new THREE.Shape(); for (let j = 0; j < 10; j++) s[j ? 'lineTo' : 'moveTo'](pts[2 * j] * k, pts[2 * j + 1] * k); s.closePath(); return s; };
  g.add(mesh(solid(sh(1), 0.2, 0.08), m1), mesh(solid(sh(0.8), 0.14, 0.04), m2, [0, 0, 0.12]));
  const star = (x, y, r) => g.add(mesh(solid(starShape(r, r * 0.5), 0.08, 0.025), mat('#ffffff', 'plastic', { emissive: '#ffffff', emissiveIntensity: 0.25 }), [x, y, 0.27]));
  if (i < 3) { const n = i + 1, r = n === 1 ? 0.36 : n === 2 ? 0.24 : 0.2; for (let k = 0; k < n; k++) star((k - (n - 1) / 2) * (n === 3 ? 0.37 : 0.46), n === 3 ? (k === 1 ? 0.18 : -0.08) : 0.04, r); } else if (i === 3) star(0, 0.04, 0.44);
  else if (i < 8) { const c = mesh(new THREE.OctahedronGeometry(0.36, 0), new THREE.MeshPhysicalMaterial({ color: gem, roughness: 0.04, metalness: 0.1, clearcoat: 1, emissive: gem, emissiveIntensity: 0.55, flatShading: true }), [0, 0.04, 0.24], [1, 1.12, 0.62]); c.rotation.y = 0.3; g.userData.gem = c; g.add(c); }
  else { const s = new THREE.Shape(); [-0.46, 0.28, -0.23, 0.02, 0, 0.42, 0.23, 0.02, 0.46, 0.28, 0.38, -0.32, -0.38, -0.32].forEach((v, j, all) => { if (j % 2 === 0) s[j ? 'lineTo' : 'moveTo'](v, all[j + 1]); }); s.closePath(); g.add(mesh(solid(s, 0.1, 0.03), i === 9 ? gold : mat('#ffffff'), [0, 0.02, 0.27])); for (let k = -1; k <= 1; k++) g.add(mesh(ball(), mat(gem, 'plastic', { emissive: gem, emissiveIntensity: 1.4 }), [k * 0.46, (k ? 0.33 : 0.47) + 0.02, 0.27], [0.075, 0.075, 0.075])); }
  g.userData.wings = []; if (i >= 4) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 0.68, 0.3, -0.1); for (let k = 0; k < 3; k++) { const f = mesh(ball(), m2, [0, 0, 0], [0.46 - 0.06 * k, 0.13, 0.07]), h = new THREE.Group(); f.position.x = s * (0.42 - 0.05 * k); h.position.y = 0.12 - 0.32 * k; h.rotation.z = s * (0.55 - 0.28 * k); h.add(f); w.add(h); } w.userData.s = s; g.userData.wings.push(w); g.add(w); }
  if (i >= 7) for (let k = 0; k < 5; k++) { const q = Math.PI / 2 + (k - 2) * 0.42, c = mesh(new THREE.ConeGeometry(0.11, 0.42 + (k === 2 ? 0.12 : 0), 16), gold, [Math.cos(q) * 1.0, Math.sin(q) * 1.0, -0.06]); c.rotation.z = q - Math.PI / 2; g.add(c); }
  return g;
}
