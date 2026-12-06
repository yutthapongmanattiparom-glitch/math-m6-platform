"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createTopicSchema, lessonSchema } from "@/lib/validations/lesson";
import type { Json, TopicRow } from "@/types/database";

export interface TopicActionState {
  error?: string;
  success?: string;
  topic?: TopicRow;
}

export interface LessonActionState {
  error?: string;
  success?: string;
}

function formatDbError(
  baseMessage: string,
  error: { code?: string; message?: string; details?: string | null }
): string {
  if (process.env.NODE_ENV !== "development") {
    return baseMessage;
  }
  const parts = [error.code, error.message, error.details].filter(Boolean);
  return parts.length > 0 ? `${baseMessage} (${parts.join(" — ")})` : baseMessage;
}

async function getTeacherProfile() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { supabase, error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" as const };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    console.error("[lessonActions] Failed to load profile:", {
      userId: user.id,
      code: profileError?.code,
      message: profileError?.message,
    });
    return { supabase, error: "ไม่พบข้อมูลโปรไฟล์ผู้ใช้งาน" as const };
  }

  if (profile.role !== "teacher" && profile.role !== "admin") {
    return {
      supabase,
      error: "เฉพาะครูหรือผู้ดูแลระบบเท่านั้นที่สามารถจัดการบทเรียนได้" as const,
    };
  }

  return { supabase, profile };
}

export async function createTopicAction(
  _prevState: TopicActionState,
  formData: FormData
): Promise<TopicActionState> {
  const auth = await getTeacherProfile();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = createTopicSchema.safeParse({
    track: formData.get("track"),
    chapterOrder: formData.get("chapterOrder"),
    title: formData.get("title"),
    ipstCode: formData.get("ipstCode"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลหัวข้อบทเรียนไม่ถูกต้อง",
    };
  }

  const { track, chapterOrder, title, ipstCode } = parsed.data;

  const { data, error } = await auth.supabase
    .from("topics")
    .insert({
      school_id: auth.profile.school_id,
      track,
      chapter_order: chapterOrder,
      title,
      ipst_code: ipstCode,
    })
    .select("*")
    .single();

  if (error || !data) {
    console.error("[createTopicAction] Failed to insert topic:", {
      schoolId: auth.profile.school_id,
      role: auth.profile.role,
      code: error?.code,
      message: error?.message,
      details: error?.details,
    });
    return {
      error: error
        ? formatDbError("ไม่สามารถสร้างหัวข้อบทเรียนได้", error)
        : "ไม่สามารถสร้างหัวข้อบทเรียนได้",
    };
  }

  revalidatePath("/teacher/lessons");
  revalidatePath("/teacher/lessons/new");
  return {
    success: `สร้างบท "${data.title}" เรียบร้อยแล้ว`,
    topic: data,
  };
}

function parseInteractiveEmbedsField(raw: FormDataEntryValue | null): unknown[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function createLessonAction(
  _prevState: LessonActionState,
  formData: FormData
): Promise<LessonActionState> {
  const auth = await getTeacherProfile();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = lessonSchema.safeParse({
    topicId: formData.get("topicId"),
    title: formData.get("title"),
    contentMdLatex: formData.get("contentMdLatex"),
    interactiveEmbedUrl: formData.get("interactiveEmbedUrl"),
    interactiveEmbeds: parseInteractiveEmbedsField(
      formData.get("interactiveEmbedsJson")
    ),
    videoUrl: formData.get("videoUrl"),
    orderIndex: formData.get("orderIndex") ?? 0,
    isPublished: formData.get("isPublished") === "true",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลบทเรียนไม่ถูกต้อง",
    };
  }

  const {
    topicId,
    title,
    contentMdLatex,
    interactiveEmbedUrl,
    interactiveEmbeds,
    videoUrl,
    orderIndex,
    isPublished,
  } = parsed.data;

  const { data, error } = await auth.supabase
    .from("lessons")
    .insert({
      topic_id: topicId,
      author_id: auth.profile.id,
      title,
      content_md_latex: contentMdLatex,
      interactive_embed_url:
        interactiveEmbedUrl ?? interactiveEmbeds[0]?.url ?? null,
      interactive_embeds_json: interactiveEmbeds as unknown as Json,
      video_url: videoUrl,
      order_index: orderIndex,
      is_published: isPublished,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createLessonAction] Failed to insert lesson:", {
      topicId,
      authorId: auth.profile.id,
      code: error?.code,
      message: error?.message,
      details: error?.details,
    });
    return {
      error: error
        ? formatDbError("ไม่สามารถบันทึกบทเรียนได้", error)
        : "ไม่สามารถบันทึกบทเรียนได้",
    };
  }

  revalidatePath("/teacher/lessons");
  revalidatePath("/student/lessons");
  redirect(`/teacher/lessons/${data.id}/edit?saved=1`);
}

export async function updateLessonAction(
  lessonId: string,
  _prevState: LessonActionState,
  formData: FormData
): Promise<LessonActionState> {
  const auth = await getTeacherProfile();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = lessonSchema.safeParse({
    topicId: formData.get("topicId"),
    title: formData.get("title"),
    contentMdLatex: formData.get("contentMdLatex"),
    interactiveEmbedUrl: formData.get("interactiveEmbedUrl"),
    interactiveEmbeds: parseInteractiveEmbedsField(
      formData.get("interactiveEmbedsJson")
    ),
    videoUrl: formData.get("videoUrl"),
    orderIndex: formData.get("orderIndex") ?? 0,
    isPublished: formData.get("isPublished") === "true",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลบทเรียนไม่ถูกต้อง",
    };
  }

  const {
    topicId,
    title,
    contentMdLatex,
    interactiveEmbedUrl,
    interactiveEmbeds,
    videoUrl,
    orderIndex,
    isPublished,
  } = parsed.data;

  const { error } = await auth.supabase
    .from("lessons")
    .update({
      topic_id: topicId,
      title,
      content_md_latex: contentMdLatex,
      interactive_embed_url:
        interactiveEmbedUrl ?? interactiveEmbeds[0]?.url ?? null,
      interactive_embeds_json: interactiveEmbeds as unknown as Json,
      video_url: videoUrl,
      order_index: orderIndex,
      is_published: isPublished,
    })
    .eq("id", lessonId);

  if (error) {
    console.error("[updateLessonAction] Failed to update lesson:", {
      lessonId,
      code: error.code,
      message: error.message,
      details: error.details,
    });
    return {
      error: formatDbError("ไม่สามารถอัปเดตบทเรียนได้", error),
    };
  }

  revalidatePath("/teacher/lessons");
  revalidatePath(`/teacher/lessons/${lessonId}/edit`);
  revalidatePath(`/teacher/lessons/${lessonId}/present`);
  revalidatePath("/student/lessons");
  revalidatePath(`/student/lessons/${lessonId}`);

  return {
    success: "บันทึกการแก้ไขบทเรียนเรียบร้อยแล้ว",
  };
}

export async function toggleLessonPublishAction(
  lessonId: string,
  nextPublished: boolean
): Promise<LessonActionState> {
  const auth = await getTeacherProfile();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("lessons")
    .update({ is_published: nextPublished })
    .eq("id", lessonId);

  if (error) {
    console.error("[toggleLessonPublishAction] Failed to toggle publish:", {
      lessonId,
      nextPublished,
      code: error.code,
      message: error.message,
      details: error.details,
    });
    return {
      error: formatDbError("ไม่สามารถเปลี่ยนสถานะบทเรียนได้", error),
    };
  }

  revalidatePath("/teacher/lessons");
  revalidatePath(`/teacher/lessons/${lessonId}/edit`);
  revalidatePath("/student/lessons");
  revalidatePath(`/student/lessons/${lessonId}`);
  return {
    success: nextPublished ? "เผยแพร่บทเรียนแล้ว" : "เปลี่ยนเป็นฉบับร่างแล้ว",
  };
}

export async function deleteLessonAction(
  lessonId: string
): Promise<LessonActionState> {
  const auth = await getTeacherProfile();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("lessons")
    .delete()
    .eq("id", lessonId);

  if (error) {
    console.error("[deleteLessonAction] Failed to delete lesson:", {
      lessonId,
      code: error.code,
      message: error.message,
      details: error.details,
    });
    return {
      error: formatDbError("ไม่สามารถลบบทเรียนได้", error),
    };
  }

  revalidatePath("/teacher/lessons");
  revalidatePath("/student/lessons");
  return {
    success: "ลบบทเรียนเรียบร้อยแล้ว",
  };
}
