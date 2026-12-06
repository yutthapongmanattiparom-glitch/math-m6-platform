"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpenCheck, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { resolveMistakeAction } from "@/app/actions/mistake";
import { MathContent } from "@/components/math/math-content";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface MistakeBankItem {
  id: string;
  questionId: string;
  topicId: string;
  topicTitle: string;
  chapterOrder: number;
  questionType: "mcq" | "short" | "subjective";
  promptLatex: string;
  assessmentTitle: string | null;
  teacherFeedback: string | null;
  canShowSolution: boolean;
  solutionLatex: string | null;
  isResolved: boolean;
  createdAt: string;
}

interface MistakeBankListProps {
  items: MistakeBankItem[];
}

export function MistakeBankList({ items: initialItems }: MistakeBankListProps) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [statusFilter, setStatusFilter] = useState<"unresolved" | "resolved" | "all">(
    "unresolved"
  );
  const [topicFilter, setTopicFilter] = useState<string>("all");
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const topics = useMemo(() => {
    const map = new Map<string, { id: string; title: string; chapterOrder: number }>();
    for (const item of items) {
      if (!map.has(item.topicId)) {
        map.set(item.topicId, {
          id: item.topicId,
          title: item.topicTitle,
          chapterOrder: item.chapterOrder,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.chapterOrder - b.chapterOrder);
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter === "unresolved" && item.isResolved) return false;
      if (statusFilter === "resolved" && !item.isResolved) return false;
      if (topicFilter !== "all" && item.topicId !== topicFilter) return false;
      return true;
    });
  }, [items, statusFilter, topicFilter]);

  async function handleResolve(mistakeId: string) {
    setError(null);
    setResolvingId(mistakeId);

    const result = await resolveMistakeAction(mistakeId);
    setResolvingId(null);

    if (result.error) {
      setError(result.error);
      return;
    }

    setItems((prev) =>
      prev.map((item) =>
        item.id === mistakeId ? { ...item, isResolved: true } : item
      )
    );
    router.refresh();
  }

  const unresolvedCount = items.filter((i) => !i.isResolved).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={statusFilter === "unresolved" ? "default" : "outline"}
            onClick={() => setStatusFilter("unresolved")}
          >
            ยังไม่ทบทวน ({unresolvedCount})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={statusFilter === "resolved" ? "default" : "outline"}
            onClick={() => setStatusFilter("resolved")}
          >
            เข้าใจแล้ว ({items.length - unresolvedCount})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={statusFilter === "all" ? "default" : "outline"}
            onClick={() => setStatusFilter("all")}
          >
            ทั้งหมด ({items.length})
          </Button>
        </div>

        <select
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          aria-label="กรองตามบทเรียน"
          className="flex h-9 rounded-md border border-input bg-background px-3 py-1 text-sm"
        >
          <option value="all">ทุกบทเรียน</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              บทที่ {t.chapterOrder}: {t.title}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <Alert variant="destructive">
          <p>{error}</p>
        </Alert>
      ) : null}

      {filteredItems.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpenCheck className="mx-auto mb-3 h-10 w-10 text-muted-foreground/60" />
            <p className="text-sm font-medium text-foreground">
              {statusFilter === "unresolved"
                ? "ยอดเยี่ยม! ไม่มีโจทย์ค้างทบทวนในหมวดนี้"
                : "ยังไม่มีรายการโจทย์ในหมวดนี้"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      บทที่ {item.chapterOrder}: {item.topicTitle}
                    </Badge>
                    {item.assessmentTitle ? (
                      <span className="text-xs text-muted-foreground">
                        จาก: {item.assessmentTitle}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {item.isResolved ? (
                      <Badge variant="secondary" className="gap-1 text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        เข้าใจแล้ว
                      </Badge>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        disabled={resolvingId === item.id}
                        onClick={() => void handleResolve(item.id)}
                      >
                        {resolvingId === item.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        เข้าใจแล้ว
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="rounded-lg border bg-slate-50/70 p-4">
                  <CardTitle className="mb-2 text-xs font-medium text-muted-foreground">
                    โจทย์ที่ควรทบทวน:
                  </CardTitle>
                  <MathContent content={item.promptLatex} />
                </div>

                {item.teacherFeedback ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    <p className="mb-1 text-xs font-semibold">
                      คำแนะนำจากครูผู้สอน:
                    </p>
                    <p className="whitespace-pre-wrap">{item.teacherFeedback}</p>
                  </div>
                ) : null}

                {item.canShowSolution ? (
                  item.solutionLatex ? (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-4">
                      <p className="mb-2 text-xs font-semibold text-blue-800">
                        เฉลยวิธีทำละเอียด:
                      </p>
                      <MathContent content={item.solutionLatex} />
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      ข้อนี้ยังไม่มีคำอธิบายเฉลยเพิ่มเติม
                    </p>
                  )
                ) : (
                  <Alert>
                    <Clock className="h-4 w-4 shrink-0" />
                    <p className="text-xs">
                      เฉลยวิธีทำจะแสดงให้อัตโนมัติเมื่อครูประกาศผลคะแนนของชุดข้อสอบนี้แล้ว
                    </p>
                  </Alert>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
