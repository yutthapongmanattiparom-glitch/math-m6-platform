import { NextRequest, NextResponse } from "next/server";
import {
  DriveBridgeError,
  uploadAboutAvatarToDrive,
} from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/webm"]);

const MIME_ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
};

const EXTENSION_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

function resolveMediaMime(
  fileName: string,
  rawMimeType: string | null | undefined,
  kind: "image" | "video"
): string | null {
  const allowed = kind === "video" ? ALLOWED_VIDEO_MIMES : ALLOWED_IMAGE_MIMES;
  const normalized = (rawMimeType ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase();

  if (normalized) {
    const mapped = MIME_ALIASES[normalized] ?? normalized;
    if (allowed.has(mapped)) {
      return mapped;
    }
  }

  const lower = fileName.trim().toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx !== -1) {
    const extMime = EXTENSION_TO_MIME[lower.slice(dotIdx)];
    if (
      extMime &&
      allowed.has(extMime) &&
      (!normalized ||
        normalized === "application/octet-stream" ||
        normalized === "binary/octet-stream")
    ) {
      return extMime;
    }
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่" },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, school_id, role")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "admin") {
      return NextResponse.json(
        { error: "สงวนสิทธิ์การอัปโหลดสื่อเฉพาะผู้ดูแลระบบเท่านั้น" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get("file");
    const kindEntry = formData.get("kind");
    const kind: "image" | "video" = kindEntry === "video" ? "video" : "image";

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์ที่ต้องการอัปโหลด" },
        { status: 400 }
      );
    }

    if (fileEntry.size <= 0) {
      return NextResponse.json(
        { error: "ไฟล์ว่างเปล่า กรุณาเลือกไฟล์ใหม่" },
        { status: 400 }
      );
    }

    const maxBytes = kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (fileEntry.size > maxBytes) {
      return NextResponse.json(
        {
          error:
            kind === "video"
              ? "ขนาดวิดีโอต้องไม่เกิน 25 MB (หรือวางลิงก์วิดีโอภายนอก / ไฟล์ใน public/videos/)"
              : "ขนาดรูปภาพต้องไม่เกิน 5 MB",
        },
        { status: 400 }
      );
    }

    const mimeType = resolveMediaMime(fileEntry.name, fileEntry.type, kind);
    if (!mimeType) {
      return NextResponse.json(
        {
          error:
            kind === "video"
              ? "รองรับเฉพาะไฟล์วิดีโอ MP4 หรือ WebM เท่านั้น"
              : "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const safeName = fileEntry.name
      .replace(/[\\/:*?"<>|\r\n]/g, "-")
      .slice(0, 120);
    const stampedName = `team-${kind}-${Date.now()}-${safeName}`;

    const { fileId } = await uploadAboutAvatarToDrive({
      fileName: stampedName,
      subfolder: "team-page-media",
      mimeType,
      base64Data,
      schoolId: profile.school_id,
    });

    return NextResponse.json({
      fileId,
      mediaUrl: `/api/team/media/${encodeURIComponent(fileId)}`,
    });
  } catch (err) {
    console.error("[POST /api/admin/team/upload-media] Error:", err);
    if (err instanceof DriveBridgeError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "ไม่สามารถอัปโหลดไฟล์สื่อได้ กรุณาลองใหม่อีกครั้ง",
      },
      { status: 500 }
    );
  }
}
