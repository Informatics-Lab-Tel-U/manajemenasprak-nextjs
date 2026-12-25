'use client';

import * as React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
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
import { RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  TablePagination,
  type PatternRuleRow,
  type PolicyExceptionRow,
} from './BlocklistShared';

interface PatternLearningTabProps {
  tableEdgePadding: string;
  learningView: 'exceptions' | 'rules';
  onLearningViewChange: (view: 'exceptions' | 'rules') => void;
  learningSearch: string;
  onLearningSearchChange: (value: string) => void;
  learningExceptionsCount: number;
  learningRulesCount: number;
  paginatedLearningExceptions: PolicyExceptionRow[];
  paginatedLearningRules: PatternRuleRow[];
  isLoadingLearning: boolean;
  onReloadLearning: () => void;
  removingExceptionId: string | null;
  onRemoveException: (id: string) => void;
  safeLearningPage: number;
  learningTotalPages: number;
  learningPageSize: number;
  onLearningPageChange: (page: number) => void;
  onLearningPageSizeChange: (size: number) => void;
}

export function PatternLearningTab({
  tableEdgePadding,
  learningView,
  onLearningViewChange,
  learningSearch,
  onLearningSearchChange,
  learningExceptionsCount,
  learningRulesCount,
  paginatedLearningExceptions,
  paginatedLearningRules,
  isLoadingLearning,
  onReloadLearning,
  removingExceptionId,
  onRemoveException,
  safeLearningPage,
  learningTotalPages,
  learningPageSize,
  onLearningPageChange,
  onLearningPageSizeChange,
}: PatternLearningTabProps) {
  return (
    <div className="space-y-4">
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
            onChange={(e) => onLearningSearchChange(e.target.value)}
            className="pl-8"
            aria-label="Cari data pattern learning"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <Select
            value={learningView}
            onValueChange={(value) => onLearningViewChange(value as 'exceptions' | 'rules')}
          >
            <SelectTrigger className="w-full sm:w-[190px]" aria-label="Pilih data learning">
              <SelectValue placeholder="Pengecualian" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="exceptions">
                Pengecualian ({learningExceptionsCount})
              </SelectItem>
              <SelectItem value="rules">
                Statistik Pattern ({learningRulesCount})
              </SelectItem>
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoadingLearning}
            onClick={onReloadLearning}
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
          <Table className={`md:table-fixed 2xl:text-base ${tableEdgePadding}`}>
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
              {isLoadingLearning && learningExceptionsCount === 0 ? (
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
                        onClick={() => onRemoveException(ex.id)}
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
          <Table className={`md:table-fixed 2xl:text-base ${tableEdgePadding}`}>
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
              {isLoadingLearning && learningRulesCount === 0 ? (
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
        onPageChange={onLearningPageChange}
        onPageSizeChange={onLearningPageSizeChange}
      />
    </div>
  );
}
