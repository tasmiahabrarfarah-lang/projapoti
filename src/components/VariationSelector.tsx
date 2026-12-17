import React from 'react';
import { ProductVariation, SelectedVariations } from '../types/catalog';
import { normalizeOption } from '../utils/cart';
import './VariationSelector.css';

interface VariationSelectorProps {
  variations: ProductVariation[];
  selected: SelectedVariations;
  missingLabels: string[];
  onSelect: (label: string, value: string) => void;
}

export const VariationSelector: React.FC<VariationSelectorProps> = ({
  variations,
  selected,
  missingLabels,
  onSelect,
}) => {
  if (!variations || variations.length === 0) return null;

  return (
    <div className="variation-selector">
      {variations.map((group) => {
        const current = selected[group.label];
        const isMissing = missingLabels.includes(group.label);

        return (
          <div
            key={group.label}
            className={`variation-group ${isMissing ? 'is-missing' : ''}`}
          >
            <div className="variation-group__header">
              <span className="variation-group__label">
                {group.label}:{' '}
                <strong>{current ? current : 'Select an option'}</strong>
              </span>
              {isMissing && (
                <span className="variation-group__error" role="alert">
                  Please choose {group.label.toLowerCase()}
                </span>
              )}
            </div>

            <div className="variation-group__options" role="radiogroup" aria-label={group.label}>
              {group.options.map((rawOpt) => {
                const opt = normalizeOption(rawOpt);
                const isSelected = current === opt.value;
                const isUnavailable = opt.available === false;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isUnavailable}
                    onClick={() => !isUnavailable && onSelect(group.label, opt.value)}
                    className={`variation-pill ${isSelected ? 'is-selected' : ''} ${
                      isUnavailable ? 'is-unavailable' : ''
                    }`}
                    title={isUnavailable ? `${opt.value} — Unavailable` : opt.value}
                  >
                    {opt.swatch && (
                      <span
                        className="variation-pill__swatch"
                        style={{ backgroundColor: opt.swatch }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{opt.value}</span>
                    {isUnavailable && <span className="variation-pill__out">(Unavailable)</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
