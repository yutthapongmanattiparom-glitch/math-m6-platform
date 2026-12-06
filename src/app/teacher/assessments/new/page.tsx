import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AssessmentEditor } from "@/components/assessments/assessment-editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getTeacherOrAdminAuth } from "@/lib/auth/classroom-access";

export default async function NewAssessmentPage() {
  const auth = await getTeacherOrAdminAuth();
  if ("error" in auth) {
    return null;
  }

  let classroomQuery = auth.supabase
    .from("classrooms")
    .select("*")
    .eq("school_id", auth.profile.school_id)
    .eq("is_archived", false)
    .order("created_at", { ascending: false });

  if (auth.profile.role === "teacher") {
    classroomQuery = classroomQuery.eq("teacher_id", auth.profile.id);
  }

  const [{ data: classrooms }, { data: topics }, { data: questions }] =
    await Promise.all([
      classroomQuery,
      auth.supabase.from("topics").select("*").order("chapter_order", { ascending: true }),
      auth.supabase
        .from("questions")
        .select("id, topic_id, type, prompt_latex, difficulty_level")
        .in("type", ["mcq", "short", "subjective"])
        .order("created_at", { ascending: false }),
    ]);

  const validQuestions = (questions ?? []).filter(
    (q): q is { id: string; topic_id: string; type: "mcq" | "short" | "subjective"; prompt_latex: string; difficulty_level: number } =>
      q.type === "mcq" || q.type === "short" || q.type === "subjective"
  );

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
          <h1 className="text-2xl font-bold tracking-tight">สร้างชุดแบบทดสอบใหม่</h1>
        </div>
      </div>

      {!classrooms || classrooms.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-sm text-muted-foreground">
              กรุณาสร้างห้องเรียนก่อนสร้างชุดแบบทดสอบ
            </p>
            <Link href="/teacher/dashboard" className="mt-4 inline-block">
              <Button variant="outline">ไปหน้าจัดการห้องเรียน</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <AssessmentEditor
          classrooms={classrooms}
          topics={topics ?? []}
          questions={validQuestions}
        />
      )}
    </div>
  );
}
