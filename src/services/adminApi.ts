import {
  Category,
  CuratedCollection,
  Product,
  StorefrontCmsConfig,
} from '../types/catalog';
import { ApiError, DeliveryZone, OrderRecord, resolveApiUrl, SavedAddress } from './api';

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: 'super_admin' | 'staff';
  permissions: string[];
  status: 'active' | 'inactive';
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAnalyticsResponse {
  range: string;
  startIso: string;
  endIso: string;
  overview: {
    totalRevenue: number;
    paidOrderCount: number;
    averageOrderValue: number;
    pendingPaymentValue: number;
    cancelledValue: number;
    refundedValue: number;
    totalOrders: number;
    pendingOrders: number;
    processingOrders: number;
    completedOrders: number;
    cancelledOrders: number;
    totalCustomers: number;
    newCustomers: number;
    returningCustomers: number;
    avgOrdersPerCustomer: number;
    totalProducts: number;
    lowStockProducts: number;
    outOfStockProducts: number;
  };
  charts: {
    revenueOverTime: { date: string; revenue: number; orders: number }[];
    bestSellingProducts: {
      productId: string;
      name: string;
      unitsSold: number;
      grossValue: number;
      paidRevenue: number;
    }[];
    leastSellingProducts: {
      productId: string;
      name: string;
      unitsSold: number;
      stockQuantity: number;
    }[];
    salesByCategory: {
      categorySlug: string;
      unitsSold: number;
      grossValue: number;
      paidRevenue: number;
    }[];
    orderStatusDistribution: { status: string; count: number }[];
    ordersByPaymentMethod: {
      method: string;
      count: number;
      paidRevenue: number;
      pendingValue: number;
    }[];
  };
}

export interface InventoryOverviewResponse {
  items: Product[];
  alerts: {
    lowStock: {
      productId: string;
      name: string;
      sku: string;
      stockQuantity: number;
      threshold: number;
    }[];
    outOfStock: {
      productId: string;
      name: string;
      sku: string;
      stockQuantity: number;
    }[];
    unavailableVariations: {
      productId: string;
      productName: string;
      label: string;
      option: string;
      stock: number;
    }[];
  };
}

export interface InventoryMovementEntry {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  variationKey: string;
  orderId: string | null;
  previousQuantity: number | null;
  quantityDelta: number;
  newQuantity: number | null;
  transactionType: string;
  reason: string;
  adminEmail: string;
  createdAt: string;
}

export interface AdminCustomerSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  profileImage: string;
  status: 'active' | 'suspended';
  emailVerified: boolean;
  totalOrders: number;
  totalOrderValue: number;
  paidValue: number;
  lastOrderAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminActivityLogEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  actionType: string;
  affectedEntity: string;
  affectedId: string | null;
  previousValue: unknown;
  newValue: unknown;
  createdAt: string;
}

export interface AdminDeliveryZone extends DeliveryZone {
  sortOrder: number;
  isActive: boolean;
}

async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const targetUrl = resolveApiUrl(path);
  let res: Response;
  try {
    res = await fetch(targetUrl, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
      ...init,
    });
  } catch {
    throw new ApiError(
      0,
      `Unable to reach the backend (${API_BASE_URL_DISPLAY()}). Check that your Render server is awake, VITE_API_BASE_URL is correct, and Render APP_ORIGIN includes ${typeof window !== 'undefined' ? window.location.origin : 'this site'}.`,
      'NETWORK_OR_CORS_ERROR'
    );
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new ApiError(
      res.status || 503,
      'Admin backend API is not deployed on this host.',
      'API_NOT_DEPLOYED'
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof data.error === 'string' ? data.error : 'Admin request failed.',
      typeof data.code === 'string' ? data.code : 'ADMIN_API_ERROR'
    );
  }
  return data as T;
}

function API_BASE_URL_DISPLAY(): string {
  const base = (import.meta.env.VITE_API_BASE_URL || '').trim();
  return base || 'same origin';
}

export const adminAuthApi = {
  me: () => adminRequest<{ admin: AdminUser | null }>('/api/admin/auth/me'),
  login: (payload: { email: string; password: string }) =>
    adminRequest<{ admin: AdminUser }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => adminRequest<{ ok: boolean }>('/api/admin/auth/logout', { method: 'POST' }),
  forgotPassword: (email: string) =>
    adminRequest<{
      emailDelivered: boolean;
      smtpConfigured: boolean;
      message: string;
      devResetUrl?: string;
    }>('/api/admin/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (payload: {
    token: string;
    newPassword: string;
    confirmNewPassword: string;
  }) =>
    adminRequest<{ ok: boolean; message: string }>('/api/admin/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const adminMediaApi = {
  uploadImage: (payload: { base64Data: string; filename: string }) =>
    adminRequest<{ url: string; filename: string; mime: string; bytes: number }>(
      '/api/admin/media/upload',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};

export const adminDashboardApi = {
  getAnalytics: (params: { range?: string; dateFrom?: string; dateTo?: string } = {}) => {
    const sp = new URLSearchParams();
    if (params.range) sp.set('range', params.range);
    if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
    if (params.dateTo) sp.set('dateTo', params.dateTo);
    return adminRequest<AdminAnalyticsResponse>(`/api/admin/analytics?${sp.toString()}`);
  },
  getProducts: (params: Record<string, string | number> = {}) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return adminRequest<{
      products: Product[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/api/admin/products?${sp.toString()}`);
  },
  createProduct: (payload: Record<string, unknown>) =>
    adminRequest<{ product: Product }>('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProduct: (id: string, payload: Record<string, unknown>) =>
    adminRequest<{ product: Product }>(`/api/admin/products/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteOrArchiveProduct: (id: string, hard = false) =>
    adminRequest<{ archived: boolean; deleted: boolean; reason?: string }>(
      `/api/admin/products/${encodeURIComponent(id)}${hard ? '?hard=true' : ''}`,
      { method: 'DELETE' }
    ),
  bulkProducts: (payload: Record<string, unknown>) =>
    adminRequest<{ updatedCount: number }>('/api/admin/products/bulk', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getCategoriesAndCollections: () =>
    adminRequest<{
      categories: (Category & { sortOrder?: number; isActive?: boolean })[];
      collections: (CuratedCollection & { sortOrder?: number; isActive?: boolean })[];
    }>('/api/admin/categories'),
  createCategory: (payload: Record<string, unknown>) =>
    adminRequest<{ categories: Category[] }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCategory: (id: string, payload: Record<string, unknown>) =>
    adminRequest<{ categories: Category[] }>(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteOrDeactivateCategory: (id: string) =>
    adminRequest<{ deactivated: boolean; deleted: boolean; categories: Category[] }>(
      `/api/admin/categories/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  createCollection: (payload: Record<string, unknown>) =>
    adminRequest<{ collections: CuratedCollection[] }>('/api/admin/collections', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCollection: (id: string, payload: Record<string, unknown>) =>
    adminRequest<{ collections: CuratedCollection[] }>(
      `/api/admin/collections/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),
  getInventory: (params: { filter?: string; q?: string } = {}) => {
    const sp = new URLSearchParams();
    if (params.filter) sp.set('filter', params.filter);
    if (params.q) sp.set('q', params.q);
    return adminRequest<InventoryOverviewResponse>(`/api/admin/inventory?${sp.toString()}`);
  },
  adjustInventory: (productId: string, payload: Record<string, unknown>) =>
    adminRequest<{ product: Product }>(`/api/admin/inventory/${encodeURIComponent(productId)}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getInventoryMovements: (productId = 'all', limit = 60) =>
    adminRequest<{ movements: InventoryMovementEntry[] }>(
      `/api/admin/inventory/movements?productId=${encodeURIComponent(productId)}&limit=${limit}`
    ),
  getOrders: (params: Record<string, string | number> = {}) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return adminRequest<{
      orders: OrderRecord[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/api/admin/orders?${sp.toString()}`);
  },
  getOrderDetail: (orderNumber: string) =>
    adminRequest<{ order: OrderRecord }>(`/api/admin/orders/${encodeURIComponent(orderNumber)}`),
  updateOrderStatus: (
    orderNumber: string,
    payload: { orderStatus: string; note?: string; markCodCollected?: boolean }
  ) =>
    adminRequest<{ order: OrderRecord; emailNotification: { delivered: boolean } }>(
      `/api/admin/orders/${encodeURIComponent(orderNumber)}/status`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),
  getCustomers: (q = '', status = 'all') =>
    adminRequest<{ customers: AdminCustomerSummary[] }>(
      `/api/admin/customers?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`
    ),
  getCustomerDetail: (id: string) =>
    adminRequest<{
      customer: AdminCustomerSummary;
      addresses: SavedAddress[];
      orders: OrderRecord[];
    }>(`/api/admin/customers/${encodeURIComponent(id)}`),
  updateCustomerStatus: (id: string, status: 'active' | 'suspended') =>
    adminRequest<{ customer: AdminCustomerSummary }>(
      `/api/admin/customers/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) }
    ),
  getCmsState: () => adminRequest<StorefrontCmsConfig>('/api/admin/cms'),
  createAnnouncement: (payload: Record<string, unknown>) =>
    adminRequest<StorefrontCmsConfig>('/api/admin/cms/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAnnouncement: (id: string, payload: Record<string, unknown>) =>
    adminRequest<StorefrontCmsConfig>(`/api/admin/cms/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAnnouncement: (id: string) =>
    adminRequest<StorefrontCmsConfig>(`/api/admin/cms/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  createBanner: (payload: Record<string, unknown>) =>
    adminRequest<StorefrontCmsConfig>('/api/admin/cms/banners', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateBanner: (id: string, payload: Record<string, unknown>) =>
    adminRequest<StorefrontCmsConfig>(`/api/admin/cms/banners/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteBanner: (id: string) =>
    adminRequest<StorefrontCmsConfig>(`/api/admin/cms/banners/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  updateHero: (payload: Record<string, unknown>) =>
    adminRequest<StorefrontCmsConfig>('/api/admin/cms/hero', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateFeaturedCollections: (featuredCollections: string[]) =>
    adminRequest<StorefrontCmsConfig>('/api/admin/cms/featured-collections', {
      method: 'PUT',
      body: JSON.stringify({ featuredCollections }),
    }),
  updateBusinessSettings: (payload: Record<string, unknown>) =>
    adminRequest<StorefrontCmsConfig>('/api/admin/settings/business', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getStorefrontSettings: () => adminRequest<StorefrontCmsConfig>('/api/admin/settings/storefront'),
  updateStorefrontSettingsBundle: (payload: Record<string, unknown>) =>
    adminRequest<StorefrontCmsConfig>('/api/admin/settings/storefront', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resetStorefrontSettings: () =>
    adminRequest<StorefrontCmsConfig>('/api/admin/settings/reset', {
      method: 'POST',
    }),
  getDeliveryZones: () =>
    adminRequest<{ zones: AdminDeliveryZone[] }>('/api/admin/delivery-zones'),
  createDeliveryZone: (payload: Record<string, unknown>) =>
    adminRequest<{ zones: AdminDeliveryZone[] }>('/api/admin/delivery-zones', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDeliveryZone: (id: string, payload: Record<string, unknown>) =>
    adminRequest<{ zones: AdminDeliveryZone[] }>(
      `/api/admin/delivery-zones/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    ),
  getStaffAdmins: () => adminRequest<{ admins: AdminUser[] }>('/api/admin/staff'),
  createStaffAdmin: (payload: Record<string, unknown>) =>
    adminRequest<{ admin: AdminUser }>('/api/admin/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStaffAdmin: (id: string, payload: Record<string, unknown>) =>
    adminRequest<{ admin: AdminUser }>(`/api/admin/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  getActivityLogs: (entity = 'all', limit = 60) =>
    adminRequest<{ logs: AdminActivityLogEntry[] }>(
      `/api/admin/activity-logs?entity=${encodeURIComponent(entity)}&limit=${limit}`
    ),
};
