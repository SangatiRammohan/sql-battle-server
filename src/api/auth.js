import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { fail } from './game.js';

export function createAuth({ db, secret }) {
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be set (32 characters or more). Run: npm run setup');
  const sign = (u) => jwt.sign({ sub: String(u.id), v: u.token_version }, secret, { algorithm: 'HS256', expiresIn: '30d' });
  const COLS = 'id, username, is_admin, token_version, xp, unlocked_level, guide_done, streak, last_active';

  async function userFromToken(token) {
    let p;
    try { p = jwt.verify(String(token || ''), secret, { algorithms: ['HS256'] }); } catch { throw fail(401, 'Please log in.'); }
    const u = await db.one(`SELECT ${COLS} FROM users WHERE id = $1`, [p.sub]);
    if (!u || u.token_version !== p.v) throw fail(401, 'Please log in.');
    return u;
  }
  const requireUser = async (req, _res, next) => { req.user = await userFromToken((req.headers.authorization || '').replace(/^Bearer /, '')); next(); };
  const requireAdmin = (req, _res, next) => { if (!req.user.is_admin) throw fail(403, 'Admins only.'); next(); };

  const r = Router();
  const limit = rateLimit({ windowMs: 15 * 60_000, limit: Number(process.env.LOGIN_LIMIT || 20), standardHeaders: true, legacyHeaders: false, message: { error: 'Too many tries. Wait 15 minutes.' } });
  const read = (b) => {
    const username = String(b?.username ?? '').trim(), password = b?.password;
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) throw fail(400, 'Username must be 3 to 20 letters, numbers or _.');
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) throw fail(400, 'Password must be 8 to 72 characters.');
    return { username, password };
  };
  const DUMMY = bcrypt.hashSync('no such user', 10);

  r.post('/signup', limit, async (req, res) => {
    const { username, password } = read(req.body);
    const hash = await bcrypt.hash(password, 10);
    try {
      const u = await db.one(`INSERT INTO users (username, password_hash) VALUES ($1,$2) RETURNING ${COLS}`, [username, hash]);
      res.status(201).json({ token: sign(u) });
    } catch (e) { if (e.code === '23505') throw fail(409, 'That username is taken.'); throw e; }
  });
  r.post('/login', limit, async (req, res) => {
    const u = await db.one(`SELECT ${COLS}, password_hash FROM users WHERE lower(username) = lower($1)`, [String(req.body?.username ?? '').trim()]);
    const ok = await bcrypt.compare(String(req.body?.password ?? ''), u?.password_hash ?? DUMMY);
    if (!u || !ok) throw fail(401, 'Wrong username or password.');
    res.json({ token: sign(u) });
  });
  r.post('/logout-everywhere', requireUser, async (req, res) => { await db.q('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [req.user.id]); res.json({ ok: true }); });
  r.delete('/account', limit, requireUser, async (req, res) => {
    const u = await db.one('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (!(await bcrypt.compare(String(req.body?.password ?? ''), u.password_hash))) throw fail(403, 'Wrong password.');
    await db.q('DELETE FROM users WHERE id = $1', [req.user.id]);
    res.json({ deleted: true });
  });
  return { router: r, requireUser, requireAdmin, userFromToken };
}
