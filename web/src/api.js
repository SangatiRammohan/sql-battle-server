const BASE = import.meta.env.VITE_API_URL ?? '';
let token = null;
try { token = localStorage.getItem('token'); } catch { /* storage is off, so the login lasts until the page closes */ }
export const getToken = () => token;
export function setToken(t) { token = t; try { if (t) localStorage.setItem('token', t); else localStorage.removeItem('token'); } catch { /* storage is off */ } }
export const listeners = new Set(); // called when the login is no longer valid

export async function api(path, body, method) {
  let r;
  try {
    r = await fetch(BASE + '/api' + path, { method: method ?? (body ? 'POST' : 'GET'), headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) });
  } catch { throw new Error('No connection. Check your internet and try again.'); }
  const d = await r.json().catch(() => ({}));
  if (r.ok) return d;
  if (r.status === 401 && token && !path.startsWith('/auth/')) { setToken(null); listeners.forEach((f) => f()); }
  throw Object.assign(new Error(d.error || 'The server is not answering. Try again.'), { status: r.status });
}
export const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const save = (k, v) => { try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is off */ } };
export { BASE };
