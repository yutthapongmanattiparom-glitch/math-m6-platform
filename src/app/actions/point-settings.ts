"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  pointSettingsSchema,
  type PointSettingsInput,
  type PointSettingsValues,
} from "@/lib/validations/gamification";
import type { AttendanceStatus } from "@/types/database";

export interface PointSettingsModel extends PointSettingsValues {
  updatedAt: string | null;
  updatedByName: string | null;
}

export interface GetPointSettingsResult {
  settings: PointSettingsModel;
  migrationPending: boolean;
}

const DEFAULT_POINT_SETTINGS: PointSettingsModel = {
  presentPoints: 5,
  latePoints: 2,
  excusedPoints: 0,
  absentPoints: 0,
  updatedAt: null,
  updatedByName: null,
};

function pointsForStatus(
  status: AttendanceStatus,
  settings: PointSettingsValues
): number {
  switch (status) {
    case "present":
      return settings.presentPoints;
    case "late":
      return settings.latePoints;
    case "excused":
      return settings.excusedPoints;
    case "absent":
      return settings.absentPoints;
  }
}

function attendanceStatusLabel(status: AttendanceStatus): string {
  switch (status) {
    case "present":
      return "มาเรียน";
    case "late":
      return "มาสาย";
    case "excused":
      return "ลา";
    case "absent":
      return "ขาดเรียน";
  }
}

export async function getPointSettings(): Promise<GetPointSettingsResult> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gamification_point_settings")
    .select(
      "present_points, late_points, excused_points, absent_points, updated_by, updated_at"
    )
    .eq("id", "default")
    .maybeSingle();

  if (error) {
    const migrationPending =
      error.code === "42P01" || error.code === "PGRST205";
    return {
      settings: DEFAULT_POINT_SETTINGS,
      migrationPending,
    };
  }

  if (!data) {
    return {
      settings: DEFAULT_POINT_SETTINGS,
      migrationPending: false,
    };
  }

  let updatedByName: string | null = null;
  if (data.updated_by) {
    const { data: updater } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", data.updated_by)
      .maybeSingle();
    updatedByName = updater?.full_name ?? null;
  }

  return {
    settings: {
      presentPoints: data.present_points,
      latePoints: data.late_points,
      excusedPoints: data.excused_points,
      absentPoints: data.absent_points,
      updatedAt: data.updated_at,
      updatedByName,
    },
    migrationPending: false,
  };
}

export async function updatePointSettings(
  data: PointSettingsInput
): Promise<{
  error?: string;
  success?: string;
  settings?: PointSettingsModel;
}> {
  const parsed = pointSettingsSchema.safeParse(data);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลการตั้งค่าแต้มไม่ถูกต้อง",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("id, school_id, role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (!callerProfile || callerProfile.role !== "admin") {
    return {
      error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถตั้งค่าแต้มได้",
    };
  }

  const values = parsed.data;
  const nowIso = new Date().toISOString();

  // Read previous values for audit log
  const { data: previous } = await supabase
    .from("gamification_point_settings")
    .select("present_points, late_points, excused_points, absent_points")
    .eq("id", "default")
    .maybeSingle();

  const { data: saved, error: upsertError } = await supabase
    .from("gamification_point_settings")
    .upsert(
      {
        id: "default",
        present_points: values.presentPoints,
        late_points: values.latePoints,
        excused_points: values.excusedPoints,
        absent_points: values.absentPoints,
        updated_by: callerProfile.id,
        updated_at: nowIso,
      },
      { onConflict: "id" }
    )
    .select("*")
    .single();

  if (upsertError || !saved) {
    console.error("[updatePointSettings] Upsert failed:", upsertError);
    if (upsertError?.code === "42P01" || upsertError?.code === "PGRST205") {
      return {
        error:
          "ไม่พบตาราง gamification_point_settings กรุณารันไฟล์ SQL Migration 20260502_gamification_point_settings.sql ใน Supabase SQL Editor ก่อน",
      };
    }
    return { error: "ไม่สามารถบันทึกการตั้งค่าแต้มได้ กรุณาลองใหม่อีกครั้ง" };
  }

  const admin = createAdminClient();
  await admin.from("audit_logs").insert({
    school_id: callerProfile.school_id,
    actor_id: callerProfile.id,
    action: "UPDATE_POINT_SETTINGS",
    target_table: "gamification_point_settings",
    target_id: null,
    metadata_json: {
      previous: previous ?? null,
      next: {
        present_points: saved.present_points,
        late_points: saved.late_points,
        excused_points: saved.excused_points,
        absent_points: saved.absent_points,
      },
    },
  });

  revalidatePath("/admin/points");
  return {
    success: "บันทึกการตั้งค่าแต้มเรียบร้อยแล้ว",
    settings: {
      presentPoints: saved.present_points,
      latePoints: saved.late_points,
      excusedPoints: saved.excused_points,
      absentPoints: saved.absent_points,
      updatedAt: saved.updated_at,
      updatedByName: callerProfile.full_name,
    },
  };
}

export interface BackfillSummaryStats {
  totalAttendanceRows: number;
  unrewardedRows: number;
  estimatedPoints: number;
}

export async function getAttendanceBackfillSummary(): Promise<BackfillSummaryStats> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { totalAttendanceRows: 0, unrewardedRows: 0, estimatedPoints: 0 };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!callerProfile || callerProfile.role !== "admin") {
    return { totalAttendanceRows: 0, unrewardedRows: 0, estimatedPoints: 0 };
  }

  const { settings } = await getPointSettings();
  const admin = createAdminClient();

  const { data: schoolClassrooms } = await admin
    .from("classrooms")
    .select("id")
    .eq("school_id", callerProfile.school_id);

  const classroomIds = (schoolClassrooms ?? []).map((c) => c.id);
  if (classroomIds.length === 0) {
    return { totalAttendanceRows: 0, unrewardedRows: 0, estimatedPoints: 0 };
  }

  const [{ data: records }, { data: existingTx }] = await Promise.all([
    admin
      .from("classroom_attendance_records")
      .select("session_id, student_id, status")
      .in("classroom_id", classroomIds),
    admin
      .from("point_transactions")
      .select("student_id, reference_key")
      .like("reference_key", "attendance:%"),
  ]);

  const rewardedPairs = new Set<string>();
  for (const tx of existingTx ?? []) {
    if (!tx.reference_key) continue;
    // reference_key is either `attendance:<sessionId>` or `attendance:<sessionId>:adj:...`
    const parts = tx.reference_key.split(":");
    const sessionId = parts[1];
    if (sessionId) {
      rewardedPairs.add(`${sessionId}:${tx.student_id}`);
    }
  }

  let unrewardedRows = 0;
  let estimatedPoints = 0;
  for (const r of records ?? []) {
    const key = `${r.session_id}:${r.student_id}`;
    if (rewardedPairs.has(key)) continue;
    const pts = pointsForStatus(r.status as AttendanceStatus, settings);
    if (pts > 0) {
      unrewardedRows += 1;
      estimatedPoints += pts;
    }
  }

  return {
    totalAttendanceRows: (records ?? []).length,
    unrewardedRows,
    estimatedPoints,
  };
}

export async function backfillAttendancePointsAction(): Promise<{
  error?: string;
  success?: string;
  awardedCount?: number;
  totalPoints?: number;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!callerProfile || callerProfile.role !== "admin") {
    return {
      error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถปรับแต้มย้อนหลังได้",
    };
  }

  const { settings } = await getPointSettings();
  const admin = createAdminClient();

  const { data: schoolClassrooms } = await admin
    .from("classrooms")
    .select("id")
    .eq("school_id", callerProfile.school_id);

  const classroomIds = (schoolClassrooms ?? []).map((c) => c.id);
  if (classroomIds.length === 0) {
    return {
      success: "ไม่พบห้องเรียนในโรงเรียนสำหรับปรับแต้มย้อนหลัง",
      awardedCount: 0,
      totalPoints: 0,
    };
  }

  const [{ data: sessions }, { data: records }, { data: existingTx }] =
    await Promise.all([
      admin
        .from("classroom_attendance_sessions")
        .select("id, session_date, period_no")
        .in("classroom_id", classroomIds),
      admin
        .from("classroom_attendance_records")
        .select("session_id, classroom_id, student_id, status")
        .in("classroom_id", classroomIds),
      admin
        .from("point_transactions")
        .select("student_id, reference_key")
        .like("reference_key", "attendance:%"),
    ]);

  const sessionMap = new Map(
    (sessions ?? []).map((s) => [
      s.id,
      { date: s.session_date, periodNo: s.period_no },
    ])
  );

  const rewardedPairs = new Set<string>();
  for (const tx of existingTx ?? []) {
    if (!tx.reference_key) continue;
    const parts = tx.reference_key.split(":");
    const sessionId = parts[1];
    if (sessionId) {
      rewardedPairs.add(`${sessionId}:${tx.student_id}`);
    }
  }

  const rowsToInsert: Array<{
    student_id: string;
    classroom_id: string;
    amount: number;
    source_type: "attendance";
    reason: string;
    reference_key: string;
    awarded_by: string;
  }> = [];

  let totalPoints = 0;

  for (const rec of records ?? []) {
    const pairKey = `${rec.session_id}:${rec.student_id}`;
    if (rewardedPairs.has(pairKey)) continue;

    const status = rec.status as AttendanceStatus;
    const pts = pointsForStatus(status, settings);
    if (pts <= 0) continue;

    const sess = sessionMap.get(rec.session_id);
    const sessionSuffix = sess
      ? ` (${sess.date} คาบ ${sess.periodNo})`
      : "";

    rowsToInsert.push({
      student_id: rec.student_id,
      classroom_id: rec.classroom_id,
      amount: pts,
      source_type: "attendance",
      reason: `ปรับแต้มเช็กชื่อย้อนหลัง: ${attendanceStatusLabel(status)}${sessionSuffix}`,
      reference_key: `attendance:${rec.session_id}`,
      awarded_by: callerProfile.id,
    });
    totalPoints += pts;
    rewardedPairs.add(pairKey);
  }

  if (rowsToInsert.length === 0) {
    return {
      success: "รายการเช็กชื่อทั้งหมดได้รับแต้มครบถ้วนแล้ว ไม่มีรายการค้างแจก",
      awardedCount: 0,
      totalPoints: 0,
    };
  }

  // Insert in chunks of 200 for reliability
  const chunkSize = 200;
  for (let i = 0; i < rowsToInsert.length; i += chunkSize) {
    const chunk = rowsToInsert.slice(i, i + chunkSize);
    const { error: insertError } = await admin
      .from("point_transactions")
      .insert(chunk);

    if (insertError) {
      console.error("[backfillAttendancePointsAction] Insert failed:", insertError);
      return {
        error: "เกิดข้อผิดพลาดระหว่างบันทึกแต้มย้อนหลัง กรุณาลองใหม่อีกครั้ง",
      };
    }
  }

  await admin.from("audit_logs").insert({
    school_id: callerProfile.school_id,
    actor_id: callerProfile.id,
    action: "BACKFILL_ATTENDANCE_POINTS",
    target_table: "point_transactions",
    target_id: null,
    metadata_json: {
      awarded_count: rowsToInsert.length,
      total_points: totalPoints,
      settings_used: {
        present_points: settings.presentPoints,
        late_points: settings.latePoints,
        excused_points: settings.excusedPoints,
        absent_points: settings.absentPoints,
      },
    },
  });

  revalidatePath("/admin/points");
  revalidatePath("/student/profile");
  for (const cid of classroomIds) {
    revalidatePath(`/teacher/classrooms/${cid}`);
  }

  return {
    success: `ปรับแต้มย้อนหลังสำเร็จ ${rowsToInsert.length.toLocaleString("th-TH")} รายการ (รวม +${totalPoints.toLocaleString("th-TH")} แต้ม)`,
    awardedCount: rowsToInsert.length,
    totalPoints,
  };
}
