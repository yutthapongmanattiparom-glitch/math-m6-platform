"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, BarChart3, CheckCircle2, User, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface AnalyticsClassroomOption {
  id: string;
  name: string;
}

export interface AnalyticsStudentOption {
  classroomId: string;
  studentId: string;
  seatNo: number | null;
  fullName: string;
}

export interface AnalyticsTopicInfo {
  id: string;
  title: string;
  chapterOrder: number;
  track: "core" | "additional";
}

export interface AnalyticsScoreSlice {
  classroomId: string;
  studentId: string;
  topicId: string;
  earned: number;
  max: number;
  count: number;
}

interface TeacherTopicMasteryProps {
  classrooms: AnalyticsClassroomOption[];
  students: AnalyticsStudentOption[];
  topics: AnalyticsTopicInfo[];
  slices: AnalyticsScoreSlice[];
  initialClassroomId?: string;
}

function getBarColor(pct: number) {
  if (pct < 50) {
    return {
      barClass: "bg-rose-500 border border-rose-600/30",
      text: "text-rose-700",
      badge: "border-rose-200 bg-rose-50 text-rose-800",
    };
  }
  if (pct < 80) {
    return {
      barClass: "bg-amber-400 border border-amber-500/40",
      text: "text-amber-700",
      badge: "border-amber-200 bg-amber-50 text-amber-800",
    };
  }
  return {
    barClass: "bg-emerald-500 border border-emerald-600/30",
    text: "text-emerald-700",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-800",
  };
}

export function TeacherTopicMastery({
  classrooms,
  students,
  topics,
  slices,
  initialClassroomId,
}: TeacherTopicMasteryProps) {
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(() => {
    if (
      initialClassroomId &&
      classrooms.some((c) => c.id === initialClassroomId)
    ) {
      return initialClassroomId;
    }
    return classrooms[0]?.id ?? "all";
  });
  const [selectedStudentId, setSelectedStudentId] = useState<string>("all");

  const classroomStudents = useMemo(() => {
    const list =
      selectedClassroomId === "all"
        ? students
        : students.filter((s) => s.classroomId === selectedClassroomId);

    // Deduplicate students if "all" classrooms selected
    const seen = new Set<string>();
    return list
      .filter((s) => {
        if (seen.has(s.studentId)) return false;
        seen.add(s.studentId);
        return true;
      })
      .sort((a, b) => (a.seatNo ?? 9999) - (b.seatNo ?? 9999));
  }, [students, selectedClassroomId]);

  const topicMap = useMemo(
    () => new Map(topics.map((t) => [t.id, t])),
    [topics]
  );

  const topicStats = useMemo(() => {
    const agg = new Map<string, { earned: number; max: number; count: number }>();

    for (const slice of slices) {
      if (
        selectedClassroomId !== "all" &&
        slice.classroomId !== selectedClassroomId
      ) {
        continue;
      }
      if (
        selectedStudentId !== "all" &&
        slice.studentId !== selectedStudentId
      ) {
        continue;
      }

      const prev = agg.get(slice.topicId) ?? { earned: 0, max: 0, count: 0 };
      prev.earned += slice.earned;
      prev.max += slice.max;
      prev.count += slice.count;
      agg.set(slice.topicId, prev);
    }

    const results: Array<{
      topic: AnalyticsTopicInfo;
      masteryPct: number;
      count: number;
    }> = [];

    for (const [topicId, stats] of agg.entries()) {
      const topic = topicMap.get(topicId);
      if (!topic || stats.max <= 0 || stats.count <= 0) continue;
      results.push({
        topic,
        masteryPct: Math.round((stats.earned / stats.max) * 100),
        count: stats.count,
      });
    }

    // Sort weakest -> strongest
    results.sort((a, b) => {
      if (a.masteryPct !== b.masteryPct) return a.masteryPct - b.masteryPct;
      return a.topic.chapterOrder - b.topic.chapterOrder;
    });

    return results;
  }, [slices, selectedClassroomId, selectedStudentId, topicMap]);

  const weakestTopic = topicStats[0] ?? null;
  const strongestTopic =
    topicStats.length > 0 ? topicStats[topicStats.length - 1] ?? null : null;

  const selectedStudentName =
    selectedStudentId === "all"
      ? null
      : classroomStudents.find((s) => s.studentId === selectedStudentId)
          ?.fullName ?? null;

  return (
    <div className="space-y-6">
      {/* Filter bar */}
      <Card>
        <CardContent className="pt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="analytics-classroom"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <Users className="h-3.5 w-3.5" />
                เลือกห้องเรียน
              </label>
              <select
                id="analytics-classroom"
                value={selectedClassroomId}
                onChange={(e) => {
                  setSelectedClassroomId(e.target.value);
                  setSelectedStudentId("all");
                }}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="all">ทุกห้องเรียนในโรงเรียน</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="analytics-student"
                className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
              >
                <User className="h-3.5 w-3.5" />
                มุมมองข้อมูล (ทั้งห้อง หรือ รายบุคคล)
              </label>
              <select
                id="analytics-student"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="all">ภาพรวมเฉลี่ยทั้งห้อง</option>
                {classroomStudents.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.seatNo !== null ? `เลขที่ ${s.seatNo} — ` : ""}
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Summary KPI cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              บทเรียนที่มีข้อมูลประเมินผล
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold tabular-nums">
              {topicStats.length} บท
            </p>
          </CardContent>
        </Card>

        <Card className="border-rose-200/80">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-rose-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              บทที่อ่อนที่สุด (ควรทบทวนเสริม)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {weakestTopic ? (
              <div>
                <p className="truncate text-base font-bold text-rose-900">
                  บทที่ {weakestTopic.topic.chapterOrder}:{" "}
                  {weakestTopic.topic.title}
                </p>
                <p className="text-xs font-semibold tabular-nums text-rose-700">
                  ความแม่นยำเฉลี่ย {weakestTopic.masteryPct}%
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">-</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-emerald-200/80">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              บทที่ทำได้ดีที่สุด
            </CardTitle>
          </CardHeader>
          <CardContent>
            {strongestTopic ? (
              <div>
                <p className="truncate text-base font-bold text-emerald-900">
                  บทที่ {strongestTopic.topic.chapterOrder}:{" "}
                  {strongestTopic.topic.title}
                </p>
                <p className="text-xs font-semibold tabular-nums text-emerald-700">
                  ความแม่นยำเฉลี่ย {strongestTopic.masteryPct}%
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">-</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Horizontal SVG Bar Chart */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-primary" />
            <span>
              {selectedStudentName
                ? `จุดแข็ง–จุดอ่อนรายบทของ ${selectedStudentName}`
                : "เปรียบเทียบความเข้าใจเฉลี่ยแยกตามบทเรียน (เรียงจากบทที่อ่อนที่สุด)"}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {topicStats.length === 0 ? (
            <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
              ยังไม่มีข้อมูลผลสอบที่ตรวจแล้วสำหรับเงื่อนไขที่เลือก
            </div>
          ) : (
            <div className="space-y-4">
              {topicStats.map(({ topic, masteryPct, count }) => {
                const tone = getBarColor(masteryPct);
                return (
                  <div key={topic.id} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-medium text-foreground">
                          บทที่ {topic.chapterOrder}: {topic.title}
                        </span>
                        <Badge variant="outline" className="shrink-0 text-[11px]">
                          {topic.track === "core" ? "พื้นฐาน" : "เพิ่มเติม"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs tabular-nums">
                        <span className="text-muted-foreground">
                          ({count} ข้อตอบ)
                        </span>
                        <Badge
                          variant="outline"
                          className={cn("font-bold", tone.badge)}
                        >
                          {masteryPct}%
                        </Badge>
                      </div>
                    </div>

                    <div
                      className="h-4 w-full overflow-hidden rounded-full bg-slate-200/80"
                      role="progressbar"
                      aria-valuenow={masteryPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${topic.title} ความเข้าใจ ${masteryPct} เปอร์เซ็นต์`}
                    >
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          tone.barClass
                        )}
                        style={{
                          width: `${Math.min(100, Math.max(masteryPct > 0 ? 3 : 0, masteryPct))}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
