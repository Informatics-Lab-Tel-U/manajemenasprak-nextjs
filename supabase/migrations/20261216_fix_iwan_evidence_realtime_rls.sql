-- Fix IWAN evidence RLS policy so role-migrated ADMIN/ASLAB accounts (stored in user_app_roles)
-- and only ACTIVE accounts can read/subscribe to iwan_evidence_logs via Supabase Realtime.

DROP POLICY IF EXISTS "admin_aslab_select_iwan_evidence_logs" ON public.iwan_evidence_logs;

CREATE POLICY "admin_aslab_select_iwan_evidence_logs"
ON public.iwan_evidence_logs
FOR SELECT
TO authenticated
USING (
  public.is_admin_or_aslab()
  AND EXISTS (
    SELECT 1
    FROM public.pengguna p
    WHERE p.id = auth.uid()
      AND p.deleted_at IS NULL
      AND p.status = 'ACTIVE'
  )
);
