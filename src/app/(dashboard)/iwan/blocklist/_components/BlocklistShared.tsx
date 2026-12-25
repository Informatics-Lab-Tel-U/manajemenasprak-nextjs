'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { IwanFeedConfig } from '@/lib/iwanPolicy';

export type TypeFilter = 'ALL' | 'domain' | 'keyword';
export type BlocklistTab = 'manual' | 'feed' | 'learning';

export interface PatternRuleRow {
  pattern: string;
  match_mode: 'any' | 'domain_only';
  hit_count: number;
  confirmed_count: number;
  false_positive_count: number;
  last_hit_at: string | null;
}

export interface PolicyExceptionRow {
  id: string;
  exception_type: 'ignore_token' | 'safe_window_title';
  value: string;
  source: 'admin' | 'ai_learned';
  reason: string | null;
  confidence: number | null;
  created_at: string;
}

export const DEFAULT_FEED_CONFIG: IwanFeedConfig = {
  enabled: true,
  sourceUrl: 'https://raw.githubusercontent.com/nullgen-inc/ai-blocklist/main/lists/ai.domains.txt',
  etag: null,
  lastSyncedAt: null,
  lastError: null,
  domainCount: 0,
};

interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export function TablePagination({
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
