import { z } from "zod";
import type {
  AssignmentSubmissionStatus,
  AssignmentSubmissionType,
  GradeCategoryKey,
} from "@/types/database";

export interface AssignmentAttachmentItem {
  driveFileId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export const assignmentAttachmentSchema = z.object({
  driveFileId: z.string().trim().min(4).max(160),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(160),
  sizeBytes: z.number().int().nonnegative(),
});

export function parseSubmissionAttachments(
  raw: unknown
): AssignmentAttachmentItem[] {
  if (!Array.isArray(raw)) return [];
  const out: AssignmentAttachmentItem[] = [];
  for (const item of raw) {
    const parsed = assignmentAttachmentSchema.safeParse(item);
    if (parsed.success) {
      out.push(parsed.data);
    }
  }
  return out;
}

export const SUBMISSION_TYPE_META: Record<
  AssignmentSubmissionType,
  { label: string; description: string }
> = {
  online_any: {
    label: "ส่งได้ทุกแบบ (ไฟล์ / ลิงก์ / ข้อความ)",
    description: "นักเรียนอัปโหลดไฟล์ แนบลิงก์ หรือพิมพ์คำตอบได้อิสระ",
  },
  online_file: {
    label: "อัปโหลดไฟล์ (รูปถ่าย / PDF / PowerPoint)",
    description: "เหมาะสำหรับถ่ายภาพลายมือวิธีทำ ชีท หรือสไลด์",
  },
  online_link_text: {
    label: "แนบลิงก์ หรือ พิมพ์คำตอบ",
    description: "เหมาะสำหรับลิงก์ Google Drive / Canva หรือพิมพ์คำตอบสั้นๆ",
  },
  offline_paper: {
    label: "งานส่งกระดาษ / ตรวจในห้องเรียน",
    description: "ครูติ๊กส่งงานและกรอกคะแนนจากสมุด/ใบงานในห้องเรียนโดยตรง",
  },
};

export const SUBMISSION_STATUS_META: Record<
  AssignmentSubmissionStatus,
  { label: string; badgeClass: string }
> = {
  assigned: {
    label: "ยังไม่ส่ง",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
  },
  submitted: {
    label: "ส่งแล้ว (รอตรวจ)",
    badgeClass: "border-sky-200 bg-sky-50 text-sky-800",
  },
  late: {
    label: "ส่งช้า (รอตรวจ)",
    badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  graded: {
    label: "ตรวจแล้ว",
    badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  returned: {
    label: "ส่งกลับให้แก้ไข/ซ่อม",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-800",
  },
  remedial_submitted: {
    label: "ส่งซ่อมแล้ว (รอตรวจ)",
    badgeClass: "border-purple-200 bg-purple-50 text-purple-800",
  },
};

export const GRADE_CATEGORY_LABELS: Record<GradeCategoryKey, string> = {
  pre_midterm: "เก็บก่อนกลางภาค",
  midterm: "สอบกลางภาค",
  pre_final: "เก็บหลังกลางภาค",
  final: "สอบปลายภาค",
  extra: "คะแนนพิเศษ",
};

/**
 * Scales an assignment score proportionally to the linked grade item's max score.
 */
export function computeSyncedGradeScore(
  rawScore: number,
  assignmentMaxScore: number,
  gradeItemMaxScore: number
): number {
  if (
    assignmentMaxScore <= 0 ||
    gradeItemMaxScore <= 0 ||
    Math.abs(assignmentMaxScore - gradeItemMaxScore) < 0.001
  ) {
    return Math.round(rawScore * 100) / 100;
  }
  const scaled = (rawScore / assignmentMaxScore) * gradeItemMaxScore;
  return Math.round(scaled * 100) / 100;
}
