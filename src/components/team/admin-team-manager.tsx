"use client";

import React, { useState, useTransition } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  Plus,
  Save,
  Trash2,
  Upload,
  Users,
  XCircle,
} from "lucide-react";
import { saveTeamContentAction } from "@/app/actions/team";
import {
  getMemberInitials,
  getSafeMediaUrl,
  TEAM_CATEGORY_LABELS,
  type TeamConceptItem,
  type TeamMemberCategory,
  type TeamMemberItem,
  type TeamPageContentData,
} from "@/lib/team/team-helpers";

interface AdminTeamManagerProps {
  initialContent: TeamPageContentData;
}

export function AdminTeamManager({ initialContent }: AdminTeamManagerProps) {
  const [heroBadge, setHeroBadge] = useState(initialContent.hero_badge);
  const [heroTitle, setHeroTitle] = useState(initialContent.hero_title);
  const [heroSubtitle, setHeroSubtitle] = useState(initialContent.hero_subtitle);
  const [videoUrl, setVideoUrl] = useState(initialContent.video_url);
  const [videoPosterUrl, setVideoPosterUrl] = useState(
    initialContent.video_poster_url
  );
  const [messageTitle, setMessageTitle] = useState(initialContent.message_title);
  const [messageBody, setMessageBody] = useState(initialContent.message_body);
  const [messageSignature, setMessageSignature] = useState(
    initialContent.message_signature
  );
  const [concepts, setConcepts] = useState<TeamConceptItem[]>(
    initialContent.concepts.length >= 3
      ? initialContent.concepts.slice(0, 3)
      : [
          ...initialContent.concepts,
          ...Array.from(
            { length: Math.max(0, 3 - initialContent.concepts.length) },
            (_, idx) => ({
              code: String(initialContent.concepts.length + idx + 1).padStart(
                2,
                "0"
              ),
              title: "",
              description: "",
            })
          ),
        ]
  );
  const [members, setMembers] = useState<TeamMemberItem[]>(
    initialContent.members
  );

  const [isPending, startTransition] = useTransition();
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleUploadMedia(
    file: File,
    kind: "image" | "video",
    targetKey: string,
    onSuccess: (url: string) => void
  ) {
    setFeedback(null);
    setUploadingTarget(targetKey);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", kind);

      const res = await fetch("/api/admin/team/upload-media", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as { mediaUrl?: string; error?: string };

      if (!res.ok || !json.mediaUrl) {
        setFeedback({
          type: "error",
          message: json.error ?? "ไม่สามารถอัปโหลดไฟล์ได้",
        });
        return;
      }

      onSuccess(json.mediaUrl);
      setFeedback({
        type: "success",
        message: "อัปโหลดไฟล์สำเร็จแล้ว อย่าลืมกดปุ่ม 'บันทึกข้อมูลทั้งหมด' เพื่อเผยแพร่",
      });
    } catch {
      setFeedback({
        type: "error",
        message: "เกิดข้อผิดพลาดระหว่างอัปโหลดไฟล์ กรุณาลองใหม่อีกครั้ง",
      });
    } finally {
      setUploadingTarget(null);
    }
  }

  function handleConceptChange(
    index: number,
    field: keyof TeamConceptItem,
    value: string
  ) {
    setConcepts((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  }

  function handleAddMember(category: TeamMemberCategory) {
    const newId = `member-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setMembers((prev) => [
      ...prev,
      {
        id: newId,
        name: "",
        role: "",
        category,
        responsibility: "",
        avatarUrl: "",
        order: prev.length + 1,
      },
    ]);
  }

  function handleMemberChange(
    id: string,
    field: keyof TeamMemberItem,
    value: string
  ) {
    setMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, [field]: value } : m))
    );
  }

  function handleMoveMember(index: number, direction: -1 | 1) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= members.length) return;
    setMembers((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      if (!moved) return prev;
      next.splice(targetIndex, 0, moved);
      return next.map((m, i) => ({ ...m, order: i + 1 }));
    });
  }

  function handleDeleteMember(id: string) {
    setMembers((prev) =>
      prev.filter((m) => m.id !== id).map((m, i) => ({ ...m, order: i + 1 }))
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const result = await saveTeamContentAction({
        hero_badge: heroBadge,
        hero_title: heroTitle,
        hero_subtitle: heroSubtitle,
        video_url: videoUrl,
        video_poster_url: videoPosterUrl,
        message_title: messageTitle,
        message_body: messageBody,
        message_signature: messageSignature,
        concepts: concepts.map((c, idx) => ({
          code: c.code.trim() || String(idx + 1).padStart(2, "0"),
          title: c.title,
          description: c.description,
        })),
        members: members.map((m, idx) => ({
          ...m,
          order: idx + 1,
        })),
      });

      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ไม่สามารถบันทึกข้อมูลได้",
        });
        return;
      }

      setFeedback({
        type: "success",
        message: "บันทึกข้อมูลหน้าคณะผู้จัดทำเรียบร้อยแล้ว (อัปเดตบน /team ทันที)",
      });
    });
  }

  const safePreviewVideo = getSafeMediaUrl(videoUrl);
  const safePreviewPoster = getSafeMediaUrl(videoPosterUrl);

  return (
    <form onSubmit={handleSubmit} className="min-w-0 space-y-6">
      {/* Status Feedback Banner */}
      {feedback ? (
        <div
          role="status"
          className={`flex items-start gap-3 rounded-[3px] border-[1.5px] p-4 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-700 bg-emerald-50 text-emerald-950"
              : "border-rose-700 bg-rose-50 text-rose-950"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
          ) : (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
          )}
          <p>{feedback.message}</p>
        </div>
      ) : null}

      {/* ===================================================================
       * SECTION 1: Hero & Motion Graphic Video Settings
       * =================================================================== */}
      <section className="diagram-box-royal overflow-hidden bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-[1.5px] border-[#2B2D2F] bg-[#E8C684] px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
            <Film className="h-4 w-4" />
            <span>ส่วนที่ 1 • หัวข้อหน้าและวิดีโอ Motion Graphic</span>
          </div>
          <span className="font-geist text-xs font-bold text-[#1E293B]">
            SECTION 01
          </span>
        </div>

        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-[#1E293B]">
                ป้ายกำกับด้านบน (Badge)
              </label>
              <input
                type="text"
                value={heroBadge}
                onChange={(e) => setHeroBadge(e.target.value)}
                required
                className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                placeholder="TEAM & DEVELOPERS • ภาคเรียนที่ 2 / 2569"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-[#1E293B]">
                หัวข้อหลักของหน้า
              </label>
              <input
                type="text"
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                required
                className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                placeholder="คณะผู้จัดทำและพัฒนาแพลตฟอร์ม SKT Math Academic"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-[#1E293B]">
                คำโปรยย่อย
              </label>
              <textarea
                rows={2}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
                className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                placeholder="คำอธิบายสั้นๆ ใต้หัวข้อหลัก"
              />
            </div>

            {/* Video URL + Upload */}
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-[#1E293B]">
                ลิงก์หรือไฟล์วิดีโอ Motion Graphic (MP4 / WebM)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  required
                  className="min-w-0 flex-1 rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-2 font-mono text-xs focus:border-[#1E40AF] focus:outline-none"
                  placeholder="/videos/skt-team-motion.mp4 หรือ https://..."
                />
                <label className="decision-block inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs transition-opacity hover:opacity-90">
                  {uploadingTarget === "video" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5 text-[#E8C684]" />
                  )}
                  <span>อัปโหลดวิดีโอ</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm"
                    className="hidden"
                    disabled={uploadingTarget !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleUploadMedia(file, "video", "video", (url) =>
                          setVideoUrl(url)
                        );
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                ค่าเริ่มต้นคือ <code>/videos/skt-team-motion.mp4</code> รองรับทั้งวาง URL ภายนอกหรืออัปโหลดไฟล์ขนาดไม่เกิน 25 MB
              </p>
            </div>

            {/* Poster URL + Upload */}
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-[#1E293B]">
                ภาพปกวิดีโอ (Poster)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={videoPosterUrl}
                  onChange={(e) => setVideoPosterUrl(e.target.value)}
                  className="min-w-0 flex-1 rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-2 font-mono text-xs focus:border-[#1E40AF] focus:outline-none"
                  placeholder="/videos/skt-math-flythrough-poster.png หรือ https://..."
                />
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white px-3 py-1.5 text-xs font-bold text-[#1E293B] transition-colors hover:bg-[#ECEEEB]">
                  {uploadingTarget === "poster" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ImageIcon className="h-3.5 w-3.5 text-[#1E40AF]" />
                  )}
                  <span>อัปโหลดภาพปก</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingTarget !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleUploadMedia(file, "image", "poster", (url) =>
                          setVideoPosterUrl(url)
                        );
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Live Video Preview */}
          <div className="flex flex-col justify-between lg:col-span-5">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                ตัวอย่างการแสดงผลวิดีโอ (Preview)
              </p>
              <div className="aspect-video w-full overflow-hidden rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-[#ECEEEB]">
                {safePreviewVideo ? (
                  <video
                    key={safePreviewVideo}
                    src={safePreviewVideo}
                    poster={safePreviewPoster ?? undefined}
                    muted
                    controls
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    ยังไม่ได้ระบุลิงก์วิดีโอ
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
       * SECTION 2: Message from Team & 3 Development Concepts
       * =================================================================== */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* Message Editor */}
        <div className="diagram-box overflow-hidden bg-white lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[#2B2D2F] bg-[#E8C684] px-5 py-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
              <FolderOpen className="h-4 w-4" />
              <span>ส่วนที่ 2A • สารจากคณะผู้จัดทำ</span>
            </div>
          </div>

          <div className="space-y-4 p-5">
            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-[#1E293B]">
                หัวข้อกล่องสาร
              </label>
              <input
                type="text"
                value={messageTitle}
                onChange={(e) => setMessageTitle(e.target.value)}
                required
                className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-[#1E293B]">
                เนื้อหาสารจากคณะผู้จัดทำ
              </label>
              <textarea
                rows={7}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                required
                className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-2 text-sm leading-relaxed focus:border-[#1E40AF] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-bold text-[#1E293B]">
                ข้อความลงนามปิดท้าย
              </label>
              <input
                type="text"
                value={messageSignature}
                onChange={(e) => setMessageSignature(e.target.value)}
                className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 3 Concepts Editor */}
        <div className="diagram-box overflow-hidden bg-white lg:col-span-6">
          <div className="flex items-center justify-between gap-2 border-b-[1.5px] border-[#2B2D2F] bg-[#E8C684] px-5 py-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
              <Lightbulb className="h-4 w-4" />
              <span>ส่วนที่ 2B • 3 แนวคิดหลักในการพัฒนา</span>
            </div>
          </div>

          <div className="space-y-4 p-5">
            {concepts.map((concept, idx) => (
              <div
                key={idx}
                className="rounded-[3px] border-[1.5px] border-[#CBD5E1] bg-[#ECEEEB]/45 p-3.5"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="decision-block inline-flex h-6 min-w-[30px] items-center justify-center px-1.5 font-geist text-xs">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="text-xs font-bold text-[#1E293B]">
                    แนวคิดข้อที่ {idx + 1}
                  </span>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={concept.title}
                    onChange={(e) =>
                      handleConceptChange(idx, "title", e.target.value)
                    }
                    required
                    placeholder="หัวข้อแนวคิด"
                    className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-1.5 text-sm font-semibold focus:border-[#1E40AF] focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={concept.description}
                    onChange={(e) =>
                      handleConceptChange(idx, "description", e.target.value)
                    }
                    required
                    placeholder="คำอธิบายแนวคิดอย่างกระชับ"
                    className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-1.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================
       * SECTION 3: Team Directory Manager (Advisors & Developers)
       * =================================================================== */}
      <section className="diagram-box-royal overflow-hidden bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b-[1.5px] border-[#2B2D2F] bg-[#E8C684] px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
            <Users className="h-4 w-4" />
            <span>ส่วนที่ 3 • ทำเนียบคณะผู้จัดทำและครูที่ปรึกษา ({members.length} รายการ)</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddMember("advisor")}
              className="decision-block inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1 text-xs transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5 text-[#E8C684]" />
              <span>เพิ่มครูที่ปรึกษา</span>
            </button>
            <button
              type="button"
              onClick={() => handleAddMember("developer")}
              className="decision-block-royal inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1 text-xs transition-colors hover:bg-[#1D4ED8]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>เพิ่มคณะผู้จัดทำ</span>
            </button>
          </div>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          {members.length === 0 ? (
            <div className="rounded-[3px] border border-dashed border-[#2B2D2F]/40 px-6 py-10 text-center text-sm text-muted-foreground">
              ยังไม่มีรายชื่อสมาชิก กรุณากดปุ่ม &ldquo;เพิ่มครูที่ปรึกษา&rdquo; หรือ &ldquo;เพิ่มคณะผู้จัดทำ&rdquo; ด้านบน
            </div>
          ) : (
            members.map((member, index) => {
              const safeAvatar = getSafeMediaUrl(member.avatarUrl);
              const uploadKey = `avatar-${member.id}`;

              return (
                <div
                  key={member.id}
                  className="rounded-[3px] border-[1.5px] border-[#2B2D2F]/50 bg-[#ECEEEB]/35 p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD5E1] pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="decision-block px-2 py-0.5 font-geist text-xs">
                        #{index + 1}
                      </span>
                      <span
                        className={`rounded-[3px] px-2 py-0.5 text-xs font-bold ${
                          member.category === "advisor"
                            ? "bg-[#2B2D2F] text-[#E8C684]"
                            : "bg-[#1E40AF] text-white"
                        }`}
                      >
                        {TEAM_CATEGORY_LABELS[member.category]}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleMoveMember(index, -1)}
                        disabled={index === 0}
                        aria-label="เลื่อนขึ้น"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] border border-[#2B2D2F]/40 bg-white text-[#1E293B] hover:bg-[#ECEEEB] disabled:opacity-40"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveMember(index, 1)}
                        disabled={index === members.length - 1}
                        aria-label="เลื่อนลง"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[3px] border border-[#2B2D2F]/40 bg-white text-[#1E293B] hover:bg-[#ECEEEB] disabled:opacity-40"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMember(member.id)}
                        aria-label="ลบสมาชิก"
                        className="inline-flex h-8 items-center gap-1 rounded-[3px] border border-rose-600/50 bg-white px-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>ลบ</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-12">
                    {/* Avatar Preview */}
                    <div className="flex flex-col items-center gap-2 md:col-span-2">
                      {safeAvatar ? (
                        <div className="h-20 w-20 overflow-hidden rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={safeAvatar}
                            alt={member.name || "Avatar preview"}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="flex h-20 w-20 items-center justify-center rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white font-geist text-lg font-bold text-[#1E40AF]">
                          {getMemberInitials(member.name || "ส")}
                        </div>
                      )}

                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-[3px] border border-[#2B2D2F] bg-white px-2 py-1 text-[11px] font-bold text-[#1E293B] hover:bg-[#ECEEEB]">
                        {uploadingTarget === uploadKey ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Upload className="h-3 w-3 text-[#1E40AF]" />
                        )}
                        <span>อัปโหลดรูป</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingTarget !== null}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              void handleUploadMedia(
                                file,
                                "image",
                                uploadKey,
                                (url) =>
                                  handleMemberChange(member.id, "avatarUrl", url)
                              );
                            }
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>

                    {/* Member Fields */}
                    <div className="grid gap-3 sm:grid-cols-2 md:col-span-10">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#1E293B]">
                          ชื่อ-นามสกุล *
                        </label>
                        <input
                          type="text"
                          value={member.name}
                          onChange={(e) =>
                            handleMemberChange(member.id, "name", e.target.value)
                          }
                          required
                          placeholder="เช่น ครูสมชาย ใจดี"
                          className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-1.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#1E293B]">
                          หมวดหมู่ *
                        </label>
                        <select
                          value={member.category}
                          onChange={(e) =>
                            handleMemberChange(
                              member.id,
                              "category",
                              e.target.value
                            )
                          }
                          className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-1.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                        >
                          <option value="advisor">
                            {TEAM_CATEGORY_LABELS.advisor}
                          </option>
                          <option value="developer">
                            {TEAM_CATEGORY_LABELS.developer}
                          </option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#1E293B]">
                          ตำแหน่ง / บทบาท *
                        </label>
                        <input
                          type="text"
                          value={member.role}
                          onChange={(e) =>
                            handleMemberChange(member.id, "role", e.target.value)
                          }
                          required
                          placeholder="เช่น ที่ปรึกษาโครงการ / Full-Stack Developer"
                          className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-1.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-[#1E293B]">
                          ลิงก์รูปโปรไฟล์ (ไม่บังคับ)
                        </label>
                        <input
                          type="text"
                          value={member.avatarUrl}
                          onChange={(e) =>
                            handleMemberChange(
                              member.id,
                              "avatarUrl",
                              e.target.value
                            )
                          }
                          placeholder="/images/... หรือ https://..."
                          className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-1.5 font-mono text-xs focus:border-[#1E40AF] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="block text-xs font-bold text-[#1E293B]">
                          หน้าที่รับผิดชอบ (Tag)
                        </label>
                        <input
                          type="text"
                          value={member.responsibility}
                          onChange={(e) =>
                            handleMemberChange(
                              member.id,
                              "responsibility",
                              e.target.value
                            )
                          }
                          placeholder="เช่น ออกแบบระบบสมุดคะแนน 30-20-20-30 และคลังข้อสอบ"
                          className="w-full rounded-[3px] border-[1.5px] border-[#2B2D2F]/40 bg-white px-3 py-1.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Bottom Save Bar */}
      <div className="diagram-box flex flex-wrap items-center justify-between gap-4 bg-white p-4 sm:px-6">
        <p className="text-xs text-muted-foreground sm:text-sm">
          ตรวจสอบข้อมูลให้ครบถ้วนแล้วกดบันทึก ระบบจะอัปเดตหน้าสาธารณะ{" "}
          <code className="font-mono font-semibold text-[#1E40AF]">/team</code>{" "}
          ทันที
        </p>

        <button
          type="submit"
          disabled={isPending || uploadingTarget !== null}
          className="decision-block-royal inline-flex min-h-[44px] items-center gap-2 px-6 py-2.5 text-sm transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>กำลังบันทึก...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>บันทึกข้อมูลทั้งหมด</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
