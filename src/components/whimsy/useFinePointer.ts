import { useEffect, useState } from 'react';

const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

/**
 * Detects desktop/fine-pointer input so cursor-tracking animations
 * stay cleanly disabled on touchscreens and mobile browsers.
 */
export function useFinePointer(): boolean {
  const [isFinePointer, setIsFinePointer] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(FINE_POINTER_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia(FINE_POINTER_QUERY);
    setIsFinePointer(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setIsFinePointer(event.matches);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  return isFinePointer;
}
