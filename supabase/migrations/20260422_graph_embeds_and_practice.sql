-- ============================================================================
-- Migration: Interactive Graph Embeds (Desmos/GeoGebra) & A-Level Practice Mode
-- Safe to run multiple times (idempotent)
-- ============================================================================

-- 1. Add multi-graph interactive embeds JSONB column to lessons
ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS interactive_embeds_json JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. Add A-Level practice eligibility flag to questions (default false to prevent exam leak)
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS is_practice_eligible BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_questions_practice
  ON public.questions (school_id, is_practice_eligible)
  WHERE is_practice_eligible = true;

-- 3. Create practice_sessions table (completely isolated from submissions & PP.5)
CREATE TABLE IF NOT EXISTS public.practice_sessions (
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

CREATE INDEX IF NOT EXISTS idx_practice_sessions_student
  ON public.practice_sessions (student_id, created_at DESC);

ALTER TABLE public.practice_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own practice sessions" ON public.practice_sessions;
CREATE POLICY "Students view own practice sessions"
  ON public.practice_sessions FOR SELECT
  USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Students create own practice sessions" ON public.practice_sessions;
CREATE POLICY "Students create own practice sessions"
  ON public.practice_sessions FOR INSERT
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Teachers view school students practice sessions" ON public.practice_sessions;
CREATE POLICY "Teachers view school students practice sessions"
  ON public.practice_sessions FOR SELECT
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = practice_sessions.student_id
        AND p.school_id = public.auth_school_id()
    )
  );
