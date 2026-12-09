import { NextRequest, NextResponse } from "next/server";
import { generateClassroomReportXlsx } from "@/lib/classroom/excel-export";
import { loadTeacherClassroomReport } from "@/lib/classroom/report-loader";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const loaded = await loadTeacherClassroomReport(id);
    if ("error" in loaded) {
      return NextResponse.json(
        { error: loaded.error },
        { status: loaded.status }
      );
    }

    const buffer = await generateClassroomReportXlsx(loaded.report);

    // Best-effort audit log for full classroom gradebook export
    try {
      const admin = createAdminClient();
      await admin.from("audit_logs").insert({
        school_id: loaded.schoolId,
        actor_id: loaded.userId,
        action: "export_classroom_report_xlsx",
        target_table: "classrooms",
        target_id: id,
        metadata_json: {
          classroomName: loaded.report.classroomName,
          studentCount: loaded.report.stats.totalStudents,
        },
      });
    } catch (auditErr) {
      console.warn("[export-xlsx] Audit log warning:", auditErr);
    }

    const safeName = loaded.report.classroomName.replace(/[\\/:*?"<>|]/g, "-");
    const fileName = `รายงานปพ5-${safeName}-ภาคเรียน${loaded.report.semester}-${loaded.report.academicYear}.xlsx`;
    const encoded = encodeURIComponent(fileName);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encoded}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[GET /api/teacher/classrooms/[id]/export-xlsx] Error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถสร้างไฟล์ Excel รายงานห้องเรียนได้" },
      { status: 500 }
    );
  }
}
