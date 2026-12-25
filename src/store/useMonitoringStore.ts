import { create } from 'zustand';
import { createClient } from '@/lib/supabase/client';

export type LabStatus = {
  lab_id: string;
  kelas: string;
  status: string;
  last_seen: string;
  response_time_ms?: number | null;
};

export type HeartbeatPoint = {
  created_at: string;
  response_time_ms: number | null;
};

const MAX_POINTS = 60;            // 60 points per lab ~ 20 menit jika interval 20s
const POLLING_INTERVAL_MS = 30_000; // polling fallback setiap 30 detik saat Realtime down
const MIN_FETCH_COOLDOWN_MS = 25_000; // cegah burst request /api/monitoring/status ke CF Workers
const NOW_TICK_MS = 10_000;       // tick `now` setiap 10 detik (threshold offline: 60s)

interface MonitoringState {
  labStatus: LabStatus[];
  heartbeatData: Record<string, HeartbeatPoint[]>;
  isInitialized: boolean;
  /** Waktu saat ini — diperbarui global setiap 10 detik, menggantikan timer per-komponen */
  now: Date;
  init: () => void;
  cleanup: () => void;
  setInitialLabStatus: (data: LabStatus[]) => void;
  updateLabStatus: (data: LabStatus[]) => void;
  _tickNow: () => void;
}

// Client global untuk websocket — disimpan di luar React lifecycle
const supabase = createClient();
let channelLab: ReturnType<typeof supabase.channel> | null = null;
// Mutex: menjamin init() hanya berjalan satu kali meskipun dipanggil bersamaan
let initPromise: Promise<void> | null = null;
// Deduplikasi & cooldown untuk fallback fetch agar tidak menguras kuota CF Workers
let fetchInFlight: Promise<void> | null = null;
let lastFetchAt = 0;
// Timer referensi untuk cleanup
let pollTimer: ReturnType<typeof setInterval> | null = null;
let nowTimer: ReturnType<typeof setInterval> | null = null;
const subscribedChannels = new Set<string>();
const loggedErrorChannels = new Set<string>();

const stopPolling = () => {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
};

export const useMonitoringStore = create<MonitoringState>((set, get) => ({
  labStatus: [],
  heartbeatData: {},
  isInitialized: false,
  now: new Date(),

  setInitialLabStatus: (data) => {
    // Hanya set jika labStatus masih kosong agar tidak me-reset data realtime yang sudah jalan
    if (get().labStatus.length === 0) {
      set({ labStatus: data });
    }
  },

  updateLabStatus: (data) => {
    set({ labStatus: data });
  },

  _tickNow: () => set({ now: new Date() }),

  init: async () => {
    if (initPromise) return initPromise;

    initPromise = (async () => {
      set({ isInitialized: true });
      subscribedChannels.clear();
      loggedErrorChannels.clear();

      const fetchStatus = async (force = false) => {
        if (fetchInFlight) return fetchInFlight;
        const nowMs = Date.now();
        if (!force && nowMs - lastFetchAt < MIN_FETCH_COOLDOWN_MS) {
          return;
        }
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
          return;
        }

        fetchInFlight = (async () => {
          try {
            lastFetchAt = Date.now();
            const res = await fetch('/api/monitoring/status');
            if (res.status === 401) {
              // Token belum siap / sesi expired — hentikan polling agar tidak spam
              stopPolling();
              return;
            }
            if (res.ok) {
              const json = await res.json();
              if (Array.isArray(json.data) && json.data.length > 0) {
                set({ labStatus: json.data });
              }
            }
          } catch {
            // Abaikan error jaringan sementara; fallback polling berikutnya akan mencoba lagi
          } finally {
            fetchInFlight = null;
          }
        })();

        return fetchInFlight;
      };

      const startPolling = () => {
        if (!pollTimer) {
          pollTimer = setInterval(() => {
            void fetchStatus();
          }, POLLING_INTERVAL_MS);
        }
      };

      // Initial fetch sekali (menghormati cooldown agar tidak burst saat remount)
      await fetchStatus(get().labStatus.length === 0);

      // Polling dimulai dulu sebagai fallback, akan dimatikan saat channelLab SUBSCRIBED
      if (subscribedChannels.size < 1) {
        startPolling();
      }

      // Global `now` ticker — satu interval untuk seluruh aplikasi
      if (!nowTimer) {
        nowTimer = setInterval(() => get()._tickNow(), NOW_TICK_MS);
      }

      // Biarkan @supabase/realtime-js mengelola rejoinTimer internalnya;
      // jangan reset initPromise atau recreate channel agar tidak memicu storm /api/monitoring/status.
      const handleChannelStatus = (channelName: string) => (status: string, err: unknown) => {
        if (status === 'SUBSCRIBED') {
          subscribedChannels.add(channelName);
          loggedErrorChannels.delete(channelName);
          if (subscribedChannels.size >= 1) {
            stopPolling();
          }
          return;
        }

        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          subscribedChannels.delete(channelName);
          startPolling();

          if (status !== 'CLOSED' && !loggedErrorChannels.has(channelName)) {
            loggedErrorChannels.add(channelName);
            console.warn(`[Realtime:Store] ${channelName} channel ${status}; using 30s polling fallback`, err);
          }
        }
      };

      // Setup WebSocket Subscription untuk monitoring_lab (termasuk response_time_ms live
      // sehingga monitoring_heartbeat_log tidak perlu masuk publikasi supabase_realtime).
      if (!channelLab) {
        channelLab = supabase
          .channel('global_monitoring_lab')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'monitoring_lab' },
            (payload) => {
              const updatedRow = payload.new as LabStatus;
              if (!updatedRow?.lab_id) return;
              set((state) => {
                const existingIndex = state.labStatus.findIndex((item) => item.lab_id === updatedRow.lab_id);
                const nextLabs =
                  existingIndex !== -1
                    ? state.labStatus.map((item, idx) => (idx === existingIndex ? updatedRow : item))
                    : [...state.labStatus, updatedRow];
                nextLabs.sort((a, b) => a.lab_id.localeCompare(b.lab_id));

                const currentPoints = state.heartbeatData[updatedRow.lab_id] || [];
                const nextPoint: HeartbeatPoint = {
                  created_at: updatedRow.last_seen,
                  response_time_ms: updatedRow.response_time_ms ?? null,
                };
                const lastPoint = currentPoints[currentPoints.length - 1];
                if (lastPoint?.created_at === nextPoint.created_at) {
                  return { labStatus: nextLabs };
                }
                const nextPoints = [...currentPoints, nextPoint];
                if (nextPoints.length > MAX_POINTS) {
                  nextPoints.shift();
                }

                return {
                  labStatus: nextLabs,
                  heartbeatData: {
                    ...state.heartbeatData,
                    [updatedRow.lab_id]: nextPoints,
                  },
                };
              });
            }
          )
          .subscribe(handleChannelStatus('Lab'));
      }
    })();

    return initPromise;
  },

  cleanup: () => {
    if (channelLab) { supabase.removeChannel(channelLab); channelLab = null; }
    stopPolling();
    if (nowTimer) { clearInterval(nowTimer); nowTimer = null; }
    subscribedChannels.clear();
    loggedErrorChannels.clear();
    fetchInFlight = null;
    initPromise = null;
    set({ isInitialized: false });
  },
}));
