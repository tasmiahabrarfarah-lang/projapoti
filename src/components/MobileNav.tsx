import React, { useEffect } from 'react';
import { ChevronRight, Heart, ShoppingBag, User, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SITE_CONFIG } from '../config/site';
import { useCatalog } from '../context/CatalogContext';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { BrandLogo, useBrandIdentity } from './BrandLogo';

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ isOpen, onClose }) => {
  const { categories } = useCatalog();
  const { customer, wishlistIds, totalCartUnits } = useStorefrontUI();
  const { tagline, address } = useBrandIdentity();

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="mobile-nav-backdrop" onClick={onClose} role="presentation">
      <aside className="mobile-nav" onClick={(e) => e.stopPropagation()} aria-label="Mobile menu">
        <div className="mobile-nav__header">
          <BrandLogo variant="horizontal" />
          <button
            type="button"
            className="mobile-nav__close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="mobile-nav__body">
          <p className="mobile-nav__section-label">Explore</p>
          <ul className="mobile-nav__links">
            {SITE_CONFIG.navigation
              .filter((item) => !item.hasDropdown)
              .map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className="mobile-nav__link" onClick={onClose}>
                    <span>{item.label}</span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            <li>
              <Link to="/contact" className="mobile-nav__link" onClick={onClose}>
                <span>Contact Us</span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>
          </ul>

          <p className="mobile-nav__section-label">Categories</p>
          <ul className="mobile-nav__cats">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  to={`/category/${category.slug}`}
                  className="mobile-nav__cat-pill"
                  onClick={onClose}
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>

          <div className="mobile-nav__actions">
            <Link to="/wishlist" className="mobile-nav__action-btn" onClick={onClose}>
              <Heart size={16} />
              <span>Wishlist ({wishlistIds.length})</span>
            </Link>
            <Link to="/cart" className="mobile-nav__action-btn" onClick={onClose}>
              <ShoppingBag size={16} />
              <span>Bag ({totalCartUnits})</span>
            </Link>
            <Link
              to={customer ? '/account' : '/login'}
              className="mobile-nav__action-btn"
              style={{ gridColumn: '1 / -1' }}
              onClick={onClose}
            >
              <User size={16} />
              <span>{customer ? `Account (${customer.fullName.split(' ')[0]})` : 'Log In / Register'}</span>
            </Link>
          </div>
        </nav>

        <div className="mobile-nav__footer">
          <p>{tagline}</p>
          <span>{address}</span>
        </div>
      </aside>
    </div>
  );
};
