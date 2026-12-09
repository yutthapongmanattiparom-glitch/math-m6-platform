"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  createMathToolAction,
  deleteMathToolAction,
  reorderMathToolsAction,
  toggleMathToolVisibilityAction,
  updateMathToolAction,
} from "@/app/actions/tools";
import { MathContent } from "@/components/math/math-content";
import { ToolIcon } from "@/components/tools/tool-icon";
import { Button } from "@/components/ui/button";
import {
  TOOL_CATEGORY_META,
  TOOL_ICON_OPTIONS,
  TOOL_STATUS_META,
  type MathToolRow,
} from "@/lib/tools/tools-helpers";
import { cn } from "@/lib/utils";
import type {
  MathToolCategory,
  MathToolIconName,
  MathToolStatus,
} from "@/types/database";

interface AdminToolsManagerProps {
  initialTools: MathToolRow[];
}

interface ToolFormState {
  id: string | null;
  title: string;
  subtitle: string;
  category: MathToolCategory;
  status: MathToolStatus;
  description: string;
  featuresText: string;
  tool_url: string;
  open_in_new_tab: boolean;
  icon_name: MathToolIconName;
  expected_release: string;
  display_order: number;
  is_visible: boolean;
}

const EMPTY_FORM = (nextOrder: number): ToolFormState => ({
  id: null,
  title: "",
  subtitle: "",
  category: "graph_geometry",
  status: "coming_soon",
  description: "",
  featuresText: "",
  tool_url: "",
  open_in_new_tab: true,
  icon_name: "wrench",
  expected_release: "",
  display_order: nextOrder,
  is_visible: true,
});

const INPUT_CLASS =
  "w-full min-h-[44px] rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20";
const TEXTAREA_CLASS =
  "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/70 focus:border-[#1E40AF] focus:outline-none focus:ring-2 focus:ring-[#1E40AF]/20";

export function AdminToolsManager({ initialTools }: AdminToolsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tools, setTools] = useState<MathToolRow[]>(initialTools);
  const [form, setForm] = useState<ToolFormState | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    setTools(initialTools);
  }, [initialTools]);

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!form) return;
    setFeedback(null);

    const features = form.featuresText
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-•*]\s*/, "").trim())
      .filter(Boolean);

    const payload = {
      title: form.title,
      subtitle: form.subtitle,
      category: form.category,
      status: form.status,
      description: form.description,
      features,
      tool_url: form.tool_url,
      open_in_new_tab: form.open_in_new_tab,
      icon_name: form.icon_name,
      expected_release: form.expected_release,
      display_order: form.display_order,
      is_visible: form.is_visible,
    };

    startTransition(async () => {
      const result = form.id
        ? await updateMathToolAction(form.id, payload)
        : await createMathToolAction(payload);

      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "บันทึกข้อมูลเครื่องมือไม่สำเร็จ",
        });
        return;
      }

      setForm(null);
      setFeedback({
        type: "success",
        message: form.id
          ? "บันทึกการแก้ไขรายการเครื่องมือเรียบร้อยแล้ว"
          : "เพิ่มรายการเครื่องมือใหม่เรียบร้อยแล้ว",
      });
      router.refresh();
    });
  }

  function handleDelete(tool: MathToolRow) {
    if (!window.confirm(`ยืนยันการลบเครื่องมือ "${tool.title}" ใช่หรือไม่?`)) {
      return;
    }
    setFeedback(null);
    startTransition(async () => {
      const result = await deleteMathToolAction(tool.id);
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "ลบรายการไม่สำเร็จ",
        });
        return;
      }
      setFeedback({ type: "success", message: "ลบรายการเครื่องมือเรียบร้อยแล้ว" });
      router.refresh();
    });
  }

  function handleToggleVisible(tool: MathToolRow) {
    setFeedback(null);
    startTransition(async () => {
      const result = await toggleMathToolVisibilityAction(
        tool.id,
        !tool.is_visible
      );
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "เปลี่ยนสถานะการแสดงผลไม่สำเร็จ",
        });
        return;
      }
      router.refresh();
    });
  }

  function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= tools.length) return;
    const next = [...tools];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    setTools(next);
    setFeedback(null);

    startTransition(async () => {
      const result = await reorderMathToolsAction(next.map((t) => t.id));
      if (!result.ok) {
        setFeedback({
          type: "error",
          message: result.error ?? "จัดลำดับเครื่องมือไม่สำเร็จ",
        });
        router.refresh();
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="min-w-0 space-y-6">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            รายการเครื่องมือทั้งหมด ({tools.length} รายการ)
          </h2>
          <p className="text-sm text-muted-foreground">
            เพิ่ม แก้ไข สลับลำดับ ซ่อน/แสดง และระบุลิงก์เครื่องมือได้ทั้งลิงก์ภายใน (<code>/</code>) และลิงก์ภายนอก (<code>https://</code>)
          </p>
        </div>

        {!form ? (
          <Button
            type="button"
            className="min-h-[44px] gap-2 text-sm"
            onClick={() => {
              setFeedback(null);
              setForm(EMPTY_FORM(tools.length + 1));
            }}
          >
            <Plus className="h-4 w-4" />
            เพิ่มเครื่องมือใหม่
          </Button>
        ) : null}
      </div>

      {/* Feedback Banner */}
      {feedback ? (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium",
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          <span className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : null}
            {feedback.message}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer rounded-md p-1 hover:bg-black/5"
            aria-label="ปิดการแจ้งเตือน"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Create / Edit Form */}
      {form ? (
        <form
          onSubmit={handleSave}
          className="min-w-0 space-y-5 rounded-2xl border border-[#1E40AF]/30 bg-card p-6 shadow-xs"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <h3 className="text-base font-bold text-foreground">
              {form.id ? "แก้ไขรายการเครื่องมือ" : "เพิ่มเครื่องมือหรือโปรเจกต์ใหม่"}
            </h3>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setForm(null)}
            >
              <X className="h-4 w-4" />
              ปิดฟอร์ม
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-semibold text-foreground">
                ชื่อเครื่องมือ / โปรเจกต์ * (รองรับ KaTeX เช่น $z$)
              </span>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) =>
                  setForm((p) => (p ? { ...p, title: e.target.value } : p))
                }
                placeholder="เช่น เครื่องมือจำลองการแจกแจงปกติและค่ามาตรฐาน $z$"
                className={INPUT_CLASS}
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-semibold text-foreground">
                คำโปรยสั้นๆ (Subtitle)
              </span>
              <input
                type="text"
                value={form.subtitle}
                onChange={(e) =>
                  setForm((p) => (p ? { ...p, subtitle: e.target.value } : p))
                }
                placeholder="เช่น คำนวณพื้นที่ใต้โค้งปกติมาตรฐานและเปอร์เซ็นไทล์แบบเห็นภาพ"
                className={INPUT_CLASS}
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-foreground">
                หมวดหมู่ *
              </span>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((p) =>
                    p
                      ? { ...p, category: e.target.value as MathToolCategory }
                      : p
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="graph_geometry">กราฟและเรขาคณิต</option>
                <option value="calculus_stats">แคลคูลัสและสถิติ</option>
                <option value="practice_game">ฝึกทบทวนและเกม</option>
                <option value="teacher_utility">เครื่องมือช่วยสอน</option>
                <option value="general">ทั่วไป</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-foreground">
                สถานะความพร้อม *
              </span>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm((p) =>
                    p ? { ...p, status: e.target.value as MathToolStatus } : p
                  )
                }
                className={INPUT_CLASS}
              >
                <option value="ready">พร้อมใช้งาน</option>
                <option value="beta">ทดลองใช้ (Beta)</option>
                <option value="coming_soon">กำลังพัฒนา / เร็วๆ นี้</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-foreground">
                ไอคอนประจำเครื่องมือ
              </span>
              <select
                value={form.icon_name}
                onChange={(e) =>
                  setForm((p) =>
                    p
                      ? { ...p, icon_name: e.target.value as MathToolIconName }
                      : p
                  )
                }
                className={INPUT_CLASS}
              >
                {TOOL_ICON_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-foreground">
                กำหนดการเปิดใช้งาน (สำหรับสถานะกำลังพัฒนา)
              </span>
              <input
                type="text"
                value={form.expected_release}
                onChange={(e) =>
                  setForm((p) =>
                    p ? { ...p, expected_release: e.target.value } : p
                  )
                }
                placeholder="เช่น ภาคเรียนที่ 2/2569"
                className={INPUT_CLASS}
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-semibold text-foreground">
                ลิงก์เครื่องมือ (ขึ้นต้นด้วย / สำหรับหน้าในระบบ หรือ https:// สำหรับลิงก์ภายนอก)
              </span>
              <input
                type="text"
                value={form.tool_url}
                onChange={(e) =>
                  setForm((p) => (p ? { ...p, tool_url: e.target.value } : p))
                }
                placeholder="/tools/z-score หรือ https://www.desmos.com/calculator"
                className={INPUT_CLASS}
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-semibold text-foreground">
                คำอธิบายภาพรวม * (รองรับสมการ KaTeX เช่น $...$)
              </span>
              <textarea
                required
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((p) =>
                    p ? { ...p, description: e.target.value } : p
                  )
                }
                className={TEXTAREA_CLASS}
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-semibold text-foreground">
                รายการคุณสมบัติเด่น (พิมพ์ 1 ข้อต่อ 1 บรรทัด — รองรับ KaTeX)
              </span>
              <textarea
                rows={4}
                value={form.featuresText}
                onChange={(e) =>
                  setForm((p) =>
                    p ? { ...p, featuresText: e.target.value } : p
                  )
                }
                placeholder={
                  "คำนวณค่ามาตรฐาน $z$ และแปลงกลับเป็นคะแนนดิบ $X$ อัตโนมัติ\nแรเงาพื้นที่ใต้โค้งปกติแบบเรียลไทม์"
                }
                className={TEXTAREA_CLASS}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={form.open_in_new_tab}
                  onChange={(e) =>
                    setForm((p) =>
                      p ? { ...p, open_in_new_tab: e.target.checked } : p
                    )
                  }
                  className="h-4 w-4 rounded border-border accent-[#1E40AF]"
                />
                <span>เปิดลิงก์ในแท็บใหม่</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={form.is_visible}
                  onChange={(e) =>
                    setForm((p) =>
                      p ? { ...p, is_visible: e.target.checked } : p
                    )
                  }
                  className="h-4 w-4 rounded border-border accent-[#1E40AF]"
                />
                <span>แสดงบนหน้า &ldquo;เครื่องมืออื่นๆ&rdquo;</span>
              </label>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="min-h-[44px] text-sm"
                onClick={() => setForm(null)}
              >
                ยกเลิก
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="min-h-[44px] gap-2 px-5 text-sm"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                บันทึกเครื่องมือ
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Tools List */}
      {tools.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          ยังไม่มีรายการเครื่องมือ กดปุ่ม &ldquo;เพิ่มเครื่องมือใหม่&rdquo; เพื่อสร้างรายการแรก
        </div>
      ) : (
        <div className="space-y-3">
          {tools.map((tool, idx) => {
            const catMeta = TOOL_CATEGORY_META[tool.category];
            const statusMeta = TOOL_STATUS_META[tool.status];
            return (
              <div
                key={tool.id}
                className={cn(
                  "flex flex-wrap items-start justify-between gap-4 rounded-2xl border bg-card p-4 shadow-2xs",
                  tool.is_visible
                    ? "border-border"
                    : "border-dashed border-border/80 opacity-75"
                )}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <div className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#1E40AF]/20 bg-[#EFF6FF] text-[#1E40AF]">
                    <ToolIcon name={tool.icon_name} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[13px] font-bold tabular-nums text-muted-foreground">
                        #{idx + 1}
                      </span>
                      <p className="text-base font-bold text-foreground">
                        <MathContent content={tool.title} />
                      </p>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[13px] font-semibold",
                          statusMeta.badgeClass
                        )}
                      >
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
                      {!tool.is_visible ? (
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[13px] font-semibold text-muted-foreground">
                          ซ่อนอยู่
                        </span>
                      ) : null}
                    </div>
                    <div className="line-clamp-2 text-sm text-muted-foreground">
                      <MathContent content={tool.description} />
                    </div>
                    {tool.tool_url ? (
                      <p className="truncate text-[13px] font-medium text-[#1E40AF]">
                        ลิงก์: {tool.tool_url}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending || idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label="เลื่อนขึ้น"
                    className="min-h-[40px]"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending || idx === tools.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label="เลื่อนลง"
                    className="min-h-[40px]"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleToggleVisible(tool)}
                    className="min-h-[40px] gap-1.5 text-sm"
                  >
                    {tool.is_visible ? (
                      <>
                        <EyeOff className="h-4 w-4" />
                        ซ่อน
                      </>
                    ) : (
                      <>
                        <Eye className="h-4 w-4" />
                        แสดง
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() =>
                      setForm({
                        id: tool.id,
                        title: tool.title,
                        subtitle: tool.subtitle ?? "",
                        category: tool.category,
                        status: tool.status,
                        description: tool.description,
                        featuresText: tool.features.join("\n"),
                        tool_url: tool.tool_url ?? "",
                        open_in_new_tab: tool.open_in_new_tab,
                        icon_name: tool.icon_name,
                        expected_release: tool.expected_release ?? "",
                        display_order: tool.display_order,
                        is_visible: tool.is_visible,
                      })
                    }
                    className="min-h-[40px] gap-1.5 text-sm"
                  >
                    <Pencil className="h-4 w-4" />
                    แก้ไข
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleDelete(tool)}
                    className="min-h-[40px] gap-1.5 text-sm text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                    ลบ
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
