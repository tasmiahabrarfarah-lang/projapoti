import React from 'react';
import { Facebook, Instagram, MapPin, Mail, Phone } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { displayOrPlaceholder, resolveStorefrontInfo } from '../config/storeDefaults';
import { useCatalog } from '../context/CatalogContext';
import { BrandLogo, ButterflyMark, GoldSparkle } from './BrandLogo';
import {
  DozingCat,
  EyeTrackingCat,
  getPageCatConfig,
  HeadPatCat,
  PeekingCat,
  SleepingCat,
} from './whimsy';
import './Footer.css';

export const Footer: React.FC = () => {
  const { pathname } = useLocation();
  const { storefront } = useCatalog();
  const { business, support, paymentsTax, brand, social } = resolveStorefrontInfo(storefront);
  const pageCat = getPageCatConfig(pathname);

  const storeName = business.storeName || SITE_CONFIG.brand.name;
  const tagline = brand.footerTagline || business.aboutTagline || SITE_CONFIG.brand.tagline;
  const address = displayOrPlaceholder(business.businessAddress, SITE_CONFIG.contact.city);
  const shortLocation = displayOrPlaceholder(business.bengaliName, 'Cambridge, MA');
  const email = displayOrPlaceholder(support.email || business.contactEmail);
  const isEmailReal = email.includes('@');
  const phone = (support.phone || business.contactPhone || '').trim();
  const studioHours = (business.studioHours || '').trim();
  const openingDate = (business.openingDate || '').trim();
  const responseTime = (support.expectedResponseTime || '').trim();
  const paymentNote = (paymentsTax.paymentMethodsNote || '').trim();
  const instagramUrl = (social.instagramUrl || '').trim();
  const facebookUrl = (social.facebookUrl || '').trim();
  const tiktokUrl = (social.tiktokUrl || '').trim();
  const pinterestUrl = (social.pinterestUrl || '').trim();

  const isInteractiveFooterCat =
    pageCat.kind === 'sleeping' || pageCat.kind === 'head-pat' || pageCat.kind === 'dozing';
  const hasTallFooterCat =
    pageCat.slot === 'footer' && (pageCat.kind === 'head-pat' || pageCat.kind === 'dozing');

  return (
    <footer className={`site-footer ${hasTallFooterCat ? 'site-footer--tall-cat' : ''}`}>
      {pageCat.slot === 'footer' && (
        <div
          className={`site-footer__cat-perch site-footer__cat-perch--${pageCat.align} site-footer__cat-perch--${pageCat.kind}`}
          aria-hidden={isInteractiveFooterCat ? undefined : true}
        >
          {pageCat.kind === 'sleeping' && (
            <SleepingCat size={268} className="cat-scaled cat-scaled--sleeping" />
          )}
          {pageCat.kind === 'cursor' && (
            <EyeTrackingCat size={192} className="cat-scaled cat-scaled--cursor" />
          )}
          {pageCat.kind === 'peeking' && (
            <PeekingCat size={220} className="cat-scaled cat-scaled--peeking" />
          )}
          {pageCat.kind === 'head-pat' && (
            <HeadPatCat size={215} className="cat-scaled cat-scaled--head-pat" />
          )}
          {pageCat.kind === 'dozing' && (
            <DozingCat size={215} className="cat-scaled cat-scaled--dozing" />
          )}
        </div>
      )}
      <div className="site-footer__top-trim" aria-hidden="true" />
      <div className="container site-footer__grid">
        {/* Brand column */}
        <div className="site-footer__brand">
          <Link to="/" aria-label={`${storeName} Home`}>
            <BrandLogo variant="horizontal" tone="dark" showTagline />
          </Link>
          <p className="site-footer__intro">
            A US-based stationery, book, and gift boutique processing orders from {address}.
          </p>
          <p className="site-footer__philosophy">
            <GoldSparkle size={12} /> {tagline}
          </p>
          {paymentNote && (
            <p className="site-footer__hours" style={{ marginTop: '0.25rem' }}>
              {paymentNote}
            </p>
          )}
          {(instagramUrl || facebookUrl || tiktokUrl || pinterestUrl) && (
            <div className="site-footer__social">
              {instagramUrl && (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="site-footer__social-link"
                  aria-label={`${storeName} on Instagram`}
                >
                  <Instagram size={18} />
                  <span>Instagram</span>
                </a>
              )}
              {facebookUrl && (
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="site-footer__social-link"
                  aria-label={`${storeName} on Facebook`}
                >
                  <Facebook size={18} />
                  <span>Facebook</span>
                </a>
              )}
              {tiktokUrl && (
                <a
                  href={tiktokUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="site-footer__social-link"
                  aria-label={`${storeName} on TikTok`}
                >
                  <span>TikTok</span>
                </a>
              )}
              {pinterestUrl && (
                <a
                  href={pinterestUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="site-footer__social-link"
                  aria-label={`${storeName} on Pinterest`}
                >
                  <span>Pinterest</span>
                </a>
              )}
            </div>
          )}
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

        {/* Boutique Info */}
        <div className="site-footer__col">
          <h3 className="site-footer__heading">{shortLocation} Boutique</h3>
          <div className="site-footer__contact-list">
            <p className="site-footer__contact-item">
              <MapPin size={15} aria-hidden="true" />
              <span>{address}</span>
            </p>
            <p className="site-footer__contact-item">
              <Mail size={15} aria-hidden="true" />
              {isEmailReal ? (
                <a href={`mailto:${email}`} style={{ textDecoration: 'underline' }}>
                  {email}
                </a>
              ) : (
                <span>{email}</span>
              )}
            </p>
            {phone && (
              <p className="site-footer__contact-item">
                <Phone size={15} aria-hidden="true" />
                <span>{phone}</span>
              </p>
            )}
            {openingDate && <p className="site-footer__hours">Opening: {openingDate}</p>}
            {studioHours && <p className="site-footer__hours">Hours: {studioHours}</p>}
            {responseTime && <p className="site-footer__hours">Reply time: {responseTime}</p>}
          </div>
          <div className="site-footer__motif" aria-hidden="true">
            <ButterflyMark size={38} tone="dark" />
            <span className="site-footer__bengali">
              {storeName} · {shortLocation}
            </span>
          </div>
        </div>
      </div>

      <div className="site-footer__bottom">
        <div className="container site-footer__bottom-inner">
          <p>
            © {new Date().getFullYear()} {storeName}. All prices in{' '}
            {SITE_CONFIG.currency.code} ({SITE_CONFIG.currency.symbol}).
          </p>
          <p className="site-footer__milestone-note">
            {address} · {tagline}
          </p>
        </div>
      </div>
    </footer>
  );
};
