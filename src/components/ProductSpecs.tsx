import React from 'react';
import { Gift, PackageCheck, RotateCcw, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { displayOrPlaceholder, resolveStorefrontInfo } from '../config/storeDefaults';
import { Product } from '../types/catalog';
import './ProductSpecs.css';

interface ProductSpecsProps {
  product: Product;
}

const SPEC_LABELS: { key: keyof NonNullable<Product['specifications']>; label: string }[] = [
  { key: 'author', label: 'Author' },
  { key: 'publisher', label: 'Publisher' },
  { key: 'language', label: 'Language' },
  { key: 'edition', label: 'Edition' },
  { key: 'isbn', label: 'ISBN' },
  { key: 'material', label: 'Material' },
  { key: 'size', label: 'Size' },
  { key: 'dimensions', label: 'Dimensions' },
  { key: 'pieces', label: 'Pieces / Contents' },
  { key: 'paperType', label: 'Paper Type' },
  { key: 'shade', label: 'Shade' },
  { key: 'netQuantity', label: 'Net Quantity' },
  { key: 'ingredients', label: 'Ingredients' },
  { key: 'expiryInfo', label: 'Shelf Life' },
  { key: 'origin', label: 'Origin' },
  { key: 'care', label: 'Care Instructions' },
];

export const ProductSpecs: React.FC<ProductSpecsProps> = ({ product }) => {
  const { storefront } = useCatalog();
  const { business, shipping, returns, packaging } = resolveStorefrontInfo(storefront);
  const specs = product.specifications ?? {};
  const visibleSpecs = SPEC_LABELS.filter(({ key }) => Boolean(specs[key]));

  return (
    <div className="product-details-tabs">
      {/* Description & Specs Grid */}
      <div className="product-info-panels">
        <section className="product-info-panel" aria-labelledby="desc-panel-heading">
          <h2 id="desc-panel-heading" className="product-info-panel__title">
            About This Treasure
          </h2>
          <p className="product-info-panel__text">{product.fullDescription}</p>
          {product.importantInfo && (
            <div className="product-info-panel__notice">
              <strong>Important Note:</strong> {product.importantInfo}
            </div>
          )}
        </section>

        {visibleSpecs.length > 0 && (
          <section className="product-info-panel" aria-labelledby="specs-panel-heading">
            <h2 id="specs-panel-heading" className="product-info-panel__title">
              Specifications
            </h2>
            <dl className="product-specs-table">
              <div className="product-specs-table__row">
                <dt>Brand</dt>
                <dd>{product.brand}</dd>
              </div>
              {visibleSpecs.map(({ key, label }) => (
                <div key={key} className="product-specs-table__row">
                  <dt>{label}</dt>
                  <dd>{specs[key]}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>

      {/* Centralized Admin-Synced Delivery, Returns & Packaging Card */}
      <section className="product-delivery-card" aria-labelledby="delivery-panel-heading">
        <h2 id="delivery-panel-heading" className="product-delivery-card__title">
          Delivery, Returns &amp; Packaging Information
        </h2>
        <div className="product-delivery-card__grid">
          <div className="product-delivery-item">
            <Truck size={18} aria-hidden="true" />
            <div>
              <strong>Processed in {business.businessAddress}</strong>
              <p>
                Destinations: {displayOrPlaceholder(shipping.destinations)} · Processing:{' '}
                {displayOrPlaceholder(shipping.processingTime)}
              </p>
              <p>
                Estimated delivery: {displayOrPlaceholder(shipping.estimatedDeliveryWindow)} ·{' '}
                <Link to="/info/shipping" style={{ textDecoration: 'underline' }}>
                  Shipping Policy
                </Link>
              </p>
            </div>
          </div>
          <div className="product-delivery-item">
            <PackageCheck size={18} aria-hidden="true" />
            <div>
              <strong>Fees &amp; Tracking</strong>
              <p>
                {displayOrPlaceholder(shipping.shippingFeesSummary, 'Calculated at checkout.')}{' '}
                {shipping.freeShippingThreshold ? `Free shipping: ${shipping.freeShippingThreshold}. ` : ''}
                {shipping.trackingInfo ? `Tracking: ${shipping.trackingInfo}` : ''}
              </p>
            </div>
          </div>
          <div className="product-delivery-item">
            <RotateCcw size={18} aria-hidden="true" />
            <div>
              <strong>Returns &amp; Refunds</strong>
              <p>
                Window: {displayOrPlaceholder(returns.returnWindow)} ·{' '}
                <Link to="/info/returns" style={{ textDecoration: 'underline' }}>
                  Return Policy
                </Link>
              </p>
            </div>
          </div>
          <div className="product-delivery-item">
            <Gift size={18} aria-hidden="true" />
            <div>
              <strong>Packaging &amp; Gifting</strong>
              <p>
                {displayOrPlaceholder(
                  packaging.standardPackagingInfo,
                  'Details configured in Admin Settings.'
                )}{' '}
                {packaging.giftWrappingInfo ? `Gift wrap: ${packaging.giftWrappingInfo}` : ''}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
