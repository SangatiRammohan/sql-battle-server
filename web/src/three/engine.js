// One 3D engine for the whole app. A screen mounts a scene into a box, and the same canvas moves from screen to screen.
import * as THREE from 'three';
import { GLSL_NOISE, fbm2, surface } from './noise.js';
import { Character, mat, shield } from './characters.js';
import { confetti, dust, film, rain, sparks } from './effects.js';

const LOOK = { // sky colours, sun, light and film colour for each mood
  day: { top: '#2f86ee', mid: '#86c3ff', low: '#fff0d8', sun: '#fff0d0', dir: [-0.55, 0.62, 0.62], power: 3.3, cloud: 0.4, ground: ['#5fc04f', '#92d86c'], exposure: 0.9, lift: [0, 0.008, 0.028], gain: [1.03, 1.0, 0.97], fill: 0.7 },
  gold: { top: '#3f76df', mid: '#ffb98a', low: '#ffe6a8', sun: '#ffd28a', dir: [-0.7, 0.42, 0.6], power: 3.7, cloud: 0.42, ground: ['#7fc04e', '#c4d765'], exposure: 0.95, lift: [0.008, 0.0, 0.03], gain: [1.03, 1.0, 0.97], fill: 0.95 },
  arena: { top: '#18226b', mid: '#6b48c4', low: '#ff9a6a', sun: '#ffd0a6', dir: [-0.35, 0.72, 0.7], power: 3.2, cloud: 0.42, ground: ['#3b4a8a', '#5a55a8'], exposure: 1.0, lift: [0.004, 0.004, 0.045], gain: [1.05, 0.99, 0.98], fill: 0.72 },
  rain: { top: '#5b7299', mid: '#93a9c6', low: '#cfd9e6', sun: '#dfe8f5', dir: [-0.3, 0.85, 0.45], power: 1.5, cloud: 0.85, ground: ['#6f9b7d', '#8fb093'], exposure: 0.86, lift: [0, 0.01, 0.035], gain: [0.96, 1.0, 1.05], fill: 0.9 },
  night: { top: '#0c1236', mid: '#2a2f78', low: '#6a4fc0', sun: '#fff0d2', dir: [-0.5, 0.6, 0.75], power: 3.4, cloud: 0.35, ground: null, light: 'gold', exposure: 1.0, lift: [0, 0, 0.03], gain: [1.03, 1, 0.98], fill: 1.5 },
};
const lin = (c) => new THREE.Color(c), v3 = (a) => new THREE.Vector3(...a);
function skyMaterial(L, forLight) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: !forLight, uniforms: { top: { value: lin(L.top) }, mid: { value: lin(L.mid) }, low: { value: lin(L.low) }, sun: { value: lin(L.sun) }, dir: { value: v3(L.dir).normalize() }, cloud: { value: L.cloud }, time: { value: 0 }, power: { value: forLight ? 26 : 5 } },
    vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 top,mid,low,sun,dir;uniform float cloud,time,power;${GLSL_NOISE}
    void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(low,mid,smoothstep(0.,.22,h));c=mix(c,top,smoothstep(.12,.75,h));float s=max(dot(v,dir),0.);c+=sun*(pow(s,900.)*power*3.+pow(s,60.)*power*.12+pow(s,8.)*.18);
     vec2 q=v.xz/(v.y+.18);float n=fbm(vec3(q*1.15+time*.012,time*.02)),m=fbm(vec3(q*1.15+dir.xz*.16+time*.012,time*.02));float k=smoothstep(1.-cloud*.95,1.-cloud*.95+.24,n+.18)*smoothstep(-.02,.16,v.y);vec3 lit=mix(mid*.75+.2,vec3(1.)*1.02+sun*.25,clamp(.55+(n-m)*4.,0.,1.));c=mix(c,lit,k*.88);
     if(v.y<0.)c=mix(low,low*.55,smoothstep(0.,-.5,v.y));gl_FragColor=vec4(c,1.);}` });
}

// Each scene builds its actors and moves them. "p" are the values from the screen, "s" is this scene's own state.
const ground = (L) => {
  const g = new THREE.PlaneGeometry(80, 66, 130, 110); g.rotateX(-Math.PI / 2); const pos = g.attributes.position, c = new Float32Array(pos.count * 3), a = lin(L.ground[0]), b = lin(L.ground[1]), k = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i) - 6, r = Math.hypot(x, (z + 1) * 1.1), hill = THREE.MathUtils.smoothstep(r, 4.2, 15) * THREE.MathUtils.smoothstep(-z, -1, 6), n = fbm2(x * 0.11 + 40, z * 0.11 + 40, 64, 4, 9); pos.setZ(i, z); pos.setY(i, hill * (n * 7.4 - 2.2)); k.copy(a).lerp(b, THREE.MathUtils.clamp(fbm2(x * 0.32 + 30, z * 0.32 + 30, 64, 3, 21) * 1.7 - 0.35, 0, 1)); c.set([k.r, k.g, k.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const s = surface('ground'), t = (x) => { const y = x.clone(); y.repeat.set(26, 21); y.needsUpdate = true; return y; };
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, normalMap: t(s.normalMap), roughnessMap: t(s.roughnessMap), roughness: 1 })); m.receiveShadow = true; m.userData.noBlur = true; return m;
};
const trees = (list) => list.map(([x, y, z, k, c]) => { const g = new THREE.Group(), leaf = mat(c, 'rubber'); const part = (r, p) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), leaf); b.position.set(...p); b.castShadow = b.receiveShadow = true; return b; }; const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.8, 12), mat('#9a6238', 'rubber')); trunk.position.y = 0.4; trunk.castShadow = true; g.add(trunk, part(0.55, [0, 1.15, 0]), part(0.4, [0.34, 0.95, 0.1]), part(0.36, [-0.3, 1.0, 0.18])); g.position.set(x, y, z); g.scale.setScalar(k); g.userData.k = k; return g; });
const stand = (r, c, y = 0) => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.06, 0.3, 64), mat(c)); b.position.y = y - 0.15; b.receiveShadow = b.castShadow = true; const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 12, 72), mat('#ffc21c', 'metal')); rim.rotation.x = Math.PI / 2; rim.position.y = y; rim.castShadow = true; g.add(b, rim); return g; };
const easeOut = (x) => 1 - (1 - x) ** 3, clamp01 = (x) => Math.max(0, Math.min(1, x));
const poseFor = { wave: 'wave', cheer: 'cheer', sad: 'sad', ready: 'ready', idle: 'idle' };

const SCENES = {
  home: { mood: 'day', box: [4.7, 3.3], look: [-0.95, 1.36], fps: 30, build(s, p) { s.you = new Character(p.who ?? 'you'); s.you.position.x = p.x ?? -0.12; s.you.rotation.y = -0.22; s.add(s.you, dust(70), ...trees([[2.9, 0.1, -5, 1.25, '#6cc55a'], [5.2, 0.3, -7, 1.9, '#4eae52'], [-9.5, 0.8, -15, 1.7, '#74c95f']])); },
    tick(s, t, dt, p) { s.you.set(p.pose ?? (t % 9 < 3.4 ? 'wave' : 'idle')); s.you.update(t, dt); } },
  // Lobby: both sides on a stand. The second one jumps in when a player joins.
  lobby: { stand: true, mood: 'arena', box: [5.4, 3.5], look: [0, 1.28], fps: 30, build(s, p) { s.a = new Character('you', { band: true }); s.a.position.x = -1.4; s.a.rotation.y = 0.34; s.b = null; s.add(stand(3.1, '#4d5fae'), s.a, dust(90, '#ffb58a')); s.flash = sparks(120, '#ffd27a', '#ff7a3d', [1.4, 0.2, 0]); s.add(s.flash); this.side(s, p, true); },
    side(s, p, first) { const want = p.rival ?? null; if (s.was === want) return; if (s.b) s.remove(s.b); s.b = want ? new Character(want, { band: true }) : null; if (s.b) { s.b.position.x = 1.4; s.b.rotation.y = -0.34; s.add(s.b); } s.join = first ? -9 : s.now; s.landed = !!first; s.was = want; },
    tick(s, t, dt, p) { s.now = t; this.side(s, p); s.a.set('ready'); s.a.update(t, dt); if (s.b) { const k = clamp01((t - s.join) / 0.55); s.b.air = (1 - k) * (1 - k) * 3.6; s.b.squash = k >= 1 ? Math.max(0, 0.22 - (t - s.join - 0.55) * 0.9) : -0.08; if (k >= 1 && !s.landed) { s.landed = true; s.flash.material.uniforms.born.value = t; } s.b.set(k < 1 ? 'jump' : 'ready', 1); s.b.update(t, dt); s.fast = k < 1; } } },
  // The VS moment before the clocks start: both leap in, clash, and the camera shakes
  vs: { stand: true, mood: 'arena', box: [5.6, 4.2], look: [0, 1.5], fps: 60, build(s, p) { s.a = new Character('you', { band: true }); s.b = new Character(p.rival ?? 'rival', { band: true }); s.hit = sparks(260, '#ffd46b', '#ff6a2c', [0, 1.35, 0.5]); s.hit2 = sparks(160, '#7cc4ff', '#ffffff', [0, 1.35, 0.5]); s.add(stand(3.4, '#4d5fae'), s.a, s.b, s.hit, s.hit2, dust(110, '#ffb58a')); s.lamp = new THREE.PointLight('#ffb060', 0, 9); s.lamp.position.set(0, 1.6, 1.4); s.add(s.lamp); },
    tick(s, t, dt) { const HIT = 0.95; [[s.a, -1], [s.b, 1]].forEach(([c, d]) => { const k = clamp01((t - 0.18) / (HIT - 0.18)), e = k * k * (3 - 2 * k), back = easeOut(clamp01((t - HIT) / 0.5)); c.position.x = d * (5.4 - 4.5 * e + 0.55 * back); c.air = Math.sin(Math.PI * k) * 1.35 + (t > HIT ? Math.sin(Math.PI * clamp01((t - HIT) / 0.42)) * 0.35 : 0); c.rotation.y = -d * (0.9 - 0.45 * back); c.lean = t < HIT ? d * 0.42 * Math.sin(Math.PI * Math.min(1, k * 1.1)) : -d * 0.16 * (1 - back); c.squash = t > HIT + 0.42 ? Math.max(0, 0.18 - (t - HIT - 0.42) * 0.7) : t < HIT ? -0.07 : 0; c.set(t < HIT ? 'jump' : 'ready', 1); c.update(t, dt); });
      if (t >= HIT && !s.boom) { s.boom = true; s.hit.material.uniforms.born.value = s.hit2.material.uniforms.born.value = t; } const f = Math.max(0, 1 - (t - HIT) / 0.55); s.lamp.intensity = t >= HIT ? f * f * 26 : 0; s.shake = t >= HIT ? f * f * 0.13 : 0; s.zoom = 1.12 - 0.12 * easeOut(clamp01(t / 1.6)); s.fast = t < 1.6; } },
  win: { stand: true, mood: 'gold', box: [4.5, 4.4], look: [0, 1.78], fps: 60, build(s, p) { s.you = new Character('you', { band: false, prize: p.prize !== false }); s.pieces = confetti(p.few ? 60 : 130); s.pop = sparks(200, '#ffe28a', '#ff7ac0', [0, 1.6, 0.3]); s.add(stand(1.75, '#2f6fe0'), s.you, s.pieces, s.pop, dust(70), ...trees([[-5, 0.1, -5.5, 1.5, '#7dbb4c'], [4.8, 0.2, -6, 1.8, '#92c455']])); },
    tick(s, t, dt, p) { const k = clamp01(t / 0.5); s.you.air = (1 - k) * (1 - k) * 3.8; s.you.squash = k >= 1 ? Math.max(0, 0.24 - (t - 0.5) * 0.9) : -0.08; if (k >= 1 && !s.boom) { s.boom = true; s.pop.material.uniforms.born.value = t; } s.you.set(k < 1 ? (p.prize !== false ? 'hold' : 'jump') : p.prize !== false ? 'hold' : 'cheer', 0); s.you.rotation.y = Math.sin(t * 0.7) * 0.22; s.you.update(t, dt); s.pieces.userData.tick(t); s.fast = t < 0.7; } },
  lose: { mood: 'rain', box: [4.4, 3.5], look: [0, 1.25], fps: 30, build(s, p) { s.you = new Character('you'); s.you.position.x = p.rival ? -0.95 : 0; s.you.rotation.y = 0.2; s.add(s.you, rain(260), ...trees([[-5, 0.1, -5.5, 1.5, '#5e9468'], [4.6, 0.2, -6, 1.7, '#689c70']])); if (p.rival) { s.b = new Character(p.rival, { band: true }); s.b.position.set(1.25, 0, -0.7); s.b.rotation.y = -0.3; s.add(s.b); } },
    tick(s, t, dt, p) { s.you.set(p.draw ? 'idle' : 'sad'); s.you.update(t, dt); if (s.b) { s.b.set(p.draw ? 'wave' : 'cheer'); s.b.update(t, dt); } } },
  badge: { mood: 'night', box: [3.7, 3.5], look: [0, 1.5], fps: 60, build(s, p) { s.badge = shield(p.rank ?? 0); s.badge.position.y = 1.5; s.badge.scale.setScalar(1.18); s.pop = sparks(260, '#ffe28a', '#ffffff', [0, 1.5, 0.2]); s.pieces = confetti(70); s.add(s.badge, s.pop, dust(160, '#c9b8ff', 1.3), s.pieces); s.lamp = new THREE.PointLight('#ffd9a0', 22, 9); s.lamp.position.set(0, 1.5, -1.6); s.add(s.lamp); },
    tick(s, t) { const k = clamp01(t / 1.15), e = easeOut(k); s.badge.rotation.y = (1 - e) * Math.PI * 5 + Math.sin(t * 1.1) * 0.38 * k; s.badge.position.y = 1.5 + (1 - e) * 2.4 + Math.sin(t * 1.6) * 0.05; if (k >= 1 && !s.boom) { s.boom = true; s.pop.material.uniforms.born.value = t; } s.badge.userData.wings.forEach((w) => { w.rotation.y = w.userData.s * Math.sin(t * 2.4) * 0.22; }); s.pieces.userData.tick(t); s.fast = t < 1.2; } },
};

let renderer, canvas, envs, now = null;
export function supported() { try { const c = document.createElement('canvas'), gl = c.getContext('webgl2'); if (!gl) return null; const x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; gl.getExtension('WEBGL_lose_context')?.loseContext(); return { slow: /swiftshader|llvmpipe|software|basic render/i.test(name) }; } catch { return null; } }
function boot() {
  canvas = document.createElement('canvas'); canvas.className = 'gl'; canvas.setAttribute('aria-hidden', 'true');
  renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance', antialias: false, stencil: false }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap; renderer.toneMapping = THREE.NoToneMapping; envs = new Map();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); const f = now?.fail; stop(); renderer = null; f?.(); });
}
function lightFrom(mood, L) { // the generated HDR sky becomes the light and the reflections
  if (!envs.has(mood)) { const s = new THREE.Scene(), g = new THREE.PMREMGenerator(renderer), m = skyMaterial(L, true); s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 48, 32), m)); envs.set(mood, g.fromScene(s, 0.012, 0.1, 50).texture); g.dispose(); m.dispose(); } return envs.get(mood);
}
function stop() { if (!now) return; cancelAnimationFrame(now.raf); now.watch.disconnect(); now.size.disconnect(); now.fx.dispose(); now.scene.traverse((o) => { if (o.isPoints || o.isLine || o.userData.noBlur || o.isInstancedMesh) { o.geometry.dispose(); o.material.dispose(); } }); now.sun.shadow.map?.dispose(); canvas.remove(); now = null; }

// Puts a scene into "box". Returns { set, stop }. onReady runs after the first picture, onSlow when the phone cannot keep up.
export function mount(box, name, props, { quality, auto, still, onReady, onSlow }) {
  stop(); if (!renderer) boot();
  const def = SCENES[name], L = LOOK[props.mood ?? def.mood], scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 90), high = quality === 'high'; let p = props;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), skyMaterial(L)); sky.userData.noBlur = true; sky.renderOrder = -1; scene.add(sky); scene.environment = L.light ? lightFrom(L.light, LOOK[L.light]) : lightFrom(props.mood ?? def.mood, L); scene.environmentIntensity = L.fill; scene.fog = new THREE.Fog(lin(L.low).lerp(lin(L.mid), 0.35), 20, 60);
  const sun = new THREE.DirectionalLight(L.sun, L.power); sun.position.copy(v3(L.dir).normalize().multiplyScalar(12)); sun.castShadow = true; sun.shadow.mapSize.setScalar(high ? 2048 : 1024); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -4, near: 2, far: 26 }); sun.shadow.radius = 5; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; sun.shadow.intensity = 0.8; scene.add(sun);
  const rimL = new THREE.DirectionalLight(name === 'vs' || name === 'lobby' ? '#6aa8ff' : '#bcd9ff', 1.1); rimL.position.set(5, 3, -5); scene.add(rimL); if (L.ground) { const g = ground(L); g.position.y = def.stand ? -0.27 : 0; scene.add(g); }
  const s = new THREE.Group(); Object.assign(s, { shake: 0, zoom: 1, fast: false }); scene.add(s); def.build(s, p); if (!high) s.traverse((o) => { if (o.material?.clearcoat) o.material.clearcoat = 0.3; });
  const fx = film(renderer, scene, camera, quality), G = fx.grade; G.exposure.value = L.exposure; G.lift.value.set(...L.lift); G.gain.value.set(...L.gain); if (!high) G.grain.value = 0.014;
  const run = { scene, fx, sun, raf: 0, visible: true, fail: onSlow }; now = run; box.prepend(canvas);
  const fit = () => { const w = Math.max(1, box.clientWidth), h = Math.max(1, box.clientHeight), dpr = Math.min(devicePixelRatio || 1, high ? 2 : 1.3); renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); fx.composer.setPixelRatio(dpr); fx.composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); if (fx.blur) fx.blur.fresh = true; };
  const place = (t) => { const b = p.box ?? def.box, look = p.look ?? def.look, k = Math.tan((camera.fov * Math.PI) / 360), d = Math.max(b[1] / 2 / k, b[0] / 2 / (k * camera.aspect)) * s.zoom, sway = still ? 0 : 1; const wide = Math.max(0, d * k * camera.aspect * 2 - b[0]), x = look[0] * (1 + (p.x === undefined && name === 'home' ? wide * 0.28 : 0));
    scene.fog.near = d + 3; scene.fog.far = d + 44; camera.position.set(x + Math.sin(t * 0.32) * 0.16 * sway + (Math.sin(t * 91) * s.shake), look[1] + 0.42 + Math.sin(t * 0.41) * 0.05 * sway + Math.cos(t * 83) * s.shake, d); camera.lookAt(x, look[1], 0); camera.rotateZ(Math.sin(t * 77) * s.shake * 0.12); };
  let t = 0, last = 0, ready = false, count = 0, sum = 0; const idle = 1000 / def.fps;
  const draw = (dt) => { def.tick(s, t, dt, p); sky.material.uniforms.time.value = t + 20; s.traverse((o) => { const u = o.material?.uniforms?.time; if (u) u.value = t; }); G.time.value = t; place(t); if (fx.blur) { fx.blur.enabled = s.fast; if (!s.fast) fx.blur.fresh = true; fx.blur.amount = Math.min(2.2, 1 / Math.max(dt, 0.008) / 60); } fx.composer.render(dt); if (!ready) { ready = true; onReady?.(); } };
  const loop = (at) => { run.raf = requestAnimationFrame(loop); if (!run.visible || document.hidden) { last = 0; return; } const gap = last ? at - last : 16; if (last && !s.fast && gap < idle * 0.8) return; last = at; const dt = Math.min(0.05, gap / 1000); t += dt; draw(dt);
    if (auto && t > 1 && gap < 400) { sum += gap; if (++count === 40) { const slow = sum / 40 > Math.max(idle, 16.7) * 1.75; count = sum = 0; if (slow) onSlow?.(); } } };
  run.watch = new IntersectionObserver(([e]) => { run.visible = e.isIntersecting; }); run.watch.observe(box); run.size = new ResizeObserver(() => { fit(); if (still) draw(0.016); }); run.size.observe(box); fit();
  if (still) { for (let i = 0; i < 90; i++) { t += 1 / 60; def.tick(s, t, 1 / 60, p); } draw(1 / 60); } else run.raf = requestAnimationFrame(loop);
  canvas.stage = { step(to) { cancelAnimationFrame(run.raf); while (t < to - 1e-6) { const dt = Math.min(1 / 60, to - t); t += dt; if (t < to - 0.05) def.tick(s, t, dt, p); else draw(dt); } } }; // for tests
  return { set: (n) => { p = n; if (still) draw(0.016); }, stop: () => { if (now === run) stop(); } };
}
