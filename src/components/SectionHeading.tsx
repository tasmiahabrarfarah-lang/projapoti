import React from 'react';
import { ButterflyMark, GoldSparkle } from './BrandLogo';
import './SectionHeading.css';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
  showMotif?: boolean;
  action?: React.ReactNode;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  showMotif = true,
  action,
}) => {
  return (
    <div className={`section-heading section-heading--${align}`}>
      <div className="section-heading__copy">
        {eyebrow && (
          <span className="section-heading__eyebrow">
            <GoldSparkle size={11} className="section-heading__sparkle" />
            {eyebrow}
            <GoldSparkle size={11} className="section-heading__sparkle" />
          </span>
        )}
        <h2 className="section-heading__title">{title}</h2>
        {showMotif && align === 'center' && (
          <div className="gold-divider section-heading__divider" aria-hidden="true">
            <ButterflyMark size={20} />
          </div>
        )}
        {subtitle && <p className="section-heading__subtitle">{subtitle}</p>}
      </div>
      {action && <div className="section-heading__action">{action}</div>}
    </div>
  );
};
