import { NextRequest, NextResponse } from "next/server";
import { downloadAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SAFE_DRIVE_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  try {
    const { fileId } = await context.params;
    if (!fileId || !SAFE_DRIVE_ID_RE.test(fileId)) {
      return NextResponse.json(
        { error: "รหัสไฟล์ไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // RLS enforces: anon & non-admin only see rows with is_visible = true;
    // admin sees all rows (including hidden teacher profiles for preview).
    // This strictly blocks guessing Drive fileIds from lessons or student submissions.
    const { data: teacherRow, error: lookupError } = await supabase
      .from("about_teacher_profiles")
      .select("id, is_visible")
      .eq("avatar_file_id", fileId)
      .limit(1)
      .maybeSingle();

    if (lookupError || !teacherRow) {
      return NextResponse.json(
        { error: "ไม่พบรูปโปรไฟล์ครูที่ร้องขอ" },
        { status: 404 }
      );
    }

    const { bytes, mimeType } = await downloadAnswerImageFromDrive(fileId);
    const cacheHeader = teacherRow.is_visible
      ? "public, max-age=300, stale-while-revalidate=600"
      : "private, max-age=60";

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType.startsWith("image/") ? mimeType : "image/jpeg",
        "Content-Disposition": "inline",
        "Cache-Control": cacheHeader,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[GET /api/about/avatar/[fileId]] Error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดรูปโปรไฟล์ครูได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
