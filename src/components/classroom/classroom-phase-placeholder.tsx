import { Calculator, ClipboardList, FileBarChart2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface ClassroomPhasePlaceholderProps {
  tab: "assignments" | "gradebook" | "reports";
  role: "teacher" | "student";
}

const GRADE_STRUCTURE = [
  { key: "pre_midterm", label: "เก็บก่อนกลางภาค", score: 30 },
  { key: "midterm", label: "สอบกลางภาค", score: 20 },
  { key: "pre_final", label: "เก็บหลังกลางภาค", score: 20 },
  { key: "final", label: "สอบปลายภาค", score: 30 },
];

export function ClassroomPhasePlaceholder({
  tab,
  role,
}: ClassroomPhasePlaceholderProps) {
  if (tab === "assignments") {
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ClipboardList className="h-5 w-5 text-primary" />
              งานและการส่งงานในห้องเรียน
            </CardTitle>
            <Badge variant="secondary" className="gap-1">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              พร้อมพัฒนาต่อในเฟส 2
            </Badge>
          </div>
          <CardDescription>
            {role === "teacher"
              ? "โครงสร้างฐานข้อมูลตาราง classroom_assignments และ classroom_assignment_submissions พร้อมใช้งานแล้ว"
              : "ติดตามรายการการบ้าน ส่งงานออนไลน์ และดูผลคะแนนพร้อมข้อเสนอแนะจากครูผู้สอน"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-xl border border-dashed border-border bg-secondary/35 p-6 text-sm leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">
              ความสามารถที่จะเปิดใช้งานในเฟส 2:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>มอบหมายงานทั้งแบบส่งไฟล์ออนไลน์ ลิงก์/ข้อความ หรือตรวจงานกระดาษในห้องเรียน</li>
              <li>ผูกชิ้นงานเข้ากับช่องคะแนนในสมุดคะแนนอัตโนมัติ พร้อมติดตามสถานะส่งช้าและส่งงานซ่อม</li>
              <li>นักเรียนสามารถแนบไฟล์/ลิงก์ส่งงานและดูสถานะการตรวจได้จากหน้านี้โดยตรง</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (tab === "gradebook") {
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Calculator className="h-5 w-5 text-primary" />
              สมุดคะแนนและตัดเกรด (โครงสร้าง 30-20-20-30)
            </CardTitle>
            <Badge variant="secondary" className="gap-1">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              พร้อมพัฒนาต่อในเฟส 3
            </Badge>
          </div>
          <CardDescription>
            โครงสร้างฐานข้อมูลตาราง classroom_grade_configs, classroom_grade_items, classroom_student_scores และสถานะพิเศษ (ร / มส) พร้อมใช้งานแล้ว
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {GRADE_STRUCTURE.map((cat) => (
              <div
                key={cat.key}
                className="rounded-xl border border-border bg-secondary/40 p-4"
              >
                <p className="text-xs font-medium text-muted-foreground">
                  หมวดคะแนน
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {cat.label}
                </p>
                <p className="mt-2 text-2xl font-bold tabular-nums text-primary">
                  {cat.score}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    คะแนน
                  </span>
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-dashed border-border bg-secondary/35 p-5 text-sm leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">
              เกณฑ์ตัดเกรดมาตรฐาน (ปรับแก้ได้ในเฟส 3):
            </p>
            <p className="mt-1.5">
              เกรด 4 (≥ 80) • เกรด 3.5 (≥ 75) • เกรด 3 (≥ 70) • เกรด 2.5 (≥ 65) • เกรด 2 (≥ 60) • เกรด 1.5 (≥ 55) • เกรด 1 (≥ 50) • เกรด 0 (&lt; 50) พร้อมเชื่อมคะแนนจากแบบทดสอบออนไลน์และสถานะ ร / มส
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileBarChart2 className="h-5 w-5 text-primary" />
            รายงานและส่งออกข้อมูลห้องเรียน
          </CardTitle>
          <Badge variant="secondary" className="gap-1">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            พร้อมพัฒนาต่อในเฟส 4
          </Badge>
        </div>
        <CardDescription>
          สรุปรายงานเวลาเรียน คะแนนเก็บ และไฟล์ส่งออกสำหรับงานวัดผลและ ปพ.5
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="rounded-xl border border-dashed border-border bg-secondary/35 p-6 text-sm leading-relaxed text-muted-foreground">
          <p className="font-semibold text-foreground">
            ความสามารถที่จะเปิดใช้งานในเฟส 4:
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>ส่งออกตารางเวลาเรียนและสมุดคะแนน 30-20-20-30 เป็นไฟล์ Excel (.xlsx) ภาษาไทยพร้อมใช้งาน</li>
            <li>ใบรายงานผลการเรียนรายบุคคลรวมเวลาเรียน งานค้างส่ง และผลการประเมิน</li>
            <li>รายชื่อนักเรียนกลุ่มเสี่ยง มส. / ร เพื่อติดตามช่วยเหลือได้ทันเวลา</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
