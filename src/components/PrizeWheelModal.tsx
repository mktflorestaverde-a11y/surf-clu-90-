import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  ShieldCheck,
  Tag,
  Ticket,
  Trophy,
  Waves,
  X,
} from 'lucide-react';
import type { Coupon, RewardWallet } from '../types/store';
import type { StoreThemeConfig } from '../utils/storeTheme';
import {
  computeWheelTargetRotation,
  WHEEL_COIN_PURCHASE_STEP,
  WHEEL_SEGMENTS,
} from '../utils/wheelLogic';

interface SpinOutcome {
  winningIndex: number;
  discountPercent: 5 | 10 | 15;
  coupon: Coupon;
}

interface PrizeWheelModalProps {
  theme: StoreThemeConfig;
  isOpen: boolean;
  wallet: RewardWallet;
  appliedCouponCode: string;
  onClose: () => void;
  onSpin: () => Promise<SpinOutcome>;
  onApplyCoupon: (code: string) => void;
}

interface WaveParticle {
  kind: 'droplet' | 'foam' | 'crest';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  highlightColor: string;
  alpha: number;
  gravity: number;
  drag: number;
  curveTilt: number;
}

interface WaveRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  lineWidth: number;
  color: string;
  alpha: number;
  delayMs: number;
}

const SURF_WAVE_COLORS = [
  '#0B63CE', // SURF CLUB cobalt
  '#0284C7', // deep ocean
  '#0EA5E9', // bright wave sky
  '#38BDF8', // surf cyan
  '#7DD3FC', // crest aqua
  '#BAE6FD', // surf mist
  '#FFFFFF', // sea foam white
];

const WaterWaveSplashOverlay: React.FC<{ burstTrigger: number }> = ({
  burstTrigger,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (burstTrigger <= 0) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    const width = Math.max(320, parent.clientWidth);
    const height = Math.max(320, parent.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isWide = width >= 720;
    const wheelCenterX = isWide ? width * 0.25 : width * 0.5;
    const wheelCenterY = isWide ? height * 0.52 : height * 0.34;

    const ripples: WaveRipple[] = [
      {
        x: wheelCenterX,
        y: wheelCenterY,
        radius: 36,
        maxRadius: Math.max(width, height) * 0.65,
        speed: 8.5,
        lineWidth: 6,
        color: '#38BDF8',
        alpha: 0.9,
        delayMs: 0,
      },
      {
        x: wheelCenterX,
        y: wheelCenterY,
        radius: 28,
        maxRadius: Math.max(width, height) * 0.58,
        speed: 7.2,
        lineWidth: 4,
        color: '#FFFFFF',
        alpha: 0.8,
        delayMs: 120,
      },
      {
        x: wheelCenterX,
        y: wheelCenterY,
        radius: 24,
        maxRadius: Math.max(width, height) * 0.5,
        speed: 6.2,
        lineWidth: 3,
        color: '#0B63CE',
        alpha: 0.85,
        delayMs: 240,
      },
    ];

    const particles: WaveParticle[] = [];
    const spawnSplash = (
      ox: number,
      oy: number,
      count: number,
      minSpeed: number,
      maxSpeed: number,
      angleMin: number,
      angleMax: number
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = angleMin + Math.random() * (angleMax - angleMin);
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        const r = Math.random();
        const kind: WaveParticle['kind'] =
          r < 0.52 ? 'droplet' : r < 0.84 ? 'foam' : 'crest';
        const color =
          SURF_WAVE_COLORS[
            Math.floor(Math.random() * SURF_WAVE_COLORS.length)
          ];

        particles.push({
          kind,
          x: ox,
          y: oy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size:
            kind === 'crest'
              ? 12 + Math.random() * 14
              : kind === 'droplet'
                ? 7 + Math.random() * 7
                : 3 + Math.random() * 5,
          color,
          highlightColor: '#FFFFFF',
          alpha: 0.95,
          gravity: kind === 'foam' ? 0.14 : 0.23,
          drag: kind === 'foam' ? 0.96 : 0.976,
          curveTilt: (Math.random() - 0.5) * 0.7,
        });
      }
    };

    // Main radial ocean wave splash around the wheel + dual upward surf jets
    spawnSplash(wheelCenterX, wheelCenterY, 72, 4.5, 13.5, 0, Math.PI * 2);
    spawnSplash(width * 0.12, height * 0.92, 34, 8, 16, -Math.PI * 0.48, -Math.PI * 0.15);
    spawnSplash(width * 0.88, height * 0.92, 34, 8, 16, -Math.PI * 0.85, -Math.PI * 0.52);

    let rafId = 0;
    const startTime = performance.now();

    const drawDroplet = (p: WaveParticle) => {
      const angle = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle + Math.PI / 2);
      ctx.globalAlpha = p.alpha;
      const r = p.size * 0.52;
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.15);
      ctx.bezierCurveTo(r * 1.1, -r * 0.2, r * 1.1, r * 0.85, 0, r * 0.95);
      ctx.bezierCurveTo(-r * 1.1, r * 0.85, -r * 1.1, -r * 0.2, 0, -p.size * 1.15);
      ctx.closePath();
      ctx.fillStyle = p.color;
      ctx.fill();

      // Glossy specular water glint
      ctx.beginPath();
      ctx.arc(-r * 0.28, r * 0.12, r * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fill();
      ctx.restore();
    };

    const drawFoam = (p: WaveParticle) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.globalAlpha = p.alpha * 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color === '#0B63CE' ? '#BAE6FD' : p.color;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.stroke();
      ctx.restore();
    };

    const drawCrestArc = (p: WaveParticle) => {
      const angle = Math.atan2(p.vy, p.vx);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(angle + p.curveTilt);
      ctx.globalAlpha = p.alpha * 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2.5, p.size * 0.26);
      ctx.strokeStyle = p.color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(1.5, 0, p.size * 0.82, -Math.PI * 0.3, Math.PI * 0.3);
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.5, p.size * 0.14);
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();
    };

    const tick = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      let active = 0;

      for (const rip of ripples) {
        if (elapsed < rip.delayMs) {
          active++;
          continue;
        }
        rip.radius += rip.speed;
        rip.alpha = Math.max(0, 1 - rip.radius / rip.maxRadius);
        if (rip.alpha > 0.02) {
          active++;
          ctx.save();
          ctx.globalAlpha = rip.alpha * 0.72;
          ctx.beginPath();
          ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
          ctx.strokeStyle = rip.color;
          ctx.lineWidth = rip.lineWidth * (0.4 + rip.alpha * 0.6);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (const p of particles) {
        p.vx *= p.drag;
        p.vy = p.vy * p.drag + p.gravity;
        p.x += p.vx;
        p.y += p.vy;

        if (elapsed > 1500) {
          p.alpha = Math.max(0, p.alpha - 0.024);
        }

        if (p.alpha > 0.02 && p.y < height + 40) {
          active++;
          if (p.kind === 'droplet') drawDroplet(p);
          else if (p.kind === 'crest') drawCrestArc(p);
          else drawFoam(p);
        }
      }

      if (active > 0 && elapsed < 3800) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [burstTrigger]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="wheel-celebration-canvas"
      className="pointer-events-none absolute inset-0 w-full h-full z-40"
      aria-hidden="true"
    />
  );
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x.toFixed(2),
    start.y.toFixed(2),
    'A',
    r,
    r,
    0,
    largeArcFlag,
    0,
    end.x.toFixed(2),
    end.y.toFixed(2),
    'Z',
  ].join(' ');
}

function getSurfSliceVisual(percent: 5 | 10 | 15, index: number) {
  if (percent === 15) {
    return {
      gradId: index === 2 ? 'surf-slice-crest' : 'surf-slice-ice',
      mainInk: '#08182E',
      subInk: '#0B63CE',
      tier: 'MEGA VIP',
    };
  }
  if (percent === 10) {
    return index === 1
      ? {
          gradId: 'surf-slice-cobalt',
          mainInk: '#FFFFFF',
          subInk: '#BAE6FD',
          tier: 'TURBO',
        }
      : {
          gradId: 'surf-slice-ocean',
          mainInk: '#FFFFFF',
          subInk: '#E0F2FE',
          tier: 'CLUB',
        };
  }
  return index === 0
    ? {
        gradId: 'surf-slice-navy',
        mainInk: '#FFFFFF',
        subInk: '#7DD3FC',
        tier: 'START',
      }
    : {
        gradId: 'surf-slice-slate',
        mainInk: '#FFFFFF',
        subInk: '#93C5FD',
        tier: 'EXTRA',
      };
}

export const PrizeWheelModal: React.FC<PrizeWheelModalProps> = ({
  theme,
  isOpen,
  wallet,
  appliedCouponCode,
  onClose,
  onSpin,
  onApplyCoupon,
}) => {
  const [rotationDeg, setRotationDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [spinOutcome, setSpinOutcome] = useState<SpinOutcome | null>(null);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [clipboardCode, setClipboardCode] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !spinning) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, spinning, onClose]);

  if (!isOpen) return null;

  const sliceAngle = 360 / WHEEL_SEGMENTS.length;
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spinDurationMs = reducedMotion ? 80 : 3900;

  const handleSpinClick = async () => {
    if (spinning) return;
    if (wallet.coins <= 0) {
      setErrorMsg(
        `Você já usou sua moeda grátis. Compre R$ ${WHEEL_COIN_PURCHASE_STEP},00 ou mais para ganhar +1 giro!`
      );
      return;
    }
    setErrorMsg(null);
    setSpinOutcome(null);
    setSpinning(true);

    try {
      const outcome = await onSpin();
      const targetDeg = computeWheelTargetRotation(
        rotationDeg,
        outcome.winningIndex,
        6
      );
      window.requestAnimationFrame(() => {
        setRotationDeg(targetDeg);
      });

      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setSpinning(false);
        setSpinOutcome(outcome);
        setBurstTrigger((c) => c + 1);
      }, spinDurationMs);
    } catch (err) {
      setSpinning(false);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível girar a roleta agora.'
      );
    }
  };

  const handleUseCoupon = (code: string) => {
    onApplyCoupon(code);
    setCopiedCode(code);
    window.setTimeout(() => {
      onClose();
    }, 360);
  };

  const handleCopyCode = async (code: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
      setClipboardCode(code);
      window.setTimeout(() => setClipboardCode(null), 1800);
    } catch {
      setClipboardCode(code);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prize-wheel-title"
      data-testid="prize-wheel-modal"
    >
      <div
        className="fixed inset-0 bg-slate-950/80"
        onClick={() => {
          if (!spinning) onClose();
        }}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 w-full max-w-4xl border shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto ${theme.surfaceBg} ${theme.border}`}
      >
        {/* Ocean Wave & Water Droplet Splash on Win */}
        <WaterWaveSplashOverlay burstTrigger={burstTrigger} />

        {/* SURF CLUB Official Top Header */}
        <div className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-7 py-2.5 sm:py-4 border-b border-sky-400/25 bg-gradient-to-r from-[#061224] via-[#08182E] to-[#0C274B] text-white">
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0 flex-1">
            <div className="w-9 h-9 sm:w-11 sm:h-11 bg-gradient-to-br from-[#38BDF8] to-[#0B63CE] text-white flex items-center justify-center shadow-md shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="prize-wheel-title"
                className="font-display text-[20px] sm:text-[30px] font-extrabold tracking-tight leading-none text-white"
              >
                Roleta de Prêmios
              </h2>
              <p className="text-[11px] sm:text-[13px] font-medium text-sky-200 leading-snug mt-0.5 sm:mt-1">
                5% a 15% OFF na hora
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              data-testid="wheel-coin-balance"
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 border border-sky-400/45 bg-[#040D1B]/75 text-[11px] sm:text-xs font-bold font-mono-tabular text-sky-100 whitespace-nowrap shrink-0"
            >
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#38BDF8] shrink-0" aria-hidden="true" />
              <span>
                {wallet.coins} {wallet.coins === 1 ? 'moeda' : 'moedas'}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={spinning}
              data-testid="wheel-close-btn"
              aria-label="Fechar Roleta Premiada"
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center border border-white/20 bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-40 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative z-20 grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* LEFT: Deep Ocean SURF CLUB Stage */}
          <div
            className="lg:col-span-6 relative px-4 sm:px-6 py-4 sm:py-7 lg:py-9 flex flex-col items-center justify-center border-b lg:border-b-0 lg:border-r border-[#122B4C] overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 50% 45%, #0F3460 0%, #08182E 54%, #040B16 100%)',
            }}
          >
            {/* Animated Rotating Ocean Light Rays */}
            <svg
              viewBox="0 0 400 400"
              className="pointer-events-none absolute w-[480px] h-[480px] opacity-70 wheel-rays-spin"
              aria-hidden="true"
            >
              {Array.from({ length: 12 }).map((_, i) => {
                const a1 = i * 30;
                const a2 = a1 + 14;
                const p1 = polarToCartesian(200, 200, 200, a1);
                const p2 = polarToCartesian(200, 200, 200, a2);
                return (
                  <path
                    key={i}
                    d={`M 200 200 L ${p1.x} ${p1.y} L ${p2.x} ${p2.y} Z`}
                    fill={i % 2 === 0 ? 'rgba(11, 99, 206, 0.22)' : 'rgba(56, 189, 248, 0.14)'}
                  />
                );
              })}
            </svg>

            {/* Wheel Container */}
            <div className="relative w-[216px] h-[216px] sm:w-[308px] sm:h-[308px] lg:w-[348px] lg:h-[348px] flex items-center justify-center">
              {/* Grounded Ocean Ambient Glow Shadow */}
              <div
                className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 w-[82%] h-9"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(56,189,248,0.34) 0%, rgba(4,11,22,0.85) 55%, rgba(4,11,22,0) 76%)',
                }}
                aria-hidden="true"
              />

              {/* Stationary Outer Ocean Metallic Bezel with 18 Chasing Aqua Lights */}
              <svg
                viewBox="0 0 360 360"
                className="pointer-events-none absolute inset-0 w-full h-full z-20"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="surf-rim-chrome" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#F0F9FF" />
                    <stop offset="30%" stopColor="#7DD3FC" />
                    <stop offset="68%" stopColor="#0B63CE" />
                    <stop offset="100%" stopColor="#E0F2FE" />
                  </linearGradient>
                  <radialGradient id="surf-bulb-glow" cx="40%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="55%" stopColor="#BAE6FD" />
                    <stop offset="100%" stopColor="#0EA5E9" />
                  </radialGradient>
                </defs>

                {/* Outer Metallic Ocean Steel Frame Ring */}
                <circle
                  cx="180"
                  cy="180"
                  r="171"
                  fill="none"
                  stroke="url(#surf-rim-chrome)"
                  strokeWidth="14"
                />
                {/* Deep Navy Track Ring for Bulbs */}
                <circle
                  cx="180"
                  cy="180"
                  r="164"
                  fill="none"
                  stroke="#08182E"
                  strokeWidth="9"
                />
                {/* Inner Crisp Sky Aqua Lip */}
                <circle
                  cx="180"
                  cy="180"
                  r="158"
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="2.5"
                />

                {/* 18 Chasing Wave-Light Bulbs */}
                {Array.from({ length: 18 }).map((_, i) => {
                  const p = polarToCartesian(180, 180, 164, i * 20);
                  const isEven = i % 2 === 0;
                  const bulbClass = spinning
                    ? isEven
                      ? 'wheel-bulb-fast-even'
                      : 'wheel-bulb-fast-odd'
                    : isEven
                      ? 'wheel-bulb-even'
                      : 'wheel-bulb-odd';
                  return (
                    <g key={i} className={bulbClass}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="4.6"
                        fill="url(#surf-bulb-glow)"
                        stroke="#061224"
                        strokeWidth="0.9"
                      />
                    </g>
                  );
                })}
              </svg>

              {/* Sculpted Cobalt & Surf-Foam Clapper Pointer (12 o'clock) */}
              <div
                className={`absolute -top-3 sm:-top-4 left-1/2 -translate-x-1/2 z-30 drop-shadow-[0_6px_12px_rgba(0,0,0,0.75)] pointer-events-none ${
                  spinning ? 'wheel-clapper-active' : ''
                }`}
                aria-hidden="true"
              >
                <svg className="w-9 h-10 sm:w-[46px] sm:h-[52px]" viewBox="0 0 46 52" fill="none">
                  <defs>
                    <linearGradient id="surf-pointer-chrome" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#F0F9FF" />
                      <stop offset="50%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#0B63CE" />
                    </linearGradient>
                  </defs>
                  <rect
                    x="12"
                    y="1"
                    width="22"
                    height="13"
                    rx="4"
                    fill="#0B63CE"
                    stroke="url(#surf-pointer-chrome)"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M23 50L10 15C9.2 13 10.6 11 12.8 11H33.2C35.4 11 36.8 13 36 15L23 50Z"
                    fill="url(#surf-pointer-chrome)"
                    stroke="#061224"
                    strokeWidth="2"
                  />
                  <path d="M23 39L16.5 16.5H29.5L23 39Z" fill="#08182E" />
                  <circle cx="23" cy="7.5" r="3" fill="#F0F9FF" />
                </svg>
              </div>

              {/* Clickable Rotating SURF CLUB Prize Disc + Center Hub */}
              <button
                type="button"
                data-testid="wheel-disc-btn"
                onClick={() => void handleSpinClick()}
                disabled={spinning}
                aria-label="Girar roleta premiada"
                className="relative w-[90%] h-[90%] rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] cursor-pointer disabled:cursor-wait group"
              >
                <div
                  data-testid="wheel-disc-rotator"
                  className="w-full h-full rounded-full overflow-hidden shadow-[0_0_35px_rgba(56,189,248,0.35)]"
                  style={{
                    transform: `rotate(${rotationDeg}deg)`,
                    transitionProperty: 'transform',
                    transitionDuration: `${spinDurationMs}ms`,
                    transitionTimingFunction: 'cubic-bezier(0.10, 0.91, 0.18, 1)',
                    willChange: 'transform',
                  }}
                >
                  <svg viewBox="0 0 320 320" className="w-full h-full">
                    <defs>
                      <linearGradient id="surf-slice-crest" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#F0F9FF" />
                        <stop offset="48%" stopColor="#7DD3FC" />
                        <stop offset="100%" stopColor="#0EA5E9" />
                      </linearGradient>
                      <linearGradient id="surf-slice-ice" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FFFFFF" />
                        <stop offset="52%" stopColor="#BAE6FD" />
                        <stop offset="100%" stopColor="#38BDF8" />
                      </linearGradient>
                      <radialGradient id="surf-slice-cobalt" cx="50%" cy="50%" r="55%">
                        <stop offset="0%" stopColor="#2563EB" />
                        <stop offset="100%" stopColor="#094FA6" />
                      </radialGradient>
                      <radialGradient id="surf-slice-ocean" cx="50%" cy="50%" r="55%">
                        <stop offset="0%" stopColor="#0EA5E9" />
                        <stop offset="100%" stopColor="#0369A1" />
                      </radialGradient>
                      <radialGradient id="surf-slice-navy" cx="50%" cy="50%" r="55%">
                        <stop offset="0%" stopColor="#13335C" />
                        <stop offset="100%" stopColor="#08182E" />
                      </radialGradient>
                      <radialGradient id="surf-slice-slate" cx="50%" cy="50%" r="55%">
                        <stop offset="0%" stopColor="#1E3A5F" />
                        <stop offset="100%" stopColor="#0F172A" />
                      </radialGradient>
                    </defs>

                    {WHEEL_SEGMENTS.map((seg, idx) => {
                      const startAngle = idx * sliceAngle;
                      const endAngle = startAngle + sliceAngle;
                      const midAngle = startAngle + sliceAngle / 2;
                      const vis = getSurfSliceVisual(seg.percent, idx);
                      const pctPos = polarToCartesian(160, 160, 114, midAngle);
                      const offPos = polarToCartesian(160, 160, 90, midAngle);
                      const tierPos = polarToCartesian(160, 160, 67, midAngle);

                      return (
                        <g key={seg.index}>
                          <path
                            d={describeSlice(160, 160, 159, startAngle, endAngle)}
                            fill={`url(#${vis.gradId})`}
                            stroke="#E0F2FE"
                            strokeWidth="2"
                          />

                          <text
                            x={pctPos.x}
                            y={pctPos.y}
                            fill={vis.mainInk}
                            fontSize="31"
                            fontWeight="900"
                            letterSpacing="-0.5"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            transform={`rotate(${midAngle}, ${pctPos.x}, ${pctPos.y})`}
                            style={{ fontFamily: '"Barlow Condensed", system-ui, sans-serif' }}
                          >
                            {seg.percent}%
                          </text>

                          <text
                            x={offPos.x}
                            y={offPos.y}
                            fill={vis.subInk}
                            fontSize="10"
                            fontWeight="800"
                            letterSpacing="2"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            transform={`rotate(${midAngle}, ${offPos.x}, ${offPos.y})`}
                            style={{ fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' }}
                          >
                            OFF
                          </text>

                          <text
                            x={tierPos.x}
                            y={tierPos.y}
                            fill={vis.mainInk}
                            fillOpacity="0.92"
                            fontSize="7.5"
                            fontWeight="800"
                            letterSpacing="1.4"
                            textAnchor="middle"
                            dominantBaseline="middle"
                            transform={`rotate(${midAngle}, ${tierPos.x}, ${tierPos.y})`}
                            style={{ fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' }}
                          >
                            {vis.tier}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Stationary Glossy Center Hub ("GIRE SURF") */}
                <span
                  aria-hidden="true"
                  className="absolute z-30 w-[58px] h-[58px] sm:w-[76px] sm:h-[76px] rounded-full flex flex-col items-center justify-center border-[3px] sm:border-4 border-[#BAE6FD] shadow-[0_6px_20px_rgba(0,0,0,0.65)] transition-transform group-hover:scale-105 group-active:scale-95"
                  style={{
                    background:
                      'radial-gradient(circle at 32% 28%, #38BDF8 0%, #0B63CE 52%, #08182E 100%)',
                  }}
                >
                  <span className="font-display text-sm sm:text-base font-black tracking-wider text-white leading-none">
                    {spinning ? '...' : 'GIRE'}
                  </span>
                  <span className="text-[7px] sm:text-[8px] font-bold uppercase tracking-[0.18em] text-[#BAE6FD] mt-0.5">
                    SURF
                  </span>
                </span>
              </button>
            </div>

            {/* SURF CLUB Signature directly below the roulette wheel */}
            <div
              data-testid="wheel-brand-footer"
              className="relative z-10 mt-3 sm:mt-5 inline-flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 sm:px-4 sm:py-2 border border-sky-400/40 bg-[#040D1B]/75 shadow-md"
            >
              <img
                src="/assets/aistudio/surf-club-logo-transparent.png"
                alt="Emblema SURF CLUB"
                className="h-4 sm:h-5 w-auto object-contain shrink-0"
              />
              <span className="font-display text-sm sm:text-base font-extrabold tracking-wider uppercase text-white leading-none whitespace-nowrap">
                SURF CLUB
              </span>
              <span className="text-sky-400/60 text-xs select-none" aria-hidden="true">
                ·
              </span>
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#7DD3FC] leading-none whitespace-nowrap">
                100% Premiada
              </span>
            </div>
          </div>

          {/* RIGHT: Energetic Prize Controls & Celebratory Win Panel */}
          <div className="lg:col-span-6 p-4 sm:p-7 flex flex-col justify-between gap-4 sm:gap-5">
            <div className="flex flex-col gap-3 sm:gap-4">
              <div className="order-3 lg:order-1">
                <h3 className={`text-lg sm:text-xl font-extrabold leading-snug ${theme.headingText}`}>
                  Gire e ganhe desconto na hora para sua compra!
                </h3>
                <p className={`text-xs sm:text-sm mt-1 sm:mt-1.5 leading-relaxed ${theme.bodyText}`}>
                  Você começa com <strong className={theme.headingText}>1 moeda grátis</strong> ao entrar. A cada{' '}
                  <strong className={theme.headingText}>R$ {WHEEL_COIN_PURCHASE_STEP},00</strong> em compras confirmadas, ganhe{' '}
                  <strong className={theme.headingText}>+1 moeda</strong> para girar de novo!
                </p>
              </div>

              {/* SURF CLUB Ocean Palette Prize Tiles */}
              <div className="order-4 lg:order-2 grid grid-cols-3 gap-2 sm:gap-2.5">
                <div className="border border-sky-900 bg-gradient-to-br from-[#13335C] to-[#08182E] text-white p-2.5 sm:p-3 text-center">
                  <span className="block font-display text-xl sm:text-2xl font-extrabold leading-none">
                    5% OFF
                  </span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-sky-300 mt-1">
                    Extra
                  </span>
                </div>
                <div className="border border-sky-400/50 bg-gradient-to-br from-[#0EA5E9] to-[#0B63CE] text-white p-2.5 sm:p-3 text-center">
                  <span className="block font-display text-xl sm:text-2xl font-extrabold leading-none">
                    10% OFF
                  </span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-sky-50 mt-1">
                    Turbo
                  </span>
                </div>
                <div className="border border-sky-300 bg-gradient-to-br from-[#F0F9FF] via-[#BAE6FD] to-[#38BDF8] text-[#08182E] p-2.5 sm:p-3 text-center">
                  <span className="block font-display text-xl sm:text-2xl font-extrabold leading-none">
                    15% OFF
                  </span>
                  <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#0B63CE] mt-1">
                    Mega VIP
                  </span>
                </div>
              </div>

              {errorMsg && (
                <p className="order-5 lg:order-3 text-xs font-semibold text-rose-500 border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5">
                  {errorMsg}
                </p>
              )}

              {spinOutcome && !spinning && (
                <div
                  data-testid="wheel-win-banner"
                  className="order-1 lg:order-4 wheel-win-pop border-2 border-[#0B63CE] bg-gradient-to-br from-[#0EA5E9]/15 via-[#0B63CE]/12 to-sky-400/5 p-3.5 sm:p-4 space-y-2.5 sm:space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p
                        className={`inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${
                          theme.isDark ? 'text-sky-400' : 'text-[#0B63CE]'
                        }`}
                      >
                        <Waves className="w-4 h-4 text-[#0EA5E9]" aria-hidden="true" />
                        <span>PARABÉNS! VOCÊ GANHOU {spinOutcome.discountPercent}% OFF!</span>
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <p className={`text-lg sm:text-xl font-mono-tabular font-black ${theme.headingText}`}>
                          {spinOutcome.coupon.code}
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleCopyCode(spinOutcome.coupon.code)}
                          aria-label={`Copiar cupom ${spinOutcome.coupon.code}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 border text-[11px] font-semibold transition-colors ${theme.outlineBtn}`}
                        >
                          {clipboardCode === spinOutcome.coupon.code ? (
                            <>
                              <Check className="w-3 h-3 text-[#0B63CE]" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <Ticket className="w-6 h-6 text-[#0EA5E9] shrink-0" aria-hidden="true" />
                  </div>

                  <button
                    type="button"
                    data-testid="wheel-apply-won-coupon-btn"
                    onClick={() => handleUseCoupon(spinOutcome.coupon.code)}
                    className="w-full h-11 bg-[#0B63CE] hover:bg-[#094FA6] text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-md"
                  >
                    {copiedCode === spinOutcome.coupon.code ||
                    appliedCouponCode === spinOutcome.coupon.code ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Cupom Aplicado na Sacola!</span>
                      </>
                    ) : (
                      <>
                        <Tag className="w-4 h-4" />
                        <span>Resgatar {spinOutcome.discountPercent}% Agora</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <div className="order-2 lg:order-5">
                {wallet.coins > 0 ? (
                  <button
                    type="button"
                    data-testid="wheel-spin-btn"
                    disabled={spinning}
                    onClick={() => void handleSpinClick()}
                    className="relative overflow-hidden w-full h-12 px-6 bg-gradient-to-r from-[#08182E] via-[#0B63CE] to-[#0EA5E9] hover:brightness-110 text-white border-2 border-[#7DD3FC]/70 text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all shadow-lg disabled:opacity-65"
                  >
                    {!spinning && (
                      <span
                        className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent wheel-cta-shimmer"
                        aria-hidden="true"
                      />
                    )}
                    <Coins className="w-5 h-5 text-[#BAE6FD] relative z-10" aria-hidden="true" />
                    <span className="relative z-10">
                      {spinning ? 'Surfando seu prêmio...' : 'GIRAR AGORA! (1 MOEDA)'}
                    </span>
                  </button>
                ) : (
                  <div
                    data-testid="wheel-no-coins-box"
                    className={`border p-3.5 sm:p-4 text-xs space-y-2 ${theme.mutedSurfaceBg} ${theme.border}`}
                  >
                    <p className={`font-bold text-sm ${theme.headingText}`}>
                      Suas moedas acabaram — ganhe mais comprando!
                    </p>
                    <p className={theme.bodyText}>
                      A cada R$ {WHEEL_COIN_PURCHASE_STEP},00 em compras confirmadas, você recebe +1 nova moeda automaticamente.
                    </p>
                    <button
                      type="button"
                      onClick={onClose}
                      className={`h-9 px-4 border text-xs font-semibold uppercase tracking-wide ${theme.outlineBtn}`}
                    >
                      Continuar Comprando
                    </button>
                  </div>
                )}
              </div>

              {wallet.history.length > 0 && (
                <div className={`order-6 pt-3 sm:pt-3.5 border-t ${theme.subtleBorder}`}>
                  <p className={`text-[11px] font-bold uppercase tracking-wider mb-2 ${theme.mutedText}`}>
                    Seus Prêmios Conquistados ({wallet.history.length})
                  </p>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                    {wallet.history.slice(0, 5).map((entry) => {
                      const isApplied = appliedCouponCode === entry.couponCode;
                      return (
                        <div
                          key={entry.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2 border text-xs ${theme.mutedSurfaceBg} ${theme.border}`}
                        >
                          <div className="min-w-0">
                            <span className={`font-mono-tabular font-bold ${theme.headingText}`}>
                              {entry.couponCode}
                            </span>
                            <span className={`ml-2 text-[11px] font-semibold ${theme.accentText}`}>
                              {entry.discountPercent}% OFF
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleUseCoupon(entry.couponCode)}
                            className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wide border transition-colors shrink-0 ${
                              isApplied
                                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                                : theme.outlineBtn
                            }`}
                          >
                            {isApplied ? 'Aplicado' : 'Usar'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className={`pt-3.5 border-t flex items-center gap-2 text-[11px] ${theme.subtleBorder} ${theme.mutedText}`}>
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Cupom válido imediatamente em qualquer produto da loja.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
