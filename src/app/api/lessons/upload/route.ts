import { NextRequest, NextResponse } from "next/server";
import {
  DriveBridgeError,
  uploadLessonAssetToDrive,
} from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_LESSON_FILE_BYTES = 15 * 1024 * 1024; // 15 MB (slides & PDF decks)
const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const ALLOWED_ATTACHMENT_MIMES = new Set([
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

function resolveMimeType(
  fileName: string,
  rawMimeType: string | null | undefined,
  allowedSet: Set<string>
): string | null {
  const normalized = (rawMimeType ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase();

  if (normalized) {
    const mapped = MIME_ALIASES[normalized] ?? normalized;
    if (allowedSet.has(mapped)) {
      return mapped;
    }
  }

  const lowerName = fileName.trim().toLowerCase();
  const dotIndex = lowerName.lastIndexOf(".");
  if (dotIndex !== -1) {
    const ext = lowerName.slice(dotIndex);
    const extMime = EXTENSION_TO_MIME[ext];
    if (
      extMime &&
      allowedSet.has(extMime) &&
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

    if (!profile || (profile.role !== "teacher" && profile.role !== "admin")) {
      return NextResponse.json(
        {
          error:
            "เฉพาะครูผู้สอนหรือผู้ดูแลระบบเท่านั้นที่สามารถอัปโหลดไฟล์บทเรียนได้",
        },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawKind = formData.get("kind");
    const kind: "image" | "attachment" =
      rawKind === "image" ? "image" : "attachment";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "กรุณาเลือกไฟล์ที่ต้องการอัปโหลด" },
        { status: 400 }
      );
    }

    const cleanFileName = (
      file.name ||
      (kind === "image"
        ? `lesson-image-${Date.now()}.png`
        : `lesson-doc-${Date.now()}.pdf`)
    ).replace(/[\\/:*?"<>|]/g, "-");

    const allowedSet =
      kind === "image" ? ALLOWED_IMAGE_MIMES : ALLOWED_ATTACHMENT_MIMES;
    const resolvedMimeType = resolveMimeType(
      cleanFileName,
      file.type,
      allowedSet
    );

    if (!resolvedMimeType) {
      return NextResponse.json(
        {
          error:
            kind === "image"
              ? `รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น (ได้รับ: ${file.type || "ไม่ระบุ"})`
              : `รองรับเฉพาะไฟล์ PDF, PowerPoint (.ppt, .pptx) หรือรูปภาพ JPG, PNG, WebP เท่านั้น (ได้รับ: ${file.type || "ไม่ระบุ"}, ไฟล์: ${cleanFileName})`,
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_LESSON_FILE_BYTES) {
      return NextResponse.json(
        {
          error:
            "ไฟล์มีขนาดเกิน 15 MB กรุณาอัปโหลดขึ้น Google Drive / Google Slides แล้ววางลิงก์ในแท็บ 'แนบลิงก์' แทน",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const subfolder =
      kind === "image"
        ? "บทเรียน - รูปภาพประกอบ"
        : "บทเรียน - เอกสารและสไลด์";

    const { fileId } = await uploadLessonAssetToDrive({
      fileName: cleanFileName,
      subfolder,
      mimeType: resolvedMimeType,
      base64Data,
      schoolId: profile.school_id,
      kind,
    });

    return NextResponse.json({
      driveFileId: fileId,
      fileId,
      fileName: cleanFileName,
      mimeType: resolvedMimeType,
      sizeBytes: file.size,
      proxyUrl: `/api/lessons/files/${encodeURIComponent(fileId)}`,
    });
  } catch (err) {
    console.error("[POST /api/lessons/upload] Error:", err);

    if (err instanceof DriveBridgeError) {
      return NextResponse.json(
        {
          error: err.message,
          source: err.source,
          bridgeError: err.bridgeError,
          sentMimeType: err.sentMimeType,
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดในการอัปโหลดไฟล์บทเรียน",
      },
      { status: 500 }
    );
  }
}
