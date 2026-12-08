import Link from "next/link";
import { ArrowRight, BookOpen, Paperclip, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { parseLessonAttachments } from "@/lib/lessons/lesson-attachments";
import { createClient } from "@/lib/supabase/server";
import type { LessonRow, MathTrack, TopicRow } from "@/types/database";

export default async function StudentLessonsPage() {
  const supabase = await createClient();

  const [{ data: topics }, { data: lessons }] = await Promise.all([
    supabase
      .from("topics")
      .select("*")
      .order("track", { ascending: true })
      .order("chapter_order", { ascending: true }),
    supabase
      .from("lessons")
      .select("*")
      .eq("is_published", true)
      .order("order_index", { ascending: true })
      .order("created_at", { ascending: true }),
  ]);

  const topicList: TopicRow[] = topics ?? [];
  const lessonList: LessonRow[] = lessons ?? [];

  const lessonsByTopic = new Map<string, LessonRow[]>();
  for (const lesson of lessonList) {
    const existing = lessonsByTopic.get(lesson.topic_id) ?? [];
    existing.push(lesson);
    lessonsByTopic.set(lesson.topic_id, existing);
  }

  const topicsWithLessons = topicList.filter(
    (topic) => (lessonsByTopic.get(topic.id)?.length ?? 0) > 0
  );

  const groupedByTrack: Record<MathTrack, TopicRow[]> = {
    core: topicsWithLessons.filter((t) => t.track === "core"),
    additional: topicsWithLessons.filter((t) => t.track === "additional"),
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          บทเรียนคณิตศาสตร์ ม.6
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          เลือกบทเรียนเพื่อศึกษาเนื้อหา สมการ รูปภาพ และเอกสารประกอบ
        </p>
      </div>

      {topicsWithLessons.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="flex flex-col items-center gap-3 pt-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <BookOpen className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-slate-900">
                ยังไม่มีบทเรียนที่เผยแพร่ในขณะนี้
              </p>
              <p className="text-sm text-muted-foreground">
                เมื่อครูผู้สอนเผยแพร่บทเรียนแล้ว เนื้อหาจะแสดงที่นี่โดยอัตโนมัติ
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        (["core", "additional"] as const).map((track) => {
          const trackTopics = groupedByTrack[track];
          if (trackTopics.length === 0) return null;

          return (
            <section key={track} className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant={track === "core" ? "secondary" : "default"}>
                  {track === "core" ? "คณิตศาสตร์พื้นฐาน" : "คณิตศาสตร์เพิ่มเติม"}
                </Badge>
                <span className="text-sm text-muted-foreground">
                  ({trackTopics.length} บท)
                </span>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {trackTopics.map((topic) => {
                  const topicLessons = lessonsByTopic.get(topic.id) ?? [];
                  return (
                    <Card key={topic.id}>
                      <CardHeader className="border-b border-border/80 bg-secondary/45 pb-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <CardTitle className="text-lg">
                              บทที่ {topic.chapter_order}: {topic.title}
                            </CardTitle>
                            {topic.ipst_code && (
                              <CardDescription className="mt-1 font-mono text-xs">
                                ตัวชี้วัด: {topic.ipst_code}
                              </CardDescription>
                            )}
                          </div>
                          <Badge variant="outline" className="shrink-0">
                            {topicLessons.length} เรื่อง
                          </Badge>
                        </div>
                      </CardHeader>

                      <CardContent className="divide-y pt-4">
                        {topicLessons.map((lesson) => {
                          const attachmentCount = parseLessonAttachments(
                            lesson.interactive_embeds_json
                          ).length;
                          return (
                            <div
                              key={lesson.id}
                              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                            >
                              <div className="min-w-0 space-y-1">
                                <p className="truncate font-medium text-foreground">
                                  {lesson.title}
                                </p>
                                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                                  {attachmentCount > 0 && (
                                    <span className="inline-flex items-center gap-1">
                                      <Paperclip className="h-3 w-3" />
                                      เอกสารประกอบ ({attachmentCount})
                                    </span>
                                  )}
                                  {lesson.video_url && (
                                    <span className="inline-flex items-center gap-1">
                                      <Video className="h-3 w-3" />
                                      วิดีโอประกอบ
                                    </span>
                                  )}
                                </div>
                              </div>

                              <Link href={`/student/lessons/${lesson.id}`}>
                                <Button variant="secondary" size="sm">
                                  <span>เข้าเรียน</span>
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                              </Link>
                            </div>
                          );
                        })}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
