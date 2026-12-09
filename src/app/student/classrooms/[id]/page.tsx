import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  School,
} from "lucide-react";
import { ClassroomTabs } from "@/components/classroom/classroom-tabs";
import {
  StudentAssignmentsClient,
  type StudentAssignmentItem,
} from "@/components/classroom/student-assignments-client";
import { StudentGradebookView } from "@/components/classroom/student-gradebook-view";
import { StudentReportPanel } from "@/components/classroom/student-report-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { parseSubmissionAttachments } from "@/lib/classroom/assignments";
import {
  ATTENDANCE_STATUS_META,
  computeStudentAttendanceSummary,
  DEFAULT_ATTENDANCE_CONFIG,
  parseClassroomTab,
  type AttendanceConfigParams,
} from "@/lib/classroom/attendance";
import {
  DEFAULT_GRADE_CATEGORIES,
  DEFAULT_GRADE_SCALE,
  parseGradeCategories,
  parseGradeScale,
  type ClassroomGradeConfigModel,
  type GradeItemModel,
  type StudentGradeOverrideModel,
  type StudentScoreModel,
} from "@/lib/classroom/gradebook";
import { createClient } from "@/lib/supabase/server";
import { cn, formatThaiDate } from "@/lib/utils";
import type {
  AssignmentSubmissionStatus,
  AssignmentSubmissionType,
  AttendanceStatus,
  GradeCategoryKey,
  GradeSpecialStatus,
  StudentScoreSourceType,
} from "@/types/database";

export const dynamic = "force-dynamic";

interface StudentClassroomDetailPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    tab?: string;
  }>;
}

function formatThaiShortDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return dateStr;
    return new Date(y, m - 1, d).toLocaleDateString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default async function StudentClassroomDetailPage({
  params,
  searchParams,
}: StudentClassroomDetailPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const activeTab = parseClassroomTab(query.tab);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: enrollment } = await supabase
    .from("classroom_enrollments")
    .select("classroom_id, seat_no, enrolled_at")
    .eq("classroom_id", id)
    .eq("student_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!enrollment) {
    notFound();
  }

  const [
    { data: classroom },
    { data: myProfile },
    { data: sessionsData },
    { data: recordsData },
    { data: gradeConfigData },
    { data: assignmentsData },
    { data: mySubsData },
    { data: gradeItemsData },
    { data: myScoresData },
    { data: myOverrideData },
  ] = await Promise.all([
    supabase
      .from("classrooms")
      .select("id, name, academic_year, semester, teacher_id, school_id")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("full_name, student_no, classroom_seat_no")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("classroom_attendance_sessions")
      .select("id, session_date, period_no, topic")
      .eq("classroom_id", id)
      .order("session_date", { ascending: false })
      .order("period_no", { ascending: false }),
    supabase
      .from("classroom_attendance_records")
      .select("session_id, status, note")
      .eq("classroom_id", id)
      .eq("student_id", user.id),
    supabase
      .from("classroom_grade_configs")
      .select("*")
      .eq("classroom_id", id)
      .maybeSingle(),
    supabase
      .from("classroom_assignments")
      .select(
        "id, title, description_md, due_at, submission_type, max_score, allow_late, allow_resubmit"
      )
      .eq("classroom_id", id)
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("classroom_assignment_submissions")
      .select(
        "assignment_id, status, submission_text, submission_link, attachments_json, score, feedback, is_remedial, submitted_at"
      )
      .eq("classroom_id", id)
      .eq("student_id", user.id),
    supabase
      .from("classroom_grade_items")
      .select("id, category_key, title, max_score, sort_order, linked_assessment_id")
      .eq("classroom_id", id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("classroom_student_scores")
      .select(
        "grade_item_id, student_id, score, original_score, is_remedial, source_type, note"
      )
      .eq("classroom_id", id)
      .eq("student_id", user.id),
    supabase
      .from("classroom_student_grade_overrides")
      .select("student_id, special_status, remark")
      .eq("classroom_id", id)
      .eq("student_id", user.id)
      .maybeSingle(),
  ]);

  if (!classroom) {
    notFound();
  }

  const { data: schoolData } = await supabase
    .from("schools")
    .select("name")
    .eq("id", classroom.school_id)
    .maybeSingle();
  const schoolName = schoolData?.name ?? "โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี";

  const attendanceConfig: AttendanceConfigParams = gradeConfigData
    ? {
        minAttendancePercent: Number(gradeConfigData.min_attendance_percent),
        lateWeight: Number(gradeConfigData.late_weight),
        excusedCountsAsPresent: Boolean(
          gradeConfigData.excused_counts_as_present
        ),
      }
    : DEFAULT_ATTENDANCE_CONFIG;

  const sessions = sessionsData ?? [];
  const recordBySession = new Map<
    string,
    { status: AttendanceStatus; note: string | null }
  >();
  const myStatuses: AttendanceStatus[] = [];

  for (const r of recordsData ?? []) {
    const status = r.status as AttendanceStatus;
    recordBySession.set(r.session_id, { status, note: r.note });
    myStatuses.push(status);
  }

  const summary = computeStudentAttendanceSummary(
    user.id,
    myStatuses,
    attendanceConfig
  );

  const mySubByAssignment = new Map(
    (mySubsData ?? []).map((s) => [s.assignment_id, s])
  );

  const studentAssignments: StudentAssignmentItem[] = (
    assignmentsData ?? []
  ).map((a) => {
    const sub = mySubByAssignment.get(a.id);
    return {
      id: a.id,
      title: a.title,
      descriptionMd: a.description_md,
      dueAt: a.due_at,
      submissionType: a.submission_type as AssignmentSubmissionType,
      maxScore: Number(a.max_score),
      allowLate: Boolean(a.allow_late),
      allowResubmit: Boolean(a.allow_resubmit),
      submission: sub
        ? {
            status: sub.status as AssignmentSubmissionStatus,
            submissionText: sub.submission_text,
            submissionLink: sub.submission_link,
            attachments: parseSubmissionAttachments(sub.attachments_json),
            score:
              sub.score !== null && sub.score !== undefined
                ? Number(sub.score)
                : null,
            feedback: sub.feedback,
            isRemedial: Boolean(sub.is_remedial),
            submittedAt: sub.submitted_at,
          }
        : null,
    };
  });

  const gradebookConfig: ClassroomGradeConfigModel = gradeConfigData
    ? {
        academicTerm: Number(gradeConfigData.academic_term ?? classroom.semester),
        academicYear: Number(
          gradeConfigData.academic_year ?? classroom.academic_year
        ),
        minAttendancePercent: Number(gradeConfigData.min_attendance_percent),
        lateWeight: Number(gradeConfigData.late_weight),
        excusedCountsAsPresent: Boolean(
          gradeConfigData.excused_counts_as_present
        ),
        categories: parseGradeCategories(gradeConfigData.categories_json),
        gradeScale: parseGradeScale(gradeConfigData.grade_scale_json),
        showScoresToStudents: Boolean(gradeConfigData.show_scores_to_students),
      }
    : {
        academicTerm: classroom.semester,
        academicYear: classroom.academic_year,
        minAttendancePercent: 80,
        lateWeight: 1.0,
        excusedCountsAsPresent: true,
        categories: DEFAULT_GRADE_CATEGORIES,
        gradeScale: DEFAULT_GRADE_SCALE,
        showScoresToStudents: true,
      };

  const gradebookItems: GradeItemModel[] = (gradeItemsData ?? []).map((g) => ({
    id: g.id,
    categoryKey: g.category_key as GradeCategoryKey,
    title: g.title,
    maxScore: Number(g.max_score),
    sortOrder: Number(g.sort_order ?? 0),
    linkedAssessmentId: g.linked_assessment_id,
  }));

  const myGradebookScores: StudentScoreModel[] = (myScoresData ?? []).map(
    (s) => ({
      gradeItemId: s.grade_item_id,
      studentId: s.student_id,
      score: s.score !== null && s.score !== undefined ? Number(s.score) : null,
      originalScore:
        s.original_score !== null && s.original_score !== undefined
          ? Number(s.original_score)
          : null,
      isRemedial: Boolean(s.is_remedial),
      sourceType: s.source_type as StudentScoreSourceType,
      note: s.note,
    })
  );

  const myOverride: StudentGradeOverrideModel | null = myOverrideData
    ? {
        studentId: myOverrideData.student_id,
        specialStatus: myOverrideData.special_status as GradeSpecialStatus,
        remark: myOverrideData.remark,
      }
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <Link href="/student/dashboard">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 mb-1 text-muted-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>กลับหน้าแดชบอร์ดนักเรียน</span>
          </Button>
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {classroom.name}
          </h1>
          <Badge variant="outline">
            ภาคเรียนที่ {classroom.semester}/{classroom.academic_year}
          </Badge>
          {enrollment.seat_no ? (
            <Badge variant="secondary">เลขที่ {enrollment.seat_no}</Badge>
          ) : null}
        </div>
      </div>

      {/* 5-Tab Bar */}
      <ClassroomTabs
        basePath={`/student/classrooms/${classroom.id}`}
        activeTab={activeTab}
        attendanceCount={sessions.length}
        atRiskCount={summary.isAtRisk ? 1 : 0}
      />

      {/* Tab 1: Overview */}
      {activeTab === "overview" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    คาบที่มีการเช็คชื่อแล้ว
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    {summary.totalRecorded}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      / {sessions.length} คาบ
                    </span>
                  </p>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
                  <CalendarCheck className="h-5 w-5" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    เปอร์เซ็นต์เวลาเรียนของคุณ
                  </p>
                  <p
                    className={
                      summary.isAtRisk
                        ? "mt-1 text-2xl font-bold tabular-nums text-rose-600"
                        : "mt-1 text-2xl font-bold tabular-nums text-primary"
                    }
                  >
                    {summary.attendancePercent !== null
                      ? `${summary.attendancePercent}%`
                      : "-"}
                  </p>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
                  <School className="h-5 w-5" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    สถานะสิทธิ์สอบ (เกณฑ์ {attendanceConfig.minAttendancePercent}%)
                  </p>
                  <div className="mt-2">
                    {summary.totalRecorded === 0 ? (
                      <Badge variant="secondary">ยังไม่มีการเช็คชื่อ</Badge>
                    ) : summary.isAtRisk ? (
                      <Badge
                        variant="destructive"
                        className="gap-1 bg-rose-600 text-white"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        เสี่ยง มส. (&lt; {attendanceConfig.minAttendancePercent}%)
                      </Badge>
                    ) : (
                      <Badge variant="success" className="gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        มีสิทธิ์สอบปกติ
                      </Badge>
                    )}
                  </div>
                </div>
                <span
                  className={
                    summary.isAtRisk
                      ? "flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-600"
                      : "flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600"
                  }
                >
                  {summary.isAtRisk ? (
                    <AlertTriangle className="h-5 w-5" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5" />
                  )}
                </span>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <School className="h-5 w-5 text-primary" />
                ข้อมูลการเข้าร่วมห้องเรียน
              </CardTitle>
              <CardDescription>
                รายละเอียดห้องเรียนที่คุณลงทะเบียนเรียนอยู่ในภาคเรียนนี้
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>
                  ห้องเรียน:{" "}
                  <span className="font-semibold text-foreground">
                    {classroom.name}
                  </span>
                </p>
                <p>
                  ภาคเรียนที่ {classroom.semester} ปีการศึกษา{" "}
                  {classroom.academic_year}
                </p>
                <p>
                  วันที่เข้าร่วมห้องเรียน: {formatThaiDate(enrollment.enrolled_at)}
                </p>
              </div>
              <Link href={`/student/classrooms/${classroom.id}?tab=attendance`}>
                <Button size="sm">
                  <CalendarCheck className="h-4 w-4" />
                  ดูประวัติการเช็คชื่อทั้งหมด
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Tab 2: Student Attendance */}
      {activeTab === "attendance" ? (
        <div className="space-y-6">
          {summary.isAtRisk ? (
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">
                  แจ้งเตือนเวลาเรียนต่ำกว่าเกณฑ์ ({summary.attendancePercent}% &lt;{" "}
                  {attendanceConfig.minAttendancePercent}%)
                </p>
                <p className="mt-0.5 text-rose-700">
                  คุณอยู่ในเกณฑ์เสี่ยงไม่มีสิทธิ์สอบ (มส.) กรุณาเข้าเรียนอย่างสม่ำเสมอหรือติดต่อครูประจำวิชาหากมีเอกสารลา
                </p>
              </div>
            </div>
          ) : null}

          {/* Personal Attendance Summary Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-muted-foreground">
                  % เวลาเรียนรวม
                </p>
                <p
                  className={cn(
                    "mt-1 text-2xl font-bold tabular-nums",
                    summary.isAtRisk ? "text-rose-600" : "text-primary"
                  )}
                >
                  {summary.attendancePercent !== null
                    ? `${summary.attendancePercent}%`
                    : "-"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  บันทึกแล้ว {summary.totalRecorded} คาบ
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-muted-foreground">
                  มาเรียน
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
                  {summary.presentCount}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">คาบ</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-muted-foreground">
                  มาสาย
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
                  {summary.lateCount}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">คาบ</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-muted-foreground">ลา</p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-sky-700">
                  {summary.excusedCount}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">คาบ</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-muted-foreground">
                  ขาดเรียน
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-rose-700">
                  {summary.absentCount}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">คาบ</p>
              </CardContent>
            </Card>
          </div>

          {/* Attendance History Table */}
          <Card className="min-w-0 overflow-x-auto">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="h-5 w-5 text-primary" />
                ประวัติการเช็คชื่อรายคาบ ({sessions.length} คาบ)
              </CardTitle>
              <CardDescription>
                รายการบันทึกเวลาเรียนทั้งหมดในห้องเรียนนี้
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sessions.length === 0 ? (
                <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
                  ครูผู้สอนยังไม่ได้สร้างคาบเช็คชื่อในห้องเรียนนี้
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-36">วันที่</TableHead>
                        <TableHead className="w-24">คาบที่</TableHead>
                        <TableHead className="min-w-[200px]">
                          หัวข้อที่สอน
                        </TableHead>
                        <TableHead className="w-32">สถานะ</TableHead>
                        <TableHead className="min-w-[160px]">หมายเหตุ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sessions.map((session) => {
                        const rec = recordBySession.get(session.id);
                        return (
                          <TableRow key={session.id}>
                            <TableCell className="font-medium">
                              {formatThaiShortDate(session.session_date)}
                            </TableCell>
                            <TableCell className="tabular-nums">
                              คาบที่ {session.period_no}
                            </TableCell>
                            <TableCell>
                              {session.topic || (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {rec ? (
                                <Badge
                                  variant="outline"
                                  className={
                                    ATTENDANCE_STATUS_META[rec.status].badgeClass
                                  }
                                >
                                  {ATTENDANCE_STATUS_META[rec.status].label}
                                </Badge>
                              ) : (
                                <Badge variant="secondary">ยังไม่บันทึก</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {rec?.note || "-"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Tab 3: Student Assignments (Phase 2) */}
      {activeTab === "assignments" ? (
        <StudentAssignmentsClient
          classroomId={classroom.id}
          assignments={studentAssignments}
        />
      ) : null}

      {/* Tab 4: Student Gradebook (Phase 3) */}
      {activeTab === "gradebook" ? (
        <StudentGradebookView
          studentId={user.id}
          config={gradebookConfig}
          items={gradebookItems}
          scores={myGradebookScores}
          override={myOverride}
          attendancePercent={summary.attendancePercent}
        />
      ) : null}

      {/* Tab 5: Student Report & PDF Print (Phase 4) */}
      {activeTab === "reports" ? (
        <StudentReportPanel
          schoolName={schoolName}
          classroomName={classroom.name}
          semester={classroom.semester}
          academicYear={classroom.academic_year}
          studentName={myProfile?.full_name ?? "นักเรียน"}
          studentNo={myProfile?.student_no ?? null}
          seatNo={enrollment.seat_no ?? myProfile?.classroom_seat_no ?? null}
          studentId={user.id}
          config={gradebookConfig}
          items={gradebookItems}
          scores={myGradebookScores}
          override={myOverride}
          attendance={summary}
        />
      ) : null}
    </div>
  );
}
