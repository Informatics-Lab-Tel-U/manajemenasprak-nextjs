'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import type { EvidenceLogItem } from '@/hooks/useIwanEvidenceRealtime';
import type { Jadwal } from '@/types/database';
import type { ChartConfig } from '@/components/ui/chart';

export const MAX_JAGA_CODES = 6;
export const DASHBOARD_LAYOUT_STORAGE_KEY = 'manas:beranda-layout-v1';

export type EvidencePlacement = 'bottom' | 'left' | 'right';
export type BottomCardId = 'asprak' | 'evidence' | 'jadwal-dist';
export type DraggableCardId = 'jadwal' | BottomCardId;

export interface DashboardLayoutState {
  evidencePlacement: EvidencePlacement;
  bottomOrder: BottomCardId[];
}

export const DEFAULT_DASHBOARD_LAYOUT: DashboardLayoutState = {
  evidencePlacement: 'bottom',
  bottomOrder: ['asprak', 'evidence', 'jadwal-dist'],
};

export function normalizeLayoutState(raw: unknown): DashboardLayoutState {
  if (!raw || typeof raw !== 'object') return DEFAULT_DASHBOARD_LAYOUT;
  const obj = raw as Partial<DashboardLayoutState>;
  const placement: EvidencePlacement =
    obj.evidencePlacement === 'left' || obj.evidencePlacement === 'right' || obj.evidencePlacement === 'bottom'
      ? obj.evidencePlacement
      : 'bottom';
  const validIds: BottomCardId[] = ['asprak', 'evidence', 'jadwal-dist'];
  const seen = new Set<BottomCardId>();
  const order: BottomCardId[] = [];
  if (Array.isArray(obj.bottomOrder)) {
    for (const item of obj.bottomOrder) {
      if (validIds.includes(item as BottomCardId) && !seen.has(item as BottomCardId)) {
        seen.add(item as BottomCardId);
        order.push(item as BottomCardId);
      }
    }
  }
  for (const cardId of validIds) {
    if (!seen.has(cardId)) order.push(cardId);
  }
  return { evidencePlacement: placement, bottomOrder: order };
}

export const MONO_CHART_SHADES = [
  'var(--foreground)',
  'color-mix(in oklch, var(--foreground) 72%, var(--background))',
  'color-mix(in oklch, var(--foreground) 52%, var(--background))',
  'color-mix(in oklch, var(--foreground) 34%, var(--background))',
  'color-mix(in oklch, var(--foreground) 20%, var(--background))',
];

export function splitJagaRows<T>(tiles: T[]): T[][] {
  const cols = tiles.length <= 2 ? tiles.length : tiles.length <= 4 ? 2 : 3;
  const rows: T[][] = [];
  for (let i = 0; i < tiles.length; i += cols) rows.push(tiles.slice(i, i + cols));
  return rows;
}

export const chartConfigAsprak = {
  count: {
    label: 'Jumlah Asprak',
    color: 'var(--foreground)',
  },
} satisfies ChartConfig;

export function matchesScheduleQuery(jadwal: Jadwal, room: string, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const fields = [
    jadwal.kelas,
    jadwal.mata_kuliah?.nama_lengkap,
    jadwal.mata_kuliah?.praktikum?.nama,
    jadwal.dosen,
    jadwal.ruangan,
    room,
  ];
  return fields.some((field) => field?.toLowerCase().includes(normalizedQuery));
}

export function EvidenceListRow({
  item,
  isRecentInsert,
}: {
  item: EvidenceLogItem;
  isRecentInsert: boolean;
}) {
  const [expanded, setExpanded] = useState(!isRecentInsert);

  useEffect(() => {
    if (expanded) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setExpanded(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [expanded]);

  const detectedDate = item.detectedAt ? new Date(item.detectedAt) : null;
  const timeLabel =
    detectedDate && !Number.isNaN(detectedDate.getTime())
      ? format(detectedDate, 'dd MMM, HH:mm', { locale: id })
      : '-';

  return (
    <div
      style={{
        gridTemplateRows: expanded ? '1fr' : '0fr',
        opacity: expanded ? 1 : 0,
        transform: expanded ? 'translateY(0)' : 'translateY(-6px)',
        transition:
          'grid-template-rows 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease-out, transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className="grid overflow-hidden"
    >
      <div className="min-h-0 overflow-hidden">
        <Link
          prefetch={false}
          href="/iwan/evidence"
          style={{
            transition: 'border-color 2000ms ease-out, background-color 150ms ease-out',
          }}
          className={`flex min-h-14 items-center justify-between gap-3 rounded-lg border bg-transparent px-3.5 py-2.5 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            isRecentInsert ? 'border-red-500/80 dark:border-red-500/70' : 'border-border'
          }`}
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-medium text-foreground truncate">
              {item.roomName} - {item.deviceLabel} (Kursi {item.seatNumber})
            </p>
            <p className="text-xs text-muted-foreground truncate">{item.windowTitle}</p>
          </div>

          <div className="shrink-0 text-right">
            <span className="text-xs text-muted-foreground tabular-nums">{timeLabel}</span>
          </div>
        </Link>
      </div>
    </div>
  );
}
