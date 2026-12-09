"use client";

import React from "react";
import { EyeOff, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SchoolLogo } from "@/components/ui/school-logo";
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
  getGradeBadgeClass,
  type ClassroomGradeConfigModel,
  type GradeItemModel,
  type StudentGradeOverrideModel,
  type StudentScoreModel,
} from "@/lib/classroom/gradebook";
import { cn } from "@/lib/utils";
import type { GradeCategoryKey } from "@/types/database";

interface StudentReportPanelProps {
  schoolName: string;
  classroomName: string;
  semester: number;
  academicYear: number;
  studentName: string;
  studentNo: string | null;
  seatNo: number | null;
  studentId: string;
  config: ClassroomGradeConfigModel;
  items: GradeItemModel[];
  scores: StudentScoreModel[];
  override: StudentGradeOverrideModel | null;
  attendance: {
    presentCount: number;
    lateCount: number;
    excusedCount: number;
    absentCount: number;
    totalRecorded: number;
    attendancePercent: number | null;
    isAtRisk: boolean;
  };
}

const CATEGORY_ORDER: GradeCategoryKey[] = [
  "pre_midterm",
  "midterm",
  "pre_final",
  "final",
  "extra",
];

export function StudentReportPanel({
  schoolName,
  classroomName,
  semester,
  academicYear,
  studentName,
  studentNo,
  seatNo,
  studentId,
  config,
  items,
  scores,
  override,
  attendance,
}: StudentReportPanelProps) {
  if (!config.showScoresToStudents) {
    return (
      <Card className="border-dashed py-12 text-center">
        <CardContent className="flex flex-col items-center gap-3 pt-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <EyeOff className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              ครูผู้สอนยังไม่เปิดแสดงใบสรุปผลการเรียนในห้องเรียนนี้
            </p>
            <p className="text-sm text-muted-foreground">
              เมื่อครูเปิดการแสดงผลคะแนน คุณสามารถดูและพิมพ์ใบสรุปผลการเรียนรายบุคคลได้ที่นี่
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const orderIdx = new Map(CATEGORY_ORDER.map((k, i) => [k, i]));
  const orderedItems = [...items].sort((a, b) => {
    const ca = orderIdx.get(a.categoryKey) ?? 99;
    const cb = orderIdx.get(b.categoryKey) ?? 99;
    if (ca !== cb) return ca - cb;
    return a.sortOrder - b.sortOrder;
  });

  const scoresByItemId = new Map(scores.map((s) => [s.gradeItemId, s]));
  const computed = computeStudentGradeSummary({
    studentId,
    config,
    items: orderedItems,
    scoresByItemId,
    override,
    attendancePercent: attendance.attendancePercent,
  });

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            ใบสรุปผลการเรียนและเวลาเรียนรายบุคคล
          </h2>
          <p className="text-sm text-muted-foreground">
            สามารถกดปุ่มด้านขวาเพื่อพิมพ์หรือบันทึกเป็นไฟล์ PDF เก็บไว้ตรวจสอบได้
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          className="min-h-[42px]"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" />
          พิมพ์ / บันทึก PDF ใบสรุปผลรายบุคคล
        </Button>
      </div>

      <article className="rounded-2xl border border-border bg-white p-6 text-slate-900 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {/* Official Student Report Header */}
        <header className="flex flex-col items-center border-b-2 border-slate-800 pb-4 text-center">
          <SchoolLogo size="md" className="mb-2" />
          <h3 className="text-xl font-bold text-slate-900">{schoolName}</h3>
          <p className="mt-0.5 text-base font-semibold text-slate-800">
            ใบสรุปผลการเรียนและเวลาเรียนรายบุคคล — คณิตศาสตร์ ม.6
          </p>
          <p className="mt-1 text-sm text-slate-700">
            ห้องเรียน: <span className="font-semibold">{classroomName}</span> |
            ภาคเรียนที่ {semester} ปีการศึกษา {academicYear}
          </p>
          <p className="mt-1 text-sm text-slate-800">
            ชื่อ-นามสกุล: <span className="font-semibold">{studentName}</span>
            {seatNo !== null ? ` | เลขที่ ${seatNo}` : ""}
            {studentNo ? ` | รหัสนักเรียน ${studentNo}` : ""}
          </p>
        </header>

        {/* Attendance + Grade Summary */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-300 p-3.5">
            <p className="text-xs font-medium text-slate-600">เวลาเรียนสะสม</p>
            <p className="mt-1 text-xl font-bold tabular-nums">
              {attendance.attendancePercent !== null
                ? `${attendance.attendancePercent}%`
                : "-"}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              มา {attendance.presentCount} • สาย {attendance.lateCount} • ลา{" "}
              {attendance.excusedCount} • ขาด {attendance.absentCount}
            </p>
          </div>

          <div className="rounded-xl border border-slate-300 p-3.5">
            <p className="text-xs font-medium text-slate-600">คะแนนรวม</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-primary">
              {computed.totalScore} / {computed.maxPossibleScore}
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              โครงสร้าง{" "}
              {config.categories.map((c) => c.max_score).join("-")}
            </p>
          </div>

          <div className="rounded-xl border border-slate-300 p-3.5">
            <p className="text-xs font-medium text-slate-600">
              ผลการเรียน (เกรด)
            </p>
            <div className="mt-1.5">
              <Badge
                variant="outline"
                className={cn(
                  "px-3 py-1 text-base font-bold tabular-nums",
                  getGradeBadgeClass(computed.finalGrade)
                )}
              >
                {computed.finalGrade === "ร" || computed.finalGrade === "มส"
                  ? `ติด ${computed.finalGrade}`
                  : `เกรด ${computed.finalGrade}`}
              </Badge>
            </div>
          </div>
        </div>

        {/* Itemized Table */}
        {orderedItems.length > 0 ? (
          <div className="mt-5 overflow-x-auto print:overflow-visible">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>หมวดคะแนน</TableHead>
                  <TableHead>รายการ</TableHead>
                  <TableHead className="text-right">คะแนนที่ได้</TableHead>
                  <TableHead>หมายเหตุ / ซ่อม</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orderedItems.map((item) => {
                  const sc = scoresByItemId.get(item.id);
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="text-xs">
                        {GRADE_CATEGORY_LABELS[item.categoryKey]}
                      </TableCell>
                      <TableCell className="font-medium">{item.title}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {sc?.score !== null && sc?.score !== undefined
                          ? `${sc.score} / ${item.maxScore}`
                          : `- / ${item.maxScore}`}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {sc?.isRemedial ? "ซ่อมแล้ว " : ""}
                        {sc?.note || (!sc?.isRemedial ? "-" : "")}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : null}
      </article>
    </div>
  );
}
