import React from 'react';
import { useCatalog } from '../context/CatalogContext';
import { usePageSeo } from '../utils/seo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { CatalogExplorer } from '../components/CatalogExplorer';
import { CatalogStatusState } from '../components/CatalogStatusState';
import { ButterflyMark, useBrandIdentity } from '../components/BrandLogo';
import {
  FloatingButterfly,
  SparklePoint,
  TwinklingSparkles,
} from '../components/whimsy';
import './Pages.css';

const SHOP_HERO_SPARKLES: SparklePoint[] = [
  { top: '22%', right: '10%', size: 13, duration: 4.4, delay: -1.4, desktopOnly: true },
  { bottom: '22%', right: '4%', size: 11, duration: 5.5, delay: -3.2, alt: true, desktopOnly: true },
];

export const ShopPage: React.FC = () => {
  const { products, isLoading, error, reloadCatalog } = useCatalog();
  const { storeName } = useBrandIdentity();

  usePageSeo({
    title: `Shop All Treasures — ${storeName}`,
    description:
      'Browse Japanese stationery, manga & books, Mofusand collectibles, jewellery, K-beauty, teas, and curated gift sets in USD.',
    canonicalPath: '/shop',
  });

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <TwinklingSparkles points={SHOP_HERO_SPARKLES} />
        <div className="page-hero__whimsy-accent whimsy-desktop-only">
          <FloatingButterfly
            size={28}
            palette="blush"
            mode="perched"
            duration={5.2}
            wingDuration={3.0}
            tilt={10}
            interactive
            ariaLabel="Tap to flutter the butterfly"
          />
        </div>
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Shop All' }]} />
          <div className="page-hero__header">
            <div>
              <span className="page-hero__eyebrow">
                <ButterflyMark size={18} /> {products.length} Curated Treasures
              </span>
              <h1 className="page-hero__title">Explore Our Little Treasures.</h1>
              <p className="page-hero__desc">
                Browse our catalog of Japanese stationery, beloved manga &amp; books, Mofusand
                plushies, dainty jewellery, teas, and curated gift sets.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section page-body">
        {isLoading || error ? (
          <CatalogStatusState isLoading={isLoading} error={error} onRetry={reloadCatalog} />
        ) : (
          <div className="container">
            <CatalogExplorer products={products} defaultSort="featured" />
          </div>
        )}
      </section>
    </div>
  );
};
