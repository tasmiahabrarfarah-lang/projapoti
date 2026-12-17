import crypto from 'node:crypto';
import { DEFAULT_STORE_SETTINGS } from '../db/seed.mjs';
import { HttpError } from '../utils/http.mjs';
import { logAdminAction } from './adminAuthService.mjs';

async function getSetting(db, key, fallback) {
  const row = await db.get('SELECT value_json FROM store_settings WHERE key = ?', key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json);
  } catch {
    return fallback;
  }
}

async function saveSetting(db, key, value) {
  const now = new Date().toISOString();
  await db.run(
    `INSERT INTO store_settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value_json = excluded.value_json,
       updated_at = excluded.updated_at`,
    key,
    JSON.stringify(value),
    now
  );
}

export async function getPublicStorefrontConfig(db) {
  const annRows = await db.all(
    'SELECT id, text, link_url, sort_order, is_active FROM announcements WHERE is_active = 1 ORDER BY sort_order ASC'
  );
  const announcements = annRows.map((a) => ({
    id: a.id,
    text: a.text,
    linkUrl: a.link_url || '',
    sortOrder: a.sort_order,
    isActive: Boolean(a.is_active),
  }));

  const nowIso = new Date().toISOString();
  const bannerRows = await db.all(
    'SELECT * FROM promotional_banners WHERE is_active = 1 ORDER BY display_order ASC'
  );
  const banners = bannerRows
    .filter((b) => {
      if (b.start_date && b.start_date > nowIso.slice(0, 10)) return false;
      if (b.end_date && b.end_date < nowIso.slice(0, 10)) return false;
      return true;
    })
    .map((b) => ({
      id: b.id,
      heading: b.heading,
      description: b.description,
      imageUrl: b.image_url,
      linkUrl: b.link_url,
      displayOrder: b.display_order,
      startDate: b.start_date || '',
      endDate: b.end_date || '',
      isActive: Boolean(b.is_active),
    }));

  return {
    announcements,
    banners,
    hero: await getSetting(db, 'hero', DEFAULT_STORE_SETTINGS.hero),
    businessInfo: await getSetting(db, 'business_info', DEFAULT_STORE_SETTINGS.business_info),
    featuredCollections: await getSetting(
      db,
      'featured_collections',
      DEFAULT_STORE_SETTINGS.featured_collections
    ),
  };
}

export async function getAdminCmsState(db) {
  const annRows = await db.all('SELECT * FROM announcements ORDER BY sort_order ASC, created_at ASC');
  const announcements = annRows.map((a) => ({
    id: a.id,
    text: a.text,
    linkUrl: a.link_url || '',
    sortOrder: a.sort_order,
    isActive: Boolean(a.is_active),
  }));

  const bannerRows = await db.all(
    'SELECT * FROM promotional_banners ORDER BY display_order ASC, created_at ASC'
  );
  const banners = bannerRows.map((b) => ({
    id: b.id,
    heading: b.heading,
    description: b.description,
    imageUrl: b.image_url,
    linkUrl: b.link_url,
    displayOrder: b.display_order,
    startDate: b.start_date || '',
    endDate: b.end_date || '',
    isActive: Boolean(b.is_active),
  }));

  return {
    announcements,
    banners,
    hero: await getSetting(db, 'hero', DEFAULT_STORE_SETTINGS.hero),
    businessInfo: await getSetting(db, 'business_info', DEFAULT_STORE_SETTINGS.business_info),
    featuredCollections: await getSetting(
      db,
      'featured_collections',
      DEFAULT_STORE_SETTINGS.featured_collections
    ),
  };
}

export async function upsertAnnouncement(db, admin, payload, id = null) {
  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (text.length < 3) throw new HttpError(400, 'Announcement text is required.');
  const linkUrl = typeof payload.linkUrl === 'string' ? payload.linkUrl.trim() : '';
  const sortOrder = Math.floor(Number(payload.sortOrder) || 0);
  const isActive = payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : 1;
  const now = new Date().toISOString();

  if (id) {
    await db.run(
      'UPDATE announcements SET text = ?, link_url = ?, sort_order = ?, is_active = ?, updated_at = ? WHERE id = ?',
      text,
      linkUrl || null,
      sortOrder,
      isActive,
      now,
      id
    );
  } else {
    await db.run(
      'INSERT INTO announcements (id, text, link_url, sort_order, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      `ann_${crypto.randomBytes(4).toString('hex')}`,
      text,
      linkUrl || null,
      sortOrder,
      isActive,
      now,
      now
    );
  }

  await logAdminAction(db, {
    admin,
    actionType: id ? 'announcement_updated' : 'announcement_created',
    affectedEntity: 'promotion',
    affectedId: id || 'announcement',
    newValue: { text, isActive: Boolean(isActive) },
  });

  return getAdminCmsState(db);
}

export async function deleteAnnouncement(db, admin, id) {
  await db.run('DELETE FROM announcements WHERE id = ?', id);
  await logAdminAction(db, {
    admin,
    actionType: 'announcement_deleted',
    affectedEntity: 'promotion',
    affectedId: id,
  });
  return getAdminCmsState(db);
}

export async function upsertPromotionalBanner(db, admin, payload, id = null) {
  const heading = typeof payload.heading === 'string' ? payload.heading.trim() : '';
  if (heading.length < 2) throw new HttpError(400, 'Banner heading is required.');
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const imageUrl = typeof payload.imageUrl === 'string' ? payload.imageUrl.trim() : '';
  if (!imageUrl) throw new HttpError(400, 'Banner image URL is required.');
  const linkUrl =
    typeof payload.linkUrl === 'string' && payload.linkUrl.trim() ? payload.linkUrl.trim() : '/shop';
  const displayOrder = Math.floor(Number(payload.displayOrder) || 0);
  const startDate = typeof payload.startDate === 'string' ? payload.startDate.trim() || null : null;
  const endDate = typeof payload.endDate === 'string' ? payload.endDate.trim() || null : null;
  const isActive = payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : 1;
  const now = new Date().toISOString();

  if (id) {
    await db.run(
      `UPDATE promotional_banners
       SET heading = ?, description = ?, image_url = ?, link_url = ?, display_order = ?,
           start_date = ?, end_date = ?, is_active = ?, updated_at = ?
       WHERE id = ?`,
      heading,
      description,
      imageUrl,
      linkUrl,
      displayOrder,
      startDate,
      endDate,
      isActive,
      now,
      id
    );
  } else {
    await db.run(
      `INSERT INTO promotional_banners (
        id, heading, description, image_url, link_url, display_order, start_date, end_date, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      `ban_${crypto.randomBytes(4).toString('hex')}`,
      heading,
      description,
      imageUrl,
      linkUrl,
      displayOrder,
      startDate,
      endDate,
      isActive,
      now,
      now
    );
  }

  await logAdminAction(db, {
    admin,
    actionType: id ? 'banner_updated' : 'banner_created',
    affectedEntity: 'promotion',
    affectedId: id || 'banner',
    newValue: { heading, isActive: Boolean(isActive) },
  });

  return getAdminCmsState(db);
}

export async function deletePromotionalBanner(db, admin, id) {
  await db.run('DELETE FROM promotional_banners WHERE id = ?', id);
  await logAdminAction(db, {
    admin,
    actionType: 'banner_deleted',
    affectedEntity: 'promotion',
    affectedId: id,
  });
  return getAdminCmsState(db);
}

export async function updateHeroSettings(db, admin, payload) {
  const prev = await getSetting(db, 'hero', DEFAULT_STORE_SETTINGS.hero);
  const next = {
    headline:
      typeof payload.headline === 'string' && payload.headline.trim()
        ? payload.headline.trim()
        : prev.headline,
    supportingText:
      typeof payload.supportingText === 'string'
        ? payload.supportingText.trim()
        : prev.supportingText,
    imageUrl:
      typeof payload.imageUrl === 'string' && payload.imageUrl.trim()
        ? payload.imageUrl.trim()
        : prev.imageUrl,
    buttonText:
      typeof payload.buttonText === 'string' && payload.buttonText.trim()
        ? payload.buttonText.trim()
        : prev.buttonText,
    buttonLink:
      typeof payload.buttonLink === 'string' && payload.buttonLink.trim()
        ? payload.buttonLink.trim()
        : prev.buttonLink,
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : prev.isActive,
  };
  await saveSetting(db, 'hero', next);
  await logAdminAction(db, {
    admin,
    actionType: 'hero_updated',
    affectedEntity: 'promotion',
    affectedId: 'hero',
    previousValue: prev,
    newValue: next,
  });
  return getAdminCmsState(db);
}

export async function updateFeaturedCollectionsSetting(db, admin, slugs) {
  if (!Array.isArray(slugs)) throw new HttpError(400, 'featuredCollections must be an array.');
  const clean = slugs.filter((s) => typeof s === 'string' && s.trim());
  await saveSetting(db, 'featured_collections', clean);
  await logAdminAction(db, {
    admin,
    actionType: 'featured_collections_updated',
    affectedEntity: 'promotion',
    affectedId: 'featured_collections',
    newValue: clean,
  });
  return getAdminCmsState(db);
}

export async function updateBusinessSettings(db, admin, payload) {
  const prev = await getSetting(db, 'business_info', DEFAULT_STORE_SETTINGS.business_info);
  const next = {
    storeName:
      typeof payload.storeName === 'string' && payload.storeName.trim()
        ? payload.storeName.trim()
        : prev.storeName,
    bengaliName:
      typeof payload.bengaliName === 'string' ? payload.bengaliName.trim() : prev.bengaliName,
    logoUrl:
      typeof payload.logoUrl === 'string' && payload.logoUrl.trim()
        ? payload.logoUrl.trim()
        : prev.logoUrl,
    contactEmail:
      typeof payload.contactEmail === 'string' ? payload.contactEmail.trim() : prev.contactEmail,
    contactPhone:
      typeof payload.contactPhone === 'string' ? payload.contactPhone.trim() : prev.contactPhone,
    businessAddress:
      typeof payload.businessAddress === 'string'
        ? payload.businessAddress.trim()
        : prev.businessAddress,
    currencyCode: 'USD',
    currencySymbol: '$',
    studioHours:
      typeof payload.studioHours === 'string' ? payload.studioHours.trim() : prev.studioHours,
    aboutTagline:
      typeof payload.aboutTagline === 'string' ? payload.aboutTagline.trim() : prev.aboutTagline,
  };
  await saveSetting(db, 'business_info', next);
  await logAdminAction(db, {
    admin,
    actionType: 'store_settings_updated',
    affectedEntity: 'settings',
    affectedId: 'business_info',
    previousValue: prev,
    newValue: next,
  });
  return getAdminCmsState(db);
}

// =========================================================
// DELIVERY ZONES MANAGEMENT
// =========================================================
export async function listAdminDeliveryZones(db) {
  const rows = await db.all('SELECT * FROM delivery_zones ORDER BY sort_order ASC, delivery_charge ASC');
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    zoneType: r.zone_type,
    deliveryCharge: r.delivery_charge,
    estimatedRange: r.estimated_range || '',
    conditions: r.conditions || '',
    sortOrder: r.sort_order,
    isActive: Boolean(r.is_active),
  }));
}

export async function upsertDeliveryZone(db, admin, payload, zoneId = null) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (name.length < 2) throw new HttpError(400, 'Delivery zone name is required.');
  const slug = (payload.slug || name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const zoneType = ['local_metro', 'us_standard', 'us_express', 'custom'].includes(payload.zoneType)
    ? payload.zoneType
    : 'custom';
  const deliveryCharge = Math.max(0, Math.round((Number(payload.deliveryCharge) || 0) * 100) / 100);
  const estimatedRange =
    typeof payload.estimatedRange === 'string' ? payload.estimatedRange.trim() || null : null;
  const conditions =
    typeof payload.conditions === 'string' ? payload.conditions.trim() || null : null;
  const sortOrder = Math.floor(Number(payload.sortOrder) || 0);
  const isActive = payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : 1;
  const now = new Date().toISOString();

  const conflict = await db.get(
    'SELECT id FROM delivery_zones WHERE slug = ? AND id != ?',
    slug,
    zoneId || ''
  );
  if (conflict) throw new HttpError(409, `Delivery zone slug "${slug}" is already in use.`);

  if (zoneId) {
    const prev = await db.get('SELECT * FROM delivery_zones WHERE id = ?', zoneId);
    if (!prev) throw new HttpError(404, 'Delivery zone not found.');
    await db.run(
      `UPDATE delivery_zones
       SET slug = ?, name = ?, zone_type = ?, delivery_charge = ?, estimated_range = ?,
           conditions = ?, sort_order = ?, is_active = ?, updated_at = ?
       WHERE id = ?`,
      slug,
      name,
      zoneType,
      deliveryCharge,
      estimatedRange,
      conditions,
      sortOrder,
      isActive,
      now,
      zoneId
    );
    await logAdminAction(db, {
      admin,
      actionType: 'delivery_zone_updated',
      affectedEntity: 'delivery_zone',
      affectedId: zoneId,
      previousValue: { name: prev.name, deliveryCharge: prev.delivery_charge, isActive: Boolean(prev.is_active) },
      newValue: { name, deliveryCharge, isActive: Boolean(isActive) },
    });
  } else {
    const id = `zone_${crypto.randomBytes(4).toString('hex')}`;
    await db.run(
      `INSERT INTO delivery_zones (
        id, slug, name, zone_type, delivery_charge, estimated_range, conditions, sort_order, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      slug,
      name,
      zoneType,
      deliveryCharge,
      estimatedRange,
      conditions,
      sortOrder,
      isActive,
      now,
      now
    );
    await logAdminAction(db, {
      admin,
      actionType: 'delivery_zone_created',
      affectedEntity: 'delivery_zone',
      affectedId: id,
      newValue: { name, deliveryCharge },
    });
  }

  return listAdminDeliveryZones(db);
}
