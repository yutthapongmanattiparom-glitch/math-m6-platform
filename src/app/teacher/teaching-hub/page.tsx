import { redirect } from "next/navigation";
import {
  TeachingHubShell,
  type TeachingHubTabKey,
} from "@/components/teaching-hub/teaching-hub-shell";
import { createClient } from "@/lib/supabase/server";
import { getTeachingHubData } from "@/lib/teaching-hub/hub-loader";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "บริหารจัดการงานสอน | คณิตศาสตร์ ม.6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
};

const VALID_TABS: ReadonlySet<TeachingHubTabKey> = new Set([
  "overview",
  "timetable",
  "calendar",
  "board",
]);

function parseTab(raw: string | undefined): TeachingHubTabKey {
  if (raw && VALID_TABS.has(raw as TeachingHubTabKey)) {
    return raw as TeachingHubTabKey;
  }
  return "overview";
}

export default async function TeacherTeachingHubPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; term?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/teacher/teaching-hub");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, school_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || (profile.role !== "admin" && profile.role !== "teacher")) {
    redirect("/student/dashboard");
  }

  const resolvedParams = await searchParams;
  const activeTab = parseTab(resolvedParams.tab);

  const hubData = await getTeachingHubData({
    userId: profile.id,
    role: profile.role,
    schoolId: profile.school_id,
    requestedTerm: resolvedParams.term,
  });

  return (
    <TeachingHubShell
      activeTab={activeTab}
      currentUserId={profile.id}
      currentRole={profile.role}
      selectedTerm={hubData.selectedTerm}
      availableTerms={hubData.availableTerms}
      teachers={hubData.teachers}
      classrooms={hubData.classrooms}
      lessons={hubData.lessons}
      timetableSlots={hubData.timetableSlots}
      pacingNotes={hubData.pacingNotes}
      calendarEvents={hubData.calendarEvents}
      boardPosts={hubData.boardPosts}
      boardComments={hubData.boardComments}
      migrationPending={hubData.migrationPending}
    />
  );
}
