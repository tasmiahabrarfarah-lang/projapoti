import React from 'react';
import { Check } from 'lucide-react';
import './CheckoutProgress.css';

export type CheckoutStep = 'cart' | 'delivery' | 'payment' | 'confirmation';

interface CheckoutProgressProps {
  activeStep: CheckoutStep;
}

const STEPS: { key: CheckoutStep; label: string }[] = [
  { key: 'cart', label: 'Shopping Cart' },
  { key: 'delivery', label: 'Delivery Information' },
  { key: 'payment', label: 'Payment' },
  { key: 'confirmation', label: 'Order Confirmation' },
];

export const CheckoutProgress: React.FC<CheckoutProgressProps> = ({ activeStep }) => {
  const activeIdx = STEPS.findIndex((s) => s.key === activeStep);

  return (
    <nav className="checkout-progress" aria-label="Checkout progress">
      <ol className="checkout-progress__list">
        {STEPS.map((step, idx) => {
          const isCompleted = idx < activeIdx;
          const isCurrent = idx === activeIdx;

          return (
            <li
              key={step.key}
              className={`checkout-progress__step ${isCompleted ? 'is-completed' : ''} ${
                isCurrent ? 'is-current' : ''
              }`}
              aria-current={isCurrent ? 'step' : undefined}
            >
              <span className="checkout-progress__dot" aria-hidden="true">
                {isCompleted ? <Check size={14} /> : idx + 1}
              </span>
              <span className="checkout-progress__label">{step.label}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
