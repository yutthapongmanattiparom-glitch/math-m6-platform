"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const mistakeIdSchema = z.string().uuid();

export async function resolveMistakeAction(mistakeId: string): Promise<{
  error?: string;
  success?: boolean;
}> {
  if (!mistakeIdSchema.safeParse(mistakeId).success) {
    return { error: "รหัสรายการทบทวนไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { error } = await supabase
    .from("mistake_bank")
    .update({ is_resolved: true })
    .eq("id", mistakeId)
    .eq("student_id", user.id);

  if (error) {
    console.error("[resolveMistakeAction] Failed:", error);
    return { error: "ไม่สามารถอัปเดตสถานะการทบทวนได้" };
  }

  revalidatePath("/student/mistakes");
  return { success: true };
}
