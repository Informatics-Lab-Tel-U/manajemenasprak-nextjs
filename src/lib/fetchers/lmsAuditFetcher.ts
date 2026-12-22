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

export type LmsAuditScopeDto = {
  unrestricted: boolean;
  allowedPraktikumIds: string[] | null;
  allowedMataKuliahIds: string[] | null;
};

export async function fetchLmsAuditScope(): Promise<ServiceResult<LmsAuditScopeDto>> {
  return apiFetch<LmsAuditScopeDto>('/api/lms-audit/scope', {
    cache: 'no-store',
  });
}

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

export type LmsActivityType =
  | 'TP_ASSIGN'
  | 'TP_QUIZ'
  | 'PG_QUIZ'
  | 'JURNAL_QUIZ'
  | 'TA_QUIZ'
  | 'COTS_QUIZ'
  | 'COTS_INFO';

export type LmsTitleMatchSpec = {
  mode: 'keywords' | 'regex';
  keywords?: string[];
  bilingualModul?: boolean;
  requireGroup?: boolean;
  requireGroupPrefix?: boolean;
  regex?: string;
};

export type LmsAuditRuleDto = {
  id?: string;
  id_mata_kuliah?: string;
  activity_type: LmsActivityType;
  modname: 'quiz' | 'assign';
  scope: 'PER_CLASS' | 'PER_COURSE';
  title_pattern: string;
  title_match?: LmsTitleMatchSpec | null;
  extra_config?: Record<string, unknown> | null;
  anchor_ref: 'CLASS_START' | 'MODUL_MONDAY';
  open_day_offset: number;
  open_offset_minutes: number;
  close_day_offset: number;
  close_offset_minutes: number | null;
  duration_minutes: number | null;
  restrict_open_offset_minutes?: number | null;
  restrict_close_offset_minutes?: number | null;
  time_limit_minutes?: number | null;
  attempts_allowed: number | null;
  require_password?: boolean;
  pair_password_with?: string | null;
  require_group_restriction: boolean;
  require_hidden_restriction?: boolean;
  is_active?: boolean;
  source?: 'PRESET' | 'TEMPLATE' | 'COURSE_OVERRIDE' | 'DEFAULT' | 'OVERRIDE';
  template_key?: string | null;
};

export type LmsAuditTemplateDto = {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  schema_version: number;
  config: {
    schemaVersion?: number;
    match?: { namaIncludes?: string; prodi?: string[] };
    rules: Record<string, Record<string, unknown>>;
  };
  is_system: boolean;
};

export type LmsRunDetailDto = {
  run: LmsAuditRunDto;
  findings: LmsAuditFindingDto[];
};

export type LmsCourseTemplateLinkDto = {
  template_id: string;
  is_default: boolean;
  template: LmsAuditTemplateDto;
};

export type LmsCourseTemplateLinksResultDto = {
  templates: LmsCourseTemplateLinkDto[];
  defaultTemplateId: string | null;
  template: LmsAuditTemplateDto | null;
};

export async function fetchLmsRules(
  idMataKuliah?: string,
  options?: { effective?: boolean; templateId?: string | null },
): Promise<ServiceResult<LmsAuditRuleDto[]>> {
  return apiFetch<LmsAuditRuleDto[]>('/api/lms-audit/rules', {
    params: {
      ...(idMataKuliah ? { id_mata_kuliah: idMataKuliah } : {}),
      ...(options?.effective ? { effective: '1' } : {}),
      ...(options?.templateId ? { template_id: options.templateId } : {}),
    },
    cache: 'no-store',
  });
}

export async function saveLmsRule(payload: {
  id_mata_kuliah: string;
  activity_type: LmsActivityType;
  modname: 'quiz' | 'assign';
  scope: 'PER_CLASS' | 'PER_COURSE';
  title_pattern: string;
  title_match?: LmsTitleMatchSpec | null;
  extra_config?: Record<string, unknown> | null;
  anchor_ref: 'CLASS_START' | 'MODUL_MONDAY';
  open_day_offset?: number;
  open_offset_minutes: number;
  close_day_offset?: number;
  close_offset_minutes?: number | null;
  duration_minutes?: number | null;
  restrict_open_offset_minutes?: number | null;
  restrict_close_offset_minutes?: number | null;
  time_limit_minutes?: number | null;
  attempts_allowed?: number | null;
  require_password?: boolean;
  pair_password_with?: string | null;
  require_group_restriction?: boolean;
  require_hidden_restriction?: boolean;
  is_active?: boolean;
}): Promise<ServiceResult<LmsAuditRuleDto>> {
  return apiFetch<LmsAuditRuleDto>('/api/lms-audit/rules', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteLmsRule(id: string): Promise<ServiceResult<{ deleted: number }>> {
  return apiFetch<{ deleted: number }>(`/api/lms-audit/rules/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function importLmsRulesJson(payload: {
  id_mata_kuliah: string;
  rules: Array<Omit<Parameters<typeof saveLmsRule>[0], 'id_mata_kuliah'>>;
}): Promise<ServiceResult<LmsAuditRuleDto[]>> {
  return apiFetch<LmsAuditRuleDto[]>('/api/lms-audit/rules/import-json', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export type LmsInferOutlierDto = {
  activity_type: string;
  cmid: number;
  name: string;
  kelas: string | null;
  field: string;
  expected: number | string | boolean | null;
  actual: number | string | boolean | null;
};

export type LmsInferRulesResultDto = {
  rules: Array<LmsAuditRuleDto & { matchedCount: number; confidence: number }>;
  outliers: LmsInferOutlierDto[];
  warnings: string[];
  unclassified: Array<{ cmid: number; name: string; modname: string }>;
};

export async function inferLmsRules(payload: {
  term: string;
  modul: number;
  id_mata_kuliah: string;
  groups: Record<string, string>;
  activities: Record<string, unknown>[];
}): Promise<ServiceResult<LmsInferRulesResultDto>> {
  return apiFetch<LmsInferRulesResultDto>('/api/lms-audit/rules/infer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchLmsTemplates(): Promise<ServiceResult<LmsAuditTemplateDto[]>> {
  return apiFetch<LmsAuditTemplateDto[]>('/api/lms-audit/templates', {
    cache: 'no-store',
  });
}

export async function fetchCourseTemplateLinks(
  idMataKuliah: string,
): Promise<ServiceResult<LmsCourseTemplateLinksResultDto>> {
  return apiFetch<LmsCourseTemplateLinksResultDto>('/api/lms-audit/template-link', {
    params: { id_mata_kuliah: idMataKuliah },
    cache: 'no-store',
  });
}

export async function saveCourseTemplateLinks(payload: {
  id_mata_kuliah: string;
  template_ids: string[];
  default_template_id: string | null;
}): Promise<ServiceResult<{ linked: boolean } & LmsCourseTemplateLinksResultDto>> {
  return apiFetch<{ linked: boolean } & LmsCourseTemplateLinksResultDto>(
    '/api/lms-audit/template-link',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function saveLmsTemplate(payload: {
  id?: string;
  key: string;
  name: string;
  description?: string | null;
  config: LmsAuditTemplateDto['config'];
}): Promise<ServiceResult<LmsAuditTemplateDto>> {
  return apiFetch<LmsAuditTemplateDto>('/api/lms-audit/templates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteLmsTemplate(id: string): Promise<ServiceResult<{ deleted: number }>> {
  return apiFetch<{ deleted: number }>(`/api/lms-audit/templates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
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
  template_id?: string | null;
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
  template_id?: string | null;
  courseId: number;
  moodleSession: string;
}): Promise<ServiceResult<RunLmsAuditCheckResultDto>> {
  return apiFetch<RunLmsAuditCheckResultDto>('/api/lms-audit/fetch-and-check', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
