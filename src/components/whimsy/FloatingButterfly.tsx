import React, { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

export type ButterflyPalette = 'sky' | 'blush' | 'gold' | 'lavender';

interface PaletteColors {
  top: string;
  bottom: string;
  edge: string;
  spot: string;
  body: string;
}

const BUTTERFLY_PALETTES: Record<ButterflyPalette, PaletteColors> = {
  sky: {
    top: '#cde6f8',
    bottom: '#93c3e4',
    edge: '#4d7ca3',
    spot: '#f9e8b8',
    body: '#2a4d6f',
  },
  blush: {
    top: '#fbe1ec',
    bottom: '#f1b9d0',
    edge: '#b8728c',
    spot: '#fff7e6',
    body: '#6e4959',
  },
  gold: {
    top: '#fdf4dc',
    bottom: '#ebd08f',
    edge: '#9c7b38',
    spot: '#ffffff',
    body: '#634d22',
  },
  lavender: {
    top: '#ece6fa',
    bottom: '#c8b6eb',
    edge: '#7360a0',
    spot: '#fdf4dc',
    body: '#4a3d6d',
  },
};

export const ButterflySvg: React.FC<{
  size: number;
  palette: ButterflyPalette;
  className?: string;
}> = ({ size, palette, className = '' }) => {
  const c = BUTTERFLY_PALETTES[palette];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 56"
      fill="none"
      className={`whimsy-butterfly-svg ${className}`}
      aria-hidden="true"
    >
      {/* Left Wing */}
      <g className="whimsy-butterfly__wing whimsy-butterfly__wing--left">
        <path
          d="M31 28C22 10 5 6 4 19C3 28 15 33 27 31"
          fill={c.top}
          fillOpacity="0.92"
          stroke={c.edge}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M29 31C19 31 11 39 16 46C21 52 29 44 31 35"
          fill={c.bottom}
          fillOpacity="0.9"
          stroke={c.edge}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <circle cx="14" cy="19" r="2.2" fill={c.spot} fillOpacity="0.9" />
        <circle cx="20" cy="40" r="1.5" fill={c.spot} fillOpacity="0.85" />
        <path
          d="M28 28C20 22 14 21 9 20"
          stroke={c.edge}
          strokeOpacity="0.45"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </g>

      {/* Right Wing */}
      <g className="whimsy-butterfly__wing whimsy-butterfly__wing--right">
        <path
          d="M33 28C42 10 59 6 60 19C61 28 49 33 37 31"
          fill={c.top}
          fillOpacity="0.92"
          stroke={c.edge}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M35 31C45 31 53 39 48 46C43 52 35 44 33 35"
          fill={c.bottom}
          fillOpacity="0.9"
          stroke={c.edge}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <circle cx="50" cy="19" r="2.2" fill={c.spot} fillOpacity="0.9" />
        <circle cx="44" cy="40" r="1.5" fill={c.spot} fillOpacity="0.85" />
        <path
          d="M36 28C44 22 50 21 55 20"
          stroke={c.edge}
          strokeOpacity="0.45"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
      </g>

      {/* Antennae & Body */}
      <path
        d="M31 20C29 14 26 10 23 9M33 20C35 14 38 10 41 9"
        stroke={c.body}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <circle cx="22.5" cy="9" r="1.1" fill={c.edge} />
      <circle cx="41.5" cy="9" r="1.1" fill={c.edge} />
      <ellipse cx="32" cy="29.5" rx="2.1" ry="9.5" fill={c.body} />
    </svg>
  );
};

export interface FloatingButterflyProps {
  size?: number;
  palette?: ButterflyPalette;
  mode?: 'drift-a' | 'drift-b' | 'drift-c' | 'perched';
  duration?: number;
  delay?: number;
  wingDuration?: number;
  wingDelay?: number;
  tilt?: number;
  interactive?: boolean;
  disperse?: boolean;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

/**
 * Reusable watercolor-inspired SVG butterfly with organic flight paths,
 * gentle wing beats, and optional hover/tap fly-away or multi-butterfly scatter.
 */
export const FloatingButterfly: React.FC<FloatingButterflyProps> = ({
  size = 34,
  palette = 'sky',
  mode = 'drift-a',
  duration,
  delay = 0,
  wingDuration,
  wingDelay = 0,
  tilt = 0,
  interactive = false,
  disperse = false,
  className = '',
  style,
  ariaLabel = 'Flutter butterfly',
}) => {
  const prefersReduced = usePrefersReducedMotion();
  const [flightState, setFlightState] = useState<'idle' | 'away' | 'returning'>('idle');
  const [scatterBurstId, setScatterBurstId] = useState(0);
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

  const triggerInteraction = () => {
    if (prefersReduced || !interactive) return;

    if (disperse) {
      clearTimers();
      setScatterBurstId((prev) => prev + 1);
      const t = window.setTimeout(() => setScatterBurstId(0), 1750);
      timersRef.current.push(t);
      return;
    }

    if (flightState !== 'idle') return;
    clearTimers();
    setFlightState('away');
    const returnTimer = window.setTimeout(() => {
      setFlightState('returning');
      const settleTimer = window.setTimeout(() => {
        setFlightState('idle');
      }, 720);
      timersRef.current.push(settleTimer);
    }, 3200);
    timersRef.current.push(returnTimer);
  };

  const anchorStyle: React.CSSProperties = {
    ...style,
    animationDuration: duration ? `${duration}s` : undefined,
    animationDelay: delay ? `${delay}s` : undefined,
  };

  const innerStyle: React.CSSProperties = {
    transform: tilt ? `rotate(${tilt}deg)` : undefined,
  };

  const scatterPalettes: ButterflyPalette[] =
    palette === 'blush'
      ? ['sky', 'gold', 'lavender']
      : palette === 'gold'
        ? ['sky', 'blush', 'lavender']
        : ['blush', 'gold', 'lavender'];

  const svgNode = (
    <span
      style={{
        display: 'inline-flex',
        ...innerStyle,
      }}
    >
      <ButterflySvg size={size} palette={palette} />
    </span>
  );

  // Use CSS custom style override only when wing timing props are supplied
  const wingTimingVars =
    wingDuration || wingDelay
      ? ({
          '--whimsy-wing-duration': wingDuration ? `${wingDuration}s` : undefined,
          '--whimsy-wing-delay': wingDelay ? `${wingDelay}s` : undefined,
        } as React.CSSProperties)
      : undefined;

  return (
    <span
      className={`whimsy-butterfly-anchor whimsy-butterfly-anchor--${mode} ${className}`}
      style={{ ...anchorStyle, ...wingTimingVars }}
    >
      {interactive ? (
        <button
          type="button"
          className={`whimsy-butterfly-btn ${
            flightState === 'away'
              ? 'is-flying-away'
              : flightState === 'returning'
                ? 'is-returning'
                : ''
          }`}
          onClick={triggerInteraction}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse' && !disperse) {
              triggerInteraction();
            }
          }}
          aria-label={ariaLabel}
        >
          {svgNode}
        </button>
      ) : (
        <span className="whimsy-butterfly-static" aria-hidden="true">
          {svgNode}
        </span>
      )}

      {disperse && scatterBurstId > 0 && !prefersReduced && (
        <span key={scatterBurstId} className="whimsy-butterfly-scatter" aria-hidden="true">
          {scatterPalettes.map((p, i) => (
            <span
              key={p}
              className={`whimsy-butterfly-scatter__item whimsy-butterfly-scatter__item--${i}`}
            >
              <ButterflySvg size={Math.max(16, Math.round(size * 0.62))} palette={p} />
            </span>
          ))}
        </span>
      )}
    </span>
  );
};
