import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES } from '../data/categories';
import { CURATED_COLLECTIONS } from '../data/collections';
import { PRODUCTS } from '../data/products';
import { resolveStorefrontInfo } from '../config/storeDefaults';
import {
  ApiError,
  catalogApi,
  hasConfiguredApiBaseUrl,
  resolveMediaUrl,
} from '../services/api';
import { setDynamicSeoDefaults } from '../utils/seo';
import {
  Category,
  CuratedCollection,
  Product,
  StorefrontCmsConfig,
  Subcategory,
} from '../types/catalog';

const SYNC_CHANNEL_NAME = 'projapoti-storefront-sync';
const SYNC_STORAGE_KEY = 'projapoti_storefront_updated_at';

export function broadcastStorefrontUpdate(): void {
  const stamp = String(Date.now());
  try {
    window.localStorage.setItem(SYNC_STORAGE_KEY, stamp);
  } catch {
    // ignore storage errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      ch.postMessage({ type: 'STOREFRONT_UPDATED', at: stamp });
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel errors
  }
}

function updateFaviconLinks(href: string) {
  if (typeof document === 'undefined' || !href) return;
  const rels = ['icon', 'shortcut icon', 'apple-touch-icon'];
  for (const rel of rels) {
    let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!el && rel !== 'shortcut icon') {
      el = document.createElement('link');
      el.setAttribute('rel', rel);
      document.head.appendChild(el);
    }
    if (el) {
      el.setAttribute('href', href);
    }
  }
}

interface CatalogContextValue {
  products: Product[];
  categories: Category[];
  collections: CuratedCollection[];
  storefront: StorefrontCmsConfig | null;
  catalogSource: 'api' | 'static-fallback';
  isLoading: boolean;
  error: string | null;
  reloadCatalog: () => Promise<void>;
  notifyStorefrontChanged: () => void;
  getCategoryBySlug: (slug: string) => Category | undefined;
  getSubcategoryBySlug: (categorySlug: string, subcategorySlug: string) => Subcategory | undefined;
  getCollectionBySlug: (slug: string) => CuratedCollection | undefined;
  getProductBySlug: (slug: string) => Product | undefined;
  getProductById: (id: string) => Product | undefined;
}

const CatalogContext = createContext<CatalogContextValue | undefined>(undefined);

const DEFAULT_PRODUCT_IMAGE = '/images/cat-stationery.jpg';

function normalizeProduct(raw: Product): Product {
  const images = Array.isArray(raw.images)
    ? raw.images.map((img) => resolveMediaUrl(img)).filter(Boolean)
    : [];
  const primaryImage = resolveMediaUrl(raw.image) || images[0] || DEFAULT_PRODUCT_IMAGE;
  return {
    ...raw,
    images: images.length > 0 ? images : [primaryImage],
    image: primaryImage,
    colors: Array.isArray(raw.colors) ? raw.colors : [],
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    collectionSlugs: Array.isArray(raw.collectionSlugs) ? raw.collectionSlugs : [],
  };
}

function normalizeCategory(raw: Category): Category {
  return {
    ...raw,
    image: resolveMediaUrl(raw.image, DEFAULT_PRODUCT_IMAGE),
    subcategories: Array.isArray(raw.subcategories) ? raw.subcategories : [],
  };
}

function normalizeCollection(raw: CuratedCollection): CuratedCollection {
  return {
    ...raw,
    image: resolveMediaUrl(raw.image, DEFAULT_PRODUCT_IMAGE),
  };
}

function isRetryableCatalogError(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  return err.status === 0 || err.status === 429 || err.status >= 500;
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (retries > 0 && isRetryableCatalogError(err)) {
      await new Promise((r) => window.setTimeout(r, 900));
      return withRetry(fn, retries - 1);
    }
    throw err;
  }
}

export const CatalogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<CuratedCollection[]>([]);
  const [storefront, setStorefront] = useState<StorefrontCmsConfig | null>(null);
  const [catalogSource, setCatalogSource] = useState<'api' | 'static-fallback'>('api');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastLoadedAtRef = useRef<number>(0);

  const loadCatalog = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setIsLoading(true);
    setError(null);
    try {
      const [catResult, colResult, prodResult, cmsResult] = await Promise.allSettled([
        withRetry(() => catalogApi.getCategories()),
        withRetry(() => catalogApi.getCollections()),
        withRetry(() => catalogApi.getProducts()),
        catalogApi.getStorefrontConfig(),
      ]);

      // Storefront CMS config is optional and must never block products/categories
      if (cmsResult.status === 'fulfilled' && cmsResult.value) {
        setStorefront(cmsResult.value);
      }

      if (prodResult.status === 'rejected') {
        throw prodResult.reason;
      }
      if (catResult.status === 'rejected') {
        throw catResult.reason;
      }

      const rawProducts = prodResult.value?.products;
      const rawCategories = catResult.value?.categories;
      if (!Array.isArray(rawProducts) || !Array.isArray(rawCategories)) {
        throw new ApiError(
          502,
          'Catalog API returned an unexpected response format.',
          'INVALID_CATALOG_PAYLOAD'
        );
      }

      setProducts(rawProducts.map(normalizeProduct));
      setCategories(rawCategories.map(normalizeCategory));

      if (colResult.status === 'fulfilled' && Array.isArray(colResult.value?.collections)) {
        setCollections(colResult.value.collections.map(normalizeCollection));
      } else if (colResult.status === 'rejected') {
        console.warn('[Catalog] Failed to load collections:', colResult.reason);
      }

      setCatalogSource('api');
      lastLoadedAtRef.current = Date.now();
    } catch (err) {
      // Only use bundled static catalog when no backend API URL is configured AND
      // the same-origin host explicitly has no deployed API endpoint (404 non-JSON).
      if (
        !hasConfiguredApiBaseUrl &&
        err instanceof ApiError &&
        err.code === 'API_NOT_DEPLOYED'
      ) {
        if (!opts?.silent) {
          setCategories(CATEGORIES.map(normalizeCategory));
          setCollections(CURATED_COLLECTIONS.map(normalizeCollection));
          setProducts(PRODUCTS.map(normalizeProduct));
          setCatalogSource('static-fallback');
          setError(null);
        }
      } else {
        console.error('[Catalog] Failed to load catalog from API:', err);
        if (!opts?.silent) {
          setError(
            err instanceof Error && err.message
              ? err.message
              : 'Unable to load products right now. Please try again.'
          );
        }
      }
    } finally {
      if (!opts?.silent) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Keep favicon, apple-touch-icon, and SEO defaults synced with live Admin Settings
  useEffect(() => {
    const { business } = resolveStorefrontInfo(storefront);
    const resolvedLogo = resolveMediaUrl(business.logoUrl, '/images/final_logo.png');
    updateFaviconLinks(resolvedLogo);
    setDynamicSeoDefaults({
      siteName: business.storeName || 'Projapoti',
      ogImage: storefront?.hero?.imageUrl
        ? resolveMediaUrl(storefront.hero.imageUrl, '/images/hero-illustration.jpeg')
        : '/images/hero-illustration.jpeg',
    });
  }, [storefront]);

  // Sync updates across open browser tabs (e.g., Admin tab -> open Storefront tab) and on tab refocus
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === SYNC_STORAGE_KEY) {
        void loadCatalog({ silent: true });
      }
    };
    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
        channel.onmessage = () => {
          void loadCatalog({ silent: true });
        };
      }
    } catch {
      channel = null;
    }

    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastLoadedAtRef.current > 30_000
      ) {
        void loadCatalog({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleVisibility);
      channel?.close();
    };
  }, [loadCatalog]);

  const reloadCatalog = useCallback(async () => {
    await loadCatalog();
    broadcastStorefrontUpdate();
  }, [loadCatalog]);

  const notifyStorefrontChanged = useCallback(() => {
    broadcastStorefrontUpdate();
  }, []);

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
      reloadCatalog,
      notifyStorefrontChanged,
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
      reloadCatalog,
      notifyStorefrontChanged,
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
