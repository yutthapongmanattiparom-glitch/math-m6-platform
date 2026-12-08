import { NextRequest, NextResponse } from "next/server";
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
    if (!fileId || !SAFE_DRIVE_ID_RE.test(fileId)) {
      return NextResponse.json(
        { error: "รหัสไฟล์ไม่ถูกต้อง" },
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
      .select("id, school_id")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json(
        { error: "ไม่มีสิทธิ์เข้าถึงไฟล์นี้" },
        { status: 403 }
      );
    }

    const downloadFlag = request.nextUrl.searchParams.get("download") === "1";
    const requestedName =
      request.nextUrl.searchParams.get("name")?.replace(/[\\/:*?"<>|\r\n]/g, "-") ||
      `lesson-file-${fileId}`;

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
    console.error("[GET /api/lessons/files/[fileId]] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "ไม่สามารถดึงไฟล์บทเรียนจาก Google Drive ได้",
      },
      { status: 500 }
    );
  }
}
