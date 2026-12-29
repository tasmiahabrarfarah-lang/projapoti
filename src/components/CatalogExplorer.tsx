import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCatalog } from '../context/CatalogContext';
import { PRODUCT_COLOR_OPTIONS } from '../data/products';
import { Product, ProductColor } from '../types/catalog';
import {
  AvailabilityFilter,
  detectPricePreset,
  filterProducts,
  getPricePresetBounds,
  POPULAR_SEARCH_TERMS,
  PricePresetKey,
  SortOption,
  sortProducts,
} from '../utils/catalog';
import { ButterflyMark } from './BrandLogo';
import { Button } from './Button';
import { ProductCard } from './ProductCard';
import './CatalogExplorer.css';

const PAGE_SIZE = 12;

interface CatalogExplorerProps {
  products: Product[];
  lockedCategorySlug?: string;
  collectionSlug?: string;
  defaultSort?: SortOption;
  hideCategoryQuickLinks?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
}

export const CatalogExplorer: React.FC<CatalogExplorerProps> = ({
  products,
  lockedCategorySlug,
  collectionSlug,
  defaultSort = 'featured',
  hideCategoryQuickLinks = false,
  emptyTitle = 'Oops! This little treasure seems to be hiding.',
  emptyMessage = "We couldn't find any treasures matching those filters. Try another search or clear a filter below.",
}) => {
  const { categories, getCategoryBySlug } = useCatalog();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // Read URL parameters cleanly (supporting both `q` and Milestone 1 `search` param)
  const searchQuery = searchParams.get('q') ?? searchParams.get('search') ?? '';
  const selectedCategory = lockedCategorySlug ?? searchParams.get('category') ?? 'all';
  const selectedSubcategory = searchParams.get('sub') ?? 'all';
  const minPriceParam = searchParams.get('minPrice') ?? '';
  const maxPriceParam = searchParams.get('maxPrice') ?? '';
  const selectedBrand = searchParams.get('brand') ?? 'all';
  const selectedColor = (searchParams.get('color') as ProductColor | 'all') ?? 'all';
  const selectedType = searchParams.get('type') ?? 'all';
  const availability = (searchParams.get('stock') as AvailabilityFilter) ?? 'all';
  const sortParam = searchParams.get('sort') as SortOption | null;
  const sortBy: SortOption =
    sortParam &&
    ['featured', 'popularity', 'bestselling', 'newest', 'price-asc', 'price-desc'].includes(
      sortParam
    )
      ? sortParam
      : defaultSort;
  const currentPage = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchDraft, setSearchDraft] = useState(searchQuery);

  useEffect(() => {
    setSearchDraft(searchQuery);
  }, [searchQuery]);

  // Brief subtle loading transition on page change for predictable catalog feel
  const triggerBriefTransition = () => {
    setIsTransitioning(true);
    window.setTimeout(() => setIsTransitioning(false), 160);
  };

  const updateParams = (
    updates: Record<string, string | null>,
    options: { resetPage?: boolean } = { resetPage: true }
  ) => {
    const next = new URLSearchParams(searchParams);
    next.delete('search');

    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === 'all') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }

    if (options.resetPage !== false) {
      next.delete('page');
    }

    setSearchParams(next, { replace: true });
  };

  // Scope products for relevant filter options (brands, types, subcategories)
  const scopedBaseProducts = useMemo(() => {
    return filterProducts(
      products,
      {
        categorySlug:
          lockedCategorySlug ?? (selectedCategory !== 'all' ? selectedCategory : undefined),
        collectionSlug,
      },
      categories
    );
  }, [products, lockedCategorySlug, selectedCategory, collectionSlug, categories]);

  const availableBrands = useMemo(
    () => Array.from(new Set(scopedBaseProducts.map((p) => p.brand).filter(Boolean))).sort(),
    [scopedBaseProducts]
  );

  const availableTypes = useMemo(
    () => Array.from(new Set(scopedBaseProducts.map((p) => p.productType).filter(Boolean))).sort(),
    [scopedBaseProducts]
  );

  const activeCategoryObj =
    selectedCategory !== 'all' ? getCategoryBySlug(selectedCategory) : undefined;

  const parsedMin = minPriceParam !== '' ? Number(minPriceParam) : null;
  const parsedMax = maxPriceParam !== '' ? Number(maxPriceParam) : null;
  const activePricePreset = detectPricePreset(minPriceParam, maxPriceParam);

  const filteredAndSorted = useMemo(() => {
    const filtered = filterProducts(
      products,
      {
        searchQuery,
        categorySlug: selectedCategory,
        subcategorySlug: selectedSubcategory,
        collectionSlug,
        minPrice: parsedMin,
        maxPrice: parsedMax,
        brand: selectedBrand,
        color: selectedColor,
        productType: selectedType,
        availability,
      },
      categories
    );
    return sortProducts(filtered, sortBy);
  }, [
    products,
    categories,
    searchQuery,
    selectedCategory,
    selectedSubcategory,
    collectionSlug,
    parsedMin,
    parsedMax,
    selectedBrand,
    selectedColor,
    selectedType,
    availability,
    sortBy,
  ]);

  const totalResults = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredAndSorted.slice(start, start + PAGE_SIZE);
  }, [filteredAndSorted, safePage]);

  const startIndex = totalResults === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const endIndex = Math.min(safePage * PAGE_SIZE, totalResults);

  // Active filter chips
  const activeChips: { key: string; label: string; onClear: () => void }[] = [];
  if (searchQuery.trim()) {
    activeChips.push({
      key: 'q',
      label: `Search: "${searchQuery.trim()}"`,
      onClear: () => updateParams({ q: null }),
    });
  }
  if (!lockedCategorySlug && selectedCategory !== 'all') {
    activeChips.push({
      key: 'category',
      label: `Category: ${activeCategoryObj?.name ?? selectedCategory}`,
      onClear: () => updateParams({ category: null, sub: null }),
    });
  }
  if (selectedSubcategory !== 'all' && activeCategoryObj) {
    const subObj = activeCategoryObj.subcategories.find((s) => s.slug === selectedSubcategory);
    activeChips.push({
      key: 'sub',
      label: `Aisle: ${subObj?.name ?? selectedSubcategory}`,
      onClear: () => updateParams({ sub: null }),
    });
  }
  if (minPriceParam || maxPriceParam) {
    const priceLabel =
      minPriceParam && maxPriceParam
        ? `$${minPriceParam} – $${maxPriceParam}`
        : minPriceParam
          ? `From $${minPriceParam}`
          : `Under $${maxPriceParam}`;
    activeChips.push({
      key: 'price',
      label: `Price: ${priceLabel}`,
      onClear: () => updateParams({ minPrice: null, maxPrice: null }),
    });
  }
  if (selectedBrand !== 'all') {
    activeChips.push({
      key: 'brand',
      label: `Brand: ${selectedBrand}`,
      onClear: () => updateParams({ brand: null }),
    });
  }
  if (selectedColor !== 'all') {
    activeChips.push({
      key: 'color',
      label: `Color: ${selectedColor}`,
      onClear: () => updateParams({ color: null }),
    });
  }
  if (selectedType !== 'all') {
    activeChips.push({
      key: 'type',
      label: `Type: ${selectedType}`,
      onClear: () => updateParams({ type: null }),
    });
  }
  if (availability !== 'all') {
    activeChips.push({
      key: 'stock',
      label: availability === 'in_stock' ? 'In Stock Only' : 'Out of Stock / Coming Soon',
      onClear: () => updateParams({ stock: null }),
    });
  }

  const resetAllFilters = () => {
    const next = new URLSearchParams();
    if (sortBy !== defaultSort) next.set('sort', sortBy);
    setSearchParams(next, { replace: true });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParams({ q: searchDraft.trim() || null });
  };

  const handlePresetClick = (preset: PricePresetKey) => {
    if (preset === 'all') {
      updateParams({ minPrice: null, maxPrice: null });
      return;
    }
    const { min, max } = getPricePresetBounds(preset);
    updateParams({
      minPrice: min !== undefined ? String(min) : null,
      maxPrice: max !== undefined ? String(max) : null,
    });
  };

  const handlePageChange = (page: number) => {
    triggerBriefTransition();
    updateParams({ page: page > 1 ? String(page) : null }, { resetPage: false });
    window.scrollTo({ top: 180, behavior: 'smooth' });
  };

  const renderFilterControls = () => (
    <div className="catalog-filters">
      <div className="catalog-filters__header">
        <h3>Filter Treasures</h3>
        {activeChips.length > 0 && (
          <button type="button" className="catalog-filters__clear" onClick={resetAllFilters}>
            Clear All ({activeChips.length})
          </button>
        )}
      </div>

      {/* Category Filter */}
      {!lockedCategorySlug && (
        <div className="catalog-filter-group">
          <p className="catalog-filter-group__title">Category</p>
          <div className="catalog-filter-options">
            <label className="catalog-radio">
              <input
                type="radio"
                name="category"
                checked={selectedCategory === 'all'}
                onChange={() => updateParams({ category: null, sub: null, type: null })}
              />
              <span>All Categories</span>
            </label>
            {categories.map((category) => (
              <label key={category.id} className="catalog-radio">
                <input
                  type="radio"
                  name="category"
                  checked={selectedCategory === category.slug}
                  onChange={() => updateParams({ category: category.slug, sub: null, type: null })}
                />
                <span>{category.name}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Subcategory Filter (when a category is active) */}
      {activeCategoryObj && activeCategoryObj.subcategories.length > 0 && (
        <div className="catalog-filter-group">
          <label htmlFor="subcat-select" className="catalog-filter-group__title">
            Subcategory
          </label>
          <select
            id="subcat-select"
            value={selectedSubcategory}
            onChange={(e) => updateParams({ sub: e.target.value })}
            className="catalog-select"
          >
            <option value="all">All {activeCategoryObj.name}</option>
            {activeCategoryObj.subcategories.map((sub) => (
              <option key={sub.id} value={sub.slug}>
                {sub.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Price Range: Presets + Custom Min/Max */}
      <div className="catalog-filter-group">
        <p className="catalog-filter-group__title">Price Range (USD)</p>
        <div className="catalog-filter-options">
          {[
            { value: 'all', label: 'All Prices' },
            { value: 'under-10', label: 'Under $10' },
            { value: '10-20', label: '$10 – $20' },
            { value: '20-35', label: '$20 – $35' },
            { value: 'over-35', label: 'Above $35' },
          ].map((option) => (
            <label key={option.value} className="catalog-radio">
              <input
                type="radio"
                name="pricePreset"
                checked={activePricePreset === option.value}
                onChange={() => handlePresetClick(option.value as PricePresetKey)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>

        <div className="catalog-price-custom">
          <div className="catalog-price-custom__field">
            <label htmlFor="min-price-input">Min $</label>
            <input
              id="min-price-input"
              type="number"
              min={0}
              step={1}
              placeholder="0"
              value={minPriceParam}
              onChange={(e) => updateParams({ minPrice: e.target.value || null })}
            />
          </div>
          <span className="catalog-price-custom__dash" aria-hidden="true">
            –
          </span>
          <div className="catalog-price-custom__field">
            <label htmlFor="max-price-input">Max $</label>
            <input
              id="max-price-input"
              type="number"
              min={0}
              step={1}
              placeholder="60"
              value={maxPriceParam}
              onChange={(e) => updateParams({ maxPrice: e.target.value || null })}
            />
          </div>
        </div>
      </div>

      {/* Product Type */}
      {availableTypes.length > 1 && (
        <div className="catalog-filter-group">
          <label htmlFor="type-filter" className="catalog-filter-group__title">
            Product Type
          </label>
          <select
            id="type-filter"
            value={selectedType}
            onChange={(e) => updateParams({ type: e.target.value })}
            className="catalog-select"
          >
            <option value="all">All Types</option>
            {availableTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Brand */}
      {availableBrands.length > 1 && (
        <div className="catalog-filter-group">
          <label htmlFor="brand-filter" className="catalog-filter-group__title">
            Brand
          </label>
          <select
            id="brand-filter"
            value={selectedBrand}
            onChange={(e) => updateParams({ brand: e.target.value })}
            className="catalog-select"
          >
            <option value="all">All Brands</option>
            {availableBrands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Color */}
      <div className="catalog-filter-group">
        <p className="catalog-filter-group__title">Color</p>
        <div className="catalog-color-pills">
          <button
            type="button"
            className={`catalog-color-pill ${selectedColor === 'all' ? 'is-active' : ''}`}
            onClick={() => updateParams({ color: null })}
          >
            All
          </button>
          {PRODUCT_COLOR_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`catalog-color-pill ${selectedColor === option.value ? 'is-active' : ''}`}
              onClick={() =>
                updateParams({ color: selectedColor === option.value ? null : option.value })
              }
            >
              <span
                className="catalog-color-swatch"
                style={{ background: option.swatch }}
                aria-hidden="true"
              />
              <span>{option.value}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Availability */}
      <div className="catalog-filter-group">
        <p className="catalog-filter-group__title">Availability</p>
        <div className="catalog-filter-options">
          {[
            { value: 'all', label: 'All Items' },
            { value: 'in_stock', label: 'In Stock' },
            { value: 'out_of_stock', label: 'Out of Stock / Coming Soon' },
          ].map((option) => (
            <label key={option.value} className="catalog-radio">
              <input
                type="radio"
                name="availability"
                checked={availability === option.value}
                onChange={() => updateParams({ stock: option.value })}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="catalog-explorer">
      {/* Compact Category Navigation Ribbon */}
      {!lockedCategorySlug && !hideCategoryQuickLinks && (
        <div className="catalog-category-ribbon" aria-label="Quick category navigation">
          <button
            type="button"
            className={`catalog-ribbon-pill ${selectedCategory === 'all' ? 'is-active' : ''}`}
            onClick={() => updateParams({ category: null, sub: null })}
          >
            All Treasures
          </button>
          {categories.map((category) => (
            <Link
              key={category.id}
              to={`/category/${category.slug}`}
              className={`catalog-ribbon-pill ${
                selectedCategory === category.slug ? 'is-active' : ''
              }`}
            >
              {category.name}
            </Link>
          ))}
        </div>
      )}

      {/* Subcategory Quick Pills when viewing a specific category */}
      {activeCategoryObj && (
        <div className="catalog-subcat-ribbon" aria-label={`${activeCategoryObj.name} subcategories`}>
          <button
            type="button"
            className={`catalog-subcat-pill ${selectedSubcategory === 'all' ? 'is-active' : ''}`}
            onClick={() => updateParams({ sub: null })}
          >
            All {activeCategoryObj.name}
          </button>
          {activeCategoryObj.subcategories.map((sub) => (
            <button
              key={sub.id}
              type="button"
              className={`catalog-subcat-pill ${
                selectedSubcategory === sub.slug ? 'is-active' : ''
              }`}
              onClick={() =>
                updateParams({ sub: selectedSubcategory === sub.slug ? null : sub.slug })
              }
            >
              {sub.name}
            </button>
          ))}
        </div>
      )}

      {/* Inline Search + Suggestions Bar */}
      <div className="catalog-search-bar">
        <form className="catalog-search-form" onSubmit={handleSearchSubmit}>
          <Search size={18} className="catalog-search-form__icon" aria-hidden="true" />
          <label htmlFor="catalog-inline-search" className="sr-only">
            Search catalog
          </label>
          <input
            id="catalog-inline-search"
            type="search"
            value={searchDraft}
            onChange={(e) => {
              const val = e.target.value;
              setSearchDraft(val);
              updateParams({ q: val.trim() || null });
            }}
            placeholder="Search by product name, brand (e.g. Mofusand), category, color, or tag..."
            className="catalog-search-form__input"
          />
          {searchDraft && (
            <button
              type="button"
              className="catalog-search-form__clear"
              onClick={() => {
                setSearchDraft('');
                updateParams({ q: null });
              }}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </form>
        <div className="catalog-search-suggestions" aria-label="Popular search terms">
          <span className="catalog-search-suggestions__label">Try:</span>
          {POPULAR_SEARCH_TERMS.slice(0, 5).map((term) => (
            <button
              key={term}
              type="button"
              className="catalog-search-suggestions__chip"
              onClick={() => {
                setSearchDraft(term);
                updateParams({ q: term });
              }}
            >
              {term}
            </button>
          ))}
        </div>
      </div>

      {/* Top Toolbar */}
      <div className="catalog-toolbar">
        <div className="catalog-toolbar__left">
          <button
            type="button"
            className="catalog-mobile-filter-btn"
            onClick={() => setMobileFiltersOpen(true)}
          >
            <SlidersHorizontal size={16} />
            <span>Filters{activeChips.length > 0 ? ` (${activeChips.length})` : ''}</span>
          </button>
          <p className="catalog-count" aria-live="polite">
            {totalResults === 0 ? (
              '0 treasures found'
            ) : (
              <>
                Showing <strong>{startIndex}–{endIndex}</strong> of{' '}
                <strong>{totalResults}</strong> {totalResults === 1 ? 'treasure' : 'treasures'}
              </>
            )}
          </p>
        </div>

        <div className="catalog-sort">
          <label htmlFor="sort-select" className="catalog-sort__label">
            Sort by:
          </label>
          <select
            id="sort-select"
            value={sortBy}
            onChange={(e) => updateParams({ sort: e.target.value })}
            className="catalog-select catalog-select--inline"
          >
            <option value="featured">Featured</option>
            <option value="popularity">Popularity</option>
            <option value="bestselling">Bestselling</option>
            <option value="newest">Newest First</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeChips.length > 0 && (
        <div className="catalog-active-filters" aria-label="Active filters">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              className="catalog-active-chip"
              onClick={chip.onClear}
              aria-label={`Remove filter ${chip.label}`}
            >
              <span>{chip.label}</span>
              <X size={13} aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="catalog-active-clear-all" onClick={resetAllFilters}>
            Clear All Filters
          </button>
        </div>
      )}

      {/* Main Layout: Sidebar + Grid */}
      <div className="catalog-layout">
        <aside className="catalog-sidebar" aria-label="Product filters">
          {renderFilterControls()}
        </aside>

        <div className="catalog-results">
          {isTransitioning ? (
            <div className="catalog-grid" aria-busy="true" aria-label="Loading products">
              {Array.from({ length: Math.min(8, PAGE_SIZE) }).map((_, idx) => (
                <div key={idx} className="catalog-skeleton-card">
                  <div className="catalog-skeleton-card__img" />
                  <div className="catalog-skeleton-card__line catalog-skeleton-card__line--sm" />
                  <div className="catalog-skeleton-card__line" />
                  <div className="catalog-skeleton-card__line catalog-skeleton-card__line--md" />
                </div>
              ))}
            </div>
          ) : paginatedProducts.length === 0 ? (
            <div className="catalog-empty">
              <ButterflyMark size={44} />
              <h3>{emptyTitle}</h3>
              <p>{emptyMessage}</p>
              <div className="catalog-empty__actions">
                {activeChips.length > 0 && (
                  <Button variant="primary" onClick={resetAllFilters}>
                    Clear All Filters
                  </Button>
                )}
                <Button to="/shop" variant="outline">
                  Return to Full Shop
                </Button>
              </div>
              <div className="catalog-empty__suggestions">
                <span>Explore popular aisles:</span>
                <div className="catalog-empty__pills">
                  {categories.slice(0, 5).map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      className="catalog-empty__pill"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="catalog-grid">
                {paginatedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <nav className="catalog-pagination" aria-label="Product pages">
                  <button
                    type="button"
                    className="catalog-page-btn"
                    disabled={safePage <= 1}
                    onClick={() => handlePageChange(safePage - 1)}
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  <div className="catalog-page-numbers">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        className={`catalog-page-num ${pageNum === safePage ? 'is-active' : ''}`}
                        onClick={() => handlePageChange(pageNum)}
                        aria-current={pageNum === safePage ? 'page' : undefined}
                      >
                        {pageNum}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className="catalog-page-btn"
                    disabled={safePage >= totalPages}
                    onClick={() => handlePageChange(safePage + 1)}
                  >
                    <span>Next</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div
          className="catalog-mobile-backdrop"
          onClick={() => setMobileFiltersOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Filter products"
        >
          <div className="catalog-mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="catalog-mobile-sheet__top">
              <span>Filters</span>
              <button
                type="button"
                className="catalog-mobile-sheet__close"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                <X size={18} />
              </button>
            </div>
            {renderFilterControls()}
            <div className="catalog-mobile-sheet__apply">
              <Button fullWidth variant="primary" onClick={() => setMobileFiltersOpen(false)}>
                View {totalResults} {totalResults === 1 ? 'Treasure' : 'Treasures'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
