import React from 'react';
import { ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { getAvailabilityInfo } from '../utils/catalog';
import { formatPrice } from '../utils/format';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark } from '../components/BrandLogo';
import { Button } from '../components/Button';
import {
  emitCartButterflyFlight,
  emitWishlistBurst,
  EmptyStateCat,
  getElementCenter,
} from '../components/whimsy';
import './WishlistPage.css';

export const WishlistPage: React.FC = () => {
  const { wishlistProducts, removeFromWishlist, addToCart } = useStorefrontUI();

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Wishlist' }]} />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> Saved Favorites · {wishlistProducts.length}{' '}
            {wishlistProducts.length === 1 ? 'treasure' : 'treasures'}
          </span>
          <h1 className="page-hero__title">Your Little Wishlist</h1>
          <p className="page-hero__desc">
            Keep track of the stationery, plushies, books, and gifts you love. Saved locally in
            this browser while you browse.
          </p>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          {wishlistProducts.length === 0 ? (
            <div className="wishlist-empty">
              <EmptyStateCat variant="wishlist" size={168} />
              <h2>Your little collection is waiting to begin!</h2>
              <p>
                Tap the heart icon on any product card or detail page to save treasures here for
                later.
              </p>
              <Button to="/shop" variant="primary" size="lg">
                Explore the Shop
              </Button>
            </div>
          ) : (
            <div className="wishlist-grid">
              {wishlistProducts.map((product) => {
                const availability = getAvailabilityInfo(product);
                return (
                  <article key={product.id} className="wishlist-card">
                    <Link to={`/product/${product.slug}`} className="wishlist-card__media">
                      <img
                        src={product.image}
                        alt={product.name}
                        className="wishlist-card__img"
                      />
                    </Link>

                    <div className="wishlist-card__body">
                      <div className="wishlist-card__meta">
                        <span className="wishlist-card__brand">{product.brand}</span>
                        <span
                          className={`wishlist-card__stock wishlist-card__stock--${availability.tone}`}
                        >
                          {availability.label}
                        </span>
                      </div>

                      <h2 className="wishlist-card__title">
                        <Link to={`/product/${product.slug}`}>{product.name}</Link>
                      </h2>

                      <div className="wishlist-card__pricing">
                        <span className="wishlist-card__price">{formatPrice(product.price)}</span>
                        {product.originalPrice && (
                          <span className="wishlist-card__original">
                            {formatPrice(product.originalPrice)}
                          </span>
                        )}
                      </div>

                      <div className="wishlist-card__actions">
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={!availability.isPurchasable}
                          onClick={async (e) => {
                            const origin = getElementCenter(e.currentTarget);
                            const res = await addToCart(product, 1, undefined, {
                              openDrawer: true,
                            });
                            if (res.added && origin) {
                              emitCartButterflyFlight({
                                origin,
                                palette: product.isNewArrival ? 'blush' : 'sky',
                                preferDrawer: true,
                              });
                            }
                          }}
                          className="wishlist-card__add"
                        >
                          <ShoppingBag size={14} aria-hidden="true" />
                          <span>
                            {availability.isPurchasable ? 'Add to Cart' : availability.shortLabel}
                          </span>
                        </Button>

                        <button
                          type="button"
                          className="wishlist-card__remove"
                          onClick={(e) => {
                            const origin = getElementCenter(e.currentTarget);
                            if (origin) emitWishlistBurst({ origin, added: false });
                            void removeFromWishlist(product.id);
                          }}
                          aria-label={`Remove ${product.name} from wishlist`}
                        >
                          <Trash2 size={15} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
