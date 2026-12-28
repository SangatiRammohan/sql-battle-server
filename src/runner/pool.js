// Worker pool. A query that runs too long has its whole worker killed and replaced.
import { Worker } from 'node:worker_threads';

export class Pool {
  constructor({ size = 2, timeoutMs = 2000, maxQueue = 200 } = {}) {
    Object.assign(this, { timeoutMs, maxQueue, queue: [], workers: new Set(), nextId: 1, closed: false });
    for (let i = 0; i < size; i++) this.#spawn();
  }
  #spawn() {
    if (this.closed) return;
    const w = new Worker(new URL('./worker.js', import.meta.url), { env: {}, resourceLimits: { maxOldGenerationSizeMb: 128 } });
    const slot = { w, job: null, ready: false, gone: false };
    this.workers.add(slot);
    const lost = (message) => {
      if (slot.gone) return;
      slot.gone = true;
      this.workers.delete(slot);
      const job = slot.job;
      slot.job = null;
      if (job) { clearTimeout(job.timer); job.resolve(job.jobs.map(() => ({ error: message }))); }
      setTimeout(() => this.#spawn(), slot.ready ? 0 : 500);
    };
    slot.kill = (message) => { lost(message); w.terminate(); };
    w.on('message', (m) => {
      if (m.ready) { slot.ready = true; return this.#next(); }
      if (!slot.job || slot.job.id !== m.id) return;
      clearTimeout(slot.job.timer);
      slot.job.resolve(m.results);
      slot.job = null;
      this.#next();
    });
    w.on('error', () => lost('The query used too much memory.'));
    w.on('exit', () => lost('The query could not finish.'));
  }
  #next() {
    for (const slot of this.workers) {
      if (!this.queue.length) return;
      if (!slot.ready || slot.job) continue;
      const job = this.queue.shift();
      slot.job = job;
      job.timer = setTimeout(() => slot.kill('The query took too long.'), this.timeoutMs);
      slot.w.postMessage({ id: job.id, jobs: job.jobs });
    }
  }
  run(jobs) {
    if (this.queue.length >= this.maxQueue) return Promise.reject(new Error('busy'));
    return new Promise((resolve) => { this.queue.push({ id: this.nextId++, jobs, resolve }); this.#next(); });
  }
  async close() { this.closed = true; await Promise.all([...this.workers].map((s) => { s.gone = true; return s.w.terminate(); })); }
}
