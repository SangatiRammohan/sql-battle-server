import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';

test('live battles', async (t) => {
  const s = await start(); t.after(s.stop);
  const [ta, tb, tc] = [await s.user('Ram'), await s.user('Kiran'), await s.user('Meena')];
  await assert.rejects(s.socket('bad'));
  let a = await s.socket(ta), b = await s.socket(tb); const c = await s.socket(tc);
  t.after(() => { a.close(); b.close(); c.close(); });
  const begin = async (mode = 'type', band = 'medium') => {
    const { code } = await a.ask('room:create', { band, mode });
    assert.match(code, /^[A-Z2-9]{4}$/);
    assert.equal((await b.ask('room:join', { code: code.toLowerCase() })).ok, true);
    return code;
  };
  const right = async () => (await s.answer(a.log.room.question.id)).answer_sql;

  assert.equal((await a.ask('room:create', { band: 'constructor' })).ok, false);
  const code = await begin();
  assert.equal((await c.ask('room:join', { code })).ok, false);
  assert.equal((await b.ask('battle:start')).ok, false);
  const ready = b.until('room', (r) => r.state === 'playing');
  assert.equal((await a.ask('battle:start')).ok, true);
  const st = await ready;
  assert.equal(st.secondsPerRound, 180); assert.equal(st.winsNeeded, 2);
  assert.ok(st.question.world >= 16 && st.question.world <= 30); assert.ok(!('answer_sql' in st.question) && !('expected' in st.question));

  assert.equal((await b.ask('battle:answer', { sql: 'SELECT FROM' })).lostSeconds, 0); // syntax error is free
  const hit = b.until('room', (r) => r.players[1].wrong === 1);
  assert.equal((await b.ask('battle:answer', { sql: 'SELECT 42' })).lostSeconds, 15);
  const r = await hit;
  assert.ok(r.players[1].msLeft <= 165000 && r.players[0].msLeft > 170000);
  assert.equal((await b.ask('battle:answer', { picks: [0] })).ok, false); // typing battle

  // both send the right answer together: only one wins the round
  const sql = await right(), end = a.until('round:end'), two = a.until('room', (x) => x.round === 2 && x.state === 'playing');
  const res = await Promise.all([a.ask('battle:answer', { sql }), b.ask('battle:answer', { sql })]);
  assert.deepEqual(res.map((x) => x.status).sort(), ['correct', 'late']);
  const first = (await end).winner; assert.ok(first);
  const r2 = await two; assert.equal(r2.players.reduce((n, p) => n + p.score, 0), 1);

  // losing the connection for a moment keeps the seat
  b.close(); await a.until('room', (x) => !x.players[1].online);
  b = await s.socket(tb); assert.equal((b.log.room ?? await b.until('room')).round, 2);

  const winner = first === r2.players[0].id ? a : b, over = a.until('match:end');
  await winner.ask('battle:answer', { sql: await right() });
  const m = await over; assert.equal(m.winner, first); assert.equal(m.players.find((p) => p.id === first).xp, 200); assert.equal(m.rounds.length, 2); assert.ok(m.rounds[0].answer);
  const wtoken = first === r2.players[0].id ? ta : tb;
  const me = await s.api('/api/me', { token: wtoken }); assert.equal(me.xp, 200); assert.equal(me.wins, 1); assert.equal(me.badges[0].earned, true); assert.equal(me.badges[1].earned, true);
  assert.equal((await s.api('/api/matches', { token: ta })).list[0].rival, 'Kiran');
  assert.equal((await s.api('/api/leaderboard', { token: ta })).list.length, 2);
  assert.equal((await s.api('/api/leaderboard?scope=all', { token: ta })).list.length, 2, 'nobody can get the full list');

  // leaving loses the match
  await begin('tap', 'easy'); await a.ask('battle:start');
  assert.equal((await a.ask('battle:answer', { sql: 'SELECT 1' })).ok, false); // tap battle
  const left = a.until('match:end'); b.close();
  assert.equal((await left).reason, 'left'); assert.equal((await s.db.one('SELECT count(*) AS n FROM matches')).n, 2);
  assert.equal(s.app.battles.rooms.size, 0);
});

test('a round ends when both clocks run out', async (t) => {
  const s = await start({ battle: { speed: 400 } }); t.after(s.stop); // 120 seconds pass in 0.3
  const a = await s.socket(await s.user('Ram')), b = await s.socket(await s.user('Kiran')); t.after(() => { a.close(); b.close(); });
  const { code } = await a.ask('room:create', { band: 'easy', mode: 'type' }); await b.ask('room:join', { code });
  const end = a.until('round:end'), done = a.until('match:end'); await a.ask('battle:start');
  assert.equal((await end).winner, null);
  const m = await done; assert.equal(m.reason, 'draw'); assert.equal(m.rounds.length, 9);
});
