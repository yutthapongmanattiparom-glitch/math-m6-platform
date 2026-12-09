"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookMarked,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePlus2,
  Flame,
  HandHelping,
  Loader2,
  NotebookPen,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  deleteLessonPacingNoteAction,
  upsertLessonPacingNoteAction,
} from "@/app/actions/teaching-hub";
import { MathContent } from "@/components/math/math-content";
import { Button } from "@/components/ui/button";
import {
  BOARD_CATEGORY_META,
  CALENDAR_CATEGORY_META,
  SCHOOL_DAYS,
  SCHOOL_PERIODS,
  SLOT_TYPE_LABELS,
  diffDaysFromToday,
  formatThaiShortDate,
  getBangkokDateParts,
  getSlotColorStyle,
  type BoardPostRow,
  type ClassroomOption,
  type LessonPacingNoteRow,
  type TeacherSummary,
  type TeachingCalendarEventRow,
  type TimetableSlotRow,
} from "@/lib/teaching-hub/constants";
import { cn } from "@/lib/utils";

interface OverviewTabProps {
  currentUserId: string;
  selectedTerm: string;
  mySlots: TimetableSlotRow[];
  pacingNotes: LessonPacingNoteRow[];
  calendarEvents: TeachingCalendarEventRow[];
  boardPosts: BoardPostRow[];
  teachers: TeacherSummary[];
  classrooms: ClassroomOption[];
  onSwitchTab: (tab: "overview" | "timetable" | "calendar" | "board") => void;
}

interface PacingFormState {
  id: string | null;
  classroom_id: string;
  room_label: string;
  subject_code: string;
  last_topic_note: string;
  next_plan_note: string;
  taught_at: string;
}

const INPUT_CLASS =
  "w-full min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20";

export function OverviewTab({
  selectedTerm,
  mySlots,
  pacingNotes,
  calendarEvents,
  boardPosts,
  teachers,
  classrooms,
  onSwitchTab,
}: OverviewTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pacingForm, setPacingForm] = useState<PacingFormState | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const nowInfo = useMemo(() => getBangkokDateParts(), []);
  const todayDayOfWeek = nowInfo.dayOfWeek; // 1-5 Mon-Fri, 6-7 Sat-Sun
  const isWeekday = todayDayOfWeek >= 1 && todayDayOfWeek <= 5;
  const todayDayLabel =
    SCHOOL_DAYS.find((d) => d.dayOfWeek === todayDayOfWeek)?.fullLabel ??
    "วันหยุดสุดสัปดาห์";

  // 1. Pinned countdown events (not past)
  const countdownEvents = useMemo(() => {
    return calendarEvents
      .filter((ev) => {
        if (!ev.is_pinned_countdown) return false;
        const effectiveEnd = ev.end_date ?? ev.start_date;
        return effectiveEnd >= nowInfo.isoDate;
      })
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 6);
  }, [calendarEvents, nowInfo.isoDate]);

  // 2. Today's timetable slots
  const todaySlots = useMemo(() => {
    if (!isWeekday) return [];
    return mySlots
      .filter((s) => s.day_of_week === todayDayOfWeek)
      .sort((a, b) => a.period_no - b.period_no);
  }, [isWeekday, mySlots, todayDayOfWeek]);

  // Determine current and next period
  const { currentPeriodNo, nextPeriodNo } = useMemo(() => {
    if (!isWeekday) return { currentPeriodNo: null, nextPeriodNo: null };
    let current: number | null = null;
    for (const p of SCHOOL_PERIODS) {
      if (
        nowInfo.minutesOfDay >= p.startMinutes &&
        nowInfo.minutesOfDay < p.endMinutes
      ) {
        current = p.periodNo;
        break;
      }
    }
    const nextSlot = todaySlots.find((slot) => {
      const periodMeta = SCHOOL_PERIODS.find(
        (p) => p.periodNo === slot.period_no
      );
      if (!periodMeta) return false;
      return periodMeta.startMinutes > nowInfo.minutesOfDay;
    });
    return {
      currentPeriodNo: current,
      nextPeriodNo: nextSlot?.period_no ?? null,
    };
  }, [isWeekday, nowInfo.minutesOfDay, todaySlots]);

  // 3. Map latest pacing note per room_label or classroom_id
  const latestPacingByRoom = useMemo(() => {
    const map = new Map<string, LessonPacingNoteRow>();
    for (const note of pacingNotes) {
      const key = note.classroom_id
        ? `cid:${note.classroom_id}`
        : `room:${note.room_label.trim()}`;
      if (!map.has(key)) {
        map.set(key, note);
      }
    }
    return map;
  }, [pacingNotes]);

  // 4. Upcoming events (today and next 14 days)
  const upcomingEvents = useMemo(() => {
    return calendarEvents
      .filter((ev) => {
        const effectiveEnd = ev.end_date ?? ev.start_date;
        return effectiveEnd >= nowInfo.isoDate;
      })
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 6);
  }, [calendarEvents, nowInfo.isoDate]);

  // 5. Open substitute / swap / task handoff board posts
  const openBoardPosts = useMemo(() => {
    return boardPosts
      .filter(
        (p) =>
          p.status === "open" &&
          (p.category === "substitute_request" ||
            p.category === "swap_request" ||
            p.category === "task_handoff")
      )
      .slice(0, 4);
  }, [boardPosts]);

  const teacherNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of teachers) map.set(t.id, t.full_name);
    return map;
  }, [teachers]);

  function openPacingForSlot(slot: TimetableSlotRow) {
    const key = slot.classroom_id
      ? `cid:${slot.classroom_id}`
      : `room:${(slot.room_label ?? slot.subject_name).trim()}`;
    const existing = latestPacingByRoom.get(key);
    setFeedback(null);
    setPacingForm({
      id: existing?.id ?? null,
      classroom_id: slot.classroom_id ?? existing?.classroom_id ?? "",
      room_label:
        slot.room_label ||
        existing?.room_label ||
        slot.subject_name,
      subject_code: slot.subject_code ?? existing?.subject_code ?? "",
      last_topic_note: existing?.last_topic_note ?? "",
      next_plan_note: existing?.next_plan_note ?? "",
      taught_at: nowInfo.isoDate,
    });
  }

  function openNewPacingForm() {
    setFeedback(null);
    setPacingForm({
      id: null,
      classroom_id: "",
      room_label: "",
      subject_code: "",
      last_topic_note: "",
      next_plan_note: "",
      taught_at: nowInfo.isoDate,
    });
  }

  function handleSavePacing(event: React.FormEvent) {
    event.preventDefault();
    if (!pacingForm) return;
    setFeedback(null);

    startTransition(async () => {
      const result = await upsertLessonPacingNoteAction({
        id: pacingForm.id ?? undefined,
        classroom_id: pacingForm.classroom_id || undefined,
        room_label: pacingForm.room_label,
        subject_code: pacingForm.subject_code || undefined,
        academic_term: selectedTerm,
        last_topic_note: pacingForm.last_topic_note,
        next_plan_note: pacingForm.next_plan_note || undefined,
        taught_at: pacingForm.taught_at,
      });

      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ไม่สามารถบันทึกโน้ตการสอนได้",
        });
        return;
      }

      setPacingForm(null);
      setFeedback({
        type: "success",
        message: "บันทึกจุดที่สอนค้างไว้เรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleDeletePacing(note: LessonPacingNoteRow) {
    if (
      !window.confirm(
        `ยืนยันการลบบันทึกการสอนของห้อง "${note.room_label}" ใช่หรือไม่?`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const result = await deleteLessonPacingNoteAction(note.id);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ลบบันทึกไม่สำเร็จ",
        });
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="min-w-0 space-y-6">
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

      {/* 1. Exam & Deadline Countdown Strip */}
      <section className="min-w-0 rounded-2xl border border-border bg-card p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Flame className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-foreground">
                นับถอยหลังกำหนดการสำคัญ (Exam &amp; Deadline Countdown)
              </h2>
              <p className="text-[13px] text-muted-foreground">
                ดึงจากกิจกรรมในปฏิทินที่ปักหมุดไว้
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-[40px] text-sm"
            onClick={() => onSwitchTab("calendar")}
          >
            จัดการปฏิทิน
          </Button>
        </div>

        {countdownEvents.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-border bg-background/60 px-4 py-5 text-center text-sm text-muted-foreground">
            ยังไม่มีกำหนดการที่ปักหมุดนับถอยหลัง — เพิ่มกิจกรรมและติ๊ก &ldquo;ปักหมุดขึ้นแถบนับถอยหลัง&rdquo; ได้ในแท็บปฏิทินและโน้ต
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {countdownEvents.map((ev) => {
              const daysLeft = diffDaysFromToday(ev.start_date, nowInfo.isoDate);
              const meta = CALENDAR_CATEGORY_META[ev.category];
              const badgeText =
                daysLeft <= 0
                  ? "วันนี้"
                  : daysLeft === 1
                    ? "พรุ่งนี้"
                    : `อีก ${daysLeft} วัน`;

              return (
                <div
                  key={ev.id}
                  className={cn(
                    "flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border border-l-4 bg-background/80 p-3.5",
                    meta.borderClass
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-bold text-foreground">
                      {ev.title}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">
                      {formatThaiShortDate(ev.start_date)} • {meta.label}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1 text-[13px] font-bold tabular-nums",
                      daysLeft <= 3
                        ? "bg-rose-100 text-rose-800"
                        : "bg-[#EFF6FF] text-[#1E40AF]"
                    )}
                  >
                    {badgeText}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Main 2-column grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Today's Schedule */}
        <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                ตารางสอนวันนี้ของฉัน ({todayDayLabel})
              </h2>
              <p className="text-sm text-muted-foreground">
                {formatThaiShortDate(nowInfo.isoDate)} • ภาคเรียน {selectedTerm} •{" "}
                {todaySlots.length} คาบวันนี้ (รวม {mySlots.length} คาบ/สัปดาห์)
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-[40px] text-sm"
              onClick={() => onSwitchTab("timetable")}
            >
              แก้ไขตารางสอน
            </Button>
          </div>

          {!isWeekday ? (
            <div className="rounded-xl border border-dashed border-border bg-background/60 px-5 py-10 text-center">
              <Clock className="mx-auto h-8 w-8 text-muted-foreground/70" />
              <p className="mt-2 text-base font-semibold text-foreground">
                วันนี้เป็นวันหยุดสุดสัปดาห์
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                คุณสามารถตรวจดูหรือจัดตารางสอนจันทร์–ศุกร์ได้ในแท็บ &ldquo;ตารางสอนและคาบว่าง&rdquo;
              </p>
            </div>
          ) : todaySlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background/60 px-5 py-10 text-center">
              <Clock className="mx-auto h-8 w-8 text-muted-foreground/70" />
              <p className="mt-2 text-base font-semibold text-foreground">
                ยังไม่มีคาบสอนที่บันทึกไว้ใน{todayDayLabel}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                กดปุ่ม &ldquo;แก้ไขตารางสอน&rdquo; เพื่อกรอกคาบเรียนประจำสัปดาห์
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {todaySlots.map((slot) => {
                const periodMeta = SCHOOL_PERIODS.find(
                  (p) => p.periodNo === slot.period_no
                );
                const isCurrent = slot.period_no === currentPeriodNo;
                const isNext = !isCurrent && slot.period_no === nextPeriodNo;
                const style = getSlotColorStyle(slot.color_tag);
                const noteKey = slot.classroom_id
                  ? `cid:${slot.classroom_id}`
                  : `room:${(slot.room_label ?? slot.subject_name).trim()}`;
                const latestNote = latestPacingByRoom.get(noteKey);

                return (
                  <div
                    key={slot.id}
                    className={cn(
                      "min-w-0 rounded-xl border p-4 transition-all",
                      isCurrent
                        ? "border-[#1E40AF] bg-[#EFF6FF]/60 ring-2 ring-[#1E40AF]/20"
                        : isNext
                          ? "border-sky-400 bg-sky-50/40"
                          : "border-border bg-background/60"
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={cn(
                              "rounded-lg border px-2.5 py-0.5 text-[13px] font-bold tabular-nums",
                              style.bg,
                              style.border,
                              style.text
                            )}
                          >
                            คาบ {slot.period_no}
                          </span>
                          <span className="text-[13px] font-medium tabular-nums text-muted-foreground">
                            {periodMeta
                              ? `${periodMeta.startTime} – ${periodMeta.endTime} น.`
                              : ""}
                          </span>
                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#1E40AF] px-2.5 py-0.5 text-[13px] font-semibold text-white">
                              <Sparkles className="h-3 w-3" />
                              กำลังสอนอยู่
                            </span>
                          ) : isNext ? (
                            <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[13px] font-semibold text-white">
                              คาบถัดไป
                            </span>
                          ) : null}
                        </div>

                        <p className="text-base font-bold text-foreground">
                          {[slot.subject_code, slot.subject_name]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {[
                            slot.room_label ? `ห้อง ${slot.room_label}` : null,
                            slot.building_room
                              ? `อาคาร/ห้อง ${slot.building_room}`
                              : null,
                            SLOT_TYPE_LABELS[slot.slot_type],
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </p>
                      </div>

                      {/* 1-Click Jump Actions */}
                      <div className="flex flex-wrap items-center gap-2">
                        {slot.classroom_id ? (
                          <>
                            <Link
                              href={`/teacher/classrooms/${slot.classroom_id}?tab=attendance`}
                            >
                              <Button
                                size="sm"
                                className="min-h-[40px] gap-1.5 text-[13px]"
                              >
                                <ClipboardCheck className="h-4 w-4" />
                                เช็คชื่อ
                              </Button>
                            </Link>
                            <Link
                              href={`/teacher/classrooms/${slot.classroom_id}?tab=assignments`}
                            >
                              <Button
                                size="sm"
                                variant="outline"
                                className="min-h-[40px] gap-1.5 text-[13px]"
                              >
                                <FilePlus2 className="h-4 w-4" />
                                สั่งงาน
                              </Button>
                            </Link>
                          </>
                        ) : null}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="min-h-[40px] gap-1.5 text-[13px]"
                          onClick={() => openPacingForSlot(slot)}
                        >
                          <NotebookPen className="h-4 w-4" />
                          บันทึกสอนค้าง
                        </Button>
                      </div>
                    </div>

                    {latestNote ? (
                      <div className="mt-3 rounded-lg border border-border/80 bg-card px-3.5 py-2.5 text-sm">
                        <p className="text-[13px] font-semibold text-[#1E40AF]">
                          ล่าสุด ({formatThaiShortDate(latestNote.taught_at)}):
                        </p>
                        <div className="mt-0.5 text-foreground">
                          <MathContent content={latestNote.last_topic_note} />
                        </div>
                        {latestNote.next_plan_note ? (
                          <div className="mt-1 text-[13px] text-muted-foreground">
                            <span className="font-semibold">แผนคาบถัดไป: </span>
                            <MathContent content={latestNote.next_plan_note} />
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Lesson Pacing Notes & Upcoming Events */}
        <div className="min-w-0 space-y-6 lg:col-span-5">
          {/* Lesson Pacing Notes Card */}
          <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookMarked className="h-5 w-5 text-[#1E40AF]" />
                <h2 className="text-lg font-bold text-foreground">
                  บันทึกจุดที่สอนค้างไว้รายห้อง
                </h2>
              </div>
              <Button
                type="button"
                size="sm"
                className="min-h-[40px] gap-1.5 text-sm"
                onClick={openNewPacingForm}
              >
                <Plus className="h-4 w-4" />
                เพิ่มบันทึก
              </Button>
            </div>

            {pacingForm ? (
              <form
                onSubmit={handleSavePacing}
                className="space-y-3 rounded-xl border border-[#1E40AF]/30 bg-background/80 p-4"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-foreground">
                    {pacingForm.id
                      ? "อัปเดตบันทึกการสอน"
                      : "บันทึกจุดที่สอนค้างไว้ใหม่"}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPacingForm(null)}
                    className="cursor-pointer rounded-md p-1 text-muted-foreground hover:bg-secondary"
                    aria-label="ปิดฟอร์ม"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[13px] font-semibold text-foreground">
                      ห้องเรียน *
                    </span>
                    <input
                      type="text"
                      required
                      value={pacingForm.room_label}
                      onChange={(e) =>
                        setPacingForm((p) =>
                          p ? { ...p, room_label: e.target.value } : p
                        )
                      }
                      placeholder="เช่น ม.6/1"
                      className={INPUT_CLASS}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[13px] font-semibold text-foreground">
                      วันที่สอน *
                    </span>
                    <input
                      type="date"
                      required
                      value={pacingForm.taught_at}
                      onChange={(e) =>
                        setPacingForm((p) =>
                          p ? { ...p, taught_at: e.target.value } : p
                        )
                      }
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[13px] font-semibold text-foreground">
                      ผูกกับห้องเรียนในระบบ (ถ้ามี)
                    </span>
                    <select
                      value={pacingForm.classroom_id}
                      onChange={(e) => {
                        const cid = e.target.value;
                        const matched = classrooms.find((c) => c.id === cid);
                        setPacingForm((p) =>
                          p
                            ? {
                                ...p,
                                classroom_id: cid,
                                room_label:
                                  p.room_label || matched?.name || "",
                              }
                            : p
                        );
                      }}
                      className={INPUT_CLASS}
                    >
                      <option value="">— ไม่ผูกห้องเรียน —</option>
                      {classrooms.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[13px] font-semibold text-foreground">
                      รหัสวิชา
                    </span>
                    <input
                      type="text"
                      value={pacingForm.subject_code}
                      onChange={(e) =>
                        setPacingForm((p) =>
                          p ? { ...p, subject_code: e.target.value } : p
                        )
                      }
                      placeholder="เช่น ค33201"
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[13px] font-semibold text-foreground">
                    จุดที่สอนจบ / สอนค้างไว้ * (รองรับสมการ KaTeX $...$)
                  </span>
                  <textarea
                    required
                    rows={2}
                    value={pacingForm.last_topic_note}
                    onChange={(e) =>
                      setPacingForm((p) =>
                        p ? { ...p, last_topic_note: e.target.value } : p
                      )
                    }
                    placeholder="เช่น จบเรื่องลิมิตซ้าย-ขวา $\lim_{x \to 2^+} f(x)$ เหลือแบบฝึกหัด 2.2 ข้อ 5"
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[13px] font-semibold text-foreground">
                    แผนการสอนคาบถัดไป (ถ้ามี)
                  </span>
                  <input
                    type="text"
                    value={pacingForm.next_plan_note}
                    onChange={(e) =>
                      setPacingForm((p) =>
                        p ? { ...p, next_plan_note: e.target.value } : p
                      )
                    }
                    placeholder="เช่น เฉลยการบ้าน 10 นาที แล้วขึ้นความต่อเนื่องของฟังก์ชัน"
                    className={INPUT_CLASS}
                  />
                </label>

                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-[40px]"
                    onClick={() => setPacingForm(null)}
                  >
                    ยกเลิก
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isPending}
                    className="min-h-[40px] gap-1.5"
                  >
                    {isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    บันทึก
                  </Button>
                </div>
              </form>
            ) : null}

            {pacingNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-background/60 px-4 py-6 text-center text-sm text-muted-foreground">
                ยังไม่มีบันทึกจุดที่สอนค้างไว้ในภาคเรียนนี้
              </div>
            ) : (
              <div className="space-y-2.5">
                {pacingNotes.slice(0, 6).map((note) => (
                  <div
                    key={note.id}
                    className="min-w-0 rounded-xl border border-border bg-background/70 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-foreground">
                          <span>{note.room_label}</span>
                          {note.subject_code ? (
                            <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[13px] font-semibold text-[#1E40AF]">
                              {note.subject_code}
                            </span>
                          ) : null}
                        </span>
                        <p className="text-[13px] text-muted-foreground">
                          สอนเมื่อ {formatThaiShortDate(note.taught_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setPacingForm({
                              id: note.id,
                              classroom_id: note.classroom_id ?? "",
                              room_label: note.room_label,
                              subject_code: note.subject_code ?? "",
                              last_topic_note: note.last_topic_note,
                              next_plan_note: note.next_plan_note ?? "",
                              taught_at: note.taught_at,
                            })
                          }
                          aria-label="แก้ไขบันทึก"
                        >
                          <NotebookPen className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleDeletePacing(note)}
                          aria-label="ลบบันทึก"
                          className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="mt-2 text-sm leading-relaxed text-foreground">
                      <MathContent content={note.last_topic_note} />
                    </div>
                    {note.next_plan_note ? (
                      <div className="mt-1.5 text-[13px] text-muted-foreground">
                        <span className="font-semibold text-foreground/80">
                          คาบถัดไป:{" "}
                        </span>
                        <MathContent content={note.next_plan_note} />
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Open Substitute / Task Handoff Posts Summary */}
          <section className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HandHelping className="h-5 w-5 text-rose-600" />
                <h2 className="text-lg font-bold text-foreground">
                  โพสต์ฝากคาบ / ฝากงานที่เปิดอยู่
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-sm text-[#1E40AF]"
                onClick={() => onSwitchTab("board")}
              >
                ไปที่บอร์ด
              </Button>
            </div>

            {openBoardPosts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-background/60 px-4 py-5 text-center text-sm text-muted-foreground">
                ยังไม่มีโพสต์ฝากคาบหรือฝากงานที่รอรับในขณะนี้
              </div>
            ) : (
              <div className="space-y-2.5">
                {openBoardPosts.map((post) => {
                  const catMeta = BOARD_CATEGORY_META[post.category];
                  const authorName =
                    teacherNameMap.get(post.author_id) ?? "ครูผู้สอน";
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => onSwitchTab("board")}
                      className={cn(
                        "block w-full cursor-pointer rounded-xl border border-border border-l-4 bg-background/70 p-3.5 text-left transition-colors hover:bg-secondary/50",
                        catMeta.borderClass
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[13px] font-semibold",
                            catMeta.badgeClass
                          )}
                        >
                          {catMeta.label}
                        </span>
                        {post.target_date ? (
                          <span className="text-[13px] font-medium text-muted-foreground">
                            {formatThaiShortDate(post.target_date)}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1.5 text-[15px] font-bold text-foreground">
                        {post.title}
                      </p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">
                        โดย {authorName}
                        {post.room_label ? ` • ห้อง ${post.room_label}` : ""}
                        {post.period_no ? ` • คาบ ${post.period_no}` : ""}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming Events & Notes */}
          <section className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-[#1E40AF]" />
                <h2 className="text-lg font-bold text-foreground">
                  กิจกรรมและโน้ตที่ใกล้ถึง
                </h2>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-sm text-[#1E40AF]"
                onClick={() => onSwitchTab("calendar")}
              >
                ดูทั้งหมด
              </Button>
            </div>

            {upcomingEvents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-background/60 px-4 py-6 text-center text-sm text-muted-foreground">
                ไม่มีกิจกรรมหรือโน้ตที่กำลังจะมาถึง
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingEvents.map((ev) => {
                  const meta = CALENDAR_CATEGORY_META[ev.category];
                  return (
                    <div
                      key={ev.id}
                      className={cn(
                        "rounded-xl border border-border border-l-4 bg-background/70 p-3.5",
                        meta.borderClass
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-[13px] font-semibold",
                            meta.badgeClass
                          )}
                        >
                          {meta.label}
                        </span>
                        <span className="text-[13px] font-medium text-muted-foreground">
                          {formatThaiShortDate(ev.start_date)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[15px] font-bold text-foreground">
                        {ev.title}
                      </p>
                      {ev.description ? (
                        <div className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          <MathContent content={ev.description} />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
