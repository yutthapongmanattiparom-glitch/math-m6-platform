import Link from "next/link";
import { Settings, Wrench } from "lucide-react";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { ToolsDirectory } from "@/components/tools/tools-directory";
import { Button } from "@/components/ui/button";
import { SchoolLogo } from "@/components/ui/school-logo";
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
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-2xs">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E40AF]">
            <Wrench className="h-4 w-4" />
            ศูนย์รวมเครื่องมือเสริมคณิตศาสตร์ ม.6 • โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            เครื่องมืออื่นๆ
          </h1>
          <p className="mt-1.5 max-w-3xl text-base leading-relaxed text-muted-foreground">
            รวบรวมเครื่องมือช่วยเรียนรู้ เครื่องมือช่วยสอน และโปรเจกต์คณิตศาสตร์เสริมที่กำลังพัฒนา
            พร้อมรายละเอียดคุณสมบัติและสถานะความพร้อมใช้งาน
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
    <main className="min-h-screen bg-background text-foreground">
      <div className="border-b border-border bg-card">
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3.5 transition-opacity hover:opacity-90"
          >
            <SchoolLogo size="md" />
            <div className="min-w-0">
              <p className="text-lg font-bold tracking-tight text-foreground">
                คณิตศาสตร์ ม.6
              </p>
              <p className="text-sm text-muted-foreground">
                โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี
              </p>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/"
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              หน้าแรก
            </Link>
            <Link
              href="/about"
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              เกี่ยวกับเรา
            </Link>
            <Link
              href="/tools"
              aria-current="page"
              className="rounded-lg bg-accent px-3 py-2 text-sm font-semibold text-accent-foreground"
            >
              เครื่องมืออื่นๆ
            </Link>
            <Link href="/login">
              <Button variant="outline" size="sm" className="text-sm">
                เข้าสู่ระบบ
              </Button>
            </Link>
          </nav>
        </header>
      </div>

      <div className="mx-auto min-w-0 max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
        {content}
      </div>
    </main>
  );
}
