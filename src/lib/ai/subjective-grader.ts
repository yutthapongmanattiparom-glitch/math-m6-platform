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
    "2. เขียนสัญลักษณ์คณิตศาสตร์ทั้งหมดด้วย KaTeX/LaTeX ภายใน $...$ เท่านั้น",
    "3. หากรูปภาพเบลอ อ่านไม่ออก กลับหัว หรือไม่ใช่ภาพวิธีทำคณิตศาสตร์ ให้ตั้ง confidence เป็น 'low' และระบุคำเตือนชัดเจนใน warning",
    "4. ตอบกลับเป็น JSON object เดียวที่มีฟิลด์ต่อไปนี้เท่านั้น:",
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

  return {
    transcribed_work:
      parsedRaw.transcribed_work.trim() || "ไม่สามารถถอดความวิธีทำได้",
    rubric_scores: normalizedRubricScores,
    suggested_total_score: suggestedTotal,
    suggested_feedback:
      parsedRaw.suggested_feedback.trim() ||
      "กรุณาตรวจสอบรายละเอียดวิธีทำและคะแนนเพิ่มเติม",
    confidence: parsedRaw.confidence,
    warning: warnings.length > 0 ? warnings.join(" • ") : null,
  };
}
