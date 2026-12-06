import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Users } from "lucide-react";
import { CopyJoinCodeButton } from "@/components/teacher/copy-join-code-button";
import { RemoveStudentButton } from "@/components/teacher/remove-student-button";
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
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";
import { formatThaiDate } from "@/lib/utils";

interface ClassroomDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

interface EnrolledStudentItem {
  studentId: string;
  fullName: string;
  email: string;
  studentNo: string | null;
  gradeLevel: string | null;
  roomNo: string | null;
  seatNo: number | null;
  enrolledAt: string;
}

function formatGradeRoom(gradeLevel: string | null, roomNo: string | null): string {
  if (gradeLevel && roomNo) {
    return `${gradeLevel}/${roomNo}`;
  }
  if (gradeLevel) {
    return gradeLevel;
  }
  if (roomNo) {
    return `ห้อง ${roomNo}`;
  }
  return "-";
}

export default async function TeacherClassroomDetailPage({
  params,
}: ClassroomDetailPageProps) {
  const { id } = await params;
  const access = await assertCanManageClassroom(id);
  if ("error" in access) {
    notFound();
  }
  const supabase = access.supabase;

  const { data: classroom } = await supabase
    .from("classrooms")
    .select("id, name, academic_year, semester, join_code, is_archived")
    .eq("id", id)
    .maybeSingle();

  if (!classroom) {
    notFound();
  }

  const { data: enrollments } = await supabase
    .from("classroom_enrollments")
    .select("student_id, seat_no, enrolled_at")
    .eq("classroom_id", classroom.id)
    .eq("status", "active")
    .order("seat_no", { ascending: true, nullsFirst: false });

  const studentIds = (enrollments ?? []).map((item) => item.student_id);
  const profileMap = new Map<
    string,
    {
      full_name: string;
      email: string;
      student_no: string | null;
      grade_level: string | null;
      room_no: string | null;
      classroom_seat_no: number | null;
    }
  >();

  if (studentIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email, student_no, grade_level, room_no, classroom_seat_no")
      .in("id", studentIds);

    for (const profile of profiles ?? []) {
      profileMap.set(profile.id, profile);
    }
  }

  const students: EnrolledStudentItem[] = (enrollments ?? [])
    .map((enrollment) => {
      const profile = profileMap.get(enrollment.student_id);
      return {
        studentId: enrollment.student_id,
        fullName: profile?.full_name ?? "ไม่ระบุชื่อ",
        email: profile?.email ?? "-",
        studentNo: profile?.student_no ?? null,
        gradeLevel: profile?.grade_level ?? null,
        roomNo: profile?.room_no ?? null,
        seatNo: enrollment.seat_no ?? profile?.classroom_seat_no ?? null,
        enrolledAt: enrollment.enrolled_at,
      };
    })
    .sort((a, b) => {
      if (a.seatNo !== null && b.seatNo !== null) {
        return a.seatNo - b.seatNo;
      }
      if (a.seatNo !== null) return -1;
      if (b.seatNo !== null) return 1;
      return a.fullName.localeCompare(b.fullName, "th");
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link href="/teacher/dashboard">
            <Button variant="ghost" size="sm" className="-ml-2 mb-1 text-muted-foreground">
              <ArrowLeft className="h-4 w-4" />
              <span>กลับหน้ารายการห้องเรียน</span>
            </Button>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {classroom.name}
            </h1>
            <Badge variant="outline">
              ภาคเรียนที่ {classroom.semester}/{classroom.academic_year}
            </Badge>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border bg-white px-4 py-2.5 shadow-xs">
          <span className="text-sm text-muted-foreground">รหัสเข้าห้องเรียน:</span>
          <CopyJoinCodeButton joinCode={classroom.join_code} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Users className="h-5 w-5 text-primary" />
            รายชื่อนักเรียนในห้อง ({students.length} คน)
          </CardTitle>
          <CardDescription>
            รายชื่อนักเรียนที่กรอกรหัสเข้าร่วมห้องเรียนนี้แล้ว
          </CardDescription>
        </CardHeader>

        <CardContent>
          {students.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              ยังไม่มีนักเรียนเข้าร่วมห้องเรียนนี้ — แชร์รหัส{" "}
              <span className="font-mono font-semibold text-foreground">
                {classroom.join_code}
              </span>{" "}
              ให้นักเรียนกรอกในหน้าแดชบอร์ดของนักเรียน
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">เลขที่</TableHead>
                  <TableHead className="w-36">รหัสนักเรียน</TableHead>
                  <TableHead>ชื่อ-นามสกุล</TableHead>
                  <TableHead className="w-28">ชั้น/ห้อง</TableHead>
                  <TableHead>อีเมล</TableHead>
                  <TableHead className="w-36">วันที่เข้าร่วม</TableHead>
                  <TableHead className="text-right">จัดการ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.studentId}>
                    <TableCell className="font-medium">
                      {student.seatNo ?? "-"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {student.studentNo ?? "-"}
                    </TableCell>
                    <TableCell className="font-medium">{student.fullName}</TableCell>
                    <TableCell>
                      {formatGradeRoom(student.gradeLevel, student.roomNo)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {student.email}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatThaiDate(student.enrolledAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <RemoveStudentButton
                        classroomId={classroom.id}
                        studentId={student.studentId}
                        studentName={student.fullName}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
