import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AssessmentEditor } from "@/components/assessments/assessment-editor";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { assertCanManageAssessment } from "@/lib/auth/classroom-access";

interface EditAssessmentPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditAssessmentPage({
  params,
}: EditAssessmentPageProps) {
  const { id } = await params;
  const access = await assertCanManageAssessment(id);
  if ("error" in access) {
    notFound();
  }
  const supabase = access.supabase;

  let classroomQuery = supabase
    .from("classrooms")
    .select("*")
    .eq("school_id", access.profile.school_id)
    .eq("is_archived", false)
    .order("created_at", { ascending: false });

  if (access.profile.role === "teacher") {
    classroomQuery = classroomQuery.eq("teacher_id", access.profile.id);
  }

  const [
    { data: assessment },
    { data: items },
    { data: classrooms },
    { data: topics },
    { data: questions },
    { count: submissionCount },
  ] = await Promise.all([
    supabase.from("assessments").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("assessment_questions")
      .select("question_id, max_score, order_index")
      .eq("assessment_id", id)
      .order("order_index", { ascending: true }),
    classroomQuery,
    supabase.from("topics").select("*").order("chapter_order", { ascending: true }),
    supabase
      .from("questions")
      .select("id, topic_id, type, prompt_latex, difficulty_level")
      .in("type", ["mcq", "short", "subjective"])
      .order("created_at", { ascending: false }),
    supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("assessment_id", id)
      .neq("status", "in_progress"),
  ]);

  if (!assessment) {
    notFound();
  }

  const validQuestions = (questions ?? []).filter(
    (q): q is { id: string; topic_id: string; type: "mcq" | "short" | "subjective"; prompt_latex: string; difficulty_level: number } =>
      q.type === "mcq" || q.type === "short" || q.type === "subjective"
  );

  const config = (assessment.config_json ?? {}) as {
    shuffle_questions?: boolean;
    shuffle_choices?: boolean;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/teacher/assessments">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            กลับรายการแบบทดสอบ
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">แก้ไขชุดแบบทดสอบ</h1>
        </div>
      </div>

      {(submissionCount ?? 0) > 0 ? (
        <Alert variant="destructive">
          <p>
            คำเตือน: ชุดแบบทดสอบนี้มีนักเรียนส่งคำตอบแล้ว {submissionCount} คน
            การเพิ่ม ลบ หรือปรับคะแนนข้อสอบอาจส่งผลต่อคะแนนรวมของนักเรียนที่ส่งแล้ว
          </p>
        </Alert>
      ) : null}

      <AssessmentEditor
        classrooms={classrooms ?? []}
        topics={topics ?? []}
        questions={validQuestions}
        initialData={{
          id: assessment.id,
          classroomId: assessment.classroom_id,
          title: assessment.title,
          description: assessment.description ?? "",
          mode: assessment.mode,
          timeLimitMin: assessment.time_limit_min,
          openAt: assessment.open_at,
          closeAt: assessment.close_at,
          isPublished: assessment.is_published,
          resultsReleased: assessment.results_released,
          shuffleQuestions:
            assessment.shuffle_questions ?? Boolean(config.shuffle_questions),
          shuffleChoices:
            assessment.shuffle_choices ?? Boolean(config.shuffle_choices),
          trackTabSwitches: Boolean(assessment.track_tab_switches),
          items: (items ?? []).map((item) => ({
            questionId: item.question_id,
            maxScore: Number(item.max_score),
          })),
        }}
      />
    </div>
  );
}
