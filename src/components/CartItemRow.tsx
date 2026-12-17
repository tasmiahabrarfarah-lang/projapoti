import React from 'react';
import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SelectedVariations } from '../types/catalog';
import {
  formatSelectedVariations,
  HydratedCartItem,
  normalizeOption,
} from '../utils/cart';
import { formatPrice } from '../utils/format';
import { QuantitySelector } from './QuantitySelector';
import './CartComponents.css';

interface CartItemRowProps {
  entry: HydratedCartItem;
  onUpdateQuantity: (
    cartKey: string,
    nextQty: number,
    nextVariations?: SelectedVariations
  ) => void;
  onRemove: (cartKey: string) => void;
}

export const CartItemRow: React.FC<CartItemRowProps> = ({
  entry,
  onUpdateQuantity,
  onRemove,
}) => {
  const { item, product, lineSubtotal, maxStock } = entry;
  const variationText = formatSelectedVariations(item.selectedVariations);

  return (
    <article className="cart-row">
      <Link to={`/product/${product.slug}`} className="cart-row__media">
        <img src={product.image} alt={product.name} className="cart-row__img" />
      </Link>

      <div className="cart-row__details">
        <div className="cart-row__head">
          <div>
            <span className="cart-row__brand">{product.brand}</span>
            <h2 className="cart-row__title">
              <Link to={`/product/${product.slug}`}>{product.name}</Link>
            </h2>
            {variationText && <p className="cart-row__variant">{variationText}</p>}
          </div>
          <button
            type="button"
            className="cart-row__remove"
            onClick={() => onRemove(item.cartKey)}
            aria-label={`Remove ${product.name} from cart`}
          >
            <Trash2 size={16} />
            <span>Remove</span>
          </button>
        </div>

        {/* Inline variation changer when product supports multiple options */}
        {product.variations && product.variations.length > 0 && (
          <div className="cart-row__variations-edit">
            {product.variations.map((group) => {
              const availableOptions = group.options
                .map(normalizeOption)
                .filter((opt) => opt.available !== false);
              if (availableOptions.length <= 1) return null;
              const currentVal =
                item.selectedVariations[group.label] || availableOptions[0]?.value || '';

              return (
                <label key={group.label} className="cart-row__var-field">
                  <span>{group.label}:</span>
                  <select
                    value={currentVal}
                    onChange={(e) =>
                      onUpdateQuantity(item.cartKey, item.quantity, {
                        ...item.selectedVariations,
                        [group.label]: e.target.value,
                      })
                    }
                  >
                    {availableOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.value}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
        )}

        <div className="cart-row__bottom">
          <div className="cart-row__unit">
            <span>Unit Price:</span>
            <strong>{formatPrice(product.price)}</strong>
            {product.originalPrice && (
              <span className="cart-row__original">{formatPrice(product.originalPrice)}</span>
            )}
          </div>

          <div className="cart-row__qty-wrap">
            <QuantitySelector
              value={item.quantity}
              max={maxStock}
              onChange={(qty) => onUpdateQuantity(item.cartKey, qty)}
              label={`Quantity for ${product.name}`}
            />
            {item.quantity >= maxStock && (
              <span className="cart-row__stock-note">Max stock ({maxStock})</span>
            )}
          </div>

          <div className="cart-row__subtotal">
            <span>Subtotal</span>
            <strong>{formatPrice(lineSubtotal)}</strong>
          </div>
        </div>
      </div>
    </article>
  );
};
