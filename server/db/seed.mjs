import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDatabase } from './database.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULT_DELIVERY_ZONES = [
  {
    id: 'zone_inside_dhaka',
    slug: 'inside-dhaka',
    name: 'Inside Dhaka City',
    zoneType: 'inside_dhaka',
    deliveryCharge: 70,
    estimatedRange: '',
    conditions: 'Standard courier coverage within Dhaka metropolitan areas.',
    sortOrder: 1,
  },
  {
    id: 'zone_dhaka_suburbs',
    slug: 'dhaka-suburbs',
    name: 'Dhaka Suburbs (Savar / Gazipur / Keraniganj / Narayanganj)',
    zoneType: 'suburban_dhaka',
    deliveryCharge: 110,
    estimatedRange: '',
    conditions: 'Applies to Savar, Ashulia, Gazipur, Keraniganj, and Narayanganj.',
    sortOrder: 2,
  },
  {
    id: 'zone_outside_dhaka',
    slug: 'outside-dhaka',
    name: 'Outside Dhaka (Nationwide Bangladesh)',
    zoneType: 'outside_dhaka',
    deliveryCharge: 130,
    estimatedRange: '',
    conditions: 'Nationwide courier delivery across all 64 districts of Bangladesh.',
    sortOrder: 3,
  },
];

export function seedDeliveryZones(db, { force = false } = {}) {
  const count = db.prepare('SELECT COUNT(*) AS count FROM delivery_zones').get().count;
  if (count > 0 && !force) return { seeded: false, zones: count };

  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO delivery_zones (
      id, slug, name, zone_type, delivery_charge, estimated_range, conditions, sort_order, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      slug = excluded.slug,
      name = excluded.name,
      zone_type = excluded.zone_type,
      delivery_charge = excluded.delivery_charge,
      estimated_range = excluded.estimated_range,
      conditions = excluded.conditions,
      sort_order = excluded.sort_order,
      updated_at = excluded.updated_at
  `);

  for (const z of DEFAULT_DELIVERY_ZONES) {
    stmt.run(
      z.id,
      z.slug,
      z.name,
      z.zoneType,
      z.deliveryCharge,
      z.estimatedRange || null,
      z.conditions || null,
      z.sortOrder,
      now,
      now
    );
  }

  return { seeded: true, zones: DEFAULT_DELIVERY_ZONES.length };
}

export const DEFAULT_STORE_SETTINGS = {
  hero: {
    headline: 'Little Things, Magical Moments.',
    supportingText:
      'Discover beautiful stationery, beloved characters, lovely reads, and little treasures that make everyday life more special.',
    imageUrl: '/images/hero-illustration.jpg',
    buttonText: 'Explore the Collection',
    buttonLink: '/shop',
    isActive: true,
  },
  business_info: {
    storeName: 'Projapoti',
    bengaliName: 'প্রজাপতি',
    logoUrl: '/images/projapoti-crest.png',
    contactEmail: 'hello@projapoti.example.com',
    contactPhone: '+880 1700-000000',
    businessAddress: 'Dhaka, Bangladesh',
    currencyCode: 'BDT',
    currencySymbol: '৳',
    studioHours: 'Saturday – Thursday, 10:00 AM – 8:00 PM (BST)',
    aboutTagline: 'Magical to explore. Effortless to shop.',
  },
  featured_collections: [
    'japanese-stationery-heaven',
    'blue-dreams',
    'pink-paradise',
    'manga-lovers-corner',
    'cute-little-things',
    'gifts-under-500',
  ],
};

export const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'ann_1',
    text: 'Discover our latest arrivals — Japanese stationery, plushies & keepsakes',
    linkUrl: '/new-arrivals',
    sortOrder: 1,
  },
  {
    id: 'ann_2',
    text: 'Little treasures, waiting to be discovered.',
    linkUrl: '/shop',
    sortOrder: 2,
  },
  {
    id: 'ann_3',
    text: 'Nationwide delivery available across Bangladesh.',
    linkUrl: '/info/shipping',
    sortOrder: 3,
  },
];

export function seedCmsDefaults(db, { force = false } = {}) {
  const now = new Date().toISOString();
  const annCount = db.prepare('SELECT COUNT(*) AS count FROM announcements').get().count;
  if (annCount === 0 || force) {
    const stmt = db.prepare(`
      INSERT INTO announcements (id, text, link_url, sort_order, is_active, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        text = excluded.text,
        link_url = excluded.link_url,
        sort_order = excluded.sort_order,
        updated_at = excluded.updated_at
    `);
    for (const a of DEFAULT_ANNOUNCEMENTS) {
      stmt.run(a.id, a.text, a.linkUrl, a.sortOrder, now, now);
    }
  }

  const checkSetting = db.prepare('SELECT 1 FROM store_settings WHERE key = ?');
  const upsertSetting = db.prepare(`
    INSERT INTO store_settings (key, value_json, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      value_json = excluded.value_json,
      updated_at = excluded.updated_at
  `);

  for (const [key, val] of Object.entries(DEFAULT_STORE_SETTINGS)) {
    if (force || !checkSetting.get(key)) {
      upsertSetting.run(key, JSON.stringify(val), now);
    }
  }
}

export function seedCatalog(db, { force = false } = {}) {
  seedDeliveryZones(db, { force });
  seedCmsDefaults(db, { force });
  // Ensure existing seeded products get default SKU if missing
  db.prepare(
    "UPDATE products SET sku = UPPER(REPLACE(id, '-', '')) WHERE sku IS NULL OR sku = ''"
  ).run();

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
