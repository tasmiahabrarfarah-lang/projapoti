import React from 'react';
import { ArrowRight, Info, Truck } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { formatPrice } from '../utils/format';
import { Button } from './Button';
import './CartComponents.css';

interface CartSummaryProps {
  totalUnits: number;
  subtotal: number;
}

export const CartSummary: React.FC<CartSummaryProps> = ({ totalUnits, subtotal }) => {
  return (
    <aside className="cart-summary" aria-label="Order summary">
      <h2 className="cart-summary__title">Bag Summary</h2>

      <div className="cart-summary__rows">
        <div className="cart-summary__row">
          <span>Items ({totalUnits})</span>
          <strong>{formatPrice(subtotal)}</strong>
        </div>
        <div className="cart-summary__row">
          <span>Estimated Delivery</span>
          <span className="cart-summary__muted">Calculated at checkout</span>
        </div>
        <div className="cart-summary__divider" />
        <div className="cart-summary__total">
          <span>Total Before Delivery</span>
          <strong>{formatPrice(subtotal)}</strong>
        </div>
      </div>

      <div className="cart-summary__delivery-box">
        <Truck size={16} aria-hidden="true" />
        <div>
          <strong>{SITE_CONFIG.delivery.summary}</strong>
          <p>{SITE_CONFIG.delivery.feeNotice}</p>
        </div>
      </div>

      <div className="cart-summary__actions">
        <Button to="/checkout-preview" variant="primary" size="lg" fullWidth>
          <span>Proceed to Checkout</span>
          <ArrowRight size={17} aria-hidden="true" />
        </Button>
        <Button to="/shop" variant="outline" fullWidth>
          Continue Shopping
        </Button>
      </div>

      <p className="cart-summary__milestone-note">
        <Info size={13} aria-hidden="true" />
        <span>
          Checkout &amp; payment options (Cash on Delivery / bKash / Nagad) will arrive in the next
          milestone.
        </span>
      </p>
    </aside>
  );
};
