import { z } from "zod";

export const CHOICE_IDS = ["a", "b", "c", "d"] as const;
export type ChoiceId = (typeof CHOICE_IDS)[number];

export const questionChoiceSchema = z.object({
  id: z.enum(CHOICE_IDS),
  latex: z.string().trim().min(1, "กรุณากรอกข้อความตัวเลือกให้ครบทุกข้อ"),
});

export const rubricItemSchema = z.object({
  id: z.string().min(1),
  criterion: z.string().trim().min(1, "กรุณาระบุเกณฑ์การให้คะแนน"),
  maxPoints: z.coerce.number().positive("คะแนนเกณฑ์ต้องมากกว่า 0").max(1000),
});

export type RubricItemInput = z.infer<typeof rubricItemSchema>;

export const questionInputSchema = z
  .object({
    topicId: z.string().uuid("กรุณาเลือกหัวข้อบทเรียน"),
    type: z.enum(["mcq", "short", "subjective"]),
    promptLatex: z.string().trim().min(1, "กรุณากรอกโจทย์คณิตศาสตร์"),
    difficultyLevel: z.coerce.number().int().min(1).max(5).default(2),
    choices: z.array(questionChoiceSchema).optional(),
    correctChoiceId: z.enum(CHOICE_IDS).optional(),
    acceptedAnswers: z.array(z.string().trim().min(1)).optional(),
    rubricItems: z.array(rubricItemSchema).optional(),
    solutionLatex: z.string().trim().optional().default(""),
    gradingNotes: z.string().trim().optional().default(""),
    isPracticeEligible: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.type === "mcq") {
      if (!data.choices || data.choices.length !== 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "ข้อสอบปรนัยต้องมีตัวเลือกครบ 4 ข้อ (ก–ง)",
          path: ["choices"],
        });
      }
      if (!data.correctChoiceId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "กรุณาเลือกคำตอบที่ถูกต้อง",
          path: ["correctChoiceId"],
        });
      }
    }

    if (data.type === "short") {
      if (!data.acceptedAnswers || data.acceptedAnswers.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "กรุณาระบุคำตอบที่ถูกต้องอย่างน้อย 1 รูปแบบ",
          path: ["acceptedAnswers"],
        });
      }
    }
  });

export type QuestionInput = z.infer<typeof questionInputSchema>;

export const assessmentItemSchema = z.object({
  questionId: z.string().uuid("รหัสข้อสอบไม่ถูกต้อง"),
  maxScore: z.coerce.number().positive("คะแนนเต็มต่อข้อต้องมากกว่า 0").max(1000),
});

export const assessmentInputSchema = z
  .object({
    classroomId: z.string().uuid("กรุณาเลือกห้องเรียน"),
    title: z.string().trim().min(1, "กรุณากรอกชื่อชุดแบบทดสอบ").max(200),
    description: z.string().trim().max(2000).optional().default(""),
    mode: z.enum(["diagnostic", "practice", "exam"]).default("exam"),
    timeLimitMin: z.number().int().positive("เวลาทำข้อสอบต้องมากกว่า 0 นาที").nullable(),
    openAt: z.string().nullable(),
    closeAt: z.string().nullable(),
    isPublished: z.boolean().default(false),
    resultsReleased: z.boolean().default(false),
    shuffleQuestions: z.boolean().default(false),
    shuffleChoices: z.boolean().default(false),
    trackTabSwitches: z.boolean().default(false),
    items: z.array(assessmentItemSchema).min(1, "กรุณาเลือกโจทย์เข้าชุดอย่างน้อย 1 ข้อ"),
  })
  .superRefine((data, ctx) => {
    if (data.openAt && data.closeAt) {
      const openMs = new Date(data.openAt).getTime();
      const closeMs = new Date(data.closeAt).getTime();
      if (Number.isNaN(openMs) || Number.isNaN(closeMs)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "รูปแบบวันเวลาเปิด–ปิดไม่ถูกต้อง",
          path: ["closeAt"],
        });
        return;
      }
      if (closeMs <= openMs) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "เวลาปิดรับคำตอบต้องอยู่หลังเวลาเปิด",
          path: ["closeAt"],
        });
      }
    }
  });

export type AssessmentInput = z.infer<typeof assessmentInputSchema>;

export const submitAssessmentSchema = z.object({
  assessmentId: z.string().uuid(),
  submissionId: z.string().uuid(),
  answers: z.array(
    z.object({
      questionId: z.string().uuid(),
      choiceId: z.string().optional(),
      textLatex: z.string().optional(),
    })
  ),
});

export type SubmitAssessmentInput = z.infer<typeof submitAssessmentSchema>;
