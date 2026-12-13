ALTER TABLE public.iwan_evidence_logs
  ADD COLUMN IF NOT EXISTS is_marked boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_iwan_evidence_logs_is_marked_detected_at
  ON public.iwan_evidence_logs (detected_at DESC)
  WHERE is_marked = true;
