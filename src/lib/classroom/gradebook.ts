import type { GradeCategoryKey, GradeSpecialStatus } from "@/types/database";

export interface GradeCategoryConfig {
  key: Exclude<GradeCategoryKey, "extra">;
  label: string;
  max_score: number;
}

export interface GradeScaleEntry {
  grade: string;
  min: number;
}

export interface ClassroomGradeConfigModel {
  academicTerm: number;
  academicYear: number;
  minAttendancePercent: number;
  lateWeight: number;
  excusedCountsAsPresent: boolean;
  categories: GradeCategoryConfig[];
  gradeScale: GradeScaleEntry[];
  showScoresToStudents: boolean;
}

export interface GradeItemModel {
  id: string;
  categoryKey: GradeCategoryKey;
  title: string;
  maxScore: number;
  sortOrder: number;
  linkedAssessmentId: string | null;
}

export interface StudentScoreModel {
  gradeItemId: string;
  studentId: string;
  score: number | null;
  originalScore: number | null;
  isRemedial: boolean;
  sourceType: "manual" | "assignment" | "assessment_import" | "remedial";
  note: string | null;
}

export interface StudentGradeOverrideModel {
  studentId: string;
  specialStatus: GradeSpecialStatus;
  remark: string | null;
}

export const DEFAULT_GRADE_CATEGORIES: GradeCategoryConfig[] = [
  { key: "pre_midterm", label: "เก็บก่อนกลางภาค", max_score: 30 },
  { key: "midterm", label: "สอบกลางภาค", max_score: 20 },
  { key: "pre_final", label: "เก็บก่อนปลายภาค", max_score: 20 },
  { key: "final", label: "สอบปลายภาค", max_score: 30 },
];

export const DEFAULT_GRADE_SCALE: GradeScaleEntry[] = [
  { grade: "4", min: 80 },
  { grade: "3.5", min: 75 },
  { grade: "3", min: 70 },
  { grade: "2.5", min: 65 },
  { grade: "2", min: 60 },
  { grade: "1.5", min: 55 },
  { grade: "1", min: 50 },
  { grade: "0", min: 0 },
];

export const DEFAULT_STANDARD_GRADE_ITEMS: Array<{
  category_key: GradeCategoryKey;
  title: string;
  max_score: number;
  sort_order: number;
}> = [
  {
    category_key: "pre_midterm",
    title: "เก็บก่อนกลางภาค 1",
    max_score: 10,
    sort_order: 1,
  },
  {
    category_key: "pre_midterm",
    title: "เก็บก่อนกลางภาค 2",
    max_score: 10,
    sort_order: 2,
  },
  {
    category_key: "pre_midterm",
    title: "เก็บก่อนกลางภาค 3",
    max_score: 10,
    sort_order: 3,
  },
  {
    category_key: "midterm",
    title: "สอบกลางภาค",
    max_score: 20,
    sort_order: 1,
  },
  {
    category_key: "pre_final",
    title: "เก็บก่อนปลายภาค 1",
    max_score: 10,
    sort_order: 1,
  },
  {
    category_key: "pre_final",
    title: "เก็บก่อนปลายภาค 2",
    max_score: 10,
    sort_order: 2,
  },
  {
    category_key: "final",
    title: "สอบปลายภาค",
    max_score: 30,
    sort_order: 1,
  },
];

export function parseGradeCategories(raw: unknown): GradeCategoryConfig[] {
  if (!Array.isArray(raw)) return DEFAULT_GRADE_CATEGORIES;
  const validKeys = new Set(["pre_midterm", "midterm", "pre_final", "final"]);
  const parsed: GradeCategoryConfig[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "key" in item &&
      "label" in item &&
      "max_score" in item &&
      typeof item.key === "string" &&
      validKeys.has(item.key)
    ) {
      parsed.push({
        key: item.key as Exclude<GradeCategoryKey, "extra">,
        label: String(item.label),
        max_score: Number(item.max_score) || 0,
      });
    }
  }
  return parsed.length === 4 ? parsed : DEFAULT_GRADE_CATEGORIES;
}

export function parseGradeScale(raw: unknown): GradeScaleEntry[] {
  if (!Array.isArray(raw)) return DEFAULT_GRADE_SCALE;
  const parsed: GradeScaleEntry[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "grade" in item &&
      "min" in item
    ) {
      parsed.push({
        grade: String(item.grade),
        min: Number(item.min) || 0,
      });
    }
  }
  if (parsed.length === 0) return DEFAULT_GRADE_SCALE;
  return parsed.sort((a, b) => b.min - a.min);
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export interface StudentGradeComputed {
  studentId: string;
  categoryTotals: Record<GradeCategoryKey, { earned: number; max: number }>;
  totalScore: number;
  maxPossibleScore: number;
  computedGrade: string;
  finalGrade: string;
  specialStatus: GradeSpecialStatus;
  remedialCount: number;
  attendancePercent: number | null;
  attendanceRiskMs: boolean;
}

export function computeStudentGradeSummary(params: {
  studentId: string;
  config: ClassroomGradeConfigModel;
  items: GradeItemModel[];
  scoresByItemId: Map<string, StudentScoreModel>;
  override: StudentGradeOverrideModel | null;
  attendancePercent: number | null;
}): StudentGradeComputed {
  const { studentId, config, items, scoresByItemId, override, attendancePercent } =
    params;

  const categoryTotals: Record<
    GradeCategoryKey,
    { earned: number; max: number }
  > = {
    pre_midterm: { earned: 0, max: 30 },
    midterm: { earned: 0, max: 20 },
    pre_final: { earned: 0, max: 20 },
    final: { earned: 0, max: 30 },
    extra: { earned: 0, max: 0 },
  };

  for (const cat of config.categories) {
    categoryTotals[cat.key] = { earned: 0, max: cat.max_score };
  }

  let remedialCount = 0;

  // Group items by category
  const itemsByCat: Record<GradeCategoryKey, GradeItemModel[]> = {
    pre_midterm: [],
    midterm: [],
    pre_final: [],
    final: [],
    extra: [],
  };

  for (const item of items) {
    itemsByCat[item.categoryKey].push(item);
  }

  // Calculate scaled earned for each of the 4 standard categories
  for (const cat of config.categories) {
    const catItems = itemsByCat[cat.key];
    let rawEarned = 0;
    let rawMax = 0;

    for (const item of catItems) {
      rawMax += item.maxScore;
      const sc = scoresByItemId.get(item.id);
      if (sc) {
        if (sc.isRemedial) remedialCount += 1;
        if (sc.score !== null && Number.isFinite(sc.score)) {
          rawEarned += sc.score;
        }
      }
    }

    let scaledEarned = 0;
    if (rawMax > 0) {
      scaledEarned =
        Math.abs(rawMax - cat.max_score) < 0.001
          ? round2(rawEarned)
          : round2((rawEarned / rawMax) * cat.max_score);
    }

    categoryTotals[cat.key] = {
      earned: scaledEarned,
      max: cat.max_score,
    };
  }

  // Extra category (bonus / additional points)
  let extraEarned = 0;
  let extraMax = 0;
  for (const item of itemsByCat.extra) {
    extraMax += item.maxScore;
    const sc = scoresByItemId.get(item.id);
    if (sc) {
      if (sc.isRemedial) remedialCount += 1;
      if (sc.score !== null && Number.isFinite(sc.score)) {
        extraEarned += sc.score;
      }
    }
  }
  categoryTotals.extra = {
    earned: round2(extraEarned),
    max: round2(extraMax),
  };

  const maxPossibleScore = round2(
    config.categories.reduce((acc, c) => acc + c.max_score, 0)
  );
  const rawTotal = round2(
    categoryTotals.pre_midterm.earned +
      categoryTotals.midterm.earned +
      categoryTotals.pre_final.earned +
      categoryTotals.final.earned +
      categoryTotals.extra.earned
  );
  const totalScore = Math.min(maxPossibleScore > 0 ? maxPossibleScore : 100, rawTotal);

  const sortedScale = [...config.gradeScale].sort((a, b) => b.min - a.min);
  let computedGrade = "0";
  for (const entry of sortedScale) {
    if (totalScore >= entry.min) {
      computedGrade = entry.grade;
      break;
    }
  }

  const specialStatus: GradeSpecialStatus = override?.specialStatus ?? "none";
  const finalGrade =
    specialStatus === "ร" || specialStatus === "มส"
      ? specialStatus
      : computedGrade;

  const attendanceRiskMs =
    attendancePercent !== null &&
    attendancePercent < config.minAttendancePercent;

  return {
    studentId,
    categoryTotals,
    totalScore,
    maxPossibleScore,
    computedGrade,
    finalGrade,
    specialStatus,
    remedialCount,
    attendancePercent,
    attendanceRiskMs,
  };
}

export function getGradeBadgeClass(grade: string): string {
  if (grade === "ร" || grade === "มส" || grade === "0") {
    return "border-rose-200 bg-rose-50 text-rose-800";
  }
  if (grade === "4" || grade === "3.5") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  if (grade === "3" || grade === "2.5") {
    return "border-sky-200 bg-sky-50 text-sky-800";
  }
  return "border-amber-200 bg-amber-50 text-amber-800";
}
