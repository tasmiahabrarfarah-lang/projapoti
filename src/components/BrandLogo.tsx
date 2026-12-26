import React from 'react';
import { SITE_CONFIG } from '../config/site';
import './BrandLogo.css';

export interface ButterflyIconProps {
  className?: string;
  size?: number;
  tone?: 'light' | 'dark';
}

export const BRAND_LOGO_SRC = '/images/final_logo.png';

/**
 * Signature Projapoti logo mark (latest circular cat & butterfly watercolor emblem).
 */
export const ButterflyMark: React.FC<ButterflyIconProps> = ({
  className = '',
  size = 38,
}) => {
  return (
    <img
      src={BRAND_LOGO_SRC}
      alt=""
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`projapoti-butterfly ${className}`}
      aria-hidden="true"
      draggable={false}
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
}

/**
 * Reusable Projapoti brand logo supporting light & dark backgrounds.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'horizontal',
  tone = 'light',
  showTagline = false,
  className = '',
}) => {
  if (variant === 'mark') {
    return (
      <span className={`brand-logo brand-logo--mark brand-logo--${tone} ${className}`}>
        <ButterflyMark size={38} tone={tone} />
      </span>
    );
  }

  if (variant === 'crest') {
    return (
      <div className={`brand-logo brand-logo--crest brand-logo--${tone} ${className}`}>
        <div className="brand-crest-frame">
          <img
            src={BRAND_LOGO_SRC}
            alt={`${SITE_CONFIG.brand.name} logo`}
            className="brand-crest-img"
          />
        </div>
      </div>
    );
  }

  return (
    <span className={`brand-logo brand-logo--horizontal brand-logo--${tone} ${className}`}>
      <ButterflyMark size={44} tone={tone} />
      <span className="brand-logo__text">
        <span className="brand-logo__wordmark">
          {SITE_CONFIG.brand.name}
          <span className="brand-logo__bengali">
            {SITE_CONFIG.brand.meaning}
          </span>
        </span>
        {showTagline && <span className="brand-logo__sub">{SITE_CONFIG.brand.subtitle}</span>}
      </span>
    </span>
  );
};
