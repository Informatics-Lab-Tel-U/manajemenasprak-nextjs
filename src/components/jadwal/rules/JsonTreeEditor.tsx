'use client';

import { useState } from 'react';
import {
  Braces,
  Check,
  ChevronDown,
  ChevronRight,
  Hash,
  List,
  Plus,
  ToggleLeft,
  Type,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { minutesToTimeInput, RULE_PRESETS, type EditableRuleType } from '@/lib/lmsAuditRules';

export type JsonValueType = 'string' | 'number' | 'boolean' | 'array' | 'object';
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

type FieldSchema = {
  label: string;
  type: JsonValueType;
  defaultValue: JsonValue;
  hint?: string;
  options?: Array<{ value: string; label: string }>;
};

const RULE_FIELD_SCHEMAS: Record<string, FieldSchema> = {
  activity_type: {
    label: 'Tipe aktivitas',
    type: 'string',
    defaultValue: 'JURNAL_QUIZ',
    hint: 'Kategori aktivitas LMS yang diaudit',
  },
  modname: {
    label: 'Jenis Moodle',
    type: 'string',
    defaultValue: 'quiz',
    options: [
      { value: 'quiz', label: 'Quiz' },
      { value: 'assign', label: 'Assignment' },
    ],
  },
  scope: {
    label: 'Cakupan',
    type: 'string',
    defaultValue: 'PER_CLASS',
    hint: 'Dicek per kelas atau 1 aktivitas per course',
    options: [
      { value: 'PER_CLASS', label: 'Per kelas' },
      { value: 'PER_COURSE', label: 'Per course' },
    ],
  },
  anchor_ref: {
    label: 'Patokan waktu',
    type: 'string',
    defaultValue: 'CLASS_START',
    hint: 'Dasar perhitungan hari dan jam buka/tutup',
    options: [
      { value: 'CLASS_START', label: 'Jam mulai kelas' },
      { value: 'MODUL_MONDAY', label: 'Senin minggu modul' },
    ],
  },
  open_day_offset: {
    label: 'Hari buka (H+/-)',
    type: 'number',
    defaultValue: 0,
    hint: 'Selisih hari dari patokan waktu',
  },
  open_offset_minutes: {
    label: 'Offset buka (mnt)',
    type: 'number',
    defaultValue: 10,
    hint: 'Menit setelah patokan waktu',
  },
  close_day_offset: {
    label: 'Hari tutup (H+/-)',
    type: 'number',
    defaultValue: 0,
    hint: 'Selisih hari dari patokan waktu',
  },
  close_offset_minutes: {
    label: 'Offset tutup (mnt)',
    type: 'number',
    defaultValue: 360,
    hint: 'Kosongkan jika memakai Durasi (mnt)',
  },
  duration_minutes: {
    label: 'Durasi (mnt)',
    type: 'number',
    defaultValue: 100,
    hint: 'Lama buka setelah waktu mulai',
  },
  restrict_open_offset_minutes: {
    label: 'Restrict buka (mnt)',
    type: 'number',
    defaultValue: 10,
    hint: 'Opsional bila beda dengan waktu buka',
  },
  restrict_close_offset_minutes: {
    label: 'Restrict tutup (mnt)',
    type: 'number',
    defaultValue: 110,
    hint: 'Opsional bila beda dengan waktu tutup',
  },
  time_limit_minutes: {
    label: 'Time limit (mnt)',
    type: 'number',
    defaultValue: 90,
    hint: 'Batas durasi pengerjaan quiz di LMS',
  },
  attempts_allowed: {
    label: 'Maks attempt',
    type: 'number',
    defaultValue: 1,
    hint: 'Maksimal percobaan mahasiswa',
  },
  title_pattern: {
    label: 'Kata kunci judul',
    type: 'string',
    defaultValue: '',
    hint: 'Otomatis diubah ke regex bilingual saat ditambah/dihapus',
  },
  require_group_restriction: {
    label: 'Restrict grup',
    type: 'boolean',
    defaultValue: true,
    hint: 'Harus dibatasi ke grup kelas di LMS',
  },
  require_hidden_restriction: {
    label: 'Mata dicoret',
    type: 'boolean',
    defaultValue: true,
    hint: 'Icon mata restrict access wajib dicoret',
  },
  require_password: {
    label: 'Wajib password',
    type: 'boolean',
    defaultValue: false,
    hint: 'Quiz wajib memiliki password',
  },
  pair_password_with: {
    label: 'Samakan password',
    type: 'string',
    defaultValue: 'JURNAL_QUIZ',
    hint: 'Hash password harus sama dengan aktivitas ini',
  },
  is_active: {
    label: 'Aktif diaudit',
    type: 'boolean',
    defaultValue: true,
    hint: 'Matikan jika mata kuliah tidak memakai aktivitas ini',
  },
};

const EXTRA_KEY_LABELS: Record<string, string> = {
  rules: 'Daftar aturan',
  title_match: 'Pengaturan judul',
  keywords: 'Kata kunci',
  bilingualModul: 'Dukung EN (Module)',
  requireGroup: 'Wajib nama kelas',
  requireGroupPrefix: 'Awalan [Kelas]',
  extra_config: 'Config tambahan',
};

const TYPE_LABELS: Record<JsonValueType, string> = {
  string: 'Teks',
  number: 'Angka',
  boolean: 'Ya/Tdk',
  array: 'List',
  object: 'Grup',
};

const DAY_NAMES: Record<number, string> = {
  [-3]: 'Jumat',
  [-2]: 'Sabtu',
  [-1]: 'Minggu',
  0: 'Senin',
  1: 'Selasa',
  2: 'Rabu',
  3: 'Kamis',
  4: 'Jumat',
  5: 'Sabtu',
  6: 'Minggu',
};

const CUSTOM_KEY_OPTION = '__CUSTOM__';

function getFriendlyLabel(key: string | number): string | undefined {
  if (typeof key !== 'string') return undefined;
  return RULE_FIELD_SCHEMAS[key]?.label ?? EXTRA_KEY_LABELS[key];
}

function getDynamicHint(
  rawKey: string | number,
  value: JsonValue,
  parentRule?: Record<string, JsonValue> | null,
): string | undefined {
  if (typeof rawKey !== 'string') return undefined;
  const anchor = parentRule?.anchor_ref === 'MODUL_MONDAY' ? 'MODUL_MONDAY' : 'CLASS_START';

  if (rawKey === 'open_day_offset' || rawKey === 'close_day_offset') {
    const num = typeof value === 'number' ? value : null;
    if (anchor === 'MODUL_MONDAY') {
      return num !== null && DAY_NAMES[num]
        ? `${DAY_NAMES[num]} (0 = Senin minggu modul)`
        : '0 = Senin, -3 = Jumat, -2 = Sabtu, -1 = Minggu';
    }
    if (num === 0) return 'Hari yang sama dengan jadwal kelas';
    if (num !== null) return num < 0 ? `${Math.abs(num)} hari sebelum kelas` : `${num} hari sesudah kelas`;
    return '0 = hari sesi kelas';
  }

  if (rawKey === 'open_offset_minutes' || rawKey === 'close_offset_minutes') {
    const num = typeof value === 'number' ? value : null;
    if (anchor === 'MODUL_MONDAY') {
      return num !== null
        ? `Pukul ${minutesToTimeInput(num)} WIB`
        : 'Dalam menit dari 00:00 (mis. 1080 = 18:00, 360 = 06:00)';
    }
    if (rawKey === 'close_offset_minutes' && value === null) {
      return 'Kosong = ikut Durasi (mnt)';
    }
    if (num !== null) return `${num >= 0 ? '+' : ''}${num} menit dari jam mulai kelas`;
  }

  return RULE_FIELD_SCHEMAS[rawKey]?.hint;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractKeywordsFromPattern(pattern: string): string[] {
  const unescape = (s: string) =>
    s
      .replace(/\\s\+/g, ' ')
      .replace(/\\s\*/g, ' ')
      .replace(/\\(.)/g, '$1')
      .trim();

  const knownMatch = pattern.match(/\(\?:([^()]+)\)/);
  if (knownMatch) {
    const items = knownMatch[1]
      .split('|')
      .map((part) =>
        part
          .replace(/\s*MODULE?\??\s*\{modul\}/gi, '')
          .replace(/\s*MODUL\[E\]\??\s*\{modul\}/gi, '')
          .replace(/MODULE?\?\s*\{modul\}\s*/gi, '')
          .replace(/\{modul\}\s*/g, '')
          .replace(/MODUL\s*\{modul\}/gi, ''),
      )
      .map(unescape)
      .map((item) => item.replace(/\?+$/, '').trim())
      .filter((item) => item.length > 0 && (!/^[A-Z0-9-]+$/i.test(item) || item.length > 1))
      .filter((item) => !/^(?:MODULE?|MODUL)$/i.test(item));
    return [...new Set(items)];
  }
  const tpMatch = pattern.match(/\b(TP)\b/i);
  if (tpMatch) return ['TP'];
  return [];
}

function compileKeywordsToPattern(keywords: string[], parentRule?: Record<string, JsonValue> | null): string {
  const clean = keywords.map((k) => k.trim()).filter(Boolean);
  if (clean.length === 0) return '';
  const kwGroup = `(?:${clean.map(escapeRegex).join('|')})`;
  const scope = parentRule?.scope;
  const anchor = parentRule?.anchor_ref;

  if (scope === 'PER_COURSE') {
    return `^${kwGroup}\\s+MODUL[E]?\\s*{modul}\\b`;
  }
  if (anchor === 'MODUL_MONDAY') {
    return `${kwGroup}\\b.*Modul[e]?\\s*{modul}\\b.*(?:^|\\s|\\[){group}(?:\\]|\\s|$)`;
  }
  return `^\\[{group}\\]\\s*(?:${kwGroup}\\s+MODUL[E]?\\s*{modul}|MODULE?\\s*{modul}\\s+${kwGroup})\\b`;
}

function KeywordPatternField({
  value,
  parentRule,
  onChange,
}: {
  value: string;
  parentRule?: Record<string, JsonValue> | null;
  onChange: (nextPattern: string) => void;
}) {
  const [input, setInput] = useState('');
  const [rawMode, setRawMode] = useState(false);
  const keywords = extractKeywordsFromPattern(value);

  const addKeyword = () => {
    const kw = input.trim();
    if (!kw) return;
    if (keywords.some((k) => k.toLowerCase() === kw.toLowerCase())) {
      setInput('');
      return;
    }
    onChange(compileKeywordsToPattern([...keywords, kw], parentRule));
    setInput('');
  };

  const removeKeyword = (kw: string) => {
    onChange(
      compileKeywordsToPattern(
        keywords.filter((item) => item !== kw),
        parentRule,
      ),
    );
  };

  if (rawMode) {
    return (
      <div className="w-full space-y-1.5">
        <div className="flex items-center gap-2">
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label="Regex pola judul"
            className="h-8 flex-1 font-mono text-xs"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs text-muted-foreground"
            onClick={() => setRawMode(false)}
          >
            Badge
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {keywords.map((kw) => (
          <Badge key={kw} variant="secondary" className="h-6 gap-1 pr-1 text-xs font-normal">
            <span>{kw}</span>
            <button
              type="button"
              onClick={() => removeKeyword(kw)}
              className="rounded-sm p-0.5 text-muted-foreground hover:text-destructive"
              aria-label={`Hapus kata ${kw}`}
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          </Badge>
        ))}
        <div className="flex min-w-[140px] flex-1 items-center gap-1.5">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addKeyword();
              }
            }}
            placeholder="Tambah kata..."
            className="h-7 text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-7 w-7 shrink-0"
            aria-label="Tambah kata kunci"
            onClick={addKeyword}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 shrink-0 px-2 text-xs text-muted-foreground"
            onClick={() => setRawMode(true)}
          >
            Regex
          </Button>
        </div>
      </div>
    </div>
  );
}

function detectType(val: JsonValue, rawKey?: string | number): JsonValueType {
  if (Array.isArray(val)) return 'array';
  if (val !== null && typeof val === 'object') return 'object';
  if (typeof val === 'number') return 'number';
  if (typeof val === 'boolean') return 'boolean';
  if (val === null && typeof rawKey === 'string' && RULE_FIELD_SCHEMAS[rawKey]) {
    return RULE_FIELD_SCHEMAS[rawKey].type;
  }
  return 'string';
}

function TypeIcon({ type }: { type: JsonValueType }) {
  const cls = 'h-3.5 w-3.5 text-muted-foreground';
  if (type === 'string') return <Type className={cls} aria-hidden="true" />;
  if (type === 'number') return <Hash className={cls} aria-hidden="true" />;
  if (type === 'boolean') return <ToggleLeft className={cls} aria-hidden="true" />;
  if (type === 'array') return <List className={cls} aria-hidden="true" />;
  return <Braces className={cls} aria-hidden="true" />;
}

function defaultForType(type: JsonValueType, rawText: string): JsonValue {
  if (type === 'object') return {};
  if (type === 'array') return [];
  if (type === 'boolean') return rawText.toLowerCase() !== 'false' && rawText !== '0';
  if (type === 'number') {
    const num = Number(rawText);
    return Number.isFinite(num) ? num : 0;
  }
  return rawText;
}

function buildStandardRuleObject(type: EditableRuleType): Record<string, JsonValue> {
  const { label: _l, shortLabel: _sl, ...ruleFields } = RULE_PRESETS[type];
  return {
    activity_type: type,
    ...ruleFields,
    is_active: true,
  } as Record<string, JsonValue>;
}

interface AddRuleRowProps {
  existingTypes: Set<string>;
  onAdd: (rule: Record<string, JsonValue>) => void;
  onCancel: () => void;
}

function InlineAddRuleRow({ existingTypes, onAdd, onCancel }: AddRuleRowProps) {
  const available = (Object.keys(RULE_PRESETS) as EditableRuleType[]).filter(
    (k) => !existingTypes.has(k),
  );
  const [selected, setSelected] = useState<EditableRuleType | ''>(available[0] ?? '');

  if (available.length === 0) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
        <span>Semua tipe aktivitas standar sudah ada</span>
        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={onCancel}>
          Tutup
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-2">
      <Select value={selected} onValueChange={(v) => setSelected(v as EditableRuleType)}>
        <SelectTrigger className="h-8 min-w-[200px] flex-1 bg-background text-sm">
          <SelectValue placeholder="Pilih jenis aturan" />
        </SelectTrigger>
        <SelectContent>
          {available.map((key) => (
            <SelectItem key={key} value={key}>
              {RULE_PRESETS[key].label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="icon"
          className="h-8 w-8"
          disabled={!selected}
          aria-label="Tambah aturan terpilih"
          onClick={() => selected && onAdd(buildStandardRuleObject(selected))}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground"
          aria-label="Batal tambah aturan"
          onClick={onCancel}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

interface AddRowProps {
  isArray: boolean;
  existingKeys: Set<string>;
  isRuleObject: boolean;
  onAdd: (key: string | null, value: JsonValue) => void;
  onCancel: () => void;
}

function InlineAddRow({ isArray, existingKeys, isRuleObject, onAdd, onCancel }: AddRowProps) {
  const schemaOptions = isRuleObject
    ? Object.entries(RULE_FIELD_SCHEMAS).filter(([k]) => !existingKeys.has(k))
    : [];

  const [selectedSchema, setSelectedSchema] = useState<string>(
    schemaOptions.length > 0 ? schemaOptions[0][0] : CUSTOM_KEY_OPTION,
  );
  const [customName, setCustomName] = useState('');
  const [type, setType] = useState<JsonValueType>(
    schemaOptions.length > 0 ? schemaOptions[0][1].type : 'string',
  );
  const [val, setVal] = useState(
    schemaOptions.length > 0 ? String(schemaOptions[0][1].defaultValue ?? '') : '',
  );

  const isCustom = !isRuleObject || selectedSchema === CUSTOM_KEY_OPTION;
  const resolvedKey = isArray ? null : isCustom ? customName.trim() : selectedSchema;
  const canSubmit = isArray || Boolean(resolvedKey);
  const needsValueInput = type === 'string' || type === 'number';

  const handleSchemaChange = (nextKey: string) => {
    setSelectedSchema(nextKey);
    if (nextKey === CUSTOM_KEY_OPTION) {
      setType('string');
      setVal('');
      return;
    }
    const schema = RULE_FIELD_SCHEMAS[nextKey];
    if (schema) {
      setType(schema.type);
      setVal(String(schema.defaultValue ?? ''));
    }
  };

  const submit = () => {
    if (!canSubmit) return;
    onAdd(resolvedKey, defaultForType(type, val));
  };

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-2">
      {!isArray && isRuleObject && (
        <Select value={selectedSchema} onValueChange={handleSchemaChange}>
          <SelectTrigger className="h-8 min-w-[160px] flex-1 bg-background text-sm">
            <SelectValue placeholder="Pilih field" />
          </SelectTrigger>
          <SelectContent>
            {schemaOptions.map(([key, schema]) => (
              <SelectItem key={key} value={key}>
                {schema.label}
              </SelectItem>
            ))}
            <SelectItem value={CUSTOM_KEY_OPTION}>Field kustom...</SelectItem>
          </SelectContent>
        </Select>
      )}
      {!isArray && isCustom && (
        <Input
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
          placeholder="nama_field"
          className="h-8 min-w-[120px] flex-1 bg-background text-sm"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
        />
      )}
      {isCustom && (
        <Select value={type} onValueChange={(v) => setType(v as JsonValueType)}>
          <SelectTrigger className="h-8 w-[112px] bg-background text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="string">Teks</SelectItem>
            <SelectItem value="number">Angka</SelectItem>
            <SelectItem value="boolean">Ya / Tidak</SelectItem>
            <SelectItem value="array">List</SelectItem>
            <SelectItem value="object">Grup</SelectItem>
          </SelectContent>
        </Select>
      )}
      {needsValueInput && (
        <Input
          value={val}
          type={type === 'number' ? 'number' : 'text'}
          onChange={(e) => setVal(e.target.value)}
          placeholder={type === 'number' ? '0' : 'Nilai'}
          className="h-8 min-w-[100px] flex-1 bg-background text-sm tabular-nums"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
        />
      )}
      {type === 'boolean' && (
        <div className="flex items-center gap-2 px-2 text-sm text-muted-foreground">
          <Switch
            checked={val !== 'false'}
            onCheckedChange={(checked) => setVal(checked ? 'true' : 'false')}
          />
          <span>{val !== 'false' ? 'Ya' : 'Tidak'}</span>
        </div>
      )}
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="icon"
          className="h-8 w-8"
          disabled={!canSubmit}
          aria-label="Simpan field baru"
          onClick={submit}
        >
          <Check className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground"
          aria-label="Batal tambah field"
          onClick={onCancel}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

interface TreeNodeProps {
  label: string;
  rawKey: string | number;
  value: JsonValue;
  depth: number;
  parentRule?: Record<string, JsonValue> | null;
  onChange: (next: JsonValue) => void;
  onDelete?: () => void;
  defaultOpen?: boolean;
}

function JsonTreeNode({
  label,
  rawKey,
  value,
  depth,
  parentRule,
  onChange,
  onDelete,
  defaultOpen,
}: TreeNodeProps) {
  const type = detectType(value, rawKey);
  const isContainer = type === 'object' || type === 'array';
  const [open, setOpen] = useState(defaultOpen ?? depth < 2);
  const [adding, setAdding] = useState(false);

  const friendlyLabel = getFriendlyLabel(rawKey);
  const displayName = friendlyLabel || label;

  if (isContainer) {
    const entries = Array.isArray(value)
      ? value.map((item, idx) => [String(idx), item] as const)
      : Object.entries(value as Record<string, JsonValue>);

    const isRootRulesArray = depth === 0 && Array.isArray(value);
    const isRuleObject =
      !Array.isArray(value) &&
      typeof (value as Record<string, unknown>).activity_type === 'string';
    const nextParentRule = isRuleObject ? (value as Record<string, JsonValue>) : parentRule;

    const existingKeys = new Set(entries.map(([k]) => k));
    const existingRuleTypes = new Set(
      Array.isArray(value)
        ? value
            .filter((item): item is Record<string, JsonValue> => Boolean(item && typeof item === 'object' && !Array.isArray(item)))
            .map((item) => String(item.activity_type || ''))
        : [],
    );

    const handleChildChange = (childKey: string, nextVal: JsonValue) => {
      if (Array.isArray(value)) {
        const nextArr = [...value];
        nextArr[Number(childKey)] = nextVal;
        onChange(nextArr);
      } else {
        onChange({ ...(value as Record<string, JsonValue>), [childKey]: nextVal });
      }
    };

    const handleChildDelete = (childKey: string) => {
      if (Array.isArray(value)) {
        onChange(value.filter((_, idx) => String(idx) !== childKey));
      } else {
        const nextObj = { ...(value as Record<string, JsonValue>) };
        delete nextObj[childKey];
        onChange(nextObj);
      }
    };

    const handleAddChild = (newKey: string | null, newVal: JsonValue) => {
      if (Array.isArray(value)) {
        onChange([...value, newVal]);
      } else if (newKey) {
        onChange({ ...(value as Record<string, JsonValue>), [newKey]: newVal });
      }
      setAdding(false);
      setOpen(true);
    };

    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 rounded-md px-2 py-2 hover:bg-muted/50 transition-colors">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            {open ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            <span className="truncate text-sm font-medium text-foreground">{displayName}</span>
          </button>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs text-muted-foreground tabular-nums">
              {entries.length} item
            </span>
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                aria-label={`Hapus ${displayName}`}
                onClick={onDelete}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>

        {open && (
          <div className="ml-4 space-y-1 border-l border-border pl-4">
            {entries.map(([k, v]) => {
              const childLabel = Array.isArray(value) ? `Item ${Number(k) + 1}` : k;
              const activityName =
                v !== null &&
                typeof v === 'object' &&
                !Array.isArray(v) &&
                typeof (v as Record<string, unknown>).activity_type === 'string'
                  ? String((v as Record<string, unknown>).activity_type)
                  : childLabel;

              return (
                <JsonTreeNode
                  key={k}
                  rawKey={Array.isArray(value) ? Number(k) : k}
                  label={activityName}
                  value={v}
                  depth={depth + 1}
                  parentRule={nextParentRule}
                  onChange={(next) => handleChildChange(k, next)}
                  onDelete={() => handleChildDelete(k)}
                />
              );
            })}

            {adding ? (
              isRootRulesArray ? (
                <InlineAddRuleRow
                  existingTypes={existingRuleTypes}
                  onAdd={(rule) => handleAddChild(null, rule)}
                  onCancel={() => setAdding(false)}
                />
              ) : (
                <InlineAddRow
                  isArray={Array.isArray(value)}
                  existingKeys={existingKeys}
                  isRuleObject={isRuleObject}
                  onAdd={handleAddChild}
                  onCancel={() => setAdding(false)}
                />
              )
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setAdding(true)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Tambah {isRootRulesArray ? 'aturan' : Array.isArray(value) ? 'item' : 'field'}
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }

  const schemaOptions = typeof rawKey === 'string' ? RULE_FIELD_SCHEMAS[rawKey]?.options : undefined;
  const hint = getDynamicHint(rawKey, value, parentRule);
  const isPatternField = rawKey === 'title_pattern';

  return (
    <div className="space-y-1.5 rounded-md px-2 py-2 hover:bg-muted/40 transition-colors">
      <div className={`flex flex-wrap items-center justify-between gap-3 ${isPatternField ? '' : 'sm:flex-nowrap'}`}>
        <div className={`flex min-w-0 items-center gap-2 ${isPatternField ? 'w-full' : 'sm:w-[44%]'}`}>
          <Badge variant="secondary" className="h-6 shrink-0 gap-1 px-2 text-xs font-normal">
            <TypeIcon type={type} />
            {TYPE_LABELS[type]}
          </Badge>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-foreground" title={String(rawKey)}>
              {displayName}
            </p>
          </div>
          {isPatternField && onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
              aria-label={`Hapus ${displayName}`}
              onClick={onDelete}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>

        <div className={`flex min-w-0 flex-1 items-center gap-2 ${isPatternField ? 'w-full' : 'justify-end'}`}>
          {isPatternField ? (
            <KeywordPatternField
              value={value === null ? '' : String(value)}
              parentRule={parentRule}
              onChange={(next) => onChange(next)}
            />
          ) : schemaOptions ? (
            <Select
              value={value === null ? '' : String(value)}
              onValueChange={(v) => onChange(v)}
            >
              <SelectTrigger className="h-8 w-full max-w-[180px] text-sm" aria-label={displayName}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {schemaOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : type === 'boolean' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{value ? 'Ya' : 'Tidak'}</span>
              <Switch
                checked={Boolean(value)}
                onCheckedChange={(checked) => onChange(checked)}
                aria-label={displayName}
              />
            </div>
          ) : type === 'number' ? (
            <Input
              type="number"
              value={value === null ? '' : String(value)}
              placeholder={value === null ? 'Kosong' : undefined}
              onChange={(e) => {
                if (e.target.value === '') {
                  onChange(null);
                  return;
                }
                const next = Number(e.target.value);
                onChange(Number.isFinite(next) ? next : 0);
              }}
              aria-label={displayName}
              className="h-8 w-full max-w-[140px] text-sm tabular-nums"
            />
          ) : (
            <Input
              value={value === null ? '' : String(value)}
              placeholder={value === null ? 'Kosong' : undefined}
              onChange={(e) => onChange(e.target.value)}
              aria-label={displayName}
              className="h-8 w-full text-sm"
            />
          )}

          {!isPatternField && onDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
              aria-label={`Hapus ${displayName}`}
              onClick={onDelete}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {hint && (
        <p className="pl-1 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

interface JsonTreeEditorProps {
  value: JsonValue;
  onChange: (next: JsonValue) => void;
  rootLabel?: string;
}

export default function JsonTreeEditor({
  value,
  onChange,
  rootLabel = 'Daftar aturan',
}: JsonTreeEditorProps) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <JsonTreeNode
        rawKey="root"
        label={rootLabel}
        value={value}
        depth={0}
        defaultOpen
        onChange={onChange}
      />
    </div>
  );
}
