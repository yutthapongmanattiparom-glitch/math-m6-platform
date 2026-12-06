import { NextRequest, NextResponse } from "next/server";
import {
  DriveBridgeError,
  uploadLearningResourceToDrive,
} from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_RESOURCE_FILE_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel payload limit guard)
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MIME_ALIASES: Record<string, string> = {
  "application/x-pdf": "application/pdf",
  "application/acrobat": "application/pdf",
  "application/vnd.pdf": "application/pdf",
  "text/pdf": "application/pdf",
  "image/jpg": "image/jpeg",
};

const EXTENSION_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

function resolveAllowedResourceMimeType(
  fileName: string,
  rawMimeType: string | null | undefined
): string | null {
  const normalized = (rawMimeType ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase();

  if (normalized) {
    const mapped = MIME_ALIASES[normalized] ?? normalized;
    if (ALLOWED_MIME_TYPES.has(mapped)) {
      return mapped;
    }
  }

  // Fallback by file extension (important on Windows where .pdf may arrive with
  // empty file.type or application/octet-stream)
  const lowerName = fileName.trim().toLowerCase();
  const dotIndex = lowerName.lastIndexOf(".");
  if (dotIndex !== -1) {
    const ext = lowerName.slice(dotIndex);
    const extMime = EXTENSION_TO_MIME[ext];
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
        {
          error:
            "เฉพาะผู้ดูแลระบบ (Admin) เท่านั้นที่สามารถอัปโหลดไฟล์เข้าคลังเอกสารได้",
        },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawCategory = formData.get("category");
    const category: "study_material" | "enrichment_exam" =
      rawCategory === "enrichment_exam" ? "enrichment_exam" : "study_material";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "กรุณาเลือกไฟล์ที่ต้องการอัปโหลด" },
        { status: 400 }
      );
    }

    const cleanFileName = (file.name || `document-${Date.now()}.pdf`).replace(
      /[\\/:*?"<>|]/g,
      "-"
    );
    const resolvedMimeType = resolveAllowedResourceMimeType(
      cleanFileName,
      file.type
    );

    if (!resolvedMimeType) {
      return NextResponse.json(
        {
          error: `ระบบเว็บไม่รองรับประเภทไฟล์นี้ (ได้รับ: ${file.type || "ไม่ระบุชนิดไฟล์"}, ชื่อไฟล์: ${cleanFileName}) รองรับเฉพาะไฟล์ PDF หรือรูปภาพ JPG, PNG, WebP เท่านั้น`,
          source: "nextjs_validation",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_RESOURCE_FILE_BYTES) {
      return NextResponse.json(
        {
          error:
            "ไฟล์มีขนาดเกิน 4 MB กรุณาอัปโหลดขึ้น Google Drive แล้วนำลิงก์มาวางในแท็บ 'วางลิงก์'",
          source: "nextjs_validation",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const subfolder =
      category === "enrichment_exam"
        ? "คลังเอกสาร - ข้อสอบเพิ่มประสบการณ์"
        : "คลังเอกสาร - เอกสารประกอบการเรียน";

    const { fileId } = await uploadLearningResourceToDrive({
      fileName: cleanFileName,
      subfolder,
      mimeType: resolvedMimeType,
      base64Data,
      schoolId: profile.school_id,
      category,
    });

    return NextResponse.json({
      driveFileId: fileId,
      fileId,
      fileName: cleanFileName,
      mimeType: resolvedMimeType,
      sizeBytes: file.size,
    });
  } catch (err) {
    console.error("[POST /api/resources/upload] Error:", err);

    if (err instanceof DriveBridgeError) {
      return NextResponse.json(
        {
          error: err.message,
          source: err.source,
          bridgeError: err.bridgeError,
          sentMimeType: err.sentMimeType,
          sentFileName: err.sentFileName,
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดในการอัปโหลดไฟล์เข้า Google Drive",
        source: "nextjs_server",
      },
      { status: 500 }
    );
  }
}
