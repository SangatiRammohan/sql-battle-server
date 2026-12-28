import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';
import { BANDS, planBot } from '../src/api/battle.js';

test('solo match: rules, clocks and XP', async (t) => {
  let plan = { solveAt: null, wrongAt: [] };
  const s = await start({ battle: { planBot: () => structuredClone(plan) } }); t.after(s.stop);
  const token = await s.user('Ram'), a = await s.socket(token), other = await s.socket(await s.user('Kiran')); t.after(() => { a.close(); other.close(); });
  const right = async () => (await s.answer(a.log.room.question.id)).answer_sql;
  for (const bad of [{ band: 'constructor' }, { mode: 'x' }, { topic: 'space' }]) assert.equal((await a.ask('solo:start', bad)).ok, false);
  assert.equal(s.app.battles.rooms.size, 0);

  for (const [band, xp] of [['easy', 15], ['medium', 20], ['hard', 30]]) {
    assert.equal((await a.ask('solo:start', { band, mode: 'type', topic: 'cricket' })).ok, true);
    const r = a.log.room, over = a.until('match:end');
    assert.equal(r.solo, true); assert.equal(r.players[1].name, 'Computer'); assert.equal(r.players[1].bot, true); assert.equal(r.secondsPerRound, BANDS[band].seconds);
    assert.equal(r.question.topic, 'cricket'); assert.ok(r.question.world >= BANDS[band].from && r.question.world <= BANDS[band].to);
    if (band === 'easy') {
      assert.equal((await a.ask('solo:start', {})).ok, false); assert.equal((await other.ask('room:join', { code: r.code })).ok, false);
      assert.equal((await a.ask('battle:answer', { sql: 'SELECT FROM' })).lostSeconds, 0); assert.equal((await a.ask('battle:answer', { sql: 'SELECT 42' })).lostSeconds, 15);
    }
    for (let n = 1; n <= BANDS[band].wins; n++) { if (a.log.room.round !== n || a.log.room.state !== 'playing') await a.until('room', (x) => x.round === n && x.state === 'playing'); assert.equal((await a.ask('battle:answer', { sql: await right() })).status, 'correct'); }
    const m = await over; assert.equal(m.solo, true); assert.equal(m.players[0].xp, xp); assert.equal(m.winner, m.players[0].id);
  }
  // a solo win is not a battle win, and gives no battle badges
  const me = await s.api('/api/me', { token }); assert.equal(me.xp, 65); assert.equal(me.wins, 0); assert.ok(me.badges.slice(0, 2).every((b) => !b.earned));
  const h = (await s.api('/api/matches', { token })).list; assert.equal(h[0].rival, 'Computer'); assert.equal(h[0].solo, true); assert.equal(h[0].won, true);
  assert.equal((await s.api('/api/leaderboard', { token })).list.length, 1);

  // the computer solves a round, after losing time for a wrong result
  plan = { solveAt: 0.5, wrongAt: [0.1] };
  await a.ask('solo:start', { band: 'medium', mode: 'type' });
  const w = await a.until('room', (x) => x.players[1].wrong === 1); assert.ok(w.players[1].msLeft <= 165000 && w.players[0].msLeft > 175000);
  const end = await a.until('round:end'); assert.equal(end.winner, 0); assert.equal(end.seconds, 0.5);
  const m = await a.until('match:end'); assert.equal(m.winner, 0); assert.equal(m.players[0].xp, 0);
  assert.deepEqual((({ won, draw, them }) => ({ won, draw, them }))((await s.api('/api/matches', { token })).list[0]), { won: false, draw: false, them: 2 });

  // leaving loses, and losing the connection for too long does too
  await a.ask('solo:start', {}); const left = a.until('match:end'); await a.ask('room:leave'); assert.equal((await left).reason, 'left');
  await a.ask('solo:start', {}); a.close(); await new Promise((r) => setTimeout(r, 800));
  assert.equal(s.app.battles.rooms.size, 0); assert.equal((await s.db.one('SELECT count(*) AS n FROM matches WHERE solo')).n, 6);
});

test('when the player runs out of time the round ends at once', async (t) => {
  const plans = [{ solveAt: 115, wrongAt: [] }, { solveAt: null, wrongAt: [] }, { solveAt: 110, wrongAt: [1] }];
  const s = await start({ battle: { speed: 100, planBot: () => structuredClone(plans.shift() ?? { solveAt: 1, wrongAt: [] }) } }); t.after(s.stop);
  const a = await s.socket(await s.user('Ram')); t.after(() => a.close());
  const run = async () => { const end = a.until('round:end'); for (let i = 0; i < 2; i++) await a.ask('battle:answer', { sql: 'SELECT 42' }); return end; }; // 30 seconds lost
  await a.ask('solo:start', { mode: 'type' });
  assert.equal((await run()).winner, 0); // the computer would have solved it
  assert.equal((await a.until('round:end')).winner, null);
  assert.equal((await a.until('round:end')).winner, null); // its own penalty cost it the round
});

test('the computer can be beaten on every difficulty', () => {
  for (const r of Object.values(BANDS)) {
    const all = Array.from({ length: 4000 }, () => planBot(r)), solved = all.filter((p) => p.solveAt !== null);
    assert.ok(Math.abs(solved.length / 4000 - r.bot.solves) < 0.05);
    assert.ok(solved.every((p) => p.solveAt >= r.bot.from && p.solveAt <= r.bot.to && p.wrongAt.every((w) => w > 0 && w < p.solveAt)));
  }
});

test('practice difficulty and the first guide', async (t) => {
  const s = await start(); t.after(s.stop); const token = await s.user('Ram');
  const worlds = async (body) => { const r = await s.api('/api/practice/start', { token, body }); assert.equal(r.status, 201); const ids = (await s.db.one('SELECT question_ids FROM runs WHERE id = $1', [r.runId])).question_ids; return (await s.db.q('SELECT world, topic FROM questions WHERE id = ANY($1)', [ids])); };
  assert.ok((await worlds({ topic: 'mart' })).every((q) => q.world === 1 && q.topic === 'mart'));
  for (const band of ['easy', 'medium', 'hard']) assert.ok((await worlds({ topic: 'mix', band })).every((q) => q.world >= BANDS[band].from && q.world <= BANDS[band].to));
  assert.equal((await s.api('/api/practice/start', { token, body: { band: 'toString' } })).status, 400);
  assert.equal((await s.api('/api/me', { token })).guideDone, false);
  await s.api('/api/guide-done', { token, body: {} });
  assert.equal((await s.api('/api/me', { token })).guideDone, true);
});
