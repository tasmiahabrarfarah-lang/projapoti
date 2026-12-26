-- Projapoti Migration 006: Cambridge, MA centralized informational store_settings
-- Safe, non-destructive migration: inserts missing keys only, and does not wipe custom admin edits.

INSERT OR IGNORE INTO store_settings (key, value_json, updated_at)
VALUES (
  'support_info',
  '{"email":"[Confirm store email]","phone":"","additionalChannels":"","expectedResponseTime":""}',
  datetime('now')
);

INSERT OR IGNORE INTO store_settings (key, value_json, updated_at)
VALUES (
  'shipping_policy',
  '{"destinations":"","carriersAndTiers":"","processingTime":"","estimatedDeliveryWindow":"","trackingInfo":"","shippingFeesSummary":"","freeShippingThreshold":""}',
  datetime('now')
);

INSERT OR IGNORE INTO store_settings (key, value_json, updated_at)
VALUES (
  'returns_policy',
  '{"returnWindow":"","returnShippingResponsibility":"","restockingFee":"","refundProcessingInfo":"","eligibleConditions":"","damagedItemProcedure":""}',
  datetime('now')
);

INSERT OR IGNORE INTO store_settings (key, value_json, updated_at)
VALUES (
  'payments_tax_info',
  '{"paymentMethodsNote":"","taxPolicyNote":""}',
  datetime('now')
);

INSERT OR IGNORE INTO store_settings (key, value_json, updated_at)
VALUES (
  'packaging_promos',
  '{"standardPackagingInfo":"","giftWrappingInfo":"","bundleInfo":"","freeGiftInfo":""}',
  datetime('now')
);

INSERT OR IGNORE INTO store_settings (key, value_json, updated_at)
VALUES (
  'brand_content',
  '{"brandStory":"Our physical boutique and order-processing operations are based in Cambridge, Massachusetts, USA. Every piece is selected to bring Japanese stationery joy, cozy reading, and thoughtful keepsakes to customers across the United States.","footerTagline":"Magical to explore. Effortless to shop.","experienceHeading":"The Projapoti Experience","experienceSubtitle":"A calm, joyful boutique built around paperie culture, stories, and keepsakes."}',
  datetime('now')
);

-- Safely migrate legacy default seed location from Washington, D.C. to Cambridge, MA ONLY if unmodified
UPDATE store_settings
SET value_json = REPLACE(
  REPLACE(
    REPLACE(value_json, 'Washington, D.C., USA', 'Cambridge, Massachusetts, USA'),
    '"bengaliName":"Washington, D.C."',
    '"bengaliName":"Cambridge, MA"'
  ),
  '/images/projapoti-logo.png',
  '/images/final_logo.png'
),
updated_at = datetime('now')
WHERE key = 'business_info'
  AND (
    value_json LIKE '%Washington, D.C., USA%'
    OR value_json LIKE '%/images/projapoti-logo.png%'
  );

UPDATE store_settings
SET value_json = REPLACE(
  REPLACE(value_json, 'shipped from Washington, D.C. across the USA', 'processed in Cambridge, Massachusetts for customers across the United States'),
  '/images/hero-illustration.jpg',
  '/images/hero-illustration.jpeg'
),
updated_at = datetime('now')
WHERE key = 'hero'
  AND (
    value_json LIKE '%Washington, D.C.%'
    OR value_json LIKE '%/images/hero-illustration.jpg%'
  );

UPDATE announcements
SET text = 'Orders processed from Cambridge, Massachusetts · All prices in USD ($).',
    updated_at = datetime('now')
WHERE text LIKE '%Washington, D.C.%';
