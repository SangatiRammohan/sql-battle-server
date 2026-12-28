import { Worker } from 'node:worker_threads';
export function createGenerator() {
  let w = null, next = 1, closed = false;
  const waiting = new Map();
  const start = () => {
    w = new Worker(new URL('../questions/gen-worker.js', import.meta.url));
    w.on('message', ({ id, result, error }) => { const p = waiting.get(id); waiting.delete(id); if (p) { if (error) p.no(new Error(error)); else p.ok(result); } });
    w.on('error', (e) => console.error('Question maker stopped:', e.message));
    w.on('exit', () => { for (const p of waiting.values()) p.no(new Error('Question maker stopped')); waiting.clear(); if (!closed) setTimeout(start, 500); });
  };
  start();
  const ask = (kind, data) => new Promise((ok, no) => { const id = next++; waiting.set(id, { ok, no }); w.postMessage({ id, kind, data }); });
  return { level: (d) => ask('level', d), plan: (d) => ask('plan', d), lesson: (level) => ask('lesson', { level }), close: () => { closed = true; return w.terminate(); } };
}
