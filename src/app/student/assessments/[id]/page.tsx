import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Clock } from "lucide-react";
import {
  AssessmentResultView,
  type ResultQuestionDetail,
} from "@/components/student/assessment-result-view";
import {
  ExamRunner,
  type ExamQuestionItem,
  type UploadedImageState,
} from "@/components/student/exam-runner";
import { StartAssessmentButton } from "@/components/student/start-assessment-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { parseAnnotationsMap } from "@/lib/annotations/types";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

interface StudentAssessmentDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function StudentAssessmentDetailPage({
  params,
}: StudentAssessmentDetailPageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: assessment } = await supabase
    .from("assessments")
    .select(
      "id, classroom_id, title, description, mode, time_limit_min, open_at, close_at, is_published, results_released, shuffle_questions, shuffle_choices, track_tab_switches, config_json"
    )
    .eq("id", id)
    .eq("is_published", true)
    .maybeSingle();

  if (!assessment) {
    notFound();
  }

  const { data: submission } = await supabase
    .from("submissions")
    .select("*")
    .eq("assessment_id", assessment.id)
    .eq("student_id", user.id)
    .maybeSingle();

  // Case 1: Already submitted -> show result view
  if (submission && submission.status !== "in_progress") {
    let details: ResultQuestionDetail[] = [];

    if (assessment.results_released) {
      const [{ data: items }, { data: studentAnswers }] = await Promise.all([
        supabase
          .from("assessment_questions")
          .select(
            "question_id, max_score, order_index, questions(id, type, prompt_latex, choices_json)"
          )
          .eq("assessment_id", assessment.id)
          .order("order_index", { ascending: true }),
        supabase
          .from("submission_answers")
          .select("id, question_id, answer_json, image_keys_json, auto_score, final_score, teacher_feedback, annotation_json")
          .eq("submission_id", submission.id),
      ]);

      const questionIds = (items ?? []).map((i) => i.question_id);

      // Fetch answer keys strictly on server ONLY because submission is completed AND results_released === true
      const admin = createAdminClient();
      const { data: answerKeys } =
        questionIds.length > 0
          ? await admin
              .from("question_answer_keys")
              .select("question_id, answer_key_json, solution_latex")
              .in("question_id", questionIds)
          : { data: [] };

      const answerMap = new Map(
        (studentAnswers ?? []).map((a) => [a.question_id, a])
      );
      const keyMap = new Map(
        (answerKeys ?? []).map((k) => [k.question_id, k])
      );

      details = (items ?? []).map((item) => {
        const q = item.questions as {
          id: string;
          type: "mcq" | "short" | "subjective";
          prompt_latex: string;
          choices_json: unknown;
        } | null;
        const ans = answerMap.get(item.question_id);
        const key = keyMap.get(item.question_id);

        const ansJson = (ans?.answer_json ?? {}) as {
          choice_id?: string;
          text_latex?: string;
        };
        const keyJson = (key?.answer_key_json ?? {}) as {
          correct_choice_id?: string;
          accepted_answers?: string[];
        };

        const choices = Array.isArray(q?.choices_json)
          ? (q.choices_json as Array<{ id: string; latex: string }>)
          : [];

        const imageKeys = Array.isArray(ans?.image_keys_json)
          ? (ans.image_keys_json as unknown[]).filter(
              (k): k is string => typeof k === "string" && k.length > 0
            )
          : [];

        const qType =
          q?.type === "short"
            ? "short"
            : q?.type === "subjective"
              ? "subjective"
              : "mcq";

        return {
          questionId: item.question_id,
          answerId: ans?.id,
          type: qType,
          promptLatex: q?.prompt_latex ?? "",
          choices,
          maxScore: Number(item.max_score),
          studentChoiceId: ansJson.choice_id,
          studentText: ansJson.text_latex,
          imageKeys,
          annotations: parseAnnotationsMap(ans?.annotation_json),
          earnedScore: Number(ans?.final_score ?? ans?.auto_score ?? 0),
          isPendingGrading: qType === "subjective" && ans?.final_score === null,
          teacherFeedback: ans?.teacher_feedback ?? null,
          correctChoiceId: keyJson.correct_choice_id,
          acceptedAnswers: keyJson.accepted_answers,
          solutionLatex: key?.solution_latex ?? null,
        };
      });
    }

    return (
      <AssessmentResultView
        title={assessment.title}
        submittedAt={submission.submitted_at}
        submissionStatus={submission.status}
        totalScore={Number(submission.total_score ?? 0)}
        maxPossibleScore={Number(submission.max_possible_score ?? 0)}
        resultsReleased={assessment.results_released}
        details={details}
      />
    );
  }

  // Case 2: Not started yet -> show instruction & start button
  if (!submission) {
    const { count } = await supabase
      .from("assessment_questions")
      .select("question_id", { count: "exact", head: true })
      .eq("assessment_id", assessment.id);

    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Link href="/student/assessments">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            กลับรายการแบบทดสอบ
          </Button>
        </Link>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">{assessment.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {assessment.description ? (
              <p className="text-sm text-muted-foreground">
                {assessment.description}
              </p>
            ) : null}

            <div className="grid gap-3 rounded-lg border bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">จำนวนข้อสอบ</p>
                <p className="font-semibold">{count ?? 0} ข้อ</p>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-xs text-muted-foreground">เวลาทำข้อสอบ</p>
                  <p className="font-semibold">
                    {assessment.time_limit_min
                      ? `${assessment.time_limit_min} นาที`
                      : "ไม่จำกัดเวลา"}
                  </p>
                </div>
              </div>
            </div>

            <StartAssessmentButton assessmentId={assessment.id} />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Case 3: In progress -> fetch questions ONLY (NO question_answer_keys!)
  const [{ data: items }, { data: existingAnswers }] = await Promise.all([
    supabase
      .from("assessment_questions")
      .select(
        "question_id, max_score, order_index, questions(id, type, prompt_latex, choices_json)"
      )
      .eq("assessment_id", assessment.id)
      .order("order_index", { ascending: true }),
    supabase
      .from("submission_answers")
      .select("id, question_id, image_keys_json")
      .eq("submission_id", submission.id),
  ]);

  const initialUploadedImages: Record<string, UploadedImageState> = {};
  for (const row of existingAnswers ?? []) {
    const keys = Array.isArray(row.image_keys_json)
      ? (row.image_keys_json as unknown[]).filter(
          (k): k is string => typeof k === "string" && k.length > 0
        )
      : [];
    if (keys.length > 0) {
      initialUploadedImages[row.question_id] = {
        answerId: row.id,
        imageKeys: keys,
      };
    }
  }

  const examQuestions: ExamQuestionItem[] = (items ?? []).map((item) => {
    const q = item.questions as {
      id: string;
      type: "mcq" | "short" | "subjective";
      prompt_latex: string;
      choices_json: unknown;
    } | null;

    const choices = Array.isArray(q?.choices_json)
      ? (q.choices_json as Array<{ id: string; latex: string }>)
      : [];

    const qType =
      q?.type === "short"
        ? "short"
        : q?.type === "subjective"
          ? "subjective"
          : "mcq";

    return {
      questionId: item.question_id,
      type: qType,
      promptLatex: q?.prompt_latex ?? "",
      choices,
      maxScore: Number(item.max_score),
    };
  });

  const configJson = (assessment.config_json ?? {}) as {
    shuffle_questions?: boolean;
    shuffle_choices?: boolean;
  };
  const shuffleQuestions =
    assessment.shuffle_questions ?? Boolean(configJson.shuffle_questions);
  const shuffleChoices =
    assessment.shuffle_choices ?? Boolean(configJson.shuffle_choices);
  const trackTabSwitches = Boolean(assessment.track_tab_switches);

  const initialDraftAnswers =
    submission.draft_answers &&
    typeof submission.draft_answers === "object" &&
    !Array.isArray(submission.draft_answers)
      ? (submission.draft_answers as Record<
          string,
          { choiceId?: string; textLatex?: string }
        >)
      : undefined;

  return (
    <ExamRunner
      assessmentId={assessment.id}
      submissionId={submission.id}
      studentId={user.id}
      title={assessment.title}
      description={assessment.description}
      timeLimitMin={assessment.time_limit_min}
      startedAt={submission.started_at}
      closeAt={assessment.close_at}
      questions={examQuestions}
      initialUploadedImages={initialUploadedImages}
      initialDraftAnswers={initialDraftAnswers}
      shuffleQuestions={shuffleQuestions}
      shuffleChoices={shuffleChoices}
      trackTabSwitches={trackTabSwitches}
      initialTabSwitchCount={Number(submission.tab_switch_count ?? 0)}
    />
  );
}
