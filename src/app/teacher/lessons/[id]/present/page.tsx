import { notFound } from "next/navigation";
import { PresentationViewer } from "@/components/lessons/presentation-viewer";
import { createClient } from "@/lib/supabase/server";

interface PresentLessonPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function PresentLessonPage({
  params,
}: PresentLessonPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: lesson } = await supabase
    .from("lessons")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!lesson) {
    notFound();
  }

  const { data: topic } = await supabase
    .from("topics")
    .select("title, track, chapter_order")
    .eq("id", lesson.topic_id)
    .maybeSingle();

  const trackLabel =
    topic?.track === "core" ? "คณิตศาสตร์พื้นฐาน" : "คณิตศาสตร์เพิ่มเติม";
  const topicTitle = topic
    ? `บทที่ ${topic.chapter_order}: ${topic.title}`
    : "บทเรียน ม.6";

  return (
    <PresentationViewer
      lessonId={lesson.id}
      lessonTitle={lesson.title}
      topicTitle={topicTitle}
      trackLabel={trackLabel}
      contentMdLatex={lesson.content_md_latex}
      interactiveEmbedUrl={lesson.interactive_embed_url}
    />
  );
}
