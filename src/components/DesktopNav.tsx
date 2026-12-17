import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { useCatalog } from '../context/CatalogContext';

export const DesktopNav: React.FC = () => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const { categories } = useCatalog();

  return (
    <nav className="desktop-nav" aria-label="Main navigation">
      <ul className="desktop-nav__list">
        {SITE_CONFIG.navigation.map((item) => {
          if (item.hasDropdown) {
            return (
              <li
                key={item.label}
                className="desktop-nav__item desktop-nav__item--dropdown"
                onMouseEnter={() => setIsDropdownOpen(true)}
                onMouseLeave={() => setIsDropdownOpen(false)}
              >
                <button
                  type="button"
                  className="desktop-nav__link desktop-nav__dropdown-btn"
                  aria-expanded={isDropdownOpen}
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    size={14}
                    className={`desktop-nav__chevron ${isDropdownOpen ? 'is-open' : ''}`}
                  />
                </button>

                {isDropdownOpen && (
                  <div className="desktop-nav__dropdown" role="menu">
                    <div className="desktop-nav__dropdown-grid">
                      {categories.map((category) => (
                        <Link
                          key={category.id}
                          to={`/category/${category.slug}`}
                          className="desktop-nav__dropdown-link"
                          role="menuitem"
                          onClick={() => setIsDropdownOpen(false)}
                        >
                          <span className="desktop-nav__dropdown-name">{category.name}</span>
                          <span className="desktop-nav__dropdown-sub">
                            {category.itemCountLabel}
                          </span>
                        </Link>
                      ))}
                    </div>
                    <div className="desktop-nav__dropdown-footer">
                      <Link to="/trending" onClick={() => setIsDropdownOpen(false)}>
                        Trending Now
                      </Link>
                      <span aria-hidden="true">·</span>
                      <Link to="/collections/blue-dreams" onClick={() => setIsDropdownOpen(false)}>
                        Curated Collections
                      </Link>
                      <span aria-hidden="true">·</span>
                      <Link to="/shop" onClick={() => setIsDropdownOpen(false)}>
                        All Products →
                      </Link>
                    </div>
                  </div>
                )}
              </li>
            );
          }

          return (
            <li key={item.label} className="desktop-nav__item">
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  `desktop-nav__link ${isActive && !item.to.includes('?') ? 'is-active' : ''}`
                }
              >
                {item.label}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
