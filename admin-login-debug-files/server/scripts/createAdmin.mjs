import { getDatabase } from '../db/database.mjs';
import { seedCatalog } from '../db/seed.mjs';
import { ensureAdminAccount } from '../services/adminAuthService.mjs';

function parseCliArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i += 1;
      } else {
        args[key] = 'true';
      }
    }
  }
  return args;
}

const args = parseCliArgs(process.argv.slice(2));
const email = args.email || process.env.ADMIN_SEED_EMAIL;
const password = args.password || process.env.ADMIN_SEED_PASSWORD;
const fullName = args.name || process.env.ADMIN_SEED_NAME || 'Projapoti Owner';

if (!email || !password) {
  console.error(
    'Usage: npm run admin:create -- --email owner@projapoti.com --password YourStrongPassword1 --name "Owner Name"'
  );
  console.error('Or set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD in .env.');
  process.exit(1);
}

const db = await getDatabase();
await seedCatalog(db);

const admin = await ensureAdminAccount(db, {
  fullName,
  email,
  password,
  role: 'super_admin',
});

console.log('Super Admin initialized successfully:', {
  id: admin.id,
  email: admin.email,
  role: admin.role,
  databaseDriver: db.driver || 'sqlite',
});
await db.close();
