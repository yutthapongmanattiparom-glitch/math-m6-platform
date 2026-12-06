"use client";

import { useActionState, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  LineChart,
  Loader2,
  Plus,
  Save,
  Trash2,
  Video,
} from "lucide-react";
import type { LessonActionState } from "@/app/actions/lesson";
import { GraphEmbedViewer } from "@/components/lessons/graph-embed-viewer";
import { SafeEmbedFrame } from "@/components/lessons/safe-embed-frame";
import { MathContent } from "@/components/math/math-content";
import { MathToolbar } from "@/components/math/math-toolbar";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  parseInteractiveEmbeds,
  validateAndNormalizeGraphUrl,
  type GraphDisplayMode,
  type GraphEmbedItem,
} from "@/lib/math/graph-embed";
import { validateAndNormalizeEmbedUrl } from "@/lib/security/embed-url";
import type { LessonRow, TopicRow } from "@/types/database";

interface LessonEditorProps {
  topics: TopicRow[];
  initialLesson?: LessonRow;
  initialSaved?: boolean;
  action: (
    prevState: LessonActionState,
    formData: FormData
  ) => Promise<LessonActionState>;
}

const initialState: LessonActionState = {};

export function LessonEditor({
  topics,
  initialLesson,
  initialSaved,
  action,
}: LessonEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [state, formAction, isPending] = useActionState(action, initialState);

  const [topicId, setTopicId] = useState(
    initialLesson?.topic_id ?? topics[0]?.id ?? ""
  );
  const [title, setTitle] = useState(initialLesson?.title ?? "");
  const [content, setContent] = useState(
    initialLesson?.content_md_latex ?? ""
  );
  const [graphEmbeds, setGraphEmbeds] = useState<GraphEmbedItem[]>(() =>
    parseInteractiveEmbeds(
      initialLesson?.interactive_embeds_json,
      initialLesson?.interactive_embed_url
    )
  );
  const [newGraphTitle, setNewGraphTitle] = useState("");
  const [newGraphUrl, setNewGraphUrl] = useState("");
  const [newGraphCaption, setNewGraphCaption] = useState("");
  const [newGraphMode, setNewGraphMode] =
    useState<GraphDisplayMode>("interactive");
  const [graphError, setGraphError] = useState<string | null>(null);

  const [videoUrl, setVideoUrl] = useState(initialLesson?.video_url ?? "");
  const [orderIndex, setOrderIndex] = useState(
    String(initialLesson?.order_index ?? 1)
  );
  const [isPublished, setIsPublished] = useState(
    initialLesson?.is_published ?? false
  );

  const videoValidation = validateAndNormalizeEmbedUrl(videoUrl);
  const newGraphCheck = newGraphUrl.trim()
    ? validateAndNormalizeGraphUrl(newGraphUrl, newGraphMode)
    : null;

  function handleAddGraph() {
    setGraphError(null);
    const check = validateAndNormalizeGraphUrl(newGraphUrl, newGraphMode);
    if (!check.valid || !check.provider || !check.embedUrl) {
      setGraphError(check.error ?? "ลิงก์กราฟไม่ถูกต้อง");
      return;
    }

    const titleText =
      newGraphTitle.trim() ||
      (check.provider === "desmos"
        ? `กราฟ Desmos #${graphEmbeds.length + 1}`
        : `กราฟ GeoGebra #${graphEmbeds.length + 1}`);

    setGraphEmbeds((prev) => [
      ...prev,
      {
        id: `graph-${Date.now()}`,
        title: titleText,
        provider: check.provider!,
        url: check.embedUrl!,
        caption: newGraphCaption.trim(),
        displayMode: newGraphMode,
      },
    ]);
    setNewGraphTitle("");
    setNewGraphUrl("");
    setNewGraphCaption("");
    setNewGraphMode("interactive");
  }

  function moveGraph(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= graphEmbeds.length) return;
    setGraphEmbeds((prev) => {
      const copy = [...prev];
      const temp = copy[index]!;
      copy[index] = copy[target]!;
      copy[target] = temp;
      return copy;
    });
  }

  function removeGraph(id: string) {
    setGraphEmbeds((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <form action={formAction} className="space-y-6">
      <input
        type="hidden"
        name="isPublished"
        value={isPublished ? "true" : "false"}
      />
      <input
        type="hidden"
        name="interactiveEmbedsJson"
        value={JSON.stringify(graphEmbeds)}
      />
      <input
        type="hidden"
        name="interactiveEmbedUrl"
        value={graphEmbeds[0]?.url ?? ""}
      />

      {initialSaved && !state.error && !state.success && (
        <Alert variant="success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>สร้างบทเรียนใหม่เรียบร้อยแล้ว</span>
        </Alert>
      )}

      {state.error && (
        <Alert variant="destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.error}</span>
        </Alert>
      )}

      {state.success && (
        <Alert variant="success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{state.success}</span>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ฝั่งซ้าย: ฟอร์มแก้ไขและแถบปุ่มลัดสมการ */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-lg">ข้อมูลและเนื้อหาบทเรียน</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="topicId">บทเรียน (Topic)</Label>
                <Select
                  id="topicId"
                  name="topicId"
                  value={topicId}
                  onChange={(e) => setTopicId(e.target.value)}
                  required
                  disabled={isPending || topics.length === 0}
                >
                  {topics.length === 0 ? (
                    <option value="">กรุณาสร้างหัวข้อบทเรียนก่อน</option>
                  ) : (
                    topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        [{topic.track === "core" ? "พื้นฐาน" : "เพิ่มเติม"}] บทที่{" "}
                        {topic.chapter_order}: {topic.title}
                      </option>
                    ))
                  )}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="orderIndex">ลำดับเรื่อง</Label>
                <Input
                  id="orderIndex"
                  name="orderIndex"
                  type="number"
                  min={0}
                  max={999}
                  value={orderIndex}
                  onChange={(e) => setOrderIndex(e.target.value)}
                  disabled={isPending}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">ชื่อเรื่องย่อย</Label>
              <Input
                id="title"
                name="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น 1.1 ลิมิตและความต่อเนื่องของฟังก์ชัน"
                required
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="contentMdLatex">
                  เนื้อหา (รองรับ Markdown และสมการ LaTeX: $...$ / $$...$$)
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  ใช้ --- เพื่อคั่นสไลด์สำหรับโหมดนำเสนอ
                </span>
              </div>
              <MathToolbar
                textareaRef={textareaRef}
                value={content}
                onChange={setContent}
                disabled={isPending}
              />
              <textarea
                ref={textareaRef}
                id="contentMdLatex"
                name="contentMdLatex"
                rows={14}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={
                  "# นิยามลิมิตของฟังก์ชัน\nเมื่อ $x$ เข้าใกล้ $a$ ค่าของ $f(x)$ เข้าใกล้ $L$\n$$\n\\lim_{x \\to a} f(x) = L\n$$"
                }
                required
                disabled={isPending}
                className="w-full rounded-b-lg border border-input bg-background px-3 py-2.5 font-mono text-sm leading-relaxed shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              />
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-secondary/35 p-4">
              <div className="flex items-center justify-between gap-2">
                <Label className="flex items-center gap-1.5 text-sm font-semibold">
                  <LineChart className="h-4 w-4 text-primary" />
                  <span>กราฟ Interactive (Desmos / GeoGebra) — เพิ่มได้หลายกราฟ</span>
                </Label>
                <Badge variant="outline" className="tabular-nums">
                  {graphEmbeds.length} กราฟ
                </Badge>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <Input
                  value={newGraphTitle}
                  onChange={(e) => setNewGraphTitle(e.target.value)}
                  placeholder="ชื่อกราฟ เช่น กราฟอนุพันธ์และเส้นสัมผัส"
                  disabled={isPending}
                />
                <Input
                  type="url"
                  value={newGraphUrl}
                  onChange={(e) => setNewGraphUrl(e.target.value)}
                  placeholder="https://www.desmos.com/calculator/... หรือ https://www.geogebra.org/m/..."
                  disabled={isPending}
                />
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={newGraphCaption}
                  onChange={(e) => setNewGraphCaption(e.target.value)}
                  placeholder="คำอธิบายสั้นๆ ชวนนักเรียนลองเลื่อนสไลเดอร์ (ถ้ามี)"
                  disabled={isPending}
                  className="flex-1"
                />
                <select
                  value={newGraphMode}
                  onChange={(e) =>
                    setNewGraphMode(e.target.value as GraphDisplayMode)
                  }
                  disabled={isPending}
                  aria-label="รูปแบบการแสดงผลกราฟ"
                  className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs"
                >
                  <option value="interactive">
                    เปิดแถบสมการและสไลเดอร์เต็มรูปแบบ (แนะนำ)
                  </option>
                  <option value="compact">แสดงเฉพาะกราฟ (Compact)</option>
                </select>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isPending || !newGraphUrl.trim()}
                  onClick={handleAddGraph}
                >
                  <Plus className="h-4 w-4" />
                  เพิ่มกราฟ
                </Button>
              </div>

              {graphError ? (
                <p className="text-xs text-destructive">{graphError}</p>
              ) : null}

              {newGraphCheck?.warning ? (
                <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{newGraphCheck.warning}</span>
                </div>
              ) : null}

              {graphEmbeds.length > 0 ? (
                <div className="space-y-3 pt-2">
                  {graphEmbeds.map((embed, idx) => (
                    <div key={embed.id} className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-muted-foreground">
                          กราฟลำดับที่ {idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === 0 || isPending}
                            onClick={() => moveGraph(idx, -1)}
                            title="เลื่อนขึ้น"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === graphEmbeds.length - 1 || isPending}
                            onClick={() => moveGraph(idx, 1)}
                            title="เลื่อนลง"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:text-destructive"
                            disabled={isPending}
                            onClick={() => removeGraph(embed.id)}
                            title="ลบกราฟ"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <GraphEmbedViewer embed={embed} />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="videoUrl" className="flex items-center gap-1.5">
                <Video className="h-3.5 w-3.5 text-muted-foreground" />
                <span>ลิงก์วิดีโอสอน (YouTube) — ถ้ามี</span>
              </Label>
              <Input
                id="videoUrl"
                name="videoUrl"
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... หรือ https://youtu.be/..."
                disabled={isPending}
              />
              {videoUrl.trim() && !videoValidation.valid && (
                <p className="text-xs text-destructive">
                  {videoValidation.error}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  disabled={isPending}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <span>เผยแพร่ให้นักเรียนเห็นทันที</span>
              </label>

              <Button
                type="submit"
                disabled={isPending || topics.length === 0}
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>กำลังบันทึก...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>บันทึกบทเรียน</span>
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ฝั่งขวา: Live Preview */}
        <Card className="h-fit lg:sticky lg:top-20">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Eye className="h-5 w-5 text-primary" />
              <span>ตัวอย่างการแสดงผล (Live Preview)</span>
            </CardTitle>
            <Badge variant={isPublished ? "success" : "secondary"}>
              {isPublished ? "เผยแพร่แล้ว" : "ฉบับร่าง"}
            </Badge>
          </CardHeader>

          <CardContent className="space-y-6 pt-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {title.trim() || "ชื่อเรื่องย่อย..."}
              </h2>
            </div>

            {content.trim() ? (
              <MathContent content={content} />
            ) : (
              <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                พิมพ์เนื้อหาหรือกดปุ่มแทรกสมการด้านซ้ายเพื่อดูตัวอย่างแบบเรียลไทม์
              </p>
            )}

            {graphEmbeds.length > 0 && (
              <div className="space-y-3 border-t pt-4">
                <p className="text-sm font-semibold text-foreground">
                  กราฟโต้ตอบ Interactive ({graphEmbeds.length} รายการ)
                </p>
                {graphEmbeds.map((embed) => (
                  <GraphEmbedViewer key={embed.id} embed={embed} />
                ))}
              </div>
            )}

            {videoUrl.trim() && (
              <div className="space-y-2 border-t pt-4">
                <p className="text-sm font-semibold text-slate-900">
                  วิดีโอประกอบการสอน
                </p>
                <SafeEmbedFrame
                  url={videoUrl}
                  title={title || "วิดีโอประกอบการสอน"}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </form>
  );
}
