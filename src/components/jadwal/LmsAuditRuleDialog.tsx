'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Copy, Link2, RotateCcw, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import RuleJsonPanel from '@/components/jadwal/rules/RuleJsonPanel';
import type { JsonValue } from '@/components/jadwal/rules/JsonTreeEditor';
import RulePatternBuilder from '@/components/jadwal/rules/RulePatternBuilder';
import RuleTemplatePicker from '@/components/jadwal/rules/RuleTemplatePicker';
import {
  deleteLmsRule,
  importLmsRulesJson,
  inferLmsRules,
  saveLmsRule,
  type LmsAuditRuleDto,
  type LmsAuditTemplateDto,
  type LmsInferOutlierDto,
  type LmsTitleMatchSpec,
} from '@/lib/fetchers/lmsAuditFetcher';
import {
  formatRuleWindowSummary,
  getActivityShortLabel,
  minutesToTimeInput,
  MODUL_DAY_OPTIONS,
  RULE_PRESETS,
  timeInputToMinutes,
  type EditableRuleType,
} from '@/lib/lmsAuditRules';

interface LmsAuditRuleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  term: string;
  selectedMkId: string;
  selectedMkLabel: string;
  modul: number;
  extReady: boolean;
  effectiveRules: LmsAuditRuleDto[];
  templates: LmsAuditTemplateDto[];
  linkedTemplate: LmsAuditTemplateDto | null;
  sampleActivityTitles: string[];
  initialRuleType?: EditableRuleType;
  onSaved: () => Promise<void>;
}

function sourceBadgeLabel(source?: LmsAuditRuleDto['source']): { label: string; variant: 'default' | 'secondary' | 'outline' } {
  if (source === 'COURSE_OVERRIDE' || source === 'OVERRIDE') {
    return { label: 'Custom', variant: 'default' };
  }
  if (source === 'TEMPLATE') {
    return { label: 'Template', variant: 'outline' };
  }
  return { label: 'Default', variant: 'secondary' };
}

function defaultTitleMatchForType(type: EditableRuleType, pattern: string): LmsTitleMatchSpec {
  if (type === 'TP_QUIZ') {
    return {
      mode: 'keywords',
      keywords: ['Kuis Awal', 'Tes Awal', 'Preliminary Quiz', 'TP'],
      bilingualModul: true,
      requireGroup: true,
      requireGroupPrefix: false,
    };
  }
  if (type === 'JURNAL_QUIZ') {
    return {
      mode: 'keywords',
      keywords: ['Jurnal', 'Journal'],
      bilingualModul: true,
      requireGroup: true,
      requireGroupPrefix: true,
    };
  }
  if (type === 'TA_QUIZ') {
    return {
      mode: 'keywords',
      keywords: ['Tes Akhir', 'Final Test', 'Post-Test'],
      bilingualModul: true,
      requireGroup: true,
      requireGroupPrefix: true,
    };
  }
  if (type === 'PG_QUIZ') {
    return {
      mode: 'keywords',
      keywords: ['Pilihan Ganda', 'Tes Awal', 'Pre-Test'],
      bilingualModul: true,
      requireGroup: true,
      requireGroupPrefix: true,
    };
  }
  return { mode: 'regex', regex: pattern };
}

export default function LmsAuditRuleDialog({
  open,
  onOpenChange,
  term,
  selectedMkId,
  selectedMkLabel,
  modul,
  extReady,
  effectiveRules,
  templates,
  linkedTemplate,
  sampleActivityTitles,
  initialRuleType,
  onSaved,
}: LmsAuditRuleDialogProps) {
  const [activeTab, setActiveTab] = useState<'aturan' | 'json'>('aturan');
  const [ruleType, setRuleType] = useState<EditableRuleType>(initialRuleType ?? 'JURNAL_QUIZ');
  const [isActive, setIsActive] = useState(true);
  const [openOffset, setOpenOffset] = useState('10');
  const [duration, setDuration] = useState('100');
  const [openDay, setOpenDay] = useState('-3');
  const [openTime, setOpenTime] = useState('18:00');
  const [closeDay, setCloseDay] = useState('0');
  const [closeTime, setCloseTime] = useState('06:00');
  const [attempts, setAttempts] = useState('1');
  const [titlePattern, setTitlePattern] = useState(RULE_PRESETS.JURNAL_QUIZ.title_pattern);
  const [titleMatch, setTitleMatch] = useState<LmsTitleMatchSpec>(
    defaultTitleMatchForType('JURNAL_QUIZ', RULE_PRESETS.JURNAL_QUIZ.title_pattern),
  );
  const [timeLimitMinutes, setTimeLimitMinutes] = useState('');
  const [requirePassword, setRequirePassword] = useState(false);
  const [requireGroup, setRequireGroup] = useState(true);
  const [showPattern, setShowPattern] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const initialJsonArray = useMemo(
    () =>
      effectiveRules.map((rule) => {
        const clean = { ...rule } as Record<string, unknown>;
        delete clean.id;
        delete clean.id_mata_kuliah;
        delete clean.source;
        delete clean.template_key;
        delete clean.label;
        delete clean.shortLabel;
        return clean;
      }) as unknown as JsonValue,
    [effectiveRules],
  );
  const initialJsonText = useMemo(
    () => JSON.stringify({ rules: initialJsonArray }, null, 2),
    [initialJsonArray],
  );
  const [jsonTreeValue, setJsonTreeValue] = useState<JsonValue>(initialJsonArray);
  const [jsonRawDraft, setJsonRawDraft] = useState(initialJsonText);
  const [jsonParseError, setJsonParseError] = useState<string | null>(null);
  const [importingJson, setImportingJson] = useState(false);
  const [sectionUrl, setSectionUrl] = useState('');
  const [inferring, setInferring] = useState(false);
  const [inferOutliers, setInferOutliers] = useState<LmsInferOutlierDto[]>([]);

  const parseSectionIdFromUrl = (raw: string): number | null => {
    try {
      const u = new URL(raw.trim());
      if (u.protocol !== 'https:' || u.hostname !== 'lms.telkomuniversity.ac.id') return null;
      if (u.pathname !== '/course/section.php') return null;
      const id = Number(u.searchParams.get('id'));
      return Number.isInteger(id) && id > 0 ? id : null;
    } catch {
      return null;
    }
  };

  const requestSectionSnapshot = (sectionId: number) =>
    new Promise<{
      courseId: number;
      modul: number;
      groups: Record<string, string>;
      activities: Record<string, unknown>[];
    }>((resolve, reject) => {
      const requestId = `lms-sec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const timer = window.setTimeout(() => {
        window.removeEventListener('message', onMessage);
        reject(new Error('Ekstensi tidak merespons. Reload ekstensi di chrome://extensions lalu coba lagi.'));
      }, 45_000);

      const onMessage = (event: MessageEvent) => {
        if (event.source !== window || !event.data) return;
        if (event.data.type !== 'MANAS_LMS_SECTION_RESPONSE' || event.data.requestId !== requestId) return;
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        if (!event.data.ok) {
          reject(new Error(event.data.error || 'Gagal membaca section LMS.'));
          return;
        }
        resolve(event.data.snapshot);
      };

      window.addEventListener('message', onMessage);
      window.postMessage(
        { type: 'MANAS_LMS_SECTION_REQUEST', requestId, sectionId },
        window.location.origin,
      );
    });

  const handleInferFromSection = async () => {
    if (!extReady) {
      toast.error('Pasang dan reload ekstensi Chrome LMS Audit terlebih dahulu.');
      return;
    }
    const sectionId = parseSectionIdFromUrl(sectionUrl);
    if (!sectionId) {
      toast.error('Link harus berupa https://lms.telkomuniversity.ac.id/course/section.php?id=...');
      return;
    }
    setInferring(true);
    setInferOutliers([]);
    try {
      const snapshot = await requestSectionSnapshot(sectionId);
      const res = await inferLmsRules({
        term,
        modul: snapshot.modul,
        id_mata_kuliah: selectedMkId,
        groups: snapshot.groups,
        activities: snapshot.activities,
      });
      if (!res.ok || !res.data) {
        toast.error(res.error || 'Gagal menganalisis aturan dari section.');
        return;
      }
      const cleaned = res.data.rules.map(({ matchedCount: _mc, confidence: _cf, ...rest }) => rest);
      setJsonTreeValue(cleaned as unknown as JsonValue);
      setJsonRawDraft(JSON.stringify({ rules: cleaned }, null, 2));
      setJsonParseError(null);
      setInferOutliers(res.data.outliers);
      setActiveTab('json');
      toast.success(
        `Berhasil mengambil ${cleaned.length} aturan dari Modul ${snapshot.modul}. Periksa lalu klik Simpan aturan.`,
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengambil aturan dari section.');
    } finally {
      setInferring(false);
    }
  };

  useEffect(() => {
    setJsonTreeValue(initialJsonArray);
    setJsonRawDraft(initialJsonText);
    setJsonParseError(null);
  }, [initialJsonArray, initialJsonText]);

  useEffect(() => {
    setSectionUrl('');
    setInferOutliers([]);
  }, [selectedMkId, open]);

  const handleJsonTreeChange = (next: JsonValue) => {
    setJsonTreeValue(next);
    const wrapped = Array.isArray(next) ? { rules: next } : next;
    setJsonRawDraft(JSON.stringify(wrapped, null, 2));
    setJsonParseError(null);
  };

  const handleJsonRawChange = (text: string) => {
    setJsonRawDraft(text);
    try {
      const parsed = JSON.parse(text) as JsonValue;
      const unwrapped =
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        Array.isArray((parsed as Record<string, JsonValue>).rules)
          ? (parsed as Record<string, JsonValue>).rules
          : parsed;
      setJsonTreeValue(unwrapped);
      setJsonParseError(null);
    } catch {
      setJsonParseError('Format JSON belum valid');
    }
  };

  const handleJsonReset = () => {
    setJsonTreeValue(initialJsonArray);
    setJsonRawDraft(initialJsonText);
    setJsonParseError(null);
  };

  const handleJsonCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonRawDraft);
      toast.success('JSON disalin');
    } catch {
      toast.error('Gagal menyalin JSON');
    }
  };

  const handleJsonImport = async () => {
    if (!selectedMkId) return;
    let parsed: { rules?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>;
    try {
      parsed = JSON.parse(jsonRawDraft);
    } catch {
      toast.error('Format JSON tidak valid');
      return;
    }
    const rulesArray = Array.isArray(parsed) ? parsed : parsed?.rules;
    if (!Array.isArray(rulesArray) || rulesArray.length === 0) {
      toast.error('Daftar aturan tidak boleh kosong');
      return;
    }
    setImportingJson(true);
    try {
      const res = await importLmsRulesJson({
        id_mata_kuliah: selectedMkId,
        rules: rulesArray as Parameters<typeof importLmsRulesJson>[0]['rules'],
      });
      if (!res.ok) {
        toast.error(res.error || 'Gagal menyimpan aturan JSON');
        return;
      }
      toast.success(`${rulesArray.length} aturan disimpan`);
      await onSaved();
    } finally {
      setImportingJson(false);
    }
  };

  const loadFormForType = (nextType: EditableRuleType) => {
    setRuleType(nextType);
    const preset = RULE_PRESETS[nextType];
    const existing = effectiveRules.find((r) => r.activity_type === nextType);
    const nextPattern = existing?.title_pattern ?? preset.title_pattern;
    setIsActive(existing?.is_active !== false);
    setOpenOffset(String(existing?.open_offset_minutes ?? preset.open_offset_minutes));
    setDuration(String(existing?.duration_minutes ?? preset.duration_minutes ?? 60));
    setOpenDay(String(existing?.open_day_offset ?? preset.open_day_offset));
    setOpenTime(minutesToTimeInput(existing?.open_offset_minutes ?? preset.open_offset_minutes));
    setCloseDay(String(existing?.close_day_offset ?? preset.close_day_offset));
    setCloseTime(minutesToTimeInput(existing?.close_offset_minutes ?? preset.close_offset_minutes ?? 6 * 60));
    setAttempts(String(existing?.attempts_allowed ?? preset.attempts_allowed));
    setTitlePattern(nextPattern);
    setTitleMatch(existing?.title_match ?? defaultTitleMatchForType(nextType, nextPattern));
    setTimeLimitMinutes(existing?.time_limit_minutes ? String(existing.time_limit_minutes) : '');
    setRequirePassword(Boolean(existing?.require_password ?? preset.require_password));
    setRequireGroup(Boolean(existing?.require_group_restriction ?? preset.require_group_restriction));
  };

  useEffect(() => {
    if (open) {
      loadFormForType(initialRuleType ?? ruleType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialRuleType]);

  const handleSave = async () => {
    if (!selectedMkId) return;
    const preset = RULE_PRESETS[ruleType];
    const attemptsNum = Number(attempts);
    if (!Number.isFinite(attemptsNum) || attemptsNum < 1) {
      toast.error('Jumlah attempt minimal 1.');
      return;
    }

    const isDayTime = preset.anchor_ref === 'MODUL_MONDAY';
    const openMins = isDayTime ? timeInputToMinutes(openTime) : Number(openOffset);
    const durationNum = Number(duration);
    if (!isDayTime && (!Number.isFinite(openMins) || !Number.isFinite(durationNum) || durationNum <= 0)) {
      toast.error('Isi offset dan durasi yang valid.');
      return;
    }

    if (!titlePattern.trim()) {
      toast.error('Pola judul tidak boleh kosong.');
      return;
    }

    const timeLimitNum = timeLimitMinutes.trim() ? Number(timeLimitMinutes) : null;
    if (timeLimitNum !== null && (!Number.isFinite(timeLimitNum) || timeLimitNum <= 0)) {
      toast.error('Time limit harus angka positif.');
      return;
    }

    setSaving(true);
    try {
      const res = await saveLmsRule({
        id_mata_kuliah: selectedMkId,
        activity_type: ruleType,
        modname: preset.modname,
        scope: preset.scope,
        title_pattern: titlePattern.trim(),
        title_match: titleMatch,
        anchor_ref: preset.anchor_ref,
        open_day_offset: isDayTime ? Number(openDay) : 0,
        open_offset_minutes: openMins,
        close_day_offset: isDayTime ? Number(closeDay) : 0,
        close_offset_minutes: isDayTime ? timeInputToMinutes(closeTime) : null,
        duration_minutes: isDayTime ? null : durationNum,
        time_limit_minutes: timeLimitNum,
        attempts_allowed: attemptsNum,
        require_password: requirePassword,
        require_group_restriction: requireGroup,
        require_hidden_restriction: true,
        is_active: isActive,
      });
      if (!res.ok) {
        toast.error(res.error || 'Gagal menyimpan aturan.');
        return;
      }
      toast.success(`Aturan ${preset.shortLabel} disimpan.`);
      await onSaved();
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteOverride = async (rule: LmsAuditRuleDto) => {
    if (!rule.id) return;
    setDeletingId(rule.id);
    try {
      const res = await deleteLmsRule(rule.id);
      if (!res.ok) {
        toast.error(res.error || 'Gagal menghapus override.');
        return;
      }
      toast.success(`Override ${getActivityShortLabel(rule.activity_type)} dihapus.`);
      await onSaved();
    } finally {
      setDeletingId(null);
    }
  };

  const preset = RULE_PRESETS[ruleType];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[92dvh] w-[96vw] max-w-[96vw] flex-col gap-0 overflow-hidden p-0 sm:max-w-[96vw] lg:max-w-[1280px]">
        <DialogHeader className="min-w-0 shrink-0 border-b px-6 py-4 pr-12">
          <DialogTitle className="truncate text-lg font-medium">Aturan · {selectedMkLabel}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Sesuaikan aturan audit untuk mata kuliah ini
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'aturan' | 'json')}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 px-6 pt-4">
            <TabsList className="grid w-full max-w-[240px] grid-cols-2">
              <TabsTrigger value="aturan">Aturan</TabsTrigger>
              <TabsTrigger value="json">JSON</TabsTrigger>
            </TabsList>

            {activeTab === 'json' && (
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleJsonReset}>
                  <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
                  Reset
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => void handleJsonCopy()}>
                  <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
                  Salin
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={importingJson || Boolean(jsonParseError)}
                  onClick={() => void handleJsonImport()}
                >
                  <Save className="mr-2 h-4 w-4" aria-hidden="true" />
                  {importingJson ? 'Menyimpan...' : 'Simpan aturan'}
                </Button>
              </div>
            )}
          </div>

          <TabsContent value="aturan" className="mt-0 min-h-0 flex-1 overflow-y-auto px-6 py-6">
            <div className="mx-auto max-w-3xl space-y-8">
            {templates.length > 0 && (
              <RuleTemplatePicker
                selectedMkId={selectedMkId}
                templates={templates}
                linkedTemplate={linkedTemplate}
                onChanged={onSaved}
              />
            )}

            <div className="space-y-3">
              <Label className="text-sm font-medium">Aturan aktif</Label>
              <div className="space-y-2">
                {effectiveRules.map((r) => {
                  const badge = sourceBadgeLabel(r.source);
                  const canDelete = (r.source === 'COURSE_OVERRIDE' || r.source === 'OVERRIDE') && Boolean(r.id);
                  const isSelected = r.activity_type === ruleType;
                  return (
                    <div
                      key={r.activity_type}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 transition-colors ${
                        isSelected ? 'border-foreground/25 bg-muted/40' : 'bg-card'
                      }`}
                    >
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => {
                          if (r.activity_type in RULE_PRESETS) {
                            loadFormForType(r.activity_type as EditableRuleType);
                          }
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-foreground">
                            {getActivityShortLabel(r.activity_type)}
                          </span>
                          <Badge variant={badge.variant} className="text-xs font-normal">
                            {badge.label}
                          </Badge>
                          {r.is_active === false && (
                            <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
                              Nonaktif
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                          {formatRuleWindowSummary(r)} · {r.attempts_allowed ?? '-'} attempt
                        </p>
                      </button>
                      {canDelete && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                          aria-label={`Hapus override ${getActivityShortLabel(r.activity_type)}`}
                          disabled={deletingId === r.id}
                          onClick={() => void handleDeleteOverride(r)}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-2">
                  <Label htmlFor="rule-activity-type" className="text-sm font-medium">
                    Edit atau tambah aktivitas
                  </Label>
                  <Select value={ruleType} onValueChange={(v) => loadFormForType(v as EditableRuleType)}>
                    <SelectTrigger id="rule-activity-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(RULE_PRESETS) as EditableRuleType[]).map((key) => (
                        <SelectItem key={key} value={key}>
                          {RULE_PRESETS[key].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 pb-2">
                  <Switch
                    id="rule-is-active"
                    checked={isActive}
                    onCheckedChange={setIsActive}
                  />
                  <Label htmlFor="rule-is-active" className="text-sm font-normal">
                    Aktif
                  </Label>
                </div>
              </div>

            {preset.anchor_ref === 'MODUL_MONDAY' ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="rule-open-day">Hari Buka</Label>
                    <Select value={openDay} onValueChange={setOpenDay}>
                      <SelectTrigger id="rule-open-day">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MODUL_DAY_OPTIONS.map((d) => (
                          <SelectItem key={d.offset} value={String(d.offset)}>
                            {d.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rule-open-time">Jam Buka</Label>
                    <Input
                      id="rule-open-time"
                      type="time"
                      value={openTime}
                      onChange={(e) => setOpenTime(e.target.value)}
                      className="tabular-nums"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="rule-close-day">Hari Tutup</Label>
                    <Select value={closeDay} onValueChange={setCloseDay}>
                      <SelectTrigger id="rule-close-day">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {MODUL_DAY_OPTIONS.map((d) => (
                          <SelectItem key={d.offset} value={String(d.offset)}>
                            {d.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rule-close-time">Jam Tutup</Label>
                    <Input
                      id="rule-close-time"
                      type="time"
                      value={closeTime}
                      onChange={(e) => setCloseTime(e.target.value)}
                      className="tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="rule-attempts">Attempt</Label>
                    <Input
                      id="rule-attempts"
                      type="number"
                      min={1}
                      value={attempts}
                      onChange={(e) => setAttempts(e.target.value)}
                      className="tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="rule-open-offset">Mulai (+mnt)</Label>
                  <Input
                    id="rule-open-offset"
                    type="number"
                    value={openOffset}
                    onChange={(e) => setOpenOffset(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rule-duration">Durasi (mnt)</Label>
                  <Input
                    id="rule-duration"
                    type="number"
                    min={1}
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rule-attempts">Attempt</Label>
                  <Input
                    id="rule-attempts"
                    type="number"
                    min={1}
                    value={attempts}
                    onChange={(e) => setAttempts(e.target.value)}
                    className="tabular-nums"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch
                    id="rule-req-group"
                    checked={requireGroup}
                    onCheckedChange={setRequireGroup}
                  />
                  <Label htmlFor="rule-req-group" className="text-sm font-normal">
                    Wajib grup
                  </Label>
                </div>
                {preset.modname === 'quiz' && (
                  <div className="flex items-center gap-2">
                    <Switch
                      id="rule-req-password"
                      checked={requirePassword}
                      onCheckedChange={setRequirePassword}
                    />
                    <Label htmlFor="rule-req-password" className="text-sm font-normal">
                      Password
                    </Label>
                  </div>
                )}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-sm text-muted-foreground"
                onClick={() => setShowPattern((v) => !v)}
              >
                {showPattern ? 'Tutup pattern judul' : 'Ubah pattern judul'}
              </Button>
            </div>

            {showPattern && (
              <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
                {preset.modname === 'quiz' && (
                  <div className="space-y-2">
                    <Label htmlFor="rule-time-limit" className="text-sm font-medium">
                      Time limit quiz (menit, opsional)
                    </Label>
                    <Input
                      id="rule-time-limit"
                      type="number"
                      min={1}
                      placeholder="Kosongkan jika tidak dicek"
                      value={timeLimitMinutes}
                      onChange={(e) => setTimeLimitMinutes(e.target.value)}
                      className="text-sm tabular-nums"
                    />
                  </div>
                )}
                <RulePatternBuilder
                  value={titleMatch}
                  compiledPattern={titlePattern}
                  modul={modul}
                  sampleTitles={sampleActivityTitles}
                  onChange={(nextSpec, nextCompiled) => {
                    setTitleMatch(nextSpec);
                    setTitlePattern(nextCompiled);
                  }}
                />
              </div>
            )}

            <Button size="sm" className="w-full sm:w-auto" onClick={() => void handleSave()} disabled={saving}>
              {saving ? 'Menyimpan...' : `Simpan ${preset.shortLabel}`}
            </Button>
            </div>
            </div>
          </TabsContent>

          <TabsContent value="json" className="mt-0 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Link2
                  className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={sectionUrl}
                  onChange={(e) => setSectionUrl(e.target.value)}
                  placeholder="https://lms.telkomuniversity.ac.id/course/section.php?id=141976"
                  className="h-9 pl-8 text-sm"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0"
                disabled={inferring || !sectionUrl.trim()}
                onClick={() => void handleInferFromSection()}
              >
                {inferring ? 'Mengambil...' : 'Ambil dari section'}
              </Button>
            </div>

            {inferOutliers.length > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>
                  {inferOutliers.length} perbedaan ditemukan pada section sumber
                </AlertTitle>
                <AlertDescription className="text-xs">
                  Aturan memakai nilai terbanyak. Contoh outlier: {inferOutliers[0].name} ({inferOutliers[0].field}: {String(inferOutliers[0].actual)} vs {String(inferOutliers[0].expected)}).
                </AlertDescription>
              </Alert>
            )}

            <div className="min-h-0 flex-1">
              <RuleJsonPanel
                treeValue={jsonTreeValue}
                rawDraft={jsonRawDraft}
                parseError={jsonParseError}
                onTreeChange={handleJsonTreeChange}
                onRawChange={handleJsonRawChange}
              />
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
