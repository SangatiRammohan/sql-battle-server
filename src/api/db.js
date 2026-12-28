import pg from 'pg';
import { readFileSync } from 'node:fs';

pg.types.setTypeParser(20, Number); // ids and counts as numbers
pg.types.setTypeParser(1016, (v) => v.slice(1, -1).split(',').filter(Boolean).map(Number));

export function createDb(url) {
  const ssl = process.env.DATABASE_CA_FILE ? { ca: readFileSync(process.env.DATABASE_CA_FILE, 'utf8') } : undefined;
  const pool = new pg.Pool({ connectionString: url, max: 10, ssl });
  pool.on('error', (e) => console.error('Database connection lost:', e.message));
  const tx = async (fn) => {
    const c = await pool.connect();
    try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
    catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
    finally { c.release(); }
  };
  const db = { pool, tx, q: async (s, p) => (await pool.query(s, p)).rows, one: async (s, p) => (await pool.query(s, p)).rows[0], close: () => pool.end() };
  return db;
}

export async function insertQuestions(c, list) {
  const ids = [];
  for (const q of list) {
    const { rows } = await c.query(
      `INSERT INTO questions (world, pattern, skill, topic, prompt, hint, tables, hidden, answer_sql, ordered, fixed_cols, tiles, expected) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
      [q.world, q.pattern, q.skill, q.topic, q.prompt, q.hint, JSON.stringify(q.tables), JSON.stringify(q.hidden), q.answer_sql, q.ordered, q.fixed_cols, JSON.stringify(q.tiles), JSON.stringify(q.expected)]);
    ids.push(rows[0].id);
  }
  return ids;
}

export async function migrate(db) {
  await db.tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(7001)');
    // The first version had 100 fixed levels. Their numbers mean something else now, so old level data is cleared once. Accounts stay.
    if ((await c.query(`SELECT to_regclass('public.level_questions') AS t`)).rows[0].t) {
      await c.query('DROP TABLE IF EXISTS level_questions, reports, attempts, xp_events, matches, progress, runs, questions CASCADE');
      await c.query('UPDATE users SET xp = 0, unlocked_level = 1, streak = 0, last_active = NULL');
      console.log('Moved to the 500 level course. Accounts were kept.');
    }
    await c.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
    // Version 0.4 wrote every action of every player. That list grew too fast, so it is removed. Admin actions are kept.
    if ((await c.query(`SELECT to_regclass('public.activity') AS t`)).rows[0].t) {
      await c.query(`INSERT INTO admin_log (admin, type, data, created_at) SELECT u.username, substr(a.type, 7), a.data, a.created_at FROM activity a JOIN users u ON u.id = a.user_id WHERE a.type LIKE 'admin%' ORDER BY a.id`);
      await c.query('DROP TABLE activity');
    }
  });
}

// Old questions are not needed once a level is finished. Reported ones stay until an admin closes the report.
export const cleanUp = (db) => db.tx(async (c) => {
  await c.query(`DELETE FROM runs WHERE NOT done AND created_at < now() - interval '60 days'`);
  await c.query(`DELETE FROM reports WHERE NOT open AND created_at < now() - interval '7 days'`);
  await c.query(`DELETE FROM questions q WHERE created_at < now() - interval '7 days' AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.question_id = q.id)
    AND q.id NOT IN (SELECT unnest(question_ids) FROM runs WHERE NOT done)`);
  await c.query('DELETE FROM admin_log WHERE id <= (SELECT max(id) FROM admin_log) - 1000');
  await c.query(`DELETE FROM attempts WHERE created_at < now() - interval '31 days'`);
});
