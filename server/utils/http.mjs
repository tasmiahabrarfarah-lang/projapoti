import { SERVER_CONFIG } from '../config.mjs';

export class HttpError extends Error {
  constructor(status, message, code = 'BAD_REQUEST') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function parseCookies(req) {
  const header = req.headers.cookie;
  const cookies = {};
  if (!header) return cookies;

  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

export function serializeSessionCookie(
  value,
  maxAgeSeconds,
  cookieName = SERVER_CONFIG.sessionCookieName
) {
  const sameSite = SERVER_CONFIG.isProduction && SERVER_CONFIG.crossOriginCookies ? 'None' : 'Lax';
  const parts = [
    `${cookieName}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `SameSite=${sameSite}`,
  ];
  if (SERVER_CONFIG.isProduction || sameSite === 'None') {
    parts.push('Secure');
  }
  if (typeof maxAgeSeconds === 'number') {
    parts.push(`Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`);
  }
  return parts.join('; ');
}

export async function readJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new HttpError(413, 'Request body is too large.', 'PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(raw));
      } catch {
        reject(new HttpError(400, 'Invalid JSON request payload.', 'INVALID_JSON'));
      }
    });
    req.on('error', () => reject(new HttpError(400, 'Unable to read request stream.')));
  });
}

export async function readFormOrJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new HttpError(413, 'Request body is too large.', 'PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      const raw = Buffer.concat(chunks).toString('utf8');
      const contentType = req.headers['content-type'] || '';
      if (contentType.includes('application/x-www-form-urlencoded')) {
        return resolve(Object.fromEntries(new URLSearchParams(raw).entries()));
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new HttpError(400, 'Invalid request payload.', 'INVALID_BODY'));
      }
    });
    req.on('error', () => reject(new HttpError(400, 'Unable to read request stream.')));
  });
}

export function buildSecurityHeaders({ noStore = false } = {}) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  if (SERVER_CONFIG.isProduction) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  if (noStore) {
    headers['Cache-Control'] = 'no-store';
  }
  return headers;
}

export function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    ...buildSecurityHeaders({ noStore: true }),
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * Sliding window rate limiter with periodic key pruning for sensitive endpoints.
 */
export function createRateLimiter({ windowMs, maxRequests }) {
  const hits = new Map();

  return function checkRateLimit(key) {
    const now = Date.now();
    const cutoff = now - windowMs;

    if (hits.size > 2000) {
      for (const [entryKey, list] of hits.entries()) {
        if (!list.some((ts) => ts > cutoff)) {
          hits.delete(entryKey);
        }
      }
    }

    const timestamps = (hits.get(key) || []).filter((ts) => ts > cutoff);
    if (timestamps.length >= maxRequests) {
      throw new HttpError(
        429,
        'Too many attempts. Please wait a moment and try again.',
        'RATE_LIMITED'
      );
    }
    timestamps.push(now);
    hits.set(key, timestamps);
  };
}
