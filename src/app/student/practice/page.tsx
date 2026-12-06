import { redirect } from "next/navigation";
import {
  PracticeCenter,
  type PracticeHistoryRow,
  type PracticeTopicOption,
} from "@/components/student/practice-center";
import { PracticeTimerDoodle } from "@/components/ui/math-illustrations";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function StudentPracticePage() {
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

  if (!profile || profile.role !== "student") {
    redirect("/teacher/dashboard");
  }

  // Count eligible practice questions per topic on server (NO prompts or answer keys leaked)
  const admin = createAdminClient();
  const [{ data: topics }, { data: eligibleRows }, { data: sessions }] =
    await Promise.all([
      supabase
        .from("topics")
        .select("id, title, chapter_order, track")
        .order("chapter_order", { ascending: true }),
      admin
        .from("questions")
        .select("topic_id")
        .eq("is_practice_eligible", true)
        .in("type", ["mcq", "short"])
        .or(`school_id.is.null,school_id.eq.${profile.school_id}`),
      supabase
        .from("practice_sessions")
        .select("id, question_count, score, max_score, time_spent_seconds, created_at")
        .eq("student_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

  const countByTopic = new Map<string, number>();
  for (const row of eligibleRows ?? []) {
    countByTopic.set(row.topic_id, (countByTopic.get(row.topic_id) ?? 0) + 1);
  }

  const topicOptions: PracticeTopicOption[] = (topics ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    chapterOrder: t.chapter_order,
    track: t.track,
    availableCount: countByTopic.get(t.id) ?? 0,
  }));

  const historyRows: PracticeHistoryRow[] = (sessions ?? []).map((s) => ({
    id: s.id,
    questionCount: s.question_count,
    score: Number(s.score),
    maxScore: Number(s.max_score),
    timeSpentSeconds: s.time_spent_seconds,
    createdAt: s.created_at,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            โหมดซ้อมสอบ A-Level คณิตศาสตร์ ม.6
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ฝึกทำโจทย์จับเวลาเสมือนจริง พร้อมเฉลยละเอียดทีละขั้นและบันทึกสถิติการฝึกซ้อม
          </p>
        </div>
        <PracticeTimerDoodle className="hidden h-16 w-auto shrink-0 sm:block" />
      </div>

      <PracticeCenter topics={topicOptions} history={historyRows} />
    </div>
  );
}
