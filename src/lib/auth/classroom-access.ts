import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface TeacherProfileAuth {
  id: string;
  school_id: string;
  role: "teacher" | "admin";
}

export function canManageClassroomRecord(
  profile: TeacherProfileAuth,
  classroom: { school_id: string; teacher_id: string }
): boolean {
  if (classroom.school_id !== profile.school_id) return false;
  if (profile.role === "admin") return true;
  return classroom.teacher_id === profile.id;
}

export async function getTeacherOrAdminAuth() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" as const,
      status: 401 as const,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    return {
      error: "ไม่พบข้อมูลโปรไฟล์ผู้ใช้งาน" as const,
      status: 403 as const,
    };
  }

  if (profile.role !== "teacher" && profile.role !== "admin") {
    return {
      error: "เฉพาะครูหรือผู้ดูแลระบบเท่านั้นที่มีสิทธิ์ดำเนินการนี้" as const,
      status: 403 as const,
    };
  }

  return {
    supabase,
    profile: {
      id: profile.id,
      school_id: profile.school_id,
      role: profile.role,
    } as TeacherProfileAuth,
  };
}

export async function assertCanManageClassroom(classroomId: string) {
  const auth = await getTeacherOrAdminAuth();
  if ("error" in auth) {
    return { error: auth.error, status: auth.status };
  }

  const { data: classroom } = await auth.supabase
    .from("classrooms")
    .select("id, name, school_id, teacher_id")
    .eq("id", classroomId)
    .maybeSingle();

  if (!classroom || !canManageClassroomRecord(auth.profile, classroom)) {
    return {
      error:
        "ไม่พบห้องเรียน หรือคุณไม่มีสิทธิ์จัดการห้องเรียนของครูท่านอื่น" as const,
      status: 403 as const,
    };
  }

  return {
    supabase: auth.supabase,
    profile: auth.profile,
    classroom,
  };
}

export async function assertCanManageAssessment(assessmentId: string) {
  const auth = await getTeacherOrAdminAuth();
  if ("error" in auth) {
    return { error: auth.error, status: auth.status };
  }

  const { data: assessment } = await auth.supabase
    .from("assessments")
    .select(
      "id, title, classroom_id, results_released, classrooms!inner(id, name, school_id, teacher_id)"
    )
    .eq("id", assessmentId)
    .maybeSingle();

  const classroom = assessment?.classrooms as unknown as
    | { id: string; name: string; school_id: string; teacher_id: string }
    | undefined;

  if (
    !assessment ||
    !classroom ||
    !canManageClassroomRecord(auth.profile, classroom)
  ) {
    return {
      error:
        "ไม่พบชุดแบบทดสอบ หรือคุณไม่มีสิทธิ์เข้าถึงห้องเรียนของครูท่านอื่น" as const,
      status: 403 as const,
    };
  }

  return {
    supabase: auth.supabase,
    profile: auth.profile,
    assessment,
    classroom,
  };
}
