import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createLessonAction } from "@/app/actions/lesson";
import { CreateTopicDialog } from "@/components/lessons/create-topic-dialog";
import { LessonEditor } from "@/components/lessons/lesson-editor";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { TopicRow } from "@/types/database";

interface NewLessonPageProps {
  searchParams: Promise<{
    topicId?: string;
  }>;
}

export default async function NewLessonPage({
  searchParams,
}: NewLessonPageProps) {
  const params = await searchParams;
  const supabase = await createClient();

  const { data: topics } = await supabase
    .from("topics")
    .select("*")
    .order("track", { ascending: true })
    .order("chapter_order", { ascending: true });

  const topicList: TopicRow[] = topics ?? [];

  const preselectedTopic = params.topicId
    ? topicList.find((item) => item.id === params.topicId)
    : undefined;

  const sortedTopics = preselectedTopic
    ? [
        preselectedTopic,
        ...topicList.filter((item) => item.id !== preselectedTopic.id),
      ]
    : topicList;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link href="/teacher/lessons">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 mb-1 text-muted-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>กลับหน้ารวมบทเรียน</span>
            </Button>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            สร้างบทเรียนใหม่
          </h1>
        </div>

        <CreateTopicDialog />
      </div>

      <LessonEditor topics={sortedTopics} action={createLessonAction} />
    </div>
  );
}
