import React from 'react';
import { ArrowRight, BookOpen, Gift, Heart, Sparkles } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { displayOrPlaceholder, resolveStorefrontInfo } from '../config/storeDefaults';
import { resolveMediaUrl } from '../services/api';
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
import {
  BloomingFlower,
  EyeTrackingCat,
  FloatingButterfly,
  FloatingPetals,
  PeekingCat,
  PetalItem,
  SparklePoint,
  TwinklingSparkles,
  useWhimsyInView,
} from '../components/whimsy';
import './HomePage.css';

const HERO_SPARKLES: SparklePoint[] = [
  { top: '16%', right: '14%', size: 16, duration: 4.1, delay: -0.6 },
  { top: '28%', right: '32%', size: 12, duration: 5.2, delay: -2.4, alt: true },
  { top: '52%', right: '9%', size: 14, duration: 4.6, delay: -1.8, alt: true },
  { top: '68%', right: '26%', size: 11, duration: 5.8, delay: -3.5, desktopOnly: true },
  { top: '19%', right: '45%', size: 10, duration: 6.1, delay: -4.1, desktopOnly: true },
  { bottom: '20%', right: '17%', size: 13, duration: 4.9, delay: -1.2, desktopOnly: true },
];

const HERO_PETALS: PetalItem[] = [
  { left: '66%', top: '8%', size: 15, duration: 13.5, delay: -2.1, tone: 'blush' },
  { left: '84%', top: '4%', size: 12, duration: 16.2, delay: -7.4, alt: true, tone: 'ivory' },
  { left: '74%', top: '2%', size: 13, duration: 14.8, delay: -11.3, tone: 'lavender', desktopOnly: true },
];

const DIVIDER_SPARKLES: SparklePoint[] = [
  { top: '2%', left: '16%', size: 12, duration: 4.3, delay: -1.1 },
  { top: '10%', right: '14%', size: 14, duration: 5.1, delay: -2.8, alt: true },
  { bottom: '8%', left: '46%', size: 10, duration: 4.7, delay: -0.4, desktopOnly: true },
];

const NEW_ARRIVALS_SPARKLES: SparklePoint[] = [
  { top: '10px', left: '18px', size: 11, duration: 4.4, delay: -0.8 },
  { bottom: '12px', right: '26%', size: 10, duration: 5.3, delay: -2.9, alt: true, desktopOnly: true },
];

const COLLECTIONS_PETALS: PetalItem[] = [
  { left: '4%', top: '12%', size: 13, duration: 16.8, delay: -4.2, tone: 'blush', desktopOnly: true },
  { left: '94%', top: '6%', size: 12, duration: 19.2, delay: -9.5, alt: true, tone: 'lavender', desktopOnly: true },
];

const NEWSLETTER_SPARKLES: SparklePoint[] = [
  { top: '18%', left: '9%', size: 14, duration: 4.2, delay: -0.7 },
  { top: '14%', right: '11%', size: 15, duration: 5.0, delay: -2.6, alt: true },
  { bottom: '16%', right: '14%', size: 11, duration: 4.8, delay: -1.9, desktopOnly: true },
];

export const HomePage: React.FC = () => {
  const { products, categories, collections, storefront, isLoading, error, reloadCatalog } =
    useCatalog();
  const { business, shipping, packaging, brand } = resolveStorefrontInfo(storefront);

  const featuredProducts = products.filter((p) => p.isFeatured).slice(0, 4);
  const newArrivals = products.filter((p) => p.isNewArrival).slice(0, 4);

  const hero = storefront?.hero ?? {
    headline: 'Where Paper, Magic & Little Joys Meet.',
    supportingText:
      'Curated Japanese stationery, books & manga, charming desk companions, and thoughtful gifts — processed in Cambridge, Massachusetts for customers across the United States.',
    imageUrl: '/images/hero-illustration.jpeg',
    buttonText: 'Explore the Collection',
    buttonLink: '/shop',
    isActive: true,
  };

  const heroImageUrl = resolveMediaUrl(hero.imageUrl, '/images/hero-illustration.jpeg');
  const resolvedLogoUrl = resolveMediaUrl(business.logoUrl, '/images/final_logo.png');
  const aboutImageUrl = resolveMediaUrl(brand.aboutImageUrl, '/images/about-atelier.jpg');
  const storeName = business.storeName || 'Projapoti';
  const brandMeaning = business.brandMeaning || 'Butterfly';
  const address = displayOrPlaceholder(business.businessAddress, 'Cambridge, Massachusetts, USA');

  usePageSeo({
    title: `${storeName} — Japanese Stationery, Books, Manga & Gifts`,
    description:
      hero.supportingText ||
      `A US-based stationery, book, and gift boutique processing orders from ${address}.`,
    canonicalPath: '/',
    image: heroImageUrl,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: storeName,
        url: resolveAbsoluteUrl('/'),
        logo: resolveAbsoluteUrl(resolvedLogoUrl),
        address: {
          '@type': 'PostalAddress',
          addressLocality: business.bengaliName || 'Cambridge',
          addressCountry: 'US',
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: storeName,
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

  const hasBundleInfo = Boolean(packaging.bundleInfo.trim() || packaging.freeGiftInfo.trim());
  const heroWhimsy = useWhimsyInView<HTMLElement>();
  const collectionsWhimsy = useWhimsyInView<HTMLElement>();
  const newsletterWhimsy = useWhimsyInView<HTMLElement>();

  return (
    <div className="home-page">
      {/* 1. EDITORIAL HERO (latest hero-illustration.jpeg) */}
      {hero.isActive && (
        <section
          ref={heroWhimsy.ref}
          className={`hero ${heroWhimsy.inView ? '' : 'whimsy-paused'}`}
          aria-label={`Welcome to ${business.storeName}`}
        >
          <div className="hero__backdrop">
            <img
              src={heroImageUrl}
              alt=""
              className="hero__bg-img"
              fetchPriority="high"
              decoding="async"
              aria-hidden="true"
            />
            <div className="hero__gradient-scrim" aria-hidden="true" />
          </div>

          {/* Whimsical ambient sky layer — strictly clear of text & CTAs */}
          <div className="hero__whimsy-layer" aria-hidden="false">
            <TwinklingSparkles points={HERO_SPARKLES} />
            <FloatingPetals petals={HERO_PETALS} />
            <div className="hero__butterfly hero__butterfly--sky">
              <FloatingButterfly
                size={42}
                palette="sky"
                mode="drift-a"
                duration={12.4}
                delay={-2.2}
                wingDuration={1.9}
                tilt={-8}
                interactive
                ariaLabel="Tap to flutter the sky-blue butterfly"
              />
            </div>
            <div className="hero__butterfly hero__butterfly--blush">
              <FloatingButterfly
                size={34}
                palette="blush"
                mode="drift-b"
                duration={14.6}
                delay={-5.8}
                wingDuration={2.3}
                tilt={10}
                interactive
                ariaLabel="Tap to flutter the blush butterfly"
              />
            </div>
            <div className="hero__butterfly hero__butterfly--gold whimsy-desktop-only">
              <FloatingButterfly
                size={27}
                palette="gold"
                mode="drift-c"
                duration={11.1}
                delay={-3.4}
                wingDuration={2.0}
                tilt={-4}
                interactive
                ariaLabel="Tap to flutter the golden butterfly"
              />
            </div>
            <div className="hero__cursor-cat" aria-hidden="true">
              <EyeTrackingCat size={192} className="cat-scaled cat-scaled--cursor" />
            </div>
          </div>

          <div className="container hero__container">
            <div className="hero__content animate-fade-up">
              <div className="hero__eyebrow">
                <ButterflyMark size={24} />
                <span>
                  {business.storeName} · {displayOrPlaceholder(business.bengaliName, 'Cambridge, MA')}
                </span>
              </div>

              <h1 className="hero__title">{hero.headline}</h1>

              <p className="hero__subtitle">{hero.supportingText}</p>

              <div className="hero__actions">
                <Button to={hero.buttonLink || '/shop'} variant="primary" size="lg">
                  <span>{hero.buttonText || 'Explore the Collection'}</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
                <Button to="/collections/gifts-under-15" variant="outline" size="lg">
                  <span>Shop Gift Guide</span>
                </Button>
              </div>

              <div className="hero__highlights" aria-label="Boutique information">
                <span>
                  <GoldSparkle size={12} /> Prices in USD ($)
                </span>
                <span>
                  <GoldSparkle size={12} /> Processed in {displayOrPlaceholder(business.bengaliName, 'Cambridge, MA')}
                </span>
                {shipping.processingTime && (
                  <span>
                    <GoldSparkle size={12} /> Processing: {shipping.processingTime}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Botanical Divider Motif (latest concept-divider.png) */}
      <div className="motif-divider-band">
        <div className="motif-divider-stage">
          <img
            src="/images/concept-divider.png"
            alt=""
            className="motif-divider-img"
            loading="lazy"
            aria-hidden="true"
          />
          <TwinklingSparkles points={DIVIDER_SPARKLES} />
          <div className="motif-divider-stage__accent motif-divider-accent--butterfly">
            <FloatingButterfly
              size={30}
              palette="sky"
              mode="perched"
              duration={5.2}
              wingDuration={3.1}
              tilt={-10}
              interactive
              disperse
              ariaLabel="Tap to release a flutter of tiny butterflies"
            />
          </div>
          <div className="motif-divider-stage__accent motif-divider-accent--flower-left">
            <BloomingFlower size={26} palette="lavender" delay={-1.2} />
          </div>
          <div className="motif-divider-stage__accent motif-divider-accent--flower-right">
            <BloomingFlower size={24} palette="blush" delay={-3.4} />
          </div>
        </div>
      </div>

      {/* PROMOTIONAL BANNERS (when configured in Admin) */}
      {activeBanners.length > 0 && (
        <section className="section promo-banners-section" aria-label="Promotional highlights">
          <div className="container">
            <div className="promo-banners-grid">
              {activeBanners.map((banner) => (
                <article key={banner.id} className="promo-banner-card">
                  <img
                    src={resolveMediaUrl(banner.imageUrl)}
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

      {/* 2. SHOP BY CATEGORY (Arched Boutique Windows) */}
      <section className="section categories-section-peeking-clearance" aria-labelledby="categories-heading">
        <div className="container">
          <SectionHeading
            eyebrow="Curated Aisles"
            title="Shop by Category"
            subtitle="Explore Japanese stationery, books & manga, cute collectibles, and curated keepsakes."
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

      {/* 3. FEATURED FINDS */}
      <section className="section section-sky featured-section-whimsy" aria-labelledby="featured-heading">
        <div className="featured-section__peeking-cat" aria-hidden="true">
          <PeekingCat size={220} className="cat-scaled cat-scaled--peeking" />
        </div>
        <div className="container">
          <SectionHeading
            align="left"
            eyebrow="Curated Showcase"
            title="Featured Treasures"
            subtitle="A calm selection of stationery, cozy companions, and charming everyday finds."
            action={
              <Button to="/shop" variant="outline">
                Shop All Products <ArrowRight size={16} aria-hidden="true" />
              </Button>
            }
          />

          <div className="new-arrivals-grid" id="featured-heading">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. NEW ARRIVALS */}
      <section className="section new-arrivals-section" aria-labelledby="new-arrivals-heading">
        <div className="container">
          <div className="new-arrivals-banner new-arrivals-banner--whimsy">
            <TwinklingSparkles points={NEW_ARRIVALS_SPARKLES} />
            <div className="new-arrivals-banner__butterfly">
              <FloatingButterfly
                size={30}
                palette="blush"
                mode="perched"
                duration={5.6}
                delay={-1.4}
                wingDuration={2.9}
                tilt={8}
                interactive
                ariaLabel="Tap to flutter the new arrivals butterfly"
              />
            </div>
            <div className="new-arrivals-banner__copy">
              <span className="new-arrivals-banner__pill">
                <Sparkles size={13} aria-hidden="true" /> Recently Added
              </span>
              <h2 id="new-arrivals-heading" className="new-arrivals-banner__title">
                New Arrivals
              </h2>
              <p className="new-arrivals-banner__desc">
                Explore the newest additions to our notebooks, stickers, reading accessories, and keepsake shelves.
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

      {/* 5. CURATED GIFT COLLECTIONS + ADMIN-SYNCED BUNDLE NOTE */}
      <section
        ref={collectionsWhimsy.ref}
        className={`section section-cream collections-section-whimsy ${
          collectionsWhimsy.inView ? '' : 'whimsy-paused'
        }`}
        aria-labelledby="collections-heading"
      >
        <FloatingPetals petals={COLLECTIONS_PETALS} />
        <div className="collections-corner-flower collections-corner-flower--right whimsy-desktop-only">
          <BloomingFlower size={30} palette="sky" delay={-2.1} />
        </div>
        <div className="collections-corner-flower collections-corner-flower--left whimsy-desktop-only">
          <BloomingFlower size={26} palette="lavender" delay={-4.6} />
        </div>
        <div className="container">
          <SectionHeading
            eyebrow="Thoughtful Gifting"
            title="Curated Collections"
            subtitle="Explore mood-inspired shopping edits designed around paperie themes and gifting budgets."
          />

          <div className="collections-grid" id="collections-heading">
            {homepageCollections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} />
            ))}
          </div>

          {hasBundleInfo && (
            <div className="new-arrivals-banner" style={{ marginTop: '2.25rem', marginBottom: 0 }}>
              <div className="new-arrivals-banner__copy">
                <span className="new-arrivals-banner__pill">
                  <Gift size={13} aria-hidden="true" /> Bundles &amp; Promotions
                </span>
                {packaging.bundleInfo && (
                  <p className="new-arrivals-banner__desc" style={{ fontSize: '0.95rem', color: 'var(--color-slate-900)' }}>
                    {packaging.bundleInfo}
                  </p>
                )}
                {packaging.freeGiftInfo && (
                  <p className="new-arrivals-banner__desc">{packaging.freeGiftInfo}</p>
                )}
              </div>
              <Button to="/shop" variant="outline">
                Explore Shop <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* 6. BRAND STORY (Synced from Admin Settings) */}
      <section className="section brand-story-section" aria-labelledby="story-heading">
        <div className="container">
          <div className="brand-story">
            <div className="brand-story__media">
              <img
                src={aboutImageUrl}
                alt={`${storeName} stationery flatlay with journal, fountain pen, and keepsakes`}
                className="brand-story__img"
                loading="lazy"
              />
              <div className="brand-story__butterfly">
                <FloatingButterfly
                  size={32}
                  palette="gold"
                  mode="perched"
                  duration={4.9}
                  delay={-0.9}
                  wingDuration={2.8}
                  tilt={-12}
                  interactive
                  ariaLabel="Tap to flutter the golden butterfly"
                />
              </div>
              <div className="brand-story__crest-badge">
                <BrandLogo variant="crest" />
                <div className="brand-story__crest-flower brand-story__crest-flower--top">
                  <BloomingFlower size={26} palette="sky" delay={-0.8} />
                </div>
                <div className="brand-story__crest-flower brand-story__crest-flower--bottom">
                  <BloomingFlower size={24} palette="blush" delay={-2.7} />
                </div>
              </div>
            </div>

            <div className="brand-story__content">
              <span className="brand-story__eyebrow">
                <GoldSparkle size={12} /> About {storeName} · {address}
              </span>
              <h2 id="story-heading" className="brand-story__title">
                {brand.footerTagline || business.aboutTagline}
              </h2>
              <p className="brand-story__quote">
                &ldquo;
                {brand.brandStoryQuote ||
                  `${storeName} means ${brandMeaning.toLowerCase()} — a gentle symbol of wonder and the small delights that brighten an ordinary afternoon.`}
                &rdquo;
              </p>
              <p className="brand-story__detail">{brand.brandStory}</p>
              {(business.studioHours || business.openingDate) && (
                <p className="brand-story__detail" style={{ fontSize: '0.88rem', marginTop: '-0.6rem' }}>
                  {business.openingDate ? `Opening: ${business.openingDate}. ` : ''}
                  {business.studioHours ? `Hours: ${business.studioHours}.` : ''}
                </p>
              )}
              <div className="brand-story__actions">
                <Button to="/about" variant="primary" size="lg">
                  Explore Our Story <ArrowRight size={17} aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. THE PROJAPOTI EXPERIENCE (Replaces unverified testimonials) */}
      <section className="section section-sky" aria-labelledby="experience-heading">
        <div className="container">
          <SectionHeading
            eyebrow="Why Wander Here"
            title={brand.experienceHeading}
            subtitle={brand.experienceSubtitle}
          />
          <div className="about-pillars-grid" id="experience-heading">
            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Sparkles size={20} />
              </span>
              <h3>Curated Selection</h3>
              <p>Focused aisles of Japanese stationery, books, manga, plush companions, and collectibles.</p>
            </article>
            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <BookOpen size={20} />
              </span>
              <h3>Stationery &amp; Reading Culture</h3>
              <p>Designed for slow journaling, cozy reading, letter writing, and quiet afternoons at your desk.</p>
            </article>
            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Gift size={20} />
              </span>
              <h3>Thoughtful Gift Discovery</h3>
              <p>Organized collections by budget and interest make finding small keepsakes effortless.</p>
            </article>
            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Heart size={20} />
              </span>
              <h3>Charming Everyday Finds</h3>
              <p>A cohesive world of powder blue, warm ivory, and subtle gold curated for quiet joy.</p>
            </article>
          </div>
        </div>
      </section>

      {/* RECENTLY VIEWED */}
      <RecentlyViewedSection limit={4} />

      {/* 8. NEWSLETTER SECTION */}
      <section
        ref={newsletterWhimsy.ref}
        className={`section newsletter-section ${newsletterWhimsy.inView ? '' : 'whimsy-paused'}`}
        aria-labelledby="newsletter-heading"
      >
        <div className="container">
          <div className="newsletter-card newsletter-card--whimsy">
            <TwinklingSparkles points={NEWSLETTER_SPARKLES} />
            <div className="newsletter-card__butterfly">
              <FloatingButterfly
                size={28}
                palette="lavender"
                mode="perched"
                duration={5.4}
                delay={-2.0}
                wingDuration={3.0}
                tilt={9}
                interactive
                ariaLabel="Tap to flutter the lavender butterfly"
              />
            </div>
            <img
              src="/images/concept-divider.png"
              alt=""
              className="newsletter-divider-img"
              loading="lazy"
              aria-hidden="true"
            />
            <h2 id="newsletter-heading" className="newsletter-card__title">
              {brand.newsletterHeading || 'Stay in Our Little Magical World.'}
            </h2>
            <p className="newsletter-card__desc">
              {brand.newsletterSubtitle ||
                'Be the first to discover new arrivals, seasonal collections, and boutique notes.'}
            </p>
            <NewsletterForm />
          </div>
        </div>
      </section>
    </div>
  );
};
