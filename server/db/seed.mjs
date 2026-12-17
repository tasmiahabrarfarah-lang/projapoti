import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDatabase } from './database.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function seedCatalog(db, { force = false } = {}) {
  const existingCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (existingCount > 0 && !force) {
    return { seeded: false, products: existingCount };
  }

  const seedPath = path.join(__dirname, 'seedData.json');
  const { CATEGORIES, CURATED_COLLECTIONS, PRODUCTS } = JSON.parse(
    fs.readFileSync(seedPath, 'utf8')
  );

  const now = new Date().toISOString();

  const upsertCategory = db.prepare(`
    INSERT INTO categories (
      id, slug, name, bengali_tag, description, image, accent_tint,
      item_count_label, parent_category_id, sort_order, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      name = excluded.name,
      bengali_tag = excluded.bengali_tag,
      description = excluded.description,
      image = excluded.image,
      accent_tint = excluded.accent_tint,
      item_count_label = excluded.item_count_label,
      parent_category_id = excluded.parent_category_id,
      sort_order = excluded.sort_order,
      updated_at = excluded.updated_at
  `);

  const upsertCollection = db.prepare(`
    INSERT INTO collections (
      id, slug, title, subtitle, description, image, tag, target_url, theme, sort_order, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      title = excluded.title,
      subtitle = excluded.subtitle,
      description = excluded.description,
      image = excluded.image,
      tag = excluded.tag,
      target_url = excluded.target_url,
      theme = excluded.theme,
      sort_order = excluded.sort_order,
      updated_at = excluded.updated_at
  `);

  const upsertProduct = db.prepare(`
    INSERT INTO products (
      id, slug, name, short_description, full_description,
      category_id, subcategory_id, category_slug, subcategory_slug, brand,
      images_json, price, original_price, discount_percentage,
      stock_quantity, availability_status, colors_json, variations_json,
      tags_json, product_type, collection_slugs_json, specifications_json,
      important_info, sample_reviews_json,
      is_bestseller, is_new_arrival, is_featured, is_trending,
      popularity_score, sales_count, is_active, created_at, updated_at
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?,
      ?, ?, 1, ?, ?
    )
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      name = excluded.name,
      short_description = excluded.short_description,
      full_description = excluded.full_description,
      category_id = excluded.category_id,
      subcategory_id = excluded.subcategory_id,
      category_slug = excluded.category_slug,
      subcategory_slug = excluded.subcategory_slug,
      brand = excluded.brand,
      images_json = excluded.images_json,
      price = excluded.price,
      original_price = excluded.original_price,
      discount_percentage = excluded.discount_percentage,
      stock_quantity = excluded.stock_quantity,
      availability_status = excluded.availability_status,
      colors_json = excluded.colors_json,
      variations_json = excluded.variations_json,
      tags_json = excluded.tags_json,
      product_type = excluded.product_type,
      collection_slugs_json = excluded.collection_slugs_json,
      specifications_json = excluded.specifications_json,
      important_info = excluded.important_info,
      sample_reviews_json = excluded.sample_reviews_json,
      is_bestseller = excluded.is_bestseller,
      is_new_arrival = excluded.is_new_arrival,
      is_featured = excluded.is_featured,
      is_trending = excluded.is_trending,
      popularity_score = excluded.popularity_score,
      sales_count = excluded.sales_count,
      updated_at = excluded.updated_at
  `);

  const categoryIdBySlug = new Map();
  const subcategoryIdBySlug = new Map();

  db.exec('BEGIN;');
  try {
    CATEGORIES.forEach((cat, idx) => {
      categoryIdBySlug.set(cat.slug, cat.id);
      upsertCategory.run(
        cat.id,
        cat.slug,
        cat.name,
        cat.bengaliTag ?? '',
        cat.description ?? '',
        cat.image ?? '',
        cat.accentTint ?? 'sky',
        cat.itemCountLabel ?? '',
        null,
        idx,
        now,
        now
      );

      (cat.subcategories ?? []).forEach((sub, sIdx) => {
        subcategoryIdBySlug.set(`${cat.slug}:${sub.slug}`, sub.id);
        upsertCategory.run(
          sub.id,
          sub.slug,
          sub.name,
          '',
          sub.description ?? '',
          '',
          cat.accentTint ?? 'sky',
          '',
          cat.id,
          sIdx,
          now,
          now
        );
      });
    });

    CURATED_COLLECTIONS.forEach((col, idx) => {
      upsertCollection.run(
        col.id,
        col.slug,
        col.title,
        col.subtitle,
        col.description,
        col.image,
        col.tag,
        col.targetUrl,
        col.theme,
        idx,
        now,
        now
      );
    });

    for (const p of PRODUCTS) {
      const catId = categoryIdBySlug.get(p.categorySlug);
      const subId = subcategoryIdBySlug.get(`${p.categorySlug}:${p.subcategorySlug}`) ?? null;
      upsertProduct.run(
        p.id,
        p.slug,
        p.name,
        p.shortDescription,
        p.fullDescription,
        catId,
        subId,
        p.categorySlug,
        p.subcategorySlug,
        p.brand,
        JSON.stringify(p.images ?? [p.image]),
        p.price,
        p.originalPrice ?? null,
        p.discountPercentage ?? null,
        p.stockQuantity ?? 0,
        p.availabilityStatus ?? 'in_stock',
        JSON.stringify(p.colors ?? []),
        p.variations ? JSON.stringify(p.variations) : null,
        JSON.stringify(p.tags ?? []),
        p.productType,
        JSON.stringify(p.collectionSlugs ?? []),
        p.specifications ? JSON.stringify(p.specifications) : null,
        p.importantInfo ?? null,
        p.sampleReviews ? JSON.stringify(p.sampleReviews) : null,
        p.isBestseller ? 1 : 0,
        p.isNewArrival ? 1 : 0,
        p.isFeatured ? 1 : 0,
        p.isTrending ? 1 : 0,
        p.popularityScore ?? 0,
        p.salesCount ?? 0,
        p.createdAt ?? now,
        now
      );
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return {
    seeded: true,
    categories: CATEGORIES.length,
    collections: CURATED_COLLECTIONS.length,
    products: PRODUCTS.length,
  };
}

// Run directly via `node server/db/seed.mjs`
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const db = getDatabase();
  const result = seedCatalog(db, { force: true });
  console.log('Database seeded:', result);
}
