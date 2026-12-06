import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { downloadAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!idSchema.safeParse(id).success) {
      return NextResponse.json({ error: "รหัสเอกสารไม่ถูกต้อง" }, { status: 400 });
    }

    const kind =
      request.nextUrl.searchParams.get("kind") === "solution"
        ? "solution"
        : "main";
    const forceDownload = request.nextUrl.searchParams.get("download") === "1";

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "กรุณาเข้าสู่ระบบก่อนเปิดดูเอกสาร" },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, school_id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json({ error: "ไม่พบข้อมูลผู้ใช้งาน" }, { status: 403 });
    }

    // RLS on learning_resources enforces school + classroom visibility automatically
    const { data: resource } = await supabase
      .from("learning_resources")
      .select(
        "id, school_id, is_published, has_solution, show_solution, drive_file_id, file_name, file_mime_type, solution_drive_file_id, solution_file_name, solution_mime_type"
      )
      .eq("id", id)
      .eq("school_id", profile.school_id)
      .maybeSingle();

    if (!resource) {
      return NextResponse.json(
        { error: "ไม่พบเอกสาร หรือคุณไม่มีสิทธิ์เข้าถึงเอกสารนี้" },
        { status: 404 }
      );
    }

    // CRITICAL SECURITY CHECK: Never leak solution file to students when show_solution is false
    if (kind === "solution") {
      if (!resource.has_solution) {
        return NextResponse.json(
          { error: "เอกสารนี้ไม่มีไฟล์เฉลย" },
          { status: 404 }
        );
      }
      if (
        profile.role === "student" &&
        (!resource.is_published || !resource.show_solution)
      ) {
        return NextResponse.json(
          { error: "ยังไม่เปิดให้นักเรียนดูเฉลยของเอกสารนี้" },
          { status: 403 }
        );
      }
    }

    const targetFileId =
      kind === "solution"
        ? resource.solution_drive_file_id
        : resource.drive_file_id;

    if (!targetFileId) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์ที่อัปโหลดใน Google Drive สำหรับรายการนี้" },
        { status: 404 }
      );
    }

    const { bytes, mimeType } = await downloadAnswerImageFromDrive(targetFileId);

    const rawFileName =
      (kind === "solution"
        ? resource.solution_file_name
        : resource.file_name) ||
      (mimeType === "application/pdf" ? "document.pdf" : "document");

    const finalMimeType =
      (kind === "solution"
        ? resource.solution_mime_type
        : resource.file_mime_type) || mimeType;

    const encodedName = encodeURIComponent(rawFileName);
    const asciiFallback =
      finalMimeType === "application/pdf" ? "document.pdf" : "document";

    const disposition = forceDownload
      ? `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`
      : `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodedName}`;

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": finalMimeType,
        "Content-Disposition": disposition,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (err) {
    console.error("[GET /api/resources/[id]/file] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "ไม่สามารถเปิดไฟล์เอกสารได้",
      },
      { status: 500 }
    );
  }
}
