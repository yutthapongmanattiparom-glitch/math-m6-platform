"use client";

import React, { useRef, useState } from "react";
import {
  Maximize2,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";

interface LandingVideoShowcaseProps {
  isCaptureMode?: boolean;
  compact?: boolean;
}

export function LandingVideoShowcase({
  isCaptureMode = false,
  compact = false,
}: LandingVideoShowcaseProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);

  function handleToggleMute() {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      void video.play().catch(() => {});
    }
  }

  function handleReplay() {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    void video.play().catch(() => {});
  }

  function handleFullscreen() {
    const video = videoRef.current;
    if (!video) return;
    if (video.requestFullscreen) {
      void video.requestFullscreen().catch(() => {});
    }
  }

  // During ?capture=1, show static poster in compact mode or omit in standalone mode
  if (isCaptureMode) {
    if (compact) {
      return (
        <div className="relative aspect-[5/4] w-full bg-[#f6f8fa]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/videos/skt-math-flythrough-poster.png"
            alt="SKT Math Academic 3D Platform Preview"
            className="h-full w-full object-cover"
          />
        </div>
      );
    }
    return null;
  }

  if (compact) {
    return (
      <div className="min-w-0 bg-white">
        <div className="relative aspect-[5/4] w-full bg-[#f6f8fa]">
          <video
            ref={videoRef}
            src="/videos/skt-math-flythrough.mp4"
            poster="/videos/skt-math-flythrough-poster.png"
            autoPlay
            loop
            muted={isMuted}
            playsInline
            preload="metadata"
            onClick={handleToggleMute}
            className="h-full w-full cursor-pointer object-cover"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t-[1.5px] border-[#2B2D2F] bg-[#ECEEEB]/60 px-4 py-2.5">
          <span className="font-geist text-xs font-bold uppercase text-[#1E293B]">
            3D FLY-THROUGH • 60FPS
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleMute}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[3px] border border-[#2B2D2F] bg-white px-2.5 py-1 text-xs font-bold text-[#1E293B] hover:bg-[#ECEEEB]"
            >
              {isMuted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  <span>เปิดเสียง</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#1E40AF]" />
                  <span>ปิดเสียง</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[3px] border border-[#2B2D2F] bg-white px-2.5 py-1 text-xs font-bold text-[#1E293B] hover:bg-[#ECEEEB]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>เล่นใหม่</span>
            </button>
            <button
              type="button"
              onClick={handleFullscreen}
              className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[3px] border border-[#2B2D2F] bg-white px-2.5 py-1 text-xs font-bold text-[#1E293B] hover:bg-[#ECEEEB]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>เต็มจอ</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Compact Header Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1E40AF]/25 bg-[#EFF6FF] px-3.5 py-1 text-sm font-semibold text-[#1E40AF]">
            <Sparkles className="h-4 w-4" />
            3D Platform Preview
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            สัมผัสภาพรวมแพลตฟอร์มคณิตศาสตร์ ม.6 แบบ 3 มิติ
          </h2>
          <p className="max-w-3xl text-[15px] leading-relaxed text-muted-foreground">
            ชมตัวอย่างการใช้งานระบบห้องเรียน บทเรียนสมการ KaTeX การเช็คชื่อ และสมุดคะแนน
            สำหรับนักเรียนและครู โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
          </p>
        </div>

        {/* Video Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? "เปิดเสียงวิดีโอ" : "ปิดเสียงวิดีโอ"}
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#CBD5E1] bg-card px-3.5 py-2 text-sm font-semibold text-foreground shadow-2xs transition-colors hover:border-[#1E40AF]/40 hover:bg-[#EFF6FF] hover:text-[#1E40AF]"
          >
            {isMuted ? (
              <>
                <VolumeX className="h-4 w-4 text-muted-foreground" />
                <span>เปิดเสียง</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-[#1E40AF]" />
                <span>ปิดเสียง</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReplay}
            aria-label="เล่นวิดีโอซ้ำตั้งแต่ต้น"
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#CBD5E1] bg-card px-3.5 py-2 text-sm font-semibold text-foreground shadow-2xs transition-colors hover:border-[#1E40AF]/40 hover:bg-secondary"
          >
            <RotateCcw className="h-4 w-4 text-muted-foreground" />
            <span>เล่นใหม่</span>
          </button>

          <button
            type="button"
            onClick={handleFullscreen}
            aria-label="ขยายวิดีโอเต็มจอ"
            className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-[#CBD5E1] bg-card px-3.5 py-2 text-sm font-semibold text-foreground shadow-2xs transition-colors hover:border-[#1E40AF]/40 hover:bg-secondary"
          >
            <Maximize2 className="h-4 w-4 text-muted-foreground" />
            <span>เต็มจอ</span>
          </button>
        </div>
      </div>

      {/* 5:4 Video Frame matching 1440x1152 */}
      <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[#CBD5E1] bg-card shadow-[0_18px_44px_-16px_rgba(30,64,175,0.18)]">
        <div className="relative aspect-[5/4] w-full bg-[#f6f8fa]">
          <video
            ref={videoRef}
            src="/videos/skt-math-flythrough.mp4"
            poster="/videos/skt-math-flythrough-poster.png"
            autoPlay
            loop
            muted={isMuted}
            playsInline
            preload="metadata"
            onClick={handleToggleMute}
            className="h-full w-full cursor-pointer object-cover"
          />

          {/* Subtle interactive sound hint badge */}
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? "แตะเพื่อเปิดเสียง" : "กำลังเปิดเสียง"}
            className="absolute right-4 bottom-4 inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-white/60 bg-slate-900/70 px-3.5 py-1.5 text-[13px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-slate-900/85"
          >
            {isMuted ? (
              <>
                <VolumeX className="h-4 w-4" />
                <span>แตะเพื่อเปิดเสียง</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-sky-300" />
                <span>กำลังเปิดเสียง</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
