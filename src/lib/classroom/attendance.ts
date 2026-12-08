import type { AttendanceStatus } from "@/types/database";

export type ClassroomTabKey =
  | "overview"
  | "attendance"
  | "assignments"
  | "gradebook"
  | "reports";

export const VALID_CLASSROOM_TABS: ReadonlySet<ClassroomTabKey> = new Set([
  "overview",
  "attendance",
  "assignments",
  "gradebook",
  "reports",
]);

export function parseClassroomTab(raw: string | undefined): ClassroomTabKey {
  if (raw && VALID_CLASSROOM_TABS.has(raw as ClassroomTabKey)) {
    return raw as ClassroomTabKey;
  }
  return "overview";
}

export interface AttendanceConfigParams {
  minAttendancePercent: number;
  lateWeight: number;
  excusedCountsAsPresent: boolean;
}

export const DEFAULT_ATTENDANCE_CONFIG: AttendanceConfigParams = {
  minAttendancePercent: 80,
  lateWeight: 1.0,
  excusedCountsAsPresent: true,
};

export interface StudentAttendanceSummary {
  studentId: string;
  presentCount: number;
  lateCount: number;
  excusedCount: number;
  absentCount: number;
  totalRecorded: number;
  attendancePercent: number | null;
  isAtRisk: boolean;
}

export function computeStudentAttendanceSummary(
  studentId: string,
  statuses: AttendanceStatus[],
  config: AttendanceConfigParams = DEFAULT_ATTENDANCE_CONFIG
): StudentAttendanceSummary {
  let presentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;
  let absentCount = 0;

  for (const status of statuses) {
    if (status === "present") presentCount += 1;
    else if (status === "late") lateCount += 1;
    else if (status === "excused") excusedCount += 1;
    else if (status === "absent") absentCount += 1;
  }

  const totalRecorded = presentCount + lateCount + excusedCount + absentCount;
  if (totalRecorded === 0) {
    return {
      studentId,
      presentCount,
      lateCount,
      excusedCount,
      absentCount,
      totalRecorded: 0,
      attendancePercent: null,
      isAtRisk: false,
    };
  }

  const effectiveAttended =
    presentCount +
    lateCount * config.lateWeight +
    (config.excusedCountsAsPresent ? excusedCount : 0);

  const rawPct = (effectiveAttended / totalRecorded) * 100;
  const attendancePercent = Math.round(rawPct * 10) / 10;

  return {
    studentId,
    presentCount,
    lateCount,
    excusedCount,
    absentCount,
    totalRecorded,
    attendancePercent,
    isAtRisk: attendancePercent < config.minAttendancePercent,
  };
}

export const ATTENDANCE_STATUS_META: Record<
  AttendanceStatus,
  { label: string; shortLabel: string; badgeClass: string; buttonActiveClass: string }
> = {
  present: {
    label: "มาเรียน",
    shortLabel: "มา",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
    buttonActiveClass:
      "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700",
  },
  late: {
    label: "มาสาย",
    shortLabel: "สาย",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
    buttonActiveClass:
      "border-amber-500 bg-amber-500 text-white hover:bg-amber-600",
  },
  excused: {
    label: "ลา",
    shortLabel: "ลา",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
    buttonActiveClass:
      "border-sky-600 bg-sky-600 text-white hover:bg-sky-700",
  },
  absent: {
    label: "ขาดเรียน",
    shortLabel: "ขาด",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
    buttonActiveClass:
      "border-rose-600 bg-rose-600 text-white hover:bg-rose-700",
  },
};
