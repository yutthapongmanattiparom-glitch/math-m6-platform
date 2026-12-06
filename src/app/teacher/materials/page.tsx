import { ResourceManagerClient } from "@/components/resources/resource-manager-client";
import { loadTeacherResourcesPageData } from "@/lib/resources/server-queries";

export const dynamic = "force-dynamic";

export default async function TeacherMaterialsPage() {
  const { isAdmin, resources, topics, classrooms } =
    await loadTeacherResourcesPageData("study_material");

  return (
    <ResourceManagerClient
      category="study_material"
      isAdmin={isAdmin}
      resources={resources}
      topics={topics}
      classrooms={classrooms}
    />
  );
}
