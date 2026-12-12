import { AppShell } from "@/components/layout/app-shell";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { SiteMapDiagram } from "@/components/sitemap/site-map-diagram";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "แผนผังเว็บไซต์ (Site Map) | SKT Math Academic",
  description:
    "แผนผังโครงสร้างเส้นทางใช้งานทั้งหมดของแพลตฟอร์มคณิตศาสตร์ ม.6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
};

export default async function SiteMapPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  if (viewerProfile) {
    return (
      <DashboardHeader
        fullName={viewerProfile.fullName}
        role={viewerProfile.role}
        schoolName={viewerProfile.schoolName}
        homeHref={viewerProfile.homeHref}
      >
        <SiteMapDiagram />
      </DashboardHeader>
    );
  }

  return (
    <AppShell>
      <SiteMapDiagram />
    </AppShell>
  );
}
