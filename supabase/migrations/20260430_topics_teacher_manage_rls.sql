-- ============================================================================
-- Migration: Allow teachers and admins to manage own-school and global topics
-- Consistent with public.lessons RLS policy (school_id IS NULL OR own school)
-- Safe to run multiple times (idempotent)
-- ============================================================================

DROP POLICY IF EXISTS "Teachers manage own school topics" ON public.topics;

CREATE POLICY "Teachers manage own school topics"
  ON public.topics FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND (school_id IS NULL OR school_id = public.auth_school_id())
  )
  WITH CHECK (
    public.auth_user_role() IN ('teacher', 'admin')
    AND (school_id IS NULL OR school_id = public.auth_school_id())
  );
