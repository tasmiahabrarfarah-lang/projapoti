// Optional Google Analytics 4 & Search Console integration.
// Activated only when VITE_GA_MEASUREMENT_ID / VITE_GSC_VERIFICATION are provided.

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim() || '';
const GSC_TOKEN = import.meta.env.VITE_GSC_VERIFICATION?.trim() || '';

let analyticsInitialized = false;
const trackedPurchases = new Set<string>();
const trackedViews = new Map<string, number>();

export function isAnalyticsConfigured(): boolean {
  return Boolean(GA_ID);
}

export function initAnalyticsAndVerification() {
  if (typeof document === 'undefined') return;

  if (GSC_TOKEN && !document.querySelector('meta[name="google-site-verification"]')) {
    const meta = document.createElement('meta');
    meta.name = 'google-site-verification';
    meta.content = GSC_TOKEN;
    document.head.appendChild(meta);
  }

  if (!GA_ID || analyticsInitialized) return;
  analyticsInitialized = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { send_page_view: false });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
}

function sendGaEvent(name: string, params: Record<string, unknown>) {
  if (!GA_ID || typeof window === 'undefined' || typeof window.gtag !== 'function') return;
  window.gtag('event', name, params);
}

export function trackPageView(path: string, title?: string) {
  if (path.startsWith('/admin')) return;
  sendGaEvent('page_view', {
    page_path: path,
    page_title: title || document.title,
  });
}

export function trackViewItem(item: {
  id: string;
  name: string;
  category: string;
  price: number;
}) {
  const now = Date.now();
  const prev = trackedViews.get(item.id) || 0;
  if (now - prev < 5000) return;
  trackedViews.set(item.id, now);

  sendGaEvent('view_item', {
    currency: 'BDT',
    value: item.price,
    items: [
      {
        item_id: item.id,
        item_name: item.name,
        item_category: item.category,
        price: item.price,
      },
    ],
  });
}

export function trackSearch(searchTerm: string) {
  const clean = searchTerm.trim();
  if (!clean) return;
  sendGaEvent('search', { search_term: clean });
}

export function trackAddToCart(item: {
  id: string;
  name: string;
  price: number;
  quantity: number;
}) {
  sendGaEvent('add_to_cart', {
    currency: 'BDT',
    value: item.price * item.quantity,
    items: [
      {
        item_id: item.id,
        item_name: item.name,
        price: item.price,
        quantity: item.quantity,
      },
    ],
  });
}

export function trackAddToWishlist(item: { id: string; name: string; price: number }) {
  sendGaEvent('add_to_wishlist', {
    currency: 'BDT',
    value: item.price,
    items: [{ item_id: item.id, item_name: item.name, price: item.price }],
  });
}

export function trackBeginCheckout(value: number, itemCount: number) {
  sendGaEvent('begin_checkout', {
    currency: 'BDT',
    value,
    item_count: itemCount,
  });
}

export function trackPurchase(order: {
  orderNumber: string;
  finalTotal: number;
  deliveryCharge: number;
}) {
  if (trackedPurchases.has(order.orderNumber)) return;
  trackedPurchases.add(order.orderNumber);

  sendGaEvent('purchase', {
    transaction_id: order.orderNumber,
    currency: 'BDT',
    value: order.finalTotal,
    shipping: order.deliveryCharge,
  });
}
