"use client";

import React from "react";
import { Download, ExternalLink, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getResourcePreviewInfo } from "@/lib/resources/resource-url";
import type { ResourceFileSourceType } from "@/types/database";

export interface ResourcePreviewTarget {
  title: string;
  subtitle?: string;
  sourceType: ResourceFileSourceType;
  url: string | null;
  proxyUrl: string | null;
  downloadUrl: string | null;
  mimeType: string | null;
  fileName: string | null;
}

interface ResourcePreviewModalProps {
  target: ResourcePreviewTarget | null;
  onClose: () => void;
}

export function ResourcePreviewModal({
  target,
  onClose,
}: ResourcePreviewModalProps) {
  if (!target) {
    return null;
  }

  let previewUrl = "";
  let openUrl = "";
  let renderMode: "iframe" | "image" = "iframe";
  let isSameOriginProxy = false;

  if (target.sourceType === "drive_upload" && target.proxyUrl) {
    previewUrl = target.proxyUrl;
    openUrl = target.proxyUrl;
    renderMode = target.mimeType?.startsWith("image/") ? "image" : "iframe";
    isSameOriginProxy = true;
  } else if (target.url) {
    const info = getResourcePreviewInfo(target.url);
    previewUrl = info.previewUrl;
    openUrl = info.openUrl;
    renderMode = info.renderMode;
  }

  const downloadHref =
    target.sourceType === "drive_upload"
      ? target.downloadUrl ?? target.proxyUrl
      : openUrl;

  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      maxWidthClassName="max-w-5xl"
    >
      <DialogHeader className="pr-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <FileText className="h-5 w-5 shrink-0 text-primary" />
              <span className="truncate">{target.title}</span>
            </DialogTitle>
            {target.subtitle ? (
              <DialogDescription className="mt-1">
                {target.subtitle}
              </DialogDescription>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {openUrl ? (
              <a
                href={openUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button type="button" variant="outline" size="sm">
                  <ExternalLink className="h-4 w-4" />
                  เปิดแท็บใหม่
                </Button>
              </a>
            ) : null}

            {downloadHref ? (
              <a
                href={downloadHref}
                target="_blank"
                rel="noopener noreferrer"
                download={target.fileName ?? undefined}
              >
                <Button type="button" size="sm">
                  <Download className="h-4 w-4" />
                  ดาวน์โหลด
                </Button>
              </a>
            ) : null}
          </div>
        </div>
      </DialogHeader>

      <DialogContent className="mt-4">
        {!previewUrl ? (
          <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border bg-secondary/40 text-sm text-muted-foreground">
            ไม่พบที่อยู่ไฟล์สำหรับแสดงตัวอย่าง
          </div>
        ) : renderMode === "image" ? (
          <div className="flex max-h-[72vh] items-center justify-center overflow-auto rounded-lg border border-border bg-secondary/30 p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={target.title}
              className="max-h-[68vh] w-auto rounded object-contain shadow-sm"
            />
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border bg-white">
            <iframe
              src={previewUrl}
              title={target.title}
              className="h-[72vh] w-full border-0"
              allow="fullscreen"
              sandbox={
                isSameOriginProxy
                  ? undefined
                  : "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
              }
            />
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          หากเอกสารไม่แสดงผลในหน้าต่างนี้ (เช่น เว็บไซต์ต้นทางไม่อนุญาตให้ฝังหน้าจอ) สามารถกดปุ่ม{" "}
          <span className="font-semibold text-foreground">&ldquo;เปิดแท็บใหม่&rdquo;</span>{" "}
          ด้านบนเพื่อเปิดดูได้ทันที
        </p>
      </DialogContent>
    </Dialog>
  );
}
