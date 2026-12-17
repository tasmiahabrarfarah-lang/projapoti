import {
  CartItem,
  Product,
  ProductVariationOption,
  SelectedVariations,
} from '../types/catalog';
import { getAvailabilityInfo } from './catalog';

export interface HydratedCartItem {
  item: CartItem;
  product: Product;
  lineSubtotal: number;
  maxStock: number;
}

export function normalizeOption(option: string | ProductVariationOption): ProductVariationOption {
  if (typeof option === 'string') {
    return { value: option, available: true };
  }
  return {
    value: option.value,
    available: option.available !== false,
    swatch: option.swatch,
  };
}

export function getDefaultVariationsForProduct(product: Product): SelectedVariations {
  if (!product.variations || product.variations.length === 0) {
    return {};
  }

  const defaults: SelectedVariations = {};
  for (const group of product.variations) {
    const firstAvailable = group.options
      .map(normalizeOption)
      .find((opt) => opt.available !== false);
    if (firstAvailable) {
      defaults[group.label] = firstAvailable.value;
    }
  }
  return defaults;
}

export function formatSelectedVariations(selected: SelectedVariations): string {
  const entries = Object.entries(selected).filter(([, value]) => Boolean(value));
  if (entries.length === 0) return '';
  return entries.map(([label, value]) => `${label}: ${value}`).join(' · ');
}

export function buildCartKey(productId: string, selectedVariations: SelectedVariations): string {
  const sortedEntries = Object.entries(selectedVariations)
    .filter(([, v]) => Boolean(v))
    .sort(([a], [b]) => a.localeCompare(b));
  return `${productId}::${JSON.stringify(sortedEntries)}`;
}

export function sanitizeStoredCart(rawItems: unknown, catalog: Product[]): CartItem[] {
  if (!Array.isArray(rawItems) || catalog.length === 0) return [];

  const sanitized: CartItem[] = [];
  const byKey = new Map<string, CartItem>();

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const candidate = entry as Partial<CartItem>;
    if (typeof candidate.productId !== 'string') continue;

    const product = catalog.find((p) => p.id === candidate.productId);
    if (!product) continue;

    const availability = getAvailabilityInfo(product);
    if (!availability.isPurchasable || product.stockQuantity <= 0) continue;

    const variations: SelectedVariations =
      candidate.selectedVariations && typeof candidate.selectedVariations === 'object'
        ? Object.fromEntries(
            Object.entries(candidate.selectedVariations).filter(
              ([k, v]) => typeof k === 'string' && typeof v === 'string'
            )
          )
        : {};

    const rawQty = Number(candidate.quantity);
    if (!Number.isFinite(rawQty) || rawQty < 1) continue;

    const cartKey = buildCartKey(product.id, variations);
    const existing = byKey.get(cartKey);
    const combinedQty = Math.min(
      product.stockQuantity,
      Math.floor(rawQty) + (existing ? existing.quantity : 0)
    );

    const normalized: CartItem = {
      cartKey,
      productId: product.id,
      selectedVariations: variations,
      quantity: Math.max(1, combinedQty),
      addedAt: typeof candidate.addedAt === 'string' ? candidate.addedAt : new Date().toISOString(),
    };

    byKey.set(cartKey, normalized);
  }

  for (const item of byKey.values()) {
    sanitized.push(item);
  }
  return sanitized;
}

export function sanitizeStoredIds(rawIds: unknown, catalog: Product[]): string[] {
  if (!Array.isArray(rawIds) || catalog.length === 0) return [];
  const validSet = new Set(catalog.map((p) => p.id));
  const seen = new Set<string>();
  const result: string[] = [];

  for (const id of rawIds) {
    if (typeof id === 'string' && validSet.has(id) && !seen.has(id)) {
      seen.add(id);
      result.push(id);
    }
  }
  return result;
}

export function hydrateCartItems(cartItems: CartItem[], catalog: Product[]): HydratedCartItem[] {
  const hydrated: HydratedCartItem[] = [];

  for (const item of cartItems) {
    const product = catalog.find((p) => p.id === item.productId);
    if (!product) continue;
    const availability = getAvailabilityInfo(product);
    if (!availability.isPurchasable) continue;

    const clampedQty = Math.max(1, Math.min(item.quantity, product.stockQuantity));
    hydrated.push({
      item: { ...item, quantity: clampedQty },
      product,
      lineSubtotal: product.price * clampedQty,
      maxStock: product.stockQuantity,
    });
  }

  return hydrated;
}

export function calculateCartTotals(hydratedItems: HydratedCartItem[]): {
  totalUnits: number;
  subtotal: number;
} {
  let totalUnits = 0;
  let subtotal = 0;

  for (const entry of hydratedItems) {
    totalUnits += entry.item.quantity;
    subtotal += entry.lineSubtotal;
  }

  return { totalUnits, subtotal };
}
