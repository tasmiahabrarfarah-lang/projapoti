import React, { useEffect, useState } from 'react';
import { SITE_CONFIG } from '../config/site';
import { resolveStorefrontInfo } from '../config/storeDefaults';
import { useCatalog } from '../context/CatalogContext';
import { resolveMediaUrl } from '../services/api';
import './BrandLogo.css';

export interface ButterflyIconProps {
  className?: string;
  size?: number;
  tone?: 'light' | 'dark';
  srcOverride?: string;
}

export const BRAND_LOGO_SRC = '/images/final_logo.png';

export function useBrandIdentity() {
  const { storefront } = useCatalog();
  const { business, brand } = resolveStorefrontInfo(storefront);
  return {
    logoSrc: resolveMediaUrl(business.logoUrl, BRAND_LOGO_SRC),
    storeName: business.storeName || SITE_CONFIG.brand.name,
    brandMeaning:
      business.brandMeaning !== undefined
        ? business.brandMeaning
        : SITE_CONFIG.brand.meaning,
    brandSubtitle:
      business.brandSubtitle !== undefined
        ? business.brandSubtitle
        : SITE_CONFIG.brand.subtitle,
    tagline: brand.footerTagline || business.aboutTagline || SITE_CONFIG.brand.tagline,
    locationLabel: business.bengaliName || SITE_CONFIG.brand.bengaliName,
    address: business.businessAddress || SITE_CONFIG.contact.city,
  };
}

/**
 * Signature brand logo mark synced directly with Admin Business Settings.
 */
export const ButterflyMark: React.FC<ButterflyIconProps> = ({
  className = '',
  size = 38,
  srcOverride,
}) => {
  const { logoSrc } = useBrandIdentity();
  const resolved = srcOverride ? resolveMediaUrl(srcOverride, BRAND_LOGO_SRC) : logoSrc;
  const [imgSrc, setImgSrc] = useState(resolved);

  useEffect(() => {
    setImgSrc(resolved);
  }, [resolved]);

  return (
    <img
      src={imgSrc}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`projapoti-butterfly ${className}`}
      aria-hidden="true"
      draggable={false}
      onError={() => {
        if (imgSrc !== BRAND_LOGO_SRC) setImgSrc(BRAND_LOGO_SRC);
      }}
    />
  );
};

export interface SparkleIconProps {
  size?: number;
  className?: string;
}

export const GoldSparkle: React.FC<SparkleIconProps> = ({ size = 14, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
      fill="currentColor"
    />
  </svg>
);

export interface BrandLogoProps {
  variant?: 'horizontal' | 'crest' | 'mark';
  tone?: 'light' | 'dark';
  showTagline?: boolean;
  className?: string;
  srcOverride?: string;
}

/**
 * Reusable brand logo supporting light & dark backgrounds, live-synced from Admin Settings.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'horizontal',
  tone = 'light',
  showTagline = false,
  className = '',
  srcOverride,
}) => {
  const { logoSrc, storeName, brandMeaning, brandSubtitle } = useBrandIdentity();
  const resolved = srcOverride ? resolveMediaUrl(srcOverride, BRAND_LOGO_SRC) : logoSrc;
  const [imgSrc, setImgSrc] = useState(resolved);

  useEffect(() => {
    setImgSrc(resolved);
  }, [resolved]);

  if (variant === 'mark') {
    return (
      <span className={`brand-logo brand-logo--mark brand-logo--${tone} ${className}`}>
        <ButterflyMark size={38} tone={tone} srcOverride={srcOverride} />
      </span>
    );
  }

  if (variant === 'crest') {
    return (
      <div className={`brand-logo brand-logo--crest brand-logo--${tone} ${className}`}>
        <div className="brand-crest-frame">
          <img
            src={imgSrc}
            alt={`${storeName} logo`}
            className="brand-crest-img"
            onError={() => {
              if (imgSrc !== BRAND_LOGO_SRC) setImgSrc(BRAND_LOGO_SRC);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <span className={`brand-logo brand-logo--horizontal brand-logo--${tone} ${className}`}>
      <ButterflyMark size={44} tone={tone} srcOverride={srcOverride} />
      <span className="brand-logo__text">
        <span className="brand-logo__wordmark">
          {storeName}
          {brandMeaning && <span className="brand-logo__bengali">{brandMeaning}</span>}
        </span>
        {showTagline && brandSubtitle && <span className="brand-logo__sub">{brandSubtitle}</span>}
      </span>
    </span>
  );
};
