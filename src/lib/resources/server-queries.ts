import type { TeacherResourceItem } from "@/components/resources/resource-manager-client";
import type { StudentResourceItem } from "@/components/resources/student-resource-list";
import { createClient } from "@/lib/supabase/server";
import type {
  ClassroomRow,
  LearningResourceCategory,
  LearningResourceClassroomRow,
  LearningResourceRow,
  MathTrack,
  TopicRow,
} from "@/types/database";

export async function loadTeacherResourcesPageData(
  category: LearningResourceCategory
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = user
    ? await supabase
        .from("profiles")
        .select("id, school_id, role")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };

  const isAdmin = profile?.role === "admin";

  const [
    { data: resourcesData },
    { data: mappingsData },
    { data: topicsData },
    { data: classroomsData },
  ] = await Promise.all([
    supabase
      .from("learning_resources")
      .select("*")
      .eq("category", category)
      .order("created_at", { ascending: false }),
    supabase.from("learning_resource_classrooms").select("*"),
    supabase
      .from("topics")
      .select("id, title, track, chapter_order")
      .order("track", { ascending: true })
      .order("chapter_order", { ascending: true }),
    supabase
      .from("classrooms")
      .select("id, name, academic_year")
      .order("academic_year", { ascending: false })
      .order("name", { ascending: true }),
  ]);

  const rawResources = (resourcesData ?? []) as LearningResourceRow[];
  const rawMappings = (mappingsData ?? []) as LearningResourceClassroomRow[];
  const rawTopics = (topicsData ?? []) as Pick<
    TopicRow,
    "id" | "title" | "track"
  >[];
  const rawClassrooms = (classroomsData ?? []) as Pick<
    ClassroomRow,
    "id" | "name" | "academic_year"
  >[];

  const topicMap = new Map(rawTopics.map((t) => [t.id, t.title]));
  const classroomMap = new Map(
    rawClassrooms.map((c) => [c.id, `${c.name} (${c.academic_year})`])
  );

  const mappingsByResource = new Map<string, string[]>();
  for (const m of rawMappings) {
    const list = mappingsByResource.get(m.resource_id) ?? [];
    list.push(m.classroom_id);
    mappingsByResource.set(m.resource_id, list);
  }

  const resources: TeacherResourceItem[] = rawResources.map((row) => {
    const cIds = mappingsByResource.get(row.id) ?? [];
    return {
      id: row.id,
      category: row.category,
      title: row.title,
      description: row.description,
      topicId: row.topic_id,
      topicName: row.topic_id ? topicMap.get(row.topic_id) ?? null : null,
      sourceTag: row.source_tag,
      fileSourceType: row.file_source_type,
      fileUrl: row.file_url,
      driveFileId: row.drive_file_id,
      fileName: row.file_name,
      fileMimeType: row.file_mime_type,
      fileSizeBytes: row.file_size_bytes,
      hasSolution: row.has_solution,
      showSolution: row.show_solution,
      solutionSourceType: row.solution_source_type,
      solutionUrl: row.solution_url,
      solutionDriveFileId: row.solution_drive_file_id,
      solutionFileName: row.solution_file_name,
      solutionMimeType: row.solution_mime_type,
      visibilityScope: row.visibility_scope,
      classroomIds: cIds,
      classroomNames: cIds
        .map((id) => classroomMap.get(id))
        .filter((name): name is string => Boolean(name)),
      isPublished: row.is_published,
      createdAt: row.created_at,
    };
  });

  const topics: Array<{ id: string; name: string; track: MathTrack }> =
    rawTopics.map((t) => ({
      id: t.id,
      name: t.title,
      track: t.track,
    }));

  const classrooms = rawClassrooms.map((c) => ({
    id: c.id,
    name: c.name,
    academicYear: c.academic_year,
  }));

  return { isAdmin, resources, topics, classrooms };
}

export async function loadStudentResourcesPageData(
  category: LearningResourceCategory
) {
  const supabase = await createClient();

  const [{ data: resourcesData }, { data: topicsData }] = await Promise.all([
    supabase
      .from("learning_resources")
      .select("*")
      .eq("category", category)
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    supabase
      .from("topics")
      .select("id, title, track, chapter_order")
      .order("track", { ascending: true })
      .order("chapter_order", { ascending: true }),
  ]);

  const rawResources = (resourcesData ?? []) as LearningResourceRow[];
  const rawTopics = (topicsData ?? []) as Pick<
    TopicRow,
    "id" | "title" | "track"
  >[];
  const topicMap = new Map(rawTopics.map((t) => [t.id, t.title]));

  // CRITICAL SECURITY: Strip all solution fields server-side when show_solution === false
  // so no hidden solution URL or Drive ID is ever serialized into HTML/RSC payload.
  const resources: StudentResourceItem[] = rawResources.map((row) => {
    const canRevealSolution = row.has_solution && row.show_solution;
    return {
      id: row.id,
      category: row.category,
      title: row.title,
      description: row.description,
      topicId: row.topic_id,
      topicName: row.topic_id ? topicMap.get(row.topic_id) ?? null : null,
      sourceTag: row.source_tag,
      fileSourceType: row.file_source_type,
      fileUrl: row.file_source_type === "link" ? row.file_url : null,
      fileName: row.file_name,
      fileMimeType: row.file_mime_type,
      hasSolution: row.has_solution,
      showSolution: row.show_solution,
      solutionSourceType: canRevealSolution ? row.solution_source_type : null,
      solutionUrl:
        canRevealSolution && row.solution_source_type === "link"
          ? row.solution_url
          : null,
      solutionFileName: canRevealSolution ? row.solution_file_name : null,
      solutionMimeType: canRevealSolution ? row.solution_mime_type : null,
      createdAt: row.created_at,
    };
  });

  const topics: Array<{ id: string; name: string; track: MathTrack }> =
    rawTopics.map((t) => ({
      id: t.id,
      name: t.title,
      track: t.track,
    }));

  return { resources, topics };
}
