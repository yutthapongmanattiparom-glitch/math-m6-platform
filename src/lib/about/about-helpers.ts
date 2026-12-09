import type { Database } from "@/types/database";

export type AboutPageSettingsRow =
  Database["public"]["Tables"]["about_page_settings"]["Row"];
export type AboutTeacherProfileRow =
  Database["public"]["Tables"]["about_teacher_profiles"]["Row"];
export type AboutFaqRow = Database["public"]["Tables"]["about_faqs"]["Row"];

export const DEFAULT_ABOUT_SETTINGS: AboutPageSettingsRow = {
  key: "default",
  department_name: "กลุ่มสาระการเรียนรู้คณิตศาสตร์",
  school_name: "โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  hero_title:
    "เกี่ยวกับกลุ่มสาระการเรียนรู้คณิตศาสตร์ ระดับชั้นมัธยมศึกษาปีที่ 6",
  hero_description:
    "แพลตฟอร์มการเรียนรู้คณิตศาสตร์ ม.6 ที่ออกแบบเพื่อสนับสนุนการสอนหน้าชั้นเรียน การทบทวนบทเรียน การส่งงาน การประเมินผลรายบุคคล และการเตรียมความพร้อมสู่สนามสอบระดับชาติ A-Level อย่างเป็นระบบ",
  mission_text:
    "มุ่งพัฒนาผู้เรียนระดับชั้นมัธยมศึกษาปีที่ 6 ให้มีทักษะการคิดวิเคราะห์ การให้เหตุผลทางคณิตศาสตร์ และความพร้อมด้านวิชาการควบคู่กับการใช้เทคโนโลยีการเรียนรู้ที่โปร่งใส ตรวจสอบเวลาเรียนและผลการเรียนได้ตลอดภาคเรียน",
  grading_overview_text:
    "โครงสร้างการวัดและประเมินผลมาตรฐานของกลุ่มสาระการเรียนรู้คณิตศาสตร์ ม.6 แบ่งสัดส่วนคะแนนรวม $100$ คะแนน เป็น $30 : 20 : 20 : 30$ ได้แก่ คะแนนเก็บก่อนสอบกลางภาค $30$ คะแนน, สอบกลางภาค $20$ คะแนน, คะแนนเก็บหลังสอบกลางภาค $20$ คะแนน และสอบปลายภาค $30$ คะแนน โดยตัดเกรด 8 ระดับ ($4, 3.5, 3, 2.5, 2, 1.5, 1, 0$) และต้องมีเวลาเรียนไม่น้อยกว่า $80\\%$ ของเวลาเรียนทั้งหมด",
  office_location:
    "ห้องพักครูกลุ่มสาระการเรียนรู้คณิตศาสตร์ โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  office_hours: "วันจันทร์ – วันศุกร์ เวลา 08.00 – 16.30 น. (ยกเว้นวันหยุดราชการ)",
  phone: null,
  email: null,
  website_url: "https://www.sk-thonburi.ac.th",
  facebook_url: null,
  line_id_or_url: null,
  google_maps_url:
    "https://maps.google.com/?q=โรงเรียนสวนกุหลาบวิทยาลัย+ธนบุรี",
  updated_by: null,
  updated_at: new Date(0).toISOString(),
};

export function getSafeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getTeacherAvatarSrc(
  teacher: Pick<AboutTeacherProfileRow, "avatar_file_id" | "avatar_url">
): string | null {
  if (teacher.avatar_file_id && teacher.avatar_file_id.trim().length > 0) {
    return `/api/about/avatar/${encodeURIComponent(teacher.avatar_file_id.trim())}`;
  }
  return getSafeExternalUrl(teacher.avatar_url);
}

export function getTeacherInitials(fullName: string): string {
  const cleaned = fullName
    .trim()
    .replace(/^(ครู|อ\.|อาจารย์|ดร\.|ผศ\.|รศ\.|ศ\.|นาย|นาง|นางสาว)\s*/i, "");
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ค";
  if (parts.length === 1) {
    return Array.from(parts[0]!).slice(0, 2).join("");
  }
  const first = Array.from(parts[0]!)[0] ?? "";
  const last = Array.from(parts[parts.length - 1]!)[0] ?? "";
  return `${first}${last}` || "ค";
}
