import { NextRequest, NextResponse } from "next/server";
import {
  DriveBridgeError,
  uploadAboutAvatarToDrive,
} from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_AVATAR_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MIME_ALIASES: Record<string, string> = {
  "image/jpg": "image/jpeg",
};

const EXTENSION_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function resolveAvatarMime(
  fileName: string,
  rawMimeType: string | null | undefined
): string | null {
  const normalized = (rawMimeType ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase();

  if (normalized) {
    const mapped = MIME_ALIASES[normalized] ?? normalized;
    if (ALLOWED_AVATAR_MIMES.has(mapped)) {
      return mapped;
    }
  }

  const lower = fileName.trim().toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx !== -1) {
    const extMime = EXTENSION_TO_MIME[lower.slice(dotIdx)];
    if (
      extMime &&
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
        { error: "สงวนสิทธิ์การอัปโหลดรูปโปรไฟล์ครูเฉพาะผู้ดูแลระบบเท่านั้น" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get("file");

    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "ไม่พบไฟล์รูปภาพที่ต้องการอัปโหลด" },
        { status: 400 }
      );
    }

    if (fileEntry.size <= 0) {
      return NextResponse.json(
        { error: "ไฟล์รูปภาพว่างเปล่า กรุณาเลือกไฟล์ใหม่" },
        { status: 400 }
      );
    }

    if (fileEntry.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "ขนาดรูปภาพต้องไม่เกิน 5 MB" },
        { status: 400 }
      );
    }

    const mimeType = resolveAvatarMime(fileEntry.name, fileEntry.type);
    if (!mimeType) {
      return NextResponse.json(
        { error: "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น" },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const safeName = fileEntry.name
      .replace(/[\\/:*?"<>|\r\n]/g, "-")
      .slice(0, 120);
    const stampedName = `teacher-avatar-${Date.now()}-${safeName}`;

    const { fileId } = await uploadAboutAvatarToDrive({
      fileName: stampedName,
      subfolder: "about-teacher-avatars",
      mimeType,
      base64Data,
      schoolId: profile.school_id,
    });

    return NextResponse.json({
      fileId,
      previewUrl: `/api/about/avatar/${encodeURIComponent(fileId)}`,
    });
  } catch (err) {
    console.error("[POST /api/admin/about/upload-avatar] Error:", err);
    if (err instanceof DriveBridgeError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "ไม่สามารถอัปโหลดรูปโปรไฟล์ครูได้ กรุณาลองใหม่อีกครั้ง",
      },
      { status: 500 }
    );
  }
}
