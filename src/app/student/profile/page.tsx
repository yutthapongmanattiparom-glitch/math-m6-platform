import { redirect } from "next/navigation";
import { StudentProfileDashboard } from "@/components/gamification/student-profile-dashboard";
import { Toaster } from "@/components/ui/toaster";
import { loadStudentProfileDashboard } from "@/lib/gamification/profile-loader";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const data = await loadStudentProfileDashboard();
  if (!data) {
    redirect("/login");
  }

  return (
    <>
      <StudentProfileDashboard data={data} />
      <Toaster />
    </>
  );
}
