"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { submitStudentAssignmentAction } from "@/app/actions/classroom-assignment";
import { MathContent } from "@/components/math/math-content";
import {
  ResourcePreviewModal,
  type ResourcePreviewTarget,
} from "@/components/resources/resource-preview-modal";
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
  SUBMISSION_STATUS_META,
  SUBMISSION_TYPE_META,
  type AssignmentAttachmentItem,
} from "@/lib/classroom/assignments";
import { cn } from "@/lib/utils";
import type {
  AssignmentSubmissionStatus,
  AssignmentSubmissionType,
} from "@/types/database";

export interface StudentAssignmentItem {
  id: string;
  title: string;
  descriptionMd: string | null;
  dueAt: string | null;
  submissionType: AssignmentSubmissionType;
  maxScore: number;
  allowLate: boolean;
  allowResubmit: boolean;
  submission: {
    status: AssignmentSubmissionStatus;
    submissionText: string | null;
    submissionLink: string | null;
    attachments: AssignmentAttachmentItem[];
    score: number | null;
    feedback: string | null;
    isRemedial: boolean;
    submittedAt: string | null;
  } | null;
}

interface StudentAssignmentsClientProps {
  classroomId: string;
  assignments: StudentAssignmentItem[];
}

function formatThaiDateTime(iso: string | null): string {
  if (!iso) return "ไม่กำหนดส่ง";
  try {
    return new Date(iso).toLocaleString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function StudentAssignmentsClient({
  classroomId,
  assignments,
}: StudentAssignmentsClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedId, setSelectedId] = useState<string>(assignments[0]?.id ?? "");
  const [uploadingFile, setUploadingFile] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [previewTarget, setPreviewTarget] =
    useState<ResourcePreviewTarget | null>(null);

  // Per-assignment draft submission state
  const [drafts, setDrafts] = useState<
    Record<
      string,
      {
        text: string;
        link: string;
        attachments: AssignmentAttachmentItem[];
      }
    >
  >({});

  const activeAssignment = useMemo(
    () =>
      assignments.find((a) => a.id === selectedId) ?? assignments[0] ?? null,
    [assignments, selectedId]
  );

  function getDraft(item: StudentAssignmentItem) {
    const existing = drafts[item.id];
    if (existing) return existing;
    return {
      text: item.submission?.submissionText ?? "",
      link: item.submission?.submissionLink ?? "",
      attachments: item.submission?.attachments ?? [],
    };
  }

  function updateDraft(
    item: StudentAssignmentItem,
    patch: Partial<{
      text: string;
      link: string;
      attachments: AssignmentAttachmentItem[];
    }>
  ) {
    const cur = getDraft(item);
    setDrafts((prev) => ({
      ...prev,
      [item.id]: { ...cur, ...patch },
    }));
  }

  async function handleFileUpload(item: StudentAssignmentItem, file: File | null) {
    if (!file) return;
    setFeedbackBanner(null);

    if (file.size > 15 * 1024 * 1024) {
      setFeedbackBanner({
        type: "error",
        text: "ไฟล์มีขนาดเกิน 15 MB กรุณาลดขนาดไฟล์หรืออัปโหลดขึ้น Google Drive แล้ววางลิงก์แทน",
      });
      return;
    }

    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("classroomId", classroomId);

      const res = await fetch("/api/classrooms/assignments/upload", {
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
        setFeedbackBanner({
          type: "error",
          text: payload.error ?? "อัปโหลดไฟล์งานไม่สำเร็จ",
        });
        return;
      }

      const cur = getDraft(item);
      updateDraft(item, {
        attachments: [
          ...cur.attachments,
          {
            driveFileId,
            fileName: payload.fileName ?? file.name,
            mimeType: payload.mimeType ?? file.type,
            sizeBytes: payload.sizeBytes ?? file.size,
          },
        ],
      });
    } catch {
      setFeedbackBanner({
        type: "error",
        text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์อัปโหลดได้",
      });
    } finally {
      setUploadingFile(false);
    }
  }

  function handleSubmit(item: StudentAssignmentItem) {
    setFeedbackBanner(null);
    const d = getDraft(item);

    startTransition(async () => {
      const res = await submitStudentAssignmentAction({
        classroomId,
        assignmentId: item.id,
        submissionText: d.text,
        submissionLink: d.link,
        attachments: d.attachments,
      });

      if (res.error) {
        setFeedbackBanner({ type: "error", text: res.error });
        return;
      }

      setFeedbackBanner({
        type: "success",
        text: res.success ?? "ส่งงานเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  if (assignments.length === 0) {
    return (
      <Card className="border-dashed py-12 text-center">
        <CardContent className="flex flex-col items-center gap-3 pt-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              ยังไม่มีงานที่มอบหมายในห้องเรียนนี้
            </p>
            <p className="text-sm text-muted-foreground">
              เมื่อครูผู้สอนมอบหมายงานหรือการบ้าน รายการจะแสดงที่นี่ทันที
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const activeDraft = activeAssignment ? getDraft(activeAssignment) : null;
  const activeSub = activeAssignment?.submission ?? null;
  const activeStatus = activeSub?.status ?? "assigned";
  const isPastDue = activeAssignment?.dueAt
    ? new Date() > new Date(activeAssignment.dueAt)
    : false;
  const isReturned = activeStatus === "returned";
  const canSubmit =
    activeAssignment !== null &&
    activeAssignment.submissionType !== "offline_paper" &&
    (isReturned ||
      activeStatus === "assigned"
        ? !isPastDue || activeAssignment.allowLate || isReturned
        : activeAssignment.allowResubmit);

  const isResubmitMode =
    isReturned ||
    (activeStatus !== "assigned" && Boolean(activeAssignment?.allowResubmit));

  return (
    <div className="space-y-5">
      {feedbackBanner ? (
        <div
          className={
            feedbackBanner.type === "success"
              ? "flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          }
        >
          {feedbackBanner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedbackBanner.text}</span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-5 lg:grid-cols-12">
        {/* Assignment List */}
        <Card className="min-w-0 lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4 text-primary" />
              งานที่ได้รับมอบหมาย ({assignments.length})
            </CardTitle>
            <CardDescription>
              เลือกชิ้นงานเพื่อดูรายละเอียด ส่งงาน หรือส่งงานซ่อม
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-2.5">
            {assignments.map((item) => {
              const isSelected = activeAssignment?.id === item.id;
              const st = item.submission?.status ?? "assigned";
              const overdue =
                st === "assigned" &&
                item.dueAt &&
                new Date() > new Date(item.dueAt);
              const meta = SUBMISSION_STATUS_META[st];

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setFeedbackBanner(null);
                  }}
                  className={cn(
                    "w-full cursor-pointer rounded-xl border p-3.5 text-left transition-colors",
                    isSelected
                      ? "border-primary bg-accent/50"
                      : "border-border bg-card hover:bg-secondary/50"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[15px] font-semibold leading-snug text-foreground">
                      {item.title}
                    </p>
                    <Badge
                      variant="outline"
                      className={cn(
                        "shrink-0 text-xs",
                        overdue
                          ? "border-rose-200 bg-rose-50 text-rose-800"
                          : meta.badgeClass
                      )}
                    >
                      {overdue ? "เลยกำหนดส่ง" : meta.label}
                    </Badge>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatThaiDateTime(item.dueAt)}
                    </span>
                    <span className="font-semibold tabular-nums text-foreground">
                      {item.submission?.score !== null &&
                      item.submission?.score !== undefined
                        ? `${item.submission.score} / ${item.maxScore} คะแนน`
                        : `เต็ม ${item.maxScore} คะแนน`}
                    </span>
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Active Assignment Detail & Submission Form */}
        {activeAssignment && activeDraft ? (
          <Card className="min-w-0 lg:col-span-7">
            <CardHeader className="space-y-2 border-b border-border/80 pb-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <CardTitle className="text-lg">
                  {activeAssignment.title}
                </CardTitle>
                <Badge
                  variant="outline"
                  className={SUBMISSION_STATUS_META[activeStatus].badgeClass}
                >
                  {SUBMISSION_STATUS_META[activeStatus].label}
                </Badge>
              </div>
              <CardDescription className="flex flex-wrap items-center gap-2">
                <span>
                  {SUBMISSION_TYPE_META[activeAssignment.submissionType].label}
                </span>
                <span>•</span>
                <span>เต็ม {activeAssignment.maxScore} คะแนน</span>
                <span>•</span>
                <span>กำหนดส่ง: {formatThaiDateTime(activeAssignment.dueAt)}</span>
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5 pt-5">
              {/* Instructions */}
              {activeAssignment.descriptionMd ? (
                <div className="rounded-xl border border-border bg-secondary/35 p-4 text-sm">
                  <p className="mb-1.5 text-xs font-semibold text-muted-foreground">
                    คำชี้แจงจากครูผู้สอน:
                  </p>
                  <MathContent content={activeAssignment.descriptionMd} />
                </div>
              ) : null}

              {/* Teacher Score & Feedback Card */}
              {activeSub &&
              (activeSub.score !== null || activeSub.feedback) ? (
                <div
                  className={cn(
                    "space-y-1.5 rounded-xl border p-4 text-sm",
                    activeStatus === "returned"
                      ? "border-rose-200 bg-rose-50 text-rose-900"
                      : "border-emerald-200 bg-emerald-50 text-emerald-900"
                  )}
                >
                  <p className="font-semibold">
                    {activeStatus === "returned"
                      ? "ครูส่งกลับให้แก้ไข / ส่งงานซ่อม"
                      : `ผลคะแนนที่ได้: ${activeSub.score ?? "-"} / ${activeAssignment.maxScore} คะแนน`}
                  </p>
                  {activeSub.feedback ? (
                    <p className="whitespace-pre-wrap">{activeSub.feedback}</p>
                  ) : null}
                </div>
              ) : null}

              {/* Submission Section */}
              {activeAssignment.submissionType === "offline_paper" ? (
                <div className="rounded-xl border border-dashed border-border bg-secondary/35 p-5 text-center text-sm text-muted-foreground">
                  งานนี้เป็นการส่งกระดาษ / ตรวจในห้องเรียนกับครูผู้สอนโดยตรง
                  ไม่ต้องอัปโหลดไฟล์ผ่านระบบออนไลน์
                </div>
              ) : (
                <div className="space-y-4">
                  {/* File Upload */}
                  {activeAssignment.submissionType === "online_file" ||
                  activeAssignment.submissionType === "online_any" ? (
                    <div className="space-y-2">
                      <Label>
                        แนบไฟล์งาน (รูปถ่ายลายมือ JPG/PNG/WebP, PDF, PowerPoint ≤ 15 MB)
                      </Label>
                      {canSubmit ? (
                        <div className="space-y-1.5">
                          <input
                            type="file"
                            accept=".pdf,.ppt,.pptx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/jpeg,image/png,image/webp"
                            disabled={uploadingFile || isPending}
                            onChange={(e) => {
                              void handleFileUpload(
                                activeAssignment,
                                e.target.files?.[0] ?? null
                              );
                              e.target.value = "";
                            }}
                            className="block w-full text-sm text-foreground file:mr-3 file:min-h-[44px] file:rounded-xl file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
                          />
                          {uploadingFile ? (
                            <p className="flex items-center gap-1.5 text-xs text-primary">
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              กำลังอัปโหลดไฟล์ขึ้น Google Drive...
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {activeDraft.attachments.length > 0 ? (
                        <div className="space-y-2 pt-1">
                          {activeDraft.attachments.map((att) => {
                            const proxyUrl = `/api/classrooms/assignments/files/${encodeURIComponent(
                              att.driveFileId
                            )}?classroomId=${encodeURIComponent(classroomId)}`;
                            const downloadUrl = `${proxyUrl}&download=1&name=${encodeURIComponent(
                              att.fileName
                            )}`;
                            return (
                              <div
                                key={att.driveFileId}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/35 px-3 py-2.5"
                              >
                                <span className="flex min-w-0 items-center gap-2 text-sm">
                                  <FileText className="h-4 w-4 shrink-0 text-primary" />
                                  <span className="truncate">{att.fileName}</span>
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      setPreviewTarget({
                                        title: att.fileName,
                                        subtitle: "ไฟล์งานที่แนบ",
                                        sourceType: "drive_upload",
                                        url: null,
                                        proxyUrl,
                                        downloadUrl,
                                        mimeType: att.mimeType,
                                        fileName: att.fileName,
                                      })
                                    }
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    ดูไฟล์
                                  </Button>
                                  <a
                                    href={downloadUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download={att.fileName}
                                  >
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </Button>
                                  </a>
                                  {canSubmit ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      className="text-destructive hover:text-destructive"
                                      onClick={() =>
                                        updateDraft(activeAssignment, {
                                          attachments:
                                            activeDraft.attachments.filter(
                                              (x) =>
                                                x.driveFileId !== att.driveFileId
                                            ),
                                        })
                                      }
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  ) : null}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  ) : null}

                  {/* Link & Text */}
                  {activeAssignment.submissionType === "online_link_text" ||
                  activeAssignment.submissionType === "online_any" ? (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor="studentSubmitLink">
                          ลิงก์งาน (Google Drive / Canva / เว็บ — ถ้ามี)
                        </Label>
                        <div className="flex items-center gap-2">
                          <Input
                            id="studentSubmitLink"
                            type="url"
                            disabled={!canSubmit || isPending}
                            value={activeDraft.link}
                            onChange={(e) =>
                              updateDraft(activeAssignment, {
                                link: e.target.value,
                              })
                            }
                            placeholder="https://drive.google.com/..."
                          />
                          {activeDraft.link ? (
                            <a
                              href={activeDraft.link}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <Button type="button" variant="outline" size="icon">
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </a>
                          ) : null}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="studentSubmitText">
                          พิมพ์คำตอบ / ข้อความถึงครู (รองรับสมการ $...$)
                        </Label>
                        <textarea
                          id="studentSubmitText"
                          rows={4}
                          disabled={!canSubmit || isPending}
                          value={activeDraft.text}
                          onChange={(e) =>
                            updateDraft(activeAssignment, {
                              text: e.target.value,
                            })
                          }
                          placeholder="พิมพ์คำตอบหรือข้อความเพิ่มเติม..."
                          className="w-full rounded-xl border border-input bg-secondary/50 px-3.5 py-2.5 text-[15px] focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                        />
                      </div>
                    </>
                  ) : null}

                  {canSubmit ? (
                    <Button
                      type="button"
                      disabled={isPending || uploadingFile}
                      onClick={() => handleSubmit(activeAssignment)}
                      className="min-h-[46px] w-full justify-center text-base font-semibold sm:w-auto sm:px-6"
                    >
                      {isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          กำลังส่งงาน...
                        </>
                      ) : isResubmitMode ? (
                        <>
                          <RotateCcw className="h-4 w-4" />
                          ส่งงานซ่อม / ส่งแก้ไข
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          ส่งงาน
                        </>
                      )}
                    </Button>
                  ) : (
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Upload className="h-4 w-4" />
                      {activeStatus === "assigned" && isPastDue
                        ? "เลยกำหนดส่งแล้ว และครูไม่ได้เปิดรับงานส่งช้า"
                        : "ส่งงานเรียบร้อยแล้ว (งานนี้ไม่ได้เปิดให้ส่งแก้ไขซ้ำ)"}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>

      <ResourcePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
