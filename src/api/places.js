// Turns a rough position into a city name. Works offline, so a player's position is never sent to another company.
import { readFileSync } from 'node:fs';
let data;
const load = () => (data ??= JSON.parse(readFileSync(new URL('./cities.json', import.meta.url), 'utf8')));
const country = new Intl.DisplayNames(['en'], { type: 'region' });

export function nearestCity(lat, lon) {
  if (typeof lat !== 'number' || typeof lon !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return null;
  const { cities, regions } = load(), k = Math.cos((lat * Math.PI) / 180);
  let best = null, score = Infinity;
  for (const c of cities) {
    const y = (c[1] / 100 - lat) * 111.2; if (y > 150 || y < -150) continue;
    let dx = Math.abs(c[2] / 100 - lon); if (dx > 180) dx = 360 - dx;
    const km = Math.hypot(y, dx * k * 111.2); if (km > 150) continue;
    const s = km - (c[4] - 40) * 1.4; // a big city close by is a better name than a small suburb next door
    if (s < score) { score = s; best = c; }
  }
  if (!best) return null;
  const [code, region] = regions[best[3]];
  const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');
  return { city: plain(best[0]), region: plain(region), country: country.of(code) ?? code };
}
