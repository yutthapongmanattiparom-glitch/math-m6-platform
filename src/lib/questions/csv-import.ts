import type { ChoiceId, QuestionInput } from "@/lib/validations/assessment";

export interface SimpleTopic {
  id: string;
  title: string;
  chapter_order: number;
}

export interface ParsedBulkQuestionRow {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  topicLabel: string;
  data?: QuestionInput;
  rawPrompt: string;
  rawType: string;
  rawChoices?: Array<{ id: ChoiceId; latex: string }>;
  rawAnswer?: string;
  rawSolution?: string;
}

/**
 * RFC-4180 CSV/TSV parser supporting quoted fields, embedded commas/newlines,
 * escaped quotes (""), and UTF-8 BOM.
 */
export function parseDelimitedText(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, "").trim();
  if (!cleaned) return [];

  // Auto-detect tab-separated paste from Excel / Google Sheets
  const firstLine = cleaned.split(/\r?\n/)[0] ?? "";
  const delimiter =
    firstLine.includes("\t") && !firstLine.includes(",") ? "\t" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]!;
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
      i += 1;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.length > 0));
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[\s_-]+/g, "");
}

function findColumnIndex(headers: string[], aliases: string[]): number {
  const normAliases = aliases.map(normalizeHeader);
  return headers.findIndex((h) => normAliases.includes(normalizeHeader(h)));
}

function normalizeQuestionType(raw: string): "mcq" | "short" | "subjective" | null {
  const val = raw.trim().toLowerCase();
  if (val === "mcq" || val === "ปรนัย" || val === "เลือกตอบ") return "mcq";
  if (val === "short" || val === "เติมคำตอบ" || val === "เติมคำ") return "short";
  if (val === "subjective" || val === "อัตนัย" || val === "แสดงวิธีทำ") {
    return "subjective";
  }
  return null;
}

function normalizeChoiceId(raw: string): ChoiceId | null {
  const val = raw.trim().toLowerCase();
  if (val === "a" || val === "ก" || val === "1") return "a";
  if (val === "b" || val === "ข" || val === "2") return "b";
  if (val === "c" || val === "ค" || val === "3") return "c";
  if (val === "d" || val === "ง" || val === "4") return "d";
  return null;
}

export function parseBulkQuestionsCsv(
  rawText: string,
  topics: SimpleTopic[],
  defaultTopicId: string
): ParsedBulkQuestionRow[] {
  const matrix = parseDelimitedText(rawText);
  if (matrix.length < 2) return [];

  const headers = matrix[0]!;
  const dataRows = matrix.slice(1);

  const idxType = findColumnIndex(headers, ["type", "ประเภท", "ประเภทข้อสอบ"]);
  const idxTopic = findColumnIndex(headers, ["topic", "บทเรียน", "หัวข้อ"]);
  const idxDifficulty = findColumnIndex(headers, ["difficulty", "ความยาก", "ระดับความยาก"]);
  const idxPrompt = findColumnIndex(headers, ["prompt", "question", "โจทย์", "คำถาม"]);
  const idxA = findColumnIndex(headers, ["choice_a", "choicea", "a", "ก", "ตัวเลือกก"]);
  const idxB = findColumnIndex(headers, ["choice_b", "choiceb", "b", "ข", "ตัวเลือกข"]);
  const idxC = findColumnIndex(headers, ["choice_c", "choicec", "c", "ค", "ตัวเลือกค"]);
  const idxD = findColumnIndex(headers, ["choice_d", "choiced", "d", "ง", "ตัวเลือกง"]);
  const idxAnswer = findColumnIndex(headers, ["answer", "เฉลย", "คำตอบ"]);
  const idxSolution = findColumnIndex(headers, ["solution", "explanation", "คำอธิบายเฉลย", "วิธีทำ"]);
  const idxRubric = findColumnIndex(headers, ["rubric", "เกณฑ์คะแนน", "เกณฑ์"]);

  const defaultTopic = topics.find((t) => t.id === defaultTopicId) ?? topics[0];

  return dataRows.map((cols, index) => {
    const rowNumber = index + 2;
    const errors: string[] = [];

    const cell = (idx: number) => (idx >= 0 ? (cols[idx] ?? "").trim() : "");

    const rawType = cell(idxType) || "mcq";
    const parsedType = normalizeQuestionType(rawType);
    if (!parsedType) {
      errors.push(`ประเภทข้อสอบ "${rawType}" ไม่ถูกต้อง (ใช้ mcq, short หรือ subjective)`);
    }

    const rawTopic = cell(idxTopic);
    let matchedTopic = defaultTopic;
    if (rawTopic) {
      const found = topics.find(
        (t) =>
          t.title.toLowerCase().includes(rawTopic.toLowerCase()) ||
          String(t.chapter_order) === rawTopic
      );
      if (found) matchedTopic = found;
    }

    if (!matchedTopic) {
      errors.push("ไม่พบหัวข้อบทเรียน");
    }

    const rawDifficulty = cell(idxDifficulty);
    const difficultyNum = rawDifficulty ? Number(rawDifficulty) : 2;
    const difficultyLevel =
      Number.isInteger(difficultyNum) && difficultyNum >= 1 && difficultyNum <= 5
        ? difficultyNum
        : 2;

    const rawPrompt = cell(idxPrompt);
    if (!rawPrompt) {
      errors.push("ยังไม่ได้กรอกโจทย์");
    }

    const rawAnswer = cell(idxAnswer);
    const rawSolution = cell(idxSolution);
    const rawRubric = cell(idxRubric);

    let choices: Array<{ id: ChoiceId; latex: string }> | undefined;
    let correctChoiceId: ChoiceId | undefined;
    let acceptedAnswers: string[] | undefined;
    let rubricItems:
      | Array<{ id: string; criterion: string; maxPoints: number }>
      | undefined;

    if (parsedType === "mcq") {
      const a = cell(idxA);
      const b = cell(idxB);
      const c = cell(idxC);
      const d = cell(idxD);
      choices = [
        { id: "a", latex: a },
        { id: "b", latex: b },
        { id: "c", latex: c },
        { id: "d", latex: d },
      ];
      if (!a || !b || !c || !d) {
        errors.push("ข้อสอบปรนัยต้องมีตัวเลือก ก–ง ครบทั้ง 4 ข้อ");
      }
      const parsedChoice = normalizeChoiceId(rawAnswer);
      if (!parsedChoice) {
        errors.push("เฉลยปรนัยต้องเป็น a, b, c, d หรือ ก, ข, ค, ง");
      } else {
        correctChoiceId = parsedChoice;
      }
    } else if (parsedType === "short") {
      acceptedAnswers = rawAnswer
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (acceptedAnswers.length === 0) {
        errors.push("ข้อสอบเติมคำตอบต้องระบุเฉลยอย่างน้อย 1 ค่า");
      }
    } else if (parsedType === "subjective" && rawRubric) {
      rubricItems = rawRubric
        .split(";")
        .map((part, rIdx) => {
          const [criterionRaw, ptsRaw] = part.split(":");
          const criterion = (criterionRaw ?? "").trim();
          const maxPoints = Number(ptsRaw?.trim() || 1);
          return {
            id: `step-${rIdx + 1}`,
            criterion,
            maxPoints: Number.isFinite(maxPoints) && maxPoints > 0 ? maxPoints : 1,
          };
        })
        .filter((r) => r.criterion.length > 0);
    }

    const valid = errors.length === 0 && Boolean(parsedType) && Boolean(matchedTopic);

    return {
      rowNumber,
      valid,
      errors,
      topicLabel: matchedTopic
        ? `บทที่ ${matchedTopic.chapter_order}: ${matchedTopic.title}`
        : "-",
      rawPrompt,
      rawType,
      rawChoices: choices,
      rawAnswer,
      rawSolution,
      data:
        valid && parsedType && matchedTopic
          ? {
              topicId: matchedTopic.id,
              type: parsedType,
              promptLatex: rawPrompt,
              difficultyLevel,
              choices,
              correctChoiceId,
              acceptedAnswers,
              rubricItems,
              solutionLatex: rawSolution,
              gradingNotes: "",
              isPracticeEligible: false,
            }
          : undefined,
    };
  });
}

export function generateSampleQuestionsCsv(): string {
  const header =
    "type,topic,difficulty,prompt,choice_a,choice_b,choice_c,choice_d,answer,solution,rubric";
  const rows = [
    `mcq,"แคลคูลัส",2,"กำหนดให้ $f(x) = x^3 - 2x + 5$ จงหาอนุพันธ์ $f'(x)$","$3x^2 - 2$","$3x^2 + 2$","$x^2 - 2$","$3x - 2$",a,"ใช้อนุพันธ์พหุนาม $\\frac{d}{dx}(x^n) = nx^{n-1}$ จะได้ $f'(x) = 3x^2 - 2$",`,
    `mcq,"แคลคูลัส",3,"จงหาค่าของ $\\lim_{x \\to 2} \\frac{x^2 - 4}{x - 2}$","$0$","$2$","$4$","หาค่าไม่ได้",c,"แยกตัวประกอบได้ $\\lim_{x \\to 2} (x + 2) = 4$",`,
    `subjective,"แคลคูลัส",4,"จงแสดงวิธีหาพื้นที่ปิดล้อมด้วยเส้นโค้ง $y = 3x^2$ และแกน $X$ จาก $x = 0$ ถึง $x = 2$","","","","","","พื้นที่ $= \\int_{0}^{2} 3x^2 \\, dx = [x^3]_{0}^{2} = 8$ ตารางหน่วย","ตั้งสมการอินทิกรัลจำกัดเขต $\\int_{0}^{2} 3x^2 \\, dx$:2;หาปฏิยานุพันธ์ $x^3$ และแทนค่าขอบเขตถูกต้อง:3"`,
  ];

  return "\uFEFF" + [header, ...rows].join("\r\n");
}
