import { z } from "zod";

function isSafeToolUrl(value: string): boolean {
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

export const mathToolSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "กรุณาระบุชื่อเครื่องมือหรือโปรเจกต์")
    .max(200),
  subtitle: optionalTrimmed(300),
  category: z.enum([
    "graph_geometry",
    "calculus_stats",
    "practice_game",
    "teacher_utility",
    "general",
  ]),
  status: z.enum(["ready", "beta", "coming_soon"]),
  description: z
    .string()
    .trim()
    .min(2, "กรุณาระบุคำอธิบายภาพรวมของเครื่องมือ")
    .max(4000),
  features: z
    .array(z.string().trim().min(1).max(400))
    .max(20)
    .default([]),
  tool_url: z
    .string()
    .trim()
    .max(500, "ลิงก์ยาวเกินกำหนด")
    .optional()
    .refine((v) => !v || v.length === 0 || isSafeToolUrl(v), {
      message: "ลิงก์ต้องขึ้นต้นด้วย / (ลิงก์ภายใน) หรือ https:// / http://",
    })
    .transform((v) => (v && v.length > 0 ? v : null)),
  open_in_new_tab: z.boolean().default(true),
  icon_name: z
    .enum([
      "wrench",
      "calculator",
      "line-chart",
      "sparkles",
      "gamepad-2",
      "compass",
      "layers",
    ])
    .default("wrench"),
  expected_release: optionalTrimmed(120),
  display_order: z.coerce.number().int().min(0).max(9999).default(0),
  is_visible: z.boolean().default(true),
});

export type MathToolInput = z.input<typeof mathToolSchema>;
