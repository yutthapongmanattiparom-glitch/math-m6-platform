import Link from "next/link";
import { BarChart3, ClipboardCheck, Edit, Plus } from "lucide-react";
import {
  TogglePublishedButton,
  ToggleResultsButton,
} from "@/components/assessments/assessment-toggle-buttons";
import { DeleteAssessmentButton } from "@/components/assessments/delete-assessment-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getTeacherOrAdminAuth } from "@/lib/auth/classroom-access";

const MODE_LABELS: Record<string, string> = {
  practice: "แบบฝึกหัด",
  exam: "แบบทดสอบ",
  diagnostic: "ทดสอบก่อนเรียน",
};

export default async function TeacherAssessmentsPage() {
  const auth = await getTeacherOrAdminAuth();
  if ("error" in auth) {
    return null;
  }

  let query = auth.supabase
    .from("assessments")
    .select(
      "id, title, mode, time_limit_min, is_published, results_released, created_at, classrooms!inner(name, school_id, teacher_id), assessment_questions(question_id, questions(type)), submissions(id, status)"
    )
    .eq("classrooms.school_id", auth.profile.school_id)
    .order("created_at", { ascending: false });

  if (auth.profile.role === "teacher") {
    query = query.eq("classrooms.teacher_id", auth.profile.id);
  }

  const { data: assessments } = await query;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">จัดการแบบฝึกหัดและแบบทดสอบ</h1>
          <p className="text-sm text-muted-foreground">
            สร้างชุดข้อสอบจากคลัง กำหนดห้องเรียน เปิด–ปิดรับคำตอบ และดูผลคะแนน
          </p>
        </div>
        <Link href="/teacher/assessments/new">
          <Button>
            <Plus className="h-4 w-4" />
            สร้างชุดแบบทดสอบ
          </Button>
        </Link>
      </div>

      {!assessments || assessments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-muted-foreground">
              ยังไม่มีชุดแบบทดสอบในระบบ
            </p>
            <Link href="/teacher/assessments/new" className="mt-4 inline-block">
              <Button variant="outline">สร้างชุดแบบทดสอบแรก</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {assessments.map((assessment) => {
            const classroomName =
              (assessment.classrooms as { name?: string } | null)?.name ?? "-";
            const assessmentItems = Array.isArray(assessment.assessment_questions)
              ? assessment.assessment_questions
              : [];
            const questionCount = assessmentItems.length;
            const hasSubjective = assessmentItems.some((item) => {
              const q = (item as { questions?: { type?: string } | null }).questions;
              return q?.type === "subjective";
            });
            const pendingCount = Array.isArray(assessment.submissions)
              ? assessment.submissions.filter(
                  (s) => (s as { status?: string }).status === "submitted"
                ).length
              : 0;
            const submissionCount = Array.isArray(assessment.submissions)
              ? assessment.submissions.filter(
                  (s) => (s as { status?: string }).status !== "in_progress"
                ).length
              : 0;

            return (
              <Card key={assessment.id}>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg">{assessment.title}</CardTitle>
                      <Badge variant="outline">
                        {MODE_LABELS[assessment.mode] ?? assessment.mode}
                      </Badge>
                      <Badge
                        variant={assessment.is_published ? "default" : "secondary"}
                      >
                        {assessment.is_published ? "เปิดรับคำตอบ" : "ปิดรับคำตอบ"}
                      </Badge>
                      {assessment.results_released ? (
                        <Badge variant="secondary">เปิดเฉลยแล้ว</Badge>
                      ) : null}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      ห้องเรียน: {classroomName} • จำนวน {questionCount} ข้อ •{" "}
                      {assessment.time_limit_min
                        ? `จำกัดเวลา ${assessment.time_limit_min} นาที`
                        : "ไม่จำกัดเวลา"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <TogglePublishedButton
                      assessmentId={assessment.id}
                      isPublished={assessment.is_published}
                    />
                    <ToggleResultsButton
                      assessmentId={assessment.id}
                      resultsReleased={assessment.results_released}
                    />
                    <Link href={`/teacher/assessments/${assessment.id}/edit`}>
                      <Button variant="outline" size="sm">
                        <Edit className="h-4 w-4" />
                        แก้ไข
                      </Button>
                    </Link>
                    {hasSubjective ? (
                      <Link href={`/teacher/assessments/${assessment.id}/grade`}>
                        <Button variant="outline" size="sm">
                          <ClipboardCheck className="h-4 w-4" />
                          ตรวจข้อสอบอัตนัย
                          {pendingCount > 0 ? (
                            <Badge variant="secondary" className="ml-1 bg-amber-100 text-amber-800">
                              {pendingCount}
                            </Badge>
                          ) : null}
                        </Button>
                      </Link>
                    ) : null}
                    <Link href={`/teacher/assessments/${assessment.id}/results`}>
                      <Button size="sm">
                        <BarChart3 className="h-4 w-4" />
                        ดูผลคะแนน
                      </Button>
                    </Link>
                    <DeleteAssessmentButton
                      assessmentId={assessment.id}
                      assessmentTitle={assessment.title}
                      submissionCount={submissionCount}
                    />
                  </div>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
