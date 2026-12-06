import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  deleteAnswerImageFromDrive,
  uploadAnswerImageToDrive,
} from "@/lib/storage/drive-bridge";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_IMAGES_PER_QUESTION = 3;
const GRACE_PERIOD_MS = 30_000;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const idsSchema = z.object({
  submissionId: z.string().uuid(),
  questionId: z.string().uuid(),
});

const deleteSchema = z.object({
  submissionId: z.string().uuid(),
  questionId: z.string().uuid(),
  fileId: z.string().min(1),
});

function parseImageKeys(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.length > 0);
}

function sanitizeDriveSegment(text: string): string {
  return text
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

function sanitizeFileToken(text: string): string {
  return text
    .replace(/[\\/:*?"<>|]/g, "")
    .trim()
    .replace(/\s+/g, "_");
}

function getExtensionFromMime(mimeType: string): string {
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return "jpg";
  }
}

async function verifyActiveStudentSubmission(
  submissionId: string,
  questionId: string
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่", status: 401 as const };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, school_id, role, full_name, student_no, classroom_seat_no")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "student") {
    return { error: "เฉพาะนักเรียนเท่านั้นที่สามารถอัปโหลดรูปคำตอบได้", status: 403 as const };
  }

  const { data: submission } = await supabase
    .from("submissions")
    .select("id, assessment_id, student_id, status, started_at")
    .eq("id", submissionId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!submission) {
    return { error: "ไม่พบรายการทำแบบทดสอบของคุณ", status: 404 as const };
  }

  if (submission.status !== "in_progress") {
    return { error: "แบบทดสอบนี้ถูกส่งแล้ว ไม่สามารถแก้ไขรูปคำตอบได้", status: 400 as const };
  }

  const { data: assessment } = await supabase
    .from("assessments")
    .select("id, title, classroom_id, is_published, open_at, close_at, time_limit_min, classrooms(name)")
    .eq("id", submission.assessment_id)
    .maybeSingle();

  if (!assessment || !assessment.is_published) {
    return { error: "แบบทดสอบนี้ปิดรับคำตอบแล้ว", status: 400 as const };
  }

  const nowMs = Date.now();
  if (assessment.open_at && new Date(assessment.open_at).getTime() > nowMs) {
    return { error: "ยังไม่ถึงเวลาเปิดทำแบบทดสอบ", status: 400 as const };
  }
  if (
    assessment.close_at &&
    new Date(assessment.close_at).getTime() + GRACE_PERIOD_MS < nowMs
  ) {
    return { error: "หมดเวลาส่งคำตอบแล้ว", status: 400 as const };
  }
  if (assessment.time_limit_min) {
    const deadlineMs =
      new Date(submission.started_at).getTime() +
      assessment.time_limit_min * 60_000 +
      GRACE_PERIOD_MS;
    if (deadlineMs < nowMs) {
      return { error: "หมดเวลาทำข้อสอบแล้ว", status: 400 as const };
    }
  }

  const [{ data: assessmentItem }, { data: enrollment }] = await Promise.all([
    supabase
      .from("assessment_questions")
      .select("question_id, order_index, questions(type)")
      .eq("assessment_id", assessment.id)
      .eq("question_id", questionId)
      .maybeSingle(),
    supabase
      .from("classroom_enrollments")
      .select("seat_no")
      .eq("classroom_id", assessment.classroom_id)
      .eq("student_id", user.id)
      .maybeSingle(),
  ]);

  const qType = (assessmentItem?.questions as { type?: string } | null)?.type;
  if (!assessmentItem || qType !== "subjective") {
    return { error: "ข้อสอบนี้ไม่รองรับการอัปโหลดรูปวิธีทำ", status: 400 as const };
  }

  return {
    supabase,
    user,
    profile,
    submission,
    assessment,
    questionOrder: assessmentItem.order_index + 1,
    seatNo: enrollment?.seat_no ?? profile.classroom_seat_no ?? null,
  };
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const parsedIds = idsSchema.safeParse({
      submissionId: formData.get("submissionId"),
      questionId: formData.get("questionId"),
    });

    if (!parsedIds.success) {
      return NextResponse.json(
        { error: "ข้อมูลรหัสการส่งหรือรหัสข้อสอบไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "กรุณาเลือกไฟล์รูปภาพที่ต้องการอัปโหลด" },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "รองรับเฉพาะไฟล์รูปภาพ JPEG, PNG หรือ WebP เท่านั้น" },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB" },
        { status: 400 }
      );
    }

    const auth = await verifyActiveStudentSubmission(
      parsedIds.data.submissionId,
      parsedIds.data.questionId
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { data: existingAnswer } = await auth.supabase
      .from("submission_answers")
      .select("id, answer_json, image_keys_json")
      .eq("submission_id", auth.submission.id)
      .eq("question_id", parsedIds.data.questionId)
      .maybeSingle();

    const currentKeys = parseImageKeys(existingAnswer?.image_keys_json);
    if (currentKeys.length >= MAX_IMAGES_PER_QUESTION) {
      return NextResponse.json(
        { error: `อัปโหลดรูปวิธีทำได้สูงสุด ${MAX_IMAGES_PER_QUESTION} รูปต่อข้อ` },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

    const classroomName =
      (auth.assessment.classrooms as { name?: string } | null)?.name ?? "ห้องเรียน";
    const rawSubfolder = `${sanitizeDriveSegment(classroomName)} - ${sanitizeDriveSegment(auth.assessment.title)}`;
    const subfolder = rawSubfolder.slice(0, 80).trim();

    const imageOrder = currentKeys.length + 1;
    const ext = getExtensionFromMime(file.type);
    const cleanFullName =
      sanitizeFileToken(auth.profile.full_name || "นักเรียน") || "นักเรียน";
    const cleanStudentNo = auth.profile.student_no
      ? sanitizeFileToken(auth.profile.student_no)
      : "";

    const studentPrefix =
      auth.seatNo !== null && auth.seatNo !== undefined
        ? `เลขที่${String(auth.seatNo).padStart(2, "0")}_${cleanFullName}`
        : cleanStudentNo
          ? `${cleanStudentNo}_${cleanFullName}`
          : cleanFullName;

    const generatedFileName = `${studentPrefix}_ข้อ${auth.questionOrder}_รูป${imageOrder}.${ext}`;

    const { fileId } = await uploadAnswerImageToDrive({
      fileName: generatedFileName,
      subfolder,
      mimeType: file.type,
      base64Data,
      schoolId: auth.profile.school_id,
      assessmentId: auth.submission.assessment_id,
      submissionId: auth.submission.id,
      questionId: parsedIds.data.questionId,
    });

    const nextKeys = [...currentKeys, fileId];

    const { data: savedAnswer, error: saveError } = await auth.supabase
      .from("submission_answers")
      .upsert(
        {
          submission_id: auth.submission.id,
          question_id: parsedIds.data.questionId,
          answer_json: existingAnswer?.answer_json ?? {},
          image_keys_json: nextKeys,
        },
        { onConflict: "submission_id,question_id" }
      )
      .select("id, image_keys_json")
      .single();

    if (saveError || !savedAnswer) {
      console.error("[POST /api/uploads/answer-image] DB upsert error:", saveError);
      return NextResponse.json(
        { error: "ไม่สามารถบันทึกรายการรูปภาพลงฐานข้อมูลได้" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      fileId,
      answerId: savedAnswer.id,
      imageKeys: parseImageKeys(savedAnswer.image_keys_json),
    });
  } catch (err) {
    console.error("[POST /api/uploads/answer-image] Unexpected error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "ข้อมูลสำหรับลบรูปภาพไม่ถูกต้อง" },
        { status: 400 }
      );
    }

    const auth = await verifyActiveStudentSubmission(
      parsed.data.submissionId,
      parsed.data.questionId
    );
    if ("error" in auth) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { data: existingAnswer } = await auth.supabase
      .from("submission_answers")
      .select("id, image_keys_json")
      .eq("submission_id", auth.submission.id)
      .eq("question_id", parsed.data.questionId)
      .maybeSingle();

    if (!existingAnswer) {
      return NextResponse.json({ error: "ไม่พบคำตอบของข้อนี้" }, { status: 404 });
    }

    const currentKeys = parseImageKeys(existingAnswer.image_keys_json);
    if (!currentKeys.includes(parsed.data.fileId)) {
      return NextResponse.json(
        { error: "ไม่พบรูปภาพที่ต้องการลบในข้อนี้" },
        { status: 404 }
      );
    }

    const nextKeys = currentKeys.filter((k) => k !== parsed.data.fileId);

    const { error: updateError } = await auth.supabase
      .from("submission_answers")
      .update({ image_keys_json: nextKeys })
      .eq("id", existingAnswer.id);

    if (updateError) {
      console.error("[DELETE /api/uploads/answer-image] DB update error:", updateError);
      return NextResponse.json(
        { error: "ไม่สามารถอัปเดตรายการรูปภาพได้" },
        { status: 500 }
      );
    }

    try {
      await deleteAnswerImageFromDrive(parsed.data.fileId);
    } catch (driveErr) {
      console.warn(
        "[DELETE /api/uploads/answer-image] Drive delete warning:",
        driveErr
      );
    }

    return NextResponse.json({ imageKeys: nextKeys });
  } catch (err) {
    console.error("[DELETE /api/uploads/answer-image] Unexpected error:", err);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการลบรูปภาพ" },
      { status: 500 }
    );
  }
}
