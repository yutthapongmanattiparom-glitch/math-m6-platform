"use client";

import React, { useState } from "react";
import {
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Presentation,
  Upload,
} from "lucide-react";
import {
  ResourcePreviewModal,
  type ResourcePreviewTarget,
} from "@/components/resources/resource-preview-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { LessonAttachmentItem } from "@/lib/lessons/lesson-attachments";

interface LessonAttachmentsViewerProps {
  attachments: LessonAttachmentItem[];
}

function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function detectAttachmentKind(item: LessonAttachmentItem): {
  kind: "pdf" | "ppt" | "image" | "slides_link" | "link";
  label: string;
  canInlinePreview: boolean;
} {
  if (item.sourceType === "link") {
    const lowerUrl = (item.url ?? "").toLowerCase();
    if (lowerUrl.includes("docs.google.com/presentation")) {
      return { kind: "slides_link", label: "Google Slides", canInlinePreview: true };
    }
    return { kind: "link", label: "ลิงก์", canInlinePreview: true };
  }

  const mime = (item.mimeType ?? "").toLowerCase();
  const name = (item.fileName ?? "").toLowerCase();

  if (
    mime.includes("powerpoint") ||
    mime.includes("presentationml") ||
    name.endsWith(".ppt") ||
    name.endsWith(".pptx")
  ) {
    return { kind: "ppt", label: "PowerPoint", canInlinePreview: false };
  }

  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return { kind: "pdf", label: "PDF", canInlinePreview: true };
  }

  if (mime.startsWith("image/")) {
    return { kind: "image", label: "รูปภาพ", canInlinePreview: true };
  }

  return { kind: "pdf", label: "ไฟล์แนบ", canInlinePreview: true };
}

export function LessonAttachmentsViewer({
  attachments,
}: LessonAttachmentsViewerProps) {
  const [previewTarget, setPreviewTarget] =
    useState<ResourcePreviewTarget | null>(null);

  if (attachments.length === 0) return null;

  return (
    <>
      <div className="space-y-3">
        {attachments.map((item) => {
          const isUpload =
            item.sourceType === "drive_upload" && Boolean(item.driveFileId);
          const proxyUrl = isUpload
            ? `/api/lessons/files/${encodeURIComponent(item.driveFileId!)}`
            : null;
          const downloadUrl = isUpload
            ? `/api/lessons/files/${encodeURIComponent(item.driveFileId!)}?download=1&name=${encodeURIComponent(item.fileName ?? item.title)}`
            : item.url;
          const sizeLabel = formatBytes(item.sizeBytes);
          const meta = detectAttachmentKind(item);

          return (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary">
                  {meta.kind === "ppt" || meta.kind === "slides_link" ? (
                    <Presentation className="h-5 w-5" />
                  ) : isUpload ? (
                    <FileText className="h-5 w-5" />
                  ) : (
                    <Link2 className="h-5 w-5" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-[15px] font-semibold text-foreground">
                      {item.title}
                    </p>
                    <Badge variant="outline" className="text-xs">
                      {meta.label}
                    </Badge>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    {isUpload ? (
                      <>
                        <Upload className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {item.fileName ?? "ไฟล์แนบ"}
                          {sizeLabel ? ` (${sizeLabel})` : ""}
                        </span>
                      </>
                    ) : (
                      <span className="truncate">{item.url}</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {meta.canInlinePreview ? (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      setPreviewTarget({
                        title: item.title,
                        subtitle: `สื่อประกอบบทเรียน (${meta.label})`,
                        sourceType: item.sourceType,
                        url: item.url,
                        proxyUrl,
                        downloadUrl,
                        mimeType: item.mimeType,
                        fileName: item.fileName,
                      })
                    }
                  >
                    <Eye className="h-4 w-4" />
                    เปิดอ่านในเว็บ
                  </Button>
                ) : null}

                {downloadUrl ? (
                  <a
                    href={downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={isUpload ? item.fileName ?? undefined : undefined}
                  >
                    <Button
                      type="button"
                      size="sm"
                      variant={meta.canInlinePreview ? "outline" : "default"}
                    >
                      {isUpload ? (
                        <>
                          <Download className="h-4 w-4" />
                          {meta.kind === "ppt" ? "ดาวน์โหลดสไลด์" : "ดาวน์โหลด"}
                        </>
                      ) : (
                        <>
                          <ExternalLink className="h-4 w-4" />
                          เปิดลิงก์
                        </>
                      )}
                    </Button>
                  </a>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <ResourcePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </>
  );
}
