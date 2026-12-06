'use client';

import { useEffect } from 'react';
import { MANAS_BIRTH_DATE } from '@/constants';

const CONFETTI_DURATION_MS = 3000;
const STARTUP_DELAY_MS = 250;
// Cap particle emission to ~60fps so 120Hz/144Hz displays do not double worker IPC and particle load.
const EMIT_INTERVAL_MS = 16;
const CONFETTI_COLORS = ['#a786ff', '#fd8bbc', '#eca184', '#f8deb1'];

const BASE_CANNON_OPTIONS = {
  particleCount: 2,
  spread: 55,
  startVelocity: 60,
  colors: CONFETTI_COLORS,
  disableForReducedMotion: true,
} as const;

function isManasBirthday(date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;
  return month === MANAS_BIRTH_DATE.month && day === MANAS_BIRTH_DATE.day;
}

/**
 * Triggers side-cannon confetti on page load/refresh when today (WIB) is MANAS birthday (January 27).
 */
export function BirthdayConfetti() {
  useEffect(() => {
    if (!isManasBirthday()) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let rafId = 0;
    let resetConfetti: (() => void) | null = null;

    // Defer past initial hydration and dashboard queries to avoid startup main-thread contention.
    const startTimer = window.setTimeout(() => {
      void import('canvas-confetti').then(({ default: confetti }) => {
        if (cancelled) return;
        resetConfetti = () => confetti.reset();

        const start = performance.now();
        const end = start + CONFETTI_DURATION_MS;
        let lastEmit = start - EMIT_INTERVAL_MS;

        const frame = (now: number) => {
          if (cancelled || now > end) return;

          if (now - lastEmit >= EMIT_INTERVAL_MS) {
            lastEmit = now;
            confetti({ ...BASE_CANNON_OPTIONS, angle: 60, origin: { x: 0, y: 0.5 } });
            confetti({ ...BASE_CANNON_OPTIONS, angle: 120, origin: { x: 1, y: 0.5 } });
          }

          rafId = requestAnimationFrame(frame);
        };

        rafId = requestAnimationFrame(frame);
      });
    }, STARTUP_DELAY_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (rafId) cancelAnimationFrame(rafId);
      resetConfetti?.();
    };
  }, []);

  return null;
}
