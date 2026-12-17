import React from 'react';
import { Facebook, Instagram, MapPin, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { BrandLogo, ButterflyMark, GoldSparkle } from './BrandLogo';
import './Footer.css';

export const Footer: React.FC = () => {
  return (
    <footer className="site-footer">
      <div className="site-footer__top-trim" aria-hidden="true" />
      <div className="container site-footer__grid">
        {/* Brand column */}
        <div className="site-footer__brand">
          <Link to="/" aria-label="Projapoti Home">
            <BrandLogo variant="horizontal" tone="dark" showTagline />
          </Link>
          <p className="site-footer__intro">{SITE_CONFIG.brand.shortIntro}</p>
          <p className="site-footer__philosophy">
            <GoldSparkle size={12} /> {SITE_CONFIG.brand.tagline}
          </p>
          <div className="site-footer__social">
            <a
              href={SITE_CONFIG.social.instagram.url}
              target="_blank"
              rel="noreferrer"
              className="site-footer__social-link"
              aria-label="Projapoti on Instagram"
            >
              <Instagram size={18} />
              <span>Instagram</span>
            </a>
            <a
              href={SITE_CONFIG.social.facebook.url}
              target="_blank"
              rel="noreferrer"
              className="site-footer__social-link"
              aria-label="Projapoti on Facebook"
            >
              <Facebook size={18} />
              <span>Facebook</span>
            </a>
          </div>
        </div>

        {/* Shop links */}
        <div className="site-footer__col">
          <h3 className="site-footer__heading">Shop</h3>
          <ul className="site-footer__links">
            {SITE_CONFIG.footerShopLinks.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="site-footer__link">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Support & Policies */}
        <div className="site-footer__col">
          <h3 className="site-footer__heading">Customer Support</h3>
          <ul className="site-footer__links">
            {SITE_CONFIG.footerSupportLinks.map((link) => (
              <li key={link.label}>
                <Link to={link.to} className="site-footer__link">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Dhaka Boutique Info */}
        <div className="site-footer__col">
          <h3 className="site-footer__heading">Dhaka Atelier</h3>
          <div className="site-footer__contact-list">
            <p className="site-footer__contact-item">
              <MapPin size={15} aria-hidden="true" />
              <span>{SITE_CONFIG.contact.city}</span>
            </p>
            <p className="site-footer__contact-item">
              <Mail size={15} aria-hidden="true" />
              <span>{SITE_CONFIG.contact.email}</span>
            </p>
            <p className="site-footer__hours">{SITE_CONFIG.contact.studioHours}</p>
          </div>
          <div className="site-footer__motif" aria-hidden="true">
            <ButterflyMark size={38} tone="dark" />
            <span className="site-footer__bengali" lang="bn">
              {SITE_CONFIG.brand.bengaliName} · ঢাকা
            </span>
          </div>
        </div>
      </div>

      <div className="site-footer__bottom">
        <div className="container site-footer__bottom-inner">
          <p>
            © {SITE_CONFIG.brand.copyrightYear} {SITE_CONFIG.brand.name} ({SITE_CONFIG.brand.bengaliName}). All prices in {SITE_CONFIG.currency.code} ({SITE_CONFIG.currency.symbol}).
          </p>
          <p className="site-footer__milestone-note">
            Storefront Design Foundation · Dhaka, Bangladesh
          </p>
        </div>
      </div>
    </footer>
  );
};
