import test from 'node:test';
import assert from 'node:assert/strict';
import { runQuery } from '../src/runner/engine.js';
import { Pool } from '../src/runner/pool.js';
import { sameResult } from '../src/questions/compare.js';
import { splitTiles } from '../src/questions/tiles.js';
import { buildQuestion, buildSet, buildLesson, planLevel, COURSE_LEVELS } from '../src/questions/build.js';
import { WORLDS, RANKS } from '../src/questions/templates.js';
import { TOPIC_NAMES, rngFrom } from '../src/questions/topics.js';

const T = [{ name: 'players', columns: [{ name: 'id', type: 'INTEGER' }, { name: 'name', type: 'TEXT' }, { name: 'runs', type: 'INTEGER' }], rows: [[1, 'Anil', 50], [2, 'Dev', 90], [3, 'Sita', 70]] }];

test('the runner allows one SELECT and nothing else', () => {
  assert.equal(runQuery(T, 'SELECT name FROM players;').rows.length, 3);
  assert.equal(runQuery(T, 'WITH a AS (SELECT * FROM players) SELECT count(*) FROM a').rows[0][0], 3);
  assert.equal(runQuery(T, "SELECT ';' || name -- note\n FROM players").rows.length, 3);
  for (const bad of ['DROP TABLE players', 'DELETE FROM players', 'SELECT 1; SELECT 2', 'SELECT 1; DROP TABLE players', "ATTACH 'x' AS y", 'PRAGMA hard_heap_limit=0', 'WITH a AS (SELECT 1) DELETE FROM players', '/* SELECT */ UPDATE players SET runs = 1', '', "SELECT load_extension('x')", 'SELECT x FROM players', 'SELECT randomblob(200000000)', "SELECT printf('%.*c', 200000000, 'x')", 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c) SELECT x FROM c'])
    assert.ok(runQuery(T, bad).error, bad);
});
test('a query that never ends is stopped and the runner recovers', async () => {
  const pool = new Pool({ size: 1, timeoutMs: 500 });
  const slow = 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c) SELECT count(*) FROM c';
  const [a, b] = await Promise.all([pool.run([{ tables: T, sql: slow }]), pool.run([{ tables: T, sql: 'SELECT 1' }])]);
  assert.match(a[0].error, /too long/); assert.deepEqual(b[0].rows, [[1]]);
  await pool.close();
});
test('results are compared by meaning', () => {
  const r = (columns, rows) => ({ columns, rows });
  assert.ok(sameResult(r(['x', 'y'], [[1, 'a'], [2, 'b']]), r(['p', 'q'], [['b', 2], ['a', 1]]), false));
  assert.ok(!sameResult(r(['x'], [[2], [1]]), r(['x'], [[1], [2]]), true));
  assert.ok(!sameResult(r(['x'], [[1], [1]]), r(['x'], [[1]]), false));
  assert.ok(!sameResult(r(['x'], [['1']]), r(['x'], [[1]]), false));
  assert.ok(sameResult(r(['x'], [[0.1 + 0.2]]), r(['x'], [[0.3]]), false));
});
const good = (q) => {
  const tapped = splitTiles(q.answer_sql), left = [...q.tiles];
  for (const t of tapped) { const i = left.indexOf(t); assert.ok(i >= 0, q.prompt); left.splice(i, 1); }
  for (const tables of [q.tables, q.hidden]) { const want = runQuery(tables, q.answer_sql); assert.ok(!want.error && want.rows.length, q.prompt); assert.ok(sameResult(runQuery(tables, tapped.join(' ')), want, q.ordered, q.fixed_cols), q.prompt); }
  assert.ok(sameResult(runQuery(q.tables, q.answer_sql), q.expected, q.ordered, q.fixed_cols));
  assert.doesNotMatch(q.prompt + q.hint + q.answer_sql, /undefined|NaN|null|\$\{/);
};
test('the course has 50 worlds, 250 skills and 10 ranks, and every skill works typed and tapped', () => {
  assert.equal(WORLDS.length, 50); assert.equal(RANKS.length, 10); assert.equal(COURSE_LEVELS, 500);
  assert.equal(new Set(WORLDS.map((w) => w.title)).size, 50);
  let made = 0;
  WORLDS.forEach((w, i) => { assert.equal(w.skills.length, 5); w.skills.forEach((_, pattern) => { for (const topic of TOPIC_NAMES) { try { good(buildQuestion({ world: i + 1, pattern, topic, seed: `t${i}.${pattern}.${topic}` })); made++; } catch (e) { if (!/^No question/.test(e.message)) throw e; } } }); });
  assert.ok(made >= 1240, 'made ' + made);
});
test('levels have 15 new questions each time, also after 500', () => {
  for (const level of [1, 6, 50, 123, 250, 347, 400, 499, 500, 501, 5000]) {
    const a = buildSet(planLevel(level, rngFrom('a' + level)), 'a' + level), b = buildSet(planLevel(level, rngFrom('b' + level)), 'b' + level);
    assert.equal(a.length, 15); a.forEach(good);
    const same = a.filter((q) => b.some((r) => JSON.stringify(q.tables) === JSON.stringify(r.tables))).length;
    assert.equal(same, 0);
  }
});
test('a level teaches its new skill and leaves out skills that are off', () => {
  assert.ok(planLevel(43, rngFrom('x')).filter((s) => s.world === 5 && s.pattern === 2).length >= 7);
  assert.ok(planLevel(43, rngFrom('x'), new Set(['5.3'])).every((s) => !(s.world === 5 && s.pattern === 2)));
  assert.equal(planLevel(43, rngFrom('x'), new Set(['5.1', '5.2', '5.3', '5.4', '5.5'])).length, 15);
});
test('every level has a lesson', () => {
  for (let l = 1; l <= 501; l++) { const x = buildLesson(l); assert.ok(x.cards.length >= 2 && x.cards.some((c) => c.type === 'example' && c.result.rows.length)); }
});
