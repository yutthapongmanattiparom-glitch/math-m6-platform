import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  GradingStudio,
  type GradingQuestionInfo,
  type GradingSubmissionItem,
} from "@/components/assessments/grading-studio";
import { Button } from "@/components/ui/button";
import { parseAnnotationsMap } from "@/lib/annotations/types";
import { assertCanManageAssessment } from "@/lib/auth/classroom-access";

interface TeacherGradePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ submissionId?: string }>;
}

export default async function TeacherGradePage({
  params,
  searchParams,
}: TeacherGradePageProps) {
  const { id } = await params;
  const { submissionId: initialSubmissionId } = await searchParams;
  const access = await assertCanManageAssessment(id);
  if ("error" in access) {
    notFound();
  }
  const supabase = access.supabase;

  const { data: assessment } = await supabase
    .from("assessments")
    .select("id, title, classroom_id, track_tab_switches, classrooms(name)")
    .eq("id", id)
    .maybeSingle();

  if (!assessment) {
    notFound();
  }

  const [{ data: items }, { data: enrollments }, { data: submissions }] =
    await Promise.all([
      supabase
        .from("assessment_questions")
        .select(
          "question_id, max_score, order_index, questions(id, type, prompt_latex, rubric_json)"
        )
        .eq("assessment_id", assessment.id)
        .order("order_index", { ascending: true }),
      supabase
        .from("classroom_enrollments")
        .select(
          "student_id, seat_no, profiles(id, full_name, student_no, classroom_seat_no)"
        )
        .eq("classroom_id", assessment.classroom_id)
        .eq("status", "active"),
      supabase
        .from("submissions")
        .select(
          "id, student_id, status, submitted_at, total_score, max_possible_score, tab_switch_count, tab_switch_logs"
        )
        .eq("assessment_id", assessment.id)
        .in("status", ["submitted", "ai_graded", "verified"]),
    ]);

  const subjectiveItems = (items ?? []).filter((item) => {
    const q = item.questions as { type?: string } | null;
    return q?.type === "subjective";
  });

  const subjectiveQuestionIds = subjectiveItems.map((i) => i.question_id);

  const { data: answerKeys } =
    subjectiveQuestionIds.length > 0
      ? await supabase
          .from("question_answer_keys")
          .select("question_id, grading_notes")
          .in("question_id", subjectiveQuestionIds)
      : { data: [] };

  const keyNoteMap = new Map(
    (answerKeys ?? []).map((k) => [k.question_id, k.grading_notes])
  );

  const gradingQuestions: GradingQuestionInfo[] = subjectiveItems.map((item) => {
    const q = item.questions as {
      id: string;
      prompt_latex: string;
      rubric_json: unknown;
    };

    const rubricItems = Array.isArray(q.rubric_json)
      ? (
          q.rubric_json as Array<{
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

    return {
      questionId: item.question_id,
      orderIndex: item.order_index,
      promptLatex: q.prompt_latex,
      maxScore: Number(item.max_score),
      rubricItems,
      gradingNotes: keyNoteMap.get(item.question_id) ?? null,
    };
  });

  const submissionIds = (submissions ?? []).map((s) => s.id);
  const { data: allAnswers } =
    submissionIds.length > 0 && subjectiveQuestionIds.length > 0
      ? await supabase
          .from("submission_answers")
          .select(
            "id, submission_id, question_id, answer_json, image_keys_json, final_score, rubric_scores_json, teacher_feedback, annotation_json"
          )
          .in("submission_id", submissionIds)
          .in("question_id", subjectiveQuestionIds)
      : { data: [] };

  const enrollmentMap = new Map(
    (enrollments ?? []).map((e) => [e.student_id, e])
  );

  const answersBySub = new Map<string, typeof allAnswers>();
  for (const ans of allAnswers ?? []) {
    const list = answersBySub.get(ans.submission_id) ?? [];
    list.push(ans);
    answersBySub.set(ans.submission_id, list);
  }

  const gradingSubmissions: GradingSubmissionItem[] = (submissions ?? [])
    .map((sub) => {
      const enrollment = enrollmentMap.get(sub.student_id);
      const profile = enrollment?.profiles as {
        full_name?: string;
        student_no?: string | null;
        classroom_seat_no?: number | null;
      } | null;

      const subAnswers = (answersBySub.get(sub.id) ?? []).map((ans) => {
        const ansJson = (ans.answer_json ?? {}) as { text_latex?: string };
        const imageKeys = Array.isArray(ans.image_keys_json)
          ? (ans.image_keys_json as unknown[]).filter(
              (k): k is string => typeof k === "string" && k.length > 0
            )
          : [];
        const rubricScores =
          ans.rubric_scores_json && typeof ans.rubric_scores_json === "object"
            ? (ans.rubric_scores_json as Record<string, number>)
            : {};

        return {
          answerId: ans.id,
          questionId: ans.question_id,
          textLatex: ansJson.text_latex ?? "",
          imageKeys,
          finalScore:
            ans.final_score !== null && ans.final_score !== undefined
              ? Number(ans.final_score)
              : null,
          rubricScores,
          teacherFeedback: ans.teacher_feedback ?? "",
          annotations: parseAnnotationsMap(ans.annotation_json),
        };
      });

      const tabSwitchLogs = Array.isArray(sub.tab_switch_logs)
        ? (sub.tab_switch_logs as Array<{ timestamp?: string; reason?: string }>)
            .filter(
              (entry): entry is { timestamp: string; reason?: string } =>
                typeof entry?.timestamp === "string"
            )
        : [];

      return {
        submissionId: sub.id,
        studentId: sub.student_id,
        seatNo: enrollment?.seat_no ?? profile?.classroom_seat_no ?? null,
        studentNo: profile?.student_no ?? "-",
        fullName: profile?.full_name ?? "ไม่ระบุชื่อ",
        status: sub.status as "submitted" | "verified" | "ai_graded",
        submittedAt: sub.submitted_at,
        totalScore: Number(sub.total_score ?? 0),
        maxPossibleScore: Number(sub.max_possible_score ?? 0),
        tabSwitchCount: Number(sub.tab_switch_count ?? 0),
        tabSwitchLogs,
        answers: subAnswers,
      };
    })
    .sort((a, b) => (a.seatNo ?? 9999) - (b.seatNo ?? 9999));

  const classroomName =
    (assessment.classrooms as { name?: string } | null)?.name ?? "-";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href={`/teacher/assessments/${assessment.id}/results`}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              กลับหน้าผลคะแนน
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              ตรวจข้อสอบอัตนัย: {assessment.title}
            </h1>
            <p className="text-sm text-muted-foreground">
              ห้องเรียน: {classroomName}
            </p>
          </div>
        </div>
      </div>

      <GradingStudio
        assessmentId={assessment.id}
        trackTabSwitches={Boolean(assessment.track_tab_switches)}
        questions={gradingQuestions}
        submissions={gradingSubmissions}
        initialSubmissionId={initialSubmissionId}
      />
    </div>
  );
}
