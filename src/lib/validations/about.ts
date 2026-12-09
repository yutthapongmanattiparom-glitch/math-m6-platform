import { z } from "zod";

const SAFE_DRIVE_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const optionalTrimmedText = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen, `ข้อความต้องไม่เกิน ${maxLen} ตัวอักษร`)
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null));

const optionalHttpUrl = z
  .string()
  .trim()
  .max(500, "ลิงก์ยาวเกินกำหนด")
  .optional()
  .refine((val) => !val || val.length === 0 || isSafeHttpUrl(val), {
    message: "กรุณาระบุลิงก์ที่ขึ้นต้นด้วย https:// หรือ http://",
  })
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalEmail = z
  .string()
  .trim()
  .max(200, "อีเมลยาวเกินกำหนด")
  .optional()
  .refine(
    (val) => !val || val.length === 0 || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
    { message: "รูปแบบอีเมลไม่ถูกต้อง" }
  )
  .transform((val) => (val && val.length > 0 ? val : null));

export const aboutSettingsSchema = z.object({
  department_name: z
    .string()
    .trim()
    .min(2, "กรุณาระบุชื่อกลุ่มสาระการเรียนรู้")
    .max(200),
  school_name: z
    .string()
    .trim()
    .min(2, "กรุณาระบุชื่อโรงเรียน")
    .max(200),
  hero_title: z
    .string()
    .trim()
    .min(2, "กรุณาระบุหัวข้อหลักของหน้า")
    .max(300),
  hero_description: z
    .string()
    .trim()
    .min(2, "กรุณาระบุคำอธิบายแนะนำหน้าเกี่ยวกับเรา")
    .max(2000),
  mission_text: z
    .string()
    .trim()
    .min(2, "กรุณาระบุพันธกิจของกลุ่มสาระฯ")
    .max(3000),
  grading_overview_text: z
    .string()
    .trim()
    .min(2, "กรุณาระบุรายละเอียดเกณฑ์การวัดและประเมินผล")
    .max(4000),
  office_location: optionalTrimmedText(300),
  office_hours: optionalTrimmedText(300),
  phone: optionalTrimmedText(100),
  email: optionalEmail,
  website_url: optionalHttpUrl,
  facebook_url: optionalHttpUrl,
  line_id_or_url: optionalTrimmedText(300),
  google_maps_url: optionalHttpUrl,
});

export const aboutTeacherProfileSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "กรุณาระบุชื่อ-นามสกุลครูผู้สอน")
    .max(200),
  position_title: optionalTrimmedText(200),
  education_expertise: optionalTrimmedText(400),
  subjects_taught: optionalTrimmedText(400),
  office_room: optionalTrimmedText(200),
  office_hours: optionalTrimmedText(300),
  contact_email: optionalEmail,
  contact_line: optionalTrimmedText(200),
  bio: optionalTrimmedText(1500),
  avatar_file_id: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || val.length === 0 || SAFE_DRIVE_ID_RE.test(val),
      { message: "รหัสไฟล์รูปโปรไฟล์ไม่ถูกต้อง" }
    )
    .transform((val) => (val && val.length > 0 ? val : null)),
  avatar_url: optionalHttpUrl,
  display_order: z.coerce.number().int().min(0).max(9999).default(0),
  is_visible: z.boolean().default(true),
});

export const aboutFaqSchema = z.object({
  question: z
    .string()
    .trim()
    .min(2, "กรุณาระบุคำถาม")
    .max(400),
  answer: z
    .string()
    .trim()
    .min(2, "กรุณาระบุคำตอบ")
    .max(4000),
  display_order: z.coerce.number().int().min(0).max(9999).default(0),
  is_visible: z.boolean().default(true),
});

export type AboutSettingsInput = z.input<typeof aboutSettingsSchema>;
export type AboutTeacherProfileInput = z.input<typeof aboutTeacherProfileSchema>;
export type AboutFaqInput = z.input<typeof aboutFaqSchema>;
