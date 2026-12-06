"use client";

import React, { useState } from "react";
import { CheckCircle2, Sparkles, XCircle } from "lucide-react";
import { MathContent } from "@/components/math/math-content";
import { cn } from "@/lib/utils";

interface TopicSample {
  id: string;
  label: string;
  track: string;
  promptLatex: string;
  choices: Array<{ id: string; latex: string }>;
  correctId: string;
  solutionLatex: string;
}

const SAMPLES: TopicSample[] = [
  {
    id: "calculus",
    label: "แคลคูลัส",
    track: "คณิตศาสตร์เพิ่มเติม ม.6",
    promptLatex:
      "จงหาค่าลิมิตของฟังก์ชัน $$\\lim_{x \\to 2} \\frac{x^2 - 4}{x - 2}$$",
    choices: [
      { id: "a", latex: "$0$" },
      { id: "b", latex: "$2$" },
      { id: "c", latex: "$4$" },
    ],
    correctId: "c",
    solutionLatex:
      "แยกตัวประกอบ $\\frac{(x - 2)(x + 2)}{x - 2} = x + 2$ เมื่อ $x \\to 2$ จึงได้ค่าเท่ากับ $2 + 2 = 4$",
  },
  {
    id: "series",
    label: "อนุกรมอนันต์",
    track: "คณิตศาสตร์เพิ่มเติม ม.6",
    promptLatex:
      "จงหาผลบวกของอนุกรมเรขาคณิตอนันต์ $$\\sum_{n=1}^{\\infty} \\left(\\frac{1}{2}\\right)^n$$",
    choices: [
      { id: "a", latex: "$\\frac{1}{2}$" },
      { id: "b", latex: "$1$" },
      { id: "c", latex: "$2$" },
    ],
    correctId: "b",
    solutionLatex:
      "จาก $S_{\\infty} = \\frac{a_1}{1 - r}$ โดย $a_1 = \\frac{1}{2}$ และ $|r| = \\frac{1}{2} < 1$ จะได้ $S_{\\infty} = \\frac{1/2}{1 - 1/2} = 1$",
  },
  {
    id: "stats",
    label: "ตัวแปรสุ่มปกติ",
    track: "คณิตศาสตร์พื้นฐาน ม.6",
    promptLatex:
      "ข้อมูลชุดหนึ่งมี $\\mu = 60$ และ $\\sigma = 5$ ค่ามาตรฐาน $Z$ เมื่อ $X = 70$ คือข้อใด $$Z = \\frac{X - \\mu}{\\sigma}$$",
    choices: [
      { id: "a", latex: "$1.5$" },
      { id: "b", latex: "$2.0$" },
      { id: "c", latex: "$2.5$" },
    ],
    correctId: "b",
    solutionLatex:
      "แทนค่าในสูตร $Z = \\frac{70 - 60}{5} = \\frac{10}{5} = 2.0$",
  },
];

export function HomeMathPreview() {
  const [activeId, setActiveId] = useState<string>(SAMPLES[0]!.id);
  const [selectedByTopic, setSelectedByTopic] = useState<Record<string, string>>(
    {}
  );

  const current =
    SAMPLES.find((item) => item.id === activeId) ?? SAMPLES[0]!;
  const picked = selectedByTopic[current.id];
  const isCorrect = picked === current.correctId;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_4px_20px_-6px_rgba(22,30,46,0.08)]">
      {/* Topic selector bar */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/60 px-3.5 py-2.5">
        <div className="flex flex-wrap gap-1">
          {SAMPLES.map((sample) => {
            const active = sample.id === current.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => setActiveId(sample.id)}
                className={cn(
                  "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors active:scale-[0.98]",
                  active
                    ? "bg-card font-semibold text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {sample.label}
              </button>
            );
          })}
        </div>
        <span className="hidden text-[11px] font-medium text-muted-foreground sm:inline">
          ทดลองโจทย์
        </span>
      </div>

      {/* Crisp math paper surface */}
      <div className="math-grid-surface border-b border-border/80 px-5 py-5">
        <p className="mb-2 text-xs font-medium text-primary">{current.track}</p>
        <div className="rounded-lg border border-border/70 bg-white px-4 py-3.5 text-sm text-foreground">
          <MathContent content={current.promptLatex} />
        </div>
      </div>

      {/* Interactive answer check */}
      <div className="space-y-3 p-4">
        <p className="text-xs font-medium text-muted-foreground">
          คลิกเลือกคำตอบเพื่อดูการแสดงผลสมการและเฉลยทันที:
        </p>

        <div className="grid grid-cols-3 gap-2">
          {current.choices.map((choice) => {
            const isSelected = picked === choice.id;
            const showRight = Boolean(picked) && choice.id === current.correctId;
            const showWrong = isSelected && !isCorrect;

            return (
              <button
                key={choice.id}
                type="button"
                onClick={() =>
                  setSelectedByTopic((prev) => ({
                    ...prev,
                    [current.id]: choice.id,
                  }))
                }
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-sm font-medium transition-all duration-150 active:scale-[0.98]",
                  showRight
                    ? "border-emerald-500 bg-emerald-50/80 text-emerald-900"
                    : showWrong
                      ? "border-destructive/70 bg-destructive/5 text-destructive"
                      : "border-border bg-card hover:border-primary/50 hover:bg-accent/40"
                )}
              >
                <MathContent content={choice.latex} />
                {showRight ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : showWrong ? (
                  <XCircle className="h-3.5 w-3.5 shrink-0 text-destructive" />
                ) : null}
              </button>
            );
          })}
        </div>

        {picked ? (
          <div className="rounded-lg border border-primary/20 bg-accent/55 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
            <p className="mb-1 flex items-center gap-1 font-semibold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              {isCorrect ? "ถูกต้อง! แนวคิด:" : "แนวคิดเฉลย:"}
            </p>
            <MathContent content={current.solutionLatex} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
