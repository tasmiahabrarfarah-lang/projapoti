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

export async function getCustomerWishlist(db, customerId) {
  const rows = await db.all(
    `SELECT id, product_id, selected_variation_key, selected_variations_json, created_at
     FROM wishlist_items
     WHERE customer_id = ?
     ORDER BY created_at DESC`,
    customerId
  );

  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    selectedVariations: JSON.parse(r.selected_variations_json || '{}'),
    createdAt: r.created_at,
  }));
}

export async function addCustomerWishlistItem(db, customerId, productId, selectedVariations = {}) {
  const product = await getProductByIdFromDb(db, productId);
  if (!product) {
    throw new HttpError(404, 'Product not found.');
  }
  const cleanVariations = validateVariationsForProduct(product, selectedVariations);
  const variationKey = buildVariationKey(cleanVariations);
  const now = new Date().toISOString();

  await db.run(
    `INSERT OR IGNORE INTO wishlist_items (id, customer_id, product_id, selected_variation_key, selected_variations_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    `wish_${crypto.randomUUID()}`,
    customerId,
    productId,
    variationKey,
    JSON.stringify(cleanVariations),
    now
  );

  return getCustomerWishlist(db, customerId);
}

export async function removeCustomerWishlistItem(db, customerId, productId) {
  await db.run(
    'DELETE FROM wishlist_items WHERE customer_id = ? AND product_id = ?',
    customerId,
    productId
  );
  return getCustomerWishlist(db, customerId);
}

export async function getCustomerCart(db, customerId) {
  const rows = await db.all(
    `SELECT ci.id, ci.product_id, ci.variation_key, ci.selected_variations_json, ci.quantity, ci.created_at, ci.updated_at
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.customer_id = ? AND p.is_active = 1
     ORDER BY ci.created_at DESC`,
    customerId
  );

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

export async function addCustomerCartItem(db, customerId, { productId, quantity = 1, selectedVariations = {} }) {
  const product = await getProductByIdFromDb(db, productId);
  if (!product) {
    throw new HttpError(404, 'Product not found.');
  }
  if (!isProductPurchasable(product)) {
    throw new HttpError(400, `"${product.name}" is currently unavailable.`);
  }

  const cleanVariations = validateVariationsForProduct(product, selectedVariations);
  const variationKey = buildVariationKey(cleanVariations);
  const requestedQty = Math.max(1, Math.floor(Number(quantity) || 1));

  const existing = await db.get(
    'SELECT id, quantity FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?',
    customerId,
    productId,
    variationKey
  );

  const otherUnitsRow = await db.get(
    'SELECT COALESCE(SUM(quantity), 0) AS total FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key != ?',
    customerId,
    productId,
    variationKey
  );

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
    await db.run(
      'UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?',
      finalQty,
      now,
      existing.id
    );
  } else {
    await db.run(
      `INSERT INTO cart_items (id, customer_id, product_id, variation_key, selected_variations_json, quantity, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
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

export async function updateCustomerCartItem(db, customerId, payload) {
  const { productId, selectedVariations = {}, quantity, nextVariations } = payload;
  const product = await getProductByIdFromDb(db, productId);
  if (!product) {
    throw new HttpError(404, 'Product not found.');
  }
  if (!isProductPurchasable(product)) {
    throw new HttpError(400, `"${product.name}" is currently unavailable.`);
  }

  const oldKey = buildVariationKey(sanitizeVariations(selectedVariations));
  const existing = await db.get(
    'SELECT id, quantity, selected_variations_json FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?',
    customerId,
    productId,
    oldKey
  );

  if (!existing) {
    throw new HttpError(404, 'Cart item not found.');
  }

  const desiredQty = Math.max(1, Math.floor(Number(quantity) || existing.quantity));
  const now = new Date().toISOString();

  if (nextVariations && typeof nextVariations === 'object') {
    const cleanNext = validateVariationsForProduct(product, nextVariations);
    const nextKey = buildVariationKey(cleanNext);

    if (nextKey !== oldKey) {
      const targetRow = await db.get(
        'SELECT id, quantity FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?',
        customerId,
        productId,
        nextKey
      );

      const otherUnitsRow = await db.get(
        'SELECT COALESCE(SUM(quantity), 0) AS total FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key NOT IN (?, ?)',
        customerId,
        productId,
        oldKey,
        nextKey
      );

      const maxAllowed = Math.max(1, product.stockQuantity - (otherUnitsRow?.total || 0));
      const mergedQty = Math.min(maxAllowed, desiredQty + (targetRow ? targetRow.quantity : 0));

      await db.transaction(async (tx) => {
        await tx.run('DELETE FROM cart_items WHERE id = ?', existing.id);
        if (targetRow) {
          await tx.run(
            'UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?',
            mergedQty,
            now,
            targetRow.id
          );
        } else {
          await tx.run(
            `INSERT INTO cart_items (id, customer_id, product_id, variation_key, selected_variations_json, quantity, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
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
      });

      return getCustomerCart(db, customerId);
    }
  }

  const otherUnitsRow = await db.get(
    'SELECT COALESCE(SUM(quantity), 0) AS total FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key != ?',
    customerId,
    productId,
    oldKey
  );

  const maxAllowed = Math.max(1, product.stockQuantity - (otherUnitsRow?.total || 0));
  const safeQty = Math.min(maxAllowed, desiredQty);

  await db.run(
    'UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?',
    safeQty,
    now,
    existing.id
  );

  return getCustomerCart(db, customerId);
}

export async function removeCustomerCartItem(db, customerId, { productId, selectedVariations = {} }) {
  const variationKey = buildVariationKey(sanitizeVariations(selectedVariations));
  await db.run(
    'DELETE FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?',
    customerId,
    productId,
    variationKey
  );
  return getCustomerCart(db, customerId);
}

export async function clearCustomerCart(db, customerId) {
  await db.run('DELETE FROM cart_items WHERE customer_id = ?', customerId);
  return [];
}

/**
 * Safely merges guest cart + guest wishlist into an authenticated customer's DB store
 * without overwriting or losing existing database entries.
 */
export async function syncGuestStateToCustomer(db, customerId, { guestCart = [], guestWishlistIds = [] }) {
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    if (Array.isArray(guestWishlistIds)) {
      for (const productId of guestWishlistIds) {
        if (typeof productId !== 'string') continue;
        const product = await getProductByIdFromDb(tx, productId);
        if (!product) continue;
        await tx.run(
          `INSERT OR IGNORE INTO wishlist_items (id, customer_id, product_id, selected_variation_key, selected_variations_json, created_at)
           VALUES (?, ?, ?, '', '{}', ?)`,
          `wish_${crypto.randomUUID()}`,
          customerId,
          productId,
          now
        );
      }
    }

    if (Array.isArray(guestCart)) {
      for (const entry of guestCart) {
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.productId !== 'string') continue;

        const product = await getProductByIdFromDb(tx, entry.productId);
        if (!product || !isProductPurchasable(product)) continue;

        let cleanVariations = {};
        try {
          cleanVariations = validateVariationsForProduct(product, entry.selectedVariations || {});
        } catch {
          continue;
        }

        const variationKey = buildVariationKey(cleanVariations);
        const guestQty = Math.max(1, Math.floor(Number(entry.quantity) || 1));

        const existing = await tx.get(
          'SELECT id, quantity FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key = ?',
          customerId,
          product.id,
          variationKey
        );

        const otherUnitsRow = await tx.get(
          'SELECT COALESCE(SUM(quantity), 0) AS total FROM cart_items WHERE customer_id = ? AND product_id = ? AND variation_key != ?',
          customerId,
          product.id,
          variationKey
        );

        const maxAllowed = Math.max(0, product.stockQuantity - (otherUnitsRow?.total || 0));
        if (maxAllowed <= 0) continue;

        const mergedQty = Math.min(maxAllowed, (existing ? existing.quantity : 0) + guestQty);
        if (existing) {
          await tx.run(
            'UPDATE cart_items SET quantity = ?, updated_at = ? WHERE id = ?',
            mergedQty,
            now,
            existing.id
          );
        } else {
          await tx.run(
            `INSERT INTO cart_items (id, customer_id, product_id, variation_key, selected_variations_json, quantity, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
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
  });

  return {
    wishlist: await getCustomerWishlist(db, customerId),
    cart: await getCustomerCart(db, customerId),
  };
}
