import { Router } from 'express';
import { fail } from './game.js';
import { giveTempPassword } from './auth.js';
import { WORLDS } from '../questions/templates.js';
import { RANKS, LEVELS_PER_RANK, patternId, worldTitle, worldOf } from '../questions/build.js';

const EXISTS = new Set(WORLDS.flatMap((w, i) => w.skills.map((_, p) => patternId(i + 1, p))));

const SORTS = { newest: 'u.id DESC', seen: 'u.last_seen DESC NULLS LAST, u.id DESC', level: 'u.unlocked_level DESC, u.xp DESC', xp: 'u.xp DESC, u.id', streak: 'streak DESC, u.xp DESC', name: 'lower(u.username)', place: 'u.country NULLS LAST, u.region, u.city, lower(u.username)' };
const PAGE = 50, ONLINE = `u.last_seen > now() - interval '2 minutes'`;
const skillName = (id) => { const [w, p] = String(id).split('.').map(Number); return WORLDS[w - 1]?.skills[p - 1]?.[0] ?? 'Mixed skills'; };
const id_ = (v) => { const n = Number(v); if (!Number.isSafeInteger(n) || n < 1) throw fail(404, 'Not found.'); return n; };

export function createAdmin({ game, auth, live = {} }) {
  const { db } = game, r = Router();
  r.use(auth.requireUser, auth.requireAdmin);

  const did = (req, type, data = {}) => db.q('INSERT INTO admin_log (admin, type, data) VALUES ($1,$2,$3)', [req.user.username, type, JSON.stringify(data)]), tz = game.timezone;
  const STREAK = `CASE WHEN u.last_active >= (now() AT TIME ZONE '${tz}')::date - 1 THEN u.streak ELSE 0 END AS streak`;

  r.get('/overview', async (_req, res) => {
    const [totals, days, cities, log] = await Promise.all([
      db.one(`WITH today AS (SELECT date_trunc('day', now() AT TIME ZONE $1) AT TIME ZONE $1 AS at),
          act AS (SELECT id AS user_id, last_seen AS created_at FROM users UNION ALL SELECT user_id, created_at FROM attempts WHERE created_at > now() - interval '8 days')
        SELECT (SELECT count(*) FROM users) AS players, (SELECT count(*) FROM users, today WHERE created_at >= at) AS new_today, (SELECT count(*) FROM users WHERE blocked) AS blocked,
          (SELECT count(DISTINCT user_id) FROM act, today WHERE created_at >= at) AS active_today, (SELECT count(DISTINCT user_id) FROM act, today WHERE created_at >= at - interval '6 days') AS active_week,
          (SELECT count(*) FROM users u WHERE ${ONLINE}) AS online, (SELECT count(*) FROM progress) AS levels, (SELECT count(*) FROM matches WHERE NOT solo) AS battles, (SELECT count(*) FROM matches WHERE solo) AS solos,
          (SELECT count(*) FROM reports WHERE open) AS reports, (SELECT count(*) FROM patterns_off) AS off, (SELECT count(*) FROM attempts, today WHERE created_at >= at) AS queries_today,
          (SELECT count(*) FROM users WHERE city IS NOT NULL) AS located, pg_database_size(current_database()) AS db_size`, [tz]),
      db.q(`WITH d AS (SELECT generate_series((now() AT TIME ZONE $1)::date - 29, (now() AT TIME ZONE $1)::date, interval '1 day')::date AS day),
          act AS (SELECT DISTINCT user_id, (created_at AT TIME ZONE $1)::date AS day FROM attempts)
        SELECT to_char(d.day, 'YYYY-MM-DD') AS day, (SELECT count(*) FROM act WHERE act.day = d.day) AS active, (SELECT count(*) FROM users WHERE (created_at AT TIME ZONE $1)::date = d.day) AS signups,
          (SELECT count(*) FROM progress WHERE (updated_at AT TIME ZONE $1)::date = d.day) AS levels, (SELECT count(*) FROM matches WHERE (finished_at AT TIME ZONE $1)::date = d.day) AS matches FROM d ORDER BY 1`, [tz]),
      db.q('SELECT city, region, country, count(*) AS players FROM users WHERE city IS NOT NULL GROUP BY 1, 2, 3 ORDER BY 4 DESC, 1 LIMIT 15'),
      db.q('SELECT admin, type, data, created_at FROM admin_log ORDER BY id DESC LIMIT 20'),
    ]);
    res.json({ ...totals, skills: EXISTS.size, playing: live.battles?.live().filter((x) => x.state !== 'waiting').length ?? 0, days, cities, log: log.map((a) => (a.data.skill ? { ...a, data: { ...a.data, skillName: skillName(a.data.skill) } } : a)) });
  });

  const PLAYER = `u.id, u.username, u.is_admin, u.blocked, u.temp_until, u.xp, u.unlocked_level AS level, ${STREAK}, u.created_at, u.last_seen, u.city, u.region, u.country, coalesce(${ONLINE}, FALSE) AS online,
    (SELECT count(*) FROM progress p WHERE p.user_id = u.id) AS levels_done, (SELECT count(*) FROM matches m WHERE m.winner = u.id AND NOT m.solo) AS wins, (SELECT count(*) FROM matches m WHERE u.id IN (m.player1, m.player2)) AS match_count`;
  r.get('/players', async (req, res) => {
    const sort = SORTS[Object.hasOwn(SORTS, req.query.sort ?? '') ? req.query.sort : 'seen'], page = Math.max(0, Math.min(100000, Math.floor(Number(req.query.page)) || 0)), q = String(req.query.q ?? '').trim().slice(0, 40);
    const show = { online: `AND ${ONLINE}`, blocked: 'AND u.blocked' }[req.query.show] ?? '', where = `WHERE ($1 = '' OR position(lower($1) in lower(u.username)) > 0 OR position(lower($1) in lower(coalesce(u.city, ''))) > 0) ${show}`;
    const [{ n }, rows] = await Promise.all([db.one(`SELECT count(*) AS n FROM users u ${where}`, [q]), db.q(`SELECT ${PLAYER} FROM users u ${where} ORDER BY ${sort} LIMIT ${PAGE} OFFSET ${page * PAGE}`, [q])]);
    res.json({ total: n, page, pages: Math.max(1, Math.ceil(n / PAGE)), rows });
  });
  r.get('/players.csv', async (req, res) => {
    const rows = await db.q(`SELECT ${PLAYER} FROM users u ORDER BY u.id`), iso = (d) => d?.toISOString() ?? '', cell = (v) => (v ? `"${v.replace(/"/g, '""')}"` : '');
    await did(req, 'csv', { count: rows.length });
    res.type('text/csv').send(['username,level,levels_done,xp,streak,matches,battle_wins,joined,last_seen,blocked,city,region,country', ...rows.map((p) => [p.username, p.level, p.levels_done, p.xp, p.streak, p.match_count, p.wins, iso(p.created_at), iso(p.last_seen), p.blocked ? 'yes' : 'no', cell(p.city), cell(p.region), cell(p.country)].join(','))].join('\r\n') + '\r\n');
  });
  const find = async (req) => { const p = await db.one(`SELECT ${PLAYER} FROM users u WHERE u.id = $1`, [id_(req.params.id)]); if (!p) throw fail(404, 'No such player.'); return p; };
  r.get('/players/:id', async (req, res) => {
    const p = await find(req);
    const [progress, badges, matches, queries, totals] = await Promise.all([
      db.q('SELECT level, stars, updated_at FROM progress WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 20', [p.id]),
      db.q('SELECT level FROM progress WHERE user_id = $1 AND level = ANY($2) ORDER BY level', [p.id, RANKS.map((_, i) => (i + 1) * LEVELS_PER_RANK)]),
      matchList('WHERE $1 IN (m.player1, m.player2)', [p.id], 20),
      db.q('SELECT pattern, place, sql, result, created_at FROM attempts WHERE user_id = $1 ORDER BY id DESC LIMIT 30', [p.id]),
      db.one(`SELECT count(*) AS tries, count(*) FILTER (WHERE result = 'correct') AS correct, count(*) FILTER (WHERE result = 'wrong') AS wrong, count(*) FILTER (WHERE result = 'error') AS errors FROM attempts WHERE user_id = $1`, [p.id]),
    ]);
    res.json({ ...p, worldTitle: worldTitle(worldOf(p.level)), progress, badges: badges.map((b) => RANKS[b.level / LEVELS_PER_RANK - 1]), matches, queries: queries.map((x) => ({ ...x, skill: skillName(x.pattern) })), totals });
  });
  const change = async (req) => { const p = await find(req); if (p.is_admin) throw fail(400, 'An admin account cannot be changed here.'); return p; };
  r.post('/players/:id/block', async (req, res) => { const p = await change(req); await db.q('UPDATE users SET blocked = TRUE WHERE id = $1', [p.id]); live.battles?.kick(p.id); await did(req, 'block', { name: p.username }); res.json({ ok: true }); });
  r.post('/players/:id/unblock', async (req, res) => { const p = await change(req); await db.q('UPDATE users SET blocked = FALSE WHERE id = $1', [p.id]); await did(req, 'unblock', { name: p.username }); res.json({ ok: true }); });
  r.post('/players/:id/reset-password', async (req, res) => { const p = await change(req), password = await giveTempPassword(db, p.id); live.battles?.kick(p.id); await did(req, 'reset', { name: p.username }); res.set('Cache-Control', 'no-store').json({ password }); });

  const matchList = (where, v, limit) => db.q(`SELECT m.id, m.band, m.mode, m.solo, m.random, m.score1, m.score2, m.reason, m.finished_at, m.player1, m.player2, m.winner, coalesce(a.username, 'Deleted player') AS name1, CASE WHEN m.solo THEN 'Computer' ELSE coalesce(b.username, 'Deleted player') END AS name2,
      (SELECT coalesce(jsonb_agg(jsonb_build_object('skill', x->'skill', 'seconds', x->'seconds', 'winner', x->'winner')), '[]') FROM jsonb_array_elements(m.rounds) x) AS rounds
    FROM matches m LEFT JOIN users a ON a.id = m.player1 LEFT JOIN users b ON b.id = m.player2 ${where} ORDER BY m.id DESC LIMIT ${limit}`, v);
  r.get('/battles', async (req, res) => {
    const kind = { solo: 'm.solo', battle: 'NOT m.solo' }[req.query.kind] ?? 'TRUE', rows = await matchList(`WHERE ${kind} AND ($1::bigint IS NULL OR m.id < $1)`, [req.query.before ? id_(req.query.before) : null], PAGE + 1);
    res.json({ live: live.battles?.live() ?? [], looking: live.battles?.waiting() ?? [], more: rows.length > PAGE, rows: rows.slice(0, PAGE) });
  });

  // Where players stop, and which skills go wrong most
  r.get('/learning', async (_req, res) => {
    const [stops, skills] = await Promise.all([
      db.q(`SELECT s.level, count(*) AS stopped, round(avg(s.pos + 1), 1)::float AS question, (SELECT count(*) FROM progress p WHERE p.level = s.level) AS finished FROM runs s
        WHERE s.kind = 'level' AND NOT s.done AND NOT EXISTS (SELECT 1 FROM progress p WHERE p.user_id = s.user_id AND p.level = s.level)
          AND NOT EXISTS (SELECT 1 FROM attempts t WHERE t.user_id = s.user_id AND t.created_at > now() - interval '1 day') AND s.created_at < now() - interval '1 day' GROUP BY s.level ORDER BY stopped DESC, s.level LIMIT 20`),
      db.q(`SELECT pattern, count(*) FILTER (WHERE result <> 'error') AS tries, count(*) FILTER (WHERE result = 'wrong') AS wrong, count(*) FILTER (WHERE result = 'error') AS errors, count(DISTINCT user_id) AS players
        FROM attempts GROUP BY pattern HAVING count(*) FILTER (WHERE result <> 'error') >= 5 ORDER BY (count(*) FILTER (WHERE result = 'wrong'))::float / count(*) FILTER (WHERE result <> 'error') DESC, tries DESC LIMIT 25`),
    ]);
    res.json({ stops: stops.map((s) => ({ ...s, title: worldTitle(worldOf(s.level)) })), skills: skills.map((s) => ({ ...s, name: skillName(s.pattern), world: Number(s.pattern.split('.')[0]) || null })) });
  });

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
    await did(req, 'skill_off', { skill: req.params.id });
    res.json({ ok: true });
  });
  r.post('/skills/:id/on', async (req, res) => {
    await db.q('DELETE FROM patterns_off WHERE pattern = $1', [req.params.id]);
    await db.q('UPDATE reports SET open = FALSE WHERE pattern = $1', [req.params.id]);
    await did(req, 'skill_on', { skill: req.params.id });
    res.json({ ok: true });
  });
  r.get('/reports', async (_req, res) => {
    res.json(await db.q(`SELECT r.id, r.reason, r.created_at, r.pattern, q.prompt, q.answer_sql, q.tables, q.expected, u.username, EXISTS (SELECT 1 FROM patterns_off o WHERE o.pattern = r.pattern) AS off
      FROM reports r JOIN questions q ON q.id = r.question_id LEFT JOIN users u ON u.id = r.user_id WHERE r.open ORDER BY r.id DESC LIMIT 100`));
  });
  r.post('/reports/:id/close', async (req, res) => { await db.q('UPDATE reports SET open = FALSE WHERE id = $1', [Number(req.params.id) || 0]); await did(req, 'report_closed'); res.json({ ok: true }); });
  return r;
}
