-- ============================================================================
-- Migration: Restrict Teacher Access to Own Classrooms (Admin keeps school-wide)
-- Shared school-wide resources (unchanged): questions, question_answer_keys, lessons, topics, skills
-- Student policies: UNCHANGED
-- Safe to run multiple times (idempotent)
-- ============================================================================

-- 1. Security helper: true ONLY for admin in same school OR teacher who owns the classroom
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

-- 2. classrooms (teacher sees/manages ONLY own classrooms; admin manages all in school)
DROP POLICY IF EXISTS "Teachers and admins manage school classrooms" ON public.classrooms;
DROP POLICY IF EXISTS "Teachers and admins view school classrooms" ON public.classrooms;
DROP POLICY IF EXISTS "Teachers and admins create school classrooms" ON public.classrooms;
DROP POLICY IF EXISTS "Teachers and admins update school classrooms" ON public.classrooms;
DROP POLICY IF EXISTS "Admins delete any school classroom and teachers delete own" ON public.classrooms;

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

-- 3. classroom_enrollments
DROP POLICY IF EXISTS "Teachers manage enrollments in school classrooms" ON public.classroom_enrollments;
DROP POLICY IF EXISTS "Teachers manage enrollments in own classrooms" ON public.classroom_enrollments;

CREATE POLICY "Teachers manage enrollments in own classrooms"
  ON public.classroom_enrollments FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

-- 4. assessments
DROP POLICY IF EXISTS "Teachers manage classroom assessments" ON public.assessments;

CREATE POLICY "Teachers manage classroom assessments"
  ON public.assessments FOR ALL
  USING (public.can_manage_classroom(classroom_id))
  WITH CHECK (public.can_manage_classroom(classroom_id));

-- 5. assessment_questions
DROP POLICY IF EXISTS "Teachers manage assessment_questions" ON public.assessment_questions;

CREATE POLICY "Teachers manage assessment_questions"
  ON public.assessment_questions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.assessments a
      WHERE a.id = assessment_questions.assessment_id
        AND public.can_manage_classroom(a.classroom_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assessments a
      WHERE a.id = assessment_questions.assessment_id
        AND public.can_manage_classroom(a.classroom_id)
    )
  );

-- 6. submissions
DROP POLICY IF EXISTS "Teachers view and grade classroom submissions" ON public.submissions;

CREATE POLICY "Teachers view and grade classroom submissions"
  ON public.submissions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.assessments a
      WHERE a.id = submissions.assessment_id
        AND public.can_manage_classroom(a.classroom_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.assessments a
      WHERE a.id = submissions.assessment_id
        AND public.can_manage_classroom(a.classroom_id)
    )
  );

-- 7. submission_answers (includes final_score, teacher_feedback, annotation_json)
DROP POLICY IF EXISTS "Teachers grade classroom submission answers" ON public.submission_answers;

CREATE POLICY "Teachers grade classroom submission answers"
  ON public.submission_answers FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.assessments a ON a.id = s.assessment_id
      WHERE s.id = submission_answers.submission_id
        AND public.can_manage_classroom(a.classroom_id)
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.submissions s
      JOIN public.assessments a ON a.id = s.assessment_id
      WHERE s.id = submission_answers.submission_id
        AND public.can_manage_classroom(a.classroom_id)
    )
  );

-- 8. ai_grading_logs
DROP POLICY IF EXISTS "Teachers view and manage ai grading logs" ON public.ai_grading_logs;

CREATE POLICY "Teachers view and manage ai grading logs"
  ON public.ai_grading_logs FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.submission_answers sa
      JOIN public.submissions s ON s.id = sa.submission_id
      JOIN public.assessments a ON a.id = s.assessment_id
      WHERE sa.id = ai_grading_logs.submission_answer_id
        AND public.can_manage_classroom(a.classroom_id)
    )
  );

-- 9. practice_sessions (teacher views ONLY students actively enrolled in teacher's own classrooms)
DROP POLICY IF EXISTS "Teachers view school students practice sessions" ON public.practice_sessions;

CREATE POLICY "Teachers view school students practice sessions"
  ON public.practice_sessions FOR SELECT
  USING (
    (
      public.auth_user_role() = 'admin'
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = practice_sessions.student_id
          AND p.school_id = public.auth_school_id()
      )
    )
    OR (
      public.auth_user_role() = 'teacher'
      AND EXISTS (
        SELECT 1 FROM public.classroom_enrollments ce
        WHERE ce.student_id = practice_sessions.student_id
          AND ce.status = 'active'
          AND public.can_manage_classroom(ce.classroom_id)
      )
    )
  );
