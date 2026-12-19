'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useIwanPolling } from '@/hooks/useIwanPolling';
import { fetchIwanData } from '@/lib/iwanPolling';
import {
  classifyPattern,
  DEFAULT_FILE_SHARE_DOMAINS,
  MAX_FORBIDDEN_PATTERNS,
  MAX_PATTERN_LENGTH,
  MIN_KEYWORD_WARN_LENGTH,
  parseBlocklistInput,
  PRESET_SUGGESTIONS,
  saveIwanPolicy,
  setNullgenFeedEnabled,
  syncNullgenFeed,
  type IwanFeedConfig,
  type IwanPolicyState,
} from '@/lib/iwanPolicy';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { StatCard } from '@/components/ui/StatCard';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  FilePenLine,
  Globe,
  Plus,
  RefreshCw,
  Search,
  ShieldBan,
  Tag,
  Trash2,
} from 'lucide-react';

const TABLE_EDGE_PADDING =
  '[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4';

const FILE_SHARE_SET = new Set<string>(DEFAULT_FILE_SHARE_DOMAINS);

interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

function TablePagination({
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: TablePaginationProps) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-0">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
        <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
        <Select
          value={`${pageSize}`}
          onValueChange={(value) => {
            onPageSizeChange(Number(value));
            onPageChange(1);
          }}
        >
          <SelectTrigger size="sm" className="w-full sm:w-[70px]">
            <SelectValue placeholder={pageSize} />
          </SelectTrigger>
          <SelectContent side="top">
            <SelectGroup>
              {[10, 20, 30, 50].map((size) => (
                <SelectItem key={size} value={`${size}`}>
                  {size}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end sm:gap-0">
        <div className="order-3 flex w-full items-center justify-center text-sm font-medium tabular-nums sm:order-none sm:w-auto sm:min-w-[120px]">
          Halaman {currentPage} dari {totalPages}
        </div>
        <div className="order-2 flex justify-between gap-2 sm:order-none sm:ml-4 sm:justify-end sm:gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
            className="flex-1 sm:flex-none"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
            <span className="ml-1 hidden sm:inline">Sebelumnya</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage >= totalPages}
            className="flex-1 sm:flex-none"
          >
            <span className="hidden sm:inline">Berikutnya</span>
            <ChevronRight className="h-4 w-4 shrink-0 sm:ml-1" />
          </Button>
        </div>
      </div>
    </div>
  );
}

type TypeFilter = 'ALL' | 'domain' | 'keyword';
type BlocklistTab = 'manual' | 'feed' | 'learning';

interface PatternRuleRow {
  pattern: string;
  match_mode: 'any' | 'domain_only';
  hit_count: number;
  confirmed_count: number;
  false_positive_count: number;
  last_hit_at: string | null;
}

interface PolicyExceptionRow {
  id: string;
  exception_type: 'ignore_token' | 'safe_window_title';
  value: string;
  source: 'admin' | 'ai_learned';
  reason: string | null;
  confidence: number | null;
  created_at: string;
}

const DEFAULT_FEED_CONFIG: IwanFeedConfig = {
  enabled: true,
  sourceUrl: 'https://raw.githubusercontent.com/nullgen-inc/ai-blocklist/main/lists/ai.domains.txt',
  etag: null,
  lastSyncedAt: null,
  lastError: null,
  domainCount: 0,
};

function IwanBlocklistContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const tabParam = searchParams.get('tab');
  const resolvedInitialTab: BlocklistTab =
    tabParam === 'feed' || tabParam === 'learning' ? tabParam : 'manual';

  const [activeTab, setActiveTab] = React.useState<BlocklistTab>(resolvedInitialTab);

  React.useEffect(() => {
    if (tabParam === 'manual' || tabParam === 'feed' || tabParam === 'learning') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const handleTabChange = (next: string) => {
    const tab: BlocklistTab =
      next === 'feed' || next === 'learning' ? next : 'manual';
    setActiveTab(tab);
    router.replace(`/iwan/blocklist?tab=${tab}`, { scroll: false });
  };

  const [learningRules, setLearningRules] = React.useState<PatternRuleRow[]>([]);
  const [learningExceptions, setLearningExceptions] = React.useState<PolicyExceptionRow[]>([]);
  const [isLoadingLearning, setIsLoadingLearning] = React.useState(false);
  const [removingExceptionId, setRemovingExceptionId] = React.useState<string | null>(null);
  const [learningView, setLearningView] = React.useState<'exceptions' | 'rules'>('exceptions');
  const [learningSearch, setLearningSearch] = React.useState('');
  const [learningPage, setLearningPage] = React.useState(1);
  const [learningPageSize, setLearningPageSize] = React.useState(10);
  const [patterns, setPatterns] = React.useState<string[]>([]);
  const [feedDomains, setFeedDomains] = React.useState<string[]>([]);
  const [feedConfig, setFeedConfig] = React.useState<IwanFeedConfig>(DEFAULT_FEED_CONFIG);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isSaving, setIsSaving] = React.useState(false);
  const [isSyncingFeed, setIsSyncingFeed] = React.useState(false);

  const [isAddOpen, setIsAddOpen] = React.useState(false);
  const [quickInput, setQuickInput] = React.useState('');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [feedSearchQuery, setFeedSearchQuery] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<TypeFilter>('ALL');
  const [manualPage, setManualPage] = React.useState(1);
  const [manualPageSize, setManualPageSize] = React.useState(10);
  const [feedPage, setFeedPage] = React.useState(1);
  const [feedPageSize, setFeedPageSize] = React.useState(10);
  const [selectedPatterns, setSelectedPatterns] = React.useState<Set<string>>(() => new Set());

  const [isBulkEditOpen, setIsBulkEditOpen] = React.useState(false);
  const [bulkDraftText, setBulkDraftText] = React.useState('');
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false);

  const applyPolicyState = React.useCallback((data: IwanPolicyState) => {
    setPatterns(data.forbiddenPatterns);
    setFeedDomains(Array.isArray(data.feedDomains) ? data.feedDomains : []);
    if (data.feedConfig) {
      setFeedConfig(data.feedConfig);
    }
  }, []);

  const loadPolicy = React.useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await fetchIwanData<IwanPolicyState>('/api/iwan/policy', signal);
      if (!signal?.aborted && Array.isArray(data?.forbiddenPatterns)) {
        applyPolicyState(data);
        setLoadError(null);
      }
    } catch (error: unknown) {
      if (!signal?.aborted) {
        const msg =
          error instanceof Error ? error.message : 'Gagal memuat daftar blokir hostname.';
        setLoadError(msg);
        throw error;
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, [applyPolicyState]);

  useIwanPolling(loadPolicy, 0, 'Gagal memuat daftar blokir hostname');

  const loadLearning = React.useCallback(async () => {
    setIsLoadingLearning(true);
    try {
      const data = await fetchIwanData<{
        rules: PatternRuleRow[];
        exceptions: PolicyExceptionRow[];
      }>('/api/iwan/policy/learning');
      setLearningRules(Array.isArray(data?.rules) ? data.rules : []);
      setLearningExceptions(Array.isArray(data?.exceptions) ? data.exceptions : []);
    } catch {
      toast.error('Gagal memuat data pattern learning');
    } finally {
      setIsLoadingLearning(false);
    }
  }, []);

  React.useEffect(() => {
    if (activeTab === 'learning') {
      void loadLearning();
    }
  }, [activeTab, loadLearning]);

  async function handleRemoveException(id: string) {
    setRemovingExceptionId(id);
    try {
      const res = await fetch(`/api/iwan/policy/learning/exceptions/${id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal menghapus pengecualian');
      }
      setLearningExceptions((prev) => prev.filter((item) => item.id !== id));
      toast.success('Pengecualian dihapus dan disinkronkan ke agent');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus pengecualian');
    } finally {
      setRemovingExceptionId(null);
    }
  }

  const filteredLearningExceptions = React.useMemo(() => {
    const q = learningSearch.trim().toLowerCase();
    if (!q) return learningExceptions;
    return learningExceptions.filter(
      (ex) =>
        ex.value.toLowerCase().includes(q) ||
        (ex.reason ?? '').toLowerCase().includes(q),
    );
  }, [learningExceptions, learningSearch]);

  const filteredLearningRules = React.useMemo(() => {
    const q = learningSearch.trim().toLowerCase();
    if (!q) return learningRules;
    return learningRules.filter((r) => r.pattern.toLowerCase().includes(q));
  }, [learningRules, learningSearch]);

  const learningActiveTotal =
    learningView === 'exceptions'
      ? filteredLearningExceptions.length
      : filteredLearningRules.length;
  const learningTotalPages = Math.max(1, Math.ceil(learningActiveTotal / learningPageSize));
  const safeLearningPage = Math.min(learningPage, learningTotalPages);
  const paginatedLearningExceptions = filteredLearningExceptions.slice(
    (safeLearningPage - 1) * learningPageSize,
    safeLearningPage * learningPageSize,
  );
  const paginatedLearningRules = filteredLearningRules.slice(
    (safeLearningPage - 1) * learningPageSize,
    safeLearningPage * learningPageSize,
  );

  const handleRefresh = React.useCallback(async () => {
    setIsLoading(true);
    try {
      await loadPolicy();
      toast.success('Daftar blokir diperbarui');
    } catch {
      toast.error('Gagal menyegarkan daftar blokir');
    }
  }, [loadPolicy]);

  const commitPatterns = React.useCallback(
    async (nextPatterns: string[], successMessage: string): Promise<boolean> => {
      if (nextPatterns.length === 0) {
        toast.error('Minimal harus tersisa 1 aturan aktif di daftar blokir');
        return false;
      }

      setIsSaving(true);
      try {
        const saved = await saveIwanPolicy(nextPatterns);
        applyPolicyState(saved);
        setSelectedPatterns((prev) => {
          const valid = new Set(saved.forbiddenPatterns);
          return new Set(Array.from(prev).filter((item) => valid.has(item)));
        });
        toast.success(successMessage);
        return true;
      } catch (error: unknown) {
        toast.error(
          error instanceof Error ? error.message : 'Gagal menyimpan daftar blokir',
        );
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    [applyPolicyState],
  );

  const filteredFeedDomains = React.useMemo(() => {
    const q = feedSearchQuery.trim().toLowerCase();
    if (!q) return feedDomains;
    return feedDomains.filter((d) => d.includes(q));
  }, [feedDomains, feedSearchQuery]);

  async function handleSyncFeed() {
    setIsSyncingFeed(true);
    try {
      const synced = await syncNullgenFeed();
      applyPolicyState(synced);
      if (synced.feedConfig?.lastError) {
        toast.error(synced.feedConfig.lastError);
      } else {
        const count = synced.feedDomains?.length ?? synced.feedConfig?.domainCount ?? 0;
        toast.success(`Feed Nullgen tersinkron (${count} domain)`);
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Gagal menyinkronkan feed Nullgen');
    } finally {
      setIsSyncingFeed(false);
    }
  }

  async function handleToggleFeed(enabled: boolean) {
    setIsSyncingFeed(true);
    try {
      const updated = await setNullgenFeedEnabled(enabled);
      applyPolicyState(updated);
      toast.success(enabled ? 'Feed Nullgen diaktifkan' : 'Feed Nullgen dinonaktifkan');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengubah status feed Nullgen');
    } finally {
      setIsSyncingFeed(false);
    }
  }

  const quickParsed = React.useMemo(() => parseBlocklistInput(quickInput), [quickInput]);
  const existingSet = React.useMemo(() => new Set(patterns), [patterns]);

  const quickNewEntries = React.useMemo(
    () => quickParsed.patterns.filter((item) => !existingSet.has(item)),
    [quickParsed.patterns, existingSet],
  );

  const bulkParsed = React.useMemo(() => parseBlocklistInput(bulkDraftText), [bulkDraftText]);

  async function handleQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!quickInput.trim()) return;

    if (quickParsed.patterns.length === 0) {
      toast.error('Masukkan hostname atau kata kunci yang valid');
      return;
    }

    if (quickNewEntries.length === 0) {
      toast.info('Semua entri tersebut sudah ada di daftar blokir');
      return;
    }

    const availableSlots = MAX_FORBIDDEN_PATTERNS - patterns.length;
    if (availableSlots <= 0) {
      toast.error(`Batas maksimal ${MAX_FORBIDDEN_PATTERNS} aturan aktif sudah tercapai`);
      return;
    }

    const toAppend = quickNewEntries.slice(0, availableSlots);
    const merged = [...patterns, ...toAppend];
    const ok = await commitPatterns(
      merged,
      toAppend.length === 1
        ? `"${toAppend[0]}" ditambahkan dan disinkronkan`
        : `${toAppend.length} aturan baru ditambahkan dan disinkronkan`,
    );

    if (ok) {
      if (quickNewEntries.length > toAppend.length) {
        toast.warning(
          `${quickNewEntries.length - toAppend.length} entri dilewati karena batas ${MAX_FORBIDDEN_PATTERNS} aturan`,
        );
      }
      setQuickInput('');
      setIsAddOpen(false);
    }
  }

  function handleSelectPreset(presetValue: string) {
    if (existingSet.has(presetValue) || quickParsed.patterns.includes(presetValue)) return;
    setQuickInput((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed}, ${presetValue}` : presetValue;
    });
  }

  const domainCount = React.useMemo(
    () => patterns.filter((p) => classifyPattern(p) === 'domain').length,
    [patterns],
  );
  const keywordCount = patterns.length - domainCount;

  const filteredPatterns = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return patterns.filter((pattern) => {
      if (typeFilter !== 'ALL' && classifyPattern(pattern) !== typeFilter) {
        return false;
      }
      if (q && !pattern.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [patterns, searchQuery, typeFilter]);

  const manualTotalPages = Math.max(1, Math.ceil(filteredPatterns.length / manualPageSize));
  const safeManualPage = Math.min(manualPage, manualTotalPages);
  const paginatedPatterns = React.useMemo(
    () =>
      filteredPatterns.slice(
        (safeManualPage - 1) * manualPageSize,
        safeManualPage * manualPageSize,
      ),
    [filteredPatterns, safeManualPage, manualPageSize],
  );

  const feedTotalPages = Math.max(1, Math.ceil(filteredFeedDomains.length / feedPageSize));
  const safeFeedPage = Math.min(feedPage, feedTotalPages);
  const paginatedFeedDomains = React.useMemo(
    () =>
      filteredFeedDomains.slice(
        (safeFeedPage - 1) * feedPageSize,
        safeFeedPage * feedPageSize,
      ),
    [filteredFeedDomains, safeFeedPage, feedPageSize],
  );

  const activeSelectedCount = React.useMemo(
    () => filteredPatterns.filter((p) => selectedPatterns.has(p)).length,
    [filteredPatterns, selectedPatterns],
  );
  const pageSelectedCount = React.useMemo(
    () => paginatedPatterns.filter((p) => selectedPatterns.has(p)).length,
    [paginatedPatterns, selectedPatterns],
  );
  const allPageSelected =
    paginatedPatterns.length > 0 && pageSelectedCount === paginatedPatterns.length;
  const somePageSelected = pageSelectedCount > 0 && !allPageSelected;

  async function handleRemoveSingle(pattern: string) {
    const next = patterns.filter((item) => item !== pattern);
    await commitPatterns(next, `"${pattern}" dihapus dari daftar blokir`);
  }

  async function handleConfirmBulkDelete() {
    const targets = new Set(filteredPatterns.filter((item) => selectedPatterns.has(item)));
    const next = patterns.filter((item) => !targets.has(item));
    const removedCount = patterns.length - next.length;
    if (removedCount === 0) {
      setIsBulkDeleteOpen(false);
      return;
    }
    const ok = await commitPatterns(next, `${removedCount} aturan dihapus dari daftar blokir`);
    if (ok) {
      setSelectedPatterns(new Set());
      setIsBulkDeleteOpen(false);
    }
  }

  async function handleSaveBulkEdit() {
    if (bulkParsed.patterns.length === 0) {
      toast.error('Minimal harus ada 1 aturan yang valid');
      return;
    }
    const ok = await commitPatterns(
      bulkParsed.patterns,
      `${bulkParsed.patterns.length} aturan daftar blokir disimpan dan disinkronkan`,
    );
    if (ok) {
      if (bulkParsed.overflowCount > 0 || bulkParsed.tooLongItems.length > 0) {
        toast.warning(
          `Sebagian input dilewati (${bulkParsed.overflowCount} melebihi batas ${MAX_FORBIDDEN_PATTERNS}, ${bulkParsed.tooLongItems.length} melebihi ${MAX_PATTERN_LENGTH} karakter)`,
        );
      }
      setIsBulkEditOpen(false);
    }
  }

  const toggleSelectPage = (checked: boolean) => {
    setSelectedPatterns((prev) => {
      const next = new Set(prev);
      for (const pattern of paginatedPatterns) {
        if (checked) next.add(pattern);
        else next.delete(pattern);
      }
      return next;
    });
  };

  const toggleSelectOne = (pattern: string, checked: boolean) => {
    setSelectedPatterns((prev) => {
      const next = new Set(prev);
      if (checked) next.add(pattern);
      else next.delete(pattern);
      return next;
    });
  };

  return (
    <div className="container mx-auto max-w-[2000px] 2xl:px-8 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          Daftar Blokir Hostname
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={handleRefresh} disabled={isLoading}>
            <RefreshCw data-icon="inline-start" />
            Segarkan
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || isSaving}
            onClick={() => {
              setBulkDraftText(patterns.join('\n'));
              setIsBulkEditOpen(true);
            }}
          >
            <FilePenLine data-icon="inline-start" />
            Edit Massal
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={isLoading || isSaving || patterns.length >= MAX_FORBIDDEN_PATTERNS}
            onClick={() => {
              setQuickInput('');
              setIsAddOpen(true);
            }}
          >
            <Plus data-icon="inline-start" />
            Tambah
          </Button>
        </div>
      </div>

      {/* Stat Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Aturan Manual"
          value={`${patterns.length} / ${MAX_FORBIDDEN_PATTERNS}`}
          headlineIcon={ShieldBan}
          description={`Maks. ${MAX_FORBIDDEN_PATTERNS} aturan`}
          loading={isLoading && patterns.length === 0}
          error={Boolean(loadError) && patterns.length === 0}
          badge={
            patterns.length >= Math.floor(MAX_FORBIDDEN_PATTERNS * 0.9)
              ? {
                  label: `Sisa ${MAX_FORBIDDEN_PATTERNS - patterns.length}`,
                  icon: AlertTriangle,
                  tone: 'warning',
                }
              : undefined
          }
        />
        <StatCard
          title="Feed &amp; File Sharing"
          value={feedDomains.length}
          headlineIcon={Globe}
          description="Nullgen &amp; file sharing"
          loading={isLoading && patterns.length === 0}
          error={Boolean(loadError) && patterns.length === 0}
          badge={
            feedConfig.enabled
              ? undefined
              : {
                  label: 'Nullgen Nonaktif',
                  tone: 'warning',
                }
          }
        />
        <StatCard
          title="Total Aktif"
          value={patterns.length + feedDomains.length}
          headlineIcon={Tag}
          description={`${domainCount} domain manual, ${keywordCount} kata kunci`}
          loading={isLoading && patterns.length === 0}
          error={Boolean(loadError) && patterns.length === 0}
        />
      </div>

      {/* Error State */}
      {loadError && !isLoading && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-destructive">Gagal memuat daftar blokir</p>
            <p className="text-xs text-muted-foreground">{loadError}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleRefresh}>
            Coba Lagi
          </Button>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList>
          <TabsTrigger value="manual">Aturan Manual ({patterns.length})</TabsTrigger>
          <TabsTrigger value="feed">Feed &amp; Bawaan ({feedDomains.length})</TabsTrigger>
          <TabsTrigger value="learning">
            Pattern Learning ({learningExceptions.length + learningRules.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="manual" className="mt-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari aturan..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setManualPage(1);
                }}
                className="pl-8"
                aria-label="Cari aturan daftar blokir"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <Select
                value={typeFilter}
                onValueChange={(value) => {
                  setTypeFilter(value as TypeFilter);
                  setManualPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[170px]" aria-label="Filter tipe aturan">
                  <SelectValue placeholder="Semua Tipe" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Tipe</SelectItem>
                  <SelectItem value="domain">Domain</SelectItem>
                  <SelectItem value="keyword">Kata Kunci</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Bulk Action Bar */}
          {activeSelectedCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-4 py-2.5">
              <span className="text-sm font-medium tabular-nums">
                {activeSelectedCount} aturan dipilih
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {filteredPatterns.length > paginatedPatterns.length &&
                  activeSelectedCount < filteredPatterns.length && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedPatterns(new Set(filteredPatterns))}
                    >
                      Pilih semua ({filteredPatterns.length})
                    </Button>
                  )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedPatterns(new Set())}
                  disabled={isSaving}
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setIsBulkDeleteOpen(true)}
                  disabled={isSaving}
                >
                  <Trash2 className="mr-1.5 size-4" />
                  Hapus Terpilih ({activeSelectedCount})
                </Button>
              </div>
            </div>
          )}

          {/* Table */}
          <div className="overflow-hidden rounded-md border">
            <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
              <TableHeader className="bg-muted">
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={
                        allPageSelected ? true : somePageSelected ? 'indeterminate' : false
                      }
                      onCheckedChange={(checked) => toggleSelectPage(checked === true)}
                      aria-label="Pilih semua baris di halaman ini"
                      disabled={paginatedPatterns.length === 0 || isSaving}
                    />
                  </TableHead>
                  <TableHead className="w-16">No.</TableHead>
                  <TableHead>Hostname / Kata Kunci</TableHead>
                  <TableHead className="w-[150px]">Tipe</TableHead>
                  <TableHead className="w-[90px] text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && patterns.length === 0 ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 5 }).map((__, j) => (
                        <TableCell key={j}>
                          <Skeleton className="h-5 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : filteredPatterns.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-36 text-center">
                      <div className="mx-auto flex max-w-md flex-col items-center gap-2 py-4">
                        <p className="text-sm font-medium">
                          {searchQuery.trim() || typeFilter !== 'ALL'
                            ? 'Tidak ada hasil yang cocok.'
                            : 'Belum ada aturan.'}
                        </p>
                        {(searchQuery.trim() || typeFilter !== 'ALL') && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSearchQuery('');
                              setTypeFilter('ALL');
                              setManualPage(1);
                            }}
                          >
                            Reset Filter
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedPatterns.map((pattern, index) => {
                    const kind = classifyPattern(pattern);
                    const isShortKeyword =
                      kind === 'keyword' && pattern.length < MIN_KEYWORD_WARN_LENGTH;
                    const rowNumber = (safeManualPage - 1) * manualPageSize + index + 1;
                    return (
                      <TableRow key={pattern}>
                        <TableCell>
                          <Checkbox
                            checked={selectedPatterns.has(pattern)}
                            onCheckedChange={(checked) =>
                              toggleSelectOne(pattern, checked === true)
                            }
                            aria-label={`Pilih aturan ${pattern}`}
                            disabled={isSaving}
                          />
                        </TableCell>
                        <TableCell className="font-medium tabular-nums">
                          {rowNumber}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-foreground break-words">
                              {pattern}
                            </span>
                            {isShortKeyword && (
                              <Badge
                                variant="outline"
                                className="gap-1 border-amber-500/50 px-1.5 text-amber-700 dark:text-amber-400"
                              >
                                <AlertTriangle className="size-3" aria-hidden="true" />
                                Rawan false positive
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="gap-1.5 px-1.5 text-muted-foreground">
                            {kind === 'domain' ? (
                              <>
                                <Globe className="size-3" aria-hidden="true" />
                                Domain
                              </>
                            ) : (
                              <>
                                <Tag className="size-3" aria-hidden="true" />
                                Kata Kunci
                              </>
                            )}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            aria-label={`Hapus aturan ${pattern}`}
                            disabled={isSaving || patterns.length <= 1}
                            onClick={() => void handleRemoveSingle(pattern)}
                            className="border-muted-foreground/40 text-destructive hover:bg-destructive/10 hover:text-destructive dark:border-muted-foreground/40 dark:hover:bg-destructive/20"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <TablePagination
            currentPage={safeManualPage}
            totalPages={manualTotalPages}
            pageSize={manualPageSize}
            onPageChange={setManualPage}
            onPageSizeChange={setManualPageSize}
          />
        </TabsContent>

        <TabsContent value="feed" className="mt-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari domain feed..."
                value={feedSearchQuery}
                onChange={(e) => {
                  setFeedSearchQuery(e.target.value);
                  setFeedPage(1);
                }}
                className="pl-8"
                aria-label="Cari domain feed Nullgen"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:ml-auto">
              <div className="flex items-center gap-2">
                <Switch
                  id="toggle-nullgen-feed"
                  checked={feedConfig.enabled}
                  disabled={isSyncingFeed || isLoading}
                  onCheckedChange={(checked) => void handleToggleFeed(checked)}
                />
                <Label htmlFor="toggle-nullgen-feed" className="text-sm font-normal">
                  Sync Harian
                </Label>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSyncingFeed || isLoading}
                onClick={() => void handleSyncFeed()}
              >
                <RefreshCw data-icon="inline-start" className={isSyncingFeed ? 'animate-spin' : ''} />
                {isSyncingFeed ? 'Menyinkronkan...' : 'Sinkronkan'}
              </Button>
            </div>
          </div>

          {feedConfig.lastError && (
            <Alert variant="destructive">
              <AlertTriangle aria-hidden="true" />
              <AlertTitle>Sinkronisasi gagal</AlertTitle>
              <AlertDescription className="text-xs">{feedConfig.lastError}</AlertDescription>
            </Alert>
          )}

          <div className="overflow-hidden rounded-md border">
            <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
              <TableHeader className="bg-muted">
                <TableRow>
                  <TableHead className="w-16">No.</TableHead>
                  <TableHead>Hostname</TableHead>
                  <TableHead className="w-[220px]">Sumber</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && feedDomains.length === 0 ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 3 }).map((__, j) => (
                        <TableCell key={j}>
                          <Skeleton className="h-5 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : filteredFeedDomains.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="h-32 text-center text-muted-foreground">
                      {feedSearchQuery.trim()
                        ? 'Tidak ada domain yang cocok.'
                        : 'Belum ada data feed.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedFeedDomains.map((domain, index) => (
                    <TableRow key={domain}>
                      <TableCell className="font-medium tabular-nums">
                        {(safeFeedPage - 1) * feedPageSize + index + 1}
                      </TableCell>
                      <TableCell className="font-medium text-foreground break-words">
                        {domain}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1.5 px-1.5 text-muted-foreground">
                          <Globe className="size-3" aria-hidden="true" />
                          {FILE_SHARE_SET.has(domain)
                            ? 'File Sharing'
                            : 'nullgen-inc/ai-blocklist'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <TablePagination
            currentPage={safeFeedPage}
            totalPages={feedTotalPages}
            pageSize={feedPageSize}
            onPageChange={setFeedPage}
            onPageSizeChange={setFeedPageSize}
          />
        </TabsContent>

        <TabsContent value="learning" className="mt-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={
                  learningView === 'exceptions'
                    ? 'Cari pengecualian...'
                    : 'Cari statistik pattern...'
                }
                value={learningSearch}
                onChange={(e) => {
                  setLearningSearch(e.target.value);
                  setLearningPage(1);
                }}
                className="pl-8"
                aria-label="Cari data pattern learning"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
              <Select
                value={learningView}
                onValueChange={(value) => {
                  setLearningView(value as 'exceptions' | 'rules');
                  setLearningPage(1);
                }}
              >
                <SelectTrigger className="w-full sm:w-[190px]" aria-label="Pilih data learning">
                  <SelectValue placeholder="Pengecualian" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="exceptions">
                    Pengecualian ({learningExceptions.length})
                  </SelectItem>
                  <SelectItem value="rules">
                    Statistik Pattern ({learningRules.length})
                  </SelectItem>
                </SelectContent>
              </Select>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoadingLearning}
                onClick={() => void loadLearning()}
              >
                <RefreshCw
                  data-icon="inline-start"
                  className={isLoadingLearning ? 'animate-spin' : ''}
                />
                Muat Ulang
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-md border">
            {learningView === 'exceptions' ? (
              <Table className={`md:table-fixed 2xl:text-base ${TABLE_EDGE_PADDING}`}>
                <TableHeader className="bg-muted">
                  <TableRow>
                    <TableHead className="w-14">No.</TableHead>
                    <TableHead>Nilai</TableHead>
                    <TableHead className="w-[140px]">Tipe</TableHead>
                    <TableHead className="w-[100px]">Sumber</TableHead>
                    <TableHead className="md:w-[26%]">Alasan</TableHead>
                    <TableHead className="w-[72px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingLearning && learningExceptions.length === 0 ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 6 }).map((__, j) => (
                          <TableCell key={j}>
                            <Skeleton className="h-5 w-full" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : paginatedLearningExceptions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                        {learningSearch.trim()
                          ? 'Tidak ada pengecualian yang cocok.'
                          : 'Belum ada pengecualian terpelajari.'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedLearningExceptions.map((ex, idx) => (
                      <TableRow key={ex.id}>
                        <TableCell className="font-medium tabular-nums">
                          {(safeLearningPage - 1) * learningPageSize + idx + 1}
                        </TableCell>
                        <TableCell className="whitespace-normal font-medium text-foreground">
                          <div className="min-w-[180px] max-w-[280px] md:min-w-0 md:max-w-none break-words [overflow-wrap:anywhere]">
                            {ex.value}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {ex.exception_type === 'ignore_token' ? 'Token Diabaikan' : 'Judul Aman'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={ex.source === 'ai_learned' ? 'secondary' : 'outline'}>
                            {ex.source === 'ai_learned' ? 'AI' : 'Admin'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          <div
                            className="max-w-[240px] md:max-w-none truncate"
                            title={ex.reason ?? ''}
                          >
                            {ex.reason || '—'}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            disabled={removingExceptionId === ex.id}
                            aria-label={`Hapus pengecualian ${ex.value}`}
                            onClick={() => void handleRemoveException(ex.id)}
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            ) : (
              <Table className={`md:table-fixed 2xl:text-base ${TABLE_EDGE_PADDING}`}>
                <TableHeader className="bg-muted">
                  <TableRow>
                    <TableHead className="w-14">No.</TableHead>
                    <TableHead>Pattern</TableHead>
                    <TableHead className="w-[140px]">Mode</TableHead>
                    <TableHead className="w-[80px] text-right">Hit</TableHead>
                    <TableHead className="w-[100px] text-right">Dilarang</TableHead>
                    <TableHead className="w-[125px] text-right">False Positive</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoadingLearning && learningRules.length === 0 ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 6 }).map((__, j) => (
                          <TableCell key={j}>
                            <Skeleton className="h-5 w-full" />
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : paginatedLearningRules.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                        {learningSearch.trim()
                          ? 'Tidak ada pattern yang cocok.'
                          : 'Belum ada statistik pattern tercatat.'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedLearningRules.map((rule, idx) => (
                      <TableRow key={rule.pattern}>
                        <TableCell className="font-medium tabular-nums">
                          {(safeLearningPage - 1) * learningPageSize + idx + 1}
                        </TableCell>
                        <TableCell className="whitespace-normal font-medium text-foreground">
                          <div className="min-w-[180px] max-w-[280px] md:min-w-0 md:max-w-none break-words [overflow-wrap:anywhere]">
                            {rule.pattern}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={rule.match_mode === 'domain_only' ? 'secondary' : 'outline'}>
                            {rule.match_mode === 'domain_only' ? 'Khusus Domain' : 'Semua'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{rule.hit_count}</TableCell>
                        <TableCell className="text-right tabular-nums text-destructive">
                          {rule.confirmed_count}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                          {rule.false_positive_count}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </div>

          <TablePagination
            currentPage={safeLearningPage}
            totalPages={learningTotalPages}
            pageSize={learningPageSize}
            onPageChange={setLearningPage}
            onPageSizeChange={setLearningPageSize}
          />
        </TabsContent>
      </Tabs>

      {/* Dialog Tambah Aturan */}
      <Dialog
        open={isAddOpen}
        onOpenChange={(open) => {
          setIsAddOpen(open);
          if (!open) setQuickInput('');
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Tambah Aturan Blokir</DialogTitle>
          </DialogHeader>
          <form id="add-blocklist-form" onSubmit={handleQuickAdd} className="space-y-4 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="blocklist-modal-input">Hostname atau Kata Kunci</Label>
              <Input
                id="blocklist-modal-input"
                placeholder="chatgpt.com, claude.ai"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                disabled={isSaving}
                autoFocus
              />
              {quickInput.trim() &&
                ((quickParsed.patterns.length === 0 && quickParsed.tooLongItems.length === 0) ||
                  quickParsed.shortKeywords.length > 0 ||
                  quickParsed.tooLongItems.length > 0) && (
                  <div className="text-xs">
                    {quickParsed.patterns.length === 0 && quickParsed.tooLongItems.length === 0 && (
                      <p className="text-destructive">Input belum berisi domain atau kata kunci valid.</p>
                    )}
                    {quickParsed.shortKeywords.length > 0 && (
                      <p className="text-amber-600 dark:text-amber-400">
                        Kata kunci &lt; {MIN_KEYWORD_WARN_LENGTH} huruf ({quickParsed.shortKeywords.join(', ')}) rawan false positive.
                      </p>
                    )}
                    {quickParsed.tooLongItems.length > 0 && (
                      <p className="text-destructive">
                        {quickParsed.tooLongItems.length} entri melebihi {MAX_PATTERN_LENGTH} karakter.
                      </p>
                    )}
                  </div>
                )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_SUGGESTIONS.map((preset) => {
                const isAdded =
                  existingSet.has(preset.value) || quickParsed.patterns.includes(preset.value);
                return (
                  <Button
                    key={preset.value}
                    type="button"
                    size="sm"
                    variant={isAdded ? 'secondary' : 'outline'}
                    aria-pressed={isAdded}
                    disabled={isSaving || isAdded}
                    onClick={() => handleSelectPreset(preset.value)}
                    className="h-8 gap-1 px-2.5 text-xs"
                  >
                    {isAdded ? (
                      <Check className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Plus className="size-3.5" aria-hidden="true" />
                    )}
                    <span>{preset.label}</span>
                  </Button>
                );
              })}
            </div>
          </form>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAddOpen(false)}
              disabled={isSaving}
            >
              Batal
            </Button>
            <Button
              type="submit"
              form="add-blocklist-form"
              size="sm"
              disabled={
                isSaving ||
                !quickInput.trim() ||
                quickNewEntries.length === 0 ||
                patterns.length >= MAX_FORBIDDEN_PATTERNS
              }
            >
              {isSaving ? 'Menyimpan...' : 'Tambah'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Edit Massal */}
      <Dialog open={isBulkEditOpen} onOpenChange={setIsBulkEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Massal Daftar Blokir</DialogTitle>
          </DialogHeader>
          <div className="min-w-0 space-y-3 py-1">
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <Label htmlFor="bulk-blocklist-textarea" className="text-xs text-muted-foreground">
                Satu domain atau kata kunci per baris (bisa dipisah koma)
              </Label>
              <span
                className={`font-mono tabular-nums ${
                  bulkParsed.overflowCount > 0 ? 'text-destructive font-medium' : ''
                }`}
              >
                {bulkParsed.patterns.length} / {MAX_FORBIDDEN_PATTERNS}
              </span>
            </div>

            <Textarea
              id="bulk-blocklist-textarea"
              rows={9}
              value={bulkDraftText}
              onChange={(e) => setBulkDraftText(e.target.value)}
              placeholder={'chatgpt\nclaude.ai\ngemini.google.com\ncanva.com'}
              className="h-56 max-h-64 w-full resize-y overflow-x-auto overflow-y-auto [field-sizing:fixed]"
            />

            {(bulkParsed.overflowCount > 0 ||
              bulkParsed.tooLongItems.length > 0 ||
              bulkParsed.shortKeywords.length > 0) && (
              <Alert>
                <AlertTriangle aria-hidden="true" />
                <AlertTitle>Perhatian sebelum menyimpan</AlertTitle>
                <AlertDescription className="text-xs space-y-1">
                  {bulkParsed.overflowCount > 0 && (
                    <p>
                      {bulkParsed.overflowCount} entri melewati batas maksimal{' '}
                      {MAX_FORBIDDEN_PATTERNS} aturan dan akan diabaikan.
                    </p>
                  )}
                  {bulkParsed.tooLongItems.length > 0 && (
                    <p>
                      {bulkParsed.tooLongItems.length} entri melebihi {MAX_PATTERN_LENGTH}{' '}
                      karakter dan akan diabaikan.
                    </p>
                  )}
                  {bulkParsed.shortKeywords.length > 0 && (
                    <p>
                      Kata kunci pendek (
                      <span className="font-mono">{bulkParsed.shortKeywords.join(', ')}</span>)
                      berisiko memicu false positive.
                    </p>
                  )}
                </AlertDescription>
              </Alert>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsBulkEditOpen(false)}
              disabled={isSaving}
            >
              Batal
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => void handleSaveBulkEdit()}
              disabled={isSaving || bulkParsed.patterns.length === 0}
            >
              {isSaving ? 'Menyimpan...' : 'Simpan & Sinkronkan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Konfirmasi Hapus Massal */}
      <AlertDialog open={isBulkDeleteOpen} onOpenChange={setIsBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {activeSelectedCount} Aturan?</AlertDialogTitle>
            <AlertDialogDescription>
              Aturan yang dipilih akan dihapus dari daftar blokir.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isSaving}
              onClick={() => void handleConfirmBulkDelete()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isSaving ? 'Menghapus...' : 'Hapus Aturan'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function IwanBlocklistPage() {
  return (
    <React.Suspense
      fallback={
        <div className="container mx-auto max-w-[2000px] 2xl:px-8 space-y-4">
          <div className="h-36 flex items-center justify-center text-sm text-muted-foreground">
            Memuat daftar blokir...
          </div>
        </div>
      }
    >
      <IwanBlocklistContent />
    </React.Suspense>
  );
}
