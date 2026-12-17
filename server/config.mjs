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

function normalizeOrigin(raw) {
  const trimmed = String(raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed;
  }
}

const rawOrigins = [
  ...(process.env.APP_ORIGIN || 'http://localhost:5173').split(','),
  ...(process.env.ALLOWED_ORIGINS || '').split(','),
]
  .map(normalizeOrigin)
  .filter(Boolean);

const allowedOrigins = Array.from(new Set(rawOrigins.length > 0 ? rawOrigins : ['http://localhost:5173']));
const appOrigin = allowedOrigins[0];
const isHttpsOrigin = /^https:\/\//i.test(appOrigin);

export const SERVER_CONFIG = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  forceHttps: process.env.FORCE_HTTPS === 'true',
  // Cross-site cookies (SameSite=None; Secure) are needed when frontend is on Vercel and API is on Render
  crossOriginCookies:
    process.env.CROSS_ORIGIN_COOKIES === 'true' ||
    (nodeEnv === 'production' && isHttpsOrigin && Boolean(process.env.RENDER || process.env.CROSS_ORIGIN_COOKIES !== 'false')),
  port: Number(process.env.PORT || 4000),
  appOrigin,
  allowedOrigins,
  databasePath: path.resolve(
    projectRoot,
    process.env.DATABASE_PATH || './data/projapoti.db'
  ),
  uploadsDir: path.resolve(projectRoot, process.env.UPLOADS_DIR || './uploads'),
  turso: {
    url: (process.env.TURSO_DATABASE_URL || '').trim(),
    authToken: (process.env.TURSO_AUTH_TOKEN || '').trim(),
  },
  blobToken: (process.env.BLOB_READ_WRITE_TOKEN || '').trim().replace(/^["']|["']$/g, ''),
  sessionSecret,
  sessionCookieName: 'projapoti_session',
  adminSessionCookieName: 'projapoti_admin_session',
  adminSeed: {
    email: (process.env.ADMIN_SEED_EMAIL || '').trim(),
    password: process.env.ADMIN_SEED_PASSWORD || '',
    fullName: (process.env.ADMIN_SEED_NAME || 'Projapoti Owner').trim(),
  },
  countryCode: process.env.COUNTRY_CODE || 'US',
  currencyCode: process.env.CURRENCY_CODE || 'USD',
  currencySymbol: process.env.CURRENCY_SYMBOL || '$',
  smtp: {
    host: (process.env.SMTP_HOST || '').trim(),
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: (process.env.SMTP_USER || '').trim(),
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Projapoti Boutique <hello@projapoti.example.com>',
  },
  payments: {
    stripe: {
      secretKey: (process.env.STRIPE_SECRET_KEY || '').trim(),
      webhookSecret: (process.env.STRIPE_WEBHOOK_SECRET || '').trim(),
    },
  },
};
