"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { questionInputSchema, type QuestionInput } from "@/lib/validations/assessment";
import type { Json } from "@/types/database";

export interface QuestionActionResult {
  error?: string;
  success?: string;
  questionId?: string;
}

async function getTeacherAuth() {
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
    return { supabase, error: "ไม่พบข้อมูลโปรไฟล์ผู้ใช้งาน" as const };
  }

  if (profile.role !== "teacher" && profile.role !== "admin") {
    return {
      supabase,
      error: "เฉพาะครูหรือผู้ดูแลระบบเท่านั้นที่สามารถจัดการคลังข้อสอบได้" as const,
    };
  }

  return { supabase, profile };
}

function buildQuestionPayloads(data: QuestionInput) {
  // STRICT: choices_json must ONLY contain { id, latex } — NEVER store is_correct here
  const choicesJson: Json | null =
    data.type === "mcq" && data.choices
      ? data.choices.map((c) => ({ id: c.id, latex: c.latex }))
      : null;

  const rubricJson: Json | null =
    data.type === "subjective" && data.rubricItems && data.rubricItems.length > 0
      ? data.rubricItems.map((r) => ({
          id: r.id,
          criterion: r.criterion,
          max_points: r.maxPoints,
        }))
      : null;

  const answerKeyJson: Json =
    data.type === "mcq"
      ? { correct_choice_id: data.correctChoiceId ?? "a" }
      : data.type === "short"
        ? { accepted_answers: data.acceptedAnswers ?? [] }
        : { type: "subjective" };

  return { choicesJson, rubricJson, answerKeyJson };
}

export async function createQuestionAction(input: QuestionInput): Promise<QuestionActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = questionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลโจทย์ไม่ถูกต้อง" };
  }

  const { choicesJson, rubricJson, answerKeyJson } = buildQuestionPayloads(parsed.data);

  const { data: created, error: insertError } = await auth.supabase
    .from("questions")
    .insert({
      school_id: auth.profile.school_id,
      topic_id: parsed.data.topicId,
      author_id: auth.profile.id,
      type: parsed.data.type,
      prompt_latex: parsed.data.promptLatex,
      choices_json: choicesJson,
      rubric_json: rubricJson,
      difficulty_level: parsed.data.difficultyLevel,
      is_practice_eligible:
        parsed.data.type === "subjective"
          ? false
          : Boolean(parsed.data.isPracticeEligible),
    })
    .select("id")
    .single();

  if (insertError || !created) {
    console.error("[createQuestionAction] Failed to insert question:", insertError);
    return { error: "ไม่สามารถบันทึกโจทย์ลงคลังข้อสอบได้" };
  }

  const { error: keyError } = await auth.supabase.from("question_answer_keys").insert({
    question_id: created.id,
    answer_key_json: answerKeyJson,
    solution_latex: parsed.data.solutionLatex || null,
    grading_notes: parsed.data.gradingNotes || null,
  });

  if (keyError) {
    console.error("[createQuestionAction] Failed to insert answer key:", keyError);
    await auth.supabase.from("questions").delete().eq("id", created.id);
    return { error: "ไม่สามารถบันทึกเฉลยข้อสอบได้ กรุณาลองใหม่อีกครั้ง" };
  }

  revalidatePath("/teacher/questions");
  return { success: "บันทึกโจทย์ลงคลังข้อสอบเรียบร้อยแล้ว", questionId: created.id };
}

export async function updateQuestionAction(
  questionId: string,
  input: QuestionInput
): Promise<QuestionActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = questionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลโจทย์ไม่ถูกต้อง" };
  }

  const { choicesJson, rubricJson, answerKeyJson } = buildQuestionPayloads(parsed.data);

  const { data: updated, error: updateError } = await auth.supabase
    .from("questions")
    .update({
      topic_id: parsed.data.topicId,
      type: parsed.data.type,
      prompt_latex: parsed.data.promptLatex,
      choices_json: choicesJson,
      rubric_json: rubricJson,
      difficulty_level: parsed.data.difficultyLevel,
      is_practice_eligible:
        parsed.data.type === "subjective"
          ? false
          : Boolean(parsed.data.isPracticeEligible),
    })
    .eq("id", questionId)
    .eq("school_id", auth.profile.school_id)
    .select("id")
    .maybeSingle();

  if (updateError) {
    console.error("[updateQuestionAction] Failed to update question:", updateError);
    return { error: "ไม่สามารถอัปเดตโจทย์ได้" };
  }

  if (!updated) {
    return { error: "ไม่พบโจทย์ที่ต้องการแก้ไข หรือไม่มีสิทธิ์แก้ไขโจทย์นี้" };
  }

  const { error: keyError } = await auth.supabase.from("question_answer_keys").upsert(
    {
      question_id: questionId,
      answer_key_json: answerKeyJson,
      solution_latex: parsed.data.solutionLatex || null,
      grading_notes: parsed.data.gradingNotes || null,
    },
    { onConflict: "question_id" }
  );

  if (keyError) {
    console.error("[updateQuestionAction] Failed to upsert answer key:", keyError);
    return { error: "ไม่สามารถอัปเดตเฉลยข้อสอบได้" };
  }

  revalidatePath("/teacher/questions");
  revalidatePath(`/teacher/questions/${questionId}/edit`);
  return { success: "อัปเดตโจทย์เรียบร้อยแล้ว", questionId };
}

export async function deleteQuestionAction(questionId: string): Promise<QuestionActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("questions")
    .delete()
    .eq("id", questionId)
    .eq("school_id", auth.profile.school_id);

  if (error) {
    if (error.code === "23503") {
      return {
        error: "ไม่สามารถลบโจทย์ข้อนี้ได้ เนื่องจากถูกนำไปใช้ในชุดแบบทดสอบหรือมีนักเรียนส่งคำตอบแล้ว",
      };
    }
    console.error("[deleteQuestionAction] Failed to delete question:", error);
    return { error: "ไม่สามารถลบโจทย์ได้" };
  }

  revalidatePath("/teacher/questions");
  return { success: "ลบโจทย์เรียบร้อยแล้ว" };
}

export async function bulkImportQuestionsAction(
  items: QuestionInput[]
): Promise<{ error?: string; importedCount?: number }> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  if (!Array.isArray(items) || items.length === 0) {
    return { error: "ไม่มีรายการโจทย์ที่พร้อมนำเข้า" };
  }

  if (items.length > 200) {
    return { error: "นำเข้าได้สูงสุด 200 ข้อต่อครั้ง" };
  }

  const validated: QuestionInput[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const parsed = questionInputSchema.safeParse(items[i]);
    if (!parsed.success) {
      return {
        error: `ข้อที่ ${i + 1}: ${parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง"}`,
      };
    }
    validated.push(parsed.data);
  }

  let importedCount = 0;

  for (const data of validated) {
    const { choicesJson, rubricJson, answerKeyJson } = buildQuestionPayloads(data);

    const { data: created, error: insertError } = await auth.supabase
      .from("questions")
      .insert({
        school_id: auth.profile.school_id,
        topic_id: data.topicId,
        author_id: auth.profile.id,
        type: data.type,
        prompt_latex: data.promptLatex,
        choices_json: choicesJson,
        rubric_json: rubricJson,
        difficulty_level: data.difficultyLevel,
      })
      .select("id")
      .single();

    if (insertError || !created) {
      console.error("[bulkImportQuestionsAction] Question insert failed:", insertError);
      return {
        error: `นำเข้าสำเร็จ ${importedCount} ข้อ แต่เกิดข้อผิดพลาดในข้อที่ ${importedCount + 1}`,
        importedCount,
      };
    }

    const { error: keyError } = await auth.supabase
      .from("question_answer_keys")
      .insert({
        question_id: created.id,
        answer_key_json: answerKeyJson,
        solution_latex: data.solutionLatex || null,
        grading_notes: data.gradingNotes || null,
      });

    if (keyError) {
      console.error("[bulkImportQuestionsAction] Answer key insert failed:", keyError);
      await auth.supabase.from("questions").delete().eq("id", created.id);
      return {
        error: `นำเข้าสำเร็จ ${importedCount} ข้อ แต่ไม่สามารถบันทึกเฉลยในข้อที่ ${importedCount + 1} ได้`,
        importedCount,
      };
    }

    importedCount += 1;
  }

  revalidatePath("/teacher/questions");
  return { importedCount };
}

export async function toggleQuestionPracticeAction(
  questionId: string,
  nextEligible: boolean
): Promise<QuestionActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("questions")
    .update({ is_practice_eligible: nextEligible })
    .eq("id", questionId)
    .eq("school_id", auth.profile.school_id)
    .in("type", ["mcq", "short"]);

  if (error) {
    console.error("[toggleQuestionPracticeAction] Failed:", error);
    return { error: "ไม่สามารถเปลี่ยนสถานะซ้อมสอบ A-Level ได้" };
  }

  revalidatePath("/teacher/questions");
  revalidatePath("/student/practice");
  return {
    success: nextEligible
      ? "เปิดเป็นข้อสอบซ้อม A-Level แล้ว"
      : "ปิดการซ้อมสอบ A-Level สำหรับข้อนี้แล้ว",
  };
}

export async function bulkSetPracticeEligibleAction(
  questionIds: string[],
  nextEligible: boolean
): Promise<QuestionActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  if (!Array.isArray(questionIds) || questionIds.length === 0) {
    return { error: "ไม่มีข้อสอบที่เลือก" };
  }

  const { error } = await auth.supabase
    .from("questions")
    .update({ is_practice_eligible: nextEligible })
    .in("id", questionIds)
    .eq("school_id", auth.profile.school_id)
    .in("type", ["mcq", "short"]);

  if (error) {
    console.error("[bulkSetPracticeEligibleAction] Failed:", error);
    return { error: "ไม่สามารถอัปเดตสถานะซ้อมสอบหลายข้อได้" };
  }

  revalidatePath("/teacher/questions");
  revalidatePath("/student/practice");
  return {
    success: nextEligible
      ? `เปิดซ้อมสอบ A-Level แล้ว ${questionIds.length} ข้อ`
      : `ปิดซ้อมสอบ A-Level แล้ว ${questionIds.length} ข้อ`,
  };
}
