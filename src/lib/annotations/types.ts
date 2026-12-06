import { z } from "zod";

export const annotationPointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

export const annotationStrokeSchema = z.object({
  color: z.string().min(1).max(32),
  width: z.number().min(1).max(20),
  points: z.array(annotationPointSchema).min(1).max(2000),
});

export const answerAnnotationsMapSchema = z.record(
  z.string().min(1),
  z.array(annotationStrokeSchema).max(300)
);

export type AnnotationPoint = z.infer<typeof annotationPointSchema>;
export type AnnotationStroke = z.infer<typeof annotationStrokeSchema>;
export type AnswerAnnotationsMap = z.infer<typeof answerAnnotationsMapSchema>;

export function parseAnnotationsMap(raw: unknown): AnswerAnnotationsMap {
  const parsed = answerAnnotationsMapSchema.safeParse(raw);
  return parsed.success ? parsed.data : {};
}
