'use client';

import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { LmsAuditFindingDto } from '@/lib/fetchers/lmsAuditFetcher';
import { getActivityShortLabel } from '@/lib/lmsAuditRules';

interface LmsAuditDetailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  findings: LmsAuditFindingDto[];
}

function formatDiffValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-';
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return JSON.stringify(value);
}

function renderKeyValues(record: Record<string, unknown> | null) {
  if (!record) return null;
  const entries = Object.entries(record);
  if (entries.length === 0) return null;
  return (
    <dl className="space-y-0.5 text-xs tabular-nums">
      {entries.map(([key, val]) => (
        <div key={key} className="flex flex-wrap gap-x-1.5">
          <dt className="text-muted-foreground">{key}:</dt>
          <dd className="break-all font-medium text-foreground">{formatDiffValue(val)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function LmsAuditDetailDialog({
  open,
  onOpenChange,
  title,
  subtitle,
  findings,
}: LmsAuditDetailDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px] max-h-[82vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {subtitle && <DialogDescription className="tabular-nums">{subtitle}</DialogDescription>}
        </DialogHeader>

        {findings.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">
            Tidak ada temuan. Jadwal buka/tutup, grup, dan attempt sudah sesuai aturan aktif.
          </p>
        ) : (
          <div className="space-y-2.5 py-2">
            {findings.map((f, idx) => (
              <div
                key={f.id ?? `${f.code}-${idx}`}
                className="space-y-2 rounded-md border bg-muted/30 p-3"
              >
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Badge variant={f.severity === 'ERROR' ? 'destructive' : f.severity === 'WARNING' ? 'outline' : 'secondary'}>
                    {f.severity}
                  </Badge>
                  {f.activity_type && (
                    <Badge variant="outline">{getActivityShortLabel(f.activity_type)}</Badge>
                  )}
                  <span className="font-mono text-muted-foreground">{f.code}</span>
                  {f.cmid && (
                    <span className="font-mono text-muted-foreground tabular-nums">
                      cmid {f.cmid}
                    </span>
                  )}
                </div>

                <p className="text-sm text-foreground">{f.message}</p>

                {(f.expected || f.actual) && (
                  <div className="grid grid-cols-1 gap-2 border-t pt-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-muted-foreground">Diharapkan</p>
                      {renderKeyValues(f.expected) ?? <p className="text-xs text-muted-foreground">-</p>}
                    </div>
                    <div className="space-y-1">
                      <p className="text-[11px] font-medium text-muted-foreground">Aktual LMS</p>
                      {renderKeyValues(f.actual) ?? <p className="text-xs text-muted-foreground">-</p>}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
