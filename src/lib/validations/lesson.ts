import { z } from "zod";
import { lessonAttachmentItemSchema } from "@/lib/lessons/lesson-attachments";
import { validateAndNormalizeEmbedUrl } from "@/lib/security/embed-url";

export const createTopicSchema = z.object({
  track: z.enum(["core", "additional"], {
    message: "กรุณาเลือกสายวิชา (พื้นฐาน หรือ เพิ่มเติม)",
  }),
  chapterOrder: z.coerce
    .number()
    .int("ลำดับบทต้องเป็นจำนวนเต็ม")
    .min(1, "ลำดับบทต้องมากกว่าหรือเท่ากับ 1")
    .max(50, "ลำดับบทต้องไม่เกิน 50"),
  title: z
    .string()
    .trim()
    .min(2, "กรุณาระบุชื่อบทเรียน (อย่างน้อย 2 ตัวอักษร)")
    .max(150, "ชื่อบทเรียนต้องไม่เกิน 150 ตัวอักษร"),
  ipstCode: z
    .string()
    .trim()
    .max(50, "รหัสตัวชี้วัดต้องไม่เกิน 50 ตัวอักษร")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export const updateTopicSchema = createTopicSchema.extend({
  topicId: z.string().uuid("รหัสหัวข้อบทเรียนไม่ถูกต้อง"),
});

export const deleteTopicSchema = z.object({
  topicId: z.string().uuid("รหัสหัวข้อบทเรียนไม่ถูกต้อง"),
});

function optionalEmbedUrlSchema(label: string) {
  return z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null))
    .superRefine((val, ctx) => {
      if (!val) return;
      const result = validateAndNormalizeEmbedUrl(val);
      if (!result.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${label}: ${result.error ?? "ลิงก์ไม่อยู่ในรายการที่อนุญาต"}`,
        });
      }
    })
    .transform((val) => {
      if (!val) return null;
      return validateAndNormalizeEmbedUrl(val).embedUrl;
    });
}

export const lessonSchema = z
  .object({
    topicId: z.string().uuid("กรุณาเลือกหัวข้อบทเรียน"),
    title: z
      .string()
      .trim()
      .min(2, "กรุณาระบุชื่อเรื่องย่อย (อย่างน้อย 2 ตัวอักษร)")
      .max(200, "ชื่อเรื่องย่อยต้องไม่เกิน 200 ตัวอักษร"),
    contentMdLatex: z
      .string()
      .optional()
      .default("")
      .transform((val) => val.trim()),
    lessonAttachments: z.array(lessonAttachmentItemSchema).max(15).default([]),
    videoUrl: optionalEmbedUrlSchema("ลิงก์วิดีโอ"),
    orderIndex: z.coerce
      .number()
      .int("ลำดับเรื่องต้องเป็นจำนวนเต็ม")
      .min(0, "ลำดับเรื่องต้องไม่ติดลบ")
      .max(999, "ลำดับเรื่องต้องไม่เกิน 999")
      .default(0),
    isPublished: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (
      data.lessonAttachments.length === 0 &&
      !data.contentMdLatex &&
      !data.videoUrl
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          "กรุณาแนบไฟล์ PDF / PowerPoint / ลิงก์เนื้อหาอย่างน้อย 1 รายการ หรือกรอกคำอธิบายบทเรียน",
        path: ["lessonAttachments"],
      });
    }
  });

export type CreateTopicInput = z.infer<typeof createTopicSchema>;
export type UpdateTopicInput = z.infer<typeof updateTopicSchema>;
export type LessonInput = z.infer<typeof lessonSchema>;
