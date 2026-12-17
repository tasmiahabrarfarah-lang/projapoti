import React from 'react';
import { ArrowLeft, Info } from 'lucide-react';
import { useStorefrontUI } from '../context/StorefrontUIContext';
import { formatPrice } from '../utils/format';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { ButterflyMark } from '../components/BrandLogo';
import { Button } from '../components/Button';
import './CartPage.css';

export const CheckoutPlaceholderPage: React.FC = () => {
  const { totalCartUnits, cartSubtotal } = useStorefrontUI();

  return (
    <div className="page-container">
      <section className="page-hero page-hero--compact">
        <div className="container">
          <Breadcrumbs
            items={[
              { label: 'Home', to: '/' },
              { label: 'Shopping Bag', to: '/cart' },
              { label: 'Upcoming Checkout' },
            ]}
          />
          <span className="page-hero__eyebrow">
            <ButterflyMark size={18} /> Milestone 3 Boundary
          </span>
          <h1 className="page-hero__title">Checkout Coming Soon</h1>
          <p className="page-hero__desc">
            Your shopping bag is saved in this browser, and full checkout &amp; Bangladesh delivery
            selection will be implemented in the next milestone.
          </p>
        </div>
      </section>

      <section className="section page-body">
        <div className="container">
          <div className="cart-empty">
            <Info size={40} color="#4F92BA" aria-hidden="true" />
            <h2>Checkout Is Not Active Yet</h2>
            <p>
              No payment gateway (bKash, Nagad, or card), Cash on Delivery confirmation, or order
              placement is connected in Milestone 3. Current bag subtotal ({totalCartUnits}{' '}
              {totalCartUnits === 1 ? 'item' : 'items'}): <strong>{formatPrice(cartSubtotal)}</strong>.
            </p>
            <div className="cart-empty__actions">
              <Button to="/cart" variant="primary">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Return to Shopping Bag</span>
              </Button>
              <Button to="/shop" variant="outline">
                Continue Exploring
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
