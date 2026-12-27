import React from 'react';
import { GoldSparkle } from '../BrandLogo';
import { ButterflySvg } from './FloatingButterfly';

export interface EmptyStateCatProps {
  variant: 'cart' | 'wishlist';
  size?: number;
  className?: string;
}

/**
 * Storybook empty-state illustration pairing a pastel cream cat with
 * Projapoti's deep royal-blue & gold accents, a tiny hovering butterfly,
 * and either an empty shopping basket ('cart') or a gentle paper heart ('wishlist').
 * Purely decorative.
 */
export const EmptyStateCat: React.FC<EmptyStateCatProps> = ({
  variant,
  size = 150,
  className = '',
}) => {
  const height = Math.round(size * 0.78);

  return (
    <div
      className={`whimsy-empty-cat ${className}`}
      style={{ width: size, height }}
      aria-hidden="true"
    >
      {/* Gentle hovering butterfly accent */}
      <span className="whimsy-empty-cat__butterfly">
        <ButterflySvg size={28} palette={variant === 'cart' ? 'sky' : 'blush'} />
      </span>

      {/* Subtle twinkling sparkles */}
      <span className="whimsy-empty-cat__sparkle whimsy-empty-cat__sparkle--1 whimsy-sparkle">
        <GoldSparkle size={12} />
      </span>
      <span className="whimsy-empty-cat__sparkle whimsy-empty-cat__sparkle--2 whimsy-sparkle whimsy-sparkle--alt">
        <GoldSparkle size={10} />
      </span>

      <svg width={size} height={height} viewBox="0 0 180 140" fill="none" aria-hidden="true">
        {/* Soft watercolor sky halo backdrop */}
        <circle cx="90" cy="76" r="54" fill="#e6f2fa" fillOpacity="0.82" />
        <circle cx="90" cy="76" r="41" fill="#fbf5e9" fillOpacity="0.86" />
        <ellipse cx="90" cy="122" rx="58" ry="8" fill="#a8cce4" fillOpacity="0.3" />

        {/* Little botanical sprigs flanking the vignette */}
        <path d="M31 116C26 106 24 98 27 89" stroke="#8ab09d" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="24" cy="100" rx="4" ry="2.2" transform="rotate(-32 24 100)" fill="#b8d4c4" />
        <ellipse cx="30" cy="95" rx="3.8" ry="2" transform="rotate(28 30 95)" fill="#b8d4c4" />
        <circle cx="27" cy="89" r="3" fill="#e6ddf5" stroke="#b3a1d6" strokeWidth="0.9" />

        <path d="M149 116C154 106 156 98 153 89" stroke="#8ab09d" strokeWidth="1.5" strokeLinecap="round" />
        <ellipse cx="156" cy="100" rx="4" ry="2.2" transform="rotate(32 156 100)" fill="#b8d4c4" />
        <circle cx="153" cy="89" r="3" fill="#f7d8e5" stroke="#d9a1b8" strokeWidth="0.9" />

        {/* Sitting Cat (left side for cart, centered for wishlist) */}
        <g transform={variant === 'cart' ? 'translate(-22, 2)' : 'translate(0, 2)'}>
          {/* Animated gentle tail sway */}
          <g className="whimsy-empty-cat__tail">
            <path
              d="M66 107C52 106 46 93 52 84"
              stroke="#1e4b8f"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M66 107C52 106 46 93 52 84"
              stroke="#fbf5e9"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <circle cx="52" cy="84" r="2.8" fill="#1e4b8f" />
          </g>

          {/* Body */}
          <path
            d="M67 114C65 92 73 74 90 74C107 74 115 92 113 114C112 119 107 120 100 120H80C73 120 68 119 67 114Z"
            fill="#fbf5e9"
            stroke="#2a4b7c"
            strokeWidth="1.8"
          />
          <ellipse cx="90" cy="99" rx="12" ry="15" fill="#dcecf7" fillOpacity="0.6" />

          {/* Royal blue collar & gold charm */}
          <path d="M74 79C82 84 98 84 106 79" stroke="#1e4b8f" strokeWidth="4.2" strokeLinecap="round" />
          <circle cx="90" cy="85" r="4" fill="#d4b46b" stroke="#8f6e2d" strokeWidth="1" />
          <circle cx="88.7" cy="83.7" r="1.2" fill="#fff9e6" />

          {/* Ears */}
          <path d="M69 57L65 34L81 47Z" fill="#1e4b8f" stroke="#1b3a6d" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M70.5 52L68.5 40L77.5 47.5Z" fill="#f6d6e2" />
          <path d="M99 47L115 34L111 57Z" fill="#fbf5e9" stroke="#2a4b7c" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M102.5 47.5L111.5 40L109.5 52Z" fill="#f6d6e2" />

          {/* Head */}
          <ellipse cx="90" cy="61" rx="22" ry="18.5" fill="#fbf5e9" stroke="#2a4b7c" strokeWidth="1.8" />
          <path d="M71 54C75 45 83 41 92 42C87 48 80 54 71 56Z" fill="#1e4b8f" fillOpacity="0.88" />
          <circle cx="92" cy="48.5" r="1.8" fill="#d4b46b" />

          {/* Rosy cheeks */}
          <ellipse cx="77" cy="66" rx="4.2" ry="2.2" fill="#f4bfd2" fillOpacity="0.72" />
          <ellipse cx="103" cy="66" rx="4.2" ry="2.2" fill="#f4bfd2" fillOpacity="0.72" />

          {/* Curious big gentle eyes */}
          <circle cx="82" cy="60.5" r="3.4" fill="#1b2c3b" />
          <circle cx="98" cy="60.5" r="3.4" fill="#1b2c3b" />
          <circle cx="80.8" cy="59.2" r="1.2" fill="#ffffff" />
          <circle cx="96.8" cy="59.2" r="1.2" fill="#ffffff" />

          {/* Nose & smile */}
          <path d="M88.2 64.5L91.8 64.5L90 66.8Z" fill="#d99ab0" />
          <path
            d="M86.5 68.5C88 69.8 89.4 69.2 90 67.8C90.6 69.2 92 69.8 93.5 68.5"
            stroke="#2a4b7c"
            strokeWidth="1.3"
            strokeLinecap="round"
          />

          {/* Whiskers */}
          <path
            d="M71 63.5L63 62M71 67L63.5 68M109 63.5L117 62M109 67L116.5 68"
            stroke="#7b8e9f"
            strokeWidth="1"
            strokeLinecap="round"
          />

          {/* Paws */}
          <ellipse cx="81" cy="118" rx="7" ry="4" fill="#fffaf2" stroke="#2a4b7c" strokeWidth="1.5" />
          <ellipse cx="99" cy="118" rx="7" ry="4" fill="#fffaf2" stroke="#2a4b7c" strokeWidth="1.5" />

          {/* Wishlist Variant: cat gently cradling a blush & gold paper heart */}
          {variant === 'wishlist' && (
            <g transform="translate(90, 102)">
              <path
                d="M0 10C-10 4 -15 -3 -11 -9C-7.5 -14 -2 -11 0 -6C2 -11 7.5 -14 11 -9C15 -3 10 4 0 10Z"
                fill="#f6c7d9"
                stroke="#c26a89"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
              <path d="M-6 -6C-7 -4 -6 -2 -4 -1" stroke="#ffffff" strokeWidth="1.3" strokeLinecap="round" strokeOpacity="0.85" />
              <circle cx="9" cy="-8" r="1.4" fill="#d4b46b" />
            </g>
          )}
        </g>

        {/* Cart Variant: empty sky-blue & gold shopping bag sitting beside the cat */}
        {variant === 'cart' && (
          <g transform="translate(103, 72)">
            {/* Bag handles */}
            <path d="M12 18C12 5 34 5 34 18" stroke="#d4b46b" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            {/* Bag body */}
            <path
              d="M6 18H40L44 48C44 50 42 52 39 52H7C4 52 2 50 2 48L6 18Z"
              fill="#d5e9f7"
              stroke="#1e4b8f"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            {/* Soft fold highlight */}
            <path d="M10 18L7 51H15L16 18H10Z" fill="#ebf5fc" fillOpacity="0.7" />
            {/* Gold bow tie */}
            <path d="M18 32L23 35L18 38C15.5 38 15 32 18 32Z" fill="#e8cd8b" stroke="#9c7b38" strokeWidth="1" />
            <path d="M28 32L23 35L28 38C30.5 38 31 32 28 32Z" fill="#e8cd8b" stroke="#9c7b38" strokeWidth="1" />
            <circle cx="23" cy="35" r="2.2" fill="#d4b46b" stroke="#9c7b38" strokeWidth="0.9" />
          </g>
        )}
      </svg>
    </div>
  );
};
