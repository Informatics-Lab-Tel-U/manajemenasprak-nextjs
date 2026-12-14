'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useIwanPolling } from '@/hooks/useIwanPolling';
import {
  useIwanEvidenceRealtime,
  type EvidenceLogItem,
} from '@/hooks/useIwanEvidenceRealtime';
import { fetchIwanData } from '@/lib/iwanPolling';
import { DEFAULT_FORBIDDEN_PATTERNS, type IwanPolicyState } from '@/lib/iwanPolicy';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TableSkeleton } from '@/components/ui/TableSkeleton';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  ImageOff,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

const TABLE_EDGE_PADDING =
  '[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4';

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  confirmed_cheat: {
    label: 'Curang',
    className: 'border-destructive/30 bg-destructive/10 text-destructive',
  },
  false_positive: {
    label: 'False Positive',
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  },
  uncertain: {
    label: 'Perlu Cek',
    className: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  },
  ai_reviewing: {
    label: 'AI Memeriksa',
    className: 'border-border bg-muted text-muted-foreground',
  },
  pending: {
    label: 'Menunggu AI',
    className: 'border-border bg-muted text-muted-foreground',
  },
};

interface RoomOption {
  id: string;
  name: string;
}

function IwanEvidenceContent() {
  const searchParams = useSearchParams();
  const initialRoomParam = searchParams.get('roomId') || 'ALL';

  const [rooms, setRooms] = React.useState<RoomOption[]>([]);
  const [selectedRoomFilter, setSelectedRoomFilter] = React.useState<string>(initialRoomParam);
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [markedOnly, setMarkedOnly] = React.useState<boolean>(false);
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const [pageSize, setPageSize] = React.useState<number>(10);
  const [realtimeEnabled, setRealtimeEnabled] = React.useState(true);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = React.useState<string>('');

  const {
    logs,
    setLogs,
    totalCount,
    totalPages,
    isLoading,
    loadError,
    lastUpdated,
    loadEvidenceLogs,
  } = useIwanEvidenceRealtime({
    roomId: selectedRoomFilter,
    page: currentPage,
    pageSize,
    searchQuery: debouncedSearchQuery,
    markedOnly,
    reviewStatus: statusFilter,
    enabled: realtimeEnabled,
  });

  const [selectedEvidence, setSelectedEvidence] = React.useState<EvidenceLogItem | null>(null);
  const [deletingEvidence, setDeletingEvidence] = React.useState<EvidenceLogItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [markingIds, setMarkingIds] = React.useState<Set<string>>(() => new Set());
  const [triagingIds, setTriagingIds] = React.useState<Set<string>>(() => new Set());
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(() => new Set());
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = React.useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = React.useState(false);
  const [isRoomDeleteOpen, setIsRoomDeleteOpen] = React.useState(false);
  const [isRoomDeleting, setIsRoomDeleting] = React.useState(false);
  const [failedThumbnails, setFailedThumbnails] = React.useState<Set<string>>(() => new Set());

  const [blocklistCount, setBlocklistCount] = React.useState<number>(
    DEFAULT_FORBIDDEN_PATTERNS.length,
  );

  const loadRoomOptions = React.useCallback(async (signal?: AbortSignal) => {
    const data = await fetchIwanData<RoomOption[]>('/api/iwan/rooms?view=options', signal);
    if (!signal?.aborted) setRooms(data);
  }, []);

  const loadPolicy = React.useCallback(async (signal?: AbortSignal) => {
    const data = await fetchIwanData<IwanPolicyState>('/api/iwan/policy', signal);
    if (!signal?.aborted && Array.isArray(data?.forbiddenPatterns)) {
      const feedCount = Array.isArray(data.feedDomains) ? data.feedDomains.length : 0;
      setBlocklistCount(data.forbiddenPatterns.length + feedCount);
    }
  }, []);

  const fetchData = React.useCallback(async () => {
    try {
      await Promise.all([loadEvidenceLogs(), loadRoomOptions(), loadPolicy()]);
    } catch {
      toast.error('Gagal memuat log kecurangan');
    }
  }, [loadEvidenceLogs, loadRoomOptions, loadPolicy]);

  const pollLogs = React.useCallback(
    (signal: AbortSignal) => loadEvidenceLogs(signal),
    [loadEvidenceLogs],
  );

  useIwanPolling(pollLogs, 0, 'Gagal memuat log kecurangan');
  useIwanPolling(loadRoomOptions, 0, 'Gagal memuat daftar ruangan');
  useIwanPolling(loadPolicy, 0, 'Gagal memuat daftar kata kunci kecurangan');

  async function handleConfirmDelete() {
    if (!deletingEvidence) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/iwan/evidence/${deletingEvidence.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (json.ok) {
        toast.success(`Bukti insiden ${deletingEvidence.deviceLabel} dihapus`);
        setLogs((prev) => prev.filter((item) => item.id !== deletingEvidence.id));
        setSelectedIds((prev) => {
          if (!prev.has(deletingEvidence.id)) return prev;
          const next = new Set(prev);
          next.delete(deletingEvidence.id);
          return next;
        });
        if (selectedEvidence?.id === deletingEvidence.id) {
          setSelectedEvidence(null);
        }
        setDeletingEvidence(null);
      } else {
        toast.error(json.error || 'Gagal menghapus bukti insiden');
      }
    } catch {
      toast.error('Terjadi kesalahan saat menghapus bukti insiden');
    } finally {
      setIsDeleting(false);
    }
  }

  const toggleSelectRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  async function handleToggleMark(item: EvidenceLogItem) {
    const nextMarked = !item.isMarked;
    setMarkingIds((prev) => new Set(prev).add(item.id));
    setLogs((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, isMarked: nextMarked } : row)),
    );
    setSelectedEvidence((prev) =>
      prev?.id === item.id ? { ...prev, isMarked: nextMarked } : prev,
    );

    try {
      const res = await fetch(`/api/iwan/evidence/${item.id}/mark`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isMarked: nextMarked }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal memperbarui tanda bukti');
      }
      if (markedOnly && !nextMarked) {
        setLogs((prev) => prev.filter((row) => row.id !== item.id));
      }
      toast.success(nextMarked ? 'Bukti ditandai' : 'Tanda bukti dihapus');
    } catch (err) {
      setLogs((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, isMarked: item.isMarked } : row)),
      );
      setSelectedEvidence((prev) =>
        prev?.id === item.id ? { ...prev, isMarked: item.isMarked } : prev,
      );
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui tanda bukti');
    } finally {
      setMarkingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }

  async function handleTriage(
    item: EvidenceLogItem,
    status: 'confirmed_cheat' | 'false_positive',
  ) {
    setTriagingIds((prev) => new Set(prev).add(item.id));
    try {
      const res = await fetch(`/api/iwan/evidence/${item.id}/triage`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, applyLearning: status === 'false_positive' }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        throw new Error(json?.error || 'Gagal memperbarui label log');
      }
      const updated: EvidenceLogItem = json.data;
      setLogs((prev) => prev.map((row) => (row.id === item.id ? updated : row)));
      setSelectedEvidence((prev) => (prev?.id === item.id ? updated : prev));
      toast.success(
        status === 'false_positive'
          ? 'Ditandai False Positive dan aturan pengecualian diperbarui'
          : 'Dikonfirmasi sebagai kecurangan',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui label log');
    } finally {
      setTriagingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }

  async function handleConfirmBulkDelete() {
    const idsToDelete = logs.filter((l) => selectedIds.has(l.id)).map((l) => l.id);
    if (idsToDelete.length === 0) {
      setIsBulkDeleteOpen(false);
      return;
    }

    setIsBulkDeleting(true);
    try {
      // Try single-request bulk-delete endpoint first to minimize CF Workers requests
      const bulkRes = await fetch('/api/iwan/evidence/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: idsToDelete }),
      });

      if (bulkRes.status === 404 || bulkRes.status === 405) {
        // Graceful fallback if backend bulk-delete route is not yet deployed
        const results = await Promise.all(
          idsToDelete.map((id) =>
            fetch(`/api/iwan/evidence/${id}`, { method: 'DELETE' }).then((r) => r.json()),
          ),
        );
        const failed = results.filter((r) => !r?.ok).length;
        if (failed > 0) {
          toast.error(`${failed} item gagal dihapus`);
        } else {
          toast.success(`${idsToDelete.length} bukti insiden dihapus`);
        }
      } else {
        const json = await bulkRes.json();
        if (!json?.ok) {
          toast.error(json?.error || 'Gagal menghapus bukti insiden terpilih');
          return;
        }
        toast.success(`${idsToDelete.length} bukti insiden dihapus`);
      }

      const deletedSet = new Set(idsToDelete);
      setLogs((prev) => prev.filter((item) => !deletedSet.has(item.id)));
      setSelectedIds(new Set());
      if (selectedEvidence && deletedSet.has(selectedEvidence.id)) {
        setSelectedEvidence(null);
      }
      setIsBulkDeleteOpen(false);
    } catch {
      toast.error('Terjadi kesalahan saat menghapus bukti insiden terpilih');
    } finally {
      setIsBulkDeleting(false);
    }
  }

  const selectedRoomName = React.useMemo(() => {
    if (selectedRoomFilter === 'ALL') return '';
    return (
      rooms.find((r) => r.id === selectedRoomFilter)?.name ||
      logs.find((l) => l.roomId === selectedRoomFilter)?.roomName ||
      'Ruangan Terpilih'
    );
  }, [selectedRoomFilter, rooms, logs]);

  async function handleConfirmRoomBulkDelete() {
    if (selectedRoomFilter === 'ALL') {
      setIsRoomDeleteOpen(false);
      return;
    }

    setIsRoomDeleting(true);
    try {
      const res = await fetch('/api/iwan/evidence/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: selectedRoomFilter }),
      });
      const json = await res.json();
      if (!res.ok || !json?.ok) {
        toast.error(json?.error || `Gagal menghapus log kecurangan di ruangan ${selectedRoomName}`);
        return;
      }

      const deletedCount = typeof json.deletedCount === 'number' ? json.deletedCount : 0;
      setLogs((prev) => prev.filter((item) => item.roomId !== selectedRoomFilter));
      setSelectedIds(new Set());
      if (selectedEvidence?.roomId === selectedRoomFilter) {
        setSelectedEvidence(null);
      }
      setIsRoomDeleteOpen(false);
      toast.success(`${deletedCount} log kecurangan di ruangan ${selectedRoomName} dihapus`);
    } catch {
      toast.error(`Terjadi kesalahan saat menghapus log ruangan ${selectedRoomName}`);
    } finally {
      setIsRoomDeleting(false);
    }
  }

  function formatRelativeTime(dateStr: string) {
    if (!lastUpdated) return new Date(dateStr).toLocaleString('id-ID');
    const diffSeconds = Math.max(0, Math.round((lastUpdated - new Date(dateStr).getTime()) / 1000));
    if (diffSeconds < 15) return 'Baru saja';
    if (diffSeconds < 60) return `${diffSeconds} detik lalu`;
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    return `${Math.floor(diffHours / 24)} hari lalu`;
  }

  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedLogs = logs;

  const visibleIdSet = new Set(logs.map((l) => l.id));
  const activeSelectedCount = Array.from(selectedIds).filter((id) => visibleIdSet.has(id)).length;
  const pageSelectedCount = paginatedLogs.filter((l) => selectedIds.has(l.id)).length;
  const allPageSelected = paginatedLogs.length > 0 && pageSelectedCount === paginatedLogs.length;
  const somePageSelected = pageSelectedCount > 0 && !allPageSelected;

  const toggleSelectPage = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      paginatedLogs.forEach((l) => {
        if (checked) next.add(l.id);
        else next.delete(l.id);
      });
      return next;
    });
  };

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  React.useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  return (
    <div className="container mx-auto max-w-[2000px] 2xl:px-8 space-y-6">
      {/* Header */}
      <div className="mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">Log Kecurangan</h1>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Switch
              id="auto-refresh-evidence"
              checked={realtimeEnabled}
              onCheckedChange={setRealtimeEnabled}
            />
            <Label htmlFor="auto-refresh-evidence" className="text-sm font-normal">
              Live
            </Label>
          </div>

          <Button asChild variant="outline" size="sm">
            <Link href="/iwan/blocklist">
              <Settings2 data-icon="inline-start" />
              Daftar Blokir ({blocklistCount})
            </Link>
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari label PC, nomor kursi, judul jendela..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
            }}
            className="pl-8"
            aria-label="Cari log kecurangan"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Button
            type="button"
            variant={markedOnly ? 'default' : 'outline'}
            size="sm"
            aria-pressed={markedOnly}
            onClick={() => {
              setMarkedOnly((prev) => !prev);
              setSelectedIds(new Set());
              setCurrentPage(1);
            }}
          >
            <Bookmark className={markedOnly ? 'mr-1.5 h-4 w-4 fill-current' : 'mr-1.5 h-4 w-4'} />
            Ditandai
          </Button>

          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter(value);
              setSelectedIds(new Set());
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-[170px]" aria-label="Filter label AI">
              <SelectValue placeholder="Semua Label" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Label</SelectItem>
              <SelectItem value="pending">Menunggu AI</SelectItem>
              <SelectItem value="confirmed_cheat">Curang</SelectItem>
              <SelectItem value="false_positive">False Positive</SelectItem>
              <SelectItem value="uncertain">Perlu Cek</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={selectedRoomFilter}
            onValueChange={(value) => {
              setSelectedRoomFilter(value);
              setSelectedIds(new Set());
              setCurrentPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-[200px]" aria-label="Filter ruangan laboratorium">
              <SelectValue placeholder="Pilih Ruangan" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Ruangan</SelectItem>
              {rooms.map((r) => (
                <SelectItem key={r.id} value={r.id}>
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedRoomFilter !== 'ALL' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsRoomDeleteOpen(true)}
              disabled={isLoading || isRoomDeleting || !logs.some((l) => l.roomId === selectedRoomFilter)}
              className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="mr-1.5 h-4 w-4" />
              Hapus Log Ruangan
            </Button>
          )}
        </div>
      </div>

      {/* Error State */}
      {loadError && !isLoading && (
        <div className="mb-4 flex flex-col items-start justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-4 sm:flex-row sm:items-center">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-destructive">Gagal memuat data log insiden</p>
            <p className="text-xs text-muted-foreground">{loadError}</p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchData}>
            Coba Lagi
          </Button>
        </div>
      )}

      {/* Bulk Action Bar */}
      {activeSelectedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-4 py-2.5">
          <span className="text-sm font-medium tabular-nums">
            {activeSelectedCount} item dipilih
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {!allPageSelected && paginatedLogs.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => toggleSelectPage(true)}
              >
                Pilih halaman ini ({paginatedLogs.length})
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              disabled={isBulkDeleting}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => setIsBulkDeleteOpen(true)}
              disabled={isBulkDeleting}
            >
              <Trash2 className="h-4 w-4 mr-1.5" />
              Hapus Terpilih ({activeSelectedCount})
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      {isLoading ? (
        <TableSkeleton
          columnCount={6}
          rowCount={Math.min(pageSize, 10)}
          columnWidths={['40px', '180px', '140px', '150px', '', '140px']}
          hasActions
        />
      ) : (
        <div className="overflow-hidden rounded-md border">
          <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
            <TableHeader className="bg-muted">
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allPageSelected ? true : somePageSelected ? 'indeterminate' : false}
                    onCheckedChange={(checked) => toggleSelectPage(checked === true)}
                    aria-label="Pilih semua baris di halaman ini"
                    disabled={paginatedLogs.length === 0}
                  />
                </TableHead>
                <TableHead className="w-[180px]">
                  Waktu Deteksi
                </TableHead>
                <TableHead className="w-[140px]">
                  Ruangan
                </TableHead>
                <TableHead className="w-[200px]">PC / Praktikan</TableHead>
                <TableHead>Judul Jendela Terdeteksi</TableHead>
                <TableHead className="w-[140px]">Bukti Layar</TableHead>
                <TableHead className="w-[175px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedLogs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-40 text-center">
                  {searchQuery.trim() || selectedRoomFilter !== 'ALL' || markedOnly ? (
                    <div className="mx-auto flex max-w-md flex-col items-center gap-2 py-4">
                      <p className="text-sm font-medium">
                        Tidak ada log kecurangan yang sesuai dengan filter saat ini.
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Ubah kata kunci pencarian, status tanda, atau tampilkan seluruh ruangan laboratorium.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-1"
                        onClick={() => {
                          setSearchQuery('');
                          setSelectedRoomFilter('ALL');
                          setMarkedOnly(false);
                          setCurrentPage(1);
                        }}
                      >
                        Reset Filter
                      </Button>
                    </div>
                  ) : (
                    <div className="mx-auto flex max-w-md flex-col items-center gap-2 py-4">
                      <p className="text-sm font-medium">
                        Belum ada log kecurangan yang tercatat.
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Tangkapan layar otomatis tercatat saat PC praktikan membuka domain atau kata
                        kunci yang ada di daftar blokir.
                      </p>
                      <Button asChild variant="outline" size="sm" className="mt-1">
                        <Link href="/iwan/devices">Periksa Status PC Terdaftar</Link>
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              paginatedLogs.map((item) => (
                <TableRow
                  key={item.id}
                  data-state={selectedIds.has(item.id) ? 'selected' : undefined}
                >
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.has(item.id)}
                      onCheckedChange={(checked) => toggleSelectRow(item.id, checked === true)}
                      aria-label={`Pilih bukti ${item.deviceLabel} kursi ${item.seatNumber}`}
                    />
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <div className="font-medium text-foreground">
                      {formatRelativeTime(item.detectedAt)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(item.detectedAt).toLocaleString('id-ID', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })}
                    </div>
                  </TableCell>
                  <TableCell>
                    {item.roomName}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    <div className="font-medium text-foreground">
                      PC {item.seatNumber}
                    </div>
                    {item.occupantName ? (
                      <div className="text-xs text-muted-foreground truncate max-w-[180px]" title={item.occupantName}>
                        {item.occupantName}
                        {item.occupantKelas ? ` · ${item.occupantKelas}` : ''}
                      </div>
                    ) : (
                      <div className="text-xs text-muted-foreground/70">
                        Penghuni tidak terdata
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="max-w-[380px]">
                    <p
                      className="truncate font-medium text-foreground"
                      title={item.windowTitle}
                    >
                      {item.windowTitle}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {(() => {
                        const badge = STATUS_LABELS[item.reviewStatus] ?? STATUS_LABELS.pending;
                        return (
                          <Badge variant="outline" className={`h-5 px-1.5 text-[11px] font-medium ${badge.className}`}>
                            {badge.label}
                            {typeof item.aiConfidence === 'number'
                              ? ` · ${Math.round(item.aiConfidence * 100)}%`
                              : ''}
                          </Badge>
                        );
                      })()}
                      {item.matchedPattern && (
                        <span className="text-[11px] text-muted-foreground font-mono truncate max-w-[220px]" title={`Pemicu: ${item.matchedPattern} (${item.triggerType || 'window_title'})`}>
                          {item.matchedPattern}
                          {item.triggerType ? ` · ${item.triggerType}` : ''}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => setSelectedEvidence(item)}
                      className="group relative flex h-12 w-20 items-center justify-center overflow-hidden rounded border bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      aria-label={`Perbesar bukti layar ${item.deviceLabel} kursi ${item.seatNumber}`}
                    >
                      {failedThumbnails.has(item.id) || !item.screenshotUrl ? (
                        <ImageOff className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      ) : (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={item.screenshotUrl}
                          alt={`Thumbnail bukti ${item.deviceLabel}`}
                          loading="lazy"
                          onError={() =>
                            setFailedThumbnails((prev) => {
                              if (prev.has(item.id)) return prev;
                              const next = new Set(prev);
                              next.add(item.id);
                              return next;
                            })
                          }
                          className="h-full w-full object-cover transition-opacity group-hover:opacity-80"
                        />
                      )}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        title="Tandai False Positive (Aman)"
                        aria-label={`Tandai false positive ${item.deviceLabel}`}
                        disabled={triagingIds.has(item.id)}
                        onClick={() => void handleTriage(item, 'false_positive')}
                        className={
                          item.reviewStatus === 'false_positive'
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'border-muted-foreground/40 text-muted-foreground hover:text-emerald-600'
                        }
                      >
                        <ShieldCheck className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        title="Konfirmasi Curang"
                        aria-label={`Konfirmasi curang ${item.deviceLabel}`}
                        disabled={triagingIds.has(item.id)}
                        onClick={() => void handleTriage(item, 'confirmed_cheat')}
                        className={
                          item.reviewStatus === 'confirmed_cheat'
                            ? 'border-destructive/60 bg-destructive/15 text-destructive'
                            : 'border-muted-foreground/40 text-muted-foreground hover:text-destructive'
                        }
                      >
                        <ShieldAlert className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={
                          item.isMarked
                            ? `Hapus tanda bukti ${item.deviceLabel}`
                            : `Tandai bukti ${item.deviceLabel}`
                        }
                        aria-pressed={item.isMarked}
                        disabled={markingIds.has(item.id)}
                        onClick={() => void handleToggleMark(item)}
                        className={
                          item.isMarked
                            ? 'border-amber-500/60 bg-amber-500/15 text-amber-600 hover:bg-amber-500/25 dark:text-amber-400'
                            : 'border-muted-foreground/40 text-muted-foreground hover:text-foreground dark:border-muted-foreground/40'
                        }
                      >
                        <Bookmark className={item.isMarked ? 'h-4 w-4 fill-current' : 'h-4 w-4'} />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        title="Tandai False Positive (Aman)"
                        aria-label={`Tandai false positive ${item.deviceLabel}`}
                        disabled={triagingIds.has(item.id)}
                        onClick={() => void handleTriage(item, 'false_positive')}
                        className={
                          item.reviewStatus === 'false_positive'
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'border-muted-foreground/40 text-muted-foreground hover:text-emerald-600'
                        }
                      >
                        <ShieldCheck className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        title="Konfirmasi Curang"
                        aria-label={`Konfirmasi curang ${item.deviceLabel}`}
                        disabled={triagingIds.has(item.id)}
                        onClick={() => void handleTriage(item, 'confirmed_cheat')}
                        className={
                          item.reviewStatus === 'confirmed_cheat'
                            ? 'border-destructive/60 bg-destructive/15 text-destructive'
                            : 'border-muted-foreground/40 text-muted-foreground hover:text-destructive'
                        }
                      >
                        <ShieldAlert className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={`Lihat bukti ${item.deviceLabel}`}
                        onClick={() => setSelectedEvidence(item)}
                        className="border-muted-foreground/40 dark:border-muted-foreground/40"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        title="Tandai False Positive (Aman)"
                        aria-label={`Tandai false positive ${item.deviceLabel}`}
                        disabled={triagingIds.has(item.id)}
                        onClick={() => void handleTriage(item, 'false_positive')}
                        className={
                          item.reviewStatus === 'false_positive'
                            ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'border-muted-foreground/40 text-muted-foreground hover:text-emerald-600'
                        }
                      >
                        <ShieldCheck className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        title="Konfirmasi Curang"
                        aria-label={`Konfirmasi curang ${item.deviceLabel}`}
                        disabled={triagingIds.has(item.id)}
                        onClick={() => void handleTriage(item, 'confirmed_cheat')}
                        className={
                          item.reviewStatus === 'confirmed_cheat'
                            ? 'border-destructive/60 bg-destructive/15 text-destructive'
                            : 'border-muted-foreground/40 text-muted-foreground hover:text-destructive'
                        }
                      >
                        <ShieldAlert className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label={`Hapus bukti insiden ${item.deviceLabel}`}
                        onClick={() => setDeletingEvidence(item)}
                        className="border-muted-foreground/40 text-destructive hover:bg-destructive/10 hover:text-destructive dark:border-muted-foreground/40 dark:hover:bg-destructive/20"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Pagination Controls */}
      <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-0">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
          <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
          <Select
            value={`${pageSize}`}
            onValueChange={(value) => {
              setPageSize(Number(value));
              setCurrentPage(1);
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
            Halaman {safeCurrentPage} dari {totalPages}
            {totalCount > 0 && (
              <span className="ml-1.5 font-normal text-muted-foreground">
                ({totalCount} log)
              </span>
            )}
          </div>
          <div className="order-2 flex justify-between gap-2 sm:order-none sm:ml-4 sm:justify-end sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safeCurrentPage <= 1}
              className="flex-1 sm:flex-none"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span className="ml-1 hidden sm:inline">Sebelumnya</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safeCurrentPage >= totalPages}
              className="flex-1 sm:flex-none"
            >
              <span className="hidden sm:inline">Berikutnya</span>
              <ChevronRight className="h-4 w-4 shrink-0 sm:ml-1" />
            </Button>
          </div>
        </div>
      </div>

      {/* Modal Preview Bukti Screenshot */}
      <Dialog
        open={Boolean(selectedEvidence)}
        onOpenChange={(open) => {
          if (!open) setSelectedEvidence(null);
        }}
      >
        <DialogContent className="w-[95vw] max-w-[95vw] sm:max-w-[95vw] max-h-[95vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Bukti Kecurangan · {selectedEvidence?.roomName} · PC{' '}
              {selectedEvidence ? String(selectedEvidence.seatNumber) : ''}
              {selectedEvidence?.occupantName ? ` · ${selectedEvidence.occupantName}` : ''}
            </DialogTitle>
          </DialogHeader>
          {selectedEvidence && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <span className="font-medium">{selectedEvidence.windowTitle}</span>
                  {(selectedEvidence.occupantName || selectedEvidence.occupantMatkul || selectedEvidence.occupantKelas) && (
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {[selectedEvidence.occupantName, selectedEvidence.occupantMatkul, selectedEvidence.occupantKelas]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  )}
                  {(selectedEvidence.matchedPattern || selectedEvidence.aiReason) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {selectedEvidence.matchedPattern && (
                        <span className="font-mono">
                          Pemicu: {selectedEvidence.matchedPattern}
                          {selectedEvidence.triggerType ? ` (${selectedEvidence.triggerType})` : ''}
                        </span>
                      )}
                      {selectedEvidence.aiReason && (
                        <span>· AI: {selectedEvidence.aiReason}</span>
                      )}
                    </div>
                  )}
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {new Date(selectedEvidence.detectedAt).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'medium',
                  })}
                </span>
              </div>
              <div className="overflow-hidden rounded-md border bg-muted/20">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedEvidence.screenshotUrl}
                  alt={`Bukti layar penuh ${selectedEvidence.deviceLabel}`}
                  className="max-h-[78vh] w-full object-contain"
                />
              </div>
              <DialogFooter className="flex-wrap justify-between gap-2 sm:justify-end">
                <Button
                  type="button"
                  variant={selectedEvidence.reviewStatus === 'false_positive' ? 'default' : 'outline'}
                  size="sm"
                  disabled={triagingIds.has(selectedEvidence.id)}
                  onClick={() => void handleTriage(selectedEvidence, 'false_positive')}
                >
                  <ShieldCheck className="h-4 w-4" />
                  False Positive
                </Button>
                <Button
                  type="button"
                  variant={selectedEvidence.reviewStatus === 'confirmed_cheat' ? 'destructive' : 'outline'}
                  size="sm"
                  disabled={triagingIds.has(selectedEvidence.id)}
                  onClick={() => void handleTriage(selectedEvidence, 'confirmed_cheat')}
                >
                  <ShieldAlert className="h-4 w-4" />
                  Konfirmasi Curang
                </Button>
                <Button
                  type="button"
                  variant={selectedEvidence.isMarked ? 'default' : 'outline'}
                  size="sm"
                  disabled={markingIds.has(selectedEvidence.id)}
                  onClick={() => void handleToggleMark(selectedEvidence)}
                >
                  <Bookmark
                    className={
                      selectedEvidence.isMarked ? 'h-4 w-4 fill-current' : 'h-4 w-4'
                    }
                  />
                  {selectedEvidence.isMarked ? 'Ditandai' : 'Tandai'}
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a
                    href={selectedEvidence.screenshotUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Buka Gambar Asli
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeletingEvidence(selectedEvidence)}
                >
                  <Trash2 className="h-4 w-4" />
                  Hapus Bukti
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedEvidence(null)}
                >
                  Tutup
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* AlertDialog Konfirmasi Hapus */}
      <AlertDialog
        open={Boolean(deletingEvidence)}
        onOpenChange={(open) => {
          if (!open) setDeletingEvidence(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Bukti Kecurangan?</AlertDialogTitle>
            <AlertDialogDescription>
              Catatan insiden untuk <strong>PC {deletingEvidence?.seatNumber}</strong> di ruangan{' '}
              {deletingEvidence?.roomName} beserta file screenshot di Supabase Storage akan dihapus permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={handleConfirmDelete}
              variant="destructive"
            >
              {isDeleting ? 'Menghapus...' : 'Hapus Permanen'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog Konfirmasi Hapus Massal */}
      <AlertDialog
        open={isBulkDeleteOpen}
        onOpenChange={(open) => {
          if (!isBulkDeleting) setIsBulkDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus {activeSelectedCount} Bukti Kecurangan?</AlertDialogTitle>
            <AlertDialogDescription>
              Sebanyak <strong>{activeSelectedCount}</strong> catatan insiden beserta file
              screenshot terkait di Supabase Storage akan dihapus permanen dan tidak dapat
              dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBulkDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isBulkDeleting}
              onClick={handleConfirmBulkDelete}
              variant="destructive"
            >
              {isBulkDeleting ? 'Menghapus...' : `Hapus ${activeSelectedCount} Item`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog Konfirmasi Hapus Log per Ruangan */}
      <AlertDialog
        open={isRoomDeleteOpen}
        onOpenChange={(open) => {
          if (!isRoomDeleting) setIsRoomDeleteOpen(open);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Semua Log Ruangan {selectedRoomName}?</AlertDialogTitle>
            <AlertDialogDescription>
              Seluruh catatan log kecurangan beserta file screenshot di ruangan{' '}
              <strong>{selectedRoomName}</strong> akan dihapus permanen dan tidak dapat
              dikembalikan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRoomDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isRoomDeleting}
              onClick={handleConfirmRoomBulkDelete}
              variant="destructive"
            >
              {isRoomDeleting ? 'Menghapus...' : 'Hapus Log Ruangan'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function IwanEvidencePage() {
  return (
    <React.Suspense
      fallback={
        <div className="container mx-auto max-w-[2000px] 2xl:px-8 space-y-6">
          <div className="h-36 flex items-center justify-center text-sm text-muted-foreground">
            Memuat halaman log kecurangan...
          </div>
        </div>
      }
    >
      <IwanEvidenceContent />
    </React.Suspense>
  );
}
