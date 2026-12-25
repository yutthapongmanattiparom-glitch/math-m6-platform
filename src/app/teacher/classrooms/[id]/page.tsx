import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CalendarCheck, Coins, Users } from "lucide-react";
import { ClassroomTabs } from "@/components/classroom/classroom-tabs";
import { QuickAwardPointsDialog } from "@/components/classroom/quick-award-points-dialog";
import {
  TeacherAssignmentsManager,
  type ClassroomAssignmentInfo,
  type ClassroomGradeItemOption,
  type ClassroomSubmissionInfo,
} from "@/components/classroom/teacher-assignments-manager";
import {
  TeacherAttendanceManager,
  type AttendanceRecordInfo,
  type AttendanceSessionInfo,
  type AttendanceStudentInfo,
} from "@/components/classroom/teacher-attendance-manager";
import {
  TeacherGradebookManager,
  type GradebookAssessmentOption,
} from "@/components/classroom/teacher-gradebook-manager";
import { TeacherReportsPanel } from "@/components/classroom/teacher-reports-panel";
import { CopyJoinCodeButton } from "@/components/teacher/copy-join-code-button";
import { RemoveStudentButton } from "@/components/teacher/remove-student-button";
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
import { Toaster } from "@/components/ui/toaster";
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";
import { parseSubmissionAttachments } from "@/lib/classroom/assignments";
import {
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
import { loadTeacherClassroomReport } from "@/lib/classroom/report-loader";
import { formatThaiDate } from "@/lib/utils";
import type {
  AssignmentSubmissionStatus,
  AssignmentSubmissionType,
  AttendanceStatus,
  GradeCategoryKey,
  GradeSpecialStatus,
  StudentScoreSourceType,
} from "@/types/database";

export const dynamic = "force-dynamic";

interface ClassroomDetailPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    tab?: string;
  }>;
}

interface EnrolledStudentItem {
  studentId: string;
  fullName: string;
  email: string;
  studentNo: string | null;
  gradeLevel: string | null;
  roomNo: string | null;
  seatNo: number | null;
  enrolledAt: string;
}

function formatGradeRoom(
  gradeLevel: string | null,
  roomNo: string | null
): string {
  if (gradeLevel && roomNo) {
    return `${gradeLevel}/${roomNo}`;
  }
  if (gradeLevel) {
    return gradeLevel;
  }
  if (roomNo) {
    return `ห้อง ${roomNo}`;
  }
  return "-";
}

export default async function TeacherClassroomDetailPage({
  params,
  searchParams,
}: ClassroomDetailPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const activeTab = parseClassroomTab(query.tab);

  const access = await assertCanManageClassroom(id);
  if ("error" in access) {
    notFound();
  }
  const supabase = access.supabase;

  const [
    { data: classroom },
    { data: enrollments },
    { data: sessionsData },
    { data: recordsData },
    { data: gradeConfigData },
    { data: assignmentsData },
    { data: assignmentSubsData },
    { data: gradeItemsData },
    { data: studentScoresData },
    { data: gradeOverridesData },
    { data: assessmentsData },
  ] = await Promise.all([
    supabase
      .from("classrooms")
      .select("id, name, academic_year, semester, join_code, is_archived")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("classroom_enrollments")
      .select("student_id, seat_no, enrolled_at")
      .eq("classroom_id", id)
      .eq("status", "active")
      .order("seat_no", { ascending: true, nullsFirst: false }),
    supabase
      .from("classroom_attendance_sessions")
      .select("id, session_date, period_no, topic")
      .eq("classroom_id", id)
      .order("session_date", { ascending: false })
      .order("period_no", { ascending: false }),
    supabase
      .from("classroom_attendance_records")
      .select("session_id, student_id, status, note")
      .eq("classroom_id", id),
    supabase
      .from("classroom_grade_configs")
      .select("*")
      .eq("classroom_id", id)
      .maybeSingle(),
    supabase
      .from("classroom_assignments")
      .select(
        "id, grade_item_id, title, description_md, due_at, submission_type, max_score, allow_late, allow_resubmit, is_published, created_at"
      )
      .eq("classroom_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("classroom_assignment_submissions")
      .select(
        "assignment_id, student_id, status, submission_text, submission_link, attachments_json, score, feedback, is_remedial, submitted_at, graded_at"
      )
      .eq("classroom_id", id),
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
      .eq("classroom_id", id),
    supabase
      .from("classroom_student_grade_overrides")
      .select("student_id, special_status, remark")
      .eq("classroom_id", id),
    supabase
      .from("assessments")
      .select("id, title")
      .eq("classroom_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!classroom) {
    notFound();
  }

  const studentIds = (enrollments ?? []).map((item) => item.student_id);
  const profileMap = new Map<
    string,
    {
      full_name: string;
      email: string;
      student_no: string | null;
      grade_level: string | null;
      room_no: string | null;
      classroom_seat_no: number | null;
    }
  >();

  const pointBalanceByStudent = new Map<string, number>();

  if (studentIds.length > 0) {
    const [{ data: profiles }, { data: balances }] = await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, full_name, email, student_no, grade_level, room_no, classroom_seat_no"
        )
        .in("id", studentIds),
      supabase
        .from("student_point_balances")
        .select("student_id, balance")
        .in("student_id", studentIds),
    ]);

    for (const profile of profiles ?? []) {
      profileMap.set(profile.id, profile);
    }
    for (const row of balances ?? []) {
      pointBalanceByStudent.set(row.student_id, row.balance);
    }
  }

  const students: EnrolledStudentItem[] = (enrollments ?? [])
    .map((enrollment) => {
      const profile = profileMap.get(enrollment.student_id);
      return {
        studentId: enrollment.student_id,
        fullName: profile?.full_name ?? "ไม่ระบุชื่อ",
        email: profile?.email ?? "-",
        studentNo: profile?.student_no ?? null,
        gradeLevel: profile?.grade_level ?? null,
        roomNo: profile?.room_no ?? null,
        seatNo: enrollment.seat_no ?? profile?.classroom_seat_no ?? null,
        enrolledAt: enrollment.enrolled_at,
      };
    })
    .sort((a, b) => {
      if (a.seatNo !== null && b.seatNo !== null) {
        return a.seatNo - b.seatNo;
      }
      if (a.seatNo !== null) return -1;
      if (b.seatNo !== null) return 1;
      return a.fullName.localeCompare(b.fullName, "th");
    });

  const attendanceConfig: AttendanceConfigParams = gradeConfigData
    ? {
        minAttendancePercent: Number(gradeConfigData.min_attendance_percent),
        lateWeight: Number(gradeConfigData.late_weight),
        excusedCountsAsPresent: Boolean(
          gradeConfigData.excused_counts_as_present
        ),
      }
    : DEFAULT_ATTENDANCE_CONFIG;

  const sessions: AttendanceSessionInfo[] = (sessionsData ?? []).map((s) => ({
    id: s.id,
    sessionDate: s.session_date,
    periodNo: s.period_no,
    topic: s.topic,
  }));

  const records: AttendanceRecordInfo[] = (recordsData ?? []).map((r) => ({
    sessionId: r.session_id,
    studentId: r.student_id,
    status: r.status as AttendanceStatus,
    note: r.note,
  }));

  const statusesByStudent = new Map<string, AttendanceStatus[]>();
  for (const r of records) {
    const list = statusesByStudent.get(r.studentId) ?? [];
    list.push(r.status);
    statusesByStudent.set(r.studentId, list);
  }

  let atRiskCount = 0;
  const attendancePctByStudent = new Map<string, number | null>();
  for (const stu of students) {
    const summary = computeStudentAttendanceSummary(
      stu.studentId,
      statusesByStudent.get(stu.studentId) ?? [],
      attendanceConfig
    );
    attendancePctByStudent.set(stu.studentId, summary.attendancePercent);
    if (summary.isAtRisk) {
      atRiskCount += 1;
    }
  }

  const attendanceStudents: AttendanceStudentInfo[] = students.map((s) => ({
    studentId: s.studentId,
    seatNo: s.seatNo,
    studentNo: s.studentNo,
    fullName: s.fullName,
  }));

  const classroomAssignments: ClassroomAssignmentInfo[] = (
    assignmentsData ?? []
  ).map((a) => ({
    id: a.id,
    gradeItemId: a.grade_item_id,
    title: a.title,
    descriptionMd: a.description_md,
    dueAt: a.due_at,
    submissionType: a.submission_type as AssignmentSubmissionType,
    maxScore: Number(a.max_score),
    allowLate: Boolean(a.allow_late),
    allowResubmit: Boolean(a.allow_resubmit),
    isPublished: Boolean(a.is_published),
    createdAt: a.created_at,
  }));

  const classroomSubmissions: ClassroomSubmissionInfo[] = (
    assignmentSubsData ?? []
  ).map((s) => ({
    assignmentId: s.assignment_id,
    studentId: s.student_id,
    status: s.status as AssignmentSubmissionStatus,
    submissionText: s.submission_text,
    submissionLink: s.submission_link,
    attachments: parseSubmissionAttachments(s.attachments_json),
    score: s.score !== null && s.score !== undefined ? Number(s.score) : null,
    feedback: s.feedback,
    isRemedial: Boolean(s.is_remedial),
    submittedAt: s.submitted_at,
    gradedAt: s.graded_at,
  }));

  const gradeItemOptions: ClassroomGradeItemOption[] = (
    gradeItemsData ?? []
  ).map((g) => ({
    id: g.id,
    categoryKey: g.category_key as GradeCategoryKey,
    title: g.title,
    maxScore: Number(g.max_score),
  }));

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

  const gradebookScores: StudentScoreModel[] = (studentScoresData ?? []).map(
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

  const gradebookOverrides: StudentGradeOverrideModel[] = (
    gradeOverridesData ?? []
  ).map((o) => ({
    studentId: o.student_id,
    specialStatus: o.special_status as GradeSpecialStatus,
    remark: o.remark,
  }));

  // Fetch submissions for classroom assessments when on gradebook tab (for import preview)
  const assessmentIds = (assessmentsData ?? []).map((a) => a.id);
  const { data: examSubsData } =
    activeTab === "gradebook" && assessmentIds.length > 0
      ? await supabase
          .from("submissions")
          .select("assessment_id, student_id, total_score, max_possible_score")
          .in("assessment_id", assessmentIds)
          .in("status", ["submitted", "ai_graded", "verified"])
      : { data: [] };

  const examSubsByAssessment = new Map<
    string,
    Array<{ studentId: string; totalScore: number; maxPossibleScore: number }>
  >();
  for (const sub of examSubsData ?? []) {
    if (sub.total_score === null || sub.total_score === undefined) continue;
    const list = examSubsByAssessment.get(sub.assessment_id) ?? [];
    list.push({
      studentId: sub.student_id,
      totalScore: Number(sub.total_score),
      maxPossibleScore: Number(sub.max_possible_score ?? 0),
    });
    examSubsByAssessment.set(sub.assessment_id, list);
  }

  const gradebookAssessments: GradebookAssessmentOption[] = (
    assessmentsData ?? []
  ).map((a) => ({
    id: a.id,
    title: a.title,
    submissions: examSubsByAssessment.get(a.id) ?? [],
  }));

  const loadedReport =
    activeTab === "reports"
      ? await loadTeacherClassroomReport(classroom.id)
      : null;

  return (
    <div className="space-y-6">
      {/* Classroom Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link href="/teacher/dashboard">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 mb-1 text-muted-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>กลับหน้ารายการห้องเรียน</span>
            </Button>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {classroom.name}
            </h1>
            <Badge variant="outline">
              ภาคเรียนที่ {classroom.semester}/{classroom.academic_year}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 shadow-sm">
          <span className="text-sm text-muted-foreground">รหัสเข้าห้องเรียน:</span>
          <CopyJoinCodeButton joinCode={classroom.join_code} />
        </div>
      </div>

      {/* 5-Tab Bar */}
      <ClassroomTabs
        basePath={`/teacher/classrooms/${classroom.id}`}
        activeTab={activeTab}
        attendanceCount={sessions.length}
        atRiskCount={atRiskCount}
      />

      {/* Tab 1: Overview & Members */}
      {activeTab === "overview" ? (
        <div className="space-y-6">
          {/* Quick Summary KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    จำนวนนักเรียนในห้อง
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    {students.length}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      คน
                    </span>
                  </p>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
                  <Users className="h-5 w-5" />
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    คาบที่เช็คชื่อแล้ว
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                    {sessions.length}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      คาบ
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
                    เสี่ยง มส. (เวลาเรียน &lt; {attendanceConfig.minAttendancePercent}%)
                  </p>
                  <p
                    className={
                      atRiskCount > 0
                        ? "mt-1 text-2xl font-bold tabular-nums text-rose-600"
                        : "mt-1 text-2xl font-bold tabular-nums text-emerald-600"
                    }
                  >
                    {atRiskCount}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      คน
                    </span>
                  </p>
                </div>
                <span
                  className={
                    atRiskCount > 0
                      ? "flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-600"
                      : "flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600"
                  }
                >
                  <AlertTriangle className="h-5 w-5" />
                </span>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5 text-primary" />
                รายชื่อนักเรียนในห้อง ({students.length} คน)
              </CardTitle>
              <CardDescription>
                รายชื่อนักเรียนที่กรอกรหัสเข้าร่วมห้องเรียนนี้แล้ว
              </CardDescription>
            </CardHeader>

            <CardContent>
              {students.length === 0 ? (
                <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
                  ยังไม่มีนักเรียนเข้าร่วมห้องเรียนนี้ — แชร์รหัส{" "}
                  <span className="font-mono font-semibold text-foreground">
                    {classroom.join_code}
                  </span>{" "}
                  ให้นักเรียนกรอกในหน้าแดชบอร์ดของนักเรียน
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-20">เลขที่</TableHead>
                        <TableHead className="w-36">รหัสนักเรียน</TableHead>
                        <TableHead>ชื่อ-นามสกุล</TableHead>
                        <TableHead className="w-28">ชั้น/ห้อง</TableHead>
                        <TableHead className="w-28">แต้มพิเศษ</TableHead>
                        <TableHead>อีเมล</TableHead>
                        <TableHead className="w-36">วันที่เข้าร่วม</TableHead>
                        <TableHead className="text-right">จัดการ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {students.map((student) => {
                        const studentBalance =
                          pointBalanceByStudent.get(student.studentId) ?? 0;
                        return (
                          <TableRow key={student.studentId}>
                            <TableCell className="font-medium">
                              {student.seatNo ?? "-"}
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {student.studentNo ?? "-"}
                            </TableCell>
                            <TableCell className="font-medium">
                              {student.fullName}
                            </TableCell>
                            <TableCell>
                              {formatGradeRoom(student.gradeLevel, student.roomNo)}
                            </TableCell>
                            <TableCell>
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 font-geist text-xs font-bold tabular-nums text-amber-800">
                                <Coins className="h-3 w-3 text-amber-600" />
                                {studentBalance.toLocaleString("th-TH")}
                              </span>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {student.email}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {formatThaiDate(student.enrolledAt)}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <QuickAwardPointsDialog
                                  classroomId={classroom.id}
                                  studentId={student.studentId}
                                  studentName={student.fullName}
                                  currentBalance={studentBalance}
                                />
                                <RemoveStudentButton
                                  classroomId={classroom.id}
                                  studentId={student.studentId}
                                  studentName={student.fullName}
                                />
                              </div>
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

      {/* Tab 2: Attendance */}
      {activeTab === "attendance" ? (
        <TeacherAttendanceManager
          classroomId={classroom.id}
          students={attendanceStudents}
          sessions={sessions}
          records={records}
          config={attendanceConfig}
        />
      ) : null}

      {/* Tab 3: Assignments (Phase 2) */}
      {activeTab === "assignments" ? (
        <TeacherAssignmentsManager
          classroomId={classroom.id}
          students={students.map((s) => ({
            studentId: s.studentId,
            seatNo: s.seatNo,
            fullName: s.fullName,
          }))}
          assignments={classroomAssignments}
          submissions={classroomSubmissions}
          gradeItems={gradeItemOptions}
        />
      ) : null}

      {/* Tab 4: Gradebook (Phase 3) */}
      {activeTab === "gradebook" ? (
        <TeacherGradebookManager
          classroomId={classroom.id}
          students={students.map((s) => ({
            studentId: s.studentId,
            seatNo: s.seatNo,
            fullName: s.fullName,
            attendancePercent: attendancePctByStudent.get(s.studentId) ?? null,
          }))}
          config={gradebookConfig}
          items={gradebookItems}
          scores={gradebookScores}
          overrides={gradebookOverrides}
          assessments={gradebookAssessments}
        />
      ) : null}

      {/* Tab 5: Reports & Export (Phase 4) */}
      {activeTab === "reports" && loadedReport && !("error" in loadedReport) ? (
        <TeacherReportsPanel
          classroomId={classroom.id}
          report={loadedReport.report}
        />
      ) : null}
      <Toaster />
    </div>
  );
}
