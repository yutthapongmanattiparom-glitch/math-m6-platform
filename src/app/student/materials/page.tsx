import { StudentResourceList } from "@/components/resources/student-resource-list";
import { loadStudentResourcesPageData } from "@/lib/resources/server-queries";

export const dynamic = "force-dynamic";

export default async function StudentMaterialsPage() {
  const { resources, topics } =
    await loadStudentResourcesPageData("study_material");

  return (
    <StudentResourceList
      category="study_material"
      resources={resources}
      topics={topics}
    />
  );
}
