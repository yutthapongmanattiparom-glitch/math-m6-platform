import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { QuestionEditor } from "@/components/questions/question-editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function NewQuestionPage() {
  const supabase = await createClient();
  const { data: topics } = await supabase
    .from("topics")
    .select("*")
    .order("chapter_order", { ascending: true });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/teacher/questions">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            กลับคลังข้อสอบ
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">เพิ่มโจทย์ข้อสอบใหม่</h1>
          <p className="text-sm text-muted-foreground">
            รองรับข้อสอบปรนัย (ก–ง) และเติมคำตอบตัวเลข/สั้น
          </p>
        </div>
      </div>

      {!topics || topics.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <p className="text-sm text-muted-foreground">
              กรุณาสร้างหัวข้อบทเรียนในหน้าบทเรียนก่อนเพิ่มโจทย์ข้อสอบ
            </p>
            <Link href="/teacher/lessons" className="mt-4 inline-block">
              <Button variant="outline">ไปหน้าจัดการบทเรียน</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <QuestionEditor topics={topics} />
      )}
    </div>
  );
}
