import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { QuestionEditor } from "@/components/questions/question-editor";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { ChoiceId } from "@/lib/validations/assessment";

interface EditQuestionPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditQuestionPage({ params }: EditQuestionPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: question }, { data: answerKey }, { data: topics }] =
    await Promise.all([
      supabase.from("questions").select("*").eq("id", id).maybeSingle(),
      supabase
        .from("question_answer_keys")
        .select("*")
        .eq("question_id", id)
        .maybeSingle(),
      supabase.from("topics").select("*").order("chapter_order", { ascending: true }),
    ]);

  if (!question) {
    notFound();
  }

  const rawChoices = Array.isArray(question.choices_json)
    ? (question.choices_json as Array<{ id?: string; latex?: string }>)
    : [];

  const choices: Array<{ id: ChoiceId; latex: string }> = (["a", "b", "c", "d"] as const).map(
    (choiceId) => {
      const found = rawChoices.find((c) => c.id === choiceId);
      return { id: choiceId, latex: found?.latex ?? "" };
    }
  );

  const keyObj = (answerKey?.answer_key_json ?? {}) as {
    correct_choice_id?: string;
    accepted_answers?: string[];
  };

  const correctChoiceId: ChoiceId =
    keyObj.correct_choice_id === "b" ||
    keyObj.correct_choice_id === "c" ||
    keyObj.correct_choice_id === "d"
      ? keyObj.correct_choice_id
      : "a";

  const acceptedAnswersText = Array.isArray(keyObj.accepted_answers)
    ? keyObj.accepted_answers.join(", ")
    : "";

  const rubricItems = Array.isArray(question.rubric_json)
    ? (question.rubric_json as Array<{ id?: string; criterion?: string; max_points?: number }>).map(
        (r, idx) => ({
          id: r.id ?? `step-${idx + 1}`,
          criterion: r.criterion ?? "",
          maxPoints: Number(r.max_points ?? 1),
        })
      )
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/teacher/questions">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            กลับคลังข้อสอบ
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">แก้ไขโจทย์ข้อสอบ</h1>
        </div>
      </div>

      <QuestionEditor
        topics={topics ?? []}
        initialData={{
          id: question.id,
          topicId: question.topic_id,
          type: question.type,
          promptLatex: question.prompt_latex,
          difficultyLevel: question.difficulty_level,
          choices,
          correctChoiceId,
          acceptedAnswersText,
          rubricItems,
          solutionLatex: answerKey?.solution_latex ?? "",
          gradingNotes: answerKey?.grading_notes ?? "",
          isPracticeEligible: Boolean(question.is_practice_eligible),
        }}
      />
    </div>
  );
}
