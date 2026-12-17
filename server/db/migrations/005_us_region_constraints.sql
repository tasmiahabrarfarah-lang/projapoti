-- Milestone 8 (US & Stripe Alignment): Upgrade delivery_zones & orders CHECK constraints + decimal USD columns

CREATE TABLE _mig_delivery_zones AS SELECT * FROM delivery_zones;
CREATE TABLE _mig_orders AS SELECT * FROM orders;
CREATE TABLE _mig_order_items AS SELECT * FROM order_items;
CREATE TABLE _mig_order_status_history AS SELECT * FROM order_status_history;
CREATE TABLE _mig_payments AS SELECT * FROM payments;
CREATE TABLE _mig_inventory_transactions AS SELECT * FROM inventory_transactions;

DROP TABLE inventory_transactions;
DROP TABLE payments;
DROP TABLE order_status_history;
DROP TABLE order_items;
DROP TABLE orders;
DROP TABLE delivery_zones;

CREATE TABLE delivery_zones (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  zone_type TEXT NOT NULL CHECK (zone_type IN ('local_metro', 'us_standard', 'us_express', 'inside_dhaka', 'suburban_dhaka', 'outside_dhaka', 'custom')),
  delivery_charge REAL NOT NULL CHECK (delivery_charge >= 0),
  estimated_range TEXT,
  conditions TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_delivery_zones_active ON delivery_zones(is_active, sort_order);

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  guest_access_token_hash TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  delivery_address_json TEXT NOT NULL,
  delivery_zone_id TEXT NOT NULL REFERENCES delivery_zones(id),
  delivery_zone_name TEXT NOT NULL,
  delivery_charge REAL NOT NULL CHECK (delivery_charge >= 0),
  estimated_delivery_text TEXT,
  product_subtotal REAL NOT NULL CHECK (product_subtotal >= 0),
  discount_amount REAL NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  final_total REAL NOT NULL CHECK (final_total >= 0),
  total_quantity INTEGER NOT NULL CHECK (total_quantity >= 1),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cod', 'stripe', 'bkash', 'nagad', 'rocket', 'sslcommerz')),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('Pending', 'Paid', 'Failed', 'Cancelled', 'Refunded', 'Partially Refunded')),
  order_status TEXT NOT NULL CHECK (order_status IN ('Pending Confirmation', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled')),
  customer_notes TEXT,
  cancellation_reason TEXT,
  cancelled_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_orders_customer_id ON orders(customer_id, created_at DESC);
CREATE INDEX idx_orders_order_number ON orders(order_number);
CREATE INDEX idx_orders_status ON orders(order_status);
CREATE INDEX idx_orders_analytics_period ON orders(created_at, order_status, payment_status);

CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name_snapshot TEXT NOT NULL,
  product_slug_snapshot TEXT NOT NULL,
  product_image_snapshot TEXT NOT NULL,
  selected_variations_json TEXT NOT NULL DEFAULT '{}',
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  unit_price_at_purchase REAL NOT NULL CHECK (unit_price_at_purchase >= 0),
  original_unit_price_at_purchase REAL,
  discount_at_purchase REAL NOT NULL DEFAULT 0 CHECK (discount_at_purchase >= 0),
  item_subtotal REAL NOT NULL CHECK (item_subtotal >= 0)
);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);

CREATE TABLE order_status_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_status TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  note TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL
);
CREATE INDEX idx_order_history_order_id ON order_status_history(order_id, created_at ASC);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  payment_provider TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  provider_transaction_ref TEXT,
  provider_payment_id TEXT,
  amount REAL NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  payment_status TEXT NOT NULL CHECK (payment_status IN ('Pending', 'Paid', 'Failed', 'Cancelled', 'Refunded', 'Partially Refunded')),
  provider_response_json TEXT,
  initiated_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE INDEX idx_payments_order_id ON payments(order_id);
CREATE INDEX idx_payments_provider_pid ON payments(provider_payment_id);

CREATE TABLE inventory_transactions (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
  quantity_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  variation_key TEXT NOT NULL DEFAULT '',
  previous_quantity INTEGER,
  new_quantity INTEGER,
  transaction_type TEXT NOT NULL DEFAULT 'manual_adjustment',
  admin_id TEXT,
  admin_email TEXT
);
CREATE INDEX idx_inventory_tx_product ON inventory_transactions(product_id);

INSERT INTO delivery_zones SELECT * FROM _mig_delivery_zones;
INSERT INTO orders SELECT * FROM _mig_orders;
INSERT INTO order_items SELECT * FROM _mig_order_items;
INSERT INTO order_status_history SELECT * FROM _mig_order_status_history;
INSERT INTO payments SELECT * FROM _mig_payments;
INSERT INTO inventory_transactions SELECT * FROM _mig_inventory_transactions;

DROP TABLE _mig_inventory_transactions;
DROP TABLE _mig_payments;
DROP TABLE _mig_order_status_history;
DROP TABLE _mig_order_items;
DROP TABLE _mig_orders;
DROP TABLE _mig_delivery_zones;
