"use client";

import React from "react";
import { Button } from "@/components/ui/button";

interface MathSnippet {
  label: string;
  title: string;
  template: string;
  cursorOffset?: number;
}

const MATH_M6_SNIPPETS: MathSnippet[] = [
  {
    label: "a/b",
    title: "เศษส่วน",
    template: "$\\frac{}{}$",
    cursorOffset: 7,
  },
  {
    label: "xⁿ",
    title: "เลขยกกำลัง",
    template: "$x^{}$",
    cursorOffset: 4,
  },
  {
    label: "√x",
    title: "รากที่ n",
    template: "$\\sqrt{}$",
    cursorOffset: 7,
  },
  {
    label: "lim",
    title: "ลิมิตของฟังก์ชัน",
    template: "$\\lim_{x \\to } $",
    cursorOffset: 13,
  },
  {
    label: "dy/dx",
    title: "อนุพันธ์",
    template: "$\\frac{dy}{dx}$",
  },
  {
    label: "∫",
    title: "อินทิกรัล",
    template: "$\\int_{}^{} \\, dx$",
    cursorOffset: 7,
  },
  {
    label: "∑",
    title: "ซิกมา (อนุกรม)",
    template: "$\\sum_{i=1}^{n} $",
    cursorOffset: 15,
  },
  {
    label: "x̄",
    title: "ค่าเฉลี่ยเลขคณิต",
    template: "$\\bar{x}$",
  },
  {
    label: "σ",
    title: "ส่วนเบี่ยงเบนมาตรฐาน",
    template: "$\\sigma$",
  },
  {
    label: "u⃗",
    title: "เวกเตอร์",
    template: "$\\vec{u}$",
  },
  {
    label: "∞",
    title: "อนันต์",
    template: "$\\infty$",
  },
  {
    label: "$$...$$",
    title: "บล็อกสมการกลางหน้า",
    template: "\n$$\n\n$$\n",
    cursorOffset: 4,
  },
];

interface MathToolbarProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
}

export function MathToolbar({
  textareaRef,
  value,
  onChange,
  disabled,
}: MathToolbarProps) {
  function insertSnippet(snippet: MathSnippet) {
    const textarea = textareaRef.current;
    if (!textarea) {
      onChange(value + snippet.template);
      return;
    }

    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    const nextValue =
      value.slice(0, start) + snippet.template + value.slice(end);

    onChange(nextValue);

    const nextCursor =
      start + (snippet.cursorOffset ?? snippet.template.length);

    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-t-lg border border-b-0 border-input bg-secondary/70 px-2.5 py-2">
      <span className="mr-1 text-xs font-medium text-muted-foreground">
        แทรกสมการ ม.6:
      </span>
      {MATH_M6_SNIPPETS.map((snippet) => (
        <Button
          key={snippet.label}
          type="button"
          variant="outline"
          size="sm"
          title={snippet.title}
          disabled={disabled}
          onClick={() => insertSnippet(snippet)}
          className="h-7 rounded-md border-border bg-card px-2 font-mono text-xs shadow-[0_1px_0_rgba(16,24,40,0.08)] hover:border-primary/50 hover:bg-accent/60 hover:text-accent-foreground active:translate-y-px"
        >
          {snippet.label}
        </Button>
      ))}
    </div>
  );
}
