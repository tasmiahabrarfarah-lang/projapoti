import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  accountApi,
  authApi,
  CustomerProfile,
  customerStoreApi,
  ServerCartItem,
  ServerWishlistItem,
} from '../services/api';
import { CartItem, Product, SelectedVariations } from '../types/catalog';
import { getAvailabilityInfo } from '../utils/catalog';
import {
  buildCartKey,
  calculateCartTotals,
  getDefaultVariationsForProduct,
  HydratedCartItem,
  hydrateCartItems,
  sanitizeStoredCart,
  sanitizeStoredIds,
} from '../utils/cart';
import { readStorageJSON, STORAGE_KEYS, writeStorageJSON } from '../utils/storage';
import { trackAddToCart, trackAddToWishlist } from '../utils/analytics';
import { useCatalog } from './CatalogContext';
import { resolveStorefrontInfo } from '../config/storeDefaults';

const MAX_RECENTLY_VIEWED = 8;

interface ToastState {
  id: number;
  message: string;
}

interface AddToCartResult {
  added: boolean;
  reason?: 'unavailable' | 'stock_limit';
}

interface StorefrontUIContextValue {
  // Authentication & Customer Account
  customer: CustomerProfile | null;
  isAuthLoading: boolean;
  isAuthenticated: boolean;
  registerAccount: (payload: {
    fullName: string;
    email: string;
    password: string;
    confirmPassword: string;
    phone?: string;
    acceptedTerms: boolean;
  }) => Promise<CustomerProfile>;
  loginAccount: (payload: {
    email: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<CustomerProfile>;
  logoutAccount: () => Promise<void>;
  updateAccountProfile: (payload: {
    fullName: string;
    phone?: string;
    profileImage?: string;
  }) => Promise<CustomerProfile>;

  // Wishlist (DB-backed when authenticated, localStorage when guest)
  wishlistIds: string[];
  wishlistProducts: Product[];
  toggleWishlist: (product: Product) => Promise<void>;
  removeFromWishlist: (productId: string) => Promise<void>;

  // Shopping Cart (DB-backed when authenticated, localStorage when guest)
  cartItems: HydratedCartItem[];
  totalCartUnits: number;
  cartSubtotal: number;
  addToCart: (
    product: Product,
    quantity?: number,
    selectedVariations?: SelectedVariations,
    options?: { openDrawer?: boolean }
  ) => Promise<AddToCartResult>;
  updateCartQuantity: (
    cartKey: string,
    nextQuantity: number,
    nextVariations?: SelectedVariations
  ) => Promise<void>;
  removeFromCart: (cartKey: string) => Promise<void>;
  clearCart: () => Promise<void>;
  resetCartStateAfterOrder: () => void;

  // Recently Viewed
  recentlyViewedIds: string[];
  recentlyViewedProducts: Product[];
  recordProductView: (productId: string) => void;

  // Drawers & Overlays
  isCartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;

  // Toast
  toast: ToastState | null;
  showToast: (message: string) => void;
}

const StorefrontUIContext = createContext<StorefrontUIContextValue | undefined>(undefined);

function mapServerCart(serverCart: ServerCartItem[]): CartItem[] {
  return serverCart.map((c) => ({
    cartKey: c.cartKey,
    productId: c.productId,
    selectedVariations: c.selectedVariations || {},
    quantity: c.quantity,
    addedAt: c.addedAt,
  }));
}

function mapServerWishlist(serverWishlist: ServerWishlistItem[]): string[] {
  return Array.from(new Set(serverWishlist.map((w) => w.productId)));
}

export const StorefrontUIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { products, storefront } = useCatalog();

  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [guestWishlistIds, setGuestWishlistIds] = useState<string[]>(() =>
    readStorageJSON<string[]>(STORAGE_KEYS.wishlist, [])
  );
  const [guestCartItems, setGuestCartItems] = useState<CartItem[]>(() =>
    readStorageJSON<CartItem[]>(STORAGE_KEYS.cart, [])
  );

  const [dbWishlistIds, setDbWishlistIds] = useState<string[]>([]);
  const [dbCartItems, setDbCartItems] = useState<CartItem[]>([]);

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    readStorageJSON<string[]>(STORAGE_KEYS.recentlyViewed, []).slice(0, MAX_RECENTLY_VIEWED)
  );

  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string) => {
    const id = Date.now();
    setToast({ id, message });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3200);
  }, []);

  // Sanitize guest storage once DB catalog finishes loading
  useEffect(() => {
    if (products.length === 0) return;
    setGuestWishlistIds((prev) => sanitizeStoredIds(prev, products));
    setGuestCartItems((prev) => sanitizeStoredCart(prev, products));
    setRecentlyViewedIds((prev) => sanitizeStoredIds(prev, products).slice(0, MAX_RECENTLY_VIEWED));
  }, [products]);

  // Persist guest lists in localStorage
  useEffect(() => {
    writeStorageJSON(STORAGE_KEYS.wishlist, guestWishlistIds);
  }, [guestWishlistIds]);

  useEffect(() => {
    writeStorageJSON(STORAGE_KEYS.cart, guestCartItems);
  }, [guestCartItems]);

  useEffect(() => {
    writeStorageJSON(STORAGE_KEYS.recentlyViewed, recentlyViewedIds);
  }, [recentlyViewedIds]);

  // Restore session from backend HTTP-only cookie on app boot
  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const { customer: currentCustomer } = await authApi.me();
        if (!active) return;
        setCustomer(currentCustomer);
        if (currentCustomer) {
          const [wishRes, cartRes] = await Promise.all([
            customerStoreApi.getWishlist(),
            customerStoreApi.getCart(),
          ]);
          if (!active) return;
          setDbWishlistIds(mapServerWishlist(wishRes.wishlist));
          setDbCartItems(mapServerCart(cartRes.cart));
        }
      } catch {
        // Unauthenticated or server unreachable -> remain in guest mode cleanly
      } finally {
        if (active) setIsAuthLoading(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const activeWishlistIds = customer ? dbWishlistIds : guestWishlistIds;
  const activeRawCartItems = customer ? dbCartItems : guestCartItems;

  const hydratedCart = useMemo(
    () => hydrateCartItems(activeRawCartItems, products),
    [activeRawCartItems, products]
  );
  const { totalUnits: totalCartUnits, subtotal: cartSubtotal } = useMemo(
    () => calculateCartTotals(hydratedCart),
    [hydratedCart]
  );

  const wishlistProducts = useMemo(
    () =>
      activeWishlistIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [activeWishlistIds, products]
  );

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [recentlyViewedIds, products]
  );

  const registerAccount = useCallback(
    async (payload: {
      fullName: string;
      email: string;
      password: string;
      confirmPassword: string;
      phone?: string;
      acceptedTerms: boolean;
    }) => {
      const res = await authApi.register({
        ...payload,
        guestCart: guestCartItems.map((i) => ({
          productId: i.productId,
          selectedVariations: i.selectedVariations,
          quantity: i.quantity,
        })),
        guestWishlistIds,
      });
      setCustomer(res.customer);
      setDbWishlistIds(mapServerWishlist(res.wishlist));
      setDbCartItems(mapServerCart(res.cart));
      setGuestCartItems([]);
      setGuestWishlistIds([]);
      const { business } = resolveStorefrontInfo(storefront);
      showToast(`Welcome to ${business.storeName || 'Projapoti'}, ${res.customer.fullName}!`);
      return res.customer;
    },
    [guestCartItems, guestWishlistIds, showToast, storefront]
  );

  const loginAccount = useCallback(
    async (payload: { email: string; password: string; rememberMe: boolean }) => {
      const res = await authApi.login({
        ...payload,
        guestCart: guestCartItems.map((i) => ({
          productId: i.productId,
          selectedVariations: i.selectedVariations,
          quantity: i.quantity,
        })),
        guestWishlistIds,
      });
      setCustomer(res.customer);
      setDbWishlistIds(mapServerWishlist(res.wishlist));
      setDbCartItems(mapServerCart(res.cart));
      setGuestCartItems([]);
      setGuestWishlistIds([]);
      showToast(`Welcome back, ${res.customer.fullName}!`);
      return res.customer;
    },
    [guestCartItems, guestWishlistIds, showToast]
  );

  const logoutAccount = useCallback(async () => {
    await authApi.logout();
    setCustomer(null);
    setDbCartItems([]);
    setDbWishlistIds([]);
    showToast('You have been logged out securely.');
  }, [showToast]);

  const updateAccountProfile = useCallback(
    async (payload: { fullName: string; phone?: string; profileImage?: string }) => {
      const res = await accountApi.updateProfile(payload);
      setCustomer(res.customer);
      showToast('Profile information updated.');
      return res.customer;
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    async (product: Product) => {
      if (customer) {
        const exists = dbWishlistIds.includes(product.id);
        try {
          const res = exists
            ? await customerStoreApi.removeWishlistItem(product.id)
            : await customerStoreApi.addWishlistItem(product.id);
          setDbWishlistIds(mapServerWishlist(res.wishlist));
          showToast(
            exists
              ? 'One little treasure removed from your wishlist.'
              : 'Saved to your wishlist!'
          );
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to update wishlist.');
        }
        return;
      }

      setGuestWishlistIds((prev) => {
        const exists = prev.includes(product.id);
        if (exists) {
          showToast('One little treasure removed from your wishlist.');
          return prev.filter((id) => id !== product.id);
        }
        trackAddToWishlist({ id: product.id, name: product.name, price: product.price });
        showToast('Saved to your wishlist!');
        return [product.id, ...prev];
      });
    },
    [customer, dbWishlistIds, showToast]
  );

  const removeFromWishlist = useCallback(
    async (productId: string) => {
      if (customer) {
        try {
          const res = await customerStoreApi.removeWishlistItem(productId);
          setDbWishlistIds(mapServerWishlist(res.wishlist));
          showToast('One little treasure removed from your wishlist.');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to remove wishlist item.');
        }
        return;
      }

      setGuestWishlistIds((prev) => prev.filter((id) => id !== productId));
      showToast('One little treasure removed from your wishlist.');
    },
    [customer, showToast]
  );

  const addToCart = useCallback(
    async (
      product: Product,
      quantity = 1,
      selectedVariations?: SelectedVariations,
      options?: { openDrawer?: boolean }
    ): Promise<AddToCartResult> => {
      const availability = getAvailabilityInfo(product);
      if (!availability.isPurchasable || product.stockQuantity <= 0) {
        showToast(`"${product.name}" is currently ${availability.label.toLowerCase()}.`);
        return { added: false, reason: 'unavailable' };
      }

      const resolvedVariations =
        selectedVariations && Object.keys(selectedVariations).length > 0
          ? selectedVariations
          : getDefaultVariationsForProduct(product);

      const requestedQty = Math.max(1, Math.floor(quantity));

      if (customer) {
        try {
          const res = await customerStoreApi.addCartItem({
            productId: product.id,
            quantity: requestedQty,
            selectedVariations: resolvedVariations,
          });
          setDbCartItems(mapServerCart(res.cart));
          trackAddToCart({
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: requestedQty,
          });
          showToast('Added to your little shopping bag!');
          if (options?.openDrawer) {
            setIsSearchOpen(false);
            setIsCartDrawerOpen(true);
          }
          return { added: true };
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to add item to bag.');
          return { added: false, reason: 'stock_limit' };
        }
      }

      const cartKey = buildCartKey(product.id, resolvedVariations);
      const existing = guestCartItems.find((item) => item.cartKey === cartKey);
      const currentQtyInCart = existing ? existing.quantity : 0;

      const otherVariationUnits = guestCartItems
        .filter((item) => item.productId === product.id && item.cartKey !== cartKey)
        .reduce((sum, item) => sum + item.quantity, 0);

      const maxAllowedForKey = Math.max(0, product.stockQuantity - otherVariationUnits);
      if (currentQtyInCart + requestedQty > maxAllowedForKey && currentQtyInCart >= maxAllowedForKey) {
        showToast(`Maximum available stock (${product.stockQuantity}) is already in your bag.`);
        return { added: false, reason: 'stock_limit' };
      }

      const nextQty = Math.min(maxAllowedForKey, currentQtyInCart + requestedQty);
      if (nextQty <= currentQtyInCart) {
        showToast(`Only ${product.stockQuantity} available in stock.`);
        return { added: false, reason: 'stock_limit' };
      }

      setGuestCartItems((prev) => {
        const match = prev.find((item) => item.cartKey === cartKey);
        if (match) {
          return prev.map((item) =>
            item.cartKey === cartKey ? { ...item, quantity: nextQty } : item
          );
        }
        return [
          ...prev,
          {
            cartKey,
            productId: product.id,
            selectedVariations: resolvedVariations,
            quantity: nextQty,
            addedAt: new Date().toISOString(),
          },
        ];
      });

      showToast(
        nextQty < currentQtyInCart + requestedQty
          ? `Added up to available stock (${product.stockQuantity}) to your shopping bag.`
          : 'Added to your little shopping bag!'
      );
      trackAddToCart({
        id: product.id,
        name: product.name,
        price: product.price,
        quantity: nextQty - currentQtyInCart,
      });

      if (options?.openDrawer) {
        setIsSearchOpen(false);
        setIsCartDrawerOpen(true);
      }

      return { added: true };
    },
    [customer, guestCartItems, showToast]
  );

  const updateCartQuantity = useCallback(
    async (cartKey: string, nextQuantity: number, nextVariations?: SelectedVariations) => {
      const target = activeRawCartItems.find((item) => item.cartKey === cartKey);
      if (!target) return;
      const product = products.find((p) => p.id === target.productId);
      if (!product) return;

      if (customer) {
        try {
          const res = await customerStoreApi.updateCartItem({
            productId: target.productId,
            selectedVariations: target.selectedVariations,
            quantity: nextQuantity,
            nextVariations,
          });
          setDbCartItems(mapServerCart(res.cart));
          showToast(nextVariations ? 'Cart variation updated.' : 'Quantity updated.');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to update cart item.');
        }
        return;
      }

      const resolvedNextVars = nextVariations ?? target.selectedVariations;
      const nextKey = buildCartKey(target.productId, resolvedNextVars);

      const otherUnits = guestCartItems
        .filter((item) => item.productId === product.id && item.cartKey !== cartKey && item.cartKey !== nextKey)
        .reduce((sum, item) => sum + item.quantity, 0);

      const maxAllowed = Math.max(1, product.stockQuantity - otherUnits);
      const mergeExisting = nextKey !== cartKey ? guestCartItems.find((i) => i.cartKey === nextKey) : undefined;
      const desired = Math.floor(nextQuantity) + (mergeExisting ? mergeExisting.quantity : 0);
      const safeQty = Math.max(1, Math.min(desired, maxAllowed));

      if (desired > maxAllowed) {
        showToast(`Only ${product.stockQuantity} available in stock.`);
      } else {
        showToast(nextVariations ? 'Cart variation updated.' : 'Quantity updated.');
      }

      setGuestCartItems((prev) => {
        const withoutOld = prev.filter((item) => item.cartKey !== cartKey && item.cartKey !== nextKey);
        return [
          {
            cartKey: nextKey,
            productId: target.productId,
            selectedVariations: resolvedNextVars,
            quantity: safeQty,
            addedAt: target.addedAt,
          },
          ...withoutOld,
        ];
      });
    },
    [activeRawCartItems, customer, guestCartItems, products, showToast]
  );

  const removeFromCart = useCallback(
    async (cartKey: string) => {
      const target = activeRawCartItems.find((item) => item.cartKey === cartKey);
      if (!target) return;

      if (customer) {
        try {
          const res = await customerStoreApi.removeCartItem({
            productId: target.productId,
            selectedVariations: target.selectedVariations,
          });
          setDbCartItems(mapServerCart(res.cart));
          showToast('One little treasure removed from your bag.');
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Unable to remove item.');
        }
        return;
      }

      setGuestCartItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
      showToast('One little treasure removed from your bag.');
    },
    [activeRawCartItems, customer, showToast]
  );

  const clearCart = useCallback(async () => {
    if (customer) {
      try {
        await customerStoreApi.clearCart();
        setDbCartItems([]);
        showToast('Shopping bag cleared.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Unable to clear bag.');
      }
      return;
    }

    setGuestCartItems([]);
    showToast('Shopping bag cleared.');
  }, [customer, showToast]);

  const resetCartStateAfterOrder = useCallback(() => {
    if (customer) {
      setDbCartItems([]);
    } else {
      setGuestCartItems([]);
    }
  }, [customer]);

  const recordProductView = useCallback((productId: string) => {
    setRecentlyViewedIds((prev) => {
      const filtered = prev.filter((id) => id !== productId);
      return [productId, ...filtered].slice(0, MAX_RECENTLY_VIEWED);
    });
  }, []);

  const openCartDrawer = useCallback(() => {
    setIsSearchOpen(false);
    setIsCartDrawerOpen(true);
  }, []);

  const closeCartDrawer = useCallback(() => setIsCartDrawerOpen(false), []);

  const openSearch = useCallback(() => {
    setIsCartDrawerOpen(false);
    setIsSearchOpen(true);
  }, []);

  const closeSearch = useCallback(() => setIsSearchOpen(false), []);

  const value = useMemo(
    () => ({
      customer,
      isAuthLoading,
      isAuthenticated: Boolean(customer),
      registerAccount,
      loginAccount,
      logoutAccount,
      updateAccountProfile,
      wishlistIds: activeWishlistIds,
      wishlistProducts,
      toggleWishlist,
      removeFromWishlist,
      cartItems: hydratedCart,
      totalCartUnits,
      cartSubtotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      resetCartStateAfterOrder,
      recentlyViewedIds,
      recentlyViewedProducts,
      recordProductView,
      isCartDrawerOpen,
      openCartDrawer,
      closeCartDrawer,
      isSearchOpen,
      openSearch,
      closeSearch,
      toast,
      showToast,
    }),
    [
      customer,
      isAuthLoading,
      registerAccount,
      loginAccount,
      logoutAccount,
      updateAccountProfile,
      activeWishlistIds,
      wishlistProducts,
      toggleWishlist,
      removeFromWishlist,
      hydratedCart,
      totalCartUnits,
      cartSubtotal,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      resetCartStateAfterOrder,
      recentlyViewedIds,
      recentlyViewedProducts,
      recordProductView,
      isCartDrawerOpen,
      openCartDrawer,
      closeCartDrawer,
      isSearchOpen,
      openSearch,
      closeSearch,
      toast,
      showToast,
    ]
  );

  return <StorefrontUIContext.Provider value={value}>{children}</StorefrontUIContext.Provider>;
};

export function useStorefrontUI(): StorefrontUIContextValue {
  const ctx = useContext(StorefrontUIContext);
  if (!ctx) {
    throw new Error('useStorefrontUI must be used inside StorefrontUIProvider');
  }
  return ctx;
}
