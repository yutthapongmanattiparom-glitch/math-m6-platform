"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  MonitorPlay,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { SafeEmbedFrame } from "@/components/lessons/safe-embed-frame";
import { MathContent } from "@/components/math/math-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface PresentationViewerProps {
  lessonId: string;
  lessonTitle: string;
  topicTitle: string;
  trackLabel: string;
  contentMdLatex: string;
  interactiveEmbedUrl: string | null;
}

type FontScale = "sm" | "md" | "lg";

const FONT_SCALE_CLASSES: Record<FontScale, string> = {
  sm: "text-lg sm:text-xl",
  md: "text-xl sm:text-2xl",
  lg: "text-2xl sm:text-3xl",
};

function splitSlides(content: string): string[] {
  const normalized = content.replace(/\r\n/g, "\n");
  const rawSlides = normalized
    .split(/\n---\n/g)
    .map((slide) => slide.trim())
    .filter((slide) => slide.length > 0);

  return rawSlides.length > 0 ? rawSlides : [normalized];
}

export function PresentationViewer({
  lessonId,
  lessonTitle,
  topicTitle,
  trackLabel,
  contentMdLatex,
  interactiveEmbedUrl,
}: PresentationViewerProps) {
  const router = useRouter();
  const slides = useMemo(() => splitSlides(contentMdLatex), [contentMdLatex]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fontScale, setFontScale] = useState<FontScale>("md");
  const [showEmbed, setShowEmbed] = useState(false);

  const exitPresentation = useCallback(() => {
    router.push(`/teacher/lessons/${lessonId}/edit`);
  }, [lessonId, router]);

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => Math.min(slides.length - 1, prev + 1));
  }, [slides.length]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        exitPresentation();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exitPresentation, goNext, goPrev]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-white text-slate-900">
      {/* แถบควบคุมด้านบนแบบเรียบง่าย */}
      <div className="flex items-center justify-between gap-4 border-b bg-slate-50/90 px-6 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Badge variant="outline">{trackLabel}</Badge>
            <span className="truncate text-sm text-muted-foreground">
              {topicTitle}
            </span>
          </div>
          <h1 className="truncate text-lg font-bold text-slate-900 sm:text-xl">
            {lessonTitle}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1 rounded-lg border bg-white p-1 sm:flex">
            <SlidersHorizontal className="mx-1.5 h-3.5 w-3.5 text-muted-foreground" />
            {(
              [
                { key: "sm", label: "เล็ก" },
                { key: "md", label: "กลาง" },
                { key: "lg", label: "ใหญ่" },
              ] as const
            ).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setFontScale(option.key)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition cursor-pointer",
                  fontScale === option.key
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted"
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {interactiveEmbedUrl && (
            <Button
              type="button"
              variant={showEmbed ? "default" : "outline"}
              size="sm"
              onClick={() => setShowEmbed((prev) => !prev)}
            >
              <MonitorPlay className="h-4 w-4" />
              <span>{showEmbed ? "ดูเนื้อหาสไลด์" : "เปิดสื่อกราฟ"}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={exitPresentation}
            title="กด Esc เพื่อออกจากโหมดนำเสนอ"
          >
            <X className="h-4 w-4" />
            <span>ออก (Esc)</span>
          </Button>
        </div>
      </div>

      {/* พื้นที่ฉายโปรเจกเตอร์ */}
      <div className="flex-1 overflow-y-auto px-6 py-8 sm:px-12 lg:px-20">
        <div className="mx-auto max-w-5xl">
          {showEmbed && interactiveEmbedUrl ? (
            <SafeEmbedFrame url={interactiveEmbedUrl} title={lessonTitle} />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs sm:p-12">
              <MathContent
                content={slides[currentIndex] ?? ""}
                className={cn(
                  "space-y-4 leading-relaxed [&_.katex]:text-[1.15em]",
                  FONT_SCALE_CLASSES[fontScale]
                )}
              />
            </div>
          )}
        </div>
      </div>

      {/* แถบเลื่อนสไลด์ด้านล่าง */}
      <div className="flex items-center justify-between border-t bg-slate-50 px-6 py-3">
        <p className="text-xs text-muted-foreground">
          ใช้ปุ่มลูกศร ← / → เพื่อเปลี่ยนสไลด์ และกด Esc เพื่อออก
        </p>

        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={goPrev}
            disabled={currentIndex === 0 || showEmbed}
          >
            <ChevronLeft className="h-4 w-4" />
            <span>ก่อนหน้า</span>
          </Button>
          <span className="min-w-20 text-center text-sm font-medium">
            สไลด์ {currentIndex + 1} / {slides.length}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={goNext}
            disabled={currentIndex === slides.length - 1 || showEmbed}
          >
            <span>ถัดไป</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
