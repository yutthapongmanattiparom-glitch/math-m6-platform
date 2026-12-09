import { notFound } from "next/navigation";
import { Pp5PrintClient } from "@/components/classroom/pp5-print-client";
import { loadTeacherClassroomReport } from "@/lib/classroom/report-loader";

export const dynamic = "force-dynamic";

interface TeacherClassroomReportPrintPageProps {
  params: Promise<{ id: string }>;
}

export default async function TeacherClassroomReportPrintPage({
  params,
}: TeacherClassroomReportPrintPageProps) {
  const { id } = await params;
  const loaded = await loadTeacherClassroomReport(id);
  if ("error" in loaded) {
    notFound();
  }

  return <Pp5PrintClient classroomId={id} report={loaded.report} />;
}
