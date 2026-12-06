import "server-only";
import { z } from "zod";

const GEMINI_TIMEOUT_MS = 45_000;
const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export interface RubricCriterionForAI {
  id: string;
  criterion: string;
  maxPoints: number;
}

const rawAiRubricScoreSchema = z.object({
  criterion_id: z.string().optional().default(""),
  label: z.string().optional().default(""),
  suggested_score: z.coerce.number().optional().default(0),
  max_score: z.coerce.number().optional().default(0),
  reason: z.string().optional().default(""),
});

const rawAiResponseSchema = z.object({
  transcribed_work: z.string().optional().default(""),
  rubric_scores: z.array(rawAiRubricScoreSchema).optional().default([]),
  suggested_total_score: z.coerce.number().optional().default(0),
  suggested_feedback: z.string().optional().default(""),
  confidence: z.enum(["high", "medium", "low"]).optional().default("medium"),
  warning: z.string().nullable().optional().default(null),
});

export interface AiRubricScoreDraft {
  criterion_id: string;
  label: string;
  suggested_score: number;
  max_score: number;
  reason: string;
}

export interface AiGradingDraft {
  transcribed_work: string;
  rubric_scores: AiRubricScoreDraft[];
  suggested_total_score: number;
  suggested_feedback: string;
  confidence: "high" | "medium" | "low";
  warning: string | null;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function roundToHalf(val: number): number {
  return Math.round(val * 2) / 2;
}

function extractJsonObject(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

/**
 * Strip LaTeX math delimiters ($...$, $$...$$, \(...\), \[...\]) and convert
 * common LaTeX commands to clean readable plain text for the teacher's feedback textarea.
 */
function formatPlainTextFeedback(raw: string): string {
  let text = raw.trim();
  if (!text) return "";

  // Remove display/inline math delimiters while preserving inner content
  text = text.replace(/\$\$([\s\S]*?)\$\$/g, "$1");
  text = text.replace(/\$([^$\n]+?)\$/g, "$1");
  text = text.replace(/\\\[([\s\S]*?)\\\]/g, "$1");
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, "$1");

  // Convert common LaTeX commands to readable plain text / Unicode
  text = text.replace(/\\(?:d|t)?frac\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)");
  text = text.replace(/\\sqrt\{([^{}]+)\}/g, "√($1)");
  text = text.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]+)\}/g, "$1");
  text = text.replace(/\\left\s*/g, "");
  text = text.replace(/\\right\s*/g, "");

  const symbolMap: Array<[RegExp, string]> = [
    [/\\times\b/g, "×"],
    [/\\cdot\b/g, "·"],
    [/\\div\b/g, "÷"],
    [/\\pm\b/g, "±"],
    [/\\leq?\b/g, "≤"],
    [/\\geq?\b/g, "≥"],
    [/\\neq?\b/g, "≠"],
    [/\\approx\b/g, "≈"],
    [/\\infty\b/g, "∞"],
    [/\\pi\b/g, "π"],
    [/\\theta\b/g, "θ"],
    [/\\alpha\b/g, "α"],
    [/\\beta\b/g, "β"],
    [/\\Delta\b/g, "Δ"],
    [/\\sum\b/g, "Σ"],
    [/\\int\b/g, "∫"],
    [/\\(?:to|rightarrow)\b/g, "→"],
    [/\\Rightarrow\b/g, "⇒"],
    [/\\in\b/g, "∈"],
    [/\\subset\b/g, "⊂"],
    [/\\cup\b/g, "∪"],
    [/\\cap\b/g, "∩"],
    [/\\quad\b/g, " "],
    [/\\[,;:!]/g, " "],
  ];

  for (const [pattern, replacement] of symbolMap) {
    text = text.replace(pattern, replacement);
  }

  // Simplify single-token exponents/subscripts like x^{2} -> x^2
  text = text.replace(/\^\{([A-Za-z0-9+-]+)\}/g, "^$1");
  text = text.replace(/_\{([A-Za-z0-9+-]+)\}/g, "_$1");

  // Remove any leftover stray $ signs and collapse extra spaces (preserve newlines)
  text = text.replace(/\$/g, "");
  text = text.replace(/[ \t]{2,}/g, " ").replace(/ *\n */g, "\n").trim();

  return text;
}

export async function analyzeSubjectiveAnswerWithGemini(params: {
  promptLatex: string;
  solutionLatex: string | null;
  gradingNotes: string | null;
  maxScore: number;
  rubricItems: RubricCriterionForAI[];
  studentText: string;
  images: Array<{ mimeType: string; base64Data: string }>;
}): Promise<AiGradingDraft> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ กรุณาเพิ่มคีย์ในไฟล์ .env.local ก่อนใช้งานผู้ช่วย AI"
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const rubricBlock =
    params.rubricItems.length > 0
      ? params.rubricItems
          .map(
            (r, idx) =>
              `- id: "${r.id}", ขั้นที่ ${idx + 1}: "${r.criterion}" (เต็ม ${r.maxPoints} คะแนน)`
          )
          .join("\n")
      : "ไม่มีเกณฑ์ย่อย (ให้ประเมินภาพรวมวิธีทำและความถูกต้องเทียบกับคะแนนเต็มของข้อ)";

  const systemInstruction = [
    "คุณคือผู้ช่วยครูคณิตศาสตร์ ม.6 สำหรับตรวจข้อสอบอัตนัย (แสดงวิธีทำ) อย่างละเอียดและยุติธรรม",
    "หน้าที่ของคุณคืออ่านลายมือจากรูปภาพ (และ/หรือข้อความที่นักเรียนพิมพ์) เทียบกับโจทย์ เฉลย และเกณฑ์ Rubric แล้วส่งผลวิเคราะห์เป็น JSON ตามโครงสร้างที่กำหนดเท่านั้น",
    "กฎสำคัญ:",
    "1. ใช้ภาษาไทยสุภาพ กระชับ ชี้ให้ชัดเจนว่านักเรียนทำบรรทัดใดถูกต้องและผิดพลาดตรงขั้นตอนใด",
    "2. สำหรับฟิลด์ transcribed_work และ rubric_scores[].reason ให้เขียนสัญลักษณ์คณิตศาสตร์ด้วย KaTeX/LaTeX ภายใน $...$ เพื่อแสดงผลสมการที่สวยงาม",
    "3. สำหรับฟิลด์ suggested_feedback (ความเห็นถึงนักเรียนที่จะนำไปแสดงในกล่องข้อความธรรมดา) ให้เขียนเป็นภาษาไทยที่อ่านง่าย ชัดเจน และห้ามครอบนิพจน์คณิตศาสตร์ด้วยเครื่องหมาย $ หรือ $$ หรือคำสั่ง LaTeX (ให้เขียนแบบข้อความธรรมดา เช่น f'(x) = 3x^2 - 6x - 9 หรือ x = -1, 3)",
    "4. หากรูปภาพเบลอ อ่านไม่ออก กลับหัว หรือไม่ใช่ภาพวิธีทำคณิตศาสตร์ ให้ตั้ง confidence เป็น 'low' และระบุคำเตือนชัดเจนใน warning",
    "5. ตอบกลับเป็น JSON object เดียวที่มีฟิลด์ต่อไปนี้เท่านั้น:",
    '   { "transcribed_work": string, "rubric_scores": [{ "criterion_id": string, "label": string, "suggested_score": number, "max_score": number, "reason": string }], "suggested_total_score": number, "suggested_feedback": string, "confidence": "high" | "medium" | "low", "warning": string | null }',
  ].join("\n");

  const userPromptText = [
    `โจทย์ข้อสอบ (คะแนนเต็ม ${params.maxScore} คะแนน):`,
    params.promptLatex,
    "",
    params.solutionLatex
      ? `เฉลยแนวคิดของครู:\n${params.solutionLatex}`
      : "เฉลยแนวคิดของครู: (ไม่ได้ระบุ)",
    "",
    params.gradingNotes
      ? `หมายเหตุเฉพาะครูผู้ตรวจ:\n${params.gradingNotes}`
      : "",
    "",
    `เกณฑ์การให้คะแนน (Rubric):\n${rubricBlock}`,
    "",
    params.studentText.trim()
      ? `คำตอบข้อความที่นักเรียนพิมพ์:\n${params.studentText.trim()}`
      : "คำตอบข้อความที่นักเรียนพิมพ์: (ไม่มี)",
    "",
    params.images.length > 0
      ? `นักเรียนแนบรูปถ่ายลายมือวิธีทำจำนวน ${params.images.length} แผ่น (แนบมาพร้อมคำขอนี้)`
      : "นักเรียนไม่ได้แนบรูปถ่ายวิธีทำ",
  ]
    .filter(Boolean)
    .join("\n");

  const parts: Array<
    | { text: string }
    | { inline_data: { mime_type: string; data: string } }
  > = [{ text: userPromptText }];

  for (const img of params.images) {
    parts.push({
      inline_data: {
        mime_type: img.mimeType || "image/jpeg",
        data: img.base64Data,
      },
    });
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
      signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    console.error("[subjective-grader] Network or timeout error:", err);
    throw new Error(
      "ไม่สามารถเชื่อมต่อ Google Gemini AI ได้ (หมดเวลาหรือเครือข่ายขัดข้อง) กรุณาลองใหม่อีกครั้ง"
    );
  }

  if (!response.ok) {
    const errSnippet = (await response.text()).slice(0, 400);
    console.error(
      `[subjective-grader] Gemini HTTP ${response.status}:`,
      errSnippet
    );

    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "GEMINI_API_KEY ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งานโมเดลนี้ กรุณาตรวจสอบคีย์ใน .env.local"
      );
    }
    if (response.status === 429) {
      throw new Error(
        "โควตาการเรียกใช้ Gemini AI เต็มชั่วคราว (Rate Limit) กรุณารอสักครู่แล้วลองใหม่"
      );
    }
    throw new Error(
      `Gemini AI ตอบกลับผิดพลาด (HTTP ${response.status}) กรุณาลองใหม่อีกครั้ง`
    );
  }

  let jsonBody: {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  try {
    jsonBody = (await response.json()) as typeof jsonBody;
  } catch (err) {
    console.error("[subjective-grader] Failed to parse Gemini response:", err);
    throw new Error("ไม่สามารถอ่านข้อมูลตอบกลับจาก Gemini AI ได้");
  }

  const rawText =
    jsonBody.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("") ?? "";

  if (!rawText.trim()) {
    throw new Error("Gemini AI ไม่ได้ส่งผลวิเคราะห์กลับมา กรุณาลองใหม่อีกครั้ง");
  }

  let parsedRaw: z.infer<typeof rawAiResponseSchema>;
  try {
    const cleaned = extractJsonObject(rawText);
    const obj = JSON.parse(cleaned);
    parsedRaw = rawAiResponseSchema.parse(obj);
  } catch (err) {
    console.error(
      "[subjective-grader] Invalid AI JSON payload:",
      err,
      rawText.slice(0, 500)
    );
    throw new Error(
      "รูปแบบข้อมูล JSON จาก Gemini AI ไม่สมบูรณ์ กรุณากดลองใหม่อีกครั้ง"
    );
  }

  // Clamp rubric scores & align total score safely against assessment maxScore
  const warnings: string[] = [];
  if (parsedRaw.warning?.trim()) {
    warnings.push(parsedRaw.warning.trim());
  }

  const normalizedRubricScores: AiRubricScoreDraft[] = [];
  let suggestedTotal = clamp(
    roundToHalf(parsedRaw.suggested_total_score),
    0,
    params.maxScore
  );

  if (params.rubricItems.length > 0) {
    let rubricSum = 0;
    let rubricMaxSum = 0;

    for (let i = 0; i < params.rubricItems.length; i += 1) {
      const target = params.rubricItems[i]!;
      rubricMaxSum += target.maxPoints;

      const matched =
        parsedRaw.rubric_scores.find((r) => r.criterion_id === target.id) ??
        parsedRaw.rubric_scores[i];

      const clampedScore = clamp(
        roundToHalf(matched?.suggested_score ?? 0),
        0,
        target.maxPoints
      );
      rubricSum += clampedScore;

      normalizedRubricScores.push({
        criterion_id: target.id,
        label: target.criterion,
        suggested_score: clampedScore,
        max_score: target.maxPoints,
        reason: matched?.reason?.trim() || "ประเมินตามขั้นตอนในคำตอบ",
      });
    }

    if (rubricMaxSum > 0 && Math.abs(rubricMaxSum - params.maxScore) > 0.01) {
      const scaled = roundToHalf((rubricSum / rubricMaxSum) * params.maxScore);
      suggestedTotal = clamp(scaled, 0, params.maxScore);
      warnings.push(
        `คะแนนรวมเกณฑ์ Rubric (${rubricMaxSum}) ไม่ตรงกับคะแนนเต็มของข้อนี้ (${params.maxScore}) ระบบได้ปรับสัดส่วนคะแนนรวมที่เสนอให้แล้ว กรุณาตรวจสอบก่อนบันทึก`
      );
    } else {
      suggestedTotal = clamp(roundToHalf(rubricSum), 0, params.maxScore);
    }
  }

  const cleanedFeedback = formatPlainTextFeedback(parsedRaw.suggested_feedback);

  return {
    transcribed_work:
      parsedRaw.transcribed_work.trim() || "ไม่สามารถถอดความวิธีทำได้",
    rubric_scores: normalizedRubricScores,
    suggested_total_score: suggestedTotal,
    suggested_feedback:
      cleanedFeedback ||
      "กรุณาตรวจสอบรายละเอียดวิธีทำและคะแนนเพิ่มเติม",
    confidence: parsedRaw.confidence,
    warning: warnings.length > 0 ? warnings.join(" • ") : null,
  };
}
