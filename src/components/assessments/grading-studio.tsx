"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  Save,
} from "lucide-react";
import {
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
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Student list sidebar */}
      <Card className="lg:col-span-3">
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
                className="h-7 px-2.5 text-xs"
                onClick={() => setFilter(tab.key)}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="max-h-[70vh] space-y-1.5 overflow-y-auto">
          {filteredSubmissions.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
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
                    <span className="truncate text-sm font-medium">
                      {sub.seatNo ? `${sub.seatNo}. ` : ""}
                      {sub.fullName}
                    </span>
                    {sub.status === "verified" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                    )}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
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
      <div className="space-y-4 lg:col-span-9">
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
          <div className="grid gap-4 xl:grid-cols-12">
            {/* Left: Prompt + Student Answer & Image Viewer */}
            <Card className="xl:col-span-7">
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
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                    โจทย์:
                  </p>
                  <MathContent content={activeQuestion.promptLatex} />
                </div>

                {activeAnswer?.textLatex ? (
                  <div className="rounded-lg border p-3">
                    <p className="mb-1 text-xs font-medium text-muted-foreground">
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

            {/* Right: Rubric & Score Form */}
            <Card className="xl:col-span-5">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">ให้คะแนนและข้อเสนอแนะ</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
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
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
                    <p className="mb-1 font-semibold">หมายเหตุสำหรับครูผู้ตรวจ:</p>
                    <p className="whitespace-pre-wrap">{activeQuestion.gradingNotes}</p>
                  </div>
                ) : null}

                {activeQuestion.rubricItems.length > 0 ? (
                  <div className="space-y-2.5 rounded-lg border p-3">
                    <p className="text-xs font-semibold text-muted-foreground">
                      เกณฑ์คะแนนรายขั้นตอน (Rubric)
                    </p>
                    {activeQuestion.rubricItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-2 text-sm"
                      >
                        <div className="flex-1 text-xs">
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
