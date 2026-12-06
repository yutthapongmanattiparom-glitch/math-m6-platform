import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MonitorPlay } from "lucide-react";
import { updateLessonAction } from "@/app/actions/lesson";
import { LessonEditor } from "@/components/lessons/lesson-editor";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import type { LessonRow, TopicRow } from "@/types/database";

interface EditLessonPageProps {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    saved?: string;
  }>;
}

export default async function EditLessonPage({
  params,
  searchParams,
}: EditLessonPageProps) {
  const { id } = await params;
  const query = await searchParams;
  const supabase = await createClient();

  const [{ data: lesson }, { data: topics }] = await Promise.all([
    supabase.from("lessons").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("topics")
      .select("*")
      .order("track", { ascending: true })
      .order("chapter_order", { ascending: true }),
  ]);

  if (!lesson) {
    notFound();
  }

  const typedLesson: LessonRow = lesson;
  const topicList: TopicRow[] = topics ?? [];
  const boundUpdateAction = updateLessonAction.bind(null, typedLesson.id);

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
            แก้ไขบทเรียน
          </h1>
        </div>

        <Link href={`/teacher/lessons/${typedLesson.id}/present`}>
          <Button variant="secondary">
            <MonitorPlay className="h-4 w-4" />
            <span>เปิดโหมดสอนหน้าห้อง (Presentation)</span>
          </Button>
        </Link>
      </div>

      <LessonEditor
        topics={topicList}
        initialLesson={typedLesson}
        initialSaved={query.saved === "1"}
        action={boundUpdateAction}
      />
    </div>
  );
}
