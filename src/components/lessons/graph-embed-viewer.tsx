"use client";

import React, { useState } from "react";
import { ExternalLink, Maximize2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  validateAndNormalizeGraphUrl,
  type GraphEmbedItem,
} from "@/lib/math/graph-embed";

const IFRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox";

interface GraphEmbedViewerProps {
  embed: GraphEmbedItem;
}

export function GraphEmbedViewer({ embed }: GraphEmbedViewerProps) {
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const mode = embed.displayMode === "compact" ? "compact" : "interactive";
  const check = validateAndNormalizeGraphUrl(embed.url, mode);

  if (!check.valid || !check.embedUrl) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>{check.error ?? "ลิงก์กราฟไม่อยู่ในรายการที่ปลอดภัย"}</span>
      </div>
    );
  }

  const providerLabel = check.provider === "desmos" ? "Desmos" : "GeoGebra";
  const externalHref = check.originalUrl ?? check.embedUrl;

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-card p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-[11px] font-semibold">
            {providerLabel}
          </Badge>
          <h3 className="text-sm font-semibold text-foreground">
            {embed.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setFullscreenOpen(true)}
          >
            <Maximize2 className="h-3.5 w-3.5" />
            ขยายเต็มจอ
          </Button>
          <a
            href={externalHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-primary/35 bg-accent/60 px-2.5 text-xs font-medium text-accent-foreground transition-colors hover:bg-accent"
          >
            <span>
              {check.provider === "desmos"
                ? "เปิดปรับสมการใน Desmos"
                : "เปิดแท็บใหม่"}
            </span>
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Unobstructed interactive iframe with generous height for dragging & sliders */}
      <div className="relative z-0 h-[440px] min-h-[420px] w-full overflow-hidden rounded-lg border bg-white md:h-[520px]">
        <iframe
          src={check.embedUrl}
          title={embed.title}
          className="block h-full w-full border-0"
          sandbox={IFRAME_SANDBOX}
          allow="fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          loading="lazy"
        />
      </div>

      {check.provider === "desmos" ? (
        <p className="text-xs text-muted-foreground">
          ลากจุดบนกราฟเพื่อโต้ตอบ หรือกด &ldquo;เปิดปรับสมการใน Desmos&rdquo; เพื่อแก้ไขสมการ/สไลเดอร์เต็มรูปแบบ
        </p>
      ) : null}

      {embed.caption ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {embed.caption}
        </p>
      ) : null}

      <Dialog
        open={fullscreenOpen}
        onOpenChange={setFullscreenOpen}
        maxWidthClassName="max-w-5xl"
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Badge variant="secondary">{providerLabel}</Badge>
              <span>{embed.title}</span>
            </DialogTitle>
          </DialogHeader>
          <div className="relative z-0 h-[76vh] min-h-[480px] w-full overflow-hidden rounded-lg border bg-white">
            <iframe
              src={check.embedUrl}
              title={`${embed.title} (เต็มจอ)`}
              className="block h-full w-full border-0"
              sandbox={IFRAME_SANDBOX}
              allow="fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
          {embed.caption ? (
            <p className="text-xs text-muted-foreground">{embed.caption}</p>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
