import { z } from "zod";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;

function isSafeLinkOrPath(value: string): boolean {
  if (value.startsWith("/")) {
    return !value.startsWith("//");
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const optionalTrimmed = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen, `ข้อความต้องไม่เกิน ${maxLen} ตัวอักษร`)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null));

const optionalUuid = z
  .string()
  .trim()
  .optional()
  .refine(
    (v) =>
      !v ||
      v.length === 0 ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v),
    { message: "รหัสอ้างอิงไม่ถูกต้อง" }
  )
  .transform((v) => (v && v.length > 0 ? v : null));

export const upsertTimetableSlotSchema = z.object({
  teacher_id: optionalUuid,
  academic_term: z.string().trim().min(3, "กรุณาระบุภาคเรียน").max(20),
  day_of_week: z.coerce.number().int().min(1).max(5),
  period_no: z.coerce.number().int().min(1).max(10),
  subject_code: optionalTrimmed(40),
  subject_name: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อวิชาหรือกิจกรรม")
    .max(160),
  room_label: optionalTrimmed(80),
  building_room: optionalTrimmed(60),
  slot_type: z.enum(["teaching", "activity", "duty"]).default("teaching"),
  classroom_id: optionalUuid,
  color_tag: optionalTrimmed(30),
});

export const copyTimetableTermSchema = z.object({
  source_term: z.string().trim().min(3).max(20),
  target_term: z.string().trim().min(3).max(20),
  overwrite: z.boolean().default(false),
});

export const upsertLessonPacingNoteSchema = z.object({
  id: optionalUuid,
  classroom_id: optionalUuid,
  room_label: z.string().trim().min(1, "กรุณาระบุห้องเรียน").max(100),
  subject_code: optionalTrimmed(40),
  academic_term: z.string().trim().min(3).max(20),
  last_topic_note: z
    .string()
    .trim()
    .min(1, "กรุณาระบุจุดที่สอนค้างไว้")
    .max(2000),
  next_plan_note: optionalTrimmed(2000),
  taught_at: z
    .string()
    .trim()
    .refine((v) => ISO_DATE_RE.test(v), { message: "รูปแบบวันที่ไม่ถูกต้อง" }),
});

export const calendarEventSchema = z.object({
  title: z.string().trim().min(1, "กรุณาระบุชื่อกิจกรรมหรือหัวข้อโน้ต").max(240),
  description: optionalTrimmed(4000),
  category: z.enum([
    "school_event",
    "department_event",
    "personal_note",
    "substitute_sync",
  ]),
  start_date: z
    .string()
    .trim()
    .refine((v) => ISO_DATE_RE.test(v), { message: "กรุณาระบุวันที่เริ่มต้น" }),
  end_date: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || v.length === 0 || ISO_DATE_RE.test(v), {
      message: "รูปแบบวันที่สิ้นสุดไม่ถูกต้อง",
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
  start_time: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || v.length === 0 || TIME_RE.test(v), {
      message: "รูปแบบเวลาเริ่มต้นไม่ถูกต้อง",
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
  end_time: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || v.length === 0 || TIME_RE.test(v), {
      message: "รูปแบบเวลาสิ้นสุดไม่ถูกต้อง",
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
  is_all_day: z.boolean().default(true),
  is_pinned_countdown: z.boolean().default(false),
  publish_to_students: z.boolean().default(false),
  announcement_badge: optionalTrimmed(60),
  related_url: z
    .string()
    .trim()
    .max(500)
    .optional()
    .refine((v) => !v || v.length === 0 || isSafeLinkOrPath(v), {
      message: "กรุณาระบุลิงก์ที่ขึ้นต้นด้วย / หรือ https://",
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type UpsertTimetableSlotInput = z.input<typeof upsertTimetableSlotSchema>;
export type CopyTimetableTermInput = z.input<typeof copyTimetableTermSchema>;
export type UpsertLessonPacingNoteInput = z.input<
  typeof upsertLessonPacingNoteSchema
>;
export type CalendarEventInput = z.input<typeof calendarEventSchema>;

const SAFE_DRIVE_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

export const boardAttachmentSchema = z.object({
  fileId: z
    .string()
    .trim()
    .refine((v) => SAFE_DRIVE_ID_RE.test(v), { message: "รหัสไฟล์แนบไม่ถูกต้อง" }),
  name: z.string().trim().min(1).max(200),
  mimeType: z.string().trim().min(1).max(160),
  size: z.coerce.number().int().min(0).max(20 * 1024 * 1024).default(0),
});

export const boardPostSchema = z.object({
  category: z.enum([
    "substitute_request",
    "swap_request",
    "task_handoff",
    "general",
  ]),
  title: z.string().trim().min(2, "กรุณาระบุหัวข้อโพสต์").max(240),
  content: z.string().trim().min(2, "กรุณาระบุรายละเอียด").max(5000),
  is_pinned: z.boolean().default(false),
  target_date: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || v.length === 0 || ISO_DATE_RE.test(v), {
      message: "รูปแบบวันที่ไม่ถูกต้อง",
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
  day_of_week: z
    .union([z.coerce.number().int().min(1).max(5), z.literal(""), z.null()])
    .optional()
    .transform((v) => (typeof v === "number" ? v : null)),
  period_no: z
    .union([z.coerce.number().int().min(1).max(10), z.literal(""), z.null()])
    .optional()
    .transform((v) => (typeof v === "number" ? v : null)),
  subject_code: optionalTrimmed(40),
  room_label: optionalTrimmed(80),
  building_room: optionalTrimmed(60),
  classroom_id: optionalUuid,
  lesson_id: optionalUuid,
  attachments: z.array(boardAttachmentSchema).max(10).default([]),
});

export const boardCommentSchema = z.object({
  post_id: z.string().uuid("รหัสโพสต์ไม่ถูกต้อง"),
  content: z.string().trim().min(1, "กรุณาพิมพ์ข้อความคอมเมนต์").max(3000),
  attachments: z.array(boardAttachmentSchema).max(5).default([]),
});

export type BoardPostInput = z.input<typeof boardPostSchema>;
export type BoardCommentInput = z.input<typeof boardCommentSchema>;
