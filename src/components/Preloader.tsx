import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';

interface PreloaderProps {
  brokerName: string;
  creci?: string;
  onComplete?: () => void;
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function Preloader({ brokerName, creci, onComplete }: PreloaderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [visible, setVisible] = useState(true);
  const [unlockPointer, setUnlockPointer] = useState(false);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (timelineRef.current) {
      timelineRef.current.kill();
      timelineRef.current = null;
    }
    if (typeof document !== 'undefined') {
      document.documentElement.style.overflow = '';
    }
    setVisible(false);
    onCompleteRef.current?.();
  }, []);

  const handleSkip = useCallback(() => {
    if (completedRef.current) return;
    setUnlockPointer(true);
    if (timelineRef.current) {
      timelineRef.current.kill();
      timelineRef.current = null;
    }
    if (!containerRef.current) {
      finishIntro();
      return;
    }
    gsap.to(containerRef.current, {
      opacity: 0,
      duration: 0.35,
      ease: 'power2.out',
      onComplete: finishIntro,
    });
  }, [finishIntro]);

  useIsomorphicLayoutEffect(() => {
    if (!visible || !containerRef.current) return;

    document.documentElement.style.overflow = 'hidden';

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleSkip();
    };
    window.addEventListener('keydown', onKeyDown);

    const ctx = gsap.context(() => {
      const paths = gsap.utils.toArray<SVGGeometryElement>('.arch-draw-line');
      paths.forEach((p) => {
        try {
          const rawLen = p.getTotalLength();
          const len = Number.isFinite(rawLen) && rawLen > 0 ? rawLen : 720;
          gsap.set(p, {
            strokeDasharray: len,
            strokeDashoffset: prefersReduced ? 0 : len,
            opacity: prefersReduced ? 0 : 1,
          });
        } catch {
          gsap.set(p, { opacity: 0 });
        }
      });

      const tl = gsap.timeline({
        onComplete: () => finishIntro(),
      });
      timelineRef.current = tl;

      if (prefersReduced) {
        gsap.set('.intro-gold-rule', { scaleX: 1, opacity: 0 });
        gsap.set('.intro-kicker-outline, .intro-name-outline', {
          strokeDashoffset: 0,
          opacity: 1,
        });
        tl.to(
          '.arch-draw-line, .arch-surface-fill, .arch-window-glow, .arch-pool-fill, .arch-sky-wash, .intro-kicker-fill, .intro-name-fill, .intro-gold-rule, .intro-meta-line',
          { opacity: 1, duration: 0.6, ease: 'power2.out' },
          0
        )
          .to(
            '.intro-stage-content',
            {
              opacity: 0,
              duration: 0.45,
              ease: 'power2.inOut',
              onStart: () => setUnlockPointer(true),
            },
            1.65
          )
          .to(
            containerRef.current,
            { opacity: 0, duration: 0.4, ease: 'power2.out' },
            1.9
          );
        return;
      }

      /* --------------------------------------------------------------------
       * 7.0s CINEMATIC REALISTIC ARCHITECTURAL ENTRANCE
       * Act I  (0.0s -> 2.1s): Horizon & Architectural Blueprint Drawing
       * Act II (1.5s -> 3.9s): Realistic Materials, Warm Interior Lights,
       *                        Water Reflections & Sunlit Glass Sheen
       * Act III(3.2s -> 5.9s): Writing Site Name ("IMÓVEIS TOLINI") &
       *                        Broker Signature + Hold Beat
       * Act IV (6.0s -> 7.0s): Forward Depth Push & Dual-Curtain Reveal
       * -------------------------------------------------------------------- */

      // Act I: Atmospheric sky awakening + hand-drawn structure strokes
      tl.fromTo(
        '.arch-sky-wash',
        { opacity: 0, scale: 0.94 },
        { opacity: 1, scale: 1.03, duration: 2.2, ease: 'power2.out' },
        0
      )
        .fromTo(
          '.arch-house-scene',
          { scale: 0.965, y: 12 },
          { scale: 1, y: 0, duration: 4.4, ease: 'power1.out' },
          0
        )
        .to(
          '.arch-draw-line',
          {
            strokeDashoffset: 0,
            duration: 1.65,
            stagger: { each: 0.022, from: 'start' },
            ease: 'power2.inOut',
          },
          0.1
        )

        // Act II: Realistic masonry shadows, smoked glass, warm 3000K interior lighting & pool surface
        .fromTo(
          '.arch-surface-fill',
          { opacity: 0 },
          {
            opacity: 1,
            duration: 1.1,
            stagger: 0.08,
            ease: 'power2.out',
          },
          1.45
        )
        .fromTo(
          '.arch-pool-fill',
          { opacity: 0 },
          { opacity: 1, duration: 1.15, ease: 'power2.out' },
          1.85
        )
        .fromTo(
          '.arch-window-glow',
          { opacity: 0 },
          {
            opacity: 1,
            duration: 1.15,
            stagger: 0.14,
            ease: 'sine.inOut',
          },
          2.1
        )
        .fromTo(
          '.arch-water-shimmer',
          { opacity: 0, x: -16 },
          {
            opacity: 0.85,
            x: 10,
            duration: 1.8,
            stagger: 0.12,
            ease: 'sine.inOut',
          },
          2.25
        )
        .fromTo(
          '.arch-glass-sheen',
          { x: -240, opacity: 0 },
          {
            x: 420,
            opacity: 0.72,
            duration: 1.65,
            ease: 'power2.inOut',
          },
          2.65
        )

        // Act III: Pen-drawn outline tracing & ink fill of "IMÓVEIS TOLINI" (never an image logo)
        .fromTo(
          '.intro-kicker-outline',
          { strokeDashoffset: 260, opacity: 0 },
          {
            strokeDashoffset: 0,
            opacity: 1,
            duration: 0.95,
            ease: 'power2.inOut',
          },
          3.0
        )
        .fromTo(
          '.intro-kicker-fill',
          { opacity: 0 },
          { opacity: 1, duration: 0.55, ease: 'power2.out' },
          3.45
        )
        .fromTo(
          '.intro-name-outline',
          { strokeDashoffset: 620, opacity: 0 },
          {
            strokeDashoffset: 0,
            opacity: 1,
            duration: 1.35,
            ease: 'power2.inOut',
          },
          3.35
        )
        .fromTo(
          '.intro-name-fill',
          { opacity: 0 },
          {
            opacity: 1,
            duration: 0.78,
            ease: 'power2.out',
          },
          4.05
        )
        .to(
          '.intro-name-outline',
          { opacity: 0.25, duration: 0.6, ease: 'power2.out' },
          4.35
        )
        .fromTo(
          '.intro-title-sheen',
          { xPercent: -120, opacity: 0 },
          {
            xPercent: 140,
            opacity: 0.9,
            duration: 1.15,
            ease: 'power2.inOut',
          },
          4.25
        )
        .fromTo(
          '.intro-gold-rule',
          { scaleX: 0, opacity: 0 },
          { scaleX: 1, opacity: 1, duration: 0.8, ease: 'expo.out' },
          4.35
        )
        .fromTo(
          '.intro-meta-line',
          { y: 14, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.16,
            duration: 0.68,
            ease: 'power3.out',
          },
          4.65
        )

        // Subtle atmospheric hold & gentle golden shimmer breathing (5.2s -> 6.0s)
        .to(
          '.arch-window-glow',
          { opacity: 0.88, duration: 0.65, yoyo: true, repeat: 1, ease: 'sine.inOut' },
          4.8
        )

        // Act IV: Cinematic transition straight into the website (6.0s -> 7.0s)
        .to(
          '.intro-skip-btn',
          { opacity: 0, duration: 0.25, ease: 'power1.out' },
          5.95
        )
        .to(
          '.intro-stage-content',
          {
            opacity: 0,
            scale: 1.06,
            y: -18,
            duration: 0.62,
            ease: 'power3.inOut',
          },
          6.02
        )
        .to(
          '.preloader-curtain-top',
          {
            yPercent: -100,
            duration: 0.72,
            ease: 'expo.inOut',
            onStart: () => setUnlockPointer(true),
          },
          6.28
        )
        .to(
          '.preloader-curtain-bottom',
          {
            yPercent: 100,
            duration: 0.72,
            ease: 'expo.inOut',
          },
          6.28
        );
    }, containerRef);

    const safetyTimeout = window.setTimeout(() => {
      finishIntro();
    }, 8400);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(safetyTimeout);
      document.documentElement.style.overflow = '';
      timelineRef.current = null;
      ctx.revert();
    };
  }, [visible, finishIntro, handleSkip]);

  if (!visible) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`fixed inset-0 z-50 flex flex-col justify-center items-center overflow-hidden ${
        unlockPointer ? 'pointer-events-none' : ''
      }`}
    >
      {/* Dual light ivory curtains (open sky transition without any square/circle box) */}
      <div className="preloader-curtain-top absolute inset-x-0 top-0 h-1/2 bg-[#FAF7F1] will-change-transform" />
      <div className="preloader-curtain-bottom absolute inset-x-0 bottom-0 h-1/2 bg-[#FAF7F1] will-change-transform" />

      {/* Open sunlit golden-hour atmosphere filling the space organically */}
      <div
        className="arch-sky-wash pointer-events-none absolute inset-0 opacity-0 will-change-transform"
        style={{
          background:
            'radial-gradient(ellipse 75% 58% at 50% 42%, rgba(216,184,106,0.22) 0%, rgba(239,231,218,0.28) 38%, rgba(250,247,241,0) 76%)',
        }}
      />

      {/* Completely open, large, unboxed architectural illustration + live handwritten typography */}
      <div className="intro-stage-content relative z-10 w-full max-w-[1240px] px-3 sm:px-8 flex flex-col items-center justify-center pointer-events-none will-change-transform">
        {/* Realistic Perspective Luxury Residence — Hand-Drawn Architecture + Photoreal Material Lighting */}
        <svg
          viewBox="0 0 1200 415"
          className="arch-house-scene w-full max-w-[1100px] h-auto overflow-visible will-change-transform"
          fill="none"
        >
          <defs>
            {/* Fading open horizon stroke gradients (never abrupt box edges) */}
            <linearGradient id="horizonFadeDark" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#14161A" stopOpacity="0" />
              <stop offset="14%" stopColor="#14161A" stopOpacity="0.85" />
              <stop offset="86%" stopColor="#14161A" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#14161A" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="horizonFadeGold" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#B08D4C" stopOpacity="0" />
              <stop offset="18%" stopColor="#B08D4C" stopOpacity="0.75" />
              <stop offset="82%" stopColor="#B08D4C" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#B08D4C" stopOpacity="0" />
            </linearGradient>

            {/* Architectural material shaders */}
            <linearGradient id="stoneWallLeft" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#EFE7D8" />
              <stop offset="60%" stopColor="#E1D5C1" />
              <stop offset="100%" stopColor="#CBBBA1" />
            </linearGradient>
            <linearGradient id="concreteFascia" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FAF6EE" />
              <stop offset="65%" stopColor="#EBE2D2" />
              <stop offset="100%" stopColor="#D3C4AC" />
            </linearGradient>
            <linearGradient id="darkSoffitShadow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#14161A" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#2A2723" stopOpacity="0.45" />
            </linearGradient>
            <linearGradient id="smokedGlass" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#28313A" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#1B2127" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#12161B" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="interiorWarmGlow" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#FFE9B5" stopOpacity="0.75" />
              <stop offset="52%" stopColor="#D89E4A" stopOpacity="0.44" />
              <stop offset="100%" stopColor="#634621" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient id="woodCedar" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#9C6B3B" />
              <stop offset="100%" stopColor="#6D4622" />
            </linearGradient>
            <linearGradient id="goldBrassTrim" x1="150" y1="70" x2="1020" y2="290" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9D7A39" />
              <stop offset="45%" stopColor="#DFBF73" />
              <stop offset="100%" stopColor="#967332" />
            </linearGradient>
            <linearGradient id="deckTravertine" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#EFE8DA" stopOpacity="0.3" />
              <stop offset="20%" stopColor="#EAE0CF" stopOpacity="0.95" />
              <stop offset="80%" stopColor="#E4D7C2" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#EFE8DA" stopOpacity="0.3" />
            </linearGradient>
            <linearGradient id="infinityWater" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7A94A1" stopOpacity="0.62" />
              <stop offset="42%" stopColor="#9CB2BC" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#FAF7F1" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="sunSheenBeam" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFF7E2" stopOpacity="0" />
              <stop offset="50%" stopColor="#FFF7E2" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FFF7E2" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="distantHills" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#D8CEBC" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#FAF7F1" stopOpacity="0" />
            </linearGradient>

            <clipPath id="glassAtriumClip">
              <rect x="334" y="102" width="352" height="198" />
            </clipPath>
          </defs>

          {/* Soft distant mountain ridge silhouette fading freely */}
          <path
            className="arch-surface-fill opacity-0"
            d="M40 300 Q210 232 390 264 T760 248 T1155 300 Z"
            fill="url(#distantHills)"
          />

          {/* ================= ARCHITECTURAL MASSING & REALISTIC SHADING (BLOOMS IN ACT II) ================= */}

          {/* Left limestone pavilion solid volume */}
          <polygon
            className="arch-surface-fill opacity-0"
            points="178,194 334,194 334,300 178,300"
            fill="url(#stoneWallLeft)"
          />
          {/* Deep architectural overhang shadow beneath left concrete slab */}
          <polygon
            className="arch-surface-fill opacity-0"
            points="162,194 334,194 334,209 178,209"
            fill="url(#darkSoffitShadow)"
          />
          {/* Left covered portico dark recessed bay */}
          <rect
            className="arch-surface-fill opacity-0"
            x="208"
            y="224"
            width="104"
            height="76"
            fill="#23272D"
          />

          {/* Upper cantilevered master suite concrete shell + warm cedar soffit */}
          <polygon
            className="arch-surface-fill opacity-0"
            points="250,82 742,82 742,102 250,102"
            fill="url(#concreteFascia)"
          />
          <polygon
            className="arch-surface-fill opacity-0"
            points="258,102 736,102 736,113 266,113"
            fill="url(#woodCedar)"
          />
          {/* Upper story right cantilevered limestone pier & chimney */}
          <rect
            className="arch-surface-fill opacity-0"
            x="706"
            y="58"
            width="44"
            height="144"
            fill="url(#stoneWallLeft)"
          />

          {/* Central Double-Height & Upper Glass Glazing */}
          <rect
            className="arch-surface-fill opacity-0"
            x="334"
            y="102"
            width="352"
            height="198"
            fill="url(#smokedGlass)"
          />

          {/* Right gourmet pavilion glazing & overhang */}
          <polygon
            className="arch-surface-fill opacity-0"
            points="686,162 968,162 968,180 686,180"
            fill="url(#concreteFascia)"
          />
          <rect
            className="arch-surface-fill opacity-0"
            x="704"
            y="180"
            width="238"
            height="120"
            fill="url(#smokedGlass)"
          />
          {/* Right structural travertine pier */}
          <rect
            className="arch-surface-fill opacity-0"
            x="942"
            y="180"
            width="46"
            height="120"
            fill="url(#stoneWallLeft)"
          />

          {/* Warm 3000K interior ambient room glow shining through glass windows */}
          <rect
            className="arch-window-glow opacity-0"
            x="342"
            y="112"
            width="162"
            height="76"
            fill="url(#interiorWarmGlow)"
          />
          <rect
            className="arch-window-glow opacity-0"
            x="518"
            y="112"
            width="158"
            height="76"
            fill="url(#interiorWarmGlow)"
          />
          <rect
            className="arch-window-glow opacity-0"
            x="342"
            y="204"
            width="334"
            height="92"
            fill="url(#interiorWarmGlow)"
          />
          <rect
            className="arch-window-glow opacity-0"
            x="714"
            y="190"
            width="216"
            height="106"
            fill="url(#interiorWarmGlow)"
          />
          {/* Subtle glowing architectural sconces under eaves */}
          <ellipse className="arch-window-glow opacity-0" cx="242" cy="214" rx="22" ry="7" fill="#FFD98E" fillOpacity="0.45" />
          <ellipse className="arch-window-glow opacity-0" cx="820" cy="186" rx="34" ry="8" fill="#FFD98E" fillOpacity="0.42" />

          {/* Sweeping golden-hour glass reflection clipped cleanly to glass atrium */}
          <g clipPath="url(#glassAtriumClip)">
            <polygon
              className="arch-glass-sheen opacity-0"
              points="260,96 340,96 270,308 190,308"
              fill="url(#sunSheenBeam)"
            />
          </g>

          {/* Travertine terrace deck & Infinity-edge pool surface */}
          <polygon
            className="arch-surface-fill opacity-0"
            points="115,300 1085,300 1055,316 145,316"
            fill="url(#deckTravertine)"
          />
          <polygon
            className="arch-pool-fill opacity-0"
            points="168,316 1020,316 972,374 216,374"
            fill="url(#infinityWater)"
          />
          {/* Warm architectural light reflection mirrored softly inside pool water */}
          <polygon
            className="arch-window-glow opacity-0"
            points="350,318 675,318 658,366 368,366"
            fill="url(#interiorWarmGlow)"
            fillOpacity="0.35"
          />

          {/* ================= HAND-DRAWN ARCHITECTURAL LINES (DRAW STEP-BY-STEP IN ACT I) ================= */}

          {/* Open Horizon & Pool Coping Lines */}
          <line
            className="arch-draw-line opacity-0"
            x1="28"
            y1="300"
            x2="1172"
            y2="300"
            stroke="url(#horizonFadeDark)"
            strokeWidth="1.6"
          />
          <line
            className="arch-draw-line opacity-0"
            x1="120"
            y1="316"
            x2="1080"
            y2="316"
            stroke="url(#horizonFadeGold)"
            strokeWidth="1.35"
          />
          <line
            className="arch-draw-line opacity-0"
            x1="196"
            y1="374"
            x2="996"
            y2="374"
            stroke="url(#horizonFadeGold)"
            strokeWidth="0.95"
          />

          {/* Main Cantilevered Upper Concrete Roofline & Pitched Architectural Accent */}
          <path
            className="arch-draw-line opacity-0"
            d="M242 82 L750 82 L750 102 L250 102 Z"
            stroke="#14161A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Sculptural Gold Roof Ridge Accent & Chimney */}
          <path
            className="arch-draw-line opacity-0"
            d="M242 82 L496 36 L750 82"
            stroke="url(#goldBrassTrim)"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="arch-draw-line opacity-0"
            d="M706 82 L706 54 L750 54 L750 162"
            stroke="#14161A"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Left Limestone Wing & Lower Overhang */}
          <path
            className="arch-draw-line opacity-0"
            d="M158 178 L334 178 L334 194 L162 194 Z"
            stroke="#14161A"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            className="arch-draw-line opacity-0"
            d="M178 194 L178 300 M208 224 L208 300 M208 224 L312 224 L312 300"
            stroke="#14161A"
            strokeWidth="1.5"
          />
          {/* Architectural vertical wood brise-soleil louvers */}
          <path
            className="arch-draw-line opacity-0"
            d="M226 224 L226 300 M242 224 L242 300 M258 224 L258 300 M274 224 L274 300"
            stroke="#B08D4C"
            strokeWidth="1.05"
          />

          {/* Central Double-Height Glass Curtain Wall & Floor Slab */}
          <rect
            className="arch-draw-line opacity-0"
            x="334"
            y="102"
            width="352"
            height="198"
            stroke="#14161A"
            strokeWidth="2"
          />
          <line className="arch-draw-line opacity-0" x1="334" y1="194" x2="686" y2="194" stroke="#14161A" strokeWidth="2.2" />
          {/* Upper glass balcony balustrade & structural steel mullions */}
          <line className="arch-draw-line opacity-0" x1="334" y1="168" x2="686" y2="168" stroke="url(#goldBrassTrim)" strokeWidth="1.15" />
          <line className="arch-draw-line opacity-0" x1="422" y1="102" x2="422" y2="300" stroke="#14161A" strokeWidth="1.2" />
          <line className="arch-draw-line opacity-0" x1="510" y1="102" x2="510" y2="300" stroke="#B08D4C" strokeWidth="1.45" />
          <line className="arch-draw-line opacity-0" x1="598" y1="102" x2="598" y2="300" stroke="#14161A" strokeWidth="1.2" />

          {/* Architectural interior floating staircase sketch visible in atrium */}
          <path
            className="arch-draw-line opacity-0"
            d="M524 294 L548 276 L548 258 L572 240 L572 222 L596 204"
            stroke="#D8B86A"
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* Right Gourmet Lounge Cantilever, Pergola & Glass Pocket Doors */}
          <path
            className="arch-draw-line opacity-0"
            d="M686 162 L988 162 L988 180 L686 180"
            stroke="#14161A"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect
            className="arch-draw-line opacity-0"
            x="704"
            y="180"
            width="238"
            height="120"
            stroke="#14161A"
            strokeWidth="1.6"
          />
          <line className="arch-draw-line opacity-0" x1="783" y1="180" x2="783" y2="300" stroke="#14161A" strokeWidth="1.1" />
          <line className="arch-draw-line opacity-0" x1="862" y1="180" x2="862" y2="300" stroke="#14161A" strokeWidth="1.1" />
          <path
            className="arch-draw-line opacity-0"
            d="M942 180 L988 180 L988 300 L942 300"
            stroke="#14161A"
            strokeWidth="1.6"
          />
          {/* Pergola beams projecting cleanly on top-right terrace */}
          <path
            className="arch-draw-line opacity-0"
            d="M750 132 L1018 132 M786 132 L786 162 M832 132 L832 162 M878 132 L878 162 M924 132 L924 162 M970 132 L970 162"
            stroke="#B08D4C"
            strokeWidth="1.25"
          />

          {/* Pool Edge Steps & Perspective Water Ripples */}
          <path
            className="arch-draw-line opacity-0"
            d="M168 316 L216 374 M1020 316 L972 374"
            stroke="#8A8378"
            strokeWidth="1"
          />
          <line className="arch-water-shimmer opacity-0" x1="250" y1="334" x2="430" y2="334" stroke="#FAF7F1" strokeWidth="1.1" strokeOpacity="0.8" />
          <line className="arch-water-shimmer opacity-0" x1="560" y1="342" x2="860" y2="342" stroke="#D8B86A" strokeWidth="0.95" strokeOpacity="0.65" />
          <line className="arch-water-shimmer opacity-0" x1="310" y1="358" x2="640" y2="358" stroke="#FAF7F1" strokeWidth="0.9" strokeOpacity="0.6" />

          {/* Architectural Mediterranean Palms & Ornamental Landscaping (Free Open Edges) */}
          <path
            className="arch-draw-line opacity-0"
            d="M126 300 Q120 240 96 196 M96 196 Q62 186 42 206 M96 196 Q84 162 66 154 M96 196 Q124 176 144 196 M96 196 Q116 158 136 160"
            stroke="#7A7368"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            className="arch-draw-line opacity-0"
            d="M150 300 Q146 270 138 252 M150 300 Q158 272 168 256"
            stroke="#948C7F"
            strokeWidth="1"
            strokeLinecap="round"
          />
          <path
            className="arch-draw-line opacity-0"
            d="M1044 300 Q1052 224 1076 172 M1076 172 Q1042 156 1020 176 M1076 172 Q1074 136 1094 128 M1076 172 Q1108 160 1128 180 M1076 172 Q1110 138 1134 146"
            stroke="#7A7368"
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            className="arch-draw-line opacity-0"
            d="M1018 300 Q1014 274 1004 256 M1018 300 Q1026 274 1036 258"
            stroke="#948C7F"
            strokeWidth="1"
            strokeLinecap="round"
          />

          {/* Sun-ray Architectural Zenith Accents */}
          <line className="arch-draw-line opacity-0" x1="496" y1="12" x2="496" y2="30" stroke="#B08D4C" strokeWidth="1.35" />
          <line className="arch-draw-line opacity-0" x1="448" y1="22" x2="466" y2="36" stroke="#B08D4C" strokeWidth="1.05" />
          <line className="arch-draw-line opacity-0" x1="544" y1="22" x2="526" y2="36" stroke="#B08D4C" strokeWidth="1.05" />
        </svg>

        {/* Live Pen-Drawn SVG Site Name ("IMÓVEIS TOLINI") — Completely Open & Unboxed (Never an image logo) */}
        <div className="-mt-2 sm:-mt-5 text-center space-y-2.5 sm:space-y-3.5 w-full">
          <div className="relative mx-auto w-full max-w-[780px] overflow-x-clip">
            <svg
              viewBox="0 0 920 156"
              className="w-full h-auto overflow-visible"
              aria-label="Imóveis Tolini"
            >
              {/* Drawn Kicker: IMÓVEIS */}
              <text
                x="460"
                y="34"
                textAnchor="middle"
                fill="none"
                stroke="#B08D4C"
                strokeWidth="0.9"
                strokeDasharray="260"
                strokeDashoffset="260"
                className="intro-kicker-outline opacity-0"
                style={{
                  fontFamily: 'var(--font-body)',
                  fontSize: '20px',
                  fontWeight: 600,
                  letterSpacing: '14px',
                }}
              >
                IMÓVEIS
              </text>
              <text
                x="460"
                y="34"
                textAnchor="middle"
                fill="#B08D4C"
                className="intro-kicker-fill opacity-0"
                style={{
                  fontFamily: 'var(--font-body)',
                  fontSize: '20px',
                  fontWeight: 600,
                  letterSpacing: '14px',
                }}
              >
                IMÓVEIS
              </text>

              {/* Drawn Monumental Site Name: TOLINI */}
              <text
                x="460"
                y="132"
                textAnchor="middle"
                fill="none"
                stroke="#B08D4C"
                strokeWidth="1.5"
                strokeDasharray="620"
                strokeDashoffset="620"
                className="intro-name-outline opacity-0"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '108px',
                  fontWeight: 600,
                  letterSpacing: '22px',
                }}
              >
                TOLINI
              </text>
              <text
                x="460"
                y="132"
                textAnchor="middle"
                fill="#14161A"
                className="intro-name-fill opacity-0"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: '108px',
                  fontWeight: 600,
                  letterSpacing: '22px',
                }}
              >
                TOLINI
              </text>
            </svg>

            {/* Soft metallic golden sheen passing across letters */}
            <div
              className="intro-title-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2 opacity-0"
              style={{
                background:
                  'linear-gradient(105deg, transparent 20%, rgba(255,248,225,0.75) 50%, transparent 80%)',
              }}
            />
          </div>

          <div className="intro-gold-rule opacity-0 scale-x-0 mx-auto w-56 sm:w-96 h-[1px] bg-gradient-to-r from-transparent via-[#B08D4C] to-transparent origin-center" />

          <p className="intro-meta-line font-display italic text-xl sm:text-3xl text-[#B08D4C] opacity-0">
            {brokerName} · Seu sonho, nosso compromisso
          </p>

          <p className="intro-meta-line text-[11px] sm:text-xs uppercase tracking-[0.28em] text-[#8A8378] opacity-0">
            Corretor de Imóveis{creci ? ` · CRECI ${creci}` : ''}
          </p>
        </div>
      </div>

      {/* Subtle rounded skip button */}
      <button
        type="button"
        onClick={handleSkip}
        className="intro-skip-btn relative z-20 mt-6 sm:mt-0 sm:fixed sm:bottom-7 sm:right-8 rounded-full border border-[#EFE7DA] bg-[#FFFDF9]/90 px-5 py-2 text-[11px] uppercase tracking-[0.22em] text-[#8A8378] hover:text-[#14161A] hover:border-[#B08D4C] transition-colors cursor-pointer"
      >
        Pular abertura
      </button>
    </div>
  );
}
