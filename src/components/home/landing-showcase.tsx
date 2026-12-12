import React from "react";
import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  ClipboardCheck,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { MathContent } from "@/components/math/math-content";

const FORMULA_CHIPS = [
  {
    id: "limit",
    latex: "$\\lim_{x \\to a} f(x)$",
    label: "ลิมิตและความต่อเนื่อง",
    elevation: "34",
  },
  {
    id: "integral",
    latex: "$\\int_a^b f(x)\\,dx$",
    label: "ปริพันธ์จำกัดเขต",
    elevation: "38",
  },
  {
    id: "zscore",
    latex: "$Z = \\frac{x - \\mu}{\\sigma}$",
    label: "ตัวแปรสุ่มปกติ",
    elevation: "32",
  },
];

const FLOATING_HIGHLIGHTS = [
  {
    id: "gradebook",
    icon: BarChart3,
    badge: "30 : 20 : 20 : 30",
    title: "สมุดคะแนนและตัดเกรดอัตโนมัติ",
    description:
      "คำนวณเกรด 8 ระดับ จัดการงานซ่อม และส่งออกไฟล์ Excel 3 ชีตพร้อมใบพิมพ์สไตล์ ปพ.5",
    elevation: "26",
  },
  {
    id: "attendance",
    icon: CalendarCheck2,
    badge: "เวลาเรียน ≥ 80%",
    title: "เช็คชื่อรายคาบและติดตามสิทธิ์สอบ",
    description:
      "เช็คชื่อสะดวกทั้งบนมือถือและเดสก์ท็อป สรุปวันลา–วันขาด และเตือนความเสี่ยง มส. อัตโนมัติ",
    elevation: "30",
  },
  {
    id: "ai-grading",
    icon: Sparkles,
    badge: "AI Co-pilot",
    title: "ข้อสอบปรนัย–อัตนัยและตรวจลายมือ",
    description:
      "รองรับสมการ KaTeX ส่งภาพวิธีทำอัตนัย และมีผู้ช่วยตรวจตามเกณฑ์ Rubric อย่างแม่นยำ",
    elevation: "28",
  },
];

const ACADEMIC_PILLARS = [
  {
    id: "lessons",
    icon: BookOpen,
    tag: "บทเรียนและคลังเอกสาร",
    title: "สไลด์ PDF, PowerPoint และเอกสาร ม.6 ครบทุกบท",
    detail:
      "จัดระเบียบสื่อการสอนตามรายวิชา รองรับการเปิดนำเสนอหน้าชั้นเรียนและดาวน์โหลดทบทวนได้ทุกที่",
    elevation: "22",
  },
  {
    id: "alevel",
    icon: GraduationCap,
    tag: "ซ้อมสอบ A-Level",
    title: "ฝึกโจทย์ประยุกต์และทบทวนข้อที่เคยผิด",
    detail:
      "ระบบบันทึกข้อที่ทำผิดอัตโนมัติเพื่อให้นักเรียนกลับมาทบทวนซ้ำจนเข้าใจแนวคิดอย่างแท้จริง",
    elevation: "24",
  },
  {
    id: "teaching-hub",
    icon: ClipboardCheck,
    tag: "บริหารจัดการงานสอน",
    title: "ตารางสอน 30+ คาบ เทียบคาบว่าง และฝากคาบทั้งทีม",
    detail:
      "เชื่อมตารางสอน บันทึกจุดที่สอนค้างไว้ ปฏิทินกลุ่มสาระฯ และบอร์ดประสานงานครูไว้ในที่เดียว",
    elevation: "22",
  },
];

export function LandingShowcase() {
  return (
    <div className="min-w-0 space-y-12">
      {/* Upper Showcase Row: 3D Math Visual + Floating Formula Chips */}
      <div className="grid min-h-[460px] items-center gap-8 lg:grid-cols-12">
        {/* Left: 3D Math Hero Visual Card */}
        <div className="min-w-0 lg:col-span-7">
          <div
            data-flythrough-float="true"
            data-float-elevation="28"
            className="relative overflow-hidden rounded-2xl border border-border bg-card shadow-[0_14px_34px_-12px_rgba(30,64,175,0.18)]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-math-3d.jpg"
              alt="ภาพกราฟิก 3 มิติ คณิตศาสตร์ ม.6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี"
              className="h-[360px] w-full object-cover sm:h-[420px]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-card/95 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/skt-math-logo-mark.png"
                    alt="SKT Math Academic Logo Mark"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">
                    SKT Math Academic • Grade 12
                  </p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    แคลคูลัส • ลำดับและอนุกรมอนันต์ • ตัวแปรสุ่มปกติ
                  </p>
                </div>
              </div>

              <span className="rounded-full border border-[#1E40AF]/25 bg-[#EFF6FF] px-3 py-1 text-[13px] font-semibold text-[#1E40AF]">
                หลักสูตร สสวท. ม.6
              </span>
            </div>
          </div>
        </div>

        {/* Right: Stacked Floating Formula Chips & Overview */}
        <div className="min-w-0 space-y-5 lg:col-span-5">
          <div className="space-y-2">
            <span className="inline-flex items-center rounded-full border border-[#1E40AF]/20 bg-[#EFF6FF] px-3.5 py-1 text-sm font-semibold text-[#1E40AF]">
              ประสบการณ์การเรียนรู้คณิตศาสตร์ยุคใหม่
            </span>
            <h2 className="text-2xl font-bold leading-snug tracking-tight text-foreground sm:text-3xl">
              แสดงผลสมการคมชัดระดับตำรา พร้อมระบบห้องเรียนครบวงจร
            </h2>
            <p className="text-[15px] leading-relaxed text-muted-foreground">
              ออกแบบเฉพาะสำหรับกลุ่มสาระการเรียนรู้คณิตศาสตร์
              โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี เพื่อยกระดับทั้งการสอนหน้าชั้นเรียน
              และการติดตามผลการเรียนรายบุคคลอย่างโปร่งใส
            </p>
          </div>

          <div className="grid gap-3.5">
            {FORMULA_CHIPS.map((chip) => (
              <div
                key={chip.id}
                data-flythrough-float="true"
                data-float-elevation={chip.elevation}
                className="flex min-w-0 items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-3.5 shadow-[0_8px_22px_-10px_rgba(15,23,42,0.14)]"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#1E40AF]">
                    {chip.label}
                  </p>
                  <div className="mt-1 text-base font-medium text-foreground">
                    <MathContent content={chip.latex} />
                  </div>
                </div>
                <span className="shrink-0 rounded-xl border border-border bg-secondary/70 px-3 py-1 text-[13px] font-semibold text-muted-foreground">
                  KaTeX
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Middle Row: 3 Floating Platform Highlights */}
      <div className="grid min-h-[210px] gap-5 md:grid-cols-3">
        {FLOATING_HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.id}
              data-flythrough-float="true"
              data-float-elevation={item.elevation}
              className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.12)]"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#1E40AF]/20 bg-[#EFF6FF] text-[#1E40AF]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full border border-[#1E40AF]/20 bg-[#EFF6FF] px-3 py-1 text-[13px] font-semibold text-[#1E40AF]">
                    {item.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-lg font-bold leading-snug text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.description}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      {/* Lower Row: 3 Academic Pillars for Full-Page Depth */}
      <div className="grid min-h-[190px] gap-5 md:grid-cols-3">
        {ACADEMIC_PILLARS.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.id}
              data-flythrough-float="true"
              data-float-elevation={pillar.elevation}
              className="min-w-0 rounded-2xl border border-border bg-card/95 p-5 shadow-[0_8px_22px_-12px_rgba(15,23,42,0.10)]"
            >
              <div className="flex items-center gap-2.5 text-sm font-semibold text-[#1E40AF]">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{pillar.tag}</span>
              </div>
              <h3 className="mt-2 text-base font-bold leading-snug text-foreground">
                {pillar.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {pillar.detail}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
