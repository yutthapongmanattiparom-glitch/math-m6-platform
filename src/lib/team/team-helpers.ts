import type { Database } from "@/types/database";

export type TeamMemberCategory = "advisor" | "developer";

export interface TeamConceptItem {
  code: string;
  title: string;
  description: string;
}

export interface TeamMemberItem {
  id: string;
  name: string;
  role: string;
  category: TeamMemberCategory;
  responsibility: string;
  avatarUrl: string;
  order: number;
}

export interface TeamPageContentData {
  hero_badge: string;
  hero_title: string;
  hero_subtitle: string;
  video_url: string;
  video_poster_url: string;
  message_title: string;
  message_body: string;
  message_signature: string;
  concepts: TeamConceptItem[];
  members: TeamMemberItem[];
  updated_at: string;
}

export type TeamPageContentRow =
  Database["public"]["Tables"]["team_page_content"]["Row"];

export const TEAM_CATEGORY_LABELS: Record<TeamMemberCategory, string> = {
  advisor: "ครูที่ปรึกษาและผู้บริหารกลุ่มสาระฯ",
  developer: "คณะผู้จัดทำและผู้พัฒนา",
};

export const DEFAULT_TEAM_CONCEPTS: TeamConceptItem[] = [
  {
    code: "01",
    title: "การเรียนรู้ที่ชัดเจนและเป็นระบบ",
    description:
      "จัดโครงสร้างบทเรียน เอกสารประกอบ และสมการคณิตศาสตร์ด้วย KaTeX ให้อ่านง่าย เป็นลำดับขั้นตอน และพร้อมทบทวนได้ทุกอุปกรณ์",
  },
  {
    code: "02",
    title: "วัดผลโปร่งใส ตรวจสอบได้แบบเรียลไทม์",
    description:
      "เชื่อมโยงเวลาเรียน การส่งงาน การซ่อมเสริม และสมุดคะแนน 30-20-20-30 เข้าด้วยกัน เพื่อให้นักเรียนและครูติดตามความก้าวหน้าได้ตลอดภาคเรียน",
  },
  {
    code: "03",
    title: "ลดภาระงานเอกสาร เพิ่มเวลาดูแลผู้เรียน",
    description:
      "ผสานเครื่องมือตรวจข้อสอบ การออกรายงาน ปพ.5 และศูนย์บริหารจัดการงานสอน เพื่อให้ครูมีเวลาดูแลและให้คำปรึกษานักเรียนได้อย่างเต็มที่",
  },
];

export const DEFAULT_TEAM_MEMBERS: TeamMemberItem[] = [
  {
    id: "advisor-1",
    name: "หัวหน้ากลุ่มสาระการเรียนรู้คณิตศาสตร์",
    role: "ที่ปรึกษาโครงการและกำกับดูแลหลักสูตร",
    category: "advisor",
    responsibility: "กำหนดนโยบายหลักสูตร ม.6 และเกณฑ์การวัดประเมินผล",
    avatarUrl: "",
    order: 1,
  },
  {
    id: "advisor-2",
    name: "คณะครูผู้สอนคณิตศาสตร์ ม.6",
    role: "ครูที่ปรึกษาด้านเนื้อหาและคลังข้อสอบ",
    category: "advisor",
    responsibility: "ตรวจทานเนื้อหาบทเรียน คลังข้อสอบ A-Level และเกณฑ์ Rubric",
    avatarUrl: "",
    order: 2,
  },
  {
    id: "dev-1",
    name: "ทีมออกแบบและพัฒนาสถาปัตยกรรมระบบ",
    role: "Full-Stack Developer & System Architect",
    category: "developer",
    responsibility: "พัฒนาโครงสร้าง Next.js, Supabase RLS และระบบสมุดคะแนน",
    avatarUrl: "",
    order: 3,
  },
  {
    id: "dev-2",
    name: "ทีมออกแบบประสบการณ์ผู้ใช้และสื่อการสอน",
    role: "UI/UX Designer & Motion Graphic",
    category: "developer",
    responsibility: "ออกแบบระบบ Editorial UI สื่อประกอบการสอน และวิดีโอ Motion Graphic",
    avatarUrl: "",
    order: 4,
  },
];

export const DEFAULT_TEAM_CONTENT: TeamPageContentData = {
  hero_badge: "TEAM & DEVELOPERS • ภาคเรียนที่ 2 / 2569",
  hero_title: "คณะผู้จัดทำและพัฒนาแพลตฟอร์ม SKT Math Academic",
  hero_subtitle:
    "เบื้องหลังการออกแบบ พัฒนาระบบ และขับเคลื่อนการเรียนรู้คณิตศาสตร์ระดับชั้นมัธยมศึกษาปีที่ 6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  video_url: "/videos/skt-team-motion.mp4",
  video_poster_url: "/videos/skt-math-flythrough-poster.png",
  message_title: "สารจากคณะผู้จัดทำ",
  message_body:
    "แพลตฟอร์ม SKT Math Academic เกิดขึ้นจากความตั้งใจของคณะครูและทีมผู้พัฒนากลุ่มสาระการเรียนรู้คณิตศาสตร์ โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี ที่ต้องการยกระดับการเรียนการสอนคณิตศาสตร์ ม.6 ให้มีความชัดเจน โปร่งใส และเข้าถึงได้ทุกที่ทุกเวลา ทั้งการทบทวนบทเรียน การส่งงาน การเช็คชื่อเข้าเรียน สมุดคะแนนมาตรฐาน 30-20-20-30 ไปจนถึงการฝึกซ้อมสอบ A-Level เพื่อให้ผู้เรียนทุกคนเติบโตอย่างมั่นใจในทุกก้าวของการเรียนรู้",
  message_signature:
    "คณะผู้จัดทำแพลตฟอร์ม SKT Math Academic — กลุ่มสาระการเรียนรู้คณิตศาสตร์ โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  concepts: DEFAULT_TEAM_CONCEPTS,
  members: DEFAULT_TEAM_MEMBERS,
  updated_at: new Date(0).toISOString(),
};

export function getSafeMediaUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }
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

export function getMemberInitials(fullName: string): string {
  const cleaned = fullName
    .trim()
    .replace(/^(ครู|อ\.|อาจารย์|ดร\.|ผศ\.|รศ\.|ศ\.|นาย|นาง|นางสาว)\s*/i, "");
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ท";
  if (parts.length === 1) {
    return Array.from(parts[0]!).slice(0, 2).join("");
  }
  const first = Array.from(parts[0]!)[0] ?? "";
  const last = Array.from(parts[parts.length - 1]!)[0] ?? "";
  return `${first}${last}` || "ท";
}

function parseConcepts(raw: unknown): TeamConceptItem[] {
  if (!Array.isArray(raw)) return DEFAULT_TEAM_CONCEPTS;
  const parsed: TeamConceptItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const title = typeof rec.title === "string" ? rec.title.trim() : "";
    const description =
      typeof rec.description === "string" ? rec.description.trim() : "";
    const code =
      typeof rec.code === "string" && rec.code.trim()
        ? rec.code.trim()
        : String(i + 1).padStart(2, "0");
    if (title || description) {
      parsed.push({ code, title, description });
    }
  }
  return parsed.length > 0 ? parsed.slice(0, 3) : DEFAULT_TEAM_CONCEPTS;
}

function parseMembers(raw: unknown): TeamMemberItem[] {
  if (!Array.isArray(raw)) return DEFAULT_TEAM_MEMBERS;
  const parsed: TeamMemberItem[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    if (!name) continue;
    const category: TeamMemberCategory =
      rec.category === "advisor" ? "advisor" : "developer";
    parsed.push({
      id:
        typeof rec.id === "string" && rec.id.trim()
          ? rec.id.trim()
          : `member-${i + 1}`,
      name,
      role: typeof rec.role === "string" ? rec.role.trim() : "",
      category,
      responsibility:
        typeof rec.responsibility === "string" ? rec.responsibility.trim() : "",
      avatarUrl: typeof rec.avatarUrl === "string" ? rec.avatarUrl.trim() : "",
      order:
        typeof rec.order === "number" && Number.isFinite(rec.order)
          ? rec.order
          : i + 1,
    });
  }
  return parsed.sort((a, b) => a.order - b.order);
}

export function normalizeTeamContentRow(
  row: TeamPageContentRow | null | undefined
): TeamPageContentData {
  if (!row) return DEFAULT_TEAM_CONTENT;
  return {
    hero_badge: row.hero_badge || DEFAULT_TEAM_CONTENT.hero_badge,
    hero_title: row.hero_title || DEFAULT_TEAM_CONTENT.hero_title,
    hero_subtitle: row.hero_subtitle || DEFAULT_TEAM_CONTENT.hero_subtitle,
    video_url: row.video_url || DEFAULT_TEAM_CONTENT.video_url,
    video_poster_url:
      row.video_poster_url ?? DEFAULT_TEAM_CONTENT.video_poster_url,
    message_title: row.message_title || DEFAULT_TEAM_CONTENT.message_title,
    message_body: row.message_body || DEFAULT_TEAM_CONTENT.message_body,
    message_signature:
      row.message_signature || DEFAULT_TEAM_CONTENT.message_signature,
    concepts: parseConcepts(row.concepts_json),
    members: parseMembers(row.members_json),
    updated_at: row.updated_at || new Date(0).toISOString(),
  };
}
