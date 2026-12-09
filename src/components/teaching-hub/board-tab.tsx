"use client";

import React, { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  HandHelping,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import {
  claimBoardPostAction,
  createBoardCommentAction,
  createBoardPostAction,
  deleteBoardCommentAction,
  deleteBoardPostAction,
  togglePinBoardPostAction,
  unclaimBoardPostAction,
  updateBoardPostAction,
  updateBoardPostStatusAction,
} from "@/app/actions/teaching-hub";
import { MathContent } from "@/components/math/math-content";
import { Button } from "@/components/ui/button";
import {
  BOARD_CATEGORY_META,
  BOARD_STATUS_META,
  SCHOOL_DAYS,
  SCHOOL_PERIODS,
  formatThaiDateTime,
  formatThaiShortDate,
  getBangkokDateParts,
  parseBoardAttachments,
  type BoardAttachment,
  type BoardCommentRow,
  type BoardPostRow,
  type ClassroomOption,
  type LessonOption,
  type TeacherSummary,
  type TimetableSlotRow,
} from "@/lib/teaching-hub/constants";
import { cn } from "@/lib/utils";
import type { TeacherBoardCategory, TeacherBoardStatus } from "@/types/database";

interface BoardTabProps {
  currentUserId: string;
  currentRole: "admin" | "teacher";
  selectedTerm: string;
  teachers: TeacherSummary[];
  classrooms: ClassroomOption[];
  lessons: LessonOption[];
  allSlots: TimetableSlotRow[];
  mySlots: TimetableSlotRow[];
  posts: BoardPostRow[];
  comments: BoardCommentRow[];
  prefillSlot: TimetableSlotRow | null;
  onConsumePrefill: () => void;
}

interface PostFormState {
  id: string | null;
  category: TeacherBoardCategory;
  title: string;
  content: string;
  is_pinned: boolean;
  target_date: string;
  day_of_week: string;
  period_no: string;
  subject_code: string;
  room_label: string;
  building_room: string;
  classroom_id: string;
  lesson_id: string;
  attachments: BoardAttachment[];
}

const INPUT_CLASS =
  "w-full min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20";

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getNextDateForWeekday(dayOfWeek: number, todayIso: string): string {
  const [y, m, d] = todayIso.split("-").map(Number);
  const base = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  const currentJsDay = base.getUTCDay(); // 0=Sun..6=Sat
  const currentIsoDay = currentJsDay === 0 ? 7 : currentJsDay;
  let diff = dayOfWeek - currentIsoDay;
  if (diff < 0) diff += 7;
  base.setUTCDate(base.getUTCDate() + diff);
  const ny = base.getUTCFullYear();
  const nm = String(base.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(base.getUTCDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

export function BoardTab({
  currentUserId,
  currentRole,
  selectedTerm,
  teachers,
  classrooms,
  lessons,
  allSlots,
  mySlots,
  posts,
  comments,
  prefillSlot,
  onConsumePrefill,
}: BoardTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isAdmin = currentRole === "admin";
  const todayInfo = useMemo(() => getBangkokDateParts(), []);

  const [categoryFilter, setCategoryFilter] = useState<
    "all" | TeacherBoardCategory
  >("all");
  const [statusFilter, setStatusFilter] = useState<"all" | TeacherBoardStatus>(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [postForm, setPostForm] = useState<PostFormState | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [expandedComments, setExpandedComments] = useState<
    Record<string, boolean>
  >({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>(
    {}
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const teacherNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of teachers) {
      map.set(t.id, t.full_name);
    }
    return map;
  }, [teachers]);

  const lessonById = useMemo(() => {
    const map = new Map<string, LessonOption>();
    for (const l of lessons) {
      map.set(l.id, l);
    }
    return map;
  }, [lessons]);

  const commentsByPostId = useMemo(() => {
    const map = new Map<string, BoardCommentRow[]>();
    for (const c of comments) {
      const list = map.get(c.post_id) ?? [];
      list.push(c);
      map.set(c.post_id, list);
    }
    return map;
  }, [comments]);

  // Open prefilled form when coming from Timetable "ฝากสอนคาบนี้"
  useEffect(() => {
    if (!prefillSlot) return;
    const dayLabel =
      SCHOOL_DAYS.find((d) => d.dayOfWeek === prefillSlot.day_of_week)
        ?.fullLabel ?? "";
    const suggestedTitle = `ขอฝากสอน${prefillSlot.room_label ? ` ห้อง ${prefillSlot.room_label}` : ""} ${dayLabel} คาบ ${prefillSlot.period_no}`;

    setPostForm({
      id: null,
      category: "substitute_request",
      title: suggestedTitle.trim(),
      content: "",
      is_pinned: false,
      target_date: getNextDateForWeekday(
        prefillSlot.day_of_week,
        todayInfo.isoDate
      ),
      day_of_week: String(prefillSlot.day_of_week),
      period_no: String(prefillSlot.period_no),
      subject_code: prefillSlot.subject_code ?? "",
      room_label: prefillSlot.room_label ?? "",
      building_room: prefillSlot.building_room ?? "",
      classroom_id: prefillSlot.classroom_id ?? "",
      lesson_id: "",
      attachments: [],
    });
    onConsumePrefill();
  }, [prefillSlot, onConsumePrefill, todayInfo.isoDate]);

  // Compute free teachers when day_of_week + period_no are selected in form
  const freeTeachersForSelectedSlot = useMemo(() => {
    if (!postForm) return [];
    const dayNum = Number(postForm.day_of_week);
    const periodNum = Number(postForm.period_no);
    if (
      !Number.isInteger(dayNum) ||
      dayNum < 1 ||
      dayNum > 5 ||
      !Number.isInteger(periodNum) ||
      periodNum < 1 ||
      periodNum > 10
    ) {
      return [];
    }

    const busyIds = new Set<string>();
    for (const slot of allSlots) {
      if (slot.day_of_week === dayNum && slot.period_no === periodNum) {
        busyIds.add(slot.teacher_id);
      }
    }

    return teachers.filter(
      (t) => t.id !== currentUserId && !busyIds.has(t.id)
    );
  }, [postForm, allSlots, teachers, currentUserId]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (categoryFilter !== "all" && post.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== "all" && post.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const authorName = (
        teacherNameById.get(post.author_id) ?? ""
      ).toLowerCase();
      return (
        post.title.toLowerCase().includes(q) ||
        post.content.toLowerCase().includes(q) ||
        (post.room_label ?? "").toLowerCase().includes(q) ||
        (post.subject_code ?? "").toLowerCase().includes(q) ||
        authorName.includes(q)
      );
    });
  }, [posts, categoryFilter, statusFilter, searchQuery, teacherNameById]);

  function openNewPostModal() {
    setFeedback(null);
    setPostForm({
      id: null,
      category: "substitute_request",
      title: "",
      content: "",
      is_pinned: false,
      target_date: todayInfo.isoDate,
      day_of_week: "",
      period_no: "",
      subject_code: "",
      room_label: "",
      building_room: "",
      classroom_id: "",
      lesson_id: "",
      attachments: [],
    });
  }

  function openEditPostModal(post: BoardPostRow) {
    setFeedback(null);
    setPostForm({
      id: post.id,
      category: post.category,
      title: post.title,
      content: post.content,
      is_pinned: post.is_pinned,
      target_date: post.target_date ?? "",
      day_of_week: post.day_of_week ? String(post.day_of_week) : "",
      period_no: post.period_no ? String(post.period_no) : "",
      subject_code: post.subject_code ?? "",
      room_label: post.room_label ?? "",
      building_room: post.building_room ?? "",
      classroom_id: post.classroom_id ?? "",
      lesson_id: post.lesson_id ?? "",
      attachments: parseBoardAttachments(post.attachments),
    });
  }

  function applyMyTimetableSlot(slotId: string) {
    if (!slotId || !postForm) return;
    const slot = mySlots.find((s) => s.id === slotId);
    if (!slot) return;
    const dayLabel =
      SCHOOL_DAYS.find((d) => d.dayOfWeek === slot.day_of_week)?.fullLabel ??
      "";
    const defaultTitle =
      postForm.title.trim() ||
      `ขอฝากสอน${slot.room_label ? ` ห้อง ${slot.room_label}` : ""} ${dayLabel} คาบ ${slot.period_no}`;

    setPostForm((prev) =>
      prev
        ? {
            ...prev,
            title: defaultTitle,
            target_date: getNextDateForWeekday(
              slot.day_of_week,
              todayInfo.isoDate
            ),
            day_of_week: String(slot.day_of_week),
            period_no: String(slot.period_no),
            subject_code: slot.subject_code ?? "",
            room_label: slot.room_label ?? "",
            building_room: slot.building_room ?? "",
            classroom_id: slot.classroom_id ?? "",
          }
        : prev
    );
  }

  async function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !postForm) return;

    if (file.size > 15 * 1024 * 1024) {
      setFeedback({ type: "error", message: "ขนาดไฟล์แนบต้องไม่เกิน 15 MB" });
      return;
    }

    setUploadingFile(true);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/teacher/teaching-hub/upload", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        fileId?: string;
        name?: string;
        mimeType?: string;
        size?: number;
        error?: string;
      };

      if (!response.ok || !payload.fileId) {
        setFeedback({
          type: "error",
          message: payload.error ?? "ไม่สามารถอัปโหลดไฟล์แนบได้",
        });
        return;
      }

      setPostForm((prev) =>
        prev
          ? {
              ...prev,
              attachments: [
                ...prev.attachments,
                {
                  fileId: payload.fileId!,
                  name: payload.name ?? file.name,
                  mimeType:
                    payload.mimeType ??
                    (file.type || "application/octet-stream"),
                  size: payload.size ?? file.size,
                },
              ],
            }
          : prev
      );
    } catch {
      setFeedback({
        type: "error",
        message: "เกิดข้อผิดพลาดระหว่างอัปโหลดไฟล์ไปยัง Google Drive",
      });
    } finally {
      setUploadingFile(false);
    }
  }

  function handleSavePost(event: React.FormEvent) {
    event.preventDefault();
    if (!postForm) return;
    setFeedback(null);

    startTransition(async () => {
      const payload = {
        category: postForm.category,
        title: postForm.title,
        content: postForm.content,
        is_pinned: postForm.is_pinned,
        target_date: postForm.target_date,
        day_of_week: postForm.day_of_week ? Number(postForm.day_of_week) : null,
        period_no: postForm.period_no ? Number(postForm.period_no) : null,
        subject_code: postForm.subject_code,
        room_label: postForm.room_label,
        building_room: postForm.building_room,
        classroom_id: postForm.classroom_id,
        lesson_id: postForm.lesson_id,
        attachments: postForm.attachments,
      };

      const result = postForm.id
        ? await updateBoardPostAction(postForm.id, payload)
        : await createBoardPostAction(payload);

      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ไม่สามารถบันทึกโพสต์ได้",
        });
        return;
      }

      setPostForm(null);
      setFeedback({
        type: "success",
        message: postForm.id
          ? "บันทึกการแก้ไขโพสต์เรียบร้อยแล้ว"
          : "สร้างโพสต์บนบอร์ดครูเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleClaimPost(post: BoardPostRow) {
    setFeedback(null);
    startTransition(async () => {
      const result = await claimBoardPostAction(post.id);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ไม่สามารถรับสอนแทนได้",
        });
        return;
      }
      setFeedback({
        type: "success",
        message:
          "รับสอนแทนเรียบร้อยแล้ว และเพิ่มรายการลงในปฏิทินของคุณให้อัตโนมัติ",
      });
      router.refresh();
    });
  }

  function handleUnclaimPost(post: BoardPostRow) {
    if (!window.confirm("ยืนยันการยกเลิกการรับสอนแทนสำหรับโพสต์นี้ใช่หรือไม่?")) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const result = await unclaimBoardPostAction(post.id);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ไม่สามารถยกเลิกการรับสอนแทนได้",
        });
        return;
      }
      setFeedback({
        type: "success",
        message: "ยกเลิกการรับสอนแทนและเปิดรับใหม่เรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleStatusChange(post: BoardPostRow, nextStatus: TeacherBoardStatus) {
    setFeedback(null);
    startTransition(async () => {
      const result = await updateBoardPostStatusAction(post.id, nextStatus);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "อัปเดตสถานะไม่สำเร็จ",
        });
        return;
      }
      router.refresh();
    });
  }

  function handleTogglePin(post: BoardPostRow) {
    setFeedback(null);
    startTransition(async () => {
      const result = await togglePinBoardPostAction(post.id, !post.is_pinned);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "เปลี่ยนสถานะปักหมุดไม่สำเร็จ",
        });
        return;
      }
      router.refresh();
    });
  }

  function handleDeletePost(post: BoardPostRow) {
    if (!window.confirm(`ยืนยันการลบโพสต์ "${post.title}" ใช่หรือไม่?`)) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteBoardPostAction(post.id);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ลบโพสต์ไม่สำเร็จ",
        });
        return;
      }
      setFeedback({ type: "success", message: "ลบโพสต์เรียบร้อยแล้ว" });
      router.refresh();
    });
  }

  function handleSubmitComment(postId: string, event: React.FormEvent) {
    event.preventDefault();
    const content = (commentDrafts[postId] ?? "").trim();
    if (!content) return;
    setFeedback(null);

    startTransition(async () => {
      const result = await createBoardCommentAction({
        post_id: postId,
        content,
        attachments: [],
      });
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ไม่สามารถส่งคอมเมนต์ได้",
        });
        return;
      }
      setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      setExpandedComments((prev) => ({ ...prev, [postId]: true }));
      router.refresh();
    });
  }

  function handleDeleteComment(commentId: string) {
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteBoardCommentAction(commentId);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ไม่สามารถลบคอมเมนต์ได้",
        });
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Top Filter & Create Bar */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "ทุกหมวด" },
                { id: "substitute_request", label: "ฝากคาบสอน" },
                { id: "swap_request", label: "แลกคาบสอน" },
                { id: "task_handoff", label: "ฝากงาน / คุมสอบ" },
                { id: "general", label: "พูดคุยทั่วไป" },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={cn(
                  "min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-colors",
                  categoryFilter === cat.id
                    ? "bg-[#1E40AF] text-white"
                    : "bg-secondary text-foreground hover:bg-secondary/80"
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <Button
            type="button"
            className="min-h-[44px] gap-2 text-sm"
            onClick={openNewPostModal}
          >
            <Plus className="h-4 w-4" />
            สร้างโพสต์ใหม่
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-border/70 pt-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาหัวข้อ ห้องเรียน รหัสวิชา หรือชื่อครู..."
              className="min-h-[42px] w-full rounded-xl border border-border bg-background py-2 pr-3.5 pl-10 text-sm text-foreground focus:border-[#1E40AF] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "ทุกสถานะ" },
                { id: "open", label: "เปิดรับ" },
                { id: "claimed", label: "มีคนรับแล้ว" },
                { id: "closed", label: "ปิดแล้ว" },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={cn(
                  "min-h-[38px] cursor-pointer rounded-lg border px-3 py-1 text-[13px] font-semibold transition-colors",
                  statusFilter === st.id
                    ? "border-[#1E40AF] bg-[#EFF6FF] text-[#1E40AF]"
                    : "border-border bg-background text-muted-foreground hover:text-foreground"
                )}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback ? (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <span className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : null}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer rounded-md p-1 hover:bg-black/5"
            aria-label="ปิดข้อความแจ้งเตือน"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Posts Feed */}
      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <MessageSquare className="mx-auto h-9 w-9 text-muted-foreground/60" />
          <p className="mt-3 text-base font-bold text-foreground">
            ยังไม่มีโพสต์ในหมวดหมู่นี้
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            กดปุ่ม &ldquo;สร้างโพสต์ใหม่&rdquo; เพื่อประกาศฝากคาบสอน แลกคาบ ฝากงาน หรือพูดคุยกับทีมครู
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const catMeta = BOARD_CATEGORY_META[post.category];
            const statusMeta = BOARD_STATUS_META[post.status];
            const authorName =
              teacherNameById.get(post.author_id) ?? "ครูผู้สอน";
            const claimerName = post.claimed_by
              ? teacherNameById.get(post.claimed_by) ?? "ครูผู้รับสอน"
              : null;
            const attachedLesson = post.lesson_id
              ? lessonById.get(post.lesson_id)
              : null;
            const attachments = parseBoardAttachments(post.attachments);
            const postComments = commentsByPostId.get(post.id) ?? [];
            const isCommentsOpen = Boolean(expandedComments[post.id]);
            const canEditOrDelete = isAdmin || post.author_id === currentUserId;
            const isSubstituteOrSwap =
              post.category === "substitute_request" ||
              post.category === "swap_request";
            const dayLabel = post.day_of_week
              ? SCHOOL_DAYS.find((d) => d.dayOfWeek === post.day_of_week)
                  ?.fullLabel
              : null;
            const periodMeta = post.period_no
              ? SCHOOL_PERIODS.find((p) => p.periodNo === post.period_no)
              : null;

            return (
              <article
                key={post.id}
                className={cn(
                  "min-w-0 rounded-2xl border border-border border-l-4 bg-card p-5 shadow-2xs",
                  catMeta.borderClass
                )}
              >
                {/* Badges & Meta Row */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {post.is_pinned ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#1E40AF] px-2.5 py-0.5 text-[13px] font-semibold text-white">
                        <Pin className="h-3.5 w-3.5" />
                        ปักหมุด
                      </span>
                    ) : null}
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[13px] font-semibold",
                        catMeta.badgeClass
                      )}
                    >
                      {catMeta.label}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[13px] font-semibold",
                        statusMeta.badgeClass
                      )}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  {/* Quick Management Icons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleTogglePin(post)}
                      title={post.is_pinned ? "ถอดหมุด" : "ปักหมุด"}
                      className="min-h-[38px] text-[13px]"
                    >
                      {post.is_pinned ? (
                        <PinOff className="h-4 w-4 text-[#1E40AF]" />
                      ) : (
                        <Pin className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                    {canEditOrDelete ? (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => openEditPostModal(post)}
                          title="แก้ไขโพสต์"
                          className="min-h-[38px]"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeletePost(post)}
                          title="ลบโพสต์"
                          className="min-h-[38px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>

                {/* Title & Author */}
                <h3 className="mt-2.5 text-lg font-bold leading-snug text-foreground">
                  {post.title}
                </h3>
                <p className="mt-1 text-[13px] font-medium text-muted-foreground">
                  โพสต์โดย{" "}
                  <strong className="text-foreground">{authorName}</strong> •{" "}
                  {formatThaiDateTime(post.created_at)}
                </p>

                {/* Schedule / Room Chips */}
                {post.target_date ||
                dayLabel ||
                periodMeta ||
                post.room_label ||
                post.subject_code ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-background/70 px-3.5 py-2.5 text-[13px] font-semibold text-foreground">
                    {post.target_date ? (
                      <span className="inline-flex items-center gap-1.5 text-[#1E40AF]">
                        <CalendarDays className="h-4 w-4 shrink-0" />
                        {formatThaiShortDate(post.target_date)}
                      </span>
                    ) : null}
                    {dayLabel || periodMeta ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                        {[
                          dayLabel,
                          periodMeta
                            ? `คาบ ${periodMeta.periodNo} (${periodMeta.startTime}-${periodMeta.endTime})`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      </span>
                    ) : null}
                    {post.subject_code ? (
                      <span className="rounded-md bg-[#EFF6FF] px-2 py-0.5 text-[#1E40AF]">
                        {post.subject_code}
                      </span>
                    ) : null}
                    {post.room_label ? (
                      <span className="rounded-md bg-secondary px-2 py-0.5">
                        ห้อง {post.room_label}
                      </span>
                    ) : null}
                    {post.building_room ? (
                      <span className="text-muted-foreground">
                        อาคาร/ห้อง {post.building_room}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {/* Body */}
                <div className="mt-3 min-w-0 text-[15px] leading-relaxed text-foreground/90">
                  <MathContent content={post.content} />
                </div>

                {/* Attached Lesson & Drive Files */}
                {attachedLesson || attachments.length > 0 ? (
                  <div className="mt-4 space-y-2 border-t border-border/70 pt-3">
                    {attachedLesson ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1E40AF]/20 bg-[#EFF6FF]/60 px-3.5 py-2.5 text-sm">
                        <span className="flex min-w-0 items-center gap-2 font-semibold text-[#1E40AF]">
                          <BookOpen className="h-4 w-4 shrink-0" />
                          <span className="truncate">
                            บทเรียนที่แนบ: {attachedLesson.title}
                          </span>
                        </span>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/teacher/lessons/${attachedLesson.id}/present`}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#1E40AF] px-3 py-1 text-[13px] font-semibold text-white hover:bg-[#1D4ED8]"
                          >
                            เปิดโหมดนำเสนอ
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    ) : null}

                    {attachments.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {attachments.map((att) => {
                          const viewUrl = `/api/teacher/teaching-hub/files/${encodeURIComponent(att.fileId)}?name=${encodeURIComponent(att.name)}`;
                          const downloadUrl = `${viewUrl}&download=1`;
                          return (
                            <div
                              key={att.fileId}
                              className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-[13px]"
                            >
                              <FileText className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                              <a
                                href={viewUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="max-w-[200px] truncate font-semibold text-foreground hover:text-[#1E40AF] hover:underline"
                              >
                                {att.name}
                              </a>
                              {att.size > 0 ? (
                                <span className="text-muted-foreground">
                                  ({formatFileSize(att.size)})
                                </span>
                              ) : null}
                              <a
                                href={downloadUrl}
                                className="rounded p-1 text-muted-foreground hover:bg-secondary hover:text-[#1E40AF]"
                                title="ดาวน์โหลดไฟล์"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                ) : null}

                {/* Claim & Action Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {isSubstituteOrSwap && post.status === "open" ? (
                      <Button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleClaimPost(post)}
                        className="min-h-[44px] gap-2 bg-emerald-600 text-sm text-white hover:bg-emerald-700"
                      >
                        <HandHelping className="h-4 w-4" />
                        {post.category === "swap_request"
                          ? "รับแลกคาบสอน"
                          : "รับสอนแทน"}
                      </Button>
                    ) : null}

                    {post.status === "claimed" && claimerName ? (
                      <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-900">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        <span>
                          รับสอนโดย: <strong>{claimerName}</strong>
                        </span>
                      </div>
                    ) : null}

                    {post.status === "claimed" &&
                    (isAdmin ||
                      post.claimed_by === currentUserId ||
                      post.author_id === currentUserId) ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleUnclaimPost(post)}
                        className="min-h-[40px] text-[13px]"
                      >
                        ยกเลิกการรับสอน
                      </Button>
                    ) : null}

                    {(isAdmin ||
                      post.author_id === currentUserId ||
                      post.claimed_by === currentUserId) &&
                    post.status !== "closed" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleStatusChange(post, "closed")}
                        className="min-h-[40px] text-[13px]"
                      >
                        ปิดโพสต์
                      </Button>
                    ) : null}

                    {(isAdmin || post.author_id === currentUserId) &&
                    post.status === "closed" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleStatusChange(post, "open")}
                        className="min-h-[40px] text-[13px]"
                      >
                        เปิดโพสต์ใหม่
                      </Button>
                    ) : null}
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setExpandedComments((prev) => ({
                        ...prev,
                        [post.id]: !prev[post.id],
                      }))
                    }
                    className="min-h-[40px] gap-1.5 text-sm font-semibold text-muted-foreground hover:text-[#1E40AF]"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>
                      คอมเมนต์ ({postComments.length})
                    </span>
                  </Button>
                </div>

                {/* Expandable Comments Section */}
                {isCommentsOpen ? (
                  <div className="mt-3 space-y-3 rounded-xl border border-border/80 bg-background/70 p-4">
                    {postComments.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        ยังไม่มีคอมเมนต์ใต้โพสต์นี้
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {postComments.map((comment) => {
                          const cAuthor =
                            teacherNameById.get(comment.author_id) ?? "ครูผู้สอน";
                          const canDelComment =
                            isAdmin || comment.author_id === currentUserId;
                          return (
                            <div
                              key={comment.id}
                              className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-[13px] font-bold text-foreground">
                                  {cAuthor}{" "}
                                  <span className="font-normal text-muted-foreground">
                                    • {formatThaiDateTime(comment.created_at)}
                                  </span>
                                </p>
                                {canDelComment ? (
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() =>
                                      handleDeleteComment(comment.id)
                                    }
                                    className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                    aria-label="ลบคอมเมนต์"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                ) : null}
                              </div>
                              <div className="mt-1 text-sm text-foreground/90">
                                <MathContent content={comment.content} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleSubmitComment(post.id, e)}
                      className="flex items-center gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={commentDrafts[post.id] ?? ""}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({
                            ...prev,
                            [post.id]: e.target.value,
                          }))
                        }
                        placeholder="พิมพ์คอมเมนต์หรือส่งต่องาน..."
                        className="min-h-[42px] flex-1 rounded-xl border border-border bg-card px-3.5 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                      />
                      <Button
                        type="submit"
                        disabled={
                          isPending || !(commentDrafts[post.id] ?? "").trim()
                        }
                        className="min-h-[42px] gap-1.5 text-sm"
                      >
                        <Send className="h-4 w-4" />
                        ส่ง
                      </Button>
                    </form>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT POST MODAL */}
      {postForm ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="สร้างหรือแก้ไขโพสต์บนบอร์ดครู"
        >
          <form
            onSubmit={handleSavePost}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <h3 className="text-lg font-bold text-foreground">
                {postForm.id ? "แก้ไขโพสต์" : "สร้างโพสต์ใหม่บนบอร์ดครู"}
              </h3>
              <button
                type="button"
                onClick={() => setPostForm(null)}
                className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Quick Fill from My Timetable */}
              {mySlots.length > 0 ? (
                <div className="rounded-xl border border-[#1E40AF]/25 bg-[#EFF6FF]/60 p-3.5">
                  <label className="block space-y-1.5">
                    <span className="flex items-center gap-1.5 text-sm font-bold text-[#1E40AF]">
                      <Clock className="h-4 w-4" />
                      ดึงคาบจากตารางสอนของฉัน (ภาคเรียน {selectedTerm})
                    </span>
                    <select
                      defaultValue=""
                      onChange={(e) => applyMyTimetableSlot(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      <option value="">
                        — เลือกคาบสอนเพื่อเติมข้อมูลวัน/คาบ/ห้องอัตโนมัติ —
                      </option>
                      {mySlots.map((slot) => {
                        const dayName =
                          SCHOOL_DAYS.find(
                            (d) => d.dayOfWeek === slot.day_of_week
                          )?.shortLabel ?? "";
                        return (
                          <option key={slot.id} value={slot.id}>
                            {dayName} คาบ {slot.period_no} •{" "}
                            {[slot.subject_code, slot.subject_name]
                              .filter(Boolean)
                              .join(" ")}{" "}
                            {slot.room_label ? `(${slot.room_label})` : ""}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    หมวดหมู่โพสต์ *
                  </span>
                  <select
                    value={postForm.category}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p
                          ? {
                              ...p,
                              category: e.target.value as TeacherBoardCategory,
                            }
                          : p
                      )
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="substitute_request">ฝากคาบสอน</option>
                    <option value="swap_request">แลกคาบสอน</option>
                    <option value="task_handoff">ฝากงาน / คุมสอบ</option>
                    <option value="general">พูดคุยทั่วไป</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    วันที่ที่เกี่ยวข้อง
                  </span>
                  <input
                    type="date"
                    value={postForm.target_date}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p ? { ...p, target_date: e.target.value } : p
                      )
                    }
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  หัวข้อโพสต์ *
                </span>
                <input
                  type="text"
                  required
                  value={postForm.title}
                  onChange={(e) =>
                    setPostForm((p) =>
                      p ? { ...p, title: e.target.value } : p
                    )
                  }
                  placeholder="เช่น ขอฝากสอน ม.6/1 วันพุธ คาบ 3 (ติดประชุมวิชาการ)"
                  className={INPUT_CLASS}
                />
              </label>

              {/* Day, Period, Room fields */}
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="block space-y-1">
                  <span className="text-[13px] font-semibold text-foreground">
                    วันในสัปดาห์
                  </span>
                  <select
                    value={postForm.day_of_week}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p ? { ...p, day_of_week: e.target.value } : p
                      )
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">— ไม่ระบุ —</option>
                    {SCHOOL_DAYS.map((d) => (
                      <option key={d.dayOfWeek} value={d.dayOfWeek}>
                        {d.fullLabel}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[13px] font-semibold text-foreground">
                    คาบที่ (1–10)
                  </span>
                  <select
                    value={postForm.period_no}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p ? { ...p, period_no: e.target.value } : p
                      )
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">— ไม่ระบุ —</option>
                    {SCHOOL_PERIODS.map((p) => (
                      <option key={p.periodNo} value={p.periodNo}>
                        คาบ {p.periodNo} ({p.startTime})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[13px] font-semibold text-foreground">
                    ห้องเรียน
                  </span>
                  <input
                    type="text"
                    value={postForm.room_label}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p ? { ...p, room_label: e.target.value } : p
                      )
                    }
                    placeholder="ม.6/1"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[13px] font-semibold text-foreground">
                    อาคาร/ห้อง
                  </span>
                  <input
                    type="text"
                    value={postForm.building_room}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p ? { ...p, building_room: e.target.value } : p
                      )
                    }
                    placeholder="363"
                    className={INPUT_CLASS}
                  />
                </label>
              </div>

              {/* Live Free Teachers Indicator */}
              {postForm.day_of_week && postForm.period_no ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm">
                  <p className="flex items-center gap-1.5 font-bold text-emerald-900">
                    <Users className="h-4 w-4 text-emerald-700" />
                    ครูคณิตศาสตร์ที่ว่างในคาบนี้ (ภาคเรียน {selectedTerm}):
                  </p>
                  {freeTeachersForSelectedSlot.length === 0 ? (
                    <p className="mt-1 text-[13px] text-emerald-800">
                      ครูท่านอื่นมีคาบสอนในเวลานี้ทั้งหมด หรือยังไม่ได้กรอกตารางสอน
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {freeTeachersForSelectedSlot.map((t) => (
                        <span
                          key={t.id}
                          className="rounded-full border border-emerald-300 bg-white px-2.5 py-0.5 text-[13px] font-semibold text-emerald-900"
                        >
                          {t.full_name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    รหัสวิชา
                  </span>
                  <input
                    type="text"
                    value={postForm.subject_code}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p ? { ...p, subject_code: e.target.value } : p
                      )
                    }
                    placeholder="เช่น ค33201"
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    ผูกกับห้องเรียนในระบบ (ถ้ามี)
                  </span>
                  <select
                    value={postForm.classroom_id}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p ? { ...p, classroom_id: e.target.value } : p
                      )
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">— ไม่ระบุ —</option>
                    {classrooms.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  รายละเอียดงานที่ฝากสอน / ข้อความ * (รองรับ KaTeX เช่น $...$)
                </span>
                <textarea
                  required
                  rows={4}
                  value={postForm.content}
                  onChange={(e) =>
                    setPostForm((p) =>
                      p ? { ...p, content: e.target.value } : p
                    )
                  }
                  placeholder="ระบุหัวข้อที่ต้องสอน หน้าแบบฝึกหัด หรือคำชี้แจงสำหรับครูผู้สอนแทน..."
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
                />
              </label>

              {/* Lesson & File Attachments */}
              <div className="space-y-3 rounded-xl border border-border bg-background/70 p-4">
                <p className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                  <Paperclip className="h-4 w-4 text-[#1E40AF]" />
                  แนบสื่อการสอน (บทเรียนในระบบ / ไฟล์ Google Drive)
                </p>

                <label className="block space-y-1">
                  <span className="text-[13px] font-semibold text-muted-foreground">
                    เลือกลิงก์บทเรียนในระบบ
                  </span>
                  <select
                    value={postForm.lesson_id}
                    onChange={(e) =>
                      setPostForm((p) =>
                        p ? { ...p, lesson_id: e.target.value } : p
                      )
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">— ไม่แนบบทเรียน —</option>
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-2">
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#1E40AF]/30 bg-[#EFF6FF] px-4 py-2 text-sm font-semibold text-[#1E40AF] transition-colors hover:bg-[#DBEAFE]">
                    {uploadingFile ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    <span>
                      {uploadingFile
                        ? "กำลังอัปโหลดไฟล์..."
                        : "อัปโหลดไฟล์ใบงานผ่าน Google Drive (PDF / PPT / รูปภาพ ≤ 15 MB)"}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.ppt,.pptx,image/jpeg,image/png,image/webp"
                      disabled={uploadingFile}
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  {postForm.attachments.length > 0 ? (
                    <div className="space-y-1.5">
                      {postForm.attachments.map((att, index) => (
                        <div
                          key={`${att.fileId}-${index}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-[#1E40AF]" />
                            <span className="truncate font-medium">
                              {att.name}
                            </span>
                            {att.size > 0 ? (
                              <span className="shrink-0 text-[13px] text-muted-foreground">
                                ({formatFileSize(att.size)})
                              </span>
                            ) : null}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setPostForm((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      attachments: prev.attachments.filter(
                                        (_, i) => i !== index
                                      ),
                                    }
                                  : prev
                              )
                            }
                            className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="ลบไฟล์แนบ"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={postForm.is_pinned}
                  onChange={(e) =>
                    setPostForm((p) =>
                      p ? { ...p, is_pinned: e.target.checked } : p
                    )
                  }
                  className="h-4 w-4 rounded border-border accent-[#1E40AF]"
                />
                <span>ปักหมุดโพสต์นี้ไว้ด้านบนสุดของบอร์ด</span>
              </label>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                className="min-h-[44px] text-sm"
                onClick={() => setPostForm(null)}
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={isPending || uploadingFile}
                className="min-h-[44px] gap-2 px-5 text-sm"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {postForm.id ? "บันทึกการแก้ไข" : "โพสต์เลย"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
