import React from 'react';
import { Gift, PackageCheck, Truck } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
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

      {/* Configurable Delivery Information Placeholder */}
      <section className="product-delivery-card" aria-labelledby="delivery-panel-heading">
        <h2 id="delivery-panel-heading" className="product-delivery-card__title">
          Delivery &amp; Packaging Information
        </h2>
        <div className="product-delivery-card__grid">
          <div className="product-delivery-item">
            <Truck size={18} aria-hidden="true" />
            <div>
              <strong>Bangladesh Nationwide Delivery</strong>
              <p>{SITE_CONFIG.delivery.summary} {SITE_CONFIG.delivery.dhakaNote}</p>
            </div>
          </div>
          <div className="product-delivery-item">
            <PackageCheck size={18} aria-hidden="true" />
            <div>
              <strong>Checkout Delivery Calculation</strong>
              <p>{SITE_CONFIG.delivery.feeNotice}</p>
            </div>
          </div>
          <div className="product-delivery-item">
            <Gift size={18} aria-hidden="true" />
            <div>
              <strong>Boutique Protection</strong>
              <p>{SITE_CONFIG.delivery.wrappingNote}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
