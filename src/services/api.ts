import {
  Category,
  CuratedCollection,
  Product,
  SelectedVariations,
  StorefrontCmsConfig,
} from '../types/catalog';

export interface CustomerProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  profileImage: string;
  status: 'active' | 'suspended';
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServerWishlistItem {
  id: string;
  productId: string;
  selectedVariations: SelectedVariations;
  createdAt: string;
}

export interface ServerCartItem {
  id: string;
  cartKey: string;
  productId: string;
  selectedVariations: SelectedVariations;
  quantity: number;
  addedAt: string;
  updatedAt: string;
}

export interface GuestSyncPayload {
  guestCart: {
    productId: string;
    selectedVariations: SelectedVariations;
    quantity: number;
  }[];
  guestWishlistIds: string[];
}

export interface DeliveryZone {
  id: string;
  slug: string;
  name: string;
  zoneType: 'local_metro' | 'us_standard' | 'us_express' | 'custom';
  deliveryCharge: number;
  estimatedRange: string | null;
  conditions: string | null;
}

export interface PaymentMethodCapability {
  id: 'cod' | 'stripe';
  name: string;
  description: string;
  available: boolean;
  requiresExternalCredentials: boolean;
  missingRequirements: string[];
}

export interface CheckoutConfigResponse {
  countryCode: string;
  currencyCode: string;
  currencySymbol: string;
  divisions: string[];
  deliveryZones: DeliveryZone[];
  paymentMethods: PaymentMethodCapability[];
}

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  alternativePhone: string;
  division: string;
  district: string;
  area: string;
  streetAddress: string;
  postalCode: string;
  deliveryInstructions: string;
  countryCode: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddressInputPayload {
  label?: string;
  recipientName: string;
  phone: string;
  alternativePhone?: string;
  division: string;
  district: string;
  area: string;
  streetAddress: string;
  postalCode?: string;
  deliveryInstructions?: string;
  isDefault?: boolean;
}

export interface OrderPricingPreview {
  items: {
    productId: string;
    productName: string;
    productImage: string;
    selectedVariations: SelectedVariations;
    quantity: number;
    unitPrice: number;
    originalUnitPrice?: number;
    itemSubtotal: number;
  }[];
  totalQuantity: number;
  productSubtotal: number;
  discountSavings: number;
  deliveryZone: DeliveryZone;
  deliveryCharge: number;
  finalTotal: number;
}

export interface OrderItemSnapshot {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  productImage: string;
  selectedVariations: SelectedVariations;
  quantity: number;
  unitPrice: number;
  originalUnitPrice?: number;
  discountAtPurchase: number;
  itemSubtotal: number;
}

export interface OrderStatusHistoryEntry {
  id: string;
  orderStatus: string;
  paymentStatus: string;
  note: string;
  actor: string;
  createdAt: string;
}

export interface OrderPaymentRecord {
  id: string;
  provider: string;
  method: string;
  transactionRef: string | null;
  providerPaymentId: string | null;
  amount: number;
  currency: string;
  paymentStatus: string;
  initiatedAt: string;
  completedAt: string | null;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: {
    recipientName: string;
    phone: string;
    alternativePhone?: string;
    division: string;
    district: string;
    area: string;
    streetAddress: string;
    postalCode?: string;
    deliveryInstructions?: string;
    countryCode: string;
  };
  deliveryZoneId: string;
  deliveryZoneName: string;
  deliveryCharge: number;
  estimatedDeliveryText: string | null;
  productSubtotal: number;
  discountAmount: number;
  finalTotal: number;
  totalQuantity: number;
  paymentMethod: 'cod' | 'stripe';
  paymentStatus: 'Pending' | 'Paid' | 'Failed' | 'Cancelled' | 'Refunded' | 'Partially Refunded';
  orderStatus:
    | 'Pending Confirmation'
    | 'Confirmed'
    | 'Processing'
    | 'Shipped'
    | 'Out for Delivery'
    | 'Delivered'
    | 'Cancelled';
  customerNotes: string;
  cancellationReason: string | null;
  cancelledAt: string | null;
  canCancel: boolean;
  items: OrderItemSnapshot[];
  statusHistory: OrderStatusHistoryEntry[];
  payments: OrderPaymentRecord[];
  createdAt: string;
  updatedAt: string;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
export const hasConfiguredApiBaseUrl = Boolean(API_BASE_URL);

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Resolves uploaded or bundled image URLs safely across same-origin and split-origin hosts.
 * Local backend uploads (`/api/media/...`) are prefixed with VITE_API_BASE_URL when set.
 */
export function resolveMediaUrl(url: string | undefined | null, fallback = ''): string {
  const clean = (url || '').trim();
  if (!clean) return fallback;
  if (clean.startsWith('/api/media/')) {
    return resolveApiUrl(clean);
  }
  return clean;
}

interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
  credentialsMode?: RequestCredentials;
}

async function apiRequest<T>(path: string, init: ApiRequestOptions = {}): Promise<T> {
  const { timeoutMs = 15000, credentialsMode = 'include', headers: extraHeaders, ...fetchInit } = init;
  const method = (fetchInit.method || 'GET').toUpperCase();
  const hasBody = fetchInit.body !== undefined && method !== 'GET' && method !== 'HEAD';

  const mergedHeaders: Record<string, string> = {};
  if (hasBody) {
    mergedHeaders['Content-Type'] = 'application/json';
  }
  if (extraHeaders) {
    const normalized = new Headers(extraHeaders);
    normalized.forEach((value, key) => {
      mergedHeaders[key] = value;
    });
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timedOut = false;
  const timeoutId =
    controller && timeoutMs > 0
      ? window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  let res: Response;
  try {
    res = await fetch(resolveApiUrl(path), {
      credentials: credentialsMode,
      headers: Object.keys(mergedHeaders).length > 0 ? mergedHeaders : undefined,
      signal: fetchInit.signal ?? controller?.signal,
      ...fetchInit,
    });
  } catch {
    if (timedOut) {
      throw new ApiError(
        504,
        `Request timed out while contacting the backend (${API_BASE_URL || 'same origin'}). The server may still be waking up — please try again.`,
        'API_TIMEOUT'
      );
    }
    throw new ApiError(
      0,
      `Unable to reach the backend (${API_BASE_URL || 'same origin'}). Check that the Render server is awake and APP_ORIGIN includes this site.`,
      'NETWORK_OR_CORS_ERROR'
    );
  } finally {
    if (timeoutId !== null) window.clearTimeout(timeoutId);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiError(
      res.status || 503,
      res.status === 404
        ? 'Backend API endpoint is not deployed on this host.'
        : 'Unexpected non-JSON response from API.',
      res.status === 404 ? 'API_NOT_DEPLOYED' : 'NON_JSON_RESPONSE'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof data.error === 'string' ? data.error : 'Request failed. Please try again.',
      typeof data.code === 'string' ? data.code : 'API_ERROR'
    );
  }
  return data as T;
}

export const catalogApi = {
  getStorefrontConfig: () =>
    apiRequest<StorefrontCmsConfig>('/api/catalog/storefront', {
      credentialsMode: 'omit',
      timeoutMs: 20000,
    }),
  getCategories: () =>
    apiRequest<{ categories: Category[] }>('/api/catalog/categories', {
      credentialsMode: 'omit',
      timeoutMs: 20000,
    }),
  getCollections: () =>
    apiRequest<{ collections: CuratedCollection[] }>('/api/catalog/collections', {
      credentialsMode: 'omit',
      timeoutMs: 20000,
    }),
  getProducts: () =>
    apiRequest<{ products: Product[]; total: number }>('/api/catalog/products', {
      credentialsMode: 'omit',
      timeoutMs: 20000,
    }),
  getProductBySlug: (slug: string) =>
    apiRequest<{ product: Product }>(`/api/catalog/products/${encodeURIComponent(slug)}`, {
      credentialsMode: 'omit',
      timeoutMs: 20000,
    }),
};

export const authApi = {
  me: () => apiRequest<{ customer: CustomerProfile | null }>('/api/auth/me'),
  register: (
    payload: {
      fullName: string;
      email: string;
      password: string;
      confirmPassword: string;
      phone?: string;
      acceptedTerms: boolean;
    } & GuestSyncPayload
  ) =>
    apiRequest<{
      customer: CustomerProfile;
      wishlist: ServerWishlistItem[];
      cart: ServerCartItem[];
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (
    payload: {
      email: string;
      password: string;
      rememberMe: boolean;
    } & GuestSyncPayload
  ) =>
    apiRequest<{
      customer: CustomerProfile;
      wishlist: ServerWishlistItem[];
      cart: ServerCartItem[];
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (email: string) =>
    apiRequest<{
      emailDelivered: boolean;
      smtpConfigured: boolean;
      message: string;
      devResetUrl?: string;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload: {
    token: string;
    newPassword: string;
    confirmNewPassword: string;
  }) =>
    apiRequest<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const accountApi = {
  updateProfile: (payload: { fullName: string; phone?: string; profileImage?: string }) =>
    apiRequest<{ customer: CustomerProfile }>('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload: {
    currentPassword: string;
    newPassword: string;
    confirmNewPassword: string;
  }) =>
    apiRequest<{ ok: boolean; message: string }>('/api/account/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const addressApi = {
  list: () => apiRequest<{ addresses: SavedAddress[] }>('/api/account/addresses'),
  create: (payload: AddressInputPayload) =>
    apiRequest<{ addresses: SavedAddress[] }>('/api/account/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: AddressInputPayload) =>
    apiRequest<{ addresses: SavedAddress[] }>(`/api/account/addresses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  setDefault: (id: string) =>
    apiRequest<{ addresses: SavedAddress[] }>(
      `/api/account/addresses/${encodeURIComponent(id)}/default`,
      { method: 'POST' }
    ),
  remove: (id: string) =>
    apiRequest<{ addresses: SavedAddress[] }>(`/api/account/addresses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};

export const customerStoreApi = {
  getWishlist: () => apiRequest<{ wishlist: ServerWishlistItem[] }>('/api/wishlist'),
  addWishlistItem: (productId: string, selectedVariations: SelectedVariations = {}) =>
    apiRequest<{ wishlist: ServerWishlistItem[] }>('/api/wishlist', {
      method: 'POST',
      body: JSON.stringify({ productId, selectedVariations }),
    }),
  removeWishlistItem: (productId: string) =>
    apiRequest<{ wishlist: ServerWishlistItem[] }>(
      `/api/wishlist/${encodeURIComponent(productId)}`,
      { method: 'DELETE' }
    ),
  getCart: () => apiRequest<{ cart: ServerCartItem[] }>('/api/cart'),
  addCartItem: (payload: {
    productId: string;
    quantity: number;
    selectedVariations: SelectedVariations;
  }) =>
    apiRequest<{ cart: ServerCartItem[] }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCartItem: (payload: {
    productId: string;
    selectedVariations: SelectedVariations;
    quantity: number;
    nextVariations?: SelectedVariations;
  }) =>
    apiRequest<{ cart: ServerCartItem[] }>('/api/cart/items', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  removeCartItem: (payload: { productId: string; selectedVariations: SelectedVariations }) =>
    apiRequest<{ cart: ServerCartItem[] }>('/api/cart/items', {
      method: 'DELETE',
      body: JSON.stringify(payload),
    }),
  clearCart: () => apiRequest<{ cart: ServerCartItem[] }>('/api/cart', { method: 'DELETE' }),
};

export const checkoutApi = {
  getConfig: () => apiRequest<CheckoutConfigResponse>('/api/checkout/config'),
  previewPricing: (payload: {
    items: { productId: string; selectedVariations: SelectedVariations; quantity: number }[];
    deliveryZoneId: string;
  }) =>
    apiRequest<OrderPricingPreview>('/api/checkout/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const ordersApi = {
  placeOrder: (payload: {
    idempotencyKey: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    deliveryZoneId: string;
    deliveryAddress: AddressInputPayload;
    paymentMethod: string;
    customerNotes?: string;
    items: { productId: string; selectedVariations: SelectedVariations; quantity: number }[];
  }) =>
    apiRequest<{
      order: OrderRecord;
      guestAccessToken?: string | null;
      deduplicated: boolean;
      paymentRedirectUrl: string | null;
      emailNotification: { delivered: boolean; reason?: string };
    }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  list: (params: { status?: string; page?: number; limit?: number } = {}) => {
    const sp = new URLSearchParams();
    if (params.status) sp.set('status', params.status);
    if (params.page) sp.set('page', String(params.page));
    if (params.limit) sp.set('limit', String(params.limit));
    return apiRequest<{
      orders: OrderRecord[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/api/orders?${sp.toString()}`);
  },
  getByOrderNumber: (orderNumber: string, guestToken?: string) => {
    const query = guestToken ? `?token=${encodeURIComponent(guestToken)}` : '';
    return apiRequest<{ order: OrderRecord }>(
      `/api/orders/${encodeURIComponent(orderNumber)}${query}`
    );
  },
  cancelOrder: (orderNumber: string, payload: { reason?: string; guestToken?: string } = {}) =>
    apiRequest<{
      order: OrderRecord;
      emailNotification: { delivered: boolean; reason?: string };
    }>(`/api/orders/${encodeURIComponent(orderNumber)}/cancel`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const communityApi = {
  subscribeNewsletter: (email: string) =>
    apiRequest<{ email: string; alreadySubscribed: boolean; message: string }>(
      '/api/newsletter/subscribe',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    ),
  submitContactMessage: (payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
  }) =>
    apiRequest<{
      id: string;
      name: string;
      email: string;
      subject: string;
      createdAt: string;
      message: string;
    }>('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
