"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  analyzeSubjectiveAnswerWithGemini,
  type AiGradingDraft,
  type RubricCriterionForAI,
} from "@/lib/ai/subjective-grader";
import { answerAnnotationsMapSchema } from "@/lib/annotations/types";
import { assertCanManageAssessment } from "@/lib/auth/classroom-access";
import { downloadAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database";

const gradeAnswerSchema = z.object({
  assessmentId: z.string().uuid(),
  submissionId: z.string().uuid(),
  answerId: z.string().uuid(),
  finalScore: z.coerce.number().min(0, "คะแนนต้องไม่ติดลบ"),
  rubricScores: z.record(z.string(), z.number().min(0)).optional(),
  teacherFeedback: z.string().trim().max(2000).optional().default(""),
  annotationJson: answerAnnotationsMapSchema.optional(),
});

export type GradeAnswerInput = z.infer<typeof gradeAnswerSchema>;

export interface GradeAnswerResult {
  error?: string;
  success?: string;
  totalScore?: number;
  submissionStatus?: "submitted" | "verified";
}

export async function gradeSubmissionAnswerAction(
  input: GradeAnswerInput
): Promise<GradeAnswerResult> {
  const parsed = gradeAnswerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลคะแนนตรวจไม่ถูกต้อง",
    };
  }

  const access = await assertCanManageAssessment(parsed.data.assessmentId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { supabase, profile, assessment } = access;

  const { data: submission } = await supabase
    .from("submissions")
    .select("id, assessment_id, student_id, status")
    .eq("id", parsed.data.submissionId)
    .eq("assessment_id", assessment.id)
    .maybeSingle();

  if (!submission) {
    return { error: "ไม่พบข้อมูลการส่งข้อสอบของนักเรียน" };
  }

  const { data: targetAnswer } = await supabase
    .from("submission_answers")
    .select("id, question_id, final_score")
    .eq("id", parsed.data.answerId)
    .eq("submission_id", submission.id)
    .maybeSingle();

  if (!targetAnswer) {
    return { error: "ไม่พบคำตอบที่ต้องการตรวจ" };
  }

  const { data: assessmentItems } = await supabase
    .from("assessment_questions")
    .select("question_id, max_score, questions(type)")
    .eq("assessment_id", assessment.id);

  const targetItem = (assessmentItems ?? []).find(
    (item) => item.question_id === targetAnswer.question_id
  );

  if (!targetItem) {
    return { error: "ไม่พบข้อสอบนี้ในชุดแบบทดสอบ" };
  }

  const maxScore = Number(targetItem.max_score);
  if (parsed.data.finalScore > maxScore) {
    return {
      error: `คะแนนที่ให้ (${parsed.data.finalScore}) ต้องไม่เกินคะแนนเต็ม (${maxScore})`,
    };
  }

  const nowIso = new Date().toISOString();
  const updatePayload: {
    final_score: number;
    rubric_scores_json: Json;
    teacher_feedback: string | null;
    graded_by: string;
    graded_at: string;
    annotation_json?: Json;
  } = {
    final_score: parsed.data.finalScore,
    rubric_scores_json: (parsed.data.rubricScores ?? null) as Json,
    teacher_feedback: parsed.data.teacherFeedback || null,
    graded_by: profile.id,
    graded_at: nowIso,
  };

  if (parsed.data.annotationJson !== undefined) {
    updatePayload.annotation_json = parsed.data.annotationJson as Json;
  }

  const { error: updateAnswerError } = await supabase
    .from("submission_answers")
    .update(updatePayload)
    .eq("id", targetAnswer.id);

  if (updateAnswerError) {
    console.error("[gradeSubmissionAnswerAction] Update answer error:", updateAnswerError);
    return { error: "ไม่สามารถบันทึกคะแนนตรวจได้" };
  }

  // Recalculate total_score across all questions in this assessment on the Server
  const { data: allAnswers } = await supabase
    .from("submission_answers")
    .select("question_id, auto_score, final_score")
    .eq("submission_id", submission.id);

  const answerMap = new Map(
    (allAnswers ?? []).map((a) => [a.question_id, a])
  );

  let totalScore = 0;
  let maxPossibleScore = 0;
  let allSubjectiveGraded = true;

  for (const item of assessmentItems ?? []) {
    const itemMax = Number(item.max_score);
    maxPossibleScore += itemMax;
    const ans = answerMap.get(item.question_id);
    const qType = (item.questions as { type?: string } | null)?.type;

    if (qType === "subjective" && (ans?.final_score === null || ans?.final_score === undefined)) {
      allSubjectiveGraded = false;
    }

    const earned = Number(ans?.final_score ?? ans?.auto_score ?? 0);
    totalScore += earned;
  }

  const nextStatus: "submitted" | "verified" = allSubjectiveGraded
    ? "verified"
    : "submitted";

  const { error: updateSubError } = await supabase
    .from("submissions")
    .update({
      total_score: totalScore,
      max_possible_score: maxPossibleScore,
      status: nextStatus,
    })
    .eq("id", submission.id);

  if (updateSubError) {
    console.error("[gradeSubmissionAnswerAction] Update submission error:", updateSubError);
    return { error: "ไม่สามารถอัปเดตคะแนนรวมของการส่งข้อสอบได้" };
  }

  const admin = createAdminClient();

  // If subjective score is below 50% of max_score, add to student's mistake_bank
  if (parsed.data.finalScore < maxScore * 0.5) {
    const { error: mistakeError } = await admin.from("mistake_bank").insert({
      student_id: submission.student_id,
      question_id: targetAnswer.question_id,
      submission_answer_id: targetAnswer.id,
      is_resolved: false,
    });

    if (mistakeError && mistakeError.code !== "23505") {
      console.warn(
        "[gradeSubmissionAnswerAction] Mistake bank insert warning:",
        mistakeError
      );
    }
  }

  // Audit log when updating score after results released or overriding an existing final_score
  if (
    assessment.results_released ||
    (targetAnswer.final_score !== null &&
      Number(targetAnswer.final_score) !== parsed.data.finalScore)
  ) {
    const { error: auditError } = await admin.from("audit_logs").insert({
      school_id: profile.school_id,
      actor_id: profile.id,
      action: "UPDATE_SCORE",
      target_table: "submission_answers",
      target_id: targetAnswer.id,
      metadata_json: {
        assessment_id: assessment.id,
        submission_id: submission.id,
        previous_score: targetAnswer.final_score,
        new_score: parsed.data.finalScore,
      },
    });
    if (auditError) {
      console.warn("[gradeSubmissionAnswerAction] Audit log warning:", auditError);
    }
  }

  revalidatePath(`/teacher/assessments/${assessment.id}/grade`);
  revalidatePath(`/teacher/assessments/${assessment.id}/results`);
  revalidatePath(`/student/assessments/${assessment.id}`);
  revalidatePath("/student/mistakes");

  return {
    success: "บันทึกผลตรวจเรียบร้อยแล้ว",
    totalScore,
    submissionStatus: nextStatus,
  };
}

const saveAnnotationSchema = z.object({
  assessmentId: z.string().uuid(),
  submissionId: z.string().uuid(),
  answerId: z.string().uuid(),
  annotationJson: answerAnnotationsMapSchema,
});

export async function saveAnswerAnnotationAction(
  input: z.infer<typeof saveAnnotationSchema>
): Promise<{ error?: string; success?: string }> {
  const parsed = saveAnnotationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "ข้อมูลรอยตรวจไม่ถูกต้อง" };
  }

  const access = await assertCanManageAssessment(parsed.data.assessmentId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { error } = await access.supabase
    .from("submission_answers")
    .update({
      annotation_json: parsed.data.annotationJson as Json,
    })
    .eq("id", parsed.data.answerId)
    .eq("submission_id", parsed.data.submissionId);

  if (error) {
    console.error("[saveAnswerAnnotationAction] Failed:", error);
    return { error: "ไม่สามารถบันทึกรอยตรวจลงฐานข้อมูลได้" };
  }

  revalidatePath(`/teacher/assessments/${access.assessment.id}/grade`);
  revalidatePath(`/student/assessments/${access.assessment.id}`);
  return { success: "บันทึกรอยตรวจเรียบร้อยแล้ว" };
}

const aiGradeInputSchema = z.object({
  assessmentId: z.string().uuid(),
  submissionId: z.string().uuid(),
  answerId: z.string().uuid(),
});

export async function aiGradeSubmissionAnswerAction(
  input: z.infer<typeof aiGradeInputSchema>
): Promise<{ error?: string; draft?: AiGradingDraft }> {
  const parsed = aiGradeInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "ข้อมูลคำตอบสำหรับให้ AI ช่วยตรวจไม่ถูกต้อง" };
  }

  // Strict server-side authorization: only owning teacher or school admin
  const access = await assertCanManageAssessment(parsed.data.assessmentId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { supabase, assessment } = access;

  const { data: submission } = await supabase
    .from("submissions")
    .select("id, assessment_id")
    .eq("id", parsed.data.submissionId)
    .eq("assessment_id", assessment.id)
    .maybeSingle();

  if (!submission) {
    return { error: "ไม่พบรายการส่งข้อสอบในชุดแบบทดสอบนี้" };
  }

  const { data: answer } = await supabase
    .from("submission_answers")
    .select("id, question_id, answer_json, image_keys_json")
    .eq("id", parsed.data.answerId)
    .eq("submission_id", submission.id)
    .maybeSingle();

  if (!answer) {
    return { error: "ไม่พบคำตอบของนักเรียนในข้อนี้" };
  }

  const [{ data: aqItem }, { data: question }, { data: answerKey }] =
    await Promise.all([
      supabase
        .from("assessment_questions")
        .select("max_score")
        .eq("assessment_id", assessment.id)
        .eq("question_id", answer.question_id)
        .maybeSingle(),
      supabase
        .from("questions")
        .select("id, type, prompt_latex, rubric_json")
        .eq("id", answer.question_id)
        .maybeSingle(),
      supabase
        .from("question_answer_keys")
        .select("solution_latex, grading_notes")
        .eq("question_id", answer.question_id)
        .maybeSingle(),
    ]);

  if (!aqItem || !question) {
    return { error: "ไม่พบข้อมูลโจทย์และคะแนนเต็มของข้อนี้" };
  }

  const studentText =
    (answer.answer_json as { text_latex?: string } | null)?.text_latex ?? "";

  const imageKeys = Array.isArray(answer.image_keys_json)
    ? (answer.image_keys_json as unknown[])
        .filter((k): k is string => typeof k === "string" && k.length > 0)
        .slice(0, 3)
    : [];

  if (!studentText.trim() && imageKeys.length === 0) {
    return {
      error: "นักเรียนยังไม่ได้พิมพ์วิธีทำหรือแนบรูปภาพคำตอบในข้อนี้",
    };
  }

  // Download student images server-side from Google Drive Bridge
  const images: Array<{ mimeType: string; base64Data: string }> = [];
  let totalImageBytes = 0;
  const MAX_TOTAL_BYTES = 10 * 1024 * 1024; // 10MB guard

  for (const fileId of imageKeys) {
    try {
      const { bytes, mimeType } = await downloadAnswerImageFromDrive(fileId);
      if (totalImageBytes + bytes.length > MAX_TOTAL_BYTES) {
        break;
      }
      totalImageBytes += bytes.length;
      images.push({
        mimeType,
        base64Data: bytes.toString("base64"),
      });
    } catch (driveErr) {
      console.error(
        "[aiGradeSubmissionAnswerAction] Failed to download Drive image:",
        driveErr
      );
      return {
        error:
          "ไม่สามารถดึงรูปถ่ายวิธีทำจาก Google Drive เพื่อส่งให้ AI วิเคราะห์ได้ กรุณาลองใหม่อีกครั้ง",
      };
    }
  }

  const rubricItems: RubricCriterionForAI[] = Array.isArray(question.rubric_json)
    ? (
        question.rubric_json as Array<{
          id?: string;
          criterion?: string;
          max_points?: number;
        }>
      ).map((r, idx) => ({
        id: r.id ?? `step-${idx + 1}`,
        criterion: r.criterion ?? "",
        maxPoints: Number(r.max_points ?? 1),
      }))
    : [];

  try {
    const draft = await analyzeSubjectiveAnswerWithGemini({
      promptLatex: question.prompt_latex,
      solutionLatex: answerKey?.solution_latex ?? null,
      gradingNotes: answerKey?.grading_notes ?? null,
      maxScore: Number(aqItem.max_score),
      rubricItems,
      studentText,
      images,
    });
    return { draft };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "เกิดข้อผิดพลาดระหว่างให้ AI วิเคราะห์คำตอบ",
    };
  }
}
