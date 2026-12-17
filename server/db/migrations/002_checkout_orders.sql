-- Projapoti Milestone 5: Checkout, Delivery Zones, Saved Addresses, Payments & Order Management

-- Extend existing customer_addresses table from Milestone 4
ALTER TABLE customer_addresses ADD COLUMN alternative_phone TEXT;
ALTER TABLE customer_addresses ADD COLUMN delivery_instructions TEXT;

-- Configurable Delivery Zones (US & Legacy Compatibility)
CREATE TABLE IF NOT EXISTS delivery_zones (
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

CREATE INDEX IF NOT EXISTS idx_delivery_zones_active ON delivery_zones(is_active, sort_order);

-- Orders (with immutable delivery address snapshot & idempotency protection)
CREATE TABLE IF NOT EXISTS orders (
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

CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(order_status);

-- Order Line Items (purchase-time product snapshots)
CREATE TABLE IF NOT EXISTS order_items (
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

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

-- Order Status & Tracking Timeline
CREATE TABLE IF NOT EXISTS order_status_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  order_status TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  note TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'system',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_order_history_order_id ON order_status_history(order_id, created_at ASC);

-- Payment Transactions (no raw card/CVV fields stored)
CREATE TABLE IF NOT EXISTS payments (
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

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_provider_pid ON payments(provider_payment_id);

-- Future-compatible Inventory Transaction Audit Log
CREATE TABLE IF NOT EXISTS inventory_transactions (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id),
  order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
  quantity_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_inventory_tx_product ON inventory_transactions(product_id);
