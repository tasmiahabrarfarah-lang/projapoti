import React from 'react';

export type FlowerPalette = 'blush' | 'sky' | 'lavender' | 'cream';

const FLOWER_PALETTES: Record<
  FlowerPalette,
  { outer: string; inner: string; stroke: string; center: string }
> = {
  blush: {
    outer: '#f8dbe7',
    inner: '#fcecf3',
    stroke: '#dca3bc',
    center: '#dfb867',
  },
  sky: {
    outer: '#d5e9f7',
    inner: '#edf6fc',
    stroke: '#8ab8d8',
    center: '#dfb867',
  },
  lavender: {
    outer: '#e5ddf6',
    inner: '#f3effb',
    stroke: '#b19cd9',
    center: '#dfb867',
  },
  cream: {
    outer: '#fbf3e0',
    inner: '#fffaf0',
    stroke: '#d6ba78',
    center: '#c79e49',
  },
};

export interface BloomingFlowerProps {
  size?: number;
  palette?: FlowerPalette;
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
}

const PETAL_ANGLES = [0, 72, 144, 216, 288];

/**
 * Purely decorative storybook blossom that gently breathes when idle and blooms
 * open on pointer hover. Not clickable or keyboard-focusable.
 */
export const BloomingFlower: React.FC<BloomingFlowerProps> = ({
  size = 28,
  palette = 'blush',
  delay = 0,
  className = '',
  style,
}) => {
  const c = FLOWER_PALETTES[palette];

  return (
    <span
      className={`whimsy-flower ${className}`}
      style={style}
      aria-hidden="true"
    >
      <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <g
          className="whimsy-flower__outer"
          style={{ animationDelay: delay ? `${delay}s` : undefined }}
        >
          {PETAL_ANGLES.map((angle) => (
            <ellipse
              key={`o-${angle}`}
              cx="24"
              cy="13"
              rx="6.8"
              ry="9.6"
              fill={c.outer}
              stroke={c.stroke}
              strokeWidth="1.15"
              transform={`rotate(${angle} 24 24)`}
            />
          ))}
        </g>
        <g className="whimsy-flower__inner">
          {PETAL_ANGLES.map((angle) => (
            <ellipse
              key={`i-${angle}`}
              cx="24"
              cy="16.5"
              rx="4.4"
              ry="6.4"
              fill={c.inner}
              fillOpacity="0.92"
              transform={`rotate(${angle + 36} 24 24)`}
            />
          ))}
        </g>
        <g className="whimsy-flower__center">
          <circle cx="24" cy="24" r="4.6" fill={c.center} />
          <circle cx="22.6" cy="22.6" r="1.4" fill="#fff7df" fillOpacity="0.85" />
        </g>
      </svg>
    </span>
  );
};
