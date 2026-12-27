import React from 'react';
import { GoldSparkle } from '../BrandLogo';

export interface SparklePoint {
  top?: string;
  bottom?: string;
  left?: string;
  right?: string;
  size: number;
  duration?: number;
  delay?: number;
  alt?: boolean;
  desktopOnly?: boolean;
  color?: string;
}

interface TwinklingSparklesProps {
  points: SparklePoint[];
  className?: string;
}

/**
 * Decorative field of 4-point gold stars with organic staggered twinkle timing.
 * Reuses the existing GoldSparkle SVG from BrandLogo.
 */
export const TwinklingSparkles: React.FC<TwinklingSparklesProps> = ({
  points,
  className = '',
}) => {
  return (
    <div className={`whimsy-sparkle-field ${className}`} aria-hidden="true">
      {points.map((pt, idx) => (
        <span
          key={idx}
          className={`whimsy-sparkle-field__item whimsy-sparkle ${
            pt.alt ? 'whimsy-sparkle--alt' : ''
          } ${pt.desktopOnly ? 'whimsy-desktop-only' : ''}`}
          style={{
            top: pt.top,
            bottom: pt.bottom,
            left: pt.left,
            right: pt.right,
            color: pt.color,
            animationDuration: pt.duration ? `${pt.duration}s` : undefined,
            animationDelay: pt.delay !== undefined ? `${pt.delay}s` : undefined,
          }}
        >
          <GoldSparkle size={pt.size} />
        </span>
      ))}
    </div>
  );
};
