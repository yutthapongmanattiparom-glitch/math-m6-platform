import { z } from "zod";

export const createClassroomSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "กรุณาระบุชื่อห้องเรียน (อย่างน้อย 2 ตัวอักษร)")
    .max(80, "ชื่อห้องเรียนต้องไม่เกิน 80 ตัวอักษร"),
  academicYear: z.coerce
    .number()
    .int("ปีการศึกษาต้องเป็นจำนวนเต็ม")
    .min(2560, "ปีการศึกษาต้องไม่น้อยกว่า 2560")
    .max(2600, "ปีการศึกษาต้องไม่เกิน 2600"),
  semester: z.coerce
    .number()
    .int()
    .refine((val) => val === 1 || val === 2, {
      message: "ภาคเรียนต้องเป็น 1 หรือ 2 เท่านั้น",
    }),
});

export const joinClassroomSchema = z.object({
  joinCode: z
    .string()
    .trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => /^[A-Z0-9]{6}$/.test(val), {
      message: "รหัสห้องเรียนต้องเป็นตัวอักษรภาษาอังกฤษหรือตัวเลข 6 หลัก",
    }),
});

export type CreateClassroomInput = z.infer<typeof createClassroomSchema>;
export type JoinClassroomInput = z.infer<typeof joinClassroomSchema>;
