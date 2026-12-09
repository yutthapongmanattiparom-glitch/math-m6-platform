import { NextRequest, NextResponse } from "next/server";
import { canManageClassroomRecord } from "@/lib/auth/classroom-access";
import { parseSubmissionAttachments } from "@/lib/classroom/assignments";
import { downloadAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SAFE_DRIVE_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  try {
    const { fileId } = await context.params;
    const classroomId =
      request.nextUrl.searchParams.get("classroomId")?.trim() ?? "";

    if (!fileId || !SAFE_DRIVE_ID_RE.test(fileId) || !classroomId) {
      return NextResponse.json(
        { error: "พารามิเตอร์ไฟล์ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนเปิดดูไฟล์" },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, school_id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์เข้าถึงไฟล์นี้" },
        { status: 403 }
      );
    }

    if (profile.role === "teacher" || profile.role === "admin") {
      const { data: classroom } = await supabase
        .from("classrooms")
        .select("id, school_id, teacher_id")
        .eq("id", classroomId)
        .maybeSingle();

      if (
        !classroom ||
        !canManageClassroomRecord(
          {
            id: profile.id,
            school_id: profile.school_id,
            role: profile.role,
          },
          classroom
        )
      ) {
        return NextResponse.json(
          { error: "คุณไม่มีสิทธิ์เปิดดูไฟล์ของห้องเรียนนี้" },
          { status: 403 }
        );
      }
    } else if (profile.role === "student") {
      // Student must be enrolled AND the fileId must belong to their own submission in this classroom
      const [{ data: enrollment }, { data: ownSubs }] = await Promise.all([
        supabase
          .from("classroom_enrollments")
          .select("classroom_id")
          .eq("classroom_id", classroomId)
          .eq("student_id", user.id)
          .eq("status", "active")
          .maybeSingle(),
        supabase
          .from("classroom_assignment_submissions")
          .select("attachments_json")
          .eq("classroom_id", classroomId)
          .eq("student_id", user.id),
      ]);

      if (!enrollment) {
        return NextResponse.json(
          { error: "คุณไม่ได้ลงทะเบียนอยู่ในห้องเรียนนี้" },
          { status: 403 }
        );
      }

      const ownsFile = (ownSubs ?? []).some((row) =>
        parseSubmissionAttachments(row.attachments_json).some(
          (att) => att.driveFileId === fileId
        )
      );

      if (!ownsFile) {
        return NextResponse.json(
          { error: "นักเรียนสามารถเปิดดูได้เฉพาะไฟล์งานที่ตนเองส่งเท่านั้น" },
          { status: 403 }
        );
      }
    } else {
      return NextResponse.json({ error: "ไม่มีสิทธิ์เข้าถึง" }, { status: 403 });
    }

    const downloadFlag = request.nextUrl.searchParams.get("download") === "1";
    const requestedName =
      request.nextUrl.searchParams
        .get("name")
        ?.replace(/[\\/:*?"<>|\r\n]/g, "-") || `assignment-${fileId}`;

    const { bytes, mimeType } = await downloadAnswerImageFromDrive(fileId);
    const disposition = downloadFlag ? "attachment" : "inline";
    const encodedName = encodeURIComponent(requestedName);

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType || "application/octet-stream",
        "Content-Disposition": `${disposition}; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[GET /api/classrooms/assignments/files/[fileId]] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "ไม่สามารถดึงไฟล์งานจาก Google Drive ได้",
      },
      { status: 500 }
    );
  }
}
