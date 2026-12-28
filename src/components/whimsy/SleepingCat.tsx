import React, { useEffect, useId, useRef } from 'react';

export interface SleepingCatProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Interactive Golden Tabby Kitten (sleeping animation integrated directly from
 * 01_sleeping_cat_interactive.html). Click, tap, or press Enter/Space to run
 * the full wake-up, blinking, gaze, tilt, blush, tail-wag, and paw-wiggle sequence.
 */
export const SleepingCat: React.FC<SleepingCatProps> = ({
  size = 96,
  className = '',
  style,
}) => {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `pjc-sleep-${uid}-${name}`;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const sleepLidsRef = useRef<SVGGElement | null>(null);
  const openEyesRef = useRef<SVGGElement | null>(null);
  const iris1Ref = useRef<SVGGElement | null>(null);
  const iris2Ref = useRef<SVGGElement | null>(null);
  const iris3Ref = useRef<SVGGElement | null>(null);
  const earLRef = useRef<SVGGElement | null>(null);
  const earRRef = useRef<SVGGElement | null>(null);
  const headTiltRef = useRef<SVGGElement | null>(null);
  const tailGroupRef = useRef<SVGGElement | null>(null);
  const pawLRef = useRef<SVGGElement | null>(null);
  const pawRRef = useRef<SVGGElement | null>(null);
  const blushLRef = useRef<SVGEllipseElement | null>(null);
  const blushRRef = useRef<SVGEllipseElement | null>(null);
  const sleepZzzRef = useRef<SVGGElement | null>(null);

  const isAwakeRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  const schedule = (fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms);
    timersRef.current.push(t);
  };

  const moveGaze = (x: number, y: number) => {
    const tx = `translate(${x}px, ${y}px)`;
    [iris1Ref.current, iris2Ref.current, iris3Ref.current].forEach((el) => {
      if (el) el.style.transform = tx;
    });
  };

  const tiltHead = (deg: number, liftY = 0) => {
    if (headTiltRef.current) {
      headTiltRef.current.style.transform = `translateY(${liftY}px) rotate(${deg}deg)`;
    }
  };

  const twitchEar = (el: SVGGElement | null, ms = 220) => {
    if (!el) return;
    el.classList.add('twitch');
    schedule(() => el.classList.remove('twitch'), ms);
  };

  const setEyesOpen = (open: boolean, speedClass = '') => {
    const openEyes = openEyesRef.current;
    const sleepLids = sleepLidsRef.current;
    if (!openEyes || !sleepLids) return;
    openEyes.classList.remove('fast-blink', 'slow-blink');
    if (speedClass) openEyes.classList.add(speedClass);
    if (open) {
      sleepLids.classList.add('is-hidden');
      openEyes.classList.add('is-open');
    } else {
      openEyes.classList.remove('is-open');
      sleepLids.classList.remove('is-hidden');
    }
  };

  const setBlushGlow = (active: boolean) => {
    [blushLRef.current, blushRRef.current].forEach((b) => {
      if (b) b.classList.toggle('glow', active);
    });
  };

  const wakeUp = () => {
    if (isAwakeRef.current) return;
    isAwakeRef.current = true;
    stageRef.current?.classList.add('is-awake');
    sleepZzzRef.current?.classList.remove('visible');

    // 1. Pop sparkling blue eyes open + cute head lift & ear perk
    moveGaze(0, 0);
    setEyesOpen(true);
    tiltHead(0, -4);
    twitchEar(earRRef.current, 240);
    twitchEar(earLRef.current, 200);

    // 2. First quick natural blink
    schedule(() => setEyesOpen(false, 'fast-blink'), 560);
    schedule(() => setEyesOpen(true, 'fast-blink'), 710);

    // 3. Look curiously left with gentle tilt
    schedule(() => {
      moveGaze(-7.5, -1);
      tiltHead(-4.5, -3);
      twitchEar(earLRef.current, 220);
    }, 1150);

    // 4. Look curiously right with gentle tilt
    schedule(() => {
      moveGaze(7.5, -1);
      tiltHead(4.5, -3);
      twitchEar(earRRef.current, 220);
    }, 1950);

    // 5. Look slightly up toward center + second quick blink
    schedule(() => {
      moveGaze(0, -4.5);
      tiltHead(0, -4);
    }, 2700);
    schedule(() => setEyesOpen(false, 'fast-blink'), 3100);
    schedule(() => setEyesOpen(true, 'fast-blink'), 3250);

    // 6. Happy tail wag, paw wiggle & warm blush pulse
    schedule(() => {
      moveGaze(0, 0);
      tiltHead(0, -1);
      setBlushGlow(true);
      tailGroupRef.current?.classList.add('happy-wag');
      pawLRef.current?.classList.add('wiggle');
      pawRRef.current?.classList.add('wiggle');
    }, 3550);

    // 7. Slow sleepy blink back to peaceful nap
    schedule(() => {
      setEyesOpen(false, 'slow-blink');
      tiltHead(0, 0);
      setBlushGlow(false);
    }, 4450);

    schedule(() => {
      tailGroupRef.current?.classList.remove('happy-wag');
      pawLRef.current?.classList.remove('wiggle');
      pawRRef.current?.classList.remove('wiggle');
      sleepZzzRef.current?.classList.add('visible');
      stageRef.current?.classList.remove('is-awake');
      isAwakeRef.current = false;
    }, 5000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      wakeUp();
    }
  };

  const height = Math.round(size * (334 / 460));

  return (
    <div
      ref={stageRef}
      className={`whimsy-sleeping-cat ${className}`}
      style={style}
      tabIndex={0}
      role="button"
      aria-label="Sleeping golden tabby kitten. Click to wake up."
      onClick={wakeUp}
      onKeyDown={handleKeyDown}
    >
      <svg
        className="cat-svg"
        width={size}
        height={height}
        viewBox="0 0 460 334"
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

          {/* Sparkling Blue Eye Gradients */}
          <radialGradient id={id('blue-iris-l')} cx="50%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="55%" stopColor="#3b82f6" />
            <stop offset="85%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#0f172a" />
          </radialGradient>

          <radialGradient id={id('blue-iris-r')} cx="50%" cy="48%" r="52%">
            <stop offset="0%" stopColor="#7dd3fc" />
            <stop offset="55%" stopColor="#3b82f6" />
            <stop offset="85%" stopColor="#1d4ed8" />
            <stop offset="100%" stopColor="#0f172a" />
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

          {/* Eye clip paths for smooth iris movement */}
          <clipPath id={id('clip-eye-l')}>
            <ellipse cx="180" cy="176" rx="28" ry="29" />
          </clipPath>
          <clipPath id={id('clip-eye-r')}>
            <ellipse cx="280" cy="176" rx="28" ry="29" />
          </clipPath>
        </defs>

        {/* Gentle soft oval contact shadow */}
        <ellipse cx="234" cy="316" rx="154" ry="18" fill="#3a2818" opacity="0.09" />

        {/* Floating sleep Zzz particles */}
        <g
          ref={sleepZzzRef}
          className="sleep-zzz visible"
          fill="#7c5634"
          fontFamily="Georgia, serif"
          fontStyle="italic"
          fontWeight="bold"
        >
          <text className="zzz-1" x="342" y="106" fontSize="24">
            z
          </text>
          <text className="zzz-2" x="366" y="78" fontSize="16">
            z
          </text>
        </g>

        {/* Fluffy striped golden tail curling softly out to the right with a creamy white tip */}
        <g ref={tailGroupRef} className="tail-group">
          <path
            d="M 326 276 C 378 274, 412 246, 408 202 C 404 172, 380 156, 364 172 C 350 186, 358 206, 368 210 C 378 214, 382 228, 372 242 C 360 256, 336 258, 314 256 Z"
            fill={`url(#${id('fur-gold-body')})`}
            stroke="#3a2515"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Tail caramel stripes */}
          <path d="M 380 238 C 390 242, 396 248, 398 254" fill="none" stroke="#b96d27" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
          <path d="M 392 216 C 400 218, 406 220, 410 222" fill="none" stroke="#b96d27" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
          <path d="M 386 196 C 394 196, 400 198, 404 202" fill="none" stroke="#b96d27" strokeWidth="5.5" strokeLinecap="round" opacity="0.65" />
          {/* Creamy white tail tip */}
          <path
            d="M 364 172 C 350 186, 358 206, 368 210 C 378 214, 384 196, 378 180 C 374 170, 368 168, 364 172 Z"
            fill={`url(#${id('fur-cream')})`}
            stroke="#3a2515"
            strokeWidth="2"
            opacity="0.96"
          />
        </g>

        {/* Plump Golden-and-White Sphinx Body */}
        <g className="breathing-body">
          <path
            d="M 110 278 C 102 232, 130 184, 192 170 C 232 162, 274 166, 312 186 C 350 206, 364 248, 346 286 C 334 310, 286 312, 230 312 C 172 312, 118 306, 110 278 Z"
            fill={`url(#${id('fur-gold-body')})`}
            stroke="#3a2515"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />

          {/* Subtle caramel tabby stripes on shoulders/back flanks */}
          <path d="M 122 238 C 136 232, 150 232, 160 236" fill="none" stroke="#b96d27" strokeWidth="6.5" strokeLinecap="round" opacity="0.6" />
          <path d="M 116 260 C 132 254, 146 254, 158 258" fill="none" stroke="#b96d27" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
          <path d="M 338 238 C 324 232, 310 232, 300 236" fill="none" stroke="#b96d27" strokeWidth="6.5" strokeLinecap="round" opacity="0.6" />
          <path d="M 344 260 C 328 254, 314 254, 302 258" fill="none" stroke="#b96d27" strokeWidth="6" strokeLinecap="round" opacity="0.55" />

          {/* Fluffy white bib / chest tuft & belly patch */}
          <path
            d="M 164 226 C 172 252, 178 278, 176 306 L 284 306 C 282 278, 288 252, 296 226 C 276 234, 254 238, 230 238 C 206 238, 184 234, 164 226 Z"
            fill={`url(#${id('fur-cream')})`}
          />
          {/* Soft chest fluff zig-zag */}
          <path
            d="M 196 256 C 206 266, 214 260, 222 270 C 230 278, 236 266, 244 270 C 254 264, 260 266, 266 256"
            fill="none"
            stroke="#eddcc4"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>

        {/* Both chubby white-tipped front paws stretched straight forward (Sphinx pose) */}
        <g>
          {/* Left Paw */}
          <g ref={pawLRef} className="paw-l">
            <path
              d="M 162 248 L 148 296 C 144 312, 160 322, 184 322 C 206 322, 218 312, 214 296 L 206 248 Z"
              fill={`url(#${id('fur-gold-body')})`}
              stroke="#3a2515"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* Soft paw stripes */}
            <path d="M 160 264 C 172 260, 186 260, 198 264" fill="none" stroke="#b96d27" strokeWidth="5.5" strokeLinecap="round" opacity="0.6" />
            <path d="M 156 280 C 170 276, 186 276, 200 280" fill="none" stroke="#b96d27" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
            {/* White mitten tip */}
            <path
              d="M 149 296 C 145 312, 160 321, 184 321 C 205 321, 217 312, 213 296 C 202 290, 162 290, 149 296 Z"
              fill={`url(#${id('fur-cream')})`}
              stroke="#3a2515"
              strokeWidth="3.6"
            />
            {/* Cute toe creases */}
            <path d="M 171 304 L 171 320" stroke="#3a2515" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M 192 304 L 192 320" stroke="#3a2515" strokeWidth="3.2" strokeLinecap="round" />
          </g>

          {/* Right Paw */}
          <g ref={pawRRef} className="paw-r">
            <path
              d="M 254 248 L 246 296 C 242 312, 254 322, 276 322 C 300 322, 316 312, 312 296 L 298 248 Z"
              fill={`url(#${id('fur-gold-body')})`}
              stroke="#3a2515"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            {/* Soft paw stripes */}
            <path d="M 262 264 C 274 260, 288 260, 300 264" fill="none" stroke="#b96d27" strokeWidth="5.5" strokeLinecap="round" opacity="0.6" />
            <path d="M 260 280 C 274 276, 290 276, 304 280" fill="none" stroke="#b96d27" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
            {/* White mitten tip */}
            <path
              d="M 247 296 C 243 312, 255 321, 276 321 C 300 321, 315 312, 311 296 C 298 290, 258 290, 247 296 Z"
              fill={`url(#${id('fur-cream')})`}
              stroke="#3a2515"
              strokeWidth="3.6"
            />
            {/* Cute toe creases */}
            <path d="M 268 304 L 268 320" stroke="#3a2515" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M 289 304 L 289 320" stroke="#3a2515" strokeWidth="3.2" strokeLinecap="round" />
          </g>
        </g>

        {/* Oversized Cute Chibi Head, Ears, Collar & Facial Features */}
        <g className="breathing-head">
          <g ref={headTiltRef} className="head-tilt-wrap">
            {/* Left Ear */}
            <g ref={earLRef} className="ear-l">
              <path
                d="M 138 142 C 122 96, 126 52, 148 40 C 160 34, 178 48, 198 86 Z"
                fill={`url(#${id('fur-gold')})`}
                stroke="#3a2515"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <path d="M 146 130 C 136 96, 138 66, 152 58 C 160 54, 172 68, 184 94 Z" fill={`url(#${id('ear-pink')})`} />
              {/* White inner ear fluff tufts */}
              <path d="M 146 116 L 158 108 L 154 100 L 166 96 L 162 88 L 178 96 L 166 122 Z" fill="#ffffff" />
            </g>

            {/* Right Ear */}
            <g ref={earRRef} className="ear-r">
              <path
                d="M 322 142 C 338 96, 334 52, 312 40 C 300 34, 282 48, 262 86 Z"
                fill={`url(#${id('fur-gold')})`}
                stroke="#3a2515"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <path d="M 314 130 C 324 96, 322 66, 308 58 C 300 54, 288 68, 276 94 Z" fill={`url(#${id('ear-pink')})`} />
              {/* White inner ear fluff tufts */}
              <path d="M 314 116 L 302 108 L 306 100 L 294 96 L 298 88 L 282 96 L 294 122 Z" fill="#ffffff" />
            </g>

            {/* Round Chubby Head Shape with Fluffy Cheek Tufts */}
            <path
              d="M 114 182
                 C 108 140, 146 86, 230 86
                 C 314 86, 352 140, 346 182
                 L 360 190
                 L 346 202
                 L 354 212
                 C 332 240, 284 252, 230 252
                 C 176 252, 128 240, 106 212
                 L 114 202
                 L 100 190 Z"
              fill={`url(#${id('fur-gold')})`}
              stroke="#3a2515"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />

            {/* Fluffy White Lower Cheeks & Muzzle Mask */}
            <path
              d="M 114 202
                 C 138 196, 168 196, 194 202
                 C 206 178, 218 166, 230 166
                 C 242 166, 254 178, 266 202
                 C 292 196, 322 196, 346 202
                 C 326 238, 282 250, 230 250
                 C 178 250, 134 238, 114 202 Z"
              fill={`url(#${id('fur-cream')})`}
            />

            {/* Cute forehead M-mark tabby stripes */}
            <path d="M 230 90 C 226 108, 224 124, 226 136" fill="none" stroke="#c87d2e" strokeWidth="8" strokeLinecap="round" opacity="0.72" />
            <path d="M 206 96 C 202 110, 204 124, 210 132" fill="none" stroke="#c87d2e" strokeWidth="7" strokeLinecap="round" opacity="0.65" />
            <path d="M 254 96 C 258 110, 256 124, 250 132" fill="none" stroke="#c87d2e" strokeWidth="7" strokeLinecap="round" opacity="0.65" />

            {/* Side cheek caramel stripes */}
            <path d="M 122 168 C 138 166, 150 170, 156 176" fill="none" stroke="#c87d2e" strokeWidth="6.5" strokeLinecap="round" opacity="0.65" />
            <path d="M 120 186 C 136 184, 148 188, 154 194" fill="none" stroke="#c87d2e" strokeWidth="6" strokeLinecap="round" opacity="0.58" />
            <path d="M 338 168 C 322 166, 310 170, 304 176" fill="none" stroke="#c87d2e" strokeWidth="6.5" strokeLinecap="round" opacity="0.65" />
            <path d="M 340 186 C 324 184, 312 188, 306 194" fill="none" stroke="#c87d2e" strokeWidth="6" strokeLinecap="round" opacity="0.58" />

            {/* Tiny pale cream eyebrow dots */}
            <ellipse cx="192" cy="136" rx="7" ry="4.2" fill="#fff6df" transform="rotate(-12 192 136)" />
            <ellipse cx="268" cy="136" rx="7" ry="4.2" fill="#fff6df" transform="rotate(12 268 136)" />

            {/* Rosy Blush Ovals on cheeks */}
            <ellipse ref={blushLRef} className="blush-oval" cx="144" cy="206" rx="16" ry="9" fill="#ff9eb5" />
            <ellipse ref={blushRRef} className="blush-oval" cx="316" cy="206" rx="16" ry="9" fill="#ff9eb5" />

            {/* Delicate Whiskers */}
            <g stroke="#3a2515" strokeWidth="2.4" strokeLinecap="round" opacity="0.88">
              <path d="M 124 202 C 102 196, 84 196, 68 200" fill="none" />
              <path d="M 126 212 C 102 212, 84 218, 70 226" fill="none" />
              <path d="M 336 202 C 358 196, 376 196, 392 200" fill="none" />
              <path d="M 334 212 C 358 212, 376 218, 390 226" fill="none" />
            </g>

            {/* Tiny Pink Triangle Nose & Sweet 'w' Cat Mouth */}
            <g transform="translate(230, 198)">
              <path
                d="M -8 -3 C -8 -7, 8 -7, 8 -3 C 8 2, 2 6, 0 6 C -2 6, -8 2, -8 -3 Z"
                fill="#ff8fa3"
                stroke="#3a2515"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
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

            {/* Default Peaceful Sleeping Eyelids with Soft Lashes */}
            <g ref={sleepLidsRef} className="sleep-lids">
              <path d="M 158 178 C 170 194, 194 194, 206 178" fill="none" stroke="#3a2515" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M 158 178 L 150 173" fill="none" stroke="#3a2515" strokeWidth="3" strokeLinecap="round" />
              <path d="M 254 178 C 266 194, 290 194, 302 178" fill="none" stroke="#3a2515" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M 302 178 L 310 173" fill="none" stroke="#3a2515" strokeWidth="3" strokeLinecap="round" />
            </g>

            {/* Big Glossy Sparkling Blue Eyes (when awake) */}
            <g ref={openEyesRef} className="open-eyes">
              {/* Ultra-round Puss-in-Boots style eye base with vibrant blue iris ring & dark rim */}
              <ellipse cx="180" cy="176" rx="28.5" ry="29.5" fill={`url(#${id('blue-iris-l')})`} stroke="#0f172a" strokeWidth="3.6" />
              <ellipse cx="280" cy="176" rx="28.5" ry="29.5" fill={`url(#${id('blue-iris-r')})`} stroke="#0f172a" strokeWidth="3.6" />

              {/* Left Eye Huge Glossy Black Pupil & Catchlights */}
              <g clipPath={`url(#${id('clip-eye-l')})`}>
                <g ref={iris1Ref} className="iris-group">
                  <circle cx="180" cy="176" r="22.5" fill="#0c0806" stroke="#1e3a8a" strokeWidth="1.6" />
                  <ellipse cx="171" cy="164" rx="6.2" ry="5.6" fill="#ffffff" opacity="0.98" />
                  <circle cx="188" cy="186" r="2.6" fill="#e0f2fe" opacity="0.88" />
                  <path d="M 164 191 C 172 199, 188 199, 196 191 C 188 195, 172 195, 164 191 Z" fill="#93c5fd" opacity="0.38" />
                </g>
              </g>

              {/* Right Eye Huge Glossy Black Pupil & Catchlights */}
              <g clipPath={`url(#${id('clip-eye-r')})`}>
                <g ref={iris2Ref} className="iris-group">
                  <circle cx="280" cy="176" r="22.5" fill="#0c0806" stroke="#1e3a8a" strokeWidth="1.6" />
                  <ellipse cx="271" cy="164" rx="6.2" ry="5.6" fill="#ffffff" opacity="0.98" />
                  <circle cx="288" cy="186" r="2.6" fill="#e0f2fe" opacity="0.88" />
                  <path d="M 264 191 C 272 199, 288 199, 296 191 C 288 195, 272 195, 264 191 Z" fill="#93c5fd" opacity="0.38" />
                </g>
              </g>

              {/* Right Eye overlay layer preserved verbatim from supplied HTML */}
              <g clipPath={`url(#${id('clip-eye-r')})`}>
                <g ref={iris3Ref} className="iris-group">
                  <circle cx="280" cy="176" r="22.5" fill="#0c0806" stroke="#4a280a" strokeWidth="1.6" />
                  <ellipse cx="271" cy="164" rx="6.2" ry="5.6" fill="#ffffff" opacity="0.98" />
                  <circle cx="288" cy="186" r="2.6" fill="#fef3c7" opacity="0.82" />
                  <path d="M 264 191 C 272 199, 288 199, 296 191 C 288 195, 272 195, 264 191 Z" fill="#f5c16c" opacity="0.32" />
                </g>
              </g>

              {/* Crisp dark upper eyeliner rim */}
              <path d="M 152 174 C 154 152, 172 145, 186 147 C 198 148, 206 156, 208 172" fill="none" stroke="#181008" strokeWidth="3.6" strokeLinecap="round" />
              <path d="M 308 174 C 306 152, 288 145, 274 147 C 262 148, 254 156, 252 172" fill="none" stroke="#181008" strokeWidth="3.6" strokeLinecap="round" />
            </g>

            {/* Bright Blue Collar & Gleaming Golden Butterfly Charm */}
            <g>
              {/* Collar strap */}
              <path
                d="M 150 232 C 190 256, 270 256, 310 232 C 308 242, 304 248, 298 252 C 264 270, 196 270, 162 252 C 156 248, 152 242, 150 232 Z"
                fill={`url(#${id('collar-blue')})`}
                stroke="#1e3a8a"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              {/* Collar stitching highlight */}
              <path
                d="M 164 240 C 198 258, 262 258, 296 240"
                fill="none"
                stroke="#bfdbfe"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeDasharray="4 4"
                opacity="0.85"
              />
              {/* Little gold jump ring */}
              <circle cx="230" cy="260" r="5" fill="none" stroke="#facc15" strokeWidth="2.4" />

              {/* Detailed Golden Butterfly Pendant */}
              <g transform="translate(230, 265)">
                {/* Delicate antennae */}
                <path d="M -2 -5 C -7 -12, -12 -14, -15 -11" fill="none" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M 2 -5 C 7 -12, 12 -14, 15 -11" fill="none" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
                {/* Symmetrical upper golden wings */}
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
                {/* Symmetrical lower golden wings */}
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
                {/* Inner wing shine highlights */}
                <ellipse cx="-16" cy="-1" rx="5.5" ry="3" fill="#fffbeb" opacity="0.72" transform="rotate(-20 -16 -1)" />
                <ellipse cx="16" cy="-1" rx="5.5" ry="3" fill="#fffbeb" opacity="0.72" transform="rotate(20 16 -1)" />
                <circle cx="-13" cy="16" r="2.2" fill="#fef3c7" opacity="0.85" />
                <circle cx="13" cy="16" r="2.2" fill="#fef3c7" opacity="0.85" />
                {/* Butterfly body */}
                <ellipse cx="0" cy="5" rx="4.2" ry="9" fill="#d97706" stroke="#78350f" strokeWidth="1.8" />
                <circle cx="0" cy="-2" r="2.8" fill="#facc15" stroke="#78350f" strokeWidth="1.4" />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
};
