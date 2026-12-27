import React, { useEffect, useRef, useState } from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Product } from '../types/catalog';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { getAvailabilityInfo } from '../utils/catalog';
import { formatPrice } from '../utils/format';
import {
  emitCartButterflyFlight,
  emitWishlistBurst,
  getElementCenter,
} from './whimsy';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
  variant?: 'default' | 'editorial';
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, variant = 'default' }) => {
  const { wishlistIds, toggleWishlist, addToCart } = useStorefrontUI();
  const isWishlisted = wishlistIds.includes(product.id);
  const discount = null;
  const availability = getAvailabilityInfo(product);
  const [heartAnim, setHeartAnim] = useState<'added' | 'removed' | null>(null);
  const [addPulsing, setAddPulsing] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const scheduleReset = (cb: () => void, ms: number) => {
    const id = window.setTimeout(cb, ms);
    timersRef.current.push(id);
  };

  const handleWishlistClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const adding = !isWishlisted;
    const origin = getElementCenter(e.currentTarget);
    if (origin) {
      emitWishlistBurst({ origin, added: adding });
    }
    setHeartAnim(adding ? 'added' : 'removed');
    scheduleReset(() => setHeartAnim(null), 540);
    void toggleWishlist(product);
  };

  const handleAddToCartClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const origin = getElementCenter(e.currentTarget);
    setAddPulsing(true);
    scheduleReset(() => setAddPulsing(false), 540);

    // Option B: CartDrawer opens immediately without artificial delay
    const res = await addToCart(product, 1, undefined, { openDrawer: true });
    if (res.added && origin) {
      emitCartButterflyFlight({
        origin,
        palette: product.isNewArrival ? 'blush' : product.isFeatured ? 'gold' : 'sky',
        preferDrawer: true,
      });
    }
  };

  const primaryBadge = product.isNewArrival
    ? { label: 'New Arrival', style: 'sky' }
    : product.isFeatured
      ? { label: 'Featured', style: 'gold' }
      : null;

  return (
    <article
      className={`product-card product-card--${variant} ${
        !availability.isPurchasable ? 'product-card--unavailable' : ''
      }`}
    >
      <div className="product-card__media">
        <Link
          to={`/product/${product.slug}`}
          className="product-card__img-link"
          aria-label={`View details for ${product.name}`}
        >
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="product-card__img"
          />
        </Link>

        {/* Badges */}
        <div className="product-card__badges">
          {primaryBadge && (
            <span className={`product-card__badge product-card__badge--${primaryBadge.style}`}>
              {primaryBadge.label}
            </span>
          )}
          {discount && (
            <span className="product-card__badge product-card__badge--discount">-{discount}%</span>
          )}
        </div>

        {/* Wishlist toggle */}
        <button
          type="button"
          className={`product-card__wishlist ${isWishlisted ? 'is-active' : ''} ${
            heartAnim === 'added'
              ? 'whimsy-heart-added'
              : heartAnim === 'removed'
                ? 'whimsy-heart-removed'
                : ''
          }`}
          onClick={handleWishlistClick}
          aria-label={
            isWishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`
          }
          aria-pressed={isWishlisted}
        >
          <Heart size={17} fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="product-card__body">
        <div className="product-card__meta">
          <span className="product-card__brand">{product.brand}</span>
          <span className={`product-card__stock product-card__stock--${availability.tone}`}>
            {availability.shortLabel}
          </span>
        </div>

        <h3 className="product-card__title">
          <Link to={`/product/${product.slug}`} className="product-card__title-link">
            {product.name}
          </Link>
        </h3>
        <p className="product-card__desc">{product.shortDescription}</p>

        <div className="product-card__footer">
          <div className="product-card__pricing">
            <span className="product-card__price">{formatPrice(product.price)}</span>
          </div>

          <button
            type="button"
            className={`product-card__add-btn ${addPulsing ? 'whimsy-add-pulse' : ''}`}
            onClick={handleAddToCartClick}
            disabled={!availability.isPurchasable}
            aria-label={
              availability.isPurchasable
                ? `Add ${product.name} to bag`
                : `${product.name} is ${availability.label}`
            }
          >
            <ShoppingBag size={14} aria-hidden="true" />
            <span>
              {availability.isPurchasable
                ? 'Add to Bag'
                : product.availabilityStatus === 'coming_soon'
                  ? 'Soon'
                  : 'Sold Out'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
};
