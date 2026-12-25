-- ============================================================================
-- Migration: Gamification Point Settings (Admin-configurable attendance points)
-- Date: 2026-05-02
-- Table:
--   - public.gamification_point_settings (singleton row id = 'default')
-- Safe to run multiple times (idempotent).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.gamification_point_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  present_points INT NOT NULL DEFAULT 5 CHECK (present_points >= 0),
  late_points INT NOT NULL DEFAULT 2 CHECK (late_points >= 0),
  excused_points INT NOT NULL DEFAULT 0 CHECK (excused_points >= 0),
  absent_points INT NOT NULL DEFAULT 0 CHECK (absent_points >= 0),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_gamification_point_settings_updated
  ON public.gamification_point_settings;
CREATE TRIGGER trg_gamification_point_settings_updated
  BEFORE UPDATE ON public.gamification_point_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

INSERT INTO public.gamification_point_settings (
  id,
  present_points,
  late_points,
  excused_points,
  absent_points
)
VALUES ('default', 5, 2, 0, 0)
ON CONFLICT (id) DO NOTHING;

-- Enable Row-Level Security
ALTER TABLE public.gamification_point_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users view point settings"
  ON public.gamification_point_settings;
CREATE POLICY "Authenticated users view point settings"
  ON public.gamification_point_settings FOR SELECT
  USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Admins manage point settings"
  ON public.gamification_point_settings;
CREATE POLICY "Admins manage point settings"
  ON public.gamification_point_settings FOR ALL
  USING (public.auth_user_role() = 'admin')
  WITH CHECK (public.auth_user_role() = 'admin');

GRANT SELECT, INSERT, UPDATE, DELETE ON public.gamification_point_settings TO authenticated;
NOTIFY pgrst, 'reload schema';
