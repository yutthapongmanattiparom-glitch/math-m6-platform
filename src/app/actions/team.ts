"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  teamContentSchema,
  type TeamContentInput,
} from "@/lib/validations/team";

export interface TeamActionResult {
  ok: boolean;
  error?: string;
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
      error: "สงวนสิทธิ์การจัดการหน้าคณะผู้จัดทำเฉพาะผู้ดูแลระบบเท่านั้น",
    };
  }

  return {
    ok: true as const,
    supabase,
    userId: user.id,
  };
}

export async function saveTeamContentAction(
  input: TeamContentInput
): Promise<TeamActionResult> {
  const auth = await requireAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = teamContentSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      error: firstIssue?.message ?? "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
    };
  }

  const normalizedMembers = parsed.data.members.map((m, idx) => ({
    ...m,
    order: idx + 1,
  }));

  const normalizedConcepts = parsed.data.concepts.map((c, idx) => ({
    ...c,
    code: c.code || String(idx + 1).padStart(2, "0"),
  }));

  const { error } = await auth.supabase
    .from("team_page_content")
    .upsert(
      {
        key: "default",
        hero_badge: parsed.data.hero_badge,
        hero_title: parsed.data.hero_title,
        hero_subtitle: parsed.data.hero_subtitle,
        video_url: parsed.data.video_url,
        video_poster_url: parsed.data.video_poster_url || null,
        message_title: parsed.data.message_title,
        message_body: parsed.data.message_body,
        message_signature: parsed.data.message_signature,
        concepts_json: normalizedConcepts,
        members_json: normalizedMembers,
        updated_by: auth.userId,
      },
      { onConflict: "key" }
    );

  if (error) {
    console.error("[saveTeamContentAction] Error:", error);
    return {
      ok: false,
      error:
        "ไม่สามารถบันทึกข้อมูลหน้าคณะผู้จัดทำได้ กรุณาตรวจสอบว่าได้รันไฟล์ SQL Migration (20260429_team_page.sql) แล้ว",
    };
  }

  revalidatePath("/team");
  revalidatePath("/admin/team");
  return { ok: true };
}
