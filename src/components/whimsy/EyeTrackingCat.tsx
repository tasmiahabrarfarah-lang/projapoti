import React, { useEffect, useId, useRef } from 'react';

export interface EyeTrackingCatProps {
  size?: number;
  className?: string;
}

/**
 * Golden Tabby Kitten with smooth cursor-tracking eyes & subtle head tilt,
 * automatic blinking, breathing idle, tail sway, and rare ear flicks
 * (integrated directly from 02_cursor_following_cat.html).
 */
export const EyeTrackingCat: React.FC<EyeTrackingCatProps> = ({
  size = 64,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `pjc-cursor-${uid}-${name}`;

  const eyeSocketLRef = useRef<SVGEllipseElement | null>(null);
  const eyeSocketRRef = useRef<SVGEllipseElement | null>(null);
  const irisTrackLRef = useRef<SVGGElement | null>(null);
  const irisTrackRRef = useRef<SVGGElement | null>(null);
  const headTrackRef = useRef<SVGGElement | null>(null);
  const eyeOpenGroupRef = useRef<SVGGElement | null>(null);
  const blinkLidsRef = useRef<SVGGElement | null>(null);
  const earLRef = useRef<SVGGElement | null>(null);
  const earRRef = useRef<SVGGElement | null>(null);

  useEffect(() => {
    let pointerX = window.innerWidth / 2;
    let pointerY = window.innerHeight / 2;
    let hasPointerMoved = false;

    let curLX = 0;
    let curLY = 0;
    let curRX = 0;
    let curRY = 0;
    let curHeadX = 0;
    let curHeadY = 0;
    let curHeadRot = 0;

    const MAX_EYE_OFFSET = 5.4;
    const EYE_SMOOTH = 0.14;
    const HEAD_SMOOTH = 0.08;

    let rafId = 0;
    let blinkTimeout = 0;
    let blinkEndTimeout = 0;
    let earTimeout = 0;
    let earEndTimeout = 0;
    let cancelled = false;

    const updatePointer = (clientX: number, clientY: number) => {
      pointerX = clientX;
      pointerY = clientY;
      hasPointerMoved = true;
    };

    const handleMouseMove = (e: MouseEvent) => {
      updatePointer(e.clientX, e.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });

    const getTargetOffset = (socketEl: SVGEllipseElement | null, maxDist: number) => {
      if (!socketEl) return { x: 0, y: 0 };
      const rect = socketEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = pointerX - cx;
      const dy = pointerY - cy;
      const angle = Math.atan2(dy, dx);
      const dist = Math.min(Math.hypot(dx, dy) / 28, maxDist);
      return {
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
      };
    };

    const animate = () => {
      if (cancelled) return;
      let targetLX = 0;
      let targetLY = 0;
      let targetRX = 0;
      let targetRY = 0;
      let targetHeadX = 0;
      let targetHeadY = 0;
      let targetHeadRot = 0;

      if (hasPointerMoved) {
        const leftOffset = getTargetOffset(eyeSocketLRef.current, MAX_EYE_OFFSET);
        const rightOffset = getTargetOffset(eyeSocketRRef.current, MAX_EYE_OFFSET);
        targetLX = leftOffset.x;
        targetLY = leftOffset.y;
        targetRX = rightOffset.x;
        targetRY = rightOffset.y;

        const normX = (pointerX / Math.max(window.innerWidth, 1)) * 2 - 1;
        const normY = (pointerY / Math.max(window.innerHeight, 1)) * 2 - 1;
        targetHeadX = normX * 4.5;
        targetHeadY = normY * 3.0;
        targetHeadRot = normX * 3.2;
      }

      curLX += (targetLX - curLX) * EYE_SMOOTH;
      curLY += (targetLY - curLY) * EYE_SMOOTH;
      curRX += (targetRX - curRX) * EYE_SMOOTH;
      curRY += (targetRY - curRY) * EYE_SMOOTH;

      curHeadX += (targetHeadX - curHeadX) * HEAD_SMOOTH;
      curHeadY += (targetHeadY - curHeadY) * HEAD_SMOOTH;
      curHeadRot += (targetHeadRot - curHeadRot) * HEAD_SMOOTH;

      if (irisTrackLRef.current) {
        irisTrackLRef.current.style.transform = `translate(${curLX.toFixed(2)}px, ${curLY.toFixed(2)}px)`;
      }
      if (irisTrackRRef.current) {
        irisTrackRRef.current.style.transform = `translate(${curRX.toFixed(2)}px, ${curRY.toFixed(2)}px)`;
      }
      if (headTrackRef.current) {
        headTrackRef.current.style.transform = `translate(${curHeadX.toFixed(2)}px, ${curHeadY.toFixed(2)}px) rotate(${curHeadRot.toFixed(2)}deg)`;
      }

      rafId = window.requestAnimationFrame(animate);
    };

    // Cute natural automatic blink every 4–6 seconds
    const scheduleBlink = () => {
      const delay = 4000 + Math.random() * 2000;
      blinkTimeout = window.setTimeout(() => {
        if (cancelled) return;
        eyeOpenGroupRef.current?.classList.add('is-blinking');
        blinkLidsRef.current?.classList.add('is-blinking');
        blinkEndTimeout = window.setTimeout(() => {
          if (cancelled) return;
          eyeOpenGroupRef.current?.classList.remove('is-blinking');
          blinkLidsRef.current?.classList.remove('is-blinking');
          scheduleBlink();
        }, 150);
      }, delay);
    };

    // Rare subtle ear flick
    const scheduleEarFlick = () => {
      const delay = 6000 + Math.random() * 5000;
      earTimeout = window.setTimeout(() => {
        if (cancelled) return;
        const targetEar = Math.random() > 0.5 ? earLRef.current : earRRef.current;
        targetEar?.classList.add('flick');
        earEndTimeout = window.setTimeout(() => {
          if (cancelled) return;
          targetEar?.classList.remove('flick');
          scheduleEarFlick();
        }, 220);
      }, delay);
    };

    rafId = window.requestAnimationFrame(animate);
    scheduleBlink();
    scheduleEarFlick();

    return () => {
      cancelled = true;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchstart', handleTouchStart);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
      if (blinkEndTimeout) window.clearTimeout(blinkEndTimeout);
      if (earTimeout) window.clearTimeout(earTimeout);
      if (earEndTimeout) window.clearTimeout(earEndTimeout);
    };
  }, []);

  const height = Math.round(size * (334 / 460));

  return (
    <div className={`whimsy-eye-cat ${className}`} aria-hidden="true">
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

          {/* Vibrant Clear Blue Iris Ring Gradients (#1e90ff to #00bfff) */}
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

          {/* Clip paths for smooth cursor-tracking eyes */}
          <clipPath id={id('clip-eye-l')}>
            <ellipse cx="222" cy="146" rx="25" ry="26" />
          </clipPath>
          <clipPath id={id('clip-eye-r')}>
            <ellipse cx="308" cy="146" rx="24" ry="25.5" />
          </clipPath>
        </defs>

        {/* Gentle soft oval contact shadow */}
        <ellipse cx="224" cy="316" rx="146" ry="17" fill="#3a2818" opacity="0.085" />

        {/* Gently curled striped golden tail wrapping around the left side */}
        <g className="tail-group">
          <path
            d="M 122 276 C 72 274, 42 246, 48 202 C 52 172, 76 158, 92 172 C 106 184, 98 204, 86 208 C 76 212, 72 226, 84 240 C 96 254, 120 258, 144 256 Z"
            fill={`url(#${id('fur-gold-body')})`}
            stroke="#3a2515"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {/* Tail caramel stripes */}
          <path d="M 76 238 C 66 242, 60 248, 58 254" fill="none" stroke="#b96d27" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
          <path d="M 62 216 C 54 218, 48 220, 44 222" fill="none" stroke="#b96d27" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
          <path d="M 68 196 C 60 196, 54 198, 50 202" fill="none" stroke="#b96d27" strokeWidth="5.5" strokeLinecap="round" opacity="0.65" />
          {/* Creamy white tail tip */}
          <path
            d="M 92 172 C 106 184, 98 204, 86 208 C 76 212, 70 194, 76 178 C 80 168, 86 168, 92 172 Z"
            fill={`url(#${id('fur-cream')})`}
            stroke="#3a2515"
            strokeWidth="2"
            opacity="0.96"
          />
        </g>

        {/* Plump Golden-and-White 3/4 Sitting Body */}
        <g className="breathing-body">
          {/* Main body silhouette angled in 3/4 view toward right */}
          <path
            d="M 110 278 C 96 236, 114 182, 162 166 C 202 154, 260 156, 298 176 C 330 194, 342 238, 326 286 C 314 312, 272 314, 218 314 C 162 314, 120 308, 110 278 Z"
            fill={`url(#${id('fur-gold-body')})`}
            stroke="#3a2515"
            strokeWidth="4.2"
            strokeLinejoin="round"
          />

          {/* Subtle caramel tabby stripes on back & flank */}
          <path d="M 122 222 C 138 214, 154 214, 166 218" fill="none" stroke="#b96d27" strokeWidth="6.5" strokeLinecap="round" opacity="0.6" />
          <path d="M 114 246 C 132 238, 148 238, 160 242" fill="none" stroke="#b96d27" strokeWidth="6.5" strokeLinecap="round" opacity="0.58" />
          <path d="M 112 270 C 128 264, 144 264, 156 268" fill="none" stroke="#b96d27" strokeWidth="6" strokeLinecap="round" opacity="0.55" />

          {/* Tucked back haunch contour on the left */}
          <path
            d="M 134 294 C 128 260, 148 234, 182 236 C 198 238, 206 252, 206 276"
            fill="none"
            stroke="#9e5a1d"
            strokeWidth="3.6"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Fluffy white chest tuft & belly patch angled slightly right */}
          <path
            d="M 206 206 C 210 238, 212 272, 208 308 L 310 308 C 322 278, 326 242, 314 206 C 294 218, 232 218, 206 206 Z"
            fill={`url(#${id('fur-cream')})`}
          />
          {/* Soft chest fluff zig-zag */}
          <path
            d="M 228 236 C 238 246, 246 240, 254 250 C 262 258, 270 246, 278 250 C 288 244, 294 246, 300 236"
            fill="none"
            stroke="#eddcc4"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </g>

        {/* Planted / Folded Front Paws in 3/4 View */}
        <g>
          {/* Rear (right) front paw slightly further forward */}
          <g>
            <path
              d="M 278 244 L 274 294 C 272 308, 286 318, 306 318 C 324 318, 336 308, 332 294 L 318 244 Z"
              fill={`url(#${id('fur-gold-body')})`}
              stroke="#3a2515"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M 284 260 C 296 256, 308 256, 318 260" fill="none" stroke="#b96d27" strokeWidth="5" strokeLinecap="round" opacity="0.58" />
            {/* White mitten tip */}
            <path
              d="M 274 294 C 272 308, 286 317, 306 317 C 323 317, 335 308, 331 294 C 318 288, 286 288, 274 294 Z"
              fill={`url(#${id('fur-cream')})`}
              stroke="#3a2515"
              strokeWidth="3.6"
            />
            {/* Cute pink paw creases */}
            <path d="M 294 301 L 294 315" stroke="#f497b6" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 311 301 L 311 315" stroke="#f497b6" strokeWidth="2.8" strokeLinecap="round" />
          </g>

          {/* Foreground (left) front paw */}
          <g>
            <path
              d="M 206 242 L 200 296 C 196 312, 212 322, 234 322 C 254 322, 266 312, 262 296 L 250 242 Z"
              fill={`url(#${id('fur-gold-body')})`}
              stroke="#3a2515"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path d="M 210 258 C 222 254, 236 254, 248 258" fill="none" stroke="#b96d27" strokeWidth="5.5" strokeLinecap="round" opacity="0.6" />
            <path d="M 206 276 C 220 272, 236 272, 250 276" fill="none" stroke="#b96d27" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
            {/* White mitten tip */}
            <path
              d="M 200 296 C 196 312, 212 321, 234 321 C 253 321, 265 312, 261 296 C 248 290, 212 290, 200 296 Z"
              fill={`url(#${id('fur-cream')})`}
              stroke="#3a2515"
              strokeWidth="3.6"
            />
            {/* Cute pink paw creases */}
            <path d="M 221 304 L 221 319" stroke="#f497b6" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M 240 304 L 240 319" stroke="#f497b6" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        </g>

        {/* Oversized Cute 3/4 Chibi Head, Ears, Collar & Cursor-Tracking Eyes */}
        <g className="breathing-head">
          <g ref={headTrackRef} className="head-track-wrap">
            {/* Left Ear */}
            <g ref={earLRef} className="ear-l">
              <path
                d="M 182 114 C 166 72, 170 30, 192 20 C 204 14, 220 28, 238 64 Z"
                fill={`url(#${id('fur-gold')})`}
                stroke="#3a2515"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <path d="M 190 104 C 180 72, 182 44, 196 36 C 204 32, 216 46, 226 70 Z" fill={`url(#${id('ear-pink')})`} />
              {/* White inner ear fluff tufts */}
              <path d="M 190 90 L 202 82 L 198 74 L 210 70 L 206 62 L 220 70 L 208 96 Z" fill="#ffffff" />
            </g>

            {/* Right Ear (slightly turned for 3/4 depth) */}
            <g ref={earRRef} className="ear-r">
              <path
                d="M 338 112 C 350 74, 346 34, 326 24 C 314 18, 300 32, 286 64 Z"
                fill={`url(#${id('fur-gold')})`}
                stroke="#3a2515"
                strokeWidth="4.2"
                strokeLinejoin="round"
              />
              <path d="M 332 102 C 340 72, 338 46, 326 38 C 318 34, 308 46, 300 68 Z" fill={`url(#${id('ear-pink')})`} />
              <path d="M 332 88 L 320 82 L 324 74 L 314 70 L 318 62 L 304 70 L 316 94 Z" fill="#ffffff" />
            </g>

            {/* Round Chubby 3/4 Head Shape with Fluffy Cheek Tufts */}
            <path
              d="M 164 152
                 C 158 112, 192 60, 268 60
                 C 340 60, 372 110, 366 152
                 L 378 160
                 L 366 172
                 L 372 182
                 C 354 208, 314 222, 266 222
                 C 214 222, 174 210, 154 182
                 L 162 172
                 L 148 160 Z"
              fill={`url(#${id('fur-gold')})`}
              stroke="#3a2515"
              strokeWidth="4.2"
              strokeLinejoin="round"
            />

            {/* Fluffy White Lower Cheeks & Muzzle Mask */}
            <path
              d="M 162 172
                 C 186 166, 214 166, 236 172
                 C 246 150, 256 140, 268 140
                 C 280 140, 290 150, 300 172
                 C 322 166, 346 166, 366 172
                 C 348 206, 312 220, 266 220
                 C 216 220, 178 206, 162 172 Z"
              fill={`url(#${id('fur-cream')})`}
            />

            {/* Cute Forehead M-mark Tabby Stripes */}
            <path d="M 272 64 C 268 82, 266 98, 268 110" fill="none" stroke="#c87d2e" strokeWidth="8" strokeLinecap="round" opacity="0.72" />
            <path d="M 248 70 C 244 84, 246 98, 252 106" fill="none" stroke="#c87d2e" strokeWidth="7" strokeLinecap="round" opacity="0.65" />
            <path d="M 294 70 C 298 84, 296 98, 290 106" fill="none" stroke="#c87d2e" strokeWidth="7" strokeLinecap="round" opacity="0.65" />

            {/* Side Cheek Caramel Stripes */}
            <path d="M 170 140 C 186 138, 198 142, 204 148" fill="none" stroke="#c87d2e" strokeWidth="6.5" strokeLinecap="round" opacity="0.65" />
            <path d="M 168 158 C 184 156, 196 160, 202 166" fill="none" stroke="#c87d2e" strokeWidth="6" strokeLinecap="round" opacity="0.58" />
            <path d="M 358 140 C 344 138, 334 142, 328 148" fill="none" stroke="#c87d2e" strokeWidth="6.5" strokeLinecap="round" opacity="0.65" />
            <path d="M 360 158 C 346 156, 336 160, 330 166" fill="none" stroke="#c87d2e" strokeWidth="6" strokeLinecap="round" opacity="0.58" />

            {/* Tiny pale cream eyebrow dots */}
            <ellipse cx="234" cy="110" rx="6.5" ry="4" fill="#fff6df" transform="rotate(-12 234 110)" />
            <ellipse cx="304" cy="110" rx="6.5" ry="4" fill="#fff6df" transform="rotate(12 304 110)" />

            {/* Rosy Blush Ovals on cheeks */}
            <ellipse cx="192" cy="176" rx="15" ry="8.5" fill="#ff9eb5" opacity="0.48" />
            <ellipse cx="340" cy="176" rx="14" ry="8" fill="#ff9eb5" opacity="0.48" />

            {/* Delicate Curved Whiskers on both cheeks */}
            <g stroke="#3a2515" strokeWidth="2.4" strokeLinecap="round" opacity="0.88">
              <path d="M 172 172 C 150 166, 132 166, 116 170" fill="none" />
              <path d="M 174 182 C 150 182, 132 188, 118 196" fill="none" />
              <path d="M 356 172 C 378 166, 396 166, 412 170" fill="none" />
              <path d="M 354 182 C 378 182, 396 188, 410 196" fill="none" />
            </g>

            {/* Tiny Pink Triangular Nose & Sweet Little Cat Mouth */}
            <g transform="translate(268, 168)">
              <path
                d="M -7.5 -3 C -7.5 -6.5, 7.5 -6.5, 7.5 -3 C 7.5 2, 2 5.5, 0 5.5 C -2 5.5, -7.5 2, -7.5 -3 Z"
                fill="#ff8fa3"
                stroke="#3a2515"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d="M -13 9.5 C -10 18, -2 18, 0 9.5 C 2 18, 10 18, 13 9.5"
                fill="none"
                stroke="#3a2515"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path d="M 0 5.5 L 0 10" stroke="#3a2515" strokeWidth="2.4" strokeLinecap="round" />
            </g>

            {/* Closed lids for natural automatic blink */}
            <g ref={blinkLidsRef} className="blink-lids">
              <path d="M 200 148 C 212 162, 234 162, 246 148" fill="none" stroke="#3a2515" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M 200 148 L 193 144" fill="none" stroke="#3a2515" strokeWidth="3" strokeLinecap="round" />
              <path d="M 286 148 C 296 162, 318 162, 328 148" fill="none" stroke="#3a2515" strokeWidth="4.2" strokeLinecap="round" />
              <path d="M 328 148 L 335 144" fill="none" stroke="#3a2515" strokeWidth="3" strokeLinecap="round" />
            </g>

            {/* Large, Ultra-Round, Dilated Blue Puss-in-Boots Style Eyes (Open by Default) */}
            <g ref={eyeOpenGroupRef} className="eye-open-group">
              {/* Left Eye Socket (crisp white sclera) */}
              <ellipse ref={eyeSocketLRef} cx="222" cy="146" rx="25.5" ry="26.5" fill="#ffffff" stroke="#0f172a" strokeWidth="3.6" />
              {/* Right Eye Socket (crisp white sclera) */}
              <ellipse ref={eyeSocketRRef} cx="308" cy="146" rx="24.5" ry="26" fill="#ffffff" stroke="#0f172a" strokeWidth="3.6" />

              {/* Left Eye Trackable Blue Iris Ring, Massive Black Pupil & Catchlights */}
              <g clipPath={`url(#${id('clip-eye-l')})`}>
                <g ref={irisTrackLRef} className="iris-track">
                  <circle cx="222" cy="146" r="21.5" fill={`url(#${id('blue-iris-l')})`} />
                  <circle cx="222" cy="146" r="18.2" fill="#09070a" stroke="#1e90ff" strokeWidth="1.5" />
                  {/* Glossy specular catchlights */}
                  <ellipse cx="214.5" cy="136.5" rx="5.5" ry="5" fill="#ffffff" opacity="0.98" />
                  <circle cx="229.5" cy="154.5" r="2.4" fill="#e0f7ff" opacity="0.9" />
                  <path d="M 209 158.5 C 216 165, 228 165, 235 158.5 C 228 162, 216 162, 209 158.5 Z" fill="#7fe3ff" opacity="0.4" />
                </g>
              </g>

              {/* Right Eye Trackable Blue Iris Ring, Massive Black Pupil & Catchlights */}
              <g clipPath={`url(#${id('clip-eye-r')})`}>
                <g ref={irisTrackRRef} className="iris-track">
                  <circle cx="308" cy="146" r="21" fill={`url(#${id('blue-iris-r')})`} />
                  <circle cx="308" cy="146" r="17.8" fill="#09070a" stroke="#1e90ff" strokeWidth="1.5" />
                  {/* Glossy specular catchlights */}
                  <ellipse cx="300.5" cy="136.5" rx="5.4" ry="4.9" fill="#ffffff" opacity="0.98" />
                  <circle cx="315" cy="154.5" r="2.3" fill="#e0f7ff" opacity="0.9" />
                  <path d="M 295 158.5 C 302 165, 314 165, 321 158.5 C 314 162, 302 162, 295 158.5 Z" fill="#7fe3ff" opacity="0.4" />
                </g>
              </g>

              {/* Crisp dark upper eyeliner rims */}
              <path d="M 197 144 C 199 124, 214 118, 227 120 C 238 121, 245 129, 247 142" fill="none" stroke="#181008" strokeWidth="3.6" strokeLinecap="round" />
              <path d="M 332 144 C 330 124, 316 118, 303 120 C 292 121, 285 129, 284 142" fill="none" stroke="#181008" strokeWidth="3.6" strokeLinecap="round" />
            </g>

            {/* Bright Blue Collar & Gleaming Golden Butterfly Charm Centered on Front */}
            <g>
              <path
                d="M 198 202 C 234 224, 304 224, 336 202 C 334 212, 330 218, 324 222 C 296 238, 238 238, 210 222 C 204 218, 200 212, 198 202 Z"
                fill={`url(#${id('collar-blue')})`}
                stroke="#1e3a8a"
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path
                d="M 210 210 C 240 226, 298 226, 324 210"
                fill="none"
                stroke="#bfdbfe"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeDasharray="4 4"
                opacity="0.85"
              />
              {/* Gold jump ring */}
              <circle cx="268" cy="228" r="4.8" fill="none" stroke="#facc15" strokeWidth="2.4" />

              {/* Detailed Golden Butterfly Pendant */}
              <g transform="translate(268, 233)">
                <path d="M -2 -5 C -7 -12, -12 -14, -15 -11" fill="none" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M 2 -5 C 7 -12, 12 -14, 15 -11" fill="none" stroke="#78350f" strokeWidth="1.6" strokeLinecap="round" />
                <path
                  d="M -2 -1 C -15 -16, -33 -13, -29 3 C -26 11, -13 12, -2 5 Z"
                  fill={`url(#${id('gold-wing-top')})`}
                  stroke="#78350f"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M 2 -1 C 15 -16, 33 -13, 29 3 C 26 11, 13 12, 2 5 Z"
                  fill={`url(#${id('gold-wing-top')})`}
                  stroke="#78350f"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M -2 4 C -14 7, -22 17, -14 23 C -7 27, -2 17, -2 6 Z"
                  fill={`url(#${id('gold-wing-bot')})`}
                  stroke="#78350f"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M 2 4 C 14 7, 22 17, 14 23 C 7 27, 2 17, 2 6 Z"
                  fill={`url(#${id('gold-wing-bot')})`}
                  stroke="#78350f"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <ellipse cx="-15.5" cy="-1" rx="5.2" ry="2.8" fill="#fffbeb" opacity="0.72" transform="rotate(-20 -15.5 -1)" />
                <ellipse cx="15.5" cy="-1" rx="5.2" ry="2.8" fill="#fffbeb" opacity="0.72" transform="rotate(20 15.5 -1)" />
                <circle cx="-12.5" cy="16" r="2.1" fill="#fef3c7" opacity="0.85" />
                <circle cx="12.5" cy="16" r="2.1" fill="#fef3c7" opacity="0.85" />
                <ellipse cx="0" cy="5" rx="4" ry="8.8" fill="#d97706" stroke="#78350f" strokeWidth="1.8" />
                <circle cx="0" cy="-2" r="2.7" fill="#facc15" stroke="#78350f" strokeWidth="1.4" />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </div>
  );
};
