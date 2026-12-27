import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { BrandLogo, useBrandIdentity } from './BrandLogo';
import { DesktopNav } from './DesktopNav';
import { MobileNav } from './MobileNav';
import { usePulseOnChange } from './whimsy';
import './Header.css';

export const Header: React.FC = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { customer, wishlistIds, totalCartUnits, openSearch, openCartDrawer } = useStorefrontUI();
  const { storeName } = useBrandIdentity();
  const isWishlistPopping = usePulseOnChange(wishlistIds.length, { onlyIncrease: true });
  const isCartPopping = usePulseOnChange(totalCartUnits, { onlyIncrease: true });

  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <div className="site-header__left">
            <button
              type="button"
              className="site-header__menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu size={22} />
            </button>

            <Link to="/" className="site-header__logo-link" aria-label={`${storeName} Home`}>
              <BrandLogo variant="horizontal" showTagline />
            </Link>
          </div>

          <DesktopNav />

          <div className="site-header__actions">
            <button
              type="button"
              className="site-header__icon-btn"
              onClick={openSearch}
              aria-label="Search products"
              title="Search"
            >
              <Search size={20} />
            </button>

            <Link
              to={customer ? '/account' : '/login'}
              className={`site-header__icon-btn site-header__icon-btn--desktop-only ${
                customer ? 'site-header__icon-btn--authed' : ''
              }`}
              aria-label={customer ? `Account (${customer.fullName})` : 'Log in or Register'}
              title={customer ? `Account · ${customer.fullName}` : 'Log in / Register'}
            >
              <User size={20} />
              {customer && <span className="site-header__online-dot" aria-hidden="true" />}
            </Link>

            <Link
              to="/wishlist"
              className="site-header__icon-btn site-header__icon-btn--desktop-only"
              aria-label={`Wishlist (${wishlistIds.length} items)`}
              title="Wishlist"
            >
              <Heart size={20} />
              {wishlistIds.length > 0 && (
                <span className={`site-header__badge ${isWishlistPopping ? 'whimsy-badge-pop' : ''}`}>
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              className="site-header__icon-btn"
              onClick={openCartDrawer}
              data-cart-header-bag
              aria-label={`Shopping bag (${totalCartUnits} items)`}
              title="Shopping Bag"
            >
              <ShoppingBag size={20} />
              {totalCartUnits > 0 && (
                <span className={`site-header__badge ${isCartPopping ? 'whimsy-badge-pop' : ''}`}>
                  {totalCartUnits}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <MobileNav isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
    </>
  );
};
