// Usage: npm run admin:check
// Connects to whatever database your CURRENT env points at (same logic as the server),
// then tells you whether an admin exists and whether the password you type verifies.
// The password is typed at a prompt, so your shell cannot mangle characters like $ ! # ".
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { getDatabase } from '../db/database.mjs';
import { verifyPassword } from '../utils/crypto.mjs';
import { SERVER_CONFIG } from '../config.mjs';

const rl = readline.createInterface({ input, output });
const email = (await rl.question('Admin email: ')).trim().toLowerCase();
const password = await rl.question('Password (visible while typing): ');
rl.close();

const db = await getDatabase();
console.log('\n--- Environment seen by this script ---');
console.log('Database driver :', db.driver || 'sqlite');
console.log('Turso URL set   :', Boolean(SERVER_CONFIG.turso?.url));
console.log('Turso token set :', Boolean(SERVER_CONFIG.turso?.authToken));
if (SERVER_CONFIG.turso?.url) {
  try { console.log('Turso host      :', new URL(SERVER_CONFIG.turso.url.replace(/^libsql:/i, 'https:')).host); } catch { console.log('Turso URL is not a valid URL'); }
}

const all = await db.all('SELECT id, email, role, status, substr(password_hash,1,7) AS hash_prefix FROM admin_users');
console.log('\n--- admin_users rows ---');
console.table(all);

const row = await db.get('SELECT * FROM admin_users WHERE LOWER(email) = ?', email);
if (!row) {
  console.log(`\nRESULT: no admin with email "${email}". Compare with the rows above (typo? whitespace? wrong database?).`);
} else {
  console.log('\nstatus        :', row.status);
  console.log('hash format   :', String(row.password_hash).split(':').length === 3 && String(row.password_hash).startsWith('scrypt:') ? 'OK (scrypt:salt:key)' : 'WRONG - not a scrypt hash');
  const ok = await verifyPassword(password, row.password_hash);
  console.log('password match:', ok ? 'YES' : 'NO');
  if (!ok) console.log('RESULT: the password you typed does not match the stored hash. Re-run npm run admin:create with the password (see notes about quoting).');
  else if (row.status !== 'active') console.log('RESULT: password OK but account is inactive.');
  else console.log('RESULT: credentials are valid in THIS database. If login still fails on the site, the Render backend is using a different database or env.');
}
await db.close();
