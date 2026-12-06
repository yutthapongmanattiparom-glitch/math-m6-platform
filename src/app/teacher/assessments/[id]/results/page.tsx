import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, Download } from "lucide-react";
import { ToggleResultsButton } from "@/components/assessments/assessment-toggle-buttons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { createClient } from "@/lib/supabase/server";

interface TeacherAssessmentResultsPageProps {
  params: Promise<{ id: string }>;
}

export default async function TeacherAssessmentResultsPage({
  params,
}: TeacherAssessmentResultsPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: assessment } = await supabase
    .from("assessments")
    .select("id, title, classroom_id, results_released, classrooms(name)")
    .eq("id", id)
    .maybeSingle();

  if (!assessment) {
    notFound();
  }

  const [{ data: enrollments }, { data: submissions }, { data: assessmentItems }] =
    await Promise.all([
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
          "id, student_id, status, submitted_at, total_score, max_possible_score"
        )
        .eq("assessment_id", assessment.id),
      supabase
        .from("assessment_questions")
        .select("max_score")
        .eq("assessment_id", assessment.id),
    ]);

  const defaultMaxScore = (assessmentItems ?? []).reduce(
    (sum, item) => sum + Number(item.max_score),
    0
  );

  const submissionMap = new Map(
    (submissions ?? []).map((s) => [s.student_id, s])
  );

  const rows = (enrollments ?? []).map((enrollment) => {
    const profile = enrollment.profiles as {
      id: string;
      full_name: string;
      student_no: string | null;
      classroom_seat_no: number | null;
    } | null;
    const sub = submissionMap.get(enrollment.student_id);
    return {
      studentId: enrollment.student_id,
      submissionId: sub?.id ?? null,
      seatNo: enrollment.seat_no ?? profile?.classroom_seat_no ?? null,
      studentNo: profile?.student_no ?? "-",
      fullName: profile?.full_name ?? "ไม่ระบุชื่อ",
      status: sub?.status ?? "not_started",
      totalScore: sub?.total_score ?? null,
      maxScore: sub?.max_possible_score ?? defaultMaxScore,
      submittedAt: sub?.submitted_at ?? null,
    };
  });

  rows.sort((a, b) => (a.seatNo ?? 9999) - (b.seatNo ?? 9999));

  const pendingGradeCount = rows.filter((r) => r.status === "submitted").length;

  const submittedScores = rows
    .filter((r) => r.status !== "not_started" && r.status !== "in_progress" && r.totalScore !== null)
    .map((r) => Number(r.totalScore));

  const avgScore =
    submittedScores.length > 0
      ? (
          submittedScores.reduce((a, b) => a + b, 0) / submittedScores.length
        ).toFixed(2)
      : "-";

  const classroomName =
    (assessment.classrooms as { name?: string } | null)?.name ?? "-";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/teacher/assessments">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              กลับรายการแบบทดสอบ
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{assessment.title}</h1>
            <p className="text-sm text-muted-foreground">
              ห้องเรียน: {classroomName} • คะแนนเต็ม {defaultMaxScore} คะแนน
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/teacher/assessments/${assessment.id}/grade`}>
            <Button variant="outline" size="sm">
              <ClipboardCheck className="h-4 w-4" />
              ตรวจข้อสอบอัตนัย
              {pendingGradeCount > 0 ? ` (${pendingGradeCount})` : ""}
            </Button>
          </Link>

          <a href={`/api/teacher/assessments/${assessment.id}/export`}>
            <Button variant="outline" size="sm">
              <Download className="h-4 w-4" />
              ส่งออกคะแนน (CSV / ปพ.5)
            </Button>
          </a>

          <ToggleResultsButton
            assessmentId={assessment.id}
            resultsReleased={assessment.results_released}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              จำนวนนักเรียนทั้งหมด
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{rows.length} คน</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              ส่งคำตอบแล้ว
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{submittedScores.length} คน</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              คะแนนเฉลี่ย
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">
              {avgScore} {avgScore !== "-" ? `/ ${defaultMaxScore}` : ""}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">ตารางผลคะแนนรายบุคคล</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">เลขที่</TableHead>
                <TableHead className="w-28">รหัสนักเรียน</TableHead>
                <TableHead>ชื่อ–นามสกุล</TableHead>
                <TableHead>สถานะ</TableHead>
                <TableHead className="text-right">คะแนน</TableHead>
                <TableHead className="text-right">เวลาที่ส่ง</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    ยังไม่มีนักเรียนในห้องเรียนนี้
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.studentId}>
                    <TableCell>{row.seatNo ?? "-"}</TableCell>
                    <TableCell>{row.studentNo}</TableCell>
                    <TableCell className="font-medium">{row.fullName}</TableCell>
                    <TableCell>
                      {row.status === "not_started" ? (
                        <Badge variant="outline">ยังไม่ทำ</Badge>
                      ) : row.status === "in_progress" ? (
                        <Badge variant="secondary">กำลังทำ</Badge>
                      ) : row.status === "submitted" ? (
                        <Link
                          href={`/teacher/assessments/${assessment.id}/grade?submissionId=${row.submissionId}`}
                        >
                          <Badge variant="secondary" className="cursor-pointer bg-amber-100 text-amber-800 hover:bg-amber-200">
                            รอครูตรวจ
                          </Badge>
                        </Link>
                      ) : (
                        <Badge>ตรวจแล้ว</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {row.totalScore !== null
                        ? `${row.totalScore} / ${row.maxScore}`
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">
                      {row.submittedAt
                        ? new Date(row.submittedAt).toLocaleString("th-TH")
                        : "-"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
