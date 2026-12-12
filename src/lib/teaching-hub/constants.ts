import type {
  CalendarEventCategory,
  Database,
  Json,
  TeacherBoardCategory,
  TeacherBoardStatus,
  TimetableSlotType,
} from "@/types/database";

export type TimetableSlotRow =
  Database["public"]["Tables"]["teacher_timetable_slots"]["Row"];
export type LessonPacingNoteRow =
  Database["public"]["Tables"]["teacher_lesson_pacing_notes"]["Row"];
export type TeachingCalendarEventRow =
  Database["public"]["Tables"]["teaching_calendar_events"]["Row"];
export type BoardPostRow =
  Database["public"]["Tables"]["teacher_board_posts"]["Row"];
export type BoardCommentRow =
  Database["public"]["Tables"]["teacher_board_comments"]["Row"];

export interface BoardAttachment {
  fileId: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface LessonOption {
  id: string;
  title: string;
  is_published: boolean;
}

export interface TeacherSummary {
  id: string;
  full_name: string;
  role: "admin" | "teacher";
  email: string;
}

export interface ClassroomOption {
  id: string;
  name: string;
  academic_year: number;
  semester: number;
  teacher_id: string;
}

export interface SchoolPeriod {
  periodNo: number;
  label: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
}

export const SCHOOL_PERIODS: ReadonlyArray<SchoolPeriod> = [
  { periodNo: 1, label: "คาบ 1", startTime: "08.20", endTime: "09.10", startMinutes: 8 * 60 + 20, endMinutes: 9 * 60 + 10 },
  { periodNo: 2, label: "คาบ 2", startTime: "09.10", endTime: "10.00", startMinutes: 9 * 60 + 10, endMinutes: 10 * 60 },
  { periodNo: 3, label: "คาบ 3", startTime: "10.00", endTime: "10.50", startMinutes: 10 * 60, endMinutes: 10 * 60 + 50 },
  { periodNo: 4, label: "คาบ 4", startTime: "10.50", endTime: "11.40", startMinutes: 10 * 60 + 50, endMinutes: 11 * 60 + 40 },
  { periodNo: 5, label: "คาบ 5", startTime: "11.40", endTime: "12.30", startMinutes: 11 * 60 + 40, endMinutes: 12 * 60 + 30 },
  { periodNo: 6, label: "คาบ 6", startTime: "12.30", endTime: "13.20", startMinutes: 12 * 60 + 30, endMinutes: 13 * 60 + 20 },
  { periodNo: 7, label: "คาบ 7", startTime: "13.20", endTime: "14.10", startMinutes: 13 * 60 + 20, endMinutes: 14 * 60 + 10 },
  { periodNo: 8, label: "คาบ 8", startTime: "14.10", endTime: "15.00", startMinutes: 14 * 60 + 10, endMinutes: 15 * 60 },
  { periodNo: 9, label: "คาบ 9", startTime: "15.00", endTime: "15.50", startMinutes: 15 * 60, endMinutes: 15 * 60 + 50 },
  { periodNo: 10, label: "คาบ 10", startTime: "15.50", endTime: "16.40", startMinutes: 15 * 60 + 50, endMinutes: 16 * 60 + 40 },
];

export const SCHOOL_DAYS: ReadonlyArray<{
  dayOfWeek: number;
  shortLabel: string;
  fullLabel: string;
}> = [
  { dayOfWeek: 1, shortLabel: "จ.", fullLabel: "วันจันทร์" },
  { dayOfWeek: 2, shortLabel: "อ.", fullLabel: "วันอังคาร" },
  { dayOfWeek: 3, shortLabel: "พ.", fullLabel: "วันพุธ" },
  { dayOfWeek: 4, shortLabel: "พฤ.", fullLabel: "วันพฤหัสบดี" },
  { dayOfWeek: 5, shortLabel: "ศ.", fullLabel: "วันศุกร์" },
];

export const SLOT_TYPE_LABELS: Record<TimetableSlotType, string> = {
  teaching: "คาบสอน",
  activity: "กิจกรรมพัฒนาผู้เรียน",
  duty: "งานประจำ / PLC",
};

export interface TimetableQuickPreset {
  label: string;
  subject_name: string;
  subject_code: string;
  slot_type: TimetableSlotType;
  color_tag: string;
}

export const TIMETABLE_QUICK_PRESETS: ReadonlyArray<TimetableQuickPreset> = [
  {
    label: "ชุมนุม",
    subject_name: "กิจกรรมชุมนุม",
    subject_code: "ชุมนุม",
    slot_type: "activity",
    color_tag: "emerald",
  },
  {
    label: "ลส.-นน.",
    subject_name: "ลูกเสือ-เนตรนารี / รด.",
    subject_code: "ลส.-นน.",
    slot_type: "activity",
    color_tag: "amber",
  },
  {
    label: "คุณธรรม จริยธรรม",
    subject_name: "คุณธรรม จริยธรรม / โฮมรูม",
    subject_code: "คุณธรรม",
    slot_type: "activity",
    color_tag: "violet",
  },
  {
    label: "PLC",
    subject_name: "ประชุมกลุ่มสาระฯ / PLC",
    subject_code: "PLC",
    slot_type: "duty",
    color_tag: "slate",
  },
];

export const SLOT_COLOR_STYLES: Record<
  string,
  { label: string; bg: string; border: string; text: string; dot: string }
> = {
  blue: {
    label: "น้ำเงิน SKT",
    bg: "bg-[#EFF6FF]",
    border: "border-[#1E40AF]/25",
    text: "text-[#1E40AF]",
    dot: "bg-[#1E40AF]",
  },
  sky: {
    label: "ฟ้า",
    bg: "bg-sky-50",
    border: "border-sky-300/70",
    text: "text-sky-900",
    dot: "bg-sky-600",
  },
  emerald: {
    label: "เขียว",
    bg: "bg-emerald-50",
    border: "border-emerald-300/70",
    text: "text-emerald-900",
    dot: "bg-emerald-600",
  },
  amber: {
    label: "เหลืองอำพัน",
    bg: "bg-amber-50",
    border: "border-amber-300/70",
    text: "text-amber-900",
    dot: "bg-amber-500",
  },
  violet: {
    label: "ม่วง",
    bg: "bg-violet-50",
    border: "border-violet-300/70",
    text: "text-violet-900",
    dot: "bg-violet-600",
  },
  rose: {
    label: "ชมพูแดง",
    bg: "bg-rose-50",
    border: "border-rose-300/70",
    text: "text-rose-900",
    dot: "bg-rose-600",
  },
  slate: {
    label: "เทาสเลต",
    bg: "bg-slate-100",
    border: "border-slate-300",
    text: "text-slate-800",
    dot: "bg-slate-500",
  },
};

export function getSlotColorStyle(colorTag: string | null | undefined) {
  return SLOT_COLOR_STYLES[colorTag ?? "blue"] ?? SLOT_COLOR_STYLES.blue!;
}

export const CALENDAR_CATEGORY_META: Record<
  CalendarEventCategory,
  {
    label: string;
    badgeClass: string;
    dotClass: string;
    borderClass: string;
  }
> = {
  school_event: {
    label: "กิจกรรมโรงเรียน",
    badgeClass: "border-[#1E40AF]/25 bg-[#EFF6FF] text-[#1E40AF]",
    dotClass: "bg-[#1E40AF]",
    borderClass: "border-l-[#1E40AF]",
  },
  department_event: {
    label: "กิจกรรมกลุ่มสาระฯ",
    badgeClass: "border-sky-500/25 bg-sky-50 text-sky-800",
    dotClass: "bg-sky-600",
    borderClass: "border-l-sky-600",
  },
  personal_note: {
    label: "โน้ตส่วนตัว",
    badgeClass: "border-amber-500/30 bg-amber-50 text-amber-800",
    dotClass: "bg-amber-500",
    borderClass: "border-l-amber-500",
  },
  substitute_sync: {
    label: "คาบสอนแทน",
    badgeClass: "border-emerald-500/30 bg-emerald-50 text-emerald-800",
    dotClass: "bg-emerald-600",
    borderClass: "border-l-emerald-600",
  },
};

const FIRST_ACADEMIC_THAI_YEAR = 2567;
const FUTURE_ACADEMIC_YEARS = 5;

export function generateAcademicTermOptions(
  startThaiYear: number = FIRST_ACADEMIC_THAI_YEAR,
  futureYearsOffset: number = FUTURE_ACADEMIC_YEARS
): string[] {
  const currentThaiYear = new Date().getFullYear() + 543;
  const endThaiYear = Math.max(startThaiYear, currentThaiYear + futureYearsOffset);
  const terms: string[] = [];
  for (let year = startThaiYear; year <= endThaiYear; year += 1) {
    terms.push(`1/${year}`, `2/${year}`);
  }
  return terms;
}

export function compareAcademicTerms(a: string, b: string): number {
  const parse = (term: string) => {
    const match = /^(\d+)\/(\d{4})$/.exec(term.trim());
    if (!match) return { sem: 0, year: 0 };
    return { sem: Number(match[1]), year: Number(match[2]) };
  };
  const pa = parse(a);
  const pb = parse(b);
  if (pa.year !== pb.year) return pa.year - pb.year;
  if (pa.sem !== pb.sem) return pa.sem - pb.sem;
  return a.localeCompare(b);
}

export const DEFAULT_TERM_OPTIONS: string[] = generateAcademicTermOptions();

export function getDefaultAcademicTerm(): string {
  const now = new Date();
  const thaiYear = now.getFullYear() + 543;
  const month = now.getMonth() + 1; // 1-12
  // Term 1: May-Oct, Term 2: Nov-Apr
  if (month >= 5 && month <= 10) {
    return `1/${thaiYear}`;
  }
  const academicYear = month <= 4 ? thaiYear - 1 : thaiYear;
  return `2/${academicYear}`;
}

export function getBangkokDateParts(date: Date = new Date()): {
  isoDate: string;
  dayOfWeek: number; // 1=Mon ... 7=Sun
  minutesOfDay: number;
  year: number;
  month: number; // 1-12
  day: number;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }
  const year = Number(map.year ?? "2026");
  const month = Number(map.month ?? "1");
  const day = Number(map.day ?? "1");
  const hour = Number(map.hour ?? "0") % 24;
  const minute = Number(map.minute ?? "0");
  const weekdayStr = (map.weekday ?? "Mon").slice(0, 3);
  const weekdayMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };

  return {
    isoDate: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    dayOfWeek: weekdayMap[weekdayStr] ?? 1,
    minutesOfDay: hour * 60 + minute,
    year,
    month,
    day,
  };
}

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
];

export function formatThaiShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const year = Number(match[1]) + 543;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = THAI_SHORT_MONTHS[monthIdx] ?? "";
  return `${day} ${monthName} ${year}`;
}

export function diffDaysFromToday(
  targetIsoDate: string,
  todayIsoDate: string
): number {
  const [ty, tm, td] = targetIsoDate.split("-").map(Number);
  const [cy, cm, cd] = todayIsoDate.split("-").map(Number);
  const targetUtc = Date.UTC(ty ?? 2026, (tm ?? 1) - 1, td ?? 1);
  const todayUtc = Date.UTC(cy ?? 2026, (cm ?? 1) - 1, cd ?? 1);
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

export const BOARD_CATEGORY_META: Record<
  TeacherBoardCategory,
  { label: string; badgeClass: string; borderClass: string }
> = {
  substitute_request: {
    label: "ฝากคาบสอน",
    badgeClass: "border-rose-300 bg-rose-50 text-rose-800",
    borderClass: "border-l-rose-500",
  },
  swap_request: {
    label: "แลกคาบสอน",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-800",
    borderClass: "border-l-amber-500",
  },
  task_handoff: {
    label: "ฝากงาน / คุมสอบ",
    badgeClass: "border-sky-300 bg-sky-50 text-sky-800",
    borderClass: "border-l-sky-600",
  },
  general: {
    label: "พูดคุยทั่วไป",
    badgeClass: "border-[#1E40AF]/25 bg-[#EFF6FF] text-[#1E40AF]",
    borderClass: "border-l-[#1E40AF]",
  },
};

export const BOARD_STATUS_META: Record<
  TeacherBoardStatus,
  { label: string; badgeClass: string }
> = {
  open: {
    label: "เปิดรับ",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-800",
  },
  claimed: {
    label: "มีคนรับแล้ว",
    badgeClass: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  closed: {
    label: "ปิดแล้ว",
    badgeClass: "border-slate-300 bg-slate-100 text-slate-700",
  },
};

export function parseBoardAttachments(raw: Json | null | undefined): BoardAttachment[] {
  if (!Array.isArray(raw)) return [];
  const results: BoardAttachment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    if (
      typeof obj.fileId === "string" &&
      obj.fileId.length > 0 &&
      typeof obj.name === "string"
    ) {
      results.push({
        fileId: obj.fileId,
        name: obj.name,
        mimeType:
          typeof obj.mimeType === "string"
            ? obj.mimeType
            : "application/octet-stream",
        size: typeof obj.size === "number" ? obj.size : 0,
      });
    }
  }
  return results;
}

export function formatThaiDateTime(isoString: string | null | undefined): string {
  if (!isoString) return "-";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const parts = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${parts} น.`;
}
