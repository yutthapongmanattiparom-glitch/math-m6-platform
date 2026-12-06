"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { gradeShortAnswer } from "@/lib/grading/short-answer";
import { deleteAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  assessmentInputSchema,
  submitAssessmentSchema,
  type AssessmentInput,
  type SubmitAssessmentInput,
} from "@/lib/validations/assessment";
import type { Json } from "@/types/database";

const GRACE_PERIOD_MS = 30_000;

export interface AssessmentActionResult {
  error?: string;
  success?: string;
  assessmentId?: string;
}

export interface StartAssessmentResult {
  error?: string;
  submissionId?: string;
}

export interface SubmitAssessmentResult {
  error?: string;
  success?: boolean;
  totalScore?: number;
  maxPossibleScore?: number;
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
      error: "เฉพาะครูหรือผู้ดูแลระบบเท่านั้นที่สามารถจัดการชุดแบบทดสอบได้" as const,
    };
  }

  return { supabase, profile };
}

export async function createAssessmentAction(
  input: AssessmentInput
): Promise<AssessmentActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = assessmentInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลชุดแบบทดสอบไม่ถูกต้อง" };
  }

  const { data: classroom } = await auth.supabase
    .from("classrooms")
    .select("id")
    .eq("id", parsed.data.classroomId)
    .eq("school_id", auth.profile.school_id)
    .maybeSingle();

  if (!classroom) {
    return { error: "ไม่พบห้องเรียนที่เลือก หรือไม่มีสิทธิ์จัดการห้องเรียนนี้" };
  }

  const { data: created, error: insertError } = await auth.supabase
    .from("assessments")
    .insert({
      classroom_id: parsed.data.classroomId,
      created_by: auth.profile.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      mode: parsed.data.mode,
      time_limit_min: parsed.data.timeLimitMin,
      open_at: parsed.data.openAt,
      close_at: parsed.data.closeAt,
      is_published: parsed.data.isPublished,
      results_released: parsed.data.resultsReleased,
      shuffle_questions: parsed.data.shuffleQuestions,
      shuffle_choices: parsed.data.shuffleChoices,
      track_tab_switches: parsed.data.trackTabSwitches,
      config_json: {
        shuffle_questions: parsed.data.shuffleQuestions,
        shuffle_choices: parsed.data.shuffleChoices,
        track_tab_switches: parsed.data.trackTabSwitches,
      },
    })
    .select("id")
    .single();

  if (insertError || !created) {
    console.error("[createAssessmentAction] Failed to insert assessment:", insertError);
    return { error: "ไม่สามารถสร้างชุดแบบทดสอบได้" };
  }

  const itemRows = parsed.data.items.map((item, idx) => ({
    assessment_id: created.id,
    question_id: item.questionId,
    max_score: item.maxScore,
    order_index: idx,
  }));

  const { error: itemsError } = await auth.supabase
    .from("assessment_questions")
    .insert(itemRows);

  if (itemsError) {
    console.error("[createAssessmentAction] Failed to insert assessment_questions:", itemsError);
    await auth.supabase.from("assessments").delete().eq("id", created.id);
    return { error: "ไม่สามารถเพิ่มโจทย์เข้าชุดแบบทดสอบได้" };
  }

  revalidatePath("/teacher/assessments");
  revalidatePath("/student/assessments");
  return { success: "สร้างชุดแบบทดสอบเรียบร้อยแล้ว", assessmentId: created.id };
}

export async function updateAssessmentAction(
  assessmentId: string,
  input: AssessmentInput
): Promise<AssessmentActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const parsed = assessmentInputSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลชุดแบบทดสอบไม่ถูกต้อง" };
  }

  const { data: classroom } = await auth.supabase
    .from("classrooms")
    .select("id")
    .eq("id", parsed.data.classroomId)
    .eq("school_id", auth.profile.school_id)
    .maybeSingle();

  if (!classroom) {
    return { error: "ไม่พบห้องเรียนที่เลือก หรือไม่มีสิทธิ์จัดการห้องเรียนนี้" };
  }

  const { data: updated, error: updateError } = await auth.supabase
    .from("assessments")
    .update({
      classroom_id: parsed.data.classroomId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      mode: parsed.data.mode,
      time_limit_min: parsed.data.timeLimitMin,
      open_at: parsed.data.openAt,
      close_at: parsed.data.closeAt,
      is_published: parsed.data.isPublished,
      results_released: parsed.data.resultsReleased,
      shuffle_questions: parsed.data.shuffleQuestions,
      shuffle_choices: parsed.data.shuffleChoices,
      track_tab_switches: parsed.data.trackTabSwitches,
      config_json: {
        shuffle_questions: parsed.data.shuffleQuestions,
        shuffle_choices: parsed.data.shuffleChoices,
        track_tab_switches: parsed.data.trackTabSwitches,
      },
    })
    .eq("id", assessmentId)
    .select("id")
    .maybeSingle();

  if (updateError || !updated) {
    console.error("[updateAssessmentAction] Failed to update assessment:", updateError);
    return { error: "ไม่สามารถอัปเดตชุดแบบทดสอบได้" };
  }

  const { error: deleteItemsError } = await auth.supabase
    .from("assessment_questions")
    .delete()
    .eq("assessment_id", assessmentId);

  if (deleteItemsError) {
    console.error("[updateAssessmentAction] Failed to clear old items:", deleteItemsError);
    return { error: "ไม่สามารถอัปเดตรายการข้อสอบในชุดได้" };
  }

  const itemRows = parsed.data.items.map((item, idx) => ({
    assessment_id: assessmentId,
    question_id: item.questionId,
    max_score: item.maxScore,
    order_index: idx,
  }));

  const { error: insertItemsError } = await auth.supabase
    .from("assessment_questions")
    .insert(itemRows);

  if (insertItemsError) {
    console.error("[updateAssessmentAction] Failed to insert items:", insertItemsError);
    return { error: "ไม่สามารถบันทึกรายการข้อสอบใหม่ได้" };
  }

  revalidatePath("/teacher/assessments");
  revalidatePath(`/teacher/assessments/${assessmentId}/edit`);
  revalidatePath(`/teacher/assessments/${assessmentId}/results`);
  revalidatePath("/student/assessments");
  return { success: "อัปเดตชุดแบบทดสอบเรียบร้อยแล้ว", assessmentId };
}

export async function toggleAssessmentPublishedAction(
  assessmentId: string,
  nextPublished: boolean
): Promise<AssessmentActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("assessments")
    .update({ is_published: nextPublished })
    .eq("id", assessmentId);

  if (error) {
    console.error("[toggleAssessmentPublishedAction] Failed:", error);
    return { error: "ไม่สามารถเปลี่ยนสถานะการเผยแพร่ได้" };
  }

  revalidatePath("/teacher/assessments");
  revalidatePath("/student/assessments");
  return {
    success: nextPublished ? "เปิดรับคำตอบแล้ว" : "ปิดรับคำตอบแล้ว",
  };
}

export async function toggleAssessmentResultsAction(
  assessmentId: string,
  nextReleased: boolean
): Promise<AssessmentActionResult> {
  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { error } = await auth.supabase
    .from("assessments")
    .update({ results_released: nextReleased })
    .eq("id", assessmentId);

  if (error) {
    console.error("[toggleAssessmentResultsAction] Failed:", error);
    return { error: "ไม่สามารถเปลี่ยนสถานะการเปิดเฉลยได้" };
  }

  revalidatePath("/teacher/assessments");
  revalidatePath(`/teacher/assessments/${assessmentId}/results`);
  revalidatePath(`/student/assessments/${assessmentId}`);
  revalidatePath("/student/assessments");
  return {
    success: nextReleased
      ? "เปิดให้นักเรียนดูคะแนนและเฉลยแล้ว"
      : "ซ่อนคะแนนและเฉลยจากนักเรียนแล้ว",
  };
}

export async function startAssessmentAction(
  assessmentId: string
): Promise<StartAssessmentResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "student") {
    return { error: "เฉพาะนักเรียนเท่านั้นที่สามารถทำแบบทดสอบได้" };
  }

  const { data: existing } = await supabase
    .from("submissions")
    .select("id, status")
    .eq("assessment_id", assessmentId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (existing) {
    return { submissionId: existing.id };
  }

  const { data: assessment } = await supabase
    .from("assessments")
    .select("id, classroom_id, is_published, open_at, close_at")
    .eq("id", assessmentId)
    .maybeSingle();

  if (!assessment || !assessment.is_published) {
    return { error: "ไม่พบแบบทดสอบ หรือแบบทดสอบยังไม่เปิดให้ทำ" };
  }

  const nowMs = Date.now();
  if (assessment.open_at && new Date(assessment.open_at).getTime() > nowMs) {
    return { error: "ยังไม่ถึงเวลาเปิดทำแบบทดสอบ" };
  }
  if (assessment.close_at && new Date(assessment.close_at).getTime() < nowMs) {
    return { error: "หมดเวลาทำแบบทดสอบนี้แล้ว" };
  }

  const { data: enrollment } = await supabase
    .from("classroom_enrollments")
    .select("classroom_id")
    .eq("classroom_id", assessment.classroom_id)
    .eq("student_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!enrollment) {
    return { error: "คุณไม่ได้ลงทะเบียนอยู่ในห้องเรียนของแบบทดสอบนี้" };
  }

  const { data: created, error: insertError } = await supabase
    .from("submissions")
    .insert({
      assessment_id: assessmentId,
      student_id: user.id,
      status: "in_progress",
    })
    .select("id")
    .single();

  if (insertError || !created) {
    console.error("[startAssessmentAction] Failed to create submission:", insertError);
    return { error: "ไม่สามารถเริ่มทำแบบทดสอบได้ กรุณาลองใหม่อีกครั้ง" };
  }

  return { submissionId: created.id };
}

export async function submitAssessmentAction(
  input: SubmitAssessmentInput
): Promise<SubmitAssessmentResult> {
  const parsed = submitAssessmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "ข้อมูลคำตอบไม่ถูกต้อง" };
  }

  // 1. Authenticate student on server using user-scoped client
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "student") {
    return { error: "เฉพาะนักเรียนเท่านั้นที่สามารถส่งคำตอบได้" };
  }

  // 2. Verify assessment, classroom enrollment, and submission ownership BEFORE admin client
  const { data: assessment } = await supabase
    .from("assessments")
    .select("id, classroom_id, is_published, open_at, close_at, time_limit_min")
    .eq("id", parsed.data.assessmentId)
    .maybeSingle();

  if (!assessment || !assessment.is_published) {
    return { error: "แบบทดสอบนี้ปิดรับคำตอบแล้ว" };
  }

  const { data: enrollment } = await supabase
    .from("classroom_enrollments")
    .select("classroom_id")
    .eq("classroom_id", assessment.classroom_id)
    .eq("student_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!enrollment) {
    return { error: "คุณไม่มีสิทธิ์ส่งคำตอบในห้องเรียนนี้" };
  }

  const { data: submission } = await supabase
    .from("submissions")
    .select("id, assessment_id, student_id, status, started_at")
    .eq("id", parsed.data.submissionId)
    .eq("assessment_id", assessment.id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!submission) {
    return { error: "ไม่พบรายการทำแบบทดสอบของคุณ" };
  }

  if (submission.status !== "in_progress") {
    return { error: "คุณได้ส่งแบบทดสอบนี้เรียบร้อยแล้ว" };
  }

  // 3. Server-side time enforcement (with 30s grace period)
  const nowMs = Date.now();
  if (assessment.open_at && new Date(assessment.open_at).getTime() > nowMs) {
    return { error: "ยังไม่ถึงเวลาเปิดรับคำตอบ" };
  }
  if (
    assessment.close_at &&
    new Date(assessment.close_at).getTime() + GRACE_PERIOD_MS < nowMs
  ) {
    return { error: "หมดเวลาส่งคำตอบแล้ว (เกินกำหนดเวลาปิดรับ)" };
  }
  if (assessment.time_limit_min) {
    const deadlineMs =
      new Date(submission.started_at).getTime() +
      assessment.time_limit_min * 60_000 +
      GRACE_PERIOD_MS;
    if (deadlineMs < nowMs) {
      return { error: "หมดเวลาทำข้อสอบแล้ว (เกินเวลาที่กำหนด)" };
    }
  }

  // 4. Use Service Role client ONLY after all ownership & time checks pass
  const admin = createAdminClient();

  // Atomic lock against double submit / race condition
  const { data: lockedSubmission, error: lockError } = await admin
    .from("submissions")
    .update({
      status: "submitted",
      submitted_at: new Date().toISOString(),
    })
    .eq("id", submission.id)
    .eq("student_id", user.id)
    .eq("status", "in_progress")
    .select("id")
    .maybeSingle();

  if (lockError) {
    console.error("[submitAssessmentAction] Lock error:", lockError);
    return { error: "ไม่สามารถบันทึกการส่งคำตอบได้ กรุณาลองใหม่อีกครั้ง" };
  }

  if (!lockedSubmission) {
    return { error: "แบบทดสอบนี้ถูกส่งไปแล้ว" };
  }

  // 5. Fetch assessment questions + answer keys on server
  const { data: assessmentItems, error: itemsError } = await admin
    .from("assessment_questions")
    .select("question_id, max_score, questions(id, type)")
    .eq("assessment_id", assessment.id)
    .order("order_index", { ascending: true });

  if (itemsError || !assessmentItems || assessmentItems.length === 0) {
    console.error("[submitAssessmentAction] Failed to load assessment items:", itemsError);
    return { error: "ไม่พบรายการข้อสอบสำหรับตรวจคะแนน" };
  }

  const questionIds = assessmentItems.map((item) => item.question_id);
  const { data: answerKeys, error: keysError } = await admin
    .from("question_answer_keys")
    .select("question_id, answer_key_json")
    .in("question_id", questionIds);

  if (keysError) {
    console.error("[submitAssessmentAction] Failed to load answer keys:", keysError);
    return { error: "ไม่สามารถโหลดเฉลยสำหรับตรวจคะแนนได้" };
  }

  const keyMap = new Map(
    (answerKeys ?? []).map((k) => [
      k.question_id,
      k.answer_key_json as {
        correct_choice_id?: string;
        accepted_answers?: string[];
      },
    ])
  );

  const studentAnswerMap = new Map(
    parsed.data.answers.map((a) => [a.questionId, a])
  );

  // Preserve uploaded image_keys_json from submission_answers
  const { data: existingAnswers } = await admin
    .from("submission_answers")
    .select("question_id, image_keys_json")
    .eq("submission_id", submission.id);

  const existingImageMap = new Map<string, Json>(
    (existingAnswers ?? []).map((a) => [a.question_id, a.image_keys_json])
  );

  let totalScore = 0;
  let maxPossibleScore = 0;
  let hasSubjective = false;
  const wrongQuestionIds: Array<{ questionId: string; submissionAnswerId?: string }> = [];

  for (const item of assessmentItems) {
    const maxScore = Number(item.max_score);
    maxPossibleScore += maxScore;

    const studentAnswer = studentAnswerMap.get(item.question_id);
    const key = keyMap.get(item.question_id);
    const qType = item.questions?.type;
    const preservedImages = existingImageMap.get(item.question_id) ?? [];

    if (qType === "subjective") {
      hasSubjective = true;
      const textLatex = studentAnswer?.textLatex?.trim() ?? "";

      const { error: saveSubjError } = await admin
        .from("submission_answers")
        .upsert(
          {
            submission_id: submission.id,
            question_id: item.question_id,
            answer_json: { text_latex: textLatex },
            image_keys_json: preservedImages,
            auto_score: null,
            final_score: null,
            graded_at: null,
          },
          { onConflict: "submission_id,question_id" }
        );

      if (saveSubjError) {
        console.error(
          "[submitAssessmentAction] Failed to save subjective answer:",
          saveSubjError
        );
      }
      continue;
    }

    let isCorrect = false;
    let answerJson: Json = {};

    if (qType === "mcq") {
      const choiceId = studentAnswer?.choiceId?.trim() ?? "";
      answerJson = { choice_id: choiceId };
      if (choiceId && key?.correct_choice_id && choiceId === key.correct_choice_id) {
        isCorrect = true;
      }
    } else if (qType === "short") {
      const textLatex = studentAnswer?.textLatex?.trim() ?? "";
      answerJson = { text_latex: textLatex };
      if (textLatex && Array.isArray(key?.accepted_answers)) {
        isCorrect = gradeShortAnswer(textLatex, key.accepted_answers);
      }
    }

    const autoScore = isCorrect ? maxScore : 0;
    totalScore += autoScore;

    const { data: savedAnswer, error: saveAnswerError } = await admin
      .from("submission_answers")
      .upsert(
        {
          submission_id: submission.id,
          question_id: item.question_id,
          answer_json: answerJson,
          image_keys_json: preservedImages,
          auto_score: autoScore,
          final_score: autoScore,
          graded_at: new Date().toISOString(),
        },
        { onConflict: "submission_id,question_id" }
      )
      .select("id")
      .single();

    if (saveAnswerError) {
      console.error("[submitAssessmentAction] Failed to save answer:", saveAnswerError);
    }

    if (!isCorrect) {
      wrongQuestionIds.push({
        questionId: item.question_id,
        submissionAnswerId: savedAnswer?.id,
      });
    }
  }

  // 6. Save total score and status ('submitted' if pending subjective grading, 'verified' if fully auto-graded)
  const { error: scoreUpdateError } = await admin
    .from("submissions")
    .update({
      total_score: totalScore,
      max_possible_score: maxPossibleScore,
      status: hasSubjective ? "submitted" : "verified",
      draft_answers: null,
    })
    .eq("id", submission.id);

  if (scoreUpdateError) {
    console.error("[submitAssessmentAction] Failed to update total_score:", scoreUpdateError);
  }

  // 7. Record wrong answers into mistake_bank safely (ignore 23505 duplicate unresolved)
  for (const wrong of wrongQuestionIds) {
    const { error: mistakeError } = await admin.from("mistake_bank").insert({
      student_id: user.id,
      question_id: wrong.questionId,
      submission_answer_id: wrong.submissionAnswerId ?? null,
      is_resolved: false,
    });

    if (mistakeError && mistakeError.code !== "23505") {
      console.error("[submitAssessmentAction] Mistake bank insert warning:", mistakeError);
    }
  }

  revalidatePath("/student/assessments");
  revalidatePath(`/student/assessments/${assessment.id}`);
  revalidatePath(`/teacher/assessments/${assessment.id}/results`);
  revalidatePath(`/teacher/assessments/${assessment.id}/grade`);

  return {
    success: true,
    totalScore,
    maxPossibleScore,
  };
}

export async function deleteAssessmentAction(
  assessmentId: string
): Promise<AssessmentActionResult> {
  if (!z.string().uuid().safeParse(assessmentId).success) {
    return { error: "รหัสชุดแบบทดสอบไม่ถูกต้อง" };
  }

  const auth = await getTeacherAuth();
  if ("error" in auth) {
    return { error: auth.error };
  }

  const { data: assessment } = await auth.supabase
    .from("assessments")
    .select("id, title, classroom_id, classrooms!inner(id, school_id)")
    .eq("id", assessmentId)
    .maybeSingle();

  const classroom = assessment?.classrooms as unknown as
    | { id: string; school_id: string }
    | undefined;

  if (!assessment || !classroom || classroom.school_id !== auth.profile.school_id) {
    return { error: "ไม่พบชุดแบบทดสอบ หรือไม่มีสิทธิ์ลบชุดแบบทดสอบนี้" };
  }

  // Best-effort cleanup of Drive images for all submissions of this assessment
  const admin = createAdminClient();
  const { data: submissions } = await admin
    .from("submissions")
    .select("id")
    .eq("assessment_id", assessment.id);

  const subIds = (submissions ?? []).map((s) => s.id);
  if (subIds.length > 0) {
    const { data: answers } = await admin
      .from("submission_answers")
      .select("image_keys_json")
      .in("submission_id", subIds);

    for (const ans of answers ?? []) {
      if (!Array.isArray(ans.image_keys_json)) continue;
      for (const key of ans.image_keys_json) {
        if (typeof key === "string" && key.length > 0) {
          try {
            await deleteAnswerImageFromDrive(key);
          } catch (driveErr) {
            console.warn(
              "[deleteAssessmentAction] Best-effort Drive delete warning:",
              driveErr
            );
          }
        }
      }
    }
  }

  const { error: deleteError } = await auth.supabase
    .from("assessments")
    .delete()
    .eq("id", assessment.id);

  if (deleteError) {
    console.error("[deleteAssessmentAction] Failed:", deleteError);
    return { error: "ไม่สามารถลบชุดแบบทดสอบได้" };
  }

  await admin.from("audit_logs").insert({
    school_id: auth.profile.school_id,
    actor_id: auth.profile.id,
    action: "DELETE_ASSESSMENT",
    target_table: "assessments",
    target_id: assessment.id,
    metadata_json: { title: assessment.title, classroom_id: classroom.id },
  });

  revalidatePath("/teacher/assessments");
  revalidatePath("/student/assessments");
  return { success: `ลบชุดแบบทดสอบ "${assessment.title}" เรียบร้อยแล้ว` };
}

const saveDraftSchema = z.object({
  assessmentId: z.string().uuid(),
  submissionId: z.string().uuid(),
  draftAnswers: z.record(
    z.string(),
    z.object({
      choiceId: z.string().optional(),
      textLatex: z.string().optional(),
    })
  ),
});

export async function saveDraftAnswersAction(input: {
  assessmentId: string;
  submissionId: string;
  draftAnswers: Record<string, { choiceId?: string; textLatex?: string }>;
}): Promise<{ error?: string; savedAt?: string }> {
  const parsed = saveDraftSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "ข้อมูลร่างคำตอบไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ" };
  }

  const { error } = await supabase
    .from("submissions")
    .update({
      draft_answers: parsed.data.draftAnswers as Json,
    })
    .eq("id", parsed.data.submissionId)
    .eq("assessment_id", parsed.data.assessmentId)
    .eq("student_id", user.id)
    .eq("status", "in_progress");

  if (error) {
    console.error("[saveDraftAnswersAction] Failed:", error);
    return { error: "ไม่สามารถซิงก์ร่างคำตอบขึ้นระบบได้" };
  }

  return { savedAt: new Date().toISOString() };
}

const tabSwitchSchema = z.object({
  assessmentId: z.string().uuid(),
  submissionId: z.string().uuid(),
  reason: z.enum(["visibility_hidden", "window_blur"]),
});

export async function recordTabSwitchAction(input: {
  assessmentId: string;
  submissionId: string;
  reason: "visibility_hidden" | "window_blur";
}): Promise<{ error?: string; count?: number }> {
  const parsed = tabSwitchSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "ข้อมูลบันทึกการสลับหน้าจอไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ" };
  }

  const { data: submission } = await supabase
    .from("submissions")
    .select("id, assessment_id, student_id, status")
    .eq("id", parsed.data.submissionId)
    .eq("assessment_id", parsed.data.assessmentId)
    .eq("student_id", user.id)
    .eq("status", "in_progress")
    .maybeSingle();

  if (!submission) {
    return { error: "ไม่พบรายการสอบที่กำลังทำอยู่" };
  }

  const { data: assessment } = await supabase
    .from("assessments")
    .select("id, track_tab_switches")
    .eq("id", parsed.data.assessmentId)
    .maybeSingle();

  if (!assessment || !assessment.track_tab_switches) {
    return { count: 0 };
  }

  // Use admin client after ownership verification so count/logs are append-only
  const admin = createAdminClient();
  const { data: currentSub } = await admin
    .from("submissions")
    .select("tab_switch_count, tab_switch_logs")
    .eq("id", submission.id)
    .single();

  const existingLogs = Array.isArray(currentSub?.tab_switch_logs)
    ? (currentSub.tab_switch_logs as Array<{ timestamp: string; reason: string }>)
    : [];

  const nextLogs = [
    ...existingLogs.slice(-199),
    {
      timestamp: new Date().toISOString(),
      reason: parsed.data.reason,
    },
  ];
  const nextCount = Number(currentSub?.tab_switch_count ?? 0) + 1;

  const { error: updateError } = await admin
    .from("submissions")
    .update({
      tab_switch_count: nextCount,
      tab_switch_logs: nextLogs as Json,
    })
    .eq("id", submission.id)
    .eq("status", "in_progress");

  if (updateError) {
    console.error("[recordTabSwitchAction] Failed:", updateError);
    return { error: "ไม่สามารถบันทึกประวัติการสลับหน้าจอได้" };
  }

  return { count: nextCount };
}
