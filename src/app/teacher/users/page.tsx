import { redirect } from "next/navigation";
import {
  UserManagementClient,
  type ManagedUserItem,
} from "@/components/teacher/user-management-client";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TeacherUsersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !callerProfile ||
    (callerProfile.role !== "teacher" && callerProfile.role !== "admin")
  ) {
    redirect("/student/dashboard");
  }

  let query = supabase
    .from("profiles")
    .select(
      "id, full_name, email, role, student_no, grade_level, room_no, classroom_seat_no, created_at"
    )
    .eq("school_id", callerProfile.school_id)
    .order("role", { ascending: true })
    .order("full_name", { ascending: true });

  if (callerProfile.role === "teacher") {
    query = query.eq("role", "student");
  } else {
    query = query.in("role", ["teacher", "student"]);
  }

  const { data: profiles } = await query;

  const users: ManagedUserItem[] = (profiles ?? []).map((p) => ({
    id: p.id,
    fullName: p.full_name,
    email: p.email,
    role: p.role,
    studentNo: p.student_no,
    gradeLevel: p.grade_level,
    roomNo: p.room_no,
    classroomSeatNo: p.classroom_seat_no,
    createdAt: p.created_at,
  }));

  return (
    <UserManagementClient
      callerRole={callerProfile.role}
      callerId={callerProfile.id}
      users={users}
    />
  );
}
