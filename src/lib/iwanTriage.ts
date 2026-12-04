export type IwanTriggerType = 'window_title' | 'enter_omnibox' | 'dns_etw' | 'legacy';
export type IwanTriageTier = 'high' | 'medium' | 'low';
export type IwanEvidenceLabelValue =
  | 'confirmed_violation'
  | 'detector_false_positive'
  | 'allowed_context'
  | 'needs_review';

export type TriageTabId = 'primary' | 'low_audit' | 'labeled';

export interface TriageEvidenceItem {
  id: string;
  detectedAt: string;
  triggerType?: IwanTriggerType | null;
  matchedPattern?: string | null;
  normalizedHost?: string | null;
  mlScore?: number | null;
  triageTier?: IwanTriageTier | null;
  modelVersion?: string | null;
  isAuditSample?: boolean | null;
  softArchivedAt?: string | null;
  label?: IwanEvidenceLabelValue | null;
  reasonCode?: string | null;
  labeledAt?: string | null;
}

export interface TriageMetrics {
  total: number;
  labeled: number;
  confirmedViolations: number;
  falsePositives: number;
  allowedContext: number;
  primaryCount: number;
  lowCount: number;
  labeledCount: number;
  labelCoverage: number;
  detectorFpr: number;
}

export const TRIGGER_TYPE_META: Record<IwanTriggerType, { label: string }> = {
  enter_omnibox: { label: 'Omnibox Enter' },
  window_title: { label: 'Judul Jendela' },
  dns_etw: { label: 'DNS ETW' },
  legacy: { label: 'Legacy' },
};

export const TRIAGE_TIER_META: Record<
  IwanTriageTier,
  { label: string; className: string; sortWeight: number }
> = {
  high: {
    label: 'Tinggi',
    className:
      'border-red-300 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-200',
    sortWeight: 3,
  },
  medium: {
    label: 'Sedang',
    className:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200',
    sortWeight: 2,
  },
  low: {
    label: 'Rendah',
    className:
      'border-slate-300 bg-slate-100 text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200',
    sortWeight: 1,
  },
};

export const EVIDENCE_LABEL_META: Record<
  IwanEvidenceLabelValue,
  { label: string; shortLabel: string; className: string }
> = {
  confirmed_violation: {
    label: 'Pelanggaran Dikonfirmasi',
    shortLabel: 'Pelanggaran',
    className:
      'border-red-300 bg-red-50 text-red-800 dark:border-red-800/70 dark:bg-red-950/60 dark:text-red-200',
  },
  detector_false_positive: {
    label: 'False Positive Detektor',
    shortLabel: 'False Positive',
    className:
      'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-200',
  },
  allowed_context: {
    label: 'Konteks Diizinkan',
    shortLabel: 'Diizinkan',
    className:
      'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-200',
  },
  needs_review: {
    label: 'Perlu Tinjauan Lanjut',
    shortLabel: 'Tinjau Ulang',
    className:
      'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200',
  },
};

function isReviewedEntry(item: TriageEvidenceItem): boolean {
  if (item.softArchivedAt) return true;
  return item.label === 'confirmed_violation' || item.label === 'detector_false_positive' || item.label === 'allowed_context';
}

export function isPrimaryQueueItem(item: TriageEvidenceItem): boolean {
  if (isReviewedEntry(item)) return false;
  const tier = item.triageTier ?? 'medium';
  if (tier === 'low') {
    return item.isAuditSample === true;
  }
  return true;
}

export function isLowQueueItem(item: TriageEvidenceItem): boolean {
  if (isReviewedEntry(item)) return false;
  return (item.triageTier ?? 'medium') === 'low' && item.isAuditSample !== true;
}

export function partitionEvidenceForTriage<T extends TriageEvidenceItem>(
  logs: readonly T[],
  activeTab: TriageTabId,
  mlTriageEnabled: boolean,
): T[] {
  if (!mlTriageEnabled) {
    return [...logs].sort(
      (a, b) => Date.parse(b.detectedAt || '') - Date.parse(a.detectedAt || ''),
    );
  }

  let filtered: T[];
  if (activeTab === 'primary') {
    filtered = logs.filter(isPrimaryQueueItem);
    return filtered.sort((a, b) => {
      const weightA = TRIAGE_TIER_META[a.triageTier ?? 'medium']?.sortWeight ?? 2;
      const weightB = TRIAGE_TIER_META[b.triageTier ?? 'medium']?.sortWeight ?? 2;
      if (weightA !== weightB) return weightB - weightA;
      return Date.parse(b.detectedAt || '') - Date.parse(a.detectedAt || '');
    });
  }

  if (activeTab === 'low_audit') {
    filtered = logs.filter(isLowQueueItem);
  } else {
    filtered = logs.filter(isReviewedEntry);
  }

  return filtered.sort(
    (a, b) => Date.parse(b.detectedAt || '') - Date.parse(a.detectedAt || ''),
  );
}

export function computeTriageMetrics(logs: readonly TriageEvidenceItem[]): TriageMetrics {
  const total = logs.length;
  let confirmedViolations = 0;
  let falsePositives = 0;
  let allowedContext = 0;
  let primaryCount = 0;
  let lowCount = 0;
  let labeledCount = 0;

  for (const item of logs) {
    if (item.label === 'confirmed_violation') confirmedViolations++;
    else if (item.label === 'detector_false_positive') falsePositives++;
    else if (item.label === 'allowed_context') allowedContext++;

    if (isReviewedEntry(item)) labeledCount++;
    else if (isPrimaryQueueItem(item)) primaryCount++;
    else if (isLowQueueItem(item)) lowCount++;
  }

  const labeled = confirmedViolations + falsePositives + allowedContext;
  const labelCoverage = total > 0 ? labeled / total : 0;
  const fprDenominator = confirmedViolations + falsePositives;
  const detectorFpr = fprDenominator > 0 ? falsePositives / fprDenominator : 0;

  return {
    total,
    labeled,
    confirmedViolations,
    falsePositives,
    allowedContext,
    primaryCount,
    lowCount,
    labeledCount,
    labelCoverage,
    detectorFpr,
  };
}
