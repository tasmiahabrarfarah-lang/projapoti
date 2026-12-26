import crypto from 'node:crypto';
import { SERVER_CONFIG } from '../config.mjs';
import { HttpError } from '../utils/http.mjs';

export function getPaymentCapabilities() {
  const stripeCfg = SERVER_CONFIG.payments.stripe;
  const stripeReady = Boolean(stripeCfg.secretKey);

  return [
    {
      id: 'cod',
      name: 'Cash on Delivery (COD) / Local Pickup',
      description: 'Pay in cash when your Projapoti order is picked up or delivered locally in Cambridge, MA (availability confirmed per order).',
      available: true,
      requiresExternalCredentials: false,
      missingRequirements: [],
    },
    {
      id: 'stripe',
      name: 'Credit / Debit Card, Apple Pay & Google Pay (Stripe)',
      description:
        'Pay securely via official Stripe Checkout with server-side payment verification. Card details never touch our servers.',
      available: stripeReady,
      requiresExternalCredentials: !stripeReady,
      missingRequirements: stripeReady ? [] : ['STRIPE_SECRET_KEY'],
    },
  ];
}

export function isPaymentMethodAvailable(methodId) {
  const cap = getPaymentCapabilities().find((m) => m.id === methodId);
  return Boolean(cap && cap.available);
}

/**
 * Official Stripe Checkout Sessions API (USD, server-verified)
 */
export async function initiateStripePayment({ order, urls }) {
  const cfg = SERVER_CONFIG.payments.stripe;
  if (!cfg.secretKey) {
    throw new HttpError(
      503,
      'Stripe secret key is not configured on the server.',
      'GATEWAY_NOT_CONFIGURED'
    );
  }

  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('success_url', urls.successUrl);
  form.set('cancel_url', urls.cancelUrl);
  form.set('client_reference_id', order.orderNumber);
  form.set('customer_email', order.customerEmail);
  form.set('metadata[orderNumber]', order.orderNumber);
  form.set('line_items[0][price_data][currency]', 'usd');
  form.set(
    'line_items[0][price_data][product_data][name]',
    `Projapoti Order ${order.orderNumber}`
  );
  form.set(
    'line_items[0][price_data][unit_amount]',
    String(Math.round(Number(order.finalTotal) * 100))
  );
  form.set('line_items[0][quantity]', '1');

  const initRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  const data = await initRes.json().catch(() => ({}));
  if (!initRes.ok || !data.id || !data.url) {
    throw new HttpError(502, 'Unable to initiate Stripe Checkout session.', 'STRIPE_INIT_FAILED');
  }

  return {
    provider: 'stripe',
    redirectUrl: data.url,
    providerPaymentId: data.id,
    rawResponse: { id: data.id, payment_status: data.payment_status },
  };
}

export async function verifyStripePayment({ sessionId }) {
  const cfg = SERVER_CONFIG.payments.stripe;
  if (!cfg.secretKey) {
    throw new HttpError(503, 'Stripe secret key is not configured on the server.');
  }

  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: {
        Authorization: `Bearer ${cfg.secretKey}`,
      },
    }
  );

  const data = await res.json().catch(() => ({}));
  const paid =
    res.ok &&
    data.payment_status === 'paid' &&
    String(data.currency || '').toLowerCase() === 'usd';

  return {
    verified: paid,
    amount: typeof data.amount_total === 'number' ? Number((data.amount_total / 100).toFixed(2)) : null,
    currency: 'USD',
    transactionRef: data.payment_intent || data.id || null,
    orderNumber: data.client_reference_id || data.metadata?.orderNumber || null,
    status: paid ? 'Paid' : 'Failed',
    rawResponse: {
      id: data.id,
      payment_status: data.payment_status,
      payment_intent: data.payment_intent,
      client_reference_id: data.client_reference_id,
    },
  };
}

export async function createPaymentRecord(
  db,
  { orderId, provider, method, amount, providerPaymentId = null, status = 'Pending', rawResponse = null }
) {
  const id = `pay_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO payments (
      id, order_id, payment_provider, payment_method, provider_payment_id,
      amount, currency, payment_status, provider_response_json, initiated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    orderId,
    provider,
    method,
    providerPaymentId,
    amount,
    SERVER_CONFIG.currencyCode || 'USD',
    status,
    rawResponse ? JSON.stringify(rawResponse) : null,
    now
  );
  return id;
}
