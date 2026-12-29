import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { resolveAbsoluteUrl, usePageSeo } from '../utils/seo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import { CatalogExplorer } from '../components/CatalogExplorer';
import { CatalogStatusState } from '../components/CatalogStatusState';
import { ButterflyMark, useBrandIdentity } from '../components/BrandLogo';
import {
  DozingCat,
  getPageCatConfig,
  SparklePoint,
  TwinklingSparkles,
} from '../components/whimsy';
import './Pages.css';

const CATEGORY_SPARKLES: SparklePoint[] = [
  { top: '14px', right: '4%', size: 12, duration: 4.7, delay: -1.2, desktopOnly: true },
  { bottom: '18px', left: '3%', size: 11, duration: 5.5, delay: -3.0, alt: true, desktopOnly: true },
];

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { products, categories, getCategoryBySlug, isLoading, error, reloadCatalog } = useCatalog();
  const { storeName } = useBrandIdentity();
  const category = slug ? getCategoryBySlug(slug) : undefined;

  usePageSeo(
    category
      ? {
          title: `${category.name} — ${storeName}`,
          description: category.description,
          canonicalPath: `/category/${category.slug}`,
          image: category.image,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: category.name,
            description: category.description,
            url: resolveAbsoluteUrl(`/category/${category.slug}`),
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

  if (!category) {
    return (
      <div className="page-container">
        <section className="section">
          <div className="container">
            <div className="not-found-card">
              <ButterflyMark size={44} />
              <h1>Category Not Found</h1>
              <p>
                The category you are looking for isn&apos;t available right now. Explore our full
                collection or choose one of our aisles below.
              </p>
              <Button to="/shop" variant="primary">
                Browse All Treasures
              </Button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const categoryProductsCount = products.filter((p) => p.categorySlug === category.slug).length;
  const pageCat = getPageCatConfig(`/category/${category.slug}`);
  const hasDividerDozingCat = pageCat.slot === 'section-divider' && pageCat.kind === 'dozing';

  return (
    <div className="page-container">
      <section className="category-banner">
        <TwinklingSparkles points={CATEGORY_SPARKLES} />
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              { label: 'Shop', to: '/shop' },
              { label: category.name },
            ]}
          />

          <div className="category-banner__card">
            <div className="category-banner__copy">
              <span className="category-banner__bengali">
                {category.bengaliTag} · {categoryProductsCount}{' '}
                {categoryProductsCount === 1 ? 'treasure' : 'treasures'} ·{' '}
                {category.subcategories.length} subcategories
              </span>
              <h1 className="category-banner__title">{category.name}</h1>
              <p className="category-banner__desc">{category.description}</p>
            </div>

            <div className="category-banner__media">
              <img src={category.image} alt={category.name} className="category-banner__img" />
            </div>
          </div>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          <CatalogExplorer
            key={category.slug}
            products={products}
            lockedCategorySlug={category.slug}
            emptyTitle={`No matching items in ${category.name}`}
            emptyMessage={`We couldn't find items matching your selected filters in ${category.name}. Clear a filter or explore our other aisles below.`}
          />

          <div className={`other-categories ${hasDividerDozingCat ? 'other-categories--with-cat' : ''}`}>
            {hasDividerDozingCat && (
              <div
                className={`category-divider-cat category-divider-cat--${pageCat.align}`}
              >
                <DozingCat size={215} className="cat-scaled cat-scaled--dozing" />
              </div>
            )}
            <h2 className="other-categories__heading">Explore Other Aisles</h2>
            <div className="other-categories__pills">
              {categories
                .filter((c) => c.slug !== category.slug)
                .map((other) => (
                  <Link
                    key={other.id}
                    to={`/category/${other.slug}`}
                    className="other-categories__pill"
                  >
                    {other.name}
                  </Link>
                ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
