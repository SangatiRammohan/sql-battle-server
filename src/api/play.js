import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { fail, publicQuestion, readAnswer } from './game.js';
import { nearestCity } from './places.js';
import { BANDS } from './battle.js';
import { TOPIC_NAMES } from '../questions/topics.js';
import { WORLDS } from '../questions/templates.js';
import { WORLD_SIZE, COURSE_LEVELS, RANKS, LEVELS_PER_RANK, worldOf, worldTitle } from '../questions/build.js';

export const starsFor = (mistakes, hints) => (mistakes + hints <= 2 ? 3 : mistakes + hints <= 6 ? 2 : 1);
const PRACTICE = 10, SKIP_EACH = 2, HIDE_AFTER = 3;
const int = (v, name) => { const n = Number(v); if (!Number.isInteger(n) || n < 1 || n > 1_000_000) throw fail(400, `Bad ${name}.`); return n; };

export function createPlay({ game, auth, live = {} }) {
  const { db } = game, r = Router();
  r.use(auth.requireUser);
  r.use((req, _res, next) => { if (req.user.temp_until && req.path !== '/me') throw fail(403, 'Choose a new password first.'); next(); });
  r.get('/ping', (_req, res) => res.json({ ok: true })); // the app sends this each minute, so admins can see who is online
  const perUser = (n) => rateLimit({ windowMs: 60_000, limit: n, keyGenerator: (req) => 'u' + req.user.id, standardHeaders: true, legacyHeaders: false, message: { error: 'Slow down a little.' } });
  const canPlay = (req, level) => { if (level > req.user.unlocked_level) throw fail(403, 'Finish the level before this one first.'); };

  r.get('/me', async (req, res) => {
    const u = req.user, bosses = RANKS.map((_, i) => (i + 1) * LEVELS_PER_RANK);
    const s = await db.one(
      `SELECT (SELECT count(*) FROM progress WHERE user_id = $1) AS levels_done, (SELECT coalesce(sum(stars), 0) FROM progress WHERE user_id = $1) AS stars,
         (SELECT count(*) FROM progress WHERE user_id = $1 AND stars = 3) AS perfect, (SELECT count(*) FROM matches WHERE winner = $1 AND NOT solo) AS wins,
         ARRAY(SELECT level FROM progress WHERE user_id = $1 AND level = ANY($3)) AS bosses,
         EXISTS (SELECT 1 FROM matches m, jsonb_array_elements(m.rounds) x WHERE (m.player1 = $1 OR m.player2 = $1) AND NOT m.solo AND (x->>'winner')::bigint = $1 AND (x->>'seconds')::numeric <= 30) AS quick,
         EXISTS (SELECT 1 FROM runs WHERE user_id = $1 AND kind = 'level' AND done AND mistakes = 0 AND hints = 0) AS clean,
         coalesce((SELECT streak FROM users WHERE id = $1 AND last_active >= (now() AT TIME ZONE $2)::date - 1), 0) AS streak,
         to_char(now() AT TIME ZONE $2, 'YYYY-MM-DD') AS today,
         ARRAY(SELECT DISTINCT to_char(created_at AT TIME ZONE $2, 'YYYY-MM-DD') FROM xp_events WHERE user_id = $1 AND created_at > now() - interval '8 days' ORDER BY 1) AS active_days`, [u.id, game.timezone, bosses]);
    const badges = [['first_win', s.wins >= 1], ['quick_solver', s.quick], ['no_mistakes', s.clean], ['champion', s.wins >= 10], ['sharp_aim', s.perfect >= 10]].map(([id, earned]) => ({ id, earned }));
    res.json({ id: u.id, username: u.username, guideDone: u.guide_done, newPassword: !!u.temp_until, city: u.city, locationAnswer: u.location_answer, isAdmin: u.is_admin, xp: u.xp, streak: s.streak, today: s.today, activeDays: s.active_days, level: u.unlocked_level, world: worldOf(u.unlocked_level), worldTitle: worldTitle(worldOf(u.unlocked_level)), courseLevels: COURSE_LEVELS, levelsDone: s.levels_done, stars: Number(s.stars), wins: s.wins, badges, ranks: RANKS.map((name, i) => ({ name, level: bosses[i], earned: s.bosses.includes(bosses[i]) })) });
  });

  // The player agreed to share the city. Only its name is saved, never the position.
  r.post('/location', perUser(10), async (req, res) => {
    const place = nearestCity(req.body?.lat, req.body?.lon);
    if (!place) throw fail(400, 'We could not find a city near you.');
    await db.q(`UPDATE users SET city = $2, region = $3, country = $4, location_answer = 'yes' WHERE id = $1`, [req.user.id, place.city, place.region, place.country]);
    res.json({ city: place.city });
  });
  r.delete('/location', async (req, res) => { await db.q(`UPDATE users SET city = NULL, region = NULL, country = NULL, location_answer = 'no' WHERE id = $1`, [req.user.id]); res.json({ ok: true }); });

  r.post('/guide-done', async (req, res) => { await db.q('UPDATE users SET guide_done = TRUE WHERE id = $1', [req.user.id]); res.json({ ok: true }); });

  r.get('/worlds', async (req, res) => {
    const mine = worldOf(req.user.unlocked_level), last = Math.max(WORLDS.length, mine);
    const got = await db.q('SELECT (level - 1) / $2 + 1 AS world, count(*) AS done, sum(stars) AS stars FROM progress WHERE user_id = $1 GROUP BY 1', [req.user.id, WORLD_SIZE]);
    const by = new Map(got.map((g) => [g.world, g]));
    res.json({ currentLevel: req.user.unlocked_level, worlds: Array.from({ length: last }, (_, i) => { const w = i + 1; return { world: w, title: worldTitle(w), rank: RANKS[Math.floor(i / 5)] ?? null, firstLevel: i * WORLD_SIZE + 1, lastLevel: w * WORLD_SIZE, done: by.get(w)?.done ?? 0, stars: Number(by.get(w)?.stars ?? 0), locked: w > mine }; }) });
  });
  r.get('/worlds/:w', async (req, res) => {
    const w = int(req.params.w, 'world'), first = (w - 1) * WORLD_SIZE + 1;
    const p = new Map((await db.q('SELECT level, stars FROM progress WHERE user_id = $1 AND level BETWEEN $2 AND $3', [req.user.id, first, first + WORLD_SIZE - 1])).map((x) => [x.level, x.stars]));
    const skills = WORLDS[w - 1]?.skills.map((s) => s[0]);
    res.json({ world: w, title: worldTitle(w), rank: RANKS[Math.floor((w - 1) / 5)] ?? null, levels: Array.from({ length: WORLD_SIZE }, (_, i) => ({ level: first + i, title: i === 9 ? 'Boss' : skills?.[i] ?? 'Practice', boss: i === 9, rank: (first + i) % LEVELS_PER_RANK === 0 ? RANKS[(first + i) / LEVELS_PER_RANK - 1] ?? null : null, stars: p.get(first + i) ?? 0, done: p.has(first + i), locked: first + i > req.user.unlocked_level })) });
  });
  r.get('/levels/:level/lesson', perUser(60), async (req, res) => {
    const level = int(req.params.level, 'level');
    canPlay(req, level);
    res.json(await game.gen.lesson(level));
  });

  const view = async (run) => {
    const q = run.done ? null : await db.one('SELECT * FROM questions WHERE id = $1', [run.question_ids[run.pos]]);
    return { runId: run.id, kind: run.kind, level: run.level, number: run.pos + 1, total: run.question_ids.length, mistakes: run.mistakes, hints: run.hints, done: run.done, question: q && publicQuestion(q, { expected: run.kind !== 'skip' }) };
  };
  const startRun = async (userId, kind, level, ids) => {
    await db.q('DELETE FROM runs WHERE user_id = $1 AND kind = $2 AND level IS NOT DISTINCT FROM $3 AND NOT done', [userId, kind, level]);
    return db.one('INSERT INTO runs (user_id, kind, level, question_ids) VALUES ($1,$2,$3,$4) RETURNING *', [userId, kind, level, ids]);
  };

  // Starts a level with new questions, or carries on from the saved question on any device.
  r.post('/levels/:level/start', perUser(40), async (req, res) => {
    const level = int(req.params.level, 'level');
    canPlay(req, level);
    const open = await db.one(`SELECT * FROM runs WHERE user_id = $1 AND kind = 'level' AND level = $2 AND NOT done`, [req.user.id, level]);
    if (open && !req.body?.restart) return res.json(await view(open));
    res.status(201).json(await view(await startRun(req.user.id, 'level', level, await game.levelQuestions(level))));
  });
  r.post('/practice/start', perUser(40), async (req, res) => {
    const topic = req.body?.topic ?? 'mix', band = req.body?.band ?? 'mine', top = Math.min(WORLDS.length, worldOf(req.user.unlocked_level));
    if (topic !== 'mix' && !TOPIC_NAMES.includes(topic)) throw fail(400, 'Unknown topic.');
    if (band !== 'mine' && !Object.hasOwn(BANDS, band)) throw fail(400, 'Unknown difficulty.');
    const { from, to } = band === 'mine' ? { from: 1, to: top } : BANDS[band]; // "mine" uses only the worlds this player has reached
    res.status(201).json(await view(await startRun(req.user.id, 'practice', null, await game.pickQuestions(from, to, PRACTICE, topic === 'mix' ? undefined : topic))));
  });
  // Two questions for each rank. The first miss ends the test, and you start after the last rank you passed.
  r.post('/skip-test/start', perUser(5), async (req, res) => {
    const plan = RANKS.flatMap((_, i) => Array.from({ length: SKIP_EACH }, (_x, k) => ({ world: i * 5 + (k ? 5 : 3), pattern: 2 + Math.floor(Math.random() * 3) })));
    res.status(201).json(await view(await startRun(req.user.id, 'skip', null, await game.planQuestions(plan))));
  });

  const getRun = async (req) => { const run = await db.one('SELECT * FROM runs WHERE id = $1 AND user_id = $2', [int(req.params.id, 'run'), req.user.id]); if (!run) throw fail(404, 'Not found.'); if (run.done) throw fail(409, 'This one is already finished.'); return run; };

  r.post('/runs/:id/hint', async (req, res) => {
    const run = await getRun(req);
    if (run.kind === 'skip') throw fail(400, 'No hints in the skip test.');
    if (!run.hinted) await db.q('UPDATE runs SET hinted = TRUE, hints = hints + 1 WHERE id = $1 AND pos = $2 AND NOT hinted', [run.id, run.pos]);
    res.json({ hint: (await db.one('SELECT hint FROM questions WHERE id = $1', [run.question_ids[run.pos]])).hint });
  });
  // Shows the answer when a player is stuck. It counts as 2 hints, and the question gives no XP.
  r.post('/runs/:id/show-answer', async (req, res) => {
    const run = await getRun(req);
    if (run.kind === 'skip') throw fail(400, 'No help in the skip test.');
    const q = await db.one('SELECT answer_sql FROM questions WHERE id = $1', [run.question_ids[run.pos]]);
    await db.q('UPDATE runs SET shown = TRUE, hinted = TRUE, hints = hints + 2 WHERE id = $1 AND pos = $2 AND NOT shown', [run.id, run.pos]);
    res.json({ answer: q.answer_sql });
  });

  r.post('/runs/:id/answer', perUser(60), async (req, res) => {
    const seen = await getRun(req), uid = req.user.id;
    if (req.body?.number !== undefined && req.body.number !== seen.pos + 1) throw fail(409, 'You already answered that question.');
    const q = await db.one('SELECT * FROM questions WHERE id = $1', [seen.question_ids[seen.pos]]);
    const sql = readAnswer(req.body, q), out = await game.check(q, sql);
    await game.log(uid, q, seen.kind, sql, out.status);
    if (out.status === 'error') return res.json(out); // a syntax error never counts as a mistake
    const extra = await db.tx(async (c) => {
      const run = (await c.query('SELECT * FROM runs WHERE id = $1 FOR UPDATE', [seen.id])).rows[0];
      if (!run || run.done || run.pos !== seen.pos) throw fail(409, 'You already answered that question.');
      const right = out.status === 'correct', last = run.pos + 1 === run.question_ids.length;
      if (run.kind === 'skip') {
        const passed = Math.floor((run.pos + (right ? 1 : 0)) / SKIP_EACH), done = !right || last;
        await c.query('UPDATE runs SET pos = $2, done = $3 WHERE id = $1', [run.id, right && !last ? run.pos + 1 : run.pos, done]);
        if (!done) return { done };
        const u = (await c.query('UPDATE users SET unlocked_level = GREATEST(unlocked_level, $2) WHERE id = $1 RETURNING unlocked_level', [uid, passed * LEVELS_PER_RANK + 1])).rows[0];
        return { done, passedRanks: passed, startLevel: passed * LEVELS_PER_RANK + 1, unlockedLevel: u.unlocked_level };
      }
      if (!right) { await c.query('UPDATE runs SET mistakes = mistakes + 1 WHERE id = $1', [run.id]); return { done: false }; }
      const old = run.kind === 'level' && (await c.query('SELECT stars FROM progress WHERE user_id = $1 AND level = $2', [uid, run.level])).rows[0];
      const xp = run.shown ? 0 : run.kind === 'practice' || old ? 2 : run.hinted ? 5 : 10;
      const total = xp ? await game.addXp(c, uid, xp, run.kind) : (await c.query('SELECT xp, streak FROM users WHERE id = $1', [uid])).rows[0];
      await c.query('UPDATE runs SET pos = $2, hinted = FALSE, shown = FALSE, done = $3 WHERE id = $1', [run.id, last ? run.pos : run.pos + 1, last]);
      const base = { done: last, xp, totalXp: total.xp, streak: total.streak };
      if (!last || run.kind !== 'level') return base;
      const stars = starsFor(run.mistakes, run.hints);
      await c.query('INSERT INTO progress (user_id, level, stars) VALUES ($1,$2,$3) ON CONFLICT (user_id, level) DO UPDATE SET stars = GREATEST(progress.stars, EXCLUDED.stars), updated_at = now()', [uid, run.level, stars]);
      const u = (await c.query('UPDATE users SET unlocked_level = GREATEST(unlocked_level, $2) WHERE id = $1 RETURNING unlocked_level', [uid, run.level + 1])).rows[0];
      const rank = !old && run.level % LEVELS_PER_RANK === 0 ? RANKS[run.level / LEVELS_PER_RANK - 1] : undefined;
      return { ...base, stars, unlockedLevel: u.unlocked_level, newRank: rank };
    });
    const next = extra.done ? undefined : out.status === 'correct' ? await view(await db.one('SELECT * FROM runs WHERE id = $1', [seen.id])) : undefined;
    res.json({ ...out, ...extra, next });
  });

  // After 3 different players report the same kind of question, it stops appearing until an admin looks at it.
  r.post('/questions/:id/report', perUser(10), async (req, res) => {
    const reason = String(req.body?.reason ?? '').trim().slice(0, 500), id = int(req.params.id, 'question');
    if (!reason) throw fail(400, 'Say what is wrong with the question.');
    const q = await db.one('SELECT id, pattern FROM questions WHERE id = $1 AND EXISTS (SELECT 1 FROM attempts a WHERE a.question_id = $1 AND a.user_id = $2 UNION ALL SELECT 1 FROM runs WHERE user_id = $2 AND $1 = ANY(question_ids))', [id, req.user.id]);
    if (!q) throw fail(404, 'You can report only questions you played.');
    await db.q('INSERT INTO reports (question_id, pattern, user_id, reason) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING', [id, q.pattern, req.user.id, reason]);
    const { n } = await db.one('SELECT count(DISTINCT user_id) AS n FROM reports WHERE pattern = $1 AND open', [q.pattern]);
    if (n >= HIDE_AFTER && q.pattern !== 'mix') await db.q('INSERT INTO patterns_off (pattern, reason) VALUES ($1,$2) ON CONFLICT DO NOTHING', [q.pattern, `Reported by ${n} players`]);
    res.status(201).json({ ok: true });
  });

  // Weekly XP. "friends" are the people you have battled.
  // XP this week, only for this player and the people they battled. Nobody can get the full list of players.
  const WEEK = `x.created_at >= date_trunc('week', now() AT TIME ZONE $2) AT TIME ZONE $2`;
  r.get('/leaderboard', async (req, res) => {
    const rows = await db.q(
      `SELECT u.id, u.username, coalesce(sum(x.amount), 0)::int AS xp FROM users u LEFT JOIN xp_events x ON x.user_id = u.id AND ${WEEK}
       WHERE NOT u.blocked AND (u.id = $1 OR u.id IN (SELECT player2 FROM matches WHERE player1 = $1 UNION SELECT player1 FROM matches WHERE player2 = $1))
       GROUP BY u.id ORDER BY xp DESC, u.id LIMIT 50`, [req.user.id, game.timezone]);
    res.json(rows.map((x, i) => ({ place: i + 1, username: x.username, xp: x.xp, you: x.id === req.user.id })));
  });
  // The player's own place among everyone, without any names
  r.get('/my-place', async (req, res) => {
    const x = await db.one(
      `WITH week AS (SELECT x.user_id, sum(x.amount) AS xp FROM xp_events x JOIN users u ON u.id = x.user_id WHERE NOT u.blocked AND ${WEEK} GROUP BY x.user_id HAVING sum(x.amount) > 0), me AS (SELECT xp FROM week WHERE user_id = $1)
       SELECT (SELECT count(*) FROM week) AS players, (SELECT 1 + count(*) FROM week w WHERE w.xp > me.xp) AS place, me.xp AS mine FROM (SELECT 1) one LEFT JOIN me ON TRUE`, [req.user.id, game.timezone]);
    res.json({ place: x.mine ? x.place : null, players: x.players });
  });

  // "Don't match me again". Only for people this player really met.
  r.get('/avoids', async (req, res) => { res.json(await db.q('SELECT u.id, u.username FROM avoids a JOIN users u ON u.id = a.other_id WHERE a.user_id = $1 ORDER BY lower(u.username)', [req.user.id])); });
  const met = async (req) => { const id = Number(req.params.id); if (!Number.isSafeInteger(id) || id < 1 || id === req.user.id || !(await db.one('SELECT 1 AS y FROM matches WHERE (player1 = $1 AND player2 = $2) OR (player1 = $2 AND player2 = $1) LIMIT 1', [req.user.id, id]))) throw fail(404, 'You have not battled that player.'); return id; };
  r.put('/avoids/:id', async (req, res) => { const id = await met(req); await db.q('INSERT INTO avoids (user_id, other_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [req.user.id, id]); live.battles?.avoid(req.user.id, id, true); res.json({ ok: true }); });
  r.delete('/avoids/:id', async (req, res) => { const id = Number(req.params.id) || 0; await db.q('DELETE FROM avoids WHERE user_id = $1 AND other_id = $2', [req.user.id, id]); live.battles?.avoid(req.user.id, id, false); res.json({ ok: true }); });

  r.get('/matches', async (req, res) => {
    const rows = await db.q(
      `SELECT m.*, a.username AS name1, b.username AS name2 FROM matches m LEFT JOIN users a ON a.id = m.player1 LEFT JOIN users b ON b.id = m.player2
       WHERE m.player1 = $1 OR m.player2 = $1 ORDER BY m.id DESC LIMIT 20`, [req.user.id]);
    res.json(rows.map((m) => { const one = m.player1 === req.user.id; return { id: m.id, band: m.band, solo: m.solo, rival: m.solo ? 'Computer' : (one ? m.name2 : m.name1) ?? 'Deleted player', you: one ? m.score1 : m.score2, them: one ? m.score2 : m.score1, won: m.winner === req.user.id, draw: m.reason === 'draw', finishedAt: m.finished_at }; }));
  });
  return r;
}
