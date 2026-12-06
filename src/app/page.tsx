import Link from "next/link";
import { ArrowRight, BookOpen, FileSpreadsheet, PenTool } from "lucide-react";
import { HomeMathPreview } from "@/components/home/home-math-preview";
import { Button } from "@/components/ui/button";
import { SchoolLogo } from "@/components/ui/school-logo";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* Subtle SKT Rose-Sky heritage hairline */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-pink-400/80 via-sky-400/85 to-primary"
      />

      <div className="mx-auto flex max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between border-b border-border pb-5">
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

        {/* Asymmetric editorial + live math workbench hero */}
        <section className="grid items-center gap-10 py-12 lg:grid-cols-12 lg:gap-12 lg:py-16">
          <div className="space-y-6 lg:col-span-7">
            <p className="text-sm font-semibold text-primary">
              กลุ่มสาระการเรียนรู้คณิตศาสตร์ • หลักสูตรแกนกลางฯ สสวท.
            </p>

            <h1 className="text-3xl font-bold leading-[1.2] tracking-tight text-foreground sm:text-4xl lg:text-[2.65rem]">
              ระบบห้องเรียน บทเรียนสมการ และประเมินผลคณิตศาสตร์ ม.6
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground">
              ออกแบบให้สบายตาสำหรับการอ่านสัญลักษณ์ทางคณิตศาสตร์ รองรับการสอนหน้าชั้นเรียน
              การสอบปรนัย–อัตนัยพร้อมแนบภาพวิธีทำ และการทบทวนข้อที่ตอบผิดรายบุคคลสำหรับนักเรียนโรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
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
          </div>

          <div className="lg:col-span-5">
            <HomeMathPreview />
          </div>
        </section>

        {/* Shared editorial workflow surface (avoids repetitive isolated cards) */}
        <section
          aria-label="โครงสร้างการเรียนรู้และการวัดผล"
          className="mb-10 overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(22,30,46,0.04)]"
        >
          <div className="grid divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="space-y-2.5 p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-primary">
                  01
                </span>
                <BookOpen className="h-4 w-4 text-muted-foreground" />
              </div>
              <h2 className="text-base font-semibold text-foreground">
                บทเรียนและโหมดสอนหน้าห้อง
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                แสดงสมการ KaTeX คมชัดทั้งพื้นฐานและเพิ่มเติม รองรับสื่อกราฟ GeoGebra / Desmos และโหมดนำเสนอบนโปรเจกเตอร์
              </p>
            </div>

            <div className="space-y-2.5 p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-primary">
                  02
                </span>
                <PenTool className="h-4 w-4 text-muted-foreground" />
              </div>
              <h2 className="text-base font-semibold text-foreground">
                สอบปรนัย–อัตนัยและตรวจตาม Rubric
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                บันทึกร่างคำตอบในเครื่องอัตโนมัติ แนบรูปถ่ายลายมือวิธีทำเข้าคลังโรงเรียน และตรวจให้คะแนนรายขั้นตอน
              </p>
            </div>

            <div className="space-y-2.5 p-6">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-primary">
                  03
                </span>
                <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
              </div>
              <h2 className="text-base font-semibold text-foreground">
                คลังทบทวนข้อผิดและส่งออก ปพ.5
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                รวบรวมโจทย์ที่นักเรียนทำผิดแยกตามบทเรียนเพื่อทบทวนซ้ำ พร้อมส่งออกตารางคะแนนภาษาไทยสำหรับกรอก ปพ.5
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
