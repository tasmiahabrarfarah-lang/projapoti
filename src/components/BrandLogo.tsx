import React from 'react';
import { SITE_CONFIG } from '../config/site';
import './BrandLogo.css';

export interface ButterflyIconProps {
  className?: string;
  size?: number;
  tone?: 'light' | 'dark';
}

/**
 * Signature delicate Projapoti butterfly mark in pastel sky blue & champagne gold.
 */
export const ButterflyMark: React.FC<ButterflyIconProps> = ({
  className = '',
  size = 34,
  tone = 'light',
}) => {
  const upperWingFill = tone === 'dark' ? '#95C8E8' : '#B9DDF3';
  const lowerWingFill = tone === 'dark' ? '#CFE8F8' : '#E7F4FC';
  const goldStroke = tone === 'dark' ? '#E4CF99' : '#C9A85C';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`projapoti-butterfly ${className}`}
      aria-hidden="true"
    >
      <path
        d="M31 31C26 16 11 10 7.5 15.5C4 21 9.5 31 20 33.8C25 35.1 29.2 33.5 31 31Z"
        fill={upperWingFill}
        stroke={goldStroke}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M33 31C38 16 53 10 56.5 15.5C60 21 54.5 31 44 33.8C39 35.1 34.8 33.5 33 31Z"
        fill={upperWingFill}
        stroke={goldStroke}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M31 33.5C24 35 14 40 16 47.5C18 54.5 28 50.5 30.2 42C30.9 39.2 31.2 36 31 33.5Z"
        fill={lowerWingFill}
        stroke={goldStroke}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M33 33.5C40 35 50 40 48 47.5C46 54.5 36 50.5 33.8 42C33.1 39.2 32.8 36 33 33.5Z"
        fill={lowerWingFill}
        stroke={goldStroke}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Delicate wing veins */}
      <path d="M27 29C22 24 16 21 12 20" stroke={goldStroke} strokeWidth="1" strokeOpacity="0.65" strokeLinecap="round" />
      <path d="M37 29C42 24 48 21 52 20" stroke={goldStroke} strokeWidth="1" strokeOpacity="0.65" strokeLinecap="round" />
      {/* Body & antennae */}
      <ellipse cx="32" cy="35" rx="1.8" ry="9.2" fill={goldStroke} />
      <path d="M31 26C29.5 21.5 26.5 19.2 23.5 19" stroke={goldStroke} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M33 26C34.5 21.5 37.5 19.2 40.5 19" stroke={goldStroke} strokeWidth="1.5" strokeLinecap="round" />
      {/* Subtle 4-point sparkle */}
      <path d="M51 9L52 11.8L54.8 12.8L52 13.8L51 16.6L50 13.8L47.2 12.8L50 11.8Z" fill={goldStroke} />
    </svg>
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
 * Crest variant incorporates the scalloped sky-blue & champagne-gold identity.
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
        <ButterflyMark size={34} tone={tone} />
      </span>
    );
  }

  if (variant === 'crest') {
    return (
      <div className={`brand-logo brand-logo--crest brand-logo--${tone} ${className}`}>
        <div className="brand-crest-frame">
          <img
            src="/images/projapoti-crest.png"
            alt={`${SITE_CONFIG.brand.name} (${SITE_CONFIG.brand.bengaliName}) crest logo`}
            className="brand-crest-img"
          />
        </div>
      </div>
    );
  }

  return (
    <span className={`brand-logo brand-logo--horizontal brand-logo--${tone} ${className}`}>
      <ButterflyMark size={36} tone={tone} />
      <span className="brand-logo__text">
        <span className="brand-logo__wordmark">
          {SITE_CONFIG.brand.name}
          <span className="brand-logo__bengali" lang="bn">
            {SITE_CONFIG.brand.bengaliName}
          </span>
        </span>
        {showTagline && <span className="brand-logo__sub">{SITE_CONFIG.brand.subtitle}</span>}
      </span>
    </span>
  );
};
