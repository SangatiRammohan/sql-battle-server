import { fbm2 } from './noise2.js';
// A calm paper-like background made from noise. Drawn once, very light, so text stays easy to read.
export function backdrop() {
  try {
    const n = 180, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = fbm2((x / n) * 3, (y / n) * 3, 3, 4, 60), b = fbm2((x / n) * 4, (y / n) * 4, 4, 3, 90), i = (y * n + x) * 4, k = Math.max(-1, Math.min(1, (a - 0.47) * 4.5)), w = Math.max(0, Math.min(1, (b - 0.4) * 3)); d.data[i] = 253 - w * 7 + k * 2; d.data[i + 1] = 241 + k * 5; d.data[i + 2] = 228 + k * 9 + w * 9; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); document.documentElement.style.setProperty('--paper', `url(${c.toDataURL()})`);
  } catch { /* the plain colour stays */ }
}
