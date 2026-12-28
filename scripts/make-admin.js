import 'dotenv/config';
import { createDb } from '../src/api/db.js';
const name = process.argv[2];
if (!name) { console.log('Use: npm run make-admin -- your_username'); process.exit(1); }
const db = createDb(process.env.DATABASE_URL);
const u = await db.one('UPDATE users SET is_admin = TRUE WHERE lower(username) = lower($1) RETURNING username', [name]);
console.log(u ? `${u.username} is now an admin.` : 'No player has that username. Sign up first.');
await db.close();
process.exit(u ? 0 : 1);
