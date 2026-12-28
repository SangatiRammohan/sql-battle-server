// Makes .env with random secrets. Never overwrites an existing one.
import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
const file = new URL('../.env', import.meta.url), r = (n) => randomBytes(n).toString('hex');
if (existsSync(file)) { console.log('.env already exists. Nothing changed.'); process.exit(0); }
writeFileSync(file, `# Secrets for this computer. Do not share or commit this file.
POSTGRES_PASSWORD=${r(16)}
JWT_SECRET=${r(32)}
RUNNER_TOKEN=${r(24)}

# Web addresses that may use the API, separated by commas. The last two are for the Android app.
ALLOWED_ORIGINS=http://localhost:5173,http://localhost,https://localhost
`, { mode: 0o600 });
console.log('.env created with new secrets.');
