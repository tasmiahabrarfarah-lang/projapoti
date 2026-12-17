import crypto from 'node:crypto';
import { SERVER_CONFIG } from '../config.mjs';
import {
  hashPassword,
  isValidEmail,
  normalizeBangladeshPhone,
  sha256,
  signSessionToken,
  validatePasswordStrength,
  verifyPassword,
  verifySignedSessionToken,
} from '../utils/crypto.mjs';
import { HttpError } from '../utils/http.mjs';
import { isSmtpConfigured, sendPasswordResetEmail } from '../utils/mailer.mjs';

const STANDARD_SESSION_DAYS = 1;
const REMEMBER_ME_SESSION_DAYS = 30;
const RESET_TOKEN_MINUTES = 30;

export function sanitizeCustomerRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || '',
    profileImage: row.profile_image || '',
    status: row.status,
    emailVerified: Boolean(row.email_verified),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createSessionForCustomer(db, customerId, rememberMe = false) {
  const sessionId = crypto.randomBytes(24).toString('hex');
  const now = new Date();
  const days = rememberMe ? REMEMBER_ME_SESSION_DAYS : STANDARD_SESSION_DAYS;
  const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(
    `INSERT INTO sessions (id, customer_id, remember_me, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(sessionId, customerId, rememberMe ? 1 : 0, expiresAt, now.toISOString());

  return {
    signedToken: signSessionToken(sessionId),
    maxAgeSeconds: days * 24 * 60 * 60,
    expiresAt,
  };
}

export function getAuthenticatedCustomer(db, rawCookieToken) {
  const sessionId = verifySignedSessionToken(rawCookieToken);
  if (!sessionId) return null;

  const row = db
    .prepare(
      `SELECT s.id AS session_id, s.expires_at, c.*
       FROM sessions s
       JOIN customers c ON c.id = s.customer_id
       WHERE s.id = ? AND c.status = 'active'`
    )
    .get(sessionId);

  if (!row) return null;

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
    return null;
  }

  return {
    sessionId: row.session_id,
    customer: sanitizeCustomerRow(row),
  };
}

export function deleteSession(db, rawCookieToken) {
  const sessionId = verifySignedSessionToken(rawCookieToken);
  if (!sessionId) return;
  db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
}

export async function registerCustomer(db, payload) {
  const fullName = typeof payload.fullName === 'string' ? payload.fullName.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';
  const confirmPassword =
    typeof payload.confirmPassword === 'string' ? payload.confirmPassword : '';
  const rawPhone = typeof payload.phone === 'string' ? payload.phone.trim() : '';
  const acceptedTerms = Boolean(payload.acceptedTerms);

  if (fullName.length < 2 || fullName.length > 100) {
    throw new HttpError(400, 'Please enter your full name (2–100 characters).');
  }
  if (!isValidEmail(email)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  const passwordIssue = validatePasswordStrength(password);
  if (passwordIssue) {
    throw new HttpError(400, passwordIssue);
  }
  if (password !== confirmPassword) {
    throw new HttpError(400, 'Password and confirmation password do not match.');
  }
  if (!acceptedTerms) {
    throw new HttpError(400, 'Please accept the Terms & Conditions and Privacy Policy.');
  }

  let normalizedPhone = null;
  if (rawPhone) {
    normalizedPhone = normalizeBangladeshPhone(rawPhone);
    if (!normalizedPhone) {
      throw new HttpError(
        400,
        'Please enter a valid Bangladesh phone number (e.g., 017XXXXXXXX or +88017XXXXXXXX).'
      );
    }
  }

  const existing = db.prepare('SELECT id FROM customers WHERE email = ?').get(email);
  if (existing) {
    throw new HttpError(
      409,
      'An account with this email address already exists. Please log in instead.',
      'EMAIL_EXISTS'
    );
  }

  const passwordHash = await hashPassword(password);
  const customerId = `cust_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO customers (id, full_name, email, phone, password_hash, status, email_verified, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', 0, ?, ?)`
  ).run(customerId, fullName, email, normalizedPhone, passwordHash, now, now);

  const customerRow = db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId);
  const session = createSessionForCustomer(db, customerId, true);

  return {
    customer: sanitizeCustomerRow(customerRow),
    session,
  };
}

export async function loginCustomer(db, payload) {
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';
  const rememberMe = Boolean(payload.rememberMe);

  if (!isValidEmail(email) || !password) {
    throw new HttpError(400, 'Please provide both your email address and password.');
  }

  const customerRow = db.prepare('SELECT * FROM customers WHERE email = ?').get(email);
  if (!customerRow) {
    throw new HttpError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (customerRow.status !== 'active') {
    throw new HttpError(403, 'This account is currently inactive.', 'ACCOUNT_INACTIVE');
  }

  const valid = await verifyPassword(password, customerRow.password_hash);
  if (!valid) {
    throw new HttpError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const session = createSessionForCustomer(db, customerRow.id, rememberMe);

  return {
    customer: sanitizeCustomerRow(customerRow),
    session,
  };
}

export function updateCustomerProfile(db, customerId, payload) {
  const fullName = typeof payload.fullName === 'string' ? payload.fullName.trim() : '';
  const rawPhone = typeof payload.phone === 'string' ? payload.phone.trim() : '';
  const profileImage =
    typeof payload.profileImage === 'string' ? payload.profileImage.trim() : '';

  if (fullName.length < 2 || fullName.length > 100) {
    throw new HttpError(400, 'Full name must be between 2 and 100 characters.');
  }

  let normalizedPhone = null;
  if (rawPhone) {
    normalizedPhone = normalizeBangladeshPhone(rawPhone);
    if (!normalizedPhone) {
      throw new HttpError(
        400,
        'Please enter a valid Bangladesh phone number (e.g., 017XXXXXXXX or +88017XXXXXXXX).'
      );
    }
  }

  if (profileImage) {
    const isSafeUrl =
      profileImage.startsWith('https://') ||
      profileImage.startsWith('http://') ||
      profileImage.startsWith('/images/');
    if (!isSafeUrl || profileImage.length > 500) {
      throw new HttpError(400, 'Profile image must be a valid HTTP(S) URL or boutique image path.');
    }
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE customers
     SET full_name = ?, phone = ?, profile_image = ?, updated_at = ?
     WHERE id = ?`
  ).run(fullName, normalizedPhone, profileImage || null, now, customerId);

  const updated = db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId);
  return sanitizeCustomerRow(updated);
}

export async function changeCustomerPassword(db, customerId, currentSessionId, payload) {
  const currentPassword =
    typeof payload.currentPassword === 'string' ? payload.currentPassword : '';
  const newPassword = typeof payload.newPassword === 'string' ? payload.newPassword : '';
  const confirmNewPassword =
    typeof payload.confirmNewPassword === 'string' ? payload.confirmNewPassword : '';

  if (!currentPassword) {
    throw new HttpError(400, 'Please enter your current password.');
  }
  const strengthIssue = validatePasswordStrength(newPassword);
  if (strengthIssue) {
    throw new HttpError(400, strengthIssue);
  }
  if (newPassword !== confirmNewPassword) {
    throw new HttpError(400, 'New password and confirmation do not match.');
  }

  const customerRow = db.prepare('SELECT * FROM customers WHERE id = ?').get(customerId);
  if (!customerRow) {
    throw new HttpError(404, 'Customer account not found.');
  }

  const valid = await verifyPassword(currentPassword, customerRow.password_hash);
  if (!valid) {
    throw new HttpError(401, 'Current password is incorrect.', 'INVALID_PASSWORD');
  }

  const nextHash = await hashPassword(newPassword);
  const now = new Date().toISOString();

  db.prepare('UPDATE customers SET password_hash = ?, updated_at = ? WHERE id = ?').run(
    nextHash,
    now,
    customerId
  );

  // Invalidate any other active sessions on password change
  db.prepare('DELETE FROM sessions WHERE customer_id = ? AND id != ?').run(
    customerId,
    currentSessionId
  );
}

export async function requestPasswordReset(db, payload) {
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!isValidEmail(email)) {
    throw new HttpError(400, 'Please enter a valid registered email address.');
  }

  const customer = db
    .prepare("SELECT id, full_name, email FROM customers WHERE email = ? AND status = 'active'")
    .get(email);

  const smtpConfigured = isSmtpConfigured();

  // Always return uniform message if customer does not exist to prevent email enumeration
  if (!customer) {
    return {
      emailDelivered: smtpConfigured,
      smtpConfigured,
      message: smtpConfigured
        ? 'If an account matches that email, a password reset link has been sent.'
        : 'Password reset token handling is ready, but SMTP email delivery is not configured on this server yet.',
    };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_TOKEN_MINUTES * 60 * 1000).toISOString();

  // Invalidate prior unused reset tokens for this customer
  db.prepare('DELETE FROM password_reset_tokens WHERE customer_id = ? AND used_at IS NULL').run(
    customer.id
  );

  db.prepare(
    `INSERT INTO password_reset_tokens (id, customer_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(`rst_${crypto.randomUUID()}`, customer.id, tokenHash, expiresAt, now.toISOString());

  const resetUrl = `${SERVER_CONFIG.appOrigin}/reset-password?token=${rawToken}`;

  if (!smtpConfigured) {
    return {
      emailDelivered: false,
      smtpConfigured: false,
      message:
        'SMTP email delivery is not configured yet (set SMTP_HOST, SMTP_USER, SMTP_PASS in .env to send real emails).',
      // Expose preview link only in non-production local environments when SMTP is unconfigured
      ...(SERVER_CONFIG.isProduction ? {} : { devResetUrl: resetUrl }),
    };
  }

  try {
    await sendPasswordResetEmail({
      toEmail: customer.email,
      fullName: customer.full_name,
      resetUrl,
    });
    return {
      emailDelivered: true,
      smtpConfigured: true,
      message: 'If an account matches that email, a password reset link has been sent.',
    };
  } catch (err) {
    throw new HttpError(
      502,
      `Unable to dispatch reset email through configured SMTP server: ${err.message}`,
      'SMTP_DELIVERY_FAILED'
    );
  }
}

export async function resetPasswordWithToken(db, payload) {
  const token = typeof payload.token === 'string' ? payload.token.trim() : '';
  const newPassword = typeof payload.newPassword === 'string' ? payload.newPassword : '';
  const confirmNewPassword =
    typeof payload.confirmNewPassword === 'string' ? payload.confirmNewPassword : '';

  if (!token) {
    throw new HttpError(400, 'Password reset token is missing.');
  }
  const strengthIssue = validatePasswordStrength(newPassword);
  if (strengthIssue) {
    throw new HttpError(400, strengthIssue);
  }
  if (newPassword !== confirmNewPassword) {
    throw new HttpError(400, 'New password and confirmation do not match.');
  }

  const tokenHash = sha256(token);
  const row = db
    .prepare('SELECT * FROM password_reset_tokens WHERE token_hash = ?')
    .get(tokenHash);

  if (!row) {
    throw new HttpError(400, 'This password reset link is invalid.', 'INVALID_RESET_TOKEN');
  }
  if (row.used_at) {
    throw new HttpError(400, 'This password reset link has already been used.', 'USED_RESET_TOKEN');
  }
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    throw new HttpError(400, 'This password reset link has expired. Please request a new one.', 'EXPIRED_RESET_TOKEN');
  }

  const nextHash = await hashPassword(newPassword);
  const now = new Date().toISOString();

  db.exec('BEGIN;');
  try {
    db.prepare('UPDATE customers SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      nextHash,
      now,
      row.customer_id
    );
    db.prepare('UPDATE password_reset_tokens SET used_at = ? WHERE id = ?').run(now, row.id);
    db.prepare('DELETE FROM sessions WHERE customer_id = ?').run(row.customer_id);
    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
