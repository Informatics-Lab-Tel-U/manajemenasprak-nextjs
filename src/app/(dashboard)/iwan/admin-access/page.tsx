'use client';

import * as React from 'react';
import { useIwanPolling } from '@/hooks/useIwanPolling';
import { fetchIwanData } from '@/lib/iwanPolling';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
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
  DialogTrigger,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Plus, RefreshCw, Copy, Trash2, Check, Laptop, Pencil, KeyRound } from 'lucide-react';

// Lebih lega dari px-2 default di sisi tepi tabel, supaya kolom pertama dan terakhir tidak menempel ke border.
const TABLE_EDGE_PADDING =
  '[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4';

interface AdminToken {
  id: string;
  pair_code: string;
  label: string;
  scope_all: boolean;
  allowed_room_ids: string[];
  can_broadcast?: boolean;
  can_attention?: boolean;
  can_lock?: boolean;
  is_paired: boolean;
  paired_at: string | null;
  last_used_at: string | null;
  created_at: string;
  status?: 'pending' | 'active' | 'revoked';
  bound_mac?: string | null;
  installation_id?: string | null;
}

interface RoomOption {
  id: string;
  name: string;
}

interface UnlockCodeRecord {
  id: string;
  code: string;
  label: string | null;
  created_at: string;
  expires_at: string;
  consumed_at: string | null;
  consumed_mac?: string | null;
  failed_attempts?: number;
  locked_at?: string | null;
}

export default function IwanAdminAccessPage() {
  const [activeTab, setActiveTab] = React.useState<'tokens' | 'unlock-codes'>('tokens');
  const [tokens, setTokens] = React.useState<AdminToken[]>([]);
  const [rooms, setRooms] = React.useState<RoomOption[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [newLabel, setNewLabel] = React.useState('');
  const [scopeAll, setScopeAll] = React.useState(false);
  const [selectedRoomIds, setSelectedRoomIds] = React.useState<string[]>([]);
  const [newCanBroadcast, setNewCanBroadcast] = React.useState(false);
  const [newCanAttention, setNewCanAttention] = React.useState(false);
  const [newCanLock, setNewCanLock] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const [generatedCodeResult, setGeneratedCodeResult] = React.useState<{
    code: string;
    label: string;
    kind: 'token' | 'unlock';
  } | null>(null);
  const [editingToken, setEditingToken] = React.useState<AdminToken | null>(null);
  const [editLabel, setEditLabel] = React.useState('');
  const [editScopeAll, setEditScopeAll] = React.useState(false);
  const [editRoomIds, setEditRoomIds] = React.useState<string[]>([]);
  const [editCanBroadcast, setEditCanBroadcast] = React.useState(false);
  const [editCanAttention, setEditCanAttention] = React.useState(false);
  const [editCanLock, setEditCanLock] = React.useState(false);
  const [deletingToken, setDeletingToken] = React.useState<AdminToken | null>(null);
  const [reissuingToken, setReissuingToken] = React.useState<AdminToken | null>(null);

  const [canManageUnlockCodes, setCanManageUnlockCodes] = React.useState(false);
  const [unlockCodes, setUnlockCodes] = React.useState<UnlockCodeRecord[]>([]);
  const [isCreatingUnlockCode, setIsCreatingUnlockCode] = React.useState(false);
  const [nowMs, setNowMs] = React.useState<number>(0);

  const loadData = React.useCallback(async (signal?: AbortSignal) => {
    try {
      const [tokenData, roomData, unlockRes] = await Promise.all([
        fetchIwanData<AdminToken[]>('/api/iwan/admin-tokens', signal),
        fetchIwanData<RoomOption[]>('/api/iwan/rooms?view=options', signal),
        fetch('/api/iwan/admin-unlock-codes', { signal, cache: 'no-store' }).catch(() => null),
      ]);
      if (!signal?.aborted) {
        setTokens(tokenData);
        setRooms(roomData);
        setNowMs(Date.now());
        if (unlockRes && unlockRes.ok) {
          const json = await unlockRes.json().catch(() => null);
          if (json?.ok && Array.isArray(json.data)) {
            setCanManageUnlockCodes(true);
            setUnlockCodes(json.data);
          }
        }
      }
    } finally {
      if (!signal?.aborted) setIsLoading(false);
    }
  }, []);
  const fetchData = React.useCallback(async () => {
    try {
      await loadData();
    } catch {
      toast.error('Gagal memuat token admin');
    }
  }, [loadData]);

  useIwanPolling(loadData, 0, 'Gagal memuat token admin');

  React.useEffect(() => {
    if (!canManageUnlockCodes) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [canManageUnlockCodes]);

  async function handleCreateToken(e: React.FormEvent) {
    e.preventDefault();
    if (!newLabel.trim()) return toast.error('Label konsol admin wajib diisi');
    if (!scopeAll && selectedRoomIds.length === 0) {
      return toast.error('Pilih minimal satu ruangan atau centang Semua Ruangan');
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/iwan/admin-tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: newLabel.trim(),
          scopeAll,
          allowedRoomIds: scopeAll ? [] : selectedRoomIds,
          canBroadcast: newCanBroadcast,
          canAttention: newCanAttention,
          canLock: newCanLock,
        }),
      });
      const json = await res.json();
      if (json.ok && json.data) {
        setIsCreateOpen(false);
        setGeneratedCodeResult({ code: json.data.pair_code, label: json.data.label, kind: 'token' });
        setNewLabel('');
        setScopeAll(false);
        setSelectedRoomIds([]);
        setNewCanBroadcast(false);
        setNewCanAttention(false);
        setNewCanLock(false);
        await fetchData();
      } else {
        toast.error(json.error || 'Gagal membuat kode admin');
      }
    } catch {
      toast.error('Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  }

  function openEditDialog(tok: AdminToken) {
    setEditingToken(tok);
    setEditLabel(tok.label);
    setEditScopeAll(tok.scope_all);
    setEditRoomIds(tok.allowed_room_ids ?? []);
    setEditCanBroadcast(Boolean(tok.can_broadcast));
    setEditCanAttention(Boolean(tok.can_attention));
    setEditCanLock(Boolean(tok.can_lock));
  }

  async function handleUpdateToken(e: React.FormEvent) {
    e.preventDefault();
    if (!editingToken) return;
    if (!editLabel.trim()) return toast.error('Label konsol admin wajib diisi');
    if (!editScopeAll && editRoomIds.length === 0) {
      return toast.error('Pilih minimal satu ruangan atau centang Semua Ruangan');
    }
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/iwan/admin-tokens/${editingToken.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: editLabel.trim(),
          scopeAll: editScopeAll,
          allowedRoomIds: editScopeAll ? [] : editRoomIds,
          canBroadcast: editCanBroadcast,
          canAttention: editCanAttention,
          canLock: editCanLock,
        }),
      });
      const json = await res.json();
      if (json.ok) {
        toast.success(`Konsol ${editLabel.trim()} berhasil diperbarui`);
        setEditingToken(null);
        await fetchData();
      } else {
        toast.error(json.error || 'Gagal memperbarui akses admin');
      }
    } catch {
      toast.error('Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteSubmit() {
    if (!deletingToken) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/iwan/admin-tokens/${deletingToken.id}/revoke`, { method: 'POST' });
      const json = await res.json();
      if (json.ok) {
        toast.success(`Akses admin ${deletingToken.label} berhasil dicabut`);
        setDeletingToken(null);
        await fetchData();
      } else {
        toast.error(json.error || 'Gagal mencabut akses');
      }
    } catch {
      toast.error('Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReissueSubmit() {
    if (!reissuingToken) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/iwan/admin-tokens/${reissuingToken.id}/reissue`, { method: 'POST' });
      const json = await res.json();
      if (json.ok && json.data) {
        const label = reissuingToken.label;
        setReissuingToken(null);
        setGeneratedCodeResult({ code: json.data.pair_code, label, kind: 'token' });
        await fetchData();
      } else {
        toast.error(json.error || 'Gagal menerbitkan ulang kode');
      }
    } catch {
      toast.error('Terjadi kesalahan');
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCopy(code: string) {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success('Kode disalin');
    setTimeout(() => setCopiedCode(null), 2000);
  }

  async function handleCreateUnlockCode() {
    setIsCreatingUnlockCode(true);
    try {
      const res = await fetch('/api/iwan/admin-unlock-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (json.ok && json.data) {
        setGeneratedCodeResult({
          code: json.data.code,
          label: 'Berlaku 10 menit, 1 kali pakai',
          kind: 'unlock',
        });
        await fetchData();
      } else {
        toast.error(json.error || 'Gagal membuat kode OTP pengaturan');
      }
    } catch {
      toast.error('Terjadi kesalahan');
    } finally {
      setIsCreatingUnlockCode(false);
    }
  }

  const roomMap = new Map<string, string>();
  rooms.forEach((r) => roomMap.set(r.id, r.name));
  const activeUnlockCount = unlockCodes.filter(
    (uc) => !uc.consumed_at && !uc.locked_at && new Date(uc.expires_at).getTime() > nowMs,
  ).length;

  const tokensTable = (
    <div className="overflow-hidden rounded-md border">
      <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
        <TableHeader className="bg-muted">
          <TableRow>
            <TableHead>Label Konsol</TableHead>
            <TableHead>Kode Aktivasi</TableHead>
            <TableHead>Scope Ruangan</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Perangkat Terikat</TableHead>
            <TableHead>Terakhir Digunakan</TableHead>
            <TableHead className="text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tokens.length === 0 ? (
            <TableRow>
              <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                {isLoading ? 'Memuat token admin...' : 'Belum ada kode aktivasi admin.'}
              </TableCell>
            </TableRow>
          ) : (
            tokens.map((tok) => {
              const scopeDisplay = tok.scope_all
                ? 'Semua Ruangan'
                : tok.allowed_room_ids.map((id) => roomMap.get(id) ?? 'Ruangan').join(', ') || '-';

              return (
                <TableRow key={tok.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Laptop className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="font-medium">{tok.label}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="gap-1.5 px-1.5">
                      {tok.pair_code}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleCopy(tok.pair_code)}
                        className="h-4 w-4 p-0 text-muted-foreground hover:text-foreground"
                        aria-label={`Salin kode ${tok.pair_code}`}
                      >
                        {copiedCode === tok.pair_code
                          ? <Check className="h-3.5 w-3.5 text-emerald-500" />
                          : <Copy className="h-3.5 w-3.5" />}
                      </Button>
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      <Badge variant="outline" className="px-1.5 text-muted-foreground">{scopeDisplay}</Badge>
                      {tok.can_broadcast ? <Badge variant="secondary" className="px-1.5 text-[11px]">Broadcast</Badge> : null}
                      {tok.can_attention ? <Badge variant="secondary" className="px-1.5 text-[11px]">Attention</Badge> : null}
                      {tok.can_lock ? <Badge variant="secondary" className="px-1.5 text-[11px]">Lock</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    {(() => {
                      const status = tok.status ?? (tok.is_paired ? 'active' : 'pending');
                      if (status === 'active') {
                        return (
                          <Badge variant="outline" className="gap-1.5 px-1.5 text-muted-foreground">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Terhubung
                          </Badge>
                        );
                      }
                      if (status === 'revoked') {
                        return (
                          <Badge variant="outline" className="gap-1.5 px-1.5 text-muted-foreground">
                            <span className="h-1.5 w-1.5 rounded-full bg-destructive" />Dicabut
                          </Badge>
                        );
                      }
                      return (
                        <Badge variant="outline" className="gap-1.5 px-1.5 text-muted-foreground">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Menunggu Aktivasi
                        </Badge>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {tok.bound_mac ? (
                      <span className="font-mono text-xs">{tok.bound_mac}</span>
                    ) : (
                      <span className="text-xs">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {tok.last_used_at
                      ? new Date(tok.last_used_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
                      : 'Belum pernah'}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="border-muted-foreground/40 dark:border-muted-foreground/40"
                        onClick={() => openEditDialog(tok)}
                        aria-label="Edit akses admin"
                        title="Edit akses admin"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="border-muted-foreground/40 dark:border-muted-foreground/40"
                        onClick={() => setReissuingToken(tok)}
                        aria-label="Terbitkan ulang kode"
                        title="Terbitkan ulang kode"
                      >
                        <RefreshCw className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon-sm"
                        className="border-muted-foreground/40 text-destructive hover:bg-destructive/10 hover:text-destructive dark:border-muted-foreground/40 dark:hover:bg-destructive/20"
                        onClick={() => setDeletingToken(tok)}
                        aria-label="Cabut akses"
                        title="Cabut akses"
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
  );

  return (
    <div className="container mx-auto max-w-[2000px] 2xl:px-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">Akses Admin</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {canManageUnlockCodes
              ? 'Kelola akses konsol admin dan OTP pengaturan Squid.'
              : 'Kelola kode aktivasi konsol IWAN Admin.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={fetchData}>
            <RefreshCw />
            Segarkan
          </Button>
          {canManageUnlockCodes && activeTab === 'unlock-codes' ? (
            <Button onClick={handleCreateUnlockCode} disabled={isCreatingUnlockCode}>
              <KeyRound />
              {isCreatingUnlockCode ? 'Membuat Kode...' : 'Buat Kode OTP'}
            </Button>
          ) : (
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus />
                  Generate Kode Admin
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Buat Kode Pairing IWAN Admin</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateToken} className="space-y-4 py-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="admin-label">Label Laptop / Aslab</Label>
                    <Input
                      id="admin-label"
                      placeholder="Contoh: Laptop Aslab Shift 1"
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Scope Ruangan</Label>
                    <div className="flex items-center gap-2">
                      <Checkbox
                        id="scope-all"
                        checked={scopeAll}
                        onCheckedChange={(checked) => setScopeAll(Boolean(checked))}
                      />
                      <label htmlFor="scope-all" className="text-sm cursor-pointer">Akses Semua Ruangan</label>
                    </div>
                    {!scopeAll && (
                      <div className="border rounded-md p-3 space-y-2 bg-muted/30 max-h-40 overflow-y-auto">
                        {rooms.map((r) => {
                          const checked = selectedRoomIds.includes(r.id);
                          return (
                            <div key={r.id} className="flex items-center gap-2">
                              <Checkbox
                                id={`room-${r.id}`}
                                checked={checked}
                                onCheckedChange={(c) =>
                                  setSelectedRoomIds(c
                                    ? [...selectedRoomIds, r.id]
                                    : selectedRoomIds.filter((id) => id !== r.id))
                                }
                              />
                              <label htmlFor={`room-${r.id}`} className="text-sm cursor-pointer">{r.name}</label>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Izin Kontrol Perangkat</Label>
                    <div className="border rounded-md p-3 space-y-2 bg-muted/30">
                      <div className="flex items-center gap-2">
                        <Checkbox id="create-can-broadcast" checked={newCanBroadcast} onCheckedChange={(c) => setNewCanBroadcast(Boolean(c))} />
                        <label htmlFor="create-can-broadcast" className="text-sm cursor-pointer">Broadcast pesan ke layar PC</label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox id="create-can-attention" checked={newCanAttention} onCheckedChange={(c) => setNewCanAttention(Boolean(c))} />
                        <label htmlFor="create-can-attention" className="text-sm cursor-pointer">Attention Screen (layar peringatan)</label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox id="create-can-lock" checked={newCanLock} onCheckedChange={(c) => setNewCanLock(Boolean(c))} />
                        <label htmlFor="create-can-lock" className="text-sm cursor-pointer">Lock PC (kunci workstation)</label>
                      </div>
                    </div>
                  </div>
                  <DialogFooter className="pt-2">
                    <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Batal</Button>
                    <Button type="submit" disabled={isSubmitting}>Generate Kode</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Generated Code Result Dialog */}
      <Dialog open={Boolean(generatedCodeResult)} onOpenChange={(open) => !open && setGeneratedCodeResult(null)}>
        <DialogContent className="max-w-md text-center">
          <DialogHeader>
            <DialogTitle>
              {generatedCodeResult?.kind === 'unlock'
                ? 'Kode OTP Pengaturan Dibuat'
                : 'Kode Pairing Admin Berhasil Dibuat'}
            </DialogTitle>
          </DialogHeader>
          {generatedCodeResult && (
            <div className="py-4">
              <div className="bg-muted/40 border border-dashed rounded-lg p-6">
                <p className="text-xs font-semibold text-muted-foreground mb-2">
                  {generatedCodeResult.label}
                </p>
                <div className="font-mono text-5xl font-black tracking-[0.25em] text-foreground select-all">
                  {generatedCodeResult.code}
                </div>
                <Button variant="outline" className="mt-4" onClick={() => handleCopy(generatedCodeResult.code)}>
                  <Copy />Salin Kode
                </Button>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setGeneratedCodeResult(null)} className="w-full">Selesai</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {canManageUnlockCodes ? (
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as 'tokens' | 'unlock-codes')}
          className="space-y-4"
        >
          <TabsList className="inline-flex w-full sm:w-auto">
            <TabsTrigger value="tokens" className="gap-2 flex-1 sm:flex-initial">
              <span>Konsol Admin</span>
              <Badge variant="secondary" className="rounded-full px-1.5 py-0 text-[11px] font-semibold tabular-nums">
                {tokens.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="unlock-codes" className="gap-2 flex-1 sm:flex-initial">
              <span>OTP Pengaturan</span>
              <Badge
                variant={activeUnlockCount > 0 ? 'default' : 'secondary'}
                className="rounded-full px-1.5 py-0 text-[11px] font-semibold tabular-nums"
              >
                {unlockCodes.length}
              </Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tokens" className="mt-0 space-y-4">
            {tokensTable}
          </TabsContent>

          <TabsContent value="unlock-codes" className="mt-0 space-y-4">
            <div className="overflow-hidden rounded-md border">
              <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
                <TableHeader className="bg-muted">
                  <TableRow>
                    <TableHead>Kode OTP</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Kedaluwarsa</TableHead>
                    <TableHead>Dipakai Oleh</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {unlockCodes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        Belum ada kode OTP.
                      </TableCell>
                    </TableRow>
                  ) : (
                    unlockCodes.map((uc) => {
                      const locked = Boolean(uc.locked_at);
                      const consumed = !locked && Boolean(uc.consumed_at);
                      const expired = !locked && !consumed && new Date(uc.expires_at).getTime() <= nowMs;
                      const hidden = locked || consumed || expired;
                      return (
                        <TableRow key={uc.id}>
                          <TableCell>
                            <span className="font-mono font-bold tracking-widest text-sm text-foreground tabular-nums">
                              {hidden ? '••••••' : uc.code}
                            </span>
                          </TableCell>
                          <TableCell>
                            {locked ? (
                              <Badge variant="destructive">Diblokir</Badge>
                            ) : consumed ? (
                              <Badge variant="outline">Sudah Dipakai</Badge>
                            ) : expired ? (
                              <Badge variant="secondary">Kedaluwarsa</Badge>
                            ) : (
                              <Badge variant="default" className="bg-emerald-600 hover:bg-emerald-600">
                                Aktif
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground tabular-nums">
                            {new Date(uc.expires_at).toLocaleString('id-ID', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {uc.consumed_mac ? (
                              <span className="font-mono text-xs">{uc.consumed_mac}</span>
                            ) : uc.consumed_at ? (
                              new Date(uc.consumed_at).toLocaleString('id-ID', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })
                            ) : (
                              <span className="text-xs">-</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {!hidden && (
                              <Button
                                variant="outline"
                                size="icon-sm"
                                onClick={() => handleCopy(uc.code)}
                                aria-label="Salin kode OTP"
                                title="Salin kode OTP"
                              >
                                {copiedCode === uc.code ? (
                                  <Check className="h-4 w-4 text-emerald-500" />
                                ) : (
                                  <Copy className="h-4 w-4" />
                                )}
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      ) : (
        tokensTable
      )}

      {/* Edit Dialog */}
      <Dialog open={Boolean(editingToken)} onOpenChange={(open) => !open && setEditingToken(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Konsol IWAN Admin</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateToken} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="edit-admin-label">Label Konsol / Laptop Aslab</Label>
              <Input
                id="edit-admin-label"
                placeholder="Contoh: Laptop Aslab Shift 1"
                value={editLabel}
                onChange={(e) => setEditLabel(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Scope Ruangan</Label>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="edit-scope-all"
                  checked={editScopeAll}
                  onCheckedChange={(checked) => setEditScopeAll(Boolean(checked))}
                />
                <label htmlFor="edit-scope-all" className="text-sm cursor-pointer">Akses Semua Ruangan</label>
              </div>
              {!editScopeAll && (
                <div className="border rounded-md p-3 space-y-2 bg-muted/30 max-h-40 overflow-y-auto">
                  {rooms.map((r) => {
                    const checked = editRoomIds.includes(r.id);
                    return (
                      <div key={r.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`edit-room-${r.id}`}
                          checked={checked}
                          onCheckedChange={(c) =>
                            setEditRoomIds(c
                              ? [...editRoomIds, r.id]
                              : editRoomIds.filter((id) => id !== r.id))
                          }
                        />
                        <label htmlFor={`edit-room-${r.id}`} className="text-sm cursor-pointer">{r.name}</label>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label>Izin Kontrol Perangkat</Label>
              <div className="border rounded-md p-3 space-y-2 bg-muted/30">
                <div className="flex items-center gap-2">
                  <Checkbox id="edit-can-broadcast" checked={editCanBroadcast} onCheckedChange={(c) => setEditCanBroadcast(Boolean(c))} />
                  <label htmlFor="edit-can-broadcast" className="text-sm cursor-pointer">Broadcast pesan ke layar PC</label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox id="edit-can-attention" checked={editCanAttention} onCheckedChange={(c) => setEditCanAttention(Boolean(c))} />
                  <label htmlFor="edit-can-attention" className="text-sm cursor-pointer">Attention Screen (layar peringatan)</label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox id="edit-can-lock" checked={editCanLock} onCheckedChange={(c) => setEditCanLock(Boolean(c))} />
                  <label htmlFor="edit-can-lock" className="text-sm cursor-pointer">Lock PC (kunci workstation)</label>
                </div>
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setEditingToken(null)}>Batal</Button>
              <Button type="submit" disabled={isSubmitting}>Simpan Perubahan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reissue AlertDialog */}
      <AlertDialog open={Boolean(reissuingToken)} onOpenChange={(open) => !open && setReissuingToken(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Terbitkan Ulang Kode?</AlertDialogTitle>
            <AlertDialogDescription>
              Token lama <strong>{reissuingToken?.label}</strong> akan dicabut dan konsol perlu aktivasi ulang dengan kode baru.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleReissueSubmit} disabled={isSubmitting}>
              Terbitkan Ulang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Revoke AlertDialog */}
      <AlertDialog open={Boolean(deletingToken)} onOpenChange={(open) => !open && setDeletingToken(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cabut Akses Konsol?</AlertDialogTitle>
            <AlertDialogDescription>
              Token untuk <strong>{deletingToken?.label}</strong> akan dicabut sehingga konsol terputus dari MANAS.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSubmit}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Cabut Akses
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
