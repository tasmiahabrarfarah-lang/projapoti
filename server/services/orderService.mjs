import crypto from 'node:crypto';
import { SERVER_CONFIG } from '../config.mjs';
import {
  buildVariationKey,
  isValidEmail,
  normalizeBangladeshPhone,
  sanitizeVariations,
  sha256,
} from '../utils/crypto.mjs';
import { HttpError } from '../utils/http.mjs';
import { sendOrderNotificationEmail } from '../utils/mailer.mjs';
import { getDeliveryZoneById, validateAddressPayload } from './addressService.mjs';
import { getProductByIdFromDb } from './catalogService.mjs';
import { getCustomerCart } from './customerStoreService.mjs';
import {
  createPaymentRecord,
  initiateBkashPayment,
  initiateSslCommerzPayment,
  isPaymentMethodAvailable,
  verifyBkashPayment,
  verifySslCommerzPayment,
} from './paymentService.mjs';

export const ORDER_STATUSES = [
  'Pending Confirmation',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export const CANCELLABLE_ORDER_STATUSES = ['Pending Confirmation', 'Confirmed'];

function generateOrderNumber() {
  const now = new Date();
  const y = String(now.getUTCFullYear()).slice(-2);
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `PRJ-${y}${m}${d}-${rand}`;
}

function mapOrderItemRow(r) {
  return {
    id: r.id,
    productId: r.product_id,
    productName: r.product_name_snapshot,
    productSlug: r.product_slug_snapshot,
    productImage: r.product_image_snapshot,
    selectedVariations: JSON.parse(r.selected_variations_json || '{}'),
    quantity: r.quantity,
    unitPrice: r.unit_price_at_purchase,
    originalUnitPrice: r.original_unit_price_at_purchase ?? undefined,
    discountAtPurchase: r.discount_at_purchase,
    itemSubtotal: r.item_subtotal,
  };
}

export function mapOrderRow(db, row) {
  if (!row) return null;
  const items = db
    .prepare('SELECT * FROM order_items WHERE order_id = ?')
    .all(row.id)
    .map(mapOrderItemRow);

  const history = db
    .prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC')
    .all(row.id)
    .map((h) => ({
      id: h.id,
      orderStatus: h.order_status,
      paymentStatus: h.payment_status,
      note: h.note,
      actor: h.actor,
      createdAt: h.created_at,
    }));

  const payments = db
    .prepare(
      `SELECT id, payment_provider, payment_method, provider_transaction_ref, provider_payment_id,
              amount, currency, payment_status, initiated_at, completed_at
       FROM payments WHERE order_id = ? ORDER BY initiated_at DESC`
    )
    .all(row.id)
    .map((p) => ({
      id: p.id,
      provider: p.payment_provider,
      method: p.payment_method,
      transactionRef: p.provider_transaction_ref || null,
      providerPaymentId: p.provider_payment_id || null,
      amount: p.amount,
      currency: p.currency,
      paymentStatus: p.payment_status,
      initiatedAt: p.initiated_at,
      completedAt: p.completed_at || null,
    }));

  return {
    id: row.id,
    orderNumber: row.order_number,
    customerId: row.customer_id || null,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    deliveryAddress: JSON.parse(row.delivery_address_json),
    deliveryZoneId: row.delivery_zone_id,
    deliveryZoneName: row.delivery_zone_name,
    deliveryCharge: row.delivery_charge,
    estimatedDeliveryText: row.estimated_delivery_text || null,
    productSubtotal: row.product_subtotal,
    discountAmount: row.discount_amount,
    finalTotal: row.final_total,
    totalQuantity: row.total_quantity,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    orderStatus: row.order_status,
    customerNotes: row.customer_notes || '',
    cancellationReason: row.cancellation_reason || null,
    cancelledAt: row.cancelled_at || null,
    canCancel: CANCELLABLE_ORDER_STATUSES.includes(row.order_status),
    items,
    statusHistory: history,
    payments,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function validateAndPriceItems(db, requestedItems) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    throw new HttpError(400, 'Your shopping bag is empty.');
  }

  // Merge duplicate product + variation lines before stock check
  const mergedMap = new Map();
  for (const raw of requestedItems) {
    if (!raw || typeof raw.productId !== 'string') {
      throw new HttpError(400, 'Invalid item in checkout cart.');
    }
    const qty = Math.floor(Number(raw.quantity));
    if (!Number.isFinite(qty) || qty < 1) {
      throw new HttpError(400, 'Item quantity must be at least 1.');
    }

    const product = getProductByIdFromDb(db, raw.productId);
    if (!product) {
      throw new HttpError(400, 'One of the products in your bag is no longer available.');
    }

    const cleanVariations = sanitizeVariations(raw.selectedVariations);
    if (product.variations && product.variations.length > 0) {
      for (const group of product.variations) {
        const chosen = cleanVariations[group.label];
        if (!chosen) {
          throw new HttpError(
            400,
            `Please select "${group.label}" for "${product.name}" before placing your order.`
          );
        }
        const match = group.options.find((opt) =>
          typeof opt === 'string' ? opt === chosen : opt.value === chosen
        );
        if (!match || (typeof match !== 'string' && match.available === false)) {
          throw new HttpError(
            400,
            `Selected option "${chosen}" for "${product.name}" is unavailable.`
          );
        }
      }
    }

    const variationKey = buildVariationKey(cleanVariations);
    const mapKey = `${product.id}::${variationKey}`;
    const existing = mergedMap.get(mapKey);
    mergedMap.set(mapKey, {
      product,
      selectedVariations: cleanVariations,
      quantity: (existing ? existing.quantity : 0) + qty,
    });
  }

  // Validate stock per product across all variations
  const qtyByProduct = new Map();
  for (const entry of mergedMap.values()) {
    const prev = qtyByProduct.get(entry.product.id) || 0;
    qtyByProduct.set(entry.product.id, prev + entry.quantity);
  }

  for (const [productId, totalReqQty] of qtyByProduct.entries()) {
    const product = getProductByIdFromDb(db, productId);
    if (
      !product ||
      product.availabilityStatus === 'out_of_stock' ||
      product.availabilityStatus === 'coming_soon' ||
      product.stockQuantity <= 0
    ) {
      throw new HttpError(400, `"${product?.name || productId}" is currently out of stock.`);
    }
    if (totalReqQty > product.stockQuantity) {
      throw new HttpError(
        400,
        `Only ${product.stockQuantity} unit(s) of "${product.name}" available in stock.`
      );
    }
  }

  let productSubtotal = 0;
  let totalDiscountSavings = 0;
  let totalQuantity = 0;

  const lineItems = Array.from(mergedMap.values()).map(({ product, selectedVariations, quantity }) => {
    const unitPrice = product.price;
    const originalUnit =
      product.originalPrice && product.originalPrice > unitPrice ? product.originalPrice : null;
    const perUnitDiscount = originalUnit ? originalUnit - unitPrice : 0;
    const itemSubtotal = unitPrice * quantity;

    productSubtotal += itemSubtotal;
    totalDiscountSavings += perUnitDiscount * quantity;
    totalQuantity += quantity;

    return {
      product,
      selectedVariations,
      quantity,
      unitPrice,
      originalUnit,
      discountAtPurchase: perUnitDiscount * quantity,
      itemSubtotal,
    };
  });

  return { lineItems, productSubtotal, totalDiscountSavings, totalQuantity };
}

export function previewOrderPricing(db, { items, deliveryZoneId }) {
  const pricing = validateAndPriceItems(db, items);
  const zone = getDeliveryZoneById(db, deliveryZoneId);
  if (!zone) {
    throw new HttpError(400, 'Please select a valid delivery zone.');
  }

  return {
    items: pricing.lineItems.map((l) => ({
      productId: l.product.id,
      productName: l.product.name,
      productImage: l.product.image,
      selectedVariations: l.selectedVariations,
      quantity: l.quantity,
      unitPrice: l.unitPrice,
      originalUnitPrice: l.originalUnit ?? undefined,
      itemSubtotal: l.itemSubtotal,
    })),
    totalQuantity: pricing.totalQuantity,
    productSubtotal: pricing.productSubtotal,
    discountSavings: pricing.totalDiscountSavings,
    deliveryZone: zone,
    deliveryCharge: zone.deliveryCharge,
    finalTotal: pricing.productSubtotal + zone.deliveryCharge,
  };
}

export async function placeOrder(db, { customer, payload }) {
  const idempotencyKey =
    typeof payload.idempotencyKey === 'string' && payload.idempotencyKey.trim()
      ? payload.idempotencyKey.trim().slice(0, 120)
      : null;

  // Prevent duplicate order creation on double-click / retry
  if (idempotencyKey) {
    const existingOrderRow = db
      .prepare('SELECT * FROM orders WHERE idempotency_key = ?')
      .get(idempotencyKey);
    if (existingOrderRow) {
      if (existingOrderRow.customer_id && customer && existingOrderRow.customer_id !== customer.id) {
        throw new HttpError(403, 'Unauthorized order access.');
      }
      return {
        order: mapOrderRow(db, existingOrderRow),
        deduplicated: true,
        paymentRedirectUrl: null,
        emailNotification: { delivered: false, reason: 'DEDUPLICATED_ORDER' },
      };
    }
  }

  const paymentMethod = typeof payload.paymentMethod === 'string' ? payload.paymentMethod : '';
  if (!['cod', 'bkash', 'nagad', 'rocket', 'sslcommerz'].includes(paymentMethod)) {
    throw new HttpError(400, 'Please select a valid payment method.');
  }
  if (!isPaymentMethodAvailable(paymentMethod)) {
    throw new HttpError(
      400,
      'Selected online payment gateway is not configured with merchant credentials yet. Please choose Cash on Delivery.'
    );
  }

  const zone = getDeliveryZoneById(db, payload.deliveryZoneId);
  if (!zone) {
    throw new HttpError(400, 'Please select a valid delivery zone.');
  }

  // Validate customer contact + address snapshot
  const customerName =
    typeof payload.customerName === 'string' && payload.customerName.trim()
      ? payload.customerName.trim()
      : customer?.fullName || '';
  const customerEmail =
    typeof payload.customerEmail === 'string' && payload.customerEmail.trim()
      ? payload.customerEmail.trim().toLowerCase()
      : customer?.email || '';
  const customerPhone = normalizeBangladeshPhone(
    typeof payload.customerPhone === 'string' && payload.customerPhone.trim()
      ? payload.customerPhone
      : customer?.phone || ''
  );

  if (customerName.length < 2) {
    throw new HttpError(400, 'Please enter your full name.');
  }
  if (!isValidEmail(customerEmail)) {
    throw new HttpError(400, 'Please enter a valid email address for order updates.');
  }
  if (!customerPhone) {
    throw new HttpError(400, 'Please enter a valid Bangladesh contact phone number.');
  }

  const addressSnapshot = validateAddressPayload(payload.deliveryAddress || {});

  // Retrieve cart from DB for authenticated customers if no explicit items passed, or validate against DB stock
  let sourceItems = payload.items;
  if (customer && (!Array.isArray(sourceItems) || sourceItems.length === 0)) {
    sourceItems = getCustomerCart(db, customer.id);
  }

  const pricing = validateAndPriceItems(db, sourceItems);
  const deliveryCharge = zone.deliveryCharge;
  const finalTotal = pricing.productSubtotal + deliveryCharge;
  const estimatedDeliveryText =
    zone.estimatedRange ||
    'Delivery schedule will be confirmed by our Dhaka team after order confirmation.';

  const orderId = `ord_${crypto.randomUUID()}`;
  const orderNumber = generateOrderNumber();
  const guestTokenRaw = customer ? null : crypto.randomBytes(24).toString('hex');
  const guestTokenHash = guestTokenRaw ? sha256(guestTokenRaw) : null;
  const now = new Date().toISOString();

  const initialOrderStatus = 'Pending Confirmation';
  const initialPaymentStatus = 'Pending';
  const customerNotes =
    typeof payload.customerNotes === 'string' ? payload.customerNotes.trim().slice(0, 500) : '';

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(
      `INSERT INTO orders (
        id, order_number, idempotency_key, customer_id, guest_access_token_hash,
        customer_name, customer_email, customer_phone,
        delivery_address_json, delivery_zone_id, delivery_zone_name, delivery_charge, estimated_delivery_text,
        product_subtotal, discount_amount, final_total, total_quantity,
        payment_method, payment_status, order_status, customer_notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      orderId,
      orderNumber,
      idempotencyKey,
      customer ? customer.id : null,
      guestTokenHash,
      customerName,
      customerEmail,
      customerPhone,
      JSON.stringify(addressSnapshot),
      zone.id,
      zone.name,
      deliveryCharge,
      estimatedDeliveryText,
      pricing.productSubtotal,
      pricing.totalDiscountSavings,
      finalTotal,
      pricing.totalQuantity,
      paymentMethod,
      initialPaymentStatus,
      initialOrderStatus,
      customerNotes || null,
      now,
      now
    );

    const insertItem = db.prepare(
      `INSERT INTO order_items (
        id, order_id, product_id, product_name_snapshot, product_slug_snapshot,
        product_image_snapshot, selected_variations_json, quantity,
        unit_price_at_purchase, original_unit_price_at_purchase, discount_at_purchase, item_subtotal
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const deductStock = db.prepare(
      `UPDATE products
       SET stock_quantity = stock_quantity - ?,
           sales_count = sales_count + ?,
           availability_status = CASE
             WHEN stock_quantity - ? <= 0 THEN 'out_of_stock'
             WHEN stock_quantity - ? <= COALESCE(low_stock_threshold, 5) THEN 'almost_gone'
             ELSE 'in_stock'
           END,
           updated_at = ?
       WHERE id = ? AND stock_quantity >= ?`
    );

    const getStockAfter = db.prepare('SELECT stock_quantity FROM products WHERE id = ?');

    const logInventory = db.prepare(
      `INSERT INTO inventory_transactions (
        id, product_id, order_id, variation_key, previous_quantity, quantity_delta, new_quantity,
        transaction_type, reason, admin_email, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'order_deduction', ?, 'system', ?)`
    );

    for (const line of pricing.lineItems) {
      insertItem.run(
        `oi_${crypto.randomUUID()}`,
        orderId,
        line.product.id,
        line.product.name,
        line.product.slug,
        line.product.image,
        JSON.stringify(line.selectedVariations),
        line.quantity,
        line.unitPrice,
        line.originalUnit,
        line.discountAtPurchase,
        line.itemSubtotal
      );

      const updateRes = deductStock.run(
        line.quantity,
        line.quantity,
        line.quantity,
        line.quantity,
        now,
        line.product.id,
        line.quantity
      );
      if (updateRes.changes !== 1) {
        throw new HttpError(
          409,
          `Insufficient remaining stock for "${line.product.name}". Please review your bag.`
        );
      }

      const postRow = getStockAfter.get(line.product.id);
      const newQty = postRow ? postRow.stock_quantity : 0;
      const prevQty = newQty + line.quantity;

      logInventory.run(
        `inv_${crypto.randomUUID()}`,
        line.product.id,
        orderId,
        buildVariationKey(line.selectedVariations),
        prevQty,
        -line.quantity,
        newQty,
        `Order ${orderNumber} placed`,
        now
      );
    }

    db.prepare(
      `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
       VALUES (?, ?, ?, ?, ?, 'customer', ?)`
    ).run(
      `osh_${crypto.randomUUID()}`,
      orderId,
      initialOrderStatus,
      initialPaymentStatus,
      paymentMethod === 'cod'
        ? 'Cash on Delivery order placed; awaiting confirmation.'
        : `Order created; awaiting ${paymentMethod.toUpperCase()} payment verification.`,
      now
    );

    if (paymentMethod === 'cod') {
      createPaymentRecord(db, {
        orderId,
        provider: 'cod',
        method: 'cod',
        amount: finalTotal,
        status: 'Pending',
      });
    }

    // Clear authenticated DB cart only inside successful order transaction
    if (customer) {
      db.prepare('DELETE FROM cart_items WHERE customer_id = ?').run(customer.id);
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  let createdOrder = mapOrderRow(
    db,
    db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId)
  );

  // Initiate external payment if an online payment gateway was selected
  let paymentRedirectUrl = null;
  if (paymentMethod === 'bkash') {
    const callbackUrl = `${SERVER_CONFIG.appOrigin}/api/payments/bkash/callback?orderNumber=${encodeURIComponent(
      orderNumber
    )}`;
    const init = await initiateBkashPayment({ order: createdOrder, callbackUrl });
    createPaymentRecord(db, {
      orderId,
      provider: 'bkash',
      method: 'bkash',
      amount: finalTotal,
      providerPaymentId: init.providerPaymentId,
      status: 'Pending',
      rawResponse: init.rawResponse,
    });
    paymentRedirectUrl = init.redirectUrl;
  } else if (paymentMethod === 'sslcommerz') {
    const baseCallback = `${SERVER_CONFIG.appOrigin}/api/payments/sslcommerz/callback?orderNumber=${encodeURIComponent(
      orderNumber
    )}`;
    const init = await initiateSslCommerzPayment({
      order: createdOrder,
      urls: {
        successUrl: `${baseCallback}&outcome=success`,
        failUrl: `${baseCallback}&outcome=fail`,
        cancelUrl: `${baseCallback}&outcome=cancel`,
        ipnUrl: `${SERVER_CONFIG.appOrigin}/api/payments/sslcommerz/ipn`,
      },
    });
    createPaymentRecord(db, {
      orderId,
      provider: 'sslcommerz',
      method: 'sslcommerz',
      amount: finalTotal,
      providerPaymentId: init.providerPaymentId,
      status: 'Pending',
      rawResponse: init.rawResponse,
    });
    paymentRedirectUrl = init.redirectUrl;
  }

  createdOrder = mapOrderRow(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId));

  let emailNotification = { delivered: false, reason: 'SMTP_NOT_CONFIGURED' };
  try {
    emailNotification = await sendOrderNotificationEmail({
      event: 'order_placed',
      order: createdOrder,
    });
  } catch (err) {
    emailNotification = { delivered: false, reason: err.message };
  }

  return {
    order: createdOrder,
    guestAccessToken: guestTokenRaw,
    deduplicated: false,
    paymentRedirectUrl,
    emailNotification,
  };
}

export function listCustomerOrders(db, customerId, { status = 'all', page = 1, limit = 10 } = {}) {
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const clauses = ['customer_id = ?'];
  const params = [customerId];

  if (status && status !== 'all') {
    if (status === 'Pending') {
      clauses.push("order_status IN ('Pending Confirmation', 'Confirmed')");
    } else if (status === 'Shipped') {
      clauses.push("order_status IN ('Shipped', 'Out for Delivery')");
    } else {
      clauses.push('order_status = ?');
      params.push(status);
    }
  }

  const where = clauses.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) AS count FROM orders WHERE ${where}`).get(...params).count;
  const rows = db
    .prepare(`SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`)
    .all(...params, safeLimit, offset);

  return {
    orders: rows.map((r) => mapOrderRow(db, r)),
    total,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export function getAuthorizedOrder(db, { orderNumber, customer, guestToken }) {
  const row = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
  if (!row) {
    throw new HttpError(404, 'Order not found.');
  }

  if (row.customer_id) {
    if (!customer || row.customer_id !== customer.id) {
      throw new HttpError(403, 'You do not have permission to view this order.');
    }
    return mapOrderRow(db, row);
  }

  // Guest order: verify guest access token or matching authenticated account email if registered after checkout
  if (guestToken && row.guest_access_token_hash === sha256(guestToken)) {
    return mapOrderRow(db, row);
  }

  throw new HttpError(403, 'Valid guest order access token is required to view this order.');
}

export async function cancelCustomerOrder(db, { orderNumber, customer, guestToken, reason = '' }) {
  const order = getAuthorizedOrder(db, { orderNumber, customer, guestToken });

  if (!CANCELLABLE_ORDER_STATUSES.includes(order.orderStatus)) {
    throw new HttpError(
      400,
      `Orders in "${order.orderStatus}" status can no longer be cancelled directly.`
    );
  }

  const cleanReason =
    typeof reason === 'string' && reason.trim()
      ? reason.trim().slice(0, 300)
      : 'Cancelled by customer request.';

  const now = new Date().toISOString();
  const nextPaymentStatus = order.paymentStatus; // Never mark Paid order as Refunded without actual refund verification

  db.exec('BEGIN;');
  try {
    db.prepare(
      `UPDATE orders
       SET order_status = 'Cancelled', cancellation_reason = ?, cancelled_at = ?, updated_at = ?
       WHERE id = ?`
    ).run(cleanReason, now, now, order.id);

    // Restore reserved stock quantities safely (guarding against duplicate restoration)
    const alreadyRestored = db
      .prepare(
        "SELECT 1 FROM inventory_transactions WHERE order_id = ? AND transaction_type = 'order_cancellation_restock' LIMIT 1"
      )
      .get(order.id);

    if (!alreadyRestored) {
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
          transaction_type, reason, admin_email, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'order_cancellation_restock', ?, 'customer', ?)`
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
          `Order ${order.orderNumber} cancelled — stock restored`,
          now
        );
      }
    }

    const noteSuffix =
      order.paymentStatus === 'Paid'
        ? ' Refund verification will be processed separately by our team.'
        : '';

    db.prepare(
      `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
       VALUES (?, ?, 'Cancelled', ?, ?, 'customer', ?)`
    ).run(
      `osh_${crypto.randomUUID()}`,
      order.id,
      nextPaymentStatus,
      `${cleanReason}${noteSuffix}`,
      now
    );

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const updated = mapOrderRow(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id));

  let emailNotification = { delivered: false, reason: 'SMTP_NOT_CONFIGURED' };
  try {
    emailNotification = await sendOrderNotificationEmail({
      event: 'order_cancelled',
      order: updated,
    });
  } catch (err) {
    emailNotification = { delivered: false, reason: err.message };
  }

  return { order: updated, emailNotification };
}

/**
 * Handles server-side verification for bKash & SSLCommerz callbacks with duplicate-processing protection.
 */
export async function handleGatewayCallback(db, { provider, params }) {
  const orderNumber = params.orderNumber || params.tran_id;
  if (!orderNumber) {
    throw new HttpError(400, 'Missing order reference in payment callback.');
  }

  const orderRow = db.prepare('SELECT * FROM orders WHERE order_number = ?').get(orderNumber);
  if (!orderRow) {
    throw new HttpError(404, 'Order not found.');
  }

  // Prevent duplicate payment processing if already marked Paid
  if (orderRow.payment_status === 'Paid') {
    return mapOrderRow(db, orderRow);
  }

  // Do not mark an already-cancelled order as Paid without surfacing conflict
  if (orderRow.order_status === 'Cancelled') {
    throw new HttpError(409, 'Order was already cancelled and cannot accept payment completion.');
  }

  const now = new Date().toISOString();

  if (provider === 'bkash') {
    const paymentID = params.paymentID;
    const statusParam = params.status;
    const storedPayment = db
      .prepare("SELECT * FROM payments WHERE order_id = ? AND payment_provider = 'bkash' ORDER BY initiated_at DESC LIMIT 1")
      .get(orderRow.id);

    if (
      storedPayment?.provider_payment_id &&
      paymentID &&
      storedPayment.provider_payment_id !== paymentID
    ) {
      throw new HttpError(400, 'bKash payment reference does not match this order.');
    }

    if (statusParam === 'cancel' || statusParam === 'failure') {
      const nextPayStatus = statusParam === 'cancel' ? 'Cancelled' : 'Failed';
      db.prepare('UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?').run(
        nextPayStatus,
        now,
        orderRow.id
      );
      db.prepare(
        `UPDATE payments SET payment_status = ?, completed_at = ? WHERE order_id = ? AND payment_provider = 'bkash'`
      ).run(nextPayStatus, now, orderRow.id);
      db.prepare(
        `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
         VALUES (?, ?, ?, ?, ?, 'bkash', ?)`
      ).run(
        `osh_${crypto.randomUUID()}`,
        orderRow.id,
        orderRow.order_status,
        nextPayStatus,
        `bKash payment ${nextPayStatus.toLowerCase()}.`,
        now
      );
      return mapOrderRow(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(orderRow.id));
    }

    const verification = await verifyBkashPayment({ paymentID });
    if (
      verification.verified &&
      verification.amount === orderRow.final_total &&
      verification.currency === 'BDT'
    ) {
      db.exec('BEGIN;');
      try {
        db.prepare(
          `UPDATE orders SET payment_status = 'Paid', order_status = 'Confirmed', updated_at = ? WHERE id = ?`
        ).run(now, orderRow.id);
        db.prepare(
          `UPDATE payments SET payment_status = 'Paid', provider_transaction_ref = ?, provider_response_json = ?, completed_at = ?
           WHERE order_id = ? AND payment_provider = 'bkash'`
        ).run(
          verification.transactionRef,
          JSON.stringify(verification.rawResponse),
          now,
          orderRow.id
        );
        db.prepare(
          `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
           VALUES (?, ?, 'Confirmed', 'Paid', ?, 'bkash', ?)`
        ).run(
          `osh_${crypto.randomUUID()}`,
          orderRow.id,
          `bKash payment verified (Ref: ${verification.transactionRef}).`,
          now
        );
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    } else {
      db.prepare(`UPDATE orders SET payment_status = 'Failed', updated_at = ? WHERE id = ?`).run(
        now,
        orderRow.id
      );
      db.prepare(
        `UPDATE payments SET payment_status = 'Failed', provider_response_json = ?, completed_at = ?
         WHERE order_id = ? AND payment_provider = 'bkash'`
      ).run(JSON.stringify(verification.rawResponse || {}), now, orderRow.id);
      db.prepare(
        `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
         VALUES (?, ?, ?, 'Failed', 'bKash server verification failed.', 'bkash', ?)`
      ).run(`osh_${crypto.randomUUID()}`, orderRow.id, orderRow.order_status, now);
    }
    return mapOrderRow(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(orderRow.id));
  }

  if (provider === 'sslcommerz') {
    const valId = params.val_id;
    const outcome = params.outcome;
    if (outcome === 'fail' || outcome === 'cancel' || !valId) {
      const nextStatus = outcome === 'cancel' ? 'Cancelled' : 'Failed';
      db.prepare('UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?').run(
        nextStatus,
        now,
        orderRow.id
      );
      db.prepare(
        `UPDATE payments SET payment_status = ?, completed_at = ? WHERE order_id = ? AND payment_provider = 'sslcommerz'`
      ).run(nextStatus, now, orderRow.id);
      db.prepare(
        `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
         VALUES (?, ?, ?, ?, ?, 'sslcommerz', ?)`
      ).run(
        `osh_${crypto.randomUUID()}`,
        orderRow.id,
        orderRow.order_status,
        nextStatus,
        `SSLCommerz payment ${nextStatus.toLowerCase()}.`,
        now
      );
      return mapOrderRow(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(orderRow.id));
    }

    const verification = await verifySslCommerzPayment({ valId });
    if (
      verification.verified &&
      verification.amount === orderRow.final_total &&
      verification.currency === 'BDT' &&
      (!verification.orderNumber || verification.orderNumber === orderRow.order_number)
    ) {
      db.exec('BEGIN;');
      try {
        db.prepare(
          `UPDATE orders SET payment_status = 'Paid', order_status = 'Confirmed', updated_at = ? WHERE id = ?`
        ).run(now, orderRow.id);
        db.prepare(
          `UPDATE payments SET payment_status = 'Paid', provider_transaction_ref = ?, provider_response_json = ?, completed_at = ?
           WHERE order_id = ? AND payment_provider = 'sslcommerz'`
        ).run(
          verification.transactionRef,
          JSON.stringify(verification.rawResponse),
          now,
          orderRow.id
        );
        db.prepare(
          `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
           VALUES (?, ?, 'Confirmed', 'Paid', ?, 'sslcommerz', ?)`
        ).run(
          `osh_${crypto.randomUUID()}`,
          orderRow.id,
          `SSLCommerz payment verified (Ref: ${verification.transactionRef}).`,
          now
        );
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    } else {
      db.prepare(`UPDATE orders SET payment_status = 'Failed', updated_at = ? WHERE id = ?`).run(
        now,
        orderRow.id
      );
      db.prepare(
        `UPDATE payments SET payment_status = 'Failed', provider_response_json = ?, completed_at = ?
         WHERE order_id = ? AND payment_provider = 'sslcommerz'`
      ).run(JSON.stringify(verification.rawResponse || {}), now, orderRow.id);
      db.prepare(
        `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
         VALUES (?, ?, ?, 'Failed', 'SSLCommerz server verification failed.', 'sslcommerz', ?)`
      ).run(`osh_${crypto.randomUUID()}`, orderRow.id, orderRow.order_status, now);
    }
    return mapOrderRow(db, db.prepare('SELECT * FROM orders WHERE id = ?').get(orderRow.id));
  }

  throw new HttpError(400, 'Unsupported payment callback provider.');
}
