const STORAGE_KEYS = {
  cart: 'projapoti_cart_v1',
  wishlist: 'projapoti_wishlist_v1',
  recentlyViewed: 'projapoti_recently_viewed_v1',
} as const;

function isStorageAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function readStorageJSON<T>(key: string, fallback: T): T {
  if (!isStorageAvailable()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorageJSON<T>(key: string, value: T): void {
  if (!isStorageAvailable()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private-mode errors gracefully
  }
}

export { STORAGE_KEYS };
