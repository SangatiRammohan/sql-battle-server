import pg from 'pg';
import { io as connect } from 'socket.io-client';
import { createRunner } from '../src/runner/server.js';
import { createApp } from '../src/api/app.js';
process.env.LOGIN_LIMIT = '1000';
const ADMIN = process.env.TEST_DATABASE_URL || 'postgres://postgres:postgres@127.0.0.1:5432/postgres';

export async function start(opts = {}) {
  const name = 'sqlbattle_test_' + process.pid + '_' + Math.floor(Math.random() * 1e6);
  const admin = new pg.Client(ADMIN); await admin.connect(); await admin.query('CREATE DATABASE ' + name);
  const token = 'test-runner-token-123456', runner = createRunner({ token, size: 2, timeoutMs: 1000 });
  await new Promise((r) => runner.listen(0, '127.0.0.1', r));
  const u = new URL(ADMIN); u.pathname = '/' + name;
  const app = await createApp({ databaseUrl: u.href, jwtSecret: 'x'.repeat(40), runnerToken: token, runnerUrl: `http://127.0.0.1:${runner.address().port}`, appUrl: 'http://127.0.0.1:9/none.apk', battle: { introMs: 0, breakMs: 60, graceMs: 400, ...opts.battle } });
  await new Promise((r) => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const api = async (path, { token: t, body, method } = {}) => {
    const r = await fetch(base + path, { method: method || (body ? 'POST' : 'GET'), headers: { 'content-type': 'application/json', ...(t && { authorization: 'Bearer ' + t }) }, body: body && JSON.stringify(body) });
    return { status: r.status, ...(await r.json().then((d) => (Array.isArray(d) ? { list: d } : d), () => ({}))) };
  };
  const user = async (username) => (await api('/api/auth/signup', { body: { username, password: 'password123' } })).token;
  const socket = async (t) => {
    const s = connect(base, { auth: { token: t }, transports: ['websocket'], forceNew: true, reconnection: false });
    s.log = {}; s.waiters = [];
    s.onAny((e, d) => { s.log[e] = d; s.waiters = s.waiters.filter((w) => !(w.e === e && w.f(d) && (w.r(d), true))); });
    s.until = (e, f = () => true) => new Promise((r, no) => { const t2 = setTimeout(() => no(new Error('no ' + e)), 8000); s.waiters.push({ e, f, r: (d) => { clearTimeout(t2); r(d); } }); });
    s.ask = (e, b = {}) => s.timeout(8000).emitWithAck(e, b);
    await new Promise((r, no) => { s.on('connect', r); s.on('connect_error', no); });
    return s;
  };
  const stop = async () => { await app.close(); await runner.pool.close(); runner.closeAllConnections(); await new Promise((r) => runner.close(r)); await admin.query(`DROP DATABASE ${name} WITH (FORCE)`); await admin.end(); };
  const answer = async (id) => (await app.db.one('SELECT * FROM questions WHERE id = $1', [id]));
  return { api, user, socket, stop, db: app.db, app, answer, base };
}
