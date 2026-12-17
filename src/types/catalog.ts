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
  stockQuantity: number;
  availabilityStatus: AvailabilityStatus;
  colors: ProductColor[];
  variations?: ProductVariation[];
  tags: string[];
  productType: string;
  isBestseller: boolean;
  isNewArrival: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  collectionSlugs: string[];
  popularityScore: number;
  salesCount: number;
  specifications?: ProductSpecifications;
  importantInfo?: string;
  sampleReviews?: ProductReview[];
  createdAt: string;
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
