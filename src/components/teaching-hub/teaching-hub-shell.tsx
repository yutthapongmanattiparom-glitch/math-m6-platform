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
      <div className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="min-w-0">
          <div className="decision-block inline-flex items-center gap-2 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
            <CalendarRange className="h-3.5 w-3.5 text-[#E8C684]" />
            TEACHER OPERATIONS HUB • โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B]">
            บริหารจัดการงานสอน
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ศูนย์รวมตารางสอนรายบุคคล (รองรับ 30+ คาบ/สัปดาห์) ตารางเทียบคาบว่างทั้งทีม
            บันทึกจุดที่สอนค้างไว้ ปฏิทินกิจกรรม และบอร์ดสนทนาฝากคาบสอน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
            <span>ภาคเรียน:</span>
            <select
              value={selectedTerm}
              onChange={(e) => navigateHub(activeTab, e.target.value)}
              className="min-h-[44px] rounded-[3px] border-[1.5px] border-[#2B2D2F] bg-white px-3.5 py-2 font-geist text-sm font-bold text-[#1E293B] focus:border-[#1E40AF] focus:outline-none"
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
        <div className="diagram-box inline-flex min-w-full gap-1.5 p-1.5 sm:min-w-0">
          {hubTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => navigateHub(tab.key)}
                className={cn(
                  "inline-flex min-h-[44px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-[3px] border-[1.5px] px-4 py-2 text-sm font-bold transition-colors",
                  isActive
                    ? "border-[#2B2D2F] bg-[#2B2D2F] text-white"
                    : "border-transparent text-muted-foreground hover:border-[#CBD5E1] hover:bg-[#ECEEEB]/70 hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? "text-[#E8C684]" : "text-[#1E40AF]"
                  )}
                />
                <span>{tab.label}</span>
                {tab.badgeCount && tab.badgeCount > 0 ? (
                  <span
                    className={cn(
                      "inline-flex h-5 min-w-5 items-center justify-center rounded-[3px] px-1.5 font-geist text-[12px] font-bold tabular-nums",
                      isActive
                        ? "bg-[#E8C684] text-[#1E293B]"
                        : "bg-rose-600 text-white"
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
