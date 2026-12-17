import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '..');

// Load .env if present (Node 24 built-in process.loadEnvFile)
const envPath = path.join(projectRoot, '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const nodeEnv = process.env.NODE_ENV || 'development';
let sessionSecret = process.env.SESSION_SECRET || '';

if (!sessionSecret) {
  if (nodeEnv === 'production') {
    throw new Error('SESSION_SECRET environment variable must be set in production.');
  }
  // Ephemeral local dev fallback (never exposed to client)
  sessionSecret = crypto.randomBytes(32).toString('hex');
}

export const SERVER_CONFIG = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  forceHttps: process.env.FORCE_HTTPS === 'true',
  port: Number(process.env.PORT || 4000),
  appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173',
  databasePath: path.resolve(
    projectRoot,
    process.env.DATABASE_PATH || './data/projapoti.db'
  ),
  uploadsDir: path.resolve(projectRoot, process.env.UPLOADS_DIR || './uploads'),
  sessionSecret,
  sessionCookieName: 'projapoti_session',
  adminSessionCookieName: 'projapoti_admin_session',
  adminSeed: {
    email: process.env.ADMIN_SEED_EMAIL || '',
    password: process.env.ADMIN_SEED_PASSWORD || '',
    fullName: process.env.ADMIN_SEED_NAME || 'Projapoti Owner',
  },
  countryCode: process.env.COUNTRY_CODE || 'BD',
  currencyCode: process.env.CURRENCY_CODE || 'BDT',
  currencySymbol: process.env.CURRENCY_SYMBOL || '৳',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Projapoti Boutique <no-reply@projapoti.example.com>',
  },
  payments: {
    bkash: {
      baseUrl: process.env.BKASH_BASE_URL || 'https://tokenized.sandbox.bka.sh/v1.2.0-beta',
      appKey: process.env.BKASH_APP_KEY || '',
      appSecret: process.env.BKASH_APP_SECRET || '',
      username: process.env.BKASH_USERNAME || '',
      password: process.env.BKASH_PASSWORD || '',
    },
    sslcommerz: {
      storeId: process.env.SSLCOMMERZ_STORE_ID || '',
      storePassword: process.env.SSLCOMMERZ_STORE_PASSWD || '',
      isSandbox: process.env.SSLCOMMERZ_IS_SANDBOX !== 'false',
    },
    nagad: {
      baseUrl: process.env.NAGAD_BASE_URL || '',
      merchantId: process.env.NAGAD_MERCHANT_ID || '',
      privateKey: process.env.NAGAD_MERCHANT_PRIVATE_KEY || '',
      pgPublicKey: process.env.NAGAD_PG_PUBLIC_KEY || '',
    },
    rocket: {
      baseUrl: process.env.ROCKET_BASE_URL || '',
      merchantId: process.env.ROCKET_MERCHANT_ID || '',
      apiKey: process.env.ROCKET_API_KEY || '',
    },
  },
};
