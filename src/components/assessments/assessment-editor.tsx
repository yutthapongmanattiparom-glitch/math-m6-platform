"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2 } from "lucide-react";
import {
  createAssessmentAction,
  updateAssessmentAction,
} from "@/app/actions/assessment";
import { MathContent } from "@/components/math/math-content";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ThaiDateTimePicker } from "@/components/ui/thai-datetime-picker";
import type { AssessmentMode, ClassroomRow, TopicRow } from "@/types/database";

export interface QuestionOption {
  id: string;
  topic_id: string;
  type: "mcq" | "short" | "subjective";
  prompt_latex: string;
  difficulty_level: number;
}

export interface InitialAssessmentData {
  id: string;
  classroomId: string;
  title: string;
  description: string;
  mode: AssessmentMode;
  timeLimitMin: number | null;
  openAt: string | null;
  closeAt: string | null;
  isPublished: boolean;
  resultsReleased: boolean;
  shuffleQuestions: boolean;
  shuffleChoices: boolean;
  trackTabSwitches: boolean;
  items: Array<{ questionId: string; maxScore: number }>;
}

interface AssessmentEditorProps {
  classrooms: ClassroomRow[];
  topics: TopicRow[];
  questions: QuestionOption[];
  initialData?: InitialAssessmentData;
}

function toLocalDatetimeValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function fromLocalDatetimeValue(local: string): string | null {
  if (!local.trim()) return null;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function AssessmentEditor({
  classrooms,
  topics,
  questions,
  initialData,
}: AssessmentEditorProps) {
  const router = useRouter();
  const isEditing = Boolean(initialData);

  const [classroomId, setClassroomId] = useState(
    initialData?.classroomId ?? classrooms[0]?.id ?? ""
  );
  const [title, setTitle] = useState(initialData?.title ?? "");
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [mode, setMode] = useState<AssessmentMode>(
    initialData?.mode ?? "practice"
  );
  const [timeLimitText, setTimeLimitText] = useState(
    initialData?.timeLimitMin ? String(initialData.timeLimitMin) : ""
  );
  const [openAtLocal, setOpenAtLocal] = useState(
    toLocalDatetimeValue(initialData?.openAt ?? null)
  );
  const [closeAtLocal, setCloseAtLocal] = useState(
    toLocalDatetimeValue(initialData?.closeAt ?? null)
  );
  const [isPublished, setIsPublished] = useState(
    initialData?.isPublished ?? true
  );
  const [resultsReleased, setResultsReleased] = useState(
    initialData?.resultsReleased ?? (initialData ? false : true)
  );
  const [shuffleQuestions, setShuffleQuestions] = useState(
    initialData?.shuffleQuestions ?? false
  );
  const [shuffleChoices, setShuffleChoices] = useState(
    initialData?.shuffleChoices ?? false
  );
  const [trackTabSwitches, setTrackTabSwitches] = useState(
    initialData?.trackTabSwitches ?? false
  );

  const [selectedItems, setSelectedItems] = useState<
    Array<{ questionId: string; maxScore: number }>
  >(initialData?.items ?? []);
  const [topicFilter, setTopicFilter] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const topicMap = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );
  const questionMap = useMemo(
    () => new Map(questions.map((q) => [q.id, q])),
    [questions]
  );
  const selectedIds = useMemo(
    () => new Set(selectedItems.map((i) => i.questionId)),
    [selectedItems]
  );

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (selectedIds.has(q.id)) return false;
      if (topicFilter && q.topic_id !== topicFilter) return false;
      return true;
    });
  }, [questions, selectedIds, topicFilter]);

  const totalMaxScore = useMemo(
    () => selectedItems.reduce((sum, item) => sum + Number(item.maxScore || 0), 0),
    [selectedItems]
  );

  function handleModeChange(nextMode: AssessmentMode) {
    setMode(nextMode);
    if (!isEditing) {
      setResultsReleased(nextMode === "practice");
    }
  }

  function addQuestion(questionId: string) {
    setSelectedItems((prev) => [...prev, { questionId, maxScore: 1 }]);
  }

  function removeQuestion(questionId: string) {
    setSelectedItems((prev) => prev.filter((i) => i.questionId !== questionId));
  }

  function updateScore(questionId: string, score: number) {
    setSelectedItems((prev) =>
      prev.map((i) => (i.questionId === questionId ? { ...i, maxScore: score } : i))
    );
  }

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= selectedItems.length) return;
    setSelectedItems((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy;
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const timeLimitMin = timeLimitText.trim() ? Number(timeLimitText) : null;

    const payload = {
      classroomId,
      title,
      description,
      mode,
      timeLimitMin,
      openAt: fromLocalDatetimeValue(openAtLocal),
      closeAt: fromLocalDatetimeValue(closeAtLocal),
      isPublished,
      resultsReleased,
      shuffleQuestions,
      shuffleChoices,
      trackTabSwitches,
      items: selectedItems,
    };

    const result =
      isEditing && initialData
        ? await updateAssessmentAction(initialData.id, payload)
        : await createAssessmentAction(payload);

    setIsPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.push("/teacher/assessments");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? (
        <Alert variant="destructive">
          <p>{error}</p>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">ตั้งค่าชุดแบบฝึกหัด / แบบทดสอบ</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="classroomId">ห้องเรียน</Label>
              <Select
                id="classroomId"
                value={classroomId}
                onChange={(e) => setClassroomId(e.target.value)}
                required
              >
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (ปี {c.academic_year}/{c.semester})
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mode">รูปแบบ</Label>
              <Select
                id="mode"
                value={mode}
                onChange={(e) => handleModeChange(e.target.value as AssessmentMode)}
              >
                <option value="practice">แบบฝึกหัด (Practice)</option>
                <option value="exam">แบบทดสอบ / สอบเก็บคะแนน (Exam)</option>
                <option value="diagnostic">ทดสอบก่อนเรียน (Diagnostic)</option>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">ชื่อชุดแบบทดสอบ</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น แบบฝึกหัดที่ 1: ลิมิตและความต่อเนื่องของฟังก์ชัน"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">คำชี้แจงสำหรับนักเรียน (ถ้ามี)</Label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="ระบุคำแนะนำในการทำข้อสอบ..."
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="timeLimitMin">เวลาทำข้อสอบ (นาที)</Label>
              <Input
                id="timeLimitMin"
                type="number"
                min={1}
                value={timeLimitText}
                onChange={(e) => setTimeLimitText(e.target.value)}
                placeholder="เว้นว่าง = ไม่จำกัดเวลา"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="openAt">เวลาเปิดรับคำตอบ</Label>
              <ThaiDateTimePicker
                id="openAt"
                value={openAtLocal}
                onChange={setOpenAtLocal}
                placeholder="เลือกวัน-เวลาเปิดรับ (พ.ศ.)"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="closeAt">เวลาปิดรับคำตอบ</Label>
              <ThaiDateTimePicker
                id="closeAt"
                value={closeAtLocal}
                onChange={setCloseAtLocal}
                placeholder="เลือกวัน-เวลาปิดรับ (พ.ศ.)"
              />
            </div>
          </div>

          <div className="grid gap-3 pt-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <div>
                <p className="font-medium">เผยแพร่และเปิดรับคำตอบ</p>
                <p className="text-xs text-muted-foreground">
                  นักเรียนในห้องจะเห็นชุดข้อสอบนี้ทันที
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                checked={resultsReleased}
                onChange={(e) => setResultsReleased(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <div>
                <p className="font-medium">เปิดให้ดูคะแนนและเฉลยหลังส่ง</p>
                <p className="text-xs text-muted-foreground">
                  ค่าเริ่มต้น: เปิดสำหรับแบบฝึกหัด, ปิดสำหรับสอบ
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <div>
                <p className="font-medium">สุ่มลำดับข้อสอบ</p>
                <p className="text-xs text-muted-foreground">
                  สลับลำดับข้อต่างกันในแต่ละคน (รีเฟรชแล้วลำดับเดิม)
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm">
              <input
                type="checkbox"
                checked={shuffleChoices}
                onChange={(e) => setShuffleChoices(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <div>
                <p className="font-medium">สุ่มลำดับตัวเลือก (ปรนัย)</p>
                <p className="text-xs text-muted-foreground">
                  สลับลำดับตัวเลือก ก–ง โดยคงเฉลยที่ถูกต้องตามเดิม
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={trackTabSwitches}
                onChange={(e) => setTrackTabSwitches(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <div>
                <p className="font-medium">บันทึกประวัติการสลับหน้าจอ</p>
                <p className="text-xs text-muted-foreground">
                  บันทึกจำนวนครั้งและวันเวลาหากนักเรียนสลับแท็บหรือพับหน้าต่างระหว่างทำสอบ (ยกเว้นขณะเลือก/ถ่ายรูปวิธีทำ)
                </p>
              </div>
            </label>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between text-base">
              <span>โจทย์ที่เลือกเข้าชุด ({selectedItems.length} ข้อ)</span>
              <Badge variant="secondary">คะแนนรวม {totalMaxScore} คะแนน</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {selectedItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                ยังไม่ได้เลือกโจทย์ — กดปุ่ม + จากคลังข้อสอบด้านขวา
              </p>
            ) : (
              selectedItems.map((item, idx) => {
                const q = questionMap.get(item.questionId);
                return (
                  <div
                    key={item.questionId}
                    className="space-y-2 rounded-lg border p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">ข้อ {idx + 1}</Badge>
                        <Badge variant="secondary">
                          {q?.type === "mcq"
                            ? "ปรนัย"
                            : q?.type === "short"
                              ? "เติมคำตอบ"
                              : "อัตนัย"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Label className="text-xs text-muted-foreground">คะแนน:</Label>
                        <Input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={item.maxScore}
                          onChange={(e) =>
                            updateScore(item.questionId, Number(e.target.value))
                          }
                          className="h-8 w-20 text-right"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                        >
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === selectedItems.length - 1}
                        >
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeQuestion(item.questionId)}
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    {q ? (
                      <div className="text-sm">
                        <MathContent content={q.prompt_latex} />
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="space-y-3">
            <CardTitle className="text-base">เลือกโจทย์จากคลังข้อสอบ</CardTitle>
            <Select
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
            >
              <option value="">ทุกหัวข้อบทเรียน</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  บทที่ {t.chapter_order}: {t.title}
                </option>
              ))}
            </Select>
          </CardHeader>
          <CardContent className="max-h-[540px] space-y-3 overflow-y-auto">
            {filteredQuestions.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                ไม่มีโจทย์เพิ่มเติมในหมวดหมู่นี้
              </p>
            ) : (
              filteredQuestions.map((q) => {
                const topic = topicMap.get(q.topic_id);
                return (
                  <div
                    key={q.id}
                    className="flex items-start justify-between gap-3 rounded-lg border p-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">
                          {q.type === "mcq"
                            ? "ปรนัย"
                            : q.type === "short"
                              ? "เติมคำตอบ"
                              : "อัตนัย"}
                        </Badge>
                        {topic ? (
                          <span className="text-xs text-muted-foreground">
                            บทที่ {topic.chapter_order}: {topic.title}
                          </span>
                        ) : null}
                      </div>
                      <div className="text-sm">
                        <MathContent content={q.prompt_latex} />
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addQuestion(q.id)}
                    >
                      <Plus className="h-4 w-4" />
                      เพิ่ม
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/teacher/assessments")}
          disabled={isPending}
        >
          ยกเลิก
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              กำลังบันทึก...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              {isEditing ? "บันทึกการแก้ไขชุดข้อสอบ" : "สร้างชุดแบบทดสอบ"}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
