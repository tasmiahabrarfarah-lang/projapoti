import crypto from 'node:crypto';
import { SERVER_CONFIG } from '../config.mjs';
import {
  hashPassword,
  isValidEmail,
  sha256,
  signSessionToken,
  validatePasswordStrength,
  verifyPassword,
  verifySignedSessionToken,
} from '../utils/crypto.mjs';
import { HttpError } from '../utils/http.mjs';
import { isSmtpConfigured, sendPasswordResetEmail } from '../utils/mailer.mjs';

export const ADMIN_PERMISSIONS = [
  'products',
  'categories',
  'inventory',
  'orders',
  'customers',
  'promotions',
  'delivery',
  'analytics',
  'settings',
  'admins',
];

const ADMIN_SESSION_DAYS = 7;
const RESET_TOKEN_MINUTES = 30;

export function sanitizeAdminRow(row) {
  if (!row) return null;
  let permissions = [];
  try {
    permissions = JSON.parse(row.permissions_json || '[]');
  } catch {
    permissions = [];
  }
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    permissions: row.role === 'super_admin' ? [...ADMIN_PERMISSIONS] : permissions,
    status: row.status,
    lastLoginAt: row.last_login_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function hasAdminPermission(admin, permissionKey) {
  if (!admin || admin.status !== 'active') return false;
  if (admin.role === 'super_admin') return true;
  if (!permissionKey) return true;
  return Array.isArray(admin.permissions) && admin.permissions.includes(permissionKey);
}

export async function logAdminAction(
  db,
  { admin, actionType, affectedEntity, affectedId = null, previousValue = null, newValue = null }
) {
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO admin_activity_logs (
      id, admin_id, admin_email, action_type, affected_entity, affected_id,
      previous_value_json, new_value_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    `alog_${crypto.randomUUID()}`,
    admin.id,
    admin.email,
    actionType,
    affectedEntity,
    affectedId,
    previousValue !== null ? JSON.stringify(previousValue) : null,
    newValue !== null ? JSON.stringify(newValue) : null,
    now
  );
}

export async function createAdminSession(db, adminId) {
  const sessionId = crypto.randomBytes(24).toString('hex');
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + ADMIN_SESSION_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  await db.run(
    `INSERT INTO admin_sessions (id, admin_id, expires_at, created_at)
     VALUES (?, ?, ?, ?)`,
    sessionId,
    adminId,
    expiresAt,
    now.toISOString()
  );

  return {
    signedToken: signSessionToken(sessionId),
    maxAgeSeconds: ADMIN_SESSION_DAYS * 24 * 60 * 60,
    expiresAt,
  };
}

export async function getAuthenticatedAdmin(db, rawCookieToken) {
  const sessionId = verifySignedSessionToken(rawCookieToken);
  if (!sessionId) return null;

  const row = await db.get(
    `SELECT s.id AS session_id, s.expires_at, a.*
     FROM admin_sessions s
     JOIN admin_users a ON a.id = s.admin_id
     WHERE s.id = ? AND a.status = 'active'`,
    sessionId
  );

  if (!row) return null;

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await db.run('DELETE FROM admin_sessions WHERE id = ?', sessionId);
    return null;
  }

  return {
    sessionId: row.session_id,
    admin: sanitizeAdminRow(row),
  };
}

export async function deleteAdminSession(db, rawCookieToken) {
  const sessionId = verifySignedSessionToken(rawCookieToken);
  if (!sessionId) return;
  await db.run('DELETE FROM admin_sessions WHERE id = ?', sessionId);
}

export async function loginAdmin(db, payload) {
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!isValidEmail(email) || !password) {
    throw new HttpError(400, 'Please enter your administrator email and password.');
  }

  const row = await db.get('SELECT * FROM admin_users WHERE LOWER(email) = ?', email);
  if (!row) {
    console.warn(`[admin-login] FAILED: no admin with that email (db driver: ${db.driver || 'sqlite'})`);
    throw new HttpError(401, 'Invalid administrator credentials.', 'INVALID_CREDENTIALS');
  }
  if (row.status !== 'active') {
    throw new HttpError(403, 'This administrator account is inactive.', 'ADMIN_INACTIVE');
  }

  const valid = await verifyPassword(password, row.password_hash);
  if (!valid) {
    console.warn(`[admin-login] FAILED: password mismatch for existing admin (db driver: ${db.driver || 'sqlite'})`);
    throw new HttpError(401, 'Invalid administrator credentials.', 'INVALID_CREDENTIALS');
  }

  const now = new Date().toISOString();
  await db.run(
    'UPDATE admin_users SET last_login_at = ?, updated_at = ? WHERE id = ?',
    now,
    now,
    row.id
  );

  const updated = await db.get('SELECT * FROM admin_users WHERE id = ?', row.id);
  const admin = sanitizeAdminRow(updated);
  const session = await createAdminSession(db, admin.id);

  await logAdminAction(db, {
    admin,
    actionType: 'admin_login',
    affectedEntity: 'admin_user',
    affectedId: admin.id,
  });

  return { admin, session };
}

export async function ensureAdminAccount(
  db,
  { fullName, email, password, role = 'super_admin', permissions = [] }
) {
  const cleanEmail = email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    throw new Error('Valid admin email is required.');
  }
  const pwErr = validatePasswordStrength(password);
  if (pwErr) {
    throw new Error(pwErr);
  }

  const existing = await db.get('SELECT * FROM admin_users WHERE LOWER(email) = ?', cleanEmail);
  const now = new Date().toISOString();
  const passwordHash = await hashPassword(password);
  const cleanPermissions =
    role === 'super_admin'
      ? ADMIN_PERMISSIONS
      : permissions.filter((p) => ADMIN_PERMISSIONS.includes(p));

  if (existing) {
    await db.run(
      `UPDATE admin_users
       SET full_name = ?, password_hash = ?, role = ?, permissions_json = ?, status = 'active', updated_at = ?
       WHERE id = ?`,
      fullName.trim(),
      passwordHash,
      role,
      JSON.stringify(cleanPermissions),
      now,
      existing.id
    );
    return sanitizeAdminRow(await db.get('SELECT * FROM admin_users WHERE id = ?', existing.id));
  }

  const id = `adm_${crypto.randomUUID()}`;
  await db.run(
    `INSERT INTO admin_users (
      id, full_name, email, password_hash, role, permissions_json, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    id,
    fullName.trim(),
    cleanEmail,
    passwordHash,
    role,
    JSON.stringify(cleanPermissions),
    now,
    now
  );

  return sanitizeAdminRow(await db.get('SELECT * FROM admin_users WHERE id = ?', id));
}

export async function seedAdminFromEnvIfConfigured(db) {
  const { email, password, fullName } = SERVER_CONFIG.adminSeed;
  if (!email || !password) return null;
  const row = await db.get('SELECT COUNT(*) AS count FROM admin_users');
  if ((row?.count || 0) > 0) return null;
  return ensureAdminAccount(db, {
    fullName,
    email,
    password,
    role: 'super_admin',
    permissions: ADMIN_PERMISSIONS,
  });
}

export async function requestAdminPasswordReset(db, payload) {
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!isValidEmail(email)) {
    throw new HttpError(400, 'Please enter a valid administrator email.');
  }

  const admin = await db.get(
    "SELECT id, full_name, email FROM admin_users WHERE email = ? AND status = 'active'",
    email
  );
  const smtpConfigured = isSmtpConfigured();

  if (!admin) {
    return {
      emailDelivered: smtpConfigured,
      smtpConfigured,
      message: smtpConfigured
        ? 'If an administrator account matches that email, a reset link has been sent.'
        : 'Admin password reset token generation is ready, but SMTP email delivery is not configured yet.',
    };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_TOKEN_MINUTES * 60 * 1000).toISOString();

  await db.run(
    'DELETE FROM admin_password_reset_tokens WHERE admin_id = ? AND used_at IS NULL',
    admin.id
  );
  await db.run(
    `INSERT INTO admin_password_reset_tokens (id, admin_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
    `arst_${crypto.randomUUID()}`,
    admin.id,
    tokenHash,
    expiresAt,
    now.toISOString()
  );

  const resetUrl = `${SERVER_CONFIG.appOrigin}/admin/reset-password?token=${rawToken}`;
  if (!smtpConfigured) {
    return {
      emailDelivered: false,
      smtpConfigured: false,
      message:
        'SMTP email delivery is not configured yet (set SMTP_* variables in .env for live emails).',
      ...(SERVER_CONFIG.isProduction ? {} : { devResetUrl: resetUrl }),
    };
  }

  await sendPasswordResetEmail({
    toEmail: admin.email,
    fullName: admin.full_name,
    resetUrl,
  });

  return {
    emailDelivered: true,
    smtpConfigured: true,
    message: 'If an administrator account matches that email, a reset link has been sent.',
  };
}

export async function resetAdminPasswordWithToken(db, payload) {
  const token = typeof payload.token === 'string' ? payload.token.trim() : '';
  const newPassword = typeof payload.newPassword === 'string' ? payload.newPassword : '';
  const confirmNewPassword =
    typeof payload.confirmNewPassword === 'string' ? payload.confirmNewPassword : '';

  if (!token) throw new HttpError(400, 'Reset token is missing.');
  const pwErr = validatePasswordStrength(newPassword);
  if (pwErr) throw new HttpError(400, pwErr);
  if (newPassword !== confirmNewPassword) {
    throw new HttpError(400, 'Passwords do not match.');
  }

  const row = await db.get(
    'SELECT * FROM admin_password_reset_tokens WHERE token_hash = ?',
    sha256(token)
  );
  if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
    throw new HttpError(400, 'This reset link is invalid or has expired.');
  }

  const nextHash = await hashPassword(newPassword);
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx.run(
      'UPDATE admin_users SET password_hash = ?, updated_at = ? WHERE id = ?',
      nextHash,
      now,
      row.admin_id
    );
    await tx.run('UPDATE admin_password_reset_tokens SET used_at = ? WHERE id = ?', now, row.id);
    await tx.run('DELETE FROM admin_sessions WHERE admin_id = ?', row.admin_id);
  });
}

export async function listAdmins(db) {
  const rows = await db.all('SELECT * FROM admin_users ORDER BY created_at ASC');
  return rows.map(sanitizeAdminRow);
}

export async function createStaffAdmin(db, actingAdmin, payload) {
  const fullName = typeof payload.fullName === 'string' ? payload.fullName.trim() : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';
  const role = payload.role === 'super_admin' ? 'super_admin' : 'staff';
  const permissions = Array.isArray(payload.permissions) ? payload.permissions : [];

  if (fullName.length < 2) throw new HttpError(400, 'Please enter administrator full name.');
  if (!isValidEmail(email)) throw new HttpError(400, 'Please enter a valid email.');
  const pwErr = validatePasswordStrength(password);
  if (pwErr) throw new HttpError(400, pwErr);

  const existing = await db.get('SELECT id FROM admin_users WHERE email = ?', email);
  if (existing) throw new HttpError(409, 'An administrator with this email already exists.');

  const created = await ensureAdminAccount(db, {
    fullName,
    email,
    password,
    role,
    permissions,
  });

  await logAdminAction(db, {
    admin: actingAdmin,
    actionType: 'admin_created',
    affectedEntity: 'admin_user',
    affectedId: created.id,
    newValue: { email: created.email, role: created.role, permissions: created.permissions },
  });

  return created;
}

export async function updateStaffAdminPermissions(db, actingAdmin, targetAdminId, payload) {
  const target = await db.get('SELECT * FROM admin_users WHERE id = ?', targetAdminId);
  if (!target) throw new HttpError(404, 'Administrator account not found.');

  if (target.id === actingAdmin.id && payload.status === 'inactive') {
    throw new HttpError(400, 'You cannot deactivate your own active administrator account.');
  }

  const prev = sanitizeAdminRow(target);
  const nextRole =
    payload.role === 'super_admin' || payload.role === 'staff' ? payload.role : target.role;
  const nextStatus =
    payload.status === 'active' || payload.status === 'inactive' ? payload.status : target.status;
  const nextPerms = Array.isArray(payload.permissions)
    ? payload.permissions.filter((p) => ADMIN_PERMISSIONS.includes(p))
    : prev.permissions;

  const now = new Date().toISOString();
  await db.run(
    `UPDATE admin_users
     SET role = ?, permissions_json = ?, status = ?, updated_at = ?
     WHERE id = ?`,
    nextRole,
    JSON.stringify(nextRole === 'super_admin' ? ADMIN_PERMISSIONS : nextPerms),
    nextStatus,
    now,
    targetAdminId
  );

  if (nextStatus === 'inactive') {
    await db.run('DELETE FROM admin_sessions WHERE admin_id = ?', targetAdminId);
  }

  const updated = sanitizeAdminRow(
    await db.get('SELECT * FROM admin_users WHERE id = ?', targetAdminId)
  );

  await logAdminAction(db, {
    admin: actingAdmin,
    actionType: 'admin_permissions_updated',
    affectedEntity: 'admin_user',
    affectedId: targetAdminId,
    previousValue: { role: prev.role, permissions: prev.permissions, status: prev.status },
    newValue: { role: updated.role, permissions: updated.permissions, status: updated.status },
  });

  return updated;
}

export async function listAdminActivityLogs(db, { limit = 50, entity = 'all' } = {}) {
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 50));
  const where = entity && entity !== 'all' ? 'WHERE affected_entity = ?' : '';
  const params = entity && entity !== 'all' ? [entity, safeLimit] : [safeLimit];

  const rows = await db.all(
    `SELECT * FROM admin_activity_logs ${where} ORDER BY created_at DESC LIMIT ?`,
    ...params
  );

  return rows.map((r) => ({
    id: r.id,
    adminId: r.admin_id,
    adminEmail: r.admin_email,
    actionType: r.action_type,
    affectedEntity: r.affected_entity,
    affectedId: r.affected_id,
    previousValue: r.previous_value_json ? JSON.parse(r.previous_value_json) : null,
    newValue: r.new_value_json ? JSON.parse(r.new_value_json) : null,
    createdAt: r.created_at,
  }));
}
