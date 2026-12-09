-- ============================================================================
-- Migration: Teacher Operations Hub (Phases 1 & 2 Full Schema)
-- Date: 2026-04-27
-- Tables:
--   1. public.teacher_timetable_slots
--   2. public.teacher_lesson_pacing_notes
--   3. public.teaching_calendar_events
--   4. public.teacher_board_posts (Phase 2 ready)
--   5. public.teacher_board_comments (Phase 2 ready)
-- Uses SECURITY DEFINER helpers public.is_admin_user() & public.is_teacher_or_admin()
-- to prevent RLS infinite recursion (42P17).
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 0. SECURITY DEFINER Role Helpers
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('teacher', 'admin')
  );
$$;

-- 1. Teacher Timetable Slots (ตารางสอนรายบุคคล รองรับ 30+ คาบ/สัปดาห์)
CREATE TABLE IF NOT EXISTS public.teacher_timetable_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  academic_term TEXT NOT NULL,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 5),
  period_no SMALLINT NOT NULL CHECK (period_no BETWEEN 1 AND 10),
  subject_code TEXT,
  subject_name TEXT NOT NULL,
  room_label TEXT,
  building_room TEXT,
  slot_type TEXT NOT NULL DEFAULT 'teaching' CHECK (slot_type IN ('teaching', 'activity', 'duty')),
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  color_tag TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, academic_term, day_of_week, period_no)
);

CREATE INDEX IF NOT EXISTS idx_timetable_term_teacher
  ON public.teacher_timetable_slots (academic_term, teacher_id, day_of_week, period_no);

CREATE INDEX IF NOT EXISTS idx_timetable_term_day_period
  ON public.teacher_timetable_slots (academic_term, day_of_week, period_no);

DROP TRIGGER IF EXISTS trg_timetable_slots_updated ON public.teacher_timetable_slots;
CREATE TRIGGER trg_timetable_slots_updated
  BEFORE UPDATE ON public.teacher_timetable_slots
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. Teacher Lesson Pacing Notes (บันทึกจุดที่สอนค้างไว้รายห้อง)
CREATE TABLE IF NOT EXISTS public.teacher_lesson_pacing_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  room_label TEXT NOT NULL,
  subject_code TEXT,
  academic_term TEXT NOT NULL,
  last_topic_note TEXT NOT NULL,
  next_plan_note TEXT,
  taught_at DATE NOT NULL DEFAULT CURRENT_DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pacing_notes_teacher_term
  ON public.teacher_lesson_pacing_notes (teacher_id, academic_term, taught_at DESC, updated_at DESC);

DROP TRIGGER IF EXISTS trg_pacing_notes_updated ON public.teacher_lesson_pacing_notes;
CREATE TRIGGER trg_pacing_notes_updated
  BEFORE UPDATE ON public.teacher_lesson_pacing_notes
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Teaching Calendar Events (ปฏิทินกิจกรรมและโน้ต + เผยแพร่ประกาศหน้าแรกเฉพาะแอดมิน)
CREATE TABLE IF NOT EXISTS public.teaching_calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('school_event', 'department_event', 'personal_note', 'substitute_sync')),
  start_date DATE NOT NULL,
  end_date DATE,
  start_time TIME,
  end_time TIME,
  is_all_day BOOLEAN NOT NULL DEFAULT true,
  is_pinned_countdown BOOLEAN NOT NULL DEFAULT false,
  publish_to_students BOOLEAN NOT NULL DEFAULT false,
  announcement_badge TEXT,
  related_url TEXT,
  related_post_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_calendar_events_dates
  ON public.teaching_calendar_events (start_date ASC, end_date ASC);

CREATE INDEX IF NOT EXISTS idx_calendar_events_published
  ON public.teaching_calendar_events (publish_to_students, start_date DESC)
  WHERE publish_to_students = true;

CREATE INDEX IF NOT EXISTS idx_calendar_events_countdown
  ON public.teaching_calendar_events (is_pinned_countdown, start_date ASC)
  WHERE is_pinned_countdown = true;

DROP TRIGGER IF EXISTS trg_calendar_events_updated ON public.teaching_calendar_events;
CREATE TRIGGER trg_calendar_events_updated
  BEFORE UPDATE ON public.teaching_calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enforce at DB level that ONLY admin can set/change publish_to_students = true
CREATE OR REPLACE FUNCTION public.enforce_calendar_publish_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.publish_to_students = true AND NOT public.is_admin_user() THEN
      RAISE EXCEPTION 'Only admin users can publish calendar events to students';
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF (NEW.publish_to_students IS DISTINCT FROM OLD.publish_to_students)
       AND NOT public.is_admin_user() THEN
      RAISE EXCEPTION 'Only admin users can change student publication status';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_calendar_publish_admin ON public.teaching_calendar_events;
CREATE TRIGGER trg_enforce_calendar_publish_admin
  BEFORE INSERT OR UPDATE ON public.teaching_calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.enforce_calendar_publish_admin();

-- 4. Teacher Board Posts (เตรียมโครงสร้างไว้สำหรับเฟส 2: ฝากคาบ/แลกคาบ/ส่งต่องาน/สนทนา)
CREATE TABLE IF NOT EXISTS public.teacher_board_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('substitute_request', 'swap_request', 'task_handoff', 'general')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'claimed', 'closed')),
  target_date DATE,
  day_of_week SMALLINT CHECK (day_of_week IS NULL OR day_of_week BETWEEN 1 AND 5),
  period_no SMALLINT CHECK (period_no IS NULL OR period_no BETWEEN 1 AND 10),
  subject_code TEXT,
  room_label TEXT,
  building_room TEXT,
  classroom_id UUID REFERENCES public.classrooms(id) ON DELETE SET NULL,
  lesson_id UUID REFERENCES public.lessons(id) ON DELETE SET NULL,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  claimed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_board_posts_pinned_created
  ON public.teacher_board_posts (is_pinned DESC, created_at DESC);

DROP TRIGGER IF EXISTS trg_board_posts_updated ON public.teacher_board_posts;
CREATE TRIGGER trg_board_posts_updated
  BEFORE UPDATE ON public.teacher_board_posts
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 5. Teacher Board Comments (เตรียมโครงสร้างไว้สำหรับเฟส 2)
CREATE TABLE IF NOT EXISTS public.teacher_board_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.teacher_board_posts(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_board_comments_post
  ON public.teacher_board_comments (post_id, created_at ASC);

DROP TRIGGER IF EXISTS trg_board_comments_updated ON public.teacher_board_comments;
CREATE TRIGGER trg_board_comments_updated
  BEFORE UPDATE ON public.teacher_board_comments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- Row Level Security (RLS) & Privileges
-- ============================================================================

ALTER TABLE public.teacher_timetable_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_lesson_pacing_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teaching_calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_board_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_board_comments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_timetable_slots TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_lesson_pacing_notes TO authenticated;
GRANT SELECT ON public.teaching_calendar_events TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.teaching_calendar_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_board_posts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teacher_board_comments TO authenticated;

-- 1) teacher_timetable_slots policies
DROP POLICY IF EXISTS "Teachers and admins can view all team timetable slots" ON public.teacher_timetable_slots;
CREATE POLICY "Teachers and admins can view all team timetable slots"
  ON public.teacher_timetable_slots
  FOR SELECT
  TO authenticated
  USING (public.is_teacher_or_admin());

DROP POLICY IF EXISTS "Teachers insert own slots and admins insert any" ON public.teacher_timetable_slots;
CREATE POLICY "Teachers insert own slots and admins insert any"
  ON public.teacher_timetable_slots
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  );

DROP POLICY IF EXISTS "Teachers update own slots and admins update any" ON public.teacher_timetable_slots;
CREATE POLICY "Teachers update own slots and admins update any"
  ON public.teacher_timetable_slots
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  );

DROP POLICY IF EXISTS "Teachers delete own slots and admins delete any" ON public.teacher_timetable_slots;
CREATE POLICY "Teachers delete own slots and admins delete any"
  ON public.teacher_timetable_slots
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  );

-- 2) teacher_lesson_pacing_notes policies
DROP POLICY IF EXISTS "Teachers view own pacing notes and admins view all" ON public.teacher_lesson_pacing_notes;
CREATE POLICY "Teachers view own pacing notes and admins view all"
  ON public.teacher_lesson_pacing_notes
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  );

DROP POLICY IF EXISTS "Teachers insert own pacing notes and admins insert any" ON public.teacher_lesson_pacing_notes;
CREATE POLICY "Teachers insert own pacing notes and admins insert any"
  ON public.teacher_lesson_pacing_notes
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  );

DROP POLICY IF EXISTS "Teachers update own pacing notes and admins update any" ON public.teacher_lesson_pacing_notes;
CREATE POLICY "Teachers update own pacing notes and admins update any"
  ON public.teacher_lesson_pacing_notes
  FOR UPDATE
  TO authenticated
  USING (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  );

DROP POLICY IF EXISTS "Teachers delete own pacing notes and admins delete any" ON public.teacher_lesson_pacing_notes;
CREATE POLICY "Teachers delete own pacing notes and admins delete any"
  ON public.teacher_lesson_pacing_notes
  FOR DELETE
  TO authenticated
  USING (
    public.is_admin_user()
    OR (public.is_teacher_or_admin() AND teacher_id = auth.uid())
  );

-- 3) teaching_calendar_events policies
DROP POLICY IF EXISTS "Public can view published student announcements" ON public.teaching_calendar_events;
CREATE POLICY "Public can view published student announcements"
  ON public.teaching_calendar_events
  FOR SELECT
  TO anon, authenticated
  USING (publish_to_students = true);

DROP POLICY IF EXISTS "Teachers and admins view shared and own calendar events" ON public.teaching_calendar_events;
CREATE POLICY "Teachers and admins view shared and own calendar events"
  ON public.teaching_calendar_events
  FOR SELECT
  TO authenticated
  USING (
    public.is_teacher_or_admin()
    AND (
      category IN ('school_event', 'department_event')
      OR created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Teachers and admins create calendar events" ON public.teaching_calendar_events;
CREATE POLICY "Teachers and admins create calendar events"
  ON public.teaching_calendar_events
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_teacher_or_admin()
    AND created_by = auth.uid()
    AND (publish_to_students = false OR public.is_admin_user())
  );

DROP POLICY IF EXISTS "Teachers and admins update shared or own calendar events" ON public.teaching_calendar_events;
CREATE POLICY "Teachers and admins update shared or own calendar events"
  ON public.teaching_calendar_events
  FOR UPDATE
  TO authenticated
  USING (
    public.is_teacher_or_admin()
    AND (
      category IN ('school_event', 'department_event')
      OR created_by = auth.uid()
    )
  )
  WITH CHECK (
    public.is_teacher_or_admin()
    AND (
      category IN ('school_event', 'department_event')
      OR created_by = auth.uid()
    )
    AND (publish_to_students = false OR public.is_admin_user())
  );

DROP POLICY IF EXISTS "Teachers and admins delete shared or own calendar events" ON public.teaching_calendar_events;
CREATE POLICY "Teachers and admins delete shared or own calendar events"
  ON public.teaching_calendar_events
  FOR DELETE
  TO authenticated
  USING (
    public.is_teacher_or_admin()
    AND (
      category IN ('school_event', 'department_event')
      OR created_by = auth.uid()
    )
  );

-- 4) teacher_board_posts policies (Phase 2 ready)
DROP POLICY IF EXISTS "Teachers and admins view board posts" ON public.teacher_board_posts;
CREATE POLICY "Teachers and admins view board posts"
  ON public.teacher_board_posts
  FOR SELECT
  TO authenticated
  USING (public.is_teacher_or_admin());

DROP POLICY IF EXISTS "Teachers and admins create board posts" ON public.teacher_board_posts;
CREATE POLICY "Teachers and admins create board posts"
  ON public.teacher_board_posts
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_teacher_or_admin() AND author_id = auth.uid());

DROP POLICY IF EXISTS "Teachers and admins update board posts" ON public.teacher_board_posts;
CREATE POLICY "Teachers and admins update board posts"
  ON public.teacher_board_posts
  FOR UPDATE
  TO authenticated
  USING (public.is_teacher_or_admin())
  WITH CHECK (public.is_teacher_or_admin());

DROP POLICY IF EXISTS "Authors and admins delete board posts" ON public.teacher_board_posts;
CREATE POLICY "Authors and admins delete board posts"
  ON public.teacher_board_posts
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user() OR (public.is_teacher_or_admin() AND author_id = auth.uid()));

-- 5) teacher_board_comments policies (Phase 2 ready)
DROP POLICY IF EXISTS "Teachers and admins view board comments" ON public.teacher_board_comments;
CREATE POLICY "Teachers and admins view board comments"
  ON public.teacher_board_comments
  FOR SELECT
  TO authenticated
  USING (public.is_teacher_or_admin());

DROP POLICY IF EXISTS "Teachers and admins create board comments" ON public.teacher_board_comments;
CREATE POLICY "Teachers and admins create board comments"
  ON public.teacher_board_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_teacher_or_admin() AND author_id = auth.uid());

DROP POLICY IF EXISTS "Authors and admins update board comments" ON public.teacher_board_comments;
CREATE POLICY "Authors and admins update board comments"
  ON public.teacher_board_comments
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_user() OR (public.is_teacher_or_admin() AND author_id = auth.uid()))
  WITH CHECK (public.is_admin_user() OR (public.is_teacher_or_admin() AND author_id = auth.uid()));

DROP POLICY IF EXISTS "Authors and admins delete board comments" ON public.teacher_board_comments;
CREATE POLICY "Authors and admins delete board comments"
  ON public.teacher_board_comments
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user() OR (public.is_teacher_or_admin() AND author_id = auth.uid()));
