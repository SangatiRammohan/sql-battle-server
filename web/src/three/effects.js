// Camera and film effects: object motion blur, glow, colour grade, grain. Also the particles.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';

// Draws how far every object moved on screen since the last frame, then smears the picture along that movement
class MotionBlur extends Pass {
  constructor(scene, camera) {
    super(); this.scene = scene; this.camera = camera; this.amount = 0; this.prevVP = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.fresh = true;
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }); this.vel = rt(); this.wide = rt(); this.wide2 = rt();
    this.mat = new THREE.ShaderMaterial({ uniforms: { prevModel: { value: new THREE.Matrix4() }, prevVP: { value: this.prevVP }, still: { value: 0 } }, vertexShader: 'uniform mat4 prevModel,prevVP;varying vec4 a,b;void main(){a=projectionMatrix*modelViewMatrix*vec4(position,1.);b=prevVP*prevModel*vec4(position,1.);gl_Position=a;}', fragmentShader: 'varying vec4 a,b;void main(){vec2 v=(a.xy/a.w-b.xy/b.w)*.5;float l=length(v);v*=min(1.,.09/max(l,1e-5));gl_FragColor=vec4(v,0.,1.);}', side: THREE.DoubleSide });
    this.grow = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: VERT, fragmentShader: 'uniform sampler2D t;uniform vec2 px;varying vec2 vUv;void main(){vec2 best=vec2(0.);float m=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 v=texture2D(t,vUv+vec2(x,y)*px).xy;float l=dot(v,v);if(l>m){m=l;best=v;}}gl_FragColor=vec4(best,0.,1.);}' }));
    this.blur = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { t: { value: null }, v: { value: null }, own: { value: null }, amount: { value: 1 } }, vertexShader: VERT, fragmentShader: `uniform sampler2D t,v,own;uniform float amount;varying vec2 vUv;float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 d=texture2D(v,vUv).xy*amount;if(dot(d,d)<2e-6){gl_FragColor=texture2D(t,vUv);return;}vec4 s=vec4(0.);float w=0.,j=r(gl_FragCoord.xy)-.5;for(int i=0;i<13;i++){float k=(float(i)+j)/12.-.5;vec2 p=clamp(vUv+d*k,0.,1.);float m=length(texture2D(own,p).xy)*amount;float q=i==6?1.:.25+smoothstep(0.,length(d)*.6,m);s+=texture2D(t,p)*q;w+=q;}gl_FragColor=s/w;}` }));
  }
  setSize(w, h) { const s = 3; for (const r of [this.vel, this.wide, this.wide2]) r.setSize(Math.ceil(w / s), Math.ceil(h / s)); this.grow.material.uniforms.px.value.set((s * 1.4) / w, (s * 1.4) / h); }
  render(renderer, write, read) {
    this.camera.updateMatrixWorld(); this.vp.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); if (this.fresh) this.prevVP.copy(this.vp);
    const hidden = [], old = this.scene.background, u = this.mat.uniforms;
    this.scene.traverse((o) => { if (!o.visible) return; if (o.userData.noBlur || o.isPoints || o.isLine || o.isInstancedMesh) { hidden.push(o); o.visible = false; } else if (o.isMesh) { o.userData.prev ??= o.matrixWorld.clone(); o.onBeforeRender = (_r, _s, _c, _g, m) => { if (m === this.mat) { u.prevModel.value.copy(this.fresh ? o.matrixWorld : o.userData.prev); m.uniformsNeedUpdate = true; } }; } });
    this.scene.background = null; this.scene.overrideMaterial = this.mat; const shadow = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0, 0);
    renderer.setRenderTarget(this.vel); renderer.clear(); renderer.render(this.scene, this.camera);
    this.scene.overrideMaterial = null; this.scene.background = old; renderer.shadowMap.autoUpdate = shadow; renderer.setClearColor(cc, ca); for (const o of hidden) o.visible = true;
    const g = this.grow.material.uniforms; g.t.value = this.vel.texture; renderer.setRenderTarget(this.wide); this.grow.render(renderer); g.t.value = this.wide.texture; renderer.setRenderTarget(this.wide2); this.grow.render(renderer);
    const b = this.blur.material.uniforms; b.t.value = read.texture; b.v.value = this.wide2.texture; b.own.value = this.vel.texture; b.amount.value = this.amount; renderer.setRenderTarget(this.renderToScreen ? null : write); this.blur.render(renderer);
    this.scene.traverse((o) => { if (o.isMesh) (o.userData.prev ??= new THREE.Matrix4()).copy(o.matrixWorld); }); this.prevVP.copy(this.vp); this.fresh = false;
  }
  dispose() { this.vel.dispose(); this.wide.dispose(); this.wide2.dispose(); }
}

const GRADE = { uniforms: { tDiffuse: { value: null }, time: { value: 0 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, exposure: { value: 1 }, sat: { value: 1.2 }, grain: { value: 0.022 }, vignette: { value: 0.22 } }, vertexShader: VERT, fragmentShader: /* glsl */ `
  uniform sampler2D tDiffuse;uniform float time,exposure,sat,grain,vignette;uniform vec3 lift,gain;varying vec2 vUv;
  vec3 film(vec3 x){ // ACES film curve, fitted by Stephen Hill
    x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);
    return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.);}
  void main(){vec2 c=vUv-.5;float r2=dot(c,c);vec3 col=vec3(texture2D(tDiffuse,vUv+c*r2*.006).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-c*r2*.006).b);
   col*=exposure*(1.-vignette*smoothstep(.12,.62,r2));col=film(col*1.35);
   float l=dot(col,vec3(.2126,.7152,.0722));col=mix(vec3(l),col,sat);col=col*gain+lift*(1.-l)*(1.-l); // cool shadows, warm lights
   col=clamp(col,0.,1.);col=mix(1.055*pow(col,vec3(1./2.4))-.055,col*12.92,step(col,vec3(.0031308)));
   float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;gl_FragColor=vec4(col+n*grain*(1.2-l),1.);}` };

export function film(renderer, scene, camera, quality) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality === 'high' ? 4 : 2 }), composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera)); let blur = null, bloom = null;
  if (quality === 'high') { blur = new MotionBlur(scene, camera); blur.enabled = false; composer.addPass(blur); bloom = new UnrealBloomPass(new THREE.Vector2(64, 64), 0.28, 0.6, 1.05); composer.addPass(bloom); }
  const grade = new ShaderPass(GRADE); composer.addPass(grade);
  return { composer, blur, bloom, grade: grade.uniforms, dispose() { composer.dispose(); blur?.dispose(); bloom?.dispose(); target.dispose(); } };
}

// ---- Particles
const POINT = (move) => `attribute vec4 seed;uniform float time,size,born;varying float a;varying vec3 c;uniform vec3 colA,colB;void main(){vec3 p=position;float s=seed.w;${move} c=mix(colA,colB,seed.y);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=size*(.5+seed.z)*projectionMatrix[1][1]/-mv.z;}`;
const SOFT = 'varying float a;varying vec3 c;void main(){float d=length(gl_PointCoord-.5);float g=smoothstep(.5,.0,d);gl_FragColor=vec4(c*g*a,g*a);}';
function points(n, place, move, uniforms) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), seed = new Float32Array(n * 4); for (let i = 0; i < n; i++) { pos.set(place(i), i * 3); for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, born: { value: -99 }, ...uniforms }, vertexShader: POINT(move), fragmentShader: SOFT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}
const col = (c, k = 1) => ({ value: new THREE.Color(c).multiplyScalar(k) });
export const dust = (n, colour = '#fff0c4', k = 0.8) => points(n, () => [(Math.random() - 0.5) * 11, Math.random() * 5, (Math.random() - 0.6) * 7], 'float q=time*(.12+.2*s)+s*40.;p.x+=sin(q*1.3)*.6+time*.05;p.y+=sin(q)*.45;p.z+=cos(q*.8)*.5;p.x=mod(p.x+5.5,11.)-5.5;a=(.35+.65*sin(q*3.+s*9.)*.5+.5)*.5;', { size: { value: 34 }, colA: col(colour, k), colB: col('#ffffff', k) });
export const sparks = (n, a, b, from = [0, 1.35, 0.4]) => points(n, () => from, 'float l=time-born;float life=.45+.75*seed.z;float ang=seed.x*6.2832,up=seed.y*2.-1.;vec3 d=normalize(vec3(cos(ang),up*.8+.3,sin(ang)*.8));p+=d*(3.4*s+1.)*(1.-exp(-l*2.6))/1.5;p.y-=l*l*1.5;a=(l<0.||l>life)?0.:pow(1.-l/life,1.4);', { size: { value: 46 }, colA: col(a, 5), colB: col(b, 5) });
export function rain(n) { const g = new THREE.BufferGeometry(), p = new Float32Array(n * 6), s = new Float32Array(n * 2), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = (Math.random() - 0.5) * 12, z = (Math.random() - 0.6) * 7; p.set([x, 0, z, x, 0, z], i * 6); s[i * 2] = s[i * 2 + 1] = Math.random(); e[i * 2 + 1] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const l = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { time: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: 'attribute float s,e;uniform float time;varying float a;void main(){vec3 p=position;p.y=mod(s*7.-time*(6.+2.*s),7.)+e*.32;p.x+=p.y*.06;a=.1+.25*e;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying float a;void main(){gl_FragColor=vec4(vec3(.8,.9,1.)*a,a);}' })); l.frustumCulled = false; return l; }
export function confetti(n) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.17), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.45 }), n), C = ['#ff5a2c', '#33c24d', '#8b6cf0', '#ff3d92', '#ffc21c', '#2478f0'], o = new THREE.Object3D(), bits = Array.from({ length: n }, () => ({ x: (Math.random() - 0.5) * 7, y: Math.random() * 6, z: (Math.random() - 0.4) * 3.5, v: 0.75 + Math.random() * 0.7, r: Math.random() * 9, w: 2 + Math.random() * 4 }));
  for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(C[i % 6])); m.frustumCulled = false; m.castShadow = false;
  m.userData.tick = (t) => { bits.forEach((b, i) => { o.position.set(b.x + Math.sin(t * b.w * 0.5 + b.r) * 0.3, 5.4 - ((b.y + t * b.v) % 6), b.z); o.rotation.set(t * b.w + b.r, t * b.w * 0.7, b.r); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }; m.userData.tick(0); return m;
}
