import React from 'react';
import { Trash2 } from 'lucide-react';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { CartItemRow } from '../components/CartItemRow';
import { CartSummary } from '../components/CartSummary';
import { EmptyStateCat } from '../components/whimsy';
import './CartPage.css';

export const CartPage: React.FC = () => {
  const {
    cartItems,
    totalCartUnits,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    clearCart,
  } = useStorefrontUI();

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Shopping Bag' }]} />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> {totalCartUnits}{' '}
            {totalCartUnits === 1 ? 'item' : 'items'} in your bag
          </span>
          <h1 className="page-hero__title">Your Shopping Bag</h1>
          <p className="page-hero__desc">
            Review your selected treasures, adjust quantities, or save items before proceeding to
            checkout.
          </p>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          {cartItems.length === 0 ? (
            <div className="cart-empty">
              <EmptyStateCat variant="cart" size={168} />
              <h2>Your shopping bag is currently empty</h2>
              <p>
                Wander through our stationery, manga, plushies, and gift collections to find
                something special.
              </p>
              <div className="cart-empty__actions">
                <Button to="/shop" variant="primary" size="lg">
                  Explore the Shop
                </Button>
                <Button to="/wishlist" variant="outline" size="lg">
                  View Wishlist
                </Button>
              </div>
            </div>
          ) : (
            <div className="cart-layout">
              <div className="cart-items-col">
                <div className="cart-items-header">
                  <h2>Items ({totalCartUnits})</h2>
                  <button type="button" className="cart-clear-btn" onClick={clearCart}>
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Clear Cart</span>
                  </button>
                </div>

                <div className="cart-items-list">
                  {cartItems.map((entry) => (
                    <CartItemRow
                      key={entry.item.cartKey}
                      entry={entry}
                      onUpdateQuantity={updateCartQuantity}
                      onRemove={removeFromCart}
                    />
                  ))}
                </div>
              </div>

              <CartSummary totalUnits={totalCartUnits} subtotal={cartSubtotal} />
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
