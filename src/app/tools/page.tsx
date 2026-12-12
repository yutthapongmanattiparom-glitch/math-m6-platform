import Link from "next/link";
import { Settings, Wrench } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { DiagramBlockReveal } from "@/components/motion/slide-stage";
import { ToolsDirectory } from "@/components/tools/tools-directory";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { getPublicTools } from "@/lib/tools/tools-loader";
import type { UserRole } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "เครื่องมืออื่นๆ | คณิตศาสตร์ ม.6 โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
  description:
    "ศูนย์รวมเครื่องมือเสริมและโปรเจกต์คณิตศาสตร์ ม.6 สำหรับนักเรียนและครู โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
};

export default async function ToolsPage() {
  const supabase = await createClient();
  const [
    { tools },
    {
      data: { user },
    },
  ] = await Promise.all([getPublicTools(), supabase.auth.getUser()]);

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

  const content = (
    <div className="min-w-0 space-y-6 pb-12">
      {/* Header Card */}
      <DiagramBlockReveal delayMs={0} direction="up">
        <section className="diagram-box-royal flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="min-w-0">
            <div className="decision-block inline-flex items-center gap-2 px-2.5 py-0.5 font-geist text-xs uppercase tracking-wider">
              <Wrench className="h-3.5 w-3.5 text-[#E8C684]" />
              SKT MATH TOOLS DIRECTORY
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1E293B] sm:text-3xl">
              เครื่องมืออื่นๆ
            </h1>
            <p className="mt-1 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">
              ศูนย์รวมเครื่องมือเสริมคณิตศาสตร์ ม.6 และโปรเจกต์ที่กำลังพัฒนา โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
            </p>
          </div>

          {isAdmin ? (
            <Link href="/admin/tools">
              <Button className="min-h-[44px] gap-2 text-sm">
                <Settings className="h-4 w-4" />
                จัดการรายการเครื่องมือ
              </Button>
            </Link>
          ) : null}
        </section>
      </DiagramBlockReveal>

      <ToolsDirectory tools={tools} isAdmin={isAdmin} />
    </div>
  );

  if (viewerProfile) {
    return (
      <DashboardHeader
        fullName={viewerProfile.fullName}
        role={viewerProfile.role}
        schoolName={viewerProfile.schoolName}
        homeHref={viewerProfile.homeHref}
      >
        {content}
      </DashboardHeader>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto min-w-0 max-w-6xl">{content}</div>
    </AppShell>
  );
}
