export interface ResourceUrlValidation {
  valid: boolean;
  url: string | null;
  error?: string;
}

export interface ResourcePreviewInfo {
  previewUrl: string;
  openUrl: string;
  renderMode: "iframe" | "image";
}

export function validateSafeHttpsUrl(rawUrl: string): ResourceUrlValidation {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, url: null, error: "กรุณาระบุลิงก์เอกสาร" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      url: null,
      error: "รูปแบบ URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://)",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      url: null,
      error: "อนุญาตเฉพาะลิงก์ที่ปลอดภัยแบบ https:// เท่านั้น",
    };
  }

  return { valid: true, url: parsed.toString() };
}

function extractGoogleDriveFileId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (host !== "drive.google.com" && host !== "docs.google.com") {
    return null;
  }

  const fileMatch = /\/file\/d\/([A-Za-z0-9_-]+)/.exec(url.pathname);
  if (fileMatch?.[1]) {
    return fileMatch[1];
  }

  const idParam = url.searchParams.get("id");
  if (idParam && /^[A-Za-z0-9_-]+$/.test(idParam)) {
    return idParam;
  }

  return null;
}

export function getResourcePreviewInfo(rawUrl: string): ResourcePreviewInfo {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { previewUrl: rawUrl, openUrl: rawUrl, renderMode: "iframe" };
  }

  // Google Drive -> /file/d/<ID>/preview for instant PDF viewing in modal
  const driveId = extractGoogleDriveFileId(parsed);
  if (driveId) {
    return {
      previewUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      openUrl: `https://drive.google.com/file/d/${driveId}/view`,
      renderMode: "iframe",
    };
  }

  // Google Slides -> /presentation/d/<ID>/embed
  const host = parsed.hostname.toLowerCase();
  if (host === "docs.google.com") {
    const slidesMatch = /\/presentation\/d\/([A-Za-z0-9_-]+)/.exec(
      parsed.pathname
    );
    if (slidesMatch?.[1]) {
      return {
        previewUrl: `https://docs.google.com/presentation/d/${slidesMatch[1]}/embed?start=false&loop=false`,
        openUrl: `https://docs.google.com/presentation/d/${slidesMatch[1]}/present`,
        renderMode: "iframe",
      };
    }
  }

  // Canva design share link -> ?embed
  if (
    (host === "canva.com" || host === "www.canva.com") &&
    parsed.pathname.includes("/design/")
  ) {
    const canvaEmbed = new URL(parsed.toString());
    if (!canvaEmbed.searchParams.has("embed")) {
      canvaEmbed.searchParams.set("embed", "");
    }
    return {
      previewUrl: canvaEmbed.toString().replace(/embed=$/, "embed"),
      openUrl: parsed.toString(),
      renderMode: "iframe",
    };
  }

  // Direct image URLs
  if (/\.(png|jpe?g|webp|gif)$/i.test(parsed.pathname)) {
    return {
      previewUrl: parsed.toString(),
      openUrl: parsed.toString(),
      renderMode: "image",
    };
  }

  return {
    previewUrl: parsed.toString(),
    openUrl: parsed.toString(),
    renderMode: "iframe",
  };
}
