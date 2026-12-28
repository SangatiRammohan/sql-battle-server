import 'dotenv/config';
import { createApp } from './app.js';

const need = (k) => process.env[k] || (console.error(`${k} is missing. Run: npm run setup`), process.exit(1));
const cfg = {
  databaseUrl: need('DATABASE_URL'), jwtSecret: need('JWT_SECRET'), runnerToken: need('RUNNER_TOKEN'),
  runnerUrl: process.env.RUNNER_URL || 'http://127.0.0.1:4200',
  origins: (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
  trustProxy: Number(process.env.TRUST_PROXY || 0), timezone: process.env.GAME_TIMEZONE || 'Asia/Kolkata',
};
let app;
for (let i = 1; !app; i++) {
  try { app = await createApp(cfg); }
  catch (e) { if (!['ECONNREFUSED', 'ENOTFOUND', '57P03', 'EAI_AGAIN'].includes(e.code) || i >= 30) { console.error(e); process.exit(1); } console.log('Waiting for the database...'); await new Promise((r) => setTimeout(r, 2000)); }
}
const port = Number(process.env.PORT || 4100);
app.server.listen(port, () => console.log(`SQL battle server on port ${port}`));
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { setTimeout(() => process.exit(0), 5000).unref(); app.close().finally(() => process.exit(0)); });
