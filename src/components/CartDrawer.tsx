import React, { useEffect, useState } from 'react';
import { ArrowRight, ShoppingBag, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { resolveStorefrontInfo } from '../config/storeDefaults';
import { useCatalog } from '../context/CatalogContext';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { formatSelectedVariations } from '../utils/cart';
import { formatPrice } from '../utils/format';
import { Button } from './Button';
import { QuantitySelector } from './QuantitySelector';
import { EmptyStateCat, usePulseOnChange, WHIMSY_EVENTS } from './whimsy';
import './CartDrawer.css';

export const CartDrawer: React.FC = () => {
  const { storefront } = useCatalog();
  const { shipping } = resolveStorefrontInfo(storefront);
  const {
    isCartDrawerOpen,
    closeCartDrawer,
    cartItems,
    totalCartUnits,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
  } = useStorefrontUI();
  const [bagLanded, setBagLanded] = useState(false);
  const isCountPopping = usePulseOnChange(totalCartUnits, { onlyIncrease: true });

  useEffect(() => {
    if (!isCartDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCartDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCartDrawerOpen, closeCartDrawer]);

  useEffect(() => {
    let timer: number | null = null;
    const onLanded = () => {
      setBagLanded(false);
      window.requestAnimationFrame(() => {
        setBagLanded(true);
        if (timer !== null) window.clearTimeout(timer);
        timer = window.setTimeout(() => setBagLanded(false), 620);
      });
    };
    window.addEventListener(WHIMSY_EVENTS.cartLanded, onLanded);
    return () => {
      window.removeEventListener(WHIMSY_EVENTS.cartLanded, onLanded);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  if (!isCartDrawerOpen) return null;

  return (
    <div
      className="cart-drawer-backdrop"
      onClick={closeCartDrawer}
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag drawer"
    >
      <aside className="cart-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="cart-drawer__header">
          <div className="cart-drawer__title-group">
            <span
              className={bagLanded ? 'whimsy-bag-pop' : undefined}
              data-cart-drawer-bag
              style={{ display: 'inline-flex' }}
            >
              <ShoppingBag size={20} aria-hidden="true" />
            </span>
            <h2 className="cart-drawer__title">
              Shopping Bag (
              <span
                className={bagLanded || isCountPopping ? 'whimsy-badge-pop' : undefined}
                style={{ display: 'inline-block' }}
              >
                {totalCartUnits}
              </span>
              )
            </h2>
          </div>
          <button
            type="button"
            className="cart-drawer__close"
            onClick={closeCartDrawer}
            aria-label="Close shopping bag"
          >
            <X size={18} />
          </button>
        </div>

        <div className="cart-drawer__body">
          {cartItems.length === 0 ? (
            <div className="cart-drawer__empty">
              <EmptyStateCat variant="cart" size={146} />
              <h3>Your little shopping bag is empty</h3>
              <p>
                Discover Japanese stationery, books, manga, cozy collectibles, and curated gifts to add
                here.
              </p>
              <Button to="/shop" variant="primary" onClick={closeCartDrawer}>
                Explore the Shop
              </Button>
            </div>
          ) : (
            <ul className="cart-drawer__list">
              {cartItems.map(({ item, product, lineSubtotal, maxStock }) => {
                const variationText = formatSelectedVariations(item.selectedVariations);
                return (
                  <li key={item.cartKey} className="cart-drawer__item">
                    <Link
                      to={`/product/${product.slug}`}
                      onClick={closeCartDrawer}
                      className="cart-drawer__thumb-link"
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        className="cart-drawer__thumb"
                      />
                    </Link>

                    <div className="cart-drawer__info">
                      <Link
                        to={`/product/${product.slug}`}
                        onClick={closeCartDrawer}
                        className="cart-drawer__name"
                      >
                        {product.name}
                      </Link>
                      {variationText && (
                        <span className="cart-drawer__variant">{variationText}</span>
                      )}
                      <div className="cart-drawer__controls">
                        <QuantitySelector
                          compact
                          value={item.quantity}
                          max={maxStock}
                          onChange={(qty) => updateCartQuantity(item.cartKey, qty)}
                          label={`Quantity for ${product.name}`}
                        />
                        <span className="cart-drawer__price">{formatPrice(lineSubtotal)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="cart-drawer__remove"
                      onClick={() => removeFromCart(item.cartKey)}
                      aria-label={`Remove ${product.name} from bag`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="cart-drawer__footer">
            <div className="cart-drawer__subtotal">
              <span>Subtotal</span>
              <strong>{formatPrice(cartSubtotal)}</strong>
            </div>
            <p className="cart-drawer__delivery-note">
              {shipping.shippingFeesSummary || SITE_CONFIG.delivery.feeNotice}
            </p>
            <div className="cart-drawer__actions">
              <Button to="/cart" variant="primary" fullWidth onClick={closeCartDrawer}>
                <span>View Full Cart</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
              <Button to="/shop" variant="outline" fullWidth onClick={closeCartDrawer}>
                Continue Shopping
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
