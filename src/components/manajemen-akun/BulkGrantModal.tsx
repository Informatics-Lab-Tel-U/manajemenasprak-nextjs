'use client';

import * as React from 'react';
import { useDropzone } from 'react-dropzone';
import { toast } from 'sonner';
import {
  Upload,
  Download,
  FileText,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Praktikum } from '@/types/database';
import type { Role } from '@/config/rbac';
import { useTermStore } from '@/store/useTermStore';
import { downloadTemplate, parseSpreadsheet } from '@/lib/spreadsheet';
import { cn } from '@/lib/utils';

interface AppOption {
  id: string;
  slug: string;
  name: string;
}

interface ParsedEntry {
  email: string;
  note?: string;
  valid: boolean;
  reason?: string;
}

interface BulkGrantSummary {
  total: number;
  pre_granted: number;
  granted_existing: number;
  updated: number;
  skipped_existing: number;
  skipped_invalid: number;
  results: Array<{
    email: string;
    app_slug: string;
    role: string;
    outcome: string;
    reason?: string;
  }>;
}

interface BulkGrantModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

const DEFAULT_APPS: AppOption[] = [
  { id: 'default-asprak', slug: 'manajemenasprak', name: 'Manajemen Asprak' },
  { id: 'default-logbook', slug: 'intern-logbook', name: 'Intern Logbook' },
];

const APP_ROLE_OPTIONS: Record<string, Array<{ value: Role; label: string }>> = {
  manajemenasprak: [
    { value: 'ASPRAK', label: 'Asisten Praktikum' },
    { value: 'ASPRAK_KOOR', label: 'Koordinator Asprak' },
    { value: 'ASLAB', label: 'Asisten Laboratorium' },
    { value: 'ADMIN', label: 'Administrator' },
  ],
  'intern-logbook': [
    { value: 'INTERN', label: 'Intern' },
    { value: 'ASLAB', label: 'Asisten Laboratorium (Reviewer)' },
    { value: 'ADMIN', label: 'Administrator Logbook' },
  ],
};

const ALLOWED_DOMAINS = ['student.telkomuniversity.ac.id', 'telkomuniversity.ac.id'];

function parseEntries(rawText: string): ParsedEntry[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const entries: ParsedEntry[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (i === 0 && /^email\b/i.test(line)) {
      continue;
    }

    const parts = line.split(/[,\t;]/).map((p) => p.trim().replace(/^"|"$/g, ''));
    const rawEmail = (parts[0] ?? '').toLowerCase();
    const note = parts[1] || undefined;

    if (!rawEmail) continue;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      entries.push({ email: rawEmail, note, valid: false, reason: 'Format invalid' });
      continue;
    }

    const domain = rawEmail.split('@').pop() ?? '';
    if (!ALLOWED_DOMAINS.includes(domain)) {
      entries.push({ email: rawEmail, note, valid: false, reason: 'Bukan domain Tel-U' });
      continue;
    }

    if (seen.has(rawEmail)) {
      entries.push({ email: rawEmail, note, valid: false, reason: 'Duplikat' });
      continue;
    }

    seen.add(rawEmail);
    entries.push({ email: rawEmail, note, valid: true });
  }

  return entries;
}

export function BulkGrantModal({ open, onOpenChange, onSuccess }: BulkGrantModalProps) {
  const { activeTerm } = useTermStore();
  const [apps, setApps] = React.useState<AppOption[]>(DEFAULT_APPS);
  const [selectedApp, setSelectedApp] = React.useState<string>('manajemenasprak');
  const [selectedRole, setSelectedRole] = React.useState<Role>('ASPRAK');
  const [praktikumList, setPraktikumList] = React.useState<Praktikum[]>([]);
  const [selectedPraktikumId, setSelectedPraktikumId] = React.useState<string>('');
  const [inputMode, setInputMode] = React.useState<'upload' | 'paste'>('upload');
  const [uploadedFileName, setUploadedFileName] = React.useState<string | null>(null);
  const [isParsingFile, setIsParsingFile] = React.useState(false);
  const [rawText, setRawText] = React.useState('');
  const [batchNote, setBatchNote] = React.useState('');
  const [overwriteExisting, setOverwriteExisting] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [summary, setSummary] = React.useState<BulkGrantSummary | null>(null);

  React.useEffect(() => {
    if (!open) return;

    setSummary(null);
    const controller = new AbortController();

    async function loadOptions() {
      try {
        const [appsRes, praktikumRes] = await Promise.all([
          fetch('/api/admin/app-roles/apps', { signal: controller.signal }),
          fetch('/api/praktikum?action=all', { signal: controller.signal }),
        ]);

        if (appsRes.ok) {
          const appsJson = await appsRes.json();
          if (appsJson?.ok && Array.isArray(appsJson.data) && appsJson.data.length > 0) {
            setApps(appsJson.data);
          }
        }
        if (praktikumRes.ok) {
          const pJson = await praktikumRes.json();
          if (pJson?.ok && Array.isArray(pJson.data)) {
            setPraktikumList(pJson.data);
          }
        }
      } catch {
        // Keep default options when lookup fails during modal open.
      }
    }

    loadOptions();
    return () => controller.abort();
  }, [open]);

  const roleOptions = React.useMemo(() => {
    return (
      APP_ROLE_OPTIONS[selectedApp] ?? [
        { value: 'ASPRAK', label: 'Asisten Praktikum' },
        { value: 'INTERN', label: 'Intern' },
        { value: 'ASLAB', label: 'Asisten Laboratorium' },
        { value: 'ADMIN', label: 'Administrator' },
      ]
    );
  }, [selectedApp]);

  React.useEffect(() => {
    if (!roleOptions.some((opt) => opt.value === selectedRole)) {
      setSelectedRole(roleOptions[0]?.value ?? 'ASPRAK');
      setSelectedPraktikumId('');
    }
  }, [roleOptions, selectedRole]);

  const parsedEntries = React.useMemo(() => parseEntries(rawText), [rawText]);
  const validEntries = React.useMemo(
    () => parsedEntries.filter((e) => e.valid),
    [parsedEntries]
  );
  const invalidEntries = React.useMemo(
    () => parsedEntries.filter((e) => !e.valid),
    [parsedEntries]
  );

  const filteredPraktikum = React.useMemo(() => {
    if (!activeTerm) return praktikumList;
    const matches = praktikumList.filter((p) => p.tahun_ajaran === activeTerm);
    return matches.length > 0 ? matches : praktikumList;
  }, [praktikumList, activeTerm]);

  const processFile = React.useCallback(async (file: File) => {
    setIsParsingFile(true);
    try {
      const matrix = await parseSpreadsheet(file);
      if (!Array.isArray(matrix) || matrix.length === 0) {
        toast.error('File kosong.');
        return;
      }

      const firstRow: string[] = (matrix[0] ?? []).map((cell: unknown) =>
        String(cell ?? '').trim().toLowerCase()
      );
      const emailIdx = firstRow.findIndex((h: string) => h.includes('email'));
      const groupIdx = firstRow.findIndex(
        (h: string) =>
          h.includes('grup') || h.includes('group') || h.includes('note') || h.includes('catatan')
      );
      const hasHeader = emailIdx !== -1;

      const resolvedEmailIdx = hasHeader ? emailIdx : 0;
      const resolvedGroupIdx = hasHeader ? groupIdx : 1;
      const dataRows = hasHeader ? matrix.slice(1) : matrix;

      const lines = dataRows
        .map((row: unknown[]) => {
          const email = String(row?.[resolvedEmailIdx] ?? '').trim();
          const group =
            resolvedGroupIdx >= 0 ? String(row?.[resolvedGroupIdx] ?? '').trim() : '';
          if (!email) return '';
          return group ? `${email},${group}` : email;
        })
        .filter(Boolean);

      if (lines.length === 0) {
        toast.error('Tidak ada email ditemukan.');
        return;
      }

      setUploadedFileName(file.name);
      setRawText(lines.join('\n'));
      toast.success(`${lines.length} baris dimuat.`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal membaca file.');
    } finally {
      setIsParsingFile(false);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (acceptedFiles) => {
      const file = acceptedFiles[0];
      if (file) void processFile(file);
    },
    accept: {
      'text/csv': ['.csv'],
      'text/plain': ['.txt'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
    },
    maxFiles: 1,
    disabled: isSubmitting || isParsingFile,
  });

  function handleReset() {
    setRawText('');
    setUploadedFileName(null);
    setBatchNote('');
    setSelectedPraktikumId('');
    setOverwriteExisting(false);
    setSummary(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (validEntries.length === 0) {
      toast.error('Masukkan minimal 1 email Telkom University yang valid.');
      return;
    }

    if (selectedApp === 'manajemenasprak' && selectedRole === 'ASPRAK_KOOR' && !selectedPraktikumId) {
      toast.error('Pilih praktikum untuk Koordinator Asprak.');
      return;
    }

    setIsSubmitting(true);
    try {
      const items = validEntries.map((entry) => ({
        email: entry.email,
        app_slug: selectedApp,
        role: selectedRole,
        praktikum_id:
          selectedApp === 'manajemenasprak' && selectedRole === 'ASPRAK_KOOR'
            ? selectedPraktikumId
            : undefined,
        note: entry.note || batchNote.trim() || undefined,
      }));

      const res = await fetch('/api/admin/access-grants/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, overwriteExisting }),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Gagal memproses bulk grant.');
      }

      const data = json.data as BulkGrantSummary;
      setSummary(data);

      const appliedCount = data.pre_granted + data.granted_existing + data.updated;
      if (appliedCount > 0) {
        toast.success(`${appliedCount} akses diproses.`);
        onSuccess();
      } else {
        toast.warning('Tidak ada akses baru yang diterapkan.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Gagal memproses bulk grant.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[min(800px,92vh)] flex-col gap-0 p-0 sm:max-w-lg">
        <DialogHeader className="contents space-y-0 text-left">
          <DialogTitle className="border-b px-6 py-4 flex items-center gap-2">
            <Upload size={18} />
            Bulk Grant
          </DialogTitle>
          <DialogDescription className="sr-only">
            Bulk grant akses platform dan role untuk akun Microsoft
          </DialogDescription>

          <ScrollArea className="flex max-h-full flex-col overflow-hidden">
            {summary ? (
              <div className="space-y-4 px-6 py-5 text-foreground">
                <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <p className="text-sm font-medium">Ringkasan Hasil</p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Pre-Grant</p>
                      <p className="text-base font-semibold tabular-nums">{summary.pre_granted}</p>
                    </div>
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Aktif</p>
                      <p className="text-base font-semibold tabular-nums">{summary.granted_existing}</p>
                    </div>
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Diperbarui</p>
                      <p className="text-base font-semibold tabular-nums">{summary.updated}</p>
                    </div>
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Dilewati</p>
                      <p className="text-base font-semibold tabular-nums">{summary.skipped_existing}</p>
                    </div>
                    <div className="rounded-md border bg-background p-2.5">
                      <p className="text-muted-foreground">Invalid</p>
                      <p className="text-base font-semibold tabular-nums">{summary.skipped_invalid}</p>
                    </div>
                  </div>
                </div>

                <div className="max-h-60 overflow-y-auto rounded-md border divide-y text-xs">
                  {summary.results.map((item, idx) => (
                    <div
                      key={`${item.email}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium font-mono truncate">{item.email || '(kosong)'}</p>
                        {item.reason && <p className="text-muted-foreground">{item.reason}</p>}
                      </div>
                      <Badge
                        variant={
                          item.outcome === 'SKIPPED_INVALID'
                            ? 'destructive'
                            : item.outcome === 'SKIPPED_EXISTING'
                            ? 'outline'
                            : 'secondary'
                        }
                        className="shrink-0"
                      >
                        {item.outcome === 'PRE_GRANTED'
                          ? 'Menunggu'
                          : item.outcome === 'GRANTED_EXISTING'
                          ? 'Aktif'
                          : item.outcome === 'UPDATED'
                          ? 'Update'
                          : item.outcome === 'SKIPPED_EXISTING'
                          ? 'Dilewati'
                          : 'Invalid'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <form id="bulk-grant-form" onSubmit={handleSubmit} className="space-y-5 px-6 py-5 text-foreground">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="bulk-app">Platform</Label>
                    <Select value={selectedApp} onValueChange={setSelectedApp} disabled={isSubmitting}>
                      <SelectTrigger id="bulk-app" className="w-full">
                        <SelectValue placeholder="Pilih platform" />
                      </SelectTrigger>
                      <SelectContent>
                        {apps.map((app) => (
                          <SelectItem key={app.slug} value={app.slug}>
                            {app.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="bulk-role">Role</Label>
                    <Select
                      value={selectedRole}
                      onValueChange={(v) => setSelectedRole(v as Role)}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger id="bulk-role" className="w-full">
                        <SelectValue placeholder="Pilih role" />
                      </SelectTrigger>
                      <SelectContent>
                        {roleOptions.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {selectedApp === 'manajemenasprak' && selectedRole === 'ASPRAK_KOOR' && (
                  <div className="space-y-1.5">
                    <Label htmlFor="bulk-praktikum">Praktikum *</Label>
                    <Select
                      value={selectedPraktikumId}
                      onValueChange={setSelectedPraktikumId}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger id="bulk-praktikum" className="w-full">
                        <SelectValue placeholder="Pilih praktikum" />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredPraktikum.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.nama} ({p.tahun_ajaran})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <Tabs
                  value={inputMode}
                  onValueChange={(v) => setInputMode(v as 'upload' | 'paste')}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <TabsList className="h-8">
                      <TabsTrigger value="upload" className="text-xs px-3">
                        Upload File
                      </TabsTrigger>
                      <TabsTrigger value="paste" className="text-xs px-3">
                        Paste Email
                      </TabsTrigger>
                    </TabsList>
                    {uploadedFileName && inputMode === 'upload' && (
                      <span className="text-xs text-muted-foreground flex items-center gap-1 truncate max-w-[180px]">
                        <FileText size={12} className="shrink-0" />
                        <span className="truncate">{uploadedFileName}</span>
                      </span>
                    )}
                  </div>

                  <TabsContent value="upload" className="space-y-3 mt-0">
                    <div
                      {...getRootProps()}
                      className={cn(
                        'border-2 border-dashed rounded-lg p-8 text-center transition-all',
                        isParsingFile
                          ? 'border-border/60 bg-muted/10 cursor-wait'
                          : isDragActive
                          ? 'border-primary bg-primary/5 cursor-copy'
                          : 'border-border bg-transparent hover:border-primary/50 cursor-pointer'
                      )}
                    >
                      <input {...getInputProps()} id="bulk-grant-file" />
                      {isParsingFile ? (
                        <div className="py-2 flex flex-col items-center justify-center space-y-2">
                          <Spinner className="size-6 text-muted-foreground" />
                          <p className="text-xs text-muted-foreground">Membaca file...</p>
                        </div>
                      ) : (
                        <>
                          <FileSpreadsheet size={38} className="mb-3 mx-auto text-muted-foreground" />
                          {isDragActive ? (
                            <p className="text-primary font-semibold text-sm">Drop file di sini...</p>
                          ) : (
                            <div className="space-y-1">
                              <p className="font-medium text-sm">Drag &amp; drop file CSV/XLSX di sini</p>
                              <p className="text-xs text-muted-foreground">
                                atau klik untuk pilih file (.csv, .xlsx)
                              </p>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="bg-muted/30 p-4 rounded-lg border border-border/50">
                      <p className="text-xs text-muted-foreground mb-2 font-medium">
                        Format Kolom:
                      </p>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {['email', 'grup (opsional)'].map((col) => (
                          <span
                            key={col}
                            className="text-[10px] bg-background border px-1.5 py-0.5 rounded font-mono text-muted-foreground"
                          >
                            {col}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-3 pt-2 border-t border-border/50">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <Download size={12} />
                          Download Template:
                        </span>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs px-2 gap-1.5 bg-background"
                            onClick={() => downloadTemplate('access-grants', 'csv')}
                            disabled={isSubmitting}
                          >
                            <FileText size={12} className="text-sky-500" />
                            CSV
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs px-2 gap-1.5 bg-background"
                            onClick={() => downloadTemplate('access-grants', 'xlsx')}
                            disabled={isSubmitting}
                          >
                            <FileSpreadsheet size={12} className="text-emerald-500" />
                            XLSX
                          </Button>
                        </div>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="paste" className="space-y-1.5 mt-0">
                    <Textarea
                      id="bulk-emails"
                      value={rawText}
                      onChange={(e) => {
                        setRawText(e.target.value);
                        setUploadedFileName(null);
                      }}
                      disabled={isSubmitting}
                      rows={6}
                      placeholder={'nama@student.telkomuniversity.ac.id\nnama2@student.telkomuniversity.ac.id,ASLAB 2627'}
                      className="font-mono text-xs"
                    />
                  </TabsContent>
                </Tabs>

                <div className="space-y-1.5">
                  <Label htmlFor="bulk-note">Grup (opsional)</Label>
                  <Input
                    id="bulk-note"
                    value={batchNote}
                    onChange={(e) => setBatchNote(e.target.value)}
                    disabled={isSubmitting}
                    placeholder="ASLAB 2627"
                  />
                </div>

                <div className="flex items-center justify-between rounded-md border px-3.5 py-2.5">
                  <Label htmlFor="bulk-overwrite" className="text-sm font-normal cursor-pointer">
                    Timpa role yang sudah ada
                  </Label>
                  <Switch
                    id="bulk-overwrite"
                    checked={overwriteExisting}
                    onCheckedChange={setOverwriteExisting}
                    disabled={isSubmitting}
                  />
                </div>

                {parsedEntries.length > 0 && (
                  <div className="rounded-md border p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-medium">Pratinjau</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="tabular-nums">
                          {validEntries.length} valid
                        </Badge>
                        {invalidEntries.length > 0 && (
                          <Badge variant="destructive" className="tabular-nums">
                            {invalidEntries.length} ditolak
                          </Badge>
                        )}
                      </div>
                    </div>

                    {invalidEntries.length > 0 && (
                      <div className="max-h-24 overflow-y-auto rounded border bg-muted/30 divide-y text-[11px]">
                        {invalidEntries.slice(0, 10).map((item, idx) => (
                          <div
                            key={`${item.email}-${idx}`}
                            className="flex items-center gap-2 px-2.5 py-1.5 text-destructive"
                          >
                            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate font-mono">{item.email}</span>
                            <span className="ml-auto text-muted-foreground shrink-0">
                              {item.reason}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </form>
            )}
          </ScrollArea>
        </DialogHeader>

        <DialogFooter className="border-t px-6 py-4 sm:justify-between">
          {summary ? (
            <>
              <Button type="button" variant="outline" onClick={handleReset}>
                Grant Lagi
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)}>
                Selesai
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="bulk-grant-form"
                disabled={isSubmitting || validEntries.length === 0}
              >
                {isSubmitting ? (
                  <>
                    <Spinner className="mr-2 h-4 w-4" />
                    Memproses...
                  </>
                ) : validEntries.length > 0 ? (
                  `Grant ${validEntries.length} Akun`
                ) : (
                  'Grant'
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
