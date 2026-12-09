"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  boardCommentSchema,
  boardPostSchema,
  calendarEventSchema,
  copyTimetableTermSchema,
  upsertLessonPacingNoteSchema,
  upsertTimetableSlotSchema,
  type BoardCommentInput,
  type BoardPostInput,
  type CalendarEventInput,
  type CopyTimetableTermInput,
  type UpsertLessonPacingNoteInput,
  type UpsertTimetableSlotInput,
} from "@/lib/validations/teaching-hub";
import {
  SCHOOL_PERIODS,
  getBangkokDateParts,
} from "@/lib/teaching-hub/constants";
import type { TeacherBoardStatus } from "@/types/database";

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
      error: "เน€เธโฌเน€เธยเน€เธเธเน€เธยเน€เธเธ‘เน€เธยเน€เธเธเน€เธเธเน€เธโ€เน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ เน€เธยเน€เธเธเน€เธเธเน€เธโ€เน€เธเธ’เน€เธโฌเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธเธเน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธย",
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
      error: "เน€เธเธเน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ”เน€เธโ€”เน€เธยเน€เธเธ”เน€เธยเน€เธโฌเน€เธเธเน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ”เน€เธเธเน€เธเธ’เน€เธเธเน€เธยเน€เธเธ‘เน€เธโ€เน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธเธ…เน€เธเธเน€เธยเน€เธเธเน€เธยเน€เธโ€เน€เธเธเน€เธยเน€เธเธ…เน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโฌเน€เธโ€”เน€เธยเน€เธเธ’เน€เธยเน€เธเธ‘เน€เธยเน€เธย",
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
      error: parsed.error.issues[0]?.message ?? "เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ…เน€เธยเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€“เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธย",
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
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธยเน€เธเธ‘เน€เธยเน€เธโ€”เน€เธเธ–เน€เธยเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€ขเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function deleteTimetableSlotAction(
  slotId: string
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  if (!slotId) return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธ‘เน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€ขเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธย" };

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
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธ…เน€เธยเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€ขเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€เน€เธย" };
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
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธเธเน€เธโ€เน€เธเธ’เน€เธเธเน€เธเธเน€เธยเน€เธเธเน€เธย เน€เธเธ’เน€เธยเน€เธโฌเน€เธเธเน€เธเธ•เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€”เน€เธเธ’เน€เธยเน€เธยเน€เธเธ…เน€เธเธเน€เธยเน€เธเธ…เน€เธเธ’เน€เธเธเน€เธโ€”เน€เธเธ’เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€“เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธย" };
  }

  const { source_term, target_term, overwrite } = parsed.data;
  if (source_term === target_term) {
    return { ok: false, error: "เน€เธย เน€เธเธ’เน€เธยเน€เธโฌเน€เธเธเน€เธเธ•เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€”เน€เธเธ’เน€เธยเน€เธยเน€เธเธ…เน€เธเธเน€เธยเน€เธเธ…เน€เธเธ’เน€เธเธเน€เธโ€”เน€เธเธ’เน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธ“เน€เธยเน€เธเธ‘เน€เธย" };
  }

  const { data: sourceSlots, error: fetchError } = await auth.supabase
    .from("teacher_timetable_slots")
    .select("*")
    .eq("teacher_id", auth.userId)
    .eq("academic_term", source_term);

  if (fetchError) {
    console.error("[copyTimetableFromTermAction] Fetch error:", fetchError);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธเน€เธยเน€เธเธ’เน€เธยเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ…เน€เธโ€ขเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธย เน€เธเธ’เน€เธยเน€เธโฌเน€เธเธเน€เธเธ•เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€”เน€เธเธ’เน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  if (!sourceSlots || sourceSlots.length === 0) {
    return {
      ok: false,
      error: `เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ…เน€เธโ€ขเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธโ€เน€เธยเน€เธยเน€เธย เน€เธเธ’เน€เธยเน€เธโฌเน€เธเธเน€เธเธ•เน€เธเธเน€เธย ${source_term}`,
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
      return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธ…เน€เธยเน€เธเธ’เน€เธยเน€เธโ€ขเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธยเน€เธยเน€เธเธ…เน€เธเธ’เน€เธเธเน€เธโ€”เน€เธเธ’เน€เธยเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธ‘เน€เธโ€เน€เธเธ…เน€เธเธเน€เธยเน€เธยเน€เธโ€เน€เธย" };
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
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธยเน€เธเธ‘เน€เธโ€เน€เธเธ…เน€เธเธเน€เธยเน€เธโ€ขเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธเธ‘เน€เธยเน€เธย เน€เธเธ’เน€เธยเน€เธโฌเน€เธเธเน€เธเธ•เน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€เน€เธย" };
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
      error: parsed.error.issues[0]?.message ?? "เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ…เน€เธยเน€เธเธ‘เน€เธยเน€เธโ€”เน€เธเธ–เน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€“เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธย",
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
      return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธเน€เธเธ‘เน€เธยเน€เธโฌเน€เธโ€เน€เธโ€ขเน€เธยเน€เธเธ‘เน€เธยเน€เธโ€”เน€เธเธ–เน€เธยเน€เธยเน€เธเธเน€เธโ€เน€เธโ€”เน€เธเธ•เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธ’เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธโ€เน€เธย" };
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
      return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธยเน€เธเธ‘เน€เธยเน€เธโ€”เน€เธเธ–เน€เธยเน€เธยเน€เธเธเน€เธโ€เน€เธโ€”เน€เธเธ•เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธ’เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธโ€เน€เธย" };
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
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธ…เน€เธยเน€เธยเน€เธเธ‘เน€เธยเน€เธโ€”เน€เธเธ–เน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€เน€เธย" };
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
      error: parsed.error.issues[0]?.message ?? "เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ…เน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธเธ”เน€เธโ€”เน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€“เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธย",
    };
  }

  if (parsed.data.publish_to_students && auth.role !== "admin") {
    return {
      ok: false,
      error: "เน€เธเธเน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ”เน€เธโ€”เน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธโฌเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธเธ–เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธ’เน€เธยเน€เธเธเน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธเธเน€เธยเน€เธโ€เน€เธเธเน€เธยเน€เธเธ…เน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโฌเน€เธโ€”เน€เธยเน€เธเธ’เน€เธยเน€เธเธ‘เน€เธยเน€เธย",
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
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธเน€เธเธเน€เธยเน€เธเธ’เน€เธยเน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธ”เน€เธโ€”เน€เธเธ”เน€เธยเน€เธยเน€เธโ€เน€เธย" };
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

  if (!eventId) return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธ‘เน€เธเธเน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธ" };

  const parsed = calendarEventSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ…เน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธเธ”เน€เธโ€”เน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€“เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธย",
    };
  }

  const { data: existing } = await auth.supabase
    .from("teaching_calendar_events")
    .select("id, created_by, category, publish_to_students")
    .eq("id", eventId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธโ€”เน€เธเธ•เน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธย" };
  }

  if (
    auth.role !== "admin" &&
    parsed.data.publish_to_students !== existing.publish_to_students
  ) {
    return {
      ok: false,
      error: "เน€เธเธเน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ”เน€เธโ€”เน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธโฌเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธเธ–เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธ’เน€เธยเน€เธเธเน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธเธเน€เธยเน€เธโ€เน€เธเธเน€เธยเน€เธเธ…เน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโฌเน€เธโ€”เน€เธยเน€เธเธ’เน€เธยเน€เธเธ‘เน€เธยเน€เธย",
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
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธยเน€เธเธ‘เน€เธยเน€เธโ€”เน€เธเธ–เน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธยเน€เธโ€เน€เธย" };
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
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธ…เน€เธยเน€เธยเน€เธเธ”เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธยเน€เธโ€เน€เธย" };
  }

  revalidateHubAndHome();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Teacher Board Posts & Comments Actions (Phase 2 เนโฌโ€ No Tallying/Counting)
// ---------------------------------------------------------------------------

export async function createBoardPostAction(
  input: BoardPostInput
): Promise<TeachingHubActionResult<{ id: string }>> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = boardPostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ…เน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€“เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธย",
    };
  }

  const { data, error } = await auth.supabase
    .from("teacher_board_posts")
    .insert({
      author_id: auth.userId,
      category: parsed.data.category,
      title: parsed.data.title,
      content: parsed.data.content,
      is_pinned: parsed.data.is_pinned,
      status: "open",
      target_date: parsed.data.target_date,
      day_of_week: parsed.data.day_of_week,
      period_no: parsed.data.period_no,
      subject_code: parsed.data.subject_code,
      room_label: parsed.data.room_label,
      building_room: parsed.data.building_room,
      classroom_id: parsed.data.classroom_id,
      lesson_id: parsed.data.lesson_id,
      attachments: parsed.data.attachments,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error("[createBoardPostAction] Error:", error);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธเน€เธเธเน€เธยเน€เธเธ’เน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true, data: { id: data.id } };
}

export async function updateBoardPostAction(
  postId: string,
  input: BoardPostInput
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = boardPostSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ…เน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€“เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธย",
    };
  }

  const { data: existing } = await auth.supabase
    .from("teacher_board_posts")
    .select("id, author_id")
    .eq("id", postId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธโ€”เน€เธเธ•เน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธย" };
  }

  if (auth.role !== "admin" && existing.author_id !== auth.userId) {
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธโ€เน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธโ€เน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธโฌเน€เธเธเน€เธยเน€เธโฌเน€เธโ€”เน€เธยเน€เธเธ’เน€เธยเน€เธเธ‘เน€เธยเน€เธย" };
  }

  const { error } = await auth.supabase
    .from("teacher_board_posts")
    .update({
      category: parsed.data.category,
      title: parsed.data.title,
      content: parsed.data.content,
      is_pinned: parsed.data.is_pinned,
      target_date: parsed.data.target_date,
      day_of_week: parsed.data.day_of_week,
      period_no: parsed.data.period_no,
      subject_code: parsed.data.subject_code,
      room_label: parsed.data.room_label,
      building_room: parsed.data.building_room,
      classroom_id: parsed.data.classroom_id,
      lesson_id: parsed.data.lesson_id,
      attachments: parsed.data.attachments,
    })
    .eq("id", postId);

  if (error) {
    console.error("[updateBoardPostAction] Error:", error);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธยเน€เธเธ‘เน€เธยเน€เธโ€”เน€เธเธ–เน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function deleteBoardPostAction(
  postId: string
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { data: existing } = await auth.supabase
    .from("teacher_board_posts")
    .select("id, author_id")
    .eq("id", postId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธโ€”เน€เธเธ•เน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธเธ…เน€เธย" };
  }

  if (auth.role !== "admin" && existing.author_id !== auth.userId) {
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธโ€เน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธ…เน€เธยเน€เธยเน€เธโ€เน€เธยเน€เธโฌเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธโฌเน€เธเธเน€เธยเน€เธโฌเน€เธโ€”เน€เธยเน€เธเธ’เน€เธยเน€เธเธ‘เน€เธยเน€เธย" };
  }

  // Clean up any substitute_sync calendar events linked to this post
  await auth.supabase
    .from("teaching_calendar_events")
    .delete()
    .eq("related_post_id", postId)
    .eq("category", "substitute_sync");

  const { error } = await auth.supabase
    .from("teacher_board_posts")
    .delete()
    .eq("id", postId);

  if (error) {
    console.error("[deleteBoardPostAction] Error:", error);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธ…เน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function togglePinBoardPostAction(
  postId: string,
  isPinned: boolean
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { error } = await auth.supabase
    .from("teacher_board_posts")
    .update({ is_pinned: isPinned })
    .eq("id", postId);

  if (error) {
    console.error("[togglePinBoardPostAction] Error:", error);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธโฌเน€เธยเน€เธเธ…เน€เธเธ•เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธโ€“เน€เธเธ’เน€เธยเน€เธเธเน€เธยเน€เธเธ‘เน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธโ€เน€เธยเน€เธโ€เน€เธย" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function claimBoardPostAction(
  postId: string
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { data: post } = await auth.supabase
    .from("teacher_board_posts")
    .select("*")
    .eq("id", postId)
    .maybeSingle();

  if (!post) {
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธโ€”เน€เธเธ•เน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธเธเน€เธเธ‘เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€”เน€เธย" };
  }

  if (
    post.category !== "substitute_request" &&
    post.category !== "swap_request"
  ) {
    return { ok: false, error: "เน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธโ€เน€เธยเน€เธเธ•เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธโ€เน€เธยเน€เธโฌเน€เธยเน€เธเธ”เน€เธโ€เน€เธเธเน€เธเธ‘เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€”เน€เธย" };
  }

  if (post.status !== "open") {
    return { ok: false, error: "เน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธเธ•เน€เธยเน€เธเธเน€เธเธ•เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ‘เน€เธยเน€เธยเน€เธเธ…เน€เธยเน€เธเธเน€เธเธเน€เธเธเน€เธเธ—เน€เธเธเน€เธโ€“เน€เธเธเน€เธยเน€เธยเน€เธเธ”เน€เธโ€เน€เธยเน€เธยเน€เธยเน€เธเธ…เน€เธยเน€เธเธ" };
  }

  const nowIso = new Date().toISOString();
  const { error: updateErr } = await auth.supabase
    .from("teacher_board_posts")
    .update({
      status: "claimed",
      claimed_by: auth.userId,
      claimed_at: nowIso,
    })
    .eq("id", postId)
    .eq("status", "open");

  if (updateErr) {
    console.error("[claimBoardPostAction] Update error:", updateErr);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธยเน€เธโ€เน€เธเธเน€เธเธ‘เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€”เน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  // Automatically create a substitute_sync calendar event for the claiming teacher
  const todayIso = getBangkokDateParts().isoDate;
  const eventDate = post.target_date ?? todayIso;
  const periodMeta = post.period_no
    ? SCHOOL_PERIODS.find((p) => p.periodNo === post.period_no)
    : undefined;

  const startTime = periodMeta
    ? `${periodMeta.startTime.replace(".", ":")}:00`
    : null;
  const endTime = periodMeta
    ? `${periodMeta.endTime.replace(".", ":")}:00`
    : null;

  const syncTitle = [
    post.category === "swap_request" ? "เน€เธยเน€เธเธ…เน€เธยเน€เธยเน€เธเธ’เน€เธยเน€เธเธเน€เธเธเน€เธย:" : "เน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€”เน€เธย:",
    post.room_label ?? post.subject_code ?? post.title,
    post.period_no ? `(เน€เธยเน€เธเธ’เน€เธย ${post.period_no})` : null,
  ]
    .filter(Boolean)
    .join(" ");

  const syncDescParts = [
    post.title,
    post.subject_code ? `เน€เธเธเน€เธเธเน€เธเธ‘เน€เธเธเน€เธเธเน€เธเธ”เน€เธยเน€เธเธ’: ${post.subject_code}` : null,
    post.room_label ? `เน€เธเธเน€เธยเน€เธเธเน€เธยเน€เธโฌเน€เธเธเน€เธเธ•เน€เธเธเน€เธย: ${post.room_label}` : null,
    post.building_room ? `เน€เธเธเน€เธเธ’เน€เธยเน€เธเธ’เน€เธเธ/เน€เธเธเน€เธยเน€เธเธเน€เธย: ${post.building_room}` : null,
  ].filter(Boolean);

  const { error: calErr } = await auth.supabase
    .from("teaching_calendar_events")
    .insert({
      created_by: auth.userId,
      updated_by: auth.userId,
      title: syncTitle.slice(0, 240),
      description: syncDescParts.join(" เนโฌเธ "),
      category: "substitute_sync",
      start_date: eventDate,
      end_date: eventDate,
      start_time: startTime,
      end_time: endTime,
      is_all_day: !startTime,
      is_pinned_countdown: false,
      publish_to_students: false,
      related_post_id: post.id,
    });

  if (calErr) {
    console.error("[claimBoardPostAction] Calendar sync warning:", calErr);
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function unclaimBoardPostAction(
  postId: string
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { data: post } = await auth.supabase
    .from("teacher_board_posts")
    .select("id, author_id, claimed_by, status")
    .eq("id", postId)
    .maybeSingle();

  if (!post) return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธย" };

  const canUnclaim =
    auth.role === "admin" ||
    post.claimed_by === auth.userId ||
    post.author_id === auth.userId;

  if (!canUnclaim) {
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ•เน€เธเธเน€เธเธ”เน€เธโ€”เน€เธยเน€เธเธ”เน€เธยเน€เธเธเน€เธยเน€เธโฌเน€เธเธ…เน€เธเธ”เน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธเธเน€เธเธ‘เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€”เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธเธ•เน€เธย" };
  }

  const { error } = await auth.supabase
    .from("teacher_board_posts")
    .update({
      status: "open",
      claimed_by: null,
      claimed_at: null,
    })
    .eq("id", postId);

  if (error) {
    console.error("[unclaimBoardPostAction] Error:", error);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธเน€เธยเน€เธโฌเน€เธเธ…เน€เธเธ”เน€เธยเน€เธยเน€เธเธ’เน€เธเธเน€เธเธเน€เธเธ‘เน€เธยเน€เธเธเน€เธเธเน€เธยเน€เธยเน€เธโ€”เน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  // Remove the synced substitute calendar event if owned by current user
  await auth.supabase
    .from("teaching_calendar_events")
    .delete()
    .eq("related_post_id", postId)
    .eq("category", "substitute_sync");

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function updateBoardPostStatusAction(
  postId: string,
  status: TeacherBoardStatus
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const { data: post } = await auth.supabase
    .from("teacher_board_posts")
    .select("id, author_id, claimed_by")
    .eq("id", postId)
    .maybeSingle();

  if (!post) return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธย" };

  const canChange =
    auth.role === "admin" ||
    post.author_id === auth.userId ||
    post.claimed_by === auth.userId;

  if (!canChange) {
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ•เน€เธเธเน€เธเธ”เน€เธโ€”เน€เธยเน€เธเธ”เน€เธยเน€เธโฌเน€เธยเน€เธเธ…เน€เธเธ•เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธโ€“เน€เธเธ’เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธเธ•เน€เธย" };
  }

  const updatePayload =
    status === "open"
      ? { status: "open" as const, claimed_by: null, claimed_at: null }
      : { status };

  const { error } = await auth.supabase
    .from("teacher_board_posts")
    .update(updatePayload)
    .eq("id", postId);

  if (error) {
    console.error("[updateBoardPostStatusAction] Error:", error);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธเน€เธเธ‘เน€เธยเน€เธโฌเน€เธโ€เน€เธโ€ขเน€เธเธเน€เธโ€“เน€เธเธ’เน€เธยเน€เธเธเน€เธยเน€เธยเน€เธเธเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function createBoardCommentAction(
  input: BoardCommentInput
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = boardCommentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "เน€เธยเน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธยเน€เธเธเน€เธเธเน€เธโฌเน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธยเน€เธเธเน€เธยเน€เธโ€“เน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธเธเน€เธย",
    };
  }

  const { error } = await auth.supabase
    .from("teacher_board_comments")
    .insert({
      post_id: parsed.data.post_id,
      author_id: auth.userId,
      content: parsed.data.content,
      attachments: parsed.data.attachments,
    });

  if (error) {
    console.error("[createBoardCommentAction] Error:", error);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธเน€เธยเน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธโฌเน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}

export async function deleteBoardCommentAction(
  commentId: string
): Promise<TeachingHubActionResult> {
  const auth = await requireTeacherOrAdmin();
  if (!auth.ok) return { ok: false, error: auth.error };

  let query = auth.supabase
    .from("teacher_board_comments")
    .delete()
    .eq("id", commentId);

  if (auth.role !== "admin") {
    query = query.eq("author_id", auth.userId);
  }

  const { error } = await query;
  if (error) {
    console.error("[deleteBoardCommentAction] Error:", error);
    return { ok: false, error: "เน€เธยเน€เธเธเน€เธยเน€เธเธเน€เธเธ’เน€เธเธเน€เธเธ’เน€เธเธเน€เธโ€“เน€เธเธ…เน€เธยเน€เธยเน€เธเธเน€เธเธเน€เธโฌเน€เธเธเน€เธยเน€เธโ€ขเน€เธยเน€เธยเน€เธโ€เน€เธย" };
  }

  revalidatePath("/teacher/teaching-hub");
  return { ok: true };
}
