import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

const MODE_LABELS: Record<string, string> = {
  practice: "แบบฝึกหัด",
  exam: "แบบทดสอบ",
  diagnostic: "ทดสอบก่อนเรียน",
};

export default async function StudentAssessmentsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: assessments }, { data: submissions }] = await Promise.all([
    supabase
      .from("assessments")
      .select(
        "id, title, description, mode, time_limit_min, open_at, close_at, results_released, classrooms(name)"
      )
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("submissions")
      .select(
        "id, assessment_id, status, total_score, max_possible_score, submitted_at"
      )
      .eq("student_id", user.id),
  ]);

  const submissionMap = new Map(
    (submissions ?? []).map((s) => [s.assessment_id, s])
  );
  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">แบบฝึกหัดและแบบทดสอบ</h1>
        <p className="text-sm text-muted-foreground">
          รายการแบบฝึกหัดและแบบทดสอบของห้องเรียนที่คุณสังกัดอยู่
        </p>
      </div>

      {!assessments || assessments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-muted-foreground">
              ยังไม่มีแบบฝึกหัดหรือแบบทดสอบที่เปิดให้ทำในขณะนี้
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {assessments.map((assessment) => {
            const sub = submissionMap.get(assessment.id);
            const classroomName =
              (assessment.classrooms as { name?: string } | null)?.name ?? "-";

            const isNotOpenYet =
              assessment.open_at &&
              new Date(assessment.open_at).getTime() > nowMs;
            const isClosed =
              assessment.close_at &&
              new Date(assessment.close_at).getTime() < nowMs;
            const isSubmitted = sub && sub.status !== "in_progress";

            return (
              <Card key={assessment.id}>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="text-lg">{assessment.title}</CardTitle>
                      <Badge variant="outline">
                        {MODE_LABELS[assessment.mode] ?? assessment.mode}
                      </Badge>
                      {isSubmitted ? (
                        <Badge className="gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          ส่งแล้ว
                        </Badge>
                      ) : sub?.status === "in_progress" ? (
                        <Badge variant="secondary" className="gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          กำลังทำ
                        </Badge>
                      ) : isNotOpenYet ? (
                        <Badge variant="outline">ยังไม่เปิด</Badge>
                      ) : isClosed ? (
                        <Badge variant="destructive">หมดเวลา</Badge>
                      ) : (
                        <Badge variant="secondary">เปิดให้ทำ</Badge>
                      )}
                    </div>

                    <p className="text-sm text-muted-foreground">
                      ห้องเรียน: {classroomName} •{" "}
                      {assessment.time_limit_min
                        ? `เวลาทำ ${assessment.time_limit_min} นาที`
                        : "ไม่จำกัดเวลา"}
                    </p>

                    {isSubmitted && assessment.results_released && sub.total_score !== null ? (
                      <p className="text-sm font-semibold text-primary">
                        คะแนนที่ได้: {sub.total_score} / {sub.max_possible_score} คะแนน
                      </p>
                    ) : null}
                  </div>

                  <div>
                    {isSubmitted ? (
                      <Link href={`/student/assessments/${assessment.id}`}>
                        <Button variant="outline">
                          {assessment.results_released ? "ดูคะแนนและเฉลย" : "ดูสถานะ"}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    ) : !isNotOpenYet && !isClosed ? (
                      <Link href={`/student/assessments/${assessment.id}`}>
                        <Button>
                          {sub?.status === "in_progress" ? "ทำต่อ" : "เข้าทำข้อสอบ"}
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    ) : null}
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
