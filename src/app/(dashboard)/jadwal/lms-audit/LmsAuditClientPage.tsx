'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Play, RefreshCw, Search, Settings2 } from 'lucide-react';
import { toast } from 'sonner';

import { useTermStore } from '@/store/useTermStore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import LmsAuditTable, { type LmsAuditTableRow } from '@/components/jadwal/LmsAuditTable';
import { getNavBadge } from '@/config/navigation';
import { NavBadgePill } from '@/components/layout/NavBadgePill';
import { fetchJadwalByTerm, fetchJadwalPenggantiByTerm } from '@/lib/fetchers/jadwalFetcher';
import { fetchModulSchedule, type ModulScheduleEntryDto } from '@/lib/fetchers/modulScheduleFetcher';
import {
  fetchAndCheckLmsAudit,
  fetchLmsAuditRuns,
  fetchLmsMappings,
  fetchLmsRules,
  fetchLmsRunDetail,
  runLmsAuditCheck,
  saveLmsMapping,
  saveLmsRule,
  type LmsAuditFindingDto,
  type LmsAuditRuleDto,
  type LmsAuditRunDto,
  type LmsCourseMappingDto,
} from '@/lib/fetchers/lmsAuditFetcher';
import { determineActiveModul } from '@/utils/jagaUtils';
import type { Jadwal } from '@/types/database';

const DAY_OFFSET: Record<string, number> = {
  SENIN: 0,
  SELASA: 1,
  RABU: 2,
  KAMIS: 3,
  JUMAT: 4,
  SABTU: 5,
  MINGGU: 6,
};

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

function addMinutesToTime(jam: string, offsetMinutes: number): string {
  const [h, m] = jam.trim().split(':').map(Number);
  const total = ((h || 0) * 60 + (m || 0) + offsetMinutes) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function formatShortTime(jam?: string | null): string {
  if (!jam) return '-';
  const parts = jam.trim().split(':');
  return parts.length >= 2 ? `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}` : jam;
}

function normalizeKelasName(kelas: string): string {
  return kelas.trim().replace(/\s*\(\d+\)\s*$/, '').trim();
}

type ClassScheduleAuditRow = LmsAuditTableRow;

const RULE_DEFAULTS: Record<
  'JURNAL_QUIZ' | 'TA_QUIZ' | 'PG_QUIZ' | 'TP_QUIZ' | 'TP_ASSIGN',
  {
    label: string;
    modname: 'quiz' | 'assign';
    scope: 'PER_CLASS' | 'PER_COURSE';
    anchor_ref: 'CLASS_START' | 'MODUL_MONDAY';
    title_pattern: string;
    open_day_offset: number;
    open_offset_minutes: number;
    duration_minutes: number;
    attempts_allowed: number;
    require_group_restriction: boolean;
  }
> = {
  JURNAL_QUIZ: {
    label: 'Jurnal (Quiz)',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'CLASS_START',
    title_pattern: '^\\[{group}\\]\\s*JURNAL\\s+MODUL\\s*{modul}\\b',
    open_day_offset: 0,
    open_offset_minutes: 10,
    duration_minutes: 100,
    attempts_allowed: 1,
    require_group_restriction: true,
  },
  TA_QUIZ: {
    label: 'Tes Akhir (Quiz)',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'CLASS_START',
    title_pattern: '^\\[{group}\\]\\s*TES\\s+AKHIR.*MODUL\\s*{modul}\\b',
    open_day_offset: 0,
    open_offset_minutes: 100,
    duration_minutes: 10,
    attempts_allowed: 1,
    require_group_restriction: true,
  },
  PG_QUIZ: {
    label: 'Pilihan Ganda (Quiz)',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'CLASS_START',
    title_pattern: '^\\[{group}\\]\\s*Pilihan Ganda.*Modul\\s*{modul}\\b',
    open_day_offset: 0,
    open_offset_minutes: 10,
    duration_minutes: 15,
    attempts_allowed: 1,
    require_group_restriction: true,
  },
  TP_QUIZ: {
    label: 'TP (Quiz / Kuis Awal)',
    modname: 'quiz',
    scope: 'PER_CLASS',
    anchor_ref: 'MODUL_MONDAY',
    title_pattern: '(Kuis Awal|TP).*Modul\\s*{modul}.*{group}',
    open_day_offset: -2,
    open_offset_minutes: 0,
    duration_minutes: 54 * 60,
    attempts_allowed: 2,
    require_group_restriction: true,
  },
  TP_ASSIGN: {
    label: 'TP (Assignment)',
    modname: 'assign',
    scope: 'PER_COURSE',
    anchor_ref: 'MODUL_MONDAY',
    title_pattern: '^TP\\s+MODUL\\s*{modul}\\b',
    open_day_offset: -3,
    open_offset_minutes: 18 * 60,
    duration_minutes: 60 * 60,
    attempts_allowed: 1,
    require_group_restriction: false,
  },
};

type CustomRuleType = keyof typeof RULE_DEFAULTS;

const MODUL_DAY_OPTIONS = [
  { label: 'Jumat (H-3)', offset: -3 },
  { label: 'Sabtu (H-2)', offset: -2 },
  { label: 'Minggu (H-1)', offset: -1 },
  { label: 'Senin (H+0)', offset: 0 },
  { label: 'Selasa (H+1)', offset: 1 },
];

function minutesToTimeInput(mins: number): string {
  const safe = ((mins % 1440) + 1440) % 1440;
  return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
}

function timeInputToMinutes(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export default function LmsAuditClientPage() {
  const { activeTerm } = useTermStore();
  const term = activeTerm || '';

  const [jadwalList, setJadwalList] = useState<Jadwal[]>([]);
  const [penggantiList, setPenggantiList] = useState<any[]>([]);
  const [modulSchedule, setModulSchedule] = useState<ModulScheduleEntryDto[]>([]);
  const [mappings, setMappings] = useState<LmsCourseMappingDto[]>([]);
  const [runs, setRuns] = useState<LmsAuditRunDto[]>([]);
  const [rules, setRules] = useState<LmsAuditRuleDto[]>([]);
  const [latestFindings, setLatestFindings] = useState<LmsAuditFindingDto[]>([]);

  const [selectedMkId, setSelectedMkId] = useState<string>('');
  const [selectedModul, setSelectedModul] = useState<string>('1');
  const [searchQuery, setSearchQuery] = useState('');
  const [courseIdOverride, setCourseIdOverride] = useState('');
  const [moodleSession, setMoodleSession] = useState('');

  const [loading, setLoading] = useState(true);
  const [auditing, setAuditing] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [savingRule, setSavingRule] = useState(false);
  const [ruleType, setRuleType] = useState<CustomRuleType>('JURNAL_QUIZ');
  const [ruleOpenOffset, setRuleOpenOffset] = useState('10');
  const [ruleDuration, setRuleDuration] = useState('90');
  const [ruleOpenDay, setRuleOpenDay] = useState('-3');
  const [ruleOpenTime, setRuleOpenTime] = useState('18:00');
  const [ruleCloseDay, setRuleCloseDay] = useState('0');
  const [ruleCloseTime, setRuleCloseTime] = useState('06:00');
  const [ruleAttempts, setRuleAttempts] = useState('1');
  const [extReady, setExtReady] = useState(false);
  const [detailRow, setDetailRow] = useState<ClassScheduleAuditRow | null>(null);

  useEffect(() => {
    const detect = () => {
      if (document.documentElement.dataset.manasLmsExt === '1') {
        setExtReady(true);
      }
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source === window && event.data?.type === 'MANAS_LMS_EXT_READY') {
        setExtReady(true);
      }
    };
    window.addEventListener('message', onMessage);
    detect();
    window.postMessage({ type: 'MANAS_LMS_EXT_PING' }, window.location.origin);
    const timer = window.setTimeout(() => {
      detect();
      window.postMessage({ type: 'MANAS_LMS_EXT_PING' }, window.location.origin);
    }, 500);
    const handleSelectRuleType = (next: CustomRuleType) => {
    setRuleType(next);
    const preset = RULE_DEFAULTS[next];
    const existing = rules.find((r) => r.activity_type === next);
    setRuleOpenOffset(String(existing?.open_offset_minutes ?? preset.open_offset_minutes));
    setRuleDuration(String(existing?.duration_minutes ?? preset.duration_minutes));
    setRuleOpenDay(String(existing?.open_day_offset ?? preset.open_day_offset));
    setRuleOpenTime(minutesToTimeInput(existing?.open_offset_minutes ?? preset.open_offset_minutes));
    setRuleCloseDay(String(existing?.close_day_offset ?? 0));
    setRuleCloseTime(minutesToTimeInput(existing?.close_offset_minutes ?? 6 * 60));
    setRuleAttempts(String(existing?.attempts_allowed ?? preset.attempts_allowed));
  };

  const handleSaveRule = async () => {
    if (!selectedMkId) return;
    const preset = RULE_DEFAULTS[ruleType];
    const attempts = Number(ruleAttempts);
    if (!Number.isFinite(attempts) || attempts < 1) {
      toast.error('Jumlah attempt minimal 1.');
      return;
    }

    const isDayTime = preset.anchor_ref === 'MODUL_MONDAY';
    const openOffset = isDayTime ? timeInputToMinutes(ruleOpenTime) : Number(ruleOpenOffset);
    const duration = Number(ruleDuration);
    if (!isDayTime && (!Number.isFinite(openOffset) || !Number.isFinite(duration) || duration <= 0)) {
      toast.error('Isi angka offset dan durasi yang valid.');
      return;
    }

    setSavingRule(true);
    try {
      const res = await saveLmsRule({
        id_mata_kuliah: selectedMkId,
        activity_type: ruleType,
        modname: preset.modname,
        scope: preset.scope,
        title_pattern: preset.title_pattern,
        anchor_ref: preset.anchor_ref,
        open_day_offset: isDayTime ? Number(ruleOpenDay) : 0,
        open_offset_minutes: openOffset,
        close_day_offset: isDayTime ? Number(ruleCloseDay) : 0,
        close_offset_minutes: isDayTime ? timeInputToMinutes(ruleCloseTime) : null,
        duration_minutes: isDayTime ? null : duration,
        attempts_allowed: attempts,
        require_group_restriction: preset.require_group_restriction,
        require_hidden_restriction: true,
      });
      if (!res.ok) {
        toast.error(res.error || 'Gagal menyimpan aturan khusus.');
        return;
      }
      toast.success(`Aturan ${preset.label} disimpan.`);
      await loadAuditRuns();
      setRulesOpen(false);
    } finally {
      setSavingRule(false);
    }
  };

  return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(timer);
    };
  }, [dialogOpen]);

  const loadTermData = useCallback(async () => {
    if (!term) return;
    setLoading(true);
    try {
      const [jadwalRes, pgRes, modulRes, mapRes] = await Promise.all([
        fetchJadwalByTerm(term),
        fetchJadwalPenggantiByTerm(term),
        fetchModulSchedule(term),
        fetchLmsMappings(term),
      ]);

      const nextJadwal = jadwalRes.ok && jadwalRes.data ? jadwalRes.data : [];
      setJadwalList(nextJadwal);
      setPenggantiList(pgRes.ok && pgRes.data ? pgRes.data : []);
      if (mapRes.ok && mapRes.data) setMappings(mapRes.data);

      if (modulRes.ok && modulRes.data) {
        setModulSchedule(modulRes.data);
        const active = determineActiveModul(modulRes.data);
        setSelectedModul(String(active));
      }

      if (nextJadwal.length > 0) {
        setSelectedMkId((prev) =>
          prev && nextJadwal.some((j) => j.id_mk === prev) ? prev : nextJadwal[0].id_mk,
        );
      } else {
        setSelectedMkId('');
      }
    } finally {
      setLoading(false);
    }
  }, [term]);

  useEffect(() => {
    void loadTermData();
  }, [loadTermData]);

  const loadAuditRuns = useCallback(async () => {
    if (!term || !selectedMkId) {
      setRuns([]);
      setRules([]);
      setLatestFindings([]);
      return;
    }
    const [res, rulesRes] = await Promise.all([
      fetchLmsAuditRuns({
        term,
        modul: Number(selectedModul) || undefined,
        id_mata_kuliah: selectedMkId,
      }),
      fetchLmsRules(selectedMkId),
    ]);
    if (rulesRes.ok && rulesRes.data) {
      setRules(rulesRes.data);
    }
    if (!res.ok || !res.data || res.data.length === 0) {
      setRuns([]);
      setLatestFindings([]);
      return;
    }
    setRuns(res.data);
    const detail = await fetchLmsRunDetail(res.data[0].id);
    if (detail.ok && detail.data) {
      setLatestFindings(detail.data.findings);
    } else {
      setLatestFindings([]);
    }
  }, [term, selectedMkId, selectedModul]);

  useEffect(() => {
    void loadAuditRuns();
  }, [loadAuditRuns]);

  const mkOptions = useMemo(() => {
    const map = new Map<string, { id: string; label: string; prodi: string }>();
    for (const j of jadwalList) {
      if (map.has(j.id_mk)) continue;
      const nama = j.mata_kuliah?.nama_lengkap || 'Mata Kuliah';
      const prodi = j.mata_kuliah?.program_studi || '';
      map.set(j.id_mk, {
        id: j.id_mk,
        label: prodi ? `${nama} (${prodi})` : nama,
        prodi,
      });
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [jadwalList]);

  const selectedMkLabel = useMemo(
    () => mkOptions.find((m) => m.id === selectedMkId)?.label ?? 'Mata Kuliah',
    [mkOptions, selectedMkId],
  );

  const selectedMapping = useMemo(
    () => mappings.find((m) => m.id_mata_kuliah === selectedMkId) ?? null,
    [mappings, selectedMkId],
  );

  const effectiveCourseId = courseIdOverride || (selectedMapping ? String(selectedMapping.lms_course_id) : '');

  const modulMonday = useMemo(() => {
    const entry = modulSchedule.find((m) => m.modul === Number(selectedModul));
    return entry?.tanggal_mulai ?? null;
  }, [modulSchedule, selectedModul]);

  const rows = useMemo<ClassScheduleAuditRow[]>(() => {
    const modulNum = Number(selectedModul);
    const pgByJadwal = new Map<string, any>();
    for (const pg of penggantiList) {
      if (Number(pg.modul) === modulNum) {
        pgByJadwal.set(String(pg.id_jadwal), pg);
      }
    }

    const findingsByKelas = new Map<string, LmsAuditFindingDto[]>();
    for (const f of latestFindings) {
      const k = normalizeKelasName(f.kelas || '').toUpperCase();
      if (!findingsByKelas.has(k)) findingsByKelas.set(k, []);
      findingsByKelas.get(k)!.push(f);
    }

    const hasRun = runs.length > 0;
    const jurnalRule = rules.find((r) => r.activity_type === 'JURNAL_QUIZ');
    const jurnalStartOffset = jurnalRule?.open_offset_minutes ?? 10;
    const jurnalDuration = jurnalRule?.duration_minutes ?? 100;
    const tpWindow = modulMonday
      ? `${formatDateShort(addDays(modulMonday, -3))} 18:00 - ${formatDateShort(modulMonday)} 06:00`
      : 'Jumat 18:00 - Senin 06:00';

    const byBaseKelas = new Map<string, ClassScheduleAuditRow>();
    for (const j of jadwalList.filter((item) => item.id_mk === selectedMkId)) {
      const baseKelas = normalizeKelasName(j.kelas);
      const key = baseKelas.toUpperCase();
      const pg = pgByJadwal.get(String(j.id));
      const existing = byBaseKelas.get(key);
      // Merge split room rows (e.g. IF-49-09 (1) and IF-49-09 (2)); prefer jadwal_pengganti if present.
      if (existing && (existing.isPengganti || !pg)) {
        continue;
      }

      const hari = String(pg?.hari || j.hari || '').toUpperCase();
      const jam = formatShortTime(pg?.jam || j.jam);
      const tanggal = pg?.tanggal
        ? String(pg.tanggal).slice(0, 10)
        : modulMonday
          ? addDays(modulMonday, DAY_OFFSET[hari] ?? 0)
          : null;
      const jurnalWindow = `${addMinutesToTime(jam, jurnalStartOffset)} - ${addMinutesToTime(jam, jurnalStartOffset + jurnalDuration)}`;
      const classFindings = findingsByKelas.get(key) ?? [];
      const status: ClassScheduleAuditRow['status'] = !hasRun
        ? 'PENDING'
        : classFindings.some((f) => f.severity === 'ERROR' || f.severity === 'WARNING')
          ? 'HAS_ISSUES'
          : 'OK';

      byBaseKelas.set(key, {
        jadwalId: String(j.id),
        kelas: baseKelas,
        hari,
        jam,
        tanggal,
        isPengganti: Boolean(pg),
        tpWindow,
        jurnalWindow,
        status,
        findings: classFindings,
      });
    }

    return [...byBaseKelas.values()].sort((a, b) => a.kelas.localeCompare(b.kelas));
  }, [jadwalList, penggantiList, selectedMkId, selectedModul, modulMonday, latestFindings, runs.length, rules]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.kelas.toLowerCase().includes(q) ||
        r.hari.toLowerCase().includes(q) ||
        r.jam.includes(q),
    );
  }, [rows, searchQuery]);

  const requestExtensionSnapshot = (courseId: number, modul: number) =>
    new Promise<{
      courseId: number;
      modul: number;
      sectionExists: boolean;
      groups: Record<string, string>;
      activities: Record<string, unknown>[];
    }>((resolve, reject) => {
      const requestId = `lms-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const timer = window.setTimeout(() => {
        window.removeEventListener('message', onMessage);
        reject(new Error('Ekstensi tidak merespons dalam 45 detik. Pastikan sudah login ke LMS.'));
      }, 45_000);

      const onMessage = (event: MessageEvent) => {
        if (event.source !== window || !event.data) return;
        if (event.data.type !== 'MANAS_LMS_AUDIT_RESPONSE' || event.data.requestId !== requestId) return;
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        if (!event.data.ok) {
          reject(new Error(event.data.error || 'Gagal mengambil data dari LMS.'));
          return;
        }
        resolve(event.data.snapshot);
      };

      window.addEventListener('message', onMessage);
      window.postMessage(
        { type: 'MANAS_LMS_AUDIT_REQUEST', requestId, courseId, modul },
        window.location.origin,
      );
    });

  const handleRunLiveAudit = async () => {
    const courseNum = Number(effectiveCourseId);
    if (!courseNum || !selectedMkId || !term) {
      toast.error('Isi Course ID Moodle terlebih dahulu.');
      return;
    }

    setAuditing(true);
    try {
      let res;
      if (extReady) {
        const snapshot = await requestExtensionSnapshot(courseNum, Number(selectedModul));
        if (!selectedMapping || selectedMapping.lms_course_id !== courseNum) {
          await saveLmsMapping({ id_mata_kuliah: selectedMkId, lms_course_id: courseNum });
        }
        res = await runLmsAuditCheck({
          term,
          modul: Number(selectedModul),
          id_mata_kuliah: selectedMkId,
          source_mode: 'API_ANYTHING',
          sectionExists: snapshot.sectionExists,
          groups: snapshot.groups,
          activities: snapshot.activities,
        });
      } else {
        const cookieVal = moodleSession.trim();
        if (!cookieVal) {
          toast.error('Masukkan cookie MoodleSession atau pasang ekstensi Chrome.');
          return;
        }
        res = await fetchAndCheckLmsAudit({
          term,
          modul: Number(selectedModul),
          id_mata_kuliah: selectedMkId,
          courseId: courseNum,
          moodleSession: cookieVal,
        });
        setMoodleSession('');
      }

      if (!res.ok || !res.data) {
        toast.error(res.error || 'Gagal menjalankan audit LMS.');
        return;
      }
      setLatestFindings(res.data.findings);
      setDialogOpen(false);
      await loadAuditRuns();
      toast.success(
        `Audit selesai: ${res.data.summary.ok} sesuai, ${res.data.summary.errors} error, ${res.data.summary.warnings} warning.`,
      );
    } catch (err: unknown) {
      setMoodleSession('');
      toast.error(err instanceof Error ? err.message : 'Gagal menjalankan audit.');
    } finally {
      setAuditing(false);
    }
  };

  const handleSelectRuleType = (next: CustomRuleType) => {
    setRuleType(next);
    const preset = RULE_DEFAULTS[next];
    const existing = rules.find((r) => r.activity_type === next);
    setRuleOpenOffset(String(existing?.open_offset_minutes ?? preset.open_offset_minutes));
    setRuleDuration(String(existing?.duration_minutes ?? preset.duration_minutes));
    setRuleOpenDay(String(existing?.open_day_offset ?? preset.open_day_offset));
    setRuleOpenTime(minutesToTimeInput(existing?.open_offset_minutes ?? preset.open_offset_minutes));
    setRuleCloseDay(String(existing?.close_day_offset ?? 0));
    setRuleCloseTime(minutesToTimeInput(existing?.close_offset_minutes ?? 6 * 60));
    setRuleAttempts(String(existing?.attempts_allowed ?? preset.attempts_allowed));
  };

  const handleSaveRule = async () => {
    if (!selectedMkId) return;
    const preset = RULE_DEFAULTS[ruleType];
    const attempts = Number(ruleAttempts);
    if (!Number.isFinite(attempts) || attempts < 1) {
      toast.error('Jumlah attempt minimal 1.');
      return;
    }

    const isDayTime = preset.anchor_ref === 'MODUL_MONDAY';
    const openOffset = isDayTime ? timeInputToMinutes(ruleOpenTime) : Number(ruleOpenOffset);
    const duration = Number(ruleDuration);
    if (!isDayTime && (!Number.isFinite(openOffset) || !Number.isFinite(duration) || duration <= 0)) {
      toast.error('Isi angka offset dan durasi yang valid.');
      return;
    }

    setSavingRule(true);
    try {
      const res = await saveLmsRule({
        id_mata_kuliah: selectedMkId,
        activity_type: ruleType,
        modname: preset.modname,
        scope: preset.scope,
        title_pattern: preset.title_pattern,
        anchor_ref: preset.anchor_ref,
        open_day_offset: isDayTime ? Number(ruleOpenDay) : 0,
        open_offset_minutes: openOffset,
        close_day_offset: isDayTime ? Number(ruleCloseDay) : 0,
        close_offset_minutes: isDayTime ? timeInputToMinutes(ruleCloseTime) : null,
        duration_minutes: isDayTime ? null : duration,
        attempts_allowed: attempts,
        require_group_restriction: preset.require_group_restriction,
        require_hidden_restriction: true,
      });
      if (!res.ok) {
        toast.error(res.error || 'Gagal menyimpan aturan khusus.');
        return;
      }
      toast.success(`Aturan ${preset.label} disimpan.`);
      await loadAuditRuns();
      setRulesOpen(false);
    } finally {
      setSavingRule(false);
    }
  };

  return (
    <div className="container mx-auto max-w-[2000px] 2xl:px-8 space-y-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
              Audit PJ Modul
            </h1>
            <NavBadgePill badge={getNavBadge('/jadwal/lms-audit')} size="md" />
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Cek jadwal buka/tutup, grup, dan attempt LMS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-start md:justify-end">
          <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={!selectedMkId}>
                <Settings2 className="h-4 w-4 mr-2" aria-hidden="true" />
                Aturan{rules.length > 0 ? ` (${rules.length})` : ''}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[460px] overflow-hidden">
              <DialogHeader className="min-w-0">
                <DialogTitle className="truncate">Aturan · {selectedMkLabel}</DialogTitle>
                <DialogDescription>
                  Berlaku untuk semua modul mata kuliah ini. Default tetap TP Jumat 18:00 - Senin 06:00 dan Jurnal +10 s.d. +110 mnt (1 attempt).
                </DialogDescription>
              </DialogHeader>
              <div className="min-w-0 space-y-4 py-2">
                {rules.length > 0 && (
                  <div className="space-y-1.5">
                    <Label>Override Aktif</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {rules.map((r) => (
                        <Badge key={r.id} variant="secondary" className="tabular-nums">
                          {r.activity_type}:{' '}
                          {r.anchor_ref === 'MODUL_MONDAY'
                            ? `H${r.open_day_offset >= 0 ? `+${r.open_day_offset}` : r.open_day_offset} ${minutesToTimeInput(r.open_offset_minutes)} - H${r.close_day_offset >= 0 ? `+${r.close_day_offset}` : r.close_day_offset} ${minutesToTimeInput(r.close_offset_minutes ?? 360)}`
                            : `+${r.open_offset_minutes}m / ${r.duration_minutes ?? '-'}m`}
                          {' '}/ {r.attempts_allowed ?? '-'}x
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="rule-activity-type">Jenis Aktivitas</Label>
                  <Select value={ruleType} onValueChange={(v) => handleSelectRuleType(v as CustomRuleType)}>
                    <SelectTrigger id="rule-activity-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(RULE_DEFAULTS) as CustomRuleType[]).map((key) => (
                        <SelectItem key={key} value={key}>
                          {RULE_DEFAULTS[key].label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {RULE_DEFAULTS[ruleType].anchor_ref === 'MODUL_MONDAY' ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="rule-open-day">Hari Buka</Label>
                        <Select value={ruleOpenDay} onValueChange={setRuleOpenDay}>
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
                          value={ruleOpenTime}
                          onChange={(e) => setRuleOpenTime(e.target.value)}
                          className="tabular-nums"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="rule-close-day">Hari Tutup</Label>
                        <Select value={ruleCloseDay} onValueChange={setRuleCloseDay}>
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
                          value={ruleCloseTime}
                          onChange={(e) => setRuleCloseTime(e.target.value)}
                          className="tabular-nums"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="rule-attempts">Attempt</Label>
                        <Input
                          id="rule-attempts"
                          type="number"
                          min={1}
                          value={ruleAttempts}
                          onChange={(e) => setRuleAttempts(e.target.value)}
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
                        value={ruleOpenOffset}
                        onChange={(e) => setRuleOpenOffset(e.target.value)}
                        className="tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="rule-duration">Durasi (mnt)</Label>
                      <Input
                        id="rule-duration"
                        type="number"
                        min={1}
                        value={ruleDuration}
                        onChange={(e) => setRuleDuration(e.target.value)}
                        className="tabular-nums"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="rule-attempts">Attempt</Label>
                      <Input
                        id="rule-attempts"
                        type="number"
                        min={1}
                        value={ruleAttempts}
                        onChange={(e) => setRuleAttempts(e.target.value)}
                        className="tabular-nums"
                      />
                    </div>
                  </div>
                )}
                <Button size="sm" className="w-full" onClick={() => void handleSaveRule()} disabled={savingRule}>
                  {savingRule ? 'Menyimpan...' : 'Simpan Aturan'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void Promise.all([loadTermData(), loadAuditRuns()])}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Muat Ulang
          </Button>

          <Dialog
            open={dialogOpen}
            onOpenChange={(open) => {
              setDialogOpen(open);
              if (!open) setMoodleSession('');
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" disabled={!selectedMkId || auditing}>
                <Play className="h-4 w-4 mr-2" aria-hidden="true" />
                {auditing ? 'Mengecek LMS...' : 'Jalankan Audit'}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[460px] overflow-hidden">
              <DialogHeader className="min-w-0">
                <DialogTitle>Jalankan Audit Modul {selectedModul}</DialogTitle>
                <DialogDescription>
                  {extReady
                    ? 'Ekstensi terdeteksi. Klik Mulai Audit untuk langsung mengecek LMS dari sesi Chrome Anda.'
                    : 'Cookie hanya dikirim sekali ke PC server lab untuk pengecekan dan tidak disimpan.'}
                </DialogDescription>
              </DialogHeader>
              <div className="min-w-0 space-y-4 py-2">
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="lms-course-id">Course ID Moodle</Label>
                  <Input
                    id="lms-course-id"
                    value={effectiveCourseId}
                    onChange={(e) => setCourseIdOverride(e.target.value.replace(/\D/g, ''))}
                    placeholder="Contoh: 15"
                    className="font-mono tabular-nums"
                  />
                </div>
                {!extReady && (
                  <div className="min-w-0 space-y-1.5">
                    <Label htmlFor="lms-moodle-session">MoodleSession Cookie</Label>
                    <Input
                      id="lms-moodle-session"
                      type="password"
                      autoComplete="off"
                      value={moodleSession}
                      onChange={(e) => setMoodleSession(e.target.value)}
                      placeholder="Tempel nilai cookie MoodleSession"
                      className="font-mono"
                    />
                  </div>
                )}
                <Button
                  size="sm"
                  className="w-full"
                  onClick={() => void handleRunLiveAudit()}
                  disabled={auditing || !effectiveCourseId || (!extReady && !moodleSession.trim())}
                >
                  <RefreshCw
                    className={`h-4 w-4 mr-2 ${auditing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  {auditing ? 'Mengecek LMS...' : 'Mulai Audit'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Filter bar mengikuti pola JadwalPenggantiFilters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kelas, hari, atau jam..."
            className="pl-8"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Select
            value={selectedMkId}
            onValueChange={(value) => {
              setSelectedMkId(value);
              setCourseIdOverride('');
            }}
            disabled={mkOptions.length === 0}
          >
            <SelectTrigger className="w-full sm:w-[280px]" aria-label="Pilih mata kuliah praktikum">
              <SelectValue placeholder="Pilih Mata Kuliah" />
            </SelectTrigger>
            <SelectContent>
              {mkOptions.map((mk) => (
                <SelectItem key={mk.id} value={mk.id}>
                  {mk.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedModul} onValueChange={setSelectedModul}>
            <SelectTrigger className="w-full sm:w-[140px]" aria-label="Pilih modul">
              <SelectValue placeholder="Modul" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 16 }, (_, i) => String(i + 1)).map((m) => (
                <SelectItem key={m} value={m} className="tabular-nums">
                  Modul {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <LmsAuditTable
        data={filteredRows}
        loading={loading}
        hasRun={runs.length > 0}
        emptyMessage={
          mkOptions.length === 0
            ? 'Belum ada jadwal praktikum pada term aktif.'
            : 'Tidak ada kelas yang cocok dengan pencarian.'
        }
        onViewDetail={setDetailRow}
      />

      <Dialog open={Boolean(detailRow)} onOpenChange={(open) => !open && setDetailRow(null)}>
        <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Temuan {detailRow?.kelas}</DialogTitle>
            <DialogDescription className="tabular-nums">
              Modul {selectedModul} · {detailRow?.hari}, {detailRow?.jam}
            </DialogDescription>
          </DialogHeader>
          {detailRow && detailRow.findings.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              Tidak ada temuan pada kelas ini. Tanggal buka/tutup, grup, dan attempt sudah sesuai.
            </p>
          ) : (
            <div className="space-y-2 py-2">
              {detailRow?.findings.map((f, idx) => (
                <div
                  key={f.id ?? `${f.code}-${idx}`}
                  className="rounded-md border bg-muted/40 p-3 space-y-1"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge variant={f.severity === 'ERROR' ? 'destructive' : 'secondary'}>
                      {f.severity}
                    </Badge>
                    <span className="font-mono text-muted-foreground">{f.code}</span>
                    {f.cmid && (
                      <span className="font-mono text-muted-foreground tabular-nums">
                        cmid {f.cmid}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-foreground">{f.message}</p>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
