import Link from "next/link";
import { ArrowRight, Calendar, School, Users } from "lucide-react";
import { CopyJoinCodeButton } from "@/components/teacher/copy-join-code-button";
import { CreateClassroomDialog } from "@/components/teacher/create-classroom-dialog";
import { DeleteClassroomButton } from "@/components/teacher/delete-classroom-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

interface ClassroomWithCount {
  id: string;
  name: string;
  academic_year: number;
  semester: number;
  join_code: string;
  is_archived: boolean;
  created_at: string;
  teacher_id: string;
  studentCount: number;
  assessmentCount: number;
}

export default async function TeacherDashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user?.id ?? "")
    .maybeSingle();

  let classroomQuery = supabase
    .from("classrooms")
    .select("id, name, academic_year, semester, join_code, is_archived, created_at, teacher_id")
    .eq("is_archived", false)
    .order("created_at", { ascending: false });

  if (profile?.role === "admin") {
    classroomQuery = classroomQuery.eq("school_id", profile.school_id);
  } else {
    classroomQuery = classroomQuery.eq("teacher_id", user?.id ?? "");
  }

  const { data: classrooms } = await classroomQuery;

  const classroomIds = (classrooms ?? []).map((item) => item.id);
  const studentCountsMap = new Map<string, number>();
  const assessmentCountsMap = new Map<string, number>();

  if (classroomIds.length > 0) {
    const [{ data: enrollments }, { data: assessments }] = await Promise.all([
      supabase
        .from("classroom_enrollments")
        .select("classroom_id")
        .in("classroom_id", classroomIds)
        .eq("status", "active"),
      supabase
        .from("assessments")
        .select("classroom_id")
        .in("classroom_id", classroomIds),
    ]);

    for (const row of enrollments ?? []) {
      studentCountsMap.set(
        row.classroom_id,
        (studentCountsMap.get(row.classroom_id) ?? 0) + 1
      );
    }

    for (const row of assessments ?? []) {
      assessmentCountsMap.set(
        row.classroom_id,
        (assessmentCountsMap.get(row.classroom_id) ?? 0) + 1
      );
    }
  }

  const classroomsWithCount: ClassroomWithCount[] = (classrooms ?? []).map(
    (classroom) => ({
      ...classroom,
      studentCount: studentCountsMap.get(classroom.id) ?? 0,
      assessmentCount: assessmentCountsMap.get(classroom.id) ?? 0,
    })
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            ห้องเรียนของฉัน
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            สร้างห้องเรียนและแชร์รหัส 6 หลักให้นักเรียนเข้าร่วม
          </p>
        </div>
        <CreateClassroomDialog />
      </div>

      {classroomsWithCount.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="flex flex-col items-center gap-3 pt-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <School className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900">
                ยังไม่มีห้องเรียนในระบบ
              </h2>
              <p className="text-sm text-muted-foreground">
                กดปุ่ม &ldquo;สร้างห้องเรียนใหม่&rdquo; เพื่อเริ่มต้นสร้างห้องเรียน ม.6 ห้องแรกของคุณ
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {classroomsWithCount.map((classroom) => (
            <Card
              key={classroom.id}
              className="flex flex-col justify-between transition-[border-color,box-shadow] duration-150 hover:border-primary/40 hover:shadow-sm"
            >
              <CardHeader className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg leading-snug">
                    {classroom.name}
                  </CardTitle>
                  <div className="flex items-center gap-1">
                    <Badge variant="outline" className="shrink-0">
                      ภาคเรียนที่ {classroom.semester}/{classroom.academic_year}
                    </Badge>
                    {(profile?.role === "admin" ||
                      classroom.teacher_id === user?.id) && (
                      <DeleteClassroomButton
                        classroomId={classroom.id}
                        classroomName={classroom.name}
                        studentCount={classroom.studentCount}
                        assessmentCount={classroom.assessmentCount}
                      />
                    )}
                  </div>
                </div>
                <CardDescription className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>ปีการศึกษา {classroom.academic_year}</span>
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border border-border/80 bg-secondary/55 px-3 py-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    รหัสเข้าร่วม
                  </span>
                  <CopyJoinCodeButton joinCode={classroom.join_code} />
                </div>

                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  <span>นักเรียนที่เข้าร่วม: {classroom.studentCount} คน</span>
                </div>
              </CardContent>

              <CardFooter>
                <Link
                  href={`/teacher/classrooms/${classroom.id}`}
                  className="w-full"
                >
                  <Button variant="secondary" className="w-full justify-between">
                    <span>ดูรายชื่อนักเรียน</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
