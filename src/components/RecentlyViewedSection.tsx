import React from 'react';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { ProductCard } from './ProductCard';
import { SectionHeading } from './SectionHeading';
import './ProductRecommendations.css';

interface RecentlyViewedSectionProps {
  excludeProductId?: string;
  limit?: number;
  title?: string;
  compact?: boolean;
}

export const RecentlyViewedSection: React.FC<RecentlyViewedSectionProps> = ({
  excludeProductId,
  limit = 4,
  title = 'Recently Viewed Treasures',
  compact = false,
}) => {
  const { recentlyViewedProducts } = useStorefrontUI();

  const items = recentlyViewedProducts
    .filter((p) => p.id !== excludeProductId)
    .slice(0, limit);

  if (items.length === 0) return null;

  return (
    <section
      className={compact ? 'recently-viewed-compact' : 'section section-cream'}
      aria-labelledby="recently-viewed-heading"
    >
      <div className={compact ? '' : 'container'}>
        <SectionHeading
          align="left"
          eyebrow="Your Browsing Trail"
          title={title}
          showMotif={false}
        />
        <div className="recommendations-grid" id="recently-viewed-heading">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
};
