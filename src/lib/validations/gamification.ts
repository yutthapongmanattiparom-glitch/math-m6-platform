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
