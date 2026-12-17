import { Category, CuratedCollection, Product, SelectedVariations } from '../types/catalog';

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

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    ...init,
  });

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
  getCategories: () => apiRequest<{ categories: Category[] }>('/api/catalog/categories'),
  getCollections: () => apiRequest<{ collections: CuratedCollection[] }>('/api/catalog/collections'),
  getProducts: () => apiRequest<{ products: Product[]; total: number }>('/api/catalog/products'),
  getProductBySlug: (slug: string) =>
    apiRequest<{ product: Product }>(`/api/catalog/products/${encodeURIComponent(slug)}`),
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
