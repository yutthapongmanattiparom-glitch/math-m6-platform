"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  List,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  createCalendarEventAction,
  deleteCalendarEventAction,
  updateCalendarEventAction,
} from "@/app/actions/teaching-hub";
import { MathContent } from "@/components/math/math-content";
import { Button } from "@/components/ui/button";
import {
  CALENDAR_CATEGORY_META,
  formatThaiShortDate,
  getBangkokDateParts,
  type TeachingCalendarEventRow,
} from "@/lib/teaching-hub/constants";
import { cn } from "@/lib/utils";
import type { CalendarEventCategory } from "@/types/database";

interface CalendarTabProps {
  currentUserId: string;
  currentRole: "admin" | "teacher";
  events: TeachingCalendarEventRow[];
}

interface EventFormState {
  id: string | null;
  title: string;
  description: string;
  category: CalendarEventCategory;
  start_date: string;
  end_date: string;
  start_time: string;
  end_time: string;
  is_all_day: boolean;
  is_pinned_countdown: boolean;
  publish_to_students: boolean;
  announcement_badge: string;
  related_url: string;
}

const THAI_MONTH_NAMES = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const WEEKDAY_HEADERS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

const INPUT_CLASS =
  "w-full min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20";

export function CalendarTab({
  currentRole,
  events,
}: CalendarTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isAdmin = currentRole === "admin";
  const today = useMemo(() => getBangkokDateParts(), []);

  const [viewMode, setViewMode] = useState<"month" | "agenda">("month");
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>({
    year: today.year,
    month: today.month, // 1-12
  });
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | CalendarEventCategory
  >("all");
  const [eventForm, setEventForm] = useState<EventFormState | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const filteredEvents = useMemo(() => {
    if (categoryFilter === "all") return events;
    return events.filter((ev) => ev.category === categoryFilter);
  }, [events, categoryFilter]);

  // Build calendar cells for monthCursor
  const monthGridCells = useMemo(() => {
    const firstDay = new Date(
      Date.UTC(monthCursor.year, monthCursor.month - 1, 1)
    );
    const startWeekday = firstDay.getUTCDay(); // 0=Sun..6=Sat
    const daysInMonth = new Date(
      Date.UTC(monthCursor.year, monthCursor.month, 0)
    ).getUTCDate();

    const cells: Array<{
      isoDate: string | null;
      dayNum: number | null;
      dayEvents: TeachingCalendarEventRow[];
    }> = [];

    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ isoDate: null, dayNum: null, dayEvents: [] });
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const isoDate = `${String(monthCursor.year).padStart(4, "0")}-${String(monthCursor.month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayEvents = filteredEvents.filter((ev) => {
        const end = ev.end_date ?? ev.start_date;
        return ev.start_date <= isoDate && end >= isoDate;
      });
      cells.push({ isoDate, dayNum: day, dayEvents });
    }

    while (cells.length % 7 !== 0) {
      cells.push({ isoDate: null, dayNum: null, dayEvents: [] });
    }

    return cells;
  }, [monthCursor, filteredEvents]);

  function openNewEvent(defaultDate?: string) {
    setFeedback(null);
    setEventForm({
      id: null,
      title: "",
      description: "",
      category: "department_event",
      start_date: defaultDate ?? today.isoDate,
      end_date: "",
      start_time: "",
      end_time: "",
      is_all_day: true,
      is_pinned_countdown: false,
      publish_to_students: false,
      announcement_badge: "",
      related_url: "",
    });
  }

  function openEditEvent(ev: TeachingCalendarEventRow) {
    setFeedback(null);
    setEventForm({
      id: ev.id,
      title: ev.title,
      description: ev.description ?? "",
      category: ev.category,
      start_date: ev.start_date,
      end_date: ev.end_date ?? "",
      start_time: ev.start_time?.slice(0, 5) ?? "",
      end_time: ev.end_time?.slice(0, 5) ?? "",
      is_all_day: ev.is_all_day,
      is_pinned_countdown: ev.is_pinned_countdown,
      publish_to_students: ev.publish_to_students,
      announcement_badge: ev.announcement_badge ?? "",
      related_url: ev.related_url ?? "",
    });
  }

  function handleSaveEvent(event: React.FormEvent) {
    event.preventDefault();
    if (!eventForm) return;
    setFeedback(null);

    startTransition(async () => {
      const payload = {
        title: eventForm.title,
        description: eventForm.description,
        category: eventForm.category,
        start_date: eventForm.start_date,
        end_date: eventForm.end_date,
        start_time: eventForm.start_time,
        end_time: eventForm.end_time,
        is_all_day: eventForm.is_all_day,
        is_pinned_countdown: eventForm.is_pinned_countdown,
        publish_to_students: isAdmin ? eventForm.publish_to_students : false,
        announcement_badge: isAdmin ? eventForm.announcement_badge : "",
        related_url: isAdmin ? eventForm.related_url : "",
      };

      const result = eventForm.id
        ? await updateCalendarEventAction(eventForm.id, payload)
        : await createCalendarEventAction(payload);

      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "บันทึกกิจกรรมไม่สำเร็จ",
        });
        return;
      }

      setEventForm(null);
      setFeedback({
        type: "success",
        message: eventForm.id
          ? "บันทึกการแก้ไขกิจกรรมเรียบร้อยแล้ว"
          : "เพิ่มกิจกรรมในปฏิทินเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleDeleteEvent(ev: TeachingCalendarEventRow) {
    if (!window.confirm(`ยืนยันการลบกิจกรรม "${ev.title}" ใช่หรือไม่?`)) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteCalendarEventAction(ev.id);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ลบกิจกรรมไม่สำเร็จ",
        });
        return;
      }
      setEventForm(null);
      setFeedback({ type: "success", message: "ลบกิจกรรมเรียบร้อยแล้ว" });
      router.refresh();
    });
  }

  function shiftMonth(delta: number) {
    setMonthCursor((prev) => {
      let m = prev.month + delta;
      let y = prev.year;
      if (m < 1) {
        m = 12;
        y -= 1;
      } else if (m > 12) {
        m = 1;
        y += 1;
      }
      return { year: y, month: m };
    });
  }

  return (
    <div className="min-w-0 space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: "ทั้งหมด" },
              { id: "school_event", label: "กิจกรรมโรงเรียน" },
              { id: "department_event", label: "กิจกรรมกลุ่มสาระฯ" },
              { id: "personal_note", label: "โน้ตส่วนตัว" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id)}
              className={cn(
                "min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-colors",
                categoryFilter === f.id
                  ? "bg-[#1E40AF] text-white"
                  : "bg-secondary text-foreground hover:bg-secondary/80"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden rounded-xl border border-border bg-background p-1 md:inline-flex">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={cn(
                "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold",
                viewMode === "month"
                  ? "bg-[#1E40AF] text-white"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <CalendarIcon className="h-4 w-4" />
              รายเดือน
            </button>
            <button
              type="button"
              onClick={() => setViewMode("agenda")}
              className={cn(
                "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold",
                viewMode === "agenda"
                  ? "bg-[#1E40AF] text-white"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <List className="h-4 w-4" />
              รายการ
            </button>
          </div>

          <Button
            type="button"
            className="min-h-[44px] gap-2 text-sm"
            onClick={() => openNewEvent()}
          >
            <Plus className="h-4 w-4" />
            เพิ่มกิจกรรม / โน้ต
          </Button>
        </div>
      </div>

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
            aria-label="ปิดการแจ้งเตือน"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Desktop Month Grid View */}
      {viewMode === "month" ? (
        <div className="hidden min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-2xs md:block">
          <div className="flex items-center justify-between border-b border-border bg-secondary/50 px-5 py-3.5">
            <h2 className="text-lg font-bold text-foreground">
              {THAI_MONTH_NAMES[monthCursor.month - 1]} พ.ศ.{" "}
              {monthCursor.year + 543}
            </h2>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[38px]"
                onClick={() => shiftMonth(-1)}
                aria-label="เดือนก่อนหน้า"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[38px] text-sm"
                onClick={() =>
                  setMonthCursor({ year: today.year, month: today.month })
                }
              >
                เดือนนี้
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[38px]"
                onClick={() => shiftMonth(1)}
                aria-label="เดือนถัดไป"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-border bg-background/70">
            {WEEKDAY_HEADERS.map((h) => (
              <div
                key={h}
                className="border-r border-border/70 py-2.5 text-center text-sm font-bold text-muted-foreground last:border-r-0"
              >
                {h}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-border/70">
            {monthGridCells.map((cell, idx) => {
              const isToday = cell.isoDate === today.isoDate;
              return (
                <div
                  key={cell.isoDate ?? `empty-${idx}`}
                  className={cn(
                    "min-h-[118px] p-2",
                    cell.isoDate ? "bg-card" : "bg-secondary/25"
                  )}
                >
                  {cell.isoDate && cell.dayNum ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold tabular-nums",
                            isToday
                              ? "bg-[#1E40AF] text-white"
                              : "text-foreground"
                          )}
                        >
                          {cell.dayNum}
                        </span>
                        <button
                          type="button"
                          onClick={() => openNewEvent(cell.isoDate!)}
                          className="cursor-pointer rounded p-1 text-muted-foreground/60 hover:bg-secondary hover:text-[#1E40AF]"
                          aria-label={`เพิ่มกิจกรรมวันที่ ${cell.isoDate}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-1.5 space-y-1">
                        {cell.dayEvents.slice(0, 3).map((ev) => {
                          const meta = CALENDAR_CATEGORY_META[ev.category];
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={() => openEditEvent(ev)}
                              className={cn(
                                "flex w-full cursor-pointer items-center gap-1 rounded-md border px-1.5 py-1 text-left text-[12px] font-semibold transition-opacity hover:opacity-85",
                                meta.badgeClass
                              )}
                            >
                              {ev.publish_to_students ? (
                                <Megaphone className="h-3 w-3 shrink-0" />
                              ) : null}
                              <span className="truncate">{ev.title}</span>
                            </button>
                          );
                        })}
                        {cell.dayEvents.length > 3 ? (
                          <p className="px-1 text-[12px] font-medium text-muted-foreground">
                            +{cell.dayEvents.length - 3} รายการ
                          </p>
                        ) : null}
                      </div>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Agenda List (Always shown on mobile, and on desktop when agenda mode or below month) */}
      <div className={cn("space-y-3", viewMode === "month" ? "md:hidden" : "")}>
        {filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
            ยังไม่มีรายการกิจกรรมหรือโน้ตในหมวดหมู่นี้
          </div>
        ) : (
          filteredEvents.map((ev) => {
            const meta = CALENDAR_CATEGORY_META[ev.category];
            return (
              <div
                key={ev.id}
                className={cn(
                  "rounded-2xl border border-border border-l-4 bg-card p-4 shadow-2xs",
                  meta.borderClass
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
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
                        {ev.end_date && ev.end_date !== ev.start_date
                          ? ` – ${formatThaiShortDate(ev.end_date)}`
                          : ""}
                      </span>
                      {ev.is_pinned_countdown ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[13px] font-semibold text-amber-800">
                          <Flame className="h-3.5 w-3.5" />
                          นับถอยหลัง
                        </span>
                      ) : null}
                      {ev.publish_to_students ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[13px] font-semibold text-[#1E40AF]">
                          <Megaphone className="h-3.5 w-3.5" />
                          เผยแพร่หน้าแรก
                        </span>
                      ) : null}
                    </div>

                    <h3 className="text-base font-bold text-foreground">
                      {ev.title}
                    </h3>

                    {ev.description ? (
                      <div className="text-sm leading-relaxed text-muted-foreground">
                        <MathContent content={ev.description} />
                      </div>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-[40px] gap-1.5 text-sm"
                      onClick={() => openEditEvent(ev)}
                    >
                      <Pencil className="h-4 w-4" />
                      แก้ไข
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleDeleteEvent(ev)}
                      className="min-h-[40px] gap-1.5 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                      ลบ
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* EVENT ADD/EDIT MODAL */}
      {eventForm ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="เพิ่มหรือแก้ไขกิจกรรมปฏิทิน"
        >
          <form
            onSubmit={handleSaveEvent}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <h3 className="text-lg font-bold text-foreground">
                {eventForm.id ? "แก้ไขกิจกรรม / โน้ต" : "เพิ่มกิจกรรม / โน้ตใหม่"}
              </h3>
              <button
                type="button"
                onClick={() => setEventForm(null)}
                className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  ชื่อกิจกรรม / หัวข้อโน้ต *
                </span>
                <input
                  type="text"
                  required
                  value={eventForm.title}
                  onChange={(e) =>
                    setEventForm((p) => (p ? { ...p, title: e.target.value } : p))
                  }
                  placeholder="เช่น สอบกลางภาค ภาคเรียนที่ 2/2569"
                  className={INPUT_CLASS}
                />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    หมวดหมู่ *
                  </span>
                  <select
                    value={eventForm.category}
                    onChange={(e) =>
                      setEventForm((p) =>
                        p
                          ? {
                              ...p,
                              category: e.target.value as CalendarEventCategory,
                            }
                          : p
                      )
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="school_event">
                      กิจกรรมโรงเรียน (ครูทุกคนร่วมจัดการ)
                    </option>
                    <option value="department_event">
                      กิจกรรมกลุ่มสาระฯ (ครูทุกคนร่วมจัดการ)
                    </option>
                    <option value="personal_note">
                      โน้ตส่วนตัว (เห็นเฉพาะฉัน)
                    </option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    วันที่เริ่มต้น *
                  </span>
                  <input
                    type="date"
                    required
                    value={eventForm.start_date}
                    onChange={(e) =>
                      setEventForm((p) =>
                        p ? { ...p, start_date: e.target.value } : p
                      )
                    }
                    className={INPUT_CLASS}
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-sm font-semibold text-foreground">
                    วันที่สิ้นสุด (ถ้าหลายวัน)
                  </span>
                  <input
                    type="date"
                    value={eventForm.end_date}
                    onChange={(e) =>
                      setEventForm((p) =>
                        p ? { ...p, end_date: e.target.value } : p
                      )
                    }
                    className={INPUT_CLASS}
                  />
                </label>

                <div className="flex items-end pb-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={eventForm.is_all_day}
                      onChange={(e) =>
                        setEventForm((p) =>
                          p ? { ...p, is_all_day: e.target.checked } : p
                        )
                      }
                      className="h-4 w-4 rounded border-border accent-[#1E40AF]"
                    />
                    <span>ตลอดวัน</span>
                  </label>
                </div>
              </div>

              {!eventForm.is_all_day ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-semibold text-foreground">
                      เวลาเริ่ม
                    </span>
                    <input
                      type="time"
                      value={eventForm.start_time}
                      onChange={(e) =>
                        setEventForm((p) =>
                          p ? { ...p, start_time: e.target.value } : p
                        )
                      }
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-sm font-semibold text-foreground">
                      เวลาสิ้นสุด
                    </span>
                    <input
                      type="time"
                      value={eventForm.end_time}
                      onChange={(e) =>
                        setEventForm((p) =>
                          p ? { ...p, end_time: e.target.value } : p
                        )
                      }
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>
              ) : null}

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  รายละเอียด (รองรับสมการ KaTeX เช่น $...$)
                </span>
                <textarea
                  rows={3}
                  value={eventForm.description}
                  onChange={(e) =>
                    setEventForm((p) =>
                      p ? { ...p, description: e.target.value } : p
                    )
                  }
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20"
                />
              </label>

              {/* Countdown pin */}
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-background/70 px-4 py-3 text-sm font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={eventForm.is_pinned_countdown}
                  onChange={(e) =>
                    setEventForm((p) =>
                      p ? { ...p, is_pinned_countdown: e.target.checked } : p
                    )
                  }
                  className="h-4 w-4 rounded border-border accent-[#1E40AF]"
                />
                <Flame className="h-4 w-4 text-amber-500" />
                <span>ปักหมุดขึ้นแถบนับถอยหลัง (หน้าภาพรวมวันนี้)</span>
              </label>

              {/* Admin-Only Student Homepage Announcement Toggle */}
              {isAdmin ? (
                <div className="space-y-3 rounded-xl border border-[#1E40AF]/30 bg-[#EFF6FF]/60 p-4">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-bold text-[#1E40AF]">
                    <input
                      type="checkbox"
                      checked={eventForm.publish_to_students}
                      onChange={(e) =>
                        setEventForm((p) =>
                          p
                            ? { ...p, publish_to_students: e.target.checked }
                            : p
                        )
                      }
                      className="h-4 w-4 rounded border-border accent-[#1E40AF]"
                    />
                    <Megaphone className="h-4 w-4" />
                    <span>
                      เผยแพร่ให้นักเรียนเห็น (ขึ้นบล็อกประกาศหน้าแรก) — เฉพาะแอดมิน
                    </span>
                  </label>

                  {eventForm.publish_to_students ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block space-y-1">
                        <span className="text-[13px] font-semibold text-foreground">
                          ป้ายหมวดประกาศ (เช่น ประกาศสอบ, ห้องเรียน)
                        </span>
                        <input
                          type="text"
                          value={eventForm.announcement_badge}
                          onChange={(e) =>
                            setEventForm((p) =>
                              p
                                ? { ...p, announcement_badge: e.target.value }
                                : p
                            )
                          }
                          placeholder="ประกาศกลุ่มสาระฯ"
                          className={INPUT_CLASS}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[13px] font-semibold text-foreground">
                          ลิงก์ที่เกี่ยวข้อง (เช่น /student/assessments)
                        </span>
                        <input
                          type="text"
                          value={eventForm.related_url}
                          onChange={(e) =>
                            setEventForm((p) =>
                              p ? { ...p, related_url: e.target.value } : p
                            )
                          }
                          placeholder="/student/dashboard หรือ https://..."
                          className={INPUT_CLASS}
                        />
                      </label>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              {eventForm.id ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => {
                    const found = events.find((e) => e.id === eventForm.id);
                    if (found) handleDeleteEvent(found);
                  }}
                  className="min-h-[44px] gap-1.5 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                  ลบกิจกรรม
                </Button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] text-sm"
                  onClick={() => setEventForm(null)}
                >
                  ยกเลิก
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="min-h-[44px] gap-2 px-5 text-sm"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  บันทึกกิจกรรม
                </Button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
