import { Router } from 'express';
import { fail } from './game.js';
import { WORLDS } from '../questions/templates.js';
import { patternId, worldTitle } from '../questions/build.js';

const EXISTS = new Set(WORLDS.flatMap((w, i) => w.skills.map((_, p) => patternId(i + 1, p))));

export function createAdmin({ game, auth }) {
  const { db } = game, r = Router();
  r.use(auth.requireUser, auth.requireAdmin);

  r.get('/stats', async (_req, res) => {
    res.json({ skills: EXISTS.size, ...(await db.one(`SELECT (SELECT count(*) FROM users) AS players, (SELECT count(*) FROM matches WHERE NOT solo) AS battles, (SELECT count(*) FROM progress) AS levels_played,
      (SELECT count(*) FROM patterns_off) AS off, (SELECT count(*) FROM reports WHERE open) AS reports`)) });
  });
  // Skills of one world, each with a new sample question.
  r.get('/skills', async (req, res) => {
    const world = Number(req.query.world);
    if (!Number.isInteger(world) || !WORLDS[world - 1]) throw fail(400, 'Choose a world from 1 to ' + WORLDS.length + '.');
    const samples = await game.gen.plan({ plan: [0, 1, 2, 3, 4].map((pattern) => ({ world, pattern })), seed: 'admin' + Math.random() });
    const off = new Map((await db.q('SELECT * FROM patterns_off')).map((o) => [o.pattern, o.reason]));
    const stats = new Map((await db.q(`SELECT pattern, count(*) AS tries, count(*) FILTER (WHERE result = 'correct') AS right_count FROM attempts WHERE pattern LIKE $1 AND result <> 'error' GROUP BY pattern`, [world + '.%'])).map((s) => [s.pattern, s]));
    res.json({ world, title: worldTitle(world), idea: WORLDS[world - 1].idea, skills: samples.map((q, i) => { const id = patternId(world, i); return { id, name: WORLDS[world - 1].skills[i][0], off: off.get(id) ?? null, tries: stats.get(id)?.tries ?? 0, right: stats.get(id)?.right_count ?? 0, sample: { prompt: q.prompt, hint: q.hint, sql: q.answer_sql, tables: q.tables, expected: q.expected } }; }) });
  });
  r.post('/skills/:id/off', async (req, res) => {
    if (!EXISTS.has(req.params.id)) throw fail(404, 'Not found.');
    await db.q('INSERT INTO patterns_off (pattern, reason) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.params.id, 'Turned off by an admin']);
    res.json({ ok: true });
  });
  r.post('/skills/:id/on', async (req, res) => {
    await db.q('DELETE FROM patterns_off WHERE pattern = $1', [req.params.id]);
    await db.q('UPDATE reports SET open = FALSE WHERE pattern = $1', [req.params.id]);
    res.json({ ok: true });
  });
  r.get('/reports', async (_req, res) => {
    res.json(await db.q(`SELECT r.id, r.reason, r.created_at, r.pattern, q.prompt, q.answer_sql, q.tables, q.expected, u.username, EXISTS (SELECT 1 FROM patterns_off o WHERE o.pattern = r.pattern) AS off
      FROM reports r JOIN questions q ON q.id = r.question_id LEFT JOIN users u ON u.id = r.user_id WHERE r.open ORDER BY r.id DESC LIMIT 100`));
  });
  r.post('/reports/:id/close', async (req, res) => { await db.q('UPDATE reports SET open = FALSE WHERE id = $1', [Number(req.params.id) || 0]); res.json({ ok: true }); });
  return r;
}
