export type ProductColor =
  | 'Pink'
  | 'Blue'
  | 'Purple'
  | 'White'
  | 'Yellow'
  | 'Green'
  | 'Multicolor';

export type AvailabilityStatus =
  | 'in_stock'
  | 'almost_gone'
  | 'out_of_stock'
  | 'coming_soon';

export interface ProductVariationOption {
  value: string;
  available?: boolean;
  swatch?: string;
  sku?: string;
  stock?: number;
  price?: number;
  image?: string;
}

export interface AnnouncementItem {
  id: string;
  text: string;
  linkUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface PromotionalBanner {
  id: string;
  heading: string;
  description: string;
  imageUrl: string;
  linkUrl: string;
  displayOrder: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface HeroSettings {
  headline: string;
  supportingText: string;
  imageUrl: string;
  buttonText: string;
  buttonLink: string;
  isActive: boolean;
}

export interface StoreBusinessInfo {
  storeName: string;
  bengaliName: string;
  brandMeaning?: string;
  brandSubtitle?: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  businessAddress: string;
  openingDate?: string;
  localPickupAvailable?: boolean;
  currencyCode: string;
  currencySymbol: string;
  studioHours: string;
  aboutTagline: string;
}

export interface StoreSocialLinks {
  instagramHandle: string;
  instagramUrl: string;
  facebookHandle: string;
  facebookUrl: string;
  tiktokHandle?: string;
  tiktokUrl?: string;
  pinterestHandle?: string;
  pinterestUrl?: string;
}

export interface StoreSupportInfo {
  email: string;
  phone: string;
  additionalChannels: string;
  expectedResponseTime: string;
}

export interface StoreShippingPolicy {
  destinations: string;
  carriersAndTiers: string;
  processingTime: string;
  estimatedDeliveryWindow: string;
  trackingInfo: string;
  shippingFeesSummary: string;
  freeShippingThreshold: string;
}

export interface StoreReturnsPolicy {
  returnWindow: string;
  returnShippingResponsibility: string;
  restockingFee: string;
  refundProcessingInfo: string;
  eligibleConditions: string;
  damagedItemProcedure: string;
}

export interface StorePaymentsTaxInfo {
  paymentMethodsNote: string;
  taxPolicyNote: string;
}

export interface StorePackagingPromos {
  standardPackagingInfo: string;
  giftWrappingInfo: string;
  bundleInfo: string;
  freeGiftInfo: string;
}

export interface StoreBrandContent {
  brandStory: string;
  brandStoryQuote?: string;
  aboutImageUrl?: string;
  footerTagline: string;
  experienceHeading: string;
  experienceSubtitle: string;
  newsletterHeading?: string;
  newsletterSubtitle?: string;
}

export interface StorefrontCmsConfig {
  announcements: AnnouncementItem[];
  banners: PromotionalBanner[];
  hero: HeroSettings;
  businessInfo: StoreBusinessInfo;
  supportInfo?: StoreSupportInfo;
  shippingPolicy?: StoreShippingPolicy;
  returnsPolicy?: StoreReturnsPolicy;
  paymentsTaxInfo?: StorePaymentsTaxInfo;
  packagingPromos?: StorePackagingPromos;
  brandContent?: StoreBrandContent;
  socialLinks?: StoreSocialLinks;
  featuredCollections: string[];
}

export interface ProductVariation {
  label: string;
  options: (string | ProductVariationOption)[];
}

export interface ProductReview {
  id: string;
  author: string;
  rating: number;
  date: string;
  comment: string;
  variantLabel?: string;
  isSampleDemo: true;
}

export interface ProductSpecifications {
  // Books & Manga
  author?: string;
  publisher?: string;
  language?: string;
  edition?: string;
  isbn?: string;
  // Stationery
  material?: string;
  size?: string;
  pieces?: string;
  paperType?: string;
  // Jewellery
  dimensions?: string;
  // Beauty
  shade?: string;
  ingredients?: string;
  netQuantity?: string;
  expiryInfo?: string;
  // General
  origin?: string;
  care?: string;
}

export interface Product {
  id: string;
  sku?: string;
  name: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  categorySlug: string;
  subcategorySlug: string;
  brand: string;
  images: string[];
  /** Primary convenience image (images[0]) */
  image: string;
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
  rawPrice?: number;
  rawOriginalPrice?: number;
  discountType?: 'percentage' | 'fixed';
  discountStartAt?: string;
  discountEndAt?: string;
  stockQuantity: number;
  lowStockThreshold?: number;
  availabilityStatus: AvailabilityStatus;
  rawAvailabilityStatus?: AvailabilityStatus;
  colors: ProductColor[];
  variations?: ProductVariation[];
  tags: string[];
  productType: string;
  isBestseller: boolean;
  isNewArrival: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isActive?: boolean;
  isArchived?: boolean;
  collectionSlugs: string[];
  popularityScore: number;
  salesCount: number;
  specifications?: ProductSpecifications;
  importantInfo?: string;
  sampleReviews?: ProductReview[];
  createdAt: string;
  updatedAt?: string;
}

export interface Subcategory {
  id: string;
  slug: string;
  name: string;
  description?: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  bengaliTag: string;
  description: string;
  image: string;
  accentTint: 'sky' | 'gold' | 'blush' | 'lavender';
  itemCountLabel: string;
  subcategories: Subcategory[];
}

export interface CuratedCollection {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  tag: string;
  targetUrl: string;
  theme: 'sky' | 'gold' | 'blush';
}

export type SelectedVariations = Record<string, string>;

export interface CartItem {
  cartKey: string;
  productId: string;
  selectedVariations: SelectedVariations;
  quantity: number;
  addedAt: string;
}
