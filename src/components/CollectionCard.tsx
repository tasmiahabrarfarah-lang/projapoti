import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CuratedCollection } from '../data/collections';
import './CollectionCard.css';

interface CollectionCardProps {
  collection: CuratedCollection;
  featured?: boolean;
}

export const CollectionCard: React.FC<CollectionCardProps> = ({ collection, featured = false }) => {
  return (
    <Link
      to={collection.targetUrl}
      className={`collection-card collection-card--${collection.theme} ${
        featured ? 'collection-card--featured' : ''
      }`}
    >
      <div className="collection-card__media">
        <img
          src={collection.image}
          alt={collection.title}
          loading="lazy"
          className="collection-card__img"
        />
        <span className="collection-card__tag">{collection.tag}</span>
      </div>
      <div className="collection-card__body">
        <p className="collection-card__subtitle">{collection.subtitle}</p>
        <h3 className="collection-card__title">{collection.title}</h3>
        <p className="collection-card__desc">{collection.description}</p>
        <span className="collection-card__cta">
          Explore Collection <ArrowUpRight size={15} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
};
