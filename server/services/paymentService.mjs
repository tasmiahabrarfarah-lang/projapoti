import crypto from 'node:crypto';
import { SERVER_CONFIG } from '../config.mjs';
import { HttpError } from '../utils/http.mjs';

export function getPaymentCapabilities() {
  const bkashCfg = SERVER_CONFIG.payments.bkash;
  const sslCfg = SERVER_CONFIG.payments.sslcommerz;
  const nagadCfg = SERVER_CONFIG.payments.nagad;
  const rocketCfg = SERVER_CONFIG.payments.rocket;

  const bkashReady = Boolean(
    bkashCfg.baseUrl && bkashCfg.appKey && bkashCfg.appSecret && bkashCfg.username && bkashCfg.password
  );
  const sslReady = Boolean(sslCfg.storeId && sslCfg.storePassword);
  const nagadReady = Boolean(nagadCfg.baseUrl && nagadCfg.merchantId && nagadCfg.privateKey);
  const rocketReady = Boolean(rocketCfg.baseUrl && rocketCfg.merchantId && rocketCfg.apiKey);

  return [
    {
      id: 'cod',
      name: 'Cash on Delivery (COD)',
      description: 'Pay in cash when your Projapoti parcel arrives at your doorstep.',
      available: true,
      requiresExternalCredentials: false,
      missingRequirements: [],
    },
    {
      id: 'bkash',
      name: 'bKash (Official Tokenized Checkout)',
      description:
        'Pay securely via official bKash merchant gateway redirect & server-side verification.',
      available: bkashReady,
      requiresExternalCredentials: !bkashReady,
      missingRequirements: bkashReady
        ? []
        : ['BKASH_APP_KEY', 'BKASH_APP_SECRET', 'BKASH_USERNAME', 'BKASH_PASSWORD'],
    },
    {
      id: 'sslcommerz',
      name: 'Debit / Credit Cards & Online Banking (SSLCommerz)',
      description:
        'Official Bangladesh gateway for Visa, Mastercard, AMEX, and mobile banking without storing card numbers.',
      available: sslReady,
      requiresExternalCredentials: !sslReady,
      missingRequirements: sslReady ? [] : ['SSLCOMMERZ_STORE_ID', 'SSLCOMMERZ_STORE_PASSWD'],
    },
    {
      id: 'nagad',
      name: 'Nagad (Official Merchant API)',
      description: 'Official Nagad merchant payment initiation and cryptographic callback verification.',
      available: nagadReady,
      requiresExternalCredentials: !nagadReady,
      missingRequirements: nagadReady
        ? []
        : ['NAGAD_BASE_URL', 'NAGAD_MERCHANT_ID', 'NAGAD_MERCHANT_PRIVATE_KEY', 'NAGAD_PG_PUBLIC_KEY'],
    },
    {
      id: 'rocket',
      name: 'Rocket (Official Merchant API)',
      description: 'Prepared integration adapter awaiting official DBBL Rocket merchant API credentials.',
      available: rocketReady,
      requiresExternalCredentials: !rocketReady,
      missingRequirements: rocketReady ? [] : ['ROCKET_BASE_URL', 'ROCKET_MERCHANT_ID', 'ROCKET_API_KEY'],
    },
  ];
}

export function isPaymentMethodAvailable(methodId) {
  const cap = getPaymentCapabilities().find((m) => m.id === methodId);
  return Boolean(cap && cap.available);
}

/**
 * Official bKash Tokenized Checkout API:
 * 1. Grant token (`tokenized/checkout/token/grant`)
 * 2. Create payment (`tokenized/checkout/create`)
 */
export async function initiateBkashPayment({ order, callbackUrl }) {
  const cfg = SERVER_CONFIG.payments.bkash;
  if (!cfg.appKey || !cfg.appSecret || !cfg.username || !cfg.password) {
    throw new HttpError(
      503,
      'bKash merchant credentials are not configured on the server.',
      'GATEWAY_NOT_CONFIGURED'
    );
  }

  const grantRes = await fetch(`${cfg.baseUrl}/tokenized/checkout/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      username: cfg.username,
      password: cfg.password,
    },
    body: JSON.stringify({
      app_key: cfg.appKey,
      app_secret: cfg.appSecret,
    }),
  });

  const grantData = await grantRes.json().catch(() => ({}));
  if (!grantRes.ok || !grantData.id_token) {
    throw new HttpError(502, 'Unable to obtain bKash authorization token.', 'BKASH_TOKEN_FAILED');
  }

  const createRes = await fetch(`${cfg.baseUrl}/tokenized/checkout/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      authorization: grantData.id_token,
      'x-app-key': cfg.appKey,
    },
    body: JSON.stringify({
      mode: '0011',
      payerReference: order.customerPhone,
      callbackURL: callbackUrl,
      amount: String(order.finalTotal),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: order.orderNumber,
    }),
  });

  const createData = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !createData.bkashURL || !createData.paymentID) {
    throw new HttpError(502, 'Unable to initiate bKash payment session.', 'BKASH_CREATE_FAILED');
  }

  return {
    provider: 'bkash',
    redirectUrl: createData.bkashURL,
    providerPaymentId: createData.paymentID,
    rawResponse: { statusCode: createData.statusCode, paymentID: createData.paymentID },
  };
}

export async function verifyBkashPayment({ paymentID }) {
  const cfg = SERVER_CONFIG.payments.bkash;
  const grantRes = await fetch(`${cfg.baseUrl}/tokenized/checkout/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      username: cfg.username,
      password: cfg.password,
    },
    body: JSON.stringify({ app_key: cfg.appKey, app_secret: cfg.appSecret }),
  });
  const grantData = await grantRes.json().catch(() => ({}));
  if (!grantRes.ok || !grantData.id_token) {
    throw new HttpError(502, 'Unable to verify bKash authorization.');
  }

  const execRes = await fetch(`${cfg.baseUrl}/tokenized/checkout/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      authorization: grantData.id_token,
      'x-app-key': cfg.appKey,
    },
    body: JSON.stringify({ paymentID }),
  });

  const execData = await execRes.json().catch(() => ({}));
  const completed =
    execRes.ok &&
    execData.statusCode === '0000' &&
    execData.transactionStatus === 'Completed';

  return {
    verified: completed,
    amount: execData.amount ? Number(execData.amount) : null,
    currency: execData.currency || 'BDT',
    transactionRef: execData.trxID || null,
    status: completed ? 'Paid' : 'Failed',
    rawResponse: {
      statusCode: execData.statusCode,
      transactionStatus: execData.transactionStatus,
      trxID: execData.trxID,
    },
  };
}

/**
 * Official SSLCommerz v4 Session Initiation & Order Validation API
 */
export async function initiateSslCommerzPayment({ order, urls }) {
  const cfg = SERVER_CONFIG.payments.sslcommerz;
  if (!cfg.storeId || !cfg.storePassword) {
    throw new HttpError(
      503,
      'SSLCommerz merchant credentials are not configured on the server.',
      'GATEWAY_NOT_CONFIGURED'
    );
  }

  const base = cfg.isSandbox
    ? 'https://sandbox.sslcommerz.com'
    : 'https://securepay.sslcommerz.com';

  const form = new URLSearchParams({
    store_id: cfg.storeId,
    store_passwd: cfg.storePassword,
    total_amount: String(order.finalTotal),
    currency: 'BDT',
    tran_id: order.orderNumber,
    success_url: urls.successUrl,
    fail_url: urls.failUrl,
    cancel_url: urls.cancelUrl,
    ipn_url: urls.ipnUrl,
    cus_name: order.customerName,
    cus_email: order.customerEmail,
    cus_add1: order.deliveryAddress.streetAddress,
    cus_city: order.deliveryAddress.district,
    cus_country: 'Bangladesh',
    cus_phone: order.customerPhone,
    shipping_method: 'Courier',
    product_name: `Projapoti Order ${order.orderNumber}`,
    product_category: 'Lifestyle',
    product_profile: 'physical-goods',
  });

  const initRes = await fetch(`${base}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const data = await initRes.json().catch(() => ({}));
  if (!initRes.ok || data.status !== 'SUCCESS' || !data.GatewayPageURL) {
    throw new HttpError(502, 'Unable to initiate SSLCommerz payment session.', 'SSL_INIT_FAILED');
  }

  return {
    provider: 'sslcommerz',
    redirectUrl: data.GatewayPageURL,
    providerPaymentId: data.sessionkey || order.orderNumber,
    rawResponse: { status: data.status, sessionkey: data.sessionkey },
  };
}

export async function verifySslCommerzPayment({ valId }) {
  const cfg = SERVER_CONFIG.payments.sslcommerz;
  const base = cfg.isSandbox
    ? 'https://sandbox.sslcommerz.com'
    : 'https://securepay.sslcommerz.com';

  const query = new URLSearchParams({
    val_id: valId,
    store_id: cfg.storeId,
    store_passwd: cfg.storePassword,
    format: 'json',
  });

  const valRes = await fetch(`${base}/validator/api/validationserverAPI.php?${query.toString()}`);
  const data = await valRes.json().catch(() => ({}));
  const valid =
    valRes.ok &&
    (data.status === 'VALID' || data.status === 'VALIDATED') &&
    data.currency_type === 'BDT';

  return {
    verified: valid,
    amount: data.amount ? Number(data.amount) : null,
    currency: data.currency_type || 'BDT',
    transactionRef: data.bank_tran_id || data.tran_id || null,
    orderNumber: data.tran_id || null,
    status: valid ? 'Paid' : 'Failed',
    rawResponse: { status: data.status, tran_id: data.tran_id, bank_tran_id: data.bank_tran_id },
  };
}

export function createPaymentRecord(
  db,
  { orderId, provider, method, amount, providerPaymentId = null, status = 'Pending', rawResponse = null }
) {
  const id = `pay_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO payments (
      id, order_id, payment_provider, payment_method, provider_payment_id,
      amount, currency, payment_status, provider_response_json, initiated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'BDT', ?, ?, ?)`
  ).run(
    id,
    orderId,
    provider,
    method,
    providerPaymentId,
    amount,
    status,
    rawResponse ? JSON.stringify(rawResponse) : null,
    now
  );
  return id;
}
