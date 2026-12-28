// Small HTTP service around the pool. It has no database access and needs no internet.
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Pool } from './pool.js';

export function createRunner({ token, size, timeoutMs } = {}) {
  if (!token || token.length < 16) throw new Error('RUNNER_TOKEN must be set (16 characters or more)');
  const pool = new Pool({ size, timeoutMs });
  const want = Buffer.from('Bearer ' + token);
  const server = http.createServer(async (req, res) => {
    const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (req.url === '/health') return send(200, { ok: true });
    const got = Buffer.from(req.headers.authorization || '');
    if (got.length !== want.length || !timingSafeEqual(got, want)) return send(401, { error: 'unauthorized' });
    if (req.method !== 'POST' || req.url !== '/run') return send(404, { error: 'not found' });
    try {
      const parts = []; let n = 0;
      for await (const c of req) { n += c.length; if (n > 2_000_000) return send(413, { error: 'too large' }); parts.push(c); }
      const { jobs } = JSON.parse(Buffer.concat(parts));
      if (!Array.isArray(jobs) || !jobs.length || jobs.length > 8) return send(400, { error: 'bad jobs' });
      send(200, { results: await pool.run(jobs) });
    } catch (e) { send(e.message === 'busy' ? 503 : 400, { error: e.message === 'busy' ? 'busy' : 'bad request' }); }
  });
  server.pool = pool;
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await import('dotenv/config');
  const port = Number(process.env.RUNNER_PORT || 4200);
  const s = createRunner({ token: process.env.RUNNER_TOKEN, size: Number(process.env.RUNNER_WORKERS || 2), timeoutMs: Number(process.env.RUNNER_TIMEOUT_MS || 2000) });
  s.listen(port, process.env.RUNNER_HOST || '127.0.0.1', () => console.log('Query runner on port ' + port));
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(0));
}
