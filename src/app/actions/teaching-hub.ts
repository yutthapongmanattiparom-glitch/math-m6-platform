"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  calendarEventSchema,
  copyTimetableTermSchema,
  upsertLessonPacingNoteSchema,
  upsertTimetableSlotSchema,
  type CalendarEventInput,
  type CopyTimetableTermInput,
  type UpsertLessonPacingNoteInput,
  type UpsertTimetableSlotInput,
} from "@/lib/validations/teaching-hub";

export interface TeachingHubActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function requireTeacherOrAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่",
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, school_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || (profile.role !== "admin" && profile.role !== "teacher")) {
    return {
      ok: false as const,
      error: "สงวนสิทธิ์เมนูบริหารจัดการงานสอนเฉพาะครูและผู้ดูแลระบบเท่านั้น",
    };
  }

  return {
    ok: true as const,
    supabase,
    userId: user.id,
    role: profile.role as "admin" | "teacher",
    schoolId: profile.school_id,
  };
}

function revalidateHubAndHome() {
  revalidatePath("/teacher/teaching-hub");
  revalidatePath("/");
}

// ---------------------------------------------------------------------------
// Timetable Actions
// ---------------------------------------------------------------------------

export async function upsertTimetableSlotAction(
  input: UpsertTimetableSlotInput
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = upsertTimetableSlotSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลคาบสอนไม่ถูกต้อง",
    };
  }

  const targetTeacherId =
    auth.role === "admin" && parsed.data.teacher_id
      ? parsed.data.teacher_id
      : auth.userId;

  const { error } = await auth.supabase
    .from("teacher_timetable_slots")
    .upsert(
      {
        teacher_id: targetTeacherId,
        academic_term: parsed.data.academic_term,
        day_of_week: parsed.data.day_of_week,
        period_no: parsed.data.period_no,
        subject_code: parsed.data.subject_code,
        subject_name: parsed.data.subject_name,
        room_label: parsed.data.room_label,
        building_room: parsed.data.building_room,
        slot_type: parsed.data.slot_type,
        classroom_id: parsed.data.classroom_id,
        color_tag: parsed.data.color_tag ?? "blue",
      },
      { onConflict: "teacher_id,academic_term,day_of_week,period_no" }
    );

  if (error) {
    console.error("[upsertTimetableSlotAction] Error:", error);
    return { ok: false, error: "ไม่สามารถบันทึกช่องตารางสอนได้" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function deleteTimetableSlotAction(
  slotId: string
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!slotId) return { ok: false, error: "ไม่พบรหัสช่องตารางสอน" };

  let query = auth.supabase
    .from("teacher_timetable_slots")
    .delete()
    .eq("id", slotId);

  if (auth.role !== "admin") {
    query = query.eq("teacher_id", auth.userId);
  }

  const { error } = await query;
  if (error) {
    console.error("[deleteTimetableSlotAction] Error:", error);
    return { ok: false, error: "ไม่สามารถลบช่องตารางสอนได้" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function copyTimetableFromTermAction(
  input: CopyTimetableTermInput
): Promise<TeachingHubActionResult<{ copiedCount: number }>> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = copyTimetableTermSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "กรุณาระบุภาคเรียนต้นทางและปลายทางให้ถูกต้อง" };
  }

  const { source_term, target_term, overwrite } = parsed.data;
  if (source_term === target_term) {
    return { ok: false, error: "ภาคเรียนต้นทางและปลายทางต้องไม่ซ้ำกัน" };
  }

  const { data: sourceSlots, error: fetchError } = await auth.supabase
    .from("teacher_timetable_slots")
    .select("*")
    .eq("teacher_id", auth.userId)
    .eq("academic_term", source_term);

  if (fetchError) {
    console.error("[copyTimetableFromTermAction] Fetch error:", fetchError);
    return { ok: false, error: "ไม่สามารถอ่านข้อมูลตารางสอนภาคเรียนต้นทางได้" };
  }

  if (!sourceSlots || sourceSlots.length === 0) {
    return {
      ok: false,
      error: `ไม่พบข้อมูลตารางสอนของคุณในภาคเรียน ${source_term}`,
    };
  }

  if (overwrite) {
    const { error: deleteErr } = await auth.supabase
      .from("teacher_timetable_slots")
      .delete()
      .eq("teacher_id", auth.userId)
      .eq("academic_term", target_term);

    if (deleteErr) {
      console.error("[copyTimetableFromTermAction] Clear error:", deleteErr);
      return { ok: false, error: "ไม่สามารถล้างตารางปลายทางก่อนคัดลอกได้" };
    }
  }

  const rowsToInsert = sourceSlots.map((slot) => ({
    teacher_id: auth.userId,
    academic_term: target_term,
    day_of_week: slot.day_of_week,
    period_no: slot.period_no,
    subject_code: slot.subject_code,
    subject_name: slot.subject_name,
    room_label: slot.room_label,
    building_room: slot.building_room,
    slot_type: slot.slot_type,
    classroom_id: slot.classroom_id,
    color_tag: slot.color_tag,
  }));

  const { error: upsertErr } = await auth.supabase
    .from("teacher_timetable_slots")
    .upsert(rowsToInsert, {
      onConflict: "teacher_id,academic_term,day_of_week,period_no",
      ignoreDuplicates: !overwrite,
    });

  if (upsertErr) {
    console.error("[copyTimetableFromTermAction] Upsert error:", upsertErr);
    return { ok: false, error: "ไม่สามารถคัดลอกตารางสอนไปยังภาคเรียนใหม่ได้" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true, data: { copiedCount: rowsToInsert.length } };
}

// ---------------------------------------------------------------------------
// Lesson Pacing Notes Actions
// ---------------------------------------------------------------------------

export async function upsertLessonPacingNoteAction(
  input: UpsertLessonPacingNoteInput
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = upsertLessonPacingNoteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลบันทึกการสอนไม่ถูกต้อง",
    };
  }

  const { id, ...fields } = parsed.data;

  if (id) {
    let query = auth.supabase
      .from("teacher_lesson_pacing_notes")
      .update(fields)
      .eq("id", id);

    if (auth.role !== "admin") {
      query = query.eq("teacher_id", auth.userId);
    }

    const { error } = await query;
    if (error) {
      console.error("[upsertLessonPacingNoteAction] Update error:", error);
      return { ok: false, error: "ไม่สามารถอัปเดตบันทึกจุดที่สอนค้างไว้ได้" };
    }
  } else {
    const { error } = await auth.supabase
      .from("teacher_lesson_pacing_notes")
      .insert({
        teacher_id: auth.userId,
        ...fields,
      });

    if (error) {
      console.error("[upsertLessonPacingNoteAction] Insert error:", error);
      return { ok: false, error: "ไม่สามารถบันทึกจุดที่สอนค้างไว้ได้" };
    }
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function deleteLessonPacingNoteAction(
  noteId: string
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  let query = auth.supabase
    .from("teacher_lesson_pacing_notes")
    .delete()
    .eq("id", noteId);

  if (auth.role !== "admin") {
    query = query.eq("teacher_id", auth.userId);
  }

  const { error } = await query;
  if (error) {
    console.error("[deleteLessonPacingNoteAction] Error:", error);
    return { ok: false, error: "ไม่สามารถลบบันทึกการสอนได้" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Teaching Calendar Events Actions
// ---------------------------------------------------------------------------

export async function createCalendarEventAction(
  input: CalendarEventInput
): Promise<TeachingHubActionResult<{ id: string }>> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = calendarEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลกิจกรรมปฏิทินไม่ถูกต้อง",
    };
  }

  if (parsed.data.publish_to_students && auth.role !== "admin") {
    return {
      ok: false,
      error: "สงวนสิทธิ์การเผยแพร่ประกาศขึ้นหน้าแรกเฉพาะผู้ดูแลระบบเท่านั้น",
    };
  }

  const publishFlag = auth.role === "admin" ? parsed.data.publish_to_students : false;

  const { data, error } = await auth.supabase
    .from("teaching_calendar_events")
    .insert({
      created_by: auth.userId,
      updated_by: auth.userId,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      start_time: parsed.data.is_all_day ? null : parsed.data.start_time,
      end_time: parsed.data.is_all_day ? null : parsed.data.end_time,
      is_all_day: parsed.data.is_all_day,
      is_pinned_countdown: parsed.data.is_pinned_countdown,
      publish_to_students: publishFlag,
      announcement_badge: publishFlag ? parsed.data.announcement_badge : null,
      related_url: publishFlag ? parsed.data.related_url : null,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createCalendarEventAction] Error:", error);
    return { ok: false, error: "ไม่สามารถสร้างกิจกรรมในปฏิทินได้" };
  }

  revalidateHubAndHome();
  return { ok: true, data: { id: data.id } };
}

export async function updateCalendarEventAction(
  eventId: string,
  input: CalendarEventInput
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!eventId) return { ok: false, error: "ไม่พบรหัสกิจกรรม" };

  const parsed = calendarEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "ข้อมูลกิจกรรมปฏิทินไม่ถูกต้อง",
    };
  }

  const { data: existing } = await auth.supabase
    .from("teaching_calendar_events")
    .select("id, created_by, category, publish_to_students")
    .eq("id", eventId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "ไม่พบกิจกรรมที่ต้องการแก้ไข" };
  }

  if (
    auth.role !== "admin" &&
    parsed.data.publish_to_students !== existing.publish_to_students
  ) {
    return {
      ok: false,
      error: "สงวนสิทธิ์การเผยแพร่ประกาศขึ้นหน้าแรกเฉพาะผู้ดูแลระบบเท่านั้น",
    };
  }

  const publishFlag =
    auth.role === "admin"
      ? parsed.data.publish_to_students
      : existing.publish_to_students;

  const { error } = await auth.supabase
    .from("teaching_calendar_events")
    .update({
      updated_by: auth.userId,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      start_time: parsed.data.is_all_day ? null : parsed.data.start_time,
      end_time: parsed.data.is_all_day ? null : parsed.data.end_time,
      is_all_day: parsed.data.is_all_day,
      is_pinned_countdown: parsed.data.is_pinned_countdown,
      publish_to_students: publishFlag,
      announcement_badge:
        auth.role === "admin"
          ? publishFlag
            ? parsed.data.announcement_badge
            : null
          : undefined,
      related_url:
        auth.role === "admin"
          ? publishFlag
            ? parsed.data.related_url
            : null
          : undefined,
    })
    .eq("id", eventId);

  if (error) {
    console.error("[updateCalendarEventAction] Error:", error);
    return { ok: false, error: "ไม่สามารถบันทึกการแก้ไขกิจกรรมได้" };
  }

  revalidateHubAndHome();
  return { ok: true };
}

export async function deleteCalendarEventAction(
  eventId: string
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("teaching_calendar_events")
    .delete()
    .eq("id", eventId);

  if (error) {
    console.error("[deleteCalendarEventAction] Error:", error);
    return { ok: false, error: "ไม่สามารถลบกิจกรรมได้" };
  }

  revalidateHubAndHome();
  return { ok: true };
}
