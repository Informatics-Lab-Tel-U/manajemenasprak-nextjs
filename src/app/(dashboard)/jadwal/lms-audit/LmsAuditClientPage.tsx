'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Play, RefreshCw, Search, Settings2 } from 'lucide-react';
import { toast } from 'sonner';

import { useTermStore } from '@/store/useTermStore';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import LmsAuditCourseSummary from '@/components/jadwal/LmsAuditCourseSummary';
import LmsAuditTable, { type LmsAuditTableRow } from '@/components/jadwal/LmsAuditTable';

const LmsAuditDetailDialog = dynamic(
  () => import('@/components/jadwal/LmsAuditDetailDialog'),
  { ssr: false },
);
const LmsAuditRuleDialog = dynamic(
  () => import('@/components/jadwal/LmsAuditRuleDialog'),
  { ssr: false },
);
import { getNavBadge } from '@/config/navigation';
import { NavBadgePill } from '@/components/layout/NavBadgePill';
import { fetchJadwalByTerm, fetchJadwalPenggantiByTerm } from '@/lib/fetchers/jadwalFetcher';
import { fetchModulSchedule, type ModulScheduleEntryDto } from '@/lib/fetchers/modulScheduleFetcher';
import {
  fetchAndCheckLmsAudit,
  fetchCourseTemplateLinks,
  fetchLmsAuditRuns,
  fetchLmsAuditScope,
  fetchLmsMappings,
  fetchLmsRules,
  fetchLmsRunDetail,
  fetchLmsTemplates,
  runLmsAuditCheck,
  saveLmsMapping,
  type LmsAuditFindingDto,
  type LmsAuditRuleDto,
  type LmsAuditRunDto,
  type LmsAuditScopeDto,
  type LmsAuditTemplateDto,
  type LmsCourseMappingDto,
  type LmsCourseTemplateLinkDto,
} from '@/lib/fetchers/lmsAuditFetcher';
import {
  deriveStatusFromFindings,
  formatRuleWindowSummary,
  RULE_PRESETS,
  type EditableRuleType,
} from '@/lib/lmsAuditRules';
import { determineActiveModul } from '@/utils/jagaUtils';
import type { Role } from '@/config/roles';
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

function addMinutesToTime(jam: string, offsetMinutes: number): string {
  const [h, m] = jam.trim().split(':').map(Number);
  const total = (((h || 0) * 60 + (m || 0) + offsetMinutes) % 1440 + 1440) % 1440;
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

type LmsEnrolledCourse = {
  id: number;
  shortname: string;
  fullname: string;
  coursecategory: string;
  visible: boolean;
};

const PRODI_CODE_MAP: Record<string, string[]> = {
  INFORMATIKA: ['IF'],
  'INFORMATIKA PJJ': ['IFPJJ'],
  'REKAYASA PERANGKAT LUNAK': ['RPL', 'SE'],
  'TEKNOLOGI INFORMASI': ['IT'],
  'DATA SAINS': ['DS'],
};

function normalizeCourseText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\bobyek\b/g, 'objek')
    .replace(/[^a-z0-9\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTermDigits(term: string): string {
  return term.replace(/\D/g, '');
}

function matchLmsCourse(
  courses: LmsEnrolledCourse[],
  mk: { nama: string; prodi: string },
  term: string,
): LmsEnrolledCourse | null {
  if (courses.length === 0) return null;

  const targetName = normalizeCourseText(mk.nama);
  const targetTokens = new Set(targetName.split(' ').filter((t) => t.length > 1));
  const prodiUpper = mk.prodi.toUpperCase().replace(/^S1\s+/, '').trim();
  const prodiCodes = PRODI_CODE_MAP[prodiUpper] ?? [prodiUpper.replace(/\s+/g, '')];
  const isPjjTarget = prodiUpper.includes('PJJ') || targetName.includes('pjj');
  const termDigits = normalizeTermDigits(term);

  let best: { course: LmsEnrolledCourse; score: number } | null = null;

  for (const c of courses) {
    const sn = c.shortname.toUpperCase();
    const fn = normalizeCourseText(c.fullname);
    const isPrak = sn.startsWith('PRAK-');
    let score = isPrak ? 30 : 0;

    if (termDigits && sn.includes(termDigits)) {
      score += 20;
    } else if (termDigits && normalizeTermDigits(c.coursecategory) === termDigits) {
      score += 12;
    }

    const snParts = sn.split('-');
    const snProdi = snParts[snParts.length - 1] ?? '';
    const isPjjCourse = snProdi.includes('PJJ') || fn.includes('pjj');
    if (isPjjTarget === isPjjCourse) {
      score += 15;
    } else {
      score -= 20;
    }

    if (prodiUpper && (prodiCodes.includes(snProdi) || (prodiUpper.length >= 2 && fn.includes(normalizeCourseText(prodiUpper))))) {
      score += 25;
    }

    if (targetTokens.size > 0) {
      const fnTokens = new Set(fn.split(' '));
      let matched = 0;
      for (const tok of targetTokens) {
        if (fnTokens.has(tok)) matched += 1;
      }
      score += Math.round((matched / targetTokens.size) * 50);
    }

    if (!best || score > best.score) {
      best = { course: c, score };
    }
  }

  return best && best.score >= 55 ? best.course : null;
}

type DetailModalState = {
  title: string;
  subtitle?: string;
  findings: LmsAuditFindingDto[];
};

export default function LmsAuditClientPage({ userRole }: { userRole: Role }) {
  const canManageRules = userRole === 'ADMIN' || userRole === 'ASLAB';
  const { activeTerm } = useTermStore();
  const term = activeTerm || '';

  const [jadwalList, setJadwalList] = useState<Jadwal[]>([]);
  const [penggantiList, setPenggantiList] = useState<any[]>([]);
  const [modulSchedule, setModulSchedule] = useState<ModulScheduleEntryDto[]>([]);
  const [mappings, setMappings] = useState<LmsCourseMappingDto[]>([]);
  const [auditScope, setAuditScope] = useState<LmsAuditScopeDto | null>(null);
  const [runs, setRuns] = useState<LmsAuditRunDto[]>([]);
  const [effectiveRules, setEffectiveRules] = useState<LmsAuditRuleDto[]>([]);
  const [templates, setTemplates] = useState<LmsAuditTemplateDto[]>([]);
  const [linkedTemplates, setLinkedTemplates] = useState<LmsCourseTemplateLinkDto[]>([]);
  const [defaultTemplateId, setDefaultTemplateId] = useState<string | null>(null);
  const [selectedAuditTemplateId, setSelectedAuditTemplateId] = useState<string>('');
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
  const [suggestedRuleType, setSuggestedRuleType] = useState<EditableRuleType | undefined>(undefined);
  const [extReady, setExtReady] = useState(false);
  const [lmsCourses, setLmsCourses] = useState<LmsEnrolledCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [coursesError, setCoursesError] = useState('');
  const [manualCourseMode, setManualCourseMode] = useState(false);
  const [detailState, setDetailState] = useState<DetailModalState | null>(null);
  const templatesLoadedRef = useRef(false);
  const initialModulSetForTermRef = useRef<string>('');

  const loadTemplates = useCallback(async () => {
    const res = await fetchLmsTemplates();
    if (res.ok && res.data) {
      setTemplates(res.data);
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!canManageRules || !rulesOpen || templatesLoadedRef.current) return;
    templatesLoadedRef.current = true;
    void loadTemplates().then((ok) => {
      if (!ok) templatesLoadedRef.current = false;
    });
  }, [canManageRules, rulesOpen, loadTemplates]);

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
    return () => {
      window.removeEventListener('message', onMessage);
      window.clearTimeout(timer);
    };
  }, [dialogOpen]);

  const loadTermData = useCallback(async () => {
    if (!term) return;
    setLoading(true);
    try {
      const [jadwalRes, pgRes, modulRes, mapRes, scopeRes] = await Promise.all([
        fetchJadwalByTerm(term),
        fetchJadwalPenggantiByTerm(term),
        fetchModulSchedule(term),
        fetchLmsMappings(term),
        fetchLmsAuditScope(),
      ]);

      const resolvedScope: LmsAuditScopeDto | null =
        scopeRes.ok && scopeRes.data
          ? scopeRes.data
          : canManageRules
            ? { unrestricted: true, allowedPraktikumIds: null, allowedMataKuliahIds: null }
            : { unrestricted: false, allowedPraktikumIds: [], allowedMataKuliahIds: [] };
      setAuditScope(resolvedScope);

      const allowedSet =
        resolvedScope.unrestricted || !resolvedScope.allowedMataKuliahIds
          ? null
          : new Set(resolvedScope.allowedMataKuliahIds);
      const rawJadwal = jadwalRes.ok && jadwalRes.data ? jadwalRes.data : [];
      const nextJadwal = allowedSet ? rawJadwal.filter((j) => allowedSet.has(j.id_mk)) : rawJadwal;

      setJadwalList(nextJadwal);
      setPenggantiList(pgRes.ok && pgRes.data ? pgRes.data : []);
      if (mapRes.ok && mapRes.data) setMappings(mapRes.data);

      if (modulRes.ok && modulRes.data) {
        setModulSchedule(modulRes.data);
        if (initialModulSetForTermRef.current !== term) {
          initialModulSetForTermRef.current = term;
          const active = determineActiveModul(modulRes.data);
          setSelectedModul(String(active));
        }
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
  }, [term, canManageRules]);

  useEffect(() => {
    void loadTermData();
  }, [loadTermData]);

  const loadCourseRuleConfig = useCallback(async () => {
    if (!selectedMkId) {
      setEffectiveRules([]);
      setLinkedTemplates([]);
      setDefaultTemplateId(null);
      setSelectedAuditTemplateId('');
      return;
    }
    const [rulesRes, tplLinkRes] = await Promise.all([
      fetchLmsRules(selectedMkId, {
        effective: true,
        templateId: selectedAuditTemplateId || null,
      }),
      fetchCourseTemplateLinks(selectedMkId),
    ]);
    if (rulesRes.ok && rulesRes.data && rulesRes.data.length > 0) {
      setEffectiveRules(rulesRes.data);
    } else {
      // Fallback to standard client defaults if backend still returns empty rows before restart/migration.
      setEffectiveRules(
        (['TP_ASSIGN', 'JURNAL_QUIZ'] as const).map((type) => {
          const { label: _l, shortLabel: _sl, ...ruleFields } = RULE_PRESETS[type];
          return {
            activity_type: type,
            ...ruleFields,
            is_active: true,
            source: 'PRESET' as const,
          };
        }),
      );
    }
    if (tplLinkRes.ok && tplLinkRes.data) {
      const nextLinks = tplLinkRes.data.templates ?? [];
      const nextDefault = tplLinkRes.data.defaultTemplateId ?? null;
      setLinkedTemplates(nextLinks);
      setDefaultTemplateId(nextDefault);
      setSelectedAuditTemplateId((prev) =>
        prev && nextLinks.some((l) => l.template_id === prev) ? prev : (nextDefault ?? ''),
      );
    } else {
      setLinkedTemplates([]);
      setDefaultTemplateId(null);
      setSelectedAuditTemplateId('');
    }
  }, [selectedMkId, selectedAuditTemplateId]);

  useEffect(() => {
    void loadCourseRuleConfig();
  }, [loadCourseRuleConfig]);

  const loadAuditRuns = useCallback(async () => {
    if (!term || !selectedMkId) {
      setRuns([]);
      setLatestFindings([]);
      return;
    }
    const res = await fetchLmsAuditRuns({
      term,
      modul: Number(selectedModul) || undefined,
      id_mata_kuliah: selectedMkId,
    });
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

  const activeRules = useMemo(
    () => effectiveRules.filter((r) => r.is_active !== false),
    [effectiveRules],
  );

  const courseRules = useMemo(
    () => activeRules.filter((r) => r.scope === 'PER_COURSE'),
    [activeRules],
  );

  const classRules = useMemo(
    () => activeRules.filter((r) => r.scope === 'PER_CLASS'),
    [activeRules],
  );

  const customRuleCount = useMemo(
    () =>
      effectiveRules.filter(
        (r) => r.source === 'COURSE_OVERRIDE' || r.source === 'OVERRIDE',
      ).length,
    [effectiveRules],
  );

  const courseFindings = useMemo(
    () => latestFindings.filter((f) => !f.kelas || !f.kelas.trim()),
    [latestFindings],
  );

  const sampleActivityTitles = useMemo(() => {
    const names = new Set<string>();
    for (const f of latestFindings) {
      if (typeof f.actual?.name === 'string' && f.actual.name.trim()) {
        names.add(f.actual.name.trim());
      }
    }
    return [...names].slice(0, 8);
  }, [latestFindings]);

  const mkOptions = useMemo(() => {
    const map = new Map<string, { id: string; nama: string; label: string; prodi: string }>();
    for (const j of jadwalList) {
      if (map.has(j.id_mk)) continue;
      const nama = j.mata_kuliah?.nama_lengkap || 'Mata Kuliah';
      const prodi = j.mata_kuliah?.program_studi || '';
      map.set(j.id_mk, {
        id: j.id_mk,
        nama,
        label: prodi ? `${nama} (${prodi})` : nama,
        prodi,
      });
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [jadwalList]);

  const selectedMk = useMemo(
    () => mkOptions.find((m) => m.id === selectedMkId) ?? null,
    [mkOptions, selectedMkId],
  );

  const selectedMkLabel = selectedMk?.label ?? 'Mata Kuliah';

  const selectedMapping = useMemo(
    () => mappings.find((m) => m.id_mata_kuliah === selectedMkId) ?? null,
    [mappings, selectedMkId],
  );

  const matchedCourse = useMemo(
    () => (selectedMk ? matchLmsCourse(lmsCourses, selectedMk, term) : null),
    [lmsCourses, selectedMk, term],
  );

  const effectiveCourseId =
    courseIdOverride ||
    (selectedMapping ? String(selectedMapping.lms_course_id) : '') ||
    (matchedCourse ? String(matchedCourse.id) : '');

  const prakCourses = useMemo(
    () => lmsCourses.filter((c) => c.shortname.toUpperCase().startsWith('PRAK-')),
    [lmsCourses],
  );

  const selectedLmsCourse = useMemo(
    () => prakCourses.find((c) => String(c.id) === effectiveCourseId) ?? null,
    [prakCourses, effectiveCourseId],
  );

  const requestExtensionCourses = useCallback(
    () =>
      new Promise<LmsEnrolledCourse[]>((resolve, reject) => {
        const requestId = `lms-courses-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const timer = window.setTimeout(() => {
          window.removeEventListener('message', onMessage);
          reject(new Error('Daftar course tidak merespons. Reload ekstensi di chrome://extensions.'));
        }, 20_000);

        const onMessage = (event: MessageEvent) => {
          if (event.source !== window || !event.data) return;
          if (event.data.type !== 'MANAS_LMS_COURSES_RESPONSE' || event.data.requestId !== requestId) return;
          window.clearTimeout(timer);
          window.removeEventListener('message', onMessage);
          if (!event.data.ok) {
            reject(new Error(event.data.error || 'Gagal mengambil daftar course dari LMS.'));
            return;
          }
          resolve(Array.isArray(event.data.courses) ? event.data.courses : []);
        };

        window.addEventListener('message', onMessage);
        window.postMessage(
          { type: 'MANAS_LMS_COURSES_REQUEST', requestId },
          window.location.origin,
        );
      }),
    [],
  );

  const loadExtensionCourses = useCallback(async () => {
    setLoadingCourses(true);
    setCoursesError('');
    try {
      const list = await requestExtensionCourses();
      setLmsCourses(list);
    } catch (err: unknown) {
      setCoursesError(err instanceof Error ? err.message : 'Gagal memuat daftar course LMS.');
    } finally {
      setLoadingCourses(false);
    }
  }, [requestExtensionCourses]);

  useEffect(() => {
    if (dialogOpen && extReady && lmsCourses.length === 0 && !loadingCourses && !coursesError) {
      void loadExtensionCourses();
    }
  }, [dialogOpen, extReady, lmsCourses.length, loadingCourses, coursesError, loadExtensionCourses]);

  const modulMonday = useMemo(() => {
    const entry = modulSchedule.find((m) => m.modul === Number(selectedModul));
    return entry?.tanggal_mulai ?? null;
  }, [modulSchedule, selectedModul]);

  const rows = useMemo<LmsAuditTableRow[]>(() => {
    const modulNum = Number(selectedModul);
    const pgByJadwal = new Map<string, any>();
    for (const pg of penggantiList) {
      if (Number(pg.modul) === modulNum) {
        pgByJadwal.set(String(pg.id_jadwal), pg);
      }
    }

    const findingsByKelas = new Map<string, LmsAuditFindingDto[]>();
    for (const f of latestFindings) {
      if (!f.kelas || !f.kelas.trim()) continue;
      const k = normalizeKelasName(f.kelas).toUpperCase();
      if (!findingsByKelas.has(k)) findingsByKelas.set(k, []);
      findingsByKelas.get(k)!.push(f);
    }

    const hasRun = runs.length > 0;
    const byBaseKelas = new Map<string, LmsAuditTableRow>();

    for (const j of jadwalList.filter((item) => item.id_mk === selectedMkId)) {
      const baseKelas = normalizeKelasName(j.kelas);
      const key = baseKelas.toUpperCase();
      const pg = pgByJadwal.get(String(j.id));
      const existing = byBaseKelas.get(key);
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

      const activityWindows: Record<string, string> = {};
      for (const rule of classRules) {
        if (rule.anchor_ref === 'CLASS_START') {
          const endOffset = rule.open_offset_minutes + (rule.duration_minutes ?? 0);
          activityWindows[rule.activity_type] =
            `${addMinutesToTime(jam, rule.open_offset_minutes)} - ${addMinutesToTime(jam, endOffset)}`;
        } else {
          activityWindows[rule.activity_type] = formatRuleWindowSummary(rule, modulMonday);
        }
      }

      const classFindings = findingsByKelas.get(key) ?? [];

      byBaseKelas.set(key, {
        jadwalId: String(j.id),
        kelas: baseKelas,
        hari,
        jam,
        tanggal,
        isPengganti: Boolean(pg),
        activityWindows,
        status: deriveStatusFromFindings(classFindings, hasRun),
        findings: classFindings,
      });
    }

    return [...byBaseKelas.values()].sort((a, b) => a.kelas.localeCompare(b.kelas));
  }, [jadwalList, penggantiList, selectedMkId, selectedModul, modulMonday, latestFindings, runs.length, classRules]);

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
          const mapSaveRes = await saveLmsMapping({ id_mata_kuliah: selectedMkId, lms_course_id: courseNum });
          if (!mapSaveRes.ok) {
            toast.error(mapSaveRes.error || 'Gagal menyimpan mapping course LMS.');
            return;
          }
        }
        res = await runLmsAuditCheck({
          term,
          modul: Number(selectedModul),
          id_mata_kuliah: selectedMkId,
          template_id: selectedAuditTemplateId || null,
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
          template_id: selectedAuditTemplateId || null,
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
            Cek jadwal buka/tutup TP, Jurnal, Tes Awal/Akhir, grup, dan attempt LMS.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-start md:justify-end">
          {canManageRules && (
            <Button
              variant="outline"
              size="sm"
              disabled={!selectedMkId}
              onClick={() => {
                setSuggestedRuleType(undefined);
                setRulesOpen(true);
              }}
            >
              <Settings2 className="h-4 w-4 mr-2" aria-hidden="true" />
              Aturan{customRuleCount > 0 ? ` (${customRuleCount})` : ''}
            </Button>
          )}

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
              if (!open) {
                setMoodleSession('');
                setManualCourseMode(false);
              }
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" disabled={!selectedMkId || auditing}>
                <Play className="h-4 w-4 mr-2" aria-hidden="true" />
                {auditing ? 'Mengecek LMS...' : 'Jalankan Audit'}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-lg overflow-hidden">
              <DialogHeader className="min-w-0">
                <DialogTitle>Jalankan Audit Modul {selectedModul}</DialogTitle>
                <DialogDescription>
                  {extReady
                    ? 'Pilih course LMS untuk mulai audit'
                    : 'Cookie hanya dikirim sekali ke PC server lab dan tidak disimpan.'}
                </DialogDescription>
              </DialogHeader>
              <div className="min-w-0 space-y-4 py-2">
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="lms-course-id">
                    {extReady && prakCourses.length > 0 && !manualCourseMode
                      ? 'Course LMS'
                      : 'Course ID Moodle'}
                  </Label>
                  {extReady && prakCourses.length > 0 && !manualCourseMode ? (
                    <Select
                      value={selectedLmsCourse ? String(selectedLmsCourse.id) : ''}
                      onValueChange={(val) => setCourseIdOverride(val)}
                    >
                      <SelectTrigger
                        id="lms-course-id"
                        aria-label="Pilih course praktikum dari LMS"
                        className="w-full min-w-0 overflow-hidden *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:flex-1 *:data-[slot=select-value]:block *:data-[slot=select-value]:truncate *:data-[slot=select-value]:text-left"
                      >
                        <SelectValue placeholder="Pilih course LMS" />
                      </SelectTrigger>
                      <SelectContent
                        position="popper"
                        align="start"
                        className="w-[var(--radix-select-trigger-width)] max-h-72"
                      >
                        {prakCourses.map((c) => (
                          <SelectItem key={c.id} value={String(c.id)} className="min-w-0">
                            <span className="block truncate">{c.fullname}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      id="lms-course-id"
                      value={effectiveCourseId}
                      onChange={(e) => setCourseIdOverride(e.target.value.replace(/\D/g, ''))}
                      placeholder={loadingCourses ? 'Memuat daftar course...' : 'Contoh: 15'}
                      className="tabular-nums"
                    />
                  )}
                  {extReady && selectedLmsCourse && !manualCourseMode && (
                    <p className="text-xs text-muted-foreground truncate tabular-nums">
                      Course ID {selectedLmsCourse.id} · {selectedLmsCourse.shortname}
                    </p>
                  )}
                  {extReady && coursesError && (
                    <p role="alert" className="text-xs text-destructive">
                      {coursesError}
                    </p>
                  )}
                </div>
                <div className="min-w-0 space-y-2">
                  <Label htmlFor="lms-audit-template">Preset Audit</Label>
                  {linkedTemplates.length > 0 ? (
                    <Select
                      value={selectedAuditTemplateId || '__GLOBAL__'}
                      onValueChange={(val) =>
                        setSelectedAuditTemplateId(val === '__GLOBAL__' ? '' : val)
                      }
                    >
                      <SelectTrigger id="lms-audit-template" className="w-full min-w-0">
                        <SelectValue placeholder="Pilih preset" />
                      </SelectTrigger>
                      <SelectContent>
                        {linkedTemplates.map((link) => (
                          <SelectItem key={link.template_id} value={link.template_id}>
                            {link.template.name}
                            {link.is_default ? ' (Default)' : ''}
                          </SelectItem>
                        ))}
                        <SelectItem value="__GLOBAL__">Standar Global</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <div
                      id="lms-audit-template"
                      className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground"
                    >
                      Standar Global
                    </div>
                  )}
                </div>
                {!extReady && (
                  <div className="min-w-0 space-y-2">
                    <Label htmlFor="lms-moodle-session">MoodleSession Cookie</Label>
                    <Input
                      id="lms-moodle-session"
                      type="password"
                      autoComplete="off"
                      value={moodleSession}
                      onChange={(e) => setMoodleSession(e.target.value)}
                      placeholder="Tempel nilai cookie MoodleSession"
                    />
                  </div>
                )}
              </div>
              <DialogFooter className={extReady ? 'sm:justify-between' : undefined}>
                {extReady && (
                  <div className="flex flex-wrap items-center gap-2">
                    {prakCourses.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setManualCourseMode((v) => !v)}
                      >
                        {manualCourseMode ? 'Pilih dari daftar' : 'Input manual'}
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void loadExtensionCourses()}
                      disabled={loadingCourses}
                    >
                      {loadingCourses ? 'Memuat...' : 'Muat ulang'}
                    </Button>
                  </div>
                )}
                <Button
                  size="sm"
                  className="w-full sm:w-auto"
                  onClick={() => void handleRunLiveAudit()}
                  disabled={auditing || !effectiveCourseId || (!extReady && !moodleSession.trim())}
                >
                  <RefreshCw
                    className={`h-4 w-4 mr-2 ${auditing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  {auditing ? 'Mengecek LMS...' : 'Mulai Audit'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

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
            aria-label="Cari kelas, hari, atau jam"
            className="pl-8"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <Select
            value={selectedMkId}
            onValueChange={(value) => {
              setSelectedMkId(value);
              setCourseIdOverride('');
              setSelectedAuditTemplateId('');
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

      <LmsAuditCourseSummary
        courseRules={courseRules}
        courseFindings={courseFindings}
        hasRun={runs.length > 0}
        modulMonday={modulMonday}
        canManageRules={canManageRules}
        onInspectFindings={(title, findings) =>
          setDetailState({
            title,
            subtitle: `Modul ${selectedModul} · ${selectedMkLabel}`,
            findings,
          })
        }
        onSuggestRule={(type) => {
          setSuggestedRuleType(type);
          setRulesOpen(true);
        }}
      />

      <LmsAuditTable
        data={filteredRows}
        classRules={classRules}
        loading={loading}
        hasRun={runs.length > 0}
        emptyMessage={
          mkOptions.length === 0
            ? auditScope && !auditScope.unrestricted
              ? 'Belum ada mata kuliah praktikum yang ditugaskan kepada Anda.'
              : 'Belum ada jadwal praktikum pada term aktif.'
            : 'Tidak ada kelas yang cocok dengan pencarian.'
        }
        onViewDetail={(row) =>
          setDetailState({
            title: `Temuan ${row.kelas}`,
            subtitle: `Modul ${selectedModul} · ${row.hari}, ${row.jam}`,
            findings: row.findings,
          })
        }
      />

      {canManageRules && rulesOpen && (
        <LmsAuditRuleDialog
          open={rulesOpen}
          onOpenChange={setRulesOpen}
          term={term}
          selectedMkId={selectedMkId}
          selectedMkLabel={selectedMkLabel}
          modul={Number(selectedModul) || 1}
          extReady={extReady}
          effectiveRules={effectiveRules}
          templates={templates}
          linkedTemplates={linkedTemplates}
          defaultTemplateId={defaultTemplateId}
          sampleActivityTitles={sampleActivityTitles}
          initialRuleType={suggestedRuleType}
          onSaved={async () => {
            await Promise.all([loadCourseRuleConfig(), loadAuditRuns()]);
          }}
          onTemplatesChanged={async () => {
            await loadTemplates();
          }}
        />
      )}

      {detailState && (
        <LmsAuditDetailDialog
          open={Boolean(detailState)}
          onOpenChange={(open) => !open && setDetailState(null)}
          title={detailState.title}
          subtitle={detailState.subtitle}
          findings={detailState.findings}
        />
      )}
    </div>
  );
}
