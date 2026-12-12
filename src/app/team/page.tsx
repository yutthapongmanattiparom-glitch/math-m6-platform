import { AppShell } from "@/components/layout/app-shell";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { TeamShowcaseView } from "@/components/team/team-showcase-view";
import { createClient } from "@/lib/supabase/server";
import { getPublicTeamData } from "@/lib/team/team-data";
import type { UserRole } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "คณะผู้จัดทำ | คณิตศาสตร์ ม.6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  description:
    "แนะนำคณะผู้จัดทำ ครูที่ปรึกษา และทีมพัฒนาแพลตฟอร์มคณิตศาสตร์ ม.6 SKT Math Academic โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
};

export default async function TeamPage() {
  const supabase = await createClient();
  const [
    { content },
    {
      data: { user },
    },
  ] = await Promise.all([getPublicTeamData(), supabase.auth.getUser()]);

  let viewerProfile: {
    fullName: string;
    role: UserRole;
    schoolName: string;
    homeHref: string;
  } | null = null;

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, role, school_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profile) {
      const { data: school } = await supabase
        .from("schools")
        .select("name")
        .eq("id", profile.school_id)
        .maybeSingle();

      viewerProfile = {
        fullName: profile.full_name,
        role: profile.role,
        schoolName: school?.name ?? "โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
        homeHref:
          profile.role === "student" ? "/student/dashboard" : "/teacher/dashboard",
      };
    }
  }

  const isAdmin = viewerProfile?.role === "admin";

  if (viewerProfile) {
    return (
      <DashboardHeader
        fullName={viewerProfile.fullName}
        role={viewerProfile.role}
        schoolName={viewerProfile.schoolName}
        homeHref={viewerProfile.homeHref}
      >
        <div className="mx-auto min-w-0 max-w-6xl">
          <TeamShowcaseView content={content} isAdmin={isAdmin} />
        </div>
      </DashboardHeader>
    );
  }

  return (
    <AppShell schoolName="โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี">
      <div className="mx-auto min-w-0 max-w-6xl">
        <TeamShowcaseView content={content} isAdmin={false} />
      </div>
    </AppShell>
  );
}
