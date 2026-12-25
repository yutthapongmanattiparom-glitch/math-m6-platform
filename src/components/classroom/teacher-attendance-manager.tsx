"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CheckCheck,
  CheckCircle2,
  Coins,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Users,
} from "lucide-react";
import {
  createAttendanceSessionAction,
  deleteAttendanceSessionAction,
  saveAttendanceRecordsAction,
  updateAttendanceSessionAction,
} from "@/app/actions/classroom-attendance";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ATTENDANCE_STATUS_META,
  computeStudentAttendanceSummary,
  type AttendanceConfigParams,
} from "@/lib/classroom/attendance";
import { cn } from "@/lib/utils";
import type { AttendanceStatus } from "@/types/database";

export interface AttendanceStudentInfo {
  studentId: string;
  seatNo: number | null;
  studentNo: string | null;
  fullName: string;
}

export interface AttendanceSessionInfo {
  id: string;
  sessionDate: string;
  periodNo: number;
  topic: string | null;
}

export interface AttendanceRecordInfo {
  sessionId: string;
  studentId: string;
  status: AttendanceStatus;
  note: string | null;
}

interface TeacherAttendanceManagerProps {
  classroomId: string;
  students: AttendanceStudentInfo[];
  sessions: AttendanceSessionInfo[];
  records: AttendanceRecordInfo[];
  config: AttendanceConfigParams;
}

interface DraftRow {
  status: AttendanceStatus;
  note: string;
}

const STATUS_OPTIONS: AttendanceStatus[] = [
  "present",
  "late",
  "excused",
  "absent",
];

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatThaiShortDate(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    if (!y || !m || !d) return dateStr;
    return new Date(y, m - 1, d).toLocaleDateString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export function TeacherAttendanceManager({
  classroomId,
  students,
  sessions,
  records,
  config,
}: TeacherAttendanceManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedSessionId, setSelectedSessionId] = useState<string>(
    sessions[0]?.id ?? ""
  );
  const [onlyAtRisk, setOnlyAtRisk] = useState(false);

  // Auto-award bonus points settings when saving attendance
  const [autoPointsEnabled, setAutoPointsEnabled] = useState(true);
  const [presentBonusPoints, setPresentBonusPoints] = useState("5");
  const [lateBonusPoints, setLateBonusPoints] = useState("2");

  // Feedback banner
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Session create/edit dialog
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [sessionDateInput, setSessionDateInput] = useState(getTodayIsoDate());
  const [periodNoInput, setPeriodNoInput] = useState("1");
  const [topicInput, setTopicInput] = useState("");
  const [sessionFormError, setSessionFormError] = useState<string | null>(null);

  // Delete confirm dialog
  const [deleteTarget, setDeleteTarget] =
    useState<AttendanceSessionInfo | null>(null);

  // Build map of saved records by session -> student
  const savedRecordMap = useMemo(() => {
    const map = new Map<string, Map<string, AttendanceRecordInfo>>();
    for (const r of records) {
      let inner = map.get(r.sessionId);
      if (!inner) {
        inner = new Map();
        map.set(r.sessionId, inner);
      }
      inner.set(r.studentId, r);
    }
    return map;
  }, [records]);

  const activeSession = useMemo(
    () =>
      sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? null,
    [sessions, selectedSessionId]
  );

  // Draft attendance state keyed by sessionId -> studentId -> { status, note }
  const [draftsBySession, setDraftsBySession] = useState<
    Record<string, Record<string, DraftRow>>
  >({});

  function getRowDraft(sessionId: string, studentId: string): DraftRow {
    const draft = draftsBySession[sessionId]?.[studentId];
    if (draft) return draft;
    const saved = savedRecordMap.get(sessionId)?.get(studentId);
    return {
      status: saved?.status ?? "present",
      note: saved?.note ?? "",
    };
  }

  function updateRowDraft(
    sessionId: string,
    studentId: string,
    patch: Partial<DraftRow>
  ) {
    setDraftsBySession((prev) => {
      const current = getRowDraft(sessionId, studentId);
      return {
        ...prev,
        [sessionId]: {
          ...(prev[sessionId] ?? {}),
          [studentId]: { ...current, ...patch },
        },
      };
    });
  }

  function handleMarkAllPresent() {
    if (!activeSession) return;
    const nextSessionDraft: Record<string, DraftRow> = {};
    for (const stu of students) {
      const existing = getRowDraft(activeSession.id, stu.studentId);
      nextSessionDraft[stu.studentId] = {
        status: "present",
        note: existing.note,
      };
    }
    setDraftsBySession((prev) => ({
      ...prev,
      [activeSession.id]: nextSessionDraft,
    }));
  }

  function handleSaveSessionAttendance() {
    if (!activeSession || students.length === 0) return;
    setFeedback(null);

    const payloadRecords = students.map((stu) => {
      const row = getRowDraft(activeSession.id, stu.studentId);
      return {
        studentId: stu.studentId,
        status: row.status,
        note: row.note,
      };
    });

    startTransition(async () => {
      const res = await saveAttendanceRecordsAction({
        classroomId,
        sessionId: activeSession.id,
        records: payloadRecords,
        autoPoints: {
          enabled: autoPointsEnabled,
          presentPoints: Math.max(0, Number(presentBonusPoints) || 0),
          latePoints: Math.max(0, Number(lateBonusPoints) || 0),
        },
      });

      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }

      setFeedback({
        type: "success",
        text: res.success ?? "บันทึกการเช็คชื่อเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function openCreateSessionDialog() {
    setEditingSessionId(null);
    setSessionDateInput(getTodayIsoDate());
    setPeriodNoInput("1");
    setTopicInput("");
    setSessionFormError(null);
    setSessionDialogOpen(true);
  }

  function openEditSessionDialog(session: AttendanceSessionInfo) {
    setEditingSessionId(session.id);
    setSessionDateInput(session.sessionDate);
    setPeriodNoInput(String(session.periodNo));
    setTopicInput(session.topic ?? "");
    setSessionFormError(null);
    setSessionDialogOpen(true);
  }

  function handleSubmitSession(event: React.FormEvent) {
    event.preventDefault();
    setSessionFormError(null);
    setFeedback(null);

    const periodNum = Number(periodNoInput);
    startTransition(async () => {
      if (editingSessionId) {
        const res = await updateAttendanceSessionAction({
          classroomId,
          sessionId: editingSessionId,
          sessionDate: sessionDateInput,
          periodNo: periodNum,
          topic: topicInput,
        });
        if (res.error) {
          setSessionFormError(res.error);
          return;
        }
        setSessionDialogOpen(false);
        setFeedback({
          type: "success",
          text: res.success ?? "แก้ไขคาบเรียนเรียบร้อยแล้ว",
        });
        router.refresh();
      } else {
        const res = await createAttendanceSessionAction({
          classroomId,
          sessionDate: sessionDateInput,
          periodNo: periodNum,
          topic: topicInput,
        });
        if (res.error) {
          setSessionFormError(res.error);
          return;
        }
        if (res.sessionId) {
          setSelectedSessionId(res.sessionId);
        }
        setSessionDialogOpen(false);
        setFeedback({
          type: "success",
          text: res.success ?? "สร้างคาบเช็คชื่อเรียบร้อยแล้ว",
        });
        router.refresh();
      }
    });
  }

  function handleConfirmDeleteSession() {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setFeedback(null);
    startTransition(async () => {
      const res = await deleteAttendanceSessionAction({
        classroomId,
        sessionId: targetId,
      });
      setDeleteTarget(null);
      if (res.error) {
        setFeedback({ type: "error", text: res.error });
        return;
      }
      if (selectedSessionId === targetId) {
        const remaining = sessions.filter((s) => s.id !== targetId);
        setSelectedSessionId(remaining[0]?.id ?? "");
      }
      setFeedback({
        type: "success",
        text: res.success ?? "ลบคาบเช็คชื่อเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  // Live counters for active session
  const activeSessionCounts = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      present: 0,
      late: 0,
      excused: 0,
      absent: 0,
    };
    if (!activeSession) return counts;
    for (const stu of students) {
      const draft = draftsBySession[activeSession.id]?.[stu.studentId];
      const saved = savedRecordMap.get(activeSession.id)?.get(stu.studentId);
      const st = draft?.status ?? saved?.status ?? "present";
      counts[st] += 1;
    }
    return counts;
  }, [activeSession, students, draftsBySession, savedRecordMap]);

  // Summary across all sessions per student
  const studentSummaries = useMemo(() => {
    const byStudent = new Map<string, AttendanceStatus[]>();
    for (const r of records) {
      const list = byStudent.get(r.studentId) ?? [];
      list.push(r.status);
      byStudent.set(r.studentId, list);
    }

    return students.map((stu) => ({
      student: stu,
      summary: computeStudentAttendanceSummary(
        stu.studentId,
        byStudent.get(stu.studentId) ?? [],
        config
      ),
    }));
  }, [students, records, config]);

  const atRiskTotal = useMemo(
    () => studentSummaries.filter((item) => item.summary.isAtRisk).length,
    [studentSummaries]
  );

  const visibleSummaryRows = useMemo(
    () =>
      onlyAtRisk
        ? studentSummaries.filter((item) => item.summary.isAtRisk)
        : studentSummaries,
    [studentSummaries, onlyAtRisk]
  );

  return (
    <div className="space-y-6">
      {feedback ? (
        <div
          className={
            feedback.type === "success"
              ? "flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          }
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      ) : null}

      {/* Section 1: Session List + Per-Session Attendance Marking */}
      <div className="grid min-w-0 gap-5 lg:grid-cols-12">
        {/* Sessions list */}
        <Card className="min-w-0 lg:col-span-4">
          <CardHeader className="space-y-3 pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-primary" />
                คาบเช็คชื่อ ({sessions.length})
              </CardTitle>
              <Button
                type="button"
                size="sm"
                onClick={openCreateSessionDialog}
              >
                <Plus className="h-4 w-4" />
                สร้างคาบใหม่
              </Button>
            </div>
            <CardDescription>
              เลือกคาบเรียนเพื่อเช็คชื่อหรือแก้ไขข้อมูลคาบ
            </CardDescription>
          </CardHeader>

          <CardContent className="max-h-[540px] space-y-2 overflow-y-auto">
            {sessions.length === 0 ? (
              <div className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
                ยังไม่มีคาบเช็คชื่อ กดปุ่ม &ldquo;สร้างคาบใหม่&rdquo; เพื่อเริ่มต้น
              </div>
            ) : (
              sessions.map((session) => {
                const isSelected = activeSession?.id === session.id;
                const recordedCount =
                  savedRecordMap.get(session.id)?.size ?? 0;

                return (
                  <div
                    key={session.id}
                    className={cn(
                      "rounded-xl border p-3 transition-colors",
                      isSelected
                        ? "border-primary bg-accent/50"
                        : "border-border bg-card hover:bg-secondary/50"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSessionId(session.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold text-foreground">
                            {formatThaiShortDate(session.sessionDate)}
                          </span>
                          <Badge variant="outline" className="text-xs">
                            คาบที่ {session.periodNo}
                          </Badge>
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {session.topic || "ไม่ได้ระบุหัวข้อที่สอน"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          บันทึกแล้ว {recordedCount}/{students.length} คน
                        </p>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEditSessionDialog(session)}
                          title="แก้ไขคาบเรียน"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(session)}
                          title="ลบคาบเรียน"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Active session check-in table */}
        <Card className="min-w-0 overflow-x-auto lg:col-span-8">
          <CardHeader className="space-y-3 border-b border-border/80 pb-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CalendarCheck className="h-5 w-5 text-primary" />
                  {activeSession
                    ? `เช็คชื่อ ${formatThaiShortDate(activeSession.sessionDate)} (คาบที่ ${activeSession.periodNo})`
                    : "เช็คชื่อรายคาบ"}
                </CardTitle>
                <CardDescription className="mt-1">
                  {activeSession?.topic
                    ? `หัวข้อ: ${activeSession.topic}`
                    : "เลือกสถานะ มา / สาย / ลา / ขาด แล้วกดบันทึกทั้งคาบในครั้งเดียว"}
                </CardDescription>
              </div>

              {activeSession && students.length > 0 ? (
                <div className="grid w-full grid-cols-2 gap-2 md:flex md:w-auto md:flex-wrap md:items-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={handleMarkAllPresent}
                    className="h-11 justify-center text-sm md:h-8.5 md:text-[13px]"
                  >
                    <CheckCheck className="h-4 w-4 text-emerald-600" />
                    มาทั้งหมด
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending}
                    onClick={handleSaveSessionAttendance}
                    className="h-11 justify-center text-sm md:h-8.5 md:text-[13px]"
                  >
                    {isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        กำลังบันทึก...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        บันทึกการเช็คชื่อ
                      </>
                    )}
                  </Button>
                </div>
              ) : null}
            </div>

            {activeSession && students.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-amber-900">
                    <input
                      type="checkbox"
                      checked={autoPointsEnabled}
                      onChange={(e) => setAutoPointsEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-amber-400 text-[#1E40AF]"
                    />
                    <Coins className="h-4 w-4 text-amber-600" />
                    <span>แจกแต้มพิเศษอัตโนมัติเมื่อบันทึกเช็กชื่อ</span>
                  </label>

                  {autoPointsEnabled ? (
                    <div className="flex flex-wrap items-center gap-3 text-amber-900">
                      <span className="inline-flex items-center gap-1.5">
                        มาเรียน
                        <Input
                          type="number"
                          min={0}
                          max={50}
                          value={presentBonusPoints}
                          onChange={(e) => setPresentBonusPoints(e.target.value)}
                          className="h-7 w-16 bg-white px-2 text-center text-xs font-bold"
                        />
                        แต้ม
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        มาสาย
                        <Input
                          type="number"
                          min={0}
                          max={50}
                          value={lateBonusPoints}
                          onChange={(e) => setLateBonusPoints(e.target.value)}
                          className="h-7 w-16 bg-white px-2 text-center text-xs font-bold"
                        />
                        แต้ม
                      </span>
                    </div>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {STATUS_OPTIONS.map((st) => (
                    <Badge
                      key={st}
                      variant="outline"
                      className={cn("tabular-nums", ATTENDANCE_STATUS_META[st].badgeClass)}
                    >
                      {ATTENDANCE_STATUS_META[st].label}: {activeSessionCounts[st]}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}
          </CardHeader>

          <CardContent className="pt-4">
            {!activeSession ? (
              <div className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">
                กรุณาสร้างหรือเลือกคาบเช็คชื่อจากรายการทางซ้าย
              </div>
            ) : students.length === 0 ? (
              <div className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">
                ยังไม่มีนักเรียนในห้องเรียนนี้
              </div>
            ) : (
              <>
                {/* Mobile Touch-Friendly Card List (< md) */}
                <div className="space-y-3 md:hidden">
                  {students.map((stu) => {
                    const row = getRowDraft(activeSession.id, stu.studentId);
                    const currentMeta = ATTENDANCE_STATUS_META[row.status];
                    return (
                      <div
                        key={stu.studentId}
                        className="space-y-3 rounded-2xl border border-border bg-secondary/25 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[15px] font-semibold leading-snug text-foreground">
                              {stu.seatNo !== null ? (
                                <span className="mr-1.5 inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-secondary px-1.5 text-xs font-bold tabular-nums text-foreground">
                                  {stu.seatNo}
                                </span>
                              ) : null}
                              {stu.fullName}
                            </p>
                          </div>
                          <Badge
                            variant="outline"
                            className={cn("shrink-0 text-xs", currentMeta.badgeClass)}
                          >
                            {currentMeta.label}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-4 gap-2">
                          {STATUS_OPTIONS.map((st) => {
                            const meta = ATTENDANCE_STATUS_META[st];
                            const isActive = row.status === st;
                            return (
                              <button
                                key={st}
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  updateRowDraft(
                                    activeSession.id,
                                    stu.studentId,
                                    { status: st }
                                  )
                                }
                                className={cn(
                                  "min-h-[46px] cursor-pointer rounded-xl border text-sm font-semibold transition-colors active:scale-[0.98]",
                                  isActive
                                    ? meta.buttonActiveClass
                                    : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                                )}
                              >
                                {meta.shortLabel}
                              </button>
                            );
                          })}
                        </div>

                        <Input
                          value={row.note}
                          disabled={isPending}
                          onChange={(e) =>
                            updateRowDraft(activeSession.id, stu.studentId, {
                              note: e.target.value,
                            })
                          }
                          placeholder="หมายเหตุสั้นๆ (เช่น ลาป่วย, มาสาย)..."
                          className="h-10 bg-card text-sm"
                        />
                      </div>
                    );
                  })}

                  {/* Sticky Mobile Save Button */}
                  <div className="sticky bottom-3 z-20 pt-2">
                    <Button
                      type="button"
                      disabled={isPending}
                      onClick={handleSaveSessionAttendance}
                      className="h-12 w-full justify-center text-base font-semibold shadow-md"
                    >
                      {isPending ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" />
                          กำลังบันทึกการเช็คชื่อ...
                        </>
                      ) : (
                        <>
                          <Save className="h-5 w-5" />
                          บันทึกการเช็คชื่อทั้งคาบ ({students.length} คน)
                        </>
                      )}
                    </Button>
                  </div>
                </div>

                {/* Desktop & Tablet Table (>= md) */}
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">เลขที่</TableHead>
                        <TableHead className="min-w-[160px]">ชื่อ-นามสกุล</TableHead>
                        <TableHead className="min-w-[230px]">สถานะเข้าเรียน</TableHead>
                        <TableHead className="min-w-[160px]">หมายเหตุ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {students.map((stu) => {
                        const row = getRowDraft(activeSession.id, stu.studentId);
                        return (
                          <TableRow key={stu.studentId}>
                            <TableCell className="font-medium tabular-nums">
                              {stu.seatNo ?? "-"}
                            </TableCell>
                            <TableCell className="font-medium">
                              {stu.fullName}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1.5">
                                {STATUS_OPTIONS.map((st) => {
                                  const meta = ATTENDANCE_STATUS_META[st];
                                  const isActive = row.status === st;
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      disabled={isPending}
                                      onClick={() =>
                                        updateRowDraft(
                                          activeSession.id,
                                          stu.studentId,
                                          { status: st }
                                        )
                                      }
                                      className={cn(
                                        "cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                                        isActive
                                          ? meta.buttonActiveClass
                                          : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                                      )}
                                    >
                                      {meta.shortLabel}
                                    </button>
                                  );
                                })}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Input
                                value={row.note}
                                disabled={isPending}
                                onChange={(e) =>
                                  updateRowDraft(
                                    activeSession.id,
                                    stu.studentId,
                                    { note: e.target.value }
                                  )
                                }
                                placeholder="หมายเหตุสั้นๆ..."
                                className="h-8 text-xs"
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Section 2: Classroom Attendance Summary Table */}
      <Card className="min-w-0 overflow-x-auto">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="h-5 w-5 text-primary" />
              สรุปเวลาเรียนทั้งห้อง (เกณฑ์ขั้นต่ำ {config.minAttendancePercent}%)
            </CardTitle>
            <CardDescription className="mt-1">
              คำนวณจากคาบที่มีการบันทึกเช็คชื่อทั้งหมด {sessions.length} คาบ — นักเรียนที่ต่ำกว่า {config.minAttendancePercent}% จะขึ้นป้ายเตือนเสี่ยง มส. อัตโนมัติ
            </CardDescription>
          </div>

          <div className="flex items-center gap-2">
            {atRiskTotal > 0 ? (
              <Button
                type="button"
                size="sm"
                variant={onlyAtRisk ? "destructive" : "outline"}
                onClick={() => setOnlyAtRisk((prev) => !prev)}
              >
                <AlertTriangle className="h-4 w-4" />
                {onlyAtRisk
                  ? `แสดงทั้งหมด (${students.length})`
                  : `เฉพาะเสี่ยง มส. (${atRiskTotal})`}
              </Button>
            ) : null}
          </div>
        </CardHeader>

        <CardContent>
          {visibleSummaryRows.length === 0 ? (
            <div className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
              {students.length === 0
                ? "ยังไม่มีนักเรียนในห้องเรียนนี้"
                : "ไม่มีนักเรียนที่อยู่ในเกณฑ์เสี่ยง มส."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">เลขที่</TableHead>
                    <TableHead className="min-w-[180px]">ชื่อ-นามสกุล</TableHead>
                    <TableHead className="text-center">มา</TableHead>
                    <TableHead className="text-center">สาย</TableHead>
                    <TableHead className="text-center">ลา</TableHead>
                    <TableHead className="text-center">ขาด</TableHead>
                    <TableHead className="text-center">รวมคาบ</TableHead>
                    <TableHead className="text-right">% เวลาเรียน</TableHead>
                    <TableHead className="text-right">สถานะสิทธิ์สอบ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleSummaryRows.map(({ student, summary }) => (
                    <TableRow key={student.studentId}>
                      <TableCell className="font-medium tabular-nums">
                        {student.seatNo ?? "-"}
                      </TableCell>
                      <TableCell className="font-medium">
                        {student.fullName}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-emerald-700">
                        {summary.presentCount}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-amber-700">
                        {summary.lateCount}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-sky-700">
                        {summary.excusedCount}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-rose-700">
                        {summary.absentCount}
                      </TableCell>
                      <TableCell className="text-center tabular-nums text-muted-foreground">
                        {summary.totalRecorded}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {summary.attendancePercent !== null
                          ? `${summary.attendancePercent}%`
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        {summary.totalRecorded === 0 ? (
                          <Badge variant="secondary">ยังไม่มีข้อมูล</Badge>
                        ) : summary.isAtRisk ? (
                          <Badge
                            variant="destructive"
                            className="gap-1 bg-rose-600 text-white"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            เสี่ยง มส. (&lt; {config.minAttendancePercent}%)
                          </Badge>
                        ) : (
                          <Badge variant="success">ปกติ</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Session Dialog */}
      <Dialog open={sessionDialogOpen} onOpenChange={setSessionDialogOpen}>
        <DialogHeader>
          <DialogTitle>
            {editingSessionId ? "แก้ไขคาบเช็คชื่อ" : "สร้างคาบเช็คชื่อใหม่"}
          </DialogTitle>
          <DialogDescription>
            ระบุวันที่ คาบเรียน และหัวข้อที่สอนเพื่อเริ่มเช็คชื่อนักเรียน
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmitSession} className="mt-4 space-y-4">
          {sessionFormError ? (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{sessionFormError}</span>
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="sessionDate">วันที่สอน</Label>
              <Input
                id="sessionDate"
                type="date"
                required
                value={sessionDateInput}
                onChange={(e) => setSessionDateInput(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="periodNo">คาบที่</Label>
              <Input
                id="periodNo"
                type="number"
                min={1}
                max={12}
                required
                value={periodNoInput}
                onChange={(e) => setPeriodNoInput(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sessionTopic">หัวข้อที่สอน (ไม่บังคับ)</Label>
            <Input
              id="sessionTopic"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="เช่น ลิมิตและความต่อเนื่องของฟังก์ชัน"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setSessionDialogOpen(false)}
            >
              ยกเลิก
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  กำลังบันทึก...
                </>
              ) : editingSessionId ? (
                "บันทึกการแก้ไข"
              ) : (
                "สร้างคาบเช็คชื่อ"
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Delete Session Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogHeader>
          <DialogTitle>ยืนยันการลบคาบเช็คชื่อ</DialogTitle>
          <DialogDescription>
            ต้องการลบคาบเช็คชื่อวันที่{" "}
            <span className="font-semibold text-foreground">
              {deleteTarget ? formatThaiShortDate(deleteTarget.sessionDate) : ""} (คาบที่{" "}
              {deleteTarget?.periodNo})
            </span>{" "}
            พร้อมข้อมูลการเช็คชื่อของนักเรียนในคาบนี้ทั้งหมดใช่หรือไม่?
          </DialogDescription>
        </DialogHeader>
        <DialogContent />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => setDeleteTarget(null)}
          >
            ยกเลิก
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleConfirmDeleteSession}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังลบ...
              </>
            ) : (
              "ยืนยันการลบ"
            )}
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
