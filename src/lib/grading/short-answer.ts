const DECIMAL_REGEX = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;
const FRACTION_REGEX = /^([+-]?\d+(?:\.\d+)?)\s*\/\s*([+-]?\d+(?:\.\d+)?)$/;
const NUMERIC_TOLERANCE = 1e-6;

/**
 * Parses a numeric string (integer, decimal, or simple fraction a/b) into a finite number.
 * Returns null if the input is not a pure numeric or fraction expression.
 */
export function parseMathNumber(raw: string): number | null {
  const compact = raw.trim().replace(/\s+/g, "");
  if (!compact) {
    return null;
  }

  if (DECIMAL_REGEX.test(compact)) {
    const value = Number(compact);
    return Number.isFinite(value) ? value : null;
  }

  const fractionMatch = compact.match(FRACTION_REGEX);
  if (fractionMatch) {
    const numerator = Number(fractionMatch[1]);
    const denominator = Number(fractionMatch[2]);
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
      return null;
    }
    const result = numerator / denominator;
    return Number.isFinite(result) ? result : null;
  }

  return null;
}

function normalizeTextAnswer(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Grades a short-answer / numeric math response against accepted answers.
 * Supports whitespace trimming, case-insensitive text matching,
 * and numeric equivalence (decimals & fractions a/b within 1e-6 tolerance).
 */
export function gradeShortAnswer(studentInput: string, acceptedAnswers: string[]): boolean {
  const normalizedStudent = normalizeTextAnswer(studentInput);
  if (!normalizedStudent) {
    return false;
  }

  const studentNumeric = parseMathNumber(studentInput);

  for (const candidate of acceptedAnswers) {
    const normalizedCandidate = normalizeTextAnswer(candidate);
    if (!normalizedCandidate) {
      continue;
    }

    if (normalizedStudent === normalizedCandidate) {
      return true;
    }

    if (studentNumeric !== null) {
      const candidateNumeric = parseMathNumber(candidate);
      if (
        candidateNumeric !== null &&
        Math.abs(studentNumeric - candidateNumeric) <= NUMERIC_TOLERANCE
      ) {
        return true;
      }
    }
  }

  return false;
}
