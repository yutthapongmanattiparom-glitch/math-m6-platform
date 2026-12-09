"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Search,
  Wrench,
} from "lucide-react";
import { MathContent } from "@/components/math/math-content";
import { ToolIcon } from "@/components/tools/tool-icon";
import { Button } from "@/components/ui/button";
import {
  TOOL_CATEGORY_META,
  TOOL_STATUS_META,
  getSafeToolHref,
  type MathToolRow,
} from "@/lib/tools/tools-helpers";
import { cn } from "@/lib/utils";
import type { MathToolCategory, MathToolStatus } from "@/types/database";

interface ToolsDirectoryProps {
  tools: MathToolRow[];
  isAdmin: boolean;
}

export function ToolsDirectory({ tools, isAdmin }: ToolsDirectoryProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | MathToolStatus>(
    "all"
  );
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | MathToolCategory
  >("all");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tools.filter((tool) => {
      if (statusFilter !== "all" && tool.status !== statusFilter) return false;
      if (categoryFilter !== "all" && tool.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        (tool.subtitle ?? "").toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.features.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [tools, statusFilter, categoryFilter, searchQuery]);

  const counts = useMemo(() => {
    return {
      all: tools.length,
      ready: tools.filter((t) => t.status === "ready").length,
      beta: tools.filter((t) => t.status === "beta").length,
      coming_soon: tools.filter((t) => t.status === "coming_soon").length,
    };
  }, [tools]);

  return (
    <div className="min-w-0 space-y-6">
      {/* Filters & Search Bar */}
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `ทั้งหมด (${counts.all})` },
                { id: "ready", label: `พร้อมใช้งาน (${counts.ready})` },
                { id: "beta", label: `ทดลองใช้ (${counts.beta})` },
                {
                  id: "coming_soon",
                  label: `กำลังพัฒนา (${counts.coming_soon})`,
                },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={cn(
                  "min-h-[40px] cursor-pointer rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-colors",
                  statusFilter === st.id
                    ? "bg-[#1E40AF] text-white"
                    : "bg-secondary text-foreground hover:bg-secondary/80"
                )}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อเครื่องมือหรือคุณสมบัติ..."
              className="min-h-[42px] w-full rounded-xl border border-border bg-background py-2 pr-3.5 pl-10 text-sm text-foreground focus:border-[#1E40AF] focus:outline-none"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
          {(
            [
              { id: "all", label: "ทุกหมวดหมู่" },
              { id: "graph_geometry", label: "กราฟและเรขาคณิต" },
              { id: "calculus_stats", label: "แคลคูลัสและสถิติ" },
              { id: "practice_game", label: "ฝึกทบทวนและเกม" },
              { id: "teacher_utility", label: "เครื่องมือช่วยสอน" },
              { id: "general", label: "ทั่วไป" },
            ] as const
          ).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={cn(
                "min-h-[38px] cursor-pointer rounded-lg border px-3 py-1 text-[13px] font-semibold transition-colors",
                categoryFilter === cat.id
                  ? "border-[#1E40AF] bg-[#EFF6FF] text-[#1E40AF]"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredTools.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <Wrench className="mx-auto h-9 w-9 text-muted-foreground/60" />
          <p className="mt-3 text-base font-bold text-foreground">
            ไม่พบเครื่องมือที่ตรงกับเงื่อนไขการค้นหา
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAdmin
              ? "คุณสามารถเพิ่มเครื่องมือหรือโปรเจกต์ใหม่ได้ที่หน้าจัดการรายการเครื่องมือ"
              : "ลองเปลี่ยนตัวกรองสถานะ หมวดหมู่ หรือคำค้นหา"}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredTools.map((tool) => {
            const catMeta = TOOL_CATEGORY_META[tool.category];
            const statusMeta = TOOL_STATUS_META[tool.status];
            const safeLink = getSafeToolHref(tool.tool_url);
            const canLaunch =
              (tool.status === "ready" || tool.status === "beta") &&
              Boolean(safeLink);

            return (
              <article
                key={tool.id}
                className="flex min-w-0 flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-2xs transition-shadow hover:shadow-md"
              >
                <div className="min-w-0 space-y-4">
                  {/* Top Icon + Status & Category */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#1E40AF]/20 bg-[#EFF6FF] text-[#1E40AF]">
                      <ToolIcon name={tool.icon_name} className="h-6 w-6" />
                    </div>

                    <div className="flex flex-wrap justify-end gap-1.5">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] font-semibold",
                          statusMeta.badgeClass
                        )}
                      >
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full",
                            statusMeta.dotClass
                          )}
                        />
                        {statusMeta.label}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[13px] font-semibold",
                          catMeta.badgeClass
                        )}
                      >
                        {catMeta.label}
                      </span>
                    </div>
                  </div>

                  {/* Title & Subtitle */}
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold leading-snug text-foreground">
                      <MathContent content={tool.title} />
                    </h2>
                    {tool.subtitle ? (
                      <p className="mt-1 text-sm font-medium text-[#1E40AF]">
                        <MathContent content={tool.subtitle} />
                      </p>
                    ) : null}
                  </div>

                  {/* Description */}
                  <div className="min-w-0 text-sm leading-relaxed text-muted-foreground">
                    <MathContent content={tool.description} />
                  </div>

                  {/* Features Checklist */}
                  {tool.features.length > 0 ? (
                    <div className="space-y-2 rounded-xl border border-border/80 bg-background/70 p-3.5">
                      <p className="text-[13px] font-bold text-foreground">
                        คุณสมบัติเด่น
                      </p>
                      <ul className="space-y-1.5 text-sm text-muted-foreground">
                        {tool.features.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            <span className="min-w-0 flex-1">
                              <MathContent content={feat} />
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>

                {/* Footer Action */}
                <div className="mt-5 space-y-2.5 border-t border-border/70 pt-4">
                  {tool.status === "coming_soon" && tool.expected_release ? (
                    <p className="inline-flex items-center gap-1.5 text-[13px] font-medium text-amber-800">
                      <CalendarClock className="h-4 w-4 shrink-0 text-amber-600" />
                      คาดว่าจะเปิดใช้งาน: {tool.expected_release}
                    </p>
                  ) : null}

                  {canLaunch && safeLink ? (
                    safeLink.isExternal || tool.open_in_new_tab ? (
                      <a
                        href={safeLink.href}
                        target={tool.open_in_new_tab ? "_blank" : undefined}
                        rel={
                          tool.open_in_new_tab
                            ? "noopener noreferrer"
                            : undefined
                        }
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E40AF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                      >
                        <span>
                          {tool.status === "beta"
                            ? "ทดลองใช้งานเครื่องมือ"
                            : "เปิดใช้งานเครื่องมือ"}
                        </span>
                        {safeLink.isExternal || tool.open_in_new_tab ? (
                          <ExternalLink className="h-4 w-4" />
                        ) : (
                          <ArrowRight className="h-4 w-4" />
                        )}
                      </a>
                    ) : (
                      <Link href={safeLink.href} className="block">
                        <Button className="min-h-[44px] w-full gap-2 text-sm">
                          <span>
                            {tool.status === "beta"
                              ? "ทดลองใช้งานเครื่องมือ"
                              : "เปิดใช้งานเครื่องมือ"}
                          </span>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    )
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled
                      className="min-h-[44px] w-full gap-2 border-dashed text-sm text-muted-foreground"
                    >
                      <Clock className="h-4 w-4" />
                      <span>
                        {tool.status === "coming_soon"
                          ? "รอเปิดใช้งานเร็วๆ นี้"
                          : "ยังไม่ได้ระบุลิงก์เครื่องมือ"}
                      </span>
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
