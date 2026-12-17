import crypto from 'node:crypto';
import { DEFAULT_STORE_SETTINGS } from '../db/seed.mjs';
import { HttpError } from '../utils/http.mjs';
import { logAdminAction } from './adminAuthService.mjs';

function getSetting(db, key, fallback) {
  const row = db.prepare('SELECT value_json FROM store_settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value_json);
  } catch {
    return fallback;
  }
}

function saveSetting(db, key, value) {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO store_settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value_json = excluded.value_json,
       updated_at = excluded.updated_at`
  ).run(key, JSON.stringify(value), now);
}

export function getPublicStorefrontConfig(db) {
  const announcements = db
    .prepare(
      'SELECT id, text, link_url, sort_order, is_active FROM announcements WHERE is_active = 1 ORDER BY sort_order ASC'
    )
    .all()
    .map((a) => ({
      id: a.id,
      text: a.text,
      linkUrl: a.link_url || '',
      sortOrder: a.sort_order,
      isActive: Boolean(a.is_active),
    }));

  const nowIso = new Date().toISOString();
  const banners = db
    .prepare('SELECT * FROM promotional_banners WHERE is_active = 1 ORDER BY display_order ASC')
    .all()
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
    hero: getSetting(db, 'hero', DEFAULT_STORE_SETTINGS.hero),
    businessInfo: getSetting(db, 'business_info', DEFAULT_STORE_SETTINGS.business_info),
    featuredCollections: getSetting(
      db,
      'featured_collections',
      DEFAULT_STORE_SETTINGS.featured_collections
    ),
  };
}

export function getAdminCmsState(db) {
  const announcements = db
    .prepare('SELECT * FROM announcements ORDER BY sort_order ASC, created_at ASC')
    .all()
    .map((a) => ({
      id: a.id,
      text: a.text,
      linkUrl: a.link_url || '',
      sortOrder: a.sort_order,
      isActive: Boolean(a.is_active),
    }));

  const banners = db
    .prepare('SELECT * FROM promotional_banners ORDER BY display_order ASC, created_at ASC')
    .all()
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
    hero: getSetting(db, 'hero', DEFAULT_STORE_SETTINGS.hero),
    businessInfo: getSetting(db, 'business_info', DEFAULT_STORE_SETTINGS.business_info),
    featuredCollections: getSetting(
      db,
      'featured_collections',
      DEFAULT_STORE_SETTINGS.featured_collections
    ),
  };
}

export function upsertAnnouncement(db, admin, payload, id = null) {
  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (text.length < 3) throw new HttpError(400, 'Announcement text is required.');
  const linkUrl = typeof payload.linkUrl === 'string' ? payload.linkUrl.trim() : '';
  const sortOrder = Math.floor(Number(payload.sortOrder) || 0);
  const isActive = payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : 1;
  const now = new Date().toISOString();

  if (id) {
    db.prepare(
      'UPDATE announcements SET text = ?, link_url = ?, sort_order = ?, is_active = ?, updated_at = ? WHERE id = ?'
    ).run(text, linkUrl || null, sortOrder, isActive, now, id);
  } else {
    db.prepare(
      'INSERT INTO announcements (id, text, link_url, sort_order, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(`ann_${crypto.randomBytes(4).toString('hex')}`, text, linkUrl || null, sortOrder, isActive, now, now);
  }

  logAdminAction(db, {
    admin,
    actionType: id ? 'announcement_updated' : 'announcement_created',
    affectedEntity: 'promotion',
    affectedId: id || 'announcement',
    newValue: { text, isActive: Boolean(isActive) },
  });

  return getAdminCmsState(db);
}

export function deleteAnnouncement(db, admin, id) {
  db.prepare('DELETE FROM announcements WHERE id = ?').run(id);
  logAdminAction(db, {
    admin,
    actionType: 'announcement_deleted',
    affectedEntity: 'promotion',
    affectedId: id,
  });
  return getAdminCmsState(db);
}

export function upsertPromotionalBanner(db, admin, payload, id = null) {
  const heading = typeof payload.heading === 'string' ? payload.heading.trim() : '';
  if (heading.length < 2) throw new HttpError(400, 'Banner heading is required.');
  const description = typeof payload.description === 'string' ? payload.description.trim() : '';
  const imageUrl = typeof payload.imageUrl === 'string' ? payload.imageUrl.trim() : '';
  if (!imageUrl) throw new HttpError(400, 'Banner image URL is required.');
  const linkUrl = typeof payload.linkUrl === 'string' && payload.linkUrl.trim() ? payload.linkUrl.trim() : '/shop';
  const displayOrder = Math.floor(Number(payload.displayOrder) || 0);
  const startDate = typeof payload.startDate === 'string' ? payload.startDate.trim() || null : null;
  const endDate = typeof payload.endDate === 'string' ? payload.endDate.trim() || null : null;
  const isActive = payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : 1;
  const now = new Date().toISOString();

  if (id) {
    db.prepare(
      `UPDATE promotional_banners
       SET heading = ?, description = ?, image_url = ?, link_url = ?, display_order = ?,
           start_date = ?, end_date = ?, is_active = ?, updated_at = ?
       WHERE id = ?`
    ).run(heading, description, imageUrl, linkUrl, displayOrder, startDate, endDate, isActive, now, id);
  } else {
    db.prepare(
      `INSERT INTO promotional_banners (
        id, heading, description, image_url, link_url, display_order, start_date, end_date, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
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

  logAdminAction(db, {
    admin,
    actionType: id ? 'banner_updated' : 'banner_created',
    affectedEntity: 'promotion',
    affectedId: id || 'banner',
    newValue: { heading, isActive: Boolean(isActive) },
  });

  return getAdminCmsState(db);
}

export function deletePromotionalBanner(db, admin, id) {
  db.prepare('DELETE FROM promotional_banners WHERE id = ?').run(id);
  logAdminAction(db, {
    admin,
    actionType: 'banner_deleted',
    affectedEntity: 'promotion',
    affectedId: id,
  });
  return getAdminCmsState(db);
}

export function updateHeroSettings(db, admin, payload) {
  const prev = getSetting(db, 'hero', DEFAULT_STORE_SETTINGS.hero);
  const next = {
    headline: typeof payload.headline === 'string' && payload.headline.trim() ? payload.headline.trim() : prev.headline,
    supportingText: typeof payload.supportingText === 'string' ? payload.supportingText.trim() : prev.supportingText,
    imageUrl: typeof payload.imageUrl === 'string' && payload.imageUrl.trim() ? payload.imageUrl.trim() : prev.imageUrl,
    buttonText: typeof payload.buttonText === 'string' && payload.buttonText.trim() ? payload.buttonText.trim() : prev.buttonText,
    buttonLink: typeof payload.buttonLink === 'string' && payload.buttonLink.trim() ? payload.buttonLink.trim() : prev.buttonLink,
    isActive: payload.isActive !== undefined ? Boolean(payload.isActive) : prev.isActive,
  };
  saveSetting(db, 'hero', next);
  logAdminAction(db, {
    admin,
    actionType: 'hero_updated',
    affectedEntity: 'promotion',
    affectedId: 'hero',
    previousValue: prev,
    newValue: next,
  });
  return getAdminCmsState(db);
}

export function updateFeaturedCollectionsSetting(db, admin, slugs) {
  if (!Array.isArray(slugs)) throw new HttpError(400, 'featuredCollections must be an array.');
  const clean = slugs.filter((s) => typeof s === 'string' && s.trim());
  saveSetting(db, 'featured_collections', clean);
  logAdminAction(db, {
    admin,
    actionType: 'featured_collections_updated',
    affectedEntity: 'promotion',
    affectedId: 'featured_collections',
    newValue: clean,
  });
  return getAdminCmsState(db);
}

export function updateBusinessSettings(db, admin, payload) {
  const prev = getSetting(db, 'business_info', DEFAULT_STORE_SETTINGS.business_info);
  const next = {
    storeName: typeof payload.storeName === 'string' && payload.storeName.trim() ? payload.storeName.trim() : prev.storeName,
    bengaliName: typeof payload.bengaliName === 'string' ? payload.bengaliName.trim() : prev.bengaliName,
    logoUrl: typeof payload.logoUrl === 'string' && payload.logoUrl.trim() ? payload.logoUrl.trim() : prev.logoUrl,
    contactEmail: typeof payload.contactEmail === 'string' ? payload.contactEmail.trim() : prev.contactEmail,
    contactPhone: typeof payload.contactPhone === 'string' ? payload.contactPhone.trim() : prev.contactPhone,
    businessAddress: typeof payload.businessAddress === 'string' ? payload.businessAddress.trim() : prev.businessAddress,
    currencyCode: 'BDT',
    currencySymbol: '৳',
    studioHours: typeof payload.studioHours === 'string' ? payload.studioHours.trim() : prev.studioHours,
    aboutTagline: typeof payload.aboutTagline === 'string' ? payload.aboutTagline.trim() : prev.aboutTagline,
  };
  saveSetting(db, 'business_info', next);
  logAdminAction(db, {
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
export function listAdminDeliveryZones(db) {
  return db
    .prepare('SELECT * FROM delivery_zones ORDER BY sort_order ASC, delivery_charge ASC')
    .all()
    .map((r) => ({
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

export function upsertDeliveryZone(db, admin, payload, zoneId = null) {
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (name.length < 2) throw new HttpError(400, 'Delivery zone name is required.');
  const slug = (payload.slug || name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const zoneType = ['inside_dhaka', 'suburban_dhaka', 'outside_dhaka', 'custom'].includes(
    payload.zoneType
  )
    ? payload.zoneType
    : 'custom';
  const deliveryCharge = Math.max(0, Math.round(Number(payload.deliveryCharge) || 0));
  const estimatedRange =
    typeof payload.estimatedRange === 'string' ? payload.estimatedRange.trim() || null : null;
  const conditions =
    typeof payload.conditions === 'string' ? payload.conditions.trim() || null : null;
  const sortOrder = Math.floor(Number(payload.sortOrder) || 0);
  const isActive = payload.isActive !== undefined ? (payload.isActive ? 1 : 0) : 1;
  const now = new Date().toISOString();

  const conflict = db
    .prepare('SELECT id FROM delivery_zones WHERE slug = ? AND id != ?')
    .get(slug, zoneId || '');
  if (conflict) throw new HttpError(409, `Delivery zone slug "${slug}" is already in use.`);

  if (zoneId) {
    const prev = db.prepare('SELECT * FROM delivery_zones WHERE id = ?').get(zoneId);
    if (!prev) throw new HttpError(404, 'Delivery zone not found.');
    db.prepare(
      `UPDATE delivery_zones
       SET slug = ?, name = ?, zone_type = ?, delivery_charge = ?, estimated_range = ?,
           conditions = ?, sort_order = ?, is_active = ?, updated_at = ?
       WHERE id = ?`
    ).run(slug, name, zoneType, deliveryCharge, estimatedRange, conditions, sortOrder, isActive, now, zoneId);
    logAdminAction(db, {
      admin,
      actionType: 'delivery_zone_updated',
      affectedEntity: 'delivery_zone',
      affectedId: zoneId,
      previousValue: { name: prev.name, deliveryCharge: prev.delivery_charge, isActive: Boolean(prev.is_active) },
      newValue: { name, deliveryCharge, isActive: Boolean(isActive) },
    });
  } else {
    const id = `zone_${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(
      `INSERT INTO delivery_zones (
        id, slug, name, zone_type, delivery_charge, estimated_range, conditions, sort_order, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, slug, name, zoneType, deliveryCharge, estimatedRange, conditions, sortOrder, isActive, now, now);
    logAdminAction(db, {
      admin,
      actionType: 'delivery_zone_created',
      affectedEntity: 'delivery_zone',
      affectedId: id,
      newValue: { name, deliveryCharge },
    });
  }

  return listAdminDeliveryZones(db);
}
