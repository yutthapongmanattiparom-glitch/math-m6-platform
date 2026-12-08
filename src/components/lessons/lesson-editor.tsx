"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  FileText,
  Link2,
  Loader2,
  Paperclip,
  Plus,
  Presentation,
  Save,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import type { LessonActionState } from "@/app/actions/lesson";
import { LessonAttachmentsViewer } from "@/components/lessons/lesson-attachments-viewer";
import { SafeEmbedFrame } from "@/components/lessons/safe-embed-frame";
import { MathContent } from "@/components/math/math-content";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  parseLessonAttachments,
  type LessonAttachmentItem,
} from "@/lib/lessons/lesson-attachments";
import { validateSafeHttpsUrl } from "@/lib/resources/resource-url";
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

function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileBadgeLabel(item: LessonAttachmentItem): string {
  if (item.sourceType === "link") {
    const lower = (item.url ?? "").toLowerCase();
    if (lower.includes("docs.google.com/presentation")) return "Google Slides";
    if (lower.includes("drive.google.com")) return "Google Drive";
    if (lower.includes("canva.com")) return "Canva";
    return "ลิงก์";
  }
  const mime = (item.mimeType ?? "").toLowerCase();
  const name = (item.fileName ?? "").toLowerCase();
  if (
    mime.includes("powerpoint") ||
    mime.includes("presentationml") ||
    name.endsWith(".ppt") ||
    name.endsWith(".pptx")
  ) {
    return "PowerPoint";
  }
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return "PDF";
  }
  return "ไฟล์แนบ";
}

export function LessonEditor({
  topics,
  initialLesson,
  initialSaved,
  action,
}: LessonEditorProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  const [topicId, setTopicId] = useState(
    initialLesson?.topic_id ?? topics[0]?.id ?? ""
  );
  const [title, setTitle] = useState(initialLesson?.title ?? "");
  const [content, setContent] = useState(
    initialLesson?.content_md_latex ?? ""
  );

  // Primary lesson materials: PDF, PowerPoint (.ppt/.pptx), or Link
  const [attachments, setAttachments] = useState<LessonAttachmentItem[]>(() =>
    parseLessonAttachments(initialLesson?.interactive_embeds_json)
  );
  const [attachMode, setAttachMode] = useState<"upload" | "link">("upload");
  const [newAttachTitle, setNewAttachTitle] = useState("");
  const [newAttachUrl, setNewAttachUrl] = useState("");
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);

  const [videoUrl, setVideoUrl] = useState(initialLesson?.video_url ?? "");
  const [orderIndex, setOrderIndex] = useState(
    String(initialLesson?.order_index ?? 1)
  );
  const [isPublished, setIsPublished] = useState(
    initialLesson?.is_published ?? false
  );

  const videoValidation = validateAndNormalizeEmbedUrl(videoUrl);

  async function handleUploadAttachment(file: File | null) {
    if (!file) return;
    setAttachError(null);

    if (file.size > 15 * 1024 * 1024) {
      setAttachError(
        "ไฟล์มีขนาดเกิน 15 MB กรุณาอัปโหลดขึ้น Google Drive / Google Slides แล้วเลือกแท็บ 'แนบลิงก์' แทน"
      );
      return;
    }

    setUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", "attachment");

      const res = await fetch("/api/lessons/upload", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json()) as {
        error?: string;
        driveFileId?: string;
        fileId?: string;
        fileName?: string;
        mimeType?: string;
        sizeBytes?: number;
      };

      const driveFileId = payload.driveFileId ?? payload.fileId;
      if (!res.ok || !driveFileId) {
        setAttachError(payload.error ?? "อัปโหลดไฟล์เนื้อหาไม่สำเร็จ");
        return;
      }

      const defaultTitle =
        newAttachTitle.trim() ||
        (payload.fileName ?? file.name).replace(/\.[^.]+$/, "");

      setAttachments((prev) => [
        ...prev,
        {
          id: `att-${Date.now()}`,
          title: defaultTitle,
          sourceType: "drive_upload",
          url: null,
          driveFileId,
          fileName: payload.fileName ?? file.name,
          mimeType: payload.mimeType ?? file.type,
          sizeBytes: payload.sizeBytes ?? file.size,
        },
      ]);
      setNewAttachTitle("");
    } catch {
      setAttachError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์อัปโหลดได้");
    } finally {
      setUploadingAttachment(false);
    }
  }

  function handleAddAttachmentLink() {
    setAttachError(null);
    const check = validateSafeHttpsUrl(newAttachUrl);
    if (!check.valid || !check.url) {
      setAttachError(check.error ?? "กรุณาระบุลิงก์เอกสาร https:// ให้ถูกต้อง");
      return;
    }

    const titleText =
      newAttachTitle.trim() || `สื่อประกอบบทเรียน #${attachments.length + 1}`;

    setAttachments((prev) => [
      ...prev,
      {
        id: `att-${Date.now()}`,
        title: titleText,
        sourceType: "link",
        url: check.url!,
        driveFileId: null,
        fileName: null,
        mimeType: null,
        sizeBytes: null,
      },
    ]);
    setNewAttachTitle("");
    setNewAttachUrl("");
  }

  function moveAttachment(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= attachments.length) return;
    setAttachments((prev) => {
      const copy = [...prev];
      const temp = copy[index]!;
      copy[index] = copy[target]!;
      copy[target] = temp;
      return copy;
    });
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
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
        name="lessonAttachmentsJson"
        value={JSON.stringify(attachments)}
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
        {/* ฝั่งซ้าย: ฟอร์มข้อมูลบทเรียนและแนบไฟล์/ลิงก์เนื้อหา */}
        <Card className="h-fit min-w-0">
          <CardHeader>
            <CardTitle className="text-lg">ข้อมูลและเนื้อหาบทเรียน</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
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

            {/* ส่วนเนื้อหาหลัก: แนบไฟล์ PDF, PowerPoint หรือ ลิงก์ */}
            <div className="space-y-3.5 rounded-xl border border-border bg-secondary/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Paperclip className="h-4 w-4 text-primary" />
                  <span>เนื้อหาบทเรียน (แนบไฟล์ PDF, PowerPoint หรือ ลิงก์)</span>
                </Label>
                <Badge variant="outline" className="tabular-nums">
                  {attachments.length} รายการ
                </Badge>
              </div>

              <div className="inline-flex rounded-xl border border-border bg-card p-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    setAttachError(null);
                    setAttachMode("upload");
                  }}
                  className={
                    attachMode === "upload"
                      ? "rounded-lg bg-primary px-3.5 py-1.5 font-medium text-primary-foreground"
                      : "rounded-lg px-3.5 py-1.5 text-muted-foreground hover:text-foreground"
                  }
                >
                  อัปโหลดไฟล์ (PDF / PowerPoint)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAttachError(null);
                    setAttachMode("link");
                  }}
                  className={
                    attachMode === "link"
                      ? "rounded-lg bg-primary px-3.5 py-1.5 font-medium text-primary-foreground"
                      : "rounded-lg px-3.5 py-1.5 text-muted-foreground hover:text-foreground"
                  }
                >
                  แนบลิงก์เอกสาร / สไลด์
                </button>
              </div>

              <Input
                value={newAttachTitle}
                onChange={(e) => setNewAttachTitle(e.target.value)}
                placeholder="ชื่อไฟล์หรือสื่อ เช่น สไลด์บทที่ 1 ลิมิตและความต่อเนื่อง (เว้นว่างจะใช้ชื่อไฟล์)"
                disabled={isPending || uploadingAttachment}
              />

              {attachMode === "upload" ? (
                <div className="space-y-2">
                  <input
                    type="file"
                    accept=".pdf,.ppt,.pptx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/jpeg,image/png,image/webp"
                    disabled={isPending || uploadingAttachment}
                    onChange={(e) => {
                      void handleUploadAttachment(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                    className="block w-full text-sm text-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3.5 file:py-2 file:text-[13px] file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
                  />
                  {uploadingAttachment ? (
                    <p className="flex items-center gap-1.5 text-[13px] text-primary">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      กำลังอัปโหลดไฟล์ขึ้น Google Drive...
                    </p>
                  ) : (
                    <p className="text-[13px] leading-relaxed text-muted-foreground">
                      รองรับไฟล์ PDF (.pdf), PowerPoint (.ppt, .pptx) และรูปภาพ ขนาดไม่เกิน 15 MB
                      (หากไฟล์สไลด์ขนาดใหญ่มาก แนะนำให้อัปโหลดขึ้น Google Drive / Google Slides แล้วเลือกแท็บ &ldquo;แนบลิงก์&rdquo;)
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      type="url"
                      value={newAttachUrl}
                      onChange={(e) => setNewAttachUrl(e.target.value)}
                      placeholder="https://drive.google.com/... หรือ https://docs.google.com/presentation/..."
                      disabled={isPending}
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isPending || !newAttachUrl.trim()}
                      onClick={handleAddAttachmentLink}
                    >
                      <Plus className="h-4 w-4" />
                      เพิ่มลิงก์
                    </Button>
                  </div>
                  <p className="text-[13px] text-muted-foreground">
                    รองรับลิงก์ https:// เช่น Google Drive (PDF), Google Slides, Canva หรือเว็บไซต์สื่อการสอน
                  </p>
                </div>
              )}

              {attachError ? (
                <p className="text-[13px] text-destructive">{attachError}</p>
              ) : null}

              {attachments.length > 0 ? (
                <div className="space-y-2 pt-2">
                  {attachments.map((item, idx) => {
                    const badgeLabel = getFileBadgeLabel(item);
                    const isPpt =
                      badgeLabel === "PowerPoint" ||
                      badgeLabel === "Google Slides";
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          {isPpt ? (
                            <Presentation className="h-4 w-4 shrink-0 text-primary" />
                          ) : item.sourceType === "drive_upload" ? (
                            <FileText className="h-4 w-4 shrink-0 text-primary" />
                          ) : (
                            <Link2 className="h-4 w-4 shrink-0 text-primary" />
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-medium text-foreground">
                                {item.title}
                              </p>
                              <Badge variant="outline" className="shrink-0 text-[11px]">
                                {badgeLabel}
                              </Badge>
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.sourceType === "drive_upload" ? (
                                <span className="inline-flex items-center gap-1">
                                  <Upload className="h-3 w-3" />
                                  {item.fileName ?? "ไฟล์ที่อัปโหลด"}
                                  {formatBytes(item.sizeBytes)
                                    ? ` (${formatBytes(item.sizeBytes)})`
                                    : ""}
                                </span>
                              ) : (
                                item.url
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === 0 || isPending}
                            onClick={() => moveAttachment(idx, -1)}
                            title="เลื่อนขึ้น"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === attachments.length - 1 || isPending}
                            onClick={() => moveAttachment(idx, 1)}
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
                            onClick={() => removeAttachment(item.id)}
                            title="ลบรายการ"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* คำอธิบายเพิ่มเติม (ไม่บังคับ — คงความเข้ากันได้กับบทเรียนเดิมที่มี Markdown/KaTeX) */}
            <div className="space-y-1.5">
              <Label htmlFor="contentMdLatex">
                คำอธิบายเพิ่มเติม / สรุปย่อ (ไม่บังคับ — รองรับสมการ $...$)
              </Label>
              <textarea
                id="contentMdLatex"
                name="contentMdLatex"
                rows={3}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="เช่น คำแนะนำสำหรับนักเรียนก่อนเปิดอ่านสไลด์หรือชีทสรุป (ปล่อยว่างได้หากแนบไฟล์หรือลิงก์ไว้ด้านบนแล้ว)"
                disabled={isPending}
                className="w-full rounded-xl border border-input bg-secondary/40 px-3.5 py-2.5 text-[15px] leading-relaxed focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="videoUrl" className="flex items-center gap-1.5">
                <Video className="h-4 w-4 text-muted-foreground" />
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
                disabled={
                  isPending || topics.length === 0 || uploadingAttachment
                }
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
        <Card className="h-fit min-w-0 lg:sticky lg:top-6">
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
              <h2 className="text-xl font-bold text-foreground">
                {title.trim() || "ชื่อเรื่องย่อย..."}
              </h2>
            </div>

            {attachments.length > 0 ? (
              <div className="space-y-3">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Paperclip className="h-4 w-4 text-primary" />
                  เนื้อหาและสื่อประกอบบทเรียน ({attachments.length} รายการ)
                </p>
                <LessonAttachmentsViewer attachments={attachments} />
              </div>
            ) : !content.trim() ? (
              <p className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
                แนบไฟล์ PDF, PowerPoint หรือวางลิงก์สื่อการสอนด้านซ้ายเพื่อดูตัวอย่าง
              </p>
            ) : null}

            {content.trim() ? (
              <div className="border-t pt-4">
                <MathContent content={content} />
              </div>
            ) : null}

            {videoUrl.trim() && (
              <div className="space-y-2 border-t pt-4">
                <p className="text-sm font-semibold text-foreground">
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
