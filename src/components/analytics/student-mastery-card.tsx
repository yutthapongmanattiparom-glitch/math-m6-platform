import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface StudentTopicMasteryItem {
  topicId: string;
  topicTitle: string;
  chapterOrder: number;
  track: "core" | "additional";
  masteryPct: number;
  questionCount: number;
}

interface StudentMasteryCardProps {
  items: StudentTopicMasteryItem[];
}

function getTone(pct: number) {
  if (pct < 60) {
    return {
      barClass: "bg-rose-500 border border-rose-600/30",
      badge: "border-rose-200 bg-rose-50 text-rose-800",
    };
  }
  if (pct < 80) {
    return {
      barClass: "bg-amber-400 border border-amber-500/40",
      badge: "border-amber-200 bg-amber-50 text-amber-800",
    };
  }
  return {
    barClass: "bg-emerald-500 border border-emerald-600/30",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
  };
}

export function StudentMasteryCard({ items }: StudentMasteryCardProps) {
  const needsReviewCount = items.filter((i) => i.masteryPct < 60).length;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <BarChart3 className="h-5 w-5 text-primary" />
            <span>วิเคราะห์ความถนัดรายบทของฉัน</span>
          </CardTitle>
          <CardDescription>
            สรุปความแม่นยำจากแบบทดสอบที่ครูประกาศผลคะแนนแล้ว แยกตามบทเรียน ม.6
          </CardDescription>
        </div>

        {items.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <Link href="/student/mistakes">
              <Button variant="outline" size="sm">
                <RotateCcw className="h-3.5 w-3.5" />
                ทบทวนข้อผิด
              </Button>
            </Link>
            <Link href="/student/lessons">
              <Button variant="secondary" size="sm">
                <BookOpen className="h-3.5 w-3.5" />
                ทบทวนบทเรียน
              </Button>
            </Link>
          </div>
        ) : null}
      </CardHeader>

      <CardContent>
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed py-10 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div className="max-w-md space-y-1">
              <p className="text-sm font-semibold text-foreground">
                ยังไม่มีข้อมูลวิเคราะห์ความถนัดรายบท
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                เมื่อคุณทำแบบฝึกหัดหรือแบบทดสอบและครูประกาศผลคะแนนแล้ว
                ระบบจะสรุปจุดแข็งและบทเรียนที่ควรทบทวนเพิ่มเติมให้ที่นี่โดยอัตโนมัติ
              </p>
            </div>
            <Link href="/student/assessments" className="mt-1">
              <Button size="sm">
                <span>ไปหน้าแบบทดสอบ</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {needsReviewCount > 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-rose-200/80 bg-rose-50/60 px-3.5 py-2.5 text-xs text-rose-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  มี <strong>{needsReviewCount} บทเรียน</strong>{" "}
                  ที่ความแม่นยำต่ำกว่า 60% แนะนำให้ทบทวนเนื้อหาและโจทย์ที่ตอบผิดเพิ่มเติม
                </span>
              </div>
            ) : null}

            <div className="space-y-4">
              {items.map((item) => {
                const tone = getTone(item.masteryPct);
                const needsReview = item.masteryPct < 60;

                return (
                  <div key={item.topicId} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">
                          บทที่ {item.chapterOrder}: {item.topicTitle}
                        </span>
                        <Badge variant="outline" className="text-[11px]">
                          {item.track === "core" ? "พื้นฐาน" : "เพิ่มเติม"}
                        </Badge>
                        {needsReview ? (
                          <Badge
                            variant="outline"
                            className="border-rose-200 bg-rose-50 text-[11px] text-rose-800"
                          >
                            ควรทบทวนเพิ่มเติม
                          </Badge>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2 text-xs tabular-nums">
                        <span className="text-muted-foreground">
                          ({item.questionCount} ข้อ)
                        </span>
                        <Badge
                          variant="outline"
                          className={cn("font-bold", tone.badge)}
                        >
                          {item.masteryPct}%
                        </Badge>
                      </div>
                    </div>

                    <div
                      className="h-4 w-full overflow-hidden rounded-full bg-slate-200/80"
                      role="progressbar"
                      aria-valuenow={item.masteryPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${item.topicTitle} ความแม่นยำ ${item.masteryPct} เปอร์เซ็นต์`}
                    >
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          tone.barClass
                        )}
                        style={{
                          width: `${Math.min(100, Math.max(item.masteryPct > 0 ? 3 : 0, item.masteryPct))}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
