import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';
import { splitTiles } from '../src/questions/tiles.js';
import { migrate, cleanUp } from '../src/api/db.js';

test('accounts, lessons, levels, ranks and admin', async (t) => {
  const s = await start(); t.after(s.stop);
  const { api } = s;
  assert.equal((await api('/health')).ok, true);
  assert.equal((await api('/api/me')).status, 401);
  assert.equal((await api('/api/auth/signup', { body: { username: 'a', password: 'password123' } })).status, 400);
  const ram = await s.user('Ram'), other = await s.user('Kiran'), third = await s.user('Meena');
  assert.equal((await api('/api/auth/signup', { body: { username: 'ram', password: 'password123' } })).status, 409);
  assert.equal((await api('/api/auth/login', { body: { username: 'ram', password: 'wrong-pass' } })).status, 401);
  assert.ok((await api('/api/auth/login', { body: { username: 'RAM', password: 'password123' } })).token);

  const w = await api('/api/worlds', { token: ram });
  assert.equal(w.worlds.length, 50); assert.equal(w.worlds[1].locked, true); assert.equal(w.worlds[5].rank, 'Silver');
  assert.equal((await api('/api/worlds/5', { token: ram })).levels[9].rank, 'Bronze');
  assert.equal((await api('/api/levels/2/start', { token: ram, body: {} })).status, 403);
  assert.equal((await api('/api/levels/2/lesson', { token: ram })).status, 403);
  assert.equal((await api('/api/levels/1/lesson', { token: ram })).cards.length, 3);

  const play = async (token, run, body) => api(`/api/runs/${run.runId}/answer`, { token, body });
  const right = async (q) => (await s.answer(q.id)).answer_sql;
  const run = await api('/api/levels/1/start', { token: ram, body: {} });
  assert.equal(run.total, 15); assert.ok(run.question.expected && !('answer_sql' in run.question) && !('hidden' in run.question));
  assert.equal((await play(ram, run, { sql: 'SELECT FROM' })).status, 'error');
  assert.equal((await play(ram, run, { sql: 'SELECT 1' })).status, 'wrong');
  const q1 = await s.answer(run.question.id);
  const cheat = await play(ram, run, { sql: `SELECT * FROM (VALUES ${q1.expected.rows.map((r) => '(' + r.map((v) => (typeof v === 'number' ? v : `'${v}'`)).join(',') + ')').join(',')})` });
  assert.equal(cheat.status, 'wrong'); assert.match(cheat.note, /other data/);
  assert.equal((await play(other, run, { sql: 'SELECT 1' })).status, 404);
  let last;
  for (let i = 0; i < 15; i++) {
    const again = await api('/api/levels/1/start', { token: ram, body: {} }); // carries on where it stopped
    assert.equal(again.number, i + 1); assert.equal(again.runId, run.runId);
    const q = await s.answer(again.question.id);
    if (i === 1) assert.ok((await api(`/api/runs/${run.runId}/hint`, { token: ram, body: {} })).hint);
    if (i === 2) assert.equal((await api(`/api/runs/${run.runId}/show-answer`, { token: ram, body: {} })).answer, q.answer_sql);
    let body = { sql: q.answer_sql, number: i + 1 };
    if (i % 2) { const left = q.tiles.map((x, k) => [x, k]); body = { number: i + 1, picks: splitTiles(q.answer_sql).map((x) => left.splice(left.findIndex((y) => y[0] === x), 1)[0][1]) }; }
    last = await play(ram, run, body);
    assert.equal(last.status, 'correct', JSON.stringify([q.answer_sql, last]));
    assert.equal(last.xp, i === 1 ? 5 : i === 2 ? 0 : 10);
  }
  assert.equal(last.done, true); assert.equal(last.stars, 2); assert.equal(last.unlockedLevel, 2); assert.equal(last.streak, 1); assert.equal(last.newRank, undefined);
  const me = await api('/api/me', { token: ram });
  assert.equal(me.xp, 135); assert.equal(me.level, 2); assert.equal(me.ranks.length, 10); assert.equal(me.ranks[0].earned, false);
  const replay = await api('/api/levels/1/start', { token: ram, body: {} });
  assert.notEqual(replay.question.id, run.question.id); // new questions
  assert.equal((await play(ram, replay, { sql: await right(replay.question) })).xp, 2);

  // two correct answers at the same moment count once
  const r2 = await api('/api/levels/2/start', { token: ram, body: {} }), a2 = await right(r2.question);
  assert.deepEqual((await Promise.all([1, 2].map(() => play(ram, r2, { sql: a2, number: 1 })))).map((x) => x.status).sort(), [409, 'correct'].sort());

  // the skip test opens levels but gives no badge. Beating the boss does.
  const skip = await api('/api/skip-test/start', { token: other, body: {} });
  assert.equal(skip.total, 20); assert.equal(skip.question.expected, undefined);
  for (let i = 0, q = skip.question, r; i < 20; i++) { r = await play(other, skip, { sql: await right(q) }); assert.equal(r.status, 'correct', JSON.stringify(r)); q = r.next?.question; if (i === 19) assert.equal(r.unlockedLevel, 501); }
  assert.equal((await api('/api/me', { token: other })).ranks.filter((x) => x.earned).length, 0);
  let boss = await api('/api/levels/50/start', { token: other, body: {} }), q = boss.question, r;
  for (let i = 0; i < 15; i++) { r = await play(other, boss, { sql: await right(q) }); assert.equal(r.status, 'correct', JSON.stringify(r)); q = r.next?.question; }
  assert.equal(r.newRank, 'Bronze'); assert.equal(r.stars, 3);
  assert.equal((await api('/api/me', { token: other })).ranks[0].earned, true);
  boss = await api('/api/levels/501/start', { token: other, body: {} });
  assert.equal((await play(other, boss, { sql: await right(boss.question) })).status, 'correct');
  const s2 = await api('/api/skip-test/start', { token: third, body: {} });
  assert.equal((await play(third, s2, { sql: 'SELECT 1' })).unlockedLevel, 1);
  const pr = await api('/api/practice/start', { token: other, body: { topic: 'cricket' } }); assert.equal(pr.total, 10); assert.equal(pr.question.topic, 'cricket');

  // reports: three players turn a skill off
  assert.equal((await api(`/api/questions/${run.question.id}/report`, { token: other, body: { reason: 'x' } })).status, 404);
  for (const token of [ram, other, third]) { const x = await api('/api/levels/1/start', { token, body: { restart: true } }); assert.equal((await api(`/api/questions/${x.question.id}/report`, { token, body: { reason: 'Unclear' } })).status, 201); }
  assert.equal((await s.db.one('SELECT pattern FROM patterns_off')).pattern, '1.1');
  assert.equal((await api('/api/admin/stats', { token: ram })).status, 403);
  await s.db.q(`UPDATE users SET is_admin = TRUE WHERE username = 'Ram'`);
  assert.equal((await api('/api/admin/reports', { token: ram })).list.length, 3);
  assert.ok((await api('/api/admin/skills?world=1', { token: ram })).skills[0].off);
  assert.equal((await api('/api/admin/skills/1.1/on', { token: ram, body: {} })).ok, true);
  assert.equal((await api('/api/admin/stats', { token: ram })).reports, 0);
  assert.equal((await api('/api/admin/skills/99.1/off', { token: ram, body: {} })).status, 404);

  // old questions are removed, but not the ones still in use
  await s.db.q(`UPDATE questions SET created_at = now() - interval '20 days'`); await s.db.q(`UPDATE reports SET created_at = now() - interval '20 days'`);
  await cleanUp(s.db);
  const open = (await s.db.one('SELECT sum(cardinality(question_ids)) AS n FROM runs WHERE NOT done')).n;
  assert.equal((await s.db.one('SELECT count(*) AS n FROM questions')).n, Number(open));
  assert.equal((await api('/api/levels/2/start', { token: ram, body: {} })).number, 2);
  await migrate(s.db); assert.equal((await api('/api/me', { token: ram })).level, 2); // restarting changes nothing
  await s.db.q('CREATE TABLE level_questions (x INT)'); await migrate(s.db); // moving from the first version keeps accounts
  assert.equal((await api('/api/me', { token: ram })).level, 1);

  assert.equal((await api('/api/auth/account', { token: other, method: 'DELETE', body: { password: 'nope-nope' } })).status, 403);
  assert.equal((await api('/api/auth/account', { token: other, method: 'DELETE', body: { password: 'password123' } })).deleted, true);
  assert.equal((await api('/api/me', { token: other })).status, 401);
  await api('/api/auth/logout-everywhere', { token: ram, body: {} });
  assert.equal((await api('/api/me', { token: ram })).status, 401);
});
