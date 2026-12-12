"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Wrench,
} from "lucide-react";
import { DiagramBlockReveal } from "@/components/motion/slide-stage";

// จุดเปลี่ยนไฟล์วิดีโอหลักบนหน้าแรก (วางไฟล์ใหม่ไว้ในโฟลเดอร์ public/videos/)
const HERO_VIDEO_SRC = "/videos/skt-math-flythrough.mp4";
const HERO_VIDEO_POSTER = "/videos/skt-math-flythrough-poster.png";

interface FlowchartLandingProps {
  isCaptureMode?: boolean;
}

export function FlowchartLanding({
  isCaptureMode = false,
}: FlowchartLandingProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);

  function handleToggleMute() {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && video.paused) {
      void video.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }

  function handleTogglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }

  function handleFullscreen() {
    const video = videoRef.current;
    if (!video) return;
    if (video.requestFullscreen) {
      void video.requestFullscreen().catch(() => {});
    }
  }

  return (
    <section
      aria-label="SKT Math Academic Cinema Stage"
      className="mx-auto flex min-h-[calc(100vh-68px)] max-w-6xl min-w-0 items-center px-4 py-4 sm:px-6 lg:px-8"
    >
      <DiagramBlockReveal delayMs={0} direction="up" className="w-full min-w-0">
        <div className="diagram-box-royal group relative w-full min-w-0 overflow-hidden bg-[#ECEEEB]">
          {/* Auto-Hide Overlay Header Bar (visible on hover, when paused, or on mobile) */}
          <div
            className={`relative z-20 flex flex-wrap items-center justify-between gap-3 border-b-[1.5px] border-[#2B2D2F] bg-white/95 px-4 py-3 backdrop-blur-sm transition-all duration-300 ease-out sm:px-6 md:absolute md:inset-x-0 md:top-0 ${
              isPlaying && !isCaptureMode
                ? "md:pointer-events-none md:-translate-y-3 md:opacity-0 md:group-hover:pointer-events-auto md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:pointer-events-auto md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100"
                : "md:pointer-events-auto md:translate-y-0 md:opacity-100"
            }`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <span className="decision-block shrink-0 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
                SK-THONBURI • ภาคเรียนที่ 2 / 2569
              </span>
              <h1 className="font-geist truncate text-xl font-bold tracking-tight text-[#1E293B] sm:text-2xl">
                SKT MATH <span className="text-[#1E40AF]">ACADEMIC</span>
              </h1>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                href="/login"
                className="decision-block-royal inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-sm transition-colors hover:bg-[#1D4ED8]"
              >
                <span>เริ่มเข้าสู่บทเรียน</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/tools"
                className="decision-block inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-sm transition-opacity hover:opacity-90"
              >
                <span>สำรวจเครื่องมือ</span>
                <Wrench className="h-4 w-4 text-[#E8C684]" />
              </Link>
            </div>
          </div>

          {/* Full-Bleed 12-Column Video Stage (fits cleanly in 1 desktop viewport) */}
          <div className="relative aspect-video w-full md:aspect-auto md:h-[min(78vh,740px)]">
            {isCaptureMode ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={HERO_VIDEO_POSTER}
                alt="SKT Math Academic 3D Platform Preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <video
                ref={videoRef}
                src={HERO_VIDEO_SRC}
                poster={HERO_VIDEO_POSTER}
                autoPlay
                loop
                muted={isMuted}
                playsInline
                preload="metadata"
                onClick={handleTogglePlay}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="h-full w-full cursor-pointer object-cover"
              />
            )}

            {/* Compact Floating Controls (Bottom-Right, auto-hide on desktop when playing) */}
            {!isCaptureMode ? (
              <div
                className={`absolute right-4 bottom-4 z-20 flex items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white/95 p-1 backdrop-blur-sm transition-all duration-300 ease-out ${
                  isPlaying
                    ? "md:pointer-events-none md:translate-y-2 md:opacity-0 md:group-hover:pointer-events-auto md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:pointer-events-auto md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100"
                    : "md:pointer-events-auto md:translate-y-0 md:opacity-100"
                }`}
              >
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? "เปิดเสียงวิดีโอ" : "ปิดเสียงวิดีโอ"}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-bold text-[#1E293B] transition-colors hover:bg-[#ECEEEB]"
                >
                  {isMuted ? (
                    <>
                      <VolumeX className="h-4 w-4 text-muted-foreground" />
                      <span className="hidden sm:inline">เปิดเสียง</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4 text-[#1E40AF]" />
                      <span className="hidden sm:inline">ปิดเสียง</span>
                    </>
                  )}
                </button>

                <div
                  aria-hidden="true"
                  className="h-4 w-[1px] bg-[#CBD5E1]"
                />

                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? "หยุดวิดีโอ" : "เล่นวิดีโอ"}
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-bold text-[#1E293B] transition-colors hover:bg-[#ECEEEB]"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="h-4 w-4 text-[#1E293B]" />
                      <span className="hidden sm:inline">หยุด</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 text-[#1E40AF]" />
                      <span className="hidden sm:inline">เล่น</span>
                    </>
                  )}
                </button>

                <div
                  aria-hidden="true"
                  className="h-4 w-[1px] bg-[#CBD5E1]"
                />

                <button
                  type="button"
                  onClick={handleFullscreen}
                  aria-label="ขยายเต็มจอ"
                  className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-[2px] px-2.5 py-1 text-xs font-bold text-[#1E293B] transition-colors hover:bg-[#ECEEEB]"
                >
                  <Maximize2 className="h-4 w-4 text-[#1E293B]" />
                  <span className="hidden sm:inline">เต็มจอ</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </DiagramBlockReveal>
    </section>
  );
}
