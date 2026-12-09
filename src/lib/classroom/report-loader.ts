import "server-only";
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";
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
import {
  buildClassroomReportModel,
  type ClassroomReportModel,
  type ReportStudentInput,
} from "@/lib/classroom/reports";
import type {
  AttendanceStatus,
  GradeCategoryKey,
  GradeSpecialStatus,
  StudentScoreSourceType,
} from "@/types/database";

export async function loadTeacherClassroomReport(classroomId: string): Promise<
  | { error: string; status: number }
  | {
      report: ClassroomReportModel;
      schoolId: string;
      userId: string;
    }
> {
  const access = await assertCanManageClassroom(classroomId);
  if ("error" in access) {
    return {
      error: access.error ?? "ไม่มีสิทธิ์เข้าถึงห้องเรียนนี้",
      status: access.status ?? 403,
    };
  }

  const supabase = access.supabase;

  const [
    { data: classroom },
    { data: school },
    { data: enrollments },
    { data: sessionsData },
    { data: recordsData },
    { data: gradeConfigData },
    { data: gradeItemsData },
    { data: studentScoresData },
    { data: gradeOverridesData },
    { data: assignSubsData },
  ] = await Promise.all([
    supabase
      .from("classrooms")
      .select("id, name, academic_year, semester, teacher_id")
      .eq("id", classroomId)
      .maybeSingle(),
    supabase
      .from("schools")
      .select("name")
      .eq("id", access.profile.school_id)
      .maybeSingle(),
    supabase
      .from("classroom_enrollments")
      .select("student_id, seat_no")
      .eq("classroom_id", classroomId)
      .eq("status", "active")
      .order("seat_no", { ascending: true, nullsFirst: false }),
    supabase
      .from("classroom_attendance_sessions")
      .select("id, session_date, period_no, topic")
      .eq("classroom_id", classroomId)
      .order("session_date", { ascending: false })
      .order("period_no", { ascending: false }),
    supabase
      .from("classroom_attendance_records")
      .select("session_id, student_id, status, note")
      .eq("classroom_id", classroomId),
    supabase
      .from("classroom_grade_configs")
      .select("*")
      .eq("classroom_id", classroomId)
      .maybeSingle(),
    supabase
      .from("classroom_grade_items")
      .select("id, category_key, title, max_score, sort_order, linked_assessment_id")
      .eq("classroom_id", classroomId)
      .order("sort_order", { ascending: true }),
    supabase
      .from("classroom_student_scores")
      .select(
        "grade_item_id, student_id, score, original_score, is_remedial, source_type, note"
      )
      .eq("classroom_id", classroomId),
    supabase
      .from("classroom_student_grade_overrides")
      .select("student_id, special_status, remark")
      .eq("classroom_id", classroomId),
    supabase
      .from("classroom_assignment_submissions")
      .select("student_id, status")
      .eq("classroom_id", classroomId)
      .in("status", ["returned", "remedial_submitted"]),
  ]);

  if (!classroom) {
    return { error: "ไม่พบห้องเรียน", status: 404 };
  }

  const studentIds = (enrollments ?? []).map((e) => e.student_id);
  const profileIdsToFetch = Array.from(
    new Set([...studentIds, classroom.teacher_id])
  );

  const { data: profiles } =
    profileIdsToFetch.length > 0
      ? await supabase
          .from("profiles")
          .select("id, full_name, student_no, classroom_seat_no")
          .in("id", profileIdsToFetch)
      : { data: [] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const teacherName =
    profileMap.get(classroom.teacher_id)?.full_name ?? "ครูประจำวิชา";

  const students: ReportStudentInput[] = (enrollments ?? [])
    .map((en) => {
      const p = profileMap.get(en.student_id);
      return {
        studentId: en.student_id,
        seatNo: en.seat_no ?? p?.classroom_seat_no ?? null,
        studentNo: p?.student_no ?? null,
        fullName: p?.full_name ?? "ไม่ระบุชื่อ",
      };
    })
    .sort((a, b) => {
      if (a.seatNo !== null && b.seatNo !== null) return a.seatNo - b.seatNo;
      if (a.seatNo !== null) return -1;
      if (b.seatNo !== null) return 1;
      return a.fullName.localeCompare(b.fullName, "th");
    });

  const config: ClassroomGradeConfigModel = gradeConfigData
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

  const items: GradeItemModel[] = (gradeItemsData ?? []).map((g) => ({
    id: g.id,
    categoryKey: g.category_key as GradeCategoryKey,
    title: g.title,
    maxScore: Number(g.max_score),
    sortOrder: Number(g.sort_order ?? 0),
    linkedAssessmentId: g.linked_assessment_id,
  }));

  const scores: StudentScoreModel[] = (studentScoresData ?? []).map((s) => ({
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
  }));

  const overrides: StudentGradeOverrideModel[] = (gradeOverridesData ?? []).map(
    (o) => ({
      studentId: o.student_id,
      specialStatus: o.special_status as GradeSpecialStatus,
      remark: o.remark,
    })
  );

  const returnedOrRemedialAssignByStudent = new Map<string, number>();
  for (const sub of assignSubsData ?? []) {
    returnedOrRemedialAssignByStudent.set(
      sub.student_id,
      (returnedOrRemedialAssignByStudent.get(sub.student_id) ?? 0) + 1
    );
  }

  const report = buildClassroomReportModel({
    classroomName: classroom.name,
    schoolName: school?.name ?? "โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
    teacherName,
    semester: classroom.semester,
    academicYear: classroom.academic_year,
    config,
    students,
    sessions: (sessionsData ?? []).map((s) => ({
      id: s.id,
      sessionDate: s.session_date,
      periodNo: s.period_no,
      topic: s.topic,
    })),
    attendanceRecords: (recordsData ?? []).map((r) => ({
      sessionId: r.session_id,
      studentId: r.student_id,
      status: r.status as AttendanceStatus,
      note: r.note,
    })),
    items,
    scores,
    overrides,
    returnedOrRemedialAssignByStudent,
  });

  return {
    report,
    schoolId: access.profile.school_id,
    userId: access.profile.id,
  };
}
