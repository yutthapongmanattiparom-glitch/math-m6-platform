"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertCanManageClassroom } from "@/lib/auth/classroom-access";
import { deleteAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, "กรุณากรอกชื่อ–นามสกุล"),
  email: z.string().trim().email("รูปแบบอีเมลไม่ถูกต้อง"),
  password: z.string().min(6, "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร"),
  role: z.enum(["student", "teacher"]),
  studentNo: z.string().trim().max(30).optional().default(""),
  gradeLevel: z.string().trim().max(20).optional().default(""),
  roomNo: z.string().trim().max(20).optional().default(""),
  classroomSeatNo: z.coerce.number().int().positive().nullable().optional(),
});

export type CreateSchoolUserInput = z.infer<typeof createUserSchema>;

const uuidSchema = z.string().uuid();

const adminResetPasswordSchema = z.object({
  targetUserId: z.string().uuid("รหัสผู้ใช้งานไม่ถูกต้อง"),
  newPassword: z
    .string()
    .min(6, "รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร")
    .max(128, "รหัสผ่านใหม่ต้องไม่เกิน 128 ตัวอักษร"),
});

export type AdminResetPasswordInput = z.infer<typeof adminResetPasswordSchema>;

export async function createSchoolUserAction(
  input: CreateSchoolUserInput
): Promise<{ error?: string; success?: string }> {
  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลผู้ใช้งานไม่ถูกต้อง",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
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
    return { error: "เฉพาะครูหรือผู้ดูแลระบบเท่านั้นที่สามารถเพิ่มผู้ใช้ได้" };
  }

  if (callerProfile.role === "teacher" && parsed.data.role !== "student") {
    return { error: "ครูสามารถเพิ่มบัญชีนักเรียนได้เท่านั้น" };
  }

  const admin = createAdminClient();

  const { data: createdAuth, error: authError } =
    await admin.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        role: parsed.data.role,
      },
    });

  if (authError || !createdAuth.user) {
    console.error("[createSchoolUserAction] Auth create error:", authError);
    if (authError?.message?.toLowerCase().includes("already")) {
      return { error: "อีเมลนี้ถูกใช้งานในระบบแล้ว" };
    }
    return { error: "ไม่สามารถสร้างบัญชีผู้ใช้ได้ กรุณาลองใหม่อีกครั้ง" };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: createdAuth.user.id,
    school_id: callerProfile.school_id,
    role: parsed.data.role,
    email: parsed.data.email,
    full_name: parsed.data.fullName,
    student_no:
      parsed.data.role === "student" && parsed.data.studentNo
        ? parsed.data.studentNo
        : null,
    grade_level:
      parsed.data.role === "student" && parsed.data.gradeLevel
        ? parsed.data.gradeLevel
        : null,
    room_no:
      parsed.data.role === "student" && parsed.data.roomNo
        ? parsed.data.roomNo
        : null,
    classroom_seat_no:
      parsed.data.role === "student"
        ? (parsed.data.classroomSeatNo ?? null)
        : null,
  });

  if (profileError) {
    console.error("[createSchoolUserAction] Profile insert error:", profileError);
    await admin.auth.admin.deleteUser(createdAuth.user.id);
    return { error: "ไม่สามารถบันทึกข้อมูลโปรไฟล์ผู้ใช้ได้" };
  }

  await admin.from("audit_logs").insert({
    school_id: callerProfile.school_id,
    actor_id: callerProfile.id,
    action: "CREATE_USER",
    target_table: "profiles",
    target_id: createdAuth.user.id,
    metadata_json: {
      created_role: parsed.data.role,
      email: parsed.data.email,
    },
  });

  revalidatePath("/teacher/users");
  return {
    success: `สร้างบัญชี "${parsed.data.fullName}" เรียบร้อยแล้ว`,
  };
}

export async function deleteSchoolUserAction(
  targetUserId: string
): Promise<{ error?: string; success?: string }> {
  if (!uuidSchema.safeParse(targetUserId).success) {
    return { error: "รหัสผู้ใช้งานไม่ถูกต้อง" };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  if (targetUserId === user.id) {
    return { error: "ไม่สามารถลบบัญชีของตนเองได้" };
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
    return { error: "คุณไม่มีสิทธิ์ลบบัญชีผู้ใช้งาน" };
  }

  const admin = createAdminClient();
  const { data: targetProfile } = await admin
    .from("profiles")
    .select("id, school_id, role, full_name, email")
    .eq("id", targetUserId)
    .maybeSingle();

  if (!targetProfile || targetProfile.school_id !== callerProfile.school_id) {
    return { error: "ไม่พบผู้ใช้งานในโรงเรียนของคุณ" };
  }

  if (targetProfile.role === "admin") {
    return { error: "ไม่อนุญาตให้ลบบัญชีผู้ดูแลระบบ (Admin)" };
  }

  if (callerProfile.role === "teacher" && targetProfile.role !== "student") {
    return { error: "ครูสามารถลบบัญชีนักเรียนได้เท่านั้น" };
  }

  // Clean up foreign keys & Drive files before deleting auth user
  if (targetProfile.role === "student") {
    const { data: studentSubs } = await admin
      .from("submissions")
      .select("id")
      .eq("student_id", targetUserId);

    const subIds = (studentSubs ?? []).map((s) => s.id);
    if (subIds.length > 0) {
      const { data: answers } = await admin
        .from("submission_answers")
        .select("image_keys_json")
        .in("submission_id", subIds);

      for (const ans of answers ?? []) {
        if (!Array.isArray(ans.image_keys_json)) continue;
        for (const key of ans.image_keys_json) {
          if (typeof key === "string" && key.length > 0) {
            try {
              await deleteAnswerImageFromDrive(key);
            } catch (driveErr) {
              console.warn(
                "[deleteSchoolUserAction] Best-effort Drive delete warning:",
                driveErr
              );
            }
          }
        }
      }
    }
  } else if (targetProfile.role === "teacher") {
    // Reassign RESTRICT foreign keys to the deleting admin before deleting teacher
    const { error: classroomTransferError } = await admin
      .from("classrooms")
      .update({ teacher_id: callerProfile.id })
      .eq("teacher_id", targetUserId);

    if (classroomTransferError) {
      console.error(
        "[deleteSchoolUserAction] Failed to transfer classrooms:",
        classroomTransferError
      );
      return { error: "ไม่สามารถโอนสิทธิ์ห้องเรียนของครูก่อนลบบัญชีได้" };
    }

    const { error: assessmentTransferError } = await admin
      .from("assessments")
      .update({ created_by: callerProfile.id })
      .eq("created_by", targetUserId);

    if (assessmentTransferError) {
      console.error(
        "[deleteSchoolUserAction] Failed to transfer assessments:",
        assessmentTransferError
      );
      return { error: "ไม่สามารถโอนสิทธิ์ชุดแบบทดสอบของครูก่อนลบบัญชีได้" };
    }

    await Promise.all([
      admin
        .from("lessons")
        .update({ author_id: null })
        .eq("author_id", targetUserId),
      admin
        .from("questions")
        .update({ author_id: null })
        .eq("author_id", targetUserId),
      admin
        .from("submission_answers")
        .update({ graded_by: null })
        .eq("graded_by", targetUserId),
    ]);
  }

  const { error: deleteAuthError } = await admin.auth.admin.deleteUser(
    targetUserId
  );

  if (deleteAuthError) {
    console.error("[deleteSchoolUserAction] Delete auth user error:", deleteAuthError);
    return { error: "ไม่สามารถลบบัญชีผู้ใช้งานออกจากระบบได้" };
  }

  await admin.from("audit_logs").insert({
    school_id: callerProfile.school_id,
    actor_id: callerProfile.id,
    action: "DELETE_USER",
    target_table: "profiles",
    target_id: targetUserId,
    metadata_json: {
      deleted_role: targetProfile.role,
      deleted_email: targetProfile.email,
      deleted_name: targetProfile.full_name,
    },
  });

  revalidatePath("/teacher/users");
  revalidatePath("/teacher/dashboard");
  return {
    success: `ลบบัญชี "${targetProfile.full_name}" เรียบร้อยแล้ว`,
  };
}

export async function adminResetUserPassword(
  input: AdminResetPasswordInput
): Promise<{ error?: string; success?: string }> {
  const parsed = adminResetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "ข้อมูลการรีเซ็ตรหัสผ่านไม่ถูกต้อง",
    };
  }

  const { targetUserId, newPassword } = parsed.data;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!callerProfile || callerProfile.role !== "admin") {
    return {
      error: "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถรีเซ็ตรหัสผ่านผู้ใช้ได้",
    };
  }

  const admin = createAdminClient();
  const { data: targetProfile } = await admin
    .from("profiles")
    .select("id, school_id, role, full_name, email")
    .eq("id", targetUserId)
    .maybeSingle();

  if (!targetProfile || targetProfile.school_id !== callerProfile.school_id) {
    return { error: "ไม่พบผู้ใช้งานในโรงเรียนของคุณ หรือไม่มีสิทธิ์เข้าถึงบัญชีนี้" };
  }

  if (targetProfile.role === "admin") {
    return { error: "ไม่อนุญาตให้รีเซ็ตรหัสผ่านบัญชีผู้ดูแลระบบ (Admin) ผ่านหน้านี้" };
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(
    targetUserId,
    { password: newPassword }
  );

  if (updateError) {
    console.error("[adminResetUserPassword] Auth update error:", updateError);
    return { error: "ไม่สามารถอัปเดตรหัสผ่านได้ กรุณาลองใหม่อีกครั้ง" };
  }

  // Record audit trail without storing the plaintext password
  await admin.from("audit_logs").insert({
    school_id: callerProfile.school_id,
    actor_id: callerProfile.id,
    action: "ADMIN_RESET_PASSWORD",
    target_table: "profiles",
    target_id: targetUserId,
    metadata_json: {
      target_role: targetProfile.role,
      target_email: targetProfile.email,
      target_name: targetProfile.full_name,
    },
  });

  revalidatePath("/teacher/users");
  return {
    success: `รีเซ็ตรหัสผ่านของ "${targetProfile.full_name}" เรียบร้อยแล้ว`,
  };
}

export async function removeStudentFromClassroomAction(params: {
  classroomId: string;
  studentId: string;
}): Promise<{ error?: string; success?: string }> {
  if (
    !uuidSchema.safeParse(params.classroomId).success ||
    !uuidSchema.safeParse(params.studentId).success
  ) {
    return { error: "ข้อมูลห้องเรียนหรือนักเรียนไม่ถูกต้อง" };
  }

  const access = await assertCanManageClassroom(params.classroomId);
  if ("error" in access) {
    return { error: access.error };
  }

  const { error } = await access.supabase
    .from("classroom_enrollments")
    .update({ status: "dropped" })
    .eq("classroom_id", params.classroomId)
    .eq("student_id", params.studentId);

  if (error) {
    console.error("[removeStudentFromClassroomAction] Failed:", error);
    return { error: "ไม่สามารถนำนักเรียนออกจากห้องเรียนได้" };
  }

  revalidatePath(`/teacher/classrooms/${params.classroomId}`);
  revalidatePath("/teacher/dashboard");
  return { success: "นำนักเรียนออกจากห้องเรียนเรียบร้อยแล้ว" };
}
