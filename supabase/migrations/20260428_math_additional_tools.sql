-- ============================================================================
-- Migration: Math Additional Tools Directory (/tools and /admin/tools)
-- Date: 2026-04-28
-- Table: public.math_additional_tools
-- Uses SECURITY DEFINER helper public.is_admin_user() to prevent RLS recursion.
-- Safe to run multiple times (idempotent).
-- ============================================================================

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

CREATE TABLE IF NOT EXISTS public.math_additional_tools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT,
  category TEXT NOT NULL DEFAULT 'general'
    CHECK (category IN ('graph_geometry', 'calculus_stats', 'practice_game', 'teacher_utility', 'general')),
  status TEXT NOT NULL DEFAULT 'coming_soon'
    CHECK (status IN ('ready', 'beta', 'coming_soon')),
  description TEXT NOT NULL,
  features TEXT[] NOT NULL DEFAULT '{}'::text[],
  tool_url TEXT,
  open_in_new_tab BOOLEAN NOT NULL DEFAULT true,
  icon_name TEXT NOT NULL DEFAULT 'wrench'
    CHECK (icon_name IN ('wrench', 'calculator', 'line-chart', 'sparkles', 'gamepad-2', 'compass', 'layers')),
  expected_release TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_math_additional_tools_visible_order
  ON public.math_additional_tools (is_visible, display_order ASC, created_at ASC);

DROP TRIGGER IF EXISTS trg_math_additional_tools_updated ON public.math_additional_tools;
CREATE TRIGGER trg_math_additional_tools_updated
  BEFORE UPDATE ON public.math_additional_tools
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- Row Level Security (RLS) & Privileges
-- ============================================================================

ALTER TABLE public.math_additional_tools ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.math_additional_tools TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.math_additional_tools TO authenticated;

DROP POLICY IF EXISTS "Public and authenticated read visible tools and admin reads all" ON public.math_additional_tools;
CREATE POLICY "Public and authenticated read visible tools and admin reads all"
  ON public.math_additional_tools
  FOR SELECT
  TO anon, authenticated
  USING (is_visible = true OR public.is_admin_user());

DROP POLICY IF EXISTS "Admin can insert math additional tools" ON public.math_additional_tools;
CREATE POLICY "Admin can insert math additional tools"
  ON public.math_additional_tools
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can update math additional tools" ON public.math_additional_tools;
CREATE POLICY "Admin can update math additional tools"
  ON public.math_additional_tools
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_user())
  WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Admin can delete math additional tools" ON public.math_additional_tools;
CREATE POLICY "Admin can delete math additional tools"
  ON public.math_additional_tools
  FOR DELETE
  TO authenticated
  USING (public.is_admin_user());

-- ============================================================================
-- Seed Data (3 sample Math M.6 tools — idempotent)
-- ============================================================================

INSERT INTO public.math_additional_tools (
  title,
  subtitle,
  category,
  status,
  description,
  features,
  tool_url,
  open_in_new_tab,
  icon_name,
  expected_release,
  display_order,
  is_visible
)
SELECT
  v.title,
  v.subtitle,
  v.category,
  v.status,
  v.description,
  v.features,
  v.tool_url,
  v.open_in_new_tab,
  v.icon_name,
  v.expected_release,
  v.display_order,
  true
FROM (
  VALUES
    (
      'เครื่องมือสร้างกราฟฟังก์ชันและภาคตัดกรวย',
      'พล็อตกราฟสมการพหุนาม ตรีโกณมิติ และภาคตัดกรวยแบบโต้ตอบ',
      'graph_geometry',
      'coming_soon',
      'ช่วยแสดงภาพกราฟฟังก์ชัน $y = f(x)$, เส้นสัมผัสโค้ง และสมการภาคตัดกรวยแบบเรียลไทม์ เพื่อเสริมความเข้าใจทั้งในห้องเรียนและการทบทวนด้วยตนเอง',
      ARRAY[
        'พล็อตกราฟหลายฟังก์ชันพร้อมกันและปรับพารามิเตอร์แบบเลื่อนค่าได้',
        'แสดงจุดตัดแกน จุดยอด จุดสุดขีดสัมพัทธ์ และเส้นกำกับ (Asymptote)',
        'ส่งออกภาพกราฟความละเอียดสูงเพื่อนำไปใช้ประกอบใบงานหรือการนำเสนอ'
      ],
      NULL::text,
      true,
      'line-chart',
      'ภาคเรียนที่ 2/2569',
      1
    ),
    (
      'เครื่องมือจำลองการแจกแจงปกติและค่ามาตรฐาน $z$',
      'คำนวณพื้นที่ใต้โค้งปกติมาตรฐานและเปอร์เซ็นไทล์แบบเห็นภาพ',
      'calculus_stats',
      'coming_soon',
      'เครื่องมือช่วยคำนวณและระบายพื้นที่ใต้โค้งปกติมาตรฐานสำหรับ $Z = \frac{X - \mu}{\sigma}$ พร้อมตารางเทียบค่าความน่าจะเป็น $P(Z \le z)$ สำหรับวิชาสถิติ ม.6',
      ARRAY[
        'คำนวณค่ามาตรฐาน $z$ และแปลงกลับเป็นคะแนนดิบ $X$ อัตโนมัติ',
        'แรเงาพื้นที่ใต้โค้งปกติทั้งแบบหางซ้าย หางขวา และช่วงระหว่างค่าสองค่า',
        'มีโหมดสุ่มโจทย์ฝึกอ่านตาราง $Z$ พร้อมเฉลยวิธีคิดทีละขั้น'
      ],
      NULL::text,
      true,
      'calculator',
      'ภาคเรียนที่ 2/2569',
      2
    ),
    (
      'แฟลชการ์ดทบทวนสูตรแคลคูลัสและลำดับอนุกรม',
      'การ์ดพลิกทบทวนสูตรลิมิต อนุพันธ์ ปริพันธ์ และอนุกรมอนันต์',
      'practice_game',
      'coming_soon',
      'ชุดแฟลชการ์ดอัจฉริยะสำหรับทบทวนสูตรสำคัญคณิตศาสตร์ ม.6 เช่น $\frac{d}{dx}(x^n) = nx^{n-1}$ และ $\sum_{n=1}^{\infty} a_1 r^{n-1}$ ก่อนสอบกลางภาค ปลายภาค และ A-Level',
      ARRAY[
        'แยกหมวดสูตรตามบทเรียน: ลำดับและอนุกรม, แคลคูลัสเบื้องต้น, ตัวแปรสุ่ม',
        'ระบบสลับการ์ดและทำเครื่องหมายสูตรที่ยังจำไม่แม่นเพื่อทบทวนซ้ำ',
        'แสดงสมการคณิตศาสตร์คมชัดผ่าน KaTeX ใช้งานสะดวกทั้งบนมือถือและแท็บเล็ต'
      ],
      NULL::text,
      true,
      'sparkles',
      'ปีการศึกษา 2569',
      3
    )
) AS v(
  title,
  subtitle,
  category,
  status,
  description,
  features,
  tool_url,
  open_in_new_tab,
  icon_name,
  expected_release,
  display_order
)
WHERE NOT EXISTS (SELECT 1 FROM public.math_additional_tools);
