"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";

const sessionSchema = z.object({
  classroomId: z.string().uuid("รหัสห้องเรียนไม่ถูกต้อง"),
  sessionDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "กรุณาระบุวันที่ในรูปแบบ YYYY-MM-DD"),
  periodNo: z.coerce
    .number()
    .int("คาบเรียนต้องเป็นจำนวนเต็ม")
    .min(1, "คาบเรียนต้องอยู่ระหว่าง 1–12")
    .max(12, "คาบเรียนต้องอยู่ระหว่าง 1–12"),
  topic: z.string().trim().max(200).optional().default(""),
});

const updateSessionSchema = sessionSchema.extend({
  sessionId: z.string().uuid("รหัสคาบเรียนไม่ถูกต้อง"),
});

const deleteSessionSchema = z.object({
  classroomId: z.string().uuid("รหัสห้องเรียนไม่ถูกต้อง"),
  sessionId: z.string().uuid("รหัสคาบเรียนไม่ถูกต้อง"),
});

const saveRecordsSchema = z.object({
  classroomId: z.string().uuid("รหัสห้องเรียนไม่ถูกต้อง"),
  sessionId: z.string().uuid("รหัสคาบเรียนไม่ถูกต้อง"),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.enum(["present", "late", "excused", "absent"]),
        note: z.string().trim().max(250).optional().default(""),
      })
    )
    .min(1, "ไม่มีรายชื่อนักเรียนที่จะบันทึก"),
});

function formatDbError(
  prefix: string,
  err: { code?: string; message?: string; details?: string | null } | null
): string {
  if (!err) return prefix;
  const code = err.code ? `[${err.code}] ` : "";
  const msg = err.message ?? "ไม่ทราบสาเหตุ";
  if (err.code === "42P01" || err.code === "PGRST205") {
    return `${prefix}: ${code}${msg} (กรุณารันไฟล์ SQL Migration 20260425_classroom_management_system.sql ใน Supabase SQL Editor ก่อนใช้งาน)`;
  }
  return `${prefix}: ${code}${msg}`;
}

function revalidateClassroomPaths(classroomId: string) {
  revalidatePath(`/teacher/classrooms/${classroomId}`);
  revalidatePath(`/student/classrooms/${classroomId}`);
}

export async function createAttendanceSessionAction(input: {
  classroomId: string;
  sessionDate: string;
  periodNo: number;
  topic?: string;
}): Promise<{ error?: string; success?: string; sessionId?: string }> {
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลคาบเรียนไม่ถูกต้อง",
    };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { data: created, error } = await access.supabase
    .from("classroom_attendance_sessions")
    .insert({
      classroom_id: d.classroomId,
      session_date: d.sessionDate,
      period_no: d.periodNo,
      topic: d.topic || null,
      created_by: access.profile.id,
    })
    .select("id")
    .single();

  if (error || !created) {
    console.error("[createAttendanceSessionAction] Insert failed:", error);
    return { error: formatDbError("ไม่สามารถสร้างคาบเช็คชื่อได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "สร้างคาบเช็คชื่อเรียบร้อยแล้ว", sessionId: created.id };
}

export async function updateAttendanceSessionAction(input: {
  classroomId: string;
  sessionId: string;
  sessionDate: string;
  periodNo: number;
  topic?: string;
}): Promise<{ error?: string; success?: string }> {
  const parsed = updateSessionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลคาบเรียนไม่ถูกต้อง",
    };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { error } = await access.supabase
    .from("classroom_attendance_sessions")
    .update({
      session_date: d.sessionDate,
      period_no: d.periodNo,
      topic: d.topic || null,
    })
    .eq("id", d.sessionId)
    .eq("classroom_id", d.classroomId);

  if (error) {
    console.error("[updateAttendanceSessionAction] Update failed:", error);
    return { error: formatDbError("ไม่สามารถแก้ไขคาบเช็คชื่อได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "บันทึกการแก้ไขคาบเรียนเรียบร้อยแล้ว" };
}

export async function deleteAttendanceSessionAction(input: {
  classroomId: string;
  sessionId: string;
}): Promise<{ error?: string; success?: string }> {
  const parsed = deleteSessionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { error } = await access.supabase
    .from("classroom_attendance_sessions")
    .delete()
    .eq("id", d.sessionId)
    .eq("classroom_id", d.classroomId);

  if (error) {
    console.error("[deleteAttendanceSessionAction] Delete failed:", error);
    return { error: formatDbError("ไม่สามารถลบคาบเช็คชื่อได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "ลบคาบเช็คชื่อเรียบร้อยแล้ว" };
}

export async function saveAttendanceRecordsAction(input: {
  classroomId: string;
  sessionId: string;
  records: Array<{
    studentId: string;
    status: "present" | "late" | "excused" | "absent";
    note?: string;
  }>;
}): Promise<{ error?: string; success?: string }> {
  const parsed = saveRecordsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลการเช็คชื่อไม่ถูกต้อง",
    };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const rows = d.records.map((r) => ({
    session_id: d.sessionId,
    classroom_id: d.classroomId,
    student_id: r.studentId,
    status: r.status,
    note: r.note || null,
    updated_by: access.profile.id,
  }));

  const { error } = await access.supabase
    .from("classroom_attendance_records")
    .upsert(rows, { onConflict: "session_id,student_id" });

  if (error) {
    console.error("[saveAttendanceRecordsAction] Upsert failed:", error);
    return { error: formatDbError("ไม่สามารถบันทึกการเช็คชื่อได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return {
    success: `บันทึกการเช็คชื่อนักเรียน ${rows.length} คนเรียบร้อยแล้ว`,
  };
}
