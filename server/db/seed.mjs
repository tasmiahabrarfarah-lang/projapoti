import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDatabase } from './database.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULT_DELIVERY_ZONES = [
  {
    id: 'zone_washington_dmv',
    slug: 'cambridge-local-pickup',
    name: 'Cambridge, MA Local Pickup / Delivery [Confirm]',
    zoneType: 'local_metro',
    deliveryCharge: 0,
    estimatedRange: null,
    conditions: '[Confirm local pickup & delivery availability, radius, and fees]',
    sortOrder: 1,
  },
  {
    id: 'zone_us_standard',
    slug: 'us-standard-shipping',
    name: 'US Standard Shipping [Confirm]',
    zoneType: 'us_standard',
    deliveryCharge: 6.99,
    estimatedRange: null,
    conditions: '[Confirm carrier, tracking, destinations, and final shipping fee]',
    sortOrder: 2,
  },
  {
    id: 'zone_us_express',
    slug: 'us-priority-express',
    name: 'US Priority Express Shipping [Confirm]',
    zoneType: 'us_express',
    deliveryCharge: 14.99,
    estimatedRange: null,
    conditions: '[Confirm carrier, expedited availability, and final shipping fee]',
    sortOrder: 3,
  },
];

export async function seedDeliveryZones(db, { force = false } = {}) {
  const countRow = await db.get('SELECT COUNT(*) AS count FROM delivery_zones');
  const count = countRow?.count || 0;
  if (count > 0 && !force) return { seeded: false, zones: count };

  const now = new Date().toISOString();
  for (const z of DEFAULT_DELIVERY_ZONES) {
    await db.run(
      `INSERT INTO delivery_zones (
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
        updated_at = excluded.updated_at`,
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
    headline: 'Where Paper, Magic & Little Joys Meet.',
    supportingText:
      'Curated Japanese stationery, books & manga, charming desk companions, and thoughtful gifts — processed in Cambridge, Massachusetts for customers across the United States.',
    imageUrl: '/images/hero-illustration.jpeg',
    buttonText: 'Explore the Collection',
    buttonLink: '/shop',
    isActive: true,
  },
  business_info: {
    storeName: 'Projapoti',
    bengaliName: 'Cambridge, MA',
    brandMeaning: 'Butterfly',
    brandSubtitle: 'Stationery · Books · Gifts',
    logoUrl: '/images/final_logo.png',
    contactEmail: '[Confirm store email]',
    contactPhone: '',
    businessAddress: 'Cambridge, Massachusetts, USA',
    openingDate: '',
    localPickupAvailable: false,
    currencyCode: 'USD',
    currencySymbol: '$',
    studioHours: '',
    aboutTagline: 'Magical to explore. Effortless to shop.',
  },
  social_links: {
    instagramHandle: '@projapoti',
    instagramUrl: 'https://instagram.com',
    facebookHandle: 'Projapoti Boutique',
    facebookUrl: 'https://facebook.com',
    tiktokHandle: '',
    tiktokUrl: '',
    pinterestHandle: '',
    pinterestUrl: '',
  },
  support_info: {
    email: '[Confirm store email]',
    phone: '',
    additionalChannels: '',
    expectedResponseTime: '',
  },
  shipping_policy: {
    destinations: '',
    carriersAndTiers: '',
    processingTime: '',
    estimatedDeliveryWindow: '',
    trackingInfo: '',
    shippingFeesSummary: '',
    freeShippingThreshold: '',
  },
  returns_policy: {
    returnWindow: '',
    returnShippingResponsibility: '',
    restockingFee: '',
    refundProcessingInfo: '',
    eligibleConditions: '',
    damagedItemProcedure: '',
  },
  payments_tax_info: {
    paymentMethodsNote: '',
    taxPolicyNote: '',
  },
  packaging_promos: {
    standardPackagingInfo: '',
    giftWrappingInfo: '',
    bundleInfo: '',
    freeGiftInfo: '',
  },
  brand_content: {
    brandStory:
      'Our physical boutique and order-processing operations are based in Cambridge, Massachusetts, USA. Every piece is selected to bring Japanese stationery joy, cozy reading, and thoughtful keepsakes to customers across the United States.',
    brandStoryQuote:
      'Projapoti means butterfly — a gentle symbol of wonder and the small delights that brighten an ordinary afternoon.',
    aboutImageUrl: '/images/about-atelier.jpg',
    footerTagline: 'Magical to explore. Effortless to shop.',
    experienceHeading: 'The Projapoti Experience',
    experienceSubtitle:
      'A calm, joyful boutique built around paperie culture, stories, and keepsakes.',
    newsletterHeading: 'Stay in Our Little Magical World.',
    newsletterSubtitle:
      'Be the first to discover new arrivals, seasonal collections, and boutique notes.',
  },
  featured_collections: [
    'japanese-stationery-heaven',
    'blue-dreams',
    'pink-paradise',
    'manga-lovers-corner',
    'cute-little-things',
    'gifts-under-15',
  ],
};

export const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'ann_1',
    text: 'Orders processed from Cambridge, Massachusetts · All prices in USD ($).',
    linkUrl: '/info/shipping',
    sortOrder: 1,
  },
  {
    id: 'ann_2',
    text: 'Explore Japanese stationery, books, manga & curated gift edits.',
    linkUrl: '/shop',
    sortOrder: 2,
  },
];

export async function seedCmsDefaults(db, { force = false } = {}) {
  const now = new Date().toISOString();
  const annRow = await db.get('SELECT COUNT(*) AS count FROM announcements');
  if ((annRow?.count || 0) === 0 || force) {
    for (const a of DEFAULT_ANNOUNCEMENTS) {
      await db.run(
        `INSERT INTO announcements (id, text, link_url, sort_order, is_active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           text = excluded.text,
           link_url = excluded.link_url,
           sort_order = excluded.sort_order,
           updated_at = excluded.updated_at`,
        a.id,
        a.text,
        a.linkUrl,
        a.sortOrder,
        now,
        now
      );
    }
  }

  for (const [key, val] of Object.entries(DEFAULT_STORE_SETTINGS)) {
    const exists = await db.get('SELECT 1 AS ok FROM store_settings WHERE key = ?', key);
    if (force || !exists) {
      await db.run(
        `INSERT INTO store_settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value_json = excluded.value_json,
           updated_at = excluded.updated_at`,
        key,
        JSON.stringify(val),
        now
      );
    }
  }
}

export async function seedCatalog(db, { force = false } = {}) {
  await seedDeliveryZones(db, { force });
  await seedCmsDefaults(db, { force });
  await db.run(
    "UPDATE products SET sku = UPPER(REPLACE(id, '-', '')) WHERE sku IS NULL OR sku = ''"
  );

  const countRow = await db.get('SELECT COUNT(*) AS count FROM products');
  const existingCount = countRow?.count || 0;
  if (existingCount > 0 && !force) {
    return { seeded: false, products: existingCount };
  }

  const seedPath = path.join(__dirname, 'seedData.json');
  const { CATEGORIES, CURATED_COLLECTIONS, PRODUCTS } = JSON.parse(
    fs.readFileSync(seedPath, 'utf8')
  );

  const now = new Date().toISOString();
  const categoryIdBySlug = new Map();
  const subcategoryIdBySlug = new Map();

  await db.transaction(async (tx) => {
    for (let idx = 0; idx < CATEGORIES.length; idx += 1) {
      const cat = CATEGORIES[idx];
      categoryIdBySlug.set(cat.slug, cat.id);
      await tx.run(
        `INSERT INTO categories (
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
          updated_at = excluded.updated_at`,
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

      const subs = cat.subcategories ?? [];
      for (let sIdx = 0; sIdx < subs.length; sIdx += 1) {
        const sub = subs[sIdx];
        subcategoryIdBySlug.set(`${cat.slug}:${sub.slug}`, sub.id);
        await tx.run(
          `INSERT INTO categories (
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
            updated_at = excluded.updated_at`,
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
      }
    }

    for (let idx = 0; idx < CURATED_COLLECTIONS.length; idx += 1) {
      const col = CURATED_COLLECTIONS[idx];
      await tx.run(
        `INSERT INTO collections (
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
          updated_at = excluded.updated_at`,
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
    }

    for (const p of PRODUCTS) {
      const catId = categoryIdBySlug.get(p.categorySlug);
      const subId = subcategoryIdBySlug.get(`${p.categorySlug}:${p.subcategorySlug}`) ?? null;
      await tx.run(
        `INSERT INTO products (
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
          updated_at = excluded.updated_at`,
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
        JSON.stringify(p.images),
        p.price,
        p.originalPrice ?? null,
        p.discountPercentage ?? null,
        p.stockQuantity,
        p.availabilityStatus,
        JSON.stringify(p.colors),
        p.variations ? JSON.stringify(p.variations) : null,
        JSON.stringify(p.tags),
        p.productType,
        JSON.stringify(p.collectionSlugs),
        p.specifications ? JSON.stringify(p.specifications) : null,
        p.importantInfo ?? null,
        p.sampleReviews ? JSON.stringify(p.sampleReviews) : null,
        p.isBestseller ? 1 : 0,
        p.isNewArrival ? 1 : 0,
        p.isFeatured ? 1 : 0,
        p.isTrending ? 1 : 0,
        p.popularityScore,
        p.salesCount,
        p.createdAt || now,
        now
      );
    }
  });

  return {
    seeded: true,
    categories: CATEGORIES.length,
    collections: CURATED_COLLECTIONS.length,
    products: PRODUCTS.length,
  };
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const forceFlag = process.argv.includes('--force');
  const db = await getDatabase();
  const result = await seedCatalog(db, { force: forceFlag });
  console.log('Database seeded:', result);
  await db.close();
}
