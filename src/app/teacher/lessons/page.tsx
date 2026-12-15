import Link from "next/link";
import { BookOpen, Edit3, MonitorPlay, Plus } from "lucide-react";
import { CreateTopicDialog } from "@/components/lessons/create-topic-dialog";
import { LessonRowActions } from "@/components/lessons/lesson-row-actions";
import { TopicCardActions } from "@/components/lessons/topic-card-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Toaster } from "@/components/ui/toaster";
import { createClient } from "@/lib/supabase/server";
import type { LessonRow, TopicRow } from "@/types/database";

export default async function TeacherLessonsPage() {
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            จัดการบทเรียนคณิตศาสตร์ ม.6
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            สร้างบทเรียนพร้อมสมการ KaTeX สื่อกราฟโต้ตอบ และเปิดโหมดสอนหน้าห้อง
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CreateTopicDialog />
          <Link href="/teacher/lessons/new">
            <Button>
              <Plus className="h-4 w-4" />
              <span>สร้างบทเรียนใหม่</span>
            </Button>
          </Link>
        </div>
      </div>

      {topicList.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="flex flex-col items-center gap-3 pt-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <BookOpen className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-900">
                ยังไม่มีหัวข้อบทเรียนในระบบ
              </h2>
              <p className="text-sm text-muted-foreground">
                เริ่มต้นด้วยการกดปุ่ม &ldquo;เพิ่มบทเรียน (Topic)&rdquo; เพื่อสร้างบทแรก เช่น แคลคูลัสเบื้องต้น หรือ ลำดับและอนุกรม
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {topicList.map((topic) => {
            const topicLessons = lessonsByTopic.get(topic.id) ?? [];
            const isCore = topic.track === "core";

            return (
              <Card key={topic.id}>
                <CardHeader className="border-b bg-slate-50/60 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={isCore ? "secondary" : "default"}>
                          {isCore ? "พื้นฐาน" : "เพิ่มเติม"}
                        </Badge>
                        {topic.ipst_code && (
                          <Badge variant="outline" className="font-mono text-xs">
                            {topic.ipst_code}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-lg">
                        บทที่ {topic.chapter_order}: {topic.title}
                      </CardTitle>
                    </div>
                    <div className="flex items-center gap-3">
                      <CardDescription>
                        {topicLessons.length} เรื่องย่อย
                      </CardDescription>
                      <TopicCardActions
                        topic={{
                          id: topic.id,
                          title: topic.title,
                          track: topic.track,
                          chapter_order: topic.chapter_order,
                          ipst_code: topic.ipst_code,
                        }}
                        lessonCount={topicLessons.length}
                      />
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-4">
                  {topicLessons.length === 0 ? (
                    <div className="flex flex-col items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-6 text-sm text-muted-foreground sm:flex-row">
                      <span>ยังไม่มีเนื้อหาในบทนี้</span>
                      <Link href={`/teacher/lessons/new?topicId=${topic.id}`}>
                        <Button variant="outline" size="sm">
                          <Plus className="h-3.5 w-3.5" />
                          <span>เพิ่มเรื่องย่อยในบทนี้</span>
                        </Button>
                      </Link>
                    </div>
                  ) : (
                    <div className="divide-y">
                      {topicLessons.map((lesson) => (
                        <div
                          key={lesson.id}
                          className="flex flex-col justify-between gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-medium text-muted-foreground">
                                #{lesson.order_index}
                              </span>
                              <p className="truncate font-medium text-slate-900">
                                {lesson.title}
                              </p>
                              <Badge
                                variant={
                                  lesson.is_published ? "success" : "secondary"
                                }
                              >
                                {lesson.is_published ? "เผยแพร่แล้ว" : "ฉบับร่าง"}
                              </Badge>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link href={`/teacher/lessons/${lesson.id}/present`}>
                              <Button variant="outline" size="sm">
                                <MonitorPlay className="h-3.5 w-3.5" />
                                <span>สอนหน้าห้อง</span>
                              </Button>
                            </Link>
                            <Link href={`/teacher/lessons/${lesson.id}/edit`}>
                              <Button variant="outline" size="sm">
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>แก้ไข</span>
                              </Button>
                            </Link>
                            <LessonRowActions
                              lessonId={lesson.id}
                              lessonTitle={lesson.title}
                              isPublished={lesson.is_published}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <Toaster />
    </div>
  );
}
