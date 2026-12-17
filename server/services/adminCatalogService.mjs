import crypto from 'node:crypto';
import { HttpError } from '../utils/http.mjs';
import { logAdminAction } from './adminAuthService.mjs';
import {
  computeEffectiveAvailability,
  listCategories,
  listCollections,
  mapProductRow,
} from './catalogService.mjs';

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function validateProductPayload(db, payload, { isCreate = false, existingRow = null } = {}) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : existingRow?.name || '';
  if (name.length < 2 || name.length > 160) {
    throw new HttpError(400, 'Product name must be between 2 and 160 characters.');
  }

  const slug =
    typeof payload.slug === 'string' && payload.slug.trim()
      ? slugify(payload.slug)
      : existingRow?.slug || slugify(name);
  if (!slug) {
    throw new HttpError(400, 'Please enter a valid product slug.');
  }

  const categorySlug =
    typeof payload.categorySlug === 'string' && payload.categorySlug.trim()
      ? payload.categorySlug.trim()
      : existingRow?.category_slug;
  const catRow = db
    .prepare('SELECT id, slug FROM categories WHERE slug = ? AND parent_category_id IS NULL')
    .get(categorySlug);
  if (!catRow) {
    throw new HttpError(400, 'Please select a valid parent category.');
  }

  const subcategorySlug =
    typeof payload.subcategorySlug === 'string' && payload.subcategorySlug.trim()
      ? payload.subcategorySlug.trim()
      : existingRow?.subcategory_slug || '';
  const subRow = subcategorySlug
    ? db
        .prepare('SELECT id, slug FROM categories WHERE slug = ? AND parent_category_id = ?')
        .get(subcategorySlug, catRow.id)
    : null;
  if (subcategorySlug && !subRow) {
    throw new HttpError(400, 'Selected subcategory does not belong to the chosen category.');
  }

  const brand =
    typeof payload.brand === 'string' && payload.brand.trim()
      ? payload.brand.trim()
      : existingRow?.brand || 'Projapoti Atelier';
  const shortDescription =
    typeof payload.shortDescription === 'string'
      ? payload.shortDescription.trim()
      : existingRow?.short_description || '';
  const fullDescription =
    typeof payload.fullDescription === 'string' && payload.fullDescription.trim()
      ? payload.fullDescription.trim()
      : shortDescription || existingRow?.full_description || '';

  if (shortDescription.length < 4) {
    throw new HttpError(400, 'Please enter a short product description.');
  }

  const regularPriceRaw =
    payload.rawOriginalPrice ?? payload.originalPrice ?? payload.regularPrice;
  const sellingPriceRaw = payload.price;

  const price = Math.round(Number(sellingPriceRaw));
  if (!Number.isFinite(price) || price < 0) {
    throw new HttpError(400, 'Product price must be a non-negative number in BDT.');
  }

  let originalPrice = null;
  let discountPercentage = null;
  if (regularPriceRaw !== undefined && regularPriceRaw !== null && regularPriceRaw !== '') {
    const parsedOrig = Math.round(Number(regularPriceRaw));
    if (Number.isFinite(parsedOrig) && parsedOrig > price) {
      originalPrice = parsedOrig;
      discountPercentage = Math.round(((parsedOrig - price) / parsedOrig) * 100);
    }
  }

  const discountType =
    originalPrice && (payload.discountType === 'fixed' || payload.discountType === 'percentage')
      ? payload.discountType
      : originalPrice
        ? 'percentage'
        : null;
  const discountStartAt =
    typeof payload.discountStartAt === 'string' && payload.discountStartAt.trim()
      ? payload.discountStartAt.trim()
      : null;
  const discountEndAt =
    typeof payload.discountEndAt === 'string' && payload.discountEndAt.trim()
      ? payload.discountEndAt.trim()
      : null;

  const images = Array.isArray(payload.images)
    ? payload.images.filter((u) => typeof u === 'string' && u.trim()).map((u) => u.trim())
    : existingRow
      ? JSON.parse(existingRow.images_json || '[]')
      : [];
  if (images.length === 0) {
    images.push('/images/cat-stationery.jpg');
  }

  const stockQuantity =
    payload.stockQuantity !== undefined
      ? Math.max(0, Math.floor(Number(payload.stockQuantity) || 0))
      : existingRow?.stock_quantity ?? 0;
  const lowStockThreshold =
    payload.lowStockThreshold !== undefined
      ? Math.max(0, Math.floor(Number(payload.lowStockThreshold) || 5))
      : existingRow?.low_stock_threshold ?? 5;

  const requestedStatus = payload.availabilityStatus || existingRow?.availability_status || 'in_stock';
  const availabilityStatus = computeEffectiveAvailability(
    stockQuantity,
    requestedStatus,
    lowStockThreshold
  );

  const colors = Array.isArray(payload.colors)
    ? payload.colors.filter((c) => typeof c === 'string' && c.trim())
    : existingRow
      ? JSON.parse(existingRow.colors_json || '[]')
      : ['Blue'];

  const variations = Array.isArray(payload.variations)
    ? payload.variations
        .filter((v) => v && typeof v.label === 'string' && v.label.trim() && Array.isArray(v.options))
        .map((v) => ({
          label: v.label.trim(),
          options: v.options
            .map((opt) => {
              if (typeof opt === 'string') return { value: opt.trim(), available: true };
              if (opt && typeof opt.value === 'string' && opt.value.trim()) {
                return {
                  value: opt.value.trim(),
                  available: opt.available !== false,
                  ...(opt.swatch ? { swatch: String(opt.swatch).trim() } : {}),
                  ...(opt.sku ? { sku: String(opt.sku).trim() } : {}),
                  ...(opt.stock !== undefined && opt.stock !== ''
                    ? { stock: Math.max(0, Math.floor(Number(opt.stock) || 0)) }
                    : {}),
                  ...(opt.price !== undefined && opt.price !== ''
                    ? { price: Math.max(0, Math.round(Number(opt.price) || 0)) }
                    : {}),
                  ...(opt.image ? { image: String(opt.image).trim() } : {}),
                };
              }
              return null;
            })
            .filter(Boolean),
        }))
        .filter((v) => v.options.length > 0)
    : existingRow?.variations_json
      ? JSON.parse(existingRow.variations_json)
      : null;

  const tags = Array.isArray(payload.tags)
    ? payload.tags.map((t) => String(t).trim()).filter(Boolean)
    : existingRow
      ? JSON.parse(existingRow.tags_json || '[]')
      : [];

  const collectionSlugs = Array.isArray(payload.collectionSlugs)
    ? payload.collectionSlugs.map((s) => String(s).trim()).filter(Boolean)
    : existingRow
      ? JSON.parse(existingRow.collection_slugs_json || '[]')
      : [];

  const specifications =
    payload.specifications && typeof payload.specifications === 'object'
      ? Object.fromEntries(
          Object.entries(payload.specifications)
            .filter(([, val]) => typeof val === 'string' && val.trim())
            .map(([k, val]) => [k, String(val).trim()])
        )
      : existingRow?.specifications_json
        ? JSON.parse(existingRow.specifications_json)
        : null;

  const productType =
    typeof payload.productType === 'string' && payload.productType.trim()
      ? payload.productType.trim()
      : existingRow?.product_type || subRow?.slug || 'Lifestyle';

  const sku =
    typeof payload.sku === 'string' && payload.sku.trim()
      ? payload.sku.trim().toUpperCase()
      : existingRow?.sku || `PRJ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  // Check slug uniqueness
  const slugConflict = db
    .prepare('SELECT id FROM products WHERE slug = ? AND id != ?')
    .get(slug, existingRow?.id || '');
  if (slugConflict) {
    throw new HttpError(409, `Another product already uses slug "${slug}".`);
  }

  return {
    id: isCreate ? payload.id?.trim() || `prod_${crypto.randomBytes(4).toString('hex')}` : existingRow.id,
    sku,
    slug,
    name,
    shortDescription,
    fullDescription,
    categoryId: catRow.id,
    subcategoryId: subRow?.id || null,
    categorySlug: catRow.slug,
    subcategorySlug: subRow?.slug || '',
    brand,
    images,
    price,
    originalPrice,
    discountPercentage,
    discountType,
    discountStartAt,
    discountEndAt,
    stockQuantity,
    lowStockThreshold,
    availabilityStatus,
    colors,
    variations: variations && variations.length > 0 ? variations : null,
    tags,
    productType,
    collectionSlugs,
    specifications: specifications && Object.keys(specifications).length > 0 ? specifications : null,
    importantInfo:
      typeof payload.importantInfo === 'string' ? payload.importantInfo.trim() || null : existingRow?.important_info ?? null,
    isBestseller: payload.isBestseller !== undefined ? Boolean(payload.isBestseller) : Boolean(existingRow?.is_bestseller),
    isNewArrival: payload.isNewArrival !== undefined ? Boolean(payload.isNewArrival) : Boolean(existingRow?.is_new_arrival),
    isFeatured: payload.isFeatured !== undefined ? Boolean(payload.isFeatured) : Boolean(existingRow?.is_featured),
    isTrending: payload.isTrending !== undefined ? Boolean(payload.isTrending) : Boolean(existingRow?.is_trending),
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : existingRow ? Boolean(existingRow.is_active) : true,
    isArchived: payload.isArchived !== undefined ? Boolean(payload.isArchived) : Boolean(existingRow?.is_archived),
  };
}

export function listAdminProducts(db, query = {}) {
  const {
    q = '',
    category = 'all',
    brand = 'all',
    stockStatus = 'all',
    activeStatus = 'active_all',
    sortBy = 'updated_desc',
    page = 1,
    limit = 15,
  } = query;

  let rows = db.prepare('SELECT * FROM products').all().map(mapProductRow);

  if (activeStatus === 'active') rows = rows.filter((p) => p.isActive && !p.isArchived);
  else if (activeStatus === 'inactive') rows = rows.filter((p) => !p.isActive && !p.isArchived);
  else if (activeStatus === 'archived') rows = rows.filter((p) => p.isArchived);
  else rows = rows.filter((p) => !p.isArchived);

  if (category !== 'all') rows = rows.filter((p) => p.categorySlug === category);
  if (brand !== 'all') rows = rows.filter((p) => p.brand === brand);

  if (stockStatus === 'low') {
    rows = rows.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold);
  } else if (stockStatus === 'out') {
    rows = rows.filter((p) => p.stockQuantity <= 0 || p.availabilityStatus === 'out_of_stock');
  } else if (stockStatus === 'in_stock') {
    rows = rows.filter((p) => p.stockQuantity > p.lowStockThreshold && p.availabilityStatus === 'in_stock');
  }

  if (q.trim()) {
    const needle = q.trim().toLowerCase();
    rows = rows.filter(
      (p) =>
        p.name.toLowerCase().includes(needle) ||
        p.id.toLowerCase().includes(needle) ||
        p.sku.toLowerCase().includes(needle) ||
        p.brand.toLowerCase().includes(needle)
    );
  }

  rows.sort((a, b) => {
    switch (sortBy) {
      case 'name_asc':
        return a.name.localeCompare(b.name);
      case 'price_asc':
        return a.price - b.price;
      case 'price_desc':
        return b.price - a.price;
      case 'stock_asc':
        return a.stockQuantity - b.stockQuantity;
      case 'stock_desc':
        return b.stockQuantity - a.stockQuantity;
      case 'date_desc':
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      case 'updated_desc':
      default:
        return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
    }
  });

  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 15));
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.max(1, Math.min(totalPages, Number(page) || 1));
  const start = (safePage - 1) * safeLimit;

  return {
    products: rows.slice(start, start + safeLimit),
    total,
    page: safePage,
    totalPages,
  };
}

export function createAdminProduct(db, admin, payload) {
  const clean = validateProductPayload(db, payload, { isCreate: true });
  const now = new Date().toISOString();

  const existingId = db.prepare('SELECT id FROM products WHERE id = ?').get(clean.id);
  if (existingId) {
    throw new HttpError(409, `Product ID "${clean.id}" already exists.`);
  }

  db.exec('BEGIN;');
  try {
    db.prepare(
      `INSERT INTO products (
        id, sku, slug, name, short_description, full_description,
        category_id, subcategory_id, category_slug, subcategory_slug, brand,
        images_json, price, original_price, discount_percentage,
        discount_type, discount_start_at, discount_end_at,
        stock_quantity, low_stock_threshold, availability_status,
        colors_json, variations_json, tags_json, product_type,
        collection_slugs_json, specifications_json, important_info,
        is_bestseller, is_new_arrival, is_featured, is_trending,
        popularity_score, sales_count, is_active, is_archived, updated_by, created_at, updated_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?,
        ?, ?, ?, ?,
        50, 0, ?, ?, ?, ?, ?
      )`
    ).run(
      clean.id,
      clean.sku,
      clean.slug,
      clean.name,
      clean.shortDescription,
      clean.fullDescription,
      clean.categoryId,
      clean.subcategoryId,
      clean.categorySlug,
      clean.subcategorySlug,
      clean.brand,
      JSON.stringify(clean.images),
      clean.price,
      clean.originalPrice,
      clean.discountPercentage,
      clean.discountType,
      clean.discountStartAt,
      clean.discountEndAt,
      clean.stockQuantity,
      clean.lowStockThreshold,
      clean.availabilityStatus,
      JSON.stringify(clean.colors),
      clean.variations ? JSON.stringify(clean.variations) : null,
      JSON.stringify(clean.tags),
      clean.productType,
      JSON.stringify(clean.collectionSlugs),
      clean.specifications ? JSON.stringify(clean.specifications) : null,
      clean.importantInfo,
      clean.isBestseller ? 1 : 0,
      clean.isNewArrival ? 1 : 0,
      clean.isFeatured ? 1 : 0,
      clean.isTrending ? 1 : 0,
      clean.isActive ? 1 : 0,
      clean.isArchived ? 1 : 0,
      admin.email,
      now,
      now
    );

    if (clean.stockQuantity > 0) {
      db.prepare(
        `INSERT INTO inventory_transactions (
          id, product_id, variation_key, previous_quantity, quantity_delta, new_quantity,
          transaction_type, reason, admin_id, admin_email, created_at
        ) VALUES (?, ?, '', 0, ?, ?, 'initial_stock', 'Initial stock on product creation', ?, ?, ?)`
      ).run(`inv_${crypto.randomUUID()}`, clean.id, clean.stockQuantity, clean.stockQuantity, admin.id, admin.email, now);
    }

    logAdminAction(db, {
      admin,
      actionType: 'product_created',
      affectedEntity: 'product',
      affectedId: clean.id,
      newValue: { name: clean.name, price: clean.price, stockQuantity: clean.stockQuantity },
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return mapProductRow(db.prepare('SELECT * FROM products WHERE id = ?').get(clean.id));
}

export function updateAdminProduct(db, admin, productId, payload) {
  const existingRow = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!existingRow) {
    throw new HttpError(404, 'Product not found.');
  }

  const prevSnapshot = mapProductRow(existingRow);
  const clean = validateProductPayload(db, payload, { isCreate: false, existingRow });
  const now = new Date().toISOString();

  db.exec('BEGIN;');
  try {
    db.prepare(
      `UPDATE products SET
        sku = ?, slug = ?, name = ?, short_description = ?, full_description = ?,
        category_id = ?, subcategory_id = ?, category_slug = ?, subcategory_slug = ?, brand = ?,
        images_json = ?, price = ?, original_price = ?, discount_percentage = ?,
        discount_type = ?, discount_start_at = ?, discount_end_at = ?,
        stock_quantity = ?, low_stock_threshold = ?, availability_status = ?,
        colors_json = ?, variations_json = ?, tags_json = ?, product_type = ?,
        collection_slugs_json = ?, specifications_json = ?, important_info = ?,
        is_bestseller = ?, is_new_arrival = ?, is_featured = ?, is_trending = ?,
        is_active = ?, is_archived = ?, updated_by = ?, updated_at = ?
      WHERE id = ?`
    ).run(
      clean.sku,
      clean.slug,
      clean.name,
      clean.shortDescription,
      clean.fullDescription,
      clean.categoryId,
      clean.subcategoryId,
      clean.categorySlug,
      clean.subcategorySlug,
      clean.brand,
      JSON.stringify(clean.images),
      clean.price,
      clean.originalPrice,
      clean.discountPercentage,
      clean.discountType,
      clean.discountStartAt,
      clean.discountEndAt,
      clean.stockQuantity,
      clean.lowStockThreshold,
      clean.availabilityStatus,
      JSON.stringify(clean.colors),
      clean.variations ? JSON.stringify(clean.variations) : null,
      JSON.stringify(clean.tags),
      clean.productType,
      JSON.stringify(clean.collectionSlugs),
      clean.specifications ? JSON.stringify(clean.specifications) : null,
      clean.importantInfo,
      clean.isBestseller ? 1 : 0,
      clean.isNewArrival ? 1 : 0,
      clean.isFeatured ? 1 : 0,
      clean.isTrending ? 1 : 0,
      clean.isActive ? 1 : 0,
      clean.isArchived ? 1 : 0,
      admin.email,
      now,
      productId
    );

    if (clean.stockQuantity !== existingRow.stock_quantity) {
      const delta = clean.stockQuantity - existingRow.stock_quantity;
      db.prepare(
        `INSERT INTO inventory_transactions (
          id, product_id, variation_key, previous_quantity, quantity_delta, new_quantity,
          transaction_type, reason, admin_id, admin_email, created_at
        ) VALUES (?, ?, '', ?, ?, ?, 'manual_adjustment', 'Updated via product editor', ?, ?, ?)`
      ).run(
        `inv_${crypto.randomUUID()}`,
        productId,
        existingRow.stock_quantity,
        delta,
        clean.stockQuantity,
        admin.id,
        admin.email,
        now
      );
    }

    logAdminAction(db, {
      admin,
      actionType:
        prevSnapshot.price !== clean.price ? 'product_price_updated' : 'product_updated',
      affectedEntity: 'product',
      affectedId: productId,
      previousValue: {
        name: prevSnapshot.name,
        price: prevSnapshot.rawPrice,
        stockQuantity: prevSnapshot.stockQuantity,
        isActive: prevSnapshot.isActive,
      },
      newValue: {
        name: clean.name,
        price: clean.price,
        stockQuantity: clean.stockQuantity,
        isActive: clean.isActive,
      },
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return mapProductRow(db.prepare('SELECT * FROM products WHERE id = ?').get(productId));
}

export function archiveOrDeleteProduct(db, admin, productId, { hardDelete = false } = {}) {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
  if (!existing) throw new HttpError(404, 'Product not found.');

  const inOrders = db
    .prepare('SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1')
    .get(productId);

  const now = new Date().toISOString();

  if (hardDelete && !inOrders) {
    db.exec('BEGIN;');
    try {
      db.prepare('DELETE FROM inventory_transactions WHERE product_id = ?').run(productId);
      db.prepare('DELETE FROM products WHERE id = ?').run(productId);
      logAdminAction(db, {
        admin,
        actionType: 'product_deleted',
        affectedEntity: 'product',
        affectedId: productId,
        previousValue: { name: existing.name },
      });
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
    return { archived: false, deleted: true };
  }

  // Soft archive when product appears in historical orders or archive requested
  db.prepare(
    'UPDATE products SET is_archived = 1, is_active = 0, updated_by = ?, updated_at = ? WHERE id = ?'
  ).run(admin.email, now, productId);

  logAdminAction(db, {
    admin,
    actionType: 'product_archived',
    affectedEntity: 'product',
    affectedId: productId,
    previousValue: { isActive: Boolean(existing.is_active), isArchived: Boolean(existing.is_archived) },
    newValue: { isActive: false, isArchived: true, preservedOrderSnapshots: Boolean(inOrders) },
  });

  return {
    archived: true,
    deleted: false,
    reason: inOrders
      ? 'Product was archived instead of deleted to preserve historical order snapshots.'
      : undefined,
  };
}

export function bulkOperateProducts(db, admin, payload) {
  const ids = Array.isArray(payload.productIds)
    ? payload.productIds.filter((id) => typeof id === 'string')
    : [];
  if (ids.length === 0) {
    throw new HttpError(400, 'Select at least one product for bulk operation.');
  }

  const operation = payload.operation;
  const now = new Date().toISOString();
  let updatedCount = 0;

  db.exec('BEGIN;');
  try {
    for (const productId of ids) {
      const row = db.prepare('SELECT * FROM products WHERE id = ?').get(productId);
      if (!row) continue;

      if (operation === 'activate') {
        db.prepare('UPDATE products SET is_active = 1, is_archived = 0, updated_by = ?, updated_at = ? WHERE id = ?').run(admin.email, now, productId);
      } else if (operation === 'deactivate') {
        db.prepare('UPDATE products SET is_active = 0, updated_by = ?, updated_at = ? WHERE id = ?').run(admin.email, now, productId);
      } else if (operation === 'archive') {
        db.prepare('UPDATE products SET is_archived = 1, is_active = 0, updated_by = ?, updated_at = ? WHERE id = ?').run(admin.email, now, productId);
      } else if (operation === 'assign_category') {
        const cat = db.prepare('SELECT id, slug FROM categories WHERE slug = ? AND parent_category_id IS NULL').get(payload.categorySlug);
        if (!cat) throw new HttpError(400, 'Valid target category is required.');
        db.prepare('UPDATE products SET category_id = ?, category_slug = ?, updated_by = ?, updated_at = ? WHERE id = ?').run(cat.id, cat.slug, admin.email, now, productId);
      } else if (operation === 'adjust_price') {
        const delta = Math.round(Number(payload.priceDelta) || 0);
        const nextPrice = Math.max(0, row.price + delta);
        db.prepare('UPDATE products SET price = ?, updated_by = ?, updated_at = ? WHERE id = ?').run(nextPrice, admin.email, now, productId);
      } else if (operation === 'adjust_stock') {
        const delta = Math.floor(Number(payload.stockDelta) || 0);
        const nextStock = Math.max(0, row.stock_quantity + delta);
        const nextStatus = computeEffectiveAvailability(nextStock, row.availability_status, row.low_stock_threshold ?? 5);
        db.prepare('UPDATE products SET stock_quantity = ?, availability_status = ?, updated_by = ?, updated_at = ? WHERE id = ?').run(nextStock, nextStatus, admin.email, now, productId);
        if (nextStock !== row.stock_quantity) {
          db.prepare(
            `INSERT INTO inventory_transactions (
              id, product_id, variation_key, previous_quantity, quantity_delta, new_quantity,
              transaction_type, reason, admin_id, admin_email, created_at
            ) VALUES (?, ?, '', ?, ?, ?, 'manual_adjustment', 'Bulk stock update', ?, ?, ?)`
          ).run(`inv_${crypto.randomUUID()}`, productId, row.stock_quantity, nextStock - row.stock_quantity, nextStock, admin.id, admin.email, now);
        }
      } else {
        throw new HttpError(400, 'Unsupported bulk operation.');
      }
      updatedCount += 1;
    }

    logAdminAction(db, {
      admin,
      actionType: `bulk_${operation}`,
      affectedEntity: 'product',
      affectedId: ids.join(','),
      newValue: { count: updatedCount, operation },
    });

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return { updatedCount };
}

// =========================================================
// CATEGORIES & SUBCATEGORIES MANAGEMENT
// =========================================================
export function upsertAdminCategory(db, admin, payload, categoryId = null) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (name.length < 2) throw new HttpError(400, 'Category name is required.');
  const slug = payload.slug?.trim() ? slugify(payload.slug) : slugify(name);
  if (!slug) throw new HttpError(400, 'Valid slug is required.');

  const parentCategoryId = payload.parentCategoryId || null;
  if (parentCategoryId) {
    const parent = db.prepare('SELECT id FROM categories WHERE id = ? AND parent_category_id IS NULL').get(parentCategoryId);
    if (!parent) throw new HttpError(400, 'Parent category not found.');
  }

  const conflict = db
    .prepare('SELECT id FROM categories WHERE slug = ? AND id != ?')
    .get(slug, categoryId || '');
  if (conflict) throw new HttpError(409, `Slug "${slug}" is already used by another category.`);

  const now = new Date().toISOString();
  const sortOrder = Math.floor(Number(payload.sortOrder) || 0);
  const isActive = payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : 1;

  if (categoryId) {
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
    if (!existing) throw new HttpError(404, 'Category not found.');
    db.prepare(
      `UPDATE categories SET
        slug = ?, name = ?, bengali_tag = ?, description = ?, image = ?,
        accent_tint = ?, item_count_label = ?, parent_category_id = ?,
        sort_order = ?, is_active = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      slug,
      name,
      payload.bengaliTag ?? existing.bengali_tag,
      payload.description ?? existing.description,
      payload.image ?? existing.image,
      payload.accentTint ?? existing.accent_tint,
      payload.itemCountLabel ?? existing.item_count_label,
      parentCategoryId,
      sortOrder,
      isActive,
      now,
      categoryId
    );
    logAdminAction(db, {
      admin,
      actionType: 'category_updated',
      affectedEntity: 'category',
      affectedId: categoryId,
      newValue: { name, slug, isActive: Boolean(isActive) },
    });
  } else {
    const id = `cat_${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(
      `INSERT INTO categories (
        id, slug, name, bengali_tag, description, image, accent_tint,
        item_count_label, parent_category_id, sort_order, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      slug,
      name,
      payload.bengaliTag || '',
      payload.description || '',
      payload.image || '/images/cat-stationery.jpg',
      payload.accentTint || 'sky',
      payload.itemCountLabel || '',
      parentCategoryId,
      sortOrder,
      isActive,
      now,
      now
    );
    logAdminAction(db, {
      admin,
      actionType: 'category_created',
      affectedEntity: 'category',
      affectedId: id,
      newValue: { name, slug, parentCategoryId },
    });
  }

  return listCategories(db, { includeInactive: true });
}

export function deleteOrDeactivateCategory(db, admin, categoryId) {
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(categoryId);
  if (!existing) throw new HttpError(404, 'Category not found.');

  const hasProducts = db
    .prepare('SELECT 1 FROM products WHERE category_id = ? OR subcategory_id = ? LIMIT 1')
    .get(categoryId, categoryId);
  if (hasProducts) {
    db.prepare('UPDATE categories SET is_active = 0, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      categoryId
    );
    logAdminAction(db, {
      admin,
      actionType: 'category_deactivated',
      affectedEntity: 'category',
      affectedId: categoryId,
      newValue: { isActive: false },
    });
    return { deactivated: true, deleted: false, categories: listCategories(db, { includeInactive: true }) };
  }

  db.prepare('DELETE FROM categories WHERE id = ?').run(categoryId);
  logAdminAction(db, {
    admin,
    actionType: 'category_deleted',
    affectedEntity: 'category',
    affectedId: categoryId,
    previousValue: { name: existing.name },
  });
  return { deactivated: false, deleted: true, categories: listCategories(db, { includeInactive: true }) };
}

export function upsertAdminCollection(db, admin, payload, collectionId = null) {
  const title = typeof payload.title === 'string' ? payload.title.trim() : '';
  if (title.length < 2) throw new HttpError(400, 'Collection title is required.');
  const slug = payload.slug?.trim() ? slugify(payload.slug) : slugify(title);
  if (!slug) throw new HttpError(400, 'Valid slug is required.');

  const conflict = db
    .prepare('SELECT id FROM collections WHERE slug = ? AND id != ?')
    .get(slug, collectionId || '');
  if (conflict) throw new HttpError(409, `Slug "${slug}" is already in use.`);

  const now = new Date().toISOString();
  const sortOrder = Math.floor(Number(payload.sortOrder) || 0);
  const isActive = payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : 1;

  if (collectionId) {
    const existing = db.prepare('SELECT * FROM collections WHERE id = ?').get(collectionId);
    if (!existing) throw new HttpError(404, 'Collection not found.');
    db.prepare(
      `UPDATE collections SET
        slug = ?, title = ?, subtitle = ?, description = ?, image = ?,
        tag = ?, target_url = ?, theme = ?, sort_order = ?, is_active = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      slug,
      title,
      payload.subtitle ?? existing.subtitle,
      payload.description ?? existing.description,
      payload.image ?? existing.image,
      payload.tag ?? existing.tag,
      `/collections/${slug}`,
      payload.theme ?? existing.theme,
      sortOrder,
      isActive,
      now,
      collectionId
    );
    logAdminAction(db, {
      admin,
      actionType: 'collection_updated',
      affectedEntity: 'collection',
      affectedId: collectionId,
      newValue: { title, slug, isActive: Boolean(isActive) },
    });
  } else {
    const id = `col_${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(
      `INSERT INTO collections (
        id, slug, title, subtitle, description, image, tag, target_url, theme, sort_order, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      slug,
      title,
      payload.subtitle || 'Curated Projapoti Edit',
      payload.description || '',
      payload.image || '/images/cat-gifts.svg',
      payload.tag || 'Curated Edit',
      `/collections/${slug}`,
      payload.theme || 'sky',
      sortOrder,
      isActive,
      now,
      now
    );
    logAdminAction(db, {
      admin,
      actionType: 'collection_created',
      affectedEntity: 'collection',
      affectedId: id,
      newValue: { title, slug },
    });
  }

  return listCollections(db, { includeInactive: true });
}
