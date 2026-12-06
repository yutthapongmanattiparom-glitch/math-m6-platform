import { redirect } from "next/navigation";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { createClient } from "@/lib/supabase/server";

export default async function StudentLayout({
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

  if (profile.role !== "student") {
    redirect("/teacher/dashboard");
  }

  const [{ data: school }, { count: unresolvedMistakesCount }] =
    await Promise.all([
      supabase
        .from("schools")
        .select("name")
        .eq("id", profile.school_id)
        .maybeSingle(),
      supabase
        .from("mistake_bank")
        .select("id", { count: "exact", head: true })
        .eq("student_id", user.id)
        .eq("is_resolved", false),
    ]);

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader
        fullName={profile.full_name}
        role={profile.role}
        schoolName={school?.name ?? "โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี"}
        homeHref="/student/dashboard"
        unresolvedMistakesCount={unresolvedMistakesCount ?? 0}
      />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
