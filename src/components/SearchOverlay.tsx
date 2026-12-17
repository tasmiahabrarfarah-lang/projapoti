import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { getSearchSuggestions, POPULAR_SEARCH_TERMS } from '../utils/catalog';
import { trackSearch } from '../utils/analytics';
import { formatPrice } from '../utils/format';
import { ButterflyMark } from './BrandLogo';
import './SearchOverlay.css';

export const SearchOverlay: React.FC = () => {
  const { products, categories } = useCatalog();
  const { isSearchOpen, closeSearch } = useStorefrontUI();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isSearchOpen) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSearch();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [isSearchOpen, closeSearch]);

  const trimmed = query.trim();

  const { matchingCategories, matchingSubcategories, matchingProducts } = useMemo(
    () => getSearchSuggestions(products, trimmed, categories),
    [products, trimmed, categories]
  );

  if (!isSearchOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmed) trackSearch(trimmed);
    closeSearch();
    navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop');
  };

  return (
    <div
      className="search-overlay"
      onClick={closeSearch}
      role="dialog"
      aria-modal="true"
      aria-label="Search store"
    >
      <div className="search-overlay__dialog" onClick={(e) => e.stopPropagation()}>
        <form className="search-overlay__form" onSubmit={handleSubmit}>
          <Search size={20} className="search-overlay__icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Mofusand, notebook, blue bracelet, manga, tea..."
            className="search-overlay__input"
            aria-label="Search products and categories"
          />
          {trimmed && (
            <button
              type="button"
              className="search-overlay__clear-text"
              onClick={() => setQuery('')}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            className="search-overlay__close"
            onClick={closeSearch}
            aria-label="Close search"
          >
            <X size={20} />
          </button>
        </form>

        <div className="search-overlay__results">
          {!trimmed && (
            <div className="search-overlay__group">
              <p className="search-overlay__label">Popular Searches</p>
              <div className="search-overlay__pills">
                {POPULAR_SEARCH_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    className="search-overlay__pill search-overlay__pill--suggestion"
                    onClick={() => setQuery(term)}
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(matchingCategories.length > 0 || matchingSubcategories.length > 0) && (
            <div className="search-overlay__group">
              <p className="search-overlay__label">
                {trimmed ? 'Matching Categories & Aisles' : 'Browse Categories'}
              </p>
              <div className="search-overlay__pills">
                {matchingCategories.map((category) => (
                  <Link
                    key={category.id}
                    to={`/category/${category.slug}`}
                    className="search-overlay__pill"
                    onClick={closeSearch}
                  >
                    {category.name}
                  </Link>
                ))}
                {matchingSubcategories.map(({ category, subcategory }) => (
                  <Link
                    key={subcategory.id}
                    to={`/category/${category.slug}?sub=${subcategory.slug}`}
                    className="search-overlay__pill"
                    onClick={closeSearch}
                  >
                    {category.name} · {subcategory.name}
                  </Link>
                ))}
              </div>
            </div>
          )}

          <div className="search-overlay__group">
            <p className="search-overlay__label">
              {trimmed
                ? `Matching Treasures (${matchingProducts.length})`
                : 'Trending & Featured Picks'}
            </p>
            {matchingProducts.length === 0 ? (
              <div className="search-overlay__empty-box">
                <ButterflyMark size={34} />
                <p className="search-overlay__empty">
                  Oops! We couldn&apos;t find &ldquo;{query}&rdquo;. Try another search or explore
                  one of our aisles below.
                </p>
                <div className="search-overlay__pills">
                  {categories.slice(0, 4).map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      className="search-overlay__pill"
                      onClick={closeSearch}
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <div className="search-overlay__list">
                {matchingProducts.map((product) => (
                  <Link
                    key={product.id}
                    to={`/product/${product.slug}`}
                    className="search-overlay__item"
                    onClick={closeSearch}
                  >
                    <img
                      src={product.image}
                      alt={product.name}
                      className="search-overlay__thumb"
                    />
                    <div className="search-overlay__item-info">
                      <span className="search-overlay__item-name">{product.name}</span>
                      <span className="search-overlay__item-meta">
                        {product.brand} · {product.productType} · {formatPrice(product.price)}
                      </span>
                    </div>
                    <ArrowRight
                      size={15}
                      className="search-overlay__item-arrow"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="search-overlay__footer">
            <Link
              to={trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : '/shop'}
              className="search-overlay__view-all"
              onClick={closeSearch}
            >
              {trimmed ? `View all results for "${trimmed}" in Shop →` : 'Browse all in Shop →'}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
