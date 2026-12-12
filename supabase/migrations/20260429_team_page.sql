-- ============================================================================
-- Migration: Team & Developers Page CMS (/team and /admin/team)
-- Date: 2026-04-29
-- Table:
--   1. public.team_page_content (Single row keyed by 'default')
-- Uses SECURITY DEFINER helper public.is_admin_user() to prevent RLS recursion.
-- Safe to run multiple times (idempotent).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.team_page_content (
  key TEXT PRIMARY KEY DEFAULT 'default' CHECK (key = 'default'),
  hero_badge TEXT NOT NULL DEFAULT 'TEAM & DEVELOPERS • ภาคเรียนที่ 2 / 2569',
  hero_title TEXT NOT NULL DEFAULT 'คณะผู้จัดทำและพัฒนาแพลตฟอร์ม SKT Math Academic',
  hero_subtitle TEXT NOT NULL DEFAULT 'กลุ่มสาระการเรียนรู้คณิตศาสตร์ โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี',
  video_url TEXT NOT NULL DEFAULT '/videos/skt-team-motion.mp4',
  video_poster_url TEXT DEFAULT '/videos/skt-math-flythrough-poster.png',
  message_title TEXT NOT NULL DEFAULT 'สารจากคณะผู้จัดทำ',
  message_body TEXT NOT NULL DEFAULT '',
  message_signature TEXT NOT NULL DEFAULT 'คณะผู้จัดทำแพลตฟอร์ม SKT Math Academic • โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี',
  concepts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  members_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_team_page_content_updated ON public.team_page_content;
CREATE TRIGGER trg_team_page_content_updated
  BEFORE UPDATE ON public.team_page_content
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- Row Level Security (RLS) & Privileges
-- ============================================================================

ALTER TABLE public.team_page_content ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.team_page_content TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.team_page_content TO authenticated;

DROP POLICY IF EXISTS "Public can read team page content" ON public.team_page_content;
CREATE POLICY "Public can read team page content"
  ON public.team_page_content
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin can insert team page content" ON public.team_page_content;
CREATE POLICY "Admin can insert team page content"
  ON public.team_page_content
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can update team page content" ON public.team_page_content;
CREATE POLICY "Admin can update team page content"
  ON public.team_page_content
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can delete team page content" ON public.team_page_content;
CREATE POLICY "Admin can delete team page content"
  ON public.team_page_content
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user());

-- ============================================================================
-- Seed Data (Idempotent)
-- ============================================================================

INSERT INTO public.team_page_content (
  key,
  hero_badge,
  hero_title,
  hero_subtitle,
  video_url,
  video_poster_url,
  message_title,
  message_body,
  message_signature,
  concepts_json,
  members_json
)
VALUES (
  'default',
  'TEAM & DEVELOPERS • ภาคเรียนที่ 2 / 2569',
  'คณะผู้จัดทำและพัฒนาแพลตฟอร์ม SKT Math Academic',
  'เบื้องหลังการออกแบบ พัฒนาระบบ และขับเคลื่อนการเรียนรู้คณิตศาสตร์ระดับชั้นมัธยมศึกษาปีที่ 6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี',
  '/videos/skt-team-motion.mp4',
  '/videos/skt-math-flythrough-poster.png',
  'สารจากคณะผู้จัดทำ',
  'แพลตฟอร์ม SKT Math Academic เกิดขึ้นจากความตั้งใจของคณะครูและทีมผู้พัฒนากลุ่มสาระการเรียนรู้คณิตศาสตร์ โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี ที่ต้องการยกระดับการเรียนการสอนคณิตศาสตร์ ม.6 ให้มีความชัดเจน โปร่งใส และเข้าถึงได้ทุกที่ทุกเวลา ทั้งการทบทวนบทเรียน การส่งงาน การเช็คชื่อเข้าเรียน สมุดคะแนนมาตรฐาน 30-20-20-30 ไปจนถึงการฝึกซ้อมสอบ A-Level เพื่อให้ผู้เรียนทุกคนเติบโตอย่างมั่นใจในทุกก้าวของการเรียนรู้',
  'คณะผู้จัดทำแพลตฟอร์ม SKT Math Academic — กลุ่มสาระการเรียนรู้คณิตศาสตร์ โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี',
  '[
    {
      "code": "01",
      "title": "การเรียนรู้ที่ชัดเจนและเป็นระบบ",
      "description": "จัดโครงสร้างบทเรียน เอกสารประกอบ และสมการคณิตศาสตร์ด้วย KaTeX ให้อ่านง่าย เป็นลำดับขั้นตอน และพร้อมทบทวนได้ทุกอุปกรณ์"
    },
    {
      "code": "02",
      "title": "วัดผลโปร่งใส ตรวจสอบได้แบบเรียลไทม์",
      "description": "เชื่อมโยงเวลาเรียน การส่งงาน การซ่อมเสริม และสมุดคะแนน 30-20-20-30 เข้าด้วยกัน เพื่อให้นักเรียนและครูติดตามความก้าวหน้าได้ตลอดภาคเรียน"
    },
    {
      "code": "03",
      "title": "ลดภาระงานเอกสาร เพิ่มเวลาดูแลผู้เรียน",
      "description": "ผสานเครื่องมือตรวจข้อสอบ การออกรายงาน ปพ.5 และศูนย์บริหารจัดการงานสอน เพื่อให้ครูมีเวลาดูแลและให้คำปรึกษานักเรียนได้อย่างเต็มที่"
    }
  ]'::jsonb,
  '[
    {
      "id": "advisor-1",
      "name": "หัวหน้ากลุ่มสาระการเรียนรู้คณิตศาสตร์",
      "role": "ที่ปรึกษาโครงการและกำกับดูแลหลักสูตร",
      "category": "advisor",
      "responsibility": "กำหนดนโยบายหลักสูตร ม.6 และเกณฑ์การวัดประเมินผล",
      "avatarUrl": "",
      "order": 1
    },
    {
      "id": "advisor-2",
      "name": "คณะครูผู้สอนคณิตศาสตร์ ม.6",
      "role": "ครูที่ปรึกษาด้านเนื้อหาและคลังข้อสอบ",
      "category": "advisor",
      "responsibility": "ตรวจทานเนื้อหาบทเรียน คลังข้อสอบ A-Level และเกณฑ์ Rubric",
      "avatarUrl": "",
      "order": 2
    },
    {
      "id": "dev-1",
      "name": "ทีมออกแบบและพัฒนาสถาปัตยกรรมระบบ",
      "role": "Full-Stack Developer & System Architect",
      "category": "developer",
      "responsibility": "พัฒนาโครงสร้าง Next.js, Supabase RLS และระบบสมุดคะแนน",
      "avatarUrl": "",
      "order": 3
    },
    {
      "id": "dev-2",
      "name": "ทีมออกแบบประสบการณ์ผู้ใช้และสื่อการสอน",
      "role": "UI/UX Designer & Motion Graphic",
      "category": "developer",
      "responsibility": "ออกแบบระบบ Editorial UI สื่อประกอบการสอน และวิดีโอ Motion Graphic",
      "avatarUrl": "",
      "order": 4
    }
  ]'::jsonb
)
ON CONFLICT (key) DO NOTHING;
