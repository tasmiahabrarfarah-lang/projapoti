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

async function loadPublicSettingsBundle(db) {
  const [
    hero,
    businessInfo,
    supportInfo,
    shippingPolicy,
    returnsPolicy,
    paymentsTaxInfo,
    packagingPromos,
    brandContent,
    socialLinks,
    featuredCollections,
  ] = await Promise.all([
    getSetting(db, 'hero', DEFAULT_STORE_SETTINGS.hero),
    getSetting(db, 'business_info', DEFAULT_STORE_SETTINGS.business_info),
    getSetting(db, 'support_info', DEFAULT_STORE_SETTINGS.support_info),
    getSetting(db, 'shipping_policy', DEFAULT_STORE_SETTINGS.shipping_policy),
    getSetting(db, 'returns_policy', DEFAULT_STORE_SETTINGS.returns_policy),
    getSetting(db, 'payments_tax_info', DEFAULT_STORE_SETTINGS.payments_tax_info),
    getSetting(db, 'packaging_promos', DEFAULT_STORE_SETTINGS.packaging_promos),
    getSetting(db, 'brand_content', DEFAULT_STORE_SETTINGS.brand_content),
    getSetting(db, 'social_links', DEFAULT_STORE_SETTINGS.social_links),
    getSetting(db, 'featured_collections', DEFAULT_STORE_SETTINGS.featured_collections),
  ]);

  return {
    hero,
    businessInfo: {
      ...DEFAULT_STORE_SETTINGS.business_info,
      ...businessInfo,
      currencyCode: 'USD',
      currencySymbol: '$',
    },
    supportInfo: {
      ...DEFAULT_STORE_SETTINGS.support_info,
      ...supportInfo,
    },
    shippingPolicy: {
      ...DEFAULT_STORE_SETTINGS.shipping_policy,
      ...shippingPolicy,
    },
    returnsPolicy: {
      ...DEFAULT_STORE_SETTINGS.returns_policy,
      ...returnsPolicy,
    },
    paymentsTaxInfo: {
      ...DEFAULT_STORE_SETTINGS.payments_tax_info,
      ...paymentsTaxInfo,
    },
    packagingPromos: {
      ...DEFAULT_STORE_SETTINGS.packaging_promos,
      ...packagingPromos,
    },
    brandContent: {
      ...DEFAULT_STORE_SETTINGS.brand_content,
      ...brandContent,
    },
    socialLinks: {
      ...DEFAULT_STORE_SETTINGS.social_links,
      ...socialLinks,
    },
    featuredCollections,
  };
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
    ...(await loadPublicSettingsBundle(db)),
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
    ...(await loadPublicSettingsBundle(db)),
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

function cleanString(value, fallback = '', maxLen = 1200) {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function validateOptionalEmail(emailValue, fieldLabel) {
  const cleaned = cleanString(emailValue, '', 160);
  if (!cleaned || cleaned.startsWith('[Confirm')) return cleaned;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleaned)) {
    throw new HttpError(400, `${fieldLabel} must be a valid email address or left unconfigured.`, 'VALIDATION_ERROR');
  }
  return cleaned;
}

function cleanOptionalUrl(urlValue, fallback = '', maxLen = 400) {
  if (typeof urlValue !== 'string') return fallback;
  const trimmed = urlValue.trim().slice(0, maxLen);
  if (!trimmed) return '';
  if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export async function updateBusinessSettings(db, admin, payload) {
  const prev = await getSetting(db, 'business_info', DEFAULT_STORE_SETTINGS.business_info);
  const nextStoreName = cleanString(payload.storeName, prev.storeName, 120);
  if (!nextStoreName || nextStoreName.length < 2) {
    throw new HttpError(400, 'Store name must be at least 2 characters.', 'VALIDATION_ERROR');
  }
  const contactEmail = validateOptionalEmail(
    payload.contactEmail !== undefined ? payload.contactEmail : prev.contactEmail,
    'Contact email'
  );
  const next = {
    ...DEFAULT_STORE_SETTINGS.business_info,
    ...prev,
    storeName: nextStoreName,
    bengaliName:
      payload.bengaliName !== undefined
        ? cleanString(payload.bengaliName, '', 120)
        : prev.bengaliName,
    brandMeaning:
      payload.brandMeaning !== undefined
        ? cleanString(payload.brandMeaning, '', 80)
        : prev.brandMeaning ?? DEFAULT_STORE_SETTINGS.business_info.brandMeaning,
    brandSubtitle:
      payload.brandSubtitle !== undefined
        ? cleanString(payload.brandSubtitle, '', 120)
        : prev.brandSubtitle ?? DEFAULT_STORE_SETTINGS.business_info.brandSubtitle,
    logoUrl:
      typeof payload.logoUrl === 'string' && payload.logoUrl.trim()
        ? cleanString(payload.logoUrl, prev.logoUrl, 400)
        : prev.logoUrl,
    contactEmail,
    contactPhone:
      payload.contactPhone !== undefined
        ? cleanString(payload.contactPhone, '', 80)
        : prev.contactPhone,
    businessAddress:
      payload.businessAddress !== undefined
        ? cleanString(payload.businessAddress, '', 240)
        : prev.businessAddress,
    openingDate:
      payload.openingDate !== undefined
        ? cleanString(payload.openingDate, '', 100)
        : prev.openingDate || '',
    localPickupAvailable:
      payload.localPickupAvailable !== undefined
        ? Boolean(payload.localPickupAvailable)
        : Boolean(prev.localPickupAvailable),
    currencyCode: 'USD',
    currencySymbol: '$',
    studioHours:
      payload.studioHours !== undefined
        ? cleanString(payload.studioHours, '', 160)
        : prev.studioHours,
    aboutTagline:
      payload.aboutTagline !== undefined
        ? cleanString(payload.aboutTagline, '', 200)
        : prev.aboutTagline,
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

const SECTION_SETTING_KEYS = {
  support_info: (payload, prev) => ({
    email: validateOptionalEmail(
      payload.email !== undefined ? payload.email : prev.email,
      'Support email'
    ),
    phone:
      payload.phone !== undefined ? cleanString(payload.phone, '', 80) : prev.phone || '',
    additionalChannels:
      payload.additionalChannels !== undefined
        ? cleanString(payload.additionalChannels, '', 260)
        : prev.additionalChannels || '',
    expectedResponseTime:
      payload.expectedResponseTime !== undefined
        ? cleanString(payload.expectedResponseTime, '', 160)
        : prev.expectedResponseTime || '',
  }),
  shipping_policy: (payload, prev) => ({
    destinations:
      payload.destinations !== undefined
        ? cleanString(payload.destinations, '', 260)
        : prev.destinations || '',
    carriersAndTiers:
      payload.carriersAndTiers !== undefined
        ? cleanString(payload.carriersAndTiers, '', 260)
        : prev.carriersAndTiers || '',
    processingTime:
      payload.processingTime !== undefined
        ? cleanString(payload.processingTime, '', 160)
        : prev.processingTime || '',
    estimatedDeliveryWindow:
      payload.estimatedDeliveryWindow !== undefined
        ? cleanString(payload.estimatedDeliveryWindow, '', 180)
        : prev.estimatedDeliveryWindow || '',
    trackingInfo:
      payload.trackingInfo !== undefined
        ? cleanString(payload.trackingInfo, '', 260)
        : prev.trackingInfo || '',
    shippingFeesSummary:
      payload.shippingFeesSummary !== undefined
        ? cleanString(payload.shippingFeesSummary, '', 260)
        : prev.shippingFeesSummary || '',
    freeShippingThreshold:
      payload.freeShippingThreshold !== undefined
        ? cleanString(payload.freeShippingThreshold, '', 160)
        : prev.freeShippingThreshold || '',
  }),
  returns_policy: (payload, prev) => ({
    returnWindow:
      payload.returnWindow !== undefined
        ? cleanString(payload.returnWindow, '', 160)
        : prev.returnWindow || '',
    returnShippingResponsibility:
      payload.returnShippingResponsibility !== undefined
        ? cleanString(payload.returnShippingResponsibility, '', 260)
        : prev.returnShippingResponsibility || '',
    restockingFee:
      payload.restockingFee !== undefined
        ? cleanString(payload.restockingFee, '', 160)
        : prev.restockingFee || '',
    refundProcessingInfo:
      payload.refundProcessingInfo !== undefined
        ? cleanString(payload.refundProcessingInfo, '', 360)
        : prev.refundProcessingInfo || '',
    eligibleConditions:
      payload.eligibleConditions !== undefined
        ? cleanString(payload.eligibleConditions, '', 800)
        : prev.eligibleConditions || '',
    damagedItemProcedure:
      payload.damagedItemProcedure !== undefined
        ? cleanString(payload.damagedItemProcedure, '', 500)
        : prev.damagedItemProcedure || '',
  }),
  payments_tax_info: (payload, prev) => ({
    paymentMethodsNote:
      payload.paymentMethodsNote !== undefined
        ? cleanString(payload.paymentMethodsNote, '', 360)
        : prev.paymentMethodsNote || '',
    taxPolicyNote:
      payload.taxPolicyNote !== undefined
        ? cleanString(payload.taxPolicyNote, '', 360)
        : prev.taxPolicyNote || '',
  }),
  packaging_promos: (payload, prev) => ({
    standardPackagingInfo:
      payload.standardPackagingInfo !== undefined
        ? cleanString(payload.standardPackagingInfo, '', 360)
        : prev.standardPackagingInfo || '',
    giftWrappingInfo:
      payload.giftWrappingInfo !== undefined
        ? cleanString(payload.giftWrappingInfo, '', 360)
        : prev.giftWrappingInfo || '',
    bundleInfo:
      payload.bundleInfo !== undefined
        ? cleanString(payload.bundleInfo, '', 420)
        : prev.bundleInfo || '',
    freeGiftInfo:
      payload.freeGiftInfo !== undefined
        ? cleanString(payload.freeGiftInfo, '', 260)
        : prev.freeGiftInfo || '',
  }),
  brand_content: (payload, prev) => ({
    brandStory:
      payload.brandStory !== undefined
        ? cleanString(payload.brandStory, '', 1200)
        : prev.brandStory || '',
    brandStoryQuote:
      payload.brandStoryQuote !== undefined
        ? cleanString(payload.brandStoryQuote, '', 400)
        : prev.brandStoryQuote || '',
    aboutImageUrl:
      payload.aboutImageUrl !== undefined
        ? cleanOptionalUrl(payload.aboutImageUrl, '/images/about-atelier.jpg', 400) ||
          '/images/about-atelier.jpg'
        : prev.aboutImageUrl || '/images/about-atelier.jpg',
    footerTagline:
      payload.footerTagline !== undefined
        ? cleanString(payload.footerTagline, '', 200)
        : prev.footerTagline || '',
    experienceHeading:
      payload.experienceHeading !== undefined
        ? cleanString(payload.experienceHeading, '', 120)
        : prev.experienceHeading || '',
    experienceSubtitle:
      payload.experienceSubtitle !== undefined
        ? cleanString(payload.experienceSubtitle, '', 300)
        : prev.experienceSubtitle || '',
    newsletterHeading:
      payload.newsletterHeading !== undefined
        ? cleanString(payload.newsletterHeading, '', 160)
        : prev.newsletterHeading || '',
    newsletterSubtitle:
      payload.newsletterSubtitle !== undefined
        ? cleanString(payload.newsletterSubtitle, '', 300)
        : prev.newsletterSubtitle || '',
  }),
  social_links: (payload, prev) => ({
    instagramHandle:
      payload.instagramHandle !== undefined
        ? cleanString(payload.instagramHandle, '', 100)
        : prev.instagramHandle || '',
    instagramUrl:
      payload.instagramUrl !== undefined
        ? cleanOptionalUrl(payload.instagramUrl, '', 400)
        : prev.instagramUrl || '',
    facebookHandle:
      payload.facebookHandle !== undefined
        ? cleanString(payload.facebookHandle, '', 120)
        : prev.facebookHandle || '',
    facebookUrl:
      payload.facebookUrl !== undefined
        ? cleanOptionalUrl(payload.facebookUrl, '', 400)
        : prev.facebookUrl || '',
    tiktokHandle:
      payload.tiktokHandle !== undefined
        ? cleanString(payload.tiktokHandle, '', 100)
        : prev.tiktokHandle || '',
    tiktokUrl:
      payload.tiktokUrl !== undefined
        ? cleanOptionalUrl(payload.tiktokUrl, '', 400)
        : prev.tiktokUrl || '',
    pinterestHandle:
      payload.pinterestHandle !== undefined
        ? cleanString(payload.pinterestHandle, '', 100)
        : prev.pinterestHandle || '',
    pinterestUrl:
      payload.pinterestUrl !== undefined
        ? cleanOptionalUrl(payload.pinterestUrl, '', 400)
        : prev.pinterestUrl || '',
  }),
};

export async function updateStorefrontSettingsBundle(db, admin, payload = {}) {
  const updatedKeys = [];

  if (payload.businessInfo && typeof payload.businessInfo === 'object') {
    await updateBusinessSettings(db, admin, payload.businessInfo);
    updatedKeys.push('business_info');
  }

  const camelToDbKey = {
    supportInfo: 'support_info',
    shippingPolicy: 'shipping_policy',
    returnsPolicy: 'returns_policy',
    paymentsTaxInfo: 'payments_tax_info',
    packagingPromos: 'packaging_promos',
    brandContent: 'brand_content',
    socialLinks: 'social_links',
  };

  for (const [camelKey, dbKey] of Object.entries(camelToDbKey)) {
    const incoming = payload[camelKey];
    if (!incoming || typeof incoming !== 'object') continue;
    const prev = await getSetting(db, dbKey, DEFAULT_STORE_SETTINGS[dbKey]);
    const next = SECTION_SETTING_KEYS[dbKey](incoming, {
      ...DEFAULT_STORE_SETTINGS[dbKey],
      ...prev,
    });
    await saveSetting(db, dbKey, next);
    await logAdminAction(db, {
      admin,
      actionType: 'store_settings_updated',
      affectedEntity: 'settings',
      affectedId: dbKey,
      previousValue: prev,
      newValue: next,
    });
    updatedKeys.push(dbKey);
  }

  if (updatedKeys.length === 0) {
    throw new HttpError(400, 'No valid settings sections provided.', 'VALIDATION_ERROR');
  }

  return getAdminCmsState(db);
}

export async function resetInformationalStoreSettings(db, admin) {
  const keysToReset = [
    'business_info',
    'support_info',
    'shipping_policy',
    'returns_policy',
    'payments_tax_info',
    'packaging_promos',
    'brand_content',
    'social_links',
  ];

  const previous = {};
  for (const key of keysToReset) {
    previous[key] = await getSetting(db, key, DEFAULT_STORE_SETTINGS[key]);
    await saveSetting(db, key, DEFAULT_STORE_SETTINGS[key]);
  }

  await logAdminAction(db, {
    admin,
    actionType: 'store_settings_reset',
    affectedEntity: 'settings',
    affectedId: 'informational_bundle',
    previousValue: { resetKeys: keysToReset },
    newValue: { resetTo: 'cambridge_ma_defaults' },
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
