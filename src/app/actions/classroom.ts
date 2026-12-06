"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deleteAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  createClassroomSchema,
  joinClassroomSchema,
} from "@/lib/validations/classroom";
import type { ClassroomRow } from "@/types/database";

export interface CreateClassroomActionState {
  error?: string;
  success?: string;
  classroom?: ClassroomRow;
}

export interface JoinClassroomActionState {
  error?: string;
  success?: string;
}

const JOIN_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateJoinCode(length = 6): string {
  let code = "";
  for (let i = 0; i < length; i += 1) {
    const index = randomInt(0, JOIN_CODE_ALPHABET.length);
    code += JOIN_CODE_ALPHABET[index];
  }
  return code;
}

function formatDbErrorForDev(
  baseMessage: string,
  error: { code?: string; message?: string; details?: string | null }
): string {
  if (process.env.NODE_ENV !== "development") {
    return baseMessage;
  }
  const detailParts = [error.code, error.message, error.details].filter(Boolean);
  return detailParts.length > 0
    ? `${baseMessage} (${detailParts.join(" — ")})`
    : baseMessage;
}

export async function createClassroomAction(
  _prevState: CreateClassroomActionState,
  formData: FormData
): Promise<CreateClassroomActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    console.error("[createClassroomAction] Failed to load profile:", {
      userId: user.id,
      code: profileError?.code,
      message: profileError?.message,
      details: profileError?.details,
    });
    return {
      error: profileError
        ? formatDbErrorForDev("ไม่พบข้อมูลโปรไฟล์ผู้ใช้งาน", profileError)
        : "ไม่พบข้อมูลโปรไฟล์ผู้ใช้งาน",
    };
  }

  if (profile.role !== "teacher" && profile.role !== "admin") {
    return { error: "เฉพาะครูหรือผู้ดูแลระบบเท่านั้นที่สามารถสร้างห้องเรียนได้" };
  }

  const parsed = createClassroomSchema.safeParse({
    name: formData.get("name"),
    academicYear: formData.get("academicYear"),
    semester: formData.get("semester"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลห้องเรียนไม่ถูกต้อง",
    };
  }

  const { name, academicYear, semester } = parsed.data;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const joinCode = generateJoinCode(6);
    const { data, error } = await supabase
      .from("classrooms")
      .insert({
        school_id: profile.school_id,
        teacher_id: profile.id,
        name,
        academic_year: academicYear,
        semester,
        join_code: joinCode,
      })
      .select("*")
      .single();

    if (!error && data) {
      revalidatePath("/teacher/dashboard");
      return {
        success: `สร้างห้องเรียน "${data.name}" สำเร็จ (รหัสเข้าร่วม: ${data.join_code})`,
        classroom: data,
      };
    }

    if (error?.code !== "23505") {
      console.error("[createClassroomAction] Failed to insert classroom:", {
        userId: user.id,
        schoolId: profile.school_id,
        teacherId: profile.id,
        role: profile.role,
        academicYear,
        semester,
        code: error?.code,
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
      });

      let baseMessage = "ไม่สามารถสร้างห้องเรียนได้ กรุณาลองใหม่อีกครั้ง";
      if (error?.code === "42501") {
        baseMessage = "ไม่มีสิทธิ์สร้างห้องเรียน (ติดเงื่อนไข RLS Policy)";
      } else if (error?.code === "23503") {
        baseMessage = "ข้อมูลอ้างอิงโรงเรียนหรือบัญชีครูไม่ถูกต้อง";
      } else if (error?.code === "23514") {
        baseMessage = "ข้อมูลปีการศึกษาหรือภาคเรียนไม่ตรงตามเงื่อนไขฐานข้อมูล";
      }

      return {
        error: error ? formatDbErrorForDev(baseMessage, error) : baseMessage,
      };
    }
  }

  return {
    error: "ระบบสุ่มรหัสห้องเรียนซ้ำเกินกำหนด กรุณากดสร้างใหม่อีกครั้ง",
  };
}

export async function joinClassroomAction(
  _prevState: JoinClassroomActionState,
  formData: FormData
): Promise<JoinClassroomActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "student") {
    return { error: "เฉพาะบัญชีนักเรียนเท่านั้นที่สามารถเข้าร่วมห้องเรียนด้วยรหัสได้" };
  }

  const parsed = joinClassroomSchema.safeParse({
    joinCode: formData.get("joinCode"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "รหัสห้องเรียนไม่ถูกต้อง",
    };
  }

  const { error } = await supabase.rpc("join_classroom_by_code", {
    p_join_code: parsed.data.joinCode,
  });

  if (error) {
    console.error("[joinClassroomAction] Failed to join classroom:", {
      userId: user.id,
      joinCode: parsed.data.joinCode,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });

    const msg = error.message.toLowerCase();
    if (msg.includes("invalid classroom code")) {
      return {
        error: "ไม่พบห้องเรียนที่ใช้รหัสนี้ หรือห้องเรียนถูกปิดใช้งานแล้ว",
      };
    }
    if (msg.includes("only students")) {
      return {
        error: "เฉพาะบัญชีนักเรียนเท่านั้นที่สามารถเข้าร่วมห้องเรียนได้",
      };
    }
    return {
      error: formatDbErrorForDev(
        "ไม่สามารถเข้าร่วมห้องเรียนได้ กรุณาลองใหม่อีกครั้ง",
        error
      ),
    };
  }

  revalidatePath("/student/dashboard");
  return {
    success: `เข้าร่วมห้องเรียนด้วยรหัส ${parsed.data.joinCode} เรียบร้อยแล้ว`,
  };
}

export async function deleteClassroomAction(
  classroomId: string
): Promise<{ error?: string; success?: string }> {
  if (!z.string().uuid().safeParse(classroomId).success) {
    return { error: "รหัสห้องเรียนไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || (profile.role !== "teacher" && profile.role !== "admin")) {
    return { error: "เฉพาะครูหรือผู้ดูแลระบบเท่านั้นที่สามารถลบห้องเรียนได้" };
  }

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, name, school_id, teacher_id")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom || classroom.school_id !== profile.school_id) {
    return { error: "ไม่พบห้องเรียน หรือไม่มีสิทธิ์ลบห้องเรียนนี้" };
  }

  if (profile.role === "teacher" && classroom.teacher_id !== profile.id) {
    return { error: "คุณสามารถลบได้เฉพาะห้องเรียนที่ตนเองสร้างเท่านั้น" };
  }

  // Best-effort cleanup of Drive images for all assessments in this classroom
  const admin = createAdminClient();
  const { data: assessments } = await admin
    .from("assessments")
    .select("id")
    .eq("classroom_id", classroom.id);

  const assessmentIds = (assessments ?? []).map((a) => a.id);
  if (assessmentIds.length > 0) {
    const { data: submissions } = await admin
      .from("submissions")
      .select("id")
      .in("assessment_id", assessmentIds);

    const subIds = (submissions ?? []).map((s) => s.id);
    if (subIds.length > 0) {
      const { data: answers } = await admin
        .from("submission_answers")
        .select("image_keys_json")
        .in("submission_id", subIds);

      for (const ans of answers ?? []) {
        if (!Array.isArray(ans.image_keys_json)) continue;
        for (const key of ans.image_keys_json) {
          if (typeof key === "string" && key.length > 0) {
            try {
              await deleteAnswerImageFromDrive(key);
            } catch (driveErr) {
              console.warn(
                "[deleteClassroomAction] Best-effort Drive delete warning:",
                driveErr
              );
            }
          }
        }
      }
    }
  }

  const { error: deleteError } = await supabase
    .from("classrooms")
    .delete()
    .eq("id", classroom.id);

  if (deleteError) {
    console.error("[deleteClassroomAction] Delete failed:", deleteError);
    return { error: "ไม่สามารถลบห้องเรียนได้ กรุณาลองใหม่อีกครั้ง" };
  }

  await admin.from("audit_logs").insert({
    school_id: profile.school_id,
    actor_id: profile.id,
    action: "DELETE_CLASSROOM",
    target_table: "classrooms",
    target_id: classroom.id,
    metadata_json: { classroom_name: classroom.name },
  });

  revalidatePath("/teacher/dashboard");
  revalidatePath("/teacher/assessments");
  return { success: `ลบห้องเรียน "${classroom.name}" เรียบร้อยแล้ว` };
}
