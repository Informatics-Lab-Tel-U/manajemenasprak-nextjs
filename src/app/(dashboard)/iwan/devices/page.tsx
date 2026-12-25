'use client';

import * as React from 'react';
import { useIwanPolling } from '@/hooks/useIwanPolling';
import { fetchIwanData } from '@/lib/iwanPolling';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { RefreshCw, Search, Copy, Edit2, Trash2, Check, Monitor, Wifi, WifiOff, ChevronLeft, ChevronRight } from 'lucide-react';

// Lebih lega dari px-2 default di sisi tepi tabel, supaya kolom pertama dan terakhir tidak menempel ke border.
const TABLE_EDGE_PADDING =
  '[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4';

interface DeviceItem {
  id: string;
  roomId: string;
  roomName: string;
  label: string;
  seatNumber: number;
  macAddress: string;
  localIp: string;
  port: number;
  hostnameRaw: string | null;
  status: string;
  computedStatus: 'online' | 'offline' | 'streaming';
  activeViewer: string | null;
  lmsAccount: string | null;
  lmsAccountName: string | null;
  lmsAccountSource: string | null;
  lmsAccountDetectedAt: string | null;
  lastSeen: string;
}

interface RoomOption {
  id: string;
  name: string;
}

interface IwanDevicePage {
  items: DeviceItem[];
  totalCount: number;
  onlineCount: number;
  offlineCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export default function IwanDevicesPage() {
  const [devices, setDevices] = React.useState<DeviceItem[]>([]);
  const [rooms, setRooms] = React.useState<RoomOption[]>([]);
  const [selectedRoomFilter, setSelectedRoomFilter] = React.useState<string>('ALL');
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = React.useState<string>('');
  const [currentPage, setCurrentPage] = React.useState<number>(1);
  const [pageSize, setPageSize] = React.useState<number>(10);
  const [totalCount, setTotalCount] = React.useState<number>(0);
  const [onlineCount, setOnlineCount] = React.useState<number>(0);
  const [offlineCount, setOfflineCount] = React.useState<number>(0);
  const [totalPages, setTotalPages] = React.useState<number>(1);
  const [isLoading, setIsLoading] = React.useState(true);
  const [autoRefresh, setAutoRefresh] = React.useState(false);
  const [lastUpdated, setLastUpdated] = React.useState(0);
  const [copiedMac, setCopiedMac] = React.useState<string | null>(null);

  const [editingDevice, setEditingDevice] = React.useState<DeviceItem | null>(null);
  const [editLabel, setEditLabel] = React.useState('');
  const [editSeatNumber, setEditSeatNumber] = React.useState(1);
  const [editRoomId, setEditRoomId] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const [deletingDevice, setDeletingDevice] = React.useState<DeviceItem | null>(null);

  const deviceRequest = React.useRef<AbortController | null>(null);
  const loadDevices = React.useCallback(async (signal?: AbortSignal) => {
    deviceRequest.current?.abort();
    const controller = new AbortController();
    deviceRequest.current = controller;
    const requestSignal = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;

    const params = new URLSearchParams({
      page: String(currentPage),
      pageSize: String(pageSize),
      search: debouncedSearchQuery,
    });
    if (selectedRoomFilter !== 'ALL') params.set('roomId', selectedRoomFilter);

    try {
      const data = await fetchIwanData<IwanDevicePage>(`/api/iwan/devices?${params.toString()}`, requestSignal);
      if (!requestSignal.aborted) {
        setDevices(data.items);
        setTotalCount(data.totalCount);
        setOnlineCount(data.onlineCount);
        setOfflineCount(data.offlineCount);
        setTotalPages(data.totalPages);
        setLastUpdated(Date.now());
      }
    } catch (error) {
      if (!requestSignal.aborted) throw error;
    } finally {
      if (deviceRequest.current === controller) deviceRequest.current = null;
      if (!requestSignal.aborted) setIsLoading(false);
    }
  }, [selectedRoomFilter, currentPage, pageSize, debouncedSearchQuery]);

  const loadRoomOptions = React.useCallback(async (signal?: AbortSignal) => {
    const data = await fetchIwanData<RoomOption[]>('/api/iwan/rooms?view=options', signal);
    if (!signal?.aborted) setRooms(data);
  }, []);

  const fetchData = React.useCallback(async () => {
    try {
      await Promise.all([loadDevices(), loadRoomOptions()]);
    } catch {
      toast.error('Gagal memuat data perangkat');
    }
  }, [loadDevices, loadRoomOptions]);

  const pollDevices = React.useCallback((signal: AbortSignal) => loadDevices(signal), [loadDevices]);
  const pollDevicesIfIdle = React.useCallback(
    (signal: AbortSignal) => deviceRequest.current ? Promise.resolve() : loadDevices(signal),
    [loadDevices],
  );
  useIwanPolling(pollDevices, 0, 'Gagal memuat data perangkat');
  useIwanPolling(pollDevicesIfIdle, 8000, 'Gagal memuat data perangkat', autoRefresh, false);
  useIwanPolling(loadRoomOptions, 0, 'Gagal memuat daftar ruangan');
  React.useEffect(() => () => deviceRequest.current?.abort(), []);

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

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDevice) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/iwan/devices/${editingDevice.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ label: editLabel.trim(), seatNumber: Number(editSeatNumber), roomId: editRoomId }),
      });
      const json = await res.json();
      if (json.ok) {
        toast.success(`Perangkat ${editLabel} berhasil diperbarui`);
        setEditingDevice(null);
        await fetchData();
      } else {
        toast.error(json.error || 'Gagal memperbarui perangkat');
      }
    } catch {
      toast.error('Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteSubmit() {
    if (!deletingDevice) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/iwan/devices/${deletingDevice.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.ok) {
        toast.success(`Kuncian hardware ${deletingDevice.label} berhasil dihapus`);
        setDeletingDevice(null);
        await fetchData();
      } else {
        toast.error(json.error || 'Gagal menghapus');
      }
    } catch {
      toast.error('Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCopy(mac: string) {
    navigator.clipboard.writeText(mac);
    setCopiedMac(mac);
    toast.success(`MAC Address ${mac} disalin`);
    setTimeout(() => setCopiedMac(null), 2000);
  }

  function formatRelativeTime(dateStr: string) {
    const diffSeconds = Math.round((lastUpdated - new Date(dateStr).getTime()) / 1000);
    if (diffSeconds < 15) return 'Baru saja';
    if (diffSeconds < 60) return `${diffSeconds} detik lalu`;
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} jam lalu`;
    return `${Math.floor(diffHours / 24)} hari lalu`;
  }

  const paginatedDevices = devices;

  return (
    <div className="container mx-auto max-w-[2000px] 2xl:px-8 space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">Pemetaan PC</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Kelola pemetaan perangkat PC Lab dan status koneksi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={autoRefresh ? 'secondary' : 'outline'}
            size="sm"
            aria-label="Pembaruan otomatis daftar perangkat"
            aria-pressed={autoRefresh}
            onClick={() => setAutoRefresh((current) => !current)}
          >
            Otomatis: {autoRefresh ? 'ON (8 dtk)' : 'OFF'}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchData}>
            <RefreshCw data-icon="inline-start" />
            Segarkan
          </Button>
        </div>
      </div>

      {/* Stat Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total PC Terdaftar"
          value={totalCount}
          headlineIcon={Monitor}
          description="Perangkat terikat di ruangan lab"
          loading={isLoading && devices.length === 0}
        />
        <StatCard
          title="Online"
          value={onlineCount}
          headlineIcon={Wifi}
          description="Perangkat aktif mengirim heartbeat"
          loading={isLoading && devices.length === 0}
          badge={
            totalCount > 0
              ? {
                  label: `${Math.round((onlineCount / totalCount) * 100)}%`,
                  icon: Wifi,
                }
              : undefined
          }
        />
        <StatCard
          title="Offline"
          value={offlineCount}
          headlineIcon={WifiOff}
          description="Tidak ada heartbeat terbaru"
          loading={isLoading && devices.length === 0}
          badge={
            totalCount - onlineCount > 0
              ? {
                  label: `${offlineCount} Offline`,
                  icon: WifiOff,
                  tone: 'warning',
                }
              : undefined
          }
        />
      </div>

      <div className="space-y-4">
        {/* Filter Bar */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Cari label, MAC address, IP, hostname..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>
          <div className="sm:ml-auto">
            <Select
              value={selectedRoomFilter}
              onValueChange={(value) => {
                setSelectedRoomFilter(value);
                setCurrentPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Pilih Ruangan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Ruangan</SelectItem>
                {rooms.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Table */}
        {isLoading && devices.length === 0 ? (
          <TableSkeleton
            columnCount={9}
            rowCount={Math.min(pageSize, 5)}
            columnWidths={['64px', '140px', '140px', '170px', '150px', '150px', '200px', '120px', '140px']}
            hasActions
          />
        ) : (
          <div className="overflow-hidden rounded-md border">
            <Table
              aria-label="Tabel perangkat terdaftar"
              className={`2xl:text-base ${TABLE_EDGE_PADDING}`}
            >
              <TableHeader className="bg-muted">
                <TableRow>
                  <TableHead>No.</TableHead>
                  <TableHead>Label PC</TableHead>
                  <TableHead>Ruangan</TableHead>
                  <TableHead>MAC Address</TableHead>
                  <TableHead>IP LAN Terkini</TableHead>
                  <TableHead>Hostname Windows</TableHead>
                  <TableHead>Akun LMS</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Detak Terakhir</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedDevices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="h-32 text-center text-muted-foreground">
                      Tidak ada perangkat yang sesuai.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedDevices.map((dev) => {
                    const isOnline = dev.computedStatus !== 'offline';
                    const isStreaming = dev.computedStatus === 'streaming';
                    return (
                      <TableRow key={dev.id}>
                        <TableCell className="font-medium tabular-nums">#{dev.seatNumber}</TableCell>
                        <TableCell className="font-medium">{dev.label}</TableCell>
                        <TableCell>
                          {dev.roomName}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="gap-1.5 px-1.5 font-mono">
                            {dev.macAddress}
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleCopy(dev.macAddress)}
                              className="h-4 w-4 p-0 text-muted-foreground hover:text-foreground"
                              aria-label={`Salin MAC ${dev.macAddress}`}
                            >
                              {copiedMac === dev.macAddress
                                ? <Check className="h-3.5 w-3.5 text-emerald-500" />
                                : <Copy className="h-3.5 w-3.5" />}
                            </Button>
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs tabular-nums">{dev.localIp}:{dev.port}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {dev.hostnameRaw || '-'}
                        </TableCell>
                        <TableCell className="text-xs">
                          {dev.lmsAccount ? (
                            <div className="max-w-[220px] min-w-0">
                              <p className="truncate font-mono text-foreground" title={dev.lmsAccount}>
                                {dev.lmsAccount}
                              </p>
                              {dev.lmsAccountName ? (
                                <p className="truncate text-muted-foreground" title={dev.lmsAccountName}>
                                  {dev.lmsAccountName}
                                </p>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {isStreaming ? (
                            <Badge variant="outline" className="gap-1.5 px-1.5 text-muted-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-blue-500 motion-safe:animate-pulse" />Streaming
                            </Badge>
                          ) : isOnline ? (
                            <Badge variant="outline" className="gap-1.5 px-1.5 text-muted-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Online
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1.5 px-1.5 text-muted-foreground">
                              <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />Offline
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground tabular-nums">
                          {formatRelativeTime(dev.lastSeen)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="outline"
                              size="icon-sm"
                              className="border-muted-foreground/40 dark:border-muted-foreground/40"
                              aria-label={`Edit ${dev.label}`}
                              onClick={() => {
                                setEditingDevice(dev);
                                setEditLabel(dev.label);
                                setEditSeatNumber(dev.seatNumber);
                                setEditRoomId(dev.roomId);
                              }}
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="icon-sm"
                              aria-label={`Hapus ${dev.label}`}
                              onClick={() => setDeletingDevice(dev)}
                              className="border-muted-foreground/40 text-destructive hover:bg-destructive/10 hover:text-destructive dark:border-muted-foreground/40 dark:hover:bg-destructive/20"
                            >
                              <Trash2 className="h-4 w-4" />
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

        {/* Pagination */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-0">
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
            <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
            <Select
              value={String(pageSize)}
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
                    <SelectItem key={size} value={String(size)}>{size}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end sm:gap-0">
            <div className="order-3 flex w-full items-center justify-center text-sm font-medium tabular-nums sm:order-none sm:w-auto sm:min-w-[120px]">
              Halaman {Math.min(currentPage, totalPages)} dari {totalPages}
            </div>
            <div className="order-2 flex justify-between gap-2 sm:order-none sm:ml-4 sm:justify-end sm:gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={Math.min(currentPage, totalPages) <= 1}
                className="flex-1 sm:flex-none"
              >
                <ChevronLeft className="h-4 w-4 shrink-0" />
                <span className="ml-1 hidden sm:inline">Sebelumnya</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                disabled={Math.min(currentPage, totalPages) >= totalPages}
                className="flex-1 sm:flex-none"
              >
                <span className="hidden sm:inline">Berikutnya</span>
                <ChevronRight className="h-4 w-4 shrink-0 sm:ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={Boolean(editingDevice)} onOpenChange={(open) => !open && setEditingDevice(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Informasi Perangkat</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-label">Label Meja</Label>
              <Input id="edit-label" value={editLabel} onChange={(e) => setEditLabel(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-seat">Nomor Kursi Fisik</Label>
              <Input
                id="edit-seat"
                type="number"
                min={1}
                max={100}
                value={editSeatNumber}
                onChange={(e) => setEditSeatNumber(Number(e.target.value))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-room">Ruangan Lab</Label>
              <Select value={editRoomId} onValueChange={setEditRoomId}>
                <SelectTrigger id="edit-room" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {rooms.map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="rounded-md border bg-muted/40 p-2.5 font-mono text-xs text-muted-foreground">
              MAC terikat: {editingDevice?.macAddress}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingDevice(null)}>Batal</Button>
              <Button type="submit" disabled={isSubmitting}>Simpan Perubahan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete AlertDialog */}
      <AlertDialog open={Boolean(deletingDevice)} onOpenChange={(open) => !open && setDeletingDevice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Pemetaan Hardware?</AlertDialogTitle>
            <AlertDialogDescription>
              Ini akan melepas kuncian MAC address <strong>{deletingDevice?.macAddress}</strong> dari{' '}
              <strong>{deletingDevice?.label}</strong>. Gunakan ini jika PC telah dipindahkan atau diganti secara permanen.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteSubmit} variant="destructive">
              Hapus Pemetaan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
