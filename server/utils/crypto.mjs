import crypto from 'node:crypto';
import { SERVER_CONFIG } from '../config.mjs';

export function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      resolve(`scrypt:${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

export function verifyPassword(password, storedHash) {
  return new Promise((resolve) => {
    if (!storedHash || typeof storedHash !== 'string') return resolve(false);
    const parts = storedHash.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') return resolve(false);
    const [, salt, keyHex] = parts;
    const keyBuf = Buffer.from(keyHex, 'hex');

    crypto.scrypt(password, salt, keyBuf.length, (err, derivedKey) => {
      if (err || derivedKey.length !== keyBuf.length) return resolve(false);
      resolve(crypto.timingSafeEqual(keyBuf, derivedKey));
    });
  });
}

export function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function signSessionToken(sessionId) {
  const sig = crypto
    .createHmac('sha256', SERVER_CONFIG.sessionSecret)
    .update(sessionId)
    .digest('base64url');
  return `${sessionId}.${sig}`;
}

export function verifySignedSessionToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const dotIdx = rawToken.lastIndexOf('.');
  if (dotIdx <= 0) return null;
  const sessionId = rawToken.slice(0, dotIdx);
  const sig = rawToken.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', SERVER_CONFIG.sessionSecret)
    .update(sessionId)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  return sessionId;
}

export function buildVariationKey(selectedVariations) {
  if (!selectedVariations || typeof selectedVariations !== 'object') return '';
  const sortedEntries = Object.entries(selectedVariations)
    .filter(([, value]) => typeof value === 'string' && value.trim().length > 0)
    .map(([k, v]) => [k, v.trim()])
    .sort(([a], [b]) => a.localeCompare(b));
  return sortedEntries.length > 0 ? JSON.stringify(sortedEntries) : '';
}

export function sanitizeVariations(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof key === 'string' && typeof value === 'string' && value.trim()) {
      clean[key.trim().slice(0, 80)] = value.trim().slice(0, 120);
    }
  }
  return clean;
}

export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Normalizes US phone numbers to E.164 (`+1XXXXXXXXXX`), while also accepting
 * international E.164 (`+...`) numbers of 10-15 digits.
 */
export function normalizeUsPhone(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') return null;
  const compact = rawPhone.replace(/[\s\-().]/g, '').trim();
  if (!compact) return null;

  // 10-digit US local number (e.g., 2025550148)
  if (/^[2-9]\d{2}[2-9]\d{6}$/.test(compact) || /^\d{10}$/.test(compact)) {
    return `+1${compact}`;
  }
  // 11-digit starting with 1 (e.g., 12025550148)
  if (/^1\d{10}$/.test(compact)) {
    return `+${compact}`;
  }
  // Explicit +1 or international E.164 (+8..15 digits)
  if (/^\+[1-9]\d{7,14}$/.test(compact)) {
    return compact;
  }
  return null;
}

export const normalizePhoneNumber = normalizeUsPhone;

export function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}
