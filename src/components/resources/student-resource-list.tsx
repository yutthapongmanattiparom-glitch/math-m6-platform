"use client";

import React, { useMemo, useState } from "react";
import { Award, Eye, FileText, Lock, Search } from "lucide-react";
import {
  ResourcePreviewModal,
  type ResourcePreviewTarget,
} from "@/components/resources/resource-preview-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  EnrichmentExamDoodle,
  StudyBooksDoodle,
} from "@/components/ui/math-illustrations";
import type {
  LearningResourceCategory,
  MathTrack,
  ResourceFileSourceType,
} from "@/types/database";

export interface StudentResourceItem {
  id: string;
  category: LearningResourceCategory;
  title: string;
  description: string | null;
  topicId: string | null;
  topicName: string | null;
  sourceTag: string | null;
  fileSourceType: ResourceFileSourceType;
  fileUrl: string | null;
  fileName: string | null;
  fileMimeType: string | null;
  hasSolution: boolean;
  showSolution: boolean;
  solutionSourceType: ResourceFileSourceType | null;
  solutionUrl: string | null;
  solutionFileName: string | null;
  solutionMimeType: string | null;
  createdAt: string;
}

interface StudentResourceListProps {
  category: LearningResourceCategory;
  resources: StudentResourceItem[];
  topics: Array<{ id: string; name: string; track: MathTrack }>;
}

function formatThaiDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("th-TH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export function StudentResourceList({
  category,
  resources,
  topics,
}: StudentResourceListProps) {
  const isExam = category === "enrichment_exam";
  const pageTitle = isExam ? "ข้อสอบเพิ่มประสบการณ์" : "เอกสารประกอบการเรียน";
  const pageSubtitle = isExam
    ? "ฝึกฝนทำข้อสอบแข่งขันและข้อสอบเสริมทักษะคณิตศาสตร์ ม.6 พร้อมตรวจทานเฉลยเมื่อเปิดให้ดู"
    : "อ่านและดาวน์โหลดชีทสรุป สไลด์ และแบบฝึกหัดประกอบการเรียนคณิตศาสตร์ ม.6";

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState<string>("all");
  const [previewTarget, setPreviewTarget] =
    useState<ResourcePreviewTarget | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return resources.filter((item) => {
      if (selectedTopicId !== "all") {
        if (selectedTopicId === "none" && item.topicId !== null) return false;
        if (selectedTopicId !== "none" && item.topicId !== selectedTopicId) {
          return false;
        }
      }

      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description ?? "").toLowerCase().includes(q) ||
        (item.sourceTag ?? "").toLowerCase().includes(q) ||
        (item.topicName ?? "").toLowerCase().includes(q)
      );
    });
  }, [resources, searchQuery, selectedTopicId]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 border-b border-border/80 pb-5">
        <div>
          <div className="flex items-center gap-2">
            {isExam ? (
              <Award className="h-5 w-5 text-primary" />
            ) : (
              <FileText className="h-5 w-5 text-primary" />
            )}
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {pageTitle}
            </h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{pageSubtitle}</p>
        </div>

        {isExam ? (
          <EnrichmentExamDoodle className="hidden h-16 w-auto shrink-0 sm:block" />
        ) : (
          <StudyBooksDoodle className="hidden h-16 w-auto shrink-0 sm:block" />
        )}
      </div>

      {/* Filter bar */}
      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อเอกสาร บทเรียน หรือแท็ก..."
              className="pl-9"
            />
          </div>

          <select
            value={selectedTopicId}
            onChange={(e) => setSelectedTopicId(e.target.value)}
            aria-label="กรองตามบทเรียน"
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="all">ทุกบทเรียน</option>
            <option value="none">เอกสารทั่วไป</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.track === "core" ? "[พื้นฐาน]" : "[เพิ่มเติม]"}{" "}
                {topic.name}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {/* Cards */}
      {filtered.length === 0 ? (
        <Card className="border-dashed py-12 text-center">
          <CardContent className="flex flex-col items-center gap-3 pt-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              {isExam ? (
                <Award className="h-6 w-6" />
              ) : (
                <FileText className="h-6 w-6" />
              )}
            </div>
            <div className="space-y-1">
              <p className="text-base font-semibold text-foreground">
                {resources.length === 0
                  ? `ยังไม่มี${pageTitle}ที่เผยแพร่ในขณะนี้`
                  : "ไม่พบเอกสารที่ตรงกับคำค้นหา"}
              </p>
              <p className="text-sm text-muted-foreground">
                เมื่อมีการเผยแพร่เอกสารใหม่สำหรับห้องเรียนของคุณ รายการจะแสดงที่นี่ทันที
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <Card
              key={item.id}
              className="flex flex-col justify-between transition-colors hover:border-primary/40"
            >
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.topicName ? (
                    <Badge variant="secondary">{item.topicName}</Badge>
                  ) : null}
                  {item.sourceTag ? (
                    <Badge variant="outline">{item.sourceTag}</Badge>
                  ) : null}
                  <span className="ml-auto text-[13px] text-muted-foreground">
                    {formatThaiDate(item.createdAt)}
                  </span>
                </div>

                <CardTitle className="mt-2 text-[17px] leading-snug">
                  {item.title}
                </CardTitle>
                {item.description ? (
                  <CardDescription className="line-clamp-3 text-sm leading-relaxed">
                    {item.description}
                  </CardDescription>
                ) : null}
              </CardHeader>

              <CardContent className="flex flex-wrap items-center gap-2 pt-0">
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    setPreviewTarget({
                      title: item.title,
                      subtitle: pageTitle,
                      sourceType: item.fileSourceType,
                      url: item.fileUrl,
                      proxyUrl:
                        item.fileSourceType === "drive_upload"
                          ? `/api/resources/${item.id}/file?kind=main`
                          : null,
                      downloadUrl:
                        item.fileSourceType === "drive_upload"
                          ? `/api/resources/${item.id}/file?kind=main&download=1`
                          : null,
                      mimeType: item.fileMimeType,
                      fileName: item.fileName,
                    })
                  }
                >
                  <Eye className="h-4 w-4" />
                  เปิดอ่านในเว็บ
                </Button>

                {item.hasSolution && item.showSolution && item.solutionSourceType ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setPreviewTarget({
                        title: `เฉลย: ${item.title}`,
                        subtitle: "ไฟล์เฉลยข้อสอบ",
                        sourceType: item.solutionSourceType!,
                        url: item.solutionUrl,
                        proxyUrl:
                          item.solutionSourceType === "drive_upload"
                            ? `/api/resources/${item.id}/file?kind=solution`
                            : null,
                        downloadUrl:
                          item.solutionSourceType === "drive_upload"
                            ? `/api/resources/${item.id}/file?kind=solution&download=1`
                            : null,
                        mimeType: item.solutionMimeType,
                        fileName: item.solutionFileName,
                      })
                    }
                  >
                    <Award className="h-4 w-4 text-primary" />
                    เปิดดูเฉลย
                  </Button>
                ) : item.hasSolution ? (
                  <Badge
                    variant="secondary"
                    className="gap-1 py-1 text-xs font-medium text-muted-foreground"
                  >
                    <Lock className="h-3 w-3" />
                    ยังไม่เปิดเฉลย
                  </Badge>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ResourcePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
