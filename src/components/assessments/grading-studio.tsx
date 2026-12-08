"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Loader2,
  Save,
  Sparkles,
  Square,
  Undo2,
} from "lucide-react";
import {
  aiGradeSubmissionAnswerAction,
  gradeSubmissionAnswerAction,
  saveAnswerAnnotationAction,
} from "@/app/actions/grading";
import { AnnotatedImageEditor } from "@/components/assessments/annotated-image";
import {
  TabSwitchBadge,
  type TabSwitchLogEntry,
} from "@/components/assessments/tab-switch-badge";
import { MathContent } from "@/components/math/math-content";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AiGradingDraft } from "@/lib/ai/subjective-grader";
import type {
  AnnotationStroke,
  AnswerAnnotationsMap,
} from "@/lib/annotations/types";
import { cn } from "@/lib/utils";

export interface GradingRubricItem {
  id: string;
  criterion: string;
  maxPoints: number;
}

export interface GradingQuestionInfo {
  questionId: string;
  orderIndex: number;
  promptLatex: string;
  maxScore: number;
  rubricItems: GradingRubricItem[];
  gradingNotes: string | null;
}

export interface GradingAnswerItem {
  answerId: string;
  questionId: string;
  textLatex: string;
  imageKeys: string[];
  finalScore: number | null;
  rubricScores: Record<string, number>;
  teacherFeedback: string;
  annotations?: AnswerAnnotationsMap;
}

export interface GradingSubmissionItem {
  submissionId: string;
  studentId: string;
  seatNo: number | null;
  studentNo: string;
  fullName: string;
  status: "submitted" | "verified" | "ai_graded";
  submittedAt: string | null;
  totalScore: number;
  maxPossibleScore: number;
  tabSwitchCount?: number;
  tabSwitchLogs?: TabSwitchLogEntry[];
  answers: GradingAnswerItem[];
}

interface GradingStudioProps {
  assessmentId: string;
  trackTabSwitches?: boolean;
  questions: GradingQuestionInfo[];
  submissions: GradingSubmissionItem[];
  initialSubmissionId?: string;
}

export function GradingStudio({
  assessmentId,
  trackTabSwitches = false,
  questions,
  submissions: initialSubmissions,
  initialSubmissionId,
}: GradingStudioProps) {
  const router = useRouter();
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [filter, setFilter] = useState<"all" | "pending" | "graded">("all");

  const filteredSubmissions = useMemo(() => {
    if (filter === "pending") {
      return submissions.filter((s) => s.status === "submitted");
    }
    if (filter === "graded") {
      return submissions.filter((s) => s.status === "verified");
    }
    return submissions;
  }, [submissions, filter]);

  const [selectedSubmissionId, setSelectedSubmissionId] = useState<string>(() => {
    if (
      initialSubmissionId &&
      initialSubmissions.some((s) => s.submissionId === initialSubmissionId)
    ) {
      return initialSubmissionId;
    }
    const firstPending = initialSubmissions.find((s) => s.status === "submitted");
    return (
      firstPending?.submissionId ??
      initialSubmissions[0]?.submissionId ??
      ""
    );
  });

  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(
    questions[0]?.questionId ?? ""
  );

  const activeSubmission =
    submissions.find((s) => s.submissionId === selectedSubmissionId) ??
    filteredSubmissions[0] ??
    null;

  const activeQuestion =
    questions.find((q) => q.questionId === selectedQuestionId) ??
    questions[0] ??
    null;

  const activeAnswer = activeSubmission?.answers.find(
    (a) => a.questionId === activeQuestion?.questionId
  );

  const [scoreInput, setScoreInput] = useState<string>(() =>
    activeAnswer?.finalScore !== null && activeAnswer?.finalScore !== undefined
      ? String(activeAnswer.finalScore)
      : ""
  );
  const [rubricScores, setRubricScores] = useState<Record<string, number>>(
    activeAnswer?.rubricScores ?? {}
  );
  const [feedbackInput, setFeedbackInput] = useState<string>(
    activeAnswer?.teacherFeedback ?? ""
  );
  const [annotationsMap, setAnnotationsMap] = useState<AnswerAnnotationsMap>(
    activeAnswer?.annotations ?? {}
  );
  const [isSavingAnnotation, setIsSavingAnnotation] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // AI Co-pilot state
  const [aiDraftsByAnswerId, setAiDraftsByAnswerId] = useState<
    Record<string, AiGradingDraft>
  >({});
  const [isAiGrading, setIsAiGrading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [showTranscription, setShowTranscription] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    scoreInput: string;
    rubricScores: Record<string, number>;
    feedbackInput: string;
  } | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const stopBatchRef = useRef(false);

  function syncFormFromSelection(
    nextSubId: string,
    nextQId: string,
    subList = submissions
  ) {
    const sub = subList.find((s) => s.submissionId === nextSubId);
    const ans = sub?.answers.find((a) => a.questionId === nextQId);
    setScoreInput(
      ans?.finalScore !== null && ans?.finalScore !== undefined
        ? String(ans.finalScore)
        : ""
    );
    setRubricScores(ans?.rubricScores ?? {});
    setFeedbackInput(ans?.teacherFeedback ?? "");
    setAnnotationsMap(ans?.annotations ?? {});
    setActiveImageIdx(0);
    setZoom(1);
    setRotation(0);
    setError(null);
    setSuccessMsg(null);
    setAiError(null);
    setUndoSnapshot(null);
    setShowTranscription(false);
  }

  function handleSelectSubmission(subId: string) {
    setSelectedSubmissionId(subId);
    syncFormFromSelection(subId, activeQuestion?.questionId ?? "");
  }

  function handleSelectQuestion(qId: string) {
    setSelectedQuestionId(qId);
    syncFormFromSelection(activeSubmission?.submissionId ?? "", qId);
  }

  function handleRubricChange(rubricId: string, val: number) {
    const next = { ...rubricScores, [rubricId]: Math.max(0, val) };
    setRubricScores(next);
    const summed = Object.values(next).reduce((a, b) => a + b, 0);
    setScoreInput(String(summed));
  }

  function handleUpdateStrokesForFile(fileId: string, nextStrokes: AnnotationStroke[]) {
    setAnnotationsMap((prev) => ({
      ...prev,
      [fileId]: nextStrokes,
    }));
  }

  async function handleRunAiSingle() {
    if (!activeSubmission || !activeAnswer) return;
    setAiError(null);
    setIsAiGrading(true);

    const result = await aiGradeSubmissionAnswerAction({
      assessmentId,
      submissionId: activeSubmission.submissionId,
      answerId: activeAnswer.answerId,
    });

    setIsAiGrading(false);

    if (result.error || !result.draft) {
      setAiError(result.error ?? "ไม่สามารถรับผลวิเคราะห์จาก AI ได้");
      return;
    }

    setAiDraftsByAnswerId((prev) => ({
      ...prev,
      [activeAnswer.answerId]: result.draft!,
    }));
  }

  function handleApplyAiDraft(draft: AiGradingDraft) {
    setUndoSnapshot({
      scoreInput,
      rubricScores: { ...rubricScores },
      feedbackInput,
    });

    if (draft.rubric_scores.length > 0) {
      const nextRubric: Record<string, number> = {};
      for (const item of draft.rubric_scores) {
        nextRubric[item.criterion_id] = item.suggested_score;
      }
      setRubricScores(nextRubric);
    }

    setScoreInput(String(draft.suggested_total_score));
    setFeedbackInput(draft.suggested_feedback);
  }

  function handleUndoAiApply() {
    if (!undoSnapshot) return;
    setScoreInput(undoSnapshot.scoreInput);
    setRubricScores(undoSnapshot.rubricScores);
    setFeedbackInput(undoSnapshot.feedbackInput);
    setUndoSnapshot(null);
  }

  async function handleRunAiBatchRemaining() {
    if (!activeQuestion) return;

    const pendingTargets: Array<{ submissionId: string; answerId: string }> = [];
    for (const sub of submissions) {
      const ans = sub.answers.find(
        (a) => a.questionId === activeQuestion.questionId
      );
      if (
        ans &&
        ans.finalScore === null &&
        !aiDraftsByAnswerId[ans.answerId] &&
        (ans.textLatex.trim().length > 0 || ans.imageKeys.length > 0)
      ) {
        pendingTargets.push({
          submissionId: sub.submissionId,
          answerId: ans.answerId,
        });
      }
    }

    if (pendingTargets.length === 0) {
      setAiError("ไม่มีข้อที่รอตรวจและยังไม่เคยให้ AI ร่างผลตรวจในข้อนี้");
      return;
    }

    setAiError(null);
    stopBatchRef.current = false;
    setBatchProgress({ current: 0, total: pendingTargets.length });

    for (let i = 0; i < pendingTargets.length; i += 1) {
      if (stopBatchRef.current) break;
      const target = pendingTargets[i]!;
      setBatchProgress({ current: i + 1, total: pendingTargets.length });

      const result = await aiGradeSubmissionAnswerAction({
        assessmentId,
        submissionId: target.submissionId,
        answerId: target.answerId,
      });

      if (result.error) {
        setAiError(`หยุดการตรวจชุดอัตโนมัติ (ข้อที่ ${i + 1}/${pendingTargets.length}): ${result.error}`);
        break;
      }

      if (result.draft) {
        setAiDraftsByAnswerId((prev) => ({
          ...prev,
          [target.answerId]: result.draft!,
        }));
      }
    }

    setBatchProgress(null);
  }

  async function handleSaveAnnotationOnly() {
    if (!activeSubmission || !activeAnswer) return;
    setError(null);
    setSuccessMsg(null);
    setIsSavingAnnotation(true);

    const result = await saveAnswerAnnotationAction({
      assessmentId,
      submissionId: activeSubmission.submissionId,
      answerId: activeAnswer.answerId,
      annotationJson: annotationsMap,
    });

    setIsSavingAnnotation(false);
    if (result.error) {
      setError(result.error);
      return;
    }

    setSubmissions((prev) =>
      prev.map((sub) =>
        sub.submissionId !== activeSubmission.submissionId
          ? sub
          : {
              ...sub,
              answers: sub.answers.map((ans) =>
                ans.answerId === activeAnswer.answerId
                  ? { ...ans, annotations: annotationsMap }
                  : ans
              ),
            }
      )
    );
    setSuccessMsg(result.success ?? "บันทึกรอยตรวจเรียบร้อยแล้ว");
  }

  async function saveCurrent(goToNextStudent: boolean) {
    if (!activeSubmission || !activeQuestion || !activeAnswer) return;

    const numericScore = Number(scoreInput);
    if (scoreInput.trim() === "" || Number.isNaN(numericScore)) {
      setError("กรุณากรอกคะแนนเป็นตัวเลข");
      return;
    }

    if (numericScore < 0 || numericScore > activeQuestion.maxScore) {
      setError(`คะแนนต้องอยู่ระหว่าง 0 ถึง ${activeQuestion.maxScore}`);
      return;
    }

    setError(null);
    setSuccessMsg(null);
    setIsSaving(true);

    const result = await gradeSubmissionAnswerAction({
      assessmentId,
      submissionId: activeSubmission.submissionId,
      answerId: activeAnswer.answerId,
      finalScore: numericScore,
      rubricScores:
        activeQuestion.rubricItems.length > 0 ? rubricScores : undefined,
      teacherFeedback: feedbackInput,
      annotationJson: annotationsMap,
    });

    setIsSaving(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    const updatedSubmissions = submissions.map((sub) => {
      if (sub.submissionId !== activeSubmission.submissionId) return sub;
      return {
        ...sub,
        totalScore: result.totalScore ?? sub.totalScore,
        status: result.submissionStatus ?? sub.status,
        answers: sub.answers.map((ans) =>
          ans.answerId === activeAnswer.answerId
            ? {
                ...ans,
                finalScore: numericScore,
                rubricScores,
                teacherFeedback: feedbackInput,
                annotations: annotationsMap,
              }
            : ans
        ),
      };
    });

    setSubmissions(updatedSubmissions);
    setSuccessMsg(result.success ?? "บันทึกผลตรวจเรียบร้อยแล้ว");
    router.refresh();

    if (goToNextStudent) {
      const currentIdx = filteredSubmissions.findIndex(
        (s) => s.submissionId === activeSubmission.submissionId
      );
      const nextSub =
        filteredSubmissions[currentIdx + 1] ??
        updatedSubmissions.find(
          (s) =>
            s.submissionId !== activeSubmission.submissionId &&
            s.status === "submitted"
        );
      if (nextSub) {
        setSelectedSubmissionId(nextSub.submissionId);
        syncFormFromSelection(
          nextSub.submissionId,
          activeQuestion.questionId,
          updatedSubmissions
        );
      }
    }
  }

  if (questions.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          ชุดแบบทดสอบนี้ไม่มีข้อสอบอัตนัย (แสดงวิธีทำ) ที่ต้องตรวจด้วยตนเอง
        </CardContent>
      </Card>
    );
  }

  if (submissions.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          ยังไม่มีนักเรียนส่งคำตอบในชุดแบบทดสอบนี้
        </CardContent>
      </Card>
    );
  }

  const imageKeys = activeAnswer?.imageKeys ?? [];
  const currentFileId = imageKeys[activeImageIdx] ?? imageKeys[0];

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-12">
      {/* Student list sidebar */}
      <Card className="min-w-0 lg:col-span-3">
        <CardHeader className="space-y-3 pb-3">
          <CardTitle className="text-base">
            รายชื่อผู้ส่ง ({submissions.length} คน)
          </CardTitle>
          <div className="flex flex-wrap gap-1">
            {(
              [
                { key: "all", label: "ทั้งหมด" },
                { key: "pending", label: "รอตรวจ" },
                { key: "graded", label: "ตรวจแล้ว" },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.key}
                type="button"
                size="sm"
                variant={filter === tab.key ? "default" : "outline"}
                className="h-8 px-2.5 text-[13px]"
                onClick={() => setFilter(tab.key)}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="max-h-[70vh] space-y-1.5 overflow-y-auto">
          {filteredSubmissions.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              ไม่มีรายการในหมวดนี้
            </p>
          ) : (
            filteredSubmissions.map((sub) => {
              const isSelected =
                sub.submissionId === activeSubmission?.submissionId;
              return (
                <button
                  key={sub.submissionId}
                  type="button"
                  onClick={() => handleSelectSubmission(sub.submissionId)}
                  className={cn(
                    "w-full rounded-lg border p-2.5 text-left transition-colors",
                    isSelected
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted/50"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[15px] font-medium">
                      {sub.seatNo ? `${sub.seatNo}. ` : ""}
                      {sub.fullName}
                    </span>
                    {sub.status === "verified" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[13px] text-muted-foreground">
                    <span>{sub.status === "verified" ? "ตรวจแล้ว" : "รอตรวจ"}</span>
                    <span>
                      {sub.totalScore} / {sub.maxPossibleScore}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Split-screen grading area */}
      <div className="min-w-0 space-y-4 lg:col-span-9">
        {questions.length > 1 ? (
          <div className="flex flex-wrap gap-2">
            {questions.map((q) => (
              <Button
                key={q.questionId}
                type="button"
                size="sm"
                variant={
                  q.questionId === activeQuestion?.questionId
                    ? "default"
                    : "outline"
                }
                onClick={() => handleSelectQuestion(q.questionId)}
              >
                ข้อที่ {q.orderIndex + 1} ({q.maxScore} คะแนน)
              </Button>
            ))}
          </div>
        ) : null}

        {activeSubmission && activeQuestion ? (
          <div className="grid min-w-0 gap-5 xl:grid-cols-12">
            {/* Left: Prompt + Student Answer & Image Viewer */}
            <Card className="min-w-0 overflow-x-auto xl:col-span-7">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    ข้อที่ {activeQuestion.orderIndex + 1} —{" "}
                    {activeSubmission.fullName}
                  </CardTitle>
                  <div className="flex flex-wrap items-center gap-2">
                    {trackTabSwitches ? (
                      <TabSwitchBadge
                        studentName={activeSubmission.fullName}
                        count={activeSubmission.tabSwitchCount ?? 0}
                        logs={activeSubmission.tabSwitchLogs ?? []}
                      />
                    ) : null}
                    <Badge variant="outline">
                      เต็ม {activeQuestion.maxScore} คะแนน
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border bg-slate-50/70 p-3">
                  <p className="mb-1.5 text-sm font-medium text-muted-foreground">
                    โจทย์:
                  </p>
                  <MathContent content={activeQuestion.promptLatex} />
                </div>

                {activeAnswer?.textLatex ? (
                  <div className="rounded-lg border p-3">
                    <p className="mb-1 text-sm font-medium text-muted-foreground">
                      คำตอบที่นักเรียนพิมพ์:
                    </p>
                    <p className="whitespace-pre-wrap text-sm">
                      {activeAnswer.textLatex}
                    </p>
                  </div>
                ) : null}

                <div className="space-y-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    รูปถ่ายลายมือวิธีทำ ({imageKeys.length} แผ่น) — ขีดเขียนหรือวงจุดแก้ไขบนภาพได้โดยตรง
                  </p>

                  {currentFileId && activeAnswer ? (
                    <>
                      <AnnotatedImageEditor
                        imageUrl={`/api/uploads/answer-image/${activeAnswer.answerId}?fileId=${encodeURIComponent(currentFileId)}`}
                        alt="ลายมือวิธีทำของนักเรียน"
                        strokes={annotationsMap[currentFileId] ?? []}
                        onChangeStrokes={(next) =>
                          handleUpdateStrokesForFile(currentFileId, next)
                        }
                        zoom={zoom}
                        rotation={rotation}
                        onZoomChange={setZoom}
                        onRotate={() => setRotation((r) => (r + 90) % 360)}
                        onSaveAnnotation={() => void handleSaveAnnotationOnly()}
                        isSavingAnnotation={isSavingAnnotation}
                      />

                      {imageKeys.length > 1 ? (
                        <div className="flex flex-wrap gap-2">
                          {imageKeys.map((fileId, idx) => (
                            <Button
                              key={fileId}
                              type="button"
                              size="sm"
                              variant={idx === activeImageIdx ? "default" : "outline"}
                              onClick={() => {
                                setActiveImageIdx(idx);
                                setZoom(1);
                                setRotation(0);
                              }}
                            >
                              แผ่นที่ {idx + 1}
                            </Button>
                          ))}
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                      นักเรียนไม่ได้แนบรูปถ่ายวิธีทำในข้อนี้
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Right: Rubric & Score Form + AI Co-pilot */}
            <Card className="min-w-0 overflow-x-auto xl:col-span-5">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base">ให้คะแนนและข้อเสนอแนะ</CardTitle>
                  {activeAnswer ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={isAiGrading || Boolean(batchProgress)}
                      onClick={() => void handleRunAiSingle()}
                      className="gap-1.5 border border-primary/25 bg-accent/70 text-accent-foreground hover:bg-accent"
                    >
                      {isAiGrading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          AI กำลังวิเคราะห์...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 text-primary" />
                          ให้ AI ช่วยตรวจข้อนี้
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>

                {/* Batch AI Draft Assistant */}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-secondary/40 px-3 py-2 text-[13px]">
                  {batchProgress ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-primary">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        AI กำลังร่างผลตรวจ {batchProgress.current}/{batchProgress.total}...
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-xs text-destructive"
                        onClick={() => {
                          stopBatchRef.current = true;
                        }}
                      >
                        <Square className="h-3 w-3" />
                        หยุด
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className="text-muted-foreground">
                        ร่างผลตรวจหลายรายการทีละข้อ
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2.5 text-xs text-primary hover:text-primary"
                        disabled={isAiGrading}
                        onClick={() => void handleRunAiBatchRemaining()}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        AI ช่วยตรวจร่างข้อที่เหลือ
                      </Button>
                    </>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {aiError ? (
                  <Alert variant="destructive">
                    <p className="text-sm">{aiError}</p>
                  </Alert>
                ) : null}

                {activeAnswer && aiDraftsByAnswerId[activeAnswer.answerId] ? (() => {
                  const draft = aiDraftsByAnswerId[activeAnswer.answerId]!;
                  const confMeta =
                    draft.confidence === "high"
                      ? {
                          label: "ความมั่นใจสูง",
                          cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
                        }
                      : draft.confidence === "medium"
                        ? {
                            label: "ความมั่นใจปานกลาง",
                            cls: "border-amber-200 bg-amber-50 text-amber-800",
                          }
                        : {
                            label: "ความมั่นใจต่ำ — ควรตรวจละเอียด",
                            cls: "border-rose-200 bg-rose-50 text-rose-800",
                          };

                  return (
                    <div className="space-y-3 rounded-xl border border-primary/25 bg-secondary/60 p-4 shadow-2xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                          <Sparkles className="h-4 w-4 text-primary" />
                          ผลวิเคราะห์จาก AI (ร่าง — รอครูยืนยัน)
                        </p>
                        <Badge variant="outline" className={cn("text-xs", confMeta.cls)}>
                          {confMeta.label}
                        </Badge>
                      </div>

                      {draft.warning ? (
                        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                          <span>{draft.warning}</span>
                        </div>
                      ) : null}

                      {/* Collapsible transcribed work */}
                      <div className="rounded-lg border border-border/70 bg-white">
                        <button
                          type="button"
                          onClick={() => setShowTranscription((v) => !v)}
                          className="flex w-full cursor-pointer items-center justify-between px-3 py-2.5 text-left text-[13px] font-semibold text-foreground"
                        >
                          <span>วิธีทำที่ AI แกะจากลายมือนักเรียน</span>
                          {showTranscription ? (
                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </button>
                        {showTranscription ? (
                          <div className="border-t border-border/60 px-3 py-2.5 text-sm">
                            <MathContent content={draft.transcribed_work} />
                          </div>
                        ) : null}
                      </div>

                      {/* Rubric reasons */}
                      {draft.rubric_scores.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-[13px] font-semibold text-muted-foreground">
                            คะแนนที่ AI เสนอรายเกณฑ์:
                          </p>
                          {draft.rubric_scores.map((r, rIdx) => (
                            <div
                              key={`${r.criterion_id}-${rIdx}`}
                              className="rounded-lg border border-border/60 bg-white px-3 py-2.5 text-[13px]"
                            >
                              <div className="flex items-center justify-between gap-2 font-semibold">
                                <span className="truncate">
                                  ขั้นที่ {rIdx + 1}
                                </span>
                                <span className="shrink-0 tabular-nums text-primary">
                                  {r.suggested_score} / {r.max_score}
                                </span>
                              </div>
                              <div className="mt-1 text-[13px] text-muted-foreground">
                                <MathContent content={r.reason} />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      <div className="rounded-lg border border-border/60 bg-white px-3.5 py-2.5 text-sm">
                        <p className="mb-1 font-semibold text-foreground">
                          คะแนนรวมที่เสนอ:{" "}
                          <span className="tabular-nums text-primary">
                            {draft.suggested_total_score} / {activeQuestion.maxScore} คะแนน
                          </span>
                        </p>
                        <div className="text-muted-foreground">
                          <MathContent content={draft.suggested_feedback} />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="h-9 text-[13px]"
                          onClick={() => handleApplyAiDraft(draft)}
                        >
                          นำคะแนนและคอมเมนต์ไปกรอกลงฟอร์ม
                        </Button>
                        {undoSnapshot ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-9 text-[13px]"
                            onClick={handleUndoAiApply}
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                            ย้อนกลับค่าเดิม
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
                })() : null}

                {error ? (
                  <Alert variant="destructive">
                    <p>{error}</p>
                  </Alert>
                ) : null}

                {successMsg ? (
                  <Alert>
                    <p>{successMsg}</p>
                  </Alert>
                ) : null}

                {activeQuestion.gradingNotes ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-sm text-amber-900">
                    <p className="mb-1 font-semibold">หมายเหตุสำหรับครูผู้ตรวจ:</p>
                    <p className="whitespace-pre-wrap">{activeQuestion.gradingNotes}</p>
                  </div>
                ) : null}

                {activeQuestion.rubricItems.length > 0 ? (
                  <div className="space-y-2.5 rounded-lg border p-3.5">
                    <p className="text-[13px] font-semibold text-muted-foreground">
                      เกณฑ์คะแนนรายขั้นตอน (Rubric)
                    </p>
                    {activeQuestion.rubricItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-2 text-sm"
                      >
                        <div className="flex-1 text-sm">
                          <span className="font-medium">{idx + 1}. </span>
                          <span className="inline-block align-top">
                            <MathContent content={item.criterion} />
                          </span>
                          <span className="ml-1 text-muted-foreground">
                            (เต็ม {item.maxPoints})
                          </span>
                        </div>
                        <Input
                          type="number"
                          min={0}
                          max={item.maxPoints}
                          step={0.5}
                          value={rubricScores[item.id] ?? ""}
                          onChange={(e) =>
                            handleRubricChange(
                              item.id,
                              Number(e.target.value) || 0
                            )
                          }
                          className="h-8 w-20 text-right"
                        />
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="space-y-2">
                  <Label htmlFor="finalScore">
                    คะแนนที่ได้ (เต็ม {activeQuestion.maxScore} คะแนน)
                  </Label>
                  <Input
                    id="finalScore"
                    type="number"
                    min={0}
                    max={activeQuestion.maxScore}
                    step={0.5}
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    placeholder={`0 - ${activeQuestion.maxScore}`}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="teacherFeedback">
                    ความเห็นถึงนักเรียน (แสดงเมื่อเปิดผลคะแนน)
                  </Label>
                  <textarea
                    id="teacherFeedback"
                    rows={4}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="เช่น แสดงวิธีดิฟถูกต้อง แต่ลืมบวกค่าคงตัว C ในขั้นตอนอินทิเกรต..."
                    className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <Button
                    type="button"
                    disabled={isSaving || !activeAnswer}
                    onClick={() => void saveCurrent(false)}
                  >
                    {isSaving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    บันทึกผลตรวจ
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSaving || !activeAnswer}
                    onClick={() => void saveCurrent(true)}
                  >
                    บันทึกและไปคนถัดไป
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </div>
  );
}
