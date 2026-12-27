import React from 'react';

export type PetalTone = 'blush' | 'lavender' | 'sky' | 'ivory';

export interface PetalItem {
  left: string;
  top?: string;
  size?: number;
  duration?: number;
  delay?: number;
  alt?: boolean;
  tone?: PetalTone;
  desktopOnly?: boolean;
}

const PETAL_COLORS: Record<PetalTone, { fill: string; stroke: string }> = {
  blush: { fill: '#f7d6e4', stroke: '#e6b2c7' },
  lavender: { fill: '#e8e0f7', stroke: '#c9b8ea' },
  sky: { fill: '#dcedfa', stroke: '#b2d3ec' },
  ivory: { fill: '#fff8ea', stroke: '#e8d5a8' },
};

interface FloatingPetalsProps {
  petals: PetalItem[];
  className?: string;
}

/**
 * Soft drifting flower petals rendered in inline SVG with gentle CSS tumble loops.
 * Purely decorative and hidden automatically for prefers-reduced-motion.
 */
export const FloatingPetals: React.FC<FloatingPetalsProps> = ({
  petals,
  className = '',
}) => {
  return (
    <div className={`whimsy-petals-layer ${className}`} aria-hidden="true">
      {petals.map((petal, idx) => {
        const size = petal.size ?? 14;
        const colors = PETAL_COLORS[petal.tone ?? 'blush'];
        return (
          <span
            key={idx}
            className={`whimsy-petal ${petal.alt ? 'whimsy-petal--alt' : ''} ${
              petal.desktopOnly ? 'whimsy-desktop-only' : ''
            }`}
            style={{
              left: petal.left,
              top: petal.top,
              animationDuration: petal.duration ? `${petal.duration}s` : undefined,
              animationDelay: petal.delay !== undefined ? `${petal.delay}s` : undefined,
            }}
          >
            <svg width={size} height={size} viewBox="0 0 20 20" fill="none">
              <path
                d="M10 2C14.5 3.5 17 8 15.2 13.4C13.8 17 10.6 18.2 7.5 16.8C3.5 14.8 3.2 9.4 6.4 5.2C7.5 3.7 8.8 2.6 10 2Z"
                fill={colors.fill}
                fillOpacity="0.88"
                stroke={colors.stroke}
                strokeWidth="0.9"
              />
              <path
                d="M9.6 5.2C8.8 9 9.2 12.2 10.6 15.2"
                stroke={colors.stroke}
                strokeOpacity="0.5"
                strokeWidth="0.8"
                strokeLinecap="round"
              />
            </svg>
          </span>
        );
      })}
    </div>
  );
};
