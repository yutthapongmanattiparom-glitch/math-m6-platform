"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { mathToolSchema, type MathToolInput } from "@/lib/validations/tools";

export interface ToolsActionResult<T = undefined> {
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
      error: "สงวนสิทธิ์การจัดการรายการเครื่องมืออื่นๆ เฉพาะผู้ดูแลระบบเท่านั้น",
    };
  }

  return {
    ok: true as const,
    supabase,
    userId: user.id,
  };
}

function revalidateToolPages() {
  revalidatePath("/tools");
  revalidatePath("/admin/tools");
}

export async function createMathToolAction(
  input: MathToolInput
): Promise<ToolsActionResult<{ id: string }>> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = mathToolSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลเครื่องมือไม่ถูกต้อง",
    };
  }

  const { data, error } = await auth.supabase
    .from("math_additional_tools")
    .insert({
      ...parsed.data,
      created_by: auth.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createMathToolAction] Error:", error);
    return { ok: false, error: "ไม่สามารถเพิ่มรายการเครื่องมือได้" };
  }

  revalidateToolPages();
  return { ok: true, data: { id: data.id } };
}

export async function updateMathToolAction(
  toolId: string,
  input: MathToolInput
): Promise<ToolsActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!toolId) return { ok: false, error: "ไม่พบรหัสเครื่องมือ" };

  const parsed = mathToolSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลเครื่องมือไม่ถูกต้อง",
    };
  }

  const { error } = await auth.supabase
    .from("math_additional_tools")
    .update(parsed.data)
    .eq("id", toolId);

  if (error) {
    console.error("[updateMathToolAction] Error:", error);
    return { ok: false, error: "ไม่สามารถบันทึกการแก้ไขเครื่องมือได้" };
  }

  revalidateToolPages();
  return { ok: true };
}

export async function deleteMathToolAction(
  toolId: string
): Promise<ToolsActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("math_additional_tools")
    .delete()
    .eq("id", toolId);

  if (error) {
    console.error("[deleteMathToolAction] Error:", error);
    return { ok: false, error: "ไม่สามารถลบรายการเครื่องมือได้" };
  }

  revalidateToolPages();
  return { ok: true };
}

export async function toggleMathToolVisibilityAction(
  toolId: string,
  isVisible: boolean
): Promise<ToolsActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("math_additional_tools")
    .update({ is_visible: isVisible })
    .eq("id", toolId);

  if (error) {
    console.error("[toggleMathToolVisibilityAction] Error:", error);
    return { ok: false, error: "ไม่สามารถอัปเดตสถานะการแสดงผลได้" };
  }

  revalidateToolPages();
  return { ok: true };
}

export async function reorderMathToolsAction(
  orderedIds: string[]
): Promise<ToolsActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  for (let i = 0; i < orderedIds.length; i += 1) {
    const id = orderedIds[i];
    if (!id) continue;
    const { error } = await auth.supabase
      .from("math_additional_tools")
      .update({ display_order: i + 1 })
      .eq("id", id);

    if (error) {
      console.error("[reorderMathToolsAction] Error:", error);
      return { ok: false, error: "ไม่สามารถจัดลำดับเครื่องมือได้" };
    }
  }

  revalidateToolPages();
  return { ok: true };
}
