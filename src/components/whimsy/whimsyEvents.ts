import type { ButterflyPalette } from './FloatingButterfly';

export const WHIMSY_EVENTS = {
  cartFlight: 'projapoti:whimsy-cart-flight',
  cartLanded: 'projapoti:whimsy-cart-landed',
  wishlistBurst: 'projapoti:whimsy-wishlist-burst',
  sparkleBurst: 'projapoti:whimsy-sparkle-burst',
} as const;

export interface WhimsyPoint {
  x: number;
  y: number;
}

export interface CartFlightDetail {
  origin: WhimsyPoint;
  palette?: ButterflyPalette;
  preferDrawer?: boolean;
}

export interface WishlistBurstDetail {
  origin: WhimsyPoint;
  added: boolean;
}

export interface SparkleBurstDetail {
  origin: WhimsyPoint;
  count?: number;
}

/**
 * Returns the viewport center of a DOM element for flying/burst origins.
 */
export function getElementCenter(el: Element | null | undefined): WhimsyPoint | null {
  if (!el || typeof el.getBoundingClientRect !== 'function') return null;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  };
}

function dispatchWhimsy<T>(eventName: string, detail: T) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<T>(eventName, { detail }));
}

export function emitCartButterflyFlight(detail: CartFlightDetail) {
  dispatchWhimsy(WHIMSY_EVENTS.cartFlight, detail);
}

export function emitCartBagLanded() {
  dispatchWhimsy(WHIMSY_EVENTS.cartLanded, undefined);
}

export function emitWishlistBurst(detail: WishlistBurstDetail) {
  dispatchWhimsy(WHIMSY_EVENTS.wishlistBurst, detail);
}

export function emitSparkleBurst(detail: SparkleBurstDetail) {
  dispatchWhimsy(WHIMSY_EVENTS.sparkleBurst, detail);
}
