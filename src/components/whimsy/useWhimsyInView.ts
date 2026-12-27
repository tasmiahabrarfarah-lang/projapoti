import { useEffect, useRef, useState } from 'react';

/**
 * Tracks whether a decorative container is near the viewport so off-screen
 * ambient animations can pause automatically and save battery/GPU work.
 */
export function useWhimsyInView<T extends HTMLElement = HTMLDivElement>(
  rootMargin = '120px 0px'
) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  return { ref, inView };
}
