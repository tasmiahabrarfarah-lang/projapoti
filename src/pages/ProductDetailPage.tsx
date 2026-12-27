import React, { useEffect, useRef, useState } from 'react';
import { Heart, ShoppingBag, Sparkles, Truck, Zap } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { displayOrPlaceholder, resolveStorefrontInfo } from '../config/storeDefaults';
import { SelectedVariations } from '../types/catalog';
import { getAvailabilityInfo } from '../utils/catalog';
import { trackViewItem } from '../utils/analytics';
import { formatPrice, getDiscountPercentage } from '../utils/format';
import { resolveAbsoluteUrl, usePageSeo } from '../utils/seo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { CatalogStatusState } from '../components/CatalogStatusState';
import { ProductGallery } from '../components/ProductGallery';
import { ProductRecommendations } from '../components/ProductRecommendations';
import { ProductReviews } from '../components/ProductReviews';
import { ProductSpecs } from '../components/ProductSpecs';
import { QuantitySelector } from '../components/QuantitySelector';
import { RecentlyViewedSection } from '../components/RecentlyViewedSection';
import { VariationSelector } from '../components/VariationSelector';
import {
  emitCartButterflyFlight,
  emitWishlistBurst,
  getElementCenter,
} from '../components/whimsy';
import './ProductDetailPage.css';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const {
    getProductBySlug,
    getCategoryBySlug,
    getSubcategoryBySlug,
    storefront,
    isLoading,
    error,
    reloadCatalog,
  } = useCatalog();
  const { business, shipping, returns } = resolveStorefrontInfo(storefront);
  const product = slug ? getProductBySlug(slug) : undefined;

  const {
    wishlistIds,
    toggleWishlist,
    addToCart,
    recordProductView,
  } = useStorefrontUI();

  const [selectedVariations, setSelectedVariations] = useState<SelectedVariations>({});
  const [missingVariations, setMissingVariations] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [qtyNotice, setQtyNotice] = useState<string | null>(null);
  const [heartAnim, setHeartAnim] = useState<'added' | 'removed' | null>(null);
  const [addPulsing, setAddPulsing] = useState(false);
  const whimsyTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      whimsyTimersRef.current.forEach((id) => window.clearTimeout(id));
      whimsyTimersRef.current = [];
    };
  }, []);

  const scheduleWhimsyReset = (cb: () => void, ms: number) => {
    const id = window.setTimeout(cb, ms);
    whimsyTimersRef.current.push(id);
  };

  const categoryObj = product ? getCategoryBySlug(product.categorySlug) : undefined;
  const availabilitySchemaUrl =
    product && product.availabilityStatus === 'out_of_stock'
      ? 'https://schema.org/OutOfStock'
      : product && product.availabilityStatus === 'coming_soon'
        ? 'https://schema.org/PreOrder'
        : 'https://schema.org/InStock';

  usePageSeo(
    product
      ? {
          title: `${product.name} — ${business.storeName || 'Projapoti'}`,
          description: product.shortDescription || product.fullDescription.slice(0, 155),
          canonicalPath: `/product/${product.slug}`,
          image: product.image,
          type: 'product',
          jsonLd: [
            {
              '@context': 'https://schema.org',
              '@type': 'Product',
              name: product.name,
              sku: product.sku || product.id,
              description: product.shortDescription || product.fullDescription,
              image: product.images.map((img) => resolveAbsoluteUrl(img)),
              brand: {
                '@type': 'Brand',
                name: product.brand,
              },
              category: categoryObj?.name || product.categorySlug,
              offers: {
                '@type': 'Offer',
                url: resolveAbsoluteUrl(`/product/${product.slug}`),
                priceCurrency: 'USD',
                price: product.price,
                availability: availabilitySchemaUrl,
                itemCondition: 'https://schema.org/NewCondition',
              },
            },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: 'Home',
                  item: resolveAbsoluteUrl('/'),
                },
                ...(categoryObj
                  ? [
                      {
                        '@type': 'ListItem',
                        position: 2,
                        name: categoryObj.name,
                        item: resolveAbsoluteUrl(`/category/${categoryObj.slug}`),
                      },
                    ]
                  : []),
                {
                  '@type': 'ListItem',
                  position: categoryObj ? 3 : 2,
                  name: product.name,
                  item: resolveAbsoluteUrl(`/product/${product.slug}`),
                },
              ],
            },
          ],
        }
      : null
  );

  // Reset state & record recently viewed when product changes
  useEffect(() => {
    if (!product) return;
    recordProductView(product.id);
    trackViewItem({
      id: product.id,
      name: product.name,
      category: product.categorySlug,
      price: product.price,
    });
    setQuantity(1);
    setMissingVariations([]);
    setQtyNotice(null);

    // Auto-select any variation group that only has 1 available option
    const autoSelected: SelectedVariations = {};
    for (const group of product.variations ?? []) {
      const availableOpts = group.options.filter((opt) =>
        typeof opt === 'string' ? true : opt.available !== false
      );
      if (availableOpts.length === 1) {
        const only = availableOpts[0];
        autoSelected[group.label] = typeof only === 'string' ? only : only.value;
      }
    }
    setSelectedVariations(autoSelected);
  }, [product?.id, recordProductView]);

  if (isLoading || error) {
    return (
      <div className="product-page">
        <CatalogStatusState isLoading={isLoading} error={error} onRetry={reloadCatalog} />
      </div>
    );
  }

  if (!product) {
    return (
      <section className="section">
        <div className="container">
          <div className="not-found-card">
            <ButterflyMark size={46} />
            <h1>Treasure Not Found</h1>
            <p>
              We couldn&apos;t find that product in our catalog. Let&apos;s help you discover
              something else lovely.
            </p>
            <Button to="/shop" variant="primary">
              Browse the Shop
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const category = getCategoryBySlug(product.categorySlug);
  const subcategory = getSubcategoryBySlug(product.categorySlug, product.subcategorySlug);
  const availability = getAvailabilityInfo(product);
  const isWishlisted = wishlistIds.includes(product.id);
  const discount = getDiscountPercentage(
    product.price,
    product.originalPrice,
    product.discountPercentage
  );

  const validateSelections = (): boolean => {
    const requiredGroups = product.variations ?? [];
    const missing = requiredGroups
      .filter((group) => !selectedVariations[group.label])
      .map((group) => group.label);

    if (missing.length > 0) {
      setMissingVariations(missing);
      return false;
    }
    setMissingVariations([]);
    return true;
  };

  const handleSelectVariation = (label: string, value: string) => {
    setSelectedVariations((prev) => ({ ...prev, [label]: value }));
    setMissingVariations((prev) => prev.filter((item) => item !== label));
  };

  const handleQuantityChange = (nextQty: number) => {
    if (nextQty > product.stockQuantity) {
      setQtyNotice(`Only ${product.stockQuantity} unit(s) currently available in stock.`);
      setQuantity(product.stockQuantity);
      return;
    }
    setQtyNotice(null);
    setQuantity(Math.max(1, nextQty));
  };

  const handleAddToCart = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!availability.isPurchasable) return;
    if (!validateSelections()) return;
    const origin = getElementCenter(e.currentTarget);
    setAddPulsing(true);
    scheduleWhimsyReset(() => setAddPulsing(false), 540);

    // Option B: CartDrawer opens immediately without artificial delay
    const res = await addToCart(product, quantity, selectedVariations, { openDrawer: true });
    if (res.added && origin) {
      emitCartButterflyFlight({
        origin,
        palette: product.isNewArrival ? 'blush' : product.isFeatured ? 'gold' : 'sky',
        preferDrawer: true,
      });
    }
  };

  const handleWishlistClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const adding = !isWishlisted;
    const origin = getElementCenter(e.currentTarget);
    if (origin) {
      emitWishlistBurst({ origin, added: adding });
    }
    setHeartAnim(adding ? 'added' : 'removed');
    scheduleWhimsyReset(() => setHeartAnim(null), 540);
    void toggleWishlist(product);
  };

  const handleBuyNow = async () => {
    if (!availability.isPurchasable) return;
    if (!validateSelections()) return;
    const res = await addToCart(product, quantity, selectedVariations, { openDrawer: false });
    if (res.added) {
      navigate('/cart');
    }
  };

  const breadcrumbItems = [
    { label: 'Home', to: '/' },
    ...(category ? [{ label: category.name, to: `/category/${category.slug}` }] : []),
    ...(category && subcategory
      ? [{ label: subcategory.name, to: `/category/${category.slug}?sub=${subcategory.slug}` }]
      : []),
    { label: product.name },
  ];

  return (
    <div className="product-page">
      <div className="container product-page__container">
        <Breadcrumbs items={breadcrumbItems} />

        {/* Main Hero Split */}
        <div className="product-main">
          <div className="product-main__gallery">
            <ProductGallery key={product.id} images={product.images} productName={product.name} />
          </div>

          <div className="product-main__info">
            <div className="product-main__top-meta">
              <span className="product-main__brand">{product.brand}</span>
              {category && (
                <Link to={`/category/${category.slug}`} className="product-main__category-link">
                  {category.name}
                  {subcategory ? ` · ${subcategory.name}` : ''}
                </Link>
              )}
            </div>

            <h1 className="product-main__title">{product.name}</h1>

            <div className="product-main__status-row">
              <span className={`product-main__stock product-main__stock--${availability.tone}`}>
                {availability.label}
              </span>

              {product.isNewArrival && (
                <span className="product-main__pill product-main__pill--sky">
                  <Sparkles size={12} aria-hidden="true" /> New Arrival
                </span>
              )}
              {product.isFeatured && (
                <span className="product-main__pill product-main__pill--gold">Featured</span>
              )}
            </div>

            {/* Pricing */}
            <div className="product-main__pricing">
              <span className="product-main__price">{formatPrice(product.price)}</span>
              {product.originalPrice && (
                <span className="product-main__original">{formatPrice(product.originalPrice)}</span>
              )}
              {discount && <span className="product-main__discount">Save {discount}%</span>}
            </div>

            <p className="product-main__short-desc">{product.shortDescription}</p>

            {/* Variations */}
            {product.variations && product.variations.length > 0 && (
              <VariationSelector
                variations={product.variations}
                selected={selectedVariations}
                missingLabels={missingVariations}
                onSelect={handleSelectVariation}
              />
            )}

            {/* Quantity & Actions */}
            <div className="product-main__purchase-box">
              {availability.isPurchasable && (
                <div className="product-main__qty-row">
                  <span className="product-main__qty-label">Quantity:</span>
                  <QuantitySelector
                    value={quantity}
                    max={product.stockQuantity}
                    onChange={handleQuantityChange}
                    label="Select product quantity"
                  />
                  <span className="product-main__stock-hint">
                    {product.stockQuantity} available
                  </span>
                </div>
              )}

              {qtyNotice && (
                <p className="product-main__qty-notice" role="status">
                  {qtyNotice}
                </p>
              )}

              <div className="product-main__cta-row">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={handleAddToCart}
                  disabled={!availability.isPurchasable}
                  className={`product-main__add-btn ${addPulsing ? 'whimsy-add-pulse' : ''}`}
                >
                  <ShoppingBag size={18} aria-hidden="true" />
                  <span>
                    {availability.isPurchasable ? 'Add to Cart' : availability.label}
                  </span>
                </Button>

                <Button
                  variant="gold"
                  size="lg"
                  onClick={handleBuyNow}
                  disabled={!availability.isPurchasable}
                  className="product-main__buy-btn"
                >
                  <Zap size={17} aria-hidden="true" />
                  <span>Buy Now</span>
                </Button>

                <button
                  type="button"
                  className={`product-main__wishlist-btn ${isWishlisted ? 'is-active' : ''} ${
                    heartAnim === 'added'
                      ? 'whimsy-heart-added'
                      : heartAnim === 'removed'
                        ? 'whimsy-heart-removed'
                        : ''
                  }`}
                  onClick={handleWishlistClick}
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  aria-pressed={isWishlisted}
                >
                  <Heart size={20} fill={isWishlisted ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>

            {/* Compact Admin-Synced Delivery & Shipping Card right under Add to Bag */}
            <div
              className="product-info-panel"
              style={{ marginTop: '0.5rem', background: 'var(--color-sky-50)' }}
              aria-label="Delivery and shipping summary"
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.45rem' }}>
                <Truck size={16} color="var(--color-sky-600)" aria-hidden="true" />
                <strong style={{ fontSize: '0.8rem', letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--color-sky-700)' }}>
                  Delivery &amp; Shipping
                </strong>
              </div>
              <p style={{ fontSize: '0.82rem', lineHeight: 1.55, color: 'var(--color-slate-700)' }}>
                <strong>Processed from:</strong> {business.businessAddress}
                <br />
                <strong>Processing time:</strong> {displayOrPlaceholder(shipping.processingTime)}
                <br />
                <strong>Estimated delivery:</strong> {displayOrPlaceholder(shipping.estimatedDeliveryWindow)}
                <br />
                <strong>Tracking:</strong> {displayOrPlaceholder(shipping.trackingInfo)}
                <br />
                <strong>Returns:</strong> {displayOrPlaceholder(returns.returnWindow)}
              </p>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-sky-600)' }}>
                <Link to="/info/shipping" style={{ textDecoration: 'underline' }}>
                  Shipping Policy
                </Link>
                <Link to="/info/returns" style={{ textDecoration: 'underline' }}>
                  Return Policy
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Specifications, Description & Delivery */}
        <div className="product-section-spacer">
          <ProductSpecs product={product} />
        </div>

        {/* Sample Demonstration Reviews */}
        <div className="product-section-spacer">
          <ProductReviews product={product} />
        </div>

        {/* Related & Complementary Products */}
        <div className="product-section-spacer">
          <ProductRecommendations currentProduct={product} />
        </div>

        {/* Recently Viewed */}
        <div className="product-section-spacer">
          <RecentlyViewedSection excludeProductId={product.id} compact />
        </div>
      </div>

      {/* Mobile Sticky Purchase Bar */}
      <div className="product-mobile-sticky" aria-label="Quick purchase bar">
        <div className="product-mobile-sticky__price">
          <span>{formatPrice(product.price)}</span>
          <small>{availability.shortLabel}</small>
        </div>
        <Button
          variant="primary"
          size="md"
          onClick={handleAddToCart}
          disabled={!availability.isPurchasable}
          className={`product-mobile-sticky__btn ${addPulsing ? 'whimsy-add-pulse' : ''}`}
        >
          <ShoppingBag size={16} aria-hidden="true" />
          <span>{availability.isPurchasable ? 'Add to Cart' : availability.shortLabel}</span>
        </Button>
      </div>
    </div>
  );
};
