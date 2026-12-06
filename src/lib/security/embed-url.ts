const ALLOWED_EMBED_DOMAINS = [
  "geogebra.org",
  "desmos.com",
  "youtube.com",
  "youtu.be",
  "youtube-nocookie.com",
] as const;

export type EmbedProvider = "geogebra" | "desmos" | "youtube";

export interface EmbedValidationResult {
  valid: boolean;
  embedUrl: string | null;
  provider: EmbedProvider | null;
  error?: string;
}

function matchesDomain(hostname: string, domain: string): boolean {
  const normalized = hostname.toLowerCase();
  return normalized === domain || normalized.endsWith(`.${domain}`);
}

export function isAllowedEmbedHostname(hostname: string): boolean {
  return ALLOWED_EMBED_DOMAINS.some((domain) =>
    matchesDomain(hostname, domain)
  );
}

function extractYouTubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase();

  if (matchesDomain(host, "youtu.be")) {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
  }

  if (
    matchesDomain(host, "youtube.com") ||
    matchesDomain(host, "youtube-nocookie.com")
  ) {
    if (url.pathname === "/watch") {
      const v = url.searchParams.get("v");
      return v && /^[A-Za-z0-9_-]{6,20}$/.test(v) ? v : null;
    }

    const segments = url.pathname.split("/").filter(Boolean);
    if (
      segments.length >= 2 &&
      (segments[0] === "embed" ||
        segments[0] === "shorts" ||
        segments[0] === "live")
    ) {
      const id = segments[1];
      return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
    }
  }

  return null;
}

function normalizeDesmosUrl(url: URL): string {
  const normalized = new URL(url.toString());
  if (!normalized.searchParams.has("embed")) {
    normalized.searchParams.set("embed", "");
  }
  return normalized.toString().replace(/embed=$/, "embed");
}

function normalizeGeoGebraUrl(url: URL): string {
  const segments = url.pathname.split("/").filter(Boolean);

  if (
    segments[0] === "material" &&
    segments[1] === "iframe" &&
    segments[2] === "id" &&
    segments[3]
  ) {
    return url.toString();
  }

  if (
    segments.length >= 2 &&
    (segments[0] === "m" ||
      segments[0] === "graphing" ||
      segments[0] === "classic" ||
      segments[0] === "3d" ||
      segments[0] === "geometry")
  ) {
    const materialId = segments[1];
    if (/^[A-Za-z0-9_-]+$/.test(materialId)) {
      return `https://www.geogebra.org/material/iframe/id/${materialId}`;
    }
  }

  return url.toString();
}

/**
 * Validates an external media URL against the strict domain whitelist
 * and converts standard share links into safe embed URLs.
 */
export function validateAndNormalizeEmbedUrl(
  rawUrl: string | null | undefined
): EmbedValidationResult {
  const trimmed = rawUrl?.trim() ?? "";
  if (!trimmed) {
    return { valid: true, embedUrl: null, provider: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      embedUrl: null,
      provider: null,
      error: "รูปแบบ URL ไม่ถูกต้อง กรุณาระบุลิงก์ที่ขึ้นต้นด้วย https://",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      embedUrl: null,
      provider: null,
      error: "อนุญาตเฉพาะลิงก์ที่ขึ้นต้นด้วย https:// เท่านั้น",
    };
  }

  if (!isAllowedEmbedHostname(parsed.hostname)) {
    return {
      valid: false,
      embedUrl: null,
      provider: null,
      error:
        "อนุญาตเฉพาะลิงก์จาก geogebra.org, desmos.com, youtube.com หรือ youtu.be เท่านั้น",
    };
  }

  if (
    matchesDomain(parsed.hostname, "youtube.com") ||
    matchesDomain(parsed.hostname, "youtu.be") ||
    matchesDomain(parsed.hostname, "youtube-nocookie.com")
  ) {
    const videoId = extractYouTubeVideoId(parsed);
    if (!videoId) {
      return {
        valid: false,
        embedUrl: null,
        provider: null,
        error: "ไม่พบรหัสวิดีโอ YouTube ในลิงก์ที่ระบุ",
      };
    }
    return {
      valid: true,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}`,
      provider: "youtube",
    };
  }

  if (matchesDomain(parsed.hostname, "desmos.com")) {
    return {
      valid: true,
      embedUrl: normalizeDesmosUrl(parsed),
      provider: "desmos",
    };
  }

  return {
    valid: true,
    embedUrl: normalizeGeoGebraUrl(parsed),
    provider: "geogebra",
  };
}
