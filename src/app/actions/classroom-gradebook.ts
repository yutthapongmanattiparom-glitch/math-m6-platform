"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";
import {
  DEFAULT_GRADE_CATEGORIES,
  DEFAULT_GRADE_SCALE,
  DEFAULT_STANDARD_GRADE_ITEMS,
  round2,
} from "@/lib/classroom/gradebook";
import type { Json } from "@/types/database";

const saveConfigSchema = z.object({
  classroomId: z.string().uuid(),
  minAttendancePercent: z.coerce.number().min(0).max(100),
  showScoresToStudents: z.boolean(),
  categories: z
    .array(
      z.object({
        key: z.enum(["pre_midterm", "midterm", "pre_final", "final"]),
        label: z.string().trim().min(1).max(80),
        max_score: z.coerce.number().min(0).max(100),
      })
    )
    .length(4),
  gradeScale: z
    .array(
      z.object({
        grade: z.string().trim().min(1).max(10),
        min: z.coerce.number().min(0).max(100),
      })
    )
    .min(1),
});

const createGradeItemSchema = z.object({
  classroomId: z.string().uuid(),
  categoryKey: z.enum(["pre_midterm", "midterm", "pre_final", "final", "extra"]),
  title: z.string().trim().min(1, "กรุณากรอกชื่อช่องคะแนน").max(160),
  maxScore: z.coerce.number().min(0).max(1000),
});

const updateGradeItemSchema = createGradeItemSchema.extend({
  itemId: z.string().uuid(),
});

const deleteGradeItemSchema = z.object({
  classroomId: z.string().uuid(),
  itemId: z.string().uuid(),
});

const saveScoresBatchSchema = z.object({
  classroomId: z.string().uuid(),
  entries: z
    .array(
      z.object({
        gradeItemId: z.string().uuid(),
        studentId: z.string().uuid(),
        score: z.coerce.number().min(0).max(1000).nullable(),
        isRemedial: z.boolean().optional().default(false),
        note: z.string().trim().max(300).optional().default(""),
      })
    )
    .min(1),
});

const saveOverrideSchema = z.object({
  classroomId: z.string().uuid(),
  studentId: z.string().uuid(),
  specialStatus: z.enum(["none", "ร", "มส"]),
  remark: z.string().trim().max(300).optional().default(""),
});

const importAssessmentSchema = z.object({
  classroomId: z.string().uuid(),
  assessmentId: z.string().uuid("กรุณาเลือกชุดแบบทดสอบ"),
  gradeItemId: z.string().uuid("กรุณาเลือกช่องคะแนนปลายทาง"),
  mode: z.enum(["proportional", "direct"]),
  skipExistingOrRemedial: z.boolean().default(true),
});

function revalidateClassroomPaths(classroomId: string) {
  revalidatePath(`/teacher/classrooms/${classroomId}`);
  revalidatePath(`/student/classrooms/${classroomId}`);
}

function formatDbError(
  prefix: string,
  err: { code?: string; message?: string } | null
): string {
  if (!err) return prefix;
  const code = err.code ? `[${err.code}] ` : "";
  return `${prefix}: ${code}${err.message ?? "ไม่ทราบสาเหตุ"}`;
}

export async function initializeStandardGradebookAction(input: {
  classroomId: string;
  resetItems?: boolean;
}): Promise<{ error?: string; success?: string }> {
  const access = await assertCanManageClassroom(input.classroomId);
  if ("error" in access) return { error: access.error };

  const { error: cfgErr } = await access.supabase
    .from("classroom_grade_configs")
    .upsert(
      {
        classroom_id: input.classroomId,
        min_attendance_percent: 80,
        categories_json: DEFAULT_GRADE_CATEGORIES as unknown as Json,
        grade_scale_json: DEFAULT_GRADE_SCALE as unknown as Json,
      },
      { onConflict: "classroom_id" }
    );

  if (cfgErr) {
    return { error: formatDbError("ไม่สามารถตั้งค่าสมุดคะแนนได้", cfgErr) };
  }

  const { data: existingItems } = await access.supabase
    .from("classroom_grade_items")
    .select("id")
    .eq("classroom_id", input.classroomId);

  if ((existingItems?.length ?? 0) === 0 || input.resetItems) {
    if (input.resetItems && (existingItems?.length ?? 0) > 0) {
      await access.supabase
        .from("classroom_grade_items")
        .delete()
        .eq("classroom_id", input.classroomId);
    }

    const toInsert = DEFAULT_STANDARD_GRADE_ITEMS.map((item) => ({
      classroom_id: input.classroomId,
      category_key: item.category_key,
      title: item.title,
      max_score: item.max_score,
      sort_order: item.sort_order,
    }));

    const { error: itemsErr } = await access.supabase
      .from("classroom_grade_items")
      .insert(toInsert);

    if (itemsErr) {
      return {
        error: formatDbError("ไม่สามารถสร้างช่องคะแนนมาตรฐานได้", itemsErr),
      };
    }
  }

  revalidateClassroomPaths(input.classroomId);
  return {
    success: "ตั้งค่าโครงสร้างคะแนนมาตรฐาน 30-20-20-30 เรียบร้อยแล้ว",
  };
}

export async function saveGradeConfigAction(
  input: z.input<typeof saveConfigSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = saveConfigSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลตั้งค่าไม่ถูกต้อง",
    };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) return { error: access.error };

  const { error } = await access.supabase
    .from("classroom_grade_configs")
    .upsert(
      {
        classroom_id: d.classroomId,
        min_attendance_percent: d.minAttendancePercent,
        show_scores_to_students: d.showScoresToStudents,
        categories_json: d.categories as unknown as Json,
        grade_scale_json: d.gradeScale as unknown as Json,
      },
      { onConflict: "classroom_id" }
    );

  if (error) {
    return { error: formatDbError("ไม่สามารถบันทึกการตั้งค่าได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "บันทึกโครงสร้างคะแนนและเกณฑ์ตัดเกรดเรียบร้อยแล้ว" };
}

export async function createGradeItemAction(
  input: z.input<typeof createGradeItemSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = createGradeItemSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลช่องคะแนนไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) return { error: access.error };

  const { count } = await access.supabase
    .from("classroom_grade_items")
    .select("id", { count: "exact", head: true })
    .eq("classroom_id", d.classroomId)
    .eq("category_key", d.categoryKey);

  const { error } = await access.supabase.from("classroom_grade_items").insert({
    classroom_id: d.classroomId,
    category_key: d.categoryKey,
    title: d.title,
    max_score: d.maxScore,
    sort_order: (count ?? 0) + 1,
  });

  if (error) {
    return { error: formatDbError("ไม่สามารถเพิ่มช่องคะแนนได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: `เพิ่มช่องคะแนน "${d.title}" เรียบร้อยแล้ว` };
}

export async function updateGradeItemAction(
  input: z.input<typeof updateGradeItemSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = updateGradeItemSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลช่องคะแนนไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) return { error: access.error };

  const { error } = await access.supabase
    .from("classroom_grade_items")
    .update({
      category_key: d.categoryKey,
      title: d.title,
      max_score: d.maxScore,
    })
    .eq("id", d.itemId)
    .eq("classroom_id", d.classroomId);

  if (error) {
    return { error: formatDbError("ไม่สามารถแก้ไขช่องคะแนนได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "แก้ไขช่องคะแนนเรียบร้อยแล้ว" };
}

export async function deleteGradeItemAction(
  input: z.input<typeof deleteGradeItemSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = deleteGradeItemSchema.safeParse(input);
  if (!parsed.success) return { error: "ข้อมูลไม่ถูกต้อง" };

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) return { error: access.error };

  const { error } = await access.supabase
    .from("classroom_grade_items")
    .delete()
    .eq("id", d.itemId)
    .eq("classroom_id", d.classroomId);

  if (error) {
    return { error: formatDbError("ไม่สามารถลบช่องคะแนนได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "ลบช่องคะแนนเรียบร้อยแล้ว" };
}

export async function saveStudentScoresBatchAction(
  input: z.input<typeof saveScoresBatchSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = saveScoresBatchSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลคะแนนไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) return { error: access.error };

  const itemIds = Array.from(new Set(d.entries.map((e) => e.gradeItemId)));
  const [{ data: itemsData }, { data: existingData }] = await Promise.all([
    access.supabase
      .from("classroom_grade_items")
      .select("id, max_score")
      .eq("classroom_id", d.classroomId)
      .in("id", itemIds),
    access.supabase
      .from("classroom_student_scores")
      .select("grade_item_id, student_id, score, original_score, is_remedial")
      .eq("classroom_id", d.classroomId)
      .in("grade_item_id", itemIds),
  ]);

  const maxScoreByItem = new Map(
    (itemsData ?? []).map((i) => [i.id, Number(i.max_score)])
  );
  const existingMap = new Map(
    (existingData ?? []).map((r) => [`${r.grade_item_id}:${r.student_id}`, r])
  );

  const upsertRows = [];
  for (const entry of d.entries) {
    const itemMax = maxScoreByItem.get(entry.gradeItemId);
    if (
      itemMax !== undefined &&
      entry.score !== null &&
      entry.score > itemMax
    ) {
      return {
        error: `มีคะแนน (${entry.score}) เกินคะแนนเต็มของช่อง (${itemMax})`,
      };
    }

    const prev = existingMap.get(`${entry.gradeItemId}:${entry.studentId}`);
    const nextIsRemedial = entry.isRemedial;
    const originalScore = nextIsRemedial
      ? prev?.original_score ?? prev?.score ?? null
      : prev?.original_score ?? null;

    upsertRows.push({
      classroom_id: d.classroomId,
      grade_item_id: entry.gradeItemId,
      student_id: entry.studentId,
      score: entry.score !== null ? round2(entry.score) : null,
      original_score: originalScore,
      is_remedial: nextIsRemedial,
      source_type: nextIsRemedial ? ("remedial" as const) : ("manual" as const),
      note: entry.note || null,
      updated_by: access.profile.id,
    });
  }

  const { error } = await access.supabase
    .from("classroom_student_scores")
    .upsert(upsertRows, { onConflict: "grade_item_id,student_id" });

  if (error) {
    return { error: formatDbError("ไม่สามารถบันทึกคะแนนได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return {
    success: `บันทึกคะแนน (${upsertRows.length} รายการ) เรียบร้อยแล้ว`,
  };
}

export async function saveStudentGradeOverrideAction(
  input: z.input<typeof saveOverrideSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = saveOverrideSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) return { error: access.error };

  const { error } = await access.supabase
    .from("classroom_student_grade_overrides")
    .upsert(
      {
        classroom_id: d.classroomId,
        student_id: d.studentId,
        special_status: d.specialStatus,
        remark: d.remark || null,
        updated_by: access.profile.id,
      },
      { onConflict: "classroom_id,student_id" }
    );

  if (error) {
    return { error: formatDbError("ไม่สามารถบันทึกสถานะพิเศษได้", error) };
  }

  revalidateClassroomPaths(d.classroomId);
  return { success: "อัปเดตสถานะผลการเรียนเรียบร้อยแล้ว" };
}

export async function importAssessmentScoresToGradeItemAction(
  input: z.input<typeof importAssessmentSchema>
): Promise<{
  error?: string;
  success?: string;
  importedCount?: number;
  skippedCount?: number;
}> {
  const parsed = importAssessmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลนำเข้าไม่ถูกต้อง" };
  }

  const d = parsed.data;
  const access = await assertCanManageClassroom(d.classroomId);
  if ("error" in access) return { error: access.error };

  const [{ data: gradeItem }, { data: assessment }, { data: subs }, { data: existingScores }] =
    await Promise.all([
      access.supabase
        .from("classroom_grade_items")
        .select("id, title, max_score")
        .eq("id", d.gradeItemId)
        .eq("classroom_id", d.classroomId)
        .maybeSingle(),
      access.supabase
        .from("assessments")
        .select("id, title, classroom_id")
        .eq("id", d.assessmentId)
        .eq("classroom_id", d.classroomId)
        .maybeSingle(),
      access.supabase
        .from("submissions")
        .select("student_id, total_score, max_possible_score, status")
        .eq("assessment_id", d.assessmentId)
        .in("status", ["submitted", "ai_graded", "verified"]),
      access.supabase
        .from("classroom_student_scores")
        .select("student_id, score, is_remedial, source_type")
        .eq("classroom_id", d.classroomId)
        .eq("grade_item_id", d.gradeItemId),
    ]);

  if (!gradeItem) {
    return { error: "ไม่พบช่องคะแนนปลายทาง" };
  }
  if (!assessment) {
    return { error: "ไม่พบชุดแบบทดสอบในห้องเรียนนี้" };
  }

  const existingByStudent = new Map(
    (existingScores ?? []).map((r) => [r.student_id, r])
  );
  const itemMax = Number(gradeItem.max_score);

  const toUpsert = [];
  let skippedCount = 0;

  for (const sub of subs ?? []) {
    if (sub.total_score === null || sub.total_score === undefined) continue;
    const prev = existingByStudent.get(sub.student_id);
    if (
      d.skipExistingOrRemedial &&
      prev &&
      (prev.is_remedial ||
        prev.source_type === "manual" ||
        prev.source_type === "remedial")
    ) {
      skippedCount += 1;
      continue;
    }

    const rawScore = Number(sub.total_score);
    const maxPossible = Number(sub.max_possible_score ?? 0);

    let computed = rawScore;
    if (d.mode === "proportional" && maxPossible > 0 && itemMax > 0) {
      computed = round2((rawScore / maxPossible) * itemMax);
    } else {
      computed = round2(Math.min(rawScore, itemMax > 0 ? itemMax : rawScore));
    }

    toUpsert.push({
      classroom_id: d.classroomId,
      grade_item_id: d.gradeItemId,
      student_id: sub.student_id,
      score: computed,
      is_remedial: false,
      source_type: "assessment_import" as const,
      note: `นำเข้าจาก: ${assessment.title}`,
      updated_by: access.profile.id,
    });
  }

  if (toUpsert.length === 0) {
    return {
      error:
        skippedCount > 0
          ? `ข้ามทั้งหมด ${skippedCount} คน เนื่องจากมีคะแนนที่ครูแก้ไข/ซ่อมไว้แล้ว`
          : "ยังไม่มีนักเรียนส่งคำตอบที่มีคะแนนในชุดแบบทดสอบนี้",
    };
  }

  const { error } = await access.supabase
    .from("classroom_student_scores")
    .upsert(toUpsert, { onConflict: "grade_item_id,student_id" });

  if (error) {
    return { error: formatDbError("ไม่สามารถนำเข้าคะแนนได้", error) };
  }

  // Link assessment id on grade item for reference
  await access.supabase
    .from("classroom_grade_items")
    .update({ linked_assessment_id: d.assessmentId })
    .eq("id", d.gradeItemId)
    .eq("classroom_id", d.classroomId);

  revalidateClassroomPaths(d.classroomId);
  return {
    success: `นำเข้าคะแนนสำเร็จ ${toUpsert.length} คน${skippedCount > 0 ? ` (ข้าม ${skippedCount} คนที่มีคะแนนแก้ไข/ซ่อมไว้แล้ว)` : ""}`,
    importedCount: toUpsert.length,
    skippedCount,
  };
}
