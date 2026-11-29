-- Allow scoped IWAN Admin desktop consoles (authenticated via Supabase Auth ECC P-256 JWT
-- with server-managed app_metadata) to subscribe to iwan_evidence_logs via Supabase Realtime
-- filtered by their allowed_room_ids.

ALTER TABLE public.iwan_evidence_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iwan_admin_select_iwan_evidence_logs ON public.iwan_evidence_logs;

CREATE POLICY iwan_admin_select_iwan_evidence_logs
  ON public.iwan_evidence_logs
  FOR SELECT
  TO authenticated
  USING (
    (auth.jwt() -> 'app_metadata' ->> 'app_role') = 'iwan_admin'
    AND (
      COALESCE((auth.jwt() -> 'app_metadata' ->> 'scope_all')::boolean, false) = true
      OR room_id::text = ANY (
        ARRAY(
          SELECT jsonb_array_elements_text(
            COALESCE(auth.jwt() -> 'app_metadata' -> 'allowed_room_ids', '[]'::jsonb)
          )
        )
      )
    )
  );
