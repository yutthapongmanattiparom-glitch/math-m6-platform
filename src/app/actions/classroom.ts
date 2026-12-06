"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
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
