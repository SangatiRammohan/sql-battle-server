import express from 'express';
import http from 'node:http';
import helmet from 'helmet';
import cors from 'cors';
import { Server } from 'socket.io';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDb, migrate, cleanUp } from './db.js';
import { createGame } from './game.js';
import { createAuth } from './auth.js';
import { createPlay } from './play.js';
import { createAdmin } from './admin.js';
import { createGenerator } from './gen.js';
import { attachBattles } from './battle.js';

export async function createApp(cfg) {
  const db = createDb(cfg.databaseUrl);
  await migrate(db);
  const gen = createGenerator();
  const game = createGame({ db, gen, runnerUrl: cfg.runnerUrl, runnerToken: cfg.runnerToken, timezone: cfg.timezone });
  const auth = createAuth({ db, secret: cfg.jwtSecret });
  const origins = cfg.origins ?? [];
  const app = express();
  app.set('trust proxy', cfg.trustProxy ?? 0);
  app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null, connectSrc: ["'self'", 'ws:', 'wss:'], imgSrc: ["'self'", 'data:'], fontSrc: ["'self'", 'data:'] } } }));
  app.use(cors({ origin: origins }));
  app.use(express.json({ limit: '50kb' }));
  app.get('/health', async (_req, res) => {
    await db.one('SELECT 1 AS ok');
    const runner = await fetch(cfg.runnerUrl + '/health', { signal: AbortSignal.timeout(2000) }).then((r) => r.ok, () => false);
    res.status(runner ? 200 : 503).json({ ok: runner, database: true, runner });
  });
  app.use('/admin', express.static(fileURLToPath(new URL('../../public', import.meta.url)), { index: 'admin.html' }));
  // The Android app is published on GitHub. The download buttons turn on by themselves once it is there.
  const apk = cfg.appUrl ?? 'https://github.com/SangatiRammohan/sql-battle-server/releases/latest/download/sql-battle.apk';
  let checked = 0, found = false;
  app.get('/api/app', async (_req, res) => {
    if (Date.now() - checked > 10 * 60_000) { checked = Date.now(); found = await fetch(apk, { method: 'HEAD', signal: AbortSignal.timeout(5000) }).then((r) => r.ok, () => false); }
    res.json({ url: found ? apk : null });
  });
  app.use('/api/auth', auth.router);
  const live = {}; // filled in below, once battles are ready
  app.use('/api/admin', createAdmin({ game, auth, live }));
  app.use('/api', createPlay({ game, auth, live }));
  // The web app, when it has been built into this server
  const web = fileURLToPath(new URL('../../web/dist', import.meta.url));
  if (existsSync(web + '/index.html')) {
    app.use('/assets', express.static(web + '/assets', { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(web, { maxAge: '1h', setHeaders: (res, f) => { if (f.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); } }));
    app.get(/^\/(?!api\/|socket\.io\/|health)[^.]*$/, (_req, res) => { res.setHeader('Cache-Control', 'no-cache'); res.sendFile(web + '/index.html'); });
  }
  app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use((e, _req, res, _next) => { // eslint-disable-line no-unused-vars
    const status = e.status || 500;
    if (status >= 500 && !e.status) console.error(e);
    res.status(status).json({ error: e.type ? 'The request could not be read.' : e.status ? e.message : 'Something went wrong.' });
  });
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: origins }, maxHttpBufferSize: 50_000 });
  const battles = attachBattles(io, { game, auth, options: cfg.battle });
  live.battles = battles;
  const tidy = setInterval(() => cleanUp(db).catch((e) => console.error('Clean up failed:', e.message)), 6 * 3600_000);
  const close = async () => { clearInterval(tidy); battles.stop(); await gen.close(); await new Promise((r) => io.close(r)); await db.close(); };
  return { server, io, db, game, battles, close };
}
