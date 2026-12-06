import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { downloadAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const answerIdSchema = z.string().uuid();

function parseImageKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.length > 0);
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ answerId: string }> }
) {
  try {
    const { answerId } = await context.params;
    if (!answerIdSchema.safeParse(answerId).success) {
      return NextResponse.json({ error: "รหัสคำตอบไม่ถูกต้อง" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนเปิดดูรูปภาพ" },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, role, school_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json({ error: "ไม่พบข้อมูลผู้ใช้งาน" }, { status: 403 });
    }

    const { data: answer } = await supabase
      .from("submission_answers")
      .select(
        "id, image_keys_json, submissions!inner(id, student_id, assessments!inner(id, classrooms!inner(id, school_id, teacher_id)))"
      )
      .eq("id", answerId)
      .maybeSingle();

    if (!answer) {
      return NextResponse.json({ error: "ไม่พบข้อมูลคำตอบ" }, { status: 404 });
    }

    const submission = answer.submissions as unknown as {
      id: string;
      student_id: string;
      assessments: {
        id: string;
        classrooms: { id: string; school_id: string; teacher_id: string };
      };
    };

    const isStudentOwner =
      profile.role === "student" && submission.student_id === user.id;
    const isSchoolAdmin =
      profile.role === "admin" &&
      submission.assessments.classrooms.school_id === profile.school_id;
    const isClassroomTeacherOwner =
      profile.role === "teacher" &&
      submission.assessments.classrooms.school_id === profile.school_id &&
      submission.assessments.classrooms.teacher_id === user.id;

    if (!isStudentOwner && !isSchoolAdmin && !isClassroomTeacherOwner) {
      return NextResponse.json(
        { error: "คุณไม่มีสิทธิ์เข้าถึงรูปภาพคำตอบนี้" },
        { status: 403 }
      );
    }

    const imageKeys = parseImageKeys(answer.image_keys_json);
    if (imageKeys.length === 0) {
      return NextResponse.json({ error: "ไม่พบรูปภาพในคำตอบนี้" }, { status: 404 });
    }

    const requestedFileId = request.nextUrl.searchParams.get("fileId")?.trim();
    const targetFileId = requestedFileId || imageKeys[0];

    if (!targetFileId || !imageKeys.includes(targetFileId)) {
      return NextResponse.json(
        { error: "ไม่พบรหัสไฟล์รูปภาพที่ระบุในคำตอบนี้" },
        { status: 404 }
      );
    }

    const { bytes, mimeType } = await downloadAnswerImageFromDrive(targetFileId);

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("[GET /api/uploads/answer-image/[answerId]] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "ไม่สามารถโหลดรูปภาพคำตอบได้",
      },
      { status: 500 }
    );
  }
}
