import React from 'react';
import { useWhimsyInView } from './useWhimsyInView';

export interface PeekingCatProps {
  size?: number;
  className?: string;
}

/**
 * Purely decorative storybook cat that gently peeks up over a section divider
 * when scrolled into view, pauses, blinks softly, and tucks back down.
 * Not clickable or keyboard-focusable.
 */
export const PeekingCat: React.FC<PeekingCatProps> = ({ size = 68, className = '' }) => {
  const { ref, inView } = useWhimsyInView<HTMLDivElement>('40px 0px');

  return (
    <div
      ref={ref}
      className={`whimsy-peeking-cat ${inView ? 'is-active' : 'whimsy-paused'} ${className}`}
      aria-hidden="true"
    >
      <div className="whimsy-peeking-cat__clip">
        <div className="whimsy-peeking-cat__mover">
          <svg
            width={size}
            height={Math.round(size * 0.72)}
            viewBox="0 0 80 58"
            fill="none"
            aria-hidden="true"
          >
            {/* Ears */}
            <path d="M18 28L15 8L30 20Z" fill="#1e4b8f" stroke="#1b3a6d" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M19 23.5L17.5 13L26 19.5Z" fill="#f6d6e2" />
            <path d="M50 20L64 8L62 28Z" fill="#fbf5e9" stroke="#2a4b7c" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M53.5 21L61 13.5L59.5 24Z" fill="#f6d6e2" />

            {/* Head */}
            <ellipse cx="40" cy="36" rx="23" ry="19" fill="#fbf5e9" stroke="#2a4b7c" strokeWidth="1.6" />
            <path d="M22 29C26 21 34 17 42 18C37 24 30 29 22 31Z" fill="#1e4b8f" fillOpacity="0.88" />
            <circle cx="43" cy="22.5" r="1.5" fill="#d4b46b" />

            {/* Blush */}
            <ellipse cx="27" cy="40" rx="4.2" ry="2.2" fill="#f4bfd2" fillOpacity="0.7" />
            <ellipse cx="53" cy="40" rx="4.2" ry="2.2" fill="#f4bfd2" fillOpacity="0.7" />

            {/* Eyes with gentle periodic blink */}
            <g className="whimsy-peeking-cat__eyes">
              <circle cx="31.5" cy="35" r="3" fill="#1b2c3b" />
              <circle cx="48.5" cy="35" r="3" fill="#1b2c3b" />
              <circle cx="30.5" cy="33.8" r="1" fill="#ffffff" />
              <circle cx="47.5" cy="33.8" r="1" fill="#ffffff" />
            </g>

            {/* Nose */}
            <path d="M38.3 39.2L41.7 39.2L40 41.2Z" fill="#d99ab0" />

            {/* Little royal-blue & gold peeking paws gripping the border */}
            <ellipse cx="25" cy="54" rx="6.5" ry="4" fill="#fffaf2" stroke="#2a4b7c" strokeWidth="1.4" />
            <ellipse cx="55" cy="54" rx="6.5" ry="4" fill="#fffaf2" stroke="#2a4b7c" strokeWidth="1.4" />
          </svg>
        </div>
      </div>
    </div>
  );
};
