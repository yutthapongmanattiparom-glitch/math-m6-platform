import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MonitorPlay, Video } from "lucide-react";
import { GraphEmbedViewer } from "@/components/lessons/graph-embed-viewer";
import { SafeEmbedFrame } from "@/components/lessons/safe-embed-frame";
import { MathContent } from "@/components/math/math-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { parseInteractiveEmbeds } from "@/lib/math/graph-embed";
import { createClient } from "@/lib/supabase/server";

interface StudentLessonDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function StudentLessonDetailPage({
  params,
}: StudentLessonDetailPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: lesson } = await supabase
    .from("lessons")
    .select("*")
    .eq("id", id)
    .eq("is_published", true)
    .maybeSingle();

  if (!lesson) {
    notFound();
  }

  const { data: topic } = await supabase
    .from("topics")
    .select("title, track, chapter_order, ipst_code")
    .eq("id", lesson.topic_id)
    .maybeSingle();

  const graphEmbeds = parseInteractiveEmbeds(
    lesson.interactive_embeds_json,
    lesson.interactive_embed_url
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link href="/student/lessons">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 text-muted-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>กลับหน้ารายการบทเรียน</span>
          </Button>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {topic && (
            <>
              <Badge variant={topic.track === "core" ? "secondary" : "default"}>
                {topic.track === "core"
                  ? "คณิตศาสตร์พื้นฐาน"
                  : "คณิตศาสตร์เพิ่มเติม"}
              </Badge>
              <span className="text-sm text-muted-foreground">
                บทที่ {topic.chapter_order}: {topic.title}
              </span>
            </>
          )}
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {lesson.title}
        </h1>
      </div>

      <Card>
        <CardContent className="pt-6 sm:px-8 sm:py-8">
          <MathContent
            content={lesson.content_md_latex}
            className="text-base leading-relaxed sm:text-lg"
          />
        </CardContent>
      </Card>

      {graphEmbeds.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MonitorPlay className="h-5 w-5 text-primary" />
              <span>
                กราฟโต้ตอบ (Interactive Graph) ({graphEmbeds.length} รายการ)
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {graphEmbeds.map((embed) => (
              <GraphEmbedViewer key={embed.id} embed={embed} />
            ))}
          </CardContent>
        </Card>
      ) : null}

      {lesson.video_url && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Video className="h-5 w-5 text-primary" />
              <span>วิดีโอประกอบบทเรียน</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SafeEmbedFrame url={lesson.video_url} title={lesson.title} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
