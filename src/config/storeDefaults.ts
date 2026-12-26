import {
  StoreBrandContent,
  StoreBusinessInfo,
  StorePackagingPromos,
  StorePaymentsTaxInfo,
  StoreReturnsPolicy,
  StoreShippingPolicy,
  StoreSupportInfo,
  StorefrontCmsConfig,
} from '../types/catalog';

export const DEFAULT_BUSINESS_INFO: StoreBusinessInfo = {
  storeName: 'Projapoti',
  bengaliName: 'Cambridge, MA',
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
};

export const DEFAULT_SUPPORT_INFO: StoreSupportInfo = {
  email: '[Confirm store email]',
  phone: '',
  additionalChannels: '',
  expectedResponseTime: '',
};

export const DEFAULT_SHIPPING_POLICY: StoreShippingPolicy = {
  destinations: '',
  carriersAndTiers: '',
  processingTime: '',
  estimatedDeliveryWindow: '',
  trackingInfo: '',
  shippingFeesSummary: '',
  freeShippingThreshold: '',
};

export const DEFAULT_RETURNS_POLICY: StoreReturnsPolicy = {
  returnWindow: '',
  returnShippingResponsibility: '',
  restockingFee: '',
  refundProcessingInfo: '',
  eligibleConditions: '',
  damagedItemProcedure: '',
};

export const DEFAULT_PAYMENTS_TAX_INFO: StorePaymentsTaxInfo = {
  paymentMethodsNote: '',
  taxPolicyNote: '',
};

export const DEFAULT_PACKAGING_PROMOS: StorePackagingPromos = {
  standardPackagingInfo: '',
  giftWrappingInfo: '',
  bundleInfo: '',
  freeGiftInfo: '',
};

export const DEFAULT_BRAND_CONTENT: StoreBrandContent = {
  brandStory:
    'Our physical boutique and order-processing operations are based in Cambridge, Massachusetts, USA. Every piece is selected to bring Japanese stationery joy, cozy reading, and thoughtful keepsakes to customers across the United States.',
  footerTagline: 'Magical to explore. Effortless to shop.',
  experienceHeading: 'The Projapoti Experience',
  experienceSubtitle:
    'A calm, joyful boutique built around paperie culture, stories, and keepsakes.',
};

/**
 * Helper to resolve public-safe storefront info from centralized CMS state with safe fallbacks.
 * Never invents unconfirmed policies, prices, fees, or timelines.
 */
export function resolveStorefrontInfo(storefront: StorefrontCmsConfig | null) {
  return {
    business: { ...DEFAULT_BUSINESS_INFO, ...(storefront?.businessInfo || {}) },
    support: { ...DEFAULT_SUPPORT_INFO, ...(storefront?.supportInfo || {}) },
    shipping: { ...DEFAULT_SHIPPING_POLICY, ...(storefront?.shippingPolicy || {}) },
    returns: { ...DEFAULT_RETURNS_POLICY, ...(storefront?.returnsPolicy || {}) },
    paymentsTax: { ...DEFAULT_PAYMENTS_TAX_INFO, ...(storefront?.paymentsTaxInfo || {}) },
    packaging: { ...DEFAULT_PACKAGING_PROMOS, ...(storefront?.packagingPromos || {}) },
    brand: { ...DEFAULT_BRAND_CONTENT, ...(storefront?.brandContent || {}) },
  };
}

export function displayOrPlaceholder(value: string | undefined, fallback = '[Confirm]'): string {
  const cleaned = (value || '').trim();
  return cleaned.length > 0 ? cleaned : fallback;
}
