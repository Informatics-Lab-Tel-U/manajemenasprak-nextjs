'use client';

import * as React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { AlertTriangle, Globe, RefreshCw, Search } from 'lucide-react';
import type { IwanFeedConfig } from '@/lib/iwanPolicy';
import { TablePagination } from './BlocklistShared';

interface NullgenFeedTabProps {
  tableEdgePadding: string;
  fileShareSet: Set<string>;
  feedConfig: IwanFeedConfig;
  feedDomainsCount: number;
  filteredFeedDomainsCount: number;
  paginatedFeedDomains: string[];
  feedSearchQuery: string;
  onFeedSearchChange: (value: string) => void;
  isSyncingFeed: boolean;
  isLoading: boolean;
  onToggleFeed: (enabled: boolean) => void;
  onSyncFeed: () => void;
  safeFeedPage: number;
  feedTotalPages: number;
  feedPageSize: number;
  onFeedPageChange: (page: number) => void;
  onFeedPageSizeChange: (size: number) => void;
}

export function NullgenFeedTab({
  tableEdgePadding,
  fileShareSet,
  feedConfig,
  feedDomainsCount,
  filteredFeedDomainsCount,
  paginatedFeedDomains,
  feedSearchQuery,
  onFeedSearchChange,
  isSyncingFeed,
  isLoading,
  onToggleFeed,
  onSyncFeed,
  safeFeedPage,
  feedTotalPages,
  feedPageSize,
  onFeedPageChange,
  onFeedPageSizeChange,
}: NullgenFeedTabProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Cari domain feed..."
            value={feedSearchQuery}
            onChange={(e) => onFeedSearchChange(e.target.value)}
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
              onCheckedChange={onToggleFeed}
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
            onClick={onSyncFeed}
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
        <Table className={`2xl:text-base ${tableEdgePadding}`}>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead className="w-16">No.</TableHead>
              <TableHead>Hostname</TableHead>
              <TableHead className="w-[220px]">Sumber</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && feedDomainsCount === 0 ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 3 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-5 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : filteredFeedDomainsCount === 0 ? (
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
                      {fileShareSet.has(domain) ? 'File Sharing' : 'nullgen-inc/ai-blocklist'}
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
        onPageChange={onFeedPageChange}
        onPageSizeChange={onFeedPageSizeChange}
      />
    </div>
  );
}
