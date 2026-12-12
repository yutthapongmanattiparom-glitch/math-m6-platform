"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  Compass,
  FolderOpen,
  GraduationCap,
  Play,
  RotateCcw,
  Sigma,
  Sparkles,
} from "lucide-react";
import { MathContent } from "@/components/math/math-content";
import {
  DiagramBlockReveal,
  DottedConnector,
} from "@/components/motion/slide-stage";

const COLOR_SWATCHES = [
  { name: "Editorial Canvas", hex: "#ECEEEB", text: "#1E293B", role: "พื้นหลังกริดสถาปัตยกรรม" },
  { name: "Diagram Surface", hex: "#FFFFFF", text: "#1E293B", role: "กล่องไดอะแกรมหลัก" },
  { name: "Folder Accent", hex: "#E8C684", text: "#1E293B", role: "กล่องไฮไลต์ทรงแฟ้ม" },
  { name: "Decision Ink", hex: "#2B2D2F", text: "#FFFFFF", role: "ป้ายตัดสินใจ / เส้นขอบหลัก" },
  { name: "SKT Royal Blue", hex: "#1E40AF", text: "#FFFFFF", role: "ปุ่มหลัก / เส้นประนำสายตา" },
];

const CIRCULAR_STATS = [
  { value: "30:20", sub: "20:30", label: "โครงสร้างคะแนนมาตรฐาน" },
  { value: "80%", sub: "ขั้นต่ำ", label: "เกณฑ์เวลาเรียนมีสิทธิ์สอบ" },
  { value: "100%", sub: "KaTeX", label: "ความคมชัดสมการ ม.6" },
  { value: "30+", sub: "คาบ/สัปดาห์", label: "รองรับตารางสอนครู" },
];

const MINIMAL_ICONS = [
  { icon: Sigma, label: "อนุกรม" },
  { icon: Calculator, label: "คำนวณ" },
  { icon: Compass, label: "เรขาคณิต" },
  { icon: BookOpen, label: "บทเรียน" },
  { icon: GraduationCap, label: "A-Level" },
  { icon: Sparkles, label: "AI Co-pilot" },
];

export function DesignSystemShowcase() {
  const [replayKey, setReplayKey] = useState(0);

  return (
    <div className="mx-auto max-w-6xl min-w-0 space-y-12 pb-16">
      {/* Header Banner */}
      <section className="diagram-box p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="decision-block inline-flex items-center gap-2 px-3 py-1 font-geist text-xs uppercase tracking-wider">
              Phase 1 • Editorial Flowchart &amp; Presentation UI
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B] sm:text-3xl">
              ระบบออกแบบ SKT Math Academic — โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
            </h1>
            <p className="max-w-3xl text-[15px] leading-relaxed text-muted-foreground">
              ต้นแบบองค์ประกอบสไตล์ Editorial Infographic &amp; Architectural Grid
              เน้นความคมชัดของเส้นขอบ 1.5px มุมเหลี่ยม 3px ปราศจากเงาฟุ้ง
              พร้อมจังหวะตัวอักษรและกล่องไดอะแกรมเลื่อนเข้าแบบ PowerPoint
            </p>
          </div>

          <button
            type="button"
            onClick={() => setReplayKey((k) => k + 1)}
            className="decision-block-royal inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-4 py-2 text-sm transition-colors hover:bg-[#1D4ED8]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>เล่นแอนิเมชันสไลด์ซ้ำ</span>
          </button>
        </div>

        {/* Color Tokens */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {COLOR_SWATCHES.map((swatch) => (
            <div
              key={swatch.hex}
              className="diagram-box overflow-hidden"
            >
              <div
                style={{ backgroundColor: swatch.hex, color: swatch.text }}
                className="flex h-16 items-end justify-between border-b-[1.5px] border-[#2B2D2F] px-3 py-2"
              >
                <span className="font-geist text-sm font-bold">
                  {swatch.hex}
                </span>
              </div>
              <div className="p-3">
                <p className="font-geist text-sm font-bold text-[#1E293B]">
                  {swatch.name}
                </p>
                <p className="text-[13px] text-muted-foreground">
                  {swatch.role}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 1: 12-Column Architectural Grid Demo */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="decision-block px-2.5 py-0.5 font-geist text-xs">
            01
          </span>
          <h2 className="text-xl font-bold text-[#1E293B]">
            Architectural 12-Column Grid
          </h2>
        </div>

        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div
              key={idx}
              className="diagram-box flex h-14 items-center justify-center font-geist text-sm font-bold text-[#1E40AF]"
            >
              {String(idx + 1).padStart(2, "0")}
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Flowchart Diagram Boxes + Dotted Arrow Connectors + Staggered PowerPoint Motion */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="decision-block px-2.5 py-0.5 font-geist text-xs">
              02
            </span>
            <h2 className="text-xl font-bold text-[#1E293B]">
              Editorial Flowchart &amp; PowerPoint Staggered Reveal
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E40AF]">
            <Play className="h-4 w-4" />
            จังหวะเลื่อนเข้าทีละลำดับ (0ms → 140ms → 280ms)
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-3 lg:gap-0">
          <DiagramBlockReveal
            delayMs={0}
            direction="up"
            connector="right"
            replayKey={replayKey}
          >
            <div className="diagram-box-royal p-5">
              <span className="font-geist text-xs font-bold uppercase tracking-wider text-[#1E40AF]">
                STEP 01 • LEARN
              </span>
              <h3 className="mt-1.5 text-lg font-bold text-[#1E293B]">
                ศึกษาบทเรียนและเอกสาร ม.6
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                เปิดสไลด์ PDF / PowerPoint พร้อมสูตรคณิตศาสตร์ที่คมชัดในโหมดนำเสนอ
              </p>
            </div>
          </DiagramBlockReveal>

          <DiagramBlockReveal
            delayMs={140}
            direction="up"
            connector="right"
            replayKey={replayKey}
          >
            <div className="diagram-box p-5">
              <span className="font-geist text-xs font-bold uppercase tracking-wider text-[#2B2D2F]">
                STEP 02 • PRACTICE
              </span>
              <h3 className="mt-1.5 text-lg font-bold text-[#1E293B]">
                ส่งงานและทำแบบทดสอบ
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                รองรับปรนัย–อัตนัยแนบภาพลายมือ พร้อมระบบตรวจด้วย Rubric และ AI Co-pilot
              </p>
            </div>
          </DiagramBlockReveal>

          <DiagramBlockReveal
            delayMs={280}
            direction="up"
            connector="none"
            replayKey={replayKey}
          >
            <div className="diagram-box-royal p-5">
              <span className="font-geist text-xs font-bold uppercase tracking-wider text-[#1E40AF]">
                STEP 03 • REPORT
              </span>
              <h3 className="mt-1.5 text-lg font-bold text-[#1E293B]">
                สมุดคะแนนและส่งออก ปพ.5
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                ตัดเกรด 8 ระดับอัตโนมัติ สรุปวันลา–วันขาด และส่งออก Excel 3 ชีต
              </p>
            </div>
          </DiagramBlockReveal>
        </div>

        <DottedConnector direction="down" />

        {/* Folder Accent Block (#E8C684) with Tab Notch */}
        <DiagramBlockReveal
          delayMs={380}
          direction="left"
          replayKey={replayKey}
        >
          <div className="min-w-0">
            <div className="folder-tab-notch">
              <FolderOpen className="h-4 w-4" />
              <span>FOLDER ACCENT • หมายเหตุสำคัญประจำภาคเรียน</span>
            </div>
            <div className="folder-accent-block p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 max-w-2xl space-y-1">
                  <h3 className="text-lg font-bold text-[#1E293B]">
                    กล่องไฮไลต์ทรงแฟ้มสีทอง-ครีม (#E8C684)
                  </h3>
                  <p className="text-sm leading-relaxed text-[#1E293B]/90">
                    ใช้สำหรับเน้นประกาศสำคัญ เกณฑ์เวลาเรียนขั้นต่ำ 80% หรือสรุปสาระสำคัญของบทเรียน
                    ตัดด้วยเส้นขอบคม 1.5px สี #2B2D2F อ่านชัดเจนสบายตาบนพื้นกริด #ECEEEB
                  </p>
                </div>
                <span className="decision-block inline-flex items-center gap-2 px-4 py-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-[#E8C684]" />
                  <span>อนุมัติโครงสร้าง</span>
                </span>
              </div>
            </div>
          </div>
        </DiagramBlockReveal>
      </section>

      {/* Section 3: Math Problem Specimen Box (<MathContent />) */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="decision-block px-2.5 py-0.5 font-geist text-xs">
            03
          </span>
          <h2 className="text-xl font-bold text-[#1E293B]">
            Math Specimen Box (&lt;MathContent /&gt; + Mobile Scroll)
          </h2>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="diagram-box-royal p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#CBD5E1] pb-3">
              <span className="font-geist text-xs font-bold uppercase tracking-wider text-[#1E40AF]">
                PROBLEM SPECIMEN • CALCULUS M.6
              </span>
              <span className="rounded-[3px] border border-[#1E40AF] bg-[#EFF6FF] px-2.5 py-0.5 font-geist text-xs font-bold text-[#1E40AF]">
                KaTeX Display
              </span>
            </div>

            <div className="math-grid-surface mt-4 rounded-[3px] border border-[#CBD5E1] p-4 text-[15px] leading-relaxed text-[#1E293B]">
              <MathContent
                content={
                  "จงหาค่าของปริพันธ์จำกัดเขตและลิมิตต่อไปนี้:\n$$\\int_{0}^{2} (3x^2 - 4x + 5)\\,dx = \\left[x^3 - 2x^2 + 5x\\right]_{0}^{2} = 10$$\nและสำหรับตัวแปรสุ่มปกติมาตรฐาน $Z = \\frac{X - \\mu}{\\sigma}$ จะได้พื้นที่ใต้โค้ง $P(Z \\le 1.96) \\approx 0.9750$"
                }
              />
            </div>
          </div>

          {/* Decision Buttons & Minimal Circular Icons */}
          <div className="diagram-box flex flex-col justify-between space-y-6 p-6 lg:col-span-5">
            <div className="space-y-3">
              <p className="font-geist text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Decision Blocks &amp; Action Buttons
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  className="decision-block inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-4 py-2 text-sm transition-opacity hover:opacity-90"
                >
                  <span>ปุ่มตัดสินใจ (#2B2D2F)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="decision-block-royal inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-4 py-2 text-sm transition-colors hover:bg-[#1D4ED8]"
                >
                  <span>ปุ่ม SKT Royal (#1E40AF)</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white px-4 py-2 text-sm font-bold text-[#1E293B] transition-colors hover:bg-[#ECEEEB]"
                >
                  <span>ปุ่มขอบคม Outline</span>
                </button>
              </div>
            </div>

            <div className="space-y-3 border-t-[1.5px] border-[#CBD5E1] pt-4">
              <p className="font-geist text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Minimal Circular Icons
              </p>
              <div className="flex flex-wrap gap-3">
                {MINIMAL_ICONS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-[#2B2D2F] bg-white text-[#1E40AF]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-[12px] font-semibold text-[#1E293B]">
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Circular Stat Badges (Large Geist Numerals) */}
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="decision-block px-2.5 py-0.5 font-geist text-xs">
            04
          </span>
          <h2 className="text-xl font-bold text-[#1E293B]">
            Circular Stat Badges (Geist Numerals)
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CIRCULAR_STATS.map((stat) => (
            <div
              key={stat.label}
              className="diagram-box flex flex-col items-center p-6 text-center"
            >
              <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full border-[2px] border-[#1E40AF] bg-[#EFF6FF]/60">
                <span className="font-geist text-2xl font-bold tracking-tight tabular-nums text-[#1E40AF]">
                  {stat.value}
                </span>
                <span className="font-geist text-xs font-semibold text-[#2B2D2F]">
                  {stat.sub}
                </span>
              </div>
              <p className="mt-4 text-sm font-bold text-[#1E293B]">
                {stat.label}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
