import React from 'react';
import { BookOpen, Gift, Heart, MapPin, Sparkles } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { displayOrPlaceholder, resolveStorefrontInfo } from '../config/storeDefaults';
import { resolveMediaUrl } from '../services/api';
import { usePageSeo } from '../utils/seo';
import { BrandLogo, ButterflyMark, GoldSparkle } from '../components/BrandLogo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import {
  BloomingFlower,
  FloatingButterfly,
  getPageCatConfig,
  PeekingCat,
  SparklePoint,
  TwinklingSparkles,
} from '../components/whimsy';
import './Pages.css';

const ABOUT_CREST_SPARKLES: SparklePoint[] = [
  { top: '-6px', left: '4%', size: 13, duration: 4.2, delay: -0.9 },
  { bottom: '6px', right: '4%', size: 12, duration: 5.0, delay: -2.6, alt: true },
];

const ABOUT_DIVIDER_SPARKLES: SparklePoint[] = [
  { top: '4%', left: '18%', size: 12, duration: 4.5, delay: -1.3 },
  { top: '12%', right: '14%', size: 13, duration: 5.2, delay: -3.0, alt: true },
];

export const AboutPage: React.FC = () => {
  const { storefront } = useCatalog();
  const pageCat = getPageCatConfig('/about');
  const { business, brand } = resolveStorefrontInfo(storefront);
  const address = displayOrPlaceholder(business.businessAddress, 'Cambridge, Massachusetts, USA');
  const storeName = business.storeName || 'Projapoti';
  const brandMeaning = business.brandMeaning || 'Butterfly';
  const aboutImageUrl = resolveMediaUrl(brand.aboutImageUrl, '/images/about-atelier.jpg');

  usePageSeo({
    title: `Our Story — ${storeName}`,
    description: `Learn about ${storeName}, a US-based stationery, book, and gift boutique processing orders from ${address}.`,
    canonicalPath: '/about',
  });

  return (
    <div className="page-container">
      <section className="page-hero">
        <div className="container">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About Us' }]} />

          <div className="about-hero">
            <div className="about-hero__copy">
              <span className="page-hero__eyebrow">
                <ButterflyMark size={18} /> Our Story &amp; World
              </span>
              <h1 className="page-hero__title">
                Born from the Joy of{' '}
                <span className="about-hero__highlight">Little Beautiful Things</span>
              </h1>
              <p className="page-hero__desc">{brand.brandStory}</p>
            </div>

            <div className="about-hero__crest about-hero__crest--whimsy">
              <div className="about-crest-stage">
                <TwinklingSparkles points={ABOUT_CREST_SPARKLES} />
                <BrandLogo variant="crest" />
                <div className="about-crest-flower about-crest-flower--left">
                  <BloomingFlower size={26} palette="blush" delay={-1.1} />
                </div>
                <div className="about-crest-flower about-crest-flower--right">
                  <BloomingFlower size={26} palette="sky" delay={-3.2} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="motif-divider-band">
        <div className="motif-divider-stage">
          <img
            src="/images/concept-divider.png"
            alt=""
            className="motif-divider-img"
            loading="lazy"
            aria-hidden="true"
          />
          <TwinklingSparkles points={ABOUT_DIVIDER_SPARKLES} />
          <div className="motif-divider-stage__accent motif-divider-accent--butterfly">
            <FloatingButterfly
              size={28}
              palette="blush"
              mode="perched"
              duration={5.1}
              wingDuration={3.0}
              tilt={-8}
              interactive
              disperse
              ariaLabel="Tap to release a flutter of tiny butterflies"
            />
          </div>
          <div className="motif-divider-stage__accent motif-divider-accent--flower-left">
            <BloomingFlower size={24} palette="sky" delay={-0.7} />
          </div>
          <div className="motif-divider-stage__accent motif-divider-accent--flower-right">
            <BloomingFlower size={24} palette="lavender" delay={-2.9} />
          </div>
        </div>
      </div>

      <section className="section section-before-divider-cat">
        <div className="container">
          <div className="about-split">
            <div className="about-split__media">
              <img
                src={aboutImageUrl}
                alt={`${storeName} stationery desk with journal, fountain pen, and keepsakes`}
                className="about-split__img"
              />
            </div>

            <div className="about-split__content">
              <span className="about-tag">
                <GoldSparkle size={12} /> The Meaning of {storeName}
              </span>
              <h2 className="about-heading">Why &ldquo;{storeName}&rdquo;?</h2>
              <p className="about-paragraph">
                {brand.brandStoryQuote ? (
                  brand.brandStoryQuote
                ) : (
                  <>
                    <em>{storeName}</em> means <strong>{brandMeaning}</strong> — a gentle symbol of
                    wonder, grace, and the small delights that brighten an ordinary afternoon.
                  </>
                )}
              </p>
              <p className="about-paragraph">
                Our brand was created around one simple belief:{' '}
                <strong>{brand.footerTagline || business.aboutTagline}</strong>
              </p>

              <div className="about-location-badge">
                <MapPin size={18} aria-hidden="true" />
                <div>
                  <strong>{address}</strong>
                  <span>
                    Business &amp; order-processing location.{' '}
                    {business.openingDate ? `Opening: ${business.openingDate}. ` : ''}
                    {business.studioHours ? `Hours: ${business.studioHours}. ` : ''}
                    {business.localPickupAvailable ? 'Local pickup available.' : ''}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section section-sky section-with-divider-cat">
        {pageCat.slot === 'section-divider' && pageCat.kind === 'peeking' && (
          <div className={`page-cat-divider-perch page-cat-divider-perch--${pageCat.align}`} aria-hidden="true">
            <PeekingCat size={220} className="cat-scaled cat-scaled--peeking" />
          </div>
        )}
        <div className="container">
          <div className="about-pillars-header">
            <h2>{brand.experienceHeading}</h2>
            <p>{brand.experienceSubtitle}</p>
          </div>

          <div className="about-pillars-grid">
            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Sparkles size={20} />
              </span>
              <h3>Japanese Stationery &amp; Paper</h3>
              <p>Notebooks, journals, pens, sticker sheets, washi tapes, and memo pads.</p>
            </article>

            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <BookOpen size={20} />
              </span>
              <h3>Books &amp; Beloved Manga</h3>
              <p>Cozy reads, Japanese manga, and delicate bookmarks for peaceful reading corners.</p>
            </article>

            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Heart size={20} />
              </span>
              <h3>Cute Collectibles &amp; Plushies</h3>
              <p>Charming character-themed keepsakes, plush companions, mugs, and totes.</p>
            </article>

            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Gift size={20} />
              </span>
              <h3>Thoughtful Gift Discovery</h3>
              <p>Curated collections organized by budget and interest for effortless gifting.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="about-note-box">
            <span className="about-note-box__label">{address}</span>
            <h2>Curated with Quiet Care</h2>
            <p>{brand.brandStory}</p>
            <div className="about-note-box__actions">
              <Button to="/shop" variant="primary">
                Explore the Shop
              </Button>
              <Button to="/contact" variant="outline">
                Get in Touch
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
