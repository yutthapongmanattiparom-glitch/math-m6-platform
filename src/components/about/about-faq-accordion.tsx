"use client";

import React, { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { MathContent } from "@/components/math/math-content";
import { cn } from "@/lib/utils";
import type { AboutFaqRow } from "@/lib/about/about-helpers";

interface AboutFaqAccordionProps {
  faqs: AboutFaqRow[];
}

export function AboutFaqAccordion({ faqs }: AboutFaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(faqs[0]?.id ?? null);

  if (faqs.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/70 px-6 py-10 text-center text-sm text-muted-foreground">
        ยังไม่มีรายการคำถามที่พบบ่อยในขณะนี้
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {faqs.map((faq) => {
        const isOpen = openId === faq.id;
        return (
          <div
            key={faq.id}
            className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-2xs transition-colors"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? null : faq.id)}
              className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-secondary/50"
            >
              <span className="flex min-w-0 items-start gap-3">
                <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#1E40AF]" />
                <span className="text-[15px] font-semibold leading-snug text-foreground sm:text-base">
                  {faq.question}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200",
                  isOpen ? "rotate-180 text-[#1E40AF]" : ""
                )}
              />
            </button>

            {isOpen ? (
              <div className="border-t border-border/70 bg-background/60 px-5 py-4 pl-13 text-[15px] leading-relaxed text-muted-foreground">
                <div className="min-w-0">
                  <MathContent content={faq.answer} />
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
