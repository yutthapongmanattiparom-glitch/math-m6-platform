-- ============================================================================
-- Migration: About Page & Department CMS (/about and /admin/about)
-- Date: 2026-04-26
-- Tables:
--   1. public.about_page_settings
--   2. public.about_teacher_profiles
--   3. public.about_faqs
-- Uses SECURITY DEFINER helper public.is_admin_user() to prevent RLS recursion.
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 0. SECURITY DEFINER helper: check whether current authenticated user is admin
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

-- 1. About Page Settings (Single row keyed by 'default')
CREATE TABLE IF NOT EXISTS public.about_page_settings (
  key TEXT PRIMARY KEY DEFAULT 'default' CHECK (key = 'default'),
  department_name TEXT NOT NULL,
  school_name TEXT NOT NULL,
  hero_title TEXT NOT NULL,
  hero_description TEXT NOT NULL,
  mission_text TEXT NOT NULL,
  grading_overview_text TEXT NOT NULL,
  office_location TEXT,
  office_hours TEXT,
  phone TEXT,
  email TEXT,
  website_url TEXT,
  facebook_url TEXT,
  line_id_or_url TEXT,
  google_maps_url TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_about_page_settings_updated ON public.about_page_settings;
CREATE TRIGGER trg_about_page_settings_updated
  BEFORE UPDATE ON public.about_page_settings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. Teacher Profiles Directory (ทำเนียบครูผู้สอน)
CREATE TABLE IF NOT EXISTS public.about_teacher_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  position_title TEXT,
  education_expertise TEXT,
  subjects_taught TEXT,
  office_room TEXT,
  office_hours TEXT,
  contact_email TEXT,
  contact_line TEXT,
  bio TEXT,
  avatar_file_id TEXT,
  avatar_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_about_teachers_visible_order
  ON public.about_teacher_profiles (is_visible, display_order ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_about_teachers_avatar_file_id
  ON public.about_teacher_profiles (avatar_file_id)
  WHERE avatar_file_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_about_teacher_profiles_updated ON public.about_teacher_profiles;
CREATE TRIGGER trg_about_teacher_profiles_updated
  BEFORE UPDATE ON public.about_teacher_profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Frequently Asked Questions (คำถามที่พบบ่อย)
CREATE TABLE IF NOT EXISTS public.about_faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_about_faqs_visible_order
  ON public.about_faqs (is_visible, display_order ASC, created_at ASC);

DROP TRIGGER IF EXISTS trg_about_faqs_updated ON public.about_faqs;
CREATE TRIGGER trg_about_faqs_updated
  BEFORE UPDATE ON public.about_faqs
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- Row Level Security (RLS) & Privileges
-- ============================================================================

ALTER TABLE public.about_page_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.about_teacher_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.about_faqs ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.about_page_settings TO anon, authenticated;
GRANT SELECT ON public.about_teacher_profiles TO anon, authenticated;
GRANT SELECT ON public.about_faqs TO anon, authenticated;

GRANT INSERT, UPDATE, DELETE ON public.about_page_settings TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.about_teacher_profiles TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.about_faqs TO authenticated;

-- about_page_settings policies
DROP POLICY IF EXISTS "Public can read about page settings" ON public.about_page_settings;
CREATE POLICY "Public can read about page settings"
  ON public.about_page_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin can insert about page settings" ON public.about_page_settings;
CREATE POLICY "Admin can insert about page settings"
  ON public.about_page_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can update about page settings" ON public.about_page_settings;
CREATE POLICY "Admin can update about page settings"
  ON public.about_page_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can delete about page settings" ON public.about_page_settings;
CREATE POLICY "Admin can delete about page settings"
  ON public.about_page_settings
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user());

-- about_teacher_profiles policies
DROP POLICY IF EXISTS "Public can read visible teacher profiles and admin reads all" ON public.about_teacher_profiles;
CREATE POLICY "Public can read visible teacher profiles and admin reads all"
  ON public.about_teacher_profiles
  FOR SELECT
  TO anon, authenticated
  USING (is_visible = true OR public.is_admin_user());

DROP POLICY IF EXISTS "Admin can insert teacher profiles" ON public.about_teacher_profiles;
CREATE POLICY "Admin can insert teacher profiles"
  ON public.about_teacher_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can update teacher profiles" ON public.about_teacher_profiles;
CREATE POLICY "Admin can update teacher profiles"
  ON public.about_teacher_profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can delete teacher profiles" ON public.about_teacher_profiles;
CREATE POLICY "Admin can delete teacher profiles"
  ON public.about_teacher_profiles
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user());

-- about_faqs policies
DROP POLICY IF EXISTS "Public can read visible faqs and admin reads all" ON public.about_faqs;
CREATE POLICY "Public can read visible faqs and admin reads all"
  ON public.about_faqs
  FOR SELECT
  TO anon, authenticated
  USING (is_visible = true OR public.is_admin_user());

DROP POLICY IF EXISTS "Admin can insert faqs" ON public.about_faqs;
CREATE POLICY "Admin can insert faqs"
  ON public.about_faqs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can update faqs" ON public.about_faqs;
CREATE POLICY "Admin can update faqs"
  ON public.about_faqs
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can delete faqs" ON public.about_faqs;
CREATE POLICY "Admin can delete faqs"
  ON public.about_faqs
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user());

-- ============================================================================
-- Seed Data (Idempotent)
-- ============================================================================

INSERT INTO public.about_page_settings (
  key,
  department_name,
  school_name,
  hero_title,
  hero_description,
  mission_text,
  grading_overview_text,
  office_location,
  office_hours,
  phone,
  email,
  website_url,
  facebook_url,
  line_id_or_url,
  google_maps_url
)
VALUES (
  'default',
  'กลุ่มสาระการเรียนรู้คณิตศาสตร์',
  'โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี',
  'เกี่ยวกับกลุ่มสาระการเรียนรู้คณิตศาสตร์ ระดับชั้นมัธยมศึกษาปีที่ 6',
  'แพลตฟอร์มการเรียนรู้คณิตศาสตร์ ม.6 ที่ออกแบบเพื่อสนับสนุนการสอนหน้าชั้นเรียน การทบทวนบทเรียน การส่งงาน การประเมินผลรายบุคคล และการเตรียมความพร้อมสู่สนามสอบระดับชาติ A-Level อย่างเป็นระบบ',
  'มุ่งพัฒนาผู้เรียนระดับชั้นมัธยมศึกษาปีที่ 6 ให้มีทักษะการคิดวิเคราะห์ การให้เหตุผลทางคณิตศาสตร์ และความพร้อมด้านวิชาการควบคู่กับการใช้เทคโนโลยีการเรียนรู้ที่โปร่งใส ตรวจสอบเวลาเรียนและผลการเรียนได้ตลอดภาคเรียน',
  'โครงสร้างการวัดและประเมินผลมาตรฐานของกลุ่มสาระการเรียนรู้คณิตศาสตร์ ม.6 แบ่งสัดส่วนคะแนนรวม $100$ คะแนน เป็น $30 : 20 : 20 : 30$ ได้แก่ คะแนนเก็บก่อนสอบกลางภาค $30$ คะแนน, สอบกลางภาค $20$ คะแนน, คะแนนเก็บหลังสอบกลางภาค $20$ คะแนน และสอบปลายภาค $30$ คะแนน โดยตัดเกรด 8 ระดับ ($4, 3.5, 3, 2.5, 2, 1.5, 1, 0$) และต้องมีเวลาเรียนไม่น้อยกว่า $80\%$ ของเวลาเรียนทั้งหมด',
  'ห้องพักครูกลุ่มสาระการเรียนรู้คณิตศาสตร์ โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี',
  'วันจันทร์ – วันศุกร์ เวลา 08.00 – 16.30 น. (ยกเว้นวันหยุดราชการ)',
  '',
  '',
  'https://www.sk-thonburi.ac.th',
  '',
  '',
  'https://maps.google.com/?q=โรงเรียนสวนกุหลาบวิทยาลัย+ธนบุรี'
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.about_faqs (question, answer, display_order, is_visible)
SELECT v.question, v.answer, v.display_order, true
FROM (
  VALUES
    (
      'เกณฑ์เวลาเรียนขั้นต่ำ 80% และสถานะ มส. คิดอย่างไร?',
      'นักเรียนต้องมีเวลาเข้าเรียนไม่น้อยกว่า $80\%$ ของจำนวนคาบเรียนทั้งหมดในภาคเรียนนั้น จึงจะมีสิทธิ์เข้าสอบปลายภาค หากเวลาเรียนต่ำกว่า $80\%$ ระบบจะแจ้งเตือนความเสี่ยง **มส.** และนักเรียนต้องติดต่อครูประจำวิชาเพื่อจัดกิจกรรมซ่อมเสริมเวลาเรียนตามระเบียบของโรงเรียน',
      1
    ),
    (
      'หากส่งงานไม่ทันหรือครูส่งงานกลับให้แก้ไข (ส่งงานซ่อม) ต้องทำอย่างไร?',
      'นักเรียนสามารถเข้าไปที่เมนู **ห้องเรียน → แท็บงานและการส่งงาน** เพื่อตรวจสอบรายการงานที่ค้างส่งหรือถูกส่งกลับแก้ไข จากนั้นอัปโหลดไฟล์งานหรือส่งคำตอบซ่อมได้ทันที เมื่อครูตรวจเรียบร้อยแล้ว คะแนนจะอัปเดตเข้าสมุดคะแนนโดยอัตโนมัติพร้อมบันทึกประวัติการซ่อม',
      2
    ),
    (
      'โครงสร้างคะแนน 30-20-20-30 และเกณฑ์การตัดเกรดเป็นอย่างไร?',
      'คะแนนเต็มรวม $100$ คะแนน แบ่งเป็น เก็บก่อนกลางภาค $30$ คะแนน, สอบกลางภาค $20$ คะแนน, เก็บหลังกลางภาค $20$ คะแนน และสอบปลายภาค $30$ คะแนน เกณฑ์ผลการเรียนมาตรฐานคือ $80+$ ได้เกรด $4$, $75\text{–}79$ ได้ $3.5$, $70\text{–}74$ ได้ $3$, $65\text{–}69$ ได้ $2.5$, $60\text{–}64$ ได้ $2$, $55\text{–}59$ ได้ $1.5$, $50\text{–}54$ ได้ $1$ และต่ำกว่า $50$ ได้ $0$',
      3
    ),
    (
      'หากลืมรหัสผ่านหรือไม่มีรหัสเข้าห้องเรียนต้องติดต่อใคร?',
      'หากจำรหัสผ่านเข้าสู่ระบบไม่ได้หรือต้องการขอรหัสเข้าร่วมห้องเรียน (Join Code) กรุณาติดต่อครูประจำวิชาคณิตศาสตร์ของห้องเรียนตนเอง หรือเข้ามาติดต่อที่ห้องพักครูกลุ่มสาระการเรียนรู้คณิตศาสตร์ในวันและเวลาราชการ',
      4
    )
) AS v(question, answer, display_order)
WHERE NOT EXISTS (SELECT 1 FROM public.about_faqs);
