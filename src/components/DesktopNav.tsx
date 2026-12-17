import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { useCatalog } from '../context/CatalogContext';

export const DesktopNav: React.FC = () => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLLIElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const { categories } = useCatalog();

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openDropdown = () => {
    cancelCloseTimer();
    setIsDropdownOpen(true);
  };

  const scheduleCloseDropdown = () => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsDropdownOpen(false);
    }, 180);
  };

  const closeImmediately = () => {
    cancelCloseTimer();
    setIsDropdownOpen(false);
  };

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        closeImmediately();
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeImmediately();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      cancelCloseTimer();
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <nav className="desktop-nav" aria-label="Main navigation">
      <ul className="desktop-nav__list">
        {SITE_CONFIG.navigation.map((item) => {
          if (item.hasDropdown) {
            return (
              <li
                ref={dropdownRef}
                key={item.label}
                className="desktop-nav__item desktop-nav__item--dropdown"
                onMouseEnter={openDropdown}
                onMouseLeave={scheduleCloseDropdown}
              >
                <button
                  type="button"
                  className="desktop-nav__link desktop-nav__dropdown-btn"
                  aria-expanded={isDropdownOpen}
                  onClick={() => {
                    cancelCloseTimer();
                    setIsDropdownOpen((prev) => !prev);
                  }}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    size={14}
                    className={`desktop-nav__chevron ${isDropdownOpen ? 'is-open' : ''}`}
                  />
                </button>

                {isDropdownOpen && (
                  <div
                    className="desktop-nav__dropdown"
                    role="menu"
                    onMouseEnter={openDropdown}
                    onMouseLeave={scheduleCloseDropdown}
                  >
                    <div className="desktop-nav__dropdown-grid">
                      {categories.map((category) => (
                        <Link
                          key={category.id}
                          to={`/category/${category.slug}`}
                          className="desktop-nav__dropdown-link"
                          role="menuitem"
                          onClick={closeImmediately}
                        >
                          <span className="desktop-nav__dropdown-name">{category.name}</span>
                          <span className="desktop-nav__dropdown-sub">
                            {category.itemCountLabel}
                          </span>
                        </Link>
                      ))}
                    </div>
                    <div className="desktop-nav__dropdown-footer">
                      <Link to="/trending" onClick={closeImmediately}>
                        Trending Now
                      </Link>
                      <span aria-hidden="true">·</span>
                      <Link to="/collections/blue-dreams" onClick={closeImmediately}>
                        Curated Collections
                      </Link>
                      <span aria-hidden="true">·</span>
                      <Link to="/shop" onClick={closeImmediately}>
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
