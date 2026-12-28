import React from 'react';
import { Link } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { Product } from '../types/catalog';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { CatalogExplorer } from '../components/CatalogExplorer';
import { CatalogStatusState } from '../components/CatalogStatusState';
import { ButterflyMark, useBrandIdentity } from '../components/BrandLogo';
import { SortOption } from '../utils/catalog';
import { getPageCatConfig, PeekingCat, SparklePoint, TwinklingSparkles } from '../components/whimsy';
import './Pages.css';

const SPOTLIGHT_HERO_SPARKLES: SparklePoint[] = [
  { top: '20%', right: '8%', size: 13, duration: 4.6, delay: -0.8, desktopOnly: true },
  { bottom: '24%', right: '4%', size: 11, duration: 5.4, delay: -2.7, alt: true, desktopOnly: true },
];

export type SpotlightMode = 'new-arrivals' | 'bestsellers' | 'trending' | 'featured';

function getSpotlightMeta(storeName: string): Record<
  SpotlightMode,
  {
    title: string;
    eyebrow: string;
    description: string;
    defaultSort: SortOption;
    predicate: (p: Product) => boolean;
  }
> {
  return {
    'new-arrivals': {
      title: 'New Arrivals',
      eyebrow: `Just Landed at ${storeName}`,
      description:
        'Freshly unpacked notebooks, pastel gel pens, collectibles, and curated gifts added to our shelves.',
      defaultSort: 'newest',
      predicate: (p) => p.isNewArrival,
    },
    bestsellers: {
      title: 'Bestsellers',
      eyebrow: 'Community Favorites',
      description: 'Most-loved stationery, plushies, manga, and keepsakes from our catalog.',
      defaultSort: 'bestselling',
      predicate: (p) => p.isBestseller,
    },
    trending: {
      title: 'Trending Now',
      eyebrow: 'Sparking Joy This Week',
      description:
        'Treasures catching everyone’s eye right now — from Mofusand companions to butterfly-pea teas and stationery.',
      defaultSort: 'popularity',
      predicate: (p) => p.isTrending,
    },
    featured: {
      title: 'Featured Treasures',
      eyebrow: 'Curator’s Picks',
      description: `Handpicked showcase pieces representing the heart of ${storeName}’s sky-blue and champagne-gold world.`,
      defaultSort: 'featured',
      predicate: (p) => p.isFeatured,
    },
  };
}

interface SpotlightPageProps {
  mode: SpotlightMode;
}

export const SpotlightPage: React.FC<SpotlightPageProps> = ({ mode }) => {
  const { products, isLoading, error, reloadCatalog } = useCatalog();
  const { storeName } = useBrandIdentity();
  const pageCat = getPageCatConfig(`/${mode}`);
  const meta = getSpotlightMeta(storeName)[mode];
  const spotlightProducts = products.filter(meta.predicate);

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <TwinklingSparkles points={SPOTLIGHT_HERO_SPARKLES} />
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              { label: 'Shop', to: '/shop' },
              { label: meta.title },
            ]}
          />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> {meta.eyebrow} · {spotlightProducts.length}{' '}
            {spotlightProducts.length === 1 ? 'item' : 'items'}
          </span>
          <h1 className="page-hero__title">{meta.title}</h1>
          <p className="page-hero__desc">{meta.description}</p>

          <div className="spotlight-tabs" aria-label="Spotlight sections">
            {(
              [
                { key: 'new-arrivals', label: 'New Arrivals', to: '/new-arrivals' },
                { key: 'bestsellers', label: 'Bestsellers', to: '/bestsellers' },
                { key: 'trending', label: 'Trending', to: '/trending' },
                { key: 'featured', label: 'Featured', to: '/featured' },
              ] as const
            ).map((tab) => (
              <Link
                key={tab.key}
                to={tab.to}
                className={`spotlight-tab ${tab.key === mode ? 'is-active' : ''}`}
              >
                {tab.label}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section page-body section-with-divider-cat">
        {pageCat.slot === 'section-divider' && pageCat.kind === 'peeking' && (
          <div className={`page-cat-divider-perch page-cat-divider-perch--${pageCat.align}`} aria-hidden="true">
            <PeekingCat size={220} className="cat-scaled cat-scaled--peeking" />
          </div>
        )}
        {isLoading || error ? (
          <CatalogStatusState isLoading={isLoading} error={error} onRetry={reloadCatalog} />
        ) : (
          <div className="container">
            <CatalogExplorer
              key={mode}
              products={spotlightProducts}
              defaultSort={meta.defaultSort}
              hideCategoryQuickLinks
              emptyTitle={`No matching ${meta.title.toLowerCase()} items`}
              emptyMessage="Try adjusting your filters or explore another spotlight aisle above."
            />
          </div>
        )}
      </section>
    </div>
  );
};
