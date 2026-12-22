'use client';

import { useMemo, useState } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowUpDown, ChevronLeft, ChevronRight, FilterX } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { LmsAuditFindingDto, LmsAuditRuleDto } from '@/lib/fetchers/lmsAuditFetcher';
import {
  deriveStatusFromFindings,
  getActivityShortLabel,
  type CellAuditStatus,
} from '@/lib/lmsAuditRules';

const TABLE_EDGE_PADDING =
  '[&_th:first-child]:pl-4 [&_td:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td:last-child]:pr-4';

const DAY_ORDER: Record<string, number> = {
  SENIN: 1,
  SELASA: 2,
  RABU: 3,
  KAMIS: 4,
  JUMAT: 5,
  SABTU: 6,
  MINGGU: 7,
};

export interface LmsAuditTableRow {
  jadwalId: string;
  kelas: string;
  hari: string;
  jam: string;
  tanggal: string | null;
  isPengganti: boolean;
  activityWindows: Record<string, string>;
  status: CellAuditStatus;
  findings: LmsAuditFindingDto[];
}

interface LmsAuditTableProps {
  data: LmsAuditTableRow[];
  classRules: LmsAuditRuleDto[];
  loading: boolean;
  hasRun: boolean;
  emptyMessage: string;
  onViewDetail: (row: LmsAuditTableRow) => void;
}

function formatDateShort(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}

function CellStatusBadge({ status }: { status: CellAuditStatus }) {
  if (status === 'OK') {
    return (
      <Badge
        variant="outline"
        className="border-emerald-500/40 text-emerald-700 dark:text-emerald-400"
      >
        Sesuai
      </Badge>
    );
  }
  if (status === 'MISSING') {
    return <Badge variant="destructive">Tidak Ada</Badge>;
  }
  if (status === 'ERROR') {
    return <Badge variant="destructive">Error</Badge>;
  }
  if (status === 'WARNING') {
    return (
      <Badge
        variant="outline"
        className="border-amber-500/40 text-amber-700 dark:text-amber-400"
      >
        Warning
      </Badge>
    );
  }
  return <Badge variant="secondary">Belum Dicek</Badge>;
}

export default function LmsAuditTable({
  data,
  classRules,
  loading,
  hasRun,
  emptyMessage,
  onViewDetail,
}: LmsAuditTableProps) {
  const [sorting, setSorting] = useState<SortingState>([]);

  const columns = useMemo<ColumnDef<LmsAuditTableRow>[]>(() => {
    const baseCols: ColumnDef<LmsAuditTableRow>[] = [
      {
        accessorKey: 'kelas',
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="-ml-4 hover:bg-transparent whitespace-nowrap"
          >
            Kelas
            <ArrowUpDown className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        ),
        cell: ({ row }) => <Badge variant="outline">{row.original.kelas}</Badge>,
      },
      {
        accessorKey: 'hari',
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="-ml-4 hover:bg-transparent whitespace-nowrap"
          >
            Jadwal Praktikum
            <ArrowUpDown className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        ),
        sortingFn: (rowA, rowB) => {
          const dayDiff = (DAY_ORDER[rowA.original.hari] || 99) - (DAY_ORDER[rowB.original.hari] || 99);
          if (dayDiff !== 0) return dayDiff;
          return rowA.original.jam.localeCompare(rowB.original.jam);
        },
        cell: ({ row }) => (
          <div className="flex flex-col gap-0.5 tabular-nums">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium text-foreground">
                {row.original.hari}, {row.original.jam}
              </span>
              {row.original.isPengganti && (
                <Badge variant="secondary" className="text-xs">
                  Pengganti
                </Badge>
              )}
            </div>
            {row.original.tanggal && (
              <span className="text-xs text-muted-foreground">
                {formatDateShort(row.original.tanggal)}
              </span>
            )}
          </div>
        ),
      },
    ];

    const dynamicRuleCols: ColumnDef<LmsAuditTableRow>[] = classRules.map((rule) => ({
      id: `activity-${rule.activity_type}`,
      header: () => (
        <span className="whitespace-nowrap">
          {getActivityShortLabel(rule.activity_type)}
        </span>
      ),
      cell: ({ row }) => {
        const cellFindings = row.original.findings.filter(
          (f) => f.activity_type === rule.activity_type,
        );
        const status = deriveStatusFromFindings(cellFindings, hasRun);
        const windowText = row.original.activityWindows[rule.activity_type] ?? '-';
        return (
          <div className="flex flex-col items-start gap-1">
            <CellStatusBadge status={status} />
            <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">
              {windowText}
            </span>
          </div>
        );
      },
    }));

    const trailingCols: ColumnDef<LmsAuditTableRow>[] = [
      {
        accessorKey: 'status',
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
            className="-ml-4 hover:bg-transparent whitespace-nowrap"
          >
            Ringkasan
            <ArrowUpDown className="ml-2 h-4 w-4" aria-hidden="true" />
          </Button>
        ),
        cell: ({ row }) => {
          const count = row.original.findings.length;
          return (
            <div className="flex items-center gap-1.5">
              <CellStatusBadge status={row.original.status} />
              {hasRun && count > 0 && (
                <span className="text-xs text-muted-foreground tabular-nums">({count})</span>
              )}
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: () => <div className="text-center">Aksi</div>,
        cell: ({ row }) => (
          <div className="flex justify-center">
            <Button
              variant="ghost"
              size="sm"
              disabled={!hasRun}
              onClick={() => onViewDetail(row.original)}
            >
              Detail
            </Button>
          </div>
        ),
      },
    ];

    return [...baseCols, ...dynamicRuleCols, ...trailingCols];
  }, [classRules, hasRun, onViewDetail]);

  const table = useReactTable({
    data,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 10,
      },
    },
  });

  const skeletonColCount = Math.max(4 + classRules.length, 5);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="overflow-hidden rounded-md border">
          <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
            <TableHeader className="bg-muted">
              <TableRow>
                {Array.from({ length: skeletonColCount }).map((_, i) => (
                  <TableHead key={i}>
                    <Skeleton className="h-5 w-full" />
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: skeletonColCount }).map((_, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-md border">
        <Table className={`2xl:text-base ${TABLE_EDGE_PADDING}`}>
          <TableHeader className="bg-muted">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="hover:bg-muted/20 transition-colors">
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <FilterX className="h-8 w-8 opacity-20" aria-hidden="true" />
                    <p>{emptyMessage}</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-4 md:gap-0 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          <p className="text-sm font-medium whitespace-nowrap">Baris per halaman</p>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => {
              table.setPageSize(Number(value));
            }}
          >
            <SelectTrigger size="sm" className="w-full sm:w-[70px]">
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top">
              <SelectGroup>
                {[10, 20, 30, 50, 100].map((pageSize) => (
                  <SelectItem key={pageSize} value={`${pageSize}`}>
                    {pageSize}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-3 sm:gap-0 sm:flex-row sm:items-center sm:justify-end">
          <div className="flex w-full sm:w-auto sm:min-w-[120px] items-center justify-center text-sm font-medium tabular-nums order-3 sm:order-none">
            Halaman {table.getState().pagination.pageIndex + 1} dari {table.getPageCount() || 1}
          </div>
          <div className="flex gap-2 justify-between sm:justify-end sm:gap-2 order-2 sm:order-none sm:ml-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="flex-1 sm:flex-none"
            >
              <ChevronLeft className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline ml-1">Sebelumnya</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="flex-1 sm:flex-none"
            >
              <span className="hidden sm:inline">Berikutnya</span>
              <ChevronRight className="h-4 w-4 flex-shrink-0 sm:ml-1" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
