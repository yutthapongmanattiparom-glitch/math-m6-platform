-- ============================================================================
-- Migration: Classroom Management System (Phases 1-4 Full Schema)
-- Date: 2026-04-25
-- Tables:
--   1. public.classroom_attendance_sessions
--   2. public.classroom_attendance_records
--   3. public.classroom_grade_configs
--   4. public.classroom_grade_items
--   5. public.classroom_assignments
--   6. public.classroom_assignment_submissions
--   7. public.classroom_student_scores
--   8. public.classroom_student_grade_overrides
-- Uses existing SECURITY DEFINER helpers (can_manage_classroom, is_student_enrolled)
-- to guarantee zero RLS infinite recursion (42P17).
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Attendance Sessions (คาบเรียนที่เช็คชื่อ)
CREATE TABLE IF NOT EXISTS public.classroom_attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  period_no SMALLINT NOT NULL DEFAULT 1 CHECK (period_no BETWEEN 1 AND 12),
  topic TEXT,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_att_sessions_classroom_date
  ON public.classroom_attendance_sessions (classroom_id, session_date DESC, period_no DESC);

-- 2. Attendance Records (สถานะการเข้าเรียนรายบุคคล)
CREATE TABLE IF NOT EXISTS public.classroom_attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.classroom_attendance_sessions(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('present', 'late', 'excused', 'absent')),
  note TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_att_records_classroom_student
  ON public.classroom_attendance_records (classroom_id, student_id);
CREATE INDEX IF NOT EXISTS idx_att_records_session
  ON public.classroom_attendance_records (session_id);

DROP TRIGGER IF EXISTS trg_att_records_updated ON public.classroom_attendance_records;
CREATE TRIGGER trg_att_records_updated
  BEFORE UPDATE ON public.classroom_attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Classroom Grade Configs (ตั้งค่าสัดส่วนคะแนน 30-20-20-30 & เกณฑ์ตัดเกรด & มส.)
CREATE TABLE IF NOT EXISTS public.classroom_grade_configs (
  classroom_id UUID PRIMARY KEY REFERENCES public.classrooms(id) ON DELETE CASCADE,
  academic_term SMALLINT NOT NULL DEFAULT 1 CHECK (academic_term IN (1, 2)),
  academic_year SMALLINT NOT NULL DEFAULT 2569,
  min_attendance_percent NUMERIC(5,2) NOT NULL DEFAULT 80.00 CHECK (min_attendance_percent BETWEEN 0 AND 100),
  late_weight NUMERIC(4,2) NOT NULL DEFAULT 1.00 CHECK (late_weight BETWEEN 0 AND 1),
  excused_counts_as_present BOOLEAN NOT NULL DEFAULT true,
  categories_json JSONB NOT NULL DEFAULT '[
    {"key":"pre_midterm","label":"เก็บก่อนกลางภาค","max_score":30},
    {"key":"midterm","label":"สอบกลางภาค","max_score":20},
    {"key":"pre_final","label":"เก็บหลังกลางภาค","max_score":20},
    {"key":"final","label":"สอบปลายภาค","max_score":30}
  ]'::jsonb,
  grade_scale_json JSONB NOT NULL DEFAULT '[
    {"grade":"4","min":80},
    {"grade":"3.5","min":75},
    {"grade":"3","min":70},
    {"grade":"2.5","min":65},
    {"grade":"2","min":60},
    {"grade":"1.5","min":55},
    {"grade":"1","min":50},
    {"grade":"0","min":0}
  ]'::jsonb,
  show_scores_to_students BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_grade_configs_updated ON public.classroom_grade_configs;
CREATE TRIGGER trg_grade_configs_updated
  BEFORE UPDATE ON public.classroom_grade_configs
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 4. Classroom Grade Items (ช่องคะแนนในสมุดคะแนน)
CREATE TABLE IF NOT EXISTS public.classroom_grade_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  category_key TEXT NOT NULL CHECK (category_key IN ('pre_midterm', 'midterm', 'pre_final', 'final', 'extra')),
  title TEXT NOT NULL,
  max_score NUMERIC(6,2) NOT NULL DEFAULT 10.00 CHECK (max_score >= 0),
  sort_order INT NOT NULL DEFAULT 0,
  linked_assessment_id UUID REFERENCES public.assessments(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_grade_items_classroom_sort
  ON public.classroom_grade_items (classroom_id, category_key, sort_order);

DROP TRIGGER IF EXISTS trg_grade_items_updated ON public.classroom_grade_items;
CREATE TRIGGER trg_grade_items_updated
  BEFORE UPDATE ON public.classroom_grade_items
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 5. Classroom Assignments (การบ้าน / งานที่มอบหมาย)
CREATE TABLE IF NOT EXISTS public.classroom_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  grade_item_id UUID REFERENCES public.classroom_grade_items(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description_md TEXT,
  due_at TIMESTAMPTZ,
  submission_type TEXT NOT NULL DEFAULT 'online_any' CHECK (submission_type IN ('online_file', 'online_link_text', 'online_any', 'offline_paper')),
  max_score NUMERIC(6,2) NOT NULL DEFAULT 10.00 CHECK (max_score >= 0),
  allow_late BOOLEAN NOT NULL DEFAULT true,
  allow_resubmit BOOLEAN NOT NULL DEFAULT true,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_assignments_classroom_due
  ON public.classroom_assignments (classroom_id, is_published, due_at DESC);

DROP TRIGGER IF EXISTS trg_assignments_updated ON public.classroom_assignments;
CREATE TRIGGER trg_assignments_updated
  BEFORE UPDATE ON public.classroom_assignments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. Classroom Assignment Submissions (การส่งงานของนักเรียน)
CREATE TABLE IF NOT EXISTS public.classroom_assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.classroom_assignments(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'submitted', 'late', 'graded', 'returned', 'remedial_submitted')),
  submission_text TEXT,
  submission_link TEXT,
  attachments_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  score NUMERIC(6,2),
  feedback TEXT,
  is_remedial BOOLEAN NOT NULL DEFAULT false,
  submitted_at TIMESTAMPTZ,
  graded_at TIMESTAMPTZ,
  graded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_assign_subs_classroom_student
  ON public.classroom_assignment_submissions (classroom_id, student_id);
CREATE INDEX IF NOT EXISTS idx_assign_subs_assignment
  ON public.classroom_assignment_submissions (assignment_id, status);

DROP TRIGGER IF EXISTS trg_assign_subs_updated ON public.classroom_assignment_submissions;
CREATE TRIGGER trg_assign_subs_updated
  BEFORE UPDATE ON public.classroom_assignment_submissions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 7. Classroom Student Scores (คะแนนรายช่องในสมุดคะแนน)
CREATE TABLE IF NOT EXISTS public.classroom_student_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  grade_item_id UUID NOT NULL REFERENCES public.classroom_grade_items(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  score NUMERIC(6,2),
  original_score NUMERIC(6,2),
  is_remedial BOOLEAN NOT NULL DEFAULT false,
  source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'assignment', 'assessment_import', 'remedial')),
  note TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (grade_item_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_student_scores_classroom_student
  ON public.classroom_student_scores (classroom_id, student_id);
CREATE INDEX IF NOT EXISTS idx_student_scores_item
  ON public.classroom_student_scores (grade_item_id);

DROP TRIGGER IF EXISTS trg_student_scores_updated ON public.classroom_student_scores;
CREATE TRIGGER trg_student_scores_updated
  BEFORE UPDATE ON public.classroom_student_scores
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 8. Classroom Student Grade Overrides (สถานะพิเศษ ร / มส)
CREATE TABLE IF NOT EXISTS public.classroom_student_grade_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  special_status TEXT NOT NULL DEFAULT 'none' CHECK (special_status IN ('none', 'ร', 'มส')),
  remark TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (classroom_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_grade_overrides_classroom
  ON public.classroom_student_grade_overrides (classroom_id, student_id);

DROP TRIGGER IF EXISTS trg_grade_overrides_updated ON public.classroom_student_grade_overrides;
CREATE TRIGGER trg_grade_overrides_updated
  BEFORE UPDATE ON public.classroom_student_grade_overrides
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- Enable Row-Level Security (RLS) on all 8 CMS tables
-- ============================================================================
ALTER TABLE public.classroom_attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_grade_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_grade_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_student_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_student_grade_overrides ENABLE ROW LEVEL SECURITY;

-- --- Helper: verify assignment belongs to classroom & is published (SECURITY DEFINER) ---
CREATE OR REPLACE FUNCTION public.is_published_classroom_assignment(p_assignment_id UUID, p_classroom_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.classroom_assignments a
    WHERE a.id = p_assignment_id
      AND a.classroom_id = p_classroom_id
      AND a.is_published = true
  );
$$;

-- --- 1. RLS: classroom_attendance_sessions ---
DROP POLICY IF EXISTS "Teachers and admins manage classroom attendance sessions" ON public.classroom_attendance_sessions;
CREATE POLICY "Teachers and admins manage classroom attendance sessions"
  ON public.classroom_attendance_sessions FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

DROP POLICY IF EXISTS "Students view enrolled classroom attendance sessions" ON public.classroom_attendance_sessions;
CREATE POLICY "Students view enrolled classroom attendance sessions"
  ON public.classroom_attendance_sessions FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND public.is_student_enrolled(classroom_id)
  );

-- --- 2. RLS: classroom_attendance_records ---
DROP POLICY IF EXISTS "Teachers and admins manage classroom attendance records" ON public.classroom_attendance_records;
CREATE POLICY "Teachers and admins manage classroom attendance records"
  ON public.classroom_attendance_records FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

DROP POLICY IF EXISTS "Students view own attendance records" ON public.classroom_attendance_records;
CREATE POLICY "Students view own attendance records"
  ON public.classroom_attendance_records FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
    AND public.is_student_enrolled(classroom_id)
  );

-- --- 3. RLS: classroom_grade_configs ---
DROP POLICY IF EXISTS "Teachers and admins manage classroom grade configs" ON public.classroom_grade_configs;
CREATE POLICY "Teachers and admins manage classroom grade configs"
  ON public.classroom_grade_configs FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

DROP POLICY IF EXISTS "Students view enrolled classroom grade configs" ON public.classroom_grade_configs;
CREATE POLICY "Students view enrolled classroom grade configs"
  ON public.classroom_grade_configs FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND public.is_student_enrolled(classroom_id)
  );

-- --- 4. RLS: classroom_grade_items ---
DROP POLICY IF EXISTS "Teachers and admins manage classroom grade items" ON public.classroom_grade_items;
CREATE POLICY "Teachers and admins manage classroom grade items"
  ON public.classroom_grade_items FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

DROP POLICY IF EXISTS "Students view enrolled classroom grade items" ON public.classroom_grade_items;
CREATE POLICY "Students view enrolled classroom grade items"
  ON public.classroom_grade_items FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND public.is_student_enrolled(classroom_id)
  );

-- --- 5. RLS: classroom_assignments ---
DROP POLICY IF EXISTS "Teachers and admins manage classroom assignments" ON public.classroom_assignments;
CREATE POLICY "Teachers and admins manage classroom assignments"
  ON public.classroom_assignments FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

DROP POLICY IF EXISTS "Students view published classroom assignments" ON public.classroom_assignments;
CREATE POLICY "Students view published classroom assignments"
  ON public.classroom_assignments FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND is_published = true
    AND public.is_student_enrolled(classroom_id)
  );

-- --- 6. RLS: classroom_assignment_submissions ---
DROP POLICY IF EXISTS "Teachers and admins manage classroom assignment submissions" ON public.classroom_assignment_submissions;
CREATE POLICY "Teachers and admins manage classroom assignment submissions"
  ON public.classroom_assignment_submissions FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

DROP POLICY IF EXISTS "Students view own assignment submissions" ON public.classroom_assignment_submissions;
CREATE POLICY "Students view own assignment submissions"
  ON public.classroom_assignment_submissions FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
    AND public.is_student_enrolled(classroom_id)
  );

DROP POLICY IF EXISTS "Students insert own assignment submissions" ON public.classroom_assignment_submissions;
CREATE POLICY "Students insert own assignment submissions"
  ON public.classroom_assignment_submissions FOR INSERT
  WITH CHECK (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
    AND public.is_student_enrolled(classroom_id)
    AND public.is_published_classroom_assignment(assignment_id, classroom_id)
  );

DROP POLICY IF EXISTS "Students update own assignment submissions" ON public.classroom_assignment_submissions;
CREATE POLICY "Students update own assignment submissions"
  ON public.classroom_assignment_submissions FOR UPDATE
  USING (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
    AND public.is_student_enrolled(classroom_id)
  )
  WITH CHECK (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
    AND public.is_student_enrolled(classroom_id)
  );

-- --- 7. RLS: classroom_student_scores ---
DROP POLICY IF EXISTS "Teachers and admins manage classroom student scores" ON public.classroom_student_scores;
CREATE POLICY "Teachers and admins manage classroom student scores"
  ON public.classroom_student_scores FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

DROP POLICY IF EXISTS "Students view own classroom scores" ON public.classroom_student_scores;
CREATE POLICY "Students view own classroom scores"
  ON public.classroom_student_scores FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
    AND public.is_student_enrolled(classroom_id)
  );

-- --- 8. RLS: classroom_student_grade_overrides ---
DROP POLICY IF EXISTS "Teachers and admins manage classroom grade overrides" ON public.classroom_student_grade_overrides;
CREATE POLICY "Teachers and admins manage classroom grade overrides"
  ON public.classroom_student_grade_overrides FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

DROP POLICY IF EXISTS "Students view own grade overrides" ON public.classroom_student_grade_overrides;
CREATE POLICY "Students view own grade overrides"
  ON public.classroom_student_grade_overrides FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
    AND public.is_student_enrolled(classroom_id)
  );

-- Ensure authenticated role has table privileges and PostgREST reloads schema cache
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_attendance_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_attendance_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_grade_configs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_grade_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_assignment_submissions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_student_scores TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_student_grade_overrides TO authenticated;
NOTIFY pgrst, 'reload schema';
