"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Flag,
  GraduationCap,
  History,
  Loader2,
  Play,
  RotateCcw,
  Send,
  XCircle,
} from "lucide-react";
import {
  startPracticeSessionAction,
  submitPracticeSessionAction,
  type PracticeGradedDetail,
  type PracticeQuestionItem,
  type PracticeTopicSummary,
} from "@/app/actions/practice";
import { MathContent } from "@/components/math/math-content";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const DISPLAY_LABELS = ["ก", "ข", "ค", "ง"] as const;
const CHOICE_LABELS: Record<string, string> = {
  a: "ก",
  b: "ข",
  c: "ค",
  d: "ง",
};

export interface PracticeTopicOption {
  id: string;
  title: string;
  chapterOrder: number;
  track: "core" | "additional";
  availableCount: number;
}

export interface PracticeHistoryRow {
  id: string;
  questionCount: number;
  score: number;
  maxScore: number;
  timeSpentSeconds: number;
  createdAt: string;
}

interface PracticeCenterProps {
  topics: PracticeTopicOption[];
  history: PracticeHistoryRow[];
}

function formatSeconds(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const rem = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
      2,
      "0"
    )}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function formatThaiDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return (
    new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date) + " น."
  );
}

export function PracticeCenter({
  topics,
  history: initialHistory,
}: PracticeCenterProps) {
  const topicsWithQuestions = useMemo(
    () => topics.filter((t) => t.availableCount > 0),
    [topics]
  );

  // Setup state
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>(() =>
    topicsWithQuestions.map((t) => t.id)
  );
  const [difficulty, setDifficulty] = useState<"all" | "easy" | "medium" | "hard">(
    "all"
  );
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [timerMode, setTimerMode] = useState<"alevel" | "custom" | "none">(
    "alevel"
  );
  const [customMinutes, setCustomMinutes] = useState<string>("30");

  // Stage state
  const [stage, setStage] = useState<"setup" | "running" | "result">("setup");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Runner state
  const [questions, setQuestions] = useState<PracticeQuestionItem[]>([]);
  const [answers, setAnswers] = useState<
    Record<string, { choiceId?: string; textLatex?: string }>
  >({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [durationMinutes, setDurationMinutes] = useState<number | null>(null);
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const startedAtMsRef = useRef<number>(Date.now());
  const autoSubmittedRef = useRef(false);

  // Result state
  const [resultData, setResultData] = useState<{
    score: number;
    maxScore: number;
    timeSpentSeconds: number;
    topicBreakdown: PracticeTopicSummary[];
    details: PracticeGradedDetail[];
  } | null>(null);
  const [history, setHistory] = useState<PracticeHistoryRow[]>(initialHistory);

  const maxAvailableInSelected = useMemo(
    () =>
      topicsWithQuestions
        .filter((t) => selectedTopicIds.includes(t.id))
        .reduce((sum, t) => sum + t.availableCount, 0),
    [topicsWithQuestions, selectedTopicIds]
  );

  function toggleTopic(id: string) {
    setSelectedTopicIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleStart() {
    setError(null);
    if (selectedTopicIds.length === 0) {
      setError("กรุณาเลือกอย่างน้อย 1 บทเรียนที่ต้องการซ้อม");
      return;
    }

    const effectiveCount = Math.min(questionCount, Math.max(1, maxAvailableInSelected));
    setIsLoading(true);
    const res = await startPracticeSessionAction({
      topicIds: selectedTopicIds,
      difficulty,
      questionCount: effectiveCount,
    });
    setIsLoading(false);

    if (res.error || !res.questions || res.questions.length === 0) {
      setError(res.error ?? "ไม่พบข้อสอบที่ตรงกับเงื่อนไข");
      return;
    }

    const actualCount = res.questions.length;
    let mins: number | null = null;
    if (timerMode === "alevel") {
      mins = actualCount * 3; // A-Level pace: ~3 minutes per question
    } else if (timerMode === "custom") {
      const parsedMin = Number(customMinutes);
      mins = Number.isFinite(parsedMin) && parsedMin > 0 ? Math.round(parsedMin) : 30;
    }

    setQuestions(res.questions);
    setAnswers({});
    setFlaggedIds({});
    setDurationMinutes(mins);
    setRemainingSec(mins !== null ? mins * 60 : null);
    startedAtMsRef.current = Date.now();
    autoSubmittedRef.current = false;
    setResultData(null);
    setStage("running");
  }

  const handleSubmitPractice = useCallback(async () => {
    if (isLoading || questions.length === 0) return;
    setError(null);
    setIsLoading(true);

    const timeSpentSeconds = Math.max(
      1,
      Math.round((Date.now() - startedAtMsRef.current) / 1000)
    );

    const res = await submitPracticeSessionAction({
      topicIds: selectedTopicIds,
      durationMinutes,
      timeSpentSeconds,
      answers: questions.map((q) => ({
        questionId: q.questionId,
        choiceId: answers[q.questionId]?.choiceId,
        textLatex: answers[q.questionId]?.textLatex,
      })),
    });

    setIsLoading(false);

    if (res.error || !res.details) {
      setError(res.error ?? "ไม่สามารถตรวจคำตอบซ้อมสอบได้");
      return;
    }

    setResultData({
      score: res.score ?? 0,
      maxScore: res.maxScore ?? questions.length,
      timeSpentSeconds: res.timeSpentSeconds ?? timeSpentSeconds,
      topicBreakdown: res.topicBreakdown ?? [],
      details: res.details,
    });

    if (res.sessionId) {
      setHistory((prev) => [
        {
          id: res.sessionId!,
          questionCount: res.details!.length,
          score: res.score ?? 0,
          maxScore: res.maxScore ?? questions.length,
          timeSpentSeconds: res.timeSpentSeconds ?? timeSpentSeconds,
          createdAt: new Date().toISOString(),
        },
        ...prev.slice(0, 9),
      ]);
    }

    setStage("result");
  }, [isLoading, questions, selectedTopicIds, durationMinutes, answers]);

  // Countdown timer during practice
  useEffect(() => {
    if (stage !== "running" || remainingSec === null) return;

    if (remainingSec <= 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void handleSubmitPractice();
      return;
    }

    const timer = window.setInterval(() => {
      setRemainingSec((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [stage, remainingSec, handleSubmitPractice]);

  if (stage === "running") {
    const answeredCount = questions.filter((q) => {
      const a = answers[q.questionId];
      return q.type === "mcq" ? Boolean(a?.choiceId) : Boolean(a?.textLatex?.trim());
    }).length;
    const progressPct =
      questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

    return (
      <div className="space-y-6">
        <div className="sticky top-16 z-20 rounded-xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur-md">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                กำลังซ้อมสอบ A-Level คณิตศาสตร์ ม.6
              </h2>
              <p className="text-xs tabular-nums text-muted-foreground">
                ตอบแล้ว {answeredCount} / {questions.length} ข้อ ({progressPct}%)
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {remainingSec !== null ? (
                <Badge
                  variant={remainingSec <= 60 ? "destructive" : "secondary"}
                  className="gap-1.5 px-3 py-1.5 font-mono text-sm tabular-nums"
                >
                  <Clock className="h-4 w-4" />
                  {formatSeconds(remainingSec)}
                </Badge>
              ) : (
                <Badge variant="outline">ไม่จับเวลา</Badge>
              )}

              <Button
                type="button"
                disabled={isLoading}
                onClick={() => void handleSubmitPractice()}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                ส่งคำตอบและตรวจทันที
              </Button>
            </div>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full rounded-full bg-primary transition-[width] duration-300"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {questions.map((q, idx) => {
              const a = answers[q.questionId];
              const isAns =
                q.type === "mcq"
                  ? Boolean(a?.choiceId)
                  : Boolean(a?.textLatex?.trim());
              const isFlagged = Boolean(flaggedIds[q.questionId]);
              return (
                <a
                  key={q.questionId}
                  href={`#practice-q-${idx + 1}`}
                  className={cn(
                    "inline-flex h-7 w-7 items-center justify-center rounded-md border text-xs font-medium tabular-nums transition-colors",
                    isAns
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-secondary",
                    isFlagged && "ring-2 ring-amber-400 ring-offset-1"
                  )}
                >
                  {idx + 1}
                </a>
              );
            })}
          </div>
        </div>

        {error ? (
          <Alert variant="destructive">
            <p>{error}</p>
          </Alert>
        ) : null}

        <div className="space-y-5">
          {questions.map((q, idx) => {
            const cur = answers[q.questionId];
            return (
              <Card key={q.questionId} id={`practice-q-${idx + 1}`}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">ข้อที่ {idx + 1}</CardTitle>
                      <Badge variant="outline" className="text-[11px]">
                        บทที่ {q.chapterOrder}: {q.topicTitle}
                      </Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setFlaggedIds((prev) => ({
                          ...prev,
                          [q.questionId]: !prev[q.questionId],
                        }))
                      }
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                        flaggedIds[q.questionId]
                          ? "border-amber-300 bg-amber-50 text-amber-800"
                          : "border-transparent text-muted-foreground hover:bg-secondary"
                      )}
                    >
                      <Flag className="h-3.5 w-3.5" />
                      {flaggedIds[q.questionId] ? "ปักธงแล้ว" : "ปักธงทบทวน"}
                    </button>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="text-base">
                    <MathContent content={q.promptLatex} />
                  </div>

                  {q.type === "mcq" ? (
                    <div className="space-y-2.5">
                      {q.choices.map((choice, cIdx) => {
                        const selected = cur?.choiceId === choice.id;
                        return (
                          <label
                            key={choice.id}
                            className={cn(
                              "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                              selected
                                ? "border-primary bg-primary/5"
                                : "hover:bg-secondary/50"
                            )}
                          >
                            <input
                              type="radio"
                              name={`pq-${q.questionId}`}
                              value={choice.id}
                              checked={selected}
                              onChange={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [q.questionId]: { choiceId: choice.id },
                                }))
                              }
                              className="mt-1 h-4 w-4 accent-primary"
                            />
                            <div className="flex flex-1 items-baseline gap-2">
                              <span className="font-semibold">
                                {DISPLAY_LABELS[cIdx] ?? CHOICE_LABELS[choice.id] ?? choice.id}.
                              </span>
                              <div className="flex-1">
                                <MathContent content={choice.latex} />
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <Input
                      value={cur?.textLatex ?? ""}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.questionId]: { textLatex: e.target.value },
                        }))
                      }
                      placeholder="พิมพ์คำตอบ เช่น 12, -3/4, 0.75"
                    />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  if (stage === "result" && resultData) {
    const pct =
      resultData.maxScore > 0
        ? Math.round((resultData.score / resultData.maxScore) * 100)
        : 0;

    return (
      <div className="space-y-6">
        <Card className="border-primary/30 bg-accent/40">
          <CardContent className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                ผลการซ้อมสอบ A-Level รอบนี้ (ไม่นับรวมในคะแนน ปพ.5)
              </p>
              <p className="text-3xl font-bold tabular-nums text-primary">
                {resultData.score} / {resultData.maxScore} คะแนน ({pct}%)
              </p>
              <p className="text-xs tabular-nums text-muted-foreground">
                ใช้เวลาทำทั้งหมด {formatSeconds(resultData.timeSpentSeconds)} นาที
              </p>
            </div>
            <Button type="button" onClick={() => setStage("setup")}>
              <RotateCcw className="h-4 w-4" />
              ซ้อมรอบใหม่
            </Button>
          </CardContent>
        </Card>

        {resultData.topicBreakdown.length > 0 ? (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                ความแม่นยำแยกตามบทเรียนในรอบนี้
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {resultData.topicBreakdown.map((t) => (
                <div
                  key={t.topicId}
                  className="flex items-center justify-between rounded-lg border bg-secondary/40 px-3.5 py-2.5 text-sm"
                >
                  <span className="truncate font-medium">
                    บทที่ {t.chapterOrder}: {t.topicTitle}
                  </span>
                  <Badge
                    variant={t.accuracyPct >= 60 ? "success" : "destructive"}
                    className="shrink-0 tabular-nums"
                  >
                    {t.correct}/{t.total} ({t.accuracyPct}%)
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        <div className="space-y-4">
          {resultData.details.map((item, idx) => (
            <Card key={item.questionId}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <span>ข้อที่ {idx + 1}</span>
                    {item.isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <XCircle className="h-5 w-5 text-destructive" />
                    )}
                  </CardTitle>
                  <Badge variant={item.isCorrect ? "success" : "destructive"}>
                    {item.isCorrect ? "ถูกต้อง" : "ตอบผิด"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <MathContent content={item.promptLatex} />

                {item.type === "mcq" ? (
                  <div className="space-y-2">
                    {item.choices.map((c) => {
                      const isRight = c.id === item.correctChoiceId;
                      const isMine = c.id === item.studentChoiceId;
                      return (
                        <div
                          key={c.id}
                          className={cn(
                            "flex items-start gap-2 rounded-lg border p-2.5 text-sm",
                            isRight
                              ? "border-emerald-500 bg-emerald-50/70"
                              : isMine
                                ? "border-destructive bg-destructive/5"
                                : "bg-card"
                          )}
                        >
                          <span className="font-semibold">
                            {CHOICE_LABELS[c.id] ?? c.id}.
                          </span>
                          <div className="flex-1">
                            <MathContent content={c.latex} />
                          </div>
                          {isRight ? (
                            <Badge variant="success">เฉลย</Badge>
                          ) : null}
                          {isMine && !isRight ? (
                            <Badge variant="destructive">คำตอบของคุณ</Badge>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid gap-3 rounded-lg border bg-secondary/40 p-3 text-sm sm:grid-cols-2">
                    <div>
                      <p className="text-xs text-muted-foreground">คำตอบของคุณ</p>
                      <p className="font-medium">
                        {item.studentText?.trim() || "(ไม่ได้ตอบ)"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">เฉลย</p>
                      <p className="font-medium text-emerald-700">
                        {item.acceptedAnswers?.join(" หรือ ") ?? "-"}
                      </p>
                    </div>
                  </div>
                )}

                {item.solutionLatex ? (
                  <div className="rounded-lg border border-primary/20 bg-accent/50 p-4">
                    <p className="mb-1.5 text-xs font-semibold text-primary">
                      เฉลยวิธีทำละเอียด:
                    </p>
                    <MathContent content={item.solutionLatex} />
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // Setup + Recent Practice History View
  return (
    <div className="space-y-6">
      {error ? (
        <Alert variant="destructive">
          <p>{error}</p>
        </Alert>
      ) : null}

      {topicsWithQuestions.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="flex flex-col items-center gap-3 pt-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div className="max-w-md space-y-1">
              <p className="text-base font-semibold text-foreground">
                ยังไม่มีคลังข้อสอบที่เปิดให้ซ้อมสอบ A-Level ในขณะนี้
              </p>
              <p className="text-sm text-muted-foreground">
                เมื่อครูผู้สอนเปิดอนุญาตข้อสอบในคลังสำหรับโหมดซ้อมสอบ A-Level แล้ว
                คุณจะสามารถเลือกบทเรียนและจับเวลาฝึกทำได้ที่นี่ทันที
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <GraduationCap className="h-5 w-5 text-primary" />
              <span>ตั้งค่ารอบซ้อมสอบ A-Level</span>
            </CardTitle>
            <CardDescription>
              เลือกบทเรียน ระดับความยาก จำนวนข้อ และเวลาฝึกทำ (ไม่ส่งผลต่อคะแนนเก็บ ปพ.5)
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Label>เลือกบทเรียนที่ต้องการซ้อม</Label>
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedTopicIds(topicsWithQuestions.map((t) => t.id))
                    }
                    className="cursor-pointer font-medium text-primary hover:underline"
                  >
                    เลือกทั้งหมด
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTopicIds([])}
                    className="cursor-pointer text-muted-foreground hover:underline"
                  >
                    ล้างที่เลือก
                  </button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {topicsWithQuestions.map((topic) => {
                  const checked = selectedTopicIds.includes(topic.id);
                  return (
                    <label
                      key={topic.id}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 rounded-lg border p-3 text-sm transition-colors",
                        checked
                          ? "border-primary bg-primary/5"
                          : "hover:bg-secondary/50"
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTopic(topic.id)}
                          className="h-4 w-4 accent-primary"
                        />
                        <span className="truncate font-medium">
                          บทที่ {topic.chapterOrder}: {topic.title}
                        </span>
                      </span>
                      <Badge variant="outline" className="shrink-0 tabular-nums">
                        {topic.availableCount} ข้อ
                      </Badge>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="practice-difficulty">ระดับความยาก</Label>
                <select
                  id="practice-difficulty"
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(
                      e.target.value as "all" | "easy" | "medium" | "hard"
                    )
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="all">ทุกระดับความยาก</option>
                  <option value="easy">ง่าย (ระดับ 1–2)</option>
                  <option value="medium">ปานกลาง (ระดับ 3)</option>
                  <option value="hard">ยาก / ท้าทาย (ระดับ 4–5)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="practice-count">
                  จำนวนข้อ (มีให้สุ่ม {maxAvailableInSelected} ข้อ)
                </Label>
                <select
                  id="practice-count"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  {[5, 10, 15, 20, 30].map((n) => (
                    <option key={n} value={n}>
                      {n} ข้อ
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="practice-timer">โหมดจับเวลา</Label>
                <select
                  id="practice-timer"
                  value={timerMode}
                  onChange={(e) =>
                    setTimerMode(e.target.value as "alevel" | "custom" | "none")
                  }
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="alevel">มาตรฐาน A-Level (ข้อละ 3 นาที)</option>
                  <option value="custom">กำหนดเวลาเอง (นาที)</option>
                  <option value="none">ไม่จับเวลา</option>
                </select>
              </div>
            </div>

            {timerMode === "custom" ? (
              <div className="max-w-xs space-y-1.5">
                <Label htmlFor="custom-minutes">จำนวนเวลาที่ต้องการ (นาที)</Label>
                <Input
                  id="custom-minutes"
                  type="number"
                  min={1}
                  max={180}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                />
              </div>
            ) : null}

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                size="lg"
                disabled={isLoading || maxAvailableInSelected === 0}
                onClick={() => void handleStart()}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                เริ่มซ้อมสอบ A-Level
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Practice History Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-primary" />
            <span>ประวัติการซ้อมล่าสุด ({history.length} รอบ)</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              ยังไม่มีประวัติการซ้อมสอบ
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>วันเวลาที่ซ้อม</TableHead>
                  <TableHead className="text-right">จำนวนข้อ</TableHead>
                  <TableHead className="text-right">คะแนนที่ได้</TableHead>
                  <TableHead className="text-right">ความแม่นยำ</TableHead>
                  <TableHead className="text-right">เวลาที่ใช้</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((row) => {
                  const pct =
                    row.maxScore > 0
                      ? Math.round((row.score / row.maxScore) * 100)
                      : 0;
                  return (
                    <TableRow key={row.id}>
                      <TableCell className="text-xs tabular-nums">
                        {formatThaiDateTime(row.createdAt)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {row.questionCount} ข้อ
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {row.score} / {row.maxScore}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={pct >= 60 ? "success" : "destructive"}
                          className="tabular-nums"
                        >
                          {pct}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums text-muted-foreground">
                        {formatSeconds(row.timeSpentSeconds)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
