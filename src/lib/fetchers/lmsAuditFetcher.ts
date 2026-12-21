import type { ServiceResult } from '@/types/api';
import { apiFetch } from '@/lib/clientFetch';

export type LmsCourseMappingDto = {
  id: string;
  id_mata_kuliah: string;
  lms_course_id: number;
  lms_shortname: string | null;
  section_pattern: string;
  is_active: boolean;
  mata_kuliah?: {
    id: string;
    nama_lengkap: string;
    program_studi: string;
    praktikum?: {
      id: string;
      nama: string;
      tahun_ajaran: string;
    };
  };
};

export type LmsAuditSummaryDto = {
  totalChecks: number;
  ok: number;
  errors: number;
  warnings: number;
  infos: number;
  missing: number;
};

export type LmsAuditRunDto = {
  id: string;
  tahun_ajaran: string;
  modul: number;
  id_mata_kuliah: string | null;
  source_mode: 'MOODLE_REST' | 'API_ANYTHING' | 'HYBRID';
  status: 'OK' | 'HAS_ISSUES' | 'ERROR';
  summary: LmsAuditSummaryDto;
  created_at: string;
  mata_kuliah?: {
    id: string;
    nama_lengkap: string;
    program_studi: string;
  } | null;
};

export type LmsAuditFindingDto = {
  id?: string;
  kelas: string | null;
  modul: number;
  activity_type: string | null;
  cmid: number | null;
  severity: 'ERROR' | 'WARNING' | 'INFO';
  code: string;
  expected: Record<string, unknown> | null;
  actual: Record<string, unknown> | null;
  message: string;
};

export type LmsAuditMatrixCellDto = {
  kelas: string | null;
  activity_type: string;
  cmid: number | null;
  status: 'OK' | 'ERROR' | 'WARNING' | 'MISSING' | 'SKIPPED';
  findingCount: number;
};

export async function fetchLmsMappings(term?: string): Promise<ServiceResult<LmsCourseMappingDto[]>> {
  return apiFetch<LmsCourseMappingDto[]>('/api/lms-audit/mappings', {
    params: term ? { term } : undefined,
    cache: 'no-store',
  });
}

export async function saveLmsMapping(payload: {
  id_mata_kuliah: string;
  lms_course_id: number;
  lms_shortname?: string | null;
  section_pattern?: string;
}): Promise<ServiceResult<LmsCourseMappingDto>> {
  return apiFetch<LmsCourseMappingDto>('/api/lms-audit/mappings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export type LmsAuditRuleDto = {
  id: string;
  id_mata_kuliah: string;
  activity_type: string;
  modname: 'quiz' | 'assign';
  scope: 'PER_CLASS' | 'PER_COURSE';
  anchor_ref: 'CLASS_START' | 'MODUL_MONDAY';
  open_day_offset: number;
  open_offset_minutes: number;
  close_day_offset: number;
  close_offset_minutes: number | null;
  duration_minutes: number | null;
  attempts_allowed: number | null;
  require_group_restriction: boolean;
};

export type LmsRunDetailDto = {
  run: LmsAuditRunDto;
  findings: LmsAuditFindingDto[];
};

export async function fetchLmsRules(idMataKuliah?: string): Promise<ServiceResult<LmsAuditRuleDto[]>> {
  return apiFetch<LmsAuditRuleDto[]>('/api/lms-audit/rules', {
    params: idMataKuliah ? { id_mata_kuliah: idMataKuliah } : undefined,
    cache: 'no-store',
  });
}

export async function saveLmsRule(payload: {
  id_mata_kuliah: string;
  activity_type: 'TP_ASSIGN' | 'TP_QUIZ' | 'PG_QUIZ' | 'JURNAL_QUIZ' | 'TA_QUIZ' | 'COTS_QUIZ';
  modname: 'quiz' | 'assign';
  scope: 'PER_CLASS' | 'PER_COURSE';
  title_pattern: string;
  anchor_ref: 'CLASS_START' | 'MODUL_MONDAY';
  open_day_offset?: number;
  open_offset_minutes: number;
  close_day_offset?: number;
  close_offset_minutes?: number | null;
  duration_minutes?: number | null;
  attempts_allowed?: number | null;
  require_group_restriction?: boolean;
  require_hidden_restriction?: boolean;
}): Promise<ServiceResult<LmsAuditRuleDto>> {
  return apiFetch<LmsAuditRuleDto>('/api/lms-audit/rules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchLmsAuditRuns(params: {
  term?: string;
  modul?: number;
  id_mata_kuliah?: string;
}): Promise<ServiceResult<LmsAuditRunDto[]>> {
  return apiFetch<LmsAuditRunDto[]>('/api/lms-audit/runs', {
    params: {
      ...(params.term ? { term: params.term } : {}),
      ...(params.modul ? { modul: String(params.modul) } : {}),
      ...(params.id_mata_kuliah ? { id_mata_kuliah: params.id_mata_kuliah } : {}),
    },
    cache: 'no-store',
  });
}

export async function fetchLmsRunDetail(runId: string): Promise<ServiceResult<LmsRunDetailDto>> {
  return apiFetch<LmsRunDetailDto>(`/api/lms-audit/runs/${encodeURIComponent(runId)}`, {
    cache: 'no-store',
  });
}

export type RunLmsAuditCheckPayload = {
  term: string;
  modul: number;
  id_mata_kuliah: string;
  source_mode?: 'MOODLE_REST' | 'API_ANYTHING' | 'HYBRID';
  sectionExists: boolean;
  groups: Record<string, string>;
  activities: Record<string, unknown>[];
  persist?: boolean;
};

export type RunLmsAuditCheckResultDto = {
  runId: string | null;
  status: 'OK' | 'HAS_ISSUES' | 'ERROR';
  summary: LmsAuditSummaryDto;
  findings: LmsAuditFindingDto[];
  matrix: LmsAuditMatrixCellDto[];
};

export async function runLmsAuditCheck(
  payload: RunLmsAuditCheckPayload,
): Promise<ServiceResult<RunLmsAuditCheckResultDto>> {
  return apiFetch<RunLmsAuditCheckResultDto>('/api/lms-audit/check', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchAndCheckLmsAudit(payload: {
  term: string;
  modul: number;
  id_mata_kuliah: string;
  courseId: number;
  moodleSession: string;
}): Promise<ServiceResult<RunLmsAuditCheckResultDto>> {
  return apiFetch<RunLmsAuditCheckResultDto>('/api/lms-audit/fetch-and-check', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
