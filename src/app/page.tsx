import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  FolderOpen,
  GraduationCap,
} from "lucide-react";
import { HomeAnnouncements } from "@/components/home/home-announcements";
import { Button } from "@/components/ui/button";
import { MathScholarDoodle } from "@/components/ui/math-illustrations";
import { SchoolLogo } from "@/components/ui/school-logo";
import { getPublishedHomeAnnouncements } from "@/lib/teaching-hub/hub-loader";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const publishedAnnouncements = await getPublishedHomeAnnouncements();

  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* Top Navigation */}
      <div className="border-b border-border bg-card">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3.5">
            <SchoolLogo size="md" />
            <div className="min-w-0">
              <p className="text-lg font-bold tracking-tight text-foreground">
                คณิตศาสตร์ ม.6
              </p>
              <p className="text-sm text-muted-foreground">
                โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <Link
              href="/about"
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              เกี่ยวกับเรา
            </Link>
            <Link href="/login">
              <Button variant="outline" size="sm" className="text-sm">
                เข้าสู่ระบบ
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm" className="text-sm">
                ลงทะเบียนใช้งาน
              </Button>
            </Link>
          </div>
        </header>
      </div>

      {/* Airy Hero Section on Pure White Surface */}
      <section className="bg-card">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:py-20 lg:px-8">
          <div className="min-w-0 space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-accent px-4 py-1.5 text-sm font-medium text-accent-foreground">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#0284C7]" />
              กลุ่มสาระการเรียนรู้คณิตศาสตร์ • หลักสูตรแกนกลางฯ สสวท.
            </div>

            <h1 className="text-3xl font-bold leading-[1.22] tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
              ระบบห้องเรียน บทเรียนสมการ และประเมินผลคณิตศาสตร์ ม.6
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-[17px]">
              พื้นที่เรียนรู้ที่โปร่งโล่ง สบายตา เหมาะกับการอ่านสัญลักษณ์ทางคณิตศาสตร์
              รองรับการสอนหน้าชั้นเรียน คลังเอกสารและข้อสอบเพิ่มประสบการณ์
              การสอบปรนัย–อัตนัยพร้อมผู้ช่วยตรวจ และการซ้อมสอบ A-Level สำหรับนักเรียนโรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/login">
                <Button size="lg" className="gap-2 text-base">
                  <span>เข้าสู่ระบบ</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="outline" size="lg" className="text-base">
                  ลงทะเบียนใช้งาน
                </Button>
              </Link>
            </div>

            {/* Orderly minimalist highlights row + transparent line-art doodle */}
            <div className="flex flex-wrap items-end justify-between gap-6 border-t border-border/80 pt-6">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-primary" />
                  KaTeX &amp; กราฟโต้ตอบ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FolderOpen className="h-4 w-4 text-primary" />
                  คลังเอกสารและข้อสอบ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-4 w-4 text-primary" />
                  โหมดซ้อมสอบ A-Level
                </span>
              </div>

              <MathScholarDoodle className="hidden h-20 w-auto shrink-0 sm:block" />
            </div>
          </div>

          <div className="min-w-0 lg:col-span-5">
            <HomeAnnouncements publishedEvents={publishedAnnouncements} />
          </div>
        </div>
      </section>

      {/* Reserved Landing Page Interactive Slot (replacing legacy 01–03 cards) */}
      <section
        id="landing-interactive-slot"
        aria-label="พื้นที่จองสำหรับ Landing Page ในอนาคต"
        className="border-y border-border bg-background py-14"
      >
        <div className="mx-auto min-w-0 max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex min-h-[260px] min-w-0 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
            <span className="inline-flex items-center rounded-full border border-border bg-secondary px-3.5 py-1 text-sm font-medium text-muted-foreground">
              Reserved Landing Section
            </span>
            <p className="mt-3 text-base font-medium text-muted-foreground">
              พื้นที่ว่างสำหรับต่อยอด Landing Page และลูกเล่น Interactive ในอนาคต
            </p>
          </div>
        </div>
      </section>

      {/* Clean Minimal Footer */}
      <footer className="bg-card py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-sm text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-foreground">
            แพลตฟอร์มการเรียนรู้คณิตศาสตร์ ม.6 • โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
          </p>
          <p>ออกแบบเพื่อความสบายตาในการอ่านสมการและการวัดผลรายบุคคล</p>
        </div>
      </footer>
    </main>
  );
}
