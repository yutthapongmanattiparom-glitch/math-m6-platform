"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";
import {
  assignmentAttachmentSchema,
  computeSyncedGradeScore,
} from "@/lib/classroom/assignments";
import { validateSafeHttpsUrl } from "@/lib/resources/resource-url";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

const assignmentFormSchema = z.object({
  classroomId: z.string().uuid("รหัสห้องเรียนไม่ถูกต้อง"),
  title: z.string().trim().min(2, "กรุณากรอกชื่องาน (อย่างน้อย 2 ตัวอักษร)").max(200),
  descriptionMd: z.string().trim().max(5000).optional().default(""),
  dueAt: z.string().trim().nullable().optional().default(null),
  submissionType: z.enum([
    "online_file",
    "online_link_text",
    "online_any",
    "offline_paper",
  ]),
  maxScore: z.coerce.number().min(0, "คะแนนเต็มต้องไม่ติดลบ").max(1000),
  allowLate: z.boolean().default(true),
  allowResubmit: z.boolean().default(true),
  isPublished: z.boolean().default(true),
  gradeItemMode: z.enum(["none", "existing", "create"]).default("none"),
  gradeItemId: z.string().uuid().nullable().optional().default(null),
  newGradeCategory: z
    .enum(["pre_midterm", "pre_final", "extra"])
    .optional()
    .default("pre_midterm"),
  newGradeItemTitle: z.string().trim().max(200).optional().default(""),
  newGradeItemMaxScore: z.coerce.number().min(0).max(1000).optional(),
});

const updateAssignmentSchema = assignmentFormSchema.extend({
  assignmentId: z.string().uuid("รหัสงานไม่ถูกต้อง"),
});

const deleteAssignmentSchema = z.object({
  classroomId: z.string().uuid(),
  assignmentId: z.string().uuid(),
});

const gradeSubmissionSchema = z.object({
  classroomId: z.string().uuid(),
  assignmentId: z.string().uuid(),
  studentId: z.string().uuid(),
  actionType: z.enum(["grade", "return"]),
  score: z.coerce.number().min(0).max(1000).nullable().optional().default(null),
  feedback: z.string().trim().max(2000).optional().default(""),
});

const batchOfflineGradeSchema = z.object({
  classroomId: z.string().uuid(),
  assignmentId: z.string().uuid(),
  rows: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        submitted: z.boolean(),
        score: z.coerce.number().min(0).max(1000).nullable(),
        feedback: z.string().trim().max(500).optional().default(""),
      })
    )
    .min(1),
});

const studentSubmitSchema = z
  .object({
    classroomId: z.string().uuid(),
    assignmentId: z.string().uuid(),
    submissionText: z.string().trim().max(8000).optional().default(""),
    submissionLink: z.string().trim().max(1000).optional().default(""),
    attachments: z.array(assignmentAttachmentSchema).max(10).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.submissionLink) {
      const check = validateSafeHttpsUrl(data.submissionLink);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error ?? "ลิงก์ส่งงานต้องขึ้นต้นด้วย https://",
          path: ["submissionLink"],
        });
      }
    }
  });

function formatDbError(
  prefix: string,
  err: { code?: string; message?: string; details?: string | null } | null
): string {
  if (!err) return prefix;
  const code = err.code ? `[${err.code}] ` : "";
  const msg = err.message ?? "ไม่ทราบสาเหตุ";
  if (err.code === "42P01" || err.code === "PGRST205") {
    return `${prefix}: ${code}${msg} (กรุณารันไฟล์ SQL Migration 20260425_classroom_management_system.sql ใน Supabase SQL Editor ก่อน)`;
  }
  return `${prefix}: ${code}${msg}`;
}

function revalidateClassroomPaths(classroomId: string) {
  revalidatePath(`/teacher/classrooms/${classroomId}`);
  revalidatePath(`/student/classrooms/${classroomId}`);
}

function normalizeDueAt(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

async function resolveLinkedGradeItemId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: {
    classroomId: string;
    title: string;
    maxScore: number;
    gradeItemMode: "none" | "existing" | "create";
    gradeItemId: string | null;
    newGradeCategory: "pre_midterm" | "pre_final" | "extra";
    newGradeItemTitle: string;
    newGradeItemMaxScore?: number;
  }
): Promise<{ gradeItemId: string | null; error?: string }> {
  if (params.gradeItemMode === "none") {
    return { gradeItemId: null };
  }

  if (params.gradeItemMode === "existing") {
    return { gradeItemId: params.gradeItemId || null };
  }

  // Create a new grade item in the selected category
  const itemTitle = params.newGradeItemTitle.trim() || params.title;
  const itemMax =
    params.newGradeItemMaxScore !== undefined &&
    Number.isFinite(params.newGradeItemMaxScore)
      ? params.newGradeItemMaxScore
      : params.maxScore;

  const { data: createdItem, error } = await supabase
    .from("classroom_grade_items")
    .insert({
      classroom_id: params.classroomId,
      category_key: params.newGradeCategory,
      title: itemTitle,
      max_score: itemMax,
      sort_order: 0,
    })
    .select("id")
    .single();

  if (error || !createdItem) {
    return {
      gradeItemId: null,
      error: formatDbError("ไม่สามารถสร้างช่องคะแนนใหม่ได้", error),
    };
  }

  return { gradeItemId: createdItem.id };
}

async function syncScoreToGradebook(
  supabase: Awaited<ReturnType<typeof createClient>>,
  params: {
    classroomId: string;
    gradeItemId: string;
    studentId: string;
    rawScore: number;
    assignmentMaxScore: number;
    isRemedial: boolean;
    updatedBy: string;
  }
): Promise<{ error?: string }> {
  const [{ data: gradeItem }, { data: existingScore }] = await Promise.all([
    supabase
      .from("classroom_grade_items")
      .select("id, max_score")
      .eq("id", params.gradeItemId)
      .eq("classroom_id", params.classroomId)
      .maybeSingle(),
    supabase
      .from("classroom_student_scores")
      .select("score, original_score, is_remedial")
      .eq("grade_item_id", params.gradeItemId)
      .eq("student_id", params.studentId)
      .maybeSingle(),
  ]);

  if (!gradeItem) {
    return {};
  }

  const syncedScore = computeSyncedGradeScore(
    params.rawScore,
    params.assignmentMaxScore,
    Number(gradeItem.max_score)
  );

  const originalScore = params.isRemedial
    ? existingScore?.original_score ?? existingScore?.score ?? null
    : existingScore?.original_score ?? null;

  const { error } = await supabase.from("classroom_student_scores").upsert(
    {
      classroom_id: params.classroomId,
      grade_item_id: params.gradeItemId,
      student_id: params.studentId,
      score: syncedScore,
      original_score: originalScore,
      is_remedial: params.isRemedial || Boolean(existingScore?.is_remedial),
      source_type: params.isRemedial ? "remedial" : "assignment",
      updated_by: params.updatedBy,
    },
    { onConflict: "grade_item_id,student_id" }
  );

  if (error) {
    console.error("[syncScoreToGradebook] Upsert failed:", error);
    return { error: formatDbError("ซิงก์คะแนนเข้าสมุดคะแนนไม่สำเร็จ", error) };
  }

  return {};
}

export async function createAssignmentAction(
  input: z.input<typeof assignmentFormSchema>
): Promise<{ error?: string; success?: string; assignmentId?: string }> {
  const parsed = assignmentFormSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลงานไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const gradeRes = await resolveLinkedGradeItemId(access.supabase, {
    classroomId: d.classroomId,
    title: d.title,
    maxScore: d.maxScore,
    gradeItemMode: d.gradeItemMode,
    gradeItemId: d.gradeItemId,
    newGradeCategory: d.newGradeCategory,
    newGradeItemTitle: d.newGradeItemTitle,
    newGradeItemMaxScore: d.newGradeItemMaxScore,
  });

  if (gradeRes.error) {
    return { error: gradeRes.error };
  }

  const { data: created, error } = await access.supabase
    .from("classroom_assignments")
    .insert({
      classroom_id: d.classroomId,
      grade_item_id: gradeRes.gradeItemId,
      title: d.title,
      description_md: d.descriptionMd || null,
      due_at: normalizeDueAt(d.dueAt),
      submission_type: d.submissionType,
      max_score: d.maxScore,
      allow_late: d.allowLate,
      allow_resubmit: d.allowResubmit,
      is_published: d.isPublished,
      created_by: access.profile.id,
    })
    .select("id")
    .single();

  if (error || !created) {
    console.error("[createAssignmentAction] Insert failed:", error);
    return { error: formatDbError("ไม่สามารถสร้างงานที่มอบหมายได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return {
    success: "สร้างงานที่มอบหมายเรียบร้อยแล้ว",
    assignmentId: created.id,
  };
}

export async function updateAssignmentAction(
  input: z.input<typeof updateAssignmentSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = updateAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลงานไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const gradeRes = await resolveLinkedGradeItemId(access.supabase, {
    classroomId: d.classroomId,
    title: d.title,
    maxScore: d.maxScore,
    gradeItemMode: d.gradeItemMode,
    gradeItemId: d.gradeItemId,
    newGradeCategory: d.newGradeCategory,
    newGradeItemTitle: d.newGradeItemTitle,
    newGradeItemMaxScore: d.newGradeItemMaxScore,
  });

  if (gradeRes.error) {
    return { error: gradeRes.error };
  }

  const { error } = await access.supabase
    .from("classroom_assignments")
    .update({
      grade_item_id: gradeRes.gradeItemId,
      title: d.title,
      description_md: d.descriptionMd || null,
      due_at: normalizeDueAt(d.dueAt),
      submission_type: d.submissionType,
      max_score: d.maxScore,
      allow_late: d.allowLate,
      allow_resubmit: d.allowResubmit,
      is_published: d.isPublished,
    })
    .eq("id", d.assignmentId)
    .eq("classroom_id", d.classroomId);

  if (error) {
    console.error("[updateAssignmentAction] Update failed:", error);
    return { error: formatDbError("ไม่สามารถบันทึกการแก้ไขงานได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "บันทึกการแก้ไขงานเรียบร้อยแล้ว" };
}

export async function deleteAssignmentAction(input: {
  classroomId: string;
  assignmentId: string;
}): Promise<{ error?: string; success?: string }> {
  const parsed = deleteAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "ข้อมูลไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { error } = await access.supabase
    .from("classroom_assignments")
    .delete()
    .eq("id", d.assignmentId)
    .eq("classroom_id", d.classroomId);

  if (error) {
    console.error("[deleteAssignmentAction] Delete failed:", error);
    return { error: formatDbError("ไม่สามารถลบงานได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "ลบงานที่มอบหมายเรียบร้อยแล้ว" };
}

export async function gradeSubmissionAction(
  input: z.input<typeof gradeSubmissionSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = gradeSubmissionSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลคะแนนไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const [{ data: assignment }, { data: existingSub }] = await Promise.all([
    access.supabase
      .from("classroom_assignments")
      .select("id, max_score, grade_item_id")
      .eq("id", d.assignmentId)
      .eq("classroom_id", d.classroomId)
      .maybeSingle(),
    access.supabase
      .from("classroom_assignment_submissions")
      .select("id, is_remedial, status")
      .eq("assignment_id", d.assignmentId)
      .eq("student_id", d.studentId)
      .maybeSingle(),
  ]);

  if (!assignment) {
    return { error: "ไม่พบงานที่มอบหมายนี้" };
  }

  if (d.actionType === "grade") {
    if (d.score === null || d.score === undefined || !Number.isFinite(d.score)) {
      return { error: "กรุณาระบุคะแนนก่อนบันทึก" };
    }
    if (d.score > Number(assignment.max_score)) {
      return {
        error: `คะแนนต้องไม่เกินคะแนนเต็ม (${assignment.max_score} คะแนน)`,
      };
    }
  }

  const nowIso = new Date().toISOString();
  const isRemedial =
    Boolean(existingSub?.is_remedial) ||
    existingSub?.status === "remedial_submitted";

  const { error: upsertErr } = await access.supabase
    .from("classroom_assignment_submissions")
    .upsert(
      {
        assignment_id: d.assignmentId,
        classroom_id: d.classroomId,
        student_id: d.studentId,
        status: d.actionType === "return" ? "returned" : "graded",
        score: d.actionType === "grade" ? d.score : existingSub ? undefined : null,
        feedback: d.feedback || null,
        is_remedial: isRemedial,
        graded_at: nowIso,
        graded_by: access.profile.id,
      },
      { onConflict: "assignment_id,student_id" }
    );

  if (upsertErr) {
    console.error("[gradeSubmissionAction] Upsert failed:", upsertErr);
    return { error: formatDbError("ไม่สามารถบันทึกผลการตรวจได้", upsertErr) };
  }

  // Auto-sync score to gradebook if linked
  if (
    d.actionType === "grade" &&
    assignment.grade_item_id &&
    d.score !== null &&
    d.score !== undefined
  ) {
    const syncRes = await syncScoreToGradebook(access.supabase, {
      classroomId: d.classroomId,
      gradeItemId: assignment.grade_item_id,
      studentId: d.studentId,
      rawScore: d.score,
      assignmentMaxScore: Number(assignment.max_score),
      isRemedial,
      updatedBy: access.profile.id,
    });
    if (syncRes.error) {
      return { error: syncRes.error };
    }
  }

  revalidateClassroomPaths(d.classroomId);
  return {
    success:
      d.actionType === "return"
        ? "ส่งกลับงานให้นักเรียนแก้ไข/ส่งซ่อมเรียบร้อยแล้ว"
        : assignment.grade_item_id
          ? "บันทึกคะแนนและซิงก์เข้าสมุดคะแนนเรียบร้อยแล้ว"
          : "บันทึกคะแนนและข้อเสนอแนะเรียบร้อยแล้ว",
  };
}

export async function batchGradeOfflineAssignmentAction(
  input: z.input<typeof batchOfflineGradeSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = batchOfflineGradeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { data: assignment } = await access.supabase
    .from("classroom_assignments")
    .select("id, max_score, grade_item_id")
    .eq("id", d.assignmentId)
    .eq("classroom_id", d.classroomId)
    .maybeSingle();

  if (!assignment) {
    return { error: "ไม่พบงานที่มอบหมายนี้" };
  }

  const maxScore = Number(assignment.max_score);
  for (const row of d.rows) {
    if (row.score !== null && row.score > maxScore) {
      return { error: `มีคะแนนที่เกินคะแนนเต็ม (${maxScore} คะแนน)` };
    }
  }

  const nowIso = new Date().toISOString();
  const upsertRows = d.rows.map((row) => {
    const hasScore = row.score !== null;
    const status = hasScore
      ? ("graded" as const)
      : row.submitted
        ? ("submitted" as const)
        : ("assigned" as const);
    return {
      assignment_id: d.assignmentId,
      classroom_id: d.classroomId,
      student_id: row.studentId,
      status,
      score: row.score,
      feedback: row.feedback || null,
      submitted_at: row.submitted || hasScore ? nowIso : null,
      graded_at: hasScore ? nowIso : null,
      graded_by: hasScore ? access.profile.id : null,
    };
  });

  const { error } = await access.supabase
    .from("classroom_assignment_submissions")
    .upsert(upsertRows, { onConflict: "assignment_id,student_id" });

  if (error) {
    console.error("[batchGradeOfflineAssignmentAction] Upsert failed:", error);
    return { error: formatDbError("ไม่สามารถบันทึกคะแนนทั้งห้องได้", error) };
  }

  // Auto-sync graded rows to gradebook if linked
  if (assignment.grade_item_id) {
    for (const row of d.rows) {
      if (row.score !== null) {
        await syncScoreToGradebook(access.supabase, {
          classroomId: d.classroomId,
          gradeItemId: assignment.grade_item_id,
          studentId: row.studentId,
          rawScore: row.score,
          assignmentMaxScore: maxScore,
          isRemedial: false,
          updatedBy: access.profile.id,
        });
      }
    }
  }

  revalidateClassroomPaths(d.classroomId);
  return {
    success: assignment.grade_item_id
      ? `บันทึกงานกระดาษและซิงก์คะแนนเข้าสมุดคะแนน (${d.rows.length} คน) เรียบร้อยแล้ว`
      : `บันทึกงานกระดาษทั้งห้อง (${d.rows.length} คน) เรียบร้อยแล้ว`,
  };
}

export async function submitStudentAssignmentAction(
  input: z.input<typeof studentSubmitSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = studentSubmitSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลการส่งงานไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const [{ data: enrollment }, { data: assignment }, { data: existingSub }] =
    await Promise.all([
      supabase
        .from("classroom_enrollments")
        .select("classroom_id")
        .eq("classroom_id", d.classroomId)
        .eq("student_id", user.id)
        .eq("status", "active")
        .maybeSingle(),
      supabase
        .from("classroom_assignments")
        .select(
          "id, submission_type, due_at, allow_late, allow_resubmit, is_published"
        )
        .eq("id", d.assignmentId)
        .eq("classroom_id", d.classroomId)
        .eq("is_published", true)
        .maybeSingle(),
      supabase
        .from("classroom_assignment_submissions")
        .select("id, status, is_remedial")
        .eq("assignment_id", d.assignmentId)
        .eq("student_id", user.id)
        .maybeSingle(),
    ]);

  if (!enrollment) {
    return { error: "คุณไม่ได้ลงทะเบียนอยู่ในห้องเรียนนี้" };
  }

  if (!assignment) {
    return { error: "ไม่พบงานที่มอบหมาย หรือครูยังไม่ได้เผยแพร่งานนี้" };
  }

  if (assignment.submission_type === "offline_paper") {
    return { error: "งานนี้เป็นการส่งกระดาษในห้องเรียน ไม่ต้องส่งผ่านระบบออนไลน์" };
  }

  // Validate required content by submission_type
  const hasFiles = d.attachments.length > 0;
  const hasLinkOrText = Boolean(d.submissionLink || d.submissionText);

  if (assignment.submission_type === "online_file" && !hasFiles) {
    return { error: "กรุณาอัปโหลดไฟล์งานอย่างน้อย 1 ไฟล์ก่อนส่ง" };
  }
  if (assignment.submission_type === "online_link_text" && !hasLinkOrText) {
    return { error: "กรุณาแนบลิงก์หรือพิมพ์คำตอบก่อนส่ง" };
  }
  if (assignment.submission_type === "online_any" && !hasFiles && !hasLinkOrText) {
    return { error: "กรุณาอัปโหลดไฟล์ แนบลิงก์ หรือพิมพ์คำตอบอย่างน้อย 1 อย่าง" };
  }

  const now = new Date();
  const isPastDue = assignment.due_at ? now > new Date(assignment.due_at) : false;

  const isReturned = existingSub?.status === "returned";
  const isAlreadySubmittedOrGraded =
    existingSub &&
    ["submitted", "late", "graded", "remedial_submitted"].includes(
      existingSub.status
    );

  if (isAlreadySubmittedOrGraded && !assignment.allow_resubmit) {
    return { error: "งานนี้ไม่อนุญาตให้ส่งแก้ไขซ้ำ" };
  }

  if (!existingSub && isPastDue && !assignment.allow_late) {
    return { error: "เลยกำหนดส่งงานแล้ว และครูไม่ได้เปิดรับงานส่งช้า" };
  }

  const isRemedialResubmit =
    isReturned ||
    Boolean(existingSub?.is_remedial) ||
    Boolean(isAlreadySubmittedOrGraded && assignment.allow_resubmit);

  const nextStatus = isRemedialResubmit
    ? ("remedial_submitted" as const)
    : isPastDue
      ? ("late" as const)
      : ("submitted" as const);

  const { error } = await supabase
    .from("classroom_assignment_submissions")
    .upsert(
      {
        assignment_id: d.assignmentId,
        classroom_id: d.classroomId,
        student_id: user.id,
        status: nextStatus,
        submission_text: d.submissionText || null,
        submission_link: d.submissionLink || null,
        attachments_json: d.attachments as unknown as Json,
        is_remedial: isRemedialResubmit,
        submitted_at: now.toISOString(),
      },
      { onConflict: "assignment_id,student_id" }
    );

  if (error) {
    console.error("[submitStudentAssignmentAction] Upsert failed:", error);
    return { error: formatDbError("ไม่สามารถส่งงานได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return {
    success: isRemedialResubmit
      ? "ส่งงานซ่อม/ส่งแก้ไขเรียบร้อยแล้ว รอครูตรวจ"
      : isPastDue
        ? "ส่งงานเรียบร้อยแล้ว (บันทึกสถานะส่งช้า)"
        : "ส่งงานเรียบร้อยแล้ว",
  };
}
