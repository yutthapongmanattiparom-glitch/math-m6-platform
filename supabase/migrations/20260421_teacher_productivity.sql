-- ============================================================================
-- Migration: Teacher Productivity Tools (Image Annotations)
-- Target table: public.submission_answers
-- Safe to run multiple times (idempotent)
-- ============================================================================

-- 1. Add normalized vector annotation column for teacher red-pen feedback
ALTER TABLE public.submission_answers
  ADD COLUMN IF NOT EXISTS annotation_json JSONB;

-- 2. Extend anti-tampering trigger so students cannot modify teacher annotations
CREATE OR REPLACE FUNCTION public.prevent_student_score_tampering()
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
