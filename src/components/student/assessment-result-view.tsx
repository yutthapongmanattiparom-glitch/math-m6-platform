import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, XCircle } from "lucide-react";
import { ReadOnlyAnnotatedImage } from "@/components/assessments/annotated-image";
import { MathContent } from "@/components/math/math-content";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AnswerAnnotationsMap } from "@/lib/annotations/types";

const CHOICE_LABELS: Record<string, string> = {
  a: "ก",
  b: "ข",
  c: "ค",
  d: "ง",
};

export interface ResultQuestionDetail {
  questionId: string;
  answerId?: string;
  type: "mcq" | "short" | "subjective";
  promptLatex: string;
  choices: Array<{ id: string; latex: string }>;
  maxScore: number;
  studentChoiceId?: string;
  studentText?: string;
  imageKeys?: string[];
  annotations?: AnswerAnnotationsMap;
  earnedScore: number;
  isPendingGrading?: boolean;
  teacherFeedback?: string | null;
  correctChoiceId?: string;
  acceptedAnswers?: string[];
  solutionLatex?: string | null;
}

interface AssessmentResultViewProps {
  title: string;
  submittedAt: string | null;
  submissionStatus: string;
  totalScore: number;
  maxPossibleScore: number;
  resultsReleased: boolean;
  details: ResultQuestionDetail[];
}

export function AssessmentResultView({
  title,
  submittedAt,
  submissionStatus,
  totalScore,
  maxPossibleScore,
  resultsReleased,
  details,
}: AssessmentResultViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/student/assessments">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            กลับรายการแบบทดสอบ
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {submittedAt ? (
            <p className="text-sm text-muted-foreground">
              ส่งคำตอบเมื่อ {new Date(submittedAt).toLocaleString("th-TH")}
            </p>
          ) : null}
        </div>
      </div>

      {!resultsReleased ? (
        <Alert>
          <Clock className="h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-semibold">ส่งคำตอบเรียบร้อยแล้ว</p>
            <p>
              ระบบบันทึกคำตอบของคุณเรียบร้อยแล้ว ขณะนี้ครูผู้สอนยังไม่เปิดให้ดูคะแนนและเฉลยวิธีทำ กรุณารอการประกาศผลจากครูผู้สอน
            </p>
          </div>
        </Alert>
      ) : (
        <>
          <Card className="border-primary/30 bg-primary/5">
            <CardContent className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  คะแนนรวมที่ได้
                </p>
                <p className="text-3xl font-bold text-primary">
                  {totalScore} / {maxPossibleScore} คะแนน
                </p>
              </div>
              <Badge variant="secondary" className="text-sm">
                {submissionStatus === "submitted"
                  ? "มีข้ออัตนัยรอครูตรวจ"
                  : "ตรวจคะแนนเรียบร้อย"}
              </Badge>
            </CardContent>
          </Card>

          <div className="space-y-4">
            {details.map((item, idx) => {
              const isCorrect =
                !item.isPendingGrading && item.earnedScore >= item.maxScore;
              return (
                <Card key={item.questionId}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <span>ข้อที่ {idx + 1}</span>
                        {item.isPendingGrading ? (
                          <Clock className="h-5 w-5 text-amber-600" />
                        ) : isCorrect ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <XCircle className="h-5 w-5 text-destructive" />
                        )}
                      </CardTitle>
                      {item.isPendingGrading ? (
                        <Badge variant="outline">รอครูตรวจ (เต็ม {item.maxScore})</Badge>
                      ) : (
                        <Badge variant={isCorrect ? "default" : "destructive"}>
                          {item.earnedScore} / {item.maxScore} คะแนน
                        </Badge>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <MathContent content={item.promptLatex} />

                    {item.type === "mcq" ? (
                      <div className="space-y-2">
                        {item.choices.map((choice) => {
                          const isStudentChoice = item.studentChoiceId === choice.id;
                          const isCorrectChoice = item.correctChoiceId === choice.id;
                          return (
                            <div
                              key={choice.id}
                              className={`flex items-start gap-2 rounded-lg border p-2.5 text-sm ${
                                isCorrectChoice
                                  ? "border-emerald-500 bg-emerald-50/70"
                                  : isStudentChoice
                                  ? "border-destructive bg-destructive/5"
                                  : "bg-background"
                              }`}
                            >
                              <span className="font-semibold">
                                {CHOICE_LABELS[choice.id] ?? choice.id}.
                              </span>
                              <div className="flex-1">
                                <MathContent content={choice.latex} />
                              </div>
                              {isCorrectChoice ? (
                                <Badge variant="secondary" className="text-emerald-700">
                                  เฉลย
                                </Badge>
                              ) : null}
                              {isStudentChoice && !isCorrectChoice ? (
                                <Badge variant="destructive">คำตอบของคุณ</Badge>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : item.type === "short" ? (
                      <div className="grid gap-3 rounded-lg border bg-slate-50 p-3 text-sm sm:grid-cols-2">
                        <div>
                          <p className="text-xs text-muted-foreground">คำตอบของคุณ</p>
                          <p className="font-medium">
                            {item.studentText?.trim() || "(ไม่ได้ตอบ)"}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">คำตอบที่ถูกต้อง</p>
                          <p className="font-medium text-emerald-700">
                            {item.acceptedAnswers?.join(" หรือ ") ?? "-"}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-lg border bg-slate-50 p-3 text-sm">
                        {item.studentText?.trim() ? (
                          <div>
                            <p className="text-xs text-muted-foreground">
                              คำอธิบายที่คุณพิมพ์:
                            </p>
                            <p className="whitespace-pre-wrap">{item.studentText}</p>
                          </div>
                        ) : null}

                        {item.answerId && item.imageKeys && item.imageKeys.length > 0 ? (
                          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {item.imageKeys.map((fileId, imgIdx) => (
                              <ReadOnlyAnnotatedImage
                                key={fileId}
                                imageUrl={`/api/uploads/answer-image/${item.answerId}?fileId=${encodeURIComponent(fileId)}`}
                                alt={`รูปวิธีทำแผ่นที่ ${imgIdx + 1}`}
                                strokes={item.annotations?.[fileId] ?? []}
                              />
                            ))}
                          </div>
                        ) : null}

                        {item.teacherFeedback ? (
                          <div className="rounded border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                            <p className="text-xs font-semibold">ความเห็นจากครูผู้ตรวจ:</p>
                            <p className="whitespace-pre-wrap">{item.teacherFeedback}</p>
                          </div>
                        ) : null}
                      </div>
                    )}

                    {item.solutionLatex ? (
                      <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4">
                        <p className="mb-2 text-xs font-semibold text-blue-800">
                          เฉลยวิธีทำละเอียด:
                        </p>
                        <MathContent content={item.solutionLatex} />
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
