import Link from "next/link";
import {
  AlertTriangle,
  Award,
  BarChart3,
  Download,
  FileSpreadsheet,
  Printer,
  Users,
} from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getGradeBadgeClass } from "@/lib/classroom/gradebook";
import type { ClassroomReportModel } from "@/lib/classroom/reports";
import { cn } from "@/lib/utils";

interface TeacherReportsPanelProps {
  classroomId: string;
  report: ClassroomReportModel;
}

export function TeacherReportsPanel({
  classroomId,
  report,
}: TeacherReportsPanelProps) {
  return (
    <div className="space-y-6">
      {/* Export & Print Action Card */}
      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              ส่งออกรายงานและพิมพ์ ปพ.5
            </CardTitle>
            <CardDescription className="mt-1">
              ดาวน์โหลดไฟล์ Excel (.xlsx) ครบ 3 ชีต (ตารางคะแนนและเกรด, บันทึกเวลาเรียน, สรุปผลการเรียน) หรือเปิดหน้าพิมพ์/บันทึก PDF สไตล์ ปพ.5
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={`/api/teacher/classrooms/${classroomId}/export-xlsx`}
              download
            >
              <Button type="button" size="sm" className="min-h-[42px]">
                <Download className="h-4 w-4" />
                ดาวน์โหลด Excel (.xlsx)
              </Button>
            </a>

            <Link href={`/teacher/classrooms/${classroomId}/report-print`}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[42px]"
              >
                <Printer className="h-4 w-4 text-primary" />
                เปิดหน้าพิมพ์ / บันทึก PDF สไตล์ ปพ.5
              </Button>
            </Link>
          </div>
        </CardHeader>
      </Card>

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                นักเรียนทั้งหมด
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                {report.stats.totalStudents}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  คน
                </span>
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
              <Users className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                คะแนนเฉลี่ย (Mean / SD)
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-primary">
                {report.stats.meanScore}
              </p>
              <p className="text-xs text-muted-foreground">
                SD = {report.stats.sdScore}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
              <BarChart3 className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                ได้เกรด 3 – 4
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
                {report.stats.grade3To4Count}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  คน
                </span>
              </p>
              <p className="text-xs text-muted-foreground">
                {report.stats.totalStudents > 0
                  ? `${Math.round(
                      (report.stats.grade3To4Count /
                        report.stats.totalStudents) *
                        100
                    )}% ของทั้งห้อง`
                  : "-"}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Award className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                ติด 0 / ร / มส. &amp; กลุ่มเสี่ยง
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-rose-600">
                {report.atRiskRows.length}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  คน
                </span>
              </p>
              <p className="text-xs text-muted-foreground">
                ช่องคะแนนซ่อม {report.stats.remedialEntriesCount} รายการ
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Grade Distribution Table */}
      <Card className="min-w-0 overflow-x-auto">
        <CardHeader>
          <CardTitle className="text-lg">
            ตารางแจกแจงระดับผลการเรียน (เกรด 0–4, ร, มส.)
          </CardTitle>
          <CardDescription>
            สรุปจำนวนและร้อยละของผู้เรียนแยกตามระดับผลการเรียนในห้อง {report.classroomName}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-28">ระดับผลการเรียน</TableHead>
                  <TableHead className="w-28 text-right">จำนวน (คน)</TableHead>
                  <TableHead className="w-28 text-right">ร้อยละ (%)</TableHead>
                  <TableHead className="min-w-[200px]">สัดส่วน</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.gradeDistribution.map((d) => (
                  <TableRow key={d.grade}>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn(
                          "font-bold tabular-nums",
                          getGradeBadgeClass(d.grade)
                        )}
                      >
                        {d.grade}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {d.count}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {d.percent}%
                    </TableCell>
                    <TableCell>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${Math.min(100, d.percent)}%` }}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* At-Risk / Follow-Up Students Table */}
      <Card className="min-w-0 overflow-x-auto">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <AlertTriangle className="h-5 w-5 text-rose-600" />
            รายชื่อผู้เรียนกลุ่มเสี่ยง / ต้องติดตาม ({report.atRiskRows.length} คน)
          </CardTitle>
          <CardDescription>
            นักเรียนที่มีเวลาเรียนต่ำกว่าเกณฑ์, ติด ร/มส/0 หรือมีงานส่งแก้/ซ่อมค้างอยู่
          </CardDescription>
        </CardHeader>
        <CardContent>
          {report.atRiskRows.length === 0 ? (
            <div className="rounded-xl border border-dashed py-8 text-center text-sm text-muted-foreground">
              ไม่พบผู้เรียนกลุ่มเสี่ยงในห้องเรียนนี้
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">เลขที่</TableHead>
                    <TableHead className="min-w-[160px]">ชื่อ-นามสกุล</TableHead>
                    <TableHead className="w-24 text-right">เวลาเรียน</TableHead>
                    <TableHead className="w-24 text-right">คะแนนรวม</TableHead>
                    <TableHead className="w-20 text-center">เกรด</TableHead>
                    <TableHead className="min-w-[220px]">
                      ประเด็นที่ต้องติดตาม
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.atRiskRows.map((r) => (
                    <TableRow key={r.student.studentId}>
                      <TableCell className="font-medium tabular-nums">
                        {r.student.seatNo ?? "-"}
                      </TableCell>
                      <TableCell className="font-medium">
                        {r.student.fullName}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.attendance.attendancePercent !== null
                          ? `${r.attendance.attendancePercent}%`
                          : "-"}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {r.grade.totalScore}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={cn(
                            "font-bold tabular-nums",
                            getGradeBadgeClass(r.grade.finalGrade)
                          )}
                        >
                          {r.grade.finalGrade}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {r.riskReasons.map((reason, idx) => (
                            <Badge
                              key={idx}
                              variant="outline"
                              className="border-rose-200 bg-rose-50 text-xs text-rose-800"
                            >
                              {reason}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
