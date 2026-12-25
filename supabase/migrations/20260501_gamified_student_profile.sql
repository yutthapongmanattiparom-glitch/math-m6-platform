-- ============================================================================
-- Migration: Gamified Student Profile & Academic Dashboard
-- Date: 2026-05-01
-- Tables:
--   1. public.attendance_records
--   2. public.point_transactions
--   3. public.shop_items
--   4. public.student_inventory
--   5. public.student_avatars
-- View:
--   - public.student_point_balances
-- RPC Functions (SECURITY DEFINER):
--   - public.purchase_shop_item(p_item_id UUID)
--   - public.update_avatar_base(p_base_character TEXT)
--   - public.equip_avatar_item(p_category TEXT, p_item_id UUID)
-- Safe to run multiple times (idempotent).
-- ============================================================================

-- 1. Attendance Records (บันทึกการเข้าเรียนรายคาบ: present, late, absent, leave)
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

CREATE INDEX IF NOT EXISTS idx_attendance_records_student_date
  ON public.attendance_records (student_id, attendance_date DESC, period_no DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_records_classroom_date
  ON public.attendance_records (classroom_id, attendance_date DESC);

DROP TRIGGER IF EXISTS trg_attendance_records_updated ON public.attendance_records;
CREATE TRIGGER trg_attendance_records_updated
  BEFORE UPDATE ON public.attendance_records
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 2. Point Transactions (สมุดบัญชีแต้มพิเศษแยกจากเกรดจริง)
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

CREATE INDEX IF NOT EXISTS idx_point_transactions_student_created
  ON public.point_transactions (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_point_transactions_classroom
  ON public.point_transactions (classroom_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_point_transactions_student_ref
  ON public.point_transactions (student_id, reference_key)
  WHERE reference_key IS NOT NULL;

-- 3. Shop Items (คลังไอเทมแต่งตัว)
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

CREATE INDEX IF NOT EXISTS idx_shop_items_category_sort
  ON public.shop_items (category, sort_order, price);

-- 4. Student Inventory (คลังไอเทมที่นักเรียนเป็นเจ้าของ)
CREATE TABLE IF NOT EXISTS public.student_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES public.shop_items(id) ON DELETE CASCADE,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_student_inventory_student
  ON public.student_inventory (student_id, purchased_at DESC);

-- 5. Student Avatars (การแต่งตัวปัจจุบันของนักเรียน)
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

DROP TRIGGER IF EXISTS trg_student_avatars_updated ON public.student_avatars;
CREATE TRIGGER trg_student_avatars_updated
  BEFORE UPDATE ON public.student_avatars
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 6. View: student_point_balances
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

-- ============================================================================
-- Enable Row-Level Security (RLS)
-- ============================================================================
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.point_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_avatars ENABLE ROW LEVEL SECURITY;

-- --- RLS: attendance_records ---
DROP POLICY IF EXISTS "Teachers and admins manage attendance records" ON public.attendance_records;
CREATE POLICY "Teachers and admins manage attendance records"
  ON public.attendance_records FOR ALL
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND public.can_manage_classroom(classroom_id)
  )
  WITH CHECK (
    public.auth_user_role() IN ('teacher', 'admin')
    AND public.can_manage_classroom(classroom_id)
  );

DROP POLICY IF EXISTS "Students view own attendance records v2" ON public.attendance_records;
CREATE POLICY "Students view own attendance records v2"
  ON public.attendance_records FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
  );

-- --- RLS: point_transactions ---
DROP POLICY IF EXISTS "Teachers and admins view school point transactions" ON public.point_transactions;
CREATE POLICY "Teachers and admins view school point transactions"
  ON public.point_transactions FOR SELECT
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.profiles sp
      WHERE sp.id = point_transactions.student_id
        AND sp.school_id = public.auth_school_id()
    )
  );

DROP POLICY IF EXISTS "Teachers and admins award points" ON public.point_transactions;
CREATE POLICY "Teachers and admins award points"
  ON public.point_transactions FOR INSERT
  WITH CHECK (
    public.auth_user_role() IN ('teacher', 'admin')
    AND source_type IN ('attendance', 'teacher_award', 'system_bonus')
    AND EXISTS (
      SELECT 1 FROM public.profiles sp
      WHERE sp.id = point_transactions.student_id
        AND sp.role = 'student'
        AND sp.school_id = public.auth_school_id()
    )
  );

DROP POLICY IF EXISTS "Students view own point transactions" ON public.point_transactions;
CREATE POLICY "Students view own point transactions"
  ON public.point_transactions FOR SELECT
  USING (
    public.auth_user_role() = 'student'
    AND student_id = auth.uid()
  );

-- --- RLS: shop_items ---
DROP POLICY IF EXISTS "Authenticated users view active shop items" ON public.shop_items;
CREATE POLICY "Authenticated users view active shop items"
  ON public.shop_items FOR SELECT
  USING (is_active = true OR public.auth_user_role() = 'admin');

DROP POLICY IF EXISTS "Admins manage shop items" ON public.shop_items;
CREATE POLICY "Admins manage shop items"
  ON public.shop_items FOR ALL
  USING (public.auth_user_role() = 'admin')
  WITH CHECK (public.auth_user_role() = 'admin');

-- --- RLS: student_inventory (students purchase ONLY via RPC) ---
DROP POLICY IF EXISTS "Students view own inventory" ON public.student_inventory;
CREATE POLICY "Students view own inventory"
  ON public.student_inventory FOR SELECT
  USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Teachers and admins view school student inventory" ON public.student_inventory;
CREATE POLICY "Teachers and admins view school student inventory"
  ON public.student_inventory FOR SELECT
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.profiles sp
      WHERE sp.id = student_inventory.student_id
        AND sp.school_id = public.auth_school_id()
    )
  );

-- --- RLS: student_avatars (students update ONLY via RPC) ---
DROP POLICY IF EXISTS "Students view own avatar" ON public.student_avatars;
CREATE POLICY "Students view own avatar"
  ON public.student_avatars FOR SELECT
  USING (student_id = auth.uid());

DROP POLICY IF EXISTS "Teachers and admins view school student avatars" ON public.student_avatars;
CREATE POLICY "Teachers and admins view school student avatars"
  ON public.student_avatars FOR SELECT
  USING (
    public.auth_user_role() IN ('teacher', 'admin')
    AND EXISTS (
      SELECT 1 FROM public.profiles sp
      WHERE sp.id = student_avatars.student_id
        AND sp.school_id = public.auth_school_id()
    )
  );

-- ============================================================================
-- RPC Functions (SECURITY DEFINER)
-- ============================================================================

-- 1. purchase_shop_item(p_item_id)
CREATE OR REPLACE FUNCTION public.purchase_shop_item(p_item_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_id UUID := auth.uid();
  v_role public.user_role;
  v_item RECORD;
  v_balance INT;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนดำเนินการ';
  END IF;

  -- Lock profile row to serialize concurrent purchases by the same student
  SELECT role INTO v_role
  FROM public.profiles
  WHERE id = v_student_id
  FOR UPDATE;

  IF v_role IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'เฉพาะบัญชีนักเรียนเท่านั้นที่สามารถแลกไอเทมได้';
  END IF;

  SELECT id, name, category, price, is_active
  INTO v_item
  FROM public.shop_items
  WHERE id = p_item_id;

  IF NOT FOUND OR NOT v_item.is_active THEN
    RAISE EXCEPTION 'ไม่พบไอเทมนี้ในร้านค้า';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.student_inventory
    WHERE student_id = v_student_id AND item_id = p_item_id
  ) THEN
    RAISE EXCEPTION 'คุณมีไอเทม "%" อยู่ในคลังแล้ว', v_item.name;
  END IF;

  SELECT COALESCE(SUM(amount), 0)::INT
  INTO v_balance
  FROM public.point_transactions
  WHERE student_id = v_student_id;

  IF v_balance < v_item.price THEN
    RAISE EXCEPTION 'แต้มพิเศษไม่เพียงพอ (มี % แต้ม ต้องการ % แต้ม)', v_balance, v_item.price;
  END IF;

  IF v_item.price > 0 THEN
    INSERT INTO public.point_transactions (
      student_id,
      amount,
      source_type,
      reason,
      reference_key
    ) VALUES (
      v_student_id,
      -v_item.price,
      'shop_purchase',
      'แลกไอเทม: ' || v_item.name,
      'shop:' || p_item_id::TEXT
    );
  END IF;

  INSERT INTO public.student_inventory (student_id, item_id)
  VALUES (v_student_id, p_item_id);

  RETURN jsonb_build_object(
    'ok', true,
    'item_id', p_item_id,
    'item_name', v_item.name,
    'new_balance', v_balance - v_item.price
  );
END;
$$;

-- 2. update_avatar_base(p_base_character)
CREATE OR REPLACE FUNCTION public.update_avatar_base(p_base_character TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_id UUID := auth.uid();
  v_role public.user_role;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนดำเนินการ';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_student_id;
  IF v_role IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'เฉพาะบัญชีนักเรียนเท่านั้นที่สามารถปรับแต่งตัวละครได้';
  END IF;

  IF p_base_character NOT IN ('male', 'female') THEN
    RAISE EXCEPTION 'รูปแบบตัวละครไม่ถูกต้อง (รองรับเฉพาะ male หรือ female)';
  END IF;

  INSERT INTO public.student_avatars (student_id, base_character)
  VALUES (v_student_id, p_base_character)
  ON CONFLICT (student_id)
  DO UPDATE SET
    base_character = EXCLUDED.base_character,
    updated_at = now();

  RETURN jsonb_build_object(
    'ok', true,
    'base_character', p_base_character
  );
END;
$$;

-- 3. equip_avatar_item(p_category, p_item_id)
CREATE OR REPLACE FUNCTION public.equip_avatar_item(
  p_category TEXT,
  p_item_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_student_id UUID := auth.uid();
  v_role public.user_role;
  v_item_category TEXT;
BEGIN
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'กรุณาเข้าสู่ระบบก่อนดำเนินการ';
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = v_student_id;
  IF v_role IS DISTINCT FROM 'student' THEN
    RAISE EXCEPTION 'เฉพาะบัญชีนักเรียนเท่านั้นที่สามารถสวมใส่ไอเทมได้';
  END IF;

  IF p_category NOT IN ('bg', 'mount', 'outfit', 'hat', 'accessory', 'pet') THEN
    RAISE EXCEPTION 'หมวดหมู่ไอเทมไม่ถูกต้อง';
  END IF;

  IF p_item_id IS NOT NULL THEN
    SELECT category INTO v_item_category
    FROM public.shop_items
    WHERE id = p_item_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'ไม่พบไอเทมที่ต้องการสวมใส่';
    END IF;

    IF v_item_category IS DISTINCT FROM p_category THEN
      RAISE EXCEPTION 'หมวดหมู่ไอเทมไม่ตรงกับช่องที่เลือก';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.student_inventory
      WHERE student_id = v_student_id AND item_id = p_item_id
    ) THEN
      RAISE EXCEPTION 'คุณยังไม่มีไอเทมนี้ในคลัง กรุณาแลกจากร้านค้าก่อน';
    END IF;
  END IF;

  INSERT INTO public.student_avatars (student_id)
  VALUES (v_student_id)
  ON CONFLICT (student_id) DO NOTHING;

  IF p_category = 'bg' THEN
    UPDATE public.student_avatars SET bg_item_id = p_item_id, updated_at = now() WHERE student_id = v_student_id;
  ELSIF p_category = 'mount' THEN
    UPDATE public.student_avatars SET mount_item_id = p_item_id, updated_at = now() WHERE student_id = v_student_id;
  ELSIF p_category = 'outfit' THEN
    UPDATE public.student_avatars SET outfit_item_id = p_item_id, updated_at = now() WHERE student_id = v_student_id;
  ELSIF p_category = 'hat' THEN
    UPDATE public.student_avatars SET hat_item_id = p_item_id, updated_at = now() WHERE student_id = v_student_id;
  ELSIF p_category = 'accessory' THEN
    UPDATE public.student_avatars SET accessory_item_id = p_item_id, updated_at = now() WHERE student_id = v_student_id;
  ELSIF p_category = 'pet' THEN
    UPDATE public.student_avatars SET pet_item_id = p_item_id, updated_at = now() WHERE student_id = v_student_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'category', p_category,
    'item_id', p_item_id
  );
END;
$$;

-- ============================================================================
-- Seed Starter Shop Items (SKT Math Academic Theme)
-- ============================================================================
INSERT INTO public.shop_items (code, name, description, category, rarity, price, image_url, front_image_url, sort_order)
VALUES
  -- Backgrounds (bg)
  ('bg_chalkboard', 'กระดานดำแคลคูลัส', 'พื้นหลังกระดานดำพร้อมสูตรลิมิตและอนุพันธ์สุดคลาสสิก', 'bg', 'common', 15, '/avatars/bg/chalkboard.png', NULL, 1),
  ('bg_library_sun', 'ห้องสมุดแสงเช้า', 'บรรยากาศห้องสมุดเงียบสงบเหมาะกับการติวสอบ A-Level', 'bg', 'rare', 40, '/avatars/bg/library_sun.png', NULL, 2),
  ('bg_cosmos_grid', 'พิกัดอวกาศ 3 มิติ', 'กริดเวกเตอร์และดวงดาวในจักรวาลคณิตศาสตร์', 'bg', 'epic', 85, '/avatars/bg/cosmos_grid.png', NULL, 3),

  -- Mounts (mount — 2 layers: image_url back + front_image_url front)
  ('mount_paper_plane', 'เครื่องบินกระดาษกราฟ', 'เครื่องบินกระดาษพับจากกระดาษกราฟ บินลัดฟ้าไปส่งการบ้าน', 'mount', 'common', 35, '/avatars/mount/paper_plane_back.png', '/avatars/mount/paper_plane_front.png', 1),
  ('mount_cloud_nimbus', 'เมฆสีทองนักคณิตฯ', 'ปุยเมฆเรืองแสงสำหรับนักเรียนผู้พิชิตโจทย์แคลคูลัส', 'mount', 'rare', 75, '/avatars/mount/cloud_nimbus_back.png', '/avatars/mount/cloud_nimbus_front.png', 2),
  ('mount_cyber_scooter', 'สกู๊ตเตอร์พาย (π-Hover)', 'พาหนะลอยตัวพลังค่าพาย เคลื่อนที่ด้วยความเร็วแสง', 'mount', 'epic', 140, '/avatars/mount/cyber_scooter_back.png', '/avatars/mount/cyber_scooter_front.png', 3),

  -- Outfits (outfit)
  ('outfit_hoodie_navy', 'ฮู้ดดี้ SKT สีกรมท่า', 'เสื้อฮู้ดอุ่นๆ สไตล์เด็กสายวิทย์-คณิต', 'outfit', 'common', 25, '/avatars/outfit/hoodie_navy.png', NULL, 1),
  ('outfit_blazer_gold', 'เบลเซอร์เหรียญทองโอลิมปิก', 'สูทน้ำเงินเข้มขลิบทองสำหรับตัวแทนคณิตศาสตร์', 'outfit', 'rare', 60, '/avatars/outfit/blazer_gold.png', NULL, 2),
  ('outfit_wizard_math', 'เสื้อคลุมจอมเวทอินทิกรัล', 'ผ้าคลุมลวดลายสัญลักษณ์อินทิกรัลเรืองแสง', 'outfit', 'epic', 110, '/avatars/outfit/wizard_math.png', NULL, 3),

  -- Hats (hat)
  ('hat_cap_blue', 'หมวกแก๊ปสีน้ำเงิน', 'หมวกแก๊ปเรียบเท่ใส่ได้ทุกวัน', 'hat', 'common', 15, '/avatars/hat/cap_blue.png', NULL, 1),
  ('hat_grad_cap', 'หมวกบัณฑิต ม.6', 'หมวกแห่งความภาคภูมิใจของนักเรียนชั้น ม.6', 'hat', 'rare', 45, '/avatars/hat/grad_cap.png', NULL, 2),
  ('hat_crown_pi', 'มงกุฎราชาแคลคูลัส', 'มงกุฎทองคำประดับสัญลักษณ์ π สุดหายาก', 'hat', 'epic', 100, '/avatars/hat/crown_pi.png', NULL, 3),

  -- Accessories (accessory)
  ('acc_glasses_round', 'แว่นตานักคำนวณ', 'แว่นทรงกลมเพิ่มสมาธิในการทำโจทย์', 'accessory', 'common', 15, '/avatars/accessory/glasses_round.png', NULL, 1),
  ('acc_headphones', 'หูฟังโฟกัสติวสอบ', 'หูฟังตัดเสียงรบกวนพร้อมลุยข้อสอบ 90 นาที', 'accessory', 'rare', 40, '/avatars/accessory/headphones.png', NULL, 2),
  ('acc_aurora_wings', 'ปีกแสงเรขาคณิต', 'ปีกโฮโลแกรมเส้นกราฟพาราโบลาเรืองแสง', 'accessory', 'epic', 120, '/avatars/accessory/aurora_wings.png', NULL, 3),

  -- Pets (pet)
  ('pet_cat_calico', 'น้องแมวสามสี', 'แมวเหมียวคู่ใจคอยนั่งเฝ้าเวลาทำการบ้าน', 'pet', 'common', 30, '/avatars/pet/cat_calico.png', NULL, 1),
  ('pet_owl_sage', 'นกฮูกนักปราชญ์', 'นกฮูกตาโตผู้รอบรู้ทุกทฤษฎีบท ม.6', 'pet', 'rare', 65, '/avatars/pet/owl_sage.png', NULL, 2),
  ('pet_dragon_mini', 'มังกรน้อยค่าพาย', 'มังกรจิ๋วสีน้ำเงิน-ทองผู้พิทักษ์คะแนนเต็ม', 'pet', 'epic', 130, '/avatars/pet/dragon_mini.png', NULL, 3)
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- Grants & PostgREST Schema Reload
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance_records TO authenticated;
GRANT SELECT, INSERT ON public.point_transactions TO authenticated;
GRANT SELECT ON public.shop_items TO authenticated;
GRANT SELECT ON public.student_inventory TO authenticated;
GRANT SELECT ON public.student_avatars TO authenticated;
GRANT SELECT ON public.student_point_balances TO authenticated;

GRANT EXECUTE ON FUNCTION public.purchase_shop_item(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_avatar_base(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.equip_avatar_item(TEXT, UUID) TO authenticated;

NOTIFY pgrst, 'reload schema';
