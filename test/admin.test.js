import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';
import { migrate } from '../src/api/db.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('admin dashboard', async (t) => {
  const s = await start({ battle: { planBot: () => ({ solveAt: null, wrongAt: [] }) } }); t.after(s.stop);
  const { api } = s, boss = await s.user('Boss'), ram = await s.user('Ram'), kiran = await s.user('Kiran');
  for (const p of ['overview', 'players', 'players.csv', 'players/1', 'battles', 'learning']) { assert.equal((await api('/api/admin/' + p, { token: ram })).status, 403); assert.equal((await api('/api/admin/' + p)).status, 401); }
  for (const p of ['players/1/block', 'players/1/reset-password']) assert.equal((await api('/api/admin/' + p, { token: ram, body: {} })).status, 403);
  await s.db.q(`UPDATE users SET is_admin = TRUE WHERE username = 'Boss'`);
  const admin = (p, body) => api('/api/admin/' + p, { token: boss, body });

  // play one level, a solo match and a battle
  await api('/api/me', { token: ram });
  let run = await api('/api/levels/1/start', { token: ram, body: {} });
  await api(`/api/runs/${run.runId}/answer`, { token: ram, body: { sql: 'SELECT 42' } });
  for (let i = 0; i < 15; i++) await api(`/api/runs/${run.runId}/answer`, { token: ram, body: { sql: (await s.answer((await s.db.one('SELECT question_ids[pos + 1] AS q FROM runs WHERE id = $1', [run.runId])).q)).answer_sql } });
  const a = await s.socket(ram), b = await s.socket(kiran); t.after(() => { a.close(); b.close(); });
  await a.ask('solo:start', { band: 'hard' });
  let live = (await admin('battles')).live; assert.equal(live.length, 1); assert.equal(live[0].solo, true); assert.equal((await admin('overview')).playing, 1);
  await a.ask('room:leave');
  const { code } = await a.ask('room:create', { band: 'medium', mode: 'type' }); await b.ask('room:join', { code }); await a.ask('battle:start');
  await a.ask('battle:answer', { sql: (await s.answer(a.log.room.question.id)).answer_sql }); await b.ask('room:leave'); await wait(150);

  const o = await admin('overview');
  assert.deepEqual([o.players, o.new_today, o.active_today, o.levels, o.battles, o.solos, o.playing], [3, 3, 2, 1, 1, 1, 0]);
  assert.equal(o.online, 2, 'the admin page itself does not count as playing');
  assert.equal(o.days.length, 30); assert.deepEqual([o.days[29].signups, o.days[29].levels, o.days[29].matches, o.days[29].active], [3, 1, 2, 1]); assert.equal(o.queries_today, 17);

  const list = await admin('players?sort=xp'); assert.equal(list.total, 3); assert.equal(list.rows[0].username, 'Ram'); assert.ok(!JSON.stringify(list).includes('password'));
  assert.equal((await admin('players?q=KIR')).rows.length, 1); assert.equal((await admin('players?sort=constructor&page=-3')).rows.length, 3); assert.equal((await admin('players?show=online')).total, 2);
  const id = list.rows[0].id, p = await admin('players/' + id);
  assert.equal(p.progress[0].level, 1); assert.equal(p.matches.length, 2); assert.equal(p.match_count, 2); assert.equal(p.totals.wrong, 1); assert.ok(p.queries[0].skill); assert.ok(!('password_hash' in p));
  assert.equal((await admin('players/99999')).status, 404); assert.equal((await admin('players/x')).status, 404);
  const m = (await admin('battles?kind=battle')).rows; assert.equal(m.length, 1); assert.equal(m[0].name2, 'Kiran'); assert.equal(m[0].rounds.length, 1); assert.ok(!('answer' in m[0].rounds[0]));
  const csv = await (await fetch(s.base + '/api/admin/players.csv', { headers: { authorization: 'Bearer ' + boss } })).text(); assert.equal(csv.trim().split('\r\n').length, 4); assert.match(csv, /^username,level/);

  // learning: a level that was started two days ago and never finished
  await s.db.q(`INSERT INTO runs (user_id, kind, level, question_ids, pos, created_at) SELECT id, 'level', 1, '{1}', 6, now() - interval '2 days' FROM users WHERE username = 'Boss'`);
  await s.db.q(`INSERT INTO attempts (user_id, pattern, place, sql, result) SELECT 1, '31.1', 'level', 'x', CASE WHEN g < 4 THEN 'wrong' ELSE 'correct' END FROM generate_series(1, 5) g`);
  await s.db.q(`UPDATE attempts SET created_at = now() - interval '2 days' WHERE user_id = 1`);
  const l = await admin('learning'); assert.deepEqual([l.stops[0].level, l.stops[0].stopped, l.stops[0].question, l.stops[0].finished], [1, 1, 7, 1]); assert.equal(l.skills[0].pattern, '31.1'); assert.equal(l.skills[0].wrong, 3);

  // block and unblock
  const gone = new Promise((r) => a.on('disconnect', r)); assert.equal((await admin(`players/${id}/block`, {})).ok, true); await gone;
  assert.equal((await api('/api/me', { token: ram })).status, 401); await assert.rejects(s.socket(ram));
  const login = (password) => api('/api/auth/login', { body: { username: 'ram', password } });
  assert.match((await login('password123')).error, /blocked/); assert.equal((await login('wrong-password')).status, 401);
  assert.equal((await api('/api/leaderboard?scope=all', { token: kiran })).list.length, 2);
  await admin(`players/${id}/unblock`, {}); assert.equal((await api('/api/me', { token: ram })).status, 200);
  assert.equal((await admin('players/1/block', {})).status, 400); assert.equal((await admin('players/1/reset-password', {})).status, 400); // admins are safe here

  // temporary password: old login ends, and the player must choose a new one before playing
  const { password } = await admin(`players/${id}/reset-password`, {}); assert.match(password, /^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
  assert.equal((await api('/api/me', { token: ram })).status, 401); assert.equal((await login('password123')).status, 401);
  const temp = (await login(password)).token; assert.equal((await api('/api/me', { token: temp })).newPassword, true);
  assert.equal((await api('/api/worlds', { token: temp })).status, 403); await assert.rejects(s.socket(temp));
  const set = (pw, tk = temp) => api('/api/auth/new-password', { token: tk, body: { password: pw } });
  assert.equal((await set(password)).status, 400); assert.equal((await set('short')).status, 400);
  const fresh = (await set('my-new-password')).token; assert.equal((await api('/api/worlds', { token: fresh })).status, 200); assert.equal((await set('another-password', fresh)).status, 409);
  assert.equal((await api('/api/me', { token: temp })).status, 401); assert.ok((await login('my-new-password')).token);
  const again = (await admin(`players/${id}/reset-password`, {})).password; await s.db.q(`UPDATE users SET temp_until = now() - interval '1 minute' WHERE id = $1`, [id]); assert.match((await login(again)).error, /expired/);
  const log = (await admin('overview')).log; assert.deepEqual(log.map((x) => x.type), ['reset', 'reset', 'unblock', 'block', 'csv']); assert.equal(log[0].data.name, 'Ram'); assert.equal(log[0].admin, 'Boss'); assert.ok(!JSON.stringify(log).includes(again));

  // location: only with permission, only the city, and the player can take it back
  const post = (body) => api('/api/location', { token: kiran, body });
  assert.equal((await post({ lat: 'x', lon: 1 })).status, 400); assert.equal((await post({ lat: 0, lon: -30 })).status, 400);
  assert.equal((await post({ lat: 17.43, lon: 78.44 })).city, 'Hyderabad');
  assert.ok(!JSON.stringify(await s.db.one(`SELECT * FROM users WHERE username = 'Kiran'`)).includes('17.4'));
  const o2 = await admin('overview'); assert.deepEqual(o2.cities, [{ city: 'Hyderabad', region: 'Telangana', country: 'India', players: 1 }]); assert.equal(o2.located, 1);
  assert.equal((await admin('players?q=hydera')).rows[0].username, 'Kiran'); assert.equal((await admin('players?sort=place')).rows[0].username, 'Kiran');
  assert.ok(!JSON.stringify(await api('/api/leaderboard?scope=all', { token: kiran })).includes('Hyderabad'), 'players never see each other\'s city');
  assert.equal((await api('/api/location', { token: kiran, method: 'DELETE' })).ok, true); const mine = await api('/api/me', { token: kiran }); assert.equal(mine.city, null); assert.equal(mine.locationAnswer, 'no');
  assert.equal((await api('/api/app')).url, null);

  await api('/api/auth/account', { token: kiran, method: 'DELETE', body: { password: 'password123' } });
  assert.equal((await admin('battles?kind=battle')).rows[0].name2, 'Deleted player');

  // version 0.4 had a big activity list: it goes away, and admin actions stay
  const n = log.length;
  await s.db.q(`CREATE TABLE activity (id BIGINT GENERATED ALWAYS AS IDENTITY, user_id BIGINT, type TEXT, data JSONB, created_at TIMESTAMPTZ DEFAULT now())`);
  await s.db.q(`INSERT INTO activity (user_id, type, data) VALUES (1, 'login', '{}'), (1, 'admin_block', '{"name":"Old"}')`);
  await migrate(s.db); await migrate(s.db);
  assert.equal((await s.db.one(`SELECT to_regclass('public.activity') AS t`)).t, null);
  const kept = (await admin('overview')).log; assert.equal(kept.length, n + 1); assert.deepEqual([kept[0].type, kept[0].data.name], ['block', 'Old']);
});
