import React from 'react';
import { BookOpen, Gift, Heart, MapPin, Sparkles } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { useCatalog } from '../context/CatalogContext';
import { usePageSeo } from '../utils/seo';
import { BrandLogo, ButterflyMark, GoldSparkle } from '../components/BrandLogo';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { Button } from '../components/Button';
import './Pages.css';

export const AboutPage: React.FC = () => {
  const { storefront } = useCatalog();
  const city = storefront?.businessInfo?.businessAddress || SITE_CONFIG.contact.city;

  usePageSeo({
    title: 'Our Story — Projapoti (প্রজাপতি)',
    description:
      'Born in Dhaka from a love for Japanese stationery, cozy manga & books, collectibles, jewellery, tea, and thoughtful gifting.',
    canonicalPath: '/about',
  });
  return (
    <div className="page-container">
      {/* Header Banner */}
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
              <p className="page-hero__desc">
                <strong>Projapoti</strong> (<span className="bengali-accent" lang="bn">প্রজাপতি</span>)
                is a Dhaka-based online lifestyle boutique where the quiet charm of a Japanese
                stationery corner meets the warmth of a cozy neighborhood bookstore.
              </p>
            </div>

            <div className="about-hero__crest">
              <BrandLogo variant="crest" />
            </div>
          </div>
        </div>
      </section>

      {/* Meaning Behind the Name */}
      <section className="section">
        <div className="container">
          <div className="about-split">
            <div className="about-split__media">
              <img
                src="/images/about-atelier.jpg"
                alt="Projapoti stationery desk with sky-blue journal, gold fountain pen, butterfly wax seal, and floral tea"
                className="about-split__img"
              />
            </div>

            <div className="about-split__content">
              <span className="about-tag">
                <GoldSparkle size={12} /> The Meaning of{' '}
                <span className="bengali-accent" lang="bn">
                  প্রজাপতি
                </span>
              </span>
              <h2 className="about-heading">Why &ldquo;Projapoti&rdquo;?</h2>
              <p className="about-paragraph">
                In Bengali, <em>Projapoti</em> (<span className="bengali-accent" lang="bn">প্রজাপতি</span>)
                means <strong>Butterfly</strong> — a gentle symbol of wonder, grace, and the small
                delights that brighten an ordinary afternoon.
              </p>
              <p className="about-paragraph">
                Our brand was created around one simple belief:{' '}
                <strong>Magical to explore. Effortless to shop.</strong> Whether it is a
                linen-bound notebook waiting for your morning thoughts, a comforting manga volume,
                or a gift ribbon tied just right, every item is curated to make you pause and smile.
              </p>

              <div className="about-dhaka-badge">
                <MapPin size={18} aria-hidden="true" />
                <div>
                  <strong>Rooted in {SITE_CONFIG.contact.city}</strong>
                  <span>
                    Blending Bengali warmth and thoughtful hospitality with Japanese &amp; Korean
                    stationery culture.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* What We Curate */}
      <section className="section section-sky">
        <div className="container">
          <div className="about-pillars-header">
            <h2>What You Will Discover Here</h2>
            <p>
              Thoughtfully gathered treasures across stationery, reading, collectibles, self-care,
              and gifting.
            </p>
          </div>

          <div className="about-pillars-grid">
            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Sparkles size={20} />
              </span>
              <h3>Japanese Stationery &amp; Paper</h3>
              <p>
                Fountain-pen-friendly notebooks, journals, butter-smooth gel pens, sticker sheets,
                washi tapes, and art prints.
              </p>
            </article>

            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <BookOpen size={20} />
              </span>
              <h3>Books &amp; Beloved Manga</h3>
              <p>
                Japanese manga, Bangla literature, Islamic reads, and calming stories paired with
                botanical bookmarks.
              </p>
            </article>

            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Heart size={20} />
              </span>
              <h3>Cute Collectibles &amp; Self-Care</h3>
              <p>
                Mofusand &amp; Snoopy favorites, anime &amp; K-pop merchandise, dainty bracelets,
                tote bags, mugs, and K/J-beauty care.
              </p>
            </article>

            <article className="about-pillar-card">
              <span className="about-pillar-card__icon">
                <Gift size={20} />
              </span>
              <h3>Teas &amp; Curated Gifting</h3>
              <p>
                Aromatic loose-leaf teas and ready-to-gift keepsake boxes crafted for birthdays,
                milestones, and quiet thank-yous.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Brand Promise Note */}
      <section className="section">
        <div className="container">
          <div className="about-note-box">
            <span className="about-note-box__label">From Our {city} Studio</span>
            <h2>Carefully Packed, Never Mass-Produced</h2>
            <p>
              Every notebook, manga volume, charm bracelet, and tea tin at Projapoti is selected
              in small batches with attention to paper quality, tactile details, and gift-ready
              presentation—brought together for collectors and stationery lovers across Bangladesh.
            </p>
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
