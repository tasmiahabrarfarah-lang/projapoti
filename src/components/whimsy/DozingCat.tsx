import React, { useEffect, useId, useRef } from 'react';

export interface DozingCatProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Interactive Golden Tabby Kitten dozing-off animation integrated directly from
 * golden_tabby_kitten_dozing_off.html. Click, tap, or press Enter/Space to run
 * the wake, big yawn, blink, paw-lift & 3-lick sparkle sequence, then doze back off.
 */
export const DozingCat: React.FC<DozingCatProps> = ({
  size = 215,
  className = '',
  style,
}) => {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `pjc-doze-${uid}-${name}`;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const sleepZzzRef = useRef<SVGGElement | null>(null);
  const earLRef = useRef<SVGGElement | null>(null);
  const earRRef = useRef<SVGGElement | null>(null);
  const pawGlintRef = useRef<SVGGElement | null>(null);

  const isBusyRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const triggerSequenceRef = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;

    const schedule = (fn: () => void, ms: number) => {
      const t = window.setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timersRef.current.push(t);
    };

    const setEyeMode = (mode: '' | 'open' | 'yawn' | 'heavy') => {
      const stage = stageRef.current;
      if (!stage) return;
      stage.classList.remove('eyes-mode-open', 'eyes-mode-yawn', 'eyes-mode-heavy');
      if (mode) stage.classList.add(`eyes-mode-${mode}`);
    };

    const twitchEar = (el: SVGGElement | null, ms = 220) => {
      if (!el) return;
      el.classList.add('twitch');
      schedule(() => el.classList.remove('twitch'), ms);
    };

    const triggerGlint = () => {
      const pawGlint = pawGlintRef.current;
      if (!pawGlint) return;
      pawGlint.classList.remove('sparkle');
      // Force reflow so rapid replays work cleanly
      void pawGlint.getBoundingClientRect();
      pawGlint.classList.add('sparkle');
    };

    const runDozeSequence = () => {
      const stage = stageRef.current;
      if (!stage || isBusyRef.current) return;
      isBusyRef.current = true;
      stage.classList.add('is-busy');

      // 1. Wakes up slightly: fade Zzz, perk head & twitch ears
      sleepZzzRef.current?.classList.add('is-hidden');
      stage.classList.add('state-wake');
      twitchEar(earRRef.current, 220);
      twitchEar(earLRef.current, 180);

      // 2. Big Cute Yawn (t = 420ms)
      schedule(() => {
        stage.classList.remove('state-wake');
        stage.classList.add('state-yawn');
        setEyeMode('yawn');
      }, 420);

      // Close yawn mouth & blink open briefly (t = 1750ms)
      schedule(() => {
        stage.classList.remove('state-yawn');
        setEyeMode('open');
      }, 1750);

      // Quick natural blink before licking paw (t = 2150ms)
      schedule(() => setEyeMode(''), 2150);
      schedule(() => setEyeMode('open'), 2310);

      // 3. Lift front paw & lick 3 rhythmic times (t = 2550ms)
      schedule(() => {
        stage.classList.add('state-lick');
        setEyeMode('yawn');
      }, 2550);

      // Lick 1
      schedule(() => {
        stage.classList.add('state-lick-dip', 'tongue-out');
      }, 2880);
      schedule(() => {
        stage.classList.remove('state-lick-dip', 'tongue-out');
      }, 3160);

      // Lick 2
      schedule(() => {
        stage.classList.add('state-lick-dip', 'tongue-out');
      }, 3440);
      schedule(() => {
        stage.classList.remove('state-lick-dip', 'tongue-out');
        triggerGlint();
      }, 3720);

      // Lick 3
      schedule(() => {
        stage.classList.add('state-lick-dip', 'tongue-out');
      }, 4000);
      schedule(() => {
        stage.classList.remove('state-lick-dip', 'tongue-out');
      }, 4280);

      // Lower paw back down (t = 4560ms)
      schedule(() => {
        stage.classList.remove('state-lick');
        setEyeMode('open');
      }, 4560);

      // 4. Sleepy heavy blinks settling back down (t = 5050ms)
      schedule(() => {
        stage.classList.add('state-sleepy');
        setEyeMode('heavy');
      }, 5050);

      schedule(() => setEyeMode(''), 5420);
      schedule(() => setEyeMode('heavy'), 5680);

      // Return fully to peaceful dozing & drifting Zzz (t = 6150ms)
      schedule(() => {
        stage.classList.remove('state-sleepy');
        setEyeMode('');
        sleepZzzRef.current?.classList.remove('is-hidden');
        stage.classList.remove('is-busy');
        isBusyRef.current = false;
      }, 6150);
    };

    triggerSequenceRef.current = runDozeSequence;

    const stageEl = stageRef.current;
    const handleTouchStart = (e: TouchEvent) => {
      e.preventDefault();
      runDozeSequence();
    };
    stageEl?.addEventListener('touchstart', handleTouchStart, { passive: false });

    return () => {
      cancelled = true;
      stageEl?.removeEventListener('touchstart', handleTouchStart);
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  const height = Math.round(size * (400 / 460));

  return (
    <div
      ref={stageRef}
      className={`whimsy-dozing-cat ${className}`}
      style={style}
      tabIndex={0}
      role="button"
      aria-label="Sleeping golden tabby kitten. Click to watch it yawn and groom its paw."
      onClick={() => triggerSequenceRef.current()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerSequenceRef.current();
        }
      }}
    >
      <svg
        className="cat-svg"
        width={size}
        height={height}
        viewBox="0 0 460 400"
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

          {/* Vibrant Clear Blue Iris Gradients */}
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

          {/* Bright Blue Collar Gradient */}
          <linearGradient id={id('collar-blue')} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1d4ed8" />
            <stop offset="50%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>

          {/* Gleaming Golden Butterfly Charm Gradients */}
          <linearGradient id={id('gold-wing-top')} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fff4b8" />
            <stop offset="40%" stopColor="#facc15" />
            <stop offset="85%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>

          <linearGradient id={id('gold-wing-bot')} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="65%" stopColor="#eab308" />
            <stop offset="100%" stopColor="#a16207" />
          </linearGradient>

          {/* Eye clip paths */}
          <clipPath id={id('clip-eye-l')}>
            <ellipse cx="180" cy="186" rx="28" ry="29" />
          </clipPath>
          <clipPath id={id('clip-eye-r')}>
            <ellipse cx="280" cy="186" rx="28" ry="29" />
          </clipPath>
        </defs>

        {/* Gentle soft oval contact shadow */}
        <ellipse cx="230" cy="364" rx="138" ry="15" fill="#3a2818" opacity="0.085" />

        {/* Floating stylized Zzz particles */}
        <g
          className="sleep-zzz"
          ref={sleepZzzRef}
          fill="#9a6b42"
          fontFamily="Georgia, serif"
          fontStyle="italic"
          fontWeight="bold"
        >
          <text className="zzz-1" x="342" y="128" fontSize="22">
            z
          </text>
          <text className="zzz-2" x="366" y="102" fontSize="16">
            z
          </text>
          <text className="zzz-3" x="386" y="78" fontSize="12">
            z
          </text>
        </g>

        {/* Fluffy striped golden tail curling softly out to the right */}
        <g className="tail-group">
          <path
            d="M 298 332 C 350 330, 386 300, 382 252 C 378 220, 354 206, 338 222 C 324 236, 332 256, 344 260 C 354 264, 358 278, 346 294 C 334 310, 310 314, 286 312 Z"
            fill={`url(#${id('fur-gold-body')})`}
            stroke="#3a2515"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <path
            d="M 352 292 C 362 296, 368 302, 370 308"
            fill="none"
            stroke="#b96d27"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M 366 268 C 374 270, 380 272, 384 274"
            fill="none"
            stroke="#b96d27"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.7"
          />
          <path
            d="M 360 246 C 368 246, 374 248, 378 252"
            fill="none"
            stroke="#b96d27"
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M 338 222 C 324 236, 332 256, 344 260 C 354 264, 360 246, 354 230 C 350 220, 344 218, 338 222 Z"
            fill={`url(#${id('fur-cream')})`}
            stroke="#3a2515"
            strokeWidth="2"
            opacity="0.96"
          />
        </g>

        {/* Main Body + Head Wrapper */}
        <g className="body-stretch">
          {/* Seated Chubby Golden-and-White Body */}
          <g className="breathing-body">
            <path
              d="M 134 338
                 C 122 296, 138 238, 178 222
                 C 202 212, 258 212, 282 222
                 C 322 238, 338 296, 326 338
                 C 316 364, 278 366, 230 366
                 C 182 366, 144 364, 134 338 Z"
              fill={`url(#${id('fur-gold-body')})`}
              stroke="#3a2515"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />

            {/* Subtle tabby stripes on flanks */}
            <path
              d="M 140 278 C 154 274, 168 274, 178 278"
              fill="none"
              stroke="#b96d27"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.58"
            />
            <path
              d="M 136 300 C 152 296, 166 296, 176 300"
              fill="none"
              stroke="#b96d27"
              strokeWidth="5.8"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M 320 278 C 306 274, 292 274, 282 278"
              fill="none"
              stroke="#b96d27"
              strokeWidth="6"
              strokeLinecap="round"
              opacity="0.58"
            />
            <path
              d="M 324 300 C 308 296, 294 296, 284 300"
              fill="none"
              stroke="#b96d27"
              strokeWidth="5.8"
              strokeLinecap="round"
              opacity="0.55"
            />

            {/* Fluffy Pure White Chest Tuft & Belly */}
            <path
              d="M 176 244
                 C 178 278, 180 318, 176 358
                 L 284 358
                 C 280 318, 282 278, 284 244
                 C 264 252, 196 252, 176 244 Z"
              fill={`url(#${id('fur-cream')})`}
            />
            <path
              d="M 198 286 C 208 296, 214 290, 222 300 C 230 308, 236 296, 244 300 C 254 294, 260 296, 264 286"
              fill="none"
              stroke="#eddcc4"
              strokeWidth="2.6"
              strokeLinecap="round"
            />

            {/* Right Front Paw (Stationary) */}
            <g>
              <path
                d="M 238 306 L 232 346 C 228 360, 238 368, 256 368 C 276 368, 288 360, 284 346 L 276 306 Z"
                fill={`url(#${id('fur-gold-body')})`}
                stroke="#3a2515"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path
                d="M 233 346 C 229 359, 239 367, 256 367 C 275 367, 287 359, 283 346 C 272 340, 244 340, 233 346 Z"
                fill={`url(#${id('fur-cream')})`}
                stroke="#3a2515"
                strokeWidth="3.6"
              />
              <path
                d="M 250 353 L 250 366"
                stroke="#f497b6"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M 266 353 L 266 366"
                stroke="#f497b6"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </g>
          </g>

          {/* Head, Ears, Collar & Facial Features */}
          <g className="head-nod-wrap">
            <g className="head-pose">
              {/* Left Ear */}
              <g className="ear-l" ref={earLRef}>
                <path
                  d="M 138 152 C 122 106, 126 62, 148 50 C 160 44, 178 58, 198 96 Z"
                  fill={`url(#${id('fur-gold')})`}
                  stroke="#3a2515"
                  strokeWidth="4.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M 146 140 C 136 106, 138 76, 152 68 C 160 64, 172 78, 184 104 Z"
                  fill={`url(#${id('ear-pink')})`}
                />
                <path
                  d="M 146 126 L 158 118 L 154 110 L 166 106 L 162 98 L 178 106 L 166 132 Z"
                  fill="#ffffff"
                />
              </g>

              {/* Right Ear */}
              <g className="ear-r" ref={earRRef}>
                <path
                  d="M 322 152 C 338 106, 334 62, 312 50 C 300 44, 282 58, 262 96 Z"
                  fill={`url(#${id('fur-gold')})`}
                  stroke="#3a2515"
                  strokeWidth="4.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M 314 140 C 324 106, 322 76, 308 68 C 300 64, 288 78, 276 104 Z"
                  fill={`url(#${id('ear-pink')})`}
                />
                <path
                  d="M 314 126 L 302 118 L 306 110 L 294 106 L 298 98 L 282 106 L 294 132 Z"
                  fill="#ffffff"
                />
              </g>

              {/* Round Chubby Head Shape with Fluffy Cheek Tufts */}
              <path
                d="M 114 192
                   C 108 150, 146 96, 230 96
                   C 314 96, 352 150, 346 192
                   L 360 200
                   L 346 212
                   L 354 222
                   C 332 250, 284 262, 230 262
                   C 176 262, 128 250, 106 222
                   L 114 212
                   L 100 200 Z"
                fill={`url(#${id('fur-gold')})`}
                stroke="#3a2515"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />

              {/* Fluffy White Lower Cheeks & Muzzle Mask */}
              <path
                d="M 114 212
                   C 138 206, 168 206, 194 212
                   C 206 188, 218 176, 230 176
                   C 242 176, 254 188, 266 212
                   C 292 206, 322 206, 346 212
                   C 326 248, 282 260, 230 260
                   C 178 260, 134 248, 114 212 Z"
                fill={`url(#${id('fur-cream')})`}
              />

              {/* Cute Forehead M-mark Tabby Stripes */}
              <path
                d="M 230 100 C 226 118, 224 134, 226 146"
                fill="none"
                stroke="#c87d2e"
                strokeWidth="8"
                strokeLinecap="round"
                opacity="0.72"
              />
              <path
                d="M 206 106 C 202 120, 204 134, 210 142"
                fill="none"
                stroke="#c87d2e"
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.65"
              />
              <path
                d="M 254 106 C 258 120, 256 134, 250 142"
                fill="none"
                stroke="#c87d2e"
                strokeWidth="7"
                strokeLinecap="round"
                opacity="0.65"
              />

              {/* Side Cheek Caramel Stripes */}
              <path
                d="M 122 178 C 138 176, 150 180, 156 186"
                fill="none"
                stroke="#c87d2e"
                strokeWidth="6.5"
                strokeLinecap="round"
                opacity="0.65"
              />
              <path
                d="M 120 196 C 136 194, 148 198, 154 204"
                fill="none"
                stroke="#c87d2e"
                strokeWidth="6"
                strokeLinecap="round"
                opacity="0.58"
              />
              <path
                d="M 338 178 C 322 176, 310 180, 304 186"
                fill="none"
                stroke="#c87d2e"
                strokeWidth="6.5"
                strokeLinecap="round"
                opacity="0.65"
              />
              <path
                d="M 340 196 C 324 194, 312 198, 306 204"
                fill="none"
                stroke="#c87d2e"
                strokeWidth="6"
                strokeLinecap="round"
                opacity="0.58"
              />

              {/* Tiny pale cream eyebrow dots */}
              <ellipse
                cx="192"
                cy="146"
                rx="7"
                ry="4.2"
                fill="#fff6df"
                transform="rotate(-12 192 146)"
              />
              <ellipse
                cx="268"
                cy="146"
                rx="7"
                ry="4.2"
                fill="#fff6df"
                transform="rotate(12 268 146)"
              />

              {/* Rosy Blush Ovals */}
              <ellipse className="blush-oval" cx="144" cy="216" rx="16.5" ry="9.5" fill="#ff8fab" />
              <ellipse className="blush-oval" cx="316" cy="216" rx="16.5" ry="9.5" fill="#ff8fab" />

              {/* Delicate Whiskers */}
              <g stroke="#3a2515" strokeWidth="2.4" strokeLinecap="round" opacity="0.88">
                <path d="M 124 212 C 102 206, 84 206, 68 210" fill="none" />
                <path d="M 126 222 C 102 222, 84 228, 70 236" fill="none" />
                <path d="M 336 212 C 358 206, 376 206, 392 210" fill="none" />
                <path d="M 334 222 C 358 222, 376 228, 390 236" fill="none" />
              </g>

              {/* Tiny Pink Triangle Nose */}
              <g transform="translate(230, 208)">
                <path
                  d="M -8 -3 C -8 -7, 8 -7, 8 -3 C 8 2, 2 6, 0 6 C -2 6, -8 2, -8 -3 Z"
                  fill="#ff8fa3"
                  stroke="#3a2515"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />

                {/* Normal Sweet 'w' Mouth */}
                <g className="mouth-normal">
                  <path
                    d="M -14 10 C -11 19, -2 19, 0 10 C 2 19, 11 19, 14 10"
                    fill="none"
                    stroke="#3a2515"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path d="M 0 6 L 0 11" stroke="#3a2515" strokeWidth="2.4" strokeLinecap="round" />
                </g>

                {/* Big Cute Kitten Yawn Mouth */}
                <g className="mouth-yawn">
                  <ellipse cx="0" cy="22" rx="18" ry="20" fill="#7f1d1d" stroke="#3a2515" strokeWidth="3" />
                  {/* Little pink curled tongue inside yawn */}
                  <path d="M -12 31 C -6 18, 6 18, 12 31 C 7 40, -7 40, -12 31 Z" fill="#fb7185" />
                  {/* Tiny cute kitten teeth */}
                  <path d="M -8 5 L -5 10 L -2 5 Z" fill="#ffffff" />
                  <path d="M 2 5 L 5 10 L 8 5 Z" fill="#ffffff" />
                </g>

                {/* Cute Pink Lick Tongue (extends during paw lick) */}
                <g className="lick-tongue">
                  <path
                    d="M -9 14 C -10 24, -4 32, 0 32 C 4 32, 10 24, 9 14 Z"
                    fill="#ff85a2"
                    stroke="#3a2515"
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 0 16 L 0 27"
                    stroke="#f43f5e"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    opacity="0.65"
                  />
                </g>
              </g>

              {/* Eye State 1: Peaceful Dozing Sleeping Curves (Default) */}
              <g className="eyes-doze">
                <path
                  d="M 156 188 C 168 204, 194 204, 206 188"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <path
                  d="M 156 188 L 148 183"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="M 254 188 C 266 204, 292 204, 304 188"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <path
                  d="M 304 188 L 312 183"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </g>

              {/* Eye State 2: Tightly Squeezed Yawn Arcs (^ ^) */}
              <g className="eyes-yawn">
                <path
                  d="M 156 190 C 168 170, 194 170, 206 190"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                />
                <path
                  d="M 254 190 C 266 170, 292 170, 304 190"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                />
              </g>

              {/* Eye State 3: Open Expressive Blue Eyes (Pure White Sclera) */}
              <g className="eyes-open">
                <ellipse
                  cx="180"
                  cy="186"
                  rx="28.5"
                  ry="29.5"
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="3.6"
                />
                <ellipse
                  cx="280"
                  cy="186"
                  rx="28.5"
                  ry="29.5"
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="3.6"
                />

                <g clipPath={`url(#${id('clip-eye-l')})`}>
                  <circle cx="180" cy="186" r="24" fill={`url(#${id('blue-iris-l')})`} />
                  <circle cx="180" cy="186" r="20.2" fill="#09070a" stroke="#1e90ff" strokeWidth="1.6" />
                  <ellipse cx="171.5" cy="175" rx="6.2" ry="5.6" fill="#ffffff" opacity="0.98" />
                  <circle cx="188.5" cy="195.5" r="2.6" fill="#e0f7ff" opacity="0.9" />
                  <path
                    d="M 164 201 C 172 208, 188 208, 196 201 C 188 205, 172 205, 164 201 Z"
                    fill="#7fe3ff"
                    opacity="0.4"
                  />
                </g>

                <g clipPath={`url(#${id('clip-eye-r')})`}>
                  <circle cx="280" cy="186" r="24" fill={`url(#${id('blue-iris-r')})`} />
                  <circle cx="280" cy="186" r="20.2" fill="#09070a" stroke="#1e90ff" strokeWidth="1.6" />
                  <ellipse cx="271.5" cy="175" rx="6.2" ry="5.6" fill="#ffffff" opacity="0.98" />
                  <circle cx="288.5" cy="195.5" r="2.6" fill="#e0f7ff" opacity="0.9" />
                  <path
                    d="M 264 201 C 272 208, 288 208, 296 201 C 288 205, 272 205, 264 201 Z"
                    fill="#7fe3ff"
                    opacity="0.4"
                  />
                </g>

                <path
                  d="M 152 184 C 154 162, 172 155, 186 157 C 198 158, 206 166, 208 182"
                  fill="none"
                  stroke="#181008"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
                <path
                  d="M 308 184 C 306 162, 288 155, 274 157 C 262 158, 254 166, 252 182"
                  fill="none"
                  stroke="#181008"
                  strokeWidth="3.6"
                  strokeLinecap="round"
                />
              </g>

              {/* Heavy drooping eyelid overlay for sleepy slow-blink */}
              <g className="eyes-blink-mid">
                <path
                  d="M 152 178 C 166 184, 194 184, 208 178"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M 252 178 C 266 184, 294 184, 308 178"
                  fill="none"
                  stroke="#3a2515"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              </g>

              {/* Bright Blue Collar & Gleaming Golden Butterfly Charm */}
              <g>
                <path
                  d="M 150 242 C 190 266, 270 266, 310 242 C 308 252, 304 258, 298 262 C 264 280, 196 280, 162 262 C 156 258, 152 252, 150 242 Z"
                  fill={`url(#${id('collar-blue')})`}
                  stroke="#1e3a8a"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M 164 250 C 198 268, 262 268, 296 250"
                  fill="none"
                  stroke="#bfdbfe"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeDasharray="4 4"
                  opacity="0.85"
                />
                <circle cx="230" cy="270" r="5" fill="none" stroke="#facc15" strokeWidth="2.4" />

                <g transform="translate(230, 275)">
                  <path
                    d="M -2 -5 C -7 -12, -12 -14, -15 -11"
                    fill="none"
                    stroke="#78350f"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 2 -5 C 7 -12, 12 -14, 15 -11"
                    fill="none"
                    stroke="#78350f"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <path
                    d="M -2 -1 C -15 -16, -34 -13, -30 3 C -27 11, -13 12, -2 5 Z"
                    fill={`url(#${id('gold-wing-top')})`}
                    stroke="#78350f"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 2 -1 C 15 -16, 34 -13, 30 3 C 27 11, 13 12, 2 5 Z"
                    fill={`url(#${id('gold-wing-top')})`}
                    stroke="#78350f"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M -2 4 C -14 7, -23 17, -14 23 C -7 27, -2 17, -2 6 Z"
                    fill={`url(#${id('gold-wing-bot')})`}
                    stroke="#78350f"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 2 4 C 14 7, 23 17, 14 23 C 7 27, 2 17, 2 6 Z"
                    fill={`url(#${id('gold-wing-bot')})`}
                    stroke="#78350f"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <ellipse
                    cx="-16"
                    cy="-1"
                    rx="5.5"
                    ry="3"
                    fill="#fffbeb"
                    opacity="0.72"
                    transform="rotate(-20 -16 -1)"
                  />
                  <ellipse
                    cx="16"
                    cy="-1"
                    rx="5.5"
                    ry="3"
                    fill="#fffbeb"
                    opacity="0.72"
                    transform="rotate(20 16 -1)"
                  />
                  <circle cx="-13" cy="16" r="2.2" fill="#fef3c7" opacity="0.85" />
                  <circle cx="13" cy="16" r="2.2" fill="#fef3c7" opacity="0.85" />
                  <ellipse
                    cx="0"
                    cy="5"
                    rx="4.2"
                    ry="9"
                    fill="#d97706"
                    stroke="#78350f"
                    strokeWidth="1.8"
                  />
                  <circle cx="0" cy="-2" r="2.8" fill="#facc15" stroke="#78350f" strokeWidth="1.4" />
                </g>
              </g>
            </g>
          </g>

          {/* Liftable Left Front Paw (lifts cleanly up to mouth for licking!) */}
          <g className="paw-lift-group">
            <path
              d="M 184 306 L 176 346 C 172 360, 184 368, 204 368 C 222 368, 232 360, 228 346 L 222 306 Z"
              fill={`url(#${id('fur-gold-body')})`}
              stroke="#3a2515"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M 177 346 C 173 359, 185 367, 204 367 C 221 367, 231 359, 227 346 C 216 340, 188 340, 177 346 Z"
              fill={`url(#${id('fur-cream')})`}
              stroke="#3a2515"
              strokeWidth="3.6"
            />
            <path
              d="M 194 353 L 194 366"
              stroke="#f497b6"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M 210 353 L 210 366"
              stroke="#f497b6"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Tiny sparkle glint when licked */}
            <g className="paw-glint" ref={pawGlintRef} transform="translate(216, 338)">
              <path
                d="M 0 -10 L 2.5 -2.5 L 10 0 L 2.5 2.5 L 0 10 L -2.5 2.5 L -10 0 L -2.5 -2.5 Z"
                fill="#fde047"
                stroke="#ffffff"
                strokeWidth="1"
              />
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
};
