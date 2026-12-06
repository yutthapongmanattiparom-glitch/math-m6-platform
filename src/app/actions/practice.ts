"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { seededShuffle } from "@/lib/exam/seeded-shuffle";
import { gradeShortAnswer } from "@/lib/grading/short-answer";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export interface PracticeQuestionItem {
  questionId: string;
  topicId: string;
  topicTitle: string;
  chapterOrder: number;
  type: "mcq" | "short";
  difficultyLevel: number;
  promptLatex: string;
  choices: Array<{ id: string; latex: string }>;
}

export interface PracticeGradedDetail {
  questionId: string;
  topicId: string;
  topicTitle: string;
  chapterOrder: number;
  type: "mcq" | "short";
  promptLatex: string;
  choices: Array<{ id: string; latex: string }>;
  studentChoiceId?: string;
  studentText?: string;
  isCorrect: boolean;
  correctChoiceId?: string;
  acceptedAnswers?: string[];
  solutionLatex: string | null;
}

export interface PracticeTopicSummary {
  topicId: string;
  topicTitle: string;
  chapterOrder: number;
  correct: number;
  total: number;
  accuracyPct: number;
}

const startPracticeSchema = z.object({
  topicIds: z.array(z.string().uuid()).min(1, "กรุณาเลือกอย่างน้อย 1 บทเรียน"),
  difficulty: z.enum(["all", "easy", "medium", "hard"]).default("all"),
  questionCount: z.coerce.number().int().min(1).max(50),
});

export async function startPracticeSessionAction(
  input: z.infer<typeof startPracticeSchema>
): Promise<{
  error?: string;
  questions?: PracticeQuestionItem[];
}> {
  const parsed = startPracticeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "ข้อมูลตั้งค่าไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "student") {
    return { error: "เฉพาะนักเรียนเท่านั้นที่สามารถใช้งานโหมดซ้อมสอบได้" };
  }

  // Server-only fetch of eligible practice questions (NEVER fetches question_answer_keys!)
  const admin = createAdminClient();
  let query = admin
    .from("questions")
    .select(
      "id, topic_id, type, prompt_latex, choices_json, difficulty_level, topics(title, chapter_order)"
    )
    .eq("is_practice_eligible", true)
    .in("type", ["mcq", "short"])
    .in("topic_id", parsed.data.topicIds)
    .or(`school_id.is.null,school_id.eq.${profile.school_id}`);

  if (parsed.data.difficulty === "easy") {
    query = query.in("difficulty_level", [1, 2]);
  } else if (parsed.data.difficulty === "medium") {
    query = query.eq("difficulty_level", 3);
  } else if (parsed.data.difficulty === "hard") {
    query = query.in("difficulty_level", [4, 5]);
  }

  const { data: rawQuestions, error } = await query;

  if (error) {
    console.error("[startPracticeSessionAction] Query error:", error);
    return { error: "ไม่สามารถสุ่มโจทย์ซ้อมสอบได้ กรุณาลองใหม่อีกครั้ง" };
  }

  if (!rawQuestions || rawQuestions.length === 0) {
    return {
      error: "ไม่พบข้อสอบซ้อม A-Level ที่ตรงกับบทเรียนและระดับความยากที่เลือก",
    };
  }

  const sessionSeed = randomBytes(8).toString("hex");
  const shuffled = seededShuffle(rawQuestions, sessionSeed).slice(
    0,
    parsed.data.questionCount
  );

  const practiceQuestions: PracticeQuestionItem[] = shuffled.map((q) => {
    const topic = q.topics as { title?: string; chapter_order?: number } | null;
    const rawChoices = Array.isArray(q.choices_json)
      ? (q.choices_json as Array<{ id?: string; latex?: string }>)
          .filter(
            (c): c is { id: string; latex: string } =>
              typeof c.id === "string" && typeof c.latex === "string"
          )
      : [];

    const shuffledChoices =
      q.type === "mcq"
        ? seededShuffle(rawChoices, `${sessionSeed}:${q.id}`)
        : [];

    return {
      questionId: q.id,
      topicId: q.topic_id,
      topicTitle: topic?.title ?? "ไม่ระบุบทเรียน",
      chapterOrder: topic?.chapter_order ?? 0,
      type: q.type === "short" ? "short" : "mcq",
      difficultyLevel: q.difficulty_level,
      promptLatex: q.prompt_latex,
      choices: shuffledChoices,
    };
  });

  return { questions: practiceQuestions };
}

const submitPracticeSchema = z.object({
  topicIds: z.array(z.string().uuid()),
  durationMinutes: z.number().int().positive().nullable(),
  timeSpentSeconds: z.number().int().min(0).max(86400),
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        choiceId: z.string().optional(),
        textLatex: z.string().optional(),
      })
    )
    .min(1),
});

export async function submitPracticeSessionAction(
  input: z.infer<typeof submitPracticeSchema>
): Promise<{
  error?: string;
  sessionId?: string;
  score?: number;
  maxScore?: number;
  timeSpentSeconds?: number;
  topicBreakdown?: PracticeTopicSummary[];
  details?: PracticeGradedDetail[];
}> {
  const parsed = submitPracticeSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "ข้อมูลคำตอบซ้อมสอบไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "student") {
    return { error: "เฉพาะนักเรียนเท่านั้นที่สามารถส่งคำตอบซ้อมสอบได้" };
  }

  const questionIds = parsed.data.answers.map((a) => a.questionId);
  const admin = createAdminClient();

  const [{ data: questions }, { data: answerKeys }] = await Promise.all([
    admin
      .from("questions")
      .select(
        "id, topic_id, type, prompt_latex, choices_json, topics(title, chapter_order)"
      )
      .in("id", questionIds)
      .eq("is_practice_eligible", true)
      .or(`school_id.is.null,school_id.eq.${profile.school_id}`),
    admin
      .from("question_answer_keys")
      .select("question_id, answer_key_json, solution_latex")
      .in("question_id", questionIds),
  ]);

  const questionMap = new Map((questions ?? []).map((q) => [q.id, q]));
  const keyMap = new Map((answerKeys ?? []).map((k) => [k.question_id, k]));

  let score = 0;
  let maxScore = 0;
  const details: PracticeGradedDetail[] = [];
  const topicAgg = new Map<
    string,
    { topicId: string; topicTitle: string; chapterOrder: number; correct: number; total: number }
  >();

  for (const ans of parsed.data.answers) {
    const q = questionMap.get(ans.questionId);
    if (!q) continue;

    maxScore += 1;
    const keyRow = keyMap.get(q.id);
    const keyJson = (keyRow?.answer_key_json ?? {}) as {
      correct_choice_id?: string;
      accepted_answers?: string[];
    };

    const topic = q.topics as { title?: string; chapter_order?: number } | null;
    const topicTitle = topic?.title ?? "ไม่ระบุบทเรียน";
    const chapterOrder = topic?.chapter_order ?? 0;

    let isCorrect = false;
    if (q.type === "mcq") {
      const picked = ans.choiceId?.trim() ?? "";
      isCorrect = Boolean(
        picked && keyJson.correct_choice_id && picked === keyJson.correct_choice_id
      );
    } else if (q.type === "short") {
      const txt = ans.textLatex?.trim() ?? "";
      isCorrect = Boolean(
        txt &&
          Array.isArray(keyJson.accepted_answers) &&
          gradeShortAnswer(txt, keyJson.accepted_answers)
      );
    }

    if (isCorrect) score += 1;

    const rawChoices = Array.isArray(q.choices_json)
      ? (q.choices_json as Array<{ id?: string; latex?: string }>).filter(
          (c): c is { id: string; latex: string } =>
            typeof c.id === "string" && typeof c.latex === "string"
        )
      : [];

    details.push({
      questionId: q.id,
      topicId: q.topic_id,
      topicTitle,
      chapterOrder,
      type: q.type === "short" ? "short" : "mcq",
      promptLatex: q.prompt_latex,
      choices: rawChoices,
      studentChoiceId: ans.choiceId,
      studentText: ans.textLatex,
      isCorrect,
      correctChoiceId: keyJson.correct_choice_id,
      acceptedAnswers: keyJson.accepted_answers,
      solutionLatex: keyRow?.solution_latex ?? null,
    });

    const prev = topicAgg.get(q.topic_id) ?? {
      topicId: q.topic_id,
      topicTitle,
      chapterOrder,
      correct: 0,
      total: 0,
    };
    prev.total += 1;
    if (isCorrect) prev.correct += 1;
    topicAgg.set(q.topic_id, prev);
  }

  const topicBreakdown: PracticeTopicSummary[] = Array.from(topicAgg.values())
    .map((t) => ({
      ...t,
      accuracyPct: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
    }))
    .sort((a, b) => a.chapterOrder - b.chapterOrder);

  const summaryDetailsJson = details.map((d) => ({
    question_id: d.questionId,
    topic_id: d.topicId,
    student_choice_id: d.studentChoiceId ?? null,
    student_text: d.studentText ?? null,
    is_correct: d.isCorrect,
  }));

  const { data: savedSession, error: saveError } = await supabase
    .from("practice_sessions")
    .insert({
      student_id: user.id,
      topic_ids: parsed.data.topicIds,
      question_count: details.length,
      duration_minutes: parsed.data.durationMinutes,
      time_spent_seconds: parsed.data.timeSpentSeconds,
      score,
      max_score: maxScore,
      details_json: summaryDetailsJson as Json,
    })
    .select("id")
    .single();

  if (saveError) {
    console.error("[submitPracticeSessionAction] Save session error:", saveError);
  }

  revalidatePath("/student/practice");
  return {
    sessionId: savedSession?.id,
    score,
    maxScore,
    timeSpentSeconds: parsed.data.timeSpentSeconds,
    topicBreakdown,
    details,
  };
}
