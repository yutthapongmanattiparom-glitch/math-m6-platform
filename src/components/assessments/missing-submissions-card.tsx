"use client";

import React, { useState } from "react";
import { Check, Clock, Copy, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface MissingStudentItem {
  studentId: string;
  seatNo: number | null;
  studentNo: string;
  fullName: string;
}

interface MissingSubmissionsCardProps {
  assessmentTitle: string;
  classroomName: string;
  closeAt: string | null;
  notStartedStudents: MissingStudentItem[];
  inProgressStudents: MissingStudentItem[];
}

function formatThaiDueDateBE(iso: string | null): string {
  if (!iso) return "ไม่กำหนดวันปิดรับ";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "ไม่กำหนดวันปิดรับ";
  return (
    new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date) + " น."
  );
}

function formatStudentLine(s: MissingStudentItem): string {
  const seatPrefix = s.seatNo !== null ? `เลขที่ ${s.seatNo} ` : "";
  return `- ${seatPrefix}${s.fullName}`;
}

export function MissingSubmissionsCard({
  assessmentTitle,
  classroomName,
  closeAt,
  notStartedStudents,
  inProgressStudents,
}: MissingSubmissionsCardProps) {
  const [copied, setCopied] = useState(false);

  const totalMissing = notStartedStudents.length + inProgressStudents.length;

  async function handleCopy() {
    const lines: string[] = [
      `📋 แจ้งเตือนรายชื่อนักเรียนค้างส่งงาน`,
      `แบบทดสอบ: ${assessmentTitle}`,
      `ห้องเรียน: ${classroomName}`,
      `กำหนดส่ง: ${formatThaiDueDateBE(closeAt)}`,
      `ค้างส่งทั้งหมด: ${totalMissing} คน`,
    ];

    if (notStartedStudents.length > 0) {
      lines.push("", `ยังไม่เริ่มทำ (${notStartedStudents.length} คน):`);
      lines.push(...notStartedStudents.map(formatStudentLine));
    }

    if (inProgressStudents.length > 0) {
      lines.push("", `กำลังทำค้างไว้ ยังไม่กดส่ง (${inProgressStudents.length} คน):`);
      lines.push(...inProgressStudents.map(formatStudentLine));
    }

    lines.push("", "กรุณาเข้าระบบและกดส่งคำตอบให้เรียบร้อยนะครับ");

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback for non-HTTPS contexts
      const textarea = document.createElement("textarea");
      textarea.value = lines.join("\n");
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <Card className="border-amber-200/90 bg-card">
      <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserX className="h-4 w-4 text-amber-600" />
            <span>สรุปรายชื่อนักเรียนค้างส่ง ({totalMissing} คน)</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            กำหนดส่ง: {formatThaiDueDateBE(closeAt)}
          </p>
        </div>

        {totalMissing > 0 ? (
          <Button
            type="button"
            variant={copied ? "secondary" : "outline"}
            size="sm"
            onClick={() => void handleCopy()}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                คัดลอกรายชื่อแล้ว
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                คัดลอกรายชื่อค้างส่ง
              </>
            )}
          </Button>
        ) : null}
      </CardHeader>

      <CardContent>
        {totalMissing === 0 ? (
          <p className="text-sm font-medium text-emerald-700">
            นักเรียนทุกคนในห้องส่งงานครบเรียบร้อยแล้ว
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 rounded-lg border bg-secondary/40 p-3">
              <p className="flex items-center justify-between text-xs font-semibold text-foreground">
                <span>ยังไม่เริ่มทำ</span>
                <Badge variant="outline" className="tabular-nums">
                  {notStartedStudents.length} คน
                </Badge>
              </p>
              {notStartedStudents.length === 0 ? (
                <p className="text-xs text-muted-foreground">ไม่มี</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {notStartedStudents.map((s) => (
                    <Badge
                      key={s.studentId}
                      variant="outline"
                      className="bg-card text-xs font-normal"
                    >
                      {s.seatNo !== null ? `${s.seatNo}. ` : ""}
                      {s.fullName}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-lg border border-amber-200/80 bg-amber-50/50 p-3">
              <p className="flex items-center justify-between text-xs font-semibold text-amber-900">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  กำลังทำค้างไว้ (ยังไม่กดส่ง)
                </span>
                <Badge
                  variant="outline"
                  className="border-amber-300 bg-white text-amber-800 tabular-nums"
                >
                  {inProgressStudents.length} คน
                </Badge>
              </p>
              {inProgressStudents.length === 0 ? (
                <p className="text-xs text-muted-foreground">ไม่มี</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {inProgressStudents.map((s) => (
                    <Badge
                      key={s.studentId}
                      variant="outline"
                      className="border-amber-300 bg-white text-xs font-normal text-amber-950"
                    >
                      {s.seatNo !== null ? `${s.seatNo}. ` : ""}
                      {s.fullName}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
