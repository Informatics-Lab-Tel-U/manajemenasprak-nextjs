'use client';

import * as React from 'react';
import { useIwanPolling } from '@/hooks/useIwanPolling';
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
import { StatCard } from '@/components/ui/StatCard';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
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
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Plus,
  RefreshCw,
  Search,
  ShieldBan,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const TABLE_EDGE_PADDING =
  '[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4';

export interface DomainKnowledgeRow {
  id: string;
  hostname: string;
  course_policy: string;
  decision: 'allow' | 'review' | 'block';
  source: 'admin_policy' | 'verified_kb' | 'ai_enrichment';
  category: string;
  risk_level: 'low' | 'medium' | 'high';
  confidence: number | null;
  reason_id: string | null;
  model: string | null;
  verified_by: string | null;
  verified_at: string | null;
  updated_at: string;
}

type StatusTab = 'review' | 'all' | 'block' | 'allow';
interface ReviewCounts {
  review: number;
  block: number;
  allow: number;
  total: number;
}
interface PipelineStatus {
  processingCount: number;
  pendingCount: number;
  failedCount: number;
  activeHosts: Array<{ hostname: string; leasedAt: string | null }>;
}
type RiskFilter = 'ALL' | 'high' | 'medium' | 'low';

const CATEGORY_LABELS: Record<string, string> = {
  coding_docs: 'Dokumentasi',
  ai_assistant: 'Asisten AI',
  remote_desktop: 'Remote Desktop',
  proxy_vpn: 'VPN / Proxy',
  code_sharing: 'Code Sharing',
  exam_cheating: 'Indikasi Curang',
  social_messaging: 'Pesan / Sosial',
  search_engine: 'Pencarian',
  entertainment: 'Hiburan',
  cloud_storage: 'Cloud Storage',
  file_sharing: 'Kirim File Anonim',
  infrastructure: 'Infrastruktur / CDN',
  analytics_ads: 'Iklan / Analytics',
  education_lms: 'Pendidikan / LMS',
  software_distribution: 'Distribusi Software',
  news_media: 'Berita / Media',
  commerce_finance: 'Belanja / Keuangan',
  harmful_content: 'Konten Berbahaya',
  unknown: 'Belum Dikenal',
};

const RISK_LABELS: Record<DomainKnowledgeRow['risk_level'], string> = {
  high: 'Tinggi',
  medium: 'Sedang',
  low: 'Rendah',
};

const DECISION_LABELS: Record<DomainKnowledgeRow['decision'], string> = {
  review: 'Tinjauan',
  block: 'Diblokir',
  allow: 'Diizinkan',
};

function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

const GRID_NEIGHBORS: Record<number, number[]> = {
  0: [1, 3],
  1: [0, 2, 4],
  2: [1, 5],
  3: [0, 4, 6],
  4: [1, 3, 5, 7],
  5: [2, 4, 8],
  6: [3, 7],
  7: [4, 6, 8],
  8: [5, 7],
};

function AiPixelGrid({ active, pending }: { active: boolean; pending: boolean }) {
  const [snake, setSnake] = React.useState<[number, number, number]>([4, 3, 0]);

  React.useEffect(() => {
    if (!active) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const id = setInterval(() => {
      setSnake(([head, body1, body2]) => {
        const neighbors = GRID_NEIGHBORS[head];
        const free = neighbors.filter((n) => n !== body1 && n !== body2);
        const pool = free.length > 0 ? free : neighbors.filter((n) => n !== body1);
        const nextHead = pool[Math.floor(Math.random() * pool.length)];
        return [nextHead, head, body1];
      });
    }, 130);
    return () => clearInterval(id);
  }, [active]);

  const [head, body1, body2] = snake;

  return (
    <div className="grid grid-cols-[4px_4px_4px] grid-rows-[4px_4px_4px] gap-[2px]">
      {Array.from({ length: 9 }).map((_, idx) => {
        let colorClass = 'bg-muted-foreground/30';
        if (active) {
          if (idx === head) colorClass = 'bg-emerald-500';
          else if (idx === body1) colorClass = 'bg-emerald-500/65';
          else if (idx === body2) colorClass = 'bg-emerald-500/30';
          else colorClass = 'bg-muted-foreground/20';
        } else if (pending) {
          colorClass = idx === 4 ? 'bg-amber-500' : 'bg-muted-foreground/25';
        }
        return (
          <span
            key={idx}
            className={`block h-1 w-1 transition-colors duration-100 ${colorClass}`}
          />
        );
      })}
    </div>
  );
}

export default function IwanDomainReviewPage() {
  const [rows, setRows] = React.useState<DomainKnowledgeRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  const [activeTab, setActiveTab] = React.useState<StatusTab>('review');
  const [riskFilter, setRiskFilter] = React.useState<RiskFilter>('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);

  const [detailRow, setDetailRow] = React.useState<DomainKnowledgeRow | null>(null);
  const [reviewNote, setReviewNote] = React.useState('');

  const [isEnqueueOpen, setIsEnqueueOpen] = React.useState(false);
  const [enqueueInput, setEnqueueInput] = React.useState('');
  const [enqueuePolicy, setEnqueuePolicy] = React.useState('DEFAULT');
  const [isSubmittingEnqueue, setIsSubmittingEnqueue] = React.useState(false);
  const [selectedKeys, setSelectedKeys] = React.useState<Set<string>>(() => new Set());
  const [isReReviewing, setIsReReviewing] = React.useState(false);

  const [counts, setCounts] = React.useState<ReviewCounts>({
    review: 0,
    block: 0,
    allow: 0,
    total: 0,
  });
  const [pipelineStatus, setPipelineStatus] = React.useState<PipelineStatus>({
    processingCount: 0,
    pendingCount: 0,
    failedCount: 0,
    activeHosts: [],
  });
  const [filteredTotal, setFilteredTotal] = React.useState(0);
  const [debouncedSearch, setDebouncedSearch] = React.useState('');

  React.useEffect(() => {
    const id = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(id);
  }, [searchQuery]);

  const loadReviews = React.useCallback(
    async (signal?: AbortSignal) => {
      try {
        const params = new URLSearchParams({
          limit: String(pageSize),
          offset: String((page - 1) * pageSize),
        });
        if (activeTab !== 'all') params.set('decision', activeTab);
        if (riskFilter !== 'ALL') params.set('risk', riskFilter);
        if (debouncedSearch) params.set('search', debouncedSearch);
        const res = await fetch(`/api/iwan/enrichment/reviews?${params}`, {
          signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(25000)]) : AbortSignal.timeout(25000),
          cache: 'no-store',
        });
        const json = await res.json();
        if (!res.ok || !json?.ok) throw new Error(json?.error || `IWAN HTTP ${res.status}`);
        if (signal?.aborted) return;
        setRows(Array.isArray(json.data) ? json.data : []);
        setFilteredTotal(Number(json.total) || 0);
        if (json.counts) setCounts(json.counts as ReviewCounts);
        if (json.pipelineStatus) setPipelineStatus(json.pipelineStatus as PipelineStatus);
        setLoadError(null);
      } catch (err) {
        if (signal?.aborted) return;
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat tinjauan domain');
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [activeTab, riskFilter, debouncedSearch, page, pageSize],
  );

  useIwanPolling(loadReviews, 0, 'Gagal memuat tinjauan domain');

  const isAiBusy = pipelineStatus.processingCount > 0 || pipelineStatus.pendingCount > 0;

  React.useEffect(() => {
    if (!isAiBusy) return;
    const id = setInterval(() => {
      void loadReviews();
    }, 4000);
    return () => clearInterval(id);
  }, [isAiBusy, loadReviews]);

  const handleRefresh = React.useCallback(() => {
    setIsLoading(true);
    void loadReviews();
  }, [loadReviews]);

  async function submitDecision(
    row: DomainKnowledgeRow,
    decision: 'allow' | 'block',
    note?: string,
  ) {
    const key = `${row.hostname}:${row.course_policy}`;
    setBusyKey(key);
    try {
      const res = await fetch('/api/iwan/enrichment/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          hostname: row.hostname,
          coursePolicy: row.course_policy,
          decision,
          note: note?.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal menyimpan keputusan');
      }
      void loadReviews();
      if (detailRow?.id === row.id) {
        setDetailRow(null);
        setReviewNote('');
      }
      toast.success(
        decision === 'block'
          ? `${row.hostname} ditandai blokir`
          : `${row.hostname} ditandai aman`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan keputusan');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleEnqueueSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lines = enqueueInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    setIsSubmittingEnqueue(true);
    try {
      const res = await fetch('/api/iwan/enrichment/enqueue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coursePolicy: enqueuePolicy,
          items: lines.map((hostname) => ({ hostname, activity: 'manual_check' })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal menambahkan ke antrean');
      }
      toast.success(`${json.queued ?? 0} domain masuk antrean analisis`);
      setEnqueueInput('');
      setIsEnqueueOpen(false);
      handleRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menambahkan domain');
    } finally {
      setIsSubmittingEnqueue(false);
    }
  }

  async function handleReReviewItems(
    items: Array<{ hostname: string; coursePolicy: string }>,
  ) {
    if (items.length === 0) return;
    setIsReReviewing(true);
    try {
      const res = await fetch('/api/iwan/enrichment/re-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal mengantrekan re-tinjauan AI');
      }
      toast.success(`${json.queued ?? 0} domain masuk antrean re-tinjau AI`);
      setSelectedKeys(new Set());
      if (detailRow) {
        setDetailRow(null);
        setReviewNote('');
      }
      void loadReviews();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengantrekan re-tinjauan AI');
    } finally {
      setIsReReviewing(false);
    }
  }

  async function handleReReviewAllPending() {
    setIsReReviewing(true);
    try {
      const res = await fetch('/api/iwan/enrichment/re-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          allReview: true,
          risk: riskFilter !== 'ALL' ? riskFilter : undefined,
          search: debouncedSearch || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal mengantrekan re-tinjauan massal');
      }
      const queued = Number(json.queued ?? 0);
      toast.success(
        queued > 0
          ? `${queued} domain tinjauan masuk antrean klasifikasi AI`
          : 'Semua domain tinjauan sudah berada dalam antrean AI',
      );
      setSelectedKeys(new Set());
      void loadReviews();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengantrekan re-tinjauan massal');
    } finally {
      setIsReReviewing(false);
    }
  }

  const rowKeyFor = (row: DomainKnowledgeRow) => `${row.hostname}:${row.course_policy}`;
  const selectedRows = rows.filter((row) => selectedKeys.has(rowKeyFor(row)));
  const allPageSelected = rows.length > 0 && rows.every((row) => selectedKeys.has(rowKeyFor(row)));
  const somePageSelected = rows.some((row) => selectedKeys.has(rowKeyFor(row))) && !allPageSelected;

  React.useEffect(() => {
    setSelectedKeys(new Set());
  }, [activeTab, riskFilter, debouncedSearch, page, pageSize]);

  const reviewCount = counts.review;
  const blockCount = counts.block;
  const allowCount = counts.allow;

  const totalPages = Math.max(1, Math.ceil(filteredTotal / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = rows;

  React.useEffect(() => {
    if (!isLoading && page > totalPages) setPage(totalPages);
  }, [isLoading, page, totalPages]);

  return (
    <div className="container mx-auto max-w-[2000px] 2xl:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
          Tinjauan Domain
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {reviewCount > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleReReviewAllPending()}
              disabled={isReReviewing || isLoading}
              title="Kirim ulang domain berstatus Tinjauan ke AI agar langsung diklasifikasikan"
            >
              <Sparkles data-icon="inline-start" />
              {isReReviewing
                ? 'Mengantrekan...'
                : `Re-Tinjau AI (${Math.min(reviewCount, 50)}${reviewCount > 50 ? `/${reviewCount}` : ''})`}
            </Button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={handleRefresh} disabled={isLoading}>
            <RefreshCw data-icon="inline-start" />
            Segarkan
          </Button>
          <Button type="button" size="sm" onClick={() => setIsEnqueueOpen(true)}>
            <Plus data-icon="inline-start" />
            Analisis Domain
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Perlu Tinjauan"
          value={reviewCount}
          headlineIcon={Clock}
          description="Menunggu verifikasi"
          loading={isLoading && rows.length === 0}
          error={Boolean(loadError) && rows.length === 0}
        />
        <StatCard
          title="Diblokir"
          value={blockCount}
          headlineIcon={ShieldBan}
          description="Terverifikasi blokir"
          loading={isLoading && rows.length === 0}
          error={Boolean(loadError) && rows.length === 0}
        />
        <StatCard
          title="Diizinkan"
          value={allowCount}
          headlineIcon={ShieldCheck}
          description="Terverifikasi aman"
          loading={isLoading && rows.length === 0}
          error={Boolean(loadError) && rows.length === 0}
        />

        <StatCard
          title="Validasi AI"
          value={
            pipelineStatus.processingCount > 0
              ? pipelineStatus.processingCount
              : pipelineStatus.pendingCount
          }
          headlineSlot={
            <AiPixelGrid
              active={pipelineStatus.processingCount > 0}
              pending={pipelineStatus.pendingCount > 0}
            />
          }
          badge={
            pipelineStatus.processingCount > 0
              ? { label: 'Memproses' }
              : pipelineStatus.pendingCount > 0
                ? { label: 'Antrean', tone: 'warning' }
                : undefined
          }
          description={
            pipelineStatus.processingCount > 0 ? (
              <span className="inline-block bg-gradient-to-r from-muted-foreground via-foreground to-muted-foreground bg-[length:200%_100%] bg-clip-text text-transparent motion-safe:animate-[text-shimmer_2.2s_linear_infinite]">
                Memvalidasi {pipelineStatus.processingCount} DNS
              </span>
            ) : pipelineStatus.pendingCount > 0 ? (
              `${pipelineStatus.pendingCount} domain menunggu worker`
            ) : pipelineStatus.failedCount > 0 ? (
              `Idle · ${pipelineStatus.failedCount} gagal`
            ) : (
              'Idle · tidak ada antrean'
            )
          }
          loading={isLoading && rows.length === 0}
          error={Boolean(loadError) && rows.length === 0}
        />
      </div>

      {loadError && !isLoading && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-destructive">Gagal memuat tinjauan domain</p>
            <p className="text-xs text-muted-foreground">{loadError}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleRefresh}>
            Coba Lagi
          </Button>
        </div>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v as StatusTab);
          setPage(1);
        }}
        className="space-y-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <TabsList>
            <TabsTrigger value="review">Tinjauan ({reviewCount})</TabsTrigger>
            <TabsTrigger value="all">Semua ({counts.total})</TabsTrigger>
            <TabsTrigger value="block">Blokir ({blockCount})</TabsTrigger>
            <TabsTrigger value="allow">Aman ({allowCount})</TabsTrigger>
          </TabsList>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari hostname..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="pl-8"
                aria-label="Cari hostname domain"
              />
            </div>

            <Select
              value={riskFilter}
              onValueChange={(v) => {
                setRiskFilter(v as RiskFilter);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-[150px]" aria-label="Filter tingkat risiko">
                <SelectValue placeholder="Semua Risiko" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">Semua Risiko</SelectItem>
                  <SelectItem value="high">Risiko Tinggi</SelectItem>
                  <SelectItem value="medium">Risiko Sedang</SelectItem>
                  <SelectItem value="low">Risiko Rendah</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>

        <TabsContent value={activeTab} className="mt-0 space-y-4">
          {selectedRows.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2 text-sm">
              <span className="font-medium tabular-nums">
                {selectedRows.length} domain dipilih
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isReReviewing}
                  onClick={() =>
                    void handleReReviewItems(
                      selectedRows.map((r) => ({
                        hostname: r.hostname,
                        coursePolicy: r.course_policy,
                      })),
                    )
                  }
                >
                  <Sparkles className="mr-1.5 size-3.5" />
                  {isReReviewing ? 'Mengantrekan...' : `Re-Tinjau AI (${selectedRows.length})`}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setSelectedKeys(new Set())}
                  disabled={isReReviewing}
                >
                  Batal
                </Button>
              </div>
            </div>
          )}
          {isLoading && rows.length === 0 ? (
            <TableSkeleton
              columnCount={4}
              rowCount={Math.min(pageSize, 5)}
              columnWidths={['', '180px', '120px', '120px']}
              hasActions
            />
          ) : (
            <div className="overflow-hidden rounded-md border">
              <Table
                aria-label="Tabel tinjauan domain"
                className={`2xl:text-base ${TABLE_EDGE_PADDING}`}
              >
                <TableHeader className="bg-muted">
                  <TableRow>
                    <TableHead className="w-[40px]">
                      <Checkbox
                        aria-label="Pilih semua domain di halaman ini"
                        checked={allPageSelected ? true : somePageSelected ? 'indeterminate' : false}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setSelectedKeys(new Set(rows.map(rowKeyFor)));
                          } else {
                            setSelectedKeys(new Set());
                          }
                        }}
                      />
                    </TableHead>
                    <TableHead>Hostname</TableHead>
                    <TableHead className="w-[180px]">Kategori</TableHead>
                    <TableHead className="w-[120px]">Risiko</TableHead>
                    <TableHead className="w-[120px]">Status</TableHead>
                    <TableHead className="w-[175px] text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-sm text-muted-foreground">
                        Tidak ada domain untuk filter ini.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRows.map((row) => {
                      const rowKey = rowKeyFor(row);
                      const isBusy = busyKey === rowKey;
                      const isSelected = selectedKeys.has(rowKey);
                      return (
                        <TableRow key={row.id} data-state={isSelected ? 'selected' : undefined}>
                          <TableCell>
                            <Checkbox
                              aria-label={`Pilih ${row.hostname}`}
                              checked={isSelected}
                              onCheckedChange={(checked) => {
                                setSelectedKeys((prev) => {
                                  const next = new Set(prev);
                                  if (checked) next.add(rowKey);
                                  else next.delete(rowKey);
                                  return next;
                                });
                              }}
                            />
                          </TableCell>
                          <TableCell className="max-w-[320px] font-mono text-sm font-medium">
                            <p className="truncate" title={row.hostname}>
                              {row.hostname}
                            </p>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {categoryLabel(row.category)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                row.risk_level === 'high'
                                  ? 'destructive'
                                  : row.risk_level === 'medium'
                                    ? 'secondary'
                                    : 'outline'
                              }
                            >
                              {RISK_LABELS[row.risk_level]}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                row.decision === 'block'
                                  ? 'destructive'
                                  : row.decision === 'allow'
                                    ? 'outline'
                                    : 'secondary'
                              }
                            >
                              {DECISION_LABELS[row.decision]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              {row.decision === 'review' && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon-sm"
                                  aria-label={`Re-tinjau AI ${row.hostname}`}
                                  title="Re-tinjau dengan AI"
                                  disabled={isReReviewing || isBusy}
                                  onClick={() =>
                                    void handleReReviewItems([
                                      { hostname: row.hostname, coursePolicy: row.course_policy },
                                    ])
                                  }
                                  className="border-muted-foreground/40 dark:border-muted-foreground/40"
                                >
                                  <Sparkles className="h-4 w-4" />
                                </Button>
                              )}
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label={`Detail ${row.hostname}`}
                                title="Detail domain"
                                onClick={() => {
                                  setReviewNote('');
                                  setDetailRow(row);
                                }}
                                className="border-muted-foreground/40 dark:border-muted-foreground/40"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label={`Tandai aman ${row.hostname}`}
                                title="Tandai Aman"
                                disabled={isBusy || row.decision === 'allow'}
                                onClick={() => void submitDecision(row, 'allow')}
                                className="border-muted-foreground/40 dark:border-muted-foreground/40"
                              >
                                <Check className="h-4 w-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                aria-label={`Blokir ${row.hostname}`}
                                title="Blokir"
                                disabled={isBusy || row.decision === 'block'}
                                onClick={() => void submitDecision(row, 'block')}
                                className="border-muted-foreground/40 text-destructive hover:bg-destructive/10 hover:text-destructive dark:border-muted-foreground/40 dark:hover:bg-destructive/20"
                              >
                                <ShieldBan className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-0">
            <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
              <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
              <Select
                value={`${pageSize}`}
                onValueChange={(v) => {
                  setPageSize(Number(v));
                  setPage(1);
                }}
              >
                <SelectTrigger size="sm" className="w-full sm:w-[70px]" aria-label="Baris per halaman">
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
                Halaman {safePage} dari {totalPages}
                {filteredTotal > 0 && (
                  <span className="ml-1.5 font-normal text-muted-foreground">
                    ({filteredTotal} domain)
                  </span>
                )}
              </div>
              <div className="order-2 flex justify-between gap-2 sm:order-none sm:ml-4 sm:justify-end sm:gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="flex-1 sm:flex-none"
                >
                  <ChevronLeft className="h-4 w-4 shrink-0" />
                  <span className="ml-1 hidden sm:inline">Sebelumnya</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="flex-1 sm:flex-none"
                >
                  <span className="hidden sm:inline">Berikutnya</span>
                  <ChevronRight className="h-4 w-4 shrink-0 sm:ml-1" />
                </Button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Detail & Review Dialog */}
      <Dialog open={Boolean(detailRow)} onOpenChange={(open) => !open && setDetailRow(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono text-base">{detailRow?.hostname}</DialogTitle>
          </DialogHeader>
          {detailRow && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-md border p-3">
                <div>
                  <p className="text-xs text-muted-foreground">Kategori</p>
                  <p className="font-medium">{categoryLabel(detailRow.category)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Keyakinan</p>
                  <p className="font-medium tabular-nums">
                    {detailRow.confidence !== null
                      ? `${Math.round(detailRow.confidence * 100)}%`
                      : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Kebijakan</p>
                  <p className="font-mono text-xs">{detailRow.course_policy}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Model / Sumber</p>
                  <p className="font-mono text-xs">{detailRow.model || detailRow.source}</p>
                </div>
              </div>

              {detailRow.reason_id && (
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Alasan</Label>
                  <p className="rounded-md bg-muted px-3 py-2 text-sm">{detailRow.reason_id}</p>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="review-note">Catatan (opsional)</Label>
                <Textarea
                  id="review-note"
                  rows={2}
                  value={reviewNote}
                  onChange={(e) => setReviewNote(e.target.value)}
                  placeholder="Alasan singkat..."
                />
              </div>

              <DialogFooter className="gap-2 sm:gap-2">
                {detailRow.decision === 'review' && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isReReviewing || busyKey !== null}
                    onClick={() =>
                      void handleReReviewItems([
                        { hostname: detailRow.hostname, coursePolicy: detailRow.course_policy },
                      ])
                    }
                  >
                    <Sparkles className="mr-1.5 size-3.5" />
                    Re-Tinjau AI
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  disabled={busyKey !== null}
                  onClick={() => void submitDecision(detailRow, 'allow', reviewNote)}
                >
                  Tandai Aman
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busyKey !== null}
                  onClick={() => void submitDecision(detailRow, 'block', reviewNote)}
                >
                  Blokir
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Manual Enqueue Dialog */}
      <Dialog open={isEnqueueOpen} onOpenChange={setIsEnqueueOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Analisis Domain</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => void handleEnqueueSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="enqueue-domains">Hostname</Label>
              <Textarea
                id="enqueue-domains"
                rows={4}
                value={enqueueInput}
                onChange={(e) => setEnqueueInput(e.target.value)}
                placeholder={'contoh-ai.com\nquiz-helper.net'}
                className="font-mono text-sm"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="enqueue-policy">Konteks Kebijakan</Label>
              <Select value={enqueuePolicy} onValueChange={setEnqueuePolicy}>
                <SelectTrigger id="enqueue-policy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="DEFAULT">DEFAULT</SelectItem>
                    <SelectItem value="UJIAN_KETAT">UJIAN_KETAT</SelectItem>
                    <SelectItem value="PRAKTIKUM_WEB">PRAKTIKUM_WEB</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEnqueueOpen(false)}
                disabled={isSubmittingEnqueue}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isSubmittingEnqueue || !enqueueInput.trim()}>
                {isSubmittingEnqueue ? 'Mengirim...' : 'Kirim ke Antrean'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
