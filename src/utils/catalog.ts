import { LOW_STOCK_THRESHOLD } from '../data/products';
import { Category, Product, ProductColor } from '../types/catalog';

export type SortOption =
  | 'featured'
  | 'popularity'
  | 'bestselling'
  | 'newest'
  | 'price-asc'
  | 'price-desc';

export type AvailabilityFilter = 'all' | 'in_stock' | 'out_of_stock';

export type PricePresetKey = 'all' | 'under-10' | '10-20' | '20-35' | 'over-35' | 'custom';

export interface CatalogFilterCriteria {
  searchQuery?: string;
  categorySlug?: string;
  subcategorySlug?: string;
  collectionSlug?: string;
  minPrice?: number | null;
  maxPrice?: number | null;
  brand?: string;
  color?: ProductColor | 'all';
  availability?: AvailabilityFilter;
  productType?: string;
}

export interface AvailabilityDisplay {
  label: string;
  shortLabel: string;
  tone: 'success' | 'warning' | 'muted' | 'sky';
  isPurchasable: boolean;
}

export function getAvailabilityInfo(product: Product): AvailabilityDisplay {
  if (product.availabilityStatus === 'coming_soon') {
    return {
      label: 'Coming Soon',
      shortLabel: 'Coming Soon',
      tone: 'sky',
      isPurchasable: false,
    };
  }

  if (product.stockQuantity <= 0 || product.availabilityStatus === 'out_of_stock') {
    return {
      label: 'Out of Stock',
      shortLabel: 'Out of Stock',
      tone: 'muted',
      isPurchasable: false,
    };
  }

  if (product.stockQuantity <= LOW_STOCK_THRESHOLD) {
    return {
      label: `Almost Gone (${product.stockQuantity} left)`,
      shortLabel: `Only ${product.stockQuantity} left`,
      tone: 'warning',
      isPurchasable: true,
    };
  }

  return {
    label: 'In Stock',
    shortLabel: 'In Stock',
    tone: 'success',
    isPurchasable: true,
  };
}

function buildSearchableText(product: Product, categories: Category[] = []): string {
  const category = categories.find((c) => c.slug === product.categorySlug);
  const subcategory = category?.subcategories?.find((s) => s.slug === product.subcategorySlug);
  const specValues = product.specifications ? Object.values(product.specifications).filter(Boolean) : [];

  return [
    product.name ?? '',
    product.brand ?? '',
    product.shortDescription ?? '',
    product.fullDescription ?? '',
    product.productType ?? '',
    category?.name ?? '',
    subcategory?.name ?? '',
    ...(Array.isArray(product.tags) ? product.tags : []),
    ...(Array.isArray(product.colors) ? product.colors : []),
    ...specValues,
  ]
    .join(' ')
    .toLowerCase();
}

export function searchProducts(
  products: Product[],
  rawQuery: string,
  categories: Category[] = []
): Product[] {
  const normalized = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!normalized) return products;

  const tokens = normalized.split(' ');
  return products.filter((product) => {
    const haystack = buildSearchableText(product, categories);
    return tokens.every((token) => haystack.includes(token));
  });
}

export function filterProducts(
  products: Product[],
  criteria: CatalogFilterCriteria,
  categories: Category[] = []
): Product[] {
  let result = products;

  if (criteria.searchQuery?.trim()) {
    result = searchProducts(result, criteria.searchQuery, categories);
  }

  if (criteria.categorySlug && criteria.categorySlug !== 'all') {
    result = result.filter((p) => p.categorySlug === criteria.categorySlug);
  }

  if (criteria.subcategorySlug && criteria.subcategorySlug !== 'all') {
    result = result.filter((p) => p.subcategorySlug === criteria.subcategorySlug);
  }

  if (criteria.collectionSlug && criteria.collectionSlug !== 'all') {
    result = result.filter(
      (p) => Array.isArray(p.collectionSlugs) && p.collectionSlugs.includes(criteria.collectionSlug!)
    );
  }

  if (typeof criteria.minPrice === 'number' && !Number.isNaN(criteria.minPrice)) {
    result = result.filter((p) => p.price >= criteria.minPrice!);
  }

  if (typeof criteria.maxPrice === 'number' && !Number.isNaN(criteria.maxPrice)) {
    result = result.filter((p) => p.price <= criteria.maxPrice!);
  }

  if (criteria.brand && criteria.brand !== 'all') {
    result = result.filter((p) => p.brand === criteria.brand);
  }

  if (criteria.color && criteria.color !== 'all') {
    result = result.filter(
      (p) => Array.isArray(p.colors) && p.colors.includes(criteria.color as ProductColor)
    );
  }

  if (criteria.productType && criteria.productType !== 'all') {
    result = result.filter((p) => p.productType === criteria.productType);
  }

  if (criteria.availability && criteria.availability !== 'all') {
    result = result.filter((p) => {
      const info = getAvailabilityInfo(p);
      return criteria.availability === 'in_stock' ? info.isPurchasable : !info.isPurchasable;
    });
  }

  return result;
}

export function sortProducts(products: Product[], sortBy: SortOption): Product[] {
  return [...products].sort((a, b) => {
    switch (sortBy) {
      case 'featured':
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return b.popularityScore - a.popularityScore;
      case 'bestselling':
        if (a.isBestseller !== b.isBestseller) return a.isBestseller ? -1 : 1;
        return b.salesCount - a.salesCount;
      case 'newest':
        if (a.createdAt !== b.createdAt) return b.createdAt.localeCompare(a.createdAt);
        return a.isNewArrival === b.isNewArrival ? 0 : a.isNewArrival ? -1 : 1;
      case 'price-asc':
        return a.price - b.price;
      case 'price-desc':
        return b.price - a.price;
      case 'popularity':
      default:
        return b.popularityScore - a.popularityScore;
    }
  });
}

export const POPULAR_SEARCH_TERMS = [
  'Mofusand',
  'notebook',
  'blue bracelet',
  'manga',
  'washi tape',
  'stickers',
  'tea',
  'gift box',
];

export function getSearchSuggestions(
  products: Product[],
  rawQuery: string,
  categories: Category[] = []
) {
  const query = rawQuery.trim().toLowerCase();
  if (!query) {
    return {
      matchingCategories: categories.slice(0, 4),
      matchingProducts: products.filter((p) => p.isTrending || p.isFeatured).slice(0, 5),
      matchingSubcategories: [],
    };
  }

  const matchingCategories = categories.filter((c) => c.name.toLowerCase().includes(query));
  const matchingSubcategories = categories.flatMap((cat) =>
    cat.subcategories
      .filter((sub) => sub.name.toLowerCase().includes(query))
      .map((sub) => ({ category: cat, subcategory: sub }))
  ).slice(0, 5);
  const matchingProducts = searchProducts(products, query, categories).slice(0, 6);

  return { matchingCategories, matchingSubcategories, matchingProducts };
}

export function getPricePresetBounds(preset: PricePresetKey): { min?: number; max?: number } {
  switch (preset) {
    case 'under-10':
      return { max: 10 };
    case '10-20':
      return { min: 10, max: 20 };
    case '20-35':
      return { min: 20, max: 35 };
    case 'over-35':
      return { min: 36 };
    default:
      return {};
  }
}

export function detectPricePreset(minPrice: string, maxPrice: string): PricePresetKey {
  if (!minPrice && !maxPrice) return 'all';
  if (!minPrice && maxPrice === '10') return 'under-10';
  if (minPrice === '10' && maxPrice === '20') return '10-20';
  if (minPrice === '20' && maxPrice === '35') return '20-35';
  if (minPrice === '36' && !maxPrice) return 'over-35';
  return 'custom';
}
