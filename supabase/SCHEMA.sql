-- ============================================================================
-- Math M.6 Learning & Assessment Platform — Database Schema & RLS Policies
-- Target: Supabase (PostgreSQL 15+)
-- Covers: MVP Phase 1 + Future-proofed columns/tables for Phase 2 & Phase 3
-- ============================================================================

-- 0. Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Custom Enums
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('admin', 'teacher', 'student');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.math_track AS ENUM ('core', 'additional');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.skill_dimension AS ENUM ('calculation', 'conceptual', 'application');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.question_type AS ENUM ('mcq', 'short', 'subjective');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.assessment_mode AS ENUM ('diagnostic', 'practice', 'exam');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.submission_status AS ENUM ('in_progress', 'submitted', 'ai_graded', 'verified');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================================================
-- 2. Core Tables
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Group 1: Multi-Tenant Schools, Profiles & Classrooms
-- ----------------------------------------------------------------------------
CREATE TABLE public.schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  plan_tier TEXT NOT NULL DEFAULT 'pilot',
  settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE RESTRICT,
  role public.user_role NOT NULL DEFAULT 'student',
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  student_no TEXT,               -- เลขประจำตัวนักเรียน (สำหรับส่งออก ปพ.5)
  grade_level TEXT,              -- ระดับชั้น เช่น ม.6
  room_no TEXT,                  -- ห้องเรียน เช่น 1
  classroom_seat_no INT,         -- เลขที่ในห้อง
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.classrooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,            -- เช่น "ม.6/1 วิทย์-คณิต"
  academic_year INT NOT NULL,    -- เช่น 2569
  semester INT NOT NULL CHECK (semester IN (1, 2)),
  join_code TEXT UNIQUE NOT NULL,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.classroom_enrollments (
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  seat_no INT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'dropped')),
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (classroom_id, student_id)
);

-- ----------------------------------------------------------------------------
-- Group 2: M.6 Curriculum, Micro-skills & Interactive Lessons
-- ----------------------------------------------------------------------------
CREATE TABLE public.topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE, -- NULL = เนื้อหากลางของระบบ
  track public.math_track NOT NULL,
  chapter_order INT NOT NULL,
  title TEXT NOT NULL,
  ipst_code TEXT,                -- รหัสตัวชี้วัด/ผลการเรียนรู้ สสวท.
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dimension public.skill_dimension NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  content_md_latex TEXT NOT NULL DEFAULT '',
  interactive_embed_url TEXT,    -- GeoGebra / Desmos embed URL (legacy single)
  interactive_embeds_json JSONB NOT NULL DEFAULT '[]'::jsonb, -- รองรับหลายกราฟ Desmos/GeoGebra
  video_url TEXT,
  presentation_slides_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  order_index INT NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Group 3: Question Bank (Separated Answer Keys for Zero-Leak Security)
-- ----------------------------------------------------------------------------
CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE, -- NULL = คลังข้อสอบกลาง
  topic_id UUID NOT NULL REFERENCES public.topics(id) ON DELETE RESTRICT,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  type public.question_type NOT NULL,
  prompt_latex TEXT NOT NULL,
  choices_json JSONB,            -- สำหรับ mcq: [{"id":"a","latex":"..."}, ...] (ห้ามเก็บ is_correct ที่นี่!)
  rubric_json JSONB,             -- สำหรับ subjective: โครงสร้างเกณฑ์คะแนน (แสดงเฉพาะโครงหรือเก็บไว้ให้ครู)
  difficulty_level INT NOT NULL DEFAULT 2 CHECK (difficulty_level BETWEEN 1 AND 5),
  is_practice_eligible BOOLEAN NOT NULL DEFAULT false, -- เปิดอนุญาตให้นำไปซ้อมสอบ A-Level ได้
  is_template BOOLEAN NOT NULL DEFAULT false, -- รองรับการสุ่มตัวเลขในระยะที่ 2
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ตารางแยกสำหรับเก็บเฉลยและคำอธิบายโดยเฉพาะ (นักเรียนไม่มีสิทธิ์ SELECT ตารางนี้เด็ดขาด)
CREATE TABLE public.question_answer_keys (
  question_id UUID PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  answer_key_json JSONB NOT NULL,      -- เช่น {"correct_choice_id": "b"} หรือ {"accepted_answers": ["12", "12.0"]}
  solution_latex TEXT,                 -- เฉลยละเอียดทีละขั้น
  grading_notes TEXT,                  -- หมายเหตุเฉพาะครูสำหรับตรวจอัตนัย
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.question_skills (
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  weight NUMERIC(4,2) NOT NULL DEFAULT 1.00,
  PRIMARY KEY (question_id, skill_id)
);

CREATE TABLE public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT,
  mode public.assessment_mode NOT NULL DEFAULT 'exam',
  time_limit_min INT,                  -- NULL = ไม่จำกัดเวลา
  open_at TIMESTAMPTZ,
  close_at TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT false,
  results_released BOOLEAN NOT NULL DEFAULT false, -- เปิดให้นักเรียนดูเฉลย/คะแนนได้เมื่อครูอนุมัติ
  shuffle_questions BOOLEAN NOT NULL DEFAULT false,
  shuffle_choices BOOLEAN NOT NULL DEFAULT false,
  track_tab_switches BOOLEAN NOT NULL DEFAULT false,
  config_json JSONB NOT NULL DEFAULT '{"shuffle_questions": false, "shuffle_choices": false}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.assessment_questions (
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  max_score NUMERIC(6,2) NOT NULL DEFAULT 1.00,
  order_index INT NOT NULL DEFAULT 0,
  PRIMARY KEY (assessment_id, question_id)
);

-- ----------------------------------------------------------------------------
-- Group 4: Submissions, Grading & Phase 3 AI Logs
-- ----------------------------------------------------------------------------
CREATE TABLE public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status public.submission_status NOT NULL DEFAULT 'in_progress',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  total_score NUMERIC(7,2),
  max_possible_score NUMERIC(7,2),
  tab_switch_count INT NOT NULL DEFAULT 0,
  tab_switch_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  draft_answers JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, student_id)
);

CREATE TABLE public.submission_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  answer_json JSONB,                   -- {"choice_id": "a"} หรือ {"text_latex": "..."}
  image_keys_json JSONB NOT NULL DEFAULT '[]'::jsonb, -- เก็บ R2 Object Keys (ไม่ใช่ Public URL)
  auto_score NUMERIC(6,2),             -- คะแนนตรวจปรนัยฝั่ง Server
  final_score NUMERIC(6,2),            -- คะแนนสุทธิหลังครูยืนยัน
  rubric_scores_json JSONB,            -- คะแนนแยกตามแต่ละ step ของ Rubric
  teacher_feedback TEXT,
  annotation_json JSONB,               -- พิกัดรอยปากกาตรวจของครู (normalized 0.0-1.0)
  graded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  graded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (submission_id, question_id)
);

-- เตรียมพร้อมสำหรับระบบ AI ตรวจอัตนัยในระยะที่ 3 (นักเรียนไม่มีสิทธิ์อ่านตารางนี้)
CREATE TABLE public.ai_grading_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_answer_id UUID NOT NULL REFERENCES public.submission_answers(id) ON DELETE CASCADE,
  ocr_latex TEXT,
  ai_rubric_json JSONB,
  ai_suggested_score NUMERIC(6,2),
  confidence_score NUMERIC(4,3) CHECK (confidence_score BETWEEN 0 AND 1),
  model_version TEXT,
  teacher_override_diff_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Group 5: Individual Mastery, Mistake Bank & PDPA Audit Logs
-- ----------------------------------------------------------------------------
CREATE TABLE public.student_skill_mastery (
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  mastery_score NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (mastery_score BETWEEN 0 AND 100),
  attempts_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, skill_id)
);

CREATE TABLE public.mistake_bank (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  submission_answer_id UUID REFERENCES public.submission_answers(id) ON DELETE SET NULL,
  error_tag TEXT,                      -- เช่น "sign_error", "wrong_formula", "concept_gap"
  is_resolved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,                -- เช่น "UPDATE_SCORE", "EXPORT_PP5", "RELEASE_RESULTS"
  target_table TEXT NOT NULL,
  target_id UUID,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  topic_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  question_count INT NOT NULL,
  duration_minutes INT,
  time_spent_seconds INT NOT NULL DEFAULT 0,
  score NUMERIC(7,2) NOT NULL DEFAULT 0,
  max_score NUMERIC(7,2) NOT NULL DEFAULT 0,
  details_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.learning_resources (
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

CREATE TABLE public.learning_resource_classrooms (
  resource_id UUID NOT NULL REFERENCES public.learning_resources(id) ON DELETE CASCADE,
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  PRIMARY KEY (resource_id, classroom_id)
);

-- ============================================================================
-- 3. Indexes for Performance
-- ============================================================================
CREATE INDEX idx_profiles_school_role ON public.profiles(school_id, role);
CREATE INDEX idx_classrooms_teacher ON public.classrooms(teacher_id);
CREATE INDEX idx_enrollments_student ON public.classroom_enrollments(student_id);
CREATE INDEX idx_lessons_topic ON public.lessons(topic_id, order_index);
CREATE INDEX idx_questions_topic ON public.questions(topic_id);
CREATE INDEX idx_assessments_classroom ON public.assessments(classroom_id, open_at, close_at);
CREATE INDEX idx_submissions_assessment ON public.submissions(assessment_id, status);
CREATE INDEX idx_submissions_student ON public.submissions(student_id);
CREATE INDEX idx_submission_answers_sub ON public.submission_answers(submission_id);
CREATE INDEX idx_mistake_bank_student ON public.mistake_bank(student_id, is_resolved);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mistake_bank_unresolved
  ON public.mistake_bank (student_id, question_id)
  WHERE is_resolved = false;
CREATE INDEX idx_audit_logs_school_time ON public.audit_logs(school_id, created_at DESC);

-- ============================================================================
-- 4. Utility Triggers & Security Functions
-- ============================================================================

-- อัปเดต updated_at อัตโนมัติ
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_schools_updated BEFORE UPDATE ON public.schools FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_classrooms_updated BEFORE UPDATE ON public.classrooms FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_lessons_updated BEFORE UPDATE ON public.lessons FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_questions_updated BEFORE UPDATE ON public.questions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_question_keys_updated BEFORE UPDATE ON public.question_answer_keys FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_assessments_updated BEFORE UPDATE ON public.assessments FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_submissions_updated BEFORE UPDATE ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_submission_answers_updated BEFORE UPDATE ON public.submission_answers FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
CREATE TRIGGER trg_mistake_bank_updated BEFORE UPDATE ON public.mistake_bank FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Helper Functions สำหรับ RLS (ใช้ SECURITY DEFINER เพื่อป้องกัน Infinite Recursion)
CREATE OR REPLACE FUNCTION public.auth_user_role()
RETURNS public.user_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.auth_school_id()
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT school_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_student_enrolled(p_classroom_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.classroom_enrollments ce
    WHERE ce.classroom_id = p_classroom_id
      AND ce.student_id = auth.uid()
      AND ce.status = 'active'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_school_classroom(p_classroom_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.classrooms c
    WHERE c.id = p_classroom_id
      AND c.school_id = public.auth_school_id()
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.can_manage_classroom(p_classroom_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.user_role;
  v_school_id UUID;
BEGIN
  SELECT role, school_id INTO v_role, v_school_id
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_role IS NULL OR v_school_id IS NULL THEN
    RETURN false;
  END IF;

  IF v_role = 'admin' THEN
    RETURN EXISTS (
      SELECT 1 FROM public.classrooms c
      WHERE c.id = p_classroom_id
        AND c.school_id = v_school_id
    );
  END IF;

  IF v_role = 'teacher' THEN
    RETURN EXISTS (
      SELECT 1 FROM public.classrooms c
      WHERE c.id = p_classroom_id
        AND c.school_id = v_school_id
        AND c.teacher_id = auth.uid()
    );
  END IF;

  RETURN false;
END;
$$;

-- Trigger ป้องกันนักเรียนยิง API แอบแก้ไขคะแนนหรือคอมเมนต์ครูด้วยตนเอง
CREATE OR REPLACE FUNCTION public.prevent_student_score_tampering()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.user_role;
BEGIN
  -- อนุญาตการแก้ไขจาก Service Role (auth.uid() IS NULL) และครู/แอดมิน
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();

  IF v_role = 'student' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.auto_score IS NOT NULL OR NEW.final_score IS NOT NULL
         OR NEW.rubric_scores_json IS NOT NULL OR NEW.teacher_feedback IS NOT NULL
         OR NEW.annotation_json IS NOT NULL
         OR NEW.graded_by IS NOT NULL OR NEW.graded_at IS NOT NULL THEN
        RAISE EXCEPTION 'Students cannot set grading fields';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.auto_score IS DISTINCT FROM OLD.auto_score
         OR NEW.final_score IS DISTINCT FROM OLD.final_score
         OR NEW.rubric_scores_json IS DISTINCT FROM OLD.rubric_scores_json
         OR NEW.teacher_feedback IS DISTINCT FROM OLD.teacher_feedback
         OR NEW.annotation_json IS DISTINCT FROM OLD.annotation_json
         OR NEW.graded_by IS DISTINCT FROM OLD.graded_by
         OR NEW.graded_at IS DISTINCT FROM OLD.graded_at THEN
        RAISE EXCEPTION 'Students cannot modify grading fields';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_prevent_student_score_tampering
  BEFORE INSERT OR UPDATE ON public.submission_answers
  FOR EACH ROW EXECUTE FUNCTION public.prevent_student_score_tampering();

-- Trigger ป้องกันนักเรียนแก้ total_score หรือสถานะ verified บนตาราง submissions
CREATE OR REPLACE FUNCTION public.prevent_student_submission_tampering()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_role public.user_role;
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();

  IF v_role = 'student' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.status <> 'in_progress' OR NEW.total_score IS NOT NULL OR NEW.max_possible_score IS NOT NULL THEN
        RAISE EXCEPTION 'Invalid initial submission state for student';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      IF NEW.total_score IS DISTINCT FROM OLD.total_score
         OR NEW.max_possible_score IS DISTINCT FROM OLD.max_possible_score
         OR NEW.status IN ('ai_graded', 'verified') THEN
        RAISE EXCEPTION 'Students cannot modify scores or verified status';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_prevent_student_submission_tampering
  BEFORE INSERT OR UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_student_submission_tampering();

-- RPC สำหรับให้นักเรียนเข้าร่วมห้องเรียนด้วย join_code อย่างปลอดภัย
CREATE OR REPLACE FUNCTION public.join_classroom_by_code(p_join_code TEXT)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_classroom_id UUID;
  v_school_id UUID;
  v_role public.user_role;
BEGIN
  SELECT role, school_id INTO v_role, v_school_id
  FROM public.profiles WHERE id = auth.uid();

  IF v_role <> 'student' THEN
    RAISE EXCEPTION 'Only students can join classrooms with a code';
  END IF;

  SELECT id INTO v_classroom_id
  FROM public.classrooms
  WHERE join_code = UPPER(TRIM(p_join_code))
    AND school_id = v_school_id
    AND is_archived = false;

  IF v_classroom_id IS NULL THEN
    RAISE EXCEPTION 'Invalid classroom code';
  END IF;

  INSERT INTO public.classroom_enrollments (classroom_id, student_id, status)
  VALUES (v_classroom_id, auth.uid(), 'active')
  ON CONFLICT (classroom_id, student_id)
  DO UPDATE SET status = 'active';

  RETURN v_classroom_id;
END;
$$;

-- ============================================================================
-- 5. Enable Row-Level Security (RLS) on ALL Tables
-- ============================================================================
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submission_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_grading_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skill_mastery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistake_bank ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 6. RLS Policies
-- ============================================================================

-- --- schools ---
CREATE POLICY "Users view own school"
  ON public.schools FOR SELECT
  USING (id = public.auth_school_id());

-- --- profiles ---
CREATE POLICY "Users view own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "Teachers and admins view school profiles"
  ON public.profiles FOR SELECT
  USING (
    school_id = public.auth_school_id()
    AND public.auth_user_role() IN ('teacher', 'admin')
  );

CREATE POLICY "Users update own basic profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = public.auth_user_role() AND school_id = public.auth_school_id());

-- --- classrooms ---
CREATE POLICY "Teachers view own classrooms and admins view school classrooms"
  ON public.classrooms FOR SELECT
  USING (public.can_manage_classroom(id));

CREATE POLICY "Teachers create own classrooms and admins create school classrooms"
  ON public.classrooms FOR INSERT
  WITH CHECK (
    school_id = public.auth_school_id()
    AND (
      public.auth_user_role() = 'admin'
      OR (public.auth_user_role() = 'teacher' AND teacher_id = auth.uid())
    )
  );

CREATE POLICY "Teachers update own classrooms and admins update school classrooms"
  ON public.classrooms FOR UPDATE
  USING (public.can_manage_classroom(id))
  WITH CHECK (
    school_id = public.auth_school_id()
    AND (
      public.auth_user_role() = 'admin'
      OR (public.auth_user_role() = 'teacher' AND teacher_id = auth.uid())
    )
  );

CREATE POLICY "Admins delete any school classroom and teachers delete own"
  ON public.classrooms FOR DELETE
  USING (public.can_manage_classroom(id));

CREATE POLICY "Students view enrolled classrooms"
  ON public.classrooms FOR SELECT
  USING (public.is_student_enrolled(id));

-- --- classroom_enrollments ---
CREATE POLICY "Teachers manage enrollments in own classrooms"
  ON public.classroom_enrollments FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

CREATE POLICY "Students view own enrollments"
  ON public.classroom_enrollments FOR SELECT
  USING (student_id = auth.uid());

-- --- topics, skills, lessons ---
CREATE POLICY "School users view global and own school topics"
  ON public.topics FOR SELECT
  USING (school_id IS NULL OR school_id = public.auth_school_id());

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

CREATE POLICY "Authenticated users view skills"
  ON public.skills FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.topics t
      WHERE t.id = skills.topic_id
        AND (t.school_id IS NULL OR t.school_id = public.auth_school_id())
    )
  );

CREATE POLICY "Teachers manage school skills"
  ON public.skills FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.topics t
      WHERE t.id = skills.topic_id AND t.school_id = public.auth_school_id()
    )
  );

CREATE POLICY "Teachers manage lessons"
  ON public.lessons FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.topics t
      WHERE t.id = lessons.topic_id
        AND (t.school_id IS NULL OR t.school_id = public.auth_school_id())
    )
  );

CREATE POLICY "Students view published lessons"
  ON public.lessons FOR SELECT
  USING (
    is_published = true
    AND EXISTS (
      SELECT 1 FROM public.topics t
      WHERE t.id = lessons.topic_id
        AND (t.school_id IS NULL OR t.school_id = public.auth_school_id())
    )
  );

-- --- questions (STRICT: นักเรียนดูได้เฉพาะข้อที่อยู่ในข้อสอบที่เปิดแล้วของห้องตัวเอง) ---
CREATE POLICY "Teachers manage global-read and school questions"
  ON public.questions FOR SELECT
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND (school_id IS NULL OR school_id = public.auth_school_id())
  );

CREATE POLICY "Teachers write school questions"
  ON public.questions FOR INSERT
  WITH CHECK (
    public.auth_user_role() IN ('teacher', 'admin')
    AND school_id = public.auth_school_id()
  );

CREATE POLICY "Teachers update and delete school questions"
  ON public.questions FOR UPDATE
  USING (public.auth_user_role() IN ('teacher', 'admin') AND school_id = public.auth_school_id())
  WITH CHECK (public.auth_user_role() IN ('teacher', 'admin') AND school_id = public.auth_school_id());

CREATE POLICY "Teachers delete school questions"
  ON public.questions FOR DELETE
  USING (public.auth_user_role() IN ('teacher', 'admin') AND school_id = public.auth_school_id());

CREATE POLICY "Students view questions only in active or submitted assessments"
  ON public.questions FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND EXISTS (
      SELECT 1
      FROM public.assessment_questions aq
      JOIN public.assessments a ON a.id = aq.assessment_id
      JOIN public.classroom_enrollments ce ON ce.classroom_id = a.classroom_id
      WHERE aq.question_id = questions.id
        AND ce.student_id = auth.uid()
        AND ce.status = 'active'
        AND a.is_published = true
        AND (a.open_at IS NULL OR a.open_at <= now())
    )
  );

-- --- question_answer_keys (ZERO STUDENT ACCESS DURING EXAM) ---
-- นักเรียนไม่มีสิทธิ์ SELECT ตารางนี้เลยระหว่างสอบ (หากครูปล่อยเฉลย ให้ดึงผ่าน Server Route หลังตรวจสอบ results_released = true)
CREATE POLICY "Only teachers and admins access answer keys"
  ON public.question_answer_keys FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_answer_keys.question_id
        AND (q.school_id IS NULL OR q.school_id = public.auth_school_id())
    )
  )
  WITH CHECK (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_answer_keys.question_id
        AND q.school_id = public.auth_school_id()
    )
  );

-- --- question_skills ---
CREATE POLICY "School users view question_skills"
  ON public.question_skills FOR SELECT
  USING (true);

CREATE POLICY "Teachers manage question_skills"
  ON public.question_skills FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_skills.question_id AND q.school_id = public.auth_school_id()
    )
  );

-- --- assessments & assessment_questions ---
CREATE POLICY "Teachers manage classroom assessments"
  ON public.assessments FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.classrooms c
      WHERE c.id = assessments.classroom_id AND c.school_id = public.auth_school_id()
    )
  );

CREATE POLICY "Students view published assessments of enrolled classrooms"
  ON public.assessments FOR SELECT
  USING (
    is_published = true
    AND EXISTS (
      SELECT 1 FROM public.classroom_enrollments ce
      WHERE ce.classroom_id = assessments.classroom_id
        AND ce.student_id = auth.uid()
        AND ce.status = 'active'
    )
  );

CREATE POLICY "Teachers manage assessment_questions"
  ON public.assessment_questions FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.assessments a
      JOIN public.classrooms c ON c.id = a.classroom_id
      WHERE a.id = assessment_questions.assessment_id
        AND c.school_id = public.auth_school_id()
    )
  );

CREATE POLICY "Students view assessment_questions when open"
  ON public.assessment_questions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.assessments a
      JOIN public.classroom_enrollments ce ON ce.classroom_id = a.classroom_id
      WHERE a.id = assessment_questions.assessment_id
        AND ce.student_id = auth.uid()
        AND ce.status = 'active'
        AND a.is_published = true
        AND (a.open_at IS NULL OR a.open_at <= now())
    )
  );

-- --- submissions ---
CREATE POLICY "Students view and create own submissions"
  ON public.submissions FOR SELECT
  USING (student_id = auth.uid());

CREATE POLICY "Students start submission for open assessment"
  ON public.submissions FOR INSERT
  WITH CHECK (
    student_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.assessments a
      JOIN public.classroom_enrollments ce ON ce.classroom_id = a.classroom_id
      WHERE a.id = submissions.assessment_id
        AND ce.student_id = auth.uid()
        AND ce.status = 'active'
        AND a.is_published = true
        AND (a.open_at IS NULL OR a.open_at <= now())
        AND (a.close_at IS NULL OR a.close_at >= now())
    )
  );

CREATE POLICY "Students update own in-progress submission"
  ON public.submissions FOR UPDATE
  USING (student_id = auth.uid() AND status = 'in_progress')
  WITH CHECK (student_id = auth.uid() AND status IN ('in_progress', 'submitted'));

CREATE POLICY "Teachers view and grade classroom submissions"
  ON public.submissions FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.assessments a
      JOIN public.classrooms c ON c.id = a.classroom_id
      WHERE a.id = submissions.assessment_id
        AND c.school_id = public.auth_school_id()
    )
  );

-- --- submission_answers ---
CREATE POLICY "Students view own submission answers"
  ON public.submission_answers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.submissions s
      WHERE s.id = submission_answers.submission_id AND s.student_id = auth.uid()
    )
  );

CREATE POLICY "Students write answers while submission is in_progress"
  ON public.submission_answers FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.assessments a ON a.id = s.assessment_id
      WHERE s.id = submission_answers.submission_id
        AND s.student_id = auth.uid()
        AND s.status = 'in_progress'
        AND (a.close_at IS NULL OR a.close_at + INTERVAL '30 seconds' >= now())
    )
  );

CREATE POLICY "Students update answers while submission is in_progress"
  ON public.submission_answers FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.assessments a ON a.id = s.assessment_id
      WHERE s.id = submission_answers.submission_id
        AND s.student_id = auth.uid()
        AND s.status = 'in_progress'
        AND (a.close_at IS NULL OR a.close_at + INTERVAL '30 seconds' >= now())
    )
  );

CREATE POLICY "Teachers grade classroom submission answers"
  ON public.submission_answers FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.assessments a ON a.id = s.assessment_id
      JOIN public.classrooms c ON c.id = a.classroom_id
      WHERE s.id = submission_answers.submission_id
        AND c.school_id = public.auth_school_id()
    )
  );

-- --- ai_grading_logs (เฉพาะครูและแอดมิน) ---
CREATE POLICY "Teachers view and manage ai grading logs"
  ON public.ai_grading_logs FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.submission_answers sa
      JOIN public.submissions s ON s.id = sa.submission_id
      JOIN public.assessments a ON a.id = s.assessment_id
      JOIN public.classrooms c ON c.id = a.classroom_id
      WHERE sa.id = ai_grading_logs.submission_answer_id
        AND c.school_id = public.auth_school_id()
    )
  );

-- --- student_skill_mastery & mistake_bank ---
CREATE POLICY "Students view own mastery"
  ON public.student_skill_mastery FOR SELECT
  USING (student_id = auth.uid());

CREATE POLICY "Teachers view school students mastery"
  ON public.student_skill_mastery FOR SELECT
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = student_skill_mastery.student_id AND p.school_id = public.auth_school_id()
    )
  );

CREATE POLICY "Students manage own mistake bank status"
  ON public.mistake_bank FOR SELECT
  USING (student_id = auth.uid());

CREATE POLICY "Students mark own mistakes resolved"
  ON public.mistake_bank FOR UPDATE
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Teachers view school students mistake bank"
  ON public.mistake_bank FOR SELECT
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = mistake_bank.student_id AND p.school_id = public.auth_school_id()
    )
  );

-- --- audit_logs (อ่านได้เฉพาะแอดมินและครูเจ้าของโรงเรียน, เขียนผ่าน Server เท่านั้น) ---
CREATE POLICY "Admins and teachers view own school audit logs"
  ON public.audit_logs FOR SELECT
  USING (
    school_id = public.auth_school_id()
    AND public.auth_user_role() IN ('admin', 'teacher')
  );

-- --- learning_resources & learning_resource_classrooms (SECURITY DEFINER helpers to prevent RLS recursion) ---
CREATE TRIGGER trg_learning_resources_updated
  BEFORE UPDATE ON public.learning_resources
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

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

CREATE POLICY "Teachers view learning resource classrooms"
  ON public.learning_resource_classrooms FOR SELECT
  USING (
    public.auth_user_role() = 'teacher'
    AND public.can_manage_classroom(classroom_id)
  );

CREATE POLICY "Students view own classroom learning resource mappings"
  ON public.learning_resource_classrooms FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND public.is_student_enrolled(classroom_id)
  );

-- ----------------------------------------------------------------------------
-- Group 9: Gamified Student Profile, Attendance Records & Point Shop
-- (Full idempotent migration in supabase/migrations/20260501_gamified_student_profile.sql)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id UUID NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attendance_date DATE NOT NULL,
  period_no SMALLINT NOT NULL DEFAULT 1 CHECK (period_no BETWEEN 1 AND 12),
  status TEXT NOT NULL CHECK (status IN ('present', 'late', 'absent', 'leave')),
  note TEXT,
  recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (classroom_id, student_id, attendance_date, period_no)
);

CREATE TABLE IF NOT EXISTS public.point_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  amount INT NOT NULL CHECK (amount <> 0),
  source_type TEXT NOT NULL DEFAULT 'teacher_award'
    CHECK (source_type IN ('attendance', 'teacher_award', 'shop_purchase', 'system_bonus')),
  reason TEXT NOT NULL,
  reference_key TEXT,
  awarded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.shop_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('bg', 'mount', 'outfit', 'hat', 'accessory', 'pet')),
  rarity TEXT NOT NULL DEFAULT 'common' CHECK (rarity IN ('common', 'rare', 'epic')),
  price INT NOT NULL CHECK (price >= 0),
  image_url TEXT NOT NULL,
  front_image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, item_id)
);

CREATE TABLE IF NOT EXISTS public.student_avatars (
  student_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  base_character TEXT NOT NULL DEFAULT 'male' CHECK (base_character IN ('male', 'female')),
  bg_item_id UUID REFERENCES public.shop_items(id) ON DELETE SET NULL,
  mount_item_id UUID REFERENCES public.shop_items(id) ON DELETE SET NULL,
  outfit_item_id UUID REFERENCES public.shop_items(id) ON DELETE SET NULL,
  hat_item_id UUID REFERENCES public.shop_items(id) ON DELETE SET NULL,
  accessory_item_id UUID REFERENCES public.shop_items(id) ON DELETE SET NULL,
  pet_item_id UUID REFERENCES public.shop_items(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW public.student_point_balances
WITH (security_invoker = true) AS
SELECT
  p.id AS student_id,
  COALESCE(SUM(pt.amount), 0)::INT AS balance,
  COALESCE(SUM(CASE WHEN pt.amount > 0 THEN pt.amount ELSE 0 END), 0)::INT AS total_earned,
  COALESCE(SUM(CASE WHEN pt.amount < 0 THEN -pt.amount ELSE 0 END), 0)::INT AS total_spent
FROM public.profiles p
LEFT JOIN public.point_transactions pt ON pt.student_id = p.id
WHERE p.role = 'student'
GROUP BY p.id;

CREATE TABLE IF NOT EXISTS public.gamification_point_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  present_points INT NOT NULL DEFAULT 5 CHECK (present_points >= 0),
  late_points INT NOT NULL DEFAULT 2 CHECK (late_points >= 0),
  excused_points INT NOT NULL DEFAULT 0 CHECK (excused_points >= 0),
  absent_points INT NOT NULL DEFAULT 0 CHECK (absent_points >= 0),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);