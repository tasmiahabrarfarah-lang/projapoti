function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function safeJsonArray(raw) {
  const parsed = safeJsonParse(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

export function computeEffectiveAvailability(stockQuantity, availabilityStatus, lowStockThreshold = 5) {
  if (availabilityStatus === 'coming_soon') return 'coming_soon';
  if (availabilityStatus === 'out_of_stock' && stockQuantity > 0) {
    // Explicit admin unavailability override
    return 'out_of_stock';
  }
  if (stockQuantity <= 0) return 'out_of_stock';
  if (stockQuantity <= (lowStockThreshold ?? 5)) return 'almost_gone';
  return 'in_stock';
}

export function mapProductRow(row) {
  if (!row) return null;
  const images = safeJsonArray(row.images_json);
  const threshold = Number.isFinite(row.low_stock_threshold) ? row.low_stock_threshold : 5;
  const effectiveAvailability = computeEffectiveAvailability(
    row.stock_quantity,
    row.availability_status,
    threshold
  );

  // Check if a scheduled discount window is configured and currently outside window
  const nowMs = Date.now();
  const startMs = row.discount_start_at ? Date.parse(row.discount_start_at) : null;
  const endMs = row.discount_end_at ? Date.parse(row.discount_end_at) : null;
  const discountWindowActive =
    (!startMs || Number.isNaN(startMs) || nowMs >= startMs) &&
    (!endMs || Number.isNaN(endMs) || nowMs <= endMs);

  const effectivePrice =
    !discountWindowActive && row.original_price && row.original_price > row.price
      ? row.original_price
      : row.price;
  const effectiveOriginal =
    discountWindowActive && row.original_price && row.original_price > row.price
      ? row.original_price
      : undefined;
  const effectiveDiscountPct =
    effectiveOriginal && effectiveOriginal > effectivePrice
      ? Math.round(((effectiveOriginal - effectivePrice) / effectiveOriginal) * 100)
      : undefined;

  return {
    id: row.id,
    sku: row.sku || row.id.toUpperCase(),
    slug: row.slug,
    name: row.name,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    categorySlug: row.category_slug,
    subcategorySlug: row.subcategory_slug,
    brand: row.brand,
    images,
    image: images[0] || '/images/cat-stationery.jpg',
    price: effectivePrice,
    originalPrice: effectiveOriginal,
    discountPercentage: effectiveDiscountPct,
    rawPrice: row.price,
    rawOriginalPrice: row.original_price ?? undefined,
    discountType: row.discount_type ?? undefined,
    discountStartAt: row.discount_start_at ?? undefined,
    discountEndAt: row.discount_end_at ?? undefined,
    stockQuantity: row.stock_quantity,
    lowStockThreshold: threshold,
    availabilityStatus: effectiveAvailability,
    rawAvailabilityStatus: row.availability_status,
    colors: safeJsonArray(row.colors_json),
    variations: safeJsonParse(row.variations_json, undefined),
    tags: safeJsonArray(row.tags_json),
    productType: row.product_type,
    isBestseller: Boolean(row.is_bestseller),
    isNewArrival: Boolean(row.is_new_arrival),
    isFeatured: Boolean(row.is_featured),
    isTrending: Boolean(row.is_trending),
    isActive: Boolean(row.is_active),
    isArchived: Boolean(row.is_archived),
    collectionSlugs: safeJsonArray(row.collection_slugs_json),
    popularityScore: row.popularity_score,
    salesCount: row.sales_count,
    specifications: safeJsonParse(row.specifications_json, undefined),
    importantInfo: row.important_info ?? undefined,
    sampleReviews: safeJsonParse(row.sample_reviews_json, undefined),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listCategories(db, { includeInactive = false } = {}) {
  const where = includeInactive ? '' : 'WHERE is_active = 1';
  const rows = await db.all(
    `SELECT id, slug, name, bengali_tag, description, image, accent_tint, item_count_label, parent_category_id, sort_order, is_active
     FROM categories
     ${where}
     ORDER BY sort_order ASC, name ASC`
  );

  const parents = rows.filter((r) => !r.parent_category_id);
  const childrenByParent = new Map();

  for (const r of rows) {
    if (!r.parent_category_id) continue;
    const list = childrenByParent.get(r.parent_category_id) || [];
    list.push({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description || undefined,
      sortOrder: r.sort_order,
      isActive: Boolean(r.is_active),
    });
    childrenByParent.set(r.parent_category_id, list);
  }

  return parents.map((p) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    bengaliTag: p.bengali_tag,
    description: p.description,
    image: p.image,
    accentTint: p.accent_tint,
    itemCountLabel: p.item_count_label,
    sortOrder: p.sort_order,
    isActive: Boolean(p.is_active),
    subcategories: childrenByParent.get(p.id) || [],
  }));
}

export async function listCollections(db, { includeInactive = false } = {}) {
  const where = includeInactive ? '' : 'WHERE is_active = 1';
  const rows = await db.all(
    `SELECT id, slug, title, subtitle, description, image, tag, target_url, theme, sort_order, is_active
     FROM collections
     ${where}
     ORDER BY sort_order ASC`
  );

  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    subtitle: r.subtitle,
    description: r.description,
    image: r.image,
    tag: r.tag,
    targetUrl: r.target_url,
    theme: r.theme,
    sortOrder: r.sort_order,
    isActive: Boolean(r.is_active),
  }));
}

export async function listProducts(db, filters = {}) {
  const clauses = ['is_active = 1', 'COALESCE(is_archived, 0) = 0'];
  const params = [];

  if (filters.category && filters.category !== 'all') {
    clauses.push('category_slug = ?');
    params.push(filters.category);
  }
  if (filters.subcategory && filters.subcategory !== 'all') {
    clauses.push('subcategory_slug = ?');
    params.push(filters.subcategory);
  }
  if (filters.brand && filters.brand !== 'all') {
    clauses.push('brand = ?');
    params.push(filters.brand);
  }
  if (filters.productType && filters.productType !== 'all') {
    clauses.push('product_type = ?');
    params.push(filters.productType);
  }
  if (typeof filters.minPrice === 'number' && !Number.isNaN(filters.minPrice)) {
    clauses.push('price >= ?');
    params.push(filters.minPrice);
  }
  if (typeof filters.maxPrice === 'number' && !Number.isNaN(filters.maxPrice)) {
    clauses.push('price <= ?');
    params.push(filters.maxPrice);
  }
  if (filters.featured === true) clauses.push('is_featured = 1');
  if (filters.bestseller === true) clauses.push('is_bestseller = 1');
  if (filters.newArrival === true) clauses.push('is_new_arrival = 1');
  if (filters.trending === true) clauses.push('is_trending = 1');

  const sql = `SELECT * FROM products WHERE ${clauses.join(' AND ')} ORDER BY popularity_score DESC, created_at DESC`;
  let products = (await db.all(sql, ...params)).map(mapProductRow);

  if (filters.collection && filters.collection !== 'all') {
    products = products.filter((p) => p.collectionSlugs.includes(filters.collection));
  }
  if (filters.color && filters.color !== 'all') {
    products = products.filter((p) => p.colors.includes(filters.color));
  }
  if (filters.q && filters.q.trim()) {
    const tokens = filters.q.trim().toLowerCase().split(/\s+/);
    products = products.filter((p) => {
      const hay = [
        p.name,
        p.brand,
        p.shortDescription,
        p.fullDescription,
        p.productType,
        p.categorySlug,
        p.subcategorySlug,
        ...p.tags,
        ...p.colors,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((t) => hay.includes(t));
    });
  }

  return products;
}

export async function getProductBySlugFromDb(db, slug) {
  const row = await db.get(
    'SELECT * FROM products WHERE slug = ? AND is_active = 1 AND COALESCE(is_archived, 0) = 0',
    slug
  );
  return mapProductRow(row);
}

export async function getProductByIdFromDb(db, id) {
  const row = await db.get(
    'SELECT * FROM products WHERE id = ? AND is_active = 1 AND COALESCE(is_archived, 0) = 0',
    id
  );
  return mapProductRow(row);
}
