import { BookOpen, Calendar, CheckCircle2 } from "lucide-react";
import { JoinClassroomForm } from "@/components/student/join-classroom-form";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { formatThaiDate } from "@/lib/utils";

interface EnrolledClassroomItem {
  id: string;
  name: string;
  academicYear: number;
  semester: number;
  enrolledAt: string;
}

export default async function StudentDashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: enrollments } = await supabase
    .from("classroom_enrollments")
    .select("classroom_id, enrolled_at")
    .eq("student_id", user?.id ?? "")
    .eq("status", "active")
    .order("enrolled_at", { ascending: false });

  const classroomIds = (enrollments ?? []).map((item) => item.classroom_id);
  const enrolledClassrooms: EnrolledClassroomItem[] = [];

  if (classroomIds.length > 0) {
    const { data: classrooms } = await supabase
      .from("classrooms")
      .select("id, name, academic_year, semester, is_archived")
      .in("id", classroomIds)
      .eq("is_archived", false);

    const classroomMap = new Map(
      (classrooms ?? []).map((classroom) => [classroom.id, classroom])
    );

    for (const enrollment of enrollments ?? []) {
      const classroom = classroomMap.get(enrollment.classroom_id);
      if (classroom) {
        enrolledClassrooms.push({
          id: classroom.id,
          name: classroom.name,
          academicYear: classroom.academic_year,
          semester: classroom.semester,
          enrolledAt: enrollment.enrolled_at,
        });
      }
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          แดชบอร์ดนักเรียน
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          เข้าร่วมห้องเรียนและติดตามรายวิชาคณิตศาสตร์ ม.6 ของคุณ
        </p>
      </div>

      <JoinClassroomForm />

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            ห้องเรียนที่เข้าร่วมแล้ว ({enrolledClassrooms.length})
          </h2>
        </div>

        {enrolledClassrooms.length === 0 ? (
          <Card className="border-dashed py-10 text-center">
            <CardContent className="flex flex-col items-center gap-3 pt-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <BookOpen className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-base font-semibold text-slate-900">
                  คุณยังไม่ได้เข้าร่วมห้องเรียนใด
                </p>
                <p className="text-sm text-muted-foreground">
                  กรอกรหัสห้องเรียน 6 หลักที่ได้รับจากครูผู้สอนในช่องด้านบนเพื่อเริ่มต้น
                </p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {enrolledClassrooms.map((classroom) => (
              <Card
                key={classroom.id}
                className="transition-[border-color,box-shadow] duration-150 hover:border-primary/35 hover:shadow-sm"
              >
                <CardHeader className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-lg leading-snug">
                      {classroom.name}
                    </CardTitle>
                    <Badge variant="success" className="shrink-0 gap-1">
                      <CheckCircle2 className="h-3 w-3" />
                      <span>เข้าร่วมแล้ว</span>
                    </Badge>
                  </div>
                  <CardDescription className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>
                      ภาคเรียนที่ {classroom.semester}/{classroom.academicYear}
                    </span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground">
                    วันที่เข้าร่วม: {formatThaiDate(classroom.enrolledAt)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
