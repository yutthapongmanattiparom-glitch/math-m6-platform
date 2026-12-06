import { redirect } from "next/navigation";
import {
  TeacherTopicMastery,
  type AnalyticsScoreSlice,
  type AnalyticsStudentOption,
  type AnalyticsTopicInfo,
} from "@/components/analytics/teacher-topic-mastery";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface TeacherAnalyticsPageProps {
  searchParams: Promise<{ classroomId?: string }>;
}

export default async function TeacherAnalyticsPage({
  searchParams,
}: TeacherAnalyticsPageProps) {
  const { classroomId: initialClassroomId } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, school_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || (profile.role !== "teacher" && profile.role !== "admin")) {
    redirect("/student/dashboard");
  }

  let classroomsQuery = supabase
    .from("classrooms")
    .select("id, name")
    .eq("school_id", profile.school_id)
    .eq("is_archived", false)
    .order("created_at", { ascending: false });

  if (profile.role === "teacher") {
    classroomsQuery = classroomsQuery.eq("teacher_id", profile.id);
  }

  const [{ data: classrooms }, { data: topics }] = await Promise.all([
    classroomsQuery,
    supabase
      .from("topics")
      .select("id, title, chapter_order, track")
      .order("chapter_order", { ascending: true }),
  ]);

  const classroomList = classrooms ?? [];
  const classroomIds = classroomList.map((c) => c.id);

  const [{ data: enrollments }, { data: assessments }] = await Promise.all([
    classroomIds.length > 0
      ? supabase
          .from("classroom_enrollments")
          .select(
            "classroom_id, student_id, seat_no, profiles(full_name, classroom_seat_no)"
          )
          .in("classroom_id", classroomIds)
          .eq("status", "active")
      : Promise.resolve({ data: [] }),
    classroomIds.length > 0
      ? supabase
          .from("assessments")
          .select("id, classroom_id")
          .in("classroom_id", classroomIds)
      : Promise.resolve({ data: [] }),
  ]);

  const assessmentList = assessments ?? [];
  const assessmentIds = assessmentList.map((a) => a.id);
  const assessmentClassroomMap = new Map(
    assessmentList.map((a) => [a.id, a.classroom_id])
  );

  const [{ data: assessmentQuestions }, { data: submissions }] =
    await Promise.all([
      assessmentIds.length > 0
        ? supabase
            .from("assessment_questions")
            .select("assessment_id, question_id, max_score, questions(topic_id)")
            .in("assessment_id", assessmentIds)
        : Promise.resolve({ data: [] }),
      assessmentIds.length > 0
        ? supabase
            .from("submissions")
            .select("id, assessment_id, student_id, status")
            .in("assessment_id", assessmentIds)
            .in("status", ["submitted", "ai_graded", "verified"])
        : Promise.resolve({ data: [] }),
    ]);

  const submissionList = submissions ?? [];
  const submissionIds = submissionList.map((s) => s.id);
  const submissionMetaMap = new Map(
    submissionList.map((s) => [
      s.id,
      {
        assessmentId: s.assessment_id,
        studentId: s.student_id,
        classroomId: assessmentClassroomMap.get(s.assessment_id) ?? "",
      },
    ])
  );

  const aqMetaMap = new Map<string, { maxScore: number; topicId: string }>();
  for (const aq of assessmentQuestions ?? []) {
    const q = aq.questions as { topic_id?: string } | null;
    if (!q?.topic_id) continue;
    aqMetaMap.set(`${aq.assessment_id}:${aq.question_id}`, {
      maxScore: Number(aq.max_score),
      topicId: q.topic_id,
    });
  }

  const { data: answers } =
    submissionIds.length > 0
      ? await supabase
          .from("submission_answers")
          .select("submission_id, question_id, auto_score, final_score")
          .in("submission_id", submissionIds)
      : { data: [] };

  const sliceAgg = new Map<string, AnalyticsScoreSlice>();
  for (const ans of answers ?? []) {
    const earnedRaw = ans.final_score ?? ans.auto_score;
    if (earnedRaw === null || earnedRaw === undefined) continue;

    const subMeta = submissionMetaMap.get(ans.submission_id);
    if (!subMeta || !subMeta.classroomId) continue;

    const aqMeta = aqMetaMap.get(`${subMeta.assessmentId}:${ans.question_id}`);
    if (!aqMeta || aqMeta.maxScore <= 0) continue;

    const key = `${subMeta.classroomId}:${subMeta.studentId}:${aqMeta.topicId}`;
    const existing = sliceAgg.get(key) ?? {
      classroomId: subMeta.classroomId,
      studentId: subMeta.studentId,
      topicId: aqMeta.topicId,
      earned: 0,
      max: 0,
      count: 0,
    };
    existing.earned += Number(earnedRaw);
    existing.max += aqMeta.maxScore;
    existing.count += 1;
    sliceAgg.set(key, existing);
  }

  const studentOptions: AnalyticsStudentOption[] = (enrollments ?? []).map(
    (e) => {
      const p = e.profiles as {
        full_name?: string;
        classroom_seat_no?: number | null;
      } | null;
      return {
        classroomId: e.classroom_id,
        studentId: e.student_id,
        seatNo: e.seat_no ?? p?.classroom_seat_no ?? null,
        fullName: p?.full_name ?? "ไม่ระบุชื่อ",
      };
    }
  );

  const topicInfos: AnalyticsTopicInfo[] = (topics ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    chapterOrder: t.chapter_order,
    track: t.track,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          วิเคราะห์ความถนัดรายบทเรียน (Topic Mastery)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          ติดตามระดับความเข้าใจของนักเรียนแต่ละห้องและรายบุคคลแยกตามบทเรียนคณิตศาสตร์ ม.6
        </p>
      </div>

      <TeacherTopicMastery
        classrooms={classroomList}
        students={studentOptions}
        topics={topicInfos}
        slices={Array.from(sliceAgg.values())}
        initialClassroomId={initialClassroomId}
      />
    </div>
  );
}
