import type {
  LmsActivityType,
  LmsAuditFindingDto,
  LmsAuditRuleDto,
} from '@/lib/fetchers/lmsAuditFetcher';

export type CellAuditStatus = 'OK' | 'ERROR' | 'WARNING' | 'MISSING' | 'PENDING';

export type RulePreset = {
  label: string;
  shortLabel: string;
  modname: 'quiz' | 'assign';
  scope: 'PER_CLASS' | 'PER_COURSE';
  anchor_ref: 'CLASS_START' | 'MODUL_MONDAY';
  title_pattern: string;
  open_day_offset: number;
  open_offset_minutes: number;
  close_day_offset: number;
  close_offset_minutes: number | null;
  duration_minutes: number | null;
  attempts_allowed: number;
  require_group_restriction: boolean;
  require_password: boolean;
};

export const RULE_PRESETS: Record<Exclude<LmsActivityType, 'COTS_INFO'>, RulePreset> = {
  TP_ASSIGN: {
    label: 'TP (Assignment)',
    shortLabel: 'TP',
    modname: 'assign',
    scope: 'PER_COURSE',
    anchor_ref: 'MODUL_MONDAY',
    title_pattern: '^TP\\s+MODUL\\s*{modul}\\b',
    open_day_offset: -3,
    open_offset_minutes: 18 * 60,
    close_day_offset: 0,
    close_offset_minutes: 6 * 60,
    duration_minutes: null,
    attempts_allowed: 1,
    require_group_restriction: false,
    require_password: false,
  },
  TP_QUIZ: {
    label: 'TP (Quiz / Kuis Awal)',
    shortLabel: 'TP Quiz',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'MODUL_MONDAY',
    title_pattern: '(?:Kuis Awal|Tes Awal|Preliminary Quiz|TP)\\b.*Modul[e]?\\s*{modul}\\b.*(?:^|\\s|\\[){group}(?:\\]|\\s|$)',
    open_day_offset: -2,
    open_offset_minutes: 0,
    close_day_offset: 0,
    close_offset_minutes: 6 * 60,
    duration_minutes: null,
    attempts_allowed: 2,
    require_group_restriction: true,
    require_password: false,
  },
  PG_QUIZ: {
    label: 'Pilihan Ganda / Tes Awal',
    shortLabel: 'PG / Awal',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'CLASS_START',
    title_pattern: '^\\[{group}\\]\\s*(?:Pilihan Ganda|Tes Awal|Pre[- ]?Test).*Modul[e]?\\s*{modul}\\b',
    open_day_offset: 0,
    open_offset_minutes: 10,
    close_day_offset: 0,
    close_offset_minutes: null,
    duration_minutes: 15,
    attempts_allowed: 1,
    require_group_restriction: true,
    require_password: true,
  },
  JURNAL_QUIZ: {
    label: 'Jurnal (Quiz)',
    shortLabel: 'Jurnal',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'CLASS_START',
    title_pattern: '^\\[{group}\\]\\s*(?:JURNAL\\s+MODUL\\s*{modul}|MODULE?\\s*{modul}\\s+JOURNAL|MODUL\\s*{modul}\\s+JURNAL)\\b',
    open_day_offset: 0,
    open_offset_minutes: 10,
    close_day_offset: 0,
    close_offset_minutes: null,
    duration_minutes: 100,
    attempts_allowed: 1,
    require_group_restriction: true,
    require_password: false,
  },
  TA_QUIZ: {
    label: 'Tes Akhir (Quiz)',
    shortLabel: 'Tes Akhir',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'CLASS_START',
    title_pattern: '^\\[{group}\\]\\s*(?:TES\\s+AKHIR|FINAL\\s+TEST|POST[- ]?TEST).*MODUL[E]?\\s*{modul}\\b',
    open_day_offset: 0,
    open_offset_minutes: 100,
    close_day_offset: 0,
    close_offset_minutes: null,
    duration_minutes: 10,
    attempts_allowed: 1,
    require_group_restriction: true,
    require_password: false,
  },
  COTS_QUIZ: {
    label: 'COTS (Quiz)',
    shortLabel: 'COTS',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'CLASS_START',
    title_pattern: '^\\[{group}\\]\\s*COTS.*MODUL\\s*{modul}\\b',
    open_day_offset: 0,
    open_offset_minutes: 0,
    close_day_offset: 0,
    close_offset_minutes: null,
    duration_minutes: 60,
    attempts_allowed: 1,
    require_group_restriction: true,
    require_password: true,
  },
};

export type EditableRuleType = keyof typeof RULE_PRESETS;

export const MODUL_DAY_OPTIONS = [
  { label: 'Jumat (H-3)', short: 'Jum', offset: -3 },
  { label: 'Sabtu (H-2)', short: 'Sab', offset: -2 },
  { label: 'Minggu (H-1)', short: 'Min', offset: -1 },
  { label: 'Senin (H+0)', short: 'Sen', offset: 0 },
  { label: 'Selasa (H+1)', short: 'Sel', offset: 1 },
];

export function getActivityShortLabel(type: string | null | undefined): string {
  if (!type) return 'Course';
  if (type in RULE_PRESETS) return RULE_PRESETS[type as EditableRuleType].shortLabel;
  if (type === 'COTS_INFO') return 'Info COTS';
  return type;
}

export function minutesToTimeInput(mins: number): string {
  const safe = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

export function timeInputToMinutes(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function formatDateShort(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}

function dayOffsetLabel(offset: number): string {
  const found = MODUL_DAY_OPTIONS.find((d) => d.offset === offset);
  if (found) return found.label.split(' ')[0];
  return `H${offset >= 0 ? `+${offset}` : offset}`;
}

export function formatRuleWindowSummary(rule: LmsAuditRuleDto, modulMonday?: string | null): string {
  if (rule.anchor_ref === 'MODUL_MONDAY') {
    const openTime = minutesToTimeInput(rule.open_offset_minutes);
    const closeTime = minutesToTimeInput(rule.close_offset_minutes ?? 6 * 60);
    if (modulMonday) {
      return `${formatDateShort(addDays(modulMonday, rule.open_day_offset))} ${openTime} - ${formatDateShort(addDays(modulMonday, rule.close_day_offset))} ${closeTime}`;
    }
    return `${dayOffsetLabel(rule.open_day_offset)} ${openTime} - ${dayOffsetLabel(rule.close_day_offset)} ${closeTime}`;
  }
  const start = rule.open_offset_minutes;
  const end = rule.duration_minutes ? start + rule.duration_minutes : start;
  return `+${start} s.d. +${end} mnt`;
}

export function deriveStatusFromFindings(
  findings: LmsAuditFindingDto[],
  hasRun: boolean,
): CellAuditStatus {
  if (!hasRun) return 'PENDING';
  if (findings.some((f) => f.code === 'MISSING_ACTIVITY')) return 'MISSING';
  if (findings.some((f) => f.severity === 'ERROR')) return 'ERROR';
  if (findings.some((f) => f.severity === 'WARNING')) return 'WARNING';
  return 'OK';
}

export function suggestRuleTypeFromActivityName(
  name: string,
  modname?: string,
): EditableRuleType | null {
  const upper = name.toUpperCase();
  if (/TES\s+AKHIR|FINAL\s+TEST|POST[- ]?TEST/.test(upper)) return 'TA_QUIZ';
  if (/TES\s+AWAL|PRE[- ]?TEST|PILIHAN\s+GANDA|\bPG\b/.test(upper)) return 'PG_QUIZ';
  if (/KUIS\s+AWAL|PRELIMINARY\s+QUIZ|\bTP\b/.test(upper)) {
    return modname === 'assign' ? 'TP_ASSIGN' : 'TP_QUIZ';
  }
  if (/COTS/.test(upper)) return 'COTS_QUIZ';
  return null;
}

export function isSuggestedRuleType(value: string): value is EditableRuleType {
  return value in RULE_PRESETS;
}
