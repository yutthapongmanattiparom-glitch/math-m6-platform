"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  Code2,
  FolderOpen,
  Lightbulb,
  Maximize2,
  Pause,
  Play,
  Settings,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  DiagramBlockReveal,
  DottedConnector,
} from "@/components/motion/slide-stage";
import {
  getMemberInitials,
  getSafeMediaUrl,
  TEAM_CATEGORY_LABELS,
  type TeamMemberItem,
  type TeamPageContentData,
} from "@/lib/team/team-helpers";

interface TeamShowcaseViewProps {
  content: TeamPageContentData;
  isAdmin: boolean;
}

function MemberCard({
  member,
  accent,
}: {
  member: TeamMemberItem;
  accent: "charcoal" | "royal";
}) {
  const safeAvatar = getSafeMediaUrl(member.avatarUrl);
  const initials = getMemberInitials(member.name);

  return (
    <article className="diagram-box flex min-w-0 flex-col justify-between p-5 transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#1E293B]">
      <div className="flex items-start gap-4">
        {safeAvatar ? (
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-[#ECEEEB]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeAvatar}
              alt={`รูปโปรไฟล์ ${member.name}`}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div
            className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] border-[#2B2D2F] font-geist text-xl font-bold ${
              accent === "royal"
                ? "bg-[#EFF6FF] text-[#1E40AF]"
                : "bg-[#E8C684]/55 text-[#1E293B]"
            }`}
          >
            {initials}
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold leading-snug text-[#1E293B] sm:text-lg">
            {member.name}
          </h3>
          {member.role ? (
            <p
              className={`mt-1 text-sm font-semibold ${
                accent === "royal" ? "text-[#1E40AF]" : "text-[#2B2D2F]"
              }`}
            >
              {member.role}
            </p>
          ) : null}
        </div>
      </div>

      {member.responsibility ? (
        <div className="mt-4 border-t border-[#CBD5E1] pt-3">
          <span className="inline-block rounded-[3px] border border-[#2B2D2F]/25 bg-[#ECEEEB]/80 px-2.5 py-1 text-[13px] font-medium leading-relaxed text-[#1E293B]">
            {member.responsibility}
          </span>
        </div>
      ) : null}
    </article>
  );
}

export function TeamShowcaseView({ content, isAdmin }: TeamShowcaseViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);

  const safeVideoSrc =
    getSafeMediaUrl(content.video_url) ?? "/videos/skt-team-motion.mp4";
  const safePosterSrc =
    getSafeMediaUrl(content.video_poster_url) ??
    "/videos/skt-math-flythrough-poster.png";

  const advisors = content.members
    .filter((m) => m.category === "advisor")
    .sort((a, b) => a.order - b.order);

  const developers = content.members
    .filter((m) => m.category === "developer")
    .sort((a, b) => a.order - b.order);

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
    <div className="min-w-0 space-y-2 pb-12">
      {/* ===================================================================
       * SECTION 1: Full-Width 12-Column Motion Graphic Video Showcase
       * =================================================================== */}
      <DiagramBlockReveal delayMs={0} direction="up">
        <section className="diagram-box-royal group relative min-w-0 overflow-hidden bg-[#ECEEEB]">
          {/* Auto-Hide Single-Row Compact Header Bar (visible on hover, when paused, or on mobile) */}
          <div
            className={`relative z-20 flex flex-wrap items-center justify-between gap-3 border-b-[1.5px] border-[#2B2D2F] bg-white/95 px-4 py-2.5 backdrop-blur-sm transition-all duration-300 ease-out sm:px-5 md:absolute md:inset-x-0 md:top-0 ${
              isPlaying
                ? "md:pointer-events-none md:-translate-y-3 md:opacity-0 md:group-hover:pointer-events-auto md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:pointer-events-auto md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100"
                : "md:pointer-events-auto md:translate-y-0 md:opacity-100"
            }`}
          >
            <span className="decision-block inline-flex items-center gap-2 px-2.5 py-1 font-geist text-xs uppercase tracking-wider">
              <Users className="h-3.5 w-3.5 text-[#E8C684]" />
              <span>{content.hero_badge}</span>
            </span>

            {isAdmin ? (
              <Link
                href="/admin/team"
                className="decision-block-royal inline-flex min-h-[36px] shrink-0 items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm transition-colors hover:bg-[#1D4ED8]"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>แก้ไขหน้าคณะผู้จัดทำ</span>
              </Link>
            ) : null}
          </div>

          {/* Full-Bleed Video Stage */}
          <div className="relative aspect-video w-full md:aspect-auto md:h-[min(70vh,640px)]">
            <video
              ref={videoRef}
              src={safeVideoSrc}
              poster={safePosterSrc}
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

            {/* Bottom-Right Floating Controls (auto-hide on desktop when playing) */}
            <div
              className={`absolute right-4 bottom-4 z-20 flex items-center gap-2 transition-all duration-300 ease-out ${
                isPlaying
                  ? "md:pointer-events-none md:translate-y-2 md:opacity-0 md:group-hover:pointer-events-auto md:group-hover:translate-y-0 md:group-hover:opacity-100 md:group-focus-within:pointer-events-auto md:group-focus-within:translate-y-0 md:group-focus-within:opacity-100"
                  : "md:pointer-events-auto md:translate-y-0 md:opacity-100"
              }`}
            >
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? "เปิดเสียงวิดีโอ" : "ปิดเสียงวิดีโอ"}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white/95 px-3 py-1.5 text-xs font-bold text-[#1E293B] backdrop-blur-xs transition-colors hover:bg-[#E8C684]"
              >
                {isMuted ? (
                  <>
                    <VolumeX className="h-4 w-4 text-[#1E40AF]" />
                    <span className="hidden sm:inline">เปิดเสียง</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4 text-[#1E40AF]" />
                    <span className="hidden sm:inline">ปิดเสียง</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? "หยุดเล่นชั่วคราว" : "เล่นวิดีโอต่อ"}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white/95 px-3 py-1.5 text-xs font-bold text-[#1E293B] backdrop-blur-xs transition-colors hover:bg-[#E8C684]"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4 text-[#2B2D2F]" />
                    <span className="hidden sm:inline">หยุด</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 text-[#1E40AF]" />
                    <span className="hidden sm:inline">เล่น</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleFullscreen}
                aria-label="ขยายเต็มจอ"
                className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-[#2B2D2F]/95 px-2.5 py-1.5 text-white transition-colors hover:bg-[#1E40AF]"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>
      </DiagramBlockReveal>

      <DottedConnector direction="down" />

      {/* ===================================================================
       * SECTION 2: Message from Team (Folder Accent) & 3 Development Concepts
       * =================================================================== */}
      <DiagramBlockReveal delayMs={80} direction="up">
        <section className="grid min-w-0 gap-6 lg:grid-cols-12">
          {/* Left 7 Cols: Folder Accent Block — สารจากคณะผู้จัดทำ */}
          <div className="min-w-0 lg:col-span-7">
            <div className="folder-tab-notch">
              <FolderOpen className="h-3.5 w-3.5" />
              <span>EDITORIAL MESSAGE • สารจากทีมพัฒนา</span>
            </div>
            <div className="folder-accent-block flex h-[calc(100%-30px)] flex-col justify-between p-6 sm:p-7">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-xl font-bold tracking-tight text-[#1E293B] sm:text-2xl">
                    {content.message_title}
                  </h2>
                  <span
                    aria-hidden="true"
                    className="select-none font-serif text-5xl leading-none font-bold text-[#1E293B]/30"
                  >
                    &ldquo;
                  </span>
                </div>

                <div className="mt-4 space-y-3 whitespace-pre-line text-[15px] leading-[1.85] text-[#1E293B]">
                  {content.message_body}
                </div>
              </div>

              {content.message_signature ? (
                <div className="mt-6 border-t-[1.5px] border-[#2B2D2F]/35 pt-4">
                  <p className="text-sm font-bold text-[#1E293B]">
                    — {content.message_signature}
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {/* Right 5 Cols: 3 Core Development Concepts */}
          <div className="diagram-box flex min-w-0 flex-col justify-between p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[#CBD5E1] pb-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#2B2D2F] bg-white text-[#1E40AF]">
                    <Lightbulb className="h-4 w-4" />
                  </span>
                  <h2 className="text-base font-bold text-[#1E293B] sm:text-lg">
                    3 แนวคิดหลักในการพัฒนา
                  </h2>
                </div>
                <span className="font-geist text-xs font-bold text-[#1E40AF]">
                  CORE PILLARS
                </span>
              </div>

              <ol className="mt-4 space-y-3.5">
                {content.concepts.map((concept, idx) => (
                  <li
                    key={`${concept.code}-${idx}`}
                    className="rounded-[3px] border-[1.5px] border-[#CBD5E1] bg-[#ECEEEB]/45 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="decision-block inline-flex h-7 min-w-[34px] shrink-0 items-center justify-center px-1.5 font-geist text-xs">
                        {concept.code || String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-bold text-[#1E293B]">
                          {concept.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {concept.description}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </DiagramBlockReveal>

      <DottedConnector direction="down" />

      {/* ===================================================================
       * SECTION 3: Team Directory (Advisors & Developers)
       * =================================================================== */}
      <DiagramBlockReveal delayMs={140} direction="up">
        <section className="min-w-0 space-y-8">
          {/* Category 1: Advisors */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="decision-block inline-flex items-center gap-2 px-3.5 py-1.5 text-sm">
                <Award className="h-4 w-4 text-[#E8C684]" />
                <span>{TEAM_CATEGORY_LABELS.advisor}</span>
              </div>
              <span className="font-geist text-xs font-bold text-muted-foreground">
                {advisors.length} MEMBERS
              </span>
            </div>

            {advisors.length === 0 ? (
              <div className="diagram-box px-6 py-8 text-center text-sm text-muted-foreground">
                ยังไม่มีรายชื่อครูที่ปรึกษาในระบบ
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {advisors.map((member) => (
                  <MemberCard
                    key={member.id}
                    member={member}
                    accent="charcoal"
                  />
                ))}
              </div>
            )}
          </div>

          {/* Category 2: Developers */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="decision-block-royal inline-flex items-center gap-2 px-3.5 py-1.5 text-sm">
                <Code2 className="h-4 w-4 text-[#E8C684]" />
                <span>{TEAM_CATEGORY_LABELS.developer}</span>
              </div>
              <span className="font-geist text-xs font-bold text-[#1E40AF]">
                {developers.length} MEMBERS
              </span>
            </div>

            {developers.length === 0 ? (
              <div className="diagram-box px-6 py-8 text-center text-sm text-muted-foreground">
                ยังไม่มีรายชื่อคณะผู้จัดทำและผู้พัฒนาในระบบ
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {developers.map((member) => (
                  <MemberCard
                    key={member.id}
                    member={member}
                    accent="royal"
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      </DiagramBlockReveal>
    </div>
  );
}
