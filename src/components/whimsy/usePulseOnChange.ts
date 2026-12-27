import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/**
 * Returns `true` briefly when `value` changes after the initial mount.
 * Skips pulsing on initial render and under prefers-reduced-motion.
 */
export function usePulseOnChange(
  value: number | string,
  options?: { onlyIncrease?: boolean; durationMs?: number }
): boolean {
  const onlyIncrease = options?.onlyIncrease ?? false;
  const durationMs = options?.durationMs ?? 520;
  const prefersReduced = usePrefersReducedMotion();
  const prevRef = useRef<number | string | null>(null);
  const timerRef = useRef<number | null>(null);
  const [pulsing, setPulsing] = useState(false);

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = value;

    if (prev === null || prev === value || prefersReduced) {
      return;
    }

    if (onlyIncrease && typeof value === 'number' && typeof prev === 'number' && value <= prev) {
      return;
    }

    setPulsing(false);
    // Restart animation cleanly on rapid consecutive updates
    const raf = window.requestAnimationFrame(() => {
      setPulsing(true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setPulsing(false);
      }, durationMs);
    });

    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [value, onlyIncrease, durationMs, prefersReduced]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  return pulsing;
}
