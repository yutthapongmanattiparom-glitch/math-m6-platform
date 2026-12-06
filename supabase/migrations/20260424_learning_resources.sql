-- ============================================================================
-- Migration: Learning Resources (Study Materials & Enrichment Exams)
-- Tables: public.learning_resources, public.learning_resource_classrooms
-- Uses SECURITY DEFINER helpers to prevent RLS infinite recursion (42P17)
-- Safe to run multiple times (idempotent)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.learning_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  category TEXT NOT NULL CHECK (category IN ('study_material', 'enrichment_exam')),
  title TEXT NOT NULL,
  description TEXT,
  topic_id UUID REFERENCES public.topics(id) ON DELETE SET NULL,
  source_tag TEXT,
  file_source_type TEXT NOT NULL CHECK (file_source_type IN ('link', 'drive_upload')),
  file_url TEXT,
  drive_file_id TEXT,
  file_name TEXT,
  file_mime_type TEXT,
  file_size_bytes BIGINT,
  has_solution BOOLEAN NOT NULL DEFAULT false,
  show_solution BOOLEAN NOT NULL DEFAULT false,
  solution_source_type TEXT CHECK (solution_source_type IN ('link', 'drive_upload')),
  solution_url TEXT,
  solution_drive_file_id TEXT,
  solution_file_name TEXT,
  solution_mime_type TEXT,
  visibility_scope TEXT NOT NULL DEFAULT 'all_school' CHECK (visibility_scope IN ('all_school', 'selected_classrooms')),
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.learning_resource_classrooms (
  resource_id UUID NOT NULL REFERENCES public.learning_resources(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  PRIMARY KEY (resource_id, classroom_id)
);

CREATE INDEX IF NOT EXISTS idx_learning_resources_school_cat
  ON public.learning_resources (school_id, category, is_published, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_resources_topic
  ON public.learning_resources (topic_id);
CREATE INDEX IF NOT EXISTS idx_learning_resource_classrooms_classroom
  ON public.learning_resource_classrooms (classroom_id);

DROP TRIGGER IF EXISTS trg_learning_resources_updated ON public.learning_resources;
CREATE TRIGGER trg_learning_resources_updated
  BEFORE UPDATE ON public.learning_resources
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- --- SECURITY DEFINER Helpers (prevent cross-table RLS infinite recursion) ---
CREATE OR REPLACE FUNCTION public.is_school_learning_resource(p_resource_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.learning_resources lr
    WHERE lr.id = p_resource_id
      AND lr.school_id = public.auth_school_id()
  );
$$;

CREATE OR REPLACE FUNCTION public.teacher_can_view_learning_resource(p_resource_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.learning_resource_classrooms lrc
    WHERE lrc.resource_id = p_resource_id
      AND public.can_manage_classroom(lrc.classroom_id)
  );
$$;

CREATE OR REPLACE FUNCTION public.student_can_view_learning_resource(p_resource_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.learning_resource_classrooms lrc
    JOIN public.classroom_enrollments ce ON ce.classroom_id = lrc.classroom_id
    WHERE lrc.resource_id = p_resource_id
      AND ce.student_id = auth.uid()
      AND ce.status = 'active'
  );
$$;

ALTER TABLE public.learning_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_resource_classrooms ENABLE ROW LEVEL SECURITY;

-- --- RLS for learning_resources ---
DROP POLICY IF EXISTS "Admins manage school learning resources" ON public.learning_resources;
CREATE POLICY "Admins manage school learning resources"
  ON public.learning_resources FOR ALL
  USING (
    public.auth_user_role() = 'admin'
    AND school_id = public.auth_school_id()
  )
  WITH CHECK (
    public.auth_user_role() = 'admin'
    AND school_id = public.auth_school_id()
  );

DROP POLICY IF EXISTS "Teachers view school or own classroom learning resources" ON public.learning_resources;
CREATE POLICY "Teachers view school or own classroom learning resources"
  ON public.learning_resources FOR SELECT
  USING (
    public.auth_user_role() = 'teacher'
    AND school_id = public.auth_school_id()
    AND (
      visibility_scope = 'all_school'
      OR public.teacher_can_view_learning_resource(id)
    )
  );

DROP POLICY IF EXISTS "Students view published learning resources for enrolled classrooms" ON public.learning_resources;
CREATE POLICY "Students view published learning resources for enrolled classrooms"
  ON public.learning_resources FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND school_id = public.auth_school_id()
    AND is_published = true
    AND (
      visibility_scope = 'all_school'
      OR public.student_can_view_learning_resource(id)
    )
  );

-- --- RLS for learning_resource_classrooms ---
DROP POLICY IF EXISTS "Admins manage learning resource classrooms" ON public.learning_resource_classrooms;
CREATE POLICY "Admins manage learning resource classrooms"
  ON public.learning_resource_classrooms FOR ALL
  USING (
    public.auth_user_role() = 'admin'
    AND public.is_school_learning_resource(resource_id)
  )
  WITH CHECK (
    public.auth_user_role() = 'admin'
    AND public.is_school_learning_resource(resource_id)
  );

DROP POLICY IF EXISTS "Teachers view learning resource classrooms" ON public.learning_resource_classrooms;
CREATE POLICY "Teachers view learning resource classrooms"
  ON public.learning_resource_classrooms FOR SELECT
  USING (
    public.auth_user_role() = 'teacher'
    AND public.can_manage_classroom(classroom_id)
  );

DROP POLICY IF EXISTS "Students view own classroom learning resource mappings" ON public.learning_resource_classrooms;
CREATE POLICY "Students view own classroom learning resource mappings"
  ON public.learning_resource_classrooms FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND public.is_student_enrolled(classroom_id)
  );

-- Ensure authenticated role has table privileges and PostgREST reloads schema cache
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_resources TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_resource_classrooms TO authenticated;
NOTIFY pgrst, 'reload schema';
