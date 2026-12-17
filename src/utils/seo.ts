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

const DEFAULT_OG_IMAGE = '/images/hero-illustration.jpg';
const SITE_NAME = 'Projapoti (প্রজাপতি)';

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
  const ogImage = resolveAbsoluteUrl(config.image || DEFAULT_OG_IMAGE);
  const noindex = config.noindex ?? isPrivateNoIndexPath(pathname);

  document.title = config.title;
  upsertMetaTag('name', 'description', config.description);
  upsertMetaTag('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
  upsertLinkTag('canonical', canonicalUrl);

  // Open Graph & Twitter metadata
  upsertMetaTag('property', 'og:site_name', SITE_NAME);
  upsertMetaTag('property', 'og:locale', 'en_BD');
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

const ROUTE_DEFAULT_SEO: { match: (path: string) => boolean; seo: PageSeoConfig }[] = [
  {
    match: (p) => p.startsWith('/admin'),
    seo: {
      title: 'Admin Workspace — Projapoti',
      description: 'Private administrative workspace for Projapoti store operations.',
      noindex: true,
    },
  },
  {
    match: (p) => p === '/checkout',
    seo: {
      title: 'Checkout — Projapoti',
      description: 'Complete your Projapoti delivery details and payment in BDT.',
      noindex: true,
    },
  },
  {
    match: (p) => p.startsWith('/account') || p.startsWith('/orders') || p.startsWith('/order-confirmation'),
    seo: {
      title: 'My Account — Projapoti',
      description: 'Manage your Projapoti profile, saved addresses, and orders.',
      noindex: true,
    },
  },
  {
    match: (p) => p === '/cart',
    seo: {
      title: 'Shopping Bag — Projapoti',
      description: 'Review items in your Projapoti shopping bag.',
      noindex: true,
    },
  },
  {
    match: (p) => p === '/wishlist',
    seo: {
      title: 'Wishlist — Projapoti',
      description: 'Your saved treasures on Projapoti.',
      noindex: true,
    },
  },
  {
    match: (p) => p === '/login' || p === '/register' || p === '/forgot-password' || p === '/reset-password',
    seo: {
      title: 'Account Access — Projapoti',
      description: 'Sign in or create a Projapoti customer account.',
      noindex: true,
    },
  },
];

export const RouteSeoDefaults: React.FC = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const matched = ROUTE_DEFAULT_SEO.find((r) => r.match(pathname));
    if (matched) {
      applyPageSeo({ ...matched.seo, canonicalPath: pathname });
    }
  }, [pathname]);

  return null;
};
