"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ListOrdered,
} from "lucide-react";
import { MathContent } from "@/components/math/math-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const CHOICE_LABELS: Record<string, string> = {
  a: "ก",
  b: "ข",
  c: "ค",
  d: "ง",
};

const TYPE_LABELS: Record<string, string> = {
  mcq: "ปรนัย",
  short: "เติมคำตอบ",
  subjective: "อัตนัย",
};

export interface DistractorStat {
  choiceId: string;
  latex: string;
  count: number;
  percent: number;
  isCorrect: boolean;
}

export interface ItemAnalysisEntry {
  questionId: string;
  orderIndex: number;
  type: "mcq" | "short" | "subjective";
  promptLatex: string;
  maxScore: number;
  gradedCount: number;
  accuracyPct: number | null; // % correct for mcq/short, or % avg score for subjective
  avgEarnedScore: number | null;
  distractors: DistractorStat[];
  unansweredCount: number;
}

interface ItemAnalysisPanelProps {
  completedSubmissionCount: number;
  avgScore: number | null;
  highestScore: number | null;
  lowestScore: number | null;
  defaultMaxScore: number;
  items: ItemAnalysisEntry[];
}

function getMasteryTone(pct: number | null) {
  if (pct === null) {
    return {
      bar: "bg-muted-foreground/30",
      text: "text-muted-foreground",
      badge: "border-border bg-secondary text-muted-foreground",
      label: "รอผลตรวจ",
    };
  }
  if (pct < 50) {
    return {
      bar: "bg-rose-600",
      text: "text-rose-700",
      badge: "border-rose-200 bg-rose-50 text-rose-800",
      label: "ควรเสริมด่วน",
    };
  }
  if (pct < 80) {
    return {
      bar: "bg-amber-500",
      text: "text-amber-700",
      badge: "border-amber-200 bg-amber-50 text-amber-800",
      label: "ปานกลาง",
    };
  }
  return {
    bar: "bg-emerald-600",
    text: "text-emerald-700",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
    label: "เข้าใจดี",
  };
}

export function ItemAnalysisPanel({
  completedSubmissionCount,
  avgScore,
  highestScore,
  lowestScore,
  defaultMaxScore,
  items,
}: ItemAnalysisPanelProps) {
  const [sortBy, setSortBy] = useState<"order" | "hardest">("order");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const hardestItem = useMemo(() => {
    const scored = items.filter((item) => item.accuracyPct !== null);
    if (scored.length === 0) return null;
    return scored.reduce((min, cur) =>
      (cur.accuracyPct ?? 101) < (min.accuracyPct ?? 101) ? cur : min
    );
  }, [items]);

  const sortedItems = useMemo(() => {
    const copy = [...items];
    if (sortBy === "hardest") {
      copy.sort((a, b) => {
        const aVal = a.accuracyPct ?? 999;
        const bVal = b.accuracyPct ?? 999;
        if (aVal !== bVal) return aVal - bVal;
        return a.orderIndex - b.orderIndex;
      });
    } else {
      copy.sort((a, b) => a.orderIndex - b.orderIndex);
    }
    return copy;
  }, [items, sortBy]);

  function toggleExpand(questionId: string) {
    setExpandedIds((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-primary" />
            <span>วิเคราะห์รายข้อ (Item &amp; Distractor Analysis)</span>
          </CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            คำนวณจากนักเรียนที่ส่งคำตอบแล้ว {completedSubmissionCount} คน
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={sortBy === "order" ? "default" : "outline"}
            onClick={() => setSortBy("order")}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            เรียงตามลำดับข้อ
          </Button>
          <Button
            type="button"
            size="sm"
            variant={sortBy === "hardest" ? "default" : "outline"}
            onClick={() => setSortBy("hardest")}
          >
            <ArrowDownWideNarrow className="h-3.5 w-3.5" />
            ข้อที่ผิดมากที่สุดก่อน
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {completedSubmissionCount === 0 || items.length === 0 ? (
          <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
            ยังไม่มีข้อมูลการส่งคำตอบสำหรับวิเคราะห์รายข้อ
          </div>
        ) : (
          <>
            {/* Summary KPI Strip */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border bg-secondary/40 p-3.5">
                <p className="text-xs text-muted-foreground">คะแนนเฉลี่ยของชุดสอบ</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                  {avgScore !== null ? avgScore.toFixed(2) : "-"}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    / {defaultMaxScore}
                  </span>
                </p>
              </div>

              <div className="rounded-lg border bg-secondary/40 p-3.5">
                <p className="text-xs text-muted-foreground">คะแนนสูงสุด – ต่ำสุด</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                  {highestScore !== null && lowestScore !== null
                    ? `${highestScore} – ${lowestScore}`
                    : "-"}
                </p>
              </div>

              <div className="rounded-lg border border-rose-200/80 bg-rose-50/50 p-3.5">
                <p className="flex items-center gap-1 text-xs font-medium text-rose-800">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  ข้อที่ผิดมากที่สุด
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-rose-900">
                  {hardestItem
                    ? `ข้อที่ ${hardestItem.orderIndex + 1} (${hardestItem.accuracyPct}%)`
                    : "-"}
                </p>
              </div>
            </div>

            {/* Per-item analysis list */}
            <div className="space-y-3">
              {sortedItems.map((item) => {
                const tone = getMasteryTone(item.accuracyPct);
                const isExpanded = Boolean(expandedIds[item.questionId]);

                return (
                  <div
                    key={item.questionId}
                    className="rounded-xl border border-border bg-card p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold tabular-nums text-foreground">
                            ข้อที่ {item.orderIndex + 1}
                          </span>
                          <Badge variant="outline" className="text-[11px]">
                            {TYPE_LABELS[item.type] ?? item.type}
                          </Badge>
                          <Badge variant="outline" className="text-[11px] tabular-nums">
                            {item.maxScore} คะแนน
                          </Badge>
                          <Badge
                            variant="outline"
                            className={cn("text-[11px] tabular-nums", tone.badge)}
                          >
                            {item.accuracyPct !== null
                              ? `${item.type === "subjective" ? "เฉลี่ย" : "ตอบถูก"} ${item.accuracyPct}%`
                              : tone.label}
                          </Badge>
                        </div>

                        <div
                          className={cn(
                            "rounded-lg border border-border/70 bg-white px-3 py-2 text-sm",
                            !isExpanded && "max-h-20 overflow-hidden"
                          )}
                        >
                          <MathContent content={item.promptLatex} />
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleExpand(item.questionId)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp className="h-3.5 w-3.5" />
                              ย่อโจทย์
                            </>
                          ) : (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              ดูโจทย์เต็ม
                            </>
                          )}
                        </button>
                      </div>

                      {/* Right mastery meter */}
                      <div className="w-full shrink-0 space-y-1.5 sm:w-44">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className="text-muted-foreground">
                            {item.type === "subjective"
                              ? "คะแนนเฉลี่ย"
                              : "อัตราตอบถูก"}
                          </span>
                          <span className={cn("font-bold", tone.text)}>
                            {item.accuracyPct !== null
                              ? `${item.accuracyPct}%`
                              : "-"}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            style={{
                              width: `${item.accuracyPct ?? 0}%`,
                            }}
                            className={cn(
                              "h-full rounded-full transition-[width] duration-300",
                              tone.bar
                            )}
                          />
                        </div>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          {item.type === "subjective"
                            ? item.gradedCount > 0 && item.avgEarnedScore !== null
                              ? `เฉลี่ย ${item.avgEarnedScore.toFixed(2)} / ${item.maxScore} (ตรวจแล้ว ${item.gradedCount} คน)`
                              : "ยังไม่มีคะแนนตรวจอัตนัย"
                            : `ตรวจแล้ว ${item.gradedCount} คน`}
                        </p>
                      </div>
                    </div>

                    {/* MCQ Distractor Breakdown */}
                    {item.type === "mcq" && item.distractors.length > 0 ? (
                      <div className="mt-3.5 space-y-2 border-t border-border/70 pt-3">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span className="font-medium">
                            สัดส่วนการเลือกตัวเลือก (Distractor Breakdown)
                          </span>
                          {item.unansweredCount > 0 ? (
                            <span className="tabular-nums">
                              ไม่ตอบ {item.unansweredCount} คน
                            </span>
                          ) : null}
                        </div>

                        <div className="grid gap-2 sm:grid-cols-2">
                          {item.distractors.map((d) => (
                            <div
                              key={d.choiceId}
                              className={cn(
                                "rounded-lg border px-3 py-2 text-xs",
                                d.isCorrect
                                  ? "border-emerald-300 bg-emerald-50/70"
                                  : "border-border/70 bg-secondary/35"
                              )}
                            >
                              <div className="mb-1 flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-baseline gap-1.5">
                                  <span className="font-bold">
                                    {CHOICE_LABELS[d.choiceId] ?? d.choiceId}.
                                  </span>
                                  <div className="truncate">
                                    <MathContent content={d.latex} />
                                  </div>
                                  {d.isCorrect ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                  ) : null}
                                </div>
                                <span className="shrink-0 font-semibold tabular-nums">
                                  {d.count} คน ({d.percent}%)
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                                <div
                                  style={{ width: `${d.percent}%` }}
                                  className={cn(
                                    "h-full rounded-full",
                                    d.isCorrect
                                      ? "bg-emerald-600"
                                      : "bg-slate-400"
                                  )}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
