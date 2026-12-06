"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Flag,
  ImagePlus,
  Loader2,
  Send,
  Trash2,
  X,
} from "lucide-react";
import {
  recordTabSwitchAction,
  saveDraftAnswersAction,
  submitAssessmentAction,
} from "@/app/actions/assessment";
import { MathContent } from "@/components/math/math-content";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { seededShuffle } from "@/lib/exam/seeded-shuffle";
import { compressImageFile } from "@/lib/image/compress";
import { cn } from "@/lib/utils";

const CHOICE_LABELS: Record<string, string> = {
  a: "ก",
  b: "ข",
  c: "ค",
  d: "ง",
};

const DISPLAY_CHOICE_LABELS = ["ก", "ข", "ค", "ง"] as const;

export interface ExamQuestionItem {
  questionId: string;
  type: "mcq" | "short" | "subjective";
  promptLatex: string;
  choices: Array<{ id: string; latex: string }>;
  maxScore: number;
}

export interface UploadedImageState {
  answerId: string;
  imageKeys: string[];
}

interface ExamRunnerProps {
  assessmentId: string;
  submissionId: string;
  studentId: string;
  title: string;
  description: string | null;
  timeLimitMin: number | null;
  startedAt: string;
  closeAt: string | null;
  questions: ExamQuestionItem[];
  initialUploadedImages?: Record<string, UploadedImageState>;
  initialDraftAnswers?: DraftMap;
  shuffleQuestions?: boolean;
  shuffleChoices?: boolean;
  trackTabSwitches?: boolean;
  initialTabSwitchCount?: number;
}

type DraftMap = Record<string, { choiceId?: string; textLatex?: string }>;

function formatThaiClock(date: Date): string {
  return new Intl.DateTimeFormat("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function formatSeconds(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
      2,
      "0"
    )}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ExamRunner({
  assessmentId,
  submissionId,
  studentId,
  title,
  description,
  timeLimitMin,
  startedAt,
  closeAt,
  questions,
  initialUploadedImages = {},
  initialDraftAnswers,
  shuffleQuestions = false,
  shuffleChoices = false,
  trackTabSwitches = false,
  initialTabSwitchCount = 0,
}: ExamRunnerProps) {
  const router = useRouter();
  const draftKey = `exam_draft:${assessmentId}:${studentId}`;

  // Deterministic seeded shuffle: stable across page refreshes for each student
  const displayedQuestions = useMemo(() => {
    const orderedQuestions = shuffleQuestions
      ? seededShuffle(questions, `${assessmentId}:${studentId}:questions`)
      : questions;

    if (!shuffleChoices) {
      return orderedQuestions;
    }

    return orderedQuestions.map((q) => {
      if (q.type !== "mcq" || q.choices.length <= 1) return q;
      return {
        ...q,
        choices: seededShuffle(
          q.choices,
          `${assessmentId}:${studentId}:choices:${q.questionId}`
        ),
      };
    });
  }, [questions, shuffleQuestions, shuffleChoices, assessmentId, studentId]);

  const [answers, setAnswers] = useState<DraftMap>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [uploadedImages, setUploadedImages] = useState<
    Record<string, UploadedImageState>
  >(initialUploadedImages);
  const [uploadingQuestionId, setUploadingQuestionId] = useState<string | null>(null);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const [hydrated, setHydrated] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeUpNotice, setTimeUpNotice] = useState(false);

  // Auto-save sync status
  const [syncStatus, setSyncStatus] = useState<
    "idle" | "saving" | "saved" | "offline"
  >("idle");
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  // Tab-switch anti-cheat state
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(
    initialTabSwitchCount
  );
  const [tabSwitchNotice, setTabSwitchNotice] = useState<string | null>(null);
  const isPickingFileRef = useRef(false);
  const filePickerCooldownUntilRef = useRef(0);
  const lastTabSwitchAtRef = useRef(0);
  const isSubmittingRef = useRef(false);
  isSubmittingRef.current = isSubmitting;

  const autoSubmitTriggeredRef = useRef(false);
  const hasUserEditedRef = useRef(false);
  const answersRef = useRef<DraftMap>({});
  answersRef.current = answers;

  // Load saved draft from localStorage on mount (fallback to server draft_answers)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw) as DraftMap;
        if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
          setAnswers(parsed);
          return;
        }
      }
      if (initialDraftAnswers && Object.keys(initialDraftAnswers).length > 0) {
        setAnswers(initialDraftAnswers);
      }
    } catch {
      if (initialDraftAnswers && Object.keys(initialDraftAnswers).length > 0) {
        setAnswers(initialDraftAnswers);
      }
    } finally {
      setHydrated(true);
    }
  }, [draftKey, initialDraftAnswers]);

  // Immediate localStorage save + debounced (2.5s) Supabase draft_answers sync
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(draftKey, JSON.stringify(answers));
    } catch {
      // Ignore storage quota errors
    }

    if (!hasUserEditedRef.current || isSubmittingRef.current) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSyncStatus("offline");
      return;
    }

    setSyncStatus("saving");
    const timer = window.setTimeout(async () => {
      if (isSubmittingRef.current) return;
      try {
        const result = await saveDraftAnswersAction({
          assessmentId,
          submissionId,
          draftAnswers: answersRef.current,
        });
        if (result.error) {
          setSyncStatus("offline");
        } else {
          setSyncStatus("saved");
          setLastSavedTime(formatThaiClock(new Date()));
        }
      } catch {
        setSyncStatus("offline");
      }
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [answers, draftKey, hydrated, assessmentId, submissionId]);

  // Tab-switch tracking (only when enabled by teacher; pauses during file/camera picker)
  useEffect(() => {
    if (!trackTabSwitches) return;

    const handleLeave = (reason: "visibility_hidden" | "window_blur") => {
      if (isSubmittingRef.current) return;
      const now = Date.now();
      if (
        isPickingFileRef.current ||
        now < filePickerCooldownUntilRef.current
      ) {
        return;
      }
      // Deduplicate blur + visibilitychange firing together
      if (now - lastTabSwitchAtRef.current < 1500) {
        return;
      }
      lastTabSwitchAtRef.current = now;

      void recordTabSwitchAction({
        assessmentId,
        submissionId,
        reason,
      }).then((res) => {
        if (typeof res.count === "number" && res.count > 0) {
          setTabSwitchCount(res.count);
          setTabSwitchNotice(
            `ระบบบันทึกว่าคุณสลับออกจากหน้าต่างทำข้อสอบ (ครั้งที่ ${res.count}) กรุณาอยู่บนหน้าสอบจนกว่าจะส่งคำตอบ`
          );
        }
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        handleLeave("visibility_hidden");
      }
    };

    const onWindowBlur = () => {
      handleLeave("window_blur");
    };

    const onWindowFocus = () => {
      if (isPickingFileRef.current) {
        isPickingFileRef.current = false;
        filePickerCooldownUntilRef.current = Date.now() + 1500;
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("blur", onWindowBlur);
    window.addEventListener("focus", onWindowFocus);

    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("blur", onWindowBlur);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, [trackTabSwitches, assessmentId, submissionId]);

  // Compute deadline timestamp (earliest of startedAt + timeLimitMin and closeAt)
  const deadlineMs = useMemo(() => {
    const candidates: number[] = [];
    if (timeLimitMin) {
      candidates.push(new Date(startedAt).getTime() + timeLimitMin * 60_000);
    }
    if (closeAt) {
      candidates.push(new Date(closeAt).getTime());
    }
    if (candidates.length === 0) return null;
    return Math.min(...candidates);
  }, [startedAt, timeLimitMin, closeAt]);

  const [remainingSec, setRemainingSec] = useState<number | null>(() => {
    if (!deadlineMs) return null;
    return Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
  });

  const performSubmit = useCallback(
    async (isAuto: boolean) => {
      if (isSubmitting) return;
      setError(null);
      setIsSubmitting(true);

      const currentAnswers = answersRef.current;
      const payload = {
        assessmentId,
        submissionId,
        answers: questions.map((q) => ({
          questionId: q.questionId,
          choiceId: currentAnswers[q.questionId]?.choiceId,
          textLatex: currentAnswers[q.questionId]?.textLatex,
        })),
      };

      const result = await submitAssessmentAction(payload);
      setIsSubmitting(false);

      if (result.error) {
        setError(
          isAuto
            ? `หมดเวลาทำข้อสอบ: ${result.error}`
            : result.error
        );
        return;
      }

      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }

      router.refresh();
    },
    [assessmentId, submissionId, questions, isSubmitting, draftKey, router]
  );

  // Countdown timer & auto-submit when time expires
  useEffect(() => {
    if (!deadlineMs) return;

    const tick = () => {
      const diffSec = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemainingSec(diffSec);

      if (diffSec <= 0 && !autoSubmitTriggeredRef.current) {
        autoSubmitTriggeredRef.current = true;
        setTimeUpNotice(true);
        void performSubmit(true);
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [deadlineMs, performSubmit]);

  function setChoice(questionId: string, choiceId: string) {
    hasUserEditedRef.current = true;
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { choiceId },
    }));
  }

  function setShortText(questionId: string, textLatex: string) {
    hasUserEditedRef.current = true;
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { textLatex },
    }));
  }

  function markFilePickerOpened() {
    isPickingFileRef.current = true;
    filePickerCooldownUntilRef.current = Date.now() + 60_000;
  }

  async function handleImageUpload(questionId: string, fileList: FileList | null) {
    isPickingFileRef.current = false;
    filePickerCooldownUntilRef.current = Date.now() + 1500;
    const file = fileList?.[0];
    if (!file) return;

    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setUploadingQuestionId(questionId);

    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 1600,
        quality: 0.8,
      });

      const formData = new FormData();
      formData.append(
        "file",
        new File([compressed.blob], compressed.fileName, {
          type: compressed.mimeType,
        })
      );
      formData.append("submissionId", submissionId);
      formData.append("questionId", questionId);

      const response = await fetch("/api/uploads/answer-image", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as {
        error?: string;
        answerId?: string;
        imageKeys?: string[];
      };

      if (!response.ok || !data.answerId || !data.imageKeys) {
        throw new Error(data.error ?? "ไม่สามารถอัปโหลดรูปภาพได้");
      }

      setUploadedImages((prev) => ({
        ...prev,
        [questionId]: {
          answerId: data.answerId!,
          imageKeys: data.imageKeys!,
        },
      }));
    } catch (err) {
      setUploadErrors((prev) => ({
        ...prev,
        [questionId]:
          err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ",
      }));
    } finally {
      setUploadingQuestionId(null);
    }
  }

  async function handleImageDelete(questionId: string, fileId: string) {
    setUploadErrors((prev) => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
    setUploadingQuestionId(questionId);

    try {
      const response = await fetch("/api/uploads/answer-image", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId, questionId, fileId }),
      });

      const data = (await response.json()) as {
        error?: string;
        imageKeys?: string[];
      };

      if (!response.ok || !data.imageKeys) {
        throw new Error(data.error ?? "ไม่สามารถลบรูปภาพได้");
      }

      setUploadedImages((prev) => ({
        ...prev,
        [questionId]: {
          answerId: prev[questionId]?.answerId ?? "",
          imageKeys: data.imageKeys!,
        },
      }));
    } catch (err) {
      setUploadErrors((prev) => ({
        ...prev,
        [questionId]:
          err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการลบรูปภาพ",
      }));
    } finally {
      setUploadingQuestionId(null);
    }
  }

  function isQuestionAnswered(q: ExamQuestionItem): boolean {
    const ans = answers[q.questionId];
    if (q.type === "mcq") return Boolean(ans?.choiceId);
    if (q.type === "subjective") {
      return (
        Boolean(ans?.textLatex?.trim()) ||
        (uploadedImages[q.questionId]?.imageKeys.length ?? 0) > 0
      );
    }
    return Boolean(ans?.textLatex?.trim());
  }

  function handleManualSubmit() {
    const answeredCount = questions.filter(isQuestionAnswered).length;

    const confirmMessage =
      answeredCount < questions.length
        ? `คุณตอบไปแล้ว ${answeredCount} จาก ${questions.length} ข้อ ต้องการยืนยันส่งข้อสอบเลยหรือไม่?`
        : "ต้องการยืนยันส่งข้อสอบใช่หรือไม่? เมื่อส่งแล้วจะไม่สามารถแก้ไขคำตอบได้";

    if (!window.confirm(confirmMessage)) {
      return;
    }

    void performSubmit(false);
  }

  function toggleFlag(questionId: string) {
    setFlaggedIds((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  }

  const answeredCount = questions.filter(isQuestionAnswered).length;
  const progressPercent =
    questions.length > 0
      ? Math.round((answeredCount / questions.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="sticky top-16 z-20 rounded-xl border border-border bg-card/95 p-4 shadow-sm backdrop-blur-md">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight sm:text-xl">
              {title}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
              <span>
                ตอบแล้ว {answeredCount} / {displayedQuestions.length} ข้อ ({progressPercent}%)
              </span>
              {syncStatus === "saving" ? (
                <span className="inline-flex items-center gap-1 text-primary">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  กำลังบันทึกอัตโนมัติ...
                </span>
              ) : syncStatus === "saved" && lastSavedTime ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <Cloud className="h-3 w-3" />
                  บันทึกอัตโนมัติแล้ว {lastSavedTime} น.
                </span>
              ) : syncStatus === "offline" ? (
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <CloudOff className="h-3 w-3" />
                  ออฟไลน์ — บันทึกในเครื่องแล้ว
                </span>
              ) : (
                <span>บันทึกร่างในเครื่องอัตโนมัติ</span>
              )}
              {trackTabSwitches && tabSwitchCount > 0 ? (
                <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                  <AlertTriangle className="h-3 w-3" />
                  สลับหน้าจอ {tabSwitchCount} ครั้ง
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {remainingSec !== null ? (
              <Badge
                variant={remainingSec <= 60 ? "destructive" : "secondary"}
                className="gap-1.5 px-3 py-1.5 font-mono text-sm tabular-nums"
              >
                <Clock className="h-4 w-4" />
                {formatSeconds(remainingSec)}
              </Badge>
            ) : null}

            <Button
              type="button"
              onClick={handleManualSubmit}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  กำลังส่ง...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  ยืนยันส่งข้อสอบ
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Completion progress bar */}
        <div
          aria-hidden="true"
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-secondary"
        >
          <div
            style={{ width: `${progressPercent}%` }}
            className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {displayedQuestions.map((q, idx) => {
            const isAnswered = isQuestionAnswered(q);
            const isFlagged = Boolean(flaggedIds[q.questionId]);
            return (
              <a
                key={q.questionId}
                href={`#question-${idx + 1}`}
                title={
                  isFlagged
                    ? `ข้อที่ ${idx + 1} (ปักธงทบทวน)`
                    : `ข้อที่ ${idx + 1}`
                }
                className={cn(
                  "relative inline-flex h-7 w-7 items-center justify-center rounded-md border text-xs font-medium tabular-nums transition-colors",
                  isAnswered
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

      {description ? (
        <Alert>
          <p>{description}</p>
        </Alert>
      ) : null}

      {timeUpNotice ? (
        <Alert variant="destructive">
          <p>หมดเวลาทำข้อสอบแล้ว ระบบกำลังส่งคำตอบของคุณอัตโนมัติ...</p>
        </Alert>
      ) : null}

      {tabSwitchNotice ? (
        <Alert className="flex items-start justify-between gap-3 border-amber-300 bg-amber-50 text-amber-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-sm">{tabSwitchNotice}</p>
          </div>
          <button
            type="button"
            onClick={() => setTabSwitchNotice(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="cursor-pointer rounded p-0.5 text-amber-700 hover:bg-amber-100"
          >
            <X className="h-4 w-4" />
          </button>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <p>{error}</p>
        </Alert>
      ) : null}

      <div className="space-y-5">
        {displayedQuestions.map((q, idx) => {
          const currentAnswer = answers[q.questionId];
          return (
            <Card key={q.questionId} id={`question-${idx + 1}`}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">ข้อที่ {idx + 1}</CardTitle>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleFlag(q.questionId)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
                        flaggedIds[q.questionId]
                          ? "border-amber-300 bg-amber-50 text-amber-800"
                          : "border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      <Flag className="h-3.5 w-3.5" />
                      <span>
                        {flaggedIds[q.questionId] ? "ปักธงแล้ว" : "ปักธงทบทวน"}
                      </span>
                    </button>
                    <Badge variant="outline" className="tabular-nums">
                      {q.maxScore} คะแนน
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-base">
                  <MathContent content={q.promptLatex} />
                </div>

                {q.type === "mcq" ? (
                  <div className="space-y-2.5">
                    {q.choices.map((choice, choiceIdx) => {
                      const selected = currentAnswer?.choiceId === choice.id;
                      const displayLabel =
                        DISPLAY_CHOICE_LABELS[choiceIdx] ??
                        CHOICE_LABELS[choice.id] ??
                        choice.id;
                      return (
                        <label
                          key={choice.id}
                          className={cn(
                            "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors",
                            selected
                              ? "border-primary bg-primary/5"
                              : "hover:bg-muted/50"
                          )}
                        >
                          <input
                            type="radio"
                            name={`q-${q.questionId}`}
                            value={choice.id}
                            checked={selected}
                            onChange={() => setChoice(q.questionId, choice.id)}
                            disabled={isSubmitting}
                            className="mt-1 h-4 w-4 accent-primary"
                          />
                          <div className="flex flex-1 items-baseline gap-2">
                            <span className="font-semibold">
                              {displayLabel}.
                            </span>
                            <div className="flex-1">
                              <MathContent content={choice.latex} />
                            </div>
                          </div>
                          {selected ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                          ) : null}
                        </label>
                      );
                    })}
                  </div>
                ) : q.type === "short" ? (
                  <div className="space-y-2">
                    <Input
                      value={currentAnswer?.textLatex ?? ""}
                      onChange={(e) => setShortText(q.questionId, e.target.value)}
                      placeholder="พิมพ์คำตอบของคุณ เช่น 12, -3/4, 0.75"
                      disabled={isSubmitting}
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-muted-foreground">
                        พิมพ์คำอธิบายหรือขั้นตอนวิธีทำ (ถ้ามี)
                      </label>
                      <textarea
                        value={currentAnswer?.textLatex ?? ""}
                        onChange={(e) => setShortText(q.questionId, e.target.value)}
                        rows={3}
                        placeholder="สรุปคำตอบหรือพิมพ์วิธีทำเพิ่มเติม..."
                        disabled={isSubmitting}
                        className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    </div>

                    <div className="space-y-3 rounded-lg border border-dashed bg-slate-50/70 p-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="flex items-center gap-1.5 text-sm font-medium">
                            <Camera className="h-4 w-4 text-primary" />
                            แนบรูปถ่ายลายมือวิธีทำ (สูงสุด 3 รูป)
                          </p>
                          <p className="text-xs text-muted-foreground">
                            ระบบจะย่อและบีบอัดภาพอัตโนมัติก่อนอัปโหลด (ไม่เกิน 1600px)
                          </p>
                        </div>

                        {(uploadedImages[q.questionId]?.imageKeys.length ?? 0) < 3 ? (
                          <label
                            onClick={markFilePickerOpened}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 py-2 text-xs font-medium shadow-xs hover:bg-muted"
                          >
                            {uploadingQuestionId === q.questionId ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                กำลังบีบอัดและอัปโหลด...
                              </>
                            ) : (
                              <>
                                <ImagePlus className="h-4 w-4" />
                                เลือก / ถ่ายรูปวิธีทำ
                              </>
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              disabled={
                                isSubmitting || uploadingQuestionId === q.questionId
                              }
                              onChange={(e) => {
                                void handleImageUpload(q.questionId, e.target.files);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        ) : null}
                      </div>

                      {uploadErrors[q.questionId] ? (
                        <Alert variant="destructive">
                          <p>{uploadErrors[q.questionId]}</p>
                        </Alert>
                      ) : null}

                      {(uploadedImages[q.questionId]?.imageKeys.length ?? 0) > 0 ? (
                        <div className="grid gap-3 sm:grid-cols-3">
                          {uploadedImages[q.questionId]!.imageKeys.map(
                            (fileId, imgIdx) => (
                              <div
                                key={fileId}
                                className="group relative overflow-hidden rounded-lg border bg-background"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={`/api/uploads/answer-image/${uploadedImages[q.questionId]!.answerId}?fileId=${encodeURIComponent(fileId)}`}
                                  alt={`รูปวิธีทำข้อที่ ${idx + 1} แผ่นที่ ${imgIdx + 1}`}
                                  className="h-40 w-full object-cover"
                                />
                                <div className="flex items-center justify-between border-t px-2.5 py-1.5 text-xs">
                                  <span className="text-muted-foreground">
                                    แผ่นที่ {imgIdx + 1}
                                  </span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-destructive hover:text-destructive"
                                    disabled={
                                      isSubmitting ||
                                      uploadingQuestionId === q.questionId
                                    }
                                    onClick={() =>
                                      void handleImageDelete(q.questionId, fileId)
                                    }
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    ลบ
                                  </Button>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          ยังไม่มีรูปถ่ายวิธีทำที่แนบไว้
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex justify-end pb-8">
        <Button
          type="button"
          size="lg"
          onClick={handleManualSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              กำลังส่งข้อสอบ...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              ยืนยันส่งข้อสอบ
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
