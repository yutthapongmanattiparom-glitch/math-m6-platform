import { z } from "zod";

export const shopItemCategorySchema = z.enum([
  "bg",
  "mount",
  "outfit",
  "hat",
  "accessory",
  "pet",
]);

export const avatarBaseCharacterSchema = z.enum(["male", "female"]);

export const purchaseShopItemSchema = z.object({
  itemId: z.string().uuid("รหัสไอเทมไม่ถูกต้อง"),
});

export const updateAvatarBaseSchema = z.object({
  baseCharacter: avatarBaseCharacterSchema,
});

export const equipAvatarItemSchema = z.object({
  category: shopItemCategorySchema,
  itemId: z.string().uuid("รหัสไอเทมไม่ถูกต้อง").nullable(),
});

export const awardStudentPointsSchema = z.object({
  classroomId: z.string().uuid("รหัสห้องเรียนไม่ถูกต้อง"),
  studentId: z.string().uuid("รหัสนักเรียนไม่ถูกต้อง"),
  amount: z.coerce
    .number()
    .int("จำนวนแต้มต้องเป็นจำนวนเต็ม")
    .refine((val) => val !== 0, "จำนวนแต้มต้องไม่เป็น 0")
    .refine(
      (val) => val >= -500 && val <= 500,
      "จำนวนแต้มต่อครั้งต้องอยู่ระหว่าง -500 ถึง 500 แต้ม"
    ),
  reason: z
    .string()
    .trim()
    .min(2, "กรุณาระบุเหตุผลในการมอบแต้ม (อย่างน้อย 2 ตัวอักษร)")
    .max(200, "เหตุผลต้องไม่เกิน 200 ตัวอักษร"),
});

export const attendanceAutoPointsSchema = z.object({
  enabled: z.boolean().default(true),
  presentPoints: z.coerce.number().int().min(0).max(50).default(5),
  latePoints: z.coerce.number().int().min(0).max(50).default(2),
});

export const updateStudentOwnProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "กรุณาระบุชื่อ–นามสกุล (อย่างน้อย 2 ตัวอักษร)")
    .max(120, "ชื่อ–นามสกุลต้องไม่เกิน 120 ตัวอักษร"),
  studentNo: z
    .string()
    .trim()
    .max(20, "รหัสนักเรียนต้องไม่เกิน 20 ตัวอักษร")
    .refine(
      (val) => val.length === 0 || (val.length >= 3 && /^[0-9-]+$/.test(val)),
      "รหัสนักเรียนต้องมีอย่างน้อย 3 ตัวอักษร และใช้ได้เฉพาะตัวเลขและเครื่องหมายขีด (-)"
    )
    .transform((val) => (val.length > 0 ? val : null)),
  seatNo: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined) return null;
      if (typeof val === "string") {
        const trimmed = val.trim();
        if (!trimmed) return null;
        return Number(trimmed);
      }
      return val;
    })
    .refine(
      (val) =>
        val === null ||
        (Number.isInteger(val) && val >= 1 && val <= 60),
      "เลขที่ในห้องต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 60"
    ),
});

export type UpdateStudentOwnProfileInput = z.input<
  typeof updateStudentOwnProfileSchema
>;

export const pointSettingsSchema = z.object({
  presentPoints: z.coerce
    .number()
    .int("แต้มมาเรียนต้องเป็นจำนวนเต็ม")
    .min(0, "แต้มมาเรียนต้องไม่น้อยกว่า 0")
    .max(500, "แต้มมาเรียนต้องไม่เกิน 500"),
  latePoints: z.coerce
    .number()
    .int("แต้มมาสายต้องเป็นจำนวนเต็ม")
    .min(0, "แต้มมาสายต้องไม่น้อยกว่า 0")
    .max(500, "แต้มมาสายต้องไม่เกิน 500"),
  excusedPoints: z.coerce
    .number()
    .int("แต้มลาต้องเป็นจำนวนเต็ม")
    .min(0, "แต้มลาต้องไม่น้อยกว่า 0")
    .max(500, "แต้มลาต้องไม่เกิน 500"),
  absentPoints: z.coerce
    .number()
    .int("แต้มขาดเรียนต้องเป็นจำนวนเต็ม")
    .min(0, "แต้มขาดเรียนต้องไม่น้อยกว่า 0")
    .max(500, "แต้มขาดเรียนต้องไม่เกิน 500"),
});

export type PointSettingsInput = z.input<typeof pointSettingsSchema>;
export type PointSettingsValues = z.infer<typeof pointSettingsSchema>;
