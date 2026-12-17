import React from 'react';
import { RefreshCw } from 'lucide-react';
import { ButterflyMark } from './BrandLogo';
import { Button } from './Button';

interface CatalogStatusStateProps {
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
}

export const CatalogStatusState: React.FC<CatalogStatusStateProps> = ({
  isLoading,
  error,
  onRetry,
}) => {
  if (isLoading) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <div className="catalog-grid" aria-busy="true" aria-label="Loading Projapoti treasures">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="catalog-skeleton-card">
              <div className="catalog-skeleton-card__img" />
              <div className="catalog-skeleton-card__line catalog-skeleton-card__line--sm" />
              <div className="catalog-skeleton-card__line" />
              <div className="catalog-skeleton-card__line catalog-skeleton-card__line--md" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container" style={{ paddingBlock: '3rem' }}>
        <div className="catalog-empty">
          <ButterflyMark size={44} />
          <h3>Unable to Reach Our Boutique Shelf</h3>
          <p>{error}</p>
          <Button variant="primary" onClick={onRetry}>
            <RefreshCw size={16} aria-hidden="true" />
            <span>Try Again</span>
          </Button>
        </div>
      </div>
    );
  }

  return null;
};
