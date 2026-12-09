import { redirect } from "next/navigation";
import { DashboardHeader } from "@/components/layout/dashboard-header";
import { createClient } from "@/lib/supabase/server";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/admin/about");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, school_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    redirect("/login?error=profile_missing");
  }

  if (profile.role !== "admin") {
    redirect(
      profile.role === "teacher" ? "/teacher/dashboard" : "/student/dashboard"
    );
  }

  const { data: school } = await supabase
    .from("schools")
    .select("name")
    .eq("id", profile.school_id)
    .maybeSingle();

  return (
    <DashboardHeader
      fullName={profile.full_name}
      role={profile.role}
      schoolName={school?.name ?? "โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี"}
      homeHref="/teacher/dashboard"
    >
      {children}
    </DashboardHeader>
  );
}
