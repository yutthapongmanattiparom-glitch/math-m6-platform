import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ExternalLink,
  Megaphone,
  Users,
} from "lucide-react";
import { MathContent } from "@/components/math/math-content";
import { SchoolLogo } from "@/components/ui/school-logo";
import {
  CALENDAR_CATEGORY_META,
  formatThaiShortDate,
  type TeachingCalendarEventRow,
} from "@/lib/teaching-hub/constants";
import { cn } from "@/lib/utils";

interface AnnouncementItem {
  id: string;
  category: string;
  categoryClassName: string;
  dateLabel: string;
  title: string;
  summary: string;
  href: string;
  linkLabel: string;
  isExternal?: boolean;
}

const FALLBACK_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: "classroom-open",
    category: "ห้องเรียน",
    categoryClassName:
      "border-[#1E40AF]/20 bg-[#EFF6FF] text-[#1E40AF]",
    dateLabel: "ภาคเรียนที่ 2 / 2568",
    title: "เปิดใช้งานระบบห้องเรียนคณิตศาสตร์ ม.6 และสมุดคะแนนออนไลน์",
    summary:
      "นักเรียนสามารถเข้าห้องเรียนด้วยรหัสห้อง ตรวจสอบการเช็คชื่อ ส่งงาน และติดตามคะแนนเก็บสัดส่วน $30:20:20:30$ ได้ตลอดภาคเรียน",
    href: "/student/dashboard",
    linkLabel: "ไปยังห้องเรียน",
  },
  {
    id: "lesson-materials",
    category: "บทเรียน",
    categoryClassName:
      "border-[#0284C7]/25 bg-[#F0F9FF] text-[#0369A1]",
    dateLabel: "อัปเดตเอกสารใหม่",
    title: "เอกสารประกอบการสอนแคลคูลัสและสถิติ ม.6 พร้อมให้ดาวน์โหลด",
    summary:
      "ทบทวนบทเรียนผ่านไฟล์ PDF และสไลด์ประกอบการสอน ครอบคลุมเรื่องลิมิต $\\lim_{x \\to a} f(x)$ อนุพันธ์ และตัวแปรสุ่มปกติ",
    href: "/student/lessons",
    linkLabel: "เปิดดูบทเรียน",
  },
  {
    id: "assessment-guide",
    category: "แบบทดสอบ",
    categoryClassName:
      "border-amber-500/25 bg-amber-50 text-amber-800",
    dateLabel: "เตรียมความพร้อมสอบ",
    title: "แนวทางการทำแบบทดสอบออนไลน์และซ้อมสอบ A-Level",
    summary:
      "รองรับทั้งข้อสอบปรนัยและอัตนัยพร้อมแนบภาพวิธีทำ และฝึกโจทย์คณิตศาสตร์ประยุกต์เพิ่มเติมเพื่อเตรียมสอบเข้ามหาวิทยาลัย",
    href: "/student/assessments",
    linkLabel: "ไปที่แบบทดสอบ",
  },
];

function mapEventToAnnouncement(ev: TeachingCalendarEventRow): AnnouncementItem {
  const meta = CALENDAR_CATEGORY_META[ev.category];
  const rawUrl = ev.related_url?.trim() || "";
  const isExternal =
    rawUrl.startsWith("https://") || rawUrl.startsWith("http://");
  const isInternal = rawUrl.startsWith("/") && !rawUrl.startsWith("//");
  const href = isExternal || isInternal ? rawUrl : "/student/dashboard";

  const dateLabel =
    ev.end_date && ev.end_date !== ev.start_date
      ? `${formatThaiShortDate(ev.start_date)} – ${formatThaiShortDate(ev.end_date)}`
      : formatThaiShortDate(ev.start_date);

  return {
    id: ev.id,
    category: ev.announcement_badge?.trim() || meta.label,
    categoryClassName: meta.badgeClass,
    dateLabel,
    title: ev.title,
    summary: ev.description?.trim() || "รายละเอียดเพิ่มเติมในระบบห้องเรียนคณิตศาสตร์ ม.6",
    href,
    linkLabel: isExternal
      ? "เปิดลิงก์ที่เกี่ยวข้อง"
      : isInternal
        ? "ดูรายละเอียดเพิ่มเติม"
        : "เข้าสู่ระบบเพื่อดูรายละเอียด",
    isExternal,
  };
}

interface HomeAnnouncementsProps {
  publishedEvents?: TeachingCalendarEventRow[];
}

export function HomeAnnouncements({
  publishedEvents = [],
}: HomeAnnouncementsProps) {
  const items: AnnouncementItem[] =
    publishedEvents.length > 0
      ? publishedEvents.slice(0, 4).map(mapEventToAnnouncement)
      : FALLBACK_ANNOUNCEMENTS;

  return (
    <section
      id="home-announcements"
      aria-label="ประกาศกลุ่มสาระการเรียนรู้คณิตศาสตร์"
      className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-[0_4px_20px_-6px_rgba(22,30,46,0.08)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/70 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <SchoolLogo size="sm" />
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold tracking-tight text-foreground">
              ประกาศกลุ่มสาระการเรียนรู้คณิตศาสตร์
            </h2>
            <p className="truncate text-[13px] font-medium text-muted-foreground">
              โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี • ระดับชั้น ม.6
            </p>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#1E40AF]/20 bg-[#EFF6FF] px-3 py-1 text-[13px] font-semibold text-[#1E40AF]">
          <Megaphone className="h-3.5 w-3.5" />
          ข่าวประกาศ
        </span>
      </div>

      {/* Announcements List */}
      <div className="divide-y divide-border/80">
        {items.map((item) => (
          <article
            key={item.id}
            className="min-w-0 px-5 py-4 transition-colors hover:bg-background/70"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[13px] font-semibold",
                  item.categoryClassName
                )}
              >
                {item.category}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                {item.dateLabel}
              </span>
            </div>

            <h3 className="text-[15px] font-semibold leading-snug text-foreground">
              {item.title}
            </h3>

            <div className="mt-1.5 min-w-0 text-sm leading-relaxed text-muted-foreground">
              <MathContent content={item.summary} />
            </div>

            <div className="mt-2.5">
              {item.isExternal ? (
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E40AF] transition-colors hover:text-[#1D4ED8] hover:underline"
                >
                  <span>{item.linkLabel}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E40AF] transition-colors hover:text-[#1D4ED8] hover:underline"
                >
                  <span>{item.linkLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Quick Navigation Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-background/80 px-5 py-3.5">
        <span className="text-[13px] font-medium text-muted-foreground">
          ทางลัดเมนูหลัก
        </span>
        <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold">
          <Link
            href="/student/dashboard"
            className="inline-flex items-center gap-1.5 text-[#1E40AF] transition-colors hover:underline"
          >
            <Users className="h-3.5 w-3.5" />
            ห้องเรียน
          </Link>
          <Link
            href="/student/lessons"
            className="inline-flex items-center gap-1.5 text-[#1E40AF] transition-colors hover:underline"
          >
            <BookOpen className="h-3.5 w-3.5" />
            บทเรียน
          </Link>
          <Link
            href="/student/assessments"
            className="inline-flex items-center gap-1.5 text-[#1E40AF] transition-colors hover:underline"
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            แบบทดสอบ
          </Link>
        </div>
      </div>
    </section>
  );
}
