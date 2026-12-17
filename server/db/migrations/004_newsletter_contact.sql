-- Milestone 7: Newsletter Subscribers, Contact Messages & Performance Indexes

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'subscribed',
  source TEXT NOT NULL DEFAULT 'storefront',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_newsletter_email ON newsletter_subscribers(email);
CREATE INDEX IF NOT EXISTS idx_contact_created_at ON contact_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_storefront_filter ON products(is_archived, is_active, category_slug);
CREATE INDEX IF NOT EXISTS idx_orders_analytics_period ON orders(created_at, order_status, payment_status);
CREATE INDEX IF NOT EXISTS idx_admin_logs_entity_time ON admin_activity_logs(affected_entity, created_at DESC);
