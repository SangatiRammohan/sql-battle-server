// Shared game rules: checking answers, XP, streaks, and making new questions.
import { sameResult } from '../questions/compare.js';
import { joinTiles } from '../questions/tiles.js';
import { randomUUID } from 'node:crypto';
import { insertQuestions } from './db.js';

export const fail = (status, message) => Object.assign(new Error(message), { status });

export const publicQuestion = (q, { expected = false } = {}) => ({ id: q.id, world: q.world, topic: q.topic, skill: q.skill, prompt: q.prompt, tables: q.tables, tiles: q.tiles, ...(expected && { expected: q.expected }) });

// The player sends typed SQL, or the positions of the tapped blocks.
export function readAnswer(body, q, mode) {
  if (Array.isArray(body?.picks) && mode !== 'type') {
    const p = body.picks;
    if (!p.length || p.length > q.tiles.length || new Set(p).size !== p.length || !p.every((i) => Number.isInteger(i) && i >= 0 && i < q.tiles.length)) throw fail(400, 'Tap some blocks first.');
    return joinTiles(q.tiles, p);
  }
  if (typeof body?.sql === 'string' && mode !== 'tap') {
    if (!body.sql.trim()) throw fail(400, 'Write a query first.');
    if (body.sql.length > 4000) throw fail(400, 'The query is too long.');
    return body.sql;
  }
  throw fail(400, mode === 'tap' ? 'This battle uses tap.' : mode === 'type' ? 'This battle uses typing.' : 'Send sql or picks.');
}

export function createGame({ db, gen, runnerUrl, runnerToken, timezone = 'Asia/Kolkata' }) {
  async function check(q, sql) {
    let res;
    try {
      const jobs = [{ tables: q.tables, sql }, { tables: q.hidden, sql }, { tables: q.hidden, sql: q.answer_sql }];
      res = await fetch(runnerUrl + '/run', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + runnerToken }, body: JSON.stringify({ jobs }), signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error('runner ' + res.status);
    } catch (e) { console.error('Query check failed:', e.message); throw fail(503, 'The query checker is busy. Try again.'); }
    const [seen, hid, want] = (await res.json()).results;
    if (seen.error) return { status: 'error', error: seen.error };
    const okSeen = sameResult(seen, q.expected, q.ordered, q.fixed_cols), ok = okSeen && sameResult(hid, want, q.ordered, q.fixed_cols);
    const result = { columns: seen.columns, rows: seen.rows.slice(0, 50) };
    if (ok) return { status: 'correct', result };
    return { status: 'wrong', result, note: okSeen ? 'It works on this data but not on other data. Avoid fixed values.' : undefined };
  }

  const log = (userId, q, place, sql, status) => db.q('INSERT INTO attempts (user_id, question_id, pattern, place, sql, result) VALUES ($1,$2,$3,$4,$5,$6)', [userId, q.id, q.pattern, place, sql.slice(0, 1000), status]);

  async function addXp(c, userId, amount, reason) {
    await c.query('INSERT INTO xp_events (user_id, amount, reason) VALUES ($1,$2,$3)', [userId, amount, reason]);
    const { rows } = await c.query(
      `UPDATE users SET xp = xp + $2, last_active = (now() AT TIME ZONE $3)::date,
         streak = CASE WHEN last_active = (now() AT TIME ZONE $3)::date THEN GREATEST(streak, 1)
                       WHEN last_active = (now() AT TIME ZONE $3)::date - 1 THEN streak + 1 ELSE 1 END
       WHERE id = $1 RETURNING xp, streak`, [userId, amount, timezone]);
    return rows[0];
  }

  // New questions for every play. Skills that players reported, or an admin turned off, are left out.
  const offList = async () => (await db.q('SELECT pattern FROM patterns_off')).map((r) => r.pattern);
  const save = (list) => db.tx((c) => insertQuestions(c, list));
  const levelQuestions = async (level) => save(await gen.level({ level, seed: randomUUID(), off: await offList() }));
  async function pickQuestions(from, to, count, topic) {
    const off = new Set(await offList()), plan = [];
    for (let guard = 0; plan.length < count && guard < 1000; guard++) { const world = from + Math.floor(Math.random() * (to - from + 1)), pattern = Math.floor(Math.random() * 5); if (!off.has(`${world}.${pattern + 1}`)) plan.push({ world, pattern, only: topic }); }
    return planQuestions(plan);
  }
  const planQuestions = async (plan) => save(await gen.plan({ plan, seed: randomUUID() }));

  return { db, gen, check, log, addXp, levelQuestions, pickQuestions, planQuestions, timezone };
}
