import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { resolveAbsoluteUrl, usePageSeo } from '../utils/seo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import { CatalogExplorer } from '../components/CatalogExplorer';
import { CatalogStatusState } from '../components/CatalogStatusState';
import { ButterflyMark, useBrandIdentity } from '../components/BrandLogo';
import { SparklePoint, TwinklingSparkles } from '../components/whimsy';
import './Pages.css';

const COLLECTION_SPARKLES: SparklePoint[] = [
  { top: '14px', right: '4%', size: 12, duration: 4.8, delay: -1.5, desktopOnly: true },
  { bottom: '18px', left: '3%', size: 11, duration: 5.6, delay: -3.1, alt: true, desktopOnly: true },
];

export const CollectionPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { products, collections, getCollectionBySlug, isLoading, error, reloadCatalog } =
    useCatalog();
  const { storeName } = useBrandIdentity();
  const collection = slug ? getCollectionBySlug(slug) : undefined;

  usePageSeo(
    collection
      ? {
          title: `${collection.title} — ${storeName}`,
          description: collection.description,
          canonicalPath: `/collections/${collection.slug}`,
          image: collection.image,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: collection.title,
            description: collection.description,
            url: resolveAbsoluteUrl(`/collections/${collection.slug}`),
          },
        }
      : null
  );

  if (isLoading || error) {
    return (
      <div className="page-container">
        <CatalogStatusState isLoading={isLoading} error={error} onRetry={reloadCatalog} />
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="page-container">
        <section className="section">
          <div className="container">
            <div className="not-found-card">
              <ButterflyMark size={44} />
              <h1>Collection Not Found</h1>
              <p>
                That curated edit isn&apos;t available right now. Explore our full catalog or
                browse another curated collection below.
              </p>
              <Button to="/shop" variant="primary">
                Explore All Treasures
              </Button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const collectionProducts = products.filter((p) => p.collectionSlugs.includes(collection.slug));

  return (
    <div className="page-container">
      <section className="category-banner">
        <TwinklingSparkles points={COLLECTION_SPARKLES} />
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              { label: 'Shop', to: '/shop' },
              { label: collection.title },
            ]}
          />

          <div className={`category-banner__card collection-hero--${collection.theme}`}>
            <div className="category-banner__copy">
              <span className="category-banner__bengali">
                {collection.tag} · {collectionProducts.length}{' '}
                {collectionProducts.length === 1 ? 'treasure' : 'treasures'}
              </span>
              <h1 className="category-banner__title">{collection.title}</h1>
              <p className="collection-banner__subtitle">{collection.subtitle}</p>
              <p className="category-banner__desc">{collection.description}</p>
            </div>

            <div className="category-banner__media">
              <img src={collection.image} alt={collection.title} className="category-banner__img" />
            </div>
          </div>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          <CatalogExplorer
            key={collection.slug}
            products={collectionProducts}
            collectionSlug={collection.slug}
            hideCategoryQuickLinks
            emptyTitle={`No matching items in ${collection.title}`}
            emptyMessage="Try clearing one of your filters or browse another curated edit below."
          />

          <div className="other-categories">
            <h2 className="other-categories__heading">More Curated Collections</h2>
            <div className="other-categories__pills">
              {collections
                .filter((c) => c.slug !== collection.slug)
                .map((other) => (
                  <Link
                    key={other.id}
                    to={`/collections/${other.slug}`}
                    className="other-categories__pill"
                  >
                    {other.title}
                  </Link>
                ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
