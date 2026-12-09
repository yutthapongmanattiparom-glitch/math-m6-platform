import "server-only";

const BRIDGE_TIMEOUT_MS = 25_000;

export class DriveBridgeError extends Error {
  readonly source = "drive_bridge" as const;
  readonly bridgeError?: string;
  readonly httpStatus?: number;
  readonly sentMimeType?: string;
  readonly sentFileName?: string;

  constructor(
    message: string,
    options?: {
      bridgeError?: string;
      httpStatus?: number;
      sentMimeType?: string;
      sentFileName?: string;
    }
  ) {
    super(message);
    this.name = "DriveBridgeError";
    this.bridgeError = options?.bridgeError;
    this.httpStatus = options?.httpStatus;
    this.sentMimeType = options?.sentMimeType;
    this.sentFileName = options?.sentFileName;
  }
}

interface DriveBridgeResponse {
  ok?: boolean;
  success?: boolean;
  error?: string;
  message?: string;
  fileId?: string;
  base64?: string;
  data?: string;
  mimeType?: string;
  fileName?: string;
}

function getBridgeConfig() {
  const url = process.env.GOOGLE_DRIVE_BRIDGE_URL?.trim();
  const secret = process.env.GOOGLE_DRIVE_BRIDGE_SECRET?.trim();

  if (!url || !secret) {
    throw new Error(
      "ระบบยังไม่ได้ตั้งค่าการเชื่อมต่อ Google Drive Bridge (GOOGLE_DRIVE_BRIDGE_URL / SECRET)"
    );
  }

  return { url, secret };
}

async function callDriveBridge(
  payload: Record<string, unknown>
): Promise<DriveBridgeResponse> {
  const { url, secret } = getBridgeConfig();
  const sentMimeType =
    typeof payload.mimeType === "string" ? payload.mimeType : undefined;
  const sentFileName =
    typeof payload.fileName === "string" ? payload.fileName : undefined;

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      redirect: "follow",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        secret,
        ...payload,
      }),
      signal: AbortSignal.timeout(BRIDGE_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    console.error("[drive-bridge] Network or timeout error:", err);
    throw new DriveBridgeError(
      "ไม่สามารถเชื่อมต่อ Google Drive โรงเรียนได้ในขณะนี้ (หมดเวลาหรือเครือข่ายขัดข้อง)",
      { sentMimeType, sentFileName }
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  const rawText = await response.text();

  if (!response.ok) {
    console.error(
      `[drive-bridge] HTTP ${response.status} (${contentType}):`,
      rawText.slice(0, 500)
    );
    const snippet = rawText.trim().slice(0, 200);
    throw new DriveBridgeError(
      `Google Drive Bridge ตอบกลับผิดพลาด (HTTP ${response.status})${snippet ? `: ${snippet}` : ""}`,
      {
        httpStatus: response.status,
        bridgeError: snippet || undefined,
        sentMimeType,
        sentFileName,
      }
    );
  }

  if (
    contentType.includes("text/html") ||
    rawText.trimStart().startsWith("<")
  ) {
    console.error(
      "[drive-bridge] Received HTML instead of JSON (check Apps Script deployment/permissions):",
      rawText.slice(0, 500)
    );
    throw new DriveBridgeError(
      "Google Apps Script ส่งหน้าเว็บ HTML กลับมาแทนข้อมูล JSON กรุณาตรวจสอบสิทธิ์การเผยแพร่ Web App (Execute as: Me, Who has access: Anyone)",
      { sentMimeType, sentFileName }
    );
  }

  let parsed: DriveBridgeResponse;
  try {
    parsed = JSON.parse(rawText) as DriveBridgeResponse;
  } catch (parseErr) {
    console.error(
      "[drive-bridge] Failed to parse JSON response:",
      parseErr,
      rawText.slice(0, 500)
    );
    throw new DriveBridgeError(
      "ข้อมูลตอบกลับจาก Google Drive Bridge ไม่ใช่รูปแบบ JSON ที่ถูกต้อง",
      { sentMimeType, sentFileName }
    );
  }

  if (parsed.ok === false || parsed.success === false || parsed.error) {
    console.error("[drive-bridge] Bridge returned error:", parsed);
    const rawBridgeError =
      parsed.error ?? parsed.message ?? "Google Drive Bridge ดำเนินการไม่สำเร็จ";
    const metaParts: string[] = [];
    if (sentMimeType) metaParts.push(`mimeType ที่ส่งไป: ${sentMimeType}`);
    if (sentFileName) metaParts.push(`ไฟล์: ${sentFileName}`);
    const metaSuffix = metaParts.length > 0 ? ` (${metaParts.join(", ")})` : "";
    throw new DriveBridgeError(
      `Google Drive Bridge แจ้งข้อผิดพลาด: ${rawBridgeError}${metaSuffix}`,
      {
        bridgeError: rawBridgeError,
        sentMimeType,
        sentFileName,
      }
    );
  }

  return parsed;
}

export async function uploadAnswerImageToDrive(params: {
  fileName: string;
  subfolder?: string;
  mimeType: string;
  base64Data: string;
  schoolId: string;
  assessmentId: string;
  submissionId: string;
  questionId: string;
}): Promise<{ fileId: string }> {
  const result = await callDriveBridge({
    action: "upload",
    fileName: params.fileName,
    ...(params.subfolder ? { subfolder: params.subfolder } : {}),
    mimeType: params.mimeType,
    base64: params.base64Data,
    metadata: {
      schoolId: params.schoolId,
      assessmentId: params.assessmentId,
      submissionId: params.submissionId,
      questionId: params.questionId,
    },
  });

  if (!result.fileId || typeof result.fileId !== "string") {
    console.error("[drive-bridge] Missing fileId in upload response:", result);
    throw new Error("Google Drive Bridge ไม่ได้ส่งรหัสไฟล์ (fileId) กลับมา");
  }

  return { fileId: result.fileId };
}

export async function uploadLearningResourceToDrive(params: {
  fileName: string;
  subfolder?: string;
  mimeType: string;
  base64Data: string;
  schoolId: string;
  category: "study_material" | "enrichment_exam";
}): Promise<{ fileId: string }> {
  const result = await callDriveBridge({
    action: "upload",
    fileName: params.fileName,
    ...(params.subfolder ? { subfolder: params.subfolder } : {}),
    mimeType: params.mimeType,
    base64: params.base64Data,
    metadata: {
      schoolId: params.schoolId,
      category: params.category,
      kind: "learning_resource",
    },
  });

  if (!result.fileId || typeof result.fileId !== "string") {
    console.error("[drive-bridge] Missing fileId in resource upload response:", result);
    throw new Error("Google Drive Bridge ไม่ได้ส่งรหัสไฟล์ (fileId) กลับมา");
  }

  return { fileId: result.fileId };
}

export async function uploadLessonAssetToDrive(params: {
  fileName: string;
  subfolder?: string;
  mimeType: string;
  base64Data: string;
  schoolId: string;
  kind: "image" | "attachment";
}): Promise<{ fileId: string }> {
  const result = await callDriveBridge({
    action: "upload",
    fileName: params.fileName,
    ...(params.subfolder ? { subfolder: params.subfolder } : {}),
    mimeType: params.mimeType,
    base64: params.base64Data,
    metadata: {
      schoolId: params.schoolId,
      kind: `lesson_${params.kind}`,
    },
  });

  if (!result.fileId || typeof result.fileId !== "string") {
    console.error("[drive-bridge] Missing fileId in lesson asset upload response:", result);
    throw new Error("Google Drive Bridge ไม่ได้ส่งรหัสไฟล์ (fileId) กลับมา");
  }

  return { fileId: result.fileId };
}

export async function uploadAssignmentFileToDrive(params: {
  fileName: string;
  subfolder?: string;
  mimeType: string;
  base64Data: string;
  schoolId: string;
  classroomId: string;
  studentId?: string;
}): Promise<{ fileId: string }> {
  const result = await callDriveBridge({
    action: "upload",
    fileName: params.fileName,
    ...(params.subfolder ? { subfolder: params.subfolder } : {}),
    mimeType: params.mimeType,
    base64: params.base64Data,
    metadata: {
      schoolId: params.schoolId,
      classroomId: params.classroomId,
      ...(params.studentId ? { studentId: params.studentId } : {}),
      kind: "classroom_assignment",
    },
  });

  if (!result.fileId || typeof result.fileId !== "string") {
    console.error(
      "[drive-bridge] Missing fileId in assignment upload response:",
      result
    );
    throw new Error("Google Drive Bridge ไม่ได้ส่งรหัสไฟล์ (fileId) กลับมา");
  }

  return { fileId: result.fileId };
}

export async function uploadAboutAvatarToDrive(params: {
  fileName: string;
  subfolder?: string;
  mimeType: string;
  base64Data: string;
  schoolId: string;
}): Promise<{ fileId: string }> {
  const result = await callDriveBridge({
    action: "upload",
    fileName: params.fileName,
    ...(params.subfolder ? { subfolder: params.subfolder } : {}),
    mimeType: params.mimeType,
    base64: params.base64Data,
    metadata: {
      schoolId: params.schoolId,
      kind: "about_teacher_avatar",
    },
  });

  if (!result.fileId || typeof result.fileId !== "string") {
    console.error(
      "[drive-bridge] Missing fileId in about avatar upload response:",
      result
    );
    throw new Error("Google Drive Bridge ไม่ได้ส่งรหัสไฟล์ (fileId) กลับมา");
  }

  return { fileId: result.fileId };
}

export async function uploadTeachingBoardFileToDrive(params: {
  fileName: string;
  subfolder?: string;
  mimeType: string;
  base64Data: string;
  schoolId: string;
  authorId: string;
}): Promise<{ fileId: string }> {
  const result = await callDriveBridge({
    action: "upload",
    fileName: params.fileName,
    ...(params.subfolder ? { subfolder: params.subfolder } : {}),
    mimeType: params.mimeType,
    base64: params.base64Data,
    metadata: {
      schoolId: params.schoolId,
      authorId: params.authorId,
      kind: "teaching_board_attachment",
    },
  });

  if (!result.fileId || typeof result.fileId !== "string") {
    console.error(
      "[drive-bridge] Missing fileId in teaching board upload response:",
      result
    );
    throw new Error("Google Drive Bridge ไม่ได้ส่งรหัสไฟล์ (fileId) กลับมา");
  }

  return { fileId: result.fileId };
}

export async function downloadAnswerImageFromDrive(fileId: string): Promise<{
  bytes: Buffer;
  mimeType: string;
}> {
  const result = await callDriveBridge({
    action: "download",
    fileId,
  });

  const base64Content = result.base64 ?? result.data;
  if (!base64Content || typeof base64Content !== "string") {
    console.error("[drive-bridge] Missing base64 in download response:", result);
    throw new Error("ไม่พบข้อมูลรูปภาพจาก Google Drive");
  }

  const cleanBase64 = base64Content.includes(",")
    ? base64Content.split(",")[1] ?? ""
    : base64Content;

  return {
    bytes: Buffer.from(cleanBase64, "base64"),
    mimeType: result.mimeType || "image/jpeg",
  };
}

export async function deleteAnswerImageFromDrive(fileId: string): Promise<void> {
  await callDriveBridge({
    action: "delete",
    fileId,
  });
}
