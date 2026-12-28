// Gives an account a temporary password. Useful when an admin is locked out.
import 'dotenv/config';
import { createDb } from '../src/api/db.js';
import { giveTempPassword } from '../src/api/auth.js';
const name = process.argv[2];
if (!name) { console.log('Use: npm run reset-password -- username'); process.exit(1); }
const db = createDb(process.env.DATABASE_URL);
const u = await db.one('SELECT id, username FROM users WHERE lower(username) = lower($1)', [name]);
console.log(u ? `Temporary password for ${u.username}: ${await giveTempPassword(db, u.id)}\nIt works for 48 hours. The game asks for a new one after login.` : 'No player has that username.');
await db.close();
process.exit(u ? 0 : 1);
