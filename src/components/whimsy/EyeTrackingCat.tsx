import React, { useEffect, useRef } from 'react';
import { useFinePointer } from './useFinePointer';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export interface EyeTrackingCatProps {
  size?: number;
  className?: string;
}

/**
 * Purely decorative sitting cat perched on the footer gold trim (echoing
 * final_logo.png with pastel cream fur, royal-blue silhouette patch & gold bell).
 * On fine-pointer desktop devices, pupils gently track the cursor with a single
 * rAF-throttled listener. Calm static gaze on touchscreens & reduced motion.
 */
export const EyeTrackingCat: React.FC<EyeTrackingCatProps> = ({
  size = 64,
  className = '',
}) => {
  const isFinePointer = useFinePointer();
  const prefersReduced = usePrefersReducedMotion();
  const catRef = useRef<HTMLDivElement | null>(null);
  const leftPupilRef = useRef<SVGGElement | null>(null);
  const rightPupilRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    if (!isFinePointer || prefersReduced) {
      if (leftPupilRef.current) leftPupilRef.current.style.transform = '';
      if (rightPupilRef.current) rightPupilRef.current.style.transform = '';
      return;
    }

    let rafId: number | null = null;
    let lastX = 0;
    let lastY = 0;

    const updatePupils = () => {
      rafId = null;
      const el = catRef.current;
      if (!el || !leftPupilRef.current || !rightPupilRef.current) return;
      const rect = el.getBoundingClientRect();
      // Only compute when footer cat is roughly on screen
      if (rect.top > window.innerHeight + 120 || rect.bottom < -120) return;

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height * 0.34;
      const dx = lastX - cx;
      const dy = lastY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const maxOffset = 2.3;
      const factor = Math.min(1, dist / 260);
      const ox = (dx / dist) * maxOffset * factor;
      const oy = (dy / dist) * maxOffset * factor;

      const tx = `translate(${ox.toFixed(2)}px, ${oy.toFixed(2)}px)`;
      leftPupilRef.current.style.transform = tx;
      rightPupilRef.current.style.transform = tx;
    };

    const handlePointerMove = (e: PointerEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updatePupils);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isFinePointer, prefersReduced]);

  return (
    <div
      ref={catRef}
      className={`whimsy-eye-cat ${className}`}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={Math.round(size * 0.94)}
        viewBox="0 0 72 68"
        fill="none"
        aria-hidden="true"
      >
        {/* Curled Tail */}
        <path
          d="M52 57C63 56 67 45 61 38"
          stroke="#1e4b8f"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M52 57C63 56 67 45 61 38"
          stroke="#d4b46b"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.8"
        />

        {/* Sitting Body */}
        <path
          d="M21 63C19 49 23 38 36 38C49 38 54 49 52 63C51.5 65.5 48 66 44 66H28C24 66 21.5 65.5 21 63Z"
          fill="#fbf5e9"
          stroke="#d4b46b"
          strokeWidth="1.4"
        />
        <path d="M29 44C34 42 41 42 45 45C46 53 44 60 36 60C29 60 27 53 29 44Z" fill="#dcecf7" fillOpacity="0.65" />

        {/* Paws resting on trim */}
        <ellipse cx="29" cy="65" rx="5.5" ry="3" fill="#fffaf2" stroke="#d4b46b" strokeWidth="1.1" />
        <ellipse cx="43" cy="65" rx="5.5" ry="3" fill="#fffaf2" stroke="#d4b46b" strokeWidth="1.1" />

        {/* Royal Blue Bow / Collar & Gold Bell */}
        <path d="M26 40C31 43 41 43 46 40" stroke="#1e4b8f" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="36" cy="43.5" r="3" fill="#d4b46b" stroke="#8f6e2d" strokeWidth="0.9" />

        {/* Ears */}
        <path d="M20 24L18 7L31 16Z" fill="#1e4b8f" stroke="#d4b46b" strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M21.2 20.5L20 11.5L27.5 17Z" fill="#f6d6e2" />
        <path d="M41 16L54 7L52 24Z" fill="#fbf5e9" stroke="#d4b46b" strokeWidth="1.1" strokeLinejoin="round" />
        <path d="M44.5 17L51.5 11.5L50.5 20.5Z" fill="#f6d6e2" />

        {/* Head */}
        <ellipse cx="36" cy="27" rx="17" ry="14" fill="#fbf5e9" stroke="#d4b46b" strokeWidth="1.4" />
        <path d="M21 22C24 16 30 13 37 13.5C33 18 28 22 21 23.5Z" fill="#1e4b8f" fillOpacity="0.9" />

        {/* Cheeks */}
        <ellipse cx="26" cy="30.5" rx="3" ry="1.6" fill="#f4bfd2" fillOpacity="0.72" />
        <ellipse cx="46" cy="30.5" rx="3" ry="1.6" fill="#f4bfd2" fillOpacity="0.72" />

        {/* Eye whites */}
        <circle cx="30" cy="26.5" r="4" fill="#ffffff" stroke="#1e4b8f" strokeWidth="1.1" />
        <circle cx="42" cy="26.5" r="4" fill="#ffffff" stroke="#1e4b8f" strokeWidth="1.1" />

        {/* Tracking Pupils */}
        <g ref={leftPupilRef} className="whimsy-eye-cat__pupil">
          <circle cx="30" cy="26.5" r="2.2" fill="#1b2c3b" />
          <circle cx="29.1" cy="25.6" r="0.8" fill="#ffffff" />
        </g>
        <g ref={rightPupilRef} className="whimsy-eye-cat__pupil">
          <circle cx="42" cy="26.5" r="2.2" fill="#1b2c3b" />
          <circle cx="41.1" cy="25.6" r="0.8" fill="#ffffff" />
        </g>

        {/* Nose & Smile */}
        <path d="M34.8 29.8L37.2 29.8L36 31.3Z" fill="#d99ab0" />
        <path
          d="M33.6 32.3C34.6 33.2 35.6 32.8 36 31.8C36.4 32.8 37.4 33.2 38.4 32.3"
          stroke="#2a4b7c"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
