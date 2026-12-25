"use server";

import { revalidatePath } from "next/cache";
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  awardStudentPointsSchema,
  equipAvatarItemSchema,
  purchaseShopItemSchema,
  updateAvatarBaseSchema,
  updateStudentOwnProfileSchema,
  type UpdateStudentOwnProfileInput,
} from "@/lib/validations/gamification";
import type { AvatarBaseCharacter, ShopItemCategory } from "@/types/database";

export interface GamificationActionResult {
  error?: string;
  success?: string;
  newBalance?: number;
}

function formatRpcError(
  fallback: string,
  err: { code?: string; message?: string } | null
): string {
  if (!err) return fallback;
  if (err.code === "42883" || err.code === "42P01" || err.code === "PGRST202") {
    return `${fallback} (กรุณารันไฟล์ SQL Migration 20260501_gamified_student_profile.sql ใน Supabase SQL Editor ก่อนใช้งาน)`;
  }
  if (err.message) {
    return err.message;
  }
  return fallback;
}

export async function purchaseShopItemAction(
  itemId: string
): Promise<GamificationActionResult> {
  const parsed = purchaseShopItemSchema.safeParse({ itemId });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลไอเทมไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data, error } = await supabase.rpc("purchase_shop_item", {
    p_item_id: parsed.data.itemId,
  });

  if (error) {
    console.error("[purchaseShopItemAction] RPC failed:", error);
    return { error: formatRpcError("ไม่สามารถแลกไอเทมได้", error) };
  }

  const resultObj =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};
  const itemName =
    typeof resultObj.item_name === "string" ? resultObj.item_name : "ไอเทม";
  const newBalance =
    typeof resultObj.new_balance === "number"
      ? resultObj.new_balance
      : undefined;

  revalidatePath("/student/profile");
  return {
    success: `แลก "${itemName}" เข้าคลังเรียบร้อยแล้ว!`,
    newBalance,
  };
}

export async function updateAvatarBaseAction(
  baseCharacter: AvatarBaseCharacter
): Promise<GamificationActionResult> {
  const parsed = updateAvatarBaseSchema.safeParse({ baseCharacter });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "รูปแบบตัวละครไม่ถูกต้อง",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { error } = await supabase.rpc("update_avatar_base", {
    p_base_character: parsed.data.baseCharacter,
  });

  if (error) {
    console.error("[updateAvatarBaseAction] RPC failed:", error);
    return { error: formatRpcError("ไม่สามารถเปลี่ยนตัวละครได้", error) };
  }

  revalidatePath("/student/profile");
  return {
    success:
      parsed.data.baseCharacter === "male"
        ? "เปลี่ยนเป็นตัวละครชายเรียบร้อยแล้ว"
        : "เปลี่ยนเป็นตัวละครหญิงเรียบร้อยแล้ว",
  };
}

export async function equipAvatarItemAction(
  category: ShopItemCategory,
  itemId: string | null
): Promise<GamificationActionResult> {
  const parsed = equipAvatarItemSchema.safeParse({ category, itemId });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลการสวมใส่ไม่ถูกต้อง",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { error } = await supabase.rpc("equip_avatar_item", {
    p_category: parsed.data.category,
    p_item_id: parsed.data.itemId,
  });

  if (error) {
    console.error("[equipAvatarItemAction] RPC failed:", error);
    return { error: formatRpcError("ไม่สามารถเปลี่ยนไอเทมได้", error) };
  }

  revalidatePath("/student/profile");
  return {
    success: parsed.data.itemId
      ? "สวมใส่ไอเทมเรียบร้อยแล้ว"
      : "ถอดไอเทมเรียบร้อยแล้ว",
  };
}

export async function awardStudentPointsAction(input: {
  classroomId: string;
  studentId: string;
  amount: number;
  reason: string;
}): Promise<GamificationActionResult> {
  const parsed = awardStudentPointsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลการมอบแต้มไม่ถูกต้อง",
    };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  // Verify student is actively enrolled in this classroom
  const { data: enrollment } = await access.supabase
    .from("classroom_enrollments")
    .select("student_id")
    .eq("classroom_id", d.classroomId)
    .eq("student_id", d.studentId)
    .eq("status", "active")
    .maybeSingle();

  if (!enrollment) {
    return { error: "ไม่พบนักเรียนคนนี้ในห้องเรียนที่เลือก" };
  }

  const { error } = await access.supabase.from("point_transactions").insert({
    student_id: d.studentId,
    classroom_id: d.classroomId,
    amount: d.amount,
    source_type: "teacher_award",
    reason: d.reason,
    awarded_by: access.profile.id,
  });

  if (error) {
    console.error("[awardStudentPointsAction] Insert failed:", error);
    return { error: formatRpcError("ไม่สามารถบันทึกแต้มพิเศษได้", error) };
  }

  revalidatePath(`/teacher/classrooms/${d.classroomId}`);
  revalidatePath("/student/profile");
  const sign = d.amount > 0 ? `+${d.amount}` : `${d.amount}`;
  return {
    success: `บันทึกแต้มพิเศษ ${sign} แต้มเรียบร้อยแล้ว`,
  };
}

export interface UpdateStudentOwnProfileResult {
  error?: string;
  success?: string;
  profile?: {
    fullName: string;
    studentNo: string | null;
    seatNo: number | null;
  };
}

export async function updateStudentOwnProfile(
  input: UpdateStudentOwnProfileInput
): Promise<UpdateStudentOwnProfileResult> {
  // Whitelist strictly editable fields only (never accept id, role, school_id, email)
  const parsed = updateStudentOwnProfileSchema.safeParse({
    fullName: input.fullName,
    studentNo: input.studentNo,
    seatNo: input.seatNo,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลส่วนตัวไม่ถูกต้อง",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: currentProfile, error: loadError } = await supabase
    .from("profiles")
    .select("id, school_id, role, full_name, student_no, classroom_seat_no")
    .eq("id", user.id)
    .maybeSingle();

  if (loadError || !currentProfile) {
    return { error: "ไม่พบข้อมูลโปรไฟล์ผู้ใช้งาน" };
  }

  if (currentProfile.role !== "student") {
    return { error: "ฟังก์ชันนี้สำหรับบัญชีนักเรียนเท่านั้น" };
  }

  const { fullName, studentNo, seatNo } = parsed.data;

  // Update strictly the authenticated student's own row under RLS
  const { error: updateError } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      student_no: studentNo,
      classroom_seat_no: seatNo,
    })
    .eq("id", user.id);

  if (updateError) {
    console.error("[updateStudentOwnProfile] Update failed:", updateError);
    return { error: "ไม่สามารถบันทึกข้อมูลส่วนตัวได้ กรุณาลองใหม่อีกครั้ง" };
  }

  const admin = createAdminClient();

  // Sync seat_no on active classroom enrollments so teacher classroom views stay consistent
  const { data: enrollments } = await admin
    .from("classroom_enrollments")
    .select("classroom_id")
    .eq("student_id", user.id)
    .eq("status", "active");

  const enrolledClassroomIds = (enrollments ?? []).map((e) => e.classroom_id);

  if (
    enrolledClassroomIds.length > 0 &&
    seatNo !== currentProfile.classroom_seat_no
  ) {
    await admin
      .from("classroom_enrollments")
      .update({ seat_no: seatNo })
      .eq("student_id", user.id)
      .eq("status", "active");
  }

  // Write audit log whenever student_no or full_name changes
  const changedStudentNo = studentNo !== currentProfile.student_no;
  const changedFullName = fullName !== currentProfile.full_name;
  if (changedStudentNo || changedFullName) {
    await admin.from("audit_logs").insert({
      school_id: currentProfile.school_id,
      actor_id: user.id,
      action: "STUDENT_UPDATE_OWN_PROFILE",
      target_table: "profiles",
      target_id: user.id,
      metadata_json: {
        old_full_name: currentProfile.full_name,
        new_full_name: fullName,
        old_student_no: currentProfile.student_no,
        new_student_no: studentNo,
        old_seat_no: currentProfile.classroom_seat_no,
        new_seat_no: seatNo,
      },
    });
  }

  revalidatePath("/student/profile");
  revalidatePath("/student/dashboard");
  revalidatePath("/teacher/users");
  for (const classroomId of enrolledClassroomIds) {
    revalidatePath(`/teacher/classrooms/${classroomId}`);
  }

  return {
    success: "บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว",
    profile: {
      fullName,
      studentNo,
      seatNo,
    },
  };
}
