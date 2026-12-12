import { NextRequest, NextResponse } from "next/server";
import { downloadAnswerImageFromDrive } from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const SAFE_DRIVE_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

function isFileIdReferenced(
  fileId: string,
  row: {
    video_url: string;
    video_poster_url: string | null;
    members_json: unknown;
  }
): boolean {
  const expectedPath = `/api/team/media/${encodeURIComponent(fileId)}`;
  if (row.video_url === expectedPath) return true;
  if (row.video_poster_url === expectedPath) return true;
  if (Array.isArray(row.members_json)) {
    for (const item of row.members_json) {
      if (
        item &&
        typeof item === "object" &&
        (item as Record<string, unknown>).avatarUrl === expectedPath
      ) {
        return true;
      }
    }
  }
  return false;
}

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

    // Check if the user is admin (allowed to preview newly uploaded files before saving)
    const {
      data: { user },
    } = await supabase.auth.getUser();
    let isAdmin = false;
    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      isAdmin = profile?.role === "admin";
    }

    if (!isAdmin) {
      const { data: teamRow, error: lookupError } = await supabase
        .from("team_page_content")
        .select("video_url, video_poster_url, members_json")
        .eq("key", "default")
        .maybeSingle();

      if (lookupError || !teamRow || !isFileIdReferenced(fileId, teamRow)) {
        return NextResponse.json(
          { error: "ไม่พบไฟล์สื่อที่ร้องขอ" },
          { status: 404 }
        );
      }
    }

    const { bytes, mimeType } = await downloadAnswerImageFromDrive(fileId);
    const safeMime =
      mimeType.startsWith("image/") || mimeType.startsWith("video/")
        ? mimeType
        : "application/octet-stream";

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": safeMime,
        "Content-Disposition": "inline",
        "Cache-Control": isAdmin
          ? "private, max-age=60"
          : "public, max-age=300, stale-while-revalidate=600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[GET /api/team/media/[fileId]] Error:", err);
    return NextResponse.json(
      { error: "ไม่สามารถโหลดไฟล์สื่อได้ในขณะนี้" },
      { status: 500 }
    );
  }
}
