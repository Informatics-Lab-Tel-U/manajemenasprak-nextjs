'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Pencil,
  Trash2,
  Shield,
  ShieldCheck,
  User,
  ChevronLeft,
  ChevronRight,
  Key,
  Clock,
  Users,
  Archive,
  UserPlus,
  Search,
} from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import {
  useReactTable,
  getCoreRowModel,
  getPaginationRowModel,
  flexRender,
  ColumnDef,
} from '@tanstack/react-table';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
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
import { Input } from '@/components/ui/input';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { ManajemenAkunFormModal } from './ManajemenAkunFormModal';
import { BulkGrantModal } from './BulkGrantModal';
import { ChangePasswordModal } from './ChangePasswordModal';
import { ApproveRequestModal } from './ApproveRequestModal';
import { RejectRequestModal } from './RejectRequestModal';
import type { AccessGrant, UserWithEmail } from '@/types/database';
import type { Role } from '@/config/rbac';

const ROLE_BADGE: Record<Role, { label: string; variant: 'default' | 'secondary' | 'outline' }> = {
  ADMIN: { label: 'Admin', variant: 'default' },
  ASLAB: { label: 'Aslab', variant: 'secondary' },
  ASPRAK_KOOR: { label: 'Koor Asprak', variant: 'outline' },
  ASPRAK: { label: 'Asprak', variant: 'outline' },
  MAHASISWA: { label: 'Mahasiswa', variant: 'outline' },
  INTERN: { label: 'Intern', variant: 'outline' },
};

const ROLE_ICON: Record<Role, React.ElementType> = {
  ADMIN: ShieldCheck,
  ASLAB: Shield,
  ASPRAK_KOOR: User,
  ASPRAK: User,
  MAHASISWA: User,
  INTERN: User,
};

function isSsoUser(user: { provider?: string; email?: string }): boolean {
  return (
    user.provider === 'azure' ||
    Boolean(user.email?.endsWith('@student.telkomuniversity.ac.id')) ||
    Boolean(user.email?.endsWith('@telkomuniversity.ac.id'))
  );
}

function formatShortDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function TablePagination({ table }: { table: ReturnType<typeof useReactTable<any>> }) {
  return (
    <div className="flex flex-col gap-4 md:gap-0 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
        <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
        <Select
          value={`${table.getState().pagination.pageSize}`}
          onValueChange={(value) => table.setPageSize(Number(value))}
        >
          <SelectTrigger size="sm" className="w-full sm:w-[70px]">
            <SelectValue placeholder={table.getState().pagination.pageSize} />
          </SelectTrigger>
          <SelectContent side="top">
            <SelectGroup>
              {[10, 20, 30, 50].map((pageSize) => (
                <SelectItem key={pageSize} value={`${pageSize}`}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-3 sm:gap-0 sm:flex-row sm:items-center sm:justify-end">
        <div className="flex w-full sm:w-auto sm:min-w-[120px] items-center justify-center text-sm font-medium order-3 sm:order-none">
          Halaman {table.getState().pagination.pageIndex + 1} dari {Math.max(1, table.getPageCount())}
        </div>
        <div className="flex gap-2 justify-between sm:justify-end sm:gap-2 order-2 sm:order-none sm:ml-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            className="flex-1 sm:flex-none"
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline ml-1">Sebelumnya</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            className="flex-1 sm:flex-none"
            disabled={!table.getCanNextPage()}
          >
            <span className="hidden sm:inline">Berikutnya</span>
            <ChevronRight className="h-4 w-4 sm:ml-1" />
          </Button>
        </div>
      </div>
    </div>
  );
}

// Lebih lega dari px-2 default di sisi tepi tabel, supaya kolom pertama dan terakhir tidak menempel ke border.
const TABLE_EDGE_PADDING =
  '[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4';

export function ManajemenAkunClientPage({
  users,
  requests = [],
  archivedUsers = [],
  accessGrants = [],
}: {
  users: UserWithEmail[];
  requests?: UserWithEmail[];
  archivedUsers?: UserWithEmail[];
  accessGrants?: AccessGrant[];
}) {
  const router = useRouter();
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [isBulkGrantOpen, setIsBulkGrantOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<UserWithEmail | null>(null);
  const [passwordTarget, setPasswordTarget] = React.useState<UserWithEmail | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<UserWithEmail | null>(null);
  const [restoreTarget, setRestoreTarget] = React.useState<UserWithEmail | null>(null);
  const [revokeGrantTarget, setRevokeGrantTarget] = React.useState<AccessGrant | null>(null);
  const [approveTarget, setApproveTarget] = React.useState<UserWithEmail | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<UserWithEmail | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isRestoring, setIsRestoring] = React.useState(false);
  const [isRevokingGrant, setIsRevokingGrant] = React.useState(false);
  const [userSearch, setUserSearch] = React.useState('');
  const [loginFilter, setLoginFilter] = React.useState<'ALL' | 'NEVER_LOGGED_IN' | 'ACTIVE'>('ALL');
  const [grantSearch, setGrantSearch] = React.useState('');

  const pendingCount = React.useMemo(() => {
    return requests.filter((r) => r.status === 'PENDING').length;
  }, [requests]);

  const pendingGrantsCount = React.useMemo(() => {
    return accessGrants.filter((g) => g.status === 'PENDING').length;
  }, [accessGrants]);

  const filteredUsers = React.useMemo(() => {
    const query = userSearch.trim().toLowerCase();
    return users.filter((user) => {
      const matchesQuery =
        !query ||
        user.nama_lengkap?.toLowerCase().includes(query) ||
        user.email?.toLowerCase().includes(query);
      if (!matchesQuery) return false;

      if (loginFilter === 'ALL') return true;
      const roles = user.app_roles ?? [];
      if (loginFilter === 'NEVER_LOGGED_IN') {
        return roles.some((r) => r.first_login_at === null || r.login_state === 'GRANTED_NEVER_LOGGED_IN');
      }
      return roles.length > 0 && roles.every((r) => Boolean(r.first_login_at));
    });
  }, [users, userSearch, loginFilter]);

  const filteredGrants = React.useMemo(() => {
    const query = grantSearch.trim().toLowerCase();
    if (!query) return accessGrants;
    return accessGrants.filter(
      (g) =>
        g.email.toLowerCase().includes(query) ||
        g.app_name.toLowerCase().includes(query) ||
        g.role.toLowerCase().includes(query) ||
        (g.note ?? '').toLowerCase().includes(query)
    );
  }, [accessGrants, grantSearch]);

  const userColumns = React.useMemo<ColumnDef<UserWithEmail>[]>(
    () => [
      {
        accessorKey: 'nama_lengkap',
        header: 'Nama',
        cell: ({ row }) => <span className="font-medium">{row.original.nama_lengkap}</span>,
      },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => (
          <span className="text-muted-foreground text-xs">{row.original.email}</span>
        ),
      },
      {
        id: 'apps_access',
        header: 'Akses Aplikasi',
        cell: ({ row }) => {
          const allApps = row.original.app_roles || [];

          if (allApps.length === 0) {
            return <span className="text-xs text-muted-foreground">Belum ada akses</span>;
          }

          const visibleApps = allApps.slice(0, 3);
          const remainingCount = allApps.length - visibleApps.length;

          return (
            <TooltipProvider>
              <div className="flex flex-wrap items-center gap-1.5">
                {visibleApps.map((app) => {
                  const appTitle =
                    app.app_name ||
                    (app.app_slug === 'manajemenasprak'
                      ? 'Manajemen Asprak'
                      : app.app_slug === 'intern-logbook'
                        ? 'Intern Logbook'
                        : app.app_slug);
                  const roleTitle =
                    app.role === 'INTERN'
                      ? 'Intern'
                      : app.role === 'ASLAB'
                        ? 'Aslab'
                        : app.role === 'ADMIN'
                          ? 'Admin'
                          : app.role === 'ASPRAK_KOOR'
                            ? 'Koor'
                            : app.role === 'ASPRAK'
                              ? 'Asprak'
                              : app.role;
                  const neverLoggedIn = !app.first_login_at;

                  return (
                    <Tooltip key={app.app_slug}>
                      <TooltipTrigger asChild>
                        <Badge
                          variant={
                            app.role === 'ADMIN' && app.app_slug === 'manajemenasprak'
                              ? 'default'
                              : neverLoggedIn
                                ? 'outline'
                                : 'secondary'
                          }
                          className="gap-1.5 px-1.5 cursor-default"
                        >
                          <span
                            className={
                              neverLoggedIn
                                ? 'h-1.5 w-1.5 rounded-full bg-amber-500'
                                : 'h-1.5 w-1.5 rounded-full bg-emerald-500'
                            }
                            aria-hidden="true"
                          />
                          {appTitle} · {roleTitle}
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-xs space-y-0.5">
                        <p className="font-medium">
                          {neverLoggedIn ? 'Belum pernah login' : 'Sudah aktif login'}
                        </p>
                        {app.first_login_at && (
                          <p>Login pertama: {formatShortDateTime(app.first_login_at)}</p>
                        )}
                        {app.granted_at && (
                          <p>Di-grant: {formatShortDateTime(app.granted_at)}</p>
                        )}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
                {remainingCount > 0 && (
                  <Badge variant="outline" className="px-1.5 text-muted-foreground">
                    +{remainingCount} lainnya
                  </Badge>
                )}
              </div>
            </TooltipProvider>
          );
        },
      },
      {
        accessorKey: 'created_at',
        header: 'Terdaftar',
        cell: ({ row }) => (
          <span className="text-muted-foreground text-sm">
            {new Date(row.original.created_at).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Aksi',
        cell: ({ row }) => {
          const isSso = isSsoUser(row.original);
          return (
            <div className="flex justify-end gap-1">
              {!isSso && (
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => setPasswordTarget(row.original)}
                  title="Ubah Kata Sandi"
                  className="border-muted-foreground/40 text-primary hover:text-primary dark:border-muted-foreground/40"
                >
                  <Key className="h-4 w-4" />
                </Button>
              )}
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setEditTarget(row.original)}
                className="border-muted-foreground/40 dark:border-muted-foreground/40"
                title="Edit"
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setDeleteTarget(row.original)}
                title="Hapus"
                className="border-muted-foreground/40 text-destructive hover:bg-destructive/10 hover:text-destructive dark:border-muted-foreground/40 dark:hover:bg-destructive/20"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          );
        },
      },
    ],
    []
  );

  const requestColumns = React.useMemo<ColumnDef<UserWithEmail>[]>(
    () => [
      {
        accessorKey: 'nama_lengkap',
        header: 'Nama Pengaju',
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">{row.original.nama_lengkap}</span>
            {row.original.catatan_request && (
              <span
                className="text-xs text-muted-foreground italic truncate max-w-[240px]"
                title={row.original.catatan_request}
              >
                Catatan: {row.original.catatan_request}
              </span>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'email',
        header: 'Email SSO Kampus',
        cell: ({ row }) => <span className="text-muted-foreground text-xs">{row.original.email}</span>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          if (status === 'PENDING') {
            return (
              <Badge variant="outline">
                Menunggu Persetujuan
              </Badge>
            );
          }
          if (status === 'REJECTED') {
            return (
              <Badge variant="destructive">
                Ditolak
              </Badge>
            );
          }
          return (
            <Badge variant="secondary">
              Disetujui
            </Badge>
          );
        },
      },
      {
        accessorKey: 'created_at',
        header: 'Waktu Daftar',
        cell: ({ row }) => (
          <span className="text-muted-foreground text-sm">
            {new Date(row.original.created_at).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        ),
      },
      {
        id: 'request_actions',
        header: 'Aksi',
        cell: ({ row }) => (
          <div className="flex justify-end gap-1.5">
            <Button
              size="sm"
              onClick={() => setApproveTarget(row.original)}
            >
              Setujui
            </Button>
            {row.original.status !== 'REJECTED' && (
              <Button
                size="sm"
                variant="destructive-outline"
                onClick={() => setRejectTarget(row.original)}
              >
                Tolak
              </Button>
            )}
          </div>
        ),
      },
    ],
    []
  );

  const archivedColumns = React.useMemo<ColumnDef<UserWithEmail>[]>(
    () => [
      {
        accessorKey: 'nama_lengkap',
        header: 'Nama Pengguna',
        cell: ({ row }) => <span className="font-medium">{row.original.nama_lengkap}</span>,
      },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => (
          <span className="text-muted-foreground text-xs">{row.original.email}</span>
        ),
      },
      {
        accessorKey: 'role',
        header: 'Role Terakhir',
        cell: ({ row }) => {
          const appRole = row.original.app_roles?.find((r) => r.app_slug === 'manajemenasprak')?.role;
          const role = (appRole || row.original.role) as Role;
          const badgeCfg = (role && ROLE_BADGE[role]) || { label: role || 'Tanpa Akses', variant: 'outline' };
          const RoleIcon = (role && ROLE_ICON[role]) || User;
          return (
            <Badge variant={badgeCfg.variant as any} className="gap-1">
              <RoleIcon className="h-3 w-3" />
              {badgeCfg.label}
            </Badge>
          );
        },
      },
      {
        accessorKey: 'deleted_at',
        header: 'Waktu Dinonaktifkan',
        cell: ({ row }) => (
          <span className="text-muted-foreground text-sm">
            {row.original.deleted_at
              ? new Date(row.original.deleted_at).toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })
              : '-'}
          </span>
        ),
      },
      {
        id: 'archived_actions',
        header: 'Aksi',
        cell: ({ row }) => (
          <div className="flex justify-end gap-1.5">
            <Button
              size="sm"
              onClick={() => setRestoreTarget(row.original)}
            >
              Pulihkan
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const grantColumns = React.useMemo<ColumnDef<AccessGrant>[]>(
    () => [
      {
        accessorKey: 'email',
        header: 'Email Microsoft',
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-xs font-mono">{row.original.email}</span>
            {row.original.note && (
              <span className="text-[11px] text-muted-foreground">Grup: {row.original.note}</span>
            )}
          </div>
        ),
      },
      {
        accessorKey: 'app_name',
        header: 'Platform & Role',
        cell: ({ row }) => (
          <Badge variant="secondary" className="px-1.5">
            {row.original.app_name} · {row.original.role}
          </Badge>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const status = row.original.status;
          if (status === 'PENDING') {
            return (
              <Badge variant="outline" className="gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                Menunggu Login
              </Badge>
            );
          }
          if (status === 'CLAIMED') {
            return (
              <Badge variant="secondary" className="gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Sudah Diklaim
              </Badge>
            );
          }
          return <Badge variant="destructive">Dicabut</Badge>;
        },
      },
      {
        accessorKey: 'granted_at',
        header: 'Waktu Grant',
        cell: ({ row }) => (
          <div className="text-xs text-muted-foreground space-y-0.5">
            <p>{formatShortDateTime(row.original.granted_at)}</p>
            {row.original.claimed_at && (
              <p className="text-foreground">Diklaim: {formatShortDateTime(row.original.claimed_at)}</p>
            )}
          </div>
        ),
      },
      {
        id: 'grant_actions',
        header: 'Aksi',
        cell: ({ row }) =>
          row.original.status === 'PENDING' ? (
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="destructive-outline"
                onClick={() => setRevokeGrantTarget(row.original)}
              >
                Cabut
              </Button>
            </div>
          ) : (
            <div className="flex justify-end text-xs text-muted-foreground">-</div>
          ),
      },
    ],
    []
  );

  const usersTable = useReactTable({
    data: filteredUsers,
    columns: userColumns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const grantsTable = useReactTable({
    data: filteredGrants,
    columns: grantColumns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const requestsTable = useReactTable({
    data: requests,
    columns: requestColumns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const archivedTable = useReactTable({
    data: archivedUsers,
    columns: archivedColumns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  async function handleDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/users/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(`Akun "${deleteTarget.nama_lengkap}" berhasil dinonaktifkan.`);
      router.refresh();
    } catch (err: any) {
      toast.error(`Gagal menonaktifkan akun: ${err.message}`);
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  }

  async function handleRestore() {
    if (!restoreTarget) return;
    setIsRestoring(true);
    try {
      const res = await fetch(`/api/admin/users/${restoreTarget.id}/restore`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(`Akun "${restoreTarget.nama_lengkap}" berhasil dipulihkan.`);
      router.refresh();
    } catch (err: any) {
      toast.error(`Gagal memulihkan akun: ${err.message}`);
    } finally {
      setIsRestoring(false);
      setRestoreTarget(null);
    }
  }

  async function handleRevokeGrant() {
    if (!revokeGrantTarget) return;
    setIsRevokingGrant(true);
    try {
      const res = await fetch(`/api/admin/access-grants/${revokeGrantTarget.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok || !json.ok) throw new Error(json.error || 'Gagal mencabut pre-grant.');
      toast.success(`Pre-grant untuk "${revokeGrantTarget.email}" berhasil dicabut.`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setIsRevokingGrant(false);
      setRevokeGrantTarget(null);
    }
  }

  return (
    <div className="container mx-auto max-w-[2000px] 2xl:px-8 relative space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground">Manajemen Akun</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Kelola akun, akses platform, dan permintaan masuk
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setIsBulkGrantOpen(true)} className="gap-2">
            <UserPlus className="h-4 w-4" />
            Bulk Grant
          </Button>
          <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            Tambah Akun Manual
          </Button>
        </div>
      </div>

      <Tabs defaultValue="users" className="space-y-6">
        <div className="w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <TabsList className="h-auto sm:h-9 inline-flex w-full sm:w-auto">
            <TabsTrigger value="users" className="gap-1.5 sm:gap-2 text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 sm:py-1 flex-1 sm:flex-initial">
              <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>
                <span className="inline sm:hidden">Aktif</span>
                <span className="hidden sm:inline">Akun Aktif</span>
              </span>
              <Badge
                variant="secondary"
                className="ml-0.5 rounded-full px-1.5 sm:px-2 py-0 text-[10px] sm:text-[11px] font-semibold tabular-nums"
              >
                {users.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="requests" className="gap-1.5 sm:gap-2 text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 sm:py-1 flex-1 sm:flex-initial">
              <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>
                <span className="inline sm:hidden">Permintaan</span>
                <span className="hidden sm:inline">Permintaan Akses</span>
              </span>
              <Badge
                variant={pendingCount > 0 ? 'default' : 'secondary'}
                className="ml-0.5 rounded-full px-1.5 sm:px-2 py-0 text-[10px] sm:text-[11px] font-semibold tabular-nums"
              >
                {pendingCount}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="grants" className="gap-1.5 sm:gap-2 text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 sm:py-1 flex-1 sm:flex-initial">
              <UserPlus className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>Pre-Grant</span>
              <Badge
                variant={pendingGrantsCount > 0 ? 'default' : 'secondary'}
                className="ml-0.5 rounded-full px-1.5 sm:px-2 py-0 text-[10px] sm:text-[11px] font-semibold tabular-nums"
              >
                {pendingGrantsCount}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="archived" className="gap-1.5 sm:gap-2 text-xs sm:text-sm px-2.5 sm:px-3 py-1.5 sm:py-1 flex-1 sm:flex-initial">
              <Archive className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span>
                <span className="inline sm:hidden">Nonaktif</span>
                <span className="hidden sm:inline">Akun Dinonaktifkan</span>
              </span>
              <Badge
                variant="secondary"
                className="ml-0.5 rounded-full px-1.5 sm:px-2 py-0 text-[10px] sm:text-[11px] font-semibold tabular-nums"
              >
                {archivedUsers.length}
              </Badge>
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Active Users */}
        <TabsContent value="users" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Cari nama atau email..."
                className="pl-8 h-9"
              />
            </div>
            <Select
              value={loginFilter}
              onValueChange={(v) => setLoginFilter(v as 'ALL' | 'NEVER_LOGGED_IN' | 'ACTIVE')}
            >
              <SelectTrigger size="sm" className="w-full sm:w-[220px]">
                <SelectValue placeholder="Filter status login" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua status login</SelectItem>
                <SelectItem value="NEVER_LOGGED_IN">Belum login ke platform</SelectItem>
                <SelectItem value="ACTIVE">Sudah pernah login</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-4">
            <div className="overflow-hidden rounded-md border">
              <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
                <TableHeader className="bg-muted">
                  {usersTable.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id} className={header.column.id.endsWith('actions') ? 'text-right' : undefined}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {usersTable.getRowModel().rows?.length ? (
                    usersTable.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={userColumns.length}
                        className="h-32 text-center text-muted-foreground py-12"
                      >
                        Belum ada akun aktif terdaftar.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col gap-4 md:gap-0 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
                <Select
                  value={`${usersTable.getState().pagination.pageSize}`}
                  onValueChange={(value) => usersTable.setPageSize(Number(value))}
                >
                  <SelectTrigger size="sm" className="w-full sm:w-[70px]">
                    <SelectValue placeholder={usersTable.getState().pagination.pageSize} />
                  </SelectTrigger>
                  <SelectContent side="top">
                    <SelectGroup>
                      {[10, 20, 30, 50].map((pageSize) => (
                        <SelectItem key={pageSize} value={`${pageSize}`}>
                          {pageSize}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-3 sm:gap-0 sm:flex-row sm:items-center sm:justify-end">
                <div className="flex w-full sm:w-auto sm:min-w-[120px] items-center justify-center text-sm font-medium order-3 sm:order-none">
                  Halaman {usersTable.getState().pagination.pageIndex + 1} dari {Math.max(1, usersTable.getPageCount())}
                </div>
                <div className="flex gap-2 justify-between sm:justify-end sm:gap-2 order-2 sm:order-none sm:ml-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => usersTable.previousPage()}
                    className="flex-1 sm:flex-none"
                    disabled={!usersTable.getCanPreviousPage()}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span className="hidden sm:inline ml-1">Sebelumnya</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => usersTable.nextPage()}
                    className="flex-1 sm:flex-none"
                    disabled={!usersTable.getCanNextPage()}
                  >
                    <span className="hidden sm:inline">Berikutnya</span>
                    <ChevronRight className="h-4 w-4 sm:ml-1" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Access Requests */}
        <TabsContent value="requests" className="space-y-4">
          <div className="space-y-4">
            <div className="overflow-hidden rounded-md border">
              <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
                <TableHeader className="bg-muted">
                  {requestsTable.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id} className={header.column.id.endsWith('actions') ? 'text-right' : undefined}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {requestsTable.getRowModel().rows?.length ? (
                    requestsTable.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={requestColumns.length}
                        className="h-32 text-center text-muted-foreground py-12"
                      >
                        Tidak ada permintaan akses yang pending atau ditolak saat ini.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col gap-4 md:gap-0 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
                <Select
                  value={`${requestsTable.getState().pagination.pageSize}`}
                  onValueChange={(value) => requestsTable.setPageSize(Number(value))}
                >
                  <SelectTrigger size="sm" className="w-full sm:w-[70px]">
                    <SelectValue placeholder={requestsTable.getState().pagination.pageSize} />
                  </SelectTrigger>
                  <SelectContent side="top">
                    <SelectGroup>
                      {[10, 20, 30, 50].map((pageSize) => (
                        <SelectItem key={pageSize} value={`${pageSize}`}>
                          {pageSize}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-3 sm:gap-0 sm:flex-row sm:items-center sm:justify-end">
                <div className="flex w-full sm:w-auto sm:min-w-[120px] items-center justify-center text-sm font-medium order-3 sm:order-none">
                  Halaman {requestsTable.getState().pagination.pageIndex + 1} dari {Math.max(1, requestsTable.getPageCount())}
                </div>
                <div className="flex gap-2 justify-between sm:justify-end sm:gap-2 order-2 sm:order-none sm:ml-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => requestsTable.previousPage()}
                    className="flex-1 sm:flex-none"
                    disabled={!requestsTable.getCanPreviousPage()}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span className="hidden sm:inline ml-1">Sebelumnya</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => requestsTable.nextPage()}
                    className="flex-1 sm:flex-none"
                    disabled={!requestsTable.getCanNextPage()}
                  >
                    <span className="hidden sm:inline">Berikutnya</span>
                    <ChevronRight className="h-4 w-4 sm:ml-1" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Tab: Pre-Grants */}
        <TabsContent value="grants" className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={grantSearch}
                onChange={(e) => setGrantSearch(e.target.value)}
                placeholder="Cari email atau grup..."
                className="pl-8 h-9"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="overflow-hidden rounded-md border">
              <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
                <TableHeader className="bg-muted">
                  {grantsTable.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead
                          key={header.id}
                          className={header.column.id.endsWith('actions') ? 'text-right' : undefined}
                        >
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {grantsTable.getRowModel().rows?.length ? (
                    grantsTable.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={grantColumns.length}
                        className="h-32 text-center text-muted-foreground py-12"
                      >
                        Belum ada pre-grant.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <TablePagination table={grantsTable} />
          </div>
        </TabsContent>

        {/* Tab 3: Archived Users */}
        <TabsContent value="archived" className="space-y-4">
          <div className="space-y-4">
            <div className="overflow-hidden rounded-md border">
              <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
                <TableHeader className="bg-muted">
                  {archivedTable.getHeaderGroups().map((headerGroup) => (
                    <TableRow key={headerGroup.id}>
                      {headerGroup.headers.map((header) => (
                        <TableHead key={header.id} className={header.column.id.endsWith('actions') ? 'text-right' : undefined}>
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </TableHead>
                      ))}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {archivedTable.getRowModel().rows?.length ? (
                    archivedTable.getRowModel().rows.map((row) => (
                      <TableRow key={row.id}>
                        {row.getVisibleCells().map((cell) => (
                          <TableCell key={cell.id}>
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={archivedColumns.length}
                        className="h-32 text-center text-muted-foreground py-12"
                      >
                        Tidak ada akun yang sedang dinonaktifkan.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls */}
            <div className="flex flex-col gap-4 md:gap-0 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
                <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
                <Select
                  value={`${archivedTable.getState().pagination.pageSize}`}
                  onValueChange={(value) => archivedTable.setPageSize(Number(value))}
                >
                  <SelectTrigger size="sm" className="w-full sm:w-[70px]">
                    <SelectValue placeholder={archivedTable.getState().pagination.pageSize} />
                  </SelectTrigger>
                  <SelectContent side="top">
                    <SelectGroup>
                      {[10, 20, 30, 50].map((pageSize) => (
                        <SelectItem key={pageSize} value={`${pageSize}`}>
                          {pageSize}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-3 sm:gap-0 sm:flex-row sm:items-center sm:justify-end">
                <div className="flex w-full sm:w-auto sm:min-w-[120px] items-center justify-center text-sm font-medium order-3 sm:order-none">
                  Halaman {archivedTable.getState().pagination.pageIndex + 1} dari {Math.max(1, archivedTable.getPageCount())}
                </div>
                <div className="flex gap-2 justify-between sm:justify-end sm:gap-2 order-2 sm:order-none sm:ml-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => archivedTable.previousPage()}
                    className="flex-1 sm:flex-none"
                    disabled={!archivedTable.getCanPreviousPage()}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span className="hidden sm:inline ml-1">Sebelumnya</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => archivedTable.nextPage()}
                    className="flex-1 sm:flex-none"
                    disabled={!archivedTable.getCanNextPage()}
                  >
                    <span className="hidden sm:inline">Berikutnya</span>
                    <ChevronRight className="h-4 w-4 sm:ml-1" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Bulk Grant Microsoft Modal */}
      <BulkGrantModal
        open={isBulkGrantOpen}
        onOpenChange={setIsBulkGrantOpen}
        onSuccess={() => router.refresh()}
      />

      {/* Revoke Pre-Grant Confirmation */}
      <AlertDialog
        open={!!revokeGrantTarget}
        onOpenChange={(open: boolean) => !open && setRevokeGrantTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cabut Pre-Grant Akses?</AlertDialogTitle>
            <AlertDialogDescription>
              Pre-grant untuk <strong>{revokeGrantTarget?.email}</strong> pada platform{' '}
              <strong>{revokeGrantTarget?.app_name}</strong> akan dicabut. Pengguna tidak akan mendapat akses otomatis saat login.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRevokingGrant}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleRevokeGrant} disabled={isRevokingGrant} variant="destructive">
              {isRevokingGrant ? (
                <>
                  <Spinner className="mr-2 h-4 w-4" /> Mencabut...
                </>
              ) : 'Cabut Pre-Grant'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create Modal */}
      <ManajemenAkunFormModal
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        mode="create"
        onSuccess={() => router.refresh()}
      />

      {/* Edit Modal */}
      {editTarget && (
        <ManajemenAkunFormModal
          open={!!editTarget}
          onOpenChange={(open: boolean) => !open && setEditTarget(null)}
          mode="edit"
          user={editTarget}
          onSuccess={() => router.refresh()}
        />
      )}

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open: boolean) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Nonaktifkan Akun Pengguna</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menonaktifkan akun <strong>{deleteTarget?.nama_lengkap}</strong>?
              Akses login pengguna akan ditutup, namun data riwayat tetap tersimpan dan dapat dipulihkan sewaktu-waktu di tab &quot;Akun Dinonaktifkan&quot;.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting} variant="destructive">
              {isDeleting ? (
                <>
                  <Spinner className="mr-2 h-4 w-4" /> Memproses...
                </>
              ) : 'Nonaktifkan Akun'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Restore Confirmation */}
      <AlertDialog
        open={!!restoreTarget}
        onOpenChange={(open: boolean) => !open && setRestoreTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Pulihkan Akun Pengguna?</AlertDialogTitle>
            <AlertDialogDescription>
              Akun <strong>{restoreTarget?.nama_lengkap}</strong> ({restoreTarget?.email}) akan diaktifkan kembali. Pengguna akan dapat login kembali menggunakan kredensial atau akun SSO mereka.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRestoring}>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleRestore} disabled={isRestoring}>
              {isRestoring ? (
                <>
                  <Spinner className="mr-2 h-4 w-4" /> Memulihkan...
                </>
              ) : 'Pulihkan Akun'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Change Password Modal */}
      <ChangePasswordModal
        open={!!passwordTarget}
        onOpenChange={(open: boolean) => !open && setPasswordTarget(null)}
        user={passwordTarget}
        onSuccess={() => router.refresh()}
      />

      {/* Approve Request Modal */}
      <ApproveRequestModal
        open={!!approveTarget}
        onOpenChange={(open) => !open && setApproveTarget(null)}
        user={approveTarget}
        onSuccess={() => {
          setApproveTarget(null);
          router.refresh();
        }}
      />

      {/* Reject Request Modal */}
      <RejectRequestModal
        open={!!rejectTarget}
        onOpenChange={(open) => !open && setRejectTarget(null)}
        user={rejectTarget}
        onSuccess={() => {
          setRejectTarget(null);
          router.refresh();
        }}
      />
    </div>
  );
}
