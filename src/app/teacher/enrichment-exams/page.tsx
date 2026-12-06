import { ResourceManagerClient } from "@/components/resources/resource-manager-client";
import { loadTeacherResourcesPageData } from "@/lib/resources/server-queries";

export const dynamic = "force-dynamic";

export default async function TeacherEnrichmentExamsPage() {
  const { isAdmin, resources, topics, classrooms } =
    await loadTeacherResourcesPageData("enrichment_exam");

  return (
    <ResourceManagerClient
      category="enrichment_exam"
      isAdmin={isAdmin}
      resources={resources}
      topics={topics}
      classrooms={classrooms}
    />
  );
}
