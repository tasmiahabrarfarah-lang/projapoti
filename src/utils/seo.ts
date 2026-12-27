import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export interface PageSeoConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  image?: string;
  type?: 'website' | 'product';
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

let dynamicOgImage = '/images/hero-illustration.jpeg';
let dynamicSiteName = 'Projapoti';

export function setDynamicSeoDefaults(defaults: { siteName?: string; ogImage?: string }) {
  if (defaults.siteName && defaults.siteName.trim()) {
    dynamicSiteName = defaults.siteName.trim();
  }
  if (defaults.ogImage && defaults.ogImage.trim()) {
    dynamicOgImage = defaults.ogImage.trim();
  }
}

export function getDynamicSiteName(): string {
  return dynamicSiteName;
}

function upsertMetaTag(attrName: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLinkTag(rel: string, href: string) {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function isPrivateNoIndexPath(pathname: string): boolean {
  return (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/account') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/orders') ||
    pathname.startsWith('/order-confirmation') ||
    pathname === '/cart' ||
    pathname === '/wishlist' ||
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password'
  );
}

export function resolveAbsoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://projapoti.example.com';
  return `${origin}${pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`}`;
}

export function applyPageSeo(config: PageSeoConfig) {
  if (typeof document === 'undefined') return;
  const pathname = config.canonicalPath ?? window.location.pathname;
  const canonicalUrl = resolveAbsoluteUrl(pathname);
  const ogImage = resolveAbsoluteUrl(config.image || dynamicOgImage);
  const noindex = config.noindex ?? isPrivateNoIndexPath(pathname);

  document.title = config.title;
  upsertMetaTag('name', 'description', config.description);
  upsertMetaTag('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
  upsertLinkTag('canonical', canonicalUrl);

  // Open Graph & Twitter metadata
  upsertMetaTag('property', 'og:site_name', dynamicSiteName);
  upsertMetaTag('property', 'og:locale', 'en_US');
  upsertMetaTag('property', 'og:type', config.type === 'product' ? 'product' : 'website');
  upsertMetaTag('property', 'og:title', config.title);
  upsertMetaTag('property', 'og:description', config.description);
  upsertMetaTag('property', 'og:url', canonicalUrl);
  upsertMetaTag('property', 'og:image', ogImage);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', config.title);
  upsertMetaTag('name', 'twitter:description', config.description);
  upsertMetaTag('name', 'twitter:image', ogImage);

  // Structured JSON-LD
  const scriptId = 'projapoti-ld-json';
  const existingScript = document.getElementById(scriptId);
  if (config.jsonLd) {
    const scriptEl =
      existingScript ||
      Object.assign(document.createElement('script'), {
        id: scriptId,
        type: 'application/ld+json',
      });
    scriptEl.textContent = JSON.stringify(config.jsonLd);
    if (!existingScript) {
      document.head.appendChild(scriptEl);
    }
  } else if (existingScript) {
    existingScript.remove();
  }
}

export function usePageSeo(config: PageSeoConfig | null) {
  const { pathname } = useLocation();
  const serializedLd = config?.jsonLd ? JSON.stringify(config.jsonLd) : '';

  useEffect(() => {
    if (!config) return;
    applyPageSeo({
      ...config,
      canonicalPath: config.canonicalPath ?? pathname,
    });
  }, [
    pathname,
    config?.title,
    config?.description,
    config?.canonicalPath,
    config?.image,
    config?.type,
    config?.noindex,
    serializedLd,
  ]);
}

function getRouteDefaultSeo(pathname: string): PageSeoConfig | null {
  const site = dynamicSiteName;
  if (pathname.startsWith('/admin')) {
    return {
      title: `Admin Workspace — ${site}`,
      description: `Private administrative workspace for ${site} store operations.`,
      noindex: true,
    };
  }
  if (pathname === '/checkout') {
    return {
      title: `Checkout — ${site}`,
      description: `Complete your ${site} delivery details and payment in USD.`,
      noindex: true,
    };
  }
  if (
    pathname.startsWith('/account') ||
    pathname.startsWith('/orders') ||
    pathname.startsWith('/order-confirmation')
  ) {
    return {
      title: `My Account — ${site}`,
      description: `Manage your ${site} profile, saved addresses, and orders.`,
      noindex: true,
    };
  }
  if (pathname === '/cart') {
    return {
      title: `Shopping Bag — ${site}`,
      description: `Review items in your ${site} shopping bag.`,
      noindex: true,
    };
  }
  if (pathname === '/wishlist') {
    return {
      title: `Wishlist — ${site}`,
      description: `Your saved treasures on ${site}.`,
      noindex: true,
    };
  }
  if (
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password'
  ) {
    return {
      title: `Account Access — ${site}`,
      description: `Sign in or create a ${site} customer account.`,
      noindex: true,
    };
  }
  return null;
}

export const RouteSeoDefaults: React.FC<{ siteName?: string }> = ({ siteName }) => {
  const { pathname } = useLocation();

  useEffect(() => {
    if (siteName && siteName.trim()) {
      dynamicSiteName = siteName.trim();
    }
    const matched = getRouteDefaultSeo(pathname);
    if (matched) {
      applyPageSeo({ ...matched, canonicalPath: pathname });
    }
  }, [pathname, siteName]);

  return null;
};
