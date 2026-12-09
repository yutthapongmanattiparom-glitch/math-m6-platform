"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  aboutFaqSchema,
  aboutSettingsSchema,
  aboutTeacherProfileSchema,
  type AboutFaqInput,
  type AboutSettingsInput,
  type AboutTeacherProfileInput,
} from "@/lib/validations/about";

export interface AboutActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    return {
      ok: false as const,
      error: "สงวนสิทธิ์การจัดการหน้าเกี่ยวกับเราเฉพาะผู้ดูแลระบบเท่านั้น",
    };
  }

  return {
    ok: true as const,
    supabase,
    userId: user.id,
  };
}

function revalidateAboutPages() {
  revalidatePath("/about");
  revalidatePath("/admin/about");
}

export async function saveAboutSettingsAction(
  input: AboutSettingsInput
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = aboutSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
    };
  }

  const { error } = await auth.supabase
    .from("about_page_settings")
    .upsert(
      {
        key: "default",
        ...parsed.data,
        updated_by: auth.userId,
      },
      { onConflict: "key" }
    );

  if (error) {
    console.error("[saveAboutSettingsAction] Error:", error);
    return {
      ok: false,
      error: "ไม่สามารถบันทึกข้อมูลกลุ่มสาระฯ ได้ กรุณาตรวจสอบว่าได้รัน SQL Migration แล้ว",
    };
  }

  revalidateAboutPages();
  return { ok: true };
}

export async function createTeacherProfileAction(
  input: AboutTeacherProfileInput
): Promise<AboutActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = aboutTeacherProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลครูผู้สอนไม่ถูกต้อง",
    };
  }

  const { data, error } = await auth.supabase
    .from("about_teacher_profiles")
    .insert(parsed.data)
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createTeacherProfileAction] Error:", error);
    return { ok: false, error: "ไม่สามารถเพิ่มข้อมูลครูผู้สอนได้" };
  }

  revalidateAboutPages();
  return { ok: true, data: { id: data.id } };
}

export async function updateTeacherProfileAction(
  id: string,
  input: AboutTeacherProfileInput
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!id) {
    return { ok: false, error: "ไม่พบรหัสครูผู้สอน" };
  }

  const parsed = aboutTeacherProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลครูผู้สอนไม่ถูกต้อง",
    };
  }

  const { error } = await auth.supabase
    .from("about_teacher_profiles")
    .update(parsed.data)
    .eq("id", id);

  if (error) {
    console.error("[updateTeacherProfileAction] Error:", error);
    return { ok: false, error: "ไม่สามารถบันทึกการแก้ไขข้อมูลครูผู้สอนได้" };
  }

  revalidateAboutPages();
  return { ok: true };
}

export async function deleteTeacherProfileAction(
  id: string
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("about_teacher_profiles")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[deleteTeacherProfileAction] Error:", error);
    return { ok: false, error: "ไม่สามารถลบข้อมูลครูผู้สอนได้" };
  }

  revalidateAboutPages();
  return { ok: true };
}

export async function toggleTeacherProfileVisibilityAction(
  id: string,
  isVisible: boolean
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("about_teacher_profiles")
    .update({ is_visible: isVisible })
    .eq("id", id);

  if (error) {
    console.error("[toggleTeacherProfileVisibilityAction] Error:", error);
    return { ok: false, error: "ไม่สามารถอัปเดตสถานะการแสดงผลได้" };
  }

  revalidateAboutPages();
  return { ok: true };
}

export async function reorderTeacherProfilesAction(
  orderedIds: string[]
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  for (let i = 0; i < orderedIds.length; i += 1) {
    const teacherId = orderedIds[i];
    if (!teacherId) continue;
    const { error } = await auth.supabase
      .from("about_teacher_profiles")
      .update({ display_order: i + 1 })
      .eq("id", teacherId);

    if (error) {
      console.error("[reorderTeacherProfilesAction] Error:", error);
      return { ok: false, error: "ไม่สามารถจัดลำดับครูผู้สอนได้" };
    }
  }

  revalidateAboutPages();
  return { ok: true };
}

export async function createAboutFaqAction(
  input: AboutFaqInput
): Promise<AboutActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = aboutFaqSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลคำถามที่พบบ่อยไม่ถูกต้อง",
    };
  }

  const { data, error } = await auth.supabase
    .from("about_faqs")
    .insert(parsed.data)
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createAboutFaqAction] Error:", error);
    return { ok: false, error: "ไม่สามารถเพิ่มคำถามที่พบบ่อยได้" };
  }

  revalidateAboutPages();
  return { ok: true, data: { id: data.id } };
}

export async function updateAboutFaqAction(
  id: string,
  input: AboutFaqInput
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = aboutFaqSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลคำถามที่พบบ่อยไม่ถูกต้อง",
    };
  }

  const { error } = await auth.supabase
    .from("about_faqs")
    .update(parsed.data)
    .eq("id", id);

  if (error) {
    console.error("[updateAboutFaqAction] Error:", error);
    return { ok: false, error: "ไม่สามารถบันทึกการแก้ไขคำถามที่พบบ่อยได้" };
  }

  revalidateAboutPages();
  return { ok: true };
}

export async function deleteAboutFaqAction(
  id: string
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("about_faqs")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("[deleteAboutFaqAction] Error:", error);
    return { ok: false, error: "ไม่สามารถลบคำถามที่พบบ่อยได้" };
  }

  revalidateAboutPages();
  return { ok: true };
}

export async function toggleAboutFaqVisibilityAction(
  id: string,
  isVisible: boolean
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("about_faqs")
    .update({ is_visible: isVisible })
    .eq("id", id);

  if (error) {
    console.error("[toggleAboutFaqVisibilityAction] Error:", error);
    return { ok: false, error: "ไม่สามารถอัปเดตสถานะการแสดงผลได้" };
  }

  revalidateAboutPages();
  return { ok: true };
}

export async function reorderAboutFaqsAction(
  orderedIds: string[]
): Promise<AboutActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  for (let i = 0; i < orderedIds.length; i += 1) {
    const faqId = orderedIds[i];
    if (!faqId) continue;
    const { error } = await auth.supabase
      .from("about_faqs")
      .update({ display_order: i + 1 })
      .eq("id", faqId);

    if (error) {
      console.error("[reorderAboutFaqsAction] Error:", error);
      return { ok: false, error: "ไม่สามารถจัดลำดับคำถามที่พบบ่อยได้" };
    }
  }

  revalidateAboutPages();
  return { ok: true };
}
