import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("กรุณากรอกอีเมลให้ถูกต้อง"),
  password: z
    .string()
    .min(6, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร"),
});

export const registerSchema = z.object({
  role: z.enum(["teacher", "student"], {
    message: "กรุณาเลือกบทบาทผู้ใช้งาน",
  }),
  fullName: z
    .string()
    .trim()
    .min(2, "กรุณากรอกชื่อ-นามสกุล (อย่างน้อย 2 ตัวอักษร)")
    .max(120, "ชื่อ-นามสกุลต้องไม่เกิน 120 ตัวอักษร"),
  email: z
    .string()
    .trim()
    .email("กรุณากรอกอีเมลให้ถูกต้อง")
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร")
    .max(72, "รหัสผ่านต้องไม่เกิน 72 ตัวอักษร"),
  studentNo: z
    .string()
    .trim()
    .max(20, "เลขประจำตัวนักเรียนต้องไม่เกิน 20 ตัวอักษร")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  gradeLevel: z
    .union([
      z.enum(["ม.1", "ม.2", "ม.3", "ม.4", "ม.5", "ม.6"]),
      z.literal(""),
      z.null(),
      z.undefined(),
    ])
    .transform((val) => (val ? val : null)),
  roomNo: z
    .string()
    .trim()
    .max(20, "หมายเลขห้องต้องไม่เกิน 20 ตัวอักษร")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  classroomSeatNo: z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined || val === "") {
        return null;
      }
      const num = typeof val === "number" ? val : Number(val);
      return Number.isInteger(num) && num > 0 ? num : NaN;
    })
    .refine((val) => val === null || (!Number.isNaN(val) && val >= 1 && val <= 100), {
      message: "เลขที่ในห้องต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 100",
    }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
