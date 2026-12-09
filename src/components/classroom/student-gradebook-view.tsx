import {
  AlertTriangle,
  Award,
  Calculator,
  EyeOff,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

interface StudentGradebookViewProps {
  studentId: string;
  config: ClassroomGradeConfigModel;
  items: GradeItemModel[];
  scores: StudentScoreModel[];
  override: StudentGradeOverrideModel | null;
  attendancePercent: number | null;
}

const CATEGORY_ORDER: GradeCategoryKey[] = [
  "pre_midterm",
  "midterm",
  "pre_final",
  "final",
  "extra",
];

export function StudentGradebookView({
  studentId,
  config,
  items,
  scores,
  override,
  attendancePercent,
}: StudentGradebookViewProps) {
  if (!config.showScoresToStudents) {
    return (
      <Card className="border-dashed py-12 text-center">
        <CardContent className="flex flex-col items-center gap-3 pt-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
            <EyeOff className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              ครูผู้สอนยังไม่เปิดแสดงผลคะแนนในห้องเรียนนี้
            </p>
            <p className="text-sm text-muted-foreground">
              เมื่อครูเปิดการแสดงผลในสมุดคะแนน คะแนนรายช่องและเกรดของคุณจะปรากฏที่นี่
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <Card className="border-dashed py-12 text-center">
        <CardContent className="flex flex-col items-center gap-3 pt-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
            <Calculator className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              ยังไม่มีช่องคะแนนในสมุดคะแนน
            </p>
            <p className="text-sm text-muted-foreground">
              เมื่อครูผู้สอนตั้งค่าโครงสร้างคะแนนและบันทึกคะแนนแล้ว ข้อมูลจะแสดงที่นี่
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
    attendancePercent,
  });

  return (
    <div className="space-y-6">
      {computed.attendanceRiskMs ? (
        <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          <div>
            <p className="font-semibold">
              แจ้งเตือนเวลาเรียนต่ำกว่าเกณฑ์ ({computed.attendancePercent}% &lt;{" "}
              {config.minAttendancePercent}%)
            </p>
            <p className="mt-0.5 text-rose-700">
              กรุณาตรวจสอบเวลาเรียนกับครูประจำวิชาเพื่อป้องกันสถานะ มส.
            </p>
          </div>
        </div>
      ) : null}

      {/* Top Personal Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                คะแนนรวมปัจจุบัน
              </p>
              <p className="mt-1 text-3xl font-bold tabular-nums text-primary">
                {computed.totalScore}{" "}
                <span className="text-sm font-normal text-muted-foreground">
                  / {computed.maxPossibleScore}
                </span>
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
              <Calculator className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between pt-6">
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                ผลการเรียน / เกรดคาดการณ์
              </p>
              <div className="mt-2">
                <Badge
                  variant="outline"
                  className={cn(
                    "px-3 py-1 text-lg font-bold tabular-nums",
                    getGradeBadgeClass(computed.finalGrade)
                  )}
                >
                  {computed.finalGrade === "ร" || computed.finalGrade === "มส"
                    ? `ติด ${computed.finalGrade}`
                    : `เกรด ${computed.finalGrade}`}
                </Badge>
              </div>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
              <Award className="h-5 w-5" />
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm font-medium text-muted-foreground">
              เวลาเรียนสะสม
            </p>
            <p
              className={cn(
                "mt-1 text-2xl font-bold tabular-nums",
                computed.attendanceRiskMs ? "text-rose-600" : "text-foreground"
              )}
            >
              {computed.attendancePercent !== null
                ? `${computed.attendancePercent}%`
                : "-"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              เกณฑ์ขั้นต่ำ {config.minAttendancePercent}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Category Breakdown 30-20-20-30 */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {config.categories.map((cat) => {
          const ct = computed.categoryTotals[cat.key];
          return (
            <Card key={cat.key}>
              <CardContent className="pt-5">
                <p className="text-xs font-medium text-muted-foreground">
                  {cat.label}
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-foreground">
                  {ct.earned}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    / {ct.max}
                  </span>
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Itemized Score Table */}
      <Card className="min-w-0 overflow-x-auto">
        <CardHeader>
          <CardTitle className="text-lg">รายละเอียดคะแนนรายช่อง</CardTitle>
          <CardDescription>
            แสดงคะแนนที่ได้ในแต่ละช่องคะแนน พร้อมสถานะการซ่อมและหมายเหตุจากครู
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-40">หมวดคะแนน</TableHead>
                  <TableHead className="min-w-[180px]">รายการ</TableHead>
                  <TableHead className="w-32 text-right">คะแนนที่ได้</TableHead>
                  <TableHead className="min-w-[180px]">
                    สถานะ / หมายเหตุ
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orderedItems.map((item) => {
                  const sc = scoresByItemId.get(item.id);
                  return (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {GRADE_CATEGORY_LABELS[item.categoryKey]}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{item.title}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {sc?.score !== null && sc?.score !== undefined
                          ? `${sc.score} / ${item.maxScore}`
                          : `- / ${item.maxScore}`}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          {sc?.isRemedial ? (
                            <Badge
                              variant="outline"
                              className="gap-1 border-purple-200 bg-purple-50 text-purple-800"
                            >
                              <Wrench className="h-3 w-3" />
                              ซ่อมแล้ว
                            </Badge>
                          ) : null}
                          {sc?.note ? (
                            <span className="text-muted-foreground">
                              {sc.note}
                            </span>
                          ) : !sc?.isRemedial ? (
                            <span className="text-muted-foreground">-</span>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
