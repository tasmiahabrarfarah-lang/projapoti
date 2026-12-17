import crypto from 'node:crypto';
import { HttpError } from '../utils/http.mjs';
import { logAdminAction } from './adminAuthService.mjs';
import { computeEffectiveAvailability, mapProductRow } from './catalogService.mjs';

const VALID_TX_TYPES = new Set([
  'initial_stock',
  'restock',
  'manual_adjustment',
  'order_deduction',
  'order_cancellation_restock',
  'return_restock',
  'correction',
]);

export function getInventoryOverview(db, { filter = 'all', q = '' } = {}) {
  let products = db
    .prepare('SELECT * FROM products WHERE COALESCE(is_archived, 0) = 0 ORDER BY stock_quantity ASC, name ASC')
    .all()
    .map(mapProductRow);

  if (q.trim()) {
    const needle = q.trim().toLowerCase();
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.sku.toLowerCase().includes(needle) ||
        p.id.toLowerCase().includes(needle)
    );
  }

  const lowStockAlerts = [];
  const outOfStockAlerts = [];
  const unavailableVariationAlerts = [];

  for (const p of products) {
    if (p.stockQuantity <= 0 || p.availabilityStatus === 'out_of_stock') {
      outOfStockAlerts.push({ productId: p.id, name: p.name, sku: p.sku, stockQuantity: p.stockQuantity });
    } else if (p.stockQuantity <= p.lowStockThreshold) {
      lowStockAlerts.push({
        productId: p.id,
        name: p.name,
        sku: p.sku,
        stockQuantity: p.stockQuantity,
        threshold: p.lowStockThreshold,
      });
    }

    for (const group of p.variations || []) {
      for (const opt of group.options) {
        if (typeof opt !== 'string' && (opt.available === false || (opt.stock !== undefined && opt.stock <= 0))) {
          unavailableVariationAlerts.push({
            productId: p.id,
            productName: p.name,
            label: group.label,
            option: opt.value,
            stock: opt.stock ?? 0,
          });
        }
      }
    }
  }

  let filtered = products;
  if (filter === 'low_stock') {
    filtered = products.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold);
  } else if (filter === 'out_of_stock') {
    filtered = products.filter((p) => p.stockQuantity <= 0 || p.availabilityStatus === 'out_of_stock');
  } else if (filter === 'unavailable') {
    filtered = products.filter((p) => !p.isActive || p.availabilityStatus === 'coming_soon' || p.availabilityStatus === 'out_of_stock');
  }

  return {
    items: filtered,
    alerts: {
      lowStock: lowStockAlerts,
      outOfStock: outOfStockAlerts,
      unavailableVariations: unavailableVariationAlerts,
    },
  };
}

export function adjustProductInventory(db, admin, productId, payload) {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!row) throw new HttpError(404, 'Product not found.');

  const mode = payload.mode || 'set'; // 'add' | 'reduce' | 'set'
  const amount = Math.floor(Number(payload.quantity) || 0);
  const transactionType = VALID_TX_TYPES.has(payload.transactionType)
    ? payload.transactionType
    : mode === 'add'
      ? 'restock'
      : 'manual_adjustment';
  const reason =
    typeof payload.reason === 'string' && payload.reason.trim()
      ? payload.reason.trim().slice(0, 240)
      : 'Inventory update by administrator';

  const prevQty = row.stock_quantity;
  let nextQty = prevQty;
  if (mode === 'add') {
    if (amount <= 0) throw new HttpError(400, 'Restock quantity must be greater than 0.');
    nextQty = prevQty + amount;
  } else if (mode === 'reduce') {
    if (amount <= 0) throw new HttpError(400, 'Reduction quantity must be greater than 0.');
    nextQty = Math.max(0, prevQty - amount);
  } else if (mode === 'set') {
    if (amount < 0) throw new HttpError(400, 'Stock quantity cannot be negative.');
    nextQty = amount;
  }

  const nextThreshold =
    payload.lowStockThreshold !== undefined
      ? Math.max(0, Math.floor(Number(payload.lowStockThreshold) || 0))
      : row.low_stock_threshold ?? 5;

  let nextAvailability = row.availability_status;
  if (payload.markUnavailable === true) {
    nextAvailability = 'out_of_stock';
  } else if (payload.reactivate === true && nextQty > 0) {
    nextAvailability = computeEffectiveAvailability(nextQty, 'in_stock', nextThreshold);
  } else {
    nextAvailability = computeEffectiveAvailability(
      nextQty,
      row.availability_status === 'coming_soon' && nextQty === 0 ? 'coming_soon' : 'in_stock',
      nextThreshold
    );
  }

  // Optional variation stock update
  let nextVariationsJson = row.variations_json;
  const variationKey = typeof payload.variationKey === 'string' ? payload.variationKey.trim() : '';
  if (Array.isArray(payload.variations)) {
    nextVariationsJson = JSON.stringify(payload.variations);
  }

  const now = new Date().toISOString();
  const delta = nextQty - prevQty;

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(
      `UPDATE products
       SET stock_quantity = ?, low_stock_threshold = ?, availability_status = ?,
           variations_json = ?, is_active = ?, updated_by = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      nextQty,
      nextThreshold,
      nextAvailability,
      nextVariationsJson,
      payload.reactivate === true ? 1 : row.is_active,
      admin.email,
      now,
      productId
    );

    db.prepare(
      `INSERT INTO inventory_transactions (
        id, product_id, variation_key, previous_quantity, quantity_delta, new_quantity,
        transaction_type, reason, admin_id, admin_email, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `inv_${crypto.randomUUID()}`,
      productId,
      variationKey,
      prevQty,
      delta,
      nextQty,
      transactionType,
      reason,
      admin.id,
      admin.email,
      now
    );

    logAdminAction(db, {
      admin,
      actionType: 'inventory_adjusted',
      affectedEntity: 'product',
      affectedId: productId,
      previousValue: { stockQuantity: prevQty, availabilityStatus: row.availability_status },
      newValue: { stockQuantity: nextQty, availabilityStatus: nextAvailability, reason },
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return mapProductRow(db.prepare('SELECT * FROM products WHERE id = ?').get(productId));
}

export function listInventoryMovements(db, { productId = 'all', limit = 60 } = {}) {
  const safeLimit = Math.max(1, Math.min(200, Number(limit) || 60));
  const where = productId && productId !== 'all' ? 'WHERE it.product_id = ?' : '';
  const params = productId && productId !== 'all' ? [productId, safeLimit] : [safeLimit];

  const rows = db
    .prepare(
      `SELECT it.*, p.name AS product_name, p.sku AS product_sku
       FROM inventory_transactions it
       LEFT JOIN products p ON p.id = it.product_id
       ${where}
       ORDER BY it.created_at DESC
       LIMIT ?`
    )
    .all(...params);

  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productName: r.product_name || r.product_id,
    productSku: r.product_sku || '',
    variationKey: r.variation_key || '',
    orderId: r.order_id || null,
    previousQuantity: r.previous_quantity ?? null,
    quantityDelta: r.quantity_delta,
    newQuantity: r.new_quantity ?? null,
    transactionType: r.transaction_type || 'manual_adjustment',
    reason: r.reason,
    adminEmail: r.admin_email || 'system',
    createdAt: r.created_at,
  }));
}
