// Procedural noise: everything rough, bumpy or cloudy in the 3D scenes comes from here. No image files.
import * as THREE from 'three';
import { fbm2 } from '../noise2.js';

export { fbm2 };

export const GLSL_NOISE = /* glsl */ `
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vnoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p*2.03+vec3(7.1,3.7,1.3);a*=.5;}return s;}`;

// Builds a matching normal map and roughness map from one height field
const KINDS = {
  plastic: { cells: 40, oct: 2, bump: 0.9, rough: 0.34, spread: 0.2, scratch: 26 },
  rubber: { cells: 64, oct: 2, bump: 1.8, rough: 0.72, spread: 0.2, scratch: 0 },
  metal: { cells: 6, oct: 3, bump: 0.7, rough: 0.2, spread: 0.24, scratch: 90 },
  ground: { cells: 24, oct: 4, bump: 1.7, rough: 0.9, spread: 0.12, scratch: 0 },
};
const made = new Map();
export function surface(kind, size = 256) {
  const key = kind + size; if (made.has(key)) return made.get(key);
  const k = KINDS[kind], h = new Float32Array(size * size), normal = new Uint8Array(size * size * 4), rough = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = fbm2((x / size) * k.cells, (y / size) * k.cells, k.cells, k.oct, 11);
  let s = 5; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < k.scratch; i++) { let x = rnd() * size, y = rnd() * size; const a = rnd() * 6.28, len = 14 + rnd() * size * 0.3, d = 0.12 + rnd() * 0.22; for (let j = 0; j < len; j++) { const p = ((Math.floor(y) + size) % size) * size + ((Math.floor(x) + size) % size); h[p] -= d * Math.sin((j / len) * Math.PI); x = (x + Math.cos(a) + size) % size; y = (y + Math.sin(a) + size) % size; } }
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4, dx = (at(x - 1, y) - at(x + 1, y)) * k.bump, dy = (at(x, y - 1) - at(x, y + 1)) * k.bump, l = Math.hypot(dx, dy, 1);
    normal[i] = (dx / l) * 127 + 128; normal[i + 1] = (dy / l) * 127 + 128; normal[i + 2] = (1 / l) * 127 + 128; normal[i + 3] = 255;
    const wear = fbm2((x / size) * 5, (y / size) * 5, 5, 4, 40), r = Math.max(0.04, Math.min(1, k.rough + (wear - 0.47) * k.spread * 2 + (0.45 - at(x, y)) * 0.12));
    rough[i] = rough[i + 1] = rough[i + 2] = r * 255; rough[i + 3] = 255;
  }
  const tex = (data) => { const t = new THREE.DataTexture(data, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const out = { normalMap: tex(normal), roughnessMap: tex(rough) }; made.set(key, out); return out;
}
