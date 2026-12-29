export type CatKind = 'sleeping' | 'cursor' | 'peeking' | 'head-pat' | 'dozing';
export type CatAlign = 'left' | 'center' | 'right';
export type CatSlot = 'footer' | 'section-divider';

export interface PageCatConfig {
  kind: CatKind;
  align: CatAlign;
  slot: CatSlot;
}

/**
 * Assigns exactly one cat animation per non-homepage route, rotating between
 * the three existing animations (sleeping, cursor-following, peeking) and
 * varying left / center / right positions across pages.
 *
 * The homepage ('/') renders all three cats directly in HomePage.tsx + Footer.tsx.
 * The peeking cat is always placed flush on a horizontal section divider line
 * (either a mid-page section boundary or the footer's top border trim).
 */
export function getPageCatConfig(pathname: string): PageCatConfig {
  const path = pathname.replace(/\/+$/, '') || '/';

  // Homepage uses Footer's sleeping cat on the right (matching reference 04).
  // Hero cursor-following cat and Featured peeking cat are rendered in HomePage.tsx.
  if (path === '/') {
    return { kind: 'sleeping', align: 'right', slot: 'footer' };
  }

  // Primary catalog & discovery pages
  if (path === '/shop') {
    return { kind: 'peeking', align: 'left', slot: 'footer' };
  }
  if (path.startsWith('/product/')) {
    return { kind: 'sleeping', align: 'left', slot: 'footer' };
  }
  if (path === '/category/stationery') {
    return { kind: 'head-pat', align: 'right', slot: 'footer' };
  }
  if (path === '/category/books-manga') {
    return { kind: 'sleeping', align: 'center', slot: 'footer' };
  }
  if (path === '/category/cute-merchandise') {
    return { kind: 'dozing', align: 'left', slot: 'section-divider' };
  }
  if (path.startsWith('/category/')) {
    return { kind: 'cursor', align: 'center', slot: 'footer' };
  }
  if (path.startsWith('/collections/')) {
    return { kind: 'sleeping', align: 'center', slot: 'footer' };
  }

  // Spotlight pages
  if (path === '/new-arrivals') {
    return { kind: 'cursor', align: 'right', slot: 'footer' };
  }
  if (path === '/bestsellers') {
    return { kind: 'peeking', align: 'right', slot: 'section-divider' };
  }
  if (path === '/trending') {
    return { kind: 'sleeping', align: 'left', slot: 'footer' };
  }
  if (path === '/featured') {
    return { kind: 'peeking', align: 'center', slot: 'footer' };
  }

  // Shopping & order flow
  if (path === '/wishlist') {
    return { kind: 'cursor', align: 'left', slot: 'footer' };
  }
  if (path === '/cart') {
    return { kind: 'sleeping', align: 'center', slot: 'footer' };
  }
  if (path === '/checkout' || path === '/checkout-preview') {
    return { kind: 'peeking', align: 'center', slot: 'footer' };
  }
  if (path.startsWith('/order-confirmation/')) {
    return { kind: 'sleeping', align: 'right', slot: 'footer' };
  }
  if (path.startsWith('/orders/')) {
    return { kind: 'cursor', align: 'right', slot: 'footer' };
  }

  // Brand & support
  if (path === '/about') {
    return { kind: 'peeking', align: 'center', slot: 'section-divider' };
  }
  if (path === '/contact') {
    return { kind: 'sleeping', align: 'right', slot: 'footer' };
  }

  // Account & auth pages
  if (path === '/account') {
    return { kind: 'cursor', align: 'left', slot: 'footer' };
  }
  if (path === '/login') {
    return { kind: 'sleeping', align: 'right', slot: 'footer' };
  }
  if (path === '/register') {
    return { kind: 'peeking', align: 'right', slot: 'footer' };
  }
  if (path === '/forgot-password') {
    return { kind: 'cursor', align: 'center', slot: 'footer' };
  }
  if (path === '/reset-password') {
    return { kind: 'peeking', align: 'left', slot: 'footer' };
  }

  // Info & policy pages (rotated per topic)
  if (path.startsWith('/info/')) {
    const topic = path.slice('/info/'.length);
    if (topic === 'faqs') return { kind: 'cursor', align: 'right', slot: 'footer' };
    if (topic === 'shipping') return { kind: 'peeking', align: 'left', slot: 'footer' };
    if (topic === 'returns') return { kind: 'sleeping', align: 'left', slot: 'footer' };
    if (topic === 'privacy') return { kind: 'cursor', align: 'center', slot: 'footer' };
    if (topic === 'terms') return { kind: 'sleeping', align: 'center', slot: 'footer' };
    return { kind: 'peeking', align: 'right', slot: 'footer' };
  }

  // NotFound / fallback
  return { kind: 'peeking', align: 'left', slot: 'footer' };
}
