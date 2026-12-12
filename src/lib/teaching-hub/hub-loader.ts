import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  compareAcademicTerms,
  generateAcademicTermOptions,
  getDefaultAcademicTerm,
  type BoardCommentRow,
  type BoardPostRow,
  type ClassroomOption,
  type LessonOption,
  type LessonPacingNoteRow,
  type TeacherSummary,
  type TeachingCalendarEventRow,
  type TimetableSlotRow,
} from "@/lib/teaching-hub/constants";

export interface TeachingHubPageData {
  selectedTerm: string;
  availableTerms: string[];
  teachers: TeacherSummary[];
  classrooms: ClassroomOption[];
  lessons: LessonOption[];
  timetableSlots: TimetableSlotRow[];
  pacingNotes: LessonPacingNoteRow[];
  calendarEvents: TeachingCalendarEventRow[];
  boardPosts: BoardPostRow[];
  boardComments: BoardCommentRow[];
  migrationPending: boolean;
}

export async function getTeachingHubData(params: {
  userId: string;
  role: "admin" | "teacher";
  schoolId: string;
  requestedTerm?: string;
}): Promise<TeachingHubPageData> {
  const supabase = await createClient();
  const selectedTerm =
    params.requestedTerm?.trim() || getDefaultAcademicTerm();

  const [
    teachersRes,
    classroomsRes,
    lessonsRes,
    slotsRes,
    termsRes,
    pacingRes,
    eventsRes,
    boardPostsRes,
    boardCommentsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, email")
      .eq("school_id", params.schoolId)
      .in("role", ["admin", "teacher"])
      .order("full_name", { ascending: true }),
    supabase
      .from("classrooms")
      .select("id, name, academic_year, semester, teacher_id")
      .eq("school_id", params.schoolId)
      .eq("is_archived", false)
      .order("name", { ascending: true }),
    supabase
      .from("lessons")
      .select("id, title, is_published")
      .order("order_index", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("teacher_timetable_slots")
      .select("*")
      .eq("academic_term", selectedTerm)
      .order("day_of_week", { ascending: true })
      .order("period_no", { ascending: true }),
    supabase
      .from("teacher_timetable_slots")
      .select("academic_term")
      .eq("teacher_id", params.userId),
    supabase
      .from("teacher_lesson_pacing_notes")
      .select("*")
      .eq("teacher_id", params.userId)
      .eq("academic_term", selectedTerm)
      .order("taught_at", { ascending: false })
      .order("updated_at", { ascending: false }),
    supabase
      .from("teaching_calendar_events")
      .select("*")
      .order("start_date", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("teacher_board_posts")
      .select("*")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(120),
    supabase
      .from("teacher_board_comments")
      .select("*")
      .order("created_at", { ascending: true })
      .limit(500),
  ]);

  const migrationPending = Boolean(
    slotsRes.error?.code === "42P01" ||
      pacingRes.error?.code === "42P01" ||
      eventsRes.error?.code === "42P01" ||
      boardPostsRes.error?.code === "42P01" ||
      boardCommentsRes.error?.code === "42P01"
  );

  const termSet = new Set<string>([
    selectedTerm,
    ...generateAcademicTermOptions(),
  ]);
  for (const row of termsRes.data ?? []) {
    if (row.academic_term) termSet.add(row.academic_term);
  }

  const teachers: TeacherSummary[] = (teachersRes.data ?? [])
    .filter(
      (p): p is { id: string; full_name: string; role: "admin" | "teacher"; email: string } =>
        p.role === "admin" || p.role === "teacher"
    );

  return {
    selectedTerm,
    availableTerms: Array.from(termSet).sort(compareAcademicTerms),
    teachers,
    classrooms: classroomsRes.data ?? [],
    lessons: lessonsRes.data ?? [],
    timetableSlots: slotsRes.data ?? [],
    pacingNotes: pacingRes.data ?? [],
    calendarEvents: eventsRes.data ?? [],
    boardPosts: boardPostsRes.data ?? [],
    boardComments: boardCommentsRes.data ?? [],
    migrationPending,
  };
}

export async function getPublishedHomeAnnouncements(): Promise<
  TeachingCalendarEventRow[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teaching_calendar_events")
    .select("*")
    .eq("publish_to_students", true)
    .order("start_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(5);

  if (error || !data) {
    return [];
  }

  return data;
}
