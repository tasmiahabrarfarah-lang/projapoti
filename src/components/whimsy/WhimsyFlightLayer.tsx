import React, { useEffect, useRef, useState } from 'react';
import { GoldSparkle } from '../BrandLogo';
import { ButterflyPalette, ButterflySvg } from './FloatingButterfly';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';
import {
  CartFlightDetail,
  emitCartBagLanded,
  SparkleBurstDetail,
  WHIMSY_EVENTS,
  WhimsyPoint,
  WishlistBurstDetail,
} from './whimsyEvents';

interface ActiveFlight {
  id: number;
  origin: WhimsyPoint;
  target: WhimsyPoint;
  palette: ButterflyPalette;
}

interface ActiveWishlistBurst {
  id: number;
  origin: WhimsyPoint;
  added: boolean;
}

interface ActiveSparkleBurst {
  id: number;
  origin: WhimsyPoint;
  count: number;
}

const SPARKLE_OFFSETS = [
  { dx: -24, dy: -22, size: 12, color: '#d4b46b' },
  { dx: 22, dy: -26, size: 11, color: '#e8c97a' },
  { dx: -14, dy: -36, size: 9, color: '#8fc1e3' },
  { dx: 26, dy: 8, size: 10, color: '#f1b9d0' },
  { dx: -28, dy: 6, size: 9, color: '#d4b46b' },
  { dx: 6, dy: -40, size: 12, color: '#ead49b' },
];

const HEART_OFFSETS = [
  { dx: -18, dy: -26, scale: 0.92, rot: -16, color: '#d46c8a', kind: 'heart' as const },
  { dx: 18, dy: -30, scale: 0.78, rot: 14, color: '#f1a7c0', kind: 'heart' as const },
  { dx: 0, dy: -40, scale: 1.0, rot: -4, color: '#d4b46b', kind: 'sparkle' as const },
  { dx: -26, dy: -8, scale: 0.65, rot: -22, color: '#8fc1e3', kind: 'sparkle' as const },
];

function findCartTarget(preferDrawer: boolean): WhimsyPoint | null {
  const selectors = preferDrawer
    ? ['[data-cart-drawer-bag]', '[data-cart-header-bag]']
    : ['[data-cart-header-bag]', '[data-cart-drawer-bag]'];

  for (const selector of selectors) {
    const el = document.querySelector(selector);
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        };
      }
    }
  }
  return null;
}

const FlyingButterflyItem: React.FC<{
  flight: ActiveFlight;
  onComplete: (id: number, target: WhimsyPoint) => void;
}> = ({ flight, onComplete }) => {
  const nodeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = nodeRef.current;
    if (!el) return;

    const { origin, target } = flight;
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const distance = Math.hypot(dx, dy);
    const arcLift = Math.min(130, Math.max(48, distance * 0.28));

    // Quadratic bezier control point arcing gently upward toward the drawer bag
    const ctrlX = origin.x + dx * 0.45 + (dx >= 0 ? -24 : 24);
    const ctrlY = Math.min(origin.y, target.y) - arcLift;

    const samplePoint = (t: number) => {
      const inv = 1 - t;
      const x = inv * inv * origin.x + 2 * inv * t * ctrlX + t * t * target.x;
      const y = inv * inv * origin.y + 2 * inv * t * ctrlY + t * t * target.y;
      return { x, y };
    };

    const steps = 10;
    const keyframes: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const pt = samplePoint(t);
      const nextPt = samplePoint(Math.min(1, t + 0.04));
      const angleRad = Math.atan2(nextPt.y - pt.y, nextPt.x - pt.x);
      const tiltDeg = Math.max(-28, Math.min(28, (angleRad * 180) / Math.PI * 0.35));
      const scale = t < 0.16 ? 0.65 + t * 3.1 : 1.15 - (t - 0.16) * 0.68;
      const opacity = t < 0.1 ? 0.3 + t * 7 : t > 0.86 ? (1 - t) / 0.14 : 1;

      keyframes.push({
        transform: `translate3d(${pt.x}px, ${pt.y}px, 0) translate(-50%, -50%) rotate(${tiltDeg.toFixed(1)}deg) scale(${scale.toFixed(2)})`,
        opacity: Number(opacity.toFixed(2)),
      });
    }

    const duration = Math.min(760, Math.max(520, 420 + distance * 0.28));

    if (typeof el.animate === 'function') {
      const anim = el.animate(keyframes, {
        duration,
        easing: 'cubic-bezier(0.28, 0.08, 0.32, 1)',
        fill: 'forwards',
      });
      anim.onfinish = () => onComplete(flight.id, target);
      return () => anim.cancel();
    }

    const fallbackTimer = window.setTimeout(() => onComplete(flight.id, target), duration);
    return () => window.clearTimeout(fallbackTimer);
  }, [flight, onComplete]);

  return (
    <div ref={nodeRef} className="whimsy-flight-butterfly" aria-hidden="true">
      <ButterflySvg size={32} palette={flight.palette} />
    </div>
  );
};

/**
 * Global fixed-position portal layer for ephemeral shopping micro-interactions:
 * - Add-to-cart butterfly flying toward the opened CartDrawer bag icon (Option B)
 * - Wishlist heart bursts & calm remove ripples
 * - Sparkle bursts on bag landing and newsletter/confirmation successes
 */
export const WhimsyFlightLayer: React.FC = () => {
  const prefersReduced = usePrefersReducedMotion();
  const [flights, setFlights] = useState<ActiveFlight[]>([]);
  const [wishlistBursts, setWishlistBursts] = useState<ActiveWishlistBurst[]>([]);
  const [sparkleBursts, setSparkleBursts] = useState<ActiveSparkleBurst[]>([]);
  const idCounterRef = useRef(1);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const spawnSparkles = (origin: WhimsyPoint, count = 5) => {
    const id = idCounterRef.current++;
    setSparkleBursts((prev) => [...prev.slice(-4), { id, origin, count }]);
    const t = window.setTimeout(() => {
      setSparkleBursts((prev) => prev.filter((item) => item.id !== id));
    }, 900);
    timersRef.current.push(t);
  };

  useEffect(() => {
    if (prefersReduced) return;

    const handleCartFlight = (e: Event) => {
      const detail = (e as CustomEvent<CartFlightDetail>).detail;
      if (!detail?.origin) return;

      const preferDrawer = detail.preferDrawer !== false;
      let attempts = 0;

      // Retry for a few frames so the immediately opened CartDrawer is mounted before measuring
      const tryLaunch = () => {
        attempts += 1;
        const target = findCartTarget(preferDrawer);
        if (target || attempts >= 8) {
          const finalTarget =
            target ??
            (preferDrawer
              ? { x: Math.max(window.innerWidth - 360, 48), y: 38 }
              : { x: window.innerWidth - 36, y: 74 });
          const id = idCounterRef.current++;
          setFlights((prev) => [
            ...prev.slice(-3),
            {
              id,
              origin: detail.origin,
              target: finalTarget,
              palette: detail.palette ?? 'sky',
            },
          ]);
          return;
        }
        window.requestAnimationFrame(tryLaunch);
      };

      window.requestAnimationFrame(tryLaunch);
    };

    const handleWishlistBurst = (e: Event) => {
      const detail = (e as CustomEvent<WishlistBurstDetail>).detail;
      if (!detail?.origin) return;
      const id = idCounterRef.current++;
      setWishlistBursts((prev) => [...prev.slice(-5), { id, ...detail }]);
      const t = window.setTimeout(() => {
        setWishlistBursts((prev) => prev.filter((item) => item.id !== id));
      }, 900);
      timersRef.current.push(t);
    };

    const handleSparkleBurst = (e: Event) => {
      const detail = (e as CustomEvent<SparkleBurstDetail>).detail;
      if (!detail?.origin) return;
      spawnSparkles(detail.origin, detail.count ?? 5);
    };

    window.addEventListener(WHIMSY_EVENTS.cartFlight, handleCartFlight);
    window.addEventListener(WHIMSY_EVENTS.wishlistBurst, handleWishlistBurst);
    window.addEventListener(WHIMSY_EVENTS.sparkleBurst, handleSparkleBurst);

    return () => {
      window.removeEventListener(WHIMSY_EVENTS.cartFlight, handleCartFlight);
      window.removeEventListener(WHIMSY_EVENTS.wishlistBurst, handleWishlistBurst);
      window.removeEventListener(WHIMSY_EVENTS.sparkleBurst, handleSparkleBurst);
    };
  }, [prefersReduced]);

  const handleFlightComplete = (id: number, target: WhimsyPoint) => {
    setFlights((prev) => prev.filter((item) => item.id !== id));
    spawnSparkles(target, 5);
    emitCartBagLanded();
  };

  if (prefersReduced) return null;

  return (
    <div className="whimsy-flight-layer" aria-hidden="true">
      {flights.map((flight) => (
        <FlyingButterflyItem
          key={flight.id}
          flight={flight}
          onComplete={handleFlightComplete}
        />
      ))}

      {wishlistBursts.map((burst) => (
        <div
          key={burst.id}
          className="whimsy-burst-anchor"
          style={{ left: burst.origin.x, top: burst.origin.y }}
        >
          {burst.added ? (
            HEART_OFFSETS.map((p, idx) => (
              <span
                key={idx}
                className="whimsy-burst-particle"
                style={{
                  color: p.color,
                  ['--whimsy-dx' as string]: `${p.dx}px`,
                  ['--whimsy-dy' as string]: `${p.dy}px`,
                  ['--whimsy-rot' as string]: `${p.rot}deg`,
                  ['--whimsy-scale' as string]: `${p.scale}`,
                  animationDelay: `${idx * 35}ms`,
                }}
              >
                {p.kind === 'heart' ? (
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                ) : (
                  <GoldSparkle size={12} />
                )}
              </span>
            ))
          ) : (
            <span className="whimsy-remove-ripple" />
          )}
        </div>
      ))}

      {sparkleBursts.map((burst) => (
        <div
          key={burst.id}
          className="whimsy-burst-anchor"
          style={{ left: burst.origin.x, top: burst.origin.y }}
        >
          {SPARKLE_OFFSETS.slice(0, burst.count).map((s, idx) => (
            <span
              key={idx}
              className="whimsy-burst-sparkle"
              style={{
                color: s.color,
                ['--whimsy-dx' as string]: `${s.dx}px`,
                ['--whimsy-dy' as string]: `${s.dy}px`,
                animationDelay: `${idx * 30}ms`,
              }}
            >
              <GoldSparkle size={s.size} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};
