import React, { useEffect, useId, useRef } from 'react';

export interface PeekingCatProps {
  size?: number;
  className?: string;
}

/**
 * Interactive Golden Tabby Kitten peeking from behind a horizontal divider
 * line with a satin blue ribbon bow (integrated directly from
 * 03_hidden_peeking_cat.html). Idle ear wiggles invite tapping/clicking the
 * ears to pop up, rest paws on the line, blink happily, and tuck back down.
 */
export const PeekingCat: React.FC<PeekingCatProps> = ({ size = 68, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `pjc-peek-${uid}-${name}`;

  const kittenMoverRef = useRef<SVGGElement | null>(null);
  const peekPawsRef = useRef<SVGGElement | null>(null);
  const earHitboxRef = useRef<SVGRectElement | null>(null);
  const earLRef = useRef<SVGGElement | null>(null);
  const earRRef = useRef<SVGGElement | null>(null);
  const eyeOpenGroupRef = useRef<SVGGElement | null>(null);
  const blinkLidsRef = useRef<SVGGElement | null>(null);

  const hideTimerRef = useRef<number | null>(null);
  const blinkTimerRef = useRef<number | null>(null);
  const blinkEndTimerRef = useRef<number | null>(null);
  const isPeekingRef = useRef(false);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
      if (blinkTimerRef.current !== null) window.clearTimeout(blinkTimerRef.current);
      if (blinkEndTimerRef.current !== null) window.clearTimeout(blinkEndTimerRef.current);
    };
  }, []);

  const doBlink = () => {
    eyeOpenGroupRef.current?.classList.add('is-blinking');
    blinkLidsRef.current?.classList.add('is-blinking');
    blinkEndTimerRef.current = window.setTimeout(() => {
      eyeOpenGroupRef.current?.classList.remove('is-blinking');
      blinkLidsRef.current?.classList.remove('is-blinking');
    }, 160);
  };

  const perkEars = (active: boolean) => {
    earLRef.current?.classList.toggle('perk', active);
    earRRef.current?.classList.toggle('perk', active);
  };

  const triggerPeek = () => {
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    if (blinkTimerRef.current !== null) window.clearTimeout(blinkTimerRef.current);

    // Move the hitbox up with the kitten's head/ears when peeking
    earHitboxRef.current?.setAttribute('y', '30');

    kittenMoverRef.current?.classList.remove('is-hiding');
    kittenMoverRef.current?.classList.add('is-peeking');
    peekPawsRef.current?.classList.add('is-visible');
    perkEars(true);
    isPeekingRef.current = true;

    // Cute happy blink while looking straight at you
    blinkTimerRef.current = window.setTimeout(() => {
      if (isPeekingRef.current) doBlink();
    }, 950);

    // Smoothly tuck back down under the line after ~2.4s
    hideTimerRef.current = window.setTimeout(() => {
      kittenMoverRef.current?.classList.remove('is-peeking');
      kittenMoverRef.current?.classList.add('is-hiding');
      peekPawsRef.current?.classList.remove('is-visible');
      perkEars(false);
      earHitboxRef.current?.setAttribute('y', '130');
      isPeekingRef.current = false;
    }, 2400);
  };

  const height = Math.round(size * (310 / 480));

  return (
    <div className={`whimsy-peeking-cat ${className}`}>
      <svg
        className="cat-svg"
        width={size}
        height={height}
        viewBox="0 0 480 310"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Soft Golden Tabby Fur Gradients */}
          <linearGradient id={id('fur-gold')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f6c477" />
            <stop offset="55%" stopColor="#eab05d" />
            <stop offset="100%" stopColor="#d89640" />
          </linearGradient>

          <linearGradient id={id('fur-gold-body')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f4be6c" />
            <stop offset="70%" stopColor="#e3a149" />
            <stop offset="100%" stopColor="#cc8632" />
          </linearGradient>

          <linearGradient id={id('fur-cream')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#fdf4e3" />
          </linearGradient>

          <linearGradient id={id('ear-pink')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffc1cc" />
            <stop offset="100%" stopColor="#f79bb0" />
          </linearGradient>

          {/* Vibrant Clear Blue Iris Ring Gradients */}
          <radialGradient id={id('blue-iris-l')} cx="50%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#7fe3ff" />
            <stop offset="50%" stopColor="#00bfff" />
            <stop offset="80%" stopColor="#1e90ff" />
            <stop offset="100%" stopColor="#0f2f66" />
          </radialGradient>

          <radialGradient id={id('blue-iris-r')} cx="50%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#7fe3ff" />
            <stop offset="50%" stopColor="#00bfff" />
            <stop offset="80%" stopColor="#1e90ff" />
            <stop offset="100%" stopColor="#0f2f66" />
          </radialGradient>

          {/* Satin Blue Ribbon Bow Gradients */}
          <linearGradient id={id('bow-blue-main')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="55%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>

          <linearGradient id={id('bow-blue-dark')} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>

          {/* Golden Butterfly Collar Charm Gradients */}
          <linearGradient id={id('gold-wing-top')} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff4b8" />
            <stop offset="40%" stopColor="#facc15" />
            <stop offset="85%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>

          {/* Mask clips everything below the horizontal line (y = 240) */}
          <clipPath id={id('above-line-clip')}>
            <rect x="0" y="0" width="480" height="240" />
          </clipPath>

          {/* Eye clip paths */}
          <clipPath id={id('clip-eye-l')}>
            <ellipse cx="192" cy="176" rx="26.5" ry="27.5" />
          </clipPath>
          <clipPath id={id('clip-eye-r')}>
            <ellipse cx="288" cy="176" rx="26.5" ry="27.5" />
          </clipPath>
        </defs>

        {/* CLIPPED KITTEN LAYER (Everything below y=240 is cleanly hidden) */}
        <g clipPath={`url(#${id('above-line-clip')})`}>
          <g ref={kittenMoverRef} className="kitten-mover">
            <g className="happy-bob">
              {/* Left Ear */}
              <g ref={earLRef} className="ear-l">
                <path
                  d="M 150 144 C 134 98, 138 56, 160 44 C 172 38, 190 52, 210 88 Z"
                  fill={`url(#${id('fur-gold')})`}
                  stroke="#3a2515"
                  strokeWidth="4.2"
                  strokeLinejoin="round"
                />
                <path d="M 158 132 C 148 98, 150 70, 164 62 C 172 58, 184 72, 196 96 Z" fill={`url(#${id('ear-pink')})`} />
                {/* White inner ear fluff tufts */}
                <path d="M 158 118 L 170 110 L 166 102 L 178 98 L 174 90 L 190 98 L 178 124 Z" fill="#ffffff" />
              </g>

              {/* Right Ear */}
              <g ref={earRRef} className="ear-r">
                <path
                  d="M 330 144 C 346 98, 342 56, 320 44 C 308 38, 290 52, 270 88 Z"
                  fill={`url(#${id('fur-gold')})`}
                  stroke="#3a2515"
                  strokeWidth="4.2"
                  strokeLinejoin="round"
                />
                <path d="M 322 132 C 332 98, 330 70, 316 62 C 308 58, 296 72, 284 96 Z" fill={`url(#${id('ear-pink')})`} />
                {/* White inner ear fluff tufts */}
                <path d="M 322 118 L 310 110 L 314 102 L 302 98 L 306 90 L 290 98 L 302 124 Z" fill="#ffffff" />
              </g>

              {/* Round Chubby Head with Fluffy Cheek Tufts */}
              <path
                d="M 126 184
                   C 120 142, 156 88, 240 88
                   C 324 88, 360 142, 354 184
                   L 368 192
                   L 354 204
                   L 362 214
                   C 340 242, 294 256, 240 256
                   C 186 256, 140 242, 118 214
                   L 126 204
                   L 112 192 Z"
                fill={`url(#${id('fur-gold')})`}
                stroke="#3a2515"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />

              {/* Fluffy White Lower Cheeks & Muzzle Mask */}
              <path
                d="M 126 204
                   C 150 198, 178 198, 204 204
                   C 216 180, 228 168, 240 168
                   C 252 168, 264 180, 276 204
                   C 302 198, 330 198, 354 204
                   C 334 240, 292 252, 240 252
                   C 188 252, 146 240, 126 204 Z"
                fill={`url(#${id('fur-cream')})`}
              />

              {/* Forehead M-mark Tabby Stripes */}
              <path d="M 240 92 C 236 110, 234 126, 236 138" fill="none" stroke="#c87d2e" strokeWidth="8" strokeLinecap="round" opacity="0.72" />
              <path d="M 216 98 C 212 112, 214 126, 220 134" fill="none" stroke="#c87d2e" strokeWidth="7" strokeLinecap="round" opacity="0.65" />
              <path d="M 264 98 C 268 112, 266 126, 260 134" fill="none" stroke="#c87d2e" strokeWidth="7" strokeLinecap="round" opacity="0.65" />

              {/* Side Cheek Caramel Stripes */}
              <path d="M 134 170 C 150 168, 162 172, 168 178" fill="none" stroke="#c87d2e" strokeWidth="6.5" strokeLinecap="round" opacity="0.65" />
              <path d="M 132 188 C 148 186, 160 190, 166 196" fill="none" stroke="#c87d2e" strokeWidth="6" strokeLinecap="round" opacity="0.58" />
              <path d="M 346 170 C 330 168, 318 172, 312 178" fill="none" stroke="#c87d2e" strokeWidth="6.5" strokeLinecap="round" opacity="0.65" />
              <path d="M 348 188 C 332 186, 320 190, 314 196" fill="none" stroke="#c87d2e" strokeWidth="6" strokeLinecap="round" opacity="0.58" />

              {/* Tiny pale cream eyebrow dots */}
              <ellipse cx="204" cy="138" rx="6.8" ry="4" fill="#fff6df" transform="rotate(-12 204 138)" />
              <ellipse cx="276" cy="138" rx="6.8" ry="4" fill="#fff6df" transform="rotate(12 276 138)" />

              {/* Rosy Happy Blush Ovals */}
              <ellipse className="blush-oval" cx="156" cy="208" rx="16" ry="9" fill="#ff9eb5" />
              <ellipse className="blush-oval" cx="324" cy="208" rx="16" ry="9" fill="#ff9eb5" />

              {/* Delicate Curved Whiskers */}
              <g stroke="#3a2515" strokeWidth="2.4" strokeLinecap="round" opacity="0.88">
                <path d="M 136 204 C 114 198, 96 198, 80 202" fill="none" />
                <path d="M 138 214 C 114 214, 96 220, 82 228" fill="none" />
                <path d="M 344 204 C 366 198, 384 198, 400 202" fill="none" />
                <path d="M 342 214 C 366 214, 384 220, 398 228" fill="none" />
              </g>

              {/* Tiny Pink Triangle Nose & Happy Smiling Cat Mouth */}
              <g transform="translate(240, 200)">
                <path
                  d="M -8 -3 C -8 -7, 8 -7, 8 -3 C 8 2, 2 6, 0 6 C -2 6, -8 2, -8 -3 Z"
                  fill="#ff8fa3"
                  stroke="#3a2515"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path
                  d="M -14 10 C -11 20, -2 20, 0 10 C 2 20, 11 20, 14 10"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="2.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path d="M 0 6 L 0 11" stroke="#3a2515" strokeWidth="2.4" strokeLinecap="round" />
              </g>

              {/* Closed happy lids for natural blink */}
              <g ref={blinkLidsRef} className="blink-lids">
                <path d="M 168 180 C 180 162, 204 162, 216 180" fill="none" stroke="#3a2515" strokeWidth="4.4" strokeLinecap="round" />
                <path d="M 264 180 C 276 162, 300 162, 312 180" fill="none" stroke="#3a2515" strokeWidth="4.4" strokeLinecap="round" />
              </g>

              {/* Big Round Sparkling Eyes (White Sclera + Clear Blue Iris + Dilated Pupil) */}
              <g ref={eyeOpenGroupRef} className="eye-open-group">
                {/* Pure White Sclera Sockets */}
                <ellipse cx="192" cy="176" rx="27" ry="28" fill="#ffffff" stroke="#0f172a" strokeWidth="3.6" />
                <ellipse cx="288" cy="176" rx="27" ry="28" fill="#ffffff" stroke="#0f172a" strokeWidth="3.6" />

                {/* Left Eye */}
                <g clipPath={`url(#${id('clip-eye-l')})`}>
                  <circle cx="192" cy="176" r="22.8" fill={`url(#${id('blue-iris-l')})`} />
                  <circle cx="192" cy="176" r="18.8" fill="#09070a" stroke="#1e90ff" strokeWidth="1.5" />
                  <ellipse cx="184" cy="166" rx="5.8" ry="5.2" fill="#ffffff" opacity="0.98" />
                  <circle cx="200" cy="185" r="2.6" fill="#e0f7ff" opacity="0.9" />
                  <path d="M 178 189 C 185 196, 199 196, 206 189 C 199 193, 185 193, 178 189 Z" fill="#7fe3ff" opacity="0.4" />
                </g>

                {/* Right Eye */}
                <g clipPath={`url(#${id('clip-eye-r')})`}>
                  <circle cx="288" cy="176" r="22.8" fill={`url(#${id('blue-iris-r')})`} />
                  <circle cx="288" cy="176" r="18.8" fill="#09070a" stroke="#1e90ff" strokeWidth="1.5" />
                  <ellipse cx="280" cy="166" rx="5.8" ry="5.2" fill="#ffffff" opacity="0.98" />
                  <circle cx="296" cy="185" r="2.6" fill="#e0f7ff" opacity="0.9" />
                  <path d="M 274 189 C 281 196, 295 196, 302 189 C 295 193, 281 193, 274 189 Z" fill="#7fe3ff" opacity="0.4" />
                </g>

                {/* Crisp dark upper eyeliner rims */}
                <path d="M 165 174 C 167 153, 184 146, 197 148 C 209 149, 217 158, 219 172" fill="none" stroke="#181008" strokeWidth="3.6" strokeLinecap="round" />
                <path d="M 315 174 C 313 153, 296 146, 283 148 C 271 149, 263 158, 261 172" fill="none" stroke="#181008" strokeWidth="3.6" strokeLinecap="round" />
              </g>

              {/* Golden Butterfly Collar Peek at Bottom Edge */}
              <g transform="translate(240, 240)">
                <circle cx="0" cy="-2" r="4.5" fill="none" stroke="#facc15" strokeWidth="2" />
                <path d="M -2 -1 C -12 -12, -26 -10, -23 2 C -21 8, -10 9, -2 4 Z" fill={`url(#${id('gold-wing-top')})`} stroke="#78350f" strokeWidth="1.6" />
                <path d="M 2 -1 C 12 -12, 26 -10, 23 2 C 21 8, 10 9, 2 4 Z" fill={`url(#${id('gold-wing-top')})`} stroke="#78350f" strokeWidth="1.6" />
              </g>
            </g>
          </g>
        </g>

        {/* HORIZONTAL LINE WITH CUTE SATIN BLUE BOW */}
        <line x1="36" y1="240" x2="444" y2="240" stroke="#3a2515" strokeWidth="5.5" strokeLinecap="round" />

        {/* Tiny white paws resting ON TOP of the line when peeking */}
        <g ref={peekPawsRef} className="peek-paws">
          {/* Left Paw */}
          <g transform="translate(152, 236)">
            <path
              d="M -22 4 C -24 -10, -10 -18, 4 -16 C 18 -14, 24 -4, 22 6 C 12 10, -12 10, -22 4 Z"
              fill={`url(#${id('fur-cream')})`}
              stroke="#3a2515"
              strokeWidth="3.6"
              strokeLinejoin="round"
            />
            <path d="M -6 -6 L -6 6" stroke="#f497b6" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M 8 -5 L 8 6" stroke="#f497b6" strokeWidth="2.6" strokeLinecap="round" />
          </g>
          {/* Right Paw */}
          <g transform="translate(328, 236)">
            <path
              d="M -22 6 C -24 -4, -18 -14, -4 -16 C 10 -18, 24 -10, 22 4 C 12 10, -12 10, -22 6 Z"
              fill={`url(#${id('fur-cream')})`}
              stroke="#3a2515"
              strokeWidth="3.6"
              strokeLinejoin="round"
            />
            <path d="M -8 -5 L -8 6" stroke="#f497b6" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M 6 -6 L 6 6" stroke="#f497b6" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        </g>

        {/* Charming Satin Blue Ribbon Bow sitting on the right side of the line */}
        <g transform="translate(382, 240)">
          {/* Hanging ribbon tails */}
          <path
            d="M -4 2 C -10 18, -16 32, -24 44 L -10 38 L -6 48 C -2 32, 0 18, 0 4 Z"
            fill={`url(#${id('bow-blue-dark')})`}
            stroke="#1e3a8a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M 4 2 C 10 18, 16 32, 24 44 L 10 38 L 6 48 C 2 32, 0 18, 0 4 Z"
            fill={`url(#${id('bow-blue-dark')})`}
            stroke="#1e3a8a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Left ribbon loop */}
          <path
            d="M -3 -2 C -18 -20, -40 -14, -34 2 C -30 14, -14 10, -3 2 Z"
            fill={`url(#${id('bow-blue-main')})`}
            stroke="#1e3a8a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M -10 -4 C -18 -10, -26 -6, -24 0" fill="none" stroke="#dbeafe" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          {/* Right ribbon loop */}
          <path
            d="M 3 -2 C 18 -20, 40 -14, 34 2 C 30 14, 14 10, 3 2 Z"
            fill={`url(#${id('bow-blue-main')})`}
            stroke="#1e3a8a"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M 10 -4 C 18 -10, 26 -6, 24 0" fill="none" stroke="#dbeafe" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          {/* Center ribbon knot */}
          <rect x="-7" y="-7" width="14" height="14" rx="5" fill="#2563eb" stroke="#1e3a8a" strokeWidth="2.2" />
          <ellipse cx="-2" cy="-2" rx="2.5" ry="2" fill="#93c5fd" opacity="0.65" />
        </g>

        {/* GENEROUS INTERACTIVE HITBOX OVER THE EARS */}
        <rect
          ref={earHitboxRef}
          className="ear-hitbox"
          x="115"
          y="130"
          width="250"
          height="120"
          rx="24"
          onClick={triggerPeek}
          onTouchStart={(e) => {
            e.preventDefault();
            triggerPeek();
          }}
        />
      </svg>
    </div>
  );
};
