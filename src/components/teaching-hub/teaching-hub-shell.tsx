"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  Clock,
  LayoutDashboard,
  MessageSquareText,
} from "lucide-react";
import { BoardTab } from "@/components/teaching-hub/board-tab";
import { CalendarTab } from "@/components/teaching-hub/calendar-tab";
import { OverviewTab } from "@/components/teaching-hub/overview-tab";
import { TimetableTab } from "@/components/teaching-hub/timetable-tab";
import type {
  BoardCommentRow,
  BoardPostRow,
  ClassroomOption,
  LessonOption,
  LessonPacingNoteRow,
  TeacherSummary,
  TeachingCalendarEventRow,
  TimetableSlotRow,
} from "@/lib/teaching-hub/constants";
import { cn } from "@/lib/utils";

export type TeachingHubTabKey = "overview" | "timetable" | "calendar" | "board";

interface TeachingHubShellProps {
  activeTab: TeachingHubTabKey;
  currentUserId: string;
  currentRole: "admin" | "teacher";
  selectedTerm: string;
  availableTerms: string[];
  teachers: TeacherSummary[];
  classrooms: ClassroomOption[];
  lessons: LessonOption[];
  timetableSlots: TimetableSlotRow[];
  pacingNotes: LessonPacingNoteRow[];
  calendarEvents: TeachingCalendarEventRow[];
  boardPosts: BoardPostRow[];
  boardComments: BoardCommentRow[];
  migrationPending: boolean;
}

export function TeachingHubShell({
  activeTab,
  currentUserId,
  currentRole,
  selectedTerm,
  availableTerms,
  teachers,
  classrooms,
  lessons,
  timetableSlots,
  pacingNotes,
  calendarEvents,
  boardPosts,
  boardComments,
  migrationPending,
}: TeachingHubShellProps) {
  const router = useRouter();
  const [prefillBoardSlot, setPrefillBoardSlot] =
    useState<TimetableSlotRow | null>(null);

  const mySlots = useMemo(
    () => timetableSlots.filter((s) => s.teacher_id === currentUserId),
    [timetableSlots, currentUserId]
  );

  const openBoardCount = useMemo(
    () =>
      boardPosts.filter(
        (p) =>
          p.status === "open" &&
          (p.category === "substitute_request" ||
            p.category === "swap_request" ||
            p.category === "task_handoff")
      ).length,
    [boardPosts]
  );

  const navigateHub = useCallback(
    (nextTab: TeachingHubTabKey, nextTerm: string = selectedTerm) => {
      const params = new URLSearchParams();
      params.set("tab", nextTab);
      params.set("term", nextTerm);
      router.push(`/teacher/teaching-hub?${params.toString()}`);
    },
    [router, selectedTerm]
  );

  const handleRequestSubstitute = useCallback(
    (slot: TimetableSlotRow) => {
      setPrefillBoardSlot(slot);
      navigateHub("board");
    },
    [navigateHub]
  );

  const handleConsumePrefill = useCallback(() => {
    setPrefillBoardSlot(null);
  }, []);

  const hubTabs: ReadonlyArray<{
    key: TeachingHubTabKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }> = [
    { key: "overview", label: "ภาพรวมวันนี้", icon: LayoutDashboard },
    { key: "timetable", label: "ตารางสอนและคาบว่าง", icon: Clock },
    { key: "calendar", label: "ปฏิทินและโน้ต", icon: CalendarDays },
    {
      key: "board",
      label: "บอร์ดสนทนาและฝากคาบ",
      icon: MessageSquareText,
      badgeCount: openBoardCount,
    },
  ];

  return (
    <div className="min-w-0 space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-2xs">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E40AF]">
            <CalendarRange className="h-4 w-4" />
            กลุ่มสาระการเรียนรู้คณิตศาสตร์ • โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            บริหารจัดการงานสอน
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ศูนย์รวมตารางสอนรายบุคคล (รองรับ 30+ คาบ/สัปดาห์) ตารางเทียบคาบว่างทั้งทีม
            บันทึกจุดที่สอนค้างไว้ ปฏิทินกิจกรรม และบอร์ดสนทนาฝากคาบสอน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <span>ภาคเรียน:</span>
            <select
              value={selectedTerm}
              onChange={(e) => navigateHub(activeTab, e.target.value)}
              className="min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-semibold text-foreground focus:border-[#1E40AF] focus:outline-none"
            >
              {availableTerms.map((term) => (
                <option key={term} value={term}>
                  {term}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Migration Pending Warning */}
      {migrationPending ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              ยังไม่ได้รันไฟล์ SQL Migration สำหรับเมนู &ldquo;บริหารจัดการงานสอน&rdquo;
            </p>
            <p className="mt-1">
              กรุณานำไฟล์{" "}
              <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[13px]">
                supabase/migrations/20260427_teacher_operations_hub.sql
              </code>{" "}
              ไปรันใน Supabase SQL Editor เพื่อเปิดใช้งานครบทุกแท็บ
            </p>
          </div>
        </div>
      ) : null}

      {/* 4-Tab Navigation Bar */}
      <div className="overflow-x-auto">
        <div className="inline-flex min-w-full gap-1.5 rounded-2xl border border-border bg-card p-1.5 sm:min-w-0">
          {hubTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => navigateHub(tab.key)}
                className={cn(
                  "inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold transition-colors",
                  isActive
                    ? "bg-[#1E40AF] text-white shadow-xs"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.badgeCount && tab.badgeCount > 0 ? (
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[12px] font-bold tabular-nums",
                      isActive
                        ? "bg-white/25 text-white"
                        : "bg-rose-500 text-white"
                    )}
                  >
                    {tab.badgeCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === "overview" ? (
        <OverviewTab
          currentUserId={currentUserId}
          selectedTerm={selectedTerm}
          mySlots={mySlots}
          pacingNotes={pacingNotes}
          calendarEvents={calendarEvents}
          boardPosts={boardPosts}
          teachers={teachers}
          classrooms={classrooms}
          onSwitchTab={(tab) => navigateHub(tab)}
        />
      ) : null}

      {activeTab === "timetable" ? (
        <TimetableTab
          currentUserId={currentUserId}
          currentRole={currentRole}
          selectedTerm={selectedTerm}
          availableTerms={availableTerms}
          teachers={teachers}
          classrooms={classrooms}
          allSlots={timetableSlots}
          onRequestSubstitute={handleRequestSubstitute}
        />
      ) : null}

      {activeTab === "calendar" ? (
        <CalendarTab
          currentUserId={currentUserId}
          currentRole={currentRole}
          events={calendarEvents}
        />
      ) : null}

      {activeTab === "board" ? (
        <BoardTab
          currentUserId={currentUserId}
          currentRole={currentRole}
          selectedTerm={selectedTerm}
          teachers={teachers}
          classrooms={classrooms}
          lessons={lessons}
          allSlots={timetableSlots}
          mySlots={mySlots}
          posts={boardPosts}
          comments={boardComments}
          prefillSlot={prefillBoardSlot}
          onConsumePrefill={handleConsumePrefill}
        />
      ) : null}
    </div>
  );
}
