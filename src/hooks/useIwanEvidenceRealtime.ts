'use client';

import React from 'react';
import { fetchIwanData } from '@/lib/iwanPolling';
import { createClient } from '@/lib/supabase/client';

export interface EvidenceLogItem {
  id: string;
  deviceId: string;
  roomId: string;
  deviceLabel: string;
  seatNumber: number;
  roomName: string;
  windowTitle: string;
  screenshotUrl: string;
  screenshotStoragePath: string;
  isMarked: boolean;
  occupantName: string | null;
  occupantKelas: string | null;
  occupantMatkul: string | null;
  triggerType: string | null;
  matchedPattern: string | null;
  reportedDomain: string | null;
  omniboxText: string | null;
  reviewStatus: string;
  aiVerdict: string | null;
  aiCause: string | null;
  aiConfidence: number | null;
  aiReason: string | null;
  aiSuggestedAction: { action: string; value: string } | null;
  detectedAt: string;
}

export function mapEvidenceRow(row: Record<string, unknown>): EvidenceLogItem {
  const rawOccupantName = row.occupant_name ?? row.occupantName;
  const rawOccupantKelas = row.occupant_kelas ?? row.occupantKelas;
  const rawOccupantMatkul = row.occupant_matkul ?? row.occupantMatkul;
  const rawTrigger = row.trigger_type ?? row.triggerType;
  const rawPattern = row.matched_pattern ?? row.matchedPattern;
  const rawDomain = row.reported_domain ?? row.reportedDomain;
  const rawOmnibox = row.omnibox_text ?? row.omniboxText;
  const rawStatus = row.review_status ?? row.reviewStatus;
  const rawVerdict = row.ai_verdict ?? row.aiVerdict;
  const rawCause = row.ai_cause ?? row.aiCause;
  const rawConf = row.ai_confidence ?? row.aiConfidence;
  const rawReason = row.ai_reason ?? row.aiReason;
  const rawSuggested = row.ai_suggested_action ?? row.aiSuggestedAction;
  return {
    id: String(row.id ?? ''),
    deviceId: String(row.device_id ?? row.deviceId ?? ''),
    roomId: String(row.room_id ?? row.roomId ?? ''),
    deviceLabel: String(row.device_label ?? row.deviceLabel ?? ''),
    seatNumber: Number(row.seat_number ?? row.seatNumber ?? 0),
    roomName: String(row.room_name ?? row.roomName ?? ''),
    windowTitle: String(row.window_title ?? row.windowTitle ?? ''),
    screenshotUrl: String(row.screenshot_url ?? row.screenshotUrl ?? ''),
    screenshotStoragePath: String(row.screenshot_storage_path ?? row.screenshotStoragePath ?? ''),
    isMarked: Boolean(row.is_marked ?? row.isMarked ?? false),
    occupantName: rawOccupantName ? String(rawOccupantName) : null,
    occupantKelas: rawOccupantKelas ? String(rawOccupantKelas) : null,
    occupantMatkul: rawOccupantMatkul ? String(rawOccupantMatkul) : null,
    triggerType: rawTrigger ? String(rawTrigger) : null,
    matchedPattern: rawPattern ? String(rawPattern) : null,
    reportedDomain: rawDomain ? String(rawDomain) : null,
    omniboxText: rawOmnibox ? String(rawOmnibox) : null,
    reviewStatus: rawStatus ? String(rawStatus) : 'pending',
    aiVerdict: rawVerdict ? String(rawVerdict) : null,
    aiCause: rawCause ? String(rawCause) : null,
    aiConfidence: typeof rawConf === 'number' ? rawConf : null,
    aiReason: rawReason ? String(rawReason) : null,
    aiSuggestedAction:
      rawSuggested && typeof rawSuggested === 'object'
        ? (rawSuggested as { action: string; value: string })
        : null,
    detectedAt: String(row.detected_at ?? row.detectedAt ?? ''),
  };
}

interface UseIwanEvidenceRealtimeOptions {
  roomId?: string;
  page?: number;
  pageSize?: number;
  limit?: number;
  searchQuery?: string;
  markedOnly?: boolean;
  reviewStatus?: string;
  enabled?: boolean;
  autoFetch?: boolean;
}

export interface EvidencePageResult {
  items: EvidenceLogItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

async function fetchEvidenceRows(
  roomId: string,
  page: number,
  pageSize: number,
  searchQuery: string,
  markedOnly: boolean,
  reviewStatus: string,
  signal?: AbortSignal,
): Promise<EvidencePageResult> {
  const supabase = createClient();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  let query = supabase
    .from('iwan_evidence_logs')
    .select(
      'id, device_id, room_id, device_label, seat_number, room_name, window_title, screenshot_url, screenshot_storage_path, is_marked, occupant_name, occupant_kelas, occupant_matkul, trigger_type, matched_pattern, review_status, ai_confidence, ai_reason, detected_at',
      { count: 'exact' },
    )
    .order('detected_at', { ascending: false });

  if (roomId !== 'ALL') {
    query = query.eq('room_id', roomId);
  }

  if (markedOnly) {
    query = query.eq('is_marked', true);
  }

  if (reviewStatus === 'ACTIVE') {
    query = query.in('review_status', ['confirmed_cheat', 'uncertain', 'pending', 'ai_reviewing']);
  } else if (reviewStatus === 'pending') {
    query = query.in('review_status', ['pending', 'ai_reviewing']);
  } else if (reviewStatus && reviewStatus !== 'ALL') {
    query = query.eq('review_status', reviewStatus);
  }

  const cleanSearch = searchQuery.trim().slice(0, 100).replace(/[%,]/g, '');
  if (cleanSearch) {
    const searchParts = [
      `device_label.ilike.*${cleanSearch}*`,
      `room_name.ilike.*${cleanSearch}*`,
      `window_title.ilike.*${cleanSearch}*`,
      `occupant_name.ilike.*${cleanSearch}*`,
    ];
    if (/^\d+$/.test(cleanSearch)) {
      searchParts.push(`seat_number.eq.${cleanSearch}`);
    }
    query = query.or(searchParts.join(','));
  }

  const pagedQuery = signal ? query.range(from, to).abortSignal(signal) : query.range(from, to);
  const { data: rows, count, error: sbError } = await pagedQuery;
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  if (!sbError && rows) {
    const items = rows.map((r) => mapEvidenceRow(r as Record<string, unknown>));
    const totalCount = typeof count === 'number' ? count : items.length;
    return {
      items,
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (roomId !== 'ALL') params.set('roomId', roomId);
  if (markedOnly) params.set('markedOnly', 'true');
  if (reviewStatus && reviewStatus !== 'ALL') params.set('reviewStatus', reviewStatus);
  if (cleanSearch) params.set('search', cleanSearch);

  const result = await fetchIwanData<EvidencePageResult>(
    `/api/iwan/evidence?${params.toString()}`,
    signal,
  );
  return result;
}

export function useIwanEvidenceRealtime({
  roomId = 'ALL',
  page = 1,
  pageSize,
  limit = 50,
  searchQuery = '',
  markedOnly = false,
  reviewStatus = 'ALL',
  enabled = true,
  autoFetch = false,
}: UseIwanEvidenceRealtimeOptions = {}) {
  const resolvedPageSize = pageSize ?? limit;
  const [logs, setLogs] = React.useState<EvidenceLogItem[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const totalPages = Math.max(1, Math.ceil(totalCount / resolvedPageSize));
  const [recentInsertIds, setRecentInsertIds] = React.useState<Set<string>>(() => new Set());
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = React.useState(0);

  const logsRequest = React.useRef<AbortController | null>(null);
  const highlightTimers = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const knownIdsRef = React.useRef<Set<string>>(new Set());

  const loadEvidenceLogs = React.useCallback(
    async (signal?: AbortSignal) => {
      logsRequest.current?.abort();
      const controller = new AbortController();
      logsRequest.current = controller;
      const requestSignal = signal
        ? AbortSignal.any([signal, controller.signal])
        : controller.signal;

      try {
        const { items, totalCount: nextCount } = await fetchEvidenceRows(
          roomId,
          page,
          resolvedPageSize,
          searchQuery,
          markedOnly,
          reviewStatus,
          requestSignal,
        );
        if (!requestSignal.aborted) {
          knownIdsRef.current = new Set(items.map((item) => item.id));
          setLogs(items);
          setTotalCount(nextCount);
          setLoadError(null);
          setLastUpdated(Date.now());
        }
      } catch (error: unknown) {
        if (!requestSignal.aborted) {
          const msg =
            error instanceof Error ? error.message : 'Gagal memuat daftar bukti insiden dari server.';
          setLoadError(msg);
          throw error;
        }
      } finally {
        if (logsRequest.current === controller) logsRequest.current = null;
        if (!requestSignal.aborted) setIsLoading(false);
      }
    },
    [roomId, page, resolvedPageSize, searchQuery, markedOnly, reviewStatus],
  );

  React.useEffect(() => {
    if (!autoFetch) return;
    const controller = new AbortController();
    fetchEvidenceRows(roomId, page, resolvedPageSize, searchQuery, markedOnly, reviewStatus, controller.signal)
      .then(({ items, totalCount: nextCount }) => {
        if (controller.signal.aborted) return;
        knownIdsRef.current = new Set(items.map((item) => item.id));
        setLogs(items);
        setTotalCount(nextCount);
        setLoadError(null);
        setLastUpdated(Date.now());
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const msg =
          error instanceof Error ? error.message : 'Gagal memuat daftar bukti insiden dari server.';
        setLoadError(msg);
        setIsLoading(false);
      });
    return () => controller.abort();
  }, [autoFetch, roomId, page, resolvedPageSize, searchQuery, markedOnly, reviewStatus]);

  const loadEvidenceLogsRef = React.useRef(loadEvidenceLogs);
  React.useEffect(() => {
    loadEvidenceLogsRef.current = loadEvidenceLogs;
  }, [loadEvidenceLogs]);

  const filterStateRef = React.useRef({
    page,
    pageSize: resolvedPageSize,
    markedOnly,
    reviewStatus,
    searchQuery,
  });
  React.useEffect(() => {
    filterStateRef.current = {
      page,
      pageSize: resolvedPageSize,
      markedOnly,
      reviewStatus,
      searchQuery,
    };
  }, [page, resolvedPageSize, markedOnly, reviewStatus, searchQuery]);

  // Supabase Realtime subscription (0 CF Workers requests)
  React.useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    const supabase = createClient();
    let activeChannel: ReturnType<typeof supabase.channel> | null = null;
    let reloadTimer: ReturnType<typeof setTimeout> | null = null;

    const matchesStatusFilter = (rowStatus: string, filter: string) => {
      if (!filter || filter === 'ALL') return true;
      if (filter === 'ACTIVE') {
        return ['confirmed_cheat', 'uncertain', 'pending', 'ai_reviewing'].includes(rowStatus);
      }
      if (filter === 'pending') {
        return rowStatus === 'pending' || rowStatus === 'ai_reviewing';
      }
      return rowStatus === filter;
    };

    const scheduleReload = () => {
      if (reloadTimer) clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => {
        reloadTimer = null;
        void loadEvidenceLogsRef.current().catch(() => {});
      }, 300);
    };

    const subscribeRealtime = async () => {
      // Ensure Realtime WebSocket carries the authenticated user JWT before subscribing,
      // otherwise it joins as `anon` and RLS `TO authenticated` blocks all events.
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (disposed) return;

      if (session?.access_token) {
        await supabase.realtime.setAuth(session.access_token);
      }
      if (disposed) return;

      const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const channelName =
        roomId === 'ALL'
          ? `iwan_evidence_logs_all_${uniqueSuffix}`
          : `iwan_evidence_logs_${roomId}_${uniqueSuffix}`;
      const filter = roomId === 'ALL' ? undefined : `room_id=eq.${roomId}`;

      activeChannel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'iwan_evidence_logs',
            ...(filter ? { filter } : {}),
          },
          (payload) => {
            const {
              page: activePage,
              pageSize: activePageSize,
              markedOnly: activeMarkedOnly,
              reviewStatus: activeReviewStatus,
              searchQuery: activeSearch,
            } = filterStateRef.current;

            if (payload.eventType === 'INSERT' && payload.new) {
              const newItem = mapEvidenceRow(payload.new as Record<string, unknown>);
              setRecentInsertIds((prev) => new Set(prev).add(newItem.id));
              const existingTimer = highlightTimers.current.get(newItem.id);
              if (existingTimer) clearTimeout(existingTimer);
              const timer = setTimeout(() => {
                highlightTimers.current.delete(newItem.id);
                setRecentInsertIds((prev) => {
                  if (!prev.has(newItem.id)) return prev;
                  const next = new Set(prev);
                  next.delete(newItem.id);
                  return next;
                });
              }, 3000);
              highlightTimers.current.set(newItem.id, timer);
              setLastUpdated(Date.now());

              const passesFlags =
                (!activeMarkedOnly || newItem.isMarked) &&
                matchesStatusFilter(newItem.reviewStatus, activeReviewStatus);
              if (!passesFlags) return;

              if (activePage === 1 && !activeSearch.trim()) {
                setLogs((prev) => {
                  if (prev.some((row) => row.id === newItem.id)) return prev;
                  knownIdsRef.current.add(newItem.id);
                  return [newItem, ...prev].slice(0, activePageSize);
                });
                setTotalCount((prev) => prev + 1);
              } else if (!activeSearch.trim()) {
                setTotalCount((prev) => prev + 1);
              } else {
                scheduleReload();
              }
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              const updatedItem = mapEvidenceRow(payload.new as Record<string, unknown>);
              const isVisibleOnPage = knownIdsRef.current.has(updatedItem.id);
              const passesFilter =
                (!activeMarkedOnly || updatedItem.isMarked) &&
                matchesStatusFilter(updatedItem.reviewStatus, activeReviewStatus);

              setLastUpdated(Date.now());
              if (isVisibleOnPage && passesFilter) {
                setLogs((prev) =>
                  prev.map((row) => (row.id === updatedItem.id ? { ...row, ...updatedItem } : row)),
                );
              } else if (isVisibleOnPage && !passesFilter) {
                knownIdsRef.current.delete(updatedItem.id);
                setLogs((prev) => prev.filter((row) => row.id !== updatedItem.id));
                setTotalCount((prev) => Math.max(0, prev - 1));
                scheduleReload();
              } else if (!isVisibleOnPage && passesFilter && activePage === 1 && !activeSearch.trim()) {
                scheduleReload();
              }
            } else if (payload.eventType === 'DELETE') {
              const deletedId = String((payload.old as Record<string, unknown> | null)?.id ?? '');
              setLastUpdated(Date.now());
              if (!deletedId) {
                scheduleReload();
                return;
              }
              const wasVisible = knownIdsRef.current.has(deletedId);
              if (wasVisible) {
                knownIdsRef.current.delete(deletedId);
                setLogs((prev) => prev.filter((row) => row.id !== deletedId));
                setTotalCount((prev) => Math.max(0, prev - 1));
                scheduleReload();
              }
            }
          },
        )
        .subscribe();
    };

    subscribeRealtime().catch(console.error);

    return () => {
      disposed = true;
      if (reloadTimer) clearTimeout(reloadTimer);
      if (activeChannel) {
        void supabase.removeChannel(activeChannel);
      }
    };
  }, [enabled, roomId]);

  React.useEffect(
    () => () => {
      logsRequest.current?.abort();
      highlightTimers.current.forEach((timer) => clearTimeout(timer));
      highlightTimers.current.clear();
    },
    [],
  );

  return {
    logs,
    setLogs,
    totalCount,
    totalPages,
    recentInsertIds,
    isLoading,
    loadError,
    lastUpdated,
    loadEvidenceLogs,
  };
}
