'use client';

import React from 'react';
import Link from 'next/link';
import { Cell, Label, Pie, PieChart } from 'recharts';
import { GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { chartConfigAsprak, type DraggableCardId } from './helpers';

export interface AsprakChartDatum {
  name: string;
  label: string;
  count: number;
  fill: string;
}

interface AsprakAngkatanCardProps {
  cardRef: React.RefObject<HTMLDivElement | null>;
  loading: boolean;
  error: boolean;
  dataAsprak: AsprakChartDatum[];
  totalAsprak: number;
  isEditingLayout: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  dropProps: Pick<React.HTMLAttributes<HTMLDivElement>, 'onDragOver' | 'onDragLeave' | 'onDrop'>;
  onStartDrag: (
    e: React.DragEvent,
    cardId: DraggableCardId,
    element: HTMLDivElement | null
  ) => void;
  onEndDrag: () => void;
}

export function AsprakAngkatanCard({
  cardRef,
  loading,
  error,
  dataAsprak,
  totalAsprak,
  isEditingLayout,
  isDragging,
  isDropTarget,
  dropProps,
  onStartDrag,
  onEndDrag,
}: AsprakAngkatanCardProps) {
  return (
    <Card
      ref={cardRef}
      aria-busy={loading || undefined}
      {...dropProps}
      className={`flex flex-col bg-transparent border shadow-none py-5 gap-4 transition-colors ${
        isDragging
          ? 'opacity-60 border-foreground/40'
          : isDropTarget
            ? 'border-foreground/50 bg-accent/20'
            : 'border-border'
      }`}
    >
      <CardHeader className="flex flex-row items-start justify-between gap-2 px-5">
        <div className="flex items-start gap-2 min-w-0">
          {isEditingLayout && (
            <button
              type="button"
              draggable
              onDragStart={(e) => onStartDrag(e, 'asprak', cardRef.current)}
              onDragEnd={onEndDrag}
              title="Geser posisi kartu Asprak per Angkatan"
              aria-label="Geser posisi kartu Asprak per Angkatan"
              className="mt-0.5 inline-flex size-6 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <GripVertical className="size-4" aria-hidden="true" />
            </button>
          )}
          <div className="min-w-0 space-y-1">
            <CardTitle className="text-base font-semibold">Asprak per Angkatan</CardTitle>
            <CardDescription className="text-xs">
              Komposisi asisten aktif berdasarkan angkatan
            </CardDescription>
          </div>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="min-h-11 sm:min-h-8 shrink-0 bg-transparent border-border hover:bg-accent/50"
        >
          <Link prefetch={false} href="/asprak">
            Detail
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-4 px-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-5 py-4">
            <Skeleton className="size-44 rounded-full" />
            <span className="sr-only">Memuat data asprak per angkatan</span>
            <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <Skeleton key={idx} className="h-10 w-full" />
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-border p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Gagal memuat komposisi asprak. Muat ulang halaman untuk mencoba lagi.
            </p>
          </div>
        ) : dataAsprak.length === 0 || totalAsprak === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border p-6 text-center">
            <p className="text-sm text-muted-foreground">
              Belum ada data asprak pada term ini.
            </p>
            <Button asChild variant="outline" size="sm" className="min-h-11 sm:min-h-8 bg-transparent">
              <Link prefetch={false} href="/asprak">
                Kelola Asprak
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="mx-auto flex w-full max-w-[240px] items-center justify-center">
              <ChartContainer
                config={chartConfigAsprak}
                className="mx-auto aspect-square max-h-[210px] w-full"
              >
                <PieChart>
                  <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
                  <Pie
                    data={dataAsprak}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={58}
                    outerRadius={84}
                    minAngle={5}
                    paddingAngle={2}
                    cornerRadius={4}
                    strokeWidth={0}
                    isAnimationActive={false}
                  >
                    {dataAsprak.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                    <Label
                      content={({ viewBox }) => {
                        if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                          return (
                            <text
                              x={viewBox.cx}
                              y={viewBox.cy}
                              textAnchor="middle"
                              dominantBaseline="middle"
                            >
                              <tspan
                                x={viewBox.cx}
                                y={viewBox.cy}
                                className="fill-foreground text-2xl font-bold tabular-nums"
                              >
                                {totalAsprak}
                              </tspan>
                              <tspan
                                x={viewBox.cx}
                                y={(viewBox.cy || 0) + 20}
                                className="fill-muted-foreground text-xs"
                              >
                                Asprak
                              </tspan>
                            </text>
                          );
                        }
                        return null;
                      }}
                    />
                  </Pie>
                </PieChart>
              </ChartContainer>
            </div>

            <div className="grid max-h-32 grid-cols-2 gap-x-3 gap-y-2.5 overflow-y-auto sm:grid-cols-[repeat(auto-fit,minmax(88px,1fr))]">
              {dataAsprak.map((item) => (
                <div key={item.name} className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="size-2 rounded-full shrink-0 border border-border/50"
                      style={{ backgroundColor: item.fill }}
                      aria-hidden="true"
                    />
                    <span className="text-xs text-muted-foreground truncate">
                      Angkatan {item.name}
                    </span>
                  </div>
                  <p className="text-sm font-semibold tabular-nums text-foreground pl-3.5">
                    {item.count}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
