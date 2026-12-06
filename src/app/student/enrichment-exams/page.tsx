import { StudentResourceList } from "@/components/resources/student-resource-list";
import { loadStudentResourcesPageData } from "@/lib/resources/server-queries";

export const dynamic = "force-dynamic";

export default async function StudentEnrichmentExamsPage() {
  const { resources, topics } =
    await loadStudentResourcesPageData("enrichment_exam");

  return (
    <StudentResourceList
      category="enrichment_exam"
      resources={resources}
      topics={topics}
    />
  );
}
