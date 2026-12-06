"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Loader2 } from "lucide-react";
import {
  bulkSetPracticeEligibleAction,
  toggleQuestionPracticeAction,
} from "@/app/actions/question";
import { Button } from "@/components/ui/button";

interface PracticeToggleButtonProps {
  questionId: string;
  isEligible: boolean;
}

export function PracticeToggleButton({
  questionId,
  isEligible,
}: PracticeToggleButtonProps) {
  const router = useRouter();
  const [optimistic, setOptimistic] = useState(isEligible);
  const [isPending, setIsPending] = useState(false);

  async function handleToggle() {
    const next = !optimistic;
    setOptimistic(next);
    setIsPending(true);
    const result = await toggleQuestionPracticeAction(questionId, next);
    setIsPending(false);
    if (result.error) {
      setOptimistic(!next);
      return;
    }
    router.refresh();
  }

  return (
    <Button
      type="button"
      variant={optimistic ? "secondary" : "outline"}
      size="sm"
      disabled={isPending}
      onClick={() => void handleToggle()}
      title="เปิด-ปิดอนุญาตให้นักเรียนนำไปซ้อมสอบ A-Level"
      className={
        optimistic
          ? "border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
          : undefined
      }
    >
      {isPending ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <GraduationCap className="h-3.5 w-3.5" />
      )}
      <span className="hidden md:inline">
        {optimistic ? "ซ้อม A-Level: เปิด" : "ซ้อม A-Level: ปิด"}
      </span>
    </Button>
  );
}

interface BulkPracticeControlsProps {
  eligibleCandidateIds: string[];
}

export function BulkPracticeControls({
  eligibleCandidateIds,
}: BulkPracticeControlsProps) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  if (eligibleCandidateIds.length === 0) return null;

  async function handleBulk(nextEligible: boolean) {
    setIsPending(true);
    await bulkSetPracticeEligibleAction(eligibleCandidateIds, nextEligible);
    setIsPending(false);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-secondary/40 px-3.5 py-2.5 text-xs">
      <span className="font-medium text-foreground">
        จัดการโหมดซ้อมสอบ A-Level (สำหรับโจทย์ปรนัย/เติมคำที่แสดงอยู่{" "}
        <span className="tabular-nums">{eligibleCandidateIds.length}</span> ข้อ):
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-xs"
          disabled={isPending}
          onClick={() => void handleBulk(true)}
        >
          เปิดซ้อมทั้งหมด
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 text-xs"
          disabled={isPending}
          onClick={() => void handleBulk(false)}
        >
          ปิดซ้อมทั้งหมด
        </Button>
      </div>
    </div>
  );
}
