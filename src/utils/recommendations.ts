import { Product } from '../types/catalog';
import { getAvailabilityInfo } from './catalog';

export function getRelatedProducts(
  currentProduct: Product,
  allProducts: Product[],
  limit = 4
): Product[] {
  const candidates = allProducts.filter((p) => p.id !== currentProduct.id);

  const scored = candidates.map((candidate) => {
    let score = 0;
    if (candidate.categorySlug === currentProduct.categorySlug) score += 5;
    if (candidate.subcategorySlug === currentProduct.subcategorySlug) score += 4;
    const sharedTags = candidate.tags.filter((t) => currentProduct.tags.includes(t)).length;
    score += sharedTags * 2;
    if (getAvailabilityInfo(candidate).isPurchasable) score += 1;
    return { product: candidate, score };
  });

  return scored
    .sort((a, b) => b.score - a.score || b.product.popularityScore - a.product.popularityScore)
    .slice(0, limit)
    .map((entry) => entry.product);
}

const COMPLEMENTARY_CATEGORIES: Record<string, string[]> = {
  stationery: ['gifts-collections', 'books-manga', 'cute-merchandise'],
  'books-manga': ['stationery', 'tea-lifestyle', 'anime-kpop'],
  'cute-merchandise': ['stationery', 'accessories-jewellery', 'gifts-collections'],
  'anime-kpop': ['books-manga', 'cute-merchandise', 'stationery'],
  'accessories-jewellery': ['beauty-selfcare', 'cute-merchandise', 'gifts-collections'],
  'beauty-selfcare': ['accessories-jewellery', 'tea-lifestyle', 'gifts-collections'],
  'tea-lifestyle': ['books-manga', 'cute-merchandise', 'stationery'],
  'gifts-collections': ['stationery', 'tea-lifestyle', 'cute-merchandise'],
};

export function getComplementaryProducts(
  currentProduct: Product,
  allProducts: Product[],
  excludeIds: string[] = [],
  limit = 4
): Product[] {
  const excluded = new Set([currentProduct.id, ...excludeIds]);
  const pairedCategories = COMPLEMENTARY_CATEGORIES[currentProduct.categorySlug] ?? [];

  const candidates = allProducts.filter((p) => !excluded.has(p.id));

  const scored = candidates.map((candidate) => {
    let score = 0;
    const sharedCollections = candidate.collectionSlugs.filter((col) =>
      currentProduct.collectionSlugs.includes(col)
    ).length;
    score += sharedCollections * 4;

    if (pairedCategories.includes(candidate.categorySlug)) {
      score += 3;
    }

    if (candidate.categorySlug !== currentProduct.categorySlug) {
      score += 2;
    }

    if (getAvailabilityInfo(candidate).isPurchasable) {
      score += 1;
    }

    return { product: candidate, score };
  });

  return scored
    .sort((a, b) => b.score - a.score || b.product.popularityScore - a.product.popularityScore)
    .slice(0, limit)
    .map((entry) => entry.product);
}
