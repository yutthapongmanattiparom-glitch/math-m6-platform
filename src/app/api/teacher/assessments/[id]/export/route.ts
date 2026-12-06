import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

/**
 * Escapes CSV cell values and neutralizes CSV Formula Injection
 * (cells starting with =, +, -, @, \t, or \r).
 */
function toSafeCsvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  const escaped = text.replace(/"/g, '""');
  return `"${escaped}"`;
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "not_started":
      return "ยังไม่ทำ";
    case "in_progress":
      return "กำลังทำ";
    case "submitted":
      return "รอครูตรวจ";
    case "ai_graded":
    case "verified":
      return "ตรวจแล้ว";
    default:
      return status;
  }
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "รหัสชุดแบบทดสอบไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนส่งออกข้อมูล" },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, school_id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || (profile.role !== "teacher" && profile.role !== "admin")) {
      return NextResponse.json(
        { error: "เฉพาะครูหรือผู้ดูแลระบบเท่านั้นที่สามารถส่งออกคะแนนได้" },
        { status: 403 }
      );
    }

    const { data: assessment } = await supabase
      .from("assessments")
      .select("id, title, classroom_id, classrooms!inner(id, name, school_id)")
      .eq("id", id)
      .maybeSingle();

    const classroom = assessment?.classrooms as unknown as
      | { id: string; name: string; school_id: string }
      | undefined;

    if (!assessment || !classroom || classroom.school_id !== profile.school_id) {
      return NextResponse.json(
        { error: "ไม่พบชุดแบบทดสอบ หรือไม่มีสิทธิ์เข้าถึงห้องเรียนนี้" },
        { status: 404 }
      );
    }

    const [{ data: enrollments }, { data: submissions }] = await Promise.all([
      supabase
        .from("classroom_enrollments")
        .select(
          "student_id, seat_no, profiles(full_name, student_no, grade_level, room_no, classroom_seat_no)"
        )
        .eq("classroom_id", assessment.classroom_id)
        .eq("status", "active"),
      supabase
        .from("submissions")
        .select("student_id, status, total_score")
        .eq("assessment_id", assessment.id),
    ]);

    const submissionMap = new Map(
      (submissions ?? []).map((s) => [s.student_id, s])
    );

    const rows = (enrollments ?? [])
      .map((enrollment) => {
        const studentProfile = enrollment.profiles as {
          full_name?: string;
          student_no?: string | null;
          grade_level?: string | null;
          room_no?: string | null;
          classroom_seat_no?: number | null;
        } | null;

        const seatNo =
          enrollment.seat_no ?? studentProfile?.classroom_seat_no ?? null;
        const sub = submissionMap.get(enrollment.student_id);
        const gradeRoom =
          studentProfile?.grade_level && studentProfile?.room_no
            ? `${studentProfile.grade_level}/${studentProfile.room_no}`
            : classroom.name;

        return {
          seatNo,
          studentNo: studentProfile?.student_no ?? "-",
          fullName: studentProfile?.full_name ?? "ไม่ระบุชื่อ",
          gradeRoom,
          statusLabel: getStatusLabel(sub?.status ?? "not_started"),
          totalScore:
            sub && sub.total_score !== null && sub.total_score !== undefined
              ? Number(sub.total_score)
              : "",
        };
      })
      .sort((a, b) => (a.seatNo ?? 9999) - (b.seatNo ?? 9999));

    const headerRow = [
      "เลขที่",
      "รหัสนักเรียน",
      "ชื่อ-นามสกุล",
      "ชั้น/ห้อง",
      "สถานะการส่ง",
      "คะแนนที่ได้",
    ]
      .map(toSafeCsvCell)
      .join(",");

    const dataRows = rows.map((r) =>
      [
        r.seatNo ?? "",
        r.studentNo,
        r.fullName,
        r.gradeRoom,
        r.statusLabel,
        r.totalScore,
      ]
        .map(toSafeCsvCell)
        .join(",")
    );

    // UTF-8 BOM (\uFEFF) for proper Thai rendering in Microsoft Excel
    const csvContent = "\uFEFF" + [headerRow, ...dataRows].join("\r\n");

    const admin = createAdminClient();
    const { error: auditError } = await admin.from("audit_logs").insert({
      school_id: profile.school_id,
      actor_id: profile.id,
      action: "EXPORT_PP5",
      target_table: "assessments",
      target_id: assessment.id,
      metadata_json: {
        classroom_id: classroom.id,
        row_count: rows.length,
      },
    });
    if (auditError) {
      console.warn("[GET /api/teacher/assessments/[id]/export] Audit log warning:", auditError);
    }

    const safeThaiName = `ปพ5-${assessment.title}.csv`.replace(/[/\\?%*:|"<>]/g, "-");
    const encodedName = encodeURIComponent(safeThaiName);

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="pp5-scores.csv"; filename*=UTF-8''${encodedName}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[GET /api/teacher/assessments/[id]/export] Error:", err);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการส่งออกไฟล์คะแนน CSV" },
      { status: 500 }
    );
  }
}
