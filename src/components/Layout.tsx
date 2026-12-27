import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { AnnouncementBar } from './AnnouncementBar';
import { ButterflyMark } from './BrandLogo';
import { CartDrawer } from './CartDrawer';
import { Footer } from './Footer';
import { Header } from './Header';
import { SearchOverlay } from './SearchOverlay';
import { WhimsyFlightLayer } from './whimsy';
import './Toast.css';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const { pathname, search } = useLocation();
  const { toast, isCartDrawerOpen } = useStorefrontUI();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, search]);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <AnnouncementBar />
      <Header />
      <main id="main-content" className="app-main">
        {children}
      </main>
      <Footer />
      <SearchOverlay />
      <CartDrawer />
      <WhimsyFlightLayer />

      {toast && (
        <div
          className={`store-toast ${isCartDrawerOpen ? 'store-toast--drawer-open' : ''}`}
          role="status"
          aria-live="polite"
        >
          <ButterflyMark size={20} />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};
