import { NextRequest, NextResponse } from "next/server";
import {
  DriveBridgeError,
  uploadTeachingBoardFileToDrive,
} from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_BOARD_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED_MIMES = new Set([
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MIME_ALIASES: Record<string, string> = {
  "application/x-pdf": "application/pdf",
  "application/acrobat": "application/pdf",
  "application/vnd.pdf": "application/pdf",
  "text/pdf": "application/pdf",
  "application/mspowerpoint": "application/vnd.ms-powerpoint",
  "application/powerpoint": "application/vnd.ms-powerpoint",
  "application/x-mspowerpoint": "application/vnd.ms-powerpoint",
  "image/jpg": "image/jpeg",
};

const EXTENSION_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".ppt": "application/vnd.ms-powerpoint",
  ".pptx":
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function resolveMime(
  fileName: string,
  rawMimeType: string | null | undefined
): string | null {
  const normalized = (rawMimeType ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase();

  if (normalized) {
    const mapped = MIME_ALIASES[normalized] ?? normalized;
    if (ALLOWED_MIMES.has(mapped)) return mapped;
  }

  const lower = fileName.trim().toLowerCase();
  const dotIdx = lower.lastIndexOf(".");
  if (dotIdx !== -1) {
    const extMime = EXTENSION_TO_MIME[lower.slice(dotIdx)];
    if (
      extMime &&
      (!normalized ||
        normalized === "application/octet-stream" ||
        normalized === "binary/octet-stream" ||
        normalized === "application/zip")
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

    if (!profile || (profile.role !== "admin" && profile.role !== "teacher")) {
      return NextResponse.json(
        { error: "สงวนสิทธิ์การอัปโหลดไฟล์บอร์ดครูเฉพาะครูและผู้ดูแลระบบเท่านั้น" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const fileEntry = formData.get("file");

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

    if (fileEntry.size > MAX_BOARD_FILE_BYTES) {
      return NextResponse.json(
        { error: "ขนาดไฟล์ต้องไม่เกิน 15 MB" },
        { status: 400 }
      );
    }

    const mimeType = resolveMime(fileEntry.name, fileEntry.type);
    if (!mimeType) {
      return NextResponse.json(
        {
          error:
            "รองรับเฉพาะไฟล์ PDF, PowerPoint (.ppt/.pptx) และรูปภาพ (JPG/PNG/WebP) เท่านั้น",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const safeName = fileEntry.name
      .replace(/[\\/:*?"<>|\r\n]/g, "-")
      .slice(0, 140);
    const stampedName = `board-${Date.now()}-${safeName}`;

    const { fileId } = await uploadTeachingBoardFileToDrive({
      fileName: stampedName,
      subfolder: "teaching-board-attachments",
      mimeType,
      base64Data,
      schoolId: profile.school_id,
      authorId: profile.id,
    });

    return NextResponse.json({
      fileId,
      name: safeName,
      mimeType,
      size: fileEntry.size,
      url: `/api/teacher/teaching-hub/files/${encodeURIComponent(fileId)}?name=${encodeURIComponent(safeName)}`,
    });
  } catch (err) {
    console.error("[POST /api/teacher/teaching-hub/upload] Error:", err);
    if (err instanceof DriveBridgeError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "ไม่สามารถอัปโหลดไฟล์ได้ กรุณาลองใหม่อีกครั้ง",
      },
      { status: 500 }
    );
  }
}
