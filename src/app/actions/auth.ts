"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, registerSchema } from "@/lib/validations/auth";
import type { UserRole } from "@/types/database";

export interface AuthActionState {
  error?: string;
}

const DEFAULT_SCHOOL_CODE = "DEFAULT_SCHOOL";
const DEFAULT_SCHOOL_NAME = "โรงเรียนมัธยมศึกษาตอนปลาย (ค่าเริ่มต้น)";

function getRedirectPathByRole(role: UserRole): string {
  return role === "teacher" || role === "admin"
    ? "/teacher/dashboard"
    : "/student/dashboard";
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
  };

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลเข้าสู่ระบบไม่ถูกต้อง",
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email.toLowerCase(),
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    return {
      error: "ไม่พบข้อมูลโปรไฟล์ผู้ใช้งานในระบบ กรุณาติดต่อผู้ดูแลระบบ",
    };
  }

  redirect(getRedirectPathByRole(profile.role));
}

export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const raw = {
    role: formData.get("role"),
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    studentNo: formData.get("studentNo") ?? undefined,
    gradeLevel: formData.get("gradeLevel") ?? undefined,
    roomNo: formData.get("roomNo") ?? undefined,
    classroomSeatNo: formData.get("classroomSeatNo") ?? undefined,
  };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลลงทะเบียนไม่ถูกต้อง",
    };
  }

  const {
    role,
    fullName,
    email,
    password,
    studentNo,
    gradeLevel,
    roomNo,
    classroomSeatNo,
  } = parsed.data;
  const admin = createAdminClient();

  // 1. ค้นหาหรือสร้างโรงเรียนเริ่มต้นหากยังไม่มีในตาราง schools
  let schoolId: string | null = null;
  const { data: existingSchool, error: schoolLookupError } = await admin
    .from("schools")
    .select("id")
    .eq("code", DEFAULT_SCHOOL_CODE)
    .maybeSingle();

  if (schoolLookupError) {
    return {
      error: "ไม่สามารถเชื่อมต่อข้อมูลโรงเรียนได้ กรุณาลองใหม่อีกครั้ง",
    };
  }

  if (existingSchool) {
    schoolId = existingSchool.id;
  } else {
    const { data: createdSchool, error: createSchoolError } = await admin
      .from("schools")
      .upsert(
        {
          name: DEFAULT_SCHOOL_NAME,
          code: DEFAULT_SCHOOL_CODE,
          plan_tier: "pilot",
        },
        { onConflict: "code" }
      )
      .select("id")
      .single();

    if (createSchoolError || !createdSchool) {
      return {
        error: "ไม่สามารถสร้างข้อมูลโรงเรียนเริ่มต้นได้ กรุณาลองใหม่อีกครั้ง",
      };
    }
    schoolId = createdSchool.id;
  }

  // 2. สร้างบัญชีผู้ใช้ใน Supabase Auth ผ่าน Service Role
  const { data: authData, error: createUserError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
      role,
    },
  });

  if (createUserError || !authData.user) {
    const msg = createUserError?.message?.toLowerCase() ?? "";
    if (msg.includes("already") || msg.includes("registered") || msg.includes("exists")) {
      return {
        error: "อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่นหรือเข้าสู่ระบบ",
      };
    }
    return {
      error: "ไม่สามารถสร้างบัญชีผู้ใช้ได้ กรุณาลองใหม่อีกครั้ง",
    };
  }

  const userId = authData.user.id;

  // 3. สร้างแถวข้อมูลในตาราง public.profiles
  const { error: insertProfileError } = await admin.from("profiles").insert({
    id: userId,
    school_id: schoolId,
    role,
    email,
    full_name: fullName,
    student_no: role === "student" ? studentNo : null,
    grade_level: role === "student" ? gradeLevel : null,
    room_no: role === "student" ? roomNo : null,
    classroom_seat_no: role === "student" ? classroomSeatNo : null,
  });

  if (insertProfileError) {
    await admin.auth.admin.deleteUser(userId);
    return {
      error: "ไม่สามารถบันทึกข้อมูลโปรไฟล์ได้ กรุณาลองใหม่อีกครั้ง",
    };
  }

  // 4. เข้าสู่ระบบทันทีเพื่อตั้ง Session Cookie
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    redirect("/login?registered=1");
  }

  redirect(getRedirectPathByRole(role));
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
