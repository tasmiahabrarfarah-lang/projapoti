import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Category } from '../data/categories';
import './CategoryCard.css';

interface CategoryCardProps {
  category: Category;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ category }) => {
  return (
    <Link to={`/category/${category.slug}`} className={`category-card category-card--${category.accentTint}`}>
      <div className="category-card__media">
        <img
          src={category.image}
          alt={category.name}
          loading="lazy"
          className="category-card__img"
        />
      </div>
      <div className="category-card__content">
        <span className="category-card__bengali" lang="bn">
          {category.bengaliTag}
        </span>
        <h3 className="category-card__title">{category.name}</h3>
        <div className="category-card__subrow">
          <span className="category-card__count">{category.itemCountLabel}</span>
          <span className="category-card__arrow" aria-hidden="true">
            <ArrowRight size={14} />
          </span>
        </div>
      </div>
    </Link>
  );
};
