import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('random player battles', async (t) => {
  const s = await start({ battle: { wideMs: 1500 } }); t.after(s.stop);
  const names = ['Ram', 'Kiran', 'Meena', 'Dev'], tok = {}, k = {};
  for (const n of names) { tok[n] = await s.user(n); k[n] = await s.socket(tok[n]); }
  t.after(() => names.forEach((n) => k[n].close()));
  const { Ram, Kiran, Meena, Dev } = k, waiting = () => s.app.battles.waiting().map((x) => x.name), find = (x, band = 'easy', mode = 'type') => x.ask('random:find', { band, mode }), rival = (x) => x.log.room.players.find((p) => p.name !== names.find((n) => k[n] === x)).name;
  const id = async (n) => (await s.db.one('SELECT id FROM users WHERE username = $1', [n])).id;
  const win = async (x) => { const end = x.until('match:end'); for (let n = 1; n <= x.log.room.winsNeeded; n++) { if (x.log.room.round !== n || x.log.room.state !== 'playing') await x.until('room', (r) => r.round === n && r.state === 'playing'); const q = await s.answer(x.log.room.question.id); await x.ask('battle:answer', { sql: q.answer_sql }); } return end; };

  assert.equal((await find(Ram, 'toString')).ok, false); assert.equal((await find(Ram, 'easy', 'x')).ok, false); assert.deepEqual(waiting(), []);
  // stopping, starting something else and losing the connection all end the search
  await find(Ram); assert.deepEqual(waiting(), ['Ram']); await find(Ram, 'hard'); assert.equal(waiting().length, 1); await Ram.ask('random:stop'); assert.deepEqual(waiting(), []);
  await find(Ram); await Ram.ask('room:create', {}); assert.deepEqual(waiting(), []); assert.equal((await find(Ram)).ok, false); await Ram.ask('room:leave');
  const gone = await s.socket(tok.Dev); await gone.ask('random:find', {}); Dev.close(); await wait(100); assert.deepEqual(waiting(), ['Dev'], 'another tab is still open'); gone.close(); await wait(100); assert.deepEqual(waiting(), []); k.Dev = await s.socket(tok.Dev);

  // closest level first
  await s.db.q(`UPDATE users SET unlocked_level = CASE username WHEN 'Ram' THEN 40 WHEN 'Kiran' THEN 200 WHEN 'Meena' THEN 45 ELSE 41 END`);
  await find(Kiran, 'medium'); await find(Meena); await find(k.Dev, 'hard');
  const met = Ram.until('room', (r) => r.state === 'playing'); await find(Ram); await met;
  assert.equal(rival(Ram), 'Meena'); assert.equal(Ram.log.room.random, true); assert.deepEqual(waiting().sort(), ['Dev', 'Kiran'], 'other difficulties keep waiting');
  await k.Dev.ask('random:stop'); await Kiran.ask('random:stop');
  const end = await win(Ram); assert.equal(end.random, true); assert.equal(end.players.find((p) => p.name === 'Ram').xp, 300);
  assert.equal((await s.db.one('SELECT random FROM matches')).random, true); assert.equal((await s.api('/api/me', { token: tok.Ram })).wins, 1);

  // not the same rival again straight away, but after a while yes
  await find(Ram); await find(Meena); await wait(700); assert.equal(waiting().length, 2);
  await Ram.until('room', (r) => r.state === 'playing'); assert.equal(rival(Ram), 'Meena'); await win(Ram);

  // "don't match me again" works both ways, also while already waiting
  const put = (n, x, method = 'PUT') => s.api('/api/avoids/' + x, { token: tok[n], method });
  assert.equal((await put('Ram', await id('Kiran'))).status, 404, 'only people you met'); assert.equal((await put('Ram', await id('Ram'))).status, 404);
  await find(Ram); assert.equal((await put('Ram', await id('Meena'))).ok, true); assert.deepEqual((await s.api('/api/avoids', { token: tok.Ram })).list.map((x) => x.username), ['Meena']); assert.equal((await s.api('/api/avoids', { token: tok.Meena })).list.length, 0);
  await find(Meena); await wait(2800); assert.equal(waiting().length, 2);

  // after the wait, tap and type can meet, and each keeps their own way
  const both = [Meena, Kiran].map((x) => x.until('room', (r) => r.state === 'playing')); await Ram.ask('random:stop'); await find(Kiran, 'easy', 'tap'); await Promise.all(both);
  assert.equal(Meena.log.room.mode, 'type'); assert.equal(Kiran.log.room.mode, 'tap'); assert.equal((await Meena.ask('battle:answer', { sql: 'SELECT 42' })).status, 'wrong');
  const tiles = Kiran.log.room.question.tiles; assert.equal((await Kiran.ask('battle:answer', { picks: [0] })).ok, true); assert.ok(tiles.length); assert.equal((await Kiran.ask('battle:answer', { sql: 'SELECT 42' })).ok, false);
  await Kiran.ask('room:leave');
  assert.equal((await put('Ram', await id('Meena'), 'DELETE')).ok, true);

  // a blocked player is not matched
  await find(k.Dev, 'hard'); await s.db.q(`UPDATE users SET is_admin = TRUE WHERE username = 'Ram'`);
  assert.deepEqual((await s.api('/api/admin/battles', { token: tok.Ram })).looking.map((x) => [x.name, x.band]), [['Dev', 'hard']]);
  await s.api(`/api/admin/players/${await id('Dev')}/block`, { token: tok.Ram, body: {} }); await wait(150); assert.deepEqual(waiting(), []);
});

test('two at the same moment, and nobody at all', async (t) => {
  const s = await start({ battle: { queueMs: 1200 } }); t.after(s.stop);
  const k = await Promise.all(Array.from({ length: 6 }, async (_, i) => s.socket(await s.user('Player' + i)))); t.after(() => k.forEach((x) => x.close()));
  const all = k.map((x) => x.until('room', (r) => r.state === 'playing')); await Promise.all(k.map((x) => x.ask('random:find', {}))); await Promise.all(all);
  assert.equal(s.app.battles.rooms.size, 3); assert.equal(new Set(k.map((x) => x.log.room.code)).size, 3);
  await Promise.all(k.map((x) => x.ask('room:leave'))); await wait(200); assert.equal(s.app.battles.rooms.size, 0);
  const closed = k[0].until('queue:closed'); await k[0].ask('random:find', {}); assert.match((await closed).message, /Nobody/); assert.equal(s.app.battles.waiting().length, 0);
});

test('own place without names', async (t) => {
  const s = await start(); t.after(s.stop); const tok = []; for (const n of ['A_1', 'B_1', 'C_1', 'D_1']) tok.push(await s.user(n));
  const place = async (i) => { const { status, ...x } = await s.api('/api/my-place', { token: tok[i] }); return x; };
  assert.deepEqual(await place(0), { place: null, players: 0 });
  await s.db.q(`INSERT INTO xp_events (user_id, amount, reason) VALUES (1, 50, 'x'), (2, 90, 'x'), (2, 10, 'x'), (3, 50, 'x')`); await s.db.q(`INSERT INTO xp_events (user_id, amount, reason, created_at) VALUES (4, 900, 'x', now() - interval '8 days')`);
  assert.deepEqual([await place(0), await place(1), await place(2), await place(3)], [{ place: 2, players: 3 }, { place: 1, players: 3 }, { place: 2, players: 3 }, { place: null, players: 3 }]);
  assert.deepEqual((await s.api('/api/leaderboard?scope=all', { token: tok[0] })).list.map((x) => x.username), ['A_1']);
});
