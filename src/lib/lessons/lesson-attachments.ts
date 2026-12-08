import { z } from "zod";
import { validateSafeHttpsUrl } from "@/lib/resources/resource-url";

export interface LessonAttachmentItem {
  id: string;
  title: string;
  sourceType: "link" | "drive_upload";
  url: string | null;
  driveFileId: string | null;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
}

export const lessonAttachmentItemSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1, "กรุณาระบุชื่อเอกสารประกอบ").max(200),
    sourceType: z.enum(["link", "drive_upload"]),
    url: z.string().trim().nullable().optional().default(null),
    driveFileId: z.string().trim().nullable().optional().default(null),
    fileName: z.string().trim().nullable().optional().default(null),
    mimeType: z.string().trim().nullable().optional().default(null),
    sizeBytes: z.number().int().nonnegative().nullable().optional().default(null),
  })
  .superRefine((item, ctx) => {
    if (item.sourceType === "link") {
      const check = validateSafeHttpsUrl(item.url ?? "");
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `เอกสาร "${item.title}": ${check.error ?? "ลิงก์ไม่ถูกต้อง"}`,
          path: ["url"],
        });
      }
    } else if (!item.driveFileId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `เอกสาร "${item.title}": ไม่พบรหัสไฟล์ที่อัปโหลด`,
        path: ["driveFileId"],
      });
    }
  });

export function parseLessonAttachments(raw: unknown): LessonAttachmentItem[] {
  if (!Array.isArray(raw)) return [];

  const result: LessonAttachmentItem[] = [];
  for (const entry of raw) {
    const parsed = lessonAttachmentItemSchema.safeParse(entry);
    if (parsed.success) {
      result.push(parsed.data);
    }
  }
  return result;
}
