import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CatalogProvider } from './context/CatalogContext';
import { StorefrontUIProvider } from './context/StorefrontUIContext';
import { Layout } from './components/Layout';
import { AboutPage } from './pages/AboutPage';
import { AccountPage } from './pages/AccountPage';
import { CartPage } from './pages/CartPage';
import { CategoryPage } from './pages/CategoryPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CollectionPage } from './pages/CollectionPage';
import { ContactPage } from './pages/ContactPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HomePage } from './pages/HomePage';
import { InfoPage } from './pages/InfoPage';
import { LoginPage } from './pages/LoginPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ShopPage } from './pages/ShopPage';
import { SpotlightPage } from './pages/SpotlightPage';
import { WishlistPage } from './pages/WishlistPage';
import { ButterflyMark } from './components/BrandLogo';
import { Button } from './components/Button';

const NotFoundPage: React.FC = () => (
  <section className="section">
    <div className="container">
      <div className="not-found-card">
        <ButterflyMark size={46} />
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
      <CatalogProvider>
        <StorefrontUIProvider>
          <Layout>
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
          </Layout>
        </StorefrontUIProvider>
      </CatalogProvider>
    </BrowserRouter>
  );
};

export default App;
