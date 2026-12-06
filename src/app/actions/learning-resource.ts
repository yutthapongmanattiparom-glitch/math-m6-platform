"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { validateSafeHttpsUrl } from "@/lib/resources/resource-url";
import { deleteAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

const resourceInputSchema = z
  .object({
    category: z.enum(["study_material", "enrichment_exam"]),
    title: z.string().trim().min(2, "กรุณากรอกชื่อเอกสาร").max(200),
    description: z.string().trim().max(2000).optional().default(""),
    topicId: z.string().uuid().nullable().optional().default(null),
    sourceTag: z.string().trim().max(80).optional().default(""),
    fileSourceType: z.enum(["link", "drive_upload"]),
    fileUrl: z.string().trim().nullable().optional().default(null),
    driveFileId: z.string().trim().nullable().optional().default(null),
    fileName: z.string().trim().nullable().optional().default(null),
    fileMimeType: z.string().trim().nullable().optional().default(null),
    fileSizeBytes: z.number().int().nonnegative().nullable().optional().default(null),
    hasSolution: z.boolean().default(false),
    showSolution: z.boolean().default(false),
    solutionSourceType: z.enum(["link", "drive_upload"]).nullable().optional().default(null),
    solutionUrl: z.string().trim().nullable().optional().default(null),
    solutionDriveFileId: z.string().trim().nullable().optional().default(null),
    solutionFileName: z.string().trim().nullable().optional().default(null),
    solutionMimeType: z.string().trim().nullable().optional().default(null),
    visibilityScope: z.enum(["all_school", "selected_classrooms"]).default("all_school"),
    classroomIds: z.array(z.string().uuid()).default([]),
    isPublished: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.fileSourceType === "link") {
      const check = validateSafeHttpsUrl(data.fileUrl ?? "");
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error ?? "ลิงก์เอกสารหลักไม่ถูกต้อง",
          path: ["fileUrl"],
        });
      }
    } else if (!data.driveFileId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "กรุณาอัปโหลดไฟล์เอกสารหลักก่อนบันทึก",
        path: ["driveFileId"],
      });
    }

    if (data.hasSolution) {
      if (data.solutionSourceType === "link") {
        const check = validateSafeHttpsUrl(data.solutionUrl ?? "");
        if (!check.valid) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `ไฟล์เฉลย: ${check.error ?? "ลิงก์ไม่ถูกต้อง"}`,
            path: ["solutionUrl"],
          });
        }
      } else if (data.solutionSourceType === "drive_upload") {
        if (!data.solutionDriveFileId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "กรุณาอัปโหลดไฟล์เฉลยก่อนบันทึก",
            path: ["solutionDriveFileId"],
          });
        }
      } else {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "กรุณาเลือกวิธีแนบไฟล์เฉลย",
          path: ["solutionSourceType"],
        });
      }
    }

    if (
      data.visibilityScope === "selected_classrooms" &&
      data.classroomIds.length === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "กรุณาเลือกอย่างน้อย 1 ห้องเรียนที่อนุญาตให้มองเห็นเอกสารนี้",
        path: ["classroomIds"],
      });
    }
  });

export type LearningResourceInput = z.infer<typeof resourceInputSchema>;

async function getAdminOnlyAuth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" as const };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    return {
      error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถจัดการคลังเอกสารได้" as const,
    };
  }

  if (!profile.school_id) {
    return {
      error: "ไม่พบข้อมูลโรงเรียน (school_id) ของบัญชีผู้ดูแลระบบ" as const,
    };
  }

  return { supabase, profile };
}

function formatSupabaseDbError(
  prefix: string,
  err: {
    code?: string;
    message?: string;
    details?: string | null;
    hint?: string | null;
  } | null
): string {
  if (!err) return prefix;

  const code = err.code ? `[${err.code}] ` : "";
  const message = err.message ?? "ไม่ทราบสาเหตุ";
  const details = err.details ? ` — ${err.details}` : "";

  if (err.code === "42P01" || err.code === "PGRST205") {
    return `${prefix}: ${code}${message} (กรุณาตรวจสอบว่ารันไฟล์ SQL Migration 20260424_learning_resources.sql ใน Supabase SQL Editor แล้ว)`;
  }

  if (err.code === "42501") {
    return `${prefix}: ${code}${message}${details} (ติดสิทธิ์ RLS ของตาราง learning_resources กรุณาตรวจสอบว่าบัญชีมี role = 'admin' และรัน Policy ล่าสุดแล้ว)`;
  }

  return `${prefix}: ${code}${message}${details}`;
}

function revalidateResourcePaths() {
  revalidatePath("/teacher/materials");
  revalidatePath("/teacher/enrichment-exams");
  revalidatePath("/student/materials");
  revalidatePath("/student/enrichment-exams");
}

export async function createLearningResourceAction(
  input: LearningResourceInput
): Promise<{ error?: string; success?: string; resourceId?: string }> {
  const auth = await getAdminOnlyAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = resourceInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลเอกสารไม่ถูกต้อง",
    };
  }

  const d = parsed.data;
  const { data: created, error: insertError } = await auth.supabase
    .from("learning_resources")
    .insert({
      school_id: auth.profile.school_id,
      created_by: auth.profile.id,
      category: d.category,
      title: d.title,
      description: d.description || null,
      topic_id: d.topicId || null,
      source_tag: d.sourceTag || null,
      file_source_type: d.fileSourceType,
      file_url: d.fileSourceType === "link" ? d.fileUrl : null,
      drive_file_id: d.fileSourceType === "drive_upload" ? d.driveFileId : null,
      file_name: d.fileName || null,
      file_mime_type: d.fileMimeType || null,
      file_size_bytes: d.fileSizeBytes ?? null,
      has_solution: d.hasSolution,
      show_solution: d.hasSolution ? d.showSolution : false,
      solution_source_type: d.hasSolution ? d.solutionSourceType : null,
      solution_url:
        d.hasSolution && d.solutionSourceType === "link" ? d.solutionUrl : null,
      solution_drive_file_id:
        d.hasSolution && d.solutionSourceType === "drive_upload"
          ? d.solutionDriveFileId
          : null,
      solution_file_name: d.hasSolution ? d.solutionFileName : null,
      solution_mime_type: d.hasSolution ? d.solutionMimeType : null,
      visibility_scope: d.visibilityScope,
      is_published: d.isPublished,
    })
    .select("id")
    .single();

  if (insertError || !created) {
    console.error("[createLearningResourceAction] Insert failed:", insertError);
    return {
      error: formatSupabaseDbError(
        "ไม่สามารถบันทึกเอกสารลงฐานข้อมูลได้",
        insertError
      ),
    };
  }

  if (d.visibilityScope === "selected_classrooms" && d.classroomIds.length > 0) {
    const mappings = d.classroomIds.map((classroomId) => ({
      resource_id: created.id,
      classroom_id: classroomId,
    }));
    const { error: mapError } = await auth.supabase
      .from("learning_resource_classrooms")
      .insert(mappings);

    if (mapError) {
      console.error("[createLearningResourceAction] Classroom map failed:", mapError);
      return {
        error: formatSupabaseDbError(
          "บันทึกเอกสารหลักแล้ว แต่ไม่สามารถกำหนดสิทธิ์ห้องเรียนได้",
          mapError
        ),
        resourceId: created.id,
      };
    }
  }

  revalidateResourcePaths();
  return { success: "เพิ่มเอกสารเข้าคลังเรียบร้อยแล้ว", resourceId: created.id };
}

export async function updateLearningResourceAction(
  resourceId: string,
  input: LearningResourceInput
): Promise<{ error?: string; success?: string }> {
  const auth = await getAdminOnlyAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = resourceInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลเอกสารไม่ถูกต้อง",
    };
  }

  const d = parsed.data;
  const { error: updateError } = await auth.supabase
    .from("learning_resources")
    .update({
      title: d.title,
      description: d.description || null,
      topic_id: d.topicId || null,
      source_tag: d.sourceTag || null,
      file_source_type: d.fileSourceType,
      file_url: d.fileSourceType === "link" ? d.fileUrl : null,
      drive_file_id: d.fileSourceType === "drive_upload" ? d.driveFileId : null,
      file_name: d.fileName || null,
      file_mime_type: d.fileMimeType || null,
      file_size_bytes: d.fileSizeBytes ?? null,
      has_solution: d.hasSolution,
      show_solution: d.hasSolution ? d.showSolution : false,
      solution_source_type: d.hasSolution ? d.solutionSourceType : null,
      solution_url:
        d.hasSolution && d.solutionSourceType === "link" ? d.solutionUrl : null,
      solution_drive_file_id:
        d.hasSolution && d.solutionSourceType === "drive_upload"
          ? d.solutionDriveFileId
          : null,
      solution_file_name: d.hasSolution ? d.solutionFileName : null,
      solution_mime_type: d.hasSolution ? d.solutionMimeType : null,
      visibility_scope: d.visibilityScope,
      is_published: d.isPublished,
    })
    .eq("id", resourceId)
    .eq("school_id", auth.profile.school_id);

  if (updateError) {
    console.error("[updateLearningResourceAction] Update failed:", updateError);
    return {
      error: formatSupabaseDbError("ไม่สามารถอัปเดตเอกสารได้", updateError),
    };
  }

  const { error: deleteMapError } = await auth.supabase
    .from("learning_resource_classrooms")
    .delete()
    .eq("resource_id", resourceId);

  if (deleteMapError) {
    console.error(
      "[updateLearningResourceAction] Delete classroom maps failed:",
      deleteMapError
    );
    return {
      error: formatSupabaseDbError(
        "ไม่สามารถอัปเดตสิทธิ์ห้องเรียนของเอกสารได้",
        deleteMapError
      ),
    };
  }

  if (d.visibilityScope === "selected_classrooms" && d.classroomIds.length > 0) {
    const mappings = d.classroomIds.map((classroomId) => ({
      resource_id: resourceId,
      classroom_id: classroomId,
    }));
    const { error: insertMapError } = await auth.supabase
      .from("learning_resource_classrooms")
      .insert(mappings);

    if (insertMapError) {
      console.error(
        "[updateLearningResourceAction] Insert classroom maps failed:",
        insertMapError
      );
      return {
        error: formatSupabaseDbError(
          "บันทึกเอกสารแล้ว แต่ไม่สามารถบันทึกสิทธิ์ห้องเรียนได้",
          insertMapError
        ),
      };
    }
  }

  revalidateResourcePaths();
  return { success: "บันทึกการแก้ไขเอกสารเรียบร้อยแล้ว" };
}

export async function deleteLearningResourceAction(
  resourceId: string
): Promise<{ error?: string; success?: string }> {
  const auth = await getAdminOnlyAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: existing } = await auth.supabase
    .from("learning_resources")
    .select("id, drive_file_id, solution_drive_file_id")
    .eq("id", resourceId)
    .eq("school_id", auth.profile.school_id)
    .maybeSingle();

  if (!existing) {
    return { error: "ไม่พบเอกสารที่ต้องการลบ" };
  }

  const fileIds = [
    existing.drive_file_id,
    existing.solution_drive_file_id,
  ].filter((id): id is string => Boolean(id));

  for (const fileId of fileIds) {
    try {
      await deleteAnswerImageFromDrive(fileId);
    } catch (err) {
      console.warn("[deleteLearningResourceAction] Drive cleanup warning:", err);
    }
  }

  const { error } = await auth.supabase
    .from("learning_resources")
    .delete()
    .eq("id", resourceId)
    .eq("school_id", auth.profile.school_id);

  if (error) {
    console.error("[deleteLearningResourceAction] Delete failed:", error);
    return {
      error: formatSupabaseDbError("ไม่สามารถลบเอกสารได้", error),
    };
  }

  revalidateResourcePaths();
  return { success: "ลบเอกสารเรียบร้อยแล้ว" };
}

export async function toggleResourcePublishedAction(
  resourceId: string,
  nextPublished: boolean
): Promise<{ error?: string; success?: string }> {
  const auth = await getAdminOnlyAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("learning_resources")
    .update({ is_published: nextPublished })
    .eq("id", resourceId)
    .eq("school_id", auth.profile.school_id);

  if (error) {
    return {
      error: formatSupabaseDbError("ไม่สามารถเปลี่ยนสถานะการเผยแพร่ได้", error),
    };
  }

  revalidateResourcePaths();
  return {
    success: nextPublished ? "เผยแพร่เอกสารแล้ว" : "ซ่อนเอกสารจากนักเรียนแล้ว",
  };
}

export async function toggleResourceSolutionVisibleAction(
  resourceId: string,
  nextShowSolution: boolean
): Promise<{ error?: string; success?: string }> {
  const auth = await getAdminOnlyAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("learning_resources")
    .update({ show_solution: nextShowSolution })
    .eq("id", resourceId)
    .eq("school_id", auth.profile.school_id);

  if (error) {
    return {
      error: formatSupabaseDbError("ไม่สามารถเปลี่ยนสถานะการเปิดเฉลยได้", error),
    };
  }

  revalidateResourcePaths();
  return {
    success: nextShowSolution
      ? "เปิดให้นักเรียนดูเฉลยแล้ว"
      : "ซ่อนเฉลยจากนักเรียนแล้ว",
  };
}
