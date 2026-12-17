import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CATEGORIES } from '../data/categories';
import { CURATED_COLLECTIONS } from '../data/collections';
import { PRODUCTS } from '../data/products';
import { catalogApi } from '../services/api';
import {
  Category,
  CuratedCollection,
  Product,
  StorefrontCmsConfig,
  Subcategory,
} from '../types/catalog';

interface CatalogContextValue {
  products: Product[];
  categories: Category[];
  collections: CuratedCollection[];
  storefront: StorefrontCmsConfig | null;
  catalogSource: 'api' | 'static-fallback';
  isLoading: boolean;
  error: string | null;
  reloadCatalog: () => Promise<void>;
  getCategoryBySlug: (slug: string) => Category | undefined;
  getSubcategoryBySlug: (categorySlug: string, subcategorySlug: string) => Subcategory | undefined;
  getCollectionBySlug: (slug: string) => CuratedCollection | undefined;
  getProductBySlug: (slug: string) => Product | undefined;
  getProductById: (id: string) => Product | undefined;
}

const CatalogContext = createContext<CatalogContextValue | undefined>(undefined);

export const CatalogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<CuratedCollection[]>([]);
  const [storefront, setStorefront] = useState<StorefrontCmsConfig | null>(null);
  const [catalogSource, setCatalogSource] = useState<'api' | 'static-fallback'>('api');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [catRes, colRes, prodRes, cmsRes] = await Promise.all([
        catalogApi.getCategories(),
        catalogApi.getCollections(),
        catalogApi.getProducts(),
        catalogApi.getStorefrontConfig().catch(() => null),
      ]);
      setCategories(catRes.categories);
      setCollections(colRes.collections);
      setProducts(prodRes.products);
      if (cmsRes) setStorefront(cmsRes);
      setCatalogSource('api');
    } catch {
      // Fall back to bundled storefront catalog when running as static frontend (e.g., Vercel without API backend)
      setCategories(CATEGORIES);
      setCollections(CURATED_COLLECTIONS);
      setProducts(PRODUCTS);
      setCatalogSource('static-fallback');
      setError(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const getCategoryBySlug = useCallback(
    (slug: string) => categories.find((c) => c.slug === slug),
    [categories]
  );

  const getSubcategoryBySlug = useCallback(
    (categorySlug: string, subcategorySlug: string) => {
      const cat = categories.find((c) => c.slug === categorySlug);
      return cat?.subcategories.find((s) => s.slug === subcategorySlug);
    },
    [categories]
  );

  const getCollectionBySlug = useCallback(
    (slug: string) => collections.find((c) => c.slug === slug),
    [collections]
  );

  const getProductBySlug = useCallback(
    (slug: string) => products.find((p) => p.slug === slug),
    [products]
  );

  const getProductById = useCallback(
    (id: string) => products.find((p) => p.id === id),
    [products]
  );

  const value = useMemo(
    () => ({
      products,
      categories,
      collections,
      storefront,
      catalogSource,
      isLoading,
      error,
      reloadCatalog: loadCatalog,
      getCategoryBySlug,
      getSubcategoryBySlug,
      getCollectionBySlug,
      getProductBySlug,
      getProductById,
    }),
    [
      products,
      categories,
      collections,
      storefront,
      catalogSource,
      isLoading,
      error,
      loadCatalog,
      getCategoryBySlug,
      getSubcategoryBySlug,
      getCollectionBySlug,
      getProductBySlug,
      getProductById,
    ]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
};

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog must be used inside CatalogProvider');
  }
  return ctx;
}
