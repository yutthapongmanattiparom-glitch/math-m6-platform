"use client";

import React, { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ClipboardCopy,
  Copy,
  Grid2X2,
  HandHelping,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import {
  copyTimetableFromTermAction,
  deleteTimetableSlotAction,
  upsertTimetableSlotAction,
} from "@/app/actions/teaching-hub";
import { Button } from "@/components/ui/button";
import {
  SCHOOL_DAYS,
  SCHOOL_PERIODS,
  SLOT_COLOR_STYLES,
  SLOT_TYPE_LABELS,
  TIMETABLE_QUICK_PRESETS,
  getSlotColorStyle,
  type ClassroomOption,
  type TeacherSummary,
  type TimetableSlotRow,
} from "@/lib/teaching-hub/constants";
import { cn } from "@/lib/utils";
import type { TimetableSlotType } from "@/types/database";

interface TimetableTabProps {
  currentUserId: string;
  currentRole: "admin" | "teacher";
  selectedTerm: string;
  availableTerms: string[];
  teachers: TeacherSummary[];
  classrooms: ClassroomOption[];
  allSlots: TimetableSlotRow[];
  onRequestSubstitute?: (slot: TimetableSlotRow) => void;
}

type TimetableViewMode = "mine" | "colleague" | "team_matrix";

interface SlotFormState {
  existingId: string | null;
  teacher_id: string;
  day_of_week: number;
  period_no: number;
  subject_code: string;
  subject_name: string;
  room_label: string;
  building_room: string;
  slot_type: TimetableSlotType;
  classroom_id: string;
  color_tag: string;
}

const INPUT_CLASS =
  "w-full min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20";

export function TimetableTab({
  currentUserId,
  currentRole,
  selectedTerm,
  availableTerms,
  teachers,
  classrooms,
  allSlots,
  onRequestSubstitute,
}: TimetableTabProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [viewMode, setViewMode] = useState<TimetableViewMode>("mine");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(
    teachers.find((t) => t.id !== currentUserId)?.id ?? currentUserId
  );
  const [mobileDay, setMobileDay] = useState<number>(1);
  const [slotForm, setSlotForm] = useState<SlotFormState | null>(null);
  const [copiedSlot, setCopiedSlot] = useState<TimetableSlotRow | null>(null);
  const [copyTermOpen, setCopyTermOpen] = useState(false);
  const [copySourceTerm, setCopySourceTerm] = useState<string>(
    availableTerms.find((t) => t !== selectedTerm) ?? "1/2569"
  );
  const [copyOverwrite, setCopyOverwrite] = useState(false);
  const [selectedMatrixCell, setSelectedMatrixCell] = useState<{
    dayOfWeek: number;
    periodNo: number;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const activeTeacherId =
    viewMode === "mine" ? currentUserId : selectedTeacherId;
  const canEditActiveTeacher =
    viewMode === "mine" || currentRole === "admin";

  const activeTeacherSlots = useMemo(() => {
    return allSlots.filter((s) => s.teacher_id === activeTeacherId);
  }, [allSlots, activeTeacherId]);

  const slotLookup = useMemo(() => {
    const map = new Map<string, TimetableSlotRow>();
    for (const slot of activeTeacherSlots) {
      map.set(`${slot.day_of_week}-${slot.period_no}`, slot);
    }
    return map;
  }, [activeTeacherSlots]);

  // Workload summary
  const workloadStats = useMemo(() => {
    const total = activeTeacherSlots.length;
    const teaching = activeTeacherSlots.filter(
      (s) => s.slot_type === "teaching"
    ).length;
    const activityOrDuty = total - teaching;
    return { total, teaching, activityOrDuty };
  }, [activeTeacherSlots]);

  // Team Free-Slot Matrix lookup: key = `${day}-${period}` -> Set of busy teacherIds
  const teamBusyMap = useMemo(() => {
    const map = new Map<string, Map<string, TimetableSlotRow>>();
    for (const slot of allSlots) {
      const key = `${slot.day_of_week}-${slot.period_no}`;
      let busy = map.get(key);
      if (!busy) {
        busy = new Map<string, TimetableSlotRow>();
        map.set(key, busy);
      }
      busy.set(slot.teacher_id, slot);
    }
    return map;
  }, [allSlots]);

  function openSlotEditor(dayOfWeek: number, periodNo: number) {
    if (!canEditActiveTeacher) return;
    setFeedback(null);

    // If user is in copy-paste mode, paste immediately into target slot!
    if (copiedSlot) {
      startTransition(async () => {
        const result = await upsertTimetableSlotAction({
          teacher_id: activeTeacherId,
          academic_term: selectedTerm,
          day_of_week: dayOfWeek,
          period_no: periodNo,
          subject_code: copiedSlot.subject_code ?? "",
          subject_name: copiedSlot.subject_name,
          room_label: copiedSlot.room_label ?? "",
          building_room: copiedSlot.building_room ?? "",
          slot_type: copiedSlot.slot_type,
          classroom_id: copiedSlot.classroom_id ?? "",
          color_tag: copiedSlot.color_tag ?? "blue",
        });

        if (!result.ok) {
          setFeedback({
            type: "error",
            message: result.error ?? "ไม่สามารถวางคาบสอนได้",
          });
          return;
        }

        const dayLabel =
          SCHOOL_DAYS.find((d) => d.dayOfWeek === dayOfWeek)?.shortLabel ?? "";
        setFeedback({
          type: "success",
          message: `วาง "${copiedSlot.subject_name}" ลง${dayLabel} คาบ ${periodNo} เรียบร้อยแล้ว`,
        });
        router.refresh();
      });
      return;
    }

    const existing = slotLookup.get(`${dayOfWeek}-${periodNo}`);
    setSlotForm({
      existingId: existing?.id ?? null,
      teacher_id: activeTeacherId,
      day_of_week: dayOfWeek,
      period_no: periodNo,
      subject_code: existing?.subject_code ?? "",
      subject_name: existing?.subject_name ?? "",
      room_label: existing?.room_label ?? "",
      building_room: existing?.building_room ?? "",
      slot_type: existing?.slot_type ?? "teaching",
      classroom_id: existing?.classroom_id ?? "",
      color_tag: existing?.color_tag ?? "blue",
    });
  }

  function handleSaveSlot(event: React.FormEvent) {
    event.preventDefault();
    if (!slotForm) return;
    setFeedback(null);

    startTransition(async () => {
      const result = await upsertTimetableSlotAction({
        teacher_id: slotForm.teacher_id,
        academic_term: selectedTerm,
        day_of_week: slotForm.day_of_week,
        period_no: slotForm.period_no,
        subject_code: slotForm.subject_code,
        subject_name: slotForm.subject_name,
        room_label: slotForm.room_label,
        building_room: slotForm.building_room,
        slot_type: slotForm.slot_type,
        classroom_id: slotForm.classroom_id,
        color_tag: slotForm.color_tag,
      });

      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "บันทึกช่องตารางสอนไม่สำเร็จ",
        });
        return;
      }

      setSlotForm(null);
      setFeedback({
        type: "success",
        message: "บันทึกช่องตารางสอนเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleDeleteSlot() {
    if (!slotForm?.existingId) return;
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteTimetableSlotAction(slotForm.existingId!);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ลบช่องตารางสอนไม่สำเร็จ",
        });
        return;
      }
      setSlotForm(null);
      setFeedback({ type: "success", message: "ลบช่องตารางสอนเรียบร้อยแล้ว" });
      router.refresh();
    });
  }

  function handleCopyFromTerm(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const result = await copyTimetableFromTermAction({
        source_term: copySourceTerm,
        target_term: selectedTerm,
        overwrite: copyOverwrite,
      });
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "คัดลอกตารางไม่สำเร็จ",
        });
        return;
      }
      setCopyTermOpen(false);
      setFeedback({
        type: "success",
        message: `คัดลอกตารางสอนจากภาคเรียน ${copySourceTerm} จำนวน ${result.data?.copiedCount ?? 0} คาบเรียบร้อยแล้ว`,
      });
      router.refresh();
    });
  }

  const activeTeacherName =
    teachers.find((t) => t.id === activeTeacherId)?.full_name ?? "ตารางสอนของฉัน";

  const selectedMatrixDetails = useMemo(() => {
    if (!selectedMatrixCell) return null;
    const key = `${selectedMatrixCell.dayOfWeek}-${selectedMatrixCell.periodNo}`;
    const busyMap = teamBusyMap.get(key) ?? new Map<string, TimetableSlotRow>();
    const freeTeachers = teachers.filter((t) => !busyMap.has(t.id));
    const busyTeachers = teachers
      .filter((t) => busyMap.has(t.id))
      .map((t) => ({ teacher: t, slot: busyMap.get(t.id)! }));
    return { freeTeachers, busyTeachers };
  }, [selectedMatrixCell, teamBusyMap, teachers]);

  return (
    <div className="min-w-0 space-y-5">
      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setViewMode("mine");
              setCopiedSlot(null);
            }}
            className={cn(
              "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
              viewMode === "mine"
                ? "bg-[#1E40AF] text-white"
                : "bg-secondary text-foreground hover:bg-secondary/80"
            )}
          >
            <User className="h-4 w-4" />
            ตารางสอนของฉัน
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode("colleague");
              setCopiedSlot(null);
            }}
            className={cn(
              "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
              viewMode === "colleague"
                ? "bg-[#1E40AF] text-white"
                : "bg-secondary text-foreground hover:bg-secondary/80"
            )}
          >
            <Users className="h-4 w-4" />
            ดูตารางเพื่อนครู
          </button>

          <button
            type="button"
            onClick={() => {
              setViewMode("team_matrix");
              setCopiedSlot(null);
            }}
            className={cn(
              "inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
              viewMode === "team_matrix"
                ? "bg-[#1E40AF] text-white"
                : "bg-secondary text-foreground hover:bg-secondary/80"
            )}
          >
            <Grid2X2 className="h-4 w-4" />
            ตารางเทียบคาบว่างทั้งทีม
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {viewMode === "colleague" ? (
            <select
              aria-label="เลือกครูผู้สอน"
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-medium text-foreground focus:border-[#1E40AF] focus:outline-none"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                  {t.id === currentUserId ? " (ฉัน)" : ""}
                </option>
              ))}
            </select>
          ) : null}

          {viewMode === "mine" ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px] gap-2 text-sm"
              onClick={() => setCopyTermOpen((prev) => !prev)}
            >
              <Copy className="h-4 w-4" />
              คัดลอกตารางจากภาคเรียนก่อน
            </Button>
          ) : null}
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
            aria-label="ปิดการแจ้งเตือน"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Copy from Previous Term Panel */}
      {copyTermOpen && viewMode === "mine" ? (
        <form
          onSubmit={handleCopyFromTerm}
          className="flex flex-wrap items-end gap-4 rounded-2xl border border-[#1E40AF]/30 bg-card p-5 shadow-xs"
        >
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-foreground">
              เลือกภาคเรียนต้นทางที่ต้องการคัดลอก
            </span>
            <select
              value={copySourceTerm}
              onChange={(e) => setCopySourceTerm(e.target.value)}
              className={INPUT_CLASS}
            >
              {availableTerms
                .filter((t) => t !== selectedTerm)
                .map((term) => (
                  <option key={term} value={term}>
                    ภาคเรียน {term}
                  </option>
                ))}
            </select>
          </label>

          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={copyOverwrite}
              onChange={(e) => setCopyOverwrite(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-[#1E40AF]"
            />
            <span>เขียนทับช่องที่มีอยู่แล้วในภาคเรียน {selectedTerm}</span>
          </label>

          <div className="flex items-center gap-2">
            <Button
              type="submit"
              disabled={isPending}
              className="min-h-[44px] gap-2 text-sm"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              ยืนยันคัดลอก
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px] text-sm"
              onClick={() => setCopyTermOpen(false)}
            >
              ยกเลิก
            </Button>
          </div>
        </form>
      ) : null}

      {/* Copy-Paste Active Banner */}
      {copiedSlot ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E40AF]/40 bg-[#EFF6FF] px-4 py-3 text-sm text-[#1E40AF]">
          <div className="flex items-center gap-2 font-semibold">
            <ClipboardCopy className="h-4 w-4 shrink-0" />
            <span>
              โหมดวางคาบซ้ำ: คลิกที่ช่องใดก็ได้ในตารางเพื่อวาง &ldquo;
              {[copiedSlot.subject_code, copiedSlot.subject_name]
                .filter(Boolean)
                .join(" ")}
              &rdquo;
              {copiedSlot.room_label ? ` (${copiedSlot.room_label})` : ""}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setCopiedSlot(null)}
            className="min-h-[36px] bg-white text-sm"
          >
            ออกจากโหมดคัดลอก
          </Button>
        </div>
      ) : null}

      {/* PERSONAL / COLLEAGUE TIMETABLE VIEW */}
      {viewMode !== "team_matrix" ? (
        <div className="min-w-0 space-y-4">
          {/* Workload Counter */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card px-5 py-4 shadow-2xs">
            <div>
              <p className="text-base font-bold text-foreground">
                ตารางสอน: {activeTeacherName} (ภาคเรียน {selectedTerm})
              </p>
              <p className="text-sm text-muted-foreground">
                {canEditActiveTeacher
                  ? "คลิกที่ช่องตารางเพื่อเพิ่ม แก้ไข หรือลบคาบสอน (รองรับ 30 คาบ/สัปดาห์ขึ้นไป)"
                  : "โหมดดูตารางเพื่อนครู (อ่านอย่างเดียว)"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl border border-[#1E40AF]/25 bg-[#EFF6FF] px-4 py-2 text-right">
                <p className="text-[13px] font-medium text-[#1E40AF]">
                  ภาระงานรวมที่บันทึก
                </p>
                <p className="text-lg font-bold tabular-nums text-[#1E40AF]">
                  {workloadStats.total}{" "}
                  <span className="text-sm font-medium text-muted-foreground">
                    / 30 คาบ/สัปดาห์
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background px-3.5 py-2 text-[13px] text-muted-foreground">
                <p>
                  คาบสอน:{" "}
                  <strong className="text-foreground tabular-nums">
                    {workloadStats.teaching}
                  </strong>
                </p>
                <p>
                  กิจกรรม/PLC:{" "}
                  <strong className="text-foreground tabular-nums">
                    {workloadStats.activityOrDuty}
                  </strong>
                </p>
              </div>
            </div>
          </div>

          {/* Desktop 5x10 Timetable Grid */}
          <div className="hidden min-w-0 overflow-x-auto rounded-2xl border border-border bg-card shadow-2xs md:block">
            <table className="w-full min-w-[1040px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-secondary/70">
                  <th className="w-24 border-r border-border px-3 py-3 text-center text-sm font-bold text-foreground">
                    วัน / คาบ
                  </th>
                  {SCHOOL_PERIODS.map((p) => (
                    <th
                      key={p.periodNo}
                      className="border-r border-border/80 px-2 py-2.5 text-center last:border-r-0"
                    >
                      <p className="text-sm font-bold text-foreground">
                        {p.label}
                      </p>
                      <p className="text-[12px] font-medium tabular-nums text-muted-foreground">
                        {p.startTime}-{p.endTime}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {SCHOOL_DAYS.map((day) => (
                  <tr key={day.dayOfWeek}>
                    <th className="border-r border-border bg-secondary/40 px-3 py-3 text-center text-sm font-bold text-foreground">
                      <div>{day.fullLabel}</div>
                    </th>
                    {SCHOOL_PERIODS.map((p) => {
                      const slot = slotLookup.get(
                        `${day.dayOfWeek}-${p.periodNo}`
                      );
                      const style = slot
                        ? getSlotColorStyle(slot.color_tag)
                        : null;

                      return (
                        <td
                          key={p.periodNo}
                          className="h-[104px] w-[10%] border-r border-border/70 p-1.5 align-top last:border-r-0"
                        >
                          {slot && style ? (
                            <div
                              role={canEditActiveTeacher ? "button" : undefined}
                              tabIndex={canEditActiveTeacher ? 0 : undefined}
                              onClick={() =>
                                openSlotEditor(day.dayOfWeek, p.periodNo)
                              }
                              onKeyDown={(e) => {
                                if (
                                  canEditActiveTeacher &&
                                  (e.key === "Enter" || e.key === " ")
                                ) {
                                  e.preventDefault();
                                  openSlotEditor(day.dayOfWeek, p.periodNo);
                                }
                              }}
                              className={cn(
                                "group flex h-full flex-col justify-between rounded-xl border p-2 text-left transition-all",
                                style.bg,
                                style.border,
                                canEditActiveTeacher
                                  ? "cursor-pointer hover:shadow-xs"
                                  : ""
                              )}
                            >
                              <div className="min-w-0">
                                <p
                                  className={cn(
                                    "truncate text-[13px] font-bold leading-tight",
                                    style.text
                                  )}
                                >
                                  {slot.subject_code || slot.subject_name}
                                </p>
                                {slot.subject_code ? (
                                  <p className="mt-0.5 line-clamp-1 text-[12px] text-foreground/80">
                                    {slot.subject_name}
                                  </p>
                                ) : null}
                              </div>

                              <div className="mt-1.5 flex items-end justify-between gap-1">
                                <div className="min-w-0">
                                  {slot.room_label ? (
                                    <p className="truncate text-[12px] font-semibold text-foreground">
                                      {slot.room_label}
                                    </p>
                                  ) : null}
                                  {slot.building_room ? (
                                    <p className="truncate text-[12px] text-muted-foreground">
                                      {slot.building_room}
                                    </p>
                                  ) : null}
                                </div>

                                {canEditActiveTeacher && !copiedSlot ? (
                                  <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                                    {viewMode === "mine" &&
                                    onRequestSubstitute ? (
                                      <button
                                        type="button"
                                        title="ฝากสอนคาบนี้"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onRequestSubstitute(slot);
                                        }}
                                        className="cursor-pointer rounded-md bg-white/85 p-1 text-rose-600 hover:bg-rose-50"
                                      >
                                        <HandHelping className="h-3.5 w-3.5" />
                                      </button>
                                    ) : null}
                                    <button
                                      type="button"
                                      title="คัดลอกช่องนี้ไปวางคาบอื่น"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setCopiedSlot(slot);
                                      }}
                                      className="cursor-pointer rounded-md bg-white/85 p-1 text-muted-foreground hover:text-[#1E40AF]"
                                    >
                                      <ClipboardCopy className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          ) : canEditActiveTeacher ? (
                            <button
                              type="button"
                              onClick={() =>
                                openSlotEditor(day.dayOfWeek, p.periodNo)
                              }
                              className="flex h-full w-full cursor-pointer items-center justify-center rounded-xl border border-dashed border-transparent text-muted-foreground/50 transition-colors hover:border-[#1E40AF]/40 hover:bg-[#EFF6FF]/40 hover:text-[#1E40AF]"
                              aria-label={`เพิ่มคาบ ${day.fullLabel} คาบ ${p.periodNo}`}
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          ) : (
                            <div className="flex h-full items-center justify-center text-[12px] text-muted-foreground/40">
                              ว่าง
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile < md Day-Switcher Card List */}
          <div className="space-y-4 md:hidden">
            <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-border bg-card p-1.5">
              {SCHOOL_DAYS.map((day) => (
                <button
                  key={day.dayOfWeek}
                  type="button"
                  onClick={() => setMobileDay(day.dayOfWeek)}
                  className={cn(
                    "min-h-[44px] cursor-pointer rounded-xl text-sm font-bold transition-colors",
                    mobileDay === day.dayOfWeek
                      ? "bg-[#1E40AF] text-white"
                      : "text-muted-foreground hover:bg-secondary"
                  )}
                >
                  {day.shortLabel}
                </button>
              ))}
            </div>

            <div className="space-y-2.5">
              {SCHOOL_PERIODS.map((p) => {
                const slot = slotLookup.get(`${mobileDay}-${p.periodNo}`);
                const style = slot ? getSlotColorStyle(slot.color_tag) : null;

                return (
                  <div
                    key={p.periodNo}
                    className={cn(
                      "rounded-2xl border p-4 shadow-2xs",
                      slot && style
                        ? cn(style.bg, style.border)
                        : "border-border bg-card"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-white/90 px-2.5 py-1 text-sm font-bold text-foreground">
                          {p.label}
                        </span>
                        <span className="text-[13px] font-medium tabular-nums text-muted-foreground">
                          {p.startTime} – {p.endTime} น.
                        </span>
                      </div>

                      {canEditActiveTeacher ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {slot && viewMode === "mine" && onRequestSubstitute ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="min-h-[40px] gap-1 bg-white text-[13px] text-rose-700 hover:bg-rose-50"
                              onClick={() => onRequestSubstitute(slot)}
                            >
                              <HandHelping className="h-3.5 w-3.5" />
                              ฝากสอนคาบนี้
                            </Button>
                          ) : null}
                          {slot ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="min-h-[40px] bg-white text-[13px]"
                              onClick={() => setCopiedSlot(slot)}
                            >
                              คัดลอก
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            size="sm"
                            variant={slot ? "outline" : "default"}
                            className={cn(
                              "min-h-[40px] text-[13px]",
                              slot ? "bg-white" : ""
                            )}
                            onClick={() => openSlotEditor(mobileDay, p.periodNo)}
                          >
                            {copiedSlot
                              ? "วางที่นี่"
                              : slot
                                ? "แก้ไข"
                                : "+ เพิ่มคาบ"}
                          </Button>
                        </div>
                      ) : null}
                    </div>

                    {slot ? (
                      <div className="mt-2.5 space-y-1">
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
                        {slot.classroom_id ? (
                          <div className="pt-1">
                            <Link
                              href={`/teacher/classrooms/${slot.classroom_id}?tab=attendance`}
                              className="text-sm font-semibold text-[#1E40AF] underline"
                            >
                              เปิดห้องเรียนเพื่อเช็คชื่อ →
                            </Link>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">
                        คาบว่าง
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* TEAM FREE-SLOT MATRIX VIEW */
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4 shadow-2xs">
            <div>
              <h2 className="text-base font-bold text-foreground">
                ตารางเทียบคาบว่างทั้งทีมคณิตศาสตร์ (ภาคเรียน {selectedTerm})
              </h2>
              <p className="text-sm text-muted-foreground">
                คลิกที่ช่องใดก็ได้เพื่อดูรายชื่อครูที่ว่างในวันและคาบนั้น (ครูในระบบทั้งหมด{" "}
                {teachers.length} ท่าน)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[13px] font-medium">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400 bg-emerald-50 px-3 py-1 text-emerald-800">
                <Sparkles className="h-3.5 w-3.5" />
                ว่างตรงกันทุกคน
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1E40AF]/25 bg-[#EFF6FF] px-3 py-1 text-[#1E40AF]">
                มีครูว่างบางท่าน
              </span>
            </div>
          </div>

          <div className="min-w-0 overflow-x-auto rounded-2xl border border-border bg-card shadow-2xs">
            <table className="w-full min-w-[920px] border-collapse text-center">
              <thead>
                <tr className="border-b border-border bg-secondary/70">
                  <th className="w-28 border-r border-border px-3 py-3 text-sm font-bold text-foreground">
                    วัน / คาบ
                  </th>
                  {SCHOOL_PERIODS.map((p) => (
                    <th
                      key={p.periodNo}
                      className="border-r border-border/80 px-2 py-2.5 last:border-r-0"
                    >
                      <p className="text-sm font-bold text-foreground">
                        {p.label}
                      </p>
                      <p className="text-[12px] tabular-nums text-muted-foreground">
                        {p.startTime}-{p.endTime}
                      </p>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {SCHOOL_DAYS.map((day) => (
                  <tr key={day.dayOfWeek}>
                    <th className="border-r border-border bg-secondary/40 px-3 py-3 text-sm font-bold text-foreground">
                      {day.fullLabel}
                    </th>
                    {SCHOOL_PERIODS.map((p) => {
                      const key = `${day.dayOfWeek}-${p.periodNo}`;
                      const busyCount = teamBusyMap.get(key)?.size ?? 0;
                      const freeCount = Math.max(0, teachers.length - busyCount);
                      const allFree =
                        teachers.length > 0 && freeCount === teachers.length;
                      const isSelected =
                        selectedMatrixCell?.dayOfWeek === day.dayOfWeek &&
                        selectedMatrixCell?.periodNo === p.periodNo;

                      return (
                        <td
                          key={p.periodNo}
                          className="border-r border-border/70 p-1.5 last:border-r-0"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedMatrixCell({
                                dayOfWeek: day.dayOfWeek,
                                periodNo: p.periodNo,
                              })
                            }
                            className={cn(
                              "flex min-h-[64px] w-full cursor-pointer flex-col items-center justify-center rounded-xl border px-2 py-2 transition-all",
                              allFree
                                ? "border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                                : freeCount > 0
                                  ? "border-[#1E40AF]/20 bg-[#EFF6FF]/60 text-[#1E40AF] hover:bg-[#EFF6FF]"
                                  : "border-border bg-secondary/50 text-muted-foreground",
                              isSelected ? "ring-2 ring-[#1E40AF]" : ""
                            )}
                          >
                            <span className="text-base font-bold tabular-nums">
                              ว่าง {freeCount}
                            </span>
                            <span className="text-[12px] font-medium">
                              {allFree ? "ว่างทุกคน" : `จาก ${teachers.length}`}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedMatrixCell && selectedMatrixDetails ? (
            <div className="rounded-2xl border border-[#1E40AF]/30 bg-card p-5 shadow-xs">
              <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <h3 className="text-base font-bold text-foreground">
                    รายละเอียดคาบว่าง:{" "}
                    {
                      SCHOOL_DAYS.find(
                        (d) => d.dayOfWeek === selectedMatrixCell.dayOfWeek
                      )?.fullLabel
                    }{" "}
                    คาบที่ {selectedMatrixCell.periodNo} (
                    {
                      SCHOOL_PERIODS.find(
                        (p) => p.periodNo === selectedMatrixCell.periodNo
                      )?.startTime
                    }{" "}
                    –{" "}
                    {
                      SCHOOL_PERIODS.find(
                        (p) => p.periodNo === selectedMatrixCell.periodNo
                      )?.endTime
                    }{" "}
                    น.)
                  </h3>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedMatrixCell(null)}
                >
                  <X className="h-4 w-4" />
                  ปิด
                </Button>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-sm font-bold text-emerald-900">
                    ครูที่ว่างในคาบนี้ ({selectedMatrixDetails.freeTeachers.length}{" "}
                    ท่าน)
                  </p>
                  {selectedMatrixDetails.freeTeachers.length === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      ไม่มีครูที่ว่างในคาบนี้
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-sm text-emerald-950">
                      {selectedMatrixDetails.freeTeachers.map((t) => (
                        <li key={t.id} className="font-medium">
                          • {t.full_name}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-background/70 p-4">
                  <p className="text-sm font-bold text-foreground">
                    ครูที่มีคาบสอน/ภารกิจ ({selectedMatrixDetails.busyTeachers.length}{" "}
                    ท่าน)
                  </p>
                  {selectedMatrixDetails.busyTeachers.length === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">
                      ไม่มีครูติดคาบสอนในเวลานี้
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
                      {selectedMatrixDetails.busyTeachers.map(
                        ({ teacher, slot }) => (
                          <li key={teacher.id}>
                            <strong className="text-foreground">
                              {teacher.full_name}
                            </strong>{" "}
                            —{" "}
                            {[slot.subject_code, slot.subject_name, slot.room_label]
                              .filter(Boolean)
                              .join(" ")}
                          </li>
                        )
                      )}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* SLOT EDITOR MODAL */}
      {slotForm ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขช่องตารางสอน"
        >
          <form
            onSubmit={handleSaveSlot}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  {slotForm.existingId ? "แก้ไขช่องตารางสอน" : "เพิ่มช่องตารางสอน"}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {
                    SCHOOL_DAYS.find(
                      (d) => d.dayOfWeek === slotForm.day_of_week
                    )?.fullLabel
                  }{" "}
                  • คาบที่ {slotForm.period_no} (
                  {
                    SCHOOL_PERIODS.find(
                      (p) => p.periodNo === slotForm.period_no
                    )?.startTime
                  }{" "}
                  –{" "}
                  {
                    SCHOOL_PERIODS.find(
                      (p) => p.periodNo === slotForm.period_no
                    )?.endTime
                  }{" "}
                  น.)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlotForm(null)}
                className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick Presets */}
            <div className="mt-4 space-y-1.5">
              <p className="text-[13px] font-semibold text-muted-foreground">
                ปุ่มลัดเติมกิจกรรมประจำ:
              </p>
              <div className="flex flex-wrap gap-2">
                {TIMETABLE_QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setSlotForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              subject_code: preset.subject_code,
                              subject_name: preset.subject_name,
                              slot_type: preset.slot_type,
                              color_tag: preset.color_tag,
                            }
                          : prev
                      )
                    }
                    className="min-h-[38px] cursor-pointer rounded-lg border border-border bg-secondary/70 px-3 py-1.5 text-[13px] font-semibold text-foreground transition-colors hover:border-[#1E40AF]/40 hover:bg-[#EFF6FF] hover:text-[#1E40AF]"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  รหัสวิชา
                </span>
                <input
                  type="text"
                  value={slotForm.subject_code}
                  onChange={(e) =>
                    setSlotForm((prev) =>
                      prev ? { ...prev, subject_code: e.target.value } : prev
                    )
                  }
                  placeholder="เช่น ค33201"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  ประเภทคาบ *
                </span>
                <select
                  value={slotForm.slot_type}
                  onChange={(e) =>
                    setSlotForm((prev) =>
                      prev
                        ? {
                            ...prev,
                            slot_type: e.target.value as TimetableSlotType,
                          }
                        : prev
                    )
                  }
                  className={INPUT_CLASS}
                >
                  <option value="teaching">คาบสอน</option>
                  <option value="activity">กิจกรรมพัฒนาผู้เรียน</option>
                  <option value="duty">งานประจำ / PLC</option>
                </select>
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-sm font-semibold text-foreground">
                  ชื่อวิชา / กิจกรรม *
                </span>
                <input
                  type="text"
                  required
                  value={slotForm.subject_name}
                  onChange={(e) =>
                    setSlotForm((prev) =>
                      prev ? { ...prev, subject_name: e.target.value } : prev
                    )
                  }
                  placeholder="เช่น คณิตศาสตร์เพิ่มเติม ม.6"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  ห้องเรียน (เช่น ม.6/1)
                </span>
                <input
                  type="text"
                  value={slotForm.room_label}
                  onChange={(e) =>
                    setSlotForm((prev) =>
                      prev ? { ...prev, room_label: e.target.value } : prev
                    )
                  }
                  placeholder="ม.6/1"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-foreground">
                  เลขห้อง / อาคาร (เช่น G.18, 363)
                </span>
                <input
                  type="text"
                  value={slotForm.building_room}
                  onChange={(e) =>
                    setSlotForm((prev) =>
                      prev ? { ...prev, building_room: e.target.value } : prev
                    )
                  }
                  placeholder="363"
                  className={INPUT_CLASS}
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-sm font-semibold text-foreground">
                  ผูกกับห้องเรียนในระบบ (เพื่อเปิดปุ่มลัดเช็คชื่อ / สั่งงาน)
                </span>
                <select
                  value={slotForm.classroom_id}
                  onChange={(e) => {
                    const cid = e.target.value;
                    const matched = classrooms.find((c) => c.id === cid);
                    setSlotForm((prev) =>
                      prev
                        ? {
                            ...prev,
                            classroom_id: cid,
                            room_label: prev.room_label || matched?.name || "",
                          }
                        : prev
                    );
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="">— ไม่ผูกกับห้องเรียนในระบบ —</option>
                  {classrooms.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (ภาคเรียน {c.semester}/{c.academic_year})
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1.5 sm:col-span-2">
                <span className="text-sm font-semibold text-foreground">
                  สีป้ายช่องตาราง
                </span>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(SLOT_COLOR_STYLES).map(([key, style]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setSlotForm((prev) =>
                          prev ? { ...prev, color_tag: key } : prev
                        )
                      }
                      className={cn(
                        "inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1 text-[13px] font-semibold",
                        style.bg,
                        style.border,
                        style.text,
                        slotForm.color_tag === key
                          ? "ring-2 ring-[#1E40AF]"
                          : ""
                      )}
                    >
                      <span
                        className={cn("h-2.5 w-2.5 rounded-full", style.dot)}
                      />
                      {style.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              {slotForm.existingId ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={handleDeleteSlot}
                    className="min-h-[44px] gap-1.5 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    ลบคาบนี้
                  </Button>
                  {viewMode === "mine" && onRequestSubstitute ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => {
                        const existing = slotLookup.get(
                          `${slotForm.day_of_week}-${slotForm.period_no}`
                        );
                        if (existing) {
                          setSlotForm(null);
                          onRequestSubstitute(existing);
                        }
                      }}
                      className="min-h-[44px] gap-1.5 border-rose-300 bg-rose-50/70 text-sm text-rose-800 hover:bg-rose-100"
                    >
                      <HandHelping className="h-4 w-4" />
                      ฝากสอนคาบนี้
                    </Button>
                  ) : null}
                </div>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] text-sm"
                  onClick={() => setSlotForm(null)}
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
                  บันทึกช่องตาราง
                </Button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
