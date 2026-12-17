import crypto from 'node:crypto';
import { buildVariationKey } from '../utils/crypto.mjs';
import { HttpError } from '../utils/http.mjs';
import { sendOrderNotificationEmail } from '../utils/mailer.mjs';
import { logAdminAction } from './adminAuthService.mjs';
import { mapOrderRow, ORDER_STATUSES } from './orderService.mjs';

const ALLOWED_TRANSITIONS = {
  'Pending Confirmation': ['Confirmed', 'Processing', 'Cancelled'],
  Confirmed: ['Processing', 'Shipped', 'Cancelled'],
  Processing: ['Shipped', 'Out for Delivery', 'Cancelled'],
  Shipped: ['Out for Delivery', 'Delivered'],
  'Out for Delivery': ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

export function listAdminOrders(db, query = {}) {
  const {
    q = '',
    orderStatus = 'all',
    paymentStatus = 'all',
    paymentMethod = 'all',
    dateFrom = '',
    dateTo = '',
    sortBy = 'date_desc',
    page = 1,
    limit = 15,
  } = query;

  const clauses = [];
  const params = [];

  if (orderStatus !== 'all') {
    clauses.push('order_status = ?');
    params.push(orderStatus);
  }
  if (paymentStatus !== 'all') {
    clauses.push('payment_status = ?');
    params.push(paymentStatus);
  }
  if (paymentMethod !== 'all') {
    clauses.push('payment_method = ?');
    params.push(paymentMethod);
  }
  if (dateFrom) {
    clauses.push('created_at >= ?');
    params.push(dateFrom);
  }
  if (dateTo) {
    clauses.push('created_at <= ?');
    params.push(`${dateTo}T23:59:59.999Z`);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  let rows = db.prepare(`SELECT * FROM orders ${where}`).all(...params);

  if (q.trim()) {
    const needle = q.trim().toLowerCase();
    rows = rows.filter(
      (r) =>
        r.order_number.toLowerCase().includes(needle) ||
        r.customer_name.toLowerCase().includes(needle) ||
        r.customer_phone.toLowerCase().includes(needle) ||
        r.customer_email.toLowerCase().includes(needle)
    );
  }

  rows.sort((a, b) => {
    switch (sortBy) {
      case 'date_asc':
        return a.created_at.localeCompare(b.created_at);
      case 'value_desc':
        return b.final_total - a.final_total;
      case 'value_asc':
        return a.final_total - b.final_total;
      case 'date_desc':
      default:
        return b.created_at.localeCompare(a.created_at);
    }
  });

  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 15));
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (safePage - 1) * safeLimit;

  return {
    orders: rows.slice(start, start + safeLimit).map((r) => mapOrderRow(db, r)),
    total,
    page: safePage,
    totalPages,
  };
}

export function getAdminOrderByNumber(db, orderNumber) {
  const row = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
  if (!row) throw new HttpError(404, 'Order not found.');
  return mapOrderRow(db, row);
}

function restoreOrderStockOnce(db, admin, order, reasonNote, now) {
  const alreadyRestored = db
    .prepare(
      "SELECT 1 FROM inventory_transactions WHERE order_id = ? AND transaction_type = 'order_cancellation_restock' LIMIT 1"
    )
    .get(order.id);
  if (alreadyRestored) return false;

  const restoreStock = db.prepare(
    `UPDATE products
     SET stock_quantity = stock_quantity + ?,
         sales_count = MAX(0, sales_count - ?),
         availability_status = CASE
           WHEN stock_quantity + ? <= COALESCE(low_stock_threshold, 5) THEN 'almost_gone'
           ELSE 'in_stock'
         END,
         updated_at = ?
     WHERE id = ?`
  );
  const getStockNow = db.prepare('SELECT stock_quantity FROM products WHERE id = ?');
  const logInventory = db.prepare(
    `INSERT INTO inventory_transactions (
      id, product_id, order_id, variation_key, previous_quantity, quantity_delta, new_quantity,
      transaction_type, reason, admin_id, admin_email, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'order_cancellation_restock', ?, ?, ?, ?)`
  );

  for (const item of order.items) {
    restoreStock.run(item.quantity, item.quantity, item.quantity, now, item.productId);
    const postRow = getStockNow.get(item.productId);
    const newQty = postRow ? postRow.stock_quantity : item.quantity;
    logInventory.run(
      `inv_${crypto.randomUUID()}`,
      item.productId,
      order.id,
      buildVariationKey(item.selectedVariations),
      Math.max(0, newQty - item.quantity),
      item.quantity,
      newQty,
      reasonNote,
      admin.id,
      admin.email,
      now
    );
  }
  return true;
}

export async function updateAdminOrderStatus(db, admin, orderNumber, payload) {
  const order = getAdminOrderByNumber(db, orderNumber);
  const nextStatus = typeof payload.orderStatus === 'string' ? payload.orderStatus : '';
  if (!ORDER_STATUSES.includes(nextStatus)) {
    throw new HttpError(400, 'Invalid order status.');
  }
  if (nextStatus === order.orderStatus) {
    return { order, emailNotification: { delivered: false, reason: 'UNCHANGED' } };
  }

  const allowed = ALLOWED_TRANSITIONS[order.orderStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw new HttpError(
      400,
      `Cannot transition order directly from "${order.orderStatus}" to "${nextStatus}".`
    );
  }

  const note =
    typeof payload.note === 'string' && payload.note.trim()
      ? payload.note.trim().slice(0, 300)
      : `Order moved from ${order.orderStatus} to ${nextStatus}.`;

  // For Cash on Delivery orders, optionally confirm cash collection when marking Delivered
  let nextPaymentStatus = order.paymentStatus;
  if (
    order.paymentMethod === 'cod' &&
    nextStatus === 'Delivered' &&
    payload.markCodCollected === true
  ) {
    nextPaymentStatus = 'Paid';
  }

  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE;');
  try {
    if (nextStatus === 'Cancelled') {
      db.prepare(
        `UPDATE orders
         SET order_status = 'Cancelled', cancellation_reason = ?, cancelled_at = ?, updated_at = ?
         WHERE id = ?`
      ).run(note, now, now, order.id);

      restoreOrderStockOnce(
        db,
        admin,
        order,
        `Order ${order.orderNumber} cancelled by admin`,
        now
      );
    } else {
      db.prepare(
        `UPDATE orders
         SET order_status = ?, payment_status = ?, updated_at = ?
         WHERE id = ?`
      ).run(nextStatus, nextPaymentStatus, now, order.id);

      if (nextPaymentStatus === 'Paid' && order.paymentMethod === 'cod' && order.paymentStatus !== 'Paid') {
        db.prepare(
          `UPDATE payments
           SET payment_status = 'Paid', completed_at = ?, provider_transaction_ref = ?
           WHERE order_id = ? AND payment_provider = 'cod'`
        ).run(now, `COD-COLLECTED-${order.orderNumber}`, order.id);
      }
    }

    db.prepare(
      `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `osh_${crypto.randomUUID()}`,
      order.id,
      nextStatus,
      nextPaymentStatus,
      note,
      admin.email,
      now
    );

    logAdminAction(db, {
      admin,
      actionType: 'order_status_updated',
      affectedEntity: 'order',
      affectedId: order.orderNumber,
      previousValue: { orderStatus: order.orderStatus, paymentStatus: order.paymentStatus },
      newValue: { orderStatus: nextStatus, paymentStatus: nextPaymentStatus, note },
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const updated = getAdminOrderByNumber(db, orderNumber);

  const eventMap = {
    Confirmed: 'order_confirmed',
    Shipped: 'order_shipped',
    Delivered: 'order_delivered',
    Cancelled: 'order_cancelled',
  };
  let emailNotification = { delivered: false, reason: 'NO_EMAIL_TRIGGER' };
  if (eventMap[nextStatus]) {
    try {
      emailNotification = await sendOrderNotificationEmail({
        event: eventMap[nextStatus],
        order: updated,
      });
    } catch (err) {
      emailNotification = { delivered: false, reason: err.message };
    }
  }

  return { order: updated, emailNotification };
}
