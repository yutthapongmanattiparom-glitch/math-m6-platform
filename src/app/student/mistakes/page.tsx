import { redirect } from "next/navigation";
import {
  MistakeBankList,
  type MistakeBankItem,
} from "@/components/student/mistake-bank-list";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function StudentMistakesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // 1. Check if student currently has any in_progress assessment to prevent answer-key leakage
  const { data: activeSubmissions } = await supabase
    .from("submissions")
    .select("assessment_id")
    .eq("student_id", user.id)
    .eq("status", "in_progress");

  const activeAssessmentIds = (activeSubmissions ?? []).map((s) => s.assessment_id);
  const inProgressQuestionIds = new Set<string>();

  if (activeAssessmentIds.length > 0) {
    const { data: activeQuestions } = await supabase
      .from("assessment_questions")
      .select("question_id")
      .in("assessment_id", activeAssessmentIds);

    for (const row of activeQuestions ?? []) {
      inProgressQuestionIds.add(row.question_id);
    }
  }

  // 2. Fetch student's mistake_bank entries
  const admin = createAdminClient();
  const { data: mistakes } = await admin
    .from("mistake_bank")
    .select(
      "id, question_id, submission_answer_id, is_resolved, created_at, questions(id, topic_id, type, prompt_latex, topics(id, title, chapter_order)), submission_answers(id, teacher_feedback, submissions(id, status, assessments(id, title, results_released)))"
    )
    .eq("student_id", user.id)
    .order("created_at", { ascending: false });

  // 3. Determine which questions are safe to reveal solution_latex
  const safeSolutionQuestionIds = new Set<string>();
  for (const m of mistakes ?? []) {
    const subAns = m.submission_answers as {
      submissions?: {
        status?: string;
        assessments?: { results_released?: boolean } | null;
      } | null;
    } | null;

    const resultsReleased = Boolean(
      subAns?.submissions?.assessments?.results_released
    );
    const subStatus = subAns?.submissions?.status;

    if (
      resultsReleased &&
      subStatus !== "in_progress" &&
      !inProgressQuestionIds.has(m.question_id)
    ) {
      safeSolutionQuestionIds.add(m.question_id);
    }
  }

  const solutionMap = new Map<string, string | null>();
  if (safeSolutionQuestionIds.size > 0) {
    const { data: keys } = await admin
      .from("question_answer_keys")
      .select("question_id, solution_latex")
      .in("question_id", Array.from(safeSolutionQuestionIds));

    for (const k of keys ?? []) {
      solutionMap.set(k.question_id, k.solution_latex);
    }
  }

  const items: MistakeBankItem[] = (mistakes ?? [])
    .filter((m) => Boolean(m.questions))
    .map((m) => {
      const q = m.questions as {
        id: string;
        topic_id: string;
        type: "mcq" | "short" | "subjective";
        prompt_latex: string;
        topics: { id: string; title: string; chapter_order: number } | null;
      };
      const subAns = m.submission_answers as {
        teacher_feedback?: string | null;
        submissions?: {
          assessments?: { title?: string } | null;
        } | null;
      } | null;

      const canShowSolution = safeSolutionQuestionIds.has(m.question_id);

      return {
        id: m.id,
        questionId: m.question_id,
        topicId: q.topic_id,
        topicTitle: q.topics?.title ?? "ไม่ระบุบทเรียน",
        chapterOrder: q.topics?.chapter_order ?? 0,
        questionType: q.type,
        promptLatex: q.prompt_latex,
        assessmentTitle: subAns?.submissions?.assessments?.title ?? null,
        teacherFeedback: subAns?.teacher_feedback ?? null,
        canShowSolution,
        solutionLatex: canShowSolution
          ? (solutionMap.get(m.question_id) ?? null)
          : null,
        isResolved: m.is_resolved,
        createdAt: m.created_at,
      };
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">คลังทบทวนข้อที่ตอบผิด</h1>
        <p className="text-sm text-muted-foreground">
          รวบรวมโจทย์ที่ตอบผิดหรือยังได้คะแนนไม่ถึงเกณฑ์ เพื่อทบทวนซ้ำแยกตามบทเรียน
        </p>
      </div>

      <MistakeBankList items={items} />
    </div>
  );
}
