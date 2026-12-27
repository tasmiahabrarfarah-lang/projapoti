import React, { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

type CatMood = 'sleeping' | 'waking' | 'looking' | 'stretching' | 'settling';

export interface SleepingCatProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Interactive storybook cat (soft cream fur with Projapoti royal-blue & gold accents).
 * Sleeps peacefully with floating 'z's; on hover (desktop) or click/tap/keyboard,
 * wakes up, blinks, looks around, stretches gently, and curls back to sleep.
 */
export const SleepingCat: React.FC<SleepingCatProps> = ({
  size = 96,
  className = '',
  style,
}) => {
  const prefersReduced = usePrefersReducedMotion();
  const [mood, setMood] = useState<CatMood>('sleeping');
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const triggerWakeSequence = () => {
    if (prefersReduced || mood !== 'sleeping') return;
    clearTimers();
    setMood('waking');
    timersRef.current.push(
      window.setTimeout(() => setMood('looking'), 850),
      window.setTimeout(() => setMood('stretching'), 2850),
      window.setTimeout(() => setMood('settling'), 4350),
      window.setTimeout(() => setMood('sleeping'), 5100)
    );
  };

  const isAwake = mood !== 'sleeping';
  const height = Math.round(size * 0.68);

  return (
    <button
      type="button"
      className={`whimsy-sleeping-cat whimsy-sleeping-cat--${mood} ${className}`}
      style={style}
      onClick={triggerWakeSequence}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') triggerWakeSequence();
      }}
      aria-label={isAwake ? 'The little cat is awake and stretching' : 'Wake the sleeping cat'}
      aria-live="off"
    >
      {/* Floating sleepy Z glyphs (hidden when awake or reduced motion) */}
      {!isAwake && !prefersReduced && (
        <span className="whimsy-cat-zzz" aria-hidden="true">
          <span className="whimsy-cat-z whimsy-cat-z--1">z</span>
          <span className="whimsy-cat-z whimsy-cat-z--2">z</span>
          <span className="whimsy-cat-z whimsy-cat-z--3">Z</span>
        </span>
      )}

      <svg
        width={size}
        height={height}
        viewBox="0 0 120 82"
        fill="none"
        className="whimsy-cat-svg"
        aria-hidden="true"
      >
        {/* Soft watercolor ground shadow */}
        <ellipse cx="60" cy="72" rx="44" ry="5.5" fill="#9bc0dc" fillOpacity="0.28" />

        {/* Curled Tail with royal blue tip */}
        <g className="whimsy-cat__tail">
          <path
            d="M90 61C103 59 109 49 102 44C97 41 94 45 96 50"
            stroke="#1e4b8f"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M90 61C103 59 109 49 102 44"
            stroke="#fbf5e9"
            strokeWidth="5.2"
            strokeLinecap="round"
          />
          <circle cx="101.5" cy="44.2" r="2.8" fill="#1e4b8f" />
        </g>

        {/* Breathing / Stretching Body */}
        <g className="whimsy-cat__body">
          <path
            d="M27 65C26 47 40 36 62 36C82 36 95 47 93 64C92 69 86 71 78 71H40C31 71 27 69 27 65Z"
            fill="#fbf5e9"
            stroke="#2a4b7c"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Subtle sky watercolor back patch */}
          <path
            d="M52 37C66 35 80 41 84 51C74 49 60 51 50 47C47 44 48 39 52 37Z"
            fill="#dcecf7"
            fillOpacity="0.9"
          />
          {/* Royal blue back accent patch */}
          <path
            d="M68 38C76 39 83 43 85 49C79 49 71 46 66 43C65 41 66 39 68 38Z"
            fill="#1e4b8f"
            fillOpacity="0.82"
          />
          {/* Front tucked paws */}
          <ellipse cx="44" cy="69" rx="7.5" ry="4" fill="#fffaf2" stroke="#2a4b7c" strokeWidth="1.4" />
          <ellipse cx="59" cy="70" rx="7" ry="3.8" fill="#fffaf2" stroke="#2a4b7c" strokeWidth="1.4" />
        </g>

        {/* Royal Blue & Gold Collar Charm */}
        <g className="whimsy-cat__collar">
          <path d="M35 55C40 58 46 58 51 55" stroke="#1e4b8f" strokeWidth="3.2" strokeLinecap="round" />
          <circle cx="43" cy="59.5" r="3.4" fill="#d4b46b" stroke="#8f6e2d" strokeWidth="0.9" />
          <circle cx="42" cy="58.6" r="1" fill="#fff8e1" />
        </g>

        {/* Expressive Head */}
        <g className="whimsy-cat__head">
          {/* Ears */}
          <path
            d="M27 36L24 19L37 28Z"
            fill="#1e4b8f"
            stroke="#1b3a6d"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M27.6 32.5L26.2 23L33.5 28.4Z" fill="#f6d6e2" />
          <path
            d="M46 28L55 18L56 36Z"
            fill="#fbf5e9"
            stroke="#2a4b7c"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path d="M48.5 29.5L53.2 22.5L53.8 33Z" fill="#f6d6e2" />

          {/* Round storybook head */}
          <ellipse cx="42" cy="41" rx="17.5" ry="14.5" fill="#fbf5e9" stroke="#2a4b7c" strokeWidth="1.6" />
          {/* Royal blue brow patch */}
          <path
            d="M28 36C30 30 36 27 42 27.5C39 32 34 36 28 37Z"
            fill="#1e4b8f"
            fillOpacity="0.88"
          />
          {/* Gold crescent forehead sparkle */}
          <circle cx="43.5" cy="31.5" r="1.4" fill="#d4b46b" />

          {/* Rosy blush cheeks */}
          <ellipse cx="32" cy="45.5" rx="3.4" ry="1.9" fill="#f4bfd2" fillOpacity="0.72" />
          <ellipse cx="52" cy="45.5" rx="3.4" ry="1.9" fill="#f4bfd2" fillOpacity="0.72" />

          {/* Closed sleepy eyes */}
          <g className="whimsy-cat__eyes-closed">
            <path d="M33.5 41.5C35 43.2 37.5 43.2 39 41.5" stroke="#1b2c3b" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M45 41.5C46.5 43.2 49 43.2 50.5 41.5" stroke="#1b2c3b" strokeWidth="1.5" strokeLinecap="round" />
          </g>

          {/* Open awake eyes (look left & right subtly via CSS) */}
          <g className="whimsy-cat__eyes-open">
            <g className="whimsy-cat__pupils">
              <circle cx="36.2" cy="40.8" r="2.6" fill="#1b2c3b" />
              <circle cx="47.8" cy="40.8" r="2.6" fill="#1b2c3b" />
              <circle cx="35.3" cy="39.8" r="0.9" fill="#ffffff" />
              <circle cx="46.9" cy="39.8" r="0.9" fill="#ffffff" />
            </g>
          </g>

          {/* Tiny nose & sweet smile */}
          <path d="M40.6 44.2L43.4 44.2L42 46Z" fill="#d99ab0" />
          <path
            d="M39.2 47.1C40.4 48.2 41.6 47.7 42 46.6C42.4 47.7 43.6 48.2 44.8 47.1"
            stroke="#2a4b7c"
            strokeWidth="1.15"
            strokeLinecap="round"
            fill="none"
          />

          {/* Tiny whiskers */}
          <path
            d="M27 43.5L21 42.5M27 46L21.5 46.8M57 43.5L63 42.5M57 46L62.5 46.8"
            stroke="#7b8e9f"
            strokeWidth="0.95"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </button>
  );
};
