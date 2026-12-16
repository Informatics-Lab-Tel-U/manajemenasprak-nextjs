-- Optimize ILIKE %...% search queries on iwan_evidence_logs
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_iwan_evidence_logs_window_title_trgm
  ON public.iwan_evidence_logs USING gin (window_title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_iwan_evidence_logs_occupant_name_trgm
  ON public.iwan_evidence_logs USING gin (occupant_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_iwan_evidence_logs_device_label_trgm
  ON public.iwan_evidence_logs USING gin (device_label gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_iwan_evidence_logs_room_name_trgm
  ON public.iwan_evidence_logs USING gin (room_name gin_trgm_ops);
