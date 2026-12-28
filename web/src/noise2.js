// Tiling 2D noise, shared by the 3D surfaces and the soft page background
const lattice = (n, seed) => { let s = seed >>> 0; return Float32Array.from({ length: n * n }, () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }); };
const tables = new Map();
function tile(x, y, n, seed) { // value noise that repeats after n cells, so textures have no seams
  const key = n + ':' + seed; let t = tables.get(key); if (!t) tables.set(key, (t = lattice(n, seed)));
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = (i) => ((i % n) + n) % n;
  const x0 = a(xi), x1 = a(xi + 1), y0 = a(yi) * n, y1 = a(yi + 1) * n;
  return (t[y0 + x0] * (1 - u) + t[y0 + x1] * u) * (1 - v) + (t[y1 + x0] * (1 - u) + t[y1 + x1] * u) * v;
}
export const fbm2 = (x, y, n = 8, oct = 4, seed = 3) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * tile(x * f, y * f, n * f, seed + i); f *= 2; a *= 0.5; } return s; };

