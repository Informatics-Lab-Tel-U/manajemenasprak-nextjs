'use client';

import * as React from 'react';

const GRID_NEIGHBORS: Record<number, number[]> = {
  0: [1, 3],
  1: [0, 2, 4],
  2: [1, 5],
  3: [0, 4, 6],
  4: [1, 3, 5, 7],
  5: [2, 4, 8],
  6: [3, 7],
  7: [4, 6, 8],
  8: [5, 7],
};

export function AiPixelGrid({ active, pending }: { active: boolean; pending: boolean }) {
  const [snake, setSnake] = React.useState<[number, number, number]>([4, 3, 0]);

  React.useEffect(() => {
    if (!active) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const id = setInterval(() => {
      setSnake(([head, body1, body2]) => {
        const neighbors = GRID_NEIGHBORS[head];
        const free = neighbors.filter((n) => n !== body1 && n !== body2);
        const pool = free.length > 0 ? free : neighbors.filter((n) => n !== body1);
        const nextHead = pool[Math.floor(Math.random() * pool.length)];
        return [nextHead, head, body1];
      });
    }, 130);
    return () => clearInterval(id);
  }, [active]);

  const [head, body1, body2] = snake;

  return (
    <div className="grid grid-cols-[4px_4px_4px] grid-rows-[4px_4px_4px] gap-[2px]" aria-hidden="true">
      {Array.from({ length: 9 }).map((_, idx) => {
        let colorClass = 'bg-muted-foreground/30';
        if (active) {
          if (idx === head) colorClass = 'bg-emerald-500';
          else if (idx === body1) colorClass = 'bg-emerald-500/65';
          else if (idx === body2) colorClass = 'bg-emerald-500/30';
          else colorClass = 'bg-muted-foreground/20';
        } else if (pending) {
          colorClass = idx === 4 ? 'bg-amber-500' : 'bg-muted-foreground/25';
        }
        return (
          <span
            key={idx}
            className={`block h-1 w-1 transition-colors duration-100 ${colorClass}`}
          />
        );
      })}
    </div>
  );
}
