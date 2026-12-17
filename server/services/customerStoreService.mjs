import crypto from 'node:crypto';
import { buildVariationKey, sanitizeVariations } from '../utils/crypto.mjs';
import { HttpError } from '../utils/http.mjs';
import { getProductByIdFromDb } from './catalogService.mjs';

function isProductPurchasable(product) {
  return (
    Boolean(product) &&
    product.stockQuantity > 0 &&
    product.availabilityStatus !== 'out_of_stock' &&
    product.availabilityStatus !== 'coming_soon'
  );
}

function validateVariationsForProduct(product, selectedVariations) {
  const clean = sanitizeVariations(selectedVariations);
  if (!product.variations || product.variations.length === 0) {
    return clean;
  }

  for (const group of product.variations) {
    const chosen = clean[group.label];
    if (!chosen) continue;
    const match = group.options.find((opt) =>
      typeof opt === 'string' ? opt === chosen : opt.value === chosen
    );
    if (!match) {
      throw new HttpError(400, `Invalid option "${chosen}" for ${group.label}.`);
    }
    if (typeof match !== 'string' && match.available === false) {
      throw new HttpError(400, `Option "${chosen}" for ${group.label} is currently unavailable.`);
    }
  }
  return clean;
}

export function getCustomerWishlist(db, customerId) {
  const rows = db
    .prepare(
      `SELECT id, product_id, selected_variation_key, selected_variations_json, created_at
       FROM wishlist_items
       WHERE customer_id = ?
       ORDER BY created_at DESC`
    )
    .all(customerId);

  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    selectedVariations: JSON.parse(r.selected_variations_json || '{}'),
    createdAt: r.created_at,
  }));
}

export function addCustomerWishlistItem(db, customerId, productId, selectedVariations = {}) {
  const product = getProductByIdFromDb(db, productId);
  if (!product) {
    throw new HttpError(404, 'Product not found.');
  }
  const cleanVariations = validateVariationsForProduct(product, selectedVariations);
  const variationKey = buildVariationKey(cleanVariations);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT OR IGNORE INTO wishlist_items (id, customer_id, product_id, selected_variation_key, selected_variations_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    `wish_${crypto.randomUUID()}`,
    customerId,
    productId,
    variationKey,
    JSON.stringify(cleanVariations),
    now
  );

  return getCustomerWishlist(db, customerId);
}

export function removeCustomerWishlistItem(db, customerId, productId) {
  db.prepare('DELETE FROM wishlist_items WHERE customer_id = ? AND product_id = ?').run(
    customerId,
    productId
  );
  return getCustomerWishlist(db, customerId);
}

export function getCustomerCart(db, customerId) {
  const rows = db
    .prepare(
      `SELECT ci.id, ci.product_id, ci.variation_key, ci.selected_variations_json, ci.quantity, ci.created_at, ci.updated_at
       FROM cart_items ci
       JOIN products p ON p.id = ci.product_id
       WHERE ci.customer_id = ? AND p.is_active = 1
       ORDER BY ci.created_at DESC`
    )
    .all(customerId);

  return rows.map((r) => ({
    id: r.id,
    cartKey: `${r.product_id}::${r.variation_key || '[]'}`,
    productId: r.product_id,
    selectedVariations: JSON.parse(r.selected_variations_json || '{}'),
    quantity: r.quantity,
    addedAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function addCustomerCartItem(db, customerId, { productId, quantity = 1, selectedVariations = {} }) {
  const product = getProductByIdFromDb(db, productId);
  if (!product) {
    throw new HttpError(404, 'Product not found.');
  }
  if (!isProductPurchasable(product)) {
    throw new HttpError(400, `"${product.name}" is currently unavailable.`);
  }

  const cleanVariations = validateVariationsForProduct(product, selectedVariations);
  const variationKey = buildVariationKey(cleanVariations);
  const requestedQty = Math.max(1, Math.floor(Number(quantity) || 1));

  const existing = db
    .prepare(
      'SELECT id, quantity FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?'
    )
    .get(customerId, productId, variationKey);

  const otherUnitsRow = db
    .prepare(
      'SELECT COALESCE(SUM(quantity), 0) AS total FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key != ?'
    )
    .get(customerId, productId, variationKey);

  const maxAllowed = Math.max(0, product.stockQuantity - (otherUnitsRow?.total || 0));
  const currentQty = existing ? existing.quantity : 0;

  if (currentQty >= maxAllowed) {
    throw new HttpError(
      400,
      `Only ${product.stockQuantity} unit(s) available in stock.`,
      'STOCK_LIMIT'
    );
  }

  const finalQty = Math.min(maxAllowed, currentQty + requestedQty);
  const now = new Date().toISOString();

  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?').run(
      finalQty,
      now,
      existing.id
    );
  } else {
    db.prepare(
      `INSERT INTO cart_items (id, customer_id, product_id, variation_key, selected_variations_json, quantity, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `cart_${crypto.randomUUID()}`,
      customerId,
      productId,
      variationKey,
      JSON.stringify(cleanVariations),
      finalQty,
      now,
      now
    );
  }

  return getCustomerCart(db, customerId);
}

export function updateCustomerCartItem(db, customerId, payload) {
  const { productId, selectedVariations = {}, quantity, nextVariations } = payload;
  const product = getProductByIdFromDb(db, productId);
  if (!product) {
    throw new HttpError(404, 'Product not found.');
  }
  if (!isProductPurchasable(product)) {
    throw new HttpError(400, `"${product.name}" is currently unavailable.`);
  }

  const oldKey = buildVariationKey(sanitizeVariations(selectedVariations));
  const existing = db
    .prepare(
      'SELECT id, quantity, selected_variations_json FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?'
    )
    .get(customerId, productId, oldKey);

  if (!existing) {
    throw new HttpError(404, 'Cart item not found.');
  }

  const desiredQty = Math.max(1, Math.floor(Number(quantity) || existing.quantity));
  const now = new Date().toISOString();

  // Optional variation change inside customer account/cart
  if (nextVariations && typeof nextVariations === 'object') {
    const cleanNext = validateVariationsForProduct(product, nextVariations);
    const nextKey = buildVariationKey(cleanNext);

    if (nextKey !== oldKey) {
      const targetRow = db
        .prepare(
          'SELECT id, quantity FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?'
        )
        .get(customerId, productId, nextKey);

      const otherUnitsRow = db
        .prepare(
          'SELECT COALESCE(SUM(quantity), 0) AS total FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key NOT IN (?, ?)'
        )
        .get(customerId, productId, oldKey, nextKey);

      const maxAllowed = Math.max(1, product.stockQuantity - (otherUnitsRow?.total || 0));
      const mergedQty = Math.min(maxAllowed, desiredQty + (targetRow ? targetRow.quantity : 0));

      db.exec('BEGIN;');
      try {
        db.prepare('DELETE FROM cart_items WHERE id = ?').run(existing.id);
        if (targetRow) {
          db.prepare('UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?').run(
            mergedQty,
            now,
            targetRow.id
          );
        } else {
          db.prepare(
            `INSERT INTO cart_items (id, customer_id, product_id, variation_key, selected_variations_json, quantity, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            `cart_${crypto.randomUUID()}`,
            customerId,
            productId,
            nextKey,
            JSON.stringify(cleanNext),
            mergedQty,
            now,
            now
          );
        }
        db.exec('COMMIT;');
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }

      return getCustomerCart(db, customerId);
    }
  }

  const otherUnitsRow = db
    .prepare(
      'SELECT COALESCE(SUM(quantity), 0) AS total FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key != ?'
    )
    .get(customerId, productId, oldKey);

  const maxAllowed = Math.max(1, product.stockQuantity - (otherUnitsRow?.total || 0));
  const safeQty = Math.min(maxAllowed, desiredQty);

  db.prepare('UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?').run(
    safeQty,
    now,
    existing.id
  );

  return getCustomerCart(db, customerId);
}

export function removeCustomerCartItem(db, customerId, { productId, selectedVariations = {} }) {
  const variationKey = buildVariationKey(sanitizeVariations(selectedVariations));
  db.prepare(
    'DELETE FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?'
  ).run(customerId, productId, variationKey);
  return getCustomerCart(db, customerId);
}

export function clearCustomerCart(db, customerId) {
  db.prepare('DELETE FROM cart_items WHERE customer_id = ?').run(customerId);
  return [];
}

/**
 * Safely merges guest cart + guest wishlist into an authenticated customer's DB store
 * without overwriting or losing existing database entries.
 */
export function syncGuestStateToCustomer(db, customerId, { guestCart = [], guestWishlistIds = [] }) {
  const now = new Date().toISOString();

  db.exec('BEGIN;');
  try {
    // 1. Merge Wishlist (INSERT OR IGNORE prevents duplicates)
    if (Array.isArray(guestWishlistIds)) {
      const insertWish = db.prepare(
        `INSERT OR IGNORE INTO wishlist_items (id, customer_id, product_id, selected_variation_key, selected_variations_json, created_at)
         VALUES (?, ?, ?, '', '{}', ?)`
      );
      for (const productId of guestWishlistIds) {
        if (typeof productId !== 'string') continue;
        const product = getProductByIdFromDb(db, productId);
        if (!product) continue;
        insertWish.run(`wish_${crypto.randomUUID()}`, customerId, productId, now);
      }
    }

    // 2. Merge Cart (combines quantities for identical variation, keeps distinct variations separate)
    if (Array.isArray(guestCart)) {
      for (const entry of guestCart) {
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.productId !== 'string') continue;

        const product = getProductByIdFromDb(db, entry.productId);
        if (!product || !isProductPurchasable(product)) continue;

        let cleanVariations = {};
        try {
          cleanVariations = validateVariationsForProduct(product, entry.selectedVariations || {});
        } catch {
          continue;
        }

        const variationKey = buildVariationKey(cleanVariations);
        const guestQty = Math.max(1, Math.floor(Number(entry.quantity) || 1));

        const existing = db
          .prepare(
            'SELECT id, quantity FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?'
          )
          .get(customerId, product.id, variationKey);

        const otherUnitsRow = db
          .prepare(
            'SELECT COALESCE(SUM(quantity), 0) AS total FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key != ?'
          )
          .get(customerId, product.id, variationKey);

        const maxAllowed = Math.max(0, product.stockQuantity - (otherUnitsRow?.total || 0));
        if (maxAllowed <= 0) continue;

        const mergedQty = Math.min(maxAllowed, (existing ? existing.quantity : 0) + guestQty);
        if (existing) {
          db.prepare('UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?').run(
            mergedQty,
            now,
            existing.id
          );
        } else {
          db.prepare(
            `INSERT INTO cart_items (id, customer_id, product_id, variation_key, selected_variations_json, quantity, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            `cart_${crypto.randomUUID()}`,
            customerId,
            product.id,
            variationKey,
            JSON.stringify(cleanVariations),
            mergedQty,
            now,
            now
          );
        }
      }
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return {
    wishlist: getCustomerWishlist(db, customerId),
    cart: getCustomerCart(db, customerId),
  };
}
