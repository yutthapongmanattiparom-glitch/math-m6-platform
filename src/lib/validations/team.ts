import { z } from "zod";

const mediaUrlSchema = z
  .string()
  .trim()
  .max(500, "ลิงก์สื่อยาวเกินไป")
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith("/") && !val.startsWith("//")) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "ลิงก์ต้องขึ้นต้นด้วย / หรือ https:// เท่านั้น" }
  );

export const teamConceptSchema = z.object({
  code: z.string().trim().min(1, "กรุณาระบุลำดับ").max(10),
  title: z.string().trim().min(1, "กรุณาระบุหัวข้อแนวคิด").max(160),
  description: z.string().trim().min(1, "กรุณาระบุคำอธิบายแนวคิด").max(600),
});

export const teamMemberSchema = z.object({
  id: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1, "กรุณาระบุชื่อ-นามสกุลสมาชิก").max(160),
  role: z.string().trim().min(1, "กรุณาระบุตำแหน่งหรือบทบาท").max(180),
  category: z.enum(["advisor", "developer"]),
  responsibility: z.string().trim().max(300).default(""),
  avatarUrl: mediaUrlSchema.default(""),
  order: z.number().int().min(1).max(999),
});

export const teamContentSchema = z.object({
  hero_badge: z.string().trim().min(1, "กรุณาระบุป้ายหัวข้อ").max(120),
  hero_title: z.string().trim().min(2, "กรุณาระบุหัวข้อหลักของหน้า").max(220),
  hero_subtitle: z.string().trim().max(400).default(""),
  video_url: mediaUrlSchema.refine((val) => val.length > 0, {
    message: "กรุณาระบุลิงก์หรืออัปโหลดวิดีโอ Motion Graphic",
  }),
  video_poster_url: mediaUrlSchema.default(""),
  message_title: z.string().trim().min(1, "กรุณาระบุหัวข้อสารจากคณะผู้จัดทำ").max(160),
  message_body: z.string().trim().min(5, "กรุณาระบุข้อความสารจากคณะผู้จัดทำ").max(4000),
  message_signature: z.string().trim().max(240).default(""),
  concepts: z
    .array(teamConceptSchema)
    .min(1, "กรุณาระบุแนวคิดการพัฒนาอย่างน้อย 1 ข้อ")
    .max(3, "รองรับแนวคิดหลักสูงสุด 3 ข้อ"),
  members: z.array(teamMemberSchema).max(60, "จำนวนสมาชิกต้องไม่เกิน 60 รายการ"),
});

export type TeamContentInput = z.infer<typeof teamContentSchema>;
