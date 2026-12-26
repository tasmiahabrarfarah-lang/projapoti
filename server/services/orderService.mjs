import crypto from 'node:crypto';
import {
  buildVariationKey,
  isValidEmail,
  normalizeUsPhone,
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
  initiateStripePayment,
  isPaymentMethodAvailable,
  verifyStripePayment,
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

function roundMoney(num) {
  return Math.round(Number(num || 0) * 100) / 100;
}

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

export async function mapOrderRow(db, row) {
  if (!row) return null;
  const itemRows = await db.all('SELECT * FROM order_items WHERE order_id = ?', row.id);
  const items = itemRows.map(mapOrderItemRow);

  const historyRows = await db.all(
    'SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC',
    row.id
  );
  const history = historyRows.map((h) => ({
    id: h.id,
    orderStatus: h.order_status,
    paymentStatus: h.payment_status,
    note: h.note,
    actor: h.actor,
    createdAt: h.created_at,
  }));

  const paymentRows = await db.all(
    `SELECT id, payment_provider, payment_method, provider_transaction_ref, provider_payment_id,
            amount, currency, payment_status, initiated_at, completed_at
     FROM payments WHERE order_id = ? ORDER BY initiated_at DESC`,
    row.id
  );
  const payments = paymentRows.map((p) => ({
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

async function validateAndPriceItems(db, requestedItems) {
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    throw new HttpError(400, 'Your shopping bag is empty.');
  }

  const mergedMap = new Map();
  for (const raw of requestedItems) {
    if (!raw || typeof raw.productId !== 'string') {
      throw new HttpError(400, 'Invalid item in checkout cart.');
    }
    const qty = Math.floor(Number(raw.quantity));
    if (!Number.isFinite(qty) || qty < 1) {
      throw new HttpError(400, 'Item quantity must be at least 1.');
    }

    const product = await getProductByIdFromDb(db, raw.productId);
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

  const qtyByProduct = new Map();
  for (const entry of mergedMap.values()) {
    const prev = qtyByProduct.get(entry.product.id) || 0;
    qtyByProduct.set(entry.product.id, prev + entry.quantity);
  }

  for (const [productId, totalReqQty] of qtyByProduct.entries()) {
    const product = await getProductByIdFromDb(db, productId);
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
    const perUnitDiscount = originalUnit ? roundMoney(originalUnit - unitPrice) : 0;
    const itemSubtotal = roundMoney(unitPrice * quantity);

    productSubtotal = roundMoney(productSubtotal + itemSubtotal);
    totalDiscountSavings = roundMoney(totalDiscountSavings + perUnitDiscount * quantity);
    totalQuantity += quantity;

    return {
      product,
      selectedVariations,
      quantity,
      unitPrice,
      originalUnit,
      discountAtPurchase: roundMoney(perUnitDiscount * quantity),
      itemSubtotal,
    };
  });

  return { lineItems, productSubtotal, totalDiscountSavings, totalQuantity };
}

export async function previewOrderPricing(db, { items, deliveryZoneId }) {
  const pricing = await validateAndPriceItems(db, items);
  const zone = await getDeliveryZoneById(db, deliveryZoneId);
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
    finalTotal: roundMoney(pricing.productSubtotal + zone.deliveryCharge),
  };
}

export async function placeOrder(db, { customer, payload, requestOrigin = null }) {
  const idempotencyKey =
    typeof payload.idempotencyKey === 'string' && payload.idempotencyKey.trim()
      ? payload.idempotencyKey.trim().slice(0, 120)
      : null;

  if (idempotencyKey) {
    const existingOrderRow = await db.get(
      'SELECT * FROM orders WHERE idempotency_key = ?',
      idempotencyKey
    );
    if (existingOrderRow) {
      if (existingOrderRow.customer_id && customer && existingOrderRow.customer_id !== customer.id) {
        throw new HttpError(403, 'Unauthorized order access.');
      }
      return {
        order: await mapOrderRow(db, existingOrderRow),
        deduplicated: true,
        paymentRedirectUrl: null,
        emailNotification: { delivered: false, reason: 'DEDUPLICATED_ORDER' },
      };
    }
  }

  const paymentMethod = typeof payload.paymentMethod === 'string' ? payload.paymentMethod : '';
  if (!['cod', 'stripe'].includes(paymentMethod)) {
    throw new HttpError(400, 'Please select a valid payment method.');
  }
  if (!isPaymentMethodAvailable(paymentMethod)) {
    throw new HttpError(
      400,
      'Selected card payment gateway is not configured with merchant credentials yet. Please choose Cash on Delivery.'
    );
  }

  const zone = await getDeliveryZoneById(db, payload.deliveryZoneId);
  if (!zone) {
    throw new HttpError(400, 'Please select a valid delivery zone.');
  }

  const customerName =
    typeof payload.customerName === 'string' && payload.customerName.trim()
      ? payload.customerName.trim()
      : customer?.fullName || '';
  const customerEmail =
    typeof payload.customerEmail === 'string' && payload.customerEmail.trim()
      ? payload.customerEmail.trim().toLowerCase()
      : customer?.email || '';
  const customerPhone = normalizeUsPhone(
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
    throw new HttpError(400, 'Please enter a valid US contact phone number.');
  }

  const addressSnapshot = validateAddressPayload(payload.deliveryAddress || {});

  let sourceItems = payload.items;
  if (customer && (!Array.isArray(sourceItems) || sourceItems.length === 0)) {
    sourceItems = await getCustomerCart(db, customer.id);
  }

  const pricing = await validateAndPriceItems(db, sourceItems);
  const deliveryCharge = zone.deliveryCharge;
  const finalTotal = roundMoney(pricing.productSubtotal + deliveryCharge);
  const estimatedDeliveryText =
    zone.estimatedRange ||
    'Delivery schedule will be confirmed by our Cambridge, Massachusetts team after order confirmation.';

  const orderId = `ord_${crypto.randomUUID()}`;
  const orderNumber = generateOrderNumber();
  const guestTokenRaw = customer ? null : crypto.randomBytes(24).toString('hex');
  const guestTokenHash = guestTokenRaw ? sha256(guestTokenRaw) : null;
  const now = new Date().toISOString();

  const initialOrderStatus = 'Pending Confirmation';
  const initialPaymentStatus = 'Pending';
  const customerNotes =
    typeof payload.customerNotes === 'string' ? payload.customerNotes.trim().slice(0, 500) : '';

  await db.transaction(async (tx) => {
    await tx.run(
      `INSERT INTO orders (
        id, order_number, idempotency_key, customer_id, guest_access_token_hash,
        customer_name, customer_email, customer_phone,
        delivery_address_json, delivery_zone_id, delivery_zone_name, delivery_charge, estimated_delivery_text,
        product_subtotal, discount_amount, final_total, total_quantity,
        payment_method, payment_status, order_status, customer_notes,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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

    for (const line of pricing.lineItems) {
      await tx.run(
        `INSERT INTO order_items (
          id, order_id, product_id, product_name_snapshot, product_slug_snapshot,
          product_image_snapshot, selected_variations_json, quantity,
          unit_price_at_purchase, original_unit_price_at_purchase, discount_at_purchase, item_subtotal
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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

      const updateRes = await tx.run(
        `UPDATE products
         SET stock_quantity = stock_quantity - ?,
             sales_count = sales_count + ?,
             availability_status = CASE
               WHEN stock_quantity - ? <= 0 THEN 'out_of_stock'
               WHEN stock_quantity - ? <= COALESCE(low_stock_threshold, 5) THEN 'almost_gone'
               ELSE 'in_stock'
             END,
             updated_at = ?
         WHERE id = ? AND stock_quantity >= ?`,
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

      const postRow = await tx.get('SELECT stock_quantity FROM products WHERE id = ?', line.product.id);
      const newQty = postRow ? postRow.stock_quantity : 0;
      const prevQty = newQty + line.quantity;

      await tx.run(
        `INSERT INTO inventory_transactions (
          id, product_id, order_id, variation_key, previous_quantity, quantity_delta, new_quantity,
          transaction_type, reason, admin_email, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'order_deduction', ?, 'system', ?)`,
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

    await tx.run(
      `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
       VALUES (?, ?, ?, ?, ?, 'customer', ?)`,
      `osh_${crypto.randomUUID()}`,
      orderId,
      initialOrderStatus,
      initialPaymentStatus,
      paymentMethod === 'cod'
        ? 'Cash on Delivery / Local Pickup order placed; awaiting confirmation.'
        : `Order created; awaiting ${paymentMethod.toUpperCase()} payment verification.`,
      now
    );

    if (paymentMethod === 'cod') {
      await createPaymentRecord(tx, {
        orderId,
        provider: 'cod',
        method: 'cod',
        amount: finalTotal,
        status: 'Pending',
      });
    }

    if (customer) {
      await tx.run('DELETE FROM cart_items WHERE customer_id = ?', customer.id);
    }
  });

  let createdOrder = await mapOrderRow(db, await db.get('SELECT * FROM orders WHERE id = ?', orderId));

  let paymentRedirectUrl = null;
  if (paymentMethod === 'stripe') {
    const callbackHost = requestOrigin || 'http://localhost:4000';
    const baseCallback = `${callbackHost}/api/payments/stripe/callback?orderNumber=${encodeURIComponent(
      orderNumber
    )}`;
    const init = await initiateStripePayment({
      order: createdOrder,
      urls: {
        successUrl: `${baseCallback}&outcome=success&session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseCallback}&outcome=cancel`,
      },
    });
    await createPaymentRecord(db, {
      orderId,
      provider: 'stripe',
      method: 'stripe',
      amount: finalTotal,
      providerPaymentId: init.providerPaymentId,
      status: 'Pending',
      rawResponse: init.rawResponse,
    });
    paymentRedirectUrl = init.redirectUrl;
  }

  createdOrder = await mapOrderRow(db, await db.get('SELECT * FROM orders WHERE id = ?', orderId));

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

export async function listCustomerOrders(db, customerId, { status = 'all', page = 1, limit = 10 } = {}) {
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
  const countRow = await db.get(`SELECT COUNT(*) AS count FROM orders WHERE ${where}`, ...params);
  const total = countRow?.count || 0;
  const rows = await db.all(
    `SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    safeLimit,
    offset
  );

  const orders = await Promise.all(rows.map((r) => mapOrderRow(db, r)));

  return {
    orders,
    total,
    page: safePage,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function getAuthorizedOrder(db, { orderNumber, customer, guestToken }) {
  const row = await db.get('SELECT * FROM orders WHERE order_number = ?', orderNumber);
  if (!row) {
    throw new HttpError(404, 'Order not found.');
  }

  if (row.customer_id) {
    if (!customer || row.customer_id !== customer.id) {
      throw new HttpError(403, 'You do not have permission to view this order.');
    }
    return mapOrderRow(db, row);
  }

  if (guestToken && row.guest_access_token_hash === sha256(guestToken)) {
    return mapOrderRow(db, row);
  }

  throw new HttpError(403, 'Valid guest order access token is required to view this order.');
}

export async function cancelCustomerOrder(db, { orderNumber, customer, guestToken, reason = '' }) {
  const order = await getAuthorizedOrder(db, { orderNumber, customer, guestToken });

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
  const nextPaymentStatus = order.paymentStatus;

  await db.transaction(async (tx) => {
    await tx.run(
      `UPDATE orders
       SET order_status = 'Cancelled', cancellation_reason = ?, cancelled_at = ?, updated_at = ?
       WHERE id = ?`,
      cleanReason,
      now,
      now,
      order.id
    );

    const alreadyRestored = await tx.get(
      "SELECT 1 AS ok FROM inventory_transactions WHERE order_id = ? AND transaction_type = 'order_cancellation_restock' LIMIT 1",
      order.id
    );

    if (!alreadyRestored) {
      for (const item of order.items) {
        await tx.run(
          `UPDATE products
           SET stock_quantity = stock_quantity + ?,
               sales_count = MAX(0, sales_count - ?),
               availability_status = CASE
                 WHEN stock_quantity + ? <= COALESCE(low_stock_threshold, 5) THEN 'almost_gone'
                 ELSE 'in_stock'
               END,
               updated_at = ?
           WHERE id = ?`,
          item.quantity,
          item.quantity,
          item.quantity,
          now,
          item.productId
        );
        const postRow = await tx.get('SELECT stock_quantity FROM products WHERE id = ?', item.productId);
        const newQty = postRow ? postRow.stock_quantity : item.quantity;
        await tx.run(
          `INSERT INTO inventory_transactions (
            id, product_id, order_id, variation_key, previous_quantity, quantity_delta, new_quantity,
            transaction_type, reason, admin_email, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'order_cancellation_restock', ?, 'customer', ?)`,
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

    await tx.run(
      `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
       VALUES (?, ?, 'Cancelled', ?, ?, 'customer', ?)`,
      `osh_${crypto.randomUUID()}`,
      order.id,
      nextPaymentStatus,
      `${cleanReason}${noteSuffix}`,
      now
    );
  });

  const updated = await mapOrderRow(db, await db.get('SELECT * FROM orders WHERE id = ?', order.id));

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
 * Handles server-side verification for Stripe Checkout callbacks with duplicate-processing protection.
 */
export async function handleGatewayCallback(db, { provider, params }) {
  const orderNumber = params.orderNumber;
  if (!orderNumber) {
    throw new HttpError(400, 'Missing order reference in payment callback.');
  }

  const orderRow = await db.get('SELECT * FROM orders WHERE order_number = ?', orderNumber);
  if (!orderRow) {
    throw new HttpError(404, 'Order not found.');
  }

  if (orderRow.payment_status === 'Paid') {
    return mapOrderRow(db, orderRow);
  }

  if (orderRow.order_status === 'Cancelled') {
    throw new HttpError(409, 'Order was already cancelled and cannot accept payment completion.');
  }

  const now = new Date().toISOString();

  if (provider === 'stripe') {
    const sessionId = params.session_id;
    const outcome = params.outcome;

    const storedPayment = await db.get(
      "SELECT * FROM payments WHERE order_id = ? AND payment_provider = 'stripe' ORDER BY initiated_at DESC LIMIT 1",
      orderRow.id
    );
    if (storedPayment?.provider_payment_id && sessionId && storedPayment.provider_payment_id !== sessionId) {
      throw new HttpError(400, 'Stripe session reference does not match this order.');
    }

    if (outcome === 'cancel' || !sessionId) {
      const nextStatus = outcome === 'cancel' ? 'Cancelled' : 'Failed';
      await db.run(
        'UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?',
        nextStatus,
        now,
        orderRow.id
      );
      await db.run(
        `UPDATE payments SET payment_status = ?, completed_at = ? WHERE order_id = ? AND payment_provider = 'stripe'`,
        nextStatus,
        now,
        orderRow.id
      );
      await db.run(
        `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
         VALUES (?, ?, ?, ?, ?, 'stripe', ?)`,
        `osh_${crypto.randomUUID()}`,
        orderRow.id,
        orderRow.order_status,
        nextStatus,
        `Stripe payment ${nextStatus.toLowerCase()}.`,
        now
      );
      return mapOrderRow(db, await db.get('SELECT * FROM orders WHERE id = ?', orderRow.id));
    }

    const verification = await verifyStripePayment({ sessionId });
    if (
      verification.verified &&
      roundMoney(verification.amount) === roundMoney(orderRow.final_total) &&
      (!verification.orderNumber || verification.orderNumber === orderRow.order_number)
    ) {
      await db.transaction(async (tx) => {
        await tx.run(
          `UPDATE orders SET payment_status = 'Paid', order_status = 'Confirmed', updated_at = ? WHERE id = ?`,
          now,
          orderRow.id
        );
        await tx.run(
          `UPDATE payments SET payment_status = 'Paid', provider_transaction_ref = ?, provider_response_json = ?, completed_at = ?
           WHERE order_id = ? AND payment_provider = 'stripe'`,
          verification.transactionRef,
          JSON.stringify(verification.rawResponse),
          now,
          orderRow.id
        );
        await tx.run(
          `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
           VALUES (?, ?, 'Confirmed', 'Paid', ?, 'stripe', ?)`,
          `osh_${crypto.randomUUID()}`,
          orderRow.id,
          `Stripe payment verified (Ref: ${verification.transactionRef}).`,
          now
        );
      });
    } else {
      await db.run(
        `UPDATE orders SET payment_status = 'Failed', updated_at = ? WHERE id = ?`,
        now,
        orderRow.id
      );
      await db.run(
        `UPDATE payments SET payment_status = 'Failed', provider_response_json = ?, completed_at = ?
         WHERE order_id = ? AND payment_provider = 'stripe'`,
        JSON.stringify(verification.rawResponse || {}),
        now,
        orderRow.id
      );
      await db.run(
        `INSERT INTO order_status_history (id, order_id, order_status, payment_status, note, actor, created_at)
         VALUES (?, ?, ?, 'Failed', 'Stripe server verification failed.', 'stripe', ?)`,
        `osh_${crypto.randomUUID()}`,
        orderRow.id,
        orderRow.order_status,
        now
      );
    }

    return mapOrderRow(db, await db.get('SELECT * FROM orders WHERE id = ?', orderRow.id));
  }

  throw new HttpError(400, 'Unsupported payment callback provider.');
}
