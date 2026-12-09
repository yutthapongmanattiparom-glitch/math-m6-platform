import { NextRequest, NextResponse } from "next/server";
import { canManageClassroomRecord } from "@/lib/auth/classroom-access";
import {
  DriveBridgeError,
  uploadAssignmentFileToDrive,
} from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_ASSIGNMENT_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const ALLOWED_MIME_TYPES = new Set([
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

  const lowerName = fileName.trim().toLowerCase();
  const dotIndex = lowerName.lastIndexOf(".");
  if (dotIndex !== -1) {
    const ext = lowerName.slice(dotIndex);
    const extMime = EXTENSION_TO_MIME[ext];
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

    if (!profile) {
      return NextResponse.json(
        { error: "ไม่พบข้อมูลโปรไฟล์ผู้ใช้งาน" },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const classroomId = String(formData.get("classroomId") ?? "").trim();

    if (!classroomId) {
      return NextResponse.json(
        { error: "กรุณาระบุรหัสห้องเรียน" },
        { status: 400 }
      );
    }

    // Verify classroom access strictly
    if (profile.role === "student") {
      const { data: enrollment } = await supabase
        .from("classroom_enrollments")
        .select("classroom_id")
        .eq("classroom_id", classroomId)
        .eq("student_id", user.id)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment) {
        return NextResponse.json(
          { error: "คุณไม่ได้ลงทะเบียนอยู่ในห้องเรียนนี้" },
          { status: 403 }
        );
      }
    } else if (profile.role === "teacher" || profile.role === "admin") {
      const { data: classroom } = await supabase
        .from("classrooms")
        .select("id, school_id, teacher_id")
        .eq("id", classroomId)
        .maybeSingle();

      if (
        !classroom ||
        !canManageClassroomRecord(
          {
            id: profile.id,
            school_id: profile.school_id,
            role: profile.role,
          },
          classroom
        )
      ) {
        return NextResponse.json(
          { error: "คุณไม่มีสิทธิ์อัปโหลดไฟล์ในห้องเรียนนี้" },
          { status: 403 }
        );
      }
    } else {
      return NextResponse.json({ error: "ไม่มีสิทธิ์ใช้งาน" }, { status: 403 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "กรุณาเลือกไฟล์ที่ต้องการอัปโหลด" },
        { status: 400 }
      );
    }

    const cleanFileName = (
      file.name || `assignment-file-${Date.now()}.pdf`
    ).replace(/[\\/:*?"<>|]/g, "-");

    const resolvedMimeType = resolveMimeType(cleanFileName, file.type);
    if (!resolvedMimeType) {
      return NextResponse.json(
        {
          error: `รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WebP), PDF หรือ PowerPoint (.ppt, .pptx) เท่านั้น (ได้รับ: ${file.type || "ไม่ระบุ"})`,
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_ASSIGNMENT_FILE_BYTES) {
      return NextResponse.json(
        {
          error:
            "ไฟล์มีขนาดเกิน 15 MB กรุณาลดขนาดไฟล์หรืออัปโหลดขึ้น Google Drive แล้ววางลิงก์แทน",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

    const { fileId } = await uploadAssignmentFileToDrive({
      fileName: cleanFileName,
      subfolder: "ส่งงานห้องเรียน",
      mimeType: resolvedMimeType,
      base64Data,
      schoolId: profile.school_id,
      classroomId,
      studentId: profile.role === "student" ? profile.id : undefined,
    });

    return NextResponse.json({
      driveFileId: fileId,
      fileId,
      fileName: cleanFileName,
      mimeType: resolvedMimeType,
      sizeBytes: file.size,
      proxyUrl: `/api/classrooms/assignments/files/${encodeURIComponent(fileId)}?classroomId=${encodeURIComponent(classroomId)}`,
    });
  } catch (err) {
    console.error("[POST /api/classrooms/assignments/upload] Error:", err);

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
            : "เกิดข้อผิดพลาดในการอัปโหลดไฟล์งาน",
      },
      { status: 500 }
    );
  }
}
