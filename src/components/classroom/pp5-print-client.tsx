"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SchoolLogo } from "@/components/ui/school-logo";
import type { ClassroomReportModel } from "@/lib/classroom/reports";

interface Pp5PrintClientProps {
  classroomId: string;
  report: ClassroomReportModel;
}

export function Pp5PrintClient({ classroomId, report }: Pp5PrintClientProps) {
  const [orientation, setOrientation] = useState<"landscape" | "portrait">(
    "landscape"
  );
  const [subjectTitle, setSubjectTitle] = useState("คณิตศาสตร์ ม.6");
  const [termLabel, setTermLabel] = useState(
    `ภาคเรียนที่ ${report.semester} ปีการศึกษา ${report.academicYear}`
  );
  const [teacherSignName, setTeacherSignName] = useState(report.teacherName);
  const [deptHeadName, setDeptHeadName] = useState(
    ".................................................."
  );
  const [vicePrincipalName, setVicePrincipalName] = useState(
    ".................................................."
  );

  return (
    <div className="space-y-5">
      {/* Print orientation dynamic style */}
      <style>{`@media print { @page { size: A4 ${orientation}; margin: 10mm; } }`}</style>

      {/* Interactive Toolbar (hidden when printing) */}
      <div className="no-print space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href={`/teacher/classrooms/${classroomId}?tab=reports`}>
              <Button type="button" variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                กลับหน้ารายงาน
              </Button>
            </Link>
            <h1 className="text-lg font-bold text-foreground">
              ตัวอย่างก่อนพิมพ์ / บันทึก PDF สไตล์ ปพ.5
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-border bg-secondary p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setOrientation("landscape")}
                className={
                  orientation === "landscape"
                    ? "rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                    : "rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground"
                }
              >
                A4 แนวนอน (ตารางเต็ม)
              </button>
              <button
                type="button"
                onClick={() => setOrientation("portrait")}
                className={
                  orientation === "portrait"
                    ? "rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                    : "rounded-lg px-3 py-1.5 text-muted-foreground hover:text-foreground"
                }
              >
                A4 แนวตั้ง (ใบสรุป)
              </button>
            </div>

            <a
              href={`/api/teacher/classrooms/${classroomId}/export-xlsx`}
              download
            >
              <Button type="button" variant="outline" size="sm">
                <Download className="h-4 w-4" />
                ดาวน์โหลด Excel
              </Button>
            </a>

            <Button type="button" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              พิมพ์ / บันทึก PDF
            </Button>
          </div>
        </div>

        {/* Editable header & signature names */}
        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <Label className="text-xs">ชื่อรายวิชา</Label>
            <Input
              value={subjectTitle}
              onChange={(e) => setSubjectTitle(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">ภาคเรียน / ปีการศึกษา</Label>
            <Input
              value={termLabel}
              onChange={(e) => setTermLabel(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">ชื่อครูผู้สอน (ลงนาม)</Label>
            <Input
              value={teacherSignName}
              onChange={(e) => setTeacherSignName(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">หัวหน้ากลุ่มสาระฯ คณิตศาสตร์</Label>
            <Input
              value={deptHeadName}
              onChange={(e) => setDeptHeadName(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">รองผู้อำนวยการฝ่ายวิชาการ</Label>
            <Input
              value={vicePrincipalName}
              onChange={(e) => setVicePrincipalName(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Printable Official PP.5 Document Sheet */}
      <article className="mx-auto rounded-2xl border border-border bg-white p-6 text-slate-900 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {/* Official School Header */}
        <header className="flex flex-col items-center border-b-2 border-slate-800 pb-4 text-center">
          <SchoolLogo size="md" className="mb-2" />
          <h2 className="text-xl font-bold text-slate-900">
            {report.schoolName}
          </h2>
          <p className="mt-0.5 text-base font-semibold text-slate-800">
            แบบบันทึกผลการพัฒนาคุณภาพผู้เรียน (ปพ.5) — วิชา {subjectTitle}
          </p>
          <p className="mt-0.5 text-sm text-slate-700">
            ห้องเรียน: <span className="font-semibold">{report.classroomName}</span>{" "}
            | {termLabel} | ครูผู้สอน:{" "}
            <span className="font-semibold">{teacherSignName}</span>
          </p>
        </header>

        {/* Full Score & Grade Table */}
        <section className="mt-5 overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-2 py-2 text-center">
                  เลขที่
                </th>
                <th className="border border-slate-400 px-2 py-2 text-center">
                  รหัสนักเรียน
                </th>
                <th className="border border-slate-400 px-2 py-2 text-left">
                  ชื่อ-นามสกุล
                </th>
                {orientation === "landscape"
                  ? report.orderedItems.map((it) => (
                      <th
                        key={it.id}
                        className="border border-slate-400 px-1.5 py-2 text-center"
                      >
                        <div className="leading-tight">{it.title}</div>
                        <div className="font-normal text-slate-600">
                          ({it.maxScore})
                        </div>
                      </th>
                    ))
                  : report.config.categories.map((cat) => (
                      <th
                        key={cat.key}
                        className="border border-slate-400 px-2 py-2 text-center"
                      >
                        <div>{cat.label}</div>
                        <div className="font-normal text-slate-600">
                          ({cat.max_score})
                        </div>
                      </th>
                    ))}
                <th className="border border-slate-400 px-2 py-2 text-center">
                  เวลาเรียน (%)
                </th>
                <th className="border border-slate-400 px-2 py-2 text-center">
                  รวม (100)
                </th>
                <th className="border border-slate-400 px-2 py-2 text-center">
                  เกรด
                </th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((r) => (
                <tr key={r.student.studentId}>
                  <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                    {r.student.seatNo ?? "-"}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 text-center font-mono">
                    {r.student.studentNo ?? "-"}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 font-medium">
                    {r.student.fullName}
                  </td>
                  {orientation === "landscape"
                    ? report.orderedItems.map((it) => {
                        const sc = r.scoresByItem[it.id];
                        return (
                          <td
                            key={it.id}
                            className="border border-slate-400 px-1.5 py-1.5 text-center tabular-nums"
                          >
                            {sc?.score !== null && sc?.score !== undefined
                              ? sc.score
                              : "-"}
                            {sc?.isRemedial ? "*" : ""}
                          </td>
                        );
                      })
                    : report.config.categories.map((cat) => (
                        <td
                          key={cat.key}
                          className="border border-slate-400 px-2 py-1.5 text-center tabular-nums"
                        >
                          {r.grade.categoryTotals[cat.key].earned}
                        </td>
                      ))}
                  <td className="border border-slate-400 px-2 py-1.5 text-center tabular-nums">
                    {r.attendance.attendancePercent !== null
                      ? `${r.attendance.attendancePercent}%`
                      : "-"}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 text-center font-semibold tabular-nums">
                    {r.grade.totalScore}
                  </td>
                  <td className="border border-slate-400 px-2 py-1.5 text-center font-bold tabular-nums">
                    {r.grade.finalGrade}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {orientation === "landscape" ? (
            <p className="mt-1.5 text-[11px] text-slate-600">
              หมายเหตุ: เครื่องหมาย * หลังตัวเลขหมายถึงคะแนนที่ผ่านการสอบซ่อม/ส่งงานซ่อม
            </p>
          ) : null}
        </section>

        {/* Grade Distribution Summary Table */}
        <section className="print-avoid-break mt-6">
          <h3 className="mb-2 text-sm font-bold text-slate-900">
            สรุปผลการเรียนประจำภาคเรียน (จำนวนนักเรียนทั้งหมด{" "}
            {report.stats.totalStudents} คน | คะแนนเฉลี่ย Mean ={" "}
            {report.stats.meanScore} | ส่วนเบี่ยงเบนมาตรฐาน SD ={" "}
            {report.stats.sdScore})
          </h3>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-400 px-2 py-1.5 text-center">
                  ระดับผลการเรียน
                </th>
                {report.gradeDistribution.map((d) => (
                  <th
                    key={d.grade}
                    className="border border-slate-400 px-2 py-1.5 text-center"
                  >
                    {d.grade}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-400 px-2 py-1.5 font-semibold">
                  จำนวน (คน)
                </td>
                {report.gradeDistribution.map((d) => (
                  <td
                    key={d.grade}
                    className="border border-slate-400 px-2 py-1.5 text-center tabular-nums"
                  >
                    {d.count}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="border border-slate-400 px-2 py-1.5 font-semibold">
                  ร้อยละ (%)
                </td>
                {report.gradeDistribution.map((d) => (
                  <td
                    key={d.grade}
                    className="border border-slate-400 px-2 py-1.5 text-center tabular-nums"
                  >
                    {d.percent}%
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>

        {/* Official Signature Blocks */}
        <section className="print-avoid-break mt-10 grid grid-cols-3 gap-6 pt-4 text-center text-xs">
          <div className="space-y-1.5">
            <p>ลงชื่อ............................................................</p>
            <p>({teacherSignName})</p>
            <p className="font-semibold">ครูผู้สอน</p>
          </div>
          <div className="space-y-1.5">
            <p>ลงชื่อ............................................................</p>
            <p>({deptHeadName})</p>
            <p className="font-semibold">
              หัวหน้ากลุ่มสาระการเรียนรู้คณิตศาสตร์
            </p>
          </div>
          <div className="space-y-1.5">
            <p>ลงชื่อ............................................................</p>
            <p>({vicePrincipalName})</p>
            <p className="font-semibold">รองผู้อำนวยการฝ่ายวิชาการ</p>
          </div>
        </section>
      </article>
    </div>
  );
}
