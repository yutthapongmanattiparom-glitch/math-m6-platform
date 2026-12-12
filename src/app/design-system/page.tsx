import { DesignSystemShowcase } from "@/components/design-system/design-system-showcase";
import { AppShell } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Design System | SKT Math Academic",
  description:
    "Editorial Flowchart & Presentation UI Design System — โรงเรียนสวนกุหลาบวิทยาลัย ธนบุรี",
};

export default async function DesignSystemPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let shellUser = null;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile) {
      shellUser = {
        fullName: profile.full_name,
        role: profile.role,
        homeHref:
          profile.role === "student" ? "/student/dashboard" : "/teacher/dashboard",
      };
    }
  }

  return (
    <AppShell user={shellUser}>
      <DesignSystemShowcase />
    </AppShell>
  );
}
