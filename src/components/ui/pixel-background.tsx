'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

type Rgb = [number, number, number];

export interface PixelBackgroundProps extends React.ComponentProps<'div'> {
  colors?: string[];
  darkBackground?: string;
  lightBackground?: string;
  size?: number;
  gap?: number;
  angle?: number;
  speed?: number;
  levels?: number;
  shimmer?: number;
  interactive?: boolean;
  radius?: number;
  /** Optional image path (e.g. "/brand/logo-iflab.svg") rendered as static pixel art centered in the grid. */
  logoSrc?: string;
  /** Optional vertical crop ratio (0..1) from the top to exclude text below a logo mark. */
  logoCropHeightRatio?: number;
}

const DEFAULT_COLORS = ['#6366f1', '#3b82f6', '#0ea5e9'];
const FRAME_INTERVAL_MS = 1000 / 30;
const WHITE_RGB: Rgb = [255, 255, 255];
const DARK_LOGO_RGB: Rgb = [10, 22, 54];

function parseHex(hex: string): Rgb {
  const clean = hex.trim().replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [59, 130, 246];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function samplePalette(palette: Rgb[], t: number): Rgb {
  if (palette.length === 1) return palette[0];
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (palette.length - 1);
  const idx = Math.floor(scaled);
  const next = Math.min(palette.length - 1, idx + 1);
  return mixRgb(palette[idx], palette[next], scaled - idx);
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Samples a transparent image onto the LED tile grid, centered and cropped tightly.
 */
function sampleLogoToGrid(
  img: HTMLImageElement,
  cols: number,
  rows: number,
  cropHeightRatio = 1
): Map<string, Rgb> {
  const result = new Map<string, Rgb>();
  const natW = img.naturalWidth;
  const natH = Math.max(1, Math.floor(img.naturalHeight * Math.min(1, Math.max(0.1, cropHeightRatio))));
  if (natW <= 0 || natH <= 0 || cols < 8 || rows < 8) return result;

  // Crop transparent margins so centering matches the visible mark.
  const probe = document.createElement('canvas');
  probe.width = natW;
  probe.height = natH;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  if (!pctx) return result;
  pctx.drawImage(img, 0, 0);
  const raw = pctx.getImageData(0, 0, natW, natH).data;

  let minX = natW;
  let maxX = -1;
  let minY = natH;
  let maxY = -1;
  for (let y = 0; y < natH; y++) {
    for (let x = 0; x < natW; x++) {
      if (raw[(y * natW + x) * 4 + 3] > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return result;

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const aspect = cropW / cropH;

  // Fit comfortably inside the grid (~58% of width/height).
  const maxW = Math.floor(cols * 0.58);
  const maxH = Math.floor(rows * 0.58);
  let targetW = maxW;
  let targetH = Math.round(targetW / aspect);
  if (targetH > maxH) {
    targetH = maxH;
    targetW = Math.round(targetH * aspect);
  }
  if (targetW < 4 || targetH < 4) return result;

  const sampler = document.createElement('canvas');
  sampler.width = targetW;
  sampler.height = targetH;
  const sctx = sampler.getContext('2d', { willReadFrequently: true });
  if (!sctx) return result;
  sctx.imageSmoothingEnabled = true;
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(img, minX, minY, cropW, cropH, 0, 0, targetW, targetH);

  const pixels = sctx.getImageData(0, 0, targetW, targetH).data;
  const originC = Math.floor((cols - 1 - targetW) * 0.5);
  const originR = Math.floor((rows - 1 - targetH) * 0.5);

  for (let r = 0; r < targetH; r++) {
    for (let c = 0; c < targetW; c++) {
      const idx = (r * targetW + c) * 4;
      if (pixels[idx + 3] >= 96) {
        result.set(`${originC + c},${originR + r}`, [
          pixels[idx],
          pixels[idx + 1],
          pixels[idx + 2],
        ]);
      }
    }
  }

  return result;
}

export function PixelBackground({
  className,
  colors = DEFAULT_COLORS,
  darkBackground = '#020617',
  lightBackground = '#f1f5f9',
  size = 14,
  gap = 4,
  angle = 25,
  speed = 1,
  levels = 6,
  shimmer = 0.35,
  interactive = true,
  radius = 140,
  logoSrc,
  logoCropHeightRatio = 1,
  children,
  ...props
}: PixelBackgroundProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const palette = colors.map(parseHex);
    const rad = (angle * Math.PI) / 180;
    const dirX = Math.cos(rad);
    const dirY = Math.sin(rad);
    const step = Math.max(4, size + gap);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let isDark = document.documentElement.classList.contains('dark');
    let isVisible = true;
    let isPageVisible = !document.hidden;
    let rafId = 0;
    let lastDraw = 0;
    let elapsed = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let rippleX = 0;
    let rippleY = 0;
    let rippleAge = 99;
    let logoImg: HTMLImageElement | null = null;
    let logoGrid = new Map<string, Rgb>();
    let disposed = false;

    const rebuildLogo = () => {
      if (!logoImg || !logoImg.complete || logoImg.naturalWidth <= 0) {
        logoGrid = new Map();
        return;
      }
      logoGrid = sampleLogoToGrid(logoImg, cols, rows, logoCropHeightRatio);
    };

    const resize = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      if (width <= 0 || height <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(width / step) + 1;
      rows = Math.ceil(height / step) + 1;
      rebuildLogo();
      draw(elapsed);
    };

    const draw = (t: number) => {
      if (width <= 0 || height <= 0) return;

      const bgHex = isDark ? darkBackground : lightBackground;
      const bg = parseHex(bgHex);
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, width, height);

      const waveScale = 0.0042;
      const timeShift = t * 0.45 * speed;

      for (let r = 0; r < rows; r++) {
        const y = r * step;
        const cy = y + size * 0.5;

        for (let c = 0; c < cols; c++) {
          const x = c * step;

          // Static logo tiles are completely unaffected by wave, shimmer, hover, or ripple.
          const logoColor = logoGrid.get(`${c},${r}`);
          if (logoColor) {
            const tile = isDark ? DARK_LOGO_RGB : WHITE_RGB;
            ctx.fillStyle = `rgb(${tile[0]}, ${tile[1]}, ${tile[2]})`;
            ctx.fillRect(x, y, size, size);
            continue;
          }

          const cx = x + size * 0.5;

          const proj = (cx * dirX + cy * dirY) * waveScale;
          const perp = (-cx * dirY + cy * dirX) * waveScale;

          const w1 = Math.sin(proj * 1.4 - timeShift + Math.sin(perp * 1.1 + timeShift * 0.35));
          const w2 = Math.cos(perp * 0.9 + timeShift * 0.55 - proj * 0.5);
          let value = (w1 * 0.65 + w2 * 0.35) * 0.5 + 0.5;

          const cellSeed = hash2d(c, r);
          const twinkle =
            shimmer > 0
              ? (Math.sin(t * (1.2 + cellSeed * 1.8) + cellSeed * Math.PI * 2) * 0.5 + 0.5) *
                shimmer *
                0.22
              : 0;
          value = Math.max(0, Math.min(1, value + twinkle - shimmer * 0.08));

          if (levels > 1) {
            value = Math.round(value * (levels - 1)) / (levels - 1);
          }

          let boost = 0;
          if (interactive && !reducedMotion) {
            const dx = cx - pointerX;
            const dy = cy - pointerY;
            const distSq = dx * dx + dy * dy;
            if (distSq < radius * radius) {
              const dist = Math.sqrt(distSq);
              boost = Math.max(boost, (1 - dist / radius) * 0.55);
            }

            if (rippleAge < 1.8) {
              const rdx = cx - rippleX;
              const rdy = cy - rippleY;
              const rDist = Math.sqrt(rdx * rdx + rdy * rdy);
              const waveFront = rippleAge * 260;
              const ring = Math.exp(-Math.pow((rDist - waveFront) / 42, 2));
              boost = Math.max(boost, ring * (1 - rippleAge / 1.8) * 0.65);
            }
          }

          const finalLevel = Math.min(1, value + boost);
          const color = samplePalette(palette, Math.min(1, value * 0.85 + cellSeed * 0.15));
          const alpha = isDark ? 0.08 + finalLevel * 0.72 : 0.06 + finalLevel * 0.42;
          const blended = mixRgb(bg, color, alpha);

          ctx.fillStyle = `rgb(${blended[0]}, ${blended[1]}, ${blended[2]})`;
          ctx.fillRect(x, y, size, size);
        }
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!isVisible || !isPageVisible || reducedMotion) return;

      if (lastDraw === 0) lastDraw = now;
      const dt = now - lastDraw;

      if (dt >= FRAME_INTERVAL_MS) {
        const clampedDt = Math.min(dt, 100) / 1000;
        elapsed += clampedDt;
        rippleAge += clampedDt;
        lastDraw = now;
        draw(elapsed);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (reducedMotion || rafId || !isVisible || !isPageVisible) return;
      lastDraw = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      if (!rafId) return;
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = container.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      pointerY = e.clientY - rect.top;
    };

    const handlePointerLeave = () => {
      pointerX = -9999;
      pointerY = -9999;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('a, button, input, select, textarea')) return;
      const rect = container.getBoundingClientRect();
      rippleX = e.clientX - rect.left;
      rippleY = e.clientY - rect.top;
      rippleAge = 0;
    };

    const handleVisibility = () => {
      isPageVisible = !document.hidden;
      if (isPageVisible) startLoop();
      else stopLoop();
    };

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains('dark');
      draw(elapsed);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0 }
    );
    intersectionObserver.observe(container);

    if (interactive && !reducedMotion) {
      container.addEventListener('pointermove', handlePointerMove, { passive: true });
      container.addEventListener('pointerleave', handlePointerLeave);
      container.addEventListener('pointerdown', handlePointerDown);
    }
    document.addEventListener('visibilitychange', handleVisibility);

    if (logoSrc) {
      logoImg = new Image();
      logoImg.onload = () => {
        if (disposed) return;
        rebuildLogo();
        draw(elapsed);
      };
      logoImg.src = logoSrc;
    }

    resize();
    startLoop();

    return () => {
      disposed = true;
      stopLoop();
      themeObserver.disconnect();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      container.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [
    angle,
    colors,
    darkBackground,
    gap,
    interactive,
    levels,
    lightBackground,
    logoCropHeightRatio,
    logoSrc,
    radius,
    shimmer,
    size,
    speed,
  ]);

  return (
    <div
      ref={containerRef}
      data-slot="pixel-background"
      className={cn('relative overflow-hidden bg-slate-100 dark:bg-slate-950', className)}
      {...props}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />
      {children}
    </div>
  );
}
