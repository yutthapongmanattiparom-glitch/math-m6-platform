"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getPointSettings } from "@/app/actions/point-settings";
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";
import { createAdminClient } from "@/lib/supabase/admin";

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
  autoPoints: z
    .object({
      enabled: z.boolean().default(true),
      presentPoints: z.coerce.number().int().min(0).max(50).default(5),
      latePoints: z.coerce.number().int().min(0).max(50).default(2),
    })
    .optional(),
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
  autoPoints?: {
    enabled: boolean;
    presentPoints: number;
    latePoints: number;
  };
}): Promise<{ error?: string; success?: string; pointsAwardedCount?: number }> {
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

  // Sync to public.attendance_records & auto-award bonus points (best-effort if migration exists)
  let pointsAwardedCount = 0;
  const { data: sessionInfo } = await access.supabase
    .from("classroom_attendance_sessions")
    .select("session_date, period_no, topic")
    .eq("id", d.sessionId)
    .maybeSingle();

  if (sessionInfo) {
    const syncRows = d.records.map((r) => ({
      classroom_id: d.classroomId,
      student_id: r.studentId,
      attendance_date: sessionInfo.session_date,
      period_no: sessionInfo.period_no,
      status: (r.status === "excused" ? "leave" : r.status) as
        | "present"
        | "late"
        | "absent"
        | "leave",
      note: r.note || null,
      recorded_by: access.profile.id,
    }));

    const { error: syncError } = await access.supabase
      .from("attendance_records")
      .upsert(syncRows, {
        onConflict: "classroom_id,student_id,attendance_date,period_no",
      });

    if (syncError && syncError.code !== "42P01" && syncError.code !== "PGRST205") {
      console.warn("[saveAttendanceRecordsAction] attendance_records sync warning:", syncError);
    }

    const { settings: globalPointSettings } = await getPointSettings();
    const autoPointsEnabled = d.autoPoints?.enabled ?? true;
    const rateByStatus = {
      present: d.autoPoints?.presentPoints ?? globalPointSettings.presentPoints,
      late: d.autoPoints?.latePoints ?? globalPointSettings.latePoints,
      excused: globalPointSettings.excusedPoints,
      absent: globalPointSettings.absentPoints,
    } as const;

    const statusLabelMap = {
      present: "มาเรียน",
      late: "มาสาย",
      excused: "ลา",
      absent: "ขาดเรียน",
    } as const;

    if (autoPointsEnabled) {
      const admin = createAdminClient();
      const baseRefKey = `attendance:${d.sessionId}`;

      // Fetch all existing base + adjustment transactions for this session to compute exact net awarded per student
      const { data: existingTx } = await admin
        .from("point_transactions")
        .select("student_id, amount, reference_key")
        .like("reference_key", `${baseRefKey}%`);

      const netAwardedByStudent = new Map<string, number>();
      const hasBaseRefByStudent = new Set<string>();

      for (const tx of existingTx ?? []) {
        if (
          tx.reference_key !== baseRefKey &&
          !tx.reference_key?.startsWith(`${baseRefKey}:adj:`)
        ) {
          continue;
        }
        netAwardedByStudent.set(
          tx.student_id,
          (netAwardedByStudent.get(tx.student_id) ?? 0) + tx.amount
        );
        if (tx.reference_key === baseRefKey) {
          hasBaseRefByStudent.add(tx.student_id);
        }
      }

      const pointRows: Array<{
        student_id: string;
        classroom_id: string;
        amount: number;
        source_type: "attendance";
        reason: string;
        reference_key: string;
        awarded_by: string;
      }> = [];

      const adjStamp = Date.now();
      for (const r of d.records) {
        const targetPts = rateByStatus[r.status];
        const prevNet = netAwardedByStudent.get(r.studentId) ?? 0;
        const delta = targetPts - prevNet;

        // Idempotent: skip when delta is 0 (no duplicate points on repeated saves)
        if (delta === 0) continue;

        const isAdjustment = hasBaseRefByStudent.has(r.studentId);
        const refKey = isAdjustment
          ? `${baseRefKey}:adj:${adjStamp}:${r.status}`
          : baseRefKey;
        const reason = isAdjustment
          ? `ปรับแต้มเช็กชื่อย้อนหลัง (${statusLabelMap[r.status]} • ${sessionInfo.session_date} คาบ ${sessionInfo.period_no})`
          : `เช็กชื่อ${statusLabelMap[r.status]} (${sessionInfo.session_date} คาบ ${sessionInfo.period_no})`;

        pointRows.push({
          student_id: r.studentId,
          classroom_id: d.classroomId,
          amount: delta,
          source_type: "attendance",
          reason,
          reference_key: refKey,
          awarded_by: access.profile.id,
        });
      }

      if (pointRows.length > 0) {
        // Inserting into point_transactions automatically updates the student_point_balances view (balance, total_earned)
        const { error: ptError } = await admin
          .from("point_transactions")
          .insert(pointRows);

        if (!ptError) {
          pointsAwardedCount = pointRows.length;
        } else if (ptError.code !== "42P01" && ptError.code !== "PGRST205") {
          console.warn("[saveAttendanceRecordsAction] Auto points warning:", ptError);
        }
      }
    }
  }

  revalidateClassroomPaths(d.classroomId);
  revalidatePath("/student/profile");
  const pointsSuffix =
    pointsAwardedCount > 0
      ? ` และแจกแต้มพิเศษอัตโนมัติให้นักเรียน ${pointsAwardedCount} คน`
      : "";
  return {
    success: `บันทึกการเช็คชื่อนักเรียน ${rows.length} คนเรียบร้อยแล้ว${pointsSuffix}`,
    pointsAwardedCount,
  };
}
