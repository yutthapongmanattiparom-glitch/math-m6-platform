"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import {
  createQuestionAction,
  updateQuestionAction,
} from "@/app/actions/question";
import { MathContent } from "@/components/math/math-content";
import { MathToolbar } from "@/components/math/math-toolbar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { ChoiceId, RubricItemInput } from "@/lib/validations/assessment";
import type { QuestionType, TopicRow } from "@/types/database";

const CHOICE_LABELS: Record<ChoiceId, string> = {
  a: "ก",
  b: "ข",
  c: "ค",
  d: "ง",
};

interface InitialQuestionData {
  id: string;
  topicId: string;
  type: QuestionType;
  promptLatex: string;
  difficultyLevel: number;
  choices: Array<{ id: ChoiceId; latex: string }>;
  correctChoiceId: ChoiceId;
  acceptedAnswersText: string;
  rubricItems?: RubricItemInput[];
  solutionLatex: string;
  gradingNotes?: string;
  isPracticeEligible?: boolean;
}

interface QuestionEditorProps {
  topics: TopicRow[];
  initialData?: InitialQuestionData;
}

interface RubricStepFieldProps {
  index: number;
  item: RubricItemInput;
  canDelete: boolean;
  disabled: boolean;
  onUpdate: (patch: Partial<Pick<RubricItemInput, "criterion" | "maxPoints">>) => void;
  onDelete: () => void;
}

function RubricStepField({
  index,
  item,
  canDelete,
  disabled,
  onUpdate,
  onDelete,
}: RubricStepFieldProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  return (
    <div className="space-y-3 rounded-lg border p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          ขั้นที่ {index + 1}
        </span>
        <div className="flex items-center gap-2">
          <Label htmlFor={`rubric-score-${item.id}`} className="text-xs text-muted-foreground">
            คะแนน
          </Label>
          <Input
            id={`rubric-score-${item.id}`}
            type="number"
            min={0.5}
            step={0.5}
            value={item.maxPoints}
            onChange={(e) =>
              onUpdate({ maxPoints: Number(e.target.value) || 0 })
            }
            disabled={disabled}
            className="h-8 w-20 text-right"
          />
          {canDelete ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={onDelete}
              disabled={disabled}
              aria-label="ลบเกณฑ์"
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          ) : null}
        </div>
      </div>

      <div>
        <MathToolbar
          textareaRef={textareaRef}
          value={item.criterion}
          onChange={(next) => onUpdate({ criterion: next })}
          disabled={disabled}
        />
        <textarea
          ref={textareaRef}
          value={item.criterion}
          onChange={(e) => onUpdate({ criterion: e.target.value })}
          rows={2}
          disabled={disabled}
          placeholder="เช่น ตั้งสมการลิมิต $\lim_{x \to 2} f(x)$ หรือหาอนุพันธ์ $\frac{dy}{dx}$ ได้ถูกต้อง"
          className="w-full rounded-b-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {item.criterion.trim() ? (
        <div className="rounded-lg border bg-slate-50/70 p-3">
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">
            ตัวอย่างการแสดงผลเกณฑ์ขั้นที่ {index + 1}:
          </p>
          <div className="text-sm">
            <MathContent content={item.criterion} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function QuestionEditor({ topics, initialData }: QuestionEditorProps) {
  const router = useRouter();
  const isEditing = Boolean(initialData);

  const [topicId, setTopicId] = useState(
    initialData?.topicId ?? topics[0]?.id ?? ""
  );
  const [type, setType] = useState<QuestionType>(
    initialData?.type ?? "mcq"
  );
  const [difficultyLevel, setDifficultyLevel] = useState(
    String(initialData?.difficultyLevel ?? 2)
  );
  const [promptLatex, setPromptLatex] = useState(
    initialData?.promptLatex ?? ""
  );
  const [choices, setChoices] = useState<Array<{ id: ChoiceId; latex: string }>>(
    initialData?.choices && initialData.choices.length === 4
      ? initialData.choices
      : [
          { id: "a", latex: "" },
          { id: "b", latex: "" },
          { id: "c", latex: "" },
          { id: "d", latex: "" },
        ]
  );
  const [correctChoiceId, setCorrectChoiceId] = useState<ChoiceId>(
    initialData?.correctChoiceId ?? "a"
  );
  const [acceptedAnswersText, setAcceptedAnswersText] = useState(
    initialData?.acceptedAnswersText ?? ""
  );
  const [rubricItems, setRubricItems] = useState<RubricItemInput[]>(
    initialData?.rubricItems && initialData.rubricItems.length > 0
      ? initialData.rubricItems
      : [{ id: "step-1", criterion: "", maxPoints: 1 }]
  );
  const [solutionLatex, setSolutionLatex] = useState(
    initialData?.solutionLatex ?? ""
  );
  const [gradingNotes, setGradingNotes] = useState(
    initialData?.gradingNotes ?? ""
  );
  const [isPracticeEligible, setIsPracticeEligible] = useState(
    initialData?.isPracticeEligible ?? false
  );

  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const promptRef = useRef<HTMLTextAreaElement | null>(null);
  const solutionRef = useRef<HTMLTextAreaElement | null>(null);

  function updateChoiceLatex(id: ChoiceId, nextLatex: string) {
    setChoices((prev) =>
      prev.map((c) => (c.id === id ? { ...c, latex: nextLatex } : c))
    );
  }

  function addRubricItem() {
    setRubricItems((prev) => [
      ...prev,
      { id: `step-${Date.now()}`, criterion: "", maxPoints: 1 },
    ]);
  }

  function removeRubricItem(id: string) {
    setRubricItems((prev) => prev.filter((item) => item.id !== id));
  }

  function updateRubricItem(
    id: string,
    patch: Partial<Pick<RubricItemInput, "criterion" | "maxPoints">>
  ) {
    setRubricItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setIsPending(true);

    const acceptedAnswers = acceptedAnswersText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const validRubricItems =
      type === "subjective"
        ? rubricItems.filter((r) => r.criterion.trim().length > 0)
        : undefined;

    const payload = {
      topicId,
      type,
      promptLatex,
      difficultyLevel: Number(difficultyLevel),
      choices: type === "mcq" ? choices : undefined,
      correctChoiceId: type === "mcq" ? correctChoiceId : undefined,
      acceptedAnswers: type === "short" ? acceptedAnswers : undefined,
      rubricItems:
        type === "subjective" && validRubricItems && validRubricItems.length > 0
          ? validRubricItems
          : undefined,
      solutionLatex,
      gradingNotes,
      isPracticeEligible: type === "subjective" ? false : isPracticeEligible,
    };

    const result = isEditing && initialData
      ? await updateQuestionAction(initialData.id, payload)
      : await createQuestionAction(payload);

    setIsPending(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.push("/teacher/questions");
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
          <CardTitle className="text-base">ข้อมูลทั่วไปของโจทย์</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="topicId">หัวข้อบทเรียน ม.6</Label>
            <Select
              id="topicId"
              value={topicId}
              onChange={(e) => setTopicId(e.target.value)}
              required
            >
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  บทที่ {topic.chapter_order}: {topic.title} (
                  {topic.track === "core" ? "พื้นฐาน" : "เพิ่มเติม"})
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="type">ประเภทข้อสอบ</Label>
              <Select
                id="type"
                value={type}
                onChange={(e) => setType(e.target.value as QuestionType)}
              >
                <option value="mcq">ปรนัย (ก–ง)</option>
                <option value="short">เติมคำตอบ/ตัวเลข</option>
                <option value="subjective">อัตนัย (แสดงวิธีทำ)</option>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="difficultyLevel">ระดับความยาก</Label>
              <Select
                id="difficultyLevel"
                value={difficultyLevel}
                onChange={(e) => setDifficultyLevel(e.target.value)}
              >
                <option value="1">1 — ง่ายมาก</option>
                <option value="2">2 — ง่าย</option>
                <option value="3">3 — ปานกลาง</option>
                <option value="4">4 — ยาก</option>
                <option value="5">5 — ท้าทาย</option>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {type !== "subjective" ? (
        <Card>
          <CardContent className="pt-5">
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={isPracticeEligible}
                onChange={(e) => setIsPracticeEligible(e.target.checked)}
                disabled={isPending}
                className="mt-1 h-4 w-4 accent-primary"
              />
              <div>
                <p className="font-semibold text-foreground">
                  เปิดให้ซ้อมสอบ A-Level
                </p>
                <p className="text-xs text-muted-foreground">
                  อนุญาตให้นักเรียนสุ่มโจทย์ข้อนี้ไปฝึกทำในโหมดซ้อมสอบ A-Level (ค่าเริ่มต้นคือปิด เพื่อป้องกันข้อสอบจริงรั่วไหล)
                </p>
              </div>
            </label>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">โจทย์คำถาม (รองรับสมการ KaTeX)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <MathToolbar
              textareaRef={promptRef}
              value={promptLatex}
              onChange={setPromptLatex}
              disabled={isPending}
            />
            <textarea
              ref={promptRef}
              value={promptLatex}
              onChange={(e) => setPromptLatex(e.target.value)}
              rows={5}
              placeholder="พิมพ์โจทย์ เช่น จงหาค่าของ $\lim_{x \to 2} \frac{x^2 - 4}{x - 2}$"
              className="w-full rounded-b-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              required
            />
          </div>

          <div className="rounded-lg border bg-slate-50/70 p-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              ตัวอย่างการแสดงผลโจทย์:
            </p>
            {promptLatex.trim() ? (
              <MathContent content={promptLatex} />
            ) : (
              <p className="text-sm text-muted-foreground">ยังไม่มีข้อความโจทย์</p>
            )}
          </div>
        </CardContent>
      </Card>

      {type === "mcq" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">ตัวเลือก ก / ข / ค / ง และคำตอบที่ถูกต้อง</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {choices.map((choice) => (
              <div
                key={choice.id}
                className="space-y-2 rounded-lg border p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <Label className="font-semibold">
                    ตัวเลือก {CHOICE_LABELS[choice.id]}
                  </Label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="correctChoiceId"
                      value={choice.id}
                      checked={correctChoiceId === choice.id}
                      onChange={() => setCorrectChoiceId(choice.id)}
                      className="h-4 w-4 accent-primary"
                    />
                    <span className="font-medium text-primary">เป็นคำตอบที่ถูก</span>
                  </label>
                </div>

                <Input
                  value={choice.latex}
                  onChange={(e) => updateChoiceLatex(choice.id, e.target.value)}
                  placeholder={`ข้อความหรือสมการตัวเลือก ${CHOICE_LABELS[choice.id]} เช่น $4$`}
                  required
                />

                {choice.latex.trim() ? (
                  <div className="rounded bg-slate-50 px-3 py-1.5 text-sm">
                    <MathContent content={choice.latex} />
                  </div>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : type === "short" ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">เฉลยสำหรับข้อสอบเติมคำตอบสั้น / ตัวเลข</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label htmlFor="acceptedAnswers">
              คำตอบที่ยอมรับ (คั่นด้วยเครื่องหมายจุลภาค , หากมีหลายรูปแบบ)
            </Label>
            <Input
              id="acceptedAnswers"
              value={acceptedAnswersText}
              onChange={(e) => setAcceptedAnswersText(e.target.value)}
              placeholder="เช่น 0.75, 3/4"
              required
            />
            <p className="text-xs text-muted-foreground">
              ระบบตรวจอัตโนมัติรองรับทั้งเศษส่วน (เช่น -3/4) และทศนิยมที่มีค่าเท่ากัน (เช่น -0.75) รวมถึงข้อความที่ไม่สนตัวพิมพ์เล็ก–ใหญ่
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-base">
              เกณฑ์การให้คะแนน (Rubric) และหมายเหตุสำหรับครู
            </CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addRubricItem}
            >
              <Plus className="h-4 w-4" />
              เพิ่มขั้นตอนเกณฑ์
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {rubricItems.map((item, idx) => (
                <RubricStepField
                  key={item.id}
                  index={idx}
                  item={item}
                  canDelete={rubricItems.length > 1}
                  disabled={isPending}
                  onUpdate={(patch) => updateRubricItem(item.id, patch)}
                  onDelete={() => removeRubricItem(item.id)}
                />
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="gradingNotes">
                หมายเหตุเฉพาะครูผู้ตรวจ (ไม่แสดงให้นักเรียนเห็น)
              </Label>
              <textarea
                id="gradingNotes"
                value={gradingNotes}
                onChange={(e) => setGradingNotes(e.target.value)}
                rows={3}
                placeholder="แนวทางหักคะแนนหรือจุดที่ควรระวังเวลาตรวจลายมือนักเรียน..."
                className="w-full rounded-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">เฉลยวิธีทำละเอียด (แสดงให้นักเรียนเมื่อครูเปิดผล)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <MathToolbar
              textareaRef={solutionRef}
              value={solutionLatex}
              onChange={setSolutionLatex}
              disabled={isPending}
            />
            <textarea
              ref={solutionRef}
              value={solutionLatex}
              onChange={(e) => setSolutionLatex(e.target.value)}
              rows={4}
              placeholder="อธิบายขั้นตอนวิธีทำโดยละเอียด..."
              className="w-full rounded-b-lg border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {solutionLatex.trim() ? (
            <div className="rounded-lg border bg-slate-50/70 p-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                ตัวอย่างเฉลยวิธีทำ:
              </p>
              <MathContent content={solutionLatex} />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/teacher/questions")}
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
              {isEditing ? "บันทึกการแก้ไข" : "บันทึกโจทย์ลงคลัง"}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
