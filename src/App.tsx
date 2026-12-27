import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CatalogProvider } from './context/CatalogContext';
import { StorefrontUIProvider } from './context/StorefrontUIContext';
import { Layout } from './components/Layout';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CategoryPage } from './pages/CategoryPage';
import { CollectionPage } from './pages/CollectionPage';
import { ButterflyMark, useBrandIdentity } from './components/BrandLogo';
import { Button } from './components/Button';
import {
  FloatingButterfly,
  SparklePoint,
  TwinklingSparkles,
} from './components/whimsy';
import { RouteSeoDefaults } from './utils/seo';
import { initAnalyticsAndVerification, trackPageView } from './utils/analytics';

// Lazy-loaded admin workspace & secondary customer pages for smaller initial homepage bundle
const AdminDashboardPage = lazy(() =>
  import('./admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminLoginPage = lazy(() =>
  import('./admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminResetPasswordPage = lazy(() =>
  import('./admin/AdminResetPasswordPage').then((m) => ({ default: m.AdminResetPasswordPage }))
);
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const CartPage = lazy(() => import('./pages/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const InfoPage = lazy(() => import('./pages/InfoPage').then((m) => ({ default: m.InfoPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const OrderConfirmationPage = lazy(() =>
  import('./pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage }))
);
const OrderDetailPage = lazy(() =>
  import('./pages/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ResetPasswordPage = lazy(() =>
  import('./pages/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage }))
);
const SpotlightPage = lazy(() =>
  import('./pages/SpotlightPage').then((m) => ({ default: m.SpotlightPage }))
);
const WishlistPage = lazy(() =>
  import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);

const RouteLoadingFallback: React.FC = () => {
  const { storeName } = useBrandIdentity();
  return (
    <div
      style={{
        minHeight: '45vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '0.75rem',
        color: 'var(--color-slate-500)',
      }}
      role="status"
      aria-live="polite"
    >
      <span className="whimsy-loading-butterfly">
        <ButterflyMark size={36} />
      </span>
      <span>Loading {storeName}...</span>
    </div>
  );
};

const ConnectedRouteSeoDefaults: React.FC = () => {
  const { storeName } = useBrandIdentity();
  return <RouteSeoDefaults siteName={storeName} />;
};

const AnalyticsTracker: React.FC = () => {
  const { pathname, search } = useLocation();
  useEffect(() => {
    initAnalyticsAndVerification();
  }, []);
  useEffect(() => {
    trackPageView(`${pathname}${search}`);
  }, [pathname, search]);
  return null;
};

const NOT_FOUND_SPARKLES: SparklePoint[] = [
  { top: '14%', left: '14%', size: 12, duration: 4.4, delay: -0.8 },
  { top: '18%', right: '14%', size: 11, duration: 5.3, delay: -2.6, alt: true },
];

const NotFoundPage: React.FC = () => (
  <section className="section">
    <div className="container">
      <div className="not-found-card">
        <TwinklingSparkles points={NOT_FOUND_SPARKLES} />
        <FloatingButterfly
          size={44}
          palette="sky"
          mode="drift-c"
          duration={9.8}
          wingDuration={2.0}
          interactive
          ariaLabel="Tap to flutter the wandering butterfly"
        />
        <h1>Page Not Found</h1>
        <p>
          That little butterfly drifted elsewhere. Let&apos;s bring you back to our main aisles.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Button to="/" variant="primary">
            Return Home
          </Button>
          <Button to="/shop" variant="outline">
            Explore Shop
          </Button>
        </div>
      </div>
    </div>
  </section>
);

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AnalyticsTracker />
      <CatalogProvider>
        <ConnectedRouteSeoDefaults />
        <AdminAuthProvider>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin/reset-password" element={<AdminResetPasswordPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route
                path="*"
                element={
                  <StorefrontUIProvider>
                    <Layout>
                      <Suspense fallback={<RouteLoadingFallback />}>
                        <Routes>
                          <Route path="/" element={<HomePage />} />
                          <Route path="/shop" element={<ShopPage />} />
                          <Route path="/product/:slug" element={<ProductDetailPage />} />
                          <Route path="/category/:slug" element={<CategoryPage />} />
                          <Route path="/collections/:slug" element={<CollectionPage />} />
                          <Route path="/new-arrivals" element={<SpotlightPage mode="new-arrivals" />} />
                          <Route path="/bestsellers" element={<SpotlightPage mode="bestsellers" />} />
                          <Route path="/trending" element={<SpotlightPage mode="trending" />} />
                          <Route path="/featured" element={<SpotlightPage mode="featured" />} />
                          <Route path="/wishlist" element={<WishlistPage />} />
                          <Route path="/cart" element={<CartPage />} />
                          <Route path="/checkout" element={<CheckoutPage />} />
                          <Route path="/checkout-preview" element={<Navigate to="/checkout" replace />} />
                          <Route
                            path="/order-confirmation/:orderNumber"
                            element={<OrderConfirmationPage />}
                          />
                          <Route path="/orders/:orderNumber" element={<OrderDetailPage />} />
                          <Route path="/register" element={<RegisterPage />} />
                          <Route path="/login" element={<LoginPage />} />
                          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                          <Route path="/reset-password" element={<ResetPasswordPage />} />
                          <Route path="/account" element={<AccountPage />} />
                          <Route path="/about" element={<AboutPage />} />
                          <Route path="/contact" element={<ContactPage />} />
                          <Route path="/info/:topic" element={<InfoPage />} />
                          <Route path="*" element={<NotFoundPage />} />
                        </Routes>
                      </Suspense>
                    </Layout>
                  </StorefrontUIProvider>
                }
              />
            </Routes>
          </Suspense>
        </AdminAuthProvider>
      </CatalogProvider>
    </BrowserRouter>
  );
};

export default App;
