import React from 'react';
import { useCatalog } from '../context/CatalogContext';
import { usePageSeo } from '../utils/seo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { CatalogExplorer } from '../components/CatalogExplorer';
import { CatalogStatusState } from '../components/CatalogStatusState';
import { ButterflyMark, useBrandIdentity } from '../components/BrandLogo';
import './Pages.css';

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
