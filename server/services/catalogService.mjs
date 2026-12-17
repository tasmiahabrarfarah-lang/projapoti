function safeJsonParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function mapProductRow(row) {
  if (!row) return null;
  const images = safeJsonParse(row.images_json, []);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    categorySlug: row.category_slug,
    subcategorySlug: row.subcategory_slug,
    brand: row.brand,
    images,
    image: images[0] || '/images/cat-stationery.jpg',
    price: row.price,
    originalPrice: row.original_price ?? undefined,
    discountPercentage: row.discount_percentage ?? undefined,
    stockQuantity: row.stock_quantity,
    availabilityStatus: row.availability_status,
    colors: safeJsonParse(row.colors_json, []),
    variations: safeJsonParse(row.variations_json, undefined),
    tags: safeJsonParse(row.tags_json, []),
    productType: row.product_type,
    isBestseller: Boolean(row.is_bestseller),
    isNewArrival: Boolean(row.is_new_arrival),
    isFeatured: Boolean(row.is_featured),
    isTrending: Boolean(row.is_trending),
    collectionSlugs: safeJsonParse(row.collection_slugs_json, []),
    popularityScore: row.popularity_score,
    salesCount: row.sales_count,
    specifications: safeJsonParse(row.specifications_json, undefined),
    importantInfo: row.important_info ?? undefined,
    sampleReviews: safeJsonParse(row.sample_reviews_json, undefined),
    createdAt: row.created_at,
  };
}

export function listCategories(db) {
  const rows = db
    .prepare(
      `SELECT id, slug, name, bengali_tag, description, image, accent_tint, item_count_label, parent_category_id
       FROM categories
       WHERE is_active = 1
       ORDER BY sort_order ASC, name ASC`
    )
    .all();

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
    subcategories: childrenByParent.get(p.id) || [],
  }));
}

export function listCollections(db) {
  const rows = db
    .prepare(
      `SELECT id, slug, title, subtitle, description, image, tag, target_url, theme
       FROM collections
       WHERE is_active = 1
       ORDER BY sort_order ASC`
    )
    .all();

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
  }));
}

export function listProducts(db, filters = {}) {
  const clauses = ['is_active = 1'];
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
  let products = db.prepare(sql).all(...params).map(mapProductRow);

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

export function getProductBySlugFromDb(db, slug) {
  const row = db
    .prepare('SELECT * FROM products WHERE slug = ? AND is_active = 1')
    .get(slug);
  return mapProductRow(row);
}

export function getProductByIdFromDb(db, id) {
  const row = db
    .prepare('SELECT * FROM products WHERE id = ? AND is_active = 1')
    .get(id);
  return mapProductRow(row);
}
