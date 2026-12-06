import Link from "next/link";
import { redirect } from "next/navigation";
import { Edit, Plus } from "lucide-react";
import { MathContent } from "@/components/math/math-content";
import { BulkImportQuestionsDialog } from "@/components/questions/bulk-import-dialog";
import { DeleteQuestionButton } from "@/components/questions/delete-question-button";
import {
  BulkPracticeControls,
  PracticeToggleButton,
} from "@/components/questions/practice-toggle-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

const TYPE_LABELS: Record<string, string> = {
  mcq: "ปรนัย",
  short: "เติมคำตอบ",
  subjective: "อัตนัย",
};

interface TeacherQuestionsPageProps {
  searchParams: Promise<{ topic?: string; type?: string }>;
}

export default async function TeacherQuestionsPage({
  searchParams,
}: TeacherQuestionsPageProps) {
  const { topic: topicFilter, type: typeFilter } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("school_id")
    .eq("id", user.id)
    .single();

  const { data: topics } = await supabase
    .from("topics")
    .select("id, title, chapter_order, track")
    .order("chapter_order", { ascending: true });

  let query = supabase
    .from("questions")
    .select(
      "id, school_id, topic_id, type, prompt_latex, difficulty_level, is_practice_eligible, created_at"
    )
    .in("type", ["mcq", "short", "subjective"])
    .order("created_at", { ascending: false });

  if (topicFilter) {
    query = query.eq("topic_id", topicFilter);
  }
  if (typeFilter === "mcq" || typeFilter === "short" || typeFilter === "subjective") {
    query = query.eq("type", typeFilter);
  }

  const { data: questions } = await query;

  const topicMap = new Map((topics ?? []).map((t) => [t.id, t]));
  const ownAutoGradableIds = (questions ?? [])
    .filter(
      (q) =>
        q.school_id === profile?.school_id &&
        (q.type === "mcq" || q.type === "short")
    )
    .map((q) => q.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">คลังข้อสอบคณิตศาสตร์ ม.6</h1>
          <p className="text-sm text-muted-foreground">
            สร้างและจัดการโจทย์ปรนัยและเติมคำตอบสั้นพร้อมเฉลยวิธีทำ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BulkImportQuestionsDialog topics={topics ?? []} />
          <Link href="/teacher/questions/new">
            <Button>
              <Plus className="h-4 w-4" />
              เพิ่มโจทย์ใหม่
            </Button>
          </Link>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <form method="GET" className="flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1 space-y-1">
              <label htmlFor="topic" className="text-xs font-medium text-muted-foreground">
                กรองตามหัวข้อบทเรียน
              </label>
              <select
                id="topic"
                name="topic"
                defaultValue={topicFilter ?? ""}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">ทุกหัวข้อบทเรียน</option>
                {(topics ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    บทที่ {t.chapter_order}: {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="w-44 space-y-1">
              <label htmlFor="type" className="text-xs font-medium text-muted-foreground">
                ประเภทข้อสอบ
              </label>
              <select
                id="type"
                name="type"
                defaultValue={typeFilter ?? ""}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">ทุกประเภท</option>
                <option value="mcq">ปรนัย</option>
                <option value="short">เติมคำตอบ</option>
                <option value="subjective">อัตนัย (แสดงวิธีทำ)</option>
              </select>
            </div>

            <Button type="submit" variant="outline">
              กรองข้อมูล
            </Button>
            {(topicFilter || typeFilter) && (
              <Link href="/teacher/questions">
                <Button type="button" variant="ghost">
                  ล้างตัวกรอง
                </Button>
              </Link>
            )}
          </form>
        </CardContent>
      </Card>

      {!questions || questions.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-muted-foreground">
              ยังไม่มีโจทย์ในคลังข้อสอบที่ตรงกับเงื่อนไข
            </p>
            <Link href="/teacher/questions/new" className="mt-4 inline-block">
              <Button variant="outline">สร้างโจทย์ข้อแรก</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <BulkPracticeControls eligibleCandidateIds={ownAutoGradableIds} />
          {questions.map((question, idx) => {
            const topic = topicMap.get(question.topic_id);
            const isOwnSchool = question.school_id === profile?.school_id;
            const isAutoGradable =
              question.type === "mcq" || question.type === "short";

            return (
              <Card key={question.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">ข้อที่ {idx + 1}</Badge>
                      <Badge variant="outline">
                        {TYPE_LABELS[question.type] ?? question.type}
                      </Badge>
                      <Badge variant="outline">
                        ความยาก {question.difficulty_level}/5
                      </Badge>
                      {question.is_practice_eligible ? (
                        <Badge variant="success">ซ้อมสอบ A-Level</Badge>
                      ) : null}
                      {topic ? (
                        <span className="text-xs text-muted-foreground">
                          บทที่ {topic.chapter_order}: {topic.title}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {isOwnSchool ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {isAutoGradable ? (
                        <PracticeToggleButton
                          questionId={question.id}
                          isEligible={Boolean(question.is_practice_eligible)}
                        />
                      ) : null}
                      <Link href={`/teacher/questions/${question.id}/edit`}>
                        <Button variant="outline" size="sm">
                          <Edit className="h-4 w-4" />
                          <span className="sr-only sm:not-sr-only">แก้ไข</span>
                        </Button>
                      </Link>
                      <DeleteQuestionButton questionId={question.id} />
                    </div>
                  ) : (
                    <Badge variant="secondary">คลังข้อสอบกลาง</Badge>
                  )}
                </CardHeader>
                <CardContent>
                  <CardTitle className="sr-only">โจทย์</CardTitle>
                  <MathContent content={question.prompt_latex} />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
