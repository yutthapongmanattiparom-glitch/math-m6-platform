import { z } from "zod";

export type GraphProvider = "desmos" | "geogebra";
export type GraphDisplayMode = "interactive" | "compact";

export interface GraphEmbedItem {
  id: string;
  title: string;
  provider: GraphProvider;
  url: string;
  caption?: string;
  displayMode?: GraphDisplayMode;
}

export interface GraphUrlValidationResult {
  valid: boolean;
  provider: GraphProvider | null;
  embedUrl: string | null;
  originalUrl: string | null;
  warning?: string;
  error?: string;
}

const DESMOS_HOSTS = new Set(["desmos.com", "www.desmos.com"]);
const GEOGEBRA_HOSTS = new Set(["geogebra.org", "www.geogebra.org"]);

// Official GeoGebra iframe flags enabling drag/pan/zoom (sdz), algebra input (ai),
// right-click (rc), reset icon (sri), and fullscreen button (sfsb).
const GEOGEBRA_INTERACTIVE_FLAGS =
  "sfsb/true/smb/false/stb/false/stbh/false/ai/true/asb/false/sri/true/rc/true/ld/false/sdz/true/ctl/false";

function isDesmosBareRootUrl(url: URL): boolean {
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length === 0) return true;
  if (
    segments.length === 1 &&
    (segments[0] === "calculator" ||
      segments[0] === "3d" ||
      segments[0] === "geometry" ||
      segments[0] === "scientific")
  ) {
    return true;
  }
  return false;
}

function getCleanDesmosOriginalUrl(url: URL): string {
  const clean = new URL(url.toString());
  clean.searchParams.delete("embed");
  return clean.toString();
}

function normalizeDesmosUrl(
  url: URL,
  displayMode: GraphDisplayMode = "interactive"
): string {
  const normalized = new URL(url.toString());
  if (displayMode === "compact") {
    if (!normalized.searchParams.has("embed")) {
      normalized.searchParams.set("embed", "");
    }
    return normalized.toString().replace(/embed=$/, "embed");
  }

  // Interactive mode: keep ?embed ONLY if Desmos requires it for iframe; otherwise remove
  normalized.searchParams.delete("embed");
  return normalized.toString();
}

function normalizeGeoGebraUrl(url: URL): string {
  const segments = url.pathname.split("/").filter(Boolean);

  // Already an iframe URL
  if (
    segments[0] === "material" &&
    segments[1] === "iframe" &&
    segments[2] === "id" &&
    segments[3]
  ) {
    const code = segments[3];
    // If bare /material/iframe/id/<code> without flags, append interactive flags
    if (segments.length === 4 && /^[A-Za-z0-9_-]+$/.test(code)) {
      return `https://www.geogebra.org/material/iframe/id/${code}/${GEOGEBRA_INTERACTIVE_FLAGS}`;
    }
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
    const code = segments[1] ?? "";
    if (/^[A-Za-z0-9_-]+$/.test(code)) {
      return `https://www.geogebra.org/material/iframe/id/${code}/${GEOGEBRA_INTERACTIVE_FLAGS}`;
    }
  }

  return url.toString();
}

export function validateAndNormalizeGraphUrl(
  rawUrl: string,
  displayMode: GraphDisplayMode = "interactive"
): GraphUrlValidationResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      valid: false,
      provider: null,
      embedUrl: null,
      originalUrl: null,
      error: "กรุณาวางลิงก์กราฟจาก Desmos หรือ GeoGebra",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      provider: null,
      embedUrl: null,
      originalUrl: null,
      error: "รูปแบบ URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://)",
    };
  }

  if (parsed.protocol !== "https:") {
    return {
      valid: false,
      provider: null,
      embedUrl: null,
      originalUrl: null,
      error: "รองรับเฉพาะลิงก์ที่ปลอดภัยแบบ HTTPS เท่านั้น",
    };
  }

  const host = parsed.hostname.toLowerCase();

  if (DESMOS_HOSTS.has(host)) {
    const isBareRoot = isDesmosBareRootUrl(parsed);
    return {
      valid: true,
      provider: "desmos",
      embedUrl: normalizeDesmosUrl(parsed, displayMode),
      originalUrl: getCleanDesmosOriginalUrl(parsed),
      warning: isBareRoot
        ? "ลิงก์หน้าเครื่องคิดเลขหลักในโหมดฝังจะซ่อนแถบสมการและล็อกแกนกราฟ แนะนำให้กดปุ่ม Share บน Desmos เพื่อนำลิงก์ที่มีรหัสกราฟต่อท้ายมาวาง หรือใช้ GeoGebra หากต้องการให้ลาก/ซูมและพิมพ์สมการได้เต็มรูปแบบในหน้าเว็บ"
        : undefined,
    };
  }

  if (GEOGEBRA_HOSTS.has(host)) {
    return {
      valid: true,
      provider: "geogebra",
      embedUrl: normalizeGeoGebraUrl(parsed),
      originalUrl: parsed.toString(),
    };
  }

  return {
    valid: false,
    provider: null,
    embedUrl: null,
    originalUrl: null,
    error:
      "อนุญาตเฉพาะลิงก์จาก Desmos (desmos.com) หรือ GeoGebra (geogebra.org) เท่านั้น",
  };
}

export const graphEmbedItemSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().trim().min(1, "กรุณาระบุชื่อกราฟ").max(150),
    url: z.string().trim().min(1, "กรุณาระบุลิงก์กราฟ"),
    caption: z.string().trim().max(300).optional().default(""),
    displayMode: z.enum(["interactive", "compact"]).optional().default("interactive"),
  })
  .transform((item, ctx): GraphEmbedItem => {
    const check = validateAndNormalizeGraphUrl(item.url, item.displayMode);
    if (!check.valid || !check.provider || !check.embedUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: check.error ?? "ลิงก์กราฟไม่ถูกต้อง",
        path: ["url"],
      });
      return z.NEVER;
    }

    return {
      id: item.id,
      title: item.title,
      provider: check.provider,
      url: check.embedUrl,
      caption: item.caption,
      displayMode: item.displayMode,
    };
  });

export function parseInteractiveEmbeds(
  rawJson: unknown,
  legacyUrl?: string | null
): GraphEmbedItem[] {
  const list: GraphEmbedItem[] = [];

  if (Array.isArray(rawJson)) {
    for (let i = 0; i < rawJson.length; i += 1) {
      const entry = rawJson[i] as Partial<GraphEmbedItem> | null;
      if (!entry || typeof entry.url !== "string") continue;
      const mode: GraphDisplayMode =
        entry.displayMode === "compact" ? "compact" : "interactive";
      const check = validateAndNormalizeGraphUrl(entry.url, mode);
      if (!check.valid || !check.provider || !check.embedUrl) continue;
      list.push({
        id: entry.id || `graph-${i + 1}`,
        title: entry.title?.trim() || `กราฟโต้ตอบ #${i + 1}`,
        provider: check.provider,
        url: check.embedUrl,
        caption: entry.caption?.trim() || "",
        displayMode: mode,
      });
    }
  }

  if (list.length === 0 && legacyUrl) {
    const check = validateAndNormalizeGraphUrl(legacyUrl, "interactive");
    if (check.valid && check.provider && check.embedUrl) {
      list.push({
        id: "legacy-graph",
        title:
          check.provider === "desmos"
            ? "กราฟโต้ตอบ Desmos"
            : "กราฟโต้ตอบ GeoGebra",
        provider: check.provider,
        url: check.embedUrl,
        caption: "",
        displayMode: "interactive",
      });
    }
  }

  return list;
}
