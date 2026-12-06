import "server-only";

const BRIDGE_TIMEOUT_MS = 25_000;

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
    throw new Error(
      "ไม่สามารถเชื่อมต่อ Google Drive โรงเรียนได้ในขณะนี้ (หมดเวลาหรือเครือข่ายขัดข้อง)"
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  const rawText = await response.text();

  if (!response.ok) {
    console.error(
      `[drive-bridge] HTTP ${response.status} (${contentType}):`,
      rawText.slice(0, 500)
    );
    throw new Error(
      `Google Drive Bridge ตอบกลับผิดพลาด (HTTP ${response.status})`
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
    throw new Error(
      "Google Apps Script ส่งหน้าเว็บ HTML กลับมาแทนข้อมูล JSON กรุณาตรวจสอบสิทธิ์การเผยแพร่ Web App"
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
    throw new Error(
      "ข้อมูลตอบกลับจาก Google Drive Bridge ไม่ใช่รูปแบบ JSON ที่ถูกต้อง"
    );
  }

  if (parsed.ok === false || parsed.success === false || parsed.error) {
    console.error("[drive-bridge] Bridge returned error:", parsed);
    throw new Error(
      parsed.error ?? parsed.message ?? "Google Drive Bridge ดำเนินการไม่สำเร็จ"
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
