import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { SITE_CONFIG } from '../config/site';
import { resolveAbsoluteUrl, usePageSeo } from '../utils/seo';
import { BrandLogo, ButterflyMark, GoldSparkle } from '../components/BrandLogo';
import { Button } from '../components/Button';
import { CatalogStatusState } from '../components/CatalogStatusState';
import { CategoryCard } from '../components/CategoryCard';
import { CollectionCard } from '../components/CollectionCard';
import { NewsletterForm } from '../components/NewsletterForm';
import { ProductCard } from '../components/ProductCard';
import { RecentlyViewedSection } from '../components/RecentlyViewedSection';
import { SectionHeading } from '../components/SectionHeading';
import './HomePage.css';

export const HomePage: React.FC = () => {
  const { products, categories, collections, storefront, isLoading, error, reloadCatalog } =
    useCatalog();
  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 6);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);
  const trendingProducts = products.filter((p) => p.isTrending).slice(0, 4);

  const hero = storefront?.hero ?? {
    headline: 'Little Things, Magical Moments.',
    supportingText:
      'Discover beautiful stationery, beloved characters, lovely reads, and little treasures that make everyday life more special.',
    imageUrl: '/images/hero-illustration.jpg',
    buttonText: 'Explore the Collection',
    buttonLink: '/shop',
    isActive: true,
  };

  usePageSeo({
    title: 'Projapoti (প্রজাপতি) — Japanese Stationery, Books, Manga & Gifts in Bangladesh',
    description:
      hero.supportingText ||
      'Discover beautiful Japanese stationery, manga, books, cute collectibles, jewellery, tea, and gifts in Dhaka, Bangladesh.',
    canonicalPath: '/',
    image: hero.imageUrl || '/images/hero-illustration.jpg',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: storefront?.businessInfo?.storeName || 'Projapoti',
        alternateName: 'প্রজাপতি',
        url: resolveAbsoluteUrl('/'),
        logo: resolveAbsoluteUrl('/favicon.svg'),
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Dhaka',
          addressCountry: 'BD',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Projapoti (প্রজাপতি)',
        url: resolveAbsoluteUrl('/'),
        potentialAction: {
          '@type': 'SearchAction',
          target: `${resolveAbsoluteUrl('/shop')}?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  });

  const activeBanners = storefront?.banners ?? [];
  const homepageCollections =
    storefront?.featuredCollections && storefront.featuredCollections.length > 0
      ? collections.filter((c) => storefront.featuredCollections.includes(c.slug))
      : collections;

  return (
    <div className="home-page">
      {/* C. HERO SECTION */}
      {hero.isActive && (
        <section className="hero" aria-label="Welcome to Projapoti">
          <div className="hero__backdrop">
            <img
              src={hero.imageUrl || '/images/hero-illustration.jpg'}
              alt=""
              className="hero__bg-img"
              fetchPriority="high"
              decoding="async"
              aria-hidden="true"
            />
            <div className="hero__gradient-scrim" aria-hidden="true" />
          </div>

          <div className="container hero__container">
            <div className="hero__content animate-fade-up">
              <div className="hero__eyebrow">
                <ButterflyMark size={22} />
                <span>
                  {storefront?.businessInfo?.storeName || SITE_CONFIG.brand.name}{' '}
                  <span className="bengali-accent" lang="bn">
                    ({storefront?.businessInfo?.bengaliName || SITE_CONFIG.brand.bengaliName})
                  </span>{' '}
                  · {storefront?.businessInfo?.businessAddress || SITE_CONFIG.contact.city}
                </span>
              </div>

              <h1 className="hero__title">{hero.headline}</h1>

              <p className="hero__subtitle">{hero.supportingText}</p>

              <div className="hero__actions">
                <Button to={hero.buttonLink || '/shop'} variant="primary" size="lg">
                  <span>{hero.buttonText || 'Explore the Collection'}</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
                <Button to="/about" variant="outline" size="lg">
                  <span>Our Story</span>
                </Button>
              </div>

              <div className="hero__highlights" aria-label="Boutique highlights">
                <span>
                  <GoldSparkle size={12} /> Curated Japanese &amp; Korean Finds
                </span>
                <span>
                  <GoldSparkle size={12} /> Thoughtful Gift Wrapping
                </span>
                <span>
                  <GoldSparkle size={12} /> Nationwide Delivery
                </span>
              </div>
            </div>

            {/* Floating butterfly & crest ornament on wider screens */}
            <div className="hero__ornament" aria-hidden="true">
              <div className="hero__floating-butterfly hero__floating-butterfly--one">
                <ButterflyMark size={48} />
              </div>
              <div className="hero__floating-butterfly hero__floating-butterfly--two">
                <ButterflyMark size={30} />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* PROMOTIONAL BANNERS (when configured in Admin) */}
      {activeBanners.length > 0 && (
        <section className="section promo-banners-section" aria-label="Promotional highlights">
          <div className="container">
            <div className="promo-banners-grid">
              {activeBanners.map((banner) => (
                <article key={banner.id} className="promo-banner-card">
                  <img
                    src={banner.imageUrl}
                    alt={banner.heading}
                    className="promo-banner-card__img"
                    loading="lazy"
                  />
                  <div className="promo-banner-card__body">
                    <h2>{banner.heading}</h2>
                    {banner.description && <p>{banner.description}</p>}
                    <Button to={banner.linkUrl || '/shop'} variant="secondary" size="sm">
                      Explore <ArrowRight size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* D. SHOP BY CATEGORY */}
      <section className="section" aria-labelledby="categories-heading">
        <div className="container">
          <SectionHeading
            eyebrow="Curated Aisles"
            title="Shop by Category"
            subtitle="From Japanese paper crafts and manga shelves to pastel plushies and floral loose-leaf teas — wander through every corner of Projapoti."
          />

          {isLoading || error ? (
            <CatalogStatusState isLoading={isLoading} error={error} onRetry={reloadCatalog} />
          ) : (
            <div className="categories-grid" id="categories-heading">
              {categories.map((category) => (
                <CategoryCard key={category.id} category={category} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* E. FEATURED PRODUCTS */}
      <section className="section section-sky" aria-labelledby="featured-heading">
        <div className="container">
          <SectionHeading
            align="left"
            eyebrow="Boutique Favorites"
            title="Featured Treasures"
            subtitle="Handpicked pieces loved by our Dhaka stationery and lifestyle community."
            action={
              <Button to="/shop" variant="outline">
                Shop All Products <ArrowRight size={16} aria-hidden="true" />
              </Button>
            }
          />

          <div className="products-grid" id="featured-heading">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* F. NEW ARRIVALS — Distinct Editorial Treatment */}
      <section className="section new-arrivals-section" aria-labelledby="new-arrivals-heading">
        <div className="container">
          <div className="new-arrivals-banner">
            <div className="new-arrivals-banner__copy">
              <span className="new-arrivals-banner__pill">
                <Sparkles size={13} aria-hidden="true" /> Just Landed
              </span>
              <h2 id="new-arrivals-heading" className="new-arrivals-banner__title">
                New Arrivals
              </h2>
              <p className="new-arrivals-banner__desc">
                Freshly unpacked notebooks, pastel gel pens, K-pop keepsakes, and embroidered totes —
                curated this week.
              </p>
            </div>
            <Button to="/new-arrivals" variant="gold">
              View All New Arrivals <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>

          <div className="new-arrivals-grid">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} variant="editorial" />
            ))}
          </div>
        </div>
      </section>

      {/* TRENDING NOW */}
      <section className="section" aria-labelledby="trending-heading">
        <div className="container">
          <SectionHeading
            align="left"
            eyebrow="Community Buzz"
            title="Trending Now"
            subtitle="Little treasures catching everyone's eye across our Dhaka boutique this week."
            action={
              <Button to="/trending" variant="secondary">
                Explore Trending <ArrowRight size={16} aria-hidden="true" />
              </Button>
            }
          />

          <div className="new-arrivals-grid" id="trending-heading">
            {trendingProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* G. CURATED COLLECTIONS */}
      <section className="section section-cream" aria-labelledby="collections-heading">
        <div className="container">
          <SectionHeading
            eyebrow="Themed Edits"
            title="Curated Collections"
            subtitle="Explore mood-inspired shopping edits designed around color stories, hobbies, and thoughtful gifting budgets."
          />

          <div className="collections-grid" id="collections-heading">
            {homepageCollections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} />
            ))}
          </div>
        </div>
      </section>

      {/* H. BRAND INTRODUCTION */}
      <section className="section brand-story-section" aria-labelledby="story-heading">
        <div className="container">
          <div className="brand-story">
            <div className="brand-story__media">
              <img
                src="/images/about-atelier.jpg"
                alt="Projapoti stationery flatlay with sky-blue journal, gold fountain pen, butterfly wax seal, and floral tea"
                className="brand-story__img"
                loading="lazy"
              />
              <div className="brand-story__crest-badge">
                <BrandLogo variant="crest" />
              </div>
            </div>

            <div className="brand-story__content">
              <span className="brand-story__eyebrow">
                <GoldSparkle size={12} /> About Projapoti ·{' '}
                <span className="bengali-accent" lang="bn">
                  প্রজাপতি
                </span>
              </span>
              <h2 id="story-heading" className="brand-story__title">
                Magical to Explore. Effortless to Shop.
              </h2>
              <p className="brand-story__quote">
                &ldquo;At Projapoti, we believe that little things can make ordinary days feel
                magical. From beautiful stationery and lovely books to delightful accessories and
                collectibles, we bring together things that make you smile.&rdquo;
              </p>
              <p className="brand-story__detail">
                Born in Dhaka with a love for charming Japanese stationery nooks, cozy bookstores,
                and South Asian warmth, every item is chosen to bring quiet joy to your desk,
                bookshelf, or gift box.
              </p>
              <div className="brand-story__actions">
                <Button to="/about" variant="primary" size="lg">
                  Explore Our Story <ArrowRight size={17} aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* RECENTLY VIEWED (shown only when customer has browsed product pages) */}
      <RecentlyViewedSection limit={4} />

      {/* I. NEWSLETTER SECTION */}
      <section className="section newsletter-section" aria-labelledby="newsletter-heading">
        <div className="container">
          <div className="newsletter-card">
            <ButterflyMark size={38} />
            <h2 id="newsletter-heading" className="newsletter-card__title">
              Stay in Our Little Magical World.
            </h2>
            <p className="newsletter-card__desc">
              Be the first to discover new arrivals, exciting collections, and little surprises.
            </p>
            <NewsletterForm />
          </div>
        </div>
      </section>
    </div>
  );
};
