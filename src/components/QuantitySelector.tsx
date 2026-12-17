import React from 'react';
import { Minus, Plus } from 'lucide-react';
import './QuantitySelector.css';

interface QuantitySelectorProps {
  value: number;
  max: number;
  min?: number;
  onChange: (nextValue: number) => void;
  disabled?: boolean;
  compact?: boolean;
  label?: string;
}

export const QuantitySelector: React.FC<QuantitySelectorProps> = ({
  value,
  max,
  min = 1,
  onChange,
  disabled = false,
  compact = false,
  label = 'Quantity',
}) => {
  const canDecrease = !disabled && value > min;
  const canIncrease = !disabled && value < max;

  return (
    <div
      className={`qty-selector ${compact ? 'qty-selector--compact' : ''}`}
      role="group"
      aria-label={label}
    >
      <button
        type="button"
        className="qty-selector__btn"
        onClick={() => canDecrease && onChange(value - 1)}
        disabled={!canDecrease}
        aria-label="Decrease quantity"
      >
        <Minus size={compact ? 13 : 15} />
      </button>
      <span className="qty-selector__value" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="qty-selector__btn"
        onClick={() => canIncrease && onChange(value + 1)}
        disabled={!canIncrease}
        aria-label="Increase quantity"
      >
        <Plus size={compact ? 13 : 15} />
      </button>
    </div>
  );
};
