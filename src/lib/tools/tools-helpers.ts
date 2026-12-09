import type {
  Database,
  MathToolCategory,
  MathToolIconName,
  MathToolStatus,
} from "@/types/database";

export type MathToolRow =
  Database["public"]["Tables"]["math_additional_tools"]["Row"];

export const TOOL_CATEGORY_META: Record<
  MathToolCategory,
  { label: string; badgeClass: string }
> = {
  graph_geometry: {
    label: "กราฟและเรขาคณิต",
    badgeClass: "border-[#1E40AF]/25 bg-[#EFF6FF] text-[#1E40AF]",
  },
  calculus_stats: {
    label: "แคลคูลัสและสถิติ",
    badgeClass: "border-sky-300 bg-sky-50 text-sky-800",
  },
  practice_game: {
    label: "ฝึกทบทวนและเกม",
    badgeClass: "border-violet-300 bg-violet-50 text-violet-800",
  },
  teacher_utility: {
    label: "เครื่องมือช่วยสอน",
    badgeClass: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  general: {
    label: "ทั่วไป",
    badgeClass: "border-slate-300 bg-slate-100 text-slate-700",
  },
};

export const TOOL_STATUS_META: Record<
  MathToolStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  ready: {
    label: "พร้อมใช้งาน",
    badgeClass: "border-emerald-300 bg-emerald-50 text-emerald-800",
    dotClass: "bg-emerald-500",
  },
  beta: {
    label: "ทดลองใช้",
    badgeClass: "border-sky-300 bg-sky-50 text-sky-800",
    dotClass: "bg-sky-500",
  },
  coming_soon: {
    label: "กำลังพัฒนา / เร็วๆ นี้",
    badgeClass: "border-amber-300 bg-amber-50 text-amber-800",
    dotClass: "bg-amber-500",
  },
};

export const TOOL_ICON_OPTIONS: ReadonlyArray<{
  value: MathToolIconName;
  label: string;
}> = [
  { value: "wrench", label: "ประแจ (เครื่องมือทั่วไป)" },
  { value: "calculator", label: "เครื่องคิดเลข (คำนวณ / สถิติ)" },
  { value: "line-chart", label: "กราฟเส้น (กราฟ / แคลคูลัส)" },
  { value: "sparkles", label: "ประกายไฟ (แฟลชการ์ด / AI)" },
  { value: "gamepad-2", label: "จอยเกม (เกมคณิตศาสตร์)" },
  { value: "compass", label: "วงเวียน (เรขาคณิต)" },
  { value: "layers", label: "เลเยอร์ (รวมชุดเครื่องมือ)" },
];

export function getSafeToolHref(
  rawUrl: string | null | undefined
): { href: string; isExternal: boolean } | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return { href: trimmed, isExternal: false };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return { href: parsed.toString(), isExternal: true };
    }
    return null;
  } catch {
    return null;
  }
}
