import { redirect } from "next/navigation";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { createClient } from "@/lib/supabase/server";

export default async function TeacherLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, school_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    redirect("/login?error=profile_missing");
  }

  if (profile.role !== "teacher" && profile.role !== "admin") {
    redirect("/student/dashboard");
  }

  let pendingQuery = supabase
    .from("submissions")
    .select("id, assessments!inner(classrooms!inner(school_id, teacher_id))", {
      count: "exact",
      head: true,
    })
    .eq("status", "submitted")
    .eq("assessments.classrooms.school_id", profile.school_id);

  if (profile.role === "teacher") {
    pendingQuery = pendingQuery.eq("assessments.classrooms.teacher_id", user.id);
  }

  const [{ data: school }, { count: pendingGradingCount }] = await Promise.all([
    supabase
      .from("schools")
      .select("name")
      .eq("id", profile.school_id)
      .maybeSingle(),
    pendingQuery,
  ]);

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader
        fullName={profile.full_name}
        role={profile.role}
        schoolName={school?.name ?? "โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี"}
        homeHref="/teacher/dashboard"
        pendingGradingCount={pendingGradingCount ?? 0}
      />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
