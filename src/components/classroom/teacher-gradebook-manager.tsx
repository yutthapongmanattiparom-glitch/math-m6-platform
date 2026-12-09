"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Trash2,
  Wrench,
} from "lucide-react";
import {
  createGradeItemAction,
  deleteGradeItemAction,
  importAssessmentScoresToGradeItemAction,
  initializeStandardGradebookAction,
  saveGradeConfigAction,
  saveStudentGradeOverrideAction,
  saveStudentScoresBatchAction,
} from "@/app/actions/classroom-gradebook";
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
import { GRADE_CATEGORY_LABELS } from "@/lib/classroom/assignments";
import {
  computeStudentGradeSummary,
  DEFAULT_GRADE_CATEGORIES,
  DEFAULT_GRADE_SCALE,
  getGradeBadgeClass,
  round2,
  type ClassroomGradeConfigModel,
  type GradeCategoryConfig,
  type GradeItemModel,
  type GradeScaleEntry,
  type StudentGradeOverrideModel,
  type StudentScoreModel,
} from "@/lib/classroom/gradebook";
import { cn } from "@/lib/utils";
import type { GradeCategoryKey, GradeSpecialStatus } from "@/types/database";

export interface GradebookStudentInfo {
  studentId: string;
  seatNo: number | null;
  fullName: string;
  attendancePercent: number | null;
}

export interface GradebookAssessmentOption {
  id: string;
  title: string;
  submissions: Array<{
    studentId: string;
    totalScore: number;
    maxPossibleScore: number;
  }>;
}

interface TeacherGradebookManagerProps {
  classroomId: string;
  students: GradebookStudentInfo[];
  config: ClassroomGradeConfigModel;
  items: GradeItemModel[];
  scores: StudentScoreModel[];
  overrides: StudentGradeOverrideModel[];
  assessments: GradebookAssessmentOption[];
}

const CATEGORY_ORDER: GradeCategoryKey[] = [
  "pre_midterm",
  "midterm",
  "pre_final",
  "final",
  "extra",
];

export function TeacherGradebookManager({
  classroomId,
  students,
  config,
  items,
  scores,
  overrides,
  assessments,
}: TeacherGradebookManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Dirty cell drafts keyed by `${itemId}:${studentId}`
  const [dirtyCells, setDirtyCells] = useState<
    Record<string, { scoreStr: string; isRemedial: boolean; note: string }>
  >({});

  // Remedial / Cell Detail modal
  const [cellModal, setCellModal] = useState<{
    item: GradeItemModel;
    student: GradebookStudentInfo;
    scoreStr: string;
    isRemedial: boolean;
    note: string;
    originalScore: number | null;
  } | null>(null);

  // Settings modal (Categories, Scale, Grade Items)
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cfgCategories, setCfgCategories] = useState<GradeCategoryConfig[]>(
    config.categories
  );
  const [cfgScale, setCfgScale] = useState<GradeScaleEntry[]>(config.gradeScale);
  const [cfgMinAtt, setCfgMinAtt] = useState(
    String(config.minAttendancePercent)
  );
  const [cfgShowStudents, setCfgShowStudents] = useState(
    config.showScoresToStudents
  );
  const [newItemCat, setNewItemCat] =
    useState<GradeCategoryKey>("pre_midterm");
  const [newItemTitle, setNewItemTitle] = useState("");
  const [newItemMax, setNewItemMax] = useState("10");

  // Import Assessment Modal
  const [importOpen, setImportOpen] = useState(false);
  const [importAssessmentId, setImportAssessmentId] = useState(
    assessments[0]?.id ?? ""
  );
  const [importGradeItemId, setImportGradeItemId] = useState(
    items[0]?.id ?? ""
  );
  const [importMode, setImportMode] = useState<"proportional" | "direct">(
    "proportional"
  );
  const [importSkipExisting, setImportSkipExisting] = useState(true);

  // Sort items cleanly by category order then sortOrder
  const orderedItems = useMemo(() => {
    const orderIdx = new Map(CATEGORY_ORDER.map((k, i) => [k, i]));
    return [...items].sort((a, b) => {
      const ca = orderIdx.get(a.categoryKey) ?? 99;
      const cb = orderIdx.get(b.categoryKey) ?? 99;
      if (ca !== cb) return ca - cb;
      return a.sortOrder - b.sortOrder;
    });
  }, [items]);

  const savedScoreMap = useMemo(() => {
    const map = new Map<string, StudentScoreModel>();
    for (const sc of scores) {
      map.set(`${sc.gradeItemId}:${sc.studentId}`, sc);
    }
    return map;
  }, [scores]);

  const overrideMap = useMemo(
    () => new Map(overrides.map((o) => [o.studentId, o])),
    [overrides]
  );

  // Build effective scores (saved + local unsaved edits) for live total/grade calculation
  const computedRows = useMemo(() => {
    return students.map((stu) => {
      const scoresByItemId = new Map<string, StudentScoreModel>();
      for (const item of orderedItems) {
        const key = `${item.id}:${stu.studentId}`;
        const saved = savedScoreMap.get(key);
        const dirty = dirtyCells[key];
        if (dirty) {
          const num =
            dirty.scoreStr.trim() === "" ? null : Number(dirty.scoreStr);
          scoresByItemId.set(item.id, {
            gradeItemId: item.id,
            studentId: stu.studentId,
            score: num !== null && Number.isFinite(num) ? num : null,
            originalScore: saved?.originalScore ?? null,
            isRemedial: dirty.isRemedial,
            sourceType: dirty.isRemedial ? "remedial" : "manual",
            note: dirty.note || null,
          });
        } else if (saved) {
          scoresByItemId.set(item.id, saved);
        }
      }

      const computed = computeStudentGradeSummary({
        studentId: stu.studentId,
        config,
        items: orderedItems,
        scoresByItemId,
        override: overrideMap.get(stu.studentId) ?? null,
        attendancePercent: stu.attendancePercent,
      });

      return { student: stu, computed, scoresByItemId };
    });
  }, [students, orderedItems, savedScoreMap, dirtyCells, config, overrideMap]);

  // Class overview KPIs
  const classSummary = useMemo(() => {
    const gradeCounts: Record<string, number> = {
      "4": 0,
      "3.5": 0,
      "3": 0,
      "2.5": 0,
      "2": 0,
      "1.5": 0,
      "1": 0,
      "0": 0,
      "ร": 0,
      "มส": 0,
    };
    let totalSum = 0;
    let remedialTotal = 0;

    for (const row of computedRows) {
      totalSum += row.computed.totalScore;
      remedialTotal += row.computed.remedialCount;
      const g = row.computed.finalGrade;
      gradeCounts[g] = (gradeCounts[g] ?? 0) + 1;
    }

    const avgScore =
      computedRows.length > 0 ? round2(totalSum / computedRows.length) : 0;

    return { avgScore, gradeCounts, remedialTotal };
  }, [computedRows]);

  const dirtyCount = Object.keys(dirtyCells).length;

  function handleCellInputChange(
    item: GradeItemModel,
    studentId: string,
    scoreStr: string
  ) {
    const key = `${item.id}:${studentId}`;
    const saved = savedScoreMap.get(key);
    const prev = dirtyCells[key];
    setDirtyCells((all) => ({
      ...all,
      [key]: {
        scoreStr,
        isRemedial: prev?.isRemedial ?? saved?.isRemedial ?? false,
        note: prev?.note ?? saved?.note ?? "",
      },
    }));
  }

  function handleSaveAllDirty() {
    if (dirtyCount === 0) return;
    setBanner(null);

    const entries = Object.entries(dirtyCells).map(([key, val]) => {
      const [gradeItemId, studentId] = key.split(":");
      const score = val.scoreStr.trim() === "" ? null : Number(val.scoreStr);
      return {
        gradeItemId: gradeItemId!,
        studentId: studentId!,
        score: score !== null && Number.isFinite(score) ? score : null,
        isRemedial: val.isRemedial,
        note: val.note,
      };
    });

    startTransition(async () => {
      const res = await saveStudentScoresBatchAction({
        classroomId,
        entries,
      });
      if (res.error) {
        setBanner({ type: "error", text: res.error });
        return;
      }
      setDirtyCells({});
      setBanner({
        type: "success",
        text: res.success ?? "บันทึกคะแนนเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleSaveCellModal() {
    if (!cellModal) return;
    setBanner(null);
    const num =
      cellModal.scoreStr.trim() === "" ? null : Number(cellModal.scoreStr);

    startTransition(async () => {
      const res = await saveStudentScoresBatchAction({
        classroomId,
        entries: [
          {
            gradeItemId: cellModal.item.id,
            studentId: cellModal.student.studentId,
            score: num !== null && Number.isFinite(num) ? num : null,
            isRemedial: cellModal.isRemedial,
            note: cellModal.note,
          },
        ],
      });
      if (res.error) {
        setBanner({ type: "error", text: res.error });
        return;
      }
      const key = `${cellModal.item.id}:${cellModal.student.studentId}`;
      setDirtyCells((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      setCellModal(null);
      setBanner({
        type: "success",
        text: cellModal.isRemedial
          ? "บันทึกคะแนนซ่อม/สอบซ่อมเรียบร้อยแล้ว"
          : "บันทึกคะแนนเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleInitializeStandard(resetItems = false) {
    setBanner(null);
    startTransition(async () => {
      const res = await initializeStandardGradebookAction({
        classroomId,
        resetItems,
      });
      if (res.error) {
        setBanner({ type: "error", text: res.error });
        return;
      }
      setSettingsOpen(false);
      setBanner({
        type: "success",
        text: res.success ?? "ตั้งค่าโครงสร้าง 30-20-20-30 แล้ว",
      });
      router.refresh();
    });
  }

  function handleSaveConfig() {
    setBanner(null);
    startTransition(async () => {
      const res = await saveGradeConfigAction({
        classroomId,
        minAttendancePercent: Number(cfgMinAtt) || 80,
        showScoresToStudents: cfgShowStudents,
        categories: cfgCategories,
        gradeScale: cfgScale,
      });
      if (res.error) {
        setBanner({ type: "error", text: res.error });
        return;
      }
      setBanner({
        type: "success",
        text: res.success ?? "บันทึกตั้งค่าสมุดคะแนนแล้ว",
      });
      router.refresh();
    });
  }

  function handleAddGradeItem() {
    if (!newItemTitle.trim()) return;
    setBanner(null);
    startTransition(async () => {
      const res = await createGradeItemAction({
        classroomId,
        categoryKey: newItemCat,
        title: newItemTitle.trim(),
        maxScore: Number(newItemMax) || 10,
      });
      if (res.error) {
        setBanner({ type: "error", text: res.error });
        return;
      }
      setNewItemTitle("");
      setBanner({ type: "success", text: res.success ?? "เพิ่มช่องคะแนนแล้ว" });
      router.refresh();
    });
  }

  function handleDeleteGradeItem(itemId: string) {
    setBanner(null);
    startTransition(async () => {
      const res = await deleteGradeItemAction({ classroomId, itemId });
      if (res.error) {
        setBanner({ type: "error", text: res.error });
        return;
      }
      setBanner({ type: "success", text: res.success ?? "ลบช่องคะแนนแล้ว" });
      router.refresh();
    });
  }

  function handleChangeOverride(
    studentId: string,
    specialStatus: GradeSpecialStatus
  ) {
    setBanner(null);
    startTransition(async () => {
      const res = await saveStudentGradeOverrideAction({
        classroomId,
        studentId,
        specialStatus,
      });
      if (res.error) {
        setBanner({ type: "error", text: res.error });
        return;
      }
      setBanner({
        type: "success",
        text: res.success ?? "อัปเดตสถานะผลการเรียนแล้ว",
      });
      router.refresh();
    });
  }

  function handleRunImport() {
    if (!importAssessmentId || !importGradeItemId) return;
    setBanner(null);
    startTransition(async () => {
      const res = await importAssessmentScoresToGradeItemAction({
        classroomId,
        assessmentId: importAssessmentId,
        gradeItemId: importGradeItemId,
        mode: importMode,
        skipExistingOrRemedial: importSkipExisting,
      });
      if (res.error) {
        setBanner({ type: "error", text: res.error });
        return;
      }
      setImportOpen(false);
      setBanner({
        type: "success",
        text: res.success ?? "นำเข้าคะแนนเรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  // Preview list for Assessment Import modal
  const importPreviewRows = useMemo(() => {
    const assessment = assessments.find((a) => a.id === importAssessmentId);
    const targetItem = orderedItems.find((i) => i.id === importGradeItemId);
    if (!assessment || !targetItem) return [];

    const studentMap = new Map(students.map((s) => [s.studentId, s]));
    return assessment.submissions.slice(0, 8).map((sub) => {
      const stu = studentMap.get(sub.studentId);
      const prev = savedScoreMap.get(`${targetItem.id}:${sub.studentId}`);
      const willSkip = Boolean(
        importSkipExisting &&
          prev &&
          (prev.isRemedial ||
            prev.sourceType === "manual" ||
            prev.sourceType === "remedial")
      );
      const scaled =
        importMode === "proportional" && sub.maxPossibleScore > 0
          ? round2((sub.totalScore / sub.maxPossibleScore) * targetItem.maxScore)
          : round2(Math.min(sub.totalScore, targetItem.maxScore));

      return {
        studentId: sub.studentId,
        fullName: stu?.fullName ?? "นักเรียน",
        raw: `${sub.totalScore}/${sub.maxPossibleScore}`,
        computed: scaled,
        willSkip,
      };
    });
  }, [
    assessments,
    importAssessmentId,
    orderedItems,
    importGradeItemId,
    students,
    savedScoreMap,
    importSkipExisting,
    importMode,
  ]);

  if (orderedItems.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calculator className="h-5 w-5 text-primary" />
            เริ่มต้นใช้งานสมุดคะแนน 30-20-20-30
          </CardTitle>
          <CardDescription>
            ยังไม่มีช่องคะแนนในห้องเรียนนี้ กดปุ่มด้านล่างเพื่อสร้างโครงสร้างมาตรฐาน (เก็บก่อนกลางภาค 3×10, สอบกลางภาค 20, เก็บก่อนปลายภาค 2×10, สอบปลายภาค 30 = 100 คะแนน)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            disabled={isPending}
            onClick={() => handleInitializeStandard(false)}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังสร้างสมุดคะแนน...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                สร้างสมุดคะแนนมาตรฐาน 30-20-20-30 (7 ช่องคะแนน)
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {banner ? (
        <div
          className={
            banner.type === "success"
              ? "flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
              : "flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          }
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      ) : null}

      {/* Overview KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">
              คะแนนเฉลี่ยทั้งห้อง
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-primary">
              {classSummary.avgScore}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                / 100
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">
              เกรด 3.5 – 4 (ดีเยี่ยม)
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {(classSummary.gradeCounts["4"] ?? 0) +
                (classSummary.gradeCounts["3.5"] ?? 0)}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                คน
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">
              ติดเกรด 0 / ร / มส.
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600">
              {(classSummary.gradeCounts["0"] ?? 0) +
                (classSummary.gradeCounts["ร"] ?? 0) +
                (classSummary.gradeCounts["มส"] ?? 0)}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                คน
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-muted-foreground">
              ช่องคะแนนซ่อม / สอบซ่อม
            </p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-purple-700">
              {classSummary.remedialTotal}{" "}
              <span className="text-sm font-normal text-muted-foreground">
                รายการ
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Action Toolbar */}
      <Card>
        <CardHeader className="flex flex-col gap-3 border-b border-border/80 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Calculator className="h-5 w-5 text-primary" />
              สมุดคะแนนและตัดเกรดอัตโนมัติ
            </CardTitle>
            <CardDescription className="mt-1">
              กรอกคะแนนทศนิยมได้โดยตรง หรือกดไอคอนประแจข้างช่องเพื่อบันทึกคะแนนซ่อม/หมายเหตุ (ช่องสีม่วง = ซ่อมแล้ว)
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setImportAssessmentId(assessments[0]?.id ?? "");
                setImportGradeItemId(orderedItems[0]?.id ?? "");
                setImportOpen(true);
              }}
            >
              <Download className="h-4 w-4 text-primary" />
              นำเข้าคะแนนจากแบบทดสอบ
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setCfgCategories(config.categories);
                setCfgScale(config.gradeScale);
                setCfgMinAtt(String(config.minAttendancePercent));
                setCfgShowStudents(config.showScoresToStudents);
                setSettingsOpen(true);
              }}
            >
              <Settings className="h-4 w-4" />
              ตั้งค่าโครงสร้าง / ช่องคะแนน
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={dirtyCount === 0 || isPending}
              onClick={handleSaveAllDirty}
            >
              {isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  กำลังบันทึก...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  บันทึกคะแนน{dirtyCount > 0 ? ` (${dirtyCount})` : ""}
                </>
              )}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {/* Grade Distribution Pills */}
          <div className="mb-4 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="mr-1 font-semibold text-muted-foreground">
              สรุปเกรด:
            </span>
            {["4", "3.5", "3", "2.5", "2", "1.5", "1", "0", "ร", "มส"].map(
              (g) => (
                <Badge
                  key={g}
                  variant="outline"
                  className={cn("tabular-nums", getGradeBadgeClass(g))}
                >
                  {g}: {classSummary.gradeCounts[g] ?? 0}
                </Badge>
              )
            )}
          </div>

          {students.length === 0 ? (
            <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
              ยังไม่มีนักเรียนในห้องเรียนนี้
            </div>
          ) : (
            <div className="min-w-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-14">เลขที่</TableHead>
                    <TableHead className="min-w-[160px]">ชื่อ-นามสกุล</TableHead>
                    {orderedItems.map((item) => (
                      <TableHead
                        key={item.id}
                        className="min-w-[116px] text-center"
                      >
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-medium text-primary">
                            {GRADE_CATEGORY_LABELS[item.categoryKey]}
                          </p>
                          <p className="truncate text-xs font-semibold text-foreground">
                            {item.title}
                          </p>
                          <p className="text-[11px] font-normal text-muted-foreground">
                            (เต็ม {item.maxScore})
                          </p>
                        </div>
                      </TableHead>
                    ))}
                    <TableHead className="min-w-[85px] text-center">
                      เวลาเรียน
                    </TableHead>
                    <TableHead className="min-w-[85px] text-right">
                      รวม (100)
                    </TableHead>
                    <TableHead className="min-w-[75px] text-center">
                      เกรด
                    </TableHead>
                    <TableHead className="min-w-[100px] text-right">
                      สถานะพิเศษ
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {computedRows.map(({ student, computed, scoresByItemId }) => (
                    <TableRow key={student.studentId}>
                      <TableCell className="font-medium tabular-nums">
                        {student.seatNo ?? "-"}
                      </TableCell>
                      <TableCell className="font-medium">
                        {student.fullName}
                      </TableCell>
                      {orderedItems.map((item) => {
                        const key = `${item.id}:${student.studentId}`;
                        const dirty = dirtyCells[key];
                        const sc = scoresByItemId.get(item.id);
                        const displayVal =
                          dirty !== undefined
                            ? dirty.scoreStr
                            : sc?.score !== null && sc?.score !== undefined
                              ? String(sc.score)
                              : "";
                        const isRem = Boolean(sc?.isRemedial);

                        return (
                          <TableCell key={item.id} className="p-2">
                            <div className="flex items-center justify-center gap-1">
                              <Input
                                type="number"
                                min={0}
                                max={item.maxScore}
                                step="0.5"
                                value={displayVal}
                                disabled={isPending}
                                onChange={(e) =>
                                  handleCellInputChange(
                                    item,
                                    student.studentId,
                                    e.target.value
                                  )
                                }
                                placeholder="-"
                                className={cn(
                                  "h-8 w-16 px-2 text-center text-xs tabular-nums",
                                  isRem &&
                                    "border-purple-300 bg-purple-50 text-purple-900",
                                  dirty !== undefined &&
                                    "ring-2 ring-primary/30"
                                )}
                              />
                              <button
                                type="button"
                                title={
                                  isRem
                                    ? `ซ่อมแล้ว (เดิม ${sc?.originalScore ?? "-"}) — คลิกแก้ไข`
                                    : "แก้ไขคะแนนซ่อม / หมายเหตุ"
                                }
                                onClick={() =>
                                  setCellModal({
                                    item,
                                    student,
                                    scoreStr: displayVal,
                                    isRemedial: isRem,
                                    note: sc?.note ?? "",
                                    originalScore: sc?.originalScore ?? null,
                                  })
                                }
                                className={cn(
                                  "flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors",
                                  isRem
                                    ? "border-purple-300 bg-purple-100 text-purple-700 hover:bg-purple-200"
                                    : "border-transparent text-muted-foreground hover:border-border hover:bg-secondary hover:text-foreground"
                                )}
                              >
                                <Wrench className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </TableCell>
                        );
                      })}

                      <TableCell className="text-center text-xs tabular-nums">
                        {computed.attendancePercent !== null ? (
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-medium",
                              computed.attendanceRiskMs
                                ? "text-rose-600"
                                : "text-muted-foreground"
                            )}
                          >
                            {computed.attendanceRiskMs ? (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            ) : null}
                            {computed.attendancePercent}%
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>

                      <TableCell className="text-right font-bold tabular-nums text-foreground">
                        {computed.totalScore}
                      </TableCell>

                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-bold tabular-nums",
                            getGradeBadgeClass(computed.finalGrade)
                          )}
                        >
                          {computed.finalGrade}
                        </Badge>
                      </TableCell>

                      <TableCell className="text-right">
                        <select
                          aria-label={`สถานะพิเศษของ ${student.fullName}`}
                          value={computed.specialStatus}
                          disabled={isPending}
                          onChange={(e) =>
                            handleChangeOverride(
                              student.studentId,
                              e.target.value as GradeSpecialStatus
                            )
                          }
                          className="h-8 rounded-lg border border-input bg-card px-2 text-xs text-foreground"
                        >
                          <option value="none">ปกติ</option>
                          <option value="ร">ติด ร</option>
                          <option value="มส">ติด มส</option>
                        </select>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Remedial / Cell Detail Modal */}
      <Dialog
        open={Boolean(cellModal)}
        onOpenChange={(open) => {
          if (!open) setCellModal(null);
        }}
      >
        <DialogHeader>
          <DialogTitle>แก้ไขคะแนน / บันทึกคะแนนซ่อม</DialogTitle>
          <DialogDescription>
            {cellModal?.student.fullName} — {cellModal?.item.title} (เต็ม{" "}
            {cellModal?.item.maxScore} คะแนน)
          </DialogDescription>
        </DialogHeader>

        <DialogContent className="mt-4 space-y-4">
          {cellModal?.originalScore !== null &&
          cellModal?.originalScore !== undefined ? (
            <p className="rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs text-purple-800">
              คะแนนเดิมก่อนซ่อม (original_score):{" "}
              <span className="font-bold">{cellModal.originalScore}</span> คะแนน
            </p>
          ) : null}

          <div className="space-y-1.5">
            <Label>คะแนนใหม่ (เต็ม {cellModal?.item.maxScore})</Label>
            <Input
              type="number"
              min={0}
              max={cellModal?.item.maxScore ?? 100}
              step="0.5"
              value={cellModal?.scoreStr ?? ""}
              onChange={(e) =>
                setCellModal((prev) =>
                  prev ? { ...prev, scoreStr: e.target.value } : null
                )
              }
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={cellModal?.isRemedial ?? false}
              onChange={(e) =>
                setCellModal((prev) =>
                  prev ? { ...prev, isRemedial: e.target.checked } : null
                )
              }
              className="h-4 w-4 accent-primary"
            />
            <span>ทำเครื่องหมายเป็นคะแนนซ่อม / สอบซ่อม (เก็บคะแนนเดิมไว้)</span>
          </label>

          <div className="space-y-1.5">
            <Label>หมายเหตุการซ่อม / การแก้ไข</Label>
            <Input
              value={cellModal?.note ?? ""}
              onChange={(e) =>
                setCellModal((prev) =>
                  prev ? { ...prev, note: e.target.value } : null
                )
              }
              placeholder="เช่น สอบซ่อมครั้งที่ 1 ผ่านเกณฑ์"
            />
          </div>
        </DialogContent>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setCellModal(null)}
          >
            ยกเลิก
          </Button>
          <Button
            type="button"
            disabled={isPending}
            onClick={handleSaveCellModal}
          >
            บันทึกคะแนนช่องนี้
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Assessment Import Modal */}
      <Dialog
        open={importOpen}
        onOpenChange={setImportOpen}
        maxWidthClassName="max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle>นำเข้าคะแนนจากแบบทดสอบออนไลน์</DialogTitle>
          <DialogDescription>
            เลือกชุดแบบทดสอบและช่องคะแนนปลายทาง ระบบรองรับการเทียบสัดส่วนคะแนนเต็มอัตโนมัติ
          </DialogDescription>
        </DialogHeader>

        <DialogContent className="mt-4 space-y-4">
          {assessments.length === 0 ? (
            <p className="rounded-xl border border-dashed py-6 text-center text-sm text-muted-foreground">
              ยังไม่มีชุดแบบทดสอบในห้องเรียนนี้
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>ชุดแบบทดสอบต้นทาง</Label>
                  <select
                    value={importAssessmentId}
                    onChange={(e) => setImportAssessmentId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-input bg-secondary/70 px-3 text-sm"
                  >
                    {assessments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title} ({a.submissions.length} คนส่ง)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label>ช่องคะแนนปลายทาง</Label>
                  <select
                    value={importGradeItemId}
                    onChange={(e) => setImportGradeItemId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-input bg-secondary/70 px-3 text-sm"
                  >
                    {orderedItems.map((it) => (
                      <option key={it.id} value={it.id}>
                        [{GRADE_CATEGORY_LABELS[it.categoryKey]}] {it.title}{" "}
                        (เต็ม {it.maxScore})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-secondary/35 p-3.5 text-sm">
                <p className="font-semibold">โหมดการนำเข้าคะแนน</p>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === "proportional"}
                    onChange={() => setImportMode("proportional")}
                  />
                  เทียบสัดส่วนตามคะแนนเต็มของช่องปลายทางอัตโนมัติ (แนะนำ)
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === "direct"}
                    onChange={() => setImportMode("direct")}
                  />
                  ดึงคะแนนดิบตรงๆ (ไม่เกินคะแนนเต็มของช่อง)
                </label>

                <label className="mt-2 flex cursor-pointer items-center gap-2 border-t border-border pt-2 font-medium text-primary">
                  <input
                    type="checkbox"
                    checked={importSkipExisting}
                    onChange={(e) => setImportSkipExisting(e.target.checked)}
                    className="h-4 w-4 accent-primary"
                  />
                  ไม่ทับช่องที่ครูแก้ไขเองหรือบันทึกคะแนนซ่อมไว้แล้ว
                </label>
              </div>

              {importPreviewRows.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-muted-foreground">
                    ตัวอย่างคะแนนที่จะนำเข้า (แสดงสูงสุด 8 คนแรก):
                  </p>
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>ชื่อ-นามสกุล</TableHead>
                          <TableHead className="text-right">คะแนนสอบ</TableHead>
                          <TableHead className="text-right">
                            คะแนนที่นำเข้า
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {importPreviewRows.map((r) => (
                          <TableRow key={r.studentId}>
                            <TableCell className="text-xs">
                              {r.fullName}
                            </TableCell>
                            <TableCell className="text-right text-xs tabular-nums">
                              {r.raw}
                            </TableCell>
                            <TableCell className="text-right text-xs font-semibold tabular-nums">
                              {r.willSkip ? (
                                <Badge variant="secondary">ข้าม (มีค่าเดิม)</Badge>
                              ) : (
                                r.computed
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </DialogContent>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setImportOpen(false)}
          >
            ยกเลิก
          </Button>
          <Button
            type="button"
            disabled={isPending || assessments.length === 0}
            onClick={handleRunImport}
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังนำเข้า...
              </>
            ) : (
              "ยืนยันนำเข้าคะแนน"
            )}
          </Button>
        </DialogFooter>
      </Dialog>

      {/* Structure & Grade Scale Settings Dialog */}
      <Dialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        maxWidthClassName="max-w-3xl"
      >
        <DialogHeader>
          <DialogTitle>ตั้งค่าโครงสร้างคะแนน ช่องคะแนน และเกณฑ์ตัดเกรด</DialogTitle>
          <DialogDescription>
            ปรับสัดส่วนหมวดคะแนน เพิ่ม/ลบช่องคะแนนย่อย และกำหนดเกณฑ์ตัดเกรดของห้องเรียนนี้
          </DialogDescription>
        </DialogHeader>

        <DialogContent className="mt-4 space-y-5">
          {/* 4 Category weights */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">สัดส่วน 4 หมวดหลัก</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => {
                  setCfgCategories(DEFAULT_GRADE_CATEGORIES);
                  setCfgScale(DEFAULT_GRADE_SCALE);
                  setCfgMinAtt("80");
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                คืนค่า 30-20-20-30
              </Button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {cfgCategories.map((cat, idx) => (
                <div
                  key={cat.key}
                  className="space-y-1 rounded-xl border border-border bg-secondary/40 p-3"
                >
                  <p className="text-xs font-medium text-muted-foreground">
                    {cat.label}
                  </p>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={cat.max_score}
                    onChange={(e) =>
                      setCfgCategories((prev) =>
                        prev.map((c, i) =>
                          i === idx
                            ? { ...c, max_score: Number(e.target.value) || 0 }
                            : c
                        )
                      )
                    }
                    className="h-9 bg-card tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Attendance & Visibility */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>เกณฑ์เวลาเรียนขั้นต่ำ (%) สำหรับ มส.</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={cfgMinAtt}
                onChange={(e) => setCfgMinAtt(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={cfgShowStudents}
                onChange={(e) => setCfgShowStudents(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              เปิดให้นักเรียนดูคะแนนและเกรดในห้องนี้
            </label>
          </div>

          {/* 8-Level Grade Scale */}
          <div className="space-y-2">
            <p className="text-sm font-semibold">เกณฑ์ตัดเกรด (คะแนนขั้นต่ำ)</p>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {cfgScale.map((entry, idx) => (
                <div
                  key={entry.grade}
                  className="space-y-1 rounded-lg border border-border bg-secondary/35 p-2 text-center"
                >
                  <p className="text-xs font-bold text-primary">
                    เกรด {entry.grade}
                  </p>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={entry.min}
                    onChange={(e) =>
                      setCfgScale((prev) =>
                        prev.map((s, i) =>
                          i === idx
                            ? { ...s, min: Number(e.target.value) || 0 }
                            : s
                        )
                      )
                    }
                    className="h-8 bg-card px-1 text-center text-xs tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={handleSaveConfig}
            >
              <Save className="h-4 w-4" />
              บันทึกตั้งค่าสัดส่วนและเกณฑ์เกรด
            </Button>
          </div>

          {/* Manage Grade Items */}
          <div className="space-y-3 border-t border-border pt-4">
            <p className="text-sm font-semibold">
              จัดการช่องคะแนนย่อย ({orderedItems.length} ช่อง)
            </p>
            <div className="grid gap-2 sm:grid-cols-12">
              <select
                value={newItemCat}
                onChange={(e) =>
                  setNewItemCat(e.target.value as GradeCategoryKey)
                }
                className="h-10 rounded-xl border border-input bg-secondary/70 px-2.5 text-sm sm:col-span-4"
              >
                {CATEGORY_ORDER.map((k) => (
                  <option key={k} value={k}>
                    {GRADE_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
              <Input
                value={newItemTitle}
                onChange={(e) => setNewItemTitle(e.target.value)}
                placeholder="ชื่อช่องคะแนนใหม่..."
                className="sm:col-span-4"
              />
              <Input
                type="number"
                min={0}
                max={1000}
                value={newItemMax}
                onChange={(e) => setNewItemMax(e.target.value)}
                placeholder="เต็ม"
                className="sm:col-span-2"
              />
              <Button
                type="button"
                size="sm"
                disabled={isPending || !newItemTitle.trim()}
                onClick={handleAddGradeItem}
                className="h-10 sm:col-span-2"
              >
                <Plus className="h-4 w-4" />
                เพิ่ม
              </Button>
            </div>

            <div className="max-h-52 space-y-1.5 overflow-y-auto">
              {orderedItems.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge variant="outline" className="shrink-0 text-xs">
                      {GRADE_CATEGORY_LABELS[it.categoryKey]}
                    </Badge>
                    <span className="truncate font-medium">{it.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      (เต็ม {it.maxScore})
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive"
                    disabled={isPending}
                    onClick={() => handleDeleteGradeItem(it.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setSettingsOpen(false)}
          >
            ปิดหน้าต่าง
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
