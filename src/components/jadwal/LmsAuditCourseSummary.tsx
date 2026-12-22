'use client';

import { AlertTriangle, CheckCircle2, Info, Plus, XCircle } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { LmsAuditFindingDto, LmsAuditRuleDto } from '@/lib/fetchers/lmsAuditFetcher';
import {
  deriveStatusFromFindings,
  formatRuleWindowSummary,
  getActivityShortLabel,
  RULE_PRESETS,
  suggestRuleTypeFromActivityName,
  type CellAuditStatus,
  type EditableRuleType,
} from '@/lib/lmsAuditRules';

interface LmsAuditCourseSummaryProps {
  courseRules: LmsAuditRuleDto[];
  courseFindings: LmsAuditFindingDto[];
  hasRun: boolean;
  modulMonday: string | null;
  canManageRules: boolean;
  onInspectFindings: (title: string, findings: LmsAuditFindingDto[]) => void;
  onSuggestRule: (type: EditableRuleType) => void;
}

function StatusPill({ status }: { status: CellAuditStatus }) {
  if (status === 'OK') {
    return (
      <Badge variant="outline" className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400">
        <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
        Sesuai
      </Badge>
    );
  }
  if (status === 'ERROR') {
    return (
      <Badge variant="destructive">
        <XCircle className="mr-1 h-3 w-3" aria-hidden="true" />
        Error
      </Badge>
    );
  }
  if (status === 'MISSING') {
    return (
      <Badge variant="destructive">
        <XCircle className="mr-1 h-3 w-3" aria-hidden="true" />
        Tidak Ada
      </Badge>
    );
  }
  if (status === 'WARNING') {
    return (
      <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-400">
        <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
        Warning
      </Badge>
    );
  }
  return <Badge variant="secondary">Belum Dicek</Badge>;
}

export default function LmsAuditCourseSummary({
  courseRules,
  courseFindings,
  hasRun,
  modulMonday,
  canManageRules,
  onInspectFindings,
  onSuggestRule,
}: LmsAuditCourseSummaryProps) {
  const missingSection = courseFindings.find((f) => f.code === 'MISSING_SECTION');
  const extraFindings = courseFindings.filter((f) => f.code === 'UNEXPECTED_EXTRA_ACTIVITY');

  const detectedTypes = new Set<EditableRuleType>();
  for (const f of extraFindings) {
    const name = typeof f.actual?.name === 'string' ? f.actual.name : '';
    const modname = typeof f.actual?.modname === 'string' ? f.actual.modname : undefined;
    const suggested = suggestRuleTypeFromActivityName(name, modname);
    if (suggested) detectedTypes.add(suggested);
  }

  if (courseRules.length === 0 && !missingSection && extraFindings.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      {missingSection && (
        <Alert variant="destructive">
          <XCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Section modul belum ada di LMS</AlertTitle>
          <AlertDescription>{missingSection.message}</AlertDescription>
        </Alert>
      )}

      {courseRules.length > 0 && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {courseRules.map((rule) => {
            const ruleFindings = courseFindings.filter((f) => f.activity_type === rule.activity_type);
            const status = deriveStatusFromFindings(ruleFindings, hasRun);
            const windowText = formatRuleWindowSummary(rule, modulMonday);
            const title = getActivityShortLabel(rule.activity_type);

            return (
              <Card key={rule.activity_type} className="py-3 shadow-none">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 px-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {title} (Level Course)
                      </span>
                      <StatusPill status={status} />
                      {(rule.source === 'COURSE_OVERRIDE' || rule.source === 'OVERRIDE') && (
                        <Badge variant="outline" className="text-xs">
                          Custom
                        </Badge>
                      )}
                      {rule.source === 'TEMPLATE' && (
                        <Badge variant="outline" className="text-xs">
                          Template
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Target: {windowText} · maks {rule.attempts_allowed ?? '-'} attempt
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!hasRun}
                    onClick={() => onInspectFindings(`${title} (Level Course)`, ruleFindings)}
                  >
                    {ruleFindings.length > 0 ? `Lihat Temuan (${ruleFindings.length})` : 'Detail'}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {hasRun && extraFindings.length > 0 && (
        <Alert>
          <Info className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>
            {extraFindings.length} aktivitas di LMS belum memiliki aturan audit
          </AlertTitle>
          <AlertDescription className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Aktivitas ini ditemukan di section modul tetapi tidak ikut diaudit karena belum ada aturan aktif untuk mata kuliah ini.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {canManageRules &&
                [...detectedTypes].map((type) => (
                  <Button
                    key={type}
                    variant="outline"
                    size="sm"
                    onClick={() => onSuggestRule(type)}
                  >
                    <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Aktifkan {RULE_PRESETS[type].shortLabel}
                  </Button>
                ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onInspectFindings('Aktivitas Belum Diatur', extraFindings)}
              >
                Lihat Daftar
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
