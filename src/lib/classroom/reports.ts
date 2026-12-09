import {
  computeStudentAttendanceSummary,
  type AttendanceConfigParams,
  type StudentAttendanceSummary,
} from "@/lib/classroom/attendance";
import {
  computeStudentGradeSummary,
  round2,
  type ClassroomGradeConfigModel,
  type GradeItemModel,
  type StudentGradeComputed,
  type StudentGradeOverrideModel,
  type StudentScoreModel,
} from "@/lib/classroom/gradebook";
import type { AttendanceStatus, GradeCategoryKey } from "@/types/database";

export interface ReportStudentInput {
  studentId: string;
  seatNo: number | null;
  studentNo: string | null;
  fullName: string;
}

export interface ReportSessionInput {
  id: string;
  sessionDate: string;
  periodNo: number;
  topic: string | null;
}

export interface ReportAttendanceRecordInput {
  sessionId: string;
  studentId: string;
  status: AttendanceStatus;
  note: string | null;
}

export interface ReportStudentConsolidatedRow {
  student: ReportStudentInput;
  attendance: StudentAttendanceSummary;
  attendanceBySession: Record<string, AttendanceStatus>;
  excusedDates: string[];
  absentDates: string[];
  excusedDatesText: string;
  absentDatesText: string;
  grade: StudentGradeComputed;
  scoresByItem: Record<
    string,
    {
      score: number | null;
      originalScore: number | null;
      isRemedial: boolean;
      note: string | null;
    }
  >;
  remedialSummaryText: string;
  returnedOrRemedialAssignCount: number;
  riskReasons: string[];
}

export interface GradeDistributionRow {
  grade: string;
  count: number;
  percent: number;
}

export interface ClassroomReportModel {
  classroomName: string;
  schoolName: string;
  teacherName: string;
  semester: number;
  academicYear: number;
  config: ClassroomGradeConfigModel;
  orderedItems: GradeItemModel[];
  sessions: ReportSessionInput[];
  rows: ReportStudentConsolidatedRow[];
  atRiskRows: ReportStudentConsolidatedRow[];
  gradeDistribution: GradeDistributionRow[];
  stats: {
    totalStudents: number;
    meanScore: number;
    sdScore: number;
    grade3To4Count: number;
    specialOrZeroCount: number;
    atRiskAttendanceCount: number;
    remedialEntriesCount: number;
  };
}

const ALL_GRADES_ORDER = [
  "4",
  "3.5",
  "3",
  "2.5",
  "2",
  "1.5",
  "1",
  "0",
  "ร",
  "มส",
] as const;

const CATEGORY_ORDER: GradeCategoryKey[] = [
  "pre_midterm",
  "midterm",
  "pre_final",
  "final",
  "extra",
];

const THAI_SHORT_MONTHS = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
] as const;

export function formatThaiShortAttendanceDate(
  dateStr: string,
  periodNo?: number
): string {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (!year || !month || !day || month < 1 || month > 12) {
    return periodNo ? `${dateStr} (คาบ ${periodNo})` : dateStr;
  }
  const beShortYear = String((year + 543) % 100).padStart(2, "0");
  const monthLabel = THAI_SHORT_MONTHS[month - 1];
  const base = `${day} ${monthLabel} ${beShortYear}`;
  return periodNo ? `${base} (คาบ ${periodNo})` : base;
}

export function buildClassroomReportModel(params: {
  classroomName: string;
  schoolName: string;
  teacherName: string;
  semester: number;
  academicYear: number;
  config: ClassroomGradeConfigModel;
  students: ReportStudentInput[];
  sessions: ReportSessionInput[];
  attendanceRecords: ReportAttendanceRecordInput[];
  items: GradeItemModel[];
  scores: StudentScoreModel[];
  overrides: StudentGradeOverrideModel[];
  returnedOrRemedialAssignByStudent?: Map<string, number>;
}): ClassroomReportModel {
  const orderIdx = new Map(CATEGORY_ORDER.map((k, i) => [k, i]));
  const orderedItems = [...params.items].sort((a, b) => {
    const ca = orderIdx.get(a.categoryKey) ?? 99;
    const cb = orderIdx.get(b.categoryKey) ?? 99;
    if (ca !== cb) return ca - cb;
    return a.sortOrder - b.sortOrder;
  });

  const attConfig: AttendanceConfigParams = {
    minAttendancePercent: params.config.minAttendancePercent,
    lateWeight: params.config.lateWeight,
    excusedCountsAsPresent: params.config.excusedCountsAsPresent,
  };

  const attByStudent = new Map<string, ReportAttendanceRecordInput[]>();
  for (const rec of params.attendanceRecords) {
    const list = attByStudent.get(rec.studentId) ?? [];
    list.push(rec);
    attByStudent.set(rec.studentId, list);
  }

  const scoreByStudent = new Map<string, Map<string, StudentScoreModel>>();
  for (const sc of params.scores) {
    let inner = scoreByStudent.get(sc.studentId);
    if (!inner) {
      inner = new Map();
      scoreByStudent.set(sc.studentId, inner);
    }
    inner.set(sc.gradeItemId, sc);
  }

  const overrideByStudent = new Map(
    params.overrides.map((o) => [o.studentId, o])
  );

  // Sort sessions chronologically (sessionDate ASC, periodNo ASC) for readable date lists
  const chronoSessions = [...params.sessions].sort((a, b) => {
    const cmp = a.sessionDate.localeCompare(b.sessionDate);
    if (cmp !== 0) return cmp;
    return a.periodNo - b.periodNo;
  });

  const rows: ReportStudentConsolidatedRow[] = params.students.map((stu) => {
    const stuAttRecs = attByStudent.get(stu.studentId) ?? [];
    const attendanceBySession: Record<string, AttendanceStatus> = {};
    const statuses: AttendanceStatus[] = [];
    for (const r of stuAttRecs) {
      attendanceBySession[r.sessionId] = r.status;
      statuses.push(r.status);
    }

    const excusedDates: string[] = [];
    const absentDates: string[] = [];
    for (const sess of chronoSessions) {
      const st = attendanceBySession[sess.id];
      if (st === "excused") {
        excusedDates.push(
          formatThaiShortAttendanceDate(sess.sessionDate, sess.periodNo)
        );
      } else if (st === "absent") {
        absentDates.push(
          formatThaiShortAttendanceDate(sess.sessionDate, sess.periodNo)
        );
      }
    }

    const excusedDatesText =
      excusedDates.length > 0 ? excusedDates.join(", ") : "-";
    const absentDatesText =
      absentDates.length > 0 ? absentDates.join(", ") : "-";

    const attendance = computeStudentAttendanceSummary(
      stu.studentId,
      statuses,
      attConfig
    );

    const scoresMap = scoreByStudent.get(stu.studentId) ?? new Map();
    const override = overrideByStudent.get(stu.studentId) ?? null;

    const grade = computeStudentGradeSummary({
      studentId: stu.studentId,
      config: params.config,
      items: orderedItems,
      scoresByItemId: scoresMap,
      override,
      attendancePercent: attendance.attendancePercent,
    });

    const scoresByItem: ReportStudentConsolidatedRow["scoresByItem"] = {};
    const remedialNotes: string[] = [];

    for (const item of orderedItems) {
      const sc = scoresMap.get(item.id);
      scoresByItem[item.id] = {
        score: sc?.score ?? null,
        originalScore: sc?.originalScore ?? null,
        isRemedial: Boolean(sc?.isRemedial),
        note: sc?.note ?? null,
      };
      if (sc?.isRemedial) {
        remedialNotes.push(
          `${item.title}: ซ่อม${sc.originalScore !== null ? ` (เดิม ${sc.originalScore})` : ""}${sc.note ? ` - ${sc.note}` : ""}`
        );
      } else if (sc?.note) {
        remedialNotes.push(`${item.title}: ${sc.note}`);
      }
    }

    const returnedOrRemedialAssignCount =
      params.returnedOrRemedialAssignByStudent?.get(stu.studentId) ?? 0;

    const riskReasons: string[] = [];
    if (attendance.isAtRisk) {
      riskReasons.push(
        `เวลาเรียน ${attendance.attendancePercent}% (< ${params.config.minAttendancePercent}%)`
      );
    }
    if (grade.finalGrade === "ร") riskReasons.push("สถานะติด ร");
    if (grade.finalGrade === "มส") riskReasons.push("สถานะติด มส.");
    if (grade.finalGrade === "0") riskReasons.push("ผลการเรียนเกรด 0");
    if (returnedOrRemedialAssignCount > 0) {
      riskReasons.push(`งานส่งแก้/ซ่อม ${returnedOrRemedialAssignCount} ชิ้น`);
    }

    return {
      student: stu,
      attendance,
      attendanceBySession,
      excusedDates,
      absentDates,
      excusedDatesText,
      absentDatesText,
      grade,
      scoresByItem,
      remedialSummaryText: remedialNotes.join("; "),
      returnedOrRemedialAssignCount,
      riskReasons,
    };
  });

  const totalStudents = rows.length;
  const totalScores = rows.map((r) => r.grade.totalScore);
  const meanScore =
    totalStudents > 0
      ? round2(totalScores.reduce((a, b) => a + b, 0) / totalStudents)
      : 0;

  const variance =
    totalStudents > 0
      ? totalScores.reduce((acc, val) => acc + (val - meanScore) ** 2, 0) /
        totalStudents
      : 0;
  const sdScore = round2(Math.sqrt(variance));

  const gradeCounts = new Map<string, number>();
  for (const g of ALL_GRADES_ORDER) {
    gradeCounts.set(g, 0);
  }

  let grade3To4Count = 0;
  let specialOrZeroCount = 0;
  let atRiskAttendanceCount = 0;
  let remedialEntriesCount = 0;

  for (const row of rows) {
    const g = row.grade.finalGrade;
    gradeCounts.set(g, (gradeCounts.get(g) ?? 0) + 1);
    if (g === "4" || g === "3.5" || g === "3") grade3To4Count += 1;
    if (g === "0" || g === "ร" || g === "มส") specialOrZeroCount += 1;
    if (row.attendance.isAtRisk) atRiskAttendanceCount += 1;
    remedialEntriesCount += row.grade.remedialCount;
  }

  const gradeDistribution: GradeDistributionRow[] = ALL_GRADES_ORDER.map(
    (grade) => {
      const count = gradeCounts.get(grade) ?? 0;
      const percent =
        totalStudents > 0 ? round2((count / totalStudents) * 100) : 0;
      return { grade, count, percent };
    }
  );

  const atRiskRows = rows.filter((r) => r.riskReasons.length > 0);

  return {
    classroomName: params.classroomName,
    schoolName: params.schoolName,
    teacherName: params.teacherName,
    semester: params.semester,
    academicYear: params.academicYear,
    config: params.config,
    orderedItems,
    sessions: params.sessions,
    rows,
    atRiskRows,
    gradeDistribution,
    stats: {
      totalStudents,
      meanScore,
      sdScore,
      grade3To4Count,
      specialOrZeroCount,
      atRiskAttendanceCount,
      remedialEntriesCount,
    },
  };
}
