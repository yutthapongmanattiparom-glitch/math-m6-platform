import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, Download } from "lucide-react";
import { ToggleResultsButton } from "@/components/assessments/assessment-toggle-buttons";
import {
  ItemAnalysisPanel,
  type DistractorStat,
  type ItemAnalysisEntry,
} from "@/components/assessments/item-analysis-panel";
import { MissingSubmissionsCard } from "@/components/assessments/missing-submissions-card";
import {
  TabSwitchBadge,
  type TabSwitchLogEntry,
} from "@/components/assessments/tab-switch-badge";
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
import { assertCanManageAssessment } from "@/lib/auth/classroom-access";

interface TeacherAssessmentResultsPageProps {
  params: Promise<{ id: string }>;
}

export default async function TeacherAssessmentResultsPage({
  params,
}: TeacherAssessmentResultsPageProps) {
  const { id } = await params;
  const access = await assertCanManageAssessment(id);
  if ("error" in access) {
    notFound();
  }
  const supabase = access.supabase;

  const { data: assessment } = await supabase
    .from("assessments")
    .select(
      "id, title, classroom_id, close_at, results_released, track_tab_switches, classrooms(name)"
    )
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
          "id, student_id, status, submitted_at, total_score, max_possible_score, tab_switch_count, tab_switch_logs"
        )
        .eq("assessment_id", assessment.id),
      supabase
        .from("assessment_questions")
        .select("question_id, max_score, order_index, questions(id, type, prompt_latex, choices_json)")
        .eq("assessment_id", assessment.id)
        .order("order_index", { ascending: true }),
    ]);

  const defaultMaxScore = (assessmentItems ?? []).reduce(
    (sum, item) => sum + Number(item.max_score),
    0
  );

  // Fetch answer keys + submission_answers for Item & Distractor Analysis
  const completedSubmissions = (submissions ?? []).filter(
    (s) => s.status !== "in_progress"
  );
  const completedSubIds = completedSubmissions.map((s) => s.id);
  const questionIds = (assessmentItems ?? []).map((i) => i.question_id);

  const [{ data: answerKeys }, { data: allAnswers }] = await Promise.all([
    questionIds.length > 0
      ? supabase
          .from("question_answer_keys")
          .select("question_id, answer_key_json")
          .in("question_id", questionIds)
      : Promise.resolve({ data: [] as Array<{ question_id: string; answer_key_json: unknown }> }),
    completedSubIds.length > 0
      ? supabase
          .from("submission_answers")
          .select("submission_id, question_id, answer_json, auto_score, final_score")
          .in("submission_id", completedSubIds)
      : Promise.resolve({
          data: [] as Array<{
            submission_id: string;
            question_id: string;
            answer_json: unknown;
            auto_score: number | null;
            final_score: number | null;
          }>,
        }),
  ]);

  const keyMap = new Map(
    (answerKeys ?? []).map((k) => [
      k.question_id,
      (k.answer_key_json ?? {}) as { correct_choice_id?: string },
    ])
  );

  const answersByQuestion = new Map<
    string,
    Array<{
      answer_json: unknown;
      auto_score: number | null;
      final_score: number | null;
    }>
  >();
  for (const ans of allAnswers ?? []) {
    const list = answersByQuestion.get(ans.question_id) ?? [];
    list.push(ans);
    answersByQuestion.set(ans.question_id, list);
  }

  const itemAnalysisEntries: ItemAnalysisEntry[] = (assessmentItems ?? []).map(
    (item) => {
      const q = item.questions as {
        id: string;
        type: "mcq" | "short" | "subjective";
        prompt_latex: string;
        choices_json: unknown;
      } | null;

      const qType =
        q?.type === "short"
          ? "short"
          : q?.type === "subjective"
            ? "subjective"
            : "mcq";
      const maxScore = Number(item.max_score);
      const qAnswers = answersByQuestion.get(item.question_id) ?? [];

      let gradedCount = 0;
      let accuracyPct: number | null = null;
      let avgEarnedScore: number | null = null;

      if (qType === "subjective") {
        const gradedScores = qAnswers
          .filter((a) => a.final_score !== null && a.final_score !== undefined)
          .map((a) => Number(a.final_score));
        gradedCount = gradedScores.length;
        if (gradedCount > 0 && maxScore > 0) {
          avgEarnedScore =
            gradedScores.reduce((sum, v) => sum + v, 0) / gradedCount;
          accuracyPct = Math.round((avgEarnedScore / maxScore) * 100);
        }
      } else {
        gradedCount = completedSubmissions.length;
        if (gradedCount > 0) {
          const correctCount = qAnswers.filter(
            (a) => Number(a.final_score ?? a.auto_score ?? 0) >= maxScore && maxScore > 0
          ).length;
          accuracyPct = Math.round((correctCount / gradedCount) * 100);
        }
      }

      const distractors: DistractorStat[] = [];
      let unansweredCount = 0;

      if (qType === "mcq") {
        const rawChoices = Array.isArray(q?.choices_json)
          ? (q.choices_json as Array<{ id?: string; latex?: string }>)
          : [];
        const correctChoiceId = keyMap.get(item.question_id)?.correct_choice_id;
        const choiceCounts = new Map<string, number>();

        let answeredChoices = 0;
        for (const a of qAnswers) {
          const choiceId = (a.answer_json as { choice_id?: string } | null)
            ?.choice_id;
          if (choiceId) {
            answeredChoices += 1;
            choiceCounts.set(choiceId, (choiceCounts.get(choiceId) ?? 0) + 1);
          }
        }
        unansweredCount = Math.max(0, completedSubmissions.length - answeredChoices);

        for (const c of rawChoices) {
          if (!c.id) continue;
          const count = choiceCounts.get(c.id) ?? 0;
          const percent =
            completedSubmissions.length > 0
              ? Math.round((count / completedSubmissions.length) * 100)
              : 0;
          distractors.push({
            choiceId: c.id,
            latex: c.latex ?? "",
            count,
            percent,
            isCorrect: c.id === correctChoiceId,
          });
        }
      }

      return {
        questionId: item.question_id,
        orderIndex: item.order_index,
        type: qType,
        promptLatex: q?.prompt_latex ?? "",
        maxScore,
        gradedCount,
        accuracyPct,
        avgEarnedScore,
        distractors,
        unansweredCount,
      };
    }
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
    const tabSwitchLogs: TabSwitchLogEntry[] = Array.isArray(sub?.tab_switch_logs)
      ? (sub.tab_switch_logs as Array<{ timestamp?: string; reason?: string }>)
          .filter((entry): entry is TabSwitchLogEntry => typeof entry?.timestamp === "string")
      : [];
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
      tabSwitchCount: Number(sub?.tab_switch_count ?? 0),
      tabSwitchLogs,
    };
  });

  rows.sort((a, b) => (a.seatNo ?? 9999) - (b.seatNo ?? 9999));

  const pendingGradeCount = rows.filter((r) => r.status === "submitted").length;
  const notStartedStudents = rows
    .filter((r) => r.status === "not_started")
    .map((r) => ({
      studentId: r.studentId,
      seatNo: r.seatNo,
      studentNo: r.studentNo,
      fullName: r.fullName,
    }));
  const inProgressStudents = rows
    .filter((r) => r.status === "in_progress")
    .map((r) => ({
      studentId: r.studentId,
      seatNo: r.seatNo,
      studentNo: r.studentNo,
      fullName: r.fullName,
    }));

  const submittedScores = rows
    .filter((r) => r.status !== "not_started" && r.status !== "in_progress" && r.totalScore !== null)
    .map((r) => Number(r.totalScore));

  const avgScoreNum =
    submittedScores.length > 0
      ? submittedScores.reduce((a, b) => a + b, 0) / submittedScores.length
      : null;
  const avgScore = avgScoreNum !== null ? avgScoreNum.toFixed(2) : "-";
  const highestScore =
    submittedScores.length > 0 ? Math.max(...submittedScores) : null;
  const lowestScore =
    submittedScores.length > 0 ? Math.min(...submittedScores) : null;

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

      <MissingSubmissionsCard
        assessmentTitle={assessment.title}
        classroomName={classroomName}
        closeAt={assessment.close_at}
        notStartedStudents={notStartedStudents}
        inProgressStudents={inProgressStudents}
      />

      <ItemAnalysisPanel
        completedSubmissionCount={completedSubmissions.length}
        avgScore={avgScoreNum}
        highestScore={highestScore}
        lowestScore={lowestScore}
        defaultMaxScore={defaultMaxScore}
        items={itemAnalysisEntries}
      />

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
                {assessment.track_tab_switches ? (
                  <TableHead>การสลับหน้าจอ</TableHead>
                ) : null}
                <TableHead className="text-right">คะแนน</TableHead>
                <TableHead className="text-right">เวลาที่ส่ง</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={assessment.track_tab_switches ? 7 : 6}
                    className="text-center text-muted-foreground"
                  >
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
                    {assessment.track_tab_switches ? (
                      <TableCell>
                        {row.status === "not_started" ? (
                          <span className="text-xs text-muted-foreground">-</span>
                        ) : (
                          <TabSwitchBadge
                            studentName={row.fullName}
                            count={row.tabSwitchCount}
                            logs={row.tabSwitchLogs}
                          />
                        )}
                      </TableCell>
                    ) : null}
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
