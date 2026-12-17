import React from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Product } from '../types/catalog';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { getAvailabilityInfo } from '../utils/catalog';
import { formatPrice, getDiscountPercentage } from '../utils/format';
import './ProductCard.css';

interface ProductCardProps {
  product: Product;
  variant?: 'default' | 'editorial';
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, variant = 'default' }) => {
  const { wishlistIds, toggleWishlist, addToCart } = useStorefrontUI();
  const isWishlisted = wishlistIds.includes(product.id);
  const discount = getDiscountPercentage(
    product.price,
    product.originalPrice,
    product.discountPercentage
  );
  const availability = getAvailabilityInfo(product);

  const primaryBadge = product.isBestseller
    ? { label: 'Bestseller', style: 'gold' }
    : product.isNewArrival
      ? { label: 'New Arrival', style: 'sky' }
      : product.isTrending
        ? { label: 'Trending', style: 'blush' }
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
          className={`product-card__wishlist ${isWishlisted ? 'is-active' : ''}`}
          onClick={() => toggleWishlist(product)}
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
            {product.originalPrice && (
              <span className="product-card__original">{formatPrice(product.originalPrice)}</span>
            )}
          </div>

          <button
            type="button"
            className="product-card__add-btn"
            onClick={() => addToCart(product, 1, undefined, { openDrawer: true })}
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
