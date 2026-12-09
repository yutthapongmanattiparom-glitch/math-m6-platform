"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import {
  batchGradeOfflineAssignmentAction,
  createAssignmentAction,
  deleteAssignmentAction,
  gradeSubmissionAction,
  updateAssignmentAction,
} from "@/app/actions/classroom-assignment";
import { MathContent } from "@/components/math/math-content";
import {
  ResourcePreviewModal,
  type ResourcePreviewTarget,
} from "@/components/resources/resource-preview-modal";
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
  GRADE_CATEGORY_LABELS,
  SUBMISSION_STATUS_META,
  SUBMISSION_TYPE_META,
  type AssignmentAttachmentItem,
} from "@/lib/classroom/assignments";
import { cn } from "@/lib/utils";
import type {
  AssignmentSubmissionStatus,
  AssignmentSubmissionType,
  GradeCategoryKey,
} from "@/types/database";

export interface ClassroomGradeItemOption {
  id: string;
  categoryKey: GradeCategoryKey;
  title: string;
  maxScore: number;
}

export interface ClassroomAssignmentInfo {
  id: string;
  gradeItemId: string | null;
  title: string;
  descriptionMd: string | null;
  dueAt: string | null;
  submissionType: AssignmentSubmissionType;
  maxScore: number;
  allowLate: boolean;
  allowResubmit: boolean;
  isPublished: boolean;
  createdAt: string;
}

export interface ClassroomSubmissionInfo {
  assignmentId: string;
  studentId: string;
  status: AssignmentSubmissionStatus;
  submissionText: string | null;
  submissionLink: string | null;
  attachments: AssignmentAttachmentItem[];
  score: number | null;
  feedback: string | null;
  isRemedial: boolean;
  submittedAt: string | null;
  gradedAt: string | null;
}

export interface AssignmentStudentRow {
  studentId: string;
  seatNo: number | null;
  fullName: string;
}

interface TeacherAssignmentsManagerProps {
  classroomId: string;
  students: AssignmentStudentRow[];
  assignments: ClassroomAssignmentInfo[];
  submissions: ClassroomSubmissionInfo[];
  gradeItems: ClassroomGradeItemOption[];
}

interface AssignmentFormState {
  title: string;
  descriptionMd: string;
  dueAt: string;
  submissionType: AssignmentSubmissionType;
  maxScore: string;
  allowLate: boolean;
  allowResubmit: boolean;
  isPublished: boolean;
  gradeItemMode: "none" | "existing" | "create";
  gradeItemId: string;
  newGradeCategory: "pre_midterm" | "pre_final" | "extra";
  newGradeItemTitle: string;
  newGradeItemMaxScore: string;
}

const EMPTY_FORM: AssignmentFormState = {
  title: "",
  descriptionMd: "",
  dueAt: "",
  submissionType: "online_any",
  maxScore: "10",
  allowLate: true,
  allowResubmit: true,
  isPublished: true,
  gradeItemMode: "none",
  gradeItemId: "",
  newGradeCategory: "pre_midterm",
  newGradeItemTitle: "",
  newGradeItemMaxScore: "10",
};

type FilterStatus =
  | "all"
  | "pending_grade"
  | "graded"
  | "remedial"
  | "missing"
  | "returned";

function formatThaiDateTime(iso: string | null): string {
  if (!iso) return "ไม่กำหนดส่ง";
  try {
    return new Date(iso).toLocaleString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function TeacherAssignmentsManager({
  classroomId,
  students,
  assignments,
  submissions,
  gradeItems,
}: TeacherAssignmentsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>(
    assignments[0]?.id ?? ""
  );
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Create / Edit assignment dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AssignmentFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete dialog
  const [deleteTarget, setDeleteTarget] =
    useState<ClassroomAssignmentInfo | null>(null);

  // Online grading modal for a single student
  const [gradingStudent, setGradingStudent] =
    useState<AssignmentStudentRow | null>(null);
  const [gradeScoreInput, setGradeScoreInput] = useState("");
  const [gradeFeedbackInput, setGradeFeedbackInput] = useState("");

  // Preview file modal
  const [previewTarget, setPreviewTarget] =
    useState<ResourcePreviewTarget | null>(null);

  // Offline paper batch draft state keyed by assignmentId -> studentId
  const [offlineDrafts, setOfflineDrafts] = useState<
    Record<
      string,
      Record<string, { submitted: boolean; score: string; feedback: string }>
    >
  >({});

  const gradeItemMap = useMemo(
    () => new Map(gradeItems.map((g) => [g.id, g])),
    [gradeItems]
  );

  const subByAssignmentAndStudent = useMemo(() => {
    const map = new Map<string, Map<string, ClassroomSubmissionInfo>>();
    for (const s of submissions) {
      let inner = map.get(s.assignmentId);
      if (!inner) {
        inner = new Map();
        map.set(s.assignmentId, inner);
      }
      inner.set(s.studentId, s);
    }
    return map;
  }, [submissions]);

  const activeAssignment = useMemo(
    () =>
      assignments.find((a) => a.id === selectedAssignmentId) ??
      assignments[0] ??
      null,
    [assignments, selectedAssignmentId]
  );

  const activeLinkedGradeItem = activeAssignment?.gradeItemId
    ? gradeItemMap.get(activeAssignment.gradeItemId) ?? null
    : null;

  // Compute counts for active assignment
  const activeStats = useMemo(() => {
    const stats = {
      submitted: 0,
      late: 0,
      pendingGrade: 0,
      graded: 0,
      remedial: 0,
      returned: 0,
      missing: 0,
    };
    if (!activeAssignment) return stats;
    const subMap = subByAssignmentAndStudent.get(activeAssignment.id);
    for (const stu of students) {
      const sub = subMap?.get(stu.studentId);
      const st = sub?.status ?? "assigned";
      if (st === "assigned") stats.missing += 1;
      else if (st === "submitted") {
        stats.submitted += 1;
        stats.pendingGrade += 1;
      } else if (st === "late") {
        stats.late += 1;
        stats.pendingGrade += 1;
      } else if (st === "remedial_submitted") {
        stats.remedial += 1;
        stats.pendingGrade += 1;
      } else if (st === "graded") {
        stats.graded += 1;
      } else if (st === "returned") {
        stats.returned += 1;
      }
    }
    return stats;
  }, [activeAssignment, students, subByAssignmentAndStudent]);

  const filteredStudents = useMemo(() => {
    if (!activeAssignment) return [];
    const subMap = subByAssignmentAndStudent.get(activeAssignment.id);
    return students.filter((stu) => {
      const st = subMap?.get(stu.studentId)?.status ?? "assigned";
      if (statusFilter === "all") return true;
      if (statusFilter === "pending_grade") {
        return st === "submitted" || st === "late" || st === "remedial_submitted";
      }
      if (statusFilter === "graded") return st === "graded";
      if (statusFilter === "remedial") return st === "remedial_submitted";
      if (statusFilter === "returned") return st === "returned";
      if (statusFilter === "missing") return st === "assigned";
      return true;
    });
  }, [activeAssignment, students, subByAssignmentAndStudent, statusFilter]);

  function openCreateDialog() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  }

  function openEditDialog(a: ClassroomAssignmentInfo) {
    setEditingId(a.id);
    setForm({
      title: a.title,
      descriptionMd: a.descriptionMd ?? "",
      dueAt: toDatetimeLocalValue(a.dueAt),
      submissionType: a.submissionType,
      maxScore: String(a.maxScore),
      allowLate: a.allowLate,
      allowResubmit: a.allowResubmit,
      isPublished: a.isPublished,
      gradeItemMode: a.gradeItemId ? "existing" : "none",
      gradeItemId: a.gradeItemId ?? "",
      newGradeCategory: "pre_midterm",
      newGradeItemTitle: a.title,
      newGradeItemMaxScore: String(a.maxScore),
    });
    setFormError(null);
    setFormOpen(true);
  }

  function handleSaveAssignment(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    setFeedbackBanner(null);

    const payload = {
      classroomId,
      title: form.title,
      descriptionMd: form.descriptionMd,
      dueAt: form.dueAt || null,
      submissionType: form.submissionType,
      maxScore: Number(form.maxScore),
      allowLate: form.allowLate,
      allowResubmit: form.allowResubmit,
      isPublished: form.isPublished,
      gradeItemMode: form.gradeItemMode,
      gradeItemId:
        form.gradeItemMode === "existing" ? form.gradeItemId || null : null,
      newGradeCategory: form.newGradeCategory,
      newGradeItemTitle: form.newGradeItemTitle,
      newGradeItemMaxScore: Number(form.newGradeItemMaxScore || form.maxScore),
    };

    startTransition(async () => {
      if (editingId) {
        const res = await updateAssignmentAction({
          ...payload,
          assignmentId: editingId,
        });
        if (res.error) {
          setFormError(res.error);
          return;
        }
        setFormOpen(false);
        setFeedbackBanner({
          type: "success",
          text: res.success ?? "บันทึกการแก้ไขงานเรียบร้อยแล้ว",
        });
        router.refresh();
      } else {
        const res = await createAssignmentAction(payload);
        if (res.error) {
          setFormError(res.error);
          return;
        }
        if (res.assignmentId) {
          setSelectedAssignmentId(res.assignmentId);
        }
        setFormOpen(false);
        setFeedbackBanner({
          type: "success",
          text: res.success ?? "สร้างงานใหม่เรียบร้อยแล้ว",
        });
        router.refresh();
      }
    });
  }

  function handleConfirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setFeedbackBanner(null);
    startTransition(async () => {
      const res = await deleteAssignmentAction({ classroomId, assignmentId: id });
      setDeleteTarget(null);
      if (res.error) {
        setFeedbackBanner({ type: "error", text: res.error });
        return;
      }
      if (selectedAssignmentId === id) {
        const remaining = assignments.filter((a) => a.id !== id);
        setSelectedAssignmentId(remaining[0]?.id ?? "");
      }
      setFeedbackBanner({
        type: "success",
        text: res.success ?? "ลบงานเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function openStudentGradeModal(stu: AssignmentStudentRow) {
    if (!activeAssignment) return;
    const sub = subByAssignmentAndStudent
      .get(activeAssignment.id)
      ?.get(stu.studentId);
    setGradingStudent(stu);
    setGradeScoreInput(
      sub?.score !== null && sub?.score !== undefined ? String(sub.score) : ""
    );
    setGradeFeedbackInput(sub?.feedback ?? "");
  }

  function handleGradeSingle(actionType: "grade" | "return") {
    if (!activeAssignment || !gradingStudent) return;
    setFeedbackBanner(null);
    const scoreNum =
      gradeScoreInput.trim() === "" ? null : Number(gradeScoreInput);

    startTransition(async () => {
      const res = await gradeSubmissionAction({
        classroomId,
        assignmentId: activeAssignment.id,
        studentId: gradingStudent.studentId,
        actionType,
        score: scoreNum,
        feedback: gradeFeedbackInput,
      });

      if (res.error) {
        setFeedbackBanner({ type: "error", text: res.error });
        return;
      }

      setGradingStudent(null);
      setFeedbackBanner({
        type: "success",
        text: res.success ?? "บันทึกผลการตรวจแล้ว",
      });
      router.refresh();
    });
  }

  function getOfflineRow(assignmentId: string, studentId: string) {
    const draft = offlineDrafts[assignmentId]?.[studentId];
    if (draft) return draft;
    const sub = subByAssignmentAndStudent.get(assignmentId)?.get(studentId);
    return {
      submitted: Boolean(sub && sub.status !== "assigned"),
      score:
        sub?.score !== null && sub?.score !== undefined ? String(sub.score) : "",
      feedback: sub?.feedback ?? "",
    };
  }

  function updateOfflineRow(
    assignmentId: string,
    studentId: string,
    patch: Partial<{ submitted: boolean; score: string; feedback: string }>
  ) {
    setOfflineDrafts((prev) => {
      const cur = getOfflineRow(assignmentId, studentId);
      return {
        ...prev,
        [assignmentId]: {
          ...(prev[assignmentId] ?? {}),
          [studentId]: { ...cur, ...patch },
        },
      };
    });
  }

  function handleSaveOfflineBatch() {
    if (!activeAssignment || students.length === 0) return;
    setFeedbackBanner(null);

    const rows = students.map((stu) => {
      const r = getOfflineRow(activeAssignment.id, stu.studentId);
      const parsedScore = r.score.trim() === "" ? null : Number(r.score);
      return {
        studentId: stu.studentId,
        submitted: r.submitted || parsedScore !== null,
        score: parsedScore,
        feedback: r.feedback,
      };
    });

    startTransition(async () => {
      const res = await batchGradeOfflineAssignmentAction({
        classroomId,
        assignmentId: activeAssignment.id,
        rows,
      });
      if (res.error) {
        setFeedbackBanner({ type: "error", text: res.error });
        return;
      }
      setFeedbackBanner({
        type: "success",
        text: res.success ?? "บันทึกคะแนนทั้งห้องแล้ว",
      });
      router.refresh();
    });
  }

  const activeGradingSub =
    activeAssignment && gradingStudent
      ? subByAssignmentAndStudent
          .get(activeAssignment.id)
          ?.get(gradingStudent.studentId) ?? null
      : null;

  return (
    <div className="space-y-6">
      {feedbackBanner ? (
        <div
          className={
            feedbackBanner.type === "success"
              ? "flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          }
        >
          {feedbackBanner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedbackBanner.text}</span>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-5 lg:grid-cols-12">
        {/* Left: Assignments list */}
        <Card className="min-w-0 lg:col-span-4">
          <CardHeader className="space-y-3 pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <ClipboardList className="h-4 w-4 text-primary" />
                รายการงาน ({assignments.length})
              </CardTitle>
              <Button type="button" size="sm" onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                สร้างงานใหม่
              </Button>
            </div>
            <CardDescription>
              เลือกชิ้นงานเพื่อตรวจงาน ให้คะแนน หรือแก้ไขรายละเอียด
            </CardDescription>
          </CardHeader>

          <CardContent className="max-h-[600px] space-y-2 overflow-y-auto">
            {assignments.length === 0 ? (
              <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
                ยังไม่มีงานที่มอบหมาย กดปุ่ม &ldquo;สร้างงานใหม่&rdquo; เพื่อเริ่มต้น
              </div>
            ) : (
              assignments.map((a) => {
                const isSelected = activeAssignment?.id === a.id;
                const subMap = subByAssignmentAndStudent.get(a.id);
                let remedialCount = 0;
                let gradedCount = 0;
                for (const s of subMap?.values() ?? []) {
                  if (s.status === "remedial_submitted") remedialCount += 1;
                  if (s.status === "graded") gradedCount += 1;
                }
                const linkedItem = a.gradeItemId
                  ? gradeItemMap.get(a.gradeItemId)
                  : null;

                return (
                  <div
                    key={a.id}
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
                        onClick={() => {
                          setSelectedAssignmentId(a.id);
                          setStatusFilter("all");
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-sm font-semibold text-foreground">
                          {a.title}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" className="text-[11px]">
                            เต็ม {a.maxScore} คะแนน
                          </Badge>
                          {!a.isPublished ? (
                            <Badge variant="secondary" className="text-[11px]">
                              ฉบับร่าง
                            </Badge>
                          ) : null}
                          {linkedItem ? (
                            <Badge
                              variant="outline"
                              className="border-primary/30 bg-accent/60 text-[11px] text-primary"
                            >
                              ผูกสมุดคะแนน
                            </Badge>
                          ) : null}
                          {remedialCount > 0 ? (
                            <Badge
                              variant="outline"
                              className="border-purple-200 bg-purple-50 text-[11px] text-purple-800"
                            >
                              ส่งซ่อม {remedialCount}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <Calendar className="h-3 w-3 shrink-0" />
                          <span>{formatThaiDateTime(a.dueAt)}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          ตรวจแล้ว {gradedCount}/{students.length} คน
                        </p>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEditDialog(a)}
                          title="แก้ไขงาน"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget(a)}
                          title="ลบงาน"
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

        {/* Right: Grading & Submissions Panel */}
        <Card className="min-w-0 overflow-x-auto lg:col-span-8">
          {!activeAssignment ? (
            <CardContent className="py-16 text-center text-sm text-muted-foreground">
              เลือกงานจากรายการทางซ้าย หรือกด &ldquo;สร้างงานใหม่&rdquo; เพื่อเริ่มมอบหมายงาน
            </CardContent>
          ) : (
            <>
              <CardHeader className="space-y-3 border-b border-border/80 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <CardTitle className="text-lg">
                      {activeAssignment.title}
                    </CardTitle>
                    <CardDescription className="flex flex-wrap items-center gap-2">
                      <span>
                        {SUBMISSION_TYPE_META[activeAssignment.submissionType].label}
                      </span>
                      <span>•</span>
                      <span>เต็ม {activeAssignment.maxScore} คะแนน</span>
                      <span>•</span>
                      <span>กำหนดส่ง: {formatThaiDateTime(activeAssignment.dueAt)}</span>
                    </CardDescription>
                    {activeLinkedGradeItem ? (
                      <p className="text-xs font-medium text-primary">
                        เชื่อมสมุดคะแนน: [
                        {GRADE_CATEGORY_LABELS[activeLinkedGradeItem.categoryKey]}]{" "}
                        {activeLinkedGradeItem.title} (เต็ม{" "}
                        {activeLinkedGradeItem.maxScore} คะแนน)
                      </p>
                    ) : null}
                  </div>

                  {activeAssignment.submissionType === "offline_paper" &&
                  students.length > 0 ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isPending}
                      onClick={handleSaveOfflineBatch}
                      className="min-h-[40px]"
                    >
                      {isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          กำลังบันทึก...
                        </>
                      ) : (
                        <>
                          <Save className="h-4 w-4" />
                          บันทึกคะแนนทั้งห้อง
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>

                {activeAssignment.descriptionMd ? (
                  <div className="rounded-xl border border-border/80 bg-secondary/35 p-3 text-sm">
                    <MathContent content={activeAssignment.descriptionMd} />
                  </div>
                ) : null}

                {/* Status filter pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { key: "all", label: `ทั้งหมด (${students.length})` },
                      {
                        key: "pending_grade",
                        label: `รอตรวจ (${activeStats.pendingGrade})`,
                      },
                      {
                        key: "remedial",
                        label: `ส่งซ่อม (${activeStats.remedial})`,
                      },
                      { key: "graded", label: `ตรวจแล้ว (${activeStats.graded})` },
                      {
                        key: "returned",
                        label: `ส่งกลับแก้ (${activeStats.returned})`,
                      },
                      {
                        key: "missing",
                        label: `ยังไม่ส่ง (${activeStats.missing})`,
                      },
                    ] as const
                  ).map((f) => (
                    <Button
                      key={f.key}
                      type="button"
                      size="sm"
                      variant={statusFilter === f.key ? "default" : "outline"}
                      className="h-8 px-2.5 text-xs"
                      onClick={() => setStatusFilter(f.key)}
                    >
                      {f.label}
                    </Button>
                  ))}
                </div>
              </CardHeader>

              <CardContent className="pt-4">
                {students.length === 0 ? (
                  <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
                    ยังไม่มีนักเรียนในห้องเรียนนี้
                  </div>
                ) : activeAssignment.submissionType === "offline_paper" ? (
                  /* Fast Offline Paper Grading Table */
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-16">เลขที่</TableHead>
                          <TableHead className="min-w-[160px]">
                            ชื่อ-นามสกุล
                          </TableHead>
                          <TableHead className="w-24 text-center">
                            ส่งแล้ว
                          </TableHead>
                          <TableHead className="w-32">
                            คะแนน (/{activeAssignment.maxScore})
                          </TableHead>
                          <TableHead className="min-w-[160px]">
                            หมายเหตุ/ข้อเสนอแนะ
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredStudents.map((stu) => {
                          const row = getOfflineRow(
                            activeAssignment.id,
                            stu.studentId
                          );
                          return (
                            <TableRow key={stu.studentId}>
                              <TableCell className="font-medium tabular-nums">
                                {stu.seatNo ?? "-"}
                              </TableCell>
                              <TableCell className="font-medium">
                                {stu.fullName}
                              </TableCell>
                              <TableCell className="text-center">
                                <input
                                  type="checkbox"
                                  checked={row.submitted}
                                  disabled={isPending}
                                  onChange={(e) =>
                                    updateOfflineRow(
                                      activeAssignment.id,
                                      stu.studentId,
                                      { submitted: e.target.checked }
                                    )
                                  }
                                  className="h-5 w-5 cursor-pointer rounded border-input accent-primary"
                                />
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  min={0}
                                  max={activeAssignment.maxScore}
                                  step="0.5"
                                  value={row.score}
                                  disabled={isPending}
                                  onChange={(e) =>
                                    updateOfflineRow(
                                      activeAssignment.id,
                                      stu.studentId,
                                      {
                                        score: e.target.value,
                                        submitted:
                                          e.target.value.trim() !== ""
                                            ? true
                                            : row.submitted,
                                      }
                                    )
                                  }
                                  placeholder="-"
                                  className="h-9 w-24 text-sm tabular-nums"
                                />
                              </TableCell>
                              <TableCell>
                                <Input
                                  value={row.feedback}
                                  disabled={isPending}
                                  onChange={(e) =>
                                    updateOfflineRow(
                                      activeAssignment.id,
                                      stu.studentId,
                                      { feedback: e.target.value }
                                    )
                                  }
                                  placeholder="ข้อเสนอแนะสั้นๆ..."
                                  className="h-9 text-xs"
                                />
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  /* Online Submissions Roster */
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-16">เลขที่</TableHead>
                          <TableHead className="min-w-[160px]">
                            ชื่อ-นามสกุล
                          </TableHead>
                          <TableHead className="min-w-[150px]">สถานะ</TableHead>
                          <TableHead className="w-28 text-right">
                            คะแนน
                          </TableHead>
                          <TableHead className="text-right">ตรวจงาน</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredStudents.map((stu) => {
                          const sub = subByAssignmentAndStudent
                            .get(activeAssignment.id)
                            ?.get(stu.studentId);
                          const st = sub?.status ?? "assigned";
                          const meta = SUBMISSION_STATUS_META[st];

                          return (
                            <TableRow key={stu.studentId}>
                              <TableCell className="font-medium tabular-nums">
                                {stu.seatNo ?? "-"}
                              </TableCell>
                              <TableCell>
                                <p className="font-medium">{stu.fullName}</p>
                                {sub?.submittedAt ? (
                                  <p className="text-xs text-muted-foreground">
                                    ส่งเมื่อ {formatThaiDateTime(sub.submittedAt)}
                                  </p>
                                ) : null}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant="outline"
                                  className={meta.badgeClass}
                                >
                                  {meta.label}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right font-semibold tabular-nums">
                                {sub?.score !== null && sub?.score !== undefined
                                  ? `${sub.score} / ${activeAssignment.maxScore}`
                                  : "-"}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={
                                    st === "submitted" ||
                                    st === "late" ||
                                    st === "remedial_submitted"
                                      ? "default"
                                      : "outline"
                                  }
                                  onClick={() => openStudentGradeModal(stu)}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  {st === "assigned" ? "ให้คะแนน" : "ตรวจงาน"}
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </>
          )}
        </Card>
      </div>

      {/* Create / Edit Assignment Dialog */}
      <Dialog
        open={formOpen}
        onOpenChange={setFormOpen}
        maxWidthClassName="max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>
            {editingId ? "แก้ไขงานที่มอบหมาย" : "สร้างงานที่มอบหมายใหม่"}
          </DialogTitle>
          <DialogDescription>
            กำหนดรายละเอียด ประเภทการส่งงาน และการเชื่อมกับช่องคะแนนในสมุดคะแนน
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSaveAssignment} className="mt-4 space-y-4">
          {formError ? (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="assignTitle">ชื่องาน *</Label>
            <Input
              id="assignTitle"
              required
              value={form.title}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, title: e.target.value }))
              }
              placeholder="เช่น แบบฝึกหัดที่ 1.2 การหาลิมิตของฟังก์ชัน"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assignDesc">
              คำอธิบาย / คำสั่งงาน (รองรับสมการ KaTeX $...$)
            </Label>
            <textarea
              id="assignDesc"
              rows={3}
              value={form.descriptionMd}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, descriptionMd: e.target.value }))
              }
              placeholder="ระบุขั้นตอนการทำและสิ่งที่ต้องการให้นักเรียนส่ง..."
              className="w-full rounded-xl border border-input bg-secondary/50 px-3.5 py-2.5 text-sm focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="assignDue">วันและเวลาครบกำหนดส่ง</Label>
              <Input
                id="assignDue"
                type="datetime-local"
                value={form.dueAt}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, dueAt: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assignMaxScore">คะแนนเต็ม *</Label>
              <Input
                id="assignMaxScore"
                type="number"
                min={0}
                max={1000}
                step="0.5"
                required
                value={form.maxScore}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    maxScore: e.target.value,
                    newGradeItemMaxScore: e.target.value,
                  }))
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assignType">รูปแบบการส่งงาน</Label>
            <select
              id="assignType"
              value={form.submissionType}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  submissionType: e.target.value as AssignmentSubmissionType,
                }))
              }
              className="h-10 w-full rounded-xl border border-input bg-secondary/70 px-3 text-sm text-foreground focus:bg-card focus:outline-none focus:ring-2 focus:ring-ring"
            >
              {(
                Object.keys(SUBMISSION_TYPE_META) as AssignmentSubmissionType[]
              ).map((k) => (
                <option key={k} value={k}>
                  {SUBMISSION_TYPE_META[k].label}
                </option>
              ))}
            </select>
          </div>

          {/* Gradebook Link Section */}
          <div className="space-y-3 rounded-xl border border-border bg-secondary/40 p-4">
            <Label className="text-sm font-semibold text-foreground">
              การผูกกับช่องคะแนนในสมุดคะแนน (Gradebook Sync)
            </Label>
            <div className="flex flex-wrap gap-3 text-sm">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="gradeItemMode"
                  checked={form.gradeItemMode === "none"}
                  onChange={() =>
                    setForm((prev) => ({ ...prev, gradeItemMode: "none" }))
                  }
                />
                ไม่ผูกช่องคะแนน
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="gradeItemMode"
                  checked={form.gradeItemMode === "existing"}
                  onChange={() =>
                    setForm((prev) => ({ ...prev, gradeItemMode: "existing" }))
                  }
                />
                เลือกช่องคะแนนที่มีอยู่
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="radio"
                  name="gradeItemMode"
                  checked={form.gradeItemMode === "create"}
                  onChange={() =>
                    setForm((prev) => ({ ...prev, gradeItemMode: "create" }))
                  }
                />
                สร้างช่องคะแนนใหม่พร้อมกัน
              </label>
            </div>

            {form.gradeItemMode === "existing" ? (
              <select
                value={form.gradeItemId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, gradeItemId: e.target.value }))
                }
                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
              >
                <option value="">-- เลือกช่องคะแนนในห้องเรียน --</option>
                {gradeItems.map((g) => (
                  <option key={g.id} value={g.id}>
                    [{GRADE_CATEGORY_LABELS[g.categoryKey]}] {g.title} (เต็ม{" "}
                    {g.maxScore})
                  </option>
                ))}
              </select>
            ) : null}

            {form.gradeItemMode === "create" ? (
              <div className="grid gap-2.5 sm:grid-cols-3">
                <select
                  value={form.newGradeCategory}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      newGradeCategory: e.target.value as
                        | "pre_midterm"
                        | "pre_final"
                        | "extra",
                    }))
                  }
                  className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="pre_midterm">เก็บก่อนกลางภาค</option>
                  <option value="pre_final">เก็บหลังกลางภาค</option>
                  <option value="extra">คะแนนพิเศษ</option>
                </select>
                <Input
                  value={form.newGradeItemTitle}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      newGradeItemTitle: e.target.value,
                    }))
                  }
                  placeholder="ชื่อช่องคะแนน (เว้นว่างใช้ชื่องาน)"
                  className="bg-card"
                />
                <Input
                  type="number"
                  min={0}
                  max={1000}
                  step="0.5"
                  value={form.newGradeItemMaxScore}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      newGradeItemMaxScore: e.target.value,
                    }))
                  }
                  placeholder="คะแนนเต็มช่อง"
                  className="bg-card"
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowLate}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, allowLate: e.target.checked }))
                }
                className="h-4 w-4 accent-primary"
              />
              อนุญาตส่งช้า
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.allowResubmit}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    allowResubmit: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-primary"
              />
              อนุญาตส่งซ่อม / ส่งแก้
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    isPublished: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-primary"
              />
              เผยแพร่ให้นักเรียนเห็นทันที
            </label>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setFormOpen(false)}
            >
              ยกเลิก
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  กำลังบันทึก...
                </>
              ) : editingId ? (
                "บันทึกการแก้ไข"
              ) : (
                "สร้างงานที่มอบหมาย"
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      {/* Single Student Grading Dialog */}
      <Dialog
        open={Boolean(gradingStudent && activeAssignment)}
        onOpenChange={(open) => {
          if (!open) setGradingStudent(null);
        }}
        maxWidthClassName="max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>
            ตรวจงาน: {gradingStudent?.seatNo ? `เลขที่ ${gradingStudent.seatNo} ` : ""}
            {gradingStudent?.fullName}
          </DialogTitle>
          <DialogDescription>
            {activeAssignment?.title} (เต็ม {activeAssignment?.maxScore} คะแนน)
          </DialogDescription>
        </DialogHeader>

        <DialogContent className="mt-4 space-y-4">
          {activeGradingSub?.isRemedial ||
          activeGradingSub?.status === "remedial_submitted" ? (
            <Badge
              variant="outline"
              className="border-purple-200 bg-purple-50 text-purple-800"
            >
              งานส่งซ่อม / ส่งแก้ไข (เมื่อบันทึกคะแนนจะเก็บคะแนนเดิมไว้เป็น original_score ในสมุดคะแนน)
            </Badge>
          ) : null}

          {/* Submitted content display */}
          <div className="space-y-3 rounded-xl border border-border bg-secondary/35 p-4">
            <p className="text-sm font-semibold text-foreground">
              สิ่งที่นักเรียนส่ง
            </p>
            {!activeGradingSub || activeGradingSub.status === "assigned" ? (
              <p className="text-sm text-muted-foreground">
                นักเรียนยังไม่ได้ส่งงานผ่านระบบ
              </p>
            ) : (
              <>
                {activeGradingSub.submissionText ? (
                  <div className="rounded-lg border border-border bg-card p-3 text-sm">
                    <MathContent content={activeGradingSub.submissionText} />
                  </div>
                ) : null}

                {activeGradingSub.submissionLink ? (
                  <a
                    href={activeGradingSub.submissionLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  >
                    <Link2 className="h-4 w-4" />
                    <span className="break-all">
                      {activeGradingSub.submissionLink}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                ) : null}

                {activeGradingSub.attachments.length > 0 ? (
                  <div className="space-y-2">
                    {activeGradingSub.attachments.map((att) => {
                      const proxyUrl = `/api/classrooms/assignments/files/${encodeURIComponent(
                        att.driveFileId
                      )}?classroomId=${encodeURIComponent(classroomId)}`;
                      const downloadUrl = `${proxyUrl}&download=1&name=${encodeURIComponent(
                        att.fileName
                      )}`;
                      const isPpt =
                        att.mimeType.includes("powerpoint") ||
                        att.mimeType.includes("presentationml") ||
                        att.fileName.toLowerCase().endsWith(".ppt") ||
                        att.fileName.toLowerCase().endsWith(".pptx");

                      return (
                        <div
                          key={att.driveFileId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2"
                        >
                          <span className="flex min-w-0 items-center gap-2 text-sm">
                            <FileText className="h-4 w-4 shrink-0 text-primary" />
                            <span className="truncate">{att.fileName}</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            {!isPpt ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setPreviewTarget({
                                    title: att.fileName,
                                    subtitle: gradingStudent?.fullName,
                                    sourceType: "drive_upload",
                                    url: null,
                                    proxyUrl,
                                    downloadUrl,
                                    mimeType: att.mimeType,
                                    fileName: att.fileName,
                                  })
                                }
                              >
                                <Eye className="h-3.5 w-3.5" />
                                พรีวิว
                              </Button>
                            ) : null}
                            <a
                              href={downloadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={att.fileName}
                            >
                              <Button type="button" size="sm" variant="secondary">
                                <Download className="h-3.5 w-3.5" />
                                ดาวน์โหลด
                              </Button>
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gradeScoreInput">
                คะแนนที่ได้ (เต็ม {activeAssignment?.maxScore})
              </Label>
              <Input
                id="gradeScoreInput"
                type="number"
                min={0}
                max={activeAssignment?.maxScore ?? 100}
                step="0.5"
                value={gradeScoreInput}
                onChange={(e) => setGradeScoreInput(e.target.value)}
                placeholder="กรอกคะแนน"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="gradeFeedbackInput">ข้อเสนอแนะถึงนักเรียน</Label>
            <textarea
              id="gradeFeedbackInput"
              rows={3}
              value={gradeFeedbackInput}
              onChange={(e) => setGradeFeedbackInput(e.target.value)}
              placeholder="พิมพ์คำแนะนำหรือจุดที่ต้องแก้ไข/ส่งซ่อม..."
              className="w-full rounded-xl border border-input bg-secondary/50 px-3.5 py-2.5 text-sm focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </DialogContent>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => handleGradeSingle("return")}
            className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          >
            <RotateCcw className="h-4 w-4" />
            ส่งกลับให้แก้ไข/ส่งซ่อม
          </Button>
          <Button
            type="button"
            disabled={isPending}
            onClick={() => handleGradeSingle("grade")}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังบันทึก...
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                บันทึกคะแนน
              </>
            )}
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogHeader>
          <DialogTitle>ยืนยันการลบงานที่มอบหมาย</DialogTitle>
          <DialogDescription>
            ต้องการลบงาน &ldquo;{deleteTarget?.title}&rdquo; พร้อมประวัติการส่งงานของนักเรียนทั้งหมดใช่หรือไม่?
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
            onClick={handleConfirmDelete}
          >
            ยืนยันการลบ
          </Button>
        </DialogFooter>
      </Dialog>

      <ResourcePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
