-- Projapoti Milestone 6: Admin RBAC, Inventory History, CMS, Store Settings & Audit Logs

-- 1. Administrators & Role-Based Access Control (No public registration)
CREATE TABLE IF NOT EXISTS admin_users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'staff')),
  permissions_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  last_login_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_users_email ON admin_users(email);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin ON admin_sessions(admin_id);

CREATE TABLE IF NOT EXISTS admin_password_reset_tokens (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);

-- 2. Admin Activity Audit Log
CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id TEXT PRIMARY KEY,
  admin_id TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  action_type TEXT NOT NULL,
  affected_entity TEXT NOT NULL,
  affected_id TEXT,
  previous_value_json TEXT,
  new_value_json TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_logs_created ON admin_activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_logs_entity ON admin_activity_logs(affected_entity, affected_id);

-- 3. Extend Products for SKU, Low-Stock Threshold, Scheduled Discounts & Soft Archival
ALTER TABLE products ADD COLUMN sku TEXT;
ALTER TABLE products ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 5;
ALTER TABLE products ADD COLUMN discount_type TEXT;
ALTER TABLE products ADD COLUMN discount_start_at TEXT;
ALTER TABLE products ADD COLUMN discount_end_at TEXT;
ALTER TABLE products ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN updated_by TEXT;

-- 4. Extend Inventory Transactions for full stock movement audit trail
ALTER TABLE inventory_transactions ADD COLUMN variation_key TEXT NOT NULL DEFAULT '';
ALTER TABLE inventory_transactions ADD COLUMN previous_quantity INTEGER;
ALTER TABLE inventory_transactions ADD COLUMN new_quantity INTEGER;
ALTER TABLE inventory_transactions ADD COLUMN transaction_type TEXT NOT NULL DEFAULT 'manual_adjustment';
ALTER TABLE inventory_transactions ADD COLUMN admin_id TEXT;
ALTER TABLE inventory_transactions ADD COLUMN admin_email TEXT;

-- 5. Storefront CMS: Announcements, Promotional Banners & Store Settings
CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL,
  link_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS promotional_banners (
  id TEXT PRIMARY KEY,
  heading TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  link_url TEXT NOT NULL DEFAULT '/shop',
  display_order INTEGER NOT NULL DEFAULT 0,
  start_date TEXT,
  end_date TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS store_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
