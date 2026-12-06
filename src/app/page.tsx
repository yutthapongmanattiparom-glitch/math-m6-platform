import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  FileSpreadsheet,
  FolderOpen,
  GraduationCap,
  PenTool,
} from "lucide-react";
import { HomeMathPreview } from "@/components/home/home-math-preview";
import { Button } from "@/components/ui/button";
import { MathScholarDoodle } from "@/components/ui/math-illustrations";
import { SchoolLogo } from "@/components/ui/school-logo";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white text-foreground">
      {/* Delicate warm terracotta-brown top hairline */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-gradient-to-r from-[#E6A073]/70 via-primary/85 to-[#8F4B22]/65"
      />

      {/* Top Navigation */}
      <div className="border-b border-border/80 bg-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3.5">
            <SchoolLogo size="md" />
            <div>
              <p className="text-base font-bold tracking-tight text-foreground">
                คณิตศาสตร์ ม.6
              </p>
              <p className="text-xs text-muted-foreground">
                โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link href="/login">
              <Button variant="outline" size="sm">
                เข้าสู่ระบบ
              </Button>
            </Link>
            <Link href="/register">
              <Button size="sm">ลงทะเบียนใช้งาน</Button>
            </Link>
          </div>
        </header>
      </div>

      {/* Airy Hero Section on Clean White Paper */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:py-20 lg:px-8">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/70 px-3.5 py-1 text-xs font-medium text-accent-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              กลุ่มสาระการเรียนรู้คณิตศาสตร์ • หลักสูตรแกนกลางฯ สสวท.
            </div>

            <h1 className="text-3xl font-bold leading-[1.22] tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
              ระบบห้องเรียน บทเรียนสมการ และประเมินผลคณิตศาสตร์ ม.6
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
              พื้นที่เรียนรู้ที่โปร่งโล่ง สบายตา เหมาะกับการอ่านสัญลักษณ์ทางคณิตศาสตร์
              รองรับการสอนหน้าชั้นเรียน คลังเอกสารและข้อสอบเพิ่มประสบการณ์
              การสอบปรนัย–อัตนัยพร้อมผู้ช่วยตรวจ และการซ้อมสอบ A-Level สำหรับนักเรียนโรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/login">
                <Button size="lg" className="gap-2">
                  <span>เข้าสู่ระบบ</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="outline" size="lg">
                  ลงทะเบียนใช้งาน
                </Button>
              </Link>
            </div>

            {/* Orderly minimalist highlights row + transparent line-art doodle */}
            <div className="flex flex-wrap items-end justify-between gap-6 border-t border-border/80 pt-6">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-primary" />
                  KaTeX &amp; กราฟโต้ตอบ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FolderOpen className="h-3.5 w-3.5 text-primary" />
                  คลังเอกสารและข้อสอบ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 text-primary" />
                  โหมดซ้อมสอบ A-Level
                </span>
              </div>

              <MathScholarDoodle className="hidden h-20 w-auto shrink-0 sm:block" />
            </div>
          </div>

          <div className="lg:col-span-5">
            <HomeMathPreview />
          </div>
        </div>
      </section>

      {/* Soft Warm Cream Alternating Band for Workflow Strip */}
      <section
        aria-label="โครงสร้างการเรียนรู้และการวัดผล"
        className="border-y border-border/80 bg-secondary/45 py-14"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="overflow-hidden rounded-2xl border border-border bg-white">
            <div className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
              <div className="space-y-3 p-7">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
                    <BookOpen className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    01
                  </span>
                </div>
                <h2 className="text-base font-semibold text-foreground">
                  บทเรียน กราฟโต้ตอบ และคลังเอกสาร
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  แสดงสมการ KaTeX คมชัดทั้งพื้นฐานและเพิ่มเติม รองรับสื่อกราฟ Desmos / GeoGebra โหมดนำเสนอหน้าห้อง และคลังชีทสรุปพร้อมข้อสอบเพิ่มประสบการณ์
                </p>
              </div>

              <div className="space-y-3 p-7">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
                    <PenTool className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    02
                  </span>
                </div>
                <h2 className="text-base font-semibold text-foreground">
                  สอบปรนัย–อัตนัยและตรวจตาม Rubric
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  บันทึกร่างคำตอบในเครื่องอัตโนมัติ แนบรูปถ่ายลายมือวิธีทำเข้าคลังโรงเรียน และตรวจให้คะแนนรายขั้นตอนพร้อมผู้ช่วยวิเคราะห์คำตอบ
                </p>
              </div>

              <div className="space-y-3 p-7">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
                    <FileSpreadsheet className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-muted-foreground">
                    03
                  </span>
                </div>
                <h2 className="text-base font-semibold text-foreground">
                  ซ้อมสอบ A-Level และส่งออก ปพ.5
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  ฝึกทำข้อสอบจับเวลา ทบทวนจุดอ่อนรายบทจากคลังข้อผิด และส่งออกตารางคะแนนภาษาไทยสำหรับกรอก ปพ.5 ได้อย่างเป็นระเบียบ
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Minimal Footer */}
      <footer className="bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-foreground">
            แพลตฟอร์มการเรียนรู้คณิตศาสตร์ ม.6 • โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
          </p>
          <p>ออกแบบเพื่อความสบายตาในการอ่านสมการและการวัดผลรายบุคคล</p>
        </div>
      </footer>
    </main>
  );
}
